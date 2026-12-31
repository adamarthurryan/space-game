import { afterEach, describe, expect, it, vi } from 'vitest';
import { testInputs } from '../../model/surface/testInputs';
import type { SurfaceInput } from '../../model/surface/input';
import { surfaceSpec, type SurfaceArgs, type SurfaceLevel } from './surfaceJob';
import { createSurfaceStore, LARGEST_KEPT, litAt, type SurfaceMap } from './surfaces';

/** Bodies that differ by their name, as every system's do. */
const input = (id: string): SurfaceInput => ({ ...testInputs().moon, id });

/** A store whose maps are made when the test says. */
function setUp() {
  const made: {
    args: SurfaceArgs;
    signal: AbortSignal;
    done(): Promise<void>;
    fail(e: Error): Promise<void>;
  }[] = [];
  // The store's own steps after a map.
  const settle = () => new Promise<void>((r) => setTimeout(r, 0));
  const store = createSurfaceStore(
    (args, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
        made.push({
          args,
          signal,
          done: () => (
            resolve({
              color: new Uint8ClampedArray(4),
              slopes: null,
              glow: null,
              clouds: args.clouds ? ({} as never) : null,
              wind: null,
            }),
            settle()
          ),
          fail: (e) => (reject(e), settle()),
        });
      }),
  );
  const got: string[] = [];
  /** Asks for a map; `got` notes what comes of it. */
  const ask = (id: string, level: SurfaceLevel, size: number | (() => number) = 10) =>
    store.request(input(id), level, {
      size: typeof size === 'function' ? size : () => size,
      onReady: (m) => got.push(`${id}:${m.level}`),
      onDropped: () => got.push(`${id} dropped`),
    });
  const names = () => made.map(({ args }) => `${args.input.id}:${args.level}`);
  return { store, made, got, ask, names, settle };
}

afterEach(() => vi.restoreAllMocks());

describe('the store of surface maps (S16d-23, S16d-25)', () => {
  it('keeps a world’s clouds apart from its ground, the largest too', async () => {
    const { store, made, settle } = setUp();
    const got: string[] = [];
    const ask = (id: string, clouds: boolean) =>
      store.request(input(id), 2, {
        clouds,
        lit: true,
        size: () => 10,
        onReady: () => got.push(`${id} ${clouds}`),
      });
    for (const id of ['a', 'b'])
      for (const clouds of [true, false]) {
        ask(id, clouds);
        await settle();
        await made.at(-1)!.done();
      }
    expect(made.map(({ args }) => [args.clouds ?? false, args.lit])).toEqual([
      [true, false],
      [false, true],
      [true, false],
      [false, true],
    ]);
    // All four are kept: two of ground and two of clouds.
    got.length = 0;
    for (const id of ['a', 'b']) for (const clouds of [true, false]) ask(id, clouds);
    expect(got).toHaveLength(4);
    expect(made).toHaveLength(4);
  });

  it('makes one map for each key and level, however many ask, and keeps it', async () => {
    const { store, made, got, ask, names, settle } = setUp();
    ask('a', 1);
    ask('a', 1);
    await settle();
    ask('a', 1);
    expect(names()).toEqual(['a:1']);
    await made[0]!.done();
    expect(got).toEqual(['a:1', 'a:1', 'a:1']);
    // Kept: at once, and with nothing made.
    let map: SurfaceMap | null = null;
    store.request(input('a'), 1, { size: () => 5, onReady: (m) => (map = m) });
    expect(map).toMatchObject({ level: 1, ...surfaceSpec(1) });
    ask('a', 0);
    await settle();
    expect(names()).toEqual(['a:1', 'a:0']);
  });

  it('makes the least level first, then the largest disc', async () => {
    const { made, ask, names, settle } = setUp();
    ask('big', 1, 300);
    ask('small', 0, 7);
    ask('huge', 2, 900);
    ask('middling', 0, 30);
    ask('large', 1, 200);
    // By the disc when a map is begun, not when it was asked for.
    let grown = 8;
    ask('grown', 0, () => grown);
    await settle();
    grown = 20;
    while (made.length < 6) await made.at(-1)!.done();
    expect(names()).toEqual(['middling:0', 'grown:0', 'small:0', 'big:1', 'large:1', 'huge:2']);
  });

  it('drops a request whose body left the view before its map was begun', async () => {
    const { made, got, ask, names, settle } = setUp();
    let gone = 40;
    ask('a', 1, 50);
    ask('gone', 1, () => gone);
    await settle();
    gone = 0;
    await made[0]!.done();
    expect(got).toEqual(['a:1', 'gone dropped']);
    expect(names()).toEqual(['a:1']);
    // Back in view, it is asked for and made.
    gone = 40;
    ask('gone', 1, () => gone);
    await settle();
    expect(names()).toEqual(['a:1', 'gone:1']);
  });

  it('a map being made gives way once its body is out of view and another is wanted', async () => {
    const { made, got, ask, names, settle } = setUp();
    let size = 600;
    ask('a', 2, () => size);
    await settle();
    ask('b', 2);
    await settle();
    expect(made[0]!.signal.aborted).toBe(false);
    size = 0;
    ask('c', 0);
    await settle();
    expect(made[0]!.signal.aborted).toBe(true);
    expect(got).toEqual(['a dropped']);
    expect(names()).toEqual(['a:2', 'c:0']);
  });

  it('a lesser map goes before one being made, which is not lost', async () => {
    const { store, made, got, ask, names, settle } = setUp();
    ask('a', 2, 900);
    await settle();
    // Not another as large, nor the next while one as small is being made.
    ask('b', 2, 950);
    ask('b', 1, 40);
    ask('c', 0, 10);
    ask('d', 0, 8);
    await settle();
    expect(names()).toEqual(['a:2', 'c:0']);
    await made[1]!.done();
    await made[2]!.done();
    expect(names()).toEqual(['a:2', 'c:0', 'd:0', 'b:1']);
    expect(made[0]!.signal.aborted).toBe(false);
    await made[3]!.done();
    expect(names()).toHaveLength(4);
    await made[0]!.done();
    expect(got).toEqual(['c:0', 'd:0', 'b:1', 'a:2']);
    expect(names().at(-1)).toBe('b:2');
    store.dropAll();
    expect(made[4]!.signal.aborted).toBe(true);
  });

  it('a map with slopes is another map, but for a world without ground and the least size', async () => {
    const { giant, moon } = { giant: testInputs().jupiter, moon: testInputs().moon };
    expect([0, 1, 2].map((l) => litAt(moon, l as SurfaceLevel, true))).toEqual([false, true, true]);
    expect(litAt(moon, 1, false)).toBe(false);
    expect(litAt(giant, 1, true)).toBe(false);
    const { store, made, settle } = setUp();
    const ask = (i: SurfaceInput, level: SurfaceLevel, lit: boolean) =>
      store.request(i, level, { lit, size: () => 9, onReady: () => {} });
    for (const lit of [false, true]) {
      ask(moon, 0, lit);
      ask(moon, 1, lit);
      ask(giant, 1, lit);
    }
    await settle();
    while (store.state().running) await made.at(-1)!.done();
    expect(made.map(({ args }) => args.lit)).toEqual([false, false, false, true]);
  });

  it('a request taken back is not made, or is stopped', async () => {
    const { made, got, ask, names, settle } = setUp();
    const first = ask('a', 1);
    const second = ask('b', 1);
    await settle();
    second();
    first();
    expect(made[0]!.signal.aborted).toBe(true);
    ask('c', 1);
    await settle();
    expect(names()).toEqual(['a:1', 'c:1']);
    expect(got).toEqual([]);
  });

  it('a new system forgets every map, and stops what is waiting or being made', async () => {
    const { store, made, got, ask, names, settle } = setUp();
    ask('a', 0);
    await settle();
    await made[0]!.done();
    ask('b', 1);
    ask('c', 1);
    await settle();
    store.dropAll();
    expect(made[1]!.signal.aborted).toBe(true);
    expect(store.state()).toEqual({ kept: [], waiting: [], running: null });
    await settle();
    expect(got).toEqual(['a:0']);
    ask('a', 0);
    await settle();
    expect(names()).toEqual(['a:0', 'b:1', 'a:0']);
  });

  it('keeps only the largest maps last asked for', async () => {
    const { store, made, ask, settle } = setUp();
    for (const id of ['a', 'b', 'c']) {
      ask(id, 2);
      await settle();
      await made.at(-1)!.done();
    }
    expect(store.state().kept).toHaveLength(LARGEST_KEPT);
    ask('b', 2);
    ask('c', 2);
    await settle();
    expect(made).toHaveLength(3);
  });

  it('a map that fails is reported once, not tried again, and holds nothing up', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { made, got, ask, names, settle } = setUp();
    ask('a', 0, 20);
    ask('b', 0, 10);
    await settle();
    await made[0]!.fail(new Error('boom'));
    ask('a', 0, 20);
    await made[1]!.done();
    expect(names()).toEqual(['a:0', 'b:0']);
    expect(got).toEqual(['b:0']);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
