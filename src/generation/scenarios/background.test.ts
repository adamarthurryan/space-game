import { describe, expect, it } from 'vitest';
import { backgroundStep } from '../systems/evolution/background';
import { solar } from '../systems/evolution/testBodies';
import { KG_PER_EARTH_MASS } from '../systems/physical';
import { stageRng } from '../systems/seed';
import type { BackgroundFacts } from '../../model/system/record';
import { BACKGROUND } from './data/background';
import { BELTS } from './data/belts';

/** The generator's rules, given the Sun's planets, its two real belts and its rate of impacts. */
const ws = solar({
  belts: BELTS.map(({ kind, inner, outer, e, i, mass, counts, largestRadius, composition }) => ({
    group: kind === 'asteroid' ? 'inner-belt' : 'outer-belt',
    inner,
    outer,
    population: {
      kind,
      eccentricity: e,
      inclination: i,
      mass: mass * KG_PER_EARTH_MASS,
      counts,
      largestRadius,
      composition,
    },
  })),
});
const made = backgroundStep(ws, stageRng('sun', 'evolution')).background;
const group = (
  groups: readonly BackgroundFacts[],
  kind: BackgroundFacts['kind'],
  planetId?: string,
) => groups.find((g) => g.kind === kind && g.planetId === planetId);

describe('the real Solar System from the rules (step 16e of sprint 16c)', () => {
  const within3 = (rule: number, observed: number, what: string) => {
    expect(rule / observed, what).toBeGreaterThan(1 / 3);
    expect(rule / observed, what).toBeLessThan(3);
  };

  it('has the observed groups, and no others: Saturn and Uranus hold no Trojans', () => {
    expect(made.map((g) => [g.kind, g.planetId])).toEqual(
      BACKGROUND.map((g) => [g.kind, g.planetId]),
    );
  });

  it('is within a factor of 3 of each observed figure', () => {
    for (const real of BACKGROUND) {
      const g = group(made, real.kind, real.planetId)!;
      within3(g.counts.over1km, real.counts.over1km, `${real.id} over 1 km`);
      // One body, Ganymed or Hektor, isn't a number to compare with.
      for (const size of ['over10km', 'over100km'] as const) {
        if (real.counts[size] > 1) within3(g.counts[size], real.counts[size], `${real.id} ${size}`);
      }
      if (real.kind !== 'drifters') {
        within3(g.mass / KG_PER_EARTH_MASS, real.mass, `${real.id} mass`);
        within3(g.largestRadius, real.largestRadius, `${real.id} largest`);
      }
      if (real.amongPlanets) within3(g.amongPlanets!, real.amongPlanets, 'Centaurs');
    }
    const { metal } = group(made, 'drifters')!.composition;
    within3(metal, BACKGROUND[0]!.composition.metal, 'metal near Earth');
    // About 1 in 500 Trojans: none known, of some hundred with spectra.
    expect(group(made, 'trojans', 'jupiter')!.composition).toMatchObject({ metal: 0.002, icy: 0 });
    expect(group(made, 'trojans', 'neptune')!.composition.icy).toBeCloseTo(0.96, 9);
  });
});
