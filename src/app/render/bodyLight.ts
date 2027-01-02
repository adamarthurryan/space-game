/**
 * How bodies send back their stars' light (sprint 16d's step 8). Three.js's Lambert material is right for most, and
 * two things are added to it where a body has them:
 *
 * - **Loose ground with no air over it** (`dustLight`). A full Moon is as bright at its edge as in its middle, where
 *   a Lambert ball darkens. Light goes into dust and comes back out of it: once scattered in dark dust, which is
 *   the Lommel-Seeliger law, and many times over in bright ice, which comes near to Lambert's.
 * - **The stars' glint on open water** (`glint`): facets of a sea roughened by wind, each a mirror.
 * - **A generated world's air** (`airLight`, `airThrough`; step 9a), between the eye and the ground: it sends back light of
 *   its own, blue first and white where it is deep, warm where dust hangs in it, and hides what is under it. And the shadows of
 *   its clouds.
 *   In real units it is `hazeLight` (`haze.ts`) in place of `airLight`, along the line of sight.
 * - **Twilight** (`twilight.ts`): what air still catches past the edge of day, and what of that it sends down.
 *
 * The functions here are what the shader does, for tests, and its code is under them: change both together.
 */

import {
  DataTexture,
  RedFormat,
  RGFormat,
  Vector3,
  type MeshLambertMaterial,
  type Texture,
} from 'three';
import { HAZE, LEAST_HELD } from './haze';
import { lightWithinEdges, patchShader, replaceChunk } from './shaderPatches';
import { CAUGHT, SKY_LIGHT, twilightUniforms, type Twilight } from './twilight';

export type Rgb = readonly [number, number, number];

const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---- Dust ---------------------------------------------------------------------------------------

/**
 * What takes the place of Lambert's cosine on loose ground: `albedo` is the ground's (0 to 1), `toStar` and
 * `toEye` the cosines from its normal.
 *
 * Hapke's bidirectional reflectance for grains that scatter evenly (1981, J. Geophys. Res. 86, 3039; from
 * Chandrasekhar's H functions, by his approximation (1 + 2x) / (1 + 2x √(1 − w))), with the grains'
 * own albedo w worked out from the ground's. With an albedo of 0 what is left is μ₀ / (μ₀ + μ), the
 * Lommel-Seeliger law. The first factor makes a full disc
 * of even ground as bright in all as Lambert's, within 7% (his geometric albedo is near r/2 + r²/6, Lambert's 2r/3).
 */
export function dustLight(albedo: number, toStar: number, toEye: number): number {
  if (toStar <= 0) return 0;
  const r = clamp01(albedo);
  const eye = Math.max(toEye, 1e-3);
  const h = (x: number) => (1 + 2 * x) / (1 + 2 * x + r * (1 - 2 * x));
  return ((4 / (3 + r)) * toStar * h(toStar) * h(eye)) / (toStar + eye);
}

/** kg/m² of air: of this much and less, no ground is sheltered; of the second and more, all is. */
export const SHELTER = [0.05, 5] as const;
const PA_PER_BAR = 1e5;

/**
 * How much of a body's ground is loose, 0 to 1, by the air over it (bar, and m/s²): 1 is an airless world's. Dust is
 * made and turned over by small meteoroids, and air ends that when it stops them, which it does in about their
 * own weight of it. Most of what falls is grains near 0.2 mm (Love & Brownlee 1993, Science 262, 550), half a
 * kilogram to the square metre; a tenth of that shelters from the least of them only and ten times
 * from nearly all. Mars has 170 and the Earth 10,000; the Moon and Io have as good as none.
 */
export function looseGround(pressure: number, gravity: number): number {
  const column = (pressure * PA_PER_BAR) / gravity;
  const [least, most] = SHELTER;
  if (column <= least) return 1;
  return 1 - smoothstep(Math.log(least), Math.log(most), Math.log(column));
}

// ---- Water --------------------------------------------------------------------------------------

/** m/s: the wind on a sea before its own is made (`windMap` in `model/surface/weather.ts`, whose mean this is). */
const WIND = 7;
/**
 * The variance of a sea's slopes under a wind (m/s), up and across it together: Cox & Munk 1954 (J. Opt. Soc. Am.
 * 44, 838), who measured it from photographs of this very glint.
 */
export const seaSlopes = (wind: number): number => 0.003 + 0.00512 * wind;
/** What still water sends back of light from straight above: its index is 1.34. */
const WATER_MIRROR = 0.0211;
/** Optical depth of the Earth's clear air straight up, in red, green and blue light: Rayleigh's scattering alone. */
const EARTH_AIR: Rgb = [0.041, 0.098, 0.235];
/** kg/m² of the Earth's air. */
const EARTH_COLUMN = 10_330;
/** Optical depth of the salt haze that wind lifts off any sea, alike in all colours: about that of clean sea air on the Earth. */
const SEA_HAZE = 0.12;

/**
 * How much a kilogram of each gas scatters, over the Earth's air, and the weight of its molecules: from their refractive
 * indices (general knowledge; Rayleigh's law goes by the square of n − 1, over the weight).
 */
const SCATTERS: Readonly<Record<string, readonly [times: number, weight: number]>> = {
  'carbon-dioxide': [1.65, 44],
  nitrogen: [1.03, 28],
  oxygen: [0.78, 32],
  water: [1.2, 18],
  methane: [4.2, 16],
  hydrogen: [3.3, 2],
};

/**
 * The optical depth of a world's clear air straight up, in red, green and blue, by its weight and gases (bar; the Earth's
 * mixture where none are said).
 */
export function clearAir(
  pressure: number,
  gravity: number,
  gases: Readonly<Partial<Record<string, number>>> = {},
): Rgb {
  let sum = 0;
  let weight = 0;
  for (const [gas, bar] of Object.entries(gases)) {
    const [times, w] = SCATTERS[gas] ?? [1, 29];
    sum += times * w * (bar ?? 0);
    weight += w * (bar ?? 0);
  }
  const share =
    ((pressure * PA_PER_BAR) / gravity / EARTH_COLUMN) * (weight > 0 ? sum / weight : 1);
  return [EARTH_AIR[0] * share, EARTH_AIR[1] * share, EARTH_AIR[2] * share];
}

/** How many times the air straight above a slanting ray goes through: Rozenberg's, right to the horizon (40). */
const airmass = (x: number): number => 1 / (x + 0.025 * Math.exp(-11 * x));

/** The share of facets seen past the others, of a slope variance `s` (Smith's, as Walter et al. 2007 fit it). */
function unhidden(x: number, s: number): number {
  const a = x / Math.sqrt(s * Math.max(1 - x * x, 1e-6));
  return a >= 1.6 ? 1 : (3.535 * a + 2.181 * a * a) / (1 + 2.276 * a + 2.577 * a * a);
}

export interface GlintAir {
  air: Rgb;
  /**
   * The map's colours are as seen from straight above through this air already, so a slanting way counts only for what it is
   * past that: the real Earth's. A generated world's are of bare ground.
   */
  inMap: boolean;
}

/**
 * The light a rough sea mirrors to the eye, over the light that falls on ground square to the star. All three
 * are unit vectors, from the place seen; `wind` is there, m/s.
 *
 * A microfacet reflection (Walter et al. 2007, "Microfacet Models for Refraction through Rough Surfaces"), with
 * Schlick's Fresnel term, and slopes of Cox & Munk's variance. Those they measured were more peaked than a Gaussian, with longer tails,
 * as a sea of gusts and lulls must be; so they are spread here as 2 / (1 + t² / s)³, which has the same variance and twice
 * the height in the middle: a small bright heart in a wide faint skirt.
 *
 * Air and salt haze dim it both ways, blue most, so it yellows and fades as it nears the edge of the disc. What is left is taken
 * as an eye or a film takes a light much brighter than all round it (`GLARE`): it nears white cloud, and never burns out. `real` leaves it
 * as bright as it is.
 */
export function glint(
  normal: Rgb,
  toStar: Rgb,
  toEye: Rgb,
  { air, inMap }: GlintAir,
  wind = WIND,
  real = false,
): Rgb {
  const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const star = dot(normal, toStar);
  if (star <= 0) return [0, 0, 0];
  const s = seaSlopes(wind);
  const eye = Math.max(dot(normal, toEye), 1e-3);
  const sum: Rgb = [toStar[0] + toEye[0], toStar[1] + toEye[1], toStar[2] + toEye[2]];
  const length = Math.max(Math.hypot(...sum), 1e-6);
  const facet = Math.max(dot(normal, sum) / length, 1e-3);
  const f2 = facet * facet;
  const spread = 1 + (1 / f2 - 1) / s;
  const facets = 2 / (Math.PI * s * f2 * f2 * spread ** 3);
  const across = clamp01(dot(toEye, sum) / length);
  const mirror = WATER_MIRROR + (1 - WATER_MIRROR) * (1 - across) ** 5;
  const light = (facets * mirror * unhidden(star, s) * unhidden(eye, s)) / (4 * eye);
  const way = airmass(star) + airmass(eye);
  const through = (c: number) =>
    light * Math.exp(-c * (way - (inMap ? 2 : 0)) - SEA_HAZE * (way - 2));
  const [r, g, b] = [through(air[0]), through(air[1]), through(air[2])];
  const glare = real ? 1 : 1 + Math.max(r, g, b) / GLARE;
  return [r / glare, g / glare, b / glare];
}
/** The brightest a glint is drawn: a little over white ground square to the star, which sends back 1/π. */
const GLARE = 0.36;

// ---- Air ----------------------------------------------------------------------------------------

/**
 * How much of its true depth a world's air is drawn with (a look, not physics: the user may set it). Half the worlds with
 * seas have over 8 bar, whose blue scatters some three times on the way down: in truth they would be pale balls with next to no ground
 * to see. With this much, such a world is washed out and still shows its land and sea.
 */
export const AIR_SHOWN = 0.35;
/**
 * Over land its blue grows no further than about this many of the Earth's airs have (a look too, sprint 16d's step 12): laid on dark
 * ground, the blue of deep air reads as sea, and turns green land grey. So land is shown nearly as a picture mended for haze shows it, and
 * open water, which is blue in any case, is where deep air shows. Air like the Earth's is drawn the same over both. That goes for ground seen
 * from above: towards the limb, where the way through the air is long and hides the ground, land has all its air again (`slantOf`).
 */
const LAND_AIR = 1.5;
/** …and over the sea no further than about this many: past it seas pale to the look of ice. */
const SEA_AIR = 12;
/** The share of a world's clear air drawn over land, by how much there is, over the Earth's. */
export const overLand = (airs: number): number => (1 + (airs / LAND_AIR) ** 4) ** -0.25;
export const overSea = (airs: number): number => (1 + (airs / SEA_AIR) ** 4) ** -0.25;

/**
 * How dust in the air shows over open water, over what it does on land. A look: the wind carries it out to sea, but a thin
 * brown veil would make every small sea a grey one.
 */
export const DUST_AT_SEA = 0.3;

/** A world's air as it is drawn between the eye and its ground. */
export interface DrawnAir {
  /** Optical depth of the clear air straight up, in red, green and blue: over open water, and over land. */
  sea: Rgb;
  land: Rgb;
  /** …of the dust in it over land, alike in all three but for how much of each its grains give back. */
  dust: number;
  grains: Rgb;
  /** In real units: the scale height of its dust, over the air's (`Haze`). 1 if left out. */
  low?: number;
}

/** What the air itself sends back of the light it has caught, as a Lambert surface's albedo would be: none in no air, near 1 in the deepest.
 * Once scattered light in thin air, τ / 4μ₀μ, runs into Hapke's deep cloud (as in `dustLight`), white where it gives back all the light it catches
 * and duller by `given`, the share it does. `toStar` is `caught` (`twilight.ts`): the cosine of the star's height, and at the edge of day and past it what a round
 * world's air still catches. */
export function airLight(depth: number, toStar: number, toEye: number, given = 1): number {
  if (toStar <= 0) return 0;
  const s = toStar;
  const e = Math.max(toEye, 0.02);
  const deep = ((1 + 2 * s) * (1 + 2 * e)) / (4 * (s + e));
  // Of a deep, even cloud of such grains (Hapke's r₀).
  const lost = Math.sqrt(1 - given);
  const bright = (1 - lost) / (1 + lost);
  const x = (given * depth) / (4 * s * e * deep);
  return (x * deep * bright) / Math.max(bright + x, 1e-6);
}

/** How far a place is seen along its air and not down through it, 0 to 1, by the cosine at the eye: a tenth half way out on the disc. */
const slantOf = (toEye: number): number => (1 - Math.min(1, Math.max(0, toEye))) ** 3;

/** The air over a place that is `water` open water (0 to 1), seen at a cosine: how deep, dust and all, and the share it gives back of what it catches. `real` has as much dust at sea as on land. */
export function airOver(
  { sea, land, dust, grains }: DrawnAir,
  water: number,
  toEye: number,
  real = false,
): { depth: Rgb; given: Rgb } {
  const grit = real ? dust : dust * (1 + water * (DUST_AT_SEA - 1));
  const clean = 1 - (1 - water) * (1 - slantOf(toEye));
  const clear = [0, 1, 2].map((k) => land[k]! + clean * (sea[k]! - land[k]!));
  return {
    depth: clear.map((c) => c + grit) as never,
    given: clear.map((c, k) => (c + grit * grains[k]!) / Math.max(c + grit, 1e-6)) as never,
  };
}

/** How much of the ground's light comes through it, down and up again: what is scattered forward still arrives (two streams). */
export const airThrough = (depth: number, toStar: number, toEye: number): number =>
  1 / ((1 + 0.5 * depth * airmass(toStar)) * (1 + 0.5 * depth * airmass(toEye)));

/**
 * How blue the real Earth's map must be to be water, as blue's share of its light: its oceans are one flat colour
 * at 0.76, its lakes over 0.5, and ice, land and shoals under 0.4. So its colour map is its own water mask, and no other
 * is loaded.
 */
export const WATER_BLUE = [0.45, 0.7] as const;

/** The share of water in a colour (linear light) of the real Earth's map. */
export function waterByColour([r, g, b]: Rgb): number {
  return smoothstep(...WATER_BLUE, b / Math.max(r + g + b, 1e-4));
}

// ---- The shader ---------------------------------------------------------------------------------

const f = (x: number): string => x.toFixed(6);

/**
 * Where the star stands over a place of the map: how far towards it the map goes for a height of 1 (over the radius), in
 * the map's own units, and in z the cosine from overhead. `star` is its direction in the sphere's own frame.
 */
export const STAR_ON_MAP = /* glsl */ `
vec3 starOnMap( const in vec2 at, const in vec3 star ) {
  float a = 2.0 * PI * at.x;
  float b = PI * ( at.y - 0.5 );
  vec2 ca = vec2( cos( a ), sin( a ) );
  vec2 cb = vec2( cos( b ), sin( b ) );
  float up = dot( star, vec3( -ca.x * cb.x, cb.y, ca.y * cb.x ) );
  float east = dot( star, vec3( ca.y, 0.0, ca.x ) );
  float north = dot( star, vec3( ca.x * cb.y, cb.x, -ca.y * cb.y ) );
  float down = max( up, 0.06 );
  return vec3( east / ( 2.0 * PI * max( cb.x, 0.05 ) * down ), north / ( PI * down ), up );
}`;

/** The same functions in GLSL, and three.js's own light with them in it. */
const LIGHT = /* glsl */ `
#ifdef LOOSE_GROUND
uniform float uLoose;
uniform float uGroundAlbedo;
uniform vec3 uWhite;
vec3 dustLight( const in vec3 albedo, const in float toStar, const in float toEye ) {
  vec3 r = clamp( albedo, 0.0, 1.0 );
  vec3 under = ( 1.0 + 2.0 * toStar + r * ( 1.0 - 2.0 * toStar ) ) * ( 1.0 + 2.0 * toEye + r * ( 1.0 - 2.0 * toEye ) );
  return 4.0 * toStar * ( 1.0 + 2.0 * toStar ) * ( 1.0 + 2.0 * toEye ) / ( ( 3.0 + r ) * under * ( toStar + toEye ) );
}
#endif
#if defined( OPEN_WATER ) || defined( UNDER_AIR )
float airmass( const in float x ) { return 1.0 / ( x + 0.025 * exp( -11.0 * x ) ); }
#endif
#ifdef OPEN_WATER
uniform vec3 uAir;
uniform float uStraight;
uniform vec3 uSeaTint;
uniform sampler2D uWind;
float openWater = 0.0;
float seaSlopes = 0.0;
float unhidden( const in float x ) {
  float a = x / sqrt( seaSlopes * max( 1.0 - x * x, 1e-6 ) );
  return a >= 1.6 ? 1.0 : ( 3.535 * a + 2.181 * a * a ) / ( 1.0 + 2.276 * a + 2.577 * a * a );
}
vec3 glint( const in vec3 toStar, const in vec3 toEye, const in float star, const in float eye, const in vec3 n ) {
  vec3 h = normalize( toStar + toEye );
  float facet = max( dot( n, h ), 1e-3 );
  float f2 = facet * facet;
  float spread = 1.0 + ( 1.0 / f2 - 1.0 ) / seaSlopes;
  float facets = 2.0 / ( PI * seaSlopes * f2 * f2 * spread * spread * spread );
  float mirror = ${f(WATER_MIRROR)} + ${f(1 - WATER_MIRROR)} * pow( 1.0 - saturate( dot( toEye, h ) ), 5.0 );
  float light = facets * mirror * unhidden( star ) * unhidden( eye ) / ( 4.0 * eye );
  float way = airmass( star ) + airmass( eye );
  vec3 seen = light * exp( -uAir * ( way - uStraight ) - ${f(SEA_HAZE)} * ( way - 2.0 ) );
#ifdef REAL_UNITS
  return seen;
#else
  return seen / ( 1.0 + max( seen.r, max( seen.g, seen.b ) ) / ${f(GLARE)} );
#endif
}
#endif
#ifdef UNDER_AIR
uniform vec3 uSeaAir;
uniform vec3 uLandAir;
uniform vec4 uDust;
uniform float uAirOn;
uniform sampler2D uCover;
uniform float uCoverOn;
uniform float uLift;
uniform float uDrift;
uniform vec3 uStarHere;
float cloudShadow = 0.0;
${STAR_ON_MAP}
#endif
#ifdef TWILIGHT
uniform float uTall;
uniform vec3 uSky;
uniform vec3 uOzone;
uniform float uDeck;
${CAUGHT}
${SKY_LIGHT}
#endif
#if defined( UNDER_AIR ) && defined( REAL_UNITS )
uniform float uHazeLow;
${HAZE}
#endif
#include <lights_lambert_pars_fragment>
void RE_Direct_Body( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  vec3 through = vec3( 1.0 );
#ifdef TWILIGHT
  // By the round world, not its hills.
  float up = dot( normalize( vNormal ), directLight.direction );
  float held = caught( up, uTall );
#if defined( UNDER_AIR ) && defined( REAL_UNITS )
  // In real units the air is lit where it is seen, and not as the ground under it is (haze.ts).
  // And shadows fall on it there, one place at a time: by all of the star's light.
  vec3 whole = wholeLight( directLight.color );
  if ( held > ${LEAST_HELD.toExponential(1)} && whole != vec3( 0.0 ) ) {
    lookFrom( geometryPosition, geometryViewDir );
    vec3 level = normalize( vNormal );
    Haze haze = Haze( uTall, uSeaAir * uAirOn, uDust * vec4( 1.0, 1.0, 1.0, uAirOn ), uHazeLow );
    reflectedLight.directDiffuse += RECIPROCAL_PI * whole * hazeLight( haze, up, dot( level, geometryViewDir ), dot( directLight.direction, geometryViewDir ), - 1.0, vec3( - 1.0 ) );
  }
#endif
  if ( held > 1e-7 ) {
  #ifdef UNDER_AIR
    vec3 sky = skyLight( up, held, uTall, uSky * uAirOn, uOzone );
  #else
    vec3 sky = skyLight( up, held, uTall, uSky, uOzone );
  #endif
    // A deck's own light is Lambert's below, but for what it catches past that.
    if ( uDeck > 0.0 ) sky = vec3( held - max( up, 0.0 ) );
  #ifdef UNDER_AIR
    {
      vec3 level = normalize( vNormal );
      float s = held;
      float e = max( dot( level, geometryViewDir ), 0.02 );
      float slant = pow( 1.0 - min( e, 1.0 ), 3.0 );
  #ifdef OPEN_WATER
      vec3 clear = mix( uLandAir, uSeaAir, 1.0 - ( 1.0 - openWater ) * ( 1.0 - slant ) ) * uAirOn;
    #ifdef REAL_UNITS
      float grit = uDust.a * uAirOn;
    #else
      float grit = uDust.a * mix( 1.0, ${f(DUST_AT_SEA)}, openWater ) * uAirOn;
    #endif
  #else
      vec3 clear = mix( uLandAir, uSeaAir, slant ) * uAirOn;
      float grit = uDust.a * uAirOn;
  #endif
      vec3 depth = clear + grit;
    #ifndef REAL_UNITS
      vec3 given = ( clear + grit * uDust.rgb ) / max( depth, 1e-6 );
      vec3 lost = sqrt( max( 1.0 - given, 0.0 ) );
      vec3 bright = ( 1.0 - lost ) / ( 1.0 + lost );
      float deep = ( 1.0 + 2.0 * s ) * ( 1.0 + 2.0 * e ) / ( 4.0 * ( s + e ) );
      vec3 x = given * depth / ( 4.0 * s * e * deep );
      reflectedLight.directDiffuse += s * RECIPROCAL_PI * directLight.color * deep * bright * x / max( bright + x, 1e-6 );
    #endif
      vec3 out1 = 1.0 / ( 1.0 + 0.5 * depth * airmass( e ) );
      sky *= out1;
      through = ( 1.0 - cloudShadow ) * out1 / ( 1.0 + 0.5 * depth * airmass( max( up, 0.02 ) ) );
    }
  #endif
    reflectedLight.directDiffuse += sky * directLight.color * BRDF_Lambert( material.diffuseColor );
  }
#endif
  float toStar = dot( geometryNormal, directLight.direction );
  if ( toStar <= 0.0 ) return;
  float toEye = max( dot( geometryNormal, geometryViewDir ), 1e-3 );
#ifdef LOOSE_GROUND
  vec3 share = mix( vec3( toStar ), dustLight( material.diffuseColor * uGroundAlbedo, toStar, toEye ), uLoose ) * uWhite;
#else
  vec3 share = vec3( toStar );
#endif
  reflectedLight.directDiffuse += through * share * directLight.color * BRDF_Lambert( material.diffuseColor );
#ifdef OPEN_WATER
  if ( openWater > 0.0 ) {
    vec3 shine = openWater * directLight.color * glint( directLight.direction, geometryViewDir, toStar, toEye, geometryNormal );
  #ifdef UNDER_AIR
    shine *= 1.0 - cloudShadow;
  #endif
    reflectedLight.directDiffuse += shine;
  }
#endif
}
#undef RE_Direct
#define RE_Direct RE_Direct_Body
`;

/** Where the pixel's water is read: before anything else has used its alpha. */
const WATER = /* glsl */ `
#include <map_fragment>
#if defined( OPEN_WATER ) && defined( USE_MAP )
  #if OPEN_WATER == 2
  openWater = smoothstep( ${f(WATER_BLUE[0])}, ${f(WATER_BLUE[1])}, sampledDiffuseColor.b / max( sampledDiffuseColor.r + sampledDiffuseColor.g + sampledDiffuseColor.b, 1e-4 ) );
  #else
  openWater = 1.0 - sampledDiffuseColor.a;
  #endif
  diffuseColor.rgb *= mix( vec3( 1.0 ), uSeaTint, openWater );
  seaSlopes = 0.003 + 0.00512 * 25.5 * texture2D( uWind, vMapUv ).r;
#endif
#if defined( UNDER_AIR ) && defined( USE_MAP )
  {
    // Clouds stand a true ten kilometres up: their shadows part from them only where the star is low.
    vec3 star = starOnMap( vMapUv, uStarHere );
    vec2 over = vMapUv - vec2( uDrift, 0.0 );
    vec2 dx = dFdx( vMapUv );
    vec2 dy = dFdy( vMapUv );
    if ( uCoverOn > 0.0 && star.z > 0.0 && star.z < 0.45 && dot( dx, dx ) < 0.1 ) {
      float there = textureGrad( uCover, over + uLift * star.xy, dx, dy ).g;
      cloudShadow = 0.7 * uCoverOn * max( 0.0, there - textureGrad( uCover, over, dx, dy ).g );
    }
  }
#endif
`;

/** What a body adds to Lambert's light: null for neither. */
export interface BodyLight {
  /** Ground without air: how loose (`looseGround`), and its true albedo over its map's. */
  dust: { loose: number; albedo: number } | null;
  /**
   * What the eye makes of its colours, as a factor on red, green and blue (`eyeWhite` in `model/surface/paint.ts`): only on
   * the light its ground sends back, and only with `dust`. Left out for none.
   */
  white?: Rgb | null;
  /**
   * Open water: where from, its own map's alpha (1 less the water's share, `paint.ts`) or the map's
   * colour (the real Earth), and the air over it. `tint` is a factor on its water's colour (`EARTH_SEA`).
   */
  water: ({ from: 'alpha' | 'colour'; tint?: Rgb } & GlintAir) | null;
  /** The air its ground is seen through: a generated world's. */
  air?: DrawnAir | null;
  /** Its air past the edge of day: for any body with air, and always with `air`. */
  twilight?: Twilight | null;
  /** For a picture in real units (sprint 16e): what the map draws in, for looks, is left as bright as it is. */
  real?: boolean;
}

/** Wind of `WIND` everywhere, in `windMap`'s steps, until a sea's own comes. */
const evenWind = new DataTexture(new Uint8Array([WIND * 10]), 1, 1, RedFormat);
evenWind.needsUpdate = true;
const noCover = new DataTexture(new Uint8Array(2), 1, 1, RGFormat);
noCover.needsUpdate = true;

/** What passes over a body's ground, as uniforms that change without a new shader. */
export interface Overhead {
  uWind: { value: Texture };
  /** Its clouds' map, and how much they shade: 0 for none. */
  uCover: { value: Texture };
  uCoverOn: { value: number };
  /** The air is drawn (1) or not (0): Settings → Developer → Hide clouds and air. */
  uAirOn: { value: number };
  /** How high its clouds stand, over its radius. */
  uLift: { value: number };
  /** How far they have drifted, in turns. */
  uDrift: { value: number };
  /** Its star's direction, in the sphere's own frame. */
  uStarHere: { value: Vector3 };
}
/** km: how high clouds stand. */
export const CLOUD_TOPS = 10;
export const createOverhead = (radius: number): Overhead => ({
  uWind: { value: evenWind },
  uCover: { value: noCover },
  uCoverOn: { value: 0 },
  uAirOn: { value: 1 },
  uLift: { value: CLOUD_TOPS / radius },
  uDrift: { value: 0 },
  uStarHere: { value: new Vector3(1, 0, 0) },
});
/** Puts a sea's own wind on, or with null takes it off; and so its clouds' map. */
export const setWind = (o: Overhead, t: Texture | null): void =>
  void (o.uWind.value = t ?? evenWind);
export const setCover = (o: Overhead, t: Texture | null): void =>
  void (o.uCover.value = t ?? noCover);

/**
 * Gives a Lambert material this light. Bodies that need the same parts share a compiled program; what is a
 * body's own is in uniforms. One with neither has three.js's own shader. Call it again when its map changes kind.
 */
export function lightBody(
  material: MeshLambertMaterial,
  { dust, water, white, air, twilight, real }: BodyLight,
  overhead: Overhead = createOverhead(6371),
): void {
  const others = Object.entries(material.defines ?? {}).filter(
    ([name]) =>
      !['LOOSE_GROUND', 'OPEN_WATER', 'UNDER_AIR', 'TWILIGHT', 'REAL_UNITS'].includes(name),
  );
  material.defines = {
    ...Object.fromEntries(others),
    ...(dust ? { LOOSE_GROUND: 1 } : {}),
    ...(water ? { OPEN_WATER: water.from === 'colour' ? 2 : 1 } : {}),
    ...(air && twilight ? { UNDER_AIR: 1 } : {}),
    ...(twilight ? { TWILIGHT: 1 } : {}),
    ...(real ? { REAL_UNITS: 1 } : {}),
  };
  patchShader(material, 'within-edges', real ? lightWithinEdges : null);
  if (!dust && !water && !twilight) {
    patchShader(material, 'body-light', null);
    return;
  }
  patchShader(material, 'body-light', (shader) => {
    if (dust) {
      shader.uniforms['uLoose'] = { value: dust.loose };
      shader.uniforms['uGroundAlbedo'] = { value: dust.albedo };
      shader.uniforms['uWhite'] = { value: [...(white ?? [1, 1, 1])] };
    }
    if (water) {
      shader.uniforms['uAir'] = { value: [...water.air] };
      shader.uniforms['uStraight'] = { value: water.inMap ? 2 : 0 };
      shader.uniforms['uSeaTint'] = { value: [...(water.tint ?? [1, 1, 1])] };
    }
    if (air) {
      shader.uniforms['uSeaAir'] = { value: [...air.sea] };
      shader.uniforms['uLandAir'] = { value: [...air.land] };
      shader.uniforms['uDust'] = { value: [...air.grains, air.dust] };
      if (real) shader.uniforms['uHazeLow'] = { value: air.low ?? 1 };
    }
    if (twilight) Object.assign(shader.uniforms, twilightUniforms(twilight));
    Object.assign(shader.uniforms, overhead);
    shader.fragmentShader = replaceChunk(
      replaceChunk(shader.fragmentShader, 'lights_lambert_pars_fragment', LIGHT),
      'map_fragment',
      WATER,
    );
  });
}
