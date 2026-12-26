/**
 * Comparing many systems (S14-38, S14-39): a range of seeds, one flat row per system, and the
 * statistics over the rows. The system browser, the command-line report (`npm run systems`) and
 * the thousand-seed tests share `rowOf`, so a number means the same in all three.
 */

import { todayStar } from './lateStar';
import { RAW_MATERIAL_IDS, rawMaterials } from '../../foundation/content/materials';
import type { RawMaterialId } from '../../foundation/content/materials';
import { J2000_JD } from '../../foundation/math/time';
import { convertSystem } from './convert';
import { runStages, summaryOf } from './generate';
import { normaliseSeed, seedProblem } from './seed';
import type { Deposit, DepositGrade, SurfaceType, WorldFacts } from '../../model/system/body';
import type {
  BeltFacts,
  MigrationKind,
  MoonOrigin,
  PlanetFacts,
  StarType,
  SystemSummary,
} from './types';

// ---- Ranges of seeds -------------------------------------------------------------------------

/** The seeds prefix+from, prefix+(from + 1)…: "Tavira" from 1 gives Tavira1, Tavira2… (S14-29). */
export interface SeedRange {
  prefix: string;
  from: number;
  count: number;
}

/** The most seeds the browser makes at once (S14-29). */
export const MAX_RANGE_COUNT = 1000;

/** Why a range is refused, in words, or null if it is valid. The report allows a larger count. */
export function seedRangeProblem(r: SeedRange, maxCount = MAX_RANGE_COUNT): string | null {
  if (!Number.isInteger(r.count) || r.count < 1 || r.count > maxCount) {
    return `The count must be a whole number from 1 to ${maxCount}`;
  }
  const last = r.from + r.count - 1;
  if (!Number.isInteger(r.from) || r.from < 0) {
    return 'The first number must be a whole number, 0 or more';
  }
  // Beyond this, adding 1 can give the same number again.
  if (!Number.isSafeInteger(last)) return 'The first number is too large';
  // The last seed is the longest, and only the prefix can hold anything else that is wrong.
  return seedProblem(r.prefix + r.from) ?? seedProblem(r.prefix + last);
}

/** A valid range's seeds, in order and in canonical form. */
export function seedsOf(r: SeedRange): string[] {
  return Array.from({ length: r.count }, (_, k) => normaliseSeed(r.prefix + (r.from + k)));
}

// ---- Rows ------------------------------------------------------------------------------------

/** One line of the browser and the report: flat, small, plain data. */
export interface SystemRow {
  seed: string;
  /** The star's name. */
  name: string;
  starType: StarType;
  /** Solar masses. */
  starMass: number;
  /** Relative to the Sun's. */
  luminosity: number;
  /** Years. */
  age: number;
  /** Relative to the Sun's (1 = solar). */
  metallicity: number;
  migration: MigrationKind;
  planets: number;
  gasGiants: number;
  iceGiants: number;
  /** Planets that count as temperate (S14-34). */
  temperate: number;
  moons: number;
  diskMoons: number;
  capturedMoons: number;
  impactMoons: number;
  asteroids: number;
  dwarfPlanets: number;
  comets: number;
  /** AU: the first and last planets' semi-major axes. 0 for no planets (rare M dwarfs form none). */
  innermost: number;
  outermost: number;
  /** AU. */
  waterLine: number;
  /** Planets and large moons with a surface ocean today (S15-39). */
  oceans: number;
  /** Planets that kept a hydrogen envelope (S15-14). */
  subNeptunes: number;
  /** Hycean worlds (S15-18). */
  hycean: number;
  /** Planets and large moons with surface life today (life under ice is hidden, S15-27). */
  living: number;
  /** Planets whose seas boiled in a runaway greenhouse at some time (S15-21). */
  runaway: number;
  /** The best grade of each material anywhere in the system (S16-25). */
  materials: Record<RawMaterialId, MaterialGrade>;
  /** Graded materials with a rich deposit somewhere. */
  rich: number;
  /** The most materials one body holds, and its name ('' when no body holds any). */
  mostOnOneBody: { count: number; body: string };
  /** Planets and large moons that ever had surface life, living or dead today (S16-1). */
  livedOnce: number;
  /** Bodies with life under their ice today (hidden from the player, S15-27). */
  lifeUnderIce: number;
  /**
   * The materials of each body with deposits, a bit per material in the order of
   * `RAW_MATERIAL_IDS` (bit k for the k-th), for what is found together (S16-26).
   */
  bodyMaterials: number[];
  /** What the browser's diagram draws (S14-35). */
  diagram: {
    /** Outward; a in AU, radius in Earth radii; the present-day surface colours it (S15-39). */
    planets: {
      a: number;
      radius: number;
      kind: PlanetFacts['kind'];
      surface: SurfaceType;
      moons: number;
    }[];
    belts: BeltFacts[];
  };
}

/** Equilibrium temperatures that count as temperate, K: roughly from Mars to Venus (S14-34). */
export const TEMPERATE_RANGE: readonly [number, number] = [200, 300];

/** S14-34: a solid planet at a mild temperature. For browsing only, not a game rule. */
export const isTemperate = ({ kind, temperature }: Pick<PlanetFacts, 'kind' | 'temperature'>) =>
  (kind === 'rocky' || kind === 'icy') &&
  temperature >= TEMPERATE_RANGE[0] &&
  temperature <= TEMPERATE_RANGE[1];

/** A material's best grade in a system, or 'none' (S16-25). */
export type MaterialGrade = DepositGrade | 'none';

/** Best first. A material is graded (lean, rich) or bulk only, so one order serves for all. */
const GRADE_RANK: Record<MaterialGrade, number> = { none: 0, bulk: 1, lean: 2, rich: 3 };

/** Each material's place in `RAW_MATERIAL_IDS`, and its bit in `bodyMaterials`. */
const INDEX = Object.fromEntries(RAW_MATERIAL_IDS.map((id, k) => [id, k])) as Record<
  RawMaterialId,
  number
>;
const GRADES: readonly MaterialGrade[] = ['none', 'bulk', 'lean', 'rich'];

/** The bits set in a mask. */
const bitCount = (mask: number) => {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n++;
  return n;
};

/** What the deposits of every body in a summary come to (S16-25, S16-26). */
function depositsOf(
  summary: SystemSummary,
): Pick<SystemRow, 'materials' | 'rich' | 'mostOnOneBody' | 'bodyMaterials'> {
  const rank = RAW_MATERIAL_IDS.map(() => 0);
  const mostOnOneBody = { count: 0, body: '' };
  const bodyMaterials: number[] = [];
  const read = ({ name, deposits }: { name: string; deposits: readonly Deposit[] }) => {
    if (deposits.length === 0) return;
    let mask = 0;
    for (const { material, grade } of deposits) {
      const k = INDEX[material];
      mask |= 1 << k;
      rank[k] = Math.max(rank[k]!, GRADE_RANK[grade]);
    }
    bodyMaterials.push(mask);
    const count = bitCount(mask);
    if (count > mostOnOneBody.count) Object.assign(mostOnOneBody, { count, body: name });
  };
  summary.planets.forEach(read);
  summary.moons.forEach(read);
  summary.smallBodies.forEach(read);
  return {
    materials: recordOf(RAW_MATERIAL_IDS, (id) => GRADES[rank[INDEX[id]]!]!),
    rich: rank.filter((r) => r === GRADE_RANK.rich).length,
    mostOnOneBody,
    bodyMaterials,
  };
}

export function rowOf(summary: SystemSummary): SystemRow {
  const { star, counts, planets, moons, belts, hidden } = summary;
  const ofOrigin = (origin: MoonOrigin) => moons.filter((m) => m.origin === origin).length;
  const worlds = [...planets.map((p) => p.world), ...moons.flatMap((m) => m.world ?? [])];
  const countWorlds = (test: (w: WorldFacts) => boolean) => worlds.filter(test).length;
  return {
    seed: summary.seed,
    name: summary.name,
    starType: star.type,
    // Today's (S16b-11): a red giant's, not its turnoff's.
    starMass: todayStar(star).mass,
    luminosity: todayStar(star).luminosity,
    age: star.age,
    metallicity: star.metallicity,
    migration: summary.migration,
    planets: counts.planets,
    gasGiants: counts.gasGiants,
    iceGiants: counts.iceGiants,
    temperate: planets.filter(isTemperate).length,
    moons: counts.moons,
    diskMoons: ofOrigin('disk'),
    capturedMoons: ofOrigin('capture'),
    impactMoons: ofOrigin('impact'),
    asteroids: counts.asteroids,
    dwarfPlanets: counts.dwarfPlanets,
    comets: counts.comets,
    innermost: planets[0]?.a ?? 0,
    outermost: planets.at(-1)?.a ?? 0,
    waterLine: summary.disk.iceLines.water,
    oceans: countWorlds((w) => w.ocean === 'surface'),
    subNeptunes: planets.filter((p) => p.kind === 'sub-neptune').length,
    hycean: countWorlds((w) => w.surface === 'hycean'),
    living: countWorlds((w) => w.life !== 'none'),
    runaway: planets.filter((p) => p.runaway).length,
    ...depositsOf(summary),
    livedOnce: [...planets, ...moons].filter(
      ({ id, world }) => (world && world.life !== 'none') || hidden[id]?.lifeEnded !== undefined,
    ).length,
    lifeUnderIce: Object.values(hidden).filter((h) => h.lifeUnderIce).length,
    diagram: {
      planets: planets.map(({ id, a, radius, kind, world }) => ({
        a,
        radius,
        kind,
        surface: world.surface,
        moons: moons.filter((m) => m.planetId === id).length,
      })),
      belts: belts.map((b) => ({ ...b })),
    },
  };
}

/** A row per seed. Throws an error that names the seed if its system can't be made. */
export function systemRows(seeds: readonly string[]): SystemRow[] {
  return seeds.map((seed) => {
    try {
      // `generateSystem` without copying the history or the summary's lists, which a row only
      // reads. The epoch only dates the positions, which a row doesn't hold.
      const ws = runStages(normaliseSeed(seed));
      return rowOf(summaryOf(ws, convertSystem(ws, J2000_JD), false));
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      throw new Error(`Seed "${seed}": ${reason}`, { cause: e });
    }
  });
}

/** Asteroids, dwarf planets and comets together (decision 630). */
export const smallBodiesIn = (r: SystemRow) => r.asteroids + r.dwarfPlanets + r.comets;

const hasBelt = (r: SystemRow, group: BeltFacts['group']) =>
  r.diagram.belts.some((b) => b.group === group);

// ---- Statistics ------------------------------------------------------------------------------

/** What a system can have, with the report's label for it. */
const BASE_FEATURES = {
  gasGiant: ['a gas giant', (r) => r.gasGiants > 0],
  iceGiant: ['an ice giant', (r) => r.iceGiants > 0],
  temperate: ['a temperate planet', (r) => r.temperate > 0],
  moon: ['a moon', (r) => r.moons > 0],
  diskMoon: ['a disk moon', (r) => r.diskMoons > 0],
  capturedMoon: ['a captured moon', (r) => r.capturedMoons > 0],
  impactMoon: ['an impact moon', (r) => r.impactMoons > 0],
  innerBelt: ['an inner belt', (r) => hasBelt(r, 'inner-belt')],
  outerBelt: ['an outer belt', (r) => hasBelt(r, 'outer-belt')],
  bothBelts: ['both belts', (r) => r.diagram.belts.length === 2],
  noBelt: ['no belt', (r) => r.diagram.belts.length === 0],
  dwarfPlanet: ['a dwarf planet', (r) => r.dwarfPlanets > 0],
  surfaceOcean: ['a surface ocean', (r) => r.oceans > 0],
  subNeptune: ['a sub-Neptune', (r) => r.subNeptunes > 0],
  hycean: ['a Hycean world', (r) => r.hycean > 0],
  life: ['surface life', (r) => r.living > 0],
  lifeEver: ['surface life ever', (r) => r.livedOnce > 0],
  lifeUnderIce: ['life under ice', (r) => r.lifeUnderIce > 0],
  runaway: ['a runaway greenhouse', (r) => r.runaway > 0],
} as const satisfies Record<string, readonly [string, (r: SystemRow) => boolean]>;

type Feature = readonly [string, (r: SystemRow) => boolean];

/** The materials that come lean or rich. */
type GradedMaterial = {
  [K in RawMaterialId]: (typeof rawMaterials)[K]['graded'] extends true ? K : never;
}[RawMaterialId];

const GRADED = RAW_MATERIAL_IDS.filter((id) => rawMaterials[id].graded) as GradedMaterial[];

/** "any …" for each material, then "a rich …" for each graded one (S16-25). */
const MATERIAL_FEATURES = Object.fromEntries([
  ...RAW_MATERIAL_IDS.map((id): [string, Feature] => [
    `any-${id}`,
    [`any ${rawMaterials[id].name.toLowerCase()}`, (r) => r.materials[id] !== 'none'],
  ]),
  ...GRADED.map((id): [string, Feature] => [
    `rich-${id}`,
    [`a rich ${rawMaterials[id].name.toLowerCase()}`, (r) => r.materials[id] === 'rich'],
  ]),
]) as Record<`any-${RawMaterialId}` | `rich-${GradedMaterial}`, Feature>;

const FEATURES: Record<keyof typeof BASE_FEATURES | keyof typeof MATERIAL_FEATURES, Feature> = {
  ...BASE_FEATURES,
  ...MATERIAL_FEATURES,
};

/** The numbers worth comparing, with the report's label and digits after the point. */
const NUMBERS = {
  starMass: ['star mass, Suns', 2, (r) => r.starMass],
  luminosity: ['luminosity, Suns', 3, (r) => r.luminosity],
  age: ['age, billion years', 1, (r) => r.age / 1e9],
  metallicity: ['metals, Suns', 2, (r) => r.metallicity],
  planets: ['planets', 1, (r) => r.planets],
  gasGiants: ['gas giants', 1, (r) => r.gasGiants],
  iceGiants: ['ice giants', 1, (r) => r.iceGiants],
  temperate: ['temperate planets', 1, (r) => r.temperate],
  moons: ['moons', 1, (r) => r.moons],
  diskMoons: ['disk moons', 1, (r) => r.diskMoons],
  capturedMoons: ['captured moons', 1, (r) => r.capturedMoons],
  impactMoons: ['impact moons', 1, (r) => r.impactMoons],
  smallBodies: ['small bodies', 1, smallBodiesIn],
  asteroids: ['asteroids', 1, (r) => r.asteroids],
  dwarfPlanets: ['dwarf planets', 1, (r) => r.dwarfPlanets],
  comets: ['comets', 1, (r) => r.comets],
  innermost: ['innermost planet, AU', 3, (r) => r.innermost],
  outermost: ['outermost planet, AU', 1, (r) => r.outermost],
  waterLine: ['water line, AU', 2, (r) => r.waterLine],
  oceans: ['surface oceans', 2, (r) => r.oceans],
  subNeptunes: ['sub-Neptunes', 1, (r) => r.subNeptunes],
  hycean: ['Hycean worlds', 3, (r) => r.hycean],
  living: ['living worlds', 2, (r) => r.living],
  runaway: ['runaway greenhouses', 1, (r) => r.runaway],
  rich: ['rich materials', 1, (r) => r.rich],
  mostOnOneBody: ['most on one body', 1, (r) => r.mostOnOneBody.count],
} as const satisfies Record<string, readonly [string, number, (r: SystemRow) => number]>;

export type SystemFeature = keyof typeof FEATURES;
export type SystemNumber = keyof typeof NUMBERS;

const STAR_TYPES: readonly StarType[] = ['M', 'K', 'G', 'F'];
const MIGRATIONS: readonly MigrationKind[] = ['none', 'compact-chain', 'hot-giant', 'grand-tack'];

/** How a number is spread over the systems. Quantiles are nearest rank, so each is a real value. */
export interface Spread {
  min: number;
  p5: number;
  median: number;
  mean: number;
  p95: number;
  max: number;
}

/** Statistics over some systems. Shares are from 0 to 1. All 0 when there are no systems. */
export interface GroupStatistics {
  systems: number;
  starTypes: Record<StarType, number>;
  migration: Record<MigrationKind, number>;
  /** The share of systems with at least one. */
  having: Record<SystemFeature, number>;
  /** Per system; `age` in billions of years, the others in the row's units. */
  numbers: Record<SystemNumber, Spread>;
}

/** Over all the systems, and by type of star. */
export interface SystemStatistics extends GroupStatistics {
  byStarType: Record<StarType, GroupStatistics>;
  /**
   * What is found together (S16-26): over every body with deposits, `together[a][b]` is the share
   * of the bodies holding a that also hold b (1 on the diagonal; 0 where no body holds a).
   */
  together: Record<RawMaterialId, Record<RawMaterialId, number>>;
}

function spreadOf(values: readonly number[]): Spread {
  if (values.length === 0) return { min: 0, p5: 0, median: 0, mean: 0, p95: 0, max: 0 };
  const sorted = [...values].sort((p, q) => p - q);
  const quantile = (q: number) => sorted[Math.max(Math.ceil(q * sorted.length) - 1, 0)]!;
  return {
    min: sorted[0]!,
    p5: quantile(0.05),
    median: quantile(0.5),
    mean: sorted.reduce((sum, x) => sum + x, 0) / sorted.length,
    p95: quantile(0.95),
    max: sorted.at(-1)!,
  };
}

const keysOf = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

const recordOf = <K extends string, V>(keys: readonly K[], value: (key: K) => V) =>
  Object.fromEntries(keys.map((k) => [k, value(k)])) as Record<K, V>;

function groupStatistics(rows: readonly SystemRow[]): GroupStatistics {
  const share = (test: (r: SystemRow) => boolean) =>
    rows.length === 0 ? 0 : rows.filter(test).length / rows.length;
  return {
    systems: rows.length,
    starTypes: recordOf(STAR_TYPES, (type) => share((r) => r.starType === type)),
    migration: recordOf(MIGRATIONS, (kind) => share((r) => r.migration === kind)),
    having: recordOf(keysOf(FEATURES), (key) => share(FEATURES[key][1])),
    numbers: recordOf(keysOf(NUMBERS), (key) => spreadOf(rows.map(NUMBERS[key][2]))),
  };
}

/** S16-26, from the rows' `bodyMaterials`. */
export function togetherOf(
  masks: Iterable<number>,
): Record<RawMaterialId, Record<RawMaterialId, number>> {
  const n = RAW_MATERIAL_IDS.length;
  // pairs[a * n + b]: bodies holding both a and b; the diagonal, those holding a.
  const pairs = new Array<number>(n * n).fill(0);
  for (const mask of masks) {
    for (let a = 0; a < n; a++) {
      if ((mask & (1 << a)) === 0) continue;
      for (let b = 0; b < n; b++) if ((mask & (1 << b)) !== 0) pairs[a * n + b]!++;
    }
  }
  return recordOf(RAW_MATERIAL_IDS, (a) => {
    const holding = pairs[INDEX[a] * n + INDEX[a]]!;
    return recordOf(RAW_MATERIAL_IDS, (b) =>
      holding === 0 ? 0 : pairs[INDEX[a] * n + INDEX[b]]! / holding,
    );
  });
}

export function aggregateRows(rows: readonly SystemRow[]): SystemStatistics {
  return {
    ...groupStatistics(rows),
    byStarType: recordOf(STAR_TYPES, (type) =>
      groupStatistics(rows.filter((r) => r.starType === type)),
    ),
    together: togetherOf(rows.flatMap((r) => r.bodyMaterials)),
  };
}

// ---- Text ------------------------------------------------------------------------------------

const LABEL_WIDTH = 26;
const CELL_WIDTH = 9;

const line = (label: string, cells: readonly string[]) =>
  label.padEnd(LABEL_WIDTH) + cells.map((c) => c.padStart(CELL_WIDTH)).join('');

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/** Short names for the columns of what is found together (S16-26): at most 7 letters, to keep two spaces between them. */
const SHORT_NAMES: Record<RawMaterialId, string> = {
  'water-ice': 'water',
  'carbon-dioxide': 'CO2',
  methane: 'methane',
  ammonia: 'ammonia',
  nitrogen: 'N2',
  'carbonaceous-rock': 'carbon.',
  'silicate-rock': 'silic.',
  'iron-nickel': 'Fe-Ni',
  'light-metal-ore': 'light',
  'sulfide-ore': 'sulfide',
  'rare-earth-ore': 'REE',
  'uranium-ore': 'uranium',
  'platinum-ore': 'PGM',
  phosphate: 'phosph.',
  salts: 'salts',
};

/** The report's table of what is found together, unless all are asked for: the five concentrated
 *  materials with a grade, iron-nickel and light metals (S16-26). */
const TOGETHER_SHORT: readonly RawMaterialId[] = [
  'iron-nickel',
  'light-metal-ore',
  'sulfide-ore',
  'rare-earth-ore',
  'uranium-ore',
  'platinum-ore',
  'phosphate',
];

export interface ReportOptions {
  /** The table of what is found together for all 15 materials (`--together`). */
  allTogether?: boolean;
}

/** The statistics as plain text tables, for the command line (S14-38). */
export function reportText(s: SystemStatistics, options: ReportOptions = {}): string {
  if (s.systems === 0) return 'No systems.';
  const types = STAR_TYPES.filter((type) => s.byStarType[type].systems > 0);
  const groups: GroupStatistics[] = [s, ...types.map((type) => s.byStarType[type])];
  const byGroup = (label: string, cell: (g: GroupStatistics) => string) =>
    line(label, groups.map(cell));
  const heading = (label: string) => line(label, ['All', ...types]);
  return [
    heading('Star type'),
    byGroup('systems', (g) => String(g.systems)),
    byGroup('share', (g) => percent(g.systems / s.systems)),
    '',
    heading('Systems with'),
    ...keysOf(BASE_FEATURES).map((key) =>
      byGroup(BASE_FEATURES[key][0], (g) => percent(g.having[key])),
    ),
    '',
    heading('Materials'),
    ...keysOf(MATERIAL_FEATURES).map((key) =>
      byGroup(MATERIAL_FEATURES[key][0], (g) => percent(g.having[key])),
    ),
    '',
    heading('Migration'),
    ...MIGRATIONS.map((kind) => byGroup(kind, (g) => percent(g.migration[kind]))),
    '',
    heading('Mean per system'),
    ...keysOf(NUMBERS).map((key) =>
      byGroup(NUMBERS[key][0], (g) => g.numbers[key].mean.toFixed(NUMBERS[key][1])),
    ),
    '',
    line('Spread', ['min', '5%', 'median', 'mean', '95%', 'max']),
    ...keysOf(NUMBERS).map((key) => {
      const { min, p5, median, mean, p95, max } = s.numbers[key];
      const cells = [min, p5, median, mean, p95, max].map((x) => x.toFixed(NUMBERS[key][1]));
      return line(NUMBERS[key][0], cells);
    }),
    '',
    ...togetherText(s.together, options.allTogether ? RAW_MATERIAL_IDS : TOGETHER_SHORT),
  ].join('\n');
}

function togetherText(
  together: SystemStatistics['together'],
  materials: readonly RawMaterialId[],
): string[] {
  return [
    'Bodies with (row) that also hold (column)',
    line(
      '',
      materials.map((b) => SHORT_NAMES[b]),
    ),
    ...materials.map((a) =>
      line(
        rawMaterials[a].name.toLowerCase(),
        materials.map((b) => percent(together[a][b])),
      ),
    ),
  ];
}

/**
 * The CSV's columns: a row's fields in order, then the diagram's belts as 1 or 0, then each
 * material's best grade, headed by its ID (S16-25).
 */
const CSV_FIELDS = [
  'seed',
  'name',
  'starType',
  'starMass',
  'luminosity',
  'age',
  'metallicity',
  'migration',
  'planets',
  'gasGiants',
  'iceGiants',
  'temperate',
  'moons',
  'diskMoons',
  'capturedMoons',
  'impactMoons',
  'asteroids',
  'dwarfPlanets',
  'comets',
  'innermost',
  'outermost',
  'waterLine',
  'oceans',
  'subNeptunes',
  'hycean',
  'living',
  'runaway',
  'livedOnce',
  'lifeUnderIce',
  'rich',
] as const satisfies readonly (keyof SystemRow)[];

const csvCell = (x: string | number) => {
  const text = String(x);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** A header and a line per system, with the numbers unrounded and in the row's units (S14-38). */
export function csvText(rows: readonly SystemRow[]): string {
  const lines = rows.map((r) => [
    ...CSV_FIELDS.map((field) => r[field]),
    Number(hasBelt(r, 'inner-belt')),
    Number(hasBelt(r, 'outer-belt')),
    ...RAW_MATERIAL_IDS.map((id) => r.materials[id]),
  ]);
  return [[...CSV_FIELDS, 'innerBelt', 'outerBelt', ...RAW_MATERIAL_IDS], ...lines]
    .map((cells) => cells.map(csvCell).join(','))
    .join('\n');
}
