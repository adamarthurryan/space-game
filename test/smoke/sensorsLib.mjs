// What the parts of the sensors view's smoke check share (sprint 16e): `sensors-shell.mjs`, `-picture`, `-points`, `-eye`, `-heat`, `-smear`, `-edge`, `-pixels`, `-auto`, `-stack` and `-shadows`. Each
// opens a page and a scene of its own, so a change is checked by the parts that it touches, and the whole suite runs them side by side.
// `node test/smoke/run.mjs sensors` runs them all, and `node test/smoke/run.mjs sensors-heat` one.

import { resolve } from 'node:path';
import { outDir, url } from './lib.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(f, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(25);
    v = await f();
  }
  return v;
}

export const sensors = (page) => page.evaluate(() => window.__spaceGame.sensors());
export const row = (page, body) =>
  page.locator(`[role="treeitem"][data-body="${body}"] > div`).first();
export const panel = (page) => page.getByRole('complementary', { name: 'Telescope' });
export const pick = (page, group, name) =>
  panel(page)
    .getByRole('radiogroup', { name: group, exact: true })
    .getByRole('radio', { name })
    .click();
export async function picture(page, name) {
  await page.screenshot({ path: resolve(outDir, `${name}.png`) });
}

/** A new page's map, drawn. */
export async function openMap(page) {
  await page.goto(url);
  await page.waitForFunction(() => window.__spaceGame?.mapDraws() > 3);
}
/** …and its sensors view, with the clock stopped, the grain held still, and exposures done as they begin (step 14d), but where it is the time they take that is checked. */
export async function openSensors(page) {
  await openMap(page);
  await page.evaluate(() => {
    window.__spaceGame.freeze(true);
    window.__spaceGame.view.getState().activate('ship-2');
  });
  await page.keyboard.press('s');
  await until(async () => (await sensors(page)).picture);
  await page.evaluate(() => {
    window.__spaceGame.sensorsAtOnce(true);
    window.__spaceGame.holdGrain(7);
  });
}
/** The window for what measures places and ratios about the middle of the picture, which is as high as ever and little over half as wide. */
export const narrow = (page) => page.setViewportSize({ width: 1000, height: 800 });
/** …and the one that a page opens with, for what is off to a side. */
export const wide = (page) => page.setViewportSize({ width: 1400, height: 800 });

/** Puts a new ship some km from a body, `phase` degrees round from under its star, and looks from it at a target. */
export const lookFrom = (page, parent, km, phase, target, telescope, settings = {}) =>
  page.evaluate(
    async ([parent, km, phase, target, telescope, settings]) => {
      const g = window.__spaceGame;
      const { bodyStateIn } = await import('/src/model/system/body.ts');
      const { world, spawnShip } = g.world.getState();
      const { system, clock } = world;
      const sun = bodyStateIn(system, system.rootId, parent, clock.t).r;
      const way = Math.atan2(sun.y, sun.x) + (phase * Math.PI) / 180;
      const r = { x: km * Math.cos(way), y: km * Math.sin(way), z: 0 };
      const made = spawnShip({
        designId: 'starship',
        orbit: { parentId: parent, t: clock.t, r, v: { x: 0, y: 0, z: 0.1 } },
      });
      if (!made.ok) throw new Error(made.error);
      const s = g.sensorsStore.getState();
      s.selectShip(made.value);
      s.setTarget(target);
      s.setTelescope(telescope);
      s.change({
        exposure: 'auto',
        subframe: 'auto',
        repeat: null,
        stretch: 'auto',
        filter: 'colour',
        ...settings,
      });
      s.frameTarget();
      s.stepGlide(Infinity);
      return made.value;
    },
    [parent, km, phase, target, telescope, settings],
  );
/** Stops the clock at another time, s: before a ship is put there. */
export const atTime = (page, t) =>
  page.evaluate((t) => void (window.__spaceGame.world.getState().world.clock.t = t), t);
/** The picture of what is set now, with all the maps that it asked for. */
export async function drawn(page) {
  await page.waitForFunction(() => window.__spaceGame.sensors().picture?.settled, undefined, {
    polling: 25,
    timeout: 60_000,
  });
  return sensors(page);
}
/** …with an exposure set, by its time and its dark filters: one subframe. */
export async function expose(page, seconds, darkFilters = 0) {
  await page.evaluate(
    (exposure) =>
      window.__spaceGame.sensorsStore.getState().change({ exposure, subframe: exposure.seconds }),
    { seconds, darkFilters },
  );
  return drawn(page);
}
