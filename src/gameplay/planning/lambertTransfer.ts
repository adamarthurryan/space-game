/**
 * Lambert transfers (decisions S8-4 to S8-10 in planning/archive/sprint-8.md): the one implementation
 * behind Intercept at time and the porkchop's chosen cell.
 *
 * As Hohmann (decision 238), the case is decided at the departure: the target orbits the body the
 * ship's path is around then (same parent), or that body's parent (ejection). The Lambert arc runs
 * from the ship (same parent) or its parent body (ejection) at tDep to the aim point at tArr: the
 * target's centre for a ship or a minor body, or an offset giving the arrival periapsis for a body
 * with an SOI (S8-7). The departure burn is then refined on the patched-conic path by differential
 * correction, so the path reaches the aim point (S8-9). With capture, the arrival burn circularises
 * at the encounter's periapsis (a body with an SOI) or matches the target's velocity (S8-8).
 */

import { MIN_NODE_LEAD } from '../../model/sim/maneuver';
import { DEG } from '../../foundation/math/units';
import { add, cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import { lambert, lambertMinTof } from '../../foundation/orbital/lambert';
import { propagate } from '../../foundation/orbital/propagate';
import { bodyStateIn, type BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import { targetName, targetPoint, targetStateIn, type TargetRef } from '../../model/sim/target';
import { burnSegment, segmentStart, type Segment } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { aimOffset, bVector, wantedB } from './aim';
import { apsisRadius, toPlannedNode, unit } from './burn';
import {
  afterNode,
  draftNodeId,
  encounterSegment,
  hasSoi,
  isError,
  pathWith,
  shipStart,
} from './context';

export { hasSoi };
import { ejectionBurn } from './ejection';
import { stateOnPath } from './path';
import { captureNode, matchVelocityNode } from './transfer';
import { emptyInfo, toolError, type BurnGoal, type PlannedNode, type ToolSolution } from './types';

/**
 * Newton passes of the differential correction (S8-9); it stops sooner once within tolerance. The
 * trust region (MAX_STEP) makes a far first guess take several: from a tenth of a giant's SOI the
 * ejection's guess can miss by AU, and seed 85's cell needs 10 passes to reach the aim point.
 */
export const LAMBERT_PASSES = 16;
/**
 * The encounter's largest accepted miss, km of B (about the periapsis's own error): past it the
 * tool refuses rather than plan an encounter far from the one asked. As Hohmann's warning.
 */
const ENCOUNTER_MISS = 10;
/** The finite-difference step of the correction's Jacobian, km/s (1 mm/s). */
const FD_STEP = 1e-6;
/** The largest change of the burn in one correction pass, km/s (S8-9). */
const MAX_STEP = 0.5;
/** Step halvings tried before a pass gives up (S8-9). */
const BACKTRACKS = 8;

export interface LambertTransferParams {
  tDep: number;
  tArr: number;
  /** Complete revolutions, 0–3. */
  revs: number;
  /** For revs ≥ 1. */
  branch: 'left' | 'right';
  capture: boolean;
  /** The arrival periapsis altitude for a body with an SOI, km. */
  periapsis: number;
}

export type LambertCase =
  | { kind: 'same-parent'; centralId: BodyId }
  | { kind: 'ejection'; centralId: BodyId; parentId: BodyId };

/** Which case applies for a departure around `parentId` at t (S8-4), or why none does. */
export function lambertCase(
  world: World,
  ref: TargetRef,
  parentId: BodyId,
  t: number,
): LambertCase | { error: string } {
  const sys = world.system;
  const name = targetName(world, ref) ?? ref.id;
  if (ref.kind === 'body' && ref.id === parentId) return { error: `${name} is the body you orbit` };
  const tp = targetPoint(world, ref, t);
  if (!tp) return { error: `${name} is not predicted then` };
  if (tp.parentId === parentId) return { kind: 'same-parent', centralId: parentId };
  const C = sys.bodies[parentId]!.parentId;
  if (C !== null && tp.parentId === C) return { kind: 'ejection', centralId: C, parentId };
  const pName = sys.bodies[parentId]!.name;
  const cName = C ? sys.bodies[C]!.name : null;
  return {
    error: cName
      ? `Target a body orbiting ${pName}, or orbiting ${cName} alongside ${pName}`
      : `Target a body orbiting ${pName}`,
  };
}

/** The Lambert solution with revs and branch, between r1 and r2, prograde about h. */
function solve(
  mu: number,
  r1: Vec3,
  r2: Vec3,
  tof: number,
  h: Vec3,
  revs: number,
  branch: 'left' | 'right',
) {
  const sols = lambert(mu, r1, r2, tof, { maxRevs: revs, normal: h });
  return sols.find((s) => s.revs === revs && (revs === 0 || s.branch === branch)) ?? null;
}

const dvNorm = (n: PlannedNode) => Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial);

/** Solves the 3 × 3 system M·x = b by Cramer's rule; null if singular. */
function solve3(M: number[][], b: number[]): number[] | null {
  const det = (m: number[][]) =>
    m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) -
    m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) +
    m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!);
  const d = det(M);
  if (!(Math.abs(d) > 0)) return null;
  return [0, 1, 2].map((k) => det(M.map((row, i) => row.map((v, j) => (j === k ? b[i]! : v)))) / d);
}

/**
 * The minimum-norm Newton step x = −Jᵀ(JJᵀ + λI)⁻¹f, so a residual of rank 2 (a B-vector) is
 * handled as well as a full-rank one (an aim point); λ is a tiny regularisation.
 */
export function newtonStep(J: number[][], f: number[]): number[] | null {
  const M = [0, 1, 2].map((i) =>
    [0, 1, 2].map((k) => J[i]![0]! * J[k]![0]! + J[i]![1]! * J[k]![1]! + J[i]![2]! * J[k]![2]!),
  );
  const lambda = 1e-12 * (M[0]![0]! + M[1]![1]! + M[2]![2]!);
  for (let i = 0; i < 3; i++) M[i]![i]! += lambda;
  const y = solve3(M, f);
  if (!y) return null;
  return [0, 1, 2].map((j) => -(J[0]![j]! * y[0]! + J[1]![j]! * y[1]! + J[2]![j]! * y[2]!));
}

/** A residual of the departure node: a vector to drive to zero, or null if undefined there. */
type Residual = (node: PlannedNode) => Vec3 | null;

/**
 * S8-9: Newton on the departure's local components, with a finite-difference Jacobian, so the
 * residual falls below tol; at most LAMBERT_PASSES passes, keeping only steps that improve it.
 */
function refine(
  first: PlannedNode,
  residual: Residual,
  tol: number,
  passes: number,
): { node: PlannedNode; miss: number | null } {
  let node = first;
  let f = residual(node);
  if (!f) return { node, miss: null };
  const keys = ['prograde', 'normal', 'radial'] as const;
  for (let pass = 0; pass < passes && norm(f) > tol; pass++) {
    const J: number[][] = [[], [], []];
    let ok = true;
    for (const [j, k] of keys.entries()) {
      const g = residual({ ...node, dv: { ...node.dv, [k]: node.dv[k] + FD_STEP } });
      if (!g) {
        ok = false;
        break;
      }
      J[0]![j] = (g.x - f.x) / FD_STEP;
      J[1]![j] = (g.y - f.y) / FD_STEP;
      J[2]![j] = (g.z - f.z) / FD_STEP;
    }
    const raw = ok ? newtonStep(J, [f.x, f.y, f.z]) : null;
    if (!raw) break;
    // A trust region: the correction is a fine-tuning, so no pass moves the burn by more than
    // MAX_STEP (the residual jumps where the path grazes another SOI).
    const len = Math.hypot(raw[0]!, raw[1]!, raw[2]!);
    const dx = len > MAX_STEP ? raw.map((x) => (x * MAX_STEP) / len) : raw;
    // Backtracking: halve the step until it improves the residual (the B-vector is nonlinear).
    let improved = false;
    for (let k = 0, s = 1; k < BACKTRACKS; k++, s /= 2) {
      const next = {
        ...node,
        dv: {
          prograde: node.dv.prograde + s * dx[0]!,
          normal: node.dv.normal + s * dx[1]!,
          radial: node.dv.radial + s * dx[2]!,
        },
      };
      const g = residual(next);
      if (g && norm(g) < norm(f)) {
        node = next;
        f = g;
        improved = true;
        break;
      }
    }
    if (!improved) break;
  }
  return { node, miss: norm(f) };
}

/** A residual measured on a path through the departure (draft node 0). */
type PathResidual = (path: readonly Segment[]) => Vec3 | null;

/** The residual of a departure node on its path (impulsive, as the tool solves). */
const onPathOf =
  (world: World, shipId: ShipId, f: PathResidual): Residual =>
  (node) =>
    f(pathWith(world, shipId, [node]));

/** The S8-9 residual: the first conic after the node in the central frame, at tArr, minus aim. */
function aimResidual(world: World, centralId: BodyId, tArr: number, aim: Vec3): PathResidual {
  const mu = world.system.bodies[centralId]!.mu;
  return (path) => {
    const from = afterNode(path, draftNodeId(0));
    const seg = path.slice(from).find((s) => s.parentId === centralId);
    if (!seg) return null;
    return sub(propagate(mu, segmentStart(seg), tArr - seg.tStart).r, aim);
  };
}

/**
 * The encounter residual (S8-7): the B-vector of the hyperbola at the target's SOI entry minus
 * the one giving periapsis rp, prograde about hT. The aim point alone misses at the Moon's scale,
 * where the parent's pull bends the approach across the SOI.
 */
function encounterResidual(world: World, targetId: BodyId, rp: number, hT: Vec3): PathResidual {
  const mu = world.system.bodies[targetId]!.mu;
  return (path) => {
    const inside = encounterSegment(path, targetId);
    if (!inside) return null;
    const bv = bVector(mu, segmentStart(inside));
    if (!bv) return null;
    const want = wantedB(mu, rp, bv.vInf, bv.sHat, hT);
    // On the prograde side, only the length of B (the periapsis) is corrected: forcing it into
    // the transfer plane would cost a large normal burn near a 180° transfer.
    const prograde = dot(bv.b, want) > 0;
    return sub(bv.b, prograde ? scale(unit(bv.b), norm(want)) : want);
  };
}

/** The B-vector of the encounter with targetId on a path through the departure, or null. */
function encounterBv(
  path: readonly Segment[],
  mu: number,
  targetId: BodyId,
): { b: Vec3; sHat: Vec3; vInf: number } | null {
  const inside = encounterSegment(path, targetId);
  return inside ? bVector(mu, segmentStart(inside)) : null;
}

/**
 * The encounter goal of a finite departure (S11-87), in the form the tool's own residual took at
 * its solution: on the prograde side the length of B alone (the periapsis; the tool leaves the
 * B-vector's turn free there), else the B-vector's two components in the impulsive encounter's
 * B-plane. Matching the whole vector on the prograde side made Newton crawl: the turn costs tens
 * of m/s of normal burn, and about 5% of start times were refused a few km off.
 */
function encounterGoal(
  mu: number,
  targetId: BodyId,
  want: { b: Vec3; sHat: Vec3 },
  lengthOnly: boolean,
  until: number,
): BurnGoal {
  const t = unit(want.b);
  const r = cross(want.sHat, t);
  const tol = lengthOnly ? 1 : 1 / Math.SQRT2;
  return {
    name: 'the encounter',
    unit: 'km',
    tol: lengthOnly ? [tol] : [tol, tol],
    until,
    residual: (path) => {
      const b = encounterBv(path, mu, targetId)?.b;
      if (!b) return null;
      if (lengthOnly) return [norm(b) - norm(want.b)];
      const d = sub(b, want.b);
      return [dot(d, t), dot(d, r)];
    },
  };
}

/** The S8-4 tool. `passes` limits each correction (S8-9); fewer only in tests. */
export function lambertTransfer(
  world: World,
  shipId: ShipId,
  p: LambertTransferParams,
  passes = LAMBERT_PASSES,
): ToolSolution {
  const ref = world.ships[shipId]?.target;
  if (!ref) return toolError('Needs a target');
  const start = shipStart(world, shipId);
  if (isError(start)) return toolError(start.error);
  const { tDep, tArr } = p;
  if (!(Number.isFinite(tDep) && Number.isFinite(tArr)))
    return toolError('The times are not numbers');
  if (tDep < world.clock.t + MIN_NODE_LEAD) return toolError('The departure must be in the future');
  if (tDep < start.tFrom) return toolError('The departure must be after the plan’s last node');
  if (!(tArr > tDep)) return toolError('The arrival must be after the departure');
  const dep = stateOnPath(world, start.segments, tDep);
  if (!dep) return toolError('The departure is past the end of the prediction');
  const which = lambertCase(world, ref, dep.parentId, tDep);
  if (isError(which)) return toolError(which.error);
  const sys = world.system;
  const C = which.centralId;
  const mu = sys.bodies[C]!.mu;
  const mover: StateVector =
    which.kind === 'same-parent' ? dep.state : bodyStateIn(sys, which.parentId, C, tDep);
  const tgt = targetStateIn(world, ref, C, tArr);
  if (!tgt) return toolError(`${targetName(world, ref)} is not predicted at the arrival`);
  const hMover = unit(cross(mover.r, mover.v));

  // The aim point (S8-7): one pass from the centre to the offset.
  let aim = tgt.r;
  let sol = solve(mu, mover.r, aim, tArr - tDep, hMover, p.revs, p.branch);
  if (!sol) return toolError(noSolution(p.revs));
  const soi = hasSoi(world, ref);
  if (soi) {
    const body = sys.bodies[ref.id]!;
    const vInfArr = sub(sol.v2, tgt.v);
    const hT = unit(cross(mover.r, sol.v1));
    aim = add(tgt.r, aimOffset(body.mu, body.radius + p.periapsis, vInfArr, hT));
    sol = solve(mu, mover.r, aim, tArr - tDep, hMover, p.revs, p.branch);
    if (!sol) return toolError(noSolution(p.revs));
  }

  const info = emptyInfo();
  let departure: PlannedNode;
  if (which.kind === 'same-parent') {
    departure = toPlannedNode(sys, C, tDep, dep.state, sub(sol.v1, dep.state.v), 'Departure');
  } else {
    const vInf = sub(sol.v1, mover.v);
    const tMin = Math.max(start.tFrom, world.clock.t) + MIN_NODE_LEAD;
    const burn = ejectionBurn(world, start.segments, which.parentId, vInf, tDep, tMin);
    if (isError(burn)) return toolError(burn.error);
    departure = toPlannedNode(sys, which.parentId, burn.t, burn.pre, burn.dv, 'Departure');
    info.readouts.push({ key: 'C3', value: dot(vInf, vInf), unit: 'km²/s²' });
    if (Math.abs(burn.declination) > 1 * DEG) {
      info.readouts.push({ key: 'Out of plane', value: Math.abs(burn.declination), unit: 'rad' });
    }
  }
  // Over budget: the path spends only what is left, so it can't be corrected or captured.
  const applied = appliedDv(world, shipId, departure);
  if (applied !== null && applied < dvNorm(departure) - 1e-9) {
    info.warnings.push(
      `Not enough Δv: the departure needs ${(dvNorm(departure) * 1000).toFixed(0)} m/s, and ${(applied * 1000).toFixed(0)} m/s is left`,
    );
    info.readouts.push(
      { key: 'Departure', value: departure.t, unit: 'date' },
      { key: 'Δv departure', value: dvNorm(departure), unit: 'km/s' },
    );
    return { ok: true, nodes: [departure], info, goals: [null] };
  }
  const tol = Math.max(1, 1e-6 * norm(aim));
  const unrefined = departure;
  const aimAt = aimResidual(world, C, tArr, aim);
  const fit = refine(departure, onPathOf(world, shipId, aimAt), tol, passes);
  let goal: BurnGoal | null = vectorGoal('the aim point', aimAt, tol / Math.sqrt(3), tArr);
  departure = fit.node;
  let encountered = false;
  if (soi && fit.miss !== null) {
    const body = sys.bodies[ref.id]!;
    const hT = unit(cross(mover.r, sol.v1));
    const rp = body.radius + p.periapsis;
    const residual = encounterResidual(world, ref.id, rp, hT);
    const enc = refine(departure, onPathOf(world, shipId, residual), 1, passes);
    // An encounter far from the one asked is refused, not kept: its periapsis would be planned
    // silently, and the capture made there (seed 85 once got 376 000 km for 1 100 km).
    if (enc.miss !== null && enc.miss > ENCOUNTER_MISS) {
      const inside = encounterSegment(pathWith(world, shipId, [enc.node]), ref.id);
      const pe = inside ? apsisRadius(body.mu, segmentStart(inside), 'periapsis') : NaN;
      const km = (x: number) => Math.round(x).toLocaleString('en-US');
      return toolError(
        Number.isFinite(pe)
          ? `The correction misses the arrival periapsis (${km(pe - body.radius)} km, not ${km(p.periapsis)} km): change the departure or the time of flight a little`
          : 'The correction misses the arrival periapsis: change the departure or the time of flight a little',
      );
    }
    if (enc.miss !== null) {
      departure = enc.node;
      encountered = true;
      // The finite burn keeps the encounter the tool aimed: its B-vector in the B-plane
      // (S11-18, S11-87).
      const want = encounterBv(pathWith(world, shipId, [departure]), body.mu, ref.id);
      if (want) {
        const until = tArr + (tArr - tDep) / 4;
        const prograde = dot(want.b, wantedB(body.mu, rp, want.vInf, want.sHat, hT)) > 0;
        goal = { ...encounterGoal(body.mu, ref.id, want, prograde, until), fallback: goal! };
      }
    }
  }
  // A correction that more than doubles the burn has wandered off: keep the Lambert burn.
  if (dvNorm(departure) > 2 * dvNorm(unrefined)) {
    departure = unrefined;
    encountered = false;
    goal = vectorGoal('the aim point', aimAt, tol / Math.sqrt(3), tArr);
    info.warnings.push('The correction on the patched-conic path did not converge');
  }
  const hit = impactBefore(world, shipId, departure, tArr);
  if (hit) info.warnings.push(`The transfer hits ${hit} before the arrival`);
  if (fit.miss === null) {
    info.warnings.push(
      which.kind === 'ejection'
        ? `The path doesn't leave ${sys.bodies[which.parentId]!.name}'s SOI`
        : 'The path does not reach the arrival',
    );
  } else if (fit.miss > tol && !encountered) {
    info.warnings.push(
      `Misses the aim point by ${Math.round(fit.miss).toLocaleString('en-US')} km: capture may not be possible`,
    );
  }
  if (fit.miss !== null && !encountered) {
    info.readouts.push({ key: 'Aim miss', value: fit.miss, unit: 'km' });
  }

  const vInfArr = norm(sub(sol.v2, tgt.v));
  info.readouts.push(
    { key: 'Departure', value: departure.t, unit: 'date' },
    { key: 'Arrival', value: tArr, unit: 'date' },
    { key: 'Time of flight', value: tArr - tDep, unit: 's' },
    { key: 'Δv departure', value: dvNorm(departure), unit: 'km/s' },
  );
  if (soi) info.readouts.push({ key: 'Arrival v∞', value: vInfArr, unit: 'km/s' });
  if (p.revs > 0) info.readouts.push({ key: 'Revolutions', value: p.revs, unit: 'count' });

  const nodes = [departure];
  const goals: (BurnGoal | null)[] = [goal];
  if (p.capture) {
    const cap = soi
      ? captureNode(world, shipId, ref, departure, tArr, info)
      : matchVelocityNode(world, shipId, ref, departure, tArr, info);
    if (cap) {
      nodes.push(cap.node);
      goals.push(cap.goal);
      info.readouts.push({ key: 'Δv capture', value: dvNorm(cap.node), unit: 'km/s' });
    }
  }
  info.readouts.push({
    key: 'Δv total',
    value: nodes.reduce((s, n) => s + dvNorm(n), 0),
    unit: 'km/s',
  });
  return { ok: true, nodes, info, goals };
}

/** A path residual as the departure's goal (S11-18): each component within tol km. */
function vectorGoal(name: string, f: PathResidual, tol: number, until: number): BurnGoal {
  return {
    name,
    unit: 'km',
    tol: [tol, tol, tol],
    until,
    residual: (path) => {
      const v = f(path);
      return v ? [v.x, v.y, v.z] : null;
    },
  };
}

/** The Δv the path applies at the departure node (less than asked when over budget), or null. */
function appliedDv(world: World, shipId: ShipId, node: PlannedNode): number | null {
  const path = pathWith(world, shipId, [node]);
  return burnSegment(path, draftNodeId(0))?.dvApplied ?? null;
}

/** The body the path through the departure hits before tArr, or null. */
function impactBefore(
  world: World,
  shipId: ShipId,
  node: PlannedNode,
  tArr: number,
): string | null {
  const path = pathWith(world, shipId, [node]);
  const seg = path.slice(afterNode(path, draftNodeId(0))).find((s) => s.endEvent === 'impact');
  return seg && seg.tEnd < tArr
    ? (world.system.bodies[seg.endTargetId ?? seg.parentId]?.name ?? null)
    : null;
}

const noSolution = (revs: number) =>
  revs > 0
    ? `No ${revs}-revolution transfer in that time: lengthen the time of flight or use fewer revolutions`
    : 'No transfer between those points: change the departure or the time of flight a little';

/**
 * The minimum time of flight for 1 to `maxRevs` revolutions between the departure at tDep and the
 * target at tArr (S8-3), s; empty if the case doesn't apply. For the Revolutions field.
 */
export function minTofs(
  world: World,
  shipId: ShipId,
  tDep: number,
  tArr: number,
  maxRevs = 3,
): number[] {
  const ref = world.ships[shipId]?.target;
  const start = shipStart(world, shipId);
  if (!ref || isError(start)) return [];
  const dep = stateOnPath(world, start.segments, tDep);
  if (!dep) return [];
  const which = lambertCase(world, ref, dep.parentId, tDep);
  if (isError(which)) return [];
  const sys = world.system;
  const C = which.centralId;
  const mover =
    which.kind === 'same-parent' ? dep.state : bodyStateIn(sys, which.parentId, C, tDep);
  const tgt = targetStateIn(world, ref, C, tArr);
  if (!tgt) return [];
  const h = unit(cross(mover.r, mover.v));
  const mu = sys.bodies[C]!.mu;
  return Array.from({ length: maxRevs }, (_, k) => lambertMinTof(mu, mover.r, tgt.r, k + 1, h));
}

/**
 * The cheapest time of flight for a departure at tDep, from a conic-level scan of 0.5–1.1 × the
 * guess (Lambert only: departure Δv relative to the mover plus arrival relative speed). Near 180°
 * an inclined target turns the transfer plane steeply, so the Hohmann time itself is a poor
 * default (S8-11). Null if no time has a solution.
 */
export function cheapestTof(
  world: World,
  shipId: ShipId,
  tDep: number,
  tofGuess: number,
): number | null {
  const ref = world.ships[shipId]?.target;
  const start = shipStart(world, shipId);
  if (!ref || isError(start)) return null;
  const dep = stateOnPath(world, start.segments, tDep);
  if (!dep) return null;
  const which = lambertCase(world, ref, dep.parentId, tDep);
  if (isError(which)) return null;
  const sys = world.system;
  const C = which.centralId;
  const mover =
    which.kind === 'same-parent' ? dep.state : bodyStateIn(sys, which.parentId, C, tDep);
  const h = unit(cross(mover.r, mover.v));
  const mu = sys.bodies[C]!.mu;
  let best: { tof: number; cost: number } | null = null;
  for (let k = 0; k <= 30; k++) {
    const tof = tofGuess * (0.5 + (0.6 * k) / 30);
    const tgt = targetStateIn(world, ref, C, tDep + tof);
    if (!tgt) continue;
    const sol = solve(mu, mover.r, tgt.r, tof, h, 0, 'left');
    if (!sol) continue;
    const cost = norm(sub(sol.v1, mover.v)) + norm(sub(sol.v2, tgt.v));
    if (!best || cost < best.cost) best = { tof, cost };
  }
  return best?.tof ?? null;
}
