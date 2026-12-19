/* „Pixel üveg” viselkedés a SolarCenterhez (2026-12-19), a fusion.css párja. Önálló, elhagyható:
   nem nyúl az app.js-hez, csak figyeli, melyik nézet aktív, és hova mutat az egér. */
(function () {
  'use strict';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const CARDS = '.card, .pkg-card, .market-card, .cosmetic-card, .player-card, .stat-badge, .info-box, .admin-panel';

  // ---- 1. Nézetváltáskor a kártyák egymás után úsznak be -------------------------------------------
  function popCards(view) {
    if (reduced() || !view) return;
    const cards = Array.from(view.querySelectorAll(CARDS)).filter((c) => c.offsetParent !== null).slice(0, 24);
    cards.forEach((c, i) => {
      c.classList.remove('fx-pop');
      c.style.setProperty('--fx-i', String(i));
    });
    void view.offsetWidth; // újraindítja az animációt
    cards.forEach((c) => c.classList.add('fx-pop'));
  }
  function setupViews() {
    const app = document.getElementById('appScreen');
    if (!app) return;
    let lastActive = app.querySelector('.view.active');
    let switchedAt = 0;
    new MutationObserver((muts) => {
      const now = app.querySelector('.view.active');
      if (now && now !== lastActive) { lastActive = now; switchedAt = performance.now(); popCards(now); return; }
      // A nézetváltás után betöltődő kártyák (pl. a bolt csomagjai) is beússzanak
      if (reduced() || !now || performance.now() - switchedAt > 2500) return;
      const fresh = [];
      for (const m of muts) for (const n of m.addedNodes) {
        if (!(n instanceof Element) || !now.contains(n)) continue;
        if (n.matches(CARDS)) fresh.push(n);
        fresh.push(...n.querySelectorAll(CARDS));
      }
      fresh.filter((c) => !c.classList.contains('fx-pop')).slice(0, 24).forEach((c, i) => {
        c.style.setProperty('--fx-i', String(i));
        c.classList.add('fx-pop');
      });
    }).observe(app, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }

  // ---- 2. Fényfolt az egér alatt -------------------------------------------------------------------
  function setupSpotlight() {
    if (!fine) return;
    const sel = CARDS + ', .auth-form-side, .modal-card';
    let raf = 0, last = null;
    document.addEventListener('pointermove', (e) => {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = last.target instanceof Element ? last.target.closest(sel) : null;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${last.clientX - r.left}px`);
        el.style.setProperty('--my', `${last.clientY - r.top}px`);
      });
    }, { passive: true });
  }

  // ---- 3. Görgetésjelző --------------------------------------------------------------------------
  function setupProgress() {
    const bar = document.createElement('div');
    bar.className = 'fx-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    let raf = 0;
    const upd = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 40 ? Math.min(1, scrollY / max) : 0})`;
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    addEventListener('resize', upd, { passive: true });
    upd();
  }

  function init() { setupViews(); setupSpotlight(); setupProgress(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
