/**
 * The deposit engine (S16-7, S16-14, S16-17 in planning/sprint-16.md): each rule of a table tried
 * on one body (`placeDeposits`), and the last step of stage 6, which does so for every body that
 * may hold deposits (`depositStep`). It reads the working system, draws only from its own streams,
 * and changes nothing but `ws.deposits`.
 *
 * Streams (S16-17): a rule draws from `<stage>/<body>/deposit/<rule.id>`, made the first time its
 * `when` holds: one number for the rarity (none for a rule without one), then the hidden number and
 * the size, in that order. No draw decides whether there is a deposit (S16c-35); a rich rule's ore is
 * lean where its body has too little of the element for the number drawn (`concentratedOre`). A
 * rule that places several deposits (`each`) forks that stream once per instance, by its key. So
 * adding a rule moves no other's draws, and a body's deposits don't depend on any other body's.
 */

import { todayStar } from '../../lateStar';
import {
  DEPOSIT_BANDS,
  RAW_MATERIAL_IDS,
  type RawMaterialId,
} from '../../../../foundation/content/materials';
import { fork, forkThrice, type Rng } from '../../../../foundation/math/rng';
import { G } from '../../../../foundation/math/units';
import type { BodyId, Deposit, DepositGrade, WorldFacts } from '../../../../model/system/body';
import {
  EARTH_RADIUS_KM,
  equilibriumTemperatureAt,
  fluxFactor,
  GM_EARTH,
  smallRadiusKm,
  totalMass,
} from '../../physical';
import { STEADY_RATE } from '../../impactRate';
import { purposeRng } from '../../seed';
import type {
  HistoryEntry,
  IceLines,
  Ingredient,
  StarFacts,
  BodyStateValues,
} from '../../../../model/system/record';
import type { WorkingSmallBody, WorkingSystem } from '../../types';
import { isIcy } from '../smallBodies';
import { isSteppedMoon, stateBodies, type BodyFixed } from '../state';
import { chemistryOf, drawScatter, rockMix } from './chemistry';
import { pastOf, smallPastOf, type PastFacts } from './past';
import type { DepositFixed, DepositInput, DepositRole, DepositRule } from './rule';
import { DEPOSIT_RULES } from './rules';
import { concentratedOre, drawRarity, hiddenNumber } from './size';

/** Earth's surface gravity, m/s² (`BodyFixed.gravity` is relative to it). */
const EARTH_G = 9.80665;

/** Rich first, then lean, then bulk (S16-9's order within a material). */
const GRADE_ORDER: Readonly<Record<DepositGrade, number>> = { rich: 0, lean: 1, bulk: 2 };
const MATERIAL_ORDER = new Map<RawMaterialId, number>(RAW_MATERIAL_IDS.map((id, k) => [id, k]));

/** A body's deposits in S16-9's order: by `RAW_MATERIAL_IDS`, then rich first, then largest first. */
export function orderDeposits(deposits: readonly Deposit[]): Deposit[] {
  if (deposits.length < 2) return [...deposits];
  return [...deposits].sort(
    (p, q) =>
      MATERIAL_ORDER.get(p.material)! - MATERIAL_ORDER.get(q.material)! ||
      GRADE_ORDER[p.grade] - GRADE_ORDER[q.grade] ||
      q.tonnes - p.tonnes,
  );
}

/** What a rule that reads no other sees. */
const NONE: readonly Deposit[] = [];

/** Rule ids by place in each table, for checking `reads` (built once per table). */
const TABLE_INDEX = new WeakMap<readonly DepositRule[], ReadonlyMap<string, number>>();

/** Throws unless every rule a rule `reads` comes before it in `rules` (or isn't in it). */
function checkReads(rules: readonly DepositRule[]): void {
  if (TABLE_INDEX.has(rules)) return;
  const index = new Map(rules.map((r, k) => [r.id, k]));
  rules.forEach((r, k) => {
    for (const id of r.reads ?? []) {
      if ((index.get(id) ?? -1) >= k) {
        throw new Error(`deposit rule ${r.id} reads ${id}, which does not come before it`);
      }
    }
  });
  TABLE_INDEX.set(rules, index);
}

/**
 * Every deposit `rules` place on one body (S16-17), ordered (`orderDeposits`). `stage` is stage
 * 6's stream; each rule forks its own from it. A rule with `reads` sees the deposits the rules it
 * names placed on this body before it.
 */
export function placeDeposits(
  input: DepositInput,
  rules: readonly DepositRule[],
  stage: Rng,
): Deposit[] {
  checkReads(rules);
  const out: Deposit[] = [];
  for (const rule of rules) {
    if (!rule.applies(input)) continue;
    const reads = rule.reads;
    const placed = reads ? out.filter((d) => reads.includes(d.rule)) : NONE;
    if (!rule.when(input, placed)) continue;
    const stream = forkThrice(stage, input.id, 'deposit', rule.id);
    const instances = rule.each ? rule.each(input) : [undefined];
    for (const instance of instances) {
      const rng = instance ? fork(stream, instance.key) : stream;
      const median = typeof rule.rarity === 'function' ? rule.rarity(input) : rule.rarity;
      const rarity = median === undefined ? 1 : drawRarity(median, rng);
      const band =
        (typeof rule.band === 'function' ? rule.band(input) : rule.band) ??
        DEPOSIT_BANDS[rule.material][rule.grade];
      if (!band) {
        throw new Error(`deposit rule ${rule.id}: ${rule.material} has no ${rule.grade} grade`);
      }
      const scale = rule.scale ? rule.scale(input, rule.grade) : 1;
      const { lean } = DEPOSIT_BANDS[rule.material];
      const { grade, concentration } =
        rule.grade === 'rich' && lean
          ? concentratedOre(band, lean, scale, rng)
          : { grade: rule.grade, concentration: hiddenNumber(band, scale, rng) };
      const tonnes = rule.tonnes(input, rng, instance) * rarity;
      out.push({
        material: rule.material,
        grade,
        concentration,
        tonnes,
        rarity,
        setting: typeof rule.setting === 'function' ? rule.setting(input) : rule.setting,
        rule: rule.id,
      });
    }
  }
  return orderDeposits(out);
}

/**
 * The facts not every body has, unset, before its own: so that all inputs' facts are objects of one
 * shape, which the rules read faster (as `NO_FACTS` in `state.ts`).
 */
const NO_FACTS = {
  kind: undefined,
  origin: undefined,
  group: undefined,
  iceFrom: undefined,
  tilt: undefined,
  rain: undefined,
  impactSpeed: undefined,
};

/** The radius and gravity, m/s², of a small body or small moon (no `BodyFixed`). */
function smallFixed(
  mass: Readonly<Record<Ingredient, number>>,
  formedAt: number,
  formedTime: number,
  a: number,
  e: number,
  luminosity: number,
  age: number,
  iceLines: Readonly<IceLines>,
): DepositFixed {
  const m = totalMass(mass);
  const radiusKm = smallRadiusKm(mass);
  const gm = m * GM_EARTH;
  return {
    ...NO_FACTS,
    mass: m,
    ingredients: { ...mass },
    massKg: gm / G,
    radiusKm,
    areaKm2: 4 * Math.PI * radiusKm ** 2,
    gravity: radiusKm > 0 ? (gm / radiusKm ** 2) * 1000 : 0,
    icy: isIcy(mass),
    formedAt,
    formedTime,
    iceLines,
    // Averaged over its orbit round the star (S16c-9; a small moon's is its planet's).
    temperature: equilibriumTemperatureAt((luminosity / a ** 2) * fluxFactor(e)),
    age,
  };
}

/** A stepped body's fixed facts, as the deposit rules read them. */
function steppedFixed(
  f: BodyFixed,
  temperature: number,
  age: number,
  iceLines: Readonly<IceLines>,
): DepositFixed {
  const radiusKm = f.radius * EARTH_RADIUS_KM;
  return {
    ...NO_FACTS,
    mass: f.mass,
    ingredients: { ...f.ingredients },
    massKg: (f.mass * GM_EARTH) / G,
    radiusKm,
    areaKm2: 4 * Math.PI * radiusKm ** 2,
    gravity: f.gravity * EARTH_G,
    icy: f.icy,
    kind: f.kind,
    origin: f.origin,
    formedAt: f.formedAt,
    iceFrom: f.iceFrom,
    formedTime: f.formedTime,
    iceLines,
    temperature,
    tilt: f.tilt,
    age,
    rain: f.bombarded && f.bombarded.rate.steady / STEADY_RATE,
    impactSpeed: f.bombarded?.speed,
  };
}

/**
 * A stepped body's facts with a planet's mass and kind as stage 6 left them (S15-16: a lost
 * envelope is gone; S16c-5: lost ice, already off `f`, which is `bulkOf`'s), as `stateBodies` would
 * make them from the evolved system.
 */
function withPlanetToday(ws: WorkingSystem, id: BodyId, f: BodyFixed): BodyFixed {
  const b = f.role === 'planet' ? ws.bodies.find((p) => p.id === id) : undefined;
  if (!b || b.kind === f.kind) return f;
  return { ...f, kind: b.kind, ingredients: { ...b.mass }, mass: totalMass(b.mass) };
}

/**
 * A small moon's past (S16-14): it has no stage 6 state, so it reads as a small body: a giant
 * impact's debris melted (and dry), an icy one separated into rock and ice, the rest primitive.
 */
function smallMoonPast(origin: string, icy: boolean): PastFacts {
  return smallPastOf(origin === 'impact' ? 'full' : icy ? 'partial' : 'none', false, []);
}

/** A body's chemistry (S16-4): the system's mix against rock, its scatter from `<stage>/<body>/chemistry`. */
function chemistryFor(
  id: BodyId,
  formedAt: number,
  star: Pick<StarFacts, 'elements' | 'metallicity'>,
  iceLines: Readonly<IceLines>,
  stage: Rng,
) {
  return chemistryOf(
    rockMix(star),
    iceLines,
    formedAt,
    drawScatter(purposeRng(stage, id, 'chemistry')),
  );
}

/**
 * A stepped body's deposit input (S16-14): a planet or moon above the major-body mass, from the
 * body as stage 6 left it (`f`, `bulkOf`'s, S16c-5), its last values, its present day and its log.
 * `stage` is stage 6's stream. Exported for the solar system test, which builds inputs for
 * hand-made bodies.
 */
export function steppedInput(
  id: BodyId,
  f: BodyFixed,
  values: Readonly<BodyStateValues>,
  world: WorldFacts,
  entries: readonly HistoryEntry[],
  star: Pick<StarFacts, 'elements' | 'metallicity' | 'age'>,
  iceLines: Readonly<IceLines>,
  stage: Rng,
): DepositInput {
  return {
    id,
    role: f.role,
    fixed: steppedFixed(f, world.temperature, star.age, iceLines),
    world,
    values,
    chemistry: chemistryFor(id, f.iceFrom ?? f.formedAt, star, iceLines, stage),
    past: pastOf(values, entries, f, star.age),
  };
}

/**
 * A small body's deposit input (S16-14), after stage 6's small-body pass (its melt and broken
 * core, and the entries that say so). Exported for the solar system test.
 */
export function smallBodyInput(
  b: WorkingSmallBody,
  entries: readonly HistoryEntry[],
  star: Pick<StarFacts, 'elements' | 'metallicity' | 'age' | 'luminosity'>,
  iceLines: Readonly<IceLines>,
  stage: Rng,
): DepositInput {
  return {
    id: b.id,
    role: 'small-body',
    fixed: {
      ...smallFixed(
        b.mass,
        b.formedAt,
        b.formedTime,
        b.a,
        b.e,
        star.luminosity,
        star.age,
        iceLines,
      ),
      group: b.group,
    },
    chemistry: chemistryFor(b.id, b.formedAt, star, iceLines, stage),
    past: smallPastOf(b.melt ?? 'none', b.brokenCore ?? false, entries),
  };
}

/**
 * The deposit inputs of every body that may hold deposits (S16-14), in the working system's order:
 * planets and stepped moons with a surface (not gaseous or Hycean: nothing is in reach under the
 * hydrogen), small moons as small bodies, and every small body. `stage` is stage 6's stream, from
 * which each body's chemistry scatter is drawn (`<body>/chemistry`).
 */
export function depositInputs(
  ws: WorkingSystem,
  stage: Rng,
  fixedById?: ReadonlyMap<BodyId, BodyFixed>,
): DepositInput[] {
  const { disk } = ws;
  if (!ws.star || !disk) throw new Error('depositInputs: the star and disk are not made yet');
  // Today's star (S16b-11): small bodies' temperatures are a red giant's, at their widened orbits.
  const star = todayStar(ws.star);
  const entriesOf = (id: BodyId): readonly HistoryEntry[] => ws.history[id] ?? [];
  const out: DepositInput[] = [];

  // `fixedById` holds the bodies as stage 6 left them (`bulkOf`); `stateBodies` makes them from the
  // evolved system, whose masses already have their losses off (S16c-5).
  const stepped = fixedById
    ? [...fixedById].map(([id, f]) => ({ id, f: withPlanetToday(ws, id, f) }))
    : stateBodies(ws).map(({ id, fixed: f }) => ({ id, f }));
  for (const { id, f } of stepped) {
    const world = ws.worlds[id];
    const values = ws.states[id];
    if (!world || !values || world.surface === 'gaseous' || world.surface === 'hycean') continue;
    out.push(steppedInput(id, f, values, world, entriesOf(id), star, disk.iceLines, stage));
  }
  for (const m of ws.moons) {
    // A moon stage 6 stepped stays one, even if the ice it lost took it under the major-body mass.
    if (isSteppedMoon(m) || ws.states[m.id] !== undefined) continue;
    const planet = ws.bodies.find((b) => b.id === m.planetId);
    if (!planet) continue;
    const small = {
      ...smallFixed(
        m.mass,
        m.formedAt,
        m.formedTime,
        planet.a,
        planet.e,
        star.luminosity,
        star.age,
        disk.iceLines,
      ),
      origin: m.origin,
      iceFrom: m.iceFrom,
    };
    out.push({
      id: m.id,
      role: 'small-moon' satisfies DepositRole,
      fixed: small,
      chemistry: chemistryFor(m.id, m.iceFrom ?? m.formedAt, star, disk.iceLines, stage),
      past: smallMoonPast(m.origin, small.icy),
    });
  }
  for (const b of ws.smallBodies) {
    out.push(smallBodyInput(b, entriesOf(b.id), star, disk.iceLines, stage));
  }
  return out;
}

/**
 * The last step of stage 6 (S16-7): every body's deposits by `rules`, in `ws.deposits` (a body
 * with none has no entry). Returns a new working system that differs from `ws` only there.
 * `fixedById` is each body as stage 6 left it (`bulkOf` of what `evolveAll` stepped it with), to save
 * making it again; the same as `stateBodies(ws)` gives but for a sub-Neptune's lost envelope, which
 * is put right, and a body that lost ice (S16c-5), whose rock's heat goes by the body as it joined
 * and whose radius is scaled from its own.
 */
export function depositStep(
  ws: WorkingSystem,
  stage: Rng,
  rules: readonly DepositRule[] = DEPOSIT_RULES,
  fixedById?: ReadonlyMap<BodyId, BodyFixed>,
): WorkingSystem {
  const deposits: WorkingSystem['deposits'] = {};
  for (const input of depositInputs(ws, stage, fixedById)) {
    const placed = placeDeposits(input, rules, stage);
    if (placed.length > 0) deposits[input.id] = placed;
  }
  return { ...ws, deposits };
}
