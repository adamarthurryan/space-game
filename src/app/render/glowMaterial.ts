import {
  Color,
  DataTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  type IUniform,
  type MeshLambertMaterial,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { BAND_RANGES, thermalRadiance } from '../../model/sensing';
import {
  DARK,
  GLOW_STEP,
  GLOWS,
  halfOf,
  kelvinOf,
  type GlowLook,
  type HeatMap,
} from '../../model/surface/heat';
import { patchShader, replaceChunk } from './shaderPatches';

/** `glowOf` of `model/surface/heat.ts`, in GLSL: change both together (`test/smoke/shaders.mjs` compares them). It reads `glowTable`. */
const glowCode = (dark: number): string => /* glsl */ `
uniform sampler2D uGlows;
vec3 shines( const in float kelvin ) {
  int step = int( floor( kelvin / ${GLOW_STEP.toFixed(1)} + 0.5 ) );
  return texelFetch( uGlows, ivec2( min( step, ${GLOWS.length / 3 - 1} ), 0 ), 0 ).rgb;
}
vec3 glowOf( const in float kelvin, const in float melt, const in float molten, const in float clear ) {
  vec3 light = vec3( 0.0 );
  if ( melt > 0.0 ) light += melt * shines( molten );
  if ( kelvin >= ${dark.toFixed(1)} ) light += ( 1.0 - melt ) * clear * shines( kelvin );
  return light;
}
`;
export const GLOW_OF = glowCode(DARK);

/** K: the coldest ground whose own light a picture in real units has: at 500 K a camera on the largest telescope would count days for it. */
export const REAL_DARK = 500;

/** `GLOWS` for `GLOW_OF`'s `uGlows`, so that the curve is worked out in one place alone. */
export function glowTable(light: ArrayLike<number> = GLOWS): DataTexture {
  const steps = light.length / 3;
  const data = Float32Array.from({ length: 4 * steps }, (_, k) =>
    k % 4 === 3 ? 1 : light[3 * Math.floor(k / 4) + (k % 4)]!,
  );
  const t = new DataTexture(data, steps, 1, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
}

/** The same table in W/m²/sr: what ground at a heat truly gives off in each band (`thermalRadiance`). Made once. */
let trueGlows: Float64Array | null = null;
const realGlows = (): Float64Array =>
  (trueGlows ??= Float64Array.from(GLOWS, (_, k) =>
    thermalRadiance(Math.floor(k / 3) * GLOW_STEP, BAND_RANGES[k % 3]!),
  ));

/**
 * Draws a world's heat as the light it gives off, for a material's `emissiveMap`. Free it as any texture. In real units its `userData.unit`
 * is the W/m²/sr of a 1 in it.
 */
export type DrawGlow = (heat: HeatMap, anisotropy: number) => Texture;

/**
 * Makes `DrawGlow` for a renderer (sprint 16e): each heat map is drawn once, by `GLOW_OF`, into a picture of its own size, which the
 * sphere then wears. Not worked out on the sphere itself: there a pixel sees many of the map's, or parts of
 * four, and it is their light that must be averaged. The glow of their mean heat is far from the same.
 *
 * With `real` it is true light and not the map's look: float16s, over the brightest that the map holds.
 */
export function createGlowDrawer(
  renderer: WebGLRenderer,
  real = false,
): { draw: DrawGlow; dispose(): void } {
  const table = glowTable(real ? realGlows() : GLOWS);
  const code = real ? glowCode(REAL_DARK) : GLOW_OF;
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const made = new Map<WebGLRenderTarget, HeatMap>();

  /** By the layers that a heat map has: kept, so that a world's next size needs no shader made. */
  const materials = new Map<string, ShaderMaterial>();
  const materialFor = (names: readonly string[]): ShaderMaterial => {
    const key = names.join();
    const has = (name: string, or: string) =>
      names.includes(name) ? `texelFetch( ${name}, at, 0 ).r` : or;
    const material =
      materials.get(key) ??
      new ShaderMaterial({
        uniforms: {
          uGlows: { value: table },
          uOver: { value: 1 },
          ...Object.fromEntries(names.map((n): [string, IUniform] => [n, { value: null }])),
        },
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: `${code}
uniform float uOver;
${names.map((name) => `uniform sampler2D ${name};`).join('\n')}
void main() {
  // The map's first row is the north, and a picture's the south.
  ivec2 at = ivec2( gl_FragCoord.xy );
  at.y = textureSize( uTemperature, 0 ).y - 1 - at.y;
  gl_FragColor = vec4( glowOf( ${has('uTemperature', '0.0')}, ${has('uMelt', '0.0')}, ${has('uMolten', '0.0')}, ${has('uClear', '1.0')} ) / uOver, 1.0 );
}`,
      });
    materials.set(key, material);
    return material;
  };

  const fill = (target: WebGLRenderTarget, heat: HeatMap): void => {
    const layers = Object.entries({
      uTemperature: heat.temperature,
      uMelt: heat.melt,
      uMolten: heat.molten,
      uClear: heat.clear,
    }).flatMap(([name, values]) => {
      if (!values) return [];
      const t = new DataTexture(values, heat.width, heat.height, RedFormat);
      if (values instanceof Uint16Array) t.type = HalfFloatType;
      t.needsUpdate = true;
      return [{ name, t }];
    });
    const material = materialFor(layers.map((l) => l.name));
    for (const { name, t } of layers) material.uniforms[name]!.value = t;
    material.uniforms['uOver']!.value = (target.texture.userData['unit'] as number) ?? 1;
    quad.material = material;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    for (const { t } of layers) t.dispose();
  };

  // What was drawn is lost with the graphics context, unlike a texture that three.js can send again.
  const restored = () => {
    for (const [target, heat] of made) fill(target, heat);
  };
  renderer.domElement.addEventListener('webglcontextrestored', restored);

  return {
    draw(heat, anisotropy) {
      const target = new WebGLRenderTarget(heat.width, heat.height, {
        depthBuffer: false,
        // Bytes in sRGB: the card turns the light into them, and back before it averages.
        ...(real ? { type: HalfFloatType } : { colorSpace: SRGBColorSpace }),
        wrapS: RepeatWrapping,
        magFilter: LinearFilter,
        minFilter: LinearMipmapLinearFilter,
        generateMipmaps: true,
        anisotropy,
      });
      if (real) target.texture.userData['unit'] = brightestOf(heat);
      made.set(target, heat);
      target.texture.addEventListener('dispose', () => {
        made.delete(target);
        target.dispose();
      });
      fill(target, heat);
      return target.texture;
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', restored);
      for (const target of made.keys()) target.dispose();
      made.clear();
      for (const m of materials.values()) m.dispose();
      quad.geometry.dispose();
      table.dispose();
    },
  };
}

/** W/m²/sr, in its brightest band, of the hottest place of a map. */
function brightestOf({ temperature, molten }: HeatMap): number {
  let hottest = 0;
  // Float16s of no less than 0 are in order as they stand.
  for (const layer of [temperature, molten])
    layer?.forEach((h) => (hottest = Math.max(hottest, h)));
  const k = 3 * Math.min(GLOWS.length / 3 - 1, Math.round(kelvinOf(hottest) / GLOW_STEP));
  return Math.max(...realGlows().subarray(k, k + 3), 1e-30);
}
/** Whether any of a world's heat shines enough for a picture in real units. */
export const reallyGlows = ({ temperature, melt }: HeatMap): boolean =>
  melt !== null || temperature.some((half) => half >= REAL_DARK_HALF);
const REAL_DARK_HALF = halfOf(REAL_DARK);

/**
 * How much of its glow a place shows: the factor on its `emissiveMap`, by the luminance of that (`glows`) and of the
 * sunlight it sends back (`sunlit`), and the cosine of its star's height. What `addGlow`'s shader does, for
 * tests: change both together (`test/smoke/shaders.mjs` compares them).
 */
export function glowShown(
  glows: number,
  sunlit: number,
  sunHigh: number,
  { byDay, night }: GlowLook,
): number {
  const own = Math.max(glows, 1e-6);
  const t = Math.min(Math.max((sunHigh + 0.05) / 0.15, 0), 1);
  const most = own * (1 + (night - 1) * t * t * (3 - 2 * t));
  return Math.max(byDay, (Math.cbrt(most ** 3 + sunlit ** 3) - sunlit) / own);
}

/**
 * Makes a Lambert material show its `emissiveMap` as ground that shines by its own heat (sprint 16d's step 7): in full
 * at night, and by `byDay` of that where its star's light outshines it. Between, the two run together as the cube root
 * of the sum of their cubes, about the brighter of the two: so no place is darker by day than such ground is at night
 * (step 12; `night` is how much of it the night has too), and there is no line at the edge of night. The map and both
 * numbers are `model/surface/heat.ts`'s; the caller puts the map on.
 */
export function addGlow(material: MeshLambertMaterial, { byDay, night }: GlowLook): void {
  material.emissive = new Color(0xffffff);
  patchShader(material, 'heat', (shader) => {
    shader.uniforms['uGlow'] = { value: [byDay, night] };
    shader.fragmentShader = `uniform vec2 uGlow;\n${replaceChunk(
      shader.fragmentShader,
      'lights_fragment_end',
      `#include <lights_fragment_end>
  {
    const vec3 seen = vec3( 0.2126, 0.7152, 0.0722 );
#if NUM_POINT_LIGHTS > 0
    float sunHigh = dot( normal, normalize( pointLights[0].position + vViewPosition ) );
#else
    float sunHigh = 0.0;
#endif
    float sunlit = dot( reflectedLight.directDiffuse, seen );
    float glows = max( dot( totalEmissiveRadiance, seen ), 1e-6 );
    float most = glows * mix( 1.0, uGlow.y, smoothstep( -0.05, 0.1, sunHigh ) );
    float both = pow( most * most * most + sunlit * sunlit * sunlit, 1.0 / 3.0 );
    totalEmissiveRadiance *= max( uGlow.x, ( both - sunlit ) / glows );
  }`,
    )}`;
  });
}

/** Undoes `addGlow`, for a world that goes back to a generic map. */
export function removeGlow(material: MeshLambertMaterial): void {
  material.emissiveMap = null;
  material.emissive = new Color(0x000000);
  patchShader(material, 'heat', null);
}
