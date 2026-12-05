import { useEffect, useRef } from 'react';

const positionKey = 'igo-ask-launcher-position-v1';
const margin = 12;
const gap = 6;
const dragThreshold = 8;
const controls = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex="0"]';
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function loadPosition() {
  try {
    const pos = JSON.parse(localStorage.getItem(positionKey));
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

    const remember = (x, y, base) => {
      position.current = {
        x: (clamp(x, margin, base.maxX) - margin) / Math.max(1, base.maxX - margin),
        y: (clamp(y, margin, base.maxY) - margin) / Math.max(1, base.maxY - margin),
      };
      savePosition(position.current);
    };

    const update = () => {
      frame = 0;
      if (drag?.moved) return;
      const base = geometry();
      const { width, height } = base.rect;
      const pos = position.current;
      const x = pos ? margin + pos.x * (base.maxX - margin) : base.x;
      const y = pos ? margin + pos.y * (base.maxY - margin) : base.y;
      const boxes = Array.from(main.querySelectorAll(controls), el => el.getBoundingClientRect())
        .filter(r => r.width && r.height && r.bottom > 0 && r.top < window.innerHeight
          && r.right + gap > x && r.left - gap < x + width)
        .sort((a, b) => a.top - b.top);
      let above = y;
      let below = y;
      for (let i = boxes.length - 1; i >= 0; i--) {
        const r = boxes[i];
        if (r.bottom + gap > above && r.top - gap < above + height) above = r.top - gap - height;
      }
      for (const r of boxes) {
        if (r.bottom + gap > below && r.top - gap < below + height) below = r.bottom + gap;
      }
      const canGoAbove = above >= margin;
      const canGoBelow = below <= base.maxY;
      const clear = canGoAbove || canGoBelow;
      const bestY = canGoAbove && (!canGoBelow || y - above <= below - y) ? above : below;
      launcher.toggleAttribute('data-igo-ai-no-clearance', !clear);
      place(x, clear ? bestY : y, base);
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
        remember(base.rect.left, base.rect.top, base);
      }
      drag = null;
      schedule();
    };
    const onKey = event => {
      const base = geometry();
      let { left, top } = base.rect;
      if (event.key === 'ArrowLeft') left -= 24;
      else if (event.key === 'ArrowRight') left += 24;
      else if (event.key === 'ArrowUp') top -= 24;
      else if (event.key === 'ArrowDown') top += 24;
      else if (event.key !== 'Home') return;
      event.preventDefault();
      if (event.key === 'Home') {
        position.current = null;
        savePosition(null);
      } else {
        remember(left, top, base);
      }
      schedule();
    };

    const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onEnd,
      pointercancel: onEnd, lostpointercapture: onEnd, keydown: onKey };
    Object.entries(listeners).forEach(([event, fn]) => launcher.addEventListener(event, fn));
    const changes = new MutationObserver(schedule);
    changes.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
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
