import { describe, expect, it } from 'vitest';
import { findSystem } from './findSystem';

describe('findSystem', () => {
  it('gives the first seed with the feature, with what was found', () => {
    const {
      seed,
      found,
      record: { summary },
    } = findSystem('a gas giant', (g) =>
      g.record.summary.planets.find((p) => p.kind === 'gas-giant'),
    );
    expect(seed).toMatch(/^seed-\d+$/);
    expect(summary.planets).toContain(found);
  });

  it('says what is missing when no seed has it', () => {
    expect(() => findSystem('a green star', () => undefined, { most: 3 })).toThrow(
      'none of seed-1 to seed-3 has a green star',
    );
  });
});
