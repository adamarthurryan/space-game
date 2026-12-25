/**
 * Stage 6, `evolution` (S15-1 in planning/sprint-15.md): each planet and large moon stepped from
 * its formation to the star's present age, through processes and rule tables. Step 1 registers
 * the stage only: it returns its input unchanged and draws nothing.
 */

import type { WorkingSystem } from '../types';

/** Stage 6 (its stream is `stageRng(seed, 'evolution')`). For now a copy of its input: nothing
 *  happens yet, and nothing is drawn, so it takes no stream. */
export function evolutionStage(ws: WorkingSystem): WorkingSystem {
  return { ...ws };
}
