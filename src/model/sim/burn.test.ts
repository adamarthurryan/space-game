/**
 * Finite burns (sprint 11, S11-2 to S11-4; plan test 6): the burn window, its direction and mass.
 */
import { describe, expect, it } from 'vitest';
import { G0 } from '../../foundation/math/units';
import { dot, norm, vec3 } from '../../foundation/math/vec3';
import { alarmWorld, leo, node } from './alarmTestKit';
import { burnDirection, burnWindow, massAt, massFlow, propellantAt, type ActiveBurn } from './burn';
import { planBudget } from './maneuver';
import { stackPropulsion } from './stack';
import { syntheticSystem } from '../system/testSystem';
import { burnSegment } from './trajectory';

const sys = syntheticSystem();
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('burnWindow (S11-2, test 6)', () => {
  it('spends the propellant planBudget does, with half its Δv at the node (S11-2, revised)', () => {
    const w = alarmWorld([
      { orbit: leo, plan: [node('node-1', 5000, 0.8), node('node-2', 9000, 0.3)] },
    ]);
    const ship = w.ships['ship-1']!;
    const traj = w.derived.trajectories['ship-1']!;
    const budget = planBudget(ship, traj);
    const p = stackPropulsion(w, 'ship-1');
    let mass = p.mass;
    ship.plan.forEach((n, i) => {
      const b = budget.nodes[i]!;
      const win = burnWindow(n.t, b.dvApplied, mass, p);
      const used = Object.values(b.propellantUsed).reduce((s, kg) => s + (kg ?? 0), 0);
      expect(rel(win.mdot * win.duration, used)).toBeLessThan(1e-9);
      expect(rel(win.duration, b.burnDuration)).toBeLessThan(1e-12);
      // Half the Δv at node.t: m(node.t) = √(m0·m1).
      const m = (t: number) => mass - win.mdot * (t - win.tStart);
      expect(rel(m(n.t), Math.sqrt(mass * m(win.tEnd)))).toBeLessThan(1e-12);
      expect(win.lead).toBeGreaterThan(win.duration / 2);
      // The trajectory's burn is the same window, and planBudget reports it.
      const seg = burnSegment(traj.segments, n.id)!;
      expect(seg.burnStart).toBe(win.tStart);
      expect(rel(seg.burnEnd, win.tEnd)).toBeLessThan(1e-15);
      expect(b.burn).toEqual({ tStart: seg.burnStart, tEnd: seg.burnEnd, late: false });
      expect(b.running).toBe(false);
      mass -= used;
    });
  });

  it('is empty for a zero Δv, and ṁ = F/(Isp·g0)', () => {
    const p = { mass: 1e6, thrust: 2e6, isp: 350 };
    expect(burnWindow(100, 0, 1e6, p)).toEqual({
      tStart: 100,
      tEnd: 100,
      duration: 0,
      mdot: massFlow(p),
      lead: 0,
    });
    expect(massFlow(p)).toBeCloseTo(2e6 / (350 * G0 * 1000), 9);
    expect(massFlow({ ...p, thrust: 0 })).toBe(0);
  });
});

describe('burnDirection and the mass law (S11-3, S11-4)', () => {
  it('points along the Δv in the frame of the reference state, as a unit vector', () => {
    const ref = { r: vec3(7000, 0, 0), v: vec3(0, 7.5, 0.1) };
    const pro = burnDirection(sys, 'planet', ref, { prograde: 2, normal: 0, radial: 0 });
    expect(norm(pro)).toBeCloseTo(1, 15);
    expect(dot(pro, ref.v) / norm(ref.v)).toBeCloseTo(1, 15);
    const mixed = burnDirection(sys, 'planet', ref, { prograde: 0.3, normal: 0.4, radial: 0 });
    expect(norm(mixed)).toBeCloseTo(1, 15);
    expect(burnDirection(sys, 'planet', ref, { prograde: 0, normal: 0, radial: 0 })).toEqual(
      vec3(0, 0, 0),
    );
  });

  it('loses mass linearly, and the propellant at the mixture', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 5000, 0.5)] }]);
    const seg = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    const mid = (seg.tStart + seg.tEnd) / 2;
    expect(massAt(seg, seg.tStart)).toBe(seg.m0);
    expect(massAt(seg, mid)).toBeCloseTo(seg.m0 - seg.mdot * (mid - seg.tStart), 6);
    const burn: ActiveBurn = {
      nodeId: 'node-1',
      tStart: 0,
      tEnd: 100,
      dir: vec3(1, 0, 0),
      thrust: 1e6,
      mdot: 10,
      m0: 5000,
      dvApplied: 1,
      propellant0: { oxygen: 800, methane: 300 },
      mixture: { oxygen: 0.75, methane: 0.25 },
    };
    expect(propellantAt(burn, 40)).toEqual({ oxygen: 500, methane: 200 });
    // Never below empty, and the end holds after it.
    expect(propellantAt({ ...burn, tEnd: 1000 }, 400)).toEqual({ oxygen: 0, methane: 0 });
    expect(propellantAt(burn, 500)).toEqual(propellantAt(burn, 100));
  });
});
