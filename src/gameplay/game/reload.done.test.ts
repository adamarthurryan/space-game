/**
 * Sprint 10's saves "done when" (S10-10 in planning/archive/sprint-10.md, test 9): a world saved
 * mid-flight and reloaded through the JSON export is identical to the world it was saved from.
 * The trajectories, the queue (time, rank, tie key and event, in order), the upcoming events, the
 * approach lists and the rendezvous are equal number by number; then both worlds advance 600
 * frames at ×10⁷ with the same registry, fire the same events in the same order at the same
 * times, and stay equal number by number. This is the guard for hidden time dependence.
 *
 * Scenes: the sandbox, the kitchen sink, the stress scene (S10-17) and a generated system, which
 * has no Earth and carries on from the saved system alone (S13-7 in planning/sprint-13.md), its
 * moons, asteroids and comets included.
 */

import { describe, expect, it } from 'vitest';
import {
  createSandboxWorld,
  createScenario,
  generatedParams,
  SANDBOX_PARAMS,
  scenarioSeed,
  STRESS_PARAMS,
  type ScenarioParams,
} from '../../generation/scenarios/scenario';
import { createStressWorld } from '../../generation/scenarios/stressScenario';
import { setWarpIndex } from '../../model/sim/clock';
import { on, type SimEvent, type SimEventType } from '../../model/sim/events';
import { advanceWorld, type World } from '../../model/sim/world';
import { addAlarm, addNode, setTarget, warpToNode } from './actions';
import { decodeSaveJson, encodeSaveJson, fromSave, toSave } from './save';
import {
  KITCHEN_SINK_VIEW,
  kitchenSinkWorld,
  queueView,
  runFrames,
  simRegistry,
  worldsEqual,
  worldView,
} from './saveKit';

const EVENT_TYPES: readonly SimEventType[] = [
  'soi-change',
  'impact',
  'trajectory-horizon',
  'burn-start',
  'burn-end',
  'alarm',
  'dock',
  'proximity-horizon',
];

/** What a handled event was, without its version handles. */
type Fired = [t: number, type: SimEventType, who: string];
const who = (e: SimEvent): string =>
  e.type === 'alarm'
    ? `${e.alarmId}/${e.shipId ?? ''}@${e.occurrence}`
    : e.type === 'proximity-horizon'
      ? ''
      : e.type === 'dock'
        ? `${e.shipId}>${e.pairKey}`
        : e.shipId;

/** The sim's registry, with a last handler per type logging each event into its world's log. */
function loggingRegistry() {
  const reg = simRegistry();
  const logs = new Map<World, Fired[]>();
  for (const type of EVENT_TYPES) {
    on(reg, type, (world, e) => {
      logs.get(world)?.push([world.clock.t, e.type, who(e)]);
    });
  }
  return { reg, logs };
}

/** The sandbox a few minutes in: a plan with a node, an alarm on it, a target, a warp-to. */
function sandboxMidFlight(): World {
  const w = createSandboxWorld();
  runFrames(w, simRegistry(), 120, 2);
  const node = addNode(w, 'ship-1', {
    t: w.clock.t + 2 * 3600,
    dv: { prograde: 0.05, normal: 0.01, radial: 0 },
  });
  if (!node.ok) throw new Error(node.error);
  addAlarm(w, {
    scope: { kind: 'ship', shipId: 'ship-1' },
    trigger: { kind: 'plan-item', itemId: node.value },
    leadTime: 600,
  });
  setTarget(w, 'ship-2', { kind: 'ship', id: 'ship-1' });
  setWarpIndex(w.clock, 0);
  const warp = warpToNode(w, 'ship-1', node.value);
  if (!warp.ok) throw new Error(warp.error);
  return w;
}

/** The stress scene a few minutes in, with a warp-to running to a planned ship's first node. */
function stressMidFlight(): World {
  const w = createStressWorld();
  runFrames(w, simRegistry(), 60, 2);
  const ship = Object.values(w.ships).find((s) => s.plan.length > 0 && s.plan[0]!.t > w.clock.t)!;
  setWarpIndex(w.clock, 0);
  const warp = warpToNode(w, ship.id, ship.plan[0]!.id);
  if (!warp.ok) throw new Error(warp.error);
  return w;
}

const GENERATED_PARAMS = generatedParams('reload-26');

/** A generated system a few minutes in: the stand-in with a node, an alarm on it, a warp-to. */
function generatedMidFlight(): World {
  const w = createScenario(GENERATED_PARAMS);
  runFrames(w, simRegistry(), 60, 2);
  const node = addNode(w, 'ship-1', {
    t: w.clock.t + 1800,
    dv: { prograde: 0.05, normal: 0.01, radial: 0 },
  });
  if (!node.ok) throw new Error(node.error);
  addAlarm(w, {
    scope: { kind: 'ship', shipId: 'ship-1' },
    trigger: { kind: 'plan-item', itemId: node.value },
    leadTime: 600,
  });
  setWarpIndex(w.clock, 0);
  const warp = warpToNode(w, 'ship-1', node.value);
  if (!warp.ok) throw new Error(warp.error);
  return w;
}

const SCENES: [string, () => World, ScenarioParams][] = [
  ['the sandbox', sandboxMidFlight, SANDBOX_PARAMS],
  ['the kitchen sink', () => kitchenSinkWorld(), SANDBOX_PARAMS],
  ['the stress scene', stressMidFlight, STRESS_PARAMS],
  ['a generated system', generatedMidFlight, GENERATED_PARAMS],
];

it('the generated system saved has moons, belt bodies and comets (sprint 14)', () => {
  const bodies = Object.values(generatedMidFlight().system.bodies);
  const classes = bodies.map((b) => b.class);
  for (const cls of ['moon', 'asteroid']) expect(classes).toContain(cls);
  // reload-26's star is a red giant (sprint 16b; reload-42 until generator 12), whose heat may dry
  // its comets out into extinct ones, asteroids that keep their C numbers (S16b-14).
  expect(bodies.some((b) => b.class === 'comet' || / C-\d+$/.test(b.name))).toBe(true);
  expect(bodies.find((b) => b.class === 'star')!.star!.phase).toBe('red-giant');
});

/** Saved, exported as JSON, imported and loaded. */
function reload(w: World, params: ScenarioParams = SANDBOX_PARAMS): World {
  const text = encodeSaveJson(toSave(w, { seed: scenarioSeed(params), params }, KITCHEN_SINK_VIEW));
  const r = fromSave(decodeSaveJson(text));
  if (!r.ok) throw new Error(r.reason);
  expect(r.scenarioParams).toEqual(params);
  return r.world;
}

describe('a reload is identical (test 9)', () => {
  for (const [name, build, params] of SCENES) {
    it(`${name}: the same derived state at once, and the same 600 frames at ×10⁷`, () => {
      const a = build();
      expect(a.clock.warpTo).not.toBeNull();
      const b = reload(a, params);
      expect(b).not.toBe(a);

      // At once: trajectories, the queue, upcoming events, approaches and rendezvous.
      expect(worldsEqual(a, b)).toBeNull();
      const queue = queueView(a);
      // The generated system has one ship: its node and horizon events.
      expect(queue.length).toBeGreaterThan(name === 'a generated system' ? 1 : 3);
      expect(queue.every((e) => e.tieKey !== '')).toBe(true);
      const view = worldView(a);
      expect(Object.keys(view['trajectories'] as object).length).toBeGreaterThan(0);

      // Then the same future.
      const { reg, logs } = loggingRegistry();
      logs.set(a, []);
      logs.set(b, []);
      for (const w of [a, b]) if (!w.clock.warpTo) setWarpIndex(w.clock, 7);
      for (let i = 0; i < 600; i++) {
        for (const w of [a, b]) {
          const r = advanceWorld(w, 1 / 60, reg);
          if (r.dropped) setWarpIndex(w.clock, 7);
        }
        if (i % 50 === 49) expect(worldsEqual(a, b), `frame ${i + 1}`).toBeNull();
      }
      expect(logs.get(b)).toEqual(logs.get(a));
      expect(worldsEqual(a, b)).toBeNull();

      // The run did something: node executions and alarms (and, in the kitchen sink, a docking).
      const fired = new Set(logs.get(a)!.map(([, type]) => type));
      expect(fired.has('burn-start')).toBe(true);
      expect(fired.has('burn-end')).toBe(true);
      expect(fired.has('alarm')).toBe(true);
      if (name === 'the kitchen sink') {
        expect(fired.has('dock')).toBe(true);
        expect(fired.has('proximity-horizon')).toBe(true);
      }
      expect(a.clock.t).toBeGreaterThan(1e7);
    }, 120_000);
  }

  // Plan test 13 (S11-28): Lark is mid-burn after an SOI change in the burn, with a later node.
  it('the kitchen sink: a ship mid-burn flies the rest of its burn, its end and a later burn alike', () => {
    const a = kitchenSinkWorld();
    const lark = Object.values(a.ships).find((s) => s.name === 'Lark')!;
    expect(lark.burn).not.toBeNull();
    expect(lark.burn!.nodeId).toBe(lark.plan[0]!.id);
    expect(lark.plan).toHaveLength(2);
    const b = reload(a);
    expect(worldsEqual(a, b)).toBeNull();
    const { reg, logs } = loggingRegistry();
    logs.set(a, []);
    logs.set(b, []);
    const larkDone = (w: World) => w.ships[lark.id]!.plan.length === 0;
    for (const w of [a, b]) {
      w.clock.warpTo = null;
      setWarpIndex(w.clock, 3);
    }
    for (let i = 0; i < 20_000 && !(larkDone(a) && larkDone(b)); i++) {
      for (const w of [a, b]) {
        if (advanceWorld(w, 1 / 60, reg).dropped) setWarpIndex(w.clock, 3);
      }
      expect(a.clock.t).toBe(b.clock.t);
      if (i % 100 === 99) expect(worldsEqual(a, b), `frame ${i + 1}`).toBeNull();
    }
    expect(worldsEqual(a, b)).toBeNull();
    expect(logs.get(b)).toEqual(logs.get(a));
    const larks = logs
      .get(a)!
      .filter(([, , id]) => id === lark.id)
      .map(([, type]) => type);
    expect(larks).toEqual(['burn-end', 'burn-start', 'burn-end']);
    expect(a.ships[lark.id]!.plan).toEqual([]);
  }, 120_000);

  // Saved again at points along the run: just after drops to ×1 (with events left at that time),
  // after node executions, dockings and horizon searches.
  for (const [name, build, params] of SCENES) {
    it(`${name}: reloaded at points along the run, each copy keeps in step`, () => {
      const { reg } = loggingRegistry();
      const a = build();
      if (!a.clock.warpTo) setWarpIndex(a.clock, 7);
      const copies: World[] = [];
      const step = (w: World) => {
        const r = advanceWorld(w, 1 / 60, reg);
        if (r.dropped) setWarpIndex(w.clock, 7);
        return r;
      };
      // The stress scene runs fewer frames with fewer copies, to keep the suite's time down.
      const light = params.kind === 'stress';
      let drops = 0;
      for (let i = 0; i < (light ? 300 : 600); i++) {
        const r = step(a);
        for (const c of copies) step(c);
        // A copy after the first drops, and every 200 frames.
        if ((r.dropped && drops++ < (light ? 1 : 3)) || i % 200 === 0) {
          const c = reload(a, params);
          expect(worldsEqual(a, c), `reloaded at frame ${i}`).toBeNull();
          copies.push(c);
        }
      }
      copies.forEach((c, i) => expect(worldsEqual(a, c), `copy ${i}`).toBeNull());
    }, 120_000);
  }
});
