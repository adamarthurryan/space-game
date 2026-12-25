/**
 * The Fleets tab's rows and groups (decisions S6-4 and S6-5 in planning/archive/sprint-6.md). Pure, so it
 * is tested in the node environment.
 */

import { registry } from '../../../foundation/content/registry';
import type { Engine } from '../../../foundation/content/types';
import { shipColor } from '../../render/shipStyle';
import { getBody } from '../../../model/system/body';
import { fleetShips, groupOrder, type FleetId } from '../../../model/sim/fleet';
import type { Ship, ShipId } from '../../../model/sim/ship';
import { shipBodyAt, type World } from '../../../model/sim/world';
import { shipStatus } from '../../../model/sim/shipStatus';
import { eventLabel, type UpcomingEvent } from '../../../model/sim/upcoming';
import type { FleetsFilter } from '../../store/useView';
import { AUTO_UNITS, formatCountdown, formatSpeed, type UnitPrefs } from '../format';
import { isAlive, stackMembers, stackRoot, stackStats } from '../../../model/sim/stack';

export type StatusGlyph = '🔥' | '⏰' | '⛽' | '✕' | '⚠' | '🔗' | '⚓';

export interface ShipRowData {
  id: ShipId;
  name: string;
  color: string;
  design: string;
  /** The engines' kind: "chemical". */
  engine: string;
  /** The current SOI. */
  soi: string;
  /** "Moon SOI in 3 d 4 h", or null when idle. */
  next: string | null;
  dv: string;
  icons: { glyph: StatusGlyph; title: string }[];
  /** "impacted Moon", for a destroyed ship. */
  destroyed: string | null;
  active: boolean;
  /** 1 for a stack member, nested under its root's row (S9-23 in planning/archive/sprint-9.md). */
  depth: 0 | 1;
}

export interface FleetGroupData {
  /** Null for Unassigned. */
  id: FleetId | null;
  name: string;
  /** Ships in the group, before filtering. */
  count: number;
  /** A fleet alarm is set. */
  alarmed: boolean;
  /** The group's ship colour (S8b-11): the fleet's, or the player colour for Unassigned. */
  color: string;
  rows: ShipRowData[];
}

/**
 * "Moon SOI in 3 d 4 h", "Burn in 2 h 0 min": the short form for a countdown (S6-5); "Burning,
 * ends in 4 min" while the ship's burn runs (S11-25).
 */
export function nextText(world: World, e: UpcomingEvent, now: number): string {
  if (e.kind === 'burn-end' && world.ships[e.shipId]?.burn?.nodeId === e.nodeId) {
    return `Burning, ends in ${formatCountdown(e.t - now)}`;
  }
  const name = (id: string | undefined) => (id && world.system.bodies[id]?.name) || '?';
  const what =
    e.kind === 'soi-enter'
      ? `${name(e.bodyId)} SOI`
      : e.kind === 'burn-start'
        ? 'Burn'
        : e.kind === 'burn-end'
          ? 'Burn end'
          : eventLabel(world.system, e);
  return `${what} in ${formatCountdown(e.t - now)}`;
}

/** How the fleet table names each engine kind. */
const ENGINE_KIND_LABEL: Record<Engine['kind'], string> = {
  chemical: 'chemical',
  'ntr-gas': 'gas-core nuclear',
};

/** The engines' kinds, joined: "chemical". */
function engineKind(ship: Ship): string {
  const kinds = new Set<string>();
  for (const inst of ship.modules) {
    const m = registry.byId(inst.moduleId);
    if (m?.category === 'engine') kinds.add(ENGINE_KIND_LABEL[m.kind]);
  }
  return [...kinds].join(', ') || 'no engine';
}

export function shipRow(
  world: World,
  ship: Ship,
  now: number,
  activeId: ShipId | null,
  u: UnitPrefs = AUTO_UNITS,
): ShipRowData {
  const status = shipStatus(world, ship.id);
  const icons: ShipRowData['icons'] = [];
  // Stacks (S9-23): 🔗 for a member, ⚓ for an anchored root.
  if (ship.status === 'docked') {
    icons.push({ glyph: '🔗', title: `Docked to ${stackRoot(world, ship.id).name}` });
  } else if (ship.status === 'anchored') {
    const body = ship.anchoredTo ? world.system.bodies[ship.anchoredTo] : undefined;
    icons.push({ glyph: '⚓', title: `Anchored${body ? ` to ${body.name}` : ''}` });
  }
  if (status.burning) icons.push({ glyph: '🔥', title: 'Burning' });
  if (status.alarmed) icons.push({ glyph: '⏰', title: 'Alarm set' });
  if (status.lowPropellant) icons.push({ glyph: '⛽', title: 'Low propellant' });
  if (status.impactPredicted) icons.push({ glyph: '✕', title: 'Impact predicted' });
  if (status.overBudget) icons.push({ glyph: '⚠', title: 'Plan over budget' });
  return {
    id: ship.id,
    name: ship.name,
    color: shipColor(world, ship),
    design: registry.design(ship.designId)?.name ?? ship.designId,
    engine: engineKind(ship),
    soi: getBody(world.system, shipBodyAt(world, ship.id, now)).name,
    next: status.next ? nextText(world, status.next, now) : null,
    // A root's Δv is its stack's (S9-12); a member's propellant can't be used.
    dv: ship.status === 'docked' ? '' : formatSpeed(stackStats(world, ship.id).dv, u),
    icons: isAlive(ship) ? icons : [],
    destroyed: ship.destroyedAt
      ? `impacted ${getBody(world.system, ship.destroyedAt.bodyId).name}`
      : null,
    active: ship.id === activeId,
    depth: ship.dockedTo === null ? 0 : 1,
  };
}

/** Whether two rows show the same (rows are rebuilt on every tick and version, S10-20 a). */
export function sameRow(a: ShipRowData, b: ShipRowData): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.color === b.color &&
    a.design === b.design &&
    a.engine === b.engine &&
    a.soi === b.soi &&
    a.next === b.next &&
    a.dv === b.dv &&
    a.destroyed === b.destroyed &&
    a.active === b.active &&
    a.depth === b.depth &&
    a.icons.length === b.icons.length &&
    a.icons.every((x, i) => x.glyph === b.icons[i]!.glyph && x.title === b.icons[i]!.title)
  );
}

/** Whether a ship passes the status filter (S6-4); Docked: members and anchored roots (S9-23). */
export function passesFilter(world: World, id: ShipId, filter: FleetsFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'docked') {
    const st = world.ships[id]?.status;
    return st === 'docked' || st === 'anchored';
  }
  const s = shipStatus(world, id);
  return filter === 'idle' ? s.idle : s.inTrouble;
}

/** Whether a fleet alarm is set on the fleet. */
const fleetAlarmed = (world: World, id: FleetId): boolean =>
  Object.values(world.alarms).some(
    (a) => a.enabled && a.scope.kind === 'fleet' && a.scope.fleetId === id,
  );

/**
 * The groups in order (fleets by seq, Unassigned last), with the rows that pass the filter and
 * are visible (S6-28). Under a filter (or a search), empty groups are left out; Unassigned is
 * left out when it is empty.
 */
export function fleetGroups(
  world: World,
  now: number,
  activeId: ShipId | null,
  filter: FleetsFilter,
  visible: ReadonlySet<ShipId> | null = null,
  u: UnitPrefs = AUTO_UNITS,
): FleetGroupData[] {
  const out: FleetGroupData[] = [];
  const shown = (s: ShipId) => passesFilter(world, s, filter) && (!visible || visible.has(s));
  // Stack members are nested under their root's row, in the root's group, whatever their own
  // fleet (S9-23); a root is listed when it or one of its listed members passes.
  const membersOf = new Map<ShipId, ShipId[]>();
  for (const s of Object.values(world.ships)) {
    const root = s.dockedTo;
    if (root === null || !world.ships[root] || membersOf.has(root)) continue;
    const members = stackMembers(world, root).slice(1);
    membersOf.set(root, members.map((m) => m.id).filter(shown));
  }
  for (const id of groupOrder(world)) {
    const ids = fleetShips(world, id);
    const rows: ShipRowData[] = [];
    for (const s of ids) {
      const ship = world.ships[s]!;
      if (ship.dockedTo !== null && world.ships[ship.dockedTo]) continue;
      const members = membersOf.get(s) ?? [];
      if (!shown(s) && members.length === 0) continue;
      rows.push(shipRow(world, ship, now, activeId, u));
      for (const m of members) rows.push(shipRow(world, world.ships[m]!, now, activeId, u));
    }
    const narrowed = filter !== 'all' || visible !== null;
    if (rows.length === 0 && (narrowed || id === null)) continue;
    out.push({
      id,
      name: id === null ? 'Unassigned' : (world.fleets[id]?.name ?? id),
      count: ids.length,
      alarmed: id !== null && fleetAlarmed(world, id),
      color: shipColor(world, { fleetId: id }),
      rows,
    });
  }
  return out;
}

/** "3 ships move to Unassigned. 1 alarm is deleted." (S6-2). */
export function deleteFleetText(ships: number, alarms: number): string {
  const parts: string[] = [];
  if (ships > 0) parts.push(`${ships} ${ships === 1 ? 'ship moves' : 'ships move'} to Unassigned.`);
  if (alarms > 0) parts.push(`${alarms} ${alarms === 1 ? 'alarm is' : 'alarms are'} deleted.`);
  return parts.join(' ');
}
