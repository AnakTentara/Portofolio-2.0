import React, { useState, useMemo, useEffect, useDeferredValue, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Folder, File, Download, ArrowLeft, Home, Search,
  ChevronRight, RefreshCw, AlertTriangle, FileImage,
  FileText, FileArchive, Video, Layers, ExternalLink, CheckCircle2, Eye
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDownloadApi } from '../../hooks/useDownloadApi';
import { getFileSize } from '../../utils/fileSystem';
import PageShell from '../ui/PageShell';
import SkeletonImg from '../SkeletonImg';
import { FONT, SITE, Z } from '../../design-system';
import { useLanguage } from '../../context/LanguageContext';

const API_BASE = SITE.getApiBase();
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg']);
const DOC_EXTS = new Set(['pdf', 'doc', 'docx', 'txt', 'md']);
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov']);

const getExt = (fileName = '') => {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : '';
};

const isCvPdf = (file) => file?.extension === 'pdf' || (/\bcv\b/i.test(file?.name || '') && getExt(file?.name) === 'pdf');

const getFileIcon = (fileName) => {
  const ext = getExt(fileName);
  if (IMAGE_EXTS.has(ext)) return <FileImage className="text-blue-500 dark:text-blue-400" size={20} />;
  if (ext === 'pdf') return <FileText className="text-rose-500 dark:text-rose-400" size={20} />;
  if (DOC_EXTS.has(ext)) return <FileText className="text-emerald-500 dark:text-emerald-400" size={20} />;
  if (ARCHIVE_EXTS.has(ext)) return <FileArchive className="text-amber-500 dark:text-amber-400" size={20} />;
  if (VIDEO_EXTS.has(ext)) return <Video className="text-violet-500 dark:text-violet-400" size={20} />;
  return <File className="text-slate-400" size={20} />;
};

// Uses cached inline preview route so thumbnails NEVER inflate download stats or force SQLite writes
const getFilePreviewUrl = (filePath) =>
  `${API_BASE}/files/preview/${filePath.split('/').map(encodeURIComponent).join('/')}`;

const FilePreview = memo(({ file }) => {
  const [imgError, setImgError] = useState(false);
  const ext = file.extension || getExt(file.name);
  const isImage = IMAGE_EXTS.has(ext);

  useEffect(() => {
    setImgError(false);
  }, [file.path]);

  if (isImage && !imgError) {
    return (
      <SkeletonImg
        src={getFilePreviewUrl(file.path)}
        alt={file.name}
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover"
        wrapClassName="w-10 h-10 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900 flex-shrink-0 overflow-hidden"
        skeletonClass="rounded-lg"
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 flex-shrink-0">
      {getFileIcon(file.name)}
    </div>
  );
});

const FolderRow = memo(({ folder, onOpen, itemsLabel }) => (
  <button
    type="button"
    onClick={() => onOpen(folder.name)}
    className="group w-full text-left flex items-center space-x-3.5 p-[13px] bg-slate-50/70 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] rounded-[13px] hover:bg-white dark:hover:bg-white/[0.08] hover:border-primary/30 dark:hover:border-primary/35 hover:-translate-y-0.5 active:scale-[0.99] transition-[transform,background-color,border-color,box-shadow] duration-200 cursor-pointer shadow-sm hover:shadow-md"
  >
    <div className="p-2.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0 transition-transform duration-200 group-hover:scale-105">
      <Folder size={18} />
    </div>
    <div className="min-w-0 flex-1">
      <p className="font-semibold text-slate-800 dark:text-white text-sm truncate" style={{ fontFamily: FONT.body }}>
        {folder.name}
      </p>
      <p className="text-xs text-slate-500 mt-0.5" style={{ fontFamily: FONT.body }}>
        {itemsLabel}
      </p>
    </div>
    <ChevronRight size={14} className="text-slate-400 dark:text-slate-500 flex-shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
  </button>
));

const FileRow = memo(({ file, downloadCountLabel, onDownload, previewTitle, downloadTitle }) => {
  const canPreview = IMAGE_EXTS.has(file.extension || getExt(file.name)) || (file.extension || getExt(file.name)) === 'pdf';
  const featured = isCvPdf(file) && /\bcv\b/i.test(file.name);

  return (
    <div
      className={`group flex items-center justify-between gap-[13px] p-[13px] sm:p-[16px] rounded-[13px] border transition-[transform,background-color,border-color,box-shadow] duration-200 hover:-translate-y-0.5 shadow-sm hover:shadow-md ${
        featured
          ? 'bg-primary/[0.05] dark:bg-primary/[0.10] border-primary/25 dark:border-primary/35 hover:border-primary/45'
          : 'bg-slate-50/70 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/[0.07] hover:bg-white dark:hover:bg-white/[0.08] hover:border-slate-300 dark:hover:border-white/15'
      }`}
    >
      <div className="flex items-center space-x-3.5 min-w-0">
        <FilePreview file={file} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-slate-800 dark:text-white text-sm truncate" style={{ fontFamily: FONT.body }}>
              {file.name}
            </p>
            {featured && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary dark:text-primary-300 border border-primary/25">
                PDF
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 text-xs text-slate-500 mt-1" style={{ fontFamily: FONT.body }}>
            <span className="tabular-nums">{getFileSize(file.size)}</span>
            <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="text-primary-600 dark:text-primary-400 font-medium tabular-nums">
              {downloadCountLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {canPreview && (
          <a
            href={getFilePreviewUrl(file.path)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Preview ${file.name}`}
            title={previewTitle}
            className="min-w-[40px] min-h-[40px] p-2 rounded-[12px] bg-slate-200/60 dark:bg-white/[0.06] border border-slate-300/60 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-primary hover:border-primary/35 hover:bg-primary/10 transition-colors flex items-center justify-center"
          >
            {getExt(file.name) === 'pdf' ? <ExternalLink size={15} /> : <Eye size={15} />}
          </a>
        )}
        <button
          type="button"
          onClick={() => onDownload(file)}
          aria-label={`Download ${file.name}`}
          title={downloadTitle}
          className="min-w-[40px] min-h-[40px] p-2 rounded-[12px] bg-primary/10 border border-primary/25 text-primary-600 dark:text-primary-400 hover:bg-primary hover:text-white active:scale-95 transition-all flex items-center justify-center cursor-pointer"
        >
          <Download size={16} />
        </button>
      </div>
    </div>
  );
});

const Downloads = () => {
  const { t } = useLanguage();
  const { files, stats, loading, refreshing, error, refresh, downloadFile } = useDownloadApi();
  const [currentPath, setCurrentPath] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [toastFile, setToastFile] = useState(null);

  const currentFolder = useMemo(() => {
    if (!files || files.length === 0) return { items: [] };
    let current = files;
    for (const folderName of currentPath) {
      const found = current.find((item) => item.type === 'folder' && item.name === folderName);
      if (found?.items) {
        current = found.items;
      } else {
        return { items: [] };
      }
    }
    return { items: current };
  }, [files, currentPath]);

  const handleFolderOpen = (folderName) => {
    setCurrentPath((prev) => [...prev, folderName]);
  };

  const handleFolderBack = () => {
    setCurrentPath((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
  };

  const handleDownload = async (file) => {
    setToastFile({ name: file.name, status: 'downloading' });
    try {
      await downloadFile(file.path, file.name);
      setToastFile({ name: file.name, status: 'done' });
    } catch (err) {
      console.error('Download fail:', err);
      setToastFile(null);
    } finally {
      setTimeout(() => {
        setToastFile((cur) => (cur?.name === file.name ? null : cur));
      }, 2200);
    }
  };

  const filteredItems = useMemo(() => {
    const base = currentFolder?.items || [];
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return base;

    const deepFilter = (itemsList) => {
      const result = [];
      for (const item of itemsList) {
        if (item.name.toLowerCase().includes(q)) {
          result.push(item);
        } else if (item.type === 'folder' && item.items) {
          const nested = deepFilter(item.items);
          if (nested.length > 0) {
            result.push({ ...item, items: nested });
          }
        }
      }
      return result;
    };
    return deepFilter(base);
  }, [currentFolder, deferredSearch]);

  const { folders, filesList } = useMemo(() => {
    const folders = [];
    const filesList = [];
    for (const item of filteredItems) {
      if (item.type === 'folder') folders.push(item);
      else filesList.push(item);
    }
    return { folders, filesList };
  }, [filteredItems]);

  return (
    <PageShell id="downloads">
      {/* Header Panel */}
      <div className="glass-card p-[21px] md:p-[34px] mb-[21px] md:mb-[34px] hover:border-[var(--glass-card-border)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-[13px] mb-[21px]">
          <div className="flex items-center gap-[13px]">
            {currentPath.length > 0 && (
              <button
                type="button"
                onClick={handleFolderBack}
                aria-label="Go back"
                className="min-w-[44px] min-h-[44px] p-2 rounded-[13px] bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div>
              <div className="flex items-center gap-[8px]">
                <Layers size={18} className="text-primary-400" />
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white leading-none" style={{ fontFamily: FONT.heading }}>
                  {currentPath.length === 0 ? t.downloads.title : currentPath[currentPath.length - 1]}
                </h1>
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-xs mt-[5px] leading-[1.618]" style={{ fontFamily: FONT.body }}>
                {t.downloads.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Refresh Folder"
              title="Refresh Folder"
              className="min-w-[44px] min-h-[44px] p-2.5 rounded-[13px] bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 active:scale-95 transition-all flex items-center justify-center cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>

            <Link to="/">
              <button
                type="button"
                aria-label="Back to Home"
                title="Back to Home"
                className="min-w-[44px] min-h-[44px] p-2.5 rounded-[13px] bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <Home size={16} />
              </button>
            </Link>
          </div>
        </div>

        {/* Breadcrumbs */}
        <div className="flex items-center flex-wrap gap-1.5 text-sm text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/5 pb-[13px] mb-[13px]" style={{ fontFamily: FONT.body }}>
          <button
            type="button"
            onClick={() => setCurrentPath([])}
            className={`min-h-[34px] hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer ${currentPath.length === 0 ? 'text-primary font-bold' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {t.downloads.title}
          </button>
          {currentPath.map((path, idx) => (
            <React.Fragment key={`${path}-${idx}`}>
              <ChevronRight size={14} className="text-slate-400 dark:text-slate-600" />
              <button
                type="button"
                onClick={() => setCurrentPath(currentPath.slice(0, idx + 1))}
                className={`min-h-[34px] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer ${idx === currentPath.length - 1 ? 'text-primary font-bold' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {path}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
            <Search size={16} />
          </div>
          <input
            type="text"
            className="w-full min-h-[44px] bg-slate-100/60 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-[13px] pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
            placeholder={t.downloads.searchPh}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ fontFamily: FONT.body }}
          />
        </div>
      </div>

      {/* Explorer Area */}
      <div className="glass-card p-[21px] md:p-[34px] min-h-[300px] hover:border-[var(--glass-card-border)]">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-[13px]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[72px] rounded-[13px] bg-slate-200/70 dark:bg-white/[0.06] animate-pulse border border-slate-200/50 dark:border-white/[0.05]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400 gap-[13px] text-center">
            <AlertTriangle className="w-12 h-12 text-rose-500" />
            <div>
              <p className="text-slate-900 dark:text-white font-bold text-lg" style={{ fontFamily: FONT.heading }}>{t.downloads.connErr}</p>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 max-w-sm leading-[1.618]" style={{ fontFamily: FONT.body }}>
                {error}. {t.downloads.connErrDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="min-h-[44px] px-[21px] py-2 rounded-[13px] bg-primary hover:bg-primary-500 text-white font-semibold text-sm active:scale-95 transition-all cursor-pointer"
              style={{ fontFamily: FONT.body }}
            >
              {t.downloads.tryAgain}
            </button>
          </div>
        ) : (
          <div className="space-y-[21px]">
            {/* Files first when at root so CV is immediately visible */}
            {currentPath.length === 0 && filesList.length > 0 && (
              <div className="space-y-[13px]">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider" style={{ fontFamily: FONT.body }}>
                  {t.downloads.featuredHeading}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[13px]">
                  {filesList.map((file) => (
                    <FileRow
                      key={file.path}
                      file={file}
                      downloadCountLabel={t.downloads.downloadCount(stats[file.path] || 0)}
                      previewTitle={getExt(file.name) === 'pdf' ? t.downloads.previewPdf : t.downloads.previewImg}
                      downloadTitle={t.downloads.downloadFile}
                      onDownload={handleDownload}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Folders */}
            {folders.length > 0 && (
              <div className="space-y-[13px]">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider" style={{ fontFamily: FONT.body }}>
                  {t.downloads.foldersHeading}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-[13px]">
                  {folders.map((folder) => (
                    <FolderRow
                      key={folder.path || folder.name}
                      folder={folder}
                      itemsLabel={t.downloads.items(folder.items?.length || 0)}
                      onOpen={handleFolderOpen}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Files inside subfolders */}
            {currentPath.length > 0 && filesList.length > 0 && (
              <div className="space-y-[13px]">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider" style={{ fontFamily: FONT.body }}>
                  {t.downloads.filesHeading}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[13px]">
                  {filesList.map((file) => (
                    <FileRow
                      key={file.path}
                      file={file}
                      downloadCountLabel={t.downloads.downloadCount(stats[file.path] || 0)}
                      previewTitle={getExt(file.name) === 'pdf' ? t.downloads.previewPdf : t.downloads.previewImg}
                      downloadTitle={t.downloads.downloadFile}
                      onDownload={handleDownload}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {folders.length === 0 && filesList.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2 text-center">
                <Folder className="w-12 h-12 text-slate-400 dark:text-slate-700" />
                <p className="text-slate-800 dark:text-white font-semibold text-sm" style={{ fontFamily: FONT.body }}>
                  {t.downloads.emptyDir}
                </p>
                {searchTerm && (
                  <p className="text-xs text-slate-500 max-w-xs mt-1 leading-[1.618]" style={{ fontFamily: FONT.body }}>
                    {t.downloads.emptySearch(searchTerm)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Non-blocking Floating Download Toast Pill */}
      <AnimatePresence>
        {toastFile && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(92vw,360px)] px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0D1222]/95 backdrop-blur-md shadow-2xl flex items-center gap-3 pointer-events-none"
            style={{ zIndex: Z.toast }}
          >
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              {toastFile.status === 'done' ? <CheckCircle2 size={18} className="text-emerald-500" /> : getFileIcon(toastFile.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate" style={{ fontFamily: FONT.body }}>
                {toastFile.status === 'done' ? t.downloads.toastDone : t.downloads.toastStarting}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" style={{ fontFamily: FONT.body }}>
                {toastFile.name}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageShell>
  );
};

export default Downloads;
