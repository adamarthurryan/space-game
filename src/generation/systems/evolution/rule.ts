/**
 * The shape of stage 6's rule tables (S15-11 in planning/sprint-15.md): typed data, one entry per
 * event that may or may not happen. Private to `generation/systems/`.
 */

import type { Rng } from '../../../foundation/math/rng';
import type { Process, Step } from './processes';
import type { BodyStateValues } from '../../../model/system/record';
import type { BodyFixed, StepContext } from './state';

export interface Rule {
  /** Also the history entry's `event`. */
  id: string;
  /** Who the rule applies to at all, checked once. */
  applies?: (f: BodyFixed) => boolean;
  /** `step` tells when what holds now began, inside this step (`Step.dates`). */
  when: (s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext, step: Step) => boolean;
  /**
   * Per step: a chance, or the chance for this step from dt (`perGyr`). 'once' rules stop after
   * firing. A rule whose odds are exactly 1 draws nothing for them (its stream is made only if its
   * effect takes `rng`); any other draws one number each step its condition holds.
   */
  odds:
    | number
    | { perGyr: number }
    | ((s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext, step: Step) => number);
  once?: boolean;
  /**
   * May fire again in the same step while `when` holds (one draw each time), for events with dates
   * of their own, such as stage 5's impacts; at most `MAX_REPEATS` times a step.
   */
  again?: boolean;
  effect: (
    s: Readonly<BodyStateValues>,
    f: BodyFixed,
    c: StepContext,
    rng: Rng,
  ) => Partial<BodyStateValues>;
  /**
   * The entry's date, years after collapse, inside the step, from the values before the effect. A date
   * that falls by chance is drawn from the rule's own stream, `rng`, after the draw against its odds
   * (undefined for a rule whose odds are 1).
   */
  time: (
    s: Readonly<BodyStateValues>,
    f: BodyFixed,
    c: StepContext,
    step: Step,
    rng: Rng | undefined,
  ) => number;
  /**
   * Processes run once the rule has fired, over the rest of the step from its date: for a change whose
   * effects the step's processes, already run, would otherwise only show at the next. A function, as
   * the modules import each other in a ring.
   */
  then?: () => readonly Process[];
  /**
   * The entry's `data`, from the values before the effect (e.g. a crater's width). `start` holds the
   * values at the start of the step, before its processes: the last known before an entry dated
   * earlier than the step's time (`time`), so what was true at that date is read from it. They are
   * kept only when `when` already holds at the start of the step (an impact's date doesn't depend
   * on the processes); otherwise `start` is the values as the rule fires.
   */
  data?: (
    s: Readonly<BodyStateValues>,
    f: BodyFixed,
    c: StepContext,
    start: Readonly<BodyStateValues>,
  ) => Record<string, number | string>;
  /** The line the developer view shows, e.g. 'Oceans boiled away in a runaway greenhouse'. */
  log: string;
}

/** The most times an `again` rule fires in one step. */
export const MAX_REPEATS = 16;

const YEARS_PER_GYR = 1e9;

/** The chance in a step of `dt` years of an event with chance `perGyr` per billion years. */
export function chancePerGyr(perGyr: number, dt: number): number {
  const p = Math.min(1, Math.max(0, perGyr));
  return 1 - (1 - p) ** (dt / YEARS_PER_GYR);
}

/**
 * Whether a value that grew by `dt` this step (years wet, an ocean's age) reached `threshold` in
 * this step: so a rule rolls its odds once, when the condition is first met.
 */
export function reachedThisStep(value: number, dt: number, threshold: number): boolean {
  return value >= threshold && value - dt < threshold;
}
