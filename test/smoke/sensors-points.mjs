// What the sensors view draws as points (sprint 16e's step 11): how wide one is, its light, and what is hidden behind a planet; the wheel, a drag and a
// double click; and nothing left on the GPU after. The clock is stopped.

import { smoke } from './lib.mjs';
import { drawn, lookFrom, narrow, openSensors, picture, sensors, until } from './sensorsLib.mjs';

await smoke('Sensors: points and zoom', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  let s;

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
  // Wide enough for its moons as they stand now.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const { view } = g.sensors();
    g.sensorsStore.getState().setView({ ...view, field: 10 * view.field });
  });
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
  await until(async () => (await sensors(page)).view.field < s.view.field);
  const nearer = (await drawn(page)).view.field;
  check(
    nearer < s.view.field * 0.9,
    `7. the wheel zooms (${s.view.field.toFixed(4)} → ${nearer.toFixed(4)} rad)`,
  );
  // Eased, in real time, with the page's clock held and stepped by 20 ms: nearer at each picture, and the automatic exposure the same, as the camera's own
  // pixels take in as much at any zoom.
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
      steps.push([s.drawn.field, s.picture.reading.exposure.seconds]);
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
    `7. without a flicker: the automatic exposure stays within ${(100 * (Math.max(...exposures) / Math.min(...exposures) - 1)).toFixed(1)}%`,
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
});
