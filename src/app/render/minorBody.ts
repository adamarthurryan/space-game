import { BufferAttribute, BufferGeometry, SphereGeometry } from 'three';
import { hasShape, heightAt, shapeOf, type BodyShape } from '../../model/system/shape';
import type { Body } from '../../model/system/body';
import { hasOwnMap } from './bodyStyle';

/**
 * How minor bodies are drawn (sprint 16d's closing changes): a plain grey lump of the shape `model/system/shape.ts` gives them, in
 * place of the unit sphere. Null for a round body, and for one that wears a map of its own (Phobos and Deimos), whose
 * map is of a ball.
 */
export const drawnShape = (body: Body): BodyShape | null => (isShaped(body) ? shapeOf(body) : null);
/** Whether a body has one, without making it. */
export const isShaped = (body: Body): boolean => !hasOwnMap(body) && hasShape(body);

/** How far a body's drawn surface reaches from its centre, km. */
export const drawnReach = (body: Body): number => body.radius * (drawnShape(body)?.reach ?? 1);

/**
 * Disc radius, CSS px, from which a body is drawn in its own shape. Below it, it would be hidden under its marker
 * (2 px), and isn't drawn, so that no shapes are made for the many bodies seen from afar.
 */
export const SHAPE_FROM_PX = 1.25;

/** Twice as fine as the other bodies' ball: the ends of a long body curve more tightly, and show corners at the edge. */
const sphere = new SphereGeometry(1, 128, 64);

/** A unit sphere pushed out to a shape, with the shape's own normals. */
export function shapeGeometry(shape: BodyShape): BufferGeometry {
  const from = sphere.getAttribute('position');
  const positions = new Float32Array(3 * from.count);
  const normals = new Float32Array(3 * from.count);
  const normal: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < from.count; k++) {
    const [x, y, z] = [from.getX(k), from.getY(k), from.getZ(k)];
    const r = heightAt(shape, [x, y, z], normal);
    positions.set([r * x, r * y, r * z], 3 * k);
    normals.set(normal, 3 * k);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setIndex(sphere.getIndex()!.clone());
  return geometry;
}
