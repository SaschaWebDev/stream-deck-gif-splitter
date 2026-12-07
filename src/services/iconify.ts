const BASE = 'https://api.iconify.design';
export const ICON_SEARCH_LIMIT = 64;

export interface IconSearchResponse {
  icons: string[];
  total: number;
  limit: number;
  start: number;
}

/** Icon geometry and SVG body, as returned by Iconify's `/{prefix}.json?icons=` endpoint. */
export interface IconData {
  body: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface IconSetResponse {
  prefix: string;
  icons?: Record<string, Partial<IconData> & { body: string }>;
  aliases?: Record<string, { parent: string } & Partial<IconData>>;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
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

/** One URL per icon set, e.g. `/mdi.json?icons=home,earth`. */
export function buildIconDataUrl(prefix: string, names: string[]): string {
  return `${BASE}/${encodeURIComponent(prefix)}.json?icons=${names.map(encodeURIComponent).join(',')}`;
}

function describeHttpError(what: string, status: number): Error {
  if (status === 429) return new Error('The icon service is rate-limiting requests. Please wait a minute and try again.');
  return new Error(`${what} failed: ${status}`);
}

export async function searchIcons(
  query: string,
  start = 0,
  signal?: AbortSignal,
): Promise<IconSearchResponse> {
  const res = await fetch(buildIconSearchUrl(query, start), { signal });
  if (!res.ok) throw describeHttpError('Icon search', res.status);
  const json = (await res.json()) as Partial<IconSearchResponse>;
  return {
    icons: json.icons ?? [],
    total: json.total ?? 0,
    limit: json.limit ?? ICON_SEARCH_LIMIT,
    start: json.start ?? start,
  };
}

/** Resolves the icons of one icon set response (including aliases) into full icon data. */
export function parseIconSet(json: IconSetResponse): Map<string, IconData> {
  const out = new Map<string, IconData>();
  const defaults = {
    left: json.left ?? 0,
    top: json.top ?? 0,
    width: json.width ?? 16,
    height: json.height ?? 16,
  };
  const icons = json.icons ?? {};
  const aliases = json.aliases ?? {};

  const resolve = (name: string, depth = 0): IconData | null => {
    if (depth > 5) return null;
    const icon = icons[name];
    if (icon) return { ...defaults, ...icon };
    const alias = aliases[name];
    if (!alias) return null;
    const parent = resolve(alias.parent, depth + 1);
    if (!parent) return null;
    const { parent: _parent, ...overrides } = alias;
    void _parent;
    return { ...parent, ...overrides };
  };

  for (const name of [...Object.keys(icons), ...Object.keys(aliases)]) {
    const data = resolve(name);
    if (data) out.set(`${json.prefix}:${name}`, data);
  }
  return out;
}

const iconCache = new Map<string, IconData>();

/**
 * Loads icon data for many icons with one request per icon set, instead of one request per
 * icon (64 separate SVG requests per search quickly trips Iconify's rate limit).
 */
export async function loadIcons(ids: string[], signal?: AbortSignal): Promise<void> {
  const missing = new Map<string, string[]>();
  for (const id of ids) {
    if (iconCache.has(id)) continue;
    const { prefix, name } = parseIconId(id);
    const list = missing.get(prefix) ?? [];
    list.push(name);
    missing.set(prefix, list);
  }
  await Promise.all([...missing].map(async ([prefix, names]) => {
    const res = await fetch(buildIconDataUrl(prefix, names), { signal });
    if (!res.ok) throw describeHttpError('Loading icons', res.status);
    for (const [id, data] of parseIconSet((await res.json()) as IconSetResponse)) iconCache.set(id, data);
  }));
}

export function getCachedIcon(id: string): IconData | undefined {
  return iconCache.get(id);
}

/** Builds a standalone SVG. `color` replaces currentColor (multi-color icons are unaffected). */
export function iconToSvg(data: IconData, color: string, height?: number): string {
  const size = height
    ? ` width="${Math.round((height * data.width) / data.height)}" height="${height}"`
    : ' width="1em" height="1em"';
  const body = data.body.replace(/currentColor/g, color);
  return `<svg xmlns="http://www.w3.org/2000/svg"${size} viewBox="${data.left} ${data.top} ${data.width} ${data.height}">${body}</svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Data URL for a cached icon, or null when it has not been loaded yet. */
export function getIconDataUrl(id: string, color: string): string | null {
  const data = iconCache.get(id);
  return data ? svgToDataUrl(iconToSvg(data, color)) : null;
}

/** An icon as an SVG blob (same-origin, safe to draw on a canvas). */
export async function fetchIconSvg(id: string, color: string, height: number): Promise<Blob> {
  if (!iconCache.has(id)) await loadIcons([id]);
  const data = iconCache.get(id);
  if (!data) throw new Error(`Icon not found: ${id}`);
  return new Blob([iconToSvg(data, color, height)], { type: 'image/svg+xml' });
}
