/**
 * Stage 6's rules (S15-11 in planning/sprint-15.md), and `ruleText`, the log line of an event for
 * the developer view. The tables are filled in step 5; until then there are none.
 */

import type { Rule } from '../rule';

/** Every rule, in the order they are tried at each step. */
export const RULES: readonly Rule[] = [];

/**
 * The entry that logs, at the star's age, what the processes changed steadily without crossing a
 * threshold, so that a body's entries replay to its last state (S15-10).
 */
export const DRIFT_EVENT = 'present-day';

/** The log lines of the processes' thresholds (S15-9), by id (`evolution/processes.ts`). */
export const THRESHOLD_TEXT: Readonly<Record<string, string>> = {
  [DRIFT_EVENT]: 'Slow changes up to the present day',
  'volcanism-began': 'Volcanoes became active',
  'volcanism-ended': 'The volcanoes fell silent',
  'envelope-lost': 'The young star stripped away the hydrogen envelope',
  'runaway-greenhouse': 'The oceans boiled in a runaway greenhouse',
  'water-froze': 'The surface water froze',
  'water-thawed': 'The surface ice melted into seas',
  'water-condensed': 'Steam condensed into seas',
  'water-boiled': 'The surface water boiled',
  'water-lost': 'The last of the water escaped to space',
  'ocean-under-ice': 'An ocean formed under the ice',
  'ocean-under-ice-froze': 'The ocean under the ice froze solid',
};

/** The log line of a stage 6 event (a rule's or a threshold's id); the id itself if unknown. */
export function ruleText(event: string): string {
  return RULES.find((r) => r.id === event)?.log ?? THRESHOLD_TEXT[event] ?? event;
}
