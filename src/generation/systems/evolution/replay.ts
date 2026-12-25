/**
 * Test support for S15-10 (planning/sprint-15.md): replaying a body's stage 6 entries over its
 * starting state gives its last state exactly, so every present-day value can be traced to a line
 * of the log.
 */

import type { HistoryEntry } from '../types';
import type { BodyStateValues } from './state';

/** `start` with the `changes` of each stage 6 entry applied in order. Leaves `start` unchanged. */
export function replay(
  start: Readonly<BodyStateValues>,
  entries: readonly HistoryEntry[],
): BodyStateValues {
  const values: BodyStateValues = { ...start, air: { ...start.air } };
  for (const entry of entries) {
    if (entry.stage === 'evolution' && entry.changes) Object.assign(values, entry.changes);
  }
  return values;
}
