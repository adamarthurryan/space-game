// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useView } from '../../store/useView';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { useWorld } from '../../store/useWorld';
import { ShipInspector } from './ShipInspector';
import { resetStores, spawnPartner } from './testStores';
import { useSettings } from '../../store/settings';

beforeEach(resetStores);
afterEach(cleanup);

const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

function spawn(preset: Parameters<typeof presetOrbit>[1]): string {
  const s = useWorld.getState();
  const r = s.spawnShip({ designId: 'starship', orbit: presetOrbit(s.world.system, preset, 0) });
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

describe('ShipInspector', () => {
  it("shows Kestrel's design, Δv, SOI and orbit", () => {
    // Δv is in Details, closed by default (S10-27).
    act(() => useSettings.getState().setSectionOpen('ship.details', true));
    render(<ShipInspector id="ship-1" />);
    expect(screen.getByRole('heading', { name: 'Kestrel' })).toBeTruthy();
    expect(screen.getByText(/Starship · coasting/)).toBeTruthy();
    expect(row('Δv')).toMatch(/^7\.\d\d km\/s$/);
    expect(row('SOI')).toBe('Earth');
    expect(row('Periapsis alt.')).toBe('400.0 km');
    expect(row("Inclination (Earth's equator)")).toBe('51.60°');
    expect(screen.getByText('None within the horizon')).toBeTruthy();
  });

  it('lists a Sun SOI event for an escape ship', () => {
    const id = spawn('earth-escape');
    render(<ShipInspector id={id} />);
    expect(row('Apoapsis alt.')).toBe('escape');
    expect(screen.getByText(/^Sun SOI in \d+ d \d+ h$/)).toBeTruthy();
  });

  it('shows an impact', () => {
    const id = spawn('suborbital');
    render(<ShipInspector id={id} />);
    expect(screen.getByText(/^Impact \(Earth\) in \d+ min \d\d s$/)).toBeTruthy();
    act(() => {
      const s = useWorld.getState();
      const ship = s.world.ships[id]!;
      ship.status = 'destroyed';
      ship.destroyedAt = { t: 600, bodyId: 'earth' };
      s.bumpVersion();
    });
    expect(screen.getByText(/destroyed: impacted Earth/)).toBeTruthy();
    expect(screen.queryByText('Upcoming events')).toBeNull();
  });
});

describe('ShipInspector: the full inspector (S6-9)', () => {
  it('has its header, then its sections in order, Plan, Target and Orbit open (S10-27)', () => {
    render(<ShipInspector id="ship-1" />);
    expect(screen.getByRole('combobox', { name: 'Fleet' })).toBeTruthy();
    const toggles = () =>
      [...document.querySelectorAll('h4 > button[aria-expanded]')].map(
        (b) => `${b.textContent} ${b.getAttribute('aria-expanded')}`,
      );
    expect(toggles()).toEqual([
      '▾Plan true',
      '▾Target true',
      '▾Orbit true',
      '▸Alarms false',
      '▸Details false',
    ]);
    act(() => {
      useSettings.getState().setSectionOpen('ship.alarms', true);
      useSettings.getState().setSectionOpen('ship.details', true);
    });
    expect([...document.querySelectorAll('h5')].map((e) => e.textContent)).toEqual([
      'Upcoming events',
      'Modules',
      'Mass and propellant',
      'Engines',
    ]);
    expect(screen.getByRole('meter', { name: 'Mass' })).toBeTruthy();
    expect(screen.getByRole('meter', { name: 'Volume' })).toBeTruthy();
    expect(screen.getAllByText(/× .*\(chemical\)/)).toHaveLength(2);
  });

  it('shows Stack only for a stack member, closed, with its count', () => {
    const id = spawnPartner('Wren');
    expect(useWorld.getState().dockWith('ship-1', { kind: 'ship', id }).ok).toBe(true);
    render(<ShipInspector id="ship-1" />);
    const stack = screen.getByRole('region', { name: 'Stack' });
    expect(within(stack).getByRole('button', { name: 'Stack' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
    expect(within(stack).getByLabelText('Stack: 2')).toBeTruthy();
  });

  it('badges a closed section: the plan over budget, the alarm count (S10-27)', () => {
    act(() => {
      const s = useWorld.getState();
      const t = s.world.clock.t;
      const n = s.addNode('ship-1', { t: t + 600, dv: { prograde: 50, normal: 0, radial: 0 } });
      if (!n.ok) throw new Error(n.error);
      s.addAlarm({
        scope: { kind: 'ship', shipId: 'ship-1' },
        trigger: { kind: 'event-type', type: 'node' },
        leadTime: 60,
      });
      useSettings.getState().setSectionOpen('ship.plan', false);
    });
    render(<ShipInspector id="ship-1" />);
    const plan = screen.getByRole('region', { name: 'Plan' });
    expect(within(plan).getByLabelText('Plan: 1')).toBeTruthy();
    expect(within(plan).getByRole('img', { name: 'Plan over budget' }).textContent).toBe('⚠');
    expect(within(plan).queryByRole('list', { name: 'Nodes' })).toBeNull();
    const alarms = screen.getByRole('region', { name: 'Alarms' });
    expect(within(alarms).getByLabelText('Alarms: 1')).toBeTruthy();
  });

  it('moves the ship to a fleet with the Fleet select', async () => {
    const user = userEvent.setup();
    act(() => void useWorld.getState().createFleet('Survey'));
    render(<ShipInspector id="ship-1" />);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Fleet' }), 'Survey');
    expect(useWorld.getState().world.ships['ship-1']!.fleetId).toBe('fleet-1');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Fleet' }), 'Unassigned');
    expect(useWorld.getState().world.ships['ship-1']!.fleetId).toBeNull();
  });

  it('flies the ship from its header', async () => {
    const user = userEvent.setup();
    render(<ShipInspector id="ship-2" />);
    await user.click(screen.getByRole('button', { name: 'Fly (A)' }));
    expect(useView.getState().activeShipId).toBe('ship-2');
    expect(screen.getByRole('button', { name: '★ Tern' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});

describe('ShipInspector in preview (S7-9, S7-10)', () => {
  it('marks the time-dependent sections, not the static ones', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useWorld.getState().setTarget('ship-1', { kind: 'body', id: 'moon' });
      useView.getState().startPreview(useWorld.getState().world.clock.t + 3 * 86_400, true);
    });
    act(() => useSettings.getState().setSectionOpen('ship.details', true));
    render(<ShipInspector id="ship-1" />);
    const chipped = [...document.querySelectorAll('h4, h5')]
      .filter((h) => h.querySelector('[aria-label="Previewed"]'))
      .map((h) => (h.tagName === 'H4' ? h.firstChild?.lastChild : h.firstChild)?.textContent);
    expect(chipped).toEqual(['Target', 'Orbit', 'Upcoming events', 'Mass and propellant']);
    expect(screen.getAllByLabelText('Previewed')[0]!.textContent).toBe('PREVIEW · T+3 d 00 h');
    act(() => useView.getState().endPreview());
    expect(screen.queryAllByLabelText('Previewed')).toHaveLength(0);
  });
});
