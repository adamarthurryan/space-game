/**
 * How bodies send back their stars' light (sprint 16d's step 8). Three.js's Lambert material is right for most, and
 * two things are added to it where a body has them:
 *
 * - **Loose ground with no air over it** (`dustLight`). A full Moon is as bright at its edge as in its middle, where
 *   a Lambert ball darkens. Light goes into dust and comes back out of it: once scattered in dark dust, which is
 *   the Lommel-Seeliger law, and many times over in bright ice, which comes near to Lambert's.
 * - **The stars' glint on open water** (`glint`): facets of a sea roughened by wind, each a mirror.
 *
 * The functions here are what the shader does, for tests, and its code is under them: change both together.
 */

import type { MeshLambertMaterial } from 'three';
import { patchShader, replaceChunk } from './shaderPatches';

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

/** m/s: the mean wind over the Earth's seas, for every world's, as no world stores its own. */
const WIND = 7;
/**
 * The variance of a sea's slopes under that wind, up and across it together: Cox & Munk 1954 (J. Opt. Soc. Am.
 * 44, 838), who measured it from photographs of this very glint.
 */
export const SEA_SLOPES = 0.003 + 0.00512 * WIND;
/** What still water sends back of light from straight above: its index is 1.34. */
const WATER_MIRROR = 0.0211;
/** Optical depth of the Earth's clear air straight up, in red, green and blue light: Rayleigh's scattering alone. */
const EARTH_AIR: Rgb = [0.041, 0.098, 0.235];
/** kg/m² of the Earth's air. */
const EARTH_COLUMN = 10_330;

/**
 * A world's air in the glint's way, as that optical depth: as if all air were the Earth's, by its weight, and never more
 * than the Earth has. Half the worlds with seas have over 9 bar, which would redden and hide sea and land alike;
 * until the map draws that (sprint 16d's step 9), a glint alone in deep red would look like lava.
 */
export function clearAir(pressure: number, gravity: number): Rgb {
  const share = Math.min(1, (pressure * PA_PER_BAR) / gravity / EARTH_COLUMN);
  return [EARTH_AIR[0] * share, EARTH_AIR[1] * share, EARTH_AIR[2] * share];
}

/** How many times the air straight above a slanting ray goes through: Rozenberg's, right to the horizon (40). */
const airmass = (x: number): number => 1 / (x + 0.025 * Math.exp(-11 * x));

/** The share of facets seen past the others, of a slope variance `s` (Smith's, as Walter et al. 2007 fit it). */
function unhidden(x: number, s: number): number {
  const a = x / Math.sqrt(s * Math.max(1 - x * x, 1e-6));
  return a >= 1.6 ? 1 : (3.535 * a + 2.181 * a * a) / (1 + 2.276 * a + 2.577 * a * a);
}

/**
 * The light a rough sea mirrors to the eye, over the light that falls on ground square to the star. All three
 * are unit vectors, from the place seen.
 *
 * Cox & Munk's Gaussian slopes, as a microfacet reflection: Beckmann's distribution is the same one (Walter et al.
 * 2007, "Microfacet Models for Refraction through Rough Surfaces"), with Schlick's Fresnel term. The air
 * dims it both ways, blue most, so it yellows as it nears the edge of the disc: by what a slanting way goes through past
 * the straight one, down and up, as the star's light and the maps' colours are already as seen from straight above.
 */
export function glint(normal: Rgb, toStar: Rgb, toEye: Rgb, air: Rgb): Rgb {
  const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const star = dot(normal, toStar);
  if (star <= 0) return [0, 0, 0];
  const eye = Math.max(dot(normal, toEye), 1e-3);
  const sum: Rgb = [toStar[0] + toEye[0], toStar[1] + toEye[1], toStar[2] + toEye[2]];
  const length = Math.max(Math.hypot(...sum), 1e-6);
  const facet = Math.max(dot(normal, sum) / length, 1e-3);
  const f2 = facet * facet;
  const facets = Math.exp((f2 - 1) / (f2 * SEA_SLOPES)) / (Math.PI * SEA_SLOPES * f2 * f2);
  const across = clamp01(dot(toEye, sum) / length);
  const mirror = WATER_MIRROR + (1 - WATER_MIRROR) * (1 - across) ** 5;
  const seen = unhidden(star, SEA_SLOPES) * unhidden(eye, SEA_SLOPES);
  const light = (facets * mirror * seen) / (4 * eye);
  const way = airmass(star) + airmass(eye) - 2;
  const through = (c: number) => light * Math.exp(-c * way);
  return [through(air[0]), through(air[1]), through(air[2])];
}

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
#ifdef OPEN_WATER
uniform vec3 uAir;
uniform float uClear;
float openWater = 0.0;
float airmass( const in float x ) { return 1.0 / ( x + 0.025 * exp( -11.0 * x ) ); }
float unhidden( const in float x ) {
  float a = x / sqrt( ${f(SEA_SLOPES)} * max( 1.0 - x * x, 1e-6 ) );
  return a >= 1.6 ? 1.0 : ( 3.535 * a + 2.181 * a * a ) / ( 1.0 + 2.276 * a + 2.577 * a * a );
}
vec3 glint( const in vec3 toStar, const in vec3 toEye, const in float star, const in float eye, const in vec3 n ) {
  vec3 h = normalize( toStar + toEye );
  float facet = max( dot( n, h ), 1e-3 );
  float f2 = facet * facet;
  float facets = exp( ( f2 - 1.0 ) / ( f2 * ${f(SEA_SLOPES)} ) ) / ( ${f(Math.PI * SEA_SLOPES)} * f2 * f2 );
  float mirror = ${f(WATER_MIRROR)} + ${f(1 - WATER_MIRROR)} * pow( 1.0 - saturate( dot( toEye, h ) ), 5.0 );
  float light = facets * mirror * unhidden( star ) * unhidden( eye ) / ( 4.0 * eye );
  return light * exp( -uAir * ( airmass( star ) + airmass( eye ) - 2.0 ) );
}
#endif
#include <lights_lambert_pars_fragment>
void RE_Direct_Body( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float toStar = dot( geometryNormal, directLight.direction );
  if ( toStar <= 0.0 ) return;
  float toEye = max( dot( geometryNormal, geometryViewDir ), 1e-3 );
#ifdef LOOSE_GROUND
  vec3 share = mix( vec3( toStar ), dustLight( material.diffuseColor * uGroundAlbedo, toStar, toEye ), uLoose ) * uWhite;
#else
  vec3 share = vec3( toStar );
#endif
  reflectedLight.directDiffuse += share * directLight.color * BRDF_Lambert( material.diffuseColor );
#ifdef OPEN_WATER
  if ( openWater > 0.0 )
    reflectedLight.directDiffuse += openWater * uClear * directLight.color * glint( directLight.direction, geometryViewDir, toStar, toEye, geometryNormal );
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
   * colour (the real Earth); the air over it (`clearAir`); and the haze its shell is drawn with, 0 to 1, which
   * hides that share of the glint on its way down and again on its way up.
   */
  water: { from: 'alpha' | 'colour'; air: Rgb; haze: number } | null;
}

/**
 * Gives a Lambert material this light. Bodies that need the same parts share a compiled program; what is a
 * body's own is in uniforms. One with neither has three.js's own shader. Call it again when its map changes kind.
 */
export function lightBody(material: MeshLambertMaterial, { dust, water, white }: BodyLight): void {
  const others = Object.entries(material.defines ?? {}).filter(
    ([name]) => name !== 'LOOSE_GROUND' && name !== 'OPEN_WATER',
  );
  material.defines = {
    ...Object.fromEntries(others),
    ...(dust ? { LOOSE_GROUND: 1 } : {}),
    ...(water ? { OPEN_WATER: water.from === 'colour' ? 2 : 1 } : {}),
  };
  if (!dust && !water) {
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
      shader.uniforms['uClear'] = { value: (1 - water.haze) ** 2 };
    }
    shader.fragmentShader = replaceChunk(
      replaceChunk(shader.fragmentShader, 'lights_lambert_pars_fragment', LIGHT),
      'map_fragment',
      WATER,
    );
  });
}
