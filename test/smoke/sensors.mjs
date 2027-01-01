// Smoke check of the Sensors view (sprint 16e; S16e-9 to S16e-23 in planning/sprint-16e.md). Its shell (step 10), the
// CCD's picture (step 11) and the eye's (step 12):
//
// 1. S and M, the tabs and Esc; the map hidden, drawing nothing, with the clock running on;
// 2. a clicked body the target of the view's own ship, and a clicked ship the one looked from;
// 3. each sensor's settings remembered, by sensor, telescope and ship;
// 4. the map as it was left: camera, focus, selection, active ship, preview;
// 5. the ways in from a body's menu, the inspector and the active ship's tab;
// 6. everything in reach at the smallest window that the smoke tests use, 1000 × 600, and the map's own size right after it.
//
// 7. the picture: a crescent at a short and a long exposure, the histogram, a point's width and brightness, a disc that becomes a point, a
//    planet in the way, the halo of what is over-exposed (step 11b), the wheel, drags and a double click, and nothing left on the GPU after;
// 8. the eye: burnt out on turning to the Moon and settled within 2 s, blind for some five on turning to Neptune, its glare beside the Moon,
//    grey in the dark, dimmer when magnified, used to the light at once for who asked for less motion. All with the game's clock stopped;
// 9. heat: the Moon's, and Jupiter's; its scale;
// 10. smear: how long it is for a turning world, in light and in heat, for a moon beside its planet, and for a ship's own motion, going by and in a low orbit, against what comes out by hand; and a star behind a world, or beside it;
//     and none in an ordinary picture.
// 11. a generated world's air at its edge towards the night: no dark gap between the haze over the disc and that beside it (step 14a).
//
//   node test/smoke/run.mjs sensors
//   SENSORS_SHOTS=<dir> node test/smoke/run.mjs sensors   pictures at twice the pixels, too

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { outDir, smoke, url } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.env.SENSORS_SHOTS;

async function until(f, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(50);
    v = await f();
  }
  return v;
}

const sensors = (page) => page.evaluate(() => window.__spaceGame.sensors());
const mainView = (page) => page.evaluate(() => window.__spaceGame.view.getState().mainView);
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
const row = (page, body) => page.locator(`[role="treeitem"][data-body="${body}"] > div`).first();
const panel = (page) => page.getByRole('complementary', { name: 'Telescope' });
const pick = (page, group, name) =>
  panel(page)
    .getByRole('radiogroup', { name: group, exact: true })
    .getByRole('radio', { name })
    .click();

async function picture(page, name) {
  await page.screenshot({ path: resolve(outDir, `${name}.png`) });
}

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
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await until(() => page.evaluate(() => window.__spaceGame?.mapDraws() > 3));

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
  await sleep(500);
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
  await sleep(1000);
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
  await sleep(500);
  check(
    (await mapState(page)) === left,
    '4. the map is as it was left, after its own keys in the view too',
  );

  // 2. Its own ship and target.
  await page.getByRole('tab', { name: 'Sensors' }).click();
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
  await time.fill('250 µs');
  await time.press('Enter');
  await panel(page).getByRole('button', { name: 'Longer' }).click();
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
    set.filter === 'red' && Math.abs(set.exposure.seconds - 500e-6) < 1e-9,
    `3. a filter and a time in microseconds are set (${await time.inputValue()})`,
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
  await sleep(500);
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

  // 6. The smallest window.
  check((await outOfReach(page)).length === 0, '6. nothing out of reach');
  await page.setViewportSize({ width: 1000, height: 600 });
  await sleep(300);
  const out = await outOfReach(page);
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

  await thePicture(page, check);
  await theNightEdge(page, check);
  if (shots) await pictures(page);
}

/** Puts a new ship some km from a body, `phase` degrees round from under its star, and looks from it at a target. */
const lookFrom = (page, parent, km, phase, target, telescope, settings = {}) =>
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
      s.change({ exposure: 'auto', stretch: 'auto', filter: 'colour', ...settings });
      s.frameTarget();
      s.stepGlide(Infinity);
      return made.value;
    },
    [parent, km, phase, target, telescope, settings],
  );
/** The next picture but one: all of it drawn after whatever was just set. */
async function drawn(page) {
  // Zoom and "Frame" are eased.
  await until(() =>
    page.evaluate(() => window.__spaceGame.sensorsStore.getState().gliding === null),
  );
  const { pictures } = (await sensors(page)).picture;
  await until(async () => (await sensors(page)).picture.pictures > pictures + 1, 15_000);
  return sensors(page);
}

/** The halo of a crescent Moon, from farther off: how far it shows at longer and longer exposures, and how much light it is. */
async function theHalo(page, check) {
  const telescope = 'hubble-class';
  await lookFrom(page, 'moon', 60_000, 120, 'moon', telescope, { filter: 'green' });
  // Wide enough that what is looked at beside it is in the picture.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const { view } = g.sensors();
    g.sensorsStore.getState().setView({ ...view, field: 2 * view.field });
  });
  await drawn(page);
  await sleep(1000);
  const s = await drawn(page);
  const { disc, x, y } = s.picture.seen.find((b) => b.id === 'moon');
  const found = await page.evaluate(
    async ([x, y, disc, id]) => {
      const g = window.__spaceGame;
      const m = await import('/src/model/sensing/index.ts');
      const { FILTERS, TELESCOPES } = await import('/src/foundation/content/telescopes.ts');
      const pixel = m.pixelAngleOf(g.sensors().view);
      const telescope = TELESCOPES.find((t) => t.id === id);
      const wings = m.inPixels(m.haloOf(telescope, FILTERS.green.centre), pixel);
      // The light of the disc in squares of 15 pixels, each then a point.
      const squares = [];
      const reach = Math.ceil(disc / 15) + 1;
      for (let j = -reach; j <= reach; j++)
        for (let i = -reach; i <= reach; i++) {
          const at = [Math.floor(x) + 15 * i, Math.floor(y) + 15 * j];
          if (Math.hypot(at[0] - x, at[1] - y) > disc + 12) continue;
          squares.push([...at, g.sensorLight(...at, 7)[0]]);
        }
      const side = g.sensors([[x - 0.97 * disc, y]]).pixels[0].light[0];
      const other = g.sensors([[x + 0.97 * disc, y]]).pixels[0].light[0];
      const way = side > other ? -1 : 1;
      const places = [25, 60, 120, 190].map((off) => [x + way * (disc + off), y]);
      const seen = g.sensors(places).pixels.map((p) => p.light[0]);
      const asked = places.map(([px, py]) =>
        squares.reduce((sum, [sx, sy, light]) => {
          const far = Math.hypot(sx - px, sy - py);
          return sum + light * wings.reduce((all, w) => all + m.wingAt(w, far), 0);
        }, 0),
      );
      return { way, seen, asked };
    },
    [x, y, disc, telescope],
  );
  const ratios = found.seen.map((v, k) => v / found.asked[k]);
  check(
    x + found.way * (disc + 245) > 0 &&
      x + found.way * (disc + 245) < s.picture.width &&
      ratios.every((r) => Math.abs(r - 1) < 0.1),
    `7. beside a crescent the halo is what the formula makes of its light (${ratios.map((r) => r.toFixed(2)).join(', ')} of it, 25 to 190 px off its edge)`,
  );
  // How far off its edge a pixel counts a fiftieth of the well.
  const shows = async (times) => {
    await page.evaluate(
      (exposure) => window.__spaceGame.sensorsStore.getState().change({ exposure }),
      { seconds: s.picture.reading.exposure.seconds * times },
    );
    await drawn(page);
    const counts = await page.evaluate(
      (at) => window.__spaceGame.sensors(at).pixels.map((p) => p.electrons[0]),
      Array.from({ length: 60 }, (_, k) => [x + found.way * (disc + 3 + 4 * k), y]),
    );
    const dark = counts.findIndex((n) => n < 1300);
    return { far: dark < 0 ? 240 : 3 + 4 * dark, near: counts[5] };
  };
  const normal = await shows(1);
  const over = await shows(100);
  const more = await shows(1000);
  await picture(page, 'sensors-6-halo');
  check(
    normal.far <= 7 && normal.near < 200,
    `7. at a normal exposure it hardly shows: ${normal.near.toFixed(0)} electrons 23 px off the edge`,
  );
  check(
    over.far > normal.far + 8 && more.far > 1.5 * over.far,
    `7. and it reaches out as the exposure grows: ${normal.far}, ${over.far} and ${more.far} px at 1, 100 and 1,000 times as long`,
  );
}

async function thePicture(page, check) {
  await page.evaluate(() => window.__spaceGame.freeze(true));
  await page.evaluate(() => window.__spaceGame.view.getState().setMainView('sensors'));
  await until(async () => (await sensors(page)).picture);
  await page.evaluate(() => window.__spaceGame.holdGrain(7));

  // A crescent Moon, full in the Earth's sky but for a little.
  await lookFrom(page, 'moon', 30_000, 150, 'moon', 'refractor-100mm');
  await drawn(page);
  // Its map has come, and the picture with it is as bright as it will be.
  await until(() => page.evaluate(() => window.__spaceGame.sensors().picture.memory.textures >= 7));
  await sleep(1000);
  let s = await drawn(page);
  const { disc, x, y } = s.picture.seen.find((b) => b.id === 'moon');
  const at = (picture, places) =>
    page.evaluate(
      (p) => window.__spaceGame.sensors(p).pixels.map(({ electrons }) => Math.max(...electrons)),
      places.map(([dx, dy]) => [picture.x + dx * disc, picture.y + dy * disc]),
    );
  const places = [
    [-0.985, 0],
    [0.985, 0],
    [0.3, 0.2],
    [0, 1.2],
  ];
  const short = await at({ x, y }, places);
  const lit = Math.max(short[0], short[1]);
  const reading = s.picture.reading;
  check(
    lit > 5000 && Math.abs(short[2]) < 20 && Math.abs(short[3]) < 20,
    `7. a crescent, exposed for its lit edge (${(reading.exposure.seconds * 1e6).toFixed(0)} µs): ${short.map((n) => n.toFixed(0)).join(', ')} electrons at its edges, in its night and beside it`,
  );
  check(
    reading.histograms.length === 3 &&
      reading.histograms.every(
        (h) =>
          h.counts.reduce((a, b) => a + b) === 256 * Math.floor(s.picture.width / 4) &&
          h.most <= h.fullWell &&
          h.least > -30,
      ) &&
      Math.abs(Math.max(...reading.histograms.map((h) => h.most)) / 52_000 - 1) < 0.03,
    `7. three histograms, whose fullest pixel is at four fifths of the well (${reading.histograms.map((h) => h.most.toFixed(0)).join(', ')})`,
  );
  const panelText = await panel(page).textContent();
  check(
    /\d (ns|µs|ms|s), for the brightest part/.test(panelText),
    '7. the panel says what Auto came to',
  );
  await picture(page, 'sensors-3-crescent');
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().change({ exposure: { seconds: 0.5 } }),
  );
  s = await drawn(page);
  const long = await at({ x, y }, places);
  // The crescent's halo is over its night and the sky alike by now (step 11b), so the Earth's light is the step at the dark edge: within it and without.
  const dark = short[0] < short[1] ? -1 : 1;
  const [within, without] = await at({ x, y }, [
    [0.97 * dark, 0],
    [1.03 * dark, 0],
  ]);
  check(
    Math.max(long[0], long[1]) > 64_900 && within < 64_000 && within > 1.2 * without,
    `7. at half a second its edge is full and the Earth's light shows its night at the dark edge, over the halo (${within.toFixed(0)} electrons within it, ${without.toFixed(0)} without)`,
  );
  await picture(page, 'sensors-4-earthshine');
  const same = await at({ x, y }, places);
  check(same.join() === long.join(), '7. held, the grain is the same in every picture');

  await theHalo(page, check);
  await theEye(page, check);
  await theHeat(page, check);
  await theSmear(page, check);

  // Ceres, a point even at the nearest zoom: how wide.
  await lookFrom(page, 'earth', 400_000, 90, 'ceres', 'refractor-100mm');
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const { view } = g.sensors();
    g.sensorsStore.getState().setView({ ...view, field: view.field / 100 });
  });
  s = await drawn(page);
  const ceres = s.picture.seen.find((b) => b.id === 'ceres');
  const point = await page.evaluate(
    async ([x, y]) => {
      const g = window.__spaceGame;
      const m = await import('/src/model/sensing/index.ts');
      const { FILTERS, TELESCOPES } = await import('/src/foundation/content/telescopes.ts');
      const { view } = g.sensors();
      const pixel = m.pixelAngleOf(view);
      const finest = m.sharpness(TELESCOPES[1].aperture, FILTERS.green.centre) / pixel;
      const row = g
        .sensors(Array.from({ length: 41 }, (_, k) => [x - 20 + k, y]))
        .pixels.map((p) => p.light[1]);
      const top = Math.max(...row);
      const over = row.filter((v) => v > top / 2).length;
      // Between pixels, by the slope at each side.
      const from = row.findIndex((v) => v > top / 2);
      const edge = (a, b) => (row[b] - top / 2) / (row[b] - row[a]);
      const wide = over - 1 + edge(from - 1, from) + edge(from + over, from + over - 1);
      return { wide, asked: 0.8435 * finest, finest };
    },
    [ceres.x, ceres.y],
  );
  check(
    ceres.as === 'point' && Math.abs(point.wide / point.asked - 1) < 0.06,
    `7. a point is ${point.wide.toFixed(2)} px wide at half its light, where the optics make it ${point.asked.toFixed(2)} (finest detail ${point.finest.toFixed(1)} px)`,
  );
  // Jupiter's largest moon, a point in a wide view and a disc in a narrow one: its light.
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().setTarget('ganymede'));
  const light = async (field) => {
    await page.evaluate((field) => {
      const g = window.__spaceGame;
      g.sensorsStore.getState().setView({ field, offset: [0, 0] });
    }, field);
    await drawn(page);
    await sleep(700);
    const now = await drawn(page);
    const body = now.picture.seen.find((b) => b.id === 'ganymede');
    const sum = await page.evaluate(
      ([x, y]) => window.__spaceGame.sensorLight(x, y, 30),
      [body.x, body.y],
    );
    const sky = (now.view.field / 1024) ** 2;
    return { as: body.as, disc: body.disc, flux: sum.map((v) => v * sky) };
  };
  // Callisto is well apart from it in both.
  const far = await light(0.003);
  const near = await light(0);
  const wanted = await page.evaluate(async () => {
    const g = window.__spaceGame;
    const m = await import('/src/model/sensing/index.ts');
    const { bodyStateIn } = await import('/src/model/system/body.ts');
    const { bodyStyle, meanReflectance } = await import('/src/app/render/bodyStyle.ts');
    const { world } = g.world.getState();
    const { t } = world.clock;
    const { shipPointAt } = await import('/src/model/sim/world.ts');
    const ship = shipPointAt(world, g.sensors().ship, t).state.r;
    const moon = bodyStateIn(world.system, 'ganymede', 'earth', t).r;
    const sun = bodyStateIn(world.system, 'sun', 'earth', t).r;
    const less = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
    const [toShip, toSun] = [less(ship, moon), less(sun, moon)];
    const [a, b] = [Math.hypot(...toShip), Math.hypot(...toSun)];
    const phase = Math.acos(toShip.reduce((s, v, k) => s + v * toSun[k], 0) / (a * b));
    const body = world.system.bodies.ganymede;
    // The share of it that the optics leave within the square that was added up.
    const { FILTERS, TELESCOPES } = await import('/src/foundation/content/telescopes.ts');
    const telescope = TELESCOPES[1];
    const within = ['red', 'green', 'blue'].map((id) => {
      const wave = FILTERS[id].centre;
      const pixel = 0.003 / 1024;
      const wings = m.inPixels(m.haloOf(telescope, wave), pixel);
      let sum = 0;
      for (let y = -30; y <= 30; y++)
        for (let x = -30; x <= 30; x++)
          sum += m.pointShare(x, y, m.sharpness(telescope.aperture, wave) / pixel, wings);
      return sum;
    });
    const reflectance = meanReflectance(body, bodyStyle(body).surface.tint, true, null);
    const star = world.system.bodies.sun.star;
    const all = m.pointFlux({ radius: body.radius, reflectance }, m.sunlight(star, b), phase, a);
    return all.map((v, k) => v * within[k]);
  });
  check(
    far.as === 'point' && far.flux.every((v, k) => Math.abs(v / wanted[k] - 1) < 0.03),
    `7. a point has all the light that its halo leaves it within 30 pixels: ${far.flux.map((v) => v.toExponential(2)).join(', ')} W/m² of ${wanted.map((v) => v.toExponential(2)).join(', ')}`,
  );
  const jump = far.flux.reduce((a, b) => a + b) / near.flux.reduce((a, b) => a + b);
  check(
    near.as === 'disc' && jump > 0.75 && jump < 1.33,
    `7. and about what its disc has, zoomed in: ${jump.toFixed(2)} of it`,
  );

  // The Earth before Jupiter and its moons, as seen from low over its night side.
  await lookFrom(page, 'earth', 7000, 0, 'moon', 'refractor-100mm');
  const behind = await page.evaluate(async () => {
    const g = window.__spaceGame;
    const { bodyStateIn } = await import('/src/model/system/body.ts');
    const { system, clock } = g.world.getState().world;
    const to = bodyStateIn(system, 'jupiter', 'earth', clock.t).r;
    const sun = bodyStateIn(system, 'sun', 'earth', clock.t).r;
    return ((Math.atan2(to.y, to.x) + Math.PI - Math.atan2(sun.y, sun.x)) * 180) / Math.PI;
  });
  await lookFrom(page, 'earth', 7000, behind, 'jupiter', 'refractor-100mm');
  s = await drawn(page);
  const hidden = s.picture.seen.filter((b) => ['jupiter', 'io', 'europa'].includes(b.id));
  check(
    hidden.length === 3 &&
      hidden.every((b) => b.as === 'hidden') &&
      (await page.getByTestId('sensor-caption').textContent()).includes('Earth is in the way'),
    `7. with the Earth in the way Jupiter and its moons are hidden, and the caption says so (${hidden.map((b) => `${b.id} ${b.as}`).join(', ')})`,
  );

  // By hand: the wheel, a drag and a double click.
  await lookFrom(page, 'earth', 200_000, 60, 'earth', 'close-range-camera');
  s = await drawn(page);
  const box = await page.getByTestId('sensor-picture').boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -200);
  await sleep(300);
  const nearer = (await drawn(page)).view.field;
  check(
    nearer < s.view.field * 0.9,
    `7. the wheel zooms (${s.view.field.toFixed(4)} → ${nearer.toFixed(4)} rad)`,
  );
  // Eased, in real time, with the page's clock held and stepped by 20 ms: nearer at each picture, and the automatic exposure along with it, as the square of
  // the field, by which a pixel's light goes.
  const eased = await page.evaluate(async () => {
    const real = performance.now.bind(performance);
    let now = real();
    performance.now = () => now;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    await frame();
    const canvas = document.querySelector('[data-testid="sensor-picture"] canvas');
    canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }),
    );
    const steps = [];
    for (let k = 0; k < 10; k++) {
      now += 20;
      await frame();
      await frame();
      const s = window.__spaceGame.sensors();
      steps.push([s.drawn.field, s.picture.reading.exposure.seconds * s.drawn.field ** 2]);
    }
    performance.now = real;
    return steps;
  });
  const [fields, exposures] = [eased.map((s) => s[0]), eased.map((s) => s[1])];
  check(
    fields.every((v, k) => k === 0 || v < fields[k - 1]) &&
      fields[0] < nearer &&
      fields[0] > nearer * 0.95 &&
      Math.abs(fields[9] / (nearer / 1.1) - 1) < 0.01,
    `7. and eases to a step: ${fields.map((v) => v.toFixed(4)).join(', ')} rad at every 20 ms`,
  );
  check(
    Math.max(...exposures) / Math.min(...exposures) < 1.05,
    `7. without a flicker: the automatic exposure stays within ${(100 * (Math.max(...exposures) / Math.min(...exposures) - 1)).toFixed(1)}% of the field's square`,
  );
  await drawn(page);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 30, { steps: 4 });
  await page.mouse.up();
  const panned = await drawn(page);
  const earth = panned.picture.seen.find((b) => b.id === 'earth');
  const px = 1024 / box.height;
  check(
    Math.abs(earth.x - panned.picture.width / 2 - 60 * px) < 3 &&
      Math.abs(earth.y - 512 + 30 * px) < 3,
    '7. a drag takes the picture along under the pointer',
  );
  await page.mouse.dblclick(cx, cy);
  check(
    (await drawn(page)).view.offset.every((v) => v === 0),
    '7. a double click centres it',
  );
  await picture(page, 'sensors-5-earth');
  await page.keyboard.press('m');
  await until(async () => (await sensors(page)).picture === null);
  check(
    (await page.locator('canvas').count()) === 1 && (await sensors(page)).picture === null,
    '7. and with the map back, its renderer is gone',
  );
}

/** The eye (step 12), by the picture's own pixels. Its seconds are the page's clock, which is held and stepped here, or a slow machine would miss them. */
async function theEye(page, check) {
  await page.evaluate(() => {
    window.__spaceGame.freeze(true);
    const real = performance.now.bind(performance);
    let held = real();
    performance.now = () => held;
    window.hold = {
      step: async (ms) => {
        for (let t = 0; t < ms; t += 50) {
          held += 50;
          await new Promise((r) => requestAnimationFrame(r));
        }
        await new Promise((r) => requestAnimationFrame(r));
      },
      free: () => {
        performance.now = () => real();
      },
    };
  });
  const step = (ms) => page.evaluate((ms) => window.hold.step(ms), ms);
  const turn = async (target) => {
    await page.evaluate((target) => {
      const s = window.__spaceGame.sensorsStore.getState();
      s.setTarget(target);
      s.frameTarget();
    }, target);
    await step(50);
  };
  const seen = async (id) =>
    (await sensors(page)).picture.seen.find((b) => b.id === id && b.as !== 'hidden');
  /** Pixels about a body's middle, a grid of 11 by 11 over `over` of its radius. */
  const look = async (id, over) => {
    const { x, y, disc } = await seen(id);
    const places = [];
    for (let j = -5; j <= 5; j++)
      for (let i = -5; i <= 5; i++)
        places.push([x + (i * over * disc) / 5, y + (j * over * disc) / 5]);
    const s = await page.evaluate((at) => window.__spaceGame.sensors(at), places);
    const shown = s.pixels.map((p) => p.shown);
    const mean = (k) => shown.reduce((sum, c) => sum + c[k], 0) / shown.length;
    return {
      shown,
      mean: [mean(0), mean(1), mean(2)],
      most: Math.max(...shown.flat()),
      white: shown.filter((c) => Math.min(...c) >= 250).length / shown.length,
      luminance: s.pixels[60].luminance,
      eye: s.picture.eye,
    };
  };

  // From the dark to a bright world.
  await lookFrom(page, 'moon', 65_000, 20, 'moon', 'refractor-100mm');
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().setSensor('eye'));
  await turn('moon');
  await sleep(2500);
  await turn('neptune');
  await step(20_000);
  const dark = await look('neptune', 0.5);
  await turn('moon');
  const first = await look('moon', 0.6);
  await picture(page, 'sensors-7-eye-burnt-out');
  await step(1950);
  const settled = await look('moon', 0.6);
  await picture(page, 'sensors-8-eye-settled');
  check(
    dark.eye.adapted < 0.01 && first.white === 1 && first.eye.condition === 'dazzled',
    `8. turned from Neptune to the Moon, an eye is burnt out: ${(100 * first.white).toFixed(0)}% of the disc white at ${first.luminance.toFixed(0)} cd/m²`,
  );
  check(
    settled.white < 0.02 && settled.eye.condition === 'settled' && settled.mean[1] > 100,
    `8. and used to it within 2 s: ${(100 * settled.white).toFixed(0)}% white, ${settled.mean.map((v) => v.toFixed(0)).join(', ')} of 255 on average`,
  );

  // Its own glare, in the black sky beside the disc: the eye takes in no wider field, so to one side.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const { field } = g.sensors().view;
    g.sensorsStore.getState().setView({ field, offset: [-0.35 * field, 0] });
  });
  await step(300);
  const { x, y, disc } = await seen('moon');
  const glare = await page.evaluate(
    async ([x, y, disc]) => {
      const g = window.__spaceGame;
      const m = await import('/src/model/sensing/index.ts');
      const { width } = g.sensors().picture;
      const dims = m.eyepieceBrightness(0.1, m.magnificationOf(g.sensors().view));
      // All the picture's light, with the telescope's halo, in squares of 15 pixels, each then a point.
      const squares = [];
      for (let j = 7; j < 1024; j += 15)
        for (let i = 7; i < width; i += 15)
          squares.push([i, j, dims * m.luminanceOf(g.sensorLight(i, j, 7))]);
      // …but for the square looked at, as large as a disc of 8.5 pixels: of its even light, what each bell curve drops within it.
      const near = m.EYE_GLARE.levels.reduce(
        (sum, share, k) => sum + share * (1 - Math.exp(-((8.5 / m.levelWidth(k)) ** 2) / 2)),
        0,
      );
      return [25, 60, 120, 190].map((off) => {
        const [px, py] = [x - disc - off, y].map((v) => 7 + 15 * Math.round((v - 7) / 15));
        const pixel = g.sensors([[px, py]]).pixels[0];
        const scattered = pixel.luminance - m.EYE_GLARE.core * dims * m.luminanceOf(pixel.light);
        const asked = squares.reduce((sum, [sx, sy, light]) => {
          const far = Math.hypot(sx - px, sy - py);
          const share = far === 0 ? near / 225 : m.glareAt(far * m.EYE_PIXEL) * m.EYE_PIXEL ** 2;
          return sum + light * share;
        }, 0);
        return [scattered, asked];
      });
    },
    [x, y, disc],
  );
  const ratios = glare.map(([has, asked]) => has / asked);
  check(
    x - disc - 190 > 0 && ratios.every((r) => Math.abs(r - 1) < 0.1),
    `8. the glare in the sky beside it is the CIE's (${ratios.map((r) => r.toFixed(2)).join(', ')} of it, 25 to 190 px off its edge, which is at ${(x - disc).toFixed(0)}; ${glare.map(([v]) => v.toFixed(1)).join(', ')} cd/m²)`,
  );

  // And back: blind, for some five seconds.
  await turn('neptune');
  const blind = await look('neptune', 0.5);
  await step(2000);
  const soon = await look('neptune', 0.5);
  await step(4000);
  const after6 = await look('neptune', 0.5);
  check(
    blind.eye.condition === 'blind' && blind.most <= 1 && soon.most <= 2,
    `8. turned back to Neptune it is blind: ${blind.most} of 255 at most, and ${soon.most} after 2 s`,
  );
  check(
    after6.eye.condition === 'settled' && after6.mean[1] > 10,
    `8. and sees it after 6 s (${after6.mean.map((v) => v.toFixed(0)).join(', ')})`,
  );
  const spread = (c) => Math.max(...c) - Math.min(...c);
  check(
    after6.shown.every((c) => spread(c) <= 4),
    `8. without colour, at ${after6.luminance.toExponential(1)} cd/m²`,
  );

  // It gets used to light between two drawings of the picture too.
  await turn('moon');
  const { pictures } = (await sensors(page)).picture;
  let before;
  do {
    await step(50);
    before = (await sensors(page)).picture;
  } while (before.pictures === pictures);
  await step(150);
  const between = (await sensors(page)).picture;
  check(
    between.pictures === before.pictures &&
      between.eye.adapted > before.eye.adapted * 1.5 &&
      between.eye.views > before.eye.views + 1,
    `8. and goes on while the picture rests: ${between.eye.views - before.eye.views} steps shown in 0.15 s, ${between.pictures - before.pictures} pictures drawn`,
  );

  // Twice the magnification, a quarter of the light; and in good light, colours.
  await lookFrom(page, 'mars', 60_000, 20, 'mars', 'refractor-100mm');
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().setSensor('eye'));
  const magnify = (times) =>
    page.evaluate((times) => {
      const g = window.__spaceGame;
      g.sensorsStore.getState().setView({ field: g.sensors().view.field / times, offset: [0, 0] });
    }, times);
  await turn('mars');
  await sleep(2500);
  await step(10_000);
  const once = await look('mars', 0.4);
  await magnify(2);
  await step(10_000);
  const twice = await look('mars', 0.2);
  const dimmer = once.luminance / twice.luminance;
  check(
    Math.abs(dimmer / 4 - 1) < 0.15,
    `8. at twice the magnification Mars is ${dimmer.toFixed(2)} times dimmer`,
  );
  check(
    once.mean[0] > once.mean[2] + 20,
    `8. and has its colour: ${once.mean.map((v) => v.toFixed(0)).join(', ')}`,
  );

  // For those who asked for less motion, nothing is burnt out.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await lookFrom(page, 'moon', 65_000, 20, 'neptune', 'refractor-100mm');
  await turn('neptune');
  await turn('moon');
  const calm = await look('moon', 0.6);
  check(
    calm.white < 0.02 && calm.eye.condition === 'settled',
    `8. with less motion asked for, it is used to the Moon at once (${(100 * calm.white).toFixed(0)}% white)`,
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    window.hold.free();
    window.__spaceGame.sensorsStore.getState().setSensor('ccd');
    window.__spaceGame.freeze(false);
  });
}

/** The thermal sensor (step 13): what it reads of worlds whose heat is known, and its scale. */
async function theHeat(page, check) {
  const heatOf = async (parent, km, phase, settings = {}) => {
    await lookFrom(page, parent, km, phase, parent, 'class-6m', { filter: 'clear' });
    await page.evaluate((settings) => {
      const s = window.__spaceGame.sensorsStore.getState();
      s.setSensor('thermal');
      s.change({ exposure: 'auto', scale: 'auto', ...settings });
      s.frameTarget();
    }, settings);
    await drawn(page);
    await sleep(600);
    return drawn(page);
  };
  /** K of the scene's own light and of the counts, at places over the disc by its radius. */
  const kelvins = (picture, id, places) =>
    page.evaluate(
      async ([id, places, seconds, seen]) => {
        const { kelvinAt, electrons, pixelAngleOf } = await import('/src/model/sensing/index.ts');
        const { SENSORS, TELESCOPES, FILTERS } =
          await import('/src/foundation/content/telescopes.ts');
        const g = window.__spaceGame;
        const { x, y, disc } = seen.find((b) => b.id === id);
        const telescope = TELESCOPES.find((t) => t.id === 'class-6m');
        const each = electrons(
          1,
          telescope,
          SENSORS.thermal,
          pixelAngleOf(g.sensors().view),
          { seconds },
          FILTERS.clear,
        );
        return g
          .sensors(places.map(([dx, dy]) => [x + dx * disc, y + dy * disc]))
          .pixels.map((p) => ({
            true: kelvinAt(p.scene[0]),
            counted: kelvinAt(p.electrons[0] / each),
          }));
      },
      [id, places, picture.reading.exposure.seconds, picture.seen],
    );

  // Under the Sun: the middle of the Moon's disc is its noon.
  let s = await heatOf('moon', 17_000, 0);
  const [noon] = await kelvins(s.picture, 'moon', [[0, 0]]);
  check(
    Math.abs(noon.true - 385) < 8 && Math.abs(noon.counted - noon.true) < 4,
    `9. the Moon's noon is ${noon.true.toFixed(0)} K, and counted as ${noon.counted.toFixed(0)} (385 measured)`,
  );
  const { heat } = s.picture.reading;
  check(
    Math.abs(heat.hottest - noon.true) < 5 && heat.from < heat.to && heat.to <= heat.most,
    `9. the scale goes from ${heat.from.toFixed(0)} to ${heat.to.toFixed(0)} K`,
  );
  check(
    (await page.getByTestId('heat-legend').count()) === 1 &&
      /Hottest\s*38\d/.test(await panel(page).textContent()),
    '9. the legend shows, and the panel says how hot it is',
  );
  s = await heatOf('moon', 17_000, 180);
  const [midnight] = await kelvins(s.picture, 'moon', [[0, 0]]);
  check(
    Math.abs(midnight.true - 101) < 6 && Math.abs(midnight.counted - midnight.true) < 8,
    `9. its midnight is ${midnight.true.toFixed(0)} K, and counted as ${midnight.counted.toFixed(0)} (101 measured)`,
  );
  await picture(page, 'sensors-9-heat');
  s = await heatOf('jupiter', 900_000, 40);
  const [middle, edge] = await kelvins(s.picture, 'jupiter', [
    [0, 0],
    [0.97, 0],
  ]);
  check(
    Math.abs(middle.true - 131.5) < 3 && edge.true < middle.true - 10,
    `9. Jupiter is ${middle.true.toFixed(0)} K in the middle of its disc and ${edge.true.toFixed(0)} near its edge, as air of 124 K on the whole is`,
  );

  // By hand: all over the scale's top is its last colour, and what is under it dark.
  const colours = async (scale) => {
    await page.evaluate(
      (scale) => window.__spaceGame.sensorsStore.getState().change({ scale }),
      scale,
    );
    const { x, y } = (await drawn(page)).picture.seen.find((b) => b.id === 'jupiter');
    return page.evaluate(([x, y]) => window.__spaceGame.sensors([[x, y]]).pixels[0].shown, [x, y]);
  };
  const over = await colours({ from: 50, to: 100 });
  const under = await colours({ from: 300, to: 400 });
  check(
    over.every((v, k) => Math.abs(v - [252, 255, 164][k]) < 3) && Math.max(...under) < 3,
    `9. hotter than the scale is its last colour (${over}) and colder is black (${under})`,
  );
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().change({ scale: 'auto' }));
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().setSensor('ccd'));
}

/** Smear (step 14), measured in the picture and worked out by hand from a day's length and an orbit. */
async function theSmear(page, check) {
  const expose = async (seconds) => {
    await page.evaluate(
      (exposure) => window.__spaceGame.sensorsStore.getState().change({ exposure }),
      seconds === 'auto' ? seconds : { seconds },
    );
    return drawn(page);
  };
  const find = (s, id) => s.picture.seen.find((b) => b.id === id);
  /** The scene's light along a level row through a body's middle. */
  const row = (s, id, band) =>
    page.evaluate(
      ([x, y, band]) =>
        window.__spaceGame
          .sensors(Array.from({ length: 300 }, (_, k) => [x - 150 + k, y]))
          .pixels.map((p) => p.scene[band]),
      [find(s, id).x, find(s, id).y, band],
    );
  /** How many pixels a sharp row must be drawn out over, one way or the other, to be nearest to a smeared one; and how near, over how near it is as it stands. */
  const drawnOut = (sharp, smeared) => {
    const off = (length) => {
      let sum = 0;
      for (let i = 50; i < sharp.length - 50; i++) {
        let mean = 0;
        for (let k = 0; k < 48; k++) {
          const at = i + (length * (k + 0.5)) / 48;
          const from = Math.floor(at);
          mean += (sharp[from] * (from + 1 - at) + sharp[from + 1] * (at - from)) / 48;
        }
        sum += (mean - smeared[i]) ** 2;
      }
      return Math.sqrt(sum);
    };
    let best = 0;
    for (let length = -40; length <= 40; length += 0.25) if (off(length) < off(best)) best = length;
    return { length: Math.abs(best), left: off(best) / off(0) };
  };
  /** Pixels that the ground in the middle of a disc goes in a time, by the length of a turn. */
  const turning = (s, id, seconds, period) => {
    const pixel = s.view.field / 1024;
    const share = Math.sin(Math.atan(find(s, id).disc * pixel));
    return (((2 * Math.PI * seconds) / period) * share) / (1 - share) / pixel;
  };

  // Jupiter turns in 9 h 55 min 30 s, the Earth in 23 h 56 min 4 s (JPL's physical parameters).
  for (const [id, km, sensor, seconds, period] of [
    ['jupiter', 1_500_000, 'ccd', 200, 35_730],
    ['earth', 120_000, 'thermal', 600, 86_164],
  ]) {
    await lookFrom(page, id, km, 20, id, 'class-6m');
    await page.evaluate((sensor) => {
      const s = window.__spaceGame.sensorsStore.getState();
      s.setSensor(sensor);
      s.change({ exposure: 'auto' });
      s.frameTarget();
    }, sensor);
    await drawn(page);
    await sleep(3000);
    const band = sensor === 'ccd' ? 1 : 0;
    const still = await drawn(page);
    check(
      still.picture.seen.every((b) => b.moments === 1) && find(still, id).moved < 0.01,
      `10. an ordinary picture of ${id} isn't smeared: ${find(still, id).moved.toExponential(1)} px in ${still.picture.reading.exposure.seconds.toExponential(1)} s`,
    );
    const sharp = await row(still, id, band);
    const s = await expose(seconds);
    const hand = turning(s, id, seconds, period);
    const { length, left } = drawnOut(sharp, await row(s, id, band));
    check(
      Math.abs(length / hand - 1) < 0.12 && left < 0.5 && find(s, id).moments > 4,
      `10. ${id} (${sensor}) in ${seconds} s is smeared over ${length} px, ${hand.toFixed(1)} by hand (${find(s, id).moments} moments; ${left.toFixed(2)} of the difference left)`,
    );
  }

  // Io beside Jupiter, which the telescope follows: from a side on which it stands well clear of it. By hand: 421,800 km from Jupiter (JPL's mean elements) it
  // goes at √(GM/a) = 17.33 km/s, and its trail is the angle between where it is as the exposure begins and as it ends.
  await lookFrom(page, 'jupiter', 25_000_000, 15, 'jupiter', 'refractor-100mm');
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 0.03, offset: [0, 0] }),
  );
  const wide = await expose(1500);
  const way = await page.evaluate(async () => {
    const g = window.__spaceGame;
    const { bodyStateIn } = await import('/src/model/system/body.ts');
    const { shipPointAt } = await import('/src/model/sim/world.ts');
    const { world } = g.world.getState();
    const { t } = world.clock;
    const ship = shipPointAt(world, g.sensors().ship, t).state.r;
    const toward = (t) => {
      const { r } = bodyStateIn(world.system, 'io', 'jupiter', t);
      const to = [r.x - ship.x, r.y - ship.y, r.z - ship.z];
      return to.map((c) => c / Math.hypot(...to));
    };
    const [a, b] = [toward(t - 1500), toward(t)];
    const { v } = bodyStateIn(world.system, 'io', 'jupiter', t);
    return {
      speed: Math.hypot(v.x, v.y, v.z),
      angle: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    };
  });
  const io = find(wide, 'io');
  const planet = find(wide, 'jupiter');
  const clear = Math.hypot(io.x - planet.x, io.y - planet.y) - planet.disc;
  // An even line's light is spread by L²/12 along it, and what it is drawn with by as much along it as across.
  const trail = await page.evaluate(
    ([x, y]) => {
      const places = [];
      for (let j = -40; j <= 40; j++) for (let i = -50; i <= 50; i++) places.push([x + i, y + j]);
      const light = window.__spaceGame.sensors(places).pixels.map((p) => p.scene[1]);
      const all = light.reduce((a, b) => a + b);
      const mean = (of) => places.reduce((sum, p, k) => sum + light[k] * of(p), 0) / all;
      const [mx, my] = [mean((p) => p[0]), mean((p) => p[1])];
      const xx = mean((p) => (p[0] - mx) ** 2);
      const yy = mean((p) => (p[1] - my) ** 2);
      const xy = mean((p) => (p[0] - mx) * (p[1] - my));
      return Math.sqrt(12 * Math.hypot(xx - yy, 2 * xy));
    },
    [io.x, io.y],
  );
  const ioByHand = way.angle / (wide.view.field / 1024);
  check(
    Math.abs(way.speed - 17.33) < 0.15 && clear > 100 && ioByHand > 15,
    `10. Io goes at ${way.speed.toFixed(2)} km/s, ${clear.toFixed(0)} px clear of Jupiter`,
  );
  check(
    Math.abs(trail - ioByHand) < 1 && io.moments > 10,
    `10. Io's trail in 25 min is ${trail.toFixed(1)} px long, ${ioByHand.toFixed(1)} by hand, and it ${(2 * io.disc).toFixed(1)} px wide (${io.moments} moments)`,
  );
  check(
    Math.hypot(planet.x - wide.picture.width / 2, planet.y - 512) < 1e-3,
    '10. and Jupiter in the middle, as the telescope follows it',
  );

  // The ship's own motion is in it too, since look 2. One that goes by the Moon at 5 km/s, 20,000 km off, goes 90 km in 18 s; and one in a round orbit 400 km up
  // goes at √(GM/r) = 1.514 km/s. The telescope keeps the Moon in the middle, which then turns by as much as the ship goes round it: the ground in the middle of
  // the disc goes that angle times the radius over the height, as it looks from there. Its path begins
  // now, at the end of the exposure: it is taken to have come as it goes.
  for (const [name, away, v, seconds] of [
    ['passed at 5 km/s', 20_000, 5, 18],
    ['from 400 km up', 2137.4, 1.5145, 1],
  ]) {
    await page.evaluate(
      async ([away, v]) => {
        const g = window.__spaceGame;
        const { world, spawnShip } = g.world.getState();
        const made = spawnShip({
          designId: 'starship',
          orbit: {
            parentId: 'moon',
            t: world.clock.t,
            r: { x: away, y: 0, z: 0 },
            v: { x: 0, y: v, z: 0 },
          },
        });
        if (!made.ok) throw new Error(made.error);
        const s = g.sensorsStore.getState();
        s.selectShip(made.value);
        s.setTarget('moon');
        s.frameTarget();
      },
      [away, v],
    );
    const s = await expose(seconds);
    const moon = find(s, 'moon');
    const pixel = s.view.field / 1024;
    const px = (((v * seconds) / away) * 1737.4) / (away - 1737.4) / pixel;
    check(
      Math.abs(moon.moved / px - 1) < 0.1 &&
        moon.moments > 1 &&
        Math.hypot(moon.x - s.picture.width / 2, moon.y - 512) < 1e-3,
      `10. the Moon ${name} turns its side to the ship by ${moon.moved.toFixed(2)} px in ${seconds} s, ${px.toFixed(2)} by hand, and stays in the middle (${moon.moments} moments)`,
    );
  }
  // An hour from a low orbit, over the night side: the Sun was in sight meanwhile, and is behind the Earth at its end. It doesn't shine through.
  await lookFrom(page, 'earth', 6778, 180, 'earth', 'hubble-class');
  await page.evaluate(async () => {
    const g = window.__spaceGame;
    const { shipPointAt } = await import('/src/model/sim/world.ts');
    const { world, spawnShip } = g.world.getState();
    const { r } = shipPointAt(world, g.sensors().ship, world.clock.t).state;
    const v = { x: (-7.67 * r.y) / 6778, y: (7.67 * r.x) / 6778, z: 0 };
    const made = spawnShip({
      designId: 'starship',
      orbit: { parentId: 'earth', t: world.clock.t, r, v },
    });
    if (!made.ok) throw new Error(made.error);
    const s = g.sensorsStore.getState();
    s.selectShip(made.value);
    s.setTarget('earth');
    s.frameTarget();
  });
  const low = await expose(3600);
  const sun = find(low, 'sun');
  const [there] = await page.evaluate(
    ([x, y]) => window.__spaceGame.sensors([[x, y]]).pixels,
    [sun.x, sun.y],
  );
  // The Sun's own surface is some ten million.
  check(
    sun.as === 'hidden' && find(low, 'earth').moments > 1 && Math.max(...there.scene) < 200,
    `10. after an hour from a low orbit the Sun doesn't shine through the Earth (${Math.max(...there.scene).toFixed(1)} W/m²/sr where it is)`,
  );
  // The Sun's disc just clear of the Earth's: more light than the picture's numbers hold, and an exposure all the same.
  await lookFrom(page, 'earth', 730_000, 179.05, 'earth', 'refractor-100mm');
  const beside = await drawn(page);
  const { seconds } = beside.reading.exposure;
  check(
    find(beside, 'sun').as === 'disc' && seconds > 0 && beside.reading.stretch.white > 0,
    `10. with the Sun's disc beside the Earth's, Auto comes to an exposure (${seconds?.toExponential(1)} s)`,
  );
  await expose('auto');
}

/**
 * A generated world with four times the Earth's air, from 12 radii off and 25° round from under its star: along its edge towards the night, near its poles, the haze
 * over the disc and the air beside it fade out together (step 14a). Before, the disc went black and a bright ring stood beside it.
 */
async function theNightEdge(page, check) {
  await page.evaluate(() => window.__spaceGame.generated('usa'));
  await page.waitForFunction(
    () => window.__spaceGame.world.getState().scenario?.params?.seed === 'usa',
    undefined,
    { timeout: 20_000 },
  );
  await page.evaluate(() => {
    const g = window.__spaceGame;
    g.freeze(true);
    g.view.getState().setMainView('sensors');
  });
  await until(async () => (await sensors(page)).picture);
  const id = 'gen-p5';
  const radius = await page.evaluate(
    (id) => window.__spaceGame.world.getState().world.system.bodies[id].radius,
    id,
  );
  await lookFrom(page, id, 12 * radius, 25, id, 'hubble-class');
  // Until it wears its own map, with its clouds.
  await until(
    () => page.evaluate(() => window.__spaceGame.sensors().picture.memory.textures >= 9),
    60_000,
  );
  await sleep(3000);
  const s = await drawn(page);
  const { x, y, disc } = s.picture.seen.find((b) => b.id === id);
  const edges = await page.evaluate(
    ([x, y, disc]) => {
      const g = window.__spaceGame;
      const middle = g.sensors([[x, y]]).pixels[0].light[1];
      // By the angle from the way to the night round to the pole: 20 pixels inside the edge to 20 beside it.
      return [20, 50, 65].map((angle) => {
        const way = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
        const places = Array.from({ length: 41 }, (_, k) =>
          way.map((w, i) => [x, y][i] + (disc + k - 20) * w),
        );
        return g.sensors(places).pixels.map((p) => p.light[1] / middle);
      });
    },
    [x, y, disc],
  );
  for (const [k, angle] of [20, 50, 65].entries()) {
    let low = Infinity;
    let rise = 0;
    for (const light of edges[k].slice(10)) {
      low = Math.min(low, light);
      rise = Math.max(rise, light - low);
    }
    const row = edges[k]
      .filter((_, i) => i >= 14 && i <= 24 && i % 2 === 0)
      .map((light) => (100 * light).toFixed(2));
    check(
      rise < 0.005,
      `11. ${angle}° round the night side, a world's light falls across its edge without a gap: it never rises by more than ${(100 * rise).toFixed(2)}% of the middle's (${row.join(', ')}%, 6 px inside to 4 beside)`,
    );
  }
  check(edges[2][10] > 0.05 && edges[2][40] < 0.005, '11. from lit ground to black sky');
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
  await pick(page, 'Telescope', /^6 m class/);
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

await smoke('Sensors view', run);
