// Smear in the sensors view (sprint 16e's step 14): how long it is for a turning world, in light and in heat, for a moon beside its planet, and for a ship's own
// motion, going by and in a low orbit, against what comes out by hand; a star behind a world, or beside it; and none in an ordinary picture. The clock
// is stopped.

import { smoke } from './lib.mjs';
import { drawn, expose, lookFrom, narrow, openSensors, wide } from './sensorsLib.mjs';

/** Through one filter: a colour picture's three take turns, so it takes three times as long (step 14d). */
const ONE = { filter: 'green' };

/** Smear (step 14), measured in the picture and worked out by hand from a day's length and an orbit. */
async function theSmear(page, check) {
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
    await lookFrom(page, id, km, 20, id, 'close-range-camera', ONE);
    await page.evaluate((sensor) => {
      const s = window.__spaceGame.sensorsStore.getState();
      s.setSensor(sensor);
      s.change({ exposure: 'auto' });
      s.frameTarget();
    }, sensor);
    const band = sensor === 'ccd' ? 1 : 0;
    const still = await drawn(page);
    check(
      still.picture.seen.every((b) => b.moments === 1) && find(still, id).moved < 0.01,
      `10. an ordinary picture of ${id} isn't smeared: ${find(still, id).moved.toExponential(1)} px in ${still.picture.reading.exposure.seconds.toExponential(1)} s`,
    );
    const sharp = await row(still, id, band);
    const s = await expose(page, seconds);
    const hand = turning(s, id, seconds, period);
    const { length, left } = drawnOut(sharp, await row(s, id, band));
    check(
      Math.abs(length / hand - 1) < 0.12 && left < 0.5 && find(s, id).moments > 4,
      `10. ${id} (${sensor}) in ${seconds} s is smeared over ${length} px, ${hand.toFixed(1)} by hand (${find(s, id).moments} moments; ${left.toFixed(2)} of the difference left)`,
    );
  }

  // From here on, what matters is off to a side.
  await wide(page);
  // Io beside Jupiter, which the telescope follows: from a side on which it stands well clear of it. By hand: 421,800 km from Jupiter (JPL's mean elements) it
  // goes at √(GM/a) = 17.33 km/s, and its trail is the angle between where it is as the exposure begins and as it ends.
  await lookFrom(page, 'jupiter', 25_000_000, 15, 'jupiter', 'refractor-100mm', ONE);
  await page.evaluate(() =>
    window.__spaceGame.sensorsStore.getState().setView({ field: 0.03, offset: [0, 0] }),
  );
  const long = await expose(page, 1500);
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
  const io = find(long, 'io');
  const planet = find(long, 'jupiter');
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
  const ioByHand = way.angle / (long.view.field / 1024);
  check(
    Math.abs(way.speed - 17.33) < 0.15 && clear > 100 && ioByHand > 15,
    `10. Io goes at ${way.speed.toFixed(2)} km/s, ${clear.toFixed(0)} px clear of Jupiter`,
  );
  check(
    Math.abs(trail - ioByHand) < 1 && io.moments > 10,
    `10. Io's trail in 25 min is ${trail.toFixed(1)} px long, ${ioByHand.toFixed(1)} by hand, and it ${(2 * io.disc).toFixed(1)} px wide (${io.moments} moments)`,
  );
  check(
    Math.hypot(planet.x - long.picture.width / 2, planet.y - 512) < 1e-3,
    '10. and Jupiter in the middle, as the telescope follows it',
  );

  // The ship's own motion is in it too, since look 2. One that goes by the Moon at 5 km/s, 20,000 km off, goes 90 km in 18 s; and one in a round orbit 400 km up
  // goes at √(GM/r) = 1.514 km/s. The telescope keeps the Moon in the middle, which then turns by as much as the ship goes round it: the ground in the middle of
  // the disc goes that angle times the radius over the height, as it looks from there. Its path begins
  // now, at the end of the exposure: it is taken to have come as it goes. The second is in colour, and so goes on for three times as long (step 14d).
  for (const [name, away, v, seconds, filter, filters] of [
    ['passed at 5 km/s', 20_000, 5, 18, 'green', 1],
    ['from 400 km up', 2137.4, 1.5145, 1, 'colour', 3],
  ]) {
    await page.evaluate(
      async ([away, v, filter]) => {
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
        s.change({ filter });
        s.frameTarget();
      },
      [away, v, filter],
    );
    const s = await expose(page, seconds);
    const moon = find(s, 'moon');
    const pixel = s.view.field / 1024;
    const px = (((v * seconds * filters) / away) * 1737.4) / (away - 1737.4) / pixel;
    check(
      Math.abs(moon.moved / px - 1) < 0.1 &&
        moon.moments > 1 &&
        Math.hypot(moon.x - s.picture.width / 2, moon.y - 512) < 1e-3,
      `10. the Moon ${name} turns its side to the ship by ${moon.moved.toFixed(2)} px in ${filters} × ${seconds} s, ${px.toFixed(2)} by hand, and stays in the middle (${moon.moments} moments)`,
    );
  }
  // An hour from a low orbit, over the night side: the Sun was in sight meanwhile, and is behind the Earth at its end. It doesn't shine through.
  await lookFrom(page, 'earth', 6778, 180, 'earth', 'hubble-class', ONE);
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
  const low = await expose(page, 3600);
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
}

await smoke('Sensors: smear', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  await theSmear(page, check);
});
