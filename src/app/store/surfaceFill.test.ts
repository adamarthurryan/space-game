import { afterEach, describe, expect, it, vi } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { generateSystem } from '../../generation/systems/generate';
import { createSurfaceFill, mapsOf, type FillWork, type SurfaceFill } from './surfaceFill';
import type { SurfaceArgs } from './surfaceJob';

const systemOf = (seed: string) => generateSystem({ seed, epochJd: J2000_JD }).system;
/** Five worlds with maps (planning/notes/16e-sizes.md), and another system. */
const system = systemOf('seed-7');
const other = systemOf('seed-25');
const maps = mapsOf(system);

const settle = () => new Promise<void>((r) => setTimeout(r, 0));

/** A fill whose maps are made when the test says. */
function setUp({
  has = [],
  workers = 1,
}: { has?: readonly string[] | null; workers?: number } = {}) {
  const asked: {
    args: SurfaceArgs;
    signal: AbortSignal;
    done(ok?: boolean): Promise<void>;
    fail(): Promise<void>;
  }[] = [];
  const shown: SurfaceFill[] = [];
  const work: FillWork = {
    kept: async () => has && new Set(has),
    make: (args, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
        asked.push({
          args,
          signal,
          done: (ok = true) => (resolve(ok), settle()),
          fail: () => (reject(new Error('a bug')), settle()),
        });
      }),
    workers,
  };
  const fill = createSurfaceFill(work, (s) => shown.push(s));
  return { fill, asked, shown, now: () => shown.at(-1)! };
}

afterEach(() => vi.restoreAllMocks());

describe('the background fill (S16e-3, S16e-4)', () => {
  it('goes by level, then the largest worlds first, ground then clouds', () => {
    const levels = maps.map((m) => m.args.level);
    expect(levels).toEqual([...levels].sort());
    const ofLevel = (level: number) => maps.filter((m) => m.args.level === level);
    for (const level of [0, 1, 2]) {
      const radii = ofLevel(level).map((m) => m.args.input.radius);
      expect(radii).toEqual([...radii].sort((a, b) => b - a));
      expect(ofLevel(level)).toHaveLength(maps.length / 3);
    }
    expect(new Set(maps.map((m) => m.args.input.id)).size).toBe(5);
    expect(new Set(maps.map((m) => m.name)).size).toBe(maps.length);
    // A world's clouds come straight after its ground.
    const cloudy = mapsOf(systemOf('seed-75')).map((m) => m.args);
    expect(cloudy.some((a) => a.clouds)).toBe(true);
    cloudy.forEach((a, k) => {
      if (a.clouds) expect(cloudy[k - 1]).toEqual({ input: a.input, level: a.level });
    });
  });

  it('makes as many at a time as there are workers, and says how far it is', async () => {
    const { fill, asked, shown, now } = setUp({ workers: 2 });
    const over = fill.start(system);
    await settle();
    expect(asked).toHaveLength(2);
    expect(now()).toEqual({
      worlds: { done: 0, total: 5 },
      maps: { done: 0, total: maps.length },
      share: 0,
      running: true,
    });
    for (let k = 0; k < asked.length; k++) {
      await asked[k]!.done();
      if (k + 1 < maps.length) expect(now().maps.done).toBe(k + 1);
    }
    await over;
    expect(asked.map((a) => a.args)).toEqual(maps.map((m) => m.args));
    const running = shown.filter((s) => s.running);
    // It only ever goes up, and the small maps count for little.
    for (let k = 1; k < running.length; k++) {
      expect(running[k]!.share).toBeGreaterThan(running[k - 1]!.share);
      expect(running[k]!.worlds.done).toBeGreaterThanOrEqual(running[k - 1]!.worlds.done);
    }
    const middle = running.find((s) => s.maps.done === (2 * maps.length) / 3)!;
    expect(middle.share).toBeCloseTo(0.2, 1);
    expect(middle.worlds.done).toBe(0);
    expect(running.at(-1)).toMatchObject({ worlds: { done: 5 }, share: 1 });
    expect(now().running).toBe(false);
  });

  it('skips what is on disk, and counts it as done', async () => {
    const [first] = maps;
    const has = maps
      .filter((m) => m.args.level < 2 || m.args.input.id === first!.args.input.id)
      .map((m) => m.name);
    const { fill, asked, now } = setUp({ has });
    void fill.start(system);
    await settle();
    expect(now()).toMatchObject({
      worlds: { done: 1, total: 5 },
      maps: { done: has.length, total: maps.length },
    });
    expect(asked[0]!.args).toEqual(maps.find((m) => !has.includes(m.name))!.args);
  });

  it('never says a thing when all is on disk, or nothing can be written', async () => {
    for (const has of [maps.map((m) => m.name), null]) {
      const { fill, asked, shown } = setUp({ has });
      await fill.start(system);
      expect(asked).toEqual([]);
      expect(shown.some((s) => s.running)).toBe(false);
    }
  });

  it('stops for good when nothing more can be written', async () => {
    const { fill, asked, now } = setUp({ workers: 2 });
    const over = fill.start(system);
    await settle();
    await asked[0]!.done(false);
    await over;
    expect(asked).toHaveLength(2);
    expect(asked[1]!.signal.aborted).toBe(true);
    expect(now().running).toBe(false);
  });

  it('a new game stops it, and starts one of its own', async () => {
    const { fill, asked, now } = setUp();
    void fill.start(system);
    await settle();
    await asked[0]!.done();
    void fill.start(other);
    expect(now().running).toBe(false);
    expect(asked[1]!.signal.aborted).toBe(true);
    await settle();
    expect(now()).toMatchObject({ worlds: { done: 0, total: 13 }, maps: { done: 0 } });
    expect(asked[2]!.args).toEqual(mapsOf(other)[0]!.args);
    fill.stop();
    expect(now().running).toBe(false);
    await settle();
    expect(asked).toHaveLength(3);
  });

  it('goes on after a map that fails, and says so', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fill, asked, now } = setUp();
    void fill.start(system);
    await settle();
    await asked[0]!.fail();
    expect(error).toHaveBeenCalledTimes(1);
    expect(asked).toHaveLength(2);
    expect(now().maps.done).toBe(1);
    fill.stop();
  });
});
