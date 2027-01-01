/**
 * The steps from a scene's light to a picture on the screen (sprint 16e; "The sensors view" in planning/sprint-16e.md), each a shader over the
 * whole grid. What a sensor does to the light is `model/sensing/`'s; its formulas are here in GLSL too: change both together
 * (`test/smoke/shaders.mjs` compares them).
 *
 * scene (`SensorBodies`) → `optics` across, then down, and points added (`pointSource.ts`) → `counts` → `shown`; and two small
 * copies to be read back, `brightest` and `sample`.
 *
 * **Another sensor** is another step in place of `counts` (and of `shown`, if it has no stretch): it starts from the same picture, sharp as the
 * optics let it be and in real light.
 */

import {
  GLSL3,
  Matrix3,
  Mesh,
  NoBlending,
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
import { RINGS_FROM, type Stretch } from '../../../model/sensing';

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
 * `electrons` and `noiseOf`, of `model/sensing/ccd.ts`, and the full well: what a pixel counts of an amount of light, over a full well. `each` is how
 * many electrons one unit of light comes to, and `rest` the noise there is without any, squared.
 */
export const COUNT = /* glsl */ `
vec3 counted( const in vec3 light, const in vec3 each, const in float rest, const in float well, const in vec3 chance ) {
  vec3 n = light * each;
  n += chance * sqrt( max( n, 0.0 ) + rest );
  return min( n, well ) / well;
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
float pointShare( const in vec2 d, const in float finest ) {
  float rings = smoothstep( ${RINGS_FROM[0].toFixed(1)}, ${RINGS_FROM[1].toFixed(1)}, finest );
  float share = 0.0;
  if ( rings < 1.0 ) {
    float wide = max( 0.344262295 * finest, 1e-3 ) * 1.414213562;
    share += ( 1.0 - rings ) * across( d.x, wide ) * across( d.y, wide );
  }
  if ( rings > 0.0 ) {
    float k = 3.832743037 / finest;
    vec4 j = vec4(
      jinc( k * length( d + vec2( - 0.25, - 0.25 ) ) ),
      jinc( k * length( d + vec2( - 0.25, 0.25 ) ) ),
      jinc( k * length( d + vec2( 0.25, - 0.25 ) ) ),
      jinc( k * length( d + vec2( 0.25, 0.25 ) ) ) );
    share += rings * 0.785398163 * 1.4884 / ( finest * finest ) * dot( j, j ) * 0.25;
  }
  return share;
}
`;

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
   * wide as each channel's wavelength makes it.
   */
  optics: /* glsl */ `${HEAD}
uniform mat3 uMix;
uniform vec3 uBlur;
uniform ivec2 uWay;
void main() {
  ivec2 at = ivec2( gl_FragCoord.xy );
  ivec2 last = textureSize( uFrom, 0 ) - 1;
  int reach = int( ceil( 3.5 * max( uBlur.r, max( uBlur.g, uBlur.b ) ) - 0.3 ) );
  vec3 k = - 0.5 / max( uBlur * uBlur, vec3( 1e-6 ) );
  vec3 sum = vec3( 0.0 );
  vec3 all = vec3( 0.0 );
  for ( int i = - reach; i <= reach; i ++ ) {
    vec3 w = exp( k * float( i * i ) );
    sum += w * ( uMix * texelFetch( uFrom, clamp( at + i * uWay, ivec2( 0 ), last ), 0 ).rgb );
    all += w;
  }
  outColor = vec4( sum / all, 1.0 );
}`,

  /** Light to electrons, with their grain, up to a full well: as a share of that, as more than 65,504 is past a float16. */
  counts: /* glsl */ `${HEAD}
uniform vec3 uEach;
uniform float uRest;
uniform float uWell;
uniform uint uSeed;
${GRAIN}${COUNT}
void main() {
  vec3 light = texelFetch( uFrom, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  outColor = vec4( counted( light, uEach, uRest, uWell, grain( uvec2( gl_FragCoord.xy ), uSeed ) ), 1.0 );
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
    uWay: { value: [1, 0] },
  }),
  counts: () => ({
    uEach: { value: new Vector3() },
    uRest: { value: 0 },
    uWell: { value: 1 },
    uSeed: { value: 0 },
  }),
  shown: () => ({
    uBalance: { value: new Vector3(1, 1, 1) },
    uPoints: { value: new Vector2(0, 1) },
    uLog: { value: false },
    uColour: { value: false },
    uWell: { value: 1 },
  }),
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

  draw(name: PassName, from: Texture, to: WebGLRenderTarget | null): void {
    const material = this.material(name);
    material.uniforms['uFrom']!.value = from;
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const m of this.materials.values()) m.dispose();
    this.quad.geometry.dispose();
  }
}
