import React from 'react';
import { motion } from 'framer-motion';
import $logo from '../../images/icon.webp';
import { FONT, Z } from '../design-system';

/**
 * Loading screen — bersih & profesional.
 * Logo di tengah, cincin progress tipis mengelilingi, tanpa teks berlebihan.
 */
const LoadingPage = ({ progress = 0 }) => {
  const SIZE = 132;
  const STROKE = 2.5;
  const R = (SIZE - STROKE) / 2;
  const CIRC = 2 * Math.PI * R;

  return (
    <motion.div
      className="fixed inset-0 bg-[#070b13] overflow-hidden flex items-center justify-center"
      style={{ zIndex: Z.toast }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.5, ease: 'easeInOut' } }}
    >
      {/* Ambient glow lembut di belakang logo */}
      <div className="absolute w-[380px] h-[380px] rounded-full bg-blue-500/[0.07] blur-[110px] pointer-events-none" />
      <div className="absolute top-1/3 left-1/4 w-[220px] h-[220px] rounded-full bg-purple-500/[0.05] blur-[90px] pointer-events-none" />

      <div className="relative flex flex-col items-center">
        {/* Logo + cincin progress */}
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          {/* Cincin progress */}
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
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={STROKE}
            />
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke="url(#loadGrad)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress / 100)}
              style={{ transition: 'stroke-dashoffset 300ms ease-out' }}
            />
            <defs>
              <linearGradient id="loadGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#8B5CF6" />
              </linearGradient>
            </defs>
          </svg>

          {/* Logo di tengah — napas halus */}
          <motion.img
            src={$logo}
            alt="HaikalDev"
            width={56}
            height={56}
            className="absolute inset-0 m-auto w-14 h-14"
            animate={{ scale: [1, 1.045, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        {/* Progress kecil di bawah */}
        <div className="mt-10 flex items-center gap-3">
          <span
            className="text-[11px] font-semibold tracking-[0.28em] uppercase text-slate-500"
            style={{ fontFamily: FONT.body }}
          >
            Loading
          </span>
          <span className="h-[1px] w-8 bg-white/10" />
          <span
            className="text-[11px] font-semibold text-slate-400 tabular-nums"
            style={{ fontFamily: FONT.body }}
          >
            {progress}%
          </span>
        </div>
      </div>
    </motion.div>
  );
};

export default LoadingPage;
