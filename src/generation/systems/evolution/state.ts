/**
 * What stage 6 tracks for each body (S15-8 in planning/sprint-15.md): the deposit rules' table
 * (planning/notes/deposit-rules.md), plus what is needed to work it out. Private to
 * `generation/systems/`. Step 1 holds the types only; the starting state comes in step 3.
 */

import type { AtmosphereGas, BodyId } from '../../../model/system/body';
import type { DiskFacts, Ingredient, Melt, StarFacts } from '../types';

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
  /** Earth masses, by ingredient, at the start of stage 6. */
  ingredients: Record<Ingredient, number>;
  /** Earth masses, in all. */
  mass: number;
  /** Earth radii. */
  radius: number;
  /** Surface gravity, relative to Earth's. */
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
  /** Axial tilt, rad. */
  tilt: number;
  /** Tidally locked to the star (a planet) or the planet (a moon). */
  locked: boolean;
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
