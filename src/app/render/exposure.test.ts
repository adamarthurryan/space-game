import { describe, expect, it } from 'vitest';
import { greenLight } from '../../model/surface/aurora';
import { SUNLIGHT } from '../../model/surface/glow';
import { unitOf } from './exposure';

describe('exposures (sprint 16d, closing changes)', () => {
  it("shows a bright aurora on the night's, in the middle of what it can, and none on the day's", () => {
    // Class III, 100 kilorayleighs, which such pictures are taken of, is about middle grey; class I is all but black.
    const night = unitOf('night', SUNLIGHT);
    expect(greenLight(100) / night).toBeGreaterThan(0.1);
    expect(greenLight(100) / night).toBeLessThan(0.4);
    expect(greenLight(1) / night).toBeLessThan(0.004);
    // Even class IV is far under a screen's smallest step by day (near black, 1 / 255 / 12.92 of white).
    expect(greenLight(1000) / unitOf('day', SUNLIGHT)).toBeLessThan(1 / 255 / 12.92 / 10);
  });

  it("goes by each world's own daylight by day, and not at night", () => {
    expect(unitOf('day', SUNLIGHT / 27)).toBeCloseTo(unitOf('day', SUNLIGHT) / 27);
    expect(unitOf('night', SUNLIGHT / 27)).toBe(unitOf('night', SUNLIGHT));
  });
});
