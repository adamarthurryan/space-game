import { Color, type Scene } from 'three';
import type { BodySystem } from '../../../model/system/body';
import { getBody } from '../../../model/system/body';
import type { World } from '../../../model/sim/world';
import { bodyStyle } from '../bodyStyle';
import { frameWorldInto, type MapFrame } from '../mapFrame';
import { createRing, disposeRing, placeRing, type Ring } from '../ringObject';
import { soiRings } from '../soiRings';
import type { MapLayer, ViewSnapshot } from '../stages';

const scratch = { x: 0, y: 0, z: 0 };

/**
 * SOI spheres (S6-27 in planning/archive/sprint-6.md): with the Filters panel's SOI spheres layer on, a
 * thin camera-facing ring of each visible major body's SOI radius, in its colour, faded by its
 * size on screen and hidden under 4 px. Not pickable.
 */
export class SoiLayer implements MapLayer {
  private readonly rings: Ring[] = [];
  private readonly scene: Scene;
  private system: BodySystem;
  /** Debug: the bodies ringed last frame. */
  drawn: string[] = [];

  constructor(scene: Scene, system: BodySystem) {
    this.scene = scene;
    this.system = system;
  }

  sync(world: World): void {
    this.system = world.system;
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const rings = view.layers.soiSpheres ? soiRings(frame, this.system) : [];
    this.drawn = rings.map((r) => frame.order[r.index]!);
    rings.forEach((r, k) => {
      const ring = this.ringAt(k);
      const body = getBody(this.system, frame.order[r.index]!);
      ring.material.color.copy(new Color(bodyStyle(body).color));
      ring.material.opacity = r.alpha;
      placeRing(ring, frame, frameWorldInto(frame, r.index, scratch), r.radius);
    });
    for (let k = rings.length; k < this.rings.length; k++) this.rings[k]!.visible = false;
  }

  private ringAt(k: number): Ring {
    const existing = this.rings[k];
    if (existing) return existing;
    const ring = createRing(this.scene, `soi-ring:${k}`, 0);
    this.rings.push(ring);
    return ring;
  }

  dispose(): void {
    for (const r of this.rings) disposeRing(this.scene, r);
    this.rings.length = 0;
  }
}
