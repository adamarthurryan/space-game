/**
 * The system browser's state (S14-28 to S14-37 in planning/sprint-14.md): the range of seeds, the
 * job that makes a row per seed, and the sort, the filters and the selection. It is kept until the
 * page is reloaded, so closing the menu or opening a system on the map loses nothing (S14-37).
 * `visibleRows` is the pure rule for what the table lists.
 */

import { create } from 'zustand';
import type { RawMaterialId } from '../../foundation/content/materials';
import { SHORTLIST } from '../../foundation/content/shortlist';
import {
  seedRangeProblem,
  smallBodiesIn,
  type SeedRange,
  type SystemRow,
} from '../../generation/systems/stats';
import type { MigrationKind, StarType } from '../../generation/systems/types';
import type { CrateringLevel, OngoingProcess, WorldTrait } from '../../model/system/body';
import { runJob } from './jobs';
import { ROWS_PER_CHUNK, seedCount, type SeedSource } from './jobTable';

/** The range as typed: the numbers are text, so a field can be empty while it is edited. */
export interface RangeForm {
  prefix: string;
  from: string;
  count: string;
}

/** What `npm run systems` starts from too, so the two show the same systems (S14-29, S14-38). */
export const DEFAULT_RANGE: RangeForm = { prefix: 'seed-', from: '1', count: '200' };

const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

/** The typed range as numbers; anything but digits is NaN, which `seedRangeProblem` refuses. */
export const rangeOf = (f: RangeForm): SeedRange => ({
  prefix: f.prefix,
  from: wholeNumber(f.from),
  count: wholeNumber(f.count),
});

/** Star types from the coolest, and migrations from the quietest: the order they sort in. */
export const STAR_TYPES: readonly StarType[] = ['M', 'K', 'G', 'F'];
export const MIGRATIONS: readonly MigrationKind[] = [
  'none',
  'compact-chain',
  'hot-giant',
  'grand-tack',
];

/** A star's life so far, the order it sorts in within its type (S16b-29). */
const PHASES: readonly SystemRow['starPhase'][] = ['main-sequence', 'subgiant', 'red-giant'];

/** What each sortable column sorts by (S14-32). `seed` is the order of the range. */
const SORT_VALUES = {
  seed: () => 0,
  name: (r) => r.name,
  /** By type, then by phase (S16b-29). */
  starType: (r) => STAR_TYPES.indexOf(r.starType) * PHASES.length + PHASES.indexOf(r.starPhase),
  /** The nearest first; those without one last (S16b-29). */
  companion: (r) => r.companion?.a ?? Infinity,
  starMass: (r) => r.starMass,
  age: (r) => r.age,
  metallicity: (r) => r.metallicity,
  planets: (r) => r.planets,
  giants: (r) => giantsIn(r),
  moons: (r) => r.moons,
  smallBodies: smallBodiesIn,
  temperate: (r) => r.temperate,
  oceans: (r) => r.oceans,
  subNeptunes: (r) => r.subNeptunes,
  living: (r) => r.living,
  migration: (r) => MIGRATIONS.indexOf(r.migration),
  /** Graded materials with a rich deposit somewhere (S16-28). */
  rich: (r) => r.rich,
} as const satisfies Record<string, (r: SystemRow) => number | string>;

export type SortKey = keyof typeof SORT_VALUES;
export interface SortOrder {
  key: SortKey;
  descending: boolean;
}

export const giantsIn = (r: SystemRow) => r.gasGiants + r.iceGiants;

/** S14-33, S15-39, S16-29, S16b-29 and sprint 16c, and a search. A star type or migration is listed unless it is in `hidden`. */
export interface BrowserFilters {
  /** Part of a seed or a star's name, in any case. */
  search: string;
  hiddenStarTypes: readonly StarType[];
  hiddenMigrations: readonly MigrationKind[];
  minPlanets: number;
  minGiants: number;
  minMoons: number;
  impactMoon: boolean;
  temperate: boolean;
  /** A planet or large moon with a surface ocean today (S15-39). */
  ocean: boolean;
  /** …or with small seas, too little water for an ocean (step 16b of sprint 16c). */
  smallSeas: boolean;
  hycean: boolean;
  /** Surface life today. */
  life: boolean;
  /** …that has come to complex life or further (S16c-34)… */
  complexLife: boolean;
  /** …and to sentient life (step 14c of sprint 16c). */
  sentientLife: boolean;
  /** S16-29: a rich deposit of this material somewhere, or null for any. */
  hasRich: RawMaterialId | null;
  /** No deposit of this material anywhere, or null for any. */
  lacks: RawMaterialId | null;
  /** A planet or large moon that ever had surface life, living or dead today. */
  lifeEver: boolean;
  /** S16b-29: a companion star. */
  binary: boolean;
  /** A subgiant or red giant. */
  evolved: boolean;
  /** A planet with bright rings. */
  brightRings: boolean;
  /** Sprint 16c: a planet or large moon with this trait, or null for any. */
  hasTrait: WorldTrait | null;
  /** …with a surface this cratered (S16c-37), or null for any. */
  cratering: CrateringLevel | null;
  /** A planet or large moon with something going on today (S16c-7). */
  ongoing: boolean;
  /** …or with this going on, or null for any (sprint 16c's step 12). */
  process: OngoingProcess | null;
}

export const NO_FILTERS: BrowserFilters = {
  search: '',
  hiddenStarTypes: [],
  hiddenMigrations: [],
  minPlanets: 0,
  minGiants: 0,
  minMoons: 0,
  impactMoon: false,
  temperate: false,
  ocean: false,
  smallSeas: false,
  hycean: false,
  life: false,
  complexLife: false,
  sentientLife: false,
  hasRich: null,
  lacks: null,
  lifeEver: false,
  binary: false,
  evolved: false,
  brightRings: false,
  hasTrait: null,
  cratering: null,
  ongoing: false,
  process: null,
};

export const filtering = (f: BrowserFilters): boolean =>
  f.search.trim() !== '' ||
  f.hiddenStarTypes.length > 0 ||
  f.hiddenMigrations.length > 0 ||
  f.minPlanets > 0 ||
  f.minGiants > 0 ||
  f.minMoons > 0 ||
  f.impactMoon ||
  f.temperate ||
  f.ocean ||
  f.smallSeas ||
  f.hycean ||
  f.life ||
  f.complexLife ||
  f.sentientLife ||
  f.hasRich !== null ||
  f.lacks !== null ||
  f.lifeEver ||
  f.binary ||
  f.evolved ||
  f.brightRings ||
  f.hasTrait !== null ||
  f.cratering !== null ||
  f.ongoing ||
  f.process !== null;

function passes(r: SystemRow, f: BrowserFilters, search: string): boolean {
  return (
    !f.hiddenStarTypes.includes(r.starType) &&
    !f.hiddenMigrations.includes(r.migration) &&
    r.planets >= f.minPlanets &&
    giantsIn(r) >= f.minGiants &&
    r.moons >= f.minMoons &&
    (!f.impactMoon || r.impactMoons > 0) &&
    (!f.temperate || r.temperate > 0) &&
    (!f.ocean || r.oceans > 0) &&
    (!f.smallSeas || r.smallSeas > 0) &&
    (!f.hycean || r.hycean > 0) &&
    (!f.life || r.living > 0) &&
    (!f.complexLife || r.complexLife > 0) &&
    (!f.sentientLife || r.sentientLife > 0) &&
    (f.hasRich === null || r.materials[f.hasRich] === 'rich') &&
    (f.lacks === null || r.materials[f.lacks] === 'none') &&
    (!f.lifeEver || r.livedOnce > 0) &&
    (!f.binary || r.companion !== null) &&
    (!f.evolved || r.starPhase !== 'main-sequence') &&
    (!f.brightRings || r.brightRings > 0) &&
    (f.hasTrait === null || (r.traits[f.hasTrait] ?? 0) > 0) &&
    (f.cratering === null || (r.cratering[f.cratering] ?? 0) > 0) &&
    (f.process === null || (r.ongoing[f.process] ?? 0) > 0) &&
    (!f.ongoing || Object.values(r.ongoing).some((n) => n > 0)) &&
    (search === '' ||
      r.seed.toLowerCase().includes(search) ||
      r.name.toLowerCase().includes(search))
  );
}

/** The rows the table lists, in order. `rows` is in the order of seeds, which breaks ties. */
export function visibleRows(
  rows: readonly SystemRow[],
  filters: BrowserFilters,
  sort: SortOrder,
): SystemRow[] {
  const search = filters.search.trim().toLowerCase();
  const kept = rows.filter((r) => passes(r, filters, search));
  if (sort.key === 'seed') return sort.descending ? kept.reverse() : kept;
  const value = SORT_VALUES[sort.key];
  const sign = sort.descending ? -1 : 1;
  // A stable sort, so equal rows keep the order of seeds both ways (S14-32).
  return kept.sort((p, q) => {
    const a = value(p);
    const b = value(q);
    return a === b ? 0 : a < b ? -sign : sign;
  });
}

interface SystemBrowserState {
  form: RangeForm;
  /** The last finished job's rows, in the order of the range or the shortlist; null before the first. */
  rows: readonly SystemRow[] | null;
  /** Systems made so far, while a job runs. */
  progress: { done: number; total: number } | null;
  /** Why the last job was refused or failed, in words. */
  error: string | null;
  sort: SortOrder;
  filters: BrowserFilters;
  /** The seed of the system in the detail pane. */
  selected: string | null;
  setForm(patch: Partial<RangeForm>): void;
  /** Makes the form's range in the job worker, replacing a job already running (S14-30). */
  generate(): void;
  /** Makes the shortlist's systems instead, in its order; the typed range stays. */
  loadShortlist(): void;
  /** Stops the job; the rows from before it stay. */
  cancel(): void;
  /** Sorts by a column, or reverses it if it is the one sorted by (S14-32). */
  sortBy(key: SortKey): void;
  setFilters(patch: Partial<BrowserFilters>): void;
  resetFilters(): void;
  select(seed: string | null): void;
}

let abort: AbortController | null = null;

export const useSystemBrowser = create<SystemBrowserState>()((set, get) => {
  /** Makes a row per seed in the job worker, replacing a job already running. */
  const make = (source: SeedSource) => {
    abort?.abort();
    const total = seedCount(source);
    const ctl = new AbortController();
    abort = ctl;
    // Only the latest job reports: an aborted one rejects after its successor has started.
    const report = (patch: Partial<SystemBrowserState>) => {
      if (abort === ctl) set(patch);
    };
    set({ progress: { done: 0, total }, error: null });
    runJob('systemRows', source, {
      signal: ctl.signal,
      onProgress: (chunks) =>
        report({
          progress: {
            done: Math.min(chunks * ROWS_PER_CHUNK, total),
            total,
          },
        }),
    }).then(
      (rows) => {
        const { selected } = get();
        const kept = rows.some((r) => r.seed === selected);
        report({ rows, progress: null, selected: kept ? selected : null });
      },
      (e: unknown) => {
        // Cancelled here, or by a load or a new game, which stops every job (S10-9).
        const cancelled = e instanceof DOMException && e.name === 'AbortError';
        const reason = e instanceof Error ? e.message : String(e);
        report({
          progress: null,
          error: cancelled ? null : `Couldn't make the systems. ${reason}`,
        });
      },
    );
  };

  return {
    form: DEFAULT_RANGE,
    rows: null,
    progress: null,
    error: null,
    sort: { key: 'seed', descending: false },
    filters: NO_FILTERS,
    selected: null,

    setForm: (patch) => set((s) => ({ form: { ...s.form, ...patch }, error: null })),

    generate: () => {
      const range = rangeOf(get().form);
      const problem = seedRangeProblem(range);
      if (problem !== null) set({ error: problem });
      else make(range);
    },

    loadShortlist: () => make(SHORTLIST.map((s) => s.seed)),

    cancel: () => {
      abort?.abort();
      abort = null;
      set({ progress: null });
    },

    sortBy: (key) =>
      set(({ sort }) => ({
        sort: { key, descending: sort.key === key ? !sort.descending : false },
      })),
    setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
    resetFilters: () => set({ filters: NO_FILTERS }),
    select: (selected) => set({ selected }),
  };
});
