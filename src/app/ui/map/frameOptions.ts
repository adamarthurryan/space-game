import { ancestors, type BodyId } from '../../../model/system/body';
import { shipBodyAt, type World } from '../../../model/sim/world';
import { resolveActiveShip, type FocusRef, type MapObjectRef } from '../../store/useView';

/** The body a ref stands for in Frame ▾: a body itself, or a ship's (or node's) parent at t. */
function bodyOfRef(world: World, ref: MapObjectRef, t: number): BodyId {
  if (ref.kind === 'body') return ref.id;
  return shipBodyAt(world, ref.kind === 'ship' ? ref.id : ref.shipId, t);
}

/**
 * The active ship's target as a body for Frame ▾ (S12-18 in planning/archive/sprint-12.md): a body target
 * itself, a ship target's parent at t; null with no active ship or no target.
 */
export function frameTargetBody(
  world: World,
  activeShipId: string | null,
  t: number,
): BodyId | null {
  const active = resolveActiveShip(world, activeShipId);
  const target = active !== null ? world.ships[active]?.target : null;
  if (!target) return null;
  if (target.kind === 'body') return world.system.bodies[target.id] ? target.id : null;
  return world.ships[target.id] ? shipBodyAt(world, target.id, t) : null;
}

/**
 * The bodies Frame ▾ offers (S5b-4 in planning/archive/sprint-5b.md): the focus body (a focused ship's
 * parent) and each of its parents up to the root, then the selected body (a selected ship's or
 * node's parent), then the active ship's target body (S12-18), each if it isn't already listed.
 */
export function frameOptions(
  world: World,
  focus: FocusRef,
  selected: MapObjectRef | null,
  t: number,
  targetBody: BodyId | null = null,
): BodyId[] {
  const focusBody = bodyOfRef(world, focus, t);
  const out = [focusBody, ...ancestors(world.system, focusBody)];
  if (selected) {
    const b = bodyOfRef(world, selected, t);
    if (!out.includes(b)) out.push(b);
  }
  if (targetBody !== null && !out.includes(targetBody)) out.push(targetBody);
  return out;
}
