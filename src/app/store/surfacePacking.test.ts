import { describe, expect, it } from 'vitest';
import { halfOf } from '../../model/surface/heat';
import { testInputs } from '../../model/surface/testInputs';
import { createJobRunner, inProcessPort } from './jobs';
import { JOBS } from './jobTable';
import { surfaceSpec, type SurfacePixels } from './surfaceJob';
import {
  packedBytes,
  packLayer,
  packMap,
  unpackBytes,
  unpackMap,
  unpackWords,
} from './surfacePacking';

/** Numbers that go up and down by themselves, from 0 to `top`, over all of it and its ends. */
function numbers(length: number, top: number): number[] {
  let s = 1;
  return Array.from({ length }, (_, k) => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return k % 7 === 0 ? top : k % 11 === 0 ? 0 : (s >>> 8) % (top + 1);
  });
}

/** A map with every layer there is, of the least size. */
function everyLayer(): SurfacePixels {
  const { width, height } = surfaceSpec(0);
  const n = width * height;
  return {
    color: new Uint8ClampedArray(numbers(4 * n, 255)),
    slopes: new Uint8Array(numbers(2 * n, 255)),
    heat: {
      width,
      height,
      temperature: new Uint16Array(numbers(n, 0xffff)),
      melt: new Uint8Array(numbers(n, 255)),
      molten: Uint16Array.from({ length: n }, (_, k) => (k % 5 ? 0 : halfOf(1000 + k))),
      clear: new Uint8Array(numbers(n, 255)),
    },
    clouds: {
      color: [0.1, 0.2, 1 / 3],
      dark: [0, 0.5, 1],
      opaque: true,
      cover: new Uint8Array(numbers(2 * n, 255)),
      glow: new Uint8ClampedArray(numbers(4 * 256 * 128, 255)),
    },
    wind: new Uint8Array(numbers(512 * 256, 255)),
  };
}

describe('maps packed for the disk (sprint 16e, step 7)', () => {
  it('gives every kind of layer back exactly', async () => {
    const map = everyLayer();
    const before = structuredClone(map);
    const packed = await packMap(map, 0);
    // What was packed is left as it was.
    expect(map).toEqual(before);
    const back = await unpackMap(structuredClone(packed));
    expect(back).toEqual(before);
    expect(back.color).toBeInstanceOf(Uint8ClampedArray);
    expect(back.clouds!.glow).toBeInstanceOf(Uint8ClampedArray);
    expect(back.heat!.molten).toBeInstanceOf(Uint16Array);
  });

  it('…and a map without some of them, an empty one and one of a single value', async () => {
    const n = 128 * 64;
    const map: SurfacePixels = {
      color: new Uint8ClampedArray(0),
      slopes: null,
      heat: {
        width: 128,
        height: 64,
        temperature: new Uint16Array(n).fill(halfOf(300)),
        melt: null,
        molten: null,
        clear: null,
      },
      clouds: null,
      wind: null,
    };
    const packed = await packMap(map, 0);
    expect(packedBytes(packed)).toBe(0);
    expect(await unpackMap(packed)).toEqual(map);
  });

  it('takes a part of a larger array, rows of any width, and a single row', async () => {
    const all = new Uint8Array(numbers(90, 255));
    const part = all.subarray(6, 66);
    expect(await unpackBytes(await packLayer(part, 10, 3))).toEqual(part.slice());
    expect(await unpackBytes(await packLayer(part, 60))).toEqual(part.slice());
    const words = new Uint16Array(numbers(60, 0xffff));
    expect(await unpackWords(await packLayer(words, 1))).toEqual(words);
    await expect(packLayer(part, 7)).rejects.toThrow('rows');
  });

  it('packs real maps as the worker makes them, in less room', async () => {
    const { runJob } = createJobRunner(JOBS, () => inProcessPort(JOBS));
    const { earth } = testInputs();
    for (const clouds of [false, true]) {
      const args = { input: earth, level: 0 as const, clouds };
      const { pixels, packed } = await runJob('packedSurface', args);
      const live = await runJob('surface', args);
      expect(pixels).toEqual(live);
      expect(await runJob('unpackSurface', packed!)).toEqual(live);
      expect(packedBytes(packed!)).toBeLessThan(clouds ? 2 * 128 * 64 : 4 * 128 * 64);
    }
  });

  it('refuses a damaged layer', async () => {
    const layer = await packLayer(new Uint8Array(numbers(4000, 255)), 100);
    const cut = { ...layer, bytes: layer.bytes.slice(0, 1000) };
    await expect(unpackBytes(cut)).rejects.toThrow();
    const other = await packLayer(new Uint8Array(numbers(3000, 255)), 100);
    await expect(unpackBytes({ ...layer, bytes: other.bytes })).rejects.toThrow('damaged');
    await expect(unpackBytes({ ...layer, bytes: new Uint8Array(50).fill(255) })).rejects.toThrow();
  });
});
