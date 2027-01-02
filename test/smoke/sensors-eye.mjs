// The sensors view's eye (sprint 16e's step 12): burnt out on turning to the Moon and settled within 2 s, blind for some five on turning to Neptune, its
// glare beside the Moon, grey in the dark, dimmer when magnified, used to the light at once for who asked for less motion. The clock is stopped.

import { smoke } from './lib.mjs';
import { lookFrom, narrow, openSensors, picture, sensors, until, wide } from './sensorsLib.mjs';

/** The eye (step 12), by the picture's own pixels. Its seconds are the page's clock, which is held and stepped here, or a slow machine would miss them. */
async function theEye(page, check) {
  await page.evaluate(() => {
    let held = performance.now();
    performance.now = () => held;
    window.hold = {
      step: async (ms) => {
        // However its time is split, an eye comes to the same.
        const by = ms > 1000 ? 250 : 50;
        for (let t = 0; t < ms; t += by) {
          held += by;
          await new Promise((r) => requestAnimationFrame(r));
        }
        await new Promise((r) => requestAnimationFrame(r));
      },
    };
  });
  const step = (ms) => page.evaluate((ms) => window.hold.step(ms), ms);
  /** Until the picture has its maps, and was drawn with them. */
  const settle = () =>
    until(async () => {
      await step(300);
      return (await sensors(page)).picture?.settled;
    }, 60_000);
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
  await settle();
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

  // Its own glare, in the black sky beside the disc: the eye takes in no wider field, so to one side, in the whole window.
  await wide(page);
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
  await narrow(page);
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
  await settle();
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
}

await smoke('Sensors: the eye', async (page, check) => {
  await narrow(page);
  await openSensors(page);
  await theEye(page, check);
});
