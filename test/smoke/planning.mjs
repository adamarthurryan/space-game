// Headless-browser checks of targets, the inspector in preview, Plan ▾ and the planning tools:
// the acceptance criteria of sprint 7 (planning/archive/sprint-7.md, "test/smoke/planning.mjs").
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: target(), targetRelative(), toolDraft(),
// runTool(params) and inspectorTime() (S7-24), plus the earlier probes.

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url } from './lib.mjs';

const TLI = { dt: 3600, dv: 3.141397 };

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

async function keys(page, ...ks) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  for (const k of ks) await page.keyboard.press(k);
}

/** Spawns a preset, flies and selects it; returns its ID. */
const flyNew = (page, preset) =>
  store(
    page,
    (g, preset) => {
      const w = g.world.getState();
      const orbit = g.presetOrbit(w.world.system, preset, w.world.clock.t);
      const r = w.spawnShip({ designId: 'starship', orbit });
      if (!r.ok) return null;
      g.view.getState().activate(r.value);
      g.view.getState().select({ kind: 'ship', id: r.value });
      return r.value;
    },
    preset,
  );

/** Runs the clock at a warp step until the ship's plan is empty (its nodes executed). */
async function flyPlan(page, id, warpIndex, timeoutMs = 20_000) {
  await store(page, (g, w) => g.world.getState().setWarpIndex(w), warpIndex);
  await freeze(page, false);
  const done = await until(
    () => store(page, (g, id) => g.world.getState().world.ships[id].plan.length === 0, id),
    timeoutMs,
  );
  await freeze(page, true);
  return done;
}

/** Opens a tool from Plan ▾ in the inspector. */
async function openTool(page, name) {
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  return page.getByRole('region', { name: `${name} tool` });
}

const eccentricity = (page, id) =>
  store(
    page,
    (g, id) => {
      const s = g.world.getState().world.ships[id].orbit;
      const mu = g.world.getState().world.system.bodies[s.parentId].mu;
      const r = Math.hypot(s.r.x, s.r.y, s.r.z);
      const v2 = s.v.x ** 2 + s.v.y ** 2 + s.v.z ** 2;
      const rv = s.r.x * s.v.x + s.r.y * s.v.y + s.r.z * s.v.z;
      const e = ['x', 'y', 'z'].map((k) => ((v2 - mu / r) * s.r[k] - rv * s.v[k]) / mu);
      return { e: Math.hypot(...e), a: 1 / (2 / r - v2 / mu), parentId: s.parentId };
    },
    id,
  );

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await freeze(page, true);
  await page.evaluate(async () => {
    const m = await import('/src/generation/scenarios/sandboxShips.ts');
    window.__spaceGame.presetOrbit = m.presetOrbit;
  });
  await store(page, (g) => {
    const w = g.world.getState();
    w.setDropOn('all', false);
    for (const a of Object.values(w.world.alarms)) w.editAlarm(a.id, { enabled: false });
  });

  // 1. Fly a LEO ship; right-click the Moon in the System tab → Set as target.
  const lunar = await flyNew(page, 'leo-lunar-plane');
  await page.getByRole('tab', { name: 'System' }).click();
  await store(page, (g) => g.view.getState().setExpanded('earth', true));
  await page
    .locator('[role="treeitem"][data-body="moon"] > div')
    .first()
    .click({ button: 'right' });
  await page
    .getByRole('menu', { name: 'Context menu' })
    .getByRole('menuitem', { name: 'Set as target' })
    .click();
  await store(page, (g, id) => g.view.getState().select({ kind: 'ship', id }), lunar);
  await sleep(300);
  const target = await probe(page, 'target');
  const rel = await probe(page, 'targetRelative');
  const targetText = await page.getByLabel('Target', { exact: true }).textContent();
  check(
    target?.kind === 'body' &&
      target.id === 'moon' &&
      Math.abs(rel.distance / 384_400 - 1) < 0.1 &&
      /Moon/.test(targetText ?? '') &&
      // The ship starts under the Moon, moving across the line to it, so the range barely changes and
      // the panel shows no closing or separating (rangeDirection in ui/panels/targetDetails.ts).
      /Relative speed\d+\.\d+ km\/s(?!, )/.test(targetText ?? ''),
    `1. Set as target from the System tab: the Moon at ${Math.round(rel?.distance ?? 0)} km, in the Target section`,
  );
  await store(page, (g) => g.view.getState().focusOn({ kind: 'body', id: 'earth' }));
  await sleep(800);
  const reticle = await page.getByTestId('target-reticle').evaluate((el) => ({
    visible: getComputedStyle(el).visibility,
    w: el.getBoundingClientRect().width,
  }));
  check(
    reticle.visible === 'visible' && reticle.w >= 18,
    `1. the reticle marks the target (${reticle.visible}, ${reticle.w} px)`,
  );
  await page.screenshot({ path: resolve(outDir, 'planning-target.png') });

  // 2. T over Mars targets it; T again clears it.
  await store(page, (g) => g.view.getState().setHovered({ kind: 'body', id: 'mars' }));
  await keys(page, 't');
  const mars = await probe(page, 'target');
  await keys(page, 't');
  const cleared = await probe(page, 'target');
  await store(page, (g) => g.view.getState().setHovered(null));
  check(
    mars?.id === 'mars' && cleared === null,
    `2. T over Mars targets it, T again clears it (${mars?.id}, ${JSON.stringify(cleared)})`,
  );

  // 3. Preview past a node: the inspector shows the previewed orbit, marked; then now again.
  await store(
    page,
    (g, id, tli) => {
      const w = g.world.getState();
      const t0 = w.world.clock.t;
      w.addNode(id, { t: t0 + tli.dt, dv: { prograde: tli.dv, normal: 0, radial: 0 } });
      g.view.getState().select({ kind: 'ship', id });
      // Orbit and Details are in the Selection tab (S12-3 in planning/archive/sprint-12.md).
      g.view.getState().setInspectorTab('selection');
      g.view.getState().startPreview(t0 + tli.dt + 6 * 3600, true);
    },
    lunar,
    TLI,
  );
  await sleep(400);
  // Mass and propellant is in Details, closed by default (S10-27): open it to count its chip.
  const details = page.locator('#inspector').getByRole('button', { name: 'Details', exact: true });
  if ((await details.getAttribute('aria-expanded')) === 'false') await details.click();
  const chips = await page.getByLabel('Previewed').count();
  const apo = await page
    .getByText('Apoapsis alt.')
    .locator('xpath=following-sibling::dd[1]')
    .textContent();
  const inspT = await probe(page, 'inspectorTime');
  await store(page, (g) => g.view.getState().endPreview());
  await sleep(300);
  const chipsAfter = await page.getByLabel('Previewed').count();
  check(
    chips >= 3 && chipsAfter === 0 && /\d{6}\.\d km|AU/.test(apo ?? ''),
    `3. in preview the inspector shows the post-TLI orbit (Ap ${apo}), with ${chips} PREVIEW chips; none after (${chipsAfter}); inspector time ${Math.round(inspT)}`,
  );

  // 4. Plan ▾ → Change Ap on a fresh LEO ship: a draft on the map, then Apply.
  const geo = await flyNew(page, 'leo');
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await store(page, (g) => g.view.getState().focusOn({ kind: 'body', id: 'earth' }));
  await store(page, (g, id) => g.view.getState().select({ kind: 'ship', id }), geo);
  await sleep(300);
  let panel = await openTool(page, 'Change Ap');
  const ap = panel.getByLabel('New Ap altitude');
  await ap.fill('35786 km');
  await ap.press('Enter');
  await sleep(500);
  const draft = await probe(page, 'toolDraft');
  const planBefore = await store(
    page,
    (g, id) => g.world.getState().world.ships[id].plan.length,
    geo,
  );
  await page.screenshot({ path: resolve(outDir, 'planning-draft.png') });
  check(
    draft?.ok && draft.nodes.length === 1 && draft.drawnVertices > 10 && planBefore === 0,
    `4. Change Ap 35786 km: one draft node (${draft?.nodes[0]?.dv.toFixed(4)} km/s), drawn (${draft?.drawnVertices} vertices), the plan unchanged`,
  );
  await panel.getByRole('button', { name: 'Apply' }).click();
  await sleep(300);
  const afterApply = await store(
    page,
    (g, id) => g.world.getState().world.ships[id].plan.length,
    geo,
  );
  check(
    afterApply === 1 && (await probe(page, 'toolDraft')) === null,
    `4. Apply adds the node and closes the draft (${afterApply} node)`,
  );

  // 5. Circularise at the next Ap, then fly both: a geostationary-height circle.
  await store(page, (g, id) => g.view.getState().select({ kind: 'ship', id }), geo);
  panel = await openTool(page, 'Circularise');
  await panel.getByLabel('When').selectOption('next-ap');
  await sleep(300);
  await panel.getByRole('button', { name: 'Apply' }).click();
  const two = await store(page, (g, id) => g.world.getState().world.ships[id].plan.length, geo);
  const flown = await flyPlan(page, geo, 4);
  const orbit = await eccentricity(page, geo);
  check(
    two === 2 && flown && orbit.e < 1e-3 && Math.abs(orbit.a - 42_164) < 50,
    `5. Change Ap then Circularise, flown: e ${orbit.e.toExponential(2)}, a ${Math.round(orbit.a)} km`,
  );

  // 6. Hohmann to the Moon: the draft enters the Moon's SOI; Apply.
  const moonShip = await flyNew(page, 'leo-lunar-plane');
  await store(
    page,
    (g, id) => g.world.getState().setTarget(id, { kind: 'body', id: 'moon' }),
    moonShip,
  );
  panel = await openTool(page, 'Hohmann to target');
  await sleep(500);
  const hd = await probe(page, 'toolDraft');
  const enters = hd?.segments.some((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'moon');
  await page.screenshot({ path: resolve(outDir, 'planning-hohmann-moon.png') });
  await panel.getByRole('button', { name: 'Apply' }).click();
  const moonPlan = await store(
    page,
    (g, id) => g.world.getState().world.ships[id].plan.length,
    moonShip,
  );
  check(
    hd?.ok && enters && moonPlan >= 1,
    `6. Hohmann to the Moon: the draft enters the Moon's SOI; ${moonPlan} node(s) applied${hd?.warnings.length ? ` (${hd.warnings.join('; ')})` : ''}`,
  );

  // 7. Hohmann to Mars from LEO: phase angle and the departure date; the path leaves for the Sun.
  const marsShip = await flyNew(page, 'leo');
  await store(
    page,
    (g, id) => g.world.getState().setTarget(id, { kind: 'body', id: 'mars' }),
    marsShip,
  );
  panel = await openTool(page, 'Hohmann to target');
  await sleep(800);
  const md = await probe(page, 'toolDraft');
  const panelText = (await panel.textContent()) ?? '';
  await panel.getByRole('button', { name: 'Apply' }).click();
  await sleep(300);
  const sunward = await store(
    page,
    (g, id) =>
      g.world.getState().world.derived.trajectories[id].segments.some((s) => s.parentId === 'sun'),
    marsShip,
  );
  const dep = md?.readouts.find((r) => r.key === 'Departure');
  check(
    md?.ok && /Phase angle now/.test(panelText) && /\d{4}-\d\d-\d\d/.test(panelText) && sunward,
    `7. Hohmann to Mars: departure ${dep ? `in ${(dep.value / 86_400).toFixed(0)} d of sim time` : '?'}, the path crosses into the Sun's frame`,
  );

  // 8. Match planes with the Moon from a 51.6° LEO: flown, the planes match.
  const inc = await flyNew(page, 'leo');
  await store(page, (g, id) => g.world.getState().setTarget(id, { kind: 'body', id: 'moon' }), inc);
  panel = await openTool(page, 'Match planes with target');
  await sleep(300);
  await panel.getByRole('button', { name: 'Apply' }).click();
  await flyPlan(page, inc, 3);
  const again = await probe(page, 'runTool', { tool: 'match-planes', at: 'soonest' });
  const relInc = again?.ok ? again.info.readouts[0].value * (180 / Math.PI) : 0;
  check(
    (again && !again.ok && /Already/.test(again.error)) || relInc < 0.01,
    `8. Match planes flown: ${again?.ok ? `${relInc.toFixed(4)}° left` : again?.error}`,
  );

  // 9. Cancel and Esc close a draft without changing the plan; activating another ship too.
  const planN = await store(page, (g, id) => g.world.getState().world.ships[id].plan.length, inc);
  panel = await openTool(page, 'Change Pe');
  await panel.getByRole('button', { name: 'Cancel' }).click();
  const c1 = await probe(page, 'toolDraft');
  await openTool(page, 'Change Pe');
  await keys(page, 'Escape');
  await sleep(100);
  const c2 = await probe(page, 'toolDraft');
  await openTool(page, 'Change Pe');
  await store(page, (g, id) => g.view.getState().activate(id), geo);
  await sleep(200);
  const c3 = await probe(page, 'toolDraft');
  const planN2 = await store(page, (g, id) => g.world.getState().world.ships[id].plan.length, inc);
  check(
    c1 === null && c2 === null && c3 === null && planN === planN2,
    '9. Cancel, Esc and activating another ship close the draft; the plan is unchanged',
  );
}

smoke('Planning', run);
