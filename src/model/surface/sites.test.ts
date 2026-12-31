import { describe, expect, it } from 'vitest';
import type { Deposit } from '../system/body';
import { isTrap, trapShare } from './craters';
import { surfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { surfaceAt } from './layers';
import { depositSites, holds, reachOf, surfaceSurvey } from './sites';
import { directionOf } from './sphere';
import { testInputs } from './testInputs';

const inputs = testInputs();
const deposit = (
  setting: Deposit['setting'],
  material: Deposit['material'],
  rule: string,
  grade: Deposit['grade'] = 'bulk',
): Deposit => ({ setting, material, rule, grade, concentration: 0.2, tonnes: 1e12, rarity: 0.6 });
const withDeposits = (input: SurfaceInput, ...deposits: Deposit[]): SurfaceInput => ({
  ...input,
  deposits: [...input.deposits, ...deposits],
});
const survey = (input: SurfaceInput) => {
  const known = surfaceFeatures(input);
  const sites = depositSites(input, known);
  return {
    known,
    sites,
    last: sites.at(-1)!,
    at: (s: (typeof sites)[number]) => surfaceAt(input, known, s.latitude, s.longitude),
  };
};

describe('where deposits lie (S16d-4)', () => {
  it.each(Object.keys(inputs) as (keyof typeof inputs)[])(
    '%s: every deposit has a site, and one with a feature lies inside it',
    (name) => {
      const input = inputs[name];
      const { known, sites } = survey(input);
      expect(sites.map((s) => s.deposit)).toEqual(input.deposits.map((_, k) => k));
      for (const s of sites) {
        if (s.feature === null) continue;
        const f = known.features.find((g) => g.id === s.feature)!;
        // A belt goes all the way round.
        if (f.kind === 'ice-cap' && f.diameter === undefined) continue;
        const [a, b] = [directionOf(s.latitude, s.longitude), directionOf(f.latitude, f.longitude)];
        const apart = Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
        expect(apart, s.feature).toBeLessThan(reachOf(f, input.radius) + 1e-6);
      }
      // The same again from the same facts.
      expect(survey({ ...input }).sites).toEqual(sites);
    },
  );

  it('ice at a pole lies in the shade of a crater there', () => {
    const { last, known, at } = survey(
      withDeposits(inputs.shadowedMoon, deposit('polar', 'water-ice', 'polar-ice')),
    );
    expect(Math.abs(last.latitude)).toBeGreaterThan((75 * Math.PI) / 180);
    expect(known.features.find((f) => f.id === last.feature)?.kind).toBe('polar-crater');
    expect(at(last).unit).toBe('water-ice');
  });

  it('…and has one drawn for it where none has fallen', () => {
    const { moon } = inputs;
    const smooth: SurfaceInput = {
      ...moon,
      world: {
        ...moon.world,
        ice: { polar: true, subsurface: false, global: false },
        cratering: {
          level: 'light',
          density: 1e-7,
          basins: 0,
          flooded: 0,
          dated: [],
          lavaCover: 0.99,
        },
      },
      deposits: [{ ...deposit('polar', 'water-ice', 'polar-ice'), rarity: 0.02 }],
    };
    const { last, known, at } = survey(smooth);
    const crater = known.features.find((f) => f.kind === 'polar-crater')!;
    expect(isTrap(Math.sin(crater.latitude), trapShare(smooth))).toBe(true);
    expect(last.feature).toBe(crater.id);
    expect(at(last).unit).toBe('water-ice');
  });

  it('salt lies on salt, old seas’ ore in their beds, and pale ore in pale crust', () => {
    const salts = survey(withDeposits(inputs.desert, deposit('basin', 'salts', 'dry-basin-salts')));
    expect(salts.last.feature).toMatch(/^salt-flat-/);
    expect(holds(salts.at(salts.last), new Set(['salt']))).toBeGreaterThan(0.5);

    const pale = survey(
      withDeposits(inputs.dryMoon, deposit('crust', 'light-metal-ore', 'highland-crust', 'rich')),
    );
    expect(pale.last.feature).toMatch(/^highland-/);
    expect(holds(pale.at(pale.last), new Set(['pale-crust']))).toBeGreaterThan(0.5);
  });

  it('brine has a salt flat on old ice and on young, and jets their stripes', () => {
    for (const name of ['callisto', 'europa'] as const) {
      const input = inputs[name];
      const brine = deposit('brine', 'salts', 'brine-salts');
      const world = { ...input.world, ocean: 'under-ice' as const };
      const { last, at } = survey(withDeposits({ ...input, world }, brine));
      expect(last.feature, name).toMatch(/^salt-flat-/);
      expect(holds(at(last), new Set(['salt', 'brine-ice'])), name).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('what new lava has covered is told as buried', () => {
    const { dried: _dried, ...world } = inputs.volcanic.world;
    void _dried;
    const input = withDeposits(
      { ...inputs.volcanic, world: { ...world, cratering: undefined as never } },
      deposit('basin', 'salts', 'dry-basin-salts'),
    );
    const { last } = survey(input);
    expect(last.buried).toBe(true);
    expect(last.feature).toBeNull();
  });
});

describe('a wet world’s salt pans', () => {
  it('are listed only where salt shows, and hold its salts', () => {
    const input = withDeposits(inputs.arid, deposit('basin', 'salts', 'dry-basin-salts'));
    const { features, sites } = surfaceSurvey(input);
    const known = surfaceFeatures(input);
    const flats = features.filter((f) => f.kind === 'salt-flat');
    expect(flats.length).toBeGreaterThan(0);
    for (const f of flats)
      expect(
        holds(surfaceAt(input, known, f.latitude, f.longitude), new Set(['salt'])),
      ).toBeGreaterThanOrEqual(0.2);
    expect(sites.at(-1)).toMatchObject({
      feature: expect.stringMatching(/^salt-flat-/),
      on: 'salt',
    });
  });
});

describe('natural clues go by the facts, not by the deposits', () => {
  it('a dried world shows its salt with or without a deposit of it', () => {
    const { desert } = inputs;
    const flats = (deposits: readonly Deposit[]) =>
      surfaceFeatures({ ...desert, deposits }).features.filter((f) => f.kind === 'salt-flat');
    const none = flats(desert.deposits.filter((d) => d.material !== 'salts'));
    expect(none.length).toBeGreaterThan(0);
    expect(flats([deposit('basin', 'salts', 'dry-basin-salts')])).toEqual(none);
  });

  it('a crust that floated on molten rock is told by any trace of the melt', () => {
    const highlands = (...deposits: Deposit[]) =>
      surfaceFeatures({ ...inputs.dryMoon, deposits }).features.filter(
        (f) => f.from === 'crust:pale',
      ).length;
    expect(highlands()).toBe(0);
    expect(
      highlands(deposit('crust', 'rare-earth-ore', 'lean-rare-earths', 'lean')),
    ).toBeGreaterThan(0);
  });
});
