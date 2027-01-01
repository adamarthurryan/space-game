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
import { convertSystem, type ConvertedFacts } from './convert';
import { coresStage } from './cores';
import { diskStage } from './disk';
import { episodesOf } from './evolution/episodes';
import { evolutionStage } from './evolution/evolve';
import { migrationStage } from './migration';
import { asteroidName, cometName, moonName, planetName } from './names';
import { normaliseSeed, stageRng, type StageName } from './seed';
import type { BodyId } from '../../model/system/body';
import type { MoonFacts, SmallBodyFacts, SystemSummary } from '../../model/system/record';
import {
  GENERATOR_VERSION,
  type GeneratedSystem,
  type GenParams,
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
    background: [],
    smallBodies: [],
    bombarded: {},
    impacts: {},
    giantImpacts: {},
    chaoticTilt: {},
    removed: [],
    migration: 'none',
    history: {},
    states: {},
    heat: {},
    worlds: {},
    sunlight: {},
    dynamos: {},
    deposits: {},
    rings: [],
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
export function summaryOf(
  ws: WorkingSystem,
  converted: ConvertedFacts,
  copy = true,
): SystemSummary {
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
    background: copied(ws.background),
    smallBodies: copied(smallBodies),
    hidden: hiddenOf(ws),
    heat: copied(ws.heat),
    rings: copied(ws.rings),
    swallowed: swallowedOf(ws, converted.name),
    thawed: [...(ws.thawed ?? [])],
    chains: chainsOf(moons),
    bombardment: copied(ws.impactRate ?? { leftovers: 0, asteroids: 0, comets: 0 }),
    giantImpacts: ws.bodies.flatMap(({ id }) =>
      ws.giantImpacts[id] ? [{ id, ...ws.giantImpacts[id] }] : [],
    ),
    // Of the bodies still there, oldest first (S16c-23).
    episodes: Object.keys(ws.worlds)
      .flatMap((id) => episodesOf(id, ws.history[id] ?? []))
      .sort((p, q) => p.start - q.start),
  };
}

/**
 * Each giant's resonant chain (S16c-6), its moons inside out, broken ones too, from the converted
 * moons (by planet outward, then outward).
 */
export function chainsOf(moons: readonly MoonFacts[]): SystemSummary['chains'] {
  const chains: SystemSummary['chains'] = [];
  for (const m of moons) {
    if (!m.chain) continue;
    let chain = chains.at(-1);
    if (chain?.planetId !== m.planetId)
      chains.push((chain = { planetId: m.planetId, moonIds: [] }));
    chain.moonIds[m.chain.place] = m.id;
  }
  return chains;
}

/**
 * What a red giant swallowed (S16b-13), in the order swallowed, named as lost bodies (S16b-37):
 * planets "<star> lost I", "<star> lost II"… outward, their moons lettered in the working order,
 * small bodies "<star> lost A-1" (comets "lost C-1") in the order swallowed.
 */
export function swallowedOf(ws: WorkingSystem, star: string): SystemSummary['swallowed'] {
  const list = ws.swallowed ?? [];
  if (list.length === 0) return [];
  const lost = `${star} lost`;
  const names = new Map<BodyId, string>();
  const planets = list.filter((b) => b.role === 'planet').sort((p, q) => p.a - q.a);
  planets.forEach((p, k) => {
    const name = planetName(lost, k + 1);
    names.set(p.id, name);
    const moons = list.filter((m) => m.planetId === p.id);
    moons.forEach((m, j) => names.set(m.id, moonName(name, j + 1)));
  });
  let asteroids = 0;
  let comets = 0;
  for (const b of list) {
    if (b.role !== 'small-body') continue;
    const comet = b.group === 'comet';
    names.set(b.id, comet ? cometName(lost, ++comets) : asteroidName(lost, ++asteroids));
  }
  return list.map(({ id, role, a, time }) => ({
    id,
    name: names.get(id) ?? id,
    role,
    a,
    time,
  }));
}

/**
 * Stage 6's results that aren't on a `Body`: life under ice (S15-27), and when surface life ended
 * (S16-1), by body.
 */
export function hiddenOf(ws: WorkingSystem): SystemSummary['hidden'] {
  const hidden: SystemSummary['hidden'] = {};
  for (const [id, { lifeUnderIce, lifeEnded }] of Object.entries(ws.states)) {
    if (lifeUnderIce === 'none' && lifeEnded === undefined) continue;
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
    record: {
      seed,
      generator: GENERATOR_VERSION,
      summary: summaryOf(ws, converted),
      history: structuredClone(ws.history),
    },
  };
}
