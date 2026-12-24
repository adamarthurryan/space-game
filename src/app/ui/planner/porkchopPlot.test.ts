import { describe, expect, it } from 'vitest';
import type { PorkchopGrid, PorkchopSpec } from '../../../gameplay/planning/porkchop';
import {
  CLAMP,
  PLOT_H,
  PLOT_W,
  RAMP,
  cellAt,
  cellColor,
  cellRect,
  depTicks,
  hoverText,
  tofTicks,
} from './porkchopPlot';

const DAY = 86_400;
const axes = {
  dep: { from: 0, to: 730 * DAY, n: 96 },
  tof: { min: 100 * DAY, max: 400 * DAY, n: 64 },
};

describe('the porkchop plot (S8-17)', () => {
  it('cellAt and cellRect are inverses, with time of flight up', () => {
    for (const [i, j] of [
      [0, 0],
      [95, 63],
      [40, 10],
    ] as const) {
      const r = cellRect(i, j, axes);
      expect(cellAt(r.x + r.w / 2, r.y + r.h / 2, axes)).toEqual({ i, j });
    }
    expect(cellRect(0, 0, axes).y).toBeCloseTo(PLOT_H - PLOT_H / 64, 9);
    expect(cellAt(-1, 5, axes)).toBeNull();
    expect(cellAt(PLOT_W, 5, axes)).toBeNull();
  });

  it('colours the minimum brightest, darkening monotonically to the clamp; none for NaN', () => {
    expect(cellColor(5, 5)).toBe(RAMP[0]);
    expect(cellColor(5 * CLAMP, 5)).toBe(RAMP.at(-1));
    expect(cellColor(5 * CLAMP * 2, 5)).toBe(RAMP.at(-1));
    const lum = (c: string) => [1, 3, 5].reduce((s, k) => s + parseInt(c.slice(k, k + 2), 16), 0);
    let last = Infinity;
    for (let x = 1; x <= CLAMP; x += 0.1) {
      const l = lum(cellColor(5 * x, 5)!);
      expect(l).toBeLessThanOrEqual(last);
      last = l;
    }
    expect(cellColor(NaN, 5)).toBeNull();
  });

  it('ticks fall on year or month boundaries, and on round days', () => {
    const epochJd = 2_462_502.5; // 2030-01-01
    const years = depTicks({ dep: { from: 0, to: 4 * 365.25 * DAY, n: 96 } }, epochJd);
    expect(years.map((t) => t.label)).toEqual(['2031', '2032', '2033', '2034']);
    const months = depTicks({ dep: { from: 0, to: 100 * DAY, n: 96 } }, epochJd);
    expect(months.map((t) => t.label)).toEqual(['Feb', 'Mar', 'Apr']);
    const days = tofTicks(axes).map((t) => t.label);
    expect(days).toEqual(['100 d', '200 d', '300 d', '400 d']);
  });

  it('the hover text gives the dates, the flight and the Δv split, or the reason', () => {
    const n = axes.dep.n * axes.tof.n;
    const grid: PorkchopGrid = {
      dv: new Float32Array(n).fill(5),
      dvDep: new Float32Array(n).fill(3.5),
      reason: new Uint8Array(n),
      i0: 0,
      min: { i: 0, j: 0, dv: 5 },
    };
    grid.reason[1] = 3;
    const spec = {
      ...axes,
      capture: true,
      targetSoi: { mu: 1, radius: 1 },
    } as unknown as PorkchopSpec;
    const lines = hoverText(grid, spec, 0, 0, 2_462_502.5);
    expect(lines[0]).toMatch(/^Depart 2030-01-01 · arrive 2030-04-11/);
    expect(lines[2]).toMatch(/dep 3500\.0 m\/s \+ capture 1500\.0 m\/s/);
    expect(hoverText(grid, spec, 0, 1, 2_462_502.5)[2]).toBe('Out of the parking plane');
  });
});
