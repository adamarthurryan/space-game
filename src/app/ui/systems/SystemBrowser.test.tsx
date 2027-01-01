// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHORTLIST } from '../../../foundation/content/shortlist';
import { createSandboxWorld, SANDBOX_PARAMS } from '../../../generation/scenarios/scenario';
import { findSystem } from '../../../generation/systems/findSystem';
import { seedsOf, systemRows } from '../../../generation/systems/stats';
import { memoryBackend } from '../../store/saveDb';
import { setSaveBackend } from '../../store/saves';
import { useSystemBrowser } from '../../store/systemBrowser';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { GameMenu } from '../menu/GameMenu';
import { holdsLacks, materialsText } from '../panels/depositText';
import { Toast } from '../menu/Toast';

const initialView = useView.getState();
const initialBrowser = useSystemBrowser.getState();
const ROWS = systemRows(seedsOf({ prefix: 'seed-', from: 1, count: 60 }));

beforeEach(() => {
  useView.setState(initialView, true);
  useSystemBrowser.setState(initialBrowser, true);
  useWorld.setState({
    world: createSandboxWorld(),
    version: 0,
    scenario: { seed: 0, params: SANDBOX_PARAMS },
  });
  setSaveBackend(memoryBackend());
});
afterEach(() => {
  useSystemBrowser.getState().cancel();
  cleanup();
});

/** The menu, on the browser's page. */
async function openBrowser(withRows = true) {
  const user = userEvent.setup();
  if (withRows) useSystemBrowser.setState({ rows: ROWS });
  render(
    <>
      <GameMenu />
      <Toast />
    </>,
  );
  act(() => useView.getState().openMenu());
  await user.click(screen.getByRole('button', { name: 'System browser…' }));
  return user;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const grid = () => screen.getByRole('grid', { name: 'Systems' });
/** The seeds of the rows drawn, from the top. */
const listed = () =>
  within(grid())
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.firstElementChild!.textContent);
const count = () =>
  within(screen.getByRole('group', { name: 'Filters' })).getByRole('status').textContent;
const rowOfSeed = (seed: string) =>
  within(grid())
    .getAllByRole('row')
    .find((r) => r.firstElementChild!.textContent === seed)!;

describe('the system browser (S14-28 to S14-37)', () => {
  it('opens from the game menu; Esc goes back, to the button that opened it', async () => {
    const user = await openBrowser(false);
    expect(screen.getByRole('region', { name: 'System browser' })).toBeTruthy();
    expect(screen.queryByRole('grid')).toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'System browser' })).toBeNull();
    expect(document.activeElement).toBe(button('System browser…'));
  });

  it('makes the range as a job, with progress', async () => {
    const user = await openBrowser(false);
    const many = screen.getByLabelText('How many');
    await user.clear(many);
    expect(screen.getByRole('alert').textContent).toBe(
      'The count must be a whole number from 1 to 1000',
    );
    expect(button('Make systems').getAttribute('aria-disabled')).toBe('true');
    await user.type(many, '25');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(button('Make systems'));
    expect(screen.getByRole('progressbar', { name: 'Making systems' })).toBeTruthy();
    await screen.findByRole('grid');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(count()).toBe('25 of 25');
    expect(listed()[0]).toBe('seed-1');
  });

  it('Cancel stops the job and gives the focus back', async () => {
    const user = await openBrowser(false);
    await user.clear(screen.getByLabelText('How many'));
    await user.type(screen.getByLabelText('How many'), '1000');
    fireEvent.click(button('Make systems'));
    const cancel = button('Cancel');
    cancel.focus();
    fireEvent.click(cancel);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(document.activeElement).toBe(button('Make systems'));
  });

  it('Shortlist lists the picked systems, and the detail pane says why each was picked', async () => {
    const user = await openBrowser(false);
    // A range that can't be made doesn't matter to it.
    await user.clear(screen.getByLabelText('How many'));
    button('Shortlist').focus();
    await user.click(button('Shortlist'));
    await screen.findByRole('grid');
    expect(count()).toBe(`${SHORTLIST.length} of ${SHORTLIST.length}`);
    expect(listed()).toEqual(SHORTLIST.map((s) => s.seed));
    expect(document.activeElement).toBe(button('Shortlist'));
    const { seed, reason } = SHORTLIST[2]!;
    expect(within(rowOfSeed(seed)).getByTitle(`${seed}: ${reason}`)).toBeTruthy();
    await user.click(rowOfSeed(seed));
    expect(screen.getByText(`Shortlisted: ${reason}.`)).toBeTruthy();
  });

  it('says nothing of a shortlist for other systems', async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-1'));
    expect(screen.queryByText(/^Shortlisted/)).toBeNull();
  });

  it('the dice picks a random start', async () => {
    const user = await openBrowser(false);
    await user.click(button('Random start'));
    expect(useSystemBrowser.getState().form.prefix).toMatch(/^\d+-$/);
  });

  it('draws only the rows in view', async () => {
    await openBrowser();
    expect(grid().getAttribute('aria-rowcount')).toBe('61');
    expect(listed().length).toBeLessThan(40);
    expect(listed()).not.toContain('seed-60');
    grid().scrollTop = 1e4;
    fireEvent.scroll(grid());
    // jsdom doesn't clamp the scroll: from past the end, nothing is in view.
    expect(within(grid()).getAllByRole('row')).toHaveLength(1);
    grid().scrollTop = 40 * 28;
    fireEvent.scroll(grid());
    expect(listed()).toContain('seed-60');
    expect(listed()).not.toContain('seed-1');
  });

  it('a header sorts, and again reverses', async () => {
    const user = await openBrowser();
    const moons = () => screen.getByRole('columnheader', { name: /^Moons/ });
    const values = () => listed().map((seed) => ROWS.find((r) => r.seed === seed)!.moons);
    await user.click(within(moons()).getByRole('button'));
    expect(moons().getAttribute('aria-sort')).toBe('ascending');
    expect(values()).toEqual([...values()].sort((p, q) => p - q));
    await user.click(within(moons()).getByRole('button'));
    expect(moons().getAttribute('aria-sort')).toBe('descending');
    expect(values()[0]).toBe(Math.max(...ROWS.map((r) => r.moons)));
  });

  it('filters, counts what is left, and resets; Esc empties the search first', async () => {
    const user = await openBrowser();
    const dwarfs = ROWS.filter((r) => r.starType === 'M').length;
    await user.click(button('M'));
    expect(button('M').getAttribute('aria-pressed')).toBe('false');
    expect(count()).toBe(`${60 - dwarfs} of 60`);
    await user.type(screen.getByLabelText('At least this many moons'), '99');
    expect(count()).toBe('0 of 60');
    expect(screen.getByText('None of the 60 systems passes the filters.')).toBeTruthy();
    await user.click(button('Reset'));
    expect(count()).toBe('60 of 60');
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'seed-17');
    expect(listed()).toEqual(['seed-17']);
    await user.keyboard('{Escape}');
    expect(count()).toBe('60 of 60');
    expect(screen.getByRole('region', { name: 'System browser' })).toBeTruthy();
  });

  it('filters by a surface ocean, a Hycean world and life, with the count (S15-39)', async () => {
    const user = await openBrowser();
    const oceans = ROWS.filter((r) => r.oceans > 0);
    const living = oceans.filter((r) => r.living > 0);
    expect(oceans.length).toBeGreaterThan(0);
    expect(oceans.length).toBeLessThan(60);
    await user.click(screen.getByLabelText('Has a surface ocean'));
    expect(count()).toBe(`${oceans.length} of 60`);
    expect(listed()).toEqual(oceans.slice(0, listed().length).map((r) => r.seed));
    await user.click(screen.getByLabelText('Has life'));
    expect(count()).toBe(`${living.length} of 60`);
    await user.click(button('Reset'));
    await user.click(screen.getByLabelText('Has a Hycean world'));
    expect(count()).toBe(`${ROWS.filter((r) => r.hycean > 0).length} of 60`);
    await user.click(button('Reset'));
    // The new columns: oceans, sub-Neptunes and life.
    for (const name of [/^Ocean/, /^Sub-N\./, /^Life/]) {
      expect(screen.getByRole('columnheader', { name })).toBeTruthy();
    }
  });

  it('names each row’s materials, sorts by rich, and filters by them (S16-28, S16-29)', async () => {
    const user = await openBrowser();
    const first = within(rowOfSeed('seed-1')).getByRole('img', { name: /^rich: |^lean: |^bulk: / });
    expect(first.getAttribute('aria-label')).toBe(materialsText(ROWS[0]!.materials));
    // Every cell outlined, and one filled per rich material.
    const paths = [...first.querySelectorAll('path')].map((p) => p.getAttribute('d') ?? '');
    expect(paths[0]!.match(/M/g)).toHaveLength(15);
    const richCells = Object.values(ROWS[0]!.materials).filter((g) => g === 'rich').length;
    expect(paths.at(-1)!.match(/M/g)).toHaveLength(richCells);
    // The key under the table says what the cells mean.
    const key = screen.getByRole('list', { name: 'Materials key' });
    expect(key.textContent).toBe('Materials:nonelean or bulkrich');
    await user.click(
      within(screen.getByRole('columnheader', { name: /^Materials/ })).getByRole('button'),
    );
    await user.click(
      within(screen.getByRole('columnheader', { name: /^Materials/ })).getByRole('button'),
    );
    const most = Math.max(...ROWS.map((r) => r.rich));
    expect(ROWS.find((r) => r.seed === listed()[0])!.rich).toBe(most);

    const rich = ROWS.filter((r) => r.materials['platinum-ore'] === 'rich');
    expect(rich.length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Has rich' }), 'platinum-ore');
    expect(count()).toBe(`${rich.length} of 60`);
    // Bulk materials never come rich, so they aren't offered.
    expect(
      within(screen.getByRole('combobox', { name: 'Has rich' })).queryByRole('option', {
        name: 'salts',
      }),
    ).toBeNull();
    await user.click(button('Reset'));
    const noUranium = ROWS.filter((r) => r.materials['uranium-ore'] === 'none');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Lacks' }), 'uranium-ore');
    expect(count()).toBe(`${noUranium.length} of 60`);
    await user.click(button('Reset'));
    expect((screen.getByRole('combobox', { name: 'Lacks' }) as HTMLSelectElement).value).toBe('');
    await user.click(screen.getByLabelText('Life ever'));
    expect(count()).toBe(`${ROWS.filter((r) => r.livedOnce > 0).length} of 60`);
  });

  it('filters by a body’s trait and by something going on now (sprint 16c)', async () => {
    const user = await openBrowser();
    const resonant = ROWS.filter((r) => (r.traits.resonant ?? 0) > 0);
    expect(resonant.length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Has a body with' }), 'resonant');
    expect(count()).toBe(`${resonant.length} of 60`);
    await user.click(button('Reset'));
    const going = ROWS.filter((r) => Object.keys(r.ongoing).length > 0);
    await user.click(screen.getByRole('checkbox', { name: 'Something going on now' }));
    expect(count()).toBe(`${going.length} of 60`);
    await user.click(button('Reset'));
    const plumes = ROWS.filter((r) => (r.ongoing.plumes ?? 0) > 0);
    expect(plumes.length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Going on now' }), 'plumes');
    expect(count()).toBe(`${plumes.length} of 60`);
  });

  it('filters by a companion, an evolved star and bright rings, and draws them (S16b-29)', async () => {
    // Rare ones come first: a binary with bright rings and both belts, and an evolved star.
    const full = findSystem(
      'a companion, bright rings and both belts',
      ({ record: { summary: s } }) =>
        s.star.companion && s.belts.length === 2 && s.rings.some((r) => r.kind === 'bright'),
    ).seed;
    const evolved = findSystem(
      'an evolved star',
      (g) => g.record.summary.star.late !== undefined,
    ).seed;
    const rare = [...new Set([full, evolved])];
    const rows = [...systemRows(rare), ...ROWS.filter((r) => !rare.includes(r.seed))];
    useSystemBrowser.setState({ rows });
    const user = await openBrowser(false);
    const checks = [
      ['Binary', (r: (typeof ROWS)[number]) => r.companion !== null],
      ['Evolved star', (r: (typeof ROWS)[number]) => r.starPhase !== 'main-sequence'],
      ['Bright rings', (r: (typeof ROWS)[number]) => r.brightRings > 0],
    ] as const;
    for (const [name, test] of checks) {
      const passing = rows.filter(test);
      expect(passing.length).toBeGreaterThan(0);
      await user.click(screen.getByRole('checkbox', { name }));
      expect(count()).toBe(`${passing.length} of ${rows.length}`);
      const row = rowOfSeed(passing[0]!.seed);
      const text = within(row)
        .getByRole('img', { name: /planets/i })
        .getAttribute('aria-label');
      expect(text).toMatch(
        {
          Binary: /Companion star/,
          'Evolved star': /^The star is a/,
          'Bright rings': /bright rings/,
        }[name],
      );
      await user.click(button('Reset'));
    }
    // The binary with bright rings and both belts, in full.
    const binary = rows.find((r) => r.seed === full)!;
    await user.click(rowOfSeed(full));
    const pane = screen.getByRole('region', { name: `System ${binary.name}` });
    expect(within(pane).getByText(`${binary.name} B`)).toBeTruthy();
    expect(within(pane).getByText(/^Bright \w+ rings, /)).toBeTruthy();
    const belts = within(within(pane).getByRole('list', { name: 'Belts' }));
    expect(belts.getAllByText(/largest radius/)).toHaveLength(binary.belts.length);
    // And what lies outside them (step 16e of sprint 16c).
    expect(belts.getByText(/^Drifters /)).toBeTruthy();
  });

  it('shows what the system holds and lacks, deposits per body, and the rest folded (S16-30)', async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-1'));
    const row = ROWS[0]!;
    const pane = screen.getByRole('region', { name: `System ${row.name}` });
    const holds = holdsLacks(row.materials);
    expect(within(pane).getByText(holds.holds)).toBeTruthy();
    expect(within(pane).getByText(holds.lacks)).toBeTruthy();
    expect(
      within(pane).getByText(`${row.mostOnOneBody.body}, ${row.mostOnOneBody.count} materials`),
    ).toBeTruthy();
    const lists = within(pane).getAllByRole('list', { name: /^Deposits of / });
    expect(lists.length).toBeGreaterThan(0);
    expect(within(lists[0]!).getAllByRole('listitem')[0]!.textContent).toMatch(
      /^(Rich |Lean )?[A-Z].* · .* · .* t, (small|medium|large|huge) · /,
    );
    const folded = within(pane).getByText("Small bodies' deposits", { selector: 'summary' });
    await user.click(folded);
    expect(
      within(within(pane).getByRole('list', { name: "Small bodies' deposits" })).getAllByRole(
        'listitem',
      ).length,
    ).toBeGreaterThan(0);
  });

  it("shows each planet's surface, air and temperature, and a History per body (S15-39)", async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-1'));
    const row = ROWS[0]!;
    const pane = screen.getByRole('region', { name: `System ${row.name}` });
    const planets = within(pane).getByRole('list', { name: 'Planets' });
    expect(within(planets).getAllByText(/ K( at 1 bar)?( · .*)?$/).length).toBeGreaterThanOrEqual(
      row.planets,
    );
    // Each planet's and large moon's character line (S16c-22).
    expect(
      within(planets).getAllByText(/^An? .*\b(planet|giant|sub-Neptune|moon)\b/).length,
    ).toBeGreaterThanOrEqual(row.planets + row.steppedMoons);
    const expanders = within(pane).getAllByText('History', { selector: 'summary' });
    // The star, each planet and each moon.
    expect(expanders).toHaveLength(1 + row.planets + row.moons);
    expect(within(pane).queryByRole('list', { name: `History of ${row.name}` })).toBeNull();
    await user.click(expanders[0]!);
    const star = within(pane).getByRole('list', { name: `History of ${row.name}` });
    expect(within(star).getByText(/^The cloud collapsed into a [MKGF] star/)).toBeTruthy();
    await user.click(expanders[1]!);
    expect(within(pane).getByText(/^A core formed at /)).toBeTruthy();
  });

  it('selects by click and by the keyboard, and shows the system in full', async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-1'));
    const row = ROWS[0]!;
    const pane = screen.getByRole('region', { name: `System ${row.name}` });
    expect(
      within(within(pane).getByRole('list', { name: 'Planets' })).getAllByText(
        new RegExp(`^${row.name} [IVX]+$`),
      ),
    ).toHaveLength(row.planets);
    expect(
      within(pane).getAllByText(/^Formed in a disk|^Captured|^Giant impact/, {
        selector: 'li > span',
        exact: false,
      }).length,
    ).toBe(row.moons);
    expect(within(pane).getByRole('list', { name: 'Largest small bodies' })).toBeTruthy();
    act(() => grid().focus());
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(useSystemBrowser.getState().selected).toBe('seed-3');
    expect(rowOfSeed('seed-3').getAttribute('aria-selected')).toBe('true');
    expect(grid().getAttribute('aria-activedescendant')).toBe(rowOfSeed('seed-3').id);
    await user.keyboard('{End}');
    expect(useSystemBrowser.getState().selected).toBe('seed-60');
    expect(listed()).toContain('seed-60');
  });

  it('Open on the map starts the game at once when nothing is unsaved, and closes the menu', async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-2'));
    await user.click(button('Open on the map'));
    await vi.waitFor(() => expect(useView.getState().menu).toBe(false));
    expect(useWorld.getState().scenario.params).toMatchObject({
      kind: 'generated',
      seed: 'seed-2',
    });
  });

  it('asks first with unsaved changes; Esc refuses, and what was there is still there after', async () => {
    const user = await openBrowser();
    act(() => void useWorld.getState().setWarpIndex(2));
    await user.click(button(/^Moons/));
    await user.click(button('K'));
    const seed = listed()[2]!;
    await user.click(rowOfSeed(seed));
    const before = useWorld.getState().world;
    await user.click(button('Open on the map'));
    const ask = () => screen.queryByRole('group', { name: 'Confirm new game' });
    expect(ask()!.textContent).toContain('Unsaved changes will be lost.');
    await user.keyboard('{Escape}');
    expect(ask()).toBeNull();
    expect(document.activeElement).toBe(button('Open on the map'));
    expect(useWorld.getState().world).toBe(before);
    await user.click(button('Open on the map'));
    await user.click(within(ask()!).getByRole('button', { name: 'Open' }));
    await vi.waitFor(() => expect(useView.getState().menu).toBe(false));
    expect(useWorld.getState().world).not.toBe(before);

    // Coming back carries on (S14-37).
    act(() => useView.getState().openMenu());
    await user.click(button('System browser…'));
    expect(screen.getByRole('columnheader', { name: /^Moons/ }).getAttribute('aria-sort')).toBe(
      'ascending',
    );
    expect(button('K').getAttribute('aria-pressed')).toBe('false');
    expect(rowOfSeed(seed).getAttribute('aria-selected')).toBe('true');
  });

  it('copies the seed, or says why not', async () => {
    const user = await openBrowser();
    await user.click(rowOfSeed('seed-2'));
    await user.click(button('Copy seed'));
    expect(await screen.findByText('Copied the seed “seed-2”')).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe('seed-2');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'));
    await user.click(button('Copy seed'));
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't copy the seed");
  });
});
