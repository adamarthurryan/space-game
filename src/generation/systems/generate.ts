/**
 * The system generator's entry point (S13-1): `generateSystem({ seed, epochJd })`, a pure
 * function of its parameters.
 *
 * The stages run in order, each a pure function of the working system and its own random stream
 * (S13-3, S13-4): 1 (cloud), 2 (disk), 3 (cores), 4 (migration), 5 (bombardment, sprint 14) and
 * 6 (evolution, sprint 15).
 * Then `convertSystem` makes the `BodySystem`, with names, orbits and spins (`convert.ts`).
 */

import type { Rng } from '../../foundation/math/rng';
import { bombardmentStage } from './bombardment';
import { cloudStage } from './cloud';
import { convertSystem, type Converted } from './convert';
import { coresStage } from './cores';
import { diskStage } from './disk';
import { evolutionStage } from './evolution/evolve';
import { migrationStage } from './migration';
import { normaliseSeed, stageRng, type StageName } from './seed';
import {
  type GeneratedSystem,
  type GenParams,
  type SmallBodyFacts,
  type SystemSummary,
  type WorkingBody,
  type WorkingSystem,
} from './types';

/** A stage: takes the working system and returns a new one (S13-4). */
export type Stage = (ws: WorkingSystem, rng: Rng) => WorkingSystem;

/** The stages in order, each with the name of its stream. */
export const STAGES: readonly (readonly [StageName, Stage])[] = [
  ['cloud', cloudStage],
  ['disk', diskStage],
  ['cores', coresStage],
  ['migration', migrationStage],
  ['bombardment', bombardmentStage],
  ['evolution', evolutionStage],
];

/** An empty working system for a (normalised) seed. */
export function emptyWorkingSystem(seed: string): WorkingSystem {
  return {
    seed,
    bodies: [],
    moons: [],
    belts: [],
    smallBodies: [],
    impacts: {},
    removed: [],
    migration: 'none',
    history: {},
    states: {},
    worlds: {},
    deposits: {},
  };
}

/** Runs every stage, each with its own stream. */
export function runStages(seed: string): WorkingSystem {
  let ws = emptyWorkingSystem(seed);
  for (const [name, stage] of STAGES) ws = stage(ws, stageRng(seed, name));
  return ws;
}

/**
 * The summary (S13-1), from the working system after the last stage and its conversion. Its lists
 * are copies, so it shares nothing with them; `copy: false` skips that for a caller that only reads
 * it at once (`systemRows`).
 */
export function summaryOf(ws: WorkingSystem, converted: Converted, copy = true): SystemSummary {
  const copied = <T>(x: T): T => (copy ? structuredClone(x) : x);
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('summaryOf: the star and disk are not made yet');
  const count = (kind: WorkingBody['kind']) => ws.bodies.filter((b) => b.kind === kind).length;
  const { moons, smallBodies } = converted;
  const countClass = (cls: SmallBodyFacts['class']) =>
    smallBodies.filter((b) => b.class === cls).length;
  return {
    seed: ws.seed,
    name: converted.name,
    star: {
      ...star,
      ...(star.companion ? { companion: { ...star.companion } } : {}),
    },
    disk: { ...disk, iceLines: { ...disk.iceLines } },
    migration: ws.migration,
    ...(ws.migrationGiant !== undefined ? { migrationGiant: ws.migrationGiant } : {}),
    ...(ws.kozai !== undefined ? { kozai: ws.kozai } : {}),
    counts: {
      planets: ws.bodies.length,
      gasGiants: count('gas-giant'),
      iceGiants: count('ice-giant'),
      removed: ws.removed.length,
      moons: moons.length,
      asteroids: countClass('asteroid'),
      dwarfPlanets: countClass('dwarf-planet'),
      comets: countClass('comet'),
    },
    planets: copied(converted.planets),
    moons: copied(moons),
    belts: copied(ws.belts),
    smallBodies: copied(smallBodies),
    hidden: hiddenOf(ws),
    // Filled by sprint 16b's later steps (rings, red giants).
    rings: [],
    swallowed: [],
    thawed: [],
  };
}

/**
 * Stage 6's results that aren't on a `Body`: life under ice (S15-27), and when surface life ended
 * (S16-1), by body.
 */
export function hiddenOf(ws: WorkingSystem): SystemSummary['hidden'] {
  const hidden: SystemSummary['hidden'] = {};
  for (const [id, { lifeUnderIce, lifeEnded }] of Object.entries(ws.states)) {
    if (!lifeUnderIce && lifeEnded === undefined) continue;
    hidden[id] = { lifeUnderIce, ...(lifeEnded !== undefined ? { lifeEnded } : {}) };
  }
  return hidden;
}

/** S13-1. Throws RangeError for an invalid seed (S13-2) or epoch. */
export function generateSystem(params: GenParams): GeneratedSystem {
  const seed = normaliseSeed(params.seed);
  if (!Number.isFinite(params.epochJd)) {
    throw new RangeError(`generateSystem: epochJd must be finite, got ${params.epochJd}`);
  }
  const ws = runStages(seed);
  const converted = convertSystem(ws, params.epochJd);
  return {
    system: converted.system,
    summary: summaryOf(ws, converted),
    history: structuredClone(ws.history),
  };
}
