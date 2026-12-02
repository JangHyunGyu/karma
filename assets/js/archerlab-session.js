(() => {
  'use strict';
  if (location.hostname === 'archerlab.dev' || window.archerlabAccount) return;
  var services = ['game', 'nevergrad', 'karma', 'harem', 'cupid', 'chatbot', 'walkwithme', 'golf', 'itstory', 'news', 'chat', 'webtoon'];
  var key = location.hostname.split('.')[0];
  if (location.hostname !== key + '.archerlab.dev' || services.indexOf(key) === -1) return;

  var account = 'https://account.archerlab.dev';
  var sessionApi = 'https://sessions.archerlab.dev/' + key;
  var HINT_KEY = 'al_auth_hint_v1';
  var user = null;
  var userEmail = '';
  var userProviders = [];
  var centralCsrf = '';
  var localCsrf = '';
  var entitlements = [];
  var serviceToken = '';
  var serviceTokenExp = 0;
  var pending = null;
  var tokenPending = null;
  var billingState = null;
  var billingLoadedAt = 0;
  var billingPending = null;
  var menuOpen = false;
  var editingName = false;
  var savingName = false;
  var nameFeedback = '';
  var nameFeedbackError = false;
  var logoutConfirm = false;
  var logoutTimer = null;
  var initialCheckDone = false;
  var revealTimer = null;
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  var SERVICE_NAMES = {
    game: 'ArcherLab Games',
    nevergrad: 'Nevergrad',
    karma: 'Karma',
    harem: 'Harem Mate',
    cupid: 'Cupid',
    chatbot: 'Mate',
    walkwithme: 'Mate',
    golf: 'Golf Swing Master',
    itstory: 'IT Story',
    news: 'HN Top 10',
    chat: 'Chat',
    webtoon: 'ArcherLab Webtoon'
  };

  var scriptEl = document.currentScript || document.querySelector('script[data-archerlab-account]');
  var configuredPos = scriptEl && scriptEl.getAttribute('data-account-position');
  var VALID_POS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  var floatPosition = VALID_POS.indexOf(configuredPos) !== -1 ? configuredPos : 'bottom-left';
  var configuredTheme = scriptEl && scriptEl.getAttribute('data-account-theme');
  var VALID_THEMES = [
    'default', 'archerlab', 'harem', 'harem-light', 'cupid', 'chatbot', 'walkwithme',
    'golf', 'itstory', 'itstory-dark', 'news', 'webtoon', 'game', 'karma', 'nevergrad',
    'chat', 'light', 'auto'
  ];
  var baseTheme = VALID_THEMES.indexOf(configuredTheme) !== -1 ? configuredTheme : (VALID_THEMES.indexOf(key) !== -1 ? key : 'default');

  var COPY = {
    ko: {
      signIn: '\ub85c\uadf8\uc778', signedIn: '\ub85c\uadf8\uc778\ub428', checking: '\ud655\uc778 \uc911',
      account: '\ub0b4 \uacc4\uc815 \u00b7 \uc774\uc6a9\uad8c \u00b7 \ud328\uc2a4\ud0a4',
      signOut: '\ubaa8\ub4e0 \uc11c\ube44\uc2a4\uc5d0\uc11c \ub85c\uadf8\uc544\uc6c3',
      signOutConfirm: '\ud55c \ubc88 \ub354 \ub204\ub974\uba74 \ubaa8\ub4e0 \uc11c\ube44\uc2a4\uc5d0\uc11c \ub85c\uadf8\uc544\uc6c3\ub3fc\uc694',
      edit: '\uc774\ub984 \ubcc0\uacbd', save: '\uc800\uc7a5', cancel: '\ucde8\uc18c',
      nameSaved: '\uc774\ub984\uc744 \ubc14\uaf2c\uc5b4\uc694.', nameError: '1~40\uc790\ub85c \uc785\ub825\ud574 \uc8fc\uc138\uc694.',
      creditsLabel: '\uacf5\uc6a9 \ud06c\ub808\ub527', passesLabel: '\uc774\uc6a9\uad8c',
      creditsEmpty: '\ubbf8\uc0dd\uc131 (+1,000\uc6d0)', creditsFail: '\ud655\uc778 \ubd88\uac00',
      noPasses: '\ud65c\uc131 \uc774\uc6a9\uad8c \uc5c6\uc74c', loading: '\ubd88\ub7ec\uc624\ub294 \uc911...',
      creditsModal: '\ud06c\ub808\ub527 \u00b7 \ucd9c\uc11d\uccb4\ud06c',
      latestOrder: '\ucd5c\uadfc \uacb0\uc81c', home: 'ArcherLab', terms: '\uc720\ub8cc\u00b7\ud658\ubd88', privacy: '\uac1c\uc778\uc815\ubcf4',
      close: '\ub2eb\uae30',
      providers: { google: 'Google', email: '\uc774\uba54\uc77c', kakao: '\uce74\uce74\uc624', naver: '\ub124\uc774\ubc84', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: '\ud328\uc2a4\ud0a4' }
    },
    en: {
      signIn: 'Sign in', signedIn: 'Signed in', checking: 'Checking',
      account: 'Account \u00b7 Passes \u00b7 Passkeys',
      signOut: 'Sign out everywhere',
      signOutConfirm: 'Tap again to confirm sign-out everywhere',
      edit: 'Edit', save: 'Save', cancel: 'Cancel',
      nameSaved: 'Display name updated.', nameError: 'Enter 1 to 40 characters.',
      creditsLabel: 'Shared credits', passesLabel: 'Service passes',
      creditsEmpty: 'Not created (+\u20a91,000)', creditsFail: 'Unavailable',
      noPasses: 'No active passes', loading: 'Loading...',
      creditsModal: 'Credits & daily check-in',
      latestOrder: 'Latest order', home: 'ArcherLab', terms: 'Paid & refunds', privacy: 'Privacy',
      close: 'Close',
      providers: { google: 'Google', email: 'Email', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    ja: {
      signIn: '\u30ed\u30b0\u30a4\u30f3', signedIn: '\u30ed\u30b0\u30a4\u30f3\u4e2d', checking: '\u78ba\u8a8d\u4e2d',
      account: '\u30a2\u30ab\u30a6\u30f3\u30c8 \u00b7 \u5229\u7528\u6a29 \u00b7 \u30d1\u30b9\u30ad\u30fc',
      signOut: '\u3059\u3079\u3066\u306e\u30b5\u30fc\u30d3\u30b9\u304b\u3089\u30ed\u30b0\u30a2\u30a6\u30c8',
      signOutConfirm: '\u3082\u3046\u4e00\u5ea6\u62bc\u3059\u3068\u30ed\u30b0\u30a2\u30a6\u30c8\u3057\u307e\u3059',
      edit: '\u5909\u66f4', save: '\u4fdd\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u540d\u524d\u3092\u66f4\u65b0\u3057\u307e\u3057\u305f\u3002', nameError: '1\u301c40\u6587\u5b57\u3067\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002',
      creditsLabel: '\u5171\u901a\u30af\u30ec\u30b8\u30c3\u30c8', passesLabel: '\u5229\u7528\u6a29',
      creditsEmpty: '\u672a\u4f5c\u6210 (+\u20a91,000)', creditsFail: '\u78ba\u8a8d\u4e0d\u53ef',
      noPasses: '\u6709\u52b9\u306a\u5229\u7528\u6a29\u306a\u3057', loading: '\u8aad\u307f\u8fbc\u307f\u4e2d...',
      creditsModal: '\u30af\u30ec\u30b8\u30c3\u30c8 \u00b7 \u51fa\u5e2d\u78ba\u8a8d',
      latestOrder: '\u6700\u8fd1\u306e\u6ce8\u6587', home: 'ArcherLab', terms: '\u6709\u6599\u30fb\u8fd4\u91d1', privacy: '\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc',
      close: '\u9589\u3058\u308b',
      providers: { google: 'Google', email: '\u30e1\u30fc\u30eb', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: '\u30d1\u30b9\u30ad\u30fc' }
    },
    es: {
      signIn: 'Iniciar sesi\u00f3n', signedIn: 'Conectado', checking: 'Comprobando',
      account: 'Cuenta \u00b7 Pases \u00b7 Llaves',
      signOut: 'Cerrar sesi\u00f3n en todo',
      signOutConfirm: 'Pulsa otra vez para cerrar sesi\u00f3n en todo',
      edit: 'Editar', save: 'Guardar', cancel: 'Cancelar',
      nameSaved: 'Nombre actualizado.', nameError: 'Usa entre 1 y 40 caracteres.',
      creditsLabel: 'Cr\u00e9ditos compartidos', passesLabel: 'Pases de servicio',
      creditsEmpty: 'Sin crear (+\u20a91,000)', creditsFail: 'No disponible',
      noPasses: 'Sin pases activos', loading: 'Cargando...',
      creditsModal: 'Cr\u00e9ditos y asistencia',
      latestOrder: '\u00daltimo pedido', home: 'ArcherLab', terms: 'Pagos', privacy: 'Privacidad',
      close: 'Cerrar',
      providers: { google: 'Google', email: 'Correo', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    fr: {
      signIn: 'Connexion', signedIn: 'Connect\u00e9', checking: 'V\u00e9rification',
      account: 'Compte \u00b7 Pass \u00b7 Cl\u00e9s',
      signOut: 'Se d\u00e9connecter partout',
      signOutConfirm: 'Appuyez encore pour tout d\u00e9connecter',
      edit: 'Modifier', save: 'Enregistrer', cancel: 'Annuler',
      nameSaved: 'Nom mis \u00e0 jour.', nameError: 'Entre 1 et 40 caract\u00e8res.',
      creditsLabel: 'Cr\u00e9dits partag\u00e9s', passesLabel: 'Pass de service',
      creditsEmpty: 'Non cr\u00e9\u00e9 (+\u20a91,000)', creditsFail: 'Indisponible',
      noPasses: 'Aucun pass actif', loading: 'Chargement...',
      creditsModal: 'Cr\u00e9dits et pr\u00e9sence',
      latestOrder: 'Derni\u00e8re commande', home: 'ArcherLab', terms: 'Conditions', privacy: 'Confidentialit\u00e9',
      close: 'Fermer',
      providers: { google: 'Google', email: 'E-mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    de: {
      signIn: 'Anmelden', signedIn: 'Angemeldet', checking: 'Pr\u00fcfe',
      account: 'Konto \u00b7 P\u00e4sse \u00b7 Passkeys',
      signOut: '\u00dcberall abmelden',
      signOutConfirm: 'Erneut klicken zum Abmelden',
      edit: 'Bearbeiten', save: 'Speichern', cancel: 'Abbrechen',
      nameSaved: 'Name aktualisiert.', nameError: '1 bis 40 Zeichen eingeben.',
      creditsLabel: 'Geteilte Credits', passesLabel: 'Service-P\u00e4sse',
      creditsEmpty: 'Nicht erstellt (+\u20a91,000)', creditsFail: 'Nicht verf\u00fcgbar',
      noPasses: 'Keine aktiven P\u00e4sse', loading: 'Laden...',
      creditsModal: 'Credits & Check-in',
      latestOrder: 'Letzte Bestellung', home: 'ArcherLab', terms: 'Zahlung', privacy: 'Datenschutz',
      close: 'Schlie\u00dfen',
      providers: { google: 'Google', email: 'E-Mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    pt: {
      signIn: 'Entrar', signedIn: 'Conectado', checking: 'Verificando',
      account: 'Conta \u00b7 Passes \u00b7 Chaves',
      signOut: 'Sair de tudo',
      signOutConfirm: 'Toque novamente para sair de tudo',
      edit: 'Editar', save: 'Salvar', cancel: 'Cancelar',
      nameSaved: 'Nome atualizado.', nameError: 'Use de 1 a 40 caracteres.',
      creditsLabel: 'Cr\u00e9ditos compartilhados', passesLabel: 'Passes',
      creditsEmpty: 'N\u00e3o criado (+\u20a91,000)', creditsFail: 'Indispon\u00edvel',
      noPasses: 'Sem passes ativos', loading: 'Carregando...',
      creditsModal: 'Cr\u00e9ditos e presen\u00e7a',
      latestOrder: '\u00daltimo pedido', home: 'ArcherLab', terms: 'Termos', privacy: 'Privacidade',
      close: 'Fechar',
      providers: { google: 'Google', email: 'E-mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    zh: {
      signIn: '\u767b\u5f55', signedIn: '\u5df2\u767b\u5f55', checking: '\u68c0\u67e5\u4e2d',
      account: '\u8d26\u53f7 \u00b7 \u6743\u76ca \u00b7 \u901a\u884c\u5bc6\u94a5',
      signOut: '\u9000\u51fa\u6240\u6709\u670d\u52a1',
      signOutConfirm: '\u518d\u6b21\u70b9\u51fb\u5373\u53ef\u9000\u51fa\u6240\u6709\u670d\u52a1',
      edit: '\u4fee\u6539', save: '\u4fdd\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u6635\u79f0\u5df2\u66f4\u65b0\u3002', nameError: '\u8bf7\u8f93\u5165 1~40 \u4e2a\u5b57\u7b26\u3002',
      creditsLabel: '\u5171\u4eab\u79ef\u5206', passesLabel: '\u670d\u52a1\u6743\u76ca',
      creditsEmpty: '\u672a\u521b\u5efa (+\u20a91,000)', creditsFail: '\u6682\u65e0\u6570\u636e',
      noPasses: '\u6682\u65e0\u751f\u6548\u6743\u76ca', loading: '\u52a0\u8f7d\u4e2d...',
      creditsModal: '\u79ef\u5206\u4e0e\u7b7e\u5230',
      latestOrder: '\u6700\u8fd1\u8ba2\u5355', home: 'ArcherLab', terms: '\u4ed8\u8d39\u6761\u6b3e', privacy: '\u9690\u79c1',
      close: '\u5173\u95ed',
      providers: { google: 'Google', email: '\u90ae\u7bb1', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    'zh-tw': {
      signIn: '\u767b\u5165', signedIn: '\u5df2\u767b\u5165', checking: '\u78ba\u8a8d\u4e2d',
      account: '\u5e33\u865f \u00b7 \u6b0a\u76ca \u00b7 \u901a\u884c\u5bc6\u9470',
      signOut: '\u767b\u51fa\u6240\u6709\u670d\u52d9',
      signOutConfirm: '\u518d\u6b21\u9ede\u64ca\u5373\u53ef\u767b\u51fa\u6240\u6709\u670d\u52d9',
      edit: '\u4fee\u6539', save: '\u5132\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u66b1\u7a31\u5df2\u66f4\u65b0\u3002', nameError: '\u8acb\u8f38\u5165 1~40 \u500b\u5b57\u5143\u3002',
      creditsLabel: '\u5171\u7528\u9ede\u6578', passesLabel: '\u670d\u52d9\u6b0a\u76ca',
      creditsEmpty: '\u5c1a\u672a\u5efa\u7acb (+\u20a91,000)', creditsFail: '\u7121\u6cd5\u67e5\u8a62',
      noPasses: '\u7121\u751f\u6548\u6b0a\u76ca', loading: '\u8f09\u5165\u4e2d...',
      creditsModal: '\u9ede\u6578\u8207\u7c3d\u5230',
      latestOrder: '\u6700\u8fd1\u8a02\u55ae', home: 'ArcherLab', terms: '\u4ed8\u8cbb\u689d\u6b3e', privacy: '\u96b1\u79c1',
      close: '\u95dc\u9589',
      providers: { google: 'Google', email: '\u4fe1\u7bb1', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    }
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
  function formatMoney(amount) {
    var lang = detectLang();
    var locale = lang === 'ko' ? 'ko-KR' : 'en-US';
    var formatted = Number(amount || 0).toLocaleString(locale);
    return lang === 'ko' ? (formatted + '\uc6d0') : ('\u20a9' + formatted);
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
  function readHint() {
    try {
      var raw = sessionStorage.getItem(HINT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.n || !parsed.t || Date.now() - Number(parsed.t) > 1800000) return null;
      return { name: String(parsed.n) };
    } catch (_e) {
      return null;
    }
  }
  function writeHint(member) {
    try {
      if (member && member.name) {
        sessionStorage.setItem(HINT_KEY, JSON.stringify({ n: String(member.name), t: Date.now() }));
      } else {
        sessionStorage.removeItem(HINT_KEY);
      }
    } catch (_e) {}
  }

  function resolveEffectiveTheme() {
    if (baseTheme !== 'auto') return baseTheme;
    var docTheme = String(document.documentElement.getAttribute('data-theme') || '').toLowerCase();
    if (docTheme === 'light' || docTheme === 'excel' || docTheme === 'notepad') return 'light';
    if (key === 'chat') return 'chat';
    if (key === 'game') return 'game';
    return 'default';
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
      if (!response.ok) {
        return response.json().catch(function () { return {}; }).then(function (errBody) {
          var err = new Error((errBody && errBody.error) || 'session_unavailable');
          err.status = response.status;
          throw err;
        });
      }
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
  var backdropEl = null;
  var menuEl = null;
  var themeObserver = null;

  var BADGE_CSS = [
    ':host{',
    '--al-bg:rgba(13,17,24,0.9);--al-bg-hover:rgba(24,29,40,0.96);--al-border:rgba(208,160,91,0.42);--al-border-hover:rgba(208,160,91,0.82);',
    '--al-text:#f3f0e8;--al-muted:#a9a59c;--al-accent:#d0a05b;--al-avatar-bg:rgba(208,160,91,0.18);--al-avatar-text:#f1d79e;',
    '--al-menu-bg:rgba(16,20,29,0.98);--al-card-bg:rgba(255,255,255,0.04);--al-line:rgba(255,255,255,0.1);--al-dot:#34d399;--al-radius:999px;--al-menu-radius:16px;',
    '--al-input-bg:rgba(8,10,15,0.9);--al-btn-fg:#16120b;--al-danger:#fca5a5;--al-danger-bg:rgba(239,68,68,0.14);',
    'display:inline-flex;align-items:center;position:relative;z-index:10050;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Pretendard,sans-serif;line-height:1.35;box-sizing:border-box}',
    ':host([data-mode="floating"]){position:fixed}',
    ':host([data-position="top-left"]){top:12px;left:12px;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="top-right"]){top:12px;right:12px;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right))}',
    ':host([data-position="bottom-left"]){bottom:12px;left:12px;bottom:max(12px,env(safe-area-inset-bottom));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="bottom-right"]){bottom:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right))}',
    /* Theme presets */
    ':host([data-account-theme="harem"]){--al-bg:rgba(22,8,15,0.9);--al-bg-hover:rgba(36,12,24,0.96);--al-border:rgba(230,190,96,0.45);--al-accent:#e6be60;--al-avatar-bg:rgba(183,107,138,0.22);--al-avatar-text:#f6d992;--al-menu-bg:rgba(22,10,17,0.98)}',
    ':host([data-account-theme="harem-light"]){--al-bg:rgba(255,255,255,0.94);--al-bg-hover:#f5effa;--al-border:#d7c6e4;--al-border-hover:#724394;--al-text:#29232f;--al-muted:#675e70;--al-accent:#724394;--al-avatar-bg:#efe4f7;--al-avatar-text:#552f72;--al-menu-bg:#ffffff;--al-card-bg:#fbf8fc;--al-line:#e7ddec;--al-input-bg:#fbf8fc;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08)}',
    ':host([data-account-theme="cupid"]){--al-bg:rgba(29,14,24,0.9);--al-bg-hover:rgba(46,20,36,0.96);--al-border:rgba(240,182,200,0.44);--al-border-hover:rgba(240,182,200,0.82);--al-accent:#f0b6c8;--al-avatar-bg:rgba(240,182,200,0.2);--al-avatar-text:#ffdbe6;--al-menu-bg:rgba(26,12,21,0.98);--al-btn-fg:#260c18}',
    ':host([data-account-theme="chatbot"]),:host([data-account-theme="walkwithme"]){--al-bg:rgba(18,24,38,0.9);--al-bg-hover:rgba(28,36,56,0.96);--al-border:rgba(138,168,255,0.42);--al-border-hover:rgba(138,168,255,0.82);--al-accent:#8aa8ff;--al-avatar-bg:rgba(138,168,255,0.18);--al-avatar-text:#c9d8ff;--al-menu-bg:rgba(15,20,33,0.98);--al-btn-fg:#0d1322}',
    ':host([data-account-theme="golf"]){--al-bg:rgba(10,31,24,0.88);--al-bg-hover:rgba(14,44,34,0.96);--al-border:rgba(212,175,55,0.48);--al-border-hover:rgba(212,175,55,0.88);--al-accent:#d4af37;--al-avatar-bg:rgba(212,175,55,0.2);--al-avatar-text:#f6e29c;--al-menu-bg:rgba(9,26,20,0.98)}',
    ':host([data-account-theme="itstory"]){--al-bg:rgba(250,244,230,0.95);--al-bg-hover:#f1e6ce;--al-border:rgba(139,69,19,0.34);--al-border-hover:#8b4513;--al-text:#2a1f0e;--al-muted:#6d583e;--al-accent:#8b4513;--al-avatar-bg:rgba(139,69,19,0.12);--al-avatar-text:#6b340e;--al-menu-bg:#f8f1e2;--al-card-bg:#efe4cc;--al-line:rgba(42,31,14,0.14);--al-input-bg:#fffaf0;--al-btn-fg:#fffaf0;--al-dot:#16a34a;--al-danger:#991b1b;--al-danger-bg:rgba(153,27,27,0.08)}',
    ':host([data-account-theme="itstory-dark"]){--al-bg:rgba(17,21,18,0.92);--al-bg-hover:rgba(26,33,28,0.96);--al-border:rgba(181,239,87,0.42);--al-border-hover:rgba(181,239,87,0.82);--al-accent:#b5ef57;--al-avatar-bg:rgba(181,239,87,0.16);--al-avatar-text:#d7f99e;--al-menu-bg:rgba(13,17,15,0.98);--al-btn-fg:#10150d}',
    ':host([data-account-theme="news"]){--al-bg:rgba(20,23,32,0.92);--al-bg-hover:rgba(28,32,48,0.98);--al-border:rgba(246,133,27,0.45);--al-border-hover:rgba(246,133,27,0.85);--al-accent:#f6851b;--al-avatar-bg:rgba(246,133,27,0.18);--al-avatar-text:#fdb974;--al-menu-bg:rgba(20,23,32,0.98);--al-radius:10px;--al-btn-fg:#1c0f02}',
    ':host([data-account-theme="webtoon"]){--al-bg:rgba(12,12,12,0.94);--al-bg-hover:rgba(26,26,26,0.98);--al-border:rgba(232,230,225,0.28);--al-border-hover:rgba(232,230,225,0.68);--al-text:#e8e6e1;--al-accent:#e8e6e1;--al-avatar-bg:rgba(232,230,225,0.12);--al-avatar-text:#e8e6e1;--al-menu-bg:rgba(14,14,14,0.98);--al-radius:8px;--al-menu-radius:12px;--al-btn-fg:#090909}',
    ':host([data-account-theme="game"]){--al-bg:rgba(17,13,38,0.9);--al-bg-hover:rgba(28,22,58,0.96);--al-border:rgba(167,139,250,0.48);--al-border-hover:rgba(167,139,250,0.88);--al-accent:#a78bfa;--al-avatar-bg:rgba(167,139,250,0.2);--al-avatar-text:#ddd6fe;--al-menu-bg:rgba(14,11,31,0.98);--al-btn-fg:#120d26}',
    ':host([data-account-theme="karma"]){--al-bg:rgba(20,13,38,0.9);--al-bg-hover:rgba(34,21,62,0.96);--al-border:rgba(230,190,96,0.48);--al-accent:#e6be60;--al-avatar-bg:rgba(230,190,96,0.18);--al-avatar-text:#f5dfa0;--al-menu-bg:rgba(18,12,34,0.98)}',
    ':host([data-account-theme="nevergrad"]){--al-bg:rgba(18,10,16,0.92);--al-bg-hover:rgba(32,16,28,0.96);--al-border:rgba(229,130,162,0.45);--al-border-hover:rgba(229,130,162,0.85);--al-accent:#e582a2;--al-avatar-bg:rgba(229,130,162,0.18);--al-avatar-text:#fbcfe8;--al-menu-bg:rgba(16,10,14,0.98);--al-btn-fg:#1e0a12}',
    ':host([data-account-theme="chat"]){--al-bg:rgba(26,29,33,0.92);--al-bg-hover:rgba(39,41,45,0.98);--al-border:rgba(91,95,199,0.48);--al-border-hover:rgba(91,95,199,0.88);--al-accent:#7f84f2;--al-avatar-bg:rgba(91,95,199,0.22);--al-avatar-text:#d3d5ff;--al-menu-bg:rgba(24,27,31,0.98);--al-btn-fg:#ffffff}',
    ':host([data-account-theme="light"]){--al-bg:rgba(255,255,255,0.94);--al-bg-hover:#f0f2f5;--al-border:rgba(29,29,31,0.18);--al-border-hover:#5b5fc7;--al-text:#1d1d1f;--al-muted:#5f646d;--al-accent:#5b5fc7;--al-avatar-bg:#eeeeff;--al-avatar-text:#3f43a8;--al-menu-bg:#ffffff;--al-card-bg:#f6f7f9;--al-line:rgba(29,29,31,0.1);--al-input-bg:#f4f5f7;--al-btn-fg:#ffffff;--al-dot:#16a34a;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08)}',
    '*{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    '.trigger{display:inline-flex;align-items:center;gap:7px;min-width:36px;min-height:36px;max-width:190px;padding:4px 11px 4px 8px;border:1px solid var(--al-border);border-radius:var(--al-radius);background:var(--al-bg);color:var(--al-text);font:600 12px/1.2 inherit;text-decoration:none;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 4px 16px rgba(0,0,0,0.22);white-space:nowrap;transition:opacity 140ms ease,border-color 140ms ease,background 140ms ease}',
    ':host([data-mode="inline"]) .trigger{box-shadow:0 2px 8px rgba(0,0,0,0.14)}',
    '.trigger[data-checking="1"]{opacity:0.65}',
    '.trigger[data-pending="1"] .dot{background:var(--al-muted);box-shadow:none}',
    '.trigger:hover{border-color:var(--al-border-hover);background:var(--al-bg-hover)}',
    '.trigger:focus-visible,.menu a:focus-visible,.menu button:focus-visible,.menu input:focus-visible{outline:2px solid var(--al-accent);outline-offset:2px}',
    '.icon{width:15px;height:15px;flex:none;opacity:0.88}',
    '.avatar{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--al-avatar-bg);border:1px solid var(--al-border);color:var(--al-avatar-text);font-size:11px;font-weight:700;flex:none}',
    '.dot{width:7px;height:7px;border-radius:50%;background:var(--al-dot);box-shadow:0 0 6px var(--al-dot);flex:none}',
    '.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:110px}',
    '.backdrop{position:fixed;inset:0;z-index:2147483000;background:transparent}',
    '.menu{position:fixed;z-index:2147483001;width:316px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow-y:auto;padding:14px;border-radius:var(--al-menu-radius);border:1px solid var(--al-border);background:var(--al-menu-bg);color:var(--al-text);box-shadow:0 18px 48px rgba(0,0,0,0.52);font-size:12px}',
    '.sheet-grab{display:none;width:36px;height:4px;border-radius:999px;background:var(--al-line);margin:0 auto 10px}',
    '.status-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px}',
    '.status-pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:650;color:var(--al-dot);min-width:0;overflow-wrap:anywhere}',
    '.close-btn{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;margin:-8px -8px -8px 0;padding:0;border:0;border-radius:10px;background:transparent;color:var(--al-muted);font-size:16px;cursor:pointer;flex:none}',
    '.close-btn:hover{color:var(--al-text);background:var(--al-card-bg)}',
    '.profile-card{display:flex;align-items:flex-start;gap:10px;padding:10px;border:1px solid var(--al-line);border-radius:12px;background:var(--al-card-bg);margin-bottom:10px}',
    '.profile-avatar{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--al-avatar-bg);border:1px solid var(--al-border);color:var(--al-avatar-text);font-size:14px;font-weight:700;flex:none}',
    '.profile-info{min-width:0;flex:1}',
    '.profile-name-row{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}',
    '.member-name{margin:0;font-size:14px;font-weight:700;color:var(--al-text);overflow-wrap:anywhere;min-width:0}',
    '.edit-btn{min-height:44px;padding:6px 10px;border:1px solid var(--al-line);border-radius:8px;background:transparent;color:var(--al-muted);font-size:11px;font-weight:600;cursor:pointer}',
    '.edit-btn:hover{color:var(--al-accent);border-color:var(--al-border-hover)}',
    '.member-email{margin:2px 0 0;font-size:11px;color:var(--al-muted);overflow-wrap:anywhere}',
    '.provider-row{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}',
    '.provider-chip{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;border:1px solid var(--al-line);background:var(--al-card-bg);color:var(--al-muted);font-size:10px;font-weight:600}',
    '.name-form{display:flex;flex-direction:column;gap:8px;margin-top:8px}',
    '.name-input{width:100%;min-width:0;min-height:44px;padding:8px 10px;border:1px solid var(--al-border);border-radius:8px;background:var(--al-input-bg);color:var(--al-text);font:inherit;font-size:13px}',
    '.name-btns{display:flex;gap:6px}',
    '.name-save,.name-cancel{flex:1;min-height:44px;padding:8px 10px;border-radius:8px;font:inherit;font-size:12px;font-weight:650;cursor:pointer}',
    '.name-save{border:1px solid var(--al-accent);background:var(--al-accent);color:var(--al-btn-fg)}',
    '.name-cancel{border:1px solid var(--al-line);background:transparent;color:var(--al-muted)}',
    '.name-msg{margin:4px 0 0;font-size:11px;color:var(--al-dot)}',
    '.name-msg[data-error="1"]{color:var(--al-danger)}',
    '.summary-card{padding:10px;border:1px solid var(--al-line);border-radius:12px;background:var(--al-card-bg);margin-bottom:10px;display:flex;flex-direction:column;gap:6px}',
    '.summary-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}',
    '.summary-label{font-size:11px;color:var(--al-muted)}',
    '.summary-value{font-size:12px;font-weight:700;color:var(--al-text);text-align:right;overflow-wrap:anywhere}',
    '.summary-order{border-top:1px solid var(--al-line);padding-top:6px;display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--al-muted);flex-wrap:wrap}',
    '.menu-actions{display:flex;flex-direction:column;gap:4px}',
    '.menu-btn,.menu-link{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:8px 10px;border:1px solid transparent;border-radius:10px;background:transparent;font:inherit;font-size:12px;font-weight:600;text-align:left;text-decoration:none;cursor:pointer}',
    '.menu-link{color:var(--al-accent)}',
    '.menu-btn{color:var(--al-text)}',
    '.menu-btn:hover,.menu-link:hover{background:var(--al-card-bg);border-color:var(--al-line)}',
    '.menu-btn--credits{border-color:var(--al-line);background:var(--al-card-bg);color:var(--al-accent)}',
    '.menu-btn--logout[data-armed="1"]{background:var(--al-danger-bg);border-color:var(--al-danger);color:var(--al-danger)}',
    '.menu-footer{display:flex;flex-wrap:wrap;gap:4px 12px;border-top:1px solid var(--al-line);margin-top:8px;padding-top:6px}',
    '.menu-footer a{display:inline-flex;align-items:center;min-height:44px;font-size:11px;color:var(--al-muted);text-decoration:none}',
    '.menu-footer a:hover{color:var(--al-accent)}',
    '@media (min-width:640px) and (max-width:1023px){.trigger{min-height:40px}.name{max-width:96px}}',
    '@media (max-width:639px),(max-height:479px){',
    '.backdrop{background:rgba(0,0,0,0.52);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
    '.menu{left:0!important;right:0!important;bottom:0!important;top:auto!important;width:100%!important;max-width:540px!important;margin:0 auto;border-radius:18px 18px 0 0;border-bottom:0;max-height:calc(100dvh - 16px);padding:10px 16px max(16px,env(safe-area-inset-bottom))}',
    '.sheet-grab{display:block}',
    '}',
    '@media (max-height:479px){.menu{padding:8px 14px max(10px,env(safe-area-inset-bottom));gap:4px}.profile-card,.summary-card{padding:8px;margin-bottom:6px}}',
    '@media (max-width:520px){:host([data-mode="floating"]) .trigger[data-member="1"] .name,:host([data-mode="floating"]) .trigger[data-pending="1"] .name{display:none}:host([data-mode="floating"]) .trigger[data-member="1"],:host([data-mode="floating"]) .trigger[data-pending="1"]{padding:4px 8px}:host([data-mode="inline"]) .trigger .name{display:none}:host([data-mode="inline"]) .trigger{padding:4px 8px}}'
  ].join('');

  function createEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function clearLogoutArm() {
    logoutConfirm = false;
    if (logoutTimer !== null) {
      clearTimeout(logoutTimer);
      logoutTimer = null;
    }
  }

  function closeMenu() {
    menuOpen = false;
    editingName = false;
    nameFeedback = '';
    nameFeedbackError = false;
    clearLogoutArm();
    if (menuEl) menuEl.hidden = true;
    if (backdropEl) backdropEl.hidden = true;
    if (triggerEl) triggerEl.setAttribute('aria-expanded', 'false');
  }

  function positionMenu() {
    if (!menuOpen || !menuEl || !triggerEl) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || 360;
    var vh = window.innerHeight || document.documentElement.clientHeight || 640;
    if (vw <= 639 || vh <= 479) {
      menuEl.style.left = '';
      menuEl.style.right = '';
      menuEl.style.top = '';
      menuEl.style.bottom = '';
      return;
    }
    var menuW = Math.min(vw >= 1024 ? 316 : 324, vw - 24);
    menuEl.style.width = menuW + 'px';
    menuEl.style.bottom = 'auto';
    menuEl.style.right = 'auto';
    var tr = triggerEl.getBoundingClientRect();
    var mRect = menuEl.getBoundingClientRect();
    var menuH = mRect.height || 300;
    var onRightHalf = (tr.left + tr.width / 2) > (vw / 2);
    var desiredLeft = onRightHalf ? (tr.right - menuW) : tr.left;
    var clampedLeft = Math.max(12, Math.min(desiredLeft, vw - menuW - 12));
    var belowTop = tr.bottom + 8;
    var desiredTop = belowTop;
    if (belowTop + menuH > vh - 12) {
      var aboveTop = tr.top - menuH - 8;
      desiredTop = aboveTop >= 12 ? aboveTop : Math.max(12, vh - menuH - 12);
    }
    menuEl.style.left = Math.round(clampedLeft) + 'px';
    menuEl.style.top = Math.round(desiredTop) + 'px';
  }

  function loadBillingSummary(force) {
    if (!user) return;
    if (!force && billingState && (Date.now() - billingLoadedAt) < 30000) return;
    if (billingPending) return;
    billingPending = api(account, '/api/billing/me', null).then(function (data) {
      billingState = data || null;
      billingLoadedAt = Date.now();
      if (data && data.user) {
        if (data.user.email) userEmail = String(data.user.email);
        if (Array.isArray(data.user.providers)) userProviders = data.user.providers.slice();
        if (data.user.name && data.user.name !== user.name) {
          user = Object.freeze({ id: user.id, name: String(data.user.name) });
          writeHint(user);
        }
      }
      if (menuOpen) renderMenu();
    }).catch(function () {
      billingState = { credits: { available: false }, entitlements: [], orders: [] };
      if (menuOpen) renderMenu();
    }).then(function () {
      billingPending = null;
    });
  }

  function hasCreditsModal() {
    return Boolean(
      (window.HaremCredits && typeof window.HaremCredits.open === 'function') ||
      (window.CupidGalleryCredits && typeof window.CupidGalleryCredits.open === 'function')
    );
  }

  function openCreditsModal() {
    closeMenu();
    if (window.HaremCredits && typeof window.HaremCredits.open === 'function') {
      window.HaremCredits.open();
    } else if (window.CupidGalleryCredits && typeof window.CupidGalleryCredits.open === 'function') {
      window.CupidGalleryCredits.open();
    }
  }

  function submitName(nextName) {
    if (savingName) return;
    var clean = String(nextName || '').replace(/[\x00-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.length > 40) {
      nameFeedback = t('nameError');
      nameFeedbackError = true;
      renderMenu();
      return;
    }
    savingName = true;
    (centralCsrf ? Promise.resolve(centralCsrf) : api(account, '/api/status', {}).then(function (s) {
      centralCsrf = String((s && s.csrf) || '');
      return centralCsrf;
    })).then(function (csrf) {
      return api(account, '/api/profile', { csrf: csrf, name: clean });
    }).then(function (res) {
      if (res && res.user && res.user.name) {
        user = Object.freeze({ id: user.id, name: String(res.user.name) });
        writeHint(user);
        window.dispatchEvent(new CustomEvent('archerlab:session', { detail: user }));
      }
      editingName = false;
      nameFeedback = t('nameSaved');
      nameFeedbackError = false;
      renderBadge();
    }).catch(function () {
      nameFeedback = t('nameError');
      nameFeedbackError = true;
      renderMenu();
    }).then(function () {
      savingName = false;
    });
  }

  function renderMenu() {
    if (!menuEl || !user) return;
    while (menuEl.firstChild) menuEl.removeChild(menuEl.firstChild);
    menuEl.appendChild(createEl('div', 'sheet-grab'));

    var statusRow = createEl('div', 'status-row');
    var statusPill = createEl('div', 'status-pill');
    statusPill.appendChild(createEl('span', 'dot'));
    statusPill.appendChild(createEl('span', '', t('signedIn') + ' \u00b7 ' + (SERVICE_NAMES[key] || 'ArcherLab')));
    var closeBtn = createEl('button', 'close-btn', '\u2715');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('close'));
    closeBtn.setAttribute('data-action', 'close');
    closeBtn.addEventListener('click', closeMenu);
    statusRow.appendChild(statusPill);
    statusRow.appendChild(closeBtn);
    menuEl.appendChild(statusRow);

    var profileCard = createEl('div', 'profile-card');
    profileCard.appendChild(createEl('span', 'profile-avatar', initials(user.name)));
    var pInfo = createEl('div', 'profile-info');
    var pNameRow = createEl('div', 'profile-name-row');
    pNameRow.appendChild(createEl('p', 'member-name', user.name || 'ArcherLab'));
    if (!editingName) {
      var editBtn = createEl('button', 'edit-btn', t('edit'));
      editBtn.type = 'button';
      editBtn.setAttribute('data-action', 'edit-name');
      editBtn.addEventListener('click', function () {
        editingName = true;
        nameFeedback = '';
        renderMenu();
        var inp = menuEl.querySelector('.name-input');
        if (inp) inp.focus();
      });
      pNameRow.appendChild(editBtn);
    }
    pInfo.appendChild(pNameRow);

    if (editingName) {
      var form = createEl('form', 'name-form');
      var inp = createEl('input', 'name-input');
      inp.type = 'text';
      inp.maxLength = 40;
      inp.value = user.name || '';
      inp.setAttribute('aria-label', t('edit'));
      var btnRow = createEl('div', 'name-btns');
      var saveBtn = createEl('button', 'name-save', t('save'));
      saveBtn.type = 'submit';
      saveBtn.setAttribute('data-action', 'save-name');
      var cancelBtn = createEl('button', 'name-cancel', t('cancel'));
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-action', 'cancel-name');
      cancelBtn.addEventListener('click', function () {
        editingName = false;
        nameFeedback = '';
        renderMenu();
      });
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        submitName(inp.value);
      });
      btnRow.appendChild(saveBtn);
      btnRow.appendChild(cancelBtn);
      form.appendChild(inp);
      form.appendChild(btnRow);
      pInfo.appendChild(form);
    }

    if (nameFeedback) {
      var msgEl = createEl('p', 'name-msg', nameFeedback);
      if (nameFeedbackError) msgEl.setAttribute('data-error', '1');
      pInfo.appendChild(msgEl);
    }
    if (userEmail) pInfo.appendChild(createEl('p', 'member-email', userEmail));

    if (userProviders && userProviders.length) {
      var pRow = createEl('div', 'provider-row');
      var pCopy = t('providers') || {};
      for (var i = 0; i < userProviders.length; i++) {
        var pk = userProviders[i];
        pRow.appendChild(createEl('span', 'provider-chip', pCopy[pk] || pk));
      }
      pInfo.appendChild(pRow);
    }
    profileCard.appendChild(pInfo);
    menuEl.appendChild(profileCard);

    var summaryCard = createEl('div', 'summary-card');
    var credRow = createEl('div', 'summary-row');
    credRow.appendChild(createEl('span', 'summary-label', t('creditsLabel')));
    var credValText = t('loading');
    if (billingState && billingState.credits) {
      if (billingState.credits.available) {
        credValText = billingState.credits.exists ? formatMoney(billingState.credits.balance) : t('creditsEmpty');
      } else {
        credValText = t('creditsFail');
      }
    }
    credRow.appendChild(createEl('strong', 'summary-value', credValText));
    summaryCard.appendChild(credRow);

    var passRow = createEl('div', 'summary-row');
    passRow.appendChild(createEl('span', 'summary-label', t('passesLabel')));
    var passValText = t('loading');
    if (billingState) {
      var ents = Array.isArray(billingState.entitlements) ? billingState.entitlements : [];
      passValText = ents.length ? ents.map(function (e) { return e.service_key + ':' + e.feature_key; }).join(', ') : t('noPasses');
    }
    passRow.appendChild(createEl('span', 'summary-value', passValText));
    summaryCard.appendChild(passRow);

    if (billingState && Array.isArray(billingState.orders) && billingState.orders.length) {
      var ord = billingState.orders[0];
      var ordRow = createEl('div', 'summary-order');
      ordRow.appendChild(createEl('span', '', t('latestOrder') + ': ' + (accountLang() === 'ko' ? ord.titleKo : ord.titleEn)));
      ordRow.appendChild(createEl('span', '', formatMoney(ord.amount) + ' \u00b7 ' + ord.status));
      summaryCard.appendChild(ordRow);
    }
    menuEl.appendChild(summaryCard);

    var actions = createEl('div', 'menu-actions');
    if ((key === 'harem' || key === 'cupid' || key === 'chatbot') && hasCreditsModal()) {
      var credBtn = createEl('button', 'menu-btn menu-btn--credits', t('creditsModal'));
      credBtn.type = 'button';
      credBtn.setAttribute('data-action', 'credits');
      credBtn.addEventListener('click', openCreditsModal);
      actions.appendChild(credBtn);
    }
    var accountLink = createEl('a', 'menu-link', t('account'));
    accountLink.href = buildAccountUrl('/account');
    accountLink.setAttribute('data-action', 'manage');
    actions.appendChild(accountLink);

    var outBtn = createEl('button', 'menu-btn menu-btn--logout', logoutConfirm ? t('signOutConfirm') : t('signOut'));
    outBtn.type = 'button';
    outBtn.setAttribute('data-action', 'logout');
    if (logoutConfirm) outBtn.setAttribute('data-armed', '1');
    outBtn.addEventListener('click', function () {
      if (!logoutConfirm) {
        clearLogoutArm();
        logoutConfirm = true;
        logoutTimer = setTimeout(function () {
          logoutConfirm = false;
          if (menuOpen) renderMenu();
        }, 5000);
        renderMenu();
        return;
      }
      clearLogoutArm();
      void logout();
    });
    actions.appendChild(outBtn);
    menuEl.appendChild(actions);

    var footer = createEl('div', 'menu-footer');
    var homeA = createEl('a', '', t('home'));
    homeA.href = 'https://archerlab.dev/';
    var termsA = createEl('a', '', t('terms'));
    termsA.href = 'https://archerlab.dev/terms#paid-services';
    var privA = createEl('a', '', t('privacy'));
    privA.href = 'https://archerlab.dev/privacy';
    footer.appendChild(homeA);
    footer.appendChild(termsA);
    footer.appendChild(privA);
    menuEl.appendChild(footer);

    menuEl.hidden = !menuOpen;
    if (backdropEl) backdropEl.hidden = !menuOpen;
    if (menuOpen) positionMenu();
  }

  function renderBadge() {
    if (!badgeRoot || !triggerEl || !menuEl) return;
    badgeHost.setAttribute('data-account-theme', resolveEffectiveTheme());
    while (triggerEl.firstChild) triggerEl.removeChild(triggerEl.firstChild);
    triggerEl.removeAttribute('data-checking');
    triggerEl.removeAttribute('data-pending');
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
      if (menuOpen) {
        renderMenu();
      } else {
        menuEl.hidden = true;
        if (backdropEl) backdropEl.hidden = true;
      }
    } else {
      closeMenu();
      triggerEl.removeAttribute('data-member');
      triggerEl.removeAttribute('aria-haspopup');
      triggerEl.removeAttribute('aria-expanded');
      var hint = !initialCheckDone ? readHint() : null;
      if (hint) {
        triggerEl.setAttribute('data-pending', '1');
        triggerEl.setAttribute('aria-label', t('checking'));
        triggerEl.title = hint.name;
        triggerEl.appendChild(createEl('span', 'avatar', initials(hint.name)));
        triggerEl.appendChild(createEl('span', 'dot'));
        triggerEl.appendChild(createEl('span', 'name', hint.name));
        return;
      }
      if (!initialCheckDone) triggerEl.setAttribute('data-checking', '1');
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
    if (badgeHost && !badgeHost.isConnected) {
      if (themeObserver) {
        try { themeObserver.disconnect(); } catch (_e) {}
        themeObserver = null;
      }
      badgeHost = null;
      badgeRoot = null;
      triggerEl = null;
      backdropEl = null;
      menuEl = null;
    }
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
          if (menuOpen) loadBillingSummary(false);
          else clearLogoutArm();
          renderBadge();
        } else {
          location.assign(buildAccountUrl('/'));
        }
      });
      backdropEl = createEl('div', 'backdrop');
      backdropEl.hidden = true;
      backdropEl.addEventListener('click', closeMenu);
      menuEl = createEl('div', 'menu');
      menuEl.setAttribute('role', 'dialog');
      menuEl.hidden = true;
      badgeRoot.appendChild(style);
      badgeRoot.appendChild(triggerEl);
      badgeRoot.appendChild(backdropEl);
      badgeRoot.appendChild(menuEl);
      if (baseTheme === 'auto' && typeof MutationObserver === 'function' && !themeObserver) {
        themeObserver = new MutationObserver(function () {
          if (badgeHost) badgeHost.setAttribute('data-account-theme', resolveEffectiveTheme());
        });
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      bindEvents();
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
    initialCheckDone = true;
    var prevId = user ? user.id : '';
    var nextId = member ? member.id : '';
    if (prevId !== nextId) {
      serviceToken = '';
      serviceTokenExp = 0;
      entitlements = [];
      billingState = null;
      billingLoadedAt = 0;
    }
    user = member ? Object.freeze({ id: member.id, name: member.name }) : null;
    userEmail = member && member.email ? String(member.email) : '';
    if (member && Array.isArray(member.providers)) userProviders = member.providers.slice();
    else if (!member) userProviders = [];
    writeHint(user);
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
      if (Array.isArray(central.user.providers)) userProviders = central.user.providers.slice();
      return api(sessionApi, '/_account/session', {}).then(function (local) {
        if (local && local.csrf) localCsrf = String(local.csrf);
        if (local && local.user && local.user.id === central.user.id) {
          var mergedLocal = {
            id: local.user.id,
            name: central.user.name || local.user.name,
            email: central.user.email || local.user.email,
            providers: central.user.providers || userProviders
          };
          publish(mergedLocal);
          return mergedLocal;
        }
        return api(sessionApi, '/_account/prepare', {
          csrf: local.csrf, returnPath: location.pathname + location.search + location.hash
        }).then(function (prepared) {
          return api(account, '/api/sso', { csrf: central.csrf, request: prepared.request }).then(function (ticket) {
            return api(sessionApi, '/_account/complete', { csrf: local.csrf, request: prepared.request, code: ticket.code }).then(function () {
              return api(sessionApi, '/_account/session', {}).then(function (done) {
                if (done && done.csrf) localCsrf = String(done.csrf);
                var resolvedUser = done && done.user ? {
                  id: done.user.id,
                  name: central.user.name || done.user.name,
                  email: central.user.email || done.user.email,
                  providers: central.user.providers || userProviders
                } : null;
                publish(resolvedUser);
                return resolvedUser;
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
      billingState = null;
      billingLoadedAt = 0;
      writeHint(null);
      publish(null);
      return null;
    });
  }

  function visible() { if (document.visibilityState === 'visible') void refresh(); }
  function restored(event) { if (event.persisted) void refresh(); }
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
  function onViewportChange() {
    if (menuOpen) positionMenu();
  }
  function bindEvents() {
    // document.open() drops document listeners, so synchronize() binds again.
    // Remove first or every tab return adds another pair.
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('pageshow', restored);
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onDocKey);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('orientationchange', onViewportChange);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', restored);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);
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
    if (revealTimer === null) {
      revealTimer = setTimeout(function () {
        if (!initialCheckDone) {
          initialCheckDone = true;
          renderBadge();
        }
      }, 450);
    }
    setTimeout(function () { void refresh(); }, 0);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
