// Screenshots of the main screens at 1440 × 900, for the look-and-feel review (S10-28 in
// planning/archive/sprint-10.md). Manual: not part of `npm run smoke`, and its pictures are not committed.
//
//   node test/smoke/screens.mjs <out-dir>
//   SCREENS_DIR=<out-dir> node test/smoke/screens.mjs
//
// The pictures go to the folder given (default test/smoke/out/screens, git-ignored), named
// 01-start.png to 35-….png (27 on: three worlds through three telescopes, sprint 16e), so a before and an after run can be compared side by side.
// It fails only if the app can't be driven; it checks nothing else.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { findSystem } from './find.mjs';
import { freeze, launchBrowser, outDir, startServer, url } from './lib.mjs';

const dir = resolve(process.argv[2] ?? process.env.SCREENS_DIR ?? resolve(outDir, 'screens'));
mkdirSync(dir, { recursive: true });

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

/** Opens every collapsed inspector section (S10-27), so a picture shows all of them. */
async function openAllSections(page) {
  const closed = page.locator(
    'aside[aria-label="Inspector"] button[data-section][aria-expanded="false"]',
  );
  for (let n = await closed.count(); n > 0; n = await closed.count()) {
    await closed.first().click();
  }
}

async function shot(page, name) {
  await sleep(400);
  await page.screenshot({ path: resolve(dir, `${name}.png`) });
  console.log(`  ${name}.png`);
}

/** The active ship, selected (as A then a click would). */
const fly = (page, id) =>
  store(
    page,
    (g, id) => {
      g.view.getState().activate(id);
      g.view.getState().select({ kind: 'ship', id });
    },
    id,
  );

/** Turns the wheel until a body is about `share` of the map's height from its centre, the focus. */
async function zoomUntil(page, id, share) {
  const c = await page.locator('main canvas').boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  const reach = async () => {
    const s = await page.evaluate((id) => window.__spaceGame.body(id), id);
    return Math.hypot(s.x - c.width / 2, s.y - c.height / 2) / c.height;
  };
  const out = (await reach()) > share;
  for (let i = 0; i < 60 && (await reach()) > share === out; i++) {
    await page.mouse.wheel(0, out ? 100 : -100);
    await sleep(200);
  }
}

const focus = async (page, id) => {
  await store(
    page,
    (g, id) => {
      g.view.getState().select({ kind: 'body', id });
      g.view.getState().focusOn({ kind: 'body', id });
    },
    id,
  );
  await store(page, (g) => g.view.getState().setInspectorTab('selection'));
  await sleep(1500);
};

/**
 * Three systems with different histories (sprint 14): each whole, with its belts' and comets'
 * orbits, and the planet with the most large moons, if it has any.
 */
const migrated = (kind) =>
  findSystem(`${kind} migration`, ({ record: { summary } }) => summary.migration === kind).seed;
const SYSTEMS = [
  ['17', 'chain', 'Tavira'],
  ['18', 'grand-tack', migrated('grand-tack')],
  ['19', 'hot-giant', migrated('hot-giant')],
];

/** Six kinds of generated world close up (sprint 16d), each the first planet of its kind by seed. */
const WORLDS = ['continental', 'ocean', 'desert', 'volcanic', 'cratered', 'gaseous'].map(
  (surface, k) => {
    const { seed, found } = findSystem(`a ${surface} planet`, ({ system }) => {
      const id = Object.values(system.bodies).find(
        (b) => b.class === 'planet' && b.world?.surface === surface,
      )?.id;
      return id && { id };
    });
    return [`${20 + k}-world-${surface}`, seed, found.id];
  },
);

/** A generated world filling the map from its day side, wearing its largest map, and its clouds if it has any. */
async function closeUp(page, name, seed, id) {
  await store(page, (g, seed) => g.generated(seed), seed);
  await until(
    () => store(page, (g, seed) => g.world.getState().scenario.params.seed === seed, seed),
    15_000,
  );
  await store(page, (g) => g.view.getState().resetFilters());
  await focus(page, id);
  await until(() => store(page, (g) => !g.camera().animating), 5000);
  for (let k = 0; k < 2; k++) {
    await store(
      page,
      (g, id) => {
        const { world, disc } = g.body(id);
        g.setCamera({
          yaw: Math.atan2(-world[1], -world[0]) + 0.9,
          pitch: 0.2,
          distance: (g.camera().distance * disc) / 300,
        });
      },
      id,
    );
    await sleep(400);
  }
  await until(
    () =>
      store(
        page,
        (g, id) => {
          const s = g.surface(id);
          return (s.level === 2 || !s.groundShown) && (s.sky === null || s.clouds === 2);
        },
        id,
      ),
    40_000,
  );
  await shot(page, name);
}

async function run(page) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await sleep(1500);
  await shot(page, '01-start');

  // The body inspector: Earth from the System tab.
  await freeze(page, true);
  await store(page, (g) => {
    g.view.getState().select({ kind: 'body', id: 'earth' });
    g.view.getState().focusOn({ kind: 'body', id: 'earth' });
  });
  await shot(page, '02-body-inspector');

  // The ship inspector: Kestrel, active, with a node and its editor, in the Fleets tab.
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await fly(page, 'ship-1');
  const node = await store(page, (g) => {
    const w = g.world.getState();
    const r = w.addNode('ship-1', { t: w.world.clock.t + 1800 });
    if (!r.ok) return null;
    w.editNode('ship-1', r.value, { dv: { prograde: 0.25, normal: 0, radial: 0 } });
    return r.value;
  });
  await store(page, (g) => g.view.getState().focusOn({ kind: 'ship', id: 'ship-1' }));
  await shot(page, '03-ship-inspector');
  if (node) {
    await store(
      page,
      (g, id) => g.view.getState().select({ kind: 'node', shipId: 'ship-1', id }),
      node,
    );
    await shot(page, '04-node-editor');
    await fly(page, 'ship-1');
  }
  await openAllSections(page);
  await shot(page, '05-ship-inspector-all');

  // A tool panel: Plan ▾ → Change Ap, with its draft.
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name: 'Change Ap', exact: true }).click();
  await shot(page, '06-tool-panel');
  await page.keyboard.press('Escape');

  // The porkchop planner to Mars.
  await store(page, (g) => g.world.getState().setTarget('ship-1', { kind: 'body', id: 'mars' }));
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name: 'Porkchop planner', exact: true }).click();
  await until(() => page.evaluate(() => window.__spaceGame.porkchop()?.progress === 1), 30_000);
  await shot(page, '07-porkchop');
  await page.keyboard.press('Escape');

  // Rendezvous: Wren spawned 5 km behind Tern, targeting it.
  await store(page, (g) => g.world.getState().setTarget('ship-1', { kind: 'ship', id: 'ship-2' }));
  await page.getByRole('button', { name: 'Spawn ship…' }).click();
  await page.getByLabel('Preset').selectOption('near-target');
  await page.getByLabel('Name').fill('Wren');
  await shot(page, '08-spawn-form');
  await page.getByRole('button', { name: 'Spawn', exact: true }).click();
  const wren = await until(
    () =>
      store(
        page,
        (g) => Object.values(g.world.getState().world.ships).find((s) => s.name === 'Wren')?.id,
      ),
    3000,
  );
  if (wren) {
    await fly(page, wren);
    await store(
      page,
      (g, id) => g.world.getState().setTarget(id, { kind: 'ship', id: 'ship-2' }),
      wren,
    );
    await store(page, (g, id) => g.view.getState().focusOn({ kind: 'ship', id }), wren);
    await shot(page, '09-target-section');
  }

  // A fleet and its inspector.
  await store(page, (g) => {
    const w = g.world.getState();
    const r = w.createFleet('Survey');
    if (!r.ok) return;
    w.assignShip('ship-1', r.value);
    w.assignShip('ship-2', r.value);
    g.view.getState().select({ kind: 'fleet', id: r.value });
  });
  await shot(page, '10-fleet-inspector');

  // The alarm list, the Filters panel and a preview.
  await page.getByRole('button', { name: /^Alarms:/ }).click();
  await shot(page, '11-alarm-list');
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'System' }).click();
  await page.getByText('Filters', { exact: true }).click();
  await fly(page, 'ship-1');
  await store(page, (g) => {
    const t = g.world.getState().world.clock.t;
    g.view.getState().startPreview(t + 3 * 3600, true);
  });
  await shot(page, '12-filters-preview');
  await store(page, (g) => g.view.getState().endPreview());

  // The game menu, Settings and the shortcuts sheet.
  await store(page, (g) => g.view.getState().openMenu());
  await shot(page, '13-menu');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await shot(page, '14-settings');
  await page.getByRole('button', { name: /Back/ }).click();
  await page.getByRole('button', { name: /^Keyboard shortcuts/ }).click();
  await shot(page, '15-shortcuts');

  // The system browser, with a system in the detail pane.
  await page.getByRole('button', { name: /Back/ }).click();
  await page.getByRole('button', { name: 'System browser…' }).click();
  await page.getByRole('button', { name: 'Make systems' }).click();
  await page.getByRole('grid').focus({ timeout: 60_000 });
  await page.keyboard.press('Home');
  await shot(page, '16-system-browser');
  await store(page, (g) => g.view.getState().closeMenu());

  for (const [number, name, seed] of SYSTEMS) {
    await store(page, (g, seed) => g.generated(seed), seed);
    const { star, last, most, moon } = await until(
      () =>
        store(
          page,
          (g, seed) => {
            const w = g.world.getState();
            if (w.scenario.params.seed !== seed) return null;
            const { bodies, rootId } = w.world.system;
            const planets = bodies[rootId].childIds.filter((id) => bodies[id].class === 'planet');
            const moons = (id) => bodies[id].childIds.filter((m) => bodies[m].major);
            const most = [...planets].sort((a, b) => moons(b).length - moons(a).length)[0];
            return { star: rootId, last: planets.at(-1), most, moon: moons(most).at(-1) ?? null };
          },
          seed,
        ),
      15_000,
    );
    await store(page, (g) => g.view.getState().resetFilters());
    await store(page, (g) => g.view.getState().setLayer('asteroidOrbits', true));
    await focus(page, star);
    await zoomUntil(page, last, 0.35);
    await shot(page, `${number}-system-${name}`);
    if (moon === null) continue;
    await focus(page, most);
    await zoomUntil(page, moon, 0.3);
    await shot(page, `${number}-moons-${name}`);
  }
  for (const [name, seed, id] of WORLDS) await closeUp(page, name, seed, id);

  // The sensors view (sprint 16e).
  await page.keyboard.press('s');
  await shot(page, '26-sensors');
  await store(page, (g) => g.view.getState().setMainView('map'));
  await throughTelescopes(page);
}

/** What to look at, from where (km from `from`, and degrees round from under its star), through which telescopes. */
const SIGHTS = [
  { name: 'giant', target: 'saturn', from: 'titan', km: 20_000, phase: 30 },
  { name: 'near', target: 'earth', from: 'earth', km: 60_000, phase: 70 },
  { name: 'far', target: 'europa', from: 'earth', km: 300_000, phase: 180 },
];
const TELESCOPES = ['close-range-camera', 'hubble-class', 'class-30m'];

/** Three worlds through three telescopes, each by its CCD: one picture after another, each framed afresh. */
async function throughTelescopes(page) {
  await page.goto(url);
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await store(page, (g) => g.freeze(true));
  let number = 27;
  for (const sight of SIGHTS) {
    const ship = await page.evaluate(async ({ from, km, phase }) => {
      const g = window.__spaceGame;
      const { bodyStateIn } = await import('/src/model/system/body.ts');
      const { world, spawnShip } = g.world.getState();
      const { system, clock } = world;
      const sun = bodyStateIn(system, system.rootId, from, clock.t).r;
      const way = Math.atan2(sun.y, sun.x) + (phase * Math.PI) / 180;
      const r = { x: km * Math.cos(way), y: km * Math.sin(way), z: 0 };
      const orbit = { parentId: from, t: clock.t, r, v: { x: 0, y: 0, z: 0.1 } };
      const made = spawnShip({ designId: 'starship', orbit });
      if (!made.ok) throw new Error(made.error);
      g.view.getState().setMainView('sensors');
      return made.value;
    }, sight);
    for (const telescope of TELESCOPES) {
      await store(
        page,
        (g, ship, target, telescope) => {
          const s = g.sensorsStore.getState();
          s.selectShip(ship);
          s.setTarget(target);
          s.setTelescope(telescope);
          s.frameTarget();
        },
        ship,
        sight.target,
        telescope,
      );
      // Its maps, and the exposure after them.
      await sleep(5000);
      await shot(page, `${number++}-sensors-${sight.name}-${telescope}`);
    }
  }
}

const server = await startServer();
let browser;
try {
  browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  console.log(`screens → ${dir}`);
  await run(page);
} catch (e) {
  console.log(`screens failed: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
