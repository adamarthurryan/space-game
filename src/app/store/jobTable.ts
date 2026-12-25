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
import type { JobDef, JobTable } from './jobProtocol';

const porkchop: JobDef<PorkchopSpec, PorkchopGrid, PorkchopGrid> = {
  chunks: porkchopChunks,
  chunk: porkchopChunk,
  merge: mergeRows,
};

export const JOBS = { porkchop } satisfies JobTable;
