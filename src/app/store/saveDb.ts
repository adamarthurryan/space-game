/**
 * Save storage (decision S10-13 in planning/archive/sprint-10.md): a `SaveBackend` over IndexedDB, and an
 * in-memory one for tests (jsdom has no IndexedDB). The database `space-game` has two object
 * stores keyed by save ID: `meta`, the small entries the save list shows, and `files`, the
 * `SaveFile`s, so listing never loads a world. Files are stored by structured clone, which keeps
 * −0, ±Infinity and NaN exactly (S10-8).
 */

import type { SaveFile } from '../../gameplay/game/save';
import type { ScenarioParams } from '../../generation/scenarios/scenario';

/** A save list entry (S10-13). */
export interface SaveMeta {
  id: string;
  name: string;
  /** The save's SAVE_VERSION: another version is listed greyed, with Delete only (S10-7). */
  version: number;
  /** ISO wall time. */
  savedAt: string;
  /** Sim time, s. */
  simT: number;
  epochJd: number;
  ships: number;
  scenario: ScenarioParams['kind'];
  /** The autosave slot (S10-14). */
  auto: boolean;
}

export interface SaveBackend {
  list(): Promise<SaveMeta[]>;
  get(id: string): Promise<SaveFile | undefined>;
  /** Writes (or overwrites) an entry and its file together. */
  put(meta: SaveMeta, file: SaveFile): Promise<void>;
  delete(id: string): Promise<void>;
}

const META = 'meta';
const FILES = 'files';

/** A request's result as a promise. */
function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

/** A transaction's completion as a promise. */
function complete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** The backend over IndexedDB (S10-13); the database is opened on first use. */
export function indexedDbBackend(name = 'space-game'): SaveBackend {
  let db: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> => {
    db ??= new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error("This browser has no IndexedDB, so games can't be saved"));
        return;
      }
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
        if (!d.objectStoreNames.contains(FILES)) d.createObjectStore(FILES);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB could not be opened'));
      req.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
    }).catch((e: unknown) => {
      db = null; // try again next time
      throw e;
    });
    return db;
  };
  return {
    async list() {
      const d = await open();
      return done(d.transaction(META, 'readonly').objectStore(META).getAll()) as Promise<
        SaveMeta[]
      >;
    },
    async get(id) {
      const d = await open();
      return done(d.transaction(FILES, 'readonly').objectStore(FILES).get(id)) as Promise<
        SaveFile | undefined
      >;
    },
    async put(meta, file) {
      const d = await open();
      const tx = d.transaction([META, FILES], 'readwrite');
      tx.objectStore(META).put(meta, meta.id);
      tx.objectStore(FILES).put(file, meta.id);
      await complete(tx);
    },
    async delete(id) {
      const d = await open();
      const tx = d.transaction([META, FILES], 'readwrite');
      tx.objectStore(META).delete(id);
      tx.objectStore(FILES).delete(id);
      await complete(tx);
    },
  };
}

/** A backend in memory, structured-cloning as IndexedDB does (tests; S10-13). */
export function memoryBackend(): SaveBackend {
  const metas = new Map<string, SaveMeta>();
  const files = new Map<string, SaveFile>();
  return {
    list: () => Promise.resolve([...metas.values()].map((m) => structuredClone(m))),
    get: (id) => {
      const f = files.get(id);
      return Promise.resolve(f === undefined ? undefined : structuredClone(f));
    },
    put: (meta, file) => {
      metas.set(meta.id, structuredClone(meta));
      files.set(meta.id, structuredClone(file));
      return Promise.resolve();
    },
    delete: (id) => {
      metas.delete(id);
      files.delete(id);
      return Promise.resolve();
    },
  };
}
