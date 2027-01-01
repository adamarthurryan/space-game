import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SURFACE_TYPES, type WorldFacts } from '../system/body';
import { testWorlds } from '../system/testSystem';
import {
  cellOf,
  craterField,
  createStamp,
  iceShape,
  relaxationOf,
  rockShape,
  stampCraters,
} from './craters';
import { surfaceFeatures, type Feature, type SurfaceFeatures } from './features';
import { sameWorld, surfaceKey, type SurfaceInput } from './input';
import {
  familyOf,
  FINEST_WIDTH,
  LAYERS,
  surfaceAt,
  surfaceLayers,
  type SurfaceLayers,
} from './layers';
import { createSeaIce, floesOf } from './floes';
import { shellOf } from './kinds/freshIce';
import { createPlace, lay, layOver, LEVEL_POINTS, levelOf } from './kinds/ground';
import { floorShows, nightIceFrom } from './kinds/wet';
import { erosionOf } from './kinds/wetGround';
import { bandsOf, giantFacts, stormsOf } from './kinds/giantFacts';
import { canGlow, glowByDay, glowMap, glows, heatMap, nightGlow, shining } from './heat';
import { makeupOf, rustOf } from './makeup';
import { eyeWhite, paint } from './paint';
import { columnLongitude, directionOf, rowLatitude } from './sphere';
import { testInput, testInputs as freshInputs } from './testInputs';
import { UNIT } from './units';

const WIDTH = 256;
/** One of each family, and of the kinds within it that are drawn unlike the rest. */
const EACH = [
  'callisto',
  'moon',
  'volcanic',
  'desert',
  'molten',
  'earth',
  'arid',
  'ocean',
  'jupiter',
  'hotJupiter',
  'europa',
  'ganymede',
  'triton',
  'frozenSea',
  'hycean',
] as const;
const spec = (width = WIDTH) => ({ width, height: width / 2 });
const freshLayers = (input: SurfaceInput, width = WIDTH): SurfaceLayers =>
  surfaceLayers(input, surfaceFeatures(input), spec(width), 0, width / 2);

/**
 * One set of hand-made worlds, and each map made once, whichever tests ask for it: most of this file's time
 * went on making the same ones again. Nothing may change them. What is about making a map twice asks for
 * `freshInputs` and `freshLayers`.
 */
const shared = freshInputs();
const testInputs = () => shared;
const worlds = new Map<string, { input: SurfaceInput; features: SurfaceFeatures }>();
const layersMade = new Map<string, SurfaceLayers>();
const mapsMade = new Map<string, Uint8ClampedArray>();
function once<T>(made: Map<string, T>, key: string, make: () => T): T {
  let found = made.get(key);
  if (!found) made.set(key, (found = make()));
  return found;
}
const layersOf = (input: SurfaceInput, width = WIDTH): SurfaceLayers => {
  const key = surfaceKey(input);
  return once(layersMade, `${key} ${width}`, () => {
    // The same facts in another object: what was found for the first is good for it.
    const known = once(worlds, key, () => ({ input, features: surfaceFeatures(input) }));
    return surfaceLayers(known.input, known.features, spec(width), 0, width / 2);
  });
};
const mapOf = (input: SurfaceInput, width = WIDTH) =>
  once(mapsMade, `${surfaceKey(input)} ${width}`, () =>
    paint(layersOf(input, width), makeupOf(input), 'visible'),
  );
/** The same with what it shines by itself added, as at night: a molten world's look is mostly that. */
function shiningMap(input: SurfaceInput): Uint8ClampedArray {
  const layers = layersOf(input, WIDTH / 2);
  const map = paint(layers, makeupOf(input), 'visible');
  const heat = heatMap(layers, input);
  if (!glows(input, heat)) return map;
  const glow = glowMap(heat);
  return map.map((v, k) => v + glow[k]!);
}
const withWorld = (input: SurfaceInput, change: Partial<WorldFacts>): SurfaceInput => ({
  ...input,
  world: { ...input.world, ...change },
});

/** The mean difference of two maps' colours, 0 to 255. */
function difference(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  // The alpha is no colour: it holds the open water.
  for (let k = 0; k < a.length; k++) if (k % 4 < 3) sum += Math.abs(a[k]! - b[k]!);
  return (sum / a.length) * (4 / 3);
}

/** The share of the sphere where `is` holds, each pixel by its area. */
function shareOf({ width, height }: SurfaceLayers, is: (at: number) => boolean): number {
  let sum = 0;
  let all = 0;
  for (let row = 0; row < height; row++) {
    const area = Math.cos(rowLatitude(row, height));
    for (let column = 0; column < width; column++) {
      all += area;
      if (is(row * width + column)) sum += area;
    }
  }
  return sum / all;
}

/** The share of the sphere a material holds, with what it holds of the pixels on its edges. */
function heldBy(layers: SurfaceLayers, unit: number): number {
  const part = (at: number) => layers.share[at]! / 255;
  let sum = 0;
  let all = 0;
  for (let at = 0; at < layers.unit.length; at++) {
    const area = Math.cos(rowLatitude(Math.floor(at / layers.width), layers.height));
    all += area;
    if (layers.unit[at] === unit) sum += area * (1 - part(at));
    else if (layers.other[at] === unit) sum += area * part(at);
  }
  return sum / all;
}

/** An sRGB byte as linear light, 0 to 1. */
const linear = (byte: number): number =>
  byte <= 10.3 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4;

/** A map's mean colour by area, linear. */
function meanColour(input: SurfaceInput, width = WIDTH): [number, number, number] {
  const map = mapOf(input, width);
  const sum: [number, number, number] = [0, 0, 0];
  let all = 0;
  for (let at = 0; at < map.length / 4; at++) {
    const area = Math.cos(rowLatitude(Math.floor(at / width), width / 2));
    all += area;
    for (const c of [0, 1, 2] as const) sum[c] += area * linear(map[4 * at + c]!);
  }
  return [sum[0] / all, sum[1] / all, sum[2] / all];
}

/** Pairs of neighbours, east and south, one of this material and the other not. */
function edgesOf({ unit, width }: SurfaceLayers, of: number): [number, number][] {
  const out: [number, number][] = [];
  for (let at = 0; at < unit.length - width; at++) {
    for (const next of [at + 1, at + width]) {
      if ((at + 1) % width !== 0 && (unit[at] === of) !== (unit[next] === of)) out.push([at, next]);
    }
  }
  return out;
}

/** The pixels between two shares of a feature's radius from its centre. */
function ringOf(f: Feature, input: SurfaceInput, from: number, to: number, width = WIDTH) {
  const centre = directionOf(f.latitude, f.longitude);
  const radius = f.diameter! / 2 / input.radius;
  const out: number[] = [];
  for (let at = 0; at < (width * width) / 2; at++) {
    const p = directionOf(
      rowLatitude(Math.floor(at / width), width / 2),
      columnLongitude(at % width, width),
    );
    const angle = Math.acos(
      Math.min(1, Math.max(-1, p.x * centre.x + p.y * centre.y + p.z * centre.z)),
    );
    if (angle >= from * radius && angle < to * radius) out.push(at);
  }
  return out;
}
const mean = (values: ArrayLike<number>, at: readonly number[]) =>
  at.reduce((sum, k) => sum + values[k]!, 0) / at.length;

/** A world with one basin and little else. */
const oneBasin = (input: SurfaceInput, diameter: number, flooded = false): SurfaceInput =>
  withWorld(input, {
    cratering: {
      level: 'light',
      density: 1e-6,
      basins: 1,
      largestBasin: diameter,
      flooded: flooded ? 1 : 0,
      dated: [{ diameter, age: 2.4e9, flooded }],
      lavaCover: flooded ? 0.15 : 0,
    },
  });

describe('a surface is made the same every time', () => {
  it.each(EACH)('%s: one input, one map; another seed, another', (name) => {
    const a = testInputs()[name];
    const map = mapOf(a, 128);
    // Made again from nothing.
    const again = freshInputs()[name];
    expect(paint(freshLayers(again, 128), makeupOf(again), 'visible')).toEqual(map);
    expect(difference(map, mapOf(withWorld(a, { seed: 99 }), 128))).toBeGreaterThan(6);
  });

  it.each(EACH)('%s: in chunks as in one pass', (name) => {
    const input = testInputs()[name];
    const width = 128;
    const whole = layersOf(input, width);
    const features = surfaceFeatures(input);
    const cuts = [0, 1, 17, 32, 63, 64];
    for (let k = 1; k < cuts.length; k++) {
      const [from, to] = [cuts[k - 1]!, cuts[k]!];
      const part = surfaceLayers(input, features, spec(width), from, to);
      for (const key of LAYERS) {
        expect(part[key], key).toEqual(whole[key].slice(from * width, to * width));
      }
    }
  });

  it.each(EACH)('%s: a point is the finest map’s pixel', (name) => {
    const input = testInputs()[name];
    const features = surfaceFeatures(input);
    const finest = spec(FINEST_WIDTH);
    for (const row of [0, 300, 700]) {
      const layers = surfaceLayers(input, features, finest, row, row + 1);
      for (let column = 0; column < FINEST_WIDTH; column += 97) {
        const point = surfaceAt(
          input,
          features,
          rowLatitude(row, finest.height),
          columnLongitude(column, FINEST_WIDTH),
        );
        expect(point.elevation).toBeCloseTo(layers.elevation[column]!, 5);
        expect(UNIT[point.unit]).toBe(layers.unit[column]);
        expect(point.mix).toBeCloseTo(layers.mix[column]! / 255, 2);
      }
    }
  });

  it('every kind of world has a family, and an unknown one is an error, not some other map', () => {
    const { titan } = testInputs();
    for (const surface of SURFACE_TYPES) expect(familyOf({ surface }), surface).not.toBeNull();
    const unknown = withWorld(titan, { surface: 'unheard-of' as never });
    expect(familyOf(unknown.world)).toBeNull();
    expect(() => freshLayers(unknown)).toThrow(/unheard-of worlds aren't built yet/);
  });

  it('its key goes by the facts, not by their order', () => {
    const { moon } = testInputs();
    const { world, ...rest } = moon;
    expect(surfaceKey({ world, ...rest })).toBe(surfaceKey(moon));
    expect(surfaceKey(withWorld(moon, { seed: 6 }))).not.toBe(surfaceKey(moon));
    expect(surfaceKey({ ...moon, tilt: 0.04 })).not.toBe(surfaceKey(moon));
  });

  it('a copy of a world asked about lately is the same one, another is not', () => {
    const { moon, earth } = testInputs();
    const first = sameWorld(moon);
    expect(sameWorld(structuredClone(moon))).toBe(first);
    const copy = structuredClone(earth);
    expect(sameWorld(copy)).toBe(copy);
    expect(sameWorld(structuredClone(moon))).toBe(first);
  });

  it('a level is the same found among some of the values, with the rest counted', () => {
    const values = Float64Array.from({ length: 100 }, (_, k) => ((k * 37) % 100) / 7);
    const low = values.filter((v) => v < 5);
    const high = values.filter((v) => v > 9);
    expect(levelOf(0.2, low, [0, 100 - low.length])).toBe(levelOf(0.2, values));
    expect(levelOf(0.8, high, [100 - high.length, 0])).toBe(levelOf(0.8, values));
  });
});

describe('the map has no edges', () => {
  it.each(EACH)('%s: none at ±180° or the poles', (name) => {
    // The sea and clouds are level: their `mix` tells.
    const level =
      name === 'ocean' || name === 'jupiter' || name === 'hotJupiter' || name === 'hycean';
    let [seam, inside, over, down] = [0, 0, 0, 0];
    const input = testInputs()[name];
    // Four worlds of dry rock together: one pole, or one column, may happen to hold a crater's wall.
    const rock = ['moon', 'volcanic', 'desert', 'molten'].includes(name);
    for (const seed of rock ? [31, 32, 33, 34] : [input.world.seed]) {
      const { elevation, mix, width, height } = layersOf(
        withWorld(input, { seed }),
        name === 'ocean' ? 2 * WIDTH : WIDTH,
      );
      const values = level ? mix : elevation;
      const step = (row: number, a: number, b: number) =>
        Math.abs(values[row * width + a]! - values[row * width + b]!);
      for (let row = 0; row < height; row++) {
        seam += step(row, width - 1, 0);
        for (const share of [0.12, 0.25, 0.39, 0.53, 0.66, 0.8]) {
          const c = Math.floor(share * width);
          inside += step(row, c, c + 1) / 6;
        }
      }
      // Over a pole, from one meridian to the one opposite, as from a row to the next lower down.
      const lower = Math.floor(0.39 * height) * width;
      for (let c = 0; c < width; c++) {
        over += step(0, c, (c + width / 2) % width);
        down += Math.abs(values[lower + c]! - values[lower + width + c]!);
      }
    }
    expect(seam).toBeLessThan(2 * inside);
    expect(over).toBeLessThan(2 * down);
  });

  it.each(EACH)('%s: a small map is the large one made smaller', (name) => {
    const input = testInputs()[name];
    const by = 4;
    const small = mapOf(input, 128);
    const large = mapOf(input, 128 * by);
    const down = new Uint8ClampedArray(small.length);
    for (let k = 0; k < small.length; k++) {
      const row = Math.floor(k / 512);
      const column = Math.floor(k / 4) % 128;
      let sum = 0;
      for (let y = 0; y < by; y++) {
        for (let x = 0; x < by; x++) {
          sum += large[4 * ((by * row + y) * 128 * by + by * column + x) + (k % 4)]!;
        }
      }
      down[k] = sum / by ** 2;
    }
    const other = mapOf(withWorld(input, { seed: 99 }), 128);
    expect(difference(small, down)).toBeLessThan(10);
    expect(difference(small, down)).toBeLessThan(0.6 * difference(small, other));
  });
});

describe('each fact shows', () => {
  it('lava covers its share of the ground, at any seed and share', () => {
    const { moon } = testInputs();
    for (const [seed, lavaCover] of [
      [1, 0.03],
      [2, 0.35],
      [3, 0.9],
    ] as const) {
      const cratering = { ...moon.world.cratering!, lavaCover };
      const layers = layersOf(withWorld(moon, { seed, cratering }));
      const share = shareOf(layers, (at) => layers.unit[at] === UNIT.lava);
      // A row's worth of pixels at the equator.
      expect(Math.abs(share - lavaCover)).toBeLessThan(Math.PI / WIDTH);
    }
  });

  it('every dated basin is a feature of its size and age', () => {
    for (const input of [testInputs().moon, testInputs().callisto]) {
      const { features } = surfaceFeatures(input);
      const { dated, basins, flooded } = input.world.cratering!;
      const found = features.filter((f) => f.kind === 'basin' || f.kind === 'ice-scar');
      expect(found).toHaveLength(basins);
      expect(found.filter((f) => f.flooded)).toHaveLength(flooded);
      dated.forEach((b, k) => {
        const f = features.find((g) => g.from === `cratering.dated[${k}]`)!;
        expect([f.diameter, f.age, f.flooded ?? false]).toEqual([b.diameter, b.age, b.flooded]);
      });
      for (const f of found) expect(f.diameter!).toBeLessThanOrEqual(dated[0]!.diameter);
      expect(new Set(features.map((f) => f.id)).size).toBe(features.length);
    }
  });

  it('a basin on rock is a bowl; on ice past the width it holds, a flat pale scar', () => {
    const rock = oneBasin(testInputs().dryMoon, 1000);
    const bowl = surfaceFeatures(rock).features[0]!;
    expect(bowl.kind).toBe('basin');
    const onRock = layersOf(rock).elevation;
    const flat = layersOf(
      withWorld(rock, { cratering: { ...rock.world.cratering!, basins: 0, dated: [] } }),
    );
    // Against the same ground without it.
    const dug = onRock.map((h, at) => h - flat.elevation[at]!);
    expect(mean(dug, ringOf(bowl, rock, 0.9, 1.1))).toBeGreaterThan(
      mean(dug, ringOf(bowl, rock, 0.2, 0.45)) + 1.5,
    );

    const ice = oneBasin(testInputs().callisto, 1900);
    const scar = surfaceFeatures(ice).features[0]!;
    expect(scar.kind).toBe('ice-scar');
    const bare = layersOf(
      withWorld(ice, { cratering: { ...ice.world.cratering!, basins: 0, dated: [] } }),
    );
    const scarred = layersOf(ice);
    const sunk = scarred.elevation.map((h, at) => h - bare.elevation[at]!);
    const middle = ringOf(scar, ice, 0, 0.25);
    expect(Math.abs(mean(sunk, middle))).toBeLessThan(0.1);
    expect(mean(scarred.mix, middle)).toBeLessThan(0.8 * mean(bare.mix, middle));
  });

  it('a flooded basin has a floor of lava, and a dry one none', () => {
    const { dryMoon } = testInputs();
    for (const flooded of [true, false]) {
      const base = oneBasin(dryMoon, 900, flooded);
      const input = withWorld(base, { cratering: { ...base.world.cratering!, lavaCover: 0.15 } });
      const { unit } = layersOf(input);
      const floor = ringOf(surfaceFeatures(input).features[0]!, input, 0, 0.7);
      const lava = floor.filter((at) => unit[at] === UNIT.lava).length / floor.length;
      expect(lava).toBe(flooded ? 1 : 0);
    }
  });

  it('thin ice lies where the world is coldest, over its share; polar ice, in polar craters', () => {
    const { icedMoon, shadowedMoon } = testInputs();
    const iced = layersOf(icedMoon);
    const isIce = (l: SurfaceLayers) => (at: number) => l.unit[at] === UNIT['water-ice'];
    expect(Math.abs(shareOf(iced, isIce(iced)) - 0.04)).toBeLessThan(Math.PI / WIDTH);
    const caps = surfaceFeatures(icedMoon).features.filter((f) => f.kind === 'ice-cap');
    expect(caps.map((f) => Math.sign(f.latitude))).toEqual([1, -1]);

    const belted = layersOf({ ...icedMoon, tilt: Math.PI / 2 });
    const latitude = (at: number) => Math.abs(rowLatitude(Math.floor(at / WIDTH), WIDTH / 2));
    for (let at = 0; at < belted.unit.length; at++) {
      if (isIce(belted)(at)) expect(latitude(at)).toBeLessThan(0.1);
      if (isIce(iced)(at)) expect(latitude(at)).toBeGreaterThan(1.1);
    }

    const shadowed = layersOf({
      ...shadowedMoon,
      deposits: [
        {
          material: 'water-ice',
          grade: 'bulk',
          concentration: 0.1,
          tonnes: 1,
          rarity: 1,
          setting: 'polar',
          rule: 'polar-ice',
        },
      ],
    });
    const at = [...shadowed.unit.keys()].filter(isIce(shadowed));
    expect(at.length).toBeGreaterThan(0);
    for (const k of at) expect(latitude(k)).toBeGreaterThan(1.2);
  });

  it('rock is warmest at the equator, and scaled to the world’s mean', () => {
    const { moon } = testInputs();
    const { temperature } = layersOf(moon);
    expect(temperature[64 * WIDTH]!).toBeGreaterThan(temperature[0]! + 20);
    let sum = 0;
    let all = 0;
    temperature.forEach((t, at) => {
      const area = Math.cos(rowLatitude(Math.floor(at / WIDTH), WIDTH / 2));
      sum += area * t;
      all += area;
    });
    expect(sum / all).toBeCloseTo(moon.world.temperature, 0);
  });
});

describe('volcanic, molten and desert worlds (sprint 16d, step 7)', () => {
  const isLava = (u: number | undefined) => u === UNIT.lava || u === UNIT['new-lava'];
  /** Volcanoes' flows are a part of the share. */
  it('lava covers its share, old flows and new, at any seed', () => {
    const { volcanic } = testInputs();
    for (const [seed, lavaCover] of [
      [1, 0.05],
      [2, 0.5],
      [3, 0.95],
    ] as const) {
      const cratering = { ...volcanic.world.cratering!, lavaCover };
      const layers = layersOf(withWorld(volcanic, { seed, cratering }));
      // An open lake is lava too, though counted apart.
      const share = shareOf(
        layers,
        (at) => isLava(layers.unit[at]) || layers.unit[at] === UNIT.melt,
      );
      expect(Math.abs(share - lavaCover), `${lavaCover}`).toBeLessThan(0.02);
    }
  });

  it('volcanoes stand where their features say; none without the fact, and no basin that isn’t one', () => {
    const { volcanic, moon } = testInputs();
    const { largestBasin: _none, ...few } = volcanic.world.cratering!;
    void _none;
    const none = withWorld(volcanic, { cratering: { ...few, basins: 0, dated: [] } });
    const kinds = (i: SurfaceInput) => surfaceFeatures(i).features.map((f) => f.kind);
    expect(kinds(volcanic)).toContain('volcano');
    expect(kinds(moon)).not.toContain('volcano');
    expect(kinds(none)).not.toContain('basin');
    const { elevation, unit } = layersOf(volcanic, 512);
    const big = surfaceFeatures(volcanic).features.find((f) => f.kind === 'volcano')!;
    expect(mean(elevation, ringOf(big, volcanic, 0.2, 0.5, 512))).toBeGreaterThan(
      mean(elevation, ringOf(big, volcanic, 1, 1.4, 512)),
    );
    // Small at a world's scale: under a tenth of it across.
    for (const f of surfaceFeatures(volcanic).features)
      if (f.kind === 'volcano') expect(f.diameter!).toBeLessThan(0.3 * volcanic.radius);
    expect([...unit].some((u) => u === UNIT['new-lava'])).toBe(true);
  });

  it('sulfur lies on stained worlds, and dunes on deserts alone', () => {
    const { volcanic, desert, moon } = testInputs();
    const holds = (i: SurfaceInput, u: number) => heldBy(layersOf(i), u);
    const stained = withWorld(volcanic, { traits: ['sulfur-stained'], temperature: 130 });
    expect(holds(stained, UNIT.sulfur)).toBeGreaterThan(0.2);
    expect(holds(volcanic, UNIT.sulfur)).toBe(0);
    expect(holds(desert, UNIT.dunes)).toBeGreaterThan(0.03);
    expect(holds(moon, UNIT.dunes)).toBe(0);
  });

  it('a sea that went leaves its bed in the low ground, clearer the later it went', () => {
    const { desert } = testInputs();
    const bed = (age: number) =>
      heldBy(layersOf(withWorld(desert, { dried: { cover: 0.25, age } })), UNIT['sea-bed']);
    expect(bed(1e8)).toBeGreaterThan(0.1);
    expect(bed(1e8)).toBeLessThan(0.27);
    expect(bed(1e8)).toBeGreaterThan(1.1 * bed(4.4e9));
    const features = surfaceFeatures(desert);
    const dry = features.features.find((f) => f.kind === 'dry-sea')!;
    const { elevation } = surfaceAt(desert, features, dry.latitude, dry.longitude);
    const heights = [...layersOf(desert).elevation].sort((a, b) => a - b);
    expect(elevation).toBeLessThan(heights[Math.floor(0.25 * heights.length)]!);
  });

  it('a two-faced world has one side high and cratered, the other low and smooth', () => {
    const { dryMoon } = testInputs();
    const input = withWorld(dryMoon, { traits: ['two-faced'] });
    const pole = surfaceFeatures(input).features.find((f) => f.kind === 'highland')!;
    const { elevation } = layersOf(input);
    const wide = { ...pole, diameter: 2 * input.radius };
    const low = { ...wide, latitude: -pole.latitude, longitude: pole.longitude + Math.PI };
    expect(mean(elevation, ringOf(wide, input, 0, 1))).toBeGreaterThan(
      mean(elevation, ringOf(low, input, 0, 1)) + 1,
    );
  });

  it('iron rusts where it has met water or oxygen, or lies under thin carbon dioxide', () => {
    const { moon, desert } = testInputs();
    expect(rustOf(moon)).toBe(0);
    expect(rustOf(withWorld(moon, { traits: ['once-wet'] }))).toBeGreaterThan(0.5);
    expect(rustOf(withWorld(moon, { dried: { cover: 0.3, age: 1e9 } }))).toBeGreaterThan(0.5);
    const { dried: _dried, ...never } = desert.world;
    void _dried;
    const under = (pressure: number) =>
      rustOf({
        world: { ...never, traits: [], atmosphere: { ...never.atmosphere, pressure } },
      });
    expect(under(0.01)).toBeGreaterThan(0.5);
    expect(under(90)).toBe(0);
  });

  it('glows only where it is hot, and more the hotter', () => {
    const { moon, volcanic, desert, molten } = testInputs();
    for (const cold of [moon, desert]) {
      expect(canGlow(cold)).toBe(false);
      expect(glows(cold, heatMap(layersOf(cold), cold))).toBe(false);
    }
    const light = (map: Uint8ClampedArray, at: number) =>
      linear(map[4 * at]!) + linear(map[4 * at + 1]!) + linear(map[4 * at + 2]!);
    const province = withWorld(volcanic, { ongoing: ['flood-basalt'] });
    const spots = layersOf(province);
    const lakes = glowMap(heatMap(spots, province));
    let lit = 0;
    for (let at = 0; at < spots.unit.length; at++) {
      if (light(lakes, at) > 0) {
        lit++;
        expect(spots.melt[at]).toBeGreaterThan(1300);
      }
    }
    expect(lit).toBeGreaterThan(0);
    expect(lit / spots.unit.length).toBeLessThan(0.02);

    const layers = layersOf(molten);
    const map = glowMap(heatMap(layers, molten));
    const at = (is: boolean) =>
      [...layers.unit.keys()].filter((k) => (layers.unit[k] === UNIT.melt) === is);
    const seen = (is: boolean) =>
      at(is).reduce((sum, k) => sum + light(map, k), 0) / Math.max(1, at(is).length);
    expect(seen(true)).toBeGreaterThan(3 * seen(false));
    // Hotter, more of it is open.
    const open = (temperature: number) =>
      heldBy(layersOf(withWorld(molten, { temperature })), UNIT.melt);
    expect(open(1420)).toBeLessThan(0.15);
    expect(open(2500)).toBeGreaterThan(0.6);
  });

  it('shows heat by one curve, on any ground and on hot giants, faint from about 1,000 K', () => {
    let before = 0;
    for (let kelvin = 1000; kelvin <= 3000; kelvin += 100) {
      expect(shining(kelvin)).toBeGreaterThan(before);
      before = shining(kelvin);
    }
    expect(shining(1000)).toBeLessThan(0.005);
    const { desert, jupiter } = testInputs();
    for (const input of [
      withWorld(desert, { temperature: 1350 }),
      withWorld(jupiter, { temperature: 1500 }),
    ]) {
      expect(canGlow(input)).toBe(true);
      const heat = heatMap(layersOf(input), input);
      expect(glows(input, heat)).toBe(true);
      expect(glowMap(heat).some((v, k) => k % 4 === 0 && v > 5)).toBe(true);
    }
  });

  it('by day has as much of a glow as its night has, but on bare ground a star stands still over', () => {
    const { molten } = testInputs();
    expect(nightGlow(molten)).toBe(1);
    const locked = { ...molten, frame: { facing: 0, dayside: true } } as SurfaceInput;
    expect(nightGlow(locked)).toBeGreaterThan(0.9);
    const bare = withWorld(locked, { atmosphere: { ...molten.world.atmosphere, pressure: 0 } });
    expect(nightGlow(bare)).toBeLessThan(0.01);
  });

  it('by day sunlight outshines the melt of all but the hottest worlds', () => {
    const { molten } = testInputs();
    const byDay = (temperature: number) => glowByDay(withWorld(molten, { temperature }));
    expect(byDay(1450)).toBeLessThan(0.12);
    expect(byDay(2900)).toBeGreaterThan(0.35);
  });
});

describe('wet worlds', () => {
  const isSea = (l: SurfaceLayers) => (at: number) => l.unit[at] === UNIT.water;

  it('the sea covers its share, at any seed and share', () => {
    const { warmEarth, arid } = testInputs();
    for (const [seed, cover] of [
      [1, 0.03],
      [2, 0.35],
      [3, 0.71],
      [4, 0.97],
    ] as const) {
      const layers = layersOf(withWorld(warmEarth, { seed, water: { depth: 3.8 * cover, cover } }));
      expect(Math.abs(shareOf(layers, isSea(layers)) - cover), `${cover}`).toBeLessThan(
        Math.PI / WIDTH,
      );
    }
    const dry = layersOf(arid);
    const share = shareOf(dry, isSea(dry));
    expect(share).toBeGreaterThan(0.008);
    expect(share).toBeLessThan(0.024);
  });

  it('a sea that covers all leaves islands under 5 km deep, and none in a deeper one', () => {
    const { warmEarth } = testInputs();
    for (const [depth, islands] of [
      [4, true],
      [6, false],
    ] as const) {
      const layers = layersOf(withWorld(warmEarth, { water: { depth, cover: 1 } }));
      const dry = shareOf(layers, (at) => layers.unit[at] !== UNIT.water);
      expect(dry > 0, `${depth}`).toBe(islands);
      expect(dry).toBeLessThan(Math.PI / WIDTH);
    }
  });

  it('caps reach down to their edge', () => {
    const { earth, warmEarth } = testInputs();
    for (const capEdge of [55, 72]) {
      const layers = layersOf(withWorld(earth, { ice: { ...earth.world.ice, capEdge } }));
      const iced = (at: number) =>
        layers.unit[at] === UNIT['water-ice'] || layers.unit[at] === UNIT['sea-ice'];
      const edge = Math.sin((capEdge * Math.PI) / 180);
      expect(Math.abs(shareOf(layers, iced) - (1 - edge)), `${capEdge}`).toBeLessThan(
        0.25 * (1 - edge),
      );
      // Ragged, but all of it near the pole and none far from it.
      for (let at = 0; at < layers.unit.length; at++) {
        const latitude = (Math.abs(rowLatitude(Math.floor(at / WIDTH), WIDTH / 2)) * 180) / Math.PI;
        if (latitude > 86) expect(iced(at)).toBe(true);
        if (latitude < capEdge - 12) expect(iced(at)).toBe(false);
      }
    }
    const warm = layersOf(warmEarth);
    expect([...warm.unit].some((u) => u === UNIT['sea-ice'] || u === UNIT['water-ice'])).toBe(
      false,
    );
  });

  it('a locked world’s far side freezes where it is cold enough, and its day side stays open', () => {
    const { ocean } = testInputs();
    const { unit } = layersOf(ocean);
    const under = (longitude: number) =>
      unit[(WIDTH / 4) * WIDTH + Math.floor(((longitude + Math.PI) / (2 * Math.PI)) * WIDTH)];
    expect(under(1)).toBe(UNIT.water);
    expect(under(1 - Math.PI)).toBe(UNIT['sea-ice']);
    const thick = withWorld(ocean, { atmosphere: { ...ocean.world.atmosphere, pressure: 30 } });
    expect([...layersOf(thick).unit].every((u) => u === UNIT.water)).toBe(true);
  });

  it('small seas lie in the lowest ground, and the sea’s and plains’ features in what they name', () => {
    const { arid, earth } = testInputs();
    for (const input of [arid, earth]) {
      const features = surfaceFeatures(input);
      const named = { sea: 'water', 'lava-plain': 'lava' } as const;
      for (const f of features.features) {
        if (f.kind !== 'sea' && f.kind !== 'lava-plain') continue;
        expect(surfaceAt(input, features, f.latitude, f.longitude).unit, f.id).toBe(named[f.kind]);
      }
    }
    const { features } = surfaceFeatures(arid);
    expect(features.filter((f) => f.kind === 'sea').length).toBeGreaterThan(0);
    expect(features.filter((f) => f.kind === 'lava-plain').length).toBeGreaterThan(0);
  });

  it('lava covers its share of the dry ground', () => {
    const { arid } = testInputs();
    const { unit, ...rest } = layersOf(arid);
    const lava = shareOf({ unit, ...rest }, (at) => unit[at] === UNIT.lava);
    expect(Math.abs(lava - 0.6 * (1 - 0.016))).toBeLessThan(Math.PI / WIDTH);
  });

  it('ground rusts only under oxygen', () => {
    const { warmEarth } = testInputs();
    const redness = (oxygen: boolean) => {
      const input = withWorld(warmEarth, {
        atmosphere: { ...warmEarth.world.atmosphere, oxygen },
      });
      const layers = layersOf(input);
      const map = paint(layers, makeupOf(input), 'visible');
      const land = [...layers.unit.keys()].filter((at) => layers.unit[at] === UNIT.soil);
      // As light, not as sRGB's bytes, which draw ratios together.
      const ratio = (at: number) => linear(map[4 * at]!) / linear(map[4 * at + 2]!);
      return land.reduce((sum, at) => sum + ratio(at), 0) / land.length;
    };
    expect(redness(true)).toBeGreaterThan(1.4 * redness(false));
  });
});

describe('one kind of ground gives way to another', () => {
  it('a material laid over is the unit from a half up, whatever lies beneath', () => {
    const at = createPlace();
    lay(at, UNIT.soil, 0.2);
    layOver(at, UNIT['bare-rock'], 0.6, 0.4);
    expect([at.unit, at.other, at.share]).toEqual([UNIT.soil, UNIT['bare-rock'], 0.4]);
    layOver(at, UNIT.lava, 0.9, 0.49);
    expect([at.unit, at.other, at.share]).toEqual([UNIT.soil, UNIT.lava, 0.49]);
    layOver(at, UNIT['water-ice'], 0.1, 0.51);
    expect([at.unit, at.other]).toEqual([UNIT['water-ice'], UNIT.soil]);
    expect(at.share).toBeCloseTo(0.49, 10);
    layOver(at, UNIT.water, 0, 1);
    expect([at.unit, at.share]).toEqual([UNIT.water, 0]);
    layOver(at, UNIT.lava, 0, 0);
    expect(at.share).toBe(0);
  });

  it('its edges are shared between the two, and what each holds is still the facts’ share', () => {
    const { moon, warmEarth, arid } = testInputs();
    for (const [input, unit, share] of [
      [moon, UNIT.lava, 0.35],
      [warmEarth, UNIT.water, warmEarth.world.water!.cover],
      [arid, UNIT.lava, 0.6 * (1 - 0.016)],
    ] as const) {
      const layers = layersOf(input, 512);
      // What drifts in the sea is part of it.
      const held = heldBy(layers, unit) + (unit === UNIT.water ? heldBy(layers, UNIT.plankton) : 0);
      expect(Math.abs(held - share)).toBeLessThan(Math.PI / 256);
      const edges = edgesOf(layers, unit);
      expect(edges.length).toBeGreaterThan(100);
      const shared = edges.filter(([a, b]) => layers.share[a]! + layers.share[b]! > 25);
      // All but where the edge runs just between two pixels, so that neither holds any of the other.
      expect(shared.length / edges.length).toBeGreaterThan(0.9);
    }
  });

  it('storms have no hard edge', () => {
    const { jupiter } = testInputs();
    const layers = layersOf(withWorld(jupiter, { surfaceAge: 2e9 }), 1024);
    const edges = edgesOf(layers, UNIT.storm);
    expect(edges.length).toBeGreaterThan(20);
    // A sharp edge's pair holds a pixel's worth between them on the mean of a half; a fading one's, near all of it.
    // The least storms are a few pixels wide, so theirs fade in fewer.
    const shares = edges.map(([a, b]) => layers.share[a]! + layers.share[b]!);
    expect(Math.min(...shares)).toBeGreaterThan(25);
    expect(shares.reduce((sum, s) => sum + s, 0) / shares.length).toBeGreaterThan(170);
  });
});

describe('the sea', () => {
  it('hides its floor a little way down, and is nearly one colour out from land', () => {
    expect(floorShows(0)).toBe(1);
    expect(floorShows(0.01)).toBeGreaterThan(0.5);
    expect(floorShows(0.1)).toBeLessThan(0.01);
    const { warmEarth } = testInputs();
    const { unit, mix } = layersOf(warmEarth);
    const sea = [...mix.keys()].filter((at) => unit[at] === UNIT.water).map((at) => mix[at]! / 255);
    sea.sort((a, b) => a - b);
    // All but the shelves; and those are paler, at the very edge of the land.
    expect(sea.at(-1)! - sea[Math.floor(0.12 * sea.length)]!).toBeLessThan(0.12);
    expect(sea[0]!).toBeLessThan(0.6);
  });

  it('has smooth shores where thick air has worn them, and rough ones where little has', () => {
    const { warmEarth } = testInputs();
    const thin = { ...warmEarth.world.atmosphere, pressure: 0.007 };
    expect(erosionOf(warmEarth)).toBeGreaterThan(
      4 * erosionOf(withWorld(warmEarth, { atmosphere: thin })),
    );
    const length = (atmosphere: WorldFacts['atmosphere'], volcanic: boolean) =>
      // With pixels small enough to show rivers' mouths and capes, which is where the two differ.
      [1, 2].reduce(
        (sum, seed) =>
          sum +
          edgesOf(layersOf(withWorld(warmEarth, { seed, atmosphere, volcanic }), 512), UNIT.water)
            .length,
        0,
      );
    // With no plates, so no mountains by the sea: their shores follow the ranges under any air, and hide the difference.
    expect(length(warmEarth.world.atmosphere, false)).toBeLessThan(0.9 * length(thin, false));
    expect(length(warmEarth.world.atmosphere, true)).toBeLessThan(0.95 * length(thin, true));
  });
});

describe('bare rock', () => {
  /** Rock that lava hasn't touched, with few craters, at a world's mean temperature. */
  const rock = (temperature: number, density: number) => {
    const { dryMoon } = testInputs();
    return meanColour({ ...withWorld(dryMoon, { temperature }), density });
  };

  it('is about as red as the Moon and Mercury are measured to be', () => {
    // Red and blue over green, from the sources by `wornTint` in paint.ts.
    for (const [temperature, density, red, blue] of [
      [250, 3340, 1.2, 0.8],
      [440, 5430, 1.155, 0.764],
    ] as const) {
      const [r, g, b] = rock(temperature, density);
      expect(Math.abs(r / g / red - 1), `${temperature} K, red`).toBeLessThan(0.04);
      expect(Math.abs(b / g / blue - 1), `${temperature} K, blue`).toBeLessThan(0.05);
    }
  });

  it('is no redder for its metal, nor for heat past Mercury’s', () => {
    expect(rock(440, 5430)).toEqual(rock(440, 3400));
    expect(rock(900, 3400)).toEqual(rock(440, 3400));
    const [r, g] = rock(440, 3400);
    const [cool, green] = rock(150, 3400);
    expect(r / g).toBeGreaterThan(cool / green);
  });
});

describe('giants', () => {
  /** Bands on the map: runs of rows darker or brighter than those round about. */
  const bandsOn = (input: SurfaceInput): number => {
    const { mix, width, height } = layersOf(input, 512);
    const rows = Array.from({ length: height }, (_, row) => {
      let sum = 0;
      for (let c = 0; c < width; c++) sum += mix[row * width + c]!;
      return sum / width;
    });
    // Turns of the row means that go more than a little way.
    let turns = 1;
    let low = rows[0]!;
    let high = rows[0]!;
    let rising: boolean | undefined;
    for (const v of rows) {
      if (rising !== false && v > high) high = v;
      if (rising !== true && v < low) low = v;
      if (rising !== false && v < high - 25) {
        turns++;
        rising = false;
        low = v;
      } else if (rising !== true && v > low + 25) {
        turns++;
        rising = true;
        high = v;
      }
    }
    return turns;
  };

  it('spun faster has more bands, by the Rhines scale and on the map', () => {
    const { jupiter } = testInputs();
    const of = (dayHours: number) => giantFacts({ ...jupiter, dayHours }).bands;
    expect(of(9.93)).toBeGreaterThan(9);
    expect(of(9.93)).toBeLessThan(13);
    expect(of(40)).toBeCloseTo(of(10) / 2, 5);
    // Over a few seeds, as each draws its own bands.
    const seen = (dayHours: number) =>
      [1, 2, 3, 4, 5, 6].reduce(
        (sum, seed) => sum + bandsOn(withWorld({ ...jupiter, dayHours }, { seed })),
        0,
      ) / 6;
    const [fast, middling, slow] = [seen(9), seen(36), seen(400)];
    expect(fast).toBeGreaterThan(middling + 1);
    expect(middling).toBeGreaterThan(slow);
  });

  it('has its bands from pole to pole, each beginning where the last ends', () => {
    for (const input of [testInputs().jupiter, testInputs().neptune, testInputs().hotJupiter]) {
      const bands = bandsOf(input);
      expect(bands[0]!.from).toBeCloseTo(-Math.PI / 2, 10);
      expect(bands.at(-1)!.to).toBeCloseTo(Math.PI / 2, 10);
      for (let k = 1; k < bands.length; k++) expect(bands[k]!.from).toBe(bands[k - 1]!.to);
      expect(bands.every((b) => b.to > b.from)).toBe(true);
    }
  });

  it('takes its colours from its heat: ammonia cream, methane blue, clear blue, then dark', () => {
    const { jupiter, neptune, hotJupiter } = testInputs();
    const mean = (input: SurfaceInput) => {
      const map = mapOf(input, 128);
      return [0, 1, 2].map((c) => {
        let sum = 0;
        for (let k = c; k < map.length; k += 4) sum += map[k]!;
        return sum / (map.length / 4);
      }) as [number, number, number];
    };
    const [r, , b] = mean(jupiter);
    expect(r).toBeGreaterThan(b + 15);
    for (const blue of [neptune, withWorld(jupiter, { temperature: 750 })]) {
      const [red, , bluest] = mean(blue);
      expect(bluest).toBeGreaterThan(red + 25);
    }
    expect(Math.max(...mean(hotJupiter))).toBeLessThan(0.75 * Math.max(...mean(jupiter)));
  });

  it('storms are stirred from within: none on one a near star heats from above', () => {
    const { jupiter, hotJupiter } = testInputs();
    const count = (input: SurfaceInput) =>
      [1, 2, 3, 4].reduce((n, seed) => n + stormsOf(withWorld(input, { seed })).length, 0);
    expect(count(hotJupiter)).toBe(0);
    expect(count(jupiter)).toBeGreaterThan(count(withWorld(jupiter, { surfaceAge: 1.1e10 })));
    expect(surfaceFeatures(jupiter).features.every((f) => f.kind === 'storm')).toBe(true);
  });
});

describe('two of a kind differ', () => {
  it('volcanic, desert, molten, wet and icy worlds and giants, by their facts and by their seeds alone', () => {
    const { earth, arid, ocean, jupiter, neptune } = testInputs();
    const { volcanic, desert, molten } = testInputs();
    const { europa, enceladus, ganymede, triton, hycean } = testInputs();
    const more = [
      [
        volcanic,
        withWorld(volcanic, {
          seed: 20,
          temperature: 900,
          cratering: { ...volcanic.world.cratering!, lavaCover: 0.9 },
        }),
      ],
      [
        desert,
        withWorld(desert, {
          seed: 20,
          traits: [],
          atmosphere: { ...desert.world.atmosphere, pressure: 60 },
        }),
      ],
      [molten, withWorld(molten, { seed: 20, temperature: 2500 })],
      [earth, withWorld(earth, { seed: 20, temperature: 420, water: { depth: 0.4, cover: 0.1 } })],
      [
        arid,
        withWorld(arid, { seed: 20, atmosphere: { ...arid.world.atmosphere, oxygen: false } }),
      ],
      [ocean, withWorld({ ...ocean, frame: {}, dayHours: 9 }, { seed: 20, temperature: 460 })],
      [
        jupiter,
        withWorld({ ...jupiter, dayHours: 38, gravity: 9 }, { seed: 20, temperature: 230 }),
      ],
      [neptune, withWorld({ ...neptune, dayHours: 38 }, { seed: 20, temperature: 125 })],
      [europa, enceladus],
      [ganymede, triton],
      [hycean, withWorld({ ...hycean, frame: {}, dayHours: 12 }, { seed: 20 })],
    ] as const;
    for (const [a, b] of more) {
      expect(difference(shiningMap(a), shiningMap(b)), a.world.surface).toBeGreaterThan(14);
      expect(
        difference(shiningMap(a), shiningMap(withWorld(a, { seed: 41 }))),
        `${a.world.surface}, by seed`,
      ).toBeGreaterThan(4);
    }
  });

  it('by their seeds alone, and more by their facts', () => {
    const { callisto, moon } = testInputs();
    const ice = mapOf(callisto);
    const cleaner = testInput(
      { ...callisto.world, seed: 20, temperature: 80, traits: ['layered'] },
      { radius: 760, gravity: 0.26, density: 1200 },
    );
    expect(difference(ice, mapOf(cleaner))).toBeGreaterThan(20);
    const hot = withWorld(moon, {
      seed: 20,
      temperature: 700,
      cratering: { ...moon.world.cratering!, density: 0.004, lavaCover: 0.8 },
    });
    expect(difference(mapOf(moon), mapOf(hot))).toBeGreaterThan(15);
    for (const world of [callisto, moon]) {
      const other = mapOf(withWorld(world, { seed: 41 }));
      expect(difference(mapOf(world), other), `${world.world.surface}, by seed`).toBeGreaterThan(4);
    }
  });
});

describe('ice, young and coated (sprint 16d, step 8)', () => {
  const W = 128;
  const lightOf = (input: SurfaceInput) => {
    const map = mapOf(input, W);
    return (at: number) =>
      (linear(map[4 * at]!) + linear(map[4 * at + 1]!) + linear(map[4 * at + 2]!)) / 3;
  };
  /** The mean light within 60° of a longitude on the equator. */
  const sideOf = (input: SurfaceInput, longitude: number) => {
    const light = lightOf(input);
    const middle = directionOf(0, longitude);
    let sum = 0;
    let all = 0;
    for (let at = 0; at < (W * W) / 2; at++) {
      const latitude = rowLatitude(Math.floor(at / W), W / 2);
      const p = directionOf(latitude, columnLongitude(at % W, W));
      if (p.x * middle.x + p.y * middle.y < 0.5) continue;
      sum += light(at) * Math.cos(latitude);
      all += Math.cos(latitude);
    }
    return sum / all;
  };

  it('dust darkens the side that leads and ions the side that trails, on any seed', () => {
    const { iapetus, dione } = testInputs();
    // Ice clean enough to darken.
    const clean = (input: SurfaceInput, traits: WorldFacts['traits']) =>
      withWorld({ ...input, density: 1200 }, { traits: ['layered', ...traits] });
    const { leading } = iapetus.frame;
    for (const seed of [1, 2, 3]) {
      const sides = (input: SurfaceInput) => {
        const own = withWorld(input, { seed });
        return sideOf(own, leading!) / sideOf(own, leading! + Math.PI);
      };
      const bare = sides(clean(iapetus, []));
      expect(sides(clean(iapetus, ['dark-leading'])), `${seed}`).toBeLessThan(0.6 * bare);
      expect(sides(clean(dione, ['dark-trailing'])), `${seed}`).toBeGreaterThan(1.08 * bare);
    }
    // One that spins freely has no such sides.
    const free = { ...iapetus, frame: {} };
    expect([...layersOf(free, W).unit].every((u) => u !== UNIT['dark-dust'])).toBe(true);
  });

  it('is stained by brine only where there is some, and has more lines the harder it is worked', () => {
    const { europa, titan } = testInputs();
    const stained = (input: SurfaceInput) => {
      const layers = layersOf(input, W);
      return shareOf(layers, (at) => layers.unit[at] === UNIT['brine-ice']);
    };
    expect(stained(europa)).toBeGreaterThan(0.8);
    expect(stained({ ...europa, deposits: [] })).toBe(0);
    expect(stained(titan)).toBe(0);
    const worked = (input: SurfaceInput) => shellOf(input).worked;
    const calm = withWorld(europa, { traits: ['layered'] });
    expect(worked(europa)).toBeGreaterThan(worked(calm));
    expect(worked(calm)).toBeGreaterThan(worked(withWorld(calm, { ocean: 'none' })));
  });

  it('jets keep a shell white, with blue stripes near one pole', () => {
    const { enceladus } = testInputs();
    const features = surfaceFeatures(enceladus);
    // The clearest, bluest ice in some rows of a map fine enough to hold a stripe.
    const clearest = (from: number, to: number) => {
      const { unit, mix } = surfaceLayers(enceladus, features, spec(1024), from, to);
      return mix.reduce(
        (most, m, at) => (unit[at] === UNIT['new-ice'] ? Math.max(most, m) : most),
        0,
      );
    };
    const [north, middle, south] = [clearest(20, 60), clearest(240, 280), clearest(452, 492)];
    expect(Math.max(north, south)).toBeGreaterThan(190);
    expect(Math.min(north, south)).toBeLessThan(150);
    expect(middle).toBeLessThan(150);
    expect(Math.min(...meanColour(enceladus))).toBeGreaterThan(0.55);
  });

  it('has more old, dark ground left the longer ago it was made new', () => {
    const { ganymede } = testInputs();
    const old = (surfaceAge: number) => {
      const layers = layersOf(withWorld(ganymede, { surfaceAge }), W);
      return shareOf(layers, (at) => layers.unit[at] === UNIT['water-ice']);
    };
    const shares = [1e6, 2e8, 8e8].map(old);
    expect(shares[0]).toBe(0);
    expect(shares[1]).toBeGreaterThan(0.03);
    expect(shares[2]).toBeGreaterThan(shares[1]!);
    expect(shares[2]).toBeLessThan(0.6);
  });

  it('frozen gases hold their share of young ice, as of old', () => {
    const { triton } = testInputs();
    const layers = layersOf(triton);
    const nitrogen = shareOf(layers, (at) => layers.unit[at] === UNIT['volatile-ice']);
    expect(Math.abs(nitrogen - 0.5)).toBeLessThan(0.08);
  });
});

describe('the sea’s ice (sprint 16d, step 8)', () => {
  it('goes from open water through floes to a solid sheet, and half is ice at the edge', () => {
    const { ocean } = testInputs();
    const floes = floesOf(ocean, 512);
    const out = createSeaIce();
    const cover = (cold: number) => {
      let sum = 0;
      const points = LEVEL_POINTS.slice(0, 2000);
      for (const p of points) {
        const latitude = Math.asin(p.z);
        floes(cellOf(latitude, Math.atan2(p.y, p.x)), p.x, p.y, p.z, cold, out);
        sum += out.cover;
      }
      return sum / points.length;
    };
    const covers = [-1.2, -0.5, 0, 0.5, 1.5].map(cover);
    expect(covers[0]).toBe(0);
    for (let k = 1; k < covers.length; k++) expect(covers[k]!).toBeGreaterThan(covers[k - 1]!);
    expect(Math.abs(covers[2]! - 0.5)).toBeLessThan(0.1);
    expect(covers[4]).toBeGreaterThan(0.97);
  });

  it('on a locked world covers the far side’s share, at any seed, with nothing in rows', () => {
    const { ocean } = testInputs();
    const share = (1 + nightIceFrom(ocean)!) / 2;
    let sum = 0;
    for (const seed of [1, 2, 3, 4]) {
      const layers = layersOf(withWorld(ocean, { seed }));
      const ice = shareOf(layers, (at) => layers.unit[at] === UNIT['sea-ice']);
      expect(Math.abs(ice - share), `${seed}`).toBeLessThan(0.07);
      sum += ice / 4;
      // Far inside, it is one sheet: no holes in it to make a pattern.
      const far = directionOf(0, 1 + Math.PI);
      for (let at = 0; at < layers.unit.length; at++) {
        const p = directionOf(
          rowLatitude(Math.floor(at / WIDTH), WIDTH / 2),
          columnLongitude(at % WIDTH, WIDTH),
        );
        if (p.x * far.x + p.y * far.y > 0.9) expect(layers.unit[at]).toBe(UNIT['sea-ice']);
      }
    }
    expect(Math.abs(sum - share)).toBeLessThan(0.035);
  });

  it('snow lies on high ground first', () => {
    const { earth } = testInputs();
    const { unit, elevation } = layersOf(earth);
    const at = [...unit.keys()].filter((k) => {
      const latitude = Math.abs(rowLatitude(Math.floor(k / WIDTH), WIDTH / 2));
      return latitude > 0.95 && latitude < 1.25 && elevation[k]! > 0;
    });
    const snow = at.filter((k) => unit[k] === UNIT['water-ice']);
    const bare = at.filter((k) => ![UNIT['water-ice'], UNIT['sea-ice']].includes(unit[k]!));
    expect(snow.length).toBeGreaterThan(30);
    expect(bare.length).toBeGreaterThan(30);
    expect(mean(elevation, snow)).toBeGreaterThan(mean(elevation, bare));
  });
});

describe('open water, in a map’s alpha (sprint 16d, step 8)', () => {
  const { earth, ocean, moon, callisto, jupiter } = testInputs();
  const OPEN = [UNIT.water, UNIT.plankton];
  /** The share of a pixel that is open water, by the layers. */
  const waterAt = ({ unit, other, share }: SurfaceLayers, at: number): number => {
    const part = share[at]! / 255;
    return (OPEN.includes(unit[at]!) ? 1 - part : 0) + (OPEN.includes(other[at]!) ? part : 0);
  };

  it('is as the layers say: none on land, ice or snow, and part of a pixel on a shore', () => {
    for (const input of [earth, ocean]) {
      const spec = { width: 256, height: 128 };
      const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height);
      const map = paint(layers, makeupOf(input), 'visible');
      const seen = { sea: 0, dry: 0, shore: 0 };
      for (let at = 0; at < layers.unit.length; at++) {
        const water = waterAt(layers, at);
        expect(Math.abs(255 - map[4 * at + 3]! - 255 * water)).toBeLessThanOrEqual(0.5001);
        seen[water === 0 ? 'dry' : water === 1 ? 'sea' : 'shore']++;
      }
      expect(seen.sea).toBeGreaterThan(1000);
      expect(seen.shore).toBeGreaterThan(100);
      expect(seen.dry).toBeGreaterThan(input === earth ? 1000 : 0);
    }
  });

  it('halved as mipmaps are, still says how much of each pixel is water, and dry ground stays dry', () => {
    const spec = { width: 512, height: 256 };
    const layers = surfaceLayers(earth, surfaceFeatures(earth), spec, 0, spec.height);
    let [width, height] = [spec.width, spec.height];
    let alpha = Float64Array.from(
      paint(layers, makeupOf(earth), 'visible').filter((_, k) => k % 4 === 3),
      (a) => a,
    );
    let water = Float64Array.from({ length: width * height }, (_, at) => waterAt(layers, at));
    const halved = (from: Float64Array, round: boolean) =>
      Float64Array.from({ length: (width * height) / 4 }, (_, k) => {
        const at = 2 * Math.floor(k / (width / 2)) * width + 2 * (k % (width / 2));
        const mean = (from[at]! + from[at + 1]! + from[at + width]! + from[at + width + 1]!) / 4;
        return round ? Math.round(mean) : mean;
      });
    for (let level = 1; level <= 5; level++) {
      alpha = halved(alpha, true);
      water = halved(water, false);
      width /= 2;
      height /= 2;
      for (let at = 0; at < alpha.length; at++) {
        expect(Math.abs(1 - alpha[at]! / 255 - water[at]!)).toBeLessThan(0.01);
        if (water[at] === 0) expect(alpha[at]).toBe(255);
      }
    }
  });

  it('is none on a dry world or a giant', () => {
    for (const input of [moon, callisto, jupiter])
      expect(mapOf(input, 128).every((c, k) => k % 4 < 3 || c === 255)).toBe(true);
  });
});

describe('the colour of the sea (sprint 16d, step 8)', () => {
  const { warmEarth } = testInputs();
  /** Its light out from land, linear. */
  const seaOf = (change: Partial<WorldFacts>): [number, number, number] => {
    const input = withWorld(warmEarth, { water: { depth: 9, cover: 1 }, ...change });
    return meanColour(input, 64);
  };

  it('a hot one is as dark as a cool one', () => {
    const [cool, hot] = [290, 560].map((temperature) => seaOf({ temperature, life: 'none' }));
    cool!.forEach((c, k) => expect(hot![k]).toBeCloseTo(c, 3));
  });

  it('is green while life has only begun to make oxygen, and blue before and after', () => {
    for (const life of ['none', 'simple', 'complex', 'sentient'] as const) {
      const [r, g, b] = seaOf({ life });
      expect(b, life).toBeGreaterThan(1.3 * g);
      expect(g, life).toBeGreaterThan(r);
    }
    const [r, g, b] = seaOf({ life: 'oxygen-making' });
    expect(g).toBeGreaterThan(1.2 * b);
    expect(g).toBeGreaterThan(1.2 * r);
    // Dull, and dark still.
    expect(g).toBeLessThan(0.08);
  });

  it('plankton drifts only where there is life, and never over much of it', () => {
    const drift = (life: WorldFacts['life']) => {
      const layers = layersOf(withWorld(warmEarth, { life }), 128);
      return heldBy(layers, UNIT.plankton);
    };
    expect(drift('none')).toBe(0);
    const shares = (['simple', 'oxygen-making', 'complex'] as const).map(drift);
    expect(shares[0]).toBeGreaterThan(0);
    expect(shares[1]).toBeGreaterThan(shares[0]!);
    expect(shares[2]).toBeGreaterThan(shares[1]!);
    expect(shares[2]).toBeLessThan(0.15);
  });
});

describe('crater shapes', () => {
  it('on the Moon, a Tycho is 4 km deep or so; on ice, craters are shallower and wide ones sink', () => {
    expect(rockShape(10, 1.62).depth).toBeCloseTo(2, 1);
    expect(rockShape(85, 1.62).depth).toBeCloseTo(4, 0);
    expect(iceShape(85, 1.33).depth).toBeCloseTo(1.1, 5);
    expect(relaxationOf(60, 1.33, 4e9, 4e9)).toBe(0);
    expect(relaxationOf(600, 1.33, 4e9, 4e9)).toBe(1);
    // Iapetus holds up a basin of 580 km.
    expect(relaxationOf(580, 0.223, 4e9, 4e9)).toBe(0);
    expect(relaxationOf(200, 1.33, 1e8, 4e9)).toBeLessThan(relaxationOf(200, 1.33, 4e9, 4e9));
  });
});

describe('the lie of the land (S16d-22)', () => {
  it('has no cliffs where one thing ends and another begins: light would show them', () => {
    const { moon, volcanic, callisto, warmEarth, europa, ganymede, frozenSea } = testInputs();
    // A wet world's shores among them, and lines in ice.
    for (const input of [moon, volcanic, callisto, warmEarth, europa, ganymede, frozenSea]) {
      const features = surfaceFeatures(input);
      const height = (latitude: number, longitude: number) =>
        surfaceAt(input, features, latitude, longitude).elevation;
      let worst = 0;
      for (const latitude of [-1.1, -0.7, -0.3, 0.05, 0.4, 0.8, 1.2]) {
        const steps = 1500;
        let before = height(latitude, -Math.PI);
        for (let k = 1; k <= steps; k++) {
          let [from, to] = [k - 1, k].map((n) => (n / steps - 0.5) * 2 * Math.PI) as [
            number,
            number,
          ];
          const after = height(latitude, to);
          let [low, high] = [before, after];
          before = after;
          // Halve the step towards its steeper half: a slope runs out, a cliff doesn't.
          for (let n = 0; n < 16 && Math.abs(high - low) > 0.1; n++) {
            const middle = (from + to) / 2;
            const h = height(latitude, middle);
            if (Math.abs(h - low) > Math.abs(high - h)) [to, high] = [middle, h];
            else [from, low] = [middle, h];
          }
          worst = Math.max(worst, Math.abs(high - low));
        }
      }
      expect(worst, `${input.world.surface} ${input.world.seed}`).toBeLessThan(0.1);
    }
  });
});

describe('high sun (sprint 16d)', () => {
  /** One young or old crater, seen along a line out from its middle, in its radii. */
  const seen = (input: SurfaceInput, diameter: number, age: number) => {
    const field = craterField(input, [{ x: 1, y: 0, z: 0, diameter, age, flooded: false }]);
    const stamp = createStamp();
    return (r: number) => {
      const a = (r * diameter) / 2 / input.radius;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      stampCraters(field, cellOf(0, a), x, y, 0, Infinity, 0, stamp);
      return { height: stamp.height, bare: stamp.bare, fresh: stamp.fresh };
    };
  };

  it('an icy crater wide enough has a pit in its middle, and a wider one a dome in it', () => {
    const { callisto } = testInputs();
    const across = (diameter: number) => {
      const at = seen(callisto, diameter, 1e8);
      const line = Array.from({ length: 40 }, (_, k) => at(k / 80).height);
      return { middle: line[0]!, low: Math.min(...line), out: at(0.62).height };
    };
    const pitted = across(45);
    expect(pitted.middle).toBeLessThan(pitted.out - 0.15);
    const domed = across(140);
    expect(domed.middle).toBeGreaterThan(domed.low + 0.2);
  });

  it('rays of a wide young crater are long, and none stand round an old one', () => {
    const { moon } = testInputs();
    const lit = (age: number) => {
      const field = craterField(moon, [{ x: 1, y: 0, z: 0, diameter: 85, age, flooded: false }]);
      const stamp = createStamp();
      const a = (12 * 42.5) / moon.radius;
      return Math.max(
        ...Array.from({ length: 720 }, (_, k) => {
          const [y, z] = [Math.cos(k / 114.6), Math.sin(k / 114.6)].map((c) => c * Math.sin(a));
          const cell = cellOf(Math.asin(z!), Math.atan2(y!, Math.cos(a)));
          stampCraters(field, cell, Math.cos(a), y!, z!, Infinity, 0, stamp);
          return stamp.fresh;
        }),
      );
    };
    expect(lit(5e7)).toBeGreaterThan(0.1);
    expect(lit(3e9)).toBe(0);
  });

  it('the eye takes bare worn ground for nearly grey, as bright as it was, and leaves the map as measured', () => {
    const { moon, callisto, warmEarth, europa, molten } = testInputs();
    for (const input of [moon, callisto]) {
      const white = eyeWhite(makeupOf(input))!;
      expect(white[0]).toBeLessThan(1);
      expect(white[2]).toBeGreaterThan(1);
      const map = mapOf(input, 64);
      const sums = [0, 0, 0];
      for (let k = 0; k < map.length; k++) if (k % 4 < 3) sums[k % 4]! += linear(map[k]!);
      const [r, g, b] = sums;
      const [near, was] = [(r! * white[0]) / (g! * white[1]), r! / g!];
      expect(Math.abs(near - 1)).toBeLessThan(0.07);
      expect(near).toBeLessThan(was);
      expect((b! * white[2]) / (g! * white[1])).toBeGreaterThan(0.92);
      const light = (c: number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
      expect(light(sums.map((c, k) => c * white[k]!)) / light(sums)).toBeCloseTo(1, 1);
    }
    for (const input of [warmEarth, europa, molten]) expect(eyeWhite(makeupOf(input))).toBeNull();
  });

  it('bright cliffs stand on the side that trails, not on the one that leads', () => {
    const { dione } = testInputs();
    const bare = { ...dione, density: 1200 };
    const ground = { density: 1e-7, basins: 0, dated: [], flooded: 0 };
    const input = withWorld(bare, {
      traits: ['layered', 'dark-trailing'],
      cratering: { ...dione.world.cratering!, ...ground },
    });
    const layers = layersOf(input, 1024);
    const lead = directionOf(0, input.frame.leading!);
    const bright = { ahead: 0, behind: 0 };
    for (let at = 0; at < layers.unit.length; at++) {
      const p = directionOf(
        rowLatitude(Math.floor(at / 1024), 512),
        columnLongitude(at % 1024, 1024),
      );
      const ahead = p.x * lead.x + p.y * lead.y;
      if (Math.abs(ahead) < 0.4) continue;
      // Cleaner than the ground close by on both sides: a thin line, not a patch.
      const beside = Math.min(layers.mix[at - 3] ?? 0, layers.mix[at + 3] ?? 0);
      if (layers.mix[at]! < beside - 80) bright[ahead > 0 ? 'ahead' : 'behind']++;
    }
    expect(bright.behind).toBeGreaterThan(20);
    expect(bright.ahead).toBeLessThan(0.2 * bright.behind);
  });
});

describe('ejecta', () => {
  /** What one crater of this age leaves by direction, so many radii from its middle. */
  const round = (age: number, radii: number, x = 0.36) => {
    const { moon } = testInputs();
    const z = Math.sqrt(1 - x * x);
    const field = craterField(moon, [{ x, y: 0, z, diameter: 85, age, flooded: false }]);
    const away = (radii * 85) / 2 / moon.radius;
    const stamp = createStamp();
    return Array.from({ length: 360 }, (_, k) => {
      const [e, n] = [Math.sin(away) * Math.cos(k / 57.3), Math.sin(away) * Math.sin(k / 57.3)];
      const p = {
        x: x * Math.cos(away) - z * n,
        y: e,
        z: z * Math.cos(away) + x * n,
      };
      const cell = cellOf(Math.asin(p.z), Math.atan2(p.y, p.x));
      stampCraters(field, cell, p.x, p.y, p.z, Infinity, 0, stamp);
      return stamp.fresh;
    });
  };
  const most = (xs: number[]) => Math.max(...xs);

  it('only young craters have rays', () => {
    for (const radii of [2, 3.5, 5]) {
      expect(most(round(1e8, radii)), `${radii}`).toBeGreaterThan(0.25);
      expect(most(round(2e9, radii)), `${radii}`).toBe(0);
    }
    expect(most(round(1e8, 3))).toBeGreaterThan(1.5 * most(round(8e8, 3)));
  });

  it('a blanket all round, then rays of uneven length', () => {
    const lit = (xs: number[]) => xs.filter((f) => f > 0.05).length / xs.length;
    expect(lit(round(1e8, 1.15))).toBeGreaterThan(0.95);
    const shares = [2, 4, 7, 11].map((r) => lit(round(1e8, r)));
    for (let k = 1; k < shares.length; k++) expect(shares[k]).toBeLessThan(shares[k - 1]!);
    expect(shares[1]).toBeGreaterThan(0.05);
    expect(shares[1]).toBeLessThan(0.7);
    // Each crater its own.
    expect(round(1e8, 3)).not.toEqual(round(1e8, 3, 0.4));
  });
});

describe('the layer’s rules', () => {
  it('nothing here imports the generator (S16d-18)', () => {
    const files = readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' });
    for (const file of files.filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(join(import.meta.dirname, file), 'utf8');
      expect(text, file).not.toMatch(/from '[^']*generation\//);
    }
  });

  it('features can be listed for every kind of world', () => {
    for (const world of Object.values(testWorlds())) {
      expect(() => surfaceFeatures(testInput(world))).not.toThrow();
    }
    const { features } = surfaceFeatures(testInput(testWorlds().earth));
    expect(features.map((f) => f.id)).toEqual(['sea-1', 'ice-cap-1', 'ice-cap-2']);
  });
});
