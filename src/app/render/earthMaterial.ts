import { Color, Mesh, MeshLambertMaterial, type SphereGeometry, type Texture } from 'three';

/**
 * Earth's clouds and night lights (S8b-7 in planning/archive/sprint-8b.md).
 */

/** The clouds drift one turn every 50 days against the ground, so they move at high warp. */
export const CLOUD_DRIFT_PERIOD = 50 * 86_400;
/** The cloud shell's radius over the body's. */
export const CLOUD_SCALE = 1.01;

/** The clouds' extra turn about the pole at t, rad. */
export const cloudDrift = (t: number): number => ((t / CLOUD_DRIFT_PERIOD) % 1) * 2 * Math.PI;

/**
 * Makes a Lambert material show `night` as emitted light on the night side only: the emissive
 * term is scaled by smoothstep(0.1, −0.1, N·L), L towards the scene's one point light (the Sun).
 */
export function addNightLights(material: MeshLambertMaterial, night: Texture): void {
  material.emissiveMap = night;
  material.emissive = new Color(0xffffff);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
#if NUM_POINT_LIGHTS > 0
  {
    vec3 toSun = normalize(pointLights[0].position + vViewPosition);
    totalEmissiveRadiance *= smoothstep(0.1, -0.1, dot(normal, toSun));
  }
#endif`,
    );
  };
  material.customProgramCacheKey = () => 'night-lights';
  material.needsUpdate = true;
}

/** A cloud shell for a sphere of unit radius, as its child; hidden until its map loads. */
export function createCloudShell(
  geometry: SphereGeometry,
): Mesh<SphereGeometry, MeshLambertMaterial> {
  const material = new MeshLambertMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'clouds';
  mesh.scale.setScalar(CLOUD_SCALE);
  mesh.visible = false;
  return mesh;
}
