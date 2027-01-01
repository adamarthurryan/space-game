import { describe, expect, it } from 'vitest';
import type { SystemRecord } from './record';
import { interiorHeat, lifeUnderIce, massLost } from './recordFacts';

/** A record of no more than the facts read here: `model/` can't run the generator, which has its own test. */
const recordOf = (summary: object) => ({ summary }) as unknown as SystemRecord;

describe('recordFacts (S16e-7)', () => {
  it("gives an evolved star's lost mass, and null for one that hasn't left the main sequence", () => {
    expect(massLost(recordOf({ star: { mass: 1.2, late: { mass: 1.1 } } }))).toBeCloseTo(0.1, 12);
    expect(massLost(recordOf({ star: { mass: 1 } }))).toBeNull();
  });

  it("gives a body's interior heat and life under ice, or none", () => {
    const record = recordOf({
      heat: { io: { total: 30, tidal: 29 } },
      hidden: { europa: { lifeUnderIce: 'simple' } },
    });
    expect(interiorHeat(record, 'io')).toEqual({ total: 30, tidal: 29 });
    expect(interiorHeat(record, 'jupiter')).toBeNull();
    expect(lifeUnderIce(record, 'europa')).toBe('simple');
    expect(lifeUnderIce(record, 'io')).toBe('none');
  });
});
