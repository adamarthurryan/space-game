/**
 * Shadows of bodies on each other, and of rings on their planet and back, in the sensors view alone (sprint 16e's step 14e). A star's light at a place is dimmed by
 * the share of its disc that is hidden from there (`foundation/math/shadows.ts`), so an umbra and its penumbra come by themselves, as wide as they are. Every place
 * asks it: ground, clouds, rings, and each of the places that the light of a world's air is added up from (`haze.ts`).
 *
 * All materials of a `BodyLayer` share one set of uniforms, as its bodies are drawn one at a time (`sensor/sensorBodies.ts`), which says what may stand in the light.
 *
 * Left out: that stars are darker towards their edge; light bent and reddened through a planet's air into its shadow; a flattened planet's flattened shadow; the
 * shadow of rings on any body but their own planet. Where two hide a star at once, each is taken to hide its share of what the other leaves.
 *
 * The functions here are what the shader does, for tests: change both together.
 */

import {
  Color,
  ShaderChunk,
  Vector3,
  Vector4,
  type Material,
  type MeshBasicMaterial,
  type Texture,
} from 'three';
import { patchShader, replaceChunk } from './shaderPatches';

/**
 * The most bodies that are taken to stand in the light of one: the largest of those whose shadows fall on it (`SensorBodies.castersOf`). No planet of the Solar
 * System has more than three large moons' on it at a time.
 */
export const MOST_CASTERS = 4;

/** How much of a star's light gets through rings that hide `alpha` of what is behind them in their strip (1 − exp(−2τ), `stripAlpha`), at a cosine from their pole. */
export const throughRings = (alpha: number, cosine: number): number =>
  Math.max(1 - alpha, 1e-4) ** (0.5 / Math.max(Math.abs(cosine), 1e-3));

/** `hiddenShare` and `hiddenFrom` in GLSL. By `atan`, as many a GPU's `asin` and `acos` are off by a tenth of the Sun's width. */
export const HIDDEN = /* glsl */ `
float arcSine( const in float x ) { float s = min( x, 1.0 ); return atan( s, sqrt( ( 1.0 - s ) * ( 1.0 + s ) ) ); }
float hiddenShare( const in float own, const in float other, const in float apart ) {
  float q = other / own;
  float d = apart / own;
  if ( d >= 1.0 + q ) return 0.0;
  if ( d <= abs( q - 1.0 ) ) return min( 1.0, q * q );
  float x = clamp( ( ( d - q ) * ( d + q ) + 1.0 ) / ( 2.0 * d ), - 1.0, 1.0 );
  float half_ = sqrt( max( 0.0, ( 1.0 + q - d ) * ( q + d - 1.0 ) * ( 1.0 + x ) / ( 2.0 * d ) ) );
  float its;
  if ( q > 4.0 ) {
    float s = half_ / q;
    its = q * q * s * s * s * ( 2.0 / 3.0 + s * s * ( 0.2 + s * s * 3.0 / 28.0 ) );
  } else {
    float y = clamp( ( d - x ) / q, - 1.0, 1.0 );
    its = q * q * ( atan( half_ / q, y ) - y * half_ / q );
  }
  return min( 1.0, ( atan( half_, x ) - x * half_ + its ) / 3.14159265 );
}
/** Both from the place: a middle and a radius. */
float hiddenFrom( const in vec4 star, const in vec4 other ) {
  float far_ = length( star.xyz );
  float near_ = length( other.xyz );
  if ( near_ >= far_ - star.w ) return 0.0;
  float between = length( star.xyz / far_ - other.xyz / near_ );
  // Well apart, as they mostly are: no angle is over π/2 of its sine.
  if ( between > 1.6 * ( star.w / far_ + other.w / near_ ) ) return 0.0;
  return hiddenShare( arcSine( star.w / far_ ), arcSine( other.w / near_ ), 2.0 * arcSine( 0.5 * between ) );
}
`;

/** What may stand in the light of the body being drawn, in the frame of its camera, km. */
const uniformsFor = (stars: number) => ({
  /** Each star's middle and radius, in the order of the layer's lights. */
  uStarBalls: { value: Array.from({ length: stars }, () => new Vector4(0, 0, 1, 0)) },
  uCasters: { value: Array.from({ length: MOST_CASTERS }, () => new Vector4()) },
  uCasting: { value: 0 },
  /** The body itself. */
  uOwnBall: { value: new Vector4() },
  /** The pole of its rings, and with them: where they begin and end, how many texels their strip has, and how large a pixel is there. 0 texels for none. */
  uRingPole: { value: new Vector3(0, 1, 0) },
  uRingSpan: { value: new Vector4() },
  uRingStrip: { value: null as Texture | null },
  /** What each star's light on its rings comes to, for their own material. */
  uRingLit: { value: Array.from({ length: stars }, () => new Color(0, 0, 0)) },
});

const codeFor = (stars: number): string => /* glsl */ `
#define SHADOWED
uniform vec4 uStarBalls[ ${stars} ];
uniform vec4 uCasters[ ${MOST_CASTERS} ];
uniform int uCasting;
uniform vec4 uOwnBall;
uniform vec3 uRingPole;
uniform vec4 uRingSpan;
uniform sampler2D uRingStrip;
${HIDDEN}
/** What the others leave of a star's light at a place. */
float castersLeft( const in int k, const in vec3 p ) {
  float left = 1.0;
  if ( k >= ${stars} ) return left;
  vec4 star = uStarBalls[ k ] - vec4( p, 0.0 );
  for ( int n = 0; n < ${MOST_CASTERS}; n ++ ) {
    if ( n >= uCasting ) break;
    left *= 1.0 - hiddenFrom( star, uCasters[ n ] - vec4( p, 0.0 ) );
  }
  return left;
}
/** …and what the rings round it do. */
float ringsLeft( const in int k, const in vec3 p ) {
  if ( k >= ${stars} || uRingSpan.z == 0.0 ) return 1.0;
  vec3 star = uStarBalls[ k ].xyz - p;
  float far_ = length( star );
  star /= far_;
  float up = dot( star, uRingPole );
  vec3 from = p - uOwnBall.xyz;
  float way = - dot( from, uRingPole ) / ( abs( up ) < 1e-5 ? 1e-5 : up );
  if ( way <= 0.0 ) return 1.0;
  float span = uRingSpan.y - uRingSpan.x;
  float at = ( length( from + way * star ) - uRingSpan.x ) / span;
  if ( at <= 0.0 || at >= 1.0 ) return 1.0;
  // As fine as a pixel shows it, and as the star's width leaves it.
  float blur = ( uRingSpan.w + 2.0 * way * uStarBalls[ k ].w / far_ ) / max( abs( up ), 0.05 );
  float alpha = textureLod( uRingStrip, vec2( at, 0.5 ), log2( max( 1.0, blur * uRingSpan.z / span ) ) ).a;
  return pow( max( 1.0 - alpha, 1e-4 ), 0.5 / max( abs( up ), 1e-3 ) );
}
float starLeft( const in int k, const in vec3 p ) { return castersLeft( k, p ) * ringsLeft( k, p ); }

// The star whose light is being worked out, all of its light, and the line of sight that air is lit along (\`hazeLight\`).
int starNow = 0;
vec3 starWhole = vec3( 0.0 );
vec3 sightAt = vec3( 0.0 );
vec3 sightTo = vec3( 0.0 );
vec3 wholeLight( const in vec3 dimmed ) { return starWhole; }
void lookFrom( const in vec3 place, const in vec3 toEye ) { sightAt = place; sightTo = toEye; }
float hazeLit( const in float s, const in float tall ) { return starLeft( starNow, sightAt + s * uOwnBall.w / tall * sightTo ); }
`;

/** What stands in the light of the bodies of one layer. */
export class Shadows {
  readonly uniforms: ReturnType<typeof uniformsFor>;
  /** For shaders of our own, after `<common>`. */
  readonly code: string;
  private readonly name: string;

  constructor(stars: number) {
    this.uniforms = uniformsFor(stars);
    this.code = codeFor(stars);
    this.name = `shadows of ${stars}`;
  }

  /** Dims every star's light on a Lambert material, ground or clouds. */
  onGround(material: Material): void {
    patchShader(material, this.name, (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      const light = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
      const lights = ShaderChunk.lights_fragment_begin;
      if (!lights.includes(light)) throw new Error('No point light in the shader');
      shader.fragmentShader = replaceChunk(
        replaceChunk(shader.fragmentShader, 'common', `#include <common>\n${this.code}`),
        'lights_fragment_begin',
        lights.replace(
          light,
          `${light}
    starNow = UNROLLED_LOOP_INDEX;
    starWhole = directLight.color;
    directLight.color *= starLeft( starNow, geometryPosition );`,
        ),
      );
    });
  }

  /** Lights rings by `uRingLit`, less what their planet and others hide. */
  onRings(material: MeshBasicMaterial): void {
    patchShader(material, `${this.name} on rings`, (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = replaceChunk(
        replaceChunk(shader.vertexShader, 'common', '#include <common>\nvarying vec3 vRingAt;'),
        'project_vertex',
        '#include <project_vertex>\nvRingAt = mvPosition.xyz;',
      );
      const stars = this.uniforms.uRingLit.value.length;
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          'common',
          `#include <common>\n${this.code}\nuniform vec3 uRingLit[ ${stars} ];\nvarying vec3 vRingAt;`,
        ),
        'color_fragment',
        /* glsl */ `#include <color_fragment>
  {
    vec3 lit = vec3( 0.0 );
    for ( int k = 0; k < ${stars}; k ++ ) {
      if ( uRingLit[ k ] == vec3( 0.0 ) ) continue;
      vec4 star = uStarBalls[ k ] - vec4( vRingAt, 0.0 );
      lit += uRingLit[ k ] * castersLeft( k, vRingAt ) * ( 1.0 - hiddenFrom( star, uOwnBall - vec4( vRingAt, 0.0 ) ) );
    }
    diffuseColor.rgb *= lit;
  }`,
      );
    });
  }
}
