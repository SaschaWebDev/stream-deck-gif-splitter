import { useState, useEffect, useRef, useCallback } from 'react';
import { getCachedIcon, loadIcons, searchIcons } from '../services/iconify';

const DEBOUNCE_MS = 400;
const DEFAULT_QUERY = 'arrow';

export function useIconSearch() {
  const [icons, setIcons] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [nextStart, setNextStart] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const fetchIcons = useCallback(async (q: string, start: number, append: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const res = await searchIcons(q.trim() || DEFAULT_QUERY, start, controller.signal);
      // Fetch the icons' SVG data in bulk (one request per icon set) before showing them
      await loadIcons(res.icons, controller.signal);
      const loaded = res.icons.filter((id) => getCachedIcon(id));
      setIcons((prev) => (append ? [...prev, ...loaded] : loaded));
      const end = start + res.icons.length;
      setNextStart(end);
      setHasMore(res.icons.length > 0 && end < res.total);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load icons');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIcons('', 0, false);
    return () => {
      abortRef.current?.abort();
      clearTimeout(debounceRef.current);
    };
  }, [fetchIcons]);

  const updateQuery = useCallback((q: string) => {
    setQuery(q);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchIcons(q, 0, false), DEBOUNCE_MS);
  }, [fetchIcons]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) fetchIcons(query, nextStart, true);
  }, [loading, hasMore, query, nextStart, fetchIcons]);

  const retry = useCallback(() => fetchIcons(query, 0, false), [query, fetchIcons]);

  return { icons, loading, error, query, hasMore, updateQuery, loadMore, retry };
}
