import { describe, expect, it } from 'vitest';
import { luminosityOf, starFor, STAR_MASS_RANGE } from './cloud';
import {
  L_TIP,
  lateOrbitScale,
  lateTrack,
  MASS_LOSS_TIP,
  RGB_END,
  SUBGIANT_END,
  TIDAL_REACH_JUPITER,
  TIDAL_REACH_SMALL,
  tidalReach,
  todayStar,
  withLateLife,
} from './lateStar';
import type { StarType } from '../../model/system/record';

const SUN = starFor('G', 1, 4.6e9, 1, 1);

describe('the late track (S16b-12)', () => {
  it('takes the Sun to about 168 R☉ and 2 350 L☉ at the tip, losing 0.25 M☉', () => {
    const tip = lateTrack(SUN, RGB_END);
    expect(tip.phase).toBe('red-giant');
    expect(tip.luminosity).toBeCloseTo(L_TIP, 6);
    expect(tip.radius).toBeGreaterThan(160);
    expect(tip.radius).toBeLessThan(175);
    expect(SUN.mass - tip.mass).toBeCloseTo(MASS_LOSS_TIP, 9);
    expect(tip.turnoff).toBe(SUN.lifetime);
    // At turnoff it is the main-sequence star.
    const start = lateTrack(SUN, 0);
    expect(start.phase).toBe('subgiant');
    expect(start.luminosity).toBeCloseTo(SUN.luminosity, 12);
    expect(start.radius).toBeCloseTo(SUN.radius, 9);
    expect(start.temperature).toBeCloseTo(SUN.temperature, 9);
    expect(start.mass).toBe(SUN.mass);
  });

  it('is continuous in L, R and T, and R and the lost mass never fall', () => {
    for (const mass of [0.98, 1.03, 1.1, 1.19]) {
      const star = starFor(mass < 1.06 ? 'G' : 'F', mass, 1e9, 1, 1);
      const n = 6000;
      let last = lateTrack(star, 0);
      for (let k = 1; k <= n; k++) {
        const now = lateTrack(star, (RGB_END * k) / n);
        // No jump bigger than a step's share of the whole climb (the branch is steepest at its tip).
        expect(Math.abs(Math.log(now.luminosity / last.luminosity))).toBeLessThan(0.01);
        expect(Math.abs(Math.log(now.radius / last.radius))).toBeLessThan(0.01);
        expect(Math.abs(now.temperature - last.temperature)).toBeLessThan(5);
        expect(now.radius).toBeGreaterThanOrEqual(last.radius);
        expect(now.mass).toBeLessThanOrEqual(last.mass);
        last = now;
      }
      // Across the subgiant's end.
      const before = lateTrack(star, SUBGIANT_END * (1 - 1e-9));
      const after = lateTrack(star, SUBGIANT_END * (1 + 1e-9));
      expect(after.luminosity / before.luminosity).toBeCloseTo(1, 6);
      expect(after.temperature - before.temperature).toBeCloseTo(0, 4);
    }
  });
});

describe('the late life from the age (S16c-33)', () => {
  it('evolves a G or F star past its lifetime, with τ = age / lifetime − 1, and nothing else', () => {
    const types: StarType[] = ['M', 'K', 'G', 'F'];
    for (const type of types) {
      const [lo, hi] = STAR_MASS_RANGE[type];
      for (let k = 0; k <= 20; k++) {
        const mass = lo + ((hi - lo) * k) / 21;
        const main = starFor(type, mass, 1e9, 1, 1);
        for (const share of [0.5, 0.999, 1.001, 1.05, 1 + RGB_END]) {
          const star = { ...main, age: main.lifetime * share };
          const out = withLateLife(star);
          if (share <= 1 || type === 'M' || type === 'K') {
            expect(out).toBe(star);
            continue;
          }
          expect(out.late).toEqual(lateTrack(star, share - 1));
          // Stages 2 to 5 see the main-sequence star (S16b-11).
          expect({ ...out, late: undefined }).toEqual({ ...star, late: undefined });
        }
      }
    }
    expect(withLateLife({ ...SUN, age: 1.03e10 }).late?.phase).toBe('subgiant');
    expect(withLateLife({ ...SUN, age: 1.1e10 }).late?.phase).toBe('red-giant');
    expect(luminosityOf(1)).toBe(1);
  });
});

describe('today’s star and the reach (S16b-11, S16b-13)', () => {
  it('todayStar is the star itself on the main sequence, its late values after', () => {
    expect(todayStar(SUN)).toBe(SUN);
    expect(lateOrbitScale(SUN)).toBe(1);
    const late = lateTrack(SUN, 0.1);
    const giant = { ...SUN, age: SUN.lifetime * 1.1, late };
    const today = todayStar(giant);
    expect([today.mass, today.luminosity, today.radius, today.temperature]).toEqual([
      late.mass,
      late.luminosity,
      late.radius,
      late.temperature,
    ]);
    expect(today.age).toBe(giant.age);
    expect(lateOrbitScale(giant)).toBeCloseTo(SUN.mass / late.mass, 12);
  });

  it('reaches from 3 radii for small planets to 4 for a Jupiter mass and above', () => {
    expect(tidalReach(1e-6)).toBe(TIDAL_REACH_SMALL);
    expect(tidalReach(1)).toBe(TIDAL_REACH_SMALL);
    expect(tidalReach(17.8)).toBeGreaterThan(TIDAL_REACH_SMALL);
    expect(tidalReach(17.8)).toBeLessThan(TIDAL_REACH_JUPITER);
    expect(tidalReach(317.8)).toBe(TIDAL_REACH_JUPITER);
    expect(tidalReach(3000)).toBe(TIDAL_REACH_JUPITER);
  });
});
