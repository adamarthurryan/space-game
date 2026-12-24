// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SETTINGS_KEY, useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { BodyInspector } from '../panels/BodyInspector';
import { FleetInspector } from '../panels/FleetInspector';
import { ShipInspector } from '../panels/ShipInspector';
import { resetStores } from '../panels/testStores';
import { Section } from './Section';

/** Test 22 of planning/sprint-10.md (S10-27): the accordion inspector. */

beforeEach(() => {
  resetStores();
  localStorage.clear();
});
afterEach(cleanup);

const toggle = (name: string) => screen.getByRole('button', { name });

function Demo(props: { reveal?: string | null; defaultOpen?: boolean; previewT?: number | null }) {
  return (
    <Section
      id="test.demo"
      title="Demo"
      defaultOpen={props.defaultOpen ?? false}
      reveal={props.reveal ?? null}
      previewT={props.previewT ?? null}
      now={0}
      badge={{ count: 3, warning: 'Plan over budget' }}
      actions={<button type="button">Act</button>}
    >
      <p>Body text</p>
    </Section>
  );
}

describe('Section (S10-27)', () => {
  it('toggles with its heading button, with ▸ / ▾ and aria-expanded', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByRole('heading', { name: 'Demo' })).toBeTruthy();
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    expect(toggle('Demo').textContent).toBe('▸Demo');
    expect(screen.queryByText('Body text')).toBeNull();
    await user.click(toggle('Demo'));
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    expect(toggle('Demo').textContent).toBe('▾Demo');
    expect(screen.getByText('Body text')).toBeTruthy();
    expect(document.getElementById(toggle('Demo').getAttribute('aria-controls')!)).toBeTruthy();
    await user.click(toggle('Demo'));
    expect(screen.queryByText('Body text')).toBeNull();
  });

  it('keeps its badge visible while closed; its actions show only while open', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByLabelText('Demo: 3').textContent).toBe('3');
    expect(screen.getByRole('img', { name: 'Plan over budget' }).textContent).toBe('⚠');
    expect(screen.queryByRole('button', { name: 'Act' })).toBeNull();
    await user.click(toggle('Demo'));
    expect(screen.getByRole('button', { name: 'Act' })).toBeTruthy();
    expect(screen.getByLabelText('Demo: 3')).toBeTruthy();
  });

  it('shows the PREVIEW chip in its heading', () => {
    render(<Demo previewT={3 * 86_400} />);
    expect(screen.getByLabelText('Previewed').textContent).toBe('PREVIEW · T+3 d 00 h');
  });

  it('remembers its state across remounts and in the stored settings', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Demo defaultOpen />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    await user.click(toggle('Demo'));
    unmount();
    render(<Demo defaultOpen />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).sections).toEqual({
      'test.demo': false,
    });
  });

  it('opens on a new reveal value, and can be closed again', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Demo reveal={null} />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    rerender(<Demo reveal="node:1" />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    expect(useSettings.getState().sections['test.demo']).toBe(true);
    await user.click(toggle('Demo'));
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    rerender(<Demo reveal="node:2" />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('the inspectors in sections (S10-27)', () => {
  it("opens the ship inspector's Plan, Target and Orbit by default", () => {
    render(<ShipInspector id="ship-1" />);
    const open = ['Plan', 'Target', 'Orbit', 'Alarms', 'Details'].map((n) =>
      toggle(n).getAttribute('aria-expanded'),
    );
    expect(open).toEqual(['true', 'true', 'true', 'false', 'false']);
    // The header stays open, outside the sections.
    expect(screen.getByRole('button', { name: 'Fly (A)' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Fleet' })).toBeTruthy();
  });

  it('opens the Plan section for a selected node, and for N', () => {
    act(() => {
      useSettings.getState().setSectionOpen('ship.plan', false);
      useView.getState().activate('ship-1');
    });
    render(<ShipInspector id="ship-1" />);
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('false');
    act(() => {
      const r = useWorld.getState().addNodeAt('ship-1', { t: 600 });
      if (!r.ok) throw new Error(r.error);
      useView.getState().select({ kind: 'node', shipId: 'ship-1', id: r.value });
    });
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Node editor' })).toBeTruthy();
    act(() => useSettings.getState().setSectionOpen('ship.plan', false));
    act(() => useView.getState().requestAddNodeMenu('ship-1'));
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'Add node' })).toBeTruthy();
  });

  it('shares a section state between ships, by section ID', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ShipInspector id="ship-1" />);
    await user.click(toggle('Orbit'));
    unmount();
    render(<ShipInspector id="ship-2" />);
    expect(toggle('Orbit').getAttribute('aria-expanded')).toBe('false');
  });

  it('puts the body inspector in sections, open by default', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'mars' }));
    render(<BodyInspector />);
    for (const n of ['Physical', 'Orbit', 'Sphere of influence']) {
      expect(toggle(n).getAttribute('aria-expanded')).toBe('true');
    }
    expect(screen.getByRole('button', { name: 'Focus' })).toBeTruthy();
  });

  it('puts the fleet inspector in sections, with counts', () => {
    act(() => {
      const s = useWorld.getState();
      const r = s.createFleet('Survey');
      if (!r.ok) throw new Error(r.error);
      s.assignShip('ship-1', r.value);
      s.assignShip('ship-2', r.value);
    });
    render(<FleetInspector id="fleet-1" />);
    const ships = screen.getByRole('region', { name: 'Ships' });
    expect(within(ships).getByLabelText('Ships: 2')).toBeTruthy();
    expect(toggle('Ships').getAttribute('aria-expanded')).toBe('true');
    expect(toggle('Alarms').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Delete fleet…' })).toBeTruthy();
  });
});
