import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useFileUpload } from './hooks/useFileUpload';
import { useDeviceConfig } from './hooks/useDeviceConfig';
import { useGifProcessor } from './hooks/useGifProcessor';
import { useGifSync } from './hooks/useGifSync';
import { useAutoScroll } from './hooks/useAutoScroll';
import { useDownload } from './hooks/useDownload';
import { useTileIcons, labelsFromIcons } from './hooks/useTileIcons';
import { getImageSize, prepareOverlayJobs } from './services/iconOverlay';
import { decodeIconDrag } from './utils/iconDrag';
import { PRESETS } from './constants/presets';
import { formatSize } from './utils/format';
import { parseGifDuration } from './utils/gifDuration';
import { HeroSection } from './components/HeroSection';
import { FileDropZone } from './components/FileDropZone';
import { GifSourceTabs } from './components/GifSourceTabs';
import { DeviceConfig } from './components/DeviceConfig';
import { CropPreview } from './components/CropPreview';
import { ResultsPanel } from './components/ResultsPanel';
import { ScreensaverPanel } from './components/ScreensaverPanel';
import { UserManual } from './components/UserManual';
import { IconPicker } from './components/IconPicker';
import type { AppMode, SplitResult, TilePosition } from './types';
import './App.css';

function App() {
  const {
    file,
    preview,
    originalSize,
    isDragOver,
    fileInputRef,
    setFileWithPreview,
    clearFile: clearUpload,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleInputChange,
  } = useFileUpload();

  const [customCropEnabled, setCustomCropEnabled] = useState(false);
  const [customLoopEnabled, setCustomLoopEnabled] = useState(false);
  const [trimRange, setTrimRange] = useState<{ start: number; end: number } | null>(null);
  const [gifDuration, setGifDuration] = useState<number | null>(null);
  const [filmstripFrames, setFilmstripFrames] = useState<string[]>([]);
  const [appMode, setAppMode] = useState<AppMode>('splitter');
  const [screensaverFrameTime, setScreensaverFrameTime] = useState(0);
  const [screensaverFramePreview, setScreensaverFramePreview] = useState<string | null>(null);
  const [rawEntryPos, setEntryPos] = useState<TilePosition>({ col: 0, row: 0 });
  const trimRangeRef = useRef<{ start: number; end: number } | null>(null);
  const cropOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const screensaverFrameTimeRef = useRef(0);
  const screensaverFramePreviewRef = useRef<string | null>(null);

  const {
    presetIndex,
    setPresetIndex,
    rawCutoffMode,
    cutoffMode,
    setCutoffMode,
    preset,
    basePreset,
    gap,
    targetWidth,
    targetHeight,
    previewTileSize,
    scaledGap,
    customGridEnabled,
    setCustomGridEnabled,
    customCols,
    setCustomCols,
    customRows,
    setCustomRows,
    gridOffsetCol,
    setGridOffsetCol,
    gridOffsetRow,
    setGridOffsetRow,
    deviceCols,
    setDeviceCols,
    deviceRows,
    setDeviceRows,
    gridReady,
  } = useDeviceConfig(appMode);

  const {
    croppedPreview,
    isCropping,
    results,
    tilesReady,
    error,
    screensaverResult,
    animatedScreensaverResult,
    cropSyncKey,
    tileSyncKey,
    loading,
    isSplitting,
    progressLabel,
    performCrop,
    performSplit,
    performGenerateScreensaver,
    extractCroppedFrame,
    extractFrames,
    overlayTiles,
    handleTileLoad,
    resetProcessor,
    clearResults,
    clearCroppedPreview,
  } = useGifProcessor();

  const syncedSrcs = useGifSync(preview, croppedPreview, isCropping, cropSyncKey);
  const resultsRef = useAutoScroll(isSplitting);
  const { zipping, zippingProfile, downloadError, downloadZip, downloadProfile } = useDownload();
  const {
    icons: tileIcons,
    selectedKey: selectedTileKey,
    uploads: iconUploads,
    uploadError: iconUploadError,
    selectTile,
    applyIcon,
    updateIcon,
    removeIcon,
    clearIcons,
    addUpload,
  } = useTileIcons(results);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  const handleToggleIconPicker = useCallback(() => {
    // Closing the picker also drops the key selection, since keys stop being editable
    if (iconPickerOpen) selectTile(null);
    setIconPickerOpen(!iconPickerOpen);
  }, [iconPickerOpen, selectTile]);

  // --- Coordination handlers ---

  const updateFramePreview = useCallback((url: string | null) => {
    if (screensaverFramePreviewRef.current) URL.revokeObjectURL(screensaverFramePreviewRef.current);
    screensaverFramePreviewRef.current = url;
    setScreensaverFramePreview(url);
  }, []);

  const handleClearFile = useCallback(async () => {
    await resetProcessor();
    clearUpload();
    setCustomCropEnabled(false);
    setCustomLoopEnabled(false);
    setCustomGridEnabled(false);
    setGridOffsetCol(0);
    setGridOffsetRow(0);
    setTrimRange(null);
    trimRangeRef.current = null;
    cropOffsetRef.current = null;
    setGifDuration(null);
    setScreensaverFrameTime(0);
    screensaverFrameTimeRef.current = 0;
    updateFramePreview(null);
    filmstripFrames.forEach((url) => URL.revokeObjectURL(url));
    setFilmstripFrames([]);
  }, [resetProcessor, clearUpload, setCustomGridEnabled, setGridOffsetCol, setGridOffsetRow, filmstripFrames, updateFramePreview]);

  const getTargetSizeForMode = useCallback((mode: AppMode) => {
    const includeGaps = mode === 'splitter' && rawCutoffMode && !basePreset.variableGrid;
    return {
      width: basePreset.cols * basePreset.tileWidth + (includeGaps ? (basePreset.cols - 1) * basePreset.gap : 0),
      height: basePreset.rows * basePreset.tileHeight + (includeGaps ? (basePreset.rows - 1) * basePreset.gap : 0),
    };
  }, [basePreset, rawCutoffMode]);

  const handleOutputModeChange = useCallback(async (newMode: AppMode) => {
    if (newMode === appMode || !file || file.type !== 'image/gif') return;

    setAppMode(newMode);
    setCustomGridEnabled(false);
    setGridOffsetCol(0);
    setGridOffsetRow(0);
    setCustomLoopEnabled(false);
    setTrimRange(null);
    trimRangeRef.current = null;
    cropOffsetRef.current = null;
    setScreensaverFrameTime(0);
    screensaverFrameTimeRef.current = 0;
    updateFramePreview(null);
    clearResults();
    await clearCroppedPreview();

    if (gridReady) {
      const { width, height } = getTargetSizeForMode(newMode);
      await performCrop(file, width, height);
    }
  }, [appMode, file, setCustomGridEnabled, setGridOffsetCol, setGridOffsetRow, updateFramePreview, clearResults, clearCroppedPreview, gridReady, getTargetSizeForMode, performCrop]);

  const handleFileUpload = useCallback(async (f: File) => {
    if (!f.type.startsWith('image/')) return;
    const nextMode: AppMode = f.type === 'image/gif' ? 'splitter' : 'screensaver';
    setAppMode(nextMode);
    await resetProcessor();
    setTrimRange(null);
    trimRangeRef.current = null;
    cropOffsetRef.current = null;
    setCustomLoopEnabled(false);
    setScreensaverFrameTime(0);
    screensaverFrameTimeRef.current = 0;
    updateFramePreview(null);
    filmstripFrames.forEach((url) => URL.revokeObjectURL(url));
    setFilmstripFrames([]);
    const duration = await parseGifDuration(f);
    setGifDuration(duration);
    await setFileWithPreview(f);
    // Variable-grid devices block cropping until the user has entered their grid
    if (gridReady) {
      const { width, height } = getTargetSizeForMode(nextMode);
      await performCrop(f, width, height);
    }
    // Extract filmstrip frames after crop (non-critical — uses isolated FFmpeg instance)
    if (duration > 0) {
      try {
        const frames = await extractFrames(f, duration, 7);
        setFilmstripFrames(frames);
      } catch {
        // Filmstrip extraction failed, continue without it
      }
    }
  }, [resetProcessor, setFileWithPreview, performCrop, extractFrames, filmstripFrames, updateFramePreview, gridReady, getTargetSizeForMode]);

  const handlePresetChange = useCallback(async (newIndex: number) => {
    setPresetIndex(newIndex);
    setCutoffMode(true);
    setCustomGridEnabled(false);
    cropOffsetRef.current = null;
    const p = PRESETS[newIndex];

    clearResults();

    if (p.variableGrid) {
      // Grid not entered yet — stay in the prompt state until the user provides it.
      // Previously entered values are remembered for the session, so re-crop with those.
      if (deviceCols == null || deviceRows == null) {
        if (file) await clearCroppedPreview();
        return;
      }
      const tw = deviceCols * p.tileWidth;
      const th = deviceRows * p.tileHeight;
      if (file) {
        await clearCroppedPreview();
        const tr = trimRangeRef.current;
        await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
      }
      return;
    }

    const gap = appMode === 'splitter' ? p.gap : 0;
    const tw = p.cols * p.tileWidth + (p.cols - 1) * gap;
    const th = p.rows * p.tileHeight + (p.rows - 1) * gap;

    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, appMode, deviceCols, deviceRows, setPresetIndex, setCutoffMode, setCustomGridEnabled, clearResults, clearCroppedPreview, performCrop]);

  const handleCutoffToggle = useCallback(async (checked: boolean) => {
    setCutoffMode(checked);
    // Changing cutoff changes canvas size, so reset crop offset
    cropOffsetRef.current = null;
    const tw = preset.cols * preset.tileWidth + (checked ? (preset.cols - 1) * preset.gap : 0);
    const th = preset.rows * preset.tileHeight + (checked ? (preset.rows - 1) * preset.gap : 0);

    clearResults();

    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, setCutoffMode, preset, clearResults, clearCroppedPreview, performCrop]);

  const handleCustomCropToggle = useCallback(async (checked: boolean) => {
    setCustomCropEnabled(checked);
    if (!checked) {
      cropOffsetRef.current = null;
      clearResults();
      if (file) {
        await clearCroppedPreview();
        const tr = trimRangeRef.current;
        await performCrop(file, targetWidth, targetHeight, undefined, undefined, tr?.start, tr?.end);
      }
    }
  }, [file, targetWidth, targetHeight, clearResults, clearCroppedPreview, performCrop]);

  const handleCropOffsetChange = useCallback(async (x: number, y: number) => {
    cropOffsetRef.current = { x, y };
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, targetWidth, targetHeight, x, y, tr?.start, tr?.end);
    }
  }, [file, targetWidth, targetHeight, clearResults, clearCroppedPreview, performCrop]);

  const handleCustomLoopToggle = useCallback(async (checked: boolean) => {
    setCustomLoopEnabled(checked);
    if (!checked) {
      setTrimRange(null);
      trimRangeRef.current = null;
      clearResults();
      if (file) {
        await clearCroppedPreview();
        const co = cropOffsetRef.current;
        await performCrop(file, targetWidth, targetHeight, co?.x, co?.y);
      }
    }
  }, [file, targetWidth, targetHeight, clearResults, clearCroppedPreview, performCrop]);

  const handleTrimChange = useCallback(async (start: number, end: number) => {
    setTrimRange({ start, end });
    trimRangeRef.current = { start, end };
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const co = cropOffsetRef.current;
      await performCrop(file, targetWidth, targetHeight, co?.x, co?.y, start, end);
    }
  }, [file, targetWidth, targetHeight, clearResults, clearCroppedPreview, performCrop]);

  const handleCustomGridToggle = useCallback(async (checked: boolean) => {
    setCustomGridEnabled(checked);
    setGridOffsetCol(0);
    setGridOffsetRow(0);
    // Changing grid dimensions changes canvas size, so reset crop offset
    cropOffsetRef.current = null;
    if (!checked) {
      // Revert to native grid dimensions and re-crop
      const tw = basePreset.cols * basePreset.tileWidth + (cutoffMode ? (basePreset.cols - 1) * basePreset.gap : 0);
      const th = basePreset.rows * basePreset.tileHeight + (cutoffMode ? (basePreset.rows - 1) * basePreset.gap : 0);
      clearResults();
      if (file) {
        await clearCroppedPreview();
        const tr = trimRangeRef.current;
        await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
      }
    } else {
      // Initialize custom cols/rows to device native
      setCustomCols(basePreset.cols);
      setCustomRows(basePreset.rows);
    }
  }, [file, basePreset, cutoffMode, setCustomGridEnabled, setCustomCols, setCustomRows, setGridOffsetCol, setGridOffsetRow, clearResults, clearCroppedPreview, performCrop]);

  const handleCustomColsChange = useCallback(async (cols: number) => {
    setCustomCols(cols);
    // Clamp offset so the area stays within bounds
    const maxOff = basePreset.cols - cols;
    if (gridOffsetCol > maxOff) setGridOffsetCol(Math.max(0, maxOff));
    // Canvas size changed, reset crop offset
    cropOffsetRef.current = null;
    const tw = cols * basePreset.tileWidth + (cutoffMode ? (cols - 1) * basePreset.gap : 0);
    const th = customRows * basePreset.tileHeight + (cutoffMode ? (customRows - 1) * basePreset.gap : 0);
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, basePreset, cutoffMode, customRows, gridOffsetCol, setCustomCols, setGridOffsetCol, clearResults, clearCroppedPreview, performCrop]);

  const handleCustomRowsChange = useCallback(async (rows: number) => {
    setCustomRows(rows);
    // Clamp offset so the area stays within bounds
    const maxOff = basePreset.rows - rows;
    if (gridOffsetRow > maxOff) setGridOffsetRow(Math.max(0, maxOff));
    // Canvas size changed, reset crop offset
    cropOffsetRef.current = null;
    const tw = customCols * basePreset.tileWidth + (cutoffMode ? (customCols - 1) * basePreset.gap : 0);
    const th = rows * basePreset.tileHeight + (cutoffMode ? (rows - 1) * basePreset.gap : 0);
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, basePreset, cutoffMode, customCols, gridOffsetRow, setCustomRows, setGridOffsetRow, clearResults, clearCroppedPreview, performCrop]);

  const handleGridOffsetChange = useCallback((col: number, row: number) => {
    setGridOffsetCol(col);
    setGridOffsetRow(row);
  }, [setGridOffsetCol, setGridOffsetRow]);

  // Custom grid is never available for variable-grid devices (the user already
  // defines the exact grid), so no subset clamping is needed here.
  const handleDeviceColsChange = useCallback(async (cols: number) => {
    setDeviceCols(cols);
    // Grid still incomplete — stay in the prompt state until rows are entered too
    if (deviceRows == null) return;
    // Canvas size changed, reset crop offset
    cropOffsetRef.current = null;
    const p = PRESETS[presetIndex];
    // No gap term — variable-grid devices have gap 0 and cutoff is forced off
    const tw = cols * p.tileWidth;
    const th = deviceRows * p.tileHeight;
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, presetIndex, deviceRows, setDeviceCols, clearResults, clearCroppedPreview, performCrop]);

  const handleDeviceRowsChange = useCallback(async (rows: number) => {
    setDeviceRows(rows);
    // Grid still incomplete — stay in the prompt state until cols are entered too
    if (deviceCols == null) return;
    // Canvas size changed, reset crop offset
    cropOffsetRef.current = null;
    const p = PRESETS[presetIndex];
    // No gap term — variable-grid devices have gap 0 and cutoff is forced off
    const tw = deviceCols * p.tileWidth;
    const th = rows * p.tileHeight;
    clearResults();
    if (file) {
      await clearCroppedPreview();
      const tr = trimRangeRef.current;
      await performCrop(file, tw, th, undefined, undefined, tr?.start, tr?.end);
    }
  }, [file, presetIndex, deviceCols, setDeviceRows, clearResults, clearCroppedPreview, performCrop]);

  const handleScreensaverFrameChange = useCallback((time: number) => {
    const max = gifDuration ?? 0;
    const clamped = Math.max(0, Math.min(max, time));
    setScreensaverFrameTime(clamped);
    screensaverFrameTimeRef.current = clamped;
  }, [gifDuration]);

  // Re-extract a static preview frame whenever the cropped GIF, selected frame, mode, or
  // file changes — but never while another FFmpeg op is in flight (single-threaded WASM).
  useEffect(() => {
    if (appMode !== 'screensaver' || file?.type !== 'image/gif' || !croppedPreview || isCropping || isSplitting) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const url = await extractCroppedFrame(screensaverFrameTime);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        updateFramePreview(url);
      } catch {
        // extraction failed; right-side preview falls back to the animated cropped GIF
      }
    })();
    return () => { cancelled = true; };
  }, [appMode, file, croppedPreview, screensaverFrameTime, isCropping, isSplitting, extractCroppedFrame, updateFramePreview]);

  const handleSplit = useCallback(async () => {
    if (!file) return;
    if (appMode === 'screensaver') {
      await performGenerateScreensaver(file, preset.cols, preset.rows, preset.tileWidth, preset.tileHeight, preset.gap, screensaverFrameTimeRef.current);
    } else {
      await performSplit(file, preset.cols, preset.rows, preset.tileWidth, preset.tileHeight, gap);
    }
  }, [file, appMode, preset, gap, performSplit, performGenerateScreensaver]);

  // Keep the profile's GIF entry button on the device when switching to a smaller preset
  const entryPos = useMemo<TilePosition>(() => ({
    col: Math.min(rawEntryPos.col, basePreset.cols - 1),
    row: Math.min(rawEntryPos.row, basePreset.rows - 1),
  }), [rawEntryPos, basePreset.cols, basePreset.rows]);

  /** Burns the tile icons into the tiles (labels too for the zip; profiles use key titles instead). */
  const makeIconOverlayStep = useCallback((includeLabel: boolean) => {
    if (Object.keys(tileIcons).length === 0) return undefined;
    return async (tiles: SplitResult[]) => {
      if (tiles.length === 0) return tiles;
      const { w, h } = await getImageSize(tiles[0].blob);
      const jobs = await prepareOverlayJobs(
        tiles.map((t) => ({ key: `${t.col},${t.row}`, width: w, height: h })),
        tileIcons,
        includeLabel,
      );
      return overlayTiles(tiles, jobs);
    };
  }, [tileIcons, overlayTiles]);

  const handleDownloadZip = useCallback(() => {
    if (file) downloadZip(results, file, cutoffMode, makeIconOverlayStep(true));
  }, [file, results, cutoffMode, downloadZip, makeIconOverlayStep]);

  const handleDownloadProfile = useCallback(() => {
    if (!file) return;
    const overlayStep = makeIconOverlayStep(false);
    // Icons are keyed by the tiles' own positions, so overlay before offsetting
    const offset = (r: SplitResult) => ({ ...r, col: r.col + gridOffsetCol, row: r.row + gridOffsetRow });
    const prepare = async (tiles: SplitResult[]) => {
      const withIcons = overlayStep ? await overlayStep(tiles) : tiles;
      // When custom grid is active, offset tile positions so the profile places them correctly on the full device
      return customGridEnabled ? withIcons.map(offset) : withIcons;
    };
    const labels: Record<string, string> = {};
    for (const [key, label] of Object.entries(labelsFromIcons(tileIcons))) {
      const [c, r] = key.split(',').map(Number);
      labels[customGridEnabled ? `${c + gridOffsetCol},${r + gridOffsetRow}` : key] = label;
    }
    downloadProfile(results, file, preset, entryPos, labels, prepare);
  }, [file, results, preset, customGridEnabled, gridOffsetCol, gridOffsetRow, entryPos, tileIcons, downloadProfile, makeIconOverlayStep]);

  const handleIconDrop = useCallback((key: string, raw: string) => {
    const payload = decodeIconDrag(raw);
    if (!payload) return;
    if (payload.kind === 'iconify') applyIcon(key, payload);
    else if (iconUploads[payload.index]) applyIcon(key, iconUploads[payload.index]);
  }, [applyIcon, iconUploads]);

  const handleIconUpload = useCallback((f: File) => {
    const upload = addUpload(f);
    // Uploading with a key selected applies it right away
    if (upload && selectedTileKey) applyIcon(selectedTileKey, upload);
  }, [addUpload, applyIcon, selectedTileKey]);

  const exporting = zipping || zippingProfile;
  const selectedTile = selectedTileKey ? selectedTileKey.split(',').map(Number) : null;

  return (
    <div className='hw-page'>
      <div className='hw-device-bezel'>
        <header className='hw-top-bezel'>
          <div className='hw-bezel-logo'>
            <div className='hw-led hw-led-green' />
            <span className='hw-brand'>Stream Deck</span>
            <span className='hw-brand-sub'>GIF Splitter</span>
          </div>
          <div className='hw-bezel-right'>
            <div className='hw-led hw-led-blue' />
            <span className='hw-status-text'>
              {isSplitting ? 'PROCESSING' : file ? 'READY' : 'STANDBY'}
            </span>
          </div>
        </header>

        <main className='hw-lcd-screen'>
          <HeroSection />

          <GifSourceTabs hasFile={!!file} onGifSelected={handleFileUpload}>
            <FileDropZone
              file={file}
              preview={preview}
              cropSyncKey={cropSyncKey}
              isDragOver={isDragOver}
              fileInputRef={fileInputRef}
              formatSize={formatSize}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, handleFileUpload)}
              onInputChange={(e) => handleInputChange(e, handleFileUpload)}
              onClear={handleClearFile}
            />
          </GifSourceTabs>

          {file?.type === 'image/gif' && (
            <div className='hw-output-mode'>
              <span className='hw-output-mode-title'>GIF output</span>
              <div className='hw-mode-toggle-track'>
                <div
                  className={`hw-mode-toggle-thumb${appMode === 'screensaver' ? ' hw-mode-toggle-right' : ''}`}
                />
                <button
                  type='button'
                  className={`hw-mode-toggle-label${appMode === 'splitter' ? ' active' : ''}`}
                  onClick={() => handleOutputModeChange('splitter')}
                  aria-pressed={appMode === 'splitter'}
                  disabled={isCropping || isSplitting}
                >
                  Split into keys
                </button>
                <button
                  type='button'
                  className={`hw-mode-toggle-label${appMode === 'screensaver' ? ' active' : ''}`}
                  onClick={() => handleOutputModeChange('screensaver')}
                  aria-pressed={appMode === 'screensaver'}
                  disabled={isCropping || isSplitting}
                >
                  Create wallpaper
                </button>
              </div>
            </div>
          )}

          {file && (
            <section className='hw-screen-panel hw-config-panel'>
              <DeviceConfig
                appMode={appMode}
                presetIndex={presetIndex}
                cutoffMode={cutoffMode}
                customCropEnabled={customCropEnabled}
                customLoopEnabled={customLoopEnabled}
                customGridEnabled={customGridEnabled}
                customCols={customCols}
                customRows={customRows}
                gridOffsetCol={gridOffsetCol}
                gridOffsetRow={gridOffsetRow}
                deviceCols={deviceCols}
                deviceRows={deviceRows}
                gridReady={gridReady}
                targetWidth={targetWidth}
                targetHeight={targetHeight}
                preset={preset}
                basePreset={basePreset}
                isCropping={isCropping}
                isSplitting={isSplitting}
                onPresetChange={handlePresetChange}
                onCutoffToggle={handleCutoffToggle}
                onCustomCropToggle={handleCustomCropToggle}
                onCustomLoopToggle={handleCustomLoopToggle}
                onCustomGridToggle={handleCustomGridToggle}
                onCustomColsChange={handleCustomColsChange}
                onCustomRowsChange={handleCustomRowsChange}
                onGridOffsetChange={handleGridOffsetChange}
                onDeviceColsChange={handleDeviceColsChange}
                onDeviceRowsChange={handleDeviceRowsChange}
              />

              {gridReady ? (
              <CropPreview
                appMode={appMode}
                preset={preset}
                file={file}
                preview={preview}
                croppedPreview={croppedPreview}
                isCropping={isCropping}
                isSplitting={isSplitting}
                loading={loading}
                error={error}
                syncedSrcs={syncedSrcs}
                cropSyncKey={cropSyncKey}
                targetWidth={targetWidth}
                targetHeight={targetHeight}
                originalSize={originalSize}
                progressLabel={progressLabel}
                customCropEnabled={customCropEnabled}
                customLoopEnabled={customLoopEnabled}
                gifDuration={gifDuration}
                trimRange={trimRange}
                filmstripFrames={filmstripFrames}
                screensaverFrameTime={screensaverFrameTime}
                screensaverFramePreview={screensaverFramePreview}
                onSplit={handleSplit}
                onCropOffsetChange={handleCropOffsetChange}
                onTrimChange={handleTrimChange}
                onScreensaverFrameChange={handleScreensaverFrameChange}
              />
              ) : (
                <div className='hw-grid-prompt'>
                  Enter your Stream Deck Mobile grid size (1&ndash;8 columns
                  &times; 1&ndash;8 rows) above to continue.
                </div>
              )}
            </section>
          )}

          {appMode === 'splitter' ? (
            <ResultsPanel
              file={file}
              croppedPreview={croppedPreview}
              isSplitting={isSplitting}
              results={results}
              tilesReady={tilesReady}
              tileSyncKey={tileSyncKey}
              preset={preset}
              basePreset={basePreset}
              customGridEnabled={customGridEnabled}
              gridOffsetCol={gridOffsetCol}
              gridOffsetRow={gridOffsetRow}
              previewTileSize={previewTileSize}
              scaledGap={scaledGap}
              zipping={zipping}
              zippingProfile={zippingProfile}
              entryPos={entryPos}
              tileIcons={tileIcons}
              selectedTileKey={selectedTileKey}
              iconsEnabled={!isSplitting && results.length > 0 && iconPickerOpen}
              iconPickerOpen={iconPickerOpen}
              onToggleIconPicker={handleToggleIconPicker}
              downloadError={downloadError}
              iconPanel={
                <IconPicker
                  uploads={iconUploads}
                  uploadError={iconUploadError}
                  selectedLabel={selectedTile ? `column ${selectedTile[0] + 1}, row ${selectedTile[1] + 1}` : null}
                  selectedIcon={selectedTileKey ? tileIcons[selectedTileKey] ?? null : null}
                  hasIcons={Object.keys(tileIcons).length > 0}
                  disabled={exporting}
                  onApply={(source) => selectedTileKey && applyIcon(selectedTileKey, source)}
                  onUpload={handleIconUpload}
                  onUpdate={(patch) => selectedTileKey && updateIcon(selectedTileKey, patch)}
                  onRemove={() => selectedTileKey && removeIcon(selectedTileKey)}
                  onClearAll={clearIcons}
                />
              }
              resultsRef={resultsRef}
              onTileLoad={handleTileLoad}
              onDownloadZip={handleDownloadZip}
              onDownloadProfile={handleDownloadProfile}
              onEntryPosChange={setEntryPos}
              onTileSelect={selectTile}
              onIconDrop={handleIconDrop}
            />
          ) : (
            <ScreensaverPanel
              screensaverResult={screensaverResult}
              animatedScreensaverResult={animatedScreensaverResult}
              isSplitting={isSplitting}
              basePreset={basePreset}
              resultsRef={resultsRef}
            />
          )}

          <UserManual />
        </main>

        <footer className='hw-bottom-bezel'>
          <div className='hw-usb-area'>
            <div className='hw-usb-port'>
              <div className='hw-usb-inner' />
            </div>
            <span className='hw-usb-label'>USB-C</span>
          </div>
          <div className='hw-footer-credits'>
            <p>
              Made with ❤️ by Sascha Majewsky &middot;{' '}
              <a
                href='https://github.com/SaschaWebDev/animated-stream-deck-background-gif-converter'
                target='_blank'
                rel='noopener noreferrer'
              >
                GitHub
              </a>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
