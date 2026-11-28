// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores } from '../panels/testStores';
import { ShowMenu } from './ShowMenu';

beforeEach(resetStores);
afterEach(cleanup);

describe('Show ▾ (S6-25)', () => {
  it('lists the active ship, the selection, each fleet and all ships', async () => {
    const user = userEvent.setup();
    act(() => {
      useWorld.getState().createFleet('Haulers');
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'ship', id: 'ship-2' });
    });
    render(<ShowMenu />);
    await user.click(screen.getByRole('button', { name: 'Show: ★ Kestrel ▾' }));
    const items = screen.getAllByRole('menuitemradio').map((i) => i.textContent);
    expect(items).toEqual(['Active ship', 'Selection (Tern)', 'Haulers', 'All ships']);
    await user.click(screen.getByRole('menuitemradio', { name: 'Haulers' }));
    expect(useView.getState().show).toEqual({ kind: 'fleet', id: 'fleet-1' });
    expect(screen.getByRole('button', { name: 'Show: Haulers ▾' })).toBeTruthy();
  });
});
