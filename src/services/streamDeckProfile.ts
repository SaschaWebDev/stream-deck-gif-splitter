import JSZip from 'jszip';
import type { SplitResult } from './ffmpeg';

export interface TilePosition {
  col: number;
  row: number;
}

export const OPEN_CHILD_UUID = 'com.elgato.streamdeck.profile.openchild';
export const BACK_TO_PARENT_UUID = 'com.elgato.streamdeck.profile.backtoparent';
/** Built-in "Multi Action". With no steps it does nothing, so it serves as an image-only wallpaper key. */
export const WALLPAPER_ACTION_UUID = 'com.elgato.streamdeck.multiactions.routine';

/** The `Plugin` block Stream Deck (6.9+ and 7.x) writes for each built-in action. */
const ACTION_PLUGINS: Record<string, { Name: string; UUID: string; Version: string }> = {
  [OPEN_CHILD_UUID]: { Name: 'Create Folder', UUID: OPEN_CHILD_UUID, Version: '1.0' },
  [BACK_TO_PARENT_UUID]: { Name: 'Open Parent Folder', UUID: BACK_TO_PARENT_UUID, Version: '1.0' },
  [WALLPAPER_ACTION_UUID]: { Name: 'Multi Action', UUID: 'com.elgato.streamdeck.multiactions', Version: '1.0' },
};

/** Adds the per-action fields Stream Deck writes in its own exports (Plugin, Resources). */
function withPluginFields(action: Record<string, unknown>): Record<string, unknown> {
  const plugin = ACTION_PLUGINS[action.UUID as string];
  return { ...action, ...(plugin ? { Plugin: plugin } : {}), Resources: null };
}

/** File name of a tile image, extension from its blob type (static image mode produces PNG tiles). */
export function tileImageName(tile: SplitResult): string {
  const ext = tile.blob.type === 'image/png' ? 'png' : 'gif';
  return `tile_${tile.col}_${tile.row}.${ext}`;
}

const BASE32HEX = '0123456789ABCDEFGHIJKLMNOPQRSTUV';

/**
 * Converts a UUID to the 27-char encoded folder name used by Stream Deck profiles.
 * Uses base32hex encoding of the raw UUID bytes, then V→W / U→V substitution, then appends Z.
 */
export function encodePageFolder(uuid: string): string {
  const hex = uuid.replace(/-/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.substring(i, i + 2), 16));
  }
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let encoded = '';
  for (let i = 0; i < bits.length; i += 5) {
    encoded += BASE32HEX[parseInt(bits.substring(i, i + 5).padEnd(5, '0'), 2)];
  }
  encoded = encoded.substring(0, 26).replace(/V/g, 'W').replace(/U/g, 'V');
  return encoded + 'Z';
}

function buildRootManifest(
  profileName: string,
  parentPageUUID: string,
  deviceModel: string,
): Record<string, unknown> {
  return {
    AppIdentifier: '',
    Device: {
      Model: deviceModel,
      UUID: '',
    },
    Name: profileName,
    Pages: {
      Current: parentPageUUID,
      Default: parentPageUUID,
      Pages: [parentPageUUID],
    },
    Version: '2.0',
  };
}

export function buildParentPageManifest(
  childProfileUUID: string,
  entryPos: TilePosition = { col: 0, row: 0 },
): Record<string, unknown> {
  return {
    Controllers: [
      {
        Actions: {
          [`${entryPos.col},${entryPos.row}`]: withPluginFields({
            ActionID: crypto.randomUUID(),
            LinkedTitle: false,
            Name: 'Create Folder',
            Settings: {
              ProfileUUID: childProfileUUID,
            },
            State: 0,
            States: [
              {
                FontFamily: '',
                FontSize: 9,
                FontStyle: '',
                FontUnderline: false,
                Image: '',
                OutlineThickness: 2,
                ShowTitle: true,
                TitleAlignment: 'middle',
                TitleColor: '#ffffff',
                Title: 'GIF',
              },
            ],
            UUID: OPEN_CHILD_UUID,
          }),
        },
        Type: 'Keypad',
      },
    ],
    Icon: '',
    Name: '',
  };
}

function tileState(image: string, label: string): Record<string, unknown> {
  return {
    FontFamily: '',
    FontSize: 9,
    FontStyle: '',
    FontUnderline: false,
    Image: image,
    OutlineThickness: 2,
    ShowTitle: label.length > 0,
    TitleAlignment: 'bottom',
    TitleColor: '#ffffff',
    ...(label ? { Title: label } : {}),
  };
}

/**
 * Folder page holding the wallpaper. Key 0,0 is the folder's single back key.
 * Every other tile is an empty Multi Action: Stream Deck 7 keeps only one back action
 * per folder page when importing a profile, and drops the others with their images.
 */
export function buildChildPageManifest(
  tiles: SplitResult[],
  profileName: string,
  labels: Record<string, string> = {},
): Record<string, unknown> {
  const actions: Record<string, unknown> = {};

  for (const tile of tiles) {
    const key = `${tile.col},${tile.row}`;
    const label = labels[key]?.trim() ?? '';
    const state = tileState(`Images/${tileImageName(tile)}`, label);
    actions[key] = key === '0,0'
      ? withPluginFields({
          ActionID: crypto.randomUUID(),
          LinkedTitle: false,
          Name: 'Back',
          Settings: {},
          State: 0,
          States: [state],
          UUID: BACK_TO_PARENT_UUID,
        })
      : withPluginFields({
          ActionID: crypto.randomUUID(),
          Actions: [{ Actions: [] }],
          LinkedTitle: false,
          Name: 'Multi Action',
          Settings: {},
          State: 0,
          States: [state],
          UUID: WALLPAPER_ACTION_UUID,
        });
  }

  // Keep a back key at 0,0 even when no tile covers it (custom grid offset),
  // so the folder can always be left.
  if (!actions['0,0']) {
    actions['0,0'] = withPluginFields({
      ActionID: crypto.randomUUID(),
      LinkedTitle: false,
      Name: 'Back',
      Settings: {},
      State: 0,
      States: [tileState('', '')],
      UUID: BACK_TO_PARENT_UUID,
    });
  }

  return {
    Controllers: [
      {
        Actions: actions,
        Type: 'Keypad',
      },
    ],
    Icon: '',
    Name: profileName,
  };
}

export async function generateStreamDeckProfile(
  results: SplitResult[],
  profileName: string,
  deviceModel: string,
  entryPos?: TilePosition,
  labels?: Record<string, string>,
): Promise<Blob> {
  const rootUUID = crypto.randomUUID().toUpperCase();
  const parentPageUUID = crypto.randomUUID();
  const childPageUUID = crypto.randomUUID();

  const rootManifestJson = JSON.stringify(buildRootManifest(profileName, parentPageUUID, deviceModel));
  const parentManifestJson = JSON.stringify(buildParentPageManifest(childPageUUID, entryPos));
  const childManifestJson = JSON.stringify(buildChildPageManifest(results, profileName, labels));

  const zip = new JSZip();
  const rootFolder = zip.folder(`${rootUUID}.sdProfile`)!;

  rootFolder.file('manifest.json', rootManifestJson);
  rootFolder.file('manifest.json.bak', rootManifestJson);
  rootFolder.folder('Images');

  const profilesFolder = rootFolder.folder('Profiles')!;

  // Parent page — has a single "GIF" button that opens the child
  const parentFolder = profilesFolder.folder(encodePageFolder(parentPageUUID))!;
  parentFolder.file('manifest.json', parentManifestJson);
  parentFolder.file('manifest.json.bak', parentManifestJson);
  parentFolder.folder('Images');

  // Child page — the wallpaper grid with tile images
  const childFolder = profilesFolder.folder(encodePageFolder(childPageUUID))!;
  childFolder.file('manifest.json', childManifestJson);
  childFolder.file('manifest.json.bak', childManifestJson);

  const imagesFolder = childFolder.folder('Images')!;
  for (const tile of results) {
    imagesFolder.file(tileImageName(tile), tile.blob);
  }

  return zip.generateAsync({ type: 'blob' });
}
