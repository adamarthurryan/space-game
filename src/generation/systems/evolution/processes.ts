/**
 * Stage 6's processes (S15-12 in planning/sprint-15.md): what changes steadily, not by chance. Each
 * is a pure function of a body's values, what doesn't change and the step, run before the rules at
 * every step, in the order of `PROCESSES`. They draw nothing (S15-13). Step 4 of sprint 15 fills
 * the list: the star's brightening, heat, volcanism, temperature, escape, water and tides.
 */

import type { BodyFixed, BodyStateValues, StepContext } from './state';

/** A threshold a process crossed (S15-9): logged, with exactly the values it changed. */
export interface Crossing {
  /** The history entry's `event`; its line is in `THRESHOLD_TEXT`. */
  id: string;
  changes: Partial<BodyStateValues>;
}

/** What a process does at one step: values it moves steadily (not logged), and thresholds crossed. */
export interface ProcessResult {
  set?: Partial<BodyStateValues>;
  crossed?: readonly Crossing[];
}

/**
 * A process: returns what it changes at this step, or undefined for nothing. It must not change
 * its arguments; an object value (`air`) is replaced, never changed in place.
 */
export type Process = (
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
) => ProcessResult | undefined;

/** Every process, in the order they run at each step. */
export const PROCESSES: readonly Process[] = [];
