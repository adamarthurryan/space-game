// The cameras' real pixels in the sensors view (sprint 16e's step 14b): what one of them counts and for how long, one of the picture's as the mean of many, one
// seen over many of the picture's, the frames that a wide view is put together from, and dark filters. The clock is stopped.

import { smoke } from './lib.mjs';
import { drawn, expose, lookFrom, narrow, openSensors, picture } from './sensorsLib.mjs';

/** rad. */
const ARCSEC = Math.PI / 648_000;

await smoke('Sensors: real pixels', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  const view = (field, offset = [0, 0]) =>
    page.evaluate(([field, offset]) => window.__spaceGame.sensorsStore.getState().setView({ field, offset }), [field, offset]); // prettier-ignore
  const pixels = (places) =>
    page.evaluate((places) => window.__spaceGame.sensors(places).pixels, places);

  // The Earth from 850,000 km by the Hubble class: pixels of 0.0395″, some 0.5 s at the least, so behind dark filters.
  await lookFrom(page, 'earth', 850_000, 40, 'earth', 'hubble-class', { filter: 'green' });
  let s = await drawn(page);
  const { exposure, histograms } = s.picture.reading;
  check(
    exposure.seconds >= 0.5 &&
      exposure.seconds < 5 &&
      exposure.darkFilters >= 1 &&
      Math.abs(histograms[0].most / 52_000 - 1) < 0.03,
    `12. the Earth by the Hubble class takes ${exposure.seconds.toFixed(2)} s behind ${exposure.darkFilters} dark filters, its brightest pixel four fifths full (${histograms[0].most.toFixed(0)})`,
  );
  // By hand: W/m²/sr of the scene on π 1.2² m², over 0.0395″ squared, 69% of its photons of 535 nm.
  const { x, y, disc } = s.picture.seen.find((b) => b.id === 'earth');
  const lit = (await pixels([[x + 0.3 * disc, y], [x - 0.3 * disc, y]])).sort((a, b) => b.light[0] - a.light[0])[0]; // prettier-ignore
  const byHand =
    ((lit.light[0] * Math.PI * 1.2 ** 2 * (0.0395 * ARCSEC) ** 2 * exposure.seconds) /
      10 ** exposure.darkFilters) *
    0.69 *
    (535e-9 / (6.62607015e-34 * 299_792_458));
  check(
    Math.abs(lit.electrons[0] / byHand - 1) < 0.02,
    `12. a pixel counts what a real one does, at whatever zoom: ${lit.electrons[0].toFixed(0)} electrons, ${byHand.toFixed(0)} by hand`,
  );
  const by = async (seconds, darkFilters) => {
    await expose(page, seconds, darkFilters);
    return (await pixels([[x + 0.3 * disc, y], [x - 0.3 * disc, y]])).sort((a, b) => b.light[0] - a.light[0])[0].electrons[0]; // prettier-ignore
  };
  const [ten, one] = [
    await by(exposure.seconds, exposure.darkFilters),
    await by(exposure.seconds, exposure.darkFilters + 1),
  ];
  check(
    Math.abs(ten / one / 10 - 1) < 0.05,
    `12. a dark filter more passes a tenth (${ten.toFixed(0)} and ${one.toFixed(0)})`,
  );

  // Neptune is far off, a point in empty sky. That is for its noise alone, by one real pixel to one of the picture's and by 9 × 9.
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().setTarget('neptune'));
  const grainOf = async (times) => {
    await view(0.0395 * ARCSEC * 1024 * times);
    const now = await expose(page, 1);
    const places = Array.from({ length: 900 }, (_, k) => [50 + (k % 30), 500 + Math.floor(k / 30)]);
    const counts = (await pixels(places)).map((p) => p.electrons[0] - p.light[0]);
    const mean = counts.reduce((a, b) => a + b) / 900;
    return {
      field: now.view.field,
      spread: Math.sqrt(counts.reduce((sum, n) => sum + (n - mean) ** 2, 0) / 900),
    };
  };
  const single = await grainOf(1.0001);
  const mean = await grainOf(9);
  check(
    Math.abs(single.spread / 3.1 - 1) < 0.08 && Math.abs(single.spread / mean.spread / 9 - 1) < 0.1,
    `12. the grain of empty sky is ${single.spread.toFixed(2)} electrons in a real pixel, and ${mean.spread.toFixed(3)} in the mean of 81 (a ninth)`,
  );

  // The nearest zoom: a real pixel over some of the picture's, all of it alike, and the mean of the light over it.
  await page.evaluate(() => {
    const s = window.__spaceGame.sensorsStore.getState();
    s.setTarget('moon');
    s.change({ exposure: 'auto' });
    s.setView({ field: 0, offset: [0, 0] });
  });
  s = await drawn(page);
  const wide = 0.0395 * ARCSEC * (1024 / s.view.field);
  const centre = [s.picture.width / 2, 512];
  const side = 60;
  const places = [];
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) places.push([centre[0] - side / 2 + i, centre[1] - side / 2 + j]); // prettier-ignore
  const near = await pixels(places);
  const block = ([px, py]) =>
    [px, py].map((p, k) => Math.floor((Math.floor(p) + 0.5 - centre[k]) / wide + 0.5));
  const blocks = new Map();
  places.forEach((p, k) => {
    const key = block([p[0], p[1]]).join();
    blocks.set(key, [...(blocks.get(key) ?? []), near[k].electrons[0]]);
  });
  const whole = [...blocks.values()].filter((b) => b.length >= Math.floor(wide) ** 2);
  const levels = new Set(whole.map((b) => b[0]));
  check(
    wide > 5 && whole.length > 60 && whole.every((b) => b.every((n) => n === b[0])),
    `12. zoomed in, a real pixel is ${wide.toFixed(2)} of the picture's wide, and even all over (${whole.length} of them looked at)`,
  );
  check(
    // A float16 holds such counts in steps of 32 electrons, and the grain is some 230.
    levels.size > 0.3 * whole.length,
    `12. each with a grain of its own (${levels.size} different counts)`,
  );
  await picture(page, 'sensors-10-pixels');

  // As far out as it goes: some 200 frames, outlined where they are.
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 1, offset: [0, 0] }),
  );
  s = await drawn(page);
  const said = (await page.getByTestId('sensor-mosaic').textContent()).match(/(\d+) × (\d+) = (\d+)/); // prettier-ignore
  const [columns, rows, all] = said.slice(1).map(Number);
  const box = await page.getByTestId('sensor-frames').boundingBox();
  const host = await page.getByTestId('sensor-picture').boundingBox();
  const frame = [box.width / columns, box.height / rows].map((v) => (v / host.height) * (s.view.field / ARCSEC)); // prettier-ignore
  check(
    all === columns * rows && all <= 200 && all > 120 && frame.every((v) => Math.abs(v / 162 - 1) < 0.01), // prettier-ignore
    `12. the widest view is ${columns} × ${rows} frames, each outlined at ${frame.map((v) => v.toFixed(1)).join(' × ')}″ (162″ square)`,
  );
  check(
    box.width >= host.width - 1 &&
      box.height >= host.height - 1 &&
      Math.abs(box.x + box.width / 2 - host.x - host.width / 2) < 1,
    '12. which cover the picture, about its middle',
  );
  await picture(page, 'sensors-11-mosaic');
});
