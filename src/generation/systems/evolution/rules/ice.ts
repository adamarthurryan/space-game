/**
 * Stage 6's rules for ice at the present day (S15-31 in planning/sprint-15.md), by the deposit
 * rules' water-ice lines (planning/notes/deposit-rules.md): polar ice on an airless rocky body with
 * a small axial tilt (inferred from the Moon and Mercury), and ice under the soil of a rocky body
 * that was once wet and is now cold (inferred from Mars). Each is certain (a chance until
 * sprint 16c's step 14, which made deposits follow from their conditions, S16c-35) and judged at the
 * star's age; how much of the poles or the soil holds it is the deposit's rarity.
 */

import { DEG } from '../../../../foundation/math/units';
import { hasSeas, hasSurface } from '../processes';
import type { Rule } from '../rule';
import { isGiant, type StepContext } from '../state';

/** Polar ice: a tilt under this (rad)… */
export const POLAR_ICE_TILT = 10 * DEG;
/** …and a mean surface temperature under this, K (Mercury's is about 440). */
export const POLAR_ICE_TEMPERATURE = 500;
/** Ice under the soil: once wet, now under this, K. */
export const GROUND_ICE_TEMPERATURE = 273.15;

/** The last step, at the star's age: the present day. */
const presentDay = (c: StepContext) => c.time >= c.star.age;

export const ICE_RULES: readonly Rule[] = [
  {
    id: 'polar-ice',
    applies: (f) => !isGiant(f) && !f.icy && f.tilt < POLAR_ICE_TILT,
    when: (s, f, c) =>
      presentDay(c) &&
      hasSurface(s, f) &&
      s.airless &&
      s.surfaceTemperature < POLAR_ICE_TEMPERATURE,
    odds: 1,
    once: true,
    effect: () => ({ polarIce: true }),
    log: 'Ice gathered in craters at the poles that never see the sun',
  },
  {
    id: 'ground-ice',
    applies: (f) => !isGiant(f) && !f.icy,
    when: (s, f, c) =>
      presentDay(c) &&
      hasSurface(s, f) &&
      s.wetYears > 0 &&
      !s.runaway &&
      !hasSeas(s, c.time) &&
      s.surfaceTemperature < GROUND_ICE_TEMPERATURE,
    odds: 1,
    once: true,
    effect: () => ({ groundIce: true }),
    log: 'The water of its wet past lies frozen under the soil',
  },
];
