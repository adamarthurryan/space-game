/**
 * What stage 6 tracks for each body (S15-8 in planning/sprint-15.md): the deposit rules' table
 * (planning/notes/deposit-rules.md), plus what is needed to work it out, and each body's starting
 * state (`stateBodies`). Private to `generation/systems/`.
 *
 * The starting values are placeholders until step 4 of sprint 15 makes them physical: the shape is
 * what the processes and rules will read.
 */

import { AU_KM, G } from '../../../foundation/math/units';
import {
  MAJOR_MASS_THRESHOLD_KG,
  type AtmosphereGas,
  type BodyId,
} from '../../../model/system/body';
import { drawConversion } from '../convert';
import { isLockedMoon } from '../moons';
import {
  conditionsOf,
  coreRadius,
  EARTH_RADIUS_KM,
  equilibriumTemperatureAt,
  GM_EARTH,
  radiusOf,
  smallRadiusKm,
  surfaceGravityOf,
  totalMass,
} from '../physical';
import { bodyRng, stageRng } from '../seed';
import { isLocked } from '../tides';
import type {
  DiskFacts,
  Impact,
  Ingredient,
  Melt,
  MoonOrigin,
  PlanetKind,
  StarFacts,
  WorkingBody,
  WorkingMoon,
  WorkingSystem,
} from '../types';

// ---- Placeholders until step 4 --------------------------------------------------------------------

/** A body this heavy (M⊕) or more starts with a magma ocean (S15-19). */
export const FULL_MELT_MASS = 0.01;
/** Starting interior heat per Earth radius, relative to Earth's today (S15-19's stand-in). */
export const STARTING_HEAT_PER_RADIUS = 5;
/** Earth's oceans, M⊕ (1.4e21 kg). */
export const EARTH_OCEAN = 1.4e21 / (GM_EARTH / G);
/** Water's freezing and boiling points at 1 bar, K (the stand-in for S15-23's by pressure). */
const FREEZING = 273.15;
const BOILING = 373.15;

/** What stage 6 tracks for one body (the deposit rules' table, S15-8). Plain data. */
export interface BodyStateValues {
  melt: Melt;
  /** Years after collapse. */
  meltTime?: number;
  /** Interior heat, relative to Earth's today. */
  heat: number;
  volcanic: boolean;
  volcanicStart?: number;
  volcanicEnd?: number;
  tectonics: 'stagnant' | 'plate';
  /** Earth oceans (1.4e21 kg) of water at or near the surface… */
  water: number;
  /** …and in what state. */
  waterState: 'none' | 'ice' | 'liquid' | 'vapour';
  /** Years of liquid surface water so far… */
  wetYears: number;
  /** …and when it was lost. */
  driedAt?: number;
  subsurfaceOcean: boolean;
  oceanSince?: number;
  oxidising: boolean;
  /** bar, by gas. */
  air: Partial<Record<Exclude<AtmosphereGas, 'none'>, number>>;
  /** The hydrogen envelope, as a share of the mass (sub-Neptunes). */
  envelope: number;
  /** K. */
  surfaceTemperature: number;
  runaway: boolean;
  life: 'none' | 'simple' | 'oxygen-making';
  lifeUnderIce: boolean;
  lifeEnded?: number;
  /** Large impacts already applied (from `ws.impacts`). */
  impactsApplied: number;
}

/** One body in stage 6: its changing values and what doesn't change. */
export interface BodyState {
  id: BodyId;
  values: BodyStateValues;
  fixed: BodyFixed;
}

/**
 * What doesn't change during stage 6: mass, radius, gravity, distance from the star (or the
 * planet), formation time and place, ingredients, tidal heating, axial tilt, locked.
 */
export interface BodyFixed {
  /** A planet, or a moon above the major-body mass (S15-2). */
  role: 'planet' | 'moon';
  /** A planet's kind at the start of stage 6 (a sub-Neptune may lose its envelope). */
  kind?: PlanetKind;
  /** A moon's origin and its planet's mass (M⊕), for tides (S15-24). */
  origin?: MoonOrigin;
  planetMass?: number;
  /** Earth masses, by ingredient, at the start of stage 6. */
  ingredients: Record<Ingredient, number>;
  /** Earth masses, in all. */
  mass: number;
  /** Earth radii: the solid surface's (a sub-Neptune's core), or a giant's at 1 bar. */
  radius: number;
  /** Surface gravity at `radius`, relative to Earth's. */
  gravity: number;
  /** AU from the star (a moon's planet's). */
  a: number;
  /** A moon's distance from its planet, planet radii. */
  planetDistance?: number;
  /** Years after collapse. */
  formedTime: number;
  /** AU from the star, before migration. */
  formedAt: number;
  /** Tidal heat, relative to Earth's interior heat today (S15-24); 0 for most bodies. */
  tidalHeat: number;
  /**
   * Axial tilt, rad: the one the conversion will give the body (re-derived from its conversion
   * stream, which this doesn't advance), 0 when locked. 0 for moons: the large ones spin about
   * their orbit's pole.
   */
  tilt: number;
  /** Tidally locked to the star (a planet) or the planet (a moon). */
  locked: boolean;
  /** Stage 5's large impacts, oldest first (S14-8), for S15-28. */
  impacts: readonly Impact[];
}

/** The context a rule sees at one step. */
export interface StepContext {
  /** Years after collapse. */
  time: number;
  /** Years since the last step. */
  dt: number;
  /** The star's, at `time`, relative to the Sun's today (S15-15). */
  luminosity: number;
  /** The star's XUV, relative to the Sun's today. */
  xuv: number;
  star: StarFacts;
  disk: DiskFacts;
}

// ---- The starting state ---------------------------------------------------------------------------

const GIANTS: ReadonlySet<PlanetKind> = new Set(['gas-giant', 'ice-giant']);

/** The moons stage 6 steps: those above the major-body mass (S15-2). */
export function isSteppedMoon(m: WorkingMoon): boolean {
  return (totalMass(m.mass) * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG;
}

/** What doesn't change in stage 6 for a planet. */
export function planetFixed(ws: WorkingSystem, b: WorkingBody, star: StarFacts): BodyFixed {
  const mass = totalMass(b.mass);
  const radius = GIANTS.has(b.kind) ? radiusOf(b.mass, conditionsOf(b, star)) : coreRadius(b.mass);
  const locked = isLocked(b, star);
  return {
    role: 'planet',
    kind: b.kind,
    ingredients: { ...b.mass },
    mass,
    radius,
    gravity: surfaceGravityOf(mass, radius),
    a: b.a,
    formedTime: b.formedTime,
    formedAt: b.formedAt,
    tidalHeat: 0,
    tilt: locked ? 0 : drawConversion(bodyRng(stageRng(ws.seed, 'conversion'), b.id)).tilt,
    locked,
    impacts: ws.impacts[b.id] ?? [],
  };
}

/** What doesn't change in stage 6 for a moon above the major-body mass. */
export function moonFixed(
  ws: WorkingSystem,
  m: WorkingMoon,
  planet: WorkingBody,
  star: StarFacts,
): BodyFixed {
  const mass = totalMass(m.mass);
  const radius = smallRadiusKm(m.mass) / EARTH_RADIUS_KM;
  const planetRadiusKm = radiusOf(planet.mass, conditionsOf(planet, star)) * EARTH_RADIUS_KM;
  return {
    role: 'moon',
    origin: m.origin,
    planetMass: totalMass(planet.mass),
    ingredients: { ...m.mass },
    mass,
    radius,
    gravity: surfaceGravityOf(mass, radius),
    a: planet.a,
    planetDistance: (m.a * AU_KM) / planetRadiusKm,
    formedTime: m.formedTime,
    formedAt: m.formedAt,
    tidalHeat: 0,
    tilt: 0,
    locked: isLockedMoon(m),
    impacts: ws.impacts[m.id] ?? [],
  };
}

/** A body's values when it joins stage 6 (placeholders until step 4). */
export function startingValues(f: BodyFixed, star: StarFacts): BodyStateValues {
  const giant = f.kind !== undefined && GIANTS.has(f.kind);
  const temperature = equilibriumTemperatureAt(star.luminosity / f.a ** 2);
  const water = giant ? 0 : f.ingredients.water / EARTH_OCEAN;
  const full = f.mass >= FULL_MELT_MASS;
  return {
    melt: full ? 'full' : 'none',
    ...(full ? { meltTime: f.formedTime } : {}),
    heat: STARTING_HEAT_PER_RADIUS * f.radius,
    volcanic: false,
    tectonics: 'stagnant',
    water,
    waterState:
      water <= 0
        ? 'none'
        : temperature < FREEZING
          ? 'ice'
          : temperature < BOILING
            ? 'liquid'
            : 'vapour',
    wetYears: 0,
    subsurfaceOcean: false,
    oxidising: false,
    air: {},
    envelope: f.ingredients.gas / f.mass,
    surfaceTemperature: temperature,
    runaway: false,
    life: 'none',
    lifeUnderIce: false,
    impactsApplied: 0,
  };
}

/**
 * Every body stage 6 steps, with its starting state (S15-2): the planets, then the moons above
 * the major-body mass, in the working system's order. Small bodies get their own pass (S15-30).
 */
export function stateBodies(ws: WorkingSystem): BodyState[] {
  const { star } = ws;
  if (!star) throw new Error('stateBodies: the star is not made yet');
  const out: BodyState[] = [];
  for (const b of ws.bodies) {
    const fixed = planetFixed(ws, b, star);
    out.push({ id: b.id, fixed, values: startingValues(fixed, star) });
  }
  for (const m of ws.moons) {
    if (!isSteppedMoon(m)) continue;
    const planet = ws.bodies.find((b) => b.id === m.planetId);
    if (!planet) continue;
    const fixed = moonFixed(ws, m, planet, star);
    out.push({ id: m.id, fixed, values: startingValues(fixed, star) });
  }
  return out;
}
