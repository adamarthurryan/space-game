/**
 * A body's present-day `world` in words (S15-37, S15-39 in planning/sprint-15.md): the inspector's
 * World rows, for every player, and the system browser's line per planet and large moon. Pure.
 */

import type { InteriorHeat, LifeUnderIce } from '../../../model/system/record';
import type {
  Basin,
  Cratering,
  CrateringLevel,
  AtmosphereGas,
  OngoingProcess,
  SurfaceType,
  WorldFacts,
  WorldTrait,
} from '../../../model/system/body';
import type { FrozenWater } from '../../../model/surface/frozen';
import { ALBEDO } from '../../../generation/systems/physical';
import { formatPressure, formatTemperature } from '../format';

export const SURFACE_NAME: Readonly<Record<SurfaceType, string>> = {
  gaseous: 'None (gas)',
  molten: 'Molten (a lava world)',
  volcanic: 'Volcanic plains',
  cratered: 'Cratered rock',
  desert: 'Desert',
  arid: 'Arid land with small seas',
  ocean: 'Ocean',
  continental: 'Oceans and continents',
  icy: 'Ice',
  'cratered-ice': 'Old, cratered ice',
  hycean: 'Ocean under hydrogen (Hycean)',
};

/** The surface in a word or two, for a line: "continental", "lava world". */
export const SURFACE_SHORT: Readonly<Record<SurfaceType, string>> = {
  gaseous: 'gaseous',
  molten: 'lava world',
  volcanic: 'volcanic',
  cratered: 'cratered',
  desert: 'desert',
  arid: 'arid',
  ocean: 'ocean world',
  continental: 'continental',
  icy: 'icy',
  'cratered-ice': 'old ice',
  hycean: 'Hycean',
};

export const GAS_NAME: Readonly<Record<AtmosphereGas, string>> = {
  none: 'none',
  hydrogen: 'hydrogen',
  'carbon-dioxide': 'carbon dioxide',
  nitrogen: 'nitrogen',
  methane: 'methane',
  water: 'steam',
  'rock-vapour': 'rock vapour',
};

/**
 * Each trait in a few plain words, for a comma list (S16c-19 in planning/sprint-16c.md). Every
 * trait has one from sprint 16c's step 1, though the generator makes them only from its step 3.
 */
export const TRAIT_NAME: Readonly<Record<WorldTrait, string>> = {
  resonant: 'resonant chain',
  'tidally-heated': 'tidally heated',
  'heated-once': 'once tidally heated',
  layered: 'separated into rock and ice',
  'partly-layered': 'partly separated',
  unlayered: 'never separated',
  'dark-leading': 'dark leading side',
  'dark-trailing': 'dark trailing side',
  'sulfur-stained': 'stained by sulfur',
  hazy: 'hazy',
  'extreme-seasons': 'extreme seasons',
  thawed: 'thawed',
  'ice-stripped': 'stripped of ice',
  'stripped-mantle': 'mantle stripped',
  'two-faced': 'two-faced',
  'knocked-over': 'knocked over',
  'chaotic-tilt': 'wandering tilt',
  'snowball-past': 'once frozen over',
  overturned: 'surface overturned',
  'magnetic-field': 'magnetic field',
  'dead-field': 'dead magnetic field',
  cryovolcanic: 'ice volcanoes',
  'once-wet': 'once wet',
  'life-reset': 'past mass extinction',
};

/** Each process going on today in a few plain words (S16c-7), for a comma list. */
export const ONGOING_NAME: Readonly<Record<OngoingProcess, string>> = {
  'ice-vaporising': 'ice turning to vapour',
  'water-escaping': 'water escaping',
  'envelope-escaping': 'hydrogen escaping',
  'methane-outgassing': 'methane rising from below',
  'heavy-bombardment': 'heavy bombardment',
  snowball: 'frozen over',
  overturn: 'surface overturning',
  'flood-basalt': 'flood lavas erupting',
  plumes: 'water plumes erupting',
  'oxygen-fading': 'oxygen fading',
};

const OCEAN_NAME: Readonly<Record<WorldFacts['ocean'], string>> = {
  none: 'None',
  'small-seas': 'Small seas',
  surface: 'On the surface',
  'under-ice': 'Under the ice',
  'under-hydrogen': 'Under the hydrogen',
};

/** The ocean, and how much of a world open seas cover: "On the surface, over 71% of it", "Small seas, over 1.2% of the surface". */
export function oceanText({ ocean, water }: WorldFacts): string {
  const name = OCEAN_NAME[ocean];
  if (!water || !(ocean === 'surface' || ocean === 'small-seas')) return name;
  if (water.cover >= 1) return 'Over the whole surface';
  return `${name}, over ${percentText(water.cover)} of ${ocean === 'surface' ? 'it' : 'the surface'}`;
}

const LIFE_NAME: Readonly<Record<WorldFacts['life'], string>> = {
  none: 'None',
  simple: 'Simple',
  'oxygen-making': 'Oxygen-making',
  complex: 'Complex',
  sentient: 'Sentient',
};

/** …and for the short lines. */
const LIFE_SHORT: Readonly<Record<Exclude<WorldFacts['life'], 'none'>, string>> = {
  simple: 'simple life',
  'oxygen-making': 'oxygen-making life',
  complex: 'complex life',
  sentient: 'sentient life',
};

/** Life in an ocean under the ice (S16b-67, S16c-34). */
const UNDER_ICE_LIFE: Readonly<Record<LifeUnderIce, string>> = {
  none: 'None',
  simple: 'Under the ice',
  complex: 'Complex, under the ice',
  sentient: 'Sentient, under the ice',
};

const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The other gases of a world's air, largest first, each with its share of the whole. */
function otherGases({ atmosphere }: WorldFacts): [Exclude<AtmosphereGas, 'none'>, number][] {
  const { gases, main, pressure } = atmosphere;
  if (main === 'none' || !pressure) return [];
  return (Object.entries(gases) as [Exclude<AtmosphereGas, 'none'>, number][])
    .filter(([gas]) => gas !== main)
    .sort((a, b) => b[1] - a[1])
    .map(([gas, p]) => [gas, p / pressure]);
}

/** A share as a percentage to two figures: "5%", "3.5%", "23%". */
const percentText = (share: number) => `${twoFigures(share * 100)}%`;

/** "a", "a and b", "a, b and c". */
function andList(items: readonly string[]): string {
  return items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * The air (step 8b of planning/sprint-16c.md): the main gas and the whole pressure, then the other
 * listed gases by their share and any oxygen: "Nitrogen, 1.50 bar, with 5% methane", "Carbon
 * dioxide, 92.3 bar, with 3.5% nitrogen", "Nitrogen, 1.01 bar, with oxygen"; "Hydrogen (no
 * surface)" for a giant or an envelope, "None".
 */
export function airText(w: WorldFacts): string {
  const { atmosphere } = w;
  if (atmosphere.main === 'none') return 'None';
  const gas = capitalised(GAS_NAME[atmosphere.main]);
  if (atmosphere.pressure === undefined) return `${gas} (no surface)`;
  const others = [
    ...otherGases(w).map(([g, share]) => `${GAS_NAME[g]} (${percentText(share)})`),
    ...(atmosphere.oxygen ? ['oxygen'] : []),
  ];
  const tail = others.length > 0 ? `, with ${andList(others)}` : '';
  return `${gas}, ${formatPressure(atmosphere.pressure)}${tail}`;
}

/** A gas named in a short line, beside the main one, from this share of the air. */
const LEADING_SHARE = 0.1;

/**
 * The air's gases in a few words, for a short line: the main gas, any other of at least
 * `LEADING_SHARE`, and oxygen: "nitrogen", "carbon dioxide and nitrogen", "nitrogen and oxygen".
 */
export function gasWords(w: WorldFacts): string {
  const leading = otherGases(w)
    .filter(([, share]) => share >= LEADING_SHARE)
    .map(([g]) => GAS_NAME[g]);
  return andList([
    GAS_NAME[w.atmosphere.main],
    ...leading,
    ...(w.atmosphere.oxygen ? ['oxygen'] : []),
  ]);
}

/** The temperature: at the surface, or at 1 bar where there is none. */
export const temperatureText = (w: WorldFacts) =>
  `${formatTemperature(w.temperature)}${w.atmosphere.pressure === undefined && w.atmosphere.main !== 'none' ? ' at 1 bar' : ''}`;

/**
 * The inspector's temperatures, for its Physical section (S16c-47): the surface's (or at 1 bar), only
 * of a body with a `world`, and the equilibrium one, by starlight alone at a Bond albedo of `ALBEDO`,
 * which says so, since a real body's own albedo differs. Each only where it is known.
 */
export function temperatureRows(
  w: WorldFacts | undefined,
  equilibrium?: number,
): [string, string][] {
  const rows: [string, string][] = [];
  if (w) {
    const noSurface = w.atmosphere.pressure === undefined && w.atmosphere.main !== 'none';
    const label = noSurface ? 'Temperature at 1 bar' : 'Surface temperature';
    rows.push([label, formatTemperature(w.temperature)]);
  }
  if (equilibrium !== undefined) {
    rows.push([
      'Equilibrium temperature',
      `${formatTemperature(equilibrium)} (at albedo ${ALBEDO})`,
    ]);
  }
  return rows;
}

/** Where thin ice lies that covers only the coldest ground (`frozenWater`), for the Ice row. */
const FROZEN_WHERE: Readonly<Record<Exclude<FrozenWater['kind'], 'everywhere'>, string>> = {
  caps: 'polar caps',
  'night-side': 'a cap on the night side',
  belt: 'a belt along the equator',
  'polar-craters': 'in craters near the poles',
};

/**
 * The ice: "Polar caps down to 62° of latitude, under the soil", "In craters near the poles", "A belt along the equator,
 * over 3.1% of the surface", "Global", "None". `ice.polar` is ice in craters the sun never reaches where there is no
 * air, and caps where there is. `frozen` is where a generated world's lies, if it is known.
 */
export function iceText(w: WorldFacts, frozen: FrozenWater | null = null): string {
  const { ice, atmosphere, water } = w;
  const parts: string[] = [];
  if (ice.global) parts.push('global');
  if (ice.capEdge !== undefined)
    parts.push(`${FROZEN_WHERE.caps} down to ${Math.round(ice.capEdge)}° of latitude`);
  else if (ice.polar)
    parts.push(FROZEN_WHERE[atmosphere.main === 'none' ? 'polar-craters' : 'caps']);
  else if (frozen && frozen.kind !== 'everywhere' && water && !ice.global)
    parts.push(`${FROZEN_WHERE[frozen.kind]}, over ${percentText(water.cover)} of the surface`);
  if (ice.subsurface) parts.push('under the soil');
  return parts.length > 0 ? capitalised(parts.join(', ')) : 'None';
}

/**
 * Life at the surface, or under the ice or hydrogen (S16b-67). `underIce` is null when it can't be told (a
 * save of another generator), which matters only where there is an ocean under either.
 */
function lifeText(w: WorldFacts, underIce: LifeUnderIce | null): string {
  const covered = w.ocean === 'under-ice' || w.ocean === 'under-hydrogen';
  if (w.life !== 'none' || !covered) return LIFE_NAME[w.life];
  if (underIce === null) return 'Unknown';
  const text = UNDER_ICE_LIFE[underIce];
  return w.ocean === 'under-ice' ? text : text.replace('ice', 'hydrogen');
}

/** Ages from a billion years are given in billions, below in millions. */
const BILLION = 1e9;
const MILLION = 1e6;

/** `x` to two significant figures, without trailing zeros: 4.4, 60, 1. */
const twoFigures = (x: number) => String(Number(x.toPrecision(2)));

/**
 * How long ago the surface was last renewed (S16c-18): "renewed today" for 0, "under a million
 * years", "about 60 million years", "about 4.4 billion years".
 */
export function surfaceAgeText(years: number): string {
  if (years <= 0) return 'renewed today';
  if (years < MILLION) return 'under a million years';
  if (years < BILLION) {
    const millions = twoFigures(years / MILLION);
    // 999.6 Myr rounds to 1 000: say a billion.
    if (Number(millions) < 1000) return `about ${millions} million years`;
  }
  return `about ${twoFigures(Math.max(years, BILLION) / BILLION)} billion years`;
}

/** How cratered a surface is, in a word or two (S16c-37). */
export const CRATERING_NAME: Readonly<Record<CrateringLevel, string>> = {
  light: 'lightly cratered',
  moderate: 'moderately cratered',
  heavy: 'heavily cratered',
  saturated: 'saturated with craters',
};

/**
 * A surface's craters (S16c-37 to S16c-39): "Saturated with craters; 48 basins, 9 flooded with lava,
 * the largest 2500 km across", "Lightly cratered". Basins are craters of 300 km or more.
 */
export function crateringText({ level, basins, largestBasin, flooded }: Cratering): string {
  const name = capitalised(CRATERING_NAME[level]);
  if (basins === 0 || largestBasin === undefined) return name;
  const size = `${twoFigures(largestBasin)} km across`;
  if (basins === 1) {
    return `${name}; one basin, ${size}${flooded > 0 ? ', flooded with lava' : ''}`;
  }
  const lava = flooded > 0 ? `, ${flooded === basins ? 'all' : flooded} flooded with lava` : '';
  return `${name}; ${basins} basins${lava}, the largest ${size}`;
}

const BASIN_ROWS = ['Largest basin', 'Second basin', 'Third basin'];

/** A dated basin (S16d-14): "2500 km, 4.1 Gyr old, flooded". */
export function basinText({ diameter, age, flooded }: Basin): string {
  const myr = Number(twoFigures(age / MILLION));
  const old =
    myr >= 1000 ? `${twoFigures(age / BILLION)} Gyr` : myr >= 1 ? `${myr} Myr` : 'under 1 Myr';
  return `${twoFigures(diameter)} km, ${old} old${flooded ? ', flooded' : ''}`;
}

/** The inspector's Cratering row, and one for each of its dated basins, in Physical: none for a body with no surface. */
export const crateringRows = (w: WorldFacts | undefined): [string, string][] =>
  w?.cratering
    ? [
        ['Cratering', crateringText(w.cratering)],
        ...w.cratering.dated.map((b, k): [string, string] => [BASIN_ROWS[k]!, basinText(b)]),
      ]
    : [];

/** A comma list of names, capitalised: "Resonant chain, tidally heated". Empty for none. */
function nameList<T extends string>(items: readonly T[], names: Readonly<Record<T, string>>) {
  return capitalised(items.map((t) => names[t]).join(', '));
}

/** The least interior heat given as a number, relative to Earth's. */
const HEAT_SHOWN = 0.01;

/**
 * The interior's heat and where it comes from (S16b-68): "0.61 × Earth's, radioactive". It is what
 * drives volcanoes and keeps oceans under ice liquid.
 */
export function heatText({ total, tidal }: InteriorHeat): string {
  if (total < HEAT_SHOWN) return `Under ${HEAT_SHOWN} × Earth’s`;
  const share = tidal / total;
  const source = share >= 0.5 ? 'mostly tidal' : share >= 0.1 ? 'partly tidal' : 'radioactive';
  return `${total.toFixed(2)} × Earth’s, ${source}`;
}

/** A field at the magnetic equator (S16e-8): "27 µT, its poles 12° off the spin axis", "0.45 mT, …", "350 nT, …", "None". */
export function fieldText({ field }: WorldFacts): string {
  if (!field) return 'None';
  const { strength } = field;
  const size =
    strength >= 1e-4
      ? `${twoFigures(strength * 1e3)} mT`
      : strength >= 1e-6
        ? `${twoFigures(strength * 1e6)} µT`
        : `${twoFigures(strength * 1e9)} nT`;
  return `${size}, its poles ${Math.round((field.tilt * 180) / Math.PI)}° off the spin axis`;
}

/** An ocean's salt in grams (S16e-8), and the Earth's sea's for a measure. */
export const saltText = (salt: number): string =>
  `${twoFigures(salt * 1000)} g to the kg of water (36 in the Earth’s sea)`;

/** Whether ground was ever molten all over (S16e-8): "Until 10 million years after its star began to form", "Never", "Today". */
export function onceMoltenText({ onceMolten, surface }: WorldFacts): string {
  if (!onceMolten) return 'Never';
  if (surface === 'molten') return 'Today';
  const { until } = onceMolten;
  const [n, unit] = until < BILLION ? [until / MILLION, 'million'] : [until / BILLION, 'billion'];
  return `Until ${twoFigures(n)} ${unit} years after its star began to form`;
}

/**
 * The inspector's World rows (S15-37): what anyone could see on arrival, and the heat if known.
 * The temperature is a Physical row (`temperatureRows`, S16c-47). Sprint 16c adds the surface's age
 * (not for a giant, which has none), its traits and what is going on now, the last two only when
 * there are any. Sprint 16e adds the salt of an ocean, the magnetic field, and whether the ground was once
 * molten (not under hydrogen, where that can't be told).
 */
export function worldRows(
  w: WorldFacts,
  heat: InteriorHeat | null = null,
  lifeUnderIce: LifeUnderIce | null = null,
  frozen: FrozenWater | null = null,
): [string, string][] {
  const row = (label: string, text: string): [string, string][] =>
    text === '' ? [] : [[label, text]];
  const envelope = w.surface === 'gaseous' || w.surface === 'hycean';
  return [
    ['Surface', SURFACE_NAME[w.surface]],
    ...row('Surface age', w.surface === 'gaseous' ? '' : capitalised(surfaceAgeText(w.surfaceAge))),
    ['Air', airText(w)],
    ['Ice', iceText(w, frozen)],
    ['Ocean', oceanText(w)],
    ...row('Ocean’s salt', w.salt === undefined ? '' : saltText(w.salt)),
    ...(heat ? [['Interior heat', heatText(heat)] as [string, string]] : []),
    ['Magnetic field', fieldText(w)],
    ['Volcanism', w.volcanic ? 'Active' : 'None'],
    ...row('Molten all over', envelope ? '' : onceMoltenText(w)),
    ['Life', lifeText(w, lifeUnderIce)],
    ...row('Traits', nameList(w.traits, TRAIT_NAME)),
    ...row('Going on now', nameList(w.ongoing, ONGOING_NAME)),
  ];
}

/**
 * The browser's line (S15-39): surface, air and temperature, "continental · nitrogen 1.01 bar ·
 * 288 K", and life when there is some. The air is `gasWords`' (step 8b).
 */
export function worldLine(w: WorldFacts): string {
  const { main, pressure } = w.atmosphere;
  const air =
    main === 'none'
      ? 'airless'
      : `${gasWords(w)}${pressure === undefined ? '' : ` ${formatPressure(pressure)}`}`;
  const life = w.life === 'none' ? [] : [LIFE_SHORT[w.life]];
  const seas = w.ocean === 'small-seas' ? ['small seas'] : [];
  return [SURFACE_SHORT[w.surface], ...seas, air, temperatureText(w), ...life].join(' · ');
}

/**
 * What a body is, for the character line (S16c-22): a solid body's size, or, for one with no
 * surface, what kind of planet it is.
 */
export type CharacterKind =
  'small' | 'medium' | 'large' | 'sub-neptune' | 'ice-giant' | 'gas-giant';

export type CharacterRole = 'planet' | 'moon';

/** km: solid bodies under the first are small, from the second large (Mercury small, Mars not). */
const SIZE_LIMITS: Readonly<Record<CharacterRole, readonly [number, number]>> = {
  moon: [800, 2000],
  planet: [3000, 10_200],
};

/** km: a body with no surface under the first is a sub-Neptune, from the second a gas giant. */
const GIANT_LIMITS: readonly [number, number] = [21_000, 38_000];

/**
 * A body's kind for the character line, from its radius in km. Where the generator's own kind is
 * known (the browser) a planet with no surface takes it; the inspector, which has only the body,
 * goes by the radius.
 */
export function characterKind(
  radius: number,
  w: WorldFacts,
  role: CharacterRole,
  known?: 'sub-neptune' | 'ice-giant' | 'gas-giant' | 'rocky' | 'icy',
): CharacterKind {
  if (w.surface === 'hycean') return 'sub-neptune';
  if (w.surface === 'gaseous') {
    if (known && known !== 'rocky' && known !== 'icy') return known;
    return radius < GIANT_LIMITS[0]
      ? 'sub-neptune'
      : radius < GIANT_LIMITS[1]
        ? 'ice-giant'
        : 'gas-giant';
  }
  const [small, large] = SIZE_LIMITS[role];
  return radius < small ? 'small' : radius >= large ? 'large' : 'medium';
}

/** The size before the noun, or for a body with no surface the noun itself. */
const KIND_WORDS: Readonly<Record<CharacterKind, { size?: string; noun?: string }>> = {
  small: { size: 'small' },
  medium: {},
  large: { size: 'large' },
  'sub-neptune': { noun: 'sub-Neptune' },
  'ice-giant': { noun: 'ice giant' },
  'gas-giant': { noun: 'gas giant' },
};

/**
 * Each surface in the line: a word before the noun, a phrase straight after it ("of old ice"), or a
 * phrase after the rest, behind a comma ("with an ocean under young ice"). `dark` is the phrase on a
 * body dark on its leading side.
 */
interface SurfaceWords {
  adjective?: string;
  of?: string;
  dark?: string;
  with?: string;
}

const SURFACE_WORDS: Readonly<Record<SurfaceType, SurfaceWords>> = {
  gaseous: {},
  molten: { adjective: 'molten' },
  volcanic: { adjective: 'volcanic' },
  cratered: { of: 'of cratered rock' },
  desert: { adjective: 'desert' },
  arid: { adjective: 'arid' },
  ocean: { with: 'with a global ocean' },
  continental: { with: 'with oceans and continents' },
  icy: { of: 'of young ice', dark: 'of young, dark ice' },
  'cratered-ice': { of: 'of old ice', dark: 'of old, dark ice' },
  hycean: { with: 'with an ocean under hydrogen' },
};

/** An ocean under the ice takes the place of the surface's own words. */
const UNDER_ICE_WORDS: Readonly<Partial<Record<SurfaceType, string>>> = {
  icy: 'with an ocean under young ice',
  'cratered-ice': 'with an ocean under old ice',
};

/**
 * What a trait adds: a word before the noun, a phrase straight after the noun ("in a resonant
 * chain"), or a clause behind a comma. `dark-leading` darkens an icy surface's words instead,
 * where it can.
 */
interface TraitWords {
  adjective?: string;
  after?: string;
  clause?: string;
}

const TRAIT_WORDS: Readonly<Record<WorldTrait, TraitWords>> = {
  resonant: { after: 'in a resonant chain' },
  'tidally-heated': { adjective: 'tidally heated' },
  'heated-once': { adjective: 'once tidally heated' },
  layered: { clause: 'separated into rock and ice' },
  'partly-layered': { clause: 'partly separated into rock and ice' },
  unlayered: { clause: 'never separated into rock and ice' },
  'dark-leading': { clause: 'dark on its leading side' },
  'dark-trailing': { clause: 'dark on its trailing side' },
  'sulfur-stained': { clause: 'stained by sulfur' },
  hazy: { adjective: 'hazy' },
  'extreme-seasons': { clause: 'with extreme seasons' },
  thawed: { adjective: 'thawed' },
  'ice-stripped': { clause: 'stripped of most of its ice' },
  'stripped-mantle': { clause: 'its mantle stripped away' },
  'two-faced': { adjective: 'two-faced' },
  'knocked-over': { clause: 'knocked over by a giant impact' },
  'chaotic-tilt': { clause: 'its tilt wandering' },
  'snowball-past': { clause: 'once frozen over' },
  overturned: { clause: 'its surface once overturned' },
  'magnetic-field': { clause: 'with a magnetic field' },
  'dead-field': { clause: 'its magnetic field dead' },
  cryovolcanic: { adjective: 'cryovolcanic' },
  'once-wet': { clause: 'once wet' },
  'life-reset': { clause: 'with a mass extinction in its past' },
};

/** Each process going on today, as part of a clause ending "now". */
const ONGOING_WORDS: Readonly<Record<OngoingProcess, string>> = {
  'ice-vaporising': 'its ice turning to vapour',
  'water-escaping': 'its water escaping',
  'envelope-escaping': 'its hydrogen escaping',
  'methane-outgassing': 'methane rising from below',
  'heavy-bombardment': 'under heavy bombardment',
  snowball: 'frozen over',
  overturn: 'its surface overturning',
  'flood-basalt': 'flood lavas erupting',
  plumes: 'plumes of water erupting',
  'oxygen-fading': 'its oxygen fading',
};

/**
 * S16c-22: the traits by how telling they are, after what is going on now: the haze, a thaw, lost
 * ice or a stripped mantle, then heat, what a giant impact left, coatings, a snowball or seas in the
 * past, layering and seasons, then the rest.
 */
const TRAIT_PRIORITY: readonly WorldTrait[] = [
  'hazy',
  'thawed',
  'ice-stripped',
  'stripped-mantle',
  'cryovolcanic',
  'tidally-heated',
  'resonant',
  'heated-once',
  'two-faced',
  'knocked-over',
  'dark-leading',
  'sulfur-stained',
  'dark-trailing',
  'snowball-past',
  'once-wet',
  'unlayered',
  'partly-layered',
  'layered',
  'extreme-seasons',
  'chaotic-tilt',
  'magnetic-field',
  'overturned',
  'dead-field',
  'life-reset',
];

const COATINGS: ReadonlySet<WorldTrait> = new Set([
  'dark-leading',
  'sulfur-stained',
  'dark-trailing',
]);
const LAYERING: ReadonlySet<WorldTrait> = new Set(['unlayered', 'partly-layered', 'layered']);

/** A past one of these goes without saying while another is going on. */
const AGAIN: Partial<Record<OngoingProcess, WorldTrait>> = {
  snowball: 'snowball-past',
  overturn: 'overturned',
};

/** How many processes and traits the line names at most. */
const TELLING = 2;

/** Air under this, bar, is only "a trace". */
const AIR_TRACE = 0.01;

/** "an" before a vowel sound: "an ice giant", but "a once tidally heated moon". */
const article = (next: string) => (/^(?!once)[aeiou]/i.test(next) ? 'An' : 'A');

/**
 * S16c-22: the world in one sentence, for the inspector's World section and the browser's detail.
 * It names the surface, the one or two most telling processes and traits (`TRAIT_PRIORITY`, what
 * is going on now first) and the air: "A small moon of old, dark ice, never separated into rock and
 * ice", "A tidally heated moon in a resonant chain, with an ocean under young ice". Built from the
 * tables above; not stored.
 */
export function characterLine(w: WorldFacts, kind: CharacterKind, role: CharacterRole): string {
  const ongoing = w.ongoing.slice(0, TELLING);
  const solid = w.surface !== 'gaseous' && w.surface !== 'hycean';
  // One coating at most, and layering only where there is a surface to show it.
  const coating = TRAIT_PRIORITY.find((t) => COATINGS.has(t) && w.traits.includes(t));
  const traits = TRAIT_PRIORITY.filter(
    (t) =>
      w.traits.includes(t) &&
      (!COATINGS.has(t) || t === coating) &&
      (solid || !LAYERING.has(t)) &&
      !ongoing.some((p) => AGAIN[p] === t),
  ).slice(0, TELLING - ongoing.length);
  const surface = SURFACE_WORDS[w.surface];
  const underIce = w.ocean === 'under-ice' ? UNDER_ICE_WORDS[w.surface] : undefined;
  const darkened = traits.includes('dark-leading') && surface.dark !== undefined && !underIce;

  const adjectives: string[] = [];
  const after: string[] = [];
  const clauses: string[] = [];
  const { size, noun = role } = KIND_WORDS[kind];
  if (size) adjectives.push(size);
  if (surface.adjective) adjectives.push(surface.adjective);
  else if (w.volcanic) adjectives.push('volcanic');
  for (const t of traits) {
    if (t === 'dark-leading' && darkened) continue;
    const words = TRAIT_WORDS[t];
    if (words.adjective) adjectives.push(words.adjective);
    if (words.after) after.push(words.after);
    if (words.clause) clauses.push(words.clause);
  }

  const of = underIce ? undefined : darkened ? surface.dark : surface.of;
  const withPhrase = underIce ?? (w.ocean === 'small-seas' ? 'with small seas' : surface.with);
  const { main, pressure } = w.atmosphere;
  const gas = gasWords(w);
  // A giant's or an envelope's hydrogen has no surface pressure, and goes without saying.
  const hasAir = main !== 'none' && pressure !== undefined;
  const air =
    hasAir && pressure >= AIR_TRACE ? `under ${formatPressure(pressure)} of ${gas}` : undefined;
  if (hasAir && pressure < AIR_TRACE) clauses.push(`with a trace of ${gas}`);
  // What life on it has come to, from complex on (S16c-34); the browser's line above tells simpler life.
  if (w.life === 'complex' || w.life === 'sentient') {
    clauses.unshift(`home to ${LIFE_SHORT[w.life]}`);
  }
  if (ongoing.length > 0)
    clauses.unshift(`${ongoing.map((p) => ONGOING_WORDS[p]).join(' and ')} now`);

  const head = [adjectives.join(', '), noun].filter((s) => s !== '').join(' ');
  const rest = [of, ...after, air].filter((s) => s !== undefined);
  // "with …" follows the noun alone directly, and anything longer behind a comma.
  const body = [head, ...rest, ...(rest.length === 0 && withPhrase ? [withPhrase] : [])].join(' ');
  const tail = [rest.length > 0 ? withPhrase : undefined, ...clauses].filter(
    (s) => s !== undefined,
  );
  return `${article(head)} ${[body, ...tail].join(', ')}`;
}
