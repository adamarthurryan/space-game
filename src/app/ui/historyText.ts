/**
 * The generator's history in words, for the developer view (S15-37 in planning/sprint-15.md): an
 * entry's time ("1.2 Gyr"), its line, and the values it changed. Stage 6's lines are the rules'
 * own (`ruleText`, S15-11); stages 1 to 5 log plain data (S13-6), put into words here. Pure.
 */

import { ruleText, type HistoryEntry } from '../../generation/systems/types';
import type { BodyId } from '../../model/system/body';
import { formatPressure, formatTemperature } from './format';
import { GAS_NAME } from './panels/worldText';

type Stage = HistoryEntry['stage'];
type Data = NonNullable<HistoryEntry['data']>;

/** A body's name by its ID; a body removed during generation has none in the system. */
export type NameOf = (id: BodyId) => string | undefined;

/** The event ids stages 1 to 5 log, by stage: `historyText.test.ts` checks the generator's source against it. */
export const STAGE_EVENTS = {
  cloud: ['collapsed'],
  disk: ['disk-formed', 'gas-dispersed'],
  cores: ['formed', 'kept-envelope', 'became-gas-giant', 'became-ice-giant'],
  migration: [
    'ejected',
    'collided',
    'absorbed',
    'migrated',
    'scattered',
    'stirred',
    'tacked',
    'rounded',
  ],
  bombardment: [
    'water-delivered',
    'large-impact',
    'formed',
    'captured',
    'giant-impact',
    'implanted',
    'scattered',
  ],
} as const satisfies Record<Exclude<Stage, 'evolution'>, readonly string[]>;

/** "0 yr", "850 yr", "12 kyr", "3.4 Myr", "450 Myr", "1.2 Gyr": one decimal under 10 of a unit. */
export function timeText(years: number): string {
  const units: [number, string][] = [
    [1e9, 'Gyr'],
    [1e6, 'Myr'],
    [1e3, 'kyr'],
  ];
  for (const [size, unit] of units) {
    const x = years / size;
    // The unit is chosen from the value as rounded, so 999.96 Myr is 1.0 Gyr.
    const rounded = Number(x.toFixed(1));
    if (rounded >= 1) return `${rounded < 10 ? x.toFixed(1) : x.toFixed(0)} ${unit}`;
  }
  return `${Math.round(Math.max(years, 0))} yr`;
}

const num = (d: Data | undefined, key: string): number => {
  const v = d?.[key];
  return typeof v === 'number' ? v : NaN;
};
const str = (d: Data | undefined, key: string): string => {
  const v = d?.[key];
  return typeof v === 'string' ? v : '';
};

/** AU to about three figures. */
const au = (x: number) => `${x < 0.1 ? x.toFixed(3) : x.toFixed(2)} AU`;
/** Earth masses to three figures, whole from 100. */
const earthMasses = (m: number) => `${m >= 100 ? m.toFixed(0) : m.toPrecision(3)} M⊕`;
const degrees = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1)}°`;
const percent = (share: number) => `${(100 * share).toPrecision(2)}%`;

/** A line for an entry of stages 1 to 5, or null for an event this module doesn't know. */
function stageLine(
  stage: Stage,
  event: string,
  d: Data | undefined,
  nameOf: NameOf,
): string | null {
  const name = (key: string) => nameOf(str(d, key)) ?? 'another planet';
  switch (`${stage}/${event}`) {
    case 'cloud/collapsed':
      return `The cloud collapsed into a ${str(d, 'type')} star of ${num(d, 'mass').toFixed(3)} M☉`;
    case 'disk/disk-formed':
      return `A disk of gas and dust formed round the star, ${num(d, 'mass').toPrecision(2)} M☉`;
    case 'disk/gas-dispersed':
      return "The disk's gas dispersed";
    case 'cores/formed':
      return `A core formed at ${au(num(d, 'a'))}, ${earthMasses(num(d, 'mass'))} of solids`;
    case 'cores/kept-envelope':
      return `It kept a thin hydrogen envelope, ${percent(num(d, 'envelope'))} of its mass`;
    case 'cores/became-gas-giant':
      return `It gathered gas into a gas giant of ${earthMasses(num(d, 'mass'))}`;
    case 'cores/became-ice-giant':
      return `It gathered gas into an ice giant of ${earthMasses(num(d, 'mass'))}`;
    case 'migration/ejected':
      return `${name('by')} threw it out of the system`;
    case 'migration/collided':
      return `It collided with ${name('by')} and was absorbed`;
    case 'migration/absorbed':
      return `It absorbed ${name('body')}, ${earthMasses(num(d, 'mass'))}`;
    case 'migration/migrated':
      return `It migrated from ${au(num(d, 'from'))} to ${au(num(d, 'to'))}`;
    case 'migration/scattered':
      return `It was pushed out from ${au(num(d, 'from'))} to ${au(num(d, 'to'))}`;
    case 'migration/stirred':
      return `A moving giant stirred its orbit to e ${num(d, 'e').toFixed(3)}, i ${degrees(num(d, 'i'))}`;
    case 'migration/tacked':
      return `It turned back outward at ${au(num(d, 'turn'))} (the grand tack)`;
    case 'migration/rounded':
      return `The star's tides rounded its orbit from e ${num(d, 'from').toFixed(3)} to ${num(d, 'to').toFixed(3)}`;
    case 'bombardment/water-delivered':
      return `Asteroids and comets brought water, ${earthMasses(num(d, 'mass'))}`;
    case 'bombardment/large-impact':
      return `A large impact left a crater ${num(d, 'craterKm').toFixed(0)} km across`;
    case 'bombardment/formed':
      // A moon formed in its planet's disk, or a small body in the star's.
      return d?.['planet'] !== undefined
        ? `It formed in the disk round ${name('planet')}`
        : `It formed at ${au(num(d, 'a'))}`;
    case 'bombardment/captured':
      return `${name('planet')} captured it`;
    case 'bombardment/giant-impact':
      return d?.['moon'] !== undefined
        ? `A giant impact threw off ${name('moon')}`
        : `A giant impact threw it off ${name('planet')}`;
    case 'bombardment/implanted':
      return `A giant's migration carried it in from ${au(num(d, 'from'))}`;
    case 'bombardment/scattered':
      return `It was scattered onto its present orbit, ${au(num(d, 'a'))}`;
    default:
      return null;
  }
}

/** An entry's line: stage 6's from its rule (`ruleText`), the others' from their data. */
export function entryLine(entry: HistoryEntry, nameOf: NameOf): string {
  if (entry.stage === 'evolution') return ruleText(entry.event);
  return stageLine(entry.stage, entry.event, entry.data, nameOf) ?? entry.event;
}

/** Whether an entry has a line of its own (not its bare event id). */
export const hasLine = (entry: HistoryEntry, nameOf: NameOf = () => undefined) =>
  entry.stage === 'evolution'
    ? ruleText(entry.event) !== entry.event
    : stageLine(entry.stage, entry.event, entry.data, nameOf) !== null;

const yesNo = (v: unknown) => (v ? 'yes' : 'no');

/** How stage 6's values read, by name (`BodyStateValues`). Unknown ones are shown as they are. */
const VALUE_TEXT: Readonly<Record<string, (v: unknown) => string>> = {
  melt: (v) => `melt ${v === 'full' ? 'through' : String(v)}`,
  meltTime: (v) => `melted at ${timeText(v as number)}`,
  heat: (v) => `heat ${(v as number).toPrecision(2)} × Earth`,
  volcanic: (v) => `volcanic ${yesNo(v)}`,
  volcanicStart: (v) => `volcanoes from ${timeText(v as number)}`,
  volcanicEnd: (v) => `volcanoes until ${timeText(v as number)}`,
  tectonics: (v) => (v === 'plate' ? 'plate tectonics' : 'stagnant lid'),
  water: (v) => `water ${(v as number).toPrecision(2)} oceans`,
  waterState: (v) => `water ${String(v)}`,
  wetYears: (v) => `wet for ${timeText(v as number)}`,
  driedAt: (v) => `dried at ${timeText(v as number)}`,
  subsurfaceOcean: (v) => `ocean under ice ${yesNo(v)}`,
  oceanSince: (v) => `ocean since ${timeText(v as number)}`,
  oxidising: (v) => `oxidising ${yesNo(v)}`,
  airless: (v) => `airless ${yesNo(v)}`,
  envelope: (v) => `envelope ${percent(v as number)}`,
  surfaceTemperature: (v) => formatTemperature(v as number),
  runaway: (v) => `runaway greenhouse ${yesNo(v)}`,
  life: (v) => `life ${String(v)}`,
  lifeUnderIce: (v) => `life under ice ${yesNo(v)}`,
  lifeEnded: (v) => `life ended ${timeText(v as number)}`,
  impactsApplied: (v) => `impacts ${String(v)}`,
  polarIce: (v) => `polar ice ${yesNo(v)}`,
  groundIce: (v) => `ground ice ${yesNo(v)}`,
};

/** Stage 6 entries' data (S15-28, S15-30). */
const DATA_TEXT: Readonly<Record<string, (v: number | string) => string>> = {
  craterKm: (v) => `crater ${Number(v).toFixed(0)} km`,
  hotWater: () => 'hot water',
  mass: (v) => earthMasses(Number(v)),
};

/**
 * The values a stage 6 entry changed and its data, in small words: "heat 0.82 × Earth · volcanic
 * yes · carbon dioxide 50.2 bar". Empty for the other stages, whose lines hold their numbers.
 */
export function changesText(entry: HistoryEntry): string {
  if (entry.stage !== 'evolution') return '';
  const parts: string[] = [];
  for (const [key, value] of Object.entries(entry.changes ?? {})) {
    if (key === 'air') {
      for (const [gas, bar] of Object.entries(value as Record<string, number>)) {
        parts.push(`${GAS_NAME[gas as keyof typeof GAS_NAME] ?? gas} ${formatPressure(bar)}`);
      }
    } else if (value === undefined) {
      parts.push(`${key} cleared`);
    } else {
      parts.push(VALUE_TEXT[key]?.(value) ?? `${key} ${String(value)}`);
    }
  }
  for (const [key, value] of Object.entries(entry.data ?? {})) {
    parts.push(DATA_TEXT[key]?.(value) ?? `${key} ${String(value)}`);
  }
  return parts.join(' · ');
}
