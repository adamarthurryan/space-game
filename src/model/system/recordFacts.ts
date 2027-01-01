/**
 * What can be worked out from a generated system's record (S16e-7 in planning/sprint-16e.md). Pure: a
 * new fact that follows from the record is a function here, not a field of the save.
 */

import type { BodyId } from './body';
import type { InteriorHeat, LifeUnderIce, SystemRecord } from './record';

/**
 * Solar masses the main star has shed since it left the main sequence (S16b-53 in
 * planning/sprint-16b.md); null for a star that hasn't.
 */
export function massLost({ summary }: SystemRecord): number | null {
  const { mass, late } = summary.star;
  return late ? mass - late.mass : null;
}

/** A body's interior heat today (S16b-68); null for a giant or a small body. */
export function interiorHeat({ summary }: SystemRecord, id: BodyId): InteriorHeat | null {
  return summary.heat[id] ?? null;
}

/** How far life under a body's ice has come (S16b-67, S16c-34). */
export function lifeUnderIce({ summary }: SystemRecord, id: BodyId): LifeUnderIce {
  return summary.hidden[id]?.lifeUnderIce ?? 'none';
}
