/**
 * The open planning tool's draft (decision S7-19 in planning/archive/sprint-7.md): its nodes and the
 * ship's path through them, computed from the parameters in `useView.toolDraft`, never written to
 * the world. Recomputed at once when the parameters or the ship's trajectory change, and at most
 * every DRAFT_REFRESH_S of wall time while only the clock moves (a tool starting from now moves
 * with it). The map reads it every frame; the tool panel shows its result.
 */

import { create } from 'zustand';
import { previewTool } from '../../gameplay/game/actions';
import { draftNodeId, pathWith } from '../../gameplay/planning/context';
import { approachesOnPath } from '../../gameplay/planning/rendezvous';
import type { ApproachInfo } from '../../model/sim/proximity';
import type { ToolParams, ToolResult } from '../../gameplay/planning/types';
import { planBudget, type ManeuverNode, type PlanBudget } from '../../model/sim/maneuver';
import type { ShipId } from '../../model/sim/ship';
import { stackExtraMass, stackStats } from '../../model/sim/stack';
import { burnSegment, trajectoryKey, type Trajectory } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { resolveActiveShip, useView, type ToolDraft } from './useView';
import { useWorld } from './useWorld';

export const DRAFT_REFRESH_S = 0.25;

export interface DraftPreview {
  shipId: ShipId;
  params: ToolParams;
  /** previewTool's result: the tool's nodes and readouts, or why it can't be applied. */
  result: ToolResult;
  /** The draft nodes as ManeuverNodes with IDs `draft-<i>`. */
  nodes: ManeuverNode[];
  /** The ship's trajectory through its plan and the draft nodes; null on an error. */
  trajectory: Trajectory | null;
  budget: PlanBudget | null;
  /**
   * The closest approaches to the ship's target on the draft path, after its first node (S9-10
   * in planning/archive/sprint-9.md); empty without a ship or minor-body target, or on an error.
   */
  approaches: ApproachInfo[];
  /** What it was computed for: the clock's t, the ship's trajectory key, and the wall time. */
  computedAt: { t: number; key: string; wallMs: number };
}

/** The ship's trajectory key, for the recompute rule. */
function keyOf(world: World, shipId: ShipId): string {
  const ship = world.ships[shipId];
  return ship ? trajectoryKey(ship, stackStats(world, shipId).dv) : '';
}

/** Computes a draft, without touching the world (S7-19). */
export function computeDraft(world: World, draft: ToolDraft, wallMs = 0): DraftPreview {
  const { shipId, params } = draft;
  const result = previewTool(world, shipId, params);
  const computedAt = { t: world.clock.t, key: keyOf(world, shipId), wallMs };
  // An error, or nothing to draw yet (a porkchop before a cell is picked, S8-18).
  if (!result.ok || result.nodes.length === 0) {
    return {
      shipId,
      params,
      result,
      nodes: [],
      trajectory: null,
      budget: null,
      approaches: [],
      computedAt,
    };
  }
  const nodes: ManeuverNode[] = result.nodes.map((n, i) => ({
    id: draftNodeId(i),
    t: n.t,
    dv: { ...n.dv },
    enabled: true,
  }));
  // The corrected nodes, flown as finite burns: what Apply adds (S11-20).
  const segments = pathWith(world, shipId, result.nodes, { finite: true });
  const trajectory: Trajectory = { segments, version: -1, key: '' };
  const ship = world.ships[shipId]!;
  // The budget over the plan and the draft, in time order, as the trajectory spends it.
  const budget = planBudget(
    { ...ship, plan: [...ship.plan, ...nodes].sort((a, b) => a.t - b.t) },
    trajectory,
    stackExtraMass(world, shipId),
  );
  // From the first burn's start: the draft is a finite path (S11-23).
  const first = burnSegment(segments, nodes[0]!.id);
  const from = first ? Math.min(first.burnStart, nodes[0]!.t) : nodes[0]!.t;
  const approaches = approachesOnPath(world, shipId, segments, from);
  return { shipId, params, result, nodes, trajectory, budget, approaches, computedAt };
}

export const useToolDraft = create<{ preview: DraftPreview | null }>()(() => ({ preview: null }));

/**
 * Brings the draft up to date (S7-19): closes it if its ship is no longer active (or destroyed),
 * recomputes it when the parameters or the trajectory changed, or when the clock moved and
 * DRAFT_REFRESH_S of wall time passed. Called by the renderer every frame and on every change of
 * the draft.
 */
export function refreshDraft(wallMs: number): void {
  const view = useView.getState();
  const draft = view.toolDraft;
  const world = useWorld.getState().world;
  const cur = useToolDraft.getState().preview;
  if (!draft) {
    if (cur) useToolDraft.setState({ preview: null });
    return;
  }
  if (resolveActiveShip(world, view.activeShipId) !== draft.shipId) {
    view.closeTool();
    return;
  }
  if (cur && cur.shipId === draft.shipId && cur.params === draft.params) {
    const same = cur.computedAt.key === keyOf(world, draft.shipId);
    const clock = cur.computedAt.t === world.clock.t;
    if (same && (clock || wallMs - cur.computedAt.wallMs < DRAFT_REFRESH_S * 1000)) return;
  }
  useToolDraft.setState({ preview: computeDraft(world, draft, wallMs) });
}

// A new or changed draft is computed at once.
useView.subscribe((s, prev) => {
  if (s.toolDraft !== prev.toolDraft) refreshDraft(performance.now());
});
