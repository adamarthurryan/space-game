// The sensors view's automatic exposure (sprint 16e's step 14c): that it stops at a pixel of smear, goes by the ground beside a star and beside lava, ends where
// there is nothing to see, and goes by a part of the picture that is clicked on. The clock is stopped.

import { findSystem } from './find.mjs';
import { smoke } from './lib.mjs';
import {
  drawn,
  expose,
  lookFrom,
  narrow,
  openSensors,
  panel,
  picture,
  sensors,
  wide,
} from './sensorsLib.mjs';

/** A moon that heat from within melts in places, under next to no air. */
const { seed: LAVA, found: lava } = findSystem('a volcanic moon', ({ system }) => {
  const moon = Object.values(system.bodies).find(
    (b) =>
      b.class === 'moon' &&
      b.radius > 1000 &&
      b.world?.surface === 'volcanic' &&
      b.world.atmosphere.pressure < 0.001,
  );
  return moon && { id: moon.id, radius: moon.radius };
});

await smoke('Sensors: the automatic exposure', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  const find = (s, id) => s.picture.seen.find((b) => b.id === id);
  const electrons = (places) =>
    page.evaluate(
      (places) => window.__spaceGame.sensors(places).pixels.map((p) => p.electrons[0]),
      places,
    );
  /** Marks the part about a place in the picture, as a click there does, or a smaller one: a `share`th of the picture high. */
  const mark = (x, y, share = 100) =>
    page.evaluate(
      async ([x, y, share]) => {
        const g = window.__spaceGame;
        const { offsetAt } = await import('/src/app/render/sensor/sensorFrame.ts');
        const { view, picture } = g.sensors();
        const offset = offsetAt(view, picture.width, x, y);
        g.sensorsStore.getState().setRegion({ offset, size: view.field / share });
      },
      [x, y, share],
    );

  // Pluto passed at 20 km/s, 7,000 km off, in the little light there is.
  await lookFrom(page, 'pluto', 7000, 60, 'pluto', 'refractor-100mm', { filter: 'green' });
  await page.evaluate(async () => {
    const g = window.__spaceGame;
    const { shipPointAt } = await import('/src/model/sim/world.ts');
    const { world, spawnShip } = g.world.getState();
    const { t } = world.clock;
    const { r } = shipPointAt(world, g.sensors().ship, t).state;
    const v = { x: (-20 * r.y) / 7000, y: (20 * r.x) / 7000, z: 0 };
    const made = spawnShip({ designId: 'starship', orbit: { parentId: 'pluto', t, r, v } });
    if (!made.ok) throw new Error(made.error);
    const s = g.sensorsStore.getState();
    s.selectShip(made.value);
    s.setTarget('pluto');
    s.change({ filter: 'green' });
    s.frameTarget();
  });
  let s = await drawn(page);
  const passed = s.picture.reading;
  const pluto = find(s, 'pluto');
  check(
    passed.auto.end === 'smear' &&
      pluto.moved > 0.85 &&
      pluto.moved < 1.15 &&
      passed.histograms[0].most > 300 &&
      passed.histograms[0].most < 26_000,
    `13. Pluto passed at 20 km/s: ${passed.exposure.seconds.toPrecision(3)} s, in which it goes ${pluto.moved.toFixed(2)} px, its brightest pixel ${((100 * passed.histograms[0].most) / 65_000).toFixed(1)}% full`,
  );
  await picture(page, 'sensors-12-passed');
  await expose(page, 5 * passed.exposure.seconds);
  const byHand = find(await sensors(page), 'pluto').moved;
  check(byHand > 4, `13. and by hand it goes on: ${byHand.toFixed(1)} px in five times as long`);

  await wide(page);
  // The Sun's disc just clear of the Earth's: the Earth's light is exposed for, and the Sun burns out.
  await lookFrom(page, 'earth', 730_000, 179.05, 'earth', 'refractor-100mm', { filter: 'green' });
  s = await drawn(page);
  const ground = s.picture.reading;
  const sun = find(s, 'sun');
  const [onSun] = await electrons([[sun.x, sun.y]]);
  check(
    sun.as === 'disc' && ground.auto.burns === 'star' && onSun >= 64_900,
    `13. with the Sun's disc beside the Earth's it is the Sun that burns out (${onSun.toFixed(0)} electrons in ${ground.exposure.seconds.toExponential(1)} s behind ${ground.exposure.darkFilters ?? 0} dark filters)`,
  );
  await mark(sun.x, sun.y);
  s = await drawn(page);
  const star = s.picture.reading;
  const [exposed] = await electrons([[sun.x, sun.y]]);
  check(
    star.auto.burns === null && exposed > 20_000 && exposed < 55_000,
    `13. marked, it is exposed for, and isn't black (${exposed.toFixed(0)} electrons behind ${star.exposure.darkFilters} dark filters)`,
  );
  await picture(page, 'sensors-13-star');

  // And well clear of it, in a wide view: a crescent Earth as if there were no Sun.
  await lookFrom(page, 'earth', 30_000, 155, 'earth', 'close-range-camera', { filter: 'green' });
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 1, offset: [0, 0] }),
  );
  s = await drawn(page);
  const earth = find(s, 'earth');
  const edge = await electrons(
    Array.from({ length: 101 }, (_, k) => [earth.x + (k / 50 - 1) * earth.disc, earth.y]),
  );
  const day1 = Math.max(...edge);
  check(
    find(s, 'sun')?.as === 'disc' &&
      s.picture.reading.auto.burns === 'star' &&
      day1 > 8000 &&
      day1 < 60_000,
    `13. nor is a crescent Earth dark or white with the Sun in view (${day1.toFixed(0)} electrons at the most across it)`,
  );
  await picture(page, 'sensors-16-crescent');
  await mark(find(s, 'sun').x, find(s, 'sun').y, 10);
  s = await drawn(page);
  const own = s.picture.reading;
  check(
    own.auto.burns === null && own.histograms[0].most < 60_000,
    `13. and the Sun, marked with sky round it, is exposed for (${own.exposure.darkFilters} dark filters)`,
  );

  await narrow(page);
  // Nothing but sky.
  await lookFrom(page, 'neptune', 3_000_000, 40, 'neptune', 'class-1m', { filter: 'green' });
  await page.evaluate(() => {
    const g = window.__spaceGame;
    g.sensorsStore.getState().setView({ field: 1e-5, offset: [0, 0.03] });
  });
  s = await drawn(page);
  const { exposure: none, auto: why } = s.picture.reading;
  check(
    why.end === 'nothing' && none.seconds === 1,
    `13. where there is only sky it takes ${none.seconds} s (${why.end}; ${s.picture.seen.length} bodies in view)`,
  );

  // By hand, on a crescent Moon: a click on its night, and one on its day.
  await lookFrom(page, 'moon', 30_000, 130, 'moon', 'refractor-100mm', { filter: 'green' });
  s = await drawn(page);
  const day = s.picture.reading.exposure;
  const box = await page.getByTestId('sensor-picture').boundingBox();
  const { x, y, disc } = find(s, 'moon');
  const px = box.height / 1024;
  const onPage = ([dx, dy]) => [box.x + (x + dx * disc) * px, box.y + (1024 - y - dy * disc) * px];
  const across = await electrons([-0.9, 0.9].map((dx) => [x + dx * disc, y]));
  const lit = across[0] > across[1] ? -1 : 1;
  const total = ({ seconds, darkFilters = 0 }) => seconds / 10 ** darkFilters;
  const night = [-0.5 * lit, 0];
  await page.mouse.click(...onPage(night));
  s = await drawn(page);
  const dark = s.picture.reading;
  const [inNight, inDay] = await electrons([
    [x + night[0] * disc, y],
    [x + 0.95 * lit * disc, y],
  ]);
  const outline = await page.getByTestId('sensor-region').boundingBox();
  const [mx, my] = onPage(night);
  check(
    total(dark.exposure) > 100 * total(day) && inNight > 2000 && inDay >= 64_900,
    `13. a click on the Moon's night exposes for it: ${total(day).toExponential(1)} s before, ${total(dark.exposure).toPrecision(3)} s now (${dark.auto.end}), with ${inNight.toFixed(0)} electrons there and its day full`,
  );
  check(
    Math.abs(outline.x + outline.width / 2 - mx) < 1.5 &&
      Math.abs(outline.y + outline.height / 2 - my) < 1.5 &&
      Math.abs(outline.height / box.height - 0.1) < 0.005,
    '13. and the part is outlined where the click was, a tenth of the picture high',
  );
  await picture(page, 'sensors-14-night');
  const region = () => sensors(page).then((s) => JSON.stringify(s.region));
  const marked = await region();
  await page.mouse.move(mx, my);
  await page.mouse.down();
  await page.mouse.move(mx + 50, my + 20, { steps: 3 });
  await page.mouse.up();
  const moved = await page.getByTestId('sensor-region').boundingBox();
  check(
    (await region()) === marked &&
      Math.abs(moved.x - outline.x - 50) < 2 &&
      Math.abs(moved.y - outline.y - 20) < 2,
    '13. a drag still pans, marks nothing, and takes the marked part along',
  );
  await page.mouse.dblclick(box.x + 30, box.y + box.height - 30);
  check(
    (await region()) === marked && (await drawn(page)).view.offset.every((v) => v === 0),
    '13. a double click centres the target and marks nothing',
  );
  await page.mouse.click(...onPage([0.95 * lit, 0]));
  s = await drawn(page);
  const bright = total(s.picture.reading.exposure);
  check(
    (await region()) !== marked && Math.abs(bright / total(day) - 1) < 0.3,
    `13. a click on its day exposes for that again (${bright.toExponential(1)} s)`,
  );
  await panel(page).getByRole('button', { name: 'Go by the whole picture' }).click();
  s = await drawn(page);
  check(
    s.region === null &&
      (await page.getByTestId('sensor-region').count()) === 0 &&
      Math.abs(total(s.picture.reading.exposure) / total(day) - 1) < 0.02,
    '13. and the panel puts it back to the whole picture',
  );

  // Lava in heat: it burns out, and the ground round it is exposed for.
  await page.evaluate((seed) => window.__spaceGame.generated(seed), LAVA);
  await page.waitForFunction(
    (seed) => window.__spaceGame.world.getState().scenario?.params?.seed === seed,
    LAVA,
    { timeout: 30_000 },
  );
  await page.evaluate(() => {
    window.__spaceGame.freeze(true);
    window.__spaceGame.view.getState().setMainView('sensors');
  });
  await lookFrom(page, lava.id, 3 * lava.radius, 60, lava.id, 'close-range-camera');
  await page.evaluate(() => {
    const s = window.__spaceGame.sensorsStore.getState();
    s.setSensor('thermal');
    s.change({ exposure: 'auto', scale: 'auto' });
  });
  s = await drawn(page);
  const heat = s.picture.reading;
  const world = find(s, lava.id);
  const places = [];
  for (let j = -7; j <= 7; j++)
    for (let i = -7; i <= 7; i++)
      if (Math.hypot(i, j) < 7)
        places.push([world.x + (i / 7.5) * world.disc, world.y + (j / 7.5) * world.disc]);
  const seen = (await page.evaluate((p) => window.__spaceGame.sensors(p).pixels.map((q) => [q.electrons[0], q.scene[0], q.scene[1]]), places)).sort((a, b) => a[0] - b[0]); // prettier-ignore
  const full = heat.heat.most;
  const grounds = seen.filter(([, all, rest]) => all < 1.01 * rest).map(([n]) => n);
  check(
    heat.auto.burns === 'lava' && grounds.at(-1) > 15_000 && heat.heat.hottest > 0.999 * full,
    `13. on ${lava.id} of ${LAVA} lava burns out in heat, over ${full.toFixed(0)} K, and the ground fills up to ${grounds.at(-1).toFixed(0)} electrons`,
  );
  await picture(page, 'sensors-15-lava');
});
