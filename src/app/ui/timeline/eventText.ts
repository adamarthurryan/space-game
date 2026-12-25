/** Hover texts for the timeline strip (decision S5-8 in planning/archive/sprint-5.md). */

import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import type { BodySystem } from '../../../model/system/body';
import { eventLabel, isBurnEvent, type UpcomingEvent } from '../../../model/sim/upcoming';
import { AUTO_UNITS, formatCountdown, formatDate, formatSpeed, type UnitPrefs } from '../format';

/**
 * A burn's end in an event list (S11-24 in planning/archive/sprint-11.md): "Burn start · node 2 · 4 min"
 * (with its duration, when it has one), "Burn end · node 2".
 */
export function burnLabel(
  end: 'start' | 'end',
  nodeNumber: number | undefined,
  duration?: number,
): string {
  const parts = [`Burn ${end}`, nodeNumber !== undefined ? `node ${nodeNumber}` : 'node'];
  if (end === 'start' && duration !== undefined && duration > 0) {
    parts.push(formatCountdown(duration));
  }
  return parts.join(' · ');
}

/** An upcoming event's name in a list: a burn's with its duration (S11-24), else `eventLabel`. */
export function eventListLabel(sys: BodySystem, e: UpcomingEvent): string {
  if (!isBurnEvent(e) || !e.enabled) return eventLabel(sys, e);
  const duration =
    e.burnStart !== undefined && e.burnEnd !== undefined ? e.burnEnd - e.burnStart : undefined;
  return burnLabel(e.kind === 'burn-start' ? 'start' : 'end', e.nodeNumber, duration);
}

/**
 * "Burn start · node 1 · 4 min · 2031-04-02 06:12:00 · in 3 h 12 min · Δv 3.13 km/s", "Moon SOI
 * entry · … · in 3 d 4 h".
 */
export function eventTooltip(
  sys: BodySystem,
  e: UpcomingEvent,
  now: number,
  u: UnitPrefs = AUTO_UNITS,
): string {
  const date = formatDate(calendarFromJd(jdFromSimTime(sys.epochJd, e.t)));
  // A running rendezvous (S12-28) reads when it ends.
  const when =
    e.t <= now && e.tEnd !== undefined
      ? `ends in ${formatCountdown(e.tEnd - now)}`
      : `in ${formatCountdown(e.t - now)}`;
  const parts = [eventListLabel(sys, e), date, when];
  if (isBurnEvent(e) && e.enabled && e.dvApplied !== undefined) {
    parts.push(`Δv ${formatSpeed(e.dvApplied, u)}`);
  }
  return parts.join(' · ');
}
