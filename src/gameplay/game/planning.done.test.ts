/**
 * The sprint 7 "done when" (planning/archive/sprint-7.md, test 34): the nodes a tool creates are ordinary
 * nodes. They can be edited, snapped, alarmed and deleted like hand-placed ones, and they execute
 * to the predicted orbit.
 */

import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { APSIS_TOL } from '../planning/finite';
import { vec3 } from '../../foundation/math/vec3';
import { apoapsis, elementsFromState, periapsis } from '../../foundation/orbital/elements';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { getBody } from '../../model/system/body';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { upcomingEvents } from '../../model/sim/upcoming';
import { advanceWorld } from '../../model/sim/world';
import { afterBurnIndex, segmentStart } from '../../model/sim/trajectory';
import {
  applyTool,
  deleteNode,
  editNode,
  setAlarmForEvent,
  setDropOn,
  setTarget,
  snapNode,
  spawnShip,
} from './actions';

const GEO_ALT = 35_786;

function leoWorld() {
  const w = createSandboxWorld();
  const earth = getBody(w.system, 'earth');
  const r = earth.radius + 300;
  const s = spawnShip(w, {
    designId: 'starship',
    orbit: {
      parentId: 'earth',
      t: w.clock.t,
      r: vec3(r, 0, 0),
      v: vec3(0, Math.sqrt(earth.mu / r), 0),
    },
  });
  if (!s.ok) throw new Error(s.error);
  return { w, id: s.value, earth };
}

function fly(w: ReturnType<typeof createSandboxWorld>, until: number) {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  registerAlarmHandlers(reg);
  setDropOn(w, 'all', false);
  for (const a of Object.values(w.alarms)) a.enabled = false;
  setWarpIndex(w.clock, 5);
  for (let i = 0; i < 50_000 && w.clock.t < until; i++) advanceWorld(w, 1 / 60, reg);
}

describe('tool nodes are ordinary nodes (S7-20)', () => {
  it('LEO → GEO with Change Ap and Change Pe: edited, snapped, alarmed, executed as predicted', () => {
    const { w, id, earth } = leoWorld();
    const up = applyTool(w, id, { tool: 'change-ap', altitude: GEO_ALT, when: { after: 900 } });
    if (!up.ok) throw new Error(up.error);
    const circ = applyTool(w, id, { tool: 'change-pe', altitude: GEO_ALT, when: 'next-ap' });
    if (!circ.ok) throw new Error(circ.error);
    const [n1] = up.value;
    const [n2] = circ.value;

    // Edit like a hand-placed node: Δv, then time, then back; snap; alarm.
    const ship = w.ships[id]!;
    const dv1 = ship.plan[0]!.dv.prograde;
    expect(editNode(w, id, n1!, { dv: { prograde: dv1 + 0.01 } }).ok).toBe(true);
    expect(editNode(w, id, n1!, { dv: { prograde: dv1 } }).ok).toBe(true);
    const t2 = ship.plan[1]!.t;
    expect(editNode(w, id, n2!, { t: t2 + 120 }).ok).toBe(true);
    expect(snapNode(w, id, n2!, 'apoapsis').ok).toBe(true);
    expect(Math.abs(ship.plan[1]!.t - t2)).toBeLessThan(1e-3);
    const e = upcomingEvents(w, id).events.find((x) => x.nodeId === n2)!;
    expect(setAlarmForEvent(w, e, 600).ok).toBe(true);

    // The prediction after both nodes, then the flight.
    const traj = w.derived.trajectories[id]!;
    const after = traj.segments[afterBurnIndex(traj.segments, n2!)]!;
    const predicted = elementsFromState(earth.mu, segmentStart(after));
    // Change Pe's goal is the Pe (S11-18): met to its tolerance; the finite burn leaves the Ap a
    // few km off GEO (S11-61).
    expect(Math.abs(periapsis(predicted) - (earth.radius + GEO_ALT))).toBeLessThan(APSIS_TOL);
    expect(Math.abs(apoapsis(predicted) - (earth.radius + GEO_ALT))).toBeLessThan(10);
    expect(predicted.e).toBeLessThan(1e-4);
    fly(w, ship.plan[1]!.t + 600);
    expect(ship.plan).toEqual([]);
    const el = elementsFromState(earth.mu, ship.orbit);
    expect(Math.abs(periapsis(el) - periapsis(predicted))).toBeLessThan(1);
    expect(Math.abs(apoapsis(el) - apoapsis(predicted))).toBeLessThan(1);
  });

  it('Hohmann to the Moon: the applied departure meets the Moon, and can be deleted', () => {
    const { w, id } = leoWorld();
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const r = applyTool(w, id, { tool: 'hohmann', capture: true, periapsis: 300 });
    if (!r.ok) throw new Error(r.error);
    const segs = w.derived.trajectories[id]!.segments;
    expect(segs.some((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'moon')).toBe(true);
    for (const n of r.value) expect(deleteNode(w, id, n).ok).toBe(true);
    expect(w.ships[id]!.plan).toEqual([]);
  });
});
