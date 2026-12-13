// Deterministic pictures for seeded Attachment fields (covers, photos, receipts): a colored rounded card with initials, as a PNG.
//   cardPng({ text: 'MB', size: 128, bg: '#4f46e5', fg: '#ffffff' })  ->  Buffer   (same arguments, same bytes)
import zlib from 'node:zlib';

// 5 x 7 bitmap font: seven rows of five characters, '|' between rows, '#' = ink
const GLYPHS = Object.fromEntries(Object.entries({
  'A': '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  'B': '####.|#...#|#...#|####.|#...#|#...#|####.',
  'C': '.###.|#...#|#....|#....|#....|#...#|.###.',
  'D': '####.|#...#|#...#|#...#|#...#|#...#|####.',
  'E': '#####|#....|#....|####.|#....|#....|#####',
  'F': '#####|#....|#....|####.|#....|#....|#....',
  'G': '.###.|#...#|#....|#.###|#...#|#...#|.###.',
  'H': '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  'I': '#####|..#..|..#..|..#..|..#..|..#..|#####',
  'J': '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  'K': '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  'L': '#....|#....|#....|#....|#....|#....|#####',
  'M': '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  'N': '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  'O': '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  'P': '####.|#...#|#...#|####.|#....|#....|#....',
  'Q': '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  'R': '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  'S': '.####|#....|#....|.###.|....#|....#|####.',
  'T': '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  'U': '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  'V': '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  'W': '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  'X': '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  'Y': '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  'Z': '#####|....#|...#.|..#..|.#...|#....|#####',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
  '3': '.###.|#...#|....#|..##.|....#|#...#|.###.',
  '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '.###.|#....|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|....#|.###.'
}).map(([k, v]) => [k, v.replace(/\|/g, '')]));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** A square PNG: rounded card in `bg`, 1 to 3 characters of `text` (A-Z, 0-9) in `fg`, centered. */
export function cardPng({ text = '', size = 128, bg = '#4f46e5', fg = '#ffffff' } = {}) {
  const chars = [...text.toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '')].slice(0, 3);
  const [br, bgc, bb] = hex(bg), [fr, fgc, fb] = hex(fg);
  const px = Math.max(1, Math.min(Math.floor((size * 0.62) / (chars.length * 6 - 1 || 1)), Math.floor((size * 0.5) / 7)));
  const tw = (chars.length * 6 - 1) * px, x0 = Math.round((size - tw) / 2), y0 = Math.round((size - 7 * px) / 2);
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const r = size * 0.16;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const qx = Math.max(Math.abs(x + 0.5 - size / 2) - (size / 2 - r), 0), qy = Math.max(Math.abs(y + 0.5 - size / 2) - (size / 2 - r), 0);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      if (qx * qx + qy * qy > r * r) continue;   // outside the rounded square: transparent
      let ink = false;
      const gx = Math.floor((x - x0) / px), gy = Math.floor((y - y0) / px);
      if (gy >= 0 && gy < 7 && gx >= 0 && gx < tw / px) { const ci = Math.floor(gx / 6), cx = gx % 6; ink = cx < 5 && chars[ci] !== undefined && GLYPHS[chars[ci]][gy * 5 + cx] === '#'; }
      raw.set(ink ? [fr, fgc, fb, 255] : [br, bgc, bb, 255], o);
    }
  }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([len, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
