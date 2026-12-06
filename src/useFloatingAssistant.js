import { useEffect, useRef } from 'react';

const positionKey = 'igo-ask-launcher-position-v1';
const margin = 12;
const gap = 6;
const dragThreshold = 8;
// Focusable lists and tab panels are reading surfaces, not individual controls.
const controls = [
  'button', 'a[href]', 'input:not([type="hidden"])', 'select', 'textarea', 'summary',
  '[contenteditable]:not([contenteditable="false"])',
  ...['button', 'link', 'tab', 'checkbox', 'radio', 'switch', 'menuitem', 'slider', 'combobox', 'textbox']
    .map(role => '[role="' + role + '"]'),
].join(', ');
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const edges = ['right', 'left', 'bottom', 'top'];
const isSide = edge => edge === 'left' || edge === 'right';
const fraction = (n, max) => (clamp(n, margin, max) - margin) / Math.max(1, max - margin);

function dockNearest(x, y, { maxX, maxY }) {
  x = clamp(x, margin, maxX);
  y = clamp(y, margin, maxY);
  const distances = { right: maxX - x, left: x - margin, bottom: maxY - y, top: y - margin };
  const edge = edges.reduce((nearest, option) => distances[option] < distances[nearest] ? option : nearest);
  return { edge, along: isSide(edge) ? fraction(y, maxY) : fraction(x, maxX) };
}

function nearestClearOffset(intervals, preferred, size, max) {
  intervals.sort((a, b) => a[0] - b[0]);
  let before = preferred;
  let after = preferred;
  for (let i = intervals.length - 1; i >= 0; i--) {
    const [start, end] = intervals[i];
    if (end + gap > before && start - gap < before + size) before = start - gap - size;
  }
  for (const [start, end] of intervals) {
    if (end + gap > after && start - gap < after + size) after = end + gap;
  }
  const beforeValid = before >= margin;
  const afterValid = after <= max;
  if (!beforeValid && !afterValid) return null;
  return beforeValid && (!afterValid || preferred - before <= after - preferred) ? before : after;
}

function loadPosition() {
  try {
    const pos = JSON.parse(localStorage.getItem(positionKey));
    if (edges.includes(pos?.edge) && Number.isFinite(pos.along)) {
      return { edge: pos.edge, along: clamp(pos.along, 0, 1) };
    }
    // Convert any location saved before the launcher snapped to edges.
    if (Number.isFinite(pos?.x) && Number.isFinite(pos?.y)) {
      return { x: clamp(pos.x, 0, 1), y: clamp(pos.y, 0, 1) };
    }
  } catch { /* A blocked or invalid value falls back to the default corner. */ }
  return null;
}

function savePosition(pos) {
  try {
    if (pos) localStorage.setItem(positionKey, JSON.stringify(pos));
    else localStorage.removeItem(positionKey);
  } catch { /* Dragging still works in the current page. */ }
}

export function useFloatingAssistant(workspaceRoot, launcherRef, enabled) {
  const position = useRef(undefined);
  const suppressClick = useRef(false);

  useEffect(() => {
    const launcher = launcherRef.current;
    const main = workspaceRoot?.querySelector('.main');
    if (!enabled || !launcher || !main) return undefined;
    if (position.current === undefined) position.current = loadPosition();

    let frame = 0;
    let dx = 0;
    let dy = 0;
    let drag = null;

    const geometry = () => {
      const rect = launcher.getBoundingClientRect();
      return {
        rect,
        x: rect.left - dx,
        y: rect.top - dy,
        maxX: Math.max(margin, document.documentElement.clientWidth - margin - rect.width),
        maxY: Math.max(margin, window.innerHeight - margin - rect.height),
      };
    };

    const place = (x, y, base) => {
      dx = x - base.x;
      dy = y - base.y;
      launcher.style.setProperty('--igo-ai-dx', dx + 'px');
      launcher.style.setProperty('--igo-ai-dy', dy + 'px');
    };

    const remember = pos => {
      position.current = pos;
      savePosition(pos);
    };

    const update = () => {
      frame = 0;
      if (drag?.moved) return;
      const base = geometry();
      const { width, height } = base.rect;
      const saved = position.current;
      if (saved && !saved.edge) {
        remember(dockNearest(margin + saved.x * (base.maxX - margin), margin + saved.y * (base.maxY - margin), base));
      }
      const pos = position.current;
      const edge = pos?.edge || 'right';
      const side = isSide(edge);
      const x = !pos ? base.x : side
        ? (edge === 'left' ? margin : base.maxX)
        : margin + pos.along * (base.maxX - margin);
      const y = !pos ? base.y : side
        ? margin + pos.along * (base.maxY - margin)
        : (edge === 'top' ? margin : base.maxY);

      // Keep controls tappable by sliding along the chosen edge. If that entire
      // edge is blocked, use the nearest clear edge until the page moves.
      const boxes = [];
      for (const el of main.querySelectorAll(controls)) {
        if (el.matches(':disabled, [aria-disabled="true"]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height && r.bottom > 0 && r.top < window.innerHeight
          && r.right > 0 && r.left < document.documentElement.clientWidth
          && getComputedStyle(el).visibility === 'visible') boxes.push(r);
      }
      const clearPoint = (candidate, left, top) => {
        const vertical = isSide(candidate);
        const intervals = boxes.filter(r => vertical
          ? r.right + gap > left && r.left - gap < left + width
          : r.bottom + gap > top && r.top - gap < top + height
        ).map(r => vertical ? [r.top, r.bottom] : [r.left, r.right]);
        const offset = nearestClearOffset(intervals, vertical ? top : left,
          vertical ? height : width, vertical ? base.maxY : base.maxX);
        return offset === null ? null : vertical ? [left, offset] : [offset, top];
      };
      let clear = clearPoint(edge, x, y);
      if (!clear) {
        let nearest = Infinity;
        for (const candidate of edges) {
          if (candidate === edge) continue;
          const left = candidate === 'left' ? margin : candidate === 'right' ? base.maxX : clamp(x, margin, base.maxX);
          const top = candidate === 'top' ? margin : candidate === 'bottom' ? base.maxY : clamp(y, margin, base.maxY);
          const point = clearPoint(candidate, left, top);
          const distance = point ? Math.hypot(point[0] - x, point[1] - y) : Infinity;
          if (distance < nearest) {
            nearest = distance;
            clear = point;
          }
        }
      }
      launcher.toggleAttribute('data-igo-ai-no-clearance', !clear);
      place(clear?.[0] ?? x, clear?.[1] ?? y, base);
    };

    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onDown = event => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      suppressClick.current = false;
      const rect = launcher.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
    };
    const onMove = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const deltaX = event.clientX - drag.x;
      const deltaY = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(deltaX, deltaY) < dragThreshold) return;
      if (!drag.moved) launcher.setPointerCapture(event.pointerId);
      drag.moved = true;
      suppressClick.current = true;
      const base = geometry();
      place(clamp(drag.left + deltaX, margin, base.maxX), clamp(drag.top + deltaY, margin, base.maxY), base);
    };
    const onEnd = event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.moved && event.type === 'pointerup') {
        const base = geometry();
        remember(dockNearest(base.rect.left, base.rect.top, base));
      }
      drag = null;
      schedule();
    };
    const onKey = event => {
      const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom' }[event.key];
      if (!direction && event.key !== 'Home') return;
      event.preventDefault();
      if (event.key === 'Home') remember(null);
      else {
        const base = geometry();
        const edge = position.current?.edge || 'right';
        const side = isSide(edge);
        const slide = side !== isSide(direction);
        const nextEdge = slide ? edge : direction;
        const nextSide = isSide(nextEdge);
        const step = slide ? (direction === 'left' || direction === 'top' ? -24 : 24) : 0;
        remember({
          edge: nextEdge,
          along: nextSide
            ? fraction(base.rect.top + step, base.maxY)
            : fraction(base.rect.left + step, base.maxX),
        });
      }
      schedule();
    };

    const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onEnd,
      pointercancel: onEnd, lostpointercapture: onEnd, keydown: onKey };
    Object.entries(listeners).forEach(([event, fn]) => launcher.addEventListener(event, fn));
    const changes = new MutationObserver(schedule);
    changes.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'disabled', 'aria-disabled', 'contenteditable', 'role'] });
    const sizes = new ResizeObserver(schedule);
    sizes.observe(main);
    sizes.observe(launcher);
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      sizes.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      Object.entries(listeners).forEach(([event, fn]) => launcher.removeEventListener(event, fn));
      launcher.style.removeProperty('--igo-ai-dx');
      launcher.style.removeProperty('--igo-ai-dy');
      launcher.removeAttribute('data-igo-ai-no-clearance');
    };
  }, [workspaceRoot, launcherRef, enabled]);

  return suppressClick;
}
