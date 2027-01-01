/**
 * The map renderer (decision S3-1 in planning/archive/sprint-3.md): plain three.js. It owns the
 * `WebGLRenderer`, the scene and camera, a `ResizeObserver` on its container, the map input
 * listeners on the canvas, and the `requestAnimationFrame` loop, which runs the frame stages in
 * the order of `STAGES` (S3-2) and then renders. It is the only place in `render/` that reads the
 * wall clock. The sensors view hides the map and doesn't take it down: see `runHidden`.
 */

import { ACESFilmicToneMapping, Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { World } from '../../model/sim/world';
import type { BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import { filtersActive, visibleSet } from '../store/mapFilters';
import { shownShips } from '../store/shown';
import { FLASH_MS, mapSelection, resolveActiveShip, useView } from '../store/useView';
import { useWorld } from '../store/useWorld';
import { CameraStage } from './camera/CameraStage';
import { FAR, FOV_DEG, NEAR } from './camera/framing';
import { clockFrozen, noteDrop, registerDebug } from './debugHandle';
import { mapPerf } from './perfStats';
import { attachCameraInput } from './input/cameraInput';
import { attachPointerInput } from './input/pointerInput';
import { BeltLayer } from './layers/BeltLayer';
import { BodyLayer } from './layers/BodyLayer';
import { BodyTextures, browserLoader } from './bodyTextures';
import { createGlowDrawer } from './glowMaterial';
import { SurfaceTextures } from './surfaceTextures';
import { EncounterGhostLayer } from './layers/EncounterGhostLayer';
import { ApproachGhostLayer } from './layers/ApproachGhostLayer';
import { MarkerLayer } from './layers/MarkerLayer';
import { NodeGizmo } from './NodeGizmo';
import { OrbitLayer } from './layers/OrbitLayer';
import { SoiLayer } from './layers/SoiLayer';
import { TrajectoryLayer } from './layers/TrajectoryLayer';
import { DraftLayer } from './layers/DraftLayer';
import type { MapDraft } from './stages';
import { refreshDraft, useToolDraft } from '../store/toolDraft';
import { resolveFrameBody, type MapFrame } from './mapFrame';
import { previewCaughtUp, viewTime } from './previewTime';
import type { LabelRegistry } from './overlays/labelLayout';
import type { TrajectoryMarkerRegistry } from './overlays/trajectoryMarkerLayout';
import {
  bodiesStage,
  clockFrameChanged,
  clockStage,
  labelsStage,
  projectionStage,
  shipsStage,
  STAGES,
  type MapLayer,
  type StageName,
  type ViewSnapshot,
} from './stages';
import { useSettings } from '../store/settings';
import { MAP_BACKGROUND } from './bodyStyle';

/** The drawing buffer's pixel ratio is capped, as R3F's default was. */
const MAX_PIXEL_RATIO = 2;

export class MapRenderer {
  readonly frame: MapFrame;
  private readonly renderer: WebGLRenderer;
  private readonly textures: BodyTextures;
  private readonly surfaces: SurfaceTextures;
  private readonly glow: ReturnType<typeof createGlowDrawer>;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, NEAR, FAR);
  private readonly cameraStage: CameraStage;
  private readonly layers: MapLayer[];
  /** Each layer's name in the frame statistics (S10-18). */
  private readonly layerNames: string[];
  private readonly gizmo: NodeGizmo;
  private readonly detach: (() => void)[] = [];
  private readonly resizeObserver: ResizeObserver;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  private rafId = 0;
  private lastTimestamp: number | null = null;
  private dtWall = 0;
  private view: ViewSnapshot;

  private readonly labels: LabelRegistry;
  private readonly markers: TrajectoryMarkerRegistry;
  /** The body system this renderer's frame and layers were built for. */
  private readonly system: World['system'];

  constructor(
    container: HTMLElement,
    frame: MapFrame,
    labels: LabelRegistry,
    markers: TrajectoryMarkerRegistry,
  ) {
    this.frame = frame;
    this.labels = labels;
    this.markers = markers;
    const world = useWorld.getState().world;
    this.system = world.system;

    this.renderer = new WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    // Body maps, loaded as bodies grow on screen (S8b-3); kept for the renderer's life.
    this.textures = new BodyTextures(
      browserLoader(),
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.glow = createGlowDrawer(this.renderer);
    this.surfaces = new SurfaceTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
      this.glow.draw,
    );
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);
    this.scene.background = new Color(MAP_BACKGROUND);

    this.cameraStage = new CameraStage(this.camera, frame);
    const trajectories = new TrajectoryLayer(this.scene);
    const soi = new SoiLayer(this.scene, world.system);
    const draft = new DraftLayer(this.scene);
    const approaches = new ApproachGhostLayer(this.scene);
    const bodies = new BodyLayer(this.scene, frame, world.system, this.textures, this.surfaces);
    this.gizmo = new NodeGizmo(this.scene, this.camera);
    // Layers draw in this order, so markers come last, and the gizmo is drawn on top.
    const belts = new BeltLayer(this.scene, world.system);
    const named: [string, MapLayer][] = [
      ['belts', belts],
      ['bodies', bodies],
      ['orbits', new OrbitLayer(this.scene, frame, world.system)],
      ['soi', soi],
      ['trajectories', trajectories],
      ['draft', draft],
      ['encounters', new EncounterGhostLayer(this.scene)],
      ['approaches', approaches],
      ['markers', new MarkerLayer(this.scene, frame, world.system)],
      ['gizmo', this.gizmo],
    ];
    this.layers = named.map(([, l]) => l);
    this.layerNames = named.map(([n]) => `layer:${n}`);
    for (const l of this.layers) l.sync?.(world);
    this.view = this.readView(world);

    // Pointer input first: it claims gizmo and node drags before the camera sees them.
    this.detach.push(attachPointerInput(canvas, frame, this.gizmo, () => this.markers.placed));
    this.detach.push(attachCameraInput(canvas, this.cameraStage.controller));
    this.detach.push(
      useWorld.subscribe((s, prev) => {
        if (s.world.system !== this.system) return;
        if (s.version !== prev.version || s.world !== prev.world) {
          const t0 = performance.now();
          for (const l of this.layers) l.sync?.(s.world);
          mapPerf.push('layer sync', performance.now() - t0);
        }
      }),
    );

    this.resize(container.clientWidth, container.clientHeight);
    this.resizeObserver = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) this.resize(box.width, box.height);
    });
    this.resizeObserver.observe(container);

    registerDebug('frame', frame);
    registerDebug('controller', this.cameraStage.controller);
    registerDebug('trajectories', trajectories);
    registerDebug('soi', soi);
    registerDebug('belts', belts);
    registerDebug('draft', draft);
    registerDebug('approachLayer', approaches);
    registerDebug('bodies', bodies);
    registerDebug('textures', this.textures);
    registerDebug('surfaces', this.surfaces);
    registerDebug('markers', markers);
    registerDebug('gizmo', () => this.gizmo.debug(frame));
    registerDebug('mapDraws', () => this.renderer.info.render.frame);
    registerDebug('redraw', () => {
      this.renderer.render(this.scene, this.camera);
      return canvas;
    });
  }

  /** Starts the loop. */
  start(): void {
    if (this.rafId !== 0) return;
    const loop = (timestamp: number) => {
      this.rafId = requestAnimationFrame(loop);
      this.dtWall = this.lastTimestamp === null ? 0 : (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      this.renderFrame();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  /** Stops the loop, detaches input, disposes every layer, the renderer and its canvas. */
  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.resizeObserver.disconnect();
    for (const d of this.detach) d();
    this.cameraStage.dispose();
    for (const l of this.layers) l.dispose();
    this.textures.dispose();
    this.surfaces.dispose();
    this.glow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  /** The view for this frame, at the time the map is drawn at (S5-10). */
  private readView(world: World): ViewSnapshot {
    const v = useView.getState();
    const { focus, frame, selected, hovered, activeShipId, preview, flash } = v;
    const left = flash ? flash.until - performance.now() : 0;
    const active = resolveActiveShip(world, activeShipId);
    const mode = v.filters.layers.trajectories;
    let trajectoryShips: ReadonlySet<ShipId> | 'all' = 'all';
    if (mode !== 'all') {
      const ids = new Set<ShipId>(
        mode === 'shown' ? shownShips(world, v.show, selected, activeShipId) : [],
      );
      if (active && mode !== 'none') ids.add(active);
      trajectoryShips = ids;
    }
    return {
      layers: v.filters.layers,
      trajectoryShips,
      focus,
      selected: mapSelection(selected),
      hovered,
      frameBodyId: resolveFrameBody(world, frame, viewTime(world.clock.t, preview)),
      activeShipId: resolveActiveShip(world, activeShipId),
      previewing: preview !== null,
      flash: flash && left > 0 ? { ref: flash.ref, elapsed: (FLASH_MS - left) / 1000 } : null,
      draft: mapDraft(active),
      targetBodyId: targetBody(world, active),
      approachPick: v.approachPick?.shipId === active ? v.approachPick : null,
      units: useSettings.getState().units,
      surfaceDetail: useSettings.getState().graphics.surfaceDetail,
      bareGround: useSettings.getState().developer.bareGround,
    };
  }

  /** The inputs the visibility was last computed from: recomputed only when one changes. */
  private visibilityKey: unknown[] = [];

  /**
   * What the Filters panel hides (S6-28 in planning/archive/sprint-6.md), into `frame.bodyHidden` and
   * `frame.shipHidden`, recomputed when the world, the filters, the focus, the selection or the
   * active ship change.
   */
  private updateVisibility(world: World): void {
    const v = useView.getState();
    const key = [
      world,
      useWorld.getState().version,
      v.filters,
      v.focus,
      v.selected,
      v.activeShipId,
    ];
    if (key.every((k, i) => k === this.visibilityKey[i])) return;
    this.visibilityKey = key;
    const frame = this.frame;
    if (!filtersActive(v.filters)) {
      frame.bodyHidden.fill(0);
      frame.shipHidden = new Set();
      return;
    }
    const vis = visibleSet(world, v.filters, {
      focus: v.focus,
      selected: v.selected,
      activeShipId: resolveActiveShip(world, v.activeShipId),
      t: frame.t,
    });
    frame.order.forEach((id, i) => (frame.bodyHidden[i] = vis.bodies.has(id) ? 0 : 1));
    frame.shipHidden = new Set(Object.keys(world.ships).filter((id) => !vis.ships.has(id)));
  }

  /** The preview time, or now; a preview that now has caught up ends here (S5-9). */
  private readViewTime(world: World): number {
    const { preview, endPreview } = useView.getState();
    if (previewCaughtUp(world.clock.t, preview)) {
      endPreview();
      return world.clock.t;
    }
    return viewTime(world.clock.t, preview);
  }

  /**
   * One frame: the queued node edit (S4-8), every stage in order, then the draw. Each stage, each
   * layer, the draw and the whole frame are timed into `mapPerf`, with the sim's counters for the
   * frame (S10-18).
   */
  private renderFrame(): void {
    // A load or a new game replaced the system (S10-9): Scene makes a new renderer for it, so
    // this one draws nothing more.
    if (useWorld.getState().world.system !== this.system) return;
    const start = performance.now();
    const d = useWorld.getState().world.derived;
    const before = {
      misses: d.cacheStats.misses,
      hits: d.cacheStats.hits,
      pairs: d.proximity.stats.pairSearches,
      alarms: d.alarmStats.schedules,
    };
    if (useView.getState().mainView !== 'map') {
      this.runHidden(start);
      return;
    }
    this.gizmo.flush();
    mapPerf.push('node edit', performance.now() - start);
    for (const stage of STAGES) {
      const t0 = performance.now();
      this.runStage(stage);
      mapPerf.push(stage, performance.now() - t0);
    }
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    const end = performance.now();
    mapPerf.push('render', end - t0);
    mapPerf.push('frame', end - start);
    // The same derived data unless a load replaced the world this frame.
    const after = useWorld.getState().world.derived;
    if (after === d) {
      mapPerf.count('trajectory recomputes', d.cacheStats.misses - before.misses);
      mapPerf.count('trajectory cache hits', d.cacheStats.hits - before.hits);
      mapPerf.count('pair searches', d.proximity.stats.pairSearches - before.pairs);
      mapPerf.count('alarm schedules', d.alarmStats.schedules - before.alarms);
    }
    mapPerf.count('draw calls', this.renderer.info.render.calls);
    mapPerf.endFrame();
  }

  /**
   * A frame while another view has the screen (S16e-9 in planning/sprint-16e.md): the clock runs on, as it runs here, and a
   * preview that now has caught up ends. Nothing else moves and nothing is drawn, so the map comes back as it was left.
   */
  private runHidden(start: number): void {
    this.runStage('clock');
    this.readViewTime(useWorld.getState().world);
    const end = performance.now();
    mapPerf.push('clock', end - start);
    mapPerf.push('frame', end - start);
    mapPerf.endFrame();
  }

  private runStage(stage: StageName): void {
    const world: World = useWorld.getState().world;
    const frame = this.frame;
    switch (stage) {
      case 'clock': {
        // The game menu is the true pause (S10-1, S10-5); the debug handle can freeze too.
        const held = useView.getState().menu || clockFrozen();
        const r = clockStage(world, this.dtWall, useWorld.getState().events, held);
        if (r) mapPerf.count('events', r.events);
        if (r?.dropped) noteDrop(world.clock.t, r.dropped);
        if (clockFrameChanged(r)) useWorld.getState().bumpVersion();
        return;
      }
      case 'bodies':
        bodiesStage(frame, world, this.readViewTime(world));
        return;
      case 'ships':
        this.updateVisibility(world);
        // The draft follows the clock and the plan (S7-19).
        refreshDraft(this.lastTimestamp ?? 0);
        this.view = this.readView(world);
        shipsStage(frame, world);
        return;
      case 'camera':
        this.cameraStage.update(frame, this.dtWall, this.width, this.height, this.pixelRatio);
        return;
      case 'projection':
        projectionStage(frame, world, this.view);
        return;
      case 'layers':
        for (let i = 0; i < this.layers.length; i++) {
          const t0 = performance.now();
          this.layers[i]!.update(frame, this.view);
          mapPerf.push(this.layerNames[i]!, performance.now() - t0);
        }
        return;
      case 'labels':
        labelsStage(this.labels, this.markers, frame, world, this.view);
        return;
    }
  }
}

/** The map's view of the open tool's draft, for the active ship (S7-23). */
function mapDraft(activeShipId: ShipId | null): MapDraft | null {
  const p = useToolDraft.getState().preview;
  if (!p || p.shipId !== activeShipId || !p.trajectory) return null;
  return {
    shipId: p.shipId,
    segments: p.trajectory.segments,
    nodes: p.nodes,
    approaches: p.approaches,
  };
}

/** The active ship's target, if it is a body. */
function targetBody(world: World, active: ShipId | null): BodyId | null {
  const t = active ? world.ships[active]?.target : null;
  return t?.kind === 'body' ? t.id : null;
}
