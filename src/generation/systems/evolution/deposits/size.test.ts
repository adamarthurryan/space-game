import { describe, expect, it } from 'vitest';
import { DEPOSIT_BANDS } from '../../../../foundation/content/materials';
import { createRng, next } from '../../../../foundation/math/rng';
import {
  airTonnes,
  BULK_CRUST,
  bodyTonnes,
  hiddenNumber,
  logUniform,
  regionalTonnes,
  SETTING_SHAPE,
} from './size';

const EARTH_AREA = 5.1e8;
const earth = { fixed: { areaKm2: EARTH_AREA } } as Parameters<typeof regionalTonnes>[0];

describe('hiddenNumber (S16-12)', () => {
  it('stays inside its band, log-uniformly, from one draw', () => {
    const band = DEPOSIT_BANDS['uranium-ore'].rich!;
    const rng = createRng('hidden');
    const xs = Array.from({ length: 4000 }, () => hiddenNumber(band, 1, rng));
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(band[0]);
      expect(x).toBeLessThanOrEqual(band[1]);
    }
    // Log-uniform: half below the geometric mean.
    const mid = Math.sqrt(band[0] * band[1]);
    const below = xs.filter((x) => x < mid).length / xs.length;
    expect(below).toBeGreaterThan(0.45);
    expect(below).toBeLessThan(0.55);
    // One draw: the stream is where one `next` leaves it.
    const a = createRng('one');
    const b = createRng('one');
    hiddenNumber(band, 1, a);
    next(b);
    expect(next(a)).toBe(next(b));
  });

  it('is scaled by an element ratio, then clamped to the band', () => {
    const band = [0.01, 0.05] as const;
    const at = (scale: number) => hiddenNumber(band, scale, createRng('same'));
    expect(at(1.5)).toBeCloseTo(Math.min(0.05, at(1) * 1.5), 15);
    expect(at(100)).toBe(0.05);
    expect(at(0.001)).toBe(0.01);
  });
});

describe('sizes (S16-13)', () => {
  it('a small body’s deposit is its mass times the share', () => {
    expect(bodyTonnes({ massKg: 2e18 }, 0.9)).toBeCloseTo(1.8e15, 0);
  });

  it('a regional deposit is the area times a share in its range, depth and density', () => {
    const { crust } = SETTING_SHAPE;
    const t = regionalTonnes(earth, crust, createRng('crust'));
    const unit = EARTH_AREA * crust.depthKm * 1e9 * crust.density;
    expect(t).toBeGreaterThanOrEqual(unit * crust.area[0]);
    expect(t).toBeLessThanOrEqual(unit * crust.area[1]);
    // Bulk crust: all of it, no draw.
    const rng = createRng('bulk');
    expect(regionalTonnes(earth, BULK_CRUST, rng)).toBeCloseTo(EARTH_AREA * 1e9 * 3, -6);
    expect(next(rng)).toBe(next(createRng('bulk')));
  });

  it('a crater’s deposit goes by the crater, not the body', () => {
    const { crater } = SETTING_SHAPE;
    const small = regionalTonnes(earth, crater, createRng('c'), 100);
    const large = regionalTonnes(earth, crater, createRng('c'), 200);
    expect(large / small).toBeCloseTo(4, 10);
    expect(small).toBeLessThan(Math.PI * 50 ** 2 * crater.depthKm * 1e9 * crater.density);
  });

  it('the air is its whole column', () => {
    // Earth: about 5.1e18 kg of air at 1 bar.
    const t = airTonnes({ areaKm2: EARTH_AREA, gravity: 9.81 }, 1, 1);
    expect(t).toBeGreaterThan(5e15);
    expect(t).toBeLessThan(5.4e15);
    expect(airTonnes({ areaKm2: EARTH_AREA, gravity: 9.81 }, 1, 0.78)).toBeCloseTo(t * 0.78, -6);
    expect(airTonnes({ areaKm2: 1, gravity: 0 }, 1, 1)).toBe(0);
  });

  it('logUniform draws nothing for a single value', () => {
    const rng = createRng('single');
    expect(logUniform([2, 2], rng)).toBe(2);
    expect(next(rng)).toBe(next(createRng('single')));
  });
});
