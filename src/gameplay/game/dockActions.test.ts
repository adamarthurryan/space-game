import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import {
  addTestShip,
  alarmWorld,
  circular,
  leo,
  rockWorld,
  ROCK_RADIUS,
} from '../../model/sim/alarmTestKit';
import { bodyLocalState } from '../../model/system/body';
import { pairOf, rendezvousAt } from '../../model/sim/proximity';
import { upcomingEvents } from '../../model/sim/upcoming';
import type { World } from '../../model/sim/world';
import {
  addAlarm,
  dockWith,
  setAlarmForEvent,
  setDockArmed,
  setTarget,
  undockShip,
} from './actions';

const ship = (id: string) => ({ kind: 'ship', id }) as const;
const rock = { kind: 'body', id: 'rock' } as const;
const err = (r: { ok: boolean; error?: string }) => (r.ok ? null : r.error);

/** ship-1 and ship-2 on the same path, ship-3 far off; ship-1 targets ship-2 (in rendezvous). */
function threeShips(): World {
  const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: circular(20_000) }]);
  setTarget(w, 'ship-1', ship('ship-2'));
  return w;
}

describe('dockWith (S9-1)', () => {
  it('docks two ships in rendezvous, now', () => {
    const w = threeShips();
    w.clock.t = 500;
    expect(dockWith(w, 'ship-1', ship('ship-2')).ok).toBe(true);
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    expect(w.ships['ship-1']!.orbit.t).toBe(500);
  });

  it('refuses what is not the target, out of rendezvous, a destroyed ship, a member, and its own stack', () => {
    const w = threeShips();
    // Only the target (S10-30), even on the same path.
    expect(err(dockWith(w, 'ship-2', ship('ship-1')))).toBe("S1 is not S2's target");
    setTarget(w, 'ship-1', ship('ship-3'));
    expect(err(dockWith(w, 'ship-1', ship('ship-3')))).toBe('S1 is not in rendezvous with S3');
    setTarget(w, 'ship-1', ship('ship-2'));
    expect(err(dockWith(w, 'ship-1', ship('ship-1')))).toBe("S1 is in S1's stack");
    expect(err(dockWith(w, 'ship-9', ship('ship-1')))).toBe('Unknown ship: ship-9');
    expect(err(dockWith(w, 'ship-1', { kind: 'body', id: 'moon' }))).toBe(
      'Moon is not a minor body',
    );
    dockWith(w, 'ship-1', ship('ship-2'));
    expect(err(dockWith(w, 'ship-2', ship('ship-1')))).toBe('S2 is docked to S1: undock first');
    expect(err(dockWith(w, 'ship-1', ship('ship-2')))).toBe("S2 is in S1's stack");
    w.ships['ship-3']!.status = 'destroyed';
    expect(err(dockWith(w, 'ship-3', ship('ship-1')))).toBe('S3 is destroyed');
  });

  it('anchors to a minor body in rendezvous', () => {
    const w = rockWorld();
    const r = bodyLocalState(w.system, 'rock', 0);
    const id = addTestShip(w, {
      parentId: 'planet',
      t: 0,
      r: vec3(r.r.x + ROCK_RADIUS + 0.2, r.r.y, r.r.z),
      v: { ...r.v },
    });
    setTarget(w, id, rock);
    expect(dockWith(w, id, rock).ok).toBe(true);
    expect(w.ships[id]!.status).toBe('anchored');
    expect(err(dockWith(w, id, rock))).toBe('S1 is anchored to Rock: undock first');
    // Docking cleared the target, and an anchored root and its body never pair: the pair from
    // before is gone, as after a rebuild (sprint 10, step 3).
    expect(w.ships[id]!.target).toBeNull();
    expect(pairOf(w, ship(id), rock)).toBeNull();
    expect(w.derived.proximity.pairs).toEqual({});
  });
});

describe('setDockArmed (S9-6)', () => {
  it('needs a ship or minor-body target', () => {
    const w = threeShips();
    setTarget(w, 'ship-1', null);
    expect(err(setDockArmed(w, 'ship-1', true))).toBe('S1 has no target');
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(err(setDockArmed(w, 'ship-1', true))).toBe(
      "Moon is not a ship or a minor body: it can't be docked with",
    );
    setTarget(w, 'ship-1', ship('ship-3'));
    expect(setDockArmed(w, 'ship-1', true).ok).toBe(true);
    expect(w.ships['ship-1']!.dockArmed).toBe(true);
    expect(setDockArmed(w, 'ship-1', false).ok).toBe(true);
    expect(w.ships['ship-1']!.dockArmed).toBe(false);
  });

  it('is cleared when the target changes or is cleared, not when it is set again', () => {
    const w = threeShips();
    setTarget(w, 'ship-1', ship('ship-3'));
    setDockArmed(w, 'ship-1', true);
    setTarget(w, 'ship-1', ship('ship-3'));
    expect(w.ships['ship-1']!.dockArmed).toBe(true);
    setTarget(w, 'ship-1', ship('ship-2'));
    expect(w.ships['ship-1']!.dockArmed).toBe(false);
    setDockArmed(w, 'ship-1', true);
    setTarget(w, 'ship-1', null);
    expect(w.ships['ship-1']!.dockArmed).toBe(false);
  });

  it('docks at once when armed during a rendezvous', () => {
    const w = threeShips();
    setTarget(w, 'ship-1', ship('ship-2'));
    setDockArmed(w, 'ship-1', true);
    const e = w.derived.events.heap.find((x) => x.value.type === 'dock');
    expect(e?.key).toBe(w.clock.t);
  });

  it('refuses a docked member', () => {
    const w = threeShips();
    dockWith(w, 'ship-1', ship('ship-2'));
    setTarget(w, 'ship-2', ship('ship-3'));
    expect(err(setDockArmed(w, 'ship-2', true))).toBe('S2 is docked to S1: undock first');
  });
});

describe('undockShip (S9-13)', () => {
  it('undocks a member, which stays in rendezvous', () => {
    const w = threeShips();
    dockWith(w, 'ship-1', ship('ship-2'));
    w.clock.t = 1000;
    expect(undockShip(w, 'ship-2').ok).toBe(true);
    expect(w.ships['ship-2']!.status).toBe('coasting');
    // Its target is the root it left (S10-30).
    expect(w.ships['ship-2']!.target).toEqual(ship('ship-1'));
    expect(rendezvousAt(w, ship('ship-1'), ship('ship-2'), 1000)).not.toBeNull();
    // Dock is offered again.
    expect(dockWith(w, 'ship-2', ship('ship-1')).ok).toBe(true);
    expect(w.ships['ship-1']!.dockedTo).toBe('ship-2');
  });

  it('refuses a lone ship and a destroyed one', () => {
    const w = threeShips();
    expect(err(undockShip(w, 'ship-1'))).toBe('S1 is not docked');
    w.ships['ship-3']!.status = 'destroyed';
    expect(err(undockShip(w, 'ship-3'))).toBe('S3 is destroyed');
    expect(err(undockShip(w, 'ship-9'))).toBe('Unknown ship: ship-9');
  });
});

describe('alarms on the new event types (S9-8)', () => {
  it('sets an alarm on an upcoming rendezvous, naming the other object', () => {
    const w = alarmWorld([{ orbit: circular(7000) }, { orbit: circular(7000.2, 0.003) }]);
    setTarget(w, 'ship-1', ship('ship-2'));
    const e = upcomingEvents(w, 'ship-1').events.find((x) => x.kind === 'rendezvous')!;
    expect(e).toBeDefined();
    const r = setAlarmForEvent(w, e, 60);
    expect(r.ok).toBe(true);
    const alarm = w.alarms[r.ok ? r.value : '']!;
    expect(alarm.trigger).toEqual({
      kind: 'event-type',
      type: 'rendezvous',
      once: true,
      withRef: { kind: 'ship', id: 'ship-2' },
    });
  });

  it('checks the new triggers', () => {
    const w = threeShips();
    const base = { scope: { kind: 'global' } as const, leadTime: 0 };
    for (const type of ['approach', 'rendezvous', 'dock'] as const) {
      expect(addAlarm(w, { ...base, trigger: { kind: 'event-type', type } }).ok).toBe(true);
    }
    expect(
      err(
        addAlarm(w, {
          ...base,
          trigger: { kind: 'event-type', type: 'rendezvous', targetId: 'moon' },
        }),
      ),
    ).toBe('A rendezvous alarm has no body');
    expect(
      err(addAlarm(w, { ...base, trigger: { kind: 'event-type', type: 'dock', withRef: rock } })),
    ).toBe('Only a rendezvous alarm names an object');
    expect(
      err(
        addAlarm(w, {
          ...base,
          trigger: { kind: 'event-type', type: 'rendezvous', withRef: ship('ship-9') },
        }),
      ),
    ).toBe('Unknown ship or minor body: ship-9');
  });
});
