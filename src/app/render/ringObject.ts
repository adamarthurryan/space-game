/**
 * A thin ring facing the camera, drawn as a line loop: the encounter ghosts' SOI rings (S5b-13)
 * and the SOI spheres layer (S6-27 in planning/archive/sprint-6.md) share it.
 */

import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineLoop, type Scene } from 'three';
import type { MapFrame } from './mapFrame';

/** Points around a ring. */
export const RING_POINTS = 96;

export type Ring = LineLoop<BufferGeometry, LineBasicMaterial>;

/** A ring added to the scene, with the given opacity. */
export function createRing(scene: Scene, name: string, opacity: number): Ring {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(3 * RING_POINTS), 3));
  const ring: Ring = new LineLoop(
    geometry,
    new LineBasicMaterial({ transparent: true, opacity, depthWrite: false }),
  );
  ring.frustumCulled = false;
  ring.name = name;
  scene.add(ring);
  return ring;
}

/**
 * Places the ring around a world point (km), facing the camera, relative to the scene origin:
 * float64 subtraction first, then float32 (the camera-relative rule).
 */
export function placeRing(
  ring: Ring,
  frame: MapFrame,
  world: { x: number; y: number; z: number },
  radius: number,
): void {
  const { origin, camera: cam } = frame;
  const pos = ring.geometry.attributes['position'] as BufferAttribute;
  const a = pos.array as Float32Array;
  const cx = world.x - origin.x;
  const cy = world.y - origin.y;
  const cz = world.z - origin.z;
  for (let k = 0; k < RING_POINTS; k++) {
    const th = (2 * Math.PI * k) / RING_POINTS;
    const c = radius * Math.cos(th);
    const s = radius * Math.sin(th);
    a[3 * k] = cx + c * cam.right.x + s * cam.up.x;
    a[3 * k + 1] = cy + c * cam.right.y + s * cam.up.y;
    a[3 * k + 2] = cz + c * cam.right.z + s * cam.up.z;
  }
  pos.needsUpdate = true;
  ring.visible = true;
}

export function disposeRing(scene: Scene, ring: Ring): void {
  scene.remove(ring);
  ring.geometry.dispose();
  ring.material.dispose();
}
