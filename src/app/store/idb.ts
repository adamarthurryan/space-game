/** IndexedDB's requests and transactions as promises, for the saves (`saveDb.ts`) and the maps (`surfaceDb.ts`). */

/** A request's result as a promise. */
export function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

/**
 * A transaction's completion as a promise. A failed one always ends in an abort, and only then does its `error` say
 * why: at the error event before it, it is still null.
 */
export function complete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Whether a write failed because the browser gives this site no more room. */
export const isFull = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'name' in e && e.name === 'QuotaExceededError';
