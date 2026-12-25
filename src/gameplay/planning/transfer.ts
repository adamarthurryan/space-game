/**
 * Hohmann to target (decisions S7-15 and S7-16 in planning/archive/sprint-7.md).
 *
 * Two cases, decided at the plan start: (a) the target orbits the body the ship orbits — one
 * burn along the velocity at the window; (b) ejection — the target orbits the ship's parent's
 * parent — the parent's Hohmann gives v∞, and the burn is placed on the parking orbit where the
 * outgoing asymptote points along v∞, then its magnitude is refined on the patched-conic path.
 * The window is where the target, at arrival, sits opposite the departure point. Planes are not
 * matched: the readouts give the relative inclination.
 */

import { MIN_NODE_LEAD } from '../../model/sim/maneuver';
import { brent } from '../../foundation/math/roots';
import { DEG } from '../../foundation/math/units';
import { cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import {
  elementsFromState,
  type ConicElements,
  type StateVector,
} from '../../foundation/orbital/elements';
import { timeToPassage } from '../../foundation/orbital/passages';
import { propagate } from '../../foundation/orbital/propagate';
import { bodyStateIn, type BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import {
  targetName,
  targetPoint,
  targetStateIn,
  phaseAngle,
  type TargetRef,
} from '../../model/sim/target';
import { segmentStart, segmentStateAt, type Segment } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { apsisRadius, rotateAbout, toPlannedNode, unit } from './burn';
import {
  afterNode,
  draftNodeId,
  encounterSegment,
  hasSoi,
  isError,
  pathWith,
  secant,
  shipStart,
} from './context';
import { defaultArrivalAltitude, impactParameter } from './aim';
import { ejection, hohmann, hohmannPhase, synodicPeriod } from './hohmann';
import { ejectionBurn } from './ejection';
import { nodePole, startSegment, stateOnPath, type PlanStart } from './path';
import { targetPlaneNormal } from './plane';
import { apsisGoal, apsisMiss, circularGoal, passageRetime, velocityGoal } from './finite';
import {
  emptyInfo,
  toolError,
  type BurnGoal,
  type PlannedNode,
  type ToolInfo,
  type ToolSolution,
} from './types';

/** A Hohmann transfer starts from a near-circular orbit (S7-15). */
export const HOHMANN_MAX_E = 0.05;
/** Above this relative inclination the readout warns that the transfer may miss (S7-15). */
export const PLANE_WARNING = 0.5 * DEG;
/** The window search covers this many synodic periods (S7-15). */
export const WINDOW_SPAN = 1.5;
/** Steps per synodic period in the window scan (S7-15). */
export const WINDOW_STEPS = 72;
/** Secant passes refining an ejection burn (S7-15). */
export const EJECTION_PASSES = 5;

export type HohmannCase =
  | { kind: 'same-parent'; centralId: BodyId }
  | { kind: 'ejection'; centralId: BodyId; parentId: BodyId };

/** Which case applies at the plan start, or why none does (S7-15). */
export function hohmannCase(
  world: World,
  ref: TargetRef,
  start: PlanStart,
): HohmannCase | { error: string } {
  const seg = startSegment(start);
  if (!seg) return { error: 'That is past the end of the prediction' };
  const sys = world.system;
  const P = seg.parentId;
  const name = targetName(world, ref) ?? ref.id;
  if (ref.kind === 'body' && ref.id === P) return { error: `${name} is the body you orbit` };
  const tp = targetPoint(world, ref, Math.max(start.tFrom, seg.tStart));
  if (!tp) return { error: `${name} is not predicted then` };
  if (tp.parentId === P) return { kind: 'same-parent', centralId: P };
  const C = sys.bodies[P]!.parentId;
  if (C !== null && tp.parentId === C) return { kind: 'ejection', centralId: C, parentId: P };
  const pName = sys.bodies[P]!.name;
  const cName = C ? sys.bodies[C]!.name : null;
  return {
    error: cName
      ? `Target a body orbiting ${pName}, or orbiting ${cName} alongside ${pName}`
      : `Target a body orbiting ${pName}`,
  };
}

export interface Window {
  tDep: number;
  tof: number;
  r1: number;
  r2: number;
}

/**
 * The first departure in [tLo, tHi] at which the target, at arrival, is opposite the mover's
 * departure point (S7-15), or null: a scan in `step`s, refined with Brent.
 */
export function findWindow(
  mu: number,
  mover: (t: number) => StateVector,
  target: (t: number) => Vec3 | null,
  tLo: number,
  tHi: number,
  step: number,
): Window | null {
  const solve = (t: number): (Window & { f: number }) | null => {
    const s = mover(t);
    const r1 = norm(s.r);
    const h = unit(cross(s.r, s.v));
    const t0 = target(t);
    if (!t0) return null;
    let r2 = norm(t0);
    let tof = 0;
    let at: Vec3 | null = t0;
    for (let k = 0; k < 3; k++) {
      tof = Math.PI * Math.sqrt(((r1 + r2) / 2) ** 3 / mu);
      at = target(t + tof);
      if (!at) return null;
      r2 = norm(at);
    }
    return { tDep: t, tof, r1, r2, f: phaseAngle(scale(s.r, -1), at!, h) };
  };
  let prev = solve(tLo);
  for (let t = tLo + step; prev && t <= tHi + step * 1e-9; t += step) {
    const cur = solve(Math.min(t, tHi));
    if (!cur) return null;
    const near = Math.abs(prev.f) < Math.PI / 2 && Math.abs(cur.f) < Math.PI / 2;
    if (near && (prev.f === 0 || Math.sign(prev.f) !== Math.sign(cur.f))) {
      const root = brent((x) => solve(x)?.f ?? NaN, prev.tDep, cur.tDep, { xtol: 1e-3 });
      return solve(root.x);
    }
    prev = cur;
  }
  return null;
}

/** Circularising at t on a path: v_circ · (ĥ × r̂) − v. */
export function circulariseOn(
  world: World,
  segments: readonly Segment[],
  t: number,
  label: string,
): PlannedNode | null {
  const at = stateOnPath(world, segments, t);
  if (!at) return null;
  const mu = world.system.bodies[at.parentId]!.mu;
  const r = norm(at.state.r);
  const dir = unit(cross(cross(at.state.r, at.state.v), at.state.r));
  const dv = sub(scale(dir, Math.sqrt(mu / r)), at.state.v);
  return toPlannedNode(world.system, at.parentId, t, at.state, dv, label);
}

/** A node a tool proposes, with what its finite burn must achieve (S11-18). */
export interface Proposed {
  node: PlannedNode;
  goal: BurnGoal | null;
}

/** Circularise at t on a path, with its goal: a circular orbit after the burn. */
function circularised(
  world: World,
  segments: readonly Segment[],
  t: number,
  label: string,
  retime?: (path: readonly Segment[]) => number | null,
): Proposed | null {
  const node = circulariseOn(world, segments, t, label);
  const at = stateOnPath(world, segments, t);
  if (!node || !at) return null;
  const goal = circularGoal(world.system);
  return { node, goal: retime ? { ...goal, retime } : goal };
}

/**
 * The capture node (S7-16): for a ship target, circularise at the arrival time; for a body,
 * circularise at the periapsis of the encounter the departure produces, if it does. Its finite
 * burn is placed at the encounter's periapsis on the corrected departure's path (S11-18).
 */
export function captureNode(
  world: World,
  shipId: ShipId,
  ref: TargetRef,
  departure: PlannedNode,
  tArr: number,
  info: ToolInfo,
): Proposed | null {
  const path = pathWith(world, shipId, [departure]);
  const from = afterNode(path, draftNodeId(0));
  if (ref.kind === 'ship') return circularised(world, path, tArr, 'Capture');
  // A minor body has no SOI to orbit in: the ship arrives at rest beside it (S8-14).
  if (!hasSoi(world, ref)) return matchVelocityNode(world, shipId, ref, departure, tArr, info);
  for (let i = from; i < path.length; i++) {
    const seg = path[i]!;
    if (seg.endEvent !== 'soi-enter' || seg.endTargetId !== ref.id) continue;
    const inside = path[i + 1];
    if (!inside) break;
    const name = world.system.bodies[ref.id]!.name;
    const mu = world.system.bodies[ref.id]!.mu;
    const dt = timeToPassage(mu, segmentStart(inside), 'periapsis', nodePole(world, ref.id), 0);
    if (dt === null || inside.tStart + dt > inside.tEnd) {
      info.warnings.push(
        inside.endEvent === 'impact'
          ? `The transfer hits ${name}: capture not added. Adjust the departure for a periapsis above the surface.`
          : `No periapsis inside ${name}'s SOI: capture not added`,
      );
      return null;
    }
    const node = circularised(
      world,
      path,
      inside.tStart + dt,
      'Capture',
      passageRetime(world, 'periapsis', 0, ref.id),
    );
    if (node) {
      const pe = norm(segmentStateAt(world.system, inside, inside.tStart + dt).r);
      info.readouts.push({
        key: 'Encounter Pe',
        value: pe - world.system.bodies[ref.id]!.radius,
        unit: 'km',
      });
    }
    return node;
  }
  info.warnings.push('No encounter: capture not added');
  return null;
}

const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

/** What the Hohmann tool and its window search share (S7-15). */
export interface HohmannSetup {
  ref: TargetRef;
  start: PlanStart;
  which: HohmannCase;
  seg: Segment;
  el: ConicElements;
  mu: number;
  mover: (t: number) => StateVector;
  target: (t: number) => Vec3 | null;
  ship: (t: number) => StateVector;
  t0: number;
  m0: StateVector;
  tg0: Vec3;
  syn: number;
  parkPeriod: number;
}

/** The Hohmann tool's checks and set-up at the plan start (S7-15), or why it can't run. */
export function hohmannSetup(world: World, shipId: ShipId): HohmannSetup | { error: string } {
  const ref = world.ships[shipId]?.target;
  if (!ref) return { error: 'Needs a target' };
  const start = shipStart(world, shipId);
  if (isError(start)) return start;
  const which = hohmannCase(world, ref, start);
  if (isError(which)) return which;
  const seg = startSegment(start)!;
  const sys = world.system;
  const P = seg.parentId;
  const parkMu = sys.bodies[P]!.mu;
  const el = elementsFromState(parkMu, segmentStart(seg));
  if (!(el.e < HOHMANN_MAX_E)) {
    return { error: 'Circularise first: a Hohmann transfer starts from a near-circular orbit' };
  }
  const C = which.centralId;
  const mu = sys.bodies[C]!.mu;
  const ship = (t: number) => segmentStateAt(sys, seg, t);
  const mover = which.kind === 'same-parent' ? ship : (t: number) => bodyStateIn(sys, P, C, t);
  const target = (t: number) => targetStateIn(world, ref, C, t)?.r ?? null;
  const t0 = Math.max(start.tFrom, seg.tStart);
  const m0 = mover(t0);
  const tg0 = target(t0);
  if (!tg0) return { error: 'The target is not predicted then' };
  const syn = synodicPeriod(mu, norm(m0.r), norm(tg0));
  if (!Number.isFinite(syn)) return { error: 'The target is on the same orbit' };
  const parkPeriod = 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / parkMu);
  return { ref, start, which, seg, el, mu, mover, target, ship, t0, m0, tg0, syn, parkPeriod };
}

/**
 * The first Hohmann window at or after `after` (default the plan start), within WINDOW_SPAN
 * synodic periods and the prediction (S7-15): the mover's (the ship's, or its parent's for an
 * ejection) departure and the time of flight. Null if none.
 */
export function windowFrom(h: HohmannSetup, after = -Infinity): Window | null {
  const ejectLead = h.which.kind === 'ejection' ? h.parkPeriod : 0;
  const tLo = Math.max(h.t0 + MIN_NODE_LEAD + ejectLead, after);
  const tHi = Math.min(tLo + WINDOW_SPAN * h.syn, h.seg.tEnd - ejectLead);
  const step = Math.min(h.syn / WINDOW_STEPS, (tHi - tLo) / 4);
  return tHi > tLo ? findWindow(h.mu, h.mover, h.target, tLo, tHi, step) : null;
}

/** The next Hohmann window for the ship's target, or null (Intercept at time's default). */
export function hohmannWindow(world: World, shipId: ShipId): Window | null {
  const h = hohmannSetup(world, shipId);
  return isError(h) ? null : windowFrom(h);
}

/** S8-8 for a ship or a minor body: match its velocity at tArr on the path. */
export function matchVelocityNode(
  world: World,
  shipId: ShipId,
  ref: TargetRef,
  departure: PlannedNode,
  tArr: number,
  info: ToolInfo,
): Proposed | null {
  const path = pathWith(world, shipId, [departure]);
  const at = stateOnPath(world, path, tArr);
  if (!at) {
    info.warnings.push('The path ends before the arrival: capture not added');
    return null;
  }
  const tgt = targetStateIn(world, ref, at.parentId, tArr);
  if (!tgt) return null;
  const dv = sub(tgt.v, at.state.v);
  info.readouts.push({ key: 'Relative speed at arrival', value: norm(dv), unit: 'km/s' });
  return {
    node: toPlannedNode(world.system, at.parentId, tArr, at.state, dv, 'Match velocity'),
    goal: velocityGoal(world, ref),
  };
}

/** A departure node as a function of its magnitude, and the magnitude found. */
interface Departure {
  nodeFor: (k: number) => PlannedNode;
  k: number;
}

/** The S7-15 tool. */
export function hohmannToTarget(
  world: World,
  shipId: ShipId,
  p: { capture: boolean; periapsis?: number },
): ToolSolution {
  const h = hohmannSetup(world, shipId);
  if (isError(h)) return toolError(h.error);
  const { ref, start, which, seg, mu, mover, ship, m0, tg0 } = h;
  const sys = world.system;
  const P = seg.parentId;
  const C = which.centralId;
  const win = windowFrom(h);
  if (!win) return toolError('No window before the end of the prediction');

  const info = emptyInfo();
  const h0 = unit(cross(m0.r, m0.v));
  info.readouts.push(
    { key: 'Phase angle now', value: phaseAngle(m0.r, tg0, h0), unit: 'rad' },
    { key: 'Phase angle needed', value: hohmannPhase(mu, win.r1, win.r2), unit: 'rad' },
  );
  const n = targetPlaneNormal(world, ref, C, win.tDep);
  const mDep = mover(win.tDep);
  const hDep = unit(cross(mDep.r, mDep.v));
  if (n) {
    const rel = angle(hDep, n);
    info.readouts.push({ key: 'Relative inclination', value: rel, unit: 'rad' });
    if (rel > PLANE_WARNING) {
      info.warnings.push(
        `Planes differ by ${(rel / DEG).toFixed(2)}°: the transfer may miss. Match planes first, or wait for the porkchop planner.`,
      );
    }
  }
  const hm = hohmann(mu, win.r1, win.r2);
  const aT = (win.r1 + win.r2) / 2;
  const vt = Math.sqrt(mu * (2 / win.r1 - 1 / aT));

  // The arrival periapsis (S8-14): aim the far apsis inside or outside the target's orbit by the
  // impact parameter, on the side that makes the arrival prograde.
  const soi = hasSoi(world, ref);
  const body = soi ? sys.bodies[ref.id]! : null;
  const rp = body ? body.radius + (p.periapsis ?? defaultArrivalAltitude(body)) : 0;
  let aimR = win.r2;
  if (body) {
    const c = Math.sqrt(mu * (2 / win.r2 - 1 / aT)) - Math.sqrt(mu / win.r2);
    aimR = win.r2 + Math.sign(c) * impactParameter(body.mu, rp, Math.abs(c));
  }

  let maker: Departure;
  // What the departure's finite burn must achieve (S11-18): the far apsis, or the encounter.
  let goal: BurnGoal;
  const until = win.tDep + 1.25 * win.tof;
  if (which.kind === 'same-parent') {
    const s = ship(win.tDep);
    const vHat = unit(s.v);
    maker = {
      nodeFor: (k) => toPlannedNode(sys, P, win.tDep, s, scale(vHat, k), 'Departure'),
      k: vt - norm(s.v),
    };
    if (body) {
      const outward = win.r2 > win.r1;
      const far = (k: number) => {
        const path = pathWith(world, shipId, [maker.nodeFor(k)]);
        const next = path[afterNode(path, draftNodeId(0))];
        if (!next) return NaN;
        const r = apsisRadius(mu, segmentStart(next), outward ? 'apoapsis' : 'periapsis');
        return (Number.isFinite(r) ? r : 1e30) - aimR;
      };
      maker.k = secant(far, maker.k, 1e-4, EJECTION_PASSES, 1);
    }
    goal = { ...apsisGoal(sys, win.r2 > win.r1 ? 'apoapsis' : 'periapsis', aimR), tol: [1] };
  } else {
    const d = ejectionDeparture(world, shipId, start, seg, mDep, win.tDep, vt, aimR, info);
    if (isError(d)) return toolError(d.error);
    maker = d;
    goal = farApsisGoal(world, P, aimR > win.r1, aimR, 1e-4 * aimR, until);
  }
  if (body) {
    // Then the encounter itself: the signed periapsis (+ prograde about the transfer).
    const signedPe = (k: number) => {
      const inside = encounterSegment(pathWith(world, shipId, [maker.nodeFor(k)]), ref.id);
      if (!inside) return NaN;
      const s0 = segmentStart(inside);
      const sign = dot(cross(s0.r, s0.v), hDep) >= 0 ? 1 : -1;
      return sign * apsisRadius(body.mu, s0, 'periapsis') - rp;
    };
    maker.k = secant(signedPe, maker.k, 1e-5, EJECTION_PASSES * 2, 1);
    // If the finite burn misses the encounter by far: the far apsis, then the impulsive
    // transfer's position at the arrival first.
    const arrive = { ...arrivalGoal(world, C, win.tDep + win.tof, 1e-4 * win.r2), fallback: goal };
    goal = { ...encounterPeGoal(world, ref.id, rp, hDep, until), fallback: arrive };
    const miss = signedPe(maker.k);
    if (Number.isFinite(miss) && Math.abs(miss) > 10) {
      info.warnings.push(
        `Encounter Pe ${Math.round(miss + rp - body.radius)} km, not ${Math.round(rp - body.radius)} km: adjust the departure`,
      );
    }
  }
  const departure = maker.nodeFor(maker.k);
  info.readouts.push(
    { key: 'Departure', value: departure.t, unit: 'date' },
    { key: 'Transfer time', value: win.tof, unit: 's' },
    {
      key: 'Δv departure',
      value: Math.hypot(departure.dv.prograde, departure.dv.normal, departure.dv.radial),
      unit: 'km/s',
    },
    { key: 'Δv arrival (ideal)', value: Math.abs(hm.dv2), unit: 'km/s' },
  );
  const nodes = [departure];
  const goals: (BurnGoal | null)[] = [goal];
  if (p.capture) {
    const tArr = win.tDep + win.tof;
    const cap = captureNode(world, shipId, ref, departure, tArr, info);
    if (cap) {
      nodes.push(cap.node);
      goals.push(cap.goal);
    }
  }
  return { ok: true, nodes, info, goals };
}

/**
 * The ejection burn (S7-15): v∞ from the parent's departure on the transfer; the burn point on the
 * parking orbit where the outgoing asymptote points along v∞ (projected into the parking plane),
 * at the passage nearest the departure less the time to the SOI; then the magnitude refined by
 * secant so the path's opposite apsis after the SOI exit is aimR (S8-14: r2 offset for the
 * arrival periapsis).
 */
function ejectionDeparture(
  world: World,
  shipId: ShipId,
  start: PlanStart,
  seg: Segment,
  parentDep: StateVector,
  tDep: number,
  vt: number,
  aimR: number,
  info: ToolInfo,
): Departure | { error: string } {
  const sys = world.system;
  const P = seg.parentId;
  const body = sys.bodies[P]!;
  const mu = body.mu;
  const vInfVec = sub(scale(unit(parentDep.v), vt), parentDep.v);
  const vInf = norm(vInfVec);
  const s0 = segmentStateAt(sys, seg, Math.max(start.tFrom, seg.tStart));
  const rp = norm(s0.r);
  const hPark = unit(cross(s0.r, s0.v));
  const vHat = unit(vInfVec);
  const outOfPlane = Math.asin(Math.max(-1, Math.min(1, dot(vHat, hPark))));
  if (Math.abs(outOfPlane) > 1 * DEG) {
    info.warnings.push(
      `The departure direction is ${(Math.abs(outOfPlane) / DEG).toFixed(1)}° out of the parking orbit's plane`,
    );
  }
  const inPlane = unit(sub(vHat, scale(hPark, dot(vHat, hPark))));
  const ej = ejection(mu, rp, vInf, body.soiRadius ?? Infinity);
  const pHat = rotateAbout(inPlane, hPark, -ej.asymptoteAngle);
  // Passages of the burn point: g(t) = the ship's angle past p̂.
  const g = (t: number) => phaseAngle(pHat, segmentStateAt(sys, seg, t).r, hPark);
  const period = 2 * Math.PI * Math.sqrt(rp ** 3 / mu);
  const want = tDep - (Number.isFinite(ej.tToSoi) ? ej.tToSoi : 0);
  const lo = Math.max(start.tFrom + MIN_NODE_LEAD, want - period);
  const hi = Math.min(seg.tEnd, want + period);
  const step = period / 36;
  let best: number | null = null;
  let prevT = lo;
  let prevG = g(lo);
  for (let t = lo + step; t <= hi; t += step) {
    const cur = g(t);
    if (
      Math.abs(prevG) < Math.PI / 2 &&
      Math.abs(cur) < Math.PI / 2 &&
      Math.sign(prevG) !== Math.sign(cur)
    ) {
      const x = brent(g, prevT, t, { xtol: 1e-6 }).x;
      if (best === null || Math.abs(x - want) < Math.abs(best - want)) best = x;
    }
    prevT = t;
    prevG = cur;
  }
  if (best === null) return { error: 'No burn point on the parking orbit before the window' };
  const tBurn = best;
  const pre = segmentStateAt(sys, seg, tBurn);
  const vHatShip = unit(pre.v);
  const nodeFor = (k: number) => toPlannedNode(sys, P, tBurn, pre, scale(vHatShip, k), 'Departure');
  const outward = aimR > norm(parentDep.r);
  const centralMu = sys.bodies[body.parentId!]!.mu;
  const miss = (k: number): number => {
    const path = pathWith(world, shipId, [nodeFor(k)]);
    const i = afterNode(path, draftNodeId(0));
    const out = path.slice(i).find((s) => s.parentId === body.parentId);
    if (!out) return NaN;
    const r = apsisRadius(centralMu, segmentStart(out), outward ? 'apoapsis' : 'periapsis');
    return (Number.isFinite(r) ? r : 1e30) - aimR;
  };
  let k0 = ej.dv;
  let f0 = miss(k0);
  let k1 = k0 * 1.002;
  let f1 = miss(k1);
  for (let pass = 0; pass < EJECTION_PASSES && Number.isFinite(f0) && Number.isFinite(f1); pass++) {
    if (Math.abs(f1) < 1e-4 * aimR || f1 === f0) break;
    const k2 = k1 - (f1 * (k1 - k0)) / (f1 - f0);
    if (!(k2 > 0) || !Number.isFinite(k2)) break;
    [k0, f0, k1, f1] = [k1, f1, k2, miss(k2)];
  }
  const k =
    Number.isFinite(f1) && Math.abs(f1) <= Math.abs(f0) ? k1 : Number.isFinite(f0) ? k0 : ej.dv;
  info.readouts.push({ key: 'v∞', value: vInf, unit: 'km/s' });
  return { nodeFor, k };
}

/**
 * Return from moon (S8-13): from a near-circular orbit around a moon, a Hohmann from the moon's
 * orbit radius down to `periapsis` above its planet. v∞ is retrograde against the moon's motion;
 * the burn is placed as an ejection (S8-6) at the first suitable passage after the plan start,
 * and its magnitude refined by secant on the periapsis reached after leaving the moon's SOI.
 * With capture, a node circularises at that periapsis.
 */
export function returnFromMoon(
  world: World,
  shipId: ShipId,
  p: { periapsis: number; capture: boolean },
): ToolSolution {
  if (!Number.isFinite(p.periapsis)) return toolError('The periapsis is not a number');
  const start = shipStart(world, shipId);
  if (isError(start)) return toolError(start.error);
  const seg = startSegment(start);
  if (!seg) return toolError('That is past the end of the prediction');
  const sys = world.system;
  const moon = sys.bodies[seg.parentId]!;
  const C = moon.parentId;
  if (C === null || C === sys.rootId)
    return toolError('Return from moon needs an orbit around a moon');
  const planet = sys.bodies[C]!;
  const el = elementsFromState(moon.mu, segmentStart(seg));
  if (!(el.e < HOHMANN_MAX_E)) {
    return toolError('Circularise first: Return from moon starts from a near-circular orbit');
  }
  const rT = planet.radius + p.periapsis;
  if (!(rT > planet.radius))
    return toolError(`The periapsis is below the surface of ${planet.name}`);
  const t0 = Math.max(start.tFrom, seg.tStart, world.clock.t) + MIN_NODE_LEAD;
  const muC = planet.mu;
  const vInfAt = (t: number) => {
    const m = bodyStateIn(sys, moon.id, C, t);
    const rm = norm(m.r);
    if (rT >= rm) return null;
    const vApo = Math.sqrt(muC * (2 / rm - 2 / (rm + rT)));
    // The transfer's apoapsis velocity is along the moon's, slower: v∞ points backwards.
    return sub(scale(unit(m.v), vApo), m.v);
  };
  const first = vInfAt(t0);
  if (!first) return toolError(`The periapsis must be below ${moon.name}'s orbit`);
  const ej = ejection(moon.mu, norm(segmentStart(seg).r), norm(first), moon.soiRadius ?? Infinity);
  const period = 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / moon.mu);
  // The first burn point: leave about half a parking period from now, then once more with v∞
  // at that time, since the moon turns while the ship escapes.
  let tLeave = t0 + ej.tToSoi + period / 2;
  let burn: ReturnType<typeof ejectionBurn> = { error: 'No burn point' };
  for (let pass = 0; pass < 2; pass++) {
    const vInf = vInfAt(tLeave)!;
    burn = ejectionBurn(world, start.segments, moon.id, vInf, tLeave, t0);
    if (isError(burn)) return toolError(burn.error);
    tLeave = burn.t + ej.tToSoi;
  }
  if (isError(burn)) return toolError(burn.error);
  const b = burn;
  const dir = unit(b.dv);
  const nodeFor = (k: number) =>
    toPlannedNode(sys, moon.id, b.t, b.pre, scale(dir, k), 'Departure');
  const perigee = (k: number) => {
    const path = pathWith(world, shipId, [nodeFor(k)]);
    const out = path.slice(afterNode(path, draftNodeId(0))).find((s) => s.parentId === C);
    return out ? apsisRadius(muC, segmentStart(out), 'periapsis') - rT : NaN;
  };
  const k = secant(perigee, norm(b.dv), 1e-4, EJECTION_PASSES * 2, 0.5);
  const departure = nodeFor(k);
  const info = emptyInfo();
  const path = pathWith(world, shipId, [departure]);
  const outIndex = path.findIndex(
    (s, i) => i >= afterNode(path, draftNodeId(0)) && s.parentId === C,
  );
  const out = path[outIndex];
  if (!out) return toolError(`The path doesn't leave ${moon.name}'s SOI`);
  const dt = timeToPassage(muC, segmentStart(out), 'periapsis', nodePole(world, C), 0);
  const tPe = dt === null ? null : out.tStart + dt;
  info.readouts.push(
    { key: 'Δv departure', value: Math.abs(k), unit: 'km/s' },
    {
      key: 'Periapsis reached',
      value: apsisRadius(muC, segmentStart(out), 'periapsis') - planet.radius,
      unit: 'km',
    },
  );
  if (tPe !== null)
    info.readouts.push({ key: 'Time to periapsis', value: tPe - departure.t, unit: 's' });
  const nodes = [departure];
  // The departure's finite burn must reach the periapsis (S11-18).
  const goals: (BurnGoal | null)[] = [
    farApsisGoal(world, moon.id, false, rT, 0.5, out.tStart + 0.25 * (out.tStart - b.t)),
  ];
  if (p.capture) {
    if (tPe === null || tPe > out.tEnd) {
      info.warnings.push(`The path doesn't reach its periapsis: capture not added`);
    } else {
      const cap = circularised(
        world,
        path,
        tPe,
        'Capture',
        passageRetime(world, 'periapsis', 0, C),
      );
      if (cap) {
        nodes.push(cap.node);
        goals.push(cap.goal);
      }
    }
  }
  return { ok: true, nodes, info, goals };
}

/**
 * The departure's goal when it leaves `fromId`'s SOI (S11-18): the apsis of the first segment in
 * the frame of fromId's parent at `radius` (the far apsis, or the periapsis), within tol km.
 */
export function farApsisGoal(
  world: World,
  fromId: BodyId,
  far: boolean,
  radius: number,
  tol: number,
  until: number,
): BurnGoal {
  const sys = world.system;
  const C = sys.bodies[fromId]!.parentId!;
  const mu = sys.bodies[C]!.mu;
  const apsis = far ? 'apoapsis' : 'periapsis';
  return {
    name: far ? 'the far apsis' : 'the periapsis',
    unit: 'km',
    tol: [tol],
    until,
    residual: (path, id) => {
      const out = path.slice(afterNode(path, id)).find((s) => s.parentId === C);
      return out ? [apsisMiss(mu, segmentStart(out), apsis, radius)] : null;
    },
  };
}

/**
 * The departure's goal for a body with an SOI (S8-14, S11-18): the signed periapsis of the
 * encounter (positive prograde about hDep) at rp, within 1 km.
 */
export function encounterPeGoal(
  world: World,
  targetId: BodyId,
  rp: number,
  hDep: Vec3,
  until: number,
): BurnGoal {
  const body = world.system.bodies[targetId]!;
  return {
    name: 'the encounter Pe',
    unit: 'km',
    tol: [1],
    until,
    residual: (path) => {
      const inside = encounterSegment(path, targetId);
      if (!inside) return null;
      const s0 = segmentStart(inside);
      const sign = dot(cross(s0.r, s0.v), hDep) >= 0 ? 1 : -1;
      const r = apsisRadius(body.mu, s0, 'periapsis');
      return Number.isFinite(r) ? [sign * r - rp] : null;
    },
  };
}

/**
 * Where the transfer is at tArr, from the first segment in `centralId`'s frame after the
 * departure, on two-body motion (S8-9's aim residual): the fallback of an encounter goal, aimed at
 * the impulsive transfer's own position (its residual outside the tolerance), within tol km.
 */
export function arrivalGoal(world: World, centralId: BodyId, tArr: number, tol: number): BurnGoal {
  const mu = world.system.bodies[centralId]!.mu;
  return {
    name: 'the arrival point',
    unit: 'km',
    tol: [tol, tol, tol],
    until: tArr,
    residual: (path, id) => {
      const seg = path.slice(afterNode(path, id)).find((s) => s.parentId === centralId);
      if (!seg) return null;
      const r = propagate(mu, segmentStart(seg), tArr - seg.tStart).r;
      return [r.x, r.y, r.z];
    },
  };
}
