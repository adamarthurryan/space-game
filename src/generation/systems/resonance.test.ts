import { describe, expect, it } from 'vitest';
import { createRng, next } from '../../foundation/math/rng';
import { TWO_PI } from '../../foundation/math/units';
import { totalMass } from './physical';
import {
  CHAIN_DRIFT,
  chainLength,
  chainPhases,
  drawChain,
  FORCED_E,
  MAX_CHAIN,
  placeChain,
  resonantA,
  type ChainDraws,
  type ChainHost,
  type ChainMoon,
} from './resonance';
import { EARTH_MASSES_PER_SUN, spacingViolations } from './spacing';

const JUPITER = 317.8;
const HOST: ChainHost = { kind: 'gas-giant', mass: JUPITER, limit: 0.03, age: 4.6e9 };

/** A disk moon of `mass` M⊕ (all rock) at `a` AU. */
const moon = (a: number, mass: number, e = 0.005): ChainMoon => ({
  mass: { iron: 0, rock: mass, water: 0, ices: 0, gas: 0 },
  a,
  e,
  formedTime: 3e6,
});
/** Four Galilean-like moons, spaced about 1.6 apart. */
const MOONS = [moon(0.0028, 0.015), moon(0.0045, 0.008), moon(0.0072, 0.025), moon(0.0115, 0.018)];

/** Draws for a chain of `length` that holds, 2 : 1 throughout unless `threeTwo`. */
const draws = (length: number, more: Partial<ChainDraws> = {}): ChainDraws => ({
  formed: 0,
  length: (length - 2) / (MAX_CHAIN - 1) + 1e-9,
  threeTwo: [1, 1, 1],
  forcedE: [0.004, 0.009, 0.002, 0.005],
  broken: 1,
  breakAt: 0.5,
  drift: [0, 0.5, 1],
  ...more,
});

/** n, up to a constant: √((M_p + m) / a³). */
const meanMotion = (m: ChainMoon) => Math.sqrt((JUPITER + totalMass(m.mass)) / m.a ** 3);

describe('drawChain (S16c-6)', () => {
  it('always makes the same number of draws, the forced e log-uniform in its range', () => {
    const rng = createRng('chain');
    const d = drawChain(rng);
    expect(d.threeTwo).toHaveLength(MAX_CHAIN - 1);
    expect(d.forcedE).toHaveLength(MAX_CHAIN);
    expect(d.drift).toHaveLength(MAX_CHAIN - 1);
    for (const e of d.forcedE) {
      expect(e).toBeGreaterThanOrEqual(FORCED_E[0]);
      expect(e).toBeLessThan(FORCED_E[1]);
    }
    // Fourteen numbers, always.
    const counted = createRng('chain');
    for (let k = 0; k < 14; k++) next(counted);
    expect(rng).toEqual(counted);
  });

  it('gives a chain by kind, only with two disk moons, two to four long and no longer than them', () => {
    expect(chainLength('gas-giant', 4, draws(4))).toBe(4);
    expect(chainLength('gas-giant', 3, draws(4))).toBe(3);
    expect(chainLength('gas-giant', 1, draws(2))).toBe(0);
    expect(chainLength('gas-giant', 4, draws(2, { formed: 0.49 }))).toBe(2);
    expect(chainLength('gas-giant', 4, draws(2, { formed: 0.5 }))).toBe(0);
    expect(chainLength('ice-giant', 4, draws(2, { formed: 0.19 }))).toBe(2);
    expect(chainLength('ice-giant', 4, draws(2, { formed: 0.2 }))).toBe(0);
    expect(chainLength('rocky', 4, draws(2))).toBe(0);
  });
});

describe('placeChain (S16c-6, S16c-12)', () => {
  it('puts each pair’s mean motions in exactly the drawn ratio, with each moon’s own μ', () => {
    // Light moons, so that 3 : 2 keeps the spacing rule.
    const light = MOONS.map((m) => moon(m.a, totalMass(m.mass) / 10));
    const placed = placeChain(light, HOST, draws(3, { threeTwo: [1, 0, 1] }));
    expect(placed).toHaveLength(4);
    expect(placed[0]!.a).toBe(light[0]!.a);
    expect(placed.map((m) => m.chain?.ratio)).toEqual([[1, 1], [2, 1], [3, 2], undefined]);
    for (let k = 1; k < 3; k++) {
      const [p, q] = placed[k]!.chain!.ratio;
      const ratio = meanMotion(placed[k - 1]!) / meanMotion(placed[k]!);
      expect(Math.abs(ratio / (p / q) - 1)).toBeLessThan(1e-12);
    }
    // The forced e is the orbit's while the chain holds; the moon beyond keeps its own.
    expect(placed.map((m) => m.e)).toEqual([0.004, 0.009, 0.002, light[3]!.e]);
    expect(placed.map((m) => m.forcedE)).toEqual([0.004, 0.009, 0.002, undefined]);
    expect(resonantA(1, 0, 0, 1, [2, 1])).toBeCloseTo(2 ** (2 / 3), 12);
  });

  it('keeps the spacing rule, choosing 2 : 1 where 3 : 2 would break it', () => {
    // Heavy moons: 3 : 2 would be too close.
    const heavy = MOONS.map((m) => moon(m.a, 0.02));
    const placed = placeChain(heavy, HOST, draws(4, { threeTwo: [0, 0, 0] }));
    expect(placed.slice(1, 4).map((m) => m.chain!.ratio)).toEqual([
      [2, 1],
      [2, 1],
      [2, 1],
    ]);
    for (const list of [placed, placeChain(MOONS, HOST, draws(4, { threeTwo: [0, 0, 0] }))]) {
      const spaced = list.map((m) => ({ a: m.a, mass: totalMass(m.mass) }));
      expect(spacingViolations(spaced, JUPITER / EARTH_MASSES_PER_SUN)).toEqual([]);
    }
  });

  it('keeps the gaps of the moons beyond, and drops those that no longer fit the limit', () => {
    const placed = placeChain(MOONS, HOST, draws(2));
    const scale = placed[1]!.a / MOONS[1]!.a;
    expect(placed[2]!.a).toBeCloseTo(MOONS[2]!.a * scale, 15);
    expect(placed[3]!.a / placed[2]!.a).toBeCloseTo(MOONS[3]!.a / MOONS[2]!.a, 12);
    // Closer moons and a tight limit: the outer one no longer fits once the chain pushed it out.
    const close = [
      moon(0.0028, 0.015),
      moon(0.004, 0.008),
      moon(0.0058, 0.025),
      moon(0.0084, 0.018),
    ];
    const tight = { ...HOST, limit: 0.00845 };
    const pushed = placeChain(close, tight, draws(3));
    expect(pushed).toHaveLength(3);
    for (const m of pushed) expect(m.a * (1 + m.e)).toBeLessThanOrEqual(tight.limit);
    // A chain whose members would not fit is shortened, and none is left under two.
    const tiny = { ...HOST, limit: MOONS[0]!.a * 1.003 };
    expect(placeChain(MOONS, tiny, draws(4))).toEqual(MOONS);
  });

  it('gives a giant without a chain its moons exactly as they were', () => {
    for (const d of [draws(4, { formed: 0.9 }), draws(4)]) {
      const out = placeChain(MOONS.slice(0, d.formed > 0.5 ? 4 : 1), HOST, d);
      out.forEach((m, k) => expect(m).toBe(MOONS[k]));
    }
  });

  it('dates a break between the moons’ forming and today, and lets the outer members drift', () => {
    const placed = placeChain(MOONS, HOST, draws(3, { broken: 0, breakAt: 0.25 }));
    const brokenAt = 3e6 + 0.25 * (HOST.age - 3e6);
    for (const m of placed.slice(0, 3)) expect(m.chain!.brokenAt).toBe(brokenAt);
    // Drawn e, not forced; and off the exact ratio by the drawn drift.
    expect(placed[1]!.e).toBe(MOONS[1]!.e);
    const exact = resonantA(placed[0]!.a, 0.015, 0.008, JUPITER, [2, 1]);
    expect(placed[1]!.a / exact).toBeCloseTo(1 + CHAIN_DRIFT[0], 12);
    const exact2 = resonantA(placed[1]!.a, 0.008, 0.025, JUPITER, [2, 1]);
    expect(placed[2]!.a / exact2).toBeCloseTo(1 + (CHAIN_DRIFT[0] + CHAIN_DRIFT[1]) / 2, 12);
  });
});

describe('chainPhases (S16c-6)', () => {
  const wrapped = (x: number) => {
    const w = ((x % TWO_PI) + TWO_PI) % TWO_PI;
    return Math.min(w, TWO_PI - w);
  };

  it('puts each pair’s resonant angle at 0 and each three’s Laplace angle at 180°', () => {
    const rng = createRng('phases');
    const ratios: [number, number][] = [
      [1, 1],
      [2, 1],
      [3, 2],
      [2, 1],
    ];
    const drawn = ratios.map(() => ({
      lan: next(rng) * TWO_PI,
      argp: next(rng) * TWO_PI,
      meanAnomaly: next(rng) * TWO_PI,
    }));
    const out = chainPhases(drawn, ratios);
    const lambda = out.map((d) => d.lan + d.argp + d.meanAnomaly);
    const varpi = out.map((d) => d.lan + d.argp);
    for (let k = 1; k < out.length; k++) {
      const [p, q] = ratios[k]!;
      expect(wrapped(p * lambda[k]! - q * lambda[k - 1]! - varpi[k - 1]!)).toBeLessThan(1e-9);
    }
    for (let k = 2; k < out.length; k++) {
      const laplace = lambda[k - 2]! - 3 * lambda[k - 1]! + 2 * lambda[k]!;
      expect(wrapped(laplace - Math.PI)).toBeLessThan(1e-9);
    }
    // Nodes kept; the innermost's λ kept, and the last member's periapsis.
    out.forEach((d, k) => expect(d.lan).toBe(drawn[k]!.lan));
    expect(
      wrapped(lambda[0]! - (drawn[0]!.lan + drawn[0]!.argp + drawn[0]!.meanAnomaly)),
    ).toBeLessThan(1e-12);
    expect(out[3]!.argp).toBeCloseTo(drawn[3]!.argp, 12);
  });
});
