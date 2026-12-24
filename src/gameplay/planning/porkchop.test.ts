import { describe, expect, it } from 'vitest';
import { norm, sub } from '../../foundation/math/vec3';
import { lambert } from '../../foundation/orbital/lambert';
import { bodyStateIn } from '../../model/system/body';
import { setTarget } from '../../model/sim/target';
import {
  MU_PLANET,
  MU_STAR,
  OUTER_A,
  OUTER_RADIUS,
  PLANET_A,
  PLANET_RADIUS,
} from '../../model/system/testSystem';
import { MU_OUTER } from '../../model/system/testSystem';
import { ejection, hohmann, synodicPeriod } from './hohmann';
import {
  cellTimes,
  cheapestNear,
  defaultPorkchopParams,
  mergeRows,
  nearestCell,
  nextWindows,
  porkchopChunk,
  porkchopChunks,
  porkchopRows,
  porkchopSpec,
  type PorkchopSpec,
} from './porkchop';
import { circular, planningWorld } from './testKit';

const DAY = 86_400;

function outerWorld(outerPhase = 1.2) {
  const w = planningWorld([circular(300)], 0, outerPhase);
  setTarget(w, 'ship-1', { kind: 'body', id: 'outer' });
  return w;
}

function specFor(w = outerWorld()): PorkchopSpec {
  const s = porkchopSpec(w, 'ship-1', defaultPorkchopParams(w, 'ship-1'));
  if ('error' in s) throw new Error(s.error);
  return s;
}

describe('the porkchop grid (S8-15)', () => {
  it('is the same however it is chunked, and matches a direct Lambert solve per cell', () => {
    const spec = specFor();
    const whole = porkchopRows(spec, 0, spec.dep.n);
    const chunks = Array.from({ length: porkchopChunks(spec) }, (_, c) => porkchopChunk(spec, c));
    const merged = mergeRows(spec, chunks.reverse());
    expect(merged.dv).toEqual(whole.dv);
    expect(merged.reason).toEqual(whole.reason);
    expect(merged.min).toEqual(whole.min);
    // A cell by hand: Lambert between the planets, the ejection and the capture.
    const { i, j } = whole.min!;
    const { tDep, tArr } = cellTimes(spec, i, j);
    const p = bodyStateIn(spec.system, 'planet', 'star', tDep);
    const o = bodyStateIn(spec.system, 'outer', 'star', tArr);
    const [sol] = lambert(MU_STAR, p.r, o.r, tArr - tDep);
    const vInf = norm(sub(sol!.v1, p.v));
    const rp = PLANET_RADIUS + 300;
    const dep = Math.sqrt(vInf ** 2 + (2 * MU_PLANET) / rp) - Math.sqrt(MU_PLANET / rp);
    const rel = norm(sub(sol!.v2, o.v));
    const rc = OUTER_RADIUS + 300;
    const arr = Math.sqrt(rel ** 2 + (2 * MU_OUTER) / rc) - Math.sqrt(MU_OUTER / rc);
    expect(whole.dv[i * spec.tof.n + j]).toBeCloseTo(dep + arr, 4);
  });

  it('has its minimum at the Hohmann transfer on the circular coplanar system', () => {
    const w = outerWorld();
    const spec = specFor(w);
    const grid = porkchopRows(spec, 0, spec.dep.n);
    const h = hohmann(MU_STAR, PLANET_A, OUTER_A);
    const ej = ejection(MU_PLANET, PLANET_RADIUS + 300, Math.abs(h.dv1), Infinity);
    const rc = OUTER_RADIUS + 300;
    const cap = Math.sqrt(h.dv2 ** 2 + (2 * MU_OUTER) / rc) - Math.sqrt(MU_OUTER / rc);
    expect(grid.min!.dv / (ej.dv + cap)).toBeCloseTo(1, 1);
    expect(Math.abs(grid.min!.dv - (ej.dv + cap)) / (ej.dv + cap)).toBeLessThan(0.02);
    const [win] = nextWindows(w, 'ship-1', 1);
    const at = nearestCell(spec, win!.tDep, win!.tof);
    // Within a few cells of the Hohmann window (the grid steps are ~16 d and ~6 d).
    expect(Math.abs(at.i - grid.min!.i)).toBeLessThanOrEqual(3);
    expect(Math.abs(at.j - grid.min!.j)).toBeLessThanOrEqual(6);
  });

  it('cheapestNear picks the cheapest cell within a few rows of a departure', () => {
    const spec = specFor();
    const grid = porkchopRows(spec, 0, spec.dep.n);
    const { tDep } = cellTimes(spec, grid.min!.i + 3, 0);
    expect(cheapestNear(grid, spec, tDep)).toEqual({ i: grid.min!.i, j: grid.min!.j });
    const far = cheapestNear(grid, spec, cellTimes(spec, grid.min!.i + 40, 0).tDep, 2)!;
    expect(Math.abs(far.i - (grid.min!.i + 40))).toBeLessThanOrEqual(2);
  });

  it('marks cells too soon, past the prediction, and out of the parking plane', () => {
    const w = outerWorld();
    const p = defaultPorkchopParams(w, 'ship-1');
    const early = porkchopSpec(w, 'ship-1', { ...p, depFrom: 0, depTo: p.depTo });
    if ('error' in early) throw new Error(early.error);
    const g = porkchopRows(early, 0, early.dep.n);
    expect(g.reason[0]).toBe(4);
    expect(Number.isNaN(g.dv[0]!)).toBe(true);
    const late = porkchopSpec(w, 'ship-1', { ...p, depFrom: p.depFrom, depTo: 30 * 365 * DAY });
    if ('error' in late) throw new Error(late.error);
    const gl = porkchopRows(late, late.dep.n - 1, late.dep.n);
    expect([...gl.reason].every((r) => r === 2)).toBe(true);
    // A polar parking orbit: departures whose v∞ is far from its plane are refused; the
    // coplanar one has none.
    expect([...g.reason].some((r) => r === 3)).toBe(false);
    const polar = planningWorld([circular(300, Math.PI / 2)], 0, 1.2);
    setTarget(polar, 'ship-1', { kind: 'body', id: 'outer' });
    const sp = porkchopSpec(polar, 'ship-1', defaultPorkchopParams(polar, 'ship-1'));
    if ('error' in sp) throw new Error(sp.error);
    const gp = porkchopRows(sp, 0, sp.dep.n);
    expect([...gp.reason].filter((r) => r === 3).length).toBeGreaterThan(gp.reason.length / 20);
  });

  it('a same-parent case: LEO → the moon', () => {
    const w = planningWorld([circular(300)], 2);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const spec = specFor(w);
    expect(spec.case).toBe('same-parent');
    const g = porkchopRows(spec, 0, spec.dep.n);
    // Around 3.1 km/s to leave plus about 0.8 km/s to capture.
    expect(g.min!.dv).toBeGreaterThan(3.5);
    expect(g.min!.dv).toBeLessThan(4.5);
  });
});

describe('the porkchop spec and defaults (S8-15, S8-16)', () => {
  it('survives structuredClone and gives the same grid after it', () => {
    const spec = specFor();
    const copy = structuredClone(spec);
    expect(porkchopRows(copy, 10, 14).dv).toEqual(porkchopRows(spec, 10, 14).dv);
  });

  it('spans two synodic periods and 0.4–1.6 × the Hohmann time of flight', () => {
    const w = outerWorld();
    const p = defaultPorkchopParams(w, 'ship-1');
    const syn = synodicPeriod(MU_STAR, PLANET_A, OUTER_A);
    const h = hohmann(MU_STAR, PLANET_A, OUTER_A);
    expect((p.depTo - p.depFrom) / syn).toBeCloseTo(2, 1);
    expect(p.tofMin / h.tof).toBeCloseTo(0.4, 2);
    expect(p.tofMax / h.tof).toBeCloseTo(1.6, 2);
    expect(p).toMatchObject({ capture: true, periapsis: 300, pick: null });
  });

  it('lists the next three windows, one synodic period apart', () => {
    const w = outerWorld();
    const ws = nextWindows(w, 'ship-1', 3);
    const syn = synodicPeriod(MU_STAR, PLANET_A, OUTER_A);
    expect(ws).toHaveLength(3);
    expect((ws[1]!.tDep - ws[0]!.tDep) / syn).toBeCloseTo(1, 1);
    expect((ws[2]!.tDep - ws[1]!.tDep) / syn).toBeCloseTo(1, 1);
  });

  it('refuses without a target, or with empty ranges', () => {
    const w = planningWorld([circular(300)]);
    const p = defaultPorkchopParams(w, 'ship-1');
    expect(porkchopSpec(w, 'ship-1', p)).toEqual({ error: 'Needs a target' });
    const o = outerWorld();
    const q = defaultPorkchopParams(o, 'ship-1');
    expect(porkchopSpec(o, 'ship-1', { ...q, depTo: q.depFrom })).toMatchObject({ error: /empty/ });
  });
});
