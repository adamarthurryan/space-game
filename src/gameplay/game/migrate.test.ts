/** Saves of version 8 brought to 9 (S16e-8 in planning/sprint-16e.md): the three new facts, and what is refused. */

import { describe, expect, it } from 'vitest';
import {
  createSandboxWorld,
  createScenario,
  generatedParams,
  SANDBOX_PARAMS,
} from '../../generation/scenarios/scenario';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import type { World } from '../../model/sim/world';
import { canLoad, fromSave, toSave, type SaveFile } from './save';
import { worldsEqual } from './saveKit';

/** A save as version 8 wrote it: without the facts, by generator 14. */
function asVersion8(world: World, seed: string): SaveFile {
  const file = toSave(world, { seed: 0, params: generatedParams(seed) }, null);
  for (const { world: w } of Object.values(file.world.system.bodies)) {
    if (!w) continue;
    const old: Partial<typeof w> = w;
    delete old.field;
    delete old.salt;
    delete old.onceMolten;
  }
  return {
    ...file,
    version: 8,
    scenarioParams: { ...file.scenarioParams, generator: 14 } as SaveFile['scenarioParams'],
  };
}

describe('migrating version 8 (sprint 16e)', () => {
  it('gives each world the facts its seed has, and leaves all else and the file alone', () => {
    for (const seed of ['7', 'seed-4', 'seed-30']) {
      const world = createScenario(generatedParams(seed));
      world.clock.t = 12_345;
      const file = asVersion8(world, seed);
      const copy = structuredClone(file);
      const r = fromSave(file);
      if (!r.ok) throw new Error(r.reason);
      expect(worldsEqual(r.world, world), seed).toBeNull();
      expect(r.scenarioParams).toEqual(generatedParams(seed));
      expect(r.scenarioParams).toMatchObject({ generator: GENERATOR_VERSION });
      expect(file).toEqual(copy);
    }
  });

  it('allows for another browser’s rounding, and refuses a system its seed no longer makes', () => {
    const world = createScenario(generatedParams('7'));
    const file = asVersion8(world, '7');
    const planet = Object.values(file.world.system.bodies).find((b) => b.world)!;
    planet.world!.temperature *= 1 + 1e-12;
    expect(fromSave(file).ok).toBe(true);
    planet.world!.temperature *= 1.001;
    const refused = { ok: false, reason: expect.stringMatching(/^Saved by an older version/) };
    expect(fromSave(file)).toEqual(refused);
    // An older generator's, whatever it holds.
    const older = asVersion8(world, '7');
    (older.scenarioParams as { generator: number }).generator = 13;
    expect(fromSave(older)).toEqual(refused);
  });

  it('takes the sandbox, which has no such worlds, as it is', () => {
    const world = createSandboxWorld();
    const file = { ...toSave(world, { seed: 0, params: SANDBOX_PARAMS }, null), version: 8 };
    const r = fromSave(file);
    if (!r.ok) throw new Error(r.reason);
    expect(worldsEqual(r.world, world)).toBeNull();
  });

  it('refuses what is no save with a reason, and versions without a migration', () => {
    expect(fromSave({ version: 8 })).toMatchObject({ ok: false });
    expect([7, 8, 9, 10].map(canLoad)).toEqual([false, true, true, false]);
  });
});
