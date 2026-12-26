import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { scrollToTarget } from '../utils/scrollToSection';
import { EASING } from '../design-system';

/**
 * Tombol kembali ke atas dengan cincin progress 360° realtime.
 * Pakai ref langsung ke SVG tanpa rAF delay atau CSS transition, + terhubung ke Lenis.
 */
const ScrollToTop = () => {
  const [isVisible, setIsVisible] = useState(false);
  const ringRef = useRef(null);
  const pctRef = useRef(0);

  // Geometri ring
  const SIZE = 56;
  const STROKE = 2.5;
  const R = (SIZE - STROKE) / 2;
  const CIRC = 2 * Math.PI * R;

  const updateProgress = useCallback(() => {
    const scrollY = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const pct = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0;
    pctRef.current = pct;

    if (ringRef.current) {
      ringRef.current.style.strokeDashoffset = String(CIRC * (1 - pct));
    }

    const shouldShow = scrollY > 300;
    setIsVisible((prev) => (prev === shouldShow ? prev : shouldShow));
  }, [CIRC]);

  // Sinkronkan offset persis saat tombol baru mount
  useEffect(() => {
    if (isVisible && ringRef.current) {
      ringRef.current.style.strokeDashoffset = String(CIRC * (1 - pctRef.current));
    }
  }, [isVisible, CIRC]);

  useEffect(() => {
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [updateProgress]);

  const scrollToTop = () => {
    scrollToTarget(0);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.6, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 16 }}
          transition={EASING.modalIn}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={scrollToTop}
          className="fixed bottom-[21px] right-[21px] z-[99] cursor-pointer w-14 h-14 flex items-center justify-center group"
          aria-label="Scroll to top"
          title="Back to top"
        >
          {/* Progress ring realtime — no CSS transition, direct DOM */}
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="absolute inset-0 -rotate-90"
          >
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke="rgba(148,163,184,0.25)"
              strokeWidth={STROKE}
            />
            <circle
              ref={ringRef}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke="url(#scrollTopGradient)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              style={{ strokeDashoffset: CIRC * (1 - pctRef.current) }}
            />
            <defs>
              <linearGradient id="scrollTopGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="55%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
            </defs>
          </svg>

          {/* Tombol inti — glass bulat */}
          <div className="relative w-11 h-11 rounded-full flex items-center justify-center bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/70 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 shadow-[0_8px_32px_rgba(0,0,0,0.18)] group-hover:shadow-[0_12px_40px_rgba(99,102,241,0.28)] transition-shadow">
            <ArrowUp size={17} />
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
};

export default ScrollToTop;
