import { BufferAttribute, BufferGeometry, Line, type Scene } from 'three';
import { vec3 } from '../../../foundation/math/vec3';
import type { World } from '../../../model/sim/world';
import { burnTicks, tickEndsInto, TICK_PX } from '../burnTicks';
import { DRAFT_DASH_PX, DRAFT_GAP_PX, DRAFT_LIGHTEN, draftPieces, draftStart } from '../draftPath';
import { frameWorldInto, type MapFrame } from '../mapFrame';
import {
  dashLevel,
  dashScaleLog2,
  projectVerticesInto,
  steadyDashDistancesInto,
} from '../screenDash';
import { hexToRgb, shipColor } from '../shipStyle';
import type { MapLayer, ViewSnapshot } from '../stages';
import {
  conicGeometry,
  createPolyline,
  MAX_VERTICES,
  samplePieceInto,
  writeTrajectoryVertices,
  type ConicGeometry,
  type SegmentPolyline,
} from '../trajectoryGeometry';
import { createTrajectoryMaterial, type TrajectoryMaterial } from '../trajectoryMaterial';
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

interface Piece {
  line: Line<BufferGeometry, TrajectoryMaterial>;
  positions: Float32Array;
  distances: Float32Array;
  /** Arc length per vertex, km, and the dash level kept between frames (S12-37). */
  arc: Float64Array;
  dashLevel: number;
  screen: Float32Array;
  poly: SegmentPolyline;
}

/** A burn's piece of the draft (S11-23): a ribbon, with the polyline behind it. */
interface RibbonPiece {
  ribbon: Ribbon;
  positions: Float32Array;
  distances: Float32Array;
  /** Arc length per vertex, km, and the dash level kept between frames (S12-37). */
  arc: Float64Array;
  dashLevel: number;
  screen: Float32Array;
  poly: SegmentPolyline;
}

const frameBodyWorld = vec3(0, 0, 0);
const tickScene = vec3(0, 0, 0);
const tickEnds = new Float32Array(6);

/**
 * The open tool's draft path (S7-23 in planning/archive/sprint-7.md): the active ship's trajectory
 * through its plan and the draft nodes, from the first draft node on, dashed short, in the
 * ship's colour lightened towards white, at full alpha. Its geometry is rebuilt when the draft is
 * recomputed; the pieces are pooled. Not pickable. A draft is a finite path (S11-20): it is drawn
 * from its first burn's start, its burns as ribbons dashed short, with their ticks (S11-23).
 */
export class DraftLayer implements MapLayer {
  private readonly scene: Scene;
  private readonly pieces: Piece[] = [];
  private readonly ribbons: RibbonPiece[] = [];
  private readonly ticks: Ribbon[] = [];
  private geometries: ConicGeometry[] = [];
  private geometriesFor: unknown = null;
  private world: World | null = null;
  /** Drawn vertices this frame, for the debug handle. */
  vertices = 0;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  sync(world: World): void {
    this.world = world;
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const draft = view.draft;
    const world = this.world;
    const fb = frame.indexOf[view.frameBodyId];
    this.vertices = 0;
    let used = 0;
    let usedRibbons = 0;
    let usedTicks = 0;
    if (draft && world && fb !== undefined && draft.nodes.length > 0) {
      const segments = draft.segments;
      if (this.geometriesFor !== segments) {
        this.geometries = segments.map((s) => conicGeometry(world.system, s));
        this.geometriesFor = segments;
      }
      frameWorldInto(frame, fb, frameBodyWorld);
      const rgb = hexToRgb(shipColor(world, world.ships[draft.shipId])).map(
        (c) => c + (1 - c) * DRAFT_LIGHTEN,
      ) as [number, number, number];
      const start = draftStart(segments, draft.nodes[0]!);
      for (const p of draftPieces(segments, start, frame.t)) {
        const seg = segments[p.index]!;
        const g = this.geometries[p.index]!;
        const thrust = seg.kind === 'thrust';
        const piece = thrust ? this.ribbonAt(usedRibbons++) : this.pieceAt(used++);
        // An ellipse is drawn for one revolution at most.
        const tTo = !thrust && g.kind === 'elliptic' ? Math.min(p.tTo, p.tFrom + g.period) : p.tTo;
        samplePieceInto(world.system, seg, g, view.frameBodyId, p.tFrom, tTo, piece.poly);
        let n = writeTrajectoryVertices(
          piece.positions,
          piece.poly,
          -Infinity,
          null,
          frameBodyWorld,
          frame.origin,
          undefined,
          piece.arc,
        );
        projectVerticesInto(frame.camera, piece.positions, n, piece.screen);
        // A burn's ribbon from points at least a few px apart on screen (S12-37).
        if (thrust) {
          n = decimateOnScreen(
            n,
            RIBBON_MIN_STEP_PX,
            piece.screen,
            piece.positions,
            null,
            piece.arc,
          );
        }
        // Dashes fixed to the path (S12-37).
        piece.dashLevel = dashLevel(
          dashScaleLog2(frame.camera, piece.positions, n),
          piece.dashLevel,
        );
        steadyDashDistancesInto(piece.arc, n, piece.dashLevel, piece.distances);
        if ('ribbon' in piece) this.showRibbon(piece, n, rgb, frame);
        else this.show(piece, n, rgb);
        this.vertices += n;
      }
      // The draft burns' ticks (S11-23), from its start.
      const cam = frame.camera;
      for (const tick of burnTicks(
        world.system,
        draft.shipId,
        segments,
        Math.max(frame.t, start - 1e-9),
        view.frameBodyId,
      )) {
        tickScene.x = frameBodyWorld.x + tick.pos.x - frame.origin.x;
        tickScene.y = frameBodyWorld.y + tick.pos.y - frame.origin.y;
        tickScene.z = frameBodyWorld.z + tick.pos.z - frame.origin.z;
        if (!tickEndsInto(cam, tickScene, tick.dir, TICK_PX, tickEnds)) continue;
        const r = this.tickAt(usedTicks++);
        updateRibbon(r, tickEnds, null, 2, cam.width, cam.height);
        r.mesh.material.uniforms.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
      }
    }
    for (let i = used; i < this.pieces.length; i++) this.pieces[i]!.line.visible = false;
    for (let i = usedRibbons; i < this.ribbons.length; i++) {
      this.ribbons[i]!.ribbon.mesh.visible = false;
    }
    for (let i = usedTicks; i < this.ticks.length; i++) this.ticks[i]!.mesh.visible = false;
  }

  private showRibbon(
    p: RibbonPiece,
    n: number,
    rgb: [number, number, number],
    frame: MapFrame,
  ): void {
    const { width, height } = frame.camera;
    updateRibbon(p.ribbon, p.positions, p.distances, n, width, height);
    const u = p.ribbon.mesh.material.uniforms;
    u.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
    u.opacity.value = 1;
    u.dashed.value = 1;
    u.dashSize.value = DRAFT_DASH_PX;
    u.totalSize.value = DRAFT_DASH_PX + DRAFT_GAP_PX;
  }

  private ribbonAt(i: number): RibbonPiece {
    const existing = this.ribbons[i];
    if (existing) return existing;
    const ribbon = createRibbon(MAX_VERTICES);
    ribbon.mesh.name = `draft-burn:${i}`;
    ribbon.mesh.renderOrder = 1;
    this.scene.add(ribbon.mesh);
    const piece: RibbonPiece = {
      ribbon,
      positions: new Float32Array(3 * MAX_VERTICES),
      distances: new Float32Array(MAX_VERTICES),
      arc: new Float64Array(MAX_VERTICES),
      dashLevel: NaN,
      screen: new Float32Array(2 * MAX_VERTICES),
      poly: createPolyline(),
    };
    this.ribbons.push(piece);
    return piece;
  }

  private tickAt(i: number): Ribbon {
    const existing = this.ticks[i];
    if (existing) return existing;
    const r = createRibbon(2, createRibbonMaterial(TICK_CORE_PX, TICK_WIDTH_PX));
    r.mesh.name = `draft-tick:${i}`;
    r.mesh.renderOrder = 1;
    this.scene.add(r.mesh);
    this.ticks.push(r);
    return r;
  }

  private show(p: Piece, n: number, rgb: [number, number, number]): void {
    p.line.visible = n >= 2;
    if (!p.line.visible) return;
    const geom = p.line.geometry;
    geom.setDrawRange(0, n);
    const pos = geom.attributes['position'];
    if (pos) pos.needsUpdate = true;
    const dist = geom.attributes['lineDistance'];
    if (dist) dist.needsUpdate = true;
    const u = p.line.material.uniforms;
    u.color.value.setRGB(rgb[0], rgb[1], rgb[2], 'srgb');
    u.opacity.value = 1;
    u.dashed.value = 1;
    u.dashSize.value = DRAFT_DASH_PX;
    u.totalSize.value = DRAFT_DASH_PX + DRAFT_GAP_PX;
  }

  private pieceAt(i: number): Piece {
    const existing = this.pieces[i];
    if (existing) return existing;
    const positions = new Float32Array(3 * MAX_VERTICES);
    const distances = new Float32Array(MAX_VERTICES);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('lineDistance', new BufferAttribute(distances, 1));
    geometry.setDrawRange(0, 0);
    const line = new Line(geometry, createTrajectoryMaterial());
    line.frustumCulled = false;
    line.name = `draft:${i}`;
    line.visible = false;
    // Above the ship's own path.
    line.renderOrder = 1;
    this.scene.add(line);
    const piece: Piece = {
      line,
      positions,
      distances,
      arc: new Float64Array(MAX_VERTICES),
      dashLevel: NaN,
      screen: new Float32Array(2 * MAX_VERTICES),
      poly: createPolyline(),
    };
    this.pieces.push(piece);
    return piece;
  }

  dispose(): void {
    for (const p of this.pieces) {
      this.scene.remove(p.line);
      p.line.geometry.dispose();
      p.line.material.dispose();
    }
    this.pieces.length = 0;
    for (const p of this.ribbons) disposeRibbon(p.ribbon);
    this.ribbons.length = 0;
    for (const r of this.ticks) disposeRibbon(r);
    this.ticks.length = 0;
  }
}
