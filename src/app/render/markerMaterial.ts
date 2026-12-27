/**
 * The marker material (decision S2-7 in planning/archive/sprint-2.md): round points of a per-point size
 * in px. Each point is pulled towards the camera by its body's radius, so a marker is never
 * hidden by its own sphere, but still by a nearer body. Includes three's logdepthbuf chunks, as
 * every custom shader must (S2-5). An optional `shape` attribute draws a triangle instead of a
 * disc where it is 1 (ships, S3-20), and a four-pointed star where it is 2 (a companion star,
 * S16b-4); without it, every point is round.
 */

import { ShaderMaterial } from 'three';

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float size;
attribute float radius;
attribute vec3 markerColor;
attribute float shape;
varying vec3 vColor;
varying float vShape;
void main() {
  vColor = markerColor;
  vShape = shape;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float d = length(mvPosition.xyz);
  mvPosition.xyz *= max(1.0 - 1.01 * radius / d, 0.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = size;
  #include <logdepthbuf_vertex>
  // A hidden marker (size 0) goes outside the clip volume: drivers draw it as a pixel otherwise.
  if (size <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying float vShape;
void main() {
  if (vShape > 1.5) {
    // A four-pointed star, whitening to its middle.
    vec2 p = 2.0 * abs(gl_PointCoord - 0.5);
    float r = length(p);
    if (r > 0.42 && sqrt(p.x) + sqrt(p.y) > 1.0) discard;
    gl_FragColor = vec4(mix(vec3(1.0), vColor, smoothstep(0.0, 0.6, r)), 1.0);
    #include <logdepthbuf_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vShape > 0.5) {
    // A triangle pointing up: apex at (0.5, 0.08), base at y = 0.92 (gl_PointCoord y is down).
    vec2 p = gl_PointCoord;
    if (p.y > 0.92 || abs(p.x - 0.5) > (p.y - 0.08) * 0.6) discard;
  } else {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
  }
  gl_FragColor = vec4(vColor, 1.0);
  #include <logdepthbuf_fragment>
  #include <colorspace_fragment>
}
`;

export function createMarkerMaterial(): ShaderMaterial {
  return new ShaderMaterial({ vertexShader, fragmentShader, depthWrite: false });
}
