/**
 * The sprint 6 "done when" on the real system (planning/archive/sprint-6.md): a "next SOI entry into the
 * Moon" alarm, set from the TLI's predicted entry, still fires an hour before the entry after a
 * small correction node is added earlier in the plan.
 */
import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { upcomingEvents } from '../../model/sim/upcoming';
import { advanceWorld } from '../../model/sim/world';
import { addNode, setAlarmForEvent, setDropOn, spawnShip } from './actions';

describe('a once alarm on the Moon SOI entry (done when)', () => {
  it('fires an hour before the entry after an earlier node is added', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    const id = r.ok ? r.value : '';
    addNode(w, id, { t: SMOKE_TLI.dt, dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 } });
    const entry = upcomingEvents(w, id).events.find((e) => e.kind === 'soi-enter')!;
    expect(entry.bodyId).toBe('moon');
    const a = setAlarmForEvent(w, entry, 3600);
    expect(a.ok).toBe(true);

    // A small correction before the TLI moves the entry, but keeps it.
    expect(addNode(w, id, { t: 1200, dv: { prograde: 0.002, normal: 0, radial: 0 } }).ok).toBe(
      true,
    );
    const moved = upcomingEvents(w, id).events.find((e) => e.kind === 'soi-enter')!;
    expect(moved.bodyId).toBe('moon');
    expect(moved.t).not.toBe(entry.t);

    setDropOn(w, 'all', false);
    setWarpIndex(w.clock, 7);
    const reg = createEventRegistry();
    registerShipHandlers(reg);
    registerAlarmHandlers(reg);
    let dropped = null;
    for (let i = 0; i < 1e5 && !dropped; i++) dropped = advanceWorld(w, 1 / 60, reg).dropped;
    expect(dropped).toBe('alarm');
    expect(w.clock.t).toBe(moved.t - 3600);
    expect(w.notifications.at(-1)!.text).toMatch(/: Moon SOI entry in 1 h 00 min$/);
    expect(a.ok && w.alarms[a.value]).toBeUndefined();
  });
});
