/**
 * A body's present-day `world` in words (S15-37, S15-39 in planning/sprint-15.md): the inspector's
 * World rows, for every player, and the system browser's line per planet and large moon. Pure.
 */

import type { InteriorHeat } from '../../../generation/systems/types';
import type { AtmosphereGas, SurfaceType, WorldFacts } from '../../../model/system/body';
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

/** The inspector's World rows (S15-37): what anyone could see on arrival, and the heat if known. */
export function worldRows(
  w: WorldFacts,
  heat: InteriorHeat | null = null,
  lifeUnderIce: boolean | null = null,
): [string, string][] {
  return [
    ['Surface', SURFACE_NAME[w.surface]],
    ['Air', airText(w)],
    ['Temperature', temperatureText(w)],
    ['Ice', iceText(w)],
    ['Ocean', OCEAN_NAME[w.ocean]],
    ...(heat ? [['Interior heat', heatText(heat)] as [string, string]] : []),
    ['Volcanism', w.volcanic ? 'Active' : 'None'],
    ['Life', lifeText(w, lifeUnderIce)],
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
