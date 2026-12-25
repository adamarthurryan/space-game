/**
 * Sticky section titles (S12-7, S12-8 in planning/archive/sprint-12.md): every section header of an
 * inspector tab sticks to the top of the scroll pane, stacked under the headers above it, or to
 * the bottom, stacked above those after it. Header `index` of `n` sticks `index × headerH` below
 * the pane's top and `(n − 1 − index) × headerH` above its bottom. These helpers read, at click
 * time, whether a header is stuck, and where to scroll to show its section.
 */

/** A vertical extent on screen, in CSS pixels (a `DOMRect`'s top and bottom). */
export interface Extent {
  top: number;
  bottom: number;
}

/** How far a header may be from its stuck place and still count as stuck, in CSS pixels. */
const SLACK = 1;

/**
 * Whether header `index` of `n` is stuck to the pane's top or bottom, or in its place (null),
 * from its position against the pane's visible extent (S12-8). A header sits at or above its top
 * slot only when stuck there, at or below its bottom slot only when stuck there.
 */
export function stuckSide(
  header: Extent,
  pane: Extent,
  index: number,
  n: number,
  headerH: number,
): 'top' | 'bottom' | null {
  if (header.top <= pane.top + index * headerH + SLACK) return 'top';
  if (header.bottom >= pane.bottom - (n - 1 - index) * headerH - SLACK) return 'bottom';
  return null;
}

/**
 * The pane's `scrollTop` that puts header `index` in its own place right under the `index`
 * headers stuck above it, so its section shows below them (S12-8). `anchorTop` is where the
 * header's unstuck place is on screen now (a zero-height mark just before it), `paneTop` the
 * pane's visible top. Never negative; the browser clamps the far end.
 */
export function scrollTargetFor(
  scrollTop: number,
  anchorTop: number,
  paneTop: number,
  index: number,
  headerH: number,
): number {
  return Math.max(0, scrollTop + anchorTop - (paneTop + index * headerH));
}
