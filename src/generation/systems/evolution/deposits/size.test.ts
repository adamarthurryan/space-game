import { describe, expect, it } from 'vitest';
import { DEPOSIT_BANDS } from '../../../../foundation/content/materials';
import { createRng, next } from '../../../../foundation/math/rng';
import {
  airTonnes,
  BULK_CRUST,
  bodyTonnes,
  concentratedOre,
  drawRarity,
  hiddenNumber,
  logUniform,
  RARITY_LIMITS,
  regionalTonnes,
  SETTING_SHAPE,
} from './size';

const EARTH_AREA = 5.1e8;
const earth = { fixed: { areaKm2: EARTH_AREA } } as Parameters<typeof regionalTonnes>[0];

describe('drawRarity (S16c-35)', () => {
  it('stays within a factor of two of its median, and of its limits, from one draw', () => {
    const rng = createRng('rarity');
    const xs = Array.from({ length: 4000 }, () => drawRarity(0.2, rng));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0.1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(0.4);
    const below = xs.filter((x) => x < 0.2).length / xs.length;
    expect(below).toBeGreaterThan(0.45);
    expect(below).toBeLessThan(0.55);
    expect(drawRarity(5, rng)).toBe(RARITY_LIMITS[1]);
    expect(drawRarity(0, rng)).toBe(RARITY_LIMITS[0]);
    const [a, b] = [createRng('one'), createRng('one')];
    drawRarity(0.2, a);
    next(b);
    expect(next(a)).toBe(next(b));
  });
});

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

describe('concentratedOre (step 14c of sprint 16c)', () => {
  const { rich, lean } = DEPOSIT_BANDS['uranium-ore'] as Required<
    (typeof DEPOSIT_BANDS)['uranium-ore']
  >;
  const at = (share: number, seed: string) => concentratedOre(rich, lean, share, createRng(seed));
  const seeds = Array.from({ length: 1000 }, (_, k) => `ore-${k}`);

  it('is always rich where the rock has the Sun’s share or more, kept under the band’s top', () => {
    for (const seed of seeds) {
      const drawn = hiddenNumber(rich, 1, createRng(seed));
      expect(at(1, seed)).toEqual({ grade: 'rich', concentration: drawn });
      const double = { grade: 'rich', concentration: Math.min(rich[1], 2 * drawn) };
      expect(at(2, seed)).toEqual(double);
    }
  });

  it('with half the element is rich only where half of what was drawn still is', () => {
    let poorer = 0;
    for (const seed of seeds) {
      const half = hiddenNumber(rich, 1, createRng(seed)) / 2;
      const ore = at(0.5, seed);
      expect(ore.grade).toBe(half >= rich[0] ? 'rich' : 'lean');
      // Between the bands (0.01 to 0.1% uranium): the lean band's top.
      expect(ore.concentration).toBe(half >= rich[0] ? half : lean[1]);
      if (ore.grade === 'lean') poorer++;
    }
    // The band is five times as wide as high, log-uniform: ln 2 / ln 5 of it.
    expect(poorer / seeds.length).toBeCloseTo(Math.log(2) / Math.log(5), 1);
    // Far down, the lean band's own numbers and floor; one draw.
    const copper = DEPOSIT_BANDS['sulfide-ore'];
    const poor = concentratedOre(copper.rich!, copper.lean!, 0.2, createRng('poor'));
    expect(poor.concentration).toBe(hiddenNumber(copper.rich!, 1, createRng('poor')) * 0.2);
    expect(at(1e-6, 'x').concentration).toBe(lean[0]);
    const [a, b] = [createRng('one'), createRng('one')];
    concentratedOre(rich, lean, 0.5, a);
    next(b);
    expect(next(a)).toBe(next(b));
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
