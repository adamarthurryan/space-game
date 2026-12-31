/**
 * The light that air catches past the edge of day (sprint 16d's closing changes): twilight, by how high a world's air stands and how much it
 * scatters, and with no constant for looks. It is drawn at the day side's one exposure, so on most worlds it is a narrow, faint edge.
 *
 * Two functions say all of it. `caught` is how much starlight air takes from each square metre of the ground under it, its star high, low or under the
 * horizon: some way past the edge of day the world's shadow has not yet risen through all the air. `skyLight` is what clear or dusty air sends down
 * of that. They are written here twice, for tests and as the shader's code: change both together.
 */

import type { MeshLambertMaterial } from 'three';
import type { Rgb } from './bodyLight';
import { patchShader, replaceChunk } from './shaderPatches';

const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);
const FOUR_OVER_PI = 4 / Math.PI;
/** Past so many scale heights no light is left, and a shader's numbers would run out. */
const DARK = 60;

/** Chapman's function: how many times the air straight up lies on the way to a star at this cosine (0 to 1), round a world so many scale heights in radius.
 * By a bound of the error function good to some 5% (Abramowitz & Stegun 7.1.13). */
const slanting = (up: number, tall: number): number => {
  const y = up * Math.sqrt(tall / 2);
  return Math.sqrt(2 * tall) / (y + Math.sqrt(y * y + FOUR_OVER_PI));
};

/**
 * The share of a star's light that deep air catches over each square metre of ground, over that on ground square to the star. By day it is
 * the cosine of the star's height, `up`; at sunset about √(2 / πR), a world's radius R in scale heights (`tall`): 0.027 on the Earth; and after that it falls as the
 * air does with height, as only air higher than the shadow's edge, R (1 / cos − 1), is still lit.
 *
 * Exactly: light that grazes a world at a height z has gone through X e^−z of its air, and ∫ e^−z exp(−X e^−z) dz = 1 / X where X is large; and X
 * is Chapman's function at the ground, on both sides of the horizon.
 */
export function caught(up: number, tall: number): number {
  if (up >= 0) return 1 / slanting(up, tall);
  const shadow = tall * (1 / Math.sqrt(Math.max(1 - up * up, 1e-6)) - 1);
  return (
    1 /
    (2 * Math.sqrt((Math.PI * tall) / 2) * Math.exp(Math.min(shadow, DARK)) - slanting(-up, tall))
  );
}

/** Optical depth, straight up, of the Earth's ozone in red, green and blue light: 300 Dobson units, by its cross sections at 602, 550 and
 * 450 nm (Chappuis's bands; general knowledge). It takes most of the last light but the blue. Every world with oxygen is given as much. */
export const OZONE: Rgb = [0.041, 0.027, 0.0014];
/** Scale heights up that ozone lies: the Earth's, some 22 km. */
const OZONE_AT = 3;
/** How many times its thickness the star's light goes through it: past sunset in and out again. */
const throughOzone = (up: number, tall: number): number => {
  const far = 1 + OZONE_AT / tall;
  const once = (x: number) => 1 / Math.sqrt(1 - (1 - x * x) / (far * far));
  return up >= 0 ? once(up) : 2 * once(0) - once(-up);
};

/** A world's air for its twilight. */
export interface Twilight {
  /** Its radius in scale heights of what catches the light: `airHeight`'s, of its gas or its smog. */
  tall: number;
  /** Optical depth straight up of its gas and dust, in red, green and blue, all of it true. */
  depth: Rgb;
  /** …of its ozone. */
  ozone: Rgb;
  /** What is seen of it is its air's own top, a giant's, smog or a deck of acid, and no ground under clear air: that is lit as `caught` says. */
  deck: boolean;
}

/**
 * What the sky sends down past what the star does itself, over the star's light on ground square to it: half of what the air scatters, less
 * what is scattered back on the way. By day `airThrough` counts light scattered onward as coming straight through, so only what it
 * leaves out is given here: hardly any with the star some way up.
 */
export function skyLight(
  up: number,
  { tall, depth, ozone }: Pick<Twilight, 'tall' | 'depth' | 'ozone'>,
): Rgb {
  const c = caught(up, tall);
  const o = throughOzone(up, tall);
  return depth.map((d, k) => {
    const down = (0.5 * d) / ((1 + d / c) * (1 + 0.5 * d));
    const counted = Math.max(up, 0) * (1 / (1 + (0.5 * d) / c) - Math.exp(-d / c));
    return Math.max(down - counted, 0) * Math.exp(-ozone[k]! * o);
  }) as never;
}

/**
 * How bright the thin edge of air round the disc is under a star at a cosine `up`, over what it is at noon. It is seen where the way along it first grows clear, and
 * there the star's own light comes through 1 / √(2πR) of what it would at the ground.
 */
export function limbLight(up: number, tall: number): number {
  const x = caught(up, tall) * Math.sqrt(2 * Math.PI * tall);
  return clamp01(x / (1 + x));
}

const f = (x: number): string => x.toFixed(6);

/** The uniforms the shaders below take. */
export const twilightUniforms = ({ tall, depth, ozone, deck }: Twilight) => ({
  uTall: { value: tall },
  uSky: { value: [...depth] },
  uOzone: { value: [...ozone] },
  uDeck: { value: deck ? 1 : 0 },
});

/** `caught` and `limbLight` in GLSL. */
export const CAUGHT = /* glsl */ `
float slanting( const in float up, const in float tall ) {
  float y = up * sqrt( 0.5 * tall );
  return sqrt( 2.0 * tall ) / ( y + sqrt( y * y + ${f(FOUR_OVER_PI)} ) );
}
float caught( const in float up, const in float tall ) {
  if ( up >= 0.0 ) return 1.0 / slanting( up, tall );
  float shadow = tall * ( 1.0 / sqrt( max( 1.0 - up * up, 1e-6 ) ) - 1.0 );
  return 1.0 / ( 2.0 * sqrt( ${f(Math.PI / 2)} * tall ) * exp( min( shadow, ${f(DARK)} ) ) - slanting( - up, tall ) );
}
float limbLight( const in float up, const in float tall ) {
  float x = caught( up, tall ) * sqrt( ${f(2 * Math.PI)} * tall );
  return x / ( 1.0 + x );
}
`;

/** …and `skyLight`, for a star at a cosine `up` whose `caught` is worked out already. */
export const SKY_LIGHT = /* glsl */ `
float ozoneOnce( const in float x, const in float tall ) {
  float far = 1.0 + ${f(OZONE_AT)} / tall;
  return inversesqrt( 1.0 - ( 1.0 - x * x ) / ( far * far ) );
}
vec3 skyLight( const in float up, const in float c, const in float tall, const in vec3 depth, const in vec3 ozone ) {
  float o = up >= 0.0 ? ozoneOnce( up, tall ) : 2.0 * ozoneOnce( 0.0, tall ) - ozoneOnce( - up, tall );
  vec3 down = 0.5 * depth / ( ( 1.0 + depth / c ) * ( 1.0 + 0.5 * depth ) );
  vec3 counted = max( up, 0.0 ) * ( 1.0 / ( 1.0 + 0.5 * depth / c ) - exp( - depth / c ) );
  return max( down - counted, 0.0 ) * exp( - ozone * o );
}
`;

/**
 * Gives a shell of clouds its twilight: broken water cloud is lit by the clear air over it, and smog and acid decks catch the light themselves.
 * `depth` is of the air over the clouds.
 */
export function lightClouds(material: MeshLambertMaterial, twilight: Twilight): void {
  patchShader(material, 'cloud-twilight', (shader) => {
    Object.assign(shader.uniforms, twilightUniforms(twilight));
    shader.fragmentShader = replaceChunk(
      shader.fragmentShader,
      'lights_lambert_pars_fragment',
      /* glsl */ `
uniform float uTall;
uniform vec3 uSky;
uniform vec3 uOzone;
uniform float uDeck;
${CAUGHT}
${SKY_LIGHT}
#include <lights_lambert_pars_fragment>
void RE_Direct_Clouds( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float up = dot( geometryNormal, directLight.direction );
  float held = caught( up, uTall );
  if ( held <= 1e-7 ) return;
  vec3 got = uDeck > 0.0 ? vec3( held ) : max( up, 0.0 ) + skyLight( up, held, uTall, uSky, uOzone );
  reflectedLight.directDiffuse += got * directLight.color * BRDF_Lambert( material.diffuseColor );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Clouds
`,
    );
  });
}
