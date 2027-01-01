/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RAW_MATERIAL_IDS, type RawMaterialId } from '../../../foundation/content/materials';
import { generateSystem } from '../../../generation/systems/generate';
import { DEPOSIT_SETTINGS, type Deposit } from '../../../model/system/body';
import {
  bestGrades,
  concentrationText,
  depositCounts,
  depositLine,
  depositName,
  holdsLacks,
  MATERIAL_SHORT,
  materialCount,
  materialsText,
  RULE_LABEL,
  ruleLabel,
  SETTING_NAME,
  sizeClass,
  tonnesText,
  type BestGrade,
} from './depositText';

const deposit = (patch: Partial<Deposit> = {}): Deposit => ({
  material: 'phosphate',
  grade: 'rich',
  concentration: 0.091,
  tonnes: 2.3e15,
  rarity: 0.43,
  setting: 'basin',
  rule: 'life-phosphate',
  ...patch,
});

/** The deposit rules' ids, read from the generator's tables (private to `generation/systems/`). */
function ruleIds(): string[] {
  const dir = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../generation/systems/evolution/deposits/rules',
  );
  return ['ices.ts', 'rock.ts', 'history.ts'].flatMap((f) =>
    [...readFileSync(join(dir, f), 'utf8').matchAll(/^\s+id: '([a-z0-9-]+)'/gm)].map((m) => m[1]!),
  );
}

describe('deposit words (S16-31)', () => {
  it('writes a deposit in a line', () => {
    expect(depositLine(deposit())).toBe(
      'Rich phosphate · old sea beds · 9.1% phosphorus · 2.3 × 10¹⁵ t, large · life in shallow seas',
    );
    // Its rarity is hidden (S16c-35).
    expect(depositLine(deposit({ rarity: 0.1 }))).toBe(depositLine(deposit()));
    expect(depositName(deposit({ material: 'water-ice', grade: 'bulk' }))).toBe('Water ice');
    expect(depositName(deposit({ material: 'platinum-ore', grade: 'lean' }))).toBe(
      'Lean platinum-group ore',
    );
  });

  it('measures by what the band measures: g/t for platinum, % otherwise', () => {
    const text = (material: RawMaterialId, concentration: number, setting = 'crust' as const) =>
      concentrationText({ material, concentration, setting });
    expect(text('platinum-ore', 5.2e-6)).toBe('5.2 g/t platinum group');
    expect(text('uranium-ore', 3.5e-5)).toBe('0.0035% uranium');
    expect(text('sulfide-ore', 0.04)).toBe('4% copper');
    expect(text('carbonaceous-rock', 0.045)).toBe('4.5% carbon');
    expect(text('iron-nickel', 0.9)).toBe('90% metal');
    expect(text('ammonia', 0.05)).toBe('5% of the ice');
    expect(text('water-ice', 0.923)).toBe('92% of the body');
    expect(
      concentrationText({ material: 'nitrogen', concentration: 0.97, setting: 'atmosphere' }),
    ).toBe('97% of the air');
  });

  it('sizes by decades, and writes tonnes in scientific notation', () => {
    expect([1e7, 9.9e10, 1e11, 9e13, 1e14, 5e16, 1e17, 1e19].map(sizeClass)).toEqual([
      'small',
      'small',
      'medium',
      'medium',
      'large',
      'large',
      'huge',
      'huge',
    ]);
    expect(tonnesText(2.3e9)).toBe('2.3 × 10⁹ t');
    expect(tonnesText(9.96e9)).toBe('1.0 × 10¹⁰ t');
    expect(tonnesText(450)).toBe('450 t');
  });

  it('names every setting and every rule of the generator', () => {
    for (const s of DEPOSIT_SETTINGS) expect(SETTING_NAME[s]).toBeTruthy();
    for (const id of RAW_MATERIAL_IDS) expect(MATERIAL_SHORT[id]).toBeTruthy();
    const ids = ruleIds();
    expect(ids.length).toBeGreaterThanOrEqual(30);
    expect(ids.filter((id) => RULE_LABEL[id] === undefined)).toEqual([]);
    expect(Object.keys(RULE_LABEL).filter((id) => !ids.includes(id))).toEqual([]);
    expect(ruleLabel('a-newer-rule')).toBe('a-newer-rule');
  });

  it('has words for every deposit of a few generated systems', () => {
    for (const seed of ['seed-1', 'seed-2', 'seed-3']) {
      const { summary } = generateSystem({ seed, epochJd: 2451545 }).record;
      const all = [...summary.planets, ...summary.moons, ...summary.smallBodies].flatMap(
        (b) => b.deposits,
      );
      expect(all.length).toBeGreaterThan(0);
      for (const d of all) {
        expect(RULE_LABEL[d.rule]).toBeDefined();
        expect(depositLine(d)).not.toMatch(/undefined|NaN/);
      }
    }
  });
});

describe('materials in words (S16-28, S16-30)', () => {
  const none = Object.fromEntries(RAW_MATERIAL_IDS.map((id) => [id, 'none'])) as Record<
    RawMaterialId,
    BestGrade
  >;
  const some = {
    ...none,
    'water-ice': 'bulk',
    'sulfide-ore': 'rich',
    phosphate: 'rich',
    'uranium-ore': 'lean',
  } as const;

  it('names the column’s cells by grade', () => {
    expect(materialsText(some)).toBe(
      'rich: sulfide, phosphate; lean: uranium; bulk: water ice; none: carbon dioxide, methane, ammonia, nitrogen, carbonaceous rock, silicate rock, iron-nickel, light metals, rare earths, platinum, salts',
    );
  });

  it('says what a system holds and lacks', () => {
    const { holds, lacks } = holdsLacks(some);
    expect(holds).toBe('rich sulfide, phosphate; lean uranium; bulk water ice');
    expect(lacks).toMatch(/^carbon dioxide, methane, .* platinum, salts$/);
    expect(holdsLacks(none)).toEqual({
      holds: 'nothing',
      lacks: RAW_MATERIAL_IDS.map((id) => MATERIAL_SHORT[id]).join(', '),
    });
  });

  it('takes the best grade of each material, and counts them', () => {
    const list = [
      deposit({ grade: 'lean' }),
      deposit(),
      deposit({ material: 'salts', grade: 'bulk' }),
    ];
    const best = bestGrades(list);
    expect(best.phosphate).toBe('rich');
    expect(best.salts).toBe('bulk');
    expect(best['uranium-ore']).toBe('none');
    expect(materialCount(list)).toBe(2);
  });

  it('counts small bodies by material, and those rich', () => {
    const metal = [deposit({ material: 'iron-nickel', grade: 'rich' })];
    const stone = [
      deposit({ material: 'iron-nickel', grade: 'lean' }),
      deposit({ material: 'salts', grade: 'bulk' }),
    ];
    expect(depositCounts([metal, stone, []])).toEqual([
      { material: 'iron-nickel', bodies: 2, rich: 1 },
      { material: 'salts', bodies: 1, rich: 0 },
    ]);
  });
});
