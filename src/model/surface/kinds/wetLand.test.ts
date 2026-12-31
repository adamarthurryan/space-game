import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import type { WorldFacts } from '../../system/body';
import { climateOf } from '../climate';
import { surfaceFeatures } from '../features';
import type { SurfaceInput } from '../input';
import { surfaceLayers, type SurfaceLayers } from '../layers';
import { rainOn } from '../rain';
import { testInputs } from '../testInputs';
import { UNIT } from '../units';
import { createCrustPlace, crustField, crustOf } from './crust';
import { LEVEL_POINTS } from './ground';
import { growTrees, scatter } from './rivers';

const withWorld = (input: SurfaceInput, change: Partial<WorldFacts>): SurfaceInput => ({
  ...input,
  world: { ...input.world, ...change },
});
const mapped = (input: SurfaceInput, width = 128): SurfaceLayers =>
  surfaceLayers(input, surfaceFeatures(input), { width, height: width / 2 }, 0, width / 2);
const POINTS = scatter(createRng(3), 1500);
const count = (l: SurfaceLayers, unit: number) => l.unit.reduce((n, u) => n + +(u === unit), 0);

it('a cell of the points lists every one within reach of any place in it, up to the poles', () => {
  const { x, y, z, spacing, cellAt, starts, items } = POINTS;
  const places = [
    ...LEVEL_POINTS.filter((_, k) => k % 16 === 0),
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];
  for (const p of places) {
    const cell = cellAt(p.x, p.y, p.z);
    const listed = new Set(items.subarray(starts[cell]!, starts[cell + 1]!));
    for (let k = 0; k < POINTS.count; k++) {
      if (Math.hypot(x[k]! - p.x, y[k]! - p.y, z[k]! - p.z) < 1.5 * spacing)
        expect(listed.has(k)).toBe(true);
    }
  }
});

describe('how a wet world’s crust has moved', () => {
  const { warmEarth } = testInputs();
  const craters = { level: 'light', density: 0, basins: 0, flooded: 0 } as const;
  const facts = (change: Partial<WorldFacts>, lavaCover = 0, basins = 0) =>
    withWorld(warmEarth, {
      volcanic: true,
      traits: [],
      ongoing: [],
      cratering: { ...craters, dated: [], lavaCover, basins },
      ...change,
    });

  it('is told by its saved facts', () => {
    expect(crustOf(facts({}))).toBe('moving');
    // Something else renews these, or nothing does.
    expect(crustOf(facts({ traits: ['tidally-heated'] }))).toBe('lid');
    expect(crustOf(facts({ ongoing: ['overturn'] }))).toBe('lid');
    expect(crustOf(facts({ volcanic: false }))).toBe('lid');
    expect(crustOf(facts({}, 0, 2))).toBe('lid');
    // Lava buries old ground little by little once plates have stopped.
    expect(crustOf(facts({}, 0.3))).toBe('stopped');
    expect(crustOf(facts({}, 0.3, 1))).toBe('lid');
    expect(crustOf(facts({ traits: ['overturned'] }, 0.3))).toBe('lid');
  });

  it('raises long belts only where plates move', () => {
    const rising = (input: SurfaceInput) => {
      let belts = 0;
      for (const seed of [1, 2, 3, 4]) {
        const crust = crustField(withWorld(input, { seed }), [], 5);
        const place = createCrustPlace();
        for (let k = 0; k < POINTS.count; k++) {
          crust.at(0, POINTS.x[k]!, POINTS.y[k]!, POINTS.z[k]!, place);
          if (place.lifting > 0.6) belts++;
        }
      }
      return belts / 4 / POINTS.count;
    };
    expect(rising(facts({}))).toBeGreaterThan(0.01);
    expect(rising(facts({}))).toBeLessThan(0.2);
    expect(rising(facts({}, 0.3))).toBe(0);
    expect(rising(facts({}, 0, 2))).toBe(0);
  });
});

describe('rivers', () => {
  it('lead from every point of the land to a shore or a sink, none twice', () => {
    const height = Float64Array.from(
      POINTS.x,
      (x, k) => 0.5 * x + 0.3 * Math.sin(9 * POINTS.y[k]!),
    );
    const sink = height.indexOf(height.reduce((a, b) => Math.max(a, b)));
    const { down, order } = growTrees(POINTS, height, [sink]);
    expect(new Set(order).size).toBe(height.filter((h) => h >= 0).length);
    const reached = new Set<number>([sink]);
    for (const k of order) {
      const j = down[k]!;
      if (k !== sink) expect(height[j]! < 0 || reached.has(j)).toBe(true);
      reached.add(k);
    }
    expect(down[sink]).toBe(-1);
  });
});

describe('rain', () => {
  it('falls most by the sea, less behind mountains, and under a star that never moves', () => {
    const { warmEarth, ocean } = testInputs();
    // Sea on one side, and all the rest a plain.
    const land = Float64Array.from(POINTS.x, (x) => (x > 0.3 ? -1 : 0.1));
    const mean = (rain: Float64Array, where: (k: number) => boolean) => {
      const some = [...rain].filter((_, k) => where(k) && land[k]! > 0);
      return some.reduce((a, b) => a + b, 0) / some.length;
    };
    const near = (k: number) => POINTS.x[k]! > 0.1;
    const far = (k: number) => POINTS.x[k]! < -0.8;
    const rain = rainOn(warmEarth, POINTS, land, climateOf(warmEarth));
    expect(mean(rain, near)).toBeGreaterThan(3 * mean(rain, far));

    // Even sea and islets: only the star's place tells.
    land.forEach((_, k) => (land[k] = k % 3 === 0 ? 0.1 : -0.1));
    const locked = rainOn(ocean, POINTS, land, climateOf(ocean));
    const facing = ocean.frame.facing!;
    const light = (k: number) => POINTS.x[k]! * Math.cos(facing) + POINTS.y[k]! * Math.sin(facing);
    expect(mean(locked, (k) => light(k) > 0.7)).toBeGreaterThan(
      4 * mean(locked, (k) => light(k) < -0.3),
    );
  });
});

describe('a wet world’s land', () => {
  it('is green only where there is life', () => {
    const { warmEarth } = testInputs();
    const greens = (['none', 'simple', 'oxygen-making', 'complex'] as const).map((life) =>
      count(mapped(withWorld(warmEarth, { life }), 64), UNIT.plants),
    );
    expect(greens.slice(0, 3)).toEqual([0, 0, 0]);
    expect(greens[3]).toBeGreaterThan(60);
  });

  it('has its shores in the same places at every size', () => {
    const { warmEarth } = testInputs();
    const [small, large] = [mapped(warmEarth), mapped(warmEarth, 512)];
    let other = 0;
    for (let at = 0; at < small.unit.length; at++) {
      const from = 4 * (Math.floor(at / 128) * 4 * 128 + (at % 128));
      let sea = 0;
      for (let k = 0; k < 16; k++)
        sea += +(large.unit[from + (k >> 2) * 512 + (k & 3)] === UNIT.water);
      if (sea > 8 !== (small.unit[at] === UNIT.water)) other++;
    }
    expect(other / small.unit.length).toBeLessThan(0.06);
  });

  it('keeps its sea’s share when nearly dry and nearly drowned', () => {
    const { warmEarth } = testInputs();
    for (const cover of [0.004, 0.99]) {
      const layers = mapped(withWorld(warmEarth, { water: { depth: 3.8 * cover, cover } }), 256);
      let [sea, all] = [0, 0];
      layers.unit.forEach((unit, at) => {
        const area = Math.sin(((Math.floor(at / 256) + 0.5) * Math.PI) / 128);
        all += area;
        if (unit === UNIT.water) sea += area;
      });
      expect(Math.abs(sea / all - cover), `${cover}`).toBeLessThan(0.0015);
    }
  });
});
