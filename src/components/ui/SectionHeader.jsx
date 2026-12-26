import React, { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { EASING, FONT } from '../../design-system';

/**
 * SectionHeader — Single source of truth for section & page titles.
 *
 * Ensures consistent typography (`Archivo` headings, `Space Grotesk` Golden Ratio
 * body subtitle), Fibonacci bottom margins (`34px` / `55px`), and animated shimmer rule
 * across Home sections AND sub-pages (/more-about, /more-projects, /downloads).
 *
 * Props:
 *   title      - plain string or JSX node
 *   highlight  - optional trailing word(s) wrapped in `.grad-text`
 *   subtitle   - description text below title
 *   as         - 'h1' for sub-page heroes | 'h2' for home sections (default: 'h2')
 *   immediate  - animate immediately on mount (recommended when `as="h1"` at page top)
 *   className  - extra spacing/margin classes
 */
const SectionHeader = ({
  title,
  highlight,
  subtitle,
  as = 'h2',
  immediate = false,
  className = '',
}) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const visible = immediate || inView;

  const HeadingTag = as === 'h1' ? motion.h1 : motion.h2;
  const headingSize =
    as === 'h1'
      ? 'text-4xl sm:text-5xl md:text-6xl'
      : 'text-3xl sm:text-4xl md:text-5xl';

  return (
    <div ref={ref} className={`text-center mb-[34px] md:mb-[55px] ${className}`}>
      <HeadingTag
        initial={{ opacity: 0, y: 20 }}
        animate={visible ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6, delay: 0.08, ease: EASING.cubicOut }}
        className={`${headingSize} font-black text-slate-900 dark:text-white mb-[13px] tracking-tight`}
        style={{ fontFamily: FONT.heading }}
      >
        {title}
        {highlight ? (
          <>
            {' '}
            <span className="grad-text">{highlight}</span>
          </>
        ) : null}
      </HeadingTag>

      {subtitle && (
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={visible ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, delay: 0.16, ease: EASING.cubicOut }}
          className="text-slate-600 dark:text-slate-400 text-[15px] sm:text-lg max-w-xl mx-auto leading-[1.618]"
          style={{ fontFamily: FONT.body }}
        >
          {subtitle}
        </motion.p>
      )}

      <motion.div
        initial={{ scaleX: 0 }}
        animate={visible ? { scaleX: 1 } : {}}
        transition={{ duration: 0.7, delay: 0.24, ease: EASING.cubicOut }}
        className="shimmer-rule"
      />
    </div>
  );
};

export default SectionHeader;
