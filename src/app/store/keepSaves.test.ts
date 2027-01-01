// @vitest-environment jsdom
/** Asking the browser to keep the saves (sprint 16e, look 1), over a stand-in for its storage. */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ASK_AGAIN_MS, ASKED_KEY, askToKeepSaves } from './keepSaves';
import { memoryBackend } from './saveDb';
import { setSaveBackend, useSaves } from './saves';
import { useWorld } from './useWorld';

const storage = { persisted: vi.fn(), persist: vi.fn() };
const use = (value: unknown) =>
  Object.defineProperty(navigator, 'storage', { value, configurable: true });

beforeEach(() => {
  localStorage.clear();
  storage.persisted.mockReset().mockResolvedValue(false);
  storage.persist.mockReset().mockResolvedValue(false);
  use(storage);
  setSaveBackend(memoryBackend());
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'storage');
});

it('asks once, and after a refusal not again for a long while', async () => {
  vi.useFakeTimers({ now: new Date('2027-01-01') });
  await Promise.all([askToKeepSaves(), askToKeepSaves()]);
  expect(storage.persist).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(ASK_AGAIN_MS - 1);
  await askToKeepSaves();
  expect(storage.persist).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  await askToKeepSaves();
  expect(storage.persist).toHaveBeenCalledTimes(2);
});

it('doesn’t ask when the saves are kept already', async () => {
  storage.persisted.mockResolvedValue(true);
  await askToKeepSaves();
  expect(storage.persist).not.toHaveBeenCalled();
  expect(localStorage.getItem(ASKED_KEY)).toBeNull();
});

it('doesn’t ask where it can’t note that it did', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  await askToKeepSaves();
  expect(storage.persist).not.toHaveBeenCalled();
});

it('is asked when the player saves or imports, and not by an autosave', async () => {
  const { setWarpIndex } = useWorld.getState();
  setWarpIndex(useWorld.getState().world.clock.warpIndex === 1 ? 2 : 1);
  await useSaves.getState().autosave();
  expect(useSaves.getState().list).toHaveLength(1);
  expect(storage.persisted).not.toHaveBeenCalled();
  const saved = await useSaves.getState().saveAs('X');
  expect(saved.ok).toBe(true);
  await vi.waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1));
});

it.each([
  ['no such API', undefined],
  ['an older one', {}],
  ['an error', { persisted: () => Promise.reject(new TypeError('no')) }],
  [
    'an error on asking',
    { persisted: async () => false, persist: () => Promise.reject(new TypeError('no')) },
  ],
  ['no answer', { persisted: async () => false, persist: () => new Promise(() => {}) }],
])('%s changes nothing for a save', async (_, value) => {
  use(value);
  expect((await useSaves.getState().saveAs('X')).ok).toBe(true);
  expect(useSaves.getState().error).toBeNull();
});
