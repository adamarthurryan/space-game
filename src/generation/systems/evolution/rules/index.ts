/**
 * Stage 6's rules (S15-11 in planning/sprint-15.md), and `ruleText`, the log line of an event for
 * the developer view. The tables are filled in step 5; until then there are none.
 */

import type { Rule } from '../rule';

/** Every rule, in the order they are tried at each step. */
export const RULES: readonly Rule[] = [];

/** The log lines of the processes' thresholds (S15-9), by id. Filled in step 4. */
export const THRESHOLD_TEXT: Readonly<Record<string, string>> = {};

/** The log line of a stage 6 event (a rule's or a threshold's id); the id itself if unknown. */
export function ruleText(event: string): string {
  return RULES.find((r) => r.id === event)?.log ?? THRESHOLD_TEXT[event] ?? event;
}
