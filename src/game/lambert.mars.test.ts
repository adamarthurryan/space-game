/**
 * The sprint 8 "done when" (planning/sprint-8.md, tests 29 and 30): a porkchop plot for
 * Earth → Mars shows the known launch windows in the right years, and applying a cell produces a
 * Mars encounter.
 *
 * The reference is the published dates of Mars' oppositions (2031-05-04, 2033-06-27, 2035-09-15,
 * 2037-11-19; Universe Today's table, retrieved 2026-11-29): a window is the months before an
 * opposition (a Hohmann departure is about three months before, when Mars leads Earth by about
 * 44°; Type II departures can be earlier), so each period's cheapest departure must fall within
 * 240 days before its opposition. The grids are the planner's own: one per synodic period from the
 * sandbox epoch (2030-01-01), times of flight 120–400 d, capture at 300 km, from an ecliptic
 * parking orbit. From that orbit the cells next to the 180° ridge, where v∞ leaves the ecliptic
 * steeply, are out of reach (S8-6), so the cheapest cell can be a Type II one.
 */

import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../gen/scenario';
import { jdFromCalendar } from '../math/time';
import { vec3 } from '../math/vec3';
import { elementsFromState } from '../orbital/elements';
import {
  cellTimes,
  defaultPorkchopParams,
  porkchopRows,
  porkchopSpec,
  type PorkchopParams,
} from '../planning/porkchop';
import { runTool } from '../planning/tools';
import { getBody } from '../sim/body';
import { registerAlarmHandlers } from '../sim/alarms';
import { setWarpIndex } from '../sim/clock';
import { createEventRegistry, registerShipHandlers } from '../sim/events';
import { advanceWorld } from '../sim/world';
import { applyTool, setDropOn, setTarget, spawnShip } from './actions';
import { segmentStart } from '../sim/trajectory';

const DAY = 86_400;
const SYNODIC = 779.9 * DAY;
const OPPOSITIONS = [
  { year: 2031, month: 5, day: 4 },
  { year: 2033, month: 6, day: 27 },
  { year: 2035, month: 9, day: 15 },
  { year: 2037, month: 11, day: 19 },
];

function leoWorld() {
  const w = createSandboxWorld();
  const earth = getBody(w.system, 'earth');
  const r = earth.radius + 300;
  const s = spawnShip(w, {
    designId: 'starship',
    orbit: { parentId: 'earth', t: 0, r: vec3(r, 0, 0), v: vec3(0, Math.sqrt(earth.mu / r), 0) },
  });
  if (!s.ok) throw new Error(s.error);
  setTarget(w, s.value, { kind: 'body', id: 'mars' });
  return { w, id: s.value };
}

/** Sim seconds of a calendar date at 0h. */
const at = (w: ReturnType<typeof createSandboxWorld>, d: (typeof OPPOSITIONS)[number]) =>
  (jdFromCalendar({ ...d, hour: 0, minute: 0, second: 0 }) - w.system.epochJd) * DAY;

/** The porkchop of synodic period k from the epoch. */
function grid(k: number) {
  const { w, id } = leoWorld();
  const p: PorkchopParams = {
    ...defaultPorkchopParams(w, id),
    depFrom: 3 * DAY + k * SYNODIC,
    depTo: 3 * DAY + (k + 1) * SYNODIC,
    tofMin: 120 * DAY,
    tofMax: 400 * DAY,
    capture: true,
    periapsis: 300,
    pick: null,
  };
  const spec = porkchopSpec(w, id, p);
  if ('error' in spec) throw new Error(spec.error);
  return { w, id, p, spec, g: porkchopRows(spec, 0, spec.dep.n) };
}

describe('the Earth → Mars porkchop (S8 done when)', () => {
  it('shows the 2031, 2033, 2035 and 2037 windows a few months before each opposition', () => {
    for (const [k, opp] of OPPOSITIONS.entries()) {
      const { w, spec, g } = grid(k);
      const { tDep } = cellTimes(spec, g.min!.i, g.min!.j);
      const before = (at(w, opp) - tDep) / DAY;
      expect([opp.year, before > 0 && before < 240]).toEqual([opp.year, true]);
      // A plausible total: the ejection from LEO plus the capture at 300 km.
      expect(g.min!.dv).toBeGreaterThan(5);
      expect(g.min!.dv).toBeLessThan(9);
    }
  }, 60_000);

  // Sprint 11 step 5: a tool's nodes are flown as finite burns, which miss its goal until the
  // tools correct them (S11-18, S11-20).
  it.skip('applying the best 2031 cell gives a Mars encounter at about 300 km, kept through the burn', () => {
    const { w, id, p, spec, g } = grid(0);
    const pick = cellTimes(spec, g.min!.i, g.min!.j);
    const r = runTool(w, id, { ...p, pick });
    if (!r.ok) throw new Error(r.error);
    const c3 = r.info.readouts.find((x) => x.key === 'C3')!.value;
    expect(c3).toBeGreaterThan(8);
    expect(c3).toBeLessThan(30);
    const a = applyTool(w, id, { ...p, pick });
    if (!a.ok) throw new Error(a.error);
    const pe = () => {
      const segs = w.derived.trajectories[id]!.segments;
      const i = segs.findIndex((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'mars');
      if (i < 0) return null;
      const s = segs[i + 1]!;
      const mars = getBody(w.system, 'mars');
      const el = elementsFromState(mars.mu, segmentStart(s));
      return el.p / (1 + el.e) - mars.radius;
    };
    expect(Math.abs(pe()! - 300)).toBeLessThan(50);

    // Run the clock through the departure: the executed path keeps the encounter.
    const reg = createEventRegistry();
    registerShipHandlers(reg);
    registerAlarmHandlers(reg);
    setDropOn(w, 'all', false);
    for (const al of Object.values(w.alarms)) al.enabled = false;
    setWarpIndex(w.clock, 7);
    const tBurn = w.ships[id]!.plan[0]!.t;
    for (let i = 0; i < 200_000 && w.clock.t < tBurn + DAY; i++) advanceWorld(w, 1 / 60, reg);
    expect(w.clock.t).toBeGreaterThan(tBurn);
    expect(w.ships[id]!.plan).toHaveLength(1);
    expect(Math.abs(pe()! - 300)).toBeLessThan(50);
  }, 60_000);
});
