/**
 * Patched-conic coasting (decisions S3-7 and S3-8 in planning/sprint-3.md).
 *
 * A trajectory is a list of segments. Each conic segment stores its start state in its parent's
 * frame and ends at the earliest of: impact, SOI exit, SOI entry into a major child, or the
 * horizon. At an SOI event the end state is moved into the next frame, which starts the next
 * segment. Deterministic, and plain data out.
 *
 * Every consumer of `Segment` switches on `kind` with an `assertNever` default, so adding a
 * segment kind (milestone 3's thrust segments) lists every place that must handle it.
 */

import { SECONDS_PER_JULIAN_YEAR } from '../math/units';
import { dot, norm, vec3, type Vec3 } from '../math/vec3';
import { elementsFromState, periapsis, type StateVector } from '../orbital/elements';
import { meanPositionInto, propagateInto } from '../orbital/propagate';
import { findSphereEntry, timeToRadius } from '../orbital/soi';
import {
  arcMayReachBelt,
  beltOf,
  orbitEllipse,
  orbitHyperbolaArc,
  type OrbitArc,
  type OrbitBelt,
} from '../orbital/approach';
import { planeToEcliptic } from '../orbital/frames';
import type { MeanElements } from '../orbital/elements';
import { changeFrame, getBody, majorChildren, type BodyId, type BodySystem } from './body';
import { nodeDvVector, dvMagnitude, type ManeuverNode, type NodeId } from './maneuver';
import type { OrbitState } from './ship';

export type SegmentEnd = 'soi-exit' | 'soi-enter' | 'impact' | 'horizon' | 'maneuver';

export interface ConicSegment {
  kind: 'conic';
  parentId: BodyId;
  /** At tStart, in the parent's frame. */
  r0: Vec3;
  v0: Vec3;
  tStart: number;
  tEnd: number;
  endEvent: SegmentEnd;
  /** The body entered, exited to, or impacted. */
  endTargetId?: BodyId;
  /** The node executed at the end, when endEvent is 'maneuver' (S4-3). */
  endNodeId?: NodeId;
  /** The Δv magnitude applied there, km/s; less than the node's when over budget (S4-4). */
  dvApplied?: number;
  /** The Δv vector applied there, in the parent frame's axes, km/s. */
  dvVector?: Vec3;
}

/** Milestone 3 adds ThrustSegment. */
export type Segment = ConicSegment;

export interface Trajectory {
  segments: Segment[];
  /** Bumped whenever the segments change. */
  version: number;
  /** The inputs the segments were computed from (S4-8): `trajectoryKey`. */
  key: string;
}

export interface TrajectoryOptions {
  maxSegments?: number;
  horizonCap?: number;
  /** The ship's plan; its enabled nodes after the start are applied in t order (S4-3). */
  plan?: readonly ManeuverNode[];
  /** Δv to spend on the plan, km/s (S4-4). Default: unlimited. */
  dvAvailable?: number;
}

/** At most this many segments per trajectory (S3-7). */
export const MAX_SEGMENTS = 5;
/** Safety cap from the trajectory's start (S3-7). */
export const HORIZON_CAP = 10 * SECONDS_PER_JULIAN_YEAR;
/** A segment never ends sooner than this after starting on the boundary it just crossed, s. */
export const MIN_SEGMENT_S = 1;
/** A start this close to the SOI radius (relative), moving out, counts as on the boundary. */
const SOI_BOUNDARY_REL = 1e-9;
/** The entry search's smallest step is the SOI radius over this many times the closing speed. */
const ENTRY_MIN_STEP_DIVISOR = 100;

export function assertNever(x: never): never {
  throw new Error(`Unexpected value: ${JSON.stringify(x)}`);
}

const newState = (): StateVector => ({ r: vec3(0, 0, 0), v: vec3(0, 0, 0) });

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
    default:
      return assertNever(seg.kind);
  }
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
 * at a boundary (so a node's time gives the post-burn state), in its parent's frame. Null if t is
 * before the first segment's start or after the last one's end.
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

/** The body whose frame the next segment is in, after an SOI event; null otherwise. */
function nextParent(sys: BodySystem, seg: Segment): BodyId | null {
  switch (seg.endEvent) {
    case 'soi-exit':
      return getBody(sys, seg.parentId).parentId;
    case 'soi-enter':
      return seg.endTargetId ?? null;
    case 'maneuver':
      return seg.parentId;
    case 'impact':
    case 'horizon':
      return null;
    default:
      return assertNever(seg.endEvent);
  }
}

/** The segment's end state, moved into the next segment's frame (the next segment's start). */
export function transitionState(sys: BodySystem, seg: Segment): OrbitState | null {
  const to = nextParent(sys, seg);
  if (to === null) return null;
  const end = segmentStateAt(sys, seg, seg.tEnd);
  if (seg.endEvent === 'maneuver') {
    const d = seg.dvVector ?? { x: 0, y: 0, z: 0 };
    return {
      parentId: to,
      t: seg.tEnd,
      r: end.r,
      v: { x: end.v.x + d.x, y: end.v.y + d.y, z: end.v.z + d.z },
    };
  }
  const s = changeFrame(sys, end, seg.parentId, to, seg.tEnd);
  return { parentId: to, t: seg.tEnd, r: s.r, v: s.v };
}

interface SegmentEndResult {
  tEnd: number;
  endEvent: SegmentEnd;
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

/**
 * Patched-conic coasting from `start` (S3-7, S3-8), through the plan's enabled nodes (S4-3).
 * A segment also ends at the next node in (tStart, tEnd]; ties with an SOI change or impact go
 * to the node. Segments ending at a node don't count towards `maxSegments`. Deterministic; plain
 * data out.
 */
export function computeTrajectory(
  sys: BodySystem,
  start: OrbitState,
  opts: TrajectoryOptions = {},
): Segment[] {
  const maxSegments = opts.maxSegments ?? MAX_SEGMENTS;
  const tCap = start.t + (opts.horizonCap ?? HORIZON_CAP);
  const nodes = (opts.plan ?? []).filter((n) => n.enabled && n.t > start.t);
  nodes.sort((a, b) => a.t - b.t);
  let dvLeft = opts.dvAvailable ?? Infinity;
  let nextNode = 0;
  const segments: Segment[] = [];
  let coasting = 0;
  let state: OrbitState | null = start;
  let justEntered = false;
  while (state && coasting < maxSegments) {
    // Nodes at or before this segment's start (a tie with the previous end) are passed.
    while (nextNode < nodes.length && nodes[nextNode]!.t <= state.t) nextNode++;
    const node = nodes[nextNode];
    const limit = node && node.t <= tCap ? node.t : tCap;
    const end = findSegmentEnd(sys, state, limit, justEntered);
    const seg: ConicSegment = {
      kind: 'conic',
      parentId: state.parentId,
      r0: { ...state.r },
      v0: { ...state.v },
      tStart: state.t,
      tEnd: end.tEnd,
      endEvent: end.endEvent,
    };
    if (node && end.endEvent === 'horizon' && end.tEnd === node.t) {
      // The segment was cut at the node (ties go to it, S4-3).
      const want = dvMagnitude(node.dv);
      const applied = Math.min(want, Math.max(dvLeft, 0));
      dvLeft -= applied;
      seg.endEvent = 'maneuver';
      seg.endNodeId = node.id;
      seg.dvApplied = applied;
      const pre = segmentStateAt(sys, seg, node.t);
      seg.dvVector = nodeDvVector(sys, seg.parentId, pre, node.dv, applied);
      nextNode++;
    } else {
      coasting++;
      if (end.endTargetId !== undefined) seg.endTargetId = end.endTargetId;
    }
    segments.push(seg);
    justEntered = seg.endEvent === 'soi-enter';
    state = transitionState(sys, seg);
  }
  return segments;
}

/**
 * The cache key of a ship's trajectory inputs (S4-8): its status, orbit, enabled nodes and the
 * Δv available. Numbers are written exactly (`String` of a float64 round-trips).
 */
export function trajectoryKey(
  ship: { status: string; orbit: OrbitState; plan: readonly ManeuverNode[] },
  dvAvailable: number,
): string {
  if (ship.status !== 'coasting') return ship.status;
  const { parentId, t, r, v } = ship.orbit;
  let key = `${parentId}|${t}|${r.x},${r.y},${r.z}|${v.x},${v.y},${v.z}|${dvAvailable}`;
  for (const n of ship.plan) {
    if (n.enabled) key += `|${n.id}@${n.t}:${n.dv.prograde},${n.dv.normal},${n.dv.radial}`;
  }
  return key;
}
