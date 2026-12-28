// Headless-browser checks of generated worlds' own maps (sprint 16d; planning/sprint-16d.md, "Tests",
// Smoke): a cratered planet and a moon of old ice up close wear maps of their own, in sizes that follow
// the disc; the same after a reload; the shared maps with Settings → Graphics → Surface detail on
// Generic, and for a kind not drawn yet; the largest size on High; a new system drops the old one's; and in it, a world
// with seas and a gas giant. Screenshots surfaces-1-cratered.png to surfaces-6-giant.png.
//
//   node test/smoke/run.mjs surfaces

import { resolve } from 'node:path';
import { findSystem } from './find.mjs';
import { freeze, outDir, smoke, url } from './lib.mjs';

/**
 * A system with a cratered planet, a moon of old ice with basins, and a volcanic world, whose kind isn't
 * drawn until the sprint's step 7 (then: check 4 needs a kind that still isn't, or goes).
 */
const { seed: SEED, found } = findSystem(
  'a cratered planet, a large moon of old ice and a volcanic world',
  ({ system }) => {
    const worlds = Object.values(system.bodies).filter((b) => b.world);
    const first = (test) => worlds.find(test)?.id;
    const rock = first((b) => b.class === 'planet' && b.world.surface === 'cratered');
    const ice = first(
      (b) =>
        b.class !== 'planet' &&
        b.world.surface === 'cratered-ice' &&
        b.world.cratering?.basins > 1 &&
        b.radius > 800,
    );
    const other = first((b) => b.world.surface === 'volcanic');
    return rock && ice && other && { rock, ice, other };
  },
);
/** Another system to change to, with a world of seas and land and a gas giant to look at. */
const { seed: NEXT, found: next } = findSystem(
  'a continental planet and a gas giant',
  ({ system, summary }) => {
    const sea = Object.values(system.bodies).find(
      (b) => b.world?.surface === 'continental' && b.world.water.cover > 0.2,
    )?.id;
    const giant = summary.planets.find((p) => p.kind === 'gas-giant')?.id;
    return sea && giant && { sea, giant };
  },
);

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

async function start(page, seed) {
  await probe(page, 'generated', seed);
  await until(
    () =>
      page.evaluate((s) => window.__spaceGame.world.getState().scenario.params.seed === s, seed),
    15_000,
  );
  await freeze(page, true);
  await sleep(500);
}

/** Looks at a body from its lit side, its disc about `px` in radius. */
async function look(page, id, px) {
  await page.evaluate((id) => {
    const v = window.__spaceGame.view.getState();
    v.select({ kind: 'body', id });
    v.focusOn({ kind: 'body', id });
  }, id);
  await until(async () => !(await probe(page, 'camera')).animating, 5000);
  const [x, y] = (await probe(page, 'body', id)).world;
  const { disc } = await probe(page, 'body', id);
  const { distance } = await probe(page, 'camera');
  await probe(page, 'setCamera', {
    yaw: Math.atan2(-y, -x) + 0.5,
    pitch: 0.2,
    distance: (distance * disc) / px,
  });
  // The first guess is off where the disc is large; from there it is close.
  await sleep(300);
  const near = await probe(page, 'body', id);
  await probe(page, 'setCamera', {
    distance: ((await probe(page, 'camera')).distance * near.disc) / px,
  });
  await sleep(300);
}

const reaches = (page, id, level) =>
  until(async () => {
    const s = await probe(page, 'surface', id);
    return s?.level === level && s;
  }, 30_000);

async function setDetail(page, name) {
  await page.evaluate(() => window.__spaceGame.view.getState().openMenu());
  const menu = page.getByRole('dialog', { name: 'Game menu' });
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu
    .getByRole('group', { name: 'Surface detail' })
    .getByRole('button', { name, exact: true })
    .click();
  await page.evaluate(() => window.__spaceGame.view.getState().closeMenu());
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await start(page, SEED);

  // 1. A cratered planet: its own map, the middle size at a disc of 250 px.
  await look(page, found.rock, 250);
  const rock = await reaches(page, found.rock, 1);
  let sphere = await probe(page, 'bodySphere', found.rock);
  check(
    rock && rock.width === 1024 && sphere.textured && sphere.generic === null,
    `1. ${SEED}'s ${found.rock} wears its own map, ${rock?.width} px wide, not a generic one (${sphere.generic})`,
  );
  check(
    sphere.color === '#ffffff',
    `1. its map is drawn in its own colours, untinted (${sphere.color})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-1-cratered.png') });

  // 2. A small disc wears the least map. Focusing brings a world close first, so with the maps off.
  await setDetail(page, 'Generic');
  await look(page, found.ice, 12);
  await setDetail(page, 'Standard');
  const small = await reaches(page, found.ice, 0);
  await sleep(500);
  const still = await probe(page, 'surface', found.ice);
  check(
    small?.width === 128 && still.level === 0 && still.asked === null,
    `2. ${found.ice}, 24 px across, wears a map ${small?.width} px wide, and asks for no larger one`,
  );

  // 3. Up close, the middle one, and another world's is another map.
  await look(page, found.ice, 300);
  const ice = await reaches(page, found.ice, 1);
  check(
    ice && ice.hash !== rock?.hash && ice.features.length > 1,
    `3. ${found.ice} up close wears its own (${ice?.hash}, the planet's ${rock?.hash}), with ${ice?.features.length} features`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-2-old-ice.png') });

  // 4. A kind not drawn yet keeps the generic map.
  await look(page, found.other, 100);
  await until(async () => (await probe(page, 'bodySphere', found.other))?.textured, 10_000);
  sphere = await probe(page, 'bodySphere', found.other);
  check(
    sphere.textured &&
      sphere.generic === 'volcanic' &&
      (await probe(page, 'surface', found.other)) === null,
    `4. ${found.other}, of a kind not drawn yet, wears the generic ${sphere.generic} map`,
  );

  // 5. After a reload, the same map, pixel for pixel.
  await page.reload();
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await start(page, SEED);
  await look(page, found.ice, 300);
  const again = await reaches(page, found.ice, 1);
  check(
    !!ice && again?.hash === ice.hash,
    `5. the same map after a reload (${again?.hash}, ${ice?.hash})`,
  );

  // 6. Surface detail: Generic puts the shared map back; High gives the largest size.
  await setDetail(page, 'Generic');
  await until(async () => (await probe(page, 'bodySphere', found.ice)).generic, 5000);
  await until(async () => (await probe(page, 'bodySphere', found.ice)).textured, 10_000);
  sphere = await probe(page, 'bodySphere', found.ice);
  const none = await probe(page, 'surfaces');
  check(
    sphere.textured &&
      sphere.generic === 'old-ice' &&
      sphere.color !== '#ffffff' &&
      Object.values(none.textures).every((n) => n === 0),
    `6. on Generic it wears the ${sphere.generic} map, tinted ${sphere.color}, and no map of its own is on the GPU (${JSON.stringify(none.textures)})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-3-generic.png') });
  await setDetail(page, 'High');
  const high = await reaches(page, found.ice, 2);
  check(high?.width === 2048, `6. on High, 600 px across, its map is ${high?.width} px wide`);
  await page.screenshot({ path: resolve(outDir, 'surfaces-4-old-ice-high.png') });
  await setDetail(page, 'Standard');
  const back = await reaches(page, found.ice, 1);
  check(back?.hash === ice?.hash, '6. and on Standard the middle one again');

  // 7. A new system: the old one's maps are gone.
  const before = await probe(page, 'surfaces');
  await start(page, NEXT);
  const after = await probe(page, 'surfaces');
  const old = new Set(before.kept.map((k) => k.key));
  check(
    before.kept.length > 0 && after.kept.every((k) => !old.has(k.key)),
    `7. a new system drops the ${before.kept.length} maps kept (${after.kept.length} of its own since)`,
  );

  // 8. In it, a world with seas and a gas giant wear maps of their own, each with its features.
  for (const [id, kind, shot] of [
    [next.sea, 'sea', 'surfaces-5-seas.png'],
    [next.giant, 'storm', 'surfaces-6-giant.png'],
  ]) {
    await look(page, id, 300);
    const own = await reaches(page, id, 1);
    sphere = await probe(page, 'bodySphere', id);
    const kinds = own ? own.features.map((f) => f.kind) : [];
    check(
      own?.width === 1024 &&
        sphere.generic === null &&
        (kind === 'storm' ? kinds.every((k) => k === 'storm') : kinds.includes(kind)),
      `8. ${NEXT}'s ${id} wears its own map (${own?.hash}), with ${kinds.filter((k) => k === kind).length} of ${kind}`,
    );
    await page.screenshot({ path: resolve(outDir, shot) });
  }
}

await smoke('Generated surfaces (sprint 16d)', run);
