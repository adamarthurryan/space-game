/**
 * Converting between the view store's state and a save's view hint (decision S10-9 in
 * planning/archive/sprint-10.md). `game/save.ts` declares the hint's types as plain data, because game/
 * can't import store/; their shapes match `useView`'s refs, so the conversion copies. A loaded
 * hint is resolved against the loaded world: any ID that no longer resolves is dropped, falling
 * back to a default.
 */

import type { ViewHint } from '../../gameplay/game/save';
import type { BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import { isAlive } from '../../model/sim/stack';
import { shipBodyAt, type World } from '../../model/sim/world';

/** The camera's yaw and pitch about the ecliptic pole, rad, and its distance, km. */
export interface CameraPose {
  yaw: number;
  pitch: number;
  distance: number;
}

// The view store's refs, structurally (useView.ts imports this module).
type Focus = { kind: 'body'; id: BodyId } | { kind: 'ship'; id: ShipId };
type Selection =
  Focus | { kind: 'node'; shipId: ShipId; id: string } | { kind: 'fleet'; id: string };
type Frame = { kind: 'body'; id: BodyId } | { kind: 'ship-parent'; shipId: ShipId };
type Shown =
  { kind: 'active' } | { kind: 'selection' } | { kind: 'fleet'; id: string } | { kind: 'all' };

/** The view state a hint is made from and applied to. */
export interface HintedView {
  activeShipId: ShipId | null;
  selected: Selection | null;
  focus: Focus;
  frame: Frame;
  show: Shown;
  leftTab: 'system' | 'fleets';
}

/** The view hint of a view (S10-9): plain copies, with the camera pose if one was reported. */
export function viewHintOf(v: HintedView, camera: CameraPose | null): ViewHint {
  return structuredClone({
    activeShipId: v.activeShipId,
    selected: v.selected,
    focus: v.focus,
    frame: v.frame,
    shown: v.show,
    leftTab: v.leftTab,
    camera: camera ? { yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance } : null,
  });
}

/**
 * The ship a new game starts flying: none where there is an Earth (the milestone 1 sandbox and
 * the stress scene), else the first ship alive, the stand-in mothership of a generated system
 * (S13-28 in planning/sprint-13.md).
 */
export function startShip(world: World): ShipId | null {
  if (world.system.bodies['earth']) return null;
  const alive = Object.values(world.ships)
    .filter((s) => isAlive(s))
    .sort((a, b) => a.seq - b.seq);
  return alive[0]?.id ?? null;
}

/**
 * The default body to look at (S13-28): Earth; else the body the start ship is around, if it
 * isn't the star; else the system's root.
 */
export function defaultBody(world: World): BodyId {
  if (world.system.bodies['earth']) return 'earth';
  const ship = startShip(world);
  const body = ship ? shipBodyAt(world, ship, world.clock.t) : null;
  return body && hasBody(world, body) ? body : world.system.rootId;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const hasBody = (w: World, id: unknown): id is BodyId =>
  typeof id === 'string' && Object.hasOwn(w.system.bodies, id);
const hasShip = (w: World, id: unknown): id is ShipId =>
  typeof id === 'string' && Object.hasOwn(w.ships, id);
const hasFleet = (w: World, id: unknown): id is string =>
  typeof id === 'string' && Object.hasOwn(w.fleets, id);

/** A focus that still resolves: a body, or a ship that isn't destroyed. */
function resolveFocus(w: World, f: unknown): Focus | null {
  if (!isObj(f)) return null;
  if (f['kind'] === 'body' && hasBody(w, f['id'])) return { kind: 'body', id: f['id'] };
  if (f['kind'] === 'ship' && hasShip(w, f['id']) && isAlive(w.ships[f['id']]!)) {
    return { kind: 'ship', id: f['id'] };
  }
  return null;
}

/** A selection that still resolves: a body, a ship, a ship's node, or a fleet. */
function resolveSelection(w: World, s: unknown): Selection | null {
  if (!isObj(s)) return null;
  const { kind, id } = s;
  if (kind === 'body' && hasBody(w, id)) return { kind, id };
  if (kind === 'ship' && hasShip(w, id)) return { kind, id };
  if (kind === 'fleet' && hasFleet(w, id)) return { kind, id };
  if (kind === 'node' && hasShip(w, s['shipId']) && typeof id === 'string') {
    const shipId = s['shipId'];
    if (w.ships[shipId]!.plan.some((n) => n.id === id)) return { kind, shipId, id };
  }
  return null;
}

/**
 * The view state a hint gives in `world` (S10-9). IDs that don't resolve are dropped: the
 * active ship and the selection to none, the focus to the default body (Earth, else the start
 * ship's), a frame to the focus's body (a ship focus: its parent now), Show ▾ to the active
 * ship, and a camera pose that isn't finite to the start view. Null (a new game) gives the
 * defaults, keeping `leftTab`: with no Earth, the start ship is active and its planet in view
 * (S13-28).
 */
export function resolveViewHint(
  world: World,
  hint: ViewHint | null,
  leftTab: HintedView['leftTab'],
): HintedView {
  const activeId = hint === null ? startShip(world) : hint.activeShipId;
  const activeShipId =
    hasShip(world, activeId) && isAlive(world.ships[activeId]!) ? activeId : null;
  const focus = resolveFocus(world, hint?.focus) ?? { kind: 'body', id: defaultBody(world) };
  const focusFrame: Frame =
    focus.kind === 'body'
      ? { kind: 'body', id: focus.id }
      : { kind: 'body', id: shipBodyAt(world, focus.id, world.clock.t) };
  let frame: Frame = focusFrame;
  const f: unknown = hint?.frame;
  if (isObj(f)) {
    if (f['kind'] === 'body' && hasBody(world, f['id'])) frame = { kind: 'body', id: f['id'] };
    else if (f['kind'] === 'ship-parent' && f['shipId'] === activeShipId && activeShipId) {
      frame = { kind: 'ship-parent', shipId: activeShipId };
    }
  }
  let show: Shown = { kind: 'active' };
  const sh: unknown = hint?.shown;
  if (isObj(sh)) {
    if (sh['kind'] === 'selection' || sh['kind'] === 'all') show = { kind: sh['kind'] };
    else if (sh['kind'] === 'fleet' && hasFleet(world, sh['id'])) {
      show = { kind: 'fleet', id: sh['id'] };
    }
  }
  const tab = hint?.leftTab === 'system' || hint?.leftTab === 'fleets' ? hint.leftTab : leftTab;
  return {
    activeShipId,
    selected: resolveSelection(world, hint?.selected),
    focus,
    frame,
    show,
    leftTab: tab,
  };
}

/** A hint's camera pose if all its numbers are finite (and the distance positive), else null. */
export function validPose(p: unknown): CameraPose | null {
  if (!isObj(p)) return null;
  const { yaw, pitch, distance } = p;
  if (typeof yaw !== 'number' || typeof pitch !== 'number' || typeof distance !== 'number') {
    return null;
  }
  return Number.isFinite(yaw) && Number.isFinite(pitch) && Number.isFinite(distance) && distance > 0
    ? { yaw, pitch, distance }
    : null;
}
