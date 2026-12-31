// Headless-browser checks of sprint 8b (planning/archive/sprint-8b.md, "test/smoke/textures.mjs"): ship
// colours by fleet, Warp to this time on the strip, the arrow keys, and textured bodies.
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: camera(), clock(), contextMenu() and
// the stores, plus the sprint's probes.

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url, warpUntilDrop } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);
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

/** Focuses a body, then zooms in until its disc is `radiusPx` in radius. */
async function closeUp(page, id, radiusPx) {
  await store(page, (g, id) => g.view.getState().focusOn({ kind: 'body', id }), id);
  await until(async () => !(await probe(page, 'camera')).animating, 3000);
  const c = await page.locator('main canvas').boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  const settled = async () => {
    const cam = await probe(page, 'camera');
    return Math.abs(Math.log10(cam.distance / cam.targetDistance)) < 1e-4;
  };
  for (let i = 0; i < 40 && (await probe(page, 'body', id)).disc < radiusPx; i++) {
    await page.mouse.wheel(0, -100);
    await until(settled, 2000);
  }
}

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
  await freeze(page, true);
  await store(page, (g) => g.world.getState().setDropOn('all', false));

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
  const drop = await warpUntilDrop(page, null, 15_000);
  const c = drop?.clock;
  check(
    drop?.reason === 'arrival' && c.warpIndex === 0 && Math.abs(c.t - stopT) < 1e-6,
    `the clock stops at ×1 at the time (t ${c?.t}, wanted ${stopT})`,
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

  // 4. Textured bodies (S8b-3 to S8b-5): Earth up close takes its map, and spins.
  const before = await probe(page, 'bodyTextures');
  check(
    before['textures/bodies/sun.webp'] !== undefined &&
      before['textures/bodies/moon.webp'] === undefined,
    `the Sun's map is asked for at once, the Moon's not yet (${Object.keys(before).join(', ')})`,
  );
  await closeUp(page, 'earth', 150);
  const loaded = await until(
    async () => (await probe(page, 'bodySphere', 'earth'))?.textured,
    10_000,
  );
  check(loaded === true, "Earth's map is loaded and applied up close");
  await sleep(300);
  await page.screenshot({ path: resolve(outDir, 'textures-2-earth.png') });
  const q0 = (await probe(page, 'bodySphere', 'earth')).quaternion;
  await store(page, (g) => g.world.getState().setWarpIndex(4));
  await freeze(page, false);
  await sleep(600);
  await freeze(page, true);
  const q1 = (await probe(page, 'bodySphere', 'earth')).quaternion;
  const turned = q0.some((v, i) => Math.abs(v - q1[i]) > 1e-3);
  check(turned, 'Earth turns as the clock runs');

  // 5. Rings, clouds, night lights and atmospheres (S8b-6, S8b-7, S8b-20).
  const ready = (id, key) =>
    until(async () => (await probe(page, 'bodySphere', id))?.[key], 10_000);
  check((await ready('earth', 'clouds')) === true, "Earth's clouds are shown");
  check((await ready('earth', 'nightLights')) === true, "Earth's night lights are on");
  check((await ready('earth', 'atmosphere')) === true, 'Earth has an atmosphere shell');
  for (const [id, shot, px] of [
    ['saturn', 'textures-3-saturn.png', 70],
    ['titan', 'textures-4-titan.png', 150],
    ['mars', 'textures-5-mars.png', 150],
    ['venus', 'textures-6-venus.png', 150],
  ]) {
    await closeUp(page, id, px);
    await until(async () => (await probe(page, 'bodySphere', id))?.textured, 10_000);
    await sleep(300);
    await page.screenshot({ path: resolve(outDir, shot) });
  }
  check((await ready('saturn', 'rings')) === true, "Saturn's rings are loaded and drawn");
  check((await ready('titan', 'atmosphere')) === true, 'Titan has an atmosphere shell');
  const moon = await probe(page, 'bodySphere', 'moon');
  check(moon?.atmosphere === null, 'the Moon has none');

  // 6. Minor bodies (sprint 16d's closing changes): plain grey, in a shape of their own, then a marker of one size.
  const seen = {};
  for (const [id, px] of [
    ['eros', 120],
    ['vesta', 120],
    ['eros', 2.5],
    ['vesta', 1],
  ]) {
    await closeUp(page, id, px);
    // `closeUp` only zooms in.
    const { distance } = await probe(page, 'camera');
    const from = (await probe(page, 'body', id)).disc;
    if (from > 2 * px) await probe(page, 'setCamera', { distance: (distance * from) / px });
    await sleep(300);
    if (px === 120) await page.screenshot({ path: resolve(outDir, `textures-7-${id}.png`) });
    const { marker, disc } = await probe(page, 'body', id);
    seen[`${id} ${px}`] = { ...(await probe(page, 'bodySphere', id)), marker, disc };
  }
  const near = [seen['eros 120'], seen['vesta 120']];
  check(
    near.every((b) => b.shaped && !b.textured && !b.marker && b.color === '#8c8c8c'),
    `Eros and Vesta are plain grey shapes up close (${near.map((b) => b.color).join(', ')})`,
  );
  check(
    seen['eros 2.5'].marker && seen['vesta 1'].marker,
    `and markers from afar (discs of ${seen['eros 2.5'].disc.toFixed(1)} and ${seen['vesta 1'].disc.toFixed(1)} px)`,
  );
  const phobos = await probe(page, 'bodySphere', 'phobos');
  check(phobos?.shaped === false, 'Phobos, which has a map of its own, stays a ball');
}

await smoke('Textures and sprint 8b', run);
