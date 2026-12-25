import { useSyncExternalStore } from 'react';

/**
 * Full screen (S12-29 in planning/archive/sprint-12.md): the ⛶ button and Z toggle fullscreen on the
 * document. The state follows `fullscreenchange`, so the browser's own Esc or F11 keep the button
 * right. Where the Fullscreen API is missing, or a request was refused, the button is disabled
 * with the reason as its title.
 */

/** The parts of `Document` full screen uses, so tests can pass a fake. */
export interface FullscreenDoc {
  fullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  documentElement: { requestFullscreen?: () => Promise<void> };
  exitFullscreen?: () => Promise<void>;
  addEventListener(type: 'fullscreenchange', fn: () => void): void;
  removeEventListener(type: 'fullscreenchange', fn: () => void): void;
}

export const FULLSCREEN_MISSING = "This browser doesn't offer full screen";
export const FULLSCREEN_BLOCKED = 'Full screen is not allowed here';

/** Why full screen can't be used, or null: the API is missing or turned off for the page. */
export function fullscreenUnavailable(doc: FullscreenDoc): string | null {
  if (typeof doc.documentElement.requestFullscreen !== 'function') return FULLSCREEN_MISSING;
  if (doc.fullscreenEnabled === false) return FULLSCREEN_BLOCKED;
  return null;
}

/** Whether the document is in full screen. */
export const isFullscreen = (doc: FullscreenDoc): boolean => !!doc.fullscreenElement;

/** A request the browser refused, kept so the button can say why (S12-29). */
let refusal: string | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

/**
 * Enters full screen, or leaves it. Resolves to the reason it failed, or null; a refused request
 * is remembered and disables the button.
 */
export async function toggleFullscreen(doc: FullscreenDoc = document): Promise<string | null> {
  const unavailable = fullscreenUnavailable(doc);
  if (unavailable) return unavailable;
  try {
    if (isFullscreen(doc)) await doc.exitFullscreen?.();
    else await doc.documentElement.requestFullscreen?.();
    return null;
  } catch (err) {
    refusal =
      err instanceof Error && err.message
        ? `Full screen refused: ${err.message}`
        : FULLSCREEN_BLOCKED;
    notify();
    return refusal;
  }
}

/** Clears a remembered refusal (tests). */
export function resetFullscreenRefusal(): void {
  refusal = null;
  notify();
}

export interface FullscreenState {
  active: boolean;
  /** Why the button is disabled, or null. */
  unavailable: string | null;
}

/** The full-screen state, following `fullscreenchange` and refusals. */
export function useFullscreen(doc: FullscreenDoc = document): FullscreenState {
  const active = useSyncExternalStore(
    (fn) => {
      doc.addEventListener('fullscreenchange', fn);
      return () => doc.removeEventListener('fullscreenchange', fn);
    },
    () => isFullscreen(doc),
  );
  const refused = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => refusal,
  );
  return { active, unavailable: fullscreenUnavailable(doc) ?? refused };
}
