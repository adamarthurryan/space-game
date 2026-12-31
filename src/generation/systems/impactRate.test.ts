import { describe, expect, it } from 'vitest';
import { createRng, next } from '../../foundation/math/rng';
import {
  ASTEROID_SHARE,
  BASIN_KM,
  bodyRate,
  bodyScale,
  CRATER_SLOPE,
  cratersBetween,
  CRUST_DELAY,
  DATED_BASINS,
  drawBasins,
  drawSpike,
  MAX_CRATER_RADII,
  poisson,
  resizedCrater,
  rainAt,
  SPIKE_CRATERS,
  SPIKE_DECAY,
  STEADY_RATE,
  widestCrater,
  type Target,
} from './impactRate';

const MOON: Target = { a: 1, escapeSpeed: 2.38, gravity: 0.1654, orbitSpeed: 1.02 };
const MOON_KM = 1737.4;
const SUN_RATE = { leftovers: 1, asteroids: 1, comets: 1 };
const NOW = 4.57e9;
/** The Moon settled about 50 Myr after the Sun's collapse. */
const MOON_CRUST = 5e7 + CRUST_DELAY;
const moon = bodyRate(SUN_RATE, MOON, 1, true);

const mean = (xs: readonly number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

describe('the rate (S16c-36)', () => {
  it('gives the Moon Neukum’s craters since 4.5, 3.8 and 1 Gyr ago, within 10%', () => {
    // N(≥ 1 km) per km² (Neukum, Ivanov & Hartmann 2001, eq. 5).
    const neukum = (t: number) => 5.44e-14 * Math.expm1(6.93 * t) + 8.38e-4 * t;
    for (const t of [4.5, 3.8, 1]) {
      expect(cratersBetween(moon, NOW - t * 1e9, NOW) / neukum(t)).toBeCloseTo(1, 1);
    }
  });

  it('is integrated exactly: any split adds up, with and without lava', () => {
    const spiked = { ...moon, spike: { time: 6e8, craters: 0.5 } };
    for (const loss of [0, 1e-9, 1 / 1.443e8, 1 / SPIKE_DECAY, 1e-7]) {
      const [from, mid, to] = [2e8, 9e8, 3e9];
      const whole = cratersBetween(spiked, from, to, loss);
      const kept = Math.exp(-loss * (to - mid));
      const split =
        cratersBetween(spiked, from, mid, loss) * kept + cratersBetween(spiked, mid, to, loss);
      expect(split / whole).toBeCloseTo(1, 9);
      // Against a fine sum.
      const n = 20000;
      const dt = (to - from) / n;
      let sum = 0;
      for (let k = 0; k < n; k++) {
        const t = from + (k + 0.5) * dt;
        sum += rainAt(spiked, t) * Math.exp(-loss * (to - t)) * dt;
      }
      expect(whole / (spiked.scale * sum)).toBeCloseTo(1, 2);
    }
    expect(cratersBetween(moon, 3e9, 3e9)).toBe(0);
    expect(cratersBetween(moon, 3e9, 2e9)).toBe(0);
  });

  it('the spike adds what was drawn, and nothing before it', () => {
    const spike = { time: 6e8, craters: 0.5 };
    const spiked = bodyRate({ ...SUN_RATE, spike }, MOON, 1, true);
    const extra = (to: number) => cratersBetween(spiked, 0, to) - cratersBetween(moon, 0, to);
    expect(extra(spike.time)).toBe(0);
    expect(extra(NOW) / moon.scale).toBeCloseTo(0.5, 9);
    expect(extra(spike.time + SPIKE_DECAY) / extra(NOW)).toBeCloseTo(1 - Math.exp(-1), 6);
  });

  it('draws spikes as strong as the comets give, by the system’s debris', () => {
    const drawn = Array.from({ length: 300 }, (_, k) => drawSpike(createRng(k), 1, false).craters);
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(SPIKE_CRATERS[0]);
    expect(Math.max(...drawn)).toBeLessThanOrEqual(SPIKE_CRATERS[1]);
    expect(drawSpike(createRng(1), 0.5, false).craters / drawn[1]!).toBeCloseTo(0.5, 9);
  });

  it('is steadier from asteroids inside the belt than from comets outside it', () => {
    const noBelt = { leftovers: 1, asteroids: 0, comets: 1 };
    const inner = bodyRate(noBelt, MOON, 1, true).steady / STEADY_RATE;
    expect(inner).toBeCloseTo(1 - ASTEROID_SHARE, 9);
    expect(bodyRate(noBelt, MOON, 1, false).steady / STEADY_RATE).toBe(1);
  });
});

describe('a body’s share', () => {
  it('is near the rates published for Mars and the giants’ moons, against the Moon’s', () => {
    expect(bodyScale(MOON, 1)).toBeCloseTo(1, 9);
    // Ganymede and Titan (Nesvorný et al. 2023, arXiv:2307.15670): 7.2 and 4.8 at steady rates.
    const ganymede = bodyScale({ a: 5.2, escapeSpeed: 2.74, gravity: 0.146, orbitSpeed: 10.9 }, 1);
    const titan = bodyScale({ a: 9.5, escapeSpeed: 2.64, gravity: 0.138, orbitSpeed: 5.57 }, 1);
    for (const x of [ganymede / 7.2, titan / 4.8]) {
      expect(x).toBeGreaterThan(1 / 2.5);
      expect(x).toBeLessThan(2.5);
    }
    expect(ganymede).toBeGreaterThan(titan);
  });

  it('grows inward round a giant', () => {
    const at = (orbitSpeed: number) =>
      bodyScale({ a: 5.2, escapeSpeed: 2.5, gravity: 0.14, orbitSpeed }, 1);
    expect(at(17.3)).toBeGreaterThan(at(8.2));
  });
});

describe('basins (S16c-38)', () => {
  const widest = widestCrater(MOON, MOON_KM, 1);
  const drawn = Array.from({ length: 400 }, (_, k) =>
    drawBasins(createRng(k), moon, MOON_KM, widest, MOON_CRUST, NOW),
  );

  it('a Moon gets its 40 to 50 from the published rate', () => {
    const counts = drawn.map((d) => d.count);
    expect(mean(counts)).toBeGreaterThan(40);
    expect(mean(counts)).toBeLessThan(52);
  });

  it('a count and its largest three, dated oldest first, within the limits', () => {
    expect(widest).toBeLessThanOrEqual(MAX_CRATER_RADII * MOON_KM);
    for (const { count, largest } of drawn) {
      expect(largest.length).toBe(Math.min(count, DATED_BASINS));
      const times = largest.map((i) => i.time);
      expect(times).toEqual([...times].sort((p, q) => p - q));
      for (const { time, craterKm } of largest) {
        expect(time).toBeGreaterThanOrEqual(MOON_CRUST);
        expect(time).toBeLessThanOrEqual(NOW);
        expect(craterKm).toBeGreaterThanOrEqual(BASIN_KM);
        expect(craterKm).toBeLessThanOrEqual(widest * (1 + 1e-9));
      }
    }
    // Mostly early, as the rate is: under a tenth in the last 3.5 billion years.
    const late = drawn.flatMap((d) => d.largest).filter((i) => i.time > NOW - 3.5e9);
    expect(late.length / (DATED_BASINS * drawn.length)).toBeLessThan(0.1);
  });

  it('the largest follows the size law', () => {
    // The largest of n is under D with chance (1 − N(≥ D)/n)ⁿ, so its median has N = ln 2.
    const sizes = drawn.map((d) => Math.max(...d.largest.map((i) => i.craterKm)));
    sizes.sort((p, q) => p - q);
    const median = BASIN_KM * (mean(drawn.map((d) => d.count)) / Math.LN2) ** (1 / CRATER_SLOPE);
    expect(sizes[200]! / median).toBeGreaterThan(0.85);
    expect(sizes[200]! / median).toBeLessThan(1.1);
  });

  it('read for a smaller body: the same draws from the law cut off lower (S16d-7)', () => {
    const [draw] = drawn;
    const lower = 0.4 * widest;
    const small = (km: number) => resizedCrater(km, widest, lower);
    for (const { craterKm } of draw!.largest)
      expect(resizedCrater(craterKm, widest, widest)).toBe(craterKm);
    // The ends go to the ends, the order holds, and a small crater hardly changes.
    expect(small(widest)).toBeCloseTo(lower, 6);
    expect(small(BASIN_KM)).toBeCloseTo(BASIN_KM, 6);
    expect(small(2 * BASIN_KM)).toBeLessThan(small(3 * BASIN_KM));
    expect(small(350) / 350).toBeGreaterThan(0.98);
    // The same share of the law is under each: what `drawBasins` would have drawn there.
    const least = BASIN_KM ** -CRATER_SLOPE;
    const under = (km: number, most: number) =>
      (least - km ** -CRATER_SLOPE) / (least - most ** -CRATER_SLOPE);
    expect(under(small(900), lower)).toBeCloseTo(under(900, widest), 12);
  });

  it('none on a body too small for one, or too young', () => {
    expect(drawBasins(createRng(1), moon, 150, 285, 0, NOW).count).toBe(0);
    expect(drawBasins(createRng(1), moon, MOON_KM, widest, NOW, NOW).count).toBe(0);
  });

  it('Poisson numbers have their mean and spread', () => {
    const rng = createRng('poisson');
    for (const m of [0.5, 8, 200]) {
      const xs = Array.from({ length: 4000 }, () => poisson(rng, m));
      expect(mean(xs) / m).toBeCloseTo(1, 1);
      expect(mean(xs.map((x) => (x - m) ** 2)) / m).toBeCloseTo(1, 0);
    }
    expect(poisson(rng, 0)).toBe(0);
    expect(next(rng)).toBeLessThan(1);
  });
});
