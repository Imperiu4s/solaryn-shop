(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motionQuery.matches;

  const BACKEND_ORIGIN = (typeof BACKEND_URL === 'string' && BACKEND_URL) || 'https://api.solaryn.hu:25572';

  function initTopProgress() {
    const bar = document.createElement('div');
    bar.className = 'top-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    let inflight = 0;
    let timer = null;
    const start = () => {
      if (inflight++ > 0) return;
      clearTimeout(timer);
      bar.classList.add('active');
      bar.style.width = '0';
      requestAnimationFrame(() => { bar.style.width = '72%'; });
    };
    const done = () => {
      if (--inflight > 0) return;
      inflight = 0;
      bar.style.width = '100%';
      timer = setTimeout(() => {
        bar.classList.remove('active');
        setTimeout(() => { if (inflight === 0) bar.style.width = '0'; }, 300);
      }, 220);
    };

    const nativeFetch = window.fetch.bind(window);
    window.fetch = function (...args) {
      start();
      return nativeFetch(...args).finally(done);
    };
  }

  const ICON_OK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M4 12.5l5.2 5.2L20 7"/></svg>';
  const ICON_ERR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  function initToast() {
    if (typeof window.showToast !== 'function') return;
    window.showToast = function (message, isError) {
      const el = document.createElement('div');
      el.className = 'shop-toast' + (isError ? ' shop-toast-error' : '');
      el.setAttribute('role', isError ? 'alert' : 'status');
      el.setAttribute('aria-live', isError ? 'assertive' : 'polite');
      const icon = document.createElement('span');
      icon.className = 'shop-toast-icon';
      icon.innerHTML = isError ? ICON_ERR : ICON_OK;
      const text = document.createElement('span');
      text.textContent = message;
      el.append(icon, text);
      document.body.appendChild(el);
      void el.offsetWidth;
      el.classList.add('visible');
      setTimeout(() => {
        el.classList.remove('visible');
        setTimeout(() => el.remove(), 340);
      }, 4500);
    };
  }

  let applyingHash = false;

  function initViewWrapper() {
    if (typeof window.switchView !== 'function') return;
    const original = window.switchView;
    window.switchView = function (view) {
      original(view);
      window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
      if (!applyingHash) {
        const hash = view === 'home' ? '' : '#' + view;
        if (window.location.hash !== hash) {
          history.pushState({ view }, '', window.location.pathname + window.location.search + hash);
        }
      }
    };

    const canOpen = (view) => {
      const btn = $('.app-nav-item[data-view="' + view + '"]');
      if (btn) return !btn.classList.contains('hidden');
      return !!$('.view[data-view="' + view + '"]');
    };
    const applyHash = () => {
      const shell = $('#appScreen');
      if (!shell || shell.classList.contains('hidden')) return;
      const view = (window.location.hash || '').replace(/^#/, '');
      applyingHash = true;
      try {
        if (!view) window.switchView('home');
        else if (canOpen(view)) window.switchView(view);
      } finally { applyingHash = false; }
    };
    window.addEventListener('popstate', applyHash);
    window.addEventListener('hashchange', applyHash);
    const shell = $('#appScreen');
    if (shell) {
      new MutationObserver(() => {
        if (shell.classList.contains('hidden') || shell.dataset.hashApplied) return;
        shell.dataset.hashApplied = '1';
        setTimeout(applyHash, 60);
      }).observe(shell, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function initFaq() {
    const list = $('#faqList');
    if (!list) return;
    list.addEventListener('click', (e) => {
      const q = e.target.closest('.faq-q');
      if (!q) return;
      const item = q.closest('.faq-item');
      const open = item.classList.toggle('open');
      q.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    const search = $('#faqSearch');
    if (!search) return;
    const empty = $('#faqEmpty');
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      $$('.faq-item', list).forEach((item) => {
        const hit = !q || item.textContent.toLowerCase().includes(q);
        item.hidden = !hit;
        if (hit) shown++;
        if (q && hit) item.classList.add('open');
        else if (!q) item.classList.remove('open');
      });
      if (empty) empty.hidden = shown > 0;
    });
  }

  const CONSENT_KEY = 'solarcenter_cookies';
  const CONSENT_VERSION = 2;
  const DEFAULT_CONSENT = { necessary: true, analytics: false, embeds: false };

  function readConsent() {
    try {
      const raw = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
      if (!raw) return null;
      if (raw.v !== CONSENT_VERSION) return null;
      return Object.assign({}, DEFAULT_CONSENT, raw, { necessary: true });
    } catch { return null; }
  }
  function writeConsent(c) {
    const payload = Object.assign({}, DEFAULT_CONSENT, c, {
      necessary: true, v: CONSENT_VERSION, ts: new Date().toISOString()
    });
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify(payload)); } catch {  }
    window.solarConsent = payload;
    applyConsent(payload);
    document.dispatchEvent(new CustomEvent('solar:consent', { detail: payload }));
    return payload;
  }
  window.getSolarConsent = () => window.solarConsent || readConsent() || DEFAULT_CONSENT;

  function applyConsent(c) {
    $$('[data-embed-src]').forEach((ph) => {
      if (c.embeds) loadEmbed(ph);
    });
    if (c.analytics) startAnalytics();
  }

  function loadEmbed(ph) {
    if (ph.dataset.embedLoaded) return;
    ph.dataset.embedLoaded = '1';
    const frame = document.createElement('iframe');
    frame.src = ph.dataset.embedSrc;
    frame.title = ph.dataset.embedTitle || 'Beágyazott tartalom';
    frame.className = ph.dataset.embedClass || '';
    frame.width = '100%';
    frame.height = ph.dataset.embedHeight || '420';
    frame.loading = 'lazy';
    frame.setAttribute('frameborder', '0');
    frame.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts');
    ph.replaceWith(frame);
  }

  function initCookies() {
    const banner = $('#cookieBanner');
    const modal = $('#cookieModal');
    if (!modal) return;

    const boxes = {
      analytics: $('#cookieAnalytics'),
      embeds: $('#cookieEmbeds')
    };
    const fill = (c) => Object.keys(boxes).forEach((k) => { if (boxes[k]) boxes[k].checked = !!c[k]; });
    const collect = () => {
      const out = {};
      Object.keys(boxes).forEach((k) => { out[k] = !!(boxes[k] && boxes[k].checked); });
      return out;
    };

    const showBanner = () => {
      if (!banner) return;
      banner.hidden = false;
      void banner.offsetWidth;
      banner.classList.add('visible');
    };
    const hideBanner = () => {
      if (!banner) return;
      banner.classList.remove('visible');
      setTimeout(() => { banner.hidden = true; }, 500);
    };

    const openModal = () => { fill(window.getSolarConsent()); modal.classList.remove('hidden'); };
    const closeModal = () => {
      modal.classList.add('modal-closing');
      setTimeout(() => { modal.classList.add('hidden'); modal.classList.remove('modal-closing'); }, 200);
    };

    const settingsLink = $('#btnCookieSettings');
    if (settingsLink) settingsLink.addEventListener('click', (e) => { e.preventDefault(); openModal(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
    });

    const accept = (c) => { writeConsent(c); hideBanner(); closeModal(); };
    const ALL = { analytics: true, embeds: true };
    const NONE = { analytics: false, embeds: false };

    [['#cookieAcceptAll', ALL], ['#cookieRejectAll', NONE], ['#cookieBannerAccept', ALL], ['#cookieBannerReject', NONE]]
      .forEach(([sel, val]) => { const b = $(sel); if (b) b.addEventListener('click', () => accept(val)); });
    const saveBtn = $('#cookieSaveBtn');
    if (saveBtn) saveBtn.addEventListener('click', () => accept(collect()));
    const bannerSettings = $('#cookieBannerSettings');
    if (bannerSettings) bannerSettings.addEventListener('click', () => openModal());

    const existing = readConsent();
    if (existing) { window.solarConsent = existing; applyConsent(existing); }
    else { window.solarConsent = Object.assign({}, DEFAULT_CONSENT); setTimeout(showBanner, 900); }
    fill(window.getSolarConsent());
  }

  const SOLAR_ANALYTICS_ENDPOINT = BACKEND_ORIGIN + '/api/analytics/collect';
  let analyticsStarted = false;
  function startAnalytics() {
    if (analyticsStarted) return;
    analyticsStarted = true;
    let sid;
    try {
      sid = sessionStorage.getItem('solar_sid');
      if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('solar_sid', sid); }
    } catch { sid = 'anon'; }

    const send = (event, data) => {
      const body = JSON.stringify(Object.assign({
        sid, event, path: location.pathname + location.hash,
        ref: document.referrer ? new URL(document.referrer).origin : '',
        vw: window.innerWidth, ts: Date.now()
      }, data || {}));
      if (!SOLAR_ANALYTICS_ENDPOINT) return;
      try {
        if (navigator.sendBeacon) navigator.sendBeacon(SOLAR_ANALYTICS_ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
        else fetch(SOLAR_ANALYTICS_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body, keepalive: true });
      } catch {  }
    };
    send('pageview');
    window.addEventListener('hashchange', () => send('pageview'), { passive: true });
    window.addEventListener('pagehide', () => send('leave', { dur: Math.round(performance.now() / 1000) }));
  }

  const errorHolder = (el) => el.closest('.pw-field-wrap') || el.closest('label.check-row') || el;

  window.markFieldInvalid = function (el, message) {
    if (!el) return;
    el.classList.add('field-invalid');
    el.setAttribute('aria-invalid', 'true');
    const holder = errorHolder(el);
    let msg = holder.nextElementSibling;
    if (!msg || !msg.classList.contains('field-error-msg')) {
      msg = null;
      if (message) {
        msg = document.createElement('p');
        msg.className = 'field-error-msg';
        holder.insertAdjacentElement('afterend', msg);
      }
    }
    if (msg) {
      msg.textContent = message || '';
      if (!msg.id) msg.id = 'fe-' + Math.random().toString(36).slice(2, 9);
      el.setAttribute('aria-describedby', msg.id);
    }

    const clear = () => {
      el.classList.remove('field-invalid');
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
      const m = errorHolder(el).nextElementSibling;
      if (m && m.classList.contains('field-error-msg')) m.remove();
      el.removeEventListener('input', clear);
      el.removeEventListener('change', clear);
    };
    el.addEventListener('input', clear);
    el.addEventListener('change', clear);
  };
  window.setButtonLoading = function (btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-loading', !!on);
    btn.disabled = !!on;
    if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy');
  };

  function hardenExternalLinks(root) {
    $$('a[target="_blank"]', root || document).forEach((a) => {
      const rel = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
      if (!rel.includes('noopener')) rel.push('noopener');
      if (!rel.includes('noreferrer')) rel.push('noreferrer');
      a.setAttribute('rel', rel.join(' '));
    });
  }

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function initModalFocusTrap() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const open = $('.modal-overlay:not(.hidden)');
      if (!open) return;
      const items = $$(FOCUSABLE, open).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!open.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  function initMisc() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('[data-view-link]');
      if (!a) return;
      e.preventDefault();
      if (typeof window.switchView === 'function') window.switchView(a.dataset.viewLink);
    });

    const enableEmbeds = $('#btnEnableEmbeds');
    if (enableEmbeds) {
      enableEmbeds.addEventListener('click', () => {
        const c = Object.assign({}, window.getSolarConsent(), { embeds: true });
        writeConsent(c);
        const banner = $('#cookieBanner');
        if (banner && !banner.hidden) { banner.classList.remove('visible'); setTimeout(() => { banner.hidden = true; }, 500); }
      });
    }
  }

  function boot() {
    initTopProgress();
    initToast();
    initViewWrapper();
    initFaq();
    initCookies();
    initModalFocusTrap();
    initMisc();
    hardenExternalLinks();
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[target="_blank"]');
      if (a) hardenExternalLinks(a.parentElement || document);
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

(function () {
  'use strict';
  const EM_DASH = /—/g;
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el || typeof el.value !== 'string' || !el.value.includes('—')) return;
    let start = null;
    let end = null;
    try { start = el.selectionStart; end = el.selectionEnd; } catch {   }
    el.value = el.value.replace(EM_DASH, '-');
    if (start !== null) {
      try { el.setSelectionRange(start, end); } catch {   }
    }
  }, true);
})();
