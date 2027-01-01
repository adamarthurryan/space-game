/**
 * Stage 6's rule for large impacts (S15-28 in planning/sprint-15.md): each body's largest basins
 * (`ws.impacts`, S16c-38) applied at their dates, each logged with its crater's width for sprint 16's
 * impact ores. Their effects follow from the crater and the body, so they draw nothing.
 */

import { clearedAtDate, impactHeat, MELT_ICE, MELT_ROCK } from '../craters';
import { COVER_FULL_DEPTH, depthOf, hasSurface, MOLTEN_SURFACE } from '../processes';
import type { Rule } from '../rule';
import type { BodyStateValues } from '../../../../model/system/record';
import type { BodyFixed } from '../state';

/** A crater at least this wide (km) on a body with a crust and water starts hot water in it. */
export const HOT_WATER_CRATER_KM = 100;
/** A crust: a solid surface cooler than this, K. */
export const CRUST_TEMPERATURE = MOLTEN_SURFACE;
/** The impact due next, if its date has come by `time`. */
const due = (s: Readonly<BodyStateValues>, f: BodyFixed, time: number) => {
  const impact = f.impacts[s.impactsApplied];
  return impact && impact.time <= time ? impact : undefined;
};

/**
 * Whether an impact of this crater starts hot water (S15-28): a crust, and seas, ice or an ocean
 * under the ice at the impact's date (not steam, water lost to space, or what stays in the mantle).
 */
export function startsHotWater(s: Readonly<BodyStateValues>, f: BodyFixed, craterKm: number) {
  return (
    craterKm >= HOT_WATER_CRATER_KM &&
    hasSurface(s, f) &&
    s.surfaceTemperature < CRUST_TEMPERATURE &&
    ((s.water > 0 && (s.waterState === 'liquid' || s.waterState === 'ice')) || s.subsurfaceOcean)
  );
}

/**
 * Whether an impact of this crater melts the body through (S15-28): it brings the heat to melt all of
 * its rock (`MELT_ROCK`), or an icy one's ice (`MELT_ICE`), which leaves its rock solid. A
 * crater stage 5 makes (`MAX_CRATER_RADII`) hardly ever does: Vesta's Rheasilvia, nearly twice its
 * radius wide, brought a hundredth of it, and Iapetus's and Tethys's
 * basins of 0.8 radii left old ice round them. (Until sprint 16c's step 11 any crater half as wide as
 * the radius of a body under 1 000 km did, which most small moons now have.)
 */
export const meltsThrough = (f: BodyFixed, craterKm: number, starMass: number): boolean =>
  impactHeat(f, craterKm, starMass) >= (f.icy ? MELT_ICE : MELT_ROCK);

/**
 * The share of an impact's energy that the rock vapour it throws round the planet shines down on it, and
 * J per kg to warm seawater and boil it: a quarter goes into Earth's seas, 0.71 of its surface (Sleep et
 * al. 1989, Nature 342, 139).
 */
export const SEA_HEAT_SHARE = 0.25 / 0.71;
export const BOIL_WATER = 3.5e6;
/** Boiling this much off the top of the seas, km, scalds everything sunlight reaches (ibid.). */
export const SUNLIT_DEPTH = 0.2;
const KG_PER_EARTH_MASS = 5.9722e24;
const KG_PER_OCEAN = 1.4e21;

/**
 * What an impact of this crater does to the seas (S16c-30): Earth's boil away whole for a few thousand
 * years under a body some 440 km across, and lose their sunlit top under one of 190. Little water lies
 * as deep in what it covers (`COVER_FULL_DEPTH`). Undefined for a smaller one, or without seas.
 */
export function seasAfter(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  craterKm: number,
  starMass: number,
): 'boiled' | 'scalded' | undefined {
  if (!hasSurface(s, f) || !(s.waterState === 'liquid' || s.snowballUntil > 0)) return undefined;
  const heat = impactHeat(f, craterKm, starMass) * f.mass * KG_PER_EARTH_MASS;
  const oceans = (heat * SEA_HEAT_SHARE) / BOIL_WATER / KG_PER_OCEAN;
  const boiled = depthOf(oceans, f);
  if (boiled >= Math.max(COVER_FULL_DEPTH, depthOf(s.water, f))) return 'boiled';
  return boiled >= SUNLIT_DEPTH ? 'scalded' : undefined;
}

export const IMPACT_RULES: readonly Rule[] = [
  {
    id: 'large-impact',
    applies: (f) => f.impacts.length > 0,
    when: (s, f, c) => due(s, f, c.time) !== undefined,
    odds: 1,
    again: true,
    time: (s, f) => f.impacts[s.impactsApplied]!.time,
    // Hot water by the body as it was before the impact's date: the start of its step, not the end
    // (whose processes may have boiled the seas since).
    data: (s, f, c, start) => {
      const { craterKm } = f.impacts[s.impactsApplied]!;
      const seas = seasAfter(start, f, craterKm, c.star.mass);
      return {
        craterKm,
        ...(startsHotWater(start, f, craterKm) ? { hotWater: 1 } : {}),
        ...(seas ? { seas } : {}),
      };
    },
    effect: (s, f, c) => {
      const impact = f.impacts[s.impactsApplied]!;
      // An icy body's ice melts and its rock sinks, but its rock doesn't melt (as in `meltOf`).
      const melt = f.icy ? 'partial' : 'full';
      const through = meltsThrough(f, impact.craterKm, c.star.mass);
      const melted = s.melt !== melt && s.melt !== 'full' && through;
      // Melting it through renews its surface (S16c-18), unless something renewed it since.
      const renewed = through && impact.time > s.renewedAt;
      return {
        impactsApplied: s.impactsApplied + 1,
        ...(melted ? { melt, meltTime: impact.time } : {}),
        ...(renewed ? { renewedAt: impact.time } : {}),
        ...(through ? clearedAtDate(s, f, impact.time, c.time) : {}),
      };
    },
    log: 'A large impact left a crater',
  },
];
