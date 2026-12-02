// Keep page controls clear of the floating ArcherLab account badge.
// Usage:
//   <script src=".../account-badge-clearance.js" defer
//     data-targets=".link, #back"   (beside: move just to the right of the badge, 8px gap)
//     data-below=".hud"             (below: push down to 8px under the badge)
//     data-pad=".nav-inner"></script> (pad: start the row's content 8px right of the badge)
// While beside-targets are moved, --account-clear-right on <html> holds the x
// position (px) where free space in the badge row starts, for pages whose other
// controls in that row need to stay clear too.
// Only controls that actually share the badge's space are touched, and they
// follow the badge when it changes width (for example after sign-in).
(() => {
  'use strict';

  const GAP = 8;
  const BADGE_SEL = 'archerlab-account-badge';
  const script = document.currentScript;
  const list = (name) => String((script && script.getAttribute(name)) || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const besideSels = list('data-targets');
  const belowSels = list('data-below');
  const padSels = list('data-pad');
  if (!besideSels.length && !belowSels.length && !padSels.length) return;

  const STYLE_PROPS = ['left', 'top', 'margin-left', 'margin-top', 'padding-left', 'translate'];
  const placed = new Map();
  const observed = new Set();
  let ro = null;
  let raf = 0;

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      placeAll();
    });
  }

  function box(el) {
    if (!el || !el.isConnected) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return r;
  }

  function nodes(sels) {
    const out = [];
    sels.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => { if (!out.includes(el)) out.push(el); });
    });
    return out;
  }

  function remember(el) {
    if (placed.has(el)) return;
    const saved = {};
    STYLE_PROPS.forEach((p) => { saved[p] = el.style.getPropertyValue(p); });
    placed.set(el, saved);
    el.setAttribute('data-account-clear', '');
  }

  function restore(el) {
    const saved = placed.get(el);
    if (!saved) return;
    STYLE_PROPS.forEach((p) => {
      if (saved[p]) el.style.setProperty(p, saved[p]);
      else el.style.removeProperty(p);
    });
    el.removeAttribute('data-account-clear');
    placed.delete(el);
  }

  function px(v) {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }

  function shiftBeside(el, dx, dy) {
    const cs = getComputedStyle(el);
    remember(el);
    if (cs.position === 'static') {
      el.style.setProperty('margin-left', `${px(cs.marginLeft) + dx}px`);
      if (Math.abs(dy) > 0.5) el.style.setProperty('translate', `0 ${dy}px`);
      return;
    }
    el.style.setProperty('left', `${px(cs.left) + dx}px`);
    if (Math.abs(dy) > 0.5) el.style.setProperty('top', `${px(cs.top) + dy}px`);
  }

  function watch(els) {
    if (typeof ResizeObserver !== 'function') return;
    if (!ro) ro = new ResizeObserver(schedule);
    els.forEach((el) => {
      if (el && !observed.has(el)) { ro.observe(el, { box: 'border-box' }); observed.add(el); }
    });
  }

  function placeAll() {
    const badge = document.querySelector(BADGE_SEL);
    const beside = nodes(besideSels);
    const below = nodes(belowSels);
    const pad = nodes(padSels);
    watch([badge, ...beside, ...below, ...pad]);
    // Measure every control from its own layout first.
    [...beside, ...below, ...pad].forEach(restore);
    document.documentElement.style.removeProperty('--account-clear-right');
    if (!badge || badge.getAttribute('data-mode') !== 'floating') return;
    const b = box(badge);
    if (!b) return;
    const sameRow = (r) => r.top < b.bottom - 2 && r.bottom > b.top + 2;
    const midY = (b.top + b.bottom) / 2;

    let edge = b.right;
    beside.forEach((el) => {
      const r = box(el);
      if (!r || !sameRow(r)) return;
      if (r.left >= edge + GAP - 0.5 || r.right <= b.left) return;
      const dy = midY - (r.top + r.bottom) / 2;
      shiftBeside(el, edge + GAP - r.left, Math.abs(dy) <= 16 ? dy : 0);
      edge = Math.max(edge, el.getBoundingClientRect().right);
      document.documentElement.style.setProperty('--account-clear-right', `${Math.ceil(edge + GAP)}px`);
    });

    below.forEach((el) => {
      const r = box(el);
      if (!r) return;
      const hits = r.left < b.right + GAP && r.right > b.left - GAP && r.top < b.bottom + GAP && r.bottom > b.top;
      if (!hits) return;
      remember(el);
      el.style.setProperty('margin-top', `${px(getComputedStyle(el).marginTop) + (b.bottom + GAP - r.top)}px`);
    });

    pad.forEach((el) => {
      const r = box(el);
      if (!r || !sameRow(r) || r.left > b.right) return;
      const cs = getComputedStyle(el);
      const need = b.right + GAP - r.left - px(cs.borderLeftWidth);
      if (px(cs.paddingLeft) >= need) return;
      remember(el);
      el.style.setProperty('padding-left', `${need}px`);
    });
  }

  function start() {
    placeAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule).catch(() => {});
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('load', schedule);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', schedule);
    if (typeof MutationObserver === 'function') {
      new MutationObserver(schedule).observe(document.body, { childList: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
