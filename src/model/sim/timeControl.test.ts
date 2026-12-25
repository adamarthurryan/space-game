/**
 * The sprint 5 "done when" for the clock (S5-1): at ×10⁶ and ×10⁷ the clock stops exactly at a
 * node's burn start instead of passing it, dropping to ×1 there (S10-2 in planning/archive/sprint-10.md,
 * S11-16); the node leaves the plan at the burn's end.
 */
import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { SECONDS_PER_DAY } from '../../foundation/math/units';
import { vec3 } from '../../foundation/math/vec3';
import { DROPPABLE_EVENTS, setWarpIndex, WARP_STEPS } from './clock';
import { createEventRegistry, registerShipHandlers } from './events';
import type { ManeuverNode } from './maneuver';
import { createShip, type OrbitState } from './ship';
import { MU_PLANET, syntheticSystem } from '../system/testSystem';
import { burnSegment } from './trajectory';
import { addShip, advanceWorld, createWorld, type World } from './world';

/** The node's burn: the warp drops at its start (S11-16), and the node leaves the plan at its end. */
const burnOf = (w: World) => burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
const startTime = (w: World) => burnOf(w).burnStart;
const execTime = (w: World) => burnOf(w).burnEnd;

const sys = syntheticSystem();
const R = 7000;
const V = Math.sqrt(MU_PLANET / R);
const leo: OrbitState = { parentId: 'planet', t: 0, r: vec3(R, 0, 0), v: vec3(0, V, 0.3) };
const reg = createEventRegistry();
registerShipHandlers(reg);

describe('the clock stops exactly at a node (S5-1)', () => {
  for (const warp of [1e6, 1e7]) {
    for (const [label, tNode] of [
      ['an hour', 3600.25],
      ['a day', SECONDS_PER_DAY + 0.125],
      ['a month', 30 * SECONDS_PER_DAY + 7.5],
    ] as const) {
      it(`at ×${warp}, a node ${label} away`, () => {
        const w = createWorld(sys, 0);
        const ship = createShip('ship-1', 1, 'S', registry.designs[0]!, leo);
        const node: ManeuverNode = {
          id: 'node-1',
          t: tNode,
          enabled: true,
          dv: { prograde: 0.01, normal: 0, radial: 0 },
        };
        ship.plan = [node];
        addShip(w, ship);
        const tExec = startTime(w);
        expect(tExec).toBeLessThan(tNode);
        setWarpIndex(w.clock, WARP_STEPS.indexOf(warp as (typeof WARP_STEPS)[number]));
        let passed = false;
        let dropped = null;
        for (let i = 0; i < 1e5 && !dropped; i++) {
          dropped = advanceWorld(w, 1 / 60, reg).dropped;
          if (w.clock.t > tExec) passed = true;
        }
        expect(passed).toBe(false);
        expect(dropped).toBe('event');
        expect(w.clock.warpIndex).toBe(0);
        expect(w.clock.t).toBe(tExec);
        expect(w.ships['ship-1']!.burn).toMatchObject({ nodeId: 'node-1', tStart: tExec });
      });
    }
  }

  it('runs through the node, exactly, with Drop to ×1 on cleared', () => {
    const w = createWorld(sys, 0);
    const ship = createShip('ship-1', 1, 'S', registry.designs[0]!, leo);
    ship.plan = [
      {
        id: 'node-1',
        t: 5000.5,
        enabled: true,
        dv: { prograde: 0.01, normal: 0, radial: 0 },
      },
    ];
    addShip(w, ship);
    const tExec = execTime(w);
    for (const e of DROPPABLE_EVENTS) w.clock.dropOn[e] = false;
    setWarpIndex(w.clock, 7);
    let at = NaN;
    for (let i = 0; i < 1000 && Number.isNaN(at); i++) {
      advanceWorld(w, 1 / 60, reg);
      if (w.ships['ship-1']!.plan.length === 0) at = w.ships['ship-1']!.orbit.t;
    }
    expect(at).toBe(tExec);
    expect(w.clock.warpIndex).toBe(7);
  });
});
