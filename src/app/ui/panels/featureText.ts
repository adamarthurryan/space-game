/**
 * A generated world's surface features, and which holds each deposit, in words: the inspector's Features section
 * (developer setting only, as Deposits; S16d-4 in planning/sprint-16d.md). Pure.
 */

import type { Deposit } from '../../../model/system/body';
import type { Feature, FeatureKind } from '../../../model/surface/features';
import type { DepositSite } from '../../../model/surface/sites';
import type { SurfaceUnit } from '../../../model/surface/units';
import { depositName, ruleLabel } from './depositText';
import { surfaceAgeText } from './worldText';

const FEATURE_NAME: Readonly<Record<FeatureKind, string>> = {
  basin: 'basin',
  'lava-plain': 'lava plain',
  sea: 'sea',
  'dry-sea': 'dry sea',
  'salt-flat': 'salt flat',
  'ice-cap': 'ice cap',
  highland: 'highland',
  volcano: 'volcano',
  rift: 'rift',
  'ice-scar': 'ice scar',
  'dark-side': 'dark side',
  stained: 'stained ground',
  'hot-pole': 'hot pole',
  'polar-crater': 'polar crater',
  storm: 'storm',
};

const UNIT_NAME: Partial<Record<SurfaceUnit, string>> = {
  'cloud-tops': 'clouds',
  'glowing-gas': 'glowing gas',
  'volatile-ice': 'frost',
  'new-ice': 'young ice',
  'brine-ice': 'salty ice',
  'sea-bed': 'dry sea bed',
  'pale-crust': 'pale crust',
  crust: 'cooled lava crust',
  melt: 'molten rock',
};
export const unitName = (u: SurfaceUnit): string => UNIT_NAME[u] ?? u.replaceAll('-', ' ');

const degrees = (rad: number) => Math.round(Math.abs((rad * 180) / Math.PI));

/** "12° N, 140° W". */
export function placeText({ latitude, longitude }: { latitude: number; longitude: number }) {
  return `${degrees(latitude)}° ${latitude < 0 ? 'S' : 'N'}, ${degrees(longitude)}° ${longitude < 0 ? 'W' : 'E'}`;
}

/** "Salt flat 1", by the kind and number in its id. */
export function featureName({ id, kind }: Pick<Feature, 'id' | 'kind'>): string {
  const name = `${FEATURE_NAME[kind]} ${id.slice(kind.length + 1)}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "Basin 2 · 12° N, 140° W · 1200 km across · about 3.9 billion years · flooded with lava". */
export function featureLine(f: Feature): string {
  return [
    featureName(f),
    placeText(f),
    f.diameter === undefined ? '' : `${Number(f.diameter.toPrecision(2))} km across`,
    f.age === undefined ? '' : surfaceAgeText(f.age),
    f.flooded ? 'flooded with lava' : '',
  ]
    .filter((part) => part !== '')
    .join(' · ');
}

/** "Rich phosphate · in dry sea 1, on lava, buried · 12° N, 140° W · life in shallow seas". */
export function siteLine(d: Deposit, site: DepositSite, features: readonly Feature[]): string {
  const held = features.find((f) => f.id === site.feature);
  const name = held && featureName(held);
  const on = site.on && `on ${unitName(site.on)}`;
  const where = [
    name && `in ${name.charAt(0).toLowerCase()}${name.slice(1)}`,
    on,
    site.buried && 'buried',
  ]
    .filter(Boolean)
    .join(', ');
  return [depositName(d), where, placeText(site), ruleLabel(d.rule)].filter(Boolean).join(' · ');
}
