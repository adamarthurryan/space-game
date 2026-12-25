import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { starFor } from './cloud';
import { diskStage, diskTemperature, iceLinesFor, ICE_LINE_TEMPERATURE } from './disk';
import { emptyWorkingSystem } from './generate';
import { STAR_ID, type IceLines } from './types';

const withStar = (mass: number) => ({
  ...emptyWorkingSystem('d'),
  star: starFor('G', mass, 2e9, 1, 1),
});

describe('the disk (S13-14, S13-15)', () => {
  it("the Sun's ice lines", () => {
    const lines = iceLinesFor(1);
    expect(lines.water).toBeCloseTo(2.71, 2);
    expect(lines.ammonia).toBeCloseTo(10.85, 2);
    expect(lines.carbonDioxide).toBeCloseTo(12.25, 2);
    expect(lines.methane).toBeCloseTo(87.1, 1);
    expect(diskTemperature(1, 1)).toBe(280);
    for (const k of Object.keys(lines) as (keyof IceLines)[]) {
      expect(diskTemperature(1, lines[k])).toBeCloseTo(ICE_LINE_TEMPERATURE[k], 9);
    }
  });

  it("matches the plan's worked values", () => {
    // [star mass, water line, ammonia line]
    const rows: [number, number, number][] = [
      [0.3, 0.29, 1.2],
      [0.6, 0.86, 3.4],
      [1.0, 2.7, 10.9],
      [1.06, 3.1, 12.4],
    ];
    for (const [m, water, ammonia] of rows) {
      const ws = diskStage(withStar(m), createRng('w'));
      expect(Math.abs(ws.disk!.iceLines.water - water), `water(${m})`).toBeLessThan(0.05 * water);
      expect(Math.abs(ws.disk!.iceLines.ammonia - ammonia), `NH3(${m})`).toBeLessThan(
        0.05 * ammonia,
      );
    }
  });

  it('keeps its draws in range, with the edges in order', () => {
    for (let k = 0; k < 500; k++) {
      const m = 0.15 + (k / 500) * 1.05;
      const ws = diskStage(withStar(m), createRng(`d${k}`));
      const d = ws.disk!;
      expect(d.mass / m).toBeGreaterThanOrEqual(0.002);
      expect(d.mass / m).toBeLessThanOrEqual(0.1);
      expect(d.lifetime).toBeGreaterThanOrEqual(1e6);
      expect(d.lifetime).toBeLessThanOrEqual(10e6);
      expect(d.innerEdge).toBeGreaterThan(0);
      expect(d.innerEdge).toBeLessThan(d.iceLines.water);
      expect(d.outerEdge).toBeGreaterThan(d.iceLines.ammonia);
    }
  });

  it('needs the star, and leaves its input unchanged (S13-4)', () => {
    expect(() => diskStage(emptyWorkingSystem('d'), createRng('d'))).toThrow(/stage 1/);
    const input = withStar(1);
    const copy = structuredClone(input);
    const out = diskStage(input, createRng('d'));
    expect(input).toEqual(copy);
    expect(out.history[STAR_ID]!.map((h) => h.event)).toEqual(['disk-formed', 'gas-dispersed']);
  });
});
