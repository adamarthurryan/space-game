import { Color, type Scene } from 'three';
import type { World } from '../../../model/sim/world';
import { encounterGhosts, encounterShips, segmentGhosts } from '../encounterGhosts';
import type { MapFrame } from '../mapFrame';
import { createRing, disposeRing, placeRing, type Ring } from '../ringObject';
import { hexToRgb, PLAYER_SHIP_COLOR, shipColor } from '../shipStyle';
import type { MapLayer, ViewSnapshot } from '../stages';
import { trajectoryDrawn } from '../viewFilters';

const RING_OPACITY = 0.55;

/**
 * Encounter ghosts (S5b-13 in planning/archive/sprint-5b.md): for each SOI entry on the selected,
 * hovered, focused or active ship's path, a ring of the entered body's SOI radius, facing the
 * camera, where the body will be at the entry time. Their hollow markers and "Moon at entry"
 * labels are in the trajectory marker overlay, from `frame.encounters`, which this layer fills.
 * In a preview, only entries after the preview time. Not pickable.
 */
export class EncounterGhostLayer implements MapLayer {
  private readonly rings: Ring[] = [];
  private world: World | null = null;
  private readonly scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  sync(world: World): void {
    this.world = world;
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const world = this.world;
    frame.encounters =
      world && frame.indexOf[view.frameBodyId] !== undefined
        ? encounterGhosts(
            world,
            encounterShips(
              frame.ships.ids.filter((id) => trajectoryDrawn(view, id)),
              view,
            ),
            view.frameBodyId,
            frame.t,
          ).filter((g) => !frame.bodyHidden[frame.indexOf[g.bodyId] ?? -1])
        : [];
    // The draft's encounters too (S7-23 in planning/archive/sprint-7.md), after its first node.
    const draft = view.draft;
    if (world && draft && draft.nodes.length > 0 && frame.indexOf[view.frameBodyId] !== undefined) {
      const after = Math.max(frame.t, draft.nodes[0]!.t);
      frame.encounters.push(
        ...segmentGhosts(
          world,
          draft.shipId,
          draft.segments,
          view.frameBodyId,
          frame.t,
          after,
        ).filter((g) => !frame.bodyHidden[frame.indexOf[g.bodyId] ?? -1]),
      );
    }
    frame.encounters.forEach((g, i) => {
      const ring = this.ringAt(i);
      const color = world ? shipColor(world, world.ships[g.shipId]) : PLAYER_SHIP_COLOR;
      ring.material.color.copy(new Color().setRGB(...hexToRgb(color), 'srgb'));
      placeRing(ring, frame, g.world, g.soiRadius);
    });
    for (let i = frame.encounters.length; i < this.rings.length; i++)
      this.rings[i]!.visible = false;
  }

  private ringAt(i: number): Ring {
    const existing = this.rings[i];
    if (existing) return existing;
    const ring = createRing(this.scene, `encounter-ghost:${i}`, RING_OPACITY);
    this.rings.push(ring);
    return ring;
  }

  dispose(): void {
    for (const r of this.rings) disposeRing(this.scene, r);
    this.rings.length = 0;
  }
}
