/**
 * Seeds and random streams (S13-2, S13-3).
 *
 * A seed is text: trimmed, 1 to 40 characters, no "/". 42 and "42" are the same seed. Each
 * stage draws from its own stream, `<seed>/system/<stage>` (the conversion and the names too),
 * and a body's draws within a stage from `<seed>/system/<stage>/<bodyId>`, with a stream for each
 * purpose below that in stage 5. Forks depend only on the path, so an extra draw in one stage or
 * body never changes another's.
 */

import { createRng, fork, forkTwice, type Rng } from '../../foundation/math/rng';
import type { BodyId } from '../../model/system/body';
import type { HistoryEntry } from '../../model/system/record';

export const SEED_MAX_LENGTH = 40;

/** Why a seed is refused, or null if it is valid. */
export function seedProblem(seed: string | number): string | null {
  if (typeof seed === 'number' && !Number.isFinite(seed)) return 'A seed must be a finite number';
  const s = String(seed).trim();
  if (s.length === 0) return 'A seed must not be empty';
  if (s.length > SEED_MAX_LENGTH) return `A seed must be at most ${SEED_MAX_LENGTH} characters`;
  if (s.includes('/')) return 'A seed must not contain "/"';
  return null;
}

/** The seed in its canonical form: trimmed text. Throws RangeError with the reason if invalid. */
export function normaliseSeed(seed: string | number): string {
  const problem = seedProblem(seed);
  if (problem !== null) throw new RangeError(`${problem}, got "${String(seed)}"`);
  return String(seed).trim();
}

export type StageName = HistoryEntry['stage'];
/** The stages' streams, plus the conversion's (orbits and spins) and the names'. */
export type StreamName = StageName | 'conversion' | 'names';

/** The root of a system's streams. Namespaced, so it differs from a scenario's of the same seed. */
export function systemRng(seed: string | number): Rng {
  return fork(createRng(normaliseSeed(seed)), 'system');
}

/** A stage's own stream (S13-3), or the conversion's or the names'. */
export function stageRng(seed: string | number, stage: StreamName): Rng {
  return fork(systemRng(seed), stage);
}

/** One body's stream within a stage (S13-3). */
export function bodyRng(stage: Rng, id: BodyId): Rng {
  return fork(stage, id);
}

/** One body's stream for one purpose within a stage, `<stage>/<bodyId>/<purpose>` (stage 5). */
export function purposeRng(stage: Rng, id: BodyId, purpose: string): Rng {
  return forkTwice(stage, id, purpose);
}
