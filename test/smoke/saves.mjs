// Headless-browser checks of saved games: test 11 of sprint 10 (planning/archive/sprint-10.md, S10-13 to
// S10-15) in a real browser with real IndexedDB.
//
//   npm run smoke
//
// Plans a node, saves as "Smoke" from the game menu, warps a day, loads "Smoke" and checks that
// the time, the ship's trajectory and the next event equal the values read before saving; then
// reloads the page and loads again; exports and imports the save; and checks that a save with a
// patched version is listed greyed with Delete only. Reads the dev-only debug handle.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { freeze, outDir, smoke, url, warpUntilDrop } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);

async function until(f, timeoutMs, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(everyMs);
    v = await f();
  }
  return v;
}

/** What a reload must give back exactly: t, the ship's segments and plan, the next event. */
const snapshot = (page) =>
  page.evaluate(() => {
    const g = window.__spaceGame;
    return JSON.stringify({
      t: g.simTime(),
      trajectory: g.trajectory('ship-1'),
      plan: g.plan('ship-1'),
      next: g.nextEvent(),
    });
  });

const row = (page, name) =>
  page.locator('[aria-label="Saved games"] > li', {
    has: page.locator(`span:text-is("${name}")`),
  });

async function openMenu(page) {
  await page.evaluate(() => window.__spaceGame.view.getState().openMenu());
  await page.waitForSelector('[role="dialog"][aria-label="Game menu"]');
}

async function waitForApp(page) {
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await sleep(300);
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitForApp(page);

  // 1. Plan a node on the active ship, freeze, and read the state.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    g.view.getState().activate('ship-1');
    const w = g.world.getState();
    w.addNode('ship-1', {
      t: w.world.clock.t + 3600,
      dv: { prograde: 0.05, normal: 0, radial: 0 },
    });
  });
  // Turn the camera, so the saved pose isn't the start view.
  const box = await page.locator('main canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 - 60, { steps: 5 });
  await page.mouse.up();
  await freeze(page, true);
  await sleep(100);
  const before = await snapshot(page);
  const cam = await probe(page, 'camera');
  check(JSON.parse(before).plan.length === 1, '1. a node is planned on ship-1');

  // 2. Save as "Smoke" from the menu.
  await openMenu(page);
  await page.getByRole('button', { name: 'Save as…' }).click();
  const input = page.getByRole('form', { name: 'Save as' }).getByRole('textbox');
  check(
    /^Sandbox \d{4}-\d\d-\d\d$/.test(await input.inputValue()),
    '2. Save as offers a default name',
  );
  await input.fill('Smoke');
  await input.press('Enter');
  const saved = await until(() => page.getByText('Saved “Smoke”').isVisible(), 3000);
  check(saved, '2. Save as "Smoke" confirms with a toast');
  check((await row(page, 'Smoke').count()) === 1, '2. "Smoke" is in the save list');
  await page.screenshot({ path: resolve(outDir, 'saves-1-list.png') });

  // 3. Resume and warp a day (a node executes on the way), then freeze.
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.evaluate(() => {
    const g = window.__spaceGame;
    g.world.getState().setDropOn('all', false);
    g.world.getState().warpToTime(g.simTime() + 86_400);
  });
  await freeze(page, false);
  const arrival = await warpUntilDrop(page, null, 30_000);
  check(arrival !== null, '3. warped a day');
  check((await snapshot(page)) !== before, '3. the world moved on');

  // 4. Load "Smoke": unsaved changes are asked about, the menu stays open, and the state is back.
  await openMenu(page);
  await row(page, 'Smoke').getByRole('button', { name: 'Load Smoke' }).click();
  const confirm = row(page, 'Smoke').getByRole('group', { name: 'Confirm' });
  check(await confirm.isVisible(), '4. Load asks first: unsaved changes will be lost');
  await confirm.getByRole('button', { name: 'Load' }).click();
  check(await until(() => page.getByText('Loaded “Smoke”').isVisible(), 5000), '4. "Smoke" loads');
  await sleep(300);
  const after = await snapshot(page);
  check(after === before, '4. t, the trajectory, the plan and the next event equal the saved ones');
  if (after !== before) console.log(`      before ${before}\n      after  ${after}`);
  check(
    !!(await page.$('[role="dialog"][aria-label="Game menu"]')),
    '4. the menu stays open after a load',
  );
  check(
    (await probe(page, 'activeShip')) === 'ship-1',
    '4. the view hint restores the active ship',
  );
  const cam2 = await probe(page, 'camera');
  check(
    Math.abs(cam2.yaw - cam.yaw) < 1e-9 &&
      Math.abs(cam2.pitch - cam.pitch) < 1e-9 &&
      Math.abs(cam2.targetDistance / cam.targetDistance - 1) < 1e-9,
    `4. the camera pose is restored (pitch ${cam.pitch.toFixed(3)} → ${cam2.pitch.toFixed(3)})`,
  );
  const drawn = await page.evaluate(() => window.__spaceGame.body('earth'));
  check(
    Number.isFinite(drawn.x) && Number.isFinite(drawn.y),
    '4. the map draws the loaded world (Earth projected)',
  );
  check(
    (await page.evaluate(() => window.__spaceGame.saveList().map((m) => m.id))).includes(
      'autosave',
    ),
    '4. the unsaved world was autosaved before the load',
  );
  await page.screenshot({ path: resolve(outDir, 'saves-2-loaded.png') });

  // 5. Reload the page (real IndexedDB) and load again.
  await page.reload({ waitUntil: 'networkidle' });
  await waitForApp(page);
  await freeze(page, true);
  await openMenu(page);
  await until(() => row(page, 'Smoke').count(), 3000);
  await row(page, 'Smoke').getByRole('button', { name: 'Load Smoke' }).click();
  const ask = row(page, 'Smoke').getByRole('group', { name: 'Confirm' });
  if (await ask.isVisible()) await ask.getByRole('button', { name: 'Load' }).click();
  await until(() => page.getByText('Loaded “Smoke”').isVisible(), 5000);
  await sleep(300);
  check(
    (await snapshot(page)) === before,
    '5. after a page reload, "Smoke" loads to the same state',
  );

  // 6. Export, then import the file.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    row(page, 'Smoke').getByRole('button', { name: 'Export Smoke' }).click(),
  ]);
  check(
    download.suggestedFilename() === 'Smoke.space-save.json',
    '6. Export downloads Smoke.space-save.json',
  );
  const path = resolve(outDir, 'saves-export.space-save.json');
  await download.saveAs(path);
  const text = readFileSync(path, 'utf8');
  check(JSON.parse(text).version === 4, '6. the exported file is a version 4 save');
  await page.getByLabel('Import a save file').setInputFiles({
    name: 'Imported smoke.space-save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  check(
    await until(async () => (await row(page, 'Imported smoke').count()) === 1, 3000),
    '6. Import adds "Imported smoke" to the list',
  );
  await row(page, 'Imported smoke').getByRole('button', { name: 'Load Imported smoke' }).click();
  await until(() => page.getByText('Loaded “Imported smoke”').isVisible(), 5000);
  await sleep(300);
  check((await snapshot(page)) === before, '6. the imported save loads to the same state');

  // 7. A save of version 1 (before finite burns): greyed, Delete only.
  const id = await page.evaluate(
    () => window.__spaceGame.saveList().find((m) => m.name === 'Smoke').id,
  );
  await probe(page, 'patchSave', id, 'stale', { version: 1, name: 'Stale' });
  await until(() => row(page, 'Stale').count(), 3000);
  const stale = row(page, 'Stale');
  check(
    (await stale.getAttribute('data-stale')) === 'true',
    '7. a save of another version is greyed',
  );
  const buttons = await stale.getByRole('button').allTextContents();
  check(
    buttons.length === 1 && buttons[0] === 'Delete',
    `7. ... with Delete only (${buttons.join(', ')})`,
  );
  await page.screenshot({ path: resolve(outDir, 'saves-3-stale.png') });
  await stale.getByRole('button', { name: 'Delete Stale' }).click();
  await stale
    .getByRole('group', { name: 'Confirm' })
    .getByRole('button', { name: 'Delete' })
    .click();
  check(
    await until(async () => (await row(page, 'Stale').count()) === 0, 3000),
    '7. Delete removes it',
  );

  // 8. Ctrl+S with the menu closed saves to the current slot.
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.keyboard.press('Control+s');
  check(
    await until(() => page.getByText('Saved “Imported smoke”').isVisible(), 3000),
    '8. Ctrl+S saves to the current slot',
  );
}

await smoke('Saves smoke test (sprint 10)', run);
