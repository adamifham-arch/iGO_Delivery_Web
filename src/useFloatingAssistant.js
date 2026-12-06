import { useEffect, useRef } from 'react';

const positionKey = 'igo-ask-launcher-position-v1';
const margin = 12;
const dragThreshold = 8;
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
    if (!enabled || !launcher || !workspaceRoot) return undefined;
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
      place(x, y, base);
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
    const sizes = new ResizeObserver(schedule);
    sizes.observe(launcher);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      window.removeEventListener('resize', schedule);
      Object.entries(listeners).forEach(([event, fn]) => launcher.removeEventListener(event, fn));
      launcher.style.removeProperty('--igo-ai-dx');
      launcher.style.removeProperty('--igo-ai-dy');
    };
  }, [workspaceRoot, launcherRef, enabled]);

  return suppressClick;
}
