import { describe, expect, it } from 'vitest';
import { DEPOSIT_BANDS, RAW_MATERIAL_IDS, rawMaterials, type Band } from './materials';

describe('raw materials (S16-8, S16-12)', () => {
  it('lists the 15, grouped ices, rock, concentrated', () => {
    expect(RAW_MATERIAL_IDS).toHaveLength(15);
    expect(RAW_MATERIAL_IDS).toEqual(Object.keys(rawMaterials));
    const order = ['ices', 'rock', 'concentrated'];
    const groups = RAW_MATERIAL_IDS.map((id) => order.indexOf(rawMaterials[id].group));
    expect(groups.every((g) => g >= 0)).toBe(true);
    expect([...groups].sort((a, b) => a - b)).toEqual(groups);
  });

  it('every material has a name and bands that fit its graded flag', () => {
    for (const id of RAW_MATERIAL_IDS) {
      const m = rawMaterials[id];
      const b = DEPOSIT_BANDS[id];
      expect(m.name.length, id).toBeGreaterThan(0);
      expect(b.measures.length, id).toBeGreaterThan(0);
      if (m.graded) {
        expect(b.lean, id).toBeDefined();
        expect(b.rich, id).toBeDefined();
        // Light metals are in every rock (S16c-35): bulk, poorer than lean.
        if (id === 'light-metal-ore') expect(b.bulk![1]).toBeLessThan(b.lean![0]);
        else expect(b.bulk, id).toBeUndefined();
        expect(b.lean![1], id).toBeLessThan(b.rich![0]);
      } else {
        expect(b.bulk, id).toBeDefined();
        expect(b.lean, id).toBeUndefined();
        expect(b.rich, id).toBeUndefined();
      }
    }
  });

  it('bands lie in (0, 1], low to high', () => {
    for (const id of RAW_MATERIAL_IDS) {
      const { bulk, lean, rich } = DEPOSIT_BANDS[id];
      for (const band of [bulk, lean, rich].filter((x): x is Band => x !== undefined)) {
        expect(band[0], id).toBeGreaterThan(0);
        expect(band[0], id).toBeLessThan(band[1]);
        expect(band[1], id).toBeLessThanOrEqual(1);
      }
    }
  });

  it('keeps the plan’s bands (S16-12)', () => {
    const [low, high] = DEPOSIT_BANDS['platinum-ore'].rich!;
    expect(low).toBeCloseTo(3e-6, 15);
    expect(high).toBeCloseTo(1e-5, 15);
    expect(DEPOSIT_BANDS['uranium-ore'].lean![0]).toBeCloseTo(1e-5, 12);
    expect(DEPOSIT_BANDS.phosphate.rich![1]).toBeCloseTo(0.15, 12);
  });
});
