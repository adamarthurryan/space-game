// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { ShipInspector } from './ShipInspector';
import { StackSection } from './StackSection';
import { resetStores, spawnPartner } from './testStores';

beforeEach(resetStores);
afterEach(cleanup);

function docked(): string {
  const id = spawnPartner('Wren');
  expect(useWorld.getState().dockWith('ship-1', { kind: 'ship', id }).ok).toBe(true);
  return id;
}

describe('the Stack section (S9-22)', () => {
  it('nothing for a ship alone', () => {
    render(<StackSection shipId="ship-1" />);
    expect(screen.queryByRole('region', { name: 'Stack' })).toBeNull();
  });

  it('lists the members, the totals, and Undock for the active ship only', () => {
    const id = docked();
    act(() => useView.getState().activate('ship-1'));
    // Closed by default (S10-27): open it.
    act(() => useSettings.getState().setSectionOpen('ship.stack', true));
    render(<StackSection shipId={id} />);
    const list = within(screen.getByRole('list', { name: 'Stack members' }));
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '★ Kestrel · flies the stack',
      'Wren',
    ]);
    expect(screen.getByText('Stack Δv').nextElementSibling?.textContent).toMatch(/s$/);
    expect(screen.getByText('Total mass').nextElementSibling?.textContent).toMatch(/ t$/);
    const undock = screen.getByRole('button', { name: 'Undock' }) as HTMLButtonElement;
    expect(undock.disabled).toBe(true);
    expect(screen.getByText('Fly Wren to undock')).toBeTruthy();
    act(() => useView.getState().activate(id));
    fireEvent.click(screen.getByRole('button', { name: 'Undock' }));
    const w = useWorld.getState().world;
    expect(w.ships[id]!.status).toBe('coasting');
    expect(screen.queryByRole('region', { name: 'Stack' })).toBeNull();
  });

  it("a member's Plan section says it is docked", () => {
    const id = docked();
    render(<ShipInspector id={id} />);
    expect(screen.getByText('Docked to Kestrel: undock to plan')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Stack' })).toBeTruthy();
  });
});
