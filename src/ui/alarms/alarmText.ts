/**
 * Texts for alarms in the lists and the form (S6-21, S6-22 in planning/sprint-6.md). Pure.
 */

import { calendarFromJd, jdFromSimTime } from '../../math/time';
import {
  alarmSchedule,
  type Alarm,
  type AlarmAction,
  type AlarmEventType,
  type AlarmTrigger,
} from '../../sim/alarms';
import { proxName } from '../../sim/proximity';
import { assertNever } from '../../sim/trajectory';
import type { ShipId } from '../../sim/ship';
import type { World } from '../../sim/world';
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

export const ACTION_NAMES: Record<AlarmAction, string> = {
  pause: 'pause',
  'drop-warp': 'drop to ×1',
};

/** "Node", "SOI entry into Moon", "SOI exit from Earth", "Impact on Moon", "At 2030-…". */
export function triggerText(world: World, t: AlarmTrigger): string {
  const body = (id: string | undefined) => (id && world.system.bodies[id]?.name) || id;
  switch (t.kind) {
    case 'plan-item':
      return 'This node';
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

/** "SOI entry into Moon · once · 10 min before · pause". */
export function alarmSummary(world: World, a: Alarm): string {
  const once = a.trigger.kind === 'event-type' && a.trigger.once ? ' · once' : '';
  return `${triggerText(world, a.trigger)}${once} · ${leadText(a.leadTime)} · ${ACTION_NAMES[a.action]}`;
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
