import { LENIS_CONFIG } from '../design-system';

/**
 * Scroll smoothly to a DOM element, section ID, or pixel Y offset.
 * Always prefers the active global Lenis physics so every scroll across
 * Hero CTAs, Navbar, Footer, and ScrollToTop shares identical weight & glide.
 */
export const scrollToTarget = (target, { offset = 0, immediate = false } = {}) => {
  if (typeof window === 'undefined') return;

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const resolveElement = () => {
    if (typeof target === 'number') return null;
    if (typeof target === 'string') {
      const cleanId = target.startsWith('#') ? target.slice(1) : target;
      return document.getElementById(cleanId);
    }
    return target instanceof HTMLElement ? target : null;
  };

  if (window.__lenis) {
    if (typeof target === 'number') {
      window.__lenis.scrollTo(target, { immediate: immediate || prefersReduced });
      return;
    }
    const el = resolveElement();
    if (el) {
      window.__lenis.scrollTo(el, {
        offset,
        immediate: immediate || prefersReduced,
        duration: LENIS_CONFIG.global.duration,
        easing: LENIS_CONFIG.global.easing,
      });
    }
    return;
  }

  // Native fallback when Lenis is inactive (e.g., reduced-motion)
  if (typeof target === 'number') {
    window.scrollTo({
      top: target,
      behavior: immediate || prefersReduced ? 'auto' : 'smooth',
    });
    return;
  }

  const el = resolveElement();
  if (el) {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({
      top,
      behavior: immediate || prefersReduced ? 'auto' : 'smooth',
    });
  }
};

/**
 * Scroll cleanly to a section ID on the Home route ('/'), navigating there
 * automatically with state when triggered from a sub-page (/more-about, /downloads, etc.).
 */
export const scrollToSection = (sectionId, navigate, offset = 0) => {
  if (typeof window === 'undefined') return;

  if (window.location.pathname !== '/') {
    if (typeof navigate === 'function') {
      navigate('/', {
        state: {
          scrollTo: sectionId,
          scrollOffset: offset,
        },
      });
    }
    return;
  }

  scrollToTarget(sectionId, { offset });
};
