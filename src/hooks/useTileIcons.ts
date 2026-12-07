import { useState, useCallback } from 'react';
import type { SplitResult, TileIcon, TileIconSource, TileIcons } from '../types';
import { DEFAULT_ICON_COLOR, DEFAULT_ICON_SCALE, clampScale } from '../services/iconOverlay';

type UploadSource = Extract<TileIconSource, { kind: 'upload' }>;
type IconStyle = Pick<TileIcon, 'color' | 'scale' | 'shadow'>;

export const ACCEPTED_ICON_TYPES = ['image/png', 'image/svg+xml', 'image/gif', 'image/jpeg', 'image/webp'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Per-tile icon overlays for the current split results. The icons belong to one results
 * array: a new split (new array) starts with no icons, without an effect resetting state.
 */
export function useTileIcons(results: SplitResult[]) {
  const [state, setState] = useState<{ owner: SplitResult[]; icons: TileIcons }>({ owner: results, icons: {} });
  const [selection, setSelection] = useState<{ owner: SplitResult[]; key: string | null }>({ owner: results, key: null });
  const [uploads, setUploads] = useState<UploadSource[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // New icons take the style the user last chose, so a whole grid stays consistent
  const [lastStyle, setLastStyle] = useState<IconStyle>({ color: DEFAULT_ICON_COLOR, scale: DEFAULT_ICON_SCALE, shadow: true });

  const icons: TileIcons = state.owner === results ? state.icons : {};
  const selectedKey = selection.owner === results ? selection.key : null;

  const setIcons = useCallback((update: (prev: TileIcons) => TileIcons) => {
    setState((prev) => ({ owner: results, icons: update(prev.owner === results ? prev.icons : {}) }));
  }, [results]);

  const selectTile = useCallback((key: string | null) => {
    setSelection({ owner: results, key });
  }, [results]);

  const applyIcon = useCallback((key: string, source: TileIconSource) => {
    setIcons((prev) => ({
      ...prev,
      [key]: prev[key]
        ? { ...prev[key], source }
        : { source, ...lastStyle, label: '' },
    }));
    setSelection({ owner: results, key });
  }, [setIcons, lastStyle, results]);

  const updateIcon = useCallback((key: string, patch: Partial<Omit<TileIcon, 'source'>>) => {
    const normalized = patch.scale !== undefined ? { ...patch, scale: clampScale(patch.scale) } : patch;
    setIcons((prev) => (prev[key] ? { ...prev, [key]: { ...prev[key], ...normalized } } : prev));
    const { color, scale, shadow } = normalized;
    setLastStyle((s) => ({
      color: color ?? s.color,
      scale: scale ?? s.scale,
      shadow: shadow ?? s.shadow,
    }));
  }, [setIcons]);

  const removeIcon = useCallback((key: string) => {
    setIcons((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, [setIcons]);

  const clearIcons = useCallback(() => setIcons(() => ({})), [setIcons]);

  const addUpload = useCallback((file: File): UploadSource | null => {
    setUploadError(null);
    if (!ACCEPTED_ICON_TYPES.includes(file.type)) {
      setUploadError('Unsupported icon format. Use PNG, SVG, GIF, JPG or WebP.');
      return null;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Icon file is too large (max 5 MB).');
      return null;
    }
    const upload: UploadSource = {
      kind: 'upload',
      file,
      mime: file.type,
      url: URL.createObjectURL(file),
      name: file.name,
    };
    setUploads((prev) => [...prev, upload]);
    return upload;
  }, []);

  return {
    icons,
    selectedKey,
    uploads,
    uploadError,
    selectTile,
    applyIcon,
    updateIcon,
    removeIcon,
    clearIcons,
    addUpload,
  };
}

/** Stream Deck key titles from icon labels, keyed by tile "col,row". */
export function labelsFromIcons(icons: TileIcons): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const [key, icon] of Object.entries(icons)) {
    const label = icon.label.trim();
    if (label) labels[key] = label;
  }
  return labels;
}
