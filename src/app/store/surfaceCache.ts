/**
 * The disk cache of generated systems' maps and records (S16e-3, S16e-6 in planning/sprint-16e.md). `surfaces.ts` asks it
 * for the maps that it hasn't in memory, and `systemRecord.ts` for the record.
 *
 * **What is kept:** the last `SYSTEMS_KEPT` systems opened, each with all its maps (64 MB on average, 135 in the largest
 * measured: planning/notes/16e-sizes.md). What another `GENERATOR_VERSION` or `SURFACE_VERSION` made is deleted when the
 * game starts. A system is in the cache from when it is opened, and a map of one that has gone from it meanwhile
 * (another tab opened more, or a save needed the room) isn't written.
 *
 * **Who asks:** the view, for a map to draw (`surface`), and the background fill (`surfaceFill.ts`), for one to be on
 * disk (`fill`). The view goes first, and a map that one of them is making is never made again for the other.
 *
 * **It is never needed.** Whatever goes wrong, maps are made live, and the console says so once. An entry that can't be
 * read is deleted and made again. Nothing waits for the disk for more than `PATIENCE_MS`.
 */

import { GENERATOR_VERSION } from '../../generation/systems/types';
import { surfaceKey } from '../../model/surface/input';
import { SURFACE_VERSION } from '../../model/surface/version';
import type { SystemRecord } from '../../model/system/record';
import { isFull } from './idb';
import { surfaceRunner } from './jobs';
import { indexedSurfaceDb, type Access, type SurfaceDb, type SystemEntry } from './surfaceDb';
import type { SurfaceArgs, SurfaceLevel, SurfacePixels } from './surfaceJob';
import { packedBytes, type PackedMap, type PackedSurface } from './surfacePacking';

/** How many systems are kept: the user's choice, by what they weigh (S16e-6, 1 January 2027; 10 until then). */
export const SYSTEMS_KEPT = 5;

/** ms. After this long without an answer from the disk, the game goes on without it. */
export const PATIENCE_MS = 10_000;

/** A map's name, in memory and on disk. */
export const mapName = (key: string, level: SurfaceLevel, clouds: boolean): string =>
  `${key}:${level}${clouds ? ':clouds' : ''}`;

/** A map's priority in the workers: the view's by its level, the least first, and all the fill's after them. */
const VIEW_PRIORITY = (level: SurfaceLevel): number => -level;
const FILL_PRIORITY = -10;

/** The work that is done in the maps' workers (stand-ins, in tests). */
export interface MapWork {
  make(args: SurfaceArgs, signal: AbortSignal): Promise<SurfacePixels>;
  /** `priority`: as a job's, and it may change (`hurry`). */
  makePacked(
    args: SurfaceArgs,
    signal: AbortSignal,
    priority: () => number,
  ): Promise<PackedSurface>;
  /** A map's priority has changed. */
  hurry(): void;
  unpack(map: PackedMap, level: SurfaceLevel, signal: AbortSignal): Promise<SurfacePixels>;
}

const WORKER: MapWork = {
  make: (args, signal) =>
    surfaceRunner.runJob('surface', args, { signal, priority: VIEW_PRIORITY(args.level) }),
  makePacked: (args, signal, priority) =>
    surfaceRunner.runJob('packedSurface', args, { signal, priority }),
  hurry: () => surfaceRunner.reconsider(),
  unpack: (map, level, signal) =>
    surfaceRunner.runJob('unpackSurface', map, { signal, priority: VIEW_PRIORITY(level) }),
};

interface Options {
  work?: MapWork;
  versions?: Pick<SystemEntry, 'generator' | 'surface'>;
  patience?: number;
}

const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

class Impatience extends Error {}

/** The answer, or a rejection as soon as the signal says to stop waiting. */
const unless = <T>(signal: AbortSignal, answer: Promise<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const stop = () => reject(new DOMException('No longer wanted', 'AbortError'));
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { once: true });
    answer.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });

/** A map being made to be kept. */
interface Underway {
  /** When it is made. */
  made: Promise<PackedSurface>;
  /** When it is written too, or can't be. Never rejects. */
  over: Promise<void>;
  /** In the workers: as the view's own, once the view wants it. */
  urgency: { priority: number };
}

/** The answer, or a rejection if it takes too long. */
function within<T>(ms: number, answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Impatience('the disk does not answer')), ms);
  });
  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

/** The cache over a database: null where the browser has none. */
export function createSurfaceCache(
  db: SurfaceDb | null,
  {
    work = WORKER,
    versions = { generator: GENERATOR_VERSION, surface: SURFACE_VERSION },
    patience = PATIENCE_MS,
  }: Options = {},
) {
  /** The system open now: null for a world that isn't kept. A new object each time, so that what was begun for the last one is told apart. */
  let open: {
    seed: string;
    /** Whether maps are still written for it. */
    writes: boolean;
    /** When its entry has been written. */
    entered: Promise<unknown>;
  } | null = null;
  /** The maps being made to be kept, by name. */
  const underway = new Map<string, Underway>();
  /** Why the cache isn't used any more, until the page is reloaded. */
  let off: string | null = db ? null : 'this browser has no IndexedDB';
  let said = false;
  const count = { made: 0, read: 0, written: 0 };

  const say = (why: string): void => {
    if (said) return;
    said = true;
    console.warn(`Maps of generated worlds can't be kept on disk, and are made each time: ${why}`);
  };
  const turnOff = (e: unknown): void => {
    off ??= message(e);
    // A player without a generated world has nothing to be told.
    if (open) say(off);
  };

  const run: SurfaceDb['run'] = (stores, mode, job) => within(patience, db!.run(stores, mode, job));

  const ofNow = (s: SystemEntry): boolean =>
    s.generator === versions.generator && s.surface === versions.surface;

  const forget = async (t: Access, { seed, maps }: SystemEntry): Promise<void> => {
    await Promise.all(Object.keys(maps).map((name) => t.delete('maps', name)));
    await t.delete('records', seed);
    await t.delete('systems', seed);
  };

  /** Deletes what other versions made, and all but the last few opened, this one (if any) among them. */
  const tidy = (seed: string | null): Promise<void> =>
    run(['systems', 'records', 'maps'], 'readwrite', async (t) => {
      const all = await t.all('systems');
      const others = all
        .filter((s) => ofNow(s) && s.seed !== seed)
        .sort((a, b) => b.opened - a.opened);
      const room = seed === null ? SYSTEMS_KEPT : SYSTEMS_KEPT - 1;
      for (const s of [...all.filter((s) => !ofNow(s)), ...others.slice(room)]) await forget(t, s);
    });

  /** Notes that a system is opened now, and gives its record. */
  const enter = (seed: string): Promise<SystemRecord | undefined> =>
    run(['systems', 'records'], 'readwrite', async (t) => {
      const all = await t.all('systems');
      const mine = all.find((s) => s.seed === seed && ofNow(s));
      // Later than any, though the clock has been put back.
      const opened = Math.max(Date.now(), ...all.map((s) => s.opened + 1));
      await t.put('systems', seed, { seed, ...versions, maps: mine?.maps ?? {}, opened });
      return t.get('records', seed);
    });

  /**
   * A system is opened: gives its record, if that is kept. Null for a world that isn't kept. Never rejects.
   */
  function openSystem(seed: string | null): Promise<SystemRecord | null> {
    if (seed === null) open = null;
    else open = { seed, writes: true, entered: Promise.resolve() };
    const entered = entry(seed);
    if (open) open.entered = entered;
    return entered;
  }
  async function entry(seed: string | null): Promise<SystemRecord | null> {
    if (off !== null) {
      if (open) say(off);
      return null;
    }
    try {
      // Apart, as what is deleted stays so where there is no room to write.
      await tidy(seed);
      if (seed === null) return null;
      const record = await enter(seed);
      return record?.seed === seed && record.generator === versions.generator ? record : null;
    } catch (e) {
      failed(e);
      return null;
    }
  }

  /** A write failed: with no more room, what is there can still be read. */
  const failed = (e: unknown): void => {
    if (!isFull(e)) return turnOff(e);
    if (open) open.writes = false;
    say('the browser gives the game no more room');
  };

  /** Changes the entry of a system that is still kept; whether it is. */
  const change = (
    seed: string,
    store: 'records' | 'maps',
    job: (t: Access, entry: SystemEntry) => Promise<void>,
  ): Promise<boolean> =>
    run(['systems', store], 'readwrite', async (t) => {
      const entry = await t.get('systems', seed);
      if (!entry || !ofNow(entry)) return false;
      await job(t, entry);
      return true;
    });

  /** Keeps the open system's record. */
  async function keepRecord(record: SystemRecord): Promise<void> {
    if (off !== null || !open?.writes) return;
    try {
      await change(record.seed, 'records', (t) => t.put('records', record.seed, record));
    } catch (e) {
      failed(e);
    }
  }

  const write = async (mine: NonNullable<typeof open>, name: string, map: PackedMap) => {
    if (off !== null || !mine.writes) return;
    try {
      mine.writes = await change(mine.seed, 'maps', async (t, entry) => {
        // Another tab was faster: the same name is the same map.
        if (name in entry.maps) return;
        await t.put('maps', name, map);
        entry.maps[name] = packedBytes(map);
        await t.put('systems', mine.seed, entry);
        count.written++;
      });
    } catch (e) {
      failed(e);
    }
  };

  /** Takes out a map that can't be read. */
  const remove = async (seed: string, name: string): Promise<void> => {
    try {
      await change(seed, 'maps', async (t, entry) => {
        delete entry.maps[name];
        await t.delete('maps', name);
        await t.put('systems', seed, entry);
      });
    } catch (e) {
      failed(e);
    }
  };

  /** Makes a map and writes it. `made` rejects as making it does. */
  const makeAndKeep = (
    mine: NonNullable<typeof open>,
    name: string,
    args: SurfaceArgs,
    signal: AbortSignal,
    priority: number,
  ): Underway => {
    const urgency = { priority };
    const made = work
      .makePacked(args, signal, () => urgency.priority)
      .then((result) => (count.made++, result));
    const over = made
      .then(({ packed, problem }) => (packed ? write(mine, name, packed) : turnOff(problem)))
      .catch(() => {})
      .finally(() => {
        if (underway.get(name) === now) underway.delete(name);
      });
    const now: Underway = { made, over, urgency };
    underway.set(name, now);
    return now;
  };

  /** A world's map for the view: from the disk, or else made, and then written. Rejects only as making it does. */
  async function surface(args: SurfaceArgs, signal: AbortSignal): Promise<SurfacePixels> {
    const mine = open;
    const name = mapName(surfaceKey(args.input), args.level, args.clouds ?? false);
    /** The fill's, if it is making this one: it goes as fast as the view's own from now on. */
    const fromFill = async (): Promise<SurfacePixels | null> => {
      const fill = underway.get(name);
      if (!fill) return null;
      const before = fill.urgency.priority;
      fill.urgency.priority = VIEW_PRIORITY(args.level);
      work.hurry();
      try {
        return (await unless(signal, fill.made)).pixels;
      } catch (e) {
        if (signal.aborted) throw e;
        // The fill was stopped, so the view makes it.
        return null;
      } finally {
        fill.urgency.priority = before;
        work.hurry();
      }
    };
    if (mine && off === null) {
      const pixels = await fromFill();
      if (pixels) return pixels;
      try {
        const packed = await run(['maps'], 'readonly', (t) => t.get('maps', name));
        if (packed) {
          const pixels = await work.unpack(packed, args.level, signal);
          count.read++;
          return pixels;
        }
      } catch (e) {
        if (signal.aborted) throw e;
        if (e instanceof Impatience) turnOff(e);
        // Damaged. If it is the disk itself, this fails too.
        else await remove(mine.seed, name);
      }
      // Begun while the disk was asked.
      const late = await fromFill();
      if (late) return late;
    }
    if (!mine?.writes || off !== null) {
      const pixels = await work.make(args, signal);
      count.made++;
      return pixels;
    }
    return (await makeAndKeep(mine, name, args, signal, VIEW_PRIORITY(args.level)).made).pixels;
  }

  /** The names of the maps on disk for the open system, or null if none can be added now. Never rejects. */
  async function kept(): Promise<ReadonlySet<string> | null> {
    const mine = open;
    await mine?.entered;
    if (!mine?.writes || off !== null) return null;
    try {
      const entry = await run(['systems'], 'readonly', (t) => t.get('systems', mine.seed));
      if (!entry || !ofNow(entry)) mine.writes = false;
      return mine.writes ? new Set(Object.keys(entry!.maps)) : null;
    } catch (e) {
      failed(e);
      return null;
    }
  }

  /**
   * Sees to it that a map of the open system is on disk, after all that the view wants. False when nothing more can be
   * kept, so that there is no use in going on. Rejects only as making it does, or if it is called off.
   */
  async function fill(args: SurfaceArgs, signal: AbortSignal): Promise<boolean> {
    const mine = open;
    const name = mapName(surfaceKey(args.input), args.level, args.clouds ?? false);
    // The view may be making it, and may stop.
    for (;;) {
      const names = await kept();
      signal.throwIfAborted();
      if (!names || mine !== open) return false;
      if (names.has(name)) return true;
      const view = underway.get(name);
      if (!view) break;
      await unless(signal, view.over);
    }
    const mineNow = makeAndKeep(mine!, name, args, signal, FILL_PRIORITY);
    await mineNow.made;
    await mineNow.over;
    return mine!.writes && off === null;
  }

  /**
   * Deletes every map and record, to make room for a save. Nothing more is written for the system that is open. Never
   * rejects.
   */
  async function drop(): Promise<void> {
    if (open) open.writes = false;
    if (!db) return;
    try {
      await run(['systems', 'records', 'maps'], 'readwrite', async (t) => {
        for (const store of ['maps', 'records', 'systems'] as const) await t.clear(store);
      });
    } catch (e) {
      turnOff(e);
    }
  }

  /** For the debug handle: the system open, whether its maps are written, why the cache is off, and how many maps were made, read and written since the page was loaded. */
  const state = () => ({ seed: open?.seed ?? null, writes: open?.writes ?? false, off, ...count });

  return { openSystem, keepRecord, surface, kept, fill, drop, state };
}

const inBrowser = () =>
  createSurfaceCache(typeof indexedDB === 'undefined' ? null : indexedSurfaceDb());
let cache = inBrowser();

/** Puts the cache over another database (tests), or the browser's again. */
export function setSurfaceDb(db: SurfaceDb | null, options?: Options): void {
  cache = db ? createSurfaceCache(db, options) : inBrowser();
}

/** A generated system is opened, by its seed, or a world that isn't kept (null): gives its record, if that is on disk. Never rejects. */
export const openCachedSystem = (seed: string | null) => cache.openSystem(seed);
/** Keeps the record of the system that is open. Never rejects. */
export const keepCachedRecord = (record: SystemRecord) => cache.keepRecord(record);
/** A world's map, from the disk or made. Only `surfaces.ts` calls it. */
export const cachedSurface = (args: SurfaceArgs, signal: AbortSignal) =>
  cache.surface(args, signal);
/** The names (`mapName`) of the open system's maps on disk; null if none can be added now. Never rejects. */
export const keptMaps = () => cache.kept();
/** Puts a map of the open system on disk, if it isn't there. Only `surfaceFill.ts` calls it. */
export const fillSurface = (args: SurfaceArgs, signal: AbortSignal) => cache.fill(args, signal);
/** Gives the cache's room back to the browser, for a save. Never rejects. */
export const dropCachedMaps = () => cache.drop();
export const surfaceCacheState = () => cache.state();
