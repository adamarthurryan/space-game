/**
 * The drawn trajectories in screen space, per ship (S12-15 in planning/archive/sprint-12.md), for
 * selecting a ship by clicking its path. The trajectory layer records each drawn piece's scene
 * vertices every frame (a reference, no copy); they are projected only when a pick first needs
 * them in a frame (`projectPathScreen`), so a frame without a pick pays nothing for it. A ship's
 * pieces are joined with a NaN point, so no segment joins two pieces. The buffers are grown,
 * never shrunk, so filling allocates nothing once warm.
 */

import type { ShipId } from '../../model/sim/ship';
import type { FrameCamera } from './mapFrame';
import { projectVerticesInto } from './screenDash';

export interface PathScreen {
  /** The ships with a drawn path this frame; entries past `ships` are stale. */
  shipIds: ShipId[];
  /** Offset of each ship's first point, in points. */
  start: Uint32Array;
  /** Points of each ship, NaN separators included. */
  count: Uint32Array;
  /** Points as x, y pairs, CSS px; NaN for a point behind the camera or a separator. */
  xy: Float32Array;
  /** Entries used this frame. */
  ships: number;
  /** Points used this frame. */
  points: number;
  /** The drawn pieces recorded this frame: ship, scene vertices (3 floats each) and count. */
  pieceShip: ShipId[];
  piecePositions: Float32Array[];
  pieceCount: number[];
  pieces: number;
  /** Whether `shipIds` … `xy` hold this frame's pieces, projected. */
  projected: boolean;
}

export function createPathScreen(ships = 8, points = 1024): PathScreen {
  return {
    shipIds: [],
    start: new Uint32Array(ships),
    count: new Uint32Array(ships),
    xy: new Float32Array(2 * points),
    ships: 0,
    points: 0,
    pieceShip: [],
    piecePositions: [],
    pieceCount: [],
    pieces: 0,
    projected: true,
  };
}

/** Empties it for a new frame, keeping its buffers. */
export function resetPathScreen(ps: PathScreen): void {
  ps.ships = 0;
  ps.points = 0;
  ps.pieces = 0;
  ps.projected = true;
}

/**
 * Records a drawn piece of `n` scene vertices for a ship, by reference: `positions` must keep
 * them until the next frame's reset (the layer's own buffers do).
 */
export function recordPathPiece(
  ps: PathScreen,
  shipId: ShipId,
  positions: Float32Array,
  n: number,
): void {
  if (n < 2) return;
  ps.pieceShip[ps.pieces] = shipId;
  ps.piecePositions[ps.pieces] = positions;
  ps.pieceCount[ps.pieces] = n;
  ps.pieces++;
  ps.projected = false;
}

let scratch = new Float32Array(0);

/** Projects the recorded pieces with the frame's camera, once a frame (on the first pick). */
export function projectPathScreen(ps: PathScreen, cam: FrameCamera): void {
  if (ps.projected) return;
  ps.ships = 0;
  ps.points = 0;
  for (let i = 0; i < ps.pieces; i++) {
    const n = ps.pieceCount[i]!;
    if (scratch.length < 2 * n) scratch = new Float32Array(2 * n);
    projectVerticesInto(cam, ps.piecePositions[i]!, n, scratch);
    appendPathPiece(ps, ps.pieceShip[i]!, scratch, n);
  }
  ps.projected = true;
}

function growPoints(ps: PathScreen, need: number): void {
  if (2 * need <= ps.xy.length) return;
  let cap = ps.xy.length / 2 || 1;
  while (cap < need) cap *= 2;
  const xy = new Float32Array(2 * cap);
  xy.set(ps.xy.subarray(0, 2 * ps.points));
  ps.xy = xy;
}

function growShips(ps: PathScreen, need: number): void {
  if (need <= ps.start.length) return;
  let cap = ps.start.length || 1;
  while (cap < need) cap *= 2;
  const start = new Uint32Array(cap);
  const count = new Uint32Array(cap);
  start.set(ps.start.subarray(0, ps.ships));
  count.set(ps.count.subarray(0, ps.ships));
  ps.start = start;
  ps.count = count;
}

/**
 * Appends a drawn piece of `n` projected points (`screen`, 2 floats each) to a ship's path: to
 * its entry if it was the last one appended, after a NaN separator; else as a new entry.
 */
export function appendPathPiece(
  ps: PathScreen,
  shipId: ShipId,
  screen: Float32Array,
  n: number,
): void {
  if (n < 2) return;
  const last = ps.ships - 1;
  const same = last >= 0 && ps.shipIds[last] === shipId;
  growPoints(ps, ps.points + n + (same ? 1 : 0));
  if (same) {
    ps.xy[2 * ps.points] = NaN;
    ps.xy[2 * ps.points + 1] = NaN;
    ps.points++;
    ps.count[last]! += 1;
  } else {
    growShips(ps, ps.ships + 1);
    ps.shipIds[ps.ships] = shipId;
    ps.start[ps.ships] = ps.points;
    ps.count[ps.ships] = 0;
    ps.ships++;
  }
  ps.xy.set(screen.subarray(0, 2 * n), 2 * ps.points);
  ps.points += n;
  ps.count[ps.ships - 1]! += n;
}
