/**
 * Hohmann to target (decisions S7-15 and S7-16 in planning/sprint-7.md).
 *
 * Two cases, decided at the plan start: (a) the target orbits the body the ship orbits — one
 * burn along the velocity at the window; (b) ejection — the target orbits the ship's parent's
 * parent — the parent's Hohmann gives v∞, and the burn is placed on the parking orbit where the
 * outgoing asymptote points along v∞, then its magnitude is refined on the patched-conic path.
 * The window is where the target, at arrival, sits opposite the departure point. Planes are not
 * matched: the readouts give the relative inclination.
 */

import { MIN_NODE_LEAD } from '../sim/maneuver';
import { brent } from '../math/roots';
import { DEG } from '../math/units';
import { cross, dot, norm, scale, sub, type Vec3 } from '../math/vec3';
import { elementsFromState, type ConicElements, type StateVector } from '../orbital/elements';
import { timeToPassage } from '../orbital/passages';
import { bodyStateIn, type BodyId } from '../sim/body';
import type { ShipId } from '../sim/ship';
import { targetName, targetPoint, targetStateIn, phaseAngle, type TargetRef } from '../sim/target';
import { segmentStateAt, type Segment } from '../sim/trajectory';
import type { World } from '../sim/world';
import { apsisRadius, rotateAbout, toPlannedNode, unit } from './burn';
import { draftNodeId, isError, pathWith, shipStart } from './context';
import { ejection, hohmann, hohmannPhase, synodicPeriod } from './hohmann';
import { nodePole, startSegment, stateOnPath, type PlanStart } from './path';
import { targetPlaneNormal } from './plane';
import { emptyInfo, toolError, type PlannedNode, type ToolInfo, type ToolResult } from './types';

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

/** The first segment after the draft node `nodeId`, and its index. */
export function afterNode(segments: readonly Segment[], nodeId: string): number {
  return segments.findIndex((s) => s.endEvent === 'maneuver' && s.endNodeId === nodeId) + 1;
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

/**
 * The capture node (S7-16): for a ship target, circularise at the arrival time; for a body,
 * circularise at the periapsis of the encounter the departure produces, if it does.
 */
export function captureNode(
  world: World,
  shipId: ShipId,
  ref: TargetRef,
  departure: PlannedNode,
  tArr: number,
  info: ToolInfo,
): PlannedNode | null {
  const path = pathWith(world, shipId, [departure]);
  const from = afterNode(path, draftNodeId(0));
  if (ref.kind === 'ship') return circulariseOn(world, path, tArr, 'Capture');
  for (let i = from; i < path.length; i++) {
    const seg = path[i]!;
    if (seg.endEvent !== 'soi-enter' || seg.endTargetId !== ref.id) continue;
    const inside = path[i + 1];
    if (!inside) break;
    const name = world.system.bodies[ref.id]!.name;
    const mu = world.system.bodies[ref.id]!.mu;
    const dt = timeToPassage(
      mu,
      { r: inside.r0, v: inside.v0 },
      'periapsis',
      nodePole(world, ref.id),
      0,
    );
    if (dt === null || inside.tStart + dt > inside.tEnd) {
      info.warnings.push(
        inside.endEvent === 'impact'
          ? `The transfer hits ${name}: capture not added. Adjust the departure for a periapsis above the surface.`
          : `No periapsis inside ${name}'s SOI: capture not added`,
      );
      return null;
    }
    const node = circulariseOn(world, path, inside.tStart + dt, 'Capture');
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
  const el = elementsFromState(parkMu, { r: seg.r0, v: seg.v0 });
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

/** The S7-15 tool. */
export function hohmannToTarget(world: World, shipId: ShipId, p: { capture: boolean }): ToolResult {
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

  let departure: PlannedNode;
  if (which.kind === 'same-parent') {
    const s = ship(win.tDep);
    const dv = scale(unit(s.v), vt - norm(s.v));
    departure = toPlannedNode(sys, P, win.tDep, s, dv, 'Departure');
  } else {
    const d = ejectionNode(world, shipId, start, seg, mDep, vt, win, info);
    if (isError(d)) return toolError(d.error);
    departure = d;
  }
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
  if (p.capture) {
    const tArr = win.tDep + win.tof;
    const cap = captureNode(world, shipId, ref, departure, tArr, info);
    if (cap) nodes.push(cap);
  }
  return { ok: true, nodes, info };
}

/**
 * The ejection burn (S7-15): v∞ from the parent's departure on the transfer; the burn point on the
 * parking orbit where the outgoing asymptote points along v∞ (projected into the parking plane),
 * at the passage nearest the departure less the time to the SOI; then the magnitude refined by
 * secant so the path's opposite apsis after the SOI exit is r2.
 */
function ejectionNode(
  world: World,
  shipId: ShipId,
  start: PlanStart,
  seg: Segment,
  parentDep: StateVector,
  vt: number,
  win: Window,
  info: ToolInfo,
): PlannedNode | { error: string } {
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
  const want = win.tDep - (Number.isFinite(ej.tToSoi) ? ej.tToSoi : 0);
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
  const outward = win.r2 > win.r1;
  const centralMu = sys.bodies[body.parentId!]!.mu;
  const miss = (k: number): number => {
    const path = pathWith(world, shipId, [nodeFor(k)]);
    const i = afterNode(path, draftNodeId(0));
    const out = path.slice(i).find((s) => s.parentId === body.parentId);
    if (!out) return NaN;
    const r = apsisRadius(centralMu, { r: out.r0, v: out.v0 }, outward ? 'apoapsis' : 'periapsis');
    return (Number.isFinite(r) ? r : 1e30) - win.r2;
  };
  let k0 = ej.dv;
  let f0 = miss(k0);
  let k1 = k0 * 1.002;
  let f1 = miss(k1);
  for (let pass = 0; pass < EJECTION_PASSES && Number.isFinite(f0) && Number.isFinite(f1); pass++) {
    if (Math.abs(f1) < 1e-4 * win.r2 || f1 === f0) break;
    const k2 = k1 - (f1 * (k1 - k0)) / (f1 - f0);
    if (!(k2 > 0) || !Number.isFinite(k2)) break;
    [k0, f0, k1, f1] = [k1, f1, k2, miss(k2)];
  }
  const k =
    Number.isFinite(f1) && Math.abs(f1) <= Math.abs(f0) ? k1 : Number.isFinite(f0) ? k0 : ej.dv;
  info.readouts.push({ key: 'v∞', value: vInf, unit: 'km/s' });
  return nodeFor(k);
}
