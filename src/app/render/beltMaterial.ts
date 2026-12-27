import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, SRGBColorSpace } from 'three';

/**
 * A belt's band (S16b-26 in planning/sprint-16b.md): a flat ring of unit outer radius, its light
 * rising from both edges to the middle. Seen at a slant the line of sight passes more of the belt, so
 * the band brightens, up to `SLANT_MOST` times.
 *
 * It is added to the background before anything else is drawn, with no depth test: so nothing is ever
 * hidden by it, and the shader needs none of three's logdepthbuf chunks (S2-5), which would have every
 * covered pixel write its depth. Colours are blended as the screen shows them (sRGB), and a dither of
 * one level hides the steps of so faint a gradient.
 */
const SLANT_MOST = 2;

const vertexShader = /* glsl */ `
varying vec2 vPlane;
varying vec3 vRay;
void main() {
  vPlane = position.xy;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vRay = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
uniform float uInner;
varying vec2 vPlane;
varying vec3 vRay;
void main() {
  float x = (length(vPlane) - uInner) / (1.0 - uInner);
  float profile = smoothstep(0.0, 0.35, x) * (1.0 - smoothstep(0.6, 1.0, x));
  float slant = min(length(vRay) / max(abs(vRay.z), 1e-6), ${SLANT_MOST.toFixed(1)});
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(uColor * uAlpha * profile * slant + (noise - 0.5) / 255.0, 1.0);
}
`;

export function createBeltMaterial(color: string, innerRatio: number): ShaderMaterial {
  const { r, g, b } = new Color(color).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uColor: { value: [r, g, b] },
      uAlpha: { value: 0 },
      uInner: { value: innerRatio },
    },
    // Not `transparent`: it is drawn in the opaque pass, first (see BeltLayer's renderOrder).
    blending: AdditiveBlending,
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}
