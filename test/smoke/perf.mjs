// The browser frame-time report (S10-19 in planning/archive/sprint-10.md, test 16): loads the stress
// scene (100 ships and every asteroid, S10-17) in headless Chrome, runs 20 s of wall time at
// ×10⁷ (going back to ×10⁷ after each drop to ×1), and prints the median and p95 frame time and
// each stage's, layer's and counter's, from the debug handle's `perf()`. It fails only on page
// errors (and the shared console watch), never on the numbers: software rendering is noisy, and
// 60 fps is checked by hand in a real browser.
//
//   npm run smoke            (all smoke files)
//   node test/smoke/perf.mjs (this one)

import { resolve } from 'node:path';
import { outDir, smoke, url } from './lib.mjs';

const RUN_MS = Number(process.env.PERF_RUN_MS ?? 20_000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fmt = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(2)).padStart(8);

await smoke('Performance report (sprint 10)', async (page, check) => {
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
  console.log(`  ${''.padEnd(26)}${'median'.padStart(8)}${'p95'.padStart(8)}${'max'.padStart(8)}`);
  for (const [name, s] of Object.entries(stats).sort(([a], [b]) =>
    a === 'frame' ? -1 : b === 'frame' ? 1 : 0,
  )) {
    console.log(`  ${name.padEnd(26)}${fmt(s.median)}${fmt(s.p95)}${fmt(s.max)}`);
  }
  check(frames > 0 && stats['frame'] !== undefined, 'frame statistics were collected');
});
