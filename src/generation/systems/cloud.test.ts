import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import {
  cloudStage,
  lifetimeOf,
  luminosityOf,
  MIN_STAR_TEMPERATURE,
  radiusOf,
  STAR_MASS_RANGE,
  STAR_TYPE_MIX,
  starFor,
  starTypeFor,
} from './cloud';
import { emptyWorkingSystem } from './generate';
import { stageRng } from './seed';
import { STAR_ID, type StarType } from './types';

describe('the star from its mass (S13-11)', () => {
  it("the Sun's mass gives the Sun", () => {
    const sun = starFor('G', 1, 4.6e9, 1, 1);
    expect(sun.luminosity).toBe(1);
    expect(sun.radius).toBe(1);
    expect(sun.temperature).toBeCloseTo(5772, 6);
    expect(sun.lifetime).toBe(10e9);
  });

  it("matches the plan's worked values", () => {
    // [mass, luminosity, temperature, lifetime in years (Infinity: far over 10 billion)]
    const rows: [number, number, number, number][] = [
      [0.3, 0.012, 3070, Infinity],
      [0.6, 0.1, 3990, Infinity],
      [1.0, 1.0, 5770, 10e9],
      [1.06, 1.3, 6060, 8e9],
    ];
    for (const [m, l, t, life] of rows) {
      const s = starFor('G', m, 1e9, 1, 1);
      expect(s.luminosity / l, `L(${m})`).toBeCloseTo(1, 1);
      expect(Math.abs(s.temperature - t), `T(${m})`).toBeLessThan(15);
      if (life === Infinity) expect(s.lifetime).toBeGreaterThan(40e9);
      else expect(Math.abs(s.lifetime - life) / life, `life(${m})`).toBeLessThan(0.03);
    }
  });

  it('is continuous at the joins, and the temperature has a floor', () => {
    expect(luminosityOf(0.5 - 1e-12)).toBeCloseTo(luminosityOf(0.5), 10);
    expect(radiusOf(1 + 1e-12)).toBeCloseTo(radiusOf(1), 10);
    expect(starFor('M', 0.15, 1e9, 1, 1).temperature).toBe(MIN_STAR_TEMPERATURE);
    expect(lifetimeOf(1, 1)).toBe(10e9);
  });
});

describe('stage 1, the cloud', () => {
  it('draws types by the mix, and keeps masses, ages and the element mix in range', () => {
    const n = 2000;
    const counts: Record<StarType, number> = { M: 0, K: 0, G: 0, F: 0 };
    for (let k = 0; k < n; k++) {
      const ws = cloudStage(emptyWorkingSystem(`s${k}`), stageRng(`s${k}`, 'cloud'));
      const star = ws.star!;
      counts[star.type]++;
      const [lo, hi] = STAR_MASS_RANGE[star.type];
      expect(star.mass).toBeGreaterThanOrEqual(lo);
      expect(star.mass).toBeLessThan(hi);
      expect(star.age).toBeGreaterThanOrEqual(1e9);
      expect(star.age).toBeLessThanOrEqual(Math.min(10e9, 0.9 * star.lifetime));
      expect(star.metallicity).toBeGreaterThanOrEqual(10 ** -0.5);
      expect(star.metallicity).toBeLessThanOrEqual(10 ** 0.5);
      expect(star.earlyHeat).toBeGreaterThanOrEqual(0.3);
      expect(star.earlyHeat).toBeLessThanOrEqual(3);
    }
    for (const [type, share] of STAR_TYPE_MIX) {
      expect(Math.abs(counts[type] / n - share), type).toBeLessThan(0.05);
    }
  });

  it('maps uniform draws to types at the shares', () => {
    expect(starTypeFor(0)).toBe('M');
    expect(starTypeFor(0.299)).toBe('M');
    expect(starTypeFor(0.3)).toBe('K');
    expect(starTypeFor(0.65)).toBe('G');
    expect(starTypeFor(0.9)).toBe('F');
    expect(starTypeFor(0.999999)).toBe('F');
  });

  it('returns a new system and leaves its input unchanged (S13-4)', () => {
    const input = emptyWorkingSystem('x');
    const copy = structuredClone(input);
    const out = cloudStage(input, createRng('x'));
    expect(input).toEqual(copy);
    expect(out.history[STAR_ID]![0]).toMatchObject({ stage: 'cloud', event: 'collapsed' });
  });
});
