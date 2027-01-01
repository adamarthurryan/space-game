/**
 * Red giants (S16b-10 to S16b-13 in planning/sprint-16b.md): a G or F star whose age is past its
 * main-sequence lifetime (S16c-33, decision 663: the age decides, as drawn in stage 1), and its
 * track up the subgiant and red giant branches.
 *
 * `StarFacts`' own mass, luminosity, radius and temperature stay the main-sequence star's (taken as
 * those at turnoff), because stages 2 to 5 saw that star; today's values are in `StarFacts.late`
 * (S16b-11). Whatever means "today" reads the star through `todayStar`.
 *
 * The track is anchored on Sackmann, Boothroyd and Kraemer (1993, ApJ 418, 457) for the Sun and
 * scaled by the star's main-sequence lifetime, with τ the time since turnoff in lifetimes:
 * - **subgiant**, τ in [0, `SUBGIANT_END`]: L rises (evenly in log L) from the turnoff luminosity to
 *   `RGB_BASE_GAIN` times it, and T falls evenly to `RGB_BASE_TEMPERATURE`;
 * - **red giant branch**, τ in [`SUBGIANT_END`, `RGB_END`]: with s the share of the way along,
 *   log L = log L_base + (log L_tip − log L_base)·s^`RGB_SHAPE`, and T falls from the base to
 *   `T_TIP` in step with log L;
 * - **radius** from R = √L·(5 772 K/T)², so it is continuous with the main-sequence radius;
 * - **mass lost** on the branch only, `MASS_LOSS_TIP` (at most `MASS_LOSS_MAX_SHARE` of the mass)
 *   × (L/L_tip)^`MASS_LOSS_POWER`, a stand-in for Reimers' law integrated.
 *
 * L, R and lost mass only grow along the track, so today's values are the largest the star has had.
 */

import type { LateStar, StarFacts } from '../../model/system/record';

// ---- The track (S16b-12) ----------------------------------------------------------------------

/** The subgiant branch ends, and the red giant branch begins, this many lifetimes after turnoff. */
export const SUBGIANT_END = 0.07;
/** The red giant branch's tip (the helium flash), in lifetimes after turnoff. */
export const RGB_END = 0.12;
/** The giant branch's base is this many times as bright as the star at turnoff. */
export const RGB_BASE_GAIN = 2.5;
/** K, at the giant branch's base. */
export const RGB_BASE_TEMPERATURE = 4900;
/** L☉ at the tip: nearly the same for every star under 2 M☉ (the flash comes at one core mass). */
export const L_TIP = 2350;
/** How late on the branch the light climbs: log L goes as s^this. */
export const RGB_SHAPE = 3;
/** K, at the tip. */
export const T_TIP = 3100;
/** M☉ lost by the tip… */
export const MASS_LOSS_TIP = 0.25;
/** …but never more than this share of the star's mass… */
export const MASS_LOSS_MAX_SHARE = 0.3;
/** …and along the branch as (L/L_tip)^this. */
export const MASS_LOSS_POWER = 1.2;

/** The Sun's surface temperature, K (as `cloud.ts`'s, kept here to avoid an import cycle). */
const SUN_TEMPERATURE = 5772;

// ---- Swallowing (S16b-13) ---------------------------------------------------------------------

/**
 * A planet whose periapsis comes within this many of the star's radii is swallowed: tides drag it
 * in before the star's surface reaches it (Villaver and Livio 2009, ApJ 705, L81). From
 * `TIDAL_REACH_SMALL` at an Earth mass and below to `TIDAL_REACH_JUPITER` at a Jupiter mass and
 * above, evenly in log(mass) between (S16b-34).
 */
export const TIDAL_REACH_SMALL = 3;
export const TIDAL_REACH_JUPITER = 4;
const JUPITER_MASS = 317.8;

/** The star's reach, in its radii, for a planet or small body of `mass` M⊕ (S16b-13). */
export function tidalReach(mass: number): number {
  if (!(mass > 1)) return TIDAL_REACH_SMALL;
  if (mass >= JUPITER_MASS) return TIDAL_REACH_JUPITER;
  const s = Math.log(mass) / Math.log(JUPITER_MASS);
  return TIDAL_REACH_SMALL + (TIDAL_REACH_JUPITER - TIDAL_REACH_SMALL) * s;
}

// ---- Functions --------------------------------------------------------------------------------

type TrackStar = Pick<StarFacts, 'luminosity' | 'temperature' | 'mass' | 'lifetime'>;

/** The star `tau` lifetimes after turnoff (S16b-12), clamped to the track. Pure. */
export function lateTrack(star: TrackStar, tau: number): LateStar {
  const t = Math.min(RGB_END, Math.max(0, tau));
  const lBase = star.luminosity * RGB_BASE_GAIN;
  let luminosity: number;
  let temperature: number;
  let mass = star.mass;
  if (t <= SUBGIANT_END) {
    const s = t / SUBGIANT_END;
    luminosity = star.luminosity * RGB_BASE_GAIN ** s;
    temperature = star.temperature + (RGB_BASE_TEMPERATURE - star.temperature) * s;
  } else {
    const s = (t - SUBGIANT_END) / (RGB_END - SUBGIANT_END);
    const w = s ** RGB_SHAPE;
    luminosity = Math.exp(Math.log(lBase) + (Math.log(L_TIP) - Math.log(lBase)) * w);
    temperature = RGB_BASE_TEMPERATURE + (T_TIP - RGB_BASE_TEMPERATURE) * w;
    const lost = Math.min(MASS_LOSS_TIP, MASS_LOSS_MAX_SHARE * star.mass);
    mass = star.mass - lost * (luminosity / L_TIP) ** MASS_LOSS_POWER;
  }
  return {
    phase: t <= SUBGIANT_END ? 'subgiant' : 'red-giant',
    turnoff: star.lifetime,
    luminosity,
    radius: Math.sqrt(luminosity) * (SUN_TEMPERATURE / temperature) ** 2,
    temperature,
    mass,
  };
}

/**
 * The star with its late life (S16c-33, decision 663): a G or F star whose age is past its
 * lifetime is evolved, τ = age / lifetime − 1 along the track, with `late`; any other star is
 * returned unchanged, the same object. Pure: nothing is drawn (the age was, in stage 1). An M or K
 * star's lifetime is longer than the oldest age, so it is never evolved; the type check only keeps
 * it so.
 */
export function withLateLife(star: StarFacts): StarFacts {
  const canEvolve = star.type === 'G' || star.type === 'F';
  if (!canEvolve || !(star.age > star.lifetime)) return star;
  return { ...star, late: lateTrack(star, star.age / star.lifetime - 1) };
}

/**
 * The star as it is today (S16b-11): an evolved star's mass, luminosity, radius and temperature
 * from `late`; a main-sequence star itself, the same object.
 */
export function todayStar<
  T extends Pick<StarFacts, 'mass' | 'luminosity' | 'radius' | 'temperature' | 'late'>,
>(star: T): T {
  const { late } = star;
  if (!late) return star;
  return {
    ...star,
    mass: late.mass,
    luminosity: late.luminosity,
    radius: late.radius,
    temperature: late.temperature,
  };
}

/**
 * How much wider orbits round the star are today than at turnoff (S16b-13): M_turnoff/M_today, 1
 * on the main sequence.
 */
export function lateOrbitScale(star: Pick<StarFacts, 'mass' | 'late'>): number {
  return star.late ? star.mass / star.late.mass : 1;
}
