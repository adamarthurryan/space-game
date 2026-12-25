import { G } from '../../foundation/math/units';
import { bodyDensity, type Body, type BodyClass } from '../../model/system/body';
import type { PlanetLook } from './planetLooks';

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
  /**
   * A borrowed `texture` (a generated star's, S13-29) is drawn `desaturate` (0–1) of the way to
   * grey, then multiplied by `mapColor`. A body's own map is drawn as it is.
   */
  mapColor?: readonly [number, number, number];
  desaturate?: number;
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
  if (bodyDensity(body) < ICY_DENSITY) return 'icy';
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
export function atmosphereStyle(body: Body, planet?: PlanetLook): AtmosphereStyle | null {
  if (!(body.atmosphereHeight > 0) || body.class === 'star') return null;
  // Without an entry (a fictional body): a giant's rim in its own colour, else a pale blue one.
  const giant = ['gas-giant', 'ice-giant'].includes(planet?.kind ?? genericLook(body));
  const look = ATMOSPHERES_BY_ID[body.id] ?? {
    color: giant ? bodyStyle(body, planet).surface.tint : '#bcd4ff',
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

/** A body's marker diameter alone, for the per-frame paths (`bodyStyle` allocates). */
export const markerPx = (body: Body): number => (body.major ? MARKER_PX.major : MARKER_PX.minor);

/** One colour per class (S8b-9): muted, so ships' vivid colours stand out. */
export const CLASS_COLORS: Readonly<Record<BodyClass, string>> = {
  star: '#fff4d6',
  planet: '#c8b48c',
  'dwarf-planet': '#8e9aa8',
  moon: '#8e9aa8',
  asteroid: '#8e9aa8',
  comet: '#8e9aa8',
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
  comet: '#b4bcc2',
};

/**
 * A body's style. A star is coloured by its temperature (S13-29 in planning/sprint-13.md), and
 * one without a map of its own borrows the Sun's, tinted. A generated planet's `planet` look
 * (`planetLooks`) gives its generic look and tint; a generated moon's or small body's tint is
 * from its density (S14-26 in planning/sprint-14.md).
 */
export function bodyStyle(body: Body, planet?: PlanetLook): BodyStyle {
  const star = body.star ? starColor(body.star.temperature) : undefined;
  const own = TEXTURED_IDS.has(body.id);
  return {
    color: star ?? CLASS_COLORS[body.class],
    markerPx: markerPx(body),
    surface: {
      tint:
        star ??
        (planet
          ? planetTint(planet, body.id)
          : isGeneratedSmall(body)
            ? smallBodyTint(bodyDensity(body), body.id)
            : (TINTS_BY_ID[body.id] ?? TINTS_BY_CLASS[body.class])),
      generic: planet ? planetGeneric(planet, body) : genericLook(body),
      ...(own ? { texture: `textures/bodies/${body.id}.webp` } : {}),
      ...(!own && body.star ? { texture: SUN_TEXTURE, ...starMap(body.star.temperature) } : {}),
      ...(body.id === 'earth'
        ? { night: 'textures/bodies/earth-night.webp', clouds: 'textures/bodies/earth-clouds.webp' }
        : {}),
    },
  };
}

// ---- Stars and generated planets (S13-29 in planning/sprint-13.md) ------------------------------

/** The Sun's map, which other stars borrow, tinted. */
const SUN_TEXTURE = 'textures/bodies/sun.webp';
/** The temperature at which a star takes the Sun's colour, K. */
export const SUN_TEMPERATURE = 5772;
/**
 * The star's colour is the Sun's, times its blackbody colour over the Sun's raised to this power:
 * above 1 the differences are stronger than true, so a red dwarf reads as red on the map.
 */
const STAR_CONTRAST = 1.4;
/** The Sun's map borrowed by another star is multiplied by this power of `starRatio`… */
const STAR_MAP_CONTRAST = 2.5;
/** …and for a hotter star, turned grey (whiter) by this much per kelvin, up to the maximum. */
const STAR_MAP_WHITENING = 0.6 / 1000;
export const STAR_MAP_MAX_WHITENING = 0.6;

/**
 * How a generated star draws the Sun's map (S13-29): as the Sun at the Sun's temperature, redder
 * by its colour below, whiter above (the map is orange throughout, so a tint alone can't whiten).
 */
export function starMap(temperature: number): { mapColor: Rgb; desaturate: number } {
  const desaturate = Math.min(
    Math.max((temperature - SUN_TEMPERATURE) * STAR_MAP_WHITENING, 0),
    STAR_MAP_MAX_WHITENING,
  );
  return { mapColor: starRatio(temperature, STAR_MAP_CONTRAST), desaturate };
}
/** The star's light on its planets mixes this much of its colour (over the Sun's) with white. */
const STAR_LIGHT_MIX = 0.5;

type Rgb = [number, number, number];

/** A blackbody's colour at this temperature, 0–1 per channel (after Tanner Helland's fit). */
export function blackbody(temperature: number): Rgb {
  const t = Math.min(Math.max(temperature, 1000), 40000) / 100;
  const clamp = (x: number) => Math.min(Math.max(x / 255, 0), 1);
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g =
    t <= 66
      ? 99.4708025861 * Math.log(t) - 161.1195681661
      : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(r), clamp(g), clamp(b)];
}

/** The ratio of a star's blackbody colour to the Sun's, raised to `power`, red channel 1. */
function starRatio(temperature: number, power: number): Rgb {
  const bb = blackbody(temperature);
  const sun = blackbody(SUN_TEMPERATURE);
  const ratio = bb.map((c, i) => (c / sun[i]!) ** power);
  return ratio.map((c) => c / ratio[0]!) as Rgb;
}

const normalise = (c: Rgb): Rgb => {
  const max = Math.max(...c);
  return c.map((x) => x / max) as Rgb;
};

/** A star's colour by its temperature: the Sun's own `#fff4d6` at the Sun's temperature. */
export function starColor(temperature: number): string {
  const sun = hexToRgb(TINTS_BY_ID['sun']!);
  const ratio = starRatio(temperature, STAR_CONTRAST);
  return rgbToHex(normalise(sun.map((c, i) => c * ratio[i]!) as Rgb));
}

/** The colour of a star's light on its planets: white for the Sun, warmer for cooler stars. */
export function starLight(temperature: number): string {
  const ratio = normalise(starRatio(temperature, 1));
  return rgbToHex(ratio.map((c) => 1 - STAR_LIGHT_MIX + STAR_LIGHT_MIX * c) as Rgb);
}

/** Surface colours by kind, at equilibrium temperatures (K) between which they are blended. */
const PLANET_TINTS: Readonly<Record<PlanetLook['kind'], readonly [number, string][]>> = {
  // Grey when cold, tan when temperate, rust then dark and scorched when hot.
  rocky: [
    [120, '#8f8a86'],
    [250, '#9c9389'],
    [320, '#a8916f'],
    [550, '#b0754f'],
    [900, '#8a5a46'],
    [1300, '#6e4a40'],
  ],
  // Frost white when cold; when warm the ice has thawed into a blue ocean, and when hot it is a
  // pale steam haze.
  icy: [
    [50, '#e6edf2'],
    [130, '#cfd9df'],
    [175, '#b9c6c6'],
    [240, '#7ea9c6'],
    [320, '#4f84b6'],
    [500, '#b9c3cc'],
    [900, '#d4c9b2'],
  ],
  // Neptune blue when cold, Uranus cyan, then paler.
  'ice-giant': [
    [35, '#5b7fde'],
    [65, '#7ea9e3'],
    [95, '#a6dbe0'],
    [150, '#bfe2cf'],
  ],
  // A sub-Neptune (from sprint 15): the ice giant's colours, greyer (S15-34).
  'sub-neptune': [
    [35, '#6f80a8'],
    [95, '#93a9bd'],
    [400, '#a9b6c0'],
  ],
  // Saturn's pale gold when cold, Jupiter's tan, then darker and duller when hot.
  'gas-giant': [
    [70, '#e3cf9b'],
    [130, '#d4b08c'],
    [350, '#c79c74'],
    [800, '#a98a72'],
    [1300, '#74625e'],
  ],
};

/** The largest change of hue between two bodies of a kind and temperature, degrees. */
const TINT_HUE_SPREAD = 10;
/** And of lightness, as a fraction. */
const TINT_LIGHTNESS_SPREAD = 0.08;

/**
 * A generated planet's surface tint (S13-29): blended from its kind's colours by temperature,
 * then varied a little by a hash of its ID, so neighbours of one kind differ.
 */
export function planetTint(look: PlanetLook, id: string): string {
  return varied(blendStops(PLANET_TINTS[look.kind], look.temperature), id);
}

/**
 * A generated moon's, asteroid's, dwarf planet's or comet's surface colours by density, kg/m³
 * (S14-26): pale for ice, dark for rock. Dirty ice (half rock) is about 1 500; a minor body is a
 * fifth hollow (S14-21), so its rock is about 2 600.
 */
const SMALL_BODY_TINTS: readonly (readonly [number, string])[] = [
  [1000, '#e4eaee'],
  [1500, '#c3c4c2'],
  [2000, '#a39c92'],
  [2700, '#8b8177'],
  [3500, '#7c736b'],
];

/** Whether a body is a generated moon or small body: not a planet, whose tint is by kind. */
const isGeneratedSmall = (body: Body) =>
  body.class !== 'star' && body.class !== 'planet' && body.id.startsWith('gen-');

/** A generated moon's or small body's surface tint (S14-26), varied a little by its ID. */
export const smallBodyTint = (density: number, id: string): string =>
  varied(blendStops(SMALL_BODY_TINTS, density), id);

/** The colour at `x` between the stops (ascending); the end stops' beyond them. */
function blendStops(stops: readonly (readonly [number, string])[], x: number): Rgb {
  let rgb = hexToRgb(stops[0]![1]);
  for (let k = 1; k < stops.length; k++) {
    const [t0, c0] = stops[k - 1]!;
    const [t1, c1] = stops[k]!;
    if (x <= t0) break;
    const f = Math.min((x - t0) / (t1 - t0), 1);
    const a = hexToRgb(c0);
    const b = hexToRgb(c1);
    rgb = a.map((x, i) => x + (b[i]! - x) * f) as Rgb;
  }
  return rgb;
}

/** A colour varied a little in hue and lightness by a hash of the body's ID. */
function varied(rgb: Rgb, id: string): string {
  const h = hashId(id);
  const [hue, sat, light] = rgbToHsl(rgb);
  const dh = ((h & 0xffff) / 0xffff - 0.5) * 2 * TINT_HUE_SPREAD;
  const dl = (((h >>> 16) & 0xffff) / 0xffff - 0.5) * 2 * TINT_LIGHTNESS_SPREAD;
  return rgbToHex(
    hslToRgb((hue + dh / 360 + 1) % 1, sat, Math.min(Math.max(light * (1 + dl), 0), 1)),
  );
}

/** Rocky planets below this many Earth masses without an atmosphere look cratered. */
const CRATERED_EARTH_MASSES = 0.2;

/** A generated planet's generic look (S13-29): its kind, and small airless rocks cratered. */
export function planetGeneric(look: PlanetLook, body: Body): GenericLook {
  if (look.kind === 'sub-neptune') return 'ice-giant';
  if (look.kind !== 'rocky') return look.kind;
  const small = body.mu / G < CRATERED_EARTH_MASSES * EARTH_MASS_KG;
  return small && body.atmosphereHeight === 0 ? 'cratered' : 'rocky';
}

/**
 * FNV-1a, 32 bits, then mixed (MurmurHash3's finaliser): alone, FNV gives IDs that differ in
 * their last character almost the same high bits, so `gen-a1` and `gen-a2` would look alike.
 */
function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function rgbToHex(c: Rgb): string {
  const byte = (x: number) =>
    Math.round(Math.min(Math.max(x, 0), 1) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${c.map(byte).join('')}`;
}

function rgbToHsl([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const u = (t + 1) % 1;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
}
