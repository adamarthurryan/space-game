import { Color, type MeshLambertMaterial } from 'three';

/**
 * Makes a Lambert material show its `emissiveMap` as ground that shines by its own heat (sprint 16d's step 7): in full
 * at night, and by `byDay` of that where its star is high, whose light outshines it. The map and that share are
 * `model/surface/glow.ts`'s; the caller puts the map on.
 */
export function addGlow(material: MeshLambertMaterial, byDay: number): void {
  material.emissive = new Color(0xffffff);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['glowByDay'] = { value: byDay };
    shader.fragmentShader = `uniform float glowByDay;\n${shader.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
#if NUM_POINT_LIGHTS > 0
  {
    vec3 toSun = normalize(pointLights[0].position + vViewPosition);
    totalEmissiveRadiance *= mix(1.0, glowByDay, smoothstep(-0.05, 0.3, dot(normalize(vNormal), toSun)));
  }
#endif`,
    );
  };
  material.customProgramCacheKey = () => 'glow';
  material.needsUpdate = true;
}

/** Undoes `addGlow`, for a world that goes back to a generic map. */
export function removeGlow(material: MeshLambertMaterial): void {
  material.emissiveMap = null;
  material.emissive = new Color(0x000000);
  material.onBeforeCompile = () => {};
  material.customProgramCacheKey = () => '';
  material.needsUpdate = true;
}
