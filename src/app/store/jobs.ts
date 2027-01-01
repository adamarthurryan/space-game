/**
 * The job runner (decision S8-19 in planning/archive/sprint-8.md): `runJob(name, args, opts)` sends a
 * named job to the worker (`jobWorker.ts`) and resolves with the merged result, reporting
 * progress per chunk. A runner has one worker, or a few (the maps', sprint 16e), each created when it is first needed.
 * A worker does one job at a time and the others queue, but one of a higher `priority` pauses the least urgent that is
 * running (S16d-25 in planning/sprint-16d.md), which then carries on in the same worker. A signal's abort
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
  /**
   * 0 unless said. A job goes before those of a lower one, and pauses one that is running. As a function it may change
   * while the job waits or runs: call the runner's `reconsider` when it has.
   */
  priority?: number | (() => number);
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

/** One worker, and the jobs begun in it: what a job has made so far stays there. */
interface Lane {
  port: JobPort | null;
  running: Pending | null;
  /** Put off for one more urgent, the last one last. */
  paused: Pending[];
}

/** A runner over a job table and as many ports as it may have workers, each made when it is first needed. */
export function createJobRunner<T extends JobTable>(
  table: T,
  makePort: () => JobPort,
  workers = 1,
) {
  let seq = 0;
  const lanes = Array.from({ length: workers }, (): Lane => ({
    port: null,
    running: null,
    paused: [],
  }));
  const queue: Pending[] = [];
  const priorityOf = ({ opts: { priority = 0 } }: Pending): number =>
    typeof priority === 'function' ? priority() : priority;
  /** The first of those with the highest priority. */
  const mostUrgent = (jobs: readonly Pending[]): Pending | undefined => {
    let best = jobs[0];
    for (const j of jobs) if (priorityOf(j) > priorityOf(best!)) best = j;
    return best;
  };
  const begunIn = ({ running, paused }: Lane): Pending[] => [
    ...(running ? [running] : []),
    ...[...paused].reverse(),
  ];

  /** Takes a job begun out, done or not. */
  const finish = (lane: Lane, job: Pending) => {
    if (lane.running === job) lane.running = null;
    else lane.paused.splice(lane.paused.indexOf(job), 1);
    startNext();
  };
  const onMessage = (lane: Lane, msg: FromWorker) => {
    // A paused job's last chunk may come after its pause was sent.
    const job = begunIn(lane).find((j) => j.id === msg.id);
    if (!job) return;
    if ('error' in msg) {
      job.reject(new Error(msg.error));
      finish(lane, job);
    } else if ('done' in msg) {
      job.resolve(table[job.name]!.merge(job.args, job.parts));
      finish(lane, job);
    } else {
      job.parts[msg.chunk] = msg.partial;
      job.opts.onProgress?.(msg.chunk + 1, msg.total);
    }
  };

  const pause = (lane: Lane) => {
    if (!lane.running) return;
    lane.port?.post({ pause: lane.running.id });
    lane.paused.push(lane.running);
    lane.running = null;
  };
  /** The worker for this job: the idlest, or the one with the least urgent work, if the job goes before that. */
  const laneFor = (job: Pending): Lane | null => {
    const load = (lane: Lane): number => {
      const top = lane.running ?? mostUrgent(lane.paused);
      return top ? priorityOf(top) : -Infinity;
    };
    let best = lanes[0]!;
    for (const lane of lanes) {
      const less = load(lane) - load(best);
      if (less < 0 || (load(lane) === load(best) && best.running && !lane.running)) best = lane;
    }
    return load(best) < priorityOf(job) ? best : null;
  };
  const startNext = () => {
    for (;;) {
      const job = mostUrgent(queue);
      const lane = job && laneFor(job);
      if (!lane) break;
      queue.splice(queue.indexOf(job), 1);
      pause(lane);
      if (!lane.port) {
        lane.port = makePort();
        lane.port.onMessage((msg) => onMessage(lane, msg));
      }
      lane.running = job;
      lane.port.post({ id: job.id, name: job.name, args: job.args });
    }
    for (const lane of lanes) {
      const next = mostUrgent([...lane.paused].reverse());
      if (!next || (lane.running && priorityOf(next) <= priorityOf(lane.running))) continue;
      pause(lane);
      lane.paused.splice(lane.paused.indexOf(next), 1);
      lane.running = next;
      lane.port?.post({ resume: next.id });
    }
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
        const lane = lanes.find((l) => begunIn(l).includes(job));
        if (i >= 0) queue.splice(i, 1);
        else if (lane) {
          lane.port?.post({ cancel: job.id });
          finish(lane, job);
        } else return;
        reject(abortError());
      });
      queue.push(job);
      startNext();
    });
  }

  /** The names of the running, paused and queued jobs. */
  const jobs = (): string[] => [...lanes.flatMap(begunIn), ...queue].map((j) => j.name);

  /** Cancels every running and queued job, each rejecting with an `AbortError` (S10-9). */
  const abortAll = (): void => {
    const all = [...lanes.flatMap(begunIn), ...queue.splice(0)];
    for (const lane of lanes) {
      for (const { id } of begunIn(lane)) lane.port?.post({ cancel: id });
      lane.running = null;
      lane.paused.length = 0;
    }
    for (const job of all) job.reject(abortError());
  };

  return { runJob, jobs, abortAll, reconsider: startNext };
}

const inWorkers = typeof Worker !== 'undefined';
const createRunner = (workers: number) =>
  createJobRunner(JOBS, () => (inWorkers ? workerPort() : inProcessPort(JOBS)), workers);

const runner = createRunner(1);
/**
 * How many workers make maps (sprint 16e): three at most, as measured in planning/notes/16e-sizes.md, and two of the
 * machine's cores left to the game and the browser. One where they would share its thread (tests).
 */
export const MAP_WORKERS = inWorkers
  ? Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 1) - 2))
  : 1;
/**
 * Generated worlds' maps have workers of their own (S16d-23 in planning/sprint-16d.md), so that a map never
 * waits behind a porkchop plot, nor the reverse. Only `surfaces.ts` and `surfaceCache.ts` use them.
 */
export const surfaceRunner = createRunner(MAP_WORKERS);

/** S8-19: runs a named job from the job table. */
export const runJob = runner.runJob;
/** The names of the running and queued jobs (the debug handle's `jobs()`), but for the maps' runner. */
export const runningJobs = runner.jobs;
/**
 * Cancels every job: a load or a new game replaced the world (S10-9 in planning/archive/sprint-10.md).
 * `dropSurfaces` does the same for the maps' runner.
 */
export const abortAllJobs = runner.abortAll;
