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

/**
 * An atmosphere shell (S8b-20 in planning/archive/sprint-8b.md): a sphere a little larger than its body,
 * as the body's child, drawn additively. Each fragment's view ray is measured by its closest
 * approach `b` to the body's centre: off the disc (b > R) the glow is brightest at the limb and
 * fades to nothing at the shell's edge; on the disc it is the haze, brightening towards the limb.
 * Both are lit by smoothstep(−0.25, 0.3, N·L), so the day side glows and the glow wraps a little
 * past the terminator. Not picked: picking is in screen space on the frame.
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
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uRim;
uniform float uPower;
uniform float uHaze;
uniform float uDusk;
uniform float uLayer;
uniform vec3 uSunDir;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uShell;
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vViewPosition);
  float along = dot(uCenter, d);
  float b = length(uCenter - along * d) / uRadius;
  float glow;
  float layer = 0.0;
  if (b < 1.0) {
    // On the disc: the haze, and the limb brightening into the glow.
    glow = uHaze + uRim * pow(b, 12.0) * 0.6;
  } else {
    float h = clamp((b - 1.0) / (uShell - 1.0), 0.0, 1.0);
    glow = uRim * pow(1.0 - h, uPower);
    // A thin layer with a darker gap under it, bluer than the haze below, as its grains are finer.
    float off = (h - 0.55) / 0.12;
    layer = uLayer * exp(-off * off);
    glow = glow * (1.0 - 0.6 * uLayer * smoothstep(0.1, 0.35, h)) + layer;
  }
  float lit = smoothstep(-uDusk, 0.3, dot(normalize(vNormal), uSunDir));
  gl_FragColor = vec4(mix(uColor, vec3(0.45, 0.55, 0.9), layer / max(glow, 1e-4)), clamp(glow * lit, 0.0, 1.0));
}
`;

/** How far past the terminator the glow wraps, as a cosine, where a style says nothing. */
const DUSK = 0.25;

const bodyWorld = new Vector3();

/**
 * The shell for a body of unit radius. `sunWorld` gives the Sun's position in scene coordinates;
 * the Sun's direction and the body's centre and radius are set in view space before each draw.
 */
export function createAtmosphereShell(
  geometry: SphereGeometry,
  style: AtmosphereStyle,
  sunWorld: () => Vector3,
): Mesh<SphereGeometry, ShaderMaterial> {
  const uniforms = {
    uColor: { value: new Color(style.color) },
    uRim: { value: style.rim },
    uPower: { value: style.power },
    uHaze: { value: style.haze },
    uDusk: { value: style.dusk ?? DUSK },
    uLayer: { value: style.layer ?? 0 },
    uSunDir: { value: new Vector3(1, 0, 0) },
    uCenter: { value: new Vector3() },
    uRadius: { value: 1 },
    uShell: { value: style.scale },
  };
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'atmosphere';
  mesh.scale.setScalar(style.scale);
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
  uniforms['uDusk']!.value = style.dusk ?? DUSK;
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
