// Headless-browser checks of the map: the acceptance criteria of sprint 2
// (planning/archive/sprint-2.md, "test/smoke/map.mjs").
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame` (S2-21) for the camera state and each
// body's projection. Screen positions are CSS px from the canvas's top left.

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url } from './lib.mjs';

const DEG = Math.PI / 180;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Calls a debug probe in the page. */
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);
const camera = (page) => probe(page, 'camera');
const body = (page, id) => probe(page, 'body', id);
const labels = async (page) => (await probe(page, 'labels')).map((l) => l.id);

/** Waits until `f()` (in Node) is truthy, polling; returns the last value. */
async function until(f, timeoutMs, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(everyMs);
    v = await f();
  }
  return v;
}

const treeItem = (page, name) => page.getByRole('treeitem', { name, exact: true });
const treeRow = (page, name) => treeItem(page, name).getByText(name, { exact: true }).first();

/** Expands a collapsed tree row. */
async function expand(page, name) {
  const item = treeItem(page, name);
  if ((await item.getAttribute('aria-expanded')) === 'false') {
    await item.getByText('▸', { exact: true }).first().click();
  }
}

/**
 * Double-clicks a body in the tree and waits for the refocus to finish. `onClicked` is called when
 * the double-click has landed: Playwright's actionability checks before it (the row stable over
 * animation frames) take over a second under software rendering, which is not the app's time.
 */
async function focusFromTree(page, name, id, onClicked = () => {}) {
  await treeRow(page, name).dblclick();
  onClicked();
  return until(async () => {
    const c = await camera(page);
    return c.focusId === id && !c.animating;
  }, 3000);
}

/** Moves the mouse to the canvas centre and turns the wheel `notches` times (+ = out). */
async function wheel(page, notches) {
  const c = await page.locator('main canvas').boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  for (let i = 0; i < Math.abs(notches); i++) {
    await page.mouse.wheel(0, 100 * Math.sign(notches));
    await sleep(15);
  }
  // Let the 150 ms zoom easing settle.
  await until(async () => {
    const cam = await camera(page);
    return Math.abs(Math.log10(cam.distance / cam.targetDistance)) < 1e-4;
  }, 2000);
}

/** Runs `fn(window.__spaceGame, arg)` in the page. */
const store = (page, fn, arg) =>
  page.evaluate(
    ([src, a]) => new Function(`return (${src})`)()(window.__spaceGame, a),
    [fn.toString(), arg],
  );

/** Presses keys with nothing focused, so the map shortcuts see them. */
async function keys(page, ...ks) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  for (const k of ks) await page.keyboard.press(k);
}

/** Sets the warp step by keyboard: down to ×1, then up `index` steps. */
async function setWarp(page, index) {
  await keys(page, ...Array(8).fill('Comma'), ...Array(index).fill('Period'));
}

/** The brightest pixel (max of R, G, B) in a small square of the page, decoded in the page. */
async function brightness(page, x, y, half = 4) {
  const png = await page.screenshot({
    clip: { x: x - half, y: y - half, width: 2 * half + 1, height: 2 * half + 1 },
  });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let max = 0;
    for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i], d[i + 1], d[i + 2]);
    return max;
  }, png.toString('base64'));
}

const angleDeg = (a, b) => {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  const n = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
  return Math.acos(Math.min(1, Math.max(-1, dot / n))) / DEG;
};

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  const canvasBox = await page.locator('main canvas').boundingBox();
  const centre = { x: canvasBox.width / 2, y: canvasBox.height / 2 };

  // 1. The tree, and a lit canvas at system zoom.
  const sunChildren = await treeItem(page, 'Sun')
    .getByRole('group')
    .first()
    .locator(':scope > [role="treeitem"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  check(
    sunChildren.length === 11 &&
      sunChildren[2] === 'Earth' &&
      sunChildren[4] === 'Ceres' &&
      sunChildren[9] === 'Pluto' &&
      sunChildren[10] === 'Asteroids (499)',
    `1. the System tab lists the Sun's ten children and the Asteroids group (${sunChildren.join(', ')})`,
  );
  await focusFromTree(page, 'Sun', 'sun');
  const sun = await body(page, 'sun');
  const sunLight = await brightness(page, canvasBox.x + sun.x, canvasBox.y + sun.y);
  check(
    sunLight > 200,
    `1. the canvas is not blank: the Sun's pixels are bright (max ${sunLight})`,
  );
  await page.screenshot({ path: resolve(outDir, 'map-system.png') });

  // 2. Selecting Jupiter in the tree.
  await treeRow(page, 'Jupiter').click();
  const heading = await page.locator('#inspector h3').textContent();
  const soi = await page
    .locator('#inspector dt', { hasText: 'SOI radius' })
    .locator('xpath=following-sibling::dd[1]')
    .textContent();
  check(
    heading === 'Jupiter' && /AU|km/.test(soi ?? ''),
    `2. clicking Jupiter selects it (inspector: ${heading}, SOI ${soi})`,
  );

  // 3. Double-clicking Jupiter frames its moons. Zoom in on the Sun first, so that Jupiter is off
  // screen: focusing an object on screen keeps the distance (S5b-5).
  await wheel(page, -20);
  // Timed from the double-click landing, not from Playwright starting it (see focusFromTree).
  let t0 = Date.now();
  const refocused = await focusFromTree(page, 'Jupiter', 'jupiter', () => (t0 = Date.now()));
  const took = (Date.now() - t0) / 1000;
  check(
    refocused && took < 1.5,
    `3. double-clicking Jupiter refocuses within 1.5 s (${took.toFixed(2)} s)`,
  );
  await sleep(200);
  const moons = ['io', 'europa', 'ganymede', 'callisto'];
  const placed = await labels(page);
  check(
    moons.every((m) => placed.includes(m)),
    `3. the four Galilean moons are labelled (${placed.join(', ')})`,
  );
  const pos = await Promise.all(moons.map((m) => body(page, m)));
  let minGap = Infinity;
  for (let a = 0; a < pos.length; a++) {
    for (let b = a + 1; b < pos.length; b++) {
      const d = Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y);
      minGap = Math.min(minGap, d - Math.max(pos[a].disc, 0) - Math.max(pos[b].disc, 0));
    }
  }
  check(
    minGap >= 6,
    `3. their markers or discs are at least 6 px apart (closest ${minGap.toFixed(1)} px)`,
  );
  await page.screenshot({ path: resolve(outDir, 'map-jupiter.png') });

  // 4. Snaps.
  await keys(page, 'e');
  const ecliptic = await until(async () => {
    const c = await camera(page);
    return c.pole.z > 0.999999 && Math.abs(c.pitch - Math.PI / 2) < 1e-9 ? c : null;
  }, 1000);
  check(!!ecliptic, '4. E snaps to the ecliptic: pitch reaches 90° within 1 s');
  await expand(page, 'Earth');
  await treeRow(page, 'Moon').click();
  await keys(page, 'p');
  await until(async () => !(await camera(page)).animating, 1500);
  const normal = await probe(page, 'orbitNormal', 'moon');
  const fwd = (await camera(page)).forward;
  const off = angleDeg(fwd, { x: -normal.x, y: -normal.y, z: -normal.z });
  check(off < 0.1, `4. P looks straight down the Moon's orbit normal (${off.toFixed(4)}° off)`);

  // 5. Zoom: from Earth's minimum distance, 36 notches out show the whole system: 21 doublings, some
  // of them slowed near the Earth (sprint 16d).
  await focusFromTree(page, 'Earth', 'earth');
  await wheel(page, -40);
  const minD = (await camera(page)).distance;
  await wheel(page, 36);
  const farD = (await camera(page)).distance;
  await sleep(200);
  check(
    Math.abs(minD / (1.05 * 6371.0084) - 1) < 1e-3 && farD >= 9e9,
    `5. 36 notches out from Earth's minimum distance (${Math.round(minD)} km) reach ${farD.toExponential(2)} km`,
  );
  check((await labels(page)).includes('neptune'), "5. Neptune's label is placed at that zoom");

  // 6. No jitter at ×10⁵, at Earth's and the Moon's minimum distances.
  for (const [name, id] of [
    ['Earth', 'earth'],
    ['Moon', 'moon'],
  ]) {
    await focusFromTree(page, name, id);
    await wheel(page, -40);
    await setWarp(page, 5);
    const samples = [];
    const end = Date.now() + 2000;
    while (Date.now() < end) {
      samples.push(await body(page, id));
      await sleep(50);
    }
    await setWarp(page, 0);
    const drift = Math.max(...samples.map((s) => Math.hypot(s.x - centre.x, s.y - centre.y)));
    const discs = samples.map((s) => s.disc);
    const spread = Math.max(...discs) - Math.min(...discs);
    check(
      drift < 0.5 && spread < 0.5,
      `6. ${name} at its minimum distance, ×10⁵: centre within ${drift.toFixed(3)} px, disc varies ${spread.toFixed(3)} px (${samples.length} samples)`,
    );
  }

  // 7. Warp: a year in a few seconds.
  const dateOf = () => page.getByRole('status', { name: 'Date' }).textContent();
  const yearBefore = Number((await dateOf()).slice(0, 4));
  await setWarp(page, 7);
  const sample = () =>
    page.evaluate(() => ({ t: window.__spaceGame.simTime(), wall: performance.now() }));
  const before = await sample();
  await sleep(4000);
  const after = await sample();
  await freeze(page, true);
  const ratio = (after.t - before.t) / (1e7 * ((after.wall - before.wall) / 1000));
  check(
    ratio > 0.9 && ratio < 1.1,
    `7. ×10⁷ advances 10⁷ × the wall time (ratio ${ratio.toFixed(3)})`,
  );
  await sleep(250); // the date readout refreshes at 10 Hz
  const date = await dateOf();
  check(Number(date.slice(0, 4)) > yearBefore, `7. the date readout follows (${date})`);
  await freeze(page, false);
  await setWarp(page, 0);

  // 8. Hovering Mars's label shows a pointer; clicking it selects Mars.
  await focusFromTree(page, 'Mars', 'mars');
  await keys(page, 'Escape');
  await sleep(100);
  // The label is placed once the refocus has settled and the labels have been laid out again.
  const marsLabel = await until(
    async () => (await probe(page, 'labels')).find((l) => l.id === 'mars'),
    2000,
  );
  if (check(!!marsLabel, "8. Mars's label is placed")) {
    const lx = canvasBox.x + marsLabel.x + marsLabel.w / 2;
    const ly = canvasBox.y + marsLabel.y + marsLabel.h / 2;
    await page.mouse.move(lx, ly);
    await sleep(100);
    const cursor = await page.evaluate(() => document.querySelector('main canvas').style.cursor);
    check(
      cursor === 'pointer',
      `8. hovering Mars's label shows a pointer cursor (${cursor || 'default'})`,
    );
    await page.mouse.click(lx, ly);
    const selected = await page.evaluate(() => window.__spaceGame.view.getState().selected);
    check(
      selected?.id === 'mars',
      `8. clicking Mars's label selects Mars (${selected?.id ?? 'nothing'})`,
    );
  }

  await pickingChecks(page, check, canvasBox);
}

/** Turns the wheel one notch at a time until the body's disc is between `min` and `max` px. */
async function zoomUntil(page, canvasBox, id, min, max) {
  await page.mouse.move(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  const settled = () =>
    until(async () => {
      const cam = await camera(page);
      return Math.abs(Math.log10(cam.distance / cam.targetDistance)) < 1e-4;
    }, 2000);
  // One notch at a time, settled before the next look, so it doesn't overshoot.
  for (let i = 0; i < 200; i++) {
    const d = (await body(page, id)).disc;
    if (d >= min && d <= max) break;
    await page.mouse.wheel(0, d < min ? -100 : 100);
    await settled();
    await sleep(30);
  }
}

const selectedRef = (page) => page.evaluate(() => window.__spaceGame.view.getState().selected);

/** Waits for the camera to settle on a focus set through the store. */
async function focusBody(page, id) {
  await store(page, (g, id) => g.view.getState().focusOn({ kind: 'body', id }), id);
  return until(async () => {
    const c = await camera(page);
    return c.focusId === id && !c.animating;
  }, 3000);
}

/**
 * 9. Picking and menus (S12-14, S12-15, S12-19 in planning/archive/sprint-12.md): a ship behind the Moon
 * picked by its marker, a non-active ship's path selecting it, and the ghost's menu.
 */
async function pickingChecks(page, check, canvasBox) {
  await page.evaluate(async () => {
    const m = await import('/src/generation/scenarios/sandboxShips.ts');
    window.__spaceGame.presetOrbit = m.presetOrbit;
  });
  const lunar = await store(page, (g) => {
    const w = g.world.getState();
    w.setDropOn('all', false);
    for (const a of Object.values(w.world.alarms)) w.editAlarm(a.id, { enabled: false });
    const r = w.spawnShip({
      designId: 'starship',
      orbit: g.presetOrbit(w.world.system, 'low-lunar', w.world.clock.t),
    });
    g.view.getState().activate('ship-1');
    g.view.getState().select(null);
    return r.ok ? r.value : null;
  });
  if (!check(!!lunar, '9. a ship spawned in low lunar orbit')) return;

  // A ship behind the Moon's disc: its dimmed marker is picked over the Moon (S12-14).
  await focusBody(page, 'moon');
  await zoomUntil(page, canvasBox, 'moon', 100, 200);
  // Tilt the camera from straight down (E) to about 45°, so the orbit passes behind the disc.
  await keys(page, 'e');
  await until(async () => !(await camera(page)).animating, 1500);
  await page.mouse.move(canvasBox.x + 40, canvasBox.y + 400);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) {
    await page.mouse.move(canvasBox.x + 40, canvasBox.y + 400 - 15 * k);
    await sleep(30);
  }
  await page.mouse.up();
  await store(page, (g) => g.world.getState().setWarpIndex(3));
  await freeze(page, false);
  const behind = async () => {
    const s = await probe(page, 'ship', lunar);
    const m = await body(page, 'moon');
    const d = s ? Math.hypot(s.x - m.x, s.y - m.y) : Infinity;
    return s && s.marker && s.depth > m.depth && d < m.disc - 12 && d > 12 ? s : null;
  };
  const found = await until(behind, 60_000, 20);
  await freeze(page, true);
  await store(page, (g) => g.world.getState().setWarpIndex(0));
  await sleep(100);
  const s = await behind();
  if (check(!!found && !!s, `9. the lunar ship passes behind the Moon's disc (${!!found})`)) {
    const at = await probe(page, 'pickAt', s.x + 2, s.y);
    await page.mouse.click(canvasBox.x + s.x + 2, canvasBox.y + s.y);
    // Heron shares the low lunar orbit: with both under the click, the chooser lists them.
    if (at.ships.length > 1) {
      const chooser = page.getByRole('menu', { name: 'Context menu' });
      const items = await chooser.getByRole('menuitem').allTextContents();
      check(
        items.length === at.ships.length && items.every((x) => x.startsWith('Select ')),
        `9. two ships under the click open the chooser (${items.join(' | ')})`,
      );
      const name = await store(page, (g, id) => g.world.getState().world.ships[id].name, lunar);
      await chooser.getByRole('menuitem', { name: `Select ${name}` }).click();
    }
    const sel = await selectedRef(page);
    check(
      sel?.kind === 'ship' && sel.id === lunar,
      `9. clicking the ship behind the Moon selects it (${sel?.kind}:${sel?.id ?? 'nothing'})`,
    );
  }

  // A click on a non-active ship's path selects it (S12-15).
  await store(page, (g) => g.view.getState().select(null));
  await focusBody(page, 'earth');
  await zoomUntil(page, canvasBox, 'earth', 15, 30);
  await sleep(200);
  const active = (await probe(page, 'activePath')).flatMap((p) => p.points);
  const inView = (p) =>
    p.x > 20 && p.y > 20 && p.x < canvasBox.width - 20 && p.y < canvasBox.height - 20;
  /** A point with no object under it, `id`'s path nearest (any, for null), far from `away`. */
  const free = async (id, points, away = []) => {
    for (const p of points) {
      if (!inView(p) || away.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 20)) continue;
      const at = await probe(page, 'pickAt', p.x, p.y);
      if (at.hit === null && (id === null || at.path === id)) return p;
    }
    return null;
  };
  const other = 'ship-2';
  const path = await probe(page, 'pathScreen', other);
  const pt = await free(
    other,
    path.filter((_, k) => k % 4 === 0),
    active,
  );
  const earthDisc = (await body(page, 'earth')).disc.toFixed(1);
  const shown = path.filter(inView).length;
  if (
    check(
      !!pt,
      `9. Tern's path is drawn with a free point (${shown} of ${path.length} points in view, Earth ${earthDisc} px, Kestrel ${active.length})`,
    )
  ) {
    await page.mouse.move(canvasBox.x + pt.x, canvasBox.y + pt.y);
    await sleep(100);
    const cursor = await page.evaluate(() => document.querySelector('main canvas').style.cursor);
    await page.mouse.click(canvasBox.x + pt.x, canvasBox.y + pt.y);
    const sel = await selectedRef(page);
    check(
      sel?.kind === 'ship' && sel.id === other && cursor === 'pointer',
      `9. clicking Tern's path selects Tern (${sel?.kind}:${sel?.id ?? 'nothing'}, cursor ${cursor || 'default'})`,
    );
  }

  // Right-click the ghost → Add node here (S12-19), on Tern's path, flown.
  await store(page, (g) => {
    g.view.getState().activate('ship-2');
    g.view.getState().select(null);
  });
  const pieces = await until(async () => {
    const ps = await probe(page, 'activePath');
    return ps.length > 0 && ps.every((p) => p.shipId === 'ship-2') ? ps : null;
  }, 3000);
  const ternPath = (pieces ?? []).flatMap((p) => p.points);
  const gp = await free(
    null,
    ternPath.filter((_, k) => k % 4 === 0),
  );
  if (check(!!gp, "9. Tern's path has a free point for the ghost")) {
    const before = (await probe(page, 'plan', 'ship-2')).length;
    await page.mouse.move(canvasBox.x + gp.x, canvasBox.y + gp.y);
    const ghost = await until(() => probe(page, 'ghost'), 2000);
    await page.mouse.click(canvasBox.x + gp.x, canvasBox.y + gp.y, { button: 'right' });
    const menu = page.getByRole('menu', { name: 'Context menu' });
    await until(async () => (await menu.count()) > 0, 2000);
    const items =
      (await menu.count()) > 0 ? await menu.getByRole('menuitem').allTextContents() : [];
    check(
      !!ghost &&
        ['Add node here', 'Set alarm at this time', 'Warp to this time', 'Preview this time'].every(
          (l) => items.some((x) => x.startsWith(l)),
        ),
      `9. right-clicking the ghost opens its menu (${items.join(' | ')})`,
    );
    if (items.length > 0) await menu.getByRole('menuitem', { name: /^Add node here/ }).click();
    const plan = await probe(page, 'plan', 'ship-2');
    const sel = await selectedRef(page);
    check(
      plan.length === before + 1 &&
        !!ghost &&
        plan.some((n) => Math.abs(n.t - ghost.t) < 1e-6) &&
        sel?.kind === 'node',
      `9. Add node here adds a node at the ghost's time and selects it (${before} → ${plan.length})`,
    );
  }
}

await smoke('Map', run);
