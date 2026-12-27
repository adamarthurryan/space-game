/**
 * Stage 6's rules (S15-11 in planning/sprint-15.md), and `ruleText`, the log line of an event for
 * the developer view. One table per file, each with its odds and thresholds as named constants:
 * `impacts.ts` (S15-28), `tides.ts` (S16c-6), `interior.ts` (S15-25, S15-29), `water.ts`
 * (S15-26) and `ice.ts` (S15-31). Life (S16c-34) isn't a table: `life.ts` reads the finished log. The small bodies' one-shot pass (S15-30) is `../smallBodies.ts`.
 */

import type { Rule } from '../rule';
import { SMALL_BODY_TEXT } from '../smallBodies';
import { ICE_RULES } from './ice';
import { IMPACT_RULES } from './impacts';
import { INTERIOR_RULES } from './interior';
import { LIFE_TEXT } from './life';
import { TIDE_RULES } from './tides';
import { WATER_RULES } from './water';

/**
 * Every rule, in the order they are tried at each step: impacts first (they may melt a body), then
 * a resonant chain's break (S16c-6), the interior, the water, and last the ice the present
 * day leaves (S15-31), which reads what the others did at the last step.
 */
export const RULES: readonly Rule[] = [
  ...IMPACT_RULES,
  ...TIDE_RULES,
  ...INTERIOR_RULES,
  ...WATER_RULES,
  ...ICE_RULES,
];

/**
 * The entry that logs, at the star's age, what the processes changed steadily without crossing a
 * threshold, so that a body's entries replay to its last state (S15-10).
 */
export const DRIFT_EVENT = 'present-day';

/** The log lines of the processes' thresholds (S15-9), by id (`evolution/processes.ts`). */
export const THRESHOLD_TEXT: Readonly<Record<string, string>> = {
  [DRIFT_EVENT]: 'Slow changes up to the present day',
  'volcanism-began': 'Volcanoes became active',
  'volcanism-ended': 'The volcanoes fell silent',
  'envelope-lost': 'The young star stripped away the hydrogen envelope',
  'runaway-greenhouse': 'The oceans boiled in a runaway greenhouse',
  'water-froze': 'The surface water froze',
  'water-thawed': 'The surface ice melted into seas',
  'water-condensed': 'Steam condensed into seas',
  'water-boiled': 'The surface water boiled',
  'ice-to-vapour': 'With too little air for liquid water, the ice turned straight to vapour',
  'water-lost': 'The last of the water escaped to space',
  'ice-gone': 'The last of its ice turned to vapour and escaped to space, leaving bare rock',
  'ocean-under-ice': 'An ocean formed under the ice',
  'ocean-under-ice-froze': 'The ocean under the ice froze solid',
  'air-gathered': 'An atmosphere gathered',
  'air-lost': 'The last of the atmosphere was lost',
  'surface-melted': 'The surface grew hot enough to melt into lava',
  'surface-set': 'The lava surface cooled and set into rock',
  separated: 'Its rock sank through its melted ice, leaving a rocky core under a mantle of ice',
  'partly-separated': 'Some of its rock sank through its melted ice',
  'field-began': 'Its stirring core made a magnetic field',
  'field-died': 'Its core stopped stirring, and its magnetic field died',
};

/** The dated episodes and a stripped mantle (S16c-23, S16c-29), logged by `episodes.ts`. */
export const EPISODE_TEXT: Readonly<Record<string, string>> = {
  'snowball-began': 'Its seas froze over from pole to pole in a snowball',
  'snowball-ended': "The volcanoes' carbon dioxide thawed the snowball",
  'froze-over': 'Its seas froze over for good, with no volcanoes to thaw them',
  'overturn-began': 'Its whole surface began to founder and turn over',
  'overturn-ended': 'The overturn ended, leaving new ground everywhere',
  'mantle-stripped': 'Bare new ground set over what was left of its mantle',
};

/**
 * An evolved star's events (S16b-13, S16b-14, S16b-62 in planning/sprint-16b.md), logged by
 * `evolve.ts`: what it swallowed, its own track, and what its swelling did to each planet and large
 * moon. `historyText.ts` adds their numbers.
 */
export const LATE_TEXT: Readonly<Record<string, string>> = {
  swallowed: 'The swelling red giant drew it in and swallowed it',
  'swallowed-with-planet': 'Swallowed by the red giant with its planet',
  'left-main-sequence':
    'It ran out of hydrogen in its core and left the main sequence, swelling into a subgiant',
  'giant-branch': 'It began to climb the giant branch as a red giant',
  'star-swollen': 'It has swollen and brightened',
  'star-swelling': "The swelling star's light on it grew",
};

/** Rings' events (S16b-21), logged by `rings.ts`. */
export const RING_TEXT: Readonly<Record<string, string>> = {
  'rings-formed': 'A moon that came too close was torn apart into rings',
  'ring-ice-lost': 'Its rings grew too warm to keep their ice',
};

/** The log line of a stage 6 event (a rule's or a threshold's id); the id itself if unknown. */
export function ruleText(event: string): string {
  return (
    RULES.find((r) => r.id === event)?.log ??
    THRESHOLD_TEXT[event] ??
    EPISODE_TEXT[event] ??
    LIFE_TEXT[event] ??
    LATE_TEXT[event] ??
    RING_TEXT[event] ??
    SMALL_BODY_TEXT[event] ??
    event
  );
}
