/**
 * The job protocol (decision S8-19 in planning/archive/sprint-8.md): a job is a named pure function split
 * into chunks, so it can report progress and be cancelled between them. `handleMessage` runs on
 * either side of the worker boundary: in `jobWorker.ts`, or in process where there is no
 * `Worker` (Vitest's node environment), so tests use the same code path.
 */

/** A job: how many chunks, one chunk, and the merge of the chunks' results. Pure. */
export interface JobDef<A, P, R> {
  chunks(args: A): number;
  chunk(args: A, i: number): P;
  merge(args: A, parts: P[]): R;
}

/**
 * A job whose chunks the browser finishes off the thread (packing, sprint 16e). A cancel or a pause still takes effect
 * between chunks, and another job's chunks may run while one waits.
 */
export interface AsyncJobDef<A, P, R> {
  chunks(args: A): number;
  chunk(args: A, i: number): Promise<P>;
  merge(args: A, parts: P[]): R;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a table of differently typed jobs
export type JobTable = Record<string, JobDef<any, any, any>>;

export type ToWorker =
  | { id: number; name: string; args: unknown }
  | { cancel: number }
  /** Stops a job before its next chunk, keeping what it has made, until it is resumed (S16d-25). */
  | { pause: number }
  | { resume: number };
export type FromWorker =
  | { id: number; chunk: number; total: number; partial: unknown }
  | { id: number; done: true }
  | { id: number; error: string };

export type Post = (m: FromWorker, transfer?: Transferable[]) => void;

/** The typed arrays' buffers in a chunk's result, to transfer rather than copy. */
export function transferables(x: unknown): Transferable[] {
  if (!x || typeof x !== 'object') return [];
  if (ArrayBuffer.isView(x)) return x.buffer instanceof ArrayBuffer ? [x.buffer] : [];
  // An object of arrays may hold another, as a world's map does its heat.
  if (Object.getPrototypeOf(x) !== Object.prototype) return [];
  return [...new Set(Object.values(x).flatMap(transferables))];
}

/** Yields to the event loop, so a cancel message can arrive between chunks. */
const nextTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * The message handler, with its own record of the jobs running: starts a job one chunk per tick,
 * posting each chunk's result, then done (or an error); a cancel stops it before its next chunk, and a
 * pause holds it there.
 */
export function createHandler(table: JobTable, post: Post): (msg: ToWorker) => void {
  const cancelled = new Set<number>();
  /** Paused jobs, and how to wake one that waits. */
  const paused = new Map<number, () => void>();
  const wake = (id: number) => {
    const go = paused.get(id);
    paused.delete(id);
    go?.();
  };
  return (msg) => {
    if ('cancel' in msg) {
      cancelled.add(msg.cancel);
      wake(msg.cancel);
      return;
    }
    if ('pause' in msg) {
      paused.set(msg.pause, () => {});
      return;
    }
    if ('resume' in msg) {
      wake(msg.resume);
      return;
    }
    const def = table[msg.name];
    if (!def) {
      post({ id: msg.id, error: `Unknown job: ${msg.name}` });
      return;
    }
    void (async () => {
      try {
        const total = def.chunks(msg.args);
        for (let i = 0; i < total; i++) {
          await nextTick();
          while (paused.has(msg.id)) await new Promise<void>((r) => paused.set(msg.id, r));
          if (cancelled.has(msg.id)) {
            cancelled.delete(msg.id);
            return;
          }
          const partial: unknown = await def.chunk(msg.args, i);
          post({ id: msg.id, chunk: i, total, partial }, transferables(partial));
        }
        post({ id: msg.id, done: true });
      } catch (e) {
        post({ id: msg.id, error: e instanceof Error ? e.message : String(e) });
      }
    })();
  };
}
