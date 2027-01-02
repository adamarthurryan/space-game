import {
  AddEquation,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  Float32BufferAttribute,
  GLSL3,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  Points,
  RawShaderMaterial,
  Scene,
  Vector2,
  ZeroFactor,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';

/** Something too small for a disc, in front of one or not: where its middle is, pixels from the left and bottom edges, its radius, and for what share of the time it is there. */
export interface Cover {
  x: number;
  y: number;
  disc: number;
  share: number;
}

/** What hides less than this much of a pixel isn't drawn. */
const LEAST = 1e-4;

/** Over how many even parts of its area a body is spread; and up to what radius, pixels, one place does for all of it. */
const SPREAD = 32;
const SMALL = 0.3;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * How much of each pixel is hidden by points: each part of a one's area is shared out among the four pixels whose middles are round it, so that it stays where it is.
 * By the pixel's number, row by row.
 */
export function coversOf(
  covers: readonly Cover[],
  width: number,
  height: number,
): Map<number, number> {
  const hidden = new Map<number, number>();
  const add = (x: number, y: number, area: number) => {
    const [left, low] = [Math.floor(x - 0.5), Math.floor(y - 0.5)];
    const [u, v] = [x - 0.5 - left, y - 0.5 - low];
    for (const [dx, dy, share] of [
      [0, 0, (1 - u) * (1 - v)],
      [1, 0, u * (1 - v)],
      [0, 1, (1 - u) * v],
      [1, 1, u * v],
    ] as const) {
      const [px, py] = [left + dx, low + dy];
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const at = py * width + px;
      hidden.set(at, (hidden.get(at) ?? 0) + share * area);
    }
  };
  for (const { x, y, disc, share } of covers) {
    const area = Math.PI * disc * disc * share;
    const parts = disc < SMALL ? 1 : SPREAD;
    for (let k = 0; k < parts; k++) {
      const out = parts === 1 ? 0 : disc * Math.sqrt((k + 0.5) / parts);
      add(x + out * Math.cos(k * GOLDEN), y + out * Math.sin(k * GOLDEN), area / parts);
    }
  }
  return hidden;
}

/**
 * Takes away what bodies too small for a disc hide of the discs behind them (sprint 16e's step 14e), a moon crossing its planet, in the picture of the discs, before the optics blur
 * it. Their own light comes after (`pointSource.ts`). What they pass beside is black there, and stays so.
 */
export class PointCovers {
  private readonly geometry = new BufferGeometry();
  private readonly size = new Vector2();
  private readonly material = new RawShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uSize: { value: this.size } },
    vertexShader: `uniform vec2 uSize;
in vec3 position;
flat out float vHidden;
void main() {
  vHidden = position.z;
  gl_PointSize = 1.0;
  gl_Position = vec4( ( position.xy + 0.5 ) / uSize * 2.0 - 1.0, 0.0, 1.0 );
}`,
    fragmentShader: `precision highp float;
flat in highp float vHidden;
layout( location = 0 ) out highp vec4 outColor;
void main() { outColor = vec4( 0.0, 0.0, 0.0, vHidden ); }`,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: ZeroFactor,
    blendDst: OneMinusSrcAlphaFactor,
    depthTest: false,
    depthWrite: false,
  });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    const points = new Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  draw(renderer: WebGLRenderer, to: WebGLRenderTarget, covers: readonly Cover[]): void {
    const { width, height } = to;
    const at = [...coversOf(covers, width, height)]
      .filter(([, hidden]) => hidden >= LEAST)
      .flatMap(([k, hidden]) => [k % width, Math.floor(k / width), Math.min(1, hidden)]);
    if (at.length === 0) return;
    const places = new Float32BufferAttribute(at, 3);
    places.setUsage(DynamicDrawUsage);
    // Another number of them wants a buffer of another size.
    this.geometry.dispose();
    this.geometry.setAttribute('position', places);
    this.size.set(width, height);
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
