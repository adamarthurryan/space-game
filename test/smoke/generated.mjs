// Headless-browser checks of a generated system: sprint 13's smoke test (planning/sprint-13.md,
// "Tests", Smoke, and "done when" 3).
//
//   npm run smoke
//
// New game ▾ → Generated system… from a fixed seed (42: a red dwarf with a tight chain of eleven
// planets), the stand-in mothership flown at its planet, the star's colour and its inspector
// (S13-29, S13-30), a planet's generic look up close from its present-day surface (S15-34), an
// atmosphere shell coloured by its main gas (S15-35), its deposits with the developer setting on
// (S16-31) and where each lies (S16d-4), the whole system zoomed out, and a porkchop
// transfer planned from the stand-in's planet to the next one out. Flying the transfer
// is in gameplay/game/generated.done.test.ts. Then sprint 16b's play (planning/sprint-16b.md, step
// 6): the same system's companion star framed, zoomed out from and targeted, and a red
// giant up close with a transfer planned round it, each run at ×10⁷. Then its step 8: the companion's
// light, the giant's inspector, a ringed giant lit and from behind, and the real system's
// belts. Then sprint 16c's moons (planning/sprint-16c.md, step 7): a resonant chain's moon, its
// traits and character line, old ice on a map of its own (sprint 16d), and a hazy Titan. Screenshots
// generated-1-start.png to generated-14-titan.png.

import { resolve } from 'node:path';
import { findSystem } from './find.mjs';
import { freeze, outDir, smoke, url } from './lib.mjs';

/**
 * A red dwarf, 0.33 M☉; the stand-in orbits gen-p1 at 0.09 AU, gen-p2 is at 0.14 AU. Since
 * sprint 16c's step 9b (S16c-48) gen-p4 is icy under 2.1 bar of nitrogen and gen-p6 icy under 0.3
 * bar of it (generator 12 before it: gen-p2 an ocean under carbon dioxide, gen-p3 icy under a
 * thinner one; before that, gen-p2 was icy and gen-p4 icy under nitrogen). Since generator 10 it has a companion
 * star, Amiar B, an M dwarf at 150 AU.
 */
const SEED = '42';
/**
 * A red giant with no companion, over 15 Suns across, and a second planet within 5 AU, so that the
 * porkchop finds a transfer from the first.
 */
const RED_GIANT = findSystem(
  'a lone red giant with near planets',
  ({ system, record: { summary } }) => {
    const { late, companion } = summary.star;
    const second = summary.planets[1] && system.bodies[summary.planets[1].id].orbit;
    return late?.phase === 'red-giant' && !companion && late.radius > 15 && second?.a < 5 * 1.496e8;
  },
);
/** A gas giant with bright ice rings. */
const RINGED = findSystem(
  'a gas giant with bright ice rings',
  ({
    record: {
      summary: { planets, rings },
    },
  }) =>
    rings.find(
      (r) =>
        r.kind === 'bright' &&
        r.composition === 'ice' &&
        planets.some((p) => p.id === r.planetId && p.kind === 'gas-giant'),
    )?.planetId,
);
const moonOf = (what, test) =>
  findSystem(
    what,
    ({ record: { summary } }) => summary.moons.find((m) => m.world && test(m.world))?.id,
  );
/** Sprint 16c: an Io, volcanic and kept warm by the tides of its resonant chain. */
const CHAIN = moonOf(
  'an Io in a resonant chain',
  (w) =>
    w.surface === 'volcanic' &&
    w.traits.includes('resonant') &&
    w.traits.includes('tidally-heated'),
);
/** Old, dark, cratered ice, never separated, with basins. */
const OLD_ICE = moonOf(
  'a moon of old unlayered ice',
  (w) =>
    w.surface === 'cratered-ice' &&
    w.traits.includes('unlayered') &&
    w.cratering?.level === 'saturated' &&
    w.cratering.basins > 1,
);
/** A hazy Titan under nitrogen. */
const TITAN = moonOf(
  'a hazy Titan',
  (w) =>
    w.atmosphere.main === 'nitrogen' && w.atmosphere.pressure > 0.1 && w.traits.includes('hazy'),
);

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

  // 3. A planet up close: a map of its own, in its own colours, a shell only for air, and its
  // inspector.
  const worldOf = (id) =>
    store(page, (g, id) => g.world.getState().world.system.bodies[id].world, id);
  await store(page, (g) => g.view.getState().select({ kind: 'body', id: 'gen-p4' }));
  await zoomTo(page, 'gen-p4', 200);
  const drawn = (sphere) => sphere?.textured && sphere.generic === null;
  await until(async () => drawn(await probe(page, 'bodySphere', 'gen-p4')), 20_000);
  const planet = await probe(page, 'bodySphere', 'gen-p4');
  const icy = await worldOf('gen-p4');
  p = await panel(page);
  check(
    planet?.textured &&
      planet.color === '#ffffff' &&
      icy?.surface === 'icy' &&
      planet.generic === null &&
      (await probe(page, 'surface', 'gen-p4')) !== null,
    `3. gen-p4 (${p.heading}), ${icy?.surface}, wears a map of its own, untinted (${planet?.color}), not a shared one (${planet?.generic})`,
  );
  // Since step 9b it keeps 2.1 bar of nitrogen.
  check(
    icy?.atmosphere.main !== undefined &&
      (icy.atmosphere.main === 'none') === (planet.atmosphere === null),
    `3. its air (${icy?.atmosphere.main}) has a shell exactly when there is one (${planet?.atmosphere})`,
  );
  check(
    p.heading === 'Amiar IV' && !p.sections.includes('body.star'),
    `3. its inspector: "${p.heading}", with no Star section`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-2-planet.png') });

  // 3a. Settings → Developer → Show generator history (decision 646): the planet's Deposits, after
  // its History, closed at first, a line per deposit.
  const deposits = await store(
    page,
    (g) => g.world.getState().world.system.bodies['gen-p4'].deposits ?? [],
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
  const depositList = inspector.getByRole('list', { name: 'Deposits of Amiar IV' });
  await depositList.waitFor();
  await depositList.scrollIntoViewIfNeeded();
  const depositLines = await depositList.getByRole('listitem').allTextContents();
  check(
    hadNone &&
      closed &&
      p.sections.at(-1) === 'body.features' &&
      p.sections.at(-2) === 'body.deposits' &&
      p.sections.at(-3) === 'body.history' &&
      deposits.length > 0 &&
      depositLines.length === deposits.length &&
      depositLines.every((l) => / · .+ · .+ · .+ t, (small|medium|large|huge) · ./.test(l)),
    `3a. with the developer setting on, gen-p4's Deposits section follows History, closed at first, with ${depositLines.length} lines ("${depositLines[0]}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-2b-deposits.png') });
  // …and under them where each lies (sprint 16d), worked out in the worker.
  await inspector.getByRole('button', { name: 'Features', exact: true }).click();
  const siteList = inspector.getByRole('list', { name: 'Where the deposits of Amiar IV lie' });
  await siteList.waitFor({ timeout: 20_000 });
  await siteList.scrollIntoViewIfNeeded();
  const siteLines = await siteList.getByRole('listitem').allTextContents();
  check(
    siteLines.length === deposits.length &&
      siteLines.every((l) => / · (in|on) .+ · \d+° [NS], \d+° [EW] · ./.test(l)),
    `3a. its Features section says where each lies ("${siteLines[0]}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-2c-features.png') });
  await store(page, (g) => g.view.getState().openMenu());
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu.getByRole('checkbox', { name: 'Show generator history' }).uncheck();
  await store(page, (g) => g.view.getState().closeMenu());

  // 3b. A planet with air: its shell is coloured as its air scatters light (nitrogen: blue, like the Earth's).
  await zoomTo(page, 'gen-p6', 200);
  await until(async () => (await probe(page, 'bodySphere', 'gen-p6'))?.atmosphere, 10_000);
  await until(async () => drawn(await probe(page, 'bodySphere', 'gen-p6')), 20_000);
  const airy = await probe(page, 'bodySphere', 'gen-p6');
  const air = (await worldOf('gen-p6'))?.atmosphere;
  const shell = [1, 3, 5].map((k) => parseInt(airy?.atmosphereStyle?.color.slice(k, k + 2), 16));
  check(
    air?.main === 'nitrogen' &&
      airy?.atmosphere === true &&
      shell[2] === 255 &&
      shell[1] < shell[2] &&
      shell[0] < shell[1] &&
      airy.generic === null,
    `3. gen-p6, under ${air?.pressure?.toFixed(2)} bar of ${air?.main}, has a shell coloured ${airy?.atmosphereStyle?.color}`,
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
  const t5 = await planTransfer(page, 'gen-p2');
  check(
    t5.ok,
    `5. the porkchop's cheapest cell (${t5.min?.toFixed(2)} km/s) leaves gen-p1 and meets gen-p2 (${t5.nodes})`,
  );
  check(
    t5.plan === 2,
    `5. Apply adds the departure and the capture to the stand-in's plan (${t5.plan})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-4-transfer.png') });

  await binary(page, check);
  await redGiant(page, check);
  await ringedGiant(page, check);
  await realBelts(page, check);
  await moons(page, check);
}

/**
 * 6. Sprint 16b's companion star (S16b-24, S16b-48), in the same system: seed 42's star is one of a
 * wide binary. Its row in the tree, its framing with the main star in view, the farthest zoom with
 * its whole orbit on screen, its sphere of influence, a tool aimed at it, and a year or so at ×10⁷.
 */
async function binary(page, check) {
  const row = page.getByRole('treeitem', { name: /^Amiar B/ });
  // Off screen from the ship's close view, so focusing it moves to its framing.
  await store(page, (g) => g.view.getState().focusOn({ kind: 'ship', id: 'ship-1' }));
  await cameraStill(page);
  await page.getByRole('tab', { name: 'System' }).click();
  const rows = await row.count();
  await row.dblclick();
  await cameraStill(page);
  const c = await page.locator('main canvas').boundingBox();
  const inView = (p) => p.x > 0 && p.x < c.width && p.y > 0 && p.y < c.height;
  const orbit = await store(page, (g) => {
    const b = g.world.getState().world.system.bodies['gen-companion'];
    return { ...b.orbit, soi: b.soiRadius };
  });
  let cam = await probe(page, 'camera');
  let main = await probe(page, 'body', 'gen-star');
  let labels = (await probe(page, 'labels')).map((l) => l.id);
  check(
    rows === 1 &&
      cam.focusId === 'gen-companion' &&
      Math.abs(cam.distance / (3 * orbit.a * (1 + orbit.e)) - 1) < 1e-3 &&
      inView(main) &&
      labels.includes('gen-companion') &&
      labels.includes('gen-star'),
    `6. the companion star, focused from the tree, is framed with the main star in view (${(cam.distance / 1.496e8).toFixed(0)} AU out; labels ${labels.slice(0, 3).join(', ')})`,
  );
  await store(page, (g) => g.view.getState().setLayer('soiSpheres', true));
  await sleep(500);
  await page.screenshot({ path: resolve(outDir, 'generated-5-companion.png') });
  await store(page, (g) => g.view.getState().setLayer('soiSpheres', false));

  // Its own dim light, in its colour, where it is (S16b-4).
  const [light, main0] = [
    await probe(page, 'bodySphere', 'gen-companion'),
    await probe(page, 'bodySphere', 'gen-star'),
  ];
  const fill = light?.fills[0];
  check(
    light?.fills.length === 1 &&
      fill.id === 'gen-companion' &&
      fill.intensity > 0.05 &&
      fill.intensity <= 0.75 &&
      Math.hypot(...fill.position) < 1e-3 * orbit.a &&
      main0?.textured,
    `6. the companion casts a second light, ${fill?.color}, of ${fill?.intensity.toFixed(2)} against the main star's 3`,
  );

  // All the way out: the companion's whole orbit fits, from the main star.
  await store(page, (g) => g.view.getState().focusOn({ kind: 'body', id: 'gen-star' }));
  await zoomOut(page);
  cam = await probe(page, 'camera');
  main = await probe(page, 'body', 'gen-star');
  const comp = await probe(page, 'body', 'gen-companion');
  labels = (await probe(page, 'labels')).map((l) => l.id);
  const halfHeight = cam.distance * Math.tan((25 * Math.PI) / 180);
  check(
    Math.abs(cam.distance / (5.2 * orbit.a) - 1) < 1e-3 &&
      halfHeight > orbit.a * (1 + orbit.e) &&
      inView(main) &&
      inView(comp) &&
      comp.marker &&
      !comp.merged &&
      labels.includes('gen-companion'),
    `6. zoomed all the way out (${(cam.distance / 1.496e8).toFixed(0)} AU), the companion's whole orbit fits, both stars marked`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-6-binary.png') });

  // The companion as a target: the porkchop runs and opens with values in it.
  await store(page, (g) => {
    const w = g.world.getState();
    for (const n of [...w.world.ships['ship-1'].plan]) w.deleteNode('ship-1', n.id);
    w.setTarget('ship-1', { kind: 'body', id: 'gen-companion' });
    g.view.getState().setInspectorTab('active');
  });
  const tool = await openTool(page, 'Porkchop planner');
  await until(async () => (await probe(page, 'porkchop'))?.progress === 1, 30_000);
  const pc = await probe(page, 'porkchop');
  check(
    pc?.case === 'ejection' && pc.min?.dv > 0,
    `6. the companion can be a target: its porkchop's cheapest cell is ${pc?.min?.dv.toFixed(0)} km/s`,
  );
  await tool.press('Escape');
  await store(page, (g) => g.world.getState().setTarget('ship-1', null));
  await fastWarp(page, check, '6');
}

/**
 * 7. A red giant (S16b-25's size and tint, as far as step 6 goes): the first lone one with planets
 * (`RED_GIANT`). The stand-in starts clear of it, the star fills the view up close, and the stand-in plans
 * a transfer to the next planet out.
 */
async function redGiant(page, check) {
  await probe(page, 'generated', RED_GIANT.seed);
  await until(
    () => store(page, (g, s) => g.world.getState().scenario.params.seed === s, RED_GIANT.seed),
    15_000,
  );
  await sleep(1000);
  await cameraStill(page);
  const s = await store(page, (g) => {
    const { system, ships } = g.world.getState().world;
    const star = system.bodies['gen-star'];
    const home = system.bodies[ships['ship-1'].orbit.parentId];
    const planets = star.childIds
      .map((id) => system.bodies[id])
      .filter((b) => b.class === 'planet')
      .sort((a, b) => a.orbit.a - b.orbit.a);
    return {
      phase: star.star.phase,
      radius: star.radius,
      home: home.id,
      periapsis: home.orbit.a * (1 - home.orbit.e),
      next: planets[planets.indexOf(home) + 1]?.id,
    };
  });
  check(
    s.phase === 'red-giant' && s.radius > 1e7 && s.periapsis > 2 * s.radius,
    `7. ${RED_GIANT.seed}'s star is a ${s.phase} of ${(s.radius / 1.496e8).toFixed(2)} AU, and the stand-in's planet ${s.home} keeps ${(s.periapsis / s.radius).toFixed(1)} of its radii away`,
  );
  await zoomTo(page, 'gen-star', 150);
  const star = await probe(page, 'bodySphere', 'gen-star');
  const [r, g, b] = rgb(star?.color ?? '#000000');
  check(
    star?.textured && r === 255 && b < g && g < 220,
    `7. up close it is drawn at its size, tinted ${star?.color}`,
  );
  await store(page, (g) => g.view.getState().select({ kind: 'body', id: 'gen-star' }));
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  await sleep(300);
  const { text } = await panel(page);
  const au = Number(text.match(/Radius[\d.]+ R☉ \(([\d.]+) AU\)/)?.[1]);
  check(
    /[FG]-type star · red giant/.test(text) &&
      /Spectral type[FG] \(red giant\)/.test(text) &&
      Math.abs(au - s.radius / 1.496e8) < 0.006 &&
      /Mass lost0\.\d+ M☉/.test(text) &&
      !/dwarf/.test(text),
    `7. its inspector gives the phase, size and lost mass (${text.match(/Spectral type.*?Mass lost.*?M☉/)?.[0]})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-7-giant.png') });
  // With no companion, the farthest zoom is as it was.
  await zoomOut(page);
  const cam = await probe(page, 'camera');
  check(
    Math.abs(cam.distance / 5e10 - 1) < 1e-3,
    `7. with no companion, the farthest zoom is ${cam.distance.toExponential(1)} km`,
  );
  const t = await planTransfer(page, s.next);
  check(
    t.ok && t.plan === 2,
    `7. the stand-in plans a transfer from ${s.home} to ${s.next} (${t.min?.toFixed(2)} km/s; ${t.nodes})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-8-giant-transfer.png') });
  await store(page, (g) => {
    const w = g.world.getState();
    for (const n of [...w.world.ships['ship-1'].plan]) w.deleteNode('ship-1', n.id);
  });
  await fastWarp(page, check, '7');
}

/** 8. A giant with bright rings (S16b-27), lit and from behind, and its inspector's lines. */
async function ringedGiant(page, check) {
  const { seed, found: id } = RINGED;
  await probe(page, 'generated', seed);
  await until(
    () => store(page, (g, s) => g.world.getState().scenario.params.seed === s, seed),
    15_000,
  );
  await sleep(1000);
  await store(
    page,
    (g, id) => {
      g.view.getState().select({ kind: 'body', id });
      g.view.getState().focusOn({ kind: 'body', id });
    },
    id,
  );
  await cameraStill(page);
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  const { radius, rings } = await store(
    page,
    (g, id) => g.world.getState().world.system.bodies[id],
    id,
  );
  const [x, y] = (await probe(page, 'body', id)).world;
  const sunward = Math.atan2(-y, -x);
  await probe(page, 'setCamera', { yaw: sunward + 0.5, pitch: 0.4, distance: 7 * radius });
  const drawn = await until(
    async () => (await probe(page, 'bodySphere', id))?.rings && probe(page, 'bodySphere', id),
    10_000,
  );
  const { text } = await panel(page);
  const span = [rings.inner, rings.outer].map((r) => (r / radius).toFixed(1)).join(' to ');
  check(
    rings.kind === 'bright' && drawn?.rings === true,
    `8. ${seed}'s ${id} is drawn with its ${rings.kind} ${rings.composition} rings`,
  );
  check(
    /RingsBright, ice/.test(text) &&
      new RegExp(`Rings span${span} radii`).test(text) &&
      /Rings mass/.test(text),
    `8. its inspector describes them (${text.match(/RingsBright.*?radii/)?.[0]})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-9-rings.png') });
  await probe(page, 'setCamera', { yaw: sunward + 2.8, pitch: 0.3 });
  await sleep(500);
  await page.screenshot({ path: resolve(outDir, 'generated-10-rings-behind.png') });
}

/** 9. The real system's belts (S16b-26): drawn, named, not picked, off with their layer. */
async function realBelts(page, check) {
  await page.reload();
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await freeze(page, true);
  await store(page, (g) => {
    g.view.getState().select({ kind: 'body', id: 'sun' });
    g.view.getState().focusOn({ kind: 'body', id: 'sun' });
  });
  await cameraStill(page);
  const belts = async () => Object.fromEntries((await probe(page, 'belts')).map((b) => [b.id, b]));
  // The framing shows out to Neptune: the Kuiper belt.
  await probe(page, 'setCamera', { pitch: 0.8, distance: 1.6e10 });
  await sleep(1000);
  const far = await belts();
  await probe(page, 'setCamera', { distance: 1.3e9 });
  await sleep(1000);
  const near = await belts();
  check(
    far['kuiper-belt'].drawn &&
      far['kuiper-belt'].label === 'visible' &&
      near['main-belt'].drawn &&
      near['main-belt'].label === 'visible' &&
      near['main-belt'].alpha < 0.2,
    `9. the Kuiper belt is drawn and named from far out, the main belt closer in (opacity ${near['main-belt'].alpha.toFixed(2)})`,
  );
  const picked = (await probe(page, 'labels')).filter((l) => /belt/.test(l.id));
  check(picked.length === 0, "9. a belt's name is not a label to click");
  const { text, sections } = await panel(page);
  check(
    sections.includes('body.belts') && /Main BeltInner edge2\.100 AU/.test(text),
    `9. the Sun's inspector lists its belts`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-11-belts.png') });
  await page.getByText(/^Filters/).click();
  await page.getByRole('checkbox', { name: 'Belts' }).uncheck();
  await sleep(1000);
  const off = await belts();
  check(
    !off['main-belt'].drawn && off['main-belt'].label === 'hidden',
    '9. the Belts layer turns them off, names and all',
  );
}

/** Starts a game in a generated system by its seed, and selects and frames one of its bodies. */
async function openBody(page, seed, id) {
  await probe(page, 'generated', seed);
  await until(
    () => store(page, (g, s) => g.world.getState().scenario.params.seed === s, seed),
    15_000,
  );
  await sleep(1000);
  await store(
    page,
    (g, id) => {
      g.view.getState().select({ kind: 'body', id });
      g.view.getState().focusOn({ kind: 'body', id });
    },
    id,
  );
  await cameraStill(page);
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  await sleep(300);
  const world = await store(page, (g, id) => g.world.getState().world.system.bodies[id].world, id);
  return { world, ...(await panel(page)) };
}

/**
 * 10. Sprint 16c's moons (S16c-19, S16c-22): a resonant chain's moon shows its traits and its
 * character line in the inspector; old ice wears a map of its own (sprint 16d; the generic one is in
 * `surfaces.mjs`); a Titan shows its nitrogen and haze.
 * Trait rows capitalise only their first word, so they are matched in any case.
 */
async function moons(page, check) {
  const io = await openBody(page, CHAIN.seed, CHAIN.found);
  const traits = io.text.match(/Traits(.*?)(Going on now|Orbit)/)?.[1] ?? '';
  check(
    io.world?.traits.includes('resonant') && /resonant/i.test(traits),
    `10. ${CHAIN.seed}'s ${io.heading} is in a resonant chain (Traits: ${traits})`,
  );
  const line = await page
    .locator('#inspector [data-section-id="body.world"] p')
    .first()
    .textContent();
  check(
    /^An? .*moon.* in a resonant chain/.test(line ?? ''),
    `10. its World section opens with its character line ("${line}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-12-chain.png') });

  const id = OLD_ICE.found;
  const old = await openBody(page, OLD_ICE.seed, id);
  await zoomTo(page, id, 200);
  await until(async () => (await probe(page, 'bodySphere', id))?.textured, 10_000);
  const sphere = await probe(page, 'bodySphere', id);
  const own = await probe(page, 'surface', id);
  check(
    old.world?.surface === 'cratered-ice' &&
      sphere?.textured &&
      sphere.generic === null &&
      sphere.color === '#ffffff' &&
      typeof own?.level === 'number',
    `10. ${OLD_ICE.seed}'s ${old.heading}, ${old.world?.surface}, wears its own map, ${own?.width} px wide, untinted (${sphere?.color})`,
  );
  const craters = old.text.match(/Cratering(.*? km across)/)?.[1] ?? '';
  check(
    old.world?.cratering?.basins > 1 && /^Saturated with craters; \d+ basins/.test(craters),
    `10. its Physical section says how cratered it is (${craters})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-13-old-ice.png') });

  const titan = await openBody(page, TITAN.seed, TITAN.found);
  const air = titan.text.match(/Air(Nitrogen, [\d.]+ m?bar)/)?.[1];
  const titanTraits = titan.text.match(/Traits(.*?)(Going on now|Orbit)/)?.[1] ?? '';
  check(
    titan.world?.atmosphere.main === 'nitrogen' && !!air && /hazy/i.test(titanTraits),
    `10. ${TITAN.seed}'s ${titan.heading} is under ${air} and hazy (Traits: ${titanTraits})`,
  );
  await page.screenshot({ path: resolve(outDir, 'generated-14-titan.png') });
}

/** Waits until the camera has stopped moving and zooming. */
async function cameraStill(page) {
  await until(async () => {
    const c = await probe(page, 'camera');
    return !c.animating && Math.abs(Math.log10(c.distance / c.targetDistance)) < 1e-5;
  }, 10_000);
  await sleep(200);
}

/** Turns the wheel to the farthest zoom. */
async function zoomOut(page) {
  await cameraStill(page);
  const c = await page.locator('main canvas').boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 100);
  await cameraStill(page);
}

/** Runs at ×10⁷ for a while: the time moves on by months, and the ship still flies. */
async function fastWarp(page, check, step) {
  const t0 = await probe(page, 'simTime');
  await freeze(page, false);
  await store(page, (g) => g.world.getState().setWarpIndex(7));
  await until(async () => (await probe(page, 'simTime')) > t0 + 1.5e7, 20_000);
  await freeze(page, true);
  await store(page, (g) => g.world.getState().setWarpIndex(0));
  const days = ((await probe(page, 'simTime')) - t0) / 86_400;
  const status = (await probe(page, 'trajectory', 'ship-1')).status;
  check(
    days > 170 && status === 'coasting',
    `${step}. ×10⁷ runs (${days.toFixed(0)} days), the stand-in still ${status}`,
  );
}

/**
 * Targets a planet, opens the porkchop planner, picks its cheapest cell and applies it. `ok`: the
 * draft leaves with an ejection, meets the target and is a departure and a capture.
 */
async function planTransfer(page, targetId) {
  await store(
    page,
    (g, id) => {
      const w = g.world.getState();
      w.setTarget('ship-1', { kind: 'body', id });
      g.view.getState().focusOn({ kind: 'ship', id: 'ship-1' });
      g.view.getState().setInspectorTab('active');
    },
    targetId,
  );
  await openTool(page, 'Porkchop planner');
  await until(async () => (await probe(page, 'porkchop'))?.progress === 1, 30_000);
  const pc = await probe(page, 'porkchop');
  await probe(page, 'pickCell', pc.min.i, pc.min.j);
  const draft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 15_000);
  const meets = draft?.segments.some(
    (s) => s.endEvent === 'soi-enter' && s.endTargetId === targetId,
  );
  await page
    .getByRole('region', { name: 'Porkchop planner tool' })
    .getByRole('button', { name: 'Apply' })
    .click();
  await sleep(300);
  return {
    ok:
      pc?.case === 'ejection' &&
      draft?.nodes.map((n) => n.label).join() === 'Departure,Capture' &&
      !!meets,
    min: pc?.min?.dv,
    nodes: draft?.nodes.map((n) => `${n.label} ${n.dv.toFixed(2)}`).join(', '),
    plan: await store(page, (g) => g.world.getState().world.ships['ship-1'].plan.length),
  };
}

smoke('Generated', run);
