// The ways of packing a map's layer that `sizes.mjs` compares (sprint 16e, step 6): a predictor, the order
// of the bytes, and the browser's own `CompressionStream`. Each loses nothing. Runs in the page's worker.

/** Runs bytes through a compression or decompression stream. */
async function through(stream, bytes) {
  const writer = stream.writable.getWriter();
  // Its errors come out at the reader too.
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
const deflate = (bytes, codec) => through(new CompressionStream(codec), bytes);
const inflate = (bytes, codec) => through(new DecompressionStream(codec), bytes);

/** What a pixel is guessed to be, from those to its left (a), above (b) and above left (c). */
const GUESS = {
  plain: () => 0,
  left: (a) => a,
  up: (a, b) => b,
  // The median of a, b and a + b - c (LOCO-I's): an edge is followed, a slope carried on.
  median: (a, b, c) => {
    const [low, high] = a < b ? [a, b] : [b, a];
    return c >= high ? low : c <= low ? high : a + b - c;
  },
};

/** One loop for each predictor, as the engine makes a loop fast for the one function it calls. */
function loops(guess) {
  const body = (line) =>
    `return (from, to, width, channels, ch, start, step) => {
      const rows = from.length / (width * channels);
      for (let y = 0, k = start; y < rows; y++) {
        for (let x = 0, i = y * width * channels + ch; x < width; x++, i += channels, k += step) {
          ${line}
        }
      }
    }`;
  const near = (v) =>
    `const a = x > 0 ? ${v}[i - channels] : y > 0 ? ${v}[i - width * channels] : 0;
     const b = y > 0 ? ${v}[i - width * channels] : a;
     const c = x > 0 && y > 0 ? ${v}[i - width * channels - channels] : b;`;
  const make = (line) => new Function('guess', body(line))(guess);
  return {
    code: make(`${near('from')} to[k] = from[i] - guess(a, b, c);`),
    decode: make(`${near('to')} to[i] = from[k] + guess(a, b, c);`),
  };
}
const LOOPS = Object.fromEntries(Object.entries(GUESS).map(([name, g]) => [name, loops(g)]));

const bytesOf = (values) => new Uint8Array(values.buffer, values.byteOffset, values.byteLength);

/** Two-byte numbers as all their high bytes, then all their low ones. */
function splitBytes(values) {
  const out = new Uint8Array(2 * values.length);
  for (let k = 0; k < values.length; k++) {
    out[k] = values[k] >> 8;
    out[values.length + k] = values[k];
  }
  return out;
}
function joinBytes(bytes) {
  const half = bytes.length / 2;
  const out = new Uint16Array(half);
  for (let k = 0; k < half; k++) out[k] = (bytes[k] << 8) | bytes[half + k];
  return out;
}

const isConstant = (values) => {
  for (let k = 1; k < values.length; k++) if (values[k] !== values[0]) return false;
  return true;
};

/** Red and blue less green, as they mostly go together. */
function lessGreen(values, sign) {
  const out = values.slice();
  for (let k = 0; k < out.length; k += 4) {
    out[k] -= sign * out[k + 1];
    out[k + 2] -= sign * out[k + 1];
  }
  return out;
}

/**
 * A way of packing: `guess`, the predictor; `planes`, each channel's bytes together, and a two-byte number's
 * high and low ones apart; `green` for colours; `codec`. A layer with one value is that value, as `constant`.
 */
export async function pack({ values, width, channels }, way) {
  if (way.constant && channels === 1 && isConstant(values)) return values.slice(0, 1);
  // Plain bytes, as a clamped array doesn't go round from 0 to 255.
  let from = values instanceof Uint8ClampedArray ? bytesOf(values) : values;
  if (way.green) from = lessGreen(from, 1);
  let coded = from;
  const size = from.length / channels;
  if (way.guess !== 'plain' || (way.planes && channels > 1)) {
    coded = new from.constructor(from.length);
    for (let ch = 0; ch < channels; ch++) {
      LOOPS[way.guess].code(
        from,
        coded,
        width,
        channels,
        ch,
        way.planes ? ch * size : ch,
        way.planes ? 1 : channels,
      );
    }
  }
  const bytes =
    way.planes && coded.BYTES_PER_ELEMENT === 2 ? splitBytes(coded) : bytesOf(coded).slice();
  return way.codec ? deflate(bytes, way.codec) : bytes;
}

export async function unpack(packed, { like, width, channels }, way) {
  const Kind = like.constructor;
  if (way.constant && packed.constructor === Kind && packed.length === 1 && like.length > 1) {
    return new Kind(like.length).fill(packed[0]);
  }
  const bytes = way.codec ? await inflate(packed, way.codec) : packed;
  const coded =
    Kind.BYTES_PER_ELEMENT === 2
      ? way.planes
        ? joinBytes(bytes)
        : new Uint16Array(bytes.buffer)
      : bytes;
  let out = coded;
  const size = coded.length / channels;
  if (way.guess !== 'plain' || (way.planes && channels > 1)) {
    out = new (Kind === Uint16Array ? Uint16Array : Uint8Array)(coded.length);
    for (let ch = 0; ch < channels; ch++) {
      LOOPS[way.guess].decode(
        coded,
        out,
        width,
        channels,
        ch,
        way.planes ? ch * size : ch,
        way.planes ? 1 : channels,
      );
    }
  }
  return way.green ? lessGreen(out, -1) : out;
}

/**
 * Colours as a lossless WebP picture through a canvas, and the fourth channel packed apart: a canvas multiplies
 * colours by it, so the picture is opaque. Only to compare: Safari writes no WebP, and some browsers add noise to what a
 * canvas gives back, against tracking.
 */
export async function packWebp({ values, width }) {
  const height = values.length / 4 / width;
  const mask = new Uint8Array(width * height);
  const opaque = new Uint8ClampedArray(values);
  for (let k = 0; k < mask.length; k++) {
    mask[k] = values[4 * k + 3];
    opaque[4 * k + 3] = 255;
  }
  const canvas = new OffscreenCanvas(width, height);
  canvas
    .getContext('2d', { willReadFrequently: true })
    .putImageData(new ImageData(opaque, width, height), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 1 });
  if (blob.type !== 'image/webp') throw new Error('no WebP here');
  const alpha = await pack({ values: mask, width, channels: 1 }, BEST);
  return { blob, alpha };
}
export async function unpackWebp({ blob, alpha }, { width, like }) {
  const picture = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(width, picture.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(picture, 0, 0);
  const out = context.getImageData(0, 0, width, picture.height).data;
  const size = like.length / 4;
  const mask = await unpack(alpha, { like: new Uint8Array(size), width, channels: 1 }, BEST);
  for (let k = 0; k < size; k++) out[4 * k + 3] = mask[k];
  return out;
}

const way = (guess, planes, codec, more = {}) => ({ guess, planes, codec, ...more });
/** What the measurements chose: see planning/notes/16e-sizes.md. */
export const BEST = way('left', true, 'deflate-raw', { constant: true });
export const BEST_COLOR = { ...BEST, green: true };

/** Every way tried, by name. `only` says which layers it is for. */
export const WAYS = {
  gzip: way('plain', false, 'gzip'),
  deflate: way('plain', false, 'deflate-raw'),
  apart: way('plain', true, 'deflate-raw'),
  'up, in place': way('up', false, 'deflate-raw'),
  up: way('up', true, 'deflate-raw'),
  'left, in place': way('left', false, 'deflate-raw'),
  left: BEST,
  median: way('median', true, 'deflate-raw'),
  'less green': { ...way('plain', false, 'deflate-raw'), green: true, only: 'color' },
  'left, less green': { ...BEST_COLOR, only: 'color' },
  'median, less green': { ...BEST_COLOR, guess: 'median', only: 'color' },
};
/** …and with codecs that only some browsers have. */
export const MORE_CODECS = ['brotli', 'zstd'];
