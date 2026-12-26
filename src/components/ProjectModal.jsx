import React, { useEffect, useState } from 'react';
import { Code2, Film, Github, LogIn, ArrowUpRight } from 'lucide-react';
import Modal from './ui/Modal';
import SkeletonImg from './SkeletonImg';
import { FONT, IMAGE_DIMS } from '../design-system';
import { useLanguage } from '../context/LanguageContext';

/**
 * Resolve intrinsic image dimensions from known portfolio asset paths/keys
 * so <img> elements carry explicit width & height hints (preventing CLS).
 */
export const getProjectImageDims = (project) => {
  if (!project) return IMAGE_DIMS.projectWide;
  if (project.isVideoEdit) return IMAGE_DIMS.youtubeThumb;
  const img = String(project.image || '');
  if (img.includes('ai-haikaru')) return IMAGE_DIMS.projectSquare;
  if (img.includes('school-organization-ecosystem')) return IMAGE_DIMS.projectEcosystem;
  if (img.includes('okirudrink')) return IMAGE_DIMS.projectOkiru;
  return IMAGE_DIMS.projectWide;
};

/**
 * ProjectModal — Shared interactive project detail dialog used by Home (#projects)
 * and Projects Archive (/more-projects).
 * Built on universal <Modal> (scoped Lenis weighted scroll, fixed header/footer,
 * Fibonacci spacing, and Golden Ratio reading flow).
 */
const ProjectModal = ({ project, onClose }) => {
  const { t } = useLanguage();
  // Keep last opened project visible during exit fade-out animation
  const [cachedProject, setCachedProject] = useState(project);

  useEffect(() => {
    if (project) setCachedProject(project);
  }, [project]);

  const active = project || cachedProject;
  const Icon = active?.icon || (active?.isVideoEdit ? Film : Code2);
  const isArchived = !!(active?.isArchived || active?.status === 'Archived');
  const isPrototype = !!(active?.isPrototype || active?.status === 'Prototype');
  const dims = getProjectImageDims(active);
  const hasActions = !!(active?.link || active?.demoLink || active?.github);

  const badge = active?.isHighlighted ? (
    <span className="inline-flex items-center gap-1 mt-[5px] px-[8px] py-[2px] rounded-full text-[10px] font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-500 text-white border border-white/20">
      <span className="w-1 h-1 rounded-full bg-white animate-pulse" />
      {t.projects.latestBadge}
    </span>
  ) : isPrototype ? (
    <span className="inline-flex items-center gap-1 mt-[5px] px-[8px] py-[2px] rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
      <span className="w-1 h-1 rounded-full bg-emerald-400" />
      {t.projects.prototypeBadge}
    </span>
  ) : isArchived ? (
    <span className="inline-flex items-center mt-[5px] px-[8px] py-[2px] rounded-full text-[10px] font-semibold bg-slate-800/80 text-slate-300 border border-white/10">
      {t.projects.archivedBadge}
    </span>
  ) : null;

  const footer = hasActions ? (
    <div>
      <div className="flex flex-wrap items-center gap-[8px] sm:gap-[13px]">
        {active?.link && (
          <a
            href={active.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-[8px] px-[21px] py-[10px] rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:shadow-[0_8px_28px_rgba(99,102,241,0.4)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] transition-all cursor-pointer group whitespace-nowrap"
            style={{ fontFamily: FONT.body }}
          >
            {active.linkLabel || t.projects.modal.openProject}
            <ArrowUpRight size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>
        )}

        {active?.demoLink && (
          <a
            href={active.demoLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-[8px] px-[18px] py-[10px] rounded-full text-sm font-semibold text-slate-100 bg-white/[0.07] border border-white/[0.14] hover:bg-white/[0.12] hover:border-primary/40 hover:text-white active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
            style={{ fontFamily: FONT.body }}
          >
            <LogIn size={14} />
            {active.demoLabel || t.projects.modal.tryDemo}
          </a>
        )}

        {active?.github && (
          <a
            href={active.github}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-[8px] px-[18px] py-[10px] rounded-full text-sm font-semibold text-slate-300 bg-white/[0.04] border border-white/[0.12] hover:bg-white/[0.10] hover:text-white hover:border-white/25 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
            style={{ fontFamily: FONT.body }}
          >
            <Github size={15} />
            {t.projects.modal.source}
          </a>
        )}
      </div>

      {active?.demoLink && (
        <p
          className="text-[10px] font-semibold tracking-[0.16em] uppercase text-slate-500 mt-[8px] ml-[5px]"
          style={{ fontFamily: FONT.body }}
        >
          {t.projects.modal.demoHint(active.demoTag)}
        </p>
      )}
    </div>
  ) : null;

  return (
    <Modal
      isOpen={!!project}
      onClose={onClose}
      title={active?.title}
      icon={Icon}
      badge={badge}
      footer={footer}
      resetKey={active?.id}
    >
      {active && (
        <>
          {/* Framed Hero Image / Video with Fibonacci horizontal gutter */}
          <div className="px-[21px] md:px-[34px] pt-[21px]">
            <div
              className="relative w-full overflow-hidden rounded-[13px] border border-white/10 bg-slate-950 shadow-xl"
              style={{ aspectRatio: '16/9' }}
            >
              {active.isVideoEdit ? (
                <iframe
                  src={active.videoUrl}
                  className="w-full h-full border-none"
                  title={active.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <SkeletonImg
                  src={active.image}
                  alt={active.title}
                  width={dims.width}
                  height={dims.height}
                  className="object-cover w-full h-full"
                  wrapClassName="w-full h-full"
                  loading="lazy"
                />
              )}
            </div>
          </div>

          {/* Text Content — Fibonacci vertical rhythm (13, 21px) & Golden Ratio line-height (1.618) */}
          <div className="px-[21px] md:px-[34px] py-[21px]">
            <p
              className="modal-paragraph text-slate-300 text-[14px] md:text-[15px] leading-[1.618]"
              style={{ fontFamily: FONT.body }}
            >
              {active.longDescription || active.description}
            </p>

            {/* Hairline divider */}
            <div className="h-[1px] w-full bg-white/[0.08] my-[21px]" />

            {/* Tech Tags */}
            <div>
              <p
                className="text-[10px] font-bold tracking-[0.18em] uppercase text-slate-400 mb-[8px]"
                style={{ fontFamily: FONT.body }}
              >
                {t.projects.modal.techStack}
              </p>
              <div className="flex flex-wrap gap-[8px]">
                {active.technologies.map((tech, index) => (
                  <span
                    key={index}
                    className="text-xs px-[13px] py-[5px] rounded-full bg-white/[0.06] border border-white/10 text-slate-200 font-medium"
                    style={{ fontFamily: FONT.body }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
};

export default ProjectModal;
