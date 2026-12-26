import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Download, Code2, Server, Laptop2, GraduationCap } from 'lucide-react';
import PageShell from '../ui/PageShell';
import SectionHeader from '../ui/SectionHeader';
import { EASING, FONT } from '../../design-system';
import { useLanguage } from '../../context/LanguageContext';

const MoreAbout = () => {
  const { t } = useLanguage();
  const [titleHover, setTitleHover] = useState(false);

  const cardVariants = {
    initial: {
      scale: 1,
      rotate: 0,
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    },
    hover: {
      scale: 1.03,
      rotate: 0.5,
      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    },
    tap: {
      scale: 0.98,
      rotate: -1,
      transition: EASING.spring.medium,
    },
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASING.cubicOut },
    },
  };

  const skills = [
    {
      category: t.moreAbout.skillCats[0],
      icon: Code2,
      items: ['React', 'JavaScript', 'HTML/CSS', 'TailwindCSS'],
    },
    {
      category: t.moreAbout.skillCats[1],
      icon: Laptop2,
      items: ['C++', 'C#', 'Python', 'NodeJS', 'JavaScript', 'Java'],
    },
    {
      category: t.moreAbout.skillCats[2],
      icon: Server,
      items: ['Music Production', 'Video Editing', 'Gaming', 'Designing', 'Photography', 'Videography'],
    },
  ];

  const pcSpecs = [
    { title: 'Intel Core i5 760', subtitle: 'CPU', icon: '🔥' },
    { title: '16GB DDR3', subtitle: 'RAM', icon: '⚡' },
    { title: 'GT 220', subtitle: 'GPU/VGA', icon: '🎮' },
    { title: 'GA-H55M-UDH2', subtitle: 'Motherboard', icon: '🔌' },
    { title: '1.5TB', subtitle: 'Storage', icon: '💾' },
    { title: 'Windows 10', subtitle: 'OS', icon: '🖥️' },
  ];

  return (
    <PageShell id="more-about">
      {/* Unified Ecosystem Page Header */}
      <SectionHeader
        as="h1"
        immediate
        title={t.moreAbout.title}
        highlight={t.moreAbout.highlight}
        subtitle={t.moreAbout.subtitle}
      />

      {/* Background section */}
      <motion.section
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08 }}
        className="mb-[55px] md:mb-[89px]"
      >
        <div className="max-w-4xl mx-auto">
          <div className="glass-card p-[21px] md:p-[34px] hover:border-[var(--glass-card-border)]">
            <div className="flex items-center mb-[21px]">
              <div className="p-3 rounded-[13px] bg-gradient-to-br from-blue-500/20 to-purple-500/20 text-blue-400 mr-[13px]">
                <GraduationCap size={24} />
              </div>
              <h2
                className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-blue-300 to-purple-400 bg-clip-text text-transparent"
                style={{ fontFamily: FONT.heading }}
              >
                {t.moreAbout.bgTitle}
              </h2>
            </div>

            <div
              className="text-slate-600 dark:text-slate-300 space-y-[13px] text-[15px] md:text-base leading-[1.618]"
              style={{ fontFamily: FONT.body }}
            >
              <p className="leading-[1.618]">{t.moreAbout.bgP1}</p>
              <p className="leading-[1.618]">{t.moreAbout.bgP2}</p>
              <p className="leading-[1.618]">{t.moreAbout.bgP3}</p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Skills section */}
      <motion.section
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08 }}
        className="mb-[55px] md:mb-[89px]"
      >
        <div className="text-center mb-[21px] md:mb-[34px]">
          <h2 className="text-2xl md:text-3xl font-bold inline-block relative" style={{ fontFamily: FONT.heading }}>
            <span className="grad-text">{t.moreAbout.skillsTitle}</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[21px] md:gap-[34px] max-w-5xl mx-auto">
          {skills.map((skillGroup, index) => (
            <motion.div
              key={index}
              variants={cardVariants}
              initial="initial"
              whileHover="hover"
              whileTap="tap"
              className="glass-card overflow-hidden hover:border-[var(--glass-card-border)]"
            >
              <div className="p-[21px]">
                <div className="flex items-center mb-[13px]">
                  <div className="p-2.5 rounded-[10px] bg-gradient-to-br from-blue-500/20 to-purple-500/20 text-blue-400 mr-[13px]">
                    <skillGroup.icon size={20} />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white" style={{ fontFamily: FONT.heading }}>
                    {skillGroup.category}
                  </h3>
                </div>

                <div className="flex flex-wrap gap-[8px] mt-[13px]">
                  {skillGroup.items.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-[13px] py-[5px] bg-slate-100 dark:bg-white/10 border border-slate-200/50 dark:border-white/5 rounded-full text-xs sm:text-sm text-slate-600 dark:text-gray-300 font-medium"
                      style={{ fontFamily: FONT.body }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* PC Specs Section */}
      <motion.section
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08 }}
        className="mb-[55px] md:mb-[89px]"
      >
        <div className="text-center mb-[21px] md:mb-[34px]">
          <motion.h2
            onMouseEnter={() => setTitleHover(true)}
            onMouseLeave={() => setTitleHover(false)}
            className="text-2xl md:text-3xl font-bold inline-block relative"
            style={{ fontFamily: FONT.heading }}
          >
            <strong className="font-bold grad-text-hero">
              {t.moreAbout.pcTitle}
            </strong>

            <AnimatePresence>
              {titleHover && (
                <motion.span
                  key="emoji"
                  initial={{ opacity: 0, x: 10, scale: 0.5 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 10, scale: 0.5 }}
                  transition={EASING.spring.medium}
                  className="absolute inline-block ml-2"
                >
                  🖥️
                </motion.span>
              )}
            </AnimatePresence>
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[13px] md:gap-[21px] max-w-5xl mx-auto">
          {pcSpecs.map((spec, index) => (
            <motion.div
              key={index}
              variants={cardVariants}
              initial="initial"
              whileHover="hover"
              whileTap="tap"
              className="glass-card overflow-hidden hover:border-[var(--glass-card-border)]"
            >
              <div className="relative overflow-hidden p-[21px]">
                <div className="absolute -bottom-6 -right-6 w-24 h-24 rounded-full bg-blue-500/10 blur-xl" />

                <div className="flex items-center">
                  <div className="text-3xl mr-[13px]">{spec.icon}</div>
                  <div>
                    <h3 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white" style={{ fontFamily: FONT.heading }}>
                      {spec.title}
                    </h3>
                    <p className="text-primary-400 dark:text-primary-300 text-sm" style={{ fontFamily: FONT.body }}>
                      {spec.subtitle}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Action buttons — Thumb-Theory >=44px targets matching MoreProjects */}
      <motion.div
        initial={{ opacity: 0, y: 21 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.5 }}
        className="flex flex-wrap justify-center gap-[13px] mt-[34px]"
      >
        <Link to="/">
          <motion.div
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="min-h-[44px] btn-outline flex items-center px-[21px] py-[10px] cursor-pointer shadow-sm"
            style={{ fontFamily: FONT.body }}
          >
            <Home size={16} />
            {t.moreAbout.backHome}
          </motion.div>
        </Link>

        <Link to="/downloads">
          <motion.div
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="min-h-[44px] btn-primary flex items-center px-[21px] py-[10px] cursor-pointer shadow-lg"
            style={{ fontFamily: FONT.body }}
          >
            <Download size={16} />
            {t.moreAbout.downloads}
          </motion.div>
        </Link>
      </motion.div>
    </PageShell>
  );
};

export default MoreAbout;
