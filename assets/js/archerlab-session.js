(() => {
  'use strict';
  if (location.hostname === 'archerlab.dev' || window.archerlabAccount) return;
  var services = ['game', 'nevergrad', 'karma', 'harem', 'cupid', 'chatbot', 'walkwithme', 'golf', 'itstory', 'news', 'chat', 'webtoon'];
  var key = location.hostname.split('.')[0];
  if (location.hostname !== key + '.archerlab.dev' || services.indexOf(key) === -1) return;

  var account = 'https://account.archerlab.dev';
  var sessionApi = 'https://sessions.archerlab.dev/' + key;
  var user = null;
  var userEmail = '';
  var centralCsrf = '';
  var localCsrf = '';
  var entitlements = [];
  var serviceToken = '';
  var serviceTokenExp = 0;
  var pending = null;
  var tokenPending = null;
  var menuOpen = false;
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  var scriptEl = document.currentScript || document.querySelector('script[data-archerlab-account]');
  var configuredPos = scriptEl && scriptEl.getAttribute('data-account-position');
  var VALID_POS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  var floatPosition = VALID_POS.indexOf(configuredPos) !== -1 ? configuredPos : 'bottom-left';

  var COPY = {
    ko: { signIn: '\ub85c\uadf8\uc778', signedIn: '\ub85c\uadf8\uc778\ub428', account: '\ub0b4 \uacc4\uc815 \u00b7 \uc774\uc6a9\uad8c', signOut: '\ubaa8\ub4e0 \uc11c\ube44\uc2a4\uc5d0\uc11c \ub85c\uadf8\uc544\uc6c3' },
    en: { signIn: 'Sign in', signedIn: 'Signed in', account: 'Account & passes', signOut: 'Sign out everywhere' },
    ja: { signIn: '\u30ed\u30b0\u30a4\u30f3', signedIn: '\u30ed\u30b0\u30a4\u30f3\u4e2d', account: '\u30a2\u30ab\u30a6\u30f3\u30c8\u30fb\u5229\u7528\u6a29', signOut: '\u3059\u3079\u3066\u306e\u30b5\u30fc\u30d3\u30b9\u304b\u3089\u30ed\u30b0\u30a2\u30a6\u30c8' },
    es: { signIn: 'Iniciar sesi\u00f3n', signedIn: 'Conectado', account: 'Cuenta y pases', signOut: 'Cerrar sesi\u00f3n en todo' },
    fr: { signIn: 'Connexion', signedIn: 'Connect\u00e9', account: 'Compte et pass', signOut: 'Se d\u00e9connecter partout' },
    de: { signIn: 'Anmelden', signedIn: 'Angemeldet', account: 'Konto & P\u00e4sse', signOut: '\u00dcberall abmelden' },
    pt: { signIn: 'Entrar', signedIn: 'Conectado', account: 'Conta e passes', signOut: 'Sair de tudo' },
    zh: { signIn: '\u767b\u5f55', signedIn: '\u5df2\u767b\u5f55', account: '\u8d26\u53f7\u4e0e\u6743\u76ca', signOut: '\u9000\u51fa\u6240\u6709\u670d\u52a1' },
    'zh-tw': { signIn: '\u767b\u5165', signedIn: '\u5df2\u767b\u5165', account: '\u5e33\u865f\u8207\u6b0a\u76ca', signOut: '\u767b\u51fa\u6240\u6709\u670d\u52d9' }
  };

  function detectLang() {
    var raw = String((window.GAME_LANG || document.documentElement.lang || navigator.language || 'ko')).trim().toLowerCase().replace(/_/g, '-');
    if (raw === 'zh-tw' || raw.indexOf('zh-tw-') === 0 || raw === 'zh-hk' || raw === 'zh-mo' || raw === 'zh-hant') return 'zh-tw';
    var base = raw.split('-')[0];
    return Object.prototype.hasOwnProperty.call(COPY, base) ? base : 'en';
  }
  function t(k) {
    var l = detectLang();
    return (COPY[l] && COPY[l][k]) || COPY.en[k];
  }
  function accountLang() {
    return detectLang() === 'ko' ? 'ko' : 'en';
  }
  function buildAccountUrl(path, returnUrl) {
    var target = returnUrl || location.href;
    var url = account + path + '?lang=' + accountLang();
    try {
      var parsed = new URL(target, location.href);
      if (parsed.protocol === 'https:' && (parsed.hostname === 'archerlab.dev' || parsed.hostname.slice(-13) === '.archerlab.dev')) {
        url += '&return=' + encodeURIComponent(parsed.href);
      }
    } catch (_e) {}
    return url;
  }
  function initials(name) {
    var trimmed = String(name || '').trim();
    if (!trimmed) return 'A';
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      var seg = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed), function (p) { return p.segment; });
      return (seg[0] || 'A').toLocaleUpperCase();
    }
    return trimmed.charAt(0).toLocaleUpperCase();
  }

  function api(base, path, body) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
    var opts = { credentials: 'include', cache: 'no-store' };
    if (controller) opts.signal = controller.signal;
    if (body) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    return fetch(base + path, opts).then(function (response) {
      if (!response.ok) throw new Error('session_unavailable');
      return response.json();
    }).then(function (data) {
      if (timer !== null) clearTimeout(timer);
      return data;
    }, function (err) {
      if (timer !== null) clearTimeout(timer);
      throw err;
    });
  }

  var badgeHost = null;
  var badgeRoot = null;
  var triggerEl = null;
  var menuEl = null;

  var BADGE_CSS = [
    ':host{display:inline-flex;align-items:center;position:relative;z-index:10050;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Pretendard,sans-serif;line-height:1.3;box-sizing:border-box}',
    ':host([data-mode="floating"]){position:fixed}',
    ':host([data-position="top-left"]){top:12px;left:12px;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="top-right"]){top:12px;right:12px;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right))}',
    ':host([data-position="bottom-left"]){bottom:12px;left:12px;bottom:max(12px,env(safe-area-inset-bottom));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="bottom-right"]){bottom:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right))}',
    '*{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    '.trigger{display:inline-flex;align-items:center;gap:7px;min-width:36px;min-height:36px;max-width:190px;padding:4px 11px 4px 8px;border:1px solid rgba(208,160,91,0.38);border-radius:999px;background:rgba(13,17,24,0.88);color:#f3f0e8;font:600 12px/1.2 inherit;text-decoration:none;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 4px 16px rgba(0,0,0,0.32);white-space:nowrap}',
    '.trigger:hover{border-color:rgba(208,160,91,0.75);background:rgba(20,25,35,0.95)}',
    '.trigger:focus-visible,.menu a:focus-visible,.menu button:focus-visible{outline:2px solid #d0a05b;outline-offset:2px}',
    '.icon{width:15px;height:15px;flex:none;opacity:0.88}',
    '.avatar{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:rgba(208,160,91,0.18);border:1px solid rgba(208,160,91,0.55);color:#f1d79e;font-size:11px;font-weight:700;flex:none}',
    '.dot{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 6px rgba(52,211,153,0.7);flex:none}',
    '.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:96px}',
    '.menu{position:absolute;min-width:210px;max-width:calc(100vw - 24px);padding:12px;border-radius:12px;border:1px solid rgba(208,160,91,0.35);background:#10141d;color:#f3f0e8;box-shadow:0 16px 40px rgba(0,0,0,0.55);font-size:12px}',
    ':host([data-position^="top-"]) .menu,:host([data-mode="inline"]) .menu{top:calc(100% + 8px)}',
    ':host([data-position^="bottom-"]) .menu{bottom:calc(100% + 8px)}',
    ':host([data-position$="-left"]) .menu{left:0}',
    ':host([data-position$="-right"]) .menu,:host([data-mode="inline"]) .menu{right:0}',
    '.status-row{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#6ee7b7;margin:0 0 6px}',
    '.member-name{margin:0;font-size:13px;font-weight:700;color:#f3f0e8;overflow-wrap:anywhere}',
    '.member-email{margin:2px 0 10px;font-size:11px;color:#a9a59c;overflow-wrap:anywhere}',
    '.menu-actions{display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,0.08);padding-top:6px;gap:2px}',
    '.menu a,.menu button{display:flex;align-items:center;width:100%;min-height:40px;padding:6px 8px;border:0;border-radius:8px;background:transparent;font:inherit;text-align:left;text-decoration:none;cursor:pointer}',
    '.menu a{color:#e6c58b}',
    '.menu button{color:#d8d3c8}',
    '.menu a:hover,.menu button:hover{background:rgba(208,160,91,0.12)}',
    '@media (max-width:520px){:host([data-mode="floating"]) .trigger[data-member="1"] .name{display:none}:host([data-mode="floating"]) .trigger[data-member="1"]{padding:4px 7px}:host([data-mode="inline"]) .trigger .name{display:none}:host([data-mode="inline"]) .trigger{padding:4px 8px}}'
  ].join('');

  function createEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function adjustMenuBounds() {
    if (!menuEl || !badgeHost || menuEl.hidden) return;
    menuEl.style.left = '';
    menuEl.style.right = '';
    var rect = menuEl.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth || 360;
    if (rect.left < 8) {
      menuEl.style.left = '0';
      menuEl.style.right = 'auto';
    } else if (rect.right > vw - 8) {
      menuEl.style.right = '0';
      menuEl.style.left = 'auto';
    }
  }

  function closeMenu() {
    menuOpen = false;
    if (menuEl) menuEl.hidden = true;
    if (triggerEl) triggerEl.setAttribute('aria-expanded', 'false');
  }

  function onDocClick(ev) {
    if (!menuOpen || !badgeHost) return;
    if (ev.target === badgeHost || (typeof ev.composedPath === 'function' && ev.composedPath().indexOf(badgeHost) !== -1)) return;
    closeMenu();
  }

  function onDocKey(ev) {
    if (menuOpen && ev.key === 'Escape') {
      closeMenu();
      if (triggerEl) triggerEl.focus();
    }
  }

  function renderBadge() {
    if (!badgeRoot || !triggerEl || !menuEl) return;
    while (triggerEl.firstChild) triggerEl.removeChild(triggerEl.firstChild);
    if (user) {
      triggerEl.setAttribute('data-member', '1');
      triggerEl.setAttribute('aria-haspopup', 'menu');
      triggerEl.setAttribute('aria-expanded', menuOpen ? 'true' : 'false');
      var label = t('signedIn') + ' \u00b7 ' + (user.name || 'ArcherLab');
      triggerEl.setAttribute('aria-label', label);
      triggerEl.title = label;
      triggerEl.appendChild(createEl('span', 'avatar', initials(user.name)));
      triggerEl.appendChild(createEl('span', 'dot'));
      triggerEl.appendChild(createEl('span', 'name', user.name || 'ArcherLab'));

      while (menuEl.firstChild) menuEl.removeChild(menuEl.firstChild);
      var statusRow = createEl('div', 'status-row');
      statusRow.appendChild(createEl('span', 'dot'));
      statusRow.appendChild(createEl('span', '', t('signedIn') + ' \u00b7 ArcherLab'));
      menuEl.appendChild(statusRow);
      menuEl.appendChild(createEl('p', 'member-name', user.name || 'ArcherLab'));
      if (userEmail) menuEl.appendChild(createEl('p', 'member-email', userEmail));
      var actions = createEl('div', 'menu-actions');
      var accountLink = createEl('a', '', t('account'));
      accountLink.href = buildAccountUrl('/account');
      var outBtn = createEl('button', '', t('signOut'));
      outBtn.type = 'button';
      outBtn.addEventListener('click', function () { void logout(); });
      actions.appendChild(accountLink);
      actions.appendChild(outBtn);
      menuEl.appendChild(actions);
      menuEl.hidden = !menuOpen;
      if (menuOpen) adjustMenuBounds();
    } else {
      closeMenu();
      triggerEl.removeAttribute('data-member');
      triggerEl.removeAttribute('aria-haspopup');
      triggerEl.removeAttribute('aria-expanded');
      triggerEl.setAttribute('aria-label', t('signIn'));
      triggerEl.title = t('signIn');
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.7');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', 'icon');
      var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', '12'); c.setAttribute('cy', '8'); c.setAttribute('r', '3.5');
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M5 20v-1.5a7 7 0 0 1 14 0V20');
      svg.appendChild(c); svg.appendChild(p);
      triggerEl.appendChild(svg);
      triggerEl.appendChild(createEl('span', 'name', t('signIn')));
    }
  }

  function mountBadge() {
    if (!document.body) return;
    var slot = document.querySelector('[data-archerlab-account-slot]');
    if (!badgeHost) {
      badgeHost = document.createElement('archerlab-account-badge');
      badgeRoot = typeof badgeHost.attachShadow === 'function' ? badgeHost.attachShadow({ mode: 'open' }) : badgeHost;
      var style = document.createElement('style');
      style.textContent = BADGE_CSS;
      triggerEl = createEl('button', 'trigger');
      triggerEl.type = 'button';
      triggerEl.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (user) {
          menuOpen = !menuOpen;
          renderBadge();
        } else {
          location.assign(buildAccountUrl('/'));
        }
      });
      menuEl = createEl('div', 'menu');
      menuEl.setAttribute('role', 'menu');
      menuEl.hidden = true;
      badgeRoot.appendChild(style);
      badgeRoot.appendChild(triggerEl);
      badgeRoot.appendChild(menuEl);
    }
    if (slot) {
      badgeHost.setAttribute('data-mode', 'inline');
      badgeHost.removeAttribute('data-position');
      if (badgeHost.parentNode !== slot) slot.appendChild(badgeHost);
    } else {
      badgeHost.setAttribute('data-mode', 'floating');
      badgeHost.setAttribute('data-position', floatPosition);
      if (!badgeHost.isConnected) document.body.appendChild(badgeHost);
    }
    renderBadge();
  }

  function publish(member) {
    var prevId = user ? user.id : '';
    var nextId = member ? member.id : '';
    if (prevId !== nextId) {
      serviceToken = '';
      serviceTokenExp = 0;
      entitlements = [];
    }
    user = member ? Object.freeze({ id: member.id, name: member.name }) : null;
    userEmail = member && member.email ? String(member.email) : '';
    mountBadge();
    window.dispatchEvent(new CustomEvent('archerlab:session', { detail: user }));
  }

  function synchronize() {
    return api(account, '/api/status', {}).then(function (central) {
      if (central && central.csrf) centralCsrf = String(central.csrf);
      if (!central || !central.user) {
        publish(null);
        return null;
      }
      return api(sessionApi, '/_account/session', {}).then(function (local) {
        if (local && local.csrf) localCsrf = String(local.csrf);
        if (local && local.user && local.user.id === central.user.id) {
          publish(local.user);
          return local.user;
        }
        return api(sessionApi, '/_account/prepare', {
          csrf: local.csrf, returnPath: location.pathname + location.search + location.hash
        }).then(function (prepared) {
          return api(account, '/api/sso', { csrf: central.csrf, request: prepared.request }).then(function (ticket) {
            return api(sessionApi, '/_account/complete', { csrf: local.csrf, request: prepared.request, code: ticket.code }).then(function () {
              return api(sessionApi, '/_account/session', {}).then(function (done) {
                if (done && done.csrf) localCsrf = String(done.csrf);
                publish(done ? done.user : null);
                return done ? done.user : null;
              });
            });
          });
        });
      });
    }).catch(function () {
      publish(null);
      return null;
    }).then(function (resolved) {
      resolveReady(resolved);
      bindEvents();
      mountBadge();
      return resolved;
    });
  }

  function refresh() {
    if (!pending) {
      pending = synchronize().then(function (res) { pending = null; return res; }, function (err) { pending = null; throw err; });
    }
    return pending;
  }

  function getSessionToken() {
    return ready.then(function () {
      if (!user) return null;
      var nowSec = Math.floor(Date.now() / 1000);
      if (serviceToken && nowSec < serviceTokenExp - 30) return serviceToken;
      if (!tokenPending) {
        tokenPending = (localCsrf ? Promise.resolve(localCsrf) : api(sessionApi, '/_account/session', {}).then(function (s) {
          localCsrf = String((s && s.csrf) || '');
          return localCsrf;
        })).then(function (csrf) {
          if (!csrf) return null;
          return api(sessionApi, '/_account/token', { csrf: csrf }).then(function (res) {
            if (!res || !res.token) return null;
            serviceToken = String(res.token);
            serviceTokenExp = Number(res.expiresAt || 0);
            entitlements = Array.isArray(res.entitlements) ? res.entitlements : [];
            return serviceToken;
          });
        }).catch(function () {
          return null;
        }).then(function (tok) {
          tokenPending = null;
          return tok;
        });
      }
      return tokenPending;
    });
  }

  function logout() {
    closeMenu();
    return (centralCsrf ? Promise.resolve(centralCsrf) : api(account, '/api/status', {}).then(function (s) {
      centralCsrf = String((s && s.csrf) || '');
      return centralCsrf;
    })).then(function (csrf) {
      if (!csrf) return null;
      return api(account, '/api/logout', { csrf: csrf });
    }).catch(function () {
      return null;
    }).then(function () {
      serviceToken = '';
      serviceTokenExp = 0;
      entitlements = [];
      publish(null);
      return null;
    });
  }

  function visible() { if (document.visibilityState === 'visible') void refresh(); }
  function restored(event) { if (event.persisted) void refresh(); }
  function bindEvents() {
    // document.open() drops document listeners, so synchronize() binds again.
    // Remove first or every tab return adds another pair.
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('pageshow', restored);
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onDocKey);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', restored);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
  }

  Object.defineProperty(window, 'archerlabAccount', {
    value: Object.freeze({
      ready: ready,
      refresh: refresh,
      logout: logout,
      getSessionToken: getSessionToken,
      loginUrl: function (ret) { return buildAccountUrl('/', ret); },
      accountUrl: function (ret) { return buildAccountUrl('/account', ret); },
      get user() { return user; },
      get entitlements() { return entitlements.slice(); }
    }),
    configurable: true
  });

  var started = false;
  function start() {
    mountBadge();
    if (started) return;
    started = true;
    if ('requestIdleCallback' in window) window.requestIdleCallback(function () { void refresh(); }, { timeout: 2000 });
    else setTimeout(function () { void refresh(); }, 0);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBadge, { once: true });
  } else {
    mountBadge();
  }
  window.addEventListener('load', start, { once: true });
  setTimeout(start, 2500);
  if (document.readyState === 'complete') start();
})();
