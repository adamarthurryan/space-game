/** What the ground can be; `SurfaceLayers.unit` holds an index into this list. */

/** The steps that draw each kind of world add theirs at the end, so that no index moves. */
export const UNITS = [
  'bare-rock',
  'lava',
  'regolith',
  'water',
  'water-ice',
  'salt',
  'sulfur',
  'tholin',
  /** Frozen nitrogen, methane or carbon dioxide. */
  'volatile-ice',
] as const;
export type SurfaceUnit = (typeof UNITS)[number];

/** Each unit's index. */
export const UNIT = Object.fromEntries(UNITS.map((u, k) => [u, k])) as Record<SurfaceUnit, number>;
