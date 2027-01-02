// A generated world's air in the sensors view, at its edge towards the night: no dark gap between the haze over the disc and that beside it (sprint 16e's
// step 14a).

import { smoke } from './lib.mjs';
import { drawn, lookFrom, narrow, openMap } from './sensorsLib.mjs';

/**
 * A generated world with four times the Earth's air, from 33 radii off and 25° round from under its star: along its edge towards the night, near its poles, the haze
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
  await lookFrom(page, id, 33 * radius, 25, id, 'reflector-400mm');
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

  // Close up, by the scene's own light: no lone lit dots on the dark edge, where triangles are seen from the side (step 14b; `lightWithinEdges`).
  await lookFrom(page, id, 12 * radius, 25, id, 'refractor-100mm');
  await page.evaluate(() => {
    const across = Math.asin(1 / 12);
    window.__spaceGame.sensorsStore
      .getState()
      .setView({ field: 0.4 * across, offset: [0.95 * across, 0] });
  });
  await drawn(page);
  const dots = await page.evaluate(() => {
    const g = window.__spaceGame;
    const { seen, width } = g.sensors().picture;
    const { x, y, disc } = seen.find((b) => b.as === 'disc');
    const places = [];
    for (let j = 2; j < 1022; j++)
      for (let i = 2; i < width - 2; i++) {
        const off = Math.hypot(i + 0.5 - x, j + 0.5 - y) / disc;
        if (off > 0.99 && off < 1.01) places.push([i, j]);
      }
    const light = g.sensors(places).pixels.map((p) => p.scene[1]);
    let lone = 0;
    for (let k = 2; k < light.length - 2; k++)
      if (
        places[k - 2][1] === places[k + 2][1] &&
        light[k] > 3 * Math.max(light[k - 2], light[k + 2]) + 2e-4
      )
        lone++;
    return { looked: light.length, lone };
  });
  check(
    dots.looked > 20_000 && dots.lone === 0,
    `11. and no lone lit dots on its dark edge (${dots.lone} of ${dots.looked} pixels)`,
  );
}

await smoke('Sensors: the night edge', async (page, check) => {
  await narrow(page);
  await openMap(page);
  await theNightEdge(page, check);
});
