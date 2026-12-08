import type { RefObject } from 'react';

export type { SplitResult, SplitProgress } from '../services/ffmpeg';
export type { Preset } from '../constants/presets';
export type { TilePosition } from '../services/streamDeckProfile';

export type AppMode = 'splitter' | 'screensaver';

export interface GiphyGif {
  id: string;
  title: string;
  images: {
    original: { url: string };
    fixed_width: { url: string; width: string; height: string };
  };
}

export interface SyncedSrcs {
  orig: string;
  crop: string;
}

export interface FileDropZoneProps {
  file: File | null;
  preview: string | null;
  cropSyncKey: number;
  isDragOver: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  formatSize: (bytes: number) => string;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export interface DeviceConfigProps {
  appMode: AppMode;
  presetIndex: number;
  cutoffMode: boolean;
  customCropEnabled: boolean;
  customLoopEnabled: boolean;
  customGridEnabled: boolean;
  customCols: number;
  customRows: number;
  gridOffsetCol: number;
  gridOffsetRow: number;
  deviceCols: number | null;
  deviceRows: number | null;
  gridReady: boolean;
  targetWidth: number;
  targetHeight: number;
  preset: import('../constants/presets').Preset;
  basePreset: import('../constants/presets').Preset;
  isCropping: boolean;
  isSplitting: boolean;
  onPresetChange: (index: number) => void;
  onCutoffToggle: (checked: boolean) => void;
  onCustomCropToggle: (checked: boolean) => void;
  onCustomLoopToggle: (checked: boolean) => void;
  onCustomGridToggle: (checked: boolean) => void;
  onCustomColsChange: (cols: number) => void;
  onCustomRowsChange: (rows: number) => void;
  onGridOffsetChange: (col: number, row: number) => void;
  onDeviceColsChange: (cols: number) => void;
  onDeviceRowsChange: (rows: number) => void;
}

export interface CropPreviewProps {
  appMode: AppMode;
  preset: import('../constants/presets').Preset;
  file: File | null;
  preview: string | null;
  croppedPreview: string | null;
  isCropping: boolean;
  isSplitting: boolean;
  loading: boolean;
  error: string | null;
  syncedSrcs: SyncedSrcs | null;
  cropSyncKey: number;
  targetWidth: number;
  targetHeight: number;
  originalSize: { w: number; h: number } | null;
  progressLabel: string;
  customCropEnabled: boolean;
  customLoopEnabled: boolean;
  gifDuration: number | null;
  trimRange: { start: number; end: number } | null;
  filmstripFrames: string[];
  screensaverFrameTime: number;
  screensaverFramePreview: string | null;
  onSplit: () => void;
  onCropOffsetChange: (x: number, y: number) => void;
  onTrimChange: (start: number, end: number) => void;
  onScreensaverFrameChange: (time: number) => void;
}

export interface ResultsPanelProps {
  file: File | null;
  croppedPreview: string | null;
  isSplitting: boolean;
  results: import('../services/ffmpeg').SplitResult[];
  tilesReady: boolean;
  tileSyncKey: number;
  preset: import('../constants/presets').Preset;
  basePreset: import('../constants/presets').Preset;
  customGridEnabled: boolean;
  gridOffsetCol: number;
  gridOffsetRow: number;
  previewTileSize: number;
  scaledGap: number;
  zipping: boolean;
  zippingProfile: boolean;
  entryPos: import('../services/streamDeckProfile').TilePosition;
  resultsRef: RefObject<HTMLDivElement | null>;
  onTileLoad: () => void;
  onDownloadZip: () => void;
  onDownloadProfile: () => void;
  onEntryPosChange: (pos: import('../services/streamDeckProfile').TilePosition) => void;
  tileIcons: TileIcons;
  selectedTileKey: string | null;
  /** Icons can be edited (results exist and the icon picker is open). */
  iconsEnabled: boolean;
  iconPanel: React.ReactNode;
  iconPickerOpen: boolean;
  onToggleIconPicker: () => void;
  downloadError: string | null;
  onTileSelect: (key: string | null) => void;
  /** Raw drag payload dropped onto the tile with the given "col,row". */
  onIconDrop: (key: string, raw: string) => void;
}

export type TileIconSource =
  | { kind: 'iconify'; id: string }
  | { kind: 'upload'; file: Blob; mime: string; url: string; name: string };

export interface TileIcon {
  source: TileIconSource;
  /** Icon color for single-color Iconify icons (ignored for uploads). */
  color: string;
  /** Icon size as a fraction of the tile (0.3–0.9). */
  scale: number;
  shadow: boolean;
  /** Optional text label; '' = none. */
  label: string;
}

/** Tile icons keyed by the tile's own `"col,row"` (relative to the split results). */
export type TileIcons = Record<string, TileIcon>;
