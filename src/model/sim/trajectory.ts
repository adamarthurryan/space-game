/**
 * Patched-conic coasting (decisions S3-7 and S3-8 in planning/archive/sprint-3.md) through finite burns
 * (sprint 11, S11-1 to S11-12 in planning/archive/sprint-11.md).
 *
 * A trajectory is a list of segments. A conic segment stores its start state in its parent's
 * frame and ends at the earliest of: impact, SOI exit, SOI entry into a major child, the start of
 * a burn, or the horizon. A thrust segment holds an integrated piece of a burn (`sim/burn.ts`) as
 * samples, and ends at the burn's end, an impact or an SOI change. At an SOI event the end state
 * is moved into the next frame, which starts the next segment. Deterministic, and plain data out
 * (typed arrays for the samples: `derived` isn't saved).
 *
 * Every consumer of `Segment` switches on `kind` with an `assertNever` default, so adding a
 * segment kind lists every place that must handle it.
 */

import type { ResourceId } from '../../foundation/content/resources';
import { G0, SECONDS_PER_JULIAN_YEAR } from '../../foundation/math/units';
import { dot, norm, vec3, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, periapsis, type StateVector } from '../../foundation/orbital/elements';
import { hermite5 } from '../../foundation/orbital/integrate';
import { meanPositionInto, propagateInto } from '../../foundation/orbital/propagate';
import { findSphereEntry, timeToRadius } from '../../foundation/orbital/soi';
import {
  arcMayReachBelt,
  beltOf,
  orbitEllipse,
  orbitHyperbolaArc,
  type OrbitArc,
  type OrbitBelt,
} from '../../foundation/orbital/approach';
import { planeToEcliptic } from '../../foundation/orbital/frames';
import type { MeanElements } from '../../foundation/orbital/elements';
import { changeFrame, getBody, majorChildren, type BodyId, type BodySystem } from '../system/body';
import {
  burnDirection,
  burnWindow,
  integrateBurn,
  massFlow,
  MIN_SEGMENT_S,
  propellantAt,
  SAMPLE_STRIDE,
  stockMass,
  usablePropellant,
  type ActiveBurn,
  type BurnPlan,
} from './burn';
import { nodeDvVector, dvMagnitude, type ManeuverNode, type NodeId } from './maneuver';
import { rocketDv, type OrbitState } from './ship';

export { MIN_SEGMENT_S };

export type ConicEnd = 'soi-exit' | 'soi-enter' | 'impact' | 'horizon' | 'thrust-start';
export type ThrustEnd = 'thrust-end' | 'soi-exit' | 'soi-enter' | 'impact';
export type SegmentEnd = ConicEnd | ThrustEnd;

export interface ConicSegment {
  kind: 'conic';
  parentId: BodyId;
  /** At tStart, in the parent's frame. */
  r0: Vec3;
  v0: Vec3;
  tStart: number;
  tEnd: number;
  endEvent: ConicEnd;
  /** The body entered, exited to, or impacted. */
  endTargetId?: BodyId;
  /** The node whose burn starts at the end ('thrust-start', S11-7). */
  endNodeId?: NodeId;
}

/** A piece of a burn in one frame (S11-7, S11-10). */
export interface ThrustSegment {
  kind: 'thrust';
  parentId: BodyId;
  tStart: number;
  tEnd: number;
  endEvent: ThrustEnd;
  endTargetId?: BodyId;
  nodeId: NodeId;
  /** The whole burn, across its segments. */
  burnStart: number;
  burnEnd: number;
  /** Unit thrust direction, world axes (S11-3). */
  dir: Vec3;
  /** N, kg at this segment's tStart, kg/s. */
  thrust: number;
  m0: number;
  mdot: number;
  /** km/s: the Δv of the whole burn (decision 117's spend). */
  dvApplied: number;
  /** The reference state at node.t (S11-3), its parent's frame; on the first segment only. */
  ref?: { parentId: BodyId; r: Vec3; v: Vec3 };
  /** S11-11; on the first segment only. */
  late?: boolean;
  /** [t, r, v, a] per step, stride 10 (S11-10). An impulsive node's has two rows at one t. */
  samples: Float64Array;
}

export type Segment = ConicSegment | ThrustSegment;

export const isConic = (s: Segment): s is ConicSegment => s.kind === 'conic';
export const isThrust = (s: Segment): s is ThrustSegment => s.kind === 'thrust';

export interface Trajectory {
  segments: Segment[];
  /** Bumped whenever the segments change. */
  version: number;
  /** The inputs the segments were computed from (S4-8): `trajectoryKey`. */
  key: string;
}

/** What sets burn durations (S11-2). */
export interface Propulsion {
  /** Flying mass now (the stack's), kg; total thrust, N; combined Isp, s. */
  mass: number;
  thrust: number;
  isp: number;
  /**
   * What `mass` is made of. With it, the mass and Δv after each burn are re-summed from the stock
   * that burn leaves, exactly as `burn-end` and `stackStats` will (S11-55); without it, they are
   * `m0 − ṁ·D` and the Δv less the burn's.
   */
  stock?: PropulsionStock;
}

/** The root's stock and what else is flown, as `stackStats` sums them (S11-55). */
export interface PropulsionStock {
  /** The root's dry mass, kg. */
  dry: number;
  /** The other members' wet masses, kg, in stack order. */
  others: readonly number[];
  /** The root's propellant per resource, kg, and the engines' mixture (mass fractions). */
  propellant: Partial<Record<ResourceId, number>>;
  mixture: Partial<Record<ResourceId, number>>;
}

export interface TrajectoryOptions {
  maxSegments?: number;
  horizonCap?: number;
  /** The ship's plan; its enabled nodes after the start are flown in t order (S4-3, S11-1). */
  plan?: readonly ManeuverNode[];
  /** Δv to spend on the plan, km/s (S4-4). Default: unlimited. */
  dvAvailable?: number;
  /** Required with a plan that has enabled nodes; without thrust no burn is reached. */
  propulsion?: Propulsion;
  /** The ship's running burn (S11-6): continued from its frozen numbers. */
  burn?: ActiveBurn | null;
  /** Planning only (S11-1): these nodes are instant Δv at node.t. */
  impulsive?: ReadonlySet<NodeId>;
}

/** At most this many segments per trajectory (S3-7). */
export const MAX_SEGMENTS = 5;
/** Safety cap from the trajectory's start (S3-7). */
export const HORIZON_CAP = 10 * SECONDS_PER_JULIAN_YEAR;
/** A start this close to the SOI radius (relative), moving out, counts as on the boundary. */
const SOI_BOUNDARY_REL = 1e-9;
/** The entry search's smallest step is the SOI radius over this many times the closing speed. */
const ENTRY_MIN_STEP_DIVISOR = 100;

export function assertNever(x: never): never {
  throw new Error(`Unexpected value: ${JSON.stringify(x)}`);
}

const newState = (): StateVector => ({ r: vec3(0, 0, 0), v: vec3(0, 0, 0) });

/** Row i of a thrust segment's samples, into `out` (r, v) and `acc`. */
function sampleRow(samples: Float64Array, i: number, out: StateVector, acc: Vec3): number {
  const o = i * SAMPLE_STRIDE;
  out.r.x = samples[o + 1]!;
  out.r.y = samples[o + 2]!;
  out.r.z = samples[o + 3]!;
  out.v.x = samples[o + 4]!;
  out.v.y = samples[o + 5]!;
  out.v.z = samples[o + 6]!;
  acc.x = samples[o + 7]!;
  acc.y = samples[o + 8]!;
  acc.z = samples[o + 9]!;
  return samples[o]!;
}

const hermiteA = newState();
const hermiteB = newState();
const accA = vec3(0, 0, 0);
const accB = vec3(0, 0, 0);

/**
 * A thrust segment's state at t, clamped to its span: the interval found by binary search and
 * interpolated with quintic Hermite from r, v and a at both ends (S11-10).
 */
function thrustStateAt(seg: ThrustSegment, t: number, out: StateVector): StateVector {
  const s = seg.samples;
  const n = s.length / SAMPLE_STRIDE;
  if (!(t > s[0]!)) {
    sampleRow(s, 0, out, accA);
    return out;
  }
  if (t >= s[(n - 1) * SAMPLE_STRIDE]!) {
    sampleRow(s, n - 1, out, accA);
    return out;
  }
  // The last row with t_i ≤ t.
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (s[mid * SAMPLE_STRIDE]! <= t) lo = mid;
    else hi = mid;
  }
  const t0 = sampleRow(s, lo, hermiteA, accA);
  const t1 = sampleRow(s, lo + 1, hermiteB, accB);
  return hermite5(t0, hermiteA.r, hermiteA.v, accA, t1, hermiteB.r, hermiteB.v, accB, t, out);
}

/** State in the segment's parent frame at t ∈ [tStart, tEnd]. */
export function segmentStateAt(
  sys: BodySystem,
  seg: Segment,
  t: number,
  out: StateVector = newState(),
): StateVector {
  switch (seg.kind) {
    case 'conic':
      return propagateInto(
        out,
        getBody(sys, seg.parentId).mu,
        { r: seg.r0, v: seg.v0 },
        t - seg.tStart,
      );
    case 'thrust':
      return thrustStateAt(seg, t, out);
    default:
      return assertNever(seg);
  }
}

/** The first state of a segment, for either kind (a fresh object). */
export function segmentStart(seg: Segment): StateVector {
  switch (seg.kind) {
    case 'conic':
      return { r: { ...seg.r0 }, v: { ...seg.v0 } };
    case 'thrust':
      return segmentEndState(seg, 0);
    default:
      return assertNever(seg);
  }
}

/** Row `row` of a thrust segment (−1: the last) as a fresh state. */
function segmentEndState(seg: ThrustSegment, row: number): StateVector {
  const n = seg.samples.length / SAMPLE_STRIDE;
  const out = newState();
  sampleRow(seg.samples, row < 0 ? n - 1 : row, out, vec3(0, 0, 0));
  return out;
}

/** The node's first thrust segment on the trajectory (its burn), or undefined if not flown. */
export function burnSegment(
  segments: readonly Segment[],
  nodeId: NodeId,
): ThrustSegment | undefined {
  for (const s of segments) if (s.kind === 'thrust' && s.nodeId === nodeId) return s;
  return undefined;
}

/** The index of the first segment after the node's burn; 0 if the trajectory doesn't fly it. */
export function afterBurnIndex(segments: readonly Segment[], nodeId: NodeId): number {
  for (let i = segments.length - 1; i >= 0; i--) {
    const s = segments[i]!;
    if (s.kind === 'thrust' && s.nodeId === nodeId) return i + 1;
  }
  return 0;
}

/** A ship's state at a time, from its trajectory (S5-10). */
export interface TrajectoryPoint {
  segmentIndex: number;
  parentId: BodyId;
  /** In the segment's parent frame. */
  state: StateVector;
}

/**
 * The state at t from the segments (S5-10): the segment with tStart ≤ t ≤ tEnd, the later one
 * at a boundary (so an impulsive node's time gives the post-burn state), in its parent's frame.
 * Null if t is before the first segment's start or after the last one's end.
 */
export function trajectoryStateAt(
  sys: BodySystem,
  segments: readonly Segment[],
  t: number,
  out: StateVector = newState(),
): TrajectoryPoint | null {
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i]!;
    if (seg.tStart <= t && t <= seg.tEnd) {
      return { segmentIndex: i, parentId: seg.parentId, state: segmentStateAt(sys, seg, t, out) };
    }
  }
  return null;
}

/** The body whose frame the next segment is in; null if the trajectory ends there. */
function nextParent(sys: BodySystem, seg: Segment): BodyId | null {
  const end: SegmentEnd = seg.endEvent;
  switch (end) {
    case 'soi-exit':
      return getBody(sys, seg.parentId).parentId;
    case 'soi-enter':
      return seg.endTargetId ?? null;
    case 'thrust-start':
    case 'thrust-end':
      return seg.parentId;
    case 'impact':
    case 'horizon':
      return null;
    default:
      return assertNever(end);
  }
}

/** The segment's end state, moved into the next segment's frame (the next segment's start). */
export function transitionState(sys: BodySystem, seg: Segment): OrbitState | null {
  const to = nextParent(sys, seg);
  if (to === null) return null;
  // A thrust segment's last sample is its integrated end state, exactly.
  const end = seg.kind === 'thrust' ? segmentEndState(seg, -1) : segmentStateAt(sys, seg, seg.tEnd);
  if (to === seg.parentId) return { parentId: to, t: seg.tEnd, r: end.r, v: end.v };
  const s = changeFrame(sys, end, seg.parentId, to, seg.tEnd);
  return { parentId: to, t: seg.tEnd, r: s.r, v: s.v };
}

interface SegmentEndResult {
  tEnd: number;
  endEvent: ConicEnd;
  endTargetId?: BodyId;
}

/** The belt filter's margin for rounding, as a fraction of the belt's outer radius (S10-20). */
const BELT_MARGIN = 1e-10;

/**
 * The belt a body on rails stays in (S10-20): its radius band and plane slab, when only its node
 * and periapsis precess; null if a, e or i change.
 */
function beltOfOrbit(m: MeanElements): OrbitBelt | null {
  const r = m.rates;
  if (r && (r.a || r.e || r.i)) return null;
  const z = { x: 0, y: 0, z: 1 };
  return beltOf(m.a, m.e, m.i, m.plane ? planeToEcliptic(m.plane, z) : z);
}

/** The earliest event of a conic from `start` before tCap (S3-8). */
function findSegmentEnd(
  sys: BodySystem,
  start: OrbitState,
  tCap: number,
  justEntered: boolean,
): SegmentEndResult {
  const parent = getBody(sys, start.parentId);
  const mu = parent.mu;
  const s0: StateVector = { r: start.r, v: start.v };
  const t0 = start.t;

  let best: SegmentEndResult = { tEnd: tCap, endEvent: 'horizon' };
  const consider = (t: number | null, r: SegmentEndResult) => {
    // Strictly earlier only: ties go to the candidate considered first.
    if (t !== null && t < best.tEnd) best = r;
  };

  // Impact, inbound at the top of the atmosphere.
  const dtImpact = timeToRadius(mu, s0, parent.radius + parent.atmosphereHeight, 'inbound');
  if (dtImpact !== null) {
    const t = t0 + dtImpact;
    consider(t, { tEnd: t, endEvent: 'impact', endTargetId: parent.id });
  }

  // SOI exit, outbound; the root has none.
  if (parent.parentId !== null && parent.soiRadius !== undefined) {
    let dtExit = timeToRadius(mu, s0, parent.soiRadius, 'outbound');
    // A start on the boundary, moving out (a node tied with the exit, S4-3), exits at once.
    if (
      dtExit === null &&
      norm(s0.r) >= parent.soiRadius * (1 - SOI_BOUNDARY_REL) &&
      dot(s0.r, s0.v) > 0
    ) {
      dtExit = 0;
    }
    if (dtExit !== null) {
      const t = t0 + (justEntered ? Math.max(dtExit, MIN_SEGMENT_S) : dtExit);
      consider(t, { tEnd: t, endEvent: 'soi-exit', endTargetId: parent.parentId });
    }
  }

  // SOI entry into a major child whose radial band overlaps the ship's.
  const el = elementsFromState(mu, s0);
  const rp = periapsis(el);
  const ra = el.e < 1 ? el.p / (1 - el.e) : Infinity;
  const vp = Math.sqrt((mu * (1 + el.e)) / rp);
  const ship = newState();
  const childPos = vec3(0, 0, 0);
  // The path this segment can fly, for the belt filter (S10-20): the ellipse, or the hyperbola's
  // arc up to the impact, exit or cap found so far.
  let arc: OrbitArc | null | undefined;
  const shipArc = (): OrbitArc | null => {
    if (arc !== undefined) return arc;
    if (el.e < 1) arc = orbitEllipse(mu, s0);
    else {
      const end = propagateInto(newState(), mu, s0, best.tEnd - t0);
      arc = Number.isFinite(best.tEnd) ? orbitHyperbolaArc(mu, s0, end) : null;
    }
    return arc;
  };
  for (const child of majorChildren(sys, parent.id)) {
    const orbit = child.orbit;
    const R = child.soiRadius;
    if (!orbit || R === undefined) continue;
    const q = orbit.a * (1 - orbit.e);
    const Q = orbit.a * (1 + orbit.e);
    if (q - R > ra || Q + R < rp) continue;
    // A path that never comes near the belt the child stays in can't enter its SOI (S10-20).
    const belt = beltOfOrbit(orbit);
    const path = belt ? shipArc() : null;
    if (belt && path && !arcMayReachBelt(path, belt, R + BELT_MARGIN * (Q + R))) continue;
    const vChild = Math.sqrt((mu * (1 + orbit.e)) / q);
    const vMax = vp + vChild;
    const f = (t: number) => {
      propagateInto(ship, mu, s0, t - t0);
      meanPositionInto(orbit, t, childPos);
      return Math.hypot(ship.r.x - childPos.x, ship.r.y - childPos.y, ship.r.z - childPos.z) - R;
    };
    const t = findSphereEntry(f, t0, best.tEnd, vMax, R / (ENTRY_MIN_STEP_DIVISOR * vMax));
    consider(t, { tEnd: t ?? 0, endEvent: 'soi-enter', endTargetId: child.id });
  }
  return best;
}

/** A zero-length thrust segment: an impulsive node's instant Δv at t (S11-1, planning only). */
function impulsiveSegment(
  parentId: BodyId,
  t: number,
  pre: StateVector,
  d: Vec3,
  nodeId: NodeId,
  dvApplied: number,
  mass: number,
): ThrustSegment {
  const samples = new Float64Array(2 * SAMPLE_STRIDE);
  const rows: [Vec3, Vec3][] = [
    [pre.r, pre.v],
    [pre.r, { x: pre.v.x + d.x, y: pre.v.y + d.y, z: pre.v.z + d.z }],
  ];
  rows.forEach(([r, v], i) => {
    samples.set([t, r.x, r.y, r.z, v.x, v.y, v.z, 0, 0, 0], i * SAMPLE_STRIDE);
  });
  const m = norm(d);
  return {
    kind: 'thrust',
    parentId,
    tStart: t,
    tEnd: t,
    endEvent: 'thrust-end',
    nodeId,
    burnStart: t,
    burnEnd: t,
    dir: m > 0 ? { x: d.x / m, y: d.y / m, z: d.z / m } : vec3(0, 0, 0),
    thrust: 0,
    m0: mass,
    mdot: 0,
    dvApplied,
    ref: { parentId, r: { ...pre.r }, v: { ...pre.v } },
    samples,
  };
}

/**
 * Patched-conic coasting from `start` (S3-7, S3-8) through the plan's enabled nodes as finite
 * burns (S11-1 to S11-4): a conic ends at a burn's start ('thrust-start'), the burn is integrated
 * into thrust segments, and coasting goes on from its end. Burns spend the Δv node by node (S4-4)
 * and run in t order; one that would start before the previous burn's end or the start starts
 * late (S11-11). A running burn (`opts.burn`) is continued first from its frozen numbers.
 * Nodes in `opts.impulsive` are instant Δv at node.t, as before sprint 11 (planning only): those
 * at or before a segment's start are passed, and ties with an SOI change or impact go to them.
 * Neither 'thrust-start' conics nor thrust segments count towards `maxSegments`. Deterministic;
 * plain data out.
 */
export function computeTrajectory(
  sys: BodySystem,
  start: OrbitState,
  opts: TrajectoryOptions = {},
): Segment[] {
  const maxSegments = opts.maxSegments ?? MAX_SEGMENTS;
  const tCap = start.t + (opts.horizonCap ?? HORIZON_CAP);
  const impulsive = opts.impulsive;
  const running = opts.burn && opts.burn.tEnd > start.t ? opts.burn : null;
  // Every enabled finite node is flown (executed ones leave the plan); impulsive ones only after
  // the start, as before (S11-31).
  const nodes = (opts.plan ?? []).filter(
    (n) => n.enabled && n.id !== running?.nodeId && (impulsive?.has(n.id) ? n.t > start.t : true),
  );
  nodes.sort((a, b) => a.t - b.t);
  const p = opts.propulsion;
  const mdot = p ? massFlow(p) : 0;
  const ve = p ? p.isp * G0 : 0;
  let mass = p?.mass ?? 0;
  let dvLeft = opts.dvAvailable ?? Infinity;
  // The stock after the burns so far, re-summed as execution will (S11-55); null once a burn
  // can't be followed that way (an impulsive node).
  let stock = p?.stock ?? null;
  const afterBurn = (b: ActiveBurn | null) => {
    if (!stock || !p) return;
    if (b) stock = { ...stock, propellant: propellantAt(b, b.tEnd) };
    mass = stockMass(stock);
    dvLeft = rocketDv(p.isp, mass, usablePropellant(stock));
  };

  const segments: Segment[] = [];
  let state: OrbitState | null = start;
  let justEntered = false;
  // No burn starts before this (S11-11): the start, then the previous burn's end.
  let freeFrom = start.t;
  const flown = (segs: ThrustSegment[]) => {
    segments.push(...segs);
    const last = segs[segs.length - 1]!;
    state = transitionState(sys, last);
    justEntered = false;
    freeFrom = last.tEnd;
  };

  if (running) {
    const b = running;
    flown(
      integrateBurn(sys, start, {
        nodeId: b.nodeId,
        tStart: b.tStart,
        tEnd: b.tEnd,
        dir: b.dir,
        thrust: b.thrust,
        m0: b.m0,
        mdot: b.mdot,
        dvApplied: b.dvApplied,
      }),
    );
    // The Δv still to come in it is spent from the Δv available now.
    const veBurn = b.mdot > 0 ? b.thrust / (b.mdot * 1000) : 0;
    const mNow = b.m0 - b.mdot * (Math.max(start.t, b.tStart) - b.tStart);
    mass = b.m0 - b.mdot * (b.tEnd - b.tStart);
    if (veBurn > 0 && mass > 0) dvLeft -= veBurn * Math.log(mNow / mass);
    // The stock it leaves is its ignition stock less ṁ·D (S11-15).
    afterBurn(b);
  }

  let coasting = 0;
  let k = 0;
  while (state && coasting < maxSegments) {
    const s0: OrbitState = state;
    const node = nodes[k];
    let limit = tCap;
    let kind: 'none' | 'impulsive' | 'finite' = 'none';
    let applied = 0;
    let duration = 0;
    let late = false;
    if (node) {
      applied = Math.min(dvMagnitude(node.dv), Math.max(dvLeft, 0));
      if (impulsive?.has(node.id)) {
        // A node at or before this segment's start (a tie with the previous end) is passed.
        if (node.t <= s0.t) {
          k++;
          continue;
        }
        if (node.t <= tCap) {
          limit = node.t;
          kind = 'impulsive';
        }
      } else {
        // Without propulsion no burn is reached.
        if (!p) {
          k++;
          continue;
        }
        // Without thrust nothing is applied: a zero burn, passed at node.t (S11-2).
        if (!(mdot > 0)) applied = 0;
        const w = burnWindow(node.t, applied, mass, p);
        let tStart = w.tStart;
        if (tStart < freeFrom) {
          tStart = freeFrom;
          late = true;
        }
        duration = w.duration;
        if (tStart <= tCap) {
          limit = tStart;
          kind = 'finite';
        }
      }
    }

    const end = findSegmentEnd(sys, s0, limit, justEntered);
    const seg: ConicSegment = {
      kind: 'conic',
      parentId: s0.parentId,
      r0: { ...s0.r },
      v0: { ...s0.v },
      tStart: s0.t,
      tEnd: end.tEnd,
      endEvent: end.endEvent,
    };
    if (!node || kind === 'none' || end.endEvent !== 'horizon' || end.tEnd !== limit) {
      coasting++;
      if (end.endTargetId !== undefined) seg.endTargetId = end.endTargetId;
      segments.push(seg);
      justEntered = seg.endEvent === 'soi-enter';
      state = transitionState(sys, seg);
      continue;
    }

    // The segment was cut at the burn's start (ties go to it, S4-3).
    seg.endEvent = 'thrust-start';
    seg.endNodeId = node.id;
    segments.push(seg);
    dvLeft -= applied;
    k++;
    if (kind === 'impulsive') {
      const pre = segmentStateAt(sys, seg, node.t);
      const d = nodeDvVector(sys, seg.parentId, pre, node.dv, applied);
      flown([impulsiveSegment(seg.parentId, node.t, pre, d, node.id, applied, mass)]);
      if (ve > 0) mass *= Math.exp(-applied / ve);
      stock = null;
      continue;
    }
    // The reference state: the coasting state at node.t (S11-3).
    const ref = segmentStateAt(sys, seg, node.t);
    const tStart = seg.tEnd;
    const begin = transitionState(sys, seg)!;
    const boundary =
      justEntered && tStart - seg.tStart < MIN_SEGMENT_S ? seg.tStart + MIN_SEGMENT_S : undefined;
    const plan: BurnPlan = {
      nodeId: node.id,
      tStart,
      tEnd: tStart + duration,
      dir: burnDirection(sys, seg.parentId, ref, node.dv),
      thrust: p!.thrust,
      m0: mass,
      mdot,
      dvApplied: applied,
      ref: { parentId: seg.parentId, r: ref.r, v: ref.v },
    };
    if (late) plan.late = true;
    flown(integrateBurn(sys, begin, plan, boundary));
    mass -= mdot * duration;
    // A burn with nothing to fly leaves the stock alone (S11-42).
    if (stock) {
      afterBurn(
        plan.tEnd > plan.tStart
          ? { ...plan, propellant0: stock.propellant, mixture: stock.mixture }
          : null,
      );
    }
  }
  return segments;
}

/**
 * The cache key of a ship's trajectory inputs (S4-8, S11-12): its status, orbit, enabled nodes,
 * the Δv available, the propulsion (it sets burn durations) and the running burn. Numbers are
 * written exactly (`String` of a float64 round-trips).
 */
export function trajectoryKey(
  ship: {
    status: string;
    orbit: OrbitState;
    plan: readonly ManeuverNode[];
    burn?: ActiveBurn | null;
  },
  dvAvailable: number,
  propulsion?: Propulsion,
): string {
  if (ship.status !== 'coasting') return ship.status;
  const { parentId, t, r, v } = ship.orbit;
  let key = `${parentId}|${t}|${r.x},${r.y},${r.z}|${v.x},${v.y},${v.z}|${dvAvailable}`;
  if (propulsion) key += `|${propulsion.mass},${propulsion.thrust},${propulsion.isp}`;
  const st = propulsion?.stock;
  if (st) {
    const rec = (o: Partial<Record<string, number>>) =>
      Object.entries(o)
        .map(([r, kg]) => `${r}:${String(kg)}`)
        .join(',');
    key += `|stock:${st.dry};${st.others.join(',')};${rec(st.propellant)};${rec(st.mixture)}`;
  }
  const b = ship.burn;
  if (b) {
    key +=
      `|burn:${b.nodeId}@${b.tStart}-${b.tEnd}:${b.dir.x},${b.dir.y},${b.dir.z}` +
      `:${b.thrust},${b.m0},${b.mdot},${b.dvApplied}`;
  }
  for (const n of ship.plan) {
    if (n.enabled) key += `|${n.id}@${n.t}:${n.dv.prograde},${n.dv.normal},${n.dv.radial}`;
  }
  return key;
}
