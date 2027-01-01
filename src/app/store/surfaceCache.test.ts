import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SurfaceInput } from '../../model/surface/input';
import { testInputs } from '../../model/surface/testInputs';
import type { SystemRecord } from '../../model/system/record';
import { createSurfaceCache, SYSTEMS_KEPT, type MapWork } from './surfaceCache';
import { memorySurfaceDb, type SurfaceDb } from './surfaceDb';
import type { SurfaceArgs, SurfacePixels } from './surfaceJob';
import { packMap, unpackMap } from './surfacePacking';

const NOW = { generator: 15, surface: 22 };
const inputs = testInputs();
const args = (id: string, more: Partial<SurfaceArgs> = {}): SurfaceArgs => ({
  input: { ...inputs.moon, id } satisfies SurfaceInput,
  level: 0,
  ...more,
});
/** A small map that tells worlds apart. */
const pixels = ({ input, clouds }: SurfaceArgs): SurfacePixels => ({
  color: new Uint8ClampedArray(128 * 4).map(
    (_, k) => k + input.id.charCodeAt(0) + (clouds ? 9 : 0),
  ),
  slopes: null,
  heat: null,
  clouds: null,
  wind: null,
});
const record = (seed: string, generator = NOW.generator) =>
  ({ seed, generator, summary: {}, history: {} }) as unknown as SystemRecord;

/** A tab of the game over a database: it notes what is made live. */
function tab(db: SurfaceDb | null, versions = NOW, patience = 1000) {
  const made: string[] = [];
  const note = (a: SurfaceArgs) => made.push(`${a.input.id}${a.level}${a.clouds ? 'c' : ''}`);
  const work: MapWork = {
    make: async (a) => (note(a), pixels(a)),
    makePacked: async (a) => (note(a), { pixels: pixels(a), packed: await packMap(pixels(a), 0) }),
    unpack: (map) => unpackMap(map),
  };
  const cache = createSurfaceCache(db, { work, versions, patience });
  const ask = (a: SurfaceArgs) => cache.surface(a, new AbortController().signal);
  return { ...cache, made, ask, work };
}
/** Until what was begun without waiting is done. */
const settle = () => new Promise((r) => setTimeout(r, 20));
const names = (db: SurfaceDb) =>
  db.run(['systems', 'records', 'maps'], 'readonly', async (t) => ({
    systems: (await t.all('systems')).map((s) => s.seed).sort(),
    records: (await t.all('records')).map((r) => r.seed).sort(),
    maps: (await t.all('maps')).length,
  }));
/** The database, but that some of its work goes otherwise. */
const faulty = (
  db: SurfaceDb,
  run: (...a: Parameters<SurfaceDb['run']>) => unknown,
): SurfaceDb => ({
  run: (stores, mode, work) =>
    (run(stores, mode, work as never) ?? db.run(stores, mode, work)) as never,
});
const full = () => new DOMException('no room', 'QuotaExceededError');

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => (warn = vi.spyOn(console, 'warn').mockImplementation(() => {})));
afterEach(() => vi.restoreAllMocks());

describe('the disk cache of maps (S16e-3, S16e-6)', () => {
  it('reads what was made before, in another session too, and makes the rest', async () => {
    const db = memorySurfaceDb();
    const first = tab(db);
    await first.openSystem('s');
    const a = await first.ask(args('a'));
    await first.ask(args('a', { clouds: true }));
    await first.ask(args('a', { level: 1 }));
    await settle();
    expect(first.made).toEqual(['a0', 'a0c', 'a1']);
    const next = tab(db);
    await next.openSystem('s');
    expect(await next.ask(args('a'))).toEqual(a);
    expect(await next.ask(args('a', { clouds: true }))).toEqual(
      pixels(args('a', { clouds: true })),
    );
    await next.ask(args('a', { level: 1 }));
    expect(next.made).toEqual([]);
    await next.ask(args('b'));
    expect(next.made).toEqual(['b0']);
    expect(next.state()).toMatchObject({ seed: 's', made: 1, read: 3, off: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the record, and gives it when the system is opened', async () => {
    const db = memorySurfaceDb();
    const first = tab(db);
    expect(await first.openSystem('s')).toBeNull();
    await first.keepRecord(record('s'));
    expect(await tab(db).openSystem('s')).toEqual(record('s'));
  });

  it('keeps the last 5 systems opened, and deletes the one opened longest ago with a sixth', async () => {
    expect(SYSTEMS_KEPT).toBe(5);
    const db = memorySurfaceDb();
    const t = tab(db);
    const visit = async (seed: string) => {
      await t.openSystem(seed);
      await t.keepRecord(record(seed));
      await t.ask(args(seed));
      await settle();
    };
    for (const seed of ['a', 'b', 'c', 'd', 'e']) await visit(seed);
    expect((await names(db)).systems).toEqual(['a', 'b', 'c', 'd', 'e']);
    // Opened again, the first is no longer the oldest.
    await visit('a');
    await visit('f');
    const left = ['a', 'c', 'd', 'e', 'f'];
    expect(await names(db)).toEqual({ systems: left, records: left, maps: 5 });
    await t.openSystem('b');
    t.made.length = 0;
    await t.ask(args('b'));
    expect(t.made).toEqual(['b0']);
  });

  it.each([
    ['generator', { ...NOW, generator: 16 }],
    ['maps', { ...NOW, surface: 23 }],
  ])('deletes everything that another version of the %s made', async (_, versions) => {
    const db = memorySurfaceDb();
    const old = tab(db);
    for (const seed of ['a', 'b']) {
      await old.openSystem(seed);
      await old.keepRecord(record(seed));
      await old.ask(args(seed));
      await settle();
    }
    // At the start already, with no generated world open.
    const next = tab(db, versions);
    await next.openSystem(null);
    expect(await names(db)).toEqual({ systems: [], records: [], maps: 0 });
    // The older game goes on in its tab: it finds its system gone, and writes nothing more.
    await old.ask(args('z'));
    await old.keepRecord(record('b'));
    await settle();
    expect(await names(db)).toEqual({ systems: [], records: [], maps: 0 });
    // And what it opens now isn't the newer one's.
    await next.openSystem('a');
    await next.keepRecord(record('a', versions.generator));
    await old.openSystem('a');
    expect(await next.openSystem('a')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('two tabs: one map is written once, and a system the other let go is not brought back', async () => {
    const db = memorySurfaceDb();
    const [one, two] = [tab(db), tab(db)];
    await one.openSystem('s');
    await two.openSystem('s');
    await Promise.all([one.ask(args('a')), two.ask(args('a'))]);
    await settle();
    expect(one.state().written + two.state().written).toBe(1);
    for (const seed of ['a', 'b', 'c', 'd', 'e']) await two.openSystem(seed);
    await one.ask(args('b'));
    await settle();
    expect(await names(db)).toMatchObject({ systems: ['a', 'b', 'c', 'd', 'e'], maps: 0 });
    expect(one.state().writes).toBe(false);
  });

  it('makes maps live and says so once with no database, or one that fails', async () => {
    const broken: SurfaceDb = { run: () => Promise.reject(new Error('refused')) };
    for (const db of [null, broken]) {
      warn.mockClear();
      const t = tab(db);
      // Nothing to say while no generated world is open.
      await t.openSystem(null);
      expect(warn).not.toHaveBeenCalled();
      expect(await t.openSystem('s')).toBeNull();
      await t.keepRecord(record('s'));
      expect(await t.ask(args('a'))).toEqual(pixels(args('a')));
      await t.openSystem('r');
      await t.ask(args('a'));
      await t.drop();
      expect(t.made).toEqual(['a0', 'a0']);
      expect(warn).toHaveBeenCalledTimes(1);
    }
  });

  it('waits only so long for a disk that never answers', async () => {
    const t = tab({ run: () => new Promise(() => {}) }, NOW, 30);
    const opened = t.openSystem('s');
    expect(await t.ask(args('a'))).toEqual(pixels(args('a')));
    expect(await opened).toBeNull();
    await t.ask(args('b'));
    expect(t.made).toEqual(['a0', 'b0']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('with no more room, still reads what is there', async () => {
    const db = memorySurfaceDb();
    let noRoom = false;
    const t = tab(
      faulty(db, (stores, mode) =>
        noRoom && mode === 'readwrite' && stores.includes('maps') ? Promise.reject(full()) : null,
      ),
    );
    await t.openSystem('s');
    await t.ask(args('a'));
    await settle();
    noRoom = true;
    for (const id of ['b', 'c']) await t.ask(args(id));
    await settle();
    await t.ask(args('a'));
    expect(t.made).toEqual(['a0', 'b0', 'c0']);
    expect(t.state()).toMatchObject({ read: 1, writes: false, off: null });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('deletes a map that is damaged or can’t be read, and makes it again', async () => {
    const db = memorySurfaceDb();
    const first = tab(db);
    await first.openSystem('s');
    await first.ask(args('a'));
    await settle();
    await db.run(['systems', 'maps'], 'readwrite', async (t) => {
      const [name] = Object.keys((await t.get('systems', 's'))!.maps);
      const map = (await t.get('maps', name!))!;
      map.color.bytes = map.color.bytes.slice(0, 20);
      await t.put('maps', name!, map);
    });
    const next = tab(db);
    await next.openSystem('s');
    expect(await next.ask(args('a'))).toEqual(pixels(args('a')));
    await settle();
    await next.ask(args('a'));
    expect(next.made).toEqual(['a0']);
    expect(next.state()).toMatchObject({ made: 1, read: 1, written: 1 });
    // One that the browser itself can't read.
    let fails = 1;
    const last = tab(
      faulty(db, (_, mode) =>
        mode === 'readonly' && fails-- > 0 ? Promise.reject(new Error('unreadable')) : null,
      ),
    );
    await last.openSystem('s');
    await last.ask(args('a'));
    await settle();
    await last.ask(args('a'));
    expect(last.state()).toMatchObject({ made: 1, read: 1, written: 1, off: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it('a map called off while it is read isn’t taken for a damaged one', async () => {
    const db = memorySurfaceDb();
    const t = tab(db);
    await t.openSystem('s');
    await t.ask(args('a'));
    await settle();
    const off = new AbortController();
    t.work.unpack = () => (off.abort(), Promise.reject(off.signal.reason));
    await expect(t.surface(args('a'), off.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.made).toEqual(['a0']);
    expect((await names(db)).maps).toBe(1);
  });

  it('a browser that can’t pack still has its maps', async () => {
    const t = tab(memorySurfaceDb());
    t.work.makePacked = async (a) => ({ pixels: pixels(a), packed: null, problem: 'no codec' });
    await t.openSystem('s');
    expect(await t.ask(args('a'))).toEqual(pixels(args('a')));
    await t.ask(args('b'));
    // The second without trying to pack.
    expect(t.made).toEqual(['b0']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gives its room back, and writes no more for the system that is open', async () => {
    const db = memorySurfaceDb();
    const t = tab(db);
    await t.openSystem('s');
    await t.ask(args('a'));
    await settle();
    await t.drop();
    await t.ask(args('b'));
    await settle();
    expect(await names(db)).toEqual({ systems: [], records: [], maps: 0 });
    await t.openSystem('s');
    await t.ask(args('b'));
    await settle();
    expect((await names(db)).maps).toBe(1);
  });

  it('keeps nothing of a world that isn’t a generated one of now', async () => {
    const db = memorySurfaceDb();
    const t = tab(db);
    await t.openSystem(null);
    await t.ask(args('a'));
    await settle();
    expect(await names(db)).toEqual({ systems: [], records: [], maps: 0 });
  });
});
