import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { G0 } from '../../foundation/math/units';
import {
  addTestShip,
  alarmWorld,
  circular,
  escape,
  leo,
  node,
  reg,
  rockWorld,
  ROCK_RADIUS,
  runUntilDropped,
} from './alarmTestKit';
import { addAlarm } from './alarms';
import { bodyLocalState } from '../system/body';
import { pairOf, rendezvousAt, rendezvousTarget, type ProxRef } from './proximity';
import { burnPropellant, planBudget } from './maneuver';
import { shipStats, type ShipId } from './ship';
import {
  dock,
  isAlive,
  isFlying,
  notFlyingReason,
  stackExtraMass,
  stackMembers,
  stackRoot,
  stackStats,
  undock,
} from './stack';
import { setTarget, targetPoint, targetRefusal } from './target';
import { advanceWorld, refreshShip, shipBodyAt, shipPointAt, type World } from './world';
import { norm, vec3 } from '../../foundation/math/vec3';
import { burnSegment } from './trajectory';

/** Docks `member` to `root` by setting the fields (docking itself comes in step 4). Test-only. */
function joinStack(w: World, rootId: ShipId, memberId: ShipId, order: number): void {
  const m = w.ships[memberId]!;
  m.status = 'docked';
  m.dockedTo = rootId;
  m.dockOrder = order;
  m.plan = [];
  refreshShip(w, memberId);
  refreshShip(w, rootId);
}

describe('ship fields (S9-11)', () => {
  it('a new ship is a lone, unarmed root', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const s = w.ships['ship-1']!;
    expect(s.dockedTo).toBeNull();
    expect(s.dockOrder).toBe(0);
    expect(s.anchoredTo).toBeNull();
    expect(s.dockArmed).toBe(false);
  });
});

describe('the status helpers (S9-15)', () => {
  it('isFlying and isAlive', () => {
    expect(isFlying({ status: 'coasting' })).toBe(true);
    expect(isAlive({ status: 'coasting' })).toBe(true);
    for (const status of ['docked', 'anchored'] as const) {
      expect(isFlying({ status })).toBe(false);
      expect(isAlive({ status })).toBe(true);
    }
    expect(isFlying({ status: 'destroyed' })).toBe(false);
    expect(isAlive({ status: 'destroyed' })).toBe(false);
  });

  it('gives a reason a ship cannot plan', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    expect(notFlyingReason(w, w.ships['ship-1']!)).toBeNull();
    expect(notFlyingReason(w, w.ships['ship-2']!)).toBe('S2 is docked to S1: undock to plan');
    w.ships['ship-1']!.status = 'anchored';
    w.ships['ship-1']!.anchoredTo = 'moon';
    expect(notFlyingReason(w, w.ships['ship-1']!)).toBe('S1 is anchored to Moon: undock to plan');
  });
});

describe('stacks (S9-11, S9-12)', () => {
  it('finds the root and the members in docking order', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: leo }, { orbit: leo }]);
    joinStack(w, 'ship-1', 'ship-3', 1);
    joinStack(w, 'ship-1', 'ship-2', 2);
    expect(stackRoot(w, 'ship-1').id).toBe('ship-1');
    expect(stackRoot(w, 'ship-2').id).toBe('ship-1');
    expect(stackRoot(w, 'ship-4').id).toBe('ship-4');
    expect(stackMembers(w, 'ship-1').map((s) => s.id)).toEqual(['ship-1', 'ship-3', 'ship-2']);
    // From a member, the same stack.
    expect(stackMembers(w, 'ship-2').map((s) => s.id)).toEqual(['ship-1', 'ship-3', 'ship-2']);
    expect(stackMembers(w, 'ship-4').map((s) => s.id)).toEqual(['ship-4']);
  });

  it('a lone ship has its own stats exactly', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const own = shipStats(w.ships['ship-1']!);
    expect(stackStats(w, 'ship-1')).toEqual({ ...own, totalMass: own.wetMass, members: 0 });
    expect(stackExtraMass(w, 'ship-1')).toBe(0);
  });

  it('flies on the root engines at the total mass (test 11)', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: leo }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    joinStack(w, 'ship-1', 'ship-3', 2);
    const root = shipStats(w.ships['ship-1']!);
    const m2 = shipStats(w.ships['ship-2']!).wetMass;
    const m3 = shipStats(w.ships['ship-3']!).wetMass;
    const total = root.wetMass + m2 + m3;
    const st = stackStats(w, 'ship-1');
    expect(st.totalMass).toBe(total);
    expect(st.members).toBe(2);
    expect(stackExtraMass(w, 'ship-1')).toBe(m2 + m3);
    expect(st.isp).toBe(root.isp);
    expect(st.thrust).toBe(root.thrust);
    expect(st.usablePropellant).toBe(root.usablePropellant);
    expect(st.mixture).toEqual(root.mixture);
    const dv = root.isp * G0 * Math.log(total / (total - root.usablePropellant));
    expect(Math.abs(st.dv - dv) / dv).toBeLessThan(1e-14);
    expect(st.dv).toBeLessThan(root.dv);
    expect(st.acceleration).toBeCloseTo(root.thrust / total / 1000, 15);
    // The root's trajectory is keyed by the stack's Δv; the members have none.
    expect(w.derived.trajectories['ship-1']!.key).toContain(`|${st.dv}`);
    expect(w.derived.trajectories['ship-2']!.segments).toEqual([]);
  });

  it('burns propellant at the stack mass', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    const ship = w.ships['ship-1']!;
    const extra = shipStats(w.ships['ship-2']!, registry).wetMass;
    const before = shipStats(ship).propellantMass;
    const m0 = shipStats(ship).wetMass;
    const alone = structuredClone(ship);
    burnPropellant(alone, 0.5);
    burnPropellant(ship, 0.5, extra);
    const used = (s: typeof ship) => before - shipStats(s).propellantMass;
    // Δm = m₀ (1 − e^(−Δv/ve)): proportional to the mass at the burn.
    expect(used(ship) / used(alone)).toBeCloseTo((m0 + extra) / m0, 10);
    const ve = shipStats(ship).isp * G0;
    expect(used(ship)).toBeCloseTo((m0 + extra) * -Math.expm1(-0.5 / ve), 6);
  });

  it('a node on a stack root burns at the stack mass', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 600, 0.2)] }, { orbit: leo }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    const extra = stackExtraMass(w, 'ship-1');
    const budget = planBudget(w.ships['ship-1']!, w.derived.trajectories['ship-1']!, extra);
    expect(budget.dvAvailable).toBe(stackStats(w, 'ship-1').dv);
    expect(budget.nodes[0]!.massBefore).toBe(stackStats(w, 'ship-1').totalMass);
    const expected = structuredClone(w.ships['ship-1']!);
    const burn = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    // The burn is flown at the stack's mass (S11-2): its mass law starts there.
    expect(burn.m0).toBe(stackStats(w, 'ship-1').totalMass);
    burnPropellant(expected, burn.dvApplied, extra);
    w.clock.dropOn.node = false;
    w.clock.warpIndex = 4;
    for (let i = 0; i < 1000 && w.ships['ship-1']!.plan.length > 0; i++) {
      advanceWorld(w, 1 / 60, reg);
    }
    expect(w.ships['ship-1']!.plan).toEqual([]);
    // From the ignition stock less ṁ·D (S11-15), equal to the impulsive spend to rounding.
    for (const [r, kg] of Object.entries(expected.propellant)) {
      expect(w.ships['ship-1']!.propellant[r as keyof typeof expected.propellant]).toBeCloseTo(
        kg,
        6,
      );
    }
  });

  it('the impact of the root destroys its members', () => {
    const fall = { parentId: 'planet', t: 0, r: vec3(7000, 0, 0), v: vec3(0, 1, 0) };
    const w = alarmWorld([{ orbit: fall }, { orbit: leo }, { orbit: escape }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    w.ships['ship-3']!.target = { kind: 'ship', id: 'ship-2' };
    w.clock.dropOn = { node: false, 'soi-change': false, impact: true };
    runUntilDropped(w, 2000);
    for (const id of ['ship-1', 'ship-2']) {
      expect(w.ships[id]!.status).toBe('destroyed');
      expect(w.ships[id]!.destroyedAt?.bodyId).toBe('planet');
    }
    expect(w.ships['ship-3']!.status).toBe('coasting');
    expect(w.ships['ship-3']!.target).toBeNull();
  });
});

describe('placing stacks (S9-14, S9-15)', () => {
  it('a docked member is at its root', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: escape }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    for (const t of [0, 1000, 5000]) {
      const root = shipPointAt(w, 'ship-1', t)!;
      expect(shipPointAt(w, 'ship-2', t)).toEqual(root);
      expect(shipBodyAt(w, 'ship-2', t)).toBe(shipBodyAt(w, 'ship-1', t));
    }
  });

  it('an anchored root and its members are on the body', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    addTestShip(w, escape);
    joinStack(w, 'ship-1', 'ship-2', 1);
    const root = w.ships['ship-1']!;
    root.status = 'anchored';
    root.anchoredTo = 'moon';
    root.plan = [];
    refreshShip(w, 'ship-1');
    expect(w.derived.trajectories['ship-1']!.segments).toEqual([]);
    for (const t of [0, 86_400, 1e6]) {
      const body = bodyLocalState(w.system, 'moon', t);
      for (const id of ['ship-1', 'ship-2']) {
        const p = shipPointAt(w, id, t)!;
        expect(p.parentId).toBe('planet');
        expect(p.state).toEqual(body);
        expect(shipBodyAt(w, id, t)).toBe('planet');
      }
    }
  });

  it('a docked or anchored ship can be targeted, through its root (S9-15)', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: escape }, { orbit: leo }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    expect(targetRefusal(w, 'ship-3', { kind: 'ship', id: 'ship-2' })).toBeNull();
    expect(targetPoint(w, { kind: 'ship', id: 'ship-2' }, 100)).toEqual(
      targetPoint(w, { kind: 'ship', id: 'ship-1' }, 100),
    );
    w.ships['ship-1']!.status = 'anchored';
    w.ships['ship-1']!.anchoredTo = 'moon';
    expect(targetRefusal(w, 'ship-3', { kind: 'ship', id: 'ship-1' })).toBeNull();
  });

  it('a destroyed ship has no point', () => {
    const w = alarmWorld([{ orbit: leo }]);
    w.ships['ship-1']!.status = 'destroyed';
    refreshShip(w, 'ship-1');
    expect(shipPointAt(w, 'ship-1', 0)).toBeNull();
  });
});

// ---- Docking and undocking (step 4) -----------------------------------------------------------

const shipRef = (id: ShipId): ProxRef => ({ kind: 'ship', id });
const rockRef: ProxRef = { kind: 'body', id: 'rock' };

/** The ship's state at t as plain numbers. */
const stateAt = (w: World, id: ShipId, t: number) => {
  const p = shipPointAt(w, id, t)!;
  return { parentId: p.parentId, r: { ...p.state.r }, v: { ...p.state.v } };
};

describe('dock (S9-11, test 10)', () => {
  it('builds flat stacks, and re-roots when docking to a member', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: leo }]);
    dock(w, 'ship-1', shipRef('ship-2'), 0);
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    expect(w.ships['ship-2']!.status).toBe('docked');
    // ship-3 docks with ship-2, a member: the root and its members join, and ship-3 roots them.
    dock(w, 'ship-3', shipRef('ship-2'), 0);
    expect(w.ships['ship-1']!.dockedTo).toBe('ship-3');
    expect(w.ships['ship-1']!.status).toBe('docked');
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-3');
    expect(stackMembers(w, 'ship-2').map((s) => s.id)).toEqual(['ship-3', 'ship-1', 'ship-2']);
    expect(w.derived.trajectories['ship-1']!.segments).toEqual([]);
  });

  it('joins the other stack after its own members, in order, all flat', () => {
    const w = alarmWorld([
      { orbit: leo },
      { orbit: leo },
      { orbit: leo },
      { orbit: leo },
      { orbit: leo },
    ]);
    dock(w, 'ship-1', shipRef('ship-2'), 0);
    dock(w, 'ship-3', shipRef('ship-4'), 0);
    dock(w, 'ship-3', shipRef('ship-5'), 0);
    // ship-1 (root of 1+2) docks with ship-5, a member of 3's stack.
    dock(w, 'ship-1', shipRef('ship-5'), 0);
    expect(stackMembers(w, 'ship-1').map((s) => s.id)).toEqual([
      'ship-1',
      'ship-2',
      'ship-3',
      'ship-4',
      'ship-5',
    ]);
    for (const id of ['ship-2', 'ship-3', 'ship-4', 'ship-5']) {
      expect(w.ships[id]!.dockedTo).toBe('ship-1');
      expect(w.ships[id]!.status).toBe('docked');
      expect(w.derived.trajectories[id]!.segments).toEqual([]);
    }
    expect(w.ships['ship-3']!.dockOrder).toBeLessThan(w.ships['ship-4']!.dockOrder);
  });

  it('takes the mass-weighted state: momentum is conserved', () => {
    const near = { ...leo, r: vec3(7000.1, 0.2, 0), v: vec3(0.0008, leo.v.y - 0.001, 0.0005) };
    const w = alarmWorld([{ orbit: leo }, { orbit: near }]);
    w.ships['ship-2']!.propellant = {}; // a different mass
    refreshShip(w, 'ship-2');
    const t = 300;
    const a = stateAt(w, 'ship-1', t);
    const b = stateAt(w, 'ship-2', t);
    const ma = stackStats(w, 'ship-1').totalMass;
    const mb = stackStats(w, 'ship-2').totalMass;
    expect(ma).not.toBe(mb);
    dock(w, 'ship-1', shipRef('ship-2'), t);
    const o = w.ships['ship-1']!.orbit;
    expect(o.t).toBe(t);
    expect(o.parentId).toBe('planet');
    const m = stackStats(w, 'ship-1').totalMass;
    expect(m).toBeCloseTo(ma + mb, 6);
    for (const k of ['x', 'y', 'z'] as const) {
      const p = ma * a.v[k] + mb * b.v[k];
      expect(Math.abs(m * o.v[k] - p)).toBeLessThanOrEqual(1e-12 * Math.abs(m * norm(a.v)));
      const c = (ma * a.r[k] + mb * b.r[k]) / (ma + mb);
      expect(Math.abs(o.r[k] - c)).toBeLessThan(1e-12 * 7000);
    }
    // The trajectory starts there, at the stack's Δv.
    expect(w.derived.trajectories['ship-1']!.segments[0]!.tStart).toBe(t);
    expect(w.derived.trajectories['ship-1']!.key).toContain(`|${stackStats(w, 'ship-1').dv}`);
  });

  it("clears the members' plans and their node alarms, and keeps the root's later nodes", () => {
    const w = alarmWorld([
      { orbit: leo, plan: [node('node-1', 200, 0.001), node('node-2', 3000, 0.001)] },
      { orbit: leo, plan: [node('node-3', 2000, 0.001)] },
    ]);
    const alarm = (shipId: ShipId, itemId: string) =>
      addAlarm(w, {
        scope: { kind: 'ship', shipId },
        trigger: { kind: 'plan-item', itemId },
        leadTime: 0,
        enabled: true,
      });
    const a1 = alarm('ship-1', 'node-1');
    const a2 = alarm('ship-1', 'node-2');
    const a3 = alarm('ship-2', 'node-3');
    w.ships['ship-2']!.dockArmed = true;
    dock(w, 'ship-1', shipRef('ship-2'), 1000);
    expect(w.ships['ship-1']!.plan.map((n) => n.id)).toEqual(['node-2']);
    expect(w.ships['ship-2']!.plan).toEqual([]);
    expect(w.ships['ship-2']!.dockArmed).toBe(false);
    expect(Object.keys(w.alarms)).toEqual([a2]);
    expect(w.alarms[a1]).toBeUndefined();
    expect(w.alarms[a3]).toBeUndefined();
    // The kept node is on the stack's path.
    const segs = w.derived.trajectories['ship-1']!.segments;
    expect(segs[0]!.endEvent).toBe('thrust-start');
    expect(burnSegment(segs, 'node-2')).toBeDefined();
  });

  it("clears the ship's target when it docks with it, and keeps any other target", () => {
    const w = alarmWorld([
      { orbit: circular(7000) },
      { orbit: circular(7000) },
      { orbit: circular(7002, 0.02) },
    ]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    expect(w.derived.approaches['ship-1']).toBeDefined();
    dock(w, 'ship-1', shipRef('ship-2'), 0);
    expect(w.ships['ship-1']!.target).toBeNull();
    expect(w.derived.approaches['ship-1'] ?? []).toEqual([]);
    // Docking with another object keeps the target.
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-3' });
    const w2 = alarmWorld([{ orbit: circular(7000) }, { orbit: circular(7000) }]);
    w2.ships['ship-1']!.target = { kind: 'body', id: 'planet' };
    dock(w2, 'ship-1', shipRef('ship-2'), 0);
    expect(w2.ships['ship-1']!.target).toEqual({ kind: 'body', id: 'planet' });
    expect(w.ships['ship-1']!.target).toEqual({ kind: 'ship', id: 'ship-3' });
  });

  it('clears a minor-body target on anchoring to it', () => {
    const w = rockWorld();
    const r = bodyLocalState(w.system, 'rock', 0);
    const id = addTestShip(w, {
      parentId: 'planet',
      t: 0,
      r: vec3(r.r.x + ROCK_RADIUS + 0.3, r.r.y, r.r.z),
      v: { ...r.v },
    });
    setTarget(w, id, { kind: 'body', id: 'rock' });
    dock(w, id, rockRef, 0);
    expect(w.ships[id]!.target).toBeNull();
  });
});

describe('undock (S9-13, test 12)', () => {
  function stackOfThree() {
    const w = alarmWorld([
      { orbit: leo, plan: [node('node-1', 8000, 0.005)] },
      { orbit: leo },
      { orbit: leo },
    ]);
    dock(w, 'ship-1', shipRef('ship-2'), 100);
    dock(w, 'ship-1', shipRef('ship-3'), 200);
    w.clock.t = 1000;
    return w;
  }

  it('a member leaves on the stack state exactly, in rendezvous over the whole span', () => {
    const w = stackOfThree();
    const before = stateAt(w, 'ship-1', 1000);
    w.ships['ship-1']!.dockArmed = true;
    undock(w, 'ship-2', 1000);
    const s2 = w.ships['ship-2']!;
    expect(s2.status).toBe('coasting');
    expect(s2.dockedTo).toBeNull();
    expect(s2.plan).toEqual([]);
    expect(w.ships['ship-1']!.dockArmed).toBe(false);
    expect({ parentId: s2.orbit.parentId, r: s2.orbit.r, v: s2.orbit.v }).toEqual(before);
    expect(w.ships['ship-1']!.orbit).toEqual(s2.orbit);
    expect(stateAt(w, 'ship-2', 1000)).toEqual(before);
    expect(stackMembers(w, 'ship-1').map((s) => s.id)).toEqual(['ship-1', 'ship-3']);
    // In rendezvous at once, until ship-1's burn.
    const pair = pairOf(w, shipRef('ship-1'), shipRef('ship-2'))!;
    expect(pair.rendezvous).toHaveLength(1);
    expect(pair.rendezvous[0]!.tStart).toBe(1000);
    expect(pair.rendezvous[0]!.startsInside).toBe(true);
    const burn = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    expect(pair.rendezvous[0]!.tEnd).toBeGreaterThan(burn.burnStart);
    expect(pair.rendezvous[0]!.tEnd).toBeLessThan(burn.burnEnd);
    // Its target is the root it left (S10-30), so the pair is searched and Dock stays offered.
    expect(s2.target).toEqual(shipRef('ship-1'));
    expect(rendezvousTarget(w, 'ship-2', 1000)).toEqual(shipRef('ship-1'));
  });

  it('identical paths stay in rendezvous over the whole span; a burn ends it at its time', () => {
    const w = stackOfThree();
    w.ships['ship-1']!.plan = [];
    refreshShip(w, 'ship-1');
    undock(w, 'ship-3', 1000);
    const pair = pairOf(w, shipRef('ship-1'), shipRef('ship-3'))!;
    expect(pair.minima).toEqual([]);
    expect(pair.rendezvous).toEqual([
      { tStart: 1000, tEnd: pair.searchedTo, parentId: 'planet', startsInside: true },
    ]);
    w.ships['ship-3']!.plan = [node('node-9', 4000, 0.005)];
    refreshShip(w, 'ship-3');
    const after = pairOf(w, shipRef('ship-1'), shipRef('ship-3'))!;
    const burn = burnSegment(w.derived.trajectories['ship-3']!.segments, 'node-9')!;
    expect(after.rendezvous[0]!.tEnd).toBeGreaterThan(burn.burnStart);
    expect(after.rendezvous[0]!.tEnd).toBeLessThan(burn.burnEnd);
    expect(rendezvousAt(w, shipRef('ship-1'), shipRef('ship-3'), burn.burnEnd + 1)).toBeNull();
  });

  it('the root leaves with its plan; the first member to dock roots the rest', () => {
    const w = stackOfThree();
    undock(w, 'ship-1', 1000);
    const s1 = w.ships['ship-1']!;
    expect(s1.status).toBe('coasting');
    expect(s1.plan.map((n) => n.id)).toEqual(['node-1']);
    const s2 = w.ships['ship-2']!;
    expect(s2.status).toBe('coasting');
    expect(s2.dockedTo).toBeNull();
    expect(s2.dockOrder).toBe(0);
    expect(s2.plan).toEqual([]);
    expect(w.ships['ship-3']!.dockedTo).toBe('ship-2');
    expect(stackMembers(w, 'ship-3').map((s) => s.id)).toEqual(['ship-2', 'ship-3']);
    expect(s2.orbit).toEqual(s1.orbit);
    expect(stackStats(w, 'ship-2').members).toBe(1);
    // The root that left targets the new root (S10-30).
    expect(s1.target).toEqual(shipRef('ship-2'));
    expect(rendezvousAt(w, shipRef('ship-1'), shipRef('ship-2'), 1000)).not.toBeNull();
  });
});

describe('anchoring (S9-14, test 13)', () => {
  /** A ship 1 km above the rock's surface, at rest relative to it. */
  function nearRock(w: World): ShipId {
    const r = bodyLocalState(w.system, 'rock', 0);
    return addTestShip(w, {
      parentId: 'planet',
      t: 0,
      r: vec3(r.r.x + ROCK_RADIUS + 0.3, r.r.y, r.r.z),
      v: { ...r.v },
    });
  }

  it('anchors to the body, on its rails, with no plan', () => {
    const w = rockWorld();
    const id = nearRock(w);
    w.ships[id]!.plan = [node('node-1', 5000, 0.01)];
    refreshShip(w, id);
    dock(w, id, rockRef, 100);
    const s = w.ships[id]!;
    expect(s.status).toBe('anchored');
    expect(s.anchoredTo).toBe('rock');
    expect(s.plan).toEqual([]);
    expect(w.derived.trajectories[id]!.segments).toEqual([]);
    for (const t of [100, 5000, 1e6]) {
      const body = bodyLocalState(w.system, 'rock', t);
      const p = shipPointAt(w, id, t)!;
      expect(p.parentId).toBe('planet');
      for (const k of ['x', 'y', 'z'] as const) {
        expect(Math.abs(p.state.r[k] - body.r[k])).toBeLessThan(1e-9);
      }
    }
  });

  it('undocking from the body coasts the stack on its state, in rendezvous with it', () => {
    const w = rockWorld();
    const id = nearRock(w);
    const m = nearRock(w);
    dock(w, id, shipRef(m), 0);
    dock(w, id, rockRef, 100);
    w.clock.t = 2000;
    undock(w, id, 2000);
    const s = w.ships[id]!;
    expect(s.status).toBe('coasting');
    expect(s.anchoredTo).toBeNull();
    expect(w.ships[m]!.dockedTo).toBe(id);
    const body = bodyLocalState(w.system, 'rock', 2000);
    expect(s.orbit.r).toEqual(body.r);
    expect(s.orbit.v).toEqual(body.v);
    expect(rendezvousAt(w, shipRef(id), rockRef, 2000)).not.toBeNull();
    expect(s.target).toEqual(rockRef);
    expect(rendezvousTarget(w, id, 2000)).toEqual(rockRef);
  });

  it('a member undocking from an anchored stack leaves it anchored', () => {
    const w = rockWorld();
    const id = nearRock(w);
    const m = nearRock(w);
    dock(w, id, shipRef(m), 0);
    dock(w, id, rockRef, 0);
    undock(w, m, 0);
    expect(w.ships[id]!.status).toBe('anchored');
    expect(w.ships[m]!.status).toBe('coasting');
    expect(w.ships[m]!.target).toEqual(shipRef(id));
    expect(rendezvousAt(w, shipRef(m), shipRef(id), 0)).not.toBeNull();
    // Only target pairs are searched (S10-30): the rock isn't m's target.
    expect(rendezvousAt(w, shipRef(m), rockRef, 0)).toBeNull();
  });

  it('docking into an anchored stack keeps it anchored, under the new root', () => {
    const w = rockWorld();
    const a = nearRock(w);
    const b = nearRock(w);
    dock(w, a, rockRef, 0);
    w.ships[b]!.plan = [node('node-1', 5000, 0.01)];
    refreshShip(w, b);
    dock(w, b, shipRef(a), 0);
    expect(w.ships[b]!.status).toBe('anchored');
    expect(w.ships[b]!.anchoredTo).toBe('rock');
    expect(w.ships[b]!.plan).toEqual([]);
    expect(w.ships[a]!.status).toBe('docked');
    expect(w.ships[a]!.anchoredTo).toBeNull();
    expect(w.ships[a]!.dockedTo).toBe(b);
    expect(shipPointAt(w, a, 100)).toEqual(shipPointAt(w, b, 100));
  });
});

describe('stacks and other ships (test 14)', () => {
  it('the impact of a docked stack destroys every member', () => {
    const fall = { parentId: 'planet', t: 0, r: vec3(7000, 0, 0), v: vec3(0, 1, 0) };
    const w = alarmWorld([{ orbit: fall }, { orbit: fall }, { orbit: fall }]);
    dock(w, 'ship-1', shipRef('ship-2'), 0);
    dock(w, 'ship-1', shipRef('ship-3'), 0);
    w.clock.dropOn = { node: false, 'soi-change': false, impact: true };
    runUntilDropped(w, 2000);
    for (const id of ['ship-1', 'ship-2', 'ship-3']) {
      expect(w.ships[id]!.status).toBe('destroyed');
    }
  });

  it('a target naming a member resolves to the root, for approaches and arming', () => {
    const w = alarmWorld([
      { orbit: circular(7000) },
      { orbit: circular(7000) },
      { orbit: circular(7002, 0.02) },
    ]);
    dock(w, 'ship-1', shipRef('ship-2'), 0);
    setTarget(w, 'ship-3', { kind: 'ship', id: 'ship-2' });
    const viaMember = w.derived.approaches['ship-3']!;
    setTarget(w, 'ship-3', { kind: 'ship', id: 'ship-1' });
    expect(w.derived.approaches['ship-3']).toEqual(viaMember);
    expect(viaMember.length).toBeGreaterThan(0);
  });
});
