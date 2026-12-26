// Headless-browser checks of a generated system: sprint 13's smoke test (planning/sprint-13.md,
// "Tests", Smoke, and "done when" 3).
//
//   npm run smoke
//
// New game ▾ → Generated system… from a fixed seed (42: a red dwarf with a tight chain of eleven
// planets), the stand-in mothership flown at its planet, the star's colour and its inspector
// (S13-29, S13-30), a planet's generic look up close from its present-day surface (S15-34), an
// atmosphere shell coloured by its main gas (S15-35), its deposits with the developer setting on
// (S16-31), the whole system zoomed out, and a porkchop
// transfer planned from the stand-in's planet to the next one out. Flying the transfer
// is in gameplay/game/generated.done.test.ts. Screenshots generated-1-start.png to
// generated-4-transfer.png.

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url } from './lib.mjs';

/**
 * A red dwarf, 0.33 M☉; the stand-in orbits gen-p1 at 0.09 AU, gen-p2 is at 0.14 AU. gen-p2's
 * surface is icy and airless; gen-p4 is icy under thin nitrogen.
 */
const SEED = '42';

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

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The Selection tab's heading and section IDs. */
const panel = (page) =>
  page.evaluate(() => {
    const p = document.querySelector('#inspector [role="tabpanel"]');
    return {
      tab: p?.getAttribute('data-tabpanel') ?? null,
      sections: [...(p?.querySelectorAll('section[data-section-id]') ?? [])].map((s) =>
        s.getAttribute('data-section-id'),
      ),
      heading: p?.querySelector('h3')?.textContent ?? null,
      text: p?.textContent ?? '',
    };
  });

/** Focuses a body, then turns the wheel until its disc is `radiusPx` in radius (in) or less. */
async function zoomTo(page, id, radiusPx) {
  await store(page, (g, id) => g.view.getState().focusOn({ kind: 'body', id }), id);
  await until(async () => !(await probe(page, 'camera')).animating, 3000);
  const c = await page.locator('main canvas').boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  const settled = async () => {
    const cam = await probe(page, 'camera');
    return Math.abs(Math.log10(cam.distance / cam.targetDistance)) < 1e-4;
  };
  const inward = (await probe(page, 'body', id)).disc < radiusPx;
  for (let i = 0; i < 60; i++) {
    const disc = (await probe(page, 'body', id)).disc;
    if (inward ? disc >= radiusPx : disc <= radiusPx) break;
    await page.mouse.wheel(0, inward ? -100 : 100);
    await until(settled, 2000);
  }
}

async function openTool(page, name) {
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  return page.getByRole('region', { name: `${name} tool` });
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);

  // 1. New game ▾ → Generated system…, seed 42, Create (confirming, as the sandbox is unsaved).
  await store(page, (g) => g.view.getState().openMenu());
  const menu = page.getByRole('dialog', { name: 'Game menu' });
  await menu.getByRole('button', { name: 'New game ▾' }).click();
  await page.getByRole('menuitem', { name: 'Generated system…' }).click();
  await page.locator('#generated-seed').fill(SEED);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const confirm = page.getByRole('group', { name: 'Confirm new game' });
  if (await confirm.count()) await confirm.getByRole('button', { name: 'New game' }).click();
  const made = await until(
    () =>
      store(page, (g) => {
        const w = g.world.getState();
        return w.world.system.rootId === 'gen-star' ? w.scenario.params : null;
      }),
    15_000,
  );
  const seedShown = (await menu.textContent())?.includes(`seed ${SEED}`);
  if (await menu.count()) await menu.getByRole('button', { name: 'Resume' }).click();
  await freeze(page, true);
  await sleep(1000);
  const start = await store(page, (g) => {
    const w = g.world.getState().world;
    const ships = Object.values(w.ships);
    const active = g.view.getState().activeShipId;
    return {
      earth: 'earth' in w.system.bodies,
      ships: ships.map((s) => s.name),
      active,
      planet: ships[0]?.orbit.parentId,
      focus: g.view.getState().focus,
    };
  });
  check(
    made?.kind === 'generated' && made.seed === SEED && seedShown,
    `1. Generated system… made seed ${made?.seed}'s system, the seed shown in the menu (${seedShown})`,
  );
  check(
    !start.earth &&
      start.ships.join() === 'Mothership' &&
      start.active === 'ship-1' &&
      start.planet === 'gen-p1',
    `1. no Earth, one ship, the stand-in "${start.ships.join()}", flown, at ${start.planet}`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-1-start.png') });

  // 2. The star: coloured by its temperature (a red dwarf: red over blue), and its inspector.
  await store(page, (g) => g.view.getState().select({ kind: 'body', id: 'gen-star' }));
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  await sleep(300);
  let p = await panel(page);
  check(
    p.sections[0] === 'body.star' &&
      /Spectral typeM \(red dwarf\)/.test(p.text) &&
      /Luminosity0\.0\d+ L☉/.test(p.text) &&
      /Temperature[\d,]+ K/.test(p.text) &&
      /Mass0\.3\d\d M☉/.test(p.text) &&
      /M-type star/.test(p.text),
    `2. the star's inspector shows its type, luminosity, temperature and mass (${p.text.match(/Spectral type.*?M☉/)?.[0]})`,
  );
  await zoomTo(page, 'gen-star', 150);
  const star = await probe(page, 'bodySphere', 'gen-star');
  const [r, g, b] = rgb(star?.color ?? '#000000');
  check(
    star?.textured && r === 255 && b < g && g < 220,
    `2. the star borrows the Sun's map, tinted ${star?.color}; its light ${star?.light}`,
  );

  // 3. A planet up close: the generic look of its present-day surface, tinted, no shell for no
  // air, and its inspector.
  const worldOf = (id) =>
    store(page, (g, id) => g.world.getState().world.system.bodies[id].world, id);
  await store(page, (g) => g.view.getState().select({ kind: 'body', id: 'gen-p2' }));
  await zoomTo(page, 'gen-p2', 200);
  await until(async () => (await probe(page, 'bodySphere', 'gen-p2'))?.textured, 10_000);
  const planet = await probe(page, 'bodySphere', 'gen-p2');
  const textures = await probe(page, 'bodyTextures');
  const icy = await worldOf('gen-p2');
  p = await panel(page);
  check(
    planet?.textured &&
      planet.color !== '#ffffff' &&
      icy?.surface === 'icy' &&
      planet.generic === 'icy' &&
      Object.keys(textures).some((t) => /generic\/icy/.test(t)),
    `3. gen-p2 (${p.heading}), ${icy?.surface}, wears the generic ${planet?.generic} map tinted ${planet?.color}`,
  );
  check(
    icy?.atmosphere.main === 'none' && planet.atmosphere === null,
    `3. with no air (${icy?.atmosphere.main}) it has no atmosphere shell (${planet?.atmosphere})`,
  );
  check(
    p.heading === 'Amiar II' && !p.sections.includes('body.star'),
    `3. its inspector: "${p.heading}", with no Star section`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-2-planet.png') });

  // 3a. Settings → Developer → Show generator history (decision 646): the planet's Deposits, after
  // its History, closed at first, a line per deposit.
  const deposits = await store(
    page,
    (g) => g.world.getState().world.system.bodies['gen-p2'].deposits ?? [],
  );
  const hadNone = !p.sections.includes('body.deposits');
  await store(page, (g) => g.view.getState().openMenu());
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu.getByRole('checkbox', { name: 'Show generator history' }).check();
  await store(page, (g) => g.view.getState().closeMenu());
  const inspector = page.locator('#inspector');
  const depositToggle = inspector.getByRole('button', { name: 'Deposits', exact: true });
  await depositToggle.waitFor();
  p = await panel(page);
  const closed = (await depositToggle.getAttribute('aria-expanded')) === 'false';
  await depositToggle.click();
  const depositList = inspector.getByRole('list', { name: 'Deposits of Amiar II' });
  await depositList.waitFor();
  await depositList.scrollIntoViewIfNeeded();
  const depositLines = await depositList.getByRole('listitem').allTextContents();
  check(
    hadNone &&
      closed &&
      p.sections.at(-1) === 'body.deposits' &&
      p.sections.at(-2) === 'body.history' &&
      deposits.length > 0 &&
      depositLines.length === deposits.length &&
      depositLines.every((l) => / · .+ · .+ · .+ t, (small|medium|large|huge) · ./.test(l)),
    `3a. with the developer setting on, gen-p2's Deposits section follows History, closed at first, with ${depositLines.length} lines ("${depositLines[0]}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-2b-deposits.png') });
  await store(page, (g) => g.view.getState().openMenu());
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu.getByRole('checkbox', { name: 'Show generator history' }).uncheck();
  await store(page, (g) => g.view.getState().closeMenu());

  // 3b. A planet with air: its shell is coloured by its main gas (nitrogen: blue).
  await zoomTo(page, 'gen-p4', 200);
  await until(async () => (await probe(page, 'bodySphere', 'gen-p4'))?.atmosphere, 10_000);
  const airy = await probe(page, 'bodySphere', 'gen-p4');
  const air = (await worldOf('gen-p4'))?.atmosphere;
  check(
    air?.main === 'nitrogen' &&
      airy?.atmosphere === true &&
      airy.atmosphereStyle?.color === '#7fb2ff' &&
      airy.generic === 'icy',
    `3. gen-p4, under ${air?.pressure?.toFixed(2)} bar of ${air?.main}, has a shell coloured ${airy?.atmosphereStyle?.color}`,
  );

  // 4. The whole system: zoomed out from the star until the outer planet is near its centre.
  await zoomTo(page, 'gen-star', 0.5);
  const outer = await store(page, (g) => {
    const { bodies } = g.world.getState().world.system;
    return bodies['gen-star'].childIds.filter((id) => bodies[id].class === 'planet').at(-1);
  });
  for (let i = 0; i < 30; i++) {
    const s = await probe(page, 'body', outer);
    const c = await page.locator('main canvas').boundingBox();
    if (Math.hypot(s.x - c.width / 2, s.y - c.height / 2) < 0.4 * c.height) break;
    await page.mouse.wheel(0, 100);
    await sleep(200);
  }
  const labels = (await probe(page, 'labels')).map((l) => l.id);
  const planets = labels.filter((l) => /^gen-p\d+$/.test(l)).length;
  check(
    labels.includes('gen-star') && planets >= 3,
    `4. zoomed out, the star and ${planets} planets are labelled`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-3-system.png') });

  // 5. The stand-in plans a transfer to the next planet out: the porkchop's cheapest cell meets
  // it, and Apply adds the departure and the capture.
  await store(page, (g) => {
    const w = g.world.getState();
    w.setTarget('ship-1', { kind: 'body', id: 'gen-p2' });
    g.view.getState().focusOn({ kind: 'ship', id: 'ship-1' });
    g.view.getState().setInspectorTab('active');
  });
  await openTool(page, 'Porkchop planner');
  await until(async () => (await probe(page, 'porkchop'))?.progress === 1, 30_000);
  const pc = await probe(page, 'porkchop');
  await probe(page, 'pickCell', pc.min.i, pc.min.j);
  const draft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 15_000);
  const meets = draft?.segments.some(
    (s) => s.endEvent === 'soi-enter' && s.endTargetId === 'gen-p2',
  );
  check(
    pc?.case === 'ejection' &&
      draft?.nodes.map((n) => n.label).join() === 'Departure,Capture' &&
      meets,
    `5. the porkchop's cheapest cell (${pc?.min?.dv.toFixed(2)} km/s) leaves gen-p1 and meets gen-p2 (${draft?.nodes.map((n) => `${n.label} ${n.dv.toFixed(2)}`).join(', ')})`,
  );
  await page
    .getByRole('region', { name: 'Porkchop planner tool' })
    .getByRole('button', { name: 'Apply' })
    .click();
  await sleep(300);
  const plan = await store(page, (g) => g.world.getState().world.ships['ship-1'].plan.length);
  check(plan === 2, `5. Apply adds the departure and the capture to the stand-in's plan (${plan})`);
  await page.screenshot({ path: resolve(outDir, 'generated-4-transfer.png') });
}

smoke('Generated', run);
