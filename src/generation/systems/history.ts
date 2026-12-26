/**
 * Helpers for the histories stage 5 writes (S13-6), shared by its steps: when a body is in place,
 * and adding entries in order.
 */

import type { BodyId } from '../../model/system/body';
import type { HistoryEntry, WorkingSystem } from './types';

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
