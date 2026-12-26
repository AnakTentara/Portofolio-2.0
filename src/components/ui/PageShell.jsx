import React from 'react';

/**
 * PageShell — Unified container, ambient backdrop, & Fibonacci spacing
 * for standalone route pages (/more-about, /more-projects, /downloads).
 * Keeps every sub-page visually identical to the Home Liquid Glass ecosystem.
 */
const PageShell = ({
  id,
  children,
  maxWidthClass = 'max-w-5xl',
  className = '',
}) => {
  return (
    <div
      id={id}
      className={`min-h-screen bg-[var(--color-bg)] text-slate-800 dark:text-white pt-[96px] md:pt-[120px] pb-[55px] md:pb-[89px] relative overflow-x-clip transition-colors duration-500 ${className}`}
    >
      {/* Unified Grid & Ambient Orbs */}
      <div className="absolute inset-0 grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="orb orb-blue w-[420px] h-[420px] -top-24 -left-24 opacity-15" />
        <div className="orb orb-purple w-[360px] h-[360px] bottom-10 right-0 opacity-20" />
      </div>

      <div className={`container-portfolio relative z-10 ${maxWidthClass}`}>
        {children}
      </div>
    </div>
  );
};

export default PageShell;
