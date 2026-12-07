import { buildIconSearchUrl, buildIconSvgUrl, parseIconId, searchIcons } from '../iconify';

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
});
