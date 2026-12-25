import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYERS } from '../store/mapFilters';
import { orbitOnDemand } from './viewFilters';

const view = {
  focus: { kind: 'body', id: 'earth' } as const,
  selected: null,
  hovered: null,
  targetBodyId: null,
  approachPick: null,
  layers: DEFAULT_LAYERS,
};

describe('orbitOnDemand (S8-22)', () => {
  it.each(['asteroid', 'comet'] as const)('draws an %s only on demand (S14-25)', (cls) => {
    expect(orbitOnDemand('planet', 'mars', view)).toBe(true);
    expect(orbitOnDemand(cls, 'vesta', view)).toBe(false);
    expect(orbitOnDemand(cls, 'vesta', { ...view, focus: { kind: 'body', id: 'vesta' } })).toBe(
      true,
    );
    expect(orbitOnDemand(cls, 'vesta', { ...view, selected: { kind: 'body', id: 'vesta' } })).toBe(
      true,
    );
    expect(orbitOnDemand(cls, 'vesta', { ...view, hovered: { kind: 'body', id: 'vesta' } })).toBe(
      true,
    );
    expect(orbitOnDemand(cls, 'vesta', { ...view, targetBodyId: 'vesta' })).toBe(true);
    expect(
      orbitOnDemand(cls, 'vesta', {
        ...view,
        layers: { ...DEFAULT_LAYERS, asteroidOrbits: true },
      }),
    ).toBe(true);
  });
});
