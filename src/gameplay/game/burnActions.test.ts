/**
 * The burn rules (sprint 11, S11-13, S11-14; plan test 14): burns that would start in the past or
 * overlap, a ship with no engines, a running burn that can only be stopped, and docking and
 * undocking refused while either side burns.
 */
import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { alarmWorld, leo, runUntilDropped } from '../../model/sim/alarmTestKit';
import { burnSegment } from '../../model/sim/trajectory';
import { refreshShip, type World } from '../../model/sim/world';
import {
  addNode,
  burnRefusal,
  deleteNode,
  dockWith,
  editNode,
  setDockArmed,
  setTarget,
  snapNode,
  stopBurn,
  undockShip,
  WAIT_FOR_BURN,
} from './actions';

const err = (r: { ok: boolean; error?: string }) => (r.ok ? null : r.error);
const prograde = (v: number) => ({ prograde: v, normal: 0, radial: 0 });
const ship = (id: string) => ({ kind: 'ship', id }) as const;

function must<T>(r: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

/** The node's burn window on the ship's trajectory. */
const burnOf = (w: World, shipId: string, nodeId: string) =>
  burnSegment(w.derived.trajectories[shipId]!.segments, nodeId)!;

/** Runs to the next drop to ×1: a burn's start, with Drop to ×1 on node (the default). */
function ignite(w: World, shipId: string): void {
  expect(runUntilDropped(w)).toBe('event');
  expect(w.ships[shipId]!.burn).not.toBeNull();
}

describe('the burn rules (S11-13)', () => {
  it('a ship with no engines can’t add a node', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const s = w.ships['ship-1']!;
    s.modules = s.modules.filter((m) => registry.byId(m.moduleId)?.category !== 'engine');
    refreshShip(w, 'ship-1');
    expect(err(addNode(w, 'ship-1', { t: 2000 }))).toBe('S1 has no engines');
    expect(s.plan).toEqual([]);
    expect(w.nextNodeSeq).toBe(1);
  });

  it('refuses a burn that would start in the past, saying how long before the node it starts', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const e = err(addNode(w, 'ship-1', { t: 10, dv: prograde(0.5) }));
    expect(e).toMatch(/^The burn would start in the past: it starts \d+ s before the node$/);
    expect(w.ships['ship-1']!.plan).toEqual([]);
    // Far enough ahead, the same burn is fine; moving it back is refused the same way.
    const id = must(addNode(w, 'ship-1', { t: 100, dv: prograde(0.5) }));
    expect(burnOf(w, 'ship-1', id).burnStart).toBeGreaterThan(1);
    expect(err(editNode(w, 'ship-1', id, { t: 10 }))).toBe(e);
    expect(w.ships['ship-1']!.plan[0]!.t).toBe(100);
  });

  it('refuses overlapping burns, by the other node’s number; disabled nodes never overlap', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const a = must(addNode(w, 'ship-1', { t: 2000, dv: prograde(0.5) }));
    const { burnStart, burnEnd } = burnOf(w, 'ship-1', a);
    expect(err(addNode(w, 'ship-1', { t: burnEnd + 5, dv: prograde(0.5) }))).toBe(
      "The burn overlaps node 1's",
    );
    expect(err(addNode(w, 'ship-1', { t: burnStart - 5, dv: prograde(0.5) }))).toBe(
      "The burn overlaps node 2's",
    );
    // A zero node has no burn: it can sit inside another's.
    const z = must(addNode(w, 'ship-1', { t: 2000.5 }));
    const b = must(addNode(w, 'ship-1', { t: 2100, dv: prograde(0.5) }));
    // A longer first burn would reach into the second's.
    expect(err(editNode(w, 'ship-1', a, { dv: { prograde: 3 } }))).toBe(
      "The burn overlaps node 3's",
    );
    // Disabled, a node has no burn; enabling it again is checked.
    expect(editNode(w, 'ship-1', b, { enabled: false }).ok).toBe(true);
    expect(editNode(w, 'ship-1', b, { t: 2010 }).ok).toBe(true);
    expect(err(editNode(w, 'ship-1', b, { enabled: true }))).toBe("The burn overlaps node 1's");
    expect(w.ships['ship-1']!.plan.find((n) => n.id === b)!.enabled).toBe(false);
    expect(z).toBeTruthy();
  });

  it('burnRefusal reads the trial plan without changing the ship', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const a = must(addNode(w, 'ship-1', { t: 2000, dv: prograde(0.5) }));
    const plan = structuredClone(w.ships['ship-1']!.plan);
    const node = { id: 'x', t: 2001, enabled: true, dv: prograde(0.1) };
    expect(burnRefusal(w, 'ship-1', [...plan, node])).toBe("The burn overlaps node 2's");
    expect(burnRefusal(w, 'ship-1', [...plan, node], [a])).toBe("The burn overlaps node 2's");
    expect(burnRefusal(w, 'ship-1', plan)).toBeNull();
    expect(w.ships['ship-1']!.plan).toEqual(plan);
  });
});

describe('a running burn (S11-14)', () => {
  it('can’t be edited, snapped or overlapped; Delete stops it', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const a = must(addNode(w, 'ship-1', { t: 2000, dv: prograde(0.5) }));
    const { burnEnd } = burnOf(w, 'ship-1', a);
    expect(err(stopBurn(w, 'ship-1'))).toBe('S1 is not burning');
    ignite(w, 'ship-1');
    expect(err(editNode(w, 'ship-1', a, { dv: { prograde: 0.6 } }))).toBe('The burn is running');
    expect(err(editNode(w, 'ship-1', a, { t: 2100 }))).toBe('The burn is running');
    expect(err(snapNode(w, 'ship-1', a, 'apoapsis'))).toBe('The burn is running');
    expect(err(addNode(w, 'ship-1', { t: burnEnd + 2, dv: prograde(0.5) }))).toBe(
      "The burn overlaps node 1's",
    );
    const t = w.clock.t;
    expect(deleteNode(w, 'ship-1', a).ok).toBe(true);
    const s = w.ships['ship-1']!;
    expect(s.burn).toBeNull();
    expect(s.plan).toEqual([]);
    expect(s.orbit.t).toBe(t);
  });

  it('Stop burn removes the node with its alarms', () => {
    const w = alarmWorld([{ orbit: leo }]);
    must(addNode(w, 'ship-1', { t: 2000, dv: prograde(0.5) }));
    ignite(w, 'ship-1');
    expect(stopBurn(w, 'ship-1').ok).toBe(true);
    expect(w.ships['ship-1']!.plan).toEqual([]);
    expect(w.derived.trajectories['ship-1']!.segments.some((x) => x.kind === 'thrust')).toBe(false);
  });
});

describe('docking while burning (S11-14, test 14)', () => {
  it('refuses docking and arming while either side burns', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    setTarget(w, 'ship-1', ship('ship-2'));
    must(addNode(w, 'ship-2', { t: 2000, dv: prograde(0.01) }));
    ignite(w, 'ship-2');
    expect(err(dockWith(w, 'ship-1', ship('ship-2')))).toBe(WAIT_FOR_BURN);
    expect(err(setDockArmed(w, 'ship-1', true))).toBe(WAIT_FOR_BURN);
    expect(w.ships['ship-1']!.dockArmed).toBe(false);

    const v = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    setTarget(v, 'ship-1', ship('ship-2'));
    must(addNode(v, 'ship-1', { t: 2000, dv: prograde(0.01) }));
    ignite(v, 'ship-1');
    expect(err(dockWith(v, 'ship-1', ship('ship-2')))).toBe(WAIT_FOR_BURN);
  });

  it('refuses undocking while the stack burns', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    setTarget(w, 'ship-1', ship('ship-2'));
    w.clock.t = 500;
    must(dockWith(w, 'ship-1', ship('ship-2')));
    must(addNode(w, 'ship-1', { t: 2000, dv: prograde(0.01) }));
    ignite(w, 'ship-1');
    expect(err(undockShip(w, 'ship-2'))).toBe(WAIT_FOR_BURN);
    expect(err(undockShip(w, 'ship-1'))).toBe(WAIT_FOR_BURN);
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
  });
});
