/**
 * The job table (decision S8-19 in planning/sprint-8.md): the named pure functions the job
 * worker can run, each split into chunks. Imported by both the runner and the worker.
 */

import type { JobTable } from './jobProtocol';

export const JOBS = {} satisfies JobTable;
