import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { WorldFacts } from '../system/body';
import { testWorlds } from '../system/testSystem';
import { iceShape, relaxationOf, rockShape } from './craters';
import { surfaceFeatures, type Feature } from './features';
import { surfaceKey, type SurfaceInput } from './input';
import { familyOf, FINEST_WIDTH, surfaceAt, surfaceLayers, type SurfaceLayers } from './layers';
import { paint } from './paint';
import { columnLongitude, directionOf, rowLatitude } from './sphere';
import { testInput, testInputs } from './testInputs';
import { UNIT } from './units';

const WIDTH = 256;
const spec = (width = WIDTH) => ({ width, height: width / 2 });
const layersOf = (input: SurfaceInput, width = WIDTH): SurfaceLayers =>
  surfaceLayers(input, surfaceFeatures(input), spec(width), 0, width / 2);
const mapOf = (input: SurfaceInput, width = WIDTH) =>
  paint(layersOf(input, width), input, 'visible');
const withWorld = (input: SurfaceInput, change: Partial<WorldFacts>): SurfaceInput => ({
  ...input,
  world: { ...input.world, ...change },
});

/** The mean difference of two maps' colours, 0 to 255. */
function difference(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let k = 0; k < a.length; k++) sum += Math.abs(a[k]! - b[k]!);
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
  it.each(['callisto', 'moon'] as const)(
    '%s: one input, one map; another seed, another',
    (name) => {
      const a = testInputs()[name];
      const map = mapOf(a);
      expect(mapOf(testInputs()[name])).toEqual(map);
      expect(difference(map, mapOf(withWorld(a, { seed: 99 })))).toBeGreaterThan(6);
    },
  );

  it.each(['callisto', 'moon'] as const)('%s: in chunks as in one pass', (name) => {
    const input = testInputs()[name];
    const whole = layersOf(input);
    const cuts = [0, 1, 17, 64, 127, 128];
    for (let k = 1; k < cuts.length; k++) {
      const [from, to] = [cuts[k - 1]!, cuts[k]!];
      const part = surfaceLayers(input, surfaceFeatures(input), spec(), from, to);
      for (const key of ['elevation', 'unit', 'wear', 'mix', 'temperature'] as const) {
        expect(part[key], key).toEqual(whole[key].slice(from * WIDTH, to * WIDTH));
      }
    }
  });

  it.each(['callisto', 'moon'] as const)('%s: a point is the finest map’s pixel', (name) => {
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

  it('a kind not built yet is an error, not some other map', () => {
    const { titan } = testInputs();
    expect(familyOf(titan.world)).toBeNull();
    expect(() => layersOf(titan)).toThrow(/icy worlds aren't built yet/);
  });

  it('its key goes by the facts, not by their order', () => {
    const { moon } = testInputs();
    const { world, ...rest } = moon;
    expect(surfaceKey({ world, ...rest })).toBe(surfaceKey(moon));
    expect(surfaceKey(withWorld(moon, { seed: 6 }))).not.toBe(surfaceKey(moon));
    expect(surfaceKey({ ...moon, tilt: 0.04 })).not.toBe(surfaceKey(moon));
  });
});

describe('the map has no edges', () => {
  it.each(['callisto', 'moon'] as const)('%s: none at ±180° or the poles', (name) => {
    const { elevation, width, height } = layersOf(testInputs()[name], 512);
    const step = (row: number, a: number, b: number) =>
      Math.abs(elevation[row * width + a]! - elevation[row * width + b]!);
    let seam = 0;
    let inside = 0;
    for (let row = 0; row < height; row++) {
      seam += step(row, width - 1, 0);
      for (const c of [60, 130, 200, 270, 340, 410]) inside += step(row, c, c + 1) / 6;
    }
    expect(seam).toBeLessThan(2 * inside);
    // Over a pole, from one meridian to the one opposite, as from a row to the next lower down.
    let over = 0;
    let down = 0;
    for (let c = 0; c < width; c++) {
      over += step(0, c, (c + width / 2) % width);
      down += Math.abs(elevation[100 * width + c]! - elevation[101 * width + c]!);
    }
    expect(over).toBeLessThan(2 * down);
  });

  it.each(['callisto', 'moon'] as const)(
    '%s: a small map is the large one made smaller',
    (name) => {
      const input = testInputs()[name];
      const small = mapOf(input, 128);
      const large = mapOf(input, 1024);
      const down = new Uint8ClampedArray(small.length);
      for (let k = 0; k < small.length; k++) {
        const row = Math.floor(k / 512);
        const column = Math.floor(k / 4) % 128;
        let sum = 0;
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            sum += large[4 * ((8 * row + y) * 1024 + 8 * column + x) + (k % 4)]!;
          }
        }
        down[k] = sum / 64;
      }
      const other = mapOf(withWorld(input, { seed: 99 }), 128);
      expect(difference(small, down)).toBeLessThan(10);
      expect(difference(small, down)).toBeLessThan(0.6 * difference(small, other));
    },
  );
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

describe('two of a kind differ', () => {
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
