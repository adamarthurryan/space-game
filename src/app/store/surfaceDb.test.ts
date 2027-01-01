/** Which storage the maps' database is in (sprint 16e, look 1), over stand-ins for the browser's. */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUCKET_NAME, DB_NAME, mapsStorage } from './surfaceDb';

const SAVES = 'space-game';

/** A browser's default storage, holding these databases, and its buckets, if it has them. */
function browser(names: string[], open?: (name: string, options: unknown) => unknown) {
  const held = new Set(names);
  const indexedDB = {
    databases: async () => [...held].map((name) => ({ name, version: 1 })),
    deleteDatabase: vi.fn((name: string) => void held.delete(name)),
  };
  vi.stubGlobal('indexedDB', indexedDB);
  vi.stubGlobal('navigator', open ? { storageBuckets: { open } } : {});
  return { indexedDB, held };
}
const settle = () => new Promise((r) => setTimeout(r, 5));
afterEach(() => vi.unstubAllGlobals());

describe('the storage of the maps', () => {
  it('is a bucket of its own, not to be kept, and what the default storage had of them goes', async () => {
    const bucket = { indexedDB: {} };
    const open = vi.fn(async () => bucket);
    const { held, indexedDB } = browser([SAVES, DB_NAME, `${DB_NAME}-2`], open);
    expect(await mapsStorage()).toBe(bucket.indexedDB);
    expect(open).toHaveBeenCalledWith(BUCKET_NAME, { persisted: false });
    await settle();
    expect([...held]).toEqual([SAVES, `${DB_NAME}-2`]);
    expect(indexedDB.deleteDatabase.mock.calls).toEqual([[DB_NAME]]);
  });

  it('deletes nothing when there is nothing of the maps', async () => {
    const { indexedDB } = browser([SAVES], async () => ({ indexedDB: {} }));
    await mapsStorage();
    await settle();
    expect(indexedDB.deleteDatabase).not.toHaveBeenCalled();
  });

  it.each([
    ['has no buckets', undefined],
    ['refuses one', () => Promise.reject(new TypeError('no'))],
    [
      'forbids them to the page',
      () => {
        throw new DOMException('no', 'SecurityError');
      },
    ],
  ])('is the default one where the browser %s, and nothing goes', async (_, open) => {
    const { indexedDB } = browser([SAVES, DB_NAME], open);
    expect(await mapsStorage()).toBe(indexedDB);
    await settle();
    expect(indexedDB.deleteDatabase).not.toHaveBeenCalled();
  });

  it('is still the bucket where the old ones can’t be looked for', async () => {
    const bucket = { indexedDB: {} };
    const { indexedDB } = browser([DB_NAME], async () => bucket);
    indexedDB.databases = () => Promise.reject(new Error('no'));
    expect(await mapsStorage()).toBe(bucket.indexedDB);
    await settle();
  });
});
