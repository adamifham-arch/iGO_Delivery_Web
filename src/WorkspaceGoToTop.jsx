import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const visibleFor = 3000;
const minOffset = 36;
const reversalDistance = 6;

export default function WorkspaceGoToTop() {
  const [visible, setVisible] = useState(false);
  const buttonRef = useRef(null);
  const hideRef = useRef(null);
  const scrollersRef = useRef([]);

  useEffect(() => {
    const main = document.querySelector('.app > .main');
    const scrollers = [
      document.scrollingElement,
      main,
      main?.querySelector(':scope > .content'),
    ].filter(Boolean);
    scrollersRef.current = scrollers;
    const positions = new Map(scrollers.map(item => [item, {
      last: Math.max(0, item.scrollTop), peak: 0, armed: false,
    }]));
    let timeout;

    const hide = () => {
      window.clearTimeout(timeout);
      setVisible(false);
    };
    hideRef.current = () => {
      for (const state of positions.values()) state.armed = false;
      hide();
    };

    const onScroll = event => {
      const target = event.target === window || event.target === document
        ? document.scrollingElement : event.target;
      const state = positions.get(target);
      if (!state) return;
      const y = Math.max(0, target.scrollTop);
      const previous = state.last;
      state.last = y;
      if (y > previous) {
        state.armed = true;
        state.peak = y;
        hide();
      } else if (y < minOffset) {
        state.armed = false;
        hide();
      } else if (state.armed && state.peak - y >= reversalDistance) {
        state.armed = false;
        window.clearTimeout(timeout);
        setVisible(true);
        timeout = window.setTimeout(hide, visibleFor);
      }
    };

    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.clearTimeout(timeout);
      hideRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!visible) return;
    const button = buttonRef.current;
    const assistant = document.querySelector('.igo-ai-workspace-container .igo-ai-launcher');
    if (!button || !assistant) return;
    const top = button.getBoundingClientRect();
    const other = assistant.getBoundingClientRect();
    if (top.left < other.right && other.left < top.right && top.top < other.bottom && other.top < top.bottom) {
      button.classList.add('workspace-go-to-top-bottom');
    }
  }, [visible]);

  if (!visible) return null;
  return (
    <button ref={buttonRef} type="button" className="secondary-btn workspace-go-to-top" onClick={() => {
      hideRef.current?.();
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
      scrollersRef.current.forEach(item => item.scrollTo({ top: 0, behavior }));
    }}>
      <span aria-hidden="true">↑</span> Go to top
    </button>
  );
}
