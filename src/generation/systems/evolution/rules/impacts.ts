/**
 * Stage 6's rule for large impacts (S15-28 in planning/sprint-15.md): stage 5's impacts
 * (`ws.impacts`, S14-8) applied at their dates, each logged with its crater's width for sprint 16's
 * impact ores. Their effects follow from the crater and the body, so they draw nothing.
 */

import { EARTH_RADIUS_KM } from '../../physical';
import { hasSurface, MOLTEN_SURFACE } from '../processes';
import type { Rule } from '../rule';
import type { BodyFixed, BodyStateValues } from '../state';

/** A crater at least this wide (km) on a body with a crust and water starts hot water in it. */
export const HOT_WATER_CRATER_KM = 100;
/** A crust: a solid surface cooler than this, K. */
export const CRUST_TEMPERATURE = MOLTEN_SURFACE;
/** A body under this radius (km)… */
export const IMPACT_MELT_RADIUS_KM = 1000;
/** …is melted through by a crater at least this share of its radius wide. */
export const IMPACT_MELT_SHARE = 0.5;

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
 * Whether an impact of this crater melts the body through (S15-28): a small body, a large crater.
 * An icy one only melts partly (its ice). Either way its surface is renewed (S16c-18).
 */
export function meltsThrough(f: BodyFixed, craterKm: number): boolean {
  const radiusKm = f.radius * EARTH_RADIUS_KM;
  return radiusKm < IMPACT_MELT_RADIUS_KM && craterKm >= IMPACT_MELT_SHARE * radiusKm;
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
    data: (s, f, _c, start) => {
      const { craterKm } = f.impacts[s.impactsApplied]!;
      return startsHotWater(start, f, craterKm) ? { craterKm, hotWater: 1 } : { craterKm };
    },
    effect: (s, f) => {
      const impact = f.impacts[s.impactsApplied]!;
      // An icy body's ice melts and its rock sinks, but its rock doesn't melt (as in `meltOf`).
      const melt = f.icy ? 'partial' : 'full';
      const through = meltsThrough(f, impact.craterKm);
      const melted = s.melt !== melt && s.melt !== 'full' && through;
      // Melting it through renews its surface (S16c-18), unless something renewed it since.
      const renewed = through && impact.time > s.renewedAt;
      return {
        impactsApplied: s.impactsApplied + 1,
        ...(melted ? { melt, meltTime: impact.time } : {}),
        ...(renewed ? { renewedAt: impact.time } : {}),
      };
    },
    log: 'A large impact left a crater',
  },
];
