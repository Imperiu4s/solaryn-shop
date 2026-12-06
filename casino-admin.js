/* Admin > Casino jutalmak: a Casino nyereménylistájának szerkesztése (név, típus, ritkaság, súly, jutalom).
   A súlyokból élőben számolja az esélyeket; a „Véletlen kiegészítő” jutalomhoz a kiegészítők közül lehet választani.
   Az app.js közös segédeit használja (session, BACKEND_URL, escapeHtml, showToast, casinoIconHtml). */

let caConfig = null; // a szerver utolsó válasza
let caDraft = []; // a szerkesztés alatt álló lista
let caDirty = false;
let caOpenPicker = null; // annak a sornak az indexe, amelyikben nyitva van a kiegészítő-választó
let caPickerQuery = '';
let caLoading = false;

const CA_TIER_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const CA_ICON_LABELS = {
  pp: 'PrémiumPont', spin: 'Pörgetés', jackpot: 'Csillag', rank: 'Rang', cosmetic: 'Kiegészítő', glow: 'Glow',
  antiqueue: 'AntiQueue', enderchest: 'Enderchest', autopickup: 'AutoPickup', afk: 'AFK', battlepass: 'BattlePass'
};
const CA_DEFAULT_ICON = { pp: 'pp', spin: 'spin', command: 'rank', cosmetic: 'cosmetic' };
const CA_DEFAULT_SERVER = { pp: 'Azonnal jóváírva', spin: 'Casino' };
const CA_RARITY_LABELS = { common: 'Gyakori', rare: 'Ritka', epic: 'Epikus', legendary: 'Legendás', mythic: 'Mitikus' };

function caHeaders(json) {
  return json
    ? { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.token }
    : { Authorization: 'Bearer ' + session.token };
}

const caClone = (list) => JSON.parse(JSON.stringify(list || []));
const caPct = (n) => Number(n || 0).toLocaleString('hu-HU', { maximumFractionDigits: 2 });
const caWeight = (o) => (Number.isInteger(Number(o.weight)) && Number(o.weight) > 0 ? Number(o.weight) : 0);
const caTotal = () => caDraft.reduce((s, o) => s + caWeight(o), 0);

async function loadCasinoAdmin() {
  const list = $('#caList');
  if (!list || caLoading) return;
  if (caDirty && caConfig) { caRender(); return; } // visszatéréskor a félkész szerkesztés megmarad
  caLoading = true;
  list.innerHTML = '<div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div>';
  try {
    const res = await fetch(BACKEND_URL + '/api/casino/admin/config', { headers: caHeaders() });
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || 'Nem sikerült betölteni a jutalmakat.');
    caApplyConfig(data);
  } catch (err) {
    list.innerHTML = `<p class="ca-empty">${escapeHtml(err.message || 'Nem sikerült elérni a szervert.')}</p>`;
  } finally {
    caLoading = false;
  }
}

function caApplyConfig(data) {
  caConfig = data;
  caDraft = caClone(data.outcomes);
  caOpenPicker = null;
  caSetDirty(false);
  caRender();
}

function caSetDirty(on) {
  caDirty = on;
  const save = $('#caSaveBtn');
  const revert = $('#caRevertBtn');
  if (save) save.disabled = !on;
  if (revert) revert.disabled = !on;
  if (on) caResult('');
}

function caResult(msg, kind) {
  const el = $('#caResult');
  if (!el) return;
  el.textContent = msg || '';
  el.className = 'redeem-result' + (kind ? ' ' + kind : '');
}

function caCosmeticById(id) {
  return (caConfig?.cosmetics || []).find((c) => c.id === id) || null;
}

/* ---- Kirajzolás ------------------------------------------------------------------------------ */
function caRender() {
  if (!caConfig) return;
  const meta = $('#caMeta');
  if (meta) {
    const when = caConfig.updatedAt ? new Date(String(caConfig.updatedAt).replace(' ', 'T') + 'Z').toLocaleString('hu-HU') : '';
    meta.textContent = caConfig.custom
      ? `Utoljára mentette: ${caConfig.updatedBy || '?'}${when ? ', ' + when : ''}.`
      : 'Most az alapértelmezett lista van érvényben.';
    if (!caConfig.canEditCommands) meta.textContent += ' A parancsos jutalmak parancsát csak a tulajdonos módosíthatja.';
  }
  $('#caList').innerHTML = caDraft.map((o, i) => caRowHtml(o, i)).join('') || '<p class="ca-empty">Nincs egy jutalom sem.</p>';
  caUpdateChances();
}

function caOptions(map, current, disabled = () => false) {
  return Object.entries(map).map(([value, label]) =>
    `<option value="${escapeHtml(value)}"${value === current ? ' selected' : ''}${disabled(value) ? ' disabled' : ''}>${escapeHtml(label)}</option>`).join('');
}

function caField(label, inner, cls = '') {
  return `<label class="ca-field ${cls}"><span>${label}</span>${inner}</label>`;
}

function caRowHtml(o, i) {
  const isNone = o.kind === 'none';
  const canCmd = !!caConfig.canEditCommands;
  const kinds = caConfig.kinds || {};
  const kindSelect = isNone
    ? `<span class="ca-kind-fixed">${escapeHtml(kinds.none || 'Nincs nyeremény')}</span>`
    : `<select class="gift-modal-input" data-ca="kind" aria-label="Típus">${caOptions(
      Object.fromEntries(Object.entries(kinds).filter(([k]) => k !== 'none')), o.kind,
      (k) => k === 'command' && !canCmd && o.kind !== 'command')}</select>`;
  const tierSelect = isNone
    ? '<span class="ca-kind-fixed">-</span>'
    : `<select class="gift-modal-input" data-ca="tier" aria-label="Ritkaság">${caOptions(
      Object.fromEntries(CA_TIER_ORDER.map((t) => [t, caConfig.tiers?.[t] || t])), o.tier)}</select>`;

  const head = `
    <div class="ca-row-main">
      <span class="ca-icon casino-prize-icon tier-${escapeHtml(o.tier || 'none')}" data-ca-icon>${casinoIconHtml(o.icon || 'none')}</span>
      ${caField('Név', `<input type="text" class="gift-modal-input" data-ca="name" maxlength="80" value="${escapeHtml(o.name || '')}" placeholder="${isNone ? 'Most nem nyertél' : 'Pl. 100 PrémiumPont'}" />`, 'ca-f-name')}
      ${caField('Típus', kindSelect, 'ca-f-kind')}
      ${caField('Ritkaság', tierSelect, 'ca-f-tier')}
      ${caField('Súly', `<input type="number" class="gift-modal-input" data-ca="weight" min="0" max="1000000" step="1" value="${escapeHtml(String(o.weight ?? 0))}" />`, 'ca-f-weight')}
      <div class="ca-chance"><span>Esély</span><b data-ca-chance>-</b></div>
      ${isNone ? '<span class="ca-del-spacer"></span>' : `<button type="button" class="ca-del" data-ca-del aria-label="Jutalom törlése" title="Törlés"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg></button>`}
    </div>`;

  let detail = '';
  if (isNone) {
    detail = '<p class="ca-hint">Ha ez jön ki, a játékos nem nyer semmit. A súlya 0 is lehet, de a sor nem törölhető.</p>';
  } else {
    const iconSel = `<select class="gift-modal-input" data-ca="icon" aria-label="Ikon">${caOptions(
      Object.fromEntries((caConfig.icons || []).filter((k) => k !== 'none').map((k) => [k, CA_ICON_LABELS[k] || k])), o.icon)}</select>`;
    const server = `<input type="text" class="gift-modal-input" data-ca="server" maxlength="60" value="${escapeHtml(o.server || '')}" placeholder="Pl. Azonnal jóváírva, Lobby" />`;
    const parts = [caField('Ikon', iconSel, 'ca-f-icon')];
    if (o.kind === 'pp') {
      parts.push(caField('PrémiumPont', `<input type="number" class="gift-modal-input" data-ca="amount" min="1" max="1000000" step="1" value="${escapeHtml(String(o.amount ?? ''))}" />`, 'ca-f-num'));
      parts.push(caField('Felirat (hol érvényes)', server, 'ca-f-wide'));
    } else if (o.kind === 'spin') {
      parts.push(caField('Ingyenes pörgetés', `<input type="number" class="gift-modal-input" data-ca="amount" min="1" max="10" step="1" value="${escapeHtml(String(o.amount ?? 1))}" />`, 'ca-f-num'));
      parts.push(caField('Felirat (hol érvényes)', server, 'ca-f-wide'));
    } else if (o.kind === 'command') {
      const locked = !canCmd;
      parts.push(caField('Felirat (hol érvényes)', server, 'ca-f-server'));
      parts.push(caField(`Parancs <small>{player} = a nyertes neve; a Lobby SolarLucky pluginja futtatja a konzolon</small>`,
        `<input type="text" class="gift-modal-input ca-cmd" data-ca="command" maxlength="300" spellcheck="false" value="${escapeHtml(o.command || '')}" placeholder="lp user {player} permission settemp ... 14d"${locked ? ' disabled title="Parancsot csak a tulajdonos módosíthat."' : ''} />`, 'ca-f-full'));
    } else if (o.kind === 'cosmetic') {
      parts.push(caField('Időtartam (nap)', `<input type="number" class="gift-modal-input" data-ca="durationDays" min="0" max="3650" step="1" value="${o.durationDays === null || o.durationDays === undefined ? '' : escapeHtml(String(o.durationDays))}" placeholder="alapérték" />`, 'ca-f-num'));
      parts.push(caField('PP helyette', `<input type="number" class="gift-modal-input" data-ca="fallbackPp" min="1" max="1000000" step="1" value="${escapeHtml(String(o.fallbackPp ?? ''))}" />`, 'ca-f-num'));
      parts.push(caField('Felirat (nem kötelező)', server, 'ca-f-wide'));
      parts.push(caPoolHtml(o, i));
    }
    detail = `<div class="ca-row-detail">${parts.join('')}</div>`;
    if (o.kind === 'cosmetic') {
      detail += '<p class="ca-hint">A sorsolás a kiválasztottak közül csak olyat ad, ami még nincs meg a játékosnak. Ha már mindegyik megvan (vagy játékbeli fiókkal játszik), helyette a megadott PP-t kapja. Üres időtartam = a kiegészítő saját alapértéke, 0 = örök.</p>';
    }
  }

  return `<div class="ca-row tier-${escapeHtml(o.tier || 'none')}${isNone ? ' is-none' : ''}" data-ca-row="${i}">${head}${detail}</div>`;
}

function caPoolHtml(o, i) {
  const ids = Array.isArray(o.cosmeticIds) ? o.cosmeticIds : [];
  const chips = ids.map((id) => {
    const c = caCosmeticById(id);
    return `<span class="ca-chip${c ? '' : ' is-missing'}">${escapeHtml(c ? c.name : `#${id} (törölve)`)}<button type="button" data-ca-unpick="${id}" aria-label="Eltávolítás">&times;</button></span>`;
  }).join('');
  const open = caOpenPicker === i;
  return `<div class="ca-pool ca-f-full">
    <div class="ca-pool-head">
      <span>Kiegészítők, amelyek közül sorsolunk <b>(${ids.length})</b></span>
      <button type="button" class="btn-outline ca-pool-btn" data-ca-picker>${open ? 'Kész' : 'Kiválasztás'}</button>
    </div>
    <div class="ca-chips">${chips || '<span class="ca-hint" style="margin:0;">Még nincs kiválasztva kiegészítő.</span>'}</div>
    ${open ? caPickerHtml(ids) : ''}
  </div>`;
}

function caPickerHtml(ids) {
  const all = caConfig.cosmetics || [];
  const q = caPickerQuery.trim().toLowerCase();
  const shown = q ? all.filter((c) => c.name.toLowerCase().includes(q)) : all;
  const items = shown.map((c) => `
    <label class="ca-pick${c.enabled ? '' : ' is-disabled'}">
      <input type="checkbox" data-ca-pick="${c.id}"${ids.includes(c.id) ? ' checked' : ''} />
      <span class="ca-pick-name">${escapeHtml(c.name)}</span>
      <span class="ca-pick-meta">${escapeHtml(CA_RARITY_LABELS[c.rarity] || c.rarity || '')}${c.enabled ? '' : ' · rejtett'}</span>
    </label>`).join('');
  return `<div class="ca-picker">
    <div class="ca-picker-tools">
      <input type="search" class="gift-modal-input" data-ca-picker-search placeholder="Keresés a kiegészítők közt..." value="${escapeHtml(caPickerQuery)}" />
      <button type="button" class="btn-outline" data-ca-pick-all>Mind (${shown.length})</button>
      <button type="button" class="btn-outline" data-ca-pick-none>Egyik sem</button>
    </div>
    <div class="ca-picker-list">${items || '<p class="ca-hint">Nincs ilyen nevű kiegészítő.</p>'}</div>
  </div>`;
}

// Az esélyek és az összesítő frissítése (a sorokat nem rajzolja újra, így a fókusz megmarad).
function caUpdateChances() {
  const total = caTotal();
  $$('#caList [data-ca-row]').forEach((row) => {
    const o = caDraft[Number(row.dataset.caRow)];
    const b = row.querySelector('[data-ca-chance]');
    if (o && b) b.textContent = total > 0 ? caPct((caWeight(o) / total) * 100) + '%' : '-';
    row.classList.toggle('is-off', !!o && caWeight(o) === 0);
  });
  const prizes = caDraft.filter((o) => o.kind !== 'none');
  const active = prizes.filter((o) => caWeight(o) > 0);
  const noWin = caDraft.filter((o) => o.kind === 'none').reduce((s, o) => s + caWeight(o), 0);
  const win = total > 0 ? ((total - noWin) / total) * 100 : 0;
  const byTier = {};
  active.forEach((o) => { byTier[o.tier] = (byTier[o.tier] || 0) + caWeight(o); });
  const rareUp = ['rare', 'epic', 'legendary'].reduce((s, t) => s + (byTier[t] || 0), 0);
  const tile = (value, label, tone) => `<div class="nr-stat nr-stat-${tone}"><b>${value}</b><span>${label}</span></div>`;
  const sum = $('#caSummary');
  if (sum) {
    sum.innerHTML =
      tile(active.length + (prizes.length > active.length ? ` <small>/ ${prizes.length}</small>` : ''), 'aktív nyeremény', 'gold') +
      tile(caPct(win) + '%', 'esély a nyerésre', 'success') +
      tile(caPct(100 - win) + '%', 'nincs nyeremény', 'danger') +
      tile(total > 0 ? caPct((rareUp / total) * 100) + '%' : '-', `ritka vagy jobb (${caConfig?.pityLimit || 8} pörgetés után garantált)`, 'orange');
  }
  const bar = $('#caTierBar');
  if (bar) {
    bar.innerHTML = total > 0
      ? (noWin ? `<span class="tier-none" style="flex:${noWin}" title="Nincs nyeremény: ${caPct((noWin / total) * 100)}%"></span>` : '') +
        CA_TIER_ORDER.filter((t) => byTier[t]).map((t) =>
          `<span class="tier-${t}" style="flex:${byTier[t]}" title="${escapeHtml(caConfig.tiers?.[t] || t)}: ${caPct((byTier[t] / total) * 100)}%"></span>`).join('')
      : '';
  }
}

/* ---- Szerkesztés ----------------------------------------------------------------------------- */
function caRerenderRow(i) {
  const row = $(`#caList [data-ca-row="${i}"]`);
  if (!row) { caRender(); return; }
  row.outerHTML = caRowHtml(caDraft[i], i);
  caUpdateChances();
}

function caOnInput(e) {
  const el = e.target;
  const row = el.closest('[data-ca-row]');
  if (!row) return;
  const i = Number(row.dataset.caRow);
  const o = caDraft[i];
  if (!o) return;

  if (el.matches('[data-ca-picker-search]')) {
    caPickerQuery = el.value;
    const list = row.querySelector('.ca-picker');
    if (list) {
      const pos = el.selectionStart;
      list.outerHTML = caPickerHtml(o.cosmeticIds || []);
      const again = row.querySelector('[data-ca-picker-search]');
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    }
    return;
  }
  if (el.matches('[data-ca-pick]')) {
    const id = Number(el.dataset.caPick);
    const ids = new Set(o.cosmeticIds || []);
    if (el.checked) ids.add(id); else ids.delete(id);
    o.cosmeticIds = [...ids];
    caRefreshPool(row, i);
    caSetDirty(true);
    return;
  }

  const key = el.dataset.ca;
  if (!key) return;
  caSetDirty(true);
  if (key === 'weight' || key === 'amount' || key === 'fallbackPp') {
    o[key] = el.value === '' ? '' : Number(el.value);
    if (key === 'weight') caUpdateChances();
    return;
  }
  if (key === 'durationDays') { o.durationDays = el.value === '' ? null : Number(el.value); return; }
  if (key === 'kind') {
    const prevDefault = CA_DEFAULT_ICON[o.kind];
    const prevServer = CA_DEFAULT_SERVER[o.kind] || '';
    o.kind = el.value;
    if (!o.icon || o.icon === prevDefault) o.icon = CA_DEFAULT_ICON[o.kind] || o.icon;
    if (!o.server || o.server === prevServer) o.server = CA_DEFAULT_SERVER[o.kind] || '';
    if (o.kind === 'pp' && !o.amount) o.amount = 50;
    if (o.kind === 'spin') o.amount = Math.min(10, Math.max(1, Number(o.amount) || 1));
    if (o.kind === 'cosmetic') {
      if (!Array.isArray(o.cosmeticIds)) o.cosmeticIds = [];
      if (!o.fallbackPp) o.fallbackPp = 100;
      if (o.durationDays === undefined) o.durationDays = null;
      caOpenPicker = i;
      caPickerQuery = '';
    }
    caRerenderRow(i);
    return;
  }
  o[key] = el.value;
  if (key === 'tier') { row.className = row.className.replace(/tier-\w+/, 'tier-' + o.tier); row.querySelector('[data-ca-icon]').className = `ca-icon casino-prize-icon tier-${o.tier}`; caUpdateChances(); }
  if (key === 'icon') row.querySelector('[data-ca-icon]').innerHTML = casinoIconHtml(o.icon);
}

function caRefreshPool(row, i) {
  const pool = row.querySelector('.ca-pool');
  if (!pool) return;
  const search = pool.querySelector('[data-ca-picker-search]');
  const scroll = pool.querySelector('.ca-picker-list')?.scrollTop || 0;
  pool.outerHTML = caPoolHtml(caDraft[i], i);
  const list = row.querySelector('.ca-picker-list');
  if (list) list.scrollTop = scroll;
  if (search && document.activeElement === search) row.querySelector('[data-ca-picker-search]')?.focus();
}

function caOnClick(e) {
  const row = e.target.closest('[data-ca-row]');
  if (!row) return;
  const i = Number(row.dataset.caRow);
  const o = caDraft[i];
  if (!o) return;

  if (e.target.closest('[data-ca-del]')) {
    const label = o.name ? `„${o.name}”` : 'ezt a jutalmat';
    if (!window.confirm(`Biztosan törlöd ${label} a listából? (A mentésig visszavonható.)`)) return;
    caDraft.splice(i, 1);
    if (caOpenPicker === i) caOpenPicker = null;
    else if (caOpenPicker !== null && caOpenPicker > i) caOpenPicker--;
    caSetDirty(true);
    caRender();
    return;
  }
  if (e.target.closest('[data-ca-picker]')) {
    caOpenPicker = caOpenPicker === i ? null : i;
    caPickerQuery = '';
    caRefreshPool(row, i);
    if (caOpenPicker === i) row.querySelector('[data-ca-picker-search]')?.focus();
    return;
  }
  const unpick = e.target.closest('[data-ca-unpick]');
  if (unpick) {
    const id = Number(unpick.dataset.caUnpick);
    o.cosmeticIds = (o.cosmeticIds || []).filter((x) => x !== id);
    caSetDirty(true);
    caRefreshPool(row, i);
    return;
  }
  if (e.target.closest('[data-ca-pick-all]') || e.target.closest('[data-ca-pick-none]')) {
    const q = caPickerQuery.trim().toLowerCase();
    const shown = (caConfig.cosmetics || []).filter((c) => !q || c.name.toLowerCase().includes(q)).map((c) => c.id);
    const ids = new Set(o.cosmeticIds || []);
    if (e.target.closest('[data-ca-pick-all]')) shown.forEach((id) => ids.add(id));
    else shown.forEach((id) => ids.delete(id));
    o.cosmeticIds = [...ids];
    caSetDirty(true);
    caRefreshPool(row, i);
  }
}

function caAdd() {
  if (!caConfig) return;
  caDraft.push({ id: '', kind: 'pp', name: '', tier: 'common', icon: 'pp', weight: 10, amount: 50, server: 'Azonnal jóváírva' });
  caOpenPicker = null;
  caSetDirty(true);
  caRender();
  const last = $('#caList [data-ca-row]:last-child');
  if (last) {
    last.scrollIntoView({ behavior: 'smooth', block: 'center' });
    last.querySelector('[data-ca="name"]')?.focus({ preventScroll: true });
  }
}

function caLoadDefaults() {
  if (!caConfig) return;
  if (!window.confirm('Betöltöd az alapértelmezett nyereménylistát? A jelenlegi sorok a mentésig nem vesznek el, az „Változtatások elvetése” gombbal visszahozhatók.')) return;
  caDraft = caClone(caConfig.defaults);
  caOpenPicker = null;
  caSetDirty(true);
  caRender();
  caResult('Az alapértelmezett lista betöltve. Mentéssel lesz érvényes.', 'success');
}

function caRevert() {
  if (!caConfig) return;
  caDraft = caClone(caConfig.outcomes);
  caOpenPicker = null;
  caSetDirty(false);
  caRender();
}

async function caSave() {
  const btn = $('#caSaveBtn');
  if (!caConfig || !btn) return;
  btn.disabled = true;
  caResult('Mentés...');
  try {
    const res = await fetch(BACKEND_URL + '/api/casino/admin/config', {
      method: 'PUT',
      headers: caHeaders(true),
      body: JSON.stringify({ outcomes: caDraft })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || 'Nem sikerült menteni.');
    caApplyConfig(data);
    caResult('Mentve. A Casino oldalon már az új nyereménylista látszik.', 'success');
    showToast('Casino jutalmak mentve.');
  } catch (err) {
    caResult(err.message || 'Nem sikerült elérni a szervert.', 'error');
    btn.disabled = false;
  }
}

(function initCasinoAdmin() {
  const list = $('#caList');
  if (!list) return;
  list.addEventListener('input', caOnInput);
  list.addEventListener('click', caOnClick);
  $('#caAddBtn')?.addEventListener('click', caAdd);
  $('#caDefaultsBtn')?.addEventListener('click', caLoadDefaults);
  $('#caRevertBtn')?.addEventListener('click', caRevert);
  $('#caSaveBtn')?.addEventListener('click', caSave);
  window.addEventListener('beforeunload', (e) => {
    if (caDirty) { e.preventDefault(); e.returnValue = ''; }
  });
})();
