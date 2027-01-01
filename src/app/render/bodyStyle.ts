import { Color } from 'three';
import { G } from '../../foundation/math/units';
import type { SurfaceInput } from '../../model/surface/input';
import type { Sky } from '../../model/surface/clouds';
import { PALETTE, srgbByte } from '../../model/surface/palette';
import type { Makeup } from '../../model/surface/makeup';
import {
  AIR_SHOWN,
  airLight,
  airThrough,
  clearAir,
  CLOUD_TOPS,
  looseGround,
  overLand,
  overSea,
  type BodyLight,
  type DrawnAir,
} from './bodyLight';
import type { Haze, Limb } from './haze';
import { OZONE, type Twilight } from './twilight';
import { airHeight, realSmog } from '../../model/surface/airHeight';
import { meanTint } from '../../model/surface/tint';
import {
  bodyDensity,
  type AtmosphereGas,
  type Body,
  type BodyClass,
  type BodySystem,
  type WorldFacts,
} from '../../model/system/body';
import { hasShape } from '../../model/system/shape';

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
   * grey, then multiplied by `mapColor`. A body's own map is drawn as it is. A generic map in
   * colour (`COLOUR_LOOKS`, S15-34) is multiplied by `mapColor` instead of `tint`, which is then
   * only the flat sphere's colour before the map loads.
   */
  mapColor?: readonly [number, number, number];
  desaturate?: number;
  /** The generic look used when it has no map of its own, tinted with `tint` (S8b-8). */
  generic: GenericLook;
  /** A minor body without a map of its own: no map at all, `tint` alone, on its own shape (`minorBody.ts`). */
  plain?: boolean;
  /** City lights on the night side, an emissive map (S8b-7). */
  night?: string;
  /** A cloud shell's alpha map (S8b-7). */
  clouds?: string;
}

/** The map's background, behind every body (`--color-map-bg` in ui/theme.css, S10-26). */
export const MAP_BACKGROUND = '#05060a';

/**
 * The generic maps, in public/textures/generic: sprint 8b's five (S8b-8), and sprint 15's six made
 * by scripts/textures/generic.py for generated surfaces (S15-34), with sprint 16c's old ice (dark,
 * cratered ice, darker than the others; 16d's surfaces replace it).
 */
export type GenericLook =
  | 'rocky'
  | 'cratered'
  | 'icy'
  | 'gas-giant'
  | 'ice-giant'
  | 'ocean'
  | 'continental'
  | 'desert'
  | 'volcanic'
  | 'lava'
  | 'banded'
  | 'old-ice';

/** The generic maps drawn in their own colours, under a near-white `mapColor` (S15-34). */
export const COLOUR_LOOKS: ReadonlySet<GenericLook> = new Set(['ocean', 'continental', 'lava']);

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
 * Ring strips of their own, by body ID, drawn instead of one made from `Body.rings` (S16b-27); the
 * edges are the strip's ends, not the rings' (which are the model's). Saturn's (S8b-6) is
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
  /** How bright a layer of haze stands off its limb, 0 to 1, as Titan's does: none where it doesn't say. */
  layer?: number;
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
 * A body's atmosphere shell, or null if it has none (`atmosphereHeight` 0, or a `world` whose
 * main gas is 'none') (S8b-20, S15-35). The shell is `atmosphereHeight` above the surface, clamped
 * to ATMO_MIN_FRACTION and ATMO_MAX_FRACTION of the radius, so a giant's shows and Titan's stays a
 * halo. A real body has its own look; one with a `world` takes it from its air (`worldAtmosphere`);
 * any other (a fictional body) a giant's rim in its own colour, else a pale blue one. `tint` is the sphere's
 * colour, for a giant's rim: `ownTint` where it wears its own map.
 */
export function atmosphereStyle(
  body: Body,
  tint = bodyStyle(body).surface.tint,
): AtmosphereStyle | null {
  if (!(body.atmosphereHeight > 0) || body.class === 'star') return null;
  if (body.world?.atmosphere.main === 'none') return null;
  const giant = (look: GenericLook) => look === 'gas-giant' || look === 'ice-giant';
  const look = ATMOSPHERES_BY_ID[body.id] ??
    (body.world ? worldAtmosphere(body.world, tint) : undefined) ?? {
      color: giant(genericLook(body)) ? tint : '#bcd4ff',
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

/** The shell's colour by main gas (S15-35). A hydrogen envelope's is its body's own tint. */
export const GAS_COLORS: Readonly<Record<Exclude<AtmosphereGas, 'none'>, string>> = {
  'carbon-dioxide': '#f4e4b4', // pale yellow, Venus's
  nitrogen: '#7fb2ff', // Earth's blue
  methane: '#d98f35', // Titan's orange haze
  hydrogen: '#d8e4ec', // pale
  water: '#e8eef4', // white steam
  'rock-vapour': '#ffb070', // a lava world's glow
};
/** Surface pressures (bar) at which the haze starts, and at which it is thickest. */
const HAZE_FROM_BAR = 10;
const HAZE_FULL_BAR = 100;
/** The haze over the disc in the thickest air: the surface still shows a little. */
const HAZE_MAX = 0.6;
/** A methane atmosphere's haze at any pressure (Titan's smog). */
const METHANE_HAZE = 0.5;

/**
 * The atmosphere's look from its present-day air (S15-35): the main gas's colour, a stronger,
 * softer rim in thicker air, and a haze over the disc from `HAZE_FROM_BAR`, rising with log P
 * to `HAZE_MAX`. A giant or an envelope (no surface pressure) keeps sprint 13's rim in its tint.
 */
export function worldAtmosphere(world: WorldFacts, tint: string): AtmosphereLook | null {
  const { main, pressure } = world.atmosphere;
  if (main === 'none') return null;
  if (pressure === undefined) {
    return { color: tint, rim: 0.4, power: 3, haze: 0 };
  }
  const log = Math.log10(Math.max(pressure, 1e-6));
  const thick = clamp01(
    (log - Math.log10(HAZE_FROM_BAR)) / Math.log10(HAZE_FULL_BAR / HAZE_FROM_BAR),
  );
  return {
    color: GAS_COLORS[main],
    rim: Math.min(Math.max(0.8 + 0.2 * log, 0.35), 1),
    power: pressure < 0.1 ? 4 : pressure < 10 ? 3 : 2.5,
    haze: Math.max(thick * HAZE_MAX, main === 'methane' ? METHANE_HAZE : 0),
  };
}

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/** bar, the real Earth's air: it stores none. */
const EARTH_PRESSURE = 1.01325;

/**
 * The real airless bodies' ground (sprint 16d's step 8): its Bond albedo, as commonly given, and the mean light of its map in
 * public/textures/bodies, measured. The maps are drawn brighter than life or stretched, and how flat a disc looks goes
 * by how dark its ground truly is.
 */
const REAL_GROUND: Readonly<Record<string, { bond: number; map: number }>> = {
  mercury: { bond: 0.09, map: 0.23 },
  moon: { bond: 0.11, map: 0.313 },
  phobos: { bond: 0.03, map: 0.196 },
  deimos: { bond: 0.03, map: 0.26 },
  io: { bond: 0.52, map: 0.373 },
  europa: { bond: 0.68, map: 0.414 },
  ganymede: { bond: 0.35, map: 0.352 },
  callisto: { bond: 0.2, map: 0.255 },
  mimas: { bond: 0.49, map: 0.538 },
  enceladus: { bond: 0.81, map: 0.715 },
  tethys: { bond: 0.67, map: 0.538 },
  dione: { bond: 0.63, map: 0.393 },
  rhea: { bond: 0.48, map: 0.556 },
  iapetus: { bond: 0.25, map: 0.276 },
  miranda: { bond: 0.2, map: 0.213 },
  ariel: { bond: 0.23, map: 0.224 },
  umbriel: { bond: 0.1, map: 0.299 },
  titania: { bond: 0.17, map: 0.361 },
  oberon: { bond: 0.14, map: 0.202 },
  triton: { bond: 0.8, map: 0.182 },
  pluto: { bond: 0.72, map: 0.433 },
  charon: { bond: 0.25, map: 0.199 },
};
/** The same for ground under a generic map, all of which are light, to be tinted; the icy ones are left as bright as drawn. */
const GENERIC_GROUND = { bond: 0.1, map: 0.5 };

/** Every minor body's colour until a later sprint shows what they are made of (sprint 16d's closing changes): a middle grey, … */
export const PLAIN_GREY = '#8c8c8c';
/** …whose light this is. It is brighter than nearly all of them are, so that they can be seen. */
const PLAIN_GROUND = { bond: 0.1, map: 0.262 };

/** Linear light of the one flat colour the real Earth's map has for its seas: (30, 59, 118) in sRGB. */
const EARTH_MAP_SEA: Rgb = [0.013, 0.0437, 0.1812];
/**
 * A factor on that, so that the Earth's seas look as a generated world's do under the same air (sprint 16d's step 12): as they are, they
 * are over twice as bright and as blue, and next to ours the Earth looks painted. Worked out from our own open sea, by
 * the air's light over it with the Sun and the eye straight above.
 */
const EARTH_SEA = EARTH_MAP_SEA.map((drawn, k) => {
  const depth = AIR_SHOWN * clearAir(EARTH_PRESSURE, 9.82)[k]!;
  return (PALETTE.water!.dark[k]! * airThrough(depth, 1, 1) + airLight(depth, 1, 1)) / drawn;
}) as Rgb;

/**
 * How a body sends its stars' light back (`bodyLight.ts`): as dust where it has loose ground and no air to speak of, and
 * with a glint where it has open water, and a generated world's ground seen through its air. `own` says that it wears its
 * own map, not a generic one, and `makeup` is then what that is painted by. A molten world's
 * skin isn't dust; a giant or an envelope has no ground.
 *
 * `real` is for a picture in real units (sprint 16e): all of the air, and a glint seen through it as it is. Its maps are then drawn as
 * dark as the ground is (`groundShare`).
 */
export function bodyLight(body: Body, own: boolean, makeup?: Makeup, real = false): BodyLight {
  if (body.class === 'star') return { dust: null, water: null };
  const { world } = body;
  const gravity = (body.mu / body.radius ** 2) * 1000;
  if (!world && body.id === 'earth')
    return {
      dust: null,
      water: {
        from: 'colour',
        air: clearAir(EARTH_PRESSURE, gravity),
        inMap: true,
        tint: EARTH_SEA,
      },
    };
  const pressure = world ? world.atmosphere.pressure : body.atmosphereHeight > 0 ? undefined : 0;
  const loose =
    pressure === undefined || world?.surface === 'molten' ? 0 : looseGround(pressure, gravity);
  const air = own ? drawnAir(body, makeup, real) : null;
  const seas = own && (world?.ocean === 'surface' || world?.ocean === 'small-seas');
  return {
    dust: loose > 0 ? { loose, albedo: real ? 1 : groundShare(body, own) } : null,
    water: seas
      ? {
          from: 'alpha',
          air: air ? (real ? air.sea : glintAir(air.sea)) : [0, 0, 0],
          inMap: false,
        }
      : null,
    ...(air && { air }),
    ...(real && { real }),
  };
}

/** How bright a body's ground truly is, over its map in public/textures: 1 where that is said of no such ground, as of a generated world's own map. */
export function groundShare(body: Body, own: boolean): number {
  const { plain, generic } = bodyStyle(body).surface;
  const ground = plain
    ? PLAIN_GROUND
    : (REAL_GROUND[body.id] ?? (!own && !/ice|icy/.test(generic) ? GENERIC_GROUND : null));
  return ground ? ground.bond / ground.map : 1;
}

/** The share of all sunlight that a real body's bare ground sends back, if it is known. */
export const realBond = (id: string): number | undefined => REAL_GROUND[id]?.bond;

/**
 * The mean light of the other real bodies' maps, linear red, green and blue, measured; the Earth's with its clouds as they cover it. What is
 * drawn of them so far off that they are points.
 */
const REAL_MEANS: Readonly<Record<string, Rgb>> = {
  venus: [0.792, 0.521, 0.222],
  earth: [0.1, 0.115, 0.191],
  mars: [0.474, 0.109, 0.052],
  jupiter: [0.451, 0.405, 0.354],
  saturn: [0.741, 0.603, 0.393],
  uranus: [0.344, 0.62, 0.664],
  neptune: [0.041, 0.112, 0.472],
  titan: [0.962, 0.122, 0.002],
};
/**
 * The mean share of light that a body sends back, by band: of its map, its clouds and its air together, near enough. For a body too far off to show a
 * disc, and for the light that one sheds on another (sprint 16e). `tint` is the colour of its flat sphere.
 */
export function meanReflectance(
  body: Body,
  tint: string,
  own: boolean,
  sky: Sky | null,
  makeup?: Makeup,
): Rgb {
  const real = !body.world && REAL_MEANS[body.id];
  if (real) return real;
  const share = groundShare(body, own);
  const { r, g, b } = new Color(tint);
  const ground: Rgb = [share * r, share * g, share * b];
  if (sky?.opaque) return ground;
  const air = own ? drawnAir(body, makeup, true) : null;
  const closed = sky?.closed ?? 0;
  return ground.map((c, k) => {
    // Half way out on the disc, as the mean of it is.
    const deep = air ? air.sea[k]! + air.dust : 0;
    const given = air ? (air.sea[k]! + air.dust * air.grains[k]!) / Math.max(deep, 1e-6) : 1;
    const seen = c * airThrough(deep, HALF, HALF) + airLight(deep, HALF, HALF, given);
    return closed * (sky ? (sky.color[k]! + sky.dark[k]!) / 2 : 0) + (1 - closed) * seen;
  }) as Rgb;
}
const HALF = 0.7;

type DustyMakeup = Pick<Makeup, 'air' | 'rust' | 'crust'>;

/** A generated world's air as it is drawn (or with `real` all of it), with the dust in it (`makeup`); null for a world with too little to see, or no ground under it. */
export function drawnAir(
  { world, mu, radius }: Body,
  makeup?: DustyMakeup,
  real = false,
): DrawnAir | null {
  const pressure = world?.atmosphere.pressure;
  if (!world || !(pressure! > 1e-3)) return null;
  const depth = clearAir(pressure!, (mu / radius ** 2) * 1000, world.atmosphere.gases);
  if (real) return { sea: depth, land: depth, ...dustShown(makeup), low: dustHeight(world) };
  const airs = depth[2] / EARTH_BLUE;
  const land = AIR_SHOWN * overLand(airs);
  return {
    sea: depth.map((d) => AIR_SHOWN * overSea(airs) * d) as never,
    land: depth.map((d) => land * d) as never,
    ...dustShown(makeup),
  };
}
/** How high a world's dust stands, over its air: low where it rains, some 2 to 3 km on the Earth, of an air of 8 (from memory). On Mars it is mixed through all the air. */
const dustHeight = ({ water }: WorldFacts): number =>
  1 - 0.7 * Math.min(1, 10 * (water?.cover ?? 0));
const EARTH_BLUE = clearAir(EARTH_PRESSURE, 9.82)[2];

/**
 * Dust in the air: how much of the light a grain catches it scatters, in red, green and blue, as the Sahara's pale quartz and clay, as
 * dust rusted to ochre, and as Mars's, red with hematite; and how much of that goes on nearly the way it came. The ochre's is a judgement.
 */
const PALE_DUST: Rgb = [0.97, 0.95, 0.9];
const OCHRE_DUST: Rgb = [0.97, 0.93, 0.8];
const RED_DUST: Rgb = [0.97, 0.9, 0.76];
const ONWARD = 0.7;

/**
 * Light that goes on nearly straight is as good as not scattered, so dust counts for less than its optical depth, and for more of a colour
 * (the similarity relation: van de Hulst 1980): τ (1 − g) scattered evenly, and what it soaks up as well.
 */
function dustShown(makeup?: DustyMakeup): Pick<DrawnAir, 'dust' | 'grains'> {
  if (!makeup || !(makeup.air.dust > 0)) return { dust: 0, grains: [1, 1, 1] };
  const { rust, crust } = makeup;
  // It is the ground's own: rusted as far, and dark where the rock is.
  const kept = PALE_DUST.map((p, k) => {
    const rusted = OCHRE_DUST[k]! + rust.hematite * (RED_DUST[k]! - OCHRE_DUST[k]!);
    return 1 - (1 - (p + rust.share * (rusted - p))) / Math.max(crust.pale, 0.3);
  });
  return {
    // One depth for all three colours, the middle one's.
    dust: makeup.air.dust * (1 - ONWARD * kept[1]!),
    grains: kept.map((w) => (w * (1 - ONWARD)) / (1 - ONWARD * w)) as never,
  };
}

/**
 * The air a star's glint is seen through. The light deep air takes out of it isn't lost but comes from all round it, as the pale veil of
 * `airLight`; so past an Earth's worth, deep air dims a glint and turns it no redder, or it would look like lava.
 */
function glintAir(sea: DrawnAir['sea']): DrawnAir['sea'] {
  const most = 1.5 * AIR_SHOWN * EARTH_BLUE;
  if (sea[2] <= most) return sea;
  const kept = most / sea[2];
  const grey = ((1 - kept) * (sea[0] + sea[1] + sea[2])) / 3;
  return [kept * sea[0] + grey, kept * sea[1] + grey, kept * sea[2] + grey];
}

/** A body's air past the edge of day (`twilight.ts`): over its ground, over its clouds if it has any, and at its limb. */
export interface BodyTwilight {
  ground: Twilight;
  clouds: Twilight;
  /** Its radius in scale heights of what is seen at the limb. */
  limb: number;
}

/** bar and gases of the real worlds whose ground is seen, and the dust Mars's air holds between storms, as `dustShown` counts it: they store none of it. */
const REAL_SKIES: Readonly<Record<string, { bar: number; gas: AtmosphereGas; dust: number }>> = {
  earth: { bar: EARTH_PRESSURE, gas: 'nitrogen', dust: 0 },
  mars: { bar: 0.0061, gas: 'carbon-dioxide', dust: 0.5 * (1 - ONWARD * 0.9) },
};
/** Null without air. Its true depth, not what is drawn of it (`AIR_SHOWN`): how bright twilight is follows from the light alone. */
export function twilightOf(
  system: BodySystem,
  body: Body,
  sky: Sky | null,
  makeup?: DustyMakeup,
): BodyTwilight | null {
  const height = airHeight(system, body.id);
  if (!height) return null;
  const { world } = body;
  const real = REAL_SKIES[body.id];
  const bar = world ? world.atmosphere.pressure : real?.bar;
  const smog = world ? sky?.kind === 'haze' : realSmog(body.id);
  const none: Rgb = [0, 0, 0];
  const gravity = (body.mu / body.radius ** 2) * 1000;
  const clear =
    bar === undefined
      ? none
      : clearAir(bar, gravity, world ? world.atmosphere.gases : { [real!.gas]: bar });
  const { dust, grains } = world ? dustShown(makeup) : { dust: real?.dust ?? 0, grains: none };
  const ozone = world?.atmosphere.oxygen || body.id === 'earth' ? OZONE : none;
  const depth = clear.map((d, k) => d + dust * (world ? grains[k]! : 1)) as never;
  const over = Math.exp((-CLOUD_TOPS * height.gas) / body.radius);
  const limb = smog ? height.smog : height.gas;
  return {
    // A giant, or a real world wrapped in cloud, is all air to look at.
    ground: { tall: bar === undefined ? limb : height.gas, depth, ozone, deck: bar === undefined },
    clouds: {
      tall: limb,
      depth: clear.map((d) => d * over) as never,
      ozone,
      deck: world ? !!sky && sky.kind !== 'water' : false,
    },
    limb,
  };
}

/**
 * What the sensors view draws of the air beside a generated world that wears its own map (`createHazeShell`, sprint 16e's step 14a), and over its clouds
 * (`lightRealClouds`): null for one without air to see, or without ground. Smog, and a deck that hides all the ground, send the light back themselves.
 */
export function hazeOf(
  body: Body,
  sky: Sky | null,
  makeup: Makeup | undefined,
  { limb, clouds }: BodyTwilight,
): { limb: Limb; clouds: Haze } | null {
  const air = drawnAir(body, makeup, true);
  if (!air) return null;
  const { dust, grains, low = 1 } = air;
  const clear: Haze = { tall: limb, gas: air.sea, dust, grains, low };
  const over = Math.exp((-CLOUD_TOPS * limb) / body.radius / low);
  // A deck's top is where it is as deep as one: what a camera sees of it. A smog's depth is known (`closed`).
  const depth = sky?.kind === 'haze' ? -Math.log(1 - Math.min(sky.closed, 1 - 1e-6)) : 1;
  const top: Haze = { tall: limb, gas: [depth, depth, depth], dust: 0, grains, low: 1 };
  const covered = !!sky && (sky.opaque || sky.kind === 'haze');
  return {
    limb: covered
      ? { haze: top, deck: sky.color, base: 1 + CLOUD_TOPS / body.radius }
      : { haze: clear, deck: null, base: 1 },
    clouds: clouds.deck ? top : { ...clear, gas: clouds.depth, dust: dust * over },
  };
}

/** How many times deeper air is along its limb than straight up, as drawn: about √(2πR/H) in truth, 75 on the Earth, but the shell is far wider than its air. */
const LIMB = 30;
/** …and the heights it is seen at, in the gas's scale heights: up to about where the Earth's blue thins out. */
const LIMB_HEIGHTS = [0.25, 0.75, 1.25, 1.75, 2.25, 2.75];

/**
 * The shell of a generated world that wears its own map (sprint 16d's step 9a), which draws the limb alone: the light its air
 * scatters there, blue where that is thin and white where it is deep, or its closed clouds' or smog's own colour. The haze over the disc
 * is its ground's (`airLight`) and its clouds'. The sensors view has `hazeOf` in its place.
 */
export function limbStyle(body: Body, sky: Sky | null, makeup?: Makeup): AtmosphereStyle | null {
  const style = atmosphereStyle(body);
  const air = drawnAir(body, makeup);
  if (!style || !air) return style;
  const covered = sky && (sky.opaque || sky.kind === 'haze');
  const low = dustHeight(body.world!);
  const light = covered
    ? sky.color
    : air.sea.map((d, k) => {
        // Of what the air and its dust catch along the limb, the share they give back: the mean of the heights it is seen at.
        let sum = 0;
        for (const height of LIMB_HEIGHTS) {
          const dust = (air.dust / low) * Math.exp(height - height / low);
          const given = (d + dust * air.grains[k]!) / Math.max(d + dust, 1e-9);
          sum += (1 - Math.exp(-LIMB * (d + dust))) * given;
        }
        return sum / LIMB_HEIGHTS.length;
      });
  const most = Math.max(...light, 1e-6);
  const [r, g, b] = light.map((c) => srgbByte(c / most) / 255) as [number, number, number];
  return {
    ...style,
    color: rgbToHex([r, g, b]),
    rim: style.rim * (covered ? 0.55 : 0.85 - 0.35 * Math.min(1, light[0]!)),
    haze: 0,
    // Smog forms high up, in a layer of its own over the rest, the thicker the more it hides (West et al. 2011, for Titan's).
    ...(sky?.kind === 'haze' ? { layer: 0.4 * sky.closed } : {}),
  };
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

/** Whether a body has a map of its own, real or an artist's. */
export const hasOwnMap = (body: Body): boolean => TEXTURED_IDS.has(body.id);

/** Marker diameters (S2-7); a companion star's is a larger, four-pointed star, a landmark (S16b-4). */
export const MARKER_PX = { major: 6, minor: 4, companion: 16 } as const;

/**
 * A body's marker diameter alone, for the per-frame paths (`bodyStyle` allocates). Every minor body has the small one, those
 * heavy enough to have a sphere of influence too (sprint 16d's closing changes).
 */
export const markerPx = (body: Body): number =>
  body.star && body.parentId !== null
    ? MARKER_PX.companion
    : body.major && !hasShape(body)
      ? MARKER_PX.major
      : MARKER_PX.minor;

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
 * The colour of a body's marker, orbit line, label and SOI ring alone (S8b-9), for the paths that
 * don't need its surface: a star's by its temperature, else its class's.
 */
export const bodyColor = (body: Body): string =>
  body.star ? starColor(body.star.temperature) : CLASS_COLORS[body.class];

/**
 * A body's style. A star is coloured by its temperature (S13-29 in planning/sprint-13.md), and
 * one without a map of its own borrows the Sun's, tinted. A body with a `world` (a generated
 * planet or large moon) takes its generic map and tint from its present-day surface
 * (`worldSurface`, S15-33, S15-34); a minor body without a map is plain grey (sprint 16d's closing changes); anything else (the
 * real system) from `genericLook`.
 */
export function bodyStyle(body: Body): BodyStyle {
  const star = body.star ? starColor(body.star.temperature) : undefined;
  const own = hasOwnMap(body);
  const plain = !own && hasShape(body);
  const world = !star && !own && body.world ? worldSurface(body, body.world) : undefined;
  return {
    color: bodyColor(body),
    markerPx: markerPx(body),
    surface: {
      tint:
        star ??
        world?.tint ??
        (plain ? PLAIN_GREY : (TINTS_BY_ID[body.id] ?? TINTS_BY_CLASS[body.class])),
      generic: world?.generic ?? genericLook(body),
      ...(plain ? { plain } : {}),
      ...(world?.mapColor ? { mapColor: world.mapColor } : {}),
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

type Stops = readonly (readonly [number, string])[];

/**
 * Surface colours of a body with a `world`, by its present-day temperature (K, `world.temperature`:
 * at the surface, or at 1 bar for a giant or an envelope), between which they are blended
 * (S15-34). The giants' stops are sprint 13's by equilibrium temperature (S13-29), times the
 * generator's 1.5 from equilibrium to 1 bar.
 */
const SURFACE_TINTS = {
  // Saturn's pale gold when cold, Jupiter's tan, then darker and duller when hot.
  'gas-giant': [
    [105, '#e3cf9b'],
    [195, '#d4b08c'],
    [525, '#c79c74'],
    [1200, '#a98a72'],
    [1950, '#74625e'],
  ],
  // Neptune blue when cold, Uranus cyan, then paler.
  'ice-giant': [
    [52, '#5b7fde'],
    [98, '#7ea9e3'],
    [142, '#a6dbe0'],
    [225, '#bfe2cf'],
  ],
  // A sub-Neptune: the ice giant's colours, greyer.
  'sub-neptune': [
    [52, '#6f80a8'],
    [142, '#93a9bd'],
    [600, '#a9b6c0'],
  ],
  // A Hycean world: pale teal.
  hycean: [
    [273, '#9fd3c7'],
    [400, '#b8d8cf'],
  ],
  // Grey when cold, tan when temperate, rust then dark and scorched when hot.
  cratered: [
    [120, '#8f8a86'],
    [250, '#9c9389'],
    [320, '#a8916f'],
    [550, '#b0754f'],
    [900, '#8a5a46'],
    [1300, '#6e4a40'],
  ],
  // Pale sand when cold, ochre, then rust and dark when hot (a Venus under its haze).
  desert: [
    [150, '#a89a84'],
    [250, '#b8986e'],
    [400, '#c08c5a'],
    [700, '#a8704e'],
    [1200, '#7a5040'],
  ],
  // The desert's sands, paler and greener for the damp ground round the seas.
  arid: [
    [250, '#b3a47c'],
    [320, '#b9a26c'],
    [450, '#b48f62'],
  ],
  // Sulphur yellow on a cold, tidally heated moon (Io), dark basalt with red when hot.
  volcanic: [
    [100, '#c2ab5e'],
    [200, '#8a7a66'],
    [400, '#7a6656'],
    [800, '#6e4a3c'],
    [1300, '#5e3a32'],
  ],
  // Frost white.
  icy: [
    [50, '#e6edf2'],
    [130, '#cfd9df'],
    [273, '#bfc8cc'],
  ],
  // Old, cratered ice (S16c-4 in planning/sprint-16c.md): grey-brown, dirtier when warmer
  // (Callisto), on the `old-ice` map, which is itself darker than the others.
  'cratered-ice': [
    [50, '#a39a90'],
    [130, '#958a7f'],
    [273, '#887c70'],
  ],
  // The flat sphere's colour before a map in colour loads: its map's mean.
  ocean: [[0, '#1d4a85']],
  continental: [[0, '#3b6488']],
  molten: [[0, '#5a2a1a']],
} satisfies Record<string, Stops>;

/**
 * A world dark on its leading side (S16c-17) takes its tint this much darker: the sphere has one
 * tint, so the whole of it.
 */
const DARK_LEADING_SHADE = 0.75;

/** The near-white that a generic map in colour is multiplied by, varied per body (S15-34). */
const COLOUR_MAP_WHITE = '#ebe7df';

/** The largest change of hue between two bodies of a kind and temperature, degrees. */
const TINT_HUE_SPREAD = 10;
/** And of lightness, as a fraction. */
const TINT_LIGHTNESS_SPREAD = 0.08;

/**
 * A generated moon's surface colours by density, kg/m³ (S14-26), under a generic map: pale for ice,
 * dark for rock. Dirty ice (half rock) is about 1 500. Minor bodies had them too, until sprint 16d's closing changes.
 */
const SMALL_BODY_TINTS: Stops = [
  [1000, '#e4eaee'],
  [1500, '#c3c4c2'],
  [2000, '#a39c92'],
  [2700, '#8b8177'],
  [3500, '#7c736b'],
];

/** A generated moon's surface tint (S14-26), varied a little by its ID. */
export const smallBodyTint = (density: number, id: string): string =>
  varied(blendStops(SMALL_BODY_TINTS, density), id);

/** The colour at `x` between the stops (ascending); the end stops' beyond them. */
function blendStops(stops: Stops, x: number): Rgb {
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

/** A colour with its lightness times `factor`. */
function shaded(hex: string, factor: number): string {
  const [hue, sat, light] = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb(hue, sat, light * factor));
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

const earthsOf = (body: Body) => body.mu / G / EARTH_MASS_KG;
/**
 * A gaseous planet under this many Earth masses is a sub-Neptune: its core is under the
 * generator's critical mass (10 M⊕) with at most 5% of hydrogen, so at most 10.53 M⊕, and an ice
 * giant's core is at least 10 M⊕ with at least 5% more in gas, 10.5 M⊕ (`cores.ts`). `world` has
 * no kind (S15-33), so the mass tells them apart; the few in between may take the other's tint.
 */
export const SUB_NEPTUNE_MAX_EARTH_MASSES = 10.5;

/**
 * The flat sphere's colour for a world that wears its own map (sprint 16d): that map's mean, near enough, so
 * that it keeps its shade when the first one comes. Null for a kind with no family. The tints below are
 * for the generic maps, which they multiply.
 */
export function ownTint(input: SurfaceInput): string | null {
  const mean = meanTint(input);
  return mean && rgbToHex(mean.map((c) => c / 255) as Rgb);
}

/** What a body's present-day surface gives its sphere (S15-34). */
export interface WorldSurface {
  generic: GenericLook;
  tint: string;
  /** For a map in colour (`COLOUR_LOOKS`): the near-white it is multiplied by. */
  mapColor?: Rgb;
}

/**
 * The generic map and tint of a body with a `world` (S15-33, S15-34), by its surface: a giant's
 * or sub-Neptune's by mass (`GAS_GIANT_EARTH_MASSES`, `SUB_NEPTUNE_MAX_EARTH_MASSES`), Hycean
 * worlds and sub-Neptunes banded, oceans and continents on their own maps in colour, a lava world
 * on the lava map, volcanic plains, deserts, old craters and ice on theirs, tinted by temperature,
 * and old ice on the `old-ice` map, grey-brown. A moon's ice and craters keep its tint by density
 * (S14-26). An icy or cratered world dark on its leading side is darker (`DARK_LEADING_SHADE`). Each tint, and a colour map's
 * near-white, is varied a little by the body's ID.
 */
export function worldSurface(body: Body, world: WorldFacts): WorldSurface {
  const t = world.temperature;
  const tint = (stops: Stops) => varied(blendStops(stops, t), body.id);
  const moon = body.class !== 'planet';
  const darkened = (hex: string) =>
    world.traits.includes('dark-leading') ? shaded(hex, DARK_LEADING_SHADE) : hex;
  const colourMap = (generic: GenericLook, stops: Stops): WorldSurface => ({
    generic,
    tint: tint(stops),
    mapColor: hexToRgb(varied(hexToRgb(COLOUR_MAP_WHITE), body.id)),
  });
  switch (world.surface) {
    case 'gaseous': {
      const earths = earthsOf(body);
      if (earths > GAS_GIANT_EARTH_MASSES) {
        return { generic: 'gas-giant', tint: tint(SURFACE_TINTS['gas-giant']) };
      }
      if (earths >= SUB_NEPTUNE_MAX_EARTH_MASSES) {
        return { generic: 'ice-giant', tint: tint(SURFACE_TINTS['ice-giant']) };
      }
      return { generic: 'banded', tint: tint(SURFACE_TINTS['sub-neptune']) };
    }
    case 'hycean':
      return { generic: 'banded', tint: tint(SURFACE_TINTS.hycean) };
    case 'ocean':
      return colourMap('ocean', SURFACE_TINTS.ocean);
    case 'continental':
      return colourMap('continental', SURFACE_TINTS.continental);
    case 'molten':
      return colourMap('lava', SURFACE_TINTS.molten);
    case 'volcanic':
      return { generic: 'volcanic', tint: tint(SURFACE_TINTS.volcanic) };
    case 'desert':
      return { generic: 'desert', tint: tint(SURFACE_TINTS.desert) };
    case 'arid':
      return { generic: 'desert', tint: tint(SURFACE_TINTS.arid) };
    case 'icy':
      return {
        generic: 'icy',
        tint: darkened(moon ? smallBodyTint(bodyDensity(body), body.id) : tint(SURFACE_TINTS.icy)),
      };
    case 'cratered-ice':
      // Grey-brown for moons too: dark old ice is the point, whatever the density.
      return { generic: 'old-ice', tint: darkened(tint(SURFACE_TINTS['cratered-ice'])) };
    case 'cratered':
      return {
        generic: 'cratered',
        tint: darkened(
          moon ? smallBodyTint(bodyDensity(body), body.id) : tint(SURFACE_TINTS.cratered),
        ),
      };
  }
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
