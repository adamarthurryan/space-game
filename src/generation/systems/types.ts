/**
 * The system generator's types (the "Interface" sections of sprints 13 and 14). `GenParams` and
 * `GeneratedSystem` are what other layers see. The working types are private to
 * `generation/systems/` (S13-5); the last stage converts them to the `system/` model. What the
 * generator tells of how it made a system (`SystemRecord`, with its summary and histories) is in
 * `model/system/record.ts`, where every layer above can read it (S16e-7).
 */

import type { Dynamo } from './evolution/fieldStrength';
import type { BodyId, BodySystem, Deposit, WorldFacts } from '../../model/system/body';
import type {
  BackgroundFacts,
  BeltFacts,
  BodyStateValues,
  DiskFacts,
  ElementMix,
  GiantImpact,
  HistoryEntry,
  Ingredient,
  InteriorHeat,
  Melt,
  MigrationKind,
  MoonOrigin,
  PlanetKind,
  RingFacts,
  SmallBodyGroup,
  StarFacts,
  SwallowedBody,
  SystemRate,
  SystemRecord,
} from '../../model/system/record';

/** The log line of a stage 6 event, for the developer view (S15-11). */
export { ruleText } from './evolution/rules';

// ---- Public ----------------------------------------------------------------------------------

/**
 * Raised by hand on any change that alters the system a seed makes (S15-5 in
 * planning/sprint-15.md, decision 636). A generated scenario's params record it, so what is made
 * again from the seed (the history) is shown only when it still matches. Not the save version: a
 * save holds its whole system. 9: bodies' deposits (S16-7 in planning/sprint-16.md). 10: wide
 * binaries, red giants, belts' populations and rings (planning/sprint-16b.md). 11: body-level
 * diversity (planning/sprint-16c.md), from its climate fixes on (S16c-9 to S16c-11). 12: its part
 * 2, from giants without the tuning and the new ages on (S16c-41, S16c-33). 14: only the craters that show are counted
 * (`CRATERS_SEEN`, sprint 16d). 15: worlds' `field`, `salt` and `onceMolten`, and nothing else
 * (S16e-8 in planning/sprint-16e.md).
 */
export const GENERATOR_VERSION = 15;

export interface GenParams {
  /** Validated by `normaliseSeed` (S13-2). */
  seed: string;
  /** TDB Julian date of t = 0. */
  epochJd: number;
}

/** What `generateSystem` returns (S13-1). Plain data. */
export interface GeneratedSystem {
  system: BodySystem;
  /** How it was made (S16e-7): the summary and every body's history. The same for any epoch. */
  record: SystemRecord;
}

/**
 * A body's chemistry: the system's mix, measured against rock (`rockMix`: over the star's metals, so
 * 1 is as much of the element for its iron and silicon as the Sun has), with its own scatter, and the make-up of its ices by where
 * it formed (S16-4, S16-5). Pure, from stage 1, stage 2 and the body's formation.
 */
export interface Chemistry {
  elements: ElementMix;
  /** Shares of the body's `ices` ingredient (and of a comet's ice), adding up to 1. */
  ices: {
    water: number;
    carbonDioxide: number;
    ammonia: number;
    methane: number;
    nitrogen: number;
  };
}

// ---- Private to generation/systems/ (S13-5) ----------------------------------------------------

export interface WorkingBody {
  id: BodyId;
  kind: PlanetKind;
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
  /**
   * rad: the node, for a planet whose node a stage fixed (the Kozai step, S16b-31); the conversion
   * draws the rest.
   */
  lan?: number;
}

/** A moon in the making (S14-3). */
export interface WorkingMoon {
  id: BodyId;
  planetId: BodyId;
  origin: MoonOrigin;
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** AU, from the planet. */
  a: number;
  e: number;
  /** rad, from `plane`. */
  i: number;
  /** The plane `i` is measured from: the planet's equator or the map's. */
  plane: 'equator' | 'map';
  /** AU, from the star. */
  formedAt: number;
  /** Years. */
  formedTime: number;
  /** A disk moon's place in its giant's resonant chain (S16c-6, `resonance.ts`), as `MoonFacts.chain`. */
  chain?: { place: number; ratio: [number, number]; brokenAt?: number };
  /**
   * AU, from the star: where in the star's disk ices like its own are found, to read against the ice
   * lines, for a moon that didn't take them from the star's disk at `formedAt` (S16c-43): a disk
   * moon's by the temperature of its giant's disk (`giantDisk.ts`), an impact moon's its planet's.
   */
  iceFrom?: number;
  /** The forced eccentricity its chain kept up (S16c-12): its orbit's `e` while the chain holds. */
  forcedE?: number;
}

/** A belt body, stray or comet in the making (S14-3). */
export interface WorkingSmallBody {
  id: BodyId;
  group: SmallBodyGroup;
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** AU. */
  a: number;
  e: number;
  /** rad. */
  i: number;
  /** AU, from the star. */
  formedAt: number;
  /** Years. */
  formedTime: number;
  /** Stage 6's small-body pass (S15-30): how far it melted, and whether it is a broken core. */
  melt?: Melt;
  brokenCore?: boolean;
  /** A red giant drove off most of its ices (S16b-14): a comet is then an extinct one, an asteroid. */
  dried?: boolean;
}

/**
 * How fast craters fall on one body (S16c-36, `impactRate.ts`): craters ≥ 1 km per km² from the early
 * rain in all, a year from the steady one, and from the spike in all, each times the body's `scale`
 * (its pull on impactors and the size of the craters they leave).
 */
export interface BodyRate {
  scale: number;
  early: number;
  steady: number;
  spike?: { time: number; craters: number };
}

/** One body's bombardment (S16c-38), stage 5's; its dated basins are in `WorkingSystem.impacts`. */
export interface Bombarded {
  rate: BodyRate;
  /** Years after the collapse: when its crust could first keep a crater. */
  from: number;
  /** Basins (≥ 300 km) from then to the star's age. */
  basins: number;
  /** The typical speed of what strikes it, km/s (`hitSpeed`). */
  speed: number;
  /** Solar masses: the star it circles, for `widestCrater` on the body as stage 6 leaves it. */
  starMass: number;
  /** km: the widest crater its basins were drawn up to (`widestCrater`). */
  widest: number;
}

/** A dated basin on a planet or moon (S16c-38). */
export interface Impact {
  /** Years after the cloud's collapse. */
  time: number;
  /** The crater's width, km. */
  craterKm: number;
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
  /** Stage 5's bodies are lists of their own (S14-3), so `bodies` holds planets only. */
  moons: WorkingMoon[];
  belts: BeltFacts[];
  /** Small bodies outside the belts, made after them in stage 6; empty before. */
  background: BackgroundFacts[];
  smallBodies: WorkingSmallBody[];
  /** The system's impact rate (S16c-36), from stage 5. */
  impactRate?: SystemRate;
  /** Each solid planet's and large moon's bombardment (S16c-38); empty before stage 5. */
  bombarded: Record<BodyId, Bombarded>;
  /** Each body's largest basins, oldest first; a body without any has no entry (S16c-38). */
  impacts: Record<BodyId, Impact[]>;
  /** Embryos' blows by planet, at most one each (S16c-38). */
  giantImpacts: Record<BodyId, GiantImpact>;
  /** Planets whose tilt wanders (S16c-28), from stage 5: `tiltIsFree` in `giantImpacts.ts`. */
  chaoticTilt: Record<BodyId, true>;
  /** Removed bodies are kept here with their history. */
  removed: WorkingBody[];
  migration: MigrationKind;
  /** The giant that moved, for 'hot-giant' and 'grand-tack'. */
  migrationGiant?: BodyId;
  /** The planet whose orbit the companion stretched (S16b-8). */
  kozai?: BodyId;
  history: Record<BodyId, HistoryEntry[]>;
  /** Stage 6's last values by body (S15-1); empty before it runs. */
  states: Record<BodyId, BodyStateValues>;
  /** Stage 6's interior heat by body, giants left out (S16b-68). */
  heat: Record<BodyId, InteriorHeat>;
  /** Stage 6's present day by body (S15-31): every planet and moon above the major-body mass. */
  worlds: Record<BodyId, WorldFacts>;
  /**
   * W/m², averaged over the globe: the starlight taken in today by each body with seas at its
   * surface, for the conversion's `capEdgeOf` (S16d-12). Others aren't listed.
   */
  sunlight: Record<BodyId, number>;
  /** What makes the field of each body that has one, for the conversion, which knows the spin (S16e-8). */
  dynamos: Record<BodyId, Dynamo>;
  /** Deposits by body, placed last in stage 6 (S16-7); a body without any has no entry. */
  deposits: Record<BodyId, Deposit[]>;
  /** Planets' rings, outward (S16b-20), made after the belts in stage 6; empty before. */
  rings: RingFacts[];
  /**
   * What a red giant swallowed in stage 6 (S16b-13), in the order swallowed; absent when nothing
   * was. A swallowed planet is also in `removed`; moons and small bodies leave their lists.
   */
  swallowed?: SwallowedBody[];
  /** Stepped bodies frozen at turnoff with liquid water since (S16b-15, S16c-47); absent when none. */
  thawed?: BodyId[];
}

/** The star's body ID (S13-9). */
export const STAR_ID: BodyId = 'gen-star';
