import { buildOverlayCommand, clampScale, computeIconBox, fitInBox, isFfmpegIcon, LABEL_AREA } from '../iconOverlay';
import type { TileIcon } from '../../types';

const files = { tile: 't.gif', png: 'o.png', gifIcon: 'i.gif' };

describe('computeIconBox', () => {
  it('centers a scaled square box in the tile', () => {
    expect(computeIconBox(100, 100, 0.6, false)).toEqual({ x: 20, y: 20, w: 60, h: 60 });
  });

  it('keeps the icon above the label area', () => {
    const box = computeIconBox(100, 100, 0.9, true);
    expect(box.y + box.h).toBeLessThanOrEqual(100 * (1 - LABEL_AREA));
    expect(box.x).toBeCloseTo((100 - box.w) / 2);
  });

  it('clamps out-of-range scales', () => {
    expect(clampScale(5)).toBe(0.9);
    expect(clampScale(0)).toBe(0.3);
    expect(clampScale(NaN)).toBe(0.6);
  });
});

describe('fitInBox', () => {
  it('preserves aspect ratio and centers', () => {
    expect(fitInBox(200, 100, { x: 0, y: 0, w: 60, h: 60 })).toEqual({ x: 0, y: 15, w: 60, h: 30 });
    expect(fitInBox(50, 100, { x: 10, y: 10, w: 40, h: 40 })).toEqual({ x: 20, y: 10, w: 20, h: 40 });
  });
});

describe('isFfmpegIcon', () => {
  const base = { color: '#fff', scale: 0.6, shadow: true, label: '' };
  it('routes only GIF uploads through FFmpeg', () => {
    const gif: TileIcon = { ...base, source: { kind: 'upload', file: new Blob(), mime: 'image/gif', url: 'blob:x', name: 'a.gif' } };
    const png: TileIcon = { ...base, source: { kind: 'upload', file: new Blob(), mime: 'image/png', url: 'blob:y', name: 'a.png' } };
    const iconify: TileIcon = { ...base, source: { kind: 'iconify', id: 'mdi:home' } };
    expect(isFfmpegIcon(gif)).toBe(true);
    expect(isFfmpegIcon(png)).toBe(false);
    expect(isFfmpegIcon(iconify)).toBe(false);
  });
});

describe('buildOverlayCommand', () => {
  it('overlays a PNG onto a GIF tile with in-graph palette', () => {
    const cmd = buildOverlayCommand({ gifTile: true, hasPng: true }, files);
    expect(cmd.inputs).toEqual(['-i', 't.gif', '-i', 'o.png']);
    expect(cmd.filter).toBe(
      '[0:v][1:v]overlay=0:0[p];[p]split[s0][s1];[s0]palettegen=stats_mode=full[pal];[s1][pal]paletteuse=dither=floyd_steinberg[out]',
    );
    expect(cmd.extraOutputArgs).toEqual([]);
  });

  it('outputs a single frame for PNG tiles', () => {
    const cmd = buildOverlayCommand({ gifTile: false, hasPng: true }, { ...files, tile: 't.png' });
    expect(cmd.filter).toBe('[0:v][1:v]overlay=0:0[p];[p]null[out]');
    expect(cmd.extraOutputArgs).toEqual(['-frames:v', '1']);
  });

  it('loops and scales an animated GIF icon, label PNG on top', () => {
    const cmd = buildOverlayCommand(
      { gifTile: true, hasPng: true, gifIconRect: { x: 10, y: 5, w: 40, h: 30 } },
      files,
    );
    expect(cmd.inputs).toEqual(['-i', 't.gif', '-i', 'o.png', '-ignore_loop', '0', '-i', 'i.gif']);
    expect(cmd.filter.startsWith(
      '[2:v]scale=40:30:flags=lanczos[ic];[0:v][ic]overlay=10:5:shortest=1[g];[g][1:v]overlay=0:0[p];',
    )).toBe(true);
  });

  it('handles a GIF icon without a PNG layer', () => {
    const cmd = buildOverlayCommand({ gifTile: true, hasPng: false, gifIconRect: { x: 0, y: 0, w: 10, h: 10 } }, files);
    expect(cmd.inputs).toEqual(['-i', 't.gif', '-ignore_loop', '0', '-i', 'i.gif']);
    expect(cmd.filter).toContain('[1:v]scale=10:10');
    expect(cmd.filter).toContain('[g]split[s0][s1]');
  });
});
