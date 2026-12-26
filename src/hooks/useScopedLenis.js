import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { LENIS_CONFIG } from '../design-system';

/**
 * useScopedLenis
 * ──────────────────────────────────────────────────────────────
 * Mounts an independent Lenis smooth-scroll instance onto a scrollable
 * container (e.g. Modal body) using the EXACT global weight & easing curve
 * (`LENIS_CONFIG.modal` in design-system.js).
 *
 * Handles:
 *  - Dynamic content height changes via ResizeObserver (built into Lenis + post-enter resize)
 *  - Immediate scroll reset when switching items (`resetKey`)
 *  - Smooth weighted keyboard scrolling (ArrowUp/Down, PageUp/Down, Space, Home/End)
 *  - Reduced motion fallback (prefers-reduced-motion)
 *  - Overscroll containment (`overscroll: false` stops wheel bubbling cleanly)
 *
 * @param {React.RefObject} wrapperRef   - scrollable container (`overflow-y-auto`)
 * @param {React.RefObject} contentRef   - inner content wrapper inside `wrapperRef`
 * @param {boolean}         active       - activate only while modal/pane is mounted
 * @param {string|number}   resetKey     - resets scroll to top cleanly when item changes
 * @param {object}          overrides    - optional overrides to LENIS_CONFIG.modal
 */
const useScopedLenis = (
  wrapperRef,
  contentRef,
  active = true,
  resetKey = null,
  overrides = {}
) => {
  const lenisRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let lenisInstance = null;
    let settleTimer = null;

    const frame = requestAnimationFrame(() => {
      const wrapper = wrapperRef.current;
      const content = contentRef.current;
      if (!wrapper || !content) return;

      lenisInstance = new Lenis({
        ...LENIS_CONFIG.modal,
        ...overrides,
        wrapper,
        content,
      });

      lenisRef.current = lenisInstance;

      // Re-measure dimensions after modal entrance scale animation completes
      settleTimer = setTimeout(() => {
        lenisInstance?.resize();
      }, 380);
    });

    const handleKeyDown = (e) => {
      const wrapper = wrapperRef.current;
      const lenis = lenisRef.current;
      if (!wrapper || !lenis || !active) return;

      // Do not hijack keys while user is typing in an input/textarea
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;

      const viewH = wrapper.clientHeight || 400;
      const stepMap = {
        ArrowDown: 110,
        ArrowUp: -110,
        PageDown: viewH * 0.85,
        PageUp: -viewH * 0.85,
        ' ': e.shiftKey ? -viewH * 0.85 : viewH * 0.85,
      };

      if (e.key === 'Home') {
        e.preventDefault();
        lenis.scrollTo(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        lenis.scrollTo(lenis.limit);
      } else if (stepMap[e.key] !== undefined) {
        e.preventDefault();
        const next = Math.min(Math.max(lenis.targetScroll + stepMap[e.key], 0), lenis.limit);
        lenis.scrollTo(next);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (lenisInstance) {
        lenisInstance.destroy();
      }
      lenisRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Reset scroll cleanly to top whenever item changes (e.g. different project opened)
  useEffect(() => {
    if (!active) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
      lenisRef.current.resize();
    } else if (wrapperRef.current) {
      wrapperRef.current.scrollTop = 0;
    }
  }, [active, resetKey, wrapperRef]);

  return lenisRef;
};

export default useScopedLenis;
