import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { DEG } from '../../foundation/math/units';
import { starFor } from './cloud';
import {
  applyKozai,
  COMPANION_A,
  COMPANION_CHANCE,
  COMPANION_ID,
  drawCompanion,
  holdInStableZone,
  kozaiMaxEccentricity,
  kozaiStep,
  kozaiTilt,
  kozaiTime,
  MAX_COMPANION_E,
  MAX_E_KOZAI,
  MIN_COMPANION_MASS,
  MIN_COMPANION_PERIAPSIS,
  STABLE_SHARE,
  stableLimit,
  stableReach,
  starTypeOf,
  type KozaiDraws,
} from './companion';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import { MIN_ORBIT_GAP_HILL, mutualHillRadius } from './spacing';
import type { CompanionFacts, Ingredient, StarType } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

/**
 * Holman and Wiegert (1999) table 3: the critical semi-major axis in binary separations, from
 * their 10⁴-period integrations, for μ = 0.1 and 0.5, e = 0 to 0.7.
 */
const HW99_TABLE_3: Record<number, readonly number[]> = {
  0.1: [0.45, 0.37, 0.34, 0.28, 0.23, 0.18, 0.13, 0.09],
  0.5: [0.26, 0.24, 0.2, 0.18, 0.15, 0.12, 0.09, 0.06],
};

describe('stableLimit (S16b-6)', () => {
  it('matches Holman and Wiegert’s table 3 within their quoted worst case, 11%', () => {
    for (const [mu, row] of Object.entries(HW99_TABLE_3)) {
      row.forEach((measured, k) => {
        const e = k / 10;
        const fit = stableLimit(1, e, Number(mu));
        expect(Math.abs(fit - measured) / measured, `μ ${mu} e ${e}`).toBeLessThan(0.11);
      });
    }
  });

  it('scales with the separation and shrinks with e and μ', () => {
    expect(stableLimit(300, 0.2, 0.3)).toBeCloseTo(300 * stableLimit(1, 0.2, 0.3), 12);
    expect(stableLimit(1, 0.4, 0.3)).toBeLessThan(stableLimit(1, 0.2, 0.3));
    expect(stableLimit(1, 0.2, 0.5)).toBeLessThan(stableLimit(1, 0.2, 0.3));
    expect(stableReach({})).toBe(Infinity);
  });
});

describe('drawCompanion (S16b-2)', () => {
  const STARS: Record<StarType, ReturnType<typeof starFor>> = {
    M: starFor('M', 0.15, 5e9, 1, 1),
    K: starFor('K', 0.75, 5e9, 1, 1),
    G: starFor('G', 1, 5e9, 1, 1),
    F: starFor('F', 1.15, 3e9, 1, 1),
  };

  it('draws a companion at its type’s chance, F > G > K > M, over 10⁵ draws', () => {
    const N = 100_000;
    const shares = {} as Record<StarType, number>;
    for (const type of ['F', 'G', 'K', 'M'] as const) {
      const rng = createRng(`companions-${type}`);
      let n = 0;
      for (let k = 0; k < N; k++) if (drawCompanion(rng, STARS[type])) n++;
      shares[type] = n / N;
      expect(shares[type], type).toBeCloseTo(COMPANION_CHANCE[type], 2);
    }
    expect(shares.F).toBeGreaterThan(shares.G);
    expect(shares.G).toBeGreaterThan(shares.K);
    expect(shares.K).toBeGreaterThan(shares.M);
  });

  it('keeps every number in its range, the companion lighter and on the main sequence', () => {
    for (const type of ['F', 'G', 'K', 'M'] as const) {
      const star = STARS[type];
      const rng = createRng(`ranges-${type}`);
      let seen = 0;
      for (let k = 0; k < 20_000; k++) {
        const c = drawCompanion(rng, star, 'Tavira');
        if (!c) continue;
        seen++;
        expect(c.id).toBe(COMPANION_ID);
        expect(c.name).toBe('Tavira B');
        expect(c.a).toBeGreaterThanOrEqual(COMPANION_A[0]);
        expect(c.a).toBeLessThanOrEqual(COMPANION_A[1]);
        expect(c.e).toBeGreaterThanOrEqual(0);
        expect(c.e).toBeLessThanOrEqual(MAX_COMPANION_E);
        expect(c.a * (1 - c.e)).toBeGreaterThanOrEqual(MIN_COMPANION_PERIAPSIS * (1 - 1e-12));
        expect(c.mass).toBeLessThanOrEqual(star.mass);
        expect(c.mass).toBeGreaterThanOrEqual(Math.min(star.mass, MIN_COMPANION_MASS));
        expect(c.mass / star.mass).toBeGreaterThanOrEqual(Math.min(1, 0.1) - 1e-12);
        expect(c.type).toBe(starTypeOf(c.mass));
        expect(c.luminosity).toBeLessThanOrEqual(star.luminosity * (1 + 1e-12));
        expect(c.i).toBeGreaterThanOrEqual(0);
        expect(c.i).toBeLessThanOrEqual(Math.PI);
        const mu = c.mass / (star.mass + c.mass);
        expect(c.stableLimit).toBe(stableLimit(c.a, c.e, mu));
        // Never under about 10 AU (S16b-2).
        expect(c.stableLimit).toBeGreaterThan(9);
      }
      expect(seen).toBeGreaterThan(1000);
    }
  });

  it('draws the same numbers with or without a companion, from its own stream', () => {
    // Two streams from one seed: whatever the outcome, the stream moves on by the same draws.
    const a = createRng('same');
    const b = createRng('same');
    drawCompanion(a, STARS.M);
    drawCompanion(b, STARS.F);
    expect(drawCompanion(a, STARS.G)).toEqual(drawCompanion(b, STARS.G));
  });

  it('spreads the tilt isotropically: cos i uniform', () => {
    const rng = createRng('tilts');
    const cos: number[] = [];
    while (cos.length < 20_000) {
      const c = drawCompanion(rng, STARS.F);
      if (c) cos.push(Math.cos(c.i));
    }
    const mean = cos.reduce((s, x) => s + x, 0) / cos.length;
    expect(Math.abs(mean)).toBeLessThan(0.02);
    expect(cos.filter((x) => Math.abs(x) < 0.5).length / cos.length).toBeCloseTo(0.5, 1);
  });
});

// ---- The Kozai effect -----------------------------------------------------------------------------

const sun = starFor('G', 1, 4.6e9, 1, 1);

const companionAt = (i: number, over: Partial<CompanionFacts> = {}): CompanionFacts => {
  const base = { a: 300, e: 0.2, mass: 0.5 };
  const c = { ...base, ...over };
  return {
    id: COMPANION_ID,
    name: 'Sol B',
    type: 'M',
    luminosity: 0.04,
    radius: 0.5,
    temperature: 3700,
    i,
    node: 0.3,
    periapsis: 1,
    meanAnomaly: 2,
    stableLimit: stableLimit(c.a, c.e, c.mass / (1 + c.mass)),
    ...c,
  };
};

const planet = (n: number, a: number, earths: number, e = 0.02, i = 0.01): WorkingBody => {
  const mass: Record<Ingredient, number> = {
    iron: earths * 0.3,
    rock: earths * 0.7,
    water: 0,
    ices: 0,
    gas: 0,
  };
  return { id: `gen-p${n}`, kind: 'rocky', mass, a, e, i, formedAt: a, formedTime: 1e5 };
};

const binary = (companion: CompanionFacts | undefined, bodies: WorkingBody[]): WorkingSystem => ({
  ...emptyWorkingSystem('k'),
  star: companion ? { ...sun, companion } : sun,
  disk: { mass: 0.01, lifetime: 3e6, innerEdge: 0.05, outerEdge: 40, iceLines: iceLinesFor(1) },
  bodies,
});

/** A planet decoupled from its neighbour: period ratio (30/2)^1.5 ≈ 58. */
const WIDE = () => [planet(1, 1, 1), planet(2, 2, 1), planet(3, 30, 15)];
const GO: KozaiDraws = { u: 0, phase: Math.PI / 2, lan: 0.3 };

describe('kozaiTime and kozaiMaxEccentricity (S16b-8)', () => {
  it('gives the formula by hand', () => {
    const c = { a: 300, e: 0.2, mass: 0.5 };
    const pb = Math.sqrt(300 ** 3 / 1.5);
    const pp = Math.sqrt(30 ** 3);
    const want = (2 / (3 * Math.PI)) * ((pb * pb) / pp) * (1.5 / 0.5) * (1 - 0.04) ** 1.5;
    expect(kozaiTime(30, 1, c)).toBeCloseTo(want, 6);
    expect(kozaiMaxEccentricity(39.2 * DEG)).toBeLessThan(0.01);
    expect(kozaiMaxEccentricity(90 * DEG)).toBeCloseTo(1, 12);
    expect(kozaiMaxEccentricity(60 * DEG)).toBeCloseTo(Math.sqrt(1 - 5 / 12), 12);
    expect(kozaiMaxEccentricity(20 * DEG)).toBe(0);
  });
});

describe('kozaiTilt (S16b-8)', () => {
  it('keeps √(1 − e²)·cos i_m and turns the pole back into the map’s frame', () => {
    for (const [iB, node, iP, lan, e] of [
      [60, 0.3, 1, 2, 0.6],
      [120, 4, 3, 0.1, 0.4],
      [80, 2, 0.5, 5, 0.85],
    ] as const) {
      const before = kozaiTilt({ i: iP * DEG, lan, e0: 0.02, e: 0.02 }, { i: iB * DEG, node });
      const after = kozaiTilt({ i: iP * DEG, lan, e0: 0.02, e }, { i: iB * DEG, node });
      expect(before.iMutual0).toBeCloseTo(before.iMutual, 12);
      expect(Math.sqrt(1 - e * e) * Math.cos(after.iMutual)).toBeCloseTo(
        Math.sqrt(1 - 0.02 ** 2) * Math.cos(before.iMutual0),
        12,
      );
      // Measuring the returned map-frame orbit against the binary again gives the new mutual tilt.
      const again = kozaiTilt({ i: after.i, lan: after.lan, e0: e, e }, { i: iB * DEG, node });
      expect(again.iMutual0).toBeCloseTo(after.iMutual, 10);
      // Unchanged e leaves the orbit where it was.
      expect(before.i).toBeCloseTo(iP * DEG, 10);
    }
  });
});

describe('kozaiStep (S16b-8)', () => {
  it('does nothing without a companion, and fixes only the outermost planet’s node otherwise', () => {
    const lone = binary(undefined, WIDE());
    expect(kozaiStep(lone, createRng('x'))).toBe(lone);
    const flat = applyKozai(binary(companionAt(10 * DEG), WIDE()), GO);
    expect(flat.bodies.map((b) => b.lan)).toEqual([undefined, undefined, GO.lan]);
    expect(flat.bodies.map((b) => b.e)).toEqual(WIDE().map((b) => b.e));
    expect(flat.kozai).toBeUndefined();
  });

  it('does nothing under 39.2° or over 140.8° of mutual inclination', () => {
    for (const i of [30, 38, 142, 170]) {
      const ws = applyKozai(binary(companionAt(i * DEG), WIDE()), GO);
      expect(ws.kozai, `${i}°`).toBeUndefined();
      expect(ws.bodies.at(-1)!.e).toBe(0.02);
    }
  });

  it('does nothing for an outer planet coupled to its neighbour', () => {
    // Period ratio (5/3)^1.5 ≈ 2.2 < 4.
    const ws = applyKozai(
      binary(companionAt(70 * DEG), [planet(1, 1, 1), planet(2, 3, 5), planet(3, 5, 5)]),
      GO,
    );
    expect(ws.kozai).toBeUndefined();
  });

  it('does nothing when the draw fails, or the Kozai time passes the star’s age', () => {
    expect(
      applyKozai(binary(companionAt(70 * DEG), WIDE()), { ...GO, u: 0.99 }).kozai,
    ).toBeUndefined();
    const young = { ...binary(companionAt(70 * DEG, { a: 1000, e: 0, mass: 0.1 }), WIDE()) };
    young.star = { ...young.star!, age: 1e6 };
    expect(applyKozai(young, GO).kozai).toBeUndefined();
  });

  it('stretches e within e_max, keeps √(1 − e²)·cos i_m, and logs it', () => {
    let stretched = 0;
    for (const iDeg of [50, 70, 110]) {
      for (const phase of [0.2, 0.4, 0.6]) {
        const c = companionAt(iDeg * DEG);
        const ws = applyKozai(binary(c, WIDE()), { ...GO, phase });
        const p = ws.bodies.at(-1)!;
        const iM0 = kozaiTilt({ i: 0.01, lan: GO.lan, e0: 0.02, e: 0.02 }, c).iMutual0;
        const eMax = Math.min(MAX_E_KOZAI, kozaiMaxEccentricity(iM0));
        if (ws.kozai === undefined) {
          // Only a phase that wouldn't raise e changes nothing.
          expect(eMax * Math.abs(Math.sin(phase))).toBeLessThanOrEqual(0.02);
          continue;
        }
        expect(ws.kozai).toBe('gen-p3');
        stretched++;
        expect(p.e).toBeGreaterThan(0.02);
        expect(p.e).toBeLessThanOrEqual(eMax);
        const iM = kozaiTilt({ i: p.i, lan: p.lan!, e0: p.e, e: p.e }, c).iMutual0;
        expect(Math.sqrt(1 - p.e ** 2) * Math.cos(iM)).toBeCloseTo(
          Math.sqrt(1 - 0.02 ** 2) * Math.cos(iM0),
          10,
        );
        const log = ws.history['gen-p3']!.at(-1)!;
        expect(log.event).toBe('kozai');
        expect(log.data).toMatchObject({ eFrom: 0.02, eTo: p.e, iFrom: 0.01, iTo: p.i });
      }
    }
    expect(stretched).toBeGreaterThanOrEqual(6);
  });

  it('ejects a planet whose stretched orbit would cross its neighbour’s', () => {
    // At 90° e_max is 1, capped at 0.9: periapsis 3 AU, inside the neighbour's 4 AU orbit.
    const bodies = [planet(1, 1, 1), planet(2, 4, 1), planet(3, 30, 15)];
    const ws = applyKozai(binary(companionAt(90 * DEG + 0.3), bodies), GO);
    expect(ws.bodies.map((b) => b.id)).toEqual(['gen-p1', 'gen-p2']);
    expect(ws.removed.map((b) => b.id)).toEqual(['gen-p3']);
    expect(ws.history['gen-p3']!.at(-1)!.event).toBe('kozai-ejected');
    expect(ws.kozai).toBeUndefined();
  });

  it('in a system of two, cuts e to what fits instead', () => {
    const bodies = [planet(1, 4, 1), planet(2, 30, 15)];
    const ws = applyKozai(binary(companionAt(90 * DEG + 0.3), bodies), GO, 2);
    expect(ws.bodies).toHaveLength(2);
    const [p, q] = ws.bodies as [WorkingBody, WorkingBody];
    const hill = mutualHillRadius(p.a, 1, q.a, 15, 1);
    expect(q.a * (1 - q.e) - p.a * (1 + p.e)).toBeGreaterThanOrEqual(
      MIN_ORBIT_GAP_HILL * hill * (1 - 1e-6),
    );
    expect(q.e).toBeGreaterThan(0.5);
    expect(ws.kozai).toBe('gen-p2');
  });
});

describe('holdInStableZone (S16b-33)', () => {
  const c = companionAt(0.2, { a: 200, e: 0.3 });
  const reach = STABLE_SHARE * c.stableLimit;

  it('changes nothing inside the zone, or without a companion', () => {
    const ws = binary(c, WIDE().slice(0, 2));
    expect(holdInStableZone(ws)).toBe(ws);
    const lone = binary(undefined, [planet(1, 1, 1), planet(2, 900, 1)]);
    expect(holdInStableZone(lone)).toBe(lone);
  });

  it('lowers e to fit, or throws out a planet that can’t, keeping two', () => {
    const bodies = [planet(1, 1, 1), planet(2, 3, 1), planet(3, reach * 0.95, 5, 0.2)];
    const held = holdInStableZone(binary(c, bodies));
    const p = held.bodies.at(-1)!;
    expect(p.a * (1 + p.e)).toBeLessThanOrEqual(reach);
    expect(p.e).toBeLessThan(0.2);
    expect(held.history['gen-p3']!.at(-1)!.event).toBe('held');

    const out = [planet(1, 1, 1), planet(2, 3, 1), planet(3, reach * 1.1, 5)];
    const thrown = holdInStableZone(binary(c, out));
    expect(thrown.bodies).toHaveLength(2);
    expect(thrown.history['gen-p3']!.at(-1)!.event).toBe('companion-ejected');

    const two = holdInStableZone(binary(c, out.slice(1)), 2);
    expect(two.bodies).toHaveLength(2);
    const q = two.bodies.at(-1)!;
    expect(q.a * (1 + q.e)).toBeLessThanOrEqual(reach);
  });
});
