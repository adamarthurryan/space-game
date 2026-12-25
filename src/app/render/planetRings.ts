import { DoubleSide, Mesh, MeshLambertMaterial, RingGeometry, Vector3 } from 'three';

/**
 * A planet's rings (S8b-6 in planning/archive/sprint-8b.md): a flat annulus in the planet's equatorial
 * plane, built in units of the planet's radius so it can be a child of the planet's sphere (it
 * then moves, turns, hides and dims with it). Its UVs are remapped so u runs from the inner to the
 * outer edge, sampling a 1D radial strip with alpha.
 */
export function createRingMesh(
  innerRatio: number,
  outerRatio: number,
): Mesh<RingGeometry, MeshLambertMaterial> {
  const geometry = new RingGeometry(innerRatio, outerRatio, 256, 1);
  // RingGeometry lies in xy; the sphere's equator is its xz plane (its pole is +y).
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes['position']!;
  const uv = geometry.attributes['uv']!;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (Math.hypot(v.x, v.z) - innerRatio) / (outerRatio - innerRatio), 0.5);
  }
  uv.needsUpdate = true;
  // Rings scatter light, so they stay bright at low Sun angles and seen from the far side: an
  // emissive copy of the strip (set with the map) under the Lambert term.
  const material = new MeshLambertMaterial({
    emissive: 0x8c8c8c,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'rings';
  // Hidden until its strip has loaded.
  mesh.visible = false;
  return mesh;
}
