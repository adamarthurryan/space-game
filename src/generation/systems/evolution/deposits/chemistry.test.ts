import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../foundation/math/rng';
import { SOLAR_ELEMENTS } from '../../cloud';
import type { IceLines } from '../../../../model/system/record';
import {
  AMMONIA_SHARE,
  BODY_SCATTER,
  CARBON_DIOXIDE_SHARE,
  chemistryOf,
  drawScatter,
  ICE_MIXING,
  iceMix,
  METHANE_SHARE,
  MIN_WATER_ICE,
  NITROGEN_SHARE,
  rockMix,
} from './chemistry';

/** The Sun's disk, as in the evolution tests. */
const LINES: IceLines = { water: 2.7, ammonia: 10, carbonDioxide: 12, methane: 30 };

const total = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);

describe('ices by ice line (S16-5)', () => {
  it('inside the water line, all the ice is water', () => {
    const s = iceMix(LINES, 1, 1);
    expect(s).toEqual({ water: 1, carbonDioxide: 0, ammonia: 0, methane: 0, nitrogen: 0 });
  });

  it('just beyond the water line, the ammonia line mixes in at a tenth', () => {
    const s = iceMix(LINES, 5, 1);
    expect(s.ammonia).toBeCloseTo(AMMONIA_SHARE * ICE_MIXING, 12);
    expect(s.carbonDioxide).toBe(0);
    expect(s.methane).toBe(0);
    expect(s.nitrogen).toBeCloseTo(NITROGEN_SHARE * AMMONIA_SHARE * ICE_MIXING, 12);
  });

  it('between the ammonia and carbon dioxide lines: full ammonia, a tenth of carbon dioxide', () => {
    const s = iceMix(LINES, 11, 1);
    expect(s.ammonia).toBeCloseTo(AMMONIA_SHARE, 12);
    expect(s.carbonDioxide).toBeCloseTo(CARBON_DIOXIDE_SHARE * ICE_MIXING, 12);
    expect(s.methane).toBe(0);
  });

  it('between the carbon dioxide and methane lines: a tenth of methane', () => {
    const s = iceMix(LINES, 20, 1);
    expect(s.carbonDioxide).toBeCloseTo(CARBON_DIOXIDE_SHARE, 12);
    expect(s.methane).toBeCloseTo(METHANE_SHARE * ICE_MIXING, 12);
  });

  it('beyond the methane line, every ice', () => {
    const s = iceMix(LINES, 45, 1);
    expect(s.ammonia).toBeCloseTo(AMMONIA_SHARE, 12);
    expect(s.carbonDioxide).toBeCloseTo(CARBON_DIOXIDE_SHARE, 12);
    expect(s.methane).toBeCloseTo(METHANE_SHARE, 12);
    expect(s.nitrogen).toBeCloseTo(NITROGEN_SHARE * (AMMONIA_SHARE + METHANE_SHARE), 12);
    expect(s.water).toBeGreaterThan(0.5);
  });

  it('shares add up to 1 and are never negative', () => {
    for (const at of [0.1, 2.7, 3, 9.99, 10, 12, 29, 30, 100]) {
      for (const co of [0.4, 0.6, 1, 1.6, 2.5]) {
        const s = iceMix(LINES, at, co);
        expect(total(s), `${at} AU, C/O ${co}`).toBeCloseTo(1, 12);
        for (const v of Object.values(s)) expect(v).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('a high C/O moves ice from water to methane and carbon dioxide', () => {
    const solar = iceMix(LINES, 45, 1);
    const rich = iceMix(LINES, 45, 1.6);
    const poor = iceMix(LINES, 45, 0.6);
    expect(rich.methane).toBeGreaterThan(solar.methane);
    expect(rich.carbonDioxide).toBeGreaterThan(solar.carbonDioxide);
    expect(rich.water).toBeLessThan(solar.water);
    expect(poor.water).toBeGreaterThan(solar.water);
    expect(rich.ammonia).toBe(solar.ammonia);
  });

  it("water stays at least MIN_WATER_ICE of the ice, however high a body's C/O", () => {
    const extreme = iceMix(LINES, 45, 3);
    expect(extreme.water).toBeCloseTo(MIN_WATER_ICE, 12);
    const sum = Object.values(extreme).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 12);
  });
});

describe("a body's chemistry (S16-4)", () => {
  it('the same scatter gives the same chemistry; a zero scatter gives the system mix', () => {
    const mix = { phosphorus: 1.4, sulfur: 0.8, carbonToOxygen: 1.2, uranium: 2 };
    const a = chemistryOf(mix, LINES, 15, drawScatter(createRng('body')));
    const b = chemistryOf(mix, LINES, 15, drawScatter(createRng('body')));
    expect(a).toEqual(b);
    const zero = { phosphorus: 0, sulfur: 0, carbonToOxygen: 0, uranium: 0 };
    const flat = chemistryOf(mix, LINES, 15, zero);
    expect(flat.elements).toEqual(mix);
    expect(flat.ices).toEqual(iceMix(LINES, 15, 1.2));
  });

  it('is measured against rock: metals in step with the Sun’s give 1 (step 14c of 16c)', () => {
    expect(rockMix({ elements: SOLAR_ELEMENTS, metallicity: 1 })).toEqual(SOLAR_ELEMENTS);
    const twice = { phosphorus: 2, sulfur: 2, carbonToOxygen: 1.3, uranium: 1 };
    expect(rockMix({ elements: twice, metallicity: 2 })).toEqual({
      phosphorus: 1,
      sulfur: 1,
      carbonToOxygen: 1.3,
      uranium: 0.5,
    });
  });

  it("the body's own C/O sets its ices", () => {
    const scatter = { phosphorus: 0, sulfur: 0, carbonToOxygen: Math.log(1.5), uranium: 0 };
    const c = chemistryOf(SOLAR_ELEMENTS, LINES, 45, scatter);
    expect(c.elements.carbonToOxygen).toBeCloseTo(1.5, 12);
    expect(c.ices).toEqual(iceMix(LINES, 45, c.elements.carbonToOxygen));
  });

  it('scatters each element by its spread', () => {
    const n = 4000;
    const sums = { phosphorus: 0, sulfur: 0, carbonToOxygen: 0, uranium: 0 };
    for (let k = 0; k < n; k++) {
      const s = drawScatter(createRng(`b${k}`));
      for (const key of Object.keys(sums) as (keyof typeof sums)[]) sums[key] += s[key] ** 2;
    }
    for (const key of Object.keys(sums) as (keyof typeof sums)[]) {
      expect(Math.sqrt(sums[key] / n) / BODY_SCATTER[key], key).toBeCloseTo(1, 1);
    }
  });
});
