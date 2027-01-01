import { describe, expect, it } from 'vitest';
import { AU_KM, SECONDS_PER_DAY, TWO_PI } from '../../foundation/math/units';
import { buildBodySystem, type BodyInput, type WorldFacts } from '../system/body';
import { testWorlds } from '../system/testSystem';
import { climateOf } from '../surface/climate';
import { surfaceFeatures } from '../surface/features';
import { heatMap, kelvinOf } from '../surface/heat';
import { surfaceLayers } from '../surface/layers';
import { testInput, testInputs } from '../surface/testInputs';
import {
  autoScale,
  dailyHeat,
  HEAT_COLOURS,
  HEAT_RANGE,
  kelvinAt,
  radianceAt,
  STEFAN,
  sunwardOf,
  thermalRadiance,
  towardsEdge,
  warmthAt,
  warmthOf,
  type Warmth,
} from '.';

/** The ecliptic's tilt to the equator at J2000, rad: 84,381.448″ (`orbital/frames.ts`, which this layer may not import). */
const OBLIQUITY_J2000 = (84_381.448 / 3600) * (Math.PI / 180);
const MU_SUN = 1.32712440018e11;
/** One body on a round orbit about the Sun, its pole square to it. `day` is its spin in days, or null for one locked to the Sun. */
function under(
  id: string,
  au: number,
  day: number | null,
  more: Partial<BodyInput> & { backwards?: boolean } = {},
) {
  const { backwards, ...facts } = more;
  const a = au * AU_KM;
  const meanMotion = Math.sqrt(MU_SUN / a ** 3);
  const wRate =
    day === null ? meanMotion : (TWO_PI / (day * SECONDS_PER_DAY)) * (backwards ? -1 : 1);
  return buildBodySystem(2_451_545, [
    {
      id: 'sun',
      name: 'Sun',
      class: 'star',
      parentId: null,
      mu: MU_SUN,
      radius: 695_700,
      atmosphereHeight: 0,
      star: { type: 'G', luminosity: 1, temperature: 5772 },
    },
    {
      id,
      name: id,
      class: 'planet',
      parentId: 'sun',
      mu: 4902.8,
      radius: 1737.4,
      atmosphereHeight: 0,
      orbit: { a, e: 0, i: 0, lan: 0, argp: 0, meanAnomaly: 0.7, meanMotion },
      rotation: {
        pole: { poleRa: -Math.PI / 2, poleDec: Math.PI / 2 - OBLIQUITY_J2000 },
        w0: 1,
        wRate,
      },
      ...facts,
    },
  ]);
}
const warm = (
  id: string,
  au: number,
  day: number | null,
  bond = 0.12,
  more: Parameters<typeof under>[3] = {},
  drawn: 'disc' | 'point' = 'disc',
) => {
  const system = under(id, au, day, more);
  return warmthOf(system, id, sunwardOf(system, id, 0), bond, drawn);
};
/** K on the equator, by hours from noon of a day of 24. */
const at = (w: Warmth, hour: number, which: 0 | 1 | 2 = 0) =>
  warmthAt(w, (hour * Math.PI) / 12, 0, which);
const facts = (change: Partial<WorldFacts>): WorldFacts => ({
  ...testWorlds().callisto,
  ...change,
});

describe('the heat of a body (sprint 16e, step 13)', () => {
  it("the Moon's equator is as Diviner measured it: 385 K at noon, 101 at midnight and 95 before dawn", () => {
    // Vasavada et al. 2012, as given in arXiv:1711.00977, for ground that sends back 0.12.
    const moon = warm('moon', 1, 27.32);
    expect(Math.abs(at(moon, 0) - 385)).toBeLessThan(6);
    expect(Math.abs(at(moon, 12) - 101)).toBeLessThan(6);
    expect(Math.abs(at(moon, -6.3) - 95)).toBeLessThan(6);
    // And its solar day, 29.53 days.
    const system = under('moon', 1, 27.32);
    expect(sunwardOf(system, 'moon', 0).day / SECONDS_PER_DAY).toBeCloseTo(29.53, 1);
  });

  it('follows the day finely enough, and keeps what it takes in', () => {
    const steps = 288;
    const light = (n: number) =>
      Float64Array.from({ length: n }, (_, k) =>
        Math.max(0, 1200 * Math.cos(((k + 0.5) / n - 0.5) * TWO_PI)),
      );
    const slowness = 55 * Math.sqrt(Math.PI / (29.53 * SECONDS_PER_DAY));
    const ours = dailyHeat(light(steps), slowness);
    const finer = dailyHeat(light(4 * steps), slowness, 0, 0, 60, 18);
    for (let k = 0; k < steps; k++) {
      // Dawn and dusk last a few of our steps.
      if (Math.abs(Math.abs(k + 0.5 - steps / 2) - steps / 4) > 12)
        expect(Math.abs(ours[k]! - finer[4 * k + 2]!)).toBeLessThan(1);
    }
    const given = ours.reduce((sum, t) => sum + STEFAN * t ** 4, 0) / steps;
    expect(given / (1200 / Math.PI)).toBeCloseTo(1, 2);
  });

  it('afternoons are warmer than mornings, whichever way the world turns', () => {
    for (const backwards of [false, true]) {
      const system = under('moon', 1, 10, { backwards });
      const sun = sunwardOf(system, 'moon', 0);
      const later = sunwardOf(system, 'moon', 3600);
      expect(sun.day > 0).toBe(!backwards);
      const w = warmthOf(system, 'moon', sun, 0.1);
      // A place that the star has left an hour from now is in its afternoon.
      const hour = Math.sign(sun.longitude - later.longitude) * (Math.PI / 2 + 0.2);
      expect(warmthAt(w, hour, 0, 0)).toBeGreaterThan(warmthAt(w, -hour, 0, 0) + 10);
    }
  });

  it('bare ground under a star that never moves is in balance with it: √2 of the mean where it is overhead', () => {
    const world = facts({
      temperature: 300,
      atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
    });
    const w = warm('b', 0.5, null, 0.1, { world });
    expect(at(w, 0)).toBeCloseTo(300 * Math.SQRT2, 0);
    expect(at(w, 12)).toBeLessThan(0.3 * 300);
    expect(at(w, 3)).toBeCloseTo(at(w, -3), 3);
  });

  it("the Earth's land swings by day, its sea doesn't, and its clouds are as cold as they were measured", () => {
    const earth = warm('earth', 1, 0.99727);
    expect(at(earth, 1) - at(earth, -7)).toBeGreaterThan(15);
    expect(at(earth, 1) - at(earth, -7)).toBeLessThan(50);
    expect(at(earth, 1, 1)).toBeCloseTo(at(earth, 12, 1), 3);
    // By area, over the whole of it: 288 K, and ISCCP's mean of clouds' tops, 261.5 K.
    const mean = (which: 0 | 1 | 2) => {
      let [sum, all] = [0, 0];
      for (let row = 0; row < 36; row++) {
        const latitude = ((row + 0.5) / 36 - 0.5) * Math.PI;
        for (let k = 0; k < 24; k++) {
          sum += Math.cos(latitude) * warmthAt(earth, (k / 24) * TWO_PI, latitude, which);
          all += Math.cos(latitude);
        }
      }
      return sum / all;
    };
    expect(Math.abs(mean(1) - 288)).toBeLessThan(1);
    expect(Math.abs(mean(0) - 288)).toBeLessThan(4);
    expect(Math.abs(mean(2) - 261.5)).toBeLessThan(9);
  });

  it('a giant shines from its high air, not from 1 bar, and less at its edge', () => {
    const jupiter = warm('jupiter', 5.2, 0.41);
    expect(jupiter.closed).toBe(true);
    expect(Math.abs(at(jupiter, 0, 2) - 124.4)).toBeLessThan(2);
    const venus = warm('venus', 0.723, 243, 0, { backwards: true });
    expect(Math.abs(at(venus, 0, 2) - 227)).toBeLessThan(4);
    expect(towardsEdge(2 / 3) ** 4).toBeCloseTo(1, 9);
    expect(towardsEdge(0)).toBeCloseTo(0.5 ** 0.25, 9);
    // One like Jupiter but made up: what it takes in and its own, by the same rule.
    const like = {
      mu: 1.26687e8,
      radius: 69_911,
      world: testInputs().jupiter.world,
    };
    expect(Math.abs(at(warm('g', 5.2, 0.41, 0.343, like), 0, 2) - 124.4)).toBeLessThan(6);
  });

  it('a body as a point is as its star heats it at once', () => {
    expect(at(warm('moon', 1, 27.32, 0.12, {}, 'point'), 0)).toBeCloseTo(381, -1);
  });

  it('changes by next to nothing in the longest exposure, at the same hour: so one table does for all its moments (step 14)', () => {
    /** How far places at their hours are off after an hour, over their temperature. */
    const off = (system: ReturnType<typeof under>, id: string) => {
      const [a, b] = [0, 3600].map((t) => warmthOf(system, id, sunwardOf(system, id, t), 0.1));
      const offs = Array.from(a!.kelvin, (k, i) => Math.abs(b!.kelvin[i]! / k - 1));
      return { most: Math.max(...offs), mean: offs.reduce((x, y) => x + y) / offs.length };
    };
    const meanMotion = (au: number) => Math.sqrt(MU_SUN / (au * AU_KM) ** 3);
    const orbit = (au: number, e: number, meanAnomaly: number) => ({
      orbit: {
        a: au * AU_KM,
        e,
        i: 0,
        lan: 0,
        argp: 0,
        meanAnomaly,
        meanMotion: meanMotion(au),
      },
    });
    expect(off(under('moon', 1, 27.32), 'moon').most).toBeLessThan(1e-4);
    // Mercury's orbit.
    expect(off(under('moon', 0.387, 58.6, orbit(0.387, 0.206, 1)), 'moon').most).toBeLessThan(1e-3);
    // The worst there is, a world that skims its star on a long orbit: its dawn line moves as its days grow shorter.
    const skimming = off(under('moon', 0.05, 2, orbit(0.05, 0.4, 1)), 'moon');
    expect(skimming.most).toBeLessThan(0.07);
    expect(skimming.mean).toBeLessThan(0.02);
  });

  it("a world's heat map holds no more than `climateOf`, but for melt: so the sensor reads that", () => {
    const input = testInput(testWorlds().mars);
    const layers = surfaceLayers(input, surfaceFeatures(input), { width: 64, height: 32 }, 0, 32);
    const { temperature } = heatMap(layers, input);
    const climate = climateOf(input);
    for (let y = 0; y < 32; y += 5) {
      const latitude = (0.5 - (y + 0.5) / 32) * Math.PI;
      const k = climate.at(Math.cos(latitude), 0, Math.sin(latitude));
      expect(kelvinOf(temperature[y * 64 + 32]!) / k).toBeCloseTo(1, 2);
    }
  });
});

describe('temperatures by their light', () => {
  it('the tables say what Planck does, there and back', () => {
    for (const kelvin of [25, 60, 95, 101.3, 255, 288, 385, 1400, 2500, 5772]) {
      expect(radianceAt(kelvin) / thermalRadiance(kelvin, HEAT_RANGE)).toBeCloseTo(1, 2);
      expect(kelvinAt(radianceAt(kelvin)) / kelvin).toBeCloseTo(1, 3);
    }
    expect(kelvinAt(0)).toBe(20);
  });
  it('the automatic scale goes from the coldest to the hottest, and over a tenth at the least', () => {
    expect(autoScale(95, 385)).toEqual({ from: 95, to: 385 });
    const even = autoScale(226, 227);
    expect(even.to - even.from).toBeCloseTo(22.7, 6);
    expect((even.to + even.from) / 2).toBeCloseTo(226.5, 6);
  });
  it('its colours grow lighter all the way, so they read in grey too', () => {
    const light = HEAT_COLOURS.map((c) => {
      const [r, g, b] = [0, 2, 4].map((k) => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2);
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    });
    for (let k = 1; k < light.length; k++) expect(light[k]!).toBeGreaterThan(light[k - 1]!);
  });
});
