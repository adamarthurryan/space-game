/**
 * The generator's history in words, for the developer view (S15-37 in planning/sprint-15.md): an
 * entry's time ("1.2 Gyr"), its line, and the values it changed. Stage 6's lines are the rules'
 * own (`ruleText`, S15-11); stages 1 to 5 log plain data (S13-6), put into words here. Pure.
 */

import type { HistoryEntry } from '../../model/system/record';
import { ruleText } from '../../generation/systems/types';
import type { BodyId } from '../../model/system/body';
import { formatPressure, formatTemperature } from './format';
import { GAS_NAME } from './panels/worldText';

type Stage = HistoryEntry['stage'];
type Data = NonNullable<HistoryEntry['data']>;

/** A body's name by its ID; a body removed during generation has none in the system. */
export type NameOf = (id: BodyId) => string | undefined;

/** The event ids stages 1 to 5 log, by stage: `historyText.test.ts` checks the generator's source against it. */
export const STAGE_EVENTS = {
  cloud: ['collapsed', 'formed'],
  disk: ['disk-formed', 'truncated', 'gas-dispersed'],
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
    'held',
    'companion-ejected',
    'kozai',
    'kozai-ejected',
  ],
  bombardment: [
    'water-delivered',
    'large-impact',
    'formed',
    'captured',
    'giant-impact',
    'instability',
    'basins-kept',
    'implanted',
    'scattered-out',
    'scattered',
    'truncated',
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
const earthMasses = (m: number) =>
  `${m >= 100 ? m.toFixed(0) : m > 0 && m < 1e-3 ? m.toExponential(2) : m.toPrecision(3)} M⊕`;
const degrees = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1)}°`;
const percent = (share: number) => `${(100 * share).toPrecision(2)}%`;

/** What a giant impact left (S16c-29), at the end of its line. */
const OUTCOME_TEXT: Readonly<Record<string, string>> = {
  'stripped-mantle': ', stripping away much of its mantle',
  'two-faced': ', leaving one side with a thinner crust',
  'knocked-over': ', leaving it spinning about a new axis',
};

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
    case 'cloud/formed':
      return `A companion star formed with it, a ${str(d, 'type')} star of ${num(d, 'mass').toFixed(3)} M☉ at ${au(num(d, 'a'))}`;
    case 'disk/truncated':
      return `The companion's pull cut the disk short at ${au(num(d, 'limit'))}, not ${au(num(d, 'removed'))}`;
    case 'bombardment/truncated':
      return str(d, 'what') === 'comets'
        ? `The companion's pull kept comets within ${au(num(d, 'limit'))}`
        : `The companion's pull cut the outer belt short at ${au(num(d, 'limit'))}`;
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
    case 'migration/held':
      return d?.['aFrom'] !== undefined
        ? `The companion's pull held it in from ${au(num(d, 'aFrom'))} to ${au(num(d, 'aTo'))}`
        : `The companion's pull calmed its orbit from e ${num(d, 'eFrom').toFixed(3)} to ${num(d, 'eTo').toFixed(3)}`;
    case 'migration/companion-ejected':
      return `The companion threw it out of the system from ${au(num(d, 'a'))}`;
    case 'migration/kozai':
      return `The companion stretched its orbit (the Kozai effect) from e ${num(d, 'eFrom').toFixed(3)} to ${num(d, 'eTo').toFixed(3)}, i ${degrees(num(d, 'iFrom'))} to ${degrees(num(d, 'iTo'))}`;
    case 'migration/kozai-ejected':
      return `The companion stretched its orbit (the Kozai effect) until it was thrown out of the system`;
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
    case 'bombardment/giant-impact': {
      if (d?.['planet'] !== undefined) return `A giant impact threw it off ${name('planet')}`;
      const by = `A body with ${percent(num(d, 'share'))} of its mass struck it`;
      const moon = d?.['moon'] !== undefined ? ` and threw off ${name('moon')}` : '';
      return `${by}${moon}${OUTCOME_TEXT[str(d, 'outcome')] ?? ''}`;
    }
    case 'bombardment/instability':
      return `The giants' orbits went unstable and sent in a late rain of comets, ${bombarded(num(d, 'basins'))}`;
    case 'bombardment/basins-kept':
      return `Its crust could hold craters from here on: ${count(num(d, 'basins'), 'basin')} of 300 km or more formed since`;
    case 'bombardment/implanted':
      return `A giant's migration carried it in from ${au(num(d, 'from'))}`;
    case 'bombardment/scattered-out':
      return `It was scattered out to the belt from ${au(num(d, 'from'))}`;
    case 'bombardment/scattered':
      return `It was scattered onto its present orbit, ${au(num(d, 'a'))}`;
    default:
      return null;
  }
}

/** L☉ and R☉ to three figures ("0.98", "42.1", "1520"). */
const three = (x: number) => (x >= 100 ? x.toFixed(0) : x.toPrecision(3));

/** An evolved star's lines with their numbers (S16b-62), or null for any other event. */
function lateLine(entry: HistoryEntry): string | null {
  const d = entry.data;
  if (!d) return null;
  const has = (key: string) => typeof d[key] === 'number';
  switch (entry.event) {
    case 'left-main-sequence':
    case 'giant-branch':
      return `${ruleText(entry.event)}, at ${three(num(d, 'luminosity'))} L☉ and ${three(num(d, 'radius'))} R☉`;
    case 'star-swollen': {
      const lost = has('massLost') ? `, and lost ${percent(num(d, 'massLost'))} of its mass` : '';
      return `It has swollen from ${three(num(d, 'radiusFrom'))} to ${three(num(d, 'radiusTo'))} R☉, brightened from ${three(num(d, 'luminosityFrom'))} to ${three(num(d, 'luminosityTo'))} L☉${lost}`;
    }
    case 'star-swelling': {
      const [from, to] = [num(d, 'temperatureFrom'), num(d, 'temperatureTo')];
      const [was, is] = [formatTemperature(from), formatTemperature(to)];
      const heat =
        was === is ? '' : `, ${to > from ? 'and it warmed' : 'yet it cooled'} from ${was} to ${is}`;
      const orbit = has('aFrom')
        ? `; as the star lost mass, its orbit widened from ${au(num(d, 'aFrom'))} to ${au(num(d, 'aTo'))}`
        : '';
      return `The swelling star's light on it grew from ${three(num(d, 'lightFrom'))} to ${three(num(d, 'lightTo'))} times Earth's${heat}${orbit}`;
    }
    default:
      return null;
  }
}

/** "1 basin", "48 basins". */
const count = (n: number, noun: string) =>
  `${Math.round(n)} ${noun}${Math.round(n) === 1 ? '' : 's'}`;

/** How hard a spike hit, against the Moon's own basins (S16c-40): about 50. */
const bombarded = (basins: number) =>
  basins < 0.5
    ? 'too few to notice'
    : `enough for ${count(basins, 'basin')} on a Moon like Earth's`;

/** What a great impact did to the seas (S16c-30), at the end of its line. */
const SEAS_TEXT: Readonly<Record<string, string>> = {
  boiled: ', and its heat boiled the seas away for a few thousand years',
  scalded: ', and its heat boiled off the top of the seas',
};

/** What ended life at the surface (S16c-34), by the entry's `cause`. */
const ENDED_BY: Readonly<Record<string, string>> = {
  heat: 'as its seas grew too hot',
  boiled: 'as its seas boiled',
  froze: 'as its seas froze over',
  dried: 'with its seas',
  impact: 'as a great impact boiled its seas',
};
/** …what set off an extinction (S16c-30)… */
const SET_BACK_BY: Readonly<Record<string, string>> = {
  snowball: 'The seas freezing over',
  temperature: 'A swift change of climate',
  impact: 'A great impact',
};
/** …and what it delayed, by the life there was; after the last stage, nothing. */
const DELAYED: Readonly<Record<string, string>> = {
  simple: ', delaying life that makes oxygen',
  'oxygen-making': ', delaying complex life',
  complex: ', delaying sentient life',
};

/** The lines of life's end and its extinctions, or null for any other event. */
function lifeLine({ event, data }: HistoryEntry): string | null {
  const cause = str(data, 'cause');
  if (event === 'life-ended' && ENDED_BY[cause]) {
    return `Life on the surface died out ${ENDED_BY[cause]}`;
  }
  if (event === 'life-reset' && SET_BACK_BY[cause]) {
    return `${SET_BACK_BY[cause]} set off a mass extinction${DELAYED[str(data, 'life')] ?? ''}`;
  }
  return null;
}

/** An entry's line: stage 6's from its rule (`ruleText`), the others' from their data. */
export function entryLine(entry: HistoryEntry, nameOf: NameOf): string {
  if (entry.stage === 'evolution') {
    // An applied impact's line gives its crater, as stage 5's drawn one did (`historyEntries`).
    const crater = num(entry.data, 'craterKm');
    if (entry.event === 'large-impact' && Number.isFinite(crater)) {
      const seas = SEAS_TEXT[str(entry.data, 'seas')] ?? '';
      return `${ruleText(entry.event)} ${crater.toFixed(0)} km across${seas}`;
    }
    // Rings are a torn moon's (the rule's line) or debris (S16b-21).
    if (entry.event === 'rings-formed' && str(entry.data, 'origin') === 'debris') {
      return 'Debris thrown up round it settled into rings';
    }
    return lateLine(entry) ?? lifeLine(entry) ?? ruleText(entry.event);
  }
  return stageLine(entry.stage, entry.event, entry.data, nameOf) ?? entry.event;
}

/** Whether an entry has a line of its own (not its bare event id). */
export const hasLine = (entry: HistoryEntry, nameOf: NameOf = () => undefined) =>
  entry.stage === 'evolution'
    ? ruleText(entry.event) !== entry.event
    : stageLine(entry.stage, entry.event, entry.data, nameOf) !== null;

/**
 * The entries a history shows, oldest first (S15-37). Each stage appends its own entries, so stage
 * 6's start again from the body's forming: they are put in order of time, stably, so entries of
 * one date keep the generator's order. A large impact is logged twice, drawn by stage 5 and applied
 * by stage 6 (with what it changed): only the applied one is shown, matched by date and crater.
 * The generator's data is unchanged.
 */
export function historyEntries(entries: readonly HistoryEntry[]): HistoryEntry[] {
  const impact = (e: HistoryEntry) => `${e.time}/${num(e.data, 'craterKm')}`;
  const applied = new Set(
    entries.filter((e) => e.stage === 'evolution' && e.event === 'large-impact').map(impact),
  );
  return entries
    .filter(
      (e) => !(e.stage === 'bombardment' && e.event === 'large-impact' && applied.has(impact(e))),
    )
    .sort((p, q) => p.time - q.time);
}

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
  water: (v) => ((v as number) > 0 ? `water ${(v as number).toPrecision(2)} oceans` : 'water none'),
  waterState: (v) => `water ${String(v)}`,
  wetYears: (v) => `wet for ${timeText(v as number)}`,
  driedAt: (v) => `dried at ${timeText(v as number)}`,
  subsurfaceOcean: (v) => `ocean under ice ${yesNo(v)}`,
  oceanSince: (v) => `ocean since ${timeText(v as number)}`,
  oxidising: (v) => `oxidising ${yesNo(v)}`,
  airless: (v) => `airless ${yesNo(v)}`,
  envelope: (v) => ((v as number) > 0 ? `envelope ${percent(v as number)}` : 'envelope none'),
  surfaceTemperature: (v) => formatTemperature(v as number),
  runaway: (v) => `runaway greenhouse ${yesNo(v)}`,
  life: (v) => `life ${String(v)}`,
  lifeUnderIce: (v) => `life under ice ${String(v)}`,
  lifeEnded: (v) => `life ended ${timeText(v as number)}`,
  lifeResets: (v) => count(v as number, 'mass extinction'),
  oxygenLostAt: () => 'oxygen fading',
  impactsApplied: (v) => `largest basins ${String(v)}`,
  craters: (v) => `${((v as number) * 1e6).toPrecision(2)} craters of 1 km or more per million km²`,
  shownCraters: (v) => `${(v as number).toPrecision(2)} craters per km² not buried`,
  bareCraters: (v) => `${(v as number).toPrecision(2)} craters per km² clear of lava`,
  clearedAt: (v) => `basins since ${timeText(v as number)}`,
  field: (v) => `magnetic field ${yesNo(v)}`,
  fieldEnded: (v) => `field died ${timeText(v as number)}`,
  snowballs: (v) => `snowball ${String(v)}`,
  overturns: (v) => `overturn ${String(v)}`,
  floodBasalt: (v) => `flood lavas erupting ${yesNo(v)}`,
  plumes: (v) => `plumes ${yesNo(v)}`,
  polarIce: (v) => `polar ice ${yesNo(v)}`,
  groundIce: (v) => `ground ice ${yesNo(v)}`,
  layering: (v) => (v === 'mixed' ? 'rock and ice mixed' : `${String(v)} layering`),
  renewedAt: (v) => `surface renewed ${timeText(v as number)}`,
  lost: (v) => {
    const lost = Object.values(v as Record<string, number>).reduce((a, b) => a + b, 0);
    return `lost to space ${earthMasses(lost)} in all`;
  },
};

/** Stage 6 entries' data (S15-28, S15-30). */
const DATA_TEXT: Readonly<Record<string, (v: number | string) => string>> = {
  craterKm: (v) => `crater ${Number(v).toFixed(0)} km`,
  hotWater: () => 'hot water',
  mass: (v) => `mass ${earthMasses(Number(v))}`,
  temperature: (v) => formatTemperature(Number(v)),
  composition: (v) => `of ${v}`,
  years: (v) => `after ${timeText(Number(v))}`,
  stripped: (v) => `${percent(Number(v))} of its rock and water lost`,
  warmed: (v) => `warmed by ${Number(v).toFixed(0)} K`,
  tidalHeat: (v) => `tidal heat ${Number(v).toPrecision(2)} × Earth`,
};

/**
 * The changed values each stage 6 event's line already says, left out of its small text (a
 * thawing's "water liquid", a new volcano's "volcanic yes"). By event id, as the rules log them.
 */
const SAID: Readonly<Record<string, readonly string[]>> = {
  'large-impact': ['impactsApplied', 'craterKm', 'seas'],
  // Only for working out the basins.
  'present-day': ['shownCraters', 'bareCraters'],
  'volcanism-began': ['volcanic', 'volcanicStart'],
  'volcanism-ended': ['volcanic'],
  'water-lost': ['water', 'waterState'],
  'ice-gone': ['water', 'waterState'],
  'water-boiled': ['waterState'],
  'ice-to-vapour': ['waterState'],
  'water-thawed': ['waterState'],
  'water-froze': ['waterState'],
  'water-condensed': ['waterState'],
  'runaway-greenhouse': ['runaway', 'waterState'],
  'ocean-under-ice': ['subsurfaceOcean'],
  'ocean-under-ice-froze': ['subsurfaceOcean'],
  'air-gathered': ['airless'],
  'air-lost': ['airless'],
  'melted-partly': ['melt'],
  'melted-through': ['melt'],
  // When each will end is the generator's own, and what is new ground says nothing more here.
  'snowball-began': ['waterState', 'snowballSince', 'snowballUntil'],
  'snowball-ended': ['waterState', 'snowballSince', 'snowballUntil'],
  'froze-over': ['waterState'],
  'overturn-began': ['overturnUntil'],
  'overturn-ended': ['overturnUntil'],
  'mantle-stripped': ['clearedAt', 'renewedAt', 'craters', 'shownCraters', 'bareCraters', 'lost'],
  'field-began': ['field'],
  'field-died': ['field', 'fieldEnded'],
  'polar-ice': ['polarIce'],
  'ground-ice': ['groundIce'],
  separated: ['layering'],
  'partly-separated': ['layering'],
  'plates-began': ['tectonics'],
  'plates-stopped': ['tectonics'],
  'simple-life': ['life'],
  'oxygen-life': ['life'],
  'complex-life': ['life'],
  'sentient-life': ['life'],
  'life-reset': ['life', 'cause'],
  'life-ended': ['life', 'lifeEnded', 'cause'],
  'life-went-under': ['life', 'lifeEnded', 'lifeUnderIce'],
  'life-surfaced': ['life', 'lifeUnderIce'],
  'life-under-ice': ['lifeUnderIce'],
  'complex-under-ice': ['lifeUnderIce'],
  'sentient-under-ice': ['lifeUnderIce'],
  'life-under-ice-ended': ['lifeUnderIce'],
  'life-under-hydrogen': ['lifeUnderIce'],
  'complex-under-hydrogen': ['lifeUnderIce'],
  'sentient-under-hydrogen': ['lifeUnderIce'],
  'life-under-hydrogen-ended': ['lifeUnderIce'],
  'life-uncovered': ['life', 'lifeUnderIce'],
  'oxidising-by-life': ['oxidising'],
  'oxidising-water': ['oxidising'],
  'envelope-lost': ['envelope'],
  'rings-formed': ['origin'],
  'left-main-sequence': ['luminosity', 'radius'],
  'giant-branch': ['luminosity', 'radius'],
  'star-swollen': ['luminosityFrom', 'luminosityTo', 'radiusFrom', 'radiusTo', 'massLost'],
  'star-swelling': ['lightFrom', 'lightTo', 'temperatureFrom', 'temperatureTo', 'aFrom', 'aTo'],
};

/**
 * The values a stage 6 entry changed and its data, in small words: "heat 0.82 × Earth · volcanic
 * yes · carbon dioxide 50.2 bar". Empty for the other stages, whose lines hold their numbers.
 */
export function changesText(entry: HistoryEntry): string {
  if (entry.stage !== 'evolution') return '';
  const said = new Set(SAID[entry.event] ?? []);
  const parts: string[] = [];
  const changes: Record<string, unknown> = { ...entry.changes };
  // Water's amount and state read as one value: "water 1.2 oceans, liquid", or "water none".
  if (typeof changes['water'] === 'number' && changes['waterState'] !== undefined) {
    if (changes['water'] === 0 || changes['waterState'] === 'none') delete changes['waterState'];
    else if (!said.has('water') && !said.has('waterState')) {
      changes['water'] =
        `${VALUE_TEXT['water']!(changes['water'])}, ${String(changes['waterState'])}`;
      delete changes['waterState'];
    }
  }
  for (const [key, value] of Object.entries(changes)) {
    if (said.has(key)) continue;
    if (typeof value === 'string' && key === 'water') {
      parts.push(value);
    } else if (key === 'air') {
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
    if (said.has(key)) continue;
    parts.push(DATA_TEXT[key]?.(value) ?? `${key} ${String(value)}`);
  }
  // No part twice (two values may read alike).
  return [...new Set(parts)].join(' · ');
}
