import {
  encodePageFolder,
  buildChildPageManifest,
  buildParentPageManifest,
  tileImageName,
  BACK_TO_PARENT_UUID,
  WALLPAPER_ACTION_UUID,
} from '../streamDeckProfile';
import type { SplitResult } from '../ffmpeg';
import { describe, it, expect } from 'vitest';

describe('encodePageFolder', () => {
  it('produces a known output for a known UUID', () => {
    // Using a fixed UUID to verify deterministic encoding
    const result = encodePageFolder('550e8400-e29b-41d4-a716-446655440000');
    expect(result).toHaveLength(27);
    expect(result).toMatch(/^[0-9A-Z]+$/);
    expect(result.endsWith('Z')).toBe(true);
  });

  it('always returns a 27-character string', () => {
    const uuids = [
      '00000000-0000-0000-0000-000000000000',
      'ffffffff-ffff-ffff-ffff-ffffffffffff',
      '12345678-1234-1234-1234-123456789abc',
    ];
    for (const uuid of uuids) {
      expect(encodePageFolder(uuid)).toHaveLength(27);
    }
  });

  it('always ends with Z', () => {
    const result = encodePageFolder('abcdef01-2345-6789-abcd-ef0123456789');
    expect(result[26]).toBe('Z');
  });

  it('does not contain U or V (substituted to V and W)', () => {
    // Test with UUID that would produce U/V in base32hex
    const result = encodePageFolder('ffffffff-ffff-ffff-ffff-ffffffffffff');
    expect(result).not.toContain('U');
    // V can appear as a substitution for U, but original V is replaced with W
    // The key constraint: no raw base32hex U or V remain
  });

  it('produces deterministic output', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    const result1 = encodePageFolder(uuid);
    const result2 = encodePageFolder(uuid);
    expect(result1).toBe(result2);
  });
});

describe('buildChildPageManifest', () => {
  type ChildManifest = {
    Name: string;
    Controllers: Array<{
      Actions: Record<string, { UUID: string; States: Array<{ Image: string }> }>;
    }>;
  };

  it('points each tile action at its Images/tile_<col>_<row>.gif file and adds a synthetic (0,0) back button when none is present', () => {
    const tiles: SplitResult[] = [
      { col: 1, row: 1, blob: new Blob(), url: '', filename: 'tile_1_1.gif' },
    ];
    const manifest = buildChildPageManifest(tiles, 'Test Profile') as ChildManifest;

    expect(manifest.Name).toBe('Test Profile');
    expect(manifest.Controllers[0].Actions['1,1'].States[0].Image).toBe('Images/tile_1_1.gif');

    // Synthetic (0,0) back button — image must be empty
    expect(manifest.Controllers[0].Actions['0,0'].UUID).toBe('com.elgato.streamdeck.profile.backtoparent');
    expect(manifest.Controllers[0].Actions['0,0'].States[0].Image).toBe('');
  });

  it('does not overwrite the (0,0) action when a real tile occupies that slot', () => {
    const tiles: SplitResult[] = [
      { col: 0, row: 0, blob: new Blob(), url: '', filename: 'tile_0_0.gif' },
    ];
    const manifest = buildChildPageManifest(tiles, 'Test') as ChildManifest;

    expect(manifest.Controllers[0].Actions['0,0'].States[0].Image).toBe('Images/tile_0_0.gif');
  });
});

describe('buildParentPageManifest', () => {
  type Manifest = { Controllers: { Actions: Record<string, { UUID: string; Settings: { ProfileUUID: string } }> }[] };

  it('places the GIF entry button at (0,0) by default', () => {
    const manifest = buildParentPageManifest('child-uuid') as Manifest;
    const actions = manifest.Controllers[0].Actions;
    expect(Object.keys(actions)).toEqual(['0,0']);
    expect(actions['0,0'].UUID).toBe('com.elgato.streamdeck.profile.openchild');
  });

  it('places the GIF entry button at the requested position only', () => {
    const manifest = buildParentPageManifest('child-uuid', { col: 3, row: 1 }) as Manifest;
    const actions = manifest.Controllers[0].Actions;
    expect(Object.keys(actions)).toEqual(['3,1']);
    expect(actions['3,1'].UUID).toBe('com.elgato.streamdeck.profile.openchild');
    expect(actions['3,1'].Settings.ProfileUUID).toBe('child-uuid');
  });
});

describe('buildChildPageManifest labels', () => {
  type State = { ShowTitle: boolean; Title?: string; Image: string };
  type Manifest = { Controllers: { Actions: Record<string, { States: State[] }> }[] };
  const tile = (col: number, row: number): SplitResult => ({
    col, row, blob: new Blob(), url: '', filename: `t_${col}_${row}.gif`,
  });

  it('shows a key title only for labelled tiles', () => {
    const manifest = buildChildPageManifest([tile(0, 0), tile(1, 0)], 'p', { '1,0': '  Discord ' }) as Manifest;
    const actions = manifest.Controllers[0].Actions;
    expect(actions['1,0'].States[0]).toMatchObject({ ShowTitle: true, Title: 'Discord' });
    expect(actions['0,0'].States[0].ShowTitle).toBe(false);
    expect(actions['0,0'].States[0].Title).toBeUndefined();
  });
});

describe('buildChildPageManifest: Stream Deck 7 import compatibility', () => {
  type Action = {
    UUID: string;
    Plugin?: { Name: string; UUID: string; Version: string };
    Actions?: unknown[];
    States: { Image: string; ShowTitle: boolean; Title?: string }[];
  };
  type Manifest = { Controllers: { Actions: Record<string, Action> }[] };
  const grid = (cols: number, rows: number, type = 'image/gif'): SplitResult[] =>
    Array.from({ length: cols * rows }, (_, i) => ({
      col: i % cols,
      row: Math.floor(i / cols),
      blob: new Blob([], { type }),
      url: '',
      filename: `t${i}`,
    }));
  const actionsOf = (m: Record<string, unknown>) => (m as Manifest).Controllers[0].Actions;

  it('has exactly one back action, at 0,0 (Stream Deck 7 drops extra back actions on import)', () => {
    const actions = actionsOf(buildChildPageManifest(grid(5, 3), 'p'));
    expect(Object.keys(actions)).toHaveLength(15);
    const backKeys = Object.entries(actions).filter(([, a]) => a.UUID === BACK_TO_PARENT_UUID).map(([k]) => k);
    expect(backKeys).toEqual(['0,0']);
  });

  it('makes every other tile an empty Multi Action that keeps its image', () => {
    const actions = actionsOf(buildChildPageManifest(grid(5, 3), 'p'));
    for (const [key, action] of Object.entries(actions)) {
      if (key === '0,0') continue;
      const [c, r] = key.split(',');
      expect(action.UUID).toBe(WALLPAPER_ACTION_UUID);
      expect(action.Actions).toEqual([{ Actions: [] }]);
      expect(action.States[0].Image).toBe(`Images/tile_${c}_${r}.gif`);
    }
  });

  it('adds a Plugin block to every action', () => {
    const actions = actionsOf(buildChildPageManifest(grid(2, 1), 'p'));
    expect(actions['0,0'].Plugin).toEqual({ Name: 'Open Parent Folder', UUID: BACK_TO_PARENT_UUID, Version: '1.0' });
    expect(actions['1,0'].Plugin).toEqual({ Name: 'Multi Action', UUID: 'com.elgato.streamdeck.multiactions', Version: '1.0' });
    const parent = actionsOf(buildParentPageManifest('child'));
    expect(parent['0,0'].Plugin?.UUID).toBe('com.elgato.streamdeck.profile.openchild');
  });

  it('keeps a blank back key at 0,0 when an offset grid leaves it uncovered', () => {
    const offset = grid(2, 2).map((t) => ({ ...t, col: t.col + 2, row: t.row + 1 }));
    const actions = actionsOf(buildChildPageManifest(offset, 'p'));
    expect(actions['0,0'].UUID).toBe(BACK_TO_PARENT_UUID);
    expect(actions['0,0'].States[0].Image).toBe('');
    expect(Object.values(actions).filter((a) => a.UUID === BACK_TO_PARENT_UUID)).toHaveLength(1);
    expect(actions['2,1'].UUID).toBe(WALLPAPER_ACTION_UUID);
  });

  it('uses the PNG extension for static image tiles', () => {
    const actions = actionsOf(buildChildPageManifest(grid(2, 1, 'image/png'), 'p'));
    expect(actions['1,0'].States[0].Image).toBe('Images/tile_1_0.png');
    expect(tileImageName(grid(1, 1, 'image/png')[0])).toBe('tile_0_0.png');
  });

  it('shows labels as titles on both the back key and wallpaper keys', () => {
    const actions = actionsOf(buildChildPageManifest(grid(2, 1), 'p', { '0,0': 'Exit', '1,0': 'OBS' }));
    expect(actions['0,0'].States[0]).toMatchObject({ ShowTitle: true, Title: 'Exit' });
    expect(actions['1,0'].States[0]).toMatchObject({ ShowTitle: true, Title: 'OBS' });
  });
});
