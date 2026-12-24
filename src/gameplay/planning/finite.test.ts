import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { apoapsis } from '../../foundation/orbital/elements';
import { registry } from '../../foundation/content/registry';
import { createShip } from '../../model/sim/ship';
import { PLANET_RADIUS } from '../../model/system/testSystem';
import { burnSegment } from '../../model/sim/trajectory';
import { addShip, refreshShip } from '../../model/sim/world';
import { changeAp, changeInclination } from './basic';
import { draftNodeId, pathWith } from './context';
import { APSIS_TOL, correctPlannedNodes, minNormStep, PLANE_TOL } from './finite';
import { circular, orbitAfter, planningWorld } from './testKit';

const tanker = (orbits = [circular(300, 28.5 * DEG)]) =>
  planningWorld(orbits, 0, 0, 'heavy-tanker');

describe('the finite-burn correction (S11-18, revised in step 5)', () => {
  it('test 15: a 30-minute tanker plane change meets the plane within its tolerance', () => {
    const w = tanker();
    const sol = changeInclination(w, 'ship-1', { inclination: 70 * DEG, when: 'soonest-node' });
    if (!sol.ok) throw new Error(sol.error);
    const c = correctPlannedNodes(w, 'ship-1', sol.nodes, sol.goals);
    if (!c.ok) throw new Error(c.error);
    const burn = c.burns[0]!;
    expect(burn.duration).toBeGreaterThan(28 * 60);
    expect(burn.duration).toBeLessThan(34 * 60);
    // The goal: the orbit normal the impulsive burn gave, met to PLANE_TOL on each component.
    const goal = sol.goals[0]!;
    const fin = pathWith(w, 'ship-1', c.nodes, { finite: true });
    const r = goal.residual(fin, draftNodeId(0))!;
    expect(Math.max(...r.map(Math.abs))).toBeLessThan(PLANE_TOL);
    // Flown uncorrected, the same burn misses the plane by far; the correction moved the node.
    const raw = goal.residual(pathWith(w, 'ship-1', sol.nodes, { finite: true }), draftNodeId(0))!;
    expect(Math.max(...raw.map(Math.abs))).toBeGreaterThan(1e-3);
    expect(c.nodes[0]!.t).not.toBe(sol.nodes[0]!.t);
    expect(c.corrections[0]!.iterations).toBeLessThanOrEqual(6);
    // The burn's window is what the panel shows (S11-22).
    const seg = burnSegment(fin, draftNodeId(0))!;
    expect([burn.tStart, burn.tEnd]).toEqual([seg.burnStart, seg.burnEnd]);
    expect(burn.correction).toBeCloseTo(
      burn.dv - Math.hypot(...Object.values(sol.nodes[0]!.dv)),
      12,
    );
  });

  it('test 15: a 20-minute tanker Change Ap meets the Ap within APSIS_TOL', () => {
    const w = tanker([circular(300)]);
    const sol = changeAp(w, 'ship-1', { altitude: 35_786, when: { after: 600 } });
    if (!sol.ok) throw new Error(sol.error);
    const c = correctPlannedNodes(w, 'ship-1', sol.nodes, sol.goals);
    if (!c.ok) throw new Error(c.error);
    expect(c.burns[0]!.duration).toBeGreaterThan(19 * 60);
    const fin = pathWith(w, 'ship-1', c.nodes, { finite: true });
    const ap = apoapsis(orbitAfter(w, fin));
    expect(Math.abs(ap - (PLANET_RADIUS + 35_786))).toBeLessThan(APSIS_TOL);
    // Uncorrected, the gravity loss leaves the Ap thousands of km short.
    const raw = apoapsis(orbitAfter(w, pathWith(w, 'ship-1', sol.nodes, { finite: true })));
    expect(PLANET_RADIUS + 35_786 - raw).toBeGreaterThan(5000);
    expect(c.burns[0]!.correction).toBeGreaterThan(0.1);
  });

  it('test 16: a corrected node is an ordinary node: editing it edits the burn, nothing re-corrects', () => {
    const w = tanker([circular(300)]);
    const sol = changeAp(w, 'ship-1', { altitude: 35_786, when: { after: 600 } });
    if (!sol.ok) throw new Error(sol.error);
    const c = correctPlannedNodes(w, 'ship-1', sol.nodes, sol.goals);
    if (!c.ok) throw new Error(c.error);
    expect(Object.keys(c.nodes[0]!).sort()).toEqual(['dv', 'label', 't']);
    const ship = w.ships['ship-1']!;
    ship.plan = [{ id: 'node-1', t: c.nodes[0]!.t, dv: { ...c.nodes[0]!.dv }, enabled: true }];
    refreshShip(w, 'ship-1');
    const dv = { ...c.nodes[0]!.dv, prograde: c.nodes[0]!.dv.prograde - 0.1 };
    ship.plan[0] = { ...ship.plan[0]!, dv };
    refreshShip(w, 'ship-1');
    expect(ship.plan[0]!.dv).toEqual(dv);
    const seg = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    expect(seg.dvApplied).toBeCloseTo(Math.hypot(dv.prograde, dv.normal, dv.radial), 12);
  });

  it('test 17: a correction the Δv left can’t pay for makes the tool refuse', () => {
    // The tanker with 3 000 t aboard: Change Ap to 10 000 km is 1.48 km/s impulsive, 1.55 km/s
    // left; the 37-minute burn (half the orbit) needs far more.
    const w = planningWorld([]);
    const heavy = { ...registry.design('heavy-tanker')!, payload: 3_000_000 };
    addShip(w, createShip('ship-1', 1, 'S1', heavy, circular(300)));
    const sol = changeAp(w, 'ship-1', { altitude: 10_000, when: { after: 600 } });
    if (!sol.ok) throw new Error(sol.error);
    expect(correctPlannedNodes(w, 'ship-1', sol.nodes, sol.goals)).toMatchObject({
      ok: false,
      error: expect.stringMatching(
        /^Not enough Δv for the finite burn: it needs [\d,]+ m\/s, and 1,553 m\/s is left$/,
      ),
    });
  });

  it('the minimum-norm step leaves the freedom a goal does not use where it is', () => {
    // One equation in three unknowns: the step is along the gradient only.
    const step = minNormStep([[2, 0, 0]], [4])!;
    expect(step[0]).toBeCloseTo(-2, 9);
    expect(Math.abs(step[1]!) + Math.abs(step[2]!)).toBeCloseTo(0, 15);
    const s2 = minNormStep([[1, 1, 0]], [2])!;
    expect(s2[0]).toBeCloseTo(-1, 9);
    expect(s2[1]).toBeCloseTo(-1, 9);
    expect(s2[2]).toBeCloseTo(0, 15);
  });
});
