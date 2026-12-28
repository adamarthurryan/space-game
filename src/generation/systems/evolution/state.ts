/**
 * What stage 6 tracks for each body (S15-8 in planning/sprint-15.md): the deposit rules' table
 * (planning/notes/deposit-rules.md), plus what is needed to work it out, and each body's starting
 * state (`stateBodies`). Private to `generation/systems/`.
 *
 * The starting values (S15-19, S15-23, S15-24) are a first guess at formation: the processes
 * (`processes.ts`) refine them from the first step.
 */

import { AU_KM, G } from '../../../foundation/math/units';
import {
  MAJOR_MASS_THRESHOLD_KG,
  type AtmosphereGas,
  type BodyId,
  type WorldFacts,
} from '../../../model/system/body';
import { drawConversion } from '../convert';
import { isLockedMoon } from '../moons';
import {
  AIR_TOP,
  conditionsOf,
  coreRadius,
  EARTH_RADIUS_KM,
  equilibriumTemperatureAt,
  fluxFactor,
  GM_EARTH,
  radiusOf,
  smallRadiusKm,
  surfaceGravityOf,
  totalMass,
} from '../physical';
import { next, type Rng } from '../../../foundation/math/rng';
import { bodyRng, purposeRng, stageRng } from '../seed';
import { afterImpact, tiltIsFree } from '../giantImpacts';
import { isLocked } from '../tides';
import { luminosityAt } from './star';
import { iceMix } from './deposits/chemistry';
import type {
  Bombarded,
  Chemistry,
  DiskFacts,
  GiantImpact,
  Impact,
  Ingredient,
  LifeUnderIce,
  Melt,
  MoonOrigin,
  PlanetKind,
  StarFacts,
  WorkingBody,
  WorkingMoon,
  WorkingSystem,
} from '../types';

// ---- The starting state's constants (S15-19, S15-23, S15-24) ----------------------------------------

/** A rocky planet or moon this heavy (M⊕) or more starts with a magma ocean (S15-19)… */
export const FULL_MELT_MASS = 0.01;
/**
 * …and an icy one only from this mass (about Mars's): the heat of accretion goes into melting and
 * boiling the ice before the rock, so Ganymede, Titan and Callisto (0.018 to 0.025 M⊕, the last not
 * even fully separated into rock and ice) never had a magma ocean of rock. Step 7 of sprint 15.
 */
export const ICY_FULL_MELT_MASS = 0.1;
/** Aluminium-26's half-life, years (S15-19). */
export const AL26_HALF_LIFE = 7.2e5;
/**
 * Below `FULL_MELT_MASS`: radius, km, above which a body formed at time 0 round a star of early heat
 * 1 melted enough to form an iron core (the deposit rules: ~10 km at the Sun's aluminium-26, ~50 km
 * at 0.38 of it, so the radius goes as the heat to `MELT_HEAT_EXPONENT`).
 */
export const PARTIAL_MELT_RADIUS = 10;
export const MELT_HEAT_EXPONENT = -Math.log(5) / Math.log(1 / 0.38);
/** …and melted through: this many times that radius (~100 km at the Sun's, the deposit rules). */
export const FULL_MELT_FACTOR = 10;
/**
 * Starting interior heat, relative to Earth's today (S15-19), for Earth's `heatSize`: Earth starts at
 * about 5 times its present heat flow and falls to 1 at 4.5 Gyr with `HEAT_TIME`.
 */
export const HEAT_START = 5;
/** Years for heat to fall by e, per Earth radius (S15-19: slower for larger bodies). */
export const HEAT_TIME = 2.8e9;
/**
 * Cooling's size stops growing past this radius, R⊕, about 3 M⊕ of rock: so the volcanic lifetime
 * levels off there (S15-20; the deposit rules, after arXiv:1802.09264).
 */
export const HEAT_RADIUS_CAP = 1.4;
/**
 * Earth's rock (its silicate share, without the iron core): radioactive heat is made in the rock,
 * so a body's heat flow goes as its rock over its surface (`heatSize`; step 7 of sprint 15).
 */
export const EARTH_ROCK = 0.675;
/** `heatSize` stops growing here: that of 3 M⊕ of Earth-like rock and iron (1.35 R⊕), with the cap above. */
export const HEAT_SIZE_CAP = 3 / 1.35 ** 2;
/**
 * Carbon dioxide breathed out by a magma ocean as it froze (S15-22's air; step 7 of sprint 15), bar
 * per M⊕ of rock and iron, times g/R² (Earth units), like the volcanoes' `OUTGAS_CO2`: a body that
 * melted through starts under a thick early atmosphere (Elkins-Tanton 2008, "Linked magma ocean
 * solidification and atmospheric growth for Earth and Mars": tens to hundreds of bar of CO2 and
 * steam), which is how early Mars could be warm and wet before it lost its air.
 */
export const MAGMA_OCEAN_CO2 = 50;
/**
 * Nitrogen breathed out with the carbon dioxide, by magma oceans and volcanoes, as a share of it:
 * Earth's 0.78 bar against the ~60 to 90 bar of carbon dioxide in its carbonates (Venus has 3.5 of
 * 93 bar).
 */
export const OUTGAS_N2 = 0.012;
/** Earth's oceans, M⊕ (1.4e21 kg). */
export const EARTH_OCEAN = 1.4e21 / (GM_EARTH / G);
/** A rocky body puts this share of its water at the surface; the rest stays in the mantle (S15-23). */
export const SURFACE_WATER_SHARE = 0.3;
/** Solids at least this much water and other ices make an icy body (all its water is at the surface). */
export const ICY_SHARE = 0.01;
/**
 * Tidal heat (S15-24) of a moon at Io's distance from a Jupiter, with Io's radius and Io's
 * eccentricity (`IO_E`), relative to Earth's heat today; it goes as M_p^2.5 R^3 a^−7.5 e² (the tidal
 * heating rate per area, 21/2 (k₂/Q) G M_p² R⁵ n e² / a⁶ ÷ 4πR²). Io's measured heat flow is about 25
 * times Earth's (~2.2 against 0.087 W/m²), but stage 6's heat is a scale for its thresholds, not a
 * flow. 2 keeps a hand-made Jovian system right (S16c-12): an Io well past `VOLCANIC_HEAT`; a Europa
 * (e 0.009) at ≈ 0.19, under `VOLCANIC_HEAT` but layered (`LAYERING_HEAT`) with an ocean under its
 * ice; a Ganymede (e 0.0013) at ≈ 6e-4, which with its rock's heat stays under `OCEAN_HEAT` at
 * 4.6 Gyr; a Callisto (free e) at nothing. And a layered Enceladus (e 0.0047, round a Saturn) at
 * ≈ 0.025 keeps its ocean. Recalibrated when e came out of the constant (S16c-12): 10 before, with
 * Io's e folded in for every disk moon.
 */
export const TIDAL_IO = 2;
/** Io's eccentricity, which `TIDAL_IO` is for (S16c-12): forced by its chain with Europa and Ganymede. */
export const IO_E = 0.0041;
/**
 * The eccentricity, for its heat, of a giant's disk moon outside a chain (S16c-12): tides damp a free
 * eccentricity to almost nothing in much less than the system's age. Its orbit on the map keeps the
 * e it was drawn with. To tune.
 */
export const FREE_E = 1e-4;
/**
 * After a chain breaks (S16c-6), a member's forced eccentricity, and so its extra tidal heat, falls by
 * e in this many years: tides damp e on a time of order 10⁸ years for an Io-like moon (Hussmann &
 * Spohn 2004).
 */
export const E_DAMP_TIME = 1e8;
/** The most tidal heat a moon gets: a moon this close would be molten anyway. */
export const TIDAL_MAX = 100;
const JUPITER_MASS = 317.8;
const IO_RADIUS_KM = 1821.6;
const IO_DISTANCE_KM = 421_700;
/**
 * An icy body is one layer further separated than its melt alone gives this often (S16c-13): how fast
 * it formed, which isn't modelled, decides how much of its heat of accretion it kept (Barr & Canup
 * 2008, Callisto's slow growth). 0.3 until sprint 16c's step 8, when most of the generator's large
 * moons came out unseparated (Callistos 122 per 100 giants); among the Solar System's icy moons over
 * 400 km only Callisto, and perhaps Rhea, are thought unseparated, so as likely as not.
 */
export const LAYERING_SPREAD = 0.5;
/** Escape speed from Earth's surface, km/s. */
export const EARTH_ESCAPE_SPEED = 11.186;
/** Water's freezing and boiling points at 1 bar, K: the starting state's first guess. */
const FREEZING = 273.15;
const BOILING = 373.15;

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

/** One body in stage 6: its changing values and what doesn't change. */
export interface BodyState {
  id: BodyId;
  values: BodyStateValues;
  fixed: BodyFixed;
}

/**
 * What doesn't change during stage 6: distance from the star (or the planet), formation time and
 * place, tidal heating, axial tilt, locked; and the body as it joined stage 6 (mass, radius,
 * gravity, escape speed, ingredients, `icy`), which ice lost to space changes (S16c-5): read those
 * through `bulkOf`, never directly, outside the starting state.
 */
export interface BodyFixed {
  /** A planet, or a moon above the major-body mass (S15-2). */
  role: 'planet' | 'moon';
  /** A planet's kind at the start of stage 6 (a sub-Neptune may lose its envelope). */
  kind?: PlanetKind | undefined;
  /** A moon's origin and its planet's mass (M⊕), for tides (S15-24). */
  origin?: MoonOrigin;
  planetMass?: number;
  /** Earth masses, by ingredient, at the start of stage 6. */
  ingredients: Record<Ingredient, number>;
  /** Earth masses, in all. */
  mass: number;
  /** Earth masses without the gas: what is under a sub-Neptune's envelope. */
  solidMass: number;
  /** Earth radii: the solid surface's (a sub-Neptune's core), or a giant's at 1 bar. */
  radius: number;
  /** Surface gravity at `radius`, relative to Earth's (a sub-Neptune's core's). */
  gravity: number;
  /** Escape speed from `radius`, km/s (of the solids, for a sub-Neptune), for the shoreline (S15-22). */
  escapeSpeed: number;
  /** Solids at least `ICY_SHARE` water and ices: an icy body (S15-23). */
  icy: boolean;
  /** AU from the star (a moon's planet's). */
  a: number;
  /**
   * Eccentricity of the orbit round the star (a moon's planet's): every flux is times its
   * `fluxFactor` (S16c-9).
   */
  e: number;
  /** A moon's distance from its planet, planet radii. */
  planetDistance?: number;
  /** A moon's orbital speed round its planet, km/s, for the speed of impacts on it (S16c-16). */
  orbitSpeed?: number;
  /** Years after collapse. */
  formedTime: number;
  /** AU from the star, before migration. */
  formedAt: number;
  /** A moon's `WorkingMoon.iceFrom` (S16c-43): read its ices by `iceFrom ?? formedAt`. */
  iceFrom?: number | undefined;
  /**
   * Tidal heat, relative to Earth's interior heat today (S15-24), from the moon's forced e in a chain
   * or its free e outside one (S16c-12); 0 for most bodies. Read it through `tidalHeatAt`: a broken
   * chain's dies away.
   */
  tidalHeat: number;
  /**
   * A moon in a resonant chain (S16c-6): when the chain broke, if it did, and the tidal heat its free
   * e gives (`FREE_E`), which the heat falls to after the break.
   */
  chain?: { brokenAt?: number; freeHeat: number };
  /**
   * Axial tilt, rad: the one the conversion will give the body (re-derived from its conversion
   * stream, which this doesn't advance), 0 when locked. 0 for moons: the large ones spin about
   * their orbit's pole.
   */
  tilt: number;
  /** Tidally locked to the star (a planet) or the planet (a moon). */
  locked: boolean;
  /** The body's largest basins, oldest first, from stage 5 (S16c-38). */
  impacts: readonly Impact[];
  /** A planet's giant impact and what it left (S16c-29), from stage 5. */
  giantImpact?: GiantImpact | undefined;
  /** A planet's tilt wanders (S16c-28), from stage 5. */
  chaoticTilt?: true | undefined;
  /** Its bombardment (S16c-36, S16c-38), from stage 5; absent on giants. */
  bombarded?: Bombarded | undefined;
  /** The star's early heat (aluminium-26), relative to the Sun's (S15-19). */
  earlyHeat: number;
  /**
   * An icy body's ices (S16c-16): the shares of its ice that are water, carbon dioxide, ammonia,
   * methane and nitrogen, by where it formed (`iceFrom ?? formedAt`) against the ice lines at the system's C/O (`iceMix`,
   * sprint 16's pure function; the deposits add the body's own scatter, which stage 6 leaves out).
   * Absent on bodies that aren't icy.
   */
  iceMix?: Chemistry['ices'] | undefined;
  /**
   * A locked moon's coatings from outside (S16c-17), known from stage 5: dust from a captured moon
   * farther out round the same planet, swept up by its leading side (Iapetus and Phoebe), which
   * darkens it by `DARK_LEADING_ALBEDO`; and the trailing side darkened by a gas giant's
   * magnetosphere, inside `MAGNETOSPHERE_RADII` (the Galilean moons), which changes only the
   * description. Absent on other bodies.
   */
  coating?: { leading?: true; trailing?: true } | undefined;
  /**
   * Only on what `bulkOf` returns for a body that lost something (S16c-5): the body as it joined
   * stage 6, for what was settled then (its rock's starting heat, `startOf`).
   */
  joined?: BodyFixed;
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
  /**
   * The XUV received at 1 AU since the star formed, as a share of what the Sun has given Earth
   * (`xuvFluence`; divide by a² for a body), for the shoreline (S15-22).
   */
  fluence: number;
  /** The star's radius, R☉, and surface temperature, K, at `time` (S16b-13). */
  radius: number;
  temperature: number;
  /**
   * How much wider orbits round the star are at `time` than at formation, M_turnoff/M(t) (S16b-13):
   * exactly 1 but on a red giant's branch. Every flux is at `a × orbitScale`, times the body's
   * `fluxFactor` (S16c-9).
   */
  orbitScale: number;
  star: StarFacts;
  disk: DiskFacts;
}

// ---- The starting state ---------------------------------------------------------------------------

const GIANTS: ReadonlySet<PlanetKind> = new Set(['gas-giant', 'ice-giant']);

/** The moons stage 6 steps: those above the major-body mass (S15-2). */
export function isSteppedMoon(m: WorkingMoon): boolean {
  return (totalMass(m.mass) * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG;
}

/** The solids' part of a composition, M⊕. */
const solidsOf = (m: Readonly<Record<Ingredient, number>>) => m.iron + m.rock + m.water + m.ices;

/** What doesn't depend on a body's role: masses, gravity, escape speed, icy. */
function bodyBasics(
  ingredients: Readonly<Record<Ingredient, number>>,
  radius: number,
  giant: boolean,
) {
  const mass = totalMass(ingredients);
  const solidMass = solidsOf(ingredients);
  const surfaceMass = giant ? mass : solidMass;
  return {
    ingredients: { ...ingredients },
    mass,
    solidMass,
    radius,
    gravity: surfaceGravityOf(surfaceMass, radius),
    escapeSpeed: radius > 0 ? EARTH_ESCAPE_SPEED * Math.sqrt(surfaceMass / radius) : 0,
    icy: solidMass > 0 && (ingredients.water + ingredients.ices) / solidMass >= ICY_SHARE,
  };
}

/**
 * Every fact, unset, before a body's own: so all bodies' facts are objects of one shape, which the
 * processes and rules read several times faster than a dozen of them.
 */
const NO_FACTS = Object.fromEntries(
  (
    [
      ...['role', 'kind', 'origin', 'planetMass', 'ingredients', 'mass', 'solidMass', 'radius'],
      ...['gravity', 'escapeSpeed', 'icy', 'a', 'e', 'planetDistance', 'orbitSpeed', 'formedTime'],
      ...['formedAt', 'iceFrom', 'tidalHeat', 'chain', 'tilt', 'locked', 'impacts', 'giantImpact'],
      ...['chaoticTilt', 'bombarded', 'earlyHeat', 'iceMix', 'coating', 'joined'],
    ] as (keyof BodyFixed)[]
  ).map((k) => [k, undefined]),
) as object;

/** What doesn't change in stage 6 for a planet. */
export function planetFixed(
  ws: WorkingSystem,
  b: WorkingBody,
  star: StarFacts,
  conversion: Rng = stageRng(ws.seed, 'conversion'),
): BodyFixed {
  const giant = GIANTS.has(b.kind);
  const radius = giant ? radiusOf(b.mass, conditionsOf(b, star)) : coreRadius(b.mass);
  const locked = isLocked(afterImpact(ws, b), star);
  const basics = bodyBasics(b.mass, radius, giant);
  return {
    ...NO_FACTS,
    role: 'planet',
    kind: b.kind,
    ...basics,
    a: b.a,
    e: b.e,
    formedTime: b.formedTime,
    formedAt: b.formedAt,
    tidalHeat: 0,
    tilt: locked ? 0 : drawConversion(bodyRng(conversion, b.id), tiltIsFree(ws, b.id)).tilt,
    locked,
    impacts: ws.impacts[b.id] ?? [],
    giantImpact: ws.giantImpacts[b.id],
    chaoticTilt: ws.chaoticTilt[b.id],
    bombarded: ws.bombarded[b.id],
    earlyHeat: star.earlyHeat,
    iceMix: iceMixOf(ws, basics.icy && !giant, b.formedAt, star),
  };
}

/** `iceMix` for an icy body (S16c-16), from the disk's ice lines and the system's C/O; none else. */
function iceMixOf(
  ws: WorkingSystem,
  icy: boolean,
  formedAt: number,
  star: StarFacts,
): Chemistry['ices'] | undefined {
  if (!icy || !ws.disk) return undefined;
  return iceMix(ws.disk.iceLines, formedAt, star.elements.carbonToOxygen);
}

/**
 * A disk moon's tidal heat (S15-24), relative to Earth's interior heat today: from the planet's mass
 * (M⊕), the moon's radius (km), its distance (km) and its eccentricity (S16c-12). Other moons get none.
 */
export function tidalHeatOf(
  planetMass: number,
  radiusKm: number,
  distanceKm: number,
  e: number,
): number {
  const heat =
    TIDAL_IO *
    (planetMass / JUPITER_MASS) ** 2.5 *
    (radiusKm / IO_RADIUS_KM) ** 3 *
    (distanceKm / IO_DISTANCE_KM) ** -7.5 *
    (e / IO_E) ** 2;
  return Math.min(TIDAL_MAX, heat);
}

/**
 * A body's tidal heat at `time` (S16c-6): `tidalHeat` while its chain holds, falling by e every
 * `E_DAMP_TIME` after it breaks to what its free e gives. Read by the `heat` process and the
 * deposits' `heatAt`.
 */
export function tidalHeatAt(f: Pick<BodyFixed, 'tidalHeat' | 'chain'>, time: number): number {
  const brokenAt = f.chain?.brokenAt;
  if (brokenAt === undefined || !(time > brokenAt)) return f.tidalHeat;
  const free = f.chain!.freeHeat;
  return free + (f.tidalHeat - free) * Math.exp(-(time - brokenAt) / E_DAMP_TIME);
}

/**
 * A gas giant's magnetosphere darkens the trailing side of a locked moon inside this many of its
 * radii (S16c-17), where its plasma is dense: Europa and Ganymede (15 radii) have dark trailing
 * sides, Callisto (26) not, its leading side being the darker (Bottke et al. 2013, Icarus 223, 775);
 * Saturn's, whose magnetopause lies about 20 to 25 radii out with Titan at its edge, darkens Tethys,
 * Dione and Rhea's (Schenk et al. 2011, Icarus 211, 740). 50 until sprint 16c's step 8, when most
 * of a gas giant's disk moons had it.
 */
export const MAGNETOSPHERE_RADII = 20;

/**
 * A locked moon's coatings (S16c-17): `leading` with a captured moon farther out round the same
 * planet, whose dust it sweeps up (Phoebe's ring on Iapetus: Verbiscer, Skrutskie & Hamilton 2009),
 * unless another locked moon lies between and takes it first;
 * `trailing` inside `MAGNETOSPHERE_RADII` of a gas giant. Stage 5's moons decide both; draws nothing.
 */
export function coatingOf(
  ws: Pick<WorkingSystem, 'moons'>,
  m: WorkingMoon,
  planet: Pick<WorkingBody, 'kind'>,
  planetDistance: number,
): BodyFixed['coating'] {
  if (!isLockedMoon(m)) return undefined;
  const around = ws.moons.filter((o) => o.planetId === m.planetId && o.a > m.a);
  // The dust spirals in and the first locked moon it meets sweeps up most of it (Tamayo et al.
  // 2011: Iapetus takes Phoebe's, and shields Titan), so a locked moon nearer the source shields it.
  const source = Math.min(...around.filter((o) => o.origin === 'capture').map((o) => o.a));
  const leading = around.every((o) => !(o.a < source) || !isLockedMoon(o)) && source < Infinity;
  const trailing = planet.kind === 'gas-giant' && planetDistance < MAGNETOSPHERE_RADII;
  if (!leading && !trailing) return undefined;
  return { ...(leading ? { leading: true } : {}), ...(trailing ? { trailing: true } : {}) };
}

/** What doesn't change in stage 6 for a moon above the major-body mass. */
export function moonFixed(
  ws: WorkingSystem,
  m: WorkingMoon,
  planet: WorkingBody,
  star: StarFacts,
): BodyFixed {
  const radiusKm = smallRadiusKm(m.mass);
  const planetRadiusKm = radiusOf(planet.mass, conditionsOf(planet, star)) * EARTH_RADIUS_KM;
  const planetMass = totalMass(planet.mass);
  const distanceKm = m.a * AU_KM;
  const tides = m.origin === 'disk' && GIANTS.has(planet.kind);
  // In a chain its forced e heats it; outside one, its free e, which tides have damped (S16c-12).
  const heatOf = (e: number) => (tides ? tidalHeatOf(planetMass, radiusKm, distanceKm, e) : 0);
  const basics = bodyBasics(m.mass, radiusKm / EARTH_RADIUS_KM, false);
  const planetDistance = distanceKm / planetRadiusKm;
  return {
    ...NO_FACTS,
    role: 'moon',
    origin: m.origin,
    planetMass,
    ...basics,
    a: planet.a,
    e: planet.e,
    planetDistance,
    orbitSpeed: Math.sqrt((GM_EARTH * planetMass) / distanceKm),
    formedTime: m.formedTime,
    formedAt: m.formedAt,
    iceFrom: m.iceFrom,
    tidalHeat: heatOf(m.forcedE ?? FREE_E),
    ...(m.chain
      ? {
          chain: {
            ...(m.chain.brokenAt !== undefined ? { brokenAt: m.chain.brokenAt } : {}),
            freeHeat: heatOf(FREE_E),
          },
        }
      : {}),
    tilt: 0,
    locked: isLockedMoon(m),
    impacts: ws.impacts[m.id] ?? [],
    bombarded: ws.bombarded[m.id],
    earlyHeat: star.earlyHeat,
    iceMix: iceMixOf(ws, basics.icy, m.iceFrom ?? m.formedAt, star),
    coating: coatingOf(ws, m, planet, planetDistance),
  };
}

/** Aluminium-26's heat left at `formedTime`, relative to the Sun's at time 0 (S15-19). */
export function aluminiumHeat(earlyHeat: number, formedTime: number): number {
  return earlyHeat * 2 ** (-Math.max(0, formedTime) / AL26_HALF_LIFE);
}

/**
 * How far a body melted (S15-19, S15-30): fully from `FULL_MELT_MASS` (M⊕) up, by the heat of
 * accretion (`ICY_FULL_MELT_MASS` for an icy body); below it by aluminium-26 and its radius (km),
 * after the deposit rules' sizes, an icy body at most partly. Small bodies (S15-30) pass theirs too (step 7b).
 */
export function meltOf(mass: number, radiusKm: number, aluminium: number, icy = false): Melt {
  if (mass >= (icy ? ICY_FULL_MELT_MASS : FULL_MELT_MASS)) return 'full';
  if (!(aluminium > 0)) return 'none';
  const partial = PARTIAL_MELT_RADIUS * aluminium ** MELT_HEAT_EXPONENT;
  // Aluminium-26 melts an icy body's ice and lets its rock sink, but the water carries the heat off
  // before the rock itself melts: at most 'partial' (separated into rock and ice).
  if (radiusKm >= FULL_MELT_FACTOR * partial) return icy ? 'partial' : 'full';
  return radiusKm >= partial ? 'partial' : 'none';
}

/**
 * Heat flow's size, Earth's 1 (S15-19): the rock that makes radioactive heat, M⊕ over `EARTH_ROCK`,
 * per area (R⊕²). It goes about as the radius for rocky bodies, but is lower for iron-rich ones
 * (Mercury) and for icy ones, whose ice makes no heat. Capped at `HEAT_SIZE_CAP`.
 */
export function heatSize(f: Pick<BodyFixed, 'ingredients' | 'radius'>): number {
  if (!(f.radius > 0)) return 0;
  return Math.min(HEAT_SIZE_CAP, f.ingredients.rock / EARTH_ROCK / f.radius ** 2);
}

/** Interior heat at formation, relative to Earth's today (S15-19). */
export function startingHeat(f: Pick<BodyFixed, 'ingredients' | 'radius'>): number {
  return HEAT_START * heatSize(f);
}

/** Whether a body is a giant (no surface, never stepped beyond its temperature). */
export const isGiant = (f: Pick<BodyFixed, 'kind'>): boolean =>
  f.kind === 'gas-giant' || f.kind === 'ice-giant';

/** Earth oceans of water at or near a body's surface when it joins (S15-23). */
export function surfaceWater(f: BodyFixed): number {
  if (isGiant(f)) return 0;
  const oceans = f.ingredients.water / EARTH_OCEAN;
  return f.icy ? oceans : SURFACE_WATER_SHARE * oceans;
}

/** The air a magma ocean left as it froze (`MAGMA_OCEAN_CO2`), bar by gas. */
export function magmaOceanAir(f: BodyFixed): BodyStateValues['air'] {
  if (!(f.radius > 0)) return {};
  const co2 =
    (MAGMA_OCEAN_CO2 * (f.ingredients.iron + f.ingredients.rock) * f.gravity) / f.radius ** 2;
  return co2 > 0 ? { 'carbon-dioxide': co2, nitrogen: OUTGAS_N2 * co2 } : {};
}

/** Whether a body tracks its layering (S16c-13): icy, and not a giant. */
export const isLayered = (f: Pick<BodyFixed, 'icy' | 'kind'>): boolean => f.icy && !isGiant(f);

const LAYERS: readonly Layering[] = ['mixed', 'partial', 'layered'];

/**
 * An icy body's starting layering (S16c-13): by its melt (none mixed, partial partly, full layered),
 * one layer further if `spread` (its `LAYERING_SPREAD` draw).
 */
export function startingLayering(melt: Melt, spread: boolean): Layering {
  const k = melt === 'full' ? 2 : melt === 'partial' ? 1 : 0;
  return LAYERS[Math.min(2, k + (spread ? 1 : 0))]!;
}

/**
 * A body's values when it joins stage 6 (S15-19, S15-23): the processes refine them at once.
 * `spread` is an icy body's layering draw (`stateBodies`), false for a hand-made one by default.
 */
export function startingValues(f: BodyFixed, star: StarFacts, spread = false): BodyStateValues {
  const flux = (luminosityAt(star, f.formedTime) / f.a ** 2) * fluxFactor(f.e);
  const temperature = equilibriumTemperatureAt(flux);
  const water = surfaceWater(f);
  const melt = meltOf(
    f.solidMass,
    f.radius * EARTH_RADIUS_KM,
    aluminiumHeat(f.earlyHeat, f.formedTime),
    f.icy,
  );
  const envelope = f.mass > 0 ? f.ingredients.gas / f.mass : 0;
  const air = melt === 'full' && !isGiant(f) && envelope <= 0 ? magmaOceanAir(f) : {};
  const values: BodyStateValues = {
    melt,
    heat: startingHeat(f) + tidalHeatAt(f, f.formedTime),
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
    air,
    co2Ground: 0,
    airless: !((air['carbon-dioxide'] ?? 0) * (1 + OUTGAS_N2) >= AIR_TOP),
    envelope,
    surfaceTemperature: temperature,
    runaway: false,
    life: 'none',
    lifeUnderIce: 'none',
    lifeResets: 0,
    impactsApplied: 0,
    polarIce: false,
    groundIce: false,
    renewedAt: f.formedTime,
    craters: 0,
    clearedAt: f.formedTime,
    shownCraters: 0,
    bareCraters: 0,
    field: false,
    snowballSince: 0,
    snowballUntil: 0,
    snowballs: 0,
    overturnUntil: 0,
    overturns: 0,
    floodBasalt: false,
    plumes: false,
    lost: {},
  };
  if (melt !== 'none') values.meltTime = f.formedTime;
  if (isLayered(f)) values.layering = startingLayering(melt, spread);
  return values;
}

// ---- The body as it is now (S16c-5) ----------------------------------------------------------------

const INGREDIENTS: readonly Ingredient[] = ['iron', 'rock', 'water', 'ices', 'gas'];

/** Whether anything is in a `lost` record. */
function anyLost(lost: Readonly<BodyStateValues['lost']>): boolean {
  for (const k in lost) if ((lost[k as Ingredient] ?? 0) > 0) return true;
  return false;
}

/**
 * The radius, R⊕, a stepped body of these ingredients has by the functions `planetFixed` and
 * `moonFixed` use for a body that can lose ice: the core's for a planet, the small body's for a moon.
 */
function solidRadiusOf(role: BodyFixed['role'], ingredients: Readonly<Record<Ingredient, number>>) {
  return role === 'planet' ? coreRadius(ingredients) : smallRadiusKm(ingredients) / EARTH_RADIUS_KM;
}

/**
 * A body as it is now (S16c-5): its starting facts with what it lost to space (`values.lost`) taken
 * off its ingredients, and its mass, solid mass, radius, gravity, escape speed and `icy` worked out
 * again. The radius goes as the radius functions do (`coreRadius` for a planet, `smallRadiusKm` for a
 * moon), relative to the starting radius, so a hand-made body keeps its own. With nothing lost it is
 * `fixed` itself, so a body that loses nothing is unchanged to the bit. Stage 6 reads mass, solid
 * mass, radius, gravity, escape speed, ingredients and `icy` only through this. A giant loses
 * nothing.
 */
export function bulkOf(fixed: BodyFixed, values: Pick<BodyStateValues, 'lost'>): BodyFixed {
  const { lost } = values;
  if (lost === undefined || !anyLost(lost) || isGiant(fixed)) return fixed;
  const start = fixed.ingredients;
  const ingredients = { ...start };
  for (const k of INGREDIENTS) {
    const x = lost[k];
    if (x !== undefined && x > 0) ingredients[k] = Math.max(0, start[k] - x);
  }
  const from = solidRadiusOf(fixed.role, start);
  const radius = from > 0 ? (fixed.radius * solidRadiusOf(fixed.role, ingredients)) / from : 0;
  return {
    ...fixed,
    ...bodyBasics(ingredients, radius, false),
    // Rock knocked off (S16c-29) makes no more heat, and the water with it was never this body's to
    // keep: it starts again as what is left.
    joined: (lost.rock ?? 0) > 0 ? { ...fixed, ...bodyBasics(ingredients, radius, false) } : fixed,
  };
}

/**
 * The body as it joined stage 6 (S16c-5): `bulkOf`'s starting facts, or `f` itself. Of a planet whose
 * mantle was stripped (S16c-29), what the blow left.
 */
export const startOf = (f: BodyFixed): BodyFixed => f.joined ?? f;

/**
 * Every body stage 6 steps, with its starting state (S15-2): the planets, then the moons above
 * the major-body mass, in the working system's order. Small bodies get their own pass (S15-30).
 * An icy body's layering draws one number from `purposeRng(stage, body, 'layering')` (S16c-13),
 * `stage` being stage 6's stream.
 */
export function stateBodies(
  ws: WorkingSystem,
  stage: Rng = stageRng(ws.seed, 'evolution'),
): BodyState[] {
  const { star } = ws;
  if (!star) throw new Error('stateBodies: the star is not made yet');
  const out: BodyState[] = [];
  const conversion = stageRng(ws.seed, 'conversion');
  const add = (id: BodyId, fixed: BodyFixed) => {
    const spread = isLayered(fixed) && next(purposeRng(stage, id, 'layering')) < LAYERING_SPREAD;
    out.push({ id, fixed, values: startingValues(fixed, star, spread) });
  };
  for (const b of ws.bodies) add(b.id, planetFixed(ws, b, star, conversion));
  for (const m of ws.moons) {
    // A moon stage 6 stepped stays one, though the ice it lost took it under the major-body mass.
    if (!isSteppedMoon(m) && ws.states[m.id] === undefined) continue;
    const planet = ws.bodies.find((b) => b.id === m.planetId);
    if (!planet) continue;
    add(m.id, moonFixed(ws, m, afterImpact(ws, planet), star));
  }
  return out;
}
