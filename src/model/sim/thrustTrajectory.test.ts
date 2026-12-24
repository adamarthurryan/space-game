/**
 * Trajectories through finite burns (sprint 11, S11-1 to S11-12; plan tests 7–10): thrust
 * segments, a burn across an SOI boundary, an impact during a burn, late starts and a running
 * burn.
 */
import { describe, expect, it } from 'vitest';
import { add, dot, norm, sub, vec3, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import { dormandPrince } from '../../foundation/orbital/integrate';
import { alarmWorld, leo, node } from './alarmTestKit';
import { bodyWorldState, changeFrame } from '../system/body';
import { burnLead, massAt, SAMPLE_STRIDE, type ActiveBurn } from './burn';
import type { ManeuverNode } from './maneuver';
import { planBudget } from './maneuver';
import type { OrbitState } from './ship';
import { dock, stackPropulsion } from './stack';
import { refreshShip } from './world';
import { MU_MOON, MU_PLANET, syntheticSystem } from '../system/testSystem';
import {
  burnSegment,
  computeTrajectory,
  segmentStart,
  segmentStateAt,
  trajectoryKey,
  transitionState,
  type Propulsion,
  type Segment,
  type ThrustSegment,
} from './trajectory';

const sys = syntheticSystem();
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const relV = (a: Vec3, b: Vec3) => norm(sub(a, b)) / norm(b);

/** 1000 t at 2 MN (2 m/s²), Isp 350 s: a 0.5 km/s burn lasts about 4 minutes. */
const P: Propulsion = { mass: 1e6, thrust: 2e6, isp: 350 };
const R = 7000;
const LEO: OrbitState = {
  parentId: 'planet',
  t: 0,
  r: vec3(R, 0, 0),
  v: vec3(0, Math.sqrt(MU_PLANET / R), 0),
};

const nodeAt = (id: string, t: number, prograde: number, radial = 0): ManeuverNode => ({
  id,
  t,
  enabled: true,
  dv: { prograde, normal: 0, radial },
});

const thrusts = (segs: Segment[]) => segs.filter((s): s is ThrustSegment => s.kind === 'thrust');
const worldState = (seg: Segment, s: StateVector, t: number): StateVector => {
  const b = bodyWorldState(sys, seg.parentId, t);
  return { r: add(s.r, b.r), v: add(s.v, b.v) };
};

describe('a trajectory through one burn (S11-7, test 7)', () => {
  const n = nodeAt('n', 2000, 0.5);
  const segs = computeTrajectory(sys, LEO, { plan: [n], propulsion: P });

  it('is a conic to the burn, one thrust segment, and a conic from its end', () => {
    expect(segs.slice(0, 3).map((s) => [s.kind, s.endEvent])).toEqual([
      ['conic', 'thrust-start'],
      ['thrust', 'thrust-end'],
      ['conic', 'horizon'],
    ]);
    const [c0, b, c1] = segs as [Segment, ThrustSegment, Segment];
    expect(c0.kind === 'conic' && c0.endNodeId).toBe('n');
    expect(b.nodeId).toBe('n');
    expect([b.tStart, b.tEnd]).toEqual([b.burnStart, b.burnEnd]);
    expect(rel(b.burnStart + burnLead(b.burnEnd - b.burnStart, b.m0, b.mdot), n.t)).toBeLessThan(
      1e-14,
    );
    expect(c0.tEnd).toBe(b.tStart);
    expect(c1.tStart).toBe(b.tEnd);
    // At least 16 sample intervals (S11-10), from the start to the end inclusive.
    const rows = b.samples.length / SAMPLE_STRIDE;
    expect(rows).toBeGreaterThanOrEqual(17);
    expect(b.samples[0]).toBe(b.tStart);
    expect(b.samples[(rows - 1) * SAMPLE_STRIDE]).toBe(b.tEnd);
    // The next conic starts on the burn's integrated end state, exactly.
    expect(segmentStart(c1)).toEqual(segmentStateAt(sys, b, b.tEnd));
    expect(transitionState(sys, b)).toEqual({ parentId: 'planet', t: b.tEnd, ...segmentStart(c1) });
    // The reference state is the coasting state at node.t, and the direction its prograde.
    const ref = segmentStateAt(sys, c0, n.t);
    expect(b.ref).toEqual({ parentId: 'planet', r: ref.r, v: ref.v });
    expect(dot(b.dir, ref.v) / norm(ref.v)).toBeCloseTo(1, 14);
    // The mass falls by the rocket equation's propellant.
    const ve = P.isp * 9.80665e-3;
    expect(rel(massAt(b, b.tEnd), P.mass * Math.exp(-0.5 / ve))).toBeLessThan(1e-12);
  });

  it('interpolates between samples to the integrated path within a metre (S11-10)', () => {
    const b = segs[1] as ThrustSegment;
    const mu = MU_PLANET;
    const f = (t: number, y: Float64Array, dy: Float64Array) => {
      const r2 = y[0]! ** 2 + y[1]! ** 2 + y[2]! ** 2;
      const k = -mu / (r2 * Math.sqrt(r2));
      const acc = b.thrust / massAt(b, t) / 1000;
      dy[0] = y[3]!;
      dy[1] = y[4]!;
      dy[2] = y[5]!;
      dy[3] = k * y[0]! + acc * b.dir.x;
      dy[4] = k * y[1]! + acc * b.dir.y;
      dy[5] = k * y[2]! + acc * b.dir.z;
    };
    const s0 = segmentStart(b);
    const y0 = Float64Array.of(s0.r.x, s0.r.y, s0.r.z, s0.v.x, s0.v.y, s0.v.z);
    for (const frac of [0.13, 0.5, 0.77]) {
      const t = b.tStart + frac * (b.tEnd - b.tStart);
      const ref = dormandPrince(f, b.tStart, y0, t, [], { maxStep: () => Infinity });
      const y = ref.steps.at(-1)!.y;
      const s = segmentStateAt(sys, b, t);
      expect(norm(sub(s.r, vec3(y[0]!, y[1]!, y[2]!)))).toBeLessThan(1e-3);
      expect(norm(sub(s.v, vec3(y[3]!, y[4]!, y[5]!)))).toBeLessThan(1e-6);
    }
  });

  it('ends near the impulsive path, with a gravity loss that shrinks as thrust grows', () => {
    const miss = (thrust: number) => {
      const fin = computeTrajectory(sys, LEO, { plan: [n], propulsion: { ...P, thrust } });
      const imp = computeTrajectory(sys, LEO, { plan: [n], impulsive: new Set(['n']) });
      const b = fin[1] as ThrustSegment;
      const after = imp.find((s) => s.tStart <= b.tEnd && b.tEnd <= s.tEnd && s.tStart > 0)!;
      const a = segmentStateAt(sys, fin[2]!, b.tEnd);
      const c = segmentStateAt(sys, after, b.tEnd);
      return { dv: norm(sub(a.v, c.v)), dr: norm(sub(a.r, c.r)) };
    };
    const slow = miss(P.thrust);
    const fast = miss(100 * P.thrust);
    expect(slow.dv).toBeGreaterThan(1e-4);
    expect(fast.dv).toBeLessThan(slow.dv / 100);
    // ×100 thrust: within 1 mm/s of impulsive.
    expect(fast.dv).toBeLessThan(1e-6);
    expect(fast.dr).toBeLessThan(slow.dr);
  });

  it('is deterministic', () => {
    const again = computeTrajectory(sys, LEO, { plan: [n], propulsion: P });
    expect(again).toEqual(segs);
    const a = (segs[1] as ThrustSegment).samples;
    const b = (again[1] as ThrustSegment).samples;
    expect(Array.from(a).every((x, i) => Object.is(x, b[i]))).toBe(true);
  });

  it('passes a zero burn at its time, and reaches no burn without propulsion', () => {
    const zero = computeTrajectory(sys, LEO, { plan: [nodeAt('z', 2000, 0)], propulsion: P });
    const b = zero[1] as ThrustSegment;
    expect([b.kind, b.tStart, b.tEnd, b.dvApplied]).toEqual(['thrust', 2000, 2000, 0]);
    expect(segmentStart(zero[2]!)).toEqual(segmentStateAt(sys, zero[0]!, 2000));
    expect(thrusts(computeTrajectory(sys, LEO, { plan: [n] }))).toEqual([]);
  });
});

describe('a burn across an SOI boundary (S11-7, S11-9, test 8)', () => {
  // A circular orbit 1100 km inside the moon's SOI, and a 1 km/s burn radially out at about
  // 0.1 m/s² (2.5 h): it leaves the SOI mid-burn.
  const r = 65_000;
  const high: OrbitState = {
    parentId: 'moon',
    t: 0,
    r: vec3(r, 0, 0),
    v: vec3(0, Math.sqrt(MU_MOON / r), 0),
  };
  const p: Propulsion = { mass: 1e6, thrust: 1e5, isp: 450 };
  const segs = computeTrajectory(sys, high, {
    plan: [nodeAt('esc', 6000, 0, 1)],
    propulsion: p,
  });
  const burn = thrusts(segs);

  it('continues in the next frame with the same direction and mass law', () => {
    expect(burn.map((s) => [s.parentId, s.endEvent])).toEqual([
      ['moon', 'soi-exit'],
      ['planet', 'thrust-end'],
    ]);
    const [a, b] = burn as [ThrustSegment, ThrustSegment];
    expect(b.dir).toEqual(a.dir);
    expect([b.burnStart, b.burnEnd, b.mdot, b.thrust, b.dvApplied]).toEqual([
      a.burnStart,
      a.burnEnd,
      a.mdot,
      a.thrust,
      a.dvApplied,
    ]);
    expect(b.tStart).toBe(a.tEnd);
    expect(rel(b.m0, massAt(a, a.tEnd))).toBeLessThan(1e-15);
    expect(a.ref).toBeDefined();
    expect(b.ref).toBeUndefined();
    // The exit is on the SOI sphere.
    const end = segmentStateAt(sys, a, a.tEnd);
    expect(rel(norm(end.r), sys.bodies['moon']!.soiRadius!)).toBeLessThan(1e-9);
  });

  it('stitches the states across the boundary', () => {
    const [a, b] = burn as [ThrustSegment, ThrustSegment];
    const t = a.tEnd;
    const ea = worldState(a, segmentStateAt(sys, a, t), t);
    const sb = worldState(b, segmentStart(b), t);
    expect(relV(sb.r, ea.r)).toBeLessThan(1e-9);
    expect(relV(sb.v, ea.v)).toBeLessThan(1e-9);
    const moved = changeFrame(sys, segmentStateAt(sys, a, t), 'moon', 'planet', t);
    expect(segmentStart(b)).toEqual(moved);
    // The coasting after the burn is in the planet's frame.
    expect(segs[segs.indexOf(b) + 1]!.parentId).toBe('planet');
  });
});

describe('a burn ending in an impact (S11-9, test 9)', () => {
  it('ends the trajectory with an impact', () => {
    const segs = computeTrajectory(sys, LEO, {
      plan: [nodeAt('down', 600, -3)],
      propulsion: { mass: 1e6, thrust: 1e6, isp: 300 },
    });
    const last = segs.at(-1)!;
    expect(last.kind).toBe('thrust');
    expect(last.endEvent).toBe('impact');
    expect(last.endTargetId).toBe('planet');
    expect(last.tEnd).toBeLessThan((last as ThrustSegment).burnEnd);
    const end = segmentStateAt(sys, last, last.tEnd);
    expect(rel(norm(end.r), sys.bodies['planet']!.radius + 100)).toBeLessThan(1e-9);
    expect(transitionState(sys, last)).toBeNull();
  });
});

describe('late starts (S11-11, test 10)', () => {
  it('a burn that would overlap the previous one starts at its end, late', () => {
    const plan = [nodeAt('a', 3000, 0.5), nodeAt('b', 3200, 0.3)];
    const ok = thrusts(computeTrajectory(sys, LEO, { plan, propulsion: P }));
    expect(ok.map((s) => s.late)).toEqual([undefined, undefined]);
    expect(ok[1]!.burnStart).toBeGreaterThan(ok[0]!.burnEnd);
    // Five times the mass: both burns last five times longer and now overlap.
    const heavy = thrusts(computeTrajectory(sys, LEO, { plan, propulsion: { ...P, mass: 5e6 } }));
    const [a, b] = heavy as [ThrustSegment, ThrustSegment];
    expect(a.late).toBeUndefined();
    expect(b.late).toBe(true);
    expect(b.burnStart).toBe(a.burnEnd);
    // It keeps its duration: the window it would have had, from the mass after the first.
    const d = b.burnEnd - b.burnStart;
    expect(rel(d, (b.m0 * -Math.expm1(-0.3 / (P.isp * 9.80665e-3))) / b.mdot)).toBeLessThan(1e-12);
  });

  it('a burn whose start has passed starts at the trajectory start', () => {
    const segs = computeTrajectory(sys, LEO, { plan: [nodeAt('n', 30, 0.5)], propulsion: P });
    const b = thrusts(segs)[0]!;
    expect(b.late).toBe(true);
    expect(b.burnStart).toBe(0);
    expect(segs[0]!.tEnd - segs[0]!.tStart).toBe(0);
  });

  it('docking extra mass lengthens a burn into the next', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 3000, 0.3)] }, { orbit: leo }]);
    // The second node 1.5 burn lengths after the first: their burns clear each other alone.
    const d1 = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    w.ships['ship-1']!.plan.push(node('node-2', 3000 + 1.5 * (d1.burnEnd - d1.burnStart), 0.3));
    refreshShip(w, 'ship-1');
    const before = thrusts(w.derived.trajectories['ship-1']!.segments);
    expect(before.map((s) => s.late)).toEqual([undefined, undefined]);
    // Twice the mass: both burns twice as long, and the second now overlaps the first.
    dock(w, 'ship-1', { kind: 'ship', id: 'ship-2' }, 100);
    const segs = w.derived.trajectories['ship-1']!.segments;
    const [a, b] = thrusts(segs) as [ThrustSegment, ThrustSegment];
    expect(a.m0).toBe(stackPropulsion(w, 'ship-1').mass);
    expect(b.late).toBe(true);
    expect(b.burnStart).toBe(a.burnEnd);
    const budget = planBudget(
      w.ships['ship-1']!,
      w.derived.trajectories['ship-1']!,
      a.m0 - before[0]!.m0,
    );
    expect(budget.nodes[1]!.burn).toEqual({ tStart: b.burnStart, tEnd: b.burnEnd, late: true });
  });
});

describe('a running burn (S11-6)', () => {
  it('continues from its frozen numbers, not from the plan', () => {
    const n = nodeAt('n', 2000, 0.5);
    const full = computeTrajectory(sys, LEO, { plan: [n], propulsion: P });
    const b = full[1] as ThrustSegment;
    const t = b.tStart + (b.tEnd - b.tStart) / 3;
    const s = segmentStateAt(sys, b, t);
    const burn: ActiveBurn = {
      nodeId: 'n',
      tStart: b.burnStart,
      tEnd: b.burnEnd,
      dir: b.dir,
      thrust: b.thrust,
      mdot: b.mdot,
      m0: b.m0,
      dvApplied: b.dvApplied,
      propellant0: {},
      mixture: {},
    };
    // The plan's node would give another window now (a lighter ship): the burn's numbers hold.
    const start: OrbitState = { parentId: 'planet', t, r: s.r, v: s.v };
    const segs = computeTrajectory(sys, start, {
      plan: [n],
      propulsion: { ...P, mass: massAt(b, t) },
      burn,
    });
    const r = segs[0] as ThrustSegment;
    expect([r.kind, r.tStart, r.tEnd, r.endEvent]).toEqual(['thrust', t, b.tEnd, 'thrust-end']);
    expect(thrusts(segs)).toHaveLength(1);
    expect(rel(r.m0, massAt(b, t))).toBeLessThan(1e-15);
    const e1 = segmentStateAt(sys, r, r.tEnd);
    const e0 = segmentStateAt(sys, b, b.tEnd);
    expect(norm(sub(e1.r, e0.r))).toBeLessThan(1e-4);
    expect(norm(sub(e1.v, e0.v))).toBeLessThan(1e-7);
    // planBudget reads it as running.
    const ship = alarmWorld([{ orbit: leo }]).ships['ship-1']!;
    const budget = planBudget({ ...ship, plan: [n] }, { segments: segs, version: 1, key: '' });
    expect(budget.nodes[0]!.running).toBe(true);
  });

  it('is in the cache key, as the propulsion is (S11-12)', () => {
    const ship = { status: 'coasting', orbit: LEO, plan: [nodeAt('n', 2000, 0.5)] };
    const k0 = trajectoryKey(ship, 3, P);
    expect(trajectoryKey(ship, 3, { ...P, mass: P.mass + 1 })).not.toBe(k0);
    expect(trajectoryKey(ship, 3, { ...P, isp: 351 })).not.toBe(k0);
    expect(trajectoryKey(ship, 3, { ...P, thrust: 1 })).not.toBe(k0);
    const burn = {
      nodeId: 'n',
      tStart: 1,
      tEnd: 2,
      dir: vec3(1, 0, 0),
      thrust: 1,
      mdot: 1,
      m0: 1,
      dvApplied: 1,
      propellant0: {},
      mixture: {},
    };
    expect(trajectoryKey({ ...ship, burn }, 3, P)).not.toBe(k0);
    expect(trajectoryKey({ ...ship, burn: null }, 3, P)).toBe(k0);
  });

  it('finds the burn on a trajectory', () => {
    const segs = computeTrajectory(sys, LEO, { plan: [nodeAt('n', 2000, 0.5)], propulsion: P });
    expect(burnSegment(segs, 'n')).toBe(segs[1]);
    expect(burnSegment(segs, 'x')).toBeUndefined();
    expect(dot(segmentStart(segs[2]!).v, segmentStart(segs[2]!).v)).toBeGreaterThan(0);
  });
});
