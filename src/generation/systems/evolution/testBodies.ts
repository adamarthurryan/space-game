/**
 * Test support for stage 6 (planning/sprint-15.md): a Sun, its disk, and hand-made bodies as
 * `stateBodies` would make them, evolved alone.
 */

import { createRng } from '../../../foundation/math/rng';
import { SOLAR_ELEMENTS } from '../cloud';
import { iceMix } from './deposits/chemistry';
import { emptyWorkingSystem } from '../generate';
import type {
  BackgroundFacts,
  BeltFacts,
  DiskFacts,
  PlanetKind,
  StarFacts,
  BodyStateValues,
} from '../../../model/system/record';
import type { Bombarded, Impact, WorkingBody, WorkingSystem } from '../types';
import type { EpisodeRule } from './episodes';
import { evolveBody, stepContexts } from './evolve';
import type { Process } from './processes';
import type { Rule } from './rule';
import { EARTH_OCEAN, startingValues, type BodyFixed } from './state';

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
  /** Shares of the solids: water, and the other ices (the `ices` ingredient). */
  water?: number;
  ices?: number;
  /** Share of the rock and iron. */
  iron?: number;
  /** Share of the whole mass. */
  envelope?: number;
  role?: 'planet' | 'moon';
  tidalHeat?: number;
  /** A moon in a resonant chain (S16c-6), as `BodyFixed.chain`. */
  chain?: BodyFixed['chain'];
  impacts?: Impact[];
  /** Its bombardment (S16c-36): none by default, so no craters. */
  bombarded?: Bombarded;
  /** Years after collapse (5 Myr by default). */
  formedTime?: number;
  /** AU from the star where it formed (`a` by default): a captured moon's differs. */
  formedAt?: number;
  /** Eccentricity round the star (0 by default). */
  e?: number;
  /** An icy body's ices (S16c-16), as `BodyFixed.iceMix`: none by default. */
  iceMix?: BodyFixed['iceMix'];
  /** A moon's orbital speed round its planet, km/s (S16c-16): none by default. */
  orbitSpeed?: number;
}

/** A hand-made body: what doesn't change, as `stateBodies` would make it. */
export function fixedOf({
  mass,
  radius,
  a,
  water = 0,
  ices = 0,
  iron = 0.3,
  envelope = 0,
  role = 'planet',
  tidalHeat = 0,
  chain,
  impacts = [],
  bombarded,
  formedTime = 5e6,
  formedAt = a,
  e = 0,
  iceMix,
  orbitSpeed,
}: Made): BodyFixed {
  const solids = mass * (1 - envelope);
  const icy = water + ices >= 0.01;
  const stony = 1 - water - ices;
  return {
    role,
    ...(role === 'planet' ? { kind: envelope > 0 ? 'sub-neptune' : icy ? 'icy' : 'rocky' } : {}),
    ingredients: {
      iron: solids * stony * iron,
      rock: solids * stony * (1 - iron),
      water: solids * water,
      ices: solids * ices,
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
    ...(bombarded ? { bombarded } : {}),
    earlyHeat: 1,
    ...(iceMix ? { iceMix } : {}),
    ...(orbitSpeed !== undefined ? { orbitSpeed } : {}),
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

/**
 * Ices like Titan's (S16c-16): formed beyond a Sun's carbon dioxide line (12 AU in `DISK`), so with
 * ammonia (1% of its ice) and a little methane from the next line out.
 */
export const OUTER_ICES = iceMix(DISK.iceLines, DISK.iceLines.carbonDioxide, 1);
/**
 * A large icy moon of `OUTER_ICES` (S16c-16): about half ice, as Titan, Ganymede and Callisto are,
 * the water and other ices in the disk's ratio past the carbon dioxide line (`iceRatios`: 1.5 to
 * 0.3), formed a few million years in. `orbitSpeed` is round its planet, km/s.
 */
export const icyMoon = (
  mass: number,
  radiusKm: number,
  a: number,
  orbitSpeed: number,
  more: Partial<Made> = {},
): Made => ({
  mass,
  radius: radiusKm / 6371,
  a,
  water: 0.42,
  ices: 0.08,
  iron: 0.2,
  role: 'moon',
  formedTime: 4e6,
  iceMix: OUTER_ICES,
  orbitSpeed,
  ...more,
});
/** Titan round a Saturn at 9.5 AU (1 221 870 km, 5.57 km/s), with Titan's ices (S16c-16). */
export const TITAN = icyMoon(0.0225, 2574.7, 9.5, 5.57);

/** Evolves a hand-made body round `star` (the processes, and `rules`: none by default). */
export function evolveMade(
  made: Made,
  {
    star = SUN,
    start = {},
    rules = [],
    processes,
    seed = 'test',
    episodes,
    fixed: more = {},
    finer,
  }: {
    star?: StarFacts;
    start?: Partial<BodyStateValues>;
    rules?: readonly Rule[];
    processes?: readonly Process[];
    seed?: string;
    /** Dated episodes: every one with `RULES`, none with another table, by default. */
    episodes?: readonly EpisodeRule[];
    /** Facts `Made` has no word for (a giant impact, a lock). */
    fixed?: Partial<BodyFixed>;
    /** Each step cut into this many (`stepTimes`). */
    finer?: number;
  } = {},
) {
  const fixed = { ...fixedOf(made), ...more };
  const values = { ...startingValues(fixed, star), ...start };
  const contexts = stepContexts(star, { disk: DISK }, finer);
  const out = evolveBody(
    { id: 'test', fixed, values },
    contexts,
    createRng(seed),
    rules,
    processes,
    undefined,
    episodes,
  );
  return { ...out, events: out.entries.map((e) => e.event), fixed, contexts, start: values };
}

const belt = (
  group: BeltFacts['group'],
  inner: number,
  outer: number,
  composition: BackgroundFacts['composition'],
): BeltFacts => ({
  group,
  inner,
  outer,
  population: {
    kind: group === 'inner-belt' ? 'asteroid' : 'kuiper',
    eccentricity: 0.15,
    inclination: 0.15,
    mass: 2.4e21,
    counts: { over1km: 200_000, over10km: 3_000, over100km: 30 },
    largestRadius: 470,
    composition,
  },
});

/** A planet of rock, whatever its kind: only its mass and orbit count here. */
export const planet = (
  id: string,
  kind: PlanetKind,
  a: number,
  e: number,
  mass: number,
): WorkingBody => ({
  id,
  kind,
  mass: { iron: 0, rock: mass, water: 0, ices: 0, gas: 0 },
  a,
  e,
  i: 0,
  formedAt: a,
  formedTime: 1e6,
});

/**
 * The Solar System's planets, belts and rate of impacts, as the generator would hold them, for the rules
 * that read a whole system. The belts are plain ones like the real two: `scenarios/`, a layer above,
 * has the real figures, and its `background.test.ts` puts them here.
 */
export const solar = (patch: Partial<WorkingSystem> = {}): WorkingSystem => ({
  ...emptyWorkingSystem('sun'),
  star: { ...SUN, age: 4.57e9 },
  disk: DISK,
  bodies: [
    planet('mercury', 'rocky', 0.387, 0.206, 0.055),
    planet('venus', 'rocky', 0.723, 0.007, 0.815),
    planet('earth', 'rocky', 1, 0.017, 1),
    planet('mars', 'rocky', 1.524, 0.093, 0.107),
    planet('jupiter', 'gas-giant', 5.203, 0.048, 317.8),
    planet('saturn', 'gas-giant', 9.537, 0.054, 95.16),
    planet('uranus', 'ice-giant', 19.19, 0.047, 14.54),
    planet('neptune', 'ice-giant', 30.07, 0.009, 17.15),
  ],
  belts: [
    belt('inner-belt', 2.1, 3.3, { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 }),
    belt('outer-belt', 30, 50, { stony: 0, carbonaceous: 0, metal: 0, icy: 1 }),
  ],
  impactRate: { leftovers: 1, asteroids: 1, comets: 1 },
  ...patch,
});
