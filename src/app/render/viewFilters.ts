/**
 * The Filters panel's rules the layers share (decisions S6-26 and S6-28 in planning/archive/sprint-6.md).
 */

import type { BodyClass, BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import type { ViewSnapshot } from './stages';

/** Whether a ship's trajectory is drawn, by the Trajectories filter (S6-26). */
export const trajectoryDrawn = (view: ViewSnapshot, id: ShipId): boolean =>
  view.trajectoryShips === 'all' || view.trajectoryShips.has(id);

/** Whether a ship's node glyphs are drawn (S6-26): the active ship's always are. */
export const nodesDrawn = (view: ViewSnapshot, id: ShipId): boolean =>
  view.layers.nodes || view.activeShipId === id;

/**
 * Whether a body's orbit line may be drawn (S8-22): always, except an asteroid's or a comet's
 * (S14-25 in planning/sprint-14.md), which is drawn only for the focus, the selection, the hovered
 * body, the active ship's target, or with the Asteroid and comet orbits layer on.
 */
export function orbitOnDemand(cls: BodyClass, id: BodyId, view: OrbitView): boolean {
  if ((cls !== 'asteroid' && cls !== 'comet') || view.layers.asteroidOrbits) return true;
  return (
    isBody(view.focus, id) ||
    isBody(view.selected, id) ||
    isBody(view.hovered, id) ||
    view.targetBodyId === id
  );
}

const isBody = (ref: { kind: string; id: string } | null, id: BodyId) =>
  ref !== null && ref.kind === 'body' && ref.id === id;

type OrbitView = Pick<ViewSnapshot, 'focus' | 'selected' | 'hovered' | 'targetBodyId' | 'layers'>;
