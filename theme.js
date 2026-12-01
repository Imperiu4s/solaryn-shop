(function () {
  // Megjelenés (lekerekítés, üveghatás, háttérfények, mozgás, betűtípus, ablakszín): eszközönként mentve, és már a betöltéskor
  // érvényes, hogy ne villanjon fel az alapértelmezett kinézet. A beállító panelt a shell.js kezeli.
  const LOOK_KEY = 'solarcenter.look';
  const LOOK_DEFAULTS = { round: 1, glass: 'clear', orbs: 'on', motion: 'full', font: 'poppins', win: 'theme' };
  const LOOK_ALLOWED = { glass: ['clear', 'soft', 'solid'], orbs: ['on', 'off'], motion: ['full', 'reduced'], font: ['poppins', 'system', 'serif', 'pixel'] };
  const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  // #rrggbb -> oklch (világosság 0–1, telítettség, árnyalat fokban). Az ablakszínt a CSS ebből számolja.
  function hexToOklch(hex) {
    const lin = (i) => { const u = parseInt(hex.slice(i, i + 2), 16) / 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; };
    const r = lin(1), g = lin(3), b = lin(5);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q;
    const c = Math.hypot(A, B);
    return { l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * q, c: c < 0.002 ? 0 : c, h: c < 0.002 ? 0 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
  }
  function readLook() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LOOK_KEY)) || {}; } catch { saved = {}; }
    const look = Object.assign({}, LOOK_DEFAULTS);
    const r = Number(saved.round);
    if (Number.isFinite(r)) look.round = Math.max(0, Math.min(1.6, r));
    Object.keys(LOOK_ALLOWED).forEach((k) => { if (LOOK_ALLOWED[k].includes(saved[k])) look[k] = saved[k]; });
    if (saved.win === 'theme' || isHex(saved.win)) look.win = saved.win.toLowerCase();
    return look;
  }
  function applyLook(look) {
    const root = document.documentElement;
    // Csak azt írjuk át, ami tényleg változott: a gyökér minden módosítása az egész oldal stílusát újraszámoltatja.
    const setVar = (name, value) => { if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value); };
    const setData = (key, value) => { if (root.dataset[key] !== value) root.dataset[key] = value; };
    setVar('--round', String(look.round));
    setData('glass', look.glass);
    setData('orbs', look.orbs);
    setData('motion', look.motion);
    setData('font', look.font);
    if (isHex(look.win)) {
      const w = hexToOklch(look.win);
      setVar('--win-l', w.l.toFixed(3));
      setVar('--win-c', w.c.toFixed(3));
      setVar('--win-h', w.h.toFixed(1));
      setData('win', 'custom');
    } else {
      ['--win-l', '--win-c', '--win-h'].forEach((p) => { if (root.style.getPropertyValue(p)) root.style.removeProperty(p); });
      setData('win', 'theme');
    }
  }
  function saveLook(look) {
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch {  }
  }
  applyLook(readLook());
  window.SolarLook = { read: readLook, apply: applyLook, save: saveLook, oklch: hexToOklch, defaults: Object.assign({}, LOOK_DEFAULTS) };

  const STORAGE_KEY = 'solarcenter.theme';

  const PREV_KEY = 'solarcenter.theme.beforeSeason';

  const SEASON_CACHE_KEY = 'solarcenter.seasonal';

  const AUTO_KEY_PREFIX = 'solarcenter.seasonAuto.';
  const BACKEND = 'https://api.solaryn.hu:25572';
  const NEW_BADGE_DAYS = 14;

  const THEMES = [
    { key: 'solaryn', label: 'Solaryn sötét' },
    { key: 'solaryn-light', label: 'Solaryn világos' },
    { key: 'ice', label: 'Jégkék' },
    { key: 'crimson', label: 'Bíbor' },
    { key: 'emerald', label: 'Smaragd' },
    { key: 'amethyst', label: 'Ametiszt' },
    { key: 'turquoise', label: 'Türkiz' }
  ];

  const SEASONAL_KEYS = ['halloween', 'christmas', 'newyear', 'valentine', 'carnival', 'easter', 'national', 'summer'];
  const SEASONAL_LABELS = {
    halloween: 'Halloween', christmas: 'Karácsony', newyear: 'Újév', valentine: 'Valentin-nap',
    carnival: 'Farsang', easter: 'Húsvét', national: 'Nemzeti ünnep', summer: 'Nyár'
  };

  // Témánként: fő szín, második szín és a jelkép, ami az átalakuláskor kirajzolódik.
  const LOOK = {
    solaryn: ['#ffc42e', '#ff7a3d', 'sun'],
    'solaryn-light': ['#e0a000', '#e0601b', 'sun'],
    ice: ['#4fd3ff', '#b8f0ff', 'flake'],
    crimson: ['#ff4d6d', '#1a0a0d', 'dots'],
    emerald: ['#3ee08a', '#b6ff6a', 'paw'],
    amethyst: ['#b565ff', '#f0d0ff', 'wing'],
    turquoise: ['#2dd4bf', '#a7fff2', 'shell'],
    halloween: ['#ff8a1f', '#b46cff', 'star'],
    christmas: ['#ff4f4f', '#f2c14e', 'flake'],
    newyear: ['#f5cf5b', '#b9c6ff', 'star'],
    valentine: ['#ff5c8a', '#ff9ec0', 'heart'],
    carnival: ['#ffd23f', '#43d3ff', 'star'],
    easter: ['#f7b3d4', '#c8f2d0', 'heart'],
    national: ['#e8343f', '#3fae5a', 'star'],
    summer: ['#ffcf3a', '#2fd0e3', 'sun']
  };

  const SHAPES = {
    sun: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="9" fill="currentColor"/><g fill="currentColor"><rect x="22" y="2" width="4" height="9"/><rect x="22" y="37" width="4" height="9"/><rect x="2" y="22" width="9" height="4"/><rect x="37" y="22" width="9" height="4"/><rect x="22" y="2" width="4" height="9" transform="rotate(45 24 24)"/><rect x="22" y="37" width="4" height="9" transform="rotate(45 24 24)"/><rect x="2" y="22" width="9" height="4" transform="rotate(45 24 24)"/><rect x="37" y="22" width="9" height="4" transform="rotate(45 24 24)"/></g></svg>',
    flake: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M24 3v42M5.8 13.5l36.4 21M5.8 34.5l36.4-21"/><path d="M18 7l6 5 6-5M18 41l6-5 6 5M5 21l7.4-1.2L10.6 12.5M43 27l-7.4 1.2 1.8 7.3M5 27l7.4 1.2-1.8 7.3M43 21l-7.4-1.2 1.8-7.3"/></svg>',
    dots: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="currentColor"/><path d="M24 3v42" stroke="#120607" stroke-width="2.5"/><g fill="#120607"><circle cx="15" cy="15" r="4.2"/><circle cx="33" cy="15" r="4.2"/><circle cx="12" cy="28" r="3.6"/><circle cx="36" cy="28" r="3.6"/><circle cx="18" cy="38" r="3.4"/><circle cx="30" cy="38" r="3.4"/></g></svg>',
    paw: '<svg viewBox="0 0 48 48" fill="currentColor"><ellipse cx="24" cy="32" rx="11" ry="9.5"/><ellipse cx="10" cy="20" rx="4.6" ry="6" transform="rotate(-20 10 20)"/><ellipse cx="19" cy="11" rx="4.6" ry="6.2" transform="rotate(-6 19 11)"/><ellipse cx="29" cy="11" rx="4.6" ry="6.2" transform="rotate(6 29 11)"/><ellipse cx="38" cy="20" rx="4.6" ry="6" transform="rotate(20 38 20)"/></svg>',
    wing: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M23 22C18 8 6 4 3 8c-3 5 2 14 13 15-9 2-11 10-7 13 4 4 11-1 14-11z"/><path d="M25 22C30 8 42 4 45 8c3 5-2 14-13 15 9 2 11 10 7 13-4 4-11-1-14-11z"/><rect x="22.6" y="14" width="2.8" height="22" rx="1.4"/></svg>',
    shell: '<svg viewBox="0 0 48 48"><path d="M24 3l18 10.5v21L24 45 6 34.5v-21z" fill="currentColor"/><path d="M24 15l8 4.6v9.2L24 33.4l-8-4.6v-9.2z" fill="none" stroke="#062220" stroke-width="2.4"/><path d="M24 3v12M42 13.5l-10 6M42 34.5l-10-5.7M24 45V33.4M6 34.5l10-5.7M6 13.5l10 6" stroke="#062220" stroke-width="2.4"/></svg>',
    heart: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M24 43S4 30.5 4 17.5C4 10.6 9.3 6 15 6c4 0 7.3 2.2 9 5.4C25.7 8.2 29 6 33 6c5.7 0 11 4.6 11 11.5C44 30.5 24 43 24 43z"/></svg>',
    star: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M24 2l5.6 15.4L46 18l-13 10.2L37.6 45 24 35.6 10.4 45 15 28.2 2 18l16.4-.6z"/></svg>'
  };

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };

  function readCache() {
    try {
      const list = JSON.parse(store.get(SEASON_CACHE_KEY) || '[]');
      return Array.isArray(list) ? list.filter((t) => t && SEASONAL_KEYS.includes(t.key)) : [];
    } catch {
      return [];
    }
  }

  let seasonal = readCache();
  let previewKey = null;
  let previewLabel = null;

  const isSeasonal = (key) => SEASONAL_KEYS.includes(key);
  const isAvailable = (key) => THEMES.some((t) => t.key === key) || seasonal.some((t) => t.key === key) || key === previewKey;
  const labelOf = (key) => {
    const base = THEMES.find((t) => t.key === key);
    if (base) return base.label;
    const s = seasonal.find((t) => t.key === key);
    if (s && s.label) return s.label;
    if (key === previewKey && previewLabel) return previewLabel;
    return SEASONAL_LABELS[key] || key;
  };
  const lookOf = (key) => LOOK[key] || LOOK.solaryn;

  // Saját kurzor: lekerekített sarkú, szár nélküli nyílhegy, mindig sárga (témától függetlenül).
  // Alapból sárga körvonal, kívül vékony sötét szegély, belül halvány sötét kitöltés (világos háttéren is
  // jól látszik); kattintható elem fölött ugyanez tömör sárgával kitöltve. A hegye a kattintási pont.
  // A bal éle függőleges, így csak kb. 25 fokra dől (nem 45-re), és rövidebb, mint egy átlagos nyíl.
  const CURSOR_YELLOW = '#ffc42e';
  const CURSOR_PATH = 'M3 3.6Q3 3 3.46 3.39L13.21 11.75Q13.78 12.24 13.03 12.23L8.62 12.19Q7.22 12.18 6.32 13.25L3.48 16.63Q3 17.2 3 16.45Z';
  function cursorSvg(filled) {
    const inner = filled ? CURSOR_YELLOW : 'rgba(20,15,7,.45)';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 20 20">'
      + `<path d="${CURSOR_PATH}" fill="none" stroke="#140f07" stroke-width="3.6" stroke-linejoin="round"/>`
      + `<path d="${CURSOR_PATH}" fill="${inner}" stroke="${CURSOR_YELLOW}" stroke-width="1.8" stroke-linejoin="round"/>`
      + '</svg>';
  }
  function applyCursor() {
    const style = document.documentElement.style;
    if (style.getPropertyValue('--cur-default')) return;
    const url = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 4`;
    style.setProperty('--cur-default', `${url(cursorSvg(false))}, auto`);
    style.setProperty('--cur-pointer', `${url(cursorSvg(true))}, pointer`);
  }

  function getSavedTheme() {
    const v = store.get(STORAGE_KEY);
    return v && isAvailable(v) ? v : 'solaryn';
  }

  function applyTheme(key) {
    document.documentElement.setAttribute('data-theme', key);
    applyCursor();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#111015');
    renderChip();
  }

  function setTheme(key) {
    const current = getSavedTheme();
    if (isSeasonal(key) && !isSeasonal(current)) store.set(PREV_KEY, current);
    applyTheme(key);
    store.set(STORAGE_KEY, key);
    renderDropdown();
  }

  applyTheme(getSavedTheme());

  // Bejelentkezett játékosnak ne villanjon fel a belépőlap betöltés közben.
  try {
    if (store.get('solarcenter_active_username') && JSON.parse(store.get('solarcenter_accounts') || '[]').length) {
      document.documentElement.classList.add('has-session');
    }
  } catch {}

  function isNew(t) {
    if (t.mode !== 'live' || !t.activatedAt) return false;
    const at = new Date(t.activatedAt).getTime();
    return Number.isFinite(at) && Date.now() - at < NEW_BADGE_DAYS * 86400000;
  }

  function activeToken() {
    try {
      const accounts = JSON.parse(store.get('solarcenter_accounts') || '[]');
      const active = store.get('solarcenter_active_username');
      const acc = Array.isArray(accounts) ? accounts.find((a) => a.username === active) : null;
      return acc && acc.token ? acc.token : null;
    } catch {
      return null;
    }
  }

  function reconcile() {
    for (const t of seasonal) {
      if (!t.autoApply || !t.activatedAt) continue;
      const flag = AUTO_KEY_PREFIX + t.key + '.' + t.activatedAt;
      if (store.get(flag)) continue;
      store.set(flag, '1');
      setTheme(t.key);
    }
    const saved = store.get(STORAGE_KEY);
    if (saved && isSeasonal(saved) && !isAvailable(saved)) {
      const prev = store.get(PREV_KEY);
      const fallback = prev && THEMES.some((t) => t.key === prev) ? prev : 'solaryn';
      store.del(PREV_KEY);
      applyTheme(fallback);
      store.set(STORAGE_KEY, fallback);
    }
  }

  async function refresh() {
    try {
      const token = activeToken();
      const res = await fetch(BACKEND + '/api/themes/seasonal', token ? { headers: { Authorization: 'Bearer ' + token } } : undefined);
      const data = await res.json();
      if (!data || !data.ok || !Array.isArray(data.themes)) return;
      seasonal = data.themes.filter((t) => t && isSeasonal(t.key));
      store.set(SEASON_CACHE_KEY, JSON.stringify(seasonal));
    } catch {
      return;
    }
    reconcile();
    applyTheme(getSavedTheme());
    renderDropdown();
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function optionHtml(key, label, badge) {
    const current = document.documentElement.getAttribute('data-theme') || getSavedTheme();
    return `<button type="button" role="menuitemradio" aria-checked="${key === current}" class="topbar-theme-option${key === current ? ' active' : ''}" data-theme="${key}">`
      + `<span class="t-swatch" style="--sw:${lookOf(key)[0]}"></span><span class="t-label">${esc(label)}</span>`
      + `${badge ? `<span class="topbar-theme-badge topbar-theme-badge-${badge.cls}">${badge.text}</span>` : ''}</button>`;
  }

  function renderChip() {
    const ico = document.getElementById('topbarThemeIco');
    const name = document.getElementById('topbarThemeName');
    const key = document.documentElement.getAttribute('data-theme') || 'solaryn';
    if (ico) ico.style.background = lookOf(key)[0];
    if (name) name.textContent = labelOf(key);
  }

  function renderDropdown() {
    const dropdown = document.getElementById('topbarThemeDropdown');
    if (!dropdown) return;
    const seasonalItems = seasonal.map((t) => optionHtml(t.key, t.label || SEASONAL_LABELS[t.key] || t.key,
      t.mode === 'test' ? { cls: 'test', text: 'Teszt' } : (isNew(t) ? { cls: 'new', text: 'Új' } : null)));
    if (previewKey && !seasonal.some((t) => t.key === previewKey)) {
      seasonalItems.push(optionHtml(previewKey, previewLabel || previewKey, { cls: 'test', text: 'Előnézet' }));
    }
    dropdown.innerHTML = '<div class="topbar-theme-head">Téma</div>' + seasonalItems.join('')
      + (seasonalItems.length ? '<div class="topbar-theme-sep" role="separator"></div>' : '')
      + THEMES.map((t) => optionHtml(t.key, t.label, null)).join('')
      + '<div class="topbar-theme-sep" role="separator"></div>'
      + '<button type="button" class="topbar-theme-custom" data-open-look><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>Megjelenés testreszabása</button>';
    renderChip();
  }

  function preview(key, label) {
    if (!isSeasonal(key)) return;
    previewKey = key;
    previewLabel = label || key;
    applyTheme(key);
    renderDropdown();
  }
  function endPreview() {
    previewKey = null;
    previewLabel = null;
    applyTheme(getSavedTheme());
    renderDropdown();
  }

  // ---- Átalakulás ------------------------------------------------------------------------------
  const WAVE_DELAY = 560;
  const WAVE_DUR = 900;
  let transforming = false;

  // A hullám ugyanazzal a görbével megy, mint a CSS (cubic-bezier(.55,.05,.45,.95)):
  // kiszámoljuk, mikor ér a hullám egy adott magasságba, hogy a minta pont mögötte rajzolódjon ki.
  function bezierTimeFor(progress) {
    const x1 = 0.55, y1 = 0.05, x2 = 0.45, y2 = 0.95;
    const at = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, y1, y2) < progress) lo = mid; else hi = mid;
    }
    const s = (lo + hi) / 2;
    return at(s, x1, x2);
  }

  function buildFx(key, withVT) {
    const [c, c2, shape] = lookOf(key);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const fx = document.createElement('div');
    fx.className = 'tfx' + (withVT ? '' : ' no-vt');
    fx.setAttribute('aria-hidden', 'true');
    fx.style.setProperty('--c', c);
    fx.style.setProperty('--c2', c2);
    let html = '<div class="tfx-vignette"></div>';
    if (!withVT) html += '<div class="tfx-cover"></div>';

    // 1) Szikrák spirálban az ékszerbe
    const reach = Math.hypot(w, h) * 0.42;
    for (let i = 0; i < 26; i++) {
      const s = 6 + Math.random() * 12;
      const col = i % 3 === 0 ? '#fff' : (i % 3 === 1 ? c : c2);
      html += `<i class="tfx-spark in" style="--s:${s.toFixed(1)}px;--col:${col};--r0:${Math.round(Math.random() * 360)}deg;--dist:${Math.round(reach * (0.55 + Math.random() * 0.5))}px;--d:${Math.round(420 + Math.random() * 260)}ms;--delay:${Math.round(Math.random() * 220)}ms"></i>`;
    }
    html += '<div class="tfx-core"><svg class="tfx-swirl" viewBox="0 0 180 180"><circle class="s1" cx="90" cy="90" r="70"/><circle class="s2" cx="90" cy="90" r="56"/><circle class="s3" cx="90" cy="90" r="82"/></svg><div class="tfx-jewel"></div></div>';

    // 2) Fényhullám és a minta kirajzolódása mögötte
    html += '<div class="tfx-wave"></div>';
    const cols = Math.max(4, Math.round(w / 170));
    const rows = Math.max(3, Math.round(h / 170));
    const cellW = w / cols;
    const cellH = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        if (Math.random() < 0.28) continue;
        const x = (k + 0.2 + Math.random() * 0.6) * cellW;
        const y = (r + 0.2 + Math.random() * 0.6) * cellH;
        const t = WAVE_DELAY + bezierTimeFor(Math.min(1, y / h)) * WAVE_DUR + 40;
        const s = 22 + Math.random() * 26;
        html += `<span class="tfx-mark" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--s:${s.toFixed(0)}px;--delay:${Math.round(t)}ms">${SHAPES[shape]}</span>`;
      }
    }

    // 3) Felvillanás, lökéshullám, jelkép, név, szikraeső
    html += '<div class="tfx-flash"></div><div class="tfx-ring"></div><div class="tfx-ring r2"></div>';
    html += `<div class="tfx-emblem">${SHAPES[shape]}</div><div class="tfx-name">${esc(labelOf(key))}</div>`;
    for (let i = 0; i < 34; i++) {
      const s = 6 + Math.random() * 14;
      const col = i % 3 === 0 ? '#fff' : (i % 3 === 1 ? c : c2);
      html += `<i class="tfx-spark out" style="--s:${s.toFixed(1)}px;--col:${col};--r0:${Math.round((i / 34) * 360 + Math.random() * 10)}deg;--dist:${Math.round(reach * (0.35 + Math.random() * 0.65))}px;--d:${Math.round(700 + Math.random() * 500)}ms;--delay:${Math.round(1400 + Math.random() * 120)}ms"></i>`;
    }
    fx.innerHTML = html;
    return fx;
  }

  // Az átváltozás mindig lefut, semmilyen beállítás nem kapcsolja ki (sem a rendszer „kevesebb mozgás”
  // beállítása, sem a Megjelenés panel). Csak akkor marad el, ha már fut egy, ugyanarra a témára váltanánk,
  // vagy a lap nem látszik.
  function transformTo(key, run) {
    const current = document.documentElement.getAttribute('data-theme');
    if (transforming || key === current || document.visibilityState === 'hidden') { run(); return; }
    transforming = true;
    const btn = document.getElementById('topbarThemeBtn');
    if (btn) btn.classList.add('tfx-busy');
    const finish = (fx) => {
      setTimeout(() => {
        if (fx) fx.remove();
        document.documentElement.classList.remove('tfx-run');
        if (btn) btn.classList.remove('tfx-busy');
        transforming = false;
      }, 2500);
    };

    if (document.startViewTransition) {
      let fx = null;
      document.documentElement.classList.add('tfx-run');
      const vt = document.startViewTransition(() => {
        run();
        fx = buildFx(key, true);
        document.body.appendChild(fx);
      });
      vt.ready.catch(() => {});
      vt.finished.catch(() => {}).finally(() => document.documentElement.classList.remove('tfx-run'));
      vt.updateCallbackDone.then(() => finish(fx), () => finish(fx));
      return;
    }

    const fx = buildFx(key, false);
    document.body.appendChild(fx);
    setTimeout(run, 1050);
    finish(fx);
  }

  window.SolarTheme = { refresh, preview, endPreview, transformTo, current: () => document.documentElement.getAttribute('data-theme') };

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('topbarThemeBtn');
    const dropdown = document.getElementById('topbarThemeDropdown');
    if (!btn || !dropdown) return;
    dropdown.setAttribute('role', 'menu');
    btn.setAttribute('aria-haspopup', 'menu');

    renderDropdown();

    const close = () => {
      dropdown.classList.add('hidden');
      btn.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    };
    const toggle = () => {
      const open = dropdown.classList.toggle('hidden') === false;
      btn.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', (e) => {
      if (e.target.closest('#topbarThemeDropdown')) return;
      e.stopPropagation();
      toggle();
    });
    btn.addEventListener('keydown', (e) => {
      if (e.target !== btn) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      if (e.key === 'Escape') close();
    });
    document.addEventListener('click', close);
    dropdown.addEventListener('click', (e) => {
      // Csak a lista saját téma-elemei számítanak (a closest különben a <html data-theme>-ig is felérne,
      // és a lista többi gombját, pl. a Megjelenés testreszabását is témaválasztásnak venné).
      const opt = e.target.closest('.topbar-theme-option[data-theme]');
      if (!opt || !dropdown.contains(opt)) return;
      e.stopPropagation();
      const key = opt.dataset.theme;
      close();
      const run = () => {
        if (key === previewKey && !seasonal.some((t) => t.key === key)) {
          applyTheme(key);
          renderDropdown();
        } else {
          previewKey = null;
          setTheme(key);
        }
      };
      transformTo(key, run);
    });

    refresh();
  });
})();
