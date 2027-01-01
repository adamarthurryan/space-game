import {
  AddEquation,
  CustomBlending,
  DynamicDrawUsage,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { pointReach, type Halo } from '../../../model/sensing';
import { POINT_SHARE } from './sensorPasses';

/**
 * Bodies too far off to show a disc (sprint 16e): each the pattern that the telescope's mirror makes of a point (`pointShare`), added to the
 * picture after its blur and its halo, with both of its own: the rings, or their mean, and what the optics scatter. A point off the picture
 * sheds light into it too.
 */
export interface PointLightSource {
  /** Pixels from the picture's left and bottom edges. */
  x: number;
  y: number;
  /** In each channel: what one pixel would show if all of it fell there, in the picture's units. */
  light: readonly [number, number, number];
}

/** The halo in each channel, in pixels (`haloOf`). */
export type Wings = readonly Halo[];

const three = () => [new Vector3(), new Vector3(), new Vector3()];

/** No more of them than this, the brightest: a system has a few hundred bodies, and a smeared one is up to 256 points. */
const MOST = 4096;

export class PointSources {
  private readonly geometry = new InstancedBufferGeometry();
  private readonly places = new InstancedBufferAttribute(new Float32Array(3 * MOST), 3);
  private readonly lights = new InstancedBufferAttribute(new Float32Array(3 * MOST), 3);
  private readonly uniforms = {
    uSize: { value: new Vector2(1, 1) },
    uFinest: { value: new Vector3(1, 1, 1) },
    uRed: { value: three() },
    uGreen: { value: three() },
    uBlue: { value: three() },
  };
  private readonly material = new RawShaderMaterial({
    glslVersion: GLSL3,
    uniforms: this.uniforms,
    vertexShader: /* glsl */ `
uniform vec2 uSize;
in vec3 position;
in vec3 aPlace;
in vec3 aLight;
flat out vec2 vMiddle;
flat out vec3 vLight;
void main() {
  vMiddle = aPlace.xy;
  vLight = aLight;
  gl_Position = vec4( ( aPlace.xy + position.xy * aPlace.z ) / uSize * 2.0 - 1.0, 0.0, 1.0 );
}`,
    fragmentShader: /* glsl */ `precision highp float;
uniform vec3 uFinest;
uniform vec3 uRed[ 3 ];
uniform vec3 uGreen[ 3 ];
uniform vec3 uBlue[ 3 ];
flat in highp vec2 vMiddle;
flat in highp vec3 vLight;
layout( location = 0 ) out highp vec4 outColor;
${POINT_SHARE}
void main() {
  vec2 d = gl_FragCoord.xy - vMiddle;
  vec3 share = vec3( 0.0 );
  if ( vLight.r > 0.0 ) share.r = pointShare( d, uFinest.r, uRed );
  if ( vLight.g > 0.0 ) share.g = pointShare( d, uFinest.g, uGreen );
  if ( vLight.b > 0.0 ) share.b = pointShare( d, uFinest.b, uBlue );
  outColor = vec4( vLight * share, 0.0 );
}`,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    depthTest: false,
    depthWrite: false,
  });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    const quad = new PlaneGeometry(2, 2);
    this.geometry.setIndex(quad.getIndex());
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    for (const [name, a] of [
      ['aPlace', this.places],
      ['aLight', this.lights],
    ] as const) {
      a.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
    }
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /**
   * Adds them to a picture. `finest` is the finest detail in each channel, pixels, and `faint` the light a pixel needn't show: what is well under one
   * electron. Returns how many are bright enough to be drawn.
   */
  draw(
    renderer: WebGLRenderer,
    to: WebGLRenderTarget,
    points: readonly PointLightSource[],
    finest: readonly [number, number, number],
    faint: number,
    wings: Wings,
  ): number {
    const most = ({ light }: PointLightSource) => Math.max(...light);
    const worth = points
      .filter((p) => most(p) > faint)
      .sort((a, b) => most(b) - most(a))
      .slice(0, MOST);
    worth.forEach((p, k) => {
      const reach = Math.max(
        ...finest.map((f, c) =>
          p.light[c]! > 0 ? pointReach(f, faint / p.light[c]!, wings[c]!) : 0,
        ),
      );
      this.places.setXYZ(k, p.x, p.y, Math.ceil(Math.min(reach, to.width + to.height)));
      this.lights.setXYZ(k, ...p.light);
    });
    if (worth.length === 0) return 0;
    this.places.needsUpdate = this.lights.needsUpdate = true;
    this.geometry.instanceCount = worth.length;
    this.uniforms.uSize.value.set(to.width, to.height);
    this.uniforms.uFinest.value.set(...finest);
    const { uRed, uGreen, uBlue } = this.uniforms;
    [uRed, uGreen, uBlue].forEach(({ value }, c) =>
      wings[c]!.forEach((w, k) => value[k]!.set(w.share, w.shoulder, w.slope)),
    );
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
    return worth.length;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
