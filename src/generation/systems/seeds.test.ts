import { beforeAll, describe, expect, it } from 'vitest';
import {
  RAW_MATERIAL_IDS,
  rawMaterials,
  type RawMaterialId,
} from '../../foundation/content/materials';
import { J2000_JD } from '../../foundation/math/time';
import { AU_KM, DEG, G, TWO_PI } from '../../foundation/math/units';
import { angleBetween, cross, scale } from '../../foundation/math/vec3';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import {
  AIR_TOP_BAR,
  bodyLocalState,
  bodyPole,
  MAJOR_MASS_THRESHOLD_KG,
  MAX_CRATER_RADII,
  ONGOING_PROCESSES,
  validateBodySystem,
  CRATERING_LEVELS,
  WORLD_TRAITS,
  type BeltKind,
  type Body,
  type BodySystem,
  type WorldFacts,
} from '../../model/system/body';
import { starTilt } from '../../model/system/orientation';
import { STAR_TYPE_MIX } from './cloud';
import { lateOrbitScale, todayStar } from './lateStar';
import {
  evolveAll,
  FIRST_STEP,
  LATE_STEPS,
  STEP_COUNT,
  stepTimes,
  SWELLING_GAIN,
} from './evolution/evolve';
import { vapourPressureOf } from './evolution/condense';
import {
  boilingPoint,
  COVER_FULL_DEPTH,
  depthOf,
  MOLTEN_SURFACE,
  saturationPressure,
} from './evolution/processes';
import { backgroundId } from './evolution/background';
import { beltId } from './evolution/belts';
import { beltInnerLimit, BELTLESS_COMET_SHARE } from './smallBodies';
import { drifterCount, DRIFTER_SLOPE, rainToday } from './drifters';
import { episodesOf, SNOWBALL_YEARS, OVERTURN_YEARS } from './evolution/episodes';
import { replay } from './evolution/replay';
import { afterImpact, STRIP_CHANCE, STRIP_SHARE } from './giantImpacts';
import { FORCED_E, MAX_CHAIN } from './resonance';
import { DRIFT_EVENT } from './evolution/rules';
import { COMPLEX_LIFE_YEARS, OXYGEN_LIFE_YEARS, SENTIENT_LIFE_YEARS } from './evolution/rules/life';
import type { PastFacts } from './evolution/deposits/past';
import { depositInputs } from './evolution/deposits/place';
import { DEPOSIT_RULES } from './evolution/deposits/rules';
import { REE_VOLCANIC_YEARS, URANIUM_WATER_YEARS } from './evolution/deposits/rules/history';
import { CONCENTRATED } from './detailStats';
import { capEdgeOf } from './evolution/capEdge';
import { AIRLESS_ICE_LIMIT, iceLimit, UNDER_AIR_ICE_LIMIT } from './evolution/deposits/rules/ices';
import type {
  BodyStateValues,
  HistoryEntry,
  Ingredient,
  MoonOrigin,
} from '../../model/system/record';
import { bulkOf, isGiant, stateBodies, type BodyState } from './evolution/state';
import { ICE_RING_TEMPERATURE, RING_DENSITY, RING_MIN_WIDTH, rocheLimit } from './evolution/rings';
import { atmosphereHeightOf, convertSystem, GIANT_ATMOSPHERE_KM } from './convert';
import {
  COMPANION_A,
  COMPANION_ID,
  MAX_E_KOZAI,
  MIN_COMPANION_MASS,
  MIN_COMPANION_PERIAPSIS,
  STABLE_SHARE,
} from './companion';
import { MAX_PLANETS, MIN_PLANETS, totalOf } from './cores';
import { EMBRYO_CHANCE, EMBRYO_STRIKES_MASS, MAX_WATER_SHARE } from './bombardment';
import { DATED_BASINS } from './impactRate';
import { SUN_RADIUS_KM } from './disk';
import { generateSystem, emptyWorkingSystem, STAGES, summaryOf } from './generate';
import {
  BACKWARD_HILL,
  CAPTURED_E,
  CAPTURED_MAX_SOI,
  DISK_MOON_REACH,
  DISK_MOON_START,
  INNER_REGION,
  FORWARD_HILL,
  giantHasRoom,
  IMPACT_MOON_RADII,
  LARGE_CAPTURE_RADII,
  MAX_CAPTURED,
  MAX_DISK_MOONS,
  reachOf,
  ROUND_E,
} from './moons';
import { conditionsOf, GM_EARTH, smallRadiusKm } from './physical';
import { stageRng } from './seed';
import {
  COMET_MAX_E,
  DWARF_PLANET_RADIUS,
  MIN_SOI_RADII,
  MIN_STAR_RADII,
  SMALL_BODY_MAX,
  SMALL_BODY_MIN,
} from './smallBodies';
import {
  EARTH_MASSES_PER_SUN,
  MIN_ORBIT_GAP_HILL,
  mutualHillRadius,
  spacingViolations,
} from './spacing';
import { FEW_PLANETS, MAX_E } from './migration';
import { aggregateRows, isTitan, rowOf, type SystemStatistics } from './stats';
import { isLocked } from './tides';
import { GENERATOR_VERSION, STAR_ID, type GeneratedSystem, type WorkingSystem } from './types';

/**
 * A thousand seeds, run once through every stage and the conversion, for every check that needs
 * many systems: validity, spacing, counts, finiteness, and the mixes (sprint 13's "Tests").
 * Making them must take a few seconds at most: the `beforeAll` times out after 5.
 */
const N = 1000;
/** `settled` is the working system before stage 5, `evolving` before stage 6. */
/** A stage 5 mass with what stage 6 lost to space taken off (S16c-5), or itself if nothing was. */
function minusLost(
  mass: Readonly<Record<Ingredient, number>>,
  values: BodyStateValues | undefined,
): Readonly<Record<Ingredient, number>> {
  const lost = values?.lost ?? {};
  if (!Object.values(lost).some((x) => (x ?? 0) > 0)) return mass;
  const out = { ...mass };
  for (const k of Object.keys(lost) as Ingredient[]) out[k] = Math.max(0, out[k] - (lost[k] ?? 0));
  return out;
}

let runs: {
  settled: WorkingSystem;
  evolving: WorkingSystem;
  ws: WorkingSystem;
  g: GeneratedSystem;
}[] = [];
/** The mixes, by the same numbers as the browser and `npm run systems` (S14-39). */
let stats: SystemStatistics;
beforeAll(() => {
  runs = Array.from({ length: N }, (_, k) => {
    // `runStages`, keeping the system before the last stage.
    const seed = `seed-${k}`;
    let ws = emptyWorkingSystem(seed);
    let settled = ws;
    let evolving = ws;
    for (const [name, stage] of STAGES) {
      if (name === 'bombardment') settled = ws;
      if (name === 'evolution') evolving = ws;
      ws = stage(ws, stageRng(seed, name));
    }
    const converted = convertSystem(ws, J2000_JD);
    const g: GeneratedSystem = {
      system: converted.system,
      record: {
        seed,
        generator: GENERATOR_VERSION,
        summary: summaryOf(ws, converted),
        history: ws.history,
      },
    };
    return { settled, evolving, ws, g };
  });
  stats = aggregateRows(runs.map(({ g }) => rowOf(g.record.summary)));
  // A thousand systems take a few seconds alone, more beside the rest of `npm test`; the deposit
  // step (S16-7) adds about a seventh to stage 6.
}, 15_000);

const events = (ws: WorkingSystem, id: string) => ws.history[id]!.map((h) => h.event);

/** Every number anywhere in a value, with its path. */
function numbers(x: unknown, path = ''): [string, number][] {
  if (typeof x === 'number') return [[path, x]];
  if (x && typeof x === 'object') {
    return Object.entries(x).flatMap(([k, v]) => numbers(v, `${path}.${k}`));
  }
  return [];
}

/** Bulk density, g/cm³. */
const densityOfBody = (b: Body) => b.mu / G / ((4 / 3) * Math.PI * b.radius ** 3) / 1e12;

/** What the map shows of a moon's motion: how far its orbit's pole is from the spin's and the map's. */
function tilts(sys: BodySystem, moon: Body) {
  const { r, v } = bodyLocalState(sys, moon.id, 0);
  const momentum = cross(r, v);
  const planet = sys.bodies[moon.parentId!]!;
  const spin = scale(bodyPole(planet)!, Math.sign(planet.rotation!.wRate));
  return {
    toEquator: angleBetween(momentum, spin),
    toMap: angleBetween(momentum, { x: 0, y: 0, z: 1 }),
  };
}

/**
 * How a moon came to its planet, as a player could tell it from the `BodySystem` alone (done when
 * 2): a captured moon is on a stretched orbit, or goes backward however round; a giant impact's is
 * heavy for its planet, and lighter per volume; one from the planet's disk lies in its equator.
 */
function guessOrigin(sys: BodySystem, moon: Body): MoonOrigin {
  const { toEquator, toMap } = tilts(sys, moon);
  const planet = sys.bodies[moon.parentId!]!;
  if (moon.orbit!.e > 0.08) return 'capture';
  if (moon.mu / planet.mu > 0.001 && densityOfBody(moon) < densityOfBody(planet)) return 'impact';
  if (toEquator < 2 * DEG) return 'disk';
  return toMap > 90 * DEG ? 'capture' : 'impact';
}

/** The entries that could have left each stage of life (S16c-34). */
const LIFE_EVENTS = {
  none: [],
  simple: ['simple-life', 'life-surfaced'],
  'oxygen-making': ['oxygen-life'],
  complex: ['complex-life'],
  sentient: ['sentient-life'],
} satisfies Record<WorldFacts['life'], string[]>;

/**
 * The categorical `world` fields of one body that no line of its log explains (S15-10, S15-31).
 * A state value is traced when an entry other than the present-day catch-all set it, or when it
 * still holds its starting value (what the earlier stages made). Continuous values (temperature,
 * pressure, the main gas) may come from the catch-all, so they aren't checked here.
 */
function untraced(body: BodyState, last: BodyStateValues, world: WorldFacts, log: HistoryEntry[]) {
  const entries = log.filter((e) => e.stage === 'evolution' && e.event !== DRIFT_EVENT);
  const start = body.values;
  const traced = (key: keyof BodyStateValues) =>
    entries.some((e) => e.changes && key in e.changes) ||
    JSON.stringify(last[key]) === JSON.stringify(start[key]);
  const logged = (...events: string[]) => entries.some((e) => events.includes(e.event));
  // An envelope's share drifts; that it is still there is stage 3's `kept-envelope`, never lost.
  const gaseous =
    isGiant(body.fixed) || (start.envelope > 0 && last.envelope > 0 && !logged('envelope-lost'));
  const surface: Record<WorldFacts['surface'], () => boolean> = {
    gaseous: () => gaseous,
    hycean: () => gaseous && traced('waterState'),
    molten: () => logged('surface-melted') || start.surfaceTemperature >= MOLTEN_SURFACE,
    ocean: () => traced('waterState'),
    continental: () => traced('waterState'),
    icy: () => traced('waterState'),
    'cratered-ice': () => traced('waterState'),
    volcanic: () => traced('volcanic'),
    // Air gathered (from volcanoes or boiled seas) is a threshold of its own.
    arid: () => traced('waterState'),
    desert: () => !last.airless && traced('airless'),
    cratered: () => true,
  };
  const problems = [
    !surface[world.surface]() && `surface ${world.surface}`,
    (world.ocean === 'surface' || world.ocean === 'small-seas') && !traced('waterState') && 'ocean',
    world.ocean === 'under-ice' && !traced('subsurfaceOcean') && 'ocean under ice',
    world.ocean === 'under-hydrogen' && !surface.hycean() && 'ocean under hydrogen',
    world.ice.polar && !logged('polar-ice') && 'polar ice',
    world.ice.subsurface && !logged('ground-ice') && 'ground ice',
    world.ice.global && !traced('waterState') && 'global ice',
    world.volcanic && !traced('volcanic') && 'volcanic',
    world.life !== 'none' && !logged(...LIFE_EVENTS[world.life]) && 'life',
    world.atmosphere.oxygen && !logged('oxygen-life') && 'oxygen',
    world.atmosphere.pressure !== undefined &&
      (world.atmosphere.main === 'none') !== last.airless &&
      'airless',
    world.atmosphere.pressure !== undefined && !traced('airless') && 'air',
  ];
  return problems.filter(Boolean);
}

describe('a thousand seeds', () => {
  it('each passes validation and the spacing rule, has 2 to 14 planets, and holds no NaN', () => {
    for (const { ws, g } of runs) {
      expect(validateBodySystem(g.system), ws.seed).toEqual([]);
      const planets = Object.values(g.system.bodies).filter((b) => b.class === 'planet');
      expect(planets.length).toBeGreaterThanOrEqual(MIN_PLANETS);
      expect(planets.length).toBeLessThanOrEqual(MAX_PLANETS);
      expect(g.record.summary.planets.length).toBe(planets.length);
      const spaced = g.record.summary.planets.map((p) => ({ a: p.a, mass: totalOf(p.mass) }));
      expect(spacingViolations(spaced, g.record.summary.star.mass), ws.seed).toEqual([]);
      // The system as the map sees it: semi-major axes in km match the stages'.
      for (const p of g.record.summary.planets) {
        expect(g.system.bodies[p.id]!.orbit!.a / AU_KM).toBeCloseTo(p.a, 9);
      }
      for (const [path, x] of [...numbers(g), ...numbers(ws.removed)]) {
        // Not an assertion each: there are about a million numbers.
        if (!Number.isFinite(x)) expect.fail(`${ws.seed} ${path}`);
      }
      // A planet the companion stretched may pass `MAX_E` (S16b-8).
      for (const b of ws.bodies) if (b.id !== ws.kozai) expect(b.e).toBeLessThanOrEqual(MAX_E);
      // Removed bodies keep their history, ending with how they left.
      for (const b of ws.removed) {
        expect([
          'ejected',
          'collided',
          'kozai-ejected',
          'companion-ejected',
          'swallowed',
        ]).toContain(events(ws, b.id).at(-1));
      }
      expect(g.record.summary.counts.removed).toBe(ws.removed.length);
    }
  });

  it('neighbours’ whole orbits stay 8 mutual Hill radii apart, e is spread (tides only lower it), and i too (step 7b)', () => {
    const es: number[] = [];
    const few: number[] = [];
    const is: number[] = [];
    let roundedCount = 0;
    for (const { ws } of runs) {
      const sorted = [...ws.bodies].sort((p, q) => p.a - q.a);
      for (let k = 1; k < sorted.length; k++) {
        const p = sorted[k - 1]!;
        const q = sorted[k]!;
        const hill = mutualHillRadius(p.a, totalOf(p.mass), q.a, totalOf(q.mass), ws.star!.mass);
        const gap = q.a * (1 - q.e) - p.a * (1 + p.e);
        if (gap < MIN_ORBIT_GAP_HILL * hill * (1 - 1e-9)) expect.fail(`${ws.seed} ${q.id}`);
      }
      for (const b of ws.bodies) {
        // Tides only lower e, last in stage 4 (decision 643).
        const rounded = (ws.history[b.id] ?? []).filter((h) => h.event === 'rounded');
        if (rounded.length > 1) expect.fail(`${ws.seed} ${b.id} rounded twice`);
        const r = rounded[0]?.data;
        if (r && !(r['to'] === b.e && Number(r['to']) < Number(r['from']))) {
          expect.fail(`${ws.seed} ${b.id} rounded`);
        }
        if (r) roundedCount++;
        es.push(b.e);
        is.push(b.i / DEG);
        if (ws.migration === 'none' && ws.bodies.length <= FEW_PLANETS) few.push(b.e);
      }
    }
    const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)]!;
    // Rayleigh medians are 1.18 times the scale, less what damping takes.
    expect(median(es)).toBeGreaterThan(0.03);
    expect(median(es)).toBeLessThan(0.07);
    expect(few.length).toBeGreaterThan(0);
    expect(median(few)).toBeGreaterThan(median(es));
    expect(median(is)).toBeGreaterThan(1.8);
    expect(median(is)).toBeLessThan(3);
    expect(is.filter((i) => i > 6).length / is.length).toBeGreaterThan(0.01);
    expect(roundedCount).toBeGreaterThan(0);
  });

  it('the star spins a few degrees off the disk’s pole, widely after a hot giant (step 7b)', () => {
    const quiet: number[] = [];
    const hot: number[] = [];
    for (const { g } of runs) {
      const star = g.system.bodies[g.system.rootId]!;
      const spin = scale(bodyPole(star)!, Math.sign(star.rotation!.wRate));
      const tilt = angleBetween(spin, { x: 0, y: 0, z: 1 }) / DEG;
      (g.record.summary.migration === 'hot-giant' ? hot : quiet).push(tilt);
    }
    const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)]!;
    expect(median(quiet)).toBeGreaterThan(4);
    expect(median(quiet)).toBeLessThan(8);
    expect(Math.max(...quiet)).toBeLessThan(30);
    expect(hot.length).toBeGreaterThan(0);
    expect(median(hot)).toBeGreaterThan(20);
  });

  it('stage 5 never changes a planet’s mass or orbit, to the last bit (S14-2)', () => {
    for (const { settled, evolving } of runs) {
      const orbits = (w: WorkingSystem) =>
        w.bodies.map(({ mass, ...b }) => ({ ...b, mass: totalOf(mass) }));
      expect(orbits(evolving), evolving.seed).toEqual(orbits(settled));
      expect(evolving.removed).toEqual(settled.removed);
    }
  });

  it('stage 6 changes no orbit, and no mass but a sub-Neptune’s gas (S15-16) and ice lost to space (S16c-5)', () => {
    let stripped = 0;
    let shrunk = 0;
    for (const { evolving, ws } of runs) {
      // A red giant swallows and widens orbits (S16b-13): checked in its own describe.
      if (ws.star!.late) continue;
      expect(ws.removed).toBe(evolving.removed);
      expect(ws.moons).toHaveLength(evolving.moons.length);
      for (const [k, m] of ws.moons.entries()) {
        const { mass, ...orbit } = m;
        const { mass: was, ...wasOrbit } = evolving.moons[k]!;
        expect(orbit, `${ws.seed} ${m.id}`).toEqual(wasOrbit);
        expect(mass, `${ws.seed} ${m.id}`).toEqual(minusLost(was, ws.states[m.id]));
        if (mass !== was) shrunk++;
      }
      for (const [k, b] of ws.bodies.entries()) {
        const { mass, kind, ...orbit } = b;
        const { mass: was, kind: wasKind, ...wasOrbit } = evolving.bodies[k]!;
        expect(orbit, `${ws.seed} ${b.id}`).toEqual(wasOrbit);
        const left = minusLost(was, ws.states[b.id]);
        expect({ ...mass, gas: 0 }).toEqual({ ...left, gas: 0 });
        if (left !== was) {
          shrunk++;
          expect(['icy', 'rocky'], `${ws.seed} ${b.id}`).toContain(kind);
        }
        if (wasKind !== 'sub-neptune') {
          expect(mass.gas).toBe(was.gas);
          if (left === was) expect(kind).toBe(wasKind);
          continue;
        }
        expect(mass.gas).toBeLessThanOrEqual(was.gas);
        if (mass.gas === 0) {
          stripped++;
          expect(['rocky', 'icy']).toContain(kind);
          expect(events(ws, b.id)).toContain('envelope-lost');
        } else expect(kind).toBe('sub-neptune');
      }
      // A lighter planet needs less room: the spacing rule still holds (S15-16).
      const spaced = ws.bodies.map((b) => ({ a: b.a, mass: totalOf(b.mass) }));
      expect(spacingViolations(spaced, ws.star!.mass), ws.seed).toEqual([]);
    }
    expect(stripped).toBeGreaterThan(0);
    expect(shrunk).toBeGreaterThan(0);
  });

  it('no planet or moon gains mass in stage 6, and the summary’s masses are what `withLost` left (S16c-5)', () => {
    let lost = 0;
    for (const { evolving, ws, g } of runs) {
      const before = new Map([...evolving.bodies, ...evolving.moons].map((b) => [b.id, b.mass]));
      for (const b of [...ws.bodies, ...ws.moons]) {
        const was = before.get(b.id)!;
        const what = `${ws.seed} ${b.id}`;
        for (const k of ['iron', 'rock', 'water', 'ices', 'gas'] as const) {
          expect(b.mass[k], what).toBeLessThanOrEqual(was[k]);
        }
        const values = ws.states[b.id];
        if (values && Object.values(values.lost).some((x) => (x ?? 0) > 0)) lost++;
      }
      const after = new Map([...ws.bodies, ...ws.moons].map((b) => [b.id, b.mass]));
      for (const f of [...g.record.summary.planets, ...g.record.summary.moons]) {
        expect(f.mass, `${ws.seed} ${f.id}`).toEqual(after.get(f.id));
      }
    }
    expect(lost).toBeGreaterThan(0);
  });

  it('stage 6 changes no small body’s orbit, and only a broken core’s make-up (S15-30)', () => {
    let broken = 0;
    for (const { evolving, ws } of runs) {
      // A red giant swallows, dries out and widens (S16b-13, S16b-14): checked in its own describe.
      if (ws.star!.late) continue;
      expect(ws.smallBodies).toHaveLength(evolving.smallBodies.length);
      for (const [k, b] of ws.smallBodies.entries()) {
        const { mass, melt, brokenCore, ...orbit } = b;
        const was = evolving.smallBodies[k]!;
        const what = `${ws.seed} ${b.id}`;
        expect({ ...orbit, mass: was.mass }, what).toEqual(was);
        expect(melt, what).toBeDefined();
        if (!brokenCore) {
          expect(mass, what).toEqual(was.mass);
          continue;
        }
        broken++;
        // Melted at least partly, so it had an iron core (step 7 of sprint 16).
        expect(melt, what).not.toBe('none');
        expect(['inner-belt', 'outer-belt'], what).toContain(b.group);
        expect(mass.iron, what).toBe(was.mass.iron);
        expect(mass.iron / totalOf(mass), what).toBeGreaterThan(was.mass.iron / totalOf(was.mass));
        expect(smallRadiusKm(mass), what).toBeLessThan(smallRadiusKm(was.mass));
        expect(events(ws, b.id), what).toContain('broken-core');
      }
    }
    expect(broken).toBeGreaterThan(0);
  });

  it('applies every large impact by the present day (S15-28)', () => {
    for (const { ws } of runs) {
      for (const [id, values] of Object.entries(ws.states)) {
        expect(values.impactsApplied, `${ws.seed} ${id}`).toBe(ws.impacts[id]?.length ?? 0);
      }
    }
  });

  it('each body’s stage 6 entries are oldest first, and replay to its last state (S15-10)', () => {
    for (const { evolving, ws } of runs) {
      // A swallowed body has no last state, only its entries up to the end (S16b-13).
      const gone = new Set((ws.swallowed ?? []).map((b) => b.id));
      const bodies = stateBodies(evolving).filter((b) => !gone.has(b.id));
      expect(Object.keys(ws.states).sort(), ws.seed).toEqual(bodies.map((b) => b.id).sort());
      for (const b of bodies) {
        const entries = (ws.history[b.id] ?? []).filter((h) => h.stage === 'evolution');
        expect(replay(b.values, entries), `${ws.seed} ${b.id}`).toEqual(ws.states[b.id]);
        // Oldest first, within the stage.
        for (let k = 1; k < entries.length; k++) {
          if (entries[k]!.time < entries[k - 1]!.time) expect.fail(`${ws.seed} ${b.id} order`);
        }
      }
    }
  });

  it('dates every entry between the star’s birth and today, each stage’s in order (S16b-61)', () => {
    let drifts = 0;
    for (const { ws } of runs) {
      const { age } = ws.star!;
      const planets = new Map([...ws.bodies, ...ws.removed].map((b) => [b.id, b]));
      for (const [id, log] of Object.entries(ws.history)) {
        const at = `${ws.seed} ${id}`;
        for (const [k, e] of log.entries()) {
          if (!(e.time >= 0 && e.time <= age)) expect.fail(`${at} ${e.event} at ${e.time}`);
          if (k > 0 && log[k - 1]!.stage === e.stage && e.time < log[k - 1]!.time) {
            expect.fail(`${at} ${e.event} before ${log[k - 1]!.event}`);
          }
        }
        // What stage 6 found is dated when it happened, inside a step (step 16c of sprint 16c): nothing
        // only just happened today but the summaries of what moved steadily.
        const today = log.filter((e) => e.stage === 'evolution' && e.time === age);
        const steady = [DRIFT_EVENT, 'star-swelling', 'star-swollen'];
        expect(
          today.filter((e) => !steady.includes(e.event)).map((e) => e.event),
          at,
        ).toEqual([]);
        const planet = planets.get(id);
        if (!planet) continue;
        // Nothing happens to a planet before its core forms.
        expect(log[0]!.event, at).toBe('formed');
        expect(Math.min(...log.map((e) => e.time)), at).toBe(log[0]!.time);
        if (log.some((e) => e.event === 'rounded' || e.event === 'kozai')) drifts++;
        // Water comes within 10⁸ years of the planet's being in place, however slowly the star's
        // tides or the companion reshape its orbit.
        const water = log.find((e) => e.event === 'water-delivered');
        const settled = Math.max(ws.disk!.lifetime, ...ws.bodies.map((b) => b.formedTime));
        if (water && water.time > settled + 1e8) expect.fail(`${at} water at ${water.time}`);
      }
    }
    expect(drifts).toBeGreaterThan(500);
  });

  it('young systems: every planet, moon and giant impact is made before the age; 30 steps from 10 Myr (S16c-33)', () => {
    let young = 0;
    let youngest = Infinity;
    for (const { ws } of runs) {
      const { age } = ws.star!;
      youngest = Math.min(youngest, age);
      if (age < 1e9) young++;
      for (const b of [...ws.bodies, ...ws.moons]) {
        expect(b.formedTime, `${ws.seed} ${b.id}`).toBeLessThan(age);
      }
      for (const [id, hits] of Object.entries(ws.impacts)) {
        for (const h of hits) expect(h.time, `${ws.seed} ${id}`).toBeLessThan(age);
      }
      const times = stepTimes(ws.star!);
      expect(times.length).toBe(ws.star!.late ? STEP_COUNT + LATE_STEPS : STEP_COUNT);
      expect(times[0]).toBe(FIRST_STEP);
      expect(times.at(-1)).toBe(age);
    }
    // Ages are even from 0.3 Gyr: about 7% of systems under 1 Gyr (more round M and K stars).
    expect(youngest).toBeLessThan(0.4e9);
    expect(young / runs.length).toBeGreaterThan(0.04);
    expect(young / runs.length).toBeLessThan(0.11);
  });

  it('every present-day feature has a line of the log that set it (S15-10, S15-31)', () => {
    const seen = new Set<string>();
    for (const { evolving, ws } of runs) {
      for (const b of stateBodies(evolving)) {
        if (!ws.states[b.id]) continue; // swallowed (S16b-13)
        const world = ws.worlds[b.id]!;
        seen.add(world.surface);
        const problems = untraced(b, ws.states[b.id]!, world, ws.history[b.id] ?? []);
        if (problems.length > 0) expect.fail(`${ws.seed} ${b.id}: ${problems.join(', ')}`);
      }
    }
    // Every surface the order of tests can give, but Hycean (rare, S15-18), appears somewhere.
    for (const s of [
      'gaseous',
      'molten',
      'ocean',
      'continental',
      'icy',
      'cratered-ice',
      'volcanic',
      'desert',
      'arid',
    ]) {
      expect(seen, s).toContain(s);
    }
    expect(seen).toContain('cratered');
  });

  it('every planet and moon above the major-body mass has a world; the rest none (S15-2)', () => {
    for (const { ws, g } of runs) {
      for (const b of Object.values(g.system.bodies)) {
        const stepped = b.class === 'planet' || (b.class === 'moon' && b.major);
        if (stepped !== (b.world !== undefined)) expect.fail(`${ws.seed} ${b.id}`);
        // An airless body has no atmosphere; giants and envelopes keep theirs (S15-32).
        if (b.world?.atmosphere.main === 'none') expect(b.atmosphereHeight).toBe(0);
        if (b.world && b.world.atmosphere.pressure === undefined) {
          expect(b.atmosphereHeight).toBe(GIANT_ATMOSPHERE_KM);
        }
        // The listed gases (step 8b) leave out at most a few hundredths of the air, or of a
        // thin air a few µbar (gases under `AIR_TOP_BAR` aren't listed).
        const { gases, pressure } = b.world?.atmosphere ?? {};
        if (pressure && b.world?.atmosphere.main !== 'none') {
          const listed = Object.values(gases!).reduce((t, p) => t + p, 0);
          if (!(pressure - listed <= Math.max(0.05 * pressure, 5 * AIR_TOP_BAR)))
            expect.fail(`${ws.seed} ${b.id}: ${listed} of ${pressure}`);
        }
      }
    }
  });

  it('a sub-Neptune in at least 20% of systems, and a Hycean world in under 2% (S15-14, S15-18)', () => {
    expect(stats.having.subNeptune).toBeGreaterThanOrEqual(0.2);
    expect(stats.having.hycean).toBeLessThan(0.02);
  });

  it('waters every rocky planet inside the water line, and strikes the solid ones (S14-7, S16c-38)', () => {
    let struck = 0;
    let open = 0;
    for (const { settled, evolving: ws } of runs) {
      for (const [k, b] of ws.bodies.entries()) {
        const gained = b.mass.water - settled.bodies[k]!.mass.water;
        const before = settled.bodies[k]!;
        // A sub-Neptune on a dry core is watered as a rocky planet is (S15-14).
        const rockyCore =
          b.kind === 'rocky' || (b.kind === 'sub-neptune' && before.mass.water === 0);
        const dry = rockyCore && b.a < ws.disk!.iceLines.water;
        expect(gained > 0, `${ws.seed} ${b.id}`).toBe(dry);
        expect(gained / totalOf(b.mass)).toBeLessThanOrEqual(MAX_WATER_SHARE * (1 + 1e-9));
        const impacts = ws.impacts[b.id] ?? [];
        const giant = b.kind === 'gas-giant' || b.kind === 'ice-giant';
        expect(ws.bombarded[b.id] === undefined, `${ws.seed} ${b.id}`).toBe(giant);
        if (giant) expect(impacts).toEqual([]);
        for (const i of impacts) expect(i.time).toBeLessThanOrEqual(ws.star!.age);
        const blow = ws.giantImpacts[b.id];
        const solids = !giant && totalOf(before.mass) >= EMBRYO_STRIKES_MASS;
        if (solids) open++;
        else expect(blow).toBeUndefined();
        if (blow) {
          struck++;
          expect(blow.time).toBeLessThan(ws.star!.age);
          expect(events(ws, b.id)).toContain('giant-impact');
        }
        expect(events(ws, b.id).includes('water-delivered')).toBe(dry);
      }
    }
    expect(Math.abs(struck / open - EMBRYO_CHANCE)).toBeLessThan(0.03);
  });

  it('a late spike only in systems with a giant, once, at a date before today (S16c-36)', () => {
    let spikes = 0;
    for (const { ws, evolving } of runs) {
      const { spike } = ws.impactRate!;
      const logged = (ws.history[STAR_ID] ?? []).filter((h) => h.event === 'instability');
      expect(
        logged.map((h) => h.time),
        ws.seed,
      ).toEqual(spike ? [spike.time] : []);
      if (!spike) continue;
      spikes++;
      expect(spike.time, ws.seed).toBeLessThan(ws.star!.age);
      const giants = evolving.bodies.filter(
        (b) => b.kind === 'gas-giant' || b.kind === 'ice-giant',
      );
      expect(giants.length, ws.seed).toBeGreaterThan(0);
    }
    expect(spikes / N).toBeGreaterThan(0.45);
    expect(spikes / N).toBeLessThan(0.7);
  });

  it('every world with a surface has a cratering level, its basins those of its history (S16c-37, S16c-38)', () => {
    const levels = new Set<string>();
    let flooded = 0;
    for (const { ws, evolving } of runs) {
      for (const b of stateBodies(evolving)) {
        const w = ws.worlds[b.id];
        const s = ws.states[b.id];
        if (!w || !s) continue; // swallowed (S16b-13)
        const what = `${ws.seed} ${b.id}`;
        const c = w.cratering;
        const melted = w.surface === 'gaseous' || w.surface === 'hycean';
        if (melted) expect(c, what).toBeUndefined();
        const entries = ws.history[b.id] ?? [];
        const all = entries.find((h) => h.event === 'basins-kept')?.data?.['basins'] ?? 0;
        const dated = ws.impacts[b.id] ?? [];
        expect(dated.length, what).toBe(Math.min(Number(all), DATED_BASINS));
        if (!c) continue;
        levels.add(c.level);
        flooded += c.flooded;
        expect(c.basins, what).toBeLessThanOrEqual(Number(all));
        expect(c.flooded, what).toBeLessThanOrEqual(c.basins);
        // A surface renewed now is bare; one still there keeps its dated basins, the largest named.
        if (w.surfaceAge === 0 && !w.volcanic) expect(c.density, what).toBe(0);
        // Under an ocean world's sea none shows (sprint 16c's step 12).
        if (w.surface === 'ocean') expect(c.basins, what).toBe(0);
        const left = w.surface === 'ocean' ? [] : dated.filter((i) => i.time > s.clearedAt);
        expect(c.basins, what).toBeGreaterThanOrEqual(left.length);
        if (left.length) {
          const drawn = Math.max(...left.map((i) => i.craterKm));
          // Drawn for the body as it formed; one that lost its ice has it narrower (S16d-7).
          if (Object.keys(s.lost).length === 0) expect(c.largestBasin, what).toBe(drawn);
          else expect(c.largestBasin, what).toBeLessThanOrEqual(drawn * (1 + 1e-9));
        }
        expect(s.clearedAt, what).toBeLessThanOrEqual(ws.star!.age);
      }
    }
    expect([...levels].sort()).toEqual([...CRATERING_LEVELS].sort());
    expect(flooded).toBeGreaterThan(0);
  });

  it('no basin is wider than the cap on the body as it is, and the dated ones are its own (S16d-7, S16d-14)', () => {
    let narrowed = 0;
    let floodedDated = 0;
    for (const { ws, g } of runs) {
      for (const [id, w] of Object.entries(ws.worlds)) {
        const c = w.cratering;
        if (!c) continue;
        const what = `${ws.seed} ${id}`;
        const s = ws.states[id]!;
        const cap = MAX_CRATER_RADII * g.system.bodies[id]!.radius * (1 + 1e-9);
        if (c.largestBasin !== undefined) expect(c.largestBasin, what).toBeLessThanOrEqual(cap);
        // As many as still show, at the dates in the log, and no older than the body.
        const left =
          w.surface === 'ocean'
            ? []
            : (ws.impacts[id] ?? []).filter((i) => i.time > s.clearedAt).reverse();
        const age = ws.star!.age;
        const ages = c.dated.map((b) => b.age).sort((p, q) => p - q);
        expect(ages, what).toEqual(left.map((i) => age - i.time));
        for (const a of ages) expect(a, what).toBeLessThanOrEqual(age);
        if (c.dated.length > 0) expect(c.dated[0]!.diameter, what).toBe(c.largestBasin);
        const flooded = c.dated.filter((b) => b.flooded).length;
        expect(flooded, what).toBeLessThanOrEqual(c.flooded);
        if (left.some((i) => i.craterKm > cap)) narrowed++;
        floodedDated += flooded;
      }
    }
    // Both happen, or the test shows nothing.
    expect(narrowed).toBeGreaterThan(0);
    expect(floodedDated).toBeGreaterThan(0);
  });

  it('water is told exactly where some lies on the ground, liquid or frozen, and dried seas are gone (S16d-10 to S16d-13)', () => {
    const seen = { sea: 0, frozen: 0, thin: 0, dried: 0 };
    const seeds = new Set<number>();
    let worlds = 0;
    for (const { ws, evolving, g } of runs) {
      const fixed = new Map(stateBodies(evolving).map((b) => [b.id, b.fixed]));
      for (const [id, { world: w }] of Object.entries(g.system.bodies)) {
        if (!w) continue;
        const what = `${ws.seed} ${id}`;
        worlds++;
        seeds.add(w.seed);
        const s = ws.states[id]!;
        const f = bulkOf(fixed.get(id)!, s);
        const seas = w.ocean === 'surface' || w.ocean === 'small-seas';
        // Ice on a rocky body's ground; an icy body is ice itself.
        const frozen = s.waterState === 'ice' && !f.icy && w.surface !== 'gaseous' && !seas;
        if (w.ice.global && !f.icy && !seas) expect(frozen, what).toBe(true);
        expect(w.water !== undefined, what).toBe(seas || frozen);
        if (w.water) {
          expect(w.water.depth, what).toBe(depthOf(s.water, f));
          expect(w.water.cover, what).toBe(Math.min(1, w.water.depth / COVER_FULL_DEPTH));
        }
        if (w.dried) {
          expect(s.wetYears, what).toBeGreaterThan(0);
          expect(seas || w.ice.global, what).toBe(false);
          // They went since the ground was last made anew, or nothing of them would show.
          expect(w.dried.age, what).toBeGreaterThanOrEqual(0);
          expect(w.dried.age, what).toBeLessThanOrEqual(ws.star!.age - s.clearedAt);
        }
        seen.sea += Number(seas);
        seen.frozen += Number(frozen);
        seen.thin += Number(frozen && !w.ice.global);
        seen.dried += Number(w.dried !== undefined);
      }
    }
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(20);
    // A seed each: two alike among 16 000 draws of 2³² is 3 in 100.
    expect(worlds - seeds.size).toBeLessThanOrEqual(1);
  });

  it('polar caps are on a few worlds with seas, never one locked to its star, by the rule (S16d-12)', () => {
    const edges: number[] = [];
    let seas = 0;
    for (const { ws, g } of runs) {
      const locked = new Set(g.record.summary.planets.filter((p) => p.locked).map((p) => p.id));
      for (const { id, world: w, rotation } of Object.values(g.system.bodies)) {
        if (!w) continue;
        const what = `${ws.seed} ${id}`;
        const sunlight = ws.sunlight[id];
        expect(sunlight !== undefined, what).toBe(
          w.ocean === 'surface' || w.ocean === 'small-seas',
        );
        const { capEdge } = w.ice;
        if (sunlight === undefined || locked.has(id)) {
          expect(capEdge, what).toBeUndefined();
          continue;
        }
        seas++;
        // From the saved system's own tilt and spin.
        const { temperature, atmosphere } = w;
        const tilt = starTilt(g.system, id)!;
        const spin = Math.abs(rotation!.wRate);
        const expected = capEdgeOf({ temperature, atmosphere, sunlight, tilt, spin });
        expect(capEdge === undefined, what).toBe(expected === undefined);
        if (capEdge === undefined) continue;
        expect(capEdge, what).toBeCloseTo(expected!, 6);
        // The cap rule leaves `polar`, and so the polar deposits, alone.
        expect(w.ice.polar, what).toBe(false);
        edges.push(capEdge);
      }
    }
    // 13 of some 240 worlds with seas and not locked, from 53° to 83°: most are too warm.
    expect(edges.length).toBeGreaterThan(5);
    expect(edges.length).toBeLessThan(seas / 5);
  });

  it('episodes lie in the bodies’ lives, one going on at most today, and traits and processes agree (S16c-23 to S16c-27)', () => {
    const ongoing = { snowball: 0, overturn: 0 };
    const ever = { snowball: 0, overturn: 0 };
    for (const { ws, g } of runs) {
      const { age } = ws.star!;
      const listed = g.record.summary.episodes;
      expect(listed.every((e, k) => k === 0 || e.start >= listed[k - 1]!.start)).toBe(true);
      for (const [id, w] of Object.entries(ws.worlds)) {
        const s = ws.states[id]!;
        const what = `${ws.seed} ${id}`;
        const own = episodesOf(id, ws.history[id]!);
        expect(own.length, what).toBe(s.snowballs + s.overturns);
        for (const kind of ['snowball', 'overturn'] as const) {
          const [least, most] = kind === 'snowball' ? SNOWBALL_YEARS : OVERTURN_YEARS;
          const mine = own.filter((e) => e.kind === kind);
          const open = mine.filter((e) => e.end === undefined);
          mine.forEach((e, k) => {
            expect(e.start, what).toBeLessThanOrEqual(age);
            if (k > 0) expect(e.start, what).toBeGreaterThanOrEqual(mine[k - 1]!.end!);
            if (e.end === undefined) {
              expect(age - e.start, what).toBeLessThan(most);
              return;
            }
            expect(e.end, what).toBeLessThanOrEqual(age);
            expect(e.end - e.start, what).toBeLessThanOrEqual(most * (1 + 1e-9));
            // One the star's light cut short is over by the step's end.
            if (!ws.star!.late) expect(e.end - e.start, what).toBeGreaterThan(least * (1 - 1e-6));
          });
          expect(open.length, what).toBe(w.ongoing.includes(kind) ? 1 : 0);
          const trait = kind === 'snowball' ? 'snowball-past' : 'overturned';
          if (w.surface !== 'gaseous' && w.surface !== 'hycean') {
            expect(w.traits.includes(trait), what).toBe(mine.length > open.length);
          }
          ongoing[kind] += open.length;
          ever[kind] += mine.length;
        }
        if (w.ongoing.includes('snowball')) expect(w.ocean, what).toBe('under-ice');
        if (w.ongoing.includes('plumes')) expect(w.traits, what).toContain('cryovolcanic');
        if (w.ongoing.includes('flood-basalt')) expect(w.volcanic, what).toBe(true);
        expect(w.traits.includes('magnetic-field'), what).toBe(s.field);
      }
    }
    expect(ever.snowball).toBeGreaterThan(0);
    expect(ever.overturn).toBeGreaterThan(ongoing.overturn);
    expect(ongoing.overturn).toBeGreaterThan(0);
  });

  it('giant impacts strip a few mantles, and the summary, the map and stage 6 agree on what is left (S16c-29)', () => {
    let blows = 0;
    let stripped = 0;
    for (const { ws, g, evolving } of runs) {
      for (const b of ws.bodies) {
        const blow = ws.giantImpacts[b.id];
        if (!blow) continue;
        blows++;
        expect(blow.outcome).toBeDefined();
        const before = evolving.bodies.find((x) => x.id === b.id)!;
        const w = ws.worlds[b.id]!;
        expect(w.traits.includes('stripped-mantle')).toBe(blow.outcome === 'stripped-mantle');
        if (blow.stripped === undefined) continue;
        stripped++;
        const what = `${ws.seed} ${b.id}`;
        expect(blow.stripped, what).toBeGreaterThanOrEqual(STRIP_SHARE[0]);
        expect(blow.stripped, what).toBeLessThanOrEqual(STRIP_SHARE[1]);
        expect(b.mass, what).toEqual(afterImpact(ws, before).mass);
        expect(b.mass.rock, what).toBeCloseTo(before.mass.rock * (1 - blow.stripped), 9);
        expect(b.mass.iron, what).toBe(before.mass.iron);
        expect(ws.moons.some((m) => m.planetId === b.id && m.origin === 'impact')).toBe(false);
        expect(g.record.summary.planets.find((p) => p.id === b.id)!.mass).toEqual(b.mass);
      }
    }
    expect(stripped).toBeGreaterThan(0);
    expect(stripped / blows).toBeLessThan(STRIP_CHANCE);
  });

  it('every moon keeps its origin’s limits, and the band the stand-in uses is empty (S14-9 to S14-14)', () => {
    // A little slack for rounding.
    const within = (x: number, lo: number, hi: number, what: string) => {
      expect(x, what).toBeGreaterThanOrEqual(lo * (1 - 1e-9));
      expect(x, what).toBeLessThanOrEqual(hi * (1 + 1e-9));
    };
    for (const { ws, g, evolving } of runs) {
      const ids = ws.moons.map((m) => m.id);
      expect(new Set(ids).size, ws.seed).toBe(ids.length);
      for (const [path, x] of numbers(ws.moons)) {
        expect(Number.isFinite(x), `${ws.seed} moons${path}`).toBe(true);
      }
      for (const b of ws.bodies) {
        const moons = ws.moons.filter((m) => m.planetId === b.id);
        if (moons.length === 0) continue;
        expect(isLocked(b, ws.star!), `${ws.seed} ${b.id}`).toBe(false);
        const mass = totalOf(b.mass);
        // The limits are those stage 5 placed the moons by; round a red giant the planet's orbit
        // has widened since, and the star lost mass, so its sphere of influence has grown (S16b-13).
        // Stage 5 also saw the planet's mass before stage 6 took off its envelope or the ice it
        // lost (S15-16, S16c-5): seed-958's icy gen-p9 lost half its mass round a red giant.
        const scale = lateOrbitScale(ws.star!);
        const before = evolving.bodies.find((x) => x.id === b.id)!;
        // …but after a giant impact had stripped its mantle (S16c-29).
        const placed = afterImpact(ws, before);
        const formed = { ...b, mass: placed.mass, a: b.a / scale };
        const { radius, soi, hill } = reachOf(
          formed,
          ws.star!.mass,
          conditionsOf(formed, ws.star!),
        );
        const { radius: floorKm, atmosphereHeight, soiRadius } = g.system.bodies[b.id]!;
        // The map's sphere of influence is today's: the one the limits use, on the main sequence
        // and with nothing lost; a planet that lost mass has a smaller one.
        const today = todayStar(ws.star!);
        const mapSoi = reachOf(b, today.mass, conditionsOf(b, today)).soi;
        expect(soiRadius! / AU_KM / mapSoi).toBeCloseTo(1, 9);
        if (totalOf(placed.mass) === mass) expect(mapSoi).toBeGreaterThanOrEqual(soi * (1 - 1e-12));
        const giant = b.kind === 'gas-giant' || b.kind === 'ice-giant';
        const count = (origin: MoonOrigin) => moons.filter((m) => m.origin === origin).length;
        expect(count('disk')).toBeLessThanOrEqual(giant ? MAX_DISK_MOONS : 0);
        expect(count('capture')).toBeLessThanOrEqual(giant ? MAX_CAPTURED + 1 : 2);
        expect(count('impact')).toBeLessThanOrEqual(giant ? 0 : 1);
        const disk = moons.filter((m) => m.origin === 'disk');
        const spaced = disk.map((m) => ({ a: m.a, mass: totalOf(m.mass) }));
        expect(spacingViolations(spaced, mass / EARTH_MASSES_PER_SUN), ws.seed).toEqual([]);

        for (const m of moons) {
          const what = `${ws.seed} ${m.id}`;
          const near = m.a * (1 - m.e);
          const far = m.a * (1 + m.e);
          // What validation will ask of the converted moon.
          expect(near * AU_KM, what).toBeGreaterThan(floorKm + atmosphereHeight);
          expect(far, what).toBeLessThan(soi);
          const moonMass = totalOf(m.mass);
          if ((moonMass * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG) {
            const own = laplaceSoiRadius(m.a, moonMass, mass) * AU_KM;
            expect(own, what).toBeGreaterThan(smallRadiusKm(m.mass));
          }
          if (giant) {
            const clear = far <= INNER_REGION * soi * (1 + 1e-9);
            expect(clear || near >= INNER_REGION * soi * (1 - 1e-9), what).toBe(true);
          }
          if (m.origin === 'disk')
            within(m.a, DISK_MOON_START[0] * radius, DISK_MOON_REACH * radius, what);
          else if (m.origin === 'impact') {
            within(m.a, IMPACT_MOON_RADII[0] * radius, IMPACT_MOON_RADII[1] * radius, what);
            within(far, 0, FORWARD_HILL * hill, what);
          } else if (m.e <= ROUND_E) {
            expect(giant && disk.length === 0, what).toBe(true);
            within(m.a, LARGE_CAPTURE_RADII[0] * radius, LARGE_CAPTURE_RADII[1] * radius, what);
          } else {
            within(m.e, ...CAPTURED_E, what);
            within(near, INNER_REGION * soi, CAPTURED_MAX_SOI * soi, what);
            within(far, 0, CAPTURED_MAX_SOI * soi, what);
            within(far, 0, (m.i > Math.PI / 2 ? BACKWARD_HILL : FORWARD_HILL) * hill, what);
          }
        }
      }
    }
  });

  it('resonant chains on about half of gas giants and fewer ice giants, at exact ratios (S16c-6)', () => {
    /** Giants with two disk moons or more, and of them those with a chain. */
    const giants: Record<'gas-giant' | 'ice-giant', [number, number]> = {
      'gas-giant': [0, 0],
      'ice-giant': [0, 0],
    };
    const wrapped = (x: number) => {
      const w = ((x % TWO_PI) + TWO_PI) % TWO_PI;
      return Math.min(w, TWO_PI - w);
    };
    let unbroken = 0;
    const within = (x: number, lo: number, hi: number, what: string) => {
      expect(x, what).toBeGreaterThanOrEqual(lo);
      expect(x, what).toBeLessThanOrEqual(hi);
    };
    for (const { ws, g } of runs) {
      for (const b of ws.bodies) {
        if (b.kind !== 'gas-giant' && b.kind !== 'ice-giant') continue;
        const disk = ws.moons.filter((m) => m.planetId === b.id && m.origin === 'disk');
        const chain = g.record.summary.chains.find((c) => c.planetId === b.id);
        if (disk.length >= 2) {
          giants[b.kind][0]++;
          if (chain) giants[b.kind][1]++;
        }
        if (!chain) {
          expect(
            disk.some((m) => m.chain),
            `${ws.seed} ${b.id}`,
          ).toBe(false);
          continue;
        }
        // The inner two to four disk moons, inside out, as the facts give them.
        const members = chain.moonIds.map((id) => g.record.summary.moons.find((m) => m.id === id)!);
        expect(members.length).toBeGreaterThanOrEqual(2);
        expect(members.length).toBeLessThanOrEqual(MAX_CHAIN);
        const byA = [...disk].sort((p, q) => p.a - q.a).slice(0, members.length);
        expect(byA.map((m) => m.id)).toEqual(chain.moonIds);
        const brokenAt = members[0]!.chain!.brokenAt;
        const orbits = members.map((m) => g.system.bodies[m.id]!.orbit!);
        members.forEach((m, k) => {
          const what = `${ws.seed} ${m.id}`;
          expect(m.chain!.place, what).toBe(k);
          expect(m.chain!.brokenAt, what).toBe(brokenAt);
          within(m.forcedE!, ...FORCED_E, what);
          if (k === 0) return;
          const [p, q] = m.chain!.ratio;
          const ratio = orbits[k - 1]!.meanMotion / orbits[k]!.meanMotion;
          if (brokenAt === undefined) {
            // Exact, and the forced e is the orbit's. A moon that lost ice in stage 6 (S16c-5) keeps
            // its a, so its n moves by about half its lost share of the planet's mass.
            const shrank = [m.id, members[k - 1]!.id].some((id) =>
              Object.values(ws.states[id]?.lost ?? {}).some((x) => (x ?? 0) > 0),
            );
            expect(Math.abs(ratio / (p / q) - 1), what).toBeLessThan(shrank ? 1e-4 : 1e-12);
            expect(orbits[k]!.e, what).toBe(m.forcedE);
          } else {
            // Drifted off by 1 to 3% of a: 1.5 to 4.5% of n.
            expect(ratio / (p / q), what).toBeGreaterThan(1.014);
            expect(ratio / (p / q), what).toBeLessThan(1.046);
          }
        });
        if (brokenAt !== undefined) continue;
        unbroken++;
        // Resonant angles 0 and Laplace angles 180° in the converted orbits.
        const lambda = orbits.map((o) => o.lan + o.argp + o.meanAnomaly);
        for (let k = 1; k < orbits.length; k++) {
          const [p, q] = members[k]!.chain!.ratio;
          const varpi = orbits[k - 1]!.lan + orbits[k - 1]!.argp;
          expect(wrapped(p * lambda[k]! - q * lambda[k - 1]! - varpi), ws.seed).toBeLessThan(1e-9);
        }
        for (let k = 2; k < orbits.length; k++) {
          const laplace = lambda[k - 2]! - 3 * lambda[k - 1]! + 2 * lambda[k]!;
          expect(wrapped(laplace - Math.PI), ws.seed).toBeLessThan(1e-9);
        }
      }
    }
    const share = (kind: keyof typeof giants) => giants[kind][1] / giants[kind][0];
    expect(share('gas-giant')).toBeGreaterThan(0.35);
    expect(share('gas-giant')).toBeLessThan(0.65);
    expect(share('ice-giant')).toBeGreaterThan(0.1);
    expect(share('ice-giant')).toBeLessThan(0.3);
    expect(unbroken).toBeGreaterThan(50);
  });

  it('Titans from ices, at least one per 200 systems; methane only with its haze and its air (S16c-16)', () => {
    const titans = { disk: 0, capture: 0, impact: 0 };
    let hazy = 0;
    for (const { ws, g } of runs) {
      const bodies = [
        ...g.record.summary.planets.map((b) => ({ ...b, origin: undefined })),
        ...g.record.summary.moons,
      ];
      for (const b of bodies) {
        const w = b.world;
        if (!w) continue;
        const what = `${ws.seed} ${b.id}`;
        if (b.origin && isTitan(w)) titans[b.origin]++;
        // Methane in the air is resupplied today: hazy, going on, and a deposit of its own.
        const on = w.ongoing.includes('methane-outgassing');
        expect(w.traits.includes('hazy'), what).toBe(on);
        expect(
          b.deposits.some((d) => d.rule === 'methane-air'),
          what,
        ).toBe(on);
        if (on) hazy++;
      }
    }
    // Measured: 41 Titans over the thousand seeds, and 273 hazy bodies, 3 of them moons; since step
    // 8 (methane kept from 0.2 bar), about 36 Titans and 300 hazy bodies, 11 of them moons. Since
    // step 10 (S16c-43, S16c-44), 4 round giants from their own disks and 72 made by impacts, most
    // round icy planets and sub-Neptunes; a captured one is too light.
    expect(titans.disk).toBeGreaterThan(0);
    expect(titans.disk).toBeLessThanOrEqual(15);
    expect(titans.impact).toBeGreaterThanOrEqual(45);
    expect(titans.impact).toBeLessThanOrEqual(105);
    expect(hazy).toBeGreaterThan(0);
  });

  it('the bodies as tuned at sprint 16c’s step 8, the look’s numbers (S16c-8)', () => {
    // Measured over seed-0 to seed-999: plain moons 75.0% of stepped moons (68.5% before sprint
    // 16c; the look sets the target), chains 31.7, Titans 2.4, Europas 5.5, Ios 3.5 and Callistos
    // 86.5 per 100 giants; per 100 bodies dark-trailing 12.4 and hazy 2.0; moons of young ice 7.0%.
    const d = stats.details;
    const within = (key: keyof typeof d, low: number, high: number) => {
      expect(d[key], key).toBeGreaterThanOrEqual(low);
      expect(d[key], key).toBeLessThanOrEqual(high);
    };
    within('plainMoons', 0.7, 0.8);
    within('chains', 25, 40);
    within('titans', 1, 5);
    within('europas', 3, 9);
    // Step 10 (S16c-43, S16c-44): 7.6, drier inner disk moons and more impact moons; 4.1 before.
    within('ios', 4, 11);
    // Step 9b's observed disks (S16c-48) moved Callistos from 75.6 to 61.1.
    // Step 11 (S16c-38): 97.0, as one impact no longer melts a small moon's ice (partly layered
    // moons 22.5 to 19.3 per 100 bodies, unlayered 9.4 to 12.4).
    within('callistos', 80, 115);
    within('trait-dark-trailing', 9, 16);
    within('trait-hazy', 1.2, 3);
    // Since step 9's ages from 0.3 Gyr, every moon of a system under `OLD_ICE_AGE` (1 Gyr, about
    // 7% of systems) is young ice: 12.8%.
    within('moons-icy', 0.09, 0.16);
  });

  it('every world’s traits and processes are known, in order, and its surface no older than it (S16c-18, S16c-19)', () => {
    const traits = new Set<string>();
    for (const { evolving, ws } of runs) {
      const age = ws.star!.age;
      for (const b of stateBodies(evolving)) {
        const w = ws.worlds[b.id];
        if (!w) continue; // swallowed (S16b-13)
        const what = `${ws.seed} ${b.id}`;
        const t = w.traits.map((x) => WORLD_TRAITS.indexOf(x));
        const o = w.ongoing.map((x) => ONGOING_PROCESSES.indexOf(x));
        for (const list of [t, o]) {
          expect(
            list.every((k, j) => k >= 0 && (j === 0 || k > list[j - 1]!)),
            what,
          ).toBe(true);
        }
        expect(w.surfaceAge, what).toBeGreaterThanOrEqual(0);
        expect(w.surfaceAge, what).toBeLessThanOrEqual(age - b.fixed.formedTime);
        for (const x of w.traits) traits.add(x);
      }
    }
    for (const x of ['dark-leading', 'dark-trailing', 'sulfur-stained', 'extreme-seasons']) {
      expect(traits, x).toContain(x);
    }
  });

  it('converted moons and small bodies are all there, with names of their own (S14-21 to S14-24)', () => {
    for (const { ws, g } of runs) {
      const { system, record } = g;
      const { summary } = record;
      const bodies = Object.values(system.bodies);
      const made = [...ws.bodies, ...ws.moons, ...ws.smallBodies];
      // The star, and its companion if it has one (S16b-9).
      const stars = ws.star!.companion ? 2 : 1;
      expect(bodies.length, ws.seed).toBe(stars + made.length);
      expect(new Set(bodies.map((b) => b.name)).size, ws.seed).toBe(bodies.length);
      expect(new Set(bodies.map((b) => b.id)).size, ws.seed).toBe(bodies.length);

      const { counts, planets, moons, smallBodies, belts } = summary;
      expect(moons.length).toBe(ws.moons.length);
      expect(smallBodies.length).toBe(ws.smallBodies.length);
      expect(belts).toEqual(ws.belts);
      const ofClass = (cls: Body['class']) => bodies.filter((b) => b.class === cls).length;
      expect([counts.moons, counts.asteroids, counts.dwarfPlanets, counts.comets], ws.seed).toEqual(
        [ofClass('moon'), ofClass('asteroid'), ofClass('dwarf-planet'), ofClass('comet')],
      );
      // The summary's facts are the system's, in the order it promises.
      const order = moons.map((m) => planets.findIndex((p) => p.id === m.planetId));
      for (const [k, m] of moons.entries()) {
        const b = system.bodies[m.id]!;
        const last = moons[k - 1];
        const outward =
          !last || order[k - 1]! < order[k]! || (order[k - 1] === order[k] && last.a <= m.a);
        // Moons above the major-body mass have a world (S15-2), and air from it (S15-32).
        const ok =
          outward &&
          b.name === m.name &&
          b.parentId === m.planetId &&
          b.radius === m.radius &&
          (m.world !== undefined) === b.major &&
          b.atmosphereHeight === (m.world ? atmosphereHeightOf(m.world, b.mu, b.radius) : 0);
        if (!ok) expect.fail(`${ws.seed} ${m.id}`);
        if (m.world) expect(b.world, m.id).toEqual(m.world);
      }
      // A comet a red giant dried out is an asteroid, still among the comets' C numbers (S16b-14).
      const isComet = (b: { group: string }) => b.group === 'comet';
      for (const [k, f] of smallBodies.entries()) {
        const b = system.bodies[f.id]!;
        const last = smallBodies[k - 1];
        const inOrder =
          !last || (isComet(last) === isComet(f) ? last.radius >= f.radius : isComet(f));
        const ok =
          inOrder && b.name === f.name && b.class === f.class && b.parentId === system.rootId;
        if (!ok) expect.fail(`${ws.seed} ${f.id}`);
      }
    }
  });

  it('round a giant, converted moons stay inside 7% of the SOI or outside it (S14-9, S14-11)', () => {
    for (const { ws, g } of runs) {
      for (const { id, kind } of g.record.summary.planets) {
        if (kind !== 'gas-giant' && kind !== 'ice-giant') continue;
        const { soiRadius, childIds } = g.system.bodies[id]!;
        for (const { a, e } of childIds.map((c) => g.system.bodies[c]!.orbit!)) {
          const inside = a * (1 + e) <= INNER_REGION * soiRadius! * (1 + 1e-9);
          const outside = a * (1 - e) >= INNER_REGION * soiRadius! * (1 - 1e-9);
          if (!inside && !outside) expect.fail(`${ws.seed} ${id}`);
        }
      }
    }
  });

  it('a moon’s orbit and make-up tell its origin, from the system alone (done when 2)', () => {
    const all: Record<MoonOrigin, number> = { disk: 0, capture: 0, impact: 0 };
    const right: Record<MoonOrigin, number> = { disk: 0, capture: 0, impact: 0 };
    let backwardSpins = 0;
    for (const { ws, g } of runs) {
      for (const { id, origin } of g.record.summary.moons) {
        const moon = g.system.bodies[id]!;
        all[origin]++;
        if (guessOrigin(g.system, moon) === origin) right[origin]++;
        // S14-22: with the planet's spin, whichever way that goes.
        if (origin !== 'disk') continue;
        expect(tilts(g.system, moon).toEquator, `${ws.seed} ${id}`).toBeLessThan(1.001 * DEG);
        if (g.system.bodies[moon.parentId!]!.rotation!.wRate < 0) backwardSpins++;
      }
    }
    for (const origin of ['disk', 'capture', 'impact'] as const) {
      expect(right[origin] / all[origin], origin).toBeGreaterThanOrEqual(0.95);
    }
    expect(backwardSpins).toBeGreaterThan(0);
  });

  it('every giant with room has a moon, and moons of every origin appear in about the planned mix', () => {
    let large = 0;
    for (const { ws } of runs) {
      large += ws.moons.filter((m) => m.origin === 'capture' && m.e <= ROUND_E).length;
      for (const b of ws.bodies) {
        if (b.kind !== 'gas-giant' && b.kind !== 'ice-giant') continue;
        if (!giantHasRoom(reachOf(b, ws.star!.mass)) || isLocked(b, ws.star!)) continue;
        expect(
          ws.moons.some((m) => m.planetId === b.id),
          `${ws.seed} ${b.id}`,
        ).toBe(true);
      }
    }
    const { impactMoon, diskMoon, capturedMoon } = stats.having;
    // 0.56 since one planet in four with room gets one (S16c-44); 0.31 before.
    expect(impactMoon).toBeGreaterThanOrEqual(0.45);
    expect(impactMoon).toBeLessThanOrEqual(0.68);
    expect(diskMoon).toBeGreaterThan(0.4);
    expect(capturedMoon).toBeGreaterThan(0.4);
    expect(large).toBeGreaterThan(0);
  });

  it('every small body has a valid orbit, and belts are clear of the planets (S14-15 to S14-19)', () => {
    const fewest = SMALL_BODY_MIN * BELTLESS_COMET_SHARE[0];
    for (const { ws } of runs) {
      const ids = ws.smallBodies.map((b) => b.id);
      expect(new Set(ids).size, ws.seed).toBe(ids.length);
      // Without a belt, perhaps comets alone (step 16f of sprint 16c). A red giant may have swallowed
      // some (S16b-13).
      if (!ws.star!.late) expect(ids.length, ws.seed).toBeGreaterThanOrEqual(fewest);
      expect(ids.length, ws.seed).toBeLessThanOrEqual(SMALL_BODY_MAX);
      for (const [path, x] of numbers({ belts: ws.belts, bodies: ws.smallBodies })) {
        if (!Number.isFinite(x)) expect.fail(`${ws.seed} ${path}`);
      }
      const orbits = ws.bodies.map((b) => [b.a * (1 - b.e), b.a * (1 + b.e)] as const);
      for (const { inner, outer } of ws.belts) {
        expect(outer / inner, ws.seed).toBeGreaterThanOrEqual(1.2);
        for (const [near, far] of orbits) expect(far < inner || near > outer, ws.seed).toBe(true);
      }
      const today = todayStar(ws.star!);
      const starAU = (today.radius * SUN_RADIUS_KM) / AU_KM;
      const starMass = today.mass * EARTH_MASSES_PER_SUN;
      for (const b of ws.smallBodies) {
        // Few assertions a body, as there are tens of thousands.
        const near = b.a * (1 - b.e);
        const far = b.a * (1 + b.e);
        const belted = b.group === 'inner-belt' || b.group === 'outer-belt';
        const mass = totalOf(b.mass);
        const radius = smallRadiusKm(b.mass);
        const major = (mass * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG;
        const soi = laplaceSoiRadius(b.a, mass, starMass) * AU_KM;
        const problem = [
          !(b.e >= 0 && b.e <= COMET_MAX_E) && 'e',
          !(near >= MIN_STAR_RADII * starAU * (1 - 1e-9)) && 'too close to the star',
          !(mass > 0) && 'no mass',
          major && !(soi >= MIN_SOI_RADII * radius * (1 - 1e-9)) && 'sphere of influence',
          belted && !orbits.every(([pn, pf]) => pf < near || pn > far) && 'crosses a planet',
          !(ws.history[b.id]!.at(-1)!.time <= ws.star!.age) && 'dates',
        ].filter(Boolean);
        if (problem.length > 0) expect.fail(`${ws.seed} ${b.id}: ${problem.join(', ')}`);
      }
    }
  });

  it('a median of 30 to 45 small bodies, with both belts, dwarf planets, strays and comets', () => {
    expect(stats.numbers.smallBodies.median).toBeGreaterThanOrEqual(30);
    expect(stats.numbers.smallBodies.median).toBeLessThanOrEqual(45);
    expect(stats.having.innerBelt).toBeGreaterThan(0.25);
    expect(stats.having.outerBelt).toBeGreaterThan(0.45);
    expect(stats.having.bothBelts).toBeGreaterThan(0.1);
    const strays = runs.filter(({ ws }) => ws.smallBodies.some((b) => b.group === 'stray'));
    expect(strays.length / N).toBeGreaterThan(0.4);
    // A red giant may dry its comets out into asteroids (S16b-14).
    for (const { ws, g } of runs) {
      if (!ws.star!.late) expect(g.record.summary.counts.comets, ws.seed).toBeGreaterThan(0);
    }
    expect(DWARF_PLANET_RADIUS).toBe(400);
    expect(stats.having.dwarfPlanet).toBeGreaterThan(0.2);
  });

  it('star types are within 5 points of their targets', () => {
    for (const [type, share] of STAR_TYPE_MIX) {
      expect(Math.abs(stats.starTypes[type] - share), type).toBeLessThan(0.05);
    }
  });

  it('38 to 58% have a gas giant, fewer round M dwarfs (S16c-41, S16c-48: measured, not a target)', () => {
    // Without the tuning (decision 667), over seed-0 to seed-999: 59.9% of systems; M 41%, K 67%,
    // G 72%, F 69% (before, tuned: 49%; M 20%, K 55%, G 70%, F 72%). With step 9b's observed disks
    // (S16c-48): 47.8%; M 31%, K 53%, G 59%, F 59%. These ranges only catch an accidental change;
    // the shares are compared with surveys, not aimed at.
    const { having, byStarType } = stats;
    expect(having.gasGiant).toBeGreaterThanOrEqual(0.38);
    expect(having.gasGiant).toBeLessThanOrEqual(0.58);
    const { M, K, G, F } = byStarType;
    expect(M.having.gasGiant).toBeGreaterThan(0.2);
    expect(M.having.gasGiant).toBeLessThan(0.42);
    expect(M.having.gasGiant).toBeLessThan(K.having.gasGiant);
    // G and F stars together: there are few F.
    const share =
      (G.having.gasGiant * G.systems + F.having.gasGiant * F.systems) / (G.systems + F.systems);
    expect(K.having.gasGiant).toBeLessThan(share);
  });

  it('every migration event is present, in about the planned mix, chains commoner round M dwarfs', () => {
    const { migration, byStarType } = stats;
    expect(migration.none).toBeGreaterThan(0.5);
    expect(migration.none).toBeLessThan(0.7);
    expect(migration['compact-chain']).toBeGreaterThan(0.15);
    expect(migration['compact-chain']).toBeLessThan(0.25);
    // Hot giants in about 3% of systems (step 7b of sprint 15).
    expect(migration['hot-giant']).toBeGreaterThan(0.015);
    expect(migration['hot-giant']).toBeLessThan(0.05);
    expect(migration['grand-tack']).toBeGreaterThan(0.06);
    expect(migration['grand-tack']).toBeLessThan(0.16);
    // Above the share over all systems, so above the others' too.
    expect(byStarType.M.migration['compact-chain']).toBeGreaterThan(migration['compact-chain']);
    for (const { g } of runs) {
      const giantEvent =
        g.record.summary.migration === 'hot-giant' || g.record.summary.migration === 'grand-tack';
      expect(g.record.summary.migrationGiant !== undefined).toBe(giantEvent);
    }
  });
});

/**
 * Each material's share of the thousand systems, [lowest, highest]: anywhere, and rich (graded
 * materials only). Measured at steps 14 and 14c of sprint 16c (seed-1 to seed-1000), since when a
 * deposit follows from its conditions alone (S16c-35): the measured share is in the comment, the margins are
 * wide enough for noise. None is a target.
 */
const MATERIAL_SHARES: Record<RawMaterialId, { any: [number, number]; rich?: [number, number] }> = {
  'water-ice': { any: [0.99, 1] }, // 0.999
  'carbon-dioxide': { any: [0.98, 1] }, // 0.990
  methane: { any: [0.87, 0.97] }, // 0.920
  ammonia: { any: [0.98, 1], rich: [0.14, 0.25] }, // 0.994, 0.195
  nitrogen: { any: [0.9, 0.99] }, // 0.951
  'carbonaceous-rock': { any: [0.99, 1] }, // 1
  'silicate-rock': { any: [0.95, 1] }, // 0.979
  'iron-nickel': { any: [0.72, 0.86], rich: [0.35, 0.49] }, // 0.792, 0.422
  'light-metal-ore': { any: [0.95, 1], rich: [0.2, 0.33] }, // 0.979 (in any rock), 0.262
  'sulfide-ore': { any: [0.66, 0.8], rich: [0.14, 0.24] }, // 0.742, 0.185
  'rare-earth-ore': { any: [0.33, 0.45], rich: [0.12, 0.22] }, // 0.389, 0.164
  'uranium-ore': { any: [0.33, 0.45], rich: [0.08, 0.17] }, // 0.391, 0.122
  'platinum-ore': { any: [0.45, 0.58], rich: [0.44, 0.57] }, // 0.518, 0.508
  phosphate: { any: [0.72, 0.85], rich: [0.14, 0.24] }, // 0.811, 0.185
  salts: { any: [0.97, 1] }, // 0.992
};

describe('deposits over a thousand seeds (step 7 of sprint 16)', () => {
  /** Every body's deposits in each system, from the summary (as on its `Body`). */
  const bodiesOf = (g: GeneratedSystem) => [
    ...g.record.summary.planets.map((p) => ({ id: p.id, deposits: p.deposits, world: p.world })),
    ...g.record.summary.moons.map((m) => ({ id: m.id, deposits: m.deposits, world: m.world })),
    ...g.record.summary.smallBodies.map((b) => ({
      id: b.id,
      deposits: b.deposits,
      world: undefined,
    })),
  ];

  it('every material in some system, each graded one rich in 1%; shares as measured', () => {
    const any = new Map<RawMaterialId, number>();
    const rich = new Map<RawMaterialId, number>();
    for (const { g } of runs) {
      const all = bodiesOf(g).flatMap((b) => b.deposits);
      for (const m of new Set(all.map((d) => d.material))) any.set(m, (any.get(m) ?? 0) + 1);
      const r = new Set(all.filter((d) => d.grade === 'rich').map((d) => d.material));
      for (const m of r) rich.set(m, (rich.get(m) ?? 0) + 1);
    }
    for (const m of RAW_MATERIAL_IDS) {
      const a = (any.get(m) ?? 0) / N;
      const r = (rich.get(m) ?? 0) / N;
      expect(a, m).toBeGreaterThan(0);
      if (rawMaterials[m].graded) expect(r, `rich ${m}`).toBeGreaterThanOrEqual(0.01);
      else expect(r, `rich ${m}`).toBe(0);
      const want = MATERIAL_SHARES[m];
      expect(a, m).toBeGreaterThanOrEqual(want.any[0]);
      expect(a, m).toBeLessThanOrEqual(want.any[1]);
      if (want.rich) {
        expect(r, `rich ${m}`).toBeGreaterThanOrEqual(want.rich[0]);
        expect(r, `rich ${m}`).toBeLessThanOrEqual(want.rich[1]);
      }
    }
  });

  it('life wherever its conditions held for long enough, and only there (S16c-34)', () => {
    // Measured: surface life ever 30.2%, today 22.3%, complex 17.1%, sentient 5.3%, an extinction
    // 7.4%; life under ice 23.6%, complex 14.3%, sentient 4.5% (seed-1 to seed-1000, step 15: seas
    // end at the habitable zone's outer edge, and sentient life comes by chance).
    const shares: [number, number, number][] = [
      [stats.having.lifeEver, 0.25, 0.36],
      [stats.having.life, 0.17, 0.28],
      [stats.having.complexLife, 0.12, 0.22],
      [stats.having.sentientLife, 0.02, 0.09],
      [stats.having.lifeSetBack, 0.04, 0.12],
      [stats.having.lifeUnderIce, 0.18, 0.3],
      [stats.having.complexUnderIce, 0.1, 0.19],
      [stats.having.sentientUnderIce, 0.02, 0.08],
    ];
    for (const [share, low, high] of shares) {
      expect(share).toBeGreaterThan(low);
      expect(share).toBeLessThan(high);
    }
    let lifeless = 0;
    for (const { evolving, ws } of runs) {
      const age = ws.star!.age;
      for (const [id, world] of Object.entries(ws.worlds)) {
        const what = `${ws.seed} ${id}`;
        const log = ws.history[id]!.filter((e) => e.stage === 'evolution');
        const dates = (event: string) => log.filter((e) => e.event === event).map((e) => e.time);
        const values = ws.states[id]!;
        if (world.life !== 'none') expect(world.temperature, what).toBeLessThanOrEqual(423);
        // Each stage its years after the last, or after an extinction since; none skipped.
        for (const [stage, before, years] of [
          ['sentient-life', 'complex-life', SENTIENT_LIFE_YEARS],
          ['complex-life', 'oxygen-life', COMPLEX_LIFE_YEARS],
          ['oxygen-life', 'simple-life', OXYGEN_LIFE_YEARS],
        ] as const) {
          for (const t of dates(stage)) {
            const starts = [
              ...dates(before),
              ...(before === 'simple-life' ? dates('life-surfaced') : []),
              ...dates('life-reset'),
            ].filter((x) => x < t);
            // The latest of them, so no extinction is passed over.
            const after = t - Math.max(...starts) - years;
            expect(after, `${what} ${stage}`).toBeGreaterThan(-10);
            // Sentient life alone waits longer, by chance.
            if (stage !== 'sentient-life') expect(after, `${what} ${stage}`).toBeLessThan(10);
          }
        }
        // Every snowball is an extinction of what life there is, at its own date.
        for (const e of log.filter((x) => x.event === 'snowball-began')) {
          const was = log.filter((x) => x.time < e.time && x.changes?.life).at(-1)?.changes?.life;
          if (was === undefined || was === 'none') continue;
          expect([...dates('life-reset'), ...dates('life-ended')], what).toContain(e.time);
        }
        expect(values.lifeResets, what).toBe(dates('life-reset').length);
        expect(world.traits.includes('life-reset'), what).toBe(values.lifeResets > 0);
        // Seas without life are young, or were too hot until lately.
        if (world.ocean !== 'surface' || world.life !== 'none') continue;
        lifeless++;
        const since = Math.max(
          ws.giantImpacts?.[id]?.time ?? 0,
          ...log
            .filter((e) => e.changes?.waterState === 'liquid' || e.data?.['seas'] === 'boiled')
            .map((e) => e.time),
        );
        if (age - since < 5e8 || world.temperature > 423) continue;
        const { temperatures } = evolveAll(evolving, stageRng(ws.seed, 'evolution')).get(id)!;
        const steps = stepTimes(ws.star!).slice(-temperatures.length);
        expect(
          temperatures.some((t, k) => t > 423 && age - steps[k]! < 9e8),
          what,
        ).toBe(true);
      }
      for (const [id, h] of Object.entries(ws.states)) {
        // Under ice: an ocean on rock for 0.5, 2.5 and 3 billion years, and never oxygen from it.
        if (h.lifeUnderIce === 'none') continue;
        expect(ws.worlds[id]!.ocean, `${ws.seed} ${id}`).toBe('under-ice');
        expect(ws.worlds[id]!.life).toBe('none');
      }
    }
    expect(lifeless).toBeGreaterThan(5);
  });

  it('every world today agrees with itself: air, temperature, water, surface, life, ice (step 16b)', () => {
    let worlds = 0;
    let held = 0;
    const LEAST_ICE = 0.002;
    for (const { ws } of runs) {
      const fixed = new Map(stateBodies(ws).map((b) => [b.id, b.fixed]));
      for (const [id, s] of Object.entries(ws.states)) {
        const world = ws.worlds[id]!;
        if (world.surface === 'gaseous' || world.surface === 'hycean') continue;
        worlds++;
        const t = world.temperature;
        const what = `${ws.seed} ${id} at ${t.toFixed(1)} K`;
        const { gases } = world.atmosphere;
        // Each gas is at most at its vapour pressure (and a round of the solution's tolerance).
        for (const gas of ['carbon-dioxide', 'nitrogen', 'methane'] as const) {
          const most = vapourPressureOf(gas, t);
          expect(s.air[gas] ?? 0, `${what}: ${gas}`).toBeLessThanOrEqual(1.02 * most);
        }
        if (t < 647) {
          const steam = gases.water ?? 0;
          expect(steam, `${what}: steam`).toBeLessThanOrEqual(1.02 * saturationPressure(t));
        }
        // Liquid water between its freezing and boiling points, ice below, and life only in seas.
        const seas = world.ocean === 'surface' || world.ocean === 'small-seas';
        expect(s.waterState === 'liquid', what).toBe(seas);
        if (seas) {
          expect(t, what).toBeGreaterThanOrEqual(273);
          // Seas under nothing but their own steam are at their boiling point, by a law for the steam's
          // pressure that is up to 4 K from this one.
          const own = (gases.water ?? 0) > 0.9 * world.atmosphere.pressure!;
          expect(t, what).toBeLessThan(boilingPoint(world.atmosphere.pressure!) + (own ? 4 : 1));
        }
        if (s.waterState === 'ice' && !world.ongoing.includes('snowball')) {
          expect(t, what).toBeLessThan(273.16);
        }
        if (world.life !== 'none') {
          expect(seas || world.ongoing.includes('snowball'), what).toBe(true);
          expect(t, what).toBeLessThanOrEqual(423);
        }
        // Its surface by its temperature, and no steam hotter than rock boils but by starlight.
        expect(world.surface === 'molten', what).toBe(t >= MOLTEN_SURFACE);
        if (world.ice.global) expect(t, what).toBeLessThan(273.16);
        // Ice to mine wherever ice covers the ground, and none on a body with no cold place.
        const ice = (ws.deposits[id] ?? []).filter((d) => d.material === 'water-ice');
        const depth = depthOf(s.water, bulkOf(fixed.get(id)!, s));
        if (world.ice.global || (s.waterState === 'ice' && depth > LEAST_ICE)) {
          expect(ice.length, what).toBeGreaterThan(0);
          held++;
        }
        if (t > 273.16)
          expect(
            ice.every((d) => d.setting === 'polar'),
            what,
          ).toBe(true);
      }
    }
    expect(worlds).toBeGreaterThan(10_000);
    expect(held).toBeGreaterThan(1000);
  });

  it('a stepped body holds water ice exactly where stage 6 left ice at its surface (S16c-14)', () => {
    let held = 0;
    for (const { ws } of runs) {
      const inputs = depositInputs(ws, stageRng(ws.seed, 'evolution'));
      for (const input of inputs) {
        const values = input.values;
        if (!values || input.role === 'small-moon') continue;
        const what = `${ws.seed} ${input.id}`;
        const left = values.water > 0 && values.waterState === 'ice';
        const ice = (ws.deposits[input.id] ?? []).some((d) => d.rule === 'bulk-water-ice');
        if (ice) expect(left, what).toBe(true);
        if (left && input.fixed.icy) expect(ice, what).toBe(true);
        if (ice) held++;
      }
    }
    expect(held).toBeGreaterThan(1000);
  });

  it('no surface or body ice on a body warmer today than that ice stays at', () => {
    /** The ice each rule's deposit is, for the rules that read a body's ices. */
    const ICE_OF: Record<string, keyof typeof AIRLESS_ICE_LIMIT> = {
      'bulk-water-ice': 'water',
      'co2-ices': 'carbonDioxide',
      methane: 'methane',
      'lean-ammonia': 'ammonia',
      'brine-ammonia': 'ammonia',
      'nitrogen-ice': 'nitrogen',
    };
    let checked = 0;
    for (const { ws } of runs) {
      const inputs = new Map(
        depositInputs(ws, stageRng(ws.seed, 'evolution')).map((i) => [i.id, i]),
      );
      for (const [id, deposits] of Object.entries(ws.deposits)) {
        const input = inputs.get(id)!;
        for (const d of deposits) {
          const ice = ICE_OF[d.rule];
          // A stepped body's water ice is stage 6's (S16c-14), checked above.
          if (!ice || (ice === 'water' && input.values !== undefined)) continue;
          const what = `${ws.seed} ${id} ${d.rule} at ${input.fixed.temperature.toFixed(0)} K`;
          expect(input.fixed.temperature, what).toBeLessThanOrEqual(iceLimit(input, ice));
          expect(input.fixed.temperature, what).toBeLessThanOrEqual(UNDER_AIR_ICE_LIMIT[ice]);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(50_000);
  });

  it('no body holds all 15; one with all five concentrated ores rich is an old living world with plates', () => {
    let jackpots = 0;
    for (const { g, ws } of runs) {
      const inputs = new Map(
        depositInputs(ws, stageRng(ws.seed, 'evolution')).map((i) => [i.id, i]),
      );
      for (const b of bodiesOf(g)) {
        const what = `${g.record.summary.name} ${b.id}`;
        expect(new Set(b.deposits.map((d) => d.material)).size, what).toBeLessThan(15);
        const rich = b.deposits.filter(
          (d) => d.grade === 'rich' && CONCENTRATED.includes(d.material),
        );
        if (new Set(rich.map((d) => d.material)).size < 5) continue;
        jackpots++;
        // As Earth is (S16c-35): the five share their conditions, so they come together.
        const { past } = inputs.get(b.id)!;
        expect(past.everPlates, what).toBe(true);
        expect(past.volcanicYears, what).toBeGreaterThanOrEqual(REE_VOLCANIC_YEARS);
        expect(past.oxidisingYears, what).toBeGreaterThanOrEqual(URANIUM_WATER_YEARS);
      }
    }
    // 104, 2% of planets with a surface: 183 before seas ended at the outer edge (step 15), 277 before
    // an ore's concentration decided whether it is rich (step 14c).
    expect(jackpots).toBeGreaterThanOrEqual(70);
    expect(jackpots).toBeLessThanOrEqual(145);
  });

  it('every rule whose conditions hold places its deposit, and no other does (S16c-35)', () => {
    let checked = 0;
    let poor = 0;
    for (const { ws } of runs) {
      for (const input of depositInputs(ws, stageRng(ws.seed, 'evolution'))) {
        const placed = ws.deposits[input.id] ?? [];
        // Its early heat goes by the body as it joined stage 6 (`startOf`), which a body that lost ice
        // can't be made from again here: hot lavas near their limit may differ.
        const lighter = Object.keys(ws.states[input.id]?.lost ?? {}).length > 0;
        for (const rule of DEPOSIT_RULES) {
          if (lighter && rule.id === 'nickel-sulfides') continue;
          const read = placed.filter((d) => rule.reads?.includes(d.rule));
          const holds = rule.applies(input) && rule.when(input, read);
          const want = holds ? (rule.each?.(input).length ?? 1) : 0;
          const found = placed.filter((d) => d.rule === rule.id);
          if (found.length !== want) {
            expect(found.length, `${ws.seed} ${input.id} ${rule.id}`).toBe(want);
          }
          checked += want;
        }
        for (const d of placed) {
          if (!(d.rarity > 0 && d.rarity <= 1)) expect(d.rarity, input.id).toBeLessThanOrEqual(1);
          // A rich rule's ore is lean only where the body's rock is short of the element (step 14c).
          const rule = DEPOSIT_RULES.find((r) => r.id === d.rule)!;
          if (d.grade === rule.grade) continue;
          expect([rule.grade, d.grade], input.id).toEqual(['rich', 'lean']);
          expect(rule.scale!(input, 'rich'), `${ws.seed} ${input.id} ${d.rule}`).toBeLessThan(1);
          poor++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100_000);
    expect(poor).toBeGreaterThan(100);
  });

  it('nothing on a gaseous or Hycean body, something on every small body, as on its Body', () => {
    for (const { g } of runs) {
      for (const b of bodiesOf(g)) {
        const what = `${g.record.summary.name} ${b.id}`;
        if (b.world?.surface === 'gaseous' || b.world?.surface === 'hycean') {
          expect(b.deposits, what).toEqual([]);
        }
        expect(g.system.bodies[b.id]!.deposits, what).toEqual(b.deposits);
      }
      for (const b of g.record.summary.smallBodies)
        expect(b.deposits.length, b.id).toBeGreaterThan(0);
    }
  });

  it('every deposit names its rule, and each fact the rule rests on is in the log (S16-16)', () => {
    /** Facts a body can start with, cited without an entry: its melt at the start, and a magma
     *  ocean from the start, slowly frozen. */
    const STARTING: readonly (keyof PastFacts)[] = ['melt', 'magmaOceanSlow'];
    const holds = (past: PastFacts, fact: keyof PastFacts): boolean => {
      const v = past[fact];
      if (fact === 'melt') return true;
      if (fact === 'dried' || fact === 'life') return v !== 'no' && v !== 'none';
      if (Array.isArray(v)) return v.length > 0;
      return typeof v === 'number' ? v > 0 : v === true;
    };
    let cited = 0;
    for (const { ws } of runs) {
      const inputs = new Map(
        depositInputs(ws, stageRng(ws.seed, 'evolution')).map((i) => [i.id, i]),
      );
      for (const [id, deposits] of Object.entries(ws.deposits)) {
        const input = inputs.get(id)!;
        const log = new Set((ws.history[id] ?? []).map((e) => `${e.event}@${e.time}`));
        for (const d of deposits) {
          const what = `${ws.seed} ${id} ${d.rule}`;
          const rule = DEPOSIT_RULES.find((r) => r.id === d.rule);
          expect(rule, what).toBeDefined();
          expect(rule!.material, what).toBe(d.material);
          const { rests } = rule!;
          for (const fact of typeof rests === 'function' ? rests(input) : rests) {
            expect(holds(input.past, fact), `${what}: ${fact}`).toBe(true);
            const basis = input.past.basis[fact] ?? [];
            if (basis.length === 0) {
              expect(STARTING, `${what}: ${fact} has no entry`).toContain(fact);
              continue;
            }
            cited++;
            for (const b of basis) expect(log.has(`${b.event}@${b.time}`), what).toBe(true);
          }
        }
      }
    }
    expect(cited).toBeGreaterThan(10_000);
  });
});

describe('wide binaries over a thousand seeds (S16b-2, S16b-6 to S16b-8)', () => {
  const binaries = () => runs.filter(({ ws }) => ws.star!.companion !== undefined);
  const apo = (b: { a: number; e: number }) => b.a * (1 + b.e);

  it('gives about a fifth of systems a companion, more round heavier stars', () => {
    const share = binaries().length / runs.length;
    const byType = (type: string) => {
      const of = runs.filter(({ ws }) => ws.star!.type === type);
      return of.filter(({ ws }) => ws.star!.companion).length / of.length;
    };
    expect(share).toBeGreaterThanOrEqual(0.17);
    expect(share).toBeLessThanOrEqual(0.23);
    // A few hundred of each type are too few to order four chances 4 to 10 points apart (G drew
    // 15% here at 24%): `companion.test.ts` orders them over 10⁵ draws. Here, heavier against
    // lighter.
    const share2 = (types: string[]) => {
      const of = runs.filter(({ ws }) => types.includes(ws.star!.type));
      return of.filter(({ ws }) => ws.star!.companion).length / of.length;
    };
    expect(share2(['F', 'G'])).toBeGreaterThan(share2(['K', 'M']));
    expect(byType('F')).toBeGreaterThan(byType('M'));
  });

  it('places it at 100 to 1 000 AU, never closer than 60 AU, and logs it and what it cut', () => {
    for (const { ws, g } of binaries()) {
      const c = ws.star!.companion!;
      expect(c.a, ws.seed).toBeGreaterThanOrEqual(COMPANION_A[0]);
      expect(c.a, ws.seed).toBeLessThanOrEqual(COMPANION_A[1]);
      expect(c.a * (1 - c.e), ws.seed).toBeGreaterThanOrEqual(MIN_COMPANION_PERIAPSIS);
      expect(c.mass).toBeLessThanOrEqual(ws.star!.mass);
      expect(c.mass).toBeGreaterThanOrEqual(MIN_COMPANION_MASS);
      expect(events(ws, COMPANION_ID)).toEqual(['formed']);
      expect(g.record.summary.star.companion).toEqual(c);
      const body = g.system.bodies[COMPANION_ID]!;
      expect([body.class, body.parentId, body.name]).toEqual([
        'star',
        g.system.rootId,
        `${g.record.summary.name} B`,
      ]);
      // The disk is cut at 0.9 of the stable limit, and that is logged (S16b-7, S16b-33).
      const cut = (ws.history[STAR_ID] ?? []).some(
        (h) => h.event === 'truncated' && h.data?.['what'] === 'disk',
      );
      // A red giant has widened the companion's orbit since (S16b-13).
      const formed = c.stableLimit / lateOrbitScale(ws.star!);
      expect(cut, ws.seed).toBe(ws.disk!.outerEdge === STABLE_SHARE * formed);
      expect(ws.disk!.outerEdge).toBeLessThanOrEqual(STABLE_SHARE * formed * (1 + 1e-12));
    }
    for (const { ws } of runs) {
      if (!ws.star!.companion) expect(ws.history[COMPANION_ID]).toBeUndefined();
    }
  });

  it('keeps every planet, belt and small body within 0.9 of the stable limit', () => {
    let cut = 0;
    for (const { ws } of binaries()) {
      const reach = STABLE_SHARE * ws.star!.companion!.stableLimit;
      const over = (what: string, r: number) => {
        if (!(r <= reach * (1 + 1e-12))) expect.fail(`${ws.seed} ${what}: ${r} > ${reach}`);
      };
      for (const b of ws.bodies) over(b.id, apo(b));
      for (const b of ws.belts) over(b.group, b.outer);
      for (const b of ws.smallBodies) over(b.id, apo(b));
      if ((ws.history[STAR_ID] ?? []).some((h) => h.event === 'truncated')) cut++;
    }
    expect(cut).toBeGreaterThan(0);
  });

  it('never puts the companion inside a planet’s sphere of influence, nor a planet inside its', () => {
    for (const { ws, g } of binaries()) {
      const c = g.system.bodies[COMPANION_ID]!;
      const closest = c.orbit!.a * (1 - c.orbit!.e);
      for (const p of Object.values(g.system.bodies)) {
        if (p.class !== 'planet') continue;
        const far = p.orbit!.a * (1 + p.orbit!.e);
        const gap = closest - far;
        expect(gap, `${ws.seed} ${p.id}`).toBeGreaterThan(c.soiRadius!);
        expect(gap, `${ws.seed} ${p.id}`).toBeGreaterThan(p.soiRadius!);
      }
    }
  });

  it('stretches the outermost planet’s orbit in a few percent of binaries, each logged (S16b-8)', () => {
    let stretched = 0;
    let ejected = 0;
    for (const { ws, g } of binaries()) {
      const logged = Object.entries(ws.history).filter(([, h]) =>
        h.some((e) => e.event === 'kozai'),
      );
      const thrown = ws.removed.filter((b) => events(ws, b.id).at(-1) === 'kozai-ejected');
      expect(logged.length + thrown.length, ws.seed).toBeLessThanOrEqual(1);
      if (logged.length === 1) {
        stretched++;
        const [id, h] = logged[0]!;
        expect(g.record.summary.kozai, ws.seed).toBe(id);
        const k = h.find((e) => e.event === 'kozai')!.data!;
        const planet = ws.bodies.find((b) => b.id === id)!;
        expect(Number(k['eTo'])).toBeGreaterThan(Number(k['eFrom']));
        expect(Number(k['eTo'])).toBeLessThanOrEqual(MAX_E_KOZAI);
        // The tides may round it afterwards, never raise it.
        expect(planet.e).toBeLessThanOrEqual(Number(k['eTo']));
        expect(planet.i).toBe(Number(k['iTo']));
        expect(g.system.bodies[id]!.orbit!.i).toBe(planet.i);
      } else expect(g.record.summary.kozai, ws.seed).toBeUndefined();
      if (thrown.length === 1) ejected++;
    }
    for (const { ws, g } of runs) {
      if (!ws.star!.companion) expect(g.record.summary.kozai).toBeUndefined();
    }
    const share = (stretched + ejected) / binaries().length;
    expect(share).toBeGreaterThanOrEqual(0.01);
    expect(share).toBeLessThanOrEqual(0.1);
  });
});

describe('red giants over a thousand seeds (S16b-10 to S16b-15)', () => {
  const evolved = () => runs.filter(({ ws }) => ws.star!.late !== undefined);

  it('evolves 4 to 10% of G and F stars, never a K or M star; subgiants at least as many', () => {
    // From the age since step 9 of sprint 16c (S16c-33): about 11% of F stars and 5% of G stars
    // (only the heavier ones can be), 7.5% of G and F over seed-0 to seed-999.
    const gf = runs.filter(({ ws }) => ws.star!.type === 'G' || ws.star!.type === 'F');
    const share = evolved().length / gf.length;
    expect(share).toBeGreaterThanOrEqual(0.04);
    expect(share).toBeLessThanOrEqual(0.1);
    for (const { ws } of evolved()) expect(['G', 'F']).toContain(ws.star!.type);
    // Subgiants outnumber red giants about 7 to 5 over 10⁵ draws (lateStar.test.ts); a thousand
    // seeds hold only a couple of dozen evolved stars, so only "not fewer" is checked here.
    const phases = evolved().map(({ ws }) => ws.star!.late!.phase);
    const subgiants = phases.filter((p) => p === 'subgiant').length;
    expect(subgiants).toBeGreaterThanOrEqual(phases.length - subgiants);
    for (const { ws, g } of evolved()) {
      const star = g.system.bodies[g.system.rootId]!;
      expect(star.star!.phase).toBe(ws.star!.late!.phase);
      expect(star.radius).toBeCloseTo(ws.star!.late!.radius * SUN_RADIUS_KM, 3);
      expect(star.star!.luminosity).toBe(ws.star!.late!.luminosity);
    }
    for (const { ws, g } of runs) {
      if (!ws.star!.late) expect(g.system.bodies[g.system.rootId]!.star!.phase).toBeUndefined();
    }
  });

  it('keeps every survivor outside 2 of today’s radii, and logs and lists every swallowed body', () => {
    let swallowing = 0;
    let thawing = 0;
    let boiled = 0;
    for (const { ws, g } of runs) {
      const radiusKm = g.system.bodies[g.system.rootId]!.radius;
      for (const b of Object.values(g.system.bodies)) {
        if (b.parentId !== g.system.rootId || b.class === 'star') continue;
        const near = b.orbit!.a * (1 - b.orbit!.e);
        if (!(near >= MIN_STAR_RADII * radiusKm)) expect.fail(`${ws.seed} ${b.id}`);
      }
      const listed = g.record.summary.swallowed.map((b) => b.id);
      expect(listed, ws.seed).toEqual((ws.swallowed ?? []).map((b) => b.id));
      expect(new Set(g.record.summary.swallowed.map((b) => b.name)).size).toBe(listed.length);
      for (const { id, time } of g.record.summary.swallowed) {
        const last = ws.history[id]!.at(-1)!;
        expect(['swallowed', 'swallowed-with-planet'], `${ws.seed} ${id}`).toContain(last.event);
        expect(last.time).toBe(time);
        expect(time).toBeGreaterThan(ws.star!.late!.turnoff);
        expect(g.system.bodies[id]).toBeUndefined();
      }
      if (listed.length > 0) swallowing++;
      // A thaw: frozen at turnoff, liquid since, and the log says when it melted; it may have
      // boiled again (S16c-47).
      for (const id of g.record.summary.thawed) {
        expect(ws.star!.late, ws.seed).toBeDefined();
        const melted = ws.history[id]!.filter(
          (h) =>
            h.stage === 'evolution' && h.time > ws.star!.late!.turnoff && h.changes?.waterState,
        );
        const states = melted.map((h) => h.changes!.waterState);
        expect(states[0], `${ws.seed} ${id}`).toBe('liquid');
        if (states.at(-1) !== 'liquid') boiled++;
      }
      if (g.record.summary.thawed.length > 0) thawing++;
    }
    expect(swallowing).toBeGreaterThan(0);
    expect(thawing).toBeGreaterThan(0);
    // One body in the thousand seeds thawed and then boiled.
    expect(boiled).toBeGreaterThan(0);
  });

  it('logs the star’s late track, and what its swelling did to each survivor (S16b-62)', () => {
    const LATE = ['left-main-sequence', 'giant-branch', 'star-swollen', 'star-swelling'];
    let told = 0;
    for (const { ws } of runs) {
      const star = ws.star!;
      const { late } = star;
      if (!late) {
        for (const log of Object.values(ws.history)) {
          if (log.some((e) => LATE.includes(e.event))) expect.fail(ws.seed);
        }
        continue;
      }
      const own = events(ws, STAR_ID).filter((e) => LATE.includes(e));
      const swollen = late.luminosity >= SWELLING_GAIN * star.luminosity;
      expect(own, ws.seed).toEqual([
        'left-main-sequence',
        ...(late.phase === 'red-giant' ? ['giant-branch'] : []),
        ...(swollen ? ['star-swollen'] : []),
      ]);
      // Every planet and large moon still there, or none: the light grew alike on all.
      const with_ = Object.keys(ws.states).filter((id) => events(ws, id).includes('star-swelling'));
      if (with_.length === 0) continue;
      told++;
      expect(with_, ws.seed).toEqual(Object.keys(ws.states));
      for (const b of ws.bodies) {
        const log = ws.history[b.id]!;
        const k = log.findIndex((e) => e.event === 'star-swelling');
        const { data, time } = log[k]!;
        // Before what it caused at the same date (S16c-47).
        expect(log.slice(0, k).every((e) => e.stage !== 'evolution' || e.time < time)).toBe(true);
        expect(data!['temperatureTo']).toBe(ws.states[b.id]!.surfaceTemperature);
        if (data!['aTo'] !== undefined) expect(data!['aTo']).toBe(b.a);
      }
    }
    expect(told).toBeGreaterThan(0);
  });

  it('widens every orbit round the star by the mass it lost, and only dries or breaks small bodies', () => {
    for (const { evolving, ws } of evolved()) {
      const star = ws.star!;
      const scale = lateOrbitScale(star);
      expect(scale).toBeGreaterThanOrEqual(1);
      const gone = new Set((ws.swallowed ?? []).map((b) => b.id));
      for (const was of evolving.bodies) {
        const b = ws.bodies.find((x) => x.id === was.id);
        if (!b) {
          expect(gone.has(was.id), `${ws.seed} ${was.id}`).toBe(true);
          continue;
        }
        // a × M is kept (adiabatic mass loss); nothing else of the orbit moves.
        expect(b.a * star.late!.mass).toBeCloseTo(was.a * star.mass, 9);
        expect([b.e, b.i]).toEqual([was.e, was.i]);
      }
      for (const m of ws.moons) {
        // Moons keep their orbits; their mass loses only what went to space (S16c-5).
        const was = evolving.moons.find((x) => x.id === m.id)!;
        expect(m).toEqual({ ...was, mass: minusLost(was.mass, ws.states[m.id]) });
      }
      for (const b of ws.smallBodies) {
        const was = evolving.smallBodies.find((x) => x.id === b.id)!;
        expect(b.a).toBeCloseTo(was.a * scale, 9);
        if (b.dried) {
          expect(b.mass.water).toBeLessThan(was.mass.water + 1e-30);
          expect(events(ws, b.id)).toContain('dried-out');
        } else if (!b.brokenCore) expect(b.mass).toEqual(was.mass);
      }
      // Every small body is still there, or was swallowed.
      const kept = new Set(ws.smallBodies.map((b) => b.id));
      for (const b of evolving.smallBodies) {
        expect(kept.has(b.id) !== gone.has(b.id), `${ws.seed} ${b.id}`).toBe(true);
      }
    }
  });
});

describe('belts over a thousand seeds (S16b-16 to S16b-19)', () => {
  const EARTH_MASS_KG = 5.9722e24;
  const all = (kind: BeltKind) =>
    runs.flatMap(({ g }) => (g.system.belts ?? []).filter((b) => b.kind === kind));
  const median = (values: number[]) =>
    [...values].sort((p, q) => p - q)[Math.floor(values.length / 2)]!;

  it('gives every belt a population, and a Belt on the system', () => {
    for (const { ws, g } of runs) {
      const belts = g.system.belts ?? [];
      expect(belts.length, ws.seed).toBe(ws.belts.length);
      for (const [k, belt] of belts.entries()) {
        const facts = ws.belts.find((b) => beltId(b.group) === belt.id)!;
        const own = g.record.summary.smallBodies.filter((b) => b.group === facts.group);
        const at = `${ws.seed} ${belt.id}`;
        expect(belt, at).toMatchObject(facts.population!);
        expect(belt.inner).toBeCloseTo(facts.inner * AU_KM, 0);
        expect(belt.outer).toBeCloseTo(facts.outer * AU_KM, 0);
        if (k > 0) expect(belt.inner, at).toBeGreaterThan(belts[k - 1]!.outer);
        // Far enough out to have lasted, and "outer" only beyond the water line or another belt.
        expect(facts.inner, at).toBeGreaterThanOrEqual(beltInnerLimit(ws.star!) * 0.999999);
        const outer = belt.kind === 'kuiper' || k > 0;
        expect(belt.name.endsWith(' Outer Belt'), at).toBe(outer);
        // The named bodies are among the belt's: its largest, its counts and its mass.
        expect(belt.largestRadius, at).toBe(Math.max(...own.map((b) => b.radius)));
        const over = (r: number) => own.filter((b) => b.radius > r).length;
        expect(belt.counts.over1km, at).toBeGreaterThanOrEqual(over(1));
        expect(belt.counts.over10km, at).toBeGreaterThanOrEqual(over(10));
        expect(belt.counts.over100km, at).toBeGreaterThanOrEqual(over(100));
        const named = own.reduce((sum, b) => sum + g.system.bodies[b.id]!.mu / G, 0);
        expect(belt.mass, at).toBeGreaterThan(named);
      }
    }
  });

  it('asteroid belts like the main belt: a median of 10⁻⁵ to 10⁻² M⊕, 10³ to 10⁸ over 1 km', () => {
    const belts = all('asteroid');
    const mass = median(belts.map((b) => b.mass / EARTH_MASS_KG));
    expect(mass).toBeGreaterThan(1e-5);
    expect(mass).toBeLessThan(1e-2);
    // A few remnants whose largest body is a couple of dozen km across hold fewer than 10³.
    const few = belts.filter((b) => b.counts.over1km < 1e3);
    expect(few.length / belts.length).toBeLessThan(0.02);
    for (const b of few) expect(b.largestRadius).toBeLessThan(1e3 ** (1 / 2));
    for (const b of belts) expect(b.counts.over1km).toBeLessThan(1e8);
  });

  it('Kuiper belts like the Sun’s: a median of 10⁻³ to 1 M⊕, and within 10 times its 4 × 10⁸ over 1 km', () => {
    const belts = all('kuiper');
    const mass = median(belts.map((b) => b.mass / EARTH_MASS_KG));
    expect(mass).toBeGreaterThan(1e-3);
    expect(mass).toBeLessThan(1);
    const over1km = median(belts.map((b) => b.counts.over1km));
    expect(over1km).toBeGreaterThan(3.7e7);
    expect(over1km).toBeLessThan(3.7e9);
    // The most the draws allow: 10⁶ over 50 km, and a slope of 2.2 below that.
    for (const b of belts) expect(b.counts.over1km).toBeLessThan(1e6 * 50 ** 2.2);
  });
});

describe('the asteroids outside the belts over a thousand seeds (step 16e of sprint 16c)', () => {
  it('each group is on the system as in the summary, with its named bodies, from a planet that is there', () => {
    for (const { ws, g } of runs) {
      const groups = g.system.background ?? [];
      expect(g.record.summary.background, ws.seed).toEqual(ws.background);
      expect(groups.map((b) => b.id)).toEqual(ws.background.map(backgroundId));
      const { smallBodies, planets } = g.record.summary;
      for (const [k, b] of groups.entries()) {
        const at = `${ws.seed} ${b.id}`;
        const facts = ws.background[k]!;
        expect(b.inner / AU_KM / facts.inner, at).toBeCloseTo(1, 9);
        expect(b.counts.over1km + smallBodies.length, at).toBeGreaterThan(0);
        const own = smallBodies.filter(
          (x) => x.group === { drifters: 'stray', trojans: '', scattered: 'comet' }[b.kind],
        );
        const over = (r: number) => own.filter((x) => x.radius > r).length;
        expect(b.counts.over1km, at).toBeGreaterThanOrEqual(over(1));
        expect(b.counts.over100km, at).toBeGreaterThanOrEqual(over(100));
        const named = own.reduce((sum, x) => sum + g.system.bodies[x.id]!.mu / G, 0);
        expect(b.mass, at).toBeGreaterThanOrEqual(named * 0.999999);
        if (b.kind !== 'trojans') continue;
        const planet = planets.find((p) => p.id === b.planetId)!;
        expect(['gas-giant', 'ice-giant'], at).toContain(planet.kind);
        expect(Math.abs((facts.inner + facts.outer) / 2 / planet.a - 1), at).toBeLessThan(1e-9);
      }
      // Every stray and every system without a belt has drifters.
      if (smallBodies.some((x) => x.group === 'stray')) expect(groups[0]!.kind).toBe('drifters');
    }
  });

  it('named strays never outnumber the drifters of their size (step 16f)', () => {
    let named = 0;
    for (const { ws } of runs) {
      const star = ws.star!;
      const belt = ws.belts.find((b) => b.group === 'inner-belt');
      const edge = belt?.outer ?? ws.disk!.iceLines.water * lateOrbitScale(star);
      const rain = rainToday(ws.impactRate!, star.age);
      const all = rain.leftovers + rain.asteroids + rain.comets;
      const over1km = drifterCount(all, edge, todayStar(star).mass);
      const radii = ws.smallBodies
        .filter((b) => b.group === 'stray')
        .map((b) => smallRadiusKm(b.mass))
        .sort((p, q) => q - p);
      named += radii.length;
      radii.forEach((radius, k) => {
        const asLarge = over1km / radius ** DRIFTER_SLOPE;
        expect(asLarge * (1 + 1e-9), `${ws.seed}: ${radius} km`).toBeGreaterThanOrEqual(k + 1);
      });
    }
    expect(named).toBeGreaterThan(N / 2);
  });

  it('nearly every system has metal somewhere, if rarely', () => {
    expect(stats.details.noMetal).toBeLessThan(0.1);
  });
});

describe('rings over a thousand seeds (S16b-20, S16b-21)', () => {
  const planets = () =>
    runs.flatMap(({ ws, g }) =>
      g.record.summary.planets.map((facts) => ({ ws, g, facts, body: g.system.bodies[facts.id]! })),
    );
  const giant = (kind: string) => kind === 'gas-giant' || kind === 'ice-giant';

  it('bright on 8 to 25% of giants, faint on 70 to 90%; under 5% of solid planets', () => {
    const share = (of: (kind: string) => boolean, kind: string) => {
      const all = planets().filter(({ facts }) => of(facts.kind));
      return all.filter(({ body }) => body.rings?.kind === kind).length / all.length;
    };
    expect(share(giant, 'bright')).toBeGreaterThan(0.08);
    expect(share(giant, 'bright')).toBeLessThan(0.25);
    expect(share(giant, 'faint')).toBeGreaterThan(0.7);
    expect(share(giant, 'faint')).toBeLessThan(0.9);
    const solid = (kind: string) => kind === 'rocky' || kind === 'icy';
    expect(share(solid, 'faint')).toBeGreaterThan(0);
    expect(share(solid, 'faint')).toBeLessThan(0.05);
    expect(share(solid, 'bright')).toBe(0);
  });

  it('every ring fits its planet: above its air, inside the Roche limit, clear of moons', () => {
    for (const { ws, g, facts, body } of planets()) {
      const made = g.record.summary.rings.find((r) => r.planetId === facts.id);
      const at = `${ws.seed} ${facts.id}`;
      expect(made !== undefined, at).toBe(body.rings !== undefined);
      if (!made || !body.rings) continue;
      expect(made, at).toMatchObject(body.rings);
      const { inner, outer, kind, composition, mass } = body.rings;
      expect(inner, at).toBeGreaterThanOrEqual(body.radius + body.atmosphereHeight);
      expect(inner / outer, at).toBeLessThanOrEqual(1 - RING_MIN_WIDTH + 1e-9);
      if (made.origin !== 'dust') {
        const density = body.mu / G / ((4 / 3) * Math.PI * body.radius ** 3 * 1e9);
        const roche = rocheLimit(body.radius, density, RING_DENSITY[composition]);
        expect(outer, at).toBeLessThanOrEqual(roche * (1 + 1e-9));
      }
      for (const id of body.childIds) {
        const { orbit, major } = g.system.bodies[id]!;
        if (major) expect(outer, at).toBeLessThan(0.91 * orbit!.a * (1 - orbit!.e));
      }
      // Far lighter than its planet, and a bright one within ten times Saturn's or so.
      if (kind === 'bright') expect(mass, at).toBeLessThan(1e21);
      expect(mass / (body.mu / G), at).toBeLessThan(1e-5);
      expect(facts.locked, at).toBe(false);
      if (composition === 'ice') {
        expect(facts.temperature, at).toBeLessThan(ICE_RING_TEMPERATURE);
      }
    }
  });

  it('logs torn moons and debris, and the ice lost', () => {
    let lost = 0;
    for (const { ws } of runs) {
      for (const r of ws.rings) {
        const log = events(ws, r.planetId);
        expect(log.includes('rings-formed'), `${ws.seed} ${r.planetId}`).toBe(r.origin !== 'dust');
        if (!log.includes('ring-ice-lost')) continue;
        lost++;
        expect(r).toMatchObject({ kind: 'faint', composition: 'rock' });
      }
    }
    expect(lost).toBeGreaterThan(0);
  });
});

describe('rare seeds, found by a scan of 80 000', () => {
  const planetsOf = (seed: string) =>
    generateSystem({ seed, epochJd: J2000_JD }).record.summary.planets.length;

  it('keeps a chain round a light red dwarf out where its planets have a sphere of influence', () => {
    for (const seed of ['perf-113', 'perf-16219', 'seed-17612', 'Tavira10334', 'x4740']) {
      expect(planetsOf(seed), seed).toBeGreaterThanOrEqual(MIN_PLANETS);
    }
  });

  it('makes at least two planets where nearly every core would stay debris', () => {
    for (const seed of ['seed-5981', 'seed-13780', 'perf-2298', 'Tavira7537', 'x1945']) {
      expect(planetsOf(seed), seed).toBeGreaterThanOrEqual(MIN_PLANETS);
    }
  });
});
