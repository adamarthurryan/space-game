// Exposures in game time in the sensors view (sprint 16e's step 14d): that a stack comes to what one taken at once does, however the time is cut, with its grain
// fading and its brightness as it was; its bar and its caption; that a finished one stays, and repeats if that is chosen; short ones as live as ever; a body that
// goes by; and an empty sky, which is dark. The clock is stepped by hand, but for the last part, where it runs.

import { smoke } from './lib.mjs';
import {
  drawn,
  lookFrom,
  narrow,
  openSensors,
  panel,
  picture,
  sensors,
  until,
} from './sensorsLib.mjs';

/** Puts the clock on by some seconds, and waits for the picture of then. */
async function pass(page, seconds) {
  await page.evaluate((s) => (window.__spaceGame.world.getState().world.clock.t += s), seconds);
  return drawn(page);
}
const change = (page, settings) =>
  page.evaluate((s) => window.__spaceGame.sensorsStore.getState().change(s), settings);
/** Of a square of the picture about a place, each band's mean and spread, in electrons of a subframe; `apart` takes places further apart than a real pixel is wide, each with a grain of its own. */
const square = (page, x, y, half = 10, apart = 1) =>
  page.evaluate(
    ([x, y, half, apart]) => {
      const places = [];
      for (let i = -half; i < half; i++)
        for (let j = -half; j < half; j++) places.push([x + i * apart, y + j * apart]);
      const { pixels } = window.__spaceGame.sensors(places);
      return [0, 1, 2].map((band) => {
        const v = pixels.map((p) => p.electrons[band]);
        const mean = v.reduce((a, b) => a + b) / v.length;
        return { mean, spread: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) };
      });
    },
    [Math.round(x), Math.round(y), half, apart],
  );
const find = (s, id) => s.picture.seen.find((b) => b.id === id);
const caption = (page) => page.getByTestId('sensor-exposure').textContent();
/** …once it says so: it is told a few times a second. */
const says = (page, what) => until(async () => (await caption(page)).startsWith(what) && caption(page)); // prettier-ignore
const bar = (page) => page.getByRole('progressbar', { name: 'Exposure' });

await smoke('Sensors: exposures in game time', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  await page.evaluate(() => window.__spaceGame.sensorsAtOnce(false));

  // Something goes by during an exposure: Io before Jupiter, a trail from where it was to where it is.
  await lookFrom(page, 'jupiter', 25_000_000, 15, 'jupiter', 'refractor-100mm', { filter: 'green', exposure: { seconds: 2000, darkFilters: 5 }, subframe: 100 }); // prettier-ignore
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 0.05, offset: [0, 0] }),
  );
  let s = await drawn(page);
  const from = find(s, 'io');
  for (const step of [500, 500, 500]) await pass(page, step);
  await picture(page, 'sensors-22-passing');
  s = await pass(page, 500);
  const to = find(s, 'io');
  const way = Math.hypot(to.x - from.x, to.y - from.y);
  const along = await page.evaluate(
    ([a, b]) =>
      window.__spaceGame
        .sensors(
          [0.1, 0.5, 0.9].map((k) => [
            Math.round(a.x + k * (b.x - a.x)),
            Math.round(a.y + k * (b.y - a.y)),
          ]),
        )
        .pixels.map((p) => p.electrons[0]),
    [from, to],
  );
  const offIt = (await square(page, (from.x + to.x) / 2, to.y + 60))[0];
  check(
    way > 10 && along.every((v) => v > offIt.mean + 8 * offIt.spread),
    `14. Io leaves a trail over ${way.toFixed(0)} px, each picture's share end to end with the last's: ${along.map((v) => v.toFixed(0))} electrons along it, ${offIt.mean.toFixed(1)} ± ${offIt.spread.toFixed(1)} beside it`,
  );

  // Pluto behind dark filters, as faint as few discs are: in colour, each filter's four subframes of 50 s in turns.
  const set = { exposure: { seconds: 200, darkFilters: 4 }, subframe: 50, repeat: null };
  await lookFrom(page, 'pluto', 2_000_000, 30, 'pluto', 'reflector-400mm', set);
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 6e-3, offset: [0, 0] }),
  );
  s = await drawn(page);
  const { x, y } = find(s, 'pluto');
  const first = await square(page, x, y, 3);
  /** A strip of empty sky, well off the disc. */
  const skyOf = () => square(page, 110, 512, 16, 6);
  const firstSky = await skyOf();
  check(
    s.picture.run?.ran === 0 && first[1].mean > 0 && (await bar(page).count()) === 1,
    `14. an exposure of ten minutes shows a first look before any time has passed: ${await caption(page)}`,
  );
  await picture(page, 'sensors-17-first-look');
  const looks = [];
  for (const [step, name] of [
    [25, null],
    [185, 'early'],
    [240, null],
    [149, 'late'],
  ]) {
    s = await pass(page, step);
    looks.push({ ran: s.picture.run.ran, now: await caption(page), sky: await skyOf(), disc: await square(page, x, y, 3) }); // prettier-ignore
    if (name) await picture(page, `sensors-18-${name}`);
  }
  check(
    looks.every((l) => l.now.startsWith('Exposing')) &&
      Number(await bar(page).getAttribute('aria-valuenow')) === 99,
    `14. its caption and its bar go with it: ${looks.map((l) => l.now.slice(10)).join('; ')}`,
  );
  const spreads = [firstSky, ...looks.map((l) => l.sky)].map((b) => b[1].spread);
  check(
    spreads[0] > 5 * spreads[2] && spreads[2] > 1.3 * spreads.at(-1),
    `14. and its grain fades: ${spreads.map((v) => v.toFixed(2)).join(', ')} electrons`,
  );
  s = await pass(page, 1);
  const stacked = { disc: await square(page, x, y, 3), sky: await skyOf() };
  check(
    s.picture.run === null && (await bar(page).count()) === 0,
    `14. done, it says what it was: ${await caption(page)}`,
  );
  await picture(page, 'sensors-19-done');
  const shown = s.picture.pictures;
  const ended = s.picture.ended;
  s = await pass(page, 5000);
  check(
    s.picture.ended === ended && s.picture.pictures === shown,
    '14. and stays as the time goes on',
  );

  // The same taken all at once, as what it should have come to, with the exposure at the same time.
  const again = async (how) => {
    await page.evaluate((how) => {
      const g = window.__spaceGame;
      g.world.getState().world.clock.t -= how.back;
      g.sensorsAtOnce(how.atOnce);
      g.holdGrain(how.seed);
    }, how);
    return drawn(page);
  };
  await again({ back: 5000, atOnce: true, seed: 8 });
  const atOnce = { disc: await square(page, x, y, 3), sky: await skyOf() };
  const near = (a, b, by) => [0, 1, 2].every((k) => Math.abs(a[k] / b[k] - 1) < by);
  const of = (b, what) => b.map((v) => v[what]);
  check(
    near(of(stacked.disc, 'mean'), of(atOnce.disc, 'mean'), 0.06) &&
      near(of(stacked.sky, 'spread'), of(atOnce.sky, 'spread'), 0.15),
    `14. its light and its grain are those of one taken at once: ${of(stacked.disc, 'mean').map((v) => v.toFixed(1))} and ${of(atOnce.disc, 'mean').map((v) => v.toFixed(1))} electrons, ± ${of(stacked.sky, 'spread').map((v) => v.toFixed(2))} and ${of(atOnce.sky, 'spread').map((v) => v.toFixed(2))}`,
  );
  // In one slice, as at a high warp: thousands of subframes as one sum.
  await change(page, { subframe: 0.05 });
  await again({ back: 0, atOnce: false, seed: 9 });
  s = await pass(page, 1e5);
  const many = { disc: await square(page, x, y, 3), sky: await skyOf() };
  const { stack } = s.picture.reading;
  // 3.1 electrons of reading noise in each of them: nearly all there is.
  const hand = 3.1 / Math.sqrt(stack.subframes * s.picture.many);
  check(
    s.picture.run === null &&
      stack.subframes === 4000 &&
      near(
        of(many.disc, 'mean'),
        of(atOnce.disc, 'mean').map((v) => v / 1000),
        0.25,
      ) && // prettier-ignore
      many.sky.every((b) => Math.abs(b.spread / hand - 1) < 0.15),
    `14. 12,000 subframes come in one picture at a high warp, with the grain of them all: ± ${of(many.sky, 'spread').map((v) => v.toFixed(4))}, ${hand.toFixed(4)} by hand`,
  );

  // Repeat: the finished one stays until the next is done.
  await change(page, { subframe: 50, repeat: true });
  await drawn(page);
  s = await pass(page, 601);
  const one = s.picture.ended;
  await pass(page, 10);
  const between = await skyOf();
  const going = await says(page, 'Exposing');
  await pass(page, 300);
  const half = await skyOf();
  await picture(page, 'sensors-20-repeat');
  s = await pass(page, 400);
  check(
    going &&
      half[1].mean === between[1].mean &&
      (s.picture.ended ?? Infinity) > one + 600 &&
      (await skyOf())[1].mean !== half[1].mean,
    `14. with Repeat the next begins, and takes the finished one's place only when it is done (${going})`,
  );
  await panel(page).getByRole('checkbox', { name: 'Repeat' }).uncheck();
  await panel(page).getByRole('button', { name: 'Expose again' }).click();
  s = await drawn(page);
  check(s.picture.run?.ran === 0, '14. Expose again begins a new one');
  await picture(page, 'sensors-21-controls');

  // Nothing but sky.
  await lookFrom(page, 'neptune', 3_000_000, 40, 'neptune', 'class-1m');
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 1e-5, offset: [0, 0.03] }),
  );
  await drawn(page);
  const sky = await page.evaluate(() => {
    const places = Array.from({ length: 900 }, (_, k) => [300 + 10 * (k % 30), 300 + 10 * Math.floor(k / 30)]); // prettier-ignore
    const { pixels } = window.__spaceGame.sensors(places);
    return Math.max(...pixels.flatMap((p) => p.electrons)) / 1;
  });
  const { stretch } = (await sensors(page)).picture.reading;
  check(
    sky < 0.12 * stretch.white,
    `14. an empty sky is dark: its brightest grain is ${((100 * sky) / stretch.white).toFixed(1)}% of white`,
  );
  await picture(page, 'sensors-23-empty-sky');

  // A short exposure shows what is there now, as the clock runs.
  await lookFrom(page, 'earth', 30_000, 60, 'earth', 'refractor-100mm');
  s = await drawn(page);
  const live = s.picture.pictures;
  await page.evaluate(() => window.__spaceGame.freeze(false));
  const went = await until(async () => (await sensors(page)).picture.pictures > live + 5, 30_000);
  check(
    went && (await bar(page).count()) === 0,
    '14. a short exposure is done at once, and the next follows by itself',
  );
  // And a stack comes in with the clock, without a step by hand.
  await change(page, { exposure: { seconds: 2 }, subframe: 1, filter: 'green' });
  const done = await until(async () => {
    const { picture } = await sensors(page);
    return picture.run === null && picture.reading.stack.subframes === 2;
  }, 60_000);
  check(done, `14. a stack of two seconds is done by itself: ${await caption(page)}`);
});
