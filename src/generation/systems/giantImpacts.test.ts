/** What giant impacts leave, and wandering tilts (S16c-28, S16c-29 in planning/sprint-16c.md). */

import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { DEG } from '../../foundation/math/units';
import { drawConversion } from './convert';
import { planetFixed } from './evolution/state';
import { emptyWorkingSystem } from './generate';
import {
  afterImpact,
  CHAOTIC_TILT_CHANCE,
  drawOutcome,
  STRIP_CHANCE,
  STRIP_SHARE,
  tiltIsFree,
  TWO_FACED_CHANCE,
  TWO_FACED_MOST,
  unsteadyTilts,
} from './giantImpacts';
import { bodyRng, stageRng } from './seed';
import { DISK, SUN } from './evolution/testBodies';
import type { GiantImpact, ImpactOutcome } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

const earth: WorkingBody = {
  id: 'gen-p1',
  kind: 'rocky',
  a: 1,
  e: 0.02,
  i: 0,
  mass: { iron: 0.32, rock: 0.679, water: 0.001, ices: 0, gas: 0 },
  formedAt: 1,
  formedTime: 1e6,
};
const icy: WorkingBody = {
  ...earth,
  kind: 'icy',
  a: 12,
  mass: { iron: 0.1, rock: 0.3, water: 0.6, ices: 0, gas: 0 },
};
const systemOf = (body: WorkingBody, blow?: GiantImpact, seed = 'tilt'): WorkingSystem => ({
  ...emptyWorkingSystem(seed),
  star: SUN,
  disk: DISK,
  bodies: [body],
  giantImpacts: blow ? { [body.id]: blow } : {},
});

describe('what a giant impact leaves (S16c-29)', () => {
  const N = 20_000;
  const shares = (body: WorkingBody, share: number) => {
    const n: Partial<Record<ImpactOutcome, number>> = {};
    for (let k = 0; k < N; k++) {
      const out = drawOutcome(body, share, createRng(k));
      const { outcome } = out;
      n[outcome!] = (n[outcome!] ?? 0) + 1 / N;
      expect(out.stripped !== undefined).toBe(out.outcome === 'stripped-mantle');
      if (out.stripped === undefined) continue;
      expect(out.stripped).toBeGreaterThanOrEqual(STRIP_SHARE[0]);
      expect(out.stripped).toBeLessThanOrEqual(STRIP_SHARE[1]);
    }
    return n;
  };

  it('strips a rocky mantle now and then, halves the crust under a small blow, else knocks over', () => {
    const large = shares(earth, 0.3);
    expect(large['stripped-mantle']).toBeCloseTo(STRIP_CHANCE, 1);
    expect(large['two-faced']).toBeUndefined();
    const small = shares(earth, TWO_FACED_MOST * 0.9);
    expect(small['two-faced']! / (1 - (small['stripped-mantle'] ?? 0))).toBeCloseTo(
      TWO_FACED_CHANCE,
      1,
    );
    expect(shares(icy, 0.3)).toEqual({ 'knocked-over': expect.closeTo(1, 6) as number });
  });

  it('takes the rock and water off the planet, never its iron, and nothing else', () => {
    const blow: GiantImpact = { time: 5e7, share: 0.2, outcome: 'stripped-mantle', stripped: 0.6 };
    const left = afterImpact(systemOf(earth, blow), earth);
    expect(left.mass.iron).toBe(earth.mass.iron);
    expect(left.mass.rock).toBeCloseTo(earth.mass.rock * 0.4, 12);
    expect(left.mass.water).toBeCloseTo(earth.mass.water * 0.4, 12);
    expect({ ...left, mass: earth.mass }).toEqual(earth);
    const knocked: GiantImpact = { time: 5e7, share: 0.2, outcome: 'knocked-over' };
    expect(afterImpact(systemOf(earth, knocked), earth)).toBe(earth);
  });
});

describe('unsteady tilts (S16c-28)', () => {
  it('on solid planets free to spin, without a moon to hold them, at their chance', () => {
    let n = 0;
    for (let k = 0; k < 2000; k++) {
      if (unsteadyTilts(systemOf(earth), createRng(k), SUN).chaoticTilt[earth.id]) n++;
    }
    expect(Math.abs(n / 2000 - CHAOTIC_TILT_CHANCE)).toBeLessThan(0.04);
    const none = (ws: WorkingSystem) => {
      for (let k = 0; k < 100; k++)
        expect(unsteadyTilts(ws, createRng(k), SUN).chaoticTilt).toEqual({});
    };
    none(systemOf({ ...earth, a: 0.05 }));
    none(systemOf({ ...earth, kind: 'gas-giant', a: 5, mass: { ...earth.mass, gas: 300 } }));
  });

  it('are drawn evenly over the sphere, the same by the conversion and by stage 6', () => {
    const blow: GiantImpact = { time: 5e7, share: 0.2, outcome: 'knocked-over' };
    const tilts: number[] = [];
    for (let k = 0; k < 2000; k++) {
      const ws = systemOf(earth, blow, `tilt-${k}`);
      expect(tiltIsFree(ws, earth.id)).toBe(true);
      const { tilt } = planetFixed(ws, earth, SUN);
      const rng = bodyRng(stageRng(ws.seed, 'conversion'), earth.id);
      expect(tilt).toBe(drawConversion(rng, true).tilt);
      tilts.push(tilt);
    }
    // cos(tilt) is even in [−1, 1]: a third under 70.5°, half under 90°.
    const under = (deg: number) => tilts.filter((t) => t < deg * DEG).length / tilts.length;
    expect(under(90)).toBeCloseTo(0.5, 1);
    expect(Math.abs(under(70.53) - 1 / 3)).toBeLessThan(0.04);
    expect(tiltIsFree(systemOf(earth), earth.id)).toBe(false);
  });
});
