/**
 * The porkchop planner (decisions S8-15 and S8-16 in planning/archive/sprint-8.md): total Δv by departure
 * date and time of flight, one Lambert solve per cell (M = 0, prograde).
 *
 * `porkchopSpec` reduces the world, on the main thread, to the plain data a cell needs: the body
 * system, the case (same parent, or ejection from a parking orbit), the mover (the ship's path, or
 * its parent body), the target (a body, or a ship's path), the parking orbit, the capture and the
 * axes. `porkchopRows` fills rows of the grid from that alone, so the job worker can run it; the
 * result doesn't depend on how the rows are split. A cell's value is the Δv the ship would spend:
 * the departure burn on the ship's path (same parent) or the ejection from the parking orbit, plus
 * the capture into a circular orbit at the arrival periapsis (a body with an SOI) or the velocity
 * match (a ship or a minor body); 0 for the arrival with capture off. No refinement: picking a cell
 * runs the refined Lambert transfer (S8-17).
 */

import { cross, norm, sub, vec3, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, type StateVector } from '../../foundation/orbital/elements';
import { lambertInto } from '../../foundation/orbital/lambert';
import { bodyStateIn, changeFrame, type BodyId, type BodySystem } from '../../model/system/body';
import { MIN_NODE_LEAD } from '../../model/sim/maneuver';
import type { ShipId } from '../../model/sim/ship';
import { segmentStart, segmentStateAt, type Segment } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { defaultArrivalAltitude } from './aim';
import { unit } from './burn';
import { hasSoi, isError, shipStart } from './context';
import { ejectionCost } from './ejection';
import { ejection, hohmann, synodicPeriod } from './hohmann';
import { lambertCase } from './lambertTransfer';
import { startSegment } from './path';
import { hohmannSetup, windowFrom } from './transfer';
import type { ToolParams } from './types';

export const PORKCHOP_DEP_CELLS = 96;
export const PORKCHOP_TOF_CELLS = 64;
/** Departure rows per job chunk (S8-19). */
export const PORKCHOP_CHUNK_ROWS = 8;

/** Why a cell has no value (S8-15). */
export const CELL_REASONS = [
  'ok',
  'No transfer',
  'Past the prediction',
  'Out of the parking plane',
  'Too soon to leave',
] as const;
export type CellReason = 0 | 1 | 2 | 3 | 4;

export type PorkchopParams = Extract<ToolParams, { tool: 'porkchop' }>;

/** A path or a body, as plain data the worker can evaluate. */
export type Mover = { kind: 'segments'; segments: Segment[] } | { kind: 'body'; id: BodyId };

/** Plain data only: structured-clonable, with no World (S8-15). */
export interface PorkchopSpec {
  system: BodySystem;
  case: 'same-parent' | 'ejection';
  /** The frame the Lambert arcs are solved in. */
  centralId: BodyId;
  mover: Mover;
  target: Mover;
  /** μ and radius of a target with an SOI, for the capture; null for a ship or minor body. */
  targetSoi: { mu: number; radius: number } | null;
  /** The ejection's parking orbit. */
  parking: { mu: number; rp: number; vPark: number; normal: Vec3 } | null;
  capture: boolean;
  /** The capture's circular orbit radius, km. */
  periapsisRadius: number;
  /** The earliest departure a cell can have (now + lead, plus the escape for an ejection). */
  tMin: number;
  /** The latest departure (the parking path's end for an ejection). */
  tMax: number;
  dep: { from: number; to: number; n: number };
  tof: { min: number; max: number; n: number };
}

export interface PorkchopGrid {
  /** dep-major: value[i * tof.n + j], km/s; NaN where reason ≠ 0. */
  dv: Float32Array;
  dvDep: Float32Array;
  reason: Uint8Array;
  /** The first row these arrays hold (chunks), 0 for a whole grid. */
  i0: number;
  min: { i: number; j: number; dv: number } | null;
}

/** The departure and arrival times of cell (i, j). */
export function cellTimes(
  spec: PorkchopSpec,
  i: number,
  j: number,
): { tDep: number; tArr: number } {
  const { dep, tof } = spec;
  const tDep = dep.from + (dep.n > 1 ? (i * (dep.to - dep.from)) / (dep.n - 1) : 0);
  const t = tof.min + (tof.n > 1 ? (j * (tof.max - tof.min)) / (tof.n - 1) : 0);
  return { tDep, tArr: tDep + t };
}

/** A path's state at t in frame `frameId`, or null if t is outside it. */
function pathStateIn(
  sys: BodySystem,
  segments: readonly Segment[],
  frameId: BodyId,
  t: number,
  onlyIn?: BodyId,
): StateVector | null {
  for (let k = segments.length - 1; k >= 0; k--) {
    const seg = segments[k]!;
    if (seg.tStart <= t && t <= seg.tEnd) {
      if (onlyIn !== undefined && seg.parentId !== onlyIn) return null;
      return changeFrame(sys, segmentStateAt(sys, seg, t), seg.parentId, frameId, t);
    }
  }
  return null;
}

function stateOf(
  sys: BodySystem,
  centralId: BodyId,
  m: Mover,
  t: number,
  onlyIn?: BodyId,
): StateVector | null {
  return m.kind === 'body'
    ? bodyStateIn(sys, m.id, centralId, t)
    : pathStateIn(sys, m.segments, centralId, t, onlyIn);
}

/** Rows i0 … i1 − 1 of the grid (S8-15). Pure: the worker's chunk. */
export function porkchopRows(spec: PorkchopSpec, i0: number, i1: number): PorkchopGrid {
  const nT = spec.tof.n;
  const rows = Math.max(0, i1 - i0);
  const dv = new Float32Array(rows * nT).fill(NaN);
  const dvDep = new Float32Array(rows * nT).fill(NaN);
  const reason = new Uint8Array(rows * nT);
  const mu = spec.system.bodies[spec.centralId]!.mu;
  const v1 = vec3(0, 0, 0);
  const v2 = vec3(0, 0, 0);
  const sameIn = spec.case === 'same-parent' ? spec.centralId : undefined;
  for (let i = i0; i < i1; i++) {
    const { tDep } = cellTimes(spec, i, 0);
    const row = (i - i0) * nT;
    const tooSoon = tDep < spec.tMin;
    const late = tDep > spec.tMax;
    const m =
      tooSoon || late ? null : stateOf(spec.system, spec.centralId, spec.mover, tDep, sameIn);
    const h = m ? unit(cross(m.r, m.v)) : null;
    for (let j = 0; j < nT; j++) {
      const k = row + j;
      if (tooSoon) {
        reason[k] = 4;
        continue;
      }
      if (!m || !h) {
        reason[k] = 2;
        continue;
      }
      const { tArr } = cellTimes(spec, i, j);
      const t = stateOf(spec.system, spec.centralId, spec.target, tArr);
      if (!t) {
        reason[k] = 2;
        continue;
      }
      if (!lambertInto(mu, m.r, t.r, tArr - tDep, h, v1, v2)) {
        reason[k] = 1;
        continue;
      }
      let dep: number;
      if (spec.parking) {
        const p = spec.parking;
        const cost = ejectionCost(p.mu, p.rp, p.vPark, p.normal, sub(v1, m.v));
        if (cost === null) {
          reason[k] = 3;
          continue;
        }
        dep = cost;
      } else {
        dep = norm(sub(v1, m.v));
      }
      let arr = 0;
      if (spec.capture) {
        const rel = norm(sub(v2, t.v));
        if (spec.targetSoi) {
          const { mu: mt } = spec.targetSoi;
          const rc = spec.periapsisRadius;
          arr = Math.sqrt(rel * rel + (2 * mt) / rc) - Math.sqrt(mt / rc);
        } else {
          arr = rel;
        }
      }
      dvDep[k] = dep;
      dv[k] = dep + arr;
    }
  }
  return { dv, dvDep, reason, i0, min: minOf(dv, i0, nT) };
}

function minOf(dv: Float32Array, i0: number, nT: number): PorkchopGrid['min'] {
  let best: PorkchopGrid['min'] = null;
  for (let k = 0; k < dv.length; k++) {
    const v = dv[k]!;
    if (Number.isFinite(v) && (!best || v < best.dv)) {
      best = { i: i0 + Math.floor(k / nT), j: k % nT, dv: v };
    }
  }
  return best;
}

/** The chunks merged into the whole grid (S8-19), in row order whatever their order. */
export function mergeRows(spec: PorkchopSpec, parts: readonly PorkchopGrid[]): PorkchopGrid {
  const nT = spec.tof.n;
  const size = spec.dep.n * nT;
  const dv = new Float32Array(size).fill(NaN);
  const dvDep = new Float32Array(size).fill(NaN);
  const reason = new Uint8Array(size);
  for (const p of parts) {
    dv.set(p.dv, p.i0 * nT);
    dvDep.set(p.dvDep, p.i0 * nT);
    reason.set(p.reason, p.i0 * nT);
  }
  return { dv, dvDep, reason, i0: 0, min: minOf(dv, 0, nT) };
}

/** The job's chunks: PORKCHOP_CHUNK_ROWS departure rows each. */
export const porkchopChunks = (spec: PorkchopSpec): number =>
  Math.ceil(spec.dep.n / PORKCHOP_CHUNK_ROWS);
export const porkchopChunk = (spec: PorkchopSpec, c: number): PorkchopGrid =>
  porkchopRows(spec, c * PORKCHOP_CHUNK_ROWS, Math.min(spec.dep.n, (c + 1) * PORKCHOP_CHUNK_ROWS));

/** What the porkchop knows of the case at the plan start, or why it can't run. */
interface Setup {
  spec: Omit<PorkchopSpec, 'dep' | 'tof' | 'capture' | 'periapsisRadius'>;
  /** The radii and μ for the default axes. */
  mu: number;
  r1: number;
  r2: number;
  /** The parking orbit's period, or 0. */
  parkPeriod: number;
  targetRadius: number;
  targetAtmosphere: number;
}

function setup(world: World, shipId: ShipId): Setup | { error: string } {
  const ref = world.ships[shipId]?.target;
  if (!ref) return { error: 'Needs a target' };
  const start = shipStart(world, shipId);
  if (isError(start)) return start;
  const seg = startSegment(start);
  if (!seg) return { error: 'That is past the end of the prediction' };
  const sys = world.system;
  const t0 = Math.max(start.tFrom, seg.tStart, world.clock.t);
  const which = lambertCase(world, ref, seg.parentId, t0);
  if (isError(which)) return which;
  const C = which.centralId;
  const mu = sys.bodies[C]!.mu;
  const target: Mover =
    ref.kind === 'body'
      ? { kind: 'body', id: ref.id }
      : { kind: 'segments', segments: world.derived.trajectories[ref.id]?.segments ?? [] };
  const soi = hasSoi(world, ref);
  const tBody = ref.kind === 'body' ? sys.bodies[ref.id]! : null;
  const end = start.segments.at(-1)?.tEnd ?? t0;
  let mover: Mover;
  let parking: PorkchopSpec['parking'] = null;
  let parkPeriod = 0;
  let tMin = t0 + MIN_NODE_LEAD;
  let tMax = end;
  let m0: StateVector;
  if (which.kind === 'same-parent') {
    mover = { kind: 'segments', segments: start.segments.slice() };
    m0 = pathStateIn(sys, start.segments, C, t0)!;
  } else {
    const P = which.parentId;
    const pb = sys.bodies[P]!;
    const s = segmentStateAt(sys, seg, t0);
    const el = elementsFromState(pb.mu, s);
    if (!(el.e < 1)) return { error: `An ejection needs a closed orbit around ${pb.name}` };
    parkPeriod = 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / pb.mu);
    parking = { mu: pb.mu, rp: norm(s.r), vPark: norm(s.v), normal: unit(cross(s.r, s.v)) };
    mover = { kind: 'body', id: P };
    m0 = bodyStateIn(sys, P, C, t0);
    const tg = stateOf(sys, C, target, t0);
    const vEst = tg ? Math.abs(hohmann(mu, norm(m0.r), norm(tg.r)).dv1) : 3;
    const escape = ejection(pb.mu, parking.rp, vEst, pb.soiRadius ?? Infinity).tToSoi;
    tMin += parkPeriod + (Number.isFinite(escape) ? escape : 0);
    tMax = seg.tEnd + (Number.isFinite(escape) ? escape : 0);
  }
  const tg0 = stateOf(sys, C, target, t0);
  if (!tg0) return { error: 'The target is not predicted then' };
  return {
    spec: {
      system: sys,
      case: which.kind,
      centralId: C,
      mover,
      target,
      targetSoi: soi && tBody ? { mu: tBody.mu, radius: tBody.radius } : null,
      parking,
      tMin,
      tMax: Math.min(tMax, end),
    },
    mu,
    r1: norm(m0.r),
    r2: norm(tg0.r),
    parkPeriod,
    targetRadius: tBody?.radius ?? 0,
    targetAtmosphere: tBody?.atmosphereHeight ?? 0,
  };
}

/** The porkchop's spec for the ship and params, or why it can't run (S8-15). */
export function porkchopSpec(
  world: World,
  shipId: ShipId,
  p: PorkchopParams,
): PorkchopSpec | { error: string } {
  const s = setup(world, shipId);
  if (isError(s)) return s;
  if (!(p.depTo > p.depFrom)) return { error: 'The departure range is empty' };
  if (!(p.tofMax > p.tofMin && p.tofMin > 0)) return { error: 'The time-of-flight range is empty' };
  return {
    ...s.spec,
    capture: p.capture,
    periapsisRadius: s.targetRadius + p.periapsis,
    dep: { from: p.depFrom, to: p.depTo, n: PORKCHOP_DEP_CELLS },
    tof: { min: p.tofMin, max: p.tofMax, n: PORKCHOP_TOF_CELLS },
  };
}

/**
 * The porkchop's opening params (S8-16): departures from the earliest one over two synodic
 * periods (capped at the prediction), times of flight 0.4–1.6 × the Hohmann time between the
 * current radii, capture on at the default arrival periapsis, no cell picked.
 */
export function defaultPorkchopParams(world: World, shipId: ShipId): PorkchopParams {
  const s = setup(world, shipId);
  const t = world.clock.t;
  if (isError(s)) {
    return {
      tool: 'porkchop',
      depFrom: t + 3600,
      depTo: t + 30 * 86_400,
      tofMin: 86_400,
      tofMax: 10 * 86_400,
      capture: true,
      periapsis: 300,
      pick: null,
    };
  }
  const syn = synodicPeriod(s.mu, s.r1, s.r2);
  const tof = hohmann(s.mu, s.r1, s.r2).tof;
  const span = Number.isFinite(syn) ? 2 * syn : 4 * tof;
  const depFrom = s.spec.tMin;
  return {
    tool: 'porkchop',
    depFrom,
    depTo: Math.max(depFrom + 3600, Math.min(depFrom + span, s.spec.tMax)),
    tofMin: 0.4 * tof,
    tofMax: 1.6 * tof,
    capture: true,
    periapsis: s.spec.targetSoi
      ? defaultArrivalAltitude({ atmosphereHeight: s.targetAtmosphere })
      : 300,
    pick: null,
  };
}

/**
 * The next n Hohmann windows (S8-17): sprint 7's window search, restarted half a synodic period
 * after each; with the Hohmann Δv estimate (departure or ejection, plus arrival). Empty where
 * Hohmann doesn't apply (an eccentric parking orbit, say).
 */
export function nextWindows(
  world: World,
  shipId: ShipId,
  n: number,
): { tDep: number; tof: number; dv: number }[] {
  const h = hohmannSetup(world, shipId);
  if (isError(h)) return [];
  const out: { tDep: number; tof: number; dv: number }[] = [];
  let after = -Infinity;
  for (let k = 0; k < n; k++) {
    const win = windowFrom(h, after);
    if (!win) break;
    const hm = hohmann(h.mu, win.r1, win.r2);
    let dep = Math.abs(hm.dv1);
    if (h.which.kind === 'ejection') {
      const pb = world.system.bodies[h.seg.parentId]!;
      const rp = norm(segmentStart(h.seg).r);
      dep = ejection(pb.mu, rp, Math.abs(hm.dv1), pb.soiRadius ?? Infinity).dv;
    }
    out.push({ tDep: win.tDep, tof: win.tof, dv: dep + Math.abs(hm.dv2) });
    after = win.tDep + h.syn / 2;
  }
  return out;
}

/** The cell nearest a departure and time of flight. */
export function nearestCell(
  spec: PorkchopSpec,
  tDep: number,
  tof: number,
): { i: number; j: number } {
  const { dep, tof: T } = spec;
  const i = Math.round(((tDep - dep.from) / (dep.to - dep.from)) * (dep.n - 1));
  const j = Math.round(((tof - T.min) / (T.max - T.min)) * (T.n - 1));
  return { i: Math.max(0, Math.min(dep.n - 1, i)), j: Math.max(0, Math.min(T.n - 1, j)) };
}

/**
 * The cheapest cell within `rows` departure rows of tDep, over every time of flight: a window's
 * Hohmann cell sits on the 180° ridge, where an inclined target makes the transfer costly, so a
 * window link picks the best transfer around it instead (S8-17). Null if none has a value.
 */
export function cheapestNear(
  grid: PorkchopGrid,
  spec: PorkchopSpec,
  tDep: number,
  rows = 6,
): { i: number; j: number } | null {
  const c = nearestCell(spec, tDep, spec.tof.min);
  let best: { i: number; j: number; dv: number } | null = null;
  for (let i = Math.max(0, c.i - rows); i <= Math.min(spec.dep.n - 1, c.i + rows); i++) {
    for (let j = 0; j < spec.tof.n; j++) {
      const v = grid.dv[i * spec.tof.n + j]!;
      if (Number.isFinite(v) && (!best || v < best.dv)) best = { i, j, dv: v };
    }
  }
  return best && { i: best.i, j: best.j };
}
