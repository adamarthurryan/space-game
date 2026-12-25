import { BufferAttribute, BufferGeometry, Color, Line, LineBasicMaterial, type Scene } from 'three';
import { approachesFor, rendezvousTarget, targetObject } from '../../../model/sim/proximity';
import type { World } from '../../../model/sim/world';
import { placeApproaches, type ApproachPlacement } from '../approachMarkers';
import type { MapFrame } from '../mapFrame';
import { createRing, disposeRing, placeRing, type Ring } from '../ringObject';
import { hexToRgb, shipColor } from '../shipStyle';
import type { MapLayer, ViewSnapshot } from '../stages';
import { trajectoryDrawn } from '../viewFilters';

const LINE_OPACITY = 0.6;
const RING_OPACITY = 0.35;
/** The rendezvous ring's radius on screen, px (S9-23). */
export const RENDEZVOUS_RING_PX = 11;

type GhostLine = Line<BufferGeometry, LineBasicMaterial>;

/**
 * The closest approaches to the active ship's target (S9-10 in planning/archive/sprint-9.md): fills
 * `frame.approaches` with the CA 1, CA 2 and CA min markers on its path and on the open tool's
 * draft path, and draws a thin line from the ship's point at the ghost's approach to the target's
 * point then (the ghost itself is a hollow marker in the trajectory marker overlay). Also the
 * faint ring around the active ship's target ship while they are in rendezvous (S9-23, S10-30).
 * Not pickable.
 */
export class ApproachGhostLayer implements MapLayer {
  private readonly scene: Scene;
  private readonly lines: GhostLine[] = [];
  private readonly rings: Ring[] = [];
  private world: World | null = null;
  /** The ships ringed this frame, for the debug handle. */
  ringed: string[] = [];

  constructor(scene: Scene) {
    this.scene = scene;
  }

  sync(world: World): void {
    this.world = world;
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const world = this.world;
    const active = view.activeShipId;
    frame.approaches = [];
    this.ringed = [];
    if (world && active && frame.indexOf[view.frameBodyId] !== undefined) {
      frame.approaches = activeApproaches(world, frame, view, active);
      const r = rendezvousTarget(world, active, frame.t);
      if (r?.kind === 'ship' && frame.ships.indexOf[r.id] !== undefined) this.ringed = [r.id];
    }
    let used = 0;
    for (const p of frame.approaches) {
      if (!p.ghost) continue;
      const line = this.lineAt(used++);
      const ship = world?.ships[p.shipId];
      line.material.color.copy(new Color().setRGB(...hexToRgb(shipColor(world!, ship)), 'srgb'));
      const pos = line.geometry.attributes['position'] as BufferAttribute;
      const a = pos.array as Float32Array;
      const o = frame.origin;
      // Float64 subtraction first, then the float32 write (the camera-relative rule).
      a[0] = p.ship.x - o.x;
      a[1] = p.ship.y - o.y;
      a[2] = p.ship.z - o.z;
      a[3] = p.targetPos.x - o.x;
      a[4] = p.targetPos.y - o.y;
      a[5] = p.targetPos.z - o.z;
      pos.needsUpdate = true;
      line.visible = true;
    }
    for (let i = used; i < this.lines.length; i++) this.lines[i]!.visible = false;

    const fs = frame.ships;
    const pxToKm = (2 * Math.tan(frame.camera.fovRad / 2)) / Math.max(frame.camera.height, 1);
    this.ringed.forEach((id, i) => {
      const k = fs.indexOf[id]!;
      const ring = this.ringAt(i);
      const ship = world!.ships[id];
      ring.material.color.copy(new Color().setRGB(...hexToRgb(shipColor(world!, ship)), 'srgb'));
      const depth = fs.depth[k]!;
      if (!(depth < Infinity)) {
        ring.visible = false;
        return;
      }
      const c = { x: fs.world[3 * k]!, y: fs.world[3 * k + 1]!, z: fs.world[3 * k + 2]! };
      placeRing(ring, frame, c, RENDEZVOUS_RING_PX * depth * pxToKm);
    });
    for (let i = this.ringed.length; i < this.rings.length; i++) this.rings[i]!.visible = false;
  }

  private lineAt(i: number): GhostLine {
    const existing = this.lines[i];
    if (existing) return existing;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
    const line: GhostLine = new Line(
      geometry,
      new LineBasicMaterial({ transparent: true, opacity: LINE_OPACITY, depthWrite: false }),
    );
    line.frustumCulled = false;
    line.name = `approach-ghost:${i}`;
    this.scene.add(line);
    this.lines.push(line);
    return line;
  }

  private ringAt(i: number): Ring {
    const existing = this.rings[i];
    if (existing) return existing;
    const ring = createRing(this.scene, `rendezvous-ring:${i}`, RING_OPACITY);
    this.rings.push(ring);
    return ring;
  }

  dispose(): void {
    for (const l of this.lines) {
      this.scene.remove(l);
      l.geometry.dispose();
      l.material.dispose();
    }
    this.lines.length = 0;
    for (const r of this.rings) disposeRing(this.scene, r);
    this.rings.length = 0;
  }
}

/** The active ship's approach markers, on its path and on its draft's (S9-10). */
function activeApproaches(
  world: World,
  frame: MapFrame,
  view: ViewSnapshot,
  active: string,
): ApproachPlacement[] {
  const target = targetObject(world, active);
  const traj = world.derived.trajectories[active];
  if (!target || !traj || !trajectoryDrawn(view, active)) return [];
  const pick = view.approachPick;
  const out = placeApproaches(world, {
    shipId: active,
    segments: traj.segments,
    approaches: approachesFor(world, active, frame.t),
    target,
    frameBodyId: view.frameBodyId,
    viewTime: frame.t,
    draft: false,
    picked: pick && !pick.draft ? pick.key : null,
  });
  const draft = view.draft;
  if (draft && draft.shipId === active && draft.approaches.length > 0) {
    out.push(
      ...placeApproaches(world, {
        shipId: active,
        segments: draft.segments,
        approaches: draft.approaches,
        target,
        frameBodyId: view.frameBodyId,
        viewTime: frame.t,
        draft: true,
        picked: pick?.draft ? pick.key : null,
      }),
    );
  }
  return out;
}
