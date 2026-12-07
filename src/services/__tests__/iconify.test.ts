import {
  buildIconDataUrl,
  buildIconSearchUrl,
  buildIconSvgUrl,
  getIconDataUrl,
  iconToSvg,
  loadIcons,
  parseIconId,
  parseIconSet,
  searchIcons,
} from '../iconify';

describe('iconify service', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('parses prefix and name from an icon id', () => {
    expect(parseIconId('mdi:discord')).toEqual({ prefix: 'mdi', name: 'discord' });
    expect(parseIconId('simple-icons:obs-studio')).toEqual({ prefix: 'simple-icons', name: 'obs-studio' });
    expect(() => parseIconId('nocolon')).toThrow();
    expect(() => parseIconId(':x')).toThrow();
  });

  it('builds SVG urls with color and height', () => {
    expect(buildIconSvgUrl('mdi:home')).toBe('https://api.iconify.design/mdi/home.svg');
    expect(buildIconSvgUrl('mdi:home', '#ff0000', 256)).toBe(
      'https://api.iconify.design/mdi/home.svg?color=%23ff0000&height=256',
    );
  });

  it('builds search urls with paging', () => {
    const url = new URL(buildIconSearchUrl('discord logo', 64));
    expect(url.pathname).toBe('/search');
    expect(url.searchParams.get('query')).toBe('discord logo');
    expect(url.searchParams.get('start')).toBe('64');
    expect(url.searchParams.get('limit')).toBe('64');
  });

  it('normalizes search responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ icons: ['mdi:a', 'mdi:b'], total: 2 }),
    });
    const res = await searchIcons('a');
    expect(res.icons).toEqual(['mdi:a', 'mdi:b']);
    expect(res.total).toBe(2);
    expect(res.start).toBe(0);
  });

  it('throws on failed search', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(searchIcons('a')).rejects.toThrow('500');
  });

  it('explains rate limiting', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(searchIcons('a')).rejects.toThrow(/rate-limiting/);
  });

  it('builds bulk icon-set urls', () => {
    expect(buildIconDataUrl('mdi', ['home', 'earth'])).toBe('https://api.iconify.design/mdi.json?icons=home,earth');
  });

  it('parses icon sets with defaults and resolves aliases', () => {
    const set = parseIconSet({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { earth: { body: '<path fill="currentColor"/>' }, wide: { body: '<g/>', width: 48 } },
      aliases: { world: { parent: 'earth' }, globe: { parent: 'world' }, broken: { parent: 'missing' } },
    });
    expect(set.get('mdi:earth')).toEqual({ body: '<path fill="currentColor"/>', left: 0, top: 0, width: 24, height: 24 });
    expect(set.get('mdi:wide')?.width).toBe(48);
    expect(set.get('mdi:world')?.body).toBe('<path fill="currentColor"/>');
    expect(set.get('mdi:globe')?.body).toBe('<path fill="currentColor"/>');
    expect(set.has('mdi:broken')).toBe(false);
  });

  it('builds SVGs with color and pixel height', () => {
    const data = { body: '<path fill="currentColor"/>', left: 0, top: 0, width: 48, height: 24 };
    const svg = iconToSvg(data, '#ff0000', 100);
    expect(svg).toContain('width="200" height="100"');
    expect(svg).toContain('viewBox="0 0 48 24"');
    expect(svg).toContain('fill="#ff0000"');
    expect(iconToSvg(data, '#fff')).toContain('width="1em"');
  });

  it('loads icons with one request per icon set and caches them', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      const prefix = new URL(url).pathname.slice(1).replace('.json', '');
      const names = new URL(url).searchParams.get('icons')!.split(',');
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          prefix,
          width: 24,
          height: 24,
          icons: Object.fromEntries(names.map((n) => [n, { body: `<path id="${n}"/>` }])),
        }),
      });
    });
    await loadIcons(['set-a:one', 'set-a:two', 'set-b:three']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(getIconDataUrl('set-a:two', '#fff')).toMatch(/^data:image\/svg\+xml/);

    await loadIcons(['set-a:one', 'set-b:three']);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
