/**
 * The system browser's words and columns (S14-32 to S14-36 in planning/sprint-14.md). Pure, so
 * they are tested apart from the components.
 */

import {
  RAW_MATERIAL_IDS,
  rawMaterials,
  type RawMaterialId,
} from '../../../foundation/content/materials';
import { AU_KM } from '../../../foundation/math/units';
import { SUN_RADIUS_KM } from '../../../generation/systems/disk';
import { todayStar } from '../../../generation/systems/lateStar';
import { EARTH_RADIUS_KM, KG_PER_EARTH_MASS } from '../../../generation/systems/physical';
import { smallBodiesIn, type SystemRow } from '../../../generation/systems/stats';
import type { BeltClass, StarPhase, SurfaceType } from '../../../model/system/body';
import type {
  BeltFacts,
  MigrationKind,
  MoonFacts,
  MoonOrigin,
  PlanetFacts,
  RingFacts,
  SmallBodyFacts,
  StarType,
  SystemSummary,
} from '../../../generation/systems/types';
import { giantsIn, type SortKey } from '../../store/systemBrowser';
import { formatLuminosity, formatScientific } from '../format';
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

/** A star past the main sequence (S16b-29). */
export const PHASE_NAME: Readonly<Record<StarPhase, string>> = {
  subgiant: 'subgiant',
  'red-giant': 'red giant',
};

/** A word for the table's narrow column, after the type. */
export const PHASE_SHORT: Readonly<Record<StarPhase, string>> = {
  subgiant: 'subg.',
  'red-giant': 'giant',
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
  { key: 'name', label: 'Name', title: "The star's name", numeric: false, text: (r) => r.name },
  {
    key: 'starType',
    label: 'Star',
    title:
      'The type of star, from M (small and red) to F (large and white), and whether it has grown into a subgiant or a red giant',
    numeric: false,
    text: (r) =>
      r.starPhase === 'main-sequence' ? r.starType : `${r.starType} ${PHASE_SHORT[r.starPhase]}`,
  },

  {
    key: 'starMass',
    label: 'Mass',
    unit: 'M☉',
    title: "The star's mass today, in solar masses",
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

/**
 * The Companion column (S16b-29), the last: right of the diagram, so that the arrow at the diagram's
 * edge points at it (S16b-52).
 */
export const COMPANION_COLUMN = {
  key: 'companion',
  label: 'Companion',
  unit: 'AU',
  title: 'A second star, far out: its type and distance',
  numeric: false,
  text: (r) => (r.companion ? `${r.companion.type} ${r.companion.a.toFixed(0)}` : '—'),
} as const satisfies Column;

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

/** "Companion star M (red dwarf), 281 AU away", or "No companion star". */
export const companionText = ({ companion: c }: SystemRow) =>
  c
    ? `Companion star ${c.type} (${STAR_TYPE_NAME[c.type]}), ${c.a.toFixed(0)} AU away`
    : 'No companion star';

/**
 * The diagram in words (S14-35, S16b-29): an evolved star, each planet outward, what the star
 * swallowed, then the belts, the water line and the companion.
 */
export function diagramText(row: SystemRow): string {
  const { diagram, waterLine, starPhase } = row;
  const planets = diagram.planets.map((p) => {
    const has = [
      ...(p.moons > 0 ? [plural(p.moons, 'moon')] : []),
      ...(p.rings === 'bright' ? ['bright rings'] : []),
    ];
    return `${LOOK_NAME[lookOf(p)]} ${auText(p.a)}${has.length > 0 ? ` with ${has.join(' and ')}` : ''}`;
  });
  return [
    ...(starPhase === 'main-sequence' ? [] : [`The star is a ${PHASE_NAME[starPhase]}`]),
    planets.length > 0 ? `Planets: ${planets.join(', ')}` : 'No planets',
    ...(diagram.swallowed.length > 0
      ? [`Swallowed planets: ${diagram.swallowed.map(auText).join(', ')}`]
      : []),
    ...diagram.belts.map(beltText),
    `Water line ${auText(waterLine)}`,
    ...(row.companion ? [companionText(row)] : []),
  ].join('. ');
}

// ---- The detail pane -------------------------------------------------------------------------

/** "Inner belt 2.10 to 3.30 AU". */
export const beltText = (b: Pick<BeltFacts, 'group' | 'inner' | 'outer'>) =>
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

/** Two figures, in words from a million: "5 900", "820 000", "2.8 million", "1.4 billion". */
export function roughCount(n: number): string {
  // Rounded first, so that 999 999 is a million.
  const x = Number(n.toPrecision(2));
  if (x >= 1e9) return `${Number((x / 1e9).toPrecision(2))} billion`;
  if (x >= 1e6) return `${Number((x / 1e6).toPrecision(2))} million`;
  return x.toLocaleString('en-GB');
}

const BELT_CLASS_NAME: Readonly<Record<BeltClass, string>> = {
  stony: 'stony',
  carbonaceous: 'carbon-rich',
  metal: 'metal',
  icy: 'icy',
};

/**
 * What a belt holds beyond its named bodies (S16b-29), a line each: its mass and largest body, how
 * many there are by size, and their kinds by number. Nothing for a belt with no population.
 */
export function beltLines(b: BeltFacts, distance: (km: number) => string): string[] {
  const p = b.population;
  if (!p) return [];
  const mass = p.mass / KG_PER_EARTH_MASS;
  const massText =
    mass >= 1e-3 ? `${Number(mass.toPrecision(2))} M⊕` : formatScientific(mass, 'M⊕', 1);
  const kinds = (Object.entries(p.composition) as [BeltClass, number][])
    .filter(([, share]) => share >= 0.005)
    .sort(([, x], [, y]) => y - x)
    .map(([kind, share]) => `${(100 * share).toFixed(0)}% ${BELT_CLASS_NAME[kind]}`);
  const { over1km, over100km } = p.counts;
  return [
    `${massText} · largest radius ${distance(p.largestRadius)}`,
    `> 1 km radius: ${roughCount(over1km)} · > 100 km: ${roughCount(over100km)}`,
    kinds.join(', '),
  ];
}

/** "Bright ice rings, 1.3 to 2.4 planet radii" (S16b-29). */
export function ringsText(r: RingFacts, planet: Pick<PlanetFacts, 'radius'>): string {
  const radii = (km: number) => (km / (planet.radius * EARTH_RADIUS_KM)).toFixed(1);
  const kind = r.kind === 'bright' ? 'Bright' : 'Faint';
  return `${kind} ${r.composition} rings, ${radii(r.inner)} to ${radii(r.outer)} planet radii`;
}

const starTypeText = (type: StarType, phase?: StarPhase) =>
  `${type} (${phase ? PHASE_NAME[phase] : STAR_TYPE_NAME[type]})`;

/** Solar radii, and AU too once it is a fair part of a planet's orbit. */
const starRadiusText = (suns: number) => {
  const au = (suns * SUN_RADIUS_KM) / AU_KM;
  return `${suns >= 100 ? suns.toFixed(0) : suns.toPrecision(3)} R☉${au >= 0.05 ? ` (${auText(au)})` : ''}`;
};

/** The companion's rows (S16b-29), or null without one. */
export function companionRows({ star }: SystemSummary): [string, string][] | null {
  const c = star.companion;
  if (!c) return null;
  return [
    ['Name', c.name],
    ['Spectral type', starTypeText(c.type)],
    ['Mass', `${c.mass.toFixed(3)} M☉`],
    ['Distance', `${c.a.toFixed(0)} AU, e ${c.e.toFixed(2)}`],
    ['Stable orbits', `out to ${auText(c.stableLimit)}`],
  ];
}

/** "Golla B stretched the orbit of Golla VIII", or null (S16b-8). */
export function kozaiText({ star, kozai, planets }: SystemSummary): string | null {
  const planet = planets.find((p) => p.id === kozai);
  return star.companion && planet
    ? `${star.companion.name} stretched the orbit of ${planet.name}`
    : null;
}

/** "a", "a and b", "a, b and c". */
const listText = (items: readonly string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/**
 * What became of a system whose star left the main sequence (S16b-29), a sentence each: its phase,
 * what it swallowed, and where water thawed. So far that is only ever water under a planet's
 * hydrogen (S16b-15): icy moons don't thaw, so the words say where.
 */
export function evolvedNotes({ star, swallowed, thawed, planets, moons }: SystemSummary): string[] {
  if (!star.late) return [];
  const count = (role: SystemSummary['swallowed'][number]['role']) =>
    swallowed.filter((b) => b.role === role).length;
  const lost = [
    [count('planet'), 'planet', 'planets'] as const,
    [count('moon'), 'moon', 'moons'] as const,
    [count('small-body'), 'small body', 'small bodies'] as const,
  ].flatMap(([n, one, many]) => (n > 0 ? [plural(n, one, many)] : []));
  const thaws = [...planets, ...moons].filter((b) => thawed.includes(b.id));
  // A sub-Neptune is what keeps a hydrogen envelope (S15-14), Hycean or not.
  const hydrogen = (b: PlanetFacts | MoonFacts) => 'kind' in b && b.kind === 'sub-neptune';
  const under = thaws.filter(hydrogen).map((b) => b.name);
  const others = thaws.filter((b) => !hydrogen(b)).map((b) => b.name);
  return [
    star.late.phase === 'subgiant'
      ? 'The star is past its prime and has begun to swell'
      : 'The star is past its prime and has swollen into a red giant',
    ...(lost.length > 0 ? [`It swallowed ${listText(lost)}`] : []),
    ...(under.length > 0
      ? [`Its heat thawed the water under the hydrogen of ${listText(under)}`]
      : []),
    ...(others.length > 0 ? [`Its heat thawed the ice of ${listText(others)}`] : []),
  ];
}

/** The star's rows as it is today (S16b-11), and what the disk and the migration say about the whole system. */
export function starRows({ star: made, disk, migration }: SystemSummary): [string, string][] {
  const star = todayStar(made);
  return [
    ['Spectral type', starTypeText(star.type, star.late?.phase)],
    ['Mass', `${star.mass.toFixed(3)} M☉`],
    ['Radius', starRadiusText(star.radius)],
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
