import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { 
  Download, Github, ExternalLink, Code2, 
  Calendar, Film, Youtube, ArrowLeft, Instagram 
} from 'lucide-react';

import projectPictAIHaikaru from '../../../images/ai-haikaru.webp';
import projectPictPortov1 from '../../../images/1stportofolio.webp';
import projectPictPortov2 from '../../../images/screenshot-portofolio.webp';
import projectPictNaturalSMP from '../../../images/naturalsmp-screenshot.webp';
import projectPictNaniKore from '../../../images/nanikoregroup.webp';
import projectPictSchoolEcosystem from '../../../images/school-organization-ecosystem.webp';
import projectPictOkiruDrink from '../../../images/okirudrink.webp';
import PageShell from '../ui/PageShell';
import SectionHeader from '../ui/SectionHeader';
import SkeletonImg from '../SkeletonImg';
import ProjectModal, { getProjectImageDims } from '../ProjectModal';
import { FONT } from '../../design-system';
import { useLanguage } from '../../context/LanguageContext';

const ProjectCard = ({ project, index, priority = false, onOpen, t }) => {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const dims = getProjectImageDims(project);

  const cardVariants = {
    initial: {
      scale: 1,
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
    },
    hover: {
      scale: 1.02,
      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
      transition: {
        duration: 0.3,
        type: "spring",
        stiffness: 300,
        damping: 18
      }
    },
    tap: {
      scale: 0.98,
      transition: {
        duration: 0.2
      }
    },
  };

  const getYouTubeEmbedUrl = (url) => {
    if (!url) return null;
    if (url.includes('youtube.com/embed/')) {
      return `${url}?showinfo=0&rel=0`;
    }
    return url;
  };

  return (
    <motion.div
      ref={cardRef}
      variants={cardVariants}
      initial="initial"
      whileHover="hover"
      whileTap="tap"
      onClick={() => !project.isVideoEdit && onOpen?.(project)}
      className={`group w-full ${priority ? 'col-span-1 md:col-span-2' : ''} glass-card overflow-hidden hover:border-slate-300 dark:hover:border-white/15 ${!project.isVideoEdit ? 'cursor-pointer' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Project Visual / Video */}
      <div className="relative h-56 overflow-hidden">
        {project.isVideoEdit ? (
          <div className="w-full h-full bg-black relative">
            <iframe
              src={getYouTubeEmbedUrl(project.videoUrl)}
              className="w-full h-full border-none"
              title={project.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <>
            <motion.div
              className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white dark:to-[#0d1222] z-10 pointer-events-none"
              animate={{ opacity: isHovered ? 0.3 : 0.5 }}
            />
            <SkeletonImg
              src={project.image}
              alt={project.title}
              width={dims.width}
              height={dims.height}
              className="object-cover w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
              wrapClassName="w-full h-full"
              loading={index < 2 ? 'eager' : 'lazy'}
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
            {project.status === 'Prototype' && (
              <div className="absolute top-4 left-4 z-20">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-900/80 backdrop-blur-md text-emerald-200 border border-emerald-400/30 shadow">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {t.moreProjects.status.Prototype}
                </span>
              </div>
            )}
            {project.status === 'Archived' && (
              <div className="absolute top-4 left-4 z-20">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800/85 backdrop-blur-md text-slate-300 border border-slate-700 shadow">
                  {t.projects.archivedBadge}
                </span>
              </div>
            )}

            {/* Hover actions buttons */}
            <motion.div
              className="absolute inset-0 z-20 flex items-center justify-center opacity-0 gap-4"
              animate={{ opacity: isHovered ? 1 : 0 }}
              transition={{ duration: 0.2 }}
            >
              {project.github && (
                <motion.a
                  href={project.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center w-11 h-11 text-slate-700 dark:text-white bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-full border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-lg"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Github size={18} />
                </motion.a>
              )}

              {project.link && (
                <motion.a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center w-11 h-11 text-white bg-primary/80 backdrop-blur-md rounded-full border border-slate-200 dark:border-white/10 hover:bg-primary transition-all shadow-lg"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <ExternalLink size={17} />
                </motion.a>
              )}
            </motion.div>
          </>
        )}
      </div>

      {/* Info Details — Fibonacci 21px padding & Golden Ratio typography */}
      <div className="p-[21px]">
        <div className="flex justify-between items-start gap-[13px] mb-[13px]">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight" style={{ fontFamily: FONT.heading }}>
            {project.title}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-500 whitespace-nowrap" style={{ fontFamily: FONT.body }}>
            <Calendar size={13} />
            <span>{project.date}</span>
          </div>
        </div>

        <p className="text-slate-600 dark:text-slate-400 text-sm leading-[1.618] mb-[21px]" style={{ fontFamily: FONT.body }}>
          {project.description}
        </p>

        {/* Tech Badges */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {project.technologies.map((tech, index) => (
            <span
              key={index}
              className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-300 font-medium"
              style={{ fontFamily: FONT.body }}
            >
              {tech}
            </span>
          ))}
        </div>

        <div className="flex justify-between items-center border-t border-slate-200 dark:border-white/5 pt-4" style={{ fontFamily: FONT.body }}>
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            {project.isVideoEdit ? (
              <><Film size={14} className="text-rose-400" /> Video Edit</>
            ) : (
              <><Code2 size={14} className="text-primary-400" /> {project.type}</>
            )}
          </span>

          {project.status && (
            <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
              project.status === 'Completed' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
              project.status === 'In Progress' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
              project.status === 'Archived' ? 'bg-slate-500/10 border-slate-500/20 text-slate-400' :
              project.status === 'Prototype' ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400' :
              project.status === 'Latest' ? 'bg-purple-500/15 border-purple-500/30 text-purple-400 font-bold' :
              'bg-blue-500/10 border-blue-500/20 text-blue-400'
            }`}>
              {t.moreProjects.status[project.status] || project.status}
            </span>
          )}
        </div>

        {/* Youtube link if applicable */}
        {project.isVideoEdit && project.youtubeLink && (
          <motion.a
            href={project.youtubeLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 mt-4 py-2.5 px-4 rounded-xl bg-red-600/10 border border-red-600/20 hover:bg-red-600/25 text-red-300 text-sm font-semibold transition-all"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            style={{ fontFamily: FONT.body }}
          >
            <Youtube size={16} />
            {t.moreProjects.watchYoutube}
          </motion.a>
        )}
      </div>
    </motion.div>
  );
};

const MoreProjects = () => {
  const { t } = useLanguage();
  const [activeProject, setActiveProject] = useState(null);
  const devSectionRef = useRef(null);
  const videoSectionRef = useRef(null);
  const isDevSectionInView = useInView(devSectionRef, { once: true, amount: 0.1 });
  const isVideoSectionInView = useInView(videoSectionRef, { once: true, amount: 0.1 });
  const pt = t.projects.items;
  const vt = t.moreProjects.videoItems;

  const projects = [
    {
      id: 16,
      title: pt[6].title,
      description: pt[6].shortDesc,
      image: projectPictSchoolEcosystem,
      technologies: ["React", "Node.js", "Prisma", "SQLite", "Cloudflare", "PM2", "Flutter"],
      link: "https://www.pikr-manseku.my.id/",
      date: "2026",
      type: "Web Platform",
      status: "Latest",
      isHighlighted: true
    },
    {
      id: 0,
      title: pt[0].title,
      description: pt[0].shortDesc,
      image: projectPictAIHaikaru,
      technologies: ["Node.js", "Baileys", "Gemini 2.5", "Puppeteer", "Tailwind CSS"],
      github: "https://github.com/AnakTentara/AI-Haikaru",
      link: "https://ai.haikaldev.my.id",
      date: "2026",
      type: "AI Bot & Web",
      status: "Active"
    },
    {
      id: 17,
      title: pt[7].title,
      description: pt[7].shortDesc,
      image: projectPictOkiruDrink,
      technologies: ["React", "Vite", "Express", "SQLite", "Framer Motion", "Zustand", "PM2"],
      github: "https://github.com/AnakTentara/OkiruDrink",
      link: "https://okirudrink.haikaldev.my.id",
      linkLabel: pt[7].linkLabel,
      date: "2026",
      type: "Web App",
      status: "Prototype"
    },
    {
      id: 1,
      title: pt[1].title,
      description: pt[1].longDesc,
      image: projectPictPortov2,
      technologies: ["React", "Tailwind CSS", "Framer Motion"],
      github: "https://github.com/AnakTentara/Portofolio-2.0",
      link: "https://haikaldev.my.id",
      date: "2025",
      type: "Web App",
      status: "In Progress"
    },
    {
      id: 2,
      title: pt[2].title,
      description: pt[2].description,
      image: projectPictNaturalSMP,
      technologies: ["Java", "PaperMC", "Docker", "SQLite"],
      link: "https://web.naturalsmp.xyz",
      date: "2023",
      type: "Game Server",
      status: "Archived"
    },
    {
      id: 3,
      title: pt[3].title,
      description: pt[3].description,
      image: projectPictPortov1,
      technologies: ["HTML", "CSS", "JavaScript"],
      github: "https://github.com/AnakTentara/Portofolio",
      link: "https://v1.haikaldev.my.id",
      date: "2024",
      type: "Web App",
      status: "Completed"
    },
    {
      id: 4,
      title: pt[4].title,
      description: pt[4].description,
      image: projectPictNaniKore,
      technologies: ["React", "TailwindCSS", "Node.js"],
      github: "https://github.com/AnakTentara/NaniKore-Group",
      link: "https://group.haikaldev.my.id",
      date: "2025",
      type: "Web App",
      status: "Active"
    }
  ];

  const videoProjects = [
    {
      id: 11,
      title: vt[11].title,
      description: vt[11].description,
      image: projectPictNaniKore,
      technologies: ["Adobe Premiere Pro", "Multi-Camera Editing", "Directing"],
      youtubeLink: "https://www.youtube.com/watch?v=7ZLEr6J2Spc",
      videoUrl: "https://www.youtube.com/embed/7ZLEr6J2Spc",
      date: "2025",
      isVideoEdit: true,
      status: "Completed"
    },
    {
      id: 12,
      title: vt[12].title,
      description: vt[12].description,
      image: projectPictNaturalSMP,
      technologies: ["Audio Editing", "Sound Design", "Music Selection"],
      youtubeLink: "https://www.youtube.com/watch?v=RTUjUz0EX7E",
      videoUrl: "https://www.youtube.com/embed/RTUjUz0EX7E",
      date: "2024",
      isVideoEdit: true,
      status: "Completed"
    },
    {
      id: 13,
      title: vt[13].title,
      description: vt[13].description,
      image: projectPictPortov1,
      technologies: ["Adobe Premiere Pro", "Transitions", "Visual Effects"],
      youtubeLink: "https://www.youtube.com/watch?v=fiwWnCcFbk0",
      videoUrl: "https://www.youtube.com/embed/fiwWnCcFbk0",
      date: "2024",
      isVideoEdit: true,
      status: "Completed"
    },
    {
      id: 14,
      title: vt[14].title,
      description: vt[14].description,
      image: projectPictPortov2,
      technologies: ["Adobe Premiere Pro", "Color Grading", "Color Correction"],
      youtubeLink: "https://www.youtube.com/watch?v=eTjX_RZ-Aao",
      videoUrl: "https://www.youtube.com/embed/eTjX_RZ-Aao",
      date: "2023",
      isVideoEdit: true,
      status: "Completed"
    },
    {
      id: 15,
      title: vt[15].title,
      description: vt[15].description,
      image: projectPictNaniKore,
      technologies: ["Adobe Premiere Pro", "Basic Editing"],
      youtubeLink: "https://www.youtube.com/watch?v=XWERBANyAY4",
      videoUrl: "https://www.youtube.com/embed/XWERBANyAY4",
      date: "2022",
      isVideoEdit: true,
      status: "Completed"
    }
  ];

  const archiveVideos = [
    { id: 21, videoUrl: "https://www.youtube.com/embed/IJTM3Y0ot2Y", isShort: true },
    { id: 22, videoUrl: "https://www.youtube.com/embed/F4UAHaXZAHQ", isShort: true },
    { id: 23, videoUrl: "https://www.youtube.com/embed/Ev7alPMQC4w", isShort: true },
    { id: 24, videoUrl: "https://www.youtube.com/embed/kr617AHlz_o", isShort: false },
    { id: 25, videoUrl: "https://www.youtube.com/embed/N1KZ_tRiwdc", isShort: false },
  ];

  return (
    <PageShell>
      {/* Unified Ecosystem Page Header */}
      <SectionHeader
        as="h1"
        immediate
        title={t.moreProjects.title}
        highlight={t.moreProjects.highlight}
        subtitle={t.moreProjects.subtitle}
      />

      {/* Development Projects Section */}
      <motion.section
        ref={devSectionRef}
        initial={{ opacity: 0, y: 30 }}
        animate={isDevSectionInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="mb-[55px] md:mb-[89px]"
      >
        <div className="text-center mb-[21px] md:mb-[34px]">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-[8px]" style={{ fontFamily: FONT.heading }}>
            {t.moreProjects.devHeading}
          </h2>
          <div className="w-12 h-[2px] bg-primary/30 mx-auto" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-[21px] md:gap-[34px]">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              priority={index < 2}
              onOpen={setActiveProject}
              t={t}
            />
          ))}
        </div>
      </motion.section>

      {/* Video Editing Projects Section */}
      <motion.section
        ref={videoSectionRef}
        initial={{ opacity: 0, y: 30 }}
        animate={isVideoSectionInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="mb-[55px]"
        id="edit"
      >
        <div className="text-center mb-[21px] md:mb-[34px]">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-[8px]" style={{ fontFamily: FONT.heading }}>
            {t.moreProjects.videoHeading}
          </h2>
          <div className="w-12 h-[2px] bg-primary/30 mx-auto" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-[21px] md:gap-[34px]">
          {videoProjects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              onOpen={setActiveProject}
              t={t}
            />
          ))}
        </div>

        {/* Minimal Gallery Sub-section */}
        <div className="mt-[55px] md:mt-[89px]">
          <div className="text-center mb-[21px] md:mb-[34px]">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-[8px]" style={{ fontFamily: FONT.heading }}>
              {t.moreProjects.galleryHeading}
            </h3>
            <div className="w-12 h-[2px] bg-primary/30 mx-auto" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-[21px] max-w-4xl mx-auto items-start">
            {archiveVideos.map((video) => (
              <motion.div
                key={video.id}
                whileHover={{ scale: 1.02, y: -2 }}
                className="glass-card overflow-hidden border border-slate-200 dark:border-white/5 bg-slate-100/30 dark:bg-slate-950/20"
              >
                <div className={`w-full relative ${video.isShort ? 'aspect-[9/16]' : 'aspect-video'} bg-black`}>
                  <iframe
                    src={video.videoUrl}
                    className="w-full h-full border-none absolute inset-0"
                    title="Archive Video"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Social Channels CTA Buttons — Thumb-friendly >=44px targets */}
        <div className="mt-[55px] flex flex-wrap justify-center gap-[13px] md:gap-[21px]">
          <motion.a
            href="https://youtube.com/@AnakTentaraIDN"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.04, y: -2, boxShadow: '0 8px 30px rgba(239, 68, 68, 0.2)' }}
            whileTap={{ scale: 0.96 }}
            className="min-h-[44px] flex items-center gap-[8px] px-[21px] py-[10px] rounded-[13px] font-semibold text-slate-800 dark:text-white bg-slate-100/10 dark:bg-white/5 backdrop-blur-md border border-slate-200/50 dark:border-white/10 hover:border-red-500/50 dark:hover:border-red-500/50 transition-all text-sm cursor-pointer shadow-lg"
            style={{ fontFamily: FONT.body }}
          >
            <Youtube size={17} className="text-red-500" />
            {t.moreProjects.youtubeBtn}
          </motion.a>

          <motion.a
            href="https://instagram.com/haikal_mabrur"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.04, y: -2, boxShadow: '0 8px 30px rgba(236, 72, 153, 0.2)' }}
            whileTap={{ scale: 0.96 }}
            className="min-h-[44px] flex items-center gap-[8px] px-[21px] py-[10px] rounded-[13px] font-semibold text-slate-800 dark:text-white bg-slate-100/10 dark:bg-white/5 backdrop-blur-md border border-slate-200/50 dark:border-white/10 hover:border-pink-500/50 dark:hover:border-pink-500/50 transition-all text-sm cursor-pointer shadow-lg"
            style={{ fontFamily: FONT.body }}
          >
            <Instagram size={17} className="text-pink-500" />
            {t.moreProjects.instaBtn}
          </motion.a>

          <motion.a
            href="https://www.tiktok.com/@shakaaru25"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.04, y: -2, boxShadow: '0 8px 30px rgba(6, 182, 212, 0.2)' }}
            whileTap={{ scale: 0.96 }}
            className="min-h-[44px] flex items-center gap-[8px] px-[21px] py-[10px] rounded-[13px] font-semibold text-slate-800 dark:text-white bg-slate-100/10 dark:bg-white/5 backdrop-blur-md border border-slate-200/50 dark:border-white/10 hover:border-teal-500/50 dark:hover:border-teal-500/50 transition-all text-sm cursor-pointer shadow-lg"
            style={{ fontFamily: FONT.body }}
          >
            <svg className="w-4.5 h-4.5 text-teal-400 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.92-1.88 2.63-5.23 3.73-8.24 2.82-3.14-.95-5.34-4.12-4.99-7.42.3-2.82 2.47-5.24 5.27-5.67.75-.11 1.51-.1 2.26.04v4.07c-.7-.24-1.48-.22-2.14.16-.92.51-1.42 1.59-1.2 2.64.22 1.05 1.22 1.78 2.27 1.64 1.12-.15 1.83-.98 1.83-2.07-.01-5.11-.01-10.22-.01-15.33z"/>
            </svg>
            {t.moreProjects.tiktokBtn}
          </motion.a>
        </div>
      </motion.section>

      {/* Navigation Actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="flex flex-wrap justify-center gap-[13px] mt-[55px]"
      >
        <Link to="/">
          <motion.div
            whileHover={{ scale: 1.03, x: -3 }}
            whileTap={{ scale: 0.97 }}
            className="min-h-[44px] inline-flex items-center gap-[8px] btn-outline"
            style={{ fontFamily: FONT.body }}
          >
            <ArrowLeft size={16} />
            {t.moreProjects.backHome}
          </motion.div>
        </Link>

        <Link to="/downloads">
          <motion.div
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="min-h-[44px] inline-flex items-center gap-[8px] btn-primary"
            style={{ fontFamily: FONT.body }}
          >
            <Download size={16} />
            {t.moreProjects.downloads}
          </motion.div>
        </Link>
      </motion.div>

      {/* Shared Project Popup Modal with Scoped Lenis Smooth Scroll */}
      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
    </PageShell>
  );
};

export default MoreProjects;