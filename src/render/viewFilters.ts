/**
 * The Filters panel's rules the layers share (decisions S6-26 and S6-28 in planning/sprint-6.md).
 */

import type { ShipId } from '../sim/ship';
import type { ViewSnapshot } from './stages';

/** Whether a ship's trajectory is drawn, by the Trajectories filter (S6-26). */
export const trajectoryDrawn = (view: ViewSnapshot, id: ShipId): boolean =>
  view.trajectoryShips === 'all' || view.trajectoryShips.has(id);

/** Whether a ship's node glyphs are drawn (S6-26): the active ship's always are. */
export const nodesDrawn = (view: ViewSnapshot, id: ShipId): boolean =>
  view.layers.nodes || view.activeShipId === id;
