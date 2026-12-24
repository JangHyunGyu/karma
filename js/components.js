// Karma 공통 컴포넌트

// ===== API 설정 =====
const API_BASE = 'https://karma-api.yama5993.workers.dev';

function safeLocalStorageGet(key) {
  try {
    return window.localStorage ? window.localStorage.getItem(key) : null;
  } catch (_) {
    return null;
  }
}

function safeLocalStorageSet(key, value) {
  try {
    if (window.localStorage) window.localStorage.setItem(key, value);
  } catch (_) {}
}

function hasExternalClientErrorMarker(value) {
  return /webkit-masked-url:\/\/hidden|(?:chrome|moz|safari-web)-extension:\/\//i.test(String(value || ''));
}

function shouldIgnoreClientError(message, source, stack) {
  return hasExternalClientErrorMarker(source) || hasExternalClientErrorMarker(stack);
}

// ===== 프론트엔드 에러 자동 수집 =====
if (!window.__karmaErrorReporterInstalled) {
  window.__karmaErrorReporterInstalled = true;
  window.onerror = function(message, source, line, col, error) {
    const stack = ((error === null || error === void 0 ? void 0 : error.stack)) || '';
    if (shouldIgnoreClientError(message, source, stack)) return;
    try {
      navigator.sendBeacon(API_BASE + '/api/error-log', JSON.stringify({
        message: String(message),
        source: source,
        line: line,
        col: col,
        stack: stack,
        page: location.pathname,
        userAgent: navigator.userAgent,
      }));
    } catch (_err) {}
  };
  window.addEventListener('unhandledrejection', function(e) { var __oc0;
    const stack = (((__oc0 = e.reason) === null || __oc0 === void 0 ? void 0 : __oc0.stack)) || '';
    const message = 'Unhandled Promise: ' + String(e.reason);
    if (shouldIgnoreClientError(message, '', stack)) return;
    try {
      navigator.sendBeacon(API_BASE + '/api/error-log', JSON.stringify({
        message: message,
        source: '',
        line: 0,
        col: 0,
        stack: stack,
        page: location.pathname,
        userAgent: navigator.userAgent,
      }));
    } catch (_err) {}
  });
}

// ===== 언어 전환 (hreflang 기반 페이지 리다이렉트) =====
function changeLang(lang) {
  safeLocalStorageSet('karma_lang', lang);
  var link = document.querySelector('link[hreflang="' + lang + '"]');
  if (link) {
    const target = new URL(link.href);
    target.search = location.search;
    target.hash = location.hash;
    location.href = target.href;
    return;
  }
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-ko][data-en]').forEach(function(el) { el.textContent = el.dataset[lang]; });
  if (typeof updateComboLang === 'function') updateComboLang(lang);
}

// ===== 언어 헬퍼 =====
function _L(ko, en) { return (document.documentElement.lang || 'ko') === 'en' ? en : ko; }

let karmaPhotoWaitTimer = null;

function startKarmaPhotoWait(kind) {
  const elapsedEl = document.getElementById('loadingElapsed');
  const statusEl = document.getElementById('loadingStatus');
  if (!elapsedEl) return;
  const started = Date.now();
  const face = kind !== 'palm';
  const tick = () => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    const minutes = Math.floor(seconds / 60);
    const rest = String(seconds % 60).padStart(2, '0');
    elapsedEl.textContent = _L('경과 ' + minutes + ':' + rest, 'Elapsed ' + minutes + ':' + rest);
    if (!statusEl) return;
    const longAt = face ? 60 : 120;
    const lateAt = face ? 120 : 180;
    let ko;
    let en;
    if (seconds >= lateAt) {
      ko = '거의 다 됐어요. 잠시만 더 기다려 주세요.';
      en = 'Almost done. Please wait a little longer.';
    } else if (seconds >= longAt) {
      ko = face
        ? '평소보다 조금 더 걸리고 있습니다. 2분 안쪽이면 정상입니다.'
        : '평소보다 조금 더 걸리고 있습니다. 3분 안쪽이면 정상입니다.';
      en = face
        ? 'This is taking a little longer than usual. Up to 2 minutes is normal.'
        : 'This is taking a little longer than usual. Up to 3 minutes is normal.';
    } else {
      ko = face ? '사진을 읽고 있습니다.' : '손금을 읽고 있습니다.';
      en = face ? 'Reading the photo.' : 'Reading the palm lines.';
    }
    statusEl.textContent = _L(ko, en);
  };
  tick();
  clearInterval(karmaPhotoWaitTimer);
  karmaPhotoWaitTimer = setInterval(tick, 1000);
}

function stopKarmaPhotoWait() {
  clearInterval(karmaPhotoWaitTimer);
  karmaPhotoWaitTimer = null;
  const loading = document.getElementById('loading');
  if (loading) loading.style.display = 'none';
}

// ===== 야자시 토글 활성/비활성 =====
function updateYajasiState(timeSelectId, yajasiWrapperId) {
  const timeEl = document.getElementById(timeSelectId);
  const wrap = document.getElementById(yajasiWrapperId);
  if (!timeEl || !wrap) return;
  const isJasi = timeEl.value === '00:00';
  setupYajasiSwitch(wrap, isJasi);
  wrap.style.opacity = isJasi ? '1' : '0.3';
  // pointer-events는 항상 auto (overlay가 클릭을 받아야 하므로)
  wrap.style.pointerEvents = 'auto';
  if (!isJasi) {
    const toggle = wrap.querySelector('input[type="checkbox"]');
    if (toggle && toggle.checked) {
      toggle.checked = false;
      toggle.dispatchEvent(new Event('change'));
    }
  }
  // 비활성 상태에서 클릭 시 안내 팝업 (overlay)
  if (!wrap._yajasiOverlay) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;cursor:pointer;z-index:10';
    overlay.addEventListener('click', () => showYajasiHint());
    wrap.style.position = 'relative';
    wrap.appendChild(overlay);
    wrap._yajasiOverlay = overlay;
  }
  wrap._yajasiOverlay.style.display = isJasi ? 'none' : 'block';
}

// 야자시 스위치 키보드 조작과 상태 안내. 자시를 고르지 않으면 초점 대상에서 제외
function setupYajasiSwitch(wrap, enabled) {
  const toggle = wrap.querySelector('input[type="checkbox"]');
  const label = toggle && toggle.closest('label');
  const knob = label && label.querySelector('span');
  if (!knob) return;
  if (knob.getAttribute('role') !== 'switch') {
    knob.setAttribute('role', 'switch');
    knob.setAttribute('aria-label', label.textContent.trim());
    toggle.addEventListener('change', () => knob.setAttribute('aria-checked', String(toggle.checked)));
    knob.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat && knob.getAttribute('aria-disabled') !== 'true') label.click();
    });
  }
  knob.setAttribute('aria-checked', String(toggle.checked));
  knob.setAttribute('aria-disabled', String(!enabled));
  knob.tabIndex = enabled ? 0 : -1;
}

function showYajasiHint() {
  if (document.getElementById('yajasiHintModal')) return;
  const modal = document.createElement('div');
  modal.id = 'yajasiHintModal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;justify-content:center;align-items:center;padding:20px;animation:fadeIn 0.2s';
  modal.innerHTML = `
    <div style="background:linear-gradient(135deg,#1a1a2e,#16213e);border:1px solid rgba(201,160,68,0.3);border-radius:16px;padding:28px 24px;max-width:340px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,0.5)">
      <div style="font-size:2.2rem;margin-bottom:12px">🌙</div>
      <div style="font-size:1rem;font-weight:700;color:#ffd93d;margin-bottom:12px">${_L('야자시/조자시','Night/Morning Ja-si')}</div>
      <p style="font-size:0.82rem;color:#ccc;line-height:1.7;margin-bottom:8px">${_L(
        '태어난 시가 <b style="color:#ffd93d">자시(23:30~01:30)</b>인 분만 해당하는 설정입니다.',
        'This option only applies to those born during <b style="color:#ffd93d">Ja-si (23:30~01:30)</b>.'
      )}</p>
      <div style="background:rgba(255,255,255,0.05);border-radius:8px;padding:12px;margin-bottom:16px;text-align:left">
        <div style="font-size:0.75rem;color:#c9a044;font-weight:600;margin-bottom:6px">${_L('야자시란?','What is Night Ja-si?')}</div>
        <p style="font-size:0.78rem;color:#aaa;line-height:1.6;margin:0">${_L(
          '밤 11시 30분~새벽 1시 30분 사이에 태어난 분만 해당합니다. 켜 두면 자정(0시)을 기준으로 날짜를 나눠 일주를 계산합니다. 다른 시간대에 태어났다면 결과에 영향을 주지 않습니다.',
          'An option for more accurate calculation for those born between 11:30 PM and 1:30 AM. When enabled, the date is split at midnight for day pillar calculation. No effect if born outside this time range.'
        )}</p>
      </div>
      <button onclick="document.getElementById('yajasiHintModal').remove()" style="background:linear-gradient(135deg,#c9a044,#b8860b);color:#fff;border:none;padding:10px 32px;border-radius:8px;font-size:0.85rem;font-weight:600;cursor:pointer">${_L('확인','OK')}</button>
    </div>`;
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}

// ===== localStorage =====
const STORAGE_KEY = 'karma_input';

function saveInputs() {
  if (window._karmaRestoringShare) return;
  const data = {};
  const y = document.getElementById('birthYear');
  const m = document.getElementById('birthMonth');
  const d = document.getElementById('birthDay');
  if (y) data.year = y.value;
  if (m) data.month = m.value;
  if (d) data.day = d.value;
  const g = document.getElementById('gender');
  const t = document.getElementById('birthTime');
  const loc = document.getElementById('birthLocation');
  if (g) data.gender = g.value;
  if (t) data.birthTime = t.value;
  if (loc) data.birthLocation = loc.value;
  const yt = document.getElementById('yajasiToggle');
  if (yt) data.yajasi = !!yt.checked;
  data.calendarType = _calendarType;
  safeLocalStorageSet(STORAGE_KEY, JSON.stringify(data));
}

function restoreInputs() {
  try {
    const data = JSON.parse(safeLocalStorageGet(STORAGE_KEY) || '{}');
    if (!document.getElementById('birthYear')) return;
    if (data.year) setComboValue('birthYear', data.year);
    if (data.calendarType === 'lunar') {
      const lunarBtn = document.querySelector('.cal-btn[data-cal="lunar"]');
      if (lunarBtn) setCalendarType(lunarBtn, 'lunar');
    }
    if (data.month) setComboValue('birthMonth', data.month);
    updateDays();
    if (data.day) setComboValue('birthDay', data.day);
    if (data.gender) setComboValue('gender', data.gender);
    if (data.birthTime) setComboValue('birthTime', data.birthTime);
    if (data.birthLocation) setComboValue('birthLocation', data.birthLocation);
    const yt = document.getElementById('yajasiToggle');
    if (yt) {
      yt.checked = data.yajasi === true && data.birthTime === '00:00';
      yt.dispatchEvent(new Event('change'));
    }
    saveInputs();
  } catch (_err) {}
}

function setComboValue(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = value;
  // 커스텀 콤보 트리거도 업데이트
  const combo = el.closest('.combo');
  if (combo) {
    const trigger = combo.querySelector('.combo-trigger span:first-child');
    const opt = combo.querySelector(`.combo-option[data-value="${value}"]`);
    if (trigger && opt) {
      trigger.textContent = opt.textContent;
      combo.querySelectorAll('.combo-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
    }
  }
}

function getBirthDate() { var __oc1, __oc2, __oc3;
  const y = (((__oc1 = document.getElementById('birthYear')) === null || __oc1 === void 0 ? void 0 : __oc1.value));
  const mVal = (((__oc2 = document.getElementById('birthMonth')) === null || __oc2 === void 0 ? void 0 : __oc2.value));
  const d = (((__oc3 = document.getElementById('birthDay')) === null || __oc3 === void 0 ? void 0 : __oc3.value));
  if (!y || !mVal || !d) return '';
  if (_calendarType === 'lunar' && typeof lunarToSolar === 'function') {
    const isLeap = mVal.startsWith('leap_');
    const m = isLeap ? parseInt(mVal.replace('leap_', '')) : parseInt(mVal);
    const solar = lunarToSolar(+y, m, +d, isLeap);
    if (!solar) { alert(_L('올바른 음력 날짜가 아닙니다.', 'Invalid lunar date')); return ''; }
    return `${solar.year}-${String(solar.month).padStart(2,'0')}-${String(solar.day).padStart(2,'0')}`;
  }
  return `${y}-${String(mVal).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

// ===== 커스텀 콤보박스 =====
function setComboLayerState(combo, active) {
  if (!combo) return;
  const trigger = combo.querySelector('.combo-trigger');
  if (trigger) trigger.setAttribute('aria-expanded', String(active));

  const parentCard = combo.closest('.card');
  if (parentCard) parentCard.classList.toggle('combo-active', active);

  let node = combo.parentElement;
  while (node && node !== parentCard && node !== document.body && node !== document.documentElement) {
    node.classList.toggle('combo-layer-active', active);
    node.classList.toggle('combo-layer-direct', active && node === combo.parentElement);
    node = node.parentElement;
  }
}

function createCombo(selectEl) { var __oc4;
  if (!selectEl || selectEl.dataset.comboInit) return;
  selectEl.dataset.comboInit = '1';

  const combo = document.createElement('div');
  combo.className = 'combo';

  const options = Array.from(selectEl.options);
  const selectedOpt = options.find(o => o.selected) || options[0];

  // 트리거
  const trigger = document.createElement('div');
  trigger.className = 'combo-trigger';
  trigger.tabIndex = 0;
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  const label = (((__oc4 = selectEl.labels) === null || __oc4 === void 0 ? void 0 : __oc4[0])) || selectEl.parentElement.querySelector('label');
  if (label) trigger.setAttribute('aria-label', label.textContent.trim());
  const _initLang = document.documentElement.lang || 'ko';
  const _initText = selectedOpt ? (selectedOpt.dataset[_initLang] || selectedOpt.textContent) : '';
  trigger.innerHTML = `<span>${_initText}</span><span class="combo-arrow">▾</span>`;

  // 드롭다운
  const dropdown = document.createElement('div');
  dropdown.className = 'combo-dropdown';
  dropdown.id = (selectEl.id || 'combo-' + document.querySelectorAll('.combo').length) + '-options';
  dropdown.setAttribute('role', 'listbox');
  trigger.setAttribute('aria-controls', dropdown.id);
  const _lang = () => document.documentElement.lang || 'ko';
  const _optText = (el) => (el.dataset[_lang()] || el.dataset.ko || el.textContent);
  options.forEach(opt => {
    const div = document.createElement('div');
    div.className = 'combo-option' + (opt.selected ? ' selected' : '');
    if (opt.dataset.ko) div.dataset.ko = opt.dataset.ko;
    if (opt.dataset.en) div.dataset.en = opt.dataset.en;
    div.textContent = _optText(opt);
    div.dataset.value = opt.value;
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      selectEl.value = opt.value;
      trigger.querySelector('span:first-child').textContent = _optText(div);
      dropdown.querySelectorAll('.combo-option').forEach(o => o.classList.remove('selected'));
      div.classList.add('selected');
      combo.classList.remove('open');
      setComboLayerState(combo, false);
      selectEl.dispatchEvent(new Event('change'));
    });
    dropdown.appendChild(div);
  });

  // 드롭다운 위치 계산 (fixed 기반)
  function positionDropdown() {
    const rect = trigger.getBoundingClientRect();
    dropdown.style.left = rect.left + 'px';
    dropdown.style.width = rect.width + 'px';
    // 아래 공간이 부족하면 위로 열기
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    if (spaceBelow < 220 && rect.top > spaceBelow) {
      dropdown.style.bottom = (window.innerHeight - rect.top + 4) + 'px';
      dropdown.style.top = 'auto';
      dropdown.style.maxHeight = Math.min(220, rect.top - 8) + 'px';
    } else {
      dropdown.style.top = (rect.bottom + 4) + 'px';
      dropdown.style.bottom = 'auto';
      dropdown.style.maxHeight = Math.min(220, spaceBelow) + 'px';
    }
  }

  // 토글
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    // 다른 콤보 닫기 + 부모 카드 클래스 제거
    document.querySelectorAll('.combo.open').forEach(c => {
      if (c !== combo) {
        c.classList.remove('open');
        setComboLayerState(c, false);
      }
    });
    combo.classList.toggle('open');
    // 부모 카드에 z-index 클래스 토글
    setComboLayerState(combo, combo.classList.contains('open'));
    // fixed 위치 계산
    if (combo.classList.contains('open')) {
      dropdown.querySelectorAll('.combo-option').forEach((option, index) => {
        option.id = dropdown.id + '-' + index;
        option.tabIndex = -1;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(option.classList.contains('selected')));
      });
      positionDropdown();
      const sel = dropdown.querySelector('.selected');
      if (sel) {
        dropdown.scrollTop = sel.offsetTop - dropdown.offsetHeight / 2 + sel.offsetHeight / 2;
      }
    }
  });

  combo.addEventListener('keydown', (event) => {
    const options = Array.from(dropdown.querySelectorAll('.combo-option'));
    if (!options.length) return;
    if (event.key === 'Escape' || event.key === 'Tab') {
      combo.classList.remove('open');
      setComboLayerState(combo, false);
      if (event.key === 'Escape') {
        event.preventDefault();
        trigger.focus({ preventScroll: true });
      }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = event.target.closest('.combo-option');
      if (option) {
        option.click();
        trigger.focus({ preventScroll: true });
      } else {
        trigger.click();
        if (combo.classList.contains('open')) (dropdown.querySelector('.selected') || options[0]).focus();
      }
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const wasOpen = combo.classList.contains('open');
    if (!wasOpen) trigger.click();
    let index = options.indexOf(document.activeElement);
    if (index < 0) index = Math.max(0, options.findIndex(option => option.classList.contains('selected')));
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = options.length - 1;
    else if (wasOpen) index = Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
    options[index].focus();
  });

  selectEl.style.display = 'none';

  const parent = selectEl.parentNode;
  parent.insertBefore(combo, selectEl);
  combo.appendChild(selectEl);
  combo.appendChild(trigger);
  combo.appendChild(dropdown);

  return combo;
}

// Rebuild the visible list after the hidden select options change.
function syncComboFromSelect(selectEl) {
  if (!selectEl) return;
  const combo = selectEl.closest('.combo');
  if (!combo) return;
  const dropdown = combo.querySelector('.combo-dropdown');
  const trigger = combo.querySelector('.combo-trigger span:first-child');
  if (!dropdown) return;
  const lang = document.documentElement.lang || 'ko';
  const labelOf = (el) => { var __oc5, __oc6; return (
(((__oc5 = el === null || el === void 0 ? void 0 : el.dataset) === null || __oc5 === void 0 ? void 0 : __oc5[lang])) || (((__oc6 = el === null || el === void 0 ? void 0 : el.dataset) === null || __oc6 === void 0 ? void 0 : __oc6.ko)) || ((el === null || el === void 0 ? void 0 : el.textContent)) || ''
); };
  dropdown.innerHTML = '';
  Array.from(selectEl.options).forEach(opt => {
    const div = document.createElement('div');
    div.className = 'combo-option' + (opt.value === selectEl.value ? ' selected' : '');
    if (opt.dataset.ko) div.dataset.ko = opt.dataset.ko;
    if (opt.dataset.en) div.dataset.en = opt.dataset.en;
    div.textContent = labelOf(opt);
    div.dataset.value = opt.value;
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      selectEl.value = opt.value;
      if (trigger) trigger.textContent = labelOf(div);
      dropdown.querySelectorAll('.combo-option').forEach(o => o.classList.remove('selected'));
      div.classList.add('selected');
      combo.classList.remove('open');
      setComboLayerState(combo, false);
      selectEl.dispatchEvent(new Event('change'));
    });
    dropdown.appendChild(div);
  });
  const selected = selectEl.options[selectEl.selectedIndex];
  if (trigger && selected) trigger.textContent = labelOf(selected);
}

// ===== 생년월일 셀렉트 =====
function createDateSelects(containerId, defY, defM, defD) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const _now = new Date();
  const thisYear = _now.getFullYear();
  defY = defY || thisYear; defM = defM || (_now.getMonth() + 1); defD = defD || _now.getDate();

  // 양력/음력 토글
  let html = '<div class="calendar-toggle">';
  html += '<button type="button" class="cal-btn active" data-cal="solar" data-ko="양력" data-en="Solar" onclick="setCalendarType(this,\'solar\')">' + _L('양력','Solar') + '</button>';
  html += '<button type="button" class="cal-btn" data-cal="lunar" data-ko="음력" data-en="Lunar" onclick="setCalendarType(this,\'lunar\')">' + _L('음력','Lunar') + '</button>';
  html += '</div>';
  // 년
  html += '<div class="date-select-group"><label data-ko="년" data-en="Year">' + _L('년','Year') + '</label><select id="birthYear" onchange="updateMonths();updateDays();saveInputs()">';
  for (let y = thisYear; y >= 1920; y--) html += `<option value="${y}" ${y==defY?'selected':''}>${y}</option>`;
  html += '</select></div>';
  // 월
  html += '<div class="date-select-group"><label data-ko="월" data-en="Month">' + _L('월','Month') + '</label><select id="birthMonth" onchange="updateDays();saveInputs()">';
  for (let m = 1; m <= 12; m++) html += `<option value="${m}" ${m==defM?'selected':''}>${m}</option>`;
  html += '</select></div>';
  // 일
  html += '<div class="date-select-group"><label data-ko="일" data-en="Day">' + _L('일','Day') + '</label><select id="birthDay" onchange="saveInputs()">';
  const days = new Date(defY, defM, 0).getDate();
  for (let d = 1; d <= days; d++) html += `<option value="${d}" ${d==defD?'selected':''}>${d}</option>`;
  html += '</select></div>';

  container.innerHTML = html;

  // 커스텀 콤보로 변환
  container.querySelectorAll('select').forEach(s => createCombo(s));
}

// 양력/음력 토글
let _calendarType = 'solar';

function setCalendarType(btn, type) {
  _calendarType = type;
  const wrap = btn.closest('.calendar-toggle');
  wrap.querySelectorAll('.cal-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  // 라벨 업데이트
  const card = btn.closest('.card');
  if (card) {
    const label = card.querySelector('[data-birth-label]') || card.querySelector(':scope > label');
    if (label) {
      label.setAttribute('data-ko', type === 'lunar' ? '생년월일 (음력)' : '생년월일 (양력)');
      label.setAttribute('data-en', type === 'lunar' ? 'Date of Birth (Lunar)' : 'Date of Birth (Solar)');
      label.textContent = _L(
        type === 'lunar' ? '생년월일 (음력)' : '생년월일 (양력)',
        type === 'lunar' ? 'Date of Birth (Lunar)' : 'Date of Birth (Solar)'
      );
    }
  }
  updateMonths();
  updateDays();
  saveInputs();
}

// 음력일 때 윤달을 월 드롭다운에 자동 추가
function updateMonths() { var __oc7, __oc8;
  const monthSelect = document.getElementById('birthMonth');
  if (!monthSelect) return;
  const curVal = monthSelect.value;
  const y = parseInt((((__oc7 = document.getElementById('birthYear')) === null || __oc7 === void 0 ? void 0 : __oc7.value)) || 2000);

  monthSelect.innerHTML = '';
  for (let m = 1; m <= 12; m++) {
    const opt = document.createElement('option');
    opt.value = String(m);
    opt.textContent = m;
    monthSelect.appendChild(opt);
    // 음력이고 이 달에 윤달이 있으면 추가
    if (_calendarType === 'lunar' && typeof hasLeapMonth === 'function' && hasLeapMonth(y, m)) {
      const leapOpt = document.createElement('option');
      leapOpt.value = 'leap_' + m;
      leapOpt.dataset.ko = '윤' + m;
      leapOpt.dataset.en = 'Leap ' + m;
      leapOpt.textContent = _L('윤' + m, 'Leap ' + m);
      monthSelect.appendChild(leapOpt);
    }
  }
  // 이전 선택 복원
  if (monthSelect.querySelector(`option[value="${curVal}"]`)) {
    monthSelect.value = curVal;
  } else {
    monthSelect.value = (((__oc8 = monthSelect.options[0]) === null || __oc8 === void 0 ? void 0 : __oc8.value)) || '1';
  }

  syncComboFromSelect(monthSelect);
}

function updateDays() { var __oc9, __oc10, __oc11, __oc12;
  const y = parseInt((((__oc9 = document.getElementById('birthYear')) === null || __oc9 === void 0 ? void 0 : __oc9.value)) || 2000);
  const m = parseInt((((__oc10 = document.getElementById('birthMonth')) === null || __oc10 === void 0 ? void 0 : __oc10.value)) || 1);
  const dayCombo = (((__oc11 = document.getElementById('birthDay')) === null || __oc11 === void 0 ? void 0 : __oc11.closest('.combo')));
  const daySelect = document.getElementById('birthDay');
  if (!daySelect) return;

  const curDay = parseInt(daySelect.value) || 1;
  const monthValue = (((__oc12 = document.getElementById('birthMonth')) === null || __oc12 === void 0 ? void 0 : __oc12.value)) || '1';
  const daysInMonth = typeof daysInCalendarMonth === 'function'
    ? daysInCalendarMonth(_calendarType, y, monthValue)
    : (_calendarType === 'lunar' ? 30 : new Date(y, m, 0).getDate());
  const newDay = Math.min(curDay, daysInMonth);

  // select 옵션 재생성
  daySelect.innerHTML = '';
  for (let d = 1; d <= daysInMonth; d++) {
    const opt = document.createElement('option');
    opt.value = d;
    opt.dataset.ko = d + '일';
    opt.dataset.en = String(d);
    opt.textContent = _L(d + '일', d);
    if (d === newDay) opt.selected = true;
    daySelect.appendChild(opt);
  }

  if (((dayCombo === null || dayCombo === void 0 ? void 0 : dayCombo.classList.contains('open')))) {
    dayCombo.classList.remove('open');
    setComboLayerState(dayCombo, false);
  }
  syncComboFromSelect(daySelect);
}

// ===== 콤보 언어 전환 =====
function updateComboLang(lang) {
  document.querySelectorAll('.combo-option[data-ko][data-en]').forEach(opt => {
    opt.textContent = opt.dataset[lang] || opt.dataset.ko;
  });
  // 트리거(선택된 값)도 업데이트
  document.querySelectorAll('.combo').forEach(combo => {
    const selected = combo.querySelector('.combo-option.selected');
    const trigger = combo.querySelector('.combo-trigger span:first-child');
    if (selected && trigger && selected.dataset[lang]) {
      trigger.textContent = selected.dataset[lang];
    }
  });
}

// ===== 전체 select 자동 커스텀화 =====
function initAllCombos() {
  document.querySelectorAll('select:not([data-combo-init])').forEach(s => {
    if (!s.closest('.combo') && !s.closest('.date-selects') && !s.classList.contains('lang-select') && !s.closest('.lang-select-wrap')) {
      createCombo(s);
    }
  });
}

// Fixed-position lists must be dismissed when their viewport or anchor moves.
function closeOpenCombos() {
  document.querySelectorAll('.combo.open').forEach(c => { var __oc13;
    const restoreFocus = c.contains(document.activeElement);
    c.classList.remove('open');
    setComboLayerState(c, false);
    if (restoreFocus) (((__oc13 = c.querySelector('.combo-trigger')) === null || __oc13 === void 0 ? void 0 : __oc13.focus({ preventScroll: true })));
  });
}
document.addEventListener('click', closeOpenCombos);
window.addEventListener('resize', closeOpenCombos);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', closeOpenCombos);
  window.visualViewport.addEventListener('scroll', closeOpenCombos);
}

// 스크롤 시 드롭다운 닫기 (드롭다운 내부 스크롤은 제외)
window.addEventListener('scroll', (e) => {
  if (e.target.closest && e.target.closest('.combo-dropdown')) return;
  closeOpenCombos();
}, true);

// ===== 마침표 줄바꿈 =====
function escapeKarmaHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatSentences(el) {
  if (!el || !el.textContent.trim()) return;
  el.innerHTML = escapeKarmaHtml(el.textContent)
    .replace(/\. /g, '.<br>')
    .replace(/다\. /g, '다.<br>')
    .replace(/요\. /g, '요.<br>');
}

// AI 결과 텍스트에 마침표 줄바꿈 자동 적용
function applyLineBreaks() {
  document.querySelectorAll('#result p, #fortuneResult p, [id^="fortune"] p, [id^="ai"] p, #daeunAccordionContent p').forEach(p => {
    if (p.children && p.children.length > 0) return;
    const text = p.textContent;
    if (!text || text.length <= 30) return;
    if (p.dataset.formattedText === text) return;
    p.innerHTML = escapeKarmaHtml(text).replace(/다\.\s*/g, '다.<br>').replace(/요\.\s*/g, '요.<br>').replace(/니다\.<br>/g, '니다.<br><br>');
    p.dataset.formatted = '1';
    p.dataset.formattedText = text;
  });
}

// MutationObserver로 동적 콘텐츠 감지 (디바운스 적용)
let _lineBreakTimer = null;
const _lineBreakObserver = new MutationObserver(() => {
  if (_lineBreakTimer) clearTimeout(_lineBreakTimer);
  _lineBreakTimer = setTimeout(applyLineBreaks, 200);
});
document.addEventListener('DOMContentLoaded', () => {
  _lineBreakObserver.observe(document.body, { childList: true, subtree: true });
});
window.addEventListener('beforeunload', () => {
  _lineBreakObserver.disconnect();
});

// ===== 출생 지역 (타임존 기반) =====
const LOCATION_OPTIONS = [
  { value: 'utc+12',   utc: '+12',   ko: '뉴질랜드, 피지',                                         en: 'New Zealand, Fiji' },
  { value: 'utc+11',   utc: '+11',   ko: '솔로몬제도, 뉴칼레도니아',                                en: 'Solomon Islands, New Caledonia' },
  { value: 'utc+10',   utc: '+10',   ko: '호주 동부 (시드니), 괌, 파푸아뉴기니',                    en: 'Australia East (Sydney), Guam, Papua New Guinea' },
  { value: 'utc+9.5',  utc: '+9:30', ko: '호주 중부 (애들레이드)',                                  en: 'Australia Central (Adelaide)' },
  { value: 'utc+9',    utc: '+9',    ko: '한국, 일본, 동티모르, 팔라우',                            en: 'Korea, Japan, East Timor, Palau' },
  { value: 'utc+8',    utc: '+8',    ko: '중국, 대만, 홍콩, 싱가포르, 필리핀, 말레이시아, 몽골',    en: 'China, Taiwan, Hong Kong, Singapore, Philippines, Malaysia, Mongolia' },
  { value: 'utc+7',    utc: '+7',    ko: '베트남, 태국, 캄보디아, 라오스, 인도네시아 서부 (자카르타)', en: 'Vietnam, Thailand, Cambodia, Laos, Indonesia West (Jakarta)' },
  { value: 'utc+6.5',  utc: '+6:30', ko: '미얀마 (양곤)',                                          en: 'Myanmar (Yangon)' },
  { value: 'utc+6',    utc: '+6',    ko: '방글라데시, 카자흐스탄 (알마티), 부탄',                   en: 'Bangladesh, Kazakhstan (Almaty), Bhutan' },
  { value: 'utc+5.75', utc: '+5:45', ko: '네팔 (카트만두)',                                        en: 'Nepal (Kathmandu)' },
  { value: 'utc+5.5',  utc: '+5:30', ko: '인도, 스리랑카',                                        en: 'India, Sri Lanka' },
  { value: 'utc+5',    utc: '+5',    ko: '파키스탄, 우즈베키스탄, 타지키스탄, 투르크메니스탄',       en: 'Pakistan, Uzbekistan, Tajikistan, Turkmenistan' },
  { value: 'utc+4',    utc: '+4',    ko: 'UAE (두바이), 오만, 조지아, 아르메니아, 아제르바이잔',     en: 'UAE (Dubai), Oman, Georgia, Armenia, Azerbaijan' },
  { value: 'utc+3.5',  utc: '+3:30', ko: '이란 (테헤란)',                                          en: 'Iran (Tehran)' },
  { value: 'utc+3',    utc: '+3',    ko: '러시아 (모스크바), 튀르키예, 사우디, 케냐, 이라크',        en: 'Russia (Moscow), Türkiye, Saudi Arabia, Kenya, Iraq' },
  { value: 'utc+2',    utc: '+2',    ko: '이집트, 남아공, 이스라엘, 그리스, 핀란드, 우크라이나',     en: 'Egypt, South Africa, Israel, Greece, Finland, Ukraine' },
  { value: 'utc+1',    utc: '+1',    ko: '독일, 프랑스, 이탈리아, 스페인, 네덜란드, 스웨덴, 폴란드, 나이지리아', en: 'Germany, France, Italy, Spain, Netherlands, Sweden, Poland, Nigeria' },
  { value: 'utc+0',    utc: '+0',    ko: '영국, 포르투갈, 아이슬란드, 가나, 모로코',                en: 'UK, Portugal, Iceland, Ghana, Morocco' },
  { value: 'utc-3',    utc: '-3',    ko: '브라질 동부 (상파울루), 아르헨티나, 칠레',                en: 'Brazil East (São Paulo), Argentina, Chile' },
  { value: 'utc-4',    utc: '-4',    ko: '캐나다 대서양, 베네수엘라, 볼리비아, 파라과이',           en: 'Canada Atlantic, Venezuela, Bolivia, Paraguay' },
  { value: 'utc-5',    utc: '-5',    ko: '미국·캐나다 동부 (뉴욕, 토론토), 콜롬비아, 페루, 쿠바',   en: 'US·Canada East (New York, Toronto), Colombia, Peru, Cuba' },
  { value: 'utc-6',    utc: '-6',    ko: '미국·캐나다 중부 (시카고), 멕시코시티',                   en: 'US·Canada Central (Chicago), Mexico City' },
  { value: 'utc-7',    utc: '-7',    ko: '미국·캐나다 산악 (덴버, 캘거리)',                         en: 'US·Canada Mountain (Denver, Calgary)' },
  { value: 'utc-8',    utc: '-8',    ko: '미국·캐나다 서부 (LA, 밴쿠버)',                           en: 'US·Canada West (LA, Vancouver)' },
  { value: 'utc-9',    utc: '-9',    ko: '미국 알래스카',                                          en: 'US Alaska' },
  { value: 'utc-10',   utc: '-10',   ko: '미국 하와이, 쿡제도',                                    en: 'US Hawaii, Cook Islands' },
];

function createLocationSelect(containerId, selectId, onChangeFn) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const lang = document.documentElement.lang || 'ko';
  const label = document.createElement('label');
  label.style.fontSize = '0.85rem';
  label.dataset.ko = '태어난 지역';
  label.dataset.en = 'Birth Location';
  label.textContent = lang === 'en' ? 'Birth Location' : '태어난 지역';

  const select = document.createElement('select');
  select.id = selectId || 'birthLocation';
  select.addEventListener('change', () => { if (onChangeFn) onChangeFn(); else if (typeof saveInputs === 'function') saveInputs(); });

  // 브라우저 타임존 → UTC 오프셋 감지 → 가장 가까운 항목 자동 선택
  const browserOffsetMin = -(new Date().getTimezoneOffset()); // 분 단위 (KST = +540)
  const browserOffsetHr = browserOffsetMin / 60;
  let defaultValue = 'utc+9';
  let bestDiff = Infinity;
  LOCATION_OPTIONS.forEach(loc => {
    const parts = loc.utc.replace('+', '').split(':');
    const locOffset = parseFloat(parts[0]) + (parts[1] ? parseInt(parts[1]) / 60 : 0);
    const diff = Math.abs(locOffset - browserOffsetHr);
    if (diff < bestDiff) { bestDiff = diff; defaultValue = loc.value; }
  });

  LOCATION_OPTIONS.forEach(loc => {
    const opt = document.createElement('option');
    opt.value = loc.value;
    const koText = `${loc.ko} (UTC${loc.utc})`;
    const enText = `${loc.en} (UTC${loc.utc})`;
    opt.dataset.ko = koText;
    opt.dataset.en = enText;
    opt.textContent = lang === 'en' ? enText : koText;
    if (loc.value === defaultValue) opt.selected = true;
    select.appendChild(opt);
  });

  const labelWrap = document.createElement('div');
  labelWrap.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:4px';
  const tip = document.createElement('span');
  tip.style.cssText = 'font-size:0.78rem;color:#c4baa9;cursor:pointer;border:1px solid rgba(223,190,122,0.32);padding:2px 8px;border-radius:10px';
  tip.dataset.ko = '이게 뭐예요?';
  tip.dataset.en = "What's this?";
  tip.textContent = lang === 'en' ? "What's this?" : '이게 뭐예요?';
  const tipBox = document.createElement('div');
  tipBox.style.cssText = 'display:none;font-size:0.8rem;color:#b8ae9e;background:rgba(255,255,255,0.05);padding:10px;border-radius:4px;margin-bottom:8px;line-height:1.6';
  tipBox.dataset.ko = '사주는 태어난 지역의 태양 시각과 절기를 기준으로 계산합니다. 해외에서 태어났다면 현지 시간대를 선택해 주세요. 목록에 해당 국가나 도시가 없다면 UTC 시간대가 같은 지역을 고르면 됩니다.';
  tipBox.dataset.en = 'Saju is based on the celestial positions at the moment of birth. Since time zones differ by country, selecting your birth location ensures accurate calculation. If your birth country or region is not listed, choose another region with the same UTC offset.';
  tipBox.textContent = lang === 'en' ? tipBox.dataset.en : tipBox.dataset.ko;
  tip.addEventListener('click', () => { tipBox.style.display = tipBox.style.display === 'none' ? 'block' : 'none'; });
  labelWrap.appendChild(label);
  labelWrap.appendChild(tip);
  container.appendChild(labelWrap);
  container.appendChild(tipBox);
  container.appendChild(select);
  createCombo(select);
}

// ===== 공유용 폼 입력 augment / restore =====
// 공유 저장 시 양력/음력 + 원본 연월일을 포함시키기 위한 헬퍼
function augmentShareInput(base) { var __oc14, __oc15, __oc16;
  return {
    ...base,
    calendar_type: (typeof _calendarType !== 'undefined') ? _calendarType : 'solar',
    _y: (((__oc14 = document.getElementById('birthYear')) === null || __oc14 === void 0 ? void 0 : __oc14.value)),
    _m: (((__oc15 = document.getElementById('birthMonth')) === null || __oc15 === void 0 ? void 0 : __oc15.value)),
    _d: (((__oc16 = document.getElementById('birthDay')) === null || __oc16 === void 0 ? void 0 : __oc16.value)),
  };
}

// 공유 링크 열람 시 공유자 폼 값으로 복원 (콤보 UI 반영 포함)
function restoreShareInput(input) {
  if (!input) return;
  try {
    const prevRestoring = window._karmaRestoringShare;
    window._karmaRestoringShare = true;
    try {
      const cal = input.calendar_type === 'lunar' ? 'lunar' : 'solar';
      const calBtn = document.querySelector(`.cal-btn[data-cal="${cal}"]`);
      if (calBtn && typeof setCalendarType === 'function') setCalendarType(calBtn, cal);
      const y = input._y || (input.birth_date ? String(parseInt(input.birth_date.split('-')[0], 10)) : null);
      if (y && typeof setComboValue === 'function') setComboValue('birthYear', y);
      if (typeof updateMonths === 'function') updateMonths();
      const m = input._m || (input.birth_date ? String(parseInt(input.birth_date.split('-')[1], 10)) : null);
      if (m && typeof setComboValue === 'function') setComboValue('birthMonth', m);
      if (typeof updateDays === 'function') updateDays();
      const d = input._d || (input.birth_date ? String(parseInt(input.birth_date.split('-')[2], 10)) : null);
      if (d && typeof setComboValue === 'function') setComboValue('birthDay', d);
      if (input.birth_time && typeof setComboValue === 'function') setComboValue('birthTime', input.birth_time);
      if (input.gender && typeof setComboValue === 'function') setComboValue('gender', input.gender);
      if (typeof updateYajasiState === 'function') updateYajasiState('birthTime', 'yajasiWrap');
      const yt = document.getElementById('yajasiToggle');
      if (yt) {
        yt.checked = !!input.yajasi;
        yt.dispatchEvent(new Event('change'));
      }
      if (input.birth_location) {
        if (typeof setComboValue === 'function') {
          setComboValue('birthLocation', input.birth_location);
        } else {
          const bl = document.getElementById('birthLocation');
          if (bl) bl.value = input.birth_location;
        }
      }
    } finally {
      window._karmaRestoringShare = prevRestoring;
    }
  } catch (_) {}
}

// 초기화
function enableKarmaClickBursts() {
  return;
}

// ===== imagegen 기반 UI 아이콘 치환 =====
const KARMA_ICON_BASE = '/images/ui/generated/';
const KARMA_ICON_FILES = {
  'cat-advice': 'cat-advice.png',
  'cat-calendar': 'cat-calendar.png',
  'cat-career': 'cat-career.png',
  'cat-caution': 'cat-caution.png',
  'cat-color': 'cat-color.png',
  'cat-compass': 'cat-compass.png',
  'cat-detail': 'cat-detail.png',
  'cat-health': 'cat-health.png',
  'cat-home': 'cat-home.png',
  'cat-love': 'cat-love.png',
  'cat-lucky': 'cat-lucky.png',
  'cat-number': 'cat-number.png',
  'cat-personality': 'cat-personality.png',
  'cat-share': 'cat-share.png',
  'cat-social': 'cat-social.png',
  'cat-study': 'cat-study.png',
  'cat-wealth': 'cat-wealth.png',
  'element-earth': 'element-earth.png',
  'element-fire': 'element-fire.png',
  'element-metal': 'element-metal.png',
  'element-water': 'element-water.png',
  'element-wood': 'element-wood.png',
  'service-compat': 'service-compat.png',
  'service-daily': 'service-daily.png',
  'service-face': 'service-face.png',
  'service-fortune': 'service-fortune.png',
  'service-matching': 'service-matching.png',
  'service-palm': 'service-palm.png',
  'service-saju': 'service-saju.png',
  'service-soon': 'service-soon.png',
  'service-tarot': 'service-tarot.png',
  'upload-face': 'upload-face.png',
  'upload-palm': 'upload-palm.png',
  'util-advice': 'util-advice.png',
  'util-archer': 'util-archer.png',
  'util-calendar': 'util-calendar.png',
  'util-camera': 'util-camera.png',
  'util-check': 'util-check.png',
  'util-close': 'util-close.png',
  'util-cycle': 'util-cycle.png',
  'util-detail': 'util-detail.png',
  'util-home': 'util-home.png',
  'util-key': 'util-key.png',
  'util-language': 'util-language.png',
  'util-loading': 'util-loading.png',
  'util-message': 'util-message.png',
  'util-moon': 'util-moon.png',
  'util-rocket': 'util-rocket.png',
  'util-search': 'util-search.png',
  'util-share': 'util-share.png',
  'util-sparkle': 'util-sparkle.png',
  'util-warning': 'util-warning.png',
  'zodiac-dog': 'zodiac-dog.png',
  'zodiac-dragon': 'zodiac-dragon.png',
  'zodiac-goat': 'zodiac-goat.png',
  'zodiac-horse': 'zodiac-horse.png',
  'zodiac-horse-fire': 'zodiac-horse-fire.png',
  'zodiac-monkey': 'zodiac-monkey.png',
  'zodiac-ox': 'zodiac-ox.png',
  'zodiac-pig': 'zodiac-pig.png',
  'zodiac-rabbit': 'zodiac-rabbit.png',
  'zodiac-rat': 'zodiac-rat.png',
  'zodiac-rooster': 'zodiac-rooster.png',
  'zodiac-snake': 'zodiac-snake.png',
  'zodiac-tiger': 'zodiac-tiger.png',
};

function karmaIconPngUrl(name) {
  return KARMA_ICON_BASE + (KARMA_ICON_FILES[name] || name + '.png');
}

function karmaIconWebpUrl(name) {
  return karmaIconPngUrl(name).replace(/\.png$/i, '.webp');
}

function karmaIconUrl(name) {
  return karmaIconWebpUrl(name);
}

function karmaIconImageSet(name) {
  return "image-set(url('" + karmaIconWebpUrl(name) + "') type('image/webp'), url('" + karmaIconPngUrl(name) + "') type('image/png'))";
}

function karmaIconPictureElement(name) {
  const picture = document.createElement('picture');
  const source = document.createElement('source');
  source.srcset = karmaIconWebpUrl(name);
  source.type = 'image/webp';
  const img = document.createElement('img');
  img.src = karmaIconPngUrl(name);
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  picture.appendChild(source);
  picture.appendChild(img);
  return picture;
}

function karmaIconElement(name, className) {
  const span = document.createElement('span');
  span.className = className || 'karma-inline-icon';
  span.setAttribute('aria-hidden', 'true');
  span.appendChild(karmaIconPictureElement(name));
  return span;
}

function karmaIconPictureHtml(name) {
  return '<picture><source srcset="' + karmaIconWebpUrl(name) + '" type="image/webp"><img src="' + karmaIconPngUrl(name) + '" alt="" loading="lazy" decoding="async"></picture>';
}

function karmaIconHtml(name, className) {
  return '<span class="' + (className || 'karma-inline-icon') + '" aria-hidden="true">' + karmaIconPictureHtml(name) + '</span>';
}
window.karmaIconHtml = karmaIconHtml;

const KARMA_EMOJI_ICONS = {
  '🏹': 'util-archer',
  '🏠': 'util-home',
  '🌐': 'util-language',
  '🧑': 'service-face',
  '🤚': 'service-palm',
  '🖐️': 'service-palm',
  '🖐': 'service-palm',
  '💕': 'cat-love',
  '💖': 'cat-love',
  '💚': 'cat-love',
  '❤️': 'cat-love',
  '❤': 'cat-love',
  '💰': 'cat-wealth',
  '💼': 'cat-career',
  '🏥': 'cat-health',
  '📚': 'cat-study',
  '🤝': 'cat-social',
  '🍀': 'cat-lucky',
  '💡': 'cat-advice',
  '📅': 'util-calendar',
  '🎨': 'cat-color',
  '🔢': 'cat-number',
  '🧭': 'cat-compass',
  '📋': 'cat-detail',
  '📌': 'cat-caution',
  '⚠️': 'util-warning',
  '⚠': 'util-warning',
  '💬': 'util-share',
  '🔍': 'util-search',
  '🔮': 'service-saju',
  '🃏': 'service-tarot',
  '🌅': 'service-daily',
  '🌟': 'service-fortune',
  '✨': 'util-sparkle',
  '🔑': 'util-key',
  '🚧': 'service-soon',
  '🚀': 'util-rocket',
  '🌙': 'util-moon',
  '🧠': 'cat-personality',
  '🔄': 'util-cycle',
  '☯': 'util-loading',
  '🌿': 'element-wood',
  '🔥': 'element-fire',
  '🏔': 'element-earth',
  '⚔': 'element-metal',
  '🌊': 'element-water',
  '🐀': 'zodiac-rat',
  '🐂': 'zodiac-ox',
  '🐅': 'zodiac-tiger',
  '🐇': 'zodiac-rabbit',
  '🐉': 'zodiac-dragon',
  '🐍': 'zodiac-snake',
  '🐎': 'zodiac-horse-fire',
  '🐐': 'zodiac-goat',
  '🐒': 'zodiac-monkey',
  '🐓': 'zodiac-rooster',
  '🐕': 'zodiac-dog',
  '🐖': 'zodiac-pig',
};
const KARMA_EMOJI_KEYS = Object.keys(KARMA_EMOJI_ICONS).sort((a, b) => b.length - a.length);

function injectGeneratedIconCss() {
  if (document.getElementById('karmaGeneratedIconCss')) return;
  const style = document.createElement('style');
  style.id = 'karmaGeneratedIconCss';
  style.textContent = `
    .karma-inline-icon{display:inline-flex;width:1.22em;height:1.22em;vertical-align:-0.08em;margin-right:0.22em;align-items:center;justify-content:center;line-height:1;flex:0 0 auto}
    .karma-icon-line .karma-inline-icon{margin-right:0;vertical-align:middle}
    h1.karma-icon-heading{display:flex;align-items:center;justify-content:center;gap:.28em;line-height:1.16;flex-wrap:nowrap}
    h1.karma-icon-heading .karma-inline-icon{width:1.02em;height:1.02em;transform:translateY(-0.04em)}
    h1.karma-icon-heading .karma-heading-text{display:inline-block;min-width:0;max-width:calc(100% - 1.3em);line-height:1.16;text-align:left}
    .nav-title.karma-icon-line{display:inline-flex;align-items:center;gap:.22em}
    .karma-inline-icon picture,.menu-icon picture,.upload-area .upload-visual picture{display:inline-flex;width:100%;height:100%;align-items:center;justify-content:center}
    .karma-inline-icon img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 7px rgba(201,160,68,0.28))}
    h2 .karma-inline-icon,h3 .karma-inline-icon{width:1.18em;height:1.18em;vertical-align:-0.04em}
    .home-nav .karma-inline-icon,.btn .karma-inline-icon,.archerlab-link .karma-inline-icon{width:1.15em;height:1.15em;margin-right:0.18em}
    .menu-icon img:not(.menu-photo){width:64px;height:64px;object-fit:contain;filter:drop-shadow(0 4px 18px rgba(201,160,68,0.36));transition:transform .3s,filter .3s}
    .menu-card:hover .menu-icon img:not(.menu-photo){transform:scale(1.08);filter:drop-shadow(0 6px 22px rgba(201,160,68,0.58))}
    .upload-area .upload-visual{font-size:0!important;line-height:0}
    .upload-area .upload-visual img{width:128px;height:128px;object-fit:contain;filter:drop-shadow(0 8px 28px rgba(201,160,68,0.24))}
    .spinner::before{content:''!important;background-image:url('${karmaIconPngUrl('util-loading')}');background-image:${karmaIconImageSet('util-loading')};background-position:center;background-size:contain;background-repeat:no-repeat;filter:drop-shadow(0 0 15px rgba(255,217,61,0.45))}
    .card-back-ornament,.card-back-symbol{font-size:0!important;display:inline-block;width:1.25em;height:1.25em;background-image:url('${karmaIconPngUrl('util-sparkle')}');background-image:${karmaIconImageSet('util-sparkle')};background-position:center;background-size:contain;background-repeat:no-repeat;filter:drop-shadow(0 0 6px rgba(201,160,68,0.42))}
    .card-back-symbol{width:2.1em;height:2.1em}
    .tarot-card.selected::after{content:''!important;background-image:url('${karmaIconPngUrl('util-check')}'),linear-gradient(135deg,#f0d870,#c9a044)!important;background-image:${karmaIconImageSet('util-check')},linear-gradient(135deg,#f0d870,#c9a044)!important;background-position:center,center!important;background-size:82% 82%,auto!important;background-repeat:no-repeat,no-repeat!important}
  `;
  document.head.appendChild(style);
}

function shouldSkipEmojiReplacement(node) {
  const parent = node.parentElement;
  return !parent || !!parent.closest('script,style,noscript,textarea,input,select,option,.karma-inline-icon,.karma-no-icon-replace');
}

function replaceEmojiTextNode(node) {
  const text = node.nodeValue;
  if (!text || !KARMA_EMOJI_KEYS.some(k => text.includes(k))) return;
  if (shouldSkipEmojiReplacement(node)) return;

  const parent = node.parentElement;
  const fragment = document.createDocumentFragment();
  let index = 0;
  let replaced = false;
  while (index < text.length) {
    const match = KARMA_EMOJI_KEYS.find(key => text.startsWith(key, index));
    if (match) {
      fragment.appendChild(karmaIconElement(KARMA_EMOJI_ICONS[match]));
      index += match.length;
      replaced = true;
    } else {
      fragment.appendChild(document.createTextNode(text[index]));
      index += 1;
    }
  }
  node.parentNode.replaceChild(fragment, node);
  if (replaced) markKarmaIconParent(parent);
}

function markKarmaIconParent(parent) {
  if (!(parent instanceof Element)) return;
  if (parent.matches('h1,h2,h3,.nav-title,.home-nav a,.archerlab-link,.btn')) {
    parent.classList.add('karma-icon-line');
  }
  if (parent.matches('h1')) {
    parent.classList.add('karma-icon-heading');
    normalizeKarmaHeading(parent);
  }
}

function normalizeKarmaHeading(heading) {
  const nodes = [];
  Array.from(heading.childNodes).forEach(node => {
    if (node instanceof Element && node.classList.contains('karma-heading-text')) {
      nodes.push(...Array.from(node.childNodes));
    } else {
      nodes.push(node);
    }
  });

  const fragment = document.createDocumentFragment();
  let textWrap = null;
  let textWrapHasContent = false;
  nodes.forEach(node => {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
      if (!textWrap || !textWrapHasContent) return;
      textWrap.appendChild(node);
      return;
    }
    if (node instanceof Element && node.classList.contains('karma-inline-icon')) {
      textWrap = null;
      textWrapHasContent = false;
      fragment.appendChild(node);
      return;
    }
    if (!textWrap) {
      textWrap = document.createElement('span');
      textWrap.className = 'karma-heading-text';
      fragment.appendChild(textWrap);
    }
    textWrap.appendChild(node);
    textWrapHasContent = true;
  });

  if (typeof heading.replaceChildren === 'function') {
    heading.replaceChildren(fragment);
  } else {
    heading.textContent = '';
    heading.appendChild(fragment);
  }
}

function replaceEmojiIcons(root) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) {
    replaceEmojiTextNode(root);
    return;
  }
  if (!(root instanceof Element || root instanceof Document || root instanceof DocumentFragment)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(replaceEmojiTextNode);
}

function observeEmojiIcons() {
  replaceEmojiIcons(document.body);
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => replaceEmojiIcons(node));
      if (mutation.type === 'characterData') replaceEmojiIcons(mutation.target);
    });
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function applyGeneratedServiceIcons() {
  const order = [
    'service-saju',
    'service-daily',
    'service-fortune',
    'service-compat',
    'service-tarot',
    'service-face',
    'service-palm',
    'service-matching',
  ];
  document.querySelectorAll('.menu-grid .menu-card .menu-icon').forEach((icon, index) => {
    if (icon.querySelector('.menu-photo')) return;
    const name = order[index] || 'service-soon';
    icon.innerHTML = karmaIconPictureHtml(name);
  });
}

function applyGeneratedUploadVisuals() {
  const path = location.pathname;
  const visual = document.querySelector('.upload-area .upload-visual');
  if (!visual) return;
  if (path.includes('face')) {
    visual.innerHTML = karmaIconPictureHtml('upload-face');
  } else if (path.includes('palm')) {
    visual.innerHTML = karmaIconPictureHtml('upload-palm');
  }
}

function normalizeNativeSelectEmojis() {
  document.querySelectorAll('select.lang-select option').forEach(option => {
    option.textContent = option.textContent.replace(/^\s*🌐\s*/, '');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  injectGeneratedIconCss();
  applyGeneratedServiceIcons();
  applyGeneratedUploadVisuals();
  normalizeNativeSelectEmojis();
  observeEmojiIcons();
  enableKarmaClickBursts();
  initAllCombos();
  const isSharedLink = new URLSearchParams(window.location.search).has('id');
  if (document.getElementById('locationWrap')) createLocationSelect('locationWrap');
  if (document.getElementById('locationWrapA')) {
    createLocationSelect('locationWrapA', 'birthLocationA', typeof saveCompatInputs === 'function' ? saveCompatInputs : null);
    createLocationSelect('locationWrapB', 'birthLocationB', typeof saveCompatInputs === 'function' ? saveCompatInputs : null);
    if (!isSharedLink && typeof restoreCompatInputs === 'function') restoreCompatInputs();
  }
  if (!isSharedLink) restoreInputs();
  // 야자시 초기 상태 설정
  if (document.getElementById('yajasiWrap')) updateYajasiState('birthTime', 'yajasiWrap');
  if (document.getElementById('yajasiWrapA')) updateYajasiState('timeA', 'yajasiWrapA');
  if (document.getElementById('yajasiWrapB')) updateYajasiState('timeB', 'yajasiWrapB');
});
