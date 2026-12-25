// Headless-browser checks of fleets, the active ship, alarms, Show ▾ and the Filters panel: the
// acceptance criteria of sprint 6 (planning/archive/sprint-6.md, "test/smoke/fleets.mjs").
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: fleets(), shipStatus(id), alarms(),
// alarmSchedule(), notifications(), show(), filters(), visible(), soiRings() and contextMenu()
// (S6-29), plus the earlier probes.

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url, warpUntilDrop } from './lib.mjs';

// The TLI (S4-19): seconds after the spawn, and prograde km/s. Keep in step with SMOKE_TLI in
// src/generation/scenarios/lunarMission.ts; test/smoke/constants.test.ts checks this file has them.
const TLI = { dt: 3600, dv: 3.141397 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);
const store = (page, f, ...args) =>
  page.evaluate(
    ([src, a]) => new Function('g', 'a', `return (${src})(g, ...a)`)(window.__spaceGame, a),
    [f.toString(), args],
  );

async function keys(page, ...ks) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  for (const k of ks) await page.keyboard.press(k);
}

/**
 * Plays at ×10⁷ until the warp drops to ×1 (an alarm or Drop to ×1 on, S10-2), frozen there;
 * returns the clock.
 */
async function playUntilDropped(page, timeoutMs = 15_000) {
  return (await warpUntilDrop(page, 7, timeoutMs))?.clock ?? probe(page, 'clock');
}

/** Spawns a preset through the store, optionally into a fleet; returns its ID. */
const spawn = (page, preset, fleetId) =>
  store(
    page,
    (g, preset, fleetId) => {
      const w = g.world.getState();
      const t = w.world.clock.t;
      // The same presets the spawn form offers, as plain states from the form's helper.
      const orbit = g.presetOrbit(w.world.system, preset, t);
      const r = w.spawnShip({ designId: 'starship', orbit, ...(fleetId ? { fleetId } : {}) });
      return r.ok ? r.value : null;
    },
    preset,
    fleetId,
  );

/** Spawns LEO (lunar plane) with the TLI node, flies it, and returns its ID. */
async function lunarShip(page) {
  const id = await spawn(page, 'leo-lunar-plane');
  await store(
    page,
    (g, id, tli) => {
      const w = g.world.getState();
      const t0 = w.world.derived.trajectories[id].segments[0].tStart;
      w.addNode(id, { t: t0 + tli.dt, dv: { prograde: tli.dv, normal: 0, radial: 0 } });
      g.view.getState().activate(id);
      g.view.getState().select({ kind: 'ship', id });
      // Show the active ship (a fleet header clicked earlier shows its fleet, S6-7).
      g.view.getState().setShow({ kind: 'active' });
    },
    id,
    TLI,
  );
  await sleep(300);
  return id;
}

const header = (page, key) => page.locator(`[data-fleet-header="${key}"]`);
const row = (page, id) => page.locator(`[role="option"][data-ship="${id}"]`);

/** Right-clicks and chooses a menu path, e.g. ['Set alarm ▸', '10 min before']. */
async function menu(page, locatorOrPoint, path, opts = {}) {
  if ('x' in locatorOrPoint) {
    await page.mouse.click(locatorOrPoint.x, locatorOrPoint.y, { button: 'right' });
  } else if (opts.direct) {
    // Straight to the element, even if a neighbour overlaps it on screen.
    await locatorOrPoint.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const init = { bubbles: true, cancelable: true, button: 2 };
      el.dispatchEvent(
        new MouseEvent('contextmenu', {
          ...init,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
        }),
      );
    });
  } else await locatorOrPoint.click({ button: 'right' });
  const m = page.getByRole('menu', { name: 'Context menu' });
  for (const label of path) await m.getByRole('menuitem', { name: label, exact: true }).click();
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await freeze(page, true); // the set-up happens at a fixed time
  // The presets, for the store helper above.
  await page.evaluate(async () => {
    const m = await import('/src/generation/scenarios/sandboxShips.ts');
    window.__spaceGame.presetOrbit = m.presetOrbit;
  });
  await store(page, (g) => g.world.getState().setDropOn('all', false));
  await page.getByRole('tab', { name: 'Fleets' }).click();

  // 1. Fleets: three new fleets, named in place; ships dragged into them; a rename; Move to ▸.
  for (const name of ['Survey', 'Haulers', 'Reserve']) {
    await page.getByRole('button', { name: '+ New fleet' }).click();
    const field = page.getByRole('textbox', { name: 'Fleet name' });
    await field.fill(name);
    await field.press('Enter');
  }
  await row(page, 'ship-1').dragTo(header(page, 'fleet-1'));
  await row(page, 'ship-2').dragTo(header(page, 'fleet-2'));
  await row(page, 'ship-3').dragTo(header(page, 'fleet-3'));
  let fleets = await probe(page, 'fleets');
  check(
    JSON.stringify(fleets.map((f) => [f.name, f.ships])) ===
      JSON.stringify([
        ['Survey', ['ship-1']],
        ['Haulers', ['ship-2']],
        ['Reserve', ['ship-3']],
        ['Unassigned', []],
      ]),
    `1. three fleets, a ship dragged into each (${JSON.stringify(fleets.map((f) => [f.name, f.ships]))})`,
  );
  await header(page, 'fleet-3').dblclick();
  const rename = page.getByRole('textbox', { name: 'Fleet name' });
  await rename.fill('Spare');
  await rename.press('Enter');
  await menu(page, row(page, 'ship-3'), ['Move to ▸', 'Unassigned']);
  fleets = await probe(page, 'fleets');
  check(
    fleets[2].name === 'Spare' && fleets[3].ships.includes('ship-3'),
    '1. Reserve renamed to Spare by a double-click; Heron moved to Unassigned from its menu',
  );
  await store(page, (g) => g.world.getState().assignShip('ship-3', 'fleet-3'));

  // 2. Rows: a ship with a node counts down to it.
  const lunar = await lunarShip(page);
  await store(page, (g, id) => g.world.getState().assignShip(id, 'fleet-1'), lunar);
  await sleep(300);
  const rowText = await row(page, lunar).textContent();
  check(/Burn in \d/.test(rowText ?? ''), `2. the row counts down to its node ("${rowText}")`);

  // 3. Cycling: ] next, } within the fleet, I next idle; each activates, selects and focuses.
  await keys(page, 'BracketRight');
  let v = await store(page, (g) => {
    const s = g.view.getState();
    return { active: s.activeShipId, selected: s.selected, focus: s.focus };
  });
  check(
    v.active === 'ship-2' &&
      v.selected?.id === 'ship-2' &&
      v.focus.kind === 'ship' &&
      v.focus.id === 'ship-2',
    `3. ] activates, selects and focuses the next ship (${JSON.stringify(v)})`,
  );
  await store(page, (g, id) => g.view.getState().activate(id), lunar);
  await keys(page, 'Shift+BracketRight');
  check((await probe(page, 'activeShip')) === 'ship-1', '3. } stays in Survey');
  await keys(page, 'KeyI');
  const idle = await probe(page, 'activeShip');
  check(
    idle !== lunar && (await probe(page, 'shipStatus', idle)).idle,
    `3. I picks an idle ship (${idle})`,
  );

  // 4. Done when (fleet scope): a Haulers SOI change alarm, then a ship added to Haulers later.
  await menu(page, header(page, 'fleet-2'), ['Add alarm…']);
  const form = page.getByRole('dialog', { name: 'Add alarm' });
  await form.getByLabel('When').selectOption('soi-change');
  await form.getByLabel('Lead time').fill('0 s');
  await form.getByRole('button', { name: 'Add' }).click();
  const late = await spawn(page, 'earth-escape', 'fleet-2');
  const exitT = (await probe(page, 'trajectory', late)).segments.find(
    (s) => s.endEvent === 'soi-exit',
  ).tEnd;
  let clock = await playUntilDropped(page);
  let notes = await probe(page, 'notifications');
  check(
    clock.t === exitT && notes.at(-1)?.shipId === late,
    `4. the fleet alarm drops to ×1 exactly at the late ship's SOI exit (t ${clock.t}, exit ${exitT}): "${notes.at(-1)?.text}"`,
  );
  await page.getByRole('button', { name: 'Go to' }).first().click();
  check((await probe(page, 'activeShip')) === late, '4. Go to flies the ship');
  await page.screenshot({ path: resolve(outDir, 'fleets-notification.png') });
  await page.getByRole('button', { name: 'Dismiss all' }).click();

  // 5. Done when (plan item): an alarm on the TLI node, set from the strip, follows the node.
  const lunar2 = await lunarShip(page);
  const glyph = async (kind) => {
    const tl = await probe(page, 'timeline');
    return tl.glyphs.find((g) => g.kind === kind && g.shipId === lunar2);
  };
  const glyphEl = (kind) =>
    page.locator(`[data-strip-glyph="${kind}"][data-ship="${lunar2}"]`).first();
  await menu(page, glyphEl('burn-start'), ['Set alarm ▸', '10 min before'], { direct: true });
  const nodeId = (await probe(page, 'plan', lunar2))[0].id;
  const newT = await store(
    page,
    (g, id, nodeId) => {
      const w = g.world.getState();
      const node = w.world.ships[id].plan.find((n) => n.id === nodeId);
      w.editNode(id, nodeId, { t: node.t + 1800, dv: { prograde: node.dv.prograde + 0.001 } });
      // The alarm leads the burn's start (S11-17).
      return w.world.derived.trajectories[id].segments.find(
        (x) => x.kind === 'thrust' && x.nodeId === nodeId,
      ).burnStart;
    },
    lunar2,
    nodeId,
  );
  const sched = (await probe(page, 'alarmSchedule')).find((s) => s.shipId === lunar2);
  check(
    sched?.fireT === newT - 600,
    `5. the node alarm follows the edited node (fire ${sched?.fireT}, burn start − 600 = ${newT - 600})`,
  );
  clock = await playUntilDropped(page);
  check(clock.t === newT - 600, `5. it drops to ×1 there exactly (t ${clock.t})`);

  // 6. Done when (once): a Moon SOI entry alarm from the strip survives an earlier node.
  const entry = await glyph('soi-enter');
  await menu(page, glyphEl('soi-enter'), ['Set alarm ▸', '1 h before'], { direct: true });
  await store(
    page,
    (g, id) => {
      const w = g.world.getState();
      w.addNode(id, { t: w.world.clock.t + 120, dv: { prograde: 0.0005, normal: 0, radial: 0 } });
    },
    lunar2,
  );
  const moved = (await probe(page, 'trajectory', lunar2)).segments.find(
    (s) => s.endEvent === 'soi-enter' && s.endTargetId === 'moon',
  );
  const onceAlarm = (await probe(page, 'alarms')).find(
    (a) => a.trigger.kind === 'event-type' && a.trigger.targetId === 'moon',
  );
  check(
    !!moved && !!onceAlarm && moved.tEnd !== entry.t,
    `6. the alarm is still set, and the entry moved (${entry.t} → ${moved?.tEnd})`,
  );
  clock = await playUntilDropped(page);
  notes = await probe(page, 'notifications');
  check(
    // A later burn's mass is the stock re-summed after the earlier one: equal to rounding
    // (S11-54), so the entry moves by microseconds.
    Math.abs(clock.t - (moved.tEnd - 3600)) < 1e-3 &&
      /Moon SOI entry in 1 h 00 min$/.test(notes.at(-1)?.text ?? ''),
    `6. it fires an hour before the new entry (t ${clock.t}, entry − 1 h ${moved.tEnd - 3600}): "${notes.at(-1)?.text}"`,
  );
  await store(page, (g) => g.world.getState().dismissAllNotifications());

  // 7. The default impact alarm: a suborbital ship drops the warp to ×1 before its impact.
  const sub = await spawn(page, 'suborbital');
  const impactT = (await probe(page, 'trajectory', sub)).segments.at(-1).tEnd;
  clock = await playUntilDropped(page);
  notes = await probe(page, 'notifications');
  check(
    clock.t < impactT && notes.at(-1)?.shipId === sub && /impact/.test(notes.at(-1)?.text ?? ''),
    `7. the default alarm drops to ×1 before the impact: "${notes.at(-1)?.text}"`,
  );
  await store(page, (g) => g.world.getState().dismissAllNotifications());

  // 8. Show ▾: all ships on the strip; a fleet header shows its fleet; ⏰ at alarm fire times.
  await store(page, (g) => {
    const w = g.world.getState();
    w.addAlarm({
      scope: { kind: 'global' },
      trigger: { kind: 'time', t: w.world.clock.t + 86_400 },
      leadTime: 0,
    });
  });
  await page.getByRole('button', { name: /^Show: / }).click();
  await page.getByRole('menuitemradio', { name: 'All ships' }).click();
  await sleep(300);
  const colours = await page.evaluate(
    () =>
      new Set(
        Array.from(document.querySelectorAll('[data-strip-glyph]')).map((e) => e.dataset.ship),
      ).size,
  );
  check(colours > 1, `8. All ships puts ${colours} ships' events on the strip`);
  await header(page, 'fleet-1').click();
  const shown = await probe(page, 'show');
  const survey = (await probe(page, 'fleets'))[0].ships;
  check(
    JSON.stringify(shown) === JSON.stringify(survey),
    `8. selecting Survey's header shows its ships (${shown.join(', ')})`,
  );
  const marks = await page.locator('[data-alarm-marker]').count();
  check(marks > 0, `8. ⏰ markers on the strip (${marks})`);

  // 9. Filters: Moons off, SOI spheres, Trajectories: Active ship, search, Reset.
  await page.evaluate(() =>
    window.__spaceGame.view.getState().focusOn({ kind: 'body', id: 'earth' }),
  );
  await sleep(1200);
  await page.getByText(/^Filters/).click();
  await page.getByLabel('Moons').uncheck();
  await sleep(200);
  let vis = await probe(page, 'visible');
  // The Moon itself may stay: the active ship can be in its SOI (ancestors are kept, S6-28).
  check(
    !vis.bodies.includes('phobos') && !vis.bodies.includes('io') && vis.bodies.includes('earth'),
    '9. Moons off hides the moons (Phobos, Io)',
  );
  await page.getByLabel('SOI spheres').check();
  // Focusing keeps the zoom (S5b-5): wheel in until Earth's SOI is big enough to ring.
  const box = await page.locator('main canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  let rings = await probe(page, 'soiRings');
  for (let i = 0; i < 30 && !rings.includes('earth'); i++) {
    await page.mouse.wheel(0, -100);
    await sleep(150);
    rings = await probe(page, 'soiRings');
  }
  check(rings.includes('earth'), `9. SOI spheres ring Earth (${rings.join(', ')})`);
  await page.screenshot({ path: resolve(outDir, 'fleets-soi.png') });
  await page.getByLabel('Trajectories').selectOption('active');
  await sleep(200);
  const drawn = await store(page, (g) =>
    Object.keys(g.world.getState().world.ships).filter(
      (id) => (g.trajectoryVertices(id) ?? []).reduce((a, b) => a + b, 0) > 0,
    ),
  );
  check(drawn.length === 1, `9. Trajectories: Active ship draws one (${drawn.join(', ')})`);
  await page.getByRole('searchbox', { name: 'Search' }).fill('mars');
  await sleep(200);
  vis = await probe(page, 'visible');
  check(
    vis.bodies.includes('mars') && vis.bodies.includes('sun') && !vis.bodies.includes('jupiter'),
    '9. searching "mars" leaves Mars and the Sun, not Jupiter',
  );
  await page.getByRole('searchbox', { name: 'Search' }).press('Enter');
  const focus = await store(page, (g) => g.view.getState().focus);
  check(focus.kind === 'body' && focus.id === 'mars', '9. Enter focuses Mars');
  await page.screenshot({ path: resolve(outDir, 'fleets-search.png') });
  await page.getByRole('button', { name: 'Reset' }).click();
  await sleep(200);
  vis = await probe(page, 'visible');
  check(vis.bodies.includes('jupiter') && vis.bodies.includes('io'), '9. Reset shows everything');
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await page.screenshot({ path: resolve(outDir, 'fleets-tab.png') });
}

await smoke('Fleets, alarms and filters', run);
