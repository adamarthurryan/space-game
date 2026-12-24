import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import type { ManeuverNode } from './maneuver';
import { applyNode } from './maneuver';
import type { OrbitState } from './ship';
import { MU_PLANET, PLANET_RADIUS, syntheticSystem } from '../system/testSystem';
import {
  computeTrajectory,
  HORIZON_CAP,
  segmentStart,
  segmentStateAt,
  trajectoryStateAt,
  type ConicSegment,
  type Segment,
  type ThrustSegment,
  type TrajectoryOptions,
} from './trajectory';

const sys = syntheticSystem();
const R = 7000;
const V = Math.sqrt(MU_PLANET / R);
const leo: OrbitState = { parentId: 'planet', t: 0, r: vec3(R, 0, 0), v: vec3(0, V, 0) };

const node = (id: string, t: number, prograde: number, normal = 0): ManeuverNode => ({
  id,
  t,
  enabled: true,
  dv: { prograde, normal, radial: 0 },
});

/** The impulsive model, kept for the planning tools (S11-1): every node instant. */
const impulsive = (
  start: OrbitState,
  plan: ManeuverNode[],
  opts: TrajectoryOptions = {},
): Segment[] =>
  computeTrajectory(sys, start, { ...opts, plan, impulsive: new Set(plan.map((n) => n.id)) });
const conic = (s: Segment | undefined) => s as ConicSegment;
const burn = (s: Segment | undefined) => s as ThrustSegment;

describe('computeTrajectory with impulsive nodes (planning only, S11-1)', () => {
  it('ends a segment at a node and continues from the post-burn state', () => {
    const n = node('n1', 1234.5, 0.8);
    const segs = impulsive(leo, [n]);
    const [s0, b, s1] = segs;
    expect(s0!.endEvent).toBe('thrust-start');
    expect(conic(s0).endNodeId).toBe('n1');
    expect(s0!.tEnd).toBe(1234.5);
    // A zero-length thrust segment carries the instant Δv.
    expect(b!.kind).toBe('thrust');
    expect(burn(b).nodeId).toBe('n1');
    expect([b!.tStart, b!.tEnd]).toEqual([n.t, n.t]);
    expect(burn(b).dvApplied).toBe(0.8);
    const pre = segmentStateAt(sys, s0!, n.t);
    const post = applyNode(sys, 'planet', pre, n, 0.8);
    expect(s1!.tStart).toBe(n.t);
    expect(s1!.parentId).toBe('planet');
    expect(conic(s1).r0).toEqual(pre.r);
    for (const k of ['x', 'y', 'z'] as const) expect(conic(s1).v0[k]).toBeCloseTo(post.v[k], 12);
    // The rest is ordinary coasting from that state.
    const rest = computeTrajectory(
      sys,
      { parentId: 'planet', t: n.t, r: conic(s1).r0, v: conic(s1).v0 },
      { horizonCap: HORIZON_CAP - n.t },
    );
    expect(segs.slice(2)).toEqual(rest);
  });

  it('gives ties with an SOI exit to the node', () => {
    const escape: OrbitState = { ...leo, v: vec3(0, V * 1.45, 0) };
    const plain = computeTrajectory(sys, escape);
    expect(plain[0]!.endEvent).toBe('soi-exit');
    const T = plain[0]!.tEnd;
    const segs = impulsive(escape, [node('n', T, 0.001)]);
    expect(segs[0]!.endEvent).toBe('thrust-start');
    expect(segs[0]!.tEnd).toBe(T);
    expect(segs[2]!.parentId).toBe('planet');
    expect(segs[2]!.endEvent).toBe('soi-exit');
    expect(segs[2]!.tEnd - T).toBeLessThan(1);
  });

  it('doesn’t count node segments towards the cap', () => {
    const plan = [node('a', 100, 0.01), node('b', 200, 0.01)];
    const segs = impulsive(leo, plan, { maxSegments: 1 });
    expect(segs.map((s) => s.endEvent)).toEqual([
      'thrust-start',
      'thrust-end',
      'thrust-start',
      'thrust-end',
      'horizon',
    ]);
  });

  it('doesn’t reach a node after an impact or past the cap', () => {
    const suborbital: OrbitState = { ...leo, r: vec3(PLANET_RADIUS + 200, 0, 0), v: vec3(0, 6, 0) };
    const plain = computeTrajectory(sys, suborbital);
    expect(plain.at(-1)!.endEvent).toBe('impact');
    const late = impulsive(suborbital, [node('late', plain.at(-1)!.tEnd + 10, 1)]);
    expect(late).toEqual(plain);
    const capped = impulsive(leo, [node('far', 5000, 1)], { horizonCap: 4000 });
    expect(capped.map((s) => s.endEvent)).toEqual(['horizon']);
  });

  it('ignores disabled nodes and nodes at or before the start', () => {
    const plain = computeTrajectory(sys, leo);
    const off = { ...node('off', 500, 1), enabled: false };
    expect(impulsive(leo, [off, node('past', 0, 1)])).toEqual(plain);
  });

  it('clamps an over-budget node to the Δv left', () => {
    const plan = [node('a', 100, 0.3), node('b', 200, 0, 0.4)];
    const segs = impulsive(leo, plan, { dvAvailable: 0.5 });
    expect(burn(segs[1]).dvApplied).toBe(0.3);
    expect(burn(segs[3]).dvApplied).toBeCloseTo(0.2, 15);
    const empty = impulsive(leo, plan, { dvAvailable: 0 });
    expect(burn(empty[1]).dvApplied).toBe(0);
    expect(burn(empty[3]).dvApplied).toBe(0);
  });

  it('is deterministic', () => {
    const plan = [node('a', 100, 0.3), node('b', 4000, -0.1, 0.05)];
    const a = impulsive(leo, plan);
    const b = impulsive(leo, plan);
    expect(a).toEqual(b);
  });
});

describe('trajectoryStateAt (S5-10)', () => {
  const plan = [node('a', 1000, 0.5), node('b', 3000, 0.3)];
  const segs = impulsive(leo, plan);

  it('evaluates the segment containing t, in its parent frame', () => {
    const t = 2000;
    const p = trajectoryStateAt(sys, segs, t)!;
    expect(p.segmentIndex).toBe(2);
    expect(p.parentId).toBe(segs[2]!.parentId);
    expect(p.state).toEqual(segmentStateAt(sys, segs[2]!, t));
  });

  it('gives the later segment at a boundary: the post-burn state at a node', () => {
    const p = trajectoryStateAt(sys, segs, 1000)!;
    expect(p.segmentIndex).toBe(2);
    expect(p.state.v).toEqual(segmentStart(segs[2]!).v);
  });

  it('is null outside the trajectory', () => {
    expect(trajectoryStateAt(sys, segs, -1)).toBeNull();
    expect(trajectoryStateAt(sys, segs, segs.at(-1)!.tEnd + 1)).toBeNull();
  });

  it('equals the ship orbit propagated at the start', () => {
    const p = trajectoryStateAt(sys, segs, 0)!;
    expect(p.state.r).toEqual(leo.r);
  });
});
