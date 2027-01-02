// The sensors view's picture, by what its CCD counts (sprint 16e's steps 11 and 11b): a crescent at a short and a long exposure, the histograms, the grain,
// and the halo of what is over-exposed. The clock is stopped.

import { smoke } from './lib.mjs';
import {
  drawn,
  expose,
  lookFrom,
  openSensors,
  panel,
  picture,
  sensors,
  until,
} from './sensorsLib.mjs';

/** The halo of a crescent Moon, from farther off: how far it shows at longer and longer exposures, and how much light it is. */
async function theHalo(page, check) {
  const telescope = 'reflector-400mm';
  await lookFrom(page, 'moon', 62_000, 120, 'moon', telescope, { filter: 'green' });
  // Wide enough that what is looked at beside it is in the picture.
  await page.evaluate(() => {
    const g = window.__spaceGame;
    const { view } = g.sensors();
    g.sensorsStore.getState().setView({ ...view, field: 2 * view.field });
  });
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
    const { seconds, darkFilters } = s.picture.reading.exposure;
    await expose(page, seconds * times, darkFilters);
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

await smoke('Sensors: the picture', async (page, check) => {
  await openSensors(page);

  // A crescent Moon, full in the Earth's sky but for a little.
  await lookFrom(page, 'moon', 30_000, 150, 'moon', 'refractor-100mm');
  const s = await drawn(page);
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
  check(
    !!(await until(async () =>
      /\d (ns|µs|ms|s) through each filter, for the brightest part/.test(
        await panel(page).textContent(),
      ),
    )),
    '7. the panel says what Auto came to',
  );
  await picture(page, 'sensors-3-crescent');
  await expose(page, 100);
  const long = await at({ x, y }, places);
  // The crescent's halo is over its night and the sky alike by now (step 11b), so the Earth's light is the step at the dark edge: within it and without.
  const dark = short[0] < short[1] ? -1 : 1;
  const [within, without] = await at({ x, y }, [
    [0.97 * dark, 0],
    [1.03 * dark, 0],
  ]);
  check(
    Math.max(long[0], long[1]) > 64_900 && within < 64_000 && within > 1.2 * without,
    `7. at 100 s its edge is full and the Earth's light shows its night at the dark edge, over the halo (${within.toFixed(0)} electrons within it, ${without.toFixed(0)} without)`,
  );
  await picture(page, 'sensors-4-earthshine');
  // A finished picture stays (step 14d): another is asked for.
  const { pictures } = (await sensors(page)).picture;
  await page.evaluate(() => window.__spaceGame.sensorsStore.getState().exposeAnew());
  await until(async () => (await sensors(page)).picture.pictures > pictures, 15_000);
  const same = await at({ x, y }, places);
  check(same.join() === long.join(), '7. held, the grain is the same in every picture');

  await theHalo(page, check);
});
