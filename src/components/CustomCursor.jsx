import React, { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring, AnimatePresence } from 'framer-motion';

const CustomCursor = () => {
  const [isHoveringClickable, setIsHoveringClickable] = useState(false);
  const [cursorState, setCursorState] = useState('hidden'); // 'hidden' | 'mouse'
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const springConfig = { damping: 40, stiffness: 400, mass: 0.4 };
  const cursorX = useSpring(mouseX, springConfig);
  const cursorY = useSpring(mouseY, springConfig);

  useEffect(() => {
    const isCoarsePrimary = window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(any-pointer: fine)').matches;
    if (isCoarsePrimary) {
      setIsTouchDevice(true);
      return undefined;
    }

    const handleMouseMove = (e) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setCursorState((prev) => (prev === 'mouse' ? prev : 'mouse'));
    };

    const handleMouseLeave = () => setCursorState('hidden');
    const handleMouseEnter = () => setCursorState('mouse');

    const handleMouseOver = (e) => {
      const target = e.target;
      const isClickable = !!(
        target.tagName === 'A' ||
        target.tagName === 'BUTTON' ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.closest('a, button, [role="button"], .cursor-pointer')
      );
      setIsHoveringClickable((prev) => (prev === isClickable ? prev : isClickable));
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);
    window.addEventListener('mouseover', handleMouseOver, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
      window.removeEventListener('mouseover', handleMouseOver);
    };
  }, [mouseX, mouseY]);

  if (isTouchDevice) return null;

  const isMouseVisible = cursorState === 'mouse';

  return (
    <>
      {/* ── Mouse: Sleek center dot — ikut membesar saat hover klik ── */}
      <AnimatePresence>
        {isMouseVisible && (
          <motion.div
            key="mouse-dot"
            className="fixed top-0 left-0 w-2 h-2 rounded-full bg-white z-[9999] pointer-events-none mix-blend-difference"
            style={{
              x: mouseX,
              y: mouseY,
              translateX: '-50%',
              translateY: '-50%',
            }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{
              opacity: 1,
              scale: isHoveringClickable ? 0.5 : 1,
            }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          />
        )}
      </AnimatePresence>

      {/* ── Mouse: Outer glare ring — GPU transform scale instead of layout width/height ── */}
      <AnimatePresence>
        {isMouseVisible && (
          <motion.div
            key="mouse-ring"
            className="fixed top-0 left-0 w-12 h-12 rounded-full border z-[9998] pointer-events-none"
            style={{
              x: cursorX,
              y: cursorY,
              translateX: '-50%',
              translateY: '-50%',
              borderColor: isHoveringClickable ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.28)',
            }}
            initial={{ opacity: 0, scale: 0.25 }}
            animate={{
              opacity: 1,
              scale: isHoveringClickable ? 1 : 0.5,
              backgroundColor: isHoveringClickable ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0)',
            }}
            exit={{ opacity: 0, scale: 0.25 }}
            transition={{
              scale: { type: 'spring', stiffness: 380, damping: 22, mass: 0.7 },
              backgroundColor: { duration: 0.25 },
              opacity: { duration: 0.2 },
            }}
          />
        )}
      </AnimatePresence>

    </>
  );
};

export default CustomCursor;
