/**
 * The system generator's types (sprint 13's "Interfaces"). The public ones (`GenParams`,
 * `GeneratedSystem`, `HistoryEntry`, `SystemSummary`) are what other layers see; the working
 * types are private to `generation/systems/` (S13-5) and converted to the `system/` model by
 * the last stage.
 */

import type { BodyId, BodySystem, StarInfo } from '../../model/system/body';

// ---- Public ----------------------------------------------------------------------------------

export interface GenParams {
  /** Validated by `normaliseSeed` (S13-2). */
  seed: string;
  /** TDB Julian date of t = 0. */
  epochJd: number;
}

/** What `generateSystem` returns (S13-1). Plain data. */
export interface GeneratedSystem {
  system: BodySystem;
  summary: SystemSummary;
  /** Per body, oldest first. Bodies that were removed are kept too. */
  history: Record<BodyId, HistoryEntry[]>;
}

/** One event in a body's history, in plain data: the words are made where it is shown (S13-6). */
export interface HistoryEntry {
  stage: 'cloud' | 'disk' | 'cores' | 'migration';
  /** Years after the cloud's collapse. */
  time: number;
  /** e.g. 'formed', 'became-gas-giant', 'ejected'. */
  event: string;
  data?: Record<string, number | string>;
}

export type StarType = StarInfo['type'];

/** The star, as the generator made it. */
export interface StarFacts {
  type: StarType;
  /** Solar masses. */
  mass: number;
  /** Relative to the Sun's. */
  luminosity: number;
  /** Solar radii. */
  radius: number;
  /** Surface temperature, K. */
  temperature: number;
  /** Years. */
  age: number;
  /** Main-sequence lifetime, years. */
  lifetime: number;
  /** Metal content relative to the Sun's (1 = solar), not in dex (S13-13). */
  metallicity: number;
  /** Early radioactive heat (aluminium-26), relative to the Sun's (S13-13). First used in sprint 15. */
  earlyHeat: number;
}

/** Distances in AU at which the disk's temperature falls to each ice's line (S13-15). */
export interface IceLines {
  water: number;
  ammonia: number;
  carbonDioxide: number;
  methane: number;
}

export interface DiskFacts {
  /** Solar masses. */
  mass: number;
  /** Years: when the gas is gone. */
  lifetime: number;
  /** AU. */
  innerEdge: number;
  /** AU. */
  outerEdge: number;
  iceLines: IceLines;
}

export type MigrationKind = 'none' | 'compact-chain' | 'hot-giant' | 'grand-tack';

/**
 * A planet as the generator made it: what the `BodySystem` doesn't say (its kind, equilibrium
 * temperature, ingredients and whether it is tidally locked), for the map's tints and the
 * browser.
 */
export interface PlanetFacts {
  id: BodyId;
  /** "Tavira III" (decision 627). */
  name: string;
  kind: WorkingBody['kind'];
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** Earth radii. */
  radius: number;
  /** AU. */
  a: number;
  /** Equilibrium temperature, K, at a Bond albedo of 0.3 (`equilibriumTemperature`). */
  temperature: number;
  /** Tidally locked to the star (S13-23). */
  locked: boolean;
}

/** The facts sprint 14's browser will list (S13-1). */
export interface SystemSummary {
  seed: string;
  /** The star's invented name (decision 627). */
  name: string;
  star: StarFacts;
  disk: DiskFacts;
  /** The migration event, at most one (S13-19). */
  migration: MigrationKind;
  /** The giant that moved, for 'hot-giant' and 'grand-tack'. */
  migrationGiant?: BodyId;
  counts: { planets: number; gasGiants: number; iceGiants: number; removed: number };
  /** Outward from the star, so `planets[k]` is numeral k + 1. */
  planets: PlanetFacts[];
}

// ---- Private to generation/systems/ (S13-5) ----------------------------------------------------

export type Ingredient = 'iron' | 'rock' | 'water' | 'ices' | 'gas';

export interface WorkingBody {
  id: BodyId;
  kind: 'rocky' | 'icy' | 'ice-giant' | 'gas-giant';
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** AU. */
  a: number;
  e: number;
  /** rad. */
  i: number;
  /** AU, before migration. */
  formedAt: number;
  /** Years. */
  formedTime: number;
}

/**
 * The state passed from stage to stage (S13-4). Each stage returns a new one and leaves its
 * input unchanged. `star` and `disk` are filled by stages 1 and 2.
 */
export interface WorkingSystem {
  seed: string;
  star?: StarFacts;
  disk?: DiskFacts;
  bodies: WorkingBody[];
  /** Removed bodies are kept here with their history. */
  removed: WorkingBody[];
  migration: MigrationKind;
  /** The giant that moved, for 'hot-giant' and 'grand-tack'. */
  migrationGiant?: BodyId;
  history: Record<BodyId, HistoryEntry[]>;
}

/** The star's body ID (S13-9). */
export const STAR_ID: BodyId = 'gen-star';
