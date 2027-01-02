/**
 * The steps from a scene's light to a picture on the screen (sprint 16e; "The sensors view" in planning/sprint-16e.md), each a shader over the
 * whole grid. What a sensor does to the light is `model/sensing/`'s; its formulas are here in GLSL too: change both together
 * (`test/smoke/shaders.mjs` compares them).
 *
 * scene (`SensorBodies`) → `optics` across, then down, the halo added (`halo.ts`, by `shrink`, `spread` and `enlarge`) and then points
 * (`pointSource.ts`) → `bin`, across and down, where a real pixel is wider than the picture's → `counts` → `shown`; and two small copies to be read back, `brightest` and `sample`. An
 * exposure that takes time (step 14d) has each picture's light put on top by `add`, and `mean` makes its `counts`.
 *
 * The eye's (`eyePicture.ts`) start from the same picture: `enter`, its glare by the halo's passes, `optics` for its blur in the dark, `pool` to be read
 * back, and `seen` in place of `counts` and `shown`. The thermal sensor's picture is counted as the CCD's is, and then shown by `heat`.
 */

import {
  AddEquation,
  CustomBlending,
  GLSL3,
  Matrix3,
  Mesh,
  NoBlending,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  type IUniform,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import {
  BLEND_STEPS,
  BURNT_OUT,
  GAZE_OF,
  GREY,
  HEAT_COLOURS,
  RINGS_FROM,
  RODS_AT_555,
  SCREEN,
  type Stretch,
} from '../../../model/sensing';
import { HEAT, heatTables } from './heatBodies';

/** `grain`, of `model/sensing/grain.ts`. */
export const GRAIN = /* glsl */ `
uvec3 pcg3d( in uvec3 v ) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 grain( const in uvec2 at, const in uint seed ) {
  vec3 far = ( vec3( pcg3d( uvec3( at, 2u * seed ) ) ) + 0.5 ) / 4294967296.0;
  vec3 way = ( vec3( pcg3d( uvec3( at, 2u * seed + 1u ) ) ) + 0.5 ) / 4294967296.0;
  return sqrt( - 2.0 * log( min( far, 1.0 ) ) ) * cos( 6.283185307 * way );
}
`;

/**
 * `electrons` and `noiseOf`, of `model/sensing/ccd.ts`, and the full well: what a real pixel counts of an amount of light, or the mean of `many`. `each` is how
 * many electrons one unit of light comes to, `rest` the noise there is without any, squared, and `room` what the pixel can hold (`roomIn`).
 */
export const COUNT = /* glsl */ `
vec3 counted( const in vec3 light, const in vec3 each, const in float rest, const in float many, const in float room, const in vec3 chance ) {
  vec3 n = light * each;
  n += chance * sqrt( ( max( n, 0.0 ) + rest ) / many );
  return min( n, room );
}
`;

/**
 * `addedBy`, of `model/sensing/stack.ts`: the electrons that a slice of an exposure adds. `each` is what a whole subframe counts of a unit of light, and the slice, by
 * channel, the part of a subframe from `from` to `to`, `whole` ones and a part `begun`; `rest` is its noise without any light, squared.
 */
export const STACK = /* glsl */ `
vec3 added( const in vec3 light, const in vec3 each, const in vec3 from, const in vec3 to, const in vec3 whole, const in vec3 begun, const in vec3 rest, const in float many, const in float room, const in vec3 chance ) {
  vec3 n = light * each;
  vec3 all = min( n * to, room ) - min( n * from, room ) + whole * min( n, room ) + min( n * begun, room );
  return all + chance * sqrt( ( max( all, 0.0 ) + rest ) / many ) * ( 1.0 - step( room, n ) );
}
`;

/** `shown`, of `model/sensing/stretch.ts`, for a curve that is straight or not (`uLog`), and the screen's own encoding (sRGB). */
export const SHOWN = /* glsl */ `
float stretched( const in float value, const in float black, const in float white, const in bool curved ) {
  float x = clamp( ( value - black ) / max( white - black, 1e-6 ), 0.0, 1.0 );
  return curved ? log( 1000.0 * x + 1.0 ) / log( 1001.0 ) : x;
}
vec3 onScreen( const in vec3 x ) {
  return mix( 1.055 * pow( x, vec3( 1.0 / 2.4 ) ) - 0.055, 12.92 * x, step( x, vec3( 0.0031308 ) ) );
}
`;

/**
 * `sees`, `response`, `colourLeft` and `brightnessOf`, of `model/sensing/eye.ts`. `each` is the cd/m² that one unit of light in each band comes to, `eachByNight` the same
 * to the rods, and `scale` is
 * `responseScale`.
 */
export const EYE = /* glsl */ `
float response( const in float luminance, const in float adapted, const in float scale ) {
  float over = luminance / adapted;
  float x = scale * over;
  return min( 1.0, x * ( 1.0 + over / ( scale * ${BURNT_OUT.toFixed(3)} ) ) / ( 1.0 + x ) );
}
float colourLeft( const in float luminance ) {
  return clamp( 1.0 + log( max( luminance, 1e-9 ) / 5.0 ) / 6.907755279, 0.0, 1.0 );
}
float bothSee( const in float share, const in float cones, const in float rods ) {
  return ( share * cones + ( 1.0 - share ) * rods * ${RODS_AT_555.toFixed(9)} ) / ( share + ( 1.0 - share ) * ${RODS_AT_555.toFixed(9)} );
}
float brightnessOf( const in float cones, const in float rods ) {
  float share = colourLeft( cones );
  for ( int k = 0; k < ${BLEND_STEPS}; k ++ ) share += ( colourLeft( bothSee( share, cones, rods ) ) - share ) / 1.3;
  return bothSee( share, cones, rods );
}
vec3 sees( const in vec3 light, const in vec3 each, const in vec3 eachByNight, const in float adapted, const in float scale, const in vec3 white ) {
  vec3 own = light * white;
  float luminance = brightnessOf( dot( own, each ), dot( light, eachByNight ) );
  if ( ! ( luminance > 0.0 ) ) return vec3( 0.0 );
  float bright = response( luminance, adapted, scale );
  vec3 shown = own / vec3( ${GREY.join(', ')} );
  vec3 hue = mix( vec3( 1.0 ), shown / dot( shown, vec3( ${SCREEN.join(', ')} ) ), colourLeft( luminance ) );
  float room = ( 1.0 - bright ) / max( bright * ( max( hue.r, max( hue.g, hue.b ) ) - 1.0 ), 1e-6 );
  return bright * ( 1.0 + ( hue - 1.0 ) * min( 1.0, room ) );
}
`;

/** `pointShare`, of `model/sensing/optics.ts`. */
export const POINT_SHARE = /* glsl */ `
float jinc( const in float x ) {
  if ( x <= 3.0 ) {
    float t = x * x / 9.0;
    return 2.0 * ( 0.5 + t * ( - 0.56249985 + t * ( 0.21093573 + t * ( - 0.03954289 + t * ( 0.00443319 + t * ( - 0.00031761 + t * 0.00001109 ) ) ) ) ) );
  }
  float t = 3.0 / x;
  float f = 0.79788456 + t * ( 0.00000156 + t * ( 0.01659667 + t * ( 0.00017105 + t * ( - 0.00249511 + t * ( 0.00113653 - t * 0.00020033 ) ) ) ) );
  float a = x - 2.35619449 + t * ( 0.12499612 + t * ( 0.0000565 + t * ( - 0.00637879 + t * ( 0.00074348 + t * ( 0.00079824 - t * 0.00029166 ) ) ) ) );
  return 2.0 * f * cos( a ) / ( x * sqrt( x ) );
}
float erf( const in float x ) {
  float t = 1.0 / ( 1.0 + 0.3275911 * abs( x ) );
  float y = 1.0 - t * ( 0.254829592 + t * ( - 0.284496736 + t * ( 1.421413741 + t * ( - 1.453152027 + t * 1.061405429 ) ) ) ) * exp( - x * x );
  return x < 0.0 ? - y : y;
}
float across( const in float d, const in float wide ) {
  return 0.5 * ( erf( ( d + 0.5 ) / wide ) - erf( ( d - 0.5 ) / wide ) );
}
// A wing is its share, its shoulder in pixels and its slope.
float wingAt( const in vec3 wing, const in float far ) {
  float t = far / wing.y;
  return wing.x * ( wing.z - 2.0 ) / ( 6.283185307 * wing.y * wing.y ) * pow( 1.0 + t * t, - 0.5 * wing.z );
}
vec3 softened( const in vec3 wing ) {
  float shoulder = sqrt( wing.y * wing.y + 0.25 );
  return vec3( wing.x * pow( wing.y / shoulder, wing.z - 2.0 ), shoulder, wing.z );
}
float pointShare( const in vec2 d, const in float finest, const in vec3 wings[ 3 ] ) {
  float rings = smoothstep( ${RINGS_FROM[0].toFixed(1)}, ${RINGS_FROM[1].toFixed(1)}, finest );
  float far = length( d );
  vec3 diffracted = softened( wings[ 0 ] );
  vec3 rough = softened( wings[ 1 ] );
  vec3 dust = softened( wings[ 2 ] );
  float kept = 1.0 - rough.x - dust.x;
  float share = wingAt( rough, far ) + wingAt( dust, far );
  if ( rings < 1.0 ) {
    float wide = max( 0.344262295 * finest, 1e-3 ) * 1.414213562;
    share += ( 1.0 - rings ) * wingAt( diffracted, far );
    if ( far < 6.0 * wide + 1.5 )
      share += ( 1.0 - rings ) * ( kept - diffracted.x ) * across( d.x, wide ) * across( d.y, wide );
  }
  if ( rings > 0.0 ) {
    float k = 3.832743037 / finest;
    vec4 j = vec4(
      jinc( k * length( d + vec2( - 0.25, - 0.25 ) ) ),
      jinc( k * length( d + vec2( - 0.25, 0.25 ) ) ),
      jinc( k * length( d + vec2( 0.25, - 0.25 ) ) ),
      jinc( k * length( d + vec2( 0.25, 0.25 ) ) ) );
    share += kept * rings * 0.785398163 * 1.4884 / ( finest * finest ) * dot( j, j ) * 0.25;
  }
  return share;
}
`;

/** The most that a float16 holds. */
const FULL = 65_504;
/**
 * The most that the blur and the halo may each be, as they are added up in one (`uMost`). A star beside lit ground is past what a float16 holds (`past`),
 * and then half of that, which is still 8 times the brightest ground: what goes over is infinite on some GPUs and no number at all on others.
 */
export const mostLight = (past: boolean): number => (past ? 32_000 : FULL);

const HEAD = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2D;
layout( location = 0 ) out highp vec4 outColor;
uniform sampler2D uFrom;
`;
/** How many pixels a side `brightest` takes the most of, and `sample` takes one of. */
export const BRIGHTEST_OF = 8;
export const SAMPLE_OF = 4;

const SHADERS = {
  /**
   * The mix of the scene's three bands that each channel of the picture counts (`uMix`), and one way of the blur, by a Gaussian as
   * wide as each channel's wavelength makes it, times what is kept of it (`uKeep`).
   */
  optics: /* glsl */ `${HEAD}
uniform mat3 uMix;
uniform vec3 uBlur;
uniform vec3 uKeep;
uniform ivec2 uWay;
uniform float uMost;
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  int reach = int( ceil( 3.5 * max( uBlur.r, max( uBlur.g, uBlur.b ) ) - 0.3 ) );
  vec3 k = - 0.5 / max( uBlur * uBlur, vec3( 1e-6 ) );
  vec3 sum = vec3( 0.0 );
  vec3 all = vec3( 0.0 );
  for ( int i = - reach; i <= reach; i ++ ) {
    vec3 w = exp( k * float( i * i ) );
    sum += w * min( uMix * texelFetch( uFrom, clamp( at + i * uWay, ivec2( 0 ), last ), 0 ).rgb, uMost );
    all += w;
  }
  outColor = vec4( uKeep * sum / all, 1.0 );
}`,

  /**
   * Half the size, each pixel by 4 × 4 of the larger one's. The first copy takes the channels from the bands (`uMix`) and is in units of its own
   * (`uUnit`), in which a star that the scene couldn't hold (over `uOver`) has its true light (`uStar`). The one where the picture's
   * surroundings begin (`uWide`) has them from `uAround`, a scene in its own size.
   */
  shrink: /* glsl */ `${HEAD}
uniform sampler2D uAround;
uniform mat3 uMix;
uniform vec3 uStar;
uniform float uOver;
uniform float uUnit;
uniform bool uWide;
uniform bool uHasAround;
uniform ivec2 uOffset;
uniform mat3 uAroundMix;
uniform float uAroundUnit;
vec3 held( const in vec3 light ) {
  return max( light.r, max( light.g, light.b ) ) > uOver ? uStar : light;
}
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 size = textureSize( uFrom, 0 );
  ivec2 from = 2 * at - uOffset;
  if ( uWide && ( any( lessThan( from, ivec2( 0 ) ) ) || any( greaterThanEqual( from + 1, size ) ) ) ) {
    outColor = vec4( uHasAround ? uAroundUnit * ( uAroundMix * held( texelFetch( uAround, at, 0 ).rgb ) ) : vec3( 0.0 ), 1.0 );
    return;
  }
  const vec4 share = vec4( 0.125, 0.375, 0.375, 0.125 );
  vec3 sum = vec3( 0.0 );
  for ( int y = 0; y < 4; y ++ )
    for ( int x = 0; x < 4; x ++ ) {
      vec3 light = texelFetch( uFrom, clamp( from + ivec2( x, y ) - 1, ivec2( 0 ), size - 1 ), 0 ).rgb;
      if ( ! uWide ) light = held( light );
      sum += share[ x ] * share[ y ] * light;
    }
  outColor = vec4( uUnit * ( uMix * sum ), 1.0 );
}`,

  /**
   * One way of a bell curve `uWidth` pixels wide, times `uShare`. What is off the picture is as its edge is, or dark (`uDark`): then light that
   * falls off it is gone.
   */
  spread: /* glsl */ `${HEAD}
uniform float uWidth;
uniform vec3 uShare;
uniform ivec2 uWay;
uniform bool uDark;
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  int reach = int( ceil( 3.5 * uWidth ) );
  int here = at.x * uWay.x + at.y * uWay.y;
  int end = last.x * uWay.x + last.y * uWay.y;
  vec3 sum = vec3( 0.0 );
  int from = uDark ? max( - reach, - here ) : - reach;
  int to = uDark ? min( reach, end - here ) : reach;
  float k = - 0.5 / ( uWidth * uWidth );
  for ( int i = from; i <= to; i ++ )
    sum += exp( k * float( i * i ) ) * texelFetch( uFrom, clamp( at + i * uWay, ivec2( 0 ), last ), 0 ).rgb;
  outColor = vec4( uShare * sum * 0.3989422804 / uWidth, 1.0 );
}`,

  /** Twice the size, straight between the smaller one's pixels, from `uOffset` of them on. */
  enlarge: /* glsl */ `${HEAD}
uniform ivec2 uOffset;
uniform vec3 uShare;
uniform float uMost;
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  ivec2 near = at / 2 + uOffset;
  ivec2 next = near + 2 * ( at % 2 ) - 1;
  ivec2 a = min( near, last );
  ivec2 b = clamp( next, ivec2( 0 ), last );
  vec3 sum = 0.5625 * texelFetch( uFrom, a, 0 ).rgb + 0.0625 * texelFetch( uFrom, b, 0 ).rgb
    + 0.1875 * ( texelFetch( uFrom, ivec2( a.x, b.y ), 0 ).rgb + texelFetch( uFrom, ivec2( b.x, a.y ), 0 ).rgb );
  outColor = vec4( min( uShare * sum, uMost ), 1.0 );
}`,

  /**
   * One way of a mean over each real pixel, `uWide` of the picture's wide, where that is more than one: the sensor sees nothing finer. One of them has its
   * middle in the picture's. A pixel at its edge counts by the share of it that is within.
   */
  bin: /* glsl */ `${HEAD}
uniform float uWide;
uniform ivec2 uWay;
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 size = textureSize( uFrom, 0 );
  float middle = 0.5 * float( size.x * uWay.x + size.y * uWay.y );
  float here = float( at.x * uWay.x + at.y * uWay.y ) + 0.5 - middle;
  float from = ( floor( here / uWide + 0.5 ) - 0.5 ) * uWide + middle;
  float to = from + uWide;
  vec3 sum = vec3( 0.0 );
  for ( int k = int( floor( from ) ); float( k ) < to; k ++ ) {
    float share = min( to, float( k + 1 ) ) - max( from, float( k ) );
    ivec2 place = at * ( 1 - uWay ) + k * uWay;
    sum += share * min( texelFetch( uFrom, clamp( place, ivec2( 0 ), size - 1 ), 0 ).rgb, 65504.0 );
  }
  outColor = vec4( sum / uWide, 1.0 );
}`,

  /**
   * Light to electrons, with their grain, up to a full well: as a share of that, as more than 65,504 is past a float16. A real pixel wider than the
   * picture's (`uWide`, as for `bin`) has one grain all over.
   */
  counts: /* glsl */ `${HEAD}
uniform vec3 uEach;
uniform float uRest;
uniform float uMany;
uniform float uRoom;
uniform float uWell;
uniform float uWide;
uniform uint uSeed;
${GRAIN}${COUNT}
void main() {
  // A float16 that was added to can have gone over what it holds.
  vec3 light = min( texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb, 65504.0 );
  vec2 middle = 0.5 * vec2( textureSize( uFrom, 0 ) );
  uvec2 at = uWide > 1.0 ? uvec2( floor( ( gl_FragCoord.xy - middle ) / uWide + 0.5 ) + 4096.0 ) : uvec2( gl_FragCoord.xy );
  outColor = vec4( counted( light, uEach, uRest, uMany, uRoom, grain( at, uSeed ) ) / uWell, 1.0 );
}`,

  /** A slice of an exposure put on top of what it has gathered so far (`uSum`): electrons, in float32s, as an hour of them is past what a float16 tells apart. */
  add: /* glsl */ `${HEAD}
uniform sampler2D uSum;
uniform vec3 uEach;
uniform vec3 uPart;
uniform vec3 uTo;
uniform vec3 uWhole;
uniform vec3 uBegun;
uniform vec3 uRest;
uniform float uMany;
uniform float uRoom;
uniform float uWide;
uniform uint uSeed;
${GRAIN}${STACK}
void main() {
  vec3 light = min( texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb, 65504.0 );
  vec2 middle = 0.5 * vec2( textureSize( uFrom, 0 ) );
  uvec2 at = uWide > 1.0 ? uvec2( floor( ( gl_FragCoord.xy - middle ) / uWide + 0.5 ) + 4096.0 ) : uvec2( gl_FragCoord.xy );
  vec3 more = added( light, uEach, uPart, uTo, uWhole, uBegun, uRest, uMany, uRoom, grain( at, uSeed ) );
  outColor = vec4( texelFetch( uSum, ivec2( gl_FragCoord.xy ), 0 ).rgb + more, 1.0 );
}`,

  /** The mean of its subframes so far, as a share of the full well, as `counts` has one: `uShare` is 1 over how many there are in each channel, and over the well. */
  mean: /* glsl */ `${HEAD}
uniform vec3 uShare;
uniform float uFull;
void main() {
  outColor = vec4( min( texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb * uShare, uFull ), 1.0 );
}`,

  /** Counts to what the screen shows: one channel in grey, or three in colour, each times its balance. */
  shown: /* glsl */ `${HEAD}
uniform vec3 uBalance;
uniform vec2 uPoints;
uniform bool uLog;
uniform bool uColour;
uniform float uWell;
${SHOWN}
void main() {
  vec3 n = texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb * uWell * uBalance;
  if ( ! uColour ) n = n.rrr;
  vec3 x = vec3(
    stretched( n.r, uPoints.x, uPoints.y, uLog ),
    stretched( n.g, uPoints.x, uPoints.y, uLog ),
    stretched( n.b, uPoints.x, uPoints.y, uLog ) );
  outColor = vec4( onScreen( x ), 1.0 );
}`,

  /**
   * A thermal camera's counts to the colour of their temperature (`kelvinAt`, `HEAT_COLOURS`), from `uScale.x` to `uScale.y` K. Under `uLeast`
   * electrons nothing was counted for sure: black. `uEach` is how many a W/m²/sr comes to.
   */
  heat: /* glsl */ `${HEAD}
uniform float uWell;
uniform float uEach;
uniform float uLeast;
uniform vec2 uScale;
const vec3 COLOURS[ ${HEAT_COLOURS.length} ] = vec3[](
  ${HEAT_COLOURS.map((c) => `vec3( ${[0, 2, 4].map((k) => (parseInt(c.slice(k, k + 2), 16) / 255).toFixed(4)).join(', ')} )`).join(',\n  ')} );
${HEAT}
void main() {
  float n = texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).r * uWell;
  if ( n < uLeast ) {
    outColor = vec4( 0.0, 0.0, 0.0, 1.0 );
    return;
  }
  float x = ( kelvinAt( n / uEach ) - uScale.x ) / max( uScale.y - uScale.x, 1e-3 );
  float at = ${(HEAT_COLOURS.length - 1).toFixed(1)} * clamp( x, 0.0, 1.0 );
  int k = min( int( at ), ${HEAT_COLOURS.length - 2} );
  // Colder than the scale it goes dark, over the tenth that its colours are short of black by.
  outColor = vec4( mix( COLOURS[ k ], COLOURS[ k + 1 ], at - float( k ) ) * clamp( 1.0 + 9.0 * x, 0.0, 1.0 ), 1.0 );
}`,

  /**
   * The light that the eye's glare leaves where it is (`uKeep`), in units in which a star's true light (`uStar`) fits: the scene has one as
   * anything over `uOver`.
   */
  enter: /* glsl */ `${HEAD}
uniform vec3 uStar;
uniform float uOver;
uniform float uKeep;
void main() {
  vec3 light = texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  if ( max( light.r, max( light.g, light.b ) ) > uOver ) light = uStar;
  outColor = vec4( uKeep * light, 1.0 );
}`,

  /** What an eye shows of the light in it, on the screen. Half a step of chance hides the steps of its soft glare on black. */
  seen: /* glsl */ `${HEAD}
uniform vec3 uEach;
uniform vec3 uNight;
uniform vec3 uWhite;
uniform float uAdapted;
uniform float uScale;
${GRAIN}${EYE}${SHOWN}
void main() {
  vec3 light = min( texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb, 65504.0 );
  float chance = float( pcg3d( uvec3( gl_FragCoord.xy, 0u ) ).x ) / 4294967296.0 - 0.5;
  outColor = vec4( onScreen( sees( light, uEach, uNight, uAdapted, uScale, uWhite ) ) + chance / 255.0, 1.0 );
}`,

  /** The mean light of each square of ${GAZE_OF} pixels, for `gazeOf`. */
  pool: /* glsl */ `${HEAD}
void main() {
  ivec2 from = ivec2( gl_FragCoord.xy ) * ${GAZE_OF};
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  vec3 sum = vec3( 0.0 );
  for ( int y = 0; y < ${GAZE_OF}; y ++ )
    for ( int x = 0; x < ${GAZE_OF}; x ++ )
      sum += min( texelFetch( uFrom, min( from + ivec2( x, y ), last ), 0 ).rgb, 65504.0 );
  outColor = vec4( sum / ${(GAZE_OF ** 2).toFixed(1)}, 1.0 );
}`,

  /** The most light in each square of ${BRIGHTEST_OF} pixels: so that a point isn't missed, as it would be by looking here and there. */
  brightest: /* glsl */ `${HEAD}
void main() {
  ivec2 from = ivec2( gl_FragCoord.xy ) * ${BRIGHTEST_OF};
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  vec3 most = vec3( 0.0 );
  for ( int y = 0; y < ${BRIGHTEST_OF}; y ++ )
    for ( int x = 0; x < ${BRIGHTEST_OF}; x ++ )
      most = max( most, texelFetch( uFrom, min( from + ivec2( x, y ), last ), 0 ).rgb );
  outColor = vec4( most, 1.0 );
}`,

  /** One pixel in each square of ${SAMPLE_OF}, as it was counted. */
  sample: /* glsl */ `${HEAD}
void main() {
  outColor = texelFetch( uFrom, ivec2( gl_FragCoord.xy ) * ${SAMPLE_OF} + ${SAMPLE_OF / 2}, 0 );
}`,
};
export type PassName = keyof typeof SHADERS;

const UNIFORMS: Record<PassName, () => Record<string, IUniform>> = {
  optics: () => ({
    uMix: { value: new Matrix3() },
    uBlur: { value: new Vector3() },
    uKeep: { value: new Vector3(1, 1, 1) },
    uWay: { value: [1, 0] },
    uMost: { value: FULL },
  }),
  shrink: () => ({
    uAround: { value: null },
    uMix: { value: new Matrix3() },
    uStar: { value: new Vector3() },
    uOver: { value: Infinity },
    uUnit: { value: 1 },
    uWide: { value: false },
    uHasAround: { value: false },
    uOffset: { value: [0, 0] },
    uAroundMix: { value: new Matrix3() },
    uAroundUnit: { value: 1 },
  }),
  spread: () => ({
    uWidth: { value: 1 },
    uShare: { value: new Vector3(1, 1, 1) },
    uWay: { value: [1, 0] },
    uDark: { value: false },
  }),
  enlarge: () => ({
    uOffset: { value: [0, 0] },
    uShare: { value: new Vector3(1, 1, 1) },
    uMost: { value: FULL },
  }),
  bin: () => ({
    uWide: { value: 1 },
    uWay: { value: [1, 0] },
  }),
  counts: () => ({
    uEach: { value: new Vector3() },
    uRest: { value: 0 },
    uMany: { value: 1 },
    uRoom: { value: 1 },
    uWide: { value: 1 },
    uWell: { value: 1 },
    uSeed: { value: 0 },
  }),
  add: () => ({
    uSum: { value: null },
    uEach: { value: new Vector3() },
    uPart: { value: new Vector3() },
    uTo: { value: new Vector3() },
    uWhole: { value: new Vector3() },
    uBegun: { value: new Vector3() },
    uRest: { value: new Vector3() },
    uMany: { value: 1 },
    uRoom: { value: 1 },
    uWide: { value: 1 },
    uSeed: { value: 0 },
  }),
  mean: () => ({
    uShare: { value: new Vector3() },
    uFull: { value: 1 },
  }),
  shown: () => ({
    uBalance: { value: new Vector3(1, 1, 1) },
    uPoints: { value: new Vector2(0, 1) },
    uLog: { value: false },
    uColour: { value: false },
    uWell: { value: 1 },
  }),
  heat: () => ({
    uWell: { value: 1 },
    uEach: { value: 1 },
    uLeast: { value: 0 },
    uScale: { value: new Vector2(0, 1) },
    ...heatTables(),
  }),
  enter: () => ({
    uStar: { value: new Vector3() },
    uOver: { value: 1e30 },
    uKeep: { value: 1 },
  }),
  seen: () => ({
    uEach: { value: new Vector3() },
    uNight: { value: new Vector3() },
    uWhite: { value: new Vector3(1, 1, 1) },
    uAdapted: { value: 1 },
    uScale: { value: 1 },
  }),
  pool: () => ({}),
  brightest: () => ({}),
  sample: () => ({}),
};

/** The passes of one renderer. Each is set by its `uniforms` and then drawn from one picture into another, or on the screen (null). */
export class SensorPasses {
  private readonly materials = new Map<PassName, RawShaderMaterial>();
  private readonly quad = new Mesh(new PlaneGeometry(2, 2));
  private readonly scene = new Scene().add(this.quad);
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly renderer: WebGLRenderer;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.quad.frustumCulled = false;
  }

  private material(name: PassName): RawShaderMaterial {
    let m = this.materials.get(name);
    if (!m) {
      m = new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader:
          'in vec3 position;\nvoid main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: SHADERS[name],
        uniforms: { uFrom: { value: null }, ...UNIFORMS[name]() },
        blending: NoBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        depthTest: false,
        depthWrite: false,
      });
      this.materials.set(name, m);
    }
    return m;
  }

  /** What a pass is set by: change the values in place. */
  uniforms(name: PassName): Record<string, IUniform> {
    return this.material(name).uniforms;
  }

  setStretch({ black, white, curve }: Stretch): void {
    const u = this.uniforms('shown');
    (u['uPoints']!.value as Vector2).set(black, white);
    u['uLog']!.value = curve === 'log';
  }

  /** `add`: on top of what is there. */
  draw(name: PassName, from: Texture, to: WebGLRenderTarget | null, add = false): void {
    const material = this.material(name);
    material.blending = add ? CustomBlending : NoBlending;
    material.uniforms['uFrom']!.value = from;
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const m of this.materials.values()) m.dispose();
    const heat = this.materials.get('heat')?.uniforms;
    for (const name of ['uRadiances', 'uKelvins']) (heat?.[name]?.value as Texture)?.dispose();
    this.quad.geometry.dispose();
  }
}
