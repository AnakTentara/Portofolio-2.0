import React from 'react';
import { motion } from 'framer-motion';
import { Github, Instagram, MessageSquare, Youtube, Phone } from 'lucide-react';
import { Link as RouterLink, useNavigate } from "react-router-dom";
import $icon from '../../images/icon.webp';
import SkeletonImg from './SkeletonImg';
import { scrollToSection } from '../utils/scrollToSection';
import { IMAGE_DIMS } from '../design-system';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
  const { t } = useLanguage();
  const icon = $icon;
  const currentYear = new Date().getFullYear();
  const navigate = useNavigate();

  const scrollOrNavigate = (targetId) => {
    scrollToSection(targetId, navigate, 0);
  };

  const socialLinks = [
    {
      icon: Github,
      link: 'https://github.com/AnakTentara',
      name: 'GitHub',
      color: '#fff'
    },
    {
      icon: Instagram,
      link: 'https://instagram.com/haikal_mabrur',
      name: 'Instagram',
      color: '#E1306C'
    },
    {
      icon: Phone,
      link: 'https://wa.me/6289675732001',
      name: 'WhatsApp',
      color: '#25D366'
    },
    {
      icon: MessageSquare,
      link: 'https://discord.com/users/804720825109315605',
      name: 'Discord',
      color: '#5865F2'
    },
    {
      icon: Youtube,
      link: 'https://youtube.com/@AnakTentaraIDN',
      name: 'YouTube',
      color: '#FF0000'
    }
  ];

  // All-in-one navigation — always shown regardless of current route
  const navLinks = [
    { label: t.footer.links.home,      type: 'scroll', target: 'home' },
    { label: t.footer.links.about,     type: 'scroll', target: 'about' },
    { label: t.footer.links.projects,  type: 'scroll', target: 'projects' },
    { label: t.footer.links.contact,   type: 'scroll', target: 'contact' },
    { label: t.footer.links.moreAbout, type: 'route',  target: '/more-about' },
    { label: t.footer.links.archive,   type: 'route',  target: '/more-projects' },
    { label: t.footer.links.downloads, type: 'route',  target: '/downloads' },
  ];

  return (
    <footer className="relative mt-[55px] md:mt-[89px] border-t border-slate-200/50 dark:border-white/5 bg-white/70 dark:bg-slate-950/80 backdrop-blur-md z-10">
      {/* Iridescent top border line */}
      <div className="h-[2px] bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 w-full" />
      
      <div className="max-w-5xl mx-auto py-[34px] px-[21px] md:px-[34px]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-[21px] md:gap-[34px] items-start">
          
          {/* Logo & Description (5 cols) */}
          <div className="md:col-span-5 space-y-[13px]">
            <div className="flex items-center gap-[13px]">
              <motion.div
                whileHover={{ rotate: 10, scale: 1.05 }}
                className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 shrink-0"
              >
                <SkeletonImg
                  src={icon}
                  alt="Haikal Mabrur Logo"
                  width={IMAGE_DIMS.avatar.width}
                  height={IMAGE_DIMS.avatar.height}
                  className="w-full h-full object-cover"
                  wrapClassName="w-full h-full"
                  loading="lazy"
                />
              </motion.div>
              <div>
                <h3 className="text-slate-900 dark:text-white text-xl font-bold tracking-tight" style={{ fontFamily: 'Archivo, sans-serif' }}>
                  Haikal<span className="grad-text">Dev</span>
                </h3>
                <p className="text-slate-500 text-xs" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{t.footer.role}</p>
              </div>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-[1.618] max-w-sm" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {t.footer.desc}
            </p>
          </div>
 
          {/* Quick Links (4 cols) — Thumb-spaced grid */}
          <div className="md:col-span-4 space-y-[13px]">
            <h4 className="text-slate-900 dark:text-white font-bold text-sm uppercase tracking-wider" style={{ fontFamily: 'Archivo, sans-serif' }}>
              {t.footer.quickNav}
            </h4>
            <ul className="grid grid-cols-2 gap-x-[13px] gap-y-[8px] text-sm" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {navLinks.map((link) => (
                <li key={link.label}>
                  {link.type === 'scroll' ? (
                    <button
                      onClick={() => scrollOrNavigate(link.target)}
                      className="min-h-[34px] inline-flex items-center text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary transition duration-200 cursor-pointer text-left"
                    >
                      {link.label}
                    </button>
                  ) : (
                    <RouterLink
                      to={link.target}
                      className="min-h-[34px] inline-flex items-center text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary transition duration-200"
                    >
                      {link.label}
                    </RouterLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
 
          {/* Social Links (3 cols) */}
          <div className="md:col-span-3 space-y-[13px]">
            <h4 className="text-slate-900 dark:text-white font-bold text-sm uppercase tracking-wider" style={{ fontFamily: 'Archivo, sans-serif' }}>
              {t.footer.connect}
            </h4>
            <div className="flex flex-wrap gap-[8px]">
              {socialLinks.map((social, index) => (
                <motion.a
                  key={index}
                  href={social.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.1, y: -2 }}
                  whileTap={{ scale: 0.9 }}
                  className="flex items-center justify-center w-[44px] h-[44px] rounded-[13px] border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all shadow-md group relative overflow-hidden"
                  title={social.name}
                  aria-label={social.name}
                >
                  <div 
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ background: `radial-gradient(circle, ${social.color}25 0%, transparent 75%)` }}
                  />
                  <social.icon size={18} className="relative z-10" />
                </motion.a>
              ))}
            </div>
          </div>
        </div>
 
        {/* Copyright */}
        <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 text-center flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          <p>© {currentYear} Haikal Mabrur. All Rights Reserved.</p>
          <div className="flex gap-4">
            <span className="text-slate-400 dark:text-slate-600">{t.footer.builtWith}</span>
            <span className="text-slate-400 dark:text-slate-600">{t.footer.system}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;