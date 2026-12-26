import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { SITE } from '../design-system';

const API_BASE = SITE.getApiBase();

export function useDownloadApi() {
  const [files, setFiles] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/downloads/stats`);
      if (res.data?.success && Array.isArray(res.data.data)) {
        const statsMap = {};
        for (const item of res.data.data) {
          statsMap[item.file_path] = item.download_count;
        }
        setStats(statsMap);
      }
    } catch (err) {
      console.error('[useDownloadApi] Fetch stats error:', err);
    }
  }, []);

  const fetchFiles = useCallback(async ({ force = false, initial = false } = {}) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const url = force ? `${API_BASE}/files?refresh=1` : `${API_BASE}/files`;
      const res = await axios.get(url);
      if (res.data?.success) {
        setFiles(res.data.data);
      } else {
        throw new Error(res.data?.message || 'Failed to fetch files');
      }
    } catch (err) {
      console.error('[useDownloadApi] Fetch files error:', err);
      setError(err.message || 'Connection error to backend API');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([fetchFiles({ force: true }), fetchStats()]);
  }, [fetchFiles, fetchStats]);

  const performDownload = useCallback(async (filePath, fileName) => {
    const encoded = filePath.split('/').map(encodeURIComponent).join('/');
    const downloadUrl = `${API_BASE}/files/download/${encoded}`;

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Optimistic local increment + sync back cleanly
    setStats((prev) => ({
      ...prev,
      [filePath]: (prev[filePath] || 0) + 1,
    }));

    setTimeout(() => {
      fetchStats();
    }, 1500);

    return true;
  }, [fetchStats]);

  useEffect(() => {
    fetchFiles({ initial: true });
    fetchStats();
  }, [fetchFiles, fetchStats]);

  return {
    files,
    stats,
    loading,
    refreshing,
    error,
    refresh,
    downloadFile: performDownload,
  };
}
