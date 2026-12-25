// Headless-browser checks of the right sidebar's tabs (sprint 12, F-009: S12-1 to S12-6 in
// planning/sprint-12.md): selecting a body keeps the ★ tab's Plan one click away, V toggles the
// tabs, the active ship in the Selection tab points to the ★ tab, N from the Selection tab
// switches to ★ with Add node ▾ open, and Inspect and a double-click in the System tab switch to
// Selection.
//
//   npm run smoke            (or: node test/smoke/run.mjs sidebar)

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const store = (page, f, ...args) =>
  page.evaluate(
    ([src, a]) => new Function('g', 'a', `return (${src})(g, ...a)`)(window.__spaceGame, a),
    [f.toString(), args],
  );

async function until(f, timeoutMs, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(everyMs);
    v = await f();
  }
  return v;
}

async function keys(page, ...ks) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  for (const k of ks) await page.keyboard.press(k);
}

/** The shown tab panel's tab ('active' or 'selection'), and its sections' IDs. */
const panel = (page) =>
  page.evaluate(() => {
    const p = document.querySelector('#inspector [role="tabpanel"]');
    return {
      tab: p?.getAttribute('data-tabpanel') ?? null,
      sections: [...(p?.querySelectorAll('section[data-section-id]') ?? [])].map((s) =>
        s.getAttribute('data-section-id'),
      ),
      heading: p?.querySelector('h3')?.textContent ?? null,
    };
  });

const tabLabel = (page, tab) =>
  page.locator(`#inspector [role="tab"][data-tab="${tab}"]`).textContent();

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await freeze(page, true);
  // Move the pointer off the map, so N never finds a ghost under it.
  await page.mouse.move(5, 5);

  // 1. Fly Kestrel, then select the Moon: the ★ tab stays, with Plan and Target (S12-4).
  const kestrel = await store(page, (g) => {
    const v = g.view.getState();
    v.activate('ship-1');
    v.select({ kind: 'body', id: 'moon' });
    return g.world.getState().world.ships['ship-1'].name;
  });
  await sleep(200);
  let p = await panel(page);
  check(
    p.tab === 'active' && p.sections.includes('ship.plan') && p.sections.includes('ship.target'),
    `selecting the Moon keeps the ★ tab with Plan and Target (${JSON.stringify(p)})`,
  );
  check(
    (await tabLabel(page, 'active')) === `★ ${kestrel}` &&
      (await tabLabel(page, 'selection')) === 'Moon',
    'the tabs read "★ Kestrel" and "Moon"',
  );
  await page.screenshot({ path: resolve(outDir, 'sidebar-1-active-tab.png') });

  // 2. V shows the Moon; V again, the ★ tab.
  await keys(page, 'v');
  p = await panel(page);
  check(p.tab === 'selection' && p.heading === 'Moon', `V shows the Moon (${JSON.stringify(p)})`);
  await keys(page, 'v');
  p = await panel(page);
  check(p.tab === 'active', 'V again shows the ★ tab');

  // 3. Kestrel in the Selection tab: no Plan or Target, and the line back to ★ (S12-3).
  await store(page, (g) => g.view.getState().select({ kind: 'ship', id: 'ship-1' }));
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  p = await panel(page);
  check(
    p.tab === 'selection' &&
      p.sections.includes('ship.orbit') &&
      !p.sections.includes('ship.plan') &&
      !p.sections.includes('ship.target'),
    `the active ship's Selection tab has no Plan or Target (${JSON.stringify(p)})`,
  );
  await page.screenshot({ path: resolve(outDir, 'sidebar-2-selection-tab.png') });
  await page.locator('#inspector [data-pointer="active-tab"]').click();
  check((await panel(page)).tab === 'active', 'the pointer line switches to the ★ tab');

  // 4. N from the Selection tab switches to ★ with Add node ▾ open (S12-4, S12-6).
  await store(page, (g) => {
    g.view.getState().select({ kind: 'body', id: 'mars' });
    g.view.getState().setInspectorTab('selection');
  });
  await keys(page, 'n');
  const addOpen = await until(() => page.getByRole('menu', { name: 'Add node' }).isVisible(), 2000);
  p = await panel(page);
  check(
    p.tab === 'active' && addOpen,
    `N switches to the ★ tab with Add node ▾ open (${p.tab}, open: ${addOpen})`,
  );
  await keys(page, 'Escape');

  // 5. Inspect on the Moon's System row, and a double-click on Earth's, show the Selection tab.
  await page.getByRole('tab', { name: 'System' }).click();
  await store(page, (g) => g.view.getState().setExpanded('earth', true));
  await page
    .locator('[role="treeitem"][data-body="moon"] > div')
    .first()
    .click({ button: 'right' });
  await page
    .getByRole('menu', { name: 'Context menu' })
    .getByRole('menuitem', { name: 'Inspect' })
    .click();
  p = await panel(page);
  check(p.tab === 'selection' && p.heading === 'Moon', `Inspect shows the Moon (${p.tab})`);
  await keys(page, 'v');
  await page.locator('[role="treeitem"][data-body="earth"] > div').first().dblclick();
  p = await panel(page);
  check(
    p.tab === 'selection' && p.heading === 'Earth',
    `a double-click in the System tab shows Earth (${p.tab}, ${p.heading})`,
  );

  // 6. The toolbar's ★ selects Kestrel and shows the ★ tab (S12-13).
  await page.locator('[data-fly="idle"]').first().click();
  p = await panel(page);
  const sel = await store(page, (g) => g.view.getState().selected);
  check(
    p.tab === 'active' && sel?.kind === 'ship' && sel.id === 'ship-1',
    `the ★ button selects Kestrel and shows the ★ tab (${p.tab})`,
  );
}

smoke('Sidebar tabs', run);
