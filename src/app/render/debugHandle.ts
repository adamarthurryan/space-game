/**
 * The dev-only debug handle (decision S2-21 in planning/archive/sprint-2.md): `window.__spaceGame`
 * exposes read-only probes for the smoke test. In production builds `import.meta.env.DEV` is
 * false, `registerDebug` returns at once, and the probes are dropped as dead code.
 */

import { meanOrbitNormal } from '../../foundation/orbital/propagate';
import { bodyWorldState } from '../../model/system/body';
import { alarmSchedule } from '../../model/sim/alarms';
import { fleetShips, groupOrder } from '../../model/sim/fleet';
import { shipStatus } from '../../model/sim/shipStatus';
import { shipPointAt } from '../../model/sim/world';
import { burnSegment } from '../../model/sim/trajectory';
import { nearestOnPath } from './pathPicking';
import { pick, pickPath, pickShipsAt } from './picking';
import { projectPathScreen } from './pathScreen';
import { shownShips } from '../store/shown';
import { resolveActiveShip, useView } from '../store/useView';
import {
  drawnView,
  settingsOf,
  shownView,
  targetOf,
  useSensors,
  viewOf,
} from '../store/useSensors';
import { useToolDraft } from '../store/toolDraft';
import { targetRelative } from '../../model/sim/target';
import { previewTool } from '../../gameplay/game/actions';
import type { ToolParams } from '../../gameplay/planning/types';
import { useWorld } from '../store/useWorld';
import { usePorkchop } from '../store/porkchop';
import { runningJobs } from '../store/jobs';
import { peek } from '../../foundation/math/pqueue';
import { useSaves } from '../store/saves';
import { indexedDbBackend, type SaveMeta } from '../store/saveDb';
import type { SaveFile } from '../../gameplay/game/save';
import { cellTimes } from '../../gameplay/planning/porkchop';
import { generatedParams, STRESS_PARAMS } from '../../generation/scenarios/scenario';
import { mapPerf } from './perfStats';
import { lambert } from '../../foundation/orbital/lambert';
import type { Vec3 } from '../../foundation/math/vec3';
import { controllerPose, type CameraController } from './camera/controller';
import type { DraftLayer } from './layers/DraftLayer';
import type { BeltLayer } from './layers/BeltLayer';
import type { SoiLayer } from './layers/SoiLayer';
import type { TrajectoryLayer } from './layers/TrajectoryLayer';
import { resolveFrameBody, type MapFrame } from './mapFrame';
import { viewTime } from './previewTime';
import { projectScenePoint } from './screenDash';
import type { TrajectoryMarkerRegistry } from './overlays/trajectoryMarkerLayout';
import type { BodyLayer } from './layers/BodyLayer';
import type { BodyTextures } from './bodyTextures';
import type { SurfaceTextures } from './surfaceTextures';
import { surfaceFeatures } from '../../model/surface/features';
import { surfaceKey } from '../../model/surface/input';
import { surfaceCacheState } from '../store/surfaceCache';
import { holdFill, surfaceFill } from '../store/surfaceFill';
import { surfacesState } from '../store/surfaces';
import type { ApproachGhostLayer } from './layers/ApproachGhostLayer';

interface DebugSources {
  frame?: MapFrame;
  controller?: CameraController;
  trajectories?: TrajectoryLayer;
  markers?: TrajectoryMarkerRegistry;
  /** The node gizmo on screen (S4-20). */
  gizmo?: () => unknown;
  /** The SOI spheres layer (S6-27). */
  soi?: SoiLayer;
  /** The belts' bands (S16b-26). */
  belts?: BeltLayer;
  /** The draft path layer (S7-23). */
  draft?: DraftLayer;
  /** The body spheres and their textures (S8b-3 to S8b-5). */
  bodies?: BodyLayer;
  textures?: BodyTextures;
  /** Generated worlds' own maps (sprint 16d). */
  surfaces?: SurfaceTextures;
  /** The approach markers' layer: the rendezvous rings (S9-10, S9-23). */
  approachLayer?: ApproachGhostLayer;
  /** How many pictures the map has drawn. */
  mapDraws?: () => number;
  /** The sensors view's picture, while there is one (sprint 16e's step 11). */
  sensorPicture?: {
    state: () => object;
    pixel: (x: number, y: number) => object;
    sum: (x: number, y: number, half: number) => object;
    hold: (seed: number | null) => void;
    shadows: (on: boolean) => void;
  } | null;
  /** Draws the scene once more as it stands, and gives its canvas, to be read before the browser clears it. */
  redraw?: () => HTMLCanvasElement;
}

const sources: DebugSources = {};

/**
 * The debug handle's freeze of the clock stage (dev builds only, S10-1 in planning/archive/sprint-10.md):
 * off, on, or armed to come on at the next drop to ×1, so a smoke step reads the world at the
 * drop's time exactly while ×1 would otherwise move it on.
 */
let frozen: boolean | 'on-drop' = false;
/** The last drop to ×1 the clock stage saw (S10-2). */
let lastDrop: { t: number; reason: 'event' | 'alarm' | 'arrival' } | null = null;

/** Whether the clock stage is frozen by the debug handle's `freeze` (always false in production). */
export function clockFrozen(): boolean {
  return frozen === true;
}

/** Whether exposures end as they begin, whatever time they take (`sensorsAtOnce`; always false in production). */
let atOnce = false;
export const exposedAtOnce = (): boolean => atOnce;

/** Called by the clock stage when the warp dropped to ×1 this frame. */
export function noteDrop(t: number, reason: 'event' | 'alarm' | 'arrival'): void {
  if (!import.meta.env.DEV) return;
  lastDrop = { t, reason };
  if (frozen === 'on-drop') frozen = true;
}

function createProbes() {
  const frame = () => {
    if (!sources.frame) throw new Error('no map frame yet');
    return sources.frame;
  };
  return {
    /** A body's sphere: texture asked for and applied, and its quaternion (S8b-3, S8b-5). */
    bodySphere(id: string) {
      return sources.bodies?.debug(id) ?? null;
    },
    /** Each belt's band and name on screen: whether drawn, its opacity, its label (S16b-26). */
    belts() {
      return sources.belts?.debug(frame()) ?? [];
    },
    /** Every body texture URL and its state: pending, loaded or failed (S8b-3). */
    bodyTextures() {
      return sources.textures?.states() ?? {};
    },
    /**
     * A generated world's own surface (sprint 16d), or null for a body without one: its key and features,
     * the level it wears and the one asked for, and a hash of the pixels worn. On Low: no level.
     */
    surface(id: string) {
      const s = sources.bodies?.skin(id);
      if (!s) return null;
      const worn = s.skin?.worn ?? null;
      let hash = 0x811c9dc5;
      if (worn) {
        const { color } = worn.map;
        for (let i = 0; i < color.length; i++) hash = Math.imul(hash ^ color[i]!, 0x01000193);
      }
      return {
        key: surfaceKey(s.input),
        level: worn?.level ?? null,
        width: worn?.map.width ?? null,
        asked: s.skin?.asked?.level ?? null,
        /** Whether it wears its slopes (S16d-22). */
        lit: worn ? worn.textures.normalMap !== null : null,
        /** Whether it shines by its own heat. */
        glows: worn ? worn.textures.emissiveMap !== null : null,
        hash: worn ? (hash >>> 0).toString(16) : null,
        features: surfaceFeatures(s.input).features,
        /** Its sky by its facts, the clouds it wears, and whether they and its ground are drawn (step 9a). */
        sky: s.sky && { kind: s.sky.kind, closed: s.sky.closed, opaque: s.sky.opaque },
        clouds: s.clouds?.worn?.level ?? null,
        cloudsShown: s.cloudsShown,
        groundShown: s.groundShown,
      };
    },
    /** Every map kept, waiting and being made, how many were made and how many came from the disk (`cache`), how far the background fill is (`fill`), and the textures on the GPU by level (sprint 16d). */
    surfaces() {
      return {
        ...surfacesState(),
        cache: surfaceCacheState(),
        fill: surfaceFill(),
        textures: sources.surfaces?.count() ?? null,
        cloudTextures: sources.surfaces?.count(true) ?? null,
        bytes: sources.surfaces?.bytes() ?? null,
      };
    },
    /** Holds the background fill back (true), for a check that counts the maps the view asks for, or lets it go on. */
    holdFill,
    /** The camera controller's state, with its pose. */
    camera() {
      const c = sources.controller;
      if (!c) throw new Error('no camera yet');
      const pose = controllerPose(c);
      return {
        focusId: c.focus.id,
        focusKind: c.focus.kind,
        yaw: c.yaw,
        pitch: c.pitch,
        distance: 10 ** c.logDistance,
        targetDistance: 10 ** c.target.logDistance,
        pole: { ...c.pole },
        forward: pose.forward,
        up: pose.up,
        animating: c.refocus !== null || c.snap !== null,
      };
    },
    /** Jumps the camera to a pose about the focus: yaw and pitch, rad, and distance, km. */
    setCamera(pose: { yaw?: number; pitch?: number; distance?: number }) {
      const c = sources.controller;
      if (!c) throw new Error('no camera yet');
      c.refocus = null;
      c.snap = null;
      if (pose.yaw !== undefined) c.yaw = c.target.yaw = pose.yaw;
      if (pose.pitch !== undefined) c.pitch = c.target.pitch = pose.pitch;
      if (pose.distance !== undefined) {
        c.logDistance = c.target.logDistance = Math.log10(pose.distance);
      }
    },
    /**
     * The map's own pixels, and nothing of the page over it: a square `size` CSS px across round the
     * canvas's middle, RGBA (`shaders.mjs`, sprint 16e).
     */
    picture(size: number) {
      if (!sources.redraw) throw new Error('no map yet');
      const canvas = sources.redraw();
      const px = Math.round((size * canvas.width) / canvas.clientWidth);
      const copy = new OffscreenCanvas(px, px).getContext('2d')!;
      copy.drawImage(
        canvas,
        -Math.floor((canvas.width - px) / 2),
        -Math.floor((canvas.height - px) / 2),
      );
      return copy.getImageData(0, 0, px, px);
    },
    /** A body's projection: CSS px from the canvas's top left, disc radius px, depth km. */
    body(id: string) {
      const f = frame();
      const i = f.indexOf[id];
      if (i === undefined) throw new Error(`unknown body ${id}`);
      return {
        x: f.screenX[i]!,
        y: f.screenY[i]!,
        disc: f.discPx[i]!,
        depth: f.depth[i]!,
        marker: f.markerShown[i] === 1,
        sphere: f.sphereShown[i] === 1,
        merged: f.merged[i] === 1,
        /** World position, km. */
        world: [f.world[3 * i]!, f.world[3 * i + 1]!, f.world[3 * i + 2]!],
      };
    },
    /** The labels placed this frame. */
    labels() {
      return frame().labels.map((l) => ({
        id: l.ref.id,
        kind: l.ref.kind,
        ...l.rect,
        // The names of a merged label, on its first part (S5b-16).
        ...(l.parts ? { parts: l.parts.map((p) => p.id) } : {}),
        // A merged label's "+N": the ships of its chooser (S12-14).
        ...(l.ships ? { ships: [...l.ships] } : {}),
      }));
    },
    /** The reference frame and the body it resolves to at the view time (S5b-1). */
    frame() {
      const { world } = useWorld.getState();
      const v = useView.getState();
      return {
        ref: v.frame,
        bodyId: resolveFrameBody(world, v.frame, viewTime(world.clock.t, v.preview)),
      };
    },
    /** The bodies at their SOI entries drawn this frame, with their screen points (S5b-13). */
    encounterGhosts() {
      const f = frame();
      const sp = { x: 0, y: 0, depth: 0 };
      return f.encounters.map((g) => {
        projectScenePoint(
          f.camera,
          g.world.x - f.origin.x,
          g.world.y - f.origin.y,
          g.world.z - f.origin.z,
          sp,
        );
        const marker = sources.markers?.placed.find(
          (m) =>
            m.kind === 'encounter' &&
            m.shipId === g.shipId &&
            Math.hypot(m.x - sp.x, m.y - sp.y) < 1,
        );
        return { ...g, world: { ...g.world }, x: sp.x, y: sp.y, text: marker?.text ?? null };
      });
    },
    /** The Fly button's label and state: fly, active or idle (S5b-7). */
    fly() {
      const b = document.querySelector<HTMLButtonElement>('[data-fly]');
      return b
        ? {
            label: b.getAttribute('aria-label'),
            state: b.dataset['fly'],
            pressed: b.getAttribute('aria-pressed') === 'true',
            disabled: b.disabled,
          }
        : null;
    },
    /** The object flashing, and the wall ms left, or null (S5b-11). */
    flash() {
      const f = useView.getState().flash;
      const left = f ? f.until - performance.now() : 0;
      return f && left > 0 ? { ref: f.ref, left } : null;
    },
    /** A drawn ship's projection (S3-22); null if it isn't drawn (destroyed). */
    ship(id: string) {
      const fs = frame().ships;
      const k = fs.indexOf[id];
      if (k === undefined) return null;
      return {
        x: fs.screenX[k]!,
        y: fs.screenY[k]!,
        depth: fs.depth[k]!,
        marker: fs.markerShown[k] === 1,
        merged: fs.merged[k] === 1,
      };
    },
    /** A ship's trajectory segments and status (S3-22). */
    trajectory(id: string) {
      const world = useWorld.getState().world;
      const ship = world.ships[id];
      if (!ship) throw new Error(`unknown ship ${id}`);
      const traj = world.derived.trajectories[id];
      return {
        status: ship.status,
        segments: (traj?.segments ?? []).map((s) => ({
          parentId: s.parentId,
          tStart: s.tStart,
          tEnd: s.tEnd,
          endEvent: s.endEvent,
          endTargetId: s.endTargetId ?? null,
          endNodeId: (s.kind === 'conic' ? s.endNodeId : s.nodeId) ?? null,
          dvApplied: s.kind === 'thrust' ? s.dvApplied : null,
        })),
      };
    },
    /** A ship's plan (S4-20): each node, whether it is reached, and the Δv applied there. */
    plan(id: string) {
      const world = useWorld.getState().world;
      const ship = world.ships[id];
      if (!ship) throw new Error(`unknown ship ${id}`);
      const segs = world.derived.trajectories[id]?.segments ?? [];
      return ship.plan.map((n) => {
        const seg = burnSegment(segs, n.id);
        return { ...n, dv: { ...n.dv }, reached: !!seg, dvApplied: seg?.dvApplied ?? 0 };
      });
    },
    /** A node glyph's screen position this frame, or null (S4-20). */
    nodeScreen(nodeId: string) {
      const n = frame().nodes.find((x) => x.nodeId === nodeId);
      return n ? { x: n.x, y: n.y } : null;
    },
    /** A ship's drawn paths on screen this frame (S12-15), NaN points between pieces dropped. */
    pathScreen(id: string) {
      const ps = frame().pathScreen;
      projectPathScreen(ps, frame().camera);
      const out: { x: number; y: number }[] = [];
      for (let s = 0; s < ps.ships; s++) {
        if (ps.shipIds[s] !== id) continue;
        for (let k = ps.start[s]!; k < ps.start[s]! + ps.count[s]!; k++) {
          const x = ps.xy[2 * k]!;
          const y = ps.xy[2 * k + 1]!;
          if (Number.isFinite(x + y)) out.push({ x, y });
        }
      }
      return out;
    },
    /** What a click at (x, y) would find (S12-14, S12-15): the object, ships, and path. */
    pickAt(x: number, y: number) {
      const f = frame();
      return { hit: pick(f, x, y), ships: pickShipsAt(f, x, y), path: pickPath(f, x, y) };
    },
    /** The ghost node under the pointer, or null (S4-20). */
    ghost() {
      const g = frame().ghost;
      return g ? { ...g } : null;
    },
    /** The active ship's drawn, projected path pieces: screen points and times (S4-20). */
    activePath() {
      return frame().paths.map((p) => ({
        shipId: p.shipId,
        segmentIndex: p.segmentIndex,
        points: Array.from({ length: p.count }, (_, k) => ({
          x: p.screen[2 * k]!,
          y: p.screen[2 * k + 1]!,
          t: p.times[k]!,
        })),
      }));
    },
    /**
     * A node's burn on the map (S11-23): its window, its thrust segments with their drawn
     * ribbons, its ticks on screen, its glyph, and how far the glyph is from the drawn burn
     * (px; the active ship's only). Null if the node's burn isn't on its ship's trajectory.
     */
    burn(nodeId: string) {
      const world = useWorld.getState().world;
      const ship = Object.values(world.ships).find(
        (s) => s.plan.some((n) => n.id === nodeId) || s.burn?.nodeId === nodeId,
      );
      if (!ship) return null;
      const segs = world.derived.trajectories[ship.id]?.segments ?? [];
      const first = burnSegment(segs, nodeId);
      if (!first) return null;
      const ribbons = sources.trajectories?.burnPieces(ship.id) ?? [];
      const indices = segs.flatMap((s, i) =>
        s.kind === 'thrust' && s.nodeId === nodeId ? [i] : [],
      );
      const node = ship.plan.find((n) => n.id === nodeId);
      const glyph = frame().nodes.find((n) => n.nodeId === nodeId) ?? null;
      const pieces = frame().paths.filter(
        (p) => indices.includes(p.segmentIndex) && p.shipId === ship.id,
      );
      const near =
        glyph && pieces.length ? nearestOnPath(pieces, glyph.x, glyph.y, Infinity) : null;
      return {
        shipId: ship.id,
        nodeT: node?.t ?? null,
        burnStart: first.burnStart,
        burnEnd: first.burnEnd,
        late: first.late ?? false,
        segments: indices.map((i) => {
          const s = segs[i]!;
          const r = ribbons.find((x) => x.segmentIndex === i);
          return {
            index: i,
            parentId: s.parentId,
            tStart: s.tStart,
            tEnd: s.tEnd,
            endEvent: s.endEvent,
            ribbon: r ? { visible: r.visible, dashed: r.dashed } : null,
          };
        }),
        ticks: (sources.trajectories?.ticksPlaced ?? [])
          .filter((k) => k.nodeId === nodeId)
          .map((k) => ({ at: k.at, t: k.t, x: k.x, y: k.y })),
        glyph: glyph ? { x: glyph.x, y: glyph.y } : null,
        glyphToBurnPx: near ? near.distancePx : null,
      };
    },
    /** The gizmo: its node and each handle's screen position and axis, or null (S4-20). */
    gizmo() {
      return sources.gizmo?.() ?? null;
    },
    /** The active ship's ID, as the view has it (S4-20). */
    activeShip() {
      return useView.getState().activeShipId;
    },
    /** A ship's trajectory key and version, and the cache counters (S4-20). */
    trajectoryKey(id: string) {
      const d = useWorld.getState().world.derived;
      const t = d.trajectories[id];
      return { key: t?.key ?? null, version: t?.version ?? 0, cache: { ...d.cacheStats } };
    },
    /** The vertices drawn per segment of a ship's trajectory this frame. */
    trajectoryVertices(id: string) {
      return sources.trajectories?.vertexCounts.get(id) ?? [];
    },
    /** The vertices drawn per segment of a ship's elapsed route in a preview (S5-16). */
    elapsedVertices(id: string) {
      return sources.trajectories?.elapsedCounts.get(id) ?? [];
    },
    /**
     * The timeline strip: its span and box, each glyph's event and centre (S5-15), a burn's bar
     * (S11-24), the ticks.
     */
    timeline() {
      const strip = document.querySelector<HTMLElement>('[aria-label="Timeline strip"]');
      if (!strip) return null;
      const box = strip.getBoundingClientRect();
      const glyphs = Array.from(strip.querySelectorAll<HTMLElement>('[data-strip-glyph]')).map(
        (el) => {
          const r = el.getBoundingClientRect();
          const centre = (e: Element | null) => {
            if (!e) return null;
            const b = e.getBoundingClientRect();
            return b.left + b.width / 2;
          };
          // A burn drawn to scale (S11-24): its bar's edges, bookends and the node's ◆.
          const bar =
            el.dataset['burnBar'] === undefined
              ? null
              : {
                  x0: r.left,
                  x1: r.right,
                  start: centre(el.querySelector('[data-bookend="start"]')),
                  end: centre(el.querySelector('[data-bookend="end"]')),
                  node: centre(el.querySelector('[data-node-glyph]')),
                };
          return {
            kind: el.dataset['stripGlyph'],
            t: Number(el.dataset['t']),
            shipId: el.dataset['ship'],
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            bar,
          };
        },
      );
      const ticks = Array.from(strip.querySelectorAll<HTMLElement>('[data-tick]')).map((el) => ({
        label: el.dataset['tick'],
        x: el.getBoundingClientRect().left,
      }));
      const beyond = strip.querySelector<HTMLElement>('[data-testid="beyond-prediction"]');
      return {
        span: Number(strip.dataset['span']),
        box: { left: box.left, top: box.top, width: box.width, height: box.height },
        glyphs,
        // The fixed ticks (S5b-23), and where the shading past the prediction starts (S5b-24).
        ticks,
        beyondX: beyond ? beyond.getBoundingClientRect().left : null,
      };
    },
    /** The preview and the time the map is drawn at, or null (S5-15). */
    preview() {
      const p = useView.getState().preview;
      return p ? { viewTime: p.t, sticky: p.sticky, frameT: frame().t } : null;
    },
    /** The clock, with any warp-to (S5-15). */
    clock() {
      const c = useWorld.getState().world.clock;
      return {
        t: c.t,
        warpIndex: c.warpIndex,
        resumeWarpIndex: c.resumeWarpIndex,
        warpTo: c.warpTo,
      };
    },
    /**
     * Stops (true) or restarts (false) the clock stage without the game menu's overlay, so a
     * smoke step can read a still world (S10-1); 'on-drop' freezes it at the next drop to ×1,
     * with t at the drop's time. The map keeps drawing; actions still change the world.
     */
    freeze(on: boolean | 'on-drop') {
      frozen = on;
      if (on === 'on-drop') lastDrop = null;
      return frozen;
    },
    /** Whether the clock stage is frozen (true), armed ('on-drop') or running (false). */
    frozen() {
      return frozen;
    },
    /** The last drop to ×1: its time and why (S10-2), or null. */
    lastDrop() {
      return lastDrop;
    },
    /** A ship's world position as drawn this frame, or null if it isn't drawn (S5-15). */
    shipWorld(id: string) {
      const f = frame();
      const k = f.ships.indexOf[id];
      if (k === undefined) return null;
      const w = f.ships.world;
      return { x: w[3 * k]!, y: w[3 * k + 1]!, z: w[3 * k + 2]!, t: f.t };
    },
    /** A ship's world position at t predicted by its trajectory, or null (S5-15). */
    shipPredicted(id: string, t: number) {
      const w = useWorld.getState().world;
      const p = shipPointAt(w, id, t);
      if (!p) return null;
      const b = bodyWorldState(w.system, p.parentId, t).r;
      return {
        x: b.x + p.state.r.x,
        y: b.y + p.state.r.y,
        z: b.z + p.state.r.z,
        parentId: p.parentId,
      };
    },
    /** A body's world position as drawn this frame (S5-15). */
    bodyWorld(id: string) {
      const f = frame();
      const i = f.indexOf[id];
      if (i === undefined) return null;
      return { x: f.world[3 * i]!, y: f.world[3 * i + 1]!, z: f.world[3 * i + 2]!, t: f.t };
    },
    /**
     * The closest-approach markers this frame (S9-10): each with its screen point, whether the
     * target's ghost is there and the ghost's screen point; and the ships ringed as in
     * rendezvous with the active ship (S9-23).
     */
    approaches() {
      const f = frame();
      const sp = { x: 0, y: 0, depth: 0 };
      const screen = (p: Vec3) => {
        projectScenePoint(f.camera, p.x - f.origin.x, p.y - f.origin.y, p.z - f.origin.z, sp);
        return { x: sp.x, y: sp.y };
      };
      return {
        markers: f.approaches.map((a) => ({
          key: a.key,
          label: a.label,
          shipId: a.shipId,
          draft: a.draft,
          ghost: a.ghost,
          t: a.approach.t,
          distance: a.approach.distance,
          speed: a.approach.speed,
          rendezvous: a.approach.rendezvous,
          ship: screen(a.ship),
          target: screen(a.targetPos),
          text:
            sources.markers?.placed.find(
              (m) => m.kind === 'approach' && m.approachKey === a.key && !!m.draft === a.draft,
            )?.text ?? null,
        })),
        rings: sources.approachLayer?.ringed ?? [],
      };
    },
    /** The trajectory markers placed this frame. */
    trajectoryMarkers() {
      return sources.markers?.placed ?? [];
    },
    /** Every ship's ID, name and status. */
    ships() {
      return Object.values(useWorld.getState().world.ships).map((s) => ({
        id: s.id,
        name: s.name,
        status: s.status,
      }));
    },
    /** A body's orbit normal at the time the map is drawn at. */
    orbitNormal(id: string) {
      const { system, clock } = useWorld.getState().world;
      const orbit = system.bodies[id]?.orbit;
      return orbit ? meanOrbitNormal(orbit, viewTime(clock.t, useView.getState().preview)) : null;
    },
    /** Sim time, s. */
    simTime() {
      return useWorld.getState().world.clock.t;
    },
    /** Each fleet, then Unassigned, with its ship IDs (S6-29). */
    fleets() {
      const w = useWorld.getState().world;
      return groupOrder(w).map((id) => ({
        id,
        name: id === null ? 'Unassigned' : (w.fleets[id]?.name ?? id),
        ships: fleetShips(w, id),
      }));
    },
    /** A ship's status flags (S6-3). */
    shipStatus(id: string) {
      const s = shipStatus(useWorld.getState().world, id);
      return { ...s, next: s.next ? { kind: s.next.kind, t: s.next.t } : null };
    },
    /** Every alarm (S6-12). */
    alarms() {
      return Object.values(useWorld.getState().world.alarms).sort((a, b) => a.seq - b.seq);
    },
    /** The queued alarm events: alarm, ship, fire time, occurrence (S6-14). */
    alarmSchedule() {
      return alarmSchedule(useWorld.getState().world);
    },
    /** Fired alarms, newest last (S6-17). */
    notifications() {
      return useWorld.getState().world.notifications;
    },
    /** The ships Show ▾ resolves to (S6-25). */
    show() {
      const v = useView.getState();
      return shownShips(useWorld.getState().world, v.show, v.selected, v.activeShipId);
    },
    /** The Filters panel's state (S6-26, S6-28). */
    filters() {
      return useView.getState().filters;
    },
    /** The bodies and ships drawn this frame, after the Filters panel (S6-28). */
    visible() {
      const f = frame();
      return {
        bodies: f.order.filter((_, i) => !f.bodyHidden[i]),
        ships: [...f.ships.ids],
      };
    },
    /** The bodies with an SOI ring this frame (S6-27). */
    soiRings() {
      return sources.soi?.drawn ?? [];
    },
    /** The open context menu: its target and item labels, or null (S6-19). */
    contextMenu() {
      const el = document.querySelector('[role="menu"][aria-label="Context menu"]');
      const menu = useView.getState().contextMenu;
      if (!el || !menu) return null;
      return {
        target: menu.target,
        items: Array.from(el.querySelectorAll(':scope > li > [role="menuitem"]')).map(
          (b) => b.textContent,
        ),
      };
    },
    /** A ship's target (the active ship's by default), or null (S7-24). */
    target(shipId?: string) {
      const w = useWorld.getState().world;
      const id = shipId ?? resolveActiveShip(w, useView.getState().activeShipId);
      return id ? (w.ships[id]?.target ?? null) : null;
    },
    /** The target relative to the ship at t (now by default), or null (S7-5, S7-24). */
    targetRelative(shipId?: string, t?: number) {
      const w = useWorld.getState().world;
      const id = shipId ?? resolveActiveShip(w, useView.getState().activeShipId);
      return id ? targetRelative(w, id, t ?? w.clock.t) : null;
    },
    /** The open tool's draft: params, result, node times and Δv, or null (S7-19, S7-24). */
    toolDraft() {
      const p = useToolDraft.getState().preview;
      if (!p) return null;
      return {
        shipId: p.shipId,
        params: p.params,
        ok: p.result.ok,
        error: p.result.ok ? null : p.result.error,
        nodes: p.result.ok
          ? p.result.nodes.map((n) => ({
              t: n.t,
              label: n.label,
              dv: Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial),
            }))
          : [],
        segments: (p.trajectory?.segments ?? []).map((x) => ({
          parentId: x.parentId,
          endEvent: x.endEvent,
          endTargetId: x.endTargetId ?? null,
          tEnd: x.tEnd,
        })),
        // Each node's finite burn as the panel shows it (S11-22).
        burns: p.result.ok ? p.result.burns.map((b) => ({ ...b })) : [],
        readouts: p.result.ok ? p.result.info.readouts : [],
        warnings: p.result.ok ? p.result.info.warnings : [],
        drawnVertices: sources.draft?.vertices ?? 0,
      };
    },
    /** Runs a tool on the active ship without applying it (S7-24). */
    runTool(params: ToolParams) {
      const w = useWorld.getState().world;
      const id = resolveActiveShip(w, useView.getState().activeShipId);
      return id ? previewTool(w, id, params) : null;
    },
    /** The time the inspector shows: the preview time while previewing, else now (S7-9). */
    inspectorTime() {
      const p = useView.getState().preview;
      return p?.t ?? useWorld.getState().world.clock.t;
    },
    /** Every Lambert solution, for the smoke test (S8-24). */
    lambert(r1: Vec3, r2: Vec3, tof: number, mu: number, revs = 0) {
      return lambert(mu, r1, r2, tof, { maxRevs: revs });
    },
    /** The porkchop job: progress, axes, the minimum cell, or null (S8-24). */
    porkchop() {
      const s = usePorkchop.getState().state;
      if (!s) return null;
      return {
        progress: s.progress,
        error: s.error ?? null,
        case: s.spec?.case ?? null,
        dep: s.spec?.dep ?? null,
        tof: s.spec?.tof ?? null,
        min: s.grid?.min ?? null,
        minTimes: s.spec && s.grid?.min ? cellTimes(s.spec, s.grid.min.i, s.grid.min.j) : null,
      };
    },
    /** Picks a porkchop cell, as a click on it does (S8-24). */
    pickCell(i: number, j: number) {
      const s = usePorkchop.getState().state;
      const d = useView.getState().toolDraft;
      if (!s?.spec || d?.params.tool !== 'porkchop') return false;
      useView.getState().setToolParams({ ...d.params, pick: cellTimes(s.spec, i, j) });
      return true;
    },
    /** The running and queued jobs (S8-24). */
    jobs() {
      return runningJobs();
    },
    /** The asteroids in the system: ID, name, major or minor (S8-24). */
    asteroids() {
      const sys = useWorld.getState().world.system;
      return Object.values(sys.bodies)
        .filter((b) => b.class === 'asteroid' || b.id === 'ceres')
        .map((b) => ({ id: b.id, name: b.name, major: b.major }));
    },
    /** The next queued sim event: its time, rank and type, or null (S10-10). */
    nextEvent() {
      const e = peek(useWorld.getState().world.derived.events);
      return e ? { t: e.key, rank: e.rank, type: e.value.type } : null;
    },
    /** The save list as stored (S10-15). */
    saveList() {
      return useSaves.getState().list;
    },
    /**
     * Writes a save straight to IndexedDB, bypassing the store's checks: a copy of save `id`
     * under `newId` with `patch` merged into its meta and file (a patched version, test 11).
     */
    async patchSave(id: string, newId: string, patch: { version?: number; name?: string }) {
      const db = indexedDbBackend();
      const file = await db.get(id);
      const meta = (await db.list()).find((m) => m.id === id);
      if (!file || !meta) return false;
      const m: SaveMeta = { ...meta, ...patch, id: newId };
      const f: SaveFile = {
        ...file,
        ...(patch.version === undefined ? {} : { version: patch.version }),
      };
      await db.put(m, f);
      await useSaves.getState().refresh();
      return true;
    },
    /**
     * The frame statistics (S10-18): median, p95 and max of each stage (ms) and counter over the
     * last 600 frames, and the frames kept. `reset` forgets them first.
     */
    perf(reset = false) {
      if (reset) mapPerf.reset();
      return { frames: mapPerf.frames(), stats: mapPerf.summary() };
    },
    /** Starts the stress scene (S10-17), as New game ▾ → Stress test does, without asking. */
    stress() {
      return useSaves.getState().newGame(STRESS_PARAMS);
    },
    /** Starts a generated system from `seed`, with today's generator (S15-5), without asking. */
    generated(seed: string) {
      return useSaves.getState().newGame(generatedParams(seed));
    },
    /** How many pictures the map has drawn: it draws none while the sensors view has the screen (S16e-9). */
    mapDraws() {
      return sources.mapDraws?.() ?? 0;
    },
    /**
     * The sensors view (sprint 16e): its state, the chosen sensor's settings, its target, and the view as drawn. `picture` is what was last drawn
     * (`SensorRenderer`): where each body is in it, and as what. `pixels`, from its left and bottom edges, are asked for at each step of it.
     */
    sensors(pixels: readonly (readonly [number, number])[] = []) {
      const s = useSensors.getState();
      const { ship, telescope, sensor, targets, reading } = s;
      return {
        ship,
        telescope,
        sensor,
        targets,
        reading,
        target: targetOf(s),
        settings: settingsOf(s),
        view: shownView(s),
        framed: viewOf(s).framed,
        region: viewOf(s).region,
        drawn: drawnView(s),
        picture: sources.sensorPicture?.state() ?? null,
        pixels: pixels.map(([x, y]) => sources.sensorPicture?.pixel(x, y) ?? null),
      };
    },
    /** The light of a square of the sensors view's picture about a place in it, `half` pixels to each side, as the optics leave it: W/m²/sr by channel, added up. */
    sensorLight(x: number, y: number, half: number) {
      return sources.sensorPicture?.sum(x, y, half) ?? null;
    },
    /** Holds the grain of the sensors view's pictures still, by a whole number, or with null lets it go. */
    holdGrain(seed: number | null) {
      sources.sensorPicture?.hold(seed);
    },
    /**
     * Has every exposure of the sensors view done as it begins, for the time that ends then, as it was before exposures took game time (sprint 16e's step 14d): for
     * checks of what a picture holds, with the clock stopped.
     */
    sensorsAtOnce(on: boolean) {
      atOnce = on;
      sources.sensorPicture?.hold(null);
    },
    /** Draws the sensors view without the shadows of bodies on each other, and what points hide, or with them again (step 14e): for before and after. */
    sensorShadows(on: boolean) {
      sources.sensorPicture?.shadows(on);
    },
    sensorsStore: useSensors,
    saves: useSaves,
    view: useView,
    world: useWorld,
  };
}

declare global {
  interface Window {
    __spaceGame?: ReturnType<typeof createProbes>;
  }
}

/** Registers a source for the probes, and installs the handle (dev builds only). */
export function registerDebug<K extends keyof DebugSources>(key: K, value: DebugSources[K]): void {
  if (!import.meta.env.DEV) return;
  sources[key] = value;
  if (typeof window !== 'undefined' && !window.__spaceGame) window.__spaceGame = createProbes();
}
