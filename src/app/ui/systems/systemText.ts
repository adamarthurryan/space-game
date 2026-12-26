/**
 * The system browser's words and columns (S14-32 to S14-36 in planning/sprint-14.md). Pure, so
 * they are tested apart from the components.
 */

import {
  RAW_MATERIAL_IDS,
  rawMaterials,
  type RawMaterialId,
} from '../../../foundation/content/materials';
import { smallBodiesIn, type SystemRow } from '../../../generation/systems/stats';
import type { SurfaceType } from '../../../model/system/body';
import type {
  BeltFacts,
  MigrationKind,
  MoonFacts,
  MoonOrigin,
  PlanetFacts,
  SmallBodyFacts,
  SystemSummary,
} from '../../../generation/systems/types';
import { giantsIn, type SortKey } from '../../store/systemBrowser';
import { formatLuminosity } from '../format';
import { STAR_TYPE_NAME } from '../panels/bodyDetails';
import { SURFACE_SHORT } from '../panels/worldText';

type PlanetKind = PlanetFacts['kind'];
type MakeUp = PlanetFacts['mass'];

export const KIND_NAME: Readonly<Record<PlanetKind, string>> = {
  rocky: 'rocky',
  icy: 'icy',
  'sub-neptune': 'sub-Neptune',
  'ice-giant': 'ice giant',
  'gas-giant': 'gas giant',
};

export const MIGRATION_NAME: Readonly<Record<MigrationKind, string>> = {
  none: 'None',
  'compact-chain': 'Compact chain',
  'hot-giant': 'Hot giant',
  'grand-tack': 'Grand tack',
};

/** A word for the table's narrow column (S16-28). */
export const MIGRATION_SHORT: Readonly<Record<MigrationKind, string>> = {
  none: 'None',
  'compact-chain': 'Chain',
  'hot-giant': 'Hot',
  'grand-tack': 'Tack',
};

/** What each migration did, for tooltips and the detail pane. */
export const MIGRATION_NOTE: Readonly<Record<MigrationKind, string>> = {
  none: 'The planets stayed about where they formed',
  'compact-chain': 'The planets drifted inward and packed close to the star',
  'hot-giant': 'A giant moved in close to the star',
  'grand-tack': 'A giant moved inward, then out again, and thinned the inner system',
};

export const ORIGIN_NAME: Readonly<Record<MoonOrigin, string>> = {
  disk: 'Formed in a disk',
  capture: 'Captured',
  impact: 'Giant impact',
};

const BELT_NAME: Readonly<Record<BeltFacts['group'], string>> = {
  'inner-belt': 'Inner belt',
  'outer-belt': 'Outer belt',
};

const CLASS_NAME: Readonly<Record<SmallBodyFacts['class'], string>> = {
  asteroid: 'asteroid',
  'dwarf-planet': 'dwarf planet',
  comet: 'comet',
};

/** "1 moon", "3 moons". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- The table -------------------------------------------------------------------------------

export interface Column {
  key: SortKey;
  label: string;
  /** Under the label. */
  unit?: string;
  /** The header's tooltip: what the column is. */
  title: string;
  numeric: boolean;
  text(r: SystemRow): string;
}

/** The columns before the diagram (S14-32). */
export const COLUMNS: readonly Column[] = [
  {
    key: 'seed',
    label: 'Seed',
    title: 'The seed that makes this system',
    numeric: false,
    text: (r) => r.seed,
  },
  { key: 'name', label: 'Star', title: "The star's name", numeric: false, text: (r) => r.name },
  {
    key: 'starType',
    label: 'Type',
    title: 'The type of star, from M (small and red) to F (large and white)',
    numeric: false,
    text: (r) => r.starType,
  },
  {
    key: 'starMass',
    label: 'Mass',
    unit: 'M☉',
    title: "The star's mass, in solar masses",
    numeric: true,
    text: (r) => r.starMass.toFixed(2),
  },
  {
    key: 'age',
    label: 'Age',
    unit: 'Gyr',
    title: "The star's age, in billions of years",
    numeric: true,
    text: (r) => ageText(r.age),
  },
  {
    key: 'metallicity',
    label: 'Metals',
    unit: '× Sun',
    title: "Metal content compared with the Sun's",
    numeric: true,
    text: (r) => r.metallicity.toFixed(2),
  },
  {
    key: 'planets',
    label: 'Planets',
    title: 'Planets, giants included',
    numeric: true,
    text: (r) => String(r.planets),
  },
  {
    key: 'giants',
    label: 'Giants',
    title: 'Gas giants and ice giants',
    numeric: true,
    text: (r) => String(giantsIn(r)),
  },
  {
    key: 'moons',
    label: 'Moons',
    title: 'Moons of all the planets',
    numeric: true,
    text: (r) => String(r.moons),
  },
  {
    key: 'smallBodies',
    label: 'Small',
    unit: 'bodies',
    title: 'Asteroids, dwarf planets and comets',
    numeric: true,
    text: (r) => String(smallBodiesIn(r)),
  },
  {
    key: 'temperate',
    label: 'Temp.',
    unit: 'planets',
    title: 'Temperate planets: rocky or icy, at 200 to 300 K',
    numeric: true,
    text: (r) => String(r.temperate),
  },
  {
    key: 'oceans',
    label: 'Ocean',
    title: 'Planets and large moons with a surface ocean today',
    numeric: true,
    text: (r) => String(r.oceans),
  },
  {
    key: 'subNeptunes',
    label: 'Sub-N.',
    title: 'Sub-Neptunes: planets that kept a thin hydrogen envelope',
    numeric: true,
    text: (r) => String(r.subNeptunes),
  },
  {
    key: 'living',
    label: 'Life',
    title: 'Planets and large moons with life on the surface today',
    numeric: true,
    text: (r) => String(r.living),
  },
  {
    key: 'migration',
    label: 'Migr.',
    title: 'Whether the planets moved after they formed',
    numeric: false,
    // A word each, so that the column gives the Materials column its width (S16-28); the cell's
    // tooltip and the pane say it whole.
    text: (r) => MIGRATION_SHORT[r.migration],
  },
];

/**
 * The Materials column (S16-28), after the migration: a cell per raw material, grouped ices, rock,
 * concentrated; sorted by the graded materials rich somewhere. Drawn by `MaterialCells`.
 */
export const MATERIALS_COLUMN = {
  key: 'rich',
  label: 'Materials',
  title:
    'The 15 raw materials: ices, rock, then concentrated ores. Filled: rich somewhere; a dot: lean or bulk; empty: none. Sorted by how many are rich',
} as const satisfies Pick<Column, 'key' | 'label' | 'title'>;

/** The raw materials by group, in the order of `RAW_MATERIAL_IDS`, for the column's cells. */
export const MATERIAL_GROUPS: readonly (readonly RawMaterialId[])[] = (
  ['ices', 'rock', 'concentrated'] as const
).map((group) => RAW_MATERIAL_IDS.filter((id) => rawMaterials[id].group === group));

/** Billions of years, one decimal; two below a billion, so a young star isn't 0.0. */
const ageText = (years: number) => (years / 1e9).toFixed(years < 1e9 ? 2 : 1);

/** "37 of 200" (S14-33). */
export const countText = (shown: number, all: number) => `${shown} of ${all}`;

/** AU, to about three figures, whatever the distance. */
export const auText = (au: number) => `${au < 0.1 ? au.toFixed(3) : au.toFixed(2)} AU`;

type DiagramPlanet = SystemRow['diagram']['planets'][number];

/**
 * What colours a planet in the diagram and the detail pane (S15-39): its present-day surface, or
 * for one with no surface (a giant, a sub-Neptune) its kind.
 */
export type PlanetLook =
  Exclude<SurfaceType, 'gaseous'> | 'sub-neptune' | 'ice-giant' | 'gas-giant';

export const lookOf = ({ kind, surface }: Pick<DiagramPlanet, 'kind' | 'surface'>): PlanetLook =>
  surface !== 'gaseous'
    ? surface
    : kind === 'gas-giant' || kind === 'ice-giant' || kind === 'sub-neptune'
      ? kind
      : 'sub-neptune';

export const LOOK_NAME: Readonly<Record<PlanetLook, string>> = {
  ...SURFACE_SHORT,
  'sub-neptune': 'sub-Neptune',
  'ice-giant': 'ice giant',
  'gas-giant': 'gas giant',
};

/** The diagram in words (S14-35): each planet outward, then the belts and the water line. */
export function diagramText({ diagram, waterLine }: SystemRow): string {
  const planets = diagram.planets.map(
    (p) =>
      `${LOOK_NAME[lookOf(p)]} ${auText(p.a)}${p.moons > 0 ? ` with ${plural(p.moons, 'moon')}` : ''}`,
  );
  return [
    planets.length > 0 ? `Planets: ${planets.join(', ')}` : 'No planets',
    ...diagram.belts.map(beltText),
    `Water line ${auText(waterLine)}`,
  ].join('. ');
}

// ---- The detail pane -------------------------------------------------------------------------

/** "Inner belt 2.10 to 3.30 AU". */
export const beltText = (b: BeltFacts) =>
  `${BELT_NAME[b.group]} ${b.inner.toFixed(2)} to ${auText(b.outer)}`;

const INGREDIENTS: readonly (readonly [keyof MakeUp, string])[] = [
  ['gas', 'gas'],
  ['water', 'water'],
  ['ices', 'other ices'],
  ['rock', 'rock'],
  ['iron', 'iron'],
];

/** "62% rock, 30% water, 8% iron": the largest share first, leaving out those under 1%. */
export function makeUpText(mass: MakeUp): string {
  const total = INGREDIENTS.reduce((sum, [key]) => sum + mass[key], 0);
  return INGREDIENTS.map(([key, name]) => ({ name, percent: (100 * mass[key]) / total }))
    .filter(({ percent }) => percent >= 1)
    .sort((p, q) => q.percent - p.percent)
    .map(({ name, percent }) => `${percent.toFixed(0)}% ${name}`)
    .join(', ');
}

/** Earth masses, to three figures: "318 M⊕", "1.04 M⊕", "0.0123 M⊕". */
export function earthMassText(mass: MakeUp): string {
  const total = INGREDIENTS.reduce((sum, [key]) => sum + mass[key], 0);
  return `${total >= 100 ? total.toFixed(0) : total.toPrecision(3)} M⊕`;
}

/** The star's rows, and what the disk and the migration say about the whole system. */
export function starRows({ star, disk, migration }: SystemSummary): [string, string][] {
  return [
    ['Spectral type', `${star.type} (${STAR_TYPE_NAME[star.type]})`],
    ['Mass', `${star.mass.toFixed(3)} M☉`],
    ['Luminosity', `${formatLuminosity(star.luminosity)} L☉`],
    ['Temperature', `${star.temperature.toFixed(0)} K`],
    ['Age', `${ageText(star.age)} Gyr`],
    ['Metals', `${star.metallicity.toFixed(2)} × Sun`],
    ['Water line', auText(disk.iceLines.water)],
    ['Migration', MIGRATION_NAME[migration]],
  ];
}

/** "1.02 AU · 1.04 M⊕ · 281 K". */
export const planetText = (p: PlanetFacts) =>
  [auText(p.a), earthMassText(p.mass), `${p.temperature.toFixed(0)} K`].join(' · ');

/** The last part of a moon's name: "a" of "Tavira III a". */
export const moonLetter = (m: MoonFacts) => m.name.slice(m.name.lastIndexOf(' ') + 1);

/** A moon's orbit: "12.3 planet radii, e 0.32, backward" (against its planet's spin). */
export const moonOrbitText = (m: MoonFacts, e: number, backward: boolean) =>
  `${m.a.toFixed(1)} planet radii, e ${e.toFixed(2)}${backward ? ', backward' : ''}`;

/** How many small bodies the detail pane lists (S14-36). */
export const LARGEST_COUNT = 5;

/** The largest small bodies, largest first. */
export const largestSmallBodies = (s: SystemSummary): SmallBodyFacts[] =>
  [...s.smallBodies].sort((p, q) => q.radius - p.radius).slice(0, LARGEST_COUNT);

/** "dwarf planet · 2.71 AU, e 0.08". */
export const smallBodyText = (b: SmallBodyFacts) =>
  `${CLASS_NAME[b.class]} · ${auText(b.a)}, e ${b.e.toFixed(2)}`;

/** "30 asteroids, 1 dwarf planet, 7 comets", leaving out those there are none of. */
export function smallBodyCounts({ counts }: SystemSummary): string {
  const parts = [
    counts.asteroids > 0 && plural(counts.asteroids, 'asteroid'),
    counts.dwarfPlanets > 0 && plural(counts.dwarfPlanets, 'dwarf planet'),
    counts.comets > 0 && plural(counts.comets, 'comet'),
  ].filter((part) => part !== false);
  return parts.length > 0 ? parts.join(', ') : 'None';
}
