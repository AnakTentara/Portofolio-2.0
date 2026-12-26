/**
 * ============================================================
 * HAIKALDEV 3.0 — DESIGN SYSTEM & ECOSYSTEM SINGLE SOURCE
 * ============================================================
 * Centralises tokens, typography rules, Lenis physics, API config,
 * and shared site constants so Navbar, Modals, Home sections, and
 * all sub-pages behave as ONE cohesive system.
 * ============================================================
 */

/* ──────────────────────────────────────────────
   FIBONACCI SPACING SEQUENCE (px)
   ────────────────────────────────────────────── */
export const FIB = {
  2: 2,
  3: 3,
  5: 5,
  8: 8,
  13: 13,
  21: 21,
  34: 34,
  55: 55,
  89: 89,
  144: 144,
};

/* ──────────────────────────────────────────────
   GOLDEN RATIO TYPOGRAPHY
   ────────────────────────────────────────────── */
export const TYPE = {
  xs: 10,
  sm: 13,
  base: 16,
  md: 18,
  lg: 21,
  xl: 26,
  '2xl': 34,
  '3xl': 55,
  lineHeight: {
    tight: 1.05,
    snug: 1.3,
    golden: 1.618,
    loose: 1.8,
  },
};

/* ──────────────────────────────────────────────
   FONT FAMILIES
   Mirrors CSS variables --font-heading / --font-body
   ────────────────────────────────────────────── */
export const FONT = {
  heading: 'var(--font-heading, Archivo, sans-serif)',
  body:    'var(--font-body, "Space Grotesk", sans-serif)',
  mono:    'JetBrains Mono, monospace',
};

/* ──────────────────────────────────────────────
   ANIMATION EASINGS
   Shared between Lenis, Framer Motion, and CSS transitions
   ────────────────────────────────────────────── */
export const EASING = {
  // Exponential decay — identical heavy-liquid curve for page & modals
  outExpo: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  outExpoBezier: [0.16, 1, 0.3, 1],
  cubicOut: [0.22, 1, 0.36, 1],

  spring: {
    soft:   { type: 'spring', stiffness: 200, damping: 20 },
    medium: { type: 'spring', stiffness: 300, damping: 25 },
    snappy: { type: 'spring', stiffness: 400, damping: 15 },
    modal:  { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },

  modalIn:  { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  modalOut: { duration: 0.22, ease: [0.4, 0, 1, 1] },
};

/* ──────────────────────────────────────────────
   LENIS CONFIG — unified physics globally & inside modals
   Both share exact same `duration` + `outExpo` inertia curve so
   popup scrolling has the same "licin & agak berat" weight as page scroll.
   ────────────────────────────────────────────── */
export const LENIS_CONFIG = {
  global: {
    duration: 1.15,
    easing: EASING.outExpo,
    smoothWheel: true,
    syncTouch: false,      // keep mobile touch native & crisp
    wheelMultiplier: 1,
    touchMultiplier: 1.5,
    overscroll: true,
  },

  modal: {
    duration: 1.15,        // identical weight & glide to global Lenis
    easing: EASING.outExpo,
    smoothWheel: true,
    syncTouch: false,      // native touch inside mobile modal (never sticky)
    wheelMultiplier: 0.95, // gently calibrated for bounded dialog viewport
    touchMultiplier: 1.2,
    overscroll: false,     // contain overscroll strictly inside modal
    autoRaf: true,
    autoResize: true,
  },
};

/* ──────────────────────────────────────────────
   Z-INDEX SCALE
   ────────────────────────────────────────────── */
export const Z = {
  base: 0,
  raised: 10,
  dropdown: 100,
  sticky: 200,
  navbar: 300,
  modalBackdrop: 9980,
  modal: 9990,
  toast: 9999,
};

/* ──────────────────────────────────────────────
   SURFACE & GLASS TOKENS
   ────────────────────────────────────────────── */
export const GLASS = {
  blur: 'blur(12px) saturate(165%)',
  blurHeavy: 'blur(20px) saturate(180%)',
  modal: {
    background: 'linear-gradient(168deg, #111B30 0%, #0B1120 50%, #0A0F1D 100%)',
    border: 'rgba(255,255,255,0.12)',
    shadow: '0 40px 120px -20px rgba(0,0,0,0.85)',
    radius: '21px',
  },
};

/* ──────────────────────────────────────────────
   THUMB THEORY TOUCH TARGETS & BREAKPOINTS
   ────────────────────────────────────────────── */
export const THUMB = {
  min: 44,
  comfortable: 55,
};

export const BP = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

/* ──────────────────────────────────────────────
   SITE ECOSYSTEM CONSTANTS
   Single source for API base, experience year, & image metadata
   ────────────────────────────────────────────── */
export const SITE = {
  birthDate: { year: 2008, month: 10, day: 25 },
  getAge: (now = new Date()) => {
    const { year, month, day } = SITE.birthDate;
    let age = now.getFullYear() - year;
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    if (currentMonth < month || (currentMonth === month && currentDay < day)) {
      age -= 1;
    }
    return age;
  },
  codingStartYear: 2019,
  getYearsExperience: () => new Date().getFullYear() - 2019,
  getApiBase: () => {
    if (typeof window === 'undefined') return 'https://be.haikaldev.my.id/api';
    return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? 'http://localhost:25099/api'
      : 'https://be.haikaldev.my.id/api';
  },
};

/* Intrinsic image dimensions for zero-CLS aspect hints */
export const IMAGE_DIMS = {
  avatar: { width: 1280, height: 1280 },
  logo: { width: 1080, height: 1080 },
  projectWide: { width: 1366, height: 653 },
  projectSquare: { width: 1254, height: 1254 },
  projectEcosystem: { width: 1831, height: 876 },
  projectOkiru: { width: 960, height: 593 },
  youtubeThumb: { width: 480, height: 360 },
};
