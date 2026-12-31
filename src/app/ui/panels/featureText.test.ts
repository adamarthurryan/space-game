import { describe, expect, it } from 'vitest';
import type { Deposit } from '../../../model/system/body';
import type { Feature } from '../../../model/surface/features';
import { featureLine, placeText, siteLine } from './featureText';

const rad = Math.PI / 180;
const basin: Feature = {
  id: 'basin-2',
  kind: 'basin',
  latitude: -12 * rad,
  longitude: 140 * rad,
  diameter: 1234,
  age: 3.9e9,
  flooded: true,
  from: 'cratering.dated[1]',
};
const phosphate: Deposit = {
  material: 'phosphate',
  grade: 'rich',
  concentration: 0.09,
  tonnes: 1e12,
  rarity: 0.4321,
  setting: 'basin',
  rule: 'life-phosphate',
};

describe('features in words (S16d-4)', () => {
  it('names a feature, its place, size and age', () => {
    expect(featureLine(basin)).toBe(
      'Basin 2 · 12° S, 140° E · 1200 km across · about 3.9 billion years · flooded with lava',
    );
    expect(placeText({ latitude: 0.5, longitude: -1 })).toBe('29° N, 57° W');
  });

  it('says which feature holds a deposit, and never its rarity', () => {
    const site = { deposit: 0, latitude: 0, longitude: 1 };
    const line = siteLine(phosphate, { ...site, feature: 'basin-2', on: 'sea-bed' }, [basin]);
    expect(line).toBe(
      'Rich phosphate · in basin 2, on dry sea bed · 0° N, 57° E · life in shallow seas',
    );
    expect(line).not.toContain('43');
    expect(siteLine(phosphate, { ...site, feature: null, on: 'lava', buried: true }, [])).toBe(
      'Rich phosphate · on lava, buried · 0° N, 57° E · life in shallow seas',
    );
  });
});
