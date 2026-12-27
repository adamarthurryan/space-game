/**
 * Where things go in the system browser (S14-31, S14-35 in planning/sprint-14.md): which rows of
 * the table are drawn, and the diagram's scale. Pure.
 */

/** px; the table's rows are all this tall, so the rows in view follow from the scroll alone. */
export const ROW_HEIGHT = 28;
/** Rows drawn beyond each end of the view, so a scroll doesn't uncover blank ones. */
export const OVERSCAN = 5;

/** The rows to draw, [first, end), for a view of `height` px scrolled to `scrollTop`. */
export function rowWindow(
  scrollTop: number,
  height: number,
  count: number,
): { first: number; end: number } {
  const top = Math.floor(Math.max(scrollTop, 0) / ROW_HEIGHT);
  const bottom = Math.ceil((Math.max(scrollTop, 0) + height) / ROW_HEIGHT);
  return {
    first: Math.min(Math.max(top - OVERSCAN, 0), count),
    end: Math.min(bottom + OVERSCAN, count),
  };
}

/** The scroll that brings row `index` fully into view, or the current one if it already is. */
export function scrollToRow(index: number, scrollTop: number, height: number): number {
  const top = index * ROW_HEIGHT;
  if (top < scrollTop) return top;
  const least = top + ROW_HEIGHT - height;
  return least > scrollTop ? least : scrollTop;
}

/** AU: the diagram's ends and its marks, the same for every system (S14-35). */
export const DIAGRAM_MARKS: readonly number[] = [0.01, 0.1, 1, 10, 100];
/** Room at each end, so that a dot or a label at 0.01 or 100 AU isn't cut, % of the width. */
const MARGIN = 5;

/** A distance's place across the diagram, % of its width. Beyond the ends it stays at the end. */
export function diagramX(au: number): number {
  const share = (Math.log10(Math.max(au, 1e-9)) + 2) / 4;
  return MARGIN + (100 - 2 * MARGIN) * Math.min(Math.max(share, 0), 1);
}

/** Earth masses: the belts drawn faintest and strongest (S16b-29). */
const BELT_MASSES = [1e-7, 1] as const;

/**
 * How opaque a belt's band is, by the logarithm of its mass in Earth masses: 0.25 to 0.85. A belt
 * with no population is the faintest.
 */
export function beltOpacity(earthMasses: number | null): number {
  const [least, most] = BELT_MASSES.map(Math.log10) as [number, number];
  const share =
    earthMasses === null ? 0 : (Math.log10(Math.max(earthMasses, 1e-99)) - least) / (most - least);
  return 0.25 + 0.6 * Math.min(Math.max(share, 0), 1);
}

/** The main star's half disc at the diagram's left edge, px (S16b-29): larger when evolved. */
export const STAR_RADIUS = { 'main-sequence': 3, subgiant: 5, 'red-giant': 8 } as const;

/** A planet's dot, px, from its radius in Earth radii: 2 for Earth, 6.6 for Jupiter. */
export const dotRadius = (earthRadii: number) =>
  Math.min(Math.max(2 * Math.sqrt(earthRadii), 1.25), 7);
