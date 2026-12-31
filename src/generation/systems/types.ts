/**
 * The system generator's types (the "Interface" sections of sprints 13 and 14). The public ones (`GenParams`,
 * `GeneratedSystem`, `HistoryEntry`, `SystemSummary`) are what other layers see; the working
 * types are private to `generation/systems/` (S13-5) and converted to the `system/` model by
 * the last stage.
 */

import type {
  BackgroundGroup,
  Belt,
  BodyId,
  BodySystem,
  Deposit,
  Rings,
  StarInfo,
  StarPhase,
  WorldFacts,
} from '../../model/system/body';
import type { BodyStateValues } from './evolution/state';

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
 * (`CRATERS_SEEN`, sprint 16d).
 */
export const GENERATOR_VERSION = 14;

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
  stage: 'cloud' | 'disk' | 'cores' | 'migration' | 'bombardment' | 'evolution';
  /** Years after the cloud's collapse. */
  time: number;
  /**
   * e.g. 'formed', 'became-gas-giant', 'ejected'. For stage 6 (`evolution`), a rule's or a
   * threshold's id, whose line `ruleText` gives (S15-10, S15-11).
   */
  event: string;
  data?: Record<string, number | string>;
  /** Stage 6 only: the values this entry set (S15-10). */
  changes?: Partial<BodyStateValues>;
}

/** A planet's kind. `'sub-neptune'`: a core with a thin hydrogen envelope, over 0.1% of its mass (S15-14). */
export type PlanetKind = 'rocky' | 'icy' | 'sub-neptune' | 'ice-giant' | 'gas-giant';

/** How far a small body melted (S15-30). */
export type Melt = 'none' | 'partial' | 'full';

export type StarType = StarInfo['type'];

/** System-wide element ratios against the Sun's (1 = solar), drawn in stage 1 (S16-3). */
export interface ElementMix {
  phosphorus: number;
  sulfur: number;
  /** C/O by number against the Sun's 0.55. */
  carbonToOxygen: number;
  /** Uranium and thorium together. */
  uranium: number;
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
  /** System-wide element ratios against the Sun's, drawn in stage 1 (S16-3). */
  elements: ElementMix;
  /**
   * A star that has left the main sequence: today's values (S16b-10, S16b-11 in
   * planning/sprint-16b.md). Mass, luminosity, radius and temperature above stay the
   * main-sequence star's, which is what stages 2 to 5 read.
   */
  late?: LateStar;
  /** A wide companion star (S16b-2). */
  companion?: CompanionFacts;
}

/** A wide binary's second star, as stage 1 drew it (S16b-2 in planning/sprint-16b.md). */
export interface CompanionFacts {
  /** 'gen-companion'. */
  id: BodyId;
  /** "<star> B". */
  name: string;
  type: StarType;
  /** Solar masses. */
  mass: number;
  /** Relative to the Sun's. */
  luminosity: number;
  /** Solar radii. */
  radius: number;
  /** K. */
  temperature: number;
  /** Orbit about the main star, AU and rad, relative to the disk's (the map's) plane. */
  a: number;
  e: number;
  i: number;
  node: number;
  periapsis: number;
  meanAnomaly: number;
  /** AU: Holman & Wiegert's critical semi-major axis round the main star (S16b-6). */
  stableLimit: number;
}

/** A star past the main sequence, today (S16b-12 in planning/sprint-16b.md). */
export interface LateStar {
  phase: StarPhase;
  /** Years after collapse when it left the main sequence. */
  turnoff: number;
  /** Today's values; `StarFacts`' own stay the main-sequence star's (S16b-11). */
  luminosity: number;
  /** Solar radii. */
  radius: number;
  /** K. */
  temperature: number;
  /** Solar masses. */
  mass: number;
}

/** A planet's rings and how they came to be (S16b-20, S16b-21 in planning/sprint-16b.md). */
export interface RingFacts extends Rings {
  planetId: BodyId;
  origin: 'torn-moon' | 'debris' | 'dust';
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
  /** The present-day kind (a stripped sub-Neptune is 'rocky' or 'icy'; S15-33). */
  kind: PlanetKind;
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
  /** Hydrogen held at the end, as a share of the mass (S15-14): a giant's gas share too. */
  envelope: number;
  /** The present-day world, as on the body (S15-31). */
  world: WorldFacts;
  /** A runaway greenhouse boiled its seas at some time (S15-21), for the statistics (S15-39). */
  runaway: boolean;
  /** Its deposits, as on the body (S16-9); empty for a giant. */
  deposits: Deposit[];
}

/** How a moon came to its planet (S14-9 to S14-12): from the planet's disk, or by capture or a giant impact. */
export type MoonOrigin = 'disk' | 'capture' | 'impact';

/** Where a small body belongs (S14-15 to S14-17). A stray left the inner belt. */
export type SmallBodyGroup = 'inner-belt' | 'outer-belt' | 'stray' | 'comet';

/** A moon as the generator made it. */
export interface MoonFacts {
  id: BodyId;
  /** "Tavira III a" (S14-24). */
  name: string;
  planetId: BodyId;
  origin: MoonOrigin;
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** km. */
  radius: number;
  /** Planet radii. */
  a: number;
  /** Moons above the major-body mass only (S15-2), as on the body. */
  world?: WorldFacts;
  /** Its deposits, as on the body (S16-9). */
  deposits: Deposit[];
  /**
   * A resonant chain (S16c-6 in planning/sprint-16c.md): its place in the planet's chain (0 for the
   * innermost member), its period ratio to the moon inside it (`[2, 1]` for 2 : 1; `[1, 1]` for the
   * innermost), and, for a chain that broke, when (years after collapse). Absent for a moon in none.
   */
  chain?: { place: number; ratio: [number, number]; brokenAt?: number };
  /** The forced eccentricity a chain keeps up (S16c-12); absent outside a chain. */
  forcedE?: number;
}

/** A belt body, stray or comet as the generator made it. */
export interface SmallBodyFacts {
  id: BodyId;
  /** "Tavira A-1", or "Tavira C-1" for a comet (S14-24). */
  name: string;
  group: SmallBodyGroup;
  class: 'asteroid' | 'dwarf-planet' | 'comet';
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** km. */
  radius: number;
  /** AU. */
  a: number;
  e: number;
  /** How far it melted (S15-30). */
  melt: Melt;
  /** A melted body's iron core, its mantle knocked off: an iron-rich asteroid (S15-30). */
  brokenCore: boolean;
  /** Its deposits, as on the body (S16-9). */
  deposits: Deposit[];
}

/** A belt's edges (S14-15, S14-16). */
export interface BeltFacts {
  group: 'inner-belt' | 'outer-belt';
  /** AU. */
  inner: number;
  /** AU. */
  outer: number;
  /**
   * The `Belt` the conversion puts on the system, distances in km there (S16b-16 in
   * planning/sprint-16b.md). Filled by stage 6's `beltStep`; absent before it, and for a belt
   * with no named bodies, which has no `Belt`.
   */
  population?: Omit<Belt, 'id' | 'name' | 'parentId' | 'inner' | 'outer'>;
}

/**
 * Small bodies outside the belts (step 16e of sprint 16c, `evolution/background.ts`): the
 * `BackgroundGroup` the conversion puts on the system, distances in km there. Here they are in AU.
 */
export type BackgroundFacts = Omit<BackgroundGroup, 'id' | 'parentId'>;

/** The facts sprint 14's browser will list (S13-1). */
/**
 * Heat flowing out of a body's interior today, per area, relative to Earth's (S16b-68): `total`, and
 * the part of it from tides.
 */
export interface InteriorHeat {
  total: number;
  tidal: number;
}

/** How far life has come in an ocean under ice (S16c-34): nothing there makes oxygen. */
export type LifeUnderIce = 'none' | 'simple' | 'complex' | 'sentient';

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
  counts: {
    planets: number;
    gasGiants: number;
    iceGiants: number;
    removed: number;
    moons: number;
    asteroids: number;
    dwarfPlanets: number;
    comets: number;
  };
  /** Outward from the star, so `planets[k]` is numeral k + 1. */
  planets: PlanetFacts[];
  /** By planet, then outward. */
  moons: MoonFacts[];
  belts: BeltFacts[];
  /** Drifters, then Trojans outward, then the scattered bodies (step 16e of sprint 16c). */
  background: BackgroundFacts[];
  /** The A numbers in order, then the C numbers (S14-24). */
  smallBodies: SmallBodyFacts[];
  /**
   * Stage 6's results that aren't on a Body, by body: how far life has come under its ice, or
   * its hydrogen, today (S15-27, S16c-34; step 16d of sprint 16c), and when
   * surface life ended on a world that had it (for the rows' `livedOnce`, S16-1). Only bodies with
   * either are listed.
   */
  hidden: Record<BodyId, { lifeUnderIce: LifeUnderIce; lifeEnded?: number }>;
  /** Interior heat by body, for each stepped planet and moon but the giants (S16b-68). */
  heat: Record<BodyId, InteriorHeat>;
  /** Planets' rings, outward (S16b-20 in planning/sprint-16b.md). */
  rings: RingFacts[];
  /**
   * Planets, their moons and small bodies swallowed by a red giant, with the time (S16b-13) and the
   * orbit each had before, AU from the star (a moon's is its planet's).
   */
  swallowed: { id: BodyId; name: string; role: SwallowedBody['role']; a: number; time: number }[];
  /** Bodies frozen at turnoff with liquid water since, boiled or not: a red giant's thaw (S16b-15, S16c-47). */
  thawed: BodyId[];
  /** The planet whose orbit the companion stretched, if any (S16b-8). */
  kozai?: BodyId;
  /** Each giant's resonant chain of moons, inside out (S16c-6 in planning/sprint-16c.md). */
  chains: { planetId: BodyId; moonIds: BodyId[] }[];
  /** How hard the system was bombarded, and its late spike (S16c-36). */
  bombardment: SystemRate;
  /** Embryos' blows to planets that are still there (S16c-38), by planet outward. */
  giantImpacts: (GiantImpact & { id: BodyId })[];
  /** Every dated episode of stage 6, oldest first (S16c-23). */
  episodes: EpisodeFacts[];
}

/** The kinds of dated episode (S16c-25, S16c-26). */
export type EpisodeKind = 'snowball' | 'overturn';

/** One dated episode on a body (S16c-23): years after collapse; no `end` while still going on. */
export interface EpisodeFacts {
  bodyId: BodyId;
  kind: EpisodeKind;
  start: number;
  end?: number;
}

// ---- Private to generation/systems/ (S13-5) ----------------------------------------------------

export type Ingredient = 'iron' | 'rock' | 'water' | 'ices' | 'gas';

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

/** A body a red giant swallowed (S16b-13): a planet, one of its moons, or a small body. */
export interface SwallowedBody {
  id: BodyId;
  role: 'planet' | 'moon' | 'small-body';
  /** A moon's planet. */
  planetId?: BodyId;
  /** A small body's group. */
  group?: SmallBodyGroup;
  /** AU from the star, before the orbits widened (a moon's planet's). */
  a: number;
  /** Years after collapse. */
  time: number;
}

/**
 * How hard a system is bombarded (S16c-36), each relative to the Solar System's: what building the
 * planets left over, and today's asteroids and comets.
 */
export interface SystemRate {
  leftovers: number;
  asteroids: number;
  comets: number;
  /**
   * The late spike, in a system with a giant: when the giants' orbits went unstable (years after the
   * collapse) and what it brings the Moon's place, craters ≥ 1 km per km².
   */
  spike?: { time: number; craters: number };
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

/** An embryo's blow to a planet (S16c-38), for its moon (S16c-44) and what it leaves (S16c-29). */
export interface GiantImpact {
  /** Years after the collapse. */
  time: number;
  /** The impactor's mass, as a share of the planet's. */
  share: number;
  /** What it left (S16c-29, `giantImpacts.ts`). */
  outcome?: ImpactOutcome;
  /** With `stripped-mantle`: the share of its rock and water the planet lost. */
  stripped?: number;
}

/** What a giant impact left on its planet (S16c-29), the trait of the same name. */
export type ImpactOutcome = 'stripped-mantle' | 'two-faced' | 'knocked-over';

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
