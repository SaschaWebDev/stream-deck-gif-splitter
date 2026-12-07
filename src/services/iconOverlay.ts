import type { TileIcon } from '../types';
import { fetchIconSvg } from './iconify';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fraction of the tile height reserved at the bottom for a label. */
export const LABEL_AREA = 0.26;
export const MIN_ICON_SCALE = 0.3;
export const MAX_ICON_SCALE = 0.9;
export const DEFAULT_ICON_SCALE = 0.6;
export const DEFAULT_ICON_COLOR = '#ffffff';

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_ICON_SCALE;
  return Math.min(MAX_ICON_SCALE, Math.max(MIN_ICON_SCALE, scale));
}

/**
 * Square box the icon is drawn in. Centered in the tile, or in the area above the
 * label when the tile has one (so a burned-in label or a Stream Deck title never covers it).
 * Shared by the live preview and the export renderer so both look the same.
 */
export function computeIconBox(tileW: number, tileH: number, scale: number, hasLabel: boolean): Rect {
  const s = clampScale(scale);
  const areaH = hasLabel ? tileH * (1 - LABEL_AREA) : tileH;
  // With a label, cap the icon so it keeps a small margin above the label area
  const size = Math.min(tileW * s, tileH * s, hasLabel ? areaH * 0.92 : Infinity);
  return {
    x: (tileW - size) / 2,
    y: (areaH - size) / 2,
    w: size,
    h: size,
  };
}

/** Fit a source of srcW×srcH inside `box`, preserving aspect ratio, centered. Rounded to whole pixels. */
export function fitInBox(srcW: number, srcH: number, box: Rect): Rect {
  if (srcW <= 0 || srcH <= 0) return { ...box };
  const ratio = Math.min(box.w / srcW, box.h / srcH);
  const w = Math.max(1, Math.round(srcW * ratio));
  const h = Math.max(1, Math.round(srcH * ratio));
  return {
    x: Math.round(box.x + (box.w - w) / 2),
    y: Math.round(box.y + (box.h - h) / 2),
    w,
    h,
  };
}

/** GIF uploads are composited by FFmpeg (so animated icons keep animating), everything else on a canvas. */
export function isFfmpegIcon(icon: TileIcon): boolean {
  return icon.source.kind === 'upload' && icon.source.mime === 'image/gif';
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load icon image'));
    img.src = url;
  });
}

/** Natural size of an image blob (first frame for GIFs). */
export async function getImageSize(blob: Blob): Promise<{ w: number; h: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    return { w: img.naturalWidth, h: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadIconImage(icon: TileIcon, renderHeight: number): Promise<HTMLImageElement> {
  const blob = icon.source.kind === 'iconify'
    ? await fetchIconSvg(icon.source.id, icon.color, renderHeight)
    : icon.source.file;
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function applyShadow(ctx: CanvasRenderingContext2D, tileH: number) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = Math.max(2, tileH * 0.06);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, tileH * 0.02);
}

function drawLabel(ctx: CanvasRenderingContext2D, label: string, w: number, h: number) {
  const maxWidth = w * 0.92;
  let fontSize = Math.round(h * 0.16);
  const setFont = () => { ctx.font = `700 ${fontSize}px system-ui, "Segoe UI", Arial, sans-serif`; };
  setFont();
  while (fontSize > 8 && ctx.measureText(label).width > maxWidth) {
    fontSize--;
    setFont();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const x = w / 2;
  const y = h - h * 0.07;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize * 0.2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(label, x, y, maxWidth);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x, y, maxWidth);
}

export interface OverlayOptions {
  /** Draw the icon itself (false when FFmpeg composites an animated GIF icon). */
  includeIcon: boolean;
  /** Burn the label into the image (false for profiles, which use the Stream Deck title instead). */
  includeLabel: boolean;
}

/**
 * Renders a transparent, tile-sized PNG with the icon (and optionally its label).
 * Returns null when there is nothing to draw.
 */
export async function renderOverlayPng(
  icon: TileIcon,
  width: number,
  height: number,
  { includeIcon, includeLabel }: OverlayOptions,
): Promise<Blob | null> {
  const label = icon.label.trim();
  const drawLabelToo = includeLabel && label.length > 0;
  if (!includeIcon && !drawLabelToo) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (includeIcon) {
    const box = computeIconBox(width, height, icon.scale, label.length > 0);
    // Render SVGs at 2× the box so they rasterize crisply before downscaling
    const img = await loadIconImage(icon, Math.ceil(box.h * 2));
    const rect = fitInBox(img.naturalWidth || box.w, img.naturalHeight || box.h, box);
    ctx.save();
    if (icon.shadow) applyShadow(ctx, height);
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }

  if (drawLabelToo) drawLabel(ctx, label, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render icon overlay'))), 'image/png');
  });
}

export interface OverlayFilterSpec {
  /** Output tile is an animated GIF (needs palette quantization) rather than a PNG. */
  gifTile: boolean;
  /** A tile-sized transparent PNG (icon and/or label) is input. */
  hasPng: boolean;
  /** An uploaded GIF icon is input, drawn into this rect. */
  gifIconRect?: Rect;
}

/**
 * Builds FFmpeg input args and the filter graph that composites overlays onto one tile.
 * Input 0 is the tile; then the overlay PNG (if any); then the GIF icon (if any, looped).
 * The final stream is labelled `[out]`.
 */
export function buildOverlayCommand(
  spec: OverlayFilterSpec,
  files: { tile: string; png: string; gifIcon: string },
): { inputs: string[]; filter: string; extraOutputArgs: string[] } {
  const inputs = ['-i', files.tile];
  const parts: string[] = [];
  let cur = '[0:v]';
  let nextIdx = 1;

  const pngIdx = spec.hasPng ? nextIdx++ : -1;
  if (spec.hasPng) inputs.push('-i', files.png);
  const gifIdx = spec.gifIconRect ? nextIdx++ : -1;
  if (spec.gifIconRect) inputs.push('-ignore_loop', '0', '-i', files.gifIcon);

  if (spec.gifIconRect) {
    const r = spec.gifIconRect;
    parts.push(`[${gifIdx}:v]scale=${r.w}:${r.h}:flags=lanczos[ic]`);
    parts.push(`${cur}[ic]overlay=${r.x}:${r.y}:shortest=1[g]`);
    cur = '[g]';
  }
  if (spec.hasPng) {
    parts.push(`${cur}[${pngIdx}:v]overlay=0:0[p]`);
    cur = '[p]';
  }
  if (spec.gifTile) {
    parts.push(`${cur}split[s0][s1]`);
    parts.push('[s0]palettegen=stats_mode=full[pal]');
    parts.push('[s1][pal]paletteuse=dither=floyd_steinberg[out]');
  } else {
    parts.push(`${cur}null[out]`);
  }

  return {
    inputs,
    filter: parts.join(';'),
    extraOutputArgs: spec.gifTile ? [] : ['-frames:v', '1'],
  };
}

export interface TileOverlayJob {
  overlayPng: Blob | null;
  gifIcon?: { blob: Blob; rect: Rect };
}

/**
 * Prepares the overlay inputs for each tile that has an icon.
 * `includeLabel` burns labels into the image (zip); profiles pass false and use the key title.
 */
export async function prepareOverlayJobs(
  tiles: { key: string; width: number; height: number }[],
  icons: Record<string, TileIcon>,
  includeLabel: boolean,
): Promise<Map<string, TileOverlayJob>> {
  const jobs = new Map<string, TileOverlayJob>();
  for (const { key, width, height } of tiles) {
    const icon = icons[key];
    if (!icon) continue;
    const viaFfmpeg = isFfmpegIcon(icon);
    const overlayPng = await renderOverlayPng(icon, width, height, { includeIcon: !viaFfmpeg, includeLabel });
    let gifIcon: TileOverlayJob['gifIcon'];
    if (viaFfmpeg && icon.source.kind === 'upload') {
      const size = await getImageSize(icon.source.file);
      const box = computeIconBox(width, height, icon.scale, icon.label.trim().length > 0);
      gifIcon = { blob: icon.source.file, rect: fitInBox(size.w, size.h, box) };
    }
    if (overlayPng || gifIcon) jobs.set(key, { overlayPng, gifIcon });
  }
  return jobs;
}
