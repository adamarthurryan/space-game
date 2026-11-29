import { describe, expect, it } from 'vitest';
import { registry } from '../content/registry';
import { G0 } from '../math/units';
import { addTestShip, alarmWorld, escape, leo, node, reg, runUntilPaused } from './alarmTestKit';
import { bodyLocalState } from './body';
import { burnPropellant, planBudget } from './maneuver';
import { shipStats, type ShipId } from './ship';
import {
  isAlive,
  isFlying,
  notFlyingReason,
  stackExtraMass,
  stackMembers,
  stackRoot,
  stackStats,
} from './stack';
import { targetPoint, targetRefusal } from './target';
import { advanceWorld, refreshShip, shipBodyAt, shipPointAt, type World } from './world';
import { vec3 } from '../math/vec3';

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
    burnPropellant(expected, w.derived.trajectories['ship-1']!.segments[0]!.dvApplied!, extra);
    w.clock.warpIndex = 4;
    for (let i = 0; i < 1000 && w.ships['ship-1']!.plan.length > 0; i++) {
      advanceWorld(w, 1 / 60, reg);
    }
    expect(w.ships['ship-1']!.plan).toEqual([]);
    expect(w.ships['ship-1']!.propellant).toEqual(expected.propellant);
  });

  it('the impact of the root destroys its members', () => {
    const fall = { parentId: 'planet', t: 0, r: vec3(7000, 0, 0), v: vec3(0, 1, 0) };
    const w = alarmWorld([{ orbit: fall }, { orbit: leo }, { orbit: escape }]);
    joinStack(w, 'ship-1', 'ship-2', 1);
    w.ships['ship-3']!.target = { kind: 'ship', id: 'ship-2' };
    w.clock.pauseOn = { node: false, 'soi-change': false, impact: true };
    runUntilPaused(w, 2000);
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
