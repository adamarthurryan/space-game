// The browser frame-time report (S10-19 in planning/archive/sprint-10.md, test 16): loads the stress
// scene (100 ships and every asteroid, S10-17) in headless Chrome, runs 20 s of wall time at
// ×10⁷ (going back to ×10⁷ after each drop to ×1), and prints the median and p95 frame time and
// each stage's, layer's and counter's, from the debug handle's `perf()`. It fails only on page
// errors (and the shared console watch), never on the numbers: software rendering is noisy, and
// 60 fps is checked by hand in a real browser.
//
//   npm run smoke:perf
//
// PERF_SEED=seed-4 measures a generated system instead (sprint 16d): the body PERF_BODY (default
// gen-p1) focused, its disc 350 px in radius so that it fills the map, at ×1, with
// Settings → Surface detail on PERF_DETAIL (default medium, as the game's; low). `frames` over the run is the figure to
// compare there: the stages' times leave out the drawing itself, which
// SwiftShader does in another process. Either way SwiftShader says nothing of a real GPU.
//
// PERF_SENSORS=1 measures the sensors view's picture instead (sprint 16e), with the clock running: the Earth filling it, and then
// Jupiter and its moons from there. It says how long a picture takes.

import { resolve } from 'node:path';
import { outDir, smoke, url } from './lib.mjs';

const SEED = process.env.PERF_SEED;
const DETAIL = process.env.PERF_DETAIL ?? 'medium';
const BODY = process.env.PERF_BODY ?? 'gen-p1';
const RUN_MS = Number(process.env.PERF_RUN_MS ?? 20_000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Prints the frame statistics, the whole frame's first. */
function table(stats) {
  console.log(`  ${''.padEnd(26)}${'median'.padStart(8)}${'p95'.padStart(8)}${'max'.padStart(8)}`);
  for (const [name, s] of Object.entries(stats).sort(([a], [b]) =>
    a === 'frame' ? -1 : b === 'frame' ? 1 : 0,
  )) {
    console.log(`  ${name.padEnd(26)}${fmt(s.median)}${fmt(s.p95)}${fmt(s.max)}`);
  }
}

const fmt = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(2)).padStart(8);

const setDetail = (page) =>
  page.addInitScript(
    (surfaceDetail) =>
      localStorage.setItem('space-game.settings', JSON.stringify({ graphics: { surfaceDetail } })),
    DETAIL,
  );

/** One generated system's body filling the view (sprint 16d). */
async function closeUp(page, check) {
  await setDetail(page);
  await page.goto(url);
  await page.waitForFunction(() => window.__spaceGame?.frame);
  const made = await page.evaluate((seed) => window.__spaceGame.generated(seed), SEED);
  check(made.ok, `${SEED} loads`);
  await sleep(1000);
  await page.evaluate(
    (id) => window.__spaceGame.view.getState().focusOn({ kind: 'body', id }),
    BODY,
  );
  await sleep(1500);
  await page.evaluate((id) => {
    const g = window.__spaceGame;
    g.setCamera({ distance: (g.camera().distance * g.body(id).disc) / 350 });
  }, BODY);
  // Its maps made and loaded.
  await sleep(15_000);
  const { frames, stats, disc, sphere } = await page.evaluate(
    async ([id, ms]) => {
      const g = window.__spaceGame;
      g.perf(true);
      let frames = 0;
      const end = performance.now() + ms;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        frames++;
      }
      return { frames, stats: g.perf().stats, disc: g.body(id).disc, sphere: g.bodySphere(id) };
    },
    [BODY, RUN_MS],
  );
  await page.screenshot({ path: resolve(outDir, 'perf-2-generated.png') });
  console.log(
    `\n  ${SEED} ${BODY}, ${DETAIL}, ${disc.toFixed(0)} px in radius, textured ${sphere.textured}: ` +
      `${frames} frames in ${(RUN_MS / 1000).toFixed(0)} s`,
  );
  table(stats);
  check(frames > 0 && sphere.textured, 'frames were drawn, with a map');
}

/** The sensors view's picture, near a world and far from one. */
async function sensors(page, check) {
  await setDetail(page);
  await page.goto(url);
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await page.keyboard.press('s');
  for (const [target, telescope, sensor] of [
    ['earth', 'close-range-camera', 'ccd'],
    ['jupiter', 'refractor-100mm', 'ccd'],
    ['jupiter', 'refractor-100mm', 'eye'],
  ]) {
    await page.evaluate(
      ([target, telescope, sensor]) => {
        const s = window.__spaceGame.sensorsStore.getState();
        s.setTarget(target);
        s.setTelescope(telescope);
        s.setSensor(sensor);
        s.frameTarget();
      },
      [target, telescope, sensor],
    );
    await sleep(8000);
    const { pictures, gaps, width, seen } = await page.evaluate(async (ms) => {
      const g = window.__spaceGame;
      const before = g.sensors().picture.pictures;
      const gaps = [];
      let last = performance.now();
      const end = last + ms;
      while (last < end) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        gaps.push(now - last);
        last = now;
      }
      const { pictures, width, seen } = g.sensors().picture;
      return { pictures: pictures - before, gaps, width, seen };
    }, RUN_MS);
    gaps.sort((a, b) => a - b);
    const at = (k) => gaps[Math.floor(k * (gaps.length - 1))];
    const count = (as) => seen.filter((b) => b.as === as).length;
    console.log(
      `\n  ${target} through ${telescope}, ${sensor}, ${width} × 1024 px, ${count('disc')} disc(s) and ${count('point')} point(s): ` +
        `${pictures} pictures in ${(RUN_MS / 1000).toFixed(0)} s; frame ${at(0.5).toFixed(0)} ms median, ${at(0.95).toFixed(0)} p95, ${at(1).toFixed(0)} max`,
    );
    check(pictures > 0, `${target} is drawn`);
  }
  await page.screenshot({ path: resolve(outDir, 'perf-3-sensors.png') });
}

const stress = async (page, check) => {
  await setDetail(page);
  await page.goto(url);
  await page.waitForFunction(() => window.__spaceGame?.frame);

  const built = await page.evaluate(async () => {
    const g = window.__spaceGame;
    const t0 = performance.now();
    const r = await g.stress();
    return {
      ok: r.ok,
      ms: performance.now() - t0,
      ships: Object.keys(g.world.getState().world.ships).length,
    };
  });
  check(
    built.ok && built.ships === 100,
    `the stress scene loads: ${built.ships} ships in ${built.ms.toFixed(0)} ms`,
  );
  // The new renderer for the new system, and a few frames to settle.
  await sleep(1000);

  const t0 = await page.evaluate(() => {
    const g = window.__spaceGame;
    // The Fleets tab, with a row and a countdown per ship (S10-20 a).
    g.view.getState().setLeftTab('fleets');
    g.perf(true);
    g.world.getState().setWarpIndex(7);
    return g.simTime();
  });
  const end = Date.now() + RUN_MS;
  let drops = 0;
  while (Date.now() < end) {
    await sleep(100);
    drops += await page.evaluate(() => {
      const g = window.__spaceGame;
      if (g.clock().warpIndex === 7) return 0;
      g.world.getState().setWarpIndex(7);
      return 1;
    });
  }
  const { frames, stats, t1 } = await page.evaluate(() => {
    const g = window.__spaceGame;
    g.world.getState().setWarpIndex(0);
    return { ...g.perf(), t1: g.simTime() };
  });
  await page.screenshot({ path: resolve(outDir, 'perf-1-stress.png') });

  const years = (t1 - t0) / (365.25 * 86_400);
  console.log(
    `\n  ${frames} frames in ${(RUN_MS / 1000).toFixed(0)} s (the last 600 kept), ` +
      `${years.toFixed(2)} sim years, ~${drops} drops to ×1 re-warped`,
  );
  table(stats);
  check(frames > 0 && stats['frame'] !== undefined, 'frame statistics were collected');
};

await smoke(
  'Performance report (sprint 10)',
  process.env.PERF_SENSORS === '1' ? sensors : SEED ? closeUp : stress,
);
