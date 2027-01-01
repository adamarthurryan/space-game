// The worker of `sizes.mjs`: makes maps with the game's own job, packs them, and says how long each took.

import { surfaceJob, surfaceSpec } from '../../src/app/store/surfaceJob.ts';
import {
  BEST,
  BEST_COLOR,
  MORE_CODECS,
  pack,
  packWebp,
  unpack,
  unpackWebp,
  WAYS,
} from './packing.mjs';

/** A map's layers by name, each with its width and its values to a pixel. */
function layersOf(map, level) {
  const { width } = surfaceSpec(level);
  const { color, slopes, heat, clouds, wind } = map;
  const all = {
    color: color.length > 0 && [color, width, 4],
    slopes: [slopes, width, 2],
    temperature: [heat?.temperature, width, 1],
    melt: [heat?.melt, width, 1],
    molten: [heat?.molten, width, 1],
    clear: [heat?.clear, width, 1],
    wind: [wind, 512, 1],
    cover: [clouds?.cover, width, 2],
    glow: [clouds?.glow, 256, 4],
  };
  return Object.entries(all)
    .filter(([, l]) => l && l[0])
    .map(([name, [values, wide, channels]]) => ({ name, values, width: wide, channels }));
}

/** Makes a map as the runner's handler does: a chunk a tick. */
async function make(args) {
  const t0 = performance.now();
  const total = surfaceJob.chunks(args);
  const parts = [];
  for (let k = 0; k < total; k++) {
    await new Promise((r) => setTimeout(r, 0));
    parts.push(surfaceJob.chunk(args, k));
  }
  return { map: surfaceJob.merge(args, parts), ms: performance.now() - t0 };
}

const same = (a, b) => {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
  return true;
};

const has = (codec) => {
  try {
    return !!new CompressionStream(codec);
  } catch {
    return false;
  }
};

const timed = async (work) => {
  const t0 = performance.now();
  const made = await work();
  return [made, performance.now() - t0];
};

/** Every way of packing a layer: its bytes, the times, and whether it came back the same. */
async function tryAll(layer) {
  const { name, values, width, channels } = layer;
  const ways = Object.entries(WAYS).filter(([, w]) => !w.only || w.only === name);
  const own = name === 'color' ? BEST_COLOR : BEST;
  for (const codec of MORE_CODECS) if (has(codec)) ways.push([codec, { ...own, codec }]);
  const rows = [];
  for (const [label, way] of ways) {
    const [packed, packMs] = await timed(() => pack(layer, way));
    const [back, unpackMs] = await timed(() =>
      unpack(packed, { like: values, width, channels }, way),
    );
    const bytes = packed.byteLength;
    rows.push({ way: label, bytes, packMs, unpackMs, exact: same(values, back) });
  }
  if (name === 'color') {
    const [packed, packMs] = await timed(() => packWebp(layer));
    const [back, unpackMs] = await timed(() => unpackWebp(packed, { like: values, width }));
    const bytes = packed.blob.size + packed.alpha.byteLength;
    rows.push({ way: 'webp', bytes, packMs, unpackMs, exact: same(values, back) });
  }
  return rows;
}

onmessage = async ({ data: { args, mode } }) => {
  try {
    const { map, ms } = await make(args);
    const layers = layersOf(map, args.level);
    const done = { ms, layers: [] };
    const packed = {};
    for (const layer of layers) {
      const { name, values } = layer;
      const row = { name, raw: values.byteLength };
      if (mode === 'sizes') row.ways = await tryAll(layer);
      else {
        const way = name === 'color' ? BEST_COLOR : BEST;
        const [bytes, packMs] = await timed(() => pack(layer, way));
        packed[name] = bytes;
        Object.assign(row, { bytes: bytes.byteLength, packMs });
      }
      done.layers.push(row);
    }
    postMessage(
      { ...done, packed },
      Object.values(packed).map((p) => p.buffer),
    );
  } catch (e) {
    postMessage({ error: String(e?.stack ?? e) });
  }
};
