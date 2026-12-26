import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';

import LoadingPage from './components/LoadingPage';
import Navbar from './components/Navbar';
import FadeUp from './components/FadeUp';
import DynamicBackground from './components/DynamicBackground';
import InteractiveDivider from './components/InteractiveDivider';

import Hero from './components/Hero';
import About from './components/About';
import Projects from './components/Projects';
import Contact from './components/Contact';
import Footer from './components/Footer';
import CustomCursor from './components/CustomCursor';
import ScrollToTop from './components/ScrollToTop';
import SmoothScroll from './components/SmoothScroll';
import { scrollToTarget } from './utils/scrollToSection';
import { SITE } from './design-system';
import { LanguageProvider, useLanguage } from './context/LanguageContext';

// Crisp opacity-only fade on route content when switching EN/ID (never touches fixed Navbar/Cursor!)
const ContentOutlet = ({ children }) => {
  const { switching } = useLanguage();
  return (
    <div
      className="transition-opacity duration-200 ease-out"
      style={{ opacity: switching ? 0.45 : 1 }}
    >
      {children}
    </div>
  );
};

// Lazy-loaded route pages
const MoreAbout    = lazy(() => import('./components/pages/MoreAbout'));
const Downloads    = lazy(() => import('./components/pages/Downloads'));
const Download     = lazy(() => import('./components/pages/direct-page/Download'));
const Unduh        = lazy(() => import('./components/pages/direct-page/Unduh'));
const MoreProjects = lazy(() => import('./components/pages/MoreProjects'));
const Project      = lazy(() => import('./components/pages/direct-page/Project'));
const NotFound     = lazy(() => import('./components/pages/direct-page/404'));

import icongr from '../images/icon-bggradient.webp';
import icon from '../images/icon.webp';
import porto1 from '../images/screenshot-portofolio.webp';
import porto2 from '../images/naturalsmp-screenshot.webp';
import porto3 from '../images/1stportofolio.webp';
import porto4 from '../images/nanikoregroup.webp';
import porto5 from '../images/school-organization-ecosystem.webp';

/**
 * ScrollManager — unified cross-route scrolling handler connected to global Lenis.
 * Automatically resets scroll to top on new pages, or smoothly scrolls to target
 * section when navigating back to '/' with state (`scrollTo`) or `#hash`.
 */
const ScrollManager = () => {
  const location = useLocation();

  // Lightweight privacy-friendly traffic beacon for E-Haikal's! website monitor
  useEffect(() => {
    try {
      let sid = sessionStorage.getItem('haikaldev_sid');
      if (!sid) {
        sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem('haikaldev_sid', sid);
      }
      fetch(`${SITE.getApiBase()}/monitor/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: location.pathname || '/',
          referrer: document.referrer || '',
          sessionId: sid,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore analytics failures
    }
  }, [location.pathname]);

  useEffect(() => {
    const stateTarget = location.state?.scrollTo;
    const stateOffset = location.state?.scrollOffset ?? 0;
    const hashTarget = location.hash ? location.hash.slice(1) : null;
    const targetId = stateTarget || hashTarget;

    if (location.pathname === '/' && targetId) {
      let attempts = 0;
      const tryScroll = () => {
        const el = document.getElementById(targetId);
        if (el) {
          scrollToTarget(el, { offset: stateOffset });
        } else if (attempts < 10) {
          attempts += 1;
          setTimeout(tryScroll, 80);
        }
      };
      const timer = setTimeout(tryScroll, 60);
      return () => clearTimeout(timer);
    }

    // Standard route change: reset scroll immediately to top
    if (window.__lenis) {
      window.__lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
    return undefined;
  }, [location.pathname, location.hash, location.state]);

  return null;
};

// Minimal fallback for lazy-loaded pages
const PageFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
    <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-blue-500 animate-spin" />
  </div>
);

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);

  useEffect(() => {
    const assets = [icongr, icon, porto1, porto2, porto3, porto4, porto5];
    let loadedCount = 0;
    const totalAssets = assets.length;

    if (totalAssets === 0) {
      setLoadingProgress(100);
      setIsLoading(false);
      return;
    }

    const updateProgress = () => {
      loadedCount++;
      const percent = Math.round((loadedCount / totalAssets) * 100);
      setLoadingProgress(percent);

      if (loadedCount === totalAssets) {
        setTimeout(() => {
          setIsLoading(false);
        }, 800);
      }
    };

    assets.forEach((src) => {
      const img = new Image();
      img.src = src;
      img.onload = updateProgress;
      img.onerror = updateProgress;
    });
  }, []);

  if (isLoading) {
    return <LoadingPage progress={loadingProgress} />;
  }

  return (
    <LanguageProvider>
      <div className="relative min-h-screen overflow-x-clip">
        <SmoothScroll />
        <ScrollManager />
        <CustomCursor />
        <ScrollToTop />

        <Navbar />

        <ContentOutlet>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={
                <DynamicBackground>
                  <Hero />
                  <InteractiveDivider />
                  <FadeUp resetOnExit={false}>
                    <About />
                  </FadeUp>
                  <FadeUp delay={100} resetOnExit={false}>
                    <Projects />
                  </FadeUp>
                  <FadeUp delay={150} resetOnExit={false}>
                    <Contact />
                  </FadeUp>
                </DynamicBackground>
              } />
              <Route path="/downloads"     element={<Downloads />} />
              <Route path="/unduh"         element={<Unduh />} />
              <Route path="/download"      element={<Download />} />
              <Route path="/more-about"    element={<MoreAbout />} />
              <Route path="/more"          element={<Navigate to="/more-about" replace />} />
              <Route path="/more-projects" element={<MoreProjects />} />
              <Route path="/project"       element={<Project />} />
              <Route path="*"              element={<NotFound />} />
            </Routes>
          </Suspense>

          <Footer />
        </ContentOutlet>
      </div>
    </LanguageProvider>
  );
}

export default App;
