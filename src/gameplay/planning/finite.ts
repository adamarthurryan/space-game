/**
 * The planning tools' finite-burn correction (decisions S11-18 to S11-21 in
 * planning/archive/sprint-11.md, S11-18 revised in step 5). The tools solve on impulsive paths; before a
 * tool's nodes are shown or applied, each is corrected so that its finite burn meets the tool's
 * own goal (an apsis, a circular orbit, a plane, an encounter's periapsis, a closest approach),
 * measured on the finite path: Newton on the node's Δv from the impulsive solution, with
 * minimum-norm steps so the freedom the goal leaves stays near the tool's solution. Internal to
 * the tools: nodes carry no trace of it (S11-19).
 */

import { cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import type { BodyId, BodySystem } from '../../model/system/body';
import { burnWindow, type ActiveBurn } from '../../model/sim/burn';
import {
  dvMagnitude,
  type LocalDv,
  type ManeuverNode,
  type NodeId,
} from '../../model/sim/maneuver';
import type { OrbitState, ShipId } from '../../model/sim/ship';
import { stackPropulsion, stackStats } from '../../model/sim/stack';
import { targetStateIn, type TargetRef } from '../../model/sim/target';
import {
  afterBurnIndex,
  burnSegment,
  computeTrajectory,
  segmentStart,
  segmentStateAt,
  type Propulsion,
  type Segment,
  type ThrustSegment,
} from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { unit } from './burn';
import { draftNodeId, pathWith } from './context';
import { passageOnPath } from './path';
import type { BurnGoal, PlannedBurn, PlannedNode } from './types';

/** An apsis goal's tolerance, km (1 m). */
export const APSIS_TOL = 1e-3;
/** A circular goal's tolerance on each eccentricity component. */
export const ECC_TOL = 1e-7;
/** A plane goal's tolerance on each component of the orbit normal, rad. */
export const PLANE_TOL = 1e-7;
/** A velocity match's tolerance on each component, km/s (1 mm/s). */
export const SPEED_TOL = 1e-6;

/** At most this many Newton iterations per node. */
export const CORRECTION_MAX_ITERATIONS = 10;
/** Newton goes on until every residual is within this fraction of its tolerance, if it can. */
const AIM_FRACTION = 0.1;
/** At most this many halvings of a Newton step that doesn't improve the residuals. */
const MAX_HALVINGS = 6;
/** The forward-difference step: this fraction of |Δv|, and at least FD_MIN km/s. */
const FD_REL = 1e-6;
const FD_MIN = 1e-7;
/** The Jacobian is kept (a chord step) while each step cuts the residuals at least this much. */
const CHORD_RATIO = 0.1;
/** Within tolerance, a step that cuts the residuals by less than this ends the iterations. */
const SLOW_RATIO = 0.5;
/** No step moves the burn by more than this fraction of |Δv| plus TRUST_MIN km/s. */
const TRUST_REL = 0.5;
const TRUST_MIN = 0.05;
/** A fallback is met well enough for its goal to take over within this many tolerances. */
const FALLBACK_ACCEPT = 100;
/** Rounding allowed between a corrected burn's Δv and the Δv left, km/s. */
const BUDGET_SLACK = 1e-9;
/** A goal with a fallback is reached through it from more than this many tolerances off. */
const FAR = 1000;
/** An orbit goal's path reaches this long past the burn's end, s. */
const PAST_BURN = 60;

// ---- Goals -------------------------------------------------------------------------------------

/** The segment after the node's burn, or null if the path doesn't fly it. */
export function afterBurn(path: readonly Segment[], nodeId: NodeId): Segment | null {
  const i = afterBurnIndex(path, nodeId);
  return i > 0 ? (path[i] ?? null) : null;
}

/** The node's last thrust segment (the burn's end), or undefined. */
export function lastBurnSegment(path: readonly Segment[], id: NodeId): ThrustSegment | undefined {
  for (let i = path.length - 1; i >= 0; i--) {
    const s = path[i]!;
    if (s.kind === 'thrust' && s.nodeId === id) return s;
  }
  return undefined;
}

/**
 * How far an apsis of `s` is from `radius`, km: R·(1 − R/r_apsis), with 1/r_apsis = (1 ∓ e)/p.
 * Equal to r_apsis − R to first order, and smooth through escape (an open orbit has a negative
 * 1/r_a), so Newton on a far apoapsis doesn't step into hyperbolas it can't measure.
 */
export function apsisMiss(
  mu: number,
  s: StateVector,
  apsis: 'periapsis' | 'apoapsis',
  radius: number,
): number {
  const h = cross(s.r, s.v);
  const p = dot(h, h) / mu;
  const e = norm(eccentricityVector(mu, s));
  const inv = (apsis === 'periapsis' ? 1 + e : 1 - e) / p;
  return radius * (1 - radius * inv);
}

/** The apsis of the orbit after the burn at `radius` (Change Pe, Change Ap, Bi-elliptic). */
export function apsisGoal(
  sys: BodySystem,
  apsis: 'periapsis' | 'apoapsis',
  radius: number,
): BurnGoal {
  return {
    name: apsis === 'periapsis' ? 'the Pe' : 'the Ap',
    unit: 'km',
    tol: [APSIS_TOL],
    residual: (path, id) => {
      const seg = afterBurn(path, id);
      if (!seg) return null;
      return [apsisMiss(sys.bodies[seg.parentId]!.mu, segmentStart(seg), apsis, radius)];
    },
  };
}

/** A circular orbit after the burn (Circularise, captures): the eccentricity vector at zero. */
export function circularGoal(sys: BodySystem): BurnGoal {
  return {
    name: 'the eccentricity',
    unit: '',
    tol: [ECC_TOL, ECC_TOL, ECC_TOL],
    residual: (path, id) => {
      const seg = afterBurn(path, id);
      if (!seg) return null;
      const e = eccentricityVector(sys.bodies[seg.parentId]!.mu, segmentStart(seg));
      return [e.x, e.y, e.z];
    },
  };
}

function eccentricityVector(mu: number, s: StateVector): Vec3 {
  const r = norm(s.r);
  const v2 = dot(s.v, s.v);
  return scale(sub(scale(s.r, v2 - mu / r), scale(s.v, dot(s.r, s.v))), 1 / mu);
}

/** The orbit after the burn in the plane with unit normal `n` (plane changes, Match planes). */
export function planeGoal(n: Vec3): BurnGoal {
  const a = unit(
    Math.abs(n.x) < 0.9 ? cross(n, { x: 1, y: 0, z: 0 }) : cross(n, { x: 0, y: 1, z: 0 }),
  );
  const b = cross(n, a);
  return {
    name: 'the plane',
    unit: 'rad',
    freeTime: true,
    tol: [PLANE_TOL, PLANE_TOL],
    residual: (path, id) => {
      const seg = afterBurn(path, id);
      if (!seg) return null;
      const s = segmentStart(seg);
      const h = unit(cross(s.r, s.v));
      return [dot(h, a), dot(h, b)];
    },
  };
}

/** At rest relative to the target at the burn's end (Match velocity, captures beside a ship). */
export function velocityGoal(world: World, ref: TargetRef): BurnGoal {
  return {
    name: 'the relative speed',
    unit: 'km/s',
    tol: [SPEED_TOL, SPEED_TOL, SPEED_TOL],
    residual: (path, id) => {
      const seg = afterBurn(path, id);
      if (!seg) return null;
      const s = segmentStart(seg);
      const tgt = targetStateIn(world, ref, seg.parentId, seg.tStart);
      if (!tgt) return null;
      const d = sub(s.v, tgt.v);
      return [d.x, d.y, d.z];
    },
  };
}

/**
 * A `retime` for a node at the first passage of `kind` after the burn of the tool's node
 * `index` (the draft's), in `bodyId`'s frame if given (an encounter's periapsis).
 */
export function passageRetime(
  world: World,
  kind: 'periapsis' | 'apoapsis',
  index: number,
  bodyId?: BodyId,
): (path: readonly Segment[]) => number | null {
  return (path) => {
    const id = draftNodeId(index);
    const end = lastBurnSegment(path, id);
    if (!end) return null;
    const segs = path.slice(afterBurnIndex(path, id));
    const inBody = bodyId === undefined ? segs : segs.filter((s) => s.parentId === bodyId);
    return passageOnPath(world, inBody, kind, end.tEnd);
  };
}

// ---- The correction ----------------------------------------------------------------------------

export interface Correction {
  /** The corrected burn's Δv and time (what the tool proposes), and the tool's impulsive Δv. */
  dv: LocalDv;
  t: number;
  impulsiveDv: LocalDv;
  /** The worst residual after correction, in units of its tolerance (≤ 1: met). */
  miss: number;
  /** The same for the uncorrected burn, flown as finite. */
  missBefore: number;
  iterations: number;
  /** Trajectory evaluations used (for the performance notes). */
  evaluations: number;
}

export interface CorrectOptions {
  propulsion: Propulsion;
  burn?: ActiveBurn | null;
  /**
   * Aim at the goal itself, not at the impulsive solution's miss: for a node moved from the
   * tool's time (`retime`), where the tool's Δv no longer meets the goal impulsively.
   */
  exact?: boolean;
}

type CorrectionResult = { ok: true; value: Correction } | { ok: false; error: string };

/** The refusal when Newton can't meet the goal (S11-18). */
function missError(goal: BurnGoal, r: readonly number[], aim: readonly number[]): string {
  let worst = 0;
  for (let i = 0; i < r.length; i++) worst = Math.max(worst, Math.abs(r[i]! - aim[i]!));
  const off =
    goal.unit === 'km'
      ? `${worst < 1 ? worst.toFixed(3) : Math.round(worst).toLocaleString('en-US')} km`
      : goal.unit === 'km/s'
        ? `${(worst * 1000).toFixed(1)} m/s`
        : goal.unit === 'rad'
          ? `${((worst * 180) / Math.PI).toFixed(4)}°`
          : worst.toPrecision(2);
  return `This burn is too long for the tool to correct (${goal.name} is ${off} off)`;
}

/** The propulsion without its stock, for unbudgeted trials. */
const bare = (p: Propulsion): Propulsion => ({ mass: p.mass, thrust: p.thrust, isp: p.isp });

const worstOf = (f: readonly number[]) => f.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const norm2 = (f: readonly number[]) => Math.sqrt(f.reduce((s, x) => s + x * x, 0));

/**
 * Corrects node `k` of `plan` (the ship's plan and the tool's earlier nodes, corrected, then k)
 * so its finite burn meets `goal` (S11-18, revised in step 5). The aim is the goal's residuals at
 * zero, or where the tool's impulsive solution left them if that is outside the tolerance (the
 * tool's own miss, which its readouts report), unless `exact`. Trials are unbudgeted: the budget is the plan's
 * business.
 */
export function correctBurn(
  sys: BodySystem,
  start: OrbitState,
  plan: readonly ManeuverNode[],
  k: NodeId,
  goal: BurnGoal,
  opts: CorrectOptions,
): CorrectionResult {
  return solveChain(sys, start, plan, k, goal, opts, null);
}

/**
 * A goal, through its fallbacks when it is lost or far (an encounter missed by thousands of km,
 * where Newton on it is poor): each fallback is reached first, then the goal from there.
 */
function solveChain(
  sys: BodySystem,
  start: OrbitState,
  plan: readonly ManeuverNode[],
  k: NodeId,
  goal: BurnGoal,
  opts: CorrectOptions,
  from: { dv: LocalDv; t: number } | null,
  accept = 1,
): CorrectionResult {
  const r = solveGoal(sys, start, plan, k, goal, opts, from, !!goal.fallback, accept);
  if (r.ok || !('far' in r) || !goal.fallback) return r;
  const f = solveChain(sys, start, plan, k, goal.fallback, opts, from, FALLBACK_ACCEPT);
  if (!f.ok) return f;
  const g = solveGoal(sys, start, plan, k, goal, opts, f.value, false, accept);
  if (!g.ok) return g;
  return {
    ok: true,
    value: {
      ...g.value,
      missBefore: Infinity,
      iterations: f.value.iterations + g.value.iterations,
      evaluations: f.value.evaluations + g.value.evaluations,
    },
  };
}

/**
 * correctBurn for one goal, from the tool's node or from `from`, met within `accept` times its
 * tolerances. With `stopFar`, a goal that is unmeasurable at once or more than FAR tolerances
 * off fails at once, `far`.
 */
function solveGoal(
  sys: BodySystem,
  start: OrbitState,
  plan: readonly ManeuverNode[],
  k: NodeId,
  goal: BurnGoal,
  opts: CorrectOptions,
  from: { dv: LocalDv; t: number } | null,
  stopFar: boolean,
  accept: number,
): CorrectionResult | { ok: false; error: string; far: true } {
  const node = plan.find((n) => n.id === k);
  if (!node) return { ok: false, error: `Unknown node: ${k}` };
  const p = bare(opts.propulsion);
  if (!(p.thrust > 0)) return { ok: false, error: 'The ship has no engines' };
  const target = node.dv;
  const targetMag = dvMagnitude(target);
  const m = goal.tol.length;
  const tol = goal.tol;
  // How far the paths reach: past the longest burn the correction might try, or to `until`.
  const longest = burnWindow(node.t, 2 * targetMag + 0.1, p.mass, p);
  const reach = Math.max(goal.until ?? -Infinity, longest.tEnd + PAST_BURN);

  // The tool's impulsive solution, on its path (the earlier nodes finite).
  let evaluations = 1;
  const imp = computeTrajectory(sys, start, {
    plan,
    propulsion: opts.propulsion,
    burn: opts.burn ?? null,
    impulsive: new Set([k]),
    horizonCap: reach - start.t,
  });
  const impIdx = imp.findIndex((s) => s.kind === 'thrust' && s.nodeId === k);
  if (impIdx < 1) return { ok: false, error: 'The burn is not reached on the path' };
  const coast = imp[impIdx - 1]!;
  const impBurn = imp[impIdx] as ThrustSegment;
  if (coast.kind !== 'conic') return { ok: false, error: 'The burn is not reached on the path' };
  const rImp = goal.residual(imp, k);
  const value = (x: readonly number[], miss: number, missBefore: number, iterations: number) => ({
    ok: true as const,
    value: {
      dv: { prograde: x[0]! + 0, normal: x[1]! + 0, radial: x[2]! + 0 },
      t: timeOf(x),
      impulsiveDv: { ...target },
      miss,
      missBefore,
      iterations,
      evaluations,
    },
  });
  // A free time is the 4th unknown, as u = dt·|Δv|·(v/r): moving the burn by a radian of the
  // orbit weighs as much as its whole Δv in the minimum-norm step.
  const refState = segmentStateAt(sys, coast, node.t);
  const timeScale = targetMag * (norm(refState.v) / norm(refState.r));
  const timeOf = (x: readonly number[]) =>
    x.length > 3 && timeScale > 0 ? node.t + x[3]! / timeScale : node.t;
  const x0 = from
    ? [from.dv.prograde, from.dv.normal, from.dv.radial]
    : [target.prograde, target.normal, target.radial];
  if (goal.freeTime) x0.push((from ? from.t - node.t : 0) * timeScale);
  // Nothing to aim at (the tool's own solution doesn't reach its goal), or no burn: as solved.
  if (!rImp || targetMag === 0) return value(x0, 0, 0, 0);
  const aim = rImp.map((r, i) => (!opts.exact && Math.abs(r) > tol[i]! ? r : 0));

  // Trials start at the coasting segment before the node (with the mass there), so the earlier
  // burns aren't integrated again; a burn reaching back before it starts from the ship's start.
  const base: OrbitState = { parentId: coast.parentId, t: coast.tStart, r: coast.r0, v: coast.v0 };
  const mBase = impBurn.m0;
  const others = plan.filter((n) => n.id !== k);
  const trial = (x: readonly number[]): { f: number[]; r: readonly number[] } | null => {
    evaluations++;
    const dv: LocalDv = { prograde: x[0]!, normal: x[1]!, radial: x[2]! };
    const n: ManeuverNode = { ...node, t: timeOf(x), dv, enabled: true };
    const w = burnWindow(n.t, dvMagnitude(dv), mBase, p);
    const until = Math.max(reach, w.tEnd + PAST_BURN);
    const path =
      w.tStart >= base.t
        ? computeTrajectory(sys, base, {
            plan: [n],
            propulsion: { ...p, mass: mBase },
            horizonCap: until - base.t,
          })
        : computeTrajectory(sys, start, {
            plan: [...others, n].sort((a, b) => a.t - b.t),
            propulsion: opts.propulsion,
            burn: opts.burn ?? null,
            horizonCap: until - start.t,
          });
    const r = goal.residual(path, k);
    if (!r || r.length !== m || !r.every(Number.isFinite)) return null;
    return { f: r.map((ri, i) => (ri - aim[i]!) / tol[i]!), r };
  };

  let x = x0;
  let cur = trial(x);
  if (!cur) {
    return { ok: false, error: `The finite burn loses ${goal.name}: it is too long`, far: true };
  }
  const missBefore = worstOf(cur.f);
  if (stopFar && missBefore > FAR) return { ok: false, error: 'Far from the goal', far: true };
  let J: number[][] | null = null;
  let iterations = 0;
  while (worstOf(cur.f) > AIM_FRACTION && iterations < CORRECTION_MAX_ITERATIONS) {
    iterations++;
    let fresh = false;
    if (!J) {
      J = jacobian(x, cur.f, trial);
      fresh = true;
      if (!J) break;
    }
    const raw = minNormStep(J, cur.f);
    if (!raw) break;
    const len = norm2(raw);
    const trust = TRUST_REL * norm2(x.slice(0, 3)) + TRUST_MIN;
    const step = len > trust ? raw.map((d) => (d * trust) / len) : raw;
    let next: { x: number[]; r: NonNullable<ReturnType<typeof trial>> } | null = null;
    for (let h = 0, lambda = 1; h <= MAX_HALVINGS; h++, lambda /= 2) {
      const xn = x.map((xi, i) => xi + lambda * step[i]!);
      const r = trial(xn);
      if (r && norm2(r.f) < norm2(cur.f)) {
        next = { x: xn, r };
        break;
      }
    }
    if (!next) {
      // A stale Jacobian may be the reason: retry once with a fresh one.
      if (fresh) break;
      J = null;
      continue;
    }
    const ratio = norm2(next.r.f) / norm2(cur.f);
    x = next.x;
    cur = next.r;
    // Within tolerance and barely improving: the residuals are at the integrator's noise.
    if (worstOf(cur.f) <= accept && ratio > SLOW_RATIO) break;
    if (ratio > CHORD_RATIO) J = null;
  }
  const miss = worstOf(cur.f);
  if (!(miss <= accept)) return { ok: false, error: missError(goal, cur.r, aim) };
  return value(x, miss, missBefore, iterations);
}

/** ∂f/∂x by forward differences: rows the residuals, columns the unknowns. */
function jacobian(
  x: readonly number[],
  f: readonly number[],
  trial: (x: readonly number[]) => { f: number[] } | null,
): number[][] | null {
  const h = Math.max(FD_REL * norm2(x.slice(0, 3)), FD_MIN);
  const J: number[][] = f.map(() => []);
  for (let j = 0; j < x.length; j++) {
    const r = trial(x.map((xi, i) => (i === j ? xi + h : xi)));
    if (!r) return null;
    for (let i = 0; i < f.length; i++) J[i]![j] = (r.f[i]! - f[i]!) / h;
  }
  return J;
}

/**
 * The minimum-norm Newton step dx = −Jᵀ(JJᵀ + λI)⁻¹f for m ≤ 3 residuals in n ≥ m unknowns:
 * the freedom the goal leaves stays where it is (near the tool's solution); λ is a tiny
 * regularisation for a rank-deficient J.
 */
export function minNormStep(
  J: readonly (readonly number[])[],
  f: readonly number[],
): number[] | null {
  const m = f.length;
  const n = J[0]?.length ?? 0;
  const dotRows = (a: readonly number[], b: readonly number[]) => {
    let d = 0;
    for (let j = 0; j < n; j++) d += a[j]! * b[j]!;
    return d;
  };
  const M = J.map((a) => J.map((b) => dotRows(a, b)));
  let trace = 0;
  for (let i = 0; i < m; i++) trace += M[i]![i]!;
  if (!(trace > 0)) return null;
  for (let i = 0; i < m; i++) M[i]![i]! += 1e-12 * trace;
  const y = solveLinear(M, [...f]);
  if (!y) return null;
  return Array.from({ length: n }, (_, j) => -J.reduce((s, row, i) => s + row[j]! * y[i]!, 0));
}

/** Gaussian elimination with partial pivoting; null if singular. */
function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[piv]![c]!)) piv = r;
    if (!(Math.abs(A[piv]![c]!) > 0)) return null;
    [A[c], A[piv]] = [A[piv]!, A[c]!];
    [b[c], b[piv]] = [b[piv]!, b[c]!];
    for (let r = c + 1; r < n; r++) {
      const k = A[r]![c]! / A[c]![c]!;
      for (let j = c; j < n; j++) A[r]![j]! -= k * A[c]![j]!;
      b[r]! -= k * b[c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let j = r + 1; j < n; j++) s -= A[r]![j]! * x[j]!;
    x[r] = s / A[r]![r]!;
  }
  return x;
}

/**
 * The tool's nodes, corrected in time order after the ship's plan (S11-20): node k on the path
 * with the ship's plan and the tool's earlier nodes already corrected, moved first to its passage
 * on that path if its goal says where (`retime`). Returns the nodes in the tool's order with the
 * corrected Δv and time, what the panel shows of each burn (S11-22), and the corrections.
 */
export function correctPlannedNodes(
  world: World,
  shipId: ShipId,
  nodes: readonly PlannedNode[],
  goals: readonly (BurnGoal | null)[],
):
  | { ok: true; nodes: PlannedNode[]; burns: PlannedBurn[]; corrections: (Correction | null)[] }
  | { ok: false; error: string } {
  const ship = world.ships[shipId];
  if (!ship) return { ok: false, error: `Unknown ship: ${shipId}` };
  if (nodes.length === 0) return { ok: true, nodes: [], burns: [], corrections: [] };
  const propulsion = stackPropulsion(world, shipId);
  const dvAvailable = stackStats(world, shipId).dv;
  const order = nodes.map((_, i) => i).sort((a, b) => nodes[a]!.t - nodes[b]!.t || a - b);
  const done: ManeuverNode[] = [];
  const out: PlannedNode[] = [...nodes];
  const corrections: (Correction | null)[] = nodes.map(() => null);
  for (const i of order) {
    const n = nodes[i]!;
    const id = draftNodeId(i);
    const goal = goals[i] ?? null;
    let t = n.t;
    if (goal?.retime) {
      const path = computeTrajectory(world.system, ship.orbit, {
        plan: [...ship.plan, ...done].sort((a, b) => a.t - b.t),
        dvAvailable,
        propulsion,
        burn: ship.burn,
      });
      t = goal.retime(path) ?? t;
    }
    let dv: LocalDv = { ...n.dv };
    // Δv left before this node; a tool's own over-budget solution is flown as solved (it warns).
    let left = dvAvailable;
    for (const m of [...ship.plan, ...done]) if (m.enabled) left -= dvMagnitude(m.dv);
    if (goal && dvMagnitude(n.dv) <= left) {
      const plan = [...ship.plan, ...done, { id, t, dv: { ...n.dv }, enabled: true }].sort(
        (a, b) => a.t - b.t,
      );
      const c = correctBurn(world.system, ship.orbit, plan, id, goal, {
        propulsion,
        burn: ship.burn,
        exact: t !== n.t,
      });
      if (!c.ok) return c;
      const need = dvMagnitude(c.value.dv);
      if (need > left + BUDGET_SLACK) {
        const ms = (x: number) => `${Math.round(x * 1000).toLocaleString('en-US')} m/s`;
        return {
          ok: false,
          error: `Not enough Δv for the finite burn: it needs ${ms(need)}, and ${ms(Math.max(left, 0))} is left`,
        };
      }
      corrections[i] = c.value;
      dv = c.value.dv;
      t = c.value.t;
    }
    done.push({ id, t, dv: { ...dv }, enabled: true });
    out[i] = { ...n, t, dv: { ...dv } };
  }
  // The burns as the draft flies them, budget and all.
  const path = pathWith(world, shipId, out, { finite: true });
  const burns = out.map((n, i): PlannedBurn => {
    const seg = burnSegment(path, draftNodeId(i));
    const tStart = seg?.burnStart ?? n.t;
    const tEnd = seg?.burnEnd ?? n.t;
    return {
      tStart,
      tEnd,
      duration: tEnd - tStart,
      dv: dvMagnitude(n.dv),
      correction: dvMagnitude(n.dv) - dvMagnitude(nodes[i]!.dv),
    };
  });
  return { ok: true, nodes: out, burns, corrections };
}
