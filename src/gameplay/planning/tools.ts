/**
 * The one entry point to the planning tools (decision S7-11 in planning/archive/sprint-7.md): an
 * exhaustive dispatch over ToolParams. The tools solve impulsively; `runTool` then corrects their
 * nodes for finite burns (S11-18 to S11-21 in planning/archive/sprint-11.md). `game/actions.ts` calls it
 * through `previewTool` and `applyTool`, which add the game rules.
 */

import type { ShipId } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';
import { changeAp, changeInclination, changeLan, changePe, circularise } from './basic';
import { matchPlanes } from './plane';
import { lambertTransfer } from './lambertTransfer';
import { biEllipticTool } from './biElliptic';
import { hohmannToTarget, returnFromMoon } from './transfer';
import { draftNodeId, isError, pathWith } from './context';
import { burnSegment } from '../../model/sim/trajectory';
import { porkchopSpec } from './porkchop';
import { fineTune, interceptTarget, matchVelocity } from './rendezvous';
import { correctPlannedNodes } from './finite';
import { planStart } from './path';
import {
  emptyInfo,
  toolError,
  type ToolId,
  type ToolParams,
  type ToolResult,
  type ToolSolution,
  type PlannedNode,
} from './types';

/** An `{ after }` burn start is met when it is this close after the time asked, s (S11-21). */
const AFTER_TOL = 1e-3;
/** A start found this little early is moved on by this much more, s, so it is never early. */
const AFTER_MARGIN = 1e-6;
/** At most this many corrected solves to put the first burn's start at the `{ after }` time. */
const AFTER_PASSES = 3;

/**
 * Runs the tool and corrects its nodes for finite burns (S11-20): the nodes are the corrected
 * ones, and `burns` gives each burn's window and correction. With an `{ after: s }` timing the
 * first burn starts s after the plan start (S11-21): the node's time is pushed later by the time
 * its burn takes to deliver half its Δv, estimated from the impulsive solution, then re-solved
 * until the corrected burn starts there.
 */
export function runTool(world: World, shipId: ShipId, params: ToolParams): ToolResult {
  if (!('when' in params) || typeof params.when !== 'object') {
    return corrected(world, shipId, solveTool(world, shipId, params));
  }
  const after = params.when.after;
  const goal = planStart(world, shipId).tFrom + after;
  const at = (shift: number): ToolParams => ({ ...params, when: { after: after + shift } });
  // The first guess: the impulsive solution's burn, half its Δv before the node.
  const first = solveTool(world, shipId, params);
  if (!first.ok || first.nodes.length === 0) return corrected(world, shipId, first);
  let shift = Math.max(0, leadOf(world, shipId, first.nodes));
  let result: ToolResult = toolError('No solution');
  for (let pass = 0; pass < AFTER_PASSES; pass++) {
    result = corrected(world, shipId, solveTool(world, shipId, at(shift)));
    if (!result.ok || result.burns.length === 0) return result;
    const start = Math.min(...result.burns.map((b) => b.tStart));
    const early = goal - start;
    if (early <= 0 && early > -AFTER_TOL) break;
    shift += early > 0 ? early + AFTER_MARGIN : early;
  }
  return result;
}

/** How long before its node the first of `nodes`' burns starts, flown as solved, s. */
function leadOf(world: World, shipId: ShipId, nodes: readonly PlannedNode[]): number {
  const path = pathWith(world, shipId, nodes, { finite: true });
  let lead = 0;
  let tFirst = Infinity;
  nodes.forEach((n, i) => {
    const seg = burnSegment(path, draftNodeId(i));
    if (seg && n.t < tFirst) {
      tFirst = n.t;
      lead = n.t - seg.burnStart;
    }
  });
  return lead;
}

/** A tool's solution with its nodes corrected for finite burns (S11-18, S11-20). */
function corrected(world: World, shipId: ShipId, sol: ToolSolution): ToolResult {
  if (!sol.ok) return sol;
  const c = correctPlannedNodes(world, shipId, sol.nodes, sol.goals);
  if (!c.ok) return toolError(c.error);
  return { ok: true, nodes: c.nodes, info: sol.info, burns: c.burns };
}

/** The tool's own, impulsive solution (S7-11). */
export function solveTool(world: World, shipId: ShipId, params: ToolParams): ToolSolution {
  switch (params.tool) {
    case 'change-pe':
      return changePe(world, shipId, params);
    case 'change-ap':
      return changeAp(world, shipId, params);
    case 'circularise':
      return circularise(world, shipId, params);
    case 'change-inclination':
      return changeInclination(world, shipId, params);
    case 'change-lan':
      return changeLan(world, shipId, params);
    case 'match-planes':
      return matchPlanes(world, shipId, params);
    case 'hohmann':
      return hohmannToTarget(world, shipId, params);
    case 'intercept':
      return lambertTransfer(world, shipId, params);
    case 'bi-elliptic':
      return biEllipticTool(world, shipId, params);
    case 'return-from-moon':
      return returnFromMoon(world, shipId, params);
    case 'porkchop': {
      // No nodes until a cell is picked; then the refined Lambert transfer at that cell (S8-17).
      if (params.pick) {
        return lambertTransfer(world, shipId, {
          ...params.pick,
          revs: 0,
          branch: 'left',
          capture: params.capture,
          periapsis: params.periapsis,
        });
      }
      const spec = porkchopSpec(world, shipId, params);
      return isError(spec)
        ? toolError(spec.error)
        : { ok: true, nodes: [], info: emptyInfo(), goals: [] };
    }
    case 'match-velocity':
      return matchVelocity(world, shipId, params);
    case 'fine-tune':
      return fineTune(world, shipId, params);
    case 'intercept-target':
      return interceptTarget(world, shipId, params);
    default: {
      const never: never = params;
      return never;
    }
  }
}

/** Which tools need a target (Plan ▾ disables them without one, S7-21). */
export const NEEDS_TARGET: Readonly<Record<ToolId, boolean>> = {
  'change-pe': false,
  'change-ap': false,
  circularise: false,
  'change-inclination': false,
  'change-lan': false,
  'match-planes': true,
  hohmann: true,
  intercept: true,
  'bi-elliptic': false,
  'return-from-moon': false,
  porkchop: true,
  'match-velocity': true,
  'fine-tune': true,
  'intercept-target': true,
};

export const TOOL_IDS = Object.keys(NEEDS_TARGET) as ToolId[];
