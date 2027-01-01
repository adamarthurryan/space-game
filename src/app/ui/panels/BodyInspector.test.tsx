// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGeneratedWorld } from '../../../generation/scenarios/generatedScenario';
import {
  createSandboxWorld,
  DEFAULT_IMPACT_LEAD,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
} from '../../../generation/scenarios/scenario';
import { findSystem } from '../../../generation/systems/findSystem';
import { GENERATOR_VERSION } from '../../../generation/systems/types';
import { useSettings } from '../../store/settings';
import { forgetRecord, keepRecord } from '../../store/systemRecord';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { BodyInspector } from './BodyInspector';

const initialView = useView.getState();
beforeEach(() => useView.setState(initialView, true));
afterEach(() => {
  cleanup();
  useSettings.getState().reset();
  useWorld.setState({
    world: createSandboxWorld(),
    scenario: { seed: 0, params: SANDBOX_PARAMS },
  });
});

const select = (id: string) => act(() => useView.getState().select({ kind: 'body', id }));

describe('BodyInspector', () => {
  it('shows "Nothing selected" with no selection', () => {
    render(<BodyInspector />);
    expect(screen.getByText('Nothing selected')).toBeTruthy();
  });

  it('shows Jupiter: name, class, physical data, orbit and SOI', () => {
    render(<BodyInspector />);
    select('jupiter');
    expect(screen.getByRole('heading', { name: 'Jupiter' })).toBeTruthy();
    expect(screen.getByText('Planet')).toBeTruthy();
    for (const h of ['Physical', 'Orbit', 'Sphere of influence']) {
      expect(screen.getByRole('heading', { name: h })).toBeTruthy();
    }
    expect(screen.getByText('Mass').nextElementSibling?.textContent).toBe('1.898 × 10²⁷ kg');
    expect(screen.getByText('Density').nextElementSibling?.textContent).toBe('1.33 g/cm³');
    expect(screen.getByText('Parent').nextElementSibling?.textContent).toBe('Sun');
    expect(screen.getByText('SOI radius').nextElementSibling?.textContent).toMatch(/AU$/);
  });

  it("shows a moon's inclination to its parent's equator", () => {
    render(<BodyInspector />);
    select('io');
    expect(screen.getByText("Inclination (Jupiter's equator)")).toBeTruthy();
    expect(screen.getByText('Ω (Laplace plane)')).toBeTruthy();
    expect(screen.getByText('Direction').nextElementSibling?.textContent).toBe('With the spin');
  });

  it('shows an asteroid: its class, minor tag and the SBDB source of its orbit (S8-22)', () => {
    render(<BodyInspector />);
    select('bennu');
    expect(screen.getByText('Asteroid · minor')).toBeTruthy();
    expect(screen.getByText(/JPL SBDB osculating elements/)).toBeTruthy();
    select('jupiter');
    expect(screen.queryByText(/JPL SBDB/)).toBeNull();
  });

  it('shows no orbit section for the Sun', () => {
    render(<BodyInspector />);
    select('sun');
    expect(screen.getByRole('heading', { name: 'Sun' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Orbit' })).toBeNull();
    expect(screen.getByText('SOI radius').nextElementSibling?.textContent).toBe('—');
  });

  it("shows the Sun's belts and Saturn's rings (S16b-26, S16b-27)", () => {
    render(<BodyInspector />);
    select('sun');
    const belts = within(screen.getByRole('region', { name: 'Belts' }));
    for (const name of ['Main Belt', 'Kuiper Belt'])
      expect(belts.getByRole('heading', { name })).toBeTruthy();
    expect(screen.getByText('G (yellow dwarf)')).toBeTruthy();
    expect(screen.queryByText('Mass lost')).toBeNull();
    select('saturn');
    expect(screen.queryByRole('heading', { name: 'Belts' })).toBeNull();
    expect(screen.getByText('Rings').nextElementSibling?.textContent).toBe('Bright, ice');
  });

  it('marks a minor body', () => {
    render(<BodyInspector />);
    select('phobos');
    expect(screen.getByText('Moon · minor')).toBeTruthy();
    expect(screen.getByText('SOI radius').nextElementSibling?.textContent).toBe(
      'none (minor body)',
    );
  });
});

describe('BodyInspector: a generated body (S15-37)', () => {
  const SEED = 'seed-12';
  const params = { kind: 'generated' as const, seed: SEED, epochJd: SANDBOX_EPOCH_JD };
  /** As a new game does, so its record is there at once. */
  const open = (generator = GENERATOR_VERSION, seed = SEED) =>
    act(() => {
      const { world, record } = createGeneratedWorld(seed, SANDBOX_EPOCH_JD, DEFAULT_IMPACT_LEAD);
      keepRecord(record);
      useWorld.setState({ world, scenario: { seed: 0, params: { ...params, seed, generator } } });
    });
  const valueOf = (region: string, label: string) =>
    within(screen.getByRole('region', { name: region })).getByText(label).nextElementSibling
      ?.textContent;
  const planetWithWorld = () =>
    Object.values(useWorld.getState().world.system.bodies).find(
      (b) => b.class === 'planet' && b.world && b.world.atmosphere.main !== 'none',
    )!;

  it("shows a planet's present-day world to everyone, in words", () => {
    open();
    render(<BodyInspector />);
    const planet = planetWithWorld();
    select(planet.id);
    const rows = within(screen.getByRole('region', { name: 'World' }));
    for (const label of ['Surface', 'Air', 'Ice', 'Ocean', 'Volcanism', 'Life']) {
      expect(rows.getByText(label)).toBeTruthy();
    }
    // Its temperatures are Physical's, not said twice (S16c-47).
    expect(rows.queryByText(/temperature/i)).toBeNull();
    expect(valueOf('Physical', 'Surface temperature')).toBe(
      `${Math.round(planet.world!.temperature)} K`,
    );
    expect(valueOf('Physical', 'Equilibrium temperature')).toMatch(/^\d+ K \(at albedo 0\.3\)$/);
    expect(rows.getByText('Air').nextElementSibling?.textContent).toMatch(
      / m?bar(, with .+)?$|no surface/,
    );
    // The character line above the rows (S16c-22).
    expect(rows.getByText(/^An? [a-z ,-]*(planet|giant|sub-Neptune)\b/)).toBeTruthy();
    // No history without the developer setting.
    expect(screen.queryByRole('heading', { name: 'History' })).toBeNull();
  });

  it('calls an evolved star by its phase, with its radius and lost mass (S16b-25)', () => {
    const {
      seed,
      record: { summary },
    } = findSystem(
      'a red giant that has lost mass',
      ({
        record: {
          summary: { star },
        },
      }) => star.late?.phase === 'red-giant' && star.mass - star.late.mass > 0.002,
    );
    const { type, late, mass } = summary.star;
    open(GENERATOR_VERSION, seed);
    render(<BodyInspector />);
    select('gen-star');
    expect(screen.getByText(`${type}-type star · red giant`)).toBeTruthy();
    expect(screen.queryByText(/dwarf/)).toBeNull();
    expect(valueOf('Star', 'Spectral type')).toBe(`${type} (red giant)`);
    expect(valueOf('Star', 'Radius')).toMatch(/^[\d.]+ R☉ \([\d.]+ AU\)$/);
    expect(parseFloat(valueOf('Star', 'Radius')!)).toBeCloseTo(late!.radius, 0);
    expect(parseFloat(valueOf('Star', 'Mass lost')!)).toBeCloseTo(mass - late!.mass, 3);
    // Another generator's save can't say how much it had.
    open(GENERATOR_VERSION - 1, seed);
    expect(valueOf('Star', 'Spectral type')).toBe(`${type} (red giant)`);
    expect(screen.queryByText('Mass lost')).toBeNull();
  });

  it('says how warm a body’s interior is, but not from another generator’s save (S16b-68)', () => {
    const {
      seed,
      found,
      record: { summary },
    } = findSystem(
      'a planet with an ocean under ice and a fair heat of its own',
      ({
        record: {
          summary: { planets, heat },
        },
      }) =>
        planets.find((p) => {
          const { total = 0, tidal = 0 } = heat[p.id] ?? {};
          return p.world?.ocean === 'under-ice' && total > 0.2 && tidal === 0;
        })?.id,
    );
    open(GENERATOR_VERSION, seed);
    render(<BodyInspector />);
    select(found);
    const heat = valueOf('World', 'Interior heat')!;
    expect(heat).toMatch(/^[\d.]+ × Earth’s, radioactive$/);
    expect(parseFloat(heat)).toBeCloseTo(summary.heat[found]!.total, 1);
    open(GENERATOR_VERSION - 1, seed);
    expect(valueOf('World', 'Ocean')).toBe('Under the ice');
    expect(screen.queryByText('Interior heat')).toBeNull();
  });

  it('says when there is life under the ice (S16b-67)', () => {
    const { seed, found } = findSystem(
      'a moon with simple life under its ice, still there',
      ({
        record: {
          summary: { moons, hidden },
        },
      }) =>
        moons.find((m) => m.world?.life === 'none' && hidden[m.id]?.lifeUnderIce === 'simple')?.id,
    );
    open(GENERATOR_VERSION, seed);
    render(<BodyInspector />);
    select(found);
    expect(valueOf('World', 'Life')).toBe('Under the ice');
    open(GENERATOR_VERSION - 1, seed);
    expect(valueOf('World', 'Life')).toBe('Unknown');
  });

  it('shows the History, closed at first, only with the setting on; the star too', async () => {
    const user = userEvent.setup();
    open();
    render(<BodyInspector />);
    const planet = planetWithWorld();
    select(planet.id);
    act(() => useSettings.getState().setDeveloper('generatorHistory', true));
    const toggle = screen.getByRole('button', { name: 'History' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await user.click(toggle);
    const list = screen.getByRole('list', { name: `History of ${planet.name}` });
    const lines = within(list).getAllByRole('listitem');
    expect(lines[0]!.textContent).toMatch(/A core formed at/);
    expect(lines.at(-1)!.textContent).toMatch(/Slow changes up to the present day/);
    select('gen-star');
    expect(screen.getByText(/^The cloud collapsed into a [MKGF] star/)).toBeTruthy();
    act(() => useSettings.getState().setDeveloper('generatorHistory', false));
    expect(screen.queryByRole('heading', { name: 'History' })).toBeNull();
  });

  it('shows Deposits after History, closed at first, only with the setting on (S16-31)', async () => {
    const user = userEvent.setup();
    open();
    render(<BodyInspector />);
    const body = Object.values(useWorld.getState().world.system.bodies).find(
      (b) => b.class === 'planet' && (b.deposits?.length ?? 0) > 1,
    )!;
    select(body.id);
    expect(screen.queryByRole('heading', { name: 'Deposits' })).toBeNull();
    act(() => useSettings.getState().setDeveloper('generatorHistory', true));
    const toggle = screen.getByRole('button', { name: 'Deposits' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const sections = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(sections.indexOf('Deposits')).toBe(sections.indexOf('History') + 1);
    await user.click(toggle);
    const lines = within(
      screen.getByRole('list', { name: `Deposits of ${body.name}` }),
    ).getAllByRole('listitem');
    expect(lines).toHaveLength(body.deposits!.length);
    expect(lines[0]!.textContent).toMatch(/ · .+ · .+ · .+ × 10.+ t, (small|medium|large|huge) · /);
    // A giant has none, so no section.
    const giant = Object.values(useWorld.getState().world.system.bodies).find(
      (b) => b.class === 'planet' && (b.deposits?.length ?? 0) === 0,
    );
    if (giant) {
      select(giant.id);
      expect(screen.queryByRole('heading', { name: 'Deposits' })).toBeNull();
    }
  });

  it('lists features, and which holds each deposit, under Deposits with the setting on (S16d-4)', async () => {
    const user = userEvent.setup();
    open();
    render(<BodyInspector />);
    const body = planetWithWorld();
    select(body.id);
    expect(screen.queryByRole('heading', { name: 'Features' })).toBeNull();
    act(() => useSettings.getState().setDeveloper('generatorHistory', true));
    const sections = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(sections.at(-1)).toBe('Features');
    await user.click(screen.getByRole('button', { name: 'Features' }));
    const known = await screen.findByRole(
      'list',
      { name: `Features of ${body.name}` },
      { timeout: 20_000 },
    );
    expect(known).toBeTruthy();
    const count = body.deposits?.length ?? 0;
    if (count > 0) {
      const held = screen.getByRole('list', { name: `Where the deposits of ${body.name} lie` });
      expect(within(held).getAllByRole('listitem')).toHaveLength(count);
    }
  }, 30_000);

  it('says why when the save was made by another generator', async () => {
    const user = userEvent.setup();
    open(GENERATOR_VERSION - 1);
    useSettings.getState().setDeveloper('generatorHistory', true);
    render(<BodyInspector />);
    select(planetWithWorld().id);
    await user.click(screen.getByRole('button', { name: 'History' }));
    expect(
      screen.getByText("The generator has changed since this save, so its history can't be shown"),
    ).toBeTruthy();
  });

  it('says that the history is being worked out after a load, then shows it (S16e-7)', async () => {
    useSettings.getState().setDeveloper('generatorHistory', true);
    forgetRecord();
    act(() => {
      const { world } = createGeneratedWorld(SEED, SANDBOX_EPOCH_JD, DEFAULT_IMPACT_LEAD);
      const loaded = { ...params, generator: GENERATOR_VERSION };
      useWorld.setState({ world, scenario: { seed: 0, params: loaded } });
    });
    render(<BodyInspector />);
    const planet = planetWithWorld();
    select(planet.id);
    // With no `await` yet, so before the run.
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText('Working out the history…')).toBeTruthy();
    expect(screen.queryByText('Interior heat')).toBeNull();
    expect(await screen.findByRole('list', { name: `History of ${planet.name}` })).toBeTruthy();
    expect(screen.getByText('Interior heat')).toBeTruthy();
  });

  it('has no World or History for a real body', () => {
    useSettings.getState().setDeveloper('generatorHistory', true);
    render(<BodyInspector />);
    select('earth');
    expect(screen.queryByRole('heading', { name: 'World' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'History' })).toBeNull();
  });
});
