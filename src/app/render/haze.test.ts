import { describe, expect, it } from 'vitest';
import { airLight } from './bodyLight';
import { hazeLight, scatteredOnce, type Haze, type Sight } from './haze';
import { caught } from './twilight';

const EARTH: Haze = {
  tall: 850,
  gas: [0.041, 0.098, 0.235],
  dust: 0,
  grains: [1, 1, 1],
  low: 1,
};
const WORLDS: Record<string, Haze> = {
  'thin air': { ...EARTH, gas: [0.002, 0.005, 0.01] },
  'the Earth': EARTH,
  'thick air': { ...EARTH, tall: 600, gas: [2, 5, 12] },
  'tall air': { ...EARTH, tall: 60, gas: [0.1, 0.25, 0.6] },
  'dust in its air': { ...EARTH, tall: 700, dust: 0.3, grains: [0.9, 0.7, 0.4] },
  'dust low in its air': { ...EARTH, tall: 700, dust: 0.3, grains: [0.9, 0.7, 0.4], low: 0.3 },
};
const DEG = Math.PI / 180;
/** In the plane of star and eye, `phase` degrees between them: a place so far round from under the eye, away from the star. */
const sight = (phase: number, round: number, over: number | null = null): Sight => ({
  up: Math.cos((phase + round) * DEG),
  eye: over === null ? Math.cos(round * DEG) : 0,
  apart: Math.cos(phase * DEG),
  over,
});

/** `scatteredOnce` in many small steps, green, out to where there is nothing left. */
function inSmallSteps({ tall, gas, dust, low }: Haze, { up, eye, apart, over }: Sight): number {
  const radius = tall + (over ?? 0);
  const end = Math.sqrt(2 * radius * 40 + 1600 + (radius * eye) ** 2) - radius * eye;
  const begin = over === null ? 0 : -end;
  const steps = 20_000;
  let sum = 0;
  for (let n = 0; n < steps; n++) {
    const s = begin + ((end - begin) * (n + 0.5)) / steps;
    const r = Math.sqrt(radius ** 2 + 2 * radius * eye * s + s * s);
    const z = r - tall;
    const column = (t: number) =>
      1 / caught((radius * up + s * apart) / r, t) + 1 / caught((radius * eye + s) / r, t);
    const [air, grit] = [gas[1] * Math.exp(-z), dust * Math.exp(-z / low)];
    sum += (air + grit / low) * Math.exp(-air * column(tall) - grit * column(tall / low));
  }
  return (sum * (end - begin)) / steps;
}

const PHASES = [5, 25, 60, 90, 150];
/** Every way of looking there is on both sides of the line from star to eye, over the disc and beside it. */
const SIGHTS = PHASES.flatMap((phase) =>
  [1, -1].flatMap((side) => [
    ...[0, 40, 70, 80, 86, 89.5].map((round) => sight(side * phase, round)),
    ...[0.5, 2, 5].map((over) => sight(side * phase, 90, over)),
  ]),
);
const green = (haze: Haze, at: Sight) => hazeLight(haze, at)[1];

describe('scatteredOnce', () => {
  for (const [name, haze] of Object.entries(WORLDS))
    it(`is the sum it stands for: ${name}`, () => {
      for (const at of SIGHTS) {
        const { clear, gritty } = scatteredOnce(haze, at);
        // Of less than a hundredth of the brightest haze nobody need know how dark it is.
        const sum = inSmallSteps(haze, at);
        expect(Math.abs(clear[1] + gritty[1] - sum)).toBeLessThan(
          (haze.low < 1 ? 0.1 : 0.07) * sum + 7e-4,
        );
      }
    });
});

describe('hazeLight', () => {
  it('is airLight by day, seen from above', () => {
    for (const haze of [EARTH, WORLDS['thin air']!, WORLDS['thick air']!])
      for (const [phase, round] of [
        [0, 0],
        [30, 20],
        [20, 40],
      ] as const) {
        const at = sight(phase, round);
        const drawn = hazeLight(haze, at);
        haze.gas.forEach((g, k) => {
          const flat = at.up * airLight(g, at.up, at.eye);
          expect(Math.abs(drawn[k]! / flat - 1)).toBeLessThan(0.05);
        });
      }
  });

  it('is the same on both sides of the limb where the air is deep along it, by day, at dusk and by night', () => {
    // The Earth's green air lets a fortieth through from the ground to space along its limb, and so some light from behind.
    for (const [haze, within] of [
      [WORLDS['thick air']!, 0.05],
      [EARTH, 0.3],
    ] as const)
      for (const phase of [0, 5, 25, 60, 120, -60, -120]) {
        const inside = green(haze, sight(phase, 90));
        const outside = green(haze, sight(phase, 90, 0));
        expect(Math.abs(inside - outside)).toBeLessThan(within * inside + 1e-4);
      }
    // Thin air is seen through: beside the disc there is twice as much of it, without the ground behind.
    const thin: Haze = { ...EARTH, gas: [1e-5, 1e-5, 1e-5] };
    expect(green(thin, sight(0, 90, 0)) / green(thin, sight(0, 90))).toBeCloseTo(2, 1);
  });

  it("falls across the night edge and doesn't rise again", () => {
    for (const haze of Object.values(WORLDS))
      for (const phase of [15, 25, 40]) {
        const line = [
          ...[60, 65, 70, 75, 80, 84, 87, 89, 90].map((round) => sight(phase, round)),
          ...[0, 1, 2, 4, 8].map((over) => sight(phase, 90, over)),
        ].map((at) => green(haze, at));
        // From where the edge of day is, 90 degrees from under the star.
        const dusk = line.slice([60, 65, 70, 75, 80].findIndex((round) => round + phase >= 95));
        for (let n = 1; n < dusk.length; n++)
          expect(dusk[n]!).toBeLessThanOrEqual(1.05 * dusk[n - 1]! + 3e-4);
      }
  });

  it("gives a deep cloud's own colour back, as Lambert's law does over the whole disc", () => {
    const colour = [0.6, 0.4, 0.15] as const;
    const smog: Haze = { ...EARTH, tall: 100, gas: [1, 1, 1] };
    // The mean over the disc, weighted as it is seen, with the star behind the eye.
    const rings = 200;
    let mean = 0;
    for (let n = 0; n < rings; n++) {
      const across = (n + 0.5) / rings;
      const at = sight(0, Math.asin(across) / DEG);
      mean += ((2 * across) / rings) * hazeLight(smog, at, colour)[1];
    }
    expect(Math.abs(mean / ((2 / 3) * colour[1]) - 1)).toBeLessThan(0.15);
  });
});
