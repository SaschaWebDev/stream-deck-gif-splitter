import type { ResultsPanelProps, SplitResult, TileIcon } from '../types';
import { getIconDataUrl } from '../services/iconify';
import { computeIconBox, isFfmpegIcon } from '../services/iconOverlay';
import { ICON_DRAG_MIME } from '../utils/iconDrag';

function IconPreview({ icon }: { icon: TileIcon }) {
  const label = icon.label.trim();
  // Percent-based box mirrors the export layout (tiles are square in the mockup)
  const box = computeIconBox(100, 100, icon.scale, label.length > 0);
  // Iconify icons are always loaded by the picker before they can be applied
  const src = icon.source.kind === 'iconify'
    ? getIconDataUrl(icon.source.id, icon.color) ?? undefined
    : icon.source.url;
  const shadow = icon.shadow && !isFfmpegIcon(icon);
  return (
    <>
      <img
        className={`hw-tile-icon${shadow ? ' hw-tile-icon-shadow' : ''}`}
        src={src}
        alt=''
        draggable={false}
        style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
      />
      {label && <span className='hw-tile-label'>{label}</span>}
    </>
  );
}

export function ResultsPanel({
  file,
  croppedPreview,
  isSplitting,
  results,
  tilesReady,
  tileSyncKey,
  preset,
  basePreset,
  customGridEnabled,
  gridOffsetCol,
  gridOffsetRow,
  previewTileSize,
  scaledGap,
  zipping,
  zippingProfile,
  entryPos,
  tileIcons,
  selectedTileKey,
  iconsEnabled,
  iconPanel,
  iconPickerOpen,
  onToggleIconPicker,
  downloadError,
  resultsRef,
  onTileLoad,
  onDownloadZip,
  onDownloadProfile,
  onEntryPosChange,
  onTileSelect,
  onIconDrop,
}: ResultsPanelProps) {
  // When custom grid is active and smaller, show the full device grid
  const showFullDevice = customGridEnabled && (preset.cols < basePreset.cols || preset.rows < basePreset.rows);
  const mockupCols = showFullDevice ? basePreset.cols : preset.cols;
  const mockupRows = showFullDevice ? basePreset.rows : preset.rows;

  const renderTile = (tile: SplitResult, reactKey: string) => {
    const key = `${tile.col},${tile.row}`;
    const icon = tileIcons[key];
    const selected = iconsEnabled && selectedTileKey === key;
    const interactive = iconsEnabled
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-pressed': selected,
          'aria-label': `Key column ${tile.col + 1}, row ${tile.row + 1}${icon ? ' (has icon)' : ''}`,
          onClick: () => onTileSelect(selected ? null : key),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onTileSelect(selected ? null : key);
            }
          },
          onDragOver: (e: React.DragEvent) => {
            if (e.dataTransfer.types.includes(ICON_DRAG_MIME)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          },
          onDrop: (e: React.DragEvent) => {
            const raw = e.dataTransfer.getData(ICON_DRAG_MIME);
            if (raw) {
              e.preventDefault();
              onIconDrop(key, raw);
            }
          },
        }
      : {};
    return (
      <div
        key={reactKey}
        className={`hw-tile-button${iconsEnabled ? ' hw-tile-editable' : ''}${selected ? ' hw-tile-selected' : ''}`}
        {...interactive}
      >
        <img
          key={tileSyncKey}
          src={tile.url}
          alt={tile.filename}
          onLoad={onTileLoad}
          draggable={false}
        />
        {icon && <IconPreview icon={icon} />}
      </div>
    );
  };

  return (
    <div ref={resultsRef}>
      {file && croppedPreview && (isSplitting || results.length > 0) && (
        <section className='hw-screen-panel hw-results-panel'>
          <div className='hw-panel-header'>
            <div className='hw-led hw-led-green' />
            <h2 className='hw-panel-title'>OUTPUT</h2>
          </div>

          {results.length > 0 && (
            <div className='hw-results-bar'>
              <span className='hw-device-badge'>{basePreset.label}</span>
              <div className='hw-results-buttons'>
                <button
                  className='hw-download-button'
                  onClick={onDownloadZip}
                  disabled={zipping}
                >
                  {zipping
                    ? 'Creating zip...'
                    : `Download .zip (${results.length} tiles)`}
                </button>
                {/* Mobile's profile device-model string is undocumented — no profile export */}
                {!basePreset.variableGrid && (
                  <button
                    className='hw-download-button hw-download-profile'
                    onClick={onDownloadProfile}
                    disabled={zippingProfile}
                  >
                    {zippingProfile
                      ? 'Creating profile...'
                      : 'Download .streamDeckProfile'}
                  </button>
                )}
              </div>
              {!basePreset.variableGrid && (
                <div className='hw-grid-position hw-entry-position'>
                  <span className='hw-label'>Profile GIF button position</span>
                  <div className='hw-grid-pos-mini' role='group' aria-label='Profile GIF button position'>
                    {Array.from({ length: basePreset.rows }, (_, r) => (
                      <div key={r} className='hw-grid-pos-row'>
                        {Array.from({ length: basePreset.cols }, (_, c) => {
                          const active = entryPos.col === c && entryPos.row === r;
                          return (
                            <button
                              key={c}
                              type='button'
                              className={`hw-grid-pos-cell hw-grid-pos-pick${active ? ' hw-grid-pos-active' : ''}`}
                              aria-label={`Column ${c + 1}, row ${r + 1}`}
                              aria-pressed={active}
                              onClick={() => onEntryPosChange({ col: c, row: r })}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {downloadError && (
                <p className='hw-download-error' role='alert'>{downloadError}</p>
              )}
            </div>
          )}

          {!isSplitting && results.length > 0 && !tilesReady && (
            <p className='hw-loading-tiles'>Loading tile previews...</p>
          )}

          <div
            className={`hw-mockup-area${tilesReady ? ' hw-revealed' : ''}`}
          >
            {results.length > 0 && (
              <>
                <div className='hw-device-cable'>
                  <div className='hw-device-cable-plug' />
                </div>
                <div
                  className='hw-mockup-frame'
                  style={{
                    maxWidth:
                      mockupCols * previewTileSize +
                      (mockupCols - 1) * scaledGap +
                      48,
                  }}
                >
                  <div className='hw-mockup-logo-bar'>
                    <img
                      className='hw-mockup-logo'
                      src='/stream-deck-gif-splitter-logo.png'
                      alt='Stream Deck GIF Splitter'
                    />
                  </div>
                  <div
                    className='hw-mockup-grid'
                    style={{
                      gridTemplateColumns: `repeat(${mockupCols}, 1fr)`,
                      gap: `${scaledGap}px`,
                      '--grid-gap': `${scaledGap}px`,
                    } as React.CSSProperties}
                  >
                    {Array.from({ length: mockupRows }, (_, r) =>
                      Array.from({ length: mockupCols }, (_, c) => {
                        if (showFullDevice) {
                          const inCustomArea =
                            c >= gridOffsetCol && c < gridOffsetCol + preset.cols &&
                            r >= gridOffsetRow && r < gridOffsetRow + preset.rows;

                          if (inCustomArea) {
                            const tileCol = c - gridOffsetCol;
                            const tileRow = r - gridOffsetRow;
                            const tile = results.find(
                              (t) => t.col === tileCol && t.row === tileRow,
                            );
                            if (tile) return renderTile(tile, `${r}-${c}`);
                          }

                          return (
                            <div
                              key={`${r}-${c}`}
                              className='hw-tile-button hw-tile-blank'
                            />
                          );
                        }

                        // Normal mode: render tiles sequentially
                        const tile = results[r * mockupCols + c];
                        if (!tile) return <div key={`${r}-${c}`} className='hw-tile-button hw-tile-blank' />;
                        return renderTile(tile, `${r}-${c}`);
                      }),
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {!isSplitting && results.length > 0 && tilesReady && (
            <>
              <div className='hw-split-actions'>
                <button
                  className='hw-split-button'
                  onClick={onToggleIconPicker}
                  aria-expanded={iconPickerOpen}
                >
                  {iconPickerOpen ? 'Hide icon picker' : 'Choose icons for my tiles!'}
                </button>
              </div>
              {iconPickerOpen && iconPanel}
            </>
          )}
        </section>
      )}
    </div>
  );
}
