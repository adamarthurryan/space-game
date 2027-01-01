/**
 * Scenario setup: the milestone 1 sandbox, the real solar system at a fixed epoch (decision S2-1
 * in planning/archive/sprint-2.md), so screenshots and smoke checks are reproducible; and the scenario
 * parameters a save keeps beside the world (S10-6 in planning/archive/sprint-10.md).
 */

import { registry } from '../../foundation/content/registry';
import { addAlarm } from '../../model/sim/alarms';
import { GENERATOR_VERSION } from '../systems/types';
import { createShip } from '../../model/sim/ship';
import { addShip, createWorld, type World } from '../../model/sim/world';
import type { SystemRecord } from '../../model/system/record';
import { createGeneratedWorld } from './generatedScenario';
import { generateRealSystem } from './realSystem';
import { sandboxShips } from './sandboxShips';
import { createStressWorld, STRESS_SHIPS } from './stressScenario';

/** 2030-01-01 00:00 TDB (S2-1). */
export const SANDBOX_EPOCH_JD = 2_462_502.5;

/** The default impact alarm's lead time, s (S6-23 in planning/archive/sprint-6.md). */
export const DEFAULT_IMPACT_LEAD = 3600;

/**
 * What a scenario was made from (S10-6): kept by `useWorld` beside the world and written into a
 * save, because the sim doesn't need it. Plain data.
 */
export type ScenarioParams =
  | { kind: 'sandbox'; epochJd: number }
  | { kind: 'stress'; ships: number; seed: number }
  /**
   * A generated system (S13-26 in planning/sprint-13.md); `seed` is its text seed (S13-2), and
   * `generator` the `GENERATOR_VERSION` that made it (S15-5 in planning/sprint-15.md), so what is
   * made again from the seed is used only while it still matches.
   */
  | { kind: 'generated'; seed: string; epochJd: number; generator: number };

/** The sandbox's parameters. */
export const SANDBOX_PARAMS: ScenarioParams = Object.freeze({
  kind: 'sandbox',
  epochJd: SANDBOX_EPOCH_JD,
});

/** The stress scene's parameters (S10-17): 100 ships, seed 1. */
export const STRESS_PARAMS: ScenarioParams = Object.freeze({
  kind: 'stress',
  ships: STRESS_SHIPS,
  seed: 1,
});

/** A generated system's parameters at the sandbox's epoch (S13-26), by today's generator (S15-5). */
export function generatedParams(seed: string): ScenarioParams {
  return { kind: 'generated', seed, epochJd: SANDBOX_EPOCH_JD, generator: GENERATOR_VERSION };
}

/**
 * A scenario's numeric seed: 0 for the sandbox, which has no randomness (S10-6), and for a
 * generated system, whose seed is text and kept in its params (S13-2).
 */
export function scenarioSeed(params: ScenarioParams): number {
  return params.kind === 'stress' ? params.seed : 0;
}

/** The world a scenario starts from. Deterministic. */
export const createScenario = (params: ScenarioParams): World => startScenario(params).world;

/**
 * The world a scenario starts from, with its system's record (S16e-7 in planning/sprint-16e.md), for a
 * new game to keep; null for a system that wasn't generated. Deterministic.
 */
export function startScenario(params: ScenarioParams): {
  world: World;
  record: SystemRecord | null;
} {
  switch (params.kind) {
    case 'sandbox':
      return { world: createSandboxWorld(params.epochJd), record: null };
    case 'stress':
      return { world: createStressWorld(params.seed, { ships: params.ships }), record: null };
    case 'generated':
      return createGeneratedWorld(params.seed, params.epochJd, DEFAULT_IMPACT_LEAD);
    default: {
      const never: never = params;
      return never;
    }
  }
}

/**
 * The real solar system at `epochJd` (default SANDBOX_EPOCH_JD), with the clock at 0, the three
 * sandbox ships (S3-13), and the default impact alarm (S6-23). Deterministic.
 */
export function createSandboxWorld(epochJd = SANDBOX_EPOCH_JD): World {
  const world = createWorld(generateRealSystem(epochJd), 0);
  for (const s of sandboxShips(world.system)) {
    const design = registry.design(s.designId);
    if (!design) throw new Error(`Unknown design: ${s.designId}`);
    const seq = world.nextShipSeq;
    addShip(world, createShip(`ship-${seq}`, seq, s.name, design, s.orbit));
  }
  addAlarm(world, {
    scope: { kind: 'global' },
    trigger: { kind: 'event-type', type: 'impact' },
    leadTime: DEFAULT_IMPACT_LEAD,
    enabled: true,
    isDefault: true,
  });
  return world;
}
