/**
 * Texts of the save list (S10-15 in planning/archive/sprint-10.md): the sim date, the saved-at time
 * relative to now, the scenario, and Save as's default name.
 */

import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import type { ScenarioParams } from '../../../generation/scenarios/scenario';
import { formatDate } from '../format';

/** The sim date to the minute: `2030-03-14 08:12`. */
export function saveSimDate(epochJd: number, simT: number): string {
  return formatDate(calendarFromJd(jdFromSimTime(epochJd, simT))).slice(0, -3);
}

/** How long ago an ISO wall time was: "just now", "3 min ago", "5 h ago", "2 d ago". */
export function savedAgo(iso: string, nowMs: number): string {
  const s = (nowMs - Date.parse(iso)) / 1000;
  if (!Number.isFinite(s)) return '';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
}

/** The scenario's name in the list. */
export function scenarioName(kind: ScenarioParams['kind']): string {
  return kind === 'sandbox' ? 'Sandbox' : kind === 'stress' ? 'Stress test' : 'Generated';
}

/** The top bar's title: the scenario, or a generated system's star (S13-27). */
export function scenarioTitle(kind: ScenarioParams['kind'], starName?: string): string {
  return kind === 'generated' && starName ? starName : scenarioName(kind);
}

/**
 * Save as's default name: the scenario, or a generated system's star, and the sim date,
 * "Sandbox 2030-03-14" (S10-15), "Tavira 2030-03-14".
 */
export function defaultSaveName(
  kind: ScenarioParams['kind'],
  epochJd: number,
  t: number,
  starName?: string,
): string {
  return `${scenarioTitle(kind, starName)} ${saveSimDate(epochJd, t).slice(0, 10)}`;
}

/**
 * A random seed for the generated-system form (S13-27): up to nine digits, from `random` (in
 * app/, where randomness is allowed; `Math.random` in the form).
 */
export function randomSeed(random: () => number): string {
  return String(Math.floor(random() * 1e9));
}

/** Downloads a blob under a file name. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
