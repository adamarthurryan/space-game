/**
 * Saved games (decisions S10-13 to S10-15 in planning/archive/sprint-10.md): the save list, the current
 * slot, save and save as, load, delete, export and import, the autosave and its wall-clock timer,
 * and the toast that confirms them. The storage is a `SaveBackend` (`saveDb.ts`): IndexedDB in
 * the browser, set to a memory backend in tests. Wall-clock time is taken here, outside the
 * determinism rule (S10-13).
 *
 * Every backend failure (quota, private mode, a missing save) becomes a result and an error
 * toast; none throws into the caller or the frame loop.
 */

import { create } from 'zustand';
import type { ActionResult } from '../../gameplay/game/actions';
import {
  canLoad,
  decodeSaveJson,
  encodeSaveJson,
  fromSave,
  toSave,
  type SaveFile,
} from '../../gameplay/game/save';
import {
  scenarioSeed,
  startScenario,
  type ScenarioParams,
} from '../../generation/scenarios/scenario';
import { isAlive } from '../../model/sim/stack';
import type { World } from '../../model/sim/world';
import type { SystemRecord } from '../../model/system/record';
import { isFull } from './idb';
import { askToKeepSaves } from './keepSaves';
import { indexedDbBackend, type SaveBackend, type SaveMeta } from './saveDb';
import { dropCachedMaps } from './surfaceCache';
import { keepRecord } from './systemRecord';
import { useView } from './useView';
import { useWorld } from './useWorld';

/** The autosave slot's ID and name (S10-14). */
export const AUTOSAVE_ID = 'autosave';
export const AUTOSAVE_NAME = 'Autosave';
/** The autosave runs every 5 min of wall time (S10-14). */
export const AUTOSAVE_INTERVAL_MS = 5 * 60 * 1000;

/** A short message over the map: a save confirmed, or a failure (S10-14). */
export interface Toast {
  text: string;
  error: boolean;
  /** Bumped by every toast, so the same text shows again. */
  seq: number;
}

interface SavesState {
  /** The save list: the autosave first, then the newest first (S10-15). */
  list: SaveMeta[];
  /** The slot Save and Ctrl+S overwrite: the save last saved or loaded, never the autosave. */
  currentId: string | null;
  /** World version at the last save or load, for "unsaved changes". */
  savedVersion: number;
  /** World version at the last autosave. */
  autosavedVersion: number;
  /** Save as was asked for (Save or Ctrl+S with no current slot): the menu shows the name form. */
  naming: boolean;
  /** The last storage failure, shown in the menu until the next success. */
  error: string | null;
  toast: Toast | null;
  refresh(): Promise<void>;
  /** Overwrites the current slot; without one, opens the menu's Save as form (S10-14). */
  save(): Promise<ActionResult>;
  /** A new save of the world under `name`, which becomes the current slot. */
  saveAs(name: string): Promise<ActionResult<string>>;
  /**
   * Loads a save (S10-9): the world, its scenario and the view hint replace the current ones,
   * the menu stays open. An unsaved world is autosaved first. A refusal changes nothing.
   */
  load(id: string): Promise<ActionResult>;
  remove(id: string): Promise<ActionResult>;
  /** The save as JSON with the lossy numbers tagged (S10-8). */
  exportFile(id: string): Promise<ActionResult<Blob>>;
  /** Adds an exported file to the list, without loading it (S10-15). */
  importFile(file: Blob & { name?: string }): Promise<ActionResult<string>>;
  /**
   * Overwrites the autosave slot if the world changed since the last save or autosave (S10-14).
   * The timer's autosave (`'timer'`) is skipped while the menu is open; the one before a load
   * or a new game (`'replace'`) is not.
   */
  autosave(reason?: 'timer' | 'replace'): Promise<void>;
  /** Starts a new game (New game ▾): an unsaved world is autosaved first. The menu stays open. */
  newGame(params: ScenarioParams): Promise<ActionResult>;
  setNaming(on: boolean): void;
  /** Shows a toast. */
  notify(text: string, error?: boolean): void;
}

let backend: SaveBackend | null = null;

/** The storage: IndexedDB unless a test set another (S10-13). */
function db(): SaveBackend {
  backend ??= indexedDbBackend();
  return backend;
}

/** Sets the storage (tests: `memoryBackend()`), and forgets the list and the slot. */
export function setSaveBackend(b: SaveBackend): void {
  backend = b;
  useSaves.setState({
    list: [],
    currentId: null,
    savedVersion: useWorld.getState().version,
    autosavedVersion: -1,
    naming: false,
    error: null,
    toast: null,
  });
}

let idSeq = 0;
/** A new save ID, from the wall clock. */
function newId(): string {
  idSeq++;
  return `save-${Date.now().toString(36)}-${idSeq.toString(36)}`;
}

const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The list order: the autosave first, then the newest first (S10-15). */
function sortList(list: SaveMeta[]): SaveMeta[] {
  return [...list].sort(
    (a, b) => Number(b.auto) - Number(a.auto) || b.savedAt.localeCompare(a.savedAt),
  );
}

/** A save list entry for a file. */
function metaOf(id: string, name: string, file: SaveFile, auto: boolean): SaveMeta {
  const w = file.world;
  return {
    id,
    name,
    version: file.version,
    savedAt: new Date().toISOString(),
    simT: w.clock.t,
    epochJd: w.system.epochJd,
    ships: Object.values(w.ships).filter((s) => isAlive(s)).length,
    scenario: file.scenarioParams.kind,
    auto,
  };
}

/** The current world as a save file, and the world version it was taken at. */
function snapshot(): { file: SaveFile; version: number } {
  const { world, scenario, version } = useWorld.getState();
  return { file: toSave(world, scenario, useView.getState().viewHint()), version };
}

/** Whether the world changed since the last save or load (S10-15). */
export function hasUnsavedChanges(): boolean {
  return useWorld.getState().version !== useSaves.getState().savedVersion;
}

/** The file name an export downloads as: `<name>.space-save.json` (S10-15). */
export function exportFileName(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'save';
  return `${safe}.space-save.json`;
}

/** A save's name from an imported file's name: without `.space-save.json` or `.json`. */
export function importName(fileName: string | undefined): string {
  const base = (fileName ?? '').replace(/\.space-save\.json$/i, '').replace(/\.json$/i, '');
  return base.trim() || 'Imported save';
}

export const useSaves = create<SavesState>()((set, get) => {
  /** A failure: kept for the menu, toasted, and returned as a result. */
  const fail = (error: string): { ok: false; error: string } => {
    set({ error });
    get().notify(error, true);
    return { ok: false, error };
  };
  /** Writes a file under a slot and refreshes the list. */
  const write = async (meta: SaveMeta, file: SaveFile): Promise<void> => {
    try {
      await db().put(meta, file);
    } catch (e) {
      if (!isFull(e)) throw e;
      // The cached maps share the browser's room with the saves, and can be made again (sprint 16e).
      await dropCachedMaps();
      await db().put(meta, file);
    }
    // The player's own saves only: an autosave comes when nobody expects a question.
    if (!meta.auto) void askToKeepSaves();
    set({ error: null });
    await get().refresh();
  };
  /** Replaces the world with a loaded or new one, after autosaving unsaved changes. */
  const replace = async (
    world: World,
    scenario: { seed: number; params: ScenarioParams },
    view: SaveFile['view'],
    autosaveFirst: boolean,
  ): Promise<void> => {
    if (autosaveFirst) await get().autosave('replace');
    useWorld.getState().replaceWorld(world, scenario, view);
    const version = useWorld.getState().version;
    set({ savedVersion: version, autosavedVersion: version, naming: false });
  };

  return {
    list: [],
    currentId: null,
    savedVersion: 0,
    autosavedVersion: -1,
    naming: false,
    error: null,
    toast: null,

    refresh: async () => {
      try {
        const list = await db().list();
        set({ list: sortList(list) });
      } catch (e) {
        fail(`Couldn't read the saves: ${message(e)}`);
      }
    },

    save: async () => {
      const { currentId, list } = get();
      const slot = currentId === null ? undefined : list.find((m) => m.id === currentId);
      if (!slot || slot.auto) {
        set({ naming: true });
        useView.getState().openMenu();
        return { ok: false, error: 'Name the save first' };
      }
      const { file, version } = snapshot();
      try {
        await write(metaOf(slot.id, slot.name, file, false), file);
      } catch (e) {
        return fail(`Couldn't save “${slot.name}”: ${message(e)}`);
      }
      set({ savedVersion: version });
      get().notify(`Saved “${slot.name}”`);
      return { ok: true, value: undefined };
    },

    saveAs: async (rawName) => {
      const name = rawName.trim();
      if (!name) return { ok: false, error: 'Give the save a name' };
      const { file, version } = snapshot();
      const id = newId();
      try {
        await write(metaOf(id, name, file, false), file);
      } catch (e) {
        return fail(`Couldn't save “${name}”: ${message(e)}`);
      }
      set({ currentId: id, savedVersion: version, naming: false });
      get().notify(`Saved “${name}”`);
      return { ok: true, value: id };
    },

    load: async (id) => {
      let file: SaveFile | undefined;
      try {
        file = await db().get(id);
      } catch (e) {
        return fail(`Couldn't read the save: ${message(e)}`);
      }
      const meta = get().list.find((m) => m.id === id);
      const name = meta?.name ?? 'the save';
      if (!file) return fail(`“${name}” is no longer stored`);
      const r = fromSave(file);
      if (!r.ok) return fail(r.reason);
      // Loading the autosave doesn't overwrite it with the world it replaces.
      const auto = id === AUTOSAVE_ID;
      await replace(
        r.world,
        { seed: r.seed, params: r.scenarioParams },
        r.view,
        !auto && hasUnsavedChanges(),
      );
      set({ currentId: auto ? null : id });
      get().notify(`Loaded “${name}”`);
      return { ok: true, value: undefined };
    },

    remove: async (id) => {
      try {
        await db().delete(id);
        set({ error: null });
      } catch (e) {
        return fail(`Couldn't delete the save: ${message(e)}`);
      }
      if (get().currentId === id) set({ currentId: null });
      await get().refresh();
      return { ok: true, value: undefined };
    },

    exportFile: async (id) => {
      try {
        const file = await db().get(id);
        if (!file) return fail('That save is no longer stored');
        return {
          ok: true,
          value: new Blob([encodeSaveJson(file)], { type: 'application/json' }),
        };
      } catch (e) {
        return fail(`Couldn't export the save: ${message(e)}`);
      }
    },

    importFile: async (blob) => {
      let decoded: unknown;
      try {
        decoded = decodeSaveJson(await blob.text());
      } catch {
        return fail("Not a save file: it isn't JSON");
      }
      const check = fromSave(decoded);
      if (!check.ok) return fail(check.reason);
      const file = decoded as SaveFile;
      const id = newId();
      const name = importName(blob.name);
      try {
        await write(metaOf(id, name, file, false), file);
      } catch (e) {
        return fail(`Couldn't import “${name}”: ${message(e)}`);
      }
      get().notify(`Imported “${name}”`);
      return { ok: true, value: id };
    },

    autosave: async (reason = 'timer') => {
      if (reason === 'timer' && useView.getState().menu) return;
      const { savedVersion, autosavedVersion } = get();
      const now = useWorld.getState().version;
      if (now === savedVersion || now === autosavedVersion) return;
      const { file, version } = snapshot();
      try {
        await write(metaOf(AUTOSAVE_ID, AUTOSAVE_NAME, file, true), file);
        set({ autosavedVersion: version });
      } catch (e) {
        fail(`Autosave failed: ${message(e)}`);
      }
    },

    newGame: async (params) => {
      let world: World;
      let record: SystemRecord | null;
      try {
        ({ world, record } = startScenario(params));
      } catch (e) {
        return fail(`Couldn't start the game: ${message(e)}`);
      }
      if (record) keepRecord(record);
      await replace(world, { seed: scenarioSeed(params), params }, null, hasUnsavedChanges());
      set({ currentId: null });
      return { ok: true, value: undefined };
    },

    setNaming: (naming) => set({ naming }),

    notify: (text, error = false) =>
      set((s) => ({ toast: { text, error, seq: (s.toast?.seq ?? 0) + 1 } })),
  };
});

/** Ctrl+S (S10-14): saves to the current slot, or opens Save as. Never throws. */
export function quickSave(): void {
  void useSaves.getState().save();
}

/** Starts the 5-minute autosave timer (S10-14); returns its stop. */
export function startAutosaveTimer(ms = AUTOSAVE_INTERVAL_MS): () => void {
  const id = setInterval(() => void useSaves.getState().autosave('timer'), ms);
  return () => clearInterval(id);
}

/** Whether a save list entry can be loaded: saved by this version of the game (S10-7), or one with a migration (S16e-8). */
export const loadable = (m: SaveMeta): boolean => canLoad(m.version);
