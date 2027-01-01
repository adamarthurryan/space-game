/**
 * The save file (S10-6 to S10-8 in planning/archive/sprint-10.md, test 6): `toSave` copies without
 * `derived`, `fromSave` refuses what it can't load and changes nothing, and the JSON encoding
 * keeps every number exactly.
 */

import { describe, expect, it } from 'vitest';
import {
  createSandboxWorld,
  createScenario,
  generatedParams,
  SANDBOX_PARAMS,
} from '../../generation/scenarios/scenario';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import { createWorld } from '../../model/sim/world';
import { getBody, LIFE_STATES, validateBodySystem } from '../../model/system/body';
import { binarySystem, ringedSystem } from '../../model/system/testSystem';
import {
  decodeSaveJson,
  encodeSaveJson,
  fromSave,
  SAVE_VERSION,
  toSave,
  type SaveFile,
} from './save';
import { firstDifference, KITCHEN_SINK_VIEW, kitchenSinkWorld, worldsEqual } from './saveKit';

const scenario = { seed: 0, params: SANDBOX_PARAMS };

/** Every number in a value, with its path. */
function numbers(v: unknown, path = '$', out: [string, number][] = []): [string, number][] {
  if (typeof v === 'number') out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => numbers(x, `${path}[${i}]`, out));
  else if (typeof v === 'object' && v !== null) {
    for (const [k, x] of Object.entries(v)) numbers(x, `${path}.${k}`, out);
  }
  return out;
}

describe('toSave (test 6)', () => {
  it('drops derived and records the version, scenario and view', () => {
    const w = createSandboxWorld();
    const f = toSave(w, scenario, KITCHEN_SINK_VIEW);
    expect(f.version).toBe(SAVE_VERSION);
    expect(f.seed).toBe(0);
    expect(f.scenarioParams).toEqual(SANDBOX_PARAMS);
    expect(f.view).toEqual(KITCHEN_SINK_VIEW);
    expect('derived' in f.world).toBe(false);
    expect(Object.keys(f)).toEqual(['version', 'seed', 'scenarioParams', 'world', 'view']);
  });

  it("doesn't alias the world: changing the copy leaves the world alone", () => {
    const w = kitchenSinkWorld();
    const before = structuredClone({ ...w, derived: null });
    const f = toSave(w, scenario, KITCHEN_SINK_VIEW);
    f.world.clock.t = -1;
    f.world.ships['ship-1']!.orbit.r.x = 42;
    f.world.ships['ship-3']!.plan.length = 0;
    f.world.system.bodies['earth']!.radius = 1;
    for (const a of Object.values(f.world.alarms)) a.leadTime = 7;
    f.world.notifications.length = 0;
    f.view!.camera!.yaw = 9;
    expect(firstDifference({ ...w, derived: null }, before)).toBeNull();
    expect(KITCHEN_SINK_VIEW.camera!.yaw).toBe(0.5);
  });
});

describe('fromSave (test 6)', () => {
  const good = () => toSave(createSandboxWorld(), scenario, null);

  it('loads a save: an equal world with derived rebuilt', () => {
    const w = createSandboxWorld();
    const r = fromSave(toSave(w, scenario, KITCHEN_SINK_VIEW));
    if (!r.ok) throw new Error(r.reason);
    expect(worldsEqual(r.world, w)).toBeNull();
    expect(Object.keys(r.world.derived.trajectories)).toEqual(Object.keys(w.ships));
    expect(r.seed).toBe(0);
    expect(r.scenarioParams).toEqual(SANDBOX_PARAMS);
    expect(r.view).toEqual(KITCHEN_SINK_VIEW);
  });

  it('refuses another version with the message, leaving the file unchanged', () => {
    for (const [version, which] of [
      [SAVE_VERSION + 1, 'a newer'],
      // 8, the one before, has a migration (`migrate.test.ts`).
      [SAVE_VERSION - 2, 'an older'],
    ] as const) {
      const f = { ...good(), version };
      const copy = structuredClone(f);
      expect(fromSave(f)).toEqual({
        ok: false,
        reason: `Saved by ${which} version of the game (save v${version}, game v${SAVE_VERSION}): it can't be loaded`,
      });
      expect(f).toEqual(copy);
    }
  });

  it('refuses missing and unknown keys, and things that are not saves', () => {
    const missing: Partial<SaveFile> = good();
    delete missing.view;
    const noShips = good() as unknown as { world: Record<string, unknown> };
    delete noShips.world['ships'];
    const extra = { ...good(), extra: 1 };
    const cases: [string, unknown, RegExp][] = [
      ['a missing key', missing, /has no view/],
      ['a missing world key', noShips, /the world has no ships/],
      ['an unknown key', extra, /unknown keys extra/],
      ['null', null, /not an object/],
      ['a number', 3, /not an object/],
      ['an array', [good()], /not an object/],
      ['a string', 'save', /not an object/],
      ['no version', { ...good(), version: '1' }, /no version/],
      ['a bad scenario', { ...good(), scenarioParams: { kind: 'other' } }, /bad scenario/],
      [
        'a generated scenario without its generator version (S15-5)',
        { ...good(), scenarioParams: { kind: 'generated', seed: '7', epochJd: 0 } },
        /bad scenario/,
      ],
      ['a world that is not one', { ...good(), world: [] }, /no world/],
    ];
    for (const [what, file, reason] of cases) {
      const copy = structuredClone(file);
      const r = fromSave(file);
      expect(r.ok, what).toBe(false);
      if (!r.ok) expect(r.reason, what).toMatch(reason);
      expect(file, what).toEqual(copy);
    }
  });

  it('refuses a world the sim cannot rebuild, with a reason, not a throw', () => {
    const f = good();
    f.world.ships['ship-1']!.orbit.parentId = 'nowhere';
    const r = fromSave(f);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/^Not a valid save: /);
  });

  it("keeps a generated world's present-day worlds and its generator version (S15-3, S15-5)", () => {
    const params = generatedParams('7');
    const w = createScenario(params);
    const planet = Object.values(w.system.bodies).find((b) => b.class === 'planet')!;
    planet.world = {
      surface: 'icy',
      seed: 1,
      temperature: 120,
      atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
      ice: { polar: false, subsurface: true, global: true },
      ocean: 'under-ice',
      salt: 0.01,
      volcanic: false,
      life: 'none',
      field: null,
      onceMolten: null,
      surfaceAge: 0,
      traits: [],
      ongoing: [],
    };
    planet.atmosphereHeight = 0;
    const file = decodeSaveJson(encodeSaveJson(toSave(w, { seed: 0, params }, null)));
    const r = fromSave(file);
    if (!r.ok) throw new Error(r.reason);
    expect(r.world.system.bodies[planet.id]!.world).toEqual(planet.world);
    expect(r.scenarioParams).toEqual(params);
    expect(r.scenarioParams).toMatchObject({ generator: GENERATOR_VERSION });
    // Every stage of life (step 14c of sprint 16c added the last).
    for (const life of LIFE_STATES) {
      planet.world.life = life;
      const again = fromSave(decodeSaveJson(encodeSaveJson(toSave(w, { seed: 0, params }, null))));
      if (!again.ok) throw new Error(again.reason);
      expect(again.world.system.bodies[planet.id]!.world!.life).toBe(life);
    }
  });

  it("keeps bodies' deposits through the JSON round trip, every number exactly (S16-9)", () => {
    const params = generatedParams('7');
    const w = createScenario(params);
    const planet = Object.values(w.system.bodies).find((b) => b.class === 'planet')!;
    planet.deposits = [
      {
        material: 'sulfide-ore',
        grade: 'rich',
        concentration: 0.0312345678901234,
        tonnes: 1.234567890123e11,
        rarity: 0.5,
        setting: 'crust',
        rule: 'plate-sulfides',
      },
      {
        material: 'salts',
        grade: 'bulk',
        concentration: 0.3,
        tonnes: 7e9,
        rarity: 0.5,
        setting: 'basin',
        rule: 'dry-basin-salts',
      },
    ];
    const file = decodeSaveJson(encodeSaveJson(toSave(w, { seed: 0, params }, null)));
    const r = fromSave(file);
    if (!r.ok) throw new Error(r.reason);
    expect(r.world.system.bodies[planet.id]!.deposits).toEqual(planet.deposits);
    expect(worldsEqual(r.world, w)).toBeNull();
  });

  it('a saved binary system with rings and belts loads identically (S16b-3)', () => {
    const system = binarySystem();
    getBody(system, 'planet').rings = {
      inner: 9000,
      outer: 20_000.123456789,
      kind: 'faint',
      composition: 'rock',
      mass: 3.3e12,
      opticalDepth: 2.5e-5,
    };
    getBody(system, 'star').star!.phase = 'red-giant';
    system.belts = ringedSystem().belts!;
    const { parentId, inner, outer, mass, counts, largestRadius, composition } = system.belts[0]!;
    const group = { parentId, inner, outer, mass, counts, largestRadius, composition };
    system.background = [{ ...group, id: 'drifters', kind: 'drifters' }];
    expect(validateBodySystem(system)).toEqual([]);
    const w = createWorld(system, 0);
    const file = decodeSaveJson(encodeSaveJson(toSave(w, scenario, null)));
    const r = fromSave(file);
    if (!r.ok) throw new Error(r.reason);
    expect(r.world.system).toEqual(system);
    expect(r.world.system.bodies['companion']!.soiRadius).toBe(
      system.bodies['companion']!.soiRadius,
    );
    expect(worldsEqual(r.world, w)).toBeNull();
  });

  it('loads a save made by another generator version: the save holds its whole system (S15-5)', () => {
    const params = { ...generatedParams('7'), generator: GENERATOR_VERSION + 1 };
    const w = createScenario(params);
    const r = fromSave(toSave(w, { seed: 0, params }, null));
    if (!r.ok) throw new Error(r.reason);
    expect(worldsEqual(r.world, w)).toBeNull();
    expect(r.scenarioParams).toEqual(params);
  });

  it('copies: the loaded world shares nothing with the file', () => {
    const f = good();
    const r = fromSave(f);
    if (!r.ok) throw new Error(r.reason);
    r.world.ships['ship-1']!.orbit.r.x = 1;
    expect(f.world.ships['ship-1']!.orbit.r.x).not.toBe(1);
  });
});

describe('encoding (test 6)', () => {
  const special = [-0, Infinity, -Infinity, NaN, 0, 1.5, -2e-300, Number.MAX_VALUE];

  /** The kitchen sink's save with the special numbers planted in it. */
  function planted(): SaveFile {
    const f = toSave(kitchenSinkWorld(), scenario, KITCHEN_SINK_VIEW);
    f.world.ships['ship-1']!.orbit.r.z = -0;
    f.world.ships['ship-2']!.orbit.v.z = -0;
    (f.world.notifications[0] as unknown as { extra: number[] }).extra = special;
    return f;
  }

  const expectSameNumbers = (a: unknown, b: unknown) => {
    const na = numbers(a);
    const nb = numbers(b);
    expect(nb.map(([p]) => p)).toEqual(na.map(([p]) => p));
    const bad = na.filter(([, x], i) => !Object.is(x, nb[i]![1]));
    expect(bad).toEqual([]);
  };

  it('JSON encode and decode keep −0, ±Infinity and NaN (Object.is on every number)', () => {
    const f = planted();
    const text = encodeSaveJson(f);
    expect(text).toContain('{"$n":"-0"}');
    expect(text).toContain('{"$n":"Infinity"}');
    expect(text).toContain('{"$n":"-Infinity"}');
    expect(text).toContain('{"$n":"NaN"}');
    const back = decodeSaveJson(text);
    expectSameNumbers(f, back);
    expect(firstDifference(f, back)).toBeNull();
  });

  it('a structured-clone round trip gives the same', () => {
    const f = planted();
    const back = structuredClone(f);
    expectSameNumbers(f, back);
    expect(firstDifference(decodeSaveJson(encodeSaveJson(back)), f)).toBeNull();
  });

  it('refuses to encode an object with a $n key, and decoding bad JSON throws', () => {
    const f = good();
    (f.view as unknown) = { $n: '-0' };
    expect(() => encodeSaveJson(f)).toThrow(/\$n/);
    expect(() => decodeSaveJson('{')).toThrow();
  });

  function good(): SaveFile {
    return toSave(createSandboxWorld(), scenario, null);
  }
});
