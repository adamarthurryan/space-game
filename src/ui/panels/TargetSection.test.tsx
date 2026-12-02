// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { BodyInspector } from './BodyInspector';
import { ShipInspector } from './ShipInspector';
import { resetStores, spawnPartner } from './testStores';

beforeEach(resetStores);
afterEach(cleanup);

const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('targets in the inspectors (S7-4, S7-6, S7-8)', () => {
  it('Set as target from the body inspector, then the Target section', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'body', id: 'moon' });
    });
    render(<BodyInspector />);
    fireEvent.click(screen.getByRole('button', { name: 'Set as target' }));
    expect(useWorld.getState().world.ships['ship-1']!.target).toEqual({ kind: 'body', id: 'moon' });
    expect(screen.getByText(/Target of ★ Kestrel/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear target' })).toBeTruthy();
    cleanup();
    render(<ShipInspector id="ship-1" />);
    expect(screen.getByText('◎ Moon')).toBeTruthy();
    const target = within(screen.getByLabelText('Target'));
    expect(target.getByText('Distance').nextElementSibling?.textContent).toMatch(/ km$/);
    expect(row('Relative speed')).toMatch(/km\/s(, (closing|separating))?$/);
    expect(screen.queryByText('Phase angle')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear target' }));
    expect(useWorld.getState().world.ships['ship-1']!.target).toBeNull();
    expect(screen.getByText(/No target/)).toBeTruthy();
  });

  it('is disabled without an active ship, and read-only for other ships', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'moon' }));
    render(<BodyInspector />);
    expect(
      (screen.getByRole('button', { name: 'Set as target' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    cleanup();
    act(() => {
      useWorld.getState().setTarget('ship-2', { kind: 'body', id: 'moon' });
      useView.getState().activate('ship-1');
    });
    render(<ShipInspector id="ship-2" />);
    expect(screen.getByText('◎ Moon')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear target' })).toBeNull();
  });
});

describe('rendezvous in the Target section (S9-20)', () => {
  it('approach lines, In rendezvous with Dock, the toggle and Frame pair', () => {
    const id = spawnPartner('Wren');
    act(() => {
      useView.getState().activate('ship-1');
      useWorld.getState().setTarget('ship-1', { kind: 'ship', id });
    });
    render(<ShipInspector id="ship-1" />);
    const target = within(screen.getByLabelText('Target'));
    expect(target.getByText('Next approach').nextElementSibling?.textContent).toMatch(
      /^0\.\d m · 0\.50 m\/s · in .+ · ✓ Rendezvous$/,
    );
    expect(target.getByText('In rendezvous')).toBeTruthy();
    const toggle = screen.getByRole('checkbox', { name: 'Dock on rendezvous' }) as HTMLInputElement;
    expect(toggle.disabled).toBe(false);
    fireEvent.click(toggle);
    expect(useWorld.getState().world.ships['ship-1']!.dockArmed).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Frame pair' }));
    expect(useView.getState()).toMatchObject({ focus: { kind: 'ship', id: 'ship-1' } });
    expect(useView.getState().focusDistance).toBeGreaterThan(0);
    fireEvent.click(target.getByRole('button', { name: 'Dock' }));
    const w = useWorld.getState().world;
    expect(w.ships[id]!.dockedTo).toBe('ship-1');
    // Docked with its target: the target is cleared.
    expect(w.ships['ship-1']!.target).toBeNull();
  });

  it('the toggle is disabled with a reason for a major body, and Dock with ★ in an inspector', () => {
    const id = spawnPartner('Wren');
    act(() => {
      useView.getState().activate('ship-1');
      useWorld.getState().setTarget('ship-1', { kind: 'body', id: 'moon' });
    });
    render(<ShipInspector id="ship-1" />);
    const toggle = screen.getByRole('checkbox', { name: 'Dock on rendezvous' }) as HTMLInputElement;
    expect(toggle.disabled).toBe(true);
    expect(toggle.closest('label')!.title).toBe(
      "Moon is not a ship or a minor body: it can't be docked with",
    );
    cleanup();
    // Not Kestrel's target: no Dock with ★, though in rendezvous on its path (S10-30).
    render(<ShipInspector id={id} />);
    expect(screen.queryByRole('button', { name: 'Dock with ★ Kestrel' })).toBeNull();
    act(() => {
      useWorld.getState().setTarget('ship-1', { kind: 'ship', id });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Dock with ★ Kestrel' }));
    expect(useWorld.getState().world.ships[id]!.dockedTo).toBe('ship-1');
  });
});
