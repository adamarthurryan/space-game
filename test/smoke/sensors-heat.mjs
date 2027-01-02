// The sensors view's thermal sensor (sprint 16e's step 13): the Moon's heat and Jupiter's, and its scale. The clock is stopped.

import { smoke } from './lib.mjs';
import { drawn, lookFrom, narrow, openSensors, panel, picture, until } from './sensorsLib.mjs';

/** The thermal sensor (step 13): what it reads of worlds whose heat is known, and its scale. */
async function theHeat(page, check) {
  const near = 'close-range-camera';
  const heatOf = async (parent, km, phase, settings = {}, telescope = near) => {
    await lookFrom(page, parent, km, phase, parent, telescope);
    await page.evaluate((settings) => {
      const s = window.__spaceGame.sensorsStore.getState();
      s.setSensor('thermal');
      s.change({ exposure: 'auto', scale: 'auto', ...settings });
      s.frameTarget();
    }, settings);
    return drawn(page);
  };
  /** K of the scene's own light and of the counts, at places over the disc by its radius. */
  const kelvins = (picture, id, places) =>
    page.evaluate(
      async ([id, places, exposure, seen]) => {
        const { kelvinAt, electrons } = await import('/src/model/sensing/index.ts');
        const { SENSORS, TELESCOPES, FILTERS } =
          await import('/src/foundation/content/telescopes.ts');
        const g = window.__spaceGame;
        const { x, y, disc } = seen.find((b) => b.id === id);
        const telescope = TELESCOPES.find((t) => t.id === g.sensors().telescope);
        const each = electrons(
          1,
          telescope,
          SENSORS.thermal,
          telescope.cameras.thermal.pixel,
          exposure,
          FILTERS.clear,
        );
        return g
          .sensors(places.map(([dx, dy]) => [x + dx * disc, y + dy * disc]))
          .pixels.map((p) => ({
            true: kelvinAt(p.scene[0]),
            counted: kelvinAt(p.electrons[0] / each),
          }));
      },
      [id, places, picture.reading.exposure, picture.seen],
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
      !!(await until(async () => /Hottest\s*38\d/.test(await panel(page).textContent()))),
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

  // A telescope's own warmth (step 14b): by mirrors at 100 K Pluto is lost in their grain, and by mirrors at 45 K Neptune, of 59 K, isn't.
  const warm = (await heatOf('pluto', 50_000, 40)).picture.reading;
  const cold = (await heatOf('neptune', 30_000_000, 40, {}, 'webb-class')).picture.reading;
  check(
    warm.heat.hottest === null && warm.heat.least > 60,
    `9. optics at 100 K tell nothing colder than ${warm.heat.least.toFixed(0)} K from their own warmth, and don't find Pluto in it (${warm.heat.hottest?.toFixed(0) ?? 'nothing'} in ${warm.exposure.seconds.toFixed(1)} s)`,
  );
  check(
    Math.abs(cold.heat.hottest - 63) < 2 && cold.heat.least < 52,
    `9. the Webb class's, at 45 K, find it at ${cold.heat.hottest?.toFixed(0)} K in the middle, as air of 59 K on the whole is (from ${cold.heat.least.toFixed(0)} K on)`,
  );
}

await smoke('Sensors: heat', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  await theHeat(page, check);
});
