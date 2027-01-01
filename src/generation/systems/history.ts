/**
 * Helpers for the histories stage 5 writes (S13-6), shared by its steps: when a body is in place,
 * and adding entries in order.
 */

import type { BodyId } from '../../model/system/body';
import type { HistoryEntry } from '../../model/system/record';
import type { WorkingSystem } from './types';

/**
 * Stage 4's slow drifts (S16b-61): they reshape an orbit over up to the star's whole age, dated
 * when they had done most of their work, while the body has long been in place.
 */
const SLOW_DRIFTS: ReadonlySet<string> = new Set(['rounded', 'kozai']);

/**
 * Years: when the body is in place, after the gas is gone and the last event that put it there
 * (not a slow drift). Stage 5's own events don't count, so that one step's dates never move
 * another's.
 */
export function settledTime(ws: WorkingSystem, body: { id: BodyId; formedTime: number }): number {
  let settled = Math.max(ws.disk?.lifetime ?? 0, body.formedTime);
  for (const h of ws.history[body.id] ?? []) {
    if (h.stage === 'bombardment' || SLOW_DRIFTS.has(h.event)) continue;
    settled = Math.max(settled, h.time);
  }
  return settled;
}

/**
 * Adds this stage's `entries` to a body's in place, this stage's kept oldest first: for a step that
 * holds its own copy of the history, so that it copies it once, not for every body.
 */
export function addEntries(
  history: WorkingSystem['history'],
  id: BodyId,
  entries: readonly HistoryEntry[],
): void {
  const all = [...(history[id] ?? []), ...entries];
  const before = all.filter((h) => h.stage !== 'bombardment');
  const during = all.filter((h) => h.stage === 'bombardment').sort((p, q) => p.time - q.time);
  history[id] = [...before, ...during];
}
