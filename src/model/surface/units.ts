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
  /** Weathered ground under air: dry sand and dust, to wet loam and clay by its `mix`. */
  'soil',
  /** Frozen sea: thick and snowy, to thin and dark by its `mix`. */
  'sea-ice',
  /** A giant's cloud tops, or its clear gas: high bright zones to deep dark belts by its `mix`. */
  'cloud-tops',
  /** A giant's great storm. */
  'storm',
  /** Gas on a giant's day side hot enough to shine. */
  'glowing-gas',
] as const;
export type SurfaceUnit = (typeof UNITS)[number];

/** Each unit's index. */
export const UNIT = Object.fromEntries(UNITS.map((u, k) => [u, k])) as Record<SurfaceUnit, number>;
