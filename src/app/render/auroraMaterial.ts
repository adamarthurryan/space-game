import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapNearestFilter,
  Matrix4,
  Mesh,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Camera,
  type WebGLRenderer,
} from 'three';
import { createRng, fork, next } from '../../foundation/math/rng';
import { EFFICACY } from '../../model/sensing';
import type { Aurora, AuroraColour, AuroraOval } from '../../model/surface/aurora';
import { AURORA_EXPOSURE, FILM, unitOf, type Exposure } from './exposure';
import { CAUGHT, SKY_LIGHT, twilightUniforms, type Twilight } from './twilight';

/**
 * Draws a body's aurorae (sprint 16d's step 9b): two rings of curtains of light, one round each magnetic pole, by night and by day.
 * `model/surface/aurora.ts` says where, how bright and of what colour.
 *
 * Nothing here is a painted ring. Each pixel's line of sight is followed through the layer of air that shines, in `STEPS` pieces from the
 * tops to the lower edge. Three curtains hang in it, along lines that a tiled noise folds, and what a piece of the way gathers from a curtain is
 * worked out exactly, so thin curtains don't break up: seen from above they are fine bright lines, and slantwise broad veils, taller at the limb.
 *
 * **What washes them out** is the light behind them, and no mask. Each pixel works out how bright the ground, clouds and sky under it are, in the same cd/m² as the aurora, and draws what
 * the aurora adds to a picture of both at one exposure (`exposure.ts`): film(ground + aurora) − film(ground). On the night's exposure the day side is burnt out, and nothing can be added to
 * white; at the day's the aurora is thousands to millions of times fainter than what it is added to. So it shows by day at neither. The ground itself is drawn at the day's exposure, whichever this has.
 *
 * Only a band of the sphere round each ring is given to the GPU, and none of it behind the body, small or off the canvas. All bodies share one program and one
 * noise texture, and what differs is in uniforms.
 */

/** Disc diameter, CSS px, from which a body's aurorae are drawn: a ring under some eight pixels across is no more than specks. */
export const AURORA_PX = 40;

/** How many pieces the way through the shining air is cut in. */
const STEPS = 5;

// ---- Brightness and time ------------------------------------------------------------------------

/**
 * The mean over a ring (`halfWidth` either side of its line), from straight above, of the light the shader below sums up, before `uBright`: 0.42 for the Earth, more for a wider ring, whose
 * folds fill it better, and 1.03 where a planet's spin drives it. Measured from the shader itself, drawn as numbers and not colours, over thirteen worlds and eight seeds, and good to
 * some 15%; but `test/smoke/shaders.mjs` (sprint 16e) finds rings drawn at about a third of their `luminance`, by wind or by spin, and mending that would change the map's look (S16e-2). With it a ring's mean is its true `luminance`, and the shader only says how that is shared out: its folds come out about twice as bright from above,
 * and brighter yet along the limb.
 */
const meanSum = (size: number, windy: number): number => {
  const spin = 1.03;
  return spin + windy * (0.21 + 0.54 * size - spin);
};

/** What part of its light the ground, clouds and all, sends back behind an aurora: about the Earth's. Only in twilight does it matter. */
const BEHIND = 0.3;

const SEEN = [0.2126, 0.7152, 0.0722] as const;
const luminanceOf = ([r, g, b]: AuroraColour): number => SEEN[0] * r + SEEN[1] * g + SEEN[2] * b;

/**
 * What the map draws of an aurora's true luminance, where the planet's spin drives it and where the star's wind does, as measured in
 * `test/smoke/shaders.mjs`. A picture in real units is mended by it; the map keeps its look (S16e-2).
 */
const DRAWN_SHARE = { spin: 0.335, wind: 0.39 } as const;
/** W/m²/sr in each band to one cd/m² of a colour's red, green and blue. */
const WATTS = SEEN.map((seen, k) => seen / EFFICACY[k]!) as [number, number, number];

/** The light a body's aurorae are seen against. */
export interface AuroraLight {
  /** Lux of its star's light on ground square to it (`daylight` in `model/surface/aurora.ts`). */
  lux: number;
  /** Its air past the edge of day. */
  twilight: Twilight | null;
  /** For a picture in real units (sprint 16e): its light itself, as `setUnit` says, and no film's picture of it. */
  real?: boolean;
}

/** Seconds of game time in which the folds change to others: some minutes, as real arcs do. */
const FOLD_LIFE = 240;
/** …and the least seconds of a player's own time they take, at any time warp: slow, never a flicker. */
const FOLD_LIFE_SEEN = 14;

/**
 * How far the curtains have moved on, in lives of their folds: with the game's clock at slow warp, and never faster than an eye likes. It stands still
 * when the game's clock does, and a clock that jumps or runs back moves it only so far.
 */
export function auroraPhase(phase: number, dtGame: number, dtSeen: number): number {
  const most = Math.min(Math.max(dtSeen, 0), 0.1) / FOLD_LIFE_SEEN;
  return phase + Math.min(Math.abs(dtGame) / FOLD_LIFE, most);
}

// ---- When there is any to see -------------------------------------------------------------------

/** How far past the ring, over its size, its glow reaches: as in the shader (`BAND`). */
const WIDTH = { spin: 0.05, wind: 0.08 };
const BAND = 2.6;
const halfWidth = (windy: number): number => WIDTH.spin + WIDTH.wind * windy;

/** Rad from the magnetic pole to the farthest of a ring's light. */
export const ovalReach = (oval: AuroraOval, windy: number): number =>
  oval.size * (1 + BAND * halfWidth(windy));

/** Whether any of a ring is on the side towards the eye. `pole`, a unit vector, and `eye` are in one frame, in body radii. */
export function ovalInSight(reach: number, top: number, pole: Vector3, eye: Vector3): boolean {
  const horizon = Math.acos(Math.min(1 / eye.length(), 1)) + Math.acos(1 / top);
  return pole.angleTo(eye) - reach < horizon;
}

// ---- Noise --------------------------------------------------------------------------------------

/** Rad: the half width of ring past which folds grow no larger, only more: a little over the Earth's. */
const WIDEST_FOLDS = 0.06;

const TILE = 256;
let noise: DataTexture | null = null;

/**
 * A tile that repeats both ways: in red and green two fields that fold the curtains, 8 cells across with finer ones in them; in blue where they are bright, 4
 * across; and in alpha rays, 64 across and 4 along. One for all, made when the first aurora is seen; its seed is fixed, and each body starts at its own place in it.
 */
function noiseTile(): DataTexture {
  if (noise) return noise;
  const rng = fork(createRng('aurora'), 'tile');
  const data = new Uint8Array(4 * TILE * TILE);
  const layer = (at: number, cells: readonly [number, number], octaves: number) => {
    const sum = new Float32Array(TILE * TILE);
    let [w, h] = cells;
    let size = 1;
    for (let o = 0; o < octaves; o++, w *= 2, h *= 2, size /= 2) {
      const slopes = Float32Array.from({ length: w * h }, () => 2 * Math.PI * next(rng));
      const dot = (i: number, j: number, x: number, y: number) => {
        const a = slopes[(j % h) * w + (i % w)]!;
        return Math.cos(a) * x + Math.sin(a) * y;
      };
      const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
      for (let k = 0; k < sum.length; k++) {
        const x = ((k % TILE) * w) / TILE;
        const y = (Math.floor(k / TILE) * h) / TILE;
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const [u, v] = [x - i, y - j];
        const [a, b] = [ease(u), ease(v)];
        const near = dot(i, j, u, v) * (1 - a) + dot(i + 1, j, u - 1, v) * a;
        const far = dot(i, j + 1, u, v - 1) * (1 - a) + dot(i + 1, j + 1, u - 1, v - 1) * a;
        sum[k] = sum[k]! + size * (near * (1 - b) + far * b);
      }
    }
    // Spread evenly over the byte: its mean 0 and its spread the same for every layer.
    const spread = Math.sqrt(sum.reduce((s, c) => s + c * c, 0) / sum.length);
    for (let k = 0; k < sum.length; k++)
      data[4 * k + at] = Math.round(Math.min(Math.max(127.5 + (45 * sum[k]!) / spread, 0), 255));
  };
  layer(0, [8, 8], 3);
  layer(1, [8, 8], 3);
  layer(2, [4, 4], 3);
  layer(3, [64, 4], 1);
  noise = new DataTexture(data, TILE, TILE);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.magFilter = LinearFilter;
  noise.minFilter = LinearMipmapNearestFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

// ---- The shader ---------------------------------------------------------------------------------

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  #include <logdepthbuf_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
// All in the ring's own frame, in body radii: its magnetic pole is +y.
uniform vec3 uEye;
uniform vec3 uStar;
uniform vec2 uMidnight;
// The lower edge and the tops.
uniform vec2 uShell;
// Its size at midnight, its half width there, how far the wind drives it, and how many tiles go round.
uniform vec4 uOval;
// How large the folds are, over what the ring's width would have.
uniform float uFold;
uniform vec2 uPlace;
uniform float uPhase;
// cd/m² to one of what is summed below, and to one of the scene's units; the star's light, lux.
uniform float uBright;
uniform float uUnit;
uniform float uLux;
uniform float uTall;
uniform vec3 uSky;
uniform vec3 uOzone;
uniform float uDeck;
uniform float uPixel;
uniform vec3 uLow;
uniform vec3 uBody;
uniform vec3 uHigh;
uniform sampler2D uNoise;
varying vec3 vAt;
${CAUGHT}
${SKY_LIGHT}
#ifdef REAL_UNITS
uniform vec3 uWatts;
#else
${FILM}
#endif

// What a piece of the way gathers from a curtain whose light falls off as (1 + x²)^-1.5: its ends lie x0 and x1 from the curtain's line.
float gathered( const in float x0, const in float x1 ) {
  float dx = x1 - x0;
  float r0 = sqrt( 1.0 + x0 * x0 );
  float r1 = sqrt( 1.0 + x1 * x1 );
  return abs( dx ) < 0.02 ? 1.0 / ( r0 * r0 * r0 ) : ( x1 / r1 - x0 / r0 ) / dx;
}

// A place on the way: how far across the ring, in its half widths, by the field's line that goes through it.
float across( const in vec3 n, const in float r, out vec2 way, out float noon, out float wide ) {
  float out1 = length( n.xz );
  float off = atan( out1, n.y );
  // The field's lines lean away from the pole as they rise.
  off -= 0.5 * tan( min( off, 1.2 ) ) * ( r / uShell.x - 1.0 );
  way = n.xz / max( out1, 1e-4 );
  noon = 0.5 - 0.5 * dot( way, uMidnight );
  wide = uOval.y * ( 1.0 - 0.5 * uOval.z * noon );
  return ( off - uOval.x * ( 1.0 - 0.33 * uOval.z * noon ) ) / wide;
}
// The mean over a piece, from one height to another, of light that dies away by a height h.
float fading( const in float z0, const in float z1, const in float h ) {
  float dz = abs( z1 - z0 );
  float under = exp( - min( z0, z1 ) / h );
  return dz < 0.01 * h ? under : under * h * ( 1.0 - exp( - dz / h ) ) / dz;
}
float turnOf( const in vec2 way ) {
  return atan( way.y * uMidnight.x - way.x * uMidnight.y, dot( way, uMidnight ) ) / PI2;
}

void main() {
  #include <logdepthbuf_fragment>
  // Nothing, unless there turns out to be some. It returns and never discards: software renderers run on past a discard.
  gl_FragColor = vec4( 0.0 );
  vec3 d = normalize( vAt - uEye );
  vec3 c = vAt - dot( vAt, d ) * d;
  float b2 = dot( c, c );
  // The near half of the way comes in through the front of the shell, and ends at the ground or where it is lowest; past the limb the far
  // half goes out through its back.
  if ( ! gl_FrontFacing && b2 < 1.0 ) return;
  float low = max( uShell.x, sqrt( b2 ) );
  float tall = uShell.y - uShell.x;
  float deep = uShell.y - low;
  if ( deep <= 0.0 ) return;
  float side = gl_FrontFacing ? -1.0 : 1.0;
  float foot = uPixel * length( vAt - uEye );

#ifndef REAL_UNITS
  // What is behind it, cd/m²: the ground the way ends on, or just past the limb the lit air there and the glare of the ground beside it, which are as good as that.
  vec3 under = b2 < 1.0 ? c - sqrt( 1.0 - b2 ) * d : c / sqrt( b2 );
  float up = dot( under, uStar );
  float held = caught( up, uTall );
  vec3 falls = uDeck > 0.0 ? vec3( held ) : max( up, 0.0 ) + skyLight( up, held, uTall, uSky, uOzone );
  vec3 behind = ${(BEHIND / Math.PI).toFixed(6)} * uLux * falls / uUnit;
  vec3 ground = film( behind );
  // Burnt out already: nothing can be added.
  if ( min( ground.r, min( ground.g, ground.b ) ) >= 0.9999 ) return;
#endif

  // Most of the band is only there for slanting looks: done with at once where the way misses the ring.
  vec3 first = ( c + side * sqrt( uShell.y * uShell.y - b2 ) * d ) / uShell.y;
  vec3 last = ( c + side * sqrt( max( low * low - b2, 0.0 ) ) * d ) / low;
  vec2 way0;
  vec2 way;
  float noon;
  float wide;
  float vFirst = across( first, uShell.y, way0, noon, wide );
  float vLast = across( last, low, way, noon, wide );
  if ( max( vFirst, vLast ) < - ${BAND.toFixed(1)} ) return;
  if ( min( vFirst, vLast ) > ${BAND.toFixed(1)} && dot( way0, way ) > 0.7 ) return;

  // Broad, once round the whole ring: where it swells, wanders and is dark.
  float round1 = PI2 * sin( uOval.x );
  float texels = foot * ${TILE}.0 / round1;
  vec4 wide1 = textureLod( uNoise, vec2( turnOf( way ), 0.5 * vLast * uOval.y / round1 ) + uPlace + vec2( 0.13, 0.05 ) * uPhase, 0.0 );
  // From above the way hardly moves across, and few pieces do.
  float level = abs( dot( last, d ) );
  float steps = level > 0.7 ? 2.0 : level > 0.4 ? 3.0 : ${STEPS}.0;

  vec3 sum = vec3( 0.0 );
  // Of the last end: along the way, across the ring, its folded place, how bright each curtain is.
  float s0 = 0.0;
  vec4 at0 = vec4( 0.0 );
  vec3 lit0 = vec3( 0.0 );
  float z0 = 0.0;
  for ( int k = 0; k <= ${STEPS}; k ++ ) {
    float x = float( k ) / steps;
    if ( x > 1.0 ) break;
    float r = low + deep * x * x;
    float s = sqrt( max( r * r - b2, 0.0 ) );
    vec3 p = c + side * s * d;
    vec3 n = p / r;
    float z = ( r - uShell.x ) / tall;
    float v = across( n, r, way, noon, wide );
    vec4 at = vec4( v, 0.0, 0.0, 0.0 );
    vec3 lit = vec3( 0.0 );
    if ( abs( v ) < ${BAND.toFixed(1)} ) {
      float lod = log2( max( texels * uOval.w / max( abs( dot( n, d ) ), 0.25 ), 1e-3 ) );
      // Little change across the ring: folds, and not closed loops.
      vec2 uv = vec2( turnOf( way ), 0.6 * v * uOval.y / round1 );
      vec4 mid = textureLod( uNoise, uv * uOval.w + uPlace.yx + vec2( 0.05, -0.11 ) * uPhase, lod );
      vec4 fine = textureLod( uNoise, uv * uOval.w * 3.0 + 0.12 * mid.rg - vec2( 0.09, 0.14 ) * uPhase, lod + 1.58 );
      float bend = ( wide1.r - 0.5 ) * 3.2 + uFold * ( ( mid.r - 0.5 ) * 3.6 + ( fine.g - 0.5 ) * 0.5 );
      float ray = mix( 0.5, fine.a, smoothstep( 0.35, 0.7, fine.r ) );
      at.yzw = vec3( v + bend, foot / wide / max( abs( dot( n, d ) ), 0.12 ), ray );
      // Each curtain has its own bright stretches, and ends.
      vec3 faces = vec3( mid.b, wide1.b * 0.5 + fine.b * 0.5, mid.g * 0.6 + wide1.g * 0.4 );
      float fade = smoothstep( ${BAND.toFixed(1)}, 1.5, abs( v ) ) * mix( 1.0, 0.25, uOval.z * noon ) * ( 0.45 + 1.1 * wide1.b ) * mix( 0.35 + 1.5 * smoothstep( 0.3, 0.75, wide1.g ), 1.0, uOval.z );
      lit = fade * smoothstep( vec3( 0.3, 0.4, 0.42 ), vec3( 0.66, 0.72, 0.74 ), faces );
      // The veil they hang in, stronger towards the equator.
      at.x = fade * ( exp( - v * v * ( v > 0.0 ? 0.5 : 1.1 ) ) * ( 0.35 + 0.9 * mid.b ) );
    } else at.x = 0.0;

    if ( k > 0 ) {
      float way1 = min( ( s - s0 ) / tall, 3.0 );
      // Where in a piece most of its light is: low down, in a long one.
      float zm = min( z, z0 ) + min( 0.5 * abs( z - z0 ), 0.2 );
      vec3 lit1 = 0.5 * ( lit + lit0 );
      if ( lit1.x + lit1.y + lit1.z + at.x + at0.x > 0.0 ) {
        float ray = 0.5 * ( at.w + at0.w );
        float e = max( uFold * ( 0.07 + 0.35 * zm * zm ), at.z );
        float thin = uFold * 0.07 / e * ( 1.0 + 3.0 * zm );
        // What a planet's own spin drives lies in arcs further apart, as Jupiter's: a main ring, a fainter one outside it, and shreds nearer the pole.
        vec3 lines = mix( vec3( -1.7, 0.05, 1.5 ), vec3( -0.75, 0.05, 0.8 ), uOval.z );
        vec3 a = ( vec3( at0.y ) - lines ) / e;
        vec3 b = ( vec3( at.y ) - lines ) / e;
        float curtains = 0.0;
        // An end outside the band has no folded place.
        if ( at0.z > 0.0 && at.z > 0.0 ) {
          vec3 share = lit1 * vec3( 1.0, 0.8, 0.65 );
          curtains = thin * dot( share, vec3( gathered( a.x, b.x ), gathered( a.y, b.y ), gathered( a.z, b.z ) ) );
          // And the glow close round them.
          a *= e / ( e + 0.3 * uFold );
          b *= e / ( e + 0.3 * uFold );
          curtains += 0.17 * dot( share, vec3( gathered( a.x, b.x ), gathered( a.y, b.y ), gathered( a.z, b.z ) ) );
        }
        // A bright lower edge that fades upward, further along its rays.
        float rays = smoothstep( 0.3, 0.75, ray );
        float up = fading( z0, z, 0.13 + 0.26 * rays ) * ( 0.85 + 0.4 * rays );
        float light = way1 * ( 7.0 * curtains * up + 0.9 * 0.5 * ( at.x + at0.x ) * fading( z0, z, 0.35 ) );
        vec3 colour = mix( mix( uLow, uBody, smoothstep( 0.0, 0.07, zm ) ), uHigh, smoothstep( 0.16, 0.62, zm ) );
        // The tops glow by themselves, evenly and for long after, so that they are seen from above as well.
        float tops = way1 * 0.045 * ( at.x + at0.x ) * smoothstep( 0.15, 0.6, zm ) * ( 1.0 - 0.6 * zm );
        sum += light * colour + tops * uHigh;
      }
    }
    s0 = s;
    z0 = z;
    at0 = at;
    lit0 = lit;
  }
  // What it adds to a picture of what is behind it.
#ifdef REAL_UNITS
  gl_FragColor = vec4( sum * uBright * uWatts, 0.0 );
#else
  gl_FragColor = vec4( max( film( behind + sum * uBright / uUnit ) - ground, 0.0 ), 1.0 );
#endif
}
`;

// ---- The rings ----------------------------------------------------------------------------------

/** The band of the shell that a line of sight through a ring can go in or out by, its pole +y. */
function bandGeometry(oval: AuroraOval, windy: number, base: number, top: number): BufferGeometry {
  // Slantwise a line goes in at the tops this far before it reaches the lower edge.
  const slant = Math.acos(base / top);
  const from = Math.max(0, oval.size * (0.67 - BAND * halfWidth(windy)) - slant);
  const to = Math.min(Math.PI, ovalReach(oval, windy) + slant);
  const [around, across] = [96, 8];
  const places: number[] = [];
  const index: number[] = [];
  // Past the facets' own sagging.
  const r = top * 1.002;
  for (let j = 0; j <= across; j++) {
    const off = from + ((to - from) * j) / across;
    for (let i = 0; i <= around; i++) {
      const a = (2 * Math.PI * i) / around;
      places.push(
        r * Math.sin(off) * Math.cos(a),
        r * Math.cos(off),
        r * Math.sin(off) * Math.sin(a),
      );
      if (i === around || j === across) continue;
      const k = j * (around + 1) + i;
      index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  g.setIndex(index);
  return g;
}

/** So high in scale heights that its light ends at the terminator. */
const NO_AIR: Twilight = { tall: 1e5, depth: [0, 0, 0], ozone: [0, 0, 0], deck: false };

const UP = new Vector3(0, 1, 0);
const inverse = new Matrix4();
const buffer = new Vector2();

interface Ring {
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  pole: Vector3;
  reach: number;
  /** From the body's frame to its own. */
  turn: Quaternion;
  uniforms: { uStar: { value: Vector3 }; uMidnight: { value: Vector2 }; uPhase: { value: number } };
}

/** A body's two rings, for a child of its sphere of unit radius. */
export class AuroraRings {
  readonly group = new Group();
  private readonly rings: Ring[];
  private readonly top: number;

  constructor(aurora: Aurora, light: AuroraLight, exposure: Exposure = AURORA_EXPOSURE) {
    this.group.name = 'aurora';
    this.top = aurora.top;
    this.rings = aurora.ovals.map((oval, k) => this.ring(aurora, oval, k, light, exposure));
  }

  private ring(
    aurora: Aurora,
    oval: AuroraOval,
    k: number,
    { lux, twilight, real }: AuroraLight,
    exposure: Exposure,
  ): Ring {
    const { colours, windy, base, top, seed, luminance } = aurora;
    const wide = oval.size * halfWidth(windy);
    const fold = Math.min(1, WIDEST_FOLDS / wide);
    const drawn = real ? DRAWN_SHARE.spin + windy * (DRAWN_SHARE.wind - DRAWN_SHARE.spin) : 1;
    const uniforms = {
      uEye: { value: new Vector3() },
      uStar: { value: new Vector3(1, 0, 0) },
      uMidnight: { value: new Vector2(1, 0) },
      uShell: { value: new Vector2(base, top) },
      // A tile's eight cells are each some three and a half half-widths long.
      uOval: {
        value: new Vector4(
          oval.size,
          wide,
          windy,
          Math.max(2, Math.round((2 * Math.PI * Math.sin(oval.size)) / (8 * 3.4 * fold * wide))),
        ),
      },
      uFold: { value: fold },
      uPlace: { value: new Vector2(((seed + 37 * k) % 997) / 997, ((seed + 71 * k) % 991) / 991) },
      uPhase: { value: 0 },
      uBright: {
        value: luminance / (drawn * meanSum(oval.size, windy) * luminanceOf(colours.body)),
      },
      ...(real && { uWatts: { value: new Vector3(...WATTS) } }),
      uUnit: { value: unitOf(exposure, lux) },
      uLux: { value: lux },
      ...twilightUniforms(twilight ?? NO_AIR),
      uPixel: { value: 0 },
      uLow: { value: new Vector3(...colours.low) },
      uBody: { value: new Vector3(...colours.body) },
      uHigh: { value: new Vector3(...colours.high) },
      uNoise: { value: noiseTile() },
    };
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      ...(real && { defines: { REAL_UNITS: 1 }, premultipliedAlpha: true }),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    });
    const mesh = new Mesh(bandGeometry(oval, windy, base, top), material);
    const cos = Math.cos(oval.latitude);
    // As a map's places lie on the sphere (`model/system/orientation.ts`).
    const pole = new Vector3(
      cos * Math.cos(oval.longitude),
      Math.sin(oval.latitude),
      -cos * Math.sin(oval.longitude),
    );
    mesh.quaternion.setFromUnitVectors(UP, pole);
    // Over the clouds and the air.
    mesh.renderOrder = 1;
    mesh.onBeforeRender = (renderer: WebGLRenderer, _scene, camera: Camera) => {
      uniforms.uEye.value
        .setFromMatrixPosition(camera.matrixWorld)
        .applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
      const height = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(buffer).y;
      uniforms.uPixel.value = 2 / (camera.projectionMatrix.elements[5]! * height);
    };
    this.group.add(mesh);
    return {
      mesh,
      pole,
      reach: ovalReach(oval, windy),
      turn: mesh.quaternion.clone().invert(),
      uniforms,
    };
  }

  /**
   * This frame's: `star` the unit direction of the body's star and `eye` the camera's place, in body radii, both in the body's own frame.
   */
  update(star: Vector3, eye: Vector3, phase: number): void {
    for (const { mesh, pole, reach, turn, uniforms } of this.rings) {
      mesh.visible = ovalInSight(reach, this.top, pole, eye);
      if (!mesh.visible) continue;
      const here = uniforms.uStar.value.copy(star).applyQuaternion(turn);
      const long = Math.max(Math.hypot(here.x, here.z), 1e-6);
      uniforms.uMidnight.value.set(-here.x / long, -here.z / long);
      uniforms.uPhase.value = phase;
    }
  }

  /** With `real`: how many of the picture's units a W/m²/sr is. */
  setUnit(unit: number): void {
    for (const { mesh } of this.rings) {
      const watts = mesh.material.uniforms['uWatts']!.value as Vector3;
      watts.set(...WATTS).multiplyScalar(unit);
    }
  }

  /** The rings drawn now, by their magnetic poles, unit vectors in the scene's axes: for the debug handle. */
  drawn(): number[][] {
    if (!this.group.visible) return [];
    return this.rings
      .filter((r) => r.mesh.visible)
      .map((r) =>
        r.mesh
          .localToWorld(new Vector3(0, 1, 0))
          .sub(r.mesh.getWorldPosition(new Vector3()))
          .normalize()
          .toArray(),
      );
  }

  dispose(): void {
    for (const { mesh } of this.rings) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    // Off this renderer's GPU; another that still needs it sends it again.
    noise?.dispose();
  }
}
