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
  it('always draws other classes, and asteroids only on demand', () => {
    expect(orbitOnDemand('planet', 'mars', view)).toBe(true);
    expect(orbitOnDemand('asteroid', 'vesta', view)).toBe(false);
    expect(
      orbitOnDemand('asteroid', 'vesta', { ...view, focus: { kind: 'body', id: 'vesta' } }),
    ).toBe(true);
    expect(
      orbitOnDemand('asteroid', 'vesta', { ...view, selected: { kind: 'body', id: 'vesta' } }),
    ).toBe(true);
    expect(
      orbitOnDemand('asteroid', 'vesta', { ...view, hovered: { kind: 'body', id: 'vesta' } }),
    ).toBe(true);
    expect(orbitOnDemand('asteroid', 'vesta', { ...view, targetBodyId: 'vesta' })).toBe(true);
    expect(
      orbitOnDemand('asteroid', 'vesta', {
        ...view,
        layers: { ...DEFAULT_LAYERS, asteroidOrbits: true },
      }),
    ).toBe(true);
  });
});
