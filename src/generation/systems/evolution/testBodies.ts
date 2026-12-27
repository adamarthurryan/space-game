/**
 * Test support for stage 6 (planning/sprint-15.md): a Sun, its disk, and hand-made bodies as
 * `stateBodies` would make them, evolved alone.
 */

import { createRng } from '../../../foundation/math/rng';
import { SOLAR_ELEMENTS } from '../cloud';
import type { DiskFacts, Impact, StarFacts } from '../types';
import { evolveBody, stepContexts } from './evolve';
import type { Process } from './processes';
import type { Rule } from './rule';
import { EARTH_OCEAN, startingValues, type BodyFixed, type BodyStateValues } from './state';

/** A Sun: 4.6 billion years old. */
export const SUN: StarFacts = {
  type: 'G',
  mass: 1,
  luminosity: 1,
  radius: 1,
  temperature: 5772,
  age: 4.6e9,
  lifetime: 1e10,
  metallicity: 1,
  earlyHeat: 1,
  elements: SOLAR_ELEMENTS,
};
export const DISK: DiskFacts = {
  mass: 0.01,
  lifetime: 3e6,
  innerEdge: 0.05,
  outerEdge: 50,
  iceLines: { water: 2.7, ammonia: 10, carbonDioxide: 12, methane: 30 },
};

export interface Made {
  mass: number;
  /** R⊕. */
  radius: number;
  a: number;
  /** Shares of the solids. */
  water?: number;
  iron?: number;
  /** Share of the whole mass. */
  envelope?: number;
  role?: 'planet' | 'moon';
  tidalHeat?: number;
  /** A moon in a resonant chain (S16c-6), as `BodyFixed.chain`. */
  chain?: BodyFixed['chain'];
  impacts?: Impact[];
  /** Years after collapse (5 Myr by default). */
  formedTime?: number;
  /** AU from the star where it formed (`a` by default): a captured moon's differs. */
  formedAt?: number;
  /** Eccentricity round the star (0 by default). */
  e?: number;
}

/** A hand-made body: what doesn't change, as `stateBodies` would make it. */
export function fixedOf({
  mass,
  radius,
  a,
  water = 0,
  iron = 0.3,
  envelope = 0,
  role = 'planet',
  tidalHeat = 0,
  chain,
  impacts = [],
  formedTime = 5e6,
  formedAt = a,
  e = 0,
}: Made): BodyFixed {
  const solids = mass * (1 - envelope);
  const icy = water >= 0.01;
  return {
    role,
    ...(role === 'planet' ? { kind: envelope > 0 ? 'sub-neptune' : icy ? 'icy' : 'rocky' } : {}),
    ingredients: {
      iron: solids * (1 - water) * iron,
      rock: solids * (1 - water) * (1 - iron),
      water: solids * water,
      ices: 0,
      gas: mass * envelope,
    },
    mass,
    solidMass: solids,
    radius,
    gravity: solids / radius ** 2,
    escapeSpeed: 11.186 * Math.sqrt(solids / radius),
    icy,
    a,
    e,
    formedTime,
    formedAt,
    tidalHeat,
    ...(chain ? { chain } : {}),
    tilt: 0,
    locked: false,
    impacts,
    earlyHeat: 1,
  };
}

/** Water as a share of solids for `oceans` at the surface of a rocky body (30% surfaces). */
export const rockyWater = (oceans: number, mass: number): number =>
  (oceans * EARTH_OCEAN) / 0.3 / mass;

/** Bodies of the solar system shared by the analogues and the deposit analogues. */
export const EARTH: Made = { mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) };
/**
 * Mars with water for a global layer of about 50 m at its surface. Stage 6 keeps frozen water, so
 * this is also today's ice (Mars's caps and buried ice hold some 20 to 35 m); with 500 m, its ice
 * would cover the surface and hide its rock from the deposit rules (sprint 16, step 6).
 */
export const MARS: Made = { mass: 0.107, radius: 0.532, a: 1.524, water: rockyWater(0.005, 0.107) };
export const MOON: Made = { mass: 0.0123, radius: 0.273, a: 1, iron: 0.08, role: 'moon' };

/** Evolves a hand-made body round `star` (the processes, and `rules`: none by default). */
export function evolveMade(
  made: Made,
  {
    star = SUN,
    start = {},
    rules = [],
    processes,
    seed = 'test',
  }: {
    star?: StarFacts;
    start?: Partial<BodyStateValues>;
    rules?: readonly Rule[];
    processes?: readonly Process[];
    seed?: string;
  } = {},
) {
  const fixed = fixedOf(made);
  const values = { ...startingValues(fixed, star), ...start };
  const contexts = stepContexts(star, { disk: DISK });
  const out = evolveBody(
    { id: 'test', fixed, values },
    contexts,
    createRng(seed),
    rules,
    processes,
  );
  return { ...out, events: out.entries.map((e) => e.event), fixed, contexts, start: values };
}
