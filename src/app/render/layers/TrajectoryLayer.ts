import { BufferAttribute, BufferGeometry, Line, type Scene } from 'three';
import { burnTicks, tickEndsInto, TICK_PX, type BurnTick } from '../burnTicks';
import {
  createRibbon,
  createRibbonMaterial,
  decimateOnScreen,
  disposeRibbon,
  RIBBON_MIN_STEP_PX,
  TICK_CORE_PX,
  TICK_WIDTH_PX,
  updateRibbon,
  type Ribbon,
} from '../thrustRibbon';
import { projectScenePoint, type ScreenPoint } from '../screenDash';
import { vec3, type Vec3 } from '../../../foundation/math/vec3';
import type { ShipId } from '../../../model/sim/ship';
import type { Segment, Trajectory } from '../../../model/sim/trajectory';
import type { World } from '../../../model/sim/world';
import { sameRef, type MapObjectRef } from '../../store/useView';
import { frameWorldInto, type MapFrame } from '../mapFrame';
import type { ProjectedPolyline } from '../pathPicking';
import { recordPathPiece, resetPathScreen } from '../pathScreen';
import {
  dashLevel,
  dashScaleLog2,
  projectVerticesInto,
  steadyDashDistancesInto,
} from '../screenDash';
import { hexToRgb, highlightRgb, shipColor } from '../shipStyle';
import type { MapLayer, ViewSnapshot } from '../stages';
import { trajectoryDrawn } from '../viewFilters';
import {
  conicGeometry,
  createPolyline,
  currentOrbitRestWindow,
  elapsedWindow,
  firstNodeSegment,
  lastRevolutionWindow,
  MAX_VERTICES,
  samplePieceInto,
  sampleSegmentInto,
  segmentIndexAt,
  writeTrajectoryVertices,
  type ConicGeometry,
  type SegmentPolyline,
} from '../trajectoryGeometry';
import { createTrajectoryMaterial, type TrajectoryMaterial } from '../trajectoryMaterial';
import { isFlying } from '../../../model/sim/stack';

/** Alpha of a highlighted ship's trajectory, and of the others (S3-18). */
export const TRAJECTORY_ALPHA = { highlighted: 1, normal: 0.45 } as const;
/** Future revolutions are drawn at this fraction of the ship's alpha, not brightened. */
export const FUTURE_REVOLUTION_FADE = 0.35;
/** The route flown during a preview is drawn at this fraction of the ship's alpha (S5-16). */
export const ELAPSED_FADE = 0.35;

/**
 * One drawable piece: a THREE.Line for a conic's piece, or a ribbon for a burn's (S11-23), its
 * vertex buffers, and the float64 polyline behind it.
 */
interface Piece {
  line: Line<BufferGeometry, TrajectoryMaterial> | null;
  ribbon: Ribbon | null;
  positions: Float32Array;
  /** Per-vertex dash distance, px (S4-11), from the arc length at the dash level (S12-37). */
  distances: Float32Array;
  /** Per-vertex arc length, km, from the polyline's first point (S12-37). */
  arc: Float64Array;
  /** The dash scale's level, kept between frames (S12-37); NaN until dashed. */
  dashLevel: number;
  /** Projected vertices (2 per vertex) and their times, for dashes and path picking. */
  screen: Float32Array;
  times: Float64Array;
  poly: SegmentPolyline;
  /** The frame body the polyline was sampled in. */
  frameBodyId: string;
}

interface SegmentLines {
  geometry: ConicGeometry;
  main: Piece;
  /** The faded last revolution before the event, if the segment has one (conics only). */
  last: Piece;
  /** The rest of the current orbit after a node on it (segment 0 of the active ship, S4-11). */
  rest: Piece;
  /** In a preview, the part flown between now and the preview time, faded (S5-16). */
  elapsed: Piece;
}

interface ShipLines {
  version: number;
  /** The colour the lines were built in: a fleet change rebuilds them (S8b-13). */
  color: string;
  segments: SegmentLines[];
  rgb: [number, number, number];
  highlight: [number, number, number];
  /** The burns' start and end ticks (S11-23), in the frame body `ticksFrame`. */
  ticks: BurnTick[];
  ticksFrame: string;
}

/** A placed burn tick, for the debug handle. */
export interface PlacedTick {
  shipId: ShipId;
  nodeId: string;
  at: 'start' | 'end';
  t: number;
  x: number;
  y: number;
}

function createPiece(scene: Scene, name: string, thrust = false): Piece {
  const positions = new Float32Array(3 * MAX_VERTICES);
  const distances = new Float32Array(MAX_VERTICES);
  let line: Piece['line'] = null;
  let ribbon: Ribbon | null = null;
  if (thrust) {
    ribbon = createRibbon(MAX_VERTICES);
    ribbon.mesh.name = name;
    scene.add(ribbon.mesh);
  } else {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('lineDistance', new BufferAttribute(distances, 1));
    geometry.setDrawRange(0, 0);
    line = new Line(geometry, createTrajectoryMaterial());
    // Vertices are rewritten every frame relative to the origin, so the bounds are never valid.
    line.frustumCulled = false;
    line.name = name;
    line.visible = false;
    scene.add(line);
  }
  return {
    line,
    ribbon,
    positions,
    distances,
    arc: new Float64Array(MAX_VERTICES),
    dashLevel: NaN,
    screen: new Float32Array(2 * MAX_VERTICES),
    times: new Float64Array(MAX_VERTICES),
    poly: createPolyline(),
    frameBodyId: '',
  };
}

function hide(p: Piece): void {
  if (p.line) p.line.visible = false;
  if (p.ribbon) p.ribbon.mesh.visible = false;
}

function disposePiece(scene: Scene, p: Piece): void {
  if (p.line) {
    scene.remove(p.line);
    p.line.geometry.dispose();
    p.line.material.dispose();
  }
  if (p.ribbon) disposeRibbon(p.ribbon);
}

const frameBodyWorld = vec3(0, 0, 0);
const shipRel = vec3(0, 0, 0);
const tickScene = vec3(0, 0, 0);
const tickEnds = new Float32Array(6);
const tickScreen: ScreenPoint = { x: 0, y: 0, depth: 0 };

/**
 * Trajectory lines (S3-16 to S3-18, S4-11): one THREE.Line per drawn piece of each segment, in
 * the ship's colour, relative to the frame body; the planned path after the first node dashed,
 * the dashes fixed to the path at a scale of about DASH_PX on screen (S12-37 in
 * planning/archive/sprint-12.md). A burn's piece is a ribbon at full brightness, from points merged to a
 * few px apart on screen, with ticks across the path at the burn's start and end (S11-23 in
 * planning/archive/sprint-11.md). Objects are rebuilt only when a ship's trajectory changes (its version), or the
 * set of ships does. The active ship's main pieces are kept projected in `frame.paths`, for the
 * ghost node (S4-12), and every drawn piece is recorded in `frame.pathScreen`, for path picking
 * (S12-15). Paths are drawn from the frame's time, which is the preview time in a preview
 * (S5-10); the route flown between now and then is drawn faded (S5-16).
 */
export class TrajectoryLayer implements MapLayer {
  private readonly scene: Scene;
  private world: World | null = null;
  private readonly ships = new Map<ShipId, ShipLines>();
  /** Drawn vertices per segment of each ship, this frame (main pieces), for the debug handle. */
  readonly vertexCounts = new Map<ShipId, number[]>();
  /** Drawn vertices per segment of each ship's elapsed pieces this frame (S5-16), for debug. */
  readonly elapsedCounts = new Map<ShipId, number[]>();
  /** The burn ticks drawn this frame, for the debug handle (S11-23). */
  ticksPlaced: PlacedTick[] = [];
  /** Pooled tick ribbons, two points each. */
  private readonly tickPool: Ribbon[] = [];
  private ticksUsed = 0;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  sync(world: World): void {
    this.world = world;
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const world = this.world;
    frame.paths = [];
    resetPathScreen(frame.pathScreen);
    this.ticksPlaced = [];
    this.ticksUsed = 0;
    if (!world) {
      this.hideTicks();
      return;
    }
    const fs = frame.ships;
    const seen = new Set<ShipId>();
    const fb = frame.indexOf[view.frameBodyId];
    if (fb === undefined) {
      this.hideTicks();
      return;
    }
    frameWorldInto(frame, fb, frameBodyWorld);
    const t = frame.t;

    const now = frame.now;
    // Every flying ship (docked members and anchored roots have no trajectory): one not drawn at a previewed time (past its impact) still has its
    // elapsed route (S5-16).
    for (const ship of Object.values(world.ships)) {
      const id = ship.id;
      const traj = world.derived.trajectories[id];
      if (!isFlying(ship) || !traj) continue;
      // The Filters panel: hidden ships, and the Trajectories filter (S6-26, S6-28).
      if (frame.shipHidden.has(id) || !trajectoryDrawn(view, id)) continue;
      const k = fs.indexOf[id];
      seen.add(id);
      const lines = this.linesFor(id, shipColor(world, ship), traj);
      const ref: MapObjectRef = { kind: 'ship', id };
      const active = view.activeShipId === id;
      const highlighted =
        active ||
        sameRef(view.focus, ref) ||
        sameRef(view.selected, ref) ||
        sameRef(view.hovered, ref);
      const alpha = highlighted ? TRAJECTORY_ALPHA.highlighted : TRAJECTORY_ALPHA.normal;
      const rgb = highlighted ? lines.highlight : lines.rgb;
      if (k !== undefined) {
        shipRel.x = fs.world[3 * k]! - frameBodyWorld.x;
        shipRel.y = fs.world[3 * k + 1]! - frameBodyWorld.y;
        shipRel.z = fs.world[3 * k + 2]! - frameBodyWorld.z;
      }
      const planned = firstNodeSegment(traj.segments, t);
      // The segment the ship is on at t: its path starts at the ship (S5-10).
      const cur = k === undefined ? -1 : segmentIndexAt(traj.segments, t);

      const counts: number[] = [];
      const elapsedCounts: number[] = [];
      traj.segments.forEach((seg, i) => {
        const sl = lines.segments[i]!;
        const g = sl.geometry;
        elapsedCounts.push(
          this.showElapsed(
            id,
            sl,
            seg,
            g,
            now,
            t,
            view.frameBodyId,
            frameBodyWorld,
            frame,
            lines.rgb,
            alpha,
          ),
        );
        if (seg.tEnd <= t) {
          hide(sl.main);
          hide(sl.last);
          hide(sl.rest);
          counts.push(0);
          return;
        }
        const dashed = i > planned;
        const tFrom = Math.max(t, seg.tStart);
        // A burn's piece is sampled once from its samples (S11-23): never live.
        const conic = seg.kind === 'conic';
        const live = conic && g.kind === 'elliptic' && seg.parentId === view.frameBodyId;

        // The first piece: live from the ship's anomaly in its parent's frame; otherwise
        // cached, and rebuilt after a quarter period for an ellipse.
        const main = sl.main;
        const stale =
          main.frameBodyId !== view.frameBodyId ||
          Number.isNaN(main.poly.builtAt) ||
          // A preview moved back before the sampling (S5-10).
          tFrom < main.poly.builtAt ||
          (conic && g.kind === 'elliptic' && t - main.poly.builtAt > g.period / 4);
        if (live || stale) {
          sampleSegmentInto(world.system, seg, view.frameBodyId, tFrom, main.poly, g);
          main.frameBodyId = view.frameBodyId;
        }
        const written = writeTrajectoryVertices(
          main.positions,
          main.poly,
          t,
          i === cur ? shipRel : null,
          frameBodyWorld,
          frame.origin,
          main.times,
          main.arc,
        );
        // A burn at full brightness (S11-23).
        const n = this.show(main, written, rgb, conic ? alpha : 1, dashed, frame, id, active);
        counts.push(n);
        if (active && n >= 2) {
          frame.paths.push({
            shipId: id,
            segmentIndex: i,
            screen: main.screen,
            times: main.times,
            count: n,
            ...(conic ? {} : { thrust: true }),
          } satisfies ProjectedPolyline);
        }

        // The last revolution before the event, faded.
        const last = sl.last;
        const win = lastRevolutionWindow(seg, g, view.frameBodyId, tFrom);
        if (!win) {
          hide(last);
        } else {
          if (
            live ||
            last.frameBodyId !== view.frameBodyId ||
            Number.isNaN(last.poly.builtAt) ||
            t < last.poly.builtAt
          ) {
            samplePieceInto(world.system, seg, g, view.frameBodyId, win[0], win[1], last.poly);
            last.poly.builtAt = t;
            last.frameBodyId = view.frameBodyId;
          }
          const m = writeTrajectoryVertices(
            last.positions,
            last.poly,
            t,
            null,
            frameBodyWorld,
            frame.origin,
            last.times,
            last.arc,
          );
          this.show(last, m, lines.rgb, alpha * FUTURE_REVOLUTION_FADE, dashed, frame, id);
        }

        // The rest of the current orbit after a node on it, for the active ship (S4-11).
        const rest = sl.rest;
        const restWin = i === cur && active ? currentOrbitRestWindow(seg, g, tFrom) : null;
        if (!restWin) {
          hide(rest);
        } else {
          samplePieceInto(
            world.system,
            seg,
            g,
            view.frameBodyId,
            restWin[0],
            restWin[1],
            rest.poly,
          );
          const m = writeTrajectoryVertices(
            rest.positions,
            rest.poly,
            t,
            null,
            frameBodyWorld,
            frame.origin,
            rest.times,
            rest.arc,
          );
          this.show(rest, m, lines.rgb, alpha * FUTURE_REVOLUTION_FADE, false, frame, id);
        }
      });
      this.vertexCounts.set(id, counts);
      this.elapsedCounts.set(id, elapsedCounts);
      this.showTicks(id, lines, traj, view.frameBodyId, frame, rgb);
    }
    this.hideTicks();

    for (const id of [...this.ships.keys()]) {
      if (!seen.has(id)) this.drop(id);
    }
  }

  /** A ship's burn ribbons this frame, by segment index, for the debug handle (S11-23). */
  burnPieces(id: ShipId): { segmentIndex: number; visible: boolean; dashed: boolean }[] {
    const lines = this.ships.get(id);
    if (!lines) return [];
    const out: { segmentIndex: number; visible: boolean; dashed: boolean }[] = [];
    lines.segments.forEach((sl, i) => {
      const r = sl.main.ribbon;
      if (!r) return;
      out.push({
        segmentIndex: i,
        visible: r.mesh.visible,
        dashed: r.mesh.material.uniforms.dashed.value === 1,
      });
    });
    return out;
  }

  /** The ship's burn ticks after the frame's time (S11-23), from the pool. */
  private showTicks(
    id: ShipId,
    lines: ShipLines,
    traj: Trajectory,
    frameBodyId: string,
    frame: MapFrame,
    rgb: [number, number, number],
  ): void {
    if (lines.ticksFrame !== frameBodyId) {
      lines.ticks = burnTicks(this.world!.system, id, traj.segments, -Infinity, frameBodyId);
      lines.ticksFrame = frameBodyId;
    }
    const cam = frame.camera;
    for (const tick of lines.ticks) {
      if (!(tick.t > frame.t)) continue;
      tickScene.x = frameBodyWorld.x + tick.pos.x - frame.origin.x;
      tickScene.y = frameBodyWorld.y + tick.pos.y - frame.origin.y;
      tickScene.z = frameBodyWorld.z + tick.pos.z - frame.origin.z;
      if (!tickEndsInto(cam, tickScene, tick.dir, TICK_PX, tickEnds)) continue;
      const r = this.tickAt(this.ticksUsed++);
      updateRibbon(r, tickEnds, null, 2, cam.width, cam.height);
      const u = r.mesh.material.uniforms;
      u.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
      u.opacity.value = 1;
      projectScenePoint(cam, tickScene.x, tickScene.y, tickScene.z, tickScreen);
      this.ticksPlaced.push({
        shipId: id,
        nodeId: tick.nodeId,
        at: tick.at,
        t: tick.t,
        x: tickScreen.x,
        y: tickScreen.y,
      });
    }
  }

  private tickAt(i: number): Ribbon {
    const existing = this.tickPool[i];
    if (existing) return existing;
    const r = createRibbon(2, createRibbonMaterial(TICK_CORE_PX, TICK_WIDTH_PX));
    r.mesh.name = `burn-tick:${i}`;
    this.scene.add(r.mesh);
    this.tickPool.push(r);
    return r;
  }

  /** Hides the pooled ticks not used this frame. */
  private hideTicks(): void {
    for (let i = this.ticksUsed; i < this.tickPool.length; i++) {
      this.tickPool[i]!.mesh.visible = false;
    }
  }

  /** The segment's elapsed piece in a preview (S5-16): solid, faded; hidden otherwise. */
  private showElapsed(
    shipId: ShipId,
    sl: SegmentLines,
    seg: Segment,
    g: ConicGeometry,
    now: number,
    t: number,
    frameBodyId: string,
    frameBodyWorld: Vec3,
    frame: MapFrame,
    rgb: [number, number, number],
    alpha: number,
  ): number {
    const p = sl.elapsed;
    const win = elapsedWindow(seg, g, now, t);
    if (!win) {
      hide(p);
      return 0;
    }
    samplePieceInto(this.world!.system, seg, g, frameBodyId, win[0], win[1], p.poly);
    const n = writeTrajectoryVertices(
      p.positions,
      p.poly,
      -Infinity,
      null,
      frameBodyWorld,
      frame.origin,
      p.times,
      p.arc,
    );
    return this.show(p, n, rgb, alpha * ELAPSED_FADE, false, frame, shipId);
  }

  /**
   * Shows a piece of `written` vertices; returns the count drawn, which is less for a burn's
   * ribbon whose points were merged on screen (S12-37).
   */
  private show(
    p: Piece,
    written: number,
    rgb: [number, number, number],
    alpha: number,
    dashed: boolean,
    frame: MapFrame,
    shipId: ShipId,
    project = false,
  ): number {
    const cam = frame.camera;
    let n = written;
    if (dashed || project || p.ribbon) projectVerticesInto(cam, p.positions, n, p.screen);
    if (p.ribbon) {
      n = decimateOnScreen(n, RIBBON_MIN_STEP_PX, p.screen, p.positions, p.times, p.arc);
    }
    if (dashed) {
      p.dashLevel = dashLevel(dashScaleLog2(cam, p.positions, n), p.dashLevel);
      steadyDashDistancesInto(p.arc, n, p.dashLevel, p.distances);
    }
    if (p.ribbon) {
      updateRibbon(p.ribbon, p.positions, dashed ? p.distances : null, n, cam.width, cam.height);
      if (!p.ribbon.mesh.visible) return n;
      recordPathPiece(frame.pathScreen, shipId, p.positions, n);
      const u = p.ribbon.mesh.material.uniforms;
      u.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
      u.opacity.value = alpha;
      u.dashed.value = dashed ? 1 : 0;
      return n;
    }
    const line = p.line!;
    line.visible = n >= 2;
    if (!line.visible) return n;
    recordPathPiece(frame.pathScreen, shipId, p.positions, n);
    const geom = line.geometry;
    geom.setDrawRange(0, n);
    const pos = geom.attributes['position'];
    if (pos) pos.needsUpdate = true;
    if (dashed) {
      const dist = geom.attributes['lineDistance'];
      if (dist) dist.needsUpdate = true;
    }
    const u = line.material.uniforms;
    u.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
    u.opacity.value = alpha;
    u.dashed.value = dashed ? 1 : 0;
    return n;
  }

  /** The ship's line objects, rebuilt if its trajectory changed. */
  private linesFor(id: ShipId, color: string, traj: Trajectory): ShipLines {
    const cur = this.ships.get(id);
    // A fleet change recolours the ship (S8b-13).
    if (cur && cur.version === traj.version && cur.color === color) return cur;
    if (cur) this.drop(id);
    const world = this.world!;
    const rgb = hexToRgb(color);
    const lines: ShipLines = {
      version: traj.version,
      color,
      rgb,
      highlight: highlightRgb(rgb),
      // A burn's main and elapsed pieces are ribbons (S11-23); it has no last or rest piece.
      segments: traj.segments.map((seg, i) => {
        const thrust = seg.kind === 'thrust';
        return {
          geometry: conicGeometry(world.system, seg),
          main: createPiece(this.scene, `trajectory:${id}:${i}`, thrust),
          last: createPiece(this.scene, `trajectory:${id}:${i}:last`),
          rest: createPiece(this.scene, `trajectory:${id}:${i}:rest`),
          elapsed: createPiece(this.scene, `trajectory:${id}:${i}:elapsed`, thrust),
        };
      }),
      ticks: [],
      ticksFrame: '',
    };
    this.ships.set(id, lines);
    return lines;
  }

  private drop(id: ShipId): void {
    const lines = this.ships.get(id);
    if (!lines) return;
    for (const s of lines.segments) {
      disposePiece(this.scene, s.main);
      disposePiece(this.scene, s.last);
      disposePiece(this.scene, s.rest);
      disposePiece(this.scene, s.elapsed);
    }
    this.ships.delete(id);
    this.vertexCounts.delete(id);
    this.elapsedCounts.delete(id);
  }

  dispose(): void {
    for (const id of [...this.ships.keys()]) this.drop(id);
    for (const r of this.tickPool) disposeRibbon(r);
    this.tickPool.length = 0;
  }
}
