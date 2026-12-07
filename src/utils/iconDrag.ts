/** Drag-and-drop payload for moving an icon from the picker onto a mockup tile. */
export const ICON_DRAG_MIME = 'application/x-sdgs-icon';

export type IconDragPayload =
  | { kind: 'iconify'; id: string }
  | { kind: 'upload'; index: number };

export function encodeIconDrag(payload: IconDragPayload): string {
  return JSON.stringify(payload);
}

export function decodeIconDrag(raw: string): IconDragPayload | null {
  try {
    const p = JSON.parse(raw) as Partial<IconDragPayload>;
    if (p.kind === 'iconify' && typeof p.id === 'string' && p.id.includes(':')) return { kind: 'iconify', id: p.id };
    if (p.kind === 'upload' && Number.isInteger(p.index) && (p.index as number) >= 0) return { kind: 'upload', index: p.index as number };
    return null;
  } catch {
    return null;
  }
}
