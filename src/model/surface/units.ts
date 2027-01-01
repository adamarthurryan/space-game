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
  /** Lava so new that nothing has dulled it: grey-black, to glassy black by its `mix`. */
  'new-lava',
  /** What volcanoes threw out: grey, to black by its `mix`. */
  'ash',
  /** The bed of a sea that has gone: pale clay and carbonate, to stained and dusty by its `mix`. */
  'sea-bed',
  /** Sand that wind has gathered: quartz, to ground-up lava by its `mix`. */
  'dunes',
  /** The skin of a molten world: old grey plates, to new black ones by its `mix`. */
  'crust',
  /** Molten rock. It shines by its own heat (`heat.ts`), and sends back little light. */
  'melt',
  /** What grows on land: thin grass and scrub, to closed forest by its `mix`. */
  'plants',
  /** What drifts in a living sea: milky turquoise blooms, to deep green by its `mix`. */
  'plankton',
  /** Ice new since craters could mark it: white frost, to coarse, clear blue ice by its `mix`. */
  'new-ice',
  /** Ice that brine has come up through: pale, to the red-brown of old salts by its `mix`. */
  'brine-ice',
  /** Dark dust and tar that lie over other ground: brown, to nearly black by its `mix`. */
  'dark-dust',
  /** Snow that lies all year on mountains, apart from the facts' ice: clean, to thin and dirty by its `mix`. */
  'snow',
  /** Light crust that floated up on a sea of molten rock: nearly all pale feldspar, to mixed with darker rock by its `mix`. */
  'pale-crust',
] as const;
export type SurfaceUnit = (typeof UNITS)[number];

/** Each unit's index. */
export const UNIT = Object.fromEntries(UNITS.map((u, k) => [u, k])) as Record<SurfaceUnit, number>;
