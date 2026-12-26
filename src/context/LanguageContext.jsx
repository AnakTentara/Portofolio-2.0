import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { TRANSLATIONS } from '../data/translations';

const STORAGE_KEY = 'haikaldev_lang';
const LanguageContext = createContext(null);

/**
 * Provides global EN / ID language state WITHOUT wrapping the tree in a
 * transformed/filtered element (which breaks `position: fixed` for Navbar & CustomCursor
 * and causes double scrollbars).
 * Text fade happens cleanly on the content outlet inside App.jsx using opacity only.
 */
export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'id') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'en';
  });
  const [switching, setSwitching] = useState(false);
  const timersRef = useRef([]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Clear pending timers only on unmount so updating `lang` never cancels fade-in!
  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const setLang = useCallback(
    (next) => {
      if (next !== 'en' && next !== 'id') return;
      if (next === lang) return;

      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        setLangState(next);
        setSwitching(false);
        try { localStorage.setItem(STORAGE_KEY, next); } catch {}
        return;
      }

      // Crisp opacity-only fade-out -> swap -> guaranteed fade-in
      setSwitching(true);
      const t1 = setTimeout(() => {
        setLangState(next);
        try { localStorage.setItem(STORAGE_KEY, next); } catch {}
        const t2 = setTimeout(() => {
          setSwitching(false);
        }, 24);
        timersRef.current = [t2];
      }, 95);
      timersRef.current = [t1];
    },
    [lang]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'id' : 'en');
  }, [lang, setLang]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, switching, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      toggleLang: () => {},
      switching: false,
      t: TRANSLATIONS.en,
    };
  }
  return ctx;
};

/**
 * Liquid Sliding EN / ID Pill Toggle matching HaikalDev's glass navbar aesthetics.
 */
export const LanguageToggle = ({ layoutId = 'haikaldev-lang-pill', compact = false }) => {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.nav.langTitle}
      title={t.nav.langTitle}
      className={`relative inline-flex items-center rounded-full bg-slate-900/[0.06] dark:bg-white/[0.09] border border-slate-900/10 dark:border-white/10 p-[2px] shrink-0 select-none ${
        compact ? 'h-[36px]' : 'h-[34px]'
      }`}
    >
      {['en', 'id'].map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            className={`relative z-10 inline-flex items-center justify-center rounded-full font-mono font-bold uppercase tracking-wider transition-colors duration-200 cursor-pointer ${
              compact ? 'px-[8px] h-[30px] text-[10px]' : 'px-[9px] h-[28px] text-[10.5px]'
            } ${
              active
                ? 'text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className="absolute inset-0 rounded-full shadow-md shadow-blue-500/25"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)' }}
              />
            )}
            <span className="relative z-10 leading-none">{code}</span>
          </button>
        );
      })}
    </div>
  );
};
