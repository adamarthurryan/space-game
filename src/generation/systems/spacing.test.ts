import { describe, expect, it } from 'vitest';
import {
  crowdedSeparation,
  lastingSeparation,
  hillSeparation,
  minOuterDistance,
  MIN_HILL_SEPARATION,
  mutualHillRadius,
  spacedEnough,
  spacingViolations,
  eccentricityDamping,
  MIN_ORBIT_GAP_HILL,
  orbitGap,
} from './spacing';

describe('the spacing rule (S13-16)', () => {
  it('the mutual Hill radius of two Earths at 1 AU round the Sun', () => {
    // ((1 + 1) / (3 × 332 946))^⅓ × 1 AU.
    expect(mutualHillRadius(1, 1, 1, 1, 1)).toBeCloseTo(0.012_605, 5);
    // It grows with the masses as the cube root, and with the mean distance.
    expect(mutualHillRadius(1, 4, 1, 4, 1) / mutualHillRadius(1, 1, 1, 1, 1)).toBeCloseTo(
      Math.cbrt(4),
      9,
    );
    expect(mutualHillRadius(2, 1, 4, 1, 1) / mutualHillRadius(1, 1, 2, 1, 1)).toBeCloseTo(2, 9);
    // A lighter star has wider Hill spheres.
    expect(mutualHillRadius(1, 1, 1, 1, 0.125)).toBeCloseTo(2 * mutualHillRadius(1, 1, 1, 1, 1), 9);
  });

  it('Earth and Venus are about 26 mutual Hill radii apart', () => {
    const sep = hillSeparation({ a: 0.723, mass: 0.815 }, { a: 1, mass: 1 }, 1);
    expect(sep).toBeGreaterThan(25);
    expect(sep).toBeLessThan(27);
    expect(spacedEnough({ a: 0.723, mass: 0.815 }, { a: 1, mass: 1 }, 1)).toBe(true);
  });

  it('the least outer distance sits exactly on the rule', () => {
    for (const [a, m1, m2, star] of [
      [1, 1, 1, 1],
      [0.05, 3, 0.5, 0.2],
      [5, 318, 95, 1],
    ] as const) {
      const inner = { a, mass: m1 };
      const outer = { a: minOuterDistance(inner, m2, star), mass: m2 };
      expect(hillSeparation(inner, outer, star)).toBeCloseTo(MIN_HILL_SEPARATION, 9);
    }
  });

  it('no distance will do for two very heavy planets round a light star', () => {
    expect(minOuterDistance({ a: 1, mass: 2000 }, 2000, 0.15)).toBe(Infinity);
  });

  it('lists the neighbouring pairs that are too close, whatever the order', () => {
    const bodies = [
      { a: 1.0, mass: 1 },
      { a: 0.4, mass: 0.1 },
      { a: 1.05, mass: 1 }, // too close to the one at 1.0
      { a: 5, mass: 300 },
    ];
    const v = spacingViolations(bodies, 1);
    expect(v.map(({ inner, outer }) => [inner, outer])).toEqual([[0, 2]]);
    expect(v[0]!.separation).toBeLessThan(MIN_HILL_SEPARATION);
    expect(spacingViolations([], 1)).toEqual([]);
  });
});

describe('the gap between whole orbits (step 7b of sprint 15)', () => {
  const inner = { a: 1, e: 0.1, mass: 1 };
  const outer = { a: 1.3, e: 0.1, mass: 1 };

  it('measures the outer periapsis beyond the inner apoapsis, in mutual Hill radii', () => {
    const h = mutualHillRadius(1, 1, 1.3, 1, 1);
    expect(orbitGap(inner, outer, 1)).toBeCloseTo((1.3 * 0.9 - 1.1) / h, 12);
    expect(orbitGap({ ...inner, e: 0 }, { ...outer, e: 0 }, 1)).toBeCloseTo(0.3 / h, 12);
  });

  it('damps both eccentricities by the one factor that leaves the least gap', () => {
    expect(eccentricityDamping({ ...inner, e: 0 }, { ...outer, e: 0 }, 1)).toBe(1);
    const f = eccentricityDamping(inner, outer, 1);
    expect(f).toBeGreaterThan(0);
    expect(f).toBeLessThan(1);
    const damped = orbitGap({ ...inner, e: 0.1 * f }, { ...outer, e: 0.1 * f }, 1);
    expect(damped).toBeCloseTo(MIN_ORBIT_GAP_HILL, 9);
    // Round orbits too close even so: nothing is left.
    expect(eccentricityDamping(inner, { ...outer, a: 1.01 }, 1)).toBe(0);
  });
});

describe('room for many planets together (step 16d of sprint 16c)', () => {
  it('grows slowly with the orbits to last, as Pu & Wu 2015 found', () => {
    // Their figure for a billion orbits, and one tenfold more.
    expect(lastingSeparation(1, 1, 1e9)).toBeCloseTo(9.17, 2);
    expect(lastingSeparation(1, 1, 1e10) - lastingSeparation(1, 1, 1e9)).toBeCloseTo(0.7, 9);
    // Farther out a year is fewer orbits.
    expect(lastingSeparation(10, 1, 1e9)).toBeLessThan(9);
  });

  it('is most for light planets on eccentric orbits, and the plain rule for giants', () => {
    const orbits = { e: 0.05, i: 0.035, years: 5e9 };
    const room = (mass: number, more = orbits) => crowdedSeparation({ a: 5, mass }, mass, 1, more);
    expect(room(2)).toBeGreaterThan(room(5));
    expect(room(5)).toBeGreaterThan(MIN_HILL_SEPARATION);
    expect(room(300)).toBe(MIN_HILL_SEPARATION);
    expect(room(5, { ...orbits, e: 0, i: 0 })).toBe(MIN_HILL_SEPARATION);
  });
});
