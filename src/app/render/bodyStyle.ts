import { G } from '../../foundation/math/units';
import type { Body, BodyClass } from '../../model/system/body';

/**
 * How a body is drawn. Its markers, orbit line, label and SOI ring take one colour per class
 * (S8b-9 in planning/archive/sprint-8b.md); its sphere takes its own surface colour (S8b-10).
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
  /** The generic look used when it has no map of its own, tinted with `tint` (S8b-8). */
  generic: GenericLook;
  /** City lights on the night side, an emissive map (S8b-7). */
  night?: string;
  /** A cloud shell's alpha map (S8b-7). */
  clouds?: string;
}

/** The map's background, behind every body (`--color-map-bg` in ui/theme.css, S10-26). */
export const MAP_BACKGROUND = '#05060a';

/** The five generic maps, in public/textures/generic (S8b-8). */
export type GenericLook = 'rocky' | 'cratered' | 'icy' | 'gas-giant' | 'ice-giant';

const EARTH_MASS_KG = 5.972e24;
/** Planets above this many Earth masses are gas giants, and from 5 up to it ice giants. */
export const GAS_GIANT_EARTH_MASSES = 50;
export const ICE_GIANT_EARTH_MASSES = 5;
/** Bodies less dense than this are icy, kg/m³. */
export const ICY_DENSITY = 2000;

/**
 * A body's generic look, from its class, mass and density (S8b-8): a giant by mass, else icy by
 * density, else cratered for a moon or dwarf planet and rocky for a planet.
 */
export function genericLook(body: Body): GenericLook {
  const mass = body.mu / G;
  if (body.class === 'planet' && mass > GAS_GIANT_EARTH_MASSES * EARTH_MASS_KG) return 'gas-giant';
  if (body.class === 'planet' && mass >= ICE_GIANT_EARTH_MASSES * EARTH_MASS_KG) return 'ice-giant';
  // kg per km³ to kg per m³.
  const density = (mass / ((4 / 3) * Math.PI * body.radius ** 3)) * 1e-9;
  if (density < ICY_DENSITY) return 'icy';
  return body.class === 'planet' ? 'rocky' : 'cratered';
}

/** The generic map's URL. */
export const genericTexture = (look: GenericLook): string => `textures/generic/${look}.webp`;

/** A ring system in the body's equatorial plane (S8b-6). */
export interface RingStyle {
  /** Inner and outer radius of the strip's ends, km from the centre. */
  inner: number;
  outer: number;
  /** A 1D radial strip with alpha, inner edge on the left. */
  texture: string;
}

/**
 * Rings, by body ID: render-only, since nothing in the sim uses them (S8b-6). Saturn's strip is
 * calibrated on the Cassini Division and the A and B rings' edges (scripts/textures/README.md).
 */
export const RINGS_BY_ID: Readonly<Record<string, RingStyle>> = {
  saturn: { inner: 70_700, outer: 141_100, texture: 'textures/bodies/saturn-rings.png' },
};

/** An atmosphere's glow and haze (S8b-20). */
export interface AtmosphereStyle {
  /** CSS colour. */
  color: string;
  /** Strength of the limb glow, 0–1. */
  rim: number;
  /** Sharpness of the limb glow: the exponent of 1 − |N·V|. */
  power: number;
  /** A tint over the whole disc, 0–1. */
  haze: number;
  /** Shell radius over the body's radius. */
  scale: number;
}

/** The shell is at least this far above the surface, over the radius (S8b-20). */
export const ATMO_MIN_FRACTION = 0.015;
/** And at most this far, so Titan's 600 km (23% of its radius) stays a halo, not a band. */
export const ATMO_MAX_FRACTION = 0.06;

type AtmosphereLook = Omit<AtmosphereStyle, 'scale'>;

/** Each real atmosphere's look (S8b-20), tuned by eye. */
const ATMOSPHERES_BY_ID: Readonly<Record<string, AtmosphereLook>> = {
  earth: { color: '#7fb2ff', rim: 1, power: 3, haze: 0 },
  mars: { color: '#e3a58e', rim: 0.45, power: 4, haze: 0 },
  venus: { color: '#f4e4b4', rim: 0.8, power: 2.5, haze: 0.12 },
  titan: { color: '#d98f35', rim: 0.9, power: 2, haze: 0.6 },
  jupiter: { color: '#ead0a8', rim: 0.35, power: 4, haze: 0 },
  saturn: { color: '#f0dfb2', rim: 0.35, power: 4, haze: 0 },
  uranus: { color: '#a6e8ee', rim: 0.4, power: 3, haze: 0.05 },
  neptune: { color: '#7a9cff', rim: 0.4, power: 3, haze: 0.05 },
};

/**
 * A body's atmosphere shell, or null if it has none (`atmosphereHeight` 0) (S8b-20). The shell is
 * `atmosphereHeight` above the surface, clamped to ATMO_MIN_FRACTION and ATMO_MAX_FRACTION of the
 * radius, so a giant's shows and Titan's stays a halo.
 */
export function atmosphereStyle(body: Body): AtmosphereStyle | null {
  if (!(body.atmosphereHeight > 0) || body.class === 'star') return null;
  // Without an entry (a fictional body): a giant's rim in its own colour, else a pale blue one.
  const giant = ['gas-giant', 'ice-giant'].includes(genericLook(body));
  const look = ATMOSPHERES_BY_ID[body.id] ?? {
    color: giant ? (TINTS_BY_ID[body.id] ?? TINTS_BY_CLASS[body.class]) : '#bcd4ff',
    rim: 0.4,
    power: 3,
    haze: 0,
  };
  const height = Math.min(
    Math.max(body.atmosphereHeight, ATMO_MIN_FRACTION * body.radius),
    ATMO_MAX_FRACTION * body.radius,
  );
  return { ...look, scale: 1 + height / body.radius };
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
  asteroid: '#8e9aa8',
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
  asteroid: '#8f8a80',
};

export function bodyStyle(body: Body): BodyStyle {
  return {
    color: CLASS_COLORS[body.class],
    markerPx: body.major ? MARKER_PX.major : MARKER_PX.minor,
    surface: {
      tint: TINTS_BY_ID[body.id] ?? TINTS_BY_CLASS[body.class],
      generic: genericLook(body),
      ...(TEXTURED_IDS.has(body.id) ? { texture: `textures/bodies/${body.id}.webp` } : {}),
      ...(body.id === 'earth'
        ? { night: 'textures/bodies/earth-night.webp', clouds: 'textures/bodies/earth-clouds.webp' }
        : {}),
    },
  };
}
