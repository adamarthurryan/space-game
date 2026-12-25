// Headless-browser checks of sprint 8: the asteroids, the porkchop planner in its worker,
// Intercept at time, Bi-elliptic and Return from moon (planning/archive/sprint-8.md,
// "test/smoke/transfers.mjs").
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: asteroids(), porkchop(), pickCell(),
// jobs() (S8-24), plus toolDraft() and the earlier probes.

import { resolve } from 'node:path';
import { outDir, smoke, url } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);
const store = (page, f, ...args) =>
  page.evaluate(
    ([src, a]) => new Function('g', 'a', `return (${src})(g, ...a)`)(window.__spaceGame, a),
    [f.toString(), args],
  );

async function until(f, timeoutMs, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(everyMs);
    v = await f();
  }
  return v;
}

/** Spawns a preset, flies and selects it, and sets its target; returns its ID. */
const flyNew = (page, preset, targetId) =>
  store(
    page,
    (g, preset, targetId) => {
      const w = g.world.getState();
      const orbit = g.presetOrbit(w.world.system, preset, w.world.clock.t);
      const r = w.spawnShip({ designId: 'starship', orbit });
      if (!r.ok) return null;
      g.view.getState().activate(r.value);
      g.view.getState().select({ kind: 'ship', id: r.value });
      if (targetId) w.setTarget(r.value, { kind: 'body', id: targetId });
      return r.value;
    },
    preset,
    targetId,
  );

/** Opens a tool from Plan ▾ in the inspector. */
async function openTool(page, name) {
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  return page.getByRole('region', { name: `${name} tool` });
}

const planLength = (page, id) =>
  store(page, (g, id) => g.world.getState().world.ships[id].plan.length, id);

/** The longest gap between animation frames while `f` waits, ms. */
async function maxFrameGap(page, f) {
  await page.evaluate(() => {
    window.__gaps = { last: performance.now(), max: 0, on: true };
    const tick = (t) => {
      const g = window.__gaps;
      if (!g.on) return;
      g.max = Math.max(g.max, t - g.last);
      g.last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const v = await f();
  const gap = await page.evaluate(() => {
    window.__gaps.on = false;
    return window.__gaps.max;
  });
  return { v, gap };
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await page.evaluate(async () => {
    const m = await import('/src/generation/scenarios/sandboxShips.ts');
    window.__spaceGame.presetOrbit = m.presetOrbit;
  });
  await store(page, (g) => {
    const w = g.world.getState();
    w.setDropOn('all', false);
    for (const a of Object.values(w.world.alarms)) w.editAlarm(a.id, { enabled: false });
  });

  // 1. The asteroids: 500 in the system (S10-16), grouped in the System tab, collapsed.
  const asteroids = await probe(page, 'asteroids');
  await page.getByRole('tab', { name: 'System' }).click();
  const group = page.getByRole('treeitem', { name: /^Asteroids \(\d+\)$/ });
  check(
    asteroids.length === 500 &&
      asteroids.filter((a) => a.major).length === 20 &&
      (await group.count()) === 1 &&
      (await group.getAttribute('aria-expanded')) === 'false',
    `1. 500 asteroids (${asteroids.filter((a) => a.major).length} major) and the System tab's Asteroids group, collapsed`,
  );
  // Expanded, it draws its 499 rows (Ceres is with the planets); collapsed again, none.
  const asteroidRows = () =>
    page.evaluate(() => document.querySelectorAll('[role="treeitem"][aria-level="3"]').length);
  const tExpand = Date.now();
  await group.getByText('Asteroids', { exact: true }).click();
  await page.getByRole('treeitem', { name: 'Interamnia' }).waitFor();
  const expandMs = Date.now() - tExpand;
  const expandedRows = await asteroidRows();
  await group.getByText('Asteroids', { exact: true }).click();
  check(
    expandedRows >= 499 && (await asteroidRows()) === 0,
    `1. expanding the group draws its rows (${expandedRows} level-3 rows in ${expandMs} ms), collapsing removes them`,
  );

  // 2. The porkchop planner from LEO to Mars, computed in the worker.
  const mars = await flyNew(page, 'leo', 'mars');
  const t0 = Date.now();
  const { v: done, gap } = await maxFrameGap(page, async () => {
    await openTool(page, 'Porkchop planner');
    return until(async () => (await probe(page, 'porkchop'))?.progress === 1, 20_000);
  });
  const pc = await probe(page, 'porkchop');
  const minYear = pc?.minTimes
    ? await store(
        page,
        (g, t) => {
          const jd = g.world.getState().world.system.epochJd + t / 86400;
          return 2000 + (jd - 2451545) / 365.25;
        },
        pc.minTimes.tDep,
      )
    : 0;
  check(
    !!done && pc.case === 'ejection' && gap < 200,
    `2. the porkchop grid is computed off the main thread in ${Date.now() - t0} ms (longest frame gap ${Math.round(gap)} ms)`,
  );
  check(
    minYear > 2030.7 && minYear < 2031.4,
    `2. its minimum is in the 2030–31 Mars window (${minYear.toFixed(2)}, ${pc?.min?.dv.toFixed(2)} km/s)`,
  );
  await page.screenshot({ path: resolve(outDir, 'transfers-porkchop.png') });

  // 3. Picking the minimum: the draft leaves Earth and meets Mars; Apply adds two nodes.
  await probe(page, 'pickCell', pc.min.i, pc.min.j);
  const draft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 15_000);
  const meets = draft?.segments.some((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'mars');
  check(
    !!draft && draft.nodes.map((n) => n.label).join() === 'Departure,Capture' && meets,
    `3. the picked cell's draft leaves Earth and meets Mars (${draft?.nodes.map((n) => `${n.label} ${n.dv.toFixed(2)}`).join(', ')})`,
  );
  await page.screenshot({ path: resolve(outDir, 'transfers-porkchop-pick.png') });
  await page
    .getByRole('region', { name: 'Porkchop planner tool' })
    .getByRole('button', { name: 'Apply' })
    .click();
  check((await planLength(page, mars)) === 2, '3. Apply adds the departure and the capture');

  // 4. Intercept at time to the Moon from LEO.
  const lunar = await flyNew(page, 'leo-lunar-plane', 'moon');
  const ipanel = await openTool(page, 'Intercept at time');
  let ilast = null;
  const idraft = await until(async () => {
    ilast = await probe(page, 'toolDraft');
    return ilast?.nodes.length ? ilast : null;
  }, 10_000);
  const pe = idraft?.readouts.find((r) => r.key === 'Encounter Pe')?.value;
  check(
    !!idraft && idraft.nodes.length === 2 && pe > 250 && pe < 350,
    `4. Intercept at time to the Moon: ${idraft?.nodes.map((n) => n.label).join(', ')}, encounter Pe ${pe?.toFixed(0)} km${idraft ? '' : ` (${ilast?.error ?? 'no draft'})`}`,
  );
  await ipanel.getByRole('button', { name: 'Apply' }).click();
  check((await planLength(page, lunar)) === 2, '4. Apply adds both nodes');

  // 5. Bi-elliptic from LEO, and Return from moon from low lunar orbit.
  const bi = await flyNew(page, 'leo');
  const bpanel = await openTool(page, 'Bi-elliptic');
  const bdraft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 10_000);
  check(bdraft?.nodes.length === 3, `5. Bi-elliptic drafts three burns (${bdraft?.nodes.length})`);
  await bpanel.getByRole('button', { name: 'Apply' }).click();
  check((await planLength(page, bi)) === 3, '5. Apply adds them');
  const moon = await flyNew(page, 'low-lunar');
  await openTool(page, 'Return from moon');
  const rdraft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 10_000);
  const reached = rdraft?.readouts.find((r) => r.key === 'Periapsis reached')?.value;
  check(
    !!rdraft && Math.abs(reached - 300) < 5,
    `5. Return from moon reaches a ${reached?.toFixed(0)} km Earth periapsis`,
  );
  await page
    .getByRole('region', { name: 'Return from moon tool' })
    .getByRole('button', { name: 'Apply' })
    .click();
  check((await planLength(page, moon)) === 1, '5. Apply adds the departure');

  // 6. Bennu: a minor body, so the porkchop's arrival is a velocity match.
  await flyNew(page, 'leo', 'bennu');
  await openTool(page, 'Porkchop planner');
  await until(async () => (await probe(page, 'porkchop'))?.progress === 1, 20_000);
  const bp = await probe(page, 'porkchop');
  await probe(page, 'pickCell', bp.min.i, bp.min.j);
  const bdr = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 15_000);
  check(
    bdr?.nodes.at(-1)?.label === 'Match velocity',
    `6. a porkchop to Bennu ends with a velocity match (${bdr?.nodes.map((n) => n.label).join(', ')})`,
  );

  // 7. Closing the porkchop stops its job and forgets its grid (the abort path is in jobs.test.ts).
  await store(page, (g) => g.view.getState().closeTool());
  await openTool(page, 'Porkchop planner');
  const running = await until(() => probe(page, 'porkchop'), 2000);
  await store(page, (g) => g.view.getState().closeTool());
  await sleep(300);
  const after = await probe(page, 'jobs');
  check(
    !!running &&
      after.length === 0 &&
      (await probe(page, 'porkchop')) === null &&
      (await probe(page, 'toolDraft')) === null,
    `7. closing the porkchop stops its job and forgets it (progress ${running?.progress} when open, ${after.length} jobs after)`,
  );
}

smoke('Transfers', run);
