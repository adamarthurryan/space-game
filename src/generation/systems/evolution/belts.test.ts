import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { BELT_CLASSES } from '../../../model/system/body';
import { lateOrbitScale, lateTrack, RGB_END } from '../lateStar';
import { KG_PER_EARTH_MASS, smallMassOf } from '../physical';
import { emptyWorkingSystem } from '../generate';
import { beltName } from '../names';
import { stageRng } from '../seed';
import type { WorkingSmallBody, WorkingSystem } from '../types';
import {
  ASTEROID_SLOPE,
  BELT_DENSITY,
  beltKind,
  beltMix,
  beltPopulation,
  beltStep,
  drawBelt,
  KUIPER_BREAK_COUNT,
  KUIPER_MAX_SLOPE,
  KUIPER_SMALL_SLOPE,
  type BeltDraws,
  type NamedBody,
} from './belts';
import { DISK, SUN } from './testBodies';

const STONY = { stony: 1, carbonaceous: 0, metal: 0, icy: 0 };
const ICY = { stony: 0, carbonaceous: 0, metal: 0, icy: 1 };
const DRAWS: BeltDraws = { asteroidSlope: 2.2, kuiperSmallSlope: 2.1, kuiperBreakCount: 1e5 };

/** kg of a sphere, density in g/cm³. */
const sphere = (radius: number, density: number) =>
  (4 / 3) * Math.PI * radius ** 3 * density * 1e12;
const named = (radius: number, density = 2.7): NamedBody => ({
  radius,
  mass: sphere(radius, density),
  e: 0.1,
  i: 0.1,
});

describe('beltPopulation (S16b-17)', () => {
  it('counts whole bodies by the power law from the largest body', () => {
    const b = beltPopulation('asteroid', [named(200)], STONY, DRAWS)!;
    expect(b.largestRadius).toBe(200);
    expect(b.counts).toEqual({
      over1km: Math.floor(200 ** 2.2),
      over10km: Math.floor(20 ** 2.2),
      over100km: Math.floor(2 ** 2.2),
    });
  });

  it('has none above its largest body, and never fewer than the named ones', () => {
    const small = beltPopulation('asteroid', [named(100)], STONY, DRAWS)!;
    expect(small.counts.over100km).toBe(0);
    const crowd = Array.from({ length: 9 }, () => named(120));
    expect(beltPopulation('asteroid', crowd, STONY, DRAWS)!.counts.over100km).toBe(9);
    expect(beltPopulation('kuiper', crowd, ICY, DRAWS)!.counts.over100km).toBe(9);
    // Under 1 km there is nothing to count but the belt is still valid.
    const dust = beltPopulation('kuiper', [named(0.8)], ICY, DRAWS)!;
    expect(dust.counts).toEqual({ over1km: 0, over10km: 0, over100km: 0 });
    expect(dust.mass).toBeGreaterThan(sphere(0.8, 2.7));
  });

  it('counts every body once in the mass: the same as adding them up one by one', () => {
    for (const [kind, mix, largest] of [
      ['asteroid', STONY, 40],
      ['kuiper', ICY, 60],
    ] as const) {
      // The k-th body of the law, from its counts, down to 0.1 km.
      const slope = kind === 'asteroid' ? 2.2 : 2.1;
      const atBreak = kind === 'kuiper' ? (60 / 50) ** KUIPER_MAX_SLOPE : 1;
      const radiusOf = (k: number) =>
        kind === 'kuiper' && k < atBreak
          ? 60 * k ** (-1 / KUIPER_MAX_SLOPE)
          : (kind === 'kuiper' ? 50 : 40) * (atBreak / k) ** (1 / slope);
      const density = kind === 'asteroid' ? BELT_DENSITY.stony : BELT_DENSITY.icy;
      let sum = 0;
      for (let k = 1; radiusOf(k) > 0.1; k++) sum += sphere(radiusOf(k), density);
      const b = beltPopulation(kind, [named(largest, density)], mix, DRAWS)!;
      expect(b.mass / sum, kind).toBeCloseTo(1, 1);
      // Naming the second body too, as large as the law has it, changes next to nothing.
      const two = [named(largest, density), named(radiusOf(2), density)];
      expect(beltPopulation(kind, two, mix, DRAWS)!.mass / b.mass, kind).toBeCloseTo(1, 1);
    }
  });

  it('weighs more than its named bodies even when they are more than the law has', () => {
    const crowd = Array.from({ length: 30 }, () => named(200));
    const b = beltPopulation('asteroid', crowd, STONY, DRAWS)!;
    expect(b.mass).toBeGreaterThan(30 * sphere(200, 2.7));
  });

  it('gives none without named bodies, and the root mean square of their e and i', () => {
    expect(beltPopulation('asteroid', [], STONY, DRAWS)).toBeUndefined();
    const two = [
      { ...named(50), e: 0.03, i: 0 },
      { ...named(40), e: 0.04, i: 0.2 },
    ];
    const b = beltPopulation('asteroid', two, STONY, DRAWS)!;
    expect(b.eccentricity).toBeCloseTo(Math.sqrt(0.0025 / 2), 12);
    expect(b.inclination).toBeCloseTo(0.2 / Math.SQRT2, 12);
  });

  it('makes the main belt from Ceres: its mass within a third, its counts within a factor of 2.5', () => {
    const mix = { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 };
    const ceres = { radius: 469.7, mass: 9.38e20, e: 0.08, i: 0.18 };
    const b = beltPopulation('asteroid', [ceres], mix, { ...DRAWS, asteroidSlope: 2.15 })!;
    expect(b.mass / 2.394e21).toBeGreaterThan(2 / 3);
    expect(b.mass / 2.394e21).toBeLessThan(4 / 3);
    const real = { over1km: 600_000, over10km: 1_884, over100km: 22 };
    for (const key of ['over1km', 'over10km', 'over100km'] as const) {
      expect(Math.abs(Math.log(b.counts[key] / real[key])), key).toBeLessThan(Math.log(2.5));
    }
  });

  it('makes the Kuiper belt from Pluto: its counts within a factor of 1.5, its mass within the estimates', () => {
    const pluto = { radius: 1188.3, mass: 1.303e22, e: 0.25, i: 0.3 };
    const b = beltPopulation('kuiper', [pluto], ICY, DRAWS)!;
    const real = { over1km: 3.7e8, over10km: 2.9e6, over100km: 1e4 };
    for (const key of ['over1km', 'over10km', 'over100km'] as const) {
      expect(Math.abs(Math.log(b.counts[key] / real[key])), key).toBeLessThan(Math.log(1.5));
    }
    // Estimates from counts run from 0.01 to 0.2 M⊕; the dynamical mass is 0.02.
    expect(b.mass / KG_PER_EARTH_MASS).toBeGreaterThan(0.01);
    expect(b.mass / KG_PER_EARTH_MASS).toBeLessThan(0.2);
  });

  it('caps a Kuiper belt’s steep slope, so a small largest body means a sparse belt', () => {
    const b = beltPopulation('kuiper', [named(60, 1)], ICY, DRAWS)!;
    expect(b.counts.over10km).toBe(Math.floor((60 / 50) ** KUIPER_MAX_SLOPE * 5 ** 2.1));
  });
});

describe('drawBelt', () => {
  it('draws within the ranges', () => {
    const rng = createRng('belt');
    for (let k = 0; k < 1000; k++) {
      const d = drawBelt(rng);
      for (const [x, [lo, hi]] of [
        [d.asteroidSlope, ASTEROID_SLOPE],
        [d.kuiperSmallSlope, KUIPER_SMALL_SLOPE],
        [d.kuiperBreakCount, KUIPER_BREAK_COUNT],
      ] as const) {
        expect(x).toBeGreaterThanOrEqual(lo);
        expect(x).toBeLessThanOrEqual(hi);
      }
    }
  });
});

describe('beltMix (S16b-18)', () => {
  const iceLines = { water: 2, carbonDioxide: 9 };
  const sum = (mix: Record<string, number>) => Object.values(mix).reduce((p, q) => p + q, 0);

  it('splits an asteroid belt at the water and carbon dioxide lines, metal aside', () => {
    const across = beltMix({ kind: 'asteroid', inner: 1, outer: 3, iceLines });
    expect(across.metal).toBeCloseTo(0.05, 12);
    expect(across.stony).toBeCloseTo(0.475, 12);
    expect(across.carbonaceous).toBeCloseTo(0.475, 12);
    expect(across.icy).toBe(0);
    const far = beltMix({ kind: 'asteroid', inner: 8, outer: 10, iceLines });
    expect(far.icy).toBeCloseTo(0.475, 12);
    for (const mix of [across, far]) expect(sum(mix)).toBeCloseTo(1, 12);
  });

  it('makes a Kuiper belt icy but for its metal, and half of a grand tack’s belt stony', () => {
    const kuiper = beltMix({ kind: 'kuiper', inner: 5, outer: 8, iceLines });
    expect(kuiper).toMatchObject({ stony: 0, carbonaceous: 0 });
    expect(kuiper.icy).toBeCloseTo(0.95, 12);
    const tack = beltMix({ kind: 'asteroid', inner: 3, outer: 4, iceLines, implanted: true });
    expect(tack.stony).toBeCloseTo(0.475, 12);
    expect(tack.carbonaceous).toBeCloseTo(0.475, 12);
    expect(sum(tack)).toBeCloseTo(1, 12);
  });

  it('counts icy bodies a red giant dried out as carbonaceous', () => {
    const mix = beltMix({ kind: 'kuiper', inner: 20, outer: 40, iceLines, dryInside: 30 });
    expect(mix.icy).toBeCloseTo(0.475, 12);
    expect(mix.carbonaceous).toBeCloseTo(0.475, 12);
    const all = beltMix({ kind: 'kuiper', inner: 20, outer: 40, iceLines, dryInside: 90 });
    expect(all.icy).toBe(0);
    for (const cls of BELT_CLASSES) expect(all[cls]).toBeGreaterThanOrEqual(0);
  });
});

describe('what a belt is and is called (step 16b of sprint 16c)', () => {
  it('is a Kuiper belt beyond the planets and the water line, else an asteroid belt', () => {
    const at = (group: 'inner-belt' | 'outer-belt', inner: number, outer: number) =>
      beltKind({ group, inner, outer }, 2.7);
    expect(at('outer-belt', 35, 50)).toBe('kuiper');
    expect(at('outer-belt', 0.5, 1)).toBe('asteroid');
    expect(at('inner-belt', 3, 5)).toBe('asteroid');
    expect(beltName('Goka', false)).toBe('Goka Belt');
    expect(beltName('Goka', true)).toBe('Goka Outer Belt');
  });
});

describe('beltStep (S16b-16)', () => {
  const rock = (id: string, radius: number): WorkingSmallBody => ({
    id,
    group: 'outer-belt',
    mass: smallMassOf({ iron: 0.1, rock: 0.4, water: 0.4, ices: 0.1, gas: 0 }, radius),
    a: 40,
    e: 0.1,
    i: 0.1,
    formedAt: 40,
    formedTime: 1e6,
  });
  const system = (late: boolean): WorkingSystem => ({
    ...emptyWorkingSystem('belts'),
    star: late ? { ...SUN, late: lateTrack(SUN, RGB_END) } : SUN,
    disk: DISK,
    belts: [
      { group: 'inner-belt', inner: 2, outer: 3 },
      { group: 'outer-belt', inner: 35, outer: 50 },
    ],
    smallBodies: [rock('gen-a1', 300), rock('gen-a2', 80)],
  });

  it('fills the belts with named bodies, and changes nothing else', () => {
    const before = system(false);
    const after = beltStep(before, stageRng('belts', 'evolution'));
    expect(after.belts[0]).toEqual(before.belts[0]);
    expect(after.belts[1]!.population).toMatchObject({ kind: 'kuiper' });
    expect(after.belts[1]!.population!.largestRadius).toBeCloseTo(300, 6);
    expect({ ...after, belts: [] }).toEqual({ ...before, belts: [] });
    expect(beltStep(before, stageRng('belts', 'evolution'))).toEqual(after);
  });

  it('dries out the belt of a star at the giant branch’s tip', () => {
    const tip = system(true);
    expect(lateOrbitScale(tip.star!)).toBeGreaterThan(1);
    const mix = beltStep(tip, stageRng('belts', 'evolution')).belts[1]!.population!.composition;
    expect(mix.icy).toBe(0);
    expect(mix.carbonaceous).toBeCloseTo(0.95, 9);
  });
});
