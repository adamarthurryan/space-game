/** Stage 6's rules for water (planning/sprint-15.md): oxidising water (S15-26). */

import { hasSeas, hasSurface, type Step } from '../processes';
import { reachedThisStep, type Rule } from '../rule';
import type { BodyStateValues } from '../../../../model/system/record';
import { isGiant, type StepContext } from '../state';

/**
 * Without oxygen-making life (whose `oxidising-by-life` is logged by `life.ts`), a body whose surface has been wet this many years has one chance of
 * `OXIDISING_CHANCE` that its water became oxidising (S15-26, the deposit rules' uranium line).
 */
export const OXIDISING_WET_YEARS = 1e9;
export const OXIDISING_CHANCE = 0.1;

/** Until when in this step a body had seas: its end, or when they went. */
const wetUntil = (s: Readonly<BodyStateValues>, c: StepContext, step: Step): number | undefined =>
  hasSeas(s, c.time) ? c.time : step.dried;

export const WATER_RULES: readonly Rule[] = [
  {
    id: 'oxidising-water',
    applies: (f) => !isGiant(f),
    when: (s, f, c, step) =>
      !s.oxidising &&
      hasSurface(s, f) &&
      wetUntil(s, c, step) !== undefined &&
      reachedThisStep(s.wetYears, c.dt, OXIDISING_WET_YEARS),
    odds: OXIDISING_CHANCE,
    once: true,
    effect: () => ({ oxidising: true }),
    time: (s, _f, c, step) =>
      Math.max(step.from, wetUntil(s, c, step)! - (s.wetYears - OXIDISING_WET_YEARS)),
    log: 'The long-lived seas became oxidising',
  },
];
