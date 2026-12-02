import { describe, expect, it, vi } from 'vitest';
import { createHandler, type FromWorker, type JobDef } from './jobProtocol';
import { createJobRunner, inProcessPort } from './jobs';

/** Squares of 0 … n−1, 4 per chunk, into a Float64Array. */
const squares: JobDef<{ n: number }, Float64Array, number[]> = {
  chunks: ({ n }) => Math.ceil(n / 4),
  chunk: ({ n }, i) => {
    const out = new Float64Array(Math.min(4, n - 4 * i));
    for (let k = 0; k < out.length; k++) out[k] = (4 * i + k) ** 2;
    return out;
  },
  merge: (_, parts) => parts.flatMap((p) => [...p]),
};
const failing: JobDef<null, number, number> = {
  chunks: () => 3,
  chunk: (_, i) => {
    if (i === 1) throw new Error('boom');
    return i;
  },
  merge: (_, parts) => parts.length,
};
const TABLE = { squares, failing };
const runner = () => createJobRunner(TABLE, () => inProcessPort(TABLE));

describe('the job runner (S8-19)', () => {
  it('runs a job in chunks, reporting progress, and merges the result', async () => {
    const { runJob } = runner();
    const progress: [number, number][] = [];
    const r = await runJob('squares', { n: 10 }, { onProgress: (d, t) => progress.push([d, t]) });
    expect(r).toEqual([0, 1, 4, 9, 16, 25, 36, 49, 64, 81]);
    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('runs jobs one at a time, in order; an abort rejects and stops the chunks', async () => {
    const { runJob, jobs } = runner();
    const ctl = new AbortController();
    let chunksSeen = 0;
    const a = runJob('squares', { n: 400 }, { signal: ctl.signal, onProgress: () => chunksSeen++ });
    const b = runJob('squares', { n: 4 });
    expect(jobs()).toEqual(['squares', 'squares']);
    await new Promise((r) => setTimeout(r, 5));
    ctl.abort();
    await expect(a).rejects.toMatchObject({ name: 'AbortError' });
    expect(await b).toEqual([0, 1, 4, 9]);
    expect(chunksSeen).toBeLessThan(100);
    expect(jobs()).toEqual([]);
  });

  it('a job aborted while queued never starts; an already aborted signal rejects at once', async () => {
    const { runJob } = runner();
    const first = runJob('squares', { n: 8 });
    const ctl = new AbortController();
    const queued = runJob('squares', { n: 8 }, { signal: ctl.signal });
    ctl.abort();
    await expect(queued).rejects.toMatchObject({ name: 'AbortError' });
    expect(await first).toHaveLength(8);
    await expect(runJob('squares', { n: 8 }, { signal: AbortSignal.abort() })).rejects.toThrow();
  });

  it('an error in a chunk rejects with its message, and the next job still runs', async () => {
    const { runJob } = runner();
    await expect(runJob('failing', null)).rejects.toThrow('boom');
    expect(await runJob('squares', { n: 2 })).toEqual([0, 1]);
  });
});

describe('the worker message handler (S8-19)', () => {
  it('posts one message per chunk with its typed arrays to transfer, then done', async () => {
    const posted: { m: FromWorker; transfer: Transferable[] | undefined }[] = [];
    const handle = createHandler(TABLE, (m, transfer) => posted.push({ m, transfer }));
    handle({ id: 7, name: 'squares', args: { n: 6 } });
    // Wait for `done` rather than a fixed delay, which a loaded machine can outrun.
    await vi.waitFor(() => expect(posted.some((p) => 'done' in p.m)).toBe(true));
    expect(
      posted.map((p) => ('chunk' in p.m ? p.m.chunk : 'done' in p.m ? 'done' : 'error')),
    ).toEqual([0, 1, 'done']);
    expect(posted[0]!.transfer).toHaveLength(1);
    expect(posted[0]!.transfer![0]).toBeInstanceOf(ArrayBuffer);
  });

  it('stops before the next chunk on cancel; reports unknown jobs', async () => {
    const posted: FromWorker[] = [];
    const handle = createHandler(TABLE, (m) => posted.push(m));
    handle({ id: 1, name: 'squares', args: { n: 400 } });
    await new Promise((r) => setTimeout(r, 5));
    handle({ cancel: 1 });
    const seen = posted.length;
    await new Promise((r) => setTimeout(r, 20));
    expect(posted.length).toBeLessThanOrEqual(seen + 1);
    expect(posted.some((m) => 'done' in m)).toBe(false);
    handle({ id: 2, name: 'nope', args: null });
    expect(posted.at(-1)).toEqual({ id: 2, error: 'Unknown job: nope' });
  });
});
