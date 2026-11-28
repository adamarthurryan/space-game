import { BufferAttribute, BufferGeometry, Line, type Scene } from 'three';
import { vec3 } from '../../math/vec3';
import type { World } from '../../sim/world';
import { DRAFT_DASH_PX, DRAFT_GAP_PX, DRAFT_LIGHTEN, draftPieces } from '../draftPath';
import { frameWorldInto, type MapFrame } from '../mapFrame';
import { projectVerticesInto, screenLineDistances } from '../screenDash';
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

interface Piece {
  line: Line<BufferGeometry, TrajectoryMaterial>;
  positions: Float32Array;
  distances: Float32Array;
  screen: Float32Array;
  poly: SegmentPolyline;
}

const frameBodyWorld = vec3(0, 0, 0);

/**
 * The open tool's draft path (S7-23 in planning/sprint-7.md): the active ship's trajectory
 * through its plan and the draft nodes, from the first draft node on, dashed short, in the
 * ship's colour lightened towards white, at full alpha. Its geometry is rebuilt when the draft is
 * recomputed; the pieces are pooled. Not pickable.
 */
export class DraftLayer implements MapLayer {
  private readonly scene: Scene;
  private readonly pieces: Piece[] = [];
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
    if (draft && world && fb !== undefined && draft.nodes.length > 0) {
      const segments = draft.segments;
      if (this.geometriesFor !== segments) {
        this.geometries = segments.map((s) => conicGeometry(world.system, s));
        this.geometriesFor = segments;
      }
      frameWorldInto(frame, fb, frameBodyWorld);
      const seq = world.ships[draft.shipId]?.seq ?? 1;
      const rgb = hexToRgb(shipColor(seq)).map((c) => c + (1 - c) * DRAFT_LIGHTEN) as [
        number,
        number,
        number,
      ];
      for (const p of draftPieces(segments, draft.nodes[0]!.t, frame.t)) {
        const piece = this.pieceAt(used++);
        const seg = segments[p.index]!;
        const g = this.geometries[p.index]!;
        // An ellipse is drawn for one revolution at most.
        const tTo = g.kind === 'elliptic' ? Math.min(p.tTo, p.tFrom + g.period) : p.tTo;
        samplePieceInto(world.system, seg, g, view.frameBodyId, p.tFrom, tTo, piece.poly);
        const n = writeTrajectoryVertices(
          piece.positions,
          piece.poly,
          -Infinity,
          null,
          frameBodyWorld,
          frame.origin,
        );
        this.show(piece, n, rgb, frame);
        this.vertices += n;
      }
    }
    for (let i = used; i < this.pieces.length; i++) this.pieces[i]!.line.visible = false;
  }

  private show(p: Piece, n: number, rgb: [number, number, number], frame: MapFrame): void {
    p.line.visible = n >= 2;
    if (!p.line.visible) return;
    const geom = p.line.geometry;
    geom.setDrawRange(0, n);
    const pos = geom.attributes['position'];
    if (pos) pos.needsUpdate = true;
    projectVerticesInto(frame.camera, p.positions, n, p.screen);
    screenLineDistances(p.screen, n, p.distances);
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
  }
}
