/**
 * The rendezvous tools (decisions S9-16 to S9-19 in planning/archive/sprint-9.md): Match velocity at
 * closest approach, Fine-tune closest approach and Intercept target.
 *
 * They need a ship or a minor body as the target, the ship flying, and the target around the
 * body the plan start is around (S9-2). The approaches come from the proximity search
 * (`sim/proximity.ts` `approachesOn`) on the path after the plan, or on a path through a tool's
 * nodes: distances are from the surface for a minor body (and for a stack anchored to one),
 * clamped at 0, so a path through a minor body is allowed (S9-3).
 */

import { add, cross, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, type StateVector } from '../../foundation/orbital/elements';
import { lambert } from '../../foundation/orbital/lambert';
import type { BodyId } from '../../model/system/body';
import { MIN_NODE_LEAD } from '../../model/sim/maneuver';
import {
  approachesOn,
  RENDEZVOUS_RANGE,
  RENDEZVOUS_SPEED,
  targetObject,
  type ApproachInfo,
  type ProxRef,
} from '../../model/sim/proximity';
import type { ShipId } from '../../model/sim/ship';
import { stackRoot } from '../../model/sim/stack';
import { targetName, targetPoint, targetStateIn } from '../../model/sim/target';
import type { Segment } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { toPlannedNode, unit } from './burn';
import { isError, pathWith, shipStart } from './context';
import { lambertTransfer, newtonStep } from './lambertTransfer';
import { burnTime, startSegment, stateOnPath, type PlanStart } from './path';
import { cellTimes, porkchopRows, porkchopSpec, type PorkchopSpec } from './porkchop';
import { synodicPeriod } from './hohmann';
import { velocityGoal } from './finite';
import {
  emptyInfo,
  toolError,
  type BurnGoal,
  type PlannedNode,
  type ToolParams,
  type ToolSolution,
} from './types';

export type MatchVelocityParams = Extract<ToolParams, { tool: 'match-velocity' }>;
export type FineTuneParams = Extract<ToolParams, { tool: 'fine-tune' }>;
export type InterceptTargetParams = Extract<ToolParams, { tool: 'intercept-target' }>;

/** Fine-tune's default approach distance, km (S9-18). */
export const FINE_TUNE_DISTANCE = 0.2;
/** Newton passes of Fine-tune (S9-18). */
export const FINE_TUNE_PASSES = 6;
/** Fine-tune stops when the remaining miss is under this, km (1 m). */
export const FINE_TUNE_TOL = 1e-3;
/** The least time between a correction and its approach, s (S9-18). */
export const FINE_TUNE_MIN_LEAD = 60;
/** Intercept target's grid (S9-19). */
export const INTERCEPT_DEP_CELLS = 48;
export const INTERCEPT_TOF_CELLS = 32;
/** The longest default departure range, s (S9-19). */
const MAX_DEP_WITHIN = 30 * 86_400;
/** The Jacobian's finite-difference step, km/s (1 mm/s, as S8-9). */
const FD_STEP = 1e-6;
/** A miss below this has no direction of its own, km (1 m): the aim uses the radial. */
const NO_DIRECTION = 1e-3;

/** What the rendezvous tools share: the ship's start, the target object and its parent. */
export interface RendezvousSetup {
  start: PlanStart;
  /** The target as a proximity object (a ship's stack root, or a minor body). */
  obj: ProxRef;
  name: string;
  /** The body both are around at the plan start. */
  parentId: BodyId;
  /** The target's surface radius the distances are measured from, km. */
  surface: number;
}

const sameSoiText = (name: string, around: string) =>
  `Rendezvous tools need the target in the same SOI (${name} is around ${around})`;

/** The S9-16 checks: a ship or minor-body target in the plan start's SOI, the ship flying. */
export function rendezvousSetup(world: World, shipId: ShipId): RendezvousSetup | { error: string } {
  const ref = world.ships[shipId]?.target;
  if (!ref) return { error: 'Needs a target' };
  const start = shipStart(world, shipId);
  if (isError(start)) return start;
  const name = targetName(world, ref) ?? ref.id;
  const obj = targetObject(world, shipId);
  if (!obj) return { error: `Rendezvous tools need a ship or a minor body as the target` };
  if (obj.kind === 'ship' && obj.id === stackRoot(world, shipId).id) {
    return { error: `${name} is in this ship’s stack` };
  }
  const seg = startSegment(start);
  if (!seg) return { error: 'That is past the end of the prediction' };
  const t0 = Math.max(start.tFrom, seg.tStart, world.clock.t);
  const tp = targetPoint(world, obj, t0);
  if (!tp) return { error: `${name} is not predicted then` };
  if (tp.parentId !== seg.parentId) {
    return { error: sameSoiText(name, world.system.bodies[tp.parentId]?.name ?? tp.parentId) };
  }
  return { start, obj, name, parentId: seg.parentId, surface: surfaceOf(world, obj) };
}

/** The radius an object's distances are measured from: a minor body's, or an anchor's. */
function surfaceOf(world: World, obj: ProxRef): number {
  if (obj.kind === 'body') return world.system.bodies[obj.id]?.radius ?? 0;
  const ship = world.ships[obj.id];
  const anchor = ship?.status === 'anchored' ? ship.anchoredTo : null;
  return anchor !== null && anchor !== undefined ? (world.system.bodies[anchor]?.radius ?? 0) : 0;
}

/**
 * The closest approaches to the ship's target on a path (S9-16): the path after the plan by
 * default, or a path through a tool's nodes; from t0 (default the plan start). Empty without a
 * ship or minor-body target.
 */
export function approachesOnPath(
  world: World,
  shipId: ShipId,
  path?: readonly Segment[],
  t0?: number,
): ApproachInfo[] {
  const obj = targetObject(world, shipId);
  if (!obj) return [];
  const start = shipStart(world, shipId);
  if (isError(start)) return [];
  return approachesOn(world, path ?? start.segments, obj, t0 ?? start.tFrom);
}

/** The approach the params choose: the first, or the one with the smallest distance. */
function chosen(list: readonly ApproachInfo[], which: 'next' | 'closest'): ApproachInfo | null {
  if (list.length === 0) return null;
  if (which === 'next') return list[0]!;
  return list.reduce((best, a) => (a.distance < best.distance ? a : best));
}

const noApproach = (name: string) => `No closest approach to ${name} ahead on the path`;

/** `12.4 km`, or `340 m` below 1 km. */
const distanceText = (km: number) =>
  km >= 1 ? `${km.toFixed(1)} km` : `${Math.round(km * 1000)} m`;

/** The ship's and the target's states at t in frame P on a path, or null. */
function pairStates(
  world: World,
  path: readonly Segment[],
  obj: ProxRef,
  t: number,
): { parentId: BodyId; ship: StateVector; target: StateVector } | null {
  const at = stateOnPath(world, path, t);
  if (!at) return null;
  const target = targetStateIn(world, obj, at.parentId, t);
  return target ? { parentId: at.parentId, ship: at.state, target } : null;
}

const dvNorm = (n: PlannedNode) => Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial);

// ---- Match velocity (S9-17) --------------------------------------------------------------------

export function matchVelocity(world: World, shipId: ShipId, p: MatchVelocityParams): ToolSolution {
  const s = rendezvousSetup(world, shipId);
  if (isError(s)) return toolError(s.error);
  if (!(Number.isFinite(p.lead) && p.lead >= 0)) return toolError('The lead must be positive');
  const ca = chosen(approachesOnPath(world, shipId), p.approach);
  if (!ca) return toolError(noApproach(s.name));
  const t = ca.t - p.lead;
  if (t < world.clock.t + MIN_NODE_LEAD) return toolError('The burn must be in the future');
  if (t < s.start.tFrom) return toolError('The burn must be after the plan’s last node');
  const at = pairStates(world, s.start.segments, s.obj, t);
  if (!at) return toolError('That is past the end of the prediction');
  const dv = sub(at.target.v, at.ship.v);
  const node = toPlannedNode(world.system, at.parentId, t, at.ship, dv, 'Match velocity');
  const info = emptyInfo();
  info.readouts.push(
    { key: 'Closest approach', value: ca.t, unit: 'date' },
    { key: 'Approach distance', value: ca.distance, unit: 'm' },
    { key: 'Relative speed', value: ca.speed, unit: 'm/s' },
    { key: 'Δv match', value: dvNorm(node), unit: 'km/s' },
  );
  // The pair's state just after the burn, on the path through it (S9-17).
  const after = pairStates(world, pathWith(world, shipId, [node]), s.obj, t);
  const inRange =
    after !== null &&
    Math.max(0, norm(sub(after.target.r, after.ship.r)) - s.surface) <= RENDEZVOUS_RANGE &&
    norm(sub(after.target.v, after.ship.v)) <= RENDEZVOUS_SPEED;
  info.readouts.push({ key: 'Rendezvous after the burn', value: inRange ? 1 : 0, unit: 'check' });
  if (ca.distance > RENDEZVOUS_RANGE) {
    info.warnings.push(
      `Closest approach ${distanceText(ca.distance)}: use Fine-tune closest approach first`,
    );
  }
  // Its finite burn ends at rest relative to the target (S11-18).
  return { ok: true, nodes: [node], info, goals: [velocityGoal(world, s.obj)] };
}

// ---- Fine-tune (S9-18) -------------------------------------------------------------------------

/** The approach on a path nearest tNear, around parentId, after tFrom. */
function approachNear(
  world: World,
  shipId: ShipId,
  path: readonly Segment[],
  tFrom: number,
  tNear: number,
  parentId: BodyId,
): ApproachInfo | null {
  let best: ApproachInfo | null = null;
  for (const a of approachesOnPath(world, shipId, path, tFrom)) {
    if (a.parentId !== parentId) continue;
    if (!best || Math.abs(a.t - tNear) < Math.abs(best.t - tNear)) best = a;
  }
  return best;
}

/** The aim at t: the target's position plus (surface + distance) along the miss direction. */
function aimAt(ship: Vec3, target: Vec3, offset: number): { aim: Vec3; miss: Vec3 } {
  const miss = sub(ship, target);
  const dir = norm(miss) > NO_DIRECTION ? unit(miss) : unit(target);
  return { aim: add(target, scale(dir, offset)), miss };
}

/** The cheapest Lambert burn from the pre-burn state to r2 in tof, as many revolutions as fit. */
function lambertGuess(mu: number, pre: StateVector, r2: Vec3, tof: number): Vec3 | null {
  const el = elementsFromState(mu, pre);
  const period = el.e < 1 ? 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / mu) : 0;
  const maxRevs = period > 0 ? Math.min(3, Math.floor(tof / period)) : 0;
  const h = unit(cross(pre.r, pre.v));
  let best: Vec3 | null = null;
  for (const sol of lambert(mu, pre.r, r2, tof, { maxRevs, normal: h })) {
    const dv = sub(sol.v1, pre.v);
    if (!best || norm(dv) < norm(best)) best = dv;
  }
  return best;
}

export function fineTune(world: World, shipId: ShipId, p: FineTuneParams): ToolSolution {
  const s = rendezvousSetup(world, shipId);
  if (isError(s)) return toolError(s.error);
  if (!(Number.isFinite(p.distance) && p.distance >= 0)) {
    return toolError('The distance must be zero or more');
  }
  const ca0 = chosen(approachesOnPath(world, shipId), p.approach);
  if (!ca0) return toolError(noApproach(s.name));
  const b = burnTime(world, s.start, p.when);
  if (isError(b)) return toolError(b.error);
  const t = b.t;
  if (t > ca0.t - FINE_TUNE_MIN_LEAD) {
    return toolError('The correction must be at least a minute before the closest approach');
  }
  const pre = stateOnPath(world, s.start.segments, t);
  if (!pre) return toolError('That is past the end of the prediction');
  const P = ca0.parentId;
  if (pre.parentId !== P) {
    return toolError('The correction must be around the body the approach is around');
  }
  const sys = world.system;
  const mu = sys.bodies[P]!.mu;
  const offset = s.surface + p.distance;

  // The aim at the approach on the path after the plan, and the Lambert first guess (S9-18).
  const base = pairStates(world, s.start.segments, s.obj, ca0.t);
  if (!base) return toolError('That is past the end of the prediction');
  let tca = ca0.t;
  let aim = aimAt(base.ship.r, base.target.r, offset).aim;
  const zero = toPlannedNode(sys, P, t, pre.state, { x: 0, y: 0, z: 0 }, 'Correction');
  const guess = lambertGuess(mu, pre.state, aim, tca - t);
  const residual = (n: PlannedNode, at: number, to: Vec3): Vec3 | null => {
    const st = pairStates(world, pathWith(world, shipId, [n]), s.obj, at);
    return st && st.parentId === P ? sub(st.ship.r, to) : null;
  };
  // Lambert, unless it is worse than no burn at all (a long coast, an orbit it can't follow).
  let node = zero;
  let f = residual(zero, tca, aim);
  if (guess) {
    const g = toPlannedNode(sys, P, t, pre.state, guess, 'Correction');
    const fg = residual(g, tca, aim);
    if (fg && (!f || norm(fg) < norm(f))) [node, f] = [g, fg];
  }
  if (!f) return toolError('The path does not reach the approach');

  const keys = ['prograde', 'normal', 'radial'] as const;
  for (let pass = 0; pass < FINE_TUNE_PASSES; pass++) {
    // The approach moves a little with each pass: search it again, and aim there.
    const path = pathWith(world, shipId, [node]);
    const ca = approachNear(world, shipId, path, t, tca, P);
    if (ca) tca = ca.t;
    const st = pairStates(world, path, s.obj, tca);
    if (!st) break;
    aim = aimAt(st.ship.r, st.target.r, offset).aim;
    f = sub(st.ship.r, aim);
    if (norm(f) < FINE_TUNE_TOL) break;
    const J: number[][] = [[], [], []];
    let ok = true;
    for (const [j, k] of keys.entries()) {
      const g = residual({ ...node, dv: { ...node.dv, [k]: node.dv[k] + FD_STEP } }, tca, aim);
      if (!g) {
        ok = false;
        break;
      }
      J[0]![j] = (g.x - f.x) / FD_STEP;
      J[1]![j] = (g.y - f.y) / FD_STEP;
      J[2]![j] = (g.z - f.z) / FD_STEP;
    }
    const dx = ok ? newtonStep(J, [f.x, f.y, f.z]) : null;
    if (!dx) break;
    node = {
      ...node,
      dv: {
        prograde: node.dv.prograde + dx[0]!,
        normal: node.dv.normal + dx[1]!,
        radial: node.dv.radial + dx[2]!,
      },
    };
  }

  const final = approachNear(world, shipId, pathWith(world, shipId, [node]), t, tca, P);
  if (!final) return toolError('The corrected path has no closest approach there');
  const remaining = Math.abs(final.distance - p.distance);
  const info = emptyInfo();
  info.readouts.push(
    { key: 'New approach distance', value: final.distance, unit: 'm' },
    { key: 'Closest approach', value: final.t, unit: 'date' },
    { key: 'Relative speed', value: final.speed, unit: 'm/s' },
    { key: 'Δv correction', value: dvNorm(node), unit: 'm/s' },
    { key: 'Remaining miss', value: remaining, unit: 'm' },
  );
  if (remaining > 0.01) {
    info.warnings.push(`The correction misses the distance by ${distanceText(remaining)}`);
  }
  // Its finite burn must give the same approach distance (S11-18), re-searched near tca.
  const goal: BurnGoal = {
    name: 'the approach distance',
    unit: 'km',
    tol: [FINE_TUNE_TOL],
    until: tca + Math.max(600, (tca - t) / 4),
    residual: (path) => {
      const a = approachNear(world, shipId, path, t, tca, P);
      return a ? [a.distance - p.distance] : null;
    },
  };
  return { ok: true, nodes: [node], info, goals: [goal] };
}

// ---- Intercept target (S9-19) ------------------------------------------------------------------

/** The ship's period at the plan start, or null for an open orbit. */
function startPeriod(world: World, s: RendezvousSetup): number | null {
  const seg = startSegment(s.start)!;
  const t0 = Math.max(s.start.tFrom, seg.tStart, world.clock.t);
  const at = stateOnPath(world, s.start.segments, t0);
  if (!at) return null;
  const mu = world.system.bodies[at.parentId]!.mu;
  const el = elementsFromState(mu, at.state);
  return el.e < 1 ? 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / mu) : null;
}

/**
 * Intercept target's opening params (S9-19): departures over one synodic period of the two
 * orbits (capped at 30 d), times of flight 0.2–1.5 × the ship's period, capture on.
 */
export function defaultInterceptTargetParams(world: World, shipId: ShipId): InterceptTargetParams {
  const out: InterceptTargetParams = {
    tool: 'intercept-target',
    depWithin: 86_400,
    tofMin: 0.2 * 5400,
    tofMax: 1.5 * 5400,
    capture: true,
  };
  const s = rendezvousSetup(world, shipId);
  if (isError(s)) return out;
  const period = startPeriod(world, s);
  const seg = startSegment(s.start)!;
  const t0 = Math.max(s.start.tFrom, seg.tStart, world.clock.t);
  const ship = stateOnPath(world, s.start.segments, t0);
  const tgt = targetStateIn(world, s.obj, s.parentId, t0);
  const mu = world.system.bodies[s.parentId]!.mu;
  const syn = ship && tgt ? synodicPeriod(mu, norm(ship.state.r), norm(tgt.r)) : Infinity;
  out.depWithin = Math.min(MAX_DEP_WITHIN, Number.isFinite(syn) ? syn : MAX_DEP_WITHIN);
  if (period) {
    out.tofMin = 0.2 * period;
    out.tofMax = 1.5 * period;
  }
  return out;
}

/** One cell's total Δv at (tDep, tof) with the grid's spec; NaN where it has no value. */
function cellDv(spec: PorkchopSpec, tDep: number, tof: number): number {
  const one: PorkchopSpec = {
    ...spec,
    dep: { from: tDep, to: tDep, n: 1 },
    tof: { min: tof, max: tof, n: 1 },
  };
  return porkchopRows(one, 0, 1).dv[0]!;
}

const GOLDEN = (Math.sqrt(5) - 1) / 2;

/** Golden-section search for the minimum of f on [a, b]; NaN counts as +∞. */
function golden(f: (x: number) => number, a: number, b: number, iters: number): number {
  const F = (x: number) => {
    const v = f(x);
    return Number.isFinite(v) ? v : Infinity;
  };
  let c = b - GOLDEN * (b - a);
  let d = a + GOLDEN * (b - a);
  let fc = F(c);
  let fd = F(d);
  for (let k = 0; k < iters; k++) {
    if (fc < fd) {
      [b, d, fd] = [d, c, fc];
      c = b - GOLDEN * (b - a);
      fc = F(c);
    } else {
      [a, c, fc] = [c, d, fd];
      d = a + GOLDEN * (b - a);
      fd = F(d);
    }
  }
  return fc < fd ? c : d;
}

const wrapTwoPi = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/**
 * Whether the M = 0 Lambert arc from the ship's path at tDep to the target at tDep + tof stays
 * above the parent's surface and atmosphere (the grid itself doesn't check: the cheapest same-SOI
 * arc in a low orbit often dives through the planet). Null without a valid setup.
 */
export function interceptClearance(
  world: World,
  shipId: ShipId,
): ((tDep: number, tof: number) => boolean) | null {
  const s = rendezvousSetup(world, shipId);
  if (isError(s)) return null;
  const parent = world.system.bodies[s.parentId]!;
  const rMin = parent.radius + parent.atmosphereHeight;
  const mu = parent.mu;
  return (tDep, tof) => {
    const dep = stateOnPath(world, s.start.segments, tDep);
    const tgt = targetStateIn(world, s.obj, s.parentId, tDep + tof);
    if (!dep || dep.parentId !== s.parentId || !tgt) return false;
    const h = unit(cross(dep.state.r, dep.state.v));
    const sol = lambert(mu, dep.state.r, tgt.r, tof, { normal: h })[0];
    if (!sol) return false;
    const el = elementsFromState(mu, { r: dep.state.r, v: sol.v1 });
    if (el.p / (1 + el.e) >= rMin) return true;
    // A low periapsis matters only if the arc passes it.
    const end = elementsFromState(mu, { r: tgt.r, v: sol.v2 });
    return wrapTwoPi(-el.nu) > wrapTwoPi(end.nu - el.nu);
  };
}

/**
 * The cheapest (tDep, tof) of the 48 × 32 grid whose arc clears the parent, refined by golden
 * sections around its cell, within the grid's ranges.
 */
export function cheapestIntercept(
  spec: PorkchopSpec,
  clears: (tDep: number, tof: number) => boolean,
): { tDep: number; tof: number } | null {
  const grid = porkchopRows(spec, 0, spec.dep.n);
  let cell: { i: number; j: number; dv: number } | null = null;
  for (let k = 0; k < grid.dv.length; k++) {
    const v = grid.dv[k]!;
    if (!Number.isFinite(v) || (cell && v >= cell.dv)) continue;
    const i = Math.floor(k / spec.tof.n);
    const j = k % spec.tof.n;
    const { tDep, tArr } = cellTimes(spec, i, j);
    if (clears(tDep, tArr - tDep)) cell = { i, j, dv: v };
  }
  if (!cell) return null;
  const cost = (tDep: number, tof: number) => {
    const v = cellDv(spec, tDep, tof);
    return Number.isFinite(v) && clears(tDep, tof) ? v : Infinity;
  };
  const { tDep: d0, tArr: a0 } = cellTimes(spec, cell.i, cell.j);
  const dStep = spec.dep.n > 1 ? (spec.dep.to - spec.dep.from) / (spec.dep.n - 1) : 0;
  const tStep = spec.tof.n > 1 ? (spec.tof.max - spec.tof.min) / (spec.tof.n - 1) : 0;
  let best = { tDep: d0, tof: a0 - d0 };
  let bestDv = cell.dv;
  const dLo = Math.max(spec.dep.from, d0 - dStep, spec.tMin);
  const dHi = Math.min(spec.dep.to, d0 + dStep);
  const tLo = Math.max(spec.tof.min, best.tof - tStep);
  const tHi = Math.min(spec.tof.max, best.tof + tStep);
  // Two-variable refinement: alternating golden sections over the cell's neighbourhood.
  let cur = { ...best };
  for (let round = 0; round < 3; round++) {
    if (tHi > tLo) cur.tof = golden((x) => cost(cur.tDep, x), tLo, tHi, 24);
    if (dHi > dLo) cur.tDep = golden((x) => cost(x, cur.tof), dLo, dHi, 24);
    const v = cost(cur.tDep, cur.tof);
    if (v < bestDv) {
      bestDv = v;
      best = { ...cur };
    } else {
      cur = { ...best };
    }
  }
  return best;
}

export function interceptTarget(
  world: World,
  shipId: ShipId,
  p: InterceptTargetParams,
): ToolSolution {
  const s = rendezvousSetup(world, shipId);
  if (isError(s)) return toolError(s.error);
  if (!(p.depWithin > MIN_NODE_LEAD)) return toolError('The departure range is empty');
  const from = s.start.tFrom + MIN_NODE_LEAD;
  const base = porkchopSpec(world, shipId, {
    tool: 'porkchop',
    depFrom: from,
    depTo: s.start.tFrom + p.depWithin,
    tofMin: p.tofMin,
    tofMax: p.tofMax,
    capture: p.capture,
    periapsis: 0,
    pick: null,
  });
  if (isError(base)) return toolError(base.error);
  // Same SOI only (S9-2): the ship's path and the target around one body.
  if (base.case !== 'same-parent') {
    const around = world.system.bodies[s.parentId]?.name ?? s.parentId;
    return toolError(`Intercept target works around one body only: ${around}`);
  }
  const spec: PorkchopSpec = {
    ...base,
    dep: { ...base.dep, n: INTERCEPT_DEP_CELLS },
    tof: { ...base.tof, n: INTERCEPT_TOF_CELLS },
  };
  const best = cheapestIntercept(spec, interceptClearance(world, shipId)!);
  if (!best) {
    return toolError('No intercept in that range: widen the departure or the time of flight');
  }
  const tArr = best.tDep + best.tof;
  const r = lambertTransfer(world, shipId, {
    tDep: best.tDep,
    tArr,
    revs: 0,
    branch: 'left',
    capture: p.capture,
    periapsis: 0,
  });
  if (!r.ok) return r;
  // The arrival's approach, on the path through the departure alone.
  const dep = r.nodes[0]!;
  const path = pathWith(world, shipId, [dep]);
  const ca = approachNear(world, shipId, path, dep.t, tArr, s.parentId);
  const st = ca ? null : pairStates(world, path, s.obj, tArr);
  const arrival = ca
    ? ca.distance
    : st
      ? Math.max(0, norm(sub(st.target.r, st.ship.r)) - s.surface)
      : null;
  if (arrival !== null)
    r.info.readouts.push({ key: 'Arrival distance', value: arrival, unit: 'm' });
  return r;
}
