(function (root) {
  'use strict';
  if (root.KarmaCredits) return;

  var BASE = 'https://avatar.archerlab.dev';
  var ACCOUNT_API = 'https://account.archerlab.dev';
  var PRICE = 10;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var COPY = {
    ko: {
      balance: '잔액',
      unit: '크레딧',
      title: '크레딧 안내',
      loading: '잔액 확인 중',
      unavailable: '잔액을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
      insufficient: '분석에 필요한 크레딧이 부족해요',
      need: '이 풀이를 보려면 10 크레딧이 필요해요. 출석체크나 충전으로 잔액을 채운 뒤 다시 시도해 주세요.',
      available: '분석 약 {n}회 이용 가능',
      cost: 'AI 분석 1회당 10 크레딧 차감 (동일 입력 재조회 포함 · 서버 오류 시 자동 환불)',
      shared: 'ArcherLab 공용 지갑으로 하렘·큐피드·챗봇·골프와 잔액을 함께 써요.',
      subLabel: '구독 크레딧 {sub} · 영구 {perm}',
      attendance: '출석체크',
      attended: '오늘 출석 완료',
      attendanceInfo: '일일 출석 보상 {amount} (비로그인 100 · 로그인 200 크레딧)',
      attendanceConfirm: '오늘 출석 보상 {amount}을 받을까요?',
      attendanceDone: '출석 보상 {amount}을 받았어요.',
      attendanceAccountBlocked: '이 계정은 오늘 출석 보상을 이미 받았어요. 한국 시간으로 내일 0시부터 다시 받을 수 있어요.',
      attendanceBrowserBlocked: '이 브라우저에서는 오늘 출석 보상을 이미 받았어요. 한국 시간으로 내일 0시부터 다시 받을 수 있어요.',
      attendanceAlreadyBlocked: '오늘 출석 보상을 이미 받았어요. 한국 시간으로 내일 0시부터 다시 받을 수 있어요.',
      attendanceDeviceError: '브라우저를 확인하지 못해 출석 보상을 받을 수 없어요. 쿠키를 허용한 뒤 새로고침해 주세요.',
      attendanceAuthError: '접속 정보를 확인하지 못했어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.',
      attendanceNetworkError: '서버 응답을 받지 못해 출석 결과를 확인하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.',
      attendanceServerError: '출석 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
      loginBenefit: '처음 로그인하면 +700 크레딧 보너스 (비로그인 잔액 합산 · 출석 보상 200 크레딧)',
      login: '로그인하기',
      billing: '충전 · 구독 관리',
      confirm: '확인',
      close: '닫기',
      retry: '다시 확인',
      shortLabel: '{amount}'
    },
    en: {
      balance: 'Credits',
      unit: 'Credits',
      title: 'Your credits',
      loading: 'Checking',
      unavailable: 'Could not check your balance. Please try again shortly.',
      insufficient: 'Not enough credits for this reading',
      need: 'Each AI reading costs 10 credits. Check in or top up before trying again.',
      available: 'Up to {n} readings available',
      cost: '10 credits per AI reading (applies to cached repeats · refunded automatically on server errors)',
      shared: 'Shared ArcherLab wallet across Harem, Cupid, Chatbot, Karma, and Golf.',
      subLabel: 'Plan credits {sub} · Permanent {perm}',
      attendance: 'Daily check-in',
      attended: 'Checked in today',
      attendanceInfo: 'Daily check-in: {amount} (100 signed out · 200 signed in)',
      attendanceConfirm: 'Claim today’s {amount} check-in reward?',
      attendanceDone: 'Received {amount} check-in reward.',
      attendanceAccountBlocked: 'This account has already claimed today’s reward. Come back after midnight KST.',
      attendanceBrowserBlocked: 'This browser has already claimed today’s reward. Come back after midnight KST.',
      attendanceAlreadyBlocked: 'You already claimed today’s reward. Come back after midnight KST.',
      attendanceDeviceError: 'Could not verify this browser. Allow cookies, reload, and try again.',
      attendanceAuthError: 'Could not verify your session. Reload the page and try again.',
      attendanceNetworkError: 'No response from the server. Check your connection and try again.',
      attendanceServerError: 'Could not check attendance right now. Please try again shortly.',
      loginBenefit: 'First sign-in grants +700 bonus credits (merges guest balance · 200 check-in reward)',
      login: 'Sign in',
      billing: 'Top up · Plans',
      confirm: 'Confirm',
      close: 'Close',
      retry: 'Check again',
      shortLabel: '{amount}'
    }
  };

  var scriptEl = document.currentScript || document.querySelector('script[src*="service-credits.js"]');
  var autoAttendance = Boolean(scriptEl && scriptEl.getAttribute('data-credit-auto-attendance') === 'true');

  var session = null;
  var pending = null;
  var refreshPending = null;
  var wallet = null;
  var unavailable = false;
  var lastRefreshError = null;
  var epoch = 0;
  var accountId = '';
  var dialog = null;
  var attendanceDialog = null;
  var attendancePrompted = new Set();
  var fpMemo = '';
  var fpPromise = null;

  function lang() {
    var raw = String((document.documentElement && document.documentElement.lang) || 'ko').toLowerCase();
    return raw.indexOf('en') === 0 ? 'en' : 'ko';
  }
  function num(v) {
    return Number(v || 0).toLocaleString(lang() === 'ko' ? 'ko-KR' : 'en-US');
  }
  function money(v) {
    return lang() === 'ko' ? num(v) + ' 크레딧' : num(v) + ' Credits';
  }
  function t(key, vars) {
    var table = COPY[lang()] || COPY.ko;
    var s = String(table[key] || COPY.en[key] || key);
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (_, k) {
      return vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : '';
    });
  }
  function account() {
    var u = root.archerlabAccount && root.archerlabAccount.user;
    return u && u.id ? String(u.id).replace(/^al:/, '') : '';
  }
  function makeNode(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function makeSvg(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    var keys = Object.keys(attrs || {});
    for (var i = 0; i < keys.length; i++) {
      el.setAttribute(keys[i], String(attrs[keys[i]]));
    }
    return el;
  }
  function svgIcon(kind, size) {
    var px = size || 16;
    var svg = makeSvg('svg', {
      viewBox: '0 0 24 24',
      width: px,
      height: px,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': kind === 'close' ? '1.8' : '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      class: 'karma-credit-svg'
    });
    if (kind === 'coin') {
      svg.appendChild(makeSvg('circle', { cx: 12, cy: 12, r: 9.2 }));
      svg.appendChild(makeSvg('circle', { cx: 12, cy: 12, r: 6.2, opacity: '0.55', 'stroke-width': '1.1' }));
      svg.appendChild(makeSvg('path', {
        d: 'M12 7.4l1.15 3.45L16.6 12l-3.45 1.15L12 16.6l-1.15-3.45L7.4 12l3.45-1.15L12 7.4z',
        fill: 'currentColor',
        stroke: 'none'
      }));
    } else if (kind === 'close') {
      svg.appendChild(makeSvg('path', { d: 'M6 6l12 12M18 6L6 18' }));
    } else if (kind === 'check') {
      svg.appendChild(makeSvg('circle', { cx: 12, cy: 12, r: 9 }));
      svg.appendChild(makeSvg('path', { d: 'M8.2 12.4l2.5 2.5 5.1-5.4' }));
    } else if (kind === 'arrow') {
      svg.appendChild(makeSvg('path', { d: 'M7 17L17 7M9 7h8v8' }));
    }
    return svg;
  }
  function makeOrnament() {
    var divider = makeNode('div', 'karma-credit-ornament');
    divider.setAttribute('aria-hidden', 'true');
    divider.appendChild(makeNode('span', 'karma-credit-ornament__dot'));
    return divider;
  }
  function timeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return AbortSignal.timeout(ms);
    }
    return undefined;
  }
  function makeTurnId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return 'karma_' + crypto.randomUUID();
    }
    return 'karma_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
  }
  function sha256Hex(input) {
    if (!root.crypto || !root.crypto.subtle || typeof TextEncoder === 'undefined') return Promise.resolve('');
    return root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(input || ''))).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var out = '';
      for (var i = 0; i < bytes.length; i++) {
        out += bytes[i].toString(16).padStart(2, '0');
      }
      return out;
    });
  }
  function computeFingerprint() {
    if (fpMemo) return Promise.resolve(fpMemo);
    if (fpPromise) return fpPromise;
    var parts = [];
    try {
      var nav = root.navigator || {};
      parts.push(String(nav.platform || ''), String(nav.hardwareConcurrency || 0), String(nav.deviceMemory || 0), String(nav.maxTouchPoints || 0), String(Boolean(nav.pdfViewerEnabled)));
    } catch (_e0) {}
    try {
      var scr = root.screen || {};
      var dims = [Number(scr.width) || 0, Number(scr.height) || 0].sort(function (a, b) { return b - a; });
      parts.push(dims[0] + 'x' + dims[1], String(scr.colorDepth || 0), String(scr.pixelDepth || 0));
    } catch (_e1) {}
    try {
      parts.push(String(Intl.DateTimeFormat().resolvedOptions().timeZone || ''));
    } catch (_e2) {}
    try {
      var canvas = document.createElement('canvas');
      var gl = canvas.getContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
      if (gl && typeof gl.getParameter === 'function') {
        var dbg = gl.getExtension && gl.getExtension('WEBGL_debug_renderer_info');
        var vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        var renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        var prec = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        var exts = gl.getSupportedExtensions ? (gl.getSupportedExtensions() || []).length : 0;
        parts.push(String(vendor || ''), String(renderer || ''), String(gl.getParameter(gl.VERSION) || ''), String(gl.getParameter(gl.SHADING_LANGUAGE_VERSION) || ''),
          String(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0), String(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 0),
          String(gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 0), String(gl.getParameter(gl.MAX_VARYING_VECTORS) || 0),
          String(gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) || 0), String(gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) || 0),
          prec ? (prec.rangeMin + ':' + prec.rangeMax + ':' + prec.precision) : '', String(exts));
      }
    } catch (_e3) {}
    try {
      var canvas2d = document.createElement('canvas');
      var ctx = canvas2d.getContext && canvas2d.getContext('2d');
      if (ctx && typeof ctx.measureText === 'function') {
        var fonts = ['monospace', 'sans-serif', 'serif', '"Malgun Gothic",sans-serif', '"Apple SD Gothic Neo",sans-serif', '"Yu Gothic",sans-serif', '"Segoe UI",sans-serif'];
        var widths = [];
        for (var i = 0; i < fonts.length; i++) {
          ctx.font = '72px ' + fonts[i];
          var m = ctx.measureText('mmmmmmmmmmlli');
          widths.push(Math.round(Number(m && m.width) || 0));
        }
        parts.push(widths.join(','));
      }
    } catch (_e4) {}
    var raw = parts.join('|') || 'default-fp';
    fpPromise = sha256Hex('archerlab-fp:v1|' + raw).then(function (hex) {
      fpMemo = hex.slice(0, 32);
      return fpMemo;
    }).catch(function () { return ''; });
    return fpPromise;
  }

  function postJson(url, body) {
    return computeFingerprint().then(function (fp) {
      var headers = { 'Content-Type': 'application/json' };
      if (fp && url.indexOf(BASE) === 0) headers['X-Device-Fp'] = fp;
      return fetch(url, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: headers,
        body: JSON.stringify(body || {}),
        signal: timeoutSignal(15000)
      });
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error('IDENTITY_UNAVAILABLE');
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  function credentials() {
    var waitReady = (root.archerlabAccount && root.archerlabAccount.ready) ? root.archerlabAccount.ready.catch(function () {}) : Promise.resolve();
    return waitReady.then(function () {
      var who = account();
      var version = epoch;
      if (session && session.account === who && session.expires_at > Date.now() + 60000) {
        return session;
      }
      if (pending) return pending;
      var flow = who
        ? postJson(ACCOUNT_API + '/api/status', {}).then(function (status) {
            if (!status.user || String(status.user.id) !== who) throw new Error('IDENTITY_CHANGED');
            return postJson(BASE + '/api/session/start', {}).then(function (start) {
              return postJson(ACCOUNT_API + '/api/sso', { csrf: status.csrf, request: start.request }).then(function (ticket) {
                return postJson(BASE + '/api/session', { state: start.state, code: ticket.code });
              });
            });
          })
        : postJson(BASE + '/api/session', { guest: true });
      pending = flow.then(function (value) {
        if (epoch !== version || account() !== who || !value.token || !value.user_id || (who && value.user_id !== 'al:' + who)) {
          throw new Error('IDENTITY_CHANGED');
        }
        session = { token: value.token, user_id: value.user_id, expires_at: value.expires_at, account: who };
        return session;
      }).then(function (val) {
        if (version === epoch) pending = null;
        return val;
      }, function (err) {
        if (version === epoch) pending = null;
        throw err;
      });
      return pending;
    });
  }

  function authorized(path, init, auth) {
    init = init || {};
    var getAuth = auth ? Promise.resolve(auth) : credentials();
    return getAuth.then(function (a) {
      return computeFingerprint().then(function (fp) {
        var headers = new Headers(init.headers || {});
        headers.set('Authorization', 'Bearer ' + a.token);
        if (fp && !headers.has('X-Device-Fp')) headers.set('X-Device-Fp', fp);
        return fetch(BASE + path, Object.assign({}, init, { headers: headers, credentials: 'include', cache: 'no-store' })).then(function (res) {
          if (res.status === 401 && session && session.token === a.token) session = null;
          return res;
        });
      });
    });
  }

  function accept(next) {
    if (!next || !Number.isFinite(Number(next.balance))) return;
    if (wallet && wallet.owner === next.owner && wallet.day === next.day && wallet.attendanceBrowserClaimed && next.attendanceBrowserClaimed === undefined) {
      next = Object.assign({}, next, { attendanceBrowserClaimed: true, attendanceClaimed: true });
    }
    wallet = next;
    unavailable = false;
    renderButtons();
    if (dialog && dialog.open) renderDialog(dialog.getAttribute('data-insufficient') === 'true');
    if (typeof CustomEvent === 'function') {
      try { root.dispatchEvent(new CustomEvent('archerlab:credits', { detail: wallet })); } catch (_e) {}
    }
  }

  function renderButtons() {
    var btns = document.querySelectorAll('.karma-credit-button');
    var label = wallet ? num(wallet.balance) : (unavailable ? '!' : '...');
    var aria = wallet ? (t('title') + ': ' + money(wallet.balance)) : (unavailable ? t('unavailable') : t('loading'));
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var valEl = btn.querySelector('.karma-credit-button__value');
      var lblEl = btn.querySelector('.karma-credit-button__label');
      if (lblEl) lblEl.textContent = t('balance');
      if (valEl) valEl.textContent = label;
      else btn.textContent = label;
      btn.setAttribute('aria-label', aria);
      btn.setAttribute('title', aria);
      btn.classList.toggle('is-unavailable', unavailable);
    }
  }

  function refresh() {
    if (refreshPending) return refreshPending;
    var version = epoch;
    refreshPending = credentials().then(function (auth) {
      return authorized('/api/credits', { signal: timeoutSignal(15000) }, auth).then(function (res) {
        if (!res.ok) {
          var err = new Error('CREDITS_UNAVAILABLE');
          err.status = res.status;
          throw err;
        }
        return res.json().then(function (value) {
          if (version !== epoch || value.owner !== auth.user_id) throw new Error('IDENTITY_CHANGED');
          lastRefreshError = null;
          accept(value);
          return wallet;
        });
      });
    }).catch(function (err) {
      if (version === epoch) {
        lastRefreshError = err;
        unavailable = true;
        renderButtons();
        if (dialog && dialog.open) renderDialog(dialog.getAttribute('data-insufficient') === 'true');
      }
      return null;
    }).then(function (val) {
      if (version === epoch) refreshPending = null;
      return val;
    });
    return refreshPending;
  }

  function toast(message) {
    var el = document.querySelector('.karma-credit-toast');
    if (!el) {
      el = makeNode('div', 'karma-credit-toast');
      el.setAttribute('role', 'status');
      el.addEventListener('click', function () {
        clearTimeout(el._timer);
        el.hidden = true;
      });
      document.body.appendChild(el);
    }
    while (el.firstChild) el.removeChild(el.firstChild);
    el.appendChild(svgIcon('coin', 16));
    el.appendChild(makeNode('span', '', message));
    el.hidden = false;
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function showModalEl(el) {
    if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
  }
  function closeModalEl(el) {
    if (!el) return;
    if (typeof el.close === 'function' && el.open) el.close();
    else el.removeAttribute('open');
  }

  function close() {
    closeModalEl(dialog);
  }

  function closeAttendance() {
    var target = attendanceDialog || document.querySelector('.karma-attendance-dialog');
    attendanceDialog = null;
    if (!target) return;
    closeModalEl(target);
    if (target.parentNode) target.parentNode.removeChild(target);
  }

  function attendanceReason(value) {
    return (value && value.kind === 'account' && value.attendanceAccountClaimed) ? 'attendanceAccountBlocked'
      : (value && value.attendanceBrowserClaimed) ? 'attendanceBrowserBlocked'
      : 'attendanceAlreadyBlocked';
  }
  function attendanceFailure(error) {
    return (error && error.code === 'ATTENDANCE_DEVICE_REQUIRED') ? 'attendanceDeviceError'
      : (error && error.status === 401) ? 'attendanceAuthError'
      : (error && (error.name === 'TypeError' || error.name === 'TimeoutError' || error.name === 'AbortError')) ? 'attendanceNetworkError'
      : 'attendanceServerError';
  }

  function attendanceNotice(key) {
    if (document.querySelector('.karma-attendance-notice')) return;
    var trigger = document.activeElement;
    var sheet = makeNode('dialog', 'karma-credit-dialog karma-attendance-notice');
    var body = makeNode('div', 'karma-attendance-body');
    var emblem = makeNode('div', 'karma-notice-emblem');
    emblem.setAttribute('aria-hidden', 'true');
    emblem.appendChild(svgIcon('coin', 22));
    var title = makeNode('h2', '', t('attendance'));
    title.id = 'karma-attendance-notice-title';
    sheet.setAttribute('aria-labelledby', title.id);
    var btn = makeNode('button', 'karma-credit-action karma-credit-action--primary', t('confirm'));
    btn.type = 'button';
    var finish = function () {
      closeModalEl(sheet);
      if (sheet.parentNode) sheet.parentNode.removeChild(sheet);
      if (trigger && trigger.isConnected && trigger !== document.body && typeof trigger.focus === 'function') trigger.focus();
    };
    btn.addEventListener('click', finish);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) finish(); });
    sheet.addEventListener('cancel', function (e) { e.preventDefault(); finish(); });
    body.appendChild(emblem);
    body.appendChild(title);
    body.appendChild(makeOrnament());
    body.appendChild(makeNode('p', 'karma-credit-copy', t(key)));
    body.appendChild(btn);
    sheet.appendChild(body);
    document.body.appendChild(sheet);
    showModalEl(sheet);
  }

  function openAttendance() {
    if (!wallet || wallet.attendanceClaimed || attendanceDialog || document.querySelector('.karma-attendance-dialog')) return;
    var epochAtOpen = epoch;
    var trigger = document.activeElement;
    var sheet = makeNode('dialog', 'karma-credit-dialog karma-attendance-dialog');
    attendanceDialog = sheet;
    var amountVal = wallet.attendanceAmount != null ? wallet.attendanceAmount : (wallet.kind === 'guest' ? 100 : 200);
    var amount = money(amountVal);

    var hero = makeNode('div', 'karma-attendance-hero');
    var heroImg = document.createElement('img');
    heroImg.className = 'karma-attendance-hero__img';
    heroImg.src = '/images/ui/karma-credit-attendance.webp';
    heroImg.alt = '';
    heroImg.setAttribute('aria-hidden', 'true');
    heroImg.width = 960;
    heroImg.height = 420;
    heroImg.decoding = 'async';
    var badge = makeNode('div', 'karma-attendance-hero__badge');
    badge.appendChild(svgIcon('coin', 15));
    badge.appendChild(makeNode('span', '', '+' + amount));
    hero.appendChild(heroImg);
    hero.appendChild(badge);

    var body = makeNode('div', 'karma-attendance-body');
    var title = makeNode('h2', '', t('attendance'));
    title.id = 'karma-attendance-title';
    sheet.setAttribute('aria-labelledby', title.id);
    var confirmBtn = makeNode('button', 'karma-credit-action karma-credit-action--primary', t('confirm'));
    confirmBtn.type = 'button';
    var cancelBtn = makeNode('button', 'karma-credit-action', t('close'));
    cancelBtn.type = 'button';
    var finish = function () {
      if (attendanceDialog === sheet) attendanceDialog = null;
      closeModalEl(sheet);
      if (sheet.parentNode) sheet.parentNode.removeChild(sheet);
      if (trigger && trigger.isConnected && trigger !== document.body && typeof trigger.focus === 'function') trigger.focus();
    };
    cancelBtn.addEventListener('click', finish);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) finish(); });
    sheet.addEventListener('cancel', function (e) { e.preventDefault(); finish(); });
    confirmBtn.addEventListener('click', function () {
      if (epochAtOpen !== epoch) { finish(); return; }
      var version = epoch;
      confirmBtn.disabled = true;
      authorized('/api/credits/attendance', { method: 'POST', signal: timeoutSignal(10000) }).then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (resBody) {
            var error = new Error('ATTENDANCE_UNAVAILABLE');
            error.code = resBody.error;
            error.status = res.status;
            throw error;
          });
        }
        return res.json();
      }).then(function (result) {
        if (version === epoch && result.wallet) {
          accept(result.wallet);
          if (result.amount > 0) toast(t('attendanceDone', { amount: money(result.amount) }));
        }
        finish();
        if (version === epoch && result.amount === 0) attendanceNotice(attendanceReason(result.wallet));
      }).catch(function (error) {
        finish();
        if (version === epoch) attendanceNotice(attendanceFailure(error));
      });
    });

    body.appendChild(title);
    body.appendChild(makeOrnament());
    body.appendChild(makeNode('p', 'karma-credit-copy', t('attendanceConfirm', { amount: amount })));
    body.appendChild(makeNode('p', 'karma-credit-muted', t('attendanceInfo', { amount: amount })));
    var btnRow = makeNode('div', 'karma-credit-btn-row');
    btnRow.appendChild(confirmBtn);
    btnRow.appendChild(cancelBtn);
    body.appendChild(btnRow);

    sheet.appendChild(hero);
    sheet.appendChild(body);
    document.body.appendChild(sheet);
    showModalEl(sheet);
  }

  function requestAttendance() {
    var version = epoch;
    refresh().then(function (value) {
      if (version !== epoch) return;
      if (!value) { attendanceNotice(attendanceFailure(lastRefreshError)); return; }
      if (value.attendanceClaimed) { attendanceNotice(attendanceReason(value)); return; }
      openAttendance();
    });
  }

  function promptAttendance() {
    var version = epoch;
    return refresh().then(function (value) {
      if (version !== epoch || !value || value.attendanceClaimed) return false;
      if ((dialog && dialog.open) || attendanceDialog || document.querySelector('.karma-attendance-dialog, .karma-attendance-notice')) return false;
      var key = value.owner + ':' + (value.day || 'today');
      if (attendancePrompted.has(key)) return false;
      attendancePrompted.add(key);
      openAttendance();
      return Boolean(attendanceDialog);
    }).catch(function () { return false; });
  }

  function renderDialog(insufficient) {
    if (!dialog) return;
    insufficient = Boolean(insufficient) && (!wallet || wallet.balance < PRICE);
    dialog.setAttribute('data-insufficient', String(insufficient));
    while (dialog.firstChild) dialog.removeChild(dialog.firstChild);

    var heading = makeNode('div', 'karma-credit-heading');
    var titleWrap = makeNode('div', 'karma-credit-heading__title-wrap');
    titleWrap.appendChild(svgIcon('coin', 18));
    var title = makeNode('h2', '', insufficient ? t('insufficient') : t('title'));
    title.id = 'karma-credit-title';
    titleWrap.appendChild(title);
    var dismiss = makeNode('button', 'karma-credit-close');
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', t('close'));
    dismiss.appendChild(svgIcon('close', 16));
    dismiss.addEventListener('click', close);
    heading.appendChild(titleWrap);
    heading.appendChild(dismiss);
    dialog.appendChild(heading);

    var body = makeNode('div', 'karma-credit-body');
    dialog.appendChild(body);

    if (!wallet || unavailable) {
      var msg = makeNode('p', 'karma-credit-warning', t(unavailable ? 'unavailable' : 'loading'));
      if (unavailable) msg.setAttribute('role', 'alert');
      body.appendChild(msg);
      var retry = makeNode('button', 'karma-credit-action karma-credit-action--primary', t('retry'));
      retry.type = 'button';
      retry.addEventListener('click', function () { void refresh(); });
      body.appendChild(retry);
      return;
    }

    var summary = makeNode('div', 'karma-credit-summary');
    summary.appendChild(makeNode('span', 'karma-credit-caption', t('balance')));
    summary.appendChild(makeNode('p', 'karma-credit-total', money(wallet.balance)));
    if (Number(wallet.subscriptionBalance) > 0) {
      summary.appendChild(makeNode('p', 'karma-credit-sub', t('subLabel', { sub: num(wallet.subscriptionBalance), perm: num(wallet.permanentBalance) })));
    }
    summary.appendChild(makeNode('span', 'karma-credit-chip', t('available', { n: num(Math.max(0, Math.floor(wallet.balance / PRICE))) })));
    body.appendChild(summary);

    if (insufficient) {
      var warn = makeNode('p', 'karma-credit-warning', t('need'));
      warn.setAttribute('role', 'alert');
      body.appendChild(warn);
    }

    var rules = makeNode('div', 'karma-credit-rules');
    rules.appendChild(makeNode('p', 'karma-credit-copy', t('cost')));
    rules.appendChild(makeNode('p', 'karma-credit-muted', t('shared')));
    body.appendChild(rules);

    var amountVal = wallet.attendanceAmount != null ? wallet.attendanceAmount : (wallet.kind === 'guest' ? 100 : 200);
    var attCard = makeNode('div', 'karma-credit-card');
    var attHead = makeNode('div', 'karma-credit-card__head');
    attHead.appendChild(makeNode('p', 'karma-credit-muted', t('attendanceInfo', { amount: money(amountVal) })));
    var attPill = makeNode('span', wallet.attendanceClaimed ? 'karma-credit-pill karma-credit-pill--done' : 'karma-credit-pill');
    if (wallet.attendanceClaimed) {
      attPill.appendChild(svgIcon('check', 13));
    } else {
      attPill.textContent = '+' + num(amountVal);
    }
    attHead.appendChild(attPill);
    var attBtn = makeNode('button', wallet.attendanceClaimed ? 'karma-credit-action karma-credit-action--claimed' : 'karma-credit-action karma-credit-action--primary');
    attBtn.type = 'button';
    attBtn.setAttribute('data-attendance', 'true');
    if (wallet.attendanceClaimed) attBtn.appendChild(svgIcon('check', 15));
    attBtn.appendChild(makeNode('span', '', wallet.attendanceClaimed ? t('attended') : t('attendance')));
    attBtn.addEventListener('click', requestAttendance);
    attCard.appendChild(attHead);
    attCard.appendChild(attBtn);
    body.appendChild(attCard);

    if (wallet.kind === 'guest' || !account()) {
      var loginCard = makeNode('div', 'karma-credit-card karma-credit-card--accent');
      var loginHead = makeNode('div', 'karma-credit-login-head');
      loginHead.appendChild(makeNode('span', 'karma-credit-pill', '+700'));
      loginHead.appendChild(makeNode('p', 'karma-credit-login-copy', t('loginBenefit')));
      loginCard.appendChild(loginHead);
      var loginLink = makeNode('a', 'karma-credit-action', t('login'));
      loginLink.href = (root.archerlabAccount && typeof root.archerlabAccount.loginUrl === 'function')
        ? root.archerlabAccount.loginUrl(root.location ? root.location.href : '')
        : 'https://account.archerlab.dev/?lang=' + lang();
      loginCard.appendChild(loginLink);
      body.appendChild(loginCard);
    }

    var billing = makeNode('a', 'karma-credit-action karma-credit-action--footer');
    var baseAcc = (root.archerlabAccount && typeof root.archerlabAccount.accountUrl === 'function')
      ? root.archerlabAccount.accountUrl(root.location ? root.location.href : '')
      : 'https://account.archerlab.dev/account?lang=' + lang();
    billing.href = baseAcc + (baseAcc.indexOf('#') === -1 ? '#billing-card' : '');
    billing.target = '_blank';
    billing.rel = 'noopener noreferrer';
    billing.appendChild(makeNode('span', '', t('billing')));
    billing.appendChild(svgIcon('arrow', 14));
    body.appendChild(billing);
  }

  function open(options) {
    options = options || {};
    if (!dialog) {
      dialog = makeNode('dialog', 'karma-credit-dialog');
      dialog.setAttribute('aria-labelledby', 'karma-credit-title');
      dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
      dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
      document.body.appendChild(dialog);
    }
    renderDialog(Boolean(options.insufficient));
    if (!dialog.open) showModalEl(dialog);
  }

  function syntheticHandledResponse(status, message) {
    return new Response(JSON.stringify({ _creditHandled: true, error: message || t('need') }), {
      status: status || 402,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  function beforeSend() {
    return refresh().then(function (value) {
      if (!value) {
        open({ insufficient: false });
        return false;
      }
      if (value.balance < PRICE) {
        open({ insufficient: true });
        return false;
      }
      return true;
    });
  }

  function apiFetch(url, init) {
    init = init || {};
    return beforeSend().then(function (ok) {
      if (!ok) {
        return syntheticHandledResponse(wallet ? 402 : 503, wallet ? t('need') : t('unavailable'));
      }
      var turnId = makeTurnId();
      var doSend = function (auth) {
        return computeFingerprint().then(function (fp) {
          var headers = new Headers(init.headers || {});
          headers.set('Authorization', 'Bearer ' + auth.token);
          headers.set('X-Credit-Turn-Id', turnId);
          if (fp && !headers.has('X-Device-Fp')) headers.set('X-Device-Fp', fp);
          return fetch(url, Object.assign({}, init, { headers: headers }));
        });
      };
      return credentials().then(function (auth) {
        return doSend(auth).then(function (res) {
          if (res.status !== 401) return res;
          if (session && session.token === auth.token) session = null;
          return credentials().then(function (freshAuth) { return doSend(freshAuth); });
        });
      }).then(function (res) {
        if (res.status === 402) {
          return res.clone().json().catch(function () { return {}; }).then(function (data) {
            if (data && data.wallet) accept(data.wallet);
            open({ insufficient: true });
            return syntheticHandledResponse(402, data && data.error);
          });
        }
        void refresh();
        return res;
      });
    });
  }

  function mount() {
    if (document.querySelector('.karma-credit-button')) return;
    var btn = makeNode('button', 'karma-credit-button');
    btn.type = 'button';
    var icon = makeNode('span', 'karma-credit-button__icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.appendChild(svgIcon('coin', 15));
    var labelEl = makeNode('span', 'karma-credit-button__label', t('balance'));
    var value = makeNode('span', 'karma-credit-button__value', '...');
    btn.appendChild(icon);
    btn.appendChild(labelEl);
    btn.appendChild(value);
    btn.addEventListener('click', function () {
      open();
      void refresh();
    });
    var wrap = document.querySelector('.lang-select-wrap');
    if (wrap) {
      wrap.insertBefore(btn, wrap.firstChild || null);
    } else {
      btn.classList.add('karma-credit-button--floating');
      document.body.appendChild(btn);
    }
    renderButtons();
  }

  function onSessionChange() {
    var next = account();
    if (next === accountId) return;
    accountId = next;
    epoch += 1;
    session = null;
    pending = null;
    refreshPending = null;
    wallet = null;
    unavailable = false;
    close();
    closeAttendance();
    renderButtons();
    void refresh().then(function () {
      if (autoAttendance) void promptAttendance();
    });
  }

  function start() {
    accountId = account();
    mount();
    void refresh().then(function () {
      if (autoAttendance) void promptAttendance();
    });
    root.addEventListener('archerlab:session', onSessionChange);
    root.addEventListener('focus', function () {
      if (document.querySelector('.karma-credit-button')) void refresh();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  var api = Object.freeze({
    open: open,
    close: close,
    refresh: refresh,
    beforeSend: beforeSend,
    promptAttendance: promptAttendance,
    fetch: apiFetch,
    credentials: credentials,
    deviceFingerprint: computeFingerprint,
    accept: accept,
    get wallet() { return wallet; }
  });
  root.KarmaCredits = api;
  root.HaremCredits = api;
})(window);
