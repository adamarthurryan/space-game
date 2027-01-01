import { describe, expect, it } from 'vitest';
import { iceRatios } from './cores';
import { iceMix } from './evolution/deposits/chemistry';
import {
  GIANT_DISK_T,
  giantDiskTemperature,
  iceKept,
  moonIces,
  quietDiskTemperature,
} from './giantDisk';
import { distanceAtTemperature, ICE_LINE_TEMPERATURE } from './disk';
import type { DiskFacts } from '../../model/system/record';

const SUN = { luminosity: 1, mass: 1 };
const DISK = {
  iceLines: {
    water: distanceAtTemperature(1, ICE_LINE_TEMPERATURE.water),
    ammonia: distanceAtTemperature(1, ICE_LINE_TEMPERATURE.ammonia),
    carbonDioxide: distanceAtTemperature(1, ICE_LINE_TEMPERATURE.carbonDioxide),
    methane: distanceAtTemperature(1, ICE_LINE_TEMPERATURE.methane),
  },
} as DiskFacts;

/** A real moon's place: its giant (M⊕, R⊕, AU) and its distance in the giant's radii. */
const JUPITER = [317.8, 10.973, 5.2] as const;
const SATURN = [95.16, 9.14, 9.58] as const;
function at([mass, radius, a]: readonly [number, number, number], distance: number) {
  const t = giantDiskTemperature(mass, radius, distance, quietDiskTemperature(SUN, a));
  const { kept, iceFrom } = moonIces(SUN, DISK, t);
  const ices = iceRatios(DISK, iceFrom);
  const [water, others] = [ices.water * kept, ices.ices * kept];
  return {
    t,
    share: (water + others) / (1 + water + others),
    mix: iceMix(DISK.iceLines, iceFrom, 1),
  };
}

describe('a giant’s disk (S16c-43)', () => {
  it('falls as r^−3/4 where the giant heats it, and no lower than its surroundings', () => {
    expect(giantDiskTemperature(317.8, 10.973, 1, 0)).toBeCloseTo(GIANT_DISK_T, 9);
    expect(giantDiskTemperature(317.8, 10.973, 16, 0)).toBeCloseTo(GIANT_DISK_T / 8, 9);
    expect(giantDiskTemperature(317.8, 10.973, 1e6, 70)).toBeCloseTo(70, 3);
    expect(quietDiskTemperature(SUN, 1)).toBe(150);
  });

  it('Jupiter’s moons: Io rock, Europa mostly rock, Ganymede and Callisto icy', () => {
    expect(at(JUPITER, 6.03).share).toBeLessThan(1e-3);
    const europa = at(JUPITER, 9.6).share;
    expect(europa).toBeGreaterThan(0.02);
    expect(europa).toBeLessThan(0.15);
    for (const distance of [15.3, 26.9]) {
      const moon = at(JUPITER, distance);
      expect(moon.share).toBeGreaterThan(0.4);
      // No more than the trace mixed in from the next line out.
      expect(moon.mix.ammonia).toBeLessThan(0.005);
    }
  });

  it('Titan holds ammonia, and a trace of methane', () => {
    const titan = at(SATURN, 20.98);
    expect(titan.t).toBeLessThan(ICE_LINE_TEMPERATURE.ammonia);
    expect(titan.share).toBeGreaterThan(0.4);
    expect(titan.mix.ammonia).toBeGreaterThan(0.005);
    expect(titan.mix.methane).toBeGreaterThan(0);
  });

  it('dust keeps its ice up to the ice line, and next to none well inside it', () => {
    expect(iceKept(100)).toBe(1);
    expect(iceKept(170)).toBe(1);
    expect(iceKept(175)).toBeCloseTo(Math.exp(-1), 1);
    expect(iceKept(260)).toBeLessThan(1e-4);
    expect(moonIces(SUN, DISK, 260).iceFrom).toBe(DISK.iceLines.water);
  });
});
