/**
 * The job worker's entry point (decision S8-19 in planning/archive/sprint-8.md): it answers the runner's
 * messages with `createHandler` over the job table. Loaded by `jobs.ts` as a module worker.
 */

import { createHandler, type FromWorker, type ToWorker } from './jobProtocol';
import { JOBS } from './jobTable';

/** The part of the worker's global scope used here (the DOM lib types `self` as a window). */
interface WorkerScope {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker, transfer?: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;
const handle = createHandler(JOBS, (m, transfer) => scope.postMessage(m, transfer ?? []));
scope.onmessage = (e) => handle(e.data);
