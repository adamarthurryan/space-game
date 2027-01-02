// The shell of the sensors view (sprint 16e's step 10; S16e-9 to S16e-23 in planning/sprint-16e.md):
//
// 1. S and M, the tabs and Esc; the map hidden, drawing nothing, with the clock running on;
// 2. a clicked body the target of the view's own ship, and a clicked ship the one looked from;
// 3. each sensor's settings remembered, by sensor, telescope and ship;
// 4. the map as it was left: camera, focus, selection, active ship, preview;
// 5. the ways in from a body's menu, the inspector and the active ship's tab;
// 6. everything in reach at the smallest window that the smoke tests use, 1000 × 600, and the map's own size right after it.
//
//   SENSORS_SHOTS=<dir> node test/smoke/run.mjs sensors-shell   pictures at twice the pixels, too

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { smoke, url } from './lib.mjs';
import {
  narrow,
  openMap,
  panel,
  pick,
  picture,
  row,
  sensors,
  sleep,
  until,
  wide,
} from './sensorsLib.mjs';

const shots = process.env.SENSORS_SHOTS;
const mainView = (page) => page.evaluate(() => window.__spaceGame.view.getState().mainView);
/** Until the map has drawn three more pictures, and so taken in whatever was changed. */
async function mapDrawn(page) {
  const draws = await page.evaluate(() => window.__spaceGame.mapDraws());
  await until(() => page.evaluate((n) => window.__spaceGame.mapDraws() > n + 2, draws), 15_000);
}
/** What the map is left with and has to come back with. */
const mapState = (page) =>
  page.evaluate(() => {
    const g = window.__spaceGame;
    const v = g.view.getState();
    const { yaw, pitch, distance } = g.camera();
    return JSON.stringify({
      camera: { yaw, pitch, distance },
      focus: v.focus,
      focusSeq: v.focusSeq,
      frame: v.frame,
      selected: v.selected,
      active: v.activeShipId,
      tab: v.inspectorTab,
      preview: v.preview,
      filters: v.filters,
      targets: Object.values(g.world.getState().world.ships).map((s) => s.target),
    });
  });

/** Whether all of the page's buttons and fields lie within the window, and no panel scrolls sideways. */
const outOfReach = (page) =>
  page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('header button, #sensor-panel, #sensor-view > *')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0) continue;
      if (
        b.left < -0.5 ||
        b.right > innerWidth + 0.5 ||
        b.top < -0.5 ||
        b.bottom > innerHeight + 0.5
      ) {
        out.push(el.getAttribute('aria-label') ?? el.textContent);
      }
    }
    for (const el of document.querySelectorAll(
      'header, #sensor-panel, #sensor-panel [role="radiogroup"]',
    )) {
      if (el.scrollWidth > el.clientWidth + 1)
        out.push(`${el.getAttribute('aria-label') ?? el.id} is cut off`);
    }
    return out;
  });

async function run(page, check) {
  await narrow(page);
  await openMap(page);

  // 1. The map left with a view of its own: Mars in focus, turned, the Moon selected, a preview, Tern flown.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const v = g.view.getState();
    v.activate('ship-2');
    v.focusOn({ kind: 'body', id: 'mars' });
    v.select({ kind: 'body', id: 'moon' });
    v.startPreview(g.world.getState().world.clock.t + 30 * 86_400, true);
  });
  await until(() => page.evaluate(() => !window.__spaceGame.camera().animating), 15_000);
  await page.evaluate(() =>
    window.__spaceGame.setCamera({ yaw: 1.1, pitch: 0.4, distance: 42_000 }),
  );
  await mapDrawn(page);
  const left = await mapState(page);

  await page.keyboard.press('s');
  check((await mainView(page)) === 'sensors', '1. S shows the sensors view');
  check(
    !!(await until(async () => (await sensors(page)).picture?.pictures > 0)) &&
      (await page.getByTestId('sensor-placeholder').count()) === 0,
    '1. the CCD shows a picture',
  );
  check(
    (await page
      .locator('#map-view')
      .evaluate((el) => getComputedStyle(el).opacity === '0' && el.inert)) &&
      (await page.getByRole('main').count()) === 1,
    '1. the map is out of sight and out of reach',
  );
  const before = await page.evaluate(() => [
    window.__spaceGame.mapDraws(),
    window.__spaceGame.world.getState().world.clock.t,
  ]);
  await sleep(500);
  const after = await page.evaluate(() => [
    window.__spaceGame.mapDraws(),
    window.__spaceGame.world.getState().world.clock.t,
  ]);
  check(
    after[0] === before[0],
    `1. the map draws nothing meanwhile (${after[0] - before[0]} pictures)`,
  );
  check(after[1] > before[1], `1. the clock runs on (${(after[1] - before[1]).toFixed(1)} s)`);
  await page.keyboard.press('.');
  check(
    await page.evaluate(() => window.__spaceGame.world.getState().world.clock.warpIndex > 0),
    "1. the clock's keys work there",
  );
  await page.keyboard.press(',');
  for (const k of ['f', 'a', 'e', 'p', 't', 'n', 'v', 'l', 'o', ']', 'i', 'Delete', 'ArrowLeft']) {
    await page.keyboard.press(k);
  }
  await page.keyboard.press('Escape');
  check((await mainView(page)) === 'map', '1. Esc goes back to the map');
  await mapDrawn(page);
  check(
    (await mapState(page)) === left,
    '4. the map is as it was left, after its own keys in the view too',
  );

  // 2. Its own ship and target. From here the clock stands still: a picture of a world that moves is drawn again and again, and every click waits for it.
  await page.evaluate(() => window.__spaceGame.freeze(true));
  await page.getByRole('tab', { name: 'Sensors' }).click();
  // The exposure set below is by this one's shortest.
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setTelescope('hubble-class'),
  );
  let s = await sensors(page);
  check(
    s.ship === 'ship-2' && s.target === 'earth',
    `2. it starts on the active ship, at the body that orbits (${s.ship}, ${s.target})`,
  );
  await row(page, 'mars').click();
  s = await sensors(page);
  check(
    s.target === 'mars' && s.framed === 'mars',
    `2. a clicked body is the target (${s.target})`,
  );
  check(
    (await page.getByTestId('sensor-caption').textContent()).startsWith('Mars'),
    '2. the picture is captioned with it',
  );
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await page.locator('#ship-row-ship-1').click();
  s = await sensors(page);
  check(
    s.ship === 'ship-1' && s.target === 'earth' && s.targets['ship-2'] === 'mars',
    `2. a clicked ship is looked from, with a target of its own (${s.ship}, ${s.target})`,
  );
  await page.locator('#ship-row-ship-2').click();
  check((await sensors(page)).target === 'mars', "2. the first ship's target comes back");

  // 3. Settings remembered.
  await pick(page, 'Filter', 'Red');
  await pick(page, 'Integration', 'Set');
  const time = panel(page).getByLabel('Time');
  await time.fill('2 s');
  await time.press('Enter');
  await panel(page).getByRole('button', { name: 'Longer' }).click();
  const filters = (await sensors(page)).settings.exposure.darkFilters ?? 0;
  await panel(page).getByRole('button', { name: 'One dark filter more' }).click();
  await panel(page).getByRole('button', { name: 'Zoom out' }).click();
  const settings = () =>
    page.evaluate(() => {
      const g = window.__spaceGame;
      const s = g.sensorsStore.getState();
      return JSON.stringify([g.sensors().settings, s.views[s.ship]]);
    });
  const was = await settings();
  const set = (await sensors(page)).settings;
  check(
    set.filter === 'red' && set.exposure.seconds === 5 && set.exposure.darkFilters === filters + 1,
    `3. a filter, a time and one dark filter more are set (${await time.inputValue()}, ${set.exposure.darkFilters})`,
  );
  await picture(page, 'sensors-1-set');
  const same = async () => (await settings()) === was;
  await pick(page, 'Sensor', 'Eye');
  check((await sensors(page)).settings.filter === 'clear', '3. the eye has settings of its own');
  const told = async () => (await panel(page).textContent()).includes('Light in view');
  check(await until(told, 15_000), '3. and the panel says how much light it gets');
  check(
    (await panel(page).getByText('Least that the eye takes in').count()) === 1 &&
      (await panel(page).getByRole('radiogroup', { name: 'Integration' }).count()) === 0,
    '3. with its magnification and no exposure to set',
  );
  await pick(page, 'Sensor', 'CCD');
  check(await same(), '3. by sensor: the CCD comes back as it was, and the ship’s one view');
  await pick(page, 'Telescope', /^30 m class/);
  await pick(page, 'Telescope', /^Hubble class/);
  check(await same(), '3. by telescope');
  await page.locator('#ship-row-ship-1').click();
  await page.locator('#ship-row-ship-2').click();
  check(await same(), '3. by ship');
  await page.keyboard.press('m');
  await mapDrawn(page);
  check(
    (await mapState(page)) === left,
    '4. the map is as it was left, after clicks on ships and bodies',
  );
  await page.keyboard.press('s');
  check(await same(), '3. and after a look at the map');

  // 5. The ways in.
  await page.keyboard.press('m');
  await page.getByRole('tab', { name: 'System' }).click();
  await row(page, 'jupiter').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'View through telescope' }).click();
  s = await sensors(page);
  check(
    (await mainView(page)) === 'sensors' && s.target === 'jupiter',
    "5. a body's menu opens it on the body",
  );
  await page.keyboard.press('m');
  await row(page, 'venus').click();
  await page.locator('#inspector [data-tab="selection"]').click();
  await page.getByRole('button', { name: 'View through telescope' }).click();
  check((await sensors(page)).target === 'venus', "5. the inspector's button too");
  await page.keyboard.press('m');
  await page.locator('#inspector [data-tab="active"]').click();
  await page.getByRole('button', { name: 'Telescope', exact: true }).click();
  s = await sensors(page);
  check(
    (await mainView(page)) === 'sensors' && s.ship === 'ship-2' && s.target === 'venus',
    "5. and the active ship's, which keeps the target",
  );

  // 6. The usual window, and the smallest.
  await wide(page);
  check((await outOfReach(page)).length === 0, '6. nothing out of reach');
  await page.setViewportSize({ width: 1000, height: 600 });
  const out = await until(async () => {
    const now = await outOfReach(page);
    return now.length === 0 && now;
  }).then(async (none) => none || (await outOfReach(page)));
  check(out.length === 0, `6. nothing out of reach at 1000 × 600 (${out.join('; ')})`);
  await picture(page, 'sensors-2-small');
  await page.keyboard.press('m');
  const fits = await until(() =>
    page.evaluate(() => {
      const main = document.querySelector('#map-view').getBoundingClientRect();
      const c = document.querySelector('#map-view canvas');
      return (
        Math.abs(c.width - main.width * devicePixelRatio) <= 1 &&
        Math.abs(c.height - main.height * devicePixelRatio) <= 1
      );
    }),
  );
  check(!!fits, '6. the map fits the window that changed while it was hidden');

  if (shots) await pictures(page);
}

/** For a look by eye: the view with each sensor, at 1440 × 900 and 1000 × 600, at twice the pixels. */
async function pictures(from) {
  mkdirSync(shots, { recursive: true });
  const page = await from
    .context()
    .browser()
    .newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const shot = async (name) => {
    await sleep(300);
    await page.screenshot({ path: resolve(shots, `${name}.png`) });
  };
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__spaceGame?.mapDraws() > 3);
  await page.evaluate(() => window.__spaceGame.view.getState().activate('ship-1'));
  await shot('01-map-active-ship');
  await row(page, 'mars').click();
  await page.locator('#inspector [data-tab="selection"]').click();
  await shot('02-map-inspector');
  await row(page, 'mars').click({ button: 'right' });
  await shot('03-map-menu');
  await page.getByRole('menuitem', { name: 'View through telescope' }).click();
  await shot('04-sensors-ccd');
  // A reading made up, to see the histograms and Auto's words before anything measures.
  await page.evaluate(() => {
    const hill = (at, width) =>
      Array.from({ length: 256 }, (_, i) =>
        Math.round(9000 * Math.exp(-(((i - at) / width) ** 2)) + (i < 2 ? 400_000 : 0)),
      );
    const h = (at) => ({
      counts: hill(at, 18),
      fullWell: 65_000,
      least: 0,
      most: at * 290,
      mean: 4100,
    });
    window.__spaceGame.sensorsStore.getState().setReading({
      exposure: { seconds: 5.2e-6 },
      stretch: { black: 0, white: 52_000, curve: 'linear' },
      histograms: [h(175), h(140), h(90)],
    });
  });
  await pick(page, 'Stretch', 'Set');
  await pick(page, 'Integration', 'Set');
  await panel(page).getByRole('heading', { name: 'Histogram' }).scrollIntoViewIfNeeded();
  await shot('05-sensors-set-by-hand');
  await page.evaluate(() => document.querySelector('#sensor-panel').scrollTo(0, 1e5));
  await shot('06-sensors-panel-end');
  await page.evaluate(() => document.querySelector('#sensor-panel').scrollTo(0, 0));
  await pick(page, 'Sensor', 'Eye');
  await shot('07-sensors-eye');
  await pick(page, 'Telescope', /^Webb class/);
  await pick(page, 'Sensor', 'Thermal');
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await shot('08-sensors-thermal-fleets');
  await page.setViewportSize({ width: 1000, height: 600 });
  await shot('09-sensors-1000x600');
  await page.keyboard.press('m');
  await sleep(1500);
  await shot('10-map-1000x600');
  await page.keyboard.press('?');
  await shot('11-shortcuts');
  await page.close();
}

await smoke('Sensors: the shell', run);
