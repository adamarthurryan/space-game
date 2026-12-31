// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS } from '../../store/mapFilters';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { LeftSidebar } from '../layout/LeftSidebar';
import { resetStores } from '../panels/testStores';

beforeEach(resetStores);
afterEach(cleanup);

const open = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByText(/^Filters/));
const treeNames = () =>
  within(screen.getByRole('tree', { name: 'System' }))
    .getAllByRole('treeitem')
    .map((t) => t.getAttribute('aria-label'));

describe('FiltersPanel (S6-26, S6-28)', () => {
  it('writes the layer and category toggles, and resets', async () => {
    const user = userEvent.setup();
    render(<LeftSidebar />);
    await open(user);
    await user.click(screen.getByLabelText('SOI spheres'));
    // The comets' orbits share the asteroids' layer, under its old key (S14-25).
    await user.click(screen.getByLabelText('Asteroid and comet orbits'));
    // What a player sees follows from cameras: hiding the clouds is a developer setting (sprint 16d's closing look).
    expect(screen.queryByLabelText('Clouds')).toBeNull();
    await user.click(screen.getByLabelText('Moons'));
    await user.selectOptions(screen.getByLabelText('Trajectories'), 'Active ship');
    const f = useView.getState().filters;
    expect(f.layers).toMatchObject({
      soiSpheres: true,
      asteroidOrbits: true,
      trajectories: 'active',
    });
    expect(f.hidden).toEqual({ moon: true });
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(useView.getState().filters).toEqual(DEFAULT_FILTERS);
  });

  it('a search narrows the System tree, ancestors kept and expanded; Enter focuses', async () => {
    const user = userEvent.setup();
    render(<LeftSidebar />);
    await open(user);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'ganymede');
    // Earth stays: it is the focus (S6-28).
    expect(treeNames()).toEqual(['Sun', 'Earth', 'Jupiter', 'Ganymede']);
    await user.keyboard('{Enter}');
    expect(useView.getState().focus).toEqual({ kind: 'body', id: 'ganymede' });
  });

  it('a search narrows the Fleets tab too', async () => {
    const user = userEvent.setup();
    act(() => useView.getState().setLeftTab('fleets'));
    render(<LeftSidebar />);
    await open(user);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'tern');
    const names = within(screen.getByRole('listbox', { name: 'Ships' }))
      .getAllByRole('option')
      .map((o) => o.getAttribute('aria-label'));
    expect(names).toEqual(['Tern']);
  });

  it('lists a toggle per fleet under Ships', async () => {
    const user = userEvent.setup();
    act(() => void useWorld.getState().createFleet('Haulers'));
    render(<LeftSidebar />);
    await open(user);
    await user.click(screen.getByLabelText('Haulers'));
    expect(useView.getState().filters.hidden).toEqual({ 'fleet-1': true });
    await user.click(screen.getByLabelText('Ships'));
    expect((screen.getByLabelText('Unassigned') as HTMLInputElement).disabled).toBe(true);
  });
});
