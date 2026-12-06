/* A SolarCenter kerete („Üveg és fény"): az oldalak fejléce (ikon, cím, füllapok, egyenleg), súgóblokk,
   morzsamenü, köszöntés, az IP másolása, a lebegő menü (felugró listák, átcsúszó arany buborék)
   és a finom mozgások (számok felpörgése, beúszás, élesedő oldalváltás). Az app.js logikájához nem nyúl. */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Kevesebb mozgás: a rendszerbeállítás vagy a Megjelenés panel „Visszafogott” választása.
  const reduced = () => motionQuery.matches || document.documentElement.dataset.motion === 'reduced';

  const PARENT_VIEW = {
    playerProfile: { label: 'Játékosprofil', group: 'Közösség' },
    deviceDetail: { label: 'Eszköz részletei', group: 'Admin' },
    revenueDetail: { label: 'Havi részletek', group: 'Admin' },
    legal: { label: 'Jogi információk', group: '' }
  };

  // Csoport nélküli oldalak felirata a fejlécsáv tetején.
  const EYEBROW = { ranks: 'Bolt', sanction: 'Bolt', security: 'Fiók', faq: 'Súgó', legal: 'Súgó' };

  const LEADS = {
    wallet: 'Forintban vezetett keret. Kártyával töltheted fel, vagy PrémiumPontból válthatod vissza.',
    coin: 'A PP vásárlás után azonnal megjelenik a Centerben, a kliensben és minden szerveren.',
    ranks: 'Rangot PrémiumPontból veszel. A plugin a levonás után azonnal beállítja.',
    transfer: 'Küldj PP-t más játékosnak. Minden átutalásra 10% díj jön.',
    ledger: 'Minden esemény, ami a PrémiumPont-egyenlegedet érinti.',
    redeem: 'Írd be a kapott ajándékkódot. A jutalom automatikusan a fiókodra kerül.',
    skin: 'PNG, 64x64 vagy annak többszöröse, egészen 2048x2048-ig. Ugyanez látszik a szerveren és a launcherben.',
    cosmetics: 'A kiegészítők a SolarClientben látszanak, texture pack nélkül. Helyenként egyet viselhetsz.',
    sanction: 'Lerövidítheted az aktív némításod vagy kitiltásod idejét. A teljes feloldást ticketben kérheted.',
    security: 'Kétlépcsős azonosítás és biztonsági kód. Bekapcsolhatod egyszerre mindkettőt, vagy csak az egyiket.',
    faq: 'A leggyakoribb kérdések. Ha nem találod a választ, írj nekünk Discordon.',
    rules: 'Mindenkire vonatkozik a szerveren, a SolarClientben és a Discordon. Kérdésnél hivatkozz a pont számára (pl. 1.14). Utolsó módosítás: 2026.12.06.'
  };

  // Oldalikonok (24x24, vonalas). Ami nincs itt, az a menüsáv ikonját kapja.
  const P = {
    home: '<path d="M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    wallet: '<path d="M3 6h18v13H3zM3 10h18M16 14.5h2"/>',
    transfer: '<path d="M4 8h14M15 4.5 18.5 8 15 11.5M20 16H6M9 12.5 5.5 16 9 19.5"/>',
    gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7c-1.2-2.8-5-3.4-5-1.2C7 7 9.5 7 12 7zm0 0c1.2-2.8 5-3.4 5-1.2C17 7 14.5 7 12 7z"/>',
    list: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h4"/>',
    crown: '<path d="M3 8l4 3 5-6 5 6 4-3-2 11H5z"/>',
    shirt: '<path d="M8.5 3 3 6l2 4.5 3-1.2V21h8V9.3l3 1.2L21 6l-5.5-3c-.4 1.8-1.7 3-3.5 3s-3.1-1.2-3.5-3z"/>',
    star: '<path d="M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5z"/>',
    shop: '<path d="M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9h16M10 20v-5h4v5"/>',
    swap: '<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
    hourglass: '<path d="M7 3h10M7 21h10M8 3v3l4 6-4 6v3M16 3v3l-4 6 4 6v3"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
    dice: '<path d="M4 4h16v16H4z"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="3" stroke-linecap="square"/>',
    clipboard: '<path d="M9 3h6v3H9zM7 4.5H5V21h14V4.5h-2M8.5 11h7M8.5 15h4"/>',
    calendar: '<path d="M3 5h18v16H3zM3 10h18M8 3v4M16 3v4"/>',
    shield: '<path d="M12 3l7 3v6c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2-2.5 3.7M12 17h.01"/>',
    doc: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    admin: '<path d="M12 3l7 3v5.5c0 4.6-3 7.8-7 9.5-4-1.7-7-4.9-7-9.5V6z"/><path d="M12 9v4M12 16h.01"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
    monitor: '<path d="M3 4h18v12H3zM8 20h8M12 16v4"/>',
    megaphone: '<path d="M3 10v4h4l6 4V6l-6 4zM17 9a4 4 0 0 1 0 6"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>',
    tasks: '<path d="M4 6l2 2 3-3M11 7h9M4 13l2 2 3-3M11 14h9M11 20h9"/>',
    lock: '<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"/>',
    tag: '<path d="M3 12V3h9l9 9-9 9zM7.5 7.5h.01"/>',
    badge: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
    scale: '<path d="M12 3v17M7 20h10M4.5 7h15"/><path d="M4.5 7 2 13a3 3 0 0 0 5 0zM19.5 7 17 13a3 3 0 0 0 5 0z"/>'
  };
  const VIEW_ICON = {
    home: 'home', coin: 'bag', wallet: 'wallet', transfer: 'transfer', redeem: 'gift', ledger: 'list', ranks: 'crown',
    skin: 'shirt', cosmetics: 'star', market: 'shop', trades: 'swap', sanction: 'hourglass', players: 'search',
    casino: 'dice', staffApply: 'clipboard', mediaCalendar: 'calendar', security: 'shield', faq: 'help', rules: 'scale', legal: 'doc',
    playerProfile: 'person', deviceDetail: 'monitor', revenue: 'chart', revenueDetail: 'chart', analytics: 'chart',
    staffStats: 'chart', purchaseLogs: 'list', staffActionLogs: 'list', newsAdmin: 'megaphone', permissions: 'key',
    staffTasks: 'tasks', shopLock: 'lock', discounts: 'tag', coupons: 'tag', creatorCodes: 'tag', badges: 'badge',
    registeredPlayers: 'person', paymentsAdmin: 'wallet', bundlesAdmin: 'bag', cosmeticsAdmin: 'star', mobsAdmin: 'star',
    defaultMediaAdmin: 'shirt', nameRules: 'doc', rankPerksAdmin: 'crown', staffAppsAdmin: 'clipboard', seasonalThemesAdmin: 'calendar', casinoAdmin: 'dice'
  };
  const iconSvg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.admin}</svg>`;

  // Egyenleg-csipek a fejlécsávban: a felső sáv értékeit tükrözik, kattintásra a megfelelő oldalra visznek.
  const CHIP = {
    pp: { label: 'PrémiumPont', src: '#topbarPpValue', view: 'coin', cls: 'is-pp' },
    ft: { label: 'Egyenleg', src: '#topbarWalletValue', view: 'wallet', cls: 'is-ft' }
  };
  const VIEW_CHIPS = {
    coin: ['pp', 'ft'], wallet: ['ft', 'pp'], transfer: ['pp'], ranks: ['pp'], ledger: ['pp'], sanction: ['pp', 'ft'],
    casino: ['pp'], cosmetics: ['pp'], market: ['pp'], trades: ['pp']
  };

  // Lépcsőzetesen beúszó listák (a tartalmukat az app.js rajzolja ki).
  const STAGGER = ['.home-quick', '#statBadgeGrid', '#coinPkgGrid', '#bundleShelf', '#playerResult', '#homeFriendsGrid', '#defaultMediaGrid',
    '#casinoPrizeGrid', '#casinoStatGrid', '.fact-strip', '.how-it-works', '#faqList', '.settings-grid', '#rankGrid', '#sanctionPkgWrap',
    '#cosmeticsShopWrap', '#cosmeticsOwnedWrap', '#marketListingsWrap', '#marketMineWrap', '#seasonalThemesAdminList', '#staffStatsGrid',
    '#analyticsSummary', '#regStats', '#nameRulesStats', '.page-aside', '.home-grid'];

  const HELP_HTML = `
    <div class="help-card">
      <span class="help-card-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M20 5.5A17 17 0 0 0 15.7 4l-.3.6a13 13 0 0 1 3.6 1.3A15 15 0 0 0 12 4a15 15 0 0 0-7 1.9A13 13 0 0 1 8.6 4.6L8.3 4A17 17 0 0 0 4 5.5C1.8 9 1.2 12.4 1.4 15.8a17 17 0 0 0 4.9 2.4l.8-1.3a10 10 0 0 1-1.6-.7l.4-.3a12 12 0 0 0 10.2 0l.4.3a10 10 0 0 1-1.6.7l.8 1.3a17 17 0 0 0 4.9-2.4c.3-4.2-.6-7.6-2.6-10.3zM8.9 14.3c-.8 0-1.5-.8-1.5-1.7s.6-1.7 1.5-1.7 1.5.8 1.5 1.7-.6 1.7-1.5 1.7zm6.2 0c-.8 0-1.5-.8-1.5-1.7s.6-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7z"/></svg></span>
      <b class="help-card-title">Elakadtál?</b>
      <p>A csapatunk szívesen segít bármilyen kérdésben a Discord szerverünkön.</p>
      <a class="btn-outline" href="https://dc.solaryn.hu" target="_blank" rel="noopener noreferrer">Csatlakozás a Discordhoz</a>
    </div>`;

  function navInfo(view) {
    const btn = $(`.app-nav-item[data-view="${view}"]`);
    if (!btn) return { btn: null, group: null };
    return { btn, group: btn.closest('.app-nav-group') };
  }

  function viewMeta(view) {
    const { btn, group } = navInfo(view);
    if (btn) {
      const label = ($('span', btn) || btn).textContent.trim();
      const head = group && group.dataset.navGroup !== 'more' ? $('.app-nav-group-head span', group) : null;
      return { label, group: head ? head.textContent.trim() : '' };
    }
    return PARENT_VIEW[view] || { label: '', group: '' };
  }

  /* ---- Fejlécsáv ------------------------------------------------------------------------------ */
  function buildHero(section) {
    const view = section.dataset.view;
    if (view === 'home' || $(':scope > .page-hero', section)) return;
    const oldHead = $(':scope > .page-head', section);
    let title = $(':scope > .page-title', section) || (oldHead && $('.page-title', oldHead));
    if (!title) {
      title = document.createElement('h1');
      title.className = 'page-title';
      title.textContent = viewMeta(view).label || view;
    }
    const after = oldHead || title;
    const note = after.parentNode === section && after.nextElementSibling && after.nextElementSibling.classList.contains('page-note')
      ? after.nextElementSibling : null;
    const back = $(':scope > .btn-back', section) || (oldHead && $('.btn-back', oldHead));

    const hero = document.createElement('header');
    hero.className = 'page-hero';
    const meta = viewMeta(view);
    const eyebrow = meta.group || EYEBROW[view] || '';
    hero.innerHTML = `
      <div class="ph-mark" aria-hidden="true">${iconSvg(VIEW_ICON[view] || 'admin')}</div>
      <div class="ph-icon">${iconSvg(VIEW_ICON[view] || 'admin')}</div>
      <div class="ph-text"><div class="ph-eyebrow"></div></div>
      <div class="ph-aside"></div>
      <nav class="ph-tabs" aria-label="${esc(meta.group || 'Oldalak')}" hidden></nav>`;
    const eb = $('.ph-eyebrow', hero);
    if (back) eb.appendChild(back);
    if (eyebrow) eb.insertAdjacentHTML('beforeend', `<span>${esc(eyebrow)}</span>`);
    if (!eb.children.length) eb.remove();
    const text = $('.ph-text', hero);
    text.appendChild(title);
    if (note) {
      note.classList.add('page-lead');
      if (LEADS[view] && !note.querySelector('strong, b, span[id]')) note.textContent = LEADS[view];
      text.appendChild(note);
    }
    const chips = VIEW_CHIPS[view] || [];
    const aside = $('.ph-aside', hero);
    chips.forEach((k) => {
      const c = CHIP[k];
      aside.insertAdjacentHTML('beforeend',
        `<button type="button" class="ph-chip ${c.cls}" data-view-link="${c.view}" data-chip="${k}"><span>${c.label}</span><b></b></button>`);
    });
    if (!chips.length) aside.remove();
    if (oldHead) oldHead.remove();
    section.insertBefore(hero, section.firstChild);
  }

  function syncChips() {
    Object.entries(CHIP).forEach(([k, c]) => {
      const src = $(c.src);
      const val = src ? String(src.__final != null ? src.__final : src.textContent).trim() : '';
      $$(`.ph-chip[data-chip="${k}"] b`).forEach((b) => { if (b.textContent !== val) b.textContent = val; });
    });
  }

  // A fülsor a csoport éppen látható oldalaiból épül (a jogosultságok belépés után változhatnak).
  let lastTab = null;
  function renderTabs(view) {
    const section = $(`.app-content > .view[data-view="${view}"]`);
    const tabs = section && $('.ph-tabs', section);
    const { group } = navInfo(view);
    const name = group && group.dataset.navGroup;
    const prev = lastTab;
    lastTab = null;
    if (!tabs) return;
    const items = name ? $$('.app-nav-sub > .app-nav-item[data-view]:not(.hidden)', group) : [];
    if (items.length < 2) { tabs.hidden = true; return; }
    tabs.hidden = false;
    tabs.innerHTML = items.map((it) => {
      const v = it.dataset.view;
      const label = ($('span', it) || it).textContent.trim();
      const badge = $('.app-nav-badge:not(.hidden)', it);
      const extra = badge && badge.textContent.trim() ? `<span class="tab-badge">${esc(badge.textContent.trim())}</span>` : '';
      return `<button type="button" class="ph-tab${v === view ? ' active' : ''}" data-view-link="${v}"${v === view ? ' aria-current="page"' : ''}>${esc(label)}${extra}</button>`;
    }).join('') + '<i class="ph-tabs-ink" aria-hidden="true"></i>';
    const active = $('.ph-tab.active', tabs);
    const ink = $('.ph-tabs-ink', tabs);
    if (!active || !ink) return;
    // A jelölő vízszintes fülsorban alul, a színpad függőleges listájában bal oldalt fut: mindkét irányt megadjuk.
    const box = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    const set = (b) => {
      ink.style.setProperty('--ink-x', b.x + 'px');
      ink.style.setProperty('--ink-y', b.y + 'px');
      ink.style.setProperty('--ink-w', b.w + 'px');
      ink.style.setProperty('--ink-h', b.h + 'px');
    };
    // Ha a csoporton belül váltottunk, a jelölő az előző fül helyéről csúszik át.
    if (prev && prev.group === name && prev.view !== view && !reduced()) {
      ink.style.transition = 'none';
      set(prev.box);
      void ink.offsetWidth;
      ink.style.transition = '';
      requestAnimationFrame(() => set(box(active)));
    } else set(box(active));
    lastTab = { group: name, view, box: box(active) };
    // Sok fülnél (pl. Admin) a sor görgethető: az aktív fül középre kerül, a szélek elhalványulnak.
    const overflow = tabs.scrollWidth > tabs.clientWidth + 2;
    tabs.classList.toggle('is-overflow', overflow);
    if (overflow) tabs.scrollLeft = Math.max(0, active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2);
  }

  /* ---- Súgó és lépcsőzés -------------------------------------------------------------------- */
  function addHelpCards() {
    $$('.page-aside[data-help]').forEach((a) => { if (!$('.help-card', a)) a.insertAdjacentHTML('beforeend', HELP_HTML); });
  }
  function markStagger() {
    STAGGER.forEach((sel) => $$(sel).forEach((el) => el.classList.add('stagger')));
  }

  /* ---- Morzsamenü --------------------------------------------------------------------------- */
  function buildCrumbs() {
    const topbar = $('.app-topbar');
    if (!topbar || $('.topbar-crumbs', topbar)) return;
    const crumbs = document.createElement('nav');
    crumbs.className = 'topbar-crumbs';
    crumbs.setAttribute('aria-label', 'Hol vagy');
    const brand = $('.topbar-brand', topbar);
    if (brand) brand.insertAdjacentElement('afterend', crumbs);
    else topbar.insertBefore(crumbs, topbar.firstChild);
  }

  function updateCrumbs(view) {
    const crumbs = $('.topbar-crumbs');
    if (!crumbs) return;
    if (view === 'home') { crumbs.innerHTML = '<span class="crumb crumb-current">Főoldal</span>'; return; }
    const m = viewMeta(view);
    const parts = [];
    if (m.group) parts.push(`<span class="crumb">${esc(m.group)}</span>`);
    if (m.label) parts.push(`<span class="crumb crumb-current">${esc(m.label)}</span>`);
    crumbs.innerHTML = parts.join('<span class="crumb-sep" aria-hidden="true">/</span>');
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'Késő van,';
    if (h < 10) return 'Jó reggelt,';
    if (h < 18) return 'Szép napot,';
    return 'Jó estét,';
  }

  function bindHomeIp() {
    const b = $('#homeIpCopy');
    if (!b) return;
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText('play.solaryn.hu'); } catch {}
      const label = $('span', b);
      const old = label.textContent;
      label.textContent = 'Kimásolva';
      b.classList.add('copied');
      setTimeout(() => { label.textContent = old; b.classList.remove('copied'); }, 1400);
    });
  }

  /* ---- Menü: lebegő üveg-kapszula ----------------------------------------------------------- */
  // A menü látható helyei sorrendben; az 1-9 billentyűkkel is elérhetők.
  function dockSlots() {
    return $$('#appDock .app-nav > .app-nav-item, #appDock .app-nav > .app-nav-group > .app-nav-group-head')
      .filter((el) => !el.closest('.hidden'));
  }
  function numberSlots() {
    dockSlots().forEach((el, i) => {
      const n = i < 9 ? String(i + 1) : '';
      if ((el.getAttribute('aria-keyshortcuts') || '') !== n) {
        if (n) el.setAttribute('aria-keyshortcuts', n); else el.removeAttribute('aria-keyshortcuts');
      }
    });
  }

  // A csoport listája a gombja alá kerül; ha kilógna a képernyőről, beljebb toljuk.
  function placePopover(group) {
    const sub = $('.app-nav-sub', group);
    if (!sub) return;
    sub.style.removeProperty('--pop-shift');
    if (!group.classList.contains('open') || getComputedStyle(sub).position === 'fixed') return;
    const r = sub.getBoundingClientRect();
    const pad = 12;
    let shift = 0;
    if (r.left < pad) shift = pad - r.left;
    else if (r.right > window.innerWidth - pad) shift = window.innerWidth - pad - r.right;
    if (shift) sub.style.setProperty('--pop-shift', Math.round(shift) + 'px');
  }

  function closeGroups() {
    if (typeof window.closeNavGroups === 'function') window.closeNavGroups();
  }

  // Arany buborék a kiválasztott pont mögött: rugalmasan csúszik át az újra.
  let ink = null;
  function placeDockInk() {
    const nav = $('#appDock .app-nav');
    if (!nav || !ink) return;
    const target = $(':scope > .app-nav-item.active', nav) || $('.app-nav-group-head.holds-active', nav);
    if (!target || !target.offsetWidth) { ink.style.opacity = '0'; return; }
    const nr = nav.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    ink.style.opacity = '1';
    ink.style.setProperty('--ink-x', (r.left - nr.left) + 'px');
    ink.style.setProperty('--ink-y', (r.top - nr.top) + 'px');
    ink.style.setProperty('--ink-w', r.width + 'px');
    ink.style.setProperty('--ink-h', r.height + 'px');
  }

  // Oldalváltáskor a tartalom kicsit alulról beúszik. (Elmosás nélkül: a teljes tartalom elmosása képkockánként drága.)
  function revealPage() {
    const c = $('.app-content');
    if (!c || !c.animate || reduced()) return;
    c.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }],
      { duration: 460, easing: 'cubic-bezier(.2, .75, .25, 1)' });
  }

  function initDock() {
    const dock = $('#appDock');
    if (!dock) return;
    const nav = $('.app-nav', dock);
    ink = document.createElement('i');
    ink.className = 'dock-ink';
    ink.setAttribute('aria-hidden', 'true');
    nav.insertBefore(ink, nav.firstChild);
    nav.addEventListener('transitionend', (e) => { if (e.propertyName === 'flex-grow') placeDockInk(); });

    // Telefonon a nyitott lista mögé elsötétítés kerül; rákattintva bezárul.
    const app = $('#appScreen');
    if (app && !$('.nav-scrim', app)) {
      const scrim = document.createElement('div');
      scrim.className = 'nav-scrim';
      scrim.setAttribute('aria-hidden', 'true');
      app.appendChild(scrim);
    }

    $$('.app-nav-group-head', dock).forEach((head) => {
      // Az app.js már átváltotta a nyitottságot, mire ide ér a kattintás.
      head.addEventListener('click', (e) => {
        const group = head.closest('.app-nav-group');
        placePopover(group);
        if (e.detail === 0 && group.classList.contains('open')) {
          const first = $('.app-nav-sub .app-nav-item:not(.hidden)', group);
          if (first) first.focus();
        }
      });
    });
    $$('.app-nav-sub a.app-nav-item', dock).forEach((a) => a.addEventListener('click', closeGroups));
    document.addEventListener('click', (e) => {
      if (!$('.app-nav-group.open', dock)) return;
      if (!e.target.closest || !e.target.closest('.app-nav-group')) closeGroups();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = $('.app-nav-group.open', dock);
      if (!open) return;
      closeGroups();
      const head = $('.app-nav-group-head', open);
      if (head) head.focus();
    });
    window.addEventListener('resize', () => {
      const open = $('.app-nav-group.open', dock);
      if (open) placePopover(open);
      placeDockInk();
    });

    // 1-9: a menü helyei sorban. Gépelés közben és felugró ablaknál nem él.
    numberSlots();
    new MutationObserver(numberSlots).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return;
      if (!app || app.classList.contains('hidden') || $('.modal-overlay:not(.hidden)')) return;
      const slot = dockSlots()[Number(e.key) - 1];
      if (!slot) return;
      e.preventDefault();
      slot.click();
    });

    const sec = $('#btnTopbarSecurity');
    if (sec) sec.addEventListener('click', () => { if (typeof window.switchView === 'function') window.switchView('security'); });
  }

  /* ---- Számok felpörgése -------------------------------------------------------------------- */
  // Ha egy szám megjelenik vagy megváltozik, a régi értéktől gördül az újig. Csak sima szöveges értékeken.
  const COUNT_SEL = '.stat-badge-value, .wallet-highlight-value, .ph-chip b, .cosmetic-summary-value, .staff-stat-value, .playtime-week-total-value, #walletPageBalance, #topbarPpValue, #topbarWalletValue';
  const NUM_RE = /\d[\d .  ]*\d|\d/;
  const lastNum = new Map();
  const written = new WeakMap();
  const keyOf = (el) => el.id || (el.closest('[data-stat]') ? 'stat:' + el.closest('[data-stat]').dataset.stat : null)
    || (el.closest('[data-chip]') ? 'chip:' + el.closest('[data-chip]').dataset.chip + ':' + (el.closest('.view') || {}).dataset?.view : el);

  function tween(el) {
    if (!el || el.children.length) return;
    const txt = el.textContent;
    if (written.get(el) === txt) return;
    el.__final = txt;
    const m = txt.match(NUM_RE);
    if (!m) return;
    const to = parseInt(m[0].replace(/\D/g, ''), 10);
    if (!Number.isFinite(to)) return;
    const key = keyOf(el);
    const from = lastNum.has(key) ? lastNum.get(key) : 0;
    lastNum.set(key, to);
    if (reduced() || from === to || !el.offsetParent || (from === 0 && to < 10) || document.visibilityState === 'hidden') return;
    const raw = m[0];
    const sep = (raw.match(/[ .  ]/) || [''])[0];
    const fmt = (n) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n));
    const pre = txt.slice(0, m.index);
    const post = txt.slice(m.index + raw.length);
    const dur = Math.min(1000, 420 + Math.log10(Math.abs(to - from) + 1) * 110);
    const token = {};
    el.__tween = token;
    const t0 = performance.now();
    const step = (now) => {
      if (el.__tween !== token) return;
      const cur = el.textContent;
      if (cur !== txt && cur !== written.get(el)) return;
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      const out = k < 1 ? pre + fmt(Math.round(from + (to - from) * e)) + post : txt;
      written.set(el, out);
      el.textContent = out;
      if (k < 1) requestAnimationFrame(step);
      else {
        el.classList.remove('val-pop');
        void el.offsetWidth;
        el.classList.add('val-pop');
      }
    };
    requestAnimationFrame(step);
    // Ha a böngésző nem rajzol (pl. háttérbe került a fül), a végső érték akkor is a helyére kerül.
    setTimeout(() => {
      if (el.__tween !== token) return;
      el.__tween = null;
      if (el.textContent !== txt) { written.set(el, txt); el.textContent = txt; }
    }, dur + 200);
  }

  function watchNumbers() {
    const root = $('#appScreen');
    if (!root) return;
    const pending = new Set();
    let scheduled = false;
    const flush = () => { scheduled = false; pending.forEach(tween); pending.clear(); };
    const queue = (el) => { if (el && el.matches && el.matches(COUNT_SEL)) pending.add(el); };
    new MutationObserver((recs) => {
      let chipsDirty = false;
      recs.forEach((r) => {
        const t = r.type === 'characterData' ? r.target.parentElement : r.target;
        if (t && t.closest && t.closest('#topbarPpValue, #topbarWalletValue')) chipsDirty = true;
        if (r.type === 'characterData') { queue(t); return; }
        queue(t);
        r.addedNodes.forEach((n) => {
          if (n.nodeType === 3) { queue(n.parentElement); return; }
          if (n.nodeType !== 1) return;
          queue(n);
          n.querySelectorAll && n.querySelectorAll(COUNT_SEL).forEach((x) => pending.add(x));
        });
      });
      if (chipsDirty) syncChips();
      if (pending.size && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
    }).observe(root, { subtree: true, childList: true, characterData: true });
  }

  function countActiveView() {
    const v = $('.app-content > .view.active');
    if (v) $$(COUNT_SEL, v).forEach((el) => { lastNum.delete(keyOf(el)); tween(el); });
  }

  /* ---- Új mozgások -------------------------------------------------------------------------- */
  // Görgetéskor erősebb üveg a menün, és a lejjebb lévő lapok görgetéskor úsznak be.
  const SR_SEL = '.card, .info-box, .pkg-card, .player-card, .market-card, .cosmetic-card, .faq-item, .quick-tile, .fact-strip li, .rank-table-scroll, .home-stat-row, .ledger-table-wrap, .bundle-card, .dm-item, .how-step, .help-card';
  // Beúszás: a hajtás alatti lapok elrejtve várnak, és amint a képernyőre érnek, beúsznak.
  // Sima görgetés-figyeléssel (nem IntersectionObserverrel), így sosem maradhat láthatatlan tartalom.
  function revealVisible() {
    const limit = window.innerHeight * 0.94;
    $$('.sr:not(.sr-in)').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.height && r.top > limit) return;
      el.classList.add('sr-in');
      const done = () => { el.classList.remove('sr', 'sr-in'); el.removeEventListener('transitionend', done); };
      el.addEventListener('transitionend', done);
      setTimeout(done, 1100);
    });
  }

  function scanReveal() {
    if (reduced()) return;
    const view = $('.app-content > .view.active');
    if (!view) return;
    const limit = window.innerHeight - 24;
    $$(SR_SEL, view).forEach((el) => {
      if (el.classList.contains('sr') || el.dataset.srSeen) return;
      if (el.parentElement && el.parentElement.closest('.sr')) return;
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      el.dataset.srSeen = '1';
      if (r.top < limit) return;
      el.classList.add('sr');
    });
    revealVisible();
  }

  function initMotion() {
    const root = document.documentElement;
    // Görgetéskor a lebegő kapszulák erősebb üveget kapnak.
    let scrolled = false;
    let revealQueued = false;
    const onScroll = () => {
      const now = window.scrollY > 12;
      if (now !== scrolled) { scrolled = now; root.classList.toggle('is-scrolled', now); }
      // A beúszás ellenőrzése görgetésenként legfeljebb egyszer, kis késleltetéssel.
      if (!revealQueued) { revealQueued = true; setTimeout(() => { revealQueued = false; revealVisible(); }, 60); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', revealVisible);
    onScroll();
  }

  /* ---- Megjelenés panel --------------------------------------------------------------------- */
  // A beállításokat a theme.js olvassa be és alkalmazza (window.SolarLook); itt csak a panel van.
  function initLook() {
    const modal = $('#lookModal');
    const api = window.SolarLook;
    if (!modal || !api) return;
    const range = $('#lookRound', modal);
    const out = $('#lookRoundValue', modal);
    const orbs = $('#lookOrbs', modal);
    const winOut = $('#lookWinValue', modal);
    const winCustom = $('#lookWinCustom', modal);
    const winCustomBox = winCustom && winCustom.closest('.look-swatch');
    const swatches = $$('.look-swatch[data-win]', modal);
    const roundBtns = $$('[data-round]', modal);
    const segBtns = $$('.look-seg button', modal);
    const html = document.documentElement;
    // A minták a választott szín oklch-értékeit kapják, a CSS ebből mutatja a mostani témában kapott színt.
    const setSw = (el, hex) => {
      if (el.swHex === hex) return;
      el.swHex = hex;
      const w = api.oklch(hex);
      el.style.setProperty('--sw-l', w.l.toFixed(4));
      el.style.setProperty('--sw-c', w.c.toFixed(4));
      el.style.setProperty('--sw-h', w.h.toFixed(1));
    };
    swatches.forEach((b) => { if (b.dataset.win !== 'theme') setSw(b, b.dataset.win); });
    let look = api.read();
    const roundName = (v) => (v <= 0.05 ? 'Szögletes' : v < 0.7 ? 'Enyhe' : v <= 1.25 ? 'Kerek' : 'Nagyon kerek');
    // A panel elemeit csak akkor írjuk, ha tényleg változnak (minden írás újrarajzolást kér).
    const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
    const setOn = (el, on) => {
      el.classList.toggle('active', on);
      if (el.getAttribute('role') === 'radio' && el.getAttribute('aria-checked') !== String(on)) el.setAttribute('aria-checked', String(on));
    };
    const sync = () => {
      const pct = String(Math.round(look.round * 100));
      if (range.value !== pct) range.value = pct;
      setText(out, roundName(look.round) + ' · ' + pct + '%');
      roundBtns.forEach((b) => setOn(b, Math.abs(Number(b.dataset.round) / 100 - look.round) < 0.01));
      segBtns.forEach((b) => setOn(b, b.dataset.value === look[b.closest('.look-seg').dataset.look]));
      if (orbs.checked !== (look.orbs !== 'off')) orbs.checked = look.orbs !== 'off';
      let winName = 'Saját szín';
      swatches.forEach((b) => {
        const on = b.dataset.win === look.win;
        setOn(b, on);
        if (on) winName = b.title;
      });
      const custom = look.win !== 'theme' && !swatches.some((b) => b.dataset.win === look.win);
      if (winCustomBox) {
        setOn(winCustomBox, custom);
        if (custom) { if (winCustom.value !== look.win) winCustom.value = look.win; setSw(winCustomBox, look.win); }
      }
      setText(winOut, winName);
    };
    // A változást képkockánként legfeljebb egyszer alkalmazzuk. Húzás közben (színválasztó, lekerekítés csúszka) egy
    // képkockára több esemény is jut, és mindegyik az egész oldal stílusát újraszámoltatná. Mentés csak a húzás után.
    let frame = 0, needLayout = false, saveTimer = 0, liveTimer = 0;
    const flushSave = () => { if (!saveTimer) return; clearTimeout(saveTimer); saveTimer = 0; api.save(look); };
    const commit = (layout, live) => {
      if (layout) needLayout = true;
      if (live) {
        // Élő állítás közben nincsenek áttűnések (lásd center.css: html.look-live).
        html.classList.add('look-live');
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => html.classList.remove('look-live'), 250);
      }
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flushSave, 350);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        api.apply(look);
        sync();
        if (needLayout) { needLayout = false; placeDockInk(); }
      });
    };
    range.addEventListener('input', () => { look.round = Number(range.value) / 100; commit(true, true); });
    roundBtns.forEach((b) => b.addEventListener('click', () => { look.round = Number(b.dataset.round) / 100; commit(true); }));
    segBtns.forEach((b) => b.addEventListener('click', () => {
      const key = b.closest('.look-seg').dataset.look;
      look[key] = b.dataset.value;
      commit(key === 'font');
    }));
    orbs.addEventListener('change', () => { look.orbs = orbs.checked ? 'on' : 'off'; commit(false); });
    swatches.forEach((b) => b.addEventListener('click', () => { look.win = b.dataset.win; commit(false); }));
    if (winCustom) {
      winCustom.addEventListener('input', () => { look.win = winCustom.value.toLowerCase(); commit(false, true); });
      winCustom.addEventListener('change', () => { look.win = winCustom.value.toLowerCase(); commit(false); flushSave(); });
    }
    $('#lookReset', modal).addEventListener('click', () => { look = Object.assign({}, api.defaults); commit(true); });
    window.addEventListener('pagehide', flushSave);

    let lastFocus = null;
    const open = () => {
      look = api.read();
      sync();
      lastFocus = document.activeElement;
      modal.classList.remove('hidden');
      setTimeout(() => range.focus(), 40);
    };
    const close = () => {
      if (modal.classList.contains('hidden')) return;
      flushSave();
      modal.classList.add('hidden');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    $$('[data-look-close]', modal).forEach((b) => b.addEventListener('click', close));
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    // Megnyitás: a fiókmenüből és a témalista aljáról (azt a theme.js mindig újrarajzolja).
    const acct = $('#btnAppearance');
    if (acct) acct.addEventListener('click', () => setTimeout(open, 0));
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('#topbarThemeDropdown [data-open-look]')) setTimeout(open, 0);
    });
  }

  /* ---- Nézetváltás -------------------------------------------------------------------------- */
  function onView(view) {
    document.documentElement.setAttribute('data-view', view);
    updateCrumbs(view);
    syncChips();
    renderTabs(view);
    placeDockInk();
    setTimeout(placeDockInk, 380);
    // Az adatok később érkeznek, ezért a beúszó lapokat többször is keressük.
    [80, 700, 1600].forEach((ms) => setTimeout(scanReveal, ms));
  }

  function wrapSwitchView() {
    if (typeof window.switchView !== 'function' || window.switchView.__shellWrapped) return;
    const original = window.switchView;
    const wrapped = function (view) {
      const prevView = document.documentElement.getAttribute('data-view');
      original(view);
      onView(view);
      if (prevView && prevView !== view) revealPage();
      window.dispatchEvent(new CustomEvent('solar:view', { detail: { view } }));
    };
    wrapped.__shellWrapped = true;
    window.switchView = wrapped;
  }

  function boot() {
    document.documentElement.classList.remove('has-session');
    // A fiók-könyv (a régi felső sáv) a polcra kerül, nem a nyitott oldalba: így mindig a bal szélen áll,
    // és a lapozás mozgása sem viszi magával.
    const shellEl = $('#appScreen');
    const hud = $('.app-topbar');
    if (shellEl && hud && hud.parentElement !== shellEl) shellEl.insertBefore(hud, shellEl.firstChild);
    // A logó önálló lebegő kapszula lesz (a fiók üvegháttere ne befolyásolja a helyét).
    const brand = hud && $('.topbar-brand', hud);
    if (shellEl && brand) shellEl.insertBefore(brand, shellEl.firstChild);
    bindHomeIp();
    $$('.app-content > .view').forEach(buildHero);
    addHelpCards();
    markStagger();
    buildCrumbs();
    initDock();
    wrapSwitchView();
    watchNumbers();
    initMotion();
    initLook();
    const active = $('.app-content > .view.active');
    onView(active ? active.dataset.view : 'home');
    requestAnimationFrame(() => { if (ink) ink.classList.add('ready'); });
    const greet = $('#homeGreet');
    if (greet) greet.textContent = greeting();
    const app = $('#appScreen');
    if (app) {
      new MutationObserver(() => {
        if (app.classList.contains('hidden')) return;
        if (greet) greet.textContent = greeting();
        const v = $('.app-content > .view.active');
        onView(v ? v.dataset.view : 'home');
        countActiveView();
      }).observe(app, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
