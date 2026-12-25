/**
 * The burn ribbon (S11-23 in planning/archive/sprint-11.md): a thrust segment drawn as a screen-space
 * quad strip, two vertices per path point pushed apart in the vertex shader, so its width is in
 * pixels at any distance. A bright core of RIBBON_CORE_PX in the ship's colour at full
 * brightness, with a glow fading out to RIBBON_WIDTH_PX, blended additively. Dashes for the
 * planned path (decision 124) are gaps across the whole width, from the same per-vertex
 * `lineDistance` in px as the trajectory lines. Includes three's logdepthbuf chunks (S2-5): the
 * vertices are only moved in x and y of clip space, so their depth is the line's; and tone
 * mapping and colour space, as the trajectory material.
 *
 * The vertex layout is pure (`writeRibbonVertices`); `createRibbon` builds the three.js mesh.
 */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Vector2,
} from 'three';
import { DASH_PX, GAP_PX } from './trajectoryMaterial';

/** The bright core's width, px (S11-23). */
export const RIBBON_CORE_PX = 3;
/** The whole ribbon's width with its glow, px. */
export const RIBBON_WIDTH_PX = 11;
/** The glow's brightness next to the core, as a share of the core's. */
export const RIBBON_GLOW = 0.45;
/** Burn ticks (`burnTicks.ts`): a narrower ribbon with a little glow. */
export const TICK_CORE_PX = 2;
export const TICK_WIDTH_PX = 4;

/** The ribbon's vertex buffers: two vertices per path point (side −1, then +1). */
export interface RibbonBuffers {
  /** Path points the buffers hold. */
  maxPoints: number;
  /** 3 floats per vertex: the point, the previous point, the next point (scene, km). */
  position: Float32Array;
  prev: Float32Array;
  next: Float32Array;
  /** −1 or +1 per vertex: which side of the path it is pushed to. */
  side: Float32Array;
  /** Cumulative screen length per vertex, px, for dashes; equal for both sides of a point. */
  lineDistance: Float32Array;
  /** Two triangles per step between points: (2k, 2k+1, 2k+2) and (2k+1, 2k+3, 2k+2). */
  index: Uint32Array;
}

export function createRibbonBuffers(maxPoints: number): RibbonBuffers {
  const v = 2 * maxPoints;
  const index = new Uint32Array(6 * Math.max(0, maxPoints - 1));
  for (let k = 0; k + 1 < maxPoints; k++) {
    index.set([2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2], 6 * k);
  }
  const side = new Float32Array(v);
  for (let i = 0; i < v; i++) side[i] = i % 2 === 0 ? -1 : 1;
  return {
    maxPoints,
    position: new Float32Array(3 * v),
    prev: new Float32Array(3 * v),
    next: new Float32Array(3 * v),
    side,
    lineDistance: new Float32Array(v),
    index,
  };
}

/**
 * Writes `n` path points (3 floats each, scene coordinates) and their screen distances (null:
 * all 0, for a solid ribbon) into the buffers; returns the index count to draw, 6 per step.
 * The first point's previous point and the last one's next are the point itself, so the ends
 * are square, along the step next to them.
 */
export function writeRibbonVertices(
  buf: RibbonBuffers,
  points: Float32Array,
  distances: Float32Array | null,
  n: number,
): number {
  const count = Math.min(n, buf.maxPoints);
  for (let k = 0; k < count; k++) {
    const p = 3 * k;
    const q = 3 * Math.max(0, k - 1);
    const r = 3 * Math.min(count - 1, k + 1);
    for (let s = 0; s < 2; s++) {
      const o = 3 * (2 * k + s);
      for (let c = 0; c < 3; c++) {
        buf.position[o + c] = points[p + c]!;
        buf.prev[o + c] = points[q + c]!;
        buf.next[o + c] = points[r + c]!;
      }
      buf.lineDistance[2 * k + s] = distances ? distances[k]! : 0;
    }
  }
  return count >= 2 ? 6 * (count - 1) : 0;
}

/**
 * The shortest step on screen between the ribbon's points, px (S12-37): closer samples are
 * merged before the ribbon is built, so the vertex shader's directions come from steps far above
 * float32's noise, and a burn a few px long on screen is a clean, straight piece.
 */
export const RIBBON_MIN_STEP_PX = 3;

/**
 * Merges, in place, the points of a projected path that are closer on screen than `minPx` to
 * the last point kept (S12-37); returns the count kept. The first and last points are kept (the
 * last replacing the last kept one if they are too close), and a point behind the camera (NaN)
 * is never merged. Moves `positions` (3 per point), `screen` (2), and `times` and `arc` (1, if
 * given) together.
 */
export function decimateOnScreen(
  n: number,
  minPx: number,
  screen: Float32Array,
  positions: Float32Array,
  times: Float64Array | null,
  arc: Float64Array | null,
): number {
  if (n <= 2) return n;
  let m = 1;
  let lx = screen[0]!;
  let ly = screen[1]!;
  for (let k = 1; k < n; k++) {
    const x = screen[2 * k]!;
    const y = screen[2 * k + 1]!;
    const near = Math.hypot(x - lx, y - ly) < minPx;
    const last = k === n - 1;
    if (near && !last) continue;
    if (near && m > 1) m--;
    if (m !== k) {
      screen[2 * m] = x;
      screen[2 * m + 1] = y;
      positions[3 * m] = positions[3 * k]!;
      positions[3 * m + 1] = positions[3 * k + 1]!;
      positions[3 * m + 2] = positions[3 * k + 2]!;
      if (times) times[m] = times[k]!;
      if (arc) arc[m] = arc[k]!;
    }
    m++;
    lx = x;
    ly = y;
  }
  return m;
}

/** Whether a point `d` px along a dashed path is drawn: the trajectory lines' rule (S4-11). */
export const dashDrawn = (d: number, dash = DASH_PX, gap = GAP_PX): boolean =>
  d % (dash + gap) <= dash;

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 prev;
attribute vec3 next;
attribute float side;
attribute float lineDistance;
uniform vec2 resolution;
uniform float halfWidth;
varying float vDistance;
varying float vSide;

vec2 toScreen(vec4 c) {
  return c.xy / c.w * 0.5 * resolution;
}

vec2 unitOr(vec2 v, vec2 fallback) {
  float l = length(v);
  return l > 1e-6 ? v / l : fallback;
}

void main() {
  mat4 mvp = projectionMatrix * modelViewMatrix;
  vec4 c = mvp * vec4(position, 1.0);
  vec4 cp = mvp * vec4(prev, 1.0);
  vec4 cn = mvp * vec4(next, 1.0);
  vDistance = lineDistance;
  vSide = side;
  if (c.w > 0.0) {
    vec2 s = toScreen(c);
    // A neighbour behind the camera gives no direction.
    vec2 a = cp.w > 0.0 ? unitOr(s - toScreen(cp), vec2(0.0)) : vec2(0.0);
    vec2 b = cn.w > 0.0 ? unitOr(toScreen(cn) - s, vec2(0.0)) : vec2(0.0);
    vec2 along = length(b) > 0.0 ? b : a;
    vec2 tangent = unitOr(a + b, along);
    vec2 normal = vec2(-tangent.y, tangent.x);
    // A mitred join, limited at sharp turns.
    float m = length(along) > 0.0 ? 1.0 / max(dot(normal, vec2(-along.y, along.x)), 0.5) : 1.0;
    c.xy += normal * side * halfWidth * m / (0.5 * resolution) * c.w;
  }
  gl_Position = c;
  #include <logdepthbuf_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 color;
uniform float opacity;
uniform float dashed;
uniform float dashSize;
uniform float totalSize;
uniform float core;
uniform float glow;
uniform float halfWidth;
varying float vDistance;
varying float vSide;
void main() {
  #include <logdepthbuf_fragment>
  if (dashed > 0.5 && mod(vDistance, totalSize) > dashSize) discard;
  // 0 on the path, 1 at the ribbon's edge; a pixel of antialiasing on the core's edge.
  float d = abs(vSide);
  float aa = 1.0 / max(halfWidth, 1.0);
  float coreA = 1.0 - smoothstep(core - aa, core + aa, d);
  float g = 1.0 - smoothstep(core, 1.0, d);
  float a = max(coreA, glow * g * g) * opacity;
  gl_FragColor = vec4(color, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface RibbonMaterial extends ShaderMaterial {
  uniforms: {
    color: { value: Color };
    opacity: { value: number };
    dashed: { value: number };
    dashSize: { value: number };
    totalSize: { value: number };
    resolution: { value: Vector2 };
    halfWidth: { value: number };
    core: { value: number };
    glow: { value: number };
  };
}

/** The ribbon material for a core and a whole width in px. */
export function createRibbonMaterial(
  corePx = RIBBON_CORE_PX,
  widthPx = RIBBON_WIDTH_PX,
  glow = RIBBON_GLOW,
): RibbonMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    // The quads' winding follows the path's direction on screen.
    side: DoubleSide,
    uniforms: {
      color: { value: new Color() },
      opacity: { value: 1 },
      dashed: { value: 0 },
      dashSize: { value: DASH_PX },
      totalSize: { value: DASH_PX + GAP_PX },
      resolution: { value: new Vector2(1, 1) },
      halfWidth: { value: widthPx / 2 },
      core: { value: corePx / widthPx },
      glow: { value: glow },
    },
  }) as RibbonMaterial;
}

/** A ribbon mesh with its buffers. */
export interface Ribbon {
  mesh: Mesh<BufferGeometry, RibbonMaterial>;
  buffers: RibbonBuffers;
}

export function createRibbon(maxPoints: number, material = createRibbonMaterial()): Ribbon {
  const buffers = createRibbonBuffers(maxPoints);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(buffers.position, 3));
  geometry.setAttribute('prev', new BufferAttribute(buffers.prev, 3));
  geometry.setAttribute('next', new BufferAttribute(buffers.next, 3));
  geometry.setAttribute('side', new BufferAttribute(buffers.side, 1));
  geometry.setAttribute('lineDistance', new BufferAttribute(buffers.lineDistance, 1));
  geometry.setIndex(new BufferAttribute(buffers.index, 1));
  geometry.setDrawRange(0, 0);
  const mesh = new Mesh(geometry, material);
  // Vertices are rewritten every frame relative to the origin, so the bounds are never valid.
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, buffers };
}

/**
 * Writes the points into the ribbon and flags its buffers; the ribbon is shown if it has a step.
 * `width` and `height` are the canvas's CSS size.
 */
export function updateRibbon(
  r: Ribbon,
  points: Float32Array,
  distances: Float32Array | null,
  n: number,
  width: number,
  height: number,
): void {
  const indices = writeRibbonVertices(r.buffers, points, distances, n);
  r.mesh.visible = indices > 0;
  if (!r.mesh.visible) return;
  const geom = r.mesh.geometry;
  geom.setDrawRange(0, indices);
  for (const name of ['position', 'prev', 'next', 'lineDistance']) {
    const a = geom.attributes[name];
    if (a) a.needsUpdate = true;
  }
  r.mesh.material.uniforms.resolution.value.set(width, height);
}

export function disposeRibbon(r: Ribbon): void {
  r.mesh.removeFromParent();
  r.mesh.geometry.dispose();
  r.mesh.material.dispose();
}
