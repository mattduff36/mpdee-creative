// A single video track, one chunk, fixed sample duration, AVC without reordering.
// No input parsing, audio or remote dependencies. Other layouts use MediaRecorder.
const bytes = (...values: number[]) => new Uint8Array(values);
const u16 = (n: number) => bytes(n >>> 8, n);
const u32 = (n: number) => bytes(n >>> 24, n >>> 16, n >>> 8, n);
const ascii = (s: string) => new TextEncoder().encode(s);
const zeros = (n: number) => new Uint8Array(n);
function join(...parts: Uint8Array[]) {
  const out = zeros(parts.reduce((sum, p) => sum + p.length, 0));
  let i = 0;
  for (const part of parts) {
    out.set(part, i);
    i += part.length;
  }
  return out;
}
function box(tag: string, ...parts: Uint8Array[]) {
  const body = join(ascii(tag), ...parts);
  return join(u32(body.length + 4), body);
}
function full(tag: string, ...parts: Uint8Array[]) {
  return box(tag, u32(0), ...parts);
}
const matrix = join(u32(65536), zeros(12), u32(65536), zeros(12), u32(0x40000000));
export function silentMp4(
  w: number,
  h: number,
  ms: number,
  avc: Uint8Array,
  frames: ArrayBuffer[],
  keys: number[],
) {
  const count = frames.length;
  if (!count || keys[0] !== 1 || avc.length < 7 || avc[0] !== 1)
    throw Error('Missing AVC configuration');
  const ftyp = box('ftyp', ascii('isom'), u32(512), ascii('isomiso2avc1mp41'));
  const clock = join(zeros(8), u32(count * 1000), u32(ms * count));
  const mvhd = full('mvhd', clock, u32(65536), u16(256), zeros(10), matrix, zeros(24), u32(2));
  const tkhd = box(
    'tkhd',
    u32(3),
    zeros(8),
    u32(1),
    u32(0),
    u32(ms * count),
    zeros(16),
    matrix,
    u32(w * 65536),
    u32(h * 65536),
  );
  const mdhd = full('mdhd', clock, u16(0x55c4), u16(0));
  const hdlr = full('hdlr', u32(0), ascii('vide'), zeros(12), ascii('Video'), bytes(0));
  const avc1 = box(
    'avc1',
    zeros(6),
    u16(1),
    zeros(16),
    u16(w),
    u16(h),
    u32(72 * 65536),
    u32(72 * 65536),
    u32(0),
    u16(1),
    zeros(32),
    u16(24),
    u16(65535),
    box('avcC', avc),
  );
  const dinf = box('dinf', full('dref', u32(1), box('url ', u32(1))));
  const tables = [
    full('stsd', u32(1), avc1),
    full('stts', u32(1), u32(count), u32(ms)),
    full('stss', u32(keys.length), ...keys.map(u32)),
    full('stsc', u32(1), u32(1), u32(count), u32(1)),
    full('stsz', u32(0), u32(count), ...frames.map((f) => u32(f.byteLength))),
  ];
  // Put the index first so a player can start without reading the entire file.
  function index(offset: number) {
    const stbl = box('stbl', ...tables, full('stco', u32(1), u32(offset)));
    const minf = box('minf', box('vmhd', u32(1), zeros(8)), dinf, stbl);
    return box('moov', mvhd, box('trak', tkhd, box('mdia', mdhd, hdlr, minf)));
  }
  const moov = index(ftyp.length + index(0).length + 8);
  const size = frames.reduce((n, f) => n + f.byteLength, 8);
  return new Blob([ftyp, moov, join(u32(size), ascii('mdat')), ...frames], { type: 'video/mp4' });
}
