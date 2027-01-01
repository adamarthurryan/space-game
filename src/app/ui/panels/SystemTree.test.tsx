// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createScenario, generatedParams } from '../../../generation/scenarios/scenario';
import { findSystem } from '../../../generation/systems/findSystem';
import type { BodyClass } from '../../../model/system/body';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { SystemTree } from './SystemTree';
import { resetStores } from './testStores';

const initialView = useView.getState();
beforeEach(() => useView.setState(initialView, true));
afterEach(cleanup);

// DOM queries rather than role queries: with 500 asteroid rows, role queries take seconds.
const item = (name: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(
    `[role="treeitem"][aria-label="${name.replace(/"/g, '\\"')}"]`,
  );
  if (!el) throw new Error(`no tree item ${name}`);
  return el;
};
const childNames = (name: string) => {
  const row = item(name);
  const level = String(Number(row.getAttribute('aria-level')) + 1);
  return [...row.querySelectorAll(`[role="group"] [role="treeitem"][aria-level="${level}"]`)].map(
    (el) => el.getAttribute('aria-label'),
  );
};

describe('SystemTree', () => {
  it('shows the Sun, expanded, its ten children and the Asteroids group, collapsed', () => {
    render(<SystemTree />);
    expect(item('Sun').getAttribute('aria-expanded')).toBe('true');
    expect(childNames('Sun')).toEqual([
      'Mercury',
      'Venus',
      'Earth',
      'Mars',
      'Ceres',
      'Jupiter',
      'Saturn',
      'Uranus',
      'Neptune',
      'Pluto',
      'Asteroids (499)',
    ]);
    expect(item('Asteroids (499)').getAttribute('aria-expanded')).toBe('false');
    // Collapsed, the 499 asteroids have no rows (S10-16).
    expect(screen.getAllByRole('treeitem').length).toBeLessThan(20);
    expect(screen.queryByRole('treeitem', { name: 'Interamnia' })).toBeNull();
    expect(item('Jupiter').getAttribute('aria-expanded')).toBe('false');
    expect(item('Mercury').getAttribute('aria-expanded')).toBeNull();
  });

  it('expanding Jupiter shows its four moons in order of a', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    await user.click(within(item('Jupiter')).getByText('▸'));
    expect(childNames('Jupiter')).toEqual(['Io', 'Europa', 'Ganymede', 'Callisto']);
  });

  it('click selects, double-click focuses', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    await user.click(within(item('Mars')).getByText('Mars'));
    expect(useView.getState().selected).toEqual({ kind: 'body', id: 'mars' });
    expect(item('Mars').getAttribute('aria-selected')).toBe('true');
    const seq = useView.getState().focusSeq;
    await user.dblClick(within(item('Mars')).getByText('Mars'));
    expect(useView.getState().focusSeq).toBeGreaterThan(seq);
    expect(useView.getState().focus).toEqual({ kind: 'body', id: 'mars' });
  });

  it('moves with the keyboard: Down/Up, Right expands, Left collapses and goes to the parent, Enter focuses', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    await user.click(within(item('Earth')).getByText('Earth'));
    item('Earth').focus();

    await user.keyboard('{ArrowDown}');
    expect(useView.getState().selected?.id).toBe('mars');
    expect(document.activeElement).toBe(item('Mars'));
    await user.keyboard('{ArrowUp}');
    expect(useView.getState().selected?.id).toBe('earth');

    await user.keyboard('{ArrowRight}');
    expect(item('Earth').getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{ArrowRight}');
    expect(useView.getState().selected?.id).toBe('moon');

    await user.keyboard('{ArrowLeft}');
    expect(useView.getState().selected?.id).toBe('earth');
    await user.keyboard('{ArrowLeft}');
    expect(item('Earth').getAttribute('aria-expanded')).toBe('false');

    await user.keyboard('{Enter}');
    expect(useView.getState().focus).toEqual({ kind: 'body', id: 'earth' });
  });

  it('marks minor bodies', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    await user.click(within(item('Mars')).getByText('▸'));
    expect(within(item('Phobos')).getByText('minor')).toBeTruthy();
    expect(within(item('Mars')).queryAllByText('minor')).toHaveLength(2); // Phobos and Deimos
  });

  it('reveals a body selected from the map', () => {
    render(<SystemTree />);
    expect(screen.queryByRole('treeitem', { name: 'Titan' })).toBeNull();
    useView.getState().select({ kind: 'body', id: 'titan' });
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        expect(item('Saturn').getAttribute('aria-expanded')).toBe('true');
        expect(item('Titan').getAttribute('aria-selected')).toBe('true');
        expect(item('Titan').tabIndex).toBe(0);
        resolve();
      }),
    );
  });

  it('groups the asteroids under the Sun, sorted by a; selecting one reveals it (S8-22)', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    await user.click(within(item('Asteroids (499)')).getByText('Asteroids'));
    const names = childNames('Asteroids (499)');
    expect(names).toHaveLength(499);
    expect(names.slice(0, 2)).toEqual(['1998 TU3', '1999 HF1']);
    expect(names.at(-1)).toBe('Chiron');
    expect(names).toContain('52 Europa');
    expect(names).toContain('85 Io');
    // Collapsed again, then selected from the map: the group expands to show it.
    await user.click(within(item('Asteroids (499)')).getByText('Asteroids'));
    useView.getState().select({ kind: 'body', id: 'bennu' });
    expect(await screen.findByRole('treeitem', { name: 'Bennu' })).toBeTruthy();
    expect(item('Asteroids (499)').getAttribute('aria-expanded')).toBe('true');
  });

  it('with 500 asteroids, search narrows the group to its matches (S10-16)', () => {
    useView.getState().setSearch('patroc');
    render(<SystemTree />);
    const rows = screen.getAllByRole('treeitem').map((el) => el.getAttribute('aria-label'));
    expect(rows).toContain('Patroclus');
    expect(rows.length).toBeLessThan(5);
  });
});

describe('SystemTree in a generated system (S14-25)', () => {
  const { seed } = findSystem(
    'two comets and two asteroids',
    ({
      record: {
        summary: { counts },
      },
    }) => counts.comets > 1 && counts.asteroids > 1,
  );
  const PARAMS = generatedParams(seed);
  beforeEach(() => {
    resetStores();
    useWorld.getState().replaceWorld(createScenario(PARAMS), { seed: 0, params: PARAMS }, null);
  });
  afterEach(resetStores);

  /** The star's children of a class, by distance. */
  const ofClass = (cls: BodyClass) => {
    const { bodies, rootId } = useWorld.getState().world.system;
    return bodies[rootId]!.childIds.map((id) => bodies[id]!).filter((b) => b.class === cls);
  };
  const star = () => useWorld.getState().world.system.bodies['gen-star']!.name;

  it('groups the comets beside the asteroids, both collapsed, after the planets', () => {
    render(<SystemTree />);
    const comets = ofClass('comet').length;
    const asteroids = ofClass('asteroid').length;
    expect(Math.min(comets, asteroids)).toBeGreaterThan(1);
    const names = childNames(star());
    expect(names.slice(-2)).toEqual([`Asteroids (${asteroids})`, `Comets (${comets})`]);
    expect(names).toHaveLength(2 + ofClass('planet').length + ofClass('dwarf-planet').length);
    expect(item(`Comets (${comets})`).getAttribute('aria-expanded')).toBe('false');
  });

  it('moves through the Comets group with the keyboard, selecting comets but not the group', async () => {
    const user = userEvent.setup();
    render(<SystemTree />);
    const comets = ofClass('comet');
    const group = `Comets (${comets.length})`;
    item(star()).focus();
    await user.click(within(item(group)).getByText('Comets'));
    expect(item(group).getAttribute('aria-expanded')).toBe('true');
    expect(childNames(group)).toEqual(comets.map((b) => b.name));
    item(group).focus();
    await user.keyboard('{ArrowRight}');
    expect(useView.getState().selected?.id).toBe(comets[0]!.id);
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(item(group));
    expect(useView.getState().selected?.id).toBe(comets[0]!.id);
    await user.keyboard('{Enter}');
    expect(item(group).getAttribute('aria-expanded')).toBe('false');
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(item(`Asteroids (${ofClass('asteroid').length})`));
  });

  it('reveals a comet selected from the map, and only its group', async () => {
    render(<SystemTree />);
    const comet = ofClass('comet').at(-1)!;
    act(() => useView.getState().select({ kind: 'body', id: comet.id }));
    expect(item(comet.name).getAttribute('aria-selected')).toBe('true');
    expect(item(`Asteroids (${ofClass('asteroid').length})`).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('search finds comets, and the Comets filter removes the group', () => {
    useView.getState().setSearch('C-1');
    const { unmount } = render(<SystemTree />);
    expect(item(`${star()} C-1`)).toBeTruthy();
    expect(document.querySelector('[data-group="asteroids"]')).toBeNull();
    unmount();
    useView.getState().setSearch('');
    useView.getState().setCategory('comet', false);
    render(<SystemTree />);
    expect(document.querySelector('[data-group="comets"]')).toBeNull();
    expect(document.querySelector('[data-group="asteroids"]')).toBeTruthy();
  });
});
