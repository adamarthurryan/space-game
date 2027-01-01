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
import { J2000_JD } from '../../foundation/math/time';
import { generateSystem } from '../../generation/systems/generate';
import {
  seedRangeProblem,
  seedsOf,
  systemRows,
  type SeedRange,
  type SystemRow,
} from '../../generation/systems/stats';
import type { SystemRecord } from '../../model/system/record';
import type { JobDef, JobTable } from './jobProtocol';
import { surfaceJob, windJob } from './surfaceJob';
import { packedSurfaceJob, unpackJob } from './surfacePacking';
import { surveyJob } from './surveyJob';

const porkchop: JobDef<PorkchopSpec, PorkchopGrid, PorkchopGrid> = {
  chunks: porkchopChunks,
  chunk: porkchopChunk,
  merge: mergeRows,
};

/** Seeds per chunk of the system browser's job (S14-30 in planning/sprint-14.md). */
export const ROWS_PER_CHUNK = 20;

/** A range of seeds, or the seeds themselves (the shortlist). */
export type SeedSource = SeedRange | readonly string[];
const isList = (s: SeedSource): s is readonly string[] => Array.isArray(s);

export const seedCount = (s: SeedSource): number => (isList(s) ? s.length : s.count);

/** A row per seed (S14-30). A bad range is refused before the first chunk. */
const systemRowsJob: JobDef<SeedSource, SystemRow[], SystemRow[]> = {
  chunks: (source) => {
    const problem = isList(source) ? null : seedRangeProblem(source);
    if (problem !== null) throw new RangeError(problem);
    return Math.ceil(seedCount(source) / ROWS_PER_CHUNK);
  },
  chunk: (source, i) => {
    const done = i * ROWS_PER_CHUNK;
    if (isList(source)) return systemRows(source.slice(done, done + ROWS_PER_CHUNK));
    const { prefix, from, count } = source;
    return systemRows(
      seedsOf({ prefix, from: from + done, count: Math.min(ROWS_PER_CHUNK, count - done) }),
    );
  },
  merge: (_, parts) => parts.flat(),
};

/**
 * A generated system's record, made again from its seed (S16e-7): `systemRecord.ts` asks for it. The
 * epoch only places the bodies, which the record doesn't hold.
 */
const systemRecordJob: JobDef<string, SystemRecord, SystemRecord> = {
  chunks: () => 1,
  chunk: (seed) => generateSystem({ seed, epochJd: J2000_JD }).record,
  merge: (_, parts) => parts[0]!,
};

export const JOBS = {
  porkchop,
  systemRows: systemRowsJob,
  systemRecord: systemRecordJob,
  surface: surfaceJob,
  packedSurface: packedSurfaceJob,
  unpackSurface: unpackJob,
  wind: windJob,
  survey: surveyJob,
} satisfies JobTable;
