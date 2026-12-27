/**
 * Finite burns (sprint 11, decisions S11-2 to S11-4, S11-9, S11-10 in planning/archive/sprint-11.md).
 *
 * Every enabled node is a burn at full thrust, half its Δv delivered at the node's time, fixed in
 * inertial space along the node's Δv direction (from the coasting state at the node's time), with
 * mass falling linearly in time. `integrateBurn` integrates one burn from a start state into thrust segments,
 * ending a segment at the burn's end, an impact or an SOI change; after an SOI change the burn
 * goes on in the next frame with the same direction and mass law. Deterministic; plain data out.
 */

import type { ResourceId } from '../../foundation/content/resources';
import { G0 } from '../../foundation/math/units';
import type { Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import type { LocalDv } from '../../foundation/orbital/frames';
import {
  dormandPrince,
  type Derivative,
  type IntegrateEvent,
} from '../../foundation/orbital/integrate';
import { meanPositionInto } from '../../foundation/orbital/propagate';
import { peakOrbitSpeed } from '../../foundation/orbital/soi';
import {
  changeFrame,
  getBody,
  majorChildren,
  type Body,
  type BodyId,
  type BodySystem,
} from '../system/body';
import { nodeDvVector, type NodeId } from './maneuver';
import type { OrbitState, ShipId } from './ship';
import {
  trajectoryStateAt,
  type Propulsion,
  type PropulsionStock,
  type ThrustSegment,
  type ThrustEnd,
} from './trajectory';
import type { World } from './world';

/** The numbers of a running burn, frozen at ignition (S11-6). Plain data: saved with the ship. */
export interface ActiveBurn {
  nodeId: NodeId;
  tStart: number;
  tEnd: number;
  /** Unit thrust direction, world axes. */
  dir: Vec3;
  /** N */
  thrust: number;
  /** kg/s */
  mdot: number;
  /** Flying kg at tStart. */
  m0: number;
  /** km/s */
  dvApplied: number;
  /** The root's propellant per resource at ignition, and the engines' mixture. */
  propellant0: Partial<Record<ResourceId, number>>;
  mixture: Partial<Record<ResourceId, number>>;
}

/** One burn as `integrateBurn` flies it: its window, direction and mass law. */
export interface BurnPlan {
  nodeId: NodeId;
  /** The whole burn, s. */
  tStart: number;
  tEnd: number;
  dir: Vec3;
  /** N, kg at tStart, kg/s. */
  thrust: number;
  m0: number;
  mdot: number;
  /** km/s */
  dvApplied: number;
  /** The reference state at node.t (S11-3), put on the first segment. */
  ref?: { parentId: BodyId; r: Vec3; v: Vec3 };
  /** S11-11, put on the first segment. */
  late?: boolean;
}

/** A thrust segment's sample row: [t, rx, ry, rz, vx, vy, vz, ax, ay, az] (S11-10). */
export const SAMPLE_STRIDE = 10;
/** At least this many sample intervals per thrust segment (S11-10). */
export const MIN_BURN_INTERVALS = 16;
/** A burn piece shorter than this is integrated as a point, s. */
const MIN_BURN_SPAN = 1e-6;
/** A segment never ends sooner than this after starting on the boundary it just crossed, s. */
export const MIN_SEGMENT_S = 1;
/** The entry bound's floor is the SOI radius over this many times the closing speed (S11-9). */
const ENTRY_MIN_STEP_DIVISOR = 100;
/** A start this close to the SOI radius (relative), moving out, counts as on the boundary. */
const SOI_BOUNDARY_REL = 1e-9;

/** Exhaust velocity Isp·g0, km/s. */
const exhaust = (isp: number) => isp * G0;

/** Mass flow at full thrust, kg/s (N / (s · m/s²)); 0 without thrust. */
export const massFlow = (p: Propulsion): number =>
  p.thrust > 0 && p.isp > 0 ? p.thrust / (p.isp * G0 * 1000) : 0;

/**
 * How long after its start a burn of `duration` s from `m0` kg at `mdot` kg/s has delivered half
 * its Δv, s (S11-2, revised in step 5): with mass linear in time, m(t½) = √(m0·m1), so
 * t½ = D / (1 + √(m1/m0)); D/2 for a short burn.
 */
export function burnLead(duration: number, m0: number, mdot: number): number {
  if (!(duration > 0)) return 0;
  const m1 = m0 - mdot * duration;
  return duration / (1 + Math.sqrt(Math.max(m1, 0) / m0));
}

/**
 * Start, end and duration of a burn of `dv` km/s from `mass` kg at full thrust, placed so half its
 * Δv is delivered at `nodeT` (S11-2, revised in step 5): the propellant is the rocket equation's,
 * as `planBudget` spends it. Needs thrust.
 */
export function burnWindow(
  nodeT: number,
  dv: number,
  mass: number,
  p: Propulsion,
): { tStart: number; tEnd: number; duration: number; mdot: number; lead: number } {
  const mdot = massFlow(p);
  const dm = dv > 0 ? mass * -Math.expm1(-dv / exhaust(p.isp)) : 0;
  const duration = mdot > 0 ? dm / mdot : dm > 0 ? Infinity : 0;
  // t½ = D / (1 + e^(−Δv/2ve)).
  const lead = duration > 0 ? duration / (1 + Math.exp(-dv / (2 * exhaust(p.isp)))) : 0;
  const tStart = nodeT - lead;
  return { tStart, tEnd: tStart + duration, duration, mdot, lead };
}

/** Unit direction in world axes from the reference state (S11-3); zero for a zero Δv. */
export function burnDirection(
  sys: BodySystem,
  parentId: BodyId,
  ref: StateVector,
  dv: LocalDv,
): Vec3 {
  return nodeDvVector(sys, parentId, ref, dv, 1);
}

/** The flying mass on a thrust segment at t, kg (S11-4). */
export const massAt = (seg: ThrustSegment, t: number): number =>
  seg.m0 - seg.mdot * (t - seg.tStart);

/** The flying mass `stackStats` sums from a stock: the root's dry and stock, then the rest (S11-55). */
export function stockMass(stock: PropulsionStock): number {
  let propellant = 0;
  for (const kg of Object.values(stock.propellant)) propellant += kg ?? 0;
  let total = stock.dry + propellant;
  for (const m of stock.others) total += m;
  return total;
}

/** The most the engines can burn from a stock at its mixture, kg, as `shipStats` finds it. */
export function usablePropellant(stock: PropulsionStock): number {
  let usable = Infinity;
  for (const [r, f] of Object.entries(stock.mixture) as [ResourceId, number][]) {
    if (f > 0) usable = Math.min(usable, (stock.propellant[r] ?? 0) / f);
  }
  return Number.isFinite(usable) ? usable : 0;
}

/** The root's propellant per resource at t during a running burn (S11-14), never below 0. */
export function propellantAt(burn: ActiveBurn, t: number): Partial<Record<ResourceId, number>> {
  const dm = burn.mdot * (Math.min(t, burn.tEnd) - burn.tStart);
  const out: Partial<Record<ResourceId, number>> = { ...burn.propellant0 };
  for (const [r, f] of Object.entries(burn.mixture) as [ResourceId, number][]) {
    if (!(f > 0)) continue;
    const before = burn.propellant0[r] ?? 0;
    const left = before - dm * f;
    out[r] = left < 1e-9 * Math.max(1, before) ? 0 : left;
  }
  return out;
}

/**
 * The running burn a thrust segment belongs to, frozen at its ignition (S11-6): `seg` is the
 * burn's first segment (its tStart is the burn's start), and the stock and mixture are the root's
 * at ignition.
 */
export function activeBurnOf(
  seg: ThrustSegment,
  propellant0: Partial<Record<ResourceId, number>>,
  mixture: Partial<Record<ResourceId, number>>,
): ActiveBurn {
  return {
    nodeId: seg.nodeId,
    tStart: seg.burnStart,
    tEnd: seg.burnEnd,
    dir: { ...seg.dir },
    thrust: seg.thrust,
    mdot: seg.mdot,
    m0: seg.m0 - seg.mdot * (seg.tStart - seg.burnStart),
    dvApplied: seg.dvApplied,
    propellant0: { ...propellant0 },
    mixture: { ...mixture },
  };
}

/**
 * Ends the ship's running burn at `t` (S11-14): the orbit is re-based on the burn's state at t
 * from the trajectory, the propellant set to the ignition stock less `ṁ·(t − tStart)` at the
 * mixture, and `ship.burn` cleared. The caller removes the node and refreshes the ship. Nothing
 * happens if the ship isn't burning.
 */
export function stopBurn(world: World, shipId: ShipId, t: number): void {
  const ship = world.ships[shipId];
  const burn = ship?.burn;
  if (!ship || !burn) return;
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  const p = trajectoryStateAt(world.system, segments, t);
  if (!p) throw new Error(`No state for ${shipId} at ${t}`);
  ship.orbit = { parentId: p.parentId, t, r: { ...p.state.r }, v: { ...p.state.v } };
  ship.propellant = propellantAt(burn, t);
  ship.burn = null;
}

/** The Δv still to come in the burn from t, km/s. */
const dvLeftAt = (b: BurnPlan, ve: number, t: number): number => {
  const m = b.m0 - b.mdot * (t - b.tStart);
  const mEnd = b.m0 - b.mdot * (b.tEnd - b.tStart);
  return m > mEnd && mEnd > 0 ? ve * Math.log(m / mEnd) : 0;
};

interface Child {
  body: Body;
  R: number;
  /** The child's fastest speed on its orbit, km/s. */
  vMax: number;
}

/**
 * The thrust segments of a burn from `start` (at its start, or inside it after an SOI change or a
 * re-base) to its end or an impact (S11-9). `exitNotBefore` keeps a start just inside a sphere
 * it entered from exiting at once (`MIN_SEGMENT_S`).
 */
export function integrateBurn(
  sys: BodySystem,
  start: OrbitState,
  burn: BurnPlan,
  exitNotBefore?: number,
): ThrustSegment[] {
  const segments: ThrustSegment[] = [];
  const ve = burn.mdot > 0 ? burn.thrust / (burn.mdot * 1000) : 0;
  const { dir } = burn;
  let state: OrbitState = start;
  let notBefore = exitNotBefore;
  // An SOI change into a child and straight back out is the only loop; the step count bounds it.
  for (;;) {
    const parent = getBody(sys, state.parentId);
    const mu = parent.mu;
    const t0 = state.t;
    const tEnd = burn.tEnd;
    const span = tEnd - t0;
    const r0 = Math.hypot(state.r.x, state.r.y, state.r.z);
    const v0 = Math.hypot(state.v.x, state.v.y, state.v.z);

    // a = −μ r/|r|³ + (F/m(t))·û / 1000, km/s² (S11-4).
    const f: Derivative = (t, y, dy) => {
      const x = y[0]!;
      const yy = y[1]!;
      const z = y[2]!;
      const r2 = x * x + yy * yy + z * z;
      const k = -mu / (r2 * Math.sqrt(r2));
      const acc = burn.thrust / (burn.m0 - burn.mdot * (t - burn.tStart)) / 1000;
      dy[0] = y[3]!;
      dy[1] = y[4]!;
      dy[2] = y[5]!;
      dy[3] = k * x + acc * dir.x;
      dy[4] = k * yy + acc * dir.y;
      dy[5] = k * z + acc * dir.z;
    };

    const ids: { id: string; end: ThrustEnd; target: BodyId }[] = [];
    const events: IntegrateEvent[] = [];
    const radius = (y: Float64Array) => Math.hypot(y[0]!, y[1]!, y[2]!);
    // Impact, inbound at the top of the atmosphere.
    const rImpact = parent.radius + parent.atmosphereHeight;
    events.push({ id: 'impact', g: (_t, y) => radius(y) - rImpact, direction: -1 });
    ids.push({ id: 'impact', end: 'impact', target: parent.id });
    // SOI exit, outbound; the root has none.
    let exitNow = false;
    if (parent.parentId !== null && parent.soiRadius !== undefined) {
      const Rsoi = parent.soiRadius;
      const ev: IntegrateEvent = { id: 'soi-exit', g: (_t, y) => radius(y) - Rsoi, direction: 1 };
      if (notBefore !== undefined) ev.notBefore = notBefore;
      events.push(ev);
      ids.push({ id: 'soi-exit', end: 'soi-exit', target: parent.parentId });
      // A start on the boundary, moving out (a burn starting at the exit), exits at once.
      const rv = state.r.x * state.v.x + state.r.y * state.v.y + state.r.z * state.v.z;
      exitNow = notBefore === undefined && r0 >= Rsoi * (1 - SOI_BOUNDARY_REL) && rv > 0;
    }
    // SOI entry into the major children whose band the burn may reach: the radius moves at most
    // (|v| + Δv left)·span from here.
    const reach = (v0 + dvLeftAt(burn, ve, t0)) * span;
    const children: Child[] = [];
    for (const child of majorChildren(sys, parent.id)) {
      const orbit = child.orbit;
      const R = child.soiRadius;
      if (!orbit || R === undefined) continue;
      const q = orbit.a * (1 - orbit.e);
      const Q = orbit.a * (1 + orbit.e);
      if (q - R > r0 + reach || Q + R < r0 - reach) continue;
      const vMax = peakOrbitSpeed(orbit);
      children.push({ body: child, R, vMax });
      const pos = { x: 0, y: 0, z: 0 };
      const id = `enter:${child.id}`;
      events.push({
        id,
        g: (t, y) => {
          meanPositionInto(orbit, t, pos);
          return Math.hypot(y[0]! - pos.x, y[1]! - pos.y, y[2]! - pos.z) - R;
        },
        direction: -1,
      });
      ids.push({ id, end: 'soi-enter', target: child.id });
    }

    const pos = { x: 0, y: 0, z: 0 };
    const capInterval = span / MIN_BURN_INTERVALS;
    // The step can't jump an SOI entry: the distance to each sphere over the closing speed, with a
    // floor (S11-9, decision 97's conservative bound).
    const maxStep = (t: number, y: Float64Array): number => {
      let h = capInterval;
      if (children.length === 0) return h;
      const v = Math.hypot(y[3]!, y[4]!, y[5]!) + dvLeftAt(burn, ve, t);
      for (const c of children) {
        meanPositionInto(c.body.orbit!, t, pos);
        const d = Math.hypot(y[0]! - pos.x, y[1]! - pos.y, y[2]! - pos.z) - c.R;
        const vRel = v + c.vMax;
        h = Math.min(h, Math.max(d / vRel, c.R / (ENTRY_MIN_STEP_DIVISOR * vRel)));
      }
      return h;
    };

    const y0 = Float64Array.of(state.r.x, state.r.y, state.r.z, state.v.x, state.v.y, state.v.z);
    const res = exitNow
      ? null
      : // A burn shorter than a microsecond is a point, like one with nothing left: its steps
        // (a sixteenth of the span) would be below t's resolution.
        span > MIN_BURN_SPAN
        ? dormandPrince(f, t0, y0, tEnd, events, { maxStep })
        : null;
    let samples: Float64Array;
    let segEnd: number;
    let endEvent: ThrustEnd;
    let endTargetId: BodyId | undefined;
    if (res) {
      samples = new Float64Array(res.steps.length * SAMPLE_STRIDE);
      res.steps.forEach((s, i) => {
        const o = i * SAMPLE_STRIDE;
        samples[o] = s.t;
        for (let k = 0; k < 6; k++) samples[o + 1 + k] = s.y[k]!;
        for (let k = 0; k < 3; k++) samples[o + 7 + k] = s.dy[3 + k]!;
      });
      segEnd = res.tEnd;
      // Ties: the burn's end first (S11-9).
      const hit =
        res.event !== null && res.tEnd < tEnd ? ids.find((e) => e.id === res.event) : null;
      endEvent = hit ? hit.end : 'thrust-end';
      if (hit) endTargetId = hit.target;
    } else {
      // A burn with nothing left, or a start on the SOI boundary moving out: one point.
      const dy = new Float64Array(6);
      f(t0, y0, dy);
      samples = new Float64Array(2 * SAMPLE_STRIDE);
      for (const o of [0, SAMPLE_STRIDE]) {
        samples[o] = t0;
        for (let k = 0; k < 6; k++) samples[o + 1 + k] = y0[k]!;
        for (let k = 0; k < 3; k++) samples[o + 7 + k] = dy[3 + k]!;
      }
      segEnd = t0;
      endEvent = exitNow ? 'soi-exit' : 'thrust-end';
      if (exitNow) endTargetId = parent.parentId!;
    }

    const seg: ThrustSegment = {
      kind: 'thrust',
      parentId: parent.id,
      tStart: t0,
      tEnd: segEnd,
      endEvent,
      nodeId: burn.nodeId,
      burnStart: burn.tStart,
      burnEnd: burn.tEnd,
      dir: { ...dir },
      thrust: burn.thrust,
      m0: burn.m0 - burn.mdot * (t0 - burn.tStart),
      mdot: burn.mdot,
      dvApplied: burn.dvApplied,
      samples,
    };
    if (endTargetId !== undefined) seg.endTargetId = endTargetId;
    if (segments.length === 0) {
      if (burn.ref)
        seg.ref = { parentId: burn.ref.parentId, r: { ...burn.ref.r }, v: { ...burn.ref.v } };
      if (burn.late) seg.late = true;
    }
    segments.push(seg);
    if (endEvent !== 'soi-exit' && endEvent !== 'soi-enter') return segments;

    // The burn goes on in the next frame (decision 54: frames are parallel, the direction holds).
    const o = samples.length - SAMPLE_STRIDE;
    const end: StateVector = {
      r: { x: samples[o + 1]!, y: samples[o + 2]!, z: samples[o + 3]! },
      v: { x: samples[o + 4]!, y: samples[o + 5]!, z: samples[o + 6]! },
    };
    const to = endTargetId!;
    const s = changeFrame(sys, end, parent.id, to, segEnd);
    state = { parentId: to, t: segEnd, r: s.r, v: s.v };
    // Just entered a child: don't exit it at once.
    notBefore = endEvent === 'soi-enter' ? segEnd + MIN_SEGMENT_S : undefined;
  }
}
