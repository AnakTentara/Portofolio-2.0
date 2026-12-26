import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import useScopedLenis from '../../hooks/useScopedLenis';
import { EASING, FONT, GLASS, Z } from '../../design-system';

/**
 * Universal Liquid Glass Modal — Ecosystem-unified dialog primitive.
 *
 * Connected to:
 *  - Global Lenis lock (`window.__lenis.stop()/start()`) + scrollbar-width compensation
 *  - Scoped Lenis weighted inertia (`useScopedLenis`) inside scrollable content body
 *  - `design-system.js` tokens (Fibonacci spacing, Golden Ratio line-height, Z scale, GLASS)
 *  - Accessibility: role="dialog", aria-modal, aria-labelledby, Escape & backdrop close
 *
 * Structure:
 *  1. Fixed Header (optional icon, consistent font-heading title, badge, Thumb-Theory close btn)
 *  2. Scrollable Content Body (scoped Lenis weighted smooth scroll + .modal-scroll)
 *  3. Optional Fixed Footer (Thumb-Theory >=44px persistent actions)
 */
const Modal = ({
  isOpen,
  onClose,
  title,
  icon: Icon,
  badge,
  footer,
  resetKey,
  maxWidthClass = 'max-w-2xl',
  showCloseButton = true,
  closeOnBackdrop = true,
  contentClassName = '',
  children,
}) => {
  const scrollWrapRef = useRef(null);
  const scrollContentRef = useRef(null);
  const titleId = useId();

  // Attach global-matched heavy-liquid smooth scroll to the modal body
  useScopedLenis(scrollWrapRef, scrollContentRef, isOpen, resetKey);

  // Full background scroll lock + scrollbar compensation + Escape key
  useEffect(() => {
    if (!isOpen) return undefined;

    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevBodyOverflow = bodyEl.style.overflow;
    const prevBodyPadding = bodyEl.style.paddingRight;

    const scrollbarGap = window.innerWidth - htmlEl.clientWidth;
    htmlEl.style.overflow = 'hidden';
    bodyEl.style.overflow = 'hidden';
    if (scrollbarGap > 0) bodyEl.style.paddingRight = `${scrollbarGap}px`;

    if (window.__lenis) window.__lenis.stop();

    if (scrollWrapRef.current) {
      scrollWrapRef.current.scrollTop = 0;
      scrollWrapRef.current.focus({ preventScroll: true });
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (scrollWrapRef.current && scrollWrapRef.current.contains(e.target)) return;
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });

    return () => {
      htmlEl.style.overflow = prevHtmlOverflow;
      bodyEl.style.overflow = prevBodyOverflow;
      bodyEl.style.paddingRight = prevBodyPadding;
      window.removeEventListener('keydown', handleKeyDown);
      if (window.__lenis) window.__lenis.start();
    };
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="unified-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
          className="fixed inset-0 flex items-center justify-center p-3 sm:p-5 md:p-8 overscroll-contain"
          style={{ zIndex: Z.modal }}
          onClick={closeOnBackdrop ? onClose : undefined}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
        >
          {/* Layered radial backdrop blur */}
          <div
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(2,6,23,0.62), rgba(2,6,23,0.88))',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          />

          {/* 3-Zone Liquid Glass Dialog Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 21 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 21 }}
            transition={EASING.modalIn}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full ${maxWidthClass} max-h-[88vh] flex flex-col border overflow-hidden`}
            style={{
              background: GLASS.modal.background,
              borderColor: GLASS.modal.border,
              boxShadow: GLASS.modal.shadow,
              borderRadius: GLASS.modal.radius,
            }}
          >
            {/* Top specular rim highlight */}
            <div
              className="absolute top-0 left-8 right-8 h-[1px] rounded-full pointer-events-none z-10"
              style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.24), transparent)' }}
            />

            {/* ═══ ZONE 1: FIXED HEADER ═══ */}
            {(title || Icon || showCloseButton) && (
              <>
                <div className="relative shrink-0 flex items-center justify-between gap-[13px] px-[21px] md:px-[34px] py-[13px] md:py-[21px] z-20">
                  <div className="flex items-center gap-[13px] flex-1 min-w-0">
                    {Icon && (
                      <div className="w-[34px] h-[34px] rounded-[10px] bg-primary/10 border border-primary/20 text-primary-400 flex items-center justify-center shrink-0">
                        <Icon size={16} />
                      </div>
                    )}

                    <div className="min-w-0">
                      {title && (
                        <h3
                          id={titleId}
                          className="modal-title text-base sm:text-lg md:text-xl font-bold text-white tracking-tight leading-snug line-clamp-2"
                          style={{ fontFamily: FONT.heading }}
                        >
                          {title}
                        </h3>
                      )}
                      {badge}
                    </div>
                  </div>

                  {showCloseButton && onClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close modal"
                      className="w-[40px] h-[40px] flex items-center justify-center rounded-full bg-white/[0.08] border border-white/[0.14] text-slate-300 hover:text-white hover:bg-white/[0.16] hover:scale-105 active:scale-90 transition-all duration-200 cursor-pointer shrink-0"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <div className="shrink-0 mx-[21px] md:mx-[34px] h-[1px] bg-white/[0.08]" />
              </>
            )}

            {/* ═══ ZONE 2: SCOPED LENIS SCROLLABLE CONTENT ═══ */}
            <div
              ref={scrollWrapRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll focus:outline-none ${contentClassName}`}
              style={{ WebkitOverflowScrolling: 'touch' }}
              tabIndex={-1}
            >
              <div ref={scrollContentRef}>{children}</div>
            </div>

            {/* ═══ ZONE 3: FIXED FOOTER (Optional) ═══ */}
            {footer && (
              <div className="shrink-0 px-[21px] md:px-[34px] py-[13px] md:py-[21px] border-t border-white/[0.08] bg-[#0A0F1D]/90 backdrop-blur-md z-20">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Modal;
