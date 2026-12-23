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
  var floatPosition = VALID_POS.indexOf(configuredPos) !== -1 ? configuredPos : 'top-right';
  var configuredTheme = scriptEl && scriptEl.getAttribute('data-account-theme');
  var configuredDensity = scriptEl && scriptEl.getAttribute('data-account-density');
  var configuredShowName = scriptEl && scriptEl.getAttribute('data-account-show-name');
  var VALID_THEMES = [
    'default', 'archerlab', 'harem', 'harem-light', 'cupid', 'chatbot', 'walkwithme',
    'golf', 'itstory', 'itstory-dark', 'news', 'webtoon', 'game', 'karma', 'nevergrad',
    'chat', 'chat-vscode', 'chat-terminal', 'chat-excel', 'chat-notepad', 'light', 'auto',
    'game-cat-tower', 'game-water-sort', 'game-jelly-pang', 'game-zombie',
    'game-20q', 'game-20q-light', 'game-20q-excel', 'game-20q-notepad', 'game-20q-vscode', 'game-20q-eclipse',
    'game-solo', 'game-jewelria', 'game-parking', 'game-lumen', 'game-blockpang', 'game-slime'
  ];
  var baseTheme = VALID_THEMES.indexOf(configuredTheme) !== -1 ? configuredTheme : (VALID_THEMES.indexOf(key) !== -1 ? key : 'default');

  var COPY = {
    ko: {
      signIn: '\ub85c\uadf8\uc778', signedIn: '\ub85c\uadf8\uc778\ub428', checking: '\ud655\uc778 \uc911',
      account: '\ub0b4 \uacc4\uc815 \u00b7 \uc774\uc6a9\uad8c \u00b7 \ud328\uc2a4\ud0a4',
      accountBilling: '\ub0b4 \uacc4\uc815 \u00b7 \uad6c\ub3c5 \u00b7 \ud06c\ub808\ub527',
      signOut: '\ubaa8\ub4e0 \uc11c\ube44\uc2a4\uc5d0\uc11c \ub85c\uadf8\uc544\uc6c3',
      signOutConfirm: '\ud55c \ubc88 \ub354 \ub204\ub974\uba74 \ubaa8\ub4e0 \uc11c\ube44\uc2a4\uc5d0\uc11c \ub85c\uadf8\uc544\uc6c3\ub3fc\uc694',
      edit: '\uc774\ub984 \ubcc0\uacbd', save: '\uc800\uc7a5', cancel: '\ucde8\uc18c',
      nameSaved: '\uc774\ub984\uc744 \ubc14\uafe8\uc5b4\uc694.', nameError: '1~40\uc790\ub85c \uc785\ub825\ud574 \uc8fc\uc138\uc694.',
      nameFailed: '\uc800\uc7a5\ud558\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.',
      creditsLabel: '\uacf5\uc6a9 \ud06c\ub808\ub527', passesLabel: '\uc774\uc6a9\uad8c', subLabel: '\uc6d4\uac04 \uad6c\ub3c5',
      creditsUnit: '\ud06c\ub808\ub527', creditsEmpty: '\uc544\uc9c1 \uc5c6\uc74c (+1,000 \ud06c\ub808\ub527)', creditsFail: '\ud655\uc778 \ubd88\uac00',
      noPasses: '\ubcf4\uc720 \uc774\uc6a9\uad8c \uc5c6\uc74c', loading: '\ubd88\ub7ec\uc624\ub294 \uc911...',
      creditsModal: '\ud06c\ub808\ub527 \u00b7 \ucd9c\uc11d\uccb4\ud06c',
      latestOrder: '\ucd5c\uadfc \uacb0\uc81c', home: 'ArcherLab', terms: '\uc720\ub8cc\u00b7\ud658\ubd88', privacy: '\uac1c\uc778\uc815\ubcf4',
      close: '\ub2eb\uae30',
      providers: { google: 'Google', email: '\uc774\uba54\uc77c', kakao: '\uce74\uce74\uc624', naver: '\ub124\uc774\ubc84', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: '\ud328\uc2a4\ud0a4' }
    },
    en: {
      signIn: 'Sign in', signedIn: 'Signed in', checking: 'Checking',
      account: 'Account \u00b7 Passes \u00b7 Passkeys',
      accountBilling: 'Account \u00b7 Plans \u00b7 Credits',
      signOut: 'Sign out everywhere',
      signOutConfirm: 'Tap again to confirm sign-out everywhere',
      edit: 'Edit', save: 'Save', cancel: 'Cancel',
      nameSaved: 'Display name updated.', nameError: 'Enter 1 to 40 characters.',
      nameFailed: 'Could not save. Please try again.',
      creditsLabel: 'Shared credits', passesLabel: 'Service passes', subLabel: 'Monthly plan',
      creditsUnit: 'Credits', creditsEmpty: 'Not created (+1,000 Credits)', creditsFail: 'Unavailable',
      noPasses: 'No active passes', loading: 'Loading...',
      creditsModal: 'Credits & daily check-in',
      latestOrder: 'Latest order', home: 'ArcherLab', terms: 'Paid & refunds', privacy: 'Privacy',
      close: 'Close',
      providers: { google: 'Google', email: 'Email', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    ja: {
      signIn: '\u30ed\u30b0\u30a4\u30f3', signedIn: '\u30ed\u30b0\u30a4\u30f3\u4e2d', checking: '\u78ba\u8a8d\u4e2d',
      account: '\u30a2\u30ab\u30a6\u30f3\u30c8 \u00b7 \u5229\u7528\u6a29 \u00b7 \u30d1\u30b9\u30ad\u30fc',
      accountBilling: '\u30a2\u30ab\u30a6\u30f3\u30c8 \u00b7 \u30d7\u30e9\u30f3 \u00b7 \u30af\u30ec\u30b8\u30c3\u30c8',
      signOut: '\u3059\u3079\u3066\u306e\u30b5\u30fc\u30d3\u30b9\u304b\u3089\u30ed\u30b0\u30a2\u30a6\u30c8',
      signOutConfirm: '\u3082\u3046\u4e00\u5ea6\u62bc\u3059\u3068\u30ed\u30b0\u30a2\u30a6\u30c8\u3057\u307e\u3059',
      edit: '\u5909\u66f4', save: '\u4fdd\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u540d\u524d\u3092\u66f4\u65b0\u3057\u307e\u3057\u305f\u3002', nameError: '1\u301c40\u6587\u5b57\u3067\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002',
      nameFailed: '\u4fdd\u5b58\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u3082\u3046\u4e00\u5ea6\u304a\u8a66\u3057\u304f\u3060\u3055\u3044\u3002',
      creditsLabel: '\u5171\u901a\u30af\u30ec\u30b8\u30c3\u30c8', passesLabel: '\u5229\u7528\u6a29', subLabel: '\u6708\u984d\u30d7\u30e9\u30f3',
      creditsUnit: '\u30af\u30ec\u30b8\u30c3\u30c8', creditsEmpty: '\u672a\u4f5c\u6210 (+1,000 \u30af\u30ec\u30b8\u30c3\u30c8)', creditsFail: '\u78ba\u8a8d\u4e0d\u53ef',
      noPasses: '\u6709\u52b9\u306a\u5229\u7528\u6a29\u306a\u3057', loading: '\u8aad\u307f\u8fbc\u307f\u4e2d...',
      creditsModal: '\u30af\u30ec\u30b8\u30c3\u30c8 \u00b7 \u51fa\u5e2d\u78ba\u8a8d',
      latestOrder: '\u6700\u8fd1\u306e\u6ce8\u6587', home: 'ArcherLab', terms: '\u6709\u6599\u30fb\u8fd4\u91d1', privacy: '\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc',
      close: '\u9589\u3058\u308b',
      providers: { google: 'Google', email: '\u30e1\u30fc\u30eb', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: '\u30d1\u30b9\u30ad\u30fc' }
    },
    es: {
      signIn: 'Iniciar sesi\u00f3n', signedIn: 'Conectado', checking: 'Comprobando',
      account: 'Cuenta \u00b7 Pases \u00b7 Llaves',
      accountBilling: 'Cuenta \u00b7 Planes \u00b7 Cr\u00e9ditos',
      signOut: 'Cerrar sesi\u00f3n en todo',
      signOutConfirm: 'Pulsa otra vez para cerrar sesi\u00f3n en todo',
      edit: 'Editar', save: 'Guardar', cancel: 'Cancelar',
      nameSaved: 'Nombre actualizado.', nameError: 'Usa entre 1 y 40 caracteres.',
      nameFailed: 'No se pudo guardar. Int\u00e9ntalo de nuevo.',
      creditsLabel: 'Cr\u00e9ditos compartidos', passesLabel: 'Pases de servicio', subLabel: 'Plan mensual',
      creditsUnit: 'Cr\u00e9ditos', creditsEmpty: 'Sin crear (+1,000 Cr\u00e9ditos)', creditsFail: 'No disponible',
      noPasses: 'Sin pases activos', loading: 'Cargando...',
      creditsModal: 'Cr\u00e9ditos y asistencia',
      latestOrder: '\u00daltimo pedido', home: 'ArcherLab', terms: 'Pagos', privacy: 'Privacidad',
      close: 'Cerrar',
      providers: { google: 'Google', email: 'Correo', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    fr: {
      signIn: 'Connexion', signedIn: 'Connect\u00e9', checking: 'V\u00e9rification',
      account: 'Compte \u00b7 Pass \u00b7 Cl\u00e9s',
      accountBilling: 'Compte \u00b7 Abonnements \u00b7 Cr\u00e9dits',
      signOut: 'Se d\u00e9connecter partout',
      signOutConfirm: 'Appuyez encore pour tout d\u00e9connecter',
      edit: 'Modifier', save: 'Enregistrer', cancel: 'Annuler',
      nameSaved: 'Nom mis \u00e0 jour.', nameError: 'Entre 1 et 40 caract\u00e8res.',
      nameFailed: '\u00c9chec de l\u2019enregistrement. R\u00e9essayez.',
      creditsLabel: 'Cr\u00e9dits partag\u00e9s', passesLabel: 'Pass de service', subLabel: 'Abonnement',
      creditsUnit: 'Cr\u00e9dits', creditsEmpty: 'Non cr\u00e9\u00e9 (+1,000 Cr\u00e9dits)', creditsFail: 'Indisponible',
      noPasses: 'Aucun pass actif', loading: 'Chargement...',
      creditsModal: 'Cr\u00e9dits et pr\u00e9sence',
      latestOrder: 'Derni\u00e8re commande', home: 'ArcherLab', terms: 'Conditions', privacy: 'Confidentialit\u00e9',
      close: 'Fermer',
      providers: { google: 'Google', email: 'E-mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    de: {
      signIn: 'Anmelden', signedIn: 'Angemeldet', checking: 'Pr\u00fcfe',
      account: 'Konto \u00b7 P\u00e4sse \u00b7 Passkeys',
      accountBilling: 'Konto \u00b7 Abos \u00b7 Credits',
      signOut: '\u00dcberall abmelden',
      signOutConfirm: 'Erneut klicken zum Abmelden',
      edit: 'Bearbeiten', save: 'Speichern', cancel: 'Abbrechen',
      nameSaved: 'Name aktualisiert.', nameError: '1 bis 40 Zeichen eingeben.',
      nameFailed: 'Speichern fehlgeschlagen. Bitte erneut versuchen.',
      creditsLabel: 'Geteilte Credits', passesLabel: 'Service-P\u00e4sse', subLabel: 'Monatsabo',
      creditsUnit: 'Credits', creditsEmpty: 'Nicht erstellt (+1,000 Credits)', creditsFail: 'Nicht verf\u00fcgbar',
      noPasses: 'Keine aktiven P\u00e4sse', loading: 'Laden...',
      creditsModal: 'Credits & Check-in',
      latestOrder: 'Letzte Bestellung', home: 'ArcherLab', terms: 'Zahlung', privacy: 'Datenschutz',
      close: 'Schlie\u00dfen',
      providers: { google: 'Google', email: 'E-Mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    pt: {
      signIn: 'Entrar', signedIn: 'Conectado', checking: 'Verificando',
      account: 'Conta \u00b7 Passes \u00b7 Chaves',
      accountBilling: 'Conta \u00b7 Planos \u00b7 Cr\u00e9ditos',
      signOut: 'Sair de tudo',
      signOutConfirm: 'Toque novamente para sair de tudo',
      edit: 'Editar', save: 'Salvar', cancel: 'Cancelar',
      nameSaved: 'Nome atualizado.', nameError: 'Use de 1 a 40 caracteres.',
      nameFailed: 'N\u00e3o foi poss\u00edvel salvar. Tente novamente.',
      creditsLabel: 'Cr\u00e9ditos compartilhados', passesLabel: 'Passes', subLabel: 'Plano mensal',
      creditsUnit: 'Cr\u00e9ditos', creditsEmpty: 'N\u00e3o criado (+1,000 Cr\u00e9ditos)', creditsFail: 'Indispon\u00edvel',
      noPasses: 'Sem passes ativos', loading: 'Carregando...',
      creditsModal: 'Cr\u00e9ditos e presen\u00e7a',
      latestOrder: '\u00daltimo pedido', home: 'ArcherLab', terms: 'Termos', privacy: 'Privacidade',
      close: 'Fechar',
      providers: { google: 'Google', email: 'E-mail', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    zh: {
      signIn: '\u767b\u5f55', signedIn: '\u5df2\u767b\u5f55', checking: '\u68c0\u67e5\u4e2d',
      account: '\u8d26\u53f7 \u00b7 \u6743\u76ca \u00b7 \u901a\u884c\u5bc6\u94a5',
      accountBilling: '\u8d26\u53f7 \u00b7 \u8ba2\u9605 \u00b7 \u79ef\u5206',
      signOut: '\u9000\u51fa\u6240\u6709\u670d\u52a1',
      signOutConfirm: '\u518d\u6b21\u70b9\u51fb\u5373\u53ef\u9000\u51fa\u6240\u6709\u670d\u52a1',
      edit: '\u4fee\u6539', save: '\u4fdd\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u6635\u79f0\u5df2\u66f4\u65b0\u3002', nameError: '\u8bf7\u8f93\u5165 1~40 \u4e2a\u5b57\u7b26\u3002',
      nameFailed: '\u4fdd\u5b58\u5931\u8d25\uff0c\u8bf7\u91cd\u8bd5\u3002',
      creditsLabel: '\u5171\u4eab\u79ef\u5206', passesLabel: '\u670d\u52a1\u6743\u76ca', subLabel: '\u5305\u6708\u8ba2\u9605',
      creditsUnit: '\u79ef\u5206', creditsEmpty: '\u672a\u521b\u5efa (+1,000 \u79ef\u5206)', creditsFail: '\u6682\u65e0\u6570\u636e',
      noPasses: '\u6682\u65e0\u751f\u6548\u6743\u76ca', loading: '\u52a0\u8f7d\u4e2d...',
      creditsModal: '\u79ef\u5206\u4e0e\u7b7e\u5230',
      latestOrder: '\u6700\u8fd1\u8ba2\u5355', home: 'ArcherLab', terms: '\u4ed8\u8d39\u6761\u6b3e', privacy: '\u9690\u79c1',
      close: '\u5173\u95ed',
      providers: { google: 'Google', email: '\u90ae\u7bb1', kakao: 'Kakao', naver: 'Naver', discord: 'Discord', line: 'LINE', github: 'GitHub', passkey: 'Passkey' }
    },
    'zh-tw': {
      signIn: '\u767b\u5165', signedIn: '\u5df2\u767b\u5165', checking: '\u78ba\u8a8d\u4e2d',
      account: '\u5e33\u865f \u00b7 \u6b0a\u76ca \u00b7 \u901a\u884c\u5bc6\u9470',
      accountBilling: '\u5e33\u865f \u00b7 \u8a02\u95b1 \u00b7 \u9ede\u6578',
      signOut: '\u767b\u51fa\u6240\u6709\u670d\u52d9',
      signOutConfirm: '\u518d\u6b21\u9ede\u64ca\u5373\u53ef\u767b\u51fa\u6240\u6709\u670d\u52d9',
      edit: '\u4fee\u6539', save: '\u5132\u5b58', cancel: '\u53d6\u6d88',
      nameSaved: '\u66b1\u7a31\u5df2\u66f4\u65b0\u3002', nameError: '\u8acb\u8f38\u5165 1~40 \u500b\u5b57\u5143\u3002',
      nameFailed: '\u5132\u5b58\u5931\u6557\uff0c\u8acb\u518d\u8a66\u4e00\u6b21\u3002',
      creditsLabel: '\u5171\u7528\u9ede\u6578', passesLabel: '\u670d\u52d9\u6b0a\u76ca', subLabel: '\u6708\u8cbb\u8a02\u95b1',
      creditsUnit: '\u9ede\u6578', creditsEmpty: '\u5c1a\u672a\u5efa\u7acb (+1,000 \u9ede\u6578)', creditsFail: '\u7121\u6cd5\u67e5\u8a62',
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
  function formatCredits(amount) {
    var lang = detectLang();
    var locale = lang === 'ko' ? 'ko-KR' : 'en-US';
    var formatted = Number(amount || 0).toLocaleString(locale);
    return formatted + ' ' + t('creditsUnit');
  }
  function formatPrice(amount, currency) {
    var cur = String(currency || 'KRW').toUpperCase();
    if (cur === 'USD') return '$' + (Number(amount || 0) / 100).toFixed(2);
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
      if (parsed.protocol === 'https:' && (parsed.hostname === 'archerlab.dev' || parsed.hostname.slice(-14) === '.archerlab.dev')) {
        url += '&return=' + encodeURIComponent(parsed.href);
      }
    } catch (_e) {}
    return url;
  }
  function isFramed() {
    try { return window.top !== window; } catch (_e) { return true; }
  }
  function navigateTop(url) {
    if (isFramed()) {
      var postedToHub = false;
      try {
        if (document.referrer && new URL(document.referrer).origin === 'https://archerlab.dev' && window.top && typeof window.top.postMessage === 'function') {
          window.top.postMessage({ type: 'archerlab:navigate-top', url: url }, 'https://archerlab.dev');
          postedToHub = true;
        }
      } catch (_e0) {}
      try {
        if (window.top && window.top.location) {
          window.top.location.href = url;
          return;
        }
      } catch (_e1) {}
      if (postedToHub) return;
      try {
        var opened = window.open(url, '_blank', 'noopener');
        if (opened) return;
      } catch (_e2) {}
      return;
    }
    location.assign(url);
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
    var docTheme = String(document.documentElement.getAttribute('data-theme') || (document.body && document.body.getAttribute('data-theme')) || '').toLowerCase();
    if (key === 'game') {
      if (docTheme === 'light') return 'game-20q-light';
      if (docTheme === 'excel') return 'game-20q-excel';
      if (docTheme === 'notepad') return 'game-20q-notepad';
      if (docTheme === 'vscode') return 'game-20q-vscode';
      if (docTheme === 'eclipse') return 'game-20q-eclipse';
      if (docTheme === 'dark') return 'game-20q';
      return 'game';
    }
    if (key === 'chat') {
      if (docTheme === 'light') return 'light';
      if (docTheme === 'excel') return 'chat-excel';
      if (docTheme === 'notepad') return 'chat-notepad';
      if (docTheme === 'vscode') return 'chat-vscode';
      if (docTheme === 'terminal') return 'chat-terminal';
      return 'chat';
    }
    if (docTheme === 'light' || docTheme === 'excel' || docTheme === 'notepad') return 'light';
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

  function fetchCsrf(central) {
    return api(central ? account : sessionApi, central ? '/api/status' : '/_account/session', {}).then(function (state) {
      var csrf = String((state && state.csrf) || '');
      if (central) centralCsrf = csrf;
      else localCsrf = csrf;
      return csrf;
    });
  }
  // The csrf follows the browser-proof cookie, which expires while a tab stays idle.
  // One retry with a fresh csrf; any other failure goes to the caller.
  function withCsrf(central, send) {
    function run(csrf) {
      if (!csrf) throw new Error('session_unavailable');
      return send(csrf);
    }
    var cached = central ? centralCsrf : localCsrf;
    return (cached ? Promise.resolve(cached) : fetchCsrf(central)).then(run).catch(function (err) {
      if (!err || err.status !== 403 || err.message !== 'csrf_denied') throw err;
      return fetchCsrf(central).then(run);
    });
  }

  var badgeHost = null;
  var badgeRoot = null;
  var portalHost = null;
  var portalRoot = null;
  var triggerEl = null;
  var backdropEl = null;
  var menuEl = null;
  var themeObserver = null;
  var slotObserver = null;
  var slotRaf = 0;
  var renderedLook = '';

  var THEME_VARS = [
    ':host{',
    '--al-bg:rgba(13,17,24,0.9);--al-bg-hover:rgba(24,29,40,0.96);--al-border:rgba(208,160,91,0.42);--al-border-hover:rgba(208,160,91,0.82);',
    '--al-text:#f3f0e8;--al-muted:#a9a59c;--al-accent:#d0a05b;--al-avatar-bg:rgba(208,160,91,0.18);--al-avatar-text:#f1d79e;',
    '--al-menu-bg:rgba(16,20,29,0.98);--al-card-bg:rgba(255,255,255,0.04);--al-line:rgba(255,255,255,0.1);--al-dot:#34d399;--al-radius:999px;--al-menu-radius:16px;',
    '--al-input-bg:rgba(8,10,15,0.9);--al-btn-fg:#16120b;--al-danger:#fca5a5;--al-danger-bg:rgba(239,68,68,0.14);--al-shadow:0 4px 16px rgba(0,0,0,0.22);}',
    ':host([data-account-theme="harem"]){--al-bg:rgba(34,16,23,0.92);--al-bg-hover:rgba(50,18,30,0.96);--al-border:#705443;--al-border-hover:#bc8d59;--al-text:#eed8bb;--al-accent:#e6be60;--al-avatar-bg:rgba(188,141,89,0.24);--al-avatar-text:#fff1d6;--al-menu-bg:rgba(24,11,18,0.98);--al-radius:9px}',
    ':host([data-account-theme="harem-light"]){--al-bg:rgba(255,255,255,0.95);--al-bg-hover:#f5effa;--al-border:#d7c6e4;--al-border-hover:#724394;--al-text:#29232f;--al-muted:#675e70;--al-accent:#724394;--al-avatar-bg:#efe4f7;--al-avatar-text:#552f72;--al-menu-bg:#ffffff;--al-card-bg:#fbf8fc;--al-line:#e7ddec;--al-input-bg:#fbf8fc;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:10px;--al-shadow:0 2px 8px rgba(114,67,148,0.12)}',
    ':host([data-account-theme="cupid"]){--al-bg:rgba(46,24,38,0.82);--al-bg-hover:rgba(68,34,54,0.94);--al-border:rgba(245,196,210,0.46);--al-border-hover:rgba(255,223,235,0.84);--al-text:#fff7f5;--al-accent:#f0b6c8;--al-avatar-bg:rgba(240,182,200,0.24);--al-avatar-text:#fff5f7;--al-menu-bg:rgba(28,14,24,0.98);--al-btn-fg:#260c18;--al-radius:999px}',
    ':host([data-account-theme="chatbot"]){--al-bg:rgba(255,252,248,0.95);--al-bg-hover:#efe8dd;--al-border:rgba(139,115,85,0.3);--al-border-hover:#8B7355;--al-text:#3A3530;--al-muted:#8C8078;--al-accent:#8B7355;--al-avatar-bg:#ebe1d3;--al-avatar-text:#6B5B45;--al-dot:#2e7d5b;--al-menu-bg:#fffcf8;--al-card-bg:#f5f0e8;--al-line:rgba(139,115,85,0.16);--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:999px;--al-shadow:0 2px 8px rgba(139,115,85,0.1)}',
    ':host([data-account-theme="walkwithme"]){--al-bg:rgba(238,245,243,0.96);--al-bg-hover:#e1eeea;--al-border:#bfd6cf;--al-border-hover:#3d7a6d;--al-text:#1f4038;--al-muted:#52736b;--al-accent:#3d7a6d;--al-avatar-bg:#d4eae3;--al-avatar-text:#1b4a40;--al-dot:#238c67;--al-menu-bg:#ffffff;--al-card-bg:#f3f8f6;--al-line:rgba(31,64,56,0.12);--al-input-bg:#f6faf8;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:10px;--al-shadow:0 1px 4px rgba(24,52,45,0.08)}',
    ':host([data-account-theme="golf"]){--al-bg:rgba(255,255,255,0.95);--al-bg-hover:#f4f1e8;--al-border:#c2b69b;--al-border-hover:#0e2b1e;--al-text:#0e2b1e;--al-muted:#47574e;--al-accent:#0e2b1e;--al-avatar-bg:rgba(184,147,66,0.22);--al-avatar-text:#0e2b1e;--al-dot:#1f7a4d;--al-menu-bg:#ffffff;--al-card-bg:#faf8f3;--al-line:#e2dcce;--al-input-bg:#faf8f3;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:999px;--al-shadow:0 2px 8px rgba(14,43,30,0.08)}',
    ':host([data-account-theme="itstory"]){--al-bg:rgba(222,204,170,0.52);--al-bg-hover:rgba(139,69,19,0.16);--al-border:rgba(120,90,50,0.42);--al-border-hover:#8b4513;--al-text:#2a1f0e;--al-muted:#6d583e;--al-accent:#8b4513;--al-avatar-bg:rgba(139,69,19,0.14);--al-avatar-text:#5c2e0c;--al-menu-bg:#f8f1e2;--al-card-bg:#efe4cc;--al-line:rgba(42,31,14,0.14);--al-input-bg:#fffaf0;--al-btn-fg:#fffaf0;--al-dot:#2f7d44;--al-danger:#991b1b;--al-danger-bg:rgba(153,27,27,0.08);--al-radius:4px;--al-shadow:none}',
    ':host([data-account-theme="itstory-dark"]){--al-bg:rgba(18,21,19,0.94);--al-bg-hover:rgba(25,29,26,0.98);--al-border:rgba(225,235,218,0.16);--al-border-hover:rgba(181,239,87,0.68);--al-text:#f3f5ee;--al-muted:#8e958c;--al-accent:#b5ef57;--al-avatar-bg:rgba(181,239,87,0.16);--al-avatar-text:#dcff9e;--al-menu-bg:#121513;--al-card-bg:#191d1a;--al-line:rgba(225,235,218,0.11);--al-btn-fg:#0b0d0c;--al-radius:999px}',
    ':host([data-account-theme="news"]){--al-bg:rgba(19,21,26,0.92);--al-bg-hover:rgba(28,31,38,0.98);--al-border:rgba(255,255,255,0.14);--al-border-hover:rgba(255,107,43,0.75);--al-text:#f1f3f5;--al-muted:#9aa1ae;--al-accent:#ff6b2b;--al-avatar-bg:rgba(255,107,43,0.18);--al-avatar-text:#ff9c70;--al-menu-bg:#121418;--al-card-bg:rgba(255,255,255,0.04);--al-radius:8px;--al-btn-fg:#ffffff}',
    ':host([data-account-theme="webtoon"]){--al-bg:rgba(12,12,12,0.94);--al-bg-hover:rgba(26,26,26,0.98);--al-border:rgba(232,230,225,0.28);--al-border-hover:rgba(232,230,225,0.68);--al-text:#e8e6e1;--al-accent:#e8e6e1;--al-avatar-bg:rgba(232,230,225,0.12);--al-avatar-text:#e8e6e1;--al-menu-bg:rgba(14,14,14,0.98);--al-radius:6px;--al-menu-radius:12px;--al-btn-fg:#090909}',
    ':host([data-account-theme="game"]){--al-bg:rgba(25,19,14,0.9);--al-bg-hover:rgba(42,31,21,0.96);--al-border:rgba(212,166,87,0.34);--al-border-hover:rgba(226,189,118,0.72);--al-text:#f3ead8;--al-muted:#9e9079;--al-accent:#d4a657;--al-avatar-bg:rgba(212,166,87,0.2);--al-avatar-text:#f1d79c;--al-menu-bg:rgba(24,19,14,0.98);--al-card-bg:rgba(255,248,230,0.04);--al-btn-fg:#16100a;--al-radius:999px}',
    ':host([data-account-theme="game-cat-tower"]){--al-bg:#fff8eb;--al-bg-hover:#ffefd6;--al-border:#be9d77;--al-border-hover:#9e7348;--al-text:#513b32;--al-muted:#7d6253;--al-accent:#d96b52;--al-avatar-bg:rgba(190,157,119,0.26);--al-avatar-text:#513b32;--al-dot:#3b9c5c;--al-menu-bg:#fff9ee;--al-card-bg:#f7ebd6;--al-line:rgba(125,98,83,0.2);--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:12px;--al-shadow:0 3px 0 #b697772b}',
    ':host([data-account-theme="game-water-sort"]){--al-bg:rgba(255,255,255,0.95);--al-bg-hover:#f5f0ff;--al-border:#d5c8f0;--al-border-hover:#9f86dc;--al-text:#4c3b6b;--al-muted:#796b96;--al-accent:#7c5fd4;--al-avatar-bg:#ebe2fc;--al-avatar-text:#4c3b6b;--al-dot:#22a06b;--al-menu-bg:#ffffff;--al-card-bg:#f7f4fc;--al-line:rgba(124,95,212,0.16);--al-input-bg:#f9f7fe;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:999px;--al-shadow:0 3px 0 #d9cdf0}',
    ':host([data-account-theme="game-jelly-pang"]){--al-bg:rgba(255,253,250,0.96);--al-bg-hover:#fff2f6;--al-border:#e8cfd8;--al-border-hover:#d68ea8;--al-text:#5a4254;--al-muted:#8a6e82;--al-accent:#d46a8c;--al-avatar-bg:#fae3ec;--al-avatar-text:#5a4254;--al-dot:#22a06b;--al-menu-bg:#fffdfa;--al-card-bg:#fdf4f7;--al-line:rgba(212,106,140,0.16);--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:999px;--al-shadow:0 3px 0 #e6ccd6}',
    ':host([data-account-theme="game-zombie"]){--al-bg:rgba(24,29,34,0.92);--al-bg-hover:rgba(36,44,52,0.96);--al-border:rgba(196,152,82,0.52);--al-border-hover:rgba(232,188,108,0.88);--al-text:#f4ece0;--al-accent:#d9a04b;--al-avatar-bg:rgba(196,152,82,0.24);--al-avatar-text:#f4ece0;--al-menu-bg:rgba(18,22,26,0.98);--al-radius:4px;--al-btn-fg:#14181c}',
    ':host([data-account-theme="game-20q"]){--al-bg:rgba(14,34,34,0.92);--al-bg-hover:rgba(20,48,48,0.96);--al-border:rgba(214,179,108,0.55);--al-border-hover:rgba(240,206,136,0.88);--al-text:#f3e8d2;--al-accent:#d6b36c;--al-avatar-bg:rgba(214,179,108,0.22);--al-avatar-text:#fff3d6;--al-menu-bg:rgba(11,26,26,0.98);--al-radius:6px;--al-btn-fg:#122424}',
    ':host([data-account-theme="game-20q-light"]),:host([data-account-theme="game-20q-excel"]),:host([data-account-theme="game-20q-notepad"]){--al-bg:rgba(255,253,248,0.96);--al-bg-hover:#f5efe0;--al-border:rgba(160,132,88,0.42);--al-border-hover:#8f6c36;--al-text:#3c2f1d;--al-muted:#73624a;--al-accent:#8f6c36;--al-avatar-bg:#efe4cf;--al-avatar-text:#3c2f1d;--al-dot:#1f8a4c;--al-menu-bg:#ffffff;--al-card-bg:#faf6ec;--al-line:rgba(60,47,29,0.12);--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:6px;--al-shadow:0 2px 6px rgba(60,47,29,0.12)}',
    ':host([data-account-theme="game-20q-vscode"]){--al-bg:#252526;--al-bg-hover:#2d2d30;--al-border:#3c3c3c;--al-border-hover:#007acc;--al-text:#cccccc;--al-muted:#9d9d9d;--al-accent:#3794ff;--al-avatar-bg:rgba(0,122,204,0.24);--al-avatar-text:#ffffff;--al-menu-bg:#1e1e1e;--al-card-bg:#252526;--al-line:#3c3c3c;--al-input-bg:#1e1e1e;--al-btn-fg:#ffffff;--al-radius:4px;--al-shadow:none}',
    ':host([data-account-theme="game-20q-eclipse"]){--al-bg:#2f3136;--al-bg-hover:#383a40;--al-border:#4b4e54;--al-border-hover:#5c8ed6;--al-text:#d8dce0;--al-muted:#9aa0a6;--al-accent:#6da3f0;--al-avatar-bg:rgba(109,163,240,0.22);--al-avatar-text:#ffffff;--al-menu-bg:#24262a;--al-card-bg:#2d3035;--al-line:#44474d;--al-btn-fg:#14171c;--al-radius:4px;--al-shadow:none}',
    ':host([data-account-theme="game-solo"]){--al-bg:linear-gradient(180deg,rgba(28,20,48,0.9),rgba(10,7,20,0.95));--al-bg-hover:linear-gradient(180deg,rgba(46,30,82,0.95),rgba(18,12,34,0.98));--al-border:rgba(232,194,102,0.45);--al-border-hover:rgba(232,194,102,0.85);--al-text:#efe4ff;--al-accent:#e8c266;--al-avatar-bg:rgba(138,92,255,0.26);--al-avatar-text:#fff6dc;--al-menu-bg:rgba(14,10,26,0.98);--al-radius:6px;--al-btn-fg:#161024}',
    ':host([data-account-theme="game-jewelria"]){--al-bg:linear-gradient(180deg,rgba(16,56,66,0.94),rgba(5,20,28,0.96));--al-bg-hover:linear-gradient(180deg,rgba(22,74,86,0.96),rgba(8,28,38,0.98));--al-border:rgba(246,205,105,0.42);--al-border-hover:rgba(246,205,105,0.86);--al-text:#fff2c9;--al-accent:#f6cd69;--al-avatar-bg:rgba(246,205,105,0.2);--al-avatar-text:#fff2c9;--al-menu-bg:rgba(7,24,30,0.98);--al-radius:12px;--al-btn-fg:#07181e}',
    ':host([data-account-theme="game-parking"]){--al-bg:rgba(12,16,21,0.9);--al-bg-hover:rgba(22,28,36,0.96);--al-border:rgba(237,198,92,0.52);--al-border-hover:rgba(237,198,92,0.9);--al-text:#f3efe0;--al-accent:#edc65c;--al-avatar-bg:rgba(237,198,92,0.2);--al-avatar-text:#fff3cc;--al-menu-bg:rgba(12,16,21,0.98);--al-radius:6px;--al-btn-fg:#12161c}',
    ':host([data-account-theme="game-lumen"]){--al-bg:rgba(8,20,34,0.92);--al-bg-hover:rgba(14,34,54,0.96);--al-border:rgba(141,233,233,0.45);--al-border-hover:rgba(186,255,239,0.88);--al-text:#d5fff5;--al-accent:#8de9e9;--al-avatar-bg:rgba(141,233,233,0.18);--al-avatar-text:#d5fff5;--al-menu-bg:rgba(7,17,30,0.98);--al-radius:4px;--al-btn-fg:#082227}',
    ':host([data-account-theme="game-blockpang"]){--al-bg:rgba(13,24,46,0.92);--al-bg-hover:rgba(20,38,72,0.96);--al-border:rgba(34,211,238,0.52);--al-border-hover:rgba(103,232,249,0.9);--al-text:#e0f7ff;--al-accent:#22d3ee;--al-avatar-bg:rgba(34,211,238,0.2);--al-avatar-text:#cffafe;--al-menu-bg:rgba(10,19,38,0.98);--al-radius:10px;--al-btn-fg:#081b2e}',
    ':host([data-account-theme="game-slime"]){--al-bg:rgba(15,23,42,0.92);--al-bg-hover:rgba(30,41,59,0.96);--al-border:rgba(148,163,184,0.34);--al-border-hover:rgba(125,211,252,0.72);--al-text:#e2e8f0;--al-accent:#7dd3fc;--al-avatar-bg:rgba(125,211,252,0.2);--al-avatar-text:#e0f2fe;--al-menu-bg:rgba(15,23,42,0.98);--al-radius:10px;--al-btn-fg:#0f172a}',
    ':host([data-account-theme="karma"]){--al-bg:rgba(21,19,26,0.92);--al-bg-hover:rgba(36,32,44,0.98);--al-border:rgba(223,190,122,0.38);--al-border-hover:rgba(236,208,148,0.82);--al-text:#f4ede1;--al-muted:#b8ae9e;--al-accent:#dfbe7a;--al-avatar-bg:rgba(223,190,122,0.2);--al-avatar-text:#ecd094;--al-menu-bg:rgba(21,19,26,0.98);--al-card-bg:#1c1922;--al-line:rgba(223,190,122,0.16);--al-btn-fg:#110d08;--al-radius:999px}',
    ':host([data-account-theme="nevergrad"]){--al-bg:rgba(41,35,47,0.78);--al-bg-hover:rgba(62,48,64,0.9);--al-border:rgba(230,207,184,0.44);--al-border-hover:rgba(247,222,190,0.82);--al-text:#fff4e9;--al-accent:#e6cfb8;--al-avatar-bg:rgba(230,207,184,0.2);--al-avatar-text:#fff4e9;--al-menu-bg:rgba(22,18,26,0.98);--al-btn-fg:#1a141d;--al-radius:3px}',
    ':host([data-account-theme="chat"]){--al-bg:rgba(26,29,33,0.92);--al-bg-hover:rgba(39,41,45,0.98);--al-border:rgba(91,95,199,0.48);--al-border-hover:rgba(91,95,199,0.88);--al-accent:#7f84f2;--al-avatar-bg:rgba(91,95,199,0.22);--al-avatar-text:#d3d5ff;--al-menu-bg:rgba(24,27,31,0.98);--al-btn-fg:#ffffff;--al-radius:8px}',
    ':host([data-account-theme="chat-vscode"]){--al-bg:#252526;--al-bg-hover:#2d2d30;--al-border:#3c3c3c;--al-border-hover:#007acc;--al-text:#cccccc;--al-muted:#9d9d9d;--al-accent:#3794ff;--al-avatar-bg:rgba(0,122,204,0.25);--al-avatar-text:#ffffff;--al-menu-bg:#1e1e1e;--al-card-bg:#252526;--al-line:#3c3c3c;--al-input-bg:#1e1e1e;--al-btn-fg:#ffffff;--al-radius:4px;--al-shadow:none}',
    ':host([data-account-theme="chat-terminal"]){--al-bg:#0a0a0a;--al-bg-hover:#141a14;--al-border:#2c6638;--al-border-hover:#33ff66;--al-text:#8df5a5;--al-muted:#58a86a;--al-accent:#33ff66;--al-avatar-bg:rgba(51,255,102,0.16);--al-avatar-text:#8df5a5;--al-dot:#33ff66;--al-menu-bg:#0a0c0a;--al-card-bg:#101610;--al-line:rgba(51,255,102,0.22);--al-input-bg:#050705;--al-btn-fg:#051408;--al-radius:3px;--al-shadow:none}',
    ':host([data-account-theme="chat-excel"]){--al-bg:rgba(255,255,255,0.96);--al-bg-hover:#ebf5ef;--al-border:rgba(33,115,70,0.32);--al-border-hover:#217346;--al-text:#1f1f1f;--al-muted:#616161;--al-accent:#217346;--al-avatar-bg:#dff0e6;--al-avatar-text:#185c37;--al-dot:#217346;--al-menu-bg:#ffffff;--al-card-bg:#f3f7f4;--al-line:rgba(33,115,70,0.14);--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:6px;--al-shadow:0 1px 3px rgba(0,0,0,0.08)}',
    ':host([data-account-theme="chat-notepad"]){--al-bg:rgba(255,255,255,0.96);--al-bg-hover:#f2f2f2;--al-border:#cccccc;--al-border-hover:#666666;--al-text:#222222;--al-muted:#666666;--al-accent:#444444;--al-avatar-bg:#ececec;--al-avatar-text:#222222;--al-dot:#16a34a;--al-menu-bg:#ffffff;--al-card-bg:#f7f7f7;--al-line:#e0e0e0;--al-input-bg:#ffffff;--al-btn-fg:#ffffff;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:4px;--al-shadow:none}',
    ':host([data-account-theme="light"]){--al-bg:rgba(255,255,255,0.94);--al-bg-hover:#f0f2f5;--al-border:rgba(29,29,31,0.18);--al-border-hover:#5b5fc7;--al-text:#1d1d1f;--al-muted:#5f646d;--al-accent:#5b5fc7;--al-avatar-bg:#eeeeff;--al-avatar-text:#3f43a8;--al-menu-bg:#ffffff;--al-card-bg:#f6f7f9;--al-line:rgba(29,29,31,0.1);--al-input-bg:#f4f5f7;--al-btn-fg:#ffffff;--al-dot:#16a34a;--al-danger:#b91c1c;--al-danger-bg:rgba(185,28,28,0.08);--al-radius:8px;--al-shadow:0 1px 4px rgba(0,0,0,0.08)}'
  ].join('');

  var BADGE_CSS = [
    THEME_VARS,
    ':host{display:inline-flex;align-items:center;position:relative;z-index:10050;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Pretendard,sans-serif;line-height:1.35;box-sizing:border-box}',
    ':host([data-mode="floating"]){position:fixed}',
    ':host([data-position="top-left"]){top:12px;left:12px;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="top-right"]){top:12px;right:12px;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right))}',
    ':host([data-position="bottom-left"]){bottom:12px;left:12px;bottom:max(12px,env(safe-area-inset-bottom));left:max(12px,env(safe-area-inset-left))}',
    ':host([data-position="bottom-right"]){bottom:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right))}',
    '*{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    '.trigger{display:inline-flex;align-items:center;justify-content:center;gap:var(--al-gap,6px);min-width:var(--al-min-width,36px);min-height:var(--al-min-height,36px);max-width:var(--al-max-width,195px);padding:var(--al-padding,4px 11px 4px 8px);border:1px solid var(--al-border);border-radius:var(--al-radius);background:var(--al-bg);color:var(--al-text);font:600 var(--al-font-size,12px)/1.2 inherit;text-decoration:none;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:var(--al-shadow);white-space:nowrap;transition:opacity 140ms ease,border-color 140ms ease,background 140ms ease,filter 140ms ease}',
    ':host([data-mode="inline"]) .trigger{box-shadow:var(--al-shadow,0 2px 8px rgba(0,0,0,0.14))}',
    '.trigger[data-checking="1"]{opacity:0.65}',
    '.trigger[data-pending="1"] .dot{background:var(--al-muted);box-shadow:none}',
    '.trigger:hover{border-color:var(--al-border-hover);background:var(--al-bg-hover)}',
    '.trigger:focus-visible{outline:2px solid var(--al-accent);outline-offset:2px}',
    '.icon{width:15px;height:15px;flex:none;opacity:0.9}',
    '.avatar{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--al-avatar-bg);border:1px solid var(--al-border);color:var(--al-avatar-text);font-size:11px;font-weight:700;flex:none;line-height:1}',
    '.dot{width:7px;height:7px;border-radius:50%;background:var(--al-dot);box-shadow:0 0 6px var(--al-dot);flex:none}',
    '.name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:var(--al-name-max,116px)}',
    '@media (min-width:640px) and (max-width:1023px){.trigger{min-height:38px}.name{max-width:var(--al-name-max,98px)}}',
    '@media (max-width:639px){.trigger{min-height:34px;max-width:150px;padding:3px 9px 3px 7px;gap:5px;font-size:11.5px}.avatar{width:20px;height:20px;font-size:10.5px}.dot{width:6px;height:6px}.name{max-width:78px}}',
    '@media (max-width:520px){:host(:not([data-account-show-name="always"])) .trigger[data-member="1"],:host(:not([data-account-show-name="always"])) .trigger[data-pending="1"]{position:relative;width:var(--al-compact-size,36px);height:var(--al-compact-size,36px);min-width:var(--al-compact-size,36px);min-height:var(--al-compact-size,36px);padding:0;border-radius:50%;overflow:visible}:host(:not([data-account-show-name="always"])) .trigger[data-member="1"] .avatar,:host(:not([data-account-show-name="always"])) .trigger[data-pending="1"] .avatar{width:calc(var(--al-compact-size,36px) - 8px);height:calc(var(--al-compact-size,36px) - 8px);border:0;font-size:12px}:host(:not([data-account-show-name="always"])) .trigger[data-member="1"] .dot,:host(:not([data-account-show-name="always"])) .trigger[data-pending="1"] .dot{position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border:2px solid var(--al-menu-bg);box-shadow:0 0 0 1px var(--al-border)}:host(:not([data-account-show-name="always"])) .trigger[data-member="1"] .name,:host(:not([data-account-show-name="always"])) .trigger[data-pending="1"] .name{display:none}.trigger:not([data-member="1"]):not([data-pending="1"]){min-height:34px;padding:3px 9px 3px 7px;gap:4px;font-size:11px}}',
    ':host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-member="1"],:host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-pending="1"]{position:relative;width:var(--al-compact-size,36px);height:var(--al-compact-size,36px);min-width:var(--al-compact-size,36px);min-height:var(--al-compact-size,36px);padding:0;border-radius:50%;overflow:visible}',
    ':host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-member="1"] .avatar,:host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-pending="1"] .avatar{width:calc(var(--al-compact-size,36px) - 8px);height:calc(var(--al-compact-size,36px) - 8px);border:0;font-size:12px}',
    ':host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-member="1"] .dot,:host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-pending="1"] .dot{position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border:2px solid var(--al-menu-bg);box-shadow:0 0 0 1px var(--al-border)}',
    ':host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-member="1"] .name,:host([data-account-density="compact"]:not([data-account-show-name="always"])) .trigger[data-pending="1"] .name{display:none}',
    ':host([data-account-density="compact"]) .trigger:not([data-member="1"]):not([data-pending="1"]){min-height:34px;padding:3px 9px 3px 7px;gap:4px;font-size:11px}',
    ':host([data-account-density="icon"]) .trigger{width:34px;height:34px;min-width:34px;min-height:34px;padding:0}',
    ':host([data-account-density="icon"]) .name{display:none}',
    '@media (max-width:380px){.trigger{max-width:130px;padding:3px 8px 3px 6px}.name{max-width:64px}}',
    '@media (max-height:479px){.trigger{min-height:32px;font-size:11.5px}.name{max-width:92px}}'
  ].join('');

  var PORTAL_CSS = [
    THEME_VARS,
    ':host{position:fixed;inset:0;z-index:2147483000;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Pretendard,sans-serif;line-height:1.35;box-sizing:border-box}',
    '*{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    '.backdrop{position:fixed;inset:0;z-index:1;background:transparent;pointer-events:auto}',
    '.menu{position:fixed;z-index:2;pointer-events:auto;width:316px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow-y:auto;padding:14px;border-radius:var(--al-menu-radius);border:1px solid var(--al-border);background:var(--al-menu-bg);color:var(--al-text);box-shadow:0 18px 48px rgba(0,0,0,0.52);font-size:12px}',
    '.menu a:focus-visible,.menu button:focus-visible,.menu input:focus-visible{outline:2px solid var(--al-accent);outline-offset:2px}',
    '.dot{width:7px;height:7px;border-radius:50%;background:var(--al-dot);box-shadow:0 0 6px var(--al-dot);flex:none}',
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
    '@media (max-width:639px),(max-height:479px){',
    '.backdrop{background:rgba(0,0,0,0.52);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
    '.menu{left:0!important;right:0!important;bottom:0!important;top:auto!important;width:100%!important;max-width:540px!important;margin:0 auto;border-radius:18px 18px 0 0;border-bottom:0;max-height:calc(100dvh - 16px);padding:10px 16px max(16px,env(safe-area-inset-bottom))}',
    '.sheet-grab{display:block}',
    '}',
    '@media (max-height:479px){.menu{padding:8px 14px max(10px,env(safe-area-inset-bottom));gap:4px;overflow-y:auto}.profile-card,.summary-card{padding:8px;margin-bottom:6px}.menu-btn,.menu-link{min-height:44px;padding:6px 10px}.menu-footer a{min-height:44px}}'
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
      var renamed = false;
      if (data && data.user) {
        if (data.user.email) userEmail = String(data.user.email);
        if (Array.isArray(data.user.providers)) userProviders = data.user.providers.slice();
        if (data.user.name && data.user.name !== user.name) {
          user = Object.freeze({ id: user.id, name: String(data.user.name) });
          writeHint(user);
          renamed = true;
        }
      }
      if (renamed) renderBadge();
      else refreshMenu();
    }).catch(function () {
      billingState = { credits: { available: false }, entitlements: [], orders: [] };
      refreshMenu();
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
    withCsrf(true, function (csrf) {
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
    }).catch(function (err) {
      nameFeedback = t(err && err.status === 400 ? 'nameError' : 'nameFailed');
      nameFeedbackError = true;
      renderMenu();
    }).then(function () {
      savingName = false;
    });
  }

  function isTypingName() {
    if (!editingName || !menuEl || !portalRoot) return false;
    var active = 'activeElement' in portalRoot ? portalRoot.activeElement : document.activeElement;
    return Boolean(active && active === menuEl.querySelector('.name-input'));
  }

  // Background updates wait while the name is being typed; saving or cancelling renders them.
  function refreshMenu() {
    if (!menuOpen || isTypingName()) return;
    var active = portalRoot && 'activeElement' in portalRoot ? portalRoot.activeElement : null;
    var focusKey = active && menuEl.contains(active) ? menuItemKey(active) : '';
    renderMenu();
    if (!focusKey) return;
    // Rebuilding drops focus; put it back on the same item for keyboard users.
    var items = menuEl.querySelectorAll('button, a');
    for (var i = 0; i < items.length; i++) {
      if (menuItemKey(items[i]) === focusKey) {
        items[i].focus({ preventScroll: true });
        return;
      }
    }
  }

  function menuItemKey(el) {
    return el.getAttribute('data-action') || el.getAttribute('href') || '';
  }

  function renderMenu() {
    if (!menuEl || !user) return;
    var typedInput = editingName ? menuEl.querySelector('.name-input') : null;
    var typedName = typedInput ? typedInput.value : null;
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
      inp.value = typedName === null ? (user.name || '') : typedName;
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
        credValText = billingState.credits.exists ? formatCredits(billingState.credits.balance) : t('creditsEmpty');
      } else {
        credValText = t('creditsFail');
      }
    }
    credRow.appendChild(createEl('strong', 'summary-value', credValText));
    summaryCard.appendChild(credRow);

    if (billingState && Array.isArray(billingState.subscriptions)) {
      var activeSub = null;
      for (var si = 0; si < billingState.subscriptions.length; si++) {
        if (billingState.subscriptions[si].status === 'active' || billingState.subscriptions[si].status === 'past_due') {
          activeSub = billingState.subscriptions[si];
          break;
        }
      }
      if (activeSub) {
        var subRow = createEl('div', 'summary-row');
        subRow.appendChild(createEl('span', 'summary-label', t('subLabel')));
        subRow.appendChild(createEl('span', 'summary-value', accountLang() === 'ko' ? activeSub.titleKo : activeSub.titleEn));
        summaryCard.appendChild(subRow);
      }
    }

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
      var statusLabel = accountLang() === 'ko'
        ? ({ fulfilled: '\uc9c0\uae09 \uc644\ub8cc', paid: '\uacb0\uc81c \uc644\ub8cc', refunded: '\ud658\ubd88\ub428', created: '\uacb0\uc81c \ub300\uae30', cancelled: '\ucde8\uc18c\ub428', failed: '\uc2e4\ud328' }[ord.status] || ord.status)
        : ord.status;
      ordRow.appendChild(createEl('span', '', formatPrice(ord.amount, ord.currency) + ' \u00b7 ' + statusLabel));
      summaryCard.appendChild(ordRow);
    }
    menuEl.appendChild(summaryCard);

    var actions = createEl('div', 'menu-actions');
    if ((key === 'harem' || key === 'cupid' || key === 'chatbot' || key === 'karma' || key === 'golf') && hasCreditsModal()) {
      var credBtn = createEl('button', 'menu-btn menu-btn--credits', t('creditsModal'));
      credBtn.type = 'button';
      credBtn.setAttribute('data-action', 'credits');
      credBtn.addEventListener('click', openCreditsModal);
      actions.appendChild(credBtn);
    }
    var billingOpen = Boolean(billingState && (billingState.checkoutAvailable || billingState.billingKeyAvailable || billingState.isTestUser));
    var accountLink = createEl('a', 'menu-link', t(billingOpen ? 'accountBilling' : 'account'));
    accountLink.href = buildAccountUrl('/account') + (billingOpen ? '#billing-card' : '');
    accountLink.target = '_top';
    accountLink.setAttribute('data-action', 'manage');
    accountLink.addEventListener('click', function (ev) {
      if (!isFramed() || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
      ev.preventDefault();
      navigateTop(accountLink.href);
    });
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
          refreshMenu();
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
    homeA.target = '_top';
    var termsA = createEl('a', '', t('terms'));
    termsA.href = 'https://archerlab.dev/terms#paid-services';
    termsA.target = '_top';
    var privA = createEl('a', '', t('privacy'));
    privA.href = 'https://archerlab.dev/privacy';
    privA.target = '_top';
    footer.appendChild(homeA);
    footer.appendChild(termsA);
    footer.appendChild(privA);
    menuEl.appendChild(footer);

    menuEl.hidden = !menuOpen;
    if (backdropEl) backdropEl.hidden = !menuOpen;
    if (menuOpen) positionMenu();
  }

  // Everything outside the session state that changes how the badge looks.
  function currentLook() {
    return ['data-mode', 'data-position', 'data-account-density', 'data-account-show-name'].map(function (name) {
      return badgeHost.getAttribute(name) || '';
    }).concat(resolveEffectiveTheme(), detectLang()).join('|');
  }

  function renderBadge() {
    if (!badgeRoot || !triggerEl || !menuEl) return;
    var activeTheme = resolveEffectiveTheme();
    renderedLook = currentLook();
    badgeHost.setAttribute('data-account-theme', activeTheme);
    if (portalHost) portalHost.setAttribute('data-account-theme', activeTheme);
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
      var avEl = createEl('span', 'avatar', initials(user.name));
      avEl.setAttribute('part', 'avatar');
      var dotEl = createEl('span', 'dot');
      dotEl.setAttribute('part', 'dot');
      var nameEl = createEl('span', 'name', user.name || 'ArcherLab');
      nameEl.setAttribute('part', 'name');
      triggerEl.appendChild(avEl);
      triggerEl.appendChild(dotEl);
      triggerEl.appendChild(nameEl);
      if (menuOpen) {
        refreshMenu();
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
        var hAv = createEl('span', 'avatar', initials(hint.name));
        hAv.setAttribute('part', 'avatar');
        var hDot = createEl('span', 'dot');
        hDot.setAttribute('part', 'dot');
        var hName = createEl('span', 'name', hint.name);
        hName.setAttribute('part', 'name');
        triggerEl.appendChild(hAv);
        triggerEl.appendChild(hDot);
        triggerEl.appendChild(hName);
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
      svg.setAttribute('part', 'icon');
      var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', '12'); c.setAttribute('cy', '8'); c.setAttribute('r', '3.5');
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M5 20v-1.5a7 7 0 0 1 14 0V20');
      svg.appendChild(c); svg.appendChild(p);
      var signName = createEl('span', 'name', t('signIn'));
      signName.setAttribute('part', 'name');
      triggerEl.appendChild(svg);
      triggerEl.appendChild(signName);
    }
  }

  function isSlotVisible(el) {
    if (!el || !el.isConnected) return false;
    var node;
    for (node = el; node && node.nodeType === 1; node = node.parentElement) {
      if (node.hidden || (typeof node.hasAttribute === 'function' && node.hasAttribute('inert'))) return false;
      if (typeof node.getAttribute === 'function' && node.getAttribute('aria-hidden') === 'true') return false;
      var ncs = getComputedStyle(node);
      if (ncs.display === 'none' || ncs.visibility === 'hidden') return false;
      var op = parseFloat(ncs.opacity);
      if (!isNaN(op) && op < 0.05) return false;
    }
    var cs = getComputedStyle(el);
    return el.offsetParent !== null || cs.position === 'fixed';
  }

  function findVisibleSlot() {
    var slots = document.querySelectorAll('[data-archerlab-account-slot]');
    var i;
    for (i = 0; i < slots.length; i++) {
      if (slots[i].getAttribute('data-archerlab-account-slot') === 'overlay' && isSlotVisible(slots[i])) return slots[i];
    }
    for (i = 0; i < slots.length; i++) {
      if (isSlotVisible(slots[i])) return slots[i];
    }
    return null;
  }

  function scheduleSlotCheck() {
    if (slotRaf || typeof requestAnimationFrame !== 'function') return;
    slotRaf = requestAnimationFrame(function () {
      slotRaf = 0;
      if (document.body) mountBadge();
    });
  }

  function mountBadge() {
    if (!document.body) return;
    var hasAnySlot = Boolean(document.querySelector('[data-archerlab-account-slot]'));
    var slot = hasAnySlot ? findVisibleSlot() : null;
    if (badgeHost && !badgeHost.isConnected) {
      if (themeObserver) {
        try { themeObserver.disconnect(); } catch (_e) {}
        themeObserver = null;
      }
      if (slotObserver) {
        try { slotObserver.disconnect(); } catch (_e) {}
        slotObserver = null;
      }
      badgeHost = null;
      badgeRoot = null;
      triggerEl = null;
    }
    if (portalHost && !portalHost.isConnected) {
      portalHost = null;
      portalRoot = null;
      backdropEl = null;
      menuEl = null;
    }
    var rebuilt = !portalHost || !badgeHost;
    var previousParent = badgeHost ? badgeHost.parentNode : null;
    if (!portalHost) {
      portalHost = document.createElement('archerlab-account-portal');
      portalRoot = typeof portalHost.attachShadow === 'function' ? portalHost.attachShadow({ mode: 'open' }) : portalHost;
      var portalStyle = document.createElement('style');
      portalStyle.textContent = PORTAL_CSS;
      backdropEl = createEl('div', 'backdrop');
      backdropEl.hidden = true;
      backdropEl.addEventListener('click', closeMenu);
      menuEl = createEl('div', 'menu');
      menuEl.setAttribute('role', 'dialog');
      menuEl.hidden = true;
      portalRoot.appendChild(portalStyle);
      portalRoot.appendChild(backdropEl);
      portalRoot.appendChild(menuEl);
      document.body.appendChild(portalHost);
    } else if (portalHost.parentNode !== document.body) {
      document.body.appendChild(portalHost);
    }
    if (!badgeHost) {
      badgeHost = document.createElement('archerlab-account-badge');
      badgeRoot = typeof badgeHost.attachShadow === 'function' ? badgeHost.attachShadow({ mode: 'open' }) : badgeHost;
      var style = document.createElement('style');
      style.textContent = BADGE_CSS;
      triggerEl = createEl('button', 'trigger');
      triggerEl.type = 'button';
      triggerEl.setAttribute('part', 'trigger');
      triggerEl.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (user) {
          menuOpen = !menuOpen;
          if (menuOpen) loadBillingSummary(false);
          else clearLogoutArm();
          renderBadge();
        } else {
          navigateTop(buildAccountUrl('/'));
        }
      });
      badgeRoot.appendChild(style);
      badgeRoot.appendChild(triggerEl);
      if (baseTheme === 'auto' && typeof MutationObserver === 'function' && !themeObserver) {
        themeObserver = new MutationObserver(function () {
          var nextTheme = resolveEffectiveTheme();
          if (badgeHost) badgeHost.setAttribute('data-account-theme', nextTheme);
          if (portalHost) portalHost.setAttribute('data-account-theme', nextTheme);
        });
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      }
      if (typeof MutationObserver === 'function' && !slotObserver) {
        slotObserver = new MutationObserver(function (mutations) {
          for (var m = 0; m < mutations.length; m++) {
            var mut = mutations[m];
            var tgt = mut.target;
            if (tgt === badgeHost || tgt === portalHost) continue;
            if (mut.type === 'childList') {
              var onlySelf = true;
              var k;
              for (k = 0; k < mut.addedNodes.length; k++) {
                if (mut.addedNodes[k] !== badgeHost && mut.addedNodes[k] !== portalHost) { onlySelf = false; break; }
              }
              if (onlySelf) {
                for (k = 0; k < mut.removedNodes.length; k++) {
                  if (mut.removedNodes[k] !== badgeHost && mut.removedNodes[k] !== portalHost) { onlySelf = false; break; }
                }
              }
              if (onlySelf) continue;
            }
            scheduleSlotCheck();
            return;
          }
        });
        slotObserver.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ['style', 'class', 'hidden', 'aria-hidden', 'inert', 'data-mobile-view', 'data-screen', 'data-state'] });
      }
      bindEvents();
    }
    var activeDensity = (slot && slot.getAttribute('data-account-density')) || configuredDensity || '';
    var activeShowName = (slot && slot.getAttribute('data-account-show-name')) || configuredShowName || '';
    if (activeDensity) badgeHost.setAttribute('data-account-density', activeDensity);
    else badgeHost.removeAttribute('data-account-density');
    if (activeShowName) badgeHost.setAttribute('data-account-show-name', activeShowName);
    else badgeHost.removeAttribute('data-account-show-name');
    if (slot) {
      badgeHost.setAttribute('data-mode', 'inline');
      badgeHost.removeAttribute('data-position');
      if (badgeHost.parentNode !== slot) slot.appendChild(badgeHost);
    } else {
      badgeHost.setAttribute('data-mode', 'floating');
      badgeHost.setAttribute('data-position', floatPosition);
      if (badgeHost.parentNode !== document.body) document.body.appendChild(badgeHost);
    }
    // The slot observer calls this on every page change; an unchanged badge keeps the open menu intact.
    if (rebuilt || badgeHost.parentNode !== previousParent || currentLook() !== renderedLook) renderBadge();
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
      editingName = false;
    }
    user = member ? Object.freeze({ id: member.id, name: member.name }) : null;
    userEmail = member && member.email ? String(member.email) : '';
    if (member && Array.isArray(member.providers)) userProviders = member.providers.slice();
    else if (!member) userProviders = [];
    writeHint(user);
    mountBadge();
    renderBadge();
    window.dispatchEvent(new CustomEvent('archerlab:session', { detail: user }));
  }

  function synchronize() {
    var rawPath = (location.pathname || '/') + (location.search || '') + (location.hash || '');
    var safeReturnPath = rawPath.length <= 1800 ? rawPath : '/';
    return api(account, '/api/status', {}).then(function (central) {
      if (central && central.csrf) centralCsrf = String(central.csrf);
      if (!central || !central.user) {
        publish(null);
        return null;
      }
      if (Array.isArray(central.user.providers)) userProviders = central.user.providers.slice();
      var fallbackUser = {
        id: central.user.id,
        name: central.user.name,
        email: central.user.email,
        providers: central.user.providers || userProviders
      };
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
          csrf: local.csrf, returnPath: safeReturnPath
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
                } : fallbackUser;
                publish(resolvedUser);
                return resolvedUser;
              });
            });
          });
        });
      }).catch(function () {
        publish(fallbackUser);
        return fallbackUser;
      });
    }).catch(function (err) {
      // A network failure, timeout, 429 or 5xx says nothing about the session.
      if (user && (!err || !err.status || err.status === 429 || err.status >= 500)) return user;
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
        tokenPending = withCsrf(false, function (csrf) {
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
    return withCsrf(true, function (csrf) {
      return api(account, '/api/logout', { csrf: csrf });
    }).then(function () {
      return true;
    }, function () {
      return api(account, '/api/status', {}).then(function (state) {
        if (state && state.csrf) centralCsrf = String(state.csrf);
        return Boolean(state && !state.user);
      }).catch(function () { return false; });
    }).then(function (signedOut) {
      // An unconfirmed sign-out keeps the member state: the session is still alive.
      if (!signedOut) return null;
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
    if (!menuOpen || (!badgeHost && !portalHost)) return;
    var path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
    if ((badgeHost && (ev.target === badgeHost || path.indexOf(badgeHost) !== -1)) ||
        (portalHost && (ev.target === portalHost || path.indexOf(portalHost) !== -1))) return;
    closeMenu();
  }
  function onDocKey(ev) {
    if (menuOpen && ev.key === 'Escape') {
      closeMenu();
      if (triggerEl) triggerEl.focus();
    }
  }
  function onViewportChange() {
    if (document.querySelector('[data-archerlab-account-slot]')) scheduleSlotCheck();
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
