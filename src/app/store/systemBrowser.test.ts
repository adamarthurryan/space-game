import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAW_MATERIAL_IDS } from '../../foundation/content/materials';
import { SHORTLIST } from '../../foundation/content/shortlist';
import { seedsOf, systemRows, type SystemRow } from '../../generation/systems/stats';
import { abortAllJobs, runJob, runningJobs } from './jobs';
import {
  DEFAULT_RANGE,
  filtering,
  NO_FILTERS,
  rangeOf,
  useSystemBrowser,
  visibleRows,
  type BrowserFilters,
} from './systemBrowser';

const initial = useSystemBrowser.getState();
const state = () => useSystemBrowser.getState();
const finished = () => vi.waitFor(() => expect(state().progress).toBeNull());

beforeEach(() => useSystemBrowser.setState(initial, true));
afterEach(() => {
  state().cancel();
  abortAllJobs();
});

/** A made-up row: only what a test names differs. */
const row = (seed: string, patch: Partial<SystemRow> = {}): SystemRow => ({
  seed,
  name: 'Tavira',
  starType: 'G',
  starMass: 1,
  luminosity: 1,
  age: 4e9,
  metallicity: 1,
  migration: 'none',
  planets: 5,
  gasGiants: 0,
  iceGiants: 0,
  temperate: 0,
  moons: 0,
  diskMoons: 0,
  capturedMoons: 0,
  impactMoons: 0,
  asteroids: 0,
  dwarfPlanets: 0,
  comets: 0,
  innermost: 0.1,
  outermost: 10,
  waterLine: 2.7,
  cratering: {},
  basins: 0,
  floodedBasins: 0,
  spike: null,
  giantImpacts: 0,
  oceans: 0,
  smallSeas: 0,
  subNeptunes: 0,
  hycean: 0,
  living: 0,
  runaway: 0,
  materials: Object.fromEntries(
    RAW_MATERIAL_IDS.map((id) => [id, 'none']),
  ) as SystemRow['materials'],
  rich: 0,
  mostOnOneBody: { count: 0, body: '' },
  livedOnce: 0,
  oxygenLife: 0,
  complexLife: 0,
  sentientLife: 0,
  lifeUnderIce: 0,
  complexUnderIce: 0,
  sentientUnderIce: 0,
  bodyMaterials: [],
  companion: null,
  starPhase: 'main-sequence',
  starRadius: 1,
  swallowed: 0,
  thawed: 0,
  kozai: false,
  rings: 0,
  brightRings: 0,
  belts: [],
  background: { drifters: 0, trojans: 0, scattered: 0 },
  metalAsteroids: 0,
  plainMoons: 0,
  steppedMoons: 0,
  chains: 0,
  titans: 0,
  europas: 0,
  ios: 0,
  callistos: 0,
  traits: {},
  ongoing: {},
  surfaces: {},
  diagram: { planets: [], belts: [], swallowed: [] },
  ...patch,
});
const seeds = (rows: readonly SystemRow[]) => rows.map((r) => r.seed).join(' ');

describe('the job for a range of rows (S14-30)', () => {
  it('gives the rows of `systemRows`, in order, 20 to a chunk', async () => {
    const range = { prefix: 'job-', from: 7, count: 45 };
    const progress: string[] = [];
    const rows = await runJob('systemRows', range, {
      onProgress: (done, total) => progress.push(`${done}/${total}`),
    });
    expect(progress).toEqual(['1/3', '2/3', '3/3']);
    expect(rows).toEqual(systemRows(seedsOf(range)));
  });

  it('makes the seeds of a list too, in its order', async () => {
    const list = Array.from({ length: 23 }, (_, k) => `list-${(k * 7) % 23}`);
    const progress: string[] = [];
    const rows = await runJob('systemRows', list, {
      onProgress: (done, total) => progress.push(`${done}/${total}`),
    });
    expect(progress).toEqual(['1/2', '2/2']);
    expect(rows).toEqual(systemRows(list));
  });

  it('refuses a bad range with the reason', async () => {
    await expect(runJob('systemRows', { prefix: 'x', from: 1, count: 1001 })).rejects.toThrow(
      'The count must be a whole number from 1 to 1000',
    );
  });
});

describe('making systems (S14-29, S14-30)', () => {
  it('starts from 200 seeds and reads the typed range', () => {
    expect(rangeOf(DEFAULT_RANGE)).toEqual({ prefix: 'seed-', from: 1, count: 200 });
    expect(rangeOf({ prefix: 'a', from: '', count: '1e2' })).toEqual({
      prefix: 'a',
      from: NaN,
      count: NaN,
    });
  });

  it('refuses a bad range in words, and starts nothing', () => {
    state().setForm({ count: '0' });
    state().generate();
    expect(state().error).toBe('The count must be a whole number from 1 to 1000');
    expect(state().progress).toBeNull();
    state().setForm({ prefix: 'a/b', count: '3' });
    expect(state().error).toBeNull();
    state().generate();
    expect(state().error).toBe('A seed must not contain "/"');
  });

  it('counts the systems made, then lists them; a selection still in the range stays', async () => {
    state().setForm({ count: '30' });
    const seen = new Set<number>();
    const stop = useSystemBrowser.subscribe((s) => s.progress && seen.add(s.progress.done));
    state().generate();
    await finished();
    stop();
    expect([...seen]).toEqual([0, 20, 30]);
    expect(state().rows).toHaveLength(30);
    state().select('seed-3');
    state().setForm({ count: '5' });
    state().generate();
    await finished();
    expect(state().selected).toBe('seed-3');
    state().setForm({ from: '4' });
    state().generate();
    await finished();
    expect(seeds(state().rows!)).toBe('seed-4 seed-5 seed-6 seed-7 seed-8');
    expect(state().selected).toBeNull();
  });

  it('loads the shortlist in its order, whatever the range, which stays as typed', async () => {
    state().setForm({ count: 'x' });
    state().loadShortlist();
    expect(state().progress).toEqual({ done: 0, total: SHORTLIST.length });
    await finished();
    expect(state().rows!.map((r) => r.seed)).toEqual(SHORTLIST.map((s) => s.seed));
    expect(state().form.count).toBe('x');
    expect(state().error).toBeNull();
  });

  it('Cancel stops the job and keeps the rows from before', async () => {
    state().setForm({ count: '2' });
    state().generate();
    await finished();
    const before = state().rows;
    state().setForm({ count: '1000' });
    state().generate();
    state().cancel();
    expect(state().progress).toBeNull();
    expect(runningJobs()).toEqual([]);
    await new Promise((r) => setTimeout(r, 30));
    expect(state()).toMatchObject({ rows: before, error: null, progress: null });
  });

  it('a new job replaces one still running, whose end is not reported', async () => {
    state().setForm({ count: '1000' });
    state().generate();
    state().setForm({ count: '3' });
    state().generate();
    expect(state().progress).toEqual({ done: 0, total: 3 });
    await finished();
    expect(state().rows).toHaveLength(3);
  });

  it('a new game, which stops every job, leaves no progress behind and no error', async () => {
    state().setForm({ count: '1000' });
    state().generate();
    abortAllJobs();
    await finished();
    expect(state().error).toBeNull();
    expect(state().rows).toBeNull();
  });
});

describe('sorting (S14-32)', () => {
  const rows = [
    row('a', { moons: 3, starType: 'F', migration: 'grand-tack' }),
    row('b', { moons: 7, starType: 'M' }),
    row('c', { moons: 3, starType: 'K', migration: 'hot-giant' }),
  ];
  const sorted = (key: 'seed' | 'moons' | 'starType' | 'migration', descending = false) =>
    seeds(visibleRows(rows, NO_FILTERS, { key, descending }));

  it('sorts both ways, with ties in the order of seeds both ways', () => {
    expect(sorted('seed')).toBe('a b c');
    expect(sorted('seed', true)).toBe('c b a');
    expect(sorted('moons')).toBe('a c b');
    expect(sorted('moons', true)).toBe('b a c');
    expect(seeds(rows)).toBe('a b c');
  });

  it('sorts by rich materials (S16-28)', () => {
    const byRich = [row('a', { rich: 2 }), row('b', { rich: 0 }), row('c', { rich: 5 })];
    expect(seeds(visibleRows(byRich, NO_FILTERS, { key: 'rich', descending: true }))).toBe('c a b');
  });

  it('sorts star types from the coolest, and migrations from none', () => {
    expect(sorted('starType')).toBe('b c a');
    expect(sorted('migration')).toBe('b c a');
  });

  it('sorts a star by type then phase, and companions from the nearest (S16b-29)', () => {
    const companion = (a: number) => ({
      type: 'M' as const,
      a,
      e: 0,
      massRatio: 1,
      stableLimit: 9,
    });
    const some = [
      row('a', { starType: 'F' }),
      row('b', { starPhase: 'red-giant', companion: companion(900) }),
      row('c', { companion: companion(200) }),
      row('d', { starPhase: 'subgiant' }),
    ];
    const by = (key: 'starType' | 'companion', descending: boolean) =>
      seeds(visibleRows(some, NO_FILTERS, { key, descending }));
    expect(by('starType', false)).toBe('c d b a');
    expect(by('companion', false)).toBe('c b a d');
  });

  it('a column again reverses; another starts upward', () => {
    state().sortBy('moons');
    expect(state().sort).toEqual({ key: 'moons', descending: false });
    state().sortBy('moons');
    expect(state().sort).toEqual({ key: 'moons', descending: true });
    state().sortBy('age');
    expect(state().sort).toEqual({ key: 'age', descending: false });
  });
});

describe('filters (S14-33)', () => {
  const rows = [
    row('one', {
      companion: { type: 'M', a: 300, e: 0, massRatio: 1, stableLimit: 60 },
      starType: 'M',
      planets: 3,
      name: 'Goka',
      oceans: 1,
      living: 1,
      complexLife: 1,
      livedOnce: 1,
      traits: { resonant: 2, unlayered: 1 },
    }),
    row('two', {
      gasGiants: 1,
      iceGiants: 1,
      moons: 9,
      impactMoons: 1,
      rings: 2,
      brightRings: 1,
      oceans: 2,
      materials: { ...row('').materials, phosphate: 'rich', salts: 'bulk' },
    }),
    row('three', {
      migration: 'compact-chain',
      temperate: 1,
      iceGiants: 1,
      hycean: 1,
      starPhase: 'subgiant',
      complexLife: 1,
      sentientLife: 1,
      livedOnce: 1,
      traits: { unlayered: 3 },
      ongoing: { 'methane-outgassing': 1 },
      materials: { ...row('').materials, phosphate: 'lean' },
    }),
  ];
  it.each<[string, Partial<BrowserFilters>, string]>([
    ['nothing', {}, 'one two three'],
    ['star types', { hiddenStarTypes: ['M'] }, 'two three'],
    ['migration', { hiddenMigrations: ['none'] }, 'three'],
    ['planets', { minPlanets: 5 }, 'two three'],
    ['giants, of both kinds', { minGiants: 2 }, 'two'],
    ['moons', { minMoons: 1 }, 'two'],
    ['an impact moon', { impactMoon: true }, 'two'],
    ['a temperate planet', { temperate: true }, 'three'],
    ['part of a seed', { search: ' THR' }, 'three'],
    ["part of a star's name", { search: 'gok' }, 'one'],
    ['several at once', { minGiants: 1, temperate: true }, 'three'],
    ['a surface ocean (S15-39)', { ocean: true }, 'one two'],
    ['a Hycean world', { hycean: true }, 'three'],
    ['life', { life: true }, 'one'],
    ['complex life or more (S16c-34)', { complexLife: true }, 'one three'],
    ['sentient life (step 14c)', { sentientLife: true }, 'three'],
    ['a rich material (S16-29)', { hasRich: 'phosphate' }, 'two'],
    ['lacking a material', { lacks: 'salts' }, 'one three'],
    ['life ever', { lifeEver: true }, 'one three'],
    ['a companion star (S16b-29)', { binary: true }, 'one'],
    ['a star past the main sequence', { evolved: true }, 'three'],
    ['bright rings', { brightRings: true }, 'two'],
    ['a body with a trait (sprint 16c)', { hasTrait: 'resonant' as const }, 'one'],
    ['a body with another trait', { hasTrait: 'unlayered' as const }, 'one three'],
    ['a trait nobody has', { hasTrait: 'hazy' as const }, ''],
    ['something going on now', { ongoing: true }, 'three'],
    ['one process going on now', { process: 'methane-outgassing' as const }, 'three'],
    ['a process going on nowhere', { process: 'snowball' as const }, ''],
  ])('%s', (_, patch, expected) => {
    const filters = { ...NO_FILTERS, ...patch };
    expect(seeds(visibleRows(rows, filters, { key: 'seed', descending: false }))).toBe(expected);
    expect(filtering(filters)).toBe(Object.keys(patch).length > 0);
  });
});
