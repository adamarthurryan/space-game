/**
 * The light that a world's air sends to an eye, in real units (sprint 16e's step 14a): added up along the line of sight, over the disc and beside
 * it by the one rule, so that both sides of the limb give the same where they meet. For the sensors view alone; the map has `airLight` and its shell.
 *
 * By day and seen from above it is `airLight`. That goes by how high the star stands over the ground under the line of sight, which near the limb is
 * not where the air is that one sees: the line goes through it some degrees nearer the eye, and some scale heights up. There it may still be day.
 *
 * So light scattered once is added up: at each place on the line, the star's light that is left there (Chapman's function, `caught`), times the
 * air, times what is left of it on the way out. Light scattered more than once comes on top by the same factor as in `airLight`, which is Hapke's.
 *
 * What stands between the star and a place on the line dims its light there (`Lit`; step 14e, `shadows.ts`).
 *
 * Written twice, here for tests and as the shader's code: change both together.
 */

import {
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusDstAlphaFactor,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Camera,
  type MeshLambertMaterial,
  type PointLight,
  type SphereGeometry,
} from 'three';
import type { Rgb } from './bodyLight';
import { lightWithinEdges, patchShader, replaceChunk } from './shaderPatches';
import type { Shadows } from './shadows';
import { CAUGHT, caught, SKY_LIGHT, twilightUniforms, type Twilight } from './twilight';

/** What hazes a world, for `hazeLight`. */
export interface Haze {
  /** Its radius in scale heights of its air. */
  tall: number;
  /** Optical depth straight up of its clear air, from the sphere that it is drawn on: red, green and blue. */
  gas: Rgb;
  /** …of the dust in it, and how much of each colour its grains give back. */
  dust: number;
  grains: Rgb;
  /** The dust's own scale height, over the air's: under 1 where rain keeps it low. */
  low: number;
}

/** A line of sight past a world. All are cosines at the place where it meets the ground, or if it misses that, where it passes nearest to it. */
export interface Sight {
  /** Of the star's height there, and of the eye's: 0 for a line that misses the ground. */
  up: number;
  eye: number;
  /** Between the way to the star and the way to the eye. */
  apart: number;
  /** How high over the ground it passes, scale heights; null for one that meets the ground. */
  over: number | null;
}

/** The share of the star's light that others leave at a place on the line of sight: so many scale heights from where it meets the ground, towards the eye. */
export type Lit = (s: number) => number;
const ALL_LIT: Lit = () => 1;

/** Gauss and Legendre's places and weights for eight, by halves (Abramowitz & Stegun, table 25.4). */
const PLACES = [0.1834346425, 0.5255324099, 0.7966664774, 0.9602898565] as const;
const WEIGHTS = [0.3626837834, 0.3137066459, 0.2223810345, 0.1012285363] as const;
/**
 * Where the sum begins and ends: nothing is seen through an optical depth of over 5, and five scale heights over where the
 * air is clear there is none to speak of. With eight places it is then within 6% of a sum in 20,000 steps, and mostly within 3.
 */
const TOO_DEEP = 5;
const ABOVE = 5;

/** Of light scattered many times, by what one grain gives back: Hapke's r₀ for a deep cloud of such grains. */
const deepCloud = (given: number): number => {
  const lost = Math.sqrt(Math.max(1 - given, 0));
  return (1 - lost) / (1 + lost);
};
/** …and the other way: what a grain gives back in a deep cloud of this colour. */
const grainsOf = (colour: number): number => 1 - ((1 - colour) / (1 + colour)) ** 2;
/** Of a star's light caught over the ground (`caught`), less than this lights nothing, not even higher air nearer the eye. */
export const LEAST_HELD = 1e-14;
/** Past so much, deeper is no different. */
const DEEPEST = 1e6;

/** How many of the air's own thickness straight up a line goes through, at a cosine to the vertical (Chapman's function). */
const way = (cosine: number, tall: number): number => 1 / caught(cosine, tall);

/**
 * The light scattered once along a line of sight, by clear air and by dust: the sum that is a whole one for air so deep that it hides the star and is clear to the
 * eye. Over four, and times the star's light over π, it is what comes from grains that scatter evenly.
 */
export function scatteredOnce(
  { tall, gas, dust, low }: Omit<Haze, 'grains'>,
  { up, eye, apart, over }: Sight,
  lit = ALL_LIT,
): { clear: Rgb; gritty: Rgb } {
  const high = over ?? 0;
  const e = over === null ? Math.max(eye, 0) : 0;
  const radius = tall + high;
  const level = levelOf({ gas, dust, low }, high);
  const least = Math.max(Math.min(...level), 1e-9);
  // What can be seen begins where the way out is clear enough. The first guess takes it as slanting as at the bottom, and is too high.
  const from = (slant: number) => Math.max(0, Math.log((least * way(slant, tall)) / TOO_DEEP));
  const lowest = from(Math.sqrt(e * e + (2 * from(e)) / tall));
  const ways = (over === null ? 1 : 2) * way(e, tall) + way(Math.max(up, 0), tall);
  const highest = Math.log(1 + Math.max(...level) * ways) + ABOVE;
  /** How far along the line it has risen by so much. */
  const along = (rise: number) => {
    const q = 2 * radius * rise + rise * rise;
    return q / Math.max(radius * e + Math.sqrt(radius * radius * e * e + q), 1e-6);
  };
  const clear: [number, number, number] = [0, 0, 0];
  const gritty: [number, number, number] = [0, 0, 0];
  const add = (s: number, weight: number) => {
    const q = 2 * radius * e * s + s * s;
    const r = Math.sqrt(radius * radius + q);
    const z = high + q / (r + radius);
    const star = (radius * up + s * apart) / r;
    const out = (radius * e + s) / r;
    const air = Math.exp(-z);
    // Dust's column goes by its own scale height, and its light by how thick it lies here.
    const grit = dust * Math.exp(-z / low);
    const share = weight * lit(s);
    const column = way(star, tall) + way(out, tall);
    const hidden = grit * (way(star, tall / low) + way(out, tall / low));
    for (const k of [0, 1, 2] as const) {
      const left = share * Math.exp(-gas[k] * air * column - hidden);
      clear[k] += left * gas[k] * air;
      gritty[k] += (left * grit) / low;
    }
  };
  const gather = (a: number, b: number, side: 1 | -1) =>
    PLACES.forEach((x, n) => {
      for (const at of [x, -x])
        add(side * (0.5 * (a + b) + 0.5 * at * (b - a)), 0.5 * (b - a) * WEIGHTS[n]!);
    });
  gather(along(lowest), along(highest), 1);
  if (over !== null) gather(0, along(highest), -1);
  return { clear, gritty };
}
/** Optical depth straight up, all of it, from a height in scale heights. */
const levelOf = ({ gas, dust, low }: Pick<Haze, 'gas' | 'dust' | 'low'>, high: number): Rgb =>
  gas.map((g) => g * Math.exp(-high) + dust * Math.exp(-high / low)) as never;

/**
 * What the air along a line of sight sends back of a star's light, as a Lambert surface's albedo square to the star would (times the star's light over π), in red,
 * green and blue. `deck`: it is no clear air but the top of a closed cloud or smog of this colour. What it is drawn on is then not ground but more of the same.
 */
export function hazeLight(haze: Haze, sight: Sight, deck: Rgb | null = null, lit = ALL_LIT): Rgb {
  const { tall, grains } = haze;
  const { up, eye, over } = sight;
  const { clear, gritty } = scatteredOnce(haze, sight, lit);
  const e = over === null ? Math.max(eye, 0) : 0;
  const wayOut = (over === null ? 1 : 2) * way(e, tall);
  const both = way(up, tall) + wayOut;
  const many = (1 + 2 * caught(up, tall)) * (1 + 2 * caught(e, tall));
  return levelOf(haze, over ?? 0).map((level, k) => {
    let once = clear[k]! + gritty[k]!;
    let deep = Math.min(level * both, DEEPEST);
    let given = (clear[k]! + gritty[k]! * grains[k]!) / Math.max(once, 1e-12);
    if (deck) {
      given = grainsOf(deck[k]!);
      if (over === null) {
        // Under the top of a cloud there is no end to it: as of even, flat cloud.
        once += (lit(0) * Math.exp(-level * both) * wayOut) / both;
        deep = DEEPEST;
      }
    }
    const bright = deepCloud(given);
    const times = (given * deep) / Math.max(1 - Math.exp(-deep), 1e-6);
    return (0.25 * once * bright * times) / Math.max(bright + (given * deep) / many, 1e-9);
  }) as never;
}

const f = (x: number): string => x.toExponential(9);

/** `hazeLight` in GLSL, after `CAUGHT`, and after `Shadows.code` if there may be shadows: `over` is under 0 for a line that meets the ground, and `deck`'s red for clear air. */
export const HAZE = /* glsl */ `
#ifndef SHADOWED
vec3 wholeLight( const in vec3 dimmed ) { return dimmed; }
void lookFrom( const in vec3 place, const in vec3 toEye ) {}
float hazeLit( const in float s, const in float tall ) { return 1.0; }
#endif
struct Haze { float tall; vec3 gas; vec4 dust; float low; };
struct HazeSum { vec3 clear; vec3 gritty; };
float airWay( const in float x, const in float tall ) { return 1.0 / caught( x, tall ); }
void addHaze( const in Haze h, const in float radius, const in float high, const in float up, const in float e, const in float apart, const in float s, const in float weight, inout HazeSum sum ) {
  float q = 2.0 * radius * e * s + s * s;
  float r = sqrt( radius * radius + q );
  float z = high + q / ( r + radius );
  float star = ( radius * up + s * apart ) / r;
  float outward = ( radius * e + s ) / r;
  float air = exp( - z );
  vec3 hidden = h.gas * air * ( airWay( star, h.tall ) + airWay( outward, h.tall ) );
  float grit = 0.0;
  if ( h.dust.a > 0.0 ) {
    grit = h.dust.a * exp( - z / h.low );
    hidden += grit * ( airWay( star, h.tall / h.low ) + airWay( outward, h.tall / h.low ) );
  }
  vec3 left = weight * hazeLit( s, h.tall ) * exp( - hidden );
  sum.clear += left * h.gas * air;
  sum.gritty += left * grit / h.low;
}
void gatherHaze( const in Haze h, const in float radius, const in float high, const in float up, const in float e, const in float apart, const in float a, const in float b, const in float side, inout HazeSum sum ) {
  const vec4 places = vec4( ${PLACES.map(f).join(', ')} );
  const vec4 weights = vec4( ${WEIGHTS.map(f).join(', ')} );
  float middle = 0.5 * ( a + b );
  float half_ = 0.5 * ( b - a );
  for ( int n = 0; n < 4; n ++ ) {
    addHaze( h, radius, high, up, e, apart, side * ( middle + places[ n ] * half_ ), half_ * weights[ n ], sum );
    addHaze( h, radius, high, up, e, apart, side * ( middle - places[ n ] * half_ ), half_ * weights[ n ], sum );
  }
}
float hazeFrom( const in float least, const in float slant, const in float tall ) {
  return max( 0.0, log( least * airWay( slant, tall ) / ${f(TOO_DEEP)} ) );
}
float hazeAlong( const in float rise, const in float radius, const in float e ) {
  float q = 2.0 * radius * rise + rise * rise;
  return q / max( radius * e + sqrt( radius * radius * e * e + q ), 1e-6 );
}
vec3 hazeLight( const in Haze h, const in float up, const in float eye, const in float apart, const in float over, const in vec3 deck ) {
  bool past = over >= 0.0;
  float high = max( over, 0.0 );
  float e = past ? 0.0 : max( eye, 0.0 );
  float radius = h.tall + high;
  vec3 level = h.gas * exp( - high ) + h.dust.a * exp( - high / h.low );
  float least = max( min( level.r, min( level.g, level.b ) ), 1e-9 );
  float most = max( level.r, max( level.g, level.b ) );
  float lowest = hazeFrom( least, sqrt( e * e + 2.0 * hazeFrom( least, e, h.tall ) / h.tall ), h.tall );
  float wayOut = ( past ? 2.0 : 1.0 ) * airWay( e, h.tall );
  float highest = log( 1.0 + most * ( wayOut + airWay( max( up, 0.0 ), h.tall ) ) ) + ${f(ABOVE)};
  float end = hazeAlong( highest, radius, e );
  HazeSum sum = HazeSum( vec3( 0.0 ), vec3( 0.0 ) );
  gatherHaze( h, radius, high, up, e, apart, hazeAlong( lowest, radius, e ), end, 1.0, sum );
  if ( past ) gatherHaze( h, radius, high, up, e, apart, 0.0, end, - 1.0, sum );
  float many = ( 1.0 + 2.0 * caught( up, h.tall ) ) * ( 1.0 + 2.0 * caught( e, h.tall ) );
  float both_ = airWay( up, h.tall ) + wayOut;
  vec3 once = sum.clear + sum.gritty;
  vec3 given = ( sum.clear + sum.gritty * h.dust.rgb ) / max( once, 1e-12 );
  vec3 deep = min( level * both_, ${DEEPEST.toFixed(1)} );
  if ( deck.r >= 0.0 ) {
    vec3 lost = ( 1.0 - deck ) / ( 1.0 + deck );
    given = 1.0 - lost * lost;
    if ( ! past ) {
      once += hazeLit( 0.0, h.tall ) * exp( - min( level * both_, 80.0 ) ) * airWay( e, h.tall ) / both_;
      deep = vec3( ${DEEPEST.toFixed(1)} );
    }
  }
  vec3 lost = sqrt( max( 1.0 - given, 0.0 ) );
  vec3 bright = ( 1.0 - lost ) / ( 1.0 + lost );
  vec3 times = given * deep / max( 1.0 - exp( - deep ), 1e-6 );
  return 0.25 * once * bright * times / max( bright + given * deep / many, 1e-9 );
}
`;

/** Its uniforms, by the names that `HAZE_OF` reads. */
export const hazeUniforms = ({ tall, gas, dust, grains, low }: Haze) => ({
  uHazeTall: { value: tall },
  uHazeGas: { value: new Vector3(...gas) },
  uHazeDust: { value: new Vector4(...grains, dust) },
  uHazeLow: { value: low },
});
export const HAZE_OF = /* glsl */ `
uniform float uHazeTall;
uniform vec3 uHazeGas;
uniform vec4 uHazeDust;
uniform float uHazeLow;
`;

/**
 * `lightClouds` (`twilight.ts`) in real units: the clouds are seen through the air over them, `haze`, which hazes them as it does the ground. A deck of acid or smog
 * (`twilight.deck`) is itself what sends the light back, and `haze` is then that.
 */
export function lightRealClouds(
  material: MeshLambertMaterial,
  twilight: Twilight,
  haze: Haze,
): void {
  patchShader(material, 'within-edges', lightWithinEdges);
  patchShader(material, 'cloud-haze', (shader) => {
    Object.assign(shader.uniforms, twilightUniforms(twilight), hazeUniforms(haze));
    shader.fragmentShader = replaceChunk(
      shader.fragmentShader,
      'lights_lambert_pars_fragment',
      /* glsl */ `
uniform float uTall;
uniform vec3 uSky;
uniform vec3 uOzone;
uniform float uDeck;
${CAUGHT}${SKY_LIGHT}${HAZE}${HAZE_OF}
float airmass( const in float x ) { return 1.0 / ( x + 0.025 * exp( -11.0 * x ) ); }
#include <lights_lambert_pars_fragment>
void RE_Direct_Clouds( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float up = dot( geometryNormal, directLight.direction );
  float held = caught( up, uTall );
  vec3 whole = wholeLight( directLight.color );
  if ( held <= ${f(LEAST_HELD)} || whole == vec3( 0.0 ) ) return;
  lookFrom( geometryPosition, geometryViewDir );
  float eye = dot( geometryNormal, geometryViewDir );
  Haze haze = Haze( uHazeTall, uHazeGas, uHazeDust, uHazeLow );
  vec3 deck = uDeck > 0.0 ? clamp( material.diffuseColor, 0.0, 0.999 ) : vec3( - 1.0 );
  reflectedLight.directDiffuse += RECIPROCAL_PI * whole * hazeLight( haze, up, eye, dot( directLight.direction, geometryViewDir ), - 1.0, deck );
  if ( uDeck > 0.0 ) return;
  vec3 got = max( up, 0.0 ) + skyLight( up, held, uTall, uSky, uOzone );
  vec3 depth = uHazeGas + uHazeDust.a;
  got /= ( 1.0 + 0.5 * depth * airmass( max( up, 0.02 ) ) ) * ( 1.0 + 0.5 * depth * airmass( max( eye, 0.02 ) ) );
  reflectedLight.directDiffuse += got * directLight.color * BRDF_Lambert( material.diffuseColor );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Clouds
`,
    );
  });
}

/** What of a world's own light goes into its limb (`hazeLight`'s `deck`), and the radius of the sphere that is its edge, over the body's. */
export interface Limb {
  haze: Haze;
  deck: Rgb | null;
  base: number;
}

/** Scale heights over its edge where a world's air sends next to nothing back any more. */
export const hazeTop = ({ tall, gas, dust }: Haze): number =>
  Math.max(0, Math.log(2 * way(0, tall) * (Math.max(...gas) + dust))) + ABOVE;

const SHELL_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vPlace;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vPlace = mv.xyz;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;
/** The edge of a sphere of flat pieces is this much inside the true one at the most, over its radius: there the line of sight is taken to just miss the ground. */
const FLAT = 3e-4;

/**
 * The air beside a world's disc, in real units: as high as it is, and lit by every one of `lights` that there is. What is drawn first, the ground and its clouds, hides it
 * (by their alpha), as their own haze is theirs.
 */
export function createHazeShell(
  geometry: SphereGeometry,
  { haze, deck, base }: Limb,
  lights: readonly PointLight[],
  shadows: Shadows,
): Mesh<SphereGeometry, ShaderMaterial> {
  const uniforms = {
    ...hazeUniforms(haze),
    uDeckOf: { value: new Vector3(...(deck ?? [-1, -1, -1])) },
    uCenter: { value: new Vector3() },
    uRadius: { value: 1 },
    uStars: { value: lights.map(() => new Vector3()) },
    uLights: { value: lights.map(() => new Vector3()) },
    ...shadows.uniforms,
  };
  const material = new ShaderMaterial({
    vertexShader: SHELL_VERTEX,
    fragmentShader: /* glsl */ `
#include <common>
${shadows.code}
#include <logdepthbuf_pars_fragment>
uniform vec3 uDeckOf;
uniform vec3 uCenter;
uniform float uRadius;
uniform vec3 uStars[ ${lights.length} ];
uniform vec3 uLights[ ${lights.length} ];
varying vec3 vPlace;
${CAUGHT}${HAZE}${HAZE_OF}
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize( vPlace );
  vec3 nearest = dot( uCenter, d ) * d - uCenter;
  float b = length( nearest ) / uRadius;
  // A pixel at the edge has its middle on the disc and a part beside it.
  if ( b < ${f(1 - FLAT)} - fwidth( b ) ) discard;
  vec3 level = nearest / ( b * uRadius );
  Haze haze = Haze( uHazeTall, uHazeGas, uHazeDust, uHazeLow );
  vec3 sum = vec3( 0.0 );
  lookFrom( uCenter + nearest, - d );
  for ( int k = 0; k < ${lights.length}; k ++ ) {
    if ( uLights[ k ] == vec3( 0.0 ) ) continue;
    starNow = k;
    sum += uLights[ k ] * hazeLight( haze, dot( level, uStars[ k ] ), 0.0, - dot( d, uStars[ k ] ), max( b - 1.0, 0.0 ) * uHazeTall, uDeckOf );
  }
  // It hides nothing that is far behind it: no alpha.
  gl_FragColor = vec4( RECIPROCAL_PI * sum, 0.0 );
}
`,
    uniforms,
    transparent: true,
    premultipliedAlpha: true,
    blending: CustomBlending,
    blendSrc: OneMinusDstAlphaFactor,
    blendDst: OneFactor,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'atmosphere';
  // Over the corners of its own flat pieces.
  mesh.scale.setScalar(base * (1 + hazeTop(haze) / haze.tall) * (1 + FLAT));
  // After the clouds, which say how much of it shows.
  mesh.renderOrder = 0.5;
  const centre = new Vector3();
  mesh.onBeforeRender = (_r, _s, camera: Camera) => {
    mesh.getWorldPosition(centre);
    uniforms.uCenter.value.copy(centre).applyMatrix4(camera.matrixWorldInverse);
    uniforms.uRadius.value = base * (mesh.parent?.scale.x ?? 1);
    lights.forEach(({ position, color, intensity }, k) => {
      uniforms.uStars.value[k]!.copy(position)
        .sub(centre)
        .normalize()
        .transformDirection(camera.matrixWorldInverse);
      uniforms.uLights.value[k]!.set(color.r, color.g, color.b).multiplyScalar(intensity);
    });
  };
  return mesh;
}
