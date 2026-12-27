import { describe, expect, it } from 'vitest';
import { DEPOSIT_BANDS } from '../../../../foundation/content/materials';
import { createRng, fork, next } from '../../../../foundation/math/rng';
import { SOLAR_ELEMENTS } from '../../cloud';
import { emptyWorkingSystem, STAGES } from '../../generate';
import { purposeRng, stageRng } from '../../seed';
import type { WorkingSystem } from '../../types';
import { evolveAll, evolutionStage } from '../evolve';
import { bulkOf } from '../state';
import { emptyPast } from './past';
import { depositInputs, depositStep, orderDeposits, placeDeposits } from './place';
import type { DepositInput, DepositRule } from './rule';
import { DEPOSIT_RULES } from './rules';
import { bodyTonnes, hiddenNumber } from './size';

const STAGE = createRng('stage');

const inputOf = (id: string, over: Partial<DepositInput> = {}): DepositInput => ({
  id,
  role: 'small-body',
  fixed: {
    mass: 1e-6,
    ingredients: { iron: 3e-7, rock: 7e-7, water: 0, ices: 0, gas: 0 },
    massKg: 6e18,
    radiusKm: 80,
    areaKm2: 4 * Math.PI * 80 ** 2,
    gravity: 0.05,
    icy: false,
    group: 'inner-belt',
    formedAt: 2,
    formedTime: 2e6,
    iceLines: { water: 2.7, ammonia: 5, carbonDioxide: 9, methane: 25 },
    temperature: 170,
    age: 4.6e9,
  },
  chemistry: {
    elements: { ...SOLAR_ELEMENTS },
    ices: { water: 1, carbonDioxide: 0, ammonia: 0, methane: 0, nitrogen: 0 },
  },
  past: emptyPast(),
  ...over,
});

const rule = (over: Partial<DepositRule> & Pick<DepositRule, 'id' | 'material'>): DepositRule => ({
  applies: () => true,
  when: () => true,
  odds: 1,
  grade: 'bulk',
  setting: 'body',
  tonnes: (input) => bodyTonnes(input.fixed, 0.5),
  rests: [],
  ...over,
});

const ROCK = rule({ id: 'test-rock', material: 'silicate-rock' });
const METAL = rule({
  id: 'test-metal',
  material: 'iron-nickel',
  odds: 0.5,
  grade: (_input, rng) => (next(rng) < 0.3 ? 'rich' : 'lean'),
});
const WATER = rule({ id: 'test-water', material: 'water-ice', odds: 0.4 });
const CRATERS = rule({
  id: 'test-craters',
  material: 'sulfide-ore',
  setting: 'crater',
  grade: 'lean',
  odds: 0.5,
  each: (input) => input.past.impacts.map((i, k) => ({ key: `c${k}`, craterKm: i.craterKm })),
  tonnes: (_input, _rng, instance) => instance!.craterKm! * 1e6,
});
const TABLE = [WATER, METAL, ROCK, CRATERS];

const ids = Array.from({ length: 2000 }, (_, k) => `b${k}`);

describe('placeDeposits (S16-17)', () => {
  it('places by the odds, with grades and hidden numbers in their bands', () => {
    let metals = 0;
    let rich = 0;
    for (const id of ids) {
      const placed = placeDeposits(inputOf(id), TABLE, STAGE);
      expect(placed.filter((d) => d.rule === 'test-rock')).toHaveLength(1);
      for (const d of placed) {
        const band = DEPOSIT_BANDS[d.material][d.grade]!;
        expect(d.concentration).toBeGreaterThanOrEqual(band[0]);
        expect(d.concentration).toBeLessThanOrEqual(band[1]);
        expect(d.tonnes).toBeCloseTo(3e15, -3);
      }
      const metal = placed.find((d) => d.material === 'iron-nickel');
      if (metal) {
        metals++;
        if (metal.grade === 'rich') rich++;
      }
    }
    expect(metals / ids.length).toBeGreaterThan(0.45);
    expect(metals / ids.length).toBeLessThan(0.55);
    expect(rich / metals).toBeGreaterThan(0.25);
    expect(rich / metals).toBeLessThan(0.35);
  });

  it('uses the rule’s own band and its chemistry scale', () => {
    const brine = rule({
      id: 'test-brine',
      material: 'phosphate',
      grade: 'lean',
      band: [3e-5, 7e-4],
      scale: (input) => input.chemistry.elements.phosphorus,
    });
    for (const id of ids.slice(0, 200)) {
      const [d] = placeDeposits(inputOf(id), [brine], STAGE);
      expect(d!.concentration).toBeGreaterThanOrEqual(3e-5);
      expect(d!.concentration).toBeLessThanOrEqual(7e-4);
    }
    const rich = inputOf('p', {
      chemistry: { ...inputOf('p').chemistry, elements: { ...SOLAR_ELEMENTS, phosphorus: 100 } },
    });
    expect(placeDeposits(rich, [brine], STAGE)[0]!.concentration).toBe(7e-4);
  });

  it('refuses a grade the material doesn’t have', () => {
    const bad = rule({ id: 'test-bad', material: 'silicate-rock', grade: 'rich' });
    expect(() => placeDeposits(inputOf('x'), [bad], STAGE)).toThrow(/test-bad/);
  });

  it('orders each body’s list by material, rich first, then size', () => {
    const big = rule({ id: 'test-big', material: 'iron-nickel', grade: 'lean' });
    const small = rule({
      ...big,
      id: 'test-small',
      tonnes: () => 1,
    });
    const richer = rule({ ...big, id: 'test-rich', grade: 'rich', tonnes: () => 5 });
    const water = { ...WATER, odds: 1 };
    const placed = placeDeposits(inputOf('o'), [small, ROCK, big, richer, water], STAGE);
    expect(placed.map((d) => d.rule)).toEqual([water, ROCK, richer, big, small].map((r) => r.id));
    expect(orderDeposits([...placed].reverse())).toEqual(placed);
  });

  it('a rule that fires more than once gives one deposit per instance, each from its own stream', () => {
    const impacts = [600, 150, 300].map((craterKm, k) => ({
      craterKm,
      time: 1e8 * (k + 1),
      hotWater: false,
    }));
    let all = 0;
    for (const id of ids.slice(0, 400)) {
      const past = { ...emptyPast(), impacts };
      const placed = placeDeposits(inputOf(id, { past }), [CRATERS], STAGE);
      all += placed.length;
      // Each from its own stream: without the first crater, the others' are as they were.
      const rest = placeDeposits(
        inputOf(id, { past: { ...emptyPast(), impacts: impacts.slice(1) } }),
        [
          {
            ...CRATERS,
            each: (input) =>
              input.past.impacts.map((i, k) => ({ key: `c${k + 1}`, craterKm: i.craterKm })),
          },
        ],
        STAGE,
      );
      expect(rest).toEqual(placed.filter((d) => d.tonnes !== 600e6));
    }
    expect(all / 400 / 3).toBeGreaterThan(0.43);
    expect(all / 400 / 3).toBeLessThan(0.57);
  });

  it('removing one rule leaves another’s deposits unchanged', () => {
    for (const id of ids.slice(0, 300)) {
      const all = placeDeposits(inputOf(id), TABLE, STAGE);
      for (const removed of TABLE) {
        const without = placeDeposits(
          inputOf(id),
          TABLE.filter((r) => r !== removed),
          STAGE,
        );
        expect(without).toEqual(all.filter((d) => d.rule !== removed.id));
      }
    }
  });

  it('a rule with odds of exactly 1 draws nothing for them; a false `when` draws nothing', () => {
    const [d] = placeDeposits(inputOf('one'), [ROCK], STAGE);
    const stream = fork(purposeRng(STAGE, 'one', 'deposit'), ROCK.id);
    expect(d!.concentration).toBe(hiddenNumber(DEPOSIT_BANDS['silicate-rock'].bulk!, 1, stream));
    // The same rule with odds that are a function returning 1 draws one number first.
    const [f] = placeDeposits(inputOf('one'), [{ ...ROCK, odds: () => 1 }], STAGE);
    expect(f!.concentration).not.toBe(d!.concentration);

    let called = 0;
    const never = rule({
      id: 'test-never',
      material: 'iron-nickel',
      when: () => false,
      odds: () => (called++, 1),
      grade: () => (called++, 'lean'),
      tonnes: () => (called++, 1),
    });
    const notApplied = { ...never, id: 'test-not-applied', when: () => true, applies: () => false };
    expect(placeDeposits(inputOf('n'), [never, notApplied], STAGE)).toEqual([]);
    expect(called).toBe(0);
  });

  it('a body’s deposits don’t depend on another body’s', () => {
    const one = placeDeposits(inputOf('b1'), TABLE, STAGE);
    placeDeposits(inputOf('b2'), TABLE, STAGE);
    expect(placeDeposits(inputOf('b1'), TABLE, STAGE)).toEqual(one);
  });
});

/** A system just before stage 6. */
function beforeEvolution(seed: string): WorkingSystem {
  let ws = emptyWorkingSystem(seed);
  for (const [name, stage] of STAGES.slice(0, -1)) ws = stage(ws, stageRng(seed, name));
  return ws;
}

describe('depositStep (S16-7, S16-14)', () => {
  const ROLE_RULES = [ROCK, { ...ROCK, id: 'test-every', tonnes: () => 1 }];

  it('gives inputs to every role, and none to gaseous or Hycean bodies', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const seed = `deposits-${k}`;
      const ws = evolutionStage(beforeEvolution(seed), stageRng(seed, 'evolution'));
      const inputs = depositInputs(ws, stageRng(seed, 'evolution'));
      const byId = new Map(inputs.map((i) => [i.id, i]));
      for (const input of inputs) seen.add(input.role);
      for (const b of ws.bodies) {
        const surface = ws.worlds[b.id]!.surface;
        expect(byId.has(b.id), `${seed} ${b.id} ${surface}`).toBe(
          surface !== 'gaseous' && surface !== 'hycean',
        );
      }
      for (const b of ws.smallBodies) expect(byId.get(b.id)?.role).toBe('small-body');
      for (const m of ws.moons) {
        const input = byId.get(m.id);
        if (ws.worlds[m.id]) {
          expect(input?.role ?? 'none').toMatch(/^(moon|none)$/);
        } else {
          expect(input?.role).toBe('small-moon');
        }
      }
      for (const input of inputs) {
        expect(input.fixed.massKg).toBeGreaterThan(0);
        expect(input.fixed.areaKm2).toBeGreaterThan(0);
        const shares = Object.values(input.chemistry.ices).reduce((s, x) => s + x, 0);
        expect(shares).toBeCloseTo(1, 12);
      }
    }
    expect([...seen].sort()).toEqual(['moon', 'planet', 'small-body', 'small-moon']);
  });

  it('the fixed facts stage 6 stepped with give the same inputs as making them again', () => {
    for (let k = 0; k < 40; k++) {
      const seed = `fixed-${k}`;
      const before = beforeEvolution(seed);
      const rng = stageRng(seed, 'evolution');
      const ws = evolutionStage(before, rng, undefined, undefined, null);
      const evolved = [...evolveAll(before, rng)];
      const fixedById = new Map(evolved.map(([id, h]) => [id, bulkOf(h.fixed, h.values)] as const));
      // A body that lost ice (S16c-5) is made again from its smaller mass: its rock's heat then
      // goes by that, and its radius is the radius function's, not scaled from its own.
      const lost = new Set(
        evolved
          .filter(([, h]) => Object.values(h.values.lost).some((x) => (x ?? 0) > 0))
          .map(([id]) => id),
      );
      const kept = (inputs: DepositInput[]) => inputs.filter((i) => !lost.has(i.id));
      const stepped = depositInputs(ws, rng, fixedById);
      const again = depositInputs(ws, rng);
      expect(kept(stepped)).toEqual(kept(again));
      for (const id of lost) {
        const [p, q] = [stepped, again].map((list) => list.find((i) => i.id === id));
        if (!p) continue;
        expect(p.fixed.ingredients).toEqual(q!.fixed.ingredients);
        expect(p.fixed.radiusKm).toBeCloseTo(q!.fixed.radiusKm, 6);
      }
    }
  });

  it('fills ws.deposits and changes nothing else; empty tables give empty lists', () => {
    const seed = 'step';
    const ws = evolutionStage(
      beforeEvolution(seed),
      stageRng(seed, 'evolution'),
      undefined,
      undefined,
      null,
    );
    expect(ws.deposits).toEqual({});
    // The default table (`DEPOSIT_RULES`) differs from no step only in the deposits.
    const full = evolutionStage(beforeEvolution(seed), stageRng(seed, 'evolution'));
    expect(Object.keys(full.deposits).length).toBeGreaterThan(0);
    expect({ ...full, deposits: {} }).toEqual(ws);
    expect(depositStep(ws, stageRng(seed, 'evolution'), DEPOSIT_RULES)).toEqual(full);
    const frozen = structuredClone(ws);
    const out = depositStep(ws, stageRng(seed, 'evolution'), ROLE_RULES);
    expect(ws).toEqual(frozen);
    expect({ ...out, deposits: {} }).toEqual(ws);
    const inputs = depositInputs(ws, stageRng(seed, 'evolution'));
    expect(Object.keys(out.deposits).sort()).toEqual(inputs.map((i) => i.id).sort());
    for (const list of Object.values(out.deposits)) {
      expect(list.map((d) => d.rule)).toEqual(['test-rock', 'test-every']);
    }
  });
});
