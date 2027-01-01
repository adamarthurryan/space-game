/**
 * Stage 6's rules for ice at the present day (S15-31 in planning/sprint-15.md), by the deposit
 * rules' water-ice lines (planning/notes/deposit-rules.md): polar ice on an airless rocky body with
 * a small axial tilt (inferred from the Moon and Mercury), and ice under the soil of a rocky body
 * that was once wet and is now cold (inferred from Mars). Each is certain (a chance until
 * sprint 16c's step 14, which made deposits follow from their conditions, S16c-35) and judged at the
 * star's age, and dated from when what it needs has held (step 16c of sprint 16c); how much of the poles or the soil holds it is the deposit's rarity.
 */

import { DEG } from '../../../../foundation/math/units';
import { hasSeas, hasSurface, type Step } from '../processes';
import type { Rule } from '../rule';
import type { BodyStateValues } from '../../../../model/system/record';
import { isGiant, type StepContext } from '../state';

/** Polar ice: a tilt under this (rad)… */
export const POLAR_ICE_TILT = 10 * DEG;
/** …and a mean surface temperature under this, K (Mercury's is about 440). */
export const POLAR_ICE_TEMPERATURE = 500;
/** Ice under the soil: once wet, now under this, K. */
export const GROUND_ICE_TEMPERATURE = 273.15;

/** The last step, at the star's age: the present day. */
const presentDay = (c: StepContext) => c.time >= c.star.age;

/** When the log last changed any of these values: 0 for never. */
function lastChange(step: Step, keys: readonly (keyof BodyStateValues)[]): number {
  let last = 0;
  for (const { time, changes } of step.past?.entries ?? []) {
    if (changes && time > last && keys.some((k) => k in changes)) last = time;
  }
  return last;
}

/** Since when the ground has been under `level` K, evenly between the steps: 0 for always. */
function coolSince(
  level: number,
  s: Readonly<BodyStateValues>,
  c: StepContext,
  step: Step,
): number {
  const { times = [], temperatures = [] } = step.past ?? {};
  let k = temperatures.length - 1;
  while (k >= 0 && temperatures[k]! < level) k--;
  if (k < 0) return 0;
  const was = temperatures[k]!;
  const [time, now] =
    k + 1 < temperatures.length
      ? [times[k + 1]!, temperatures[k + 1]!]
      : [c.time, s.surfaceTemperature];
  return times[k]! + ((time - times[k]!) * (was - level)) / (was - now);
}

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
    // Since its poles have been bare of air, on ground cool enough.
    time: (s, f, c, step) =>
      Math.max(
        f.formedTime,
        lastChange(step, ['airless', 'envelope']),
        coolSince(POLAR_ICE_TEMPERATURE, s, c, step),
      ),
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
    // Since its seas went, on ground cold enough.
    time: (s, f, c, step) =>
      Math.max(
        f.formedTime,
        lastChange(step, ['waterState']),
        coolSince(GROUND_ICE_TEMPERATURE, s, c, step),
      ),
    log: 'The water of its wet past lies frozen under the soil',
  },
];
