// Headless-browser checks of the right sidebar's tabs (sprint 12, F-009: S12-1 to S12-6 in
// planning/archive/sprint-12.md): selecting a body keeps the ★ tab's Plan one click away, V toggles the
// tabs, the active ship in the Selection tab points to the ★ tab, N from the Selection tab
// switches to ★ with Add node ▾ open, and Inspect and a double-click in the System tab switch to
// Selection; and (F-010: S12-7, S12-8) the section titles of a long ship inspector staying on
// screen, stacked at the top and bottom, and a click on a stuck one showing its section.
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

/**
 * The inspector's section titles: each one's position, whether it is the topmost element at its
 * middle (not covered), and the pane's scroll state.
 */
const titles = (page) =>
  page.evaluate(() => {
    const pane = document.querySelector('#inspector');
    const r = pane.getBoundingClientRect();
    return {
      pane: { top: r.top, bottom: r.top + pane.clientHeight },
      scrollTop: pane.scrollTop,
      scrollMax: pane.scrollHeight - pane.clientHeight,
      titles: [...pane.querySelectorAll('[role="tabpanel"] button[data-section]')].map((b) => {
        const br = b.getBoundingClientRect();
        const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
        return {
          id: b.getAttribute('data-section'),
          top: br.top,
          bottom: br.bottom,
          open: b.getAttribute('aria-expanded') === 'true',
          visible: b === hit || b.contains(hit),
        };
      }),
    };
  });

/** Opens or closes a section of the inspector by its title button. */
async function setOpen(page, id, open) {
  const b = page.locator(`#inspector button[data-section="${id}"]`);
  if (((await b.getAttribute('aria-expanded')) === 'true') !== open) {
    await b.evaluate((el) => el.click());
  }
}

async function stickyTitles(page, check) {
  // 7. Tern in the Selection tab, every section open: longer than the pane (S12-7).
  await store(page, (g) => {
    g.view.getState().select({ kind: 'ship', id: 'ship-2' });
    g.view.getState().setInspectorTab('selection');
  });
  await sleep(200);
  const ids = (await titles(page)).titles.map((t) => t.id);
  for (const id of ids) await setOpen(page, id, true);
  await sleep(200);
  let t = await titles(page);
  check(
    t.titles.length >= 5 && t.scrollMax > 200,
    `Tern's inspector has ${t.titles.length} sections and scrolls ${t.scrollMax} px`,
  );
  const onScreen = (s) =>
    s.titles.every((x) => x.visible && x.top >= s.pane.top - 1 && x.bottom <= s.pane.bottom + 1);
  for (const frac of [0, 0.5, 1]) {
    await page.locator('#inspector').evaluate((el, f) => {
      el.scrollTop = f * (el.scrollHeight - el.clientHeight);
    }, frac);
    await sleep(100);
    t = await titles(page);
    check(
      onScreen(t),
      `every section title is on screen, uncovered, scrolled to ${frac * 100} % (${JSON.stringify(
        t.titles.filter((x) => !x.visible).map((x) => x.id),
      )})`,
    );
  }
  // At the bottom, the first titles are stacked at the top, one header height apart.
  const h = t.titles[1].top - t.titles[0].top;
  check(
    Math.abs(t.titles[0].top - t.pane.top) < 6 && h > 20 && h < 36,
    `at the bottom, the titles stack at the top (${t.titles[0].top - t.pane.top}, step ${h})`,
  );
  await page.screenshot({ path: resolve(outDir, 'sidebar-3-sticky-top.png') });

  // 8. Close Orbit, scroll to the bottom, click its stuck title: open, and its body shown.
  await setOpen(page, 'ship.orbit', false);
  await page.locator('#inspector').evaluate((el) => (el.scrollTop = el.scrollHeight));
  await sleep(100);
  await page.locator('#inspector button[data-section="ship.orbit"]').click();
  await sleep(100);
  t = await titles(page);
  const orbit = t.titles.find((x) => x.id === 'ship.orbit');
  const shown = await page.evaluate(() => {
    const body = document
      .querySelector('#inspector section[data-section-id="ship.orbit"]')
      ?.querySelector('[id]');
    if (!body) return false;
    const r = body.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + 20, r.top + 6);
    return body.contains(hit);
  });
  check(
    orbit?.open && shown && onScreen(t),
    `a click on the stuck Orbit title opens it and shows its body (${JSON.stringify(orbit)}, ${shown})`,
  );
  await page.screenshot({ path: resolve(outDir, 'sidebar-4-sticky-click.png') });

  // 9. Scrolled to the top, Details is stuck at the bottom; a click scrolls down to it.
  await page.locator('#inspector').evaluate((el) => (el.scrollTop = 0));
  await sleep(100);
  const before = await titles(page);
  const details = before.titles.at(-1);
  await page.locator(`#inspector button[data-section="${details.id}"]`).click();
  await sleep(100);
  t = await titles(page);
  check(
    t.scrollTop > before.scrollTop + 100 && t.titles.at(-1).open,
    `a click on the stuck ${details.id} title scrolls down to it, open (${before.scrollTop} → ${t.scrollTop})`,
  );
  // An unstuck title toggles as before.
  await page.locator('#inspector').evaluate((el) => (el.scrollTop = 0));
  await sleep(100);
  t = await titles(page);
  const free = t.titles.find(
    (x, i) =>
      x.top > t.pane.top + (i + 1) * 28 && x.bottom < t.pane.bottom - (t.titles.length - i) * 28,
  );
  if (free) {
    await page.locator(`#inspector button[data-section="${free.id}"]`).click();
    const after = (await titles(page)).titles.find((x) => x.id === free.id);
    check(after.open === !free.open, `a click on the unstuck ${free.id} title toggles it`);
  } else {
    check(false, 'an unstuck title to click');
  }
}

smoke('Sidebar tabs', async (page, check) => {
  await run(page, check);
  await stickyTitles(page, check);
});
