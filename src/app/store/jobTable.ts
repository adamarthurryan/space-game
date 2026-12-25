/**
 * The job table (decision S8-19 in planning/archive/sprint-8.md): the named pure functions the job
 * worker can run, each split into chunks. Imported by both the runner and the worker.
 */

import {
  mergeRows,
  porkchopChunk,
  porkchopChunks,
  type PorkchopGrid,
  type PorkchopSpec,
} from '../../gameplay/planning/porkchop';
import {
  seedRangeProblem,
  seedsOf,
  systemRows,
  type SeedRange,
  type SystemRow,
} from '../../generation/systems/stats';
import type { JobDef, JobTable } from './jobProtocol';

const porkchop: JobDef<PorkchopSpec, PorkchopGrid, PorkchopGrid> = {
  chunks: porkchopChunks,
  chunk: porkchopChunk,
  merge: mergeRows,
};

/** Seeds per chunk of the system browser's job (S14-30 in planning/sprint-14.md). */
export const ROWS_PER_CHUNK = 20;

/** A row per seed of a range (S14-30). A bad range is refused before the first chunk. */
const systemRowsJob: JobDef<SeedRange, SystemRow[], SystemRow[]> = {
  chunks: (range) => {
    const problem = seedRangeProblem(range);
    if (problem !== null) throw new RangeError(problem);
    return Math.ceil(range.count / ROWS_PER_CHUNK);
  },
  chunk: ({ prefix, from, count }, i) => {
    const done = i * ROWS_PER_CHUNK;
    return systemRows(
      seedsOf({ prefix, from: from + done, count: Math.min(ROWS_PER_CHUNK, count - done) }),
    );
  },
  merge: (_, parts) => parts.flat(),
};

export const JOBS = { porkchop, systemRows: systemRowsJob } satisfies JobTable;
