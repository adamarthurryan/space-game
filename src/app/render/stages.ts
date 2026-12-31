/**
 * The frame stages (decision S3-2 in planning/archive/sprint-3.md). `MapRenderer` runs them in the order
 * of `STAGES` every frame, sharing one `MapFrame`, then renders. The stages that aren't layers
 * are thin functions here; the camera stage is `camera/CameraStage.ts` and the layers are in
 * `layers/`.
 */

import type { BodyId } from '../../model/system/body';
import type { EventRegistry } from '../../model/sim/events';
import { advanceWorld, type AdvanceResult, type World } from '../../model/sim/world';
import type { ShipId } from '../../model/sim/ship';
import type { Segment } from '../../model/sim/trajectory';
import type { MapLayers } from '../store/mapFilters';
import type { ApproachInfo } from '../../model/sim/proximity';
import type { ApproachPickRef, FocusRef, MapObjectRef } from '../store/useView';
import { syncFrameShips, updateFrameBodies, updateFrameShips, type MapFrame } from './mapFrame';
import {
  measureLabels,
  placeLabels,
  updateLabelCandidates,
  updateShipLabelCandidates,
  type LabelRegistry,
} from './overlays/labelLayout';
import {
  placeTrajectoryMarkers,
  type TrajectoryMarkerRegistry,
} from './overlays/trajectoryMarkerLayout';
import { updateBeltCandidates } from './overlays/beltLabels';
import { projectFrame } from './projection';
import { placeReticle, reticlePlacement } from './targetReticle';
import type { SurfaceDetail, UnitPrefs } from '../store/settings';

/**
 * The stages, in run order. The ships stage comes before the camera, which may focus a ship;
 * projection comes before the layers, which need this frame's disc sizes (S2-7).
 */
export const STAGES = [
  'clock',
  'bodies',
  'ships',
  'camera',
  'projection',
  'layers',
  'labels',
] as const;
export type StageName = (typeof STAGES)[number];

/** What the layers need of the view store, read once per frame. */
export interface ViewSnapshot {
  focus: FocusRef;
  selected: MapObjectRef | null;
  hovered: MapObjectRef | null;
  /** The body trajectories are drawn relative to: the resolved reference frame (S5b-1). */
  frameBodyId: BodyId;
  /** The active ship, if it is coasting (S4-9). */
  activeShipId: ShipId | null;
  /** Whether the map is drawn at a preview time, not now: map editing is off (S5-11). */
  previewing: boolean;
  /** The object flashing, and the wall seconds since the flash began (S5b-11); null if none. */
  flash: { ref: MapObjectRef; elapsed: number } | null;
  /** The Filters panel's map layers (S6-26). */
  layers: MapLayers;
  /** The ships whose trajectories are drawn, from the Trajectories filter (S6-26). */
  trajectoryShips: ReadonlySet<ShipId> | 'all';
  /** The open tool's draft, for the active ship (S7-23 in planning/archive/sprint-7.md); null if none. */
  draft: MapDraft | null;
  /** The active ship's target, if it is a body (asteroid and comet orbits on demand, S8-22). */
  targetBodyId: BodyId | null;
  /** The approach marker picked for the target's ghost (S9-10); null: CA 1. */
  approachPick: ApproachPickRef | null;
  /** The unit settings, for the marker texts (S10-23 in planning/archive/sprint-10.md). */
  units: UnitPrefs;
  /** How finely generated worlds' own surfaces are drawn (S16d-24 in planning/sprint-16d.md). */
  surfaceDetail: SurfaceDetail;
  /** Settings → Developer → Hide clouds and air: generated worlds without anything above their ground (S16d-3). */
  bareGround: boolean;
}

/** What the map draws of a draft: the path through the draft nodes, and the nodes. */
export interface MapDraft {
  shipId: ShipId;
  segments: readonly Segment[];
  /** The draft nodes, in time order. */
  nodes: readonly { id: string; t: number }[];
  /** The closest approaches to the target on the draft path (S9-10). */
  approaches: readonly ApproachInfo[];
}

/** One kind of object on the map, as a plain three.js layer. */
export interface MapLayer {
  update(frame: MapFrame, view: ViewSnapshot): void;
  /** Called when the store version changes: rebuild objects if the set of entities changed. */
  sync?(world: World): void;
  dispose(): void;
}

/**
 * Clock stage: advances the world by a frame of wall time, stopping at every sim event on the
 * way (S3-9). Returns what the frame did, so the caller can bump the store version when an event
 * was handled or the warp dropped to ×1 (a warp-to's arrival, S5-14, S10-2); null when `held`:
 * the game menu is open (the true pause, S10-5 in planning/archive/sprint-10.md) or the debug handle
 * froze the clock, and the world doesn't move.
 */
export function clockStage(
  world: World,
  dtWall: number,
  events: EventRegistry,
  held = false,
): AdvanceResult | null {
  if (held) return null;
  return advanceWorld(world, dtWall, events);
}

/** Whether a clock frame changed what panels show: events handled or a drop to ×1. */
export const clockFrameChanged = (r: AdvanceResult | null): boolean =>
  !!r && (r.events > 0 || r.dropped !== null);

/**
 * Bodies stage: the frame's time, which is the preview time or now (S5-10), and every body's
 * world position at it.
 */
export function bodiesStage(frame: MapFrame, world: World, viewTime: number): void {
  updateFrameBodies(frame, world.system, viewTime, world.clock.t);
}

/**
 * Ships stage (S3-2): the drawn ship set (arrays reallocated only when it changes), and each
 * ship's world position at the new t.
 */
export function shipsStage(frame: MapFrame, world: World): void {
  syncFrameShips(frame, world);
  updateFrameShips(frame, world);
}

/** Projection stage: screen positions, discs, markers and merging (S2-7, S3-20). */
export function projectionStage(frame: MapFrame, world: World, view: ViewSnapshot): void {
  projectFrame(frame, world.system, view);
}

/**
 * Labels stage: candidates, declutter, and the span positions (S2-15); then the trajectory
 * markers, whose texts give way to the labels (S3-19).
 */
export function labelsStage(
  reg: LabelRegistry,
  markers: TrajectoryMarkerRegistry,
  frame: MapFrame,
  world: World,
  view: ViewSnapshot,
): void {
  measureLabels(reg);
  updateLabelCandidates(reg, frame, world.system, view);
  updateShipLabelCandidates(reg, frame, world, view);
  updateBeltCandidates(reg, frame, world.system, view.layers.labels);
  placeLabels(reg, frame, world, view);
  placeReticle(reg.reticle, reticlePlacement(frame, world, view.activeShipId));
  placeTrajectoryMarkers(markers, frame, world, view);
}
