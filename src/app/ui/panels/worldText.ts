/**
 * A body's present-day `world` in words (S15-37, S15-39 in planning/sprint-15.md): the inspector's
 * World rows, for every player, and the system browser's line per planet and large moon. Pure.
 */

import type { InteriorHeat } from '../../../generation/systems/types';
import type {
  AtmosphereGas,
  OngoingProcess,
  SurfaceType,
  WorldFacts,
  WorldTrait,
} from '../../../model/system/body';
import { formatPressure, formatTemperature } from '../format';

export const SURFACE_NAME: Readonly<Record<SurfaceType, string>> = {
  gaseous: 'None (gas)',
  molten: 'Molten (a lava world)',
  volcanic: 'Volcanic plains',
  cratered: 'Cratered rock',
  desert: 'Desert',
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
  'life-reset': 'life set back',
};

/** Each process going on today in a few plain words (S16c-7), for a comma list. */
export const ONGOING_NAME: Readonly<Record<OngoingProcess, string>> = {
  'ice-vaporising': 'ice turning to vapour',
  'water-escaping': 'water escaping',
  'envelope-escaping': 'hydrogen escaping',
  'methane-outgassing': 'methane rising from below',
  snowball: 'frozen over',
  overturn: 'surface overturning',
  'flood-basalt': 'flood lavas erupting',
  'oxygen-fading': 'oxygen fading',
};

const OCEAN_NAME: Readonly<Record<WorldFacts['ocean'], string>> = {
  none: 'None',
  surface: 'On the surface',
  'under-ice': 'Under the ice',
  'under-hydrogen': 'Under the hydrogen',
};

const LIFE_NAME: Readonly<Record<WorldFacts['life'], string>> = {
  none: 'None',
  simple: 'Simple',
  'oxygen-making': 'Oxygen-making',
};

const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The air: "Nitrogen, 1.01 bar", "Carbon dioxide with oxygen, 92.3 bar", "Hydrogen (no surface)"
 * for a giant or an envelope, "None".
 */
export function airText({ atmosphere }: WorldFacts): string {
  if (atmosphere.main === 'none') return 'None';
  const gas = `${capitalised(GAS_NAME[atmosphere.main])}${atmosphere.oxygen ? ' with oxygen' : ''}`;
  return atmosphere.pressure === undefined
    ? `${gas} (no surface)`
    : `${gas}, ${formatPressure(atmosphere.pressure)}`;
}

/** The temperature: at the surface, or at 1 bar where there is none. */
export const temperatureText = (w: WorldFacts) =>
  `${formatTemperature(w.temperature)}${w.atmosphere.pressure === undefined && w.atmosphere.main !== 'none' ? ' at 1 bar' : ''}`;

/** The ice: "Polar caps, under the soil", "Global", "None". */
export function iceText({ ice }: WorldFacts): string {
  const parts = [
    ice.global && 'global',
    ice.polar && 'polar caps',
    ice.subsurface && 'under the soil',
  ].filter((p) => p !== false);
  return parts.length > 0 ? capitalised(parts.join(', ')) : 'None';
}

/**
 * Life at the surface, or under the ice (S16b-67). `underIce` is null when it can't be told (a save
 * of another generator), which matters only where there is an ocean under the ice.
 */
function lifeText(w: WorldFacts, underIce: boolean | null): string {
  if (w.life !== 'none' || w.ocean !== 'under-ice') return LIFE_NAME[w.life];
  return underIce === null ? 'Unknown' : underIce ? 'Under the ice' : LIFE_NAME.none;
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

/**
 * The inspector's World rows (S15-37): what anyone could see on arrival, and the heat if known.
 * Sprint 16c adds the surface's age (not for a giant, which has none), its traits and what is going
 * on now, the last two only when there are any.
 */
export function worldRows(
  w: WorldFacts,
  heat: InteriorHeat | null = null,
  lifeUnderIce: boolean | null = null,
): [string, string][] {
  const row = (label: string, text: string): [string, string][] =>
    text === '' ? [] : [[label, text]];
  return [
    ['Surface', SURFACE_NAME[w.surface]],
    ...row('Surface age', w.surface === 'gaseous' ? '' : capitalised(surfaceAgeText(w.surfaceAge))),
    ['Air', airText(w)],
    ['Temperature', temperatureText(w)],
    ['Ice', iceText(w)],
    ['Ocean', OCEAN_NAME[w.ocean]],
    ...(heat ? [['Interior heat', heatText(heat)] as [string, string]] : []),
    ['Volcanism', w.volcanic ? 'Active' : 'None'],
    ['Life', lifeText(w, lifeUnderIce)],
    ...row('Traits', nameList(w.traits, TRAIT_NAME)),
    ...row('Going on now', nameList(w.ongoing, ONGOING_NAME)),
  ];
}

/**
 * The browser's line (S15-39): surface, air and temperature, "continental · nitrogen 1.01 bar ·
 * 288 K", and life when there is some.
 */
export function worldLine(w: WorldFacts): string {
  const { main, pressure } = w.atmosphere;
  const air =
    main === 'none'
      ? 'airless'
      : `${GAS_NAME[main]}${w.atmosphere.oxygen ? ' and oxygen' : ''}${pressure === undefined ? '' : ` ${formatPressure(pressure)}`}`;
  const life =
    w.life === 'none' ? [] : [w.life === 'simple' ? 'simple life' : 'oxygen-making life'];
  return [SURFACE_SHORT[w.surface], air, temperatureText(w), ...life].join(' · ');
}
