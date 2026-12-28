// A PNG writer and a small canvas with text, for contact sheets without a browser or a dependency.

import { crc32, deflateSync } from 'node:zlib';

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
  return out;
}

/** An RGBA picture, 8 bits a channel, as a PNG file's bytes. */
export function png({ width, height, data }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (4 * width + 1));
  for (let row = 0; row < height; row++) {
    raw.set(data.subarray(row * 4 * width, (row + 1) * 4 * width), row * (4 * width + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function canvas(width, height, [r, g, b] = [14, 15, 20]) {
  const data = new Uint8ClampedArray(4 * width * height);
  for (let k = 0; k < data.length; k += 4) data.set([r, g, b, 255], k);
  return { width, height, data };
}

/** Three columns by five rows a letter, each row a digit whose bits are its pixels. */
const FONT = Object.fromEntries(
  (
    'A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 ' +
    'O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 ' +
    '075557 126227 271747 371717 455711 574717 674757 771122 875757 975717 -00700 .00002 /11244 %51245 ' +
    ':02020 ,00024 (24442 )21112 +02720'
  )
    .split(' ')
    .map((s) => [s[0], [...s.slice(1)].map(Number)]),
);

/** Writes `text` in capitals at x, y, each letter 4 × 6 cells of `size` pixels. */
export function write(to, text, x, y, size = 2, [r, g, b] = [215, 215, 220]) {
  [...text.toUpperCase()].forEach((letter, k) => {
    FONT[letter]?.forEach((bits, row) => {
      for (let column = 0; column < 3; column++) {
        if (!(bits & (4 >> column))) continue;
        for (let dy = 0; dy < size; dy++) {
          for (let dx = 0; dx < size; dx++) {
            const px = x + (4 * k + column) * size + dx;
            const py = y + row * size + dy;
            if (px >= 0 && px < to.width && py >= 0 && py < to.height) {
              to.data.set([r, g, b, 255], 4 * (py * to.width + px));
            }
          }
        }
      }
    });
  });
}
