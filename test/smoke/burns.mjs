// Headless-browser checks of finite burns: sprint 11's smoke test (planning/archive/sprint-11.md,
// test 27, "test/smoke/burns.mjs").
//
//   npm run smoke
//
// The Heavy Tanker's long burn on the map (ribbon, ticks, glyph) and on the strip (a bookended
// bar near, a single ◆ far), the drop to ×1 at its start, the Fleets row's 🔥 Burning, Stop burn
// mid-burn leaving the right propellant, a planning tool's live burn rows and its corrected nodes
// meeting the goal when flown, and a burn leaving the Moon's SOI continuing in Earth's frame.
// Reads the debug handle's burn(nodeId), timeline(), toolDraft() (with `burns`), lastDrop().

import { resolve } from 'node:path';
import { freeze, outDir, smoke, url, warpUntilDrop } from './lib.mjs';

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

const shipOf = (page, id) =>
  store(page, (g, id) => JSON.parse(JSON.stringify(g.world.getState().world.ships[id])), id);
const total = (rec) => Object.values(rec ?? {}).reduce((a, b) => a + b, 0);

/** Pe and Ap radii (km) of a state around a body of GM mu. */
function apsides(mu, r, v) {
  const rm = Math.hypot(r.x, r.y, r.z);
  const v2 = v.x ** 2 + v.y ** 2 + v.z ** 2;
  const h = Math.hypot(r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x);
  const energy = v2 / 2 - mu / rm;
  const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (mu * mu)));
  const p = (h * h) / mu;
  return { pe: p / (1 + e), ap: e < 1 ? p / (1 - e) : Infinity, e };
}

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

async function openTool(page, name) {
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  return page.getByRole('region', { name: `${name} tool` });
}

/** Spawns a ship through the store, flies and selects it; returns its ID. */
const flyNew = (page, designId, orbit) =>
  store(
    page,
    (g, designId, orbit) => {
      const r = g.world.getState().spawnShip({ designId, orbit });
      if (!r.ok) return null;
      g.view.getState().activate(r.value);
      g.view.getState().select({ kind: 'ship', id: r.value });
      return r.value;
    },
    designId,
    orbit,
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
  // Only the burns' own drops: alarms off (the default impact alarm), Drop to ×1 on burn start.
  await store(page, (g) => {
    const w = g.world.getState();
    for (const a of Object.values(w.world.alarms)) w.editAlarm(a.id, { enabled: false });
  });
  await page.getByRole('tab', { name: 'Fleets' }).click();

  // 1. Spawn the Heavy Tanker from the form's preset, fly it, and plan a long burn and a far one.
  await page.getByRole('button', { name: 'Spawn ship…' }).click();
  await page.getByLabel('Preset').selectOption('heavy-tanker');
  await page.getByRole('button', { name: 'Spawn', exact: true }).click();
  const tanker = (await store(page, (g) => g.view.getState().selected))?.id;
  const t0 = await probe(page, 'simTime');
  const made = await store(
    page,
    (g, id, t0) => {
      const w = g.world.getState();
      g.view.getState().activate(id);
      const near = w.addNode(id, { t: t0 + 900, dv: { prograde: 2, normal: 0, radial: 0 } });
      const far = w.addNode(id, {
        t: t0 + 20 * 86_400,
        dv: { prograde: 0.02, normal: 0, radial: 0 },
      });
      g.view.getState().focusOn({ kind: 'ship', id });
      return {
        design: w.world.ships[id].designId,
        near: near.ok ? near.value : near.error,
        far: far.ok ? far.value : far.error,
      };
    },
    tanker,
    t0,
  );
  await sleep(1500);
  const b1 = await probe(page, 'burn', made.near);
  const dur = b1 ? b1.burnEnd - b1.burnStart : 0;
  check(
    made.design === 'heavy-tanker' && b1 !== null && dur > 600,
    `1. a Heavy Tanker (${made.design}) with a 2 km/s node: a ${(dur / 60).toFixed(1)} min burn, ${b1 ? ((b1.burnStart - t0) / 60).toFixed(1) : '?'} min from now`,
  );
  const starts = b1?.ticks.filter((k) => k.at === 'start').length ?? 0;
  const ends = b1?.ticks.filter((k) => k.at === 'end').length ?? 0;
  check(
    b1 !== null &&
      b1.segments.length >= 1 &&
      b1.segments.every((s) => s.ribbon?.visible) &&
      starts === 1 &&
      ends === 1 &&
      b1.glyphToBurnPx !== null &&
      b1.glyphToBurnPx < 1,
    `1. the map draws the burn as a ribbon (${b1?.segments.length} segment(s)), start and end ticks (${starts}, ${ends}), the glyph on it (${b1?.glyphToBurnPx?.toFixed(3)} px)`,
  );
  await page.screenshot({ path: resolve(outDir, 'burns-1-ribbon.png') });

  // 2. The strip: the near burn a bookended bar with its ◆, the far one a single ◆.
  const strip = await probe(page, 'timeline');
  const items = strip.glyphs.filter((g) => g.shipId === tanker && /^burn/.test(g.kind));
  const bar = items.find((g) => g.bar)?.bar;
  const single = items.filter((g) => !g.bar);
  check(
    items.length === 2 &&
      bar &&
      bar.start !== null &&
      bar.end !== null &&
      bar.node !== null &&
      bar.start < bar.node &&
      bar.node < bar.end,
    `2. the near burn is one bookended bar (${bar ? `${Math.round(bar.x1 - bar.x0)} px, ▸ ◆ ◂` : 'none'}), ${items.length} strip items for two burns`,
  );
  check(
    single.length === 1 && bar && single[0].x > bar.x1,
    `2. the far burn is a single ◆ (${single.length})`,
  );

  // 3. Warp ×1000: the warp drops to ×1 exactly at the burn's start; the Fleets row burns.
  const drop = await warpUntilDrop(page, 3);
  check(
    drop !== null && drop.clock.warpIndex === 0 && Math.abs(drop.t - b1.burnStart) < 1e-6,
    `3. the warp drops to ×1 at the burn's start (${drop?.reason}, ${drop ? (drop.t - b1.burnStart).toExponential(1) : '?'} s from it)`,
  );
  await store(page, (g) => g.world.getState().setWarpIndex(2));
  await freeze(page, false);
  await sleep(2000);
  await freeze(page, true);
  await sleep(300);
  const rowText = (await page.locator(`[role="option"][data-ship="${tanker}"]`).innerText()) ?? '';
  const rowIcon = await page
    .locator(`[role="option"][data-ship="${tanker}"]`)
    .getByRole('img', { name: 'Burning' })
    .count();
  check(
    rowIcon === 1 && /Burning, ends in/.test(rowText),
    `3. the Fleets row shows 🔥 and "${rowText.split('\n').find((l) => /Burning/.test(l)) ?? rowText.replace(/\s+/g, ' ')}"`,
  );

  // 4. Stop burn from the node editor mid-burn: the propellant left is the ignition stock less
  // ṁ·(now − tStart), the node is gone and the trajectory coasts from now.
  const before = await shipOf(page, tanker);
  await store(
    page,
    (g, id, nodeId) => g.view.getState().select({ kind: 'node', shipId: id, id: nodeId }),
    tanker,
    made.near,
  );
  await sleep(300);
  const now = await probe(page, 'simTime');
  await page.getByRole('button', { name: 'Stop burn' }).click();
  await sleep(300);
  const after = await shipOf(page, tanker);
  const burnt = before.burn ? before.burn.mdot * (now - before.burn.tStart) : NaN;
  const expected = total(before.burn?.propellant0) - burnt;
  const left = total(after.propellant);
  const seg0 = (await probe(page, 'trajectory', tanker)).segments[0];
  check(
    before.burn !== null &&
      now > before.burn.tStart &&
      now < before.burn.tEnd &&
      after.burn === null &&
      !after.plan.some((n) => n.id === made.near) &&
      Math.abs(left - expected) < 1e-3 &&
      seg0.tStart === now &&
      seg0.endNodeId !== made.near,
    `4. Stop burn ${(now - (before.burn?.tStart ?? 0)).toFixed(0)} s in: ${(left / 1000).toFixed(3)} t left, expected ${(expected / 1000).toFixed(3)} t (${(burnt / 1000).toFixed(1)} t burnt); node gone, coasting from now`,
  );
  await page.screenshot({ path: resolve(outDir, 'burns-2-stopped.png') });

  // 5. A tool on a fresh tanker: Change Ap to 20 000 km. The panel shows the burn's start, end,
  // duration and the finite correction live; Apply adds the corrected node, which reaches it.
  await store(page, (g) => g.world.getState().setDropOn('all', false));
  const sim = await probe(page, 'simTime');
  const tool = await flyNew(
    page,
    'heavy-tanker',
    await store(
      page,
      (g, t) => g.presetOrbit(g.world.getState().world.system, 'heavy-tanker', t),
      sim,
    ),
  );
  await sleep(300);
  const panel = await openTool(page, 'Change Ap');
  const apField = panel.getByLabel('New Ap altitude');
  await apField.fill('20000 km');
  await apField.press('Enter');
  await sleep(800);
  const draft = await probe(page, 'toolDraft');
  const row = (await panel.getByLabel('Burn 1').textContent()) ?? '';
  const db = draft?.burns[0];
  check(
    draft?.ok &&
      db &&
      db.duration > 600 &&
      Math.abs(db.tEnd - db.tStart - db.duration) < 1e-6 &&
      db.correction > 0.001 &&
      /^Burn in .+ → .+ \(.+\) · .+ m\/s, \+.+ m\/s for the finite burn$/.test(row),
    `5. the tool panel's burn row: "${row}"`,
  );
  await page.screenshot({ path: resolve(outDir, 'burns-3-tool.png') });
  await panel.getByRole('button', { name: 'Apply' }).click();
  await sleep(300);
  const applied = await shipOf(page, tool);
  const n = applied.plan[0];
  const nb = n ? await probe(page, 'burn', n.id) : null;
  const ndv = n ? Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial) : 0;
  const R = await store(page, (g) => g.world.getState().world.system.bodies.earth.radius);
  const mu = await store(page, (g) => g.world.getState().world.system.bodies.earth.mu);
  const predicted = await store(
    page,
    (g, id, nodeId) => {
      const segs = g.world.getState().world.derived.trajectories[id].segments;
      const k = segs.findIndex(
        (s) => s.kind === 'thrust' && s.nodeId === nodeId && s.endEvent === 'thrust-end',
      );
      const s = segs[k + 1];
      return s && s.kind === 'conic' ? { r: s.r0, v: s.v0, parentId: s.parentId } : null;
    },
    tool,
    n?.id,
  );
  const apPred = predicted ? apsides(mu, predicted.r, predicted.v).ap - R : NaN;
  check(
    applied.plan.length === 1 &&
      Math.abs(ndv - draft.nodes[0].dv) < 1e-12 &&
      Math.abs(nb.burnStart - db.tStart) < 1e-6 &&
      Math.abs(nb.burnEnd - db.tEnd) < 1e-6 &&
      Math.abs(apPred - 20_000) < 0.01,
    `5. Apply adds the corrected node (${(ndv * 1000).toFixed(1)} m/s, the burn as previewed); the predicted Ap ${apPred.toFixed(4)} km`,
  );
  const flown = await flyPlan(page, tool, 3);
  const o = (await shipOf(page, tool)).orbit;
  const apFlown = apsides(mu, o.r, o.v).ap - R;
  check(
    flown && o.parentId === 'earth' && Math.abs(apFlown - 20_000) < 0.01,
    `5. flown: Ap ${apFlown.toFixed(4)} km (the goal 20 000 km)`,
  );

  // 6. A burn leaving the Moon's SOI mid-burn continues in Earth's frame, and is flown so.
  const moonSoi = await store(page, (g) => g.world.getState().world.system.bodies.moon.soiRadius);
  const moonMu = await store(page, (g) => g.world.getState().world.system.bodies.moon.mu);
  const t6 = await probe(page, 'simTime');
  const rL = moonSoi - 200;
  const lark = await flyNew(page, 'heavy-tanker', {
    parentId: 'moon',
    t: t6,
    r: { x: rL, y: 0, z: 0 },
    v: { x: 0, y: Math.sqrt(moonMu / rL), z: 0 },
  });
  const ln = await store(
    page,
    (g, id, t) => {
      const r = g.world.getState().addNode(id, {
        t: t + 900,
        dv: { prograde: 0, normal: 0, radial: 1 },
      });
      return r.ok ? r.value : r.error;
    },
    lark,
    t6,
  );
  await store(page, (g, id) => g.view.getState().focusOn({ kind: 'ship', id }), lark);
  await sleep(1200);
  const lb = await probe(page, 'burn', ln);
  const dirs = await store(
    page,
    (g, id, nodeId) =>
      g.world
        .getState()
        .world.derived.trajectories[id].segments.filter(
          (s) => s.kind === 'thrust' && s.nodeId === nodeId,
        )
        .map((s) => s.dir),
    lark,
    ln,
  );
  const sameDir = dirs.every((d) => d.x === dirs[0].x && d.y === dirs[0].y && d.z === dirs[0].z);
  check(
    lb?.segments.length === 2 &&
      lb.segments[0].parentId === 'moon' &&
      lb.segments[0].endEvent === 'soi-exit' &&
      lb.segments[1].parentId === 'earth' &&
      lb.segments[1].endEvent === 'thrust-end' &&
      lb.segments.every((s) => s.ribbon !== null) &&
      sameDir,
    `6. the burn leaves the Moon's SOI ${lb ? (lb.segments[0].tEnd - lb.burnStart).toFixed(0) : '?'} s in and continues in Earth's frame (${lb?.segments.map((s) => `${s.parentId} → ${s.endEvent}`).join(', ')}), the same direction`,
  );
  await page.screenshot({ path: resolve(outDir, 'burns-4-soi.png') });
  const exitT = lb?.segments[0].tEnd;
  const expectedAfter = await store(
    page,
    (g, id, nodeId) => {
      const segs = g.world.getState().world.derived.trajectories[id].segments;
      const k = segs.findIndex(
        (s) => s.kind === 'thrust' && s.nodeId === nodeId && s.endEvent === 'thrust-end',
      );
      const s = segs[k + 1];
      return s ? { parentId: s.parentId, r: s.r0, t: s.tStart } : null;
    },
    lark,
    ln,
  );
  const larkFlown = await flyPlan(page, lark, 2);
  const lo = (await shipOf(page, lark)).orbit;
  // The orbit after burn-end is the predicted post-burn state, number for number (S11-15),
  // unless a later event re-based it.
  check(
    larkFlown &&
      exitT !== undefined &&
      lo.parentId === 'earth' &&
      expectedAfter?.parentId === 'earth' &&
      (lo.t !== expectedAfter.t ||
        (lo.r.x === expectedAfter.r.x &&
          lo.r.y === expectedAfter.r.y &&
          lo.r.z === expectedAfter.r.z)),
    `6. flown through the SOI change: in Earth's frame after the burn (orbit at ${lo.t === expectedAfter?.t ? 'the burn end, as predicted' : `t ${lo.t.toFixed(0)}`})`,
  );
}

smoke('Burns', run);
