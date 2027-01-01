/**
 * Saved games in the store (S10-13 to S10-15 in planning/archive/sprint-10.md, test 10), over the memory
 * backend: save and the list, save as and the current slot, Ctrl+S with no slot, load (the world,
 * the menu and the view hint), refusals, the autosave, delete, export and import, and backend
 * failures as results.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, toSave, type SaveFile } from '../../gameplay/game/save';
import { firstDifference, KITCHEN_SINK_VIEW, kitchenSinkWorld } from '../../gameplay/game/saveKit';
import { createSandboxWorld, SANDBOX_PARAMS } from '../../generation/scenarios/scenario';
import { memoryBackend, type SaveBackend, type SaveMeta } from './saveDb';
import {
  AUTOSAVE_ID,
  AUTOSAVE_INTERVAL_MS,
  exportFileName,
  hasUnsavedChanges,
  importName,
  loadable,
  setSaveBackend,
  startAutosaveTimer,
  useSaves,
} from './saves';
import { setSurfaceDb } from './surfaceCache';
import { memorySurfaceDb } from './surfaceDb';
import { reportCameraPose, useView } from './useView';
import { useWorld } from './useWorld';
import { usePorkchop } from './porkchop';

const initialView = useView.getState();
const sandbox = { seed: 0, params: SANDBOX_PARAMS };
let backend: SaveBackend;

beforeEach(() => {
  useView.setState(initialView, true);
  useWorld.setState({ world: createSandboxWorld(), version: 0, scenario: sandbox });
  backend = memoryBackend();
  setSaveBackend(backend);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const saves = () => useSaves.getState();
const world = () => useWorld.getState().world;
/** A change to the world, as a player action makes. */
const change = () => {
  const r = useWorld.getState().setWarpIndex(world().clock.warpIndex === 1 ? 2 : 1);
  expect(r.ok).toBe(true);
};
const must = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('save and save as (test 10)', () => {
  it('saves as a new slot, lists it and makes it the current slot', async () => {
    const id = must(await saves().saveAs('Mars run'));
    const { list, currentId, toast } = saves();
    expect(currentId).toBe(id);
    expect(list).toHaveLength(1);
    const m = list[0]!;
    expect(m).toMatchObject({
      id,
      name: 'Mars run',
      version: SAVE_VERSION,
      simT: 0,
      epochJd: world().system.epochJd,
      ships: 3,
      scenario: 'sandbox',
      auto: false,
    });
    expect(Number.isNaN(Date.parse(m.savedAt))).toBe(false);
    expect(toast?.text).toBe('Saved “Mars run”');
    expect(hasUnsavedChanges()).toBe(false);
    // The stored file is the world as toSave makes it.
    const file = (await backend.get(id))!;
    expect(firstDifference(file.world, toSave(world(), sandbox, null).world)).toBeNull();
  });

  it('refuses an empty name', async () => {
    expect(await saves().saveAs('  ')).toEqual({ ok: false, error: 'Give the save a name' });
    expect(saves().list).toHaveLength(0);
  });

  it('Save overwrites the current slot', async () => {
    const id = must(await saves().saveAs('Run'));
    change();
    expect(hasUnsavedChanges()).toBe(true);
    must(await saves().save());
    expect(saves().list).toHaveLength(1);
    expect(saves().currentId).toBe(id);
    expect(hasUnsavedChanges()).toBe(false);
    expect((await backend.get(id))!.world.clock.warpIndex).toBe(world().clock.warpIndex);
  });

  it('Save (Ctrl+S) with no current slot asks for a name, opening the menu', async () => {
    const r = await saves().save();
    expect(r.ok).toBe(false);
    expect(saves().naming).toBe(true);
    expect(useView.getState().menu).toBe(true);
    expect(saves().list).toHaveLength(0);
    must(await saves().saveAs('Named'));
    expect(saves().naming).toBe(false);
  });

  it('keeps the view hint, with the camera pose the camera stage reported', async () => {
    useWorld.setState({ world: kitchenSinkWorld(), version: 1 });
    useView.getState().activate('ship-8');
    useView.getState().select({ kind: 'fleet', id: 'fleet-1' });
    useView.getState().setLeftTab('fleets');
    reportCameraPose({ yaw: 0.5, pitch: -0.25, distance: 12_000 });
    const id = must(await saves().saveAs('View'));
    const view = (await backend.get(id))!.view!;
    expect(view).toMatchObject({
      activeShipId: 'ship-8',
      selected: { kind: 'fleet', id: 'fleet-1' },
      frame: { kind: 'ship-parent', shipId: 'ship-8' },
      shown: { kind: 'fleet', id: 'fleet-1' },
      leftTab: 'fleets',
      camera: { yaw: 0.5, pitch: -0.25, distance: 12_000 },
    });
  });
});

describe('load (test 10)', () => {
  it('replaces the world exactly, keeps the menu open and makes the save current', async () => {
    useWorld.setState({ world: kitchenSinkWorld(), version: 1 });
    const saved = toSave(world(), sandbox, null);
    const id = must(await saves().saveAs('Sink'));
    useWorld.getState().replaceWorld(createSandboxWorld(), sandbox);
    saves().setNaming(false);
    useView.getState().openMenu();
    must(await saves().load(id));
    expect(firstDifference(toSave(world(), sandbox, null).world, saved.world)).toBeNull();
    expect(useView.getState().menu).toBe(true);
    expect(saves().currentId).toBe(id);
    expect(hasUnsavedChanges()).toBe(false);
    expect(saves().toast?.text).toBe('Loaded “Sink”');
  });

  it('applies the view hint and clears the preview, the tool draft and the porkchop', async () => {
    const w = kitchenSinkWorld();
    await backend.put(meta('sink'), toSave(w, sandbox, KITCHEN_SINK_VIEW));
    useView.getState().startPreview(1e6, true);
    useView.getState().openContextMenu(1, 2, { kind: 'body', id: 'mars' });
    usePorkchop.setState({
      state: { key: 'k', spec: null, progress: 0.5, grid: null, computedAt: 0 },
    });
    must(await saves().load('sink'));
    const v = useView.getState();
    expect(v.activeShipId).toBe('ship-9');
    expect(v.selected).toEqual({ kind: 'node', shipId: 'ship-9', id: 'node-3' });
    expect(v.focus).toEqual({ kind: 'ship', id: 'ship-9' });
    expect(v.frame).toEqual({ kind: 'ship-parent', shipId: 'ship-9' });
    expect(v.show).toEqual({ kind: 'fleet', id: 'fleet-1' });
    expect(v.leftTab).toBe('fleets');
    expect(v.cameraRequest?.pose).toEqual({ yaw: 0.5, pitch: -0.25, distance: 12_000 });
    expect(v.preview).toBeNull();
    expect(v.toolDraft).toBeNull();
    expect(v.contextMenu).toBeNull();
    expect(usePorkchop.getState().state).toBeNull();
  });

  it('drops view IDs that no longer resolve', async () => {
    const w = kitchenSinkWorld();
    const view = {
      ...KITCHEN_SINK_VIEW,
      activeShipId: 'ship-99',
      selected: { kind: 'node' as const, shipId: 'ship-8', id: 'node-99' },
      focus: { kind: 'body' as const, id: 'vulcan' },
      frame: { kind: 'ship-parent' as const, shipId: 'ship-8' },
      shown: { kind: 'fleet' as const, id: 'fleet-99' },
      camera: { yaw: NaN, pitch: 0, distance: 1 },
    };
    await backend.put(meta('gone'), toSave(w, sandbox, view));
    must(await saves().load('gone'));
    const v = useView.getState();
    expect(v.activeShipId).toBeNull();
    expect(v.selected).toBeNull();
    expect(v.focus).toEqual({ kind: 'body', id: 'earth' });
    // The frame followed an active ship that is gone: the focus's body.
    expect(v.frame).toEqual({ kind: 'body', id: 'earth' });
    expect(v.show).toEqual({ kind: 'active' });
    expect(v.cameraRequest?.pose).toBeNull();
  });

  it('refuses a save of another version and leaves the world alone', async () => {
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: SAVE_VERSION + 1 };
    await backend.put({ ...meta('new'), version: SAVE_VERSION + 1 }, file);
    const before = world();
    const version = useWorld.getState().version;
    const r = await saves().load('new');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by a newer version of the game/);
    expect(world()).toBe(before);
    expect(useWorld.getState().version).toBe(version);
    expect(saves().toast).toMatchObject({ error: true });
  });

  it('refuses a version 7 save, from before surface facts (sprint 16d), as version 3', async () => {
    expect(SAVE_VERSION).toBe(9);
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: 7 };
    await backend.put({ ...meta('old'), version: 7 }, file);
    expect(loadable({ ...meta('old'), version: 7 })).toBe(false);
    const before = world();
    const r = await saves().load('old');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by an older version of the game/);
    expect(world()).toBe(before);
  });

  it('refuses a version 6 save, from before traits and surface ages (sprint 16c), as version 3', async () => {
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: 6 };
    await backend.put({ ...meta('old'), version: 6 }, file);
    expect(loadable({ ...meta('old'), version: 6 })).toBe(false);
    const before = world();
    const r = await saves().load('old');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by an older version of the game/);
    expect(world()).toBe(before);
  });

  it('refuses a version 5 save, from before rings and belts (S16b-3), as version 3', async () => {
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: 5 };
    await backend.put({ ...meta('old'), version: 5 }, file);
    expect(loadable({ ...meta('old'), version: 5 })).toBe(false);
    const before = world();
    const r = await saves().load('old');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by an older version of the game/);
    expect(world()).toBe(before);
  });

  it('refuses a version 4 save, from before deposits (S16-9), as version 3 (S15-4)', async () => {
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: 4 };
    await backend.put({ ...meta('old'), version: 4 }, file);
    expect(loadable({ ...meta('old'), version: 4 })).toBe(false);
    const before = world();
    const r = await saves().load('old');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by an older version of the game/);
    expect(world()).toBe(before);
  });

  it('refuses a version 3 save, from before present-day worlds (S15-4)', async () => {
    const file = { ...toSave(kitchenSinkWorld(), sandbox, null), version: 3 };
    await backend.put({ ...meta('old'), version: 3 }, file);
    expect(loadable({ ...meta('old'), version: 3 })).toBe(false);
    const before = world();
    const r = await saves().load('old');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/^Saved by an older version of the game/);
    expect(world()).toBe(before);
  });

  it('refuses a save that is gone', async () => {
    const r = await saves().load('nope');
    expect(r.ok).toBe(false);
  });
});

describe('the autosave (S10-14, test 10)', () => {
  it('runs only when the world changed since the last save, and the menu is closed', async () => {
    await saves().autosave();
    expect(await backend.list()).toHaveLength(0);
    change();
    useView.getState().openMenu();
    await saves().autosave();
    expect(await backend.list()).toHaveLength(0);
    useView.getState().closeMenu();
    await saves().autosave();
    const list = await backend.list();
    expect(list.map((m) => [m.id, m.auto])).toEqual([[AUTOSAVE_ID, true]]);
    // Nothing changed since: not written again.
    const savedAt = list[0]!.savedAt;
    vi.spyOn(backend, 'put');
    await saves().autosave();
    expect(backend.put).not.toHaveBeenCalled();
    expect((await backend.list())[0]!.savedAt).toBe(savedAt);
    // The autosave isn't a current slot: Save still asks for a name.
    expect(saves().currentId).toBeNull();
    expect((await saves().save()).ok).toBe(false);
  });

  it('runs before a load replaces unsaved changes', async () => {
    const id = must(await saves().saveAs('Start'));
    useWorld.getState().world.clock.t = 1234;
    change();
    useView.getState().openMenu();
    must(await saves().load(id));
    const auto = (await backend.get(AUTOSAVE_ID))!;
    expect(auto.world.clock.t).toBe(1234);
    expect(world().clock.t).toBe(0);
    expect(saves().list[0]!.id).toBe(AUTOSAVE_ID);
  });

  it('runs before a new game replaces unsaved changes; the new game has no slot', async () => {
    must(await saves().saveAs('Start'));
    change();
    const before = world();
    must(await saves().newGame(SANDBOX_PARAMS));
    expect(world()).not.toBe(before);
    expect(await backend.get(AUTOSAVE_ID)).toBeDefined();
    expect(saves().currentId).toBeNull();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('is timed every 5 minutes of wall time', async () => {
    vi.useFakeTimers();
    const spy = vi.spyOn(useSaves.getState(), 'autosave');
    useSaves.setState({ autosave: spy });
    const stop = startAutosaveTimer();
    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS - 1);
    expect(spy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(spy).toHaveBeenCalledWith('timer');
    stop();
    vi.advanceTimersByTime(AUTOSAVE_INTERVAL_MS);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('delete, export and import (test 10)', () => {
  it('deletes a save, and the current slot with it', async () => {
    const id = must(await saves().saveAs('Gone'));
    must(await saves().remove(id));
    expect(saves().list).toHaveLength(0);
    expect(saves().currentId).toBeNull();
    expect(await backend.get(id)).toBeUndefined();
  });

  it('export then import gives an identical file, added without loading it', async () => {
    useWorld.setState({ world: kitchenSinkWorld(), version: 1 });
    const id = must(await saves().saveAs('Sink'));
    const blob = must(await saves().exportFile(id));
    const before = world();
    const file = Object.assign(blob, { name: exportFileName('Sink') });
    const copyId = must(await saves().importFile(file));
    expect(world()).toBe(before);
    expect(saves().currentId).toBe(id);
    expect(saves().list.find((m) => m.id === copyId)?.name).toBe('Sink');
    const a = (await backend.get(id))!;
    const b = (await backend.get(copyId))!;
    expect(firstDifference(a, b)).toBeNull();
  });

  it('refuses an import that is not JSON or not a save of this version', async () => {
    const text = (s: string, name = 'x.json') => Object.assign(new Blob([s]), { name });
    expect((await saves().importFile(text('nope'))).ok).toBe(false);
    expect((await saves().importFile(text('{"version":1}'))).ok).toBe(false);
    const other: SaveFile = { ...toSave(createSandboxWorld(), sandbox, null), version: 0 };
    const r = await saves().importFile(text(JSON.stringify(other)));
    expect(r.ok).toBe(false);
    expect(saves().list).toHaveLength(0);
  });

  it('names: the export file and the imported save', () => {
    expect(exportFileName('Mars run')).toBe('Mars run.space-save.json');
    expect(exportFileName('a/b:c')).toBe('a-b-c.space-save.json');
    expect(importName('Mars run.space-save.json')).toBe('Mars run');
    expect(importName('thing.JSON')).toBe('thing');
    expect(importName(undefined)).toBe('Imported save');
  });
});

describe('no room for a save (sprint 16e)', () => {
  const full = () => new DOMException('no room', 'QuotaExceededError');
  /** Says no to so many saves, and notes what was done in turn. */
  const setUp = (times: number, e = full()) => {
    const log: string[] = [];
    const put = backend.put.bind(backend);
    backend.put = (...a) => {
      log.push('put');
      return times-- > 0 ? Promise.reject(e) : put(...a);
    };
    const db = memorySurfaceDb();
    vi.spyOn(db, 'run').mockImplementation(async () => void log.push('drop'));
    setSurfaceDb(db);
    return { log };
  };
  afterEach(() => setSurfaceDb(null));

  it('the cached maps give way, and the save is tried once more', async () => {
    const { log } = setUp(1);
    const r = await saves().saveAs('X');
    expect(r.ok).toBe(true);
    expect(log).toEqual(['put', 'drop', 'put']);
    expect(saves().error).toBeNull();
    expect(saves().list.map((m) => m.name)).toEqual(['X']);
  });

  it('an autosave too', async () => {
    const { log } = setUp(1);
    change();
    await saves().autosave();
    expect(log).toEqual(['put', 'drop', 'put']);
    expect(saves().error).toBeNull();
  });

  it('it fails as before when that isn’t enough, or the reason is another', async () => {
    const { log } = setUp(2);
    expect((await saves().saveAs('X')).ok).toBe(false);
    expect(log).toEqual(['put', 'drop', 'put']);
    const other = setUp(1, new DOMException('broken', 'UnknownError'));
    expect((await saves().saveAs('X')).ok).toBe(false);
    expect(other.log).toEqual(['put']);
  });
});

describe('backend failures (test 10)', () => {
  it('become results and an error, never throws', async () => {
    const boom = () => Promise.reject(new Error('QuotaExceededError'));
    setSaveBackend({ list: boom, get: boom, put: boom, delete: boom });
    await expect(saves().refresh()).resolves.toBeUndefined();
    const r = await saves().saveAs('X');
    expect(r).toEqual({ ok: false, error: "Couldn't save “X”: QuotaExceededError" });
    expect(saves().currentId).toBeNull();
    expect(saves().error).toMatch(/QuotaExceededError/);
    expect(saves().toast).toMatchObject({ error: true });
    expect((await saves().load('a')).ok).toBe(false);
    expect((await saves().remove('a')).ok).toBe(false);
    expect((await saves().exportFile('a')).ok).toBe(false);
    change();
    await expect(saves().autosave()).resolves.toBeUndefined();
    expect(saves().error).toMatch(/^Autosave failed/);
  });
});

function meta(id: string): SaveMeta {
  return {
    id,
    name: id,
    version: SAVE_VERSION,
    savedAt: new Date(0).toISOString(),
    simT: 0,
    epochJd: 0,
    ships: 0,
    scenario: 'sandbox',
    auto: false,
  };
}
