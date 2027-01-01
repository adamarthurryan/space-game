/**
 * Asks the browser to keep the saves when the disk runs low (sprint 16e, look 1). Unasked, it may then clear a site's
 * whole storage. Firefox shows the player a question; Chromium browsers and Safari decide by themselves, by how much
 * the site is used (MDN, "Storage quotas and eviction criteria"). So it is asked when the player saves, not when the
 * page loads.
 *
 * In Chromium browsers it covers the default storage only, where the saves are. The maps have a bucket of their own
 * (`surfaceDb.ts`), which may still be cleared.
 */

/** When it was last asked, ms of wall time, in localStorage. */
export const ASKED_KEY = 'space-game.asked-to-keep-saves';
/** ms. Not asked again before this, whatever the answer was: a browser that decides by itself may come to agree. */
export const ASK_AGAIN_MS = 30 * 24 * 3600 * 1000;

/** Asks, unless the saves are kept already or it was asked lately. Never rejects, and nothing depends on it. */
export async function askToKeepSaves(): Promise<void> {
  try {
    const { storage } = navigator;
    if (await storage.persisted()) return;
    const asked = Number(localStorage.getItem(ASKED_KEY));
    // A date to come is from a clock that was wrong.
    if (asked <= Date.now() && Date.now() - asked < ASK_AGAIN_MS) return;
    // Before the answer, which may never come. Where no note can be made, it isn't asked, as it would be each time.
    localStorage.setItem(ASKED_KEY, String(Date.now()));
    await storage.persist();
  } catch {
    // No such API, or not for this page (it needs https): the saves are kept as long as the browser likes.
  }
}
