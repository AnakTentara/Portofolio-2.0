import React, { useRef, useId } from 'react';
import { motion, useInView } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Code2, Server, Bot, Gamepad2, Cpu,
  Mail, Github, Linkedin,
  MapPin, Calendar, Briefcase, Layers,
  ArrowRight, Terminal, Sparkles
} from 'lucide-react';
import profileLogo from '../../images/icon.webp';
import SkeletonImg from './SkeletonImg';
import SectionHeader from './ui/SectionHeader';
import { SITE, IMAGE_DIMS } from '../design-system';
import { useLanguage } from '../context/LanguageContext';

const getYearsExperience = SITE.getYearsExperience;
const getAge = SITE.getAge;

/* ── Custom SVG Logos selaras tema website (putih + gradasi kaca transparan) ── */

// Minecraft Java Edition — 3D isometric grass block cube
const MinecraftJavaIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    {/* Top grass diamond face */}
    <polygon points="12,2.5 20.5,7.2 12,11.9 3.5,7.2" fill="white" fillOpacity="0.96" />
    {/* Left isometric grass overhang lip */}
    <polygon
      points="3.5,7.2 12,11.9 12,14.6 10.1,13.6 10.1,15.1 8.2,14.0 8.2,12.5 6.1,11.3 6.1,12.9 3.5,11.4"
      fill="white"
      fillOpacity="0.72"
    />
    {/* Left isometric lower dirt face */}
    <polygon
      points="3.5,11.4 6.1,12.9 6.1,11.3 8.2,12.5 8.2,14.0 10.1,15.1 10.1,13.6 12,14.6 12,21.5 3.5,16.8"
      fill="white"
      fillOpacity="0.34"
    />
    {/* Right isometric grass overhang lip */}
    <polygon
      points="20.5,7.2 12,11.9 12,14.6 13.9,13.6 13.9,15.1 15.8,14.0 15.8,12.5 17.9,11.3 17.9,12.9 20.5,11.4"
      fill="white"
      fillOpacity="0.55"
    />
    {/* Right isometric lower shaded dirt face */}
    <polygon
      points="20.5,11.4 17.9,12.9 17.9,11.3 15.8,12.5 15.8,14.0 13.9,15.1 13.9,13.6 12,14.6 12,21.5 20.5,16.8"
      fill="white"
      fillOpacity="0.18"
    />
    {/* Crisp cube outline & center ridge */}
    <polygon
      points="12,2.5 20.5,7.2 20.5,16.8 12,21.5 3.5,16.8 3.5,7.2"
      stroke="white"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
    <path d="M3.5 7.2L12 11.9L20.5 7.2M12 11.9V21.5" stroke="white" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.8" />
  </svg>
);

// Setengah Node.js (kiri) + Setengah Python (kanan) menyatu selaras tema
const NodePythonIcon = ({ size = 24, className = '' }) => {
  const uid = useId();
  const leftClipId = `${uid}-node-left`;
  const rightClipId = `${uid}-py-right`;
  const pyEyeMaskId = `${uid}-py-eye-mask`;

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <clipPath id={leftClipId}>
          <rect x="0" y="0" width="11.35" height="24" />
        </clipPath>
        <clipPath id={rightClipId}>
          <rect x="12.65" y="0" width="11.35" height="24" />
        </clipPath>
        <mask id={pyEyeMaskId}>
          <rect width="24" height="24" fill="white" />
          <circle cx="14.75" cy="19.65" r="0.95" fill="black" />
        </mask>
      </defs>

      {/* Left half: Node.js Hexagon + JS facet */}
      <g clipPath={`url(#${leftClipId})`}>
        <path
          d="M12 2.4L20.2 7.15V16.85L12 21.6L3.8 16.85V7.15L12 2.4Z"
          fill="white"
          fillOpacity="0.22"
          stroke="white"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M12 5.9L6.8 8.9V15.1L12 18.1"
          fill="white"
          fillOpacity="0.72"
        />
        <path
          d="M8.5 14.3V9.7L11.5 14.3V9.7"
          stroke="white"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Center seam pembelah halus */}
      <line
        x1="12"
        y1="2.2"
        x2="12"
        y2="21.8"
        stroke="white"
        strokeWidth="1.15"
        strokeOpacity="0.7"
        strokeLinecap="round"
      />

      {/* Right half: Python Twin-Snake logo */}
      <g clipPath={`url(#${rightClipId})`}>
        {/* Top snake segment visible on right */}
        <path
          d="M11.914 2C6.82 2 7.138 4.208 7.138 4.208l.006 2.288h4.862v.687H5.21S2 6.82 2 11.882c0 5.063 2.801 4.883 2.801 4.883h1.672v-2.35s-.09-2.801 2.756-2.801h4.748s2.668.043 2.668-2.578V4.643S17.05 2 11.914 2z"
          fill="white"
          fillOpacity="0.95"
        />
        {/* Bottom snake segment visible on right with eye cutout */}
        <path
          d="M12.086 22c5.094 0 4.776-2.208 4.776-2.208l-.006-2.288h-4.862v-.687h6.796S22 17.18 22 12.118c0-5.063-2.801-4.883-2.801-4.883h-1.672v2.35s.09 2.801-2.756 2.801H10.023s-2.668-.043-2.668 2.578v4.393S6.95 22 12.086 22z"
          fill="white"
          fillOpacity="0.62"
          mask={`url(#${pyEyeMaskId})`}
        />
      </g>
    </svg>
  );
};

const SkillCard = ({ icon: Icon, title, description, gradient, delay, iconSize = 22 }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.08 });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 21 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay }}
      whileHover={{ y: -5, scale: 1.02 }}
      className="glass-card p-[21px] cursor-default group"
    >
      <div
        className="w-[46px] h-[46px] rounded-[13px] flex items-center justify-center mb-[13px] transition-all duration-300 group-hover:scale-110 shadow-lg shadow-black/15 border border-white/15"
        style={{ background: gradient }}
      >
        <Icon size={iconSize} className="text-white" />
      </div>
      <h3
        className="text-lg font-bold text-slate-900 dark:text-white mb-[8px]"
        style={{ fontFamily: 'Archivo, sans-serif' }}
      >
        {title}
      </h3>
      <p className="text-slate-600 dark:text-slate-400 text-sm leading-[1.618]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        {description}
      </p>
    </motion.div>
  );
};

const LanguageBar = ({ lang, level, color, delay }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.1 });

  return (
    <div ref={ref} className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium text-slate-800 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{lang}</span>
        <span className="text-xs text-slate-500" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{level}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={isInView ? { width: `${level}%` } : {}}
          transition={{ duration: 1, delay, ease: 'easeOut' }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
    </div>
  );
};

const About = () => {
  const { t } = useLanguage();
  const skills = [
    { icon: Code2,             title: t.about.skills[0].title, description: t.about.skills[0].description, gradient: 'linear-gradient(135deg, #3B82F6, #2563EB)', delay: 0 },
    { icon: Server,            title: t.about.skills[1].title, description: t.about.skills[1].description, gradient: 'linear-gradient(135deg, #8B5CF6, #7C3AED)', delay: 0.08 },
    { icon: NodePythonIcon,    title: t.about.skills[2].title, description: t.about.skills[2].description, gradient: 'linear-gradient(135deg, #06B6D4, #3B82F6)', delay: 0.16, iconSize: 25 },
    { icon: MinecraftJavaIcon, title: t.about.skills[3].title, description: t.about.skills[3].description, gradient: 'linear-gradient(135deg, #10B981, #059669)', delay: 0.24, iconSize: 25 },
  ];

  const languages = [
    { lang: 'JavaScript', level: 90, color: 'linear-gradient(90deg, #F7DF1E, #F59E0B)' },
    { lang: 'Java',       level: 60, color: 'linear-gradient(90deg, #ED8B00, #E53E3E)' },
    { lang: 'TypeScript', level: 70, color: 'linear-gradient(90deg, #3178C6, #60A5FA)' },
    { lang: 'C++/C#',     level: 55, color: 'linear-gradient(90deg, #9B59B6, #8B5CF6)' },
    { lang: 'Python',     level: 50, color: 'linear-gradient(90deg, #306998, #06B6D4)' },
  ];

  const timelineMeta = [
    { active: false, icon: Code2, accent: '#38BDF8' },
    { active: false, icon: Bot, accent: '#60A5FA' },
    { active: false, icon: Gamepad2, accent: '#34D399' },
    { active: false, icon: Code2, accent: '#A78BFA' },
    { active: false, icon: Cpu, accent: '#FBBF24' },
    { active: false, icon: Terminal, accent: '#22D3EE' },
    { active: true,  icon: Sparkles, accent: '#8B5CF6' },
  ];
  const timeline = t.about.timeline.map((item, idx) => ({ ...item, ...timelineMeta[idx] }));

  const techStack = ['React', 'Node.js', 'JavaScript', 'Java', 'TailwindCSS', 'Discord.js', 'Express', 'Vite'];

  const infoCards = [
    { icon: MapPin,     label: t.about.info.location,   value: 'Muara Enim, Indonesia' },
    { icon: Calendar,   label: t.about.info.age,        value: t.about.info.ageValue(getAge()) },
    { icon: Briefcase,  label: t.about.info.experience, value: t.about.info.expValue(getYearsExperience()) },
    { icon: Layers,     label: t.about.info.projects,   value: t.about.info.projectsValue },
  ];

  return (
    <section id="about" className="py-[55px] md:py-[89px] bg-transparent relative">
      {/* Subtle bg orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="orb orb-purple w-[350px] h-[350px] top-0 right-0 opacity-30" />
        <div className="orb orb-teal w-[250px] h-[250px] bottom-0 left-0 opacity-20" />
      </div>

      <div className="container-portfolio relative z-10">
        <SectionHeader
          title={<>{t.about.title} <span className="grad-text">{t.about.highlight}</span></>}
          subtitle={t.about.subtitle}
        />

        {/* Bio + Info Cards Grid — Fibonacci gap (21px, 34px) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[21px] lg:gap-[34px] mb-[55px] md:mb-[89px]">
          {/* Bio text column (7 cols) */}
          <div className="lg:col-span-7 space-y-[13px] md:space-y-[21px]">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="glass-card p-[21px] md:p-[34px]"
            >
              <h3 className="text-xl font-bold mb-[13px] grad-text" style={{ fontFamily: 'Archivo, sans-serif' }}>
                {t.about.whoTitle}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-[15px] md:text-base leading-[1.618]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {t.about.whoP1_a}{' '}
                <strong className="text-slate-900 dark:text-white">Haikal Mabrur</strong>
                {' '}{t.about.whoP1_b}{' '}
                <span className="text-primary-400 font-semibold">AnakTentara</span> {t.about.whoP1_or}{' '}
                <span className="text-primary-400 font-semibold">aten</span>{' '}
                {t.about.whoP1_c}{' '}
                <strong className="text-slate-900 dark:text-white">Muara Enim, Sumatera Selatan</strong>
                {t.about.whoP1_d}{' '}
                <strong className="text-slate-900 dark:text-white">MAN 1 Muara Enim</strong>{' '}
                {t.about.whoP1_e}{' '}
                <strong className="text-slate-900 dark:text-white">PIK-R</strong>{' '}
                {t.about.whoP1_f}
              </p>
              <p className="text-slate-600 dark:text-slate-300 text-[15px] md:text-base leading-[1.618] mt-[13px]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {t.about.whoP2_a}{' '}
                <strong className="text-slate-900 dark:text-white">Minecraft servers</strong>{' '}
                {t.about.whoP2_b}{' '}
                <strong className="text-slate-900 dark:text-white">AI assistants</strong> {t.about.whoP2_c}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="glass-card p-[21px] md:p-[34px]"
            >
              <h3 className="text-xl font-bold mb-[13px] grad-text-teal" style={{ fontFamily: 'Archivo, sans-serif' }}>
                {t.about.journeyTitle}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-[15px] md:text-base leading-[1.618]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {t.about.journeyP1_a}{' '}
                <strong className="text-slate-900 dark:text-white">{t.about.journeyP1_p}</strong>,{' '}
                <strong className="text-slate-900 dark:text-white">{t.about.journeyP1_v}</strong>, {t.about.journeyP1_and}{' '}
                <strong className="text-slate-900 dark:text-white">{t.about.journeyP1_e}</strong>{' '}
                {t.about.journeyP1_b}
              </p>
              <p className="text-slate-600 dark:text-slate-300 text-[15px] md:text-base leading-[1.618] mt-[13px]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {t.about.journeyP2_a}{' '}
                <strong className="text-slate-900 dark:text-white">AI-Haikaru</strong>
                {t.about.journeyP2_b}{' '}
                <strong className="text-slate-900 dark:text-white">NaturalSMP</strong>
                {t.about.journeyP2_c}
              </p>
            </motion.div>

            {/* Tech badges */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="flex flex-wrap gap-[8px]"
            >
              {techStack.map((tech, i) => (
                <motion.span
                  key={tech}
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 + 0.3 }}
                  className="tech-badge"
                >
                  {tech}
                </motion.span>
              ))}
            </motion.div>
          </div>

          {/* Info Card column (5 cols) */}
          <div className="lg:col-span-5 space-y-[21px]">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="glass-card p-[21px] md:p-[34px] flex flex-col gap-[21px]"
            >
              <div>
                <div className="flex items-center gap-[13px] mb-[21px]">
                  <SkeletonImg
                    src={profileLogo}
                    alt="Haikal"
                    width={IMAGE_DIMS.avatar.width}
                    height={IMAGE_DIMS.avatar.height}
                    className="w-[55px] h-[55px] rounded-[13px] object-cover border border-slate-200 dark:border-white/10"
                    wrapClassName="w-[55px] h-[55px] rounded-[13px] flex-shrink-0"
                    skeletonClass="rounded-[13px]"
                    loading="lazy"
                  />
                  <div>
                    <h3 className="text-slate-900 dark:text-white font-bold text-lg" style={{ fontFamily: 'Archivo, sans-serif' }}>Haikal Mabrur</h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{t.about.studentDev}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-[8px] sm:gap-[13px]">
                  {infoCards.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-[8px] p-[13px] rounded-[13px] bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/5">
                      <Icon size={14} className="text-primary-500 dark:text-primary-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-slate-500 dark:text-slate-400 text-xs" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{label}</p>
                        <p className="text-slate-900 dark:text-white text-[13px] sm:text-sm font-semibold leading-snug" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Social links row — Thumb-Theory >=44px touch height */}
              <div className="flex gap-[8px]">
                {[
                  { icon: Github,   href: 'https://github.com/AnakTentara',          label: 'GitHub' },
                  { icon: Linkedin, href: 'https://linkedin.com/in/haikal-mabrur',    label: 'LinkedIn' },
                  { icon: Mail,     href: 'mailto:me@haikaldev.my.id',               label: 'Email' },
                ].map(({ icon: Icon, href, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex-1 min-h-[44px] flex items-center justify-center gap-[5px] py-[10px] rounded-[13px] text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white active:scale-[0.96] transition-all duration-200 cursor-pointer"
                    style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                  >
                    <Icon size={14} />
                    {label}
                  </a>
                ))}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Coding Journey — Restyled Bento Milestones Showcase */}
        <div className="mb-[55px] md:mb-[89px] relative">
          <div className="text-center mb-[21px] md:mb-[34px]">
            <h3
              className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white mb-[8px]"
              style={{ fontFamily: 'Archivo, sans-serif' }}
            >
              {t.about.codingTitle} <span className="grad-text">{t.about.codingHighlight}</span>
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto leading-[1.618]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {t.about.codingSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[13px] md:gap-[21px] relative z-10">
            {timeline.map((item, idx) => {
              const isSpotlight = item.active;
              const stepNum = String(idx + 1).padStart(2, '0');
              return (
                <motion.div
                  key={item.year}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.05 }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  whileHover={{ y: -4 }}
                  className={isSpotlight ? 'sm:col-span-2 lg:col-span-3' : ''}
                >
                  <div
                    className={`glass-card h-full relative overflow-hidden border group ${
                      isSpotlight
                        ? 'p-[21px] md:p-[34px] border-blue-500/30 dark:border-blue-400/25 bg-gradient-to-br from-blue-500/[0.08] via-purple-500/[0.05] to-transparent dark:from-blue-500/[0.12] dark:via-purple-500/[0.06] dark:to-transparent'
                        : 'p-[21px] border-slate-200/80 dark:border-white/10 hover:border-blue-400/30 dark:hover:border-white/20'
                    }`}
                  >
                    {/* Top era hairline accent */}
                    {!isSpotlight && (
                      <div
                        className="absolute top-0 inset-x-0 h-[2px] opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                        style={{
                          background: `linear-gradient(90deg, ${item.accent}, transparent 80%)`,
                        }}
                      />
                    )}

                    {isSpotlight ? (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-[21px]">
                        <div className="flex items-start gap-[13px] sm:gap-[21px]">
                          <div className="w-[46px] h-[46px] rounded-[13px] bg-gradient-to-br from-blue-500 to-purple-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/25">
                            <item.icon size={21} />
                          </div>
                          <div>
                            <div className="flex items-center gap-[8px] mb-[8px]">
                              <span
                                className="text-xs font-bold px-[13px] py-[3px] rounded-full bg-gradient-to-r from-blue-500 to-purple-500 text-white tracking-wide shadow-sm"
                                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                              >
                                {item.year} · {t.about.presentSuffix}
                              </span>
                            </div>
                            <h4
                              className="text-slate-900 dark:text-white font-extrabold text-xl mb-[5px]"
                              style={{ fontFamily: 'Archivo, sans-serif' }}
                            >
                              {item.title}
                            </h4>
                            <p
                              className="text-slate-600 dark:text-slate-300 text-sm leading-[1.618]"
                              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                            >
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-[8px] md:justify-end">
                          {t.about.focusTags.map((focus) => (
                            <span
                              key={focus}
                              className="text-xs font-medium px-[13px] py-[5px] rounded-full bg-slate-900/5 dark:bg-white/10 border border-slate-900/10 dark:border-white/15 text-slate-800 dark:text-slate-100"
                              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                            >
                              {focus}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col h-full justify-between relative">
                        {/* Subtle editorial step number watermark */}
                        <span
                          className="absolute -bottom-2 -right-1 text-[42px] font-black leading-none pointer-events-none select-none text-slate-900/[0.04] dark:text-white/[0.04]"
                          style={{ fontFamily: 'Archivo, sans-serif' }}
                          aria-hidden="true"
                        >
                          {stepNum}
                        </span>

                        <div>
                          <div className="flex items-center justify-between gap-[13px] mb-[13px]">
                            {/* High-contrast luminous year pill with status dot */}
                            <span
                              className="inline-flex items-center gap-[8px] text-xs font-bold px-[13px] py-[5px] rounded-full bg-slate-900 text-white dark:bg-[#131C36] dark:text-white border border-slate-800/80 dark:border-white/15 tracking-wide shadow-sm"
                              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                            >
                              <span
                                className="w-[6px] h-[6px] rounded-full shrink-0"
                                style={{
                                  backgroundColor: item.accent,
                                  boxShadow: `0 0 8px ${item.accent}`,
                                }}
                              />
                              {item.year}
                            </span>

                            <div
                              className="w-[34px] h-[34px] rounded-[10px] border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                              style={{
                                background: `linear-gradient(135deg, ${item.accent}22, transparent)`,
                                color: item.accent,
                              }}
                            >
                              <item.icon size={16} />
                            </div>
                          </div>

                          <h4
                            className="text-slate-900 dark:text-white font-bold text-base mb-[5px]"
                            style={{ fontFamily: 'Archivo, sans-serif' }}
                          >
                            {item.title}
                          </h4>
                          <p
                            className="text-slate-600 dark:text-slate-300 text-[13px] leading-[1.618]"
                            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                          >
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Skills grid */}
        <div className="mb-[55px] md:mb-[89px]">
          <h3
            className="text-2xl font-black text-center text-slate-900 dark:text-white mb-[21px] md:mb-[34px]"
            style={{ fontFamily: 'Archivo, sans-serif' }}
          >
            {t.about.whatIDo} <span className="grad-text">{t.about.whatIDoHighlight}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[13px] md:gap-[21px]">
            {skills.map((skill) => (
              <SkillCard key={skill.title} {...skill} />
            ))}
          </div>
        </div>

        {/* Language proficiency */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[21px] md:gap-[34px] mb-[34px]">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="glass-card p-[21px] md:p-[34px]"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-[21px]" style={{ fontFamily: 'Archivo, sans-serif' }}>
              {t.about.progLangs}
            </h3>
            <div className="space-y-[13px]">
              {languages.map((item, i) => (
                <LanguageBar key={item.lang} {...item} delay={i * 0.1 + 0.2} />
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="glass-card p-[21px] md:p-[34px]"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-[21px]" style={{ fontFamily: 'Archivo, sans-serif' }}>
              {t.about.humanLangs}
            </h3>
            <div className="space-y-[13px]">
              <LanguageBar lang={t.about.langId} level={100} color="linear-gradient(90deg, #10B981, #059669)" delay={0.2} />
              <LanguageBar lang={t.about.langEn} level={85}  color="linear-gradient(90deg, #3B82F6, #60A5FA)" delay={0.3} />
            </div>

            <div className="mt-[21px] p-[13px] sm:p-[21px] rounded-[13px] border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-slate-950/40 backdrop-blur-sm">
              <p className="text-slate-700 dark:text-slate-200 text-sm italic leading-[1.618]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {t.about.quote}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-xs mt-[8px]" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>— Haikal Mabrur</p>
            </div>
          </motion.div>
        </div>

        {/* CTA — full-width thumb button on mobile, right-aligned on desktop */}
        <div className="flex justify-center sm:justify-end">
          <Link to="/more-about" className="w-full sm:w-auto cursor-pointer">
            <motion.div
              whileHover={{ scale: 1.03, x: 4 }}
              whileTap={{ scale: 0.97 }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 btn-primary"
            >
              {t.about.moreAboutCta}
              <ArrowRight size={16} />
            </motion.div>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default About;