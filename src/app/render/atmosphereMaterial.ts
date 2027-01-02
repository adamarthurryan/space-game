import {
  AdditiveBlending,
  Color,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Object3D,
  type SphereGeometry,
} from 'three';
import type { AtmosphereStyle } from './bodyStyle';
import { FILM, STARLIGHT } from './exposure';
import type { Shadows } from './shadows';
import { CAUGHT } from './twilight';

/**
 * An atmosphere shell (S8b-20 in planning/archive/sprint-8b.md): a sphere a little larger than its body,
 * as the body's child, drawn additively. Each fragment's view ray is measured by its closest
 * approach `b` to the body's centre: off the disc (b > R) the glow is brightest at the limb and
 * fades to nothing at the shell's edge; on the disc it is the haze, brightening towards the limb.
 * Both are lit by the star as far round as such air still catches its light (`limbLight` in `twilight.ts`),
 * and dimmed as the film dims. Not picked: picking is in screen space on the frame.
 */

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <common>
// shadows
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uRim;
uniform float uPower;
uniform float uHaze;
uniform float uTall;
uniform float uLayer;
uniform vec3 uSunDir;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uShell;
varying vec3 vNormal;
varying vec3 vViewPosition;
${CAUGHT}
#ifdef REAL_UNITS
uniform vec3 uStarlight;
float dimmed(const in float share) { return share; }
#else
${FILM}
// How bright a share of the noon's light looks, over the noon's: a limb is then about as bright as light scattered evenly makes it, and the glow is given as that looks.
float dimmed(const in float share) {
  const float noon = ${(STARLIGHT / (4 * Math.PI)).toFixed(6)};
  return film(vec3(noon * share)).g / film(vec3(noon)).g;
}
#endif
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vViewPosition);
  float along = dot(uCenter, d);
  float b = length(uCenter - along * d) / uRadius;
#ifdef REAL_UNITS
  // By the star's height where the line of sight meets the ground, or passes nearest to it. The shell's own front, which the map goes by, is some 10 to 20 degrees nearer the eye.
  vec3 place = (along - sqrt(max(1.0 - b * b, 0.0)) * uRadius) * d - uCenter;
  float up = dot(normalize(place), uSunDir);
#else
  float up = dot(normalize(vNormal), uSunDir);
#endif
  float lit = dimmed(limbLight(up, uTall));
  float glow;
  float layer = 0.0;
  if (b < 1.0) {
    // On the disc: the haze, and the limb brightening into the glow.
    float edge = uRim * pow(b, 12.0) * 0.6 * lit;
    glow = uHaze * dimmed(caught(up, uTall)) + edge;
  } else {
    float h = clamp((b - 1.0) / (uShell - 1.0), 0.0, 1.0);
    glow = uRim * pow(1.0 - h, uPower);
    // A thin layer with a darker gap under it, bluer than the haze below, as its grains are finer.
    float off = (h - 0.55) / 0.12;
    layer = uLayer * exp(-off * off);
    glow = glow * (1.0 - 0.6 * uLayer * smoothstep(0.1, 0.35, h)) + layer;
    glow *= lit;
    layer *= lit;
  }
#ifdef REAL_UNITS
  // Light scattered evenly, once. It hides nothing: no alpha.
  gl_FragColor = vec4(uStarlight * starLeft(0, uCenter + place) * ${(1 / (4 * Math.PI)).toFixed(6)} * glow * mix(uColor, vec3(0.45, 0.55, 0.9), layer / max(glow, 1e-4)), 0.0);
#else
  gl_FragColor = vec4(mix(uColor, vec3(0.45, 0.55, 0.9), layer / max(glow, 1e-4)), clamp(glow, 0.0, 1.0));
#endif
}
`;

const bodyWorld = new Vector3();

/**
 * The shell for a body of unit radius, itself `tall` of its air's scale heights. `sunWorld` gives the Sun's position in scene coordinates;
 * the Sun's direction and the body's centre and radius are set in view space before each draw.
 *
 * With `shadows` it is in real units (sprint 16e): it gives back light in the units of `uStarlight`, its star's light there: what air so deep along the limb
 * scatters evenly. That is for the real worlds and giants. Generated worlds with ground have `createHazeShell` (`haze.ts`) there.
 */
export function createAtmosphereShell(
  geometry: SphereGeometry,
  style: AtmosphereStyle,
  tall: number,
  sunWorld: () => Vector3,
  shadows: Shadows | null = null,
): Mesh<SphereGeometry, ShaderMaterial> {
  const uniforms = {
    uColor: { value: new Color(style.color) },
    uRim: { value: style.rim },
    uPower: { value: style.power },
    uHaze: { value: style.haze },
    uTall: { value: tall },
    uLayer: { value: style.layer ?? 0 },
    uSunDir: { value: new Vector3(1, 0, 0) },
    uCenter: { value: new Vector3() },
    uRadius: { value: 1 },
    uShell: { value: style.scale },
    ...(shadows && { uStarlight: { value: new Color(0, 0, 0) }, ...shadows.uniforms }),
  };
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader: shadows
      ? fragmentShader.replace('// shadows', () => shadows.code)
      : fragmentShader,
    uniforms,
    ...(shadows && { defines: { REAL_UNITS: 1 }, premultipliedAlpha: true }),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'atmosphere';
  mesh.scale.setScalar(style.scale);
  // After the clouds, which say how much of it shows.
  if (shadows) mesh.renderOrder = 0.5;
  mesh.onBeforeRender = (_r, _s, camera: Camera) => {
    setSunDir(mesh, camera, sunWorld(), uniforms.uSunDir.value);
    uniforms.uCenter.value.copy(bodyWorld).applyMatrix4(camera.matrixWorldInverse);
    // The body's radius: the parent sphere's scale (the layer's group is unscaled).
    uniforms.uRadius.value = mesh.parent?.scale.x ?? 1;
  };
  return mesh;
}

/** Gives a shell another look, of the same size. */
export function restyleAtmosphere(
  shell: Mesh<SphereGeometry, ShaderMaterial>,
  style: AtmosphereStyle,
): void {
  const { uniforms } = shell.material;
  (uniforms['uColor']!.value as Color).set(style.color);
  uniforms['uRim']!.value = style.rim;
  uniforms['uPower']!.value = style.power;
  uniforms['uHaze']!.value = style.haze;
  uniforms['uLayer']!.value = style.layer ?? 0;
}

/**
 * The unit direction from `obj` to the Sun, in the camera's view space. Leaves `obj`'s world
 * position in `bodyWorld`.
 */
export function setSunDir(obj: Object3D, camera: Camera, sun: Vector3, out: Vector3): Vector3 {
  obj.getWorldPosition(bodyWorld);
  return out.copy(sun).sub(bodyWorld).normalize().transformDirection(camera.matrixWorldInverse);
}
