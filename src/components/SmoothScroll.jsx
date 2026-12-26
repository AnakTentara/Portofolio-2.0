import React, { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LENIS_CONFIG } from '../design-system';

gsap.registerPlugin(ScrollTrigger);

/**
 * Global smooth scroll — Lenis.
 *
 * Config centralised in design-system.js → LENIS_CONFIG.global.
 * Modal uses LENIS_CONFIG.modal via useScopedLenis hook.
 *
 * - `syncTouch: false`  → touch on mobile stays native (not sticky)
 * - easing from design-system ensures global & modal feel identical
 * - Synced to GSAP ScrollTrigger so reveal animations work
 */
const SmoothScroll = () => {
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const lenis = new Lenis(LENIS_CONFIG.global);

    // Expose globally so modal / other components can stop/start
    window.__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const raf = (time) => { lenis.raf(time * 1000); };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      window.__lenis = null;
      lenis.destroy();
    };
  }, []);

  return null;
};

export default SmoothScroll;
