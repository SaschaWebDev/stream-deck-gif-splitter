import { decodeIconDrag, encodeIconDrag } from '../iconDrag';

describe('icon drag payload', () => {
  it('round-trips valid payloads', () => {
    expect(decodeIconDrag(encodeIconDrag({ kind: 'iconify', id: 'mdi:home' }))).toEqual({ kind: 'iconify', id: 'mdi:home' });
    expect(decodeIconDrag(encodeIconDrag({ kind: 'upload', index: 2 }))).toEqual({ kind: 'upload', index: 2 });
  });

  it('rejects malformed payloads', () => {
    expect(decodeIconDrag('not json')).toBeNull();
    expect(decodeIconDrag('{"kind":"iconify","id":"bad"}')).toBeNull();
    expect(decodeIconDrag('{"kind":"upload","index":-1}')).toBeNull();
    expect(decodeIconDrag('{"kind":"other"}')).toBeNull();
  });
});
