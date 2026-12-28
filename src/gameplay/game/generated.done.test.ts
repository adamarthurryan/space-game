/**
 * Sprint 13's "done when" 4 (planning/sprint-13.md): in a generated system, the stand-in
 * mothership plans and flies a transfer from its planet to another, around a Sun-like star, in
 * a red dwarf's tight chain, and from a gas giant's wide orbit. The porkchop's cheapest cell, with
 * capture, flown through, ends in a low, nearly circular orbit of the target, with propellant left
 * (S13-33: seed 5 spent about 13 of the stand-in's 20.5 km/s, seed 42 about 9; S13-34: seed
 * 1577 about 4, seed 85 about 13).
 */

import { describe, expect, it } from 'vitest';
import { elementsFromState } from '../../foundation/orbital/elements';
import { createScenario, generatedParams } from '../../generation/scenarios/scenario';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { advanceWorld, type World } from '../../model/sim/world';
import { shipStats } from '../../model/sim/ship';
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
 * Seed 11: a G star with a gas giant, the stand-in on its innermost planet (seed 5 until step 9b's
 * disks, S16c-48, whose cheapest cell became a one-burn plan). Seed 42: a 0.33 M☉ red
 * dwarf with eleven planets inside 14 AU, the stand-in on one at 0.09 AU, the next at 0.14 AU.
 * Seed 1033: a 0.48 M☉ red dwarf, the stand-in at a tenth of the SOI of a gas giant at 3.9 AU
 * (S13-34), flying in to a gas giant at 1.1 AU (seed 1577 until generator 12, whose stand-in now
 * starts on its innermost planet; seed 3528 until step 9b's disks, S16c-48). Seed 85: a G star with only giants, the stand-in
 * in the gap among the moons of the one at 4.4 AU, flying in to the one at 1.3 AU (the next out,
 * at 16 AU, arrives past the 10-year prediction). Under generator version 7 seed 85's cheapest cell
 * planned an encounter periapsis of 376 000 km, not the 1 100 km asked, without a warning: the
 * Lambert tool's correction ran out of passes from a first guess AU off, and kept the encounter
 * it had reached (fixed in lambertTransfer.ts; its test has a copy of this system).
 */
const CASES = [
  { seed: '11', star: 'G', step: 1 },
  { seed: '42', star: 'M', step: 1 },
  { seed: '1033', star: 'M', step: -1, wide: true },
  { seed: '85', star: 'G', step: -1, wide: true },
];

describe('a transfer in a generated system (S13 done when 4)', () => {
  for (const { seed, star, step, wide } of CASES) {
    const which = step > 0 ? 'next planet out' : 'next planet in';
    it(`seed ${seed} (${star}): the stand-in flies to the ${which} and is captured`, () => {
      const w = createScenario(generatedParams(seed));
      expect(getBody(w.system, w.system.rootId).star?.type).toBe(star);
      const id = Object.keys(w.ships)[0]!;
      const home = w.ships[id]!.orbit.parentId;
      if (wide) {
        const o = w.ships[id]!.orbit;
        const soi = getBody(w.system, home).soiRadius!;
        // S13-34: near a tenth of the SOI, in the gap among its moons nearest it (decision 641).
        const share = Math.hypot(o.r.x, o.r.y, o.r.z) / soi;
        expect(share).toBeGreaterThan(0.07);
        expect(share).toBeLessThan(0.15);
      }
      // The star's children outward, without the asteroids and comets (sprint 14).
      const planets = getBody(w.system, w.system.rootId).childIds.filter(
        (c) => getBody(w.system, c).class === 'planet',
      );
      const target = planets[planets.indexOf(home) + step]!;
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
      // A full capture (S13-33): a nearly circular orbit at the planned height, well inside the
      // sphere of influence, with propellant to spare.
      const pe = el.p / (1 + el.e) - body.radius;
      const ap = el.p / (1 - el.e);
      const left = shipStats(w.ships[id]!).dv;
      expect(el.e).toBeLessThan(0.05);
      expect(Math.abs(pe - periapsis) / periapsis).toBeLessThan(0.25);
      expect(ap).toBeLessThan(0.5 * body.soiRadius!);
      expect(left).toBeGreaterThan(1); // km/s
    }, 60_000);
  }
});
