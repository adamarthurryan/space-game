/**
 * Celestial bodies: the body tree, its derived fields, positions and frame changes.
 *
 * Bodies are on rails: each body's orbit is a set of mean elements relative to its parent
 * (decision S1-5). Every body frame is non-rotating and parallel to the world frame (S1-1), so a
 * change of frame is a translation. States are moved between frames through the lowest common
 * ancestor, never through the Sun unless that is the common ancestor (S1-11), to keep precision
 * at docking scale.
 *
 * `major`, `soiRadius` and `childIds` are derived once by `buildBodySystem` and stored as plain
 * data (S1-10). A `BodySystem` is plain data: it survives a JSON round trip.
 */

import {
  DEPOSIT_BANDS,
  rawMaterials,
  type RawMaterialId,
} from '../../foundation/content/materials';
import { G, wrapTwoPi } from '../../foundation/math/units';
import type { Vec3 } from '../../foundation/math/vec3';
import type { MeanElements, ReferencePlane, StateVector } from '../../foundation/orbital/elements';
import { addState, planePole, subState } from '../../foundation/orbital/frames';
import { meanPositionInto, stateFromMeanElements } from '../../foundation/orbital/propagate';
import { hillAtPeriapsis, laplaceSoiRadius } from '../../foundation/orbital/soi';

export type BodyId = string; // 'sun', 'earth', 'moon', …
export type BodyClass = 'star' | 'planet' | 'dwarf-planet' | 'moon' | 'asteroid' | 'comet';

/** Spin axis and prime meridian (S1-16). Plain data. */
export interface BodyRotation {
  /** The equator's pole: RA and Dec at J2000, ICRF. The equator is the plane. */
  pole: ReferencePlane;
  /** Prime meridian angle W at t = 0, rad. */
  w0: number;
  /** rad/s; negative for retrograde rotators. */
  wRate: number;
}

/** What a star is like, for the map, the inspector and later solar power (S13-8). Plain data. */
export interface StarInfo {
  type: 'M' | 'K' | 'G' | 'F';
  /** Relative to the Sun's. */
  luminosity: number;
  /** Surface temperature, K. */
  temperature: number;
  /** Absent on the main sequence (S16b-12 in planning/sprint-16b.md). */
  phase?: StarPhase;
}

export const STAR_TYPES: readonly StarInfo['type'][] = ['M', 'K', 'G', 'F'];

/** A star that has left the main sequence (S16b-12). */
export type StarPhase = 'subgiant' | 'red-giant';

export const STAR_PHASES: readonly StarPhase[] = ['subgiant', 'red-giant'];

/**
 * A planet's rings, as the generator placed them, or the real giants' (S16b-20 in
 * planning/sprint-16b.md, decision 654). Plain data; render-only in play: nothing in the sim
 * collides with them (S8b-6).
 */
export interface Rings {
  /** km from the planet's centre, in its equatorial plane. inner > radius, outer > inner. */
  inner: number;
  outer: number;
  /** Bright: massive and optically thick (Saturn). Faint: tenuous dust (Jupiter, Neptune). */
  kind: RingKind;
  composition: RingComposition;
  /** kg, an estimate. */
  mass: number;
  /** Typical normal optical depth: ~1 for bright rings, 10⁻⁶ to 10⁻³ for faint ones. */
  opticalDepth: number;
}

export type RingKind = 'bright' | 'faint';
export type RingComposition = 'ice' | 'rock' | 'dust';

export const RING_KINDS: readonly RingKind[] = ['bright', 'faint'];
export const RING_COMPOSITIONS: readonly RingComposition[] = ['ice', 'rock', 'dust'];

/** The largest optical depth validation accepts. */
export const MAX_RING_OPTICAL_DEPTH = 10;

/**
 * A belt: a region of small bodies round a star, beyond its named ones (S16b-16 in
 * planning/sprint-16b.md, decision 654). Plain data.
 */
export interface Belt {
  /** 'gen-belt-inner', 'gen-belt-outer'; 'main-belt', 'kuiper-belt' in the real system. */
  id: string;
  /** "Tavira Belt", "Tavira Outer Belt". */
  name: string;
  kind: BeltKind;
  /** The star it circles. */
  parentId: BodyId;
  /** km: the semi-major axes its bodies span. */
  inner: number;
  outer: number;
  /** The bodies' typical eccentricity and inclination (rad, to the parent's reference plane). */
  eccentricity: number;
  inclination: number;
  /** kg, all bodies together. */
  mass: number;
  /** Bodies larger than 1, 10 and 100 km in radius, the named ones included. */
  counts: { over1km: number; over10km: number; over100km: number };
  /** km: its largest body's radius (a named body, when it has any). */
  largestRadius: number;
  /** Shares of its bodies by number, adding up to 1. */
  composition: Record<BeltClass, number>;
}

export type BeltKind = 'asteroid' | 'kuiper';
export type BeltClass = 'stony' | 'carbonaceous' | 'metal' | 'icy';

export const BELT_KINDS: readonly BeltKind[] = ['asteroid', 'kuiper'];
export const BELT_CLASSES: readonly BeltClass[] = ['stony', 'carbonaceous', 'metal', 'icy'];

/**
 * A background group (step 16e of sprint 16c, decision 676): small bodies outside the belts, as
 * statistics like a belt's. Nothing of it is drawn on the map. Plain data.
 *
 * - `drifters` cross the inner planets' orbits (the Sun's are the near-Earth asteroids).
 * - `trojans` share a giant planet's orbit, 60° ahead of it and behind.
 * - `scattered` are icy bodies the giants have flung about: Centaurs among the planets, and the
 *   scattered disc beyond them.
 */
export interface BackgroundGroup {
  /** 'gen-drifters', 'gen-trojans-gen-p4', 'gen-scattered'; without 'gen-' in the real system. */
  id: string;
  kind: BackgroundKind;
  /** The star it circles. */
  parentId: BodyId;
  /** The planet whose orbit `trojans` share; absent for the others. */
  planetId?: BodyId;
  /** km: the semi-major axes its bodies span. */
  inner: number;
  outer: number;
  /** kg, all bodies together. */
  mass: number;
  /** Bodies larger than 1, 10 and 100 km in radius, the named strays and comets included. */
  counts: { over1km: number; over10km: number; over100km: number };
  /** Of the `scattered` over 1 km, those nearer the star than the last planet; absent for others. */
  amongPlanets?: number;
  /** km: its largest body's radius. */
  largestRadius: number;
  /** Shares of its bodies by number, adding up to 1. */
  composition: Record<BeltClass, number>;
}

export type BackgroundKind = 'drifters' | 'trojans' | 'scattered';

export const BACKGROUND_KINDS: readonly BackgroundKind[] = ['drifters', 'trojans', 'scattered'];

/** How far a belt's composition shares may add up away from 1. */
export const BELT_SHARE_TOLERANCE = 1e-9;

/**
 * How far life at the surface has come, in order (S16c-34 in planning/sprint-16c.md; `sentient` since
 * its step 14c, with no effect in play). Each stage holds what those before it do: compare with
 * `lifeReached`, never with one stage alone.
 */
export type LifeState = 'none' | 'simple' | 'oxygen-making' | 'complex' | 'sentient';
export const LIFE_STATES: readonly LifeState[] = [
  'none',
  'simple',
  'oxygen-making',
  'complex',
  'sentient',
];
/** Whether `life` has come as far as `stage`, or further. */
export const lifeReached = (life: LifeState, stage: LifeState): boolean =>
  LIFE_STATES.indexOf(life) >= LIFE_STATES.indexOf(stage);

/**
 * Where a world's liquid water is today:
 * - `surface`: an ocean, deep enough to cover the ground were it level.
 * - `small-seas`: open water too little for that (step 16b of planning/sprint-16c.md): lakes and
 *   shallow seas in the low ground, in an `arid` or `volcanic` land. Life can live there.
 * - `under-ice`, `under-hydrogen` (Hycean).
 */
export const OCEAN_STATES = [
  'none',
  'small-seas',
  'surface',
  'under-ice',
  'under-hydrogen',
] as const;
export type OceanState = (typeof OCEAN_STATES)[number];

/**
 * A body's present-day surface and air, as the generator left them (S15-3 in
 * planning/sprint-15.md, decision 636). Optional: the real system and moons under the major-body
 * mass have none. Plain data; never changes during play (decision 524).
 */
export interface WorldFacts {
  surface: SurfaceType;
  /**
   * The seed of this world's surface (S16d-10 in planning/sprint-16d.md): a whole number in
   * [0, 2³²). Everything placed by chance on the surface comes from it (`model/surface/`).
   */
  seed: number;
  /** K, mean, at the surface (or at 1 bar for a giant). */
  temperature: number;
  atmosphere: {
    /** bar at the surface; 0 for none. Giants and envelopes: undefined (no surface). */
    pressure?: number;
    /** 'none' for airless bodies; else the largest of `gases`. */
    main: AtmosphereGas;
    /**
     * bar, the notable gases' partial pressures (step 8b of planning/sprint-16c.md): each at least
     * `NOTABLE_GAS_SHARE` of the total and `AIR_TOP_BAR`, the main gas always. They add up to
     * `pressure` but for the gases left out, never past it (`GAS_SUM_TOLERANCE`). Empty for an
     * airless body, and for giants and envelopes, which have no surface pressure to share (their
     * `main` is hydrogen). Oxygen isn't among them: it is `oxygen`.
     */
    gases: Partial<Record<Exclude<AtmosphereGas, 'none'>, number>>;
    /** Oxygen present, made by life, or fading since that life ended (S16c-30); its amount isn't modelled. */
    oxygen: boolean;
  };
  ice: {
    /** An airless world's ice, only in craters near the poles that the sun never reaches. */
    polar: boolean;
    subsurface: boolean;
    global: boolean;
    /**
     * Degrees of latitude the polar caps reach down to, 0 to 90, on a world with seas whose poles are
     * below freezing (S16d-12); it needs no `polar`. Where thin ice lies on a world without seas
     * follows from `water` (`frozenWater` in `model/surface/`).
     */
    capEdge?: number;
  };
  ocean: OceanState;
  /**
   * Salts dissolved in the `ocean`, kg per kg of water (S16e-8 in planning/sprint-16e.md): the Earth's
   * sea holds 0.036. Always with an ocean, absent without one.
   */
  salt?: number;
  /**
   * Water on the surface today, liquid or frozen (S16d-11): always with an `ocean` that is `surface`
   * or `small-seas`; else ice on a rocky world's ground, under `ice.global` or too thin for that. Absent with none, and on an icy body, which is ice itself.
   */
  water?: {
    /** km, as a layer over the whole globe; for a frozen sea, of the water its ice would melt to. */
    depth: number;
    /** The share of the surface it covers, in (0, 1]. */
    cover: number;
  };
  /**
   * What past water left that still shows (S16d-13); absent on a world that never had seas, has some
   * now, is frozen over, or whose ground was made anew since they went.
   */
  dried?: {
    /** The share of the surface the seas once covered at their widest, in (0, 1]. */
    cover: number;
    /** Years since the last of them went. */
    age: number;
  };
  /** Volcanoes active today. */
  volcanic: boolean;
  /**
   * Its magnetic field (S16e-8): with the trait `magnetic-field`, and on every world under hydrogen,
   * which has no traits of its inside. Null without one.
   */
  field: MagneticField | null;
  /**
   * Whether it was once molten all over (S16e-8): null on one that never was, and under hydrogen, where
   * nothing is known of the ground.
   */
  onceMolten: OnceMolten | null;
  /**
   * Surface life today, how far it has come (S16c-34); life under ice is hidden and recorded only in
   * the summary (S15-27).
   */
  life: LifeState;
  /**
   * Years since the surface was last renewed (S16c-18 in planning/sprint-16c.md): 0 for one
   * renewed today, the body's age for an untouched one.
   */
  surfaceAge: number;
  /** The surface's craters (S16c-37 to S16c-39); absent on a body with no surface. */
  cratering?: Cratering;
  /** Facts from the history that the surface type doesn't give, in `WORLD_TRAITS` order (S16c-19). */
  traits: WorldTrait[];
  /** Short processes going on today (S16c-7), in `ONGOING_PROCESSES` order. */
  ongoing: OngoingProcess[];
}

/** A working magnetic field (`WorldFacts.field`, S16e-8 in planning/sprint-16e.md). */
export interface MagneticField {
  /** At the surface, on the magnetic equator, tesla. */
  strength: number;
  /** The magnetic pole, in the body's own frame: its tilt from the spin axis and its longitude, rad. */
  tilt: number;
  longitude: number;
}

/** That a world was once molten all over, a magma ocean (`WorldFacts.onceMolten`, S16e-8). */
export interface OnceMolten {
  /**
   * When its surface last set, years after the cloud's collapse: the star's age on a world molten today.
   * Melt may have lasted far longer under a crust.
   */
  until: number;
}

/** How cratered a surface is (S16c-37): `saturated` as the Moon's highlands, `light` as its youngest seas. */
export type CrateringLevel = 'light' | 'moderate' | 'heavy' | 'saturated';
export const CRATERING_LEVELS: readonly CrateringLevel[] = [
  'light',
  'moderate',
  'heavy',
  'saturated',
];

/** The craters on a surface today. */
export interface Cratering {
  level: CrateringLevel;
  /** Craters of 1 km or more per km² that can be told apart, over the whole surface: 0.034 at most, as on the Moon. */
  density: number;
  /** Impact basins, craters of 300 km or more, on the surface. */
  basins: number;
  /** km across; absent without basins. */
  largestBasin?: number;
  /** How many of the basins lava has flooded. */
  flooded: number;
  /** The dated basins that still show, largest first, `DATED_BASINS` at most (S16d-14). */
  dated: Basin[];
  /** The share of the surface lava has covered since it was last renewed, 0 to 1 (S16d-15). */
  lavaCover: number;
}

/** One dated basin (S16d-14 in planning/sprint-16d.md). */
export interface Basin {
  /** km across. */
  diameter: number;
  /** Years since it was made. */
  age: number;
  /** Lava has filled it. */
  flooded: boolean;
}

/** This many of a body's basins, the largest, are dated (S16c-38). */
export const DATED_BASINS = 3;
/**
 * The widest crater, in radii: Rheasilvia's 500 km on Vesta's 263 (Schenk et al. 2012), the largest
 * known for its body. A harder blow would shatter it.
 */
export const MAX_CRATER_RADII = 1.9;
/** How far, relative, rounding may take a basin past `MAX_CRATER_RADII`. */
export const CRATER_WIDTH_TOLERANCE = 1e-9;

/**
 * What a world's history left that its surface type doesn't say (S16c-19 in
 * planning/sprint-16c.md). The whole list exists from sprint 16c's step 1; values the generator
 * doesn't yet make simply don't appear.
 */
export type WorldTrait =
  // First half of sprint 16c
  /** In a resonant chain of moons today (S16c-6). */
  | 'resonant'
  /** Tidal heat today at least `TIDAL_TRAIT` of Earth's heat flow. */
  | 'tidally-heated'
  /** Was tidally heated, until its chain broke. */
  | 'heated-once'
  /** Icy bodies only: how far rock and ice separated (S16c-13). At most one of the three. */
  | 'layered'
  | 'partly-layered'
  | 'unlayered'
  /** Coatings (S16c-17): dust on the leading side. */
  | 'dark-leading'
  /** The planet's magnetosphere darkening the trailing side. */
  | 'dark-trailing'
  /** Sulfur from a volcanic neighbour. */
  | 'sulfur-stained'
  /** Methane haze (S16c-16). */
  | 'hazy'
  /** An eccentric orbit or a large tilt without thick air (S16c-21). */
  | 'extreme-seasons'
  /** Ice that melted under a swollen star (S16c-15). */
  | 'thawed'
  /** Lost at least half its ice: rock showing (S16c-14). */
  | 'ice-stripped'
  // Second half
  /** A giant impact stripped much of its rock (S16c-29). */
  | 'stripped-mantle'
  /** A giant impact left one hemisphere's crust thinner. */
  | 'two-faced'
  /** A giant impact re-drew its tilt. */
  | 'knocked-over'
  /** A tilt that wanders, with no large moon to steady it (S16c-28). */
  | 'chaotic-tilt'
  /** Froze over once and thawed again (S16c-25). */
  | 'snowball-past'
  /** Its whole surface was overturned once (S16c-26). */
  | 'overturned'
  /** A magnetic field today, or one that has died (S16c-27). At most one of the two. */
  | 'magnetic-field'
  | 'dead-field'
  /** Its ocean breaks out through its ice (S16c-45). */
  | 'cryovolcanic'
  /** Seas for at least 100 million years, and none on its surface today (S16c-46). */
  | 'once-wet'
  /** Life on its surface was set back by a mass extinction, and lived on (S16c-30). */
  | 'life-reset';

export const WORLD_TRAITS: readonly WorldTrait[] = [
  'resonant',
  'tidally-heated',
  'heated-once',
  'layered',
  'partly-layered',
  'unlayered',
  'dark-leading',
  'dark-trailing',
  'sulfur-stained',
  'hazy',
  'extreme-seasons',
  'thawed',
  'ice-stripped',
  'stripped-mantle',
  'two-faced',
  'knocked-over',
  'chaotic-tilt',
  'snowball-past',
  'overturned',
  'magnetic-field',
  'dead-field',
  'cryovolcanic',
  'once-wet',
  'life-reset',
];

/**
 * A short process going on today (S16c-7 in planning/sprint-16c.md): a fixed fact of the present
 * day, since a run lasts years and these take millions of years (decision 524).
 */
export type OngoingProcess =
  // First half of sprint 16c
  /** Ice turning to vapour in a vacuum (S16c-14), rate-based. */
  | 'ice-vaporising'
  /** An ocean boiling away, or steam escaping (S16c-15), rate-based. */
  | 'water-escaping'
  /** A sub-Neptune losing its hydrogen, rate-based. */
  | 'envelope-escaping'
  /** Methane being resupplied from the interior (S16c-16), by duty cycle. */
  | 'methane-outgassing'
  // Second half
  /** Impacts at over ten times the Moon's rate today: a young system, or one just upset (S16c-40). */
  | 'heavy-bombardment'
  /** Dated episodes (S16c-25, S16c-26). */
  | 'snowball'
  | 'overturn'
  /** By duty cycle (S16c-24). */
  | 'flood-basalt'
  /** Water jets from an ocean under the ice (S16c-45). */
  | 'plumes'
  /** Oxygen in the air after the life that made it has ended (S16c-30). */
  | 'oxygen-fading';

export const ONGOING_PROCESSES: readonly OngoingProcess[] = [
  'ice-vaporising',
  'water-escaping',
  'envelope-escaping',
  'methane-outgassing',
  'heavy-bombardment',
  'snowball',
  'overturn',
  'flood-basalt',
  'plumes',
  'oxygen-fading',
];

export type SurfaceType =
  /** A giant, or a sub-Neptune's envelope: no surface to see. */
  | 'gaseous'
  /** A lava world. */
  | 'molten'
  /** Young plains, active or recent volcanism. */
  | 'volcanic'
  /** Old, airless rock. */
  | 'cratered'
  /** Rock under air, with no open water. */
  | 'desert'
  /**
   * Rock under air with small seas: liquid water, but too little to count as an ocean. Researchers call
   * it a "land planet" (Abe et al. 2011, Astrobiology 11, 443). Step 16d of sprint 16c.
   */
  | 'arid'
  /** Mostly liquid water at the surface. */
  | 'ocean'
  /** Oceans and land. */
  | 'continental'
  /**
   * A frozen surface, perhaps over an ocean: young, renewed in the last `OLD_ICE_AGE` (heated ice,
   * geysers, fresh frost).
   */
  | 'icy'
  /** Frozen and old: dark, cratered ice (Callisto). New in sprint 16c (S16c-4). */
  | 'cratered-ice'
  /** An ocean under a hydrogen atmosphere. */
  | 'hycean';

export const SURFACE_TYPES: readonly SurfaceType[] = [
  'gaseous',
  'molten',
  'volcanic',
  'cratered',
  'desert',
  'arid',
  'ocean',
  'continental',
  'icy',
  'cratered-ice',
  'hycean',
];

export type AtmosphereGas =
  'none' | 'hydrogen' | 'carbon-dioxide' | 'nitrogen' | 'methane' | 'water' | 'rock-vapour';

export const ATMOSPHERE_GASES: readonly AtmosphereGas[] = [
  'none',
  'hydrogen',
  'carbon-dioxide',
  'nitrogen',
  'methane',
  'water',
  'rock-vapour',
];

/** A gas under this share of a world's air isn't listed in its `gases` (the main gas always is). */
export const NOTABLE_GAS_SHARE = 0.01;
/** bar: nor is one under this, the top of an atmosphere (the generator's `AIR_TOP`). */
export const AIR_TOP_BAR = 1e-6;
/** How far, relative, a world's `gases` may add up past its `pressure`. */
export const GAS_SUM_TOLERANCE = 1e-9;

export type DepositGrade = 'bulk' | 'lean' | 'rich';

/**
 * What kind of geological setting holds a deposit, not where it is (S16-10 in
 * planning/sprint-16.md).
 */
export type DepositSetting =
  /** The whole small body is the ore: a metal asteroid, a comet's ice. */
  | 'body'
  /** In the surface rock, regional. */
  | 'crust'
  /** In later lava plains (light metals, nickel sulfides). */
  | 'lava-plains'
  /** In or round a large impact crater. */
  | 'crater'
  /** In cold polar craters. */
  | 'polar'
  /** Under the soil of a once-wet, now cold body. */
  | 'subsoil'
  /** In the beds of vanished seas and lakes. */
  | 'basin'
  /** Frozen on the surface. */
  | 'surface-ice'
  /** As air. */
  | 'atmosphere'
  /** In an ocean under ice. */
  | 'brine'
  /** In living seas (S16c-31). */
  | 'ocean';

export const DEPOSIT_SETTINGS: readonly DepositSetting[] = [
  'body',
  'crust',
  'lava-plains',
  'crater',
  'polar',
  'subsoil',
  'basin',
  'surface-ice',
  'atmosphere',
  'brine',
  'ocean',
];

/**
 * One deposit, as the generator placed it (S16-9): a kind of deposit in one setting on one body,
 * not a single ore body (S16-18). Plain data; never changes during play (decision 524): the
 * economy will record what is mined, keyed by body.
 */
export interface Deposit {
  material: RawMaterialId;
  grade: DepositGrade;
  /**
   * The hidden exact number behind the grade (decision 618): a mass share in (0, 1], inside the
   * grade's band in `DEPOSIT_BANDS` (or its rule's narrower one). Surveys narrow it down (sprint 20).
   */
  concentration: number;
  /** Tonnes of ore within reach: a whole small body, or a regional estimate (S16-13). */
  tonnes: number;
  /**
   * Hidden, and shown nowhere, as `concentration` is for the player (S16c-35): the share of its
   * setting that holds it, in (0, 1], so the smaller, the harder it is to find (sprints 19 and 20).
   * Already in `tonnes`. 1 where it is everywhere, as air and bulk rock are.
   */
  rarity: number;
  setting: DepositSetting;
  /** The deposit rule that placed it, e.g. 'rich-uranium' (S16-11). */
  rule: string;
}

/** The inputs a generator supplies. */
export interface BodyInput {
  id: BodyId;
  name: string;
  class: BodyClass;
  /** null only for the root. */
  parentId: BodyId | null;
  /** GM, km³/s² (S1-9). */
  mu: number;
  /** Mean radius, km. */
  radius: number;
  /** Height above `radius` at which an impact happens (sprint 3), km; 0 if none. */
  atmosphereHeight: number;
  /** Relative to the parent; absent only for the root. */
  orbit?: MeanElements;
  /** Absent if the IAU gives no rotation elements. */
  rotation?: BodyRotation;
  /** Stars only; absent for other bodies. */
  star?: StarInfo;
  /** Generated planets and large moons only (S15-3); absent for the real system. */
  world?: WorldFacts;
  /**
   * Generated bodies only; the real system has none (S16-9). Ordered as `RAW_MATERIAL_IDS`, then
   * by grade (rich first), then size.
   */
  deposits?: Deposit[];
  /** Planets only, generated or real (S16b-20). */
  rings?: Rings;
}

/** A body in the system. Plain data. */
export interface Body extends BodyInput {
  // Derived by buildBodySystem (S1-10):
  /** Mass ≥ MAJOR_MASS_THRESHOLD_KG; the root is always major. */
  major: boolean;
  /** Major non-root bodies only. */
  soiRadius?: number;
  /** Ordered by semi-major axis. */
  childIds: BodyId[];
}

export interface BodySystem {
  /** TDB Julian date of t = 0 (S1-2). */
  epochJd: number;
  rootId: BodyId;
  bodies: Record<BodyId, Body>;
  /** Absent or [] when there are none (S16b-16). Ordered outward. */
  belts?: Belt[];
  /** Small bodies outside the belts (step 16e of sprint 16c). Absent or [] when there are none. */
  background?: BackgroundGroup[];
}

/** Bodies at least this massive are major and have an SOI (S1-8). */
export const MAJOR_MASS_THRESHOLD_KG = 1e19;

// ---- Building and validation ----------------------------------------------------------------

/**
 * A deep copy of plain data (objects, arrays and primitives, as a body's inputs are): what
 * `structuredClone` gives for it, several times faster for small objects.
 */
function copyPlain<T>(x: T): T {
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) return x.map(copyPlain) as T;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(x)) out[key] = copyPlain((x as Record<string, unknown>)[key]);
  return out as T;
}

/**
 * Derives `major`, `soiRadius` and `childIds`, then validates. Throws listing every error.
 * `belts` and `background`, when given, are copied onto the system (S16b-16, step 16e of sprint 16c);
 * without them it has neither key.
 *
 * A body's SOI is Laplace's, but a non-root star's is capped at its Hill radius at periapsis,
 * where Laplace's formula fails for masses alike (S16b-1 in planning/sprint-16b.md, decision 651).
 * Only non-root stars are capped, so every other body's SOI is Laplace's to the last bit.
 */
export function buildBodySystem(
  epochJd: number,
  inputs: readonly BodyInput[],
  belts?: readonly Belt[],
  background?: readonly BackgroundGroup[],
): BodySystem {
  const bodies: Record<BodyId, Body> = {};
  for (const input of inputs) {
    const body: Body = { ...copyPlain(input), major: false, childIds: [] };
    body.major = input.parentId === null || input.mu / G >= MAJOR_MASS_THRESHOLD_KG;
    bodies[input.id] = body;
  }

  for (const body of Object.values(bodies)) {
    const parent = body.parentId === null ? undefined : bodies[body.parentId];
    if (!parent) continue;
    parent.childIds.push(body.id);
    if (body.major && body.orbit) {
      const { a, e } = body.orbit;
      const laplace = laplaceSoiRadius(a, body.mu, parent.mu);
      body.soiRadius =
        body.class === 'star'
          ? Math.min(laplace, hillAtPeriapsis(a, e, body.mu, parent.mu))
          : laplace;
    }
  }

  const semiMajor = (id: BodyId) => bodies[id]?.orbit?.a ?? 0;
  for (const body of Object.values(bodies)) {
    body.childIds.sort((a, b) => semiMajor(a) - semiMajor(b) || (a < b ? -1 : a > b ? 1 : 0));
  }

  const roots = inputs.filter((b) => b.parentId === null);
  const sys: BodySystem = { epochJd, rootId: roots[0]?.id ?? '', bodies };
  if (belts) sys.belts = belts.map(copyPlain);
  if (background) sys.background = background.map(copyPlain);
  const errors = validateBodySystem(sys);
  if (errors.length > 0) {
    throw new Error(`Invalid body system:\n- ${errors.join('\n- ')}`);
  }
  return sys;
}

/** Returns the problems found; [] if valid. */
export function validateBodySystem(sys: BodySystem): string[] {
  const errors: string[] = [];
  const { bodies } = sys;
  const all = Object.entries(bodies);

  const roots = all.filter(([, b]) => b.parentId === null).map(([, b]) => b);
  if (roots.length !== 1) {
    errors.push(
      `expected exactly one root, found ${roots.length}: ${roots.map((b) => b.id).join(', ')}`,
    );
  }
  for (const root of roots) {
    if (root.class !== 'star') errors.push(`root ${root.id} is a ${root.class}, not a star`);
  }
  if (!bodies[sys.rootId] || bodies[sys.rootId]?.parentId !== null) {
    errors.push(`rootId ${sys.rootId} is not a root body`);
  }

  for (const [key, b] of all) {
    const name = b.id;
    if (key !== b.id) errors.push(`key ${key} holds body ${b.id}`);
    if (!(b.mu > 0)) errors.push(`${name}: mu must be positive, got ${b.mu}`);
    if (!(b.radius > 0)) errors.push(`${name}: radius must be positive, got ${b.radius}`);
    if (!(b.atmosphereHeight >= 0)) {
      errors.push(`${name}: atmosphereHeight must be ≥ 0, got ${b.atmosphereHeight}`);
    }

    if (b.star) {
      const { type, luminosity, temperature } = b.star;
      if (b.class !== 'star') errors.push(`${name}: has star info but is a ${b.class}`);
      if (!STAR_TYPES.includes(type)) errors.push(`${name}: unknown star type ${type}`);
      if (!(luminosity > 0 && Number.isFinite(luminosity))) {
        errors.push(`${name}: star luminosity must be positive and finite, got ${luminosity}`);
      }
      if (!(temperature > 0 && Number.isFinite(temperature))) {
        errors.push(`${name}: star temperature must be positive and finite, got ${temperature}`);
      }
      const { phase } = b.star;
      if (phase !== undefined && !STAR_PHASES.includes(phase)) {
        errors.push(`${name}: unknown star phase ${phase}`);
      }
    }

    // A non-root star (a wide companion) circles the root and says what it is (S16b-1).
    if (b.class === 'star' && b.parentId !== null) {
      if (b.parentId !== sys.rootId) {
        errors.push(`${name}: a star must orbit the root ${sys.rootId}, not ${b.parentId}`);
      }
      if (!b.star) errors.push(`${name}: a non-root star has no star info`);
    }

    if (b.world) errors.push(...worldProblems(name, b));
    if (b.deposits) errors.push(...depositProblems(name, b.deposits));
    if (b.rings) errors.push(...ringProblems(name, b, bodies));

    const isRoot = b.parentId === null;
    if (isRoot && b.orbit) errors.push(`${name}: the root has an orbit`);
    if (!isRoot && !b.orbit) errors.push(`${name}: has no orbit`);

    const parent = b.parentId === null ? undefined : bodies[b.parentId];
    if (!isRoot && !parent) errors.push(`${name}: parent ${b.parentId} does not exist`);

    // Reaches the root, without a cycle.
    if (!isRoot && parent) {
      const seen = new Set<BodyId>([b.id]);
      let cur: Body | undefined = parent;
      while (cur && cur.parentId !== null) {
        if (seen.has(cur.id)) {
          errors.push(`${name}: its ancestors form a cycle through ${cur.id}`);
          break;
        }
        seen.add(cur.id);
        cur = bodies[cur.parentId];
      }
      if (!cur) errors.push(`${name}: does not reach the root`);
    }

    const o = b.orbit;
    if (o) {
      if (!(o.e >= 0 && o.e < 1)) errors.push(`${name}: e must be in [0, 1), got ${o.e}`);
      if (!(o.a > 0)) errors.push(`${name}: a must be positive, got ${o.a}`);
      // n < 0 is allowed: a fitted apsidal rate can exceed the mean longitude rate (S1-18).
      if (!(o.meanMotion !== 0 && Number.isFinite(o.meanMotion))) {
        errors.push(`${name}: n must be finite and non-zero, got ${o.meanMotion}`);
      }
      if (parent) {
        const pe = o.a * (1 - o.e);
        const ap = o.a * (1 + o.e);
        const floor = parent.radius + parent.atmosphereHeight;
        if (!(pe > floor)) {
          errors.push(`${name}: periapsis ${pe} km is inside ${parent.id} (${floor} km)`);
        }
        if (parent.parentId !== null) {
          const soi = soiRadiusOf(parent);
          if (!(ap < soi)) {
            errors.push(
              `${name}: apoapsis ${ap} km is outside the SOI of ${parent.id} (${soi} km)`,
            );
          }
        }
      }
    }

    if (b.major && !isRoot && !(b.soiRadius !== undefined && b.soiRadius > b.radius)) {
      errors.push(`${name}: SOI radius ${b.soiRadius} km is not above its radius ${b.radius} km`);
    }

    // childIds match the parent links.
    const expected = all
      .filter(([, c]) => c.parentId === b.id)
      .map(([k]) => k)
      .sort();
    const actual = [...b.childIds].sort();
    if (expected.length !== actual.length || expected.some((id, k) => id !== actual[k])) {
      errors.push(`${name}: childIds [${actual.join(', ')}] ≠ children [${expected.join(', ')}]`);
    }
  }
  if (sys.belts !== undefined) errors.push(...beltProblems(sys));
  if (sys.background !== undefined) errors.push(...backgroundProblems(sys));
  return errors;
}

/** What is wrong with a body's rings (S16b-20); [] if nothing. */
function ringProblems(name: string, b: Body, bodies: Record<BodyId, Body>): string[] {
  const r = b.rings!;
  const errors: string[] = [];
  if (b.class !== 'planet') errors.push(`${name}: only a planet has rings, not a ${b.class}`);
  if (!(r.inner > b.radius && Number.isFinite(r.inner))) {
    errors.push(`${name}: rings' inner edge ${r.inner} km must be above its radius ${b.radius} km`);
  }
  if (!(r.outer > r.inner && Number.isFinite(r.outer))) {
    errors.push(`${name}: rings' outer edge ${r.outer} km must be beyond the inner ${r.inner} km`);
  }
  if (!(r.mass > 0 && Number.isFinite(r.mass))) {
    errors.push(`${name}: rings' mass must be positive and finite, got ${r.mass}`);
  }
  if (!(r.opticalDepth > 0 && r.opticalDepth <= MAX_RING_OPTICAL_DEPTH)) {
    errors.push(
      `${name}: rings' optical depth must be in (0, ${MAX_RING_OPTICAL_DEPTH}], got ${r.opticalDepth}`,
    );
  }
  if (!RING_KINDS.includes(r.kind)) errors.push(`${name}: unknown ring kind ${r.kind}`);
  if (!RING_COMPOSITIONS.includes(r.composition)) {
    errors.push(`${name}: unknown ring composition ${r.composition}`);
  }
  for (const id of b.childIds) {
    const moon = bodies[id];
    if (!moon?.major || !moon.orbit) continue;
    const pe = moon.orbit.a * (1 - moon.orbit.e);
    if (!(r.outer < pe)) {
      errors.push(`${name}: rings reach ${r.outer} km, past ${id}'s periapsis ${pe} km`);
    }
  }
  return errors;
}

/** What is wrong with a belt's or a background group's place, mass, sizes or kinds; [] if nothing. */
function populationProblems(
  sys: BodySystem,
  at: string,
  p: Omit<Belt, 'id' | 'name' | 'kind' | 'eccentricity' | 'inclination'>,
): string[] {
  const errors: string[] = [];
  const parent = sys.bodies[p.parentId];
  if (!parent) errors.push(`${at}: parent ${p.parentId} does not exist`);
  else if (parent.class !== 'star') errors.push(`${at}: parent ${p.parentId} is not a star`);
  if (!(p.inner > 0 && p.outer > p.inner && Number.isFinite(p.outer))) {
    errors.push(`${at}: needs 0 < inner < outer, got ${p.inner} and ${p.outer} km`);
  }
  if (!(p.mass > 0 && Number.isFinite(p.mass))) {
    errors.push(`${at}: mass must be positive and finite, got ${p.mass}`);
  }
  if (!(p.largestRadius > 0 && Number.isFinite(p.largestRadius))) {
    errors.push(`${at}: largest radius must be positive and finite, got ${p.largestRadius}`);
  }
  const c = p.counts ?? {};
  const counts = [c.over1km, c.over10km, c.over100km];
  if (!counts.every((n) => Number.isInteger(n) && n >= 0)) {
    errors.push(`${at}: counts must be whole and ≥ 0, got ${counts.join(', ')}`);
  } else {
    if (!(c.over1km >= c.over10km && c.over10km >= c.over100km)) {
      errors.push(`${at}: counts must fall with size, got ${counts.join(', ')}`);
    }
    if (c.over100km >= 1 && !(p.largestRadius > 100)) {
      errors.push(
        `${at}: ${c.over100km} bodies over 100 km, but its largest is ${p.largestRadius} km`,
      );
    }
  }
  const shares = BELT_CLASSES.map((cls) => p.composition?.[cls]);
  const extra = Object.keys(p.composition ?? {}).filter(
    (cls) => !BELT_CLASSES.includes(cls as BeltClass),
  );
  if (extra.length > 0) errors.push(`${at}: unknown classes ${extra.join(', ')}`);
  if (!shares.every((x) => typeof x === 'number' && x >= 0 && Number.isFinite(x))) {
    errors.push(`${at}: composition shares must be ≥ 0, got ${shares.join(', ')}`);
  } else {
    const sum = (shares as number[]).reduce((t, x) => t + x, 0);
    if (!(Math.abs(sum - 1) <= BELT_SHARE_TOLERANCE)) {
      errors.push(`${at}: composition shares add up to ${sum}, not 1`);
    }
  }
  return errors;
}

/** What is wrong with a system's background groups (step 16e of sprint 16c); [] if nothing. */
function backgroundProblems(sys: BodySystem): string[] {
  const errors: string[] = [];
  if (!Array.isArray(sys.background)) return ['background must be a list'];
  const seen = new Set<string>();
  sys.background.forEach((group, k) => {
    const at = `background ${typeof group.id === 'string' && group.id ? group.id : k}`;
    if (!(typeof group.id === 'string' && group.id.length > 0)) errors.push(`${at}: has no id`);
    else if (seen.has(group.id)) errors.push(`${at}: the id is used twice`);
    seen.add(group.id);
    if (!BACKGROUND_KINDS.includes(group.kind)) errors.push(`${at}: unknown kind ${group.kind}`);
    errors.push(...populationProblems(sys, at, group));
    const { planetId, amongPlanets, counts } = group;
    if ((group.kind === 'trojans') !== (planetId !== undefined)) {
      errors.push(`${at}: only trojans have a planet, and always`);
    } else if (planetId !== undefined && sys.bodies[planetId]?.class !== 'planet') {
      errors.push(`${at}: ${planetId} is not a planet`);
    }
    if (
      amongPlanets !== undefined &&
      !(Number.isInteger(amongPlanets) && amongPlanets >= 0 && amongPlanets <= counts?.over1km)
    ) {
      errors.push(`${at}: ${amongPlanets} among the planets, of ${counts?.over1km}`);
    }
  });
  return errors;
}

/** What is wrong with a system's belts (S16b-16); [] if nothing. */
function beltProblems(sys: BodySystem): string[] {
  const errors: string[] = [];
  if (!Array.isArray(sys.belts)) return ['belts must be a list'];
  const seen = new Set<string>();
  sys.belts.forEach((belt, k) => {
    const at = `belt ${typeof belt.id === 'string' && belt.id ? belt.id : k}`;
    if (!(typeof belt.id === 'string' && belt.id.length > 0)) errors.push(`${at}: has no id`);
    else if (seen.has(belt.id)) errors.push(`${at}: the id is used twice`);
    seen.add(belt.id);
    if (!(typeof belt.name === 'string' && belt.name.length > 0)) errors.push(`${at}: has no name`);
    if (!BELT_KINDS.includes(belt.kind)) errors.push(`${at}: unknown kind ${belt.kind}`);
    errors.push(...populationProblems(sys, at, belt));
    if (!(belt.eccentricity >= 0 && belt.eccentricity < 1)) {
      errors.push(`${at}: eccentricity must be in [0, 1), got ${belt.eccentricity}`);
    }
    if (!(belt.inclination >= 0 && belt.inclination <= Math.PI)) {
      errors.push(`${at}: inclination must be in [0, π], got ${belt.inclination}`);
    }
  });
  return errors;
}

/**
 * What is wrong with a world's `ocean` (step 16b of sprint 16c): an unknown one, or one its surface
 * can't have. Seas over most of a surface make it an ocean world or a continental one; smaller ones
 * make bare rock arid, unless it is volcanic. (Rows and saves from before step 16d have them on a
 * `desert`.)
 */
function oceanProblems(name: string, { ocean, surface }: WorldFacts): string[] {
  if (!OCEAN_STATES.includes(ocean)) return [`${name}: unknown ocean ${ocean}`];
  const sea = surface === 'ocean' || surface === 'continental';
  if (sea !== (ocean === 'surface')) {
    return [`${name}: a surface that is ${surface} with an ocean that is ${ocean}`];
  }
  if (surface === 'arid' && ocean !== 'small-seas') {
    return [`${name}: an arid surface with an ocean that is ${ocean}`];
  }
  const rock =
    surface === 'arid' || surface === 'desert' || surface === 'volcanic' || surface === 'cratered';
  return ocean === 'small-seas' && !rock
    ? [`${name}: small seas where the surface is ${surface}`]
    : [];
}

/** What is wrong with a body's `world` (S15-3); [] if nothing. */
function worldProblems(name: string, b: Body): string[] {
  const w = b.world!;
  const errors: string[] = [];
  if (b.class === 'star') errors.push(`${name}: a star has no world`);
  if (!SURFACE_TYPES.includes(w.surface)) errors.push(`${name}: unknown surface ${w.surface}`);
  if (!(Number.isInteger(w.seed) && w.seed >= 0 && w.seed < 2 ** 32)) {
    errors.push(`${name}: surface seed must be a whole number in [0, 2³²), got ${w.seed}`);
  }
  if (!LIFE_STATES.includes(w.life)) errors.push(`${name}: unknown life ${w.life}`);
  if (!(w.temperature > 0 && Number.isFinite(w.temperature))) {
    errors.push(`${name}: world temperature must be positive and finite, got ${w.temperature}`);
  }
  const { pressure, main } = w.atmosphere;
  if (pressure !== undefined && !(pressure >= 0 && Number.isFinite(pressure))) {
    errors.push(`${name}: surface pressure must be ≥ 0 and finite, got ${pressure}`);
  }
  if (!ATMOSPHERE_GASES.includes(main)) errors.push(`${name}: unknown atmosphere gas ${main}`);
  errors.push(...gasProblems(name, w.atmosphere));
  if (main === 'none' && b.atmosphereHeight !== 0) {
    errors.push(`${name}: has no air but an atmosphereHeight of ${b.atmosphereHeight} km`);
  }
  if (!(w.surfaceAge >= 0 && Number.isFinite(w.surfaceAge))) {
    errors.push(`${name}: surface age must be ≥ 0 and finite, got ${w.surfaceAge}`);
  }
  errors.push(...oceanProblems(name, w));
  errors.push(...waterProblems(name, w));
  errors.push(...insideProblems(name, w));
  errors.push(...crateringProblems(name, w, b.radius));
  errors.push(...listProblems(name, 'trait', w.traits, WORLD_TRAITS));
  errors.push(...listProblems(name, 'process', w.ongoing, ONGOING_PROCESSES));
  for (const group of EXCLUSIVE_TRAITS) {
    const held = group.filter((t) => w.traits?.includes(t));
    if (held.length > 1) errors.push(`${name}: traits ${held.join(' and ')} exclude each other`);
  }
  return errors;
}

/** Water holds no more salt than this, kg per kg: table salt's 0.36, near enough, at any temperature. */
export const SALT_MOST = 0.36;

/**
 * What is wrong with a world's `salt`, `field` and `onceMolten` (S16e-8): salt without an ocean, an
 * ocean without salt, a field on a world whose traits say it has none, or none where they or a hydrogen
 * envelope say it has one, and numbers out of range.
 */
function insideProblems(
  name: string,
  { salt, ocean, field, onceMolten, surface, traits }: WorldFacts,
): string[] {
  const errors: string[] = [];
  if ((salt !== undefined) !== (ocean !== 'none')) {
    errors.push(`${name}: an ocean that is ${ocean} with a salt of ${salt}`);
  }
  if (salt !== undefined && !(salt >= 0 && salt <= SALT_MOST)) {
    errors.push(`${name}: salt must be in [0, ${SALT_MOST}], got ${salt}`);
  }
  const envelope = surface === 'gaseous' || surface === 'hycean';
  const has = envelope || (traits?.includes('magnetic-field') ?? false);
  if (!!field !== has) {
    errors.push(`${name}: ${field ? 'a field, but no' : 'no field, but a'} dynamo`);
  }
  if (field) {
    const { strength, tilt, longitude } = field;
    if (!(strength > 0 && Number.isFinite(strength))) {
      errors.push(`${name}: field strength must be positive and finite, got ${strength}`);
    }
    if (!(tilt >= 0 && tilt <= Math.PI && Math.abs(longitude) <= Math.PI)) {
      errors.push(`${name}: a magnetic pole out of range, tilt ${tilt}, longitude ${longitude}`);
    }
  }
  if (onceMolten && !(onceMolten.until > 0 && Number.isFinite(onceMolten.until))) {
    errors.push(`${name}: molten until must be positive and finite, got ${onceMolten.until}`);
  }
  if (onceMolten && envelope) errors.push(`${name}: once molten, but has no known ground`);
  return errors;
}

/** Whether `x` is a share above none: in (0, 1]. */
const isShare = (x: number) => x > 0 && x <= 1;

/**
 * Mean ground this hot, K, can't have ice on it, however thin (S16d-11). Water's boiling point under
 * 1 bar, not its melting point: the generator settles the water before the last step's temperature,
 * so a world at the edge can hold ice a little above freezing (soi-34's gen-p2, at 273.5 K).
 */
const NO_ICE = 373.15;

/**
 * What is wrong with a world's `water`, `dried` and `ice.capEdge` (S16d-11 to S16d-13): seas without
 * their water, water where there can be none on the surface, a depth, share, age or latitude out of
 * range, a cap's edge without seas, or dried seas with no surface. That frozen water belongs to
 * a rocky world isn't checked: nothing on the body says which those are; nor that a cold world with
 * ice on its ground has `water`, as nothing else says it has any.
 */
function waterProblems(
  name: string,
  { water, dried, ice, ocean, surface, temperature }: WorldFacts,
): string[] {
  const errors: string[] = [];
  const seas = ocean === 'surface' || ocean === 'small-seas';
  if (seas && !water) errors.push(`${name}: an ocean that is ${ocean} but no water`);
  if (water) {
    const frozen = surface !== 'gaseous' && temperature < NO_ICE;
    if (!seas && !ice.global && !frozen) {
      errors.push(
        `${name}: water on a surface with an ocean that is ${ocean}, no global ice and no ground cold enough for ice`,
      );
    }
    if (!(water.depth > 0 && Number.isFinite(water.depth))) {
      errors.push(`${name}: water depth must be positive and finite, got ${water.depth}`);
    }
    if (!isShare(water.cover)) {
      errors.push(`${name}: water cover must be in (0, 1], got ${water.cover}`);
    }
  }
  if (dried) {
    if (surface === 'gaseous') errors.push(`${name}: has dried seas but no surface`);
    if (!isShare(dried.cover)) {
      errors.push(`${name}: dried seas' cover must be in (0, 1], got ${dried.cover}`);
    }
    if (!(dried.age >= 0 && Number.isFinite(dried.age))) {
      errors.push(`${name}: dried seas' age must be ≥ 0 and finite, got ${dried.age}`);
    }
  }
  const { capEdge } = ice;
  if (capEdge !== undefined) {
    if (!seas) errors.push(`${name}: a polar cap's edge without seas`);
    if (!(capEdge >= 0 && capEdge <= 90)) {
      errors.push(`${name}: a polar cap's edge must be 0 to 90°, got ${capEdge}`);
    }
  }
  return errors;
}

/**
 * What is wrong with a world's `cratering` (S16c-37): craters where there is no surface, an unknown
 * level, a density not ≥ 0 and finite, counts not whole, more basins flooded than there are, or a
 * largest basin without basins, missing with them, or under their 300 km; and with its lava's share
 * and dated basins (S16d-14, S16d-15).
 */
function crateringProblems(
  name: string,
  { cratering: c, surface }: WorldFacts,
  radius: number,
): string[] {
  if (c === undefined) return [];
  const errors: string[] = [];
  if (surface === 'gaseous') errors.push(`${name}: has craters but no surface`);
  if (!CRATERING_LEVELS.includes(c.level)) errors.push(`${name}: unknown cratering ${c.level}`);
  if (!(c.density >= 0 && Number.isFinite(c.density))) {
    errors.push(`${name}: crater density must be ≥ 0 and finite, got ${c.density}`);
  }
  if (!Number.isInteger(c.basins) || c.basins < 0) {
    errors.push(`${name}: basins must be a whole number ≥ 0, got ${c.basins}`);
  }
  if (!Number.isInteger(c.flooded) || c.flooded < 0 || c.flooded > c.basins) {
    errors.push(
      `${name}: flooded basins must be a whole number up to ${c.basins}, got ${c.flooded}`,
    );
  }
  const { largestBasin } = c;
  const sound =
    c.basins > 0
      ? largestBasin! >= 300 && Number.isFinite(largestBasin)
      : largestBasin === undefined;
  if (!sound) errors.push(`${name}: ${c.basins} basins but the largest is ${largestBasin} km`);
  if (!(c.lavaCover >= 0 && c.lavaCover <= 1)) {
    errors.push(`${name}: lava cover must be 0 to 1, got ${c.lavaCover}`);
  }
  errors.push(...datedProblems(name, c, radius));
  return errors;
}

/**
 * What is wrong with the dated basins (S16d-14): more than `DATED_BASINS` or than there are basins,
 * not falling in size, under a basin's 300 km, wider than the largest or than `MAX_CRATER_RADII`
 * allows, more flooded than `flooded`, or an age not ≥ 0 and finite. The body's own age isn't on it, so an age past that is
 * the generator's to test.
 */
function datedProblems(name: string, c: Cratering, radius: number): string[] {
  const { dated } = c;
  if (!Array.isArray(dated)) return [`${name}: dated basins missing`];
  const errors: string[] = [];
  if (dated.length > Math.min(DATED_BASINS, c.basins)) {
    errors.push(
      `${name}: ${dated.length} dated basins, of ${c.basins}, and at most ${DATED_BASINS}`,
    );
  }
  const widest = MAX_CRATER_RADII * radius * (1 + CRATER_WIDTH_TOLERANCE);
  dated.forEach(({ diameter, age }, k) => {
    const at = `${name}: dated basin ${k}`;
    if (!(diameter >= 300 && diameter <= widest)) {
      errors.push(`${at}: must be 300 km to ${MAX_CRATER_RADII} radii across, got ${diameter} km`);
    }
    if (diameter > (dated[k - 1]?.diameter ?? c.largestBasin ?? Infinity)) {
      errors.push(`${at}: wider than ${k === 0 ? 'the largest basin' : 'the one before it'}`);
    }
    if (!(age >= 0 && Number.isFinite(age))) {
      errors.push(`${at}: age must be ≥ 0 and finite, got ${age}`);
    }
  });
  const flooded = dated.filter((b) => b.flooded).length;
  if (flooded > c.flooded) {
    errors.push(`${name}: ${flooded} dated basins flooded, of ${c.flooded} in all`);
  }
  return errors;
}

/**
 * What is wrong with a world's `gases` (step 8b of sprint 16c): an unknown gas, a pressure not ≥ 0
 * and finite, a sum past `pressure`, a main gas that isn't the largest, or gases where there is no
 * air or no surface.
 */
function gasProblems(name: string, atmosphere: WorldFacts['atmosphere']): string[] {
  const { gases, main, pressure } = atmosphere;
  if (typeof gases !== 'object' || gases === null) return [`${name}: gases missing`];
  const errors: string[] = [];
  const entries = Object.entries(gases);
  for (const [gas, p] of entries) {
    if (gas === 'none' || !ATMOSPHERE_GASES.includes(gas as AtmosphereGas)) {
      errors.push(`${name}: unknown gas ${gas}`);
    }
    if (!(typeof p === 'number' && p >= 0 && Number.isFinite(p))) {
      errors.push(`${name}: gas ${gas} must be ≥ 0 and finite, got ${p}`);
    }
  }
  if (main === 'none' || pressure === undefined) {
    if (entries.length > 0) {
      errors.push(`${name}: lists gases with ${main === 'none' ? 'no air' : 'no surface'}`);
    }
    return errors;
  }
  const sum = entries.reduce((t, [, p]) => t + (p ?? 0), 0);
  if (!(sum <= pressure * (1 + GAS_SUM_TOLERANCE))) {
    errors.push(`${name}: gases add up to ${sum} bar, past the pressure ${pressure}`);
  }
  const most = Math.max(...entries.map(([, p]) => p ?? 0));
  if (!(main in gases) || (gases[main] ?? 0) < most) {
    errors.push(`${name}: main gas ${main} isn't the largest of its gases`);
  }
  return errors;
}

/** Traits of which a world holds at most one (S16c-13, S16c-27). */
const EXCLUSIVE_TRAITS: readonly (readonly WorldTrait[])[] = [
  ['layered', 'partly-layered', 'unlayered'],
  ['magnetic-field', 'dead-field'],
];

/** What is wrong with a world's list of traits or processes: unknown, repeated or out of order. */
function listProblems<T extends string>(
  name: string,
  what: string,
  list: readonly T[] | undefined,
  known: readonly T[],
): string[] {
  if (!Array.isArray(list)) return [`${name}: ${what} list missing`];
  const errors: string[] = [];
  let last = -1;
  for (const item of list) {
    const at = known.indexOf(item);
    if (at < 0) errors.push(`${name}: unknown ${what} ${item}`);
    else if (list.indexOf(item) !== list.lastIndexOf(item))
      errors.push(`${name}: repeated ${what} ${item}`);
    else if (at < last) errors.push(`${name}: ${what} ${item} out of order`);
    if (at >= 0) last = Math.max(last, at);
  }
  return [...new Set(errors)];
}

/** What is wrong with a body's deposits (S16-9); [] if nothing. */
function depositProblems(name: string, deposits: readonly Deposit[]): string[] {
  const errors: string[] = [];
  deposits.forEach((d, k) => {
    const at = `${name}: deposit ${k}`;
    if (!Object.hasOwn(rawMaterials, d.material)) {
      errors.push(`${at}: unknown material ${d.material}`);
    } else if (!DEPOSIT_BANDS[d.material][d.grade]) {
      errors.push(`${at}: ${d.material} has no ${d.grade} grade`);
    }
    if (!(d.concentration > 0 && d.concentration <= 1)) {
      errors.push(`${at}: concentration must be in (0, 1], got ${d.concentration}`);
    }
    if (!(d.tonnes > 0 && Number.isFinite(d.tonnes))) {
      errors.push(`${at}: tonnes must be positive and finite, got ${d.tonnes}`);
    }
    if (!(d.rarity > 0 && d.rarity <= 1)) {
      errors.push(`${at}: rarity must be in (0, 1], got ${d.rarity}`);
    }
    if (!DEPOSIT_SETTINGS.includes(d.setting)) errors.push(`${at}: unknown setting ${d.setting}`);
    if (!(typeof d.rule === 'string' && d.rule.length > 0)) errors.push(`${at}: has no rule`);
  });
  return errors;
}

// ---- Queries --------------------------------------------------------------------------------

/** Throws on an unknown ID. */
export function getBody(sys: BodySystem, id: BodyId): Body {
  const b = sys.bodies[id];
  if (!b) throw new Error(`Unknown body: ${id}`);
  return b;
}

/** kg, derived from GM (S1-9). */
export function bodyMass(b: Body): number {
  return b.mu / G;
}

/** Mean density, kg/m³ (kg per km³, times 1e-9). */
export function bodyDensity(b: Body): number {
  return (bodyMass(b) / ((4 / 3) * Math.PI * b.radius ** 3)) * 1e-9;
}

/** Infinity for the root, 0 for a minor body. */
export function soiRadiusOf(b: Body): number {
  if (b.parentId === null) return Infinity;
  return b.major ? (b.soiRadius ?? 0) : 0;
}

export function majorChildren(sys: BodySystem, id: BodyId): Body[] {
  return getBody(sys, id)
    .childIds.map((c) => getBody(sys, c))
    .filter((c) => c.major);
}

/** Apoapsis of a body's orbit at t = 0, km; 0 for the root. */
export function apoapsisOf(sys: BodySystem, id: BodyId): number {
  const o = getBody(sys, id).orbit;
  return o ? o.a * (1 + o.e) : 0;
}

/** A moon more than this many times farther out than the one inside it doesn't count in `moonReach`. */
const MOON_MAX_GAP = 3;

/**
 * How far out a body's major moons go, km: the apoapsis of the outermost; 0 without one. What a view of the body makes room
 * for, on the map (S2-11) and through a telescope (S16e-20). A generated giant may also have caught a heavy moon ten or
 * twenty times farther out than its own (S14-11 in planning/sprint-14.md): it stops at such a gap, so that the other
 * moons aren't lost in the middle. (Iapetus, 2.9 × Titan's distance, is the real system's widest.)
 */
export function moonReach(sys: BodySystem, id: BodyId): number {
  let apo = 0;
  for (const a of majorChildren(sys, id)
    .map((c) => apoapsisOf(sys, c.id))
    .sort((a, b) => a - b)) {
    if (apo > 0 && a > MOON_MAX_GAP * apo) break;
    apo = a;
  }
  return apo;
}

/** Parent first, root last. Empty for the root. */
export function ancestors(sys: BodySystem, id: BodyId): BodyId[] {
  const out: BodyId[] = [];
  let parentId = getBody(sys, id).parentId;
  while (parentId !== null) {
    out.push(parentId);
    parentId = getBody(sys, parentId).parentId;
  }
  return out;
}

/** The lowest common ancestor; a body counts as its own ancestor. */
export function commonAncestor(sys: BodySystem, a: BodyId, b: BodyId): BodyId {
  const chainA = new Set([a, ...ancestors(sys, a)]);
  for (const id of [b, ...ancestors(sys, b)]) if (chainA.has(id)) return id;
  throw new Error(`${a} and ${b} have no common ancestor`);
}

// ---- States ---------------------------------------------------------------------------------

function zeroState(): StateVector {
  return { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
}

/** Relative to its parent, in world axes. The root's is zero. */
export function bodyLocalState(sys: BodySystem, id: BodyId, t: number): StateVector {
  const b = getBody(sys, id);
  return b.orbit ? stateFromMeanElements(b.orbit, t) : zeroState();
}

/**
 * The state of `id` relative to its ancestor `ancestorId`: local(id) + rel(parent, ancestor),
 * summed from the ancestor down so that rel(x) = local(x) + rel(parent(x)) holds exactly.
 */
function stateRelativeToAncestor(
  sys: BodySystem,
  id: BodyId,
  ancestorId: BodyId,
  t: number,
): StateVector {
  const chain: BodyId[] = [];
  for (let cur: BodyId = id; cur !== ancestorId;) {
    chain.push(cur);
    const parentId = getBody(sys, cur).parentId;
    if (parentId === null) throw new Error(`${ancestorId} is not an ancestor of ${id}`);
    cur = parentId;
  }
  const top = chain.at(-1);
  if (top === undefined) return zeroState();
  // Start from the top body's own state rather than zero + it, which could turn −0 into +0.
  let acc = bodyLocalState(sys, top, t);
  for (let k = chain.length - 2; k >= 0; k--) {
    acc = addState(bodyLocalState(sys, chain[k]!, t), acc);
  }
  return acc;
}

/** Heliocentric (relative to the root), summed up the tree. */
export function bodyWorldState(sys: BodySystem, id: BodyId, t: number): StateVector {
  return stateRelativeToAncestor(sys, id, sys.rootId, t);
}

/** The state of body `id` relative to body `frameId`, through their common ancestor (S1-11). */
export function bodyStateIn(sys: BodySystem, id: BodyId, frameId: BodyId, t: number): StateVector {
  const c = commonAncestor(sys, id, frameId);
  if (c === frameId) return stateRelativeToAncestor(sys, id, c, t);
  return subState(
    stateRelativeToAncestor(sys, id, c, t),
    stateRelativeToAncestor(sys, frameId, c, t),
  );
}

/** Moves a state relative to `fromId` into the frame of `toId`, through the common ancestor. */
export function changeFrame(
  sys: BodySystem,
  s: StateVector,
  fromId: BodyId,
  toId: BodyId,
  t: number,
): StateVector {
  if (fromId === toId) return { r: { ...s.r }, v: { ...s.v } };
  return addState(s, bodyStateIn(sys, fromId, toId, t));
}

// ---- Per-frame positions -------------------------------------------------------------------

/**
 * Every body, parents before children (depth first from the root), children by semi-major
 * axis. The index order of per-frame buffers.
 */
export function bodyOrder(sys: BodySystem): BodyId[] {
  const out: BodyId[] = [];
  const visit = (id: BodyId) => {
    out.push(id);
    for (const c of getBody(sys, id).childIds) visit(c);
  };
  visit(sys.rootId);
  return out;
}

/** Parent index per entry of an order (−1 for the root), computed once per order array. */
const parentIndexCache = new WeakMap<readonly BodyId[], Int32Array>();

function parentIndices(sys: BodySystem, order: readonly BodyId[]): Int32Array {
  const cached = parentIndexCache.get(order);
  if (cached) return cached;
  const indexOf = new Map(order.map((id, i) => [id, i]));
  const parents = new Int32Array(order.length);
  order.forEach((id, i) => {
    const parentId = getBody(sys, id).parentId;
    const p = parentId === null ? -1 : (indexOf.get(parentId) ?? -1);
    if (parentId !== null && !(p >= 0 && p < i)) {
      throw new Error(`bodyWorldPositionsInto: ${parentId} must come before ${id} in the order`);
    }
    parents[i] = p;
  });
  parentIndexCache.set(order, parents);
  return parents;
}

const scratchPosition: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * World positions of every body at t, 3 floats per body in `order`, into out. Each body's local
 * position is computed once and added to its parent's, so this is one Kepler solve per body and
 * no allocation after the first call with a given order array (which must list parents before
 * children, as `bodyOrder` does). Matches `bodyWorldState(…).r` up to rounding.
 */
export function bodyWorldPositionsInto(
  sys: BodySystem,
  order: readonly BodyId[],
  t: number,
  out: Float64Array,
): Float64Array {
  const parents = parentIndices(sys, order);
  for (let i = 0; i < order.length; i++) {
    const b = getBody(sys, order[i]!);
    const p = parents[i]!;
    if (!b.orbit || p < 0) {
      out[3 * i] = 0;
      out[3 * i + 1] = 0;
      out[3 * i + 2] = 0;
      continue;
    }
    const r = meanPositionInto(b.orbit, t, scratchPosition);
    out[3 * i] = out[3 * p]! + r.x;
    out[3 * i + 1] = out[3 * p + 1]! + r.y;
    out[3 * i + 2] = out[3 * p + 2]! + r.z;
  }
  return out;
}

// ---- Rotation -------------------------------------------------------------------------------

/** Unit north pole in ecliptic axes, or undefined without rotation data. */
export function bodyPole(b: Body): Vec3 | undefined {
  return b.rotation ? planePole(b.rotation.pole) : undefined;
}

/** The prime meridian angle W at t, wrapped to [0, 2π), or undefined without rotation data. */
export function rotationAngle(b: Body, t: number): number | undefined {
  return b.rotation ? wrapTwoPi(b.rotation.w0 + b.rotation.wRate * t) : undefined;
}
