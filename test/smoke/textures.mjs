// Headless-browser checks of sprint 8b (planning/sprint-8b.md, "test/smoke/textures.mjs"): ship
// colours by fleet, Warp to this time on the strip, the arrow keys, and textured bodies.
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: camera(), clock(), contextMenu() and
// the stores, plus the sprint's probes.

import { resolve } from 'node:path';
import { outDir, smoke, url } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);
const store = (page, f, ...args) =>
  page.evaluate(
    ([src, a]) => new Function('g', 'a', `return (${src})(g, ...a)`)(window.__spaceGame, a),
    [f.toString(), args],
  );

async function blur(page) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await blur(page);
  await page.keyboard.press('Space'); // paused
  await store(page, (g) => g.world.getState().setPauseOn('all', false));

  // 1. Ship colours by fleet (S8b-11): two ships in one fleet share its colour; an unfleeted
  // ship has the player colour.
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await store(page, (g) => {
    const w = g.world.getState();
    const f = w.createFleet('Colours');
    w.assignShip('ship-1', f.value);
    w.assignShip('ship-2', f.value);
    w.assignShip('ship-3', null);
  });
  await sleep(200);
  const swatch = (id) =>
    page
      .locator(`[role="option"][data-ship="${id}"] span[aria-hidden="true"]`)
      .first()
      .evaluate((el) => getComputedStyle(el).color);
  const [c1, c2, c3] = [await swatch('ship-1'), await swatch('ship-2'), await swatch('ship-3')];
  check(c1 === c2 && c1 !== c3, `ships in a fleet share a colour (${c1}, ${c2}; unfleeted ${c3})`);
  check(c3 === 'rgb(0, 184, 255)', `an unfleeted ship has the player colour (${c3})`);

  // 2. Warp to this time on the strip (S8b-14 to S8b-16).
  await store(page, (g) => g.view.getState().activate('ship-1'));
  await sleep(200);
  const strip = page.getByRole('group', { name: 'Timeline strip' });
  const box = await strip.boundingBox();
  // Right-click an empty spot near the strip's far end, away from the glyphs at its start.
  const point = { x: box.x + box.width * 0.6, y: box.y + box.height - 2 };
  await page.mouse.click(point.x, point.y, { button: 'right' });
  const menu = await probe(page, 'contextMenu');
  check(
    menu?.target.kind === 'strip-time',
    `the strip's menu is for a time (${menu?.target.kind})`,
  );
  const item = page
    .getByRole('menu', { name: 'Context menu' })
    .getByRole('menuitem', { name: /^Warp to \d{4}-/ });
  check((await item.count()) === 1, 'it offers Warp to <date>');
  const stopT = menu?.target.t;
  await item.click();
  const warping = await probe(page, 'clock');
  check(warping.warpTo?.kind === 'time', 'a warp-to to the time has started');
  check((await page.locator('[data-warp-stop]').count()) === 1, 'the stop is marked on the strip');
  const deadline = Date.now() + 15_000;
  let c = await probe(page, 'clock');
  while (!(c.paused && c.warpTo === null) && Date.now() < deadline) {
    await sleep(100);
    c = await probe(page, 'clock');
  }
  check(
    c.paused && Math.abs(c.t - stopT) < 1e-6,
    `the clock stops paused at the time (t ${c.t}, wanted ${stopT})`,
  );
  await page.screenshot({ path: resolve(outDir, 'textures-1-warp-to-time.png') });

  // 3. The arrow keys orbit the camera (S8b-17, S8b-18).
  await blur(page);
  const yaw0 = (await probe(page, 'camera')).yaw;
  await page.keyboard.down('ArrowRight');
  await sleep(500);
  await page.keyboard.up('ArrowRight');
  const yaw1 = (await probe(page, 'camera')).yaw;
  check(yaw1 < yaw0 - 0.2, `holding → turns the camera (yaw ${yaw0} → ${yaw1})`);

  await page.getByRole('tab', { name: 'System' }).click();
  const earthRow = page.getByRole('treeitem', { name: /Earth/ }).first();
  await earthRow.click();
  const selBefore = await store(page, (g) => g.view.getState().selected);
  const camBefore = await probe(page, 'camera');
  await page.keyboard.down('ArrowDown');
  await sleep(300);
  await page.keyboard.up('ArrowDown');
  const selAfter = await store(page, (g) => g.view.getState().selected);
  const camAfter = await probe(page, 'camera');
  check(
    JSON.stringify(selAfter) !== JSON.stringify(selBefore),
    `↓ in the System tree moves the selection (${selBefore?.id} → ${selAfter?.id})`,
  );
  check(
    Math.abs(camAfter.pitch - camBefore.pitch) < 1e-9 &&
      Math.abs(camAfter.yaw - camBefore.yaw) < 1e-9,
    'and the camera stays put',
  );
  // A press on the map gives the arrows back.
  const canvas = await page.locator('main canvas').boundingBox();
  await page.mouse.click(canvas.x + 40, canvas.y + canvas.height - 40);
  const yaw2 = (await probe(page, 'camera')).yaw;
  await page.keyboard.down('ArrowLeft');
  await sleep(300);
  await page.keyboard.up('ArrowLeft');
  const yaw3 = (await probe(page, 'camera')).yaw;
  check(yaw3 > yaw2 + 0.1, `after a click on the map, ← turns the camera (${yaw2} → ${yaw3})`);
}

await smoke('Textures and sprint 8b', run);
