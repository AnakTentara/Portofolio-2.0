import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, X, Download, Sun, Moon, ChevronDown, User, Layers,
  FolderHeart, HeartHandshake, Home, UserRound,
  FolderKanban, Mail,
} from 'lucide-react';
import { gsap } from 'gsap';
import $iconGR from '../../images/icon-bggradient.webp';
import SkeletonImg from './SkeletonImg';
import { scrollToSection, scrollToTarget } from '../utils/scrollToSection';
import { IMAGE_DIMS } from '../design-system';
import { useLanguage, LanguageToggle } from '../context/LanguageContext';

/**
 * Navbar Apple-style "liquid glass" dengan 2 tahap ukuran KONSTAN (anti-ambigu & anti-lag):
 * - Expanded (scrollY < 140) : max-width 1048px, logo teks, nav link penuh, label Downloads.
 * - Compact  (scrollY > 180) : max-width 516px, logo ikon, icon nav dead-center, tombol ringkas.
 * Hysteresis 40px mencegah kedip di ambang scroll; efek "water gravity" tetap hidup lewat
 * easing pegas cair (`cubic-bezier(0.22, 1.12, 0.36, 1)`), inertia bob ringan saat scroll,
 * cursor spotlight GPU, dan tekanan lensa 3D.
 */
const Navbar = () => {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [theme, setTheme] = useState('dark');
  const [isCompact, setIsCompact] = useState(false);

  // Mobile accordion expand state
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const [mobileProjectsOpen, setMobileProjectsOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const gravityWrapRef = useRef(null);
  const spotlightRef = useRef(null);
  const spotStateRef = useRef({ curX: 0, curY: -8, targetX: 0, targetY: -8, rafId: null });
  const gravRef = useRef({ lastY: 0, cur: 0, target: 0, rafId: null });
  const progressRef = useRef(null);
  const logoImgRef = useRef(null);

  // Sync route path changes - reset mobile drawer
  useEffect(() => {
    setIsOpen(false);
    setMobileAboutOpen(false);
    setMobileProjectsOpen(false);
  }, [location]);

  // Load and apply theme from storage or default to dark
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
    const root = document.documentElement;
    if (savedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    const root = document.documentElement;
    if (newTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

  // Scroll → constant snapped stage (hysteresis 140/180) + progress bar + subtle water-gravity bob
  useEffect(() => {
    const sections = ['home', 'about', 'projects', 'contact'];
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tickGravity = () => {
      const g = gravRef.current;
      g.target *= 0.84;
      g.cur += (g.target - g.cur) * 0.16;
      if (Math.abs(g.target) < 0.08 && Math.abs(g.cur) < 0.08) {
        g.cur = 0;
        g.target = 0;
        if (gravityWrapRef.current) {
          gravityWrapRef.current.style.transform = 'translate3d(0, 0px, 0)';
        }
        g.rafId = null;
        return;
      }
      if (gravityWrapRef.current) {
        gravityWrapRef.current.style.transform = `translate3d(0, ${g.cur.toFixed(2)}px, 0)`;
      }
      g.rafId = requestAnimationFrame(tickGravity);
    };

    const handleScroll = () => {
      const scrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0;

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }

      // Snapped 2-stage size with 40px hysteresis (zero ambiguous mid-state!)
      setIsCompact((prev) => {
        if (!prev && scrollY > 180) return true;
        if (prev && scrollY < 140) return false;
        return prev;
      });

      // GPU-only subtle water-gravity inertia floating nudge on fast scroll
      if (!prefersReduced) {
        const dy = scrollY - gravRef.current.lastY;
        gravRef.current.lastY = scrollY;
        gravRef.current.target = Math.max(-7, Math.min(7, gravRef.current.target + dy * 0.055));
        if (!gravRef.current.rafId) {
          gravRef.current.rafId = requestAnimationFrame(tickGravity);
        }
      }

      if (location.pathname === '/') {
        const triggerLine = window.innerHeight * 0.35;
        let current = 'home';
        for (const id of sections) {
          const el = document.getElementById(id);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= triggerLine && rect.bottom > 80) {
              current = id;
            }
          }
        }
        setActiveSection((prev) => (prev === current ? prev : current));
      }
    };

    gravRef.current.lastY = window.scrollY;
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (gravRef.current.rafId) {
        cancelAnimationFrame(gravRef.current.rafId);
        gravRef.current.rafId = null;
      }
    };
  }, [location.pathname]);

  // GSAP entrance
  useEffect(() => {
    if (navRef.current) {
      gsap.fromTo(navRef.current,
        { y: -80, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', delay: 0.2, clearProps: 'transform' }
      );
    }
  }, []);

  // Self-stopping GPU lerp loop for smooth liquid-glass spotlight glide (center -> cursor -> center)
  const paintSpotlight = () => {
    if (!spotlightRef.current) return;
    const { curX, curY } = spotStateRef.current;
    spotlightRef.current.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
  };

  const startSpotlightLoop = () => {
    if (spotStateRef.current.rafId) return;
    const step = () => {
      const st = spotStateRef.current;
      const dx = st.targetX - st.curX;
      const dy = st.targetY - st.curY;
      st.curX += dx * 0.14;
      st.curY += dy * 0.14;

      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) {
        st.curX = st.targetX;
        st.curY = st.targetY;
        paintSpotlight();
        st.rafId = null;
        return;
      }

      paintSpotlight();
      st.rafId = requestAnimationFrame(step);
    };
    spotStateRef.current.rafId = requestAnimationFrame(step);
  };

  useEffect(() => {
    paintSpotlight();
    return () => {
      if (spotStateRef.current.rafId) cancelAnimationFrame(spotStateRef.current.rafId);
    };
  }, []);

  // Mouse pointer light tracking relative to navbar center (zero forced reflow on scroll)
  const handlePillMouseMove = (e) => {
    if (!pillRef.current) return;
    const rect = pillRef.current.getBoundingClientRect();
    const halfW = rect.width / 2;
    const halfH = rect.height / 2;
    spotStateRef.current.targetX = Math.min(Math.max(e.clientX - (rect.left + halfW), -halfW), halfW);
    spotStateRef.current.targetY = Math.min(Math.max(e.clientY - (rect.top + halfH), -halfH), halfH);
    startSpotlightLoop();
  };

  // Physical 3D lens press depth on pointer interaction (zero React re-renders)
  const handlePillPointerDown = (e) => {
    if (!pillRef.current) return;
    if (e.target.closest('button, a')) {
      pillRef.current.classList.add('is-pressed');
    }
  };

  const handlePillPointerRelease = () => {
    if (!pillRef.current) return;
    pillRef.current.classList.remove('is-pressed');
  };

  const handlePillMouseLeave = () => {
    if (!pillRef.current) return;
    pillRef.current.classList.remove('is-pressed');
    spotStateRef.current.targetX = 0;
    spotStateRef.current.targetY = -8;
    startSpotlightLoop();
  };

  const handleNavClick = (sectionId) => {
    setIsOpen(false);
    scrollToSection(sectionId, navigate, 0);
  };

  const navLinks = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'about', label: t.nav.about, icon: UserRound },
    { id: 'projects', label: t.nav.projects, icon: FolderKanban },
    { id: 'contact', label: t.nav.contact, icon: Mail },
  ];

  const isLinkActive = (id) => location.pathname === '/' && activeSection === id;

  const getDesktopNavBtnClass = (id, isFlex = false) =>
    `${isFlex ? 'flex items-center gap-1' : 'relative'} px-[13px] py-[8px] rounded-full text-sm font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] font-body cursor-pointer whitespace-nowrap hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.14] hover:scale-[1.03] hover:-translate-y-[0.5px] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_rgba(0,0,0,0.12)] active:scale-[0.91] active:translate-y-[1.5px] active:bg-slate-900/[0.12] dark:active:bg-white/[0.18] active:shadow-[inset_0_2px_6px_rgba(0,0,0,0.38)] ${
      isLinkActive(id)
        ? 'text-slate-900 dark:text-white font-semibold bg-slate-900/[0.07] dark:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
    }`;

  return (
    <nav ref={navRef} className="fixed w-full top-[13px] md:top-4 left-0 right-0 z-50 px-[13px] md:px-[21px] pointer-events-none">
      {/* Click-outside backdrop when Mobile Drawer is open */}
      {isOpen && (
        <div
          className="fixed inset-0 z-0 pointer-events-auto md:hidden bg-black/25 backdrop-blur-[2px]"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Outer GPU wrapper for subtle water-gravity scroll-velocity bob */}
      <div ref={gravityWrapRef} className="will-change-transform">
        <div
          ref={pillRef}
          data-compact={isCompact ? 'true' : 'false'}
          onMouseMove={handlePillMouseMove}
          onMouseLeave={handlePillMouseLeave}
          onPointerDown={handlePillPointerDown}
          onPointerUp={handlePillPointerRelease}
          onPointerCancel={handlePillPointerRelease}
          className="liquid-glass-nav mx-auto pointer-events-auto relative z-10"
          style={{ borderRadius: '9999px' }}
        >
          {/* Clipped 3D Glass Surface & Specular Dome Layers */}
          <div className="liquid-glass-surface" aria-hidden="true">
            <div className="liquid-glass-refract" />
            <div className="liquid-glass-lens" />
            <div ref={spotlightRef} className="liquid-glass-spotlight" />
            <div
              ref={progressRef}
              className="nav-scroll-progress absolute bottom-0 left-6 right-6 h-[2px] origin-left z-20 rounded-full"
              style={{
                background: 'linear-gradient(90deg, #3B82F6, #8B5CF6, #EC4899)',
              }}
            />
          </div>

        {/* Inner Content Bar — w-full wajib agar Logo di paling kiri & Downloads di paling kanan */}
        <div className="w-full flex items-center justify-between gap-2 relative z-10">
          {/* Left: Logo — teks memudar keluar saat menyusut */}
          <Link
            to="/"
            onClick={() => scrollToTarget(0)}
            className="flex items-center gap-2.5 group cursor-pointer shrink-0"
          >
            <motion.div
              whileHover={{ rotate: 10, scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              className="relative"
            >
              <div className="absolute inset-0 rounded-lg bg-primary/30 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <SkeletonImg
                ref={logoImgRef}
                src={$iconGR}
                alt="HaikalDev Logo"
                width={IMAGE_DIMS.logo.width}
                height={IMAGE_DIMS.logo.height}
                className="relative z-10 block w-full h-full object-cover"
                wrapClassName="nav-logo-box rounded-md flex-shrink-0"
                skeletonClass="rounded-md"
                loading="eager"
                fetchPriority="high"
              />
            </motion.div>
            <span
              className="nav-logo-text font-heading font-bold text-slate-900 dark:text-white tracking-tight overflow-hidden whitespace-nowrap"
              style={{ fontFamily: 'Archivo, sans-serif' }}
            >
              Haikal<span className="grad-text">Dev</span>
            </span>
          </Link>

          {/* Center: Single centered slot crossfading expanded links <-> compact icon nav */}
          <div className="hidden md:flex flex-1 items-center justify-center relative min-w-0">
            {/* Expanded Desktop Nav Links */}
            <div className="nav-links-expanded flex items-center gap-[5px]">
              {/* Home */}
              <button
                onClick={() => handleNavClick('home')}
                className={getDesktopNavBtnClass('home')}
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {t.nav.home}
              </button>

              {/* About dropdown trigger */}
              <div className="relative group/dropdown whitespace-nowrap">
                <button
                  onClick={() => handleNavClick('about')}
                  className={getDesktopNavBtnClass('about', true)}
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  {t.nav.about}
                  <ChevronDown size={14} className="group-hover/dropdown:rotate-180 transition-transform duration-300" />
                </button>
                {/* Dropdown Container */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3 opacity-0 translate-y-1.5 scale-95 pointer-events-none group-hover/dropdown:opacity-100 group-hover/dropdown:translate-y-0 group-hover/dropdown:scale-100 group-hover/dropdown:pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-50">
                  <div className="p-2 w-48 bg-white/95 dark:bg-slate-950/90 backdrop-blur-2xl border border-slate-200 dark:border-white/10 rounded-xl shadow-2xl flex flex-col gap-1">
                    <button
                      onClick={() => handleNavClick('about')}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-lg transition-all duration-200 text-left cursor-pointer active:scale-[0.95] active:translate-y-[0.5px]"
                    >
                      <User size={13} />
                      {t.nav.aboutOverview}
                    </button>
                    <Link
                      to="/more-about"
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-lg transition-all duration-200 active:scale-[0.95] active:translate-y-[0.5px]"
                    >
                      <HeartHandshake size={13} />
                      {t.nav.moreAbout}
                    </Link>
                  </div>
                </div>
              </div>

              {/* Projects dropdown trigger */}
              <div className="relative group/dropdown whitespace-nowrap">
                <button
                  onClick={() => handleNavClick('projects')}
                  className={getDesktopNavBtnClass('projects', true)}
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  {t.nav.projects}
                  <ChevronDown size={14} className="group-hover/dropdown:rotate-180 transition-transform duration-300" />
                </button>
                {/* Dropdown Container */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3 opacity-0 translate-y-1.5 scale-95 pointer-events-none group-hover/dropdown:opacity-100 group-hover/dropdown:translate-y-0 group-hover/dropdown:scale-100 group-hover/dropdown:pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-50">
                  <div className="p-2 w-48 bg-white/95 dark:bg-slate-950/90 backdrop-blur-2xl border border-slate-200 dark:border-white/10 rounded-xl shadow-2xl flex flex-col gap-1">
                    <button
                      onClick={() => handleNavClick('projects')}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-lg transition-all duration-200 text-left cursor-pointer active:scale-[0.95] active:translate-y-[0.5px]"
                    >
                      <Layers size={13} />
                      {t.nav.featuredProjects}
                    </button>
                    <Link
                      to="/more-projects"
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-lg transition-all duration-200 active:scale-[0.95] active:translate-y-[0.5px]"
                    >
                      <FolderHeart size={13} />
                      {t.nav.projectsArchive}
                    </Link>
                  </div>
                </div>
              </div>

              {/* Contact */}
              <button
                onClick={() => handleNavClick('contact')}
                className={getDesktopNavBtnClass('contact')}
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {t.nav.contact}
              </button>
            </div>

            {/* Compact Icon Nav — dead center saat pil menyusut */}
            <div className="nav-links-compact absolute inset-0 flex items-center justify-center gap-[5px]">
              {navLinks.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => handleNavClick(id)}
                  aria-label={label}
                  title={label}
                  className={`relative p-[8px] rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0 hover:-translate-y-[1px] active:scale-[0.84] active:translate-y-[1.5px] active:shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)] ${
                    isLinkActive(id)
                      ? 'bg-slate-900/10 dark:bg-white/15 text-slate-900 dark:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/10'
                  }`}
                >
                  <Icon size={17} />
                  {isLinkActive(id) && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary-500" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Right side Actions — EN/ID Toggle, Theme Toggle, lalu Downloads PALING KANAN */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <LanguageToggle layoutId="haikaldev-lang-desktop" />

            <motion.button
              onClick={toggleTheme}
              whileHover={{ scale: 1.08, rotate: 15 }}
              whileTap={{ scale: 0.92 }}
              className="p-2 rounded-full bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
              title={t.nav.themeTitle}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </motion.button>

            <Link to="/downloads">
              <motion.div
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="nav-dl-btn flex items-center justify-center rounded-full text-sm font-semibold text-white cursor-pointer overflow-hidden shadow-md shadow-blue-500/20"
                style={{
                  background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)',
                  fontFamily: 'Space Grotesk, sans-serif',
                }}
                title={t.nav.downloads}
              >
                <Download size={14} className="shrink-0" />
                <span className="nav-dl-text overflow-hidden whitespace-nowrap">
                  {t.nav.downloads}
                </span>
              </motion.div>
            </Link>
          </div>

          {/* Mobile Actions Drawer trigger — Thumb-friendly >=36-38px tap targets, Fibonacci 8px gap */}
          <div className="md:hidden flex items-center gap-[6px] shrink-0">
            <LanguageToggle layoutId="haikaldev-lang-mobile" compact />
            <motion.button
              onClick={toggleTheme}
              whileTap={{ scale: 0.88 }}
              aria-label={t.nav.themeTitle}
              className="w-[36px] h-[36px] flex items-center justify-center rounded-full bg-slate-900/[0.06] dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-all duration-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </motion.button>

            <button
              onClick={() => setIsOpen(!isOpen)}
              className="w-[36px] h-[36px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-900/[0.06] dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/10 transition-all duration-200 active:scale-90 cursor-pointer"
              aria-label={t.nav.toggleMenu}
              aria-expanded={isOpen}
            >
              {isOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* Mobile menu Drawer — Fibonacci spacing (5, 8, 13, 21px) & Thumb-Theory (>=44px tap height) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 mt-[8px] rounded-[21px] overflow-hidden border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-xl shadow-2xl max-w-5xl mx-auto pointer-events-auto"
          >
            <div className="p-[13px] space-y-[5px]">
              {/* Home */}
              <button
                onClick={() => handleNavClick('home')}
                className={`w-full min-h-[44px] flex items-center gap-[13px] px-[13px] py-[10px] rounded-[13px] text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
                  isLinkActive('home')
                    ? 'bg-slate-900/[0.08] dark:bg-white/10 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                <Home size={16} className="shrink-0 opacity-75" />
                {t.nav.home}
              </button>

              {/* About Accordion */}
              <div className="space-y-[5px]">
                <button
                  onClick={() => setMobileAboutOpen(!mobileAboutOpen)}
                  className={`w-full min-h-[44px] flex items-center justify-between px-[13px] py-[10px] rounded-[13px] text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
                    isLinkActive('about')
                      ? 'bg-slate-900/[0.08] dark:bg-white/10 text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                  }`}
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  <span className="flex items-center gap-[13px]">
                    <UserRound size={16} className="shrink-0 opacity-75" />
                    {t.nav.about}
                  </span>
                  <ChevronDown size={15} className={`transform transition-transform duration-200 ${mobileAboutOpen ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {mobileAboutOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="pl-[21px] space-y-[5px] overflow-hidden"
                    >
                      <button
                        onClick={() => handleNavClick('about')}
                        className="w-full min-h-[40px] flex items-center gap-[8px] px-[13px] py-[8px] rounded-[10px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-all active:scale-[0.97]"
                      >
                        <User size={13} />
                        {t.nav.aboutOverview}
                      </button>
                      <Link
                        to="/more-about"
                        className="min-h-[40px] flex items-center gap-[8px] px-[13px] py-[8px] rounded-[10px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-all active:scale-[0.97]"
                      >
                        <HeartHandshake size={13} />
                        {t.nav.moreAbout}
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Projects Accordion */}
              <div className="space-y-[5px]">
                <button
                  onClick={() => setMobileProjectsOpen(!mobileProjectsOpen)}
                  className={`w-full min-h-[44px] flex items-center justify-between px-[13px] py-[10px] rounded-[13px] text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
                    isLinkActive('projects')
                      ? 'bg-slate-900/[0.08] dark:bg-white/10 text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                  }`}
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  <span className="flex items-center gap-[13px]">
                    <FolderKanban size={16} className="shrink-0 opacity-75" />
                    {t.nav.projects}
                  </span>
                  <ChevronDown size={15} className={`transform transition-transform duration-200 ${mobileProjectsOpen ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {mobileProjectsOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="pl-[21px] space-y-[5px] overflow-hidden"
                    >
                      <button
                        onClick={() => handleNavClick('projects')}
                        className="w-full min-h-[40px] flex items-center gap-[8px] px-[13px] py-[8px] rounded-[10px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-all active:scale-[0.97]"
                      >
                        <Layers size={13} />
                        {t.nav.featuredProjects}
                      </button>
                      <Link
                        to="/more-projects"
                        className="min-h-[40px] flex items-center gap-[8px] px-[13px] py-[8px] rounded-[10px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-all active:scale-[0.97]"
                      >
                        <FolderHeart size={13} />
                        {t.nav.projectsArchive}
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Contact */}
              <button
                onClick={() => handleNavClick('contact')}
                className={`w-full min-h-[44px] flex items-center gap-[13px] px-[13px] py-[10px] rounded-[13px] text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
                  isLinkActive('contact')
                    ? 'bg-slate-900/[0.08] dark:bg-white/10 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                <Mail size={16} className="shrink-0 opacity-75" />
                {t.nav.contact}
              </button>

              {/* Downloads CTA — Thumb-friendly full-width button at drawer bottom */}
              <Link to="/downloads" onClick={() => setIsOpen(false)} className="block pt-[8px]">
                <div
                  className="min-h-[44px] flex items-center justify-center gap-[8px] px-[21px] py-[10px] rounded-[13px] text-sm font-semibold text-white cursor-pointer shadow-lg shadow-blue-500/20 active:scale-[0.97] transition-transform duration-150"
                  style={{ background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)', fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  <Download size={15} />
                  {t.nav.downloads}
                </div>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
