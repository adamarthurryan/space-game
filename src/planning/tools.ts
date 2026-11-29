/**
 * The one entry point to the planning tools (decision S7-11 in planning/sprint-7.md): an
 * exhaustive dispatch over ToolParams. `game/actions.ts` calls it through `previewTool` and
 * `applyTool`, which add the game rules.
 */

import type { ShipId } from '../sim/ship';
import type { World } from '../sim/world';
import { changeAp, changeInclination, changeLan, changePe, circularise } from './basic';
import { matchPlanes } from './plane';
import { lambertTransfer } from './lambertTransfer';
import { biEllipticTool } from './biElliptic';
import { hohmannToTarget, returnFromMoon } from './transfer';
import type { ToolId, ToolParams, ToolResult } from './types';

export function runTool(world: World, shipId: ShipId, params: ToolParams): ToolResult {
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
};

export const TOOL_IDS = Object.keys(NEEDS_TARGET) as ToolId[];
