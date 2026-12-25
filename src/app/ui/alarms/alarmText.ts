/**
 * Texts for alarms in the lists and the form (S6-21, S6-22 in planning/archive/sprint-6.md). Pure.
 */

import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import {
  alarmSchedule,
  type Alarm,
  type AlarmEventType,
  type AlarmTrigger,
} from '../../../model/sim/alarms';
import { proxName } from '../../../model/sim/proximity';
import { assertNever } from '../../../model/sim/trajectory';
import type { ShipId } from '../../../model/sim/ship';
import type { World } from '../../../model/sim/world';
import { formatCountdown, formatDate } from '../format';

/** A lead time that reads back as typed: "0 s", "10 min", "1 h 30 min", "2 d 6 h". Exact. */
export function formatLead(s: number): string {
  let left = Math.round(Math.max(s, 0));
  if (left === 0) return '0 s';
  const parts: string[] = [];
  for (const [unit, size] of [
    ['d', 86_400],
    ['h', 3600],
    ['min', 60],
    ['s', 1],
  ] as const) {
    const n = Math.floor(left / size);
    if (n > 0) parts.push(`${n} ${unit}`);
    left -= n * size;
  }
  return parts.join(' ');
}

export const EVENT_TYPE_NAMES: Record<AlarmEventType, string> = {
  node: 'Node',
  'soi-change': 'SOI change',
  'soi-enter': 'SOI entry',
  'soi-exit': 'SOI exit',
  impact: 'Impact',
  approach: 'Closest approach',
  rendezvous: 'Rendezvous',
  dock: 'Docking',
};

/**
 * A plan-item trigger (S12-24 in planning/archive/sprint-12.md): "Node 2's burn start", with the node's
 * number in its ship's plan (the alarm's ship, else whichever ship has the node).
 */
export function nodeTriggerText(world: World, shipId: ShipId | null, nodeId: string): string {
  const ships = shipId !== null ? [world.ships[shipId]] : Object.values(world.ships);
  for (const ship of ships) {
    const i = ship?.plan.findIndex((n) => n.id === nodeId) ?? -1;
    if (i >= 0) return `Node ${i + 1}'s burn start`;
  }
  return "The node's burn start";
}

/**
 * "Node 2's burn start", "Node", "SOI entry into Moon", "SOI exit from Earth", "Impact on Moon",
 * "At 2030-…". `shipId` is the alarm's ship, for a node's number.
 */
export function triggerText(world: World, t: AlarmTrigger, shipId: ShipId | null = null): string {
  const body = (id: string | undefined) => (id && world.system.bodies[id]?.name) || id;
  switch (t.kind) {
    case 'plan-item':
      return nodeTriggerText(world, shipId, t.itemId);
    case 'time':
      return `At ${formatDate(calendarFromJd(jdFromSimTime(world.system.epochJd, t.t)))}`;
    case 'event-type': {
      const name = EVENT_TYPE_NAMES[t.type];
      if (t.withRef) return `${name} with ${proxName(world, t.withRef)}`;
      if (!t.targetId) return name;
      const prep =
        t.type === 'soi-enter'
          ? 'into'
          : t.type === 'soi-exit'
            ? 'from'
            : t.type === 'impact'
              ? 'on'
              : 'at';
      return `${name} ${prep} ${body(t.targetId)}`;
    }
    default:
      return assertNever(t);
  }
}

/** "at the event", "10 min before". */
export const leadText = (lead: number): string =>
  lead <= 0 ? 'at the event' : `${formatLead(lead)} before`;

/** "SOI entry into Moon · once · 10 min before". Every alarm drops to ×1 (S10-3). */
export function alarmSummary(world: World, a: Alarm): string {
  const once = a.trigger.kind === 'event-type' && a.trigger.once ? ' · once' : '';
  const shipId = a.scope.kind === 'ship' ? a.scope.shipId : null;
  return `${triggerText(world, a.trigger, shipId)}${once} · ${leadText(a.leadTime)}`;
}

/** "Kestrel", "Haulers (fleet)", "All ships". */
export function scopeText(world: World, a: Alarm): string {
  const { scope } = a;
  switch (scope.kind) {
    case 'ship':
      return world.ships[scope.shipId]?.name ?? scope.shipId;
    case 'fleet':
      return `${world.fleets[scope.fleetId]?.name ?? scope.fleetId} (fleet)`;
    case 'global':
      return 'All ships';
    default:
      return assertNever(scope);
  }
}

/** When the alarm next fires (for one ship, or any): "in 3 d 4 h", or "no occurrence". */
export function nextFireText(world: World, alarmId: string, now: number, shipId?: ShipId): string {
  const next = alarmSchedule(world).find(
    (s) => s.alarmId === alarmId && (shipId === undefined || s.shipId === shipId),
  );
  if (!world.alarms[alarmId]?.enabled) return 'disabled';
  return next ? `in ${formatCountdown(next.fireT - now)}` : 'no occurrence';
}

/** The alarms listed in a ship's inspector: its own, then its fleet's (S6-21). */
export function shipAlarms(world: World, shipId: ShipId): { alarm: Alarm; fleet: boolean }[] {
  const fleetId = world.ships[shipId]?.fleetId ?? null;
  return Object.values(world.alarms)
    .sort((a, b) => a.seq - b.seq)
    .flatMap((a): { alarm: Alarm; fleet: boolean }[] =>
      a.scope.kind === 'ship' && a.scope.shipId === shipId
        ? [{ alarm: a, fleet: false }]
        : a.scope.kind === 'fleet' && a.scope.fleetId === fleetId
          ? [{ alarm: a, fleet: true }]
          : [],
    );
}

/** The alarms of a fleet. */
export function fleetAlarms(world: World, fleetId: string): Alarm[] {
  return Object.values(world.alarms)
    .sort((a, b) => a.seq - b.seq)
    .filter((a) => a.scope.kind === 'fleet' && a.scope.fleetId === fleetId);
}
