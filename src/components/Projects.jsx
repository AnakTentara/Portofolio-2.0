import React, { useState, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { ArrowRight, Code2, Server, Bot, Film, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';

import projectPictAIHaikaru from '../../images/ai-haikaru.webp';
import projectPictPortov1 from '../../images/1stportofolio.webp';
import projectPictPortov2 from '../../images/screenshot-portofolio.webp';
import projectPictNaturalSMP from '../../images/naturalsmp-screenshot.webp';
import projectPictNaniKore from '../../images/nanikoregroup.webp';
import projectPictSchoolEcosystem from '../../images/school-organization-ecosystem.webp';
import projectPictOkiruDrink from '../../images/okirudrink.webp';
import SkeletonImg from './SkeletonImg';
import ProjectModal, { getProjectImageDims } from './ProjectModal';
import SectionHeader from './ui/SectionHeader';
import { IMAGE_DIMS } from '../design-system';
import { useLanguage } from '../context/LanguageContext';

/* ── Extract YouTube ID for fast card thumbnail without eager iframe load ── */
const getYouTubeThumb = (url) => {
  if (!url) return '';
  const match = url.match(/(?:embed\/|v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : '';
};

/* ── 3D Tilt Card — preserve-3d terpisah + mutasi DOM langsung agar 60fps tanpa re-render ── */
const TiltCard = ({ children, onClick, className = '' }) => {
  const cardRef = useRef(null);
  const spotlightRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  const isTouchEnv = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches;

  const handleMouseMove = (e) => {
    if (!cardRef.current || isTouchEnv()) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const xc = rect.width / 2;
    const yc = rect.height / 2;

    const tiltX = -(y - yc) / 16;
    const tiltY = (x - xc) / 16;

    const glowX = (x / rect.width) * 100;
    const glowY = (y / rect.height) * 100;

    cardRef.current.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(1.02)`;
    if (spotlightRef.current) {
      spotlightRef.current.style.background = `radial-gradient(280px circle at ${glowX.toFixed(1)}% ${glowY.toFixed(1)}%, rgba(255, 255, 255, 0.14), transparent 72%)`;
    }
  };

  const handleMouseEnter = () => {
    if (isTouchEnv()) return;
    setIsHovered(true);
    if (cardRef.current) {
      cardRef.current.style.transition = 'transform 90ms cubic-bezier(0.2, 0, 0.2, 1)';
    }
  };

  const handleMouseLeave = () => {
    if (isTouchEnv()) return;
    setIsHovered(false);
    if (cardRef.current) {
      cardRef.current.style.transition = 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)';
      cardRef.current.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)';
    }
  };

  return (
    <div style={{ perspective: '1100px' }} className="h-full">
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={onClick}
        className={`relative group h-full cursor-pointer active:scale-[0.985] transition-transform md:active:scale-100 ${className}`}
        style={{
          transform: 'rotateX(0deg) rotateY(0deg) scale(1)',
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Clipped glass surface + border + glossy reflection */}
        <div
          className={`glass-card-surface overflow-hidden h-full flex flex-col transition-all duration-300 ${
            isHovered
              ? 'border-blue-400/35 dark:border-white/20 shadow-[0_24px_60px_-15px_rgba(37,99,235,0.22)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)]'
              : 'hover:border-slate-300 dark:hover:border-white/15'
          }`}
        >
          {/* Glossy cursor-tracking spotlight (desktop only) */}
          <div
            ref={spotlightRef}
            className="hidden md:block absolute inset-0 pointer-events-none z-20 transition-opacity duration-300"
            style={{ opacity: isHovered ? 1 : 0 }}
          />

          {/* Subtle dim focus backdrop saat hover agar badge 3D terbaca bersih */}
          <div
            className="hidden md:block absolute inset-0 pointer-events-none z-20 bg-slate-900/15 dark:bg-slate-950/35 backdrop-blur-[1.5px] transition-opacity duration-300"
            style={{ opacity: isHovered ? 1 : 0 }}
          />

          {children}
        </div>

        {/* Floating "Click Me!" — desktop hover only, di luar overflow-hidden agar melayang 3D */}
        <div
          className="hidden md:flex absolute inset-0 z-30 items-center justify-center pointer-events-none"
          style={{ transform: 'translateZ(46px)' }}
        >
          <motion.div
            initial={false}
            animate={{
              opacity: isHovered ? 1 : 0,
              scale: isHovered ? 1 : 0.75,
              y: isHovered ? 0 : 8,
            }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.span
              animate={isHovered ? { y: [0, -6, 0] } : { y: 0 }}
              transition={isHovered ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } : {}}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl text-slate-900 dark:text-white text-sm font-bold shadow-[0_14px_35px_rgba(0,0,0,0.3)] ring-1 ring-slate-200/80 dark:ring-white/15"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              <span className="text-base">👆</span> Click Me!
            </motion.span>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

/* ── Project Card ── */
const ProjectCard = ({ project, index, onOpen, t }) => {
  const cardRef = useRef(null);
  const isCardInView = useInView(cardRef, { once: true, amount: 0.1 });
  const dims = getProjectImageDims(project);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 28 }}
      animate={isCardInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.06 }}
      className="w-full h-full"
    >
      <TiltCard onClick={() => onOpen(project)}>
        {/* Project Image & Gradient Overlay */}
        <div className="relative h-56 overflow-hidden rounded-t-[20px]">
          {project.isVideoEdit ? (
            <div className="w-full h-full bg-slate-950 relative">
              <SkeletonImg
                src={getYouTubeThumb(project.videoUrl)}
                alt={project.title}
                width={IMAGE_DIMS.youtubeThumb.width}
                height={IMAGE_DIMS.youtubeThumb.height}
                className="object-cover w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
                wrapClassName="w-full h-full"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-[#0d1222]/85 pointer-events-none" />
              <div className="absolute top-4 left-4 z-20">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/85 backdrop-blur-md text-white border border-white/20 shadow">
                  <Film size={12} />
                  {t.projects.videoShowcase}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/20 dark:to-[#0d1222]/85 z-10 pointer-events-none" />
              <SkeletonImg
                src={project.image}
                alt={project.title}
                width={dims.width}
                height={dims.height}
                className="object-cover w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
                wrapClassName="w-full h-full"
                loading="lazy"
              />
              {/* Status Badges */}
              {project.isHighlighted && (
                <div className="absolute top-4 left-4 z-20">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-500 text-white shadow-lg shadow-purple-500/30 border border-white/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    {t.projects.latestBadge}
                  </span>
                </div>
              )}
              {project.isPrototype && (
                <div className="absolute top-4 left-4 z-20">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-900/80 backdrop-blur-md text-emerald-200 border border-emerald-400/30 shadow">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {t.projects.prototypeBadge}
                  </span>
                </div>
              )}
              {project.isArchived && (
                <div className="absolute top-4 left-4 z-20">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800/85 backdrop-blur-md text-slate-300 border border-slate-700 shadow">
                    {t.projects.archivedBadge}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Project Content — Fibonacci 21px padding & 8/13px gaps */}
        <div className="p-[21px] flex-1 flex flex-col justify-between relative z-10">
          <div>
            <div className="flex items-center gap-[13px] mb-[13px]">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-primary/10 border border-primary/20 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <project.icon size={17} />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug" style={{ fontFamily: 'Archivo, sans-serif' }}>
                {project.title}
              </h3>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-[1.618] mb-[21px] line-clamp-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {project.description}
            </p>
          </div>

          <div className="flex items-center justify-between gap-[8px]">
            {/* Tech Tags */}
            <div className="flex flex-wrap gap-[5px] sm:gap-[8px]">
              {project.technologies.slice(0, 3).map((tech, idx) => (
                <span
                  key={idx}
                  className="text-xs px-[10px] py-[4px] rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-medium"
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  {tech}
                </span>
              ))}
              {project.technologies.length > 3 && (
                <span
                  className="text-xs px-[10px] py-[4px] rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-medium"
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  +{project.technologies.length - 3}
                </span>
              )}
            </div>

            {/* Subtle touch affordance on mobile (Thumb Theory feedback) */}
            <span className="md:hidden inline-flex items-center gap-1 text-xs font-semibold text-primary-500 dark:text-primary-400 shrink-0">
              {t.projects.detailMobile} <ArrowRight size={13} />
            </span>
          </div>
        </div>
      </TiltCard>
    </motion.div>
  );
};

const Projects = () => {
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeProject, setActiveProject] = useState(null);

  const categories = ['All', 'Web', 'Minecraft', 'Bot', 'Video'];
  const pt = t.projects.items;

  const projects = [
    {
      id: 0,
      title: pt[0].title,
      description: pt[0].description,
      image: projectPictAIHaikaru,
      technologies: ["Node.js", "Baileys", "Gemini 2.5", "Puppeteer", "Tailwind CSS"],
      github: "https://github.com/AnakTentara/AI-Haikaru",
      link: "https://ai.haikaldev.my.id",
      icon: Bot,
      category: "Bot"
    },
    {
      id: 6,
      title: pt[6].title,
      description: pt[6].description,
      image: projectPictSchoolEcosystem,
      technologies: ["React", "Node.js", "Prisma", "SQLite", "Cloudflare", "PM2", "Flutter"],
      link: "https://www.pikr-manseku.my.id/",
      linkLabel: pt[6].linkLabel,
      demoLink: "https://demo-mode.pikr-manseku.my.id/",
      demoLabel: pt[6].demoLabel,
      demoTag: pt[6].demoTag,
      icon: Server,
      category: "Web",
      isHighlighted: true
    },
    {
      id: 7,
      title: pt[7].title,
      description: pt[7].description,
      image: projectPictOkiruDrink,
      technologies: ["React", "Vite", "Express", "SQLite", "Framer Motion", "Zustand", "PM2"],
      github: "https://github.com/AnakTentara/OkiruDrink",
      link: "https://okirudrink.haikaldev.my.id",
      linkLabel: pt[7].linkLabel,
      icon: ShoppingBag,
      category: "Web",
      isPrototype: true
    },
    {
      id: 1,
      title: pt[1].title,
      description: pt[1].description,
      image: projectPictPortov2,
      technologies: ["React", "Tailwind CSS", "Framer Motion"],
      github: "https://github.com/AnakTentara/Portofolio-2.0",
      link: "https://haikaldev.my.id",
      icon: Code2,
      category: "Web"
    },
    {
      id: 2,
      title: pt[2].title,
      description: pt[2].description,
      image: projectPictNaturalSMP,
      technologies: ["Java", "PaperMC", "Docker", "SQLite"],
      link: "https://web.naturalsmp.xyz",
      icon: Server,
      category: "Minecraft",
      isArchived: true
    },
    {
      id: 5,
      title: pt[5].title,
      description: pt[5].description,
      videoUrl: "https://www.youtube.com/embed/7ZLEr6J2Spc",
      technologies: ["Adobe Premiere Pro", "Sound Design", "Directing"],
      link: "https://www.youtube.com/watch?v=7ZLEr6J2Spc",
      icon: Film,
      category: "Video",
      isVideoEdit: true
    },
    {
      id: 3,
      title: pt[3].title,
      description: pt[3].description,
      image: projectPictPortov1,
      technologies: ["HTML", "CSS", "JavaScript"],
      github: "https://github.com/AnakTentara/Portofolio",
      link: "https://v1.haikaldev.my.id",
      icon: Code2,
      category: "Web"
    },
    {
      id: 4,
      title: pt[4].title,
      description: pt[4].description,
      image: projectPictNaniKore,
      technologies: ["React", "TailwindCSS", "Node.js"],
      github: "https://github.com/AnakTentara/NaniKore-Group",
      link: "https://group.haikaldev.my.id",
      icon: Bot,
      category: "Bot"
    }
  ];

  const filteredProjects = selectedCategory === 'All'
    ? projects
    : projects.filter(p => p.category === selectedCategory);

  return (
    <section id="projects" className="py-[55px] md:py-[89px] bg-transparent relative overflow-x-clip">
      {/* Neon glowing backdrop orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="orb orb-blue w-[400px] h-[400px] -top-20 left-1/4 opacity-15" />
        <div className="orb orb-purple w-[300px] h-[300px] bottom-10 right-10 opacity-20" />
      </div>

      <div className="container-portfolio relative z-10">
        {/* Section Header — Unified ecosystem heading & shimmer rule */}
        <SectionHeader
          title={t.projects.title}
          highlight={t.projects.highlight}
          subtitle={t.projects.subtitle}
        />

        {/* Category Selector Tabs — wrapping & thumb-safe on 360px phones */}
        <div className="flex justify-center mb-[34px]">
          <div className="flex flex-wrap justify-center p-[5px] gap-[5px] sm:gap-[8px] rounded-[21px] sm:rounded-full bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 backdrop-blur-md max-w-full">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-[13px] sm:px-[21px] py-[8px] min-h-[38px] text-[13px] sm:text-sm font-semibold rounded-full transition-all duration-300 active:scale-95 cursor-pointer ${
                  selectedCategory === cat
                    ? 'text-white bg-primary shadow-lg shadow-primary/20'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {t.projects.categories[cat] || cat}
              </button>
            ))}
          </div>
        </div>

        {/* Projects Grid — Fibonacci 21px / 34px gap */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[21px] md:gap-[34px] max-w-5xl mx-auto">
          {filteredProjects.map((project, idx) => (
            <div key={project.id} className="h-full">
              <ProjectCard project={project} index={idx} onOpen={setActiveProject} t={t} />
            </div>
          ))}
        </div>

        {/* View More Call to Action — full width on mobile thumb zone */}
        <motion.div
          className="mt-[34px] md:mt-[55px] text-center"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <Link to="/more-projects" className="cursor-pointer block sm:inline-block">
            <motion.div
              whileHover={{ scale: 1.03, x: 4 }}
              whileTap={{ scale: 0.97 }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 btn-primary"
            >
              {t.projects.exploreMore}
              <ArrowRight size={16} />
            </motion.div>
          </Link>
        </motion.div>
      </div>

      {/* Unified Project Popup (scoped Lenis + AnimatePresence inside portal) */}
      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
    </section>
  );
};

export default Projects;
