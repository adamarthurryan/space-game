/**
 * The present day (S15-31 in planning/sprint-15.md): a body's `WorldFacts`, made from its last
 * stage 6 values. Pure, and drawing nothing: the two chances the deposit rules give the ice (polar
 * craters, ice under the soil) are rules of their own, rolled at the star's age and logged
 * (`rules/ice.ts`), and arrive here as `polarIce` and `groundIce`.
 *
 * - **Surface**, by a fixed order of tests: gaseous (a giant, or an envelope that isn't Hycean),
 *   molten, hycean, ocean, continental, icy or cratered-ice, volcanic, arid (small seas),
 *   desert, cratered. A volcanic world with small seas stays volcanic; its `ocean` tells of them.
 * - **Air:** the main gas is the one with the largest pressure; under `AIRLESS` bar a body is
 *   airless. Giants and envelopes are hydrogen, with no surface pressure and no `gases`. Over a
 *   surface ocean or small seas the air also holds water's saturation vapour pressure at the surface temperature
 *   (S16c-11), so steam may be its main gas; stage 6's air leaves it out, as its greenhouse counts
 *   it (`vapourTau`), and so do the deposits, which read stage 6's air. `gases` lists the notable
 *   gases of that air (`notableGases`, step 8b), the steam and today's methane (S16c-16, already in
 *   the last values) included; `pressure` is the whole air's.
 * - **Volcanism** is at the surface only while the volcanoes outgas at least `SURFACE_VOLCANISM` of
 *   the bare-rock rate (S16c-10): under deep water a body is volcanic only inside.
 * - **Ocean:** at the surface (liquid water deep enough to cover it), small seas (liquid water that
 *   isn't: step 16b of sprint 16c), under ice (S15-23), or under
 *   hydrogen (Hycean, S15-18).
 * - **Salt** (S16e-8, `salt.ts`), of any ocean. Its magnetic field and whether it was once molten are left
 *   null, for the conversion and `evolutionStage`.
 * - **Water** (S16d-11): the depth and cover of what lies on the ground, liquid or frozen, as the
 *   albedo reads them (`COVER_FULL_DEPTH`), a rocky body's ice too thin to be global with it. **Dried
 *   seas** (S16d-13) from what `evolveBody` noted of them.
 * - **Polar caps** (`ice.capEdge`, S16d-12) wait for the conversion, which knows the pole and the
 *   spin (`capEdge.ts`).
 * - **Surface age** (S16c-18): the star's age less when the surface was last renewed
 *   (`BodyStateValues.renewedAt`), so the body's own age if nothing renewed it. A frozen surface is
 *   `icy` while younger than `OLD_ICE_AGE`, else `cratered-ice` (S16c-4).
 * - **Traits and processes going on today** are left empty: `traitStep` (`traits.ts`) gathers them
 *   once every body has its world, as they read the neighbours too (S16c-19, S16c-20).
 *
 * `f` is the body as stage 6 left it (`bulkOf`, S16c-5).
 */

import {
  ATMOSPHERE_GASES,
  NOTABLE_GAS_SHARE,
  type AtmosphereGas,
  type SurfaceType,
  type WorldFacts,
} from '../../../model/system/body';
import { AIR_TOP } from '../physical';
import { crateringOf } from './craters';
import {
  COVER_FULL_DEPTH,
  COVERING_DEPTH,
  depthOf,
  hasSeas,
  HYCEAN_MAX,
  HYCEAN_WATER,
  isSnowball,
  MOLTEN_SURFACE,
  OLD_ICE_AGE,
  pressureOf,
  saturationPressure,
  OCEAN_WORLD_DEPTH,
  steamOf,
  surfaceVolcanic,
} from './processes';
import { makesOxygen, oxygenFading } from './rules/life';
import type { BodyStateValues } from '../../../model/system/record';
import { saltOf } from './salt';
import { isGiant, type BodyFixed } from './state';

/** Air under this, bar, is none: the top of an atmosphere (S15-32), so an airless body. */
export const AIRLESS = AIR_TOP;
/** Air at least this, bar, makes bare rock a desert rather than cratered (Mars has 0.006). */
export const DESERT_AIR = 0.001;
/** An ocean world's depth (S15-31), in `processes.ts` since its sea renews its surface (S16c-47). */
export { OCEAN_WORLD_DEPTH };
/** The surface under a Hycean world's hydrogen is from this to `HYCEAN_MAX` K (S15-18). */
export const HYCEAN_MIN = 273;

/** The seas a body has had since its ground was last made anew (`BodyHistory.seas`, S16d-13). */
export interface PastSeas {
  /** km, as a layer over the whole globe, at their deepest. */
  depth: number;
  /** Years after collapse: when the last of them left the surface; undefined while they are there. */
  goneAt: number | undefined;
}

type Gas = Exclude<AtmosphereGas, 'none'>;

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

/**
 * The air's notable gases (step 8b of planning/sprint-16c.md), bar, in `ATMOSPHERE_GASES` order:
 * each at least `NOTABLE_GAS_SHARE` of the whole and `AIR_TOP`, and `main` always. `{}` when `main`
 * is none.
 */
export function notableGases(
  air: Readonly<BodyStateValues['air']>,
  main: AtmosphereGas,
): WorldFacts['atmosphere']['gases'] {
  if (main === 'none') return {};
  const total = pressureOf(air);
  const gases: WorldFacts['atmosphere']['gases'] = {};
  for (const gas of ATMOSPHERE_GASES) {
    if (gas === 'none') continue;
    const p = air[gas] ?? 0;
    if (gas === main || (p > 0 && p >= NOTABLE_GAS_SHARE * total && p >= AIR_TOP)) {
      gases[gas] = p;
    }
  }
  return gases;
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

/** Years since a body's surface was last renewed (S16c-18), at the star's `age`. */
export const surfaceAgeOf = (s: Pick<BodyStateValues, 'renewedAt'>, age: number): number =>
  Math.max(0, age - s.renewedAt);

/** Liquid water at the surface, however little. */
const seasOf = (s: Readonly<BodyStateValues>): boolean => s.waterState === 'liquid' && s.water > 0;

/**
 * The surface, by S15-31's order of tests, for a body with a solid surface; frozen, young or old by
 * its surface age (S16c-4, S16c-18).
 */
function solidSurface(s: Readonly<BodyStateValues>, f: BodyFixed, age: number): SurfaceType {
  const depth = depthOf(s.water, f);
  const covered = depth >= COVERING_DEPTH;
  if (s.surfaceTemperature >= MOLTEN_SURFACE) return 'molten';
  if (covered && s.waterState === 'liquid') {
    return depth >= OCEAN_WORLD_DEPTH ? 'ocean' : 'continental';
  }
  if (covered && s.waterState === 'ice') {
    return surfaceAgeOf(s, age) < OLD_ICE_AGE ? 'icy' : 'cratered-ice';
  }
  if (surfaceVolcanic(s, f)) return 'volcanic';
  if (seasOf(s)) return 'arid';
  return pressureOf(s.air) >= DESERT_AIR ? 'desert' : 'cratered';
}

const NO_ICE = { polar: false, subsurface: false, global: false } as const;

/**
 * The air over a surface ocean or small seas (S16c-11): stage 6's, plus water's saturation vapour pressure at the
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

/** The share of the ground a layer of water this deep, km, covers (S16d-11). */
const coverOf = (depth: number): number => Math.min(1, depth / COVER_FULL_DEPTH);

/**
 * What past seas left that still shows (S16d-13): their share of the ground at their widest, and the
 * years since the last of them went. None where there are seas today, if only under a snowball's ice; nor
 * on a frozen world, whose ice hides it; nor for seas older than the ground (`PastSeas`).
 */
function driedOf(
  s: Readonly<BodyStateValues>,
  surface: SurfaceType,
  age: number,
  past: PastSeas | undefined,
): WorldFacts['dried'] {
  if (past?.goneAt === undefined || !(past.depth > 0) || hasSeas(s, age)) return undefined;
  if (surface === 'icy' || surface === 'cratered-ice') return undefined;
  return { cover: coverOf(past.depth), age: Math.max(0, age - past.goneAt) };
}

/**
 * A body's present-day world from its last stage 6 values (S15-31), with `age` the star's age,
 * years, and `past` the seas it has had. `f` is the body now (`bulkOf`). Its traits and processes going on today are empty until
 * `traitStep` (`withStory` for a body alone). Pure.
 */
export function presentDay(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
  past?: PastSeas,
): WorldFacts {
  const temperature = s.surfaceTemperature;
  const cratering = crateringOf(s, f, age);
  const story = {
    // The conversion draws each world's own (S16d-10): nothing here is drawn.
    seed: 0,
    surfaceAge: surfaceAgeOf(s, age),
    traits: [],
    ongoing: [],
    // The conversion works the field out, which goes by the spin, and the stage, which has the history,
    // whether it was once molten (S16e-8).
    field: null,
    onceMolten: null,
  };
  if (isGiant(f) || s.envelope > 0) {
    const hycean = isHycean(s, f);
    return {
      surface: hycean ? 'hycean' : 'gaseous',
      temperature,
      // No surface, so no partial pressures (step 8b): the hydrogen is `main` alone.
      atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
      ice: { ...NO_ICE },
      ocean: hycean ? 'under-hydrogen' : 'none',
      ...(hycean ? { salt: saltOf(s, f, age) } : {}),
      volcanic: false,
      life: 'none',
      ...story,
    };
  }
  const surface = solidSurface(s, f, age);
  const covered = surface === 'ocean' || surface === 'continental';
  // Water below its critical point; molten ground has none.
  const seas = covered || (surface !== 'molten' && seasOf(s));
  const air = seas ? withSteam(s, f) : s.air;
  const frozen = surface === 'icy' || surface === 'cratered-ice';
  // An icy body's ice is the body itself; a rocky one's lies on its ground, however thin (S16d-11).
  const iceOnGround = s.waterState === 'ice' && !f.icy && surface !== 'gaseous';
  const depth = seas || iceOnGround ? depthOf(s.water, f) : 0;
  const dried = driedOf(s, surface, age, past);
  // `airless` is the logged threshold at `AIRLESS` (the air process's last word on the step).
  const main = s.airless ? 'none' : mainGas(air);
  const ocean = covered
    ? 'surface'
    : seas
      ? 'small-seas'
      : s.subsurfaceOcean || isSnowball(s, age)
        ? 'under-ice'
        : 'none';
  return {
    surface,
    temperature,
    atmosphere: {
      pressure: main === 'none' ? 0 : pressureOf(air),
      main,
      gases: notableGases(air, main),
      oxygen: makesOxygen(s.life) || oxygenFading(s, age),
    },
    ice: { polar: s.polarIce, subsurface: s.groundIce, global: frozen },
    ocean,
    ...(ocean === 'none' ? {} : { salt: saltOf(s, f, age) }),
    ...(depth > 0 ? { water: { depth, cover: coverOf(depth) } } : {}),
    ...(dried ? { dried } : {}),
    volcanic: surfaceVolcanic(s, f),
    life: s.life,
    ...story,
    ...(cratering ? { cratering } : {}),
  };
}
