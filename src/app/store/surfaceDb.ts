/**
 * Where generated systems' maps and records are kept on disk (S16e-3, S16e-6 in planning/sprint-16e.md): a `SurfaceDb`
 * over IndexedDB, and one in memory for tests. It only stores: what is kept and for how long is `surfaceCache.ts`'s.
 * It is a database of its own, `space-game-surfaces`, so that it can be lost, or changed in shape, without touching
 * the saves.
 *
 * In Chromium browsers it is in a storage bucket of its own too (`mapsStorage`), so that the browser can clear the maps
 * alone when the disk runs low.
 */

import type { SystemRecord } from '../../model/system/record';
import { complete, done } from './idb';
import type { PackedMap } from './surfacePacking';

/** One system kept. Small, as all of them are read whenever one is opened. */
export interface SystemEntry {
  seed: string;
  /** When it was last opened, ms of wall time; always later than the others' were. */
  opened: number;
  /** What made it: `GENERATOR_VERSION` and `SURFACE_VERSION`. */
  generator: number;
  surface: number;
  /** Its maps, by their name in `maps`, with the bytes that each takes. */
  maps: Record<string, number>;
}

/** What each object store holds, by seed or by a map's name (`mapName`). */
export interface Stored {
  systems: SystemEntry;
  records: SystemRecord;
  maps: PackedMap;
}
export type StoreName = keyof Stored;
const STORES: readonly StoreName[] = ['systems', 'records', 'maps'];

/** The stores, within a transaction. Await nothing else in one, or the browser ends it. */
export interface Access {
  get<S extends StoreName>(store: S, key: string): Promise<Stored[S] | undefined>;
  all<S extends StoreName>(store: S): Promise<Stored[S][]>;
  put<S extends StoreName>(store: S, key: string, value: Stored[S]): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
  clear(store: StoreName): Promise<void>;
}

export interface SurfaceDb {
  /**
   * Does some work on these stores in one transaction: all of it or, when it rejects, none. So two tabs never see each
   * other's half-done work.
   */
  run<T>(
    stores: readonly StoreName[],
    mode: 'readonly' | 'readwrite',
    work: (t: Access) => Promise<T>,
  ): Promise<T>;
}

/** Raise it when the stores' shape or the way of packing changes: all that is kept is then dropped. */
export const DB_VERSION = 1;
export const DB_NAME = 'space-game-surfaces';
export const BUCKET_NAME = 'space-game-maps';

/** As much as is used here of the Storage Buckets API (Chromium 122 on), which TypeScript doesn't know. */
interface StorageBuckets {
  open(name: string, options: { persisted: boolean }): Promise<{ indexedDB: IDBFactory }>;
}

/**
 * The IndexedDB that the maps are in: of a bucket that the browser may clear, where it has buckets, or else the default
 * one, beside the saves. `navigator.storage.persist()` (`keepSaves.ts`) covers the default storage only, never a
 * bucket (https://github.com/WICG/storage-buckets; in Chromium, `QuotaDatabase::GetBucketsForEviction`). The browser's
 * limit on room is for both together.
 */
export async function mapsStorage(): Promise<IDBFactory> {
  let bucket;
  try {
    const { storageBuckets } = navigator as Navigator & { storageBuckets?: StorageBuckets };
    bucket = await storageBuckets?.open(BUCKET_NAME, { persisted: false });
  } catch {
    // Not for this page.
  }
  if (!bucket) return indexedDB;
  void deleteOutsideBucket();
  return bucket.indexedDB;
}

/** Deletes the maps that the game kept in the default storage before it used a bucket, and nothing else there. */
async function deleteOutsideBucket(): Promise<void> {
  try {
    const there = await indexedDB.databases();
    if (there.some(({ name }) => name === DB_NAME)) indexedDB.deleteDatabase(DB_NAME);
  } catch {
    // They stay until the next time.
  }
}

const accessTo = (tx: IDBTransaction): Access => ({
  get: (store, key) => done(tx.objectStore(store).get(key)),
  all: (store) => done(tx.objectStore(store).getAll()),
  put: async (store, key, value) => void (await done(tx.objectStore(store).put(value, key))),
  delete: (store, key) => done(tx.objectStore(store).delete(key)),
  clear: (store) => done(tx.objectStore(store).clear()),
});

/**
 * The maps' database in this browser, opened on first use. An older tab gives way to a newer version of the game: it
 * closes its connection when that one asks, and from then on its work is refused.
 */
export function indexedSurfaceDb(name = DB_NAME, version = DB_VERSION): SurfaceDb {
  let db: Promise<IDBDatabase> | null = null;
  let lost: string | null = null;
  const openIn = (storage: IDBFactory): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      const req = storage.open(name, version);
      let refused = false;
      req.onupgradeneeded = () => {
        // Whatever an older version kept can be made again.
        for (const old of [...req.result.objectStoreNames]) req.result.deleteObjectStore(old);
        for (const store of STORES) req.result.createObjectStore(store);
      };
      req.onsuccess = () => {
        const d = req.result;
        // Opened after all, when nobody waits for it: left open, it would hold up others in turn.
        if (refused) return d.close();
        d.onversionchange = () => {
          lost = 'another tab has changed the database';
          d.close();
        };
        d.onclose = () => (lost = 'the browser closed the database');
        resolve(d);
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB could not be opened'));
      req.onblocked = () => {
        refused = true;
        reject(new Error('another tab holds an older version of the database'));
      };
    });
  const open = (): Promise<IDBDatabase> => (db ??= mapsStorage().then(openIn));
  return {
    async run(stores, mode, work) {
      const d = await open();
      if (lost !== null) throw new Error(lost);
      const tx = d.transaction(stores, mode);
      const completed = complete(tx);
      // Where the work fails first, its own reason is the one given.
      completed.catch(() => {});
      let result;
      try {
        result = await work(accessTo(tx));
      } catch (e) {
        try {
          tx.abort();
        } catch {
          // It has ended already.
        }
        throw e;
      }
      await completed;
      return result;
    },
  };
}

/** A database in memory, which copies what it is given as IndexedDB does, one transaction at a time (tests). */
export function memorySurfaceDb(): SurfaceDb {
  const stores: { [S in StoreName]: Map<string, Stored[S]> } = {
    systems: new Map(),
    records: new Map(),
    maps: new Map(),
  };
  const access: Access = {
    get: async (store, key) => structuredClone(stores[store].get(key)),
    all: async (store) => [...stores[store].values()].map((v) => structuredClone(v)),
    put: async (store, key, value) => void stores[store].set(key, structuredClone(value)),
    delete: async (store, key) => void stores[store].delete(key),
    clear: async (store) => stores[store].clear(),
  };
  let last: Promise<unknown> = Promise.resolve();
  return {
    run(_, mode, work) {
      const mine = last.then(async () => {
        const before = STORES.map((s) => [...stores[s]] as [string, never][]);
        try {
          return await work(access);
        } catch (e) {
          if (mode === 'readwrite') {
            STORES.forEach((s, k) => {
              stores[s].clear();
              for (const [key, value] of before[k]!) stores[s].set(key, value);
            });
          }
          throw e;
        }
      });
      last = mine.catch(() => {});
      return mine;
    },
  };
}
