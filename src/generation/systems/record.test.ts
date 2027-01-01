import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { interiorHeat, lifeUnderIce, massLost } from '../../model/system/recordFacts';
import { generateSystem } from './generate';
import { GENERATOR_VERSION } from './types';

const recordOf = (seed: string, epochJd = J2000_JD) => generateSystem({ seed, epochJd }).record;

describe("the system's record (S16e-7)", () => {
  // 167 and seed-93 have evolved stars, and seed-11 life under ice.
  const SEEDS = ['167', 'seed-93', 'seed-1', 'seed-11', 'Tavira'];

  it('says what it is of, and is plain data that survives JSON', () => {
    for (const seed of SEEDS) {
      const record = recordOf(` ${seed} `);
      expect(record.seed).toBe(seed);
      expect(record.generator).toBe(GENERATOR_VERSION);
      expect(JSON.parse(JSON.stringify(record)), seed).toStrictEqual(record);
    }
  });

  it('is the same whatever the epoch, so a cache needs only the seed', () => {
    for (const seed of SEEDS)
      expect(recordOf(seed, J2000_JD + 12_345.5), seed).toStrictEqual(recordOf(seed));
  });

  /**
   * Values that `store/generatedHistory.ts` gave before the record replaced it, at version 14 of the
   * generator. All the bodies of 203 seeds were compared then. A later change to the generator may
   * move these seeds' values: then take the new ones.
   */
  it('gives the facts that the generated history gave, for the same seeds', () => {
    expect(massLost(recordOf('167'))).toBeCloseTo(0.01111699251375, 12);
    const heat = interiorHeat(recordOf('167'), 'gen-p5-m1')!;
    expect(heat.total).toBeCloseTo(1.2391797825257e-4, 12);
    expect(heat.tidal).toBeCloseTo(1.2297602248929e-4, 12);

    const alive = recordOf('seed-11');
    expect(massLost(alive)).toBeNull();
    expect(interiorHeat(alive, 'gen-p11-m1')!.total).toBeCloseTo(0.46289638724215, 12);
    expect(lifeUnderIce(alive, 'gen-p11-m1')).toBe('complex');
    expect(lifeUnderIce(alive, 'gen-p11-m2')).toBe('none');
    expect(lifeUnderIce(recordOf('seed-1'), 'gen-p7-m3')).toBe('simple');
    // The star has no interior heat of its own here.
    expect(interiorHeat(alive, 'gen-star')).toBeNull();
    expect(alive.history['gen-star']?.[0]?.event).toBe('collapsed');
  });
});
