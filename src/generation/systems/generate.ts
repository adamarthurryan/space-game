/**
 * The system generator's entry point (S13-1): `generateSystem({ seed, epochJd })`, a pure
 * function of its parameters.
 *
 * The stages run in order, each a pure function of the working system and its own random stream
 * (S13-3, S13-4). Built so far: 1 (cloud), 2 (disk), 3 (cores) and 4 (migration). The
 * conversion to a `BodySystem` (with names, orbits and spins) replaces `toBodySystem`.
 */

import type { Rng } from '../../foundation/math/rng';
import { buildBodySystem, type BodyInput, type BodySystem } from '../../model/system/body';
import { cloudStage } from './cloud';
import { coresStage } from './cores';
import { diskStage, SUN_RADIUS_KM } from './disk';
import { migrationStage } from './migration';
import { normaliseSeed, stageRng, type StageName } from './seed';
import {
  STAR_ID,
  type GeneratedSystem,
  type GenParams,
  type SystemSummary,
  type WorkingSystem,
} from './types';

/** The Sun's GM, km³/s². */
export const GM_SUN = 1.327_124_400_18e11;

/** A stage: takes the working system and returns a new one (S13-4). */
export type Stage = (ws: WorkingSystem, rng: Rng) => WorkingSystem;

/** The stages in order, each with the name of its stream. */
export const STAGES: readonly (readonly [StageName, Stage])[] = [
  ['cloud', cloudStage],
  ['disk', diskStage],
  ['cores', coresStage],
  ['migration', migrationStage],
];

/** An empty working system for a (normalised) seed. */
export function emptyWorkingSystem(seed: string): WorkingSystem {
  return { seed, bodies: [], removed: [], migration: 'none', history: {} };
}

/** Runs every stage, each with its own stream. */
export function runStages(seed: string): WorkingSystem {
  let ws = emptyWorkingSystem(seed);
  for (const [name, stage] of STAGES) ws = stage(ws, stageRng(seed, name));
  return ws;
}

export function summaryOf(ws: WorkingSystem): SystemSummary {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('summaryOf: the star and disk are not made yet');
  const count = (kind: string) => ws.bodies.filter((b) => b.kind === kind).length;
  return {
    seed: ws.seed,
    star: { ...star },
    disk: { ...disk, iceLines: { ...disk.iceLines } },
    migration: ws.migration,
    ...(ws.migrationGiant !== undefined ? { migrationGiant: ws.migrationGiant } : {}),
    counts: {
      planets: ws.bodies.length,
      gasGiants: count('gas-giant'),
      iceGiants: count('ice-giant'),
      removed: ws.removed.length,
    },
  };
}

/**
 * The star alone, for now. Step 4 of sprint 13 replaces this with the full conversion
 * (`convert.ts`), which adds the planets and the star's invented name (`names.ts`).
 */
function toBodySystem(ws: WorkingSystem, epochJd: number): BodySystem {
  const { star } = ws;
  if (!star) throw new Error('toBodySystem: the star is not made yet');
  const root: BodyInput = {
    id: STAR_ID,
    name: `Star ${ws.seed}`,
    class: 'star',
    parentId: null,
    mu: star.mass * GM_SUN,
    radius: star.radius * SUN_RADIUS_KM,
    atmosphereHeight: 0,
    star: { type: star.type, luminosity: star.luminosity, temperature: star.temperature },
  };
  return buildBodySystem(epochJd, [root]);
}

/** S13-1. Throws RangeError for an invalid seed (S13-2) or epoch. */
export function generateSystem(params: GenParams): GeneratedSystem {
  const seed = normaliseSeed(params.seed);
  if (!Number.isFinite(params.epochJd)) {
    throw new RangeError(`generateSystem: epochJd must be finite, got ${params.epochJd}`);
  }
  const ws = runStages(seed);
  return {
    system: toBodySystem(ws, params.epochJd),
    summary: summaryOf(ws),
    history: structuredClone(ws.history),
  };
}
