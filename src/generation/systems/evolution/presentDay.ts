/**
 * The present day (S15-31 in planning/sprint-15.md): a body's `WorldFacts`, made from its last
 * stage 6 values. Pure, and drawing nothing: the two chances the deposit rules give the ice (polar
 * craters, ice under the soil) are rules of their own, rolled at the star's age and logged
 * (`rules/ice.ts`), and arrive here as `polarIce` and `groundIce`.
 *
 * - **Surface**, by a fixed order of tests: gaseous (a giant, or an envelope that isn't Hycean),
 *   molten, hycean, ocean, continental, icy, volcanic, desert, cratered.
 * - **Air:** the main gas is the one with the largest pressure; under `AIRLESS` bar a body is
 *   airless. Giants and envelopes are hydrogen, with no surface pressure. Over a surface ocean the
 *   air also holds water's saturation vapour pressure at the surface temperature (S16c-11), so steam
 *   may be its main gas; stage 6's air leaves it out, as its greenhouse counts it (`vapourTau`), and
 *   so do the deposits, which read stage 6's air.
 * - **Volcanism** is at the surface only while the volcanoes outgas at least `SURFACE_VOLCANISM` of
 *   the bare-rock rate (S16c-10): under deep water a body is volcanic only inside.
 * - **Ocean:** at the surface (liquid water deep enough to cover it), under ice (S15-23), or under
 *   hydrogen (Hycean, S15-18).
 * - **Surface age, traits, processes going on today** (sprint 16c, planning/sprint-16c.md): until
 *   step 6 makes it, every surface is as old as the body (the star's age less its formation time).
 *   Its step 3 gives the traits of tides and layering, step 4 `ice-stripped`, step 5 `hazy`
 *   (`traitsOf`; `thawed` is added by `evolve.ts`, which knows the turnoff), and step 4 the
 *   rate-based processes going on today (`ongoingOf`, from the last step's change, S16c-20), step 5
 *   `methane-outgassing`, drawn by `evolveBody` at the present day. Step 6's `traitStep` takes them over.
 *
 * `f` is the body as stage 6 left it (`bulkOf`, S16c-5).
 */

import {
  WORLD_TRAITS,
  type AtmosphereGas,
  type OngoingProcess,
  type SurfaceType,
  type WorldFacts,
  type WorldTrait,
} from '../../../model/system/body';
import { AIR_TOP } from '../physical';
import {
  COVERING_DEPTH,
  depthOf,
  HAZE_METHANE,
  HYCEAN_MAX,
  MOLTEN_SURFACE,
  pressureOf,
  saturationPressure,
  steamOf,
  surfaceVolcanic,
} from './processes';
import { ownVapour } from './ices';
import {
  EARTH_OCEAN,
  isGiant,
  startOf,
  tidalHeatAt,
  type BodyFixed,
  type BodyStateValues,
} from './state';

/** Air under this, bar, is none: the top of an atmosphere (S15-32), so an airless body. */
export const AIRLESS = AIR_TOP;
/** Air at least this, bar, makes bare rock a desert rather than cratered (Mars has 0.006). */
export const DESERT_AIR = 0.001;
/** Liquid water at least this deep, km of global layer, is an ocean world (Earth has 2.7). */
export const OCEAN_WORLD_DEPTH = 5;
/** A Hycean world's solids are at least this share water (S15-18)… */
export const HYCEAN_WATER = 0.1;
/** …and the surface under its hydrogen is from this to `HYCEAN_MAX` K. */
export const HYCEAN_MIN = 273;

/** Tidal heat today at least this, relative to Earth's interior heat, makes a body `tidally-heated`. */
export const TIDAL_TRAIT = 0.1;
/**
 * A body that lost at least this share of its starting water and ices to space is `ice-stripped`
 * (S16c-14): rock shows.
 */
export const STRIPPED_SHARE = 0.5;
/**
 * A rate-based process is going on today (S16c-7, S16c-20) while what it takes away is falling and
 * would be gone within this many years at the last step's rate.
 */
export const ONGOING_HORIZON = 5e8;

type Gas = Exclude<AtmosphereGas, 'none'>;

const LAYERING_TRAIT = {
  mixed: 'unlayered',
  partial: 'partly-layered',
  layered: 'layered',
} as const satisfies Record<NonNullable<BodyStateValues['layering']>, WorldTrait>;

/**
 * The traits of a body's tides and layering (S16c-6, S16c-12, S16c-13), in `WORLD_TRAITS` order:
 * `resonant` in a chain that holds today; `tidally-heated` with tidal heat today of at least
 * `TIDAL_TRAIT`; `heated-once` if it had that much until its chain broke, and has no longer; and an
 * icy body's layering. `age` is the star's. Step 6 of sprint 16c moves this into `traitStep`.
 */
export function traitsOf(s: Readonly<BodyStateValues>, f: BodyFixed, age: number): WorldTrait[] {
  const traits: WorldTrait[] = [];
  const brokenAt = f.chain?.brokenAt;
  if (f.chain && brokenAt === undefined) traits.push('resonant');
  const heated = tidalHeatAt(f, age) >= TIDAL_TRAIT;
  if (heated) traits.push('tidally-heated');
  if (!heated && brokenAt !== undefined && tidalHeatAt(f, brokenAt) >= TIDAL_TRAIT) {
    traits.push('heated-once');
  }
  if (s.layering !== undefined) traits.push(LAYERING_TRAIT[s.layering]);
  if (isHazy(s)) traits.push('hazy');
  if (isIceStripped(s, f)) traits.push('ice-stripped');
  return traits;
}

/**
 * Whether a body's air holds a methane haze today (S16c-16): methane of at least `HAZE_METHANE`, the
 * same haze that darkens its albedo, over a surface that keeps air.
 */
export const isHazy = (s: Readonly<BodyStateValues>): boolean =>
  !s.airless && s.envelope <= 0 && (s.air.methane ?? 0) >= HAZE_METHANE;

/**
 * Whether a body lost at least `STRIPPED_SHARE` of the water and ices it started with to space
 * (S16c-14). `f` may be the body now (`bulkOf`) or as it joined.
 */
export function isIceStripped(s: Readonly<BodyStateValues>, f: BodyFixed): boolean {
  const { water, ices } = startOf(f).ingredients;
  const lost = (s.lost.water ?? 0) + (s.lost.ices ?? 0);
  return water + ices > 0 && lost >= STRIPPED_SHARE * (water + ices);
}

/** `world` with `trait` among its traits, in `WORLD_TRAITS` order (the same object if it has it). */
export function withTrait(world: WorldFacts, trait: WorldTrait): WorldFacts {
  if (world.traits.includes(trait)) return world;
  const traits = WORLD_TRAITS.filter((t) => t === trait || world.traits.includes(t));
  return { ...world, traits };
}

/** Whether `now` is falling from `before` fast enough to be gone within `ONGOING_HORIZON`. */
function goingSoon(before: number, now: number, dt: number): boolean {
  if (!(now > 0) || !(before > now) || !(dt > 0)) return false;
  return now / ((before - now) / dt) < ONGOING_HORIZON;
}

/**
 * The rate-based processes going on today (S16c-7, S16c-20), in `ONGOING_PROCESSES` order, from how
 * the values changed over the last step (`last`: its start and length):
 * - `ice-vaporising`: surface ice and the `ices` left, on a body whose own vapour decides its water's
 *   fate (`ownVapour`), falling;
 * - `water-escaping`: water as vapour or seas, falling (steam escaping, an ocean boiling away);
 * - `envelope-escaping`: a hydrogen envelope, falling.
 * Each only while it would be gone within `ONGOING_HORIZON` at that rate. And by duty cycle:
 * - `methane-outgassing` (S16c-16): methane in the air, which stage 6 puts there only at the present
 *   day, when the body's draw says it is being resupplied (`methaneToday` in `ices.ts`).
 */
export function ongoingOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  last: { values: Readonly<BodyStateValues>; dt: number } | undefined,
): OngoingProcess[] {
  const methane = (s.air.methane ?? 0) > 0;
  if (!last) return methane ? ['methane-outgassing'] : [];
  const out: OngoingProcess[] = [];
  const { values: b, dt } = last;
  const { ices } = startOf(f).ingredients;
  const iceOf = (v: Readonly<BodyStateValues>) =>
    (v.waterState === 'ice' ? v.water * EARTH_OCEAN : 0) + Math.max(0, ices - (v.lost.ices ?? 0));
  if (s.waterState === 'ice' && ownVapour(s, f) && goingSoon(iceOf(b), iceOf(s), dt)) {
    out.push('ice-vaporising');
  }
  const wet = s.waterState === 'vapour' || s.waterState === 'liquid';
  if (wet && goingSoon(b.water, s.water, dt)) out.push('water-escaping');
  if (goingSoon(b.envelope, s.envelope, dt)) out.push('envelope-escaping');
  if (methane) out.push('methane-outgassing');
  return out;
}

/** The gas with the largest pressure (none for no air). */
export function mainGas(air: Readonly<BodyStateValues['air']>): AtmosphereGas {
  let main: AtmosphereGas = 'none';
  let most = 0;
  for (const gas in air) {
    const p = air[gas as Gas] ?? 0;
    if (p > most) {
      most = p;
      main = gas as Gas;
    }
  }
  return main;
}

/** S15-18: a sub-Neptune that kept its envelope over a watery core, its ocean between 273 and 400 K. */
export function isHycean(s: Readonly<BodyStateValues>, f: BodyFixed): boolean {
  return (
    !isGiant(f) &&
    s.envelope > 0 &&
    f.solidMass > 0 &&
    f.ingredients.water / f.solidMass >= HYCEAN_WATER &&
    s.waterState === 'liquid' &&
    s.surfaceTemperature >= HYCEAN_MIN &&
    s.surfaceTemperature <= HYCEAN_MAX
  );
}

/** The surface, by S15-31's order of tests, for a body with a solid surface. */
function solidSurface(s: Readonly<BodyStateValues>, f: BodyFixed): SurfaceType {
  const depth = depthOf(s.water, f);
  const covered = depth >= COVERING_DEPTH;
  if (s.surfaceTemperature >= MOLTEN_SURFACE) return 'molten';
  if (covered && s.waterState === 'liquid') {
    return depth >= OCEAN_WORLD_DEPTH ? 'ocean' : 'continental';
  }
  if (covered && s.waterState === 'ice') return 'icy';
  if (surfaceVolcanic(s, f)) return 'volcanic';
  return pressureOf(s.air) >= DESERT_AIR ? 'desert' : 'cratered';
}

const NO_ICE = { polar: false, subsurface: false, global: false } as const;

/**
 * The air over a surface ocean (S16c-11): stage 6's, plus water's saturation vapour pressure at the
 * surface temperature (no more than all its water would make).
 */
export function withSteam(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
): Readonly<BodyStateValues['air']> {
  const steam = Math.min(saturationPressure(s.surfaceTemperature), steamOf(s.water, f));
  // A sea under its own steam (S16c-15) already holds it.
  return steam > (s.air.water ?? 0) ? { ...s.air, water: steam } : s.air;
}

/**
 * A body's present-day world from its last stage 6 values (S15-31), with `age` the star's age,
 * years, and `last` the last step's start and length, for the processes going on today. `f` is the
 * body now (`bulkOf`). Pure.
 */
export function presentDay(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
  last?: { values: Readonly<BodyStateValues>; dt: number },
): WorldFacts {
  const temperature = s.surfaceTemperature;
  // S16c-18, until step 6: never renewed, so as old as the body.
  const story = {
    surfaceAge: Math.max(0, age - f.formedTime),
    traits: traitsOf(s, f, age),
    ongoing: ongoingOf(s, f, last),
  };
  if (isGiant(f) || s.envelope > 0) {
    const hycean = isHycean(s, f);
    return {
      surface: hycean ? 'hycean' : 'gaseous',
      temperature,
      atmosphere: { main: 'hydrogen', oxygen: false },
      ice: { ...NO_ICE },
      ocean: hycean ? 'under-hydrogen' : 'none',
      volcanic: false,
      life: 'none',
      ...story,
    };
  }
  const surface = solidSurface(s, f);
  const air = surface === 'ocean' || surface === 'continental' ? withSteam(s, f) : s.air;
  // `airless` is the logged threshold at `AIRLESS` (the air process's last word on the step).
  const main = s.airless ? 'none' : mainGas(air);
  return {
    surface,
    temperature,
    atmosphere: {
      pressure: main === 'none' ? 0 : pressureOf(air),
      main,
      oxygen: s.life === 'oxygen-making',
    },
    ice: { polar: s.polarIce, subsurface: s.groundIce, global: surface === 'icy' },
    ocean:
      surface === 'ocean' || surface === 'continental'
        ? 'surface'
        : s.subsurfaceOcean
          ? 'under-ice'
          : 'none',
    volcanic: surfaceVolcanic(s, f),
    life: s.life,
    ...story,
  };
}
