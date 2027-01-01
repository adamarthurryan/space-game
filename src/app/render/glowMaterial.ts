import { Color, type MeshLambertMaterial } from 'three';
import type { GlowLook } from '../../model/surface/glow';
import { patchShader, replaceChunk } from './shaderPatches';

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
 * numbers are `model/surface/glow.ts`'s; the caller puts the map on.
 */
export function addGlow(material: MeshLambertMaterial, { byDay, night }: GlowLook): void {
  material.emissive = new Color(0xffffff);
  patchShader(material, 'glow', (shader) => {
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
  patchShader(material, 'glow', null);
}
