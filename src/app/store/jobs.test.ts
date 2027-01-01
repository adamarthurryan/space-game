import { describe, expect, it, vi } from 'vitest';
import { createHandler, type FromWorker, type JobDef, type JobTable } from './jobProtocol';
import { surfaceFeatures } from '../../model/surface/features';
import { cloudMap, weatherOver } from '../../model/surface/clouds';
import { EARTH_WEATHER, weatherOf, windMap } from '../../model/surface/weather';
import { heatMap } from '../../model/surface/heat';
import { slopeMap } from '../../model/surface/slopes';
import { surfaceLayers } from '../../model/surface/layers';
import { makeupOf } from '../../model/surface/makeup';
import { paint } from '../../model/surface/paint';
import { testInputs } from '../../model/surface/testInputs';
import { createJobRunner, inProcessPort, runJob, runningJobs, surfaceRunner } from './jobs';
import { JOBS } from './jobTable';
import { litAt, surfaceJob, surfaceSpec } from './surfaceJob';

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

describe('the surface job (S16d-23)', () => {
  const { moon, callisto, molten } = testInputs();

  it('gives ground its heat: every world’s larger maps, and the least of one that glows', async () => {
    const heatOf = async (input: typeof moon, level: 0 | 1) => {
      const { heat } = (await surfaceRunner.runJob('surface', { input, level }))!;
      const spec = surfaceSpec(level);
      const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height);
      return { heat, own: heatMap(layers, input) };
    };
    const hot = await heatOf(molten, 0);
    expect(hot.heat).toEqual(hot.own);
    expect((await heatOf(callisto, 0)).heat).toBeNull();
    const cold = await heatOf(callisto, 1);
    expect(cold.heat).toEqual(cold.own);
  });

  it('gives slopes to the larger maps of worlds with ground (S16d-22)', () => {
    const { jupiter } = testInputs();
    expect(([0, 1, 2] as const).map((l) => litAt(moon, l))).toEqual([false, true, true]);
    expect(litAt(jupiter, 1)).toBe(false);
  });

  it('makes a world’s clouds instead of its ground, and the wind over its seas with the ground', async () => {
    const { earth } = testInputs();
    const sky = { input: earth, level: 0, lit: false, clouds: true } as const;
    const { clouds, color, wind } = (await surfaceRunner.runJob('surface', sky))!;
    expect(clouds).toEqual(cloudMap(earth, surfaceSpec(0)));
    expect([color.length, wind]).toEqual([0, null]);
    // Many steps, so that a cancel gets in.
    expect(surfaceJob.chunks({ ...sky, level: 2 })).toBeGreaterThan(8);
    // A world without: nothing, and no error.
    const none = await surfaceRunner.runJob('surface', { ...sky, input: moon });
    expect(none!.clouds).toBeNull();
    const chunks = (input: typeof moon, level: 0 | 1) => surfaceJob.chunks({ input, level });
    expect(chunks(earth, 1)).toBe(chunks(moon, 1) + 1);
    const args = { input: earth, level: 1 } as const;
    const last = surfaceJob.chunk(args, chunks(earth, 1) - 1);
    expect(last!.wind).toEqual(windMap(weatherOver(earth)));
    expect(await surfaceRunner.runJob('wind', EARTH_WEATHER)).toEqual(
      windMap(weatherOf(EARTH_WEATHER, null)),
    );
  });

  it('makes the map that its layers and paint give in one go', async () => {
    const progress: number[] = [];
    const run = (input: typeof moon, level: 0 | 1) =>
      surfaceRunner.runJob('surface', { input, level }, { onProgress: (d) => progress.push(d) });
    for (const input of [moon, callisto]) {
      for (const level of [0, 1] as const) {
        const spec = surfaceSpec(level);
        const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height);
        const lit = level > 0;
        expect(await run(input, level)).toEqual({
          color: paint(layers, makeupOf(input), 'visible', { lit }),
          slopes: lit ? slopeMap(layers, input) : null,
          heat: lit ? heatMap(layers, input) : null,
          clouds: null,
          wind: null,
        });
      }
    }
    // The least size is one chunk; the next has many.
    expect(surfaceJob.chunks({ input: moon, level: 0 })).toBe(1);
    const chunks = surfaceJob.chunks({ input: moon, level: 1 });
    expect(chunks).toBeGreaterThan(8);
    expect(progress.length).toBe(2 + 2 * chunks);
  });

  it('sends on only the finished pixels, and any chunk stands by itself', () => {
    const args = { input: moon, level: 1 as const };
    const chunks = surfaceJob.chunks(args);
    const parts = Array.from({ length: chunks }, (_, i) => surfaceJob.chunk(args, i));
    expect(parts.slice(0, -1).every((p) => p === null)).toBe(true);
    const whole = surfaceJob.merge(args, parts);
    // Asked for the last alone, it makes the rest first.
    expect(surfaceJob.chunk({ ...args }, chunks - 1)).toEqual(whole);
  });

  it('is cancelled between its chunks', async () => {
    const ctl = new AbortController();
    let done = 0;
    const map = surfaceRunner.runJob(
      'surface',
      { input: moon, level: 2 },
      {
        signal: ctl.signal,
        onProgress: () => {
          if (++done === 2) ctl.abort();
        },
      },
    );
    await expect(map).rejects.toMatchObject({ name: 'AbortError' });
    await new Promise((r) => setTimeout(r, 20));
    expect(done).toBe(2);
    expect(surfaceRunner.jobs()).toEqual([]);
  });

  it('has a runner of its own: neither waits for the other', async () => {
    const order: string[] = [];
    const map = surfaceRunner
      .runJob('surface', { input: moon, level: 1 })
      .then(() => order.push('map'));
    const rows = runJob('systemRows', ['seed-1']).then(() => order.push('rows'));
    expect(surfaceRunner.jobs()).toEqual(['surface']);
    expect(runningJobs()).toEqual(['systemRows']);
    await Promise.all([map, rows]);
    // Asked for second, and done first: it didn't queue behind the map's chunks.
    expect(order).toEqual(['rows', 'map']);
  });

  it('a more urgent job goes before one begun, which carries on after it and loses nothing', async () => {
    const args = { input: moon, level: 1 as const };
    const begun: number[] = [];
    const order: string[] = [];
    let first: Promise<unknown> | null = null;
    let at = 0;
    const large = surfaceRunner.runJob('surface', args, {
      priority: -1,
      onProgress: (d) => {
        begun.push(d);
        // Partway: the least map, twice. The large one is at most one chunk further when they are done.
        if (d !== 3) return;
        at = d;
        first = Promise.all(
          [callisto, moon].map((input) =>
            surfaceRunner
              .runJob('surface', { input, level: 0 }, { priority: 0 })
              .then(() => order.push(`small after ${begun.length}`)),
          ),
        );
      },
    });
    const whole = await large.finally(() => order.push('large'));
    await first;
    expect(order[2]).toBe('large');
    for (const said of order.slice(0, 2)) expect(Number(said.split(' ')[2])).toBeLessThan(at + 2);
    const chunks = surfaceJob.chunks(args);
    expect(begun).toEqual(Array.from({ length: chunks }, (_, k) => k + 1));
    const parts = Array.from({ length: chunks }, (_, i) => surfaceJob.chunk({ ...args }, i));
    expect(whole).toEqual(parts.at(-1));
    expect(surfaceRunner.jobs()).toEqual([]);
  });

  it('a paused job can be cancelled, and so can all of them', async () => {
    const runner = createJobRunner(JOBS, () => inProcessPort(JOBS));
    const args = { input: moon, level: 1 as const };
    const start = (signal?: AbortSignal) => {
      const large = runner.runJob('surface', args, { priority: -1, ...(signal && { signal }) });
      const small = runner.runJob('surface', { ...args, level: 0 });
      expect(runner.jobs()).toHaveLength(2);
      return { large, small };
    };
    const ctl = new AbortController();
    const one = start(ctl.signal);
    ctl.abort();
    await expect(one.large).rejects.toMatchObject({ name: 'AbortError' });
    expect((await one.small).color).toHaveLength(4 * 128 * 64);
    expect(runner.jobs()).toEqual([]);
    const both = start();
    runner.abortAll();
    await expect(both.large).rejects.toMatchObject({ name: 'AbortError' });
    await expect(both.small).rejects.toMatchObject({ name: 'AbortError' });
    expect(runner.jobs()).toEqual([]);
  });
});

describe('a runner with more workers (S16e-3)', () => {
  /** A runner whose workers do a chunk when the test says: what each was told is noted. */
  function pool(workers: number) {
    const told: string[] = [];
    const ports: { answer(msg: FromWorker): void }[] = [];
    const table = { job: { chunks: () => 1, chunk: () => 0, merge: () => 'done' } } as JobTable;
    const runner = createJobRunner(
      table,
      () => {
        const at = ports.length;
        let listener: (msg: FromWorker) => void = () => {};
        ports.push({ answer: (msg) => listener(msg) });
        const names = new Map<number, string>();
        return {
          onMessage: (h) => (listener = h),
          post: (m) => {
            if ('name' in m) names.set(m.id, `${String(m.args)}#${m.id}`);
            const [verb, id] =
              'name' in m ? ['start', m.id] : (Object.entries(m)[0] as [string, number]);
            told.push(`${at} ${verb} ${names.get(id)!.split('#')[0]}`);
          },
        };
      },
      workers,
    );
    let id = 0;
    /** Asks for a job by name; gives what ends it. */
    const ask = (name: string, priority: number | (() => number) = 0) => {
      const mine = ++id;
      const over = runner.runJob('job', name, { priority });
      return () => {
        for (const p of ports) p.answer({ id: mine, done: true });
        return over;
      };
    };
    const news = () => told.splice(0);
    return { runner, ask, news, ports };
  }

  it('starts a worker only when those before it are busy', async () => {
    const { ask, news, ports } = pool(3);
    const a = ask('a');
    await a();
    const b = ask('b');
    expect(ports).toHaveLength(1);
    ask('c');
    expect(news()).toEqual(['0 start a', '0 start b', '1 start c']);
    await b();
    ask('d');
    expect(news()).toEqual(['0 start d']);
  });

  it('a more urgent job pauses one of the least urgent, which carries on where it was', async () => {
    const { ask, news } = pool(2);
    ask('a', -10);
    ask('b', -2);
    ask('waits', -10);
    news();
    const urgent = ask('urgent', -1);
    expect(news()).toEqual(['0 pause a', '0 start urgent']);
    // Every worker has a more urgent one: this waits, and goes before the one paused.
    const next = ask('next', -2);
    expect(news()).toEqual([]);
    await urgent();
    expect(news()).toEqual(['0 start next']);
    await next();
    expect(news()).toEqual(['0 resume a']);
  });

  it('a job whose priority changes goes ahead, waiting or paused, and back again', async () => {
    const { runner, ask, news } = pool(1);
    let priority = -10;
    ask('fill', () => priority);
    const view = ask('view', -2);
    news();
    priority = -1;
    runner.reconsider();
    expect(news()).toEqual(['0 pause view', '0 resume fill']);
    priority = -10;
    runner.reconsider();
    expect(news()).toEqual(['0 pause fill', '0 resume view']);
    await view();
    expect(news()).toEqual(['0 resume fill']);
  });

  it('cancels what runs, is paused and waits, in every worker', async () => {
    const { runner, news } = pool(2);
    const all = ['a', 'b', 'c', 'd'].map((n, k) => runner.runJob('job', n, { priority: k - 9 }));
    expect(runner.jobs()).toHaveLength(4);
    news();
    runner.abortAll();
    expect(news().sort()).toEqual(['0 cancel a', '0 cancel c', '1 cancel b', '1 cancel d']);
    for (const job of all) await expect(job).rejects.toMatchObject({ name: 'AbortError' });
    expect(runner.jobs()).toEqual([]);
  });
});
