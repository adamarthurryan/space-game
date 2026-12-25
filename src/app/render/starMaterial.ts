import type { Material } from 'three';

/**
 * A generated star's borrowed map (S13-29 in planning/sprint-13.md). The Sun's map is orange
 * throughout, so tinting it alone leaves every star orange: its texels are first drawn `amount`
 * of the way to their luminance (brightened by MAP_LIFT, as the map is darker than white), and
 * then multiplied by the material's colour, the star's.
 */
export const MAP_LIFT = 1.4;

export function desaturateMap(material: Material, amount: number): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  float luminance = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, vec3( luminance * ${MAP_LIFT.toFixed(3)} ), ${amount.toFixed(3)} );
  diffuseColor *= sampledDiffuseColor;
#endif`,
    );
  };
  material.customProgramCacheKey = () => `desaturated-map-${amount}`;
  material.needsUpdate = true;
}
