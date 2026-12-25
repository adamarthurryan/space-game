/**
 * Sprint 13's "done when" 4 (planning/sprint-13.md): in a generated system, the stand-in
 * mothership plans and flies a transfer from its planet to another, around a Sun-like star and
 * in a red dwarf's tight chain. The porkchop's cheapest cell, with capture, flown through, ends
 * bound to the target (the capture burn may run out of propellant and end on an ellipse).
 */

import { describe, expect, it } from 'vitest';
import { elementsFromState } from '../../foundation/orbital/elements';
import { createScenario, generatedParams } from '../../generation/scenarios/scenario';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { advanceWorld, type World } from '../../model/sim/world';
import { getBody } from '../../model/system/body';
import { cellTimes, defaultPorkchopParams, porkchopRows, porkchopSpec } from '../planning/porkchop';
import { applyTool, setDropOn, setTarget } from './actions';

/** Runs the clock until every node of the ship's plan has executed. */
function flyPlan(w: World, id: string) {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  registerAlarmHandlers(reg);
  setDropOn(w, 'all', false);
  for (const a of Object.values(w.alarms)) a.enabled = false;
  setWarpIndex(w.clock, 6);
  const end = (w.ships[id]!.plan.at(-1)?.t ?? w.clock.t) + 600;
  for (let i = 0; i < 400_000 && w.clock.t < end; i++) advanceWorld(w, 1 / 60, reg);
  expect(w.ships[id]!.plan).toEqual([]);
}

/**
 * Seed 5: a G star with gas giants, the stand-in on its innermost planet. Seed 42: a 0.33 M☉ red
 * dwarf with eleven planets inside 14 AU, the stand-in on one at 0.09 AU, the next at 0.14 AU.
 */
const CASES = [
  { seed: '5', star: 'G' },
  { seed: '42', star: 'M' },
];

describe('a transfer in a generated system (S13 done when 4)', () => {
  for (const { seed, star } of CASES) {
    it(`seed ${seed} (${star}): the stand-in flies to the next planet out and is captured`, () => {
      const w = createScenario(generatedParams(seed));
      expect(getBody(w.system, w.system.rootId).star?.type).toBe(star);
      const id = Object.keys(w.ships)[0]!;
      const home = w.ships[id]!.orbit.parentId;
      const planets = getBody(w.system, w.system.rootId).childIds;
      const target = planets[planets.indexOf(home) + 1]!;
      setTarget(w, id, { kind: 'body', id: target });
      // The porkchop's opening grid, and its cheapest cell, as the planner shows it (S8-16).
      const p = defaultPorkchopParams(w, id);
      const spec = porkchopSpec(w, id, p);
      if ('error' in spec) throw new Error(spec.error);
      const grid = porkchopRows(spec, 0, spec.dep.n);
      expect(grid.min).not.toBeNull();
      const pick = cellTimes(spec, grid.min!.i, grid.min!.j);
      const periapsis = p.periapsis;
      const a = applyTool(w, id, { ...p, pick });
      if (!a.ok) throw new Error(a.error);
      expect(a.value).toHaveLength(2);
      flyPlan(w, id);
      const o = w.ships[id]!.orbit;
      expect(o.parentId).toBe(target);
      const body = getBody(w.system, target);
      const el = elementsFromState(body.mu, o);
      // Bound to it: the stand-in's 7.8 km/s doesn't always cover the whole capture (12.3 km/s for
      // seed 5, 8.5 for seed 42), so the capture burn ends early on an ellipse.
      expect(el.e).toBeLessThan(1);
      const pe = el.p / (1 + el.e) - body.radius;
      expect(Math.abs(pe - periapsis) / periapsis).toBeLessThan(0.25);
    }, 60_000);
  }
});
