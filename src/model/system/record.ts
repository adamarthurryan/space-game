/**
 * The record of how a generated system was made (S16e-7 in planning/sprint-16e.md): the system-wide
 * summary and every body's history. Plain data, apart from the `BodySystem` it goes with, and not in
 * a save: `app/store/systemRecord.ts` has the current game's. `recordFacts.ts` works things out
 * from it. Only the system generator makes one.
 */

import type {
  AtmosphereGas,
  BackgroundGroup,
  Belt,
  BodyId,
  Deposit,
  Rings,
  StarInfo,
  StarPhase,
  WorldFacts,
} from './body';

/** All the generator worked out about one system. Plain data, so it can be cached and, later, shipped as a file. */
export interface SystemRecord {
  /** As `normaliseSeed` leaves it. */
  seed: string;
  /** `GENERATOR_VERSION` when it was made. */
  generator: number;
  summary: SystemSummary;
  /** Per body, oldest first. Bodies that were removed are kept too. */
  history: Readonly<Record<BodyId, readonly HistoryEntry[]>>;
}

/** One event in a body's history, in plain data: the words are made where it is shown (S13-6). */
export interface HistoryEntry {
  stage: 'cloud' | 'disk' | 'cores' | 'migration' | 'bombardment' | 'evolution';
  /** Years after the cloud's collapse. */
  time: number;
  /**
   * e.g. 'formed', 'became-gas-giant', 'ejected'. For stage 6 (`evolution`), a rule's or a
   * threshold's id, whose line the generator's `ruleText` gives (S15-10, S15-11).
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

/**
 * What was made, system by system: what the system browser lists and its rows are worked out from
 * (S13-1).
 */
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

export type Ingredient = 'iron' | 'rock' | 'water' | 'ices' | 'gas';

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

/**
 * How far an icy body's rock and ice separated (S16c-13): mixed to the surface (Callisto), partly, or
 * a rocky core under a mantle of ice (Ganymede).
 */
export type Layering = 'mixed' | 'partial' | 'layered';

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
  /**
   * Carbon dioxide fallen out of the air onto the ground, frozen or liquid, in the bar it would add
   * to the air (`condense.ts`, step 16b of sprint 16c). It goes back up as the ground warms.
   */
  co2Ground: number;
  /** No air to speak of (under `AIR_TOP` bar in all): a threshold, so its changes are logged. */
  airless: boolean;
  /** The hydrogen envelope, as a share of the mass (sub-Neptunes). */
  envelope: number;
  /** K. */
  surfaceTemperature: number;
  runaway: boolean;
  /** Life (S16c-34), set by `lifeStory` once the body has been stepped: at the surface… */
  life: WorldFacts['life'];
  /** …and in the ocean under the ice. */
  lifeUnderIce: LifeUnderIce;
  /** Years after collapse: when life at the surface last died out. */
  lifeEnded?: number;
  /** Its extinctions, each of which started its clock again (S16c-30). */
  lifeResets: number;
  /** When life that made oxygen last ended: what is in the air then fades. */
  oxygenLostAt?: number;
  /** Large impacts already applied (from `ws.impacts`). */
  impactsApplied: number;
  /** Water ice in polar craters, and under the soil: rolled at the present day (S15-31). */
  polarIce: boolean;
  groundIce: boolean;
  /** Icy bodies only, giants left out (S16c-13): how far rock and ice separated. It only rises. */
  layering?: Layering;
  /**
   * Earth masses lost to space, by ingredient (S16c-5): an icy body's water and ices (S16c-14,
   * S16c-15), and the rock and water of a mantle a giant impact stripped (S16c-29). Empty for most bodies. Read the body's mass, radius, gravity, escape speed, ingredients
   * and `icy` through `bulkOf`, which takes it off. It only grows.
   */
  lost: Partial<Record<Ingredient, number>>;
  /**
   * Years after collapse: when the surface was last renewed (S16c-18), by volcanoes, plates, heated
   * ice, an impact that melted it or weather under air (`resurfacing` in `processes.ts`). The body's
   * formation time until then; the present day's `surfaceAge` is the star's age less this. It only
   * rises.
   */
  renewedAt: number;
  /** Craters of 1 km or more per km² on the surface, no more than `CRATER_CAP` (S16c-37). */
  craters: number;
  /** Years after collapse: when something last made the ground anew, basins and all… */
  clearedAt: number;
  /**
   * …and the craters gathered since that basins are counted by, as `craters` but whatever the air
   * stops and with no cap: those lava would have covered were they as deep as a basin left out
   * (`shownCraters`), and those it has reached at all (`bareCraters`), whose gap is the basins
   * flooded (S16c-39).
   */
  shownCraters: number;
  bareCraters: number;
  /** A magnetic field made in its core (S16c-27)… */
  field: boolean;
  /** …and when the last one died, years after collapse. */
  fieldEnded?: number;
  /**
   * The snowball going on (S16c-25), years after collapse: its start and its drawn end, both 0 when
   * none is; and how many there have been, it included. Read whether one holds by `isSnowball`.
   */
  snowballSince: number;
  snowballUntil: number;
  snowballs: number;
  /** The end of the overturn going on (S16c-26; 0 when none is), and how many there have been. */
  overturnUntil: number;
  overturns: number;
  /** Drawn by duty cycle at the star's age (S16c-24): flood lavas erupting, plumes venting. */
  floodBasalt: boolean;
  plumes: boolean;
}
