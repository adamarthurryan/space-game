/**
 * Detailed body statistics (sprint 16c's look, `planning/notes/stats-16c.md`): per system, per
 * planet and per stepped moon, by quintiles and shares, with each moon's and planet's "profile",
 * so that one figure such as the plain moons' share can be seen split into what makes it up.
 * Worked out from the summaries, apart from `rowOf`, so the browser's rows cost nothing more.
 * The Solar System's column comes from the hand-classified `solarReference.ts`, through the same
 * `SystemRecord` and the same `detailStatistics`.
 */

import { RAW_MATERIAL_IDS, rawMaterials } from '../../foundation/content/materials';
import type { RawMaterialId } from '../../foundation/content/materials';
import {
  ATMOSPHERE_GASES,
  CRATERING_LEVELS,
  OCEAN_STATES,
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  WORLD_TRAITS,
  type AtmosphereGas,
  type Cratering,
  type Deposit,
  type OngoingProcess,
  type SurfaceType,
  type WorldFacts,
  type WorldTrait,
} from '../../model/system/body';
import { convertFacts } from './convert';
import { runStages, summaryOf } from './generate';
import { normaliseSeed } from './seed';
import type { MaterialGrade } from './stats';
import type { MoonOrigin, PlanetKind, SystemSummary } from '../../model/system/record';

// ---- Records ---------------------------------------------------------------------------------

/** Air of at least this, bar, is thick for these statistics (as `TITAN_NITROGEN`). */
export const THICK_AIR_BAR = 0.1;

/** None; under `THICK_AIR_BAR`; at least that; or a giant's or sub-Neptune's envelope, with no surface. */
export type AirClass = 'none' | 'thin' | 'thick' | 'envelope';
export const AIR_CLASSES: readonly AirClass[] = ['none', 'thin', 'thick', 'envelope'];

export const OCEANS: readonly WorldFacts['ocean'][] = OCEAN_STATES;

/** What the statistics read of a world: the generator's `WorldFacts`, or a hand-classified body. */
export interface WorldRecord {
  surface: SurfaceType;
  /** In `WORLD_TRAITS` order. */
  traits: readonly WorldTrait[];
  /** In `ONGOING_PROCESSES` order. */
  ongoing: readonly OngoingProcess[];
  air: AirClass;
  /** 'none' when airless. */
  mainGas: AtmosphereGas;
  ocean: WorldFacts['ocean'];
  volcanic: boolean;
  /** Its craters today (S16c-37); absent without a surface. */
  cratering?: Cratering;
}

export interface PlanetRecord extends WorldRecord {
  kind: PlanetKind;
  /** All its moons, by origin. */
  moons: Record<MoonOrigin, number>;
  /** Its moons above the major-body mass, by origin. */
  steppedMoons: Record<MoonOrigin, number>;
}

/** A moon above the major-body mass (a stepped moon). */
export interface MoonRecord extends WorldRecord {
  origin: MoonOrigin;
  /** km. */
  radius: number;
}

/** One system as the detailed statistics see it. */
export interface SystemRecord {
  planets: PlanetRecord[];
  moons: MoonRecord[];
  /** Moons below the major-body mass, with no world. */
  smallMoons: number;
  /** Each material's best grade on planets and moons, and on every body (asteroids and comets too). */
  materials: {
    planetsAndMoons: Record<RawMaterialId, MaterialGrade>;
    all: Record<RawMaterialId, MaterialGrade>;
  };
  /** Each planet's and each stepped moon's own materials; the generator's only. */
  bodyMaterials?: { planets: BodyMaterials[]; moons: BodyMaterials[] };
}
export type BodyMaterials = Record<RawMaterialId, MaterialGrade>;

/** The five materials concentrated by a body's history (S16-11's third table, salts aside). */
export const CONCENTRATED: readonly RawMaterialId[] = [
  'sulfide-ore',
  'rare-earth-ore',
  'uranium-ore',
  'platinum-ore',
  'phosphate',
];

export const MOON_ORIGINS: readonly MoonOrigin[] = ['disk', 'impact', 'capture'];
export const PLANET_KINDS: readonly PlanetKind[] = [
  'rocky',
  'icy',
  'sub-neptune',
  'ice-giant',
  'gas-giant',
];

export const airClassOf = (w: WorldFacts): AirClass =>
  w.atmosphere.pressure === undefined
    ? 'envelope'
    : w.atmosphere.main === 'none'
      ? 'none'
      : w.atmosphere.pressure < THICK_AIR_BAR
        ? 'thin'
        : 'thick';

export const worldRecordOf = (w: WorldFacts): WorldRecord => ({
  surface: w.surface,
  traits: w.traits,
  ongoing: w.ongoing,
  air: airClassOf(w),
  mainGas: w.atmosphere.main,
  ocean: w.ocean,
  volcanic: w.volcanic,
  ...(w.cratering ? { cratering: w.cratering } : {}),
});

const GRADE_RANK: Record<MaterialGrade, number> = { none: 0, bulk: 1, lean: 2, rich: 3 };
const GRADES: readonly MaterialGrade[] = ['none', 'bulk', 'lean', 'rich'];

/** Each material's best grade over some bodies' deposits. */
export function bestGrades(
  bodies: Iterable<{ deposits: readonly Deposit[] }>,
): Record<RawMaterialId, MaterialGrade> {
  const best = Object.fromEntries(RAW_MATERIAL_IDS.map((id) => [id, 0])) as Record<
    RawMaterialId,
    number
  >;
  for (const { deposits } of bodies) {
    for (const { material, grade } of deposits) {
      best[material] = Math.max(best[material], GRADE_RANK[grade]);
    }
  }
  return Object.fromEntries(RAW_MATERIAL_IDS.map((id) => [id, GRADES[best[id]]!])) as Record<
    RawMaterialId,
    MaterialGrade
  >;
}

const noMoons = (): Record<MoonOrigin, number> => ({ disk: 0, impact: 0, capture: 0 });

export function systemRecordOf(
  summary: Pick<SystemSummary, 'planets' | 'moons' | 'smallBodies'>,
): SystemRecord {
  const planets = summary.planets.map((p): PlanetRecord => {
    const moons = noMoons();
    const steppedMoons = noMoons();
    for (const m of summary.moons) {
      if (m.planetId !== p.id) continue;
      moons[m.origin]++;
      if (m.world) steppedMoons[m.origin]++;
    }
    return { ...worldRecordOf(p.world), kind: p.kind, moons, steppedMoons };
  });
  const moons = summary.moons.flatMap((m): MoonRecord[] =>
    m.world ? [{ ...worldRecordOf(m.world), origin: m.origin, radius: m.radius }] : [],
  );
  return {
    planets,
    moons,
    smallMoons: summary.moons.length - moons.length,
    materials: {
      planetsAndMoons: bestGrades([...summary.planets, ...summary.moons]),
      all: bestGrades([...summary.planets, ...summary.moons, ...summary.smallBodies]),
    },
    bodyMaterials: {
      planets: summary.planets.map((p) => bestGrades([p])),
      moons: summary.moons.flatMap((m) => (m.world ? [bestGrades([m])] : [])),
    },
  };
}

/** A record per seed, as `systemRows` makes rows. Throws an error that names the seed. */
export function systemRecords(seeds: readonly string[]): SystemRecord[] {
  return seeds.map((seed) => {
    try {
      const ws = runStages(normaliseSeed(seed));
      return systemRecordOf(summaryOf(ws, convertFacts(ws), false));
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      throw new Error(`Seed "${seed}": ${reason}`, { cause: e });
    }
  });
}

// ---- Statistics ------------------------------------------------------------------------------

/** Nearest-rank quantiles (as `stats.ts`'s spreads), so each is a real value; all 0 for none. */
export interface Quintiles {
  min: number;
  p20: number;
  p40: number;
  p60: number;
  p80: number;
  max: number;
  mean: number;
}

export function quintilesOf(values: readonly number[]): Quintiles {
  if (values.length === 0) return { min: 0, p20: 0, p40: 0, p60: 0, p80: 0, max: 0, mean: 0 };
  const sorted = [...values].sort((p, q) => p - q);
  const at = (q: number) => sorted[Math.max(Math.ceil(q * sorted.length) - 1, 0)]!;
  return {
    min: sorted[0]!,
    p20: at(0.2),
    p40: at(0.4),
    p60: at(0.6),
    p80: at(0.8),
    max: sorted.at(-1)!,
    mean: sorted.reduce((sum, x) => sum + x, 0) / sorted.length,
  };
}

/** A table of shares: a value per column, null where the column has nothing to share. */
export interface ShareTable {
  title: string;
  columns: string[];
  /** How many items each column holds. */
  counts: number[];
  rows: { label: string; shares: (number | null)[] }[];
}

/** A table of spreads, one row per number. */
export interface QuintileTable {
  title: string;
  /** `n`: how many values each row's spread is over. */
  rows: { label: string; n: number; q: Quintiles }[];
}

/** A profile: a world's surface, air, ocean, volcanism and traits in words, and how many have it. */
export interface Profile {
  key: string;
  count: number;
  share: number;
}

export interface DetailStatistics {
  systems: number;
  planets: number;
  moons: number;
  smallMoons: number;
  perSystem: QuintileTable;
  materials: ShareTable;
  /** Of the generator's bodies only, as `basins`. */
  bodyMaterials: ShareTable;
  richTogether: ShareTable;
  planetShares: ShareTable;
  planetMoons: ShareTable;
  moonsPerPlanet: QuintileTable;
  moonShares: ShareTable;
  /** Of the generator's bodies only. */
  basins: QuintileTable;
  planetProfiles: Profile[];
  moonProfiles: Profile[];
}

const AIR_WORDS: Record<AirClass, string> = {
  none: 'airless',
  thin: 'thin',
  thick: 'thick',
  envelope: 'envelope',
};
const OCEAN_WORDS: Record<WorldFacts['ocean'], string> = {
  none: '',
  'small-seas': 'small seas',
  surface: 'surface ocean',
  'under-ice': 'ocean under ice',
  'under-hydrogen': 'ocean under hydrogen',
};

/** "cratered-ice, airless, unlayered, dark-trailing": surface, air, ocean, volcanic, traits. */
export function profileOf(w: WorldRecord): string {
  const air = w.air === 'none' || w.air === 'envelope' ? AIR_WORDS[w.air] : `${w.air} ${w.mainGas}`;
  return [
    w.surface,
    air,
    OCEAN_WORDS[w.ocean],
    w.volcanic ? 'volcanic' : '',
    ...WORLD_TRAITS.filter((t) => w.traits.includes(t)),
  ]
    .filter((part) => part !== '')
    .join(', ');
}

/** Every profile among `worlds`, most common first (ties by key), with its share. */
export function profilesOf(worlds: readonly WorldRecord[]): Profile[] {
  const counts = new Map<string, number>();
  for (const w of worlds) {
    const key = profileOf(w);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .map(([key, count]) => ({ key, count, share: count / worlds.length }))
    .sort((p, q) => q.count - p.count || (p.key < q.key ? -1 : p.key > q.key ? 1 : 0));
}

/** A row's test, and which of the items it is about, all of them by default. */
type Test<T> = readonly [label: string, test: (x: T) => boolean, about?: (x: T) => boolean];

function shareTable<T>(
  title: string,
  groups: readonly Test<T>[],
  items: readonly T[],
  rows: readonly Test<T>[],
): ShareTable {
  const members = groups.map(([, inGroup]) => items.filter(inGroup));
  return {
    title,
    columns: groups.map(([label]) => label),
    counts: members.map((m) => m.length),
    rows: rows.map(([label, test, about]) => ({
      label,
      shares: members.map((all) => {
        const m = about ? all.filter(about) : all;
        return m.length === 0 ? null : m.filter(test).length / m.length;
      }),
    })),
  };
}

const cratered = (w: WorldRecord) => w.cratering !== undefined;
const ICY_SURFACES: ReadonlySet<SurfaceType> = new Set(['icy', 'cratered-ice']);

/** The rows every world table has: surfaces, traits, processes, air, main gas, ocean, volcanic, craters. */
function worldRows(): Test<WorldRecord>[] {
  const gases = ATMOSPHERE_GASES.filter((g) => g !== 'none');
  return [
    ...SURFACE_TYPES.map((s): Test<WorldRecord> => [`surface ${s}`, (w) => w.surface === s]),
    ...WORLD_TRAITS.map((t): Test<WorldRecord> => [`trait ${t}`, (w) => w.traits.includes(t)]),
    ...ONGOING_PROCESSES.map((p): Test<WorldRecord> => [`now ${p}`, (w) => w.ongoing.includes(p)]),
    ...AIR_CLASSES.map((a): Test<WorldRecord> => [`air ${a}`, (w) => w.air === a]),
    ...gases.map((g): Test<WorldRecord> => [
      `main gas ${g}`,
      (w) => w.air !== 'none' && w.mainGas === g,
    ]),
    ...OCEANS.map((o): Test<WorldRecord> => [`ocean ${o}`, (w) => w.ocean === o]),
    ['volcanic', (w) => w.volcanic],
    // Of those whose craters are known: the hand-classified Solar System's aren't given.
    ...CRATERING_LEVELS.map((l): Test<WorldRecord> => [
      `cratering ${l}`,
      (w) => w.cratering?.level === l,
      cratered,
    ]),
    ['any basin', (w) => (w.cratering?.basins ?? 0) > 0, cratered],
    ['a flooded basin', (w) => (w.cratering?.flooded ?? 0) > 0, cratered],
  ];
}

/** Moons' size classes, km of radius. */
export const MOON_SIZES: readonly (readonly [label: string, from: number, to: number])[] = [
  ['r<400', 0, 400],
  ['400-1000', 400, 1000],
  ['1000-2000', 1000, 2000],
  ['r>2000', 2000, Infinity],
];

const sum = (xs: Iterable<number>) => {
  let total = 0;
  for (const x of xs) total += x;
  return total;
};
const isRich = (g: MaterialGrade) => g === 'rich';
const isPresent = (g: MaterialGrade) => g !== 'none';
const countOf = (
  grades: Record<RawMaterialId, MaterialGrade>,
  test: (g: MaterialGrade) => boolean,
) => RAW_MATERIAL_IDS.filter((id) => test(grades[id])).length;
const totalMoons = (p: PlanetRecord) => sum(Object.values(p.moons));

export function detailStatistics(systems: readonly SystemRecord[]): DetailStatistics {
  const planets = systems.flatMap((s) => s.planets);
  const moons = systems.flatMap((s) => s.moons);
  const perSystem = (label: string, value: (s: SystemRecord) => number) => ({
    label,
    n: systems.length,
    q: quintilesOf(systems.map(value)),
  });

  const perSystemRows = [
    perSystem('materials, planets+moons', (s) => countOf(s.materials.planetsAndMoons, isPresent)),
    perSystem('  rich', (s) => countOf(s.materials.planetsAndMoons, isRich)),
    perSystem('materials, all bodies', (s) => countOf(s.materials.all, isPresent)),
    perSystem('  rich', (s) => countOf(s.materials.all, isRich)),
    perSystem('planets', (s) => s.planets.length),
    ...PLANET_KINDS.map((k) =>
      perSystem(`  ${k}`, (s) => s.planets.filter((p) => p.kind === k).length),
    ),
    ...SURFACE_TYPES.map((t) =>
      perSystem(`  surface ${t}`, (s) => s.planets.filter((p) => p.surface === t).length),
    ),
    perSystem('moons', (s) => s.moons.length + s.smallMoons),
    ...MOON_ORIGINS.map((o) => perSystem(`  ${o}`, (s) => sum(s.planets.map((p) => p.moons[o])))),
    perSystem('  smaller (no world)', (s) => s.smallMoons),
    perSystem('stepped moons', (s) => s.moons.length),
    ...MOON_ORIGINS.map((o) =>
      perSystem(`  ${o}`, (s) => s.moons.filter((m) => m.origin === o).length),
    ),
    ...SURFACE_TYPES.map((t) =>
      perSystem(`  surface ${t}`, (s) => s.moons.filter((m) => m.surface === t).length),
    ),
  ];

  const shareOfSystems = (test: (m: SystemRecord['materials']) => boolean) =>
    systems.length === 0 ? null : systems.filter((s) => test(s.materials)).length / systems.length;
  // Each column reads a different grade, so this table is built by hand.
  const materials: ShareTable = {
    title: 'Systems holding each material',
    columns: ['p+m', 'p+m rich', 'all', 'all rich'],
    counts: [0, 0, 0, 0].map(() => systems.length),
    rows: RAW_MATERIAL_IDS.map((id) => {
      const graded = rawMaterials[id].graded;
      return {
        label: rawMaterials[id].name.toLowerCase(),
        shares: [
          shareOfSystems((m) => isPresent(m.planetsAndMoons[id])),
          graded ? shareOfSystems((m) => isRich(m.planetsAndMoons[id])) : null,
          shareOfSystems((m) => isPresent(m.all[id])),
          graded ? shareOfSystems((m) => isRich(m.all[id])) : null,
        ],
      };
    }),
  };

  const owned = (which: 'planets' | 'moons') =>
    systems.flatMap((s) => s.bodyMaterials?.[which] ?? []);
  const holders = [owned('planets'), owned('moons')];
  const shareOf = (all: readonly BodyMaterials[], test: (m: BodyMaterials) => boolean) =>
    all.length === 0 ? null : all.filter(test).length / all.length;
  const bodyMaterials: ShareTable = {
    title: 'Planets and stepped moons by best grade held',
    columns: ['planets', 'lean', 'rich', 'moons', 'lean', 'rich'],
    counts: holders.flatMap((h) => [h.length, h.length, h.length]),
    rows: RAW_MATERIAL_IDS.map((id) => ({
      label: rawMaterials[id].name.toLowerCase(),
      shares: holders.flatMap((h) => [
        shareOf(h, (m) => isPresent(m[id])),
        ...(['lean', 'rich'] as const).map((grade) =>
          rawMaterials[id].graded ? shareOf(h, (m) => m[id] === grade) : null,
        ),
      ]),
    })),
  };
  const richest = (m: BodyMaterials) => CONCENTRATED.filter((id) => isRich(m[id])).length;
  const richTogether: ShareTable = {
    title: 'Rich concentrated materials on one body',
    columns: ['planets', 'moons'],
    counts: holders.map((h) => h.length),
    rows: Array.from({ length: CONCENTRATED.length + 1 }, (_, n) => ({
      label: `${n} of ${CONCENTRATED.length}`,
      shares: holders.map((h) => shareOf(h, (m) => richest(m) === n)),
    })),
  };

  const solid = (p: PlanetRecord) => p.surface !== 'gaseous';
  const planetShares = shareTable<PlanetRecord>(
    'Planets',
    [
      ['all', () => true],
      ['surface', solid],
    ],
    planets,
    [
      ...PLANET_KINDS.map((k): Test<PlanetRecord> => [`kind ${k}`, (p) => p.kind === k]),
      ...worldRows(),
    ],
  );

  const kindGroups: Test<PlanetRecord>[] = [
    ['all', () => true],
    ...PLANET_KINDS.map((k): Test<PlanetRecord> => [k, (p) => p.kind === k]),
  ];
  const planetMoons = shareTable<PlanetRecord>(
    'Planets with at least one moon',
    kindGroups,
    planets,
    [
      ['any moon', (p) => totalMoons(p) > 0],
      ...MOON_ORIGINS.map((o): Test<PlanetRecord> => [`${o} moon`, (p) => p.moons[o] > 0]),
      ['any stepped moon', (p) => sum(Object.values(p.steppedMoons)) > 0],
      ...MOON_ORIGINS.map((o): Test<PlanetRecord> => [
        `stepped ${o} moon`,
        (p) => p.steppedMoons[o] > 0,
      ]),
    ],
  );
  const moonsPerPlanet: QuintileTable = {
    title: 'Moons per planet',
    rows: kindGroups.flatMap(([label, inGroup]) => {
      const group = planets.filter(inGroup);
      return [
        { label: `${label}: all moons`, n: group.length, q: quintilesOf(group.map(totalMoons)) },
        ...MOON_ORIGINS.map((o) => ({
          label: `  ${o}`,
          n: group.length,
          q: quintilesOf(group.map((p) => p.moons[o])),
        })),
        ...MOON_ORIGINS.map((o) => ({
          label: `  stepped ${o}`,
          n: group.length,
          q: quintilesOf(group.map((p) => p.steppedMoons[o])),
        })),
      ];
    }),
  };

  const moonShares = shareTable<MoonRecord>(
    'Stepped moons',
    [
      ['all', () => true],
      ...MOON_ORIGINS.map((o): Test<MoonRecord> => [o, (m) => m.origin === o]),
      ...MOON_SIZES.map(([label, from, to]): Test<MoonRecord> => [
        label,
        (m) => m.radius >= from && m.radius < to,
      ]),
    ],
    moons,
    worldRows(),
  );

  const rocky = (w: WorldRecord) => !ICY_SURFACES.has(w.surface);
  const solidWorlds: [string, readonly WorldRecord[]][] = [
    ['rocky planets', planets.filter((p) => p.cratering && rocky(p))],
    ['icy planets', planets.filter((p) => p.cratering && !rocky(p))],
    ['rocky moons', moons.filter((m) => m.cratering && rocky(m))],
    ['icy moons', moons.filter((m) => m.cratering && !rocky(m))],
  ];
  const basins: QuintileTable = {
    title: 'Basins (300 km or more) on a surface today',
    rows: solidWorlds.flatMap(([label, group]) => {
      const marked = group.filter((w) => w.cratering!.basins > 0);
      return [
        { label, n: group.length, q: quintilesOf(group.map((w) => w.cratering!.basins)) },
        {
          label: '  largest, km',
          n: marked.length,
          q: quintilesOf(marked.map((w) => w.cratering!.largestBasin!)),
        },
      ];
    }),
  };

  return {
    systems: systems.length,
    planets: planets.length,
    moons: moons.length,
    basins,
    smallMoons: sum(systems.map((s) => s.smallMoons)),
    perSystem: { title: 'Per system', rows: perSystemRows },
    materials,
    bodyMaterials,
    richTogether,
    planetShares,
    planetMoons,
    moonsPerPlanet,
    moonShares,
    planetProfiles: profilesOf(planets.filter(solid)),
    moonProfiles: profilesOf(moons),
  };
}

// ---- Text ------------------------------------------------------------------------------------

const LABEL = 28;
/** A quintile table's cells, and a share table's, which have longer headings. */
const CELL = 9;
const WIDE_CELL = 13;
const row = (label: string, cells: readonly string[], width = LABEL, cell = CELL) =>
  label.padEnd(width) + cells.map((c) => c.padStart(cell)).join('');
const wideRow = (label: string, cells: readonly string[]) => row(label, cells, LABEL, WIDE_CELL);
const percent = (x: number | null) => (x === null ? '-' : `${(x * 100).toFixed(1)}%`);
/** A count's quantile: whole for counts, else two places. */
const number = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2));

/** The title on a line of its own, as some are long. Rows of a share table that are 0 (or empty) everywhere in both tables are left out. */
function shareTableText(gen: ShareTable, sol: ShareTable | undefined, beside: boolean): string[] {
  const solRow = (label: string) => sol?.rows.find((r) => r.label === label);
  const shown = gen.rows.filter((r) =>
    [...r.shares, ...(solRow(r.label)?.shares ?? [])].some((x) => x !== null && x > 0),
  );
  const head = (t: ShareTable, prefix: string) => t.columns.map((c) => `${prefix}${c}`);
  if (beside || !sol) {
    const solCells = (label: string) =>
      sol ? (solRow(label)?.shares ?? sol.columns.map(() => 0)).map(percent) : [];
    return [
      gen.title,
      wideRow('', [...head(gen, ''), ...(sol ? head(sol, 'Sol ') : [])]),
      wideRow('  of', [...gen.counts.map(String), ...(sol?.counts.map(String) ?? [])]),
      ...shown.map((r) => wideRow(r.label, [...r.shares.map(percent), ...solCells(r.label)])),
    ];
  }
  return [
    ...shareTableText(gen, undefined, false),
    '',
    ...shareTableText(
      {
        ...sol,
        title: `${sol.title}, Solar System`,
        rows: sol.rows.filter((r) => shown.some((s) => s.label === r.label)),
      },
      undefined,
      false,
    ),
  ];
}

function quintileTableText(gen: QuintileTable, sol: QuintileTable | undefined): string[] {
  const solRows = sol?.rows ?? [];
  return [
    row(gen.title, ['min', '20%', '40%', '60%', '80%', 'max', 'mean', ...(sol ? ['Sol'] : [])]),
    ...gen.rows
      .map((r, k) => ({ r, s: solRows[k] }))
      .filter(({ r, s }) => r.q.max > 0 || (s?.q.max ?? 0) > 0)
      .map(({ r, s }) => {
        const { min, p20, p40, p60, p80, max, mean } = r.q;
        return row(r.label, [
          ...[min, p20, p40, p60, p80, max].map(number),
          mean.toFixed(2),
          ...(s ? [s.n === 0 ? '-' : number(Number(s.q.mean.toFixed(2)))] : []),
        ]);
      }),
  ];
}

/** The `top` most common profiles, with the Solar System's count of each, then the Solar System's own. */
function profilesText(
  title: string,
  gen: readonly Profile[],
  sol: readonly Profile[],
  top: number,
): string[] {
  const width = Math.max(40, ...[...gen.slice(0, top), ...sol].map((p) => p.key.length + 2));
  const solCount = (key: string) => sol.find((p) => p.key === key)?.count ?? 0;
  const genShare = (key: string) => gen.find((p) => p.key === key)?.share ?? 0;
  const solTotal = sum(sol.map((p) => p.count));
  return [
    row(title, ['share', 'count', `Sol /${solTotal}`], width),
    ...gen
      .slice(0, top)
      .map((p) => row(p.key, [percent(p.share), String(p.count), String(solCount(p.key))], width)),
    row(
      `(${Math.max(gen.length - top, 0)} others)`,
      [
        percent(sum(gen.slice(top).map((p) => p.share))),
        String(sum(gen.slice(top).map((p) => p.count))),
        String(
          sum(
            sol.filter((p) => !gen.slice(0, top).some((g) => g.key === p.key)).map((p) => p.count),
          ),
        ),
      ],
      width,
    ),
    '',
    row(`${title}, Solar System`, ['count', 'gen'], width),
    ...sol.map((p) => row(p.key, [String(p.count), percent(genShare(p.key))], width)),
  ];
}

/** How many profiles the report lists. */
export const TOP_PROFILES = 25;

/** The detailed statistics as text, with the Solar System's beside or below each table. */
export function detailText(gen: DetailStatistics, sol: DetailStatistics): string {
  if (gen.systems === 0) return 'No systems.';
  return [
    `${gen.systems} systems: ${gen.planets} planets, ${gen.moons} stepped moons (above 1e19 kg) ` +
      `and ${gen.smallMoons} smaller moons. Solar System: ${sol.planets} planets, ` +
      `${sol.moons} stepped moons, ${sol.smallMoons} smaller moons of 5 km radius or more.`,
    '',
    ...quintileTableText(gen.perSystem, sol.perSystem),
    '',
    ...shareTableText(gen.materials, sol.materials, true),
    '',
    ...shareTableText(gen.bodyMaterials, undefined, true),
    '',
    ...shareTableText(gen.richTogether, undefined, true),
    '',
    ...shareTableText(gen.planetShares, sol.planetShares, true),
    '',
    ...shareTableText(gen.planetMoons, sol.planetMoons, false),
    '',
    ...quintileTableText(gen.moonsPerPlanet, sol.moonsPerPlanet),
    '',
    ...shareTableText(gen.moonShares, sol.moonShares, false),
    '',
    ...quintileTableText(gen.basins, undefined),
    '',
    ...profilesText(
      'Planet profiles (with a surface)',
      gen.planetProfiles,
      sol.planetProfiles,
      TOP_PROFILES,
    ),
    '',
    ...profilesText('Moon profiles (stepped)', gen.moonProfiles, sol.moonProfiles, TOP_PROFILES),
  ].join('\n');
}
