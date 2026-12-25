/**
 * Helpers for the histories stage 5 writes (S13-6), shared by its steps: when a body is in place,
 * and adding entries in order.
 */

import type { BodyId } from '../../model/system/body';
import type { HistoryEntry, WorkingSystem } from './types';

/**
 * Years: when the body is in place, after the gas is gone and its last event before this stage.
 * This stage's own events don't count, so that one step's dates never move another's.
 */
export function settledTime(ws: WorkingSystem, body: { id: BodyId; formedTime: number }): number {
  const last = ws.history[body.id]?.filter((h) => h.stage !== 'bombardment').at(-1)?.time ?? 0;
  return Math.max(ws.disk?.lifetime ?? 0, body.formedTime, last);
}

/** `history` with this stage's `entries` added to a body's, this stage's kept oldest first. */
export function withEntries(
  history: WorkingSystem['history'],
  id: BodyId,
  entries: readonly HistoryEntry[],
): WorkingSystem['history'] {
  const all = [...(history[id] ?? []), ...entries];
  const before = all.filter((h) => h.stage !== 'bombardment');
  const during = all.filter((h) => h.stage === 'bombardment').sort((p, q) => p.time - q.time);
  return { ...history, [id]: [...before, ...during] };
}
