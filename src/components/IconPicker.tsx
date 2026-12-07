import { useRef } from 'react';
import { useIconSearch } from '../hooks/useIconSearch';
import { ACCEPTED_ICON_TYPES } from '../hooks/useTileIcons';
import { buildIconSvgUrl } from '../services/iconify';
import { MAX_ICON_SCALE, MIN_ICON_SCALE, isFfmpegIcon } from '../services/iconOverlay';
import { ICON_DRAG_MIME, encodeIconDrag, type IconDragPayload } from '../utils/iconDrag';
import type { TileIcon, TileIconSource } from '../types';

type UploadSource = Extract<TileIconSource, { kind: 'upload' }>;

interface IconPickerProps {
  uploads: UploadSource[];
  uploadError: string | null;
  /** "Column X, row Y" of the selected tile, or null when none is selected. */
  selectedLabel: string | null;
  selectedIcon: TileIcon | null;
  hasIcons: boolean;
  disabled: boolean;
  onApply: (source: TileIconSource) => void;
  onUpload: (file: File) => void;
  onUpdate: (patch: Partial<Omit<TileIcon, 'source'>>) => void;
  onRemove: () => void;
  onClearAll: () => void;
}

const THUMB_COLOR = '#e4e4e7';

function startDrag(e: React.DragEvent, payload: IconDragPayload) {
  e.dataTransfer.setData(ICON_DRAG_MIME, encodeIconDrag(payload));
  e.dataTransfer.effectAllowed = 'copy';
}

export function IconPicker({
  uploads,
  uploadError,
  selectedLabel,
  selectedIcon,
  hasIcons,
  disabled,
  onApply,
  onUpload,
  onUpdate,
  onRemove,
  onClearAll,
}: IconPickerProps) {
  const { icons, loading, error, query, hasMore, updateQuery, loadMore, retry } = useIconSearch();
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const canApply = selectedLabel !== null && !disabled;
  const isMonochromeIconify = selectedIcon?.source.kind === 'iconify';
  const isAnimatedUpload = selectedIcon ? isFfmpegIcon(selectedIcon) : false;

  return (
    <div className='hw-icon-picker'>
      <div className='hw-icon-picker-header'>
        <div className='hw-giphy-search-row hw-icon-search-row'>
          <svg
            className='hw-giphy-search-icon'
            xmlns='http://www.w3.org/2000/svg'
            fill='none'
            viewBox='0 0 24 24'
            strokeWidth={1.5}
            stroke='currentColor'
            width='18'
            height='18'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              d='m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z'
            />
          </svg>
          <input
            type='text'
            className='hw-giphy-search'
            placeholder='Search icons...'
            aria-label='Search icons'
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
          />
        </div>
        <div className='hw-icon-picker-hint'>
          <span className='hw-icon-picker-title'>Apply icons as button overlays.</span>
          <span className='hw-icon-picker-sub'>Drag an icon onto a key, or select a key and click an icon.</span>
        </div>
      </div>

      <div className='hw-giphy-attribution'>
        Icons by{' '}
        <a href='https://iconify.design' target='_blank' rel='noopener noreferrer'>
          Iconify
        </a>
        {' '}&mdash; check each icon set&apos;s license before sharing
      </div>

      <div className='hw-icon-editor' aria-live='polite'>
        {selectedLabel === null ? (
          <p className='hw-icon-editor-empty'>Select a key in the preview above to edit its icon.</p>
        ) : (
          <>
            <div className='hw-icon-editor-row'>
              <span className='hw-label'>Key: {selectedLabel}</span>
              {!selectedIcon && <span className='hw-icon-editor-note'>No icon yet: click or drag one below.</span>}
            </div>
            {selectedIcon && (
              <div className='hw-icon-editor-controls'>
                {isMonochromeIconify && (
                  <label className='hw-icon-control'>
                    <span>Color</span>
                    <input
                      type='color'
                      value={selectedIcon.color}
                      onChange={(e) => onUpdate({ color: e.target.value })}
                      disabled={disabled}
                    />
                  </label>
                )}
                <label className='hw-icon-control'>
                  <span>Size {Math.round(selectedIcon.scale * 100)}%</span>
                  <input
                    type='range'
                    min={MIN_ICON_SCALE}
                    max={MAX_ICON_SCALE}
                    step={0.05}
                    value={selectedIcon.scale}
                    onChange={(e) => onUpdate({ scale: Number(e.target.value) })}
                    disabled={disabled}
                  />
                </label>
                {!isAnimatedUpload && (
                  <label className='hw-icon-control hw-icon-control-inline'>
                    <input
                      type='checkbox'
                      checked={selectedIcon.shadow}
                      onChange={(e) => onUpdate({ shadow: e.target.checked })}
                      disabled={disabled}
                    />
                    <span>Shadow</span>
                  </label>
                )}
                <label className='hw-icon-control hw-icon-control-grow'>
                  <span>Label</span>
                  <input
                    type='text'
                    className='hw-icon-label-input'
                    value={selectedIcon.label}
                    maxLength={24}
                    placeholder='Optional'
                    onChange={(e) => onUpdate({ label: e.target.value })}
                    disabled={disabled}
                  />
                </label>
                <button type='button' className='hw-icon-remove' onClick={onRemove} disabled={disabled}>
                  Remove
                </button>
              </div>
            )}
          </>
        )}
        {hasIcons && (
          <button type='button' className='hw-icon-clear-all' onClick={onClearAll} disabled={disabled}>
            Clear all icons
          </button>
        )}
      </div>

      <div className='hw-icon-uploads'>
        <button
          type='button'
          className='hw-icon-upload-button'
          onClick={() => uploadInputRef.current?.click()}
          disabled={disabled}
        >
          + Upload icon
        </button>
        <input
          ref={uploadInputRef}
          type='file'
          accept={ACCEPTED_ICON_TYPES.join(',')}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = '';
          }}
        />
        {uploads.map((u, index) => (
          <button
            key={u.url}
            type='button'
            className='hw-icon-card'
            title={canApply ? `Apply ${u.name}` : u.name}
            draggable={!disabled}
            onDragStart={(e) => startDrag(e, { kind: 'upload', index })}
            onClick={() => canApply && onApply(u)}
            aria-disabled={!canApply}
          >
            <img src={u.url} alt={u.name} />
          </button>
        ))}
        {uploadError && <span className='hw-icon-upload-error'>{uploadError}</span>}
      </div>

      {error && (
        <div className='hw-giphy-error'>
          <span>{error}</span>
          <button className='hw-giphy-retry' onClick={retry}>Retry</button>
        </div>
      )}

      {icons.length === 0 && !loading && !error && (
        <div className='hw-giphy-empty'>No icons found</div>
      )}

      <div className='hw-icon-grid'>
        {icons.map((id) => (
          <button
            key={id}
            type='button'
            className='hw-icon-card'
            title={id}
            draggable={!disabled}
            onDragStart={(e) => startDrag(e, { kind: 'iconify', id })}
            onClick={() => canApply && onApply({ kind: 'iconify', id })}
            aria-disabled={!canApply}
          >
            <img
              src={buildIconSvgUrl(id, THUMB_COLOR)}
              alt={id}
              crossOrigin='anonymous'
              loading='lazy'
              width={32}
              height={32}
            />
          </button>
        ))}
      </div>

      {loading && (
        <div className='hw-giphy-loading'>
          <span className='hw-giphy-spinner' />
          Loading...
        </div>
      )}

      {hasMore && icons.length > 0 && !loading && (
        <button className='hw-giphy-load-more' onClick={loadMore}>
          Load More
        </button>
      )}
    </div>
  );
}
