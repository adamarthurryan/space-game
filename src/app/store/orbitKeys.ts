/**
 * Held arrow keys, which orbit the camera as a drag does (S8b-17 to S8b-19 in
 * planning/archive/sprint-8b.md). A plain module-level object, not reactive: a held key is transient
 * input, not view state, as camera motion is kept out of zustand (decision 85). `useMapKeys`
 * writes it, and the camera stage reads it every frame.
 */

/** Orbit rate while an arrow is held, rad/s: a drag of 240 px/s (S8b-17). */
export const ARROW_ORBIT_RATE = 1.2;
/** Shift slows it, as Shift is finer elsewhere. */
export const ARROW_FINE_FACTOR = 0.25;

export const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;
export type ArrowKey = (typeof ARROW_KEYS)[number];

export function isArrowKey(key: string): key is ArrowKey {
  return (ARROW_KEYS as readonly string[]).includes(key);
}

const held = new Set<ArrowKey>();
let fine = false;

export function pressArrow(key: ArrowKey, shift: boolean): void {
  held.add(key);
  fine = shift;
}

export function releaseArrow(key: ArrowKey): void {
  held.delete(key);
}

/** Shift pressed or released while arrows are held. */
export function setArrowFine(shift: boolean): void {
  fine = shift;
}

export function clearArrows(): void {
  held.clear();
  fine = false;
}

/**
 * The drag the held arrows stand for, in rad/s along screen x and y: Left is a drag to the left,
 * Up a drag upwards. Zero when none is held.
 */
export function arrowDrag(): { x: number; y: number } {
  const rate = ARROW_ORBIT_RATE * (fine ? ARROW_FINE_FACTOR : 1);
  const x = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
  const y = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0);
  return { x: x * rate, y: y * rate };
}
