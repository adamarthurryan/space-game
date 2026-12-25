// @vitest-environment jsdom
/**
 * The app in a world with no Earth (sprint 13's risk; S13-28 in planning/sprint-13.md): a new
 * generated game starts with the stand-in active and its planet in view; the System tree, the
 * Fleets tab, the timeline and the spawn form work.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScenario, generatedParams } from '../../../generation/scenarios/scenario';
import { STAND_IN_NAME } from '../../../generation/scenarios/generatedScenario';
import { getBody } from '../../../model/system/body';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores } from '../panels/testStores';
import { AppShell } from './AppShell';

vi.mock('../../render/Scene', () => ({
  Scene: () => <div data-testid="scene-stub" />,
}));

const PARAMS = generatedParams('7');

beforeEach(() => {
  resetStores();
  useWorld.getState().replaceWorld(createScenario(PARAMS), { seed: 0, params: PARAMS }, null);
});
afterEach(cleanup);

/** The stand-in's planet. */
const planet = () => {
  const w = useWorld.getState().world;
  return getBody(w.system, w.ships['ship-1']!.orbit.parentId);
};

describe('a world with no Earth', () => {
  it('starts with the stand-in active and its planet in view (S13-28)', () => {
    const v = useView.getState();
    expect(useWorld.getState().world.system.bodies['earth']).toBeUndefined();
    expect(v.activeShipId).toBe('ship-1');
    expect(v.focus).toEqual({ kind: 'body', id: planet().id });
    expect(v.frame).toEqual({ kind: 'body', id: planet().id });
    expect(v.inspectorTab).toBe('active');
    expect(v.expanded[useWorld.getState().world.system.rootId]).toBe(true);
  });

  it('shows the star in the title, and it and its planets in the System tree', () => {
    render(<AppShell />);
    const star = getBody(useWorld.getState().world.system, useWorld.getState().world.system.rootId);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(star.name);
    const panel = within(screen.getByRole('navigation', { name: 'Sidebar' })).getByRole('tabpanel');
    const w = useWorld.getState().world;
    expect(
      within(panel).getByRole('treeitem', { name: getBody(w.system, w.system.rootId).name }),
    ).toBeTruthy();
    expect(within(panel).getByRole('treeitem', { name: planet().name })).toBeTruthy();
  });

  it('shows the stand-in in the Fleets tab and the ★ tab, and runs the timeline', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    await user.click(screen.getByRole('tab', { name: 'Fleets' }));
    const panel = within(screen.getByRole('navigation', { name: 'Sidebar' })).getByRole('tabpanel');
    expect(within(panel).getByRole('option', { name: STAND_IN_NAME })).toBeTruthy();
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    expect(within(inspector).getByRole('tab', { name: `★ ${STAND_IN_NAME}` })).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
    // The world advances under the timeline without errors.
    act(() => {
      useWorld.getState().warpToTime(useWorld.getState().world.clock.t + 3600);
    });
  });

  it('opens the spawn form at the stand-in planet, with the Earth presets refused', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    await user.click(screen.getByRole('tab', { name: 'Fleets' }));
    await user.click(screen.getByRole('button', { name: 'Spawn ship…' }));
    const form = within(screen.getByRole('form', { name: 'Spawn ship' }));
    expect((form.getByLabelText('Parent') as HTMLSelectElement).value).toBe(planet().id);
    const leo = form.getByRole('option', { name: 'LEO (400 km)' }) as HTMLOptionElement;
    expect(leo.disabled).toBe(true);
    expect(leo.title).toBe('Needs Earth');
    const alt = Number((form.getByLabelText('Periapsis alt. (km)') as HTMLInputElement).value);
    expect(alt).toBeGreaterThan(planet().atmosphereHeight);
    await user.click(form.getByRole('button', { name: 'Spawn' }));
    const ships = Object.values(useWorld.getState().world.ships);
    expect(ships).toHaveLength(2);
    expect(ships[1]!.orbit.parentId).toBe(planet().id);
    expect(
      useWorld.getState().world.derived.trajectories[ships[1]!.id]!.segments[0]!.endEvent,
    ).not.toBe('impact');
  });
});
