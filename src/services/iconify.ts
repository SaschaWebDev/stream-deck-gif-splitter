const BASE = 'https://api.iconify.design';
export const ICON_SEARCH_LIMIT = 64;

export interface IconSearchResponse {
  icons: string[];
  total: number;
  limit: number;
  start: number;
}

/** Splits an Iconify id ("mdi:discord") into prefix and name. */
export function parseIconId(id: string): { prefix: string; name: string } {
  const idx = id.indexOf(':');
  if (idx <= 0 || idx === id.length - 1) throw new Error(`Invalid icon id: ${id}`);
  return { prefix: id.slice(0, idx), name: id.slice(idx + 1) };
}

/** URL of an icon's SVG. `height` gives the SVG real pixel dimensions (needed for canvas drawing). */
export function buildIconSvgUrl(id: string, color?: string, height?: number): string {
  const { prefix, name } = parseIconId(id);
  const params = new URLSearchParams();
  if (color) params.set('color', color);
  if (height) params.set('height', String(height));
  const qs = params.toString();
  return `${BASE}/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg${qs ? `?${qs}` : ''}`;
}

export function buildIconSearchUrl(query: string, start = 0, limit = ICON_SEARCH_LIMIT): string {
  const params = new URLSearchParams({ query, limit: String(limit), start: String(start) });
  return `${BASE}/search?${params.toString()}`;
}

export async function searchIcons(
  query: string,
  start = 0,
  signal?: AbortSignal,
): Promise<IconSearchResponse> {
  const res = await fetch(buildIconSearchUrl(query, start), { signal });
  if (!res.ok) throw new Error(`Icon search failed: ${res.status}`);
  const json = (await res.json()) as Partial<IconSearchResponse>;
  return {
    icons: json.icons ?? [],
    total: json.total ?? 0,
    limit: json.limit ?? ICON_SEARCH_LIMIT,
    start: json.start ?? start,
  };
}

/** Fetches an icon as an SVG blob (same-origin blob, safe to draw on a canvas). */
export async function fetchIconSvg(id: string, color: string, height: number): Promise<Blob> {
  const res = await fetch(buildIconSvgUrl(id, color, height));
  if (!res.ok) throw new Error(`Failed to load icon ${id}: ${res.status}`);
  const text = await res.text();
  return new Blob([text], { type: 'image/svg+xml' });
}
