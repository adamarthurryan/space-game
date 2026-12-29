import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { auroraPhase, auroraShown, ovalInSight } from './auroraMaterial';

describe('aurorae on the map (sprint 16d, step 9b)', () => {
  it('draws stronger ones brighter, in a range an eye can follow', () => {
    expect(auroraShown(10)).toBeGreaterThan(auroraShown(1));
    expect(auroraShown(1)).toBeGreaterThan(auroraShown(0.1));
    expect(auroraShown(1e-6)).toBeGreaterThan(0.1);
    expect(auroraShown(1e6)).toBeLessThan(1.2);
  });

  it('stands still with the clock, follows it slowly, and never flickers at high warp', () => {
    const frame = 1 / 60;
    expect(auroraPhase(3, 0, frame)).toBe(3);
    const slow = auroraPhase(0, frame, frame);
    expect(slow).toBeGreaterThan(0);
    expect(auroraPhase(0, 2 * frame, frame)).toBeCloseTo(2 * slow);
    const fast = auroraPhase(0, 1e7 * frame, frame);
    expect(fast).toBe(auroraPhase(0, 1e4 * frame, frame));
    // A second of it at any warp is a small part of a fold's life; a jump after a long stop is no more.
    expect(60 * fast).toBeLessThan(0.1);
    expect(auroraPhase(0, -1e9, 1000)).toBeLessThan(0.01);
  });

  it('is not drawn when all its ring is in daylight, or behind the body', () => {
    const at = (deg: number) => new Vector3(Math.sin(deg * DEG), Math.cos(deg * DEG), 0);
    const seen = (star: number, eye: number, far = 5) =>
      ovalInSight(25 * DEG, 1.04, at(0), at(star), at(eye).multiplyScalar(far));
    expect(seen(120, 30)).toBe(true);
    // The star over its pole: none of it is in the night.
    expect(seen(50, 30)).toBe(false);
    // Part of it is.
    expect(seen(80, 30)).toBe(true);
    // From below, past its horizon.
    expect(seen(120, 100)).toBe(true);
    expect(seen(120, 170)).toBe(false);
  });
});
