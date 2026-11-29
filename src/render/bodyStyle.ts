import type { Body, BodyClass } from '../sim/body';

/**
 * How a body is drawn. Its markers, orbit line, label and SOI ring take one colour per class
 * (S8b-9 in planning/sprint-8b.md); its sphere takes its own surface colour (S8b-10).
 */
export interface BodyStyle {
  /** CSS colour of the marker, orbit line, label and SOI ring: one per class (S8b-9). */
  color: string;
  /** Marker diameter, CSS px. */
  markerPx: number;
  surface: BodySurface;
}

/** The sphere's look (S8b-10). */
export interface BodySurface {
  /** CSS colour: the flat sphere before a texture loads, and a generic texture's tint. */
  tint: string;
  /** The body's own map, relative to the app's base URL (S8b-2), if it has one. */
  texture?: string;
}

/** Bodies with a map of their own in public/textures/bodies (S8b-1). */
const TEXTURED_IDS: ReadonlySet<string> = new Set([
  'sun',
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'moon',
  'phobos',
  'deimos',
  'io',
  'europa',
  'ganymede',
  'callisto',
  'mimas',
  'enceladus',
  'tethys',
  'dione',
  'rhea',
  'titan',
  'iapetus',
  'miranda',
  'ariel',
  'umbriel',
  'titania',
  'oberon',
  'triton',
  'charon',
]);

/** Marker diameters (S2-7). */
export const MARKER_PX = { major: 6, minor: 4 } as const;

/** One colour per class (S8b-9): muted, so ships' vivid colours stand out. */
export const CLASS_COLORS: Readonly<Record<BodyClass, string>> = {
  star: '#fff4d6',
  planet: '#c8b48c',
  'dwarf-planet': '#8e9aa8',
  moon: '#8e9aa8',
};

/** The real system's bodies' surface colours, by ID. */
const TINTS_BY_ID: Readonly<Record<string, string>> = {
  sun: '#fff4d6',
  mercury: '#9c9389',
  venus: '#e8d3a2',
  earth: '#4f7fc4',
  mars: '#c1643e',
  jupiter: '#d4b08c',
  saturn: '#e3cf9b',
  uranus: '#a6dbe0',
  neptune: '#5b7fde',
  pluto: '#cbb8a2',
  moon: '#b5b2ad',
  io: '#e6d36a',
  europa: '#cdbfa6',
  ganymede: '#a99f92',
  callisto: '#7d7268',
  titan: '#d9a65a',
  triton: '#c9c3c0',
  charon: '#9e9690',
};

/** Surface fallbacks by class, so a fictional system needs no entries. */
const TINTS_BY_CLASS: Readonly<Record<BodyClass, string>> = {
  star: '#fff4d6',
  planet: '#b0a89c',
  'dwarf-planet': '#bba996',
  moon: '#a8a39c',
};

export function bodyStyle(body: Body): BodyStyle {
  return {
    color: CLASS_COLORS[body.class],
    markerPx: body.major ? MARKER_PX.major : MARKER_PX.minor,
    surface: {
      tint: TINTS_BY_ID[body.id] ?? TINTS_BY_CLASS[body.class],
      ...(TEXTURED_IDS.has(body.id) ? { texture: `textures/bodies/${body.id}.webp` } : {}),
    },
  };
}
