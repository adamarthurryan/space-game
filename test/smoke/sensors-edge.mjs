// A generated world's air in the sensors view, at its edge towards the night: no dark gap between the haze over the disc and that beside it (sprint 16e's
// step 14a).

import { smoke } from './lib.mjs';
import { drawn, lookFrom, narrow, openMap } from './sensorsLib.mjs';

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
  const id = 'gen-p5';
  const radius = await page.evaluate(
    (id) => window.__spaceGame.world.getState().world.system.bodies[id].radius,
    id,
  );
  await lookFrom(page, id, 12 * radius, 25, id, 'hubble-class');
  // In its own map, with its clouds.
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

await smoke('Sensors: the night edge', async (page, check) => {
  await narrow(page);
  await openMap(page);
  await theNightEdge(page, check);
});
