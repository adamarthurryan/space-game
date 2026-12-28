import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import type { WorldFacts } from '../system/body';
import { testWorlds } from '../system/testSystem';
import { COLD_EQUATOR_TILT, frozenWater } from './frozen';

/** A Mars with thin ice over `cover` of its ground. */
const cold = (cover: number, more: Partial<WorldFacts> = {}): WorldFacts => ({
  ...testWorlds().mars,
  water: { depth: 0.02, cover },
  ...more,
});
const at = (world: WorldFacts, tilt = 0, dayside = false) =>
  frozenWater({ world, tilt, frame: dayside ? { facing: 0, dayside } : {} });

/** The year's mean sunlight at a latitude for a tilt, as a share of the starlight. */
function yearly(latitude: number, tilt: number): number {
  const n = 2000;
  let sum = 0;
  for (let k = 0; k < n; k++) {
    const sun = Math.asin(Math.sin(tilt) * Math.sin((2 * Math.PI * (k + 0.5)) / n));
    const noon = Math.max(-1, Math.min(1, -Math.tan(latitude) * Math.tan(sun)));
    const day = Math.acos(noon);
    sum +=
      day * Math.sin(latitude) * Math.sin(sun) + Math.cos(latitude) * Math.cos(sun) * Math.sin(day);
  }
  return sum / n / Math.PI;
}

describe('where frozen water lies (S16d-12)', () => {
  it('thin ice gathers at both poles, over the share of the ground it covers', () => {
    const ice = at(cold(0.02), 25 * DEG);
    if (ice?.kind !== 'caps') throw new Error(`not caps: ${ice?.kind}`);
    // Two caps' area, as a share of the sphere.
    expect(1 - Math.sin(ice.edge)).toBeCloseTo(0.02, 12);
    expect(ice.edge / DEG).toBeCloseTo(78.5, 1);
  });

  it('round the point opposite the star on a world locked to it', () => {
    const ice = at(cold(0.02), 0, true);
    if (ice?.kind !== 'night-side') throw new Error(`not the night side: ${ice?.kind}`);
    expect((1 - Math.cos(ice.radius)) / 2).toBeCloseTo(0.02, 12);
    // Half the ground is all of the night side.
    expect(at(cold(0.5), 0, true)).toEqual({ kind: 'night-side', radius: Math.PI / 2 });
  });

  it('along the equator where that gets less sun in a year than the poles', () => {
    const pole = (tilt: number) => yearly(Math.PI / 2, tilt);
    expect(yearly(0, COLD_EQUATOR_TILT)).toBeCloseTo(pole(COLD_EQUATOR_TILT), 5);
    expect(yearly(0, 50 * DEG)).toBeGreaterThan(pole(50 * DEG));
    expect(yearly(0, 58 * DEG)).toBeLessThan(pole(58 * DEG));

    const ice = at(cold(0.02), 90 * DEG);
    if (ice?.kind !== 'belt') throw new Error(`not a belt: ${ice?.kind}`);
    expect(Math.sin(ice.edge)).toBeCloseTo(0.02, 12);
    const kinds = [53, 55, 125, 127].map((tilt) => at(cold(0.02), tilt * DEG)?.kind);
    expect(kinds).toEqual(['caps', 'belt', 'belt', 'caps']);
  });

  it('a world with seas has the caps it was given, or none', () => {
    const { earth } = testWorlds();
    expect(at(earth, 23 * DEG)).toEqual({ kind: 'caps', edge: 72 * DEG });
    const bare = { ...earth, ice: { polar: false, subsurface: false, global: false } };
    expect(at(bare, 23 * DEG)).toBeNull();
    expect(at(bare, 0, true)).toBeNull();
  });

  it('a frozen world has ice everywhere, whatever its tilt, and no edge', () => {
    expect(at(testWorlds().europa, 90 * DEG)).toEqual({ kind: 'everywhere' });
    const global = { polar: false, subsurface: false, global: true };
    expect(at(cold(1, { ice: global }), 0, true)).toEqual({ kind: 'everywhere' });
  });

  it('an airless world with polar ice has it only in craters, even with ice on its ground', () => {
    const atmosphere = { pressure: 0, main: 'none' as const, gases: {}, oxygen: false };
    const polar = { polar: true, subsurface: false, global: false };
    const airless = cold(0.02, { atmosphere, ice: polar });
    expect(at(airless)).toEqual({ kind: 'polar-craters' });
    delete airless.water;
    expect(at(airless)).toEqual({ kind: 'polar-craters' });
    // Without the polar ice, what is on its ground lies in the coldest place, as under air.
    expect(at({ ...cold(0.02), atmosphere })?.kind).toBe('caps');
  });

  it('nothing to place on a dry world', () => {
    expect(at(testWorlds().io)).toBeNull();
  });
});
