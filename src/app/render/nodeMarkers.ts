/**
 * Node markers (decisions S4-9 and S4-10 in planning/archive/sprint-4.md): where each reached node sits
 * on its ship's trajectory, relative to the frame body at the node's time. An enabled node sits
 * on its burn's drawn path at its time (S11-23); a disabled one on the segment that contains it.
 * Unreached nodes have no marker. Pure.
 */

import { vec3, type Vec3 } from '../../foundation/math/vec3';
import { bodyStateIn, type BodyId, type BodySystem } from '../../model/system/body';
import type { NodeId } from '../../model/sim/maneuver';
import type { StateVector } from '../../foundation/orbital/elements';
import type { Ship, ShipId } from '../../model/sim/ship';
import {
  burnSegment,
  segmentStateAt,
  type Segment,
  type Trajectory,
} from '../../model/sim/trajectory';

export interface NodeMarker {
  shipId: ShipId;
  nodeId: NodeId;
  t: number;
  /** Relative to the frame body, at the node's time. */
  pos: Vec3;
  state: 'enabled' | 'disabled';
  /** The active ship's nodes are editable; others are plain markers (S4-9). */
  editable: boolean;
}

/**
 * Where a node sits: on the drawn path at the node's time (S11-23), and the state its gizmo's
 * frame comes from.
 */
export interface NodeAnchor {
  t: number;
  /** The body `pre` is relative to. */
  parentId: BodyId;
  /**
   * The state the node's local frame is taken from: an enabled node's reference state, the
   * coasting state at its time (S11-3); a disabled node's state on the path.
   */
  pre: StateVector;
  /** The drawn path at t, relative to the frame body. */
  pos: Vec3;
  /** The segment the drawn point is on (a thrust segment inside the node's burn). */
  segment: Segment;
}

/**
 * The anchor of one node on the ship's trajectory, or null if it isn't reached (S4-14). An
 * enabled node's glyph sits on the drawn path at node.t, inside its burn (S11-2, S11-23): on the
 * burn's thrust segment that holds node.t, or, when a late start (S11-11) moved the burn off its
 * time, on the segment that does. Its frame is the burn's reference state (S11-3).
 */
export function nodeAnchor(
  sys: BodySystem,
  ship: Ship,
  traj: Trajectory,
  nodeId: NodeId,
  frameBodyId: BodyId,
): NodeAnchor | null {
  const node = ship.plan.find((n) => n.id === nodeId);
  if (!node) return null;
  const t = node.t;
  const holds = (s: Segment) => s.tStart <= t && t <= s.tEnd;
  let seg: Segment | undefined;
  let parentId: BodyId;
  let pre: StateVector;
  if (node.enabled) {
    // Only a reached node: its burn starts on a 'thrust-start' conic.
    const start = traj.segments.find((s) => s.kind === 'conic' && s.endNodeId === node.id);
    if (!start) return null;
    seg =
      traj.segments.find((s) => s.kind === 'thrust' && s.nodeId === node.id && holds(s)) ??
      traj.segments.find(holds);
    if (!seg) return null;
    const ref = burnSegment(traj.segments, node.id)?.ref;
    if (ref) {
      parentId = ref.parentId;
      pre = { r: { ...ref.r }, v: { ...ref.v } };
    } else {
      parentId = start.parentId;
      pre = segmentStateAt(sys, start, t);
    }
  } else {
    seg = traj.segments.find(holds);
    if (!seg) return null;
    parentId = seg.parentId;
    pre = segmentStateAt(sys, seg, t);
  }
  const r = node.enabled ? segmentStateAt(sys, seg, t).r : pre.r;
  const pos = vec3(r.x, r.y, r.z);
  if (seg.parentId !== frameBodyId) {
    const off = bodyStateIn(sys, seg.parentId, frameBodyId, t).r;
    pos.x += off.x;
    pos.y += off.y;
    pos.z += off.z;
  }
  return { t, parentId, pre, pos, segment: seg };
}

/** The markers of one ship's nodes after `now`. */
export function nodeMarkers(
  sys: BodySystem,
  ship: Ship,
  traj: Trajectory,
  now: number,
  frameBodyId: BodyId,
  editable: boolean,
): NodeMarker[] {
  const out: NodeMarker[] = [];
  for (const node of ship.plan) {
    if (node.t < now) continue;
    const a = nodeAnchor(sys, ship, traj, node.id, frameBodyId);
    if (!a) continue;
    out.push({
      shipId: ship.id,
      nodeId: node.id,
      t: node.t,
      pos: a.pos,
      state: node.enabled ? 'enabled' : 'disabled',
      editable,
    });
  }
  return out;
}
