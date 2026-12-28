/**
 * The job runner (decision S8-19 in planning/archive/sprint-8.md): `runJob(name, args, opts)` sends a
 * named job to the worker (`jobWorker.ts`) and resolves with the merged result, reporting
 * progress per chunk. A runner has one worker, created lazily; its jobs run one at a time, queued. A signal's abort
 * cancels the job between chunks and rejects with an `AbortError`. Where `Worker` is undefined
 * (tests), the same handler runs in process.
 */

import { createHandler, type FromWorker, type JobTable, type ToWorker } from './jobProtocol';
import { JOBS } from './jobTable';

type Args<T extends JobTable, K extends keyof T> = Parameters<T[K]['chunks']>[0];
type Result<T extends JobTable, K extends keyof T> = ReturnType<T[K]['merge']>;

export interface JobOptions {
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

/** The two ends of the channel: post a message, and get the replies. */
export interface JobPort {
  post(msg: ToWorker): void;
  onMessage(handler: (msg: FromWorker) => void): void;
}

/** A port running the handler in process, for tests and for browsers without workers. */
export function inProcessPort(table: JobTable): JobPort {
  let listener: (msg: FromWorker) => void = () => {};
  const handle = createHandler(table, (m) => listener(m));
  return { post: (m) => handle(m), onMessage: (h) => (listener = h) };
}

/** A port to the module worker. */
function workerPort(): JobPort {
  const w = new Worker(new URL('./jobWorker.ts', import.meta.url), { type: 'module' });
  return {
    post: (m) => w.postMessage(m),
    onMessage: (h) => (w.onmessage = (e: MessageEvent<FromWorker>) => h(e.data)),
  };
}

interface Pending {
  id: number;
  name: string;
  args: unknown;
  opts: JobOptions;
  parts: unknown[];
  resolve(r: unknown): void;
  reject(e: unknown): void;
}

const abortError = () => new DOMException('The job was cancelled', 'AbortError');

/** A runner over a job table and a port (made lazily). */
export function createJobRunner<T extends JobTable>(table: T, makePort: () => JobPort) {
  let port: JobPort | null = null;
  let seq = 0;
  let running: Pending | null = null;
  const queue: Pending[] = [];

  const finish = () => {
    running = null;
    startNext();
  };
  const onMessage = (msg: FromWorker) => {
    const job = running;
    if (!job || msg.id !== job.id) return;
    if ('error' in msg) {
      job.reject(new Error(msg.error));
      finish();
    } else if ('done' in msg) {
      job.resolve(table[job.name]!.merge(job.args, job.parts));
      finish();
    } else {
      job.parts[msg.chunk] = msg.partial;
      job.opts.onProgress?.(msg.chunk + 1, msg.total);
    }
  };
  const startNext = () => {
    const job = queue.shift();
    if (!job) return;
    if (!port) {
      port = makePort();
      port.onMessage(onMessage);
    }
    running = job;
    port.post({ id: job.id, name: job.name, args: job.args });
  };

  function runJob<K extends keyof T & string>(
    name: K,
    args: Args<T, K>,
    opts: JobOptions = {},
  ): Promise<Result<T, K>> {
    return new Promise((resolve, reject) => {
      if (opts.signal?.aborted) return reject(abortError());
      const job: Pending = {
        id: ++seq,
        name,
        args,
        opts,
        parts: [],
        resolve: (r) => resolve(r as Result<T, K>),
        reject,
      };
      opts.signal?.addEventListener('abort', () => {
        const i = queue.indexOf(job);
        if (i >= 0) queue.splice(i, 1);
        else if (running === job) {
          port?.post({ cancel: job.id });
          finish();
        } else return;
        reject(abortError());
      });
      queue.push(job);
      if (!running) startNext();
    });
  }

  /** The names of the running and queued jobs. */
  const jobs = (): string[] => [...(running ? [running.name] : []), ...queue.map((j) => j.name)];

  /** Cancels every running and queued job, each rejecting with an `AbortError` (S10-9). */
  const abortAll = (): void => {
    const all = [...(running ? [running] : []), ...queue.splice(0)];
    if (running) port?.post({ cancel: running.id });
    running = null;
    for (const job of all) job.reject(abortError());
  };

  return { runJob, jobs, abortAll };
}

const createRunner = () =>
  createJobRunner(JOBS, () => (typeof Worker === 'undefined' ? inProcessPort(JOBS) : workerPort()));

const runner = createRunner();
/**
 * Generated worlds' maps have a worker of their own (S16d-23 in planning/sprint-16d.md), so that a map never
 * waits behind a porkchop plot, nor the reverse. Only `surfaces.ts` uses it.
 */
export const surfaceRunner = createRunner();

/** S8-19: runs a named job from the job table. */
export const runJob = runner.runJob;
/** The names of the running and queued jobs (the debug handle's `jobs()`), but for the maps' runner. */
export const runningJobs = runner.jobs;
/**
 * Cancels every job: a load or a new game replaced the world (S10-9 in planning/archive/sprint-10.md).
 * `dropSurfaces` does the same for the maps' runner.
 */
export const abortAllJobs = runner.abortAll;
