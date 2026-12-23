// Keep page controls clear of the floating ArcherLab account badge.
// Usage:
//   <script src=".../account-badge-clearance.js" defer
//     data-targets=".link, #back"   (beside: move just to the right of the badge, 8px gap;
//                                    if they do not fit there, wrap them to a line under the badge)
//     data-row=".lang, #settings"   (other controls in the badge row: targets must not crowd,
//                                    shrink or push them off screen; if they still hit the badge
//                                    after wrapping, they join the line under the badge)
//     data-push=".hero"             (pushed down when moved controls would cover it)
//     data-compact                  (try <html data-account-compact> first, for page CSS
//                                    that makes the row's controls smaller, before wrapping)
//     data-below=".hud"             (below: push down to 8px under the badge)
//     data-pad=".nav-inner"></script> (pad: start the row's content 8px right of the badge)
// --account-clear-right / --account-clear-left on <html> hold the clear edge distance (px)
// for pages whose other controls in the badge row need to stay clear too.
// While targets sit on the line under the badge, <html> has data-account-wrap, so page CSS
// can make room for that line.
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
  const rowSels = list('data-row');
  const pushSels = list('data-push');
  const belowSels = list('data-below');
  const padSels = list('data-pad');
  const compact = !!script && script.hasAttribute('data-compact');
  if (!besideSels.length && !belowSels.length && !padSels.length) return;

  const STYLE_PROPS = ['left', 'top', 'margin-left', 'margin-top', 'padding-left', 'padding-right', 'translate'];
  const root = document.documentElement;
  const placed = new Map();
  const overflow = new Map();
  const calmed = new WeakSet();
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

  // layoutOnly: content that is still fading in (visibility: hidden) already has its place.
  function box(el, layoutOnly) {
    if (!el || !el.isConnected) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || (!layoutOnly && cs.visibility === 'hidden')) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return r;
  }

  // The badge and its row are fixed, but page content scrolls. Compare content where it sits
  // at the top of the page, so placing during a scroll does not push it by the scroll distance.
  function flowOffset(el) {
    for (let n = el; n && n !== root; n = n.parentElement) {
      const pos = getComputedStyle(n).position;
      if (pos === 'fixed' || pos === 'sticky') return 0;
    }
    return window.scrollY || 0;
  }

  function nodes(sels) {
    const out = [];
    sels.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => { if (!out.includes(el)) out.push(el); });
    });
    return out;
  }

  // A transition on the moved properties would make every measurement read a
  // half-animated position, so those properties stop animating on touched controls.
  function calm(el) {
    if (calmed.has(el)) return;
    calmed.add(el);
    const cs = getComputedStyle(el);
    const props = cs.transitionProperty.split(',').map((s) => s.trim());
    const moving = /^(all|translate|left|top|margin(-left|-top)?|padding(-left)?)$/;
    if (!props.some((p) => moving.test(p))) return;
    const keep = props.flatMap((p) => (p === 'all'
      ? ['color', 'background-color', 'border-color', 'box-shadow', 'opacity', 'transform', 'filter']
      : (moving.test(p) ? [] : [p])));
    el.style.setProperty('transition-property', keep.length ? keep.join(', ') : 'none');
  }

  function remember(el) {
    if (placed.has(el)) return;
    calm(el);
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
    el.removeAttribute('data-account-wrap');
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

  // translate moves the control and its click area without changing layout,
  // so the rest of its row stays exactly where it was.
  function shiftBy(el, dx, dy) {
    const cur = getComputedStyle(el).translate;
    const [tx, ty] = !cur || cur === 'none' ? [0, 0] : cur.split(/\s+/).map(px);
    remember(el);
    el.style.setProperty('translate', `${(tx || 0) + dx}px ${(ty || 0) + dy}px`);
  }

  function watch(els) {
    if (typeof ResizeObserver !== 'function') return;
    if (!ro) ro = new ResizeObserver(schedule);
    els.forEach((el) => {
      if (el && !observed.has(el)) { ro.observe(el, { box: 'border-box' }); observed.add(el); }
    });
  }

  // Narrowest a control may get. A select only has to show its chosen option.
  let ruler = null;
  function minWidth(el, n) {
    if (el.tagName !== 'SELECT') return n.width - 1;
    const opt = el.options[el.selectedIndex];
    if (!opt) return n.width - 1;
    const cs = getComputedStyle(el);
    ruler = ruler || document.createElement('canvas').getContext('2d');
    if (!ruler) return n.width - 1;
    ruler.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const need = ruler.measureText(opt.text).width + px(cs.paddingLeft) + px(cs.paddingRight)
      + px(cs.borderLeftWidth) + px(cs.borderRightWidth) + 4;
    return Math.min(n.width - 1, Math.ceil(need));
  }

  const hits = (a, c, gap) => a.left < c.right + gap && a.right > c.left - gap
    && a.top < c.bottom && a.bottom > c.top;

  let isPlacing = false;
  let bodyObserver = null;

  function placeAll() {
    if (isPlacing) return;
    isPlacing = true;
    try {
      runPlaceAll();
    } finally {
      if (bodyObserver) bodyObserver.takeRecords();
      isPlacing = false;
    }
  }

  function runPlaceAll() {
    const badge = document.querySelector(BADGE_SEL);
    const beside = nodes(besideSels);
    const row = nodes(rowSels).filter((el) => !beside.includes(el));
    const push = nodes(pushSels);
    const below = nodes(belowSels);
    const pad = nodes(padSels);
    watch([badge, ...beside, ...row, ...push, ...below, ...pad]);
    // Measure every control from its own layout first.
    [...beside, ...row, ...push, ...below, ...pad].forEach(restore);
    root.style.removeProperty('--account-clear-right');
    root.style.removeProperty('--account-clear-left');
    root.removeAttribute('data-account-wrap');
    root.removeAttribute('data-account-compact');
    if (!badge || badge.getAttribute('data-mode') !== 'floating') return;
    const b = box(badge);
    if (!b) return;
    const isRight = (badge.getAttribute('data-position') || '').endsWith('right');
    const sameRow = (r) => r.top < b.bottom - 2 && r.bottom > b.top + 2;
    const midY = (b.top + b.bottom) / 2;
    const viewW = root.clientWidth || window.innerWidth;

    // Controls that sit in the badge row, with their own size and place.
    const natural = new Map();
    [...beside, ...row].forEach((el) => {
      const r = box(el);
      if (!r || !sameRow(r)) return;
      natural.set(el, r);
      overflow.set(el, el.scrollWidth - el.clientWidth);
    });
    // Left-to-right (or right-to-left when badge is on right), move colliding controls past it.
    const order = beside.filter((el) => natural.has(el))
      .sort((p, q) => (isRight
        ? natural.get(q).right - natural.get(p).right
        : natural.get(p).left - natural.get(q).left));
    const besideAll = () => {
      const moved = [];
      let edge = isRight ? b.left : b.right;
      order.forEach((el) => {
        const r = box(el);
        if (!r) return;
        const dy = midY - (r.top + r.bottom) / 2;
        if (isRight) {
          if (r.right <= edge - GAP + 0.5 || r.left >= b.right) return;
          shiftBy(el, (edge - GAP) - r.right, Math.abs(dy) <= 16 ? dy : 0);
          moved.push(el);
          edge = Math.min(edge, el.getBoundingClientRect().left);
          root.style.setProperty('--account-clear-left', `${Math.ceil(viewW - edge + GAP)}px`);
          return;
        }
        if (r.left >= edge + GAP - 0.5 || r.right <= b.left) return;
        shiftBeside(el, edge + GAP - r.left, Math.abs(dy) <= 16 ? dy : 0);
        moved.push(el);
        edge = Math.max(edge, el.getBoundingClientRect().right);
        root.style.setProperty('--account-clear-right', `${Math.ceil(edge + GAP)}px`);
      });
      return moved;
    };
    let inWay = besideAll();

    if (inWay.length && !rowFits(inWay, row, natural, b, viewW)) {
      let fits = false;
      if (compact) {
        inWay.forEach(restore);
        root.setAttribute('data-account-compact', '');
        // Smaller controls have their own natural size.
        [...beside, ...row].forEach((el) => {
          const r = natural.has(el) && box(el);
          if (!r) return;
          natural.set(el, r);
          overflow.set(el, el.scrollWidth - el.clientWidth);
        });
        inWay = besideAll();
        fits = rowFits(inWay, row, natural, b, viewW);
        if (!fits) {
          inWay.forEach(restore);
          root.removeAttribute('data-account-compact');
          [...beside, ...row].forEach((el) => {
            const r = natural.has(el) && box(el);
            if (!r) return;
            natural.set(el, r);
            overflow.set(el, el.scrollWidth - el.clientWidth);
          });
          inWay = besideAll();
        }
      }
      if (!fits) wrap(inWay, row, natural, b, viewW, isRight);
    }
    if (inWay.length) pushClear(push, [...beside, ...row].filter((el) => placed.has(el)));
    if (inWay.length === 0 && !root.hasAttribute('data-account-wrap')) {
      if (isRight) root.style.setProperty('--account-clear-left', `${Math.ceil(viewW - b.left + GAP)}px`);
      else root.style.setProperty('--account-clear-right', `${Math.ceil(b.right + GAP)}px`);
    }
    const topObstacles = [b, ...[...beside, ...row].filter((el) => placed.has(el)).map((el) => box(el)).filter(Boolean)];

    below.forEach((el) => {
      const r = box(el);
      if (!r) return;
      const off = flowOffset(el);
      const hitObs = topObstacles.filter((obs) =>
        r.left < obs.right + GAP && r.right > obs.left - GAP &&
        r.top + off < obs.bottom + GAP && r.bottom + off > obs.top
      );
      if (!hitObs.length) return;
      settleDown(el, Math.max(...hitObs.map((o) => o.bottom)) + GAP);
    });

    pad.forEach((el) => {
      const r = box(el);
      if (!r || !sameRow(r)) return;
      const cs = getComputedStyle(el);
      if (isRight) {
        if (r.right < b.left) return;
        const needR = r.right - (b.left - GAP) - px(cs.borderRightWidth);
        if (px(cs.paddingRight) >= needR) return;
        remember(el);
        el.style.setProperty('padding-right', `${needR}px`);
        return;
      }
      if (r.left > b.right) return;
      const need = b.right + GAP - r.left - px(cs.borderLeftWidth);
      if (px(cs.paddingLeft) >= need) return;
      remember(el);
      el.style.setProperty('padding-left', `${need}px`);
    });
  }

  // True when every control in the badge row keeps its size, stays on screen
  // and stays clear of the badge and of each other.
  function rowFits(moved, row, natural, b, viewW) {
    const all = [...moved, ...row.filter((el) => natural.has(el))];
    const rects = all.map((el) => box(el));
    for (let i = 0; i < all.length; i += 1) {
      const el = all[i];
      const r = rects[i];
      const n = natural.get(el);
      if (!r || !n) continue;
      if (r.width < minWidth(el, n) || r.right > viewW - 2 || r.left < 0) return false;
      if (el.tagName !== 'SELECT' && el.scrollWidth - el.clientWidth > (overflow.get(el) || 0) + 1) return false;
      if (hits(r, b, GAP / 2)) return false;
      for (let j = i + 1; j < all.length; j += 1) {
        if (rects[j] && hits(r, rects[j], GAP / 2)) return false;
      }
    }
    return true;
  }

  // Not enough room beside the badge: put the targets on a line under it,
  // 8px apart, never past the screen edge.
  function wrap(targets, row, natural, b, viewW, isRight) {
    targets.forEach(restore);
    root.setAttribute('data-account-wrap', '');
    if (isRight) root.style.setProperty('--account-clear-left', `${Math.ceil(viewW - b.left + GAP)}px`);
    else root.style.setProperty('--account-clear-right', `${Math.ceil(b.right + GAP)}px`);
    const stay = row.filter((el) => natural.has(el));
    const crowded = stay.filter((el) => {
      const r = box(el);
      const n = natural.get(el);
      return !r || r.width < minWidth(el, n) || r.right > viewW - 2 || r.left < 2 || hits(r, b, GAP / 2);
    });
    if (crowded.length) {
      root.style.removeProperty('--account-clear-right');
      root.style.removeProperty('--account-clear-left');
    }
    const moving = [...targets, ...crowded];
    const fixed = stay.filter((el) => !crowded.includes(el)).map(box).filter(Boolean);
    let y = b.bottom + GAP;
    let lineH = 0;
    if (isRight) {
      const minLeft = Math.max(viewW - b.right, GAP);
      let rx = b.right;
      moving.forEach((el) => {
        const r = box(el);
        if (!r) return;
        for (let guard = 0; guard < 20; guard += 1) {
          if (rx < b.right && rx - r.width < minLeft) {
            rx = b.right;
            y += lineH + GAP;
            lineH = 0;
          }
          const spot = { left: rx - r.width, right: rx, top: y, bottom: y + r.height };
          const block = fixed.find((f) => hits(spot, f, GAP));
          if (!block) break;
          rx = block.left - GAP;
        }
        shiftBy(el, (rx - r.width) - r.left, y - r.top);
        el.setAttribute('data-account-wrap', '');
        fixed.push({ left: rx - r.width, right: rx, top: y, bottom: y + r.height });
        rx -= r.width + GAP;
        lineH = Math.max(lineH, r.height);
      });
      return;
    }
    const maxRight = viewW - Math.max(b.left, GAP);
    let x = b.left;
    moving.forEach((el) => {
      const r = box(el);
      if (!r) return;
      for (let guard = 0; guard < 20; guard += 1) {
        if (x > b.left && x + r.width > maxRight) {
          x = b.left;
          y += lineH + GAP;
          lineH = 0;
        }
        const spot = { left: x, right: x + r.width, top: y, bottom: y + r.height };
        const block = fixed.find((f) => hits(spot, f, GAP));
        if (!block) break;
        x = block.right + GAP;
      }
      shiftBy(el, x - r.left, y - r.top);
      el.setAttribute('data-account-wrap', '');
      fixed.push({ left: x, right: x + r.width, top: y, bottom: y + r.height });
      x += r.width + GAP;
      lineH = Math.max(lineH, r.height);
    });
  }

  // Content that a moved control would now cover starts 8px under it instead.
  function pushClear(push, moved) {
    const rects = moved.map((el) => box(el)).filter(Boolean);
    if (!rects.length) return;
    push.forEach((el) => {
      const r = box(el, true);
      if (!r) return;
      const off = flowOffset(el);
      const over = rects.filter((m) => m.left < r.right && m.right > r.left && m.top < r.bottom + off);
      if (!over.length) return;
      settleDown(el, Math.max(...over.map((m) => m.bottom)) + GAP);
    });
  }

  // Add top margin until the element starts at y. Centred layouts move an
  // element by only part of its added margin, so it re-measures each time;
  // where margin cannot move it at all (a fixed grid track), it is translated.
  // The scroll offset is read with every measurement, because scroll anchoring can
  // change it as soon as the margin does.
  function settleDown(el, y) {
    const flowTop = () => {
      const r = box(el, true);
      return r ? r.top + flowOffset(el) : null;
    };
    const start = flowTop();
    if (start === null || y - start < 0.5) return;
    for (let i = 0; i < 4; i += 1) {
      const now = flowTop();
      const need = now === null ? 0 : y - now;
      if (need < 0.5) return;
      remember(el);
      el.style.setProperty('margin-top', `${px(getComputedStyle(el).marginTop) + need}px`);
    }
    const now = flowTop();
    if (now !== null && Math.abs(now - start) < 0.5) {
      const saved = placed.get(el);
      el.style.setProperty('margin-top', saved['margin-top'] || '');
      if (!saved['margin-top']) el.style.removeProperty('margin-top');
      shiftBy(el, 0, y - now);
    }
  }

  function start() {
    placeAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule).catch(() => {});
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('load', schedule);
    // Entrance animations end in a different place from where they start.
    document.addEventListener('animationend', schedule, true);
    window.addEventListener('archerlab:session', schedule);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', schedule);
    if (typeof MutationObserver === 'function') {
      bodyObserver = new MutationObserver((mutations) => {
        if (isPlacing) return;
        const relevant = mutations.some((m) => {
          const t = m.target;
          return !t || !t.closest || !t.closest('archerlab-account-portal');
        });
        if (relevant) schedule();
      });
      bodyObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'data-screen', 'data-state']
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
