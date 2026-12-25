// Headless-browser checks of sprint 9: Near target, the rendezvous tools, a rendezvous alarm and
// its notification, Dock, the docked stack in the Fleets tab and on the map, and Undock
// (planning/archive/sprint-9.md, "test/smoke/rendezvous.mjs").
//
//   npm run smoke
//
// Reads the dev-only debug handle `window.__spaceGame`: approaches() (markers, ghost, rings,
// S9-10, S9-23), labels(), notifications(), toolDraft(), clock() and the world and view stores.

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

/** Flies and selects a ship (as A or Fly would). */
const fly = (page, id) =>
  store(
    page,
    (g, id) => {
      g.view.getState().activate(id);
      g.view.getState().select({ kind: 'ship', id });
    },
    id,
  );

/** Opens a tool from Plan ▾ in the inspector, waits for its draft, and applies it. */
async function applyFromPanel(page, name) {
  await page.getByRole('button', { name: 'Plan ▾' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  const panel = page.getByRole('region', { name: `${name} tool` });
  const draft = await until(async () => {
    const d = await probe(page, 'toolDraft');
    return d?.nodes.length ? d : null;
  }, 10_000);
  await panel.getByRole('button', { name: 'Apply' }).click();
  return draft;
}

/** Plays at ×10⁷ until the warp drops to ×1 (S10-2), frozen there; returns the clock. */
async function playUntilDropped(page, timeoutMs = 15_000) {
  return (await warpUntilDrop(page, 7, timeoutMs))?.clock ?? probe(page, 'clock');
}

/** The ship's target, as "kind:id", if they are in rendezvous now (S10-30); else none. */
const inRendezvousWith = (page, id) =>
  store(
    page,
    (g, id) => {
      const w = g.world.getState().world;
      const r = g.rendezvousTarget(w, id, w.clock.t);
      return r ? [`${r.kind}:${r.id}`] : [];
    },
    id,
  );

const row = (page, id) => page.locator(`[role="option"][data-ship="${id}"]`);

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);
  await page.evaluate(async () => {
    const m = await import('/src/model/sim/proximity.ts');
    window.__spaceGame.rendezvousTarget = m.rendezvousTarget;
  });
  await freeze(page, true);
  await store(page, (g) => {
    const w = g.world.getState();
    w.setDropOn('all', false);
    for (const a of Object.values(w.world.alarms)) w.editAlarm(a.id, { enabled: false });
  });

  // 1. Near target: fly Kestrel, target Tern, and spawn 5 km behind Tern from the form.
  await fly(page, 'ship-1');
  await store(page, (g) => g.world.getState().setTarget('ship-1', { kind: 'ship', id: 'ship-2' }));
  await page.getByRole('tab', { name: 'Fleets' }).click();
  await page.getByRole('button', { name: 'Spawn ship…' }).click();
  await page.getByLabel('Preset').selectOption('near-target');
  await page.getByLabel('Name').fill('Wren');
  await page.getByRole('button', { name: 'Spawn', exact: true }).click();
  const wren = await until(
    () =>
      store(
        page,
        (g) => Object.values(g.world.getState().world.ships).find((s) => s.name === 'Wren')?.id,
      ),
    3000,
  );
  const gap = await store(
    page,
    (g, id) => {
      const t = g.world.getState().world.clock.t;
      const a = g.shipPredicted(id, t);
      const b = g.shipPredicted('ship-2', t);
      return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    },
    wren,
  );
  check(
    !!wren && Math.abs(gap - 5) < 0.05,
    `1. Near target spawns Wren ${gap?.toFixed(2)} km from Tern`,
  );

  // 2. Fly Wren, target Tern: the CA markers and the target's ghost.
  await fly(page, wren);
  await store(
    page,
    (g, id) => g.world.getState().setTarget(id, { kind: 'ship', id: 'ship-2' }),
    wren,
  );
  await sleep(300);
  const ap = await probe(page, 'approaches');
  const ca1 = ap.markers.find((m) => m.label === 'CA 1' && !m.draft);
  check(
    !!ca1 && ca1.ghost && !ca1.rendezvous,
    `2. CA 1 on Wren's path, ${ca1?.distance.toFixed(2)} km at ${(ca1?.speed * 1000).toFixed(1)} m/s, with Tern's ghost`,
  );

  // 3. Fine-tune to 200 m, then Match velocity: the plan reaches rendezvous.
  const ft = await applyFromPanel(page, 'Fine-tune closest approach');
  const mv = await applyFromPanel(page, 'Match velocity at closest approach');
  const plan = await store(page, (g, id) => g.world.getState().world.ships[id].plan.length, wren);
  const ok = mv?.readouts.find((r) => r.key === 'Rendezvous after the burn')?.value;
  check(
    plan === 2 && ok === 1,
    `3. Fine-tune (${ft?.readouts.find((r) => r.key === 'New approach distance')?.value.toFixed(3)} km) and Match velocity: rendezvous after the burn`,
  );

  // 4. A rendezvous alarm from the ship's row, then warp: it drops to ×1 at the start and notifies.
  await row(page, wren).click({ button: 'right' });
  await page
    .getByRole('menu', { name: 'Context menu' })
    .getByRole('menuitem', { name: 'Add alarm…' })
    .click();
  const form = page.getByRole('dialog', { name: 'Add alarm' });
  await form.getByLabel('When').selectOption('rendezvous');
  await form.getByLabel('Lead time').fill('0 s');
  await form.getByRole('button', { name: 'Add' }).click();
  const start = await store(
    page,
    (g, id) => {
      const w = g.world.getState().world;
      const p = Object.values(w.derived.proximity.pairs).find(
        (p) => p.pairKey.includes(`ship:${id}`) && p.pairKey.includes('ship:ship-2'),
      );
      return p?.rendezvous[0]?.tStart ?? null;
    },
    wren,
  );
  const clock = await playUntilDropped(page);
  const notes = await probe(page, 'notifications');
  check(
    clock.t === start && notes.at(-1)?.text === 'Wren: Rendezvous with Tern now',
    `4. the rendezvous alarm drops to ×1 at the start (t ${clock.t}, predicted ${start}): "${notes.at(-1)?.text}"`,
  );
  await page.getByRole('button', { name: 'Dismiss all' }).click();
  // Just inside: ring and ✓.
  await store(page, (g) => g.world.getState().warpToTime(g.world.getState().world.clock.t + 120));
  await warpUntilDrop(page, null, 5000);
  await row(page, wren).click();
  await page.getByRole('button', { name: 'Frame pair' }).click();
  await sleep(800);
  const rings = (await probe(page, 'approaches')).rings;
  check(rings.includes('ship-2'), `4. Tern is ringed as in rendezvous with Wren (${rings.join()})`);
  await page.screenshot({ path: resolve(outDir, 'rendezvous-1-in-rendezvous.png') });

  // 5. Dock from the Target section: the nested row, the "+1" label.
  await page.getByRole('button', { name: 'Dock', exact: true }).click();
  const docked = await store(page, (g) => g.world.getState().world.ships['ship-2'].dockedTo);
  const member = row(page, 'ship-2');
  check(
    docked === wren && (await member.getAttribute('data-depth')) === '1',
    `5. Dock: Tern is docked to Wren and nested under its row (depth ${await member.getAttribute('data-depth')})`,
  );
  await store(page, (g, id) => g.view.getState().focusOn({ kind: 'ship', id }), wren);
  await sleep(800);
  const labelText = await page
    .locator(`[data-testid="label-overlay"] [data-ship="${wren}"]`)
    .first()
    .textContent();
  const labels = await probe(page, 'labels');
  check(
    labelText === 'Wren +1' &&
      labels.some((l) => l.id === wren) &&
      !labels.some((l) => l.id === 'ship-2'),
    `5. one label for the stack ("${labelText}"), none for Tern`,
  );
  await page.screenshot({ path: resolve(outDir, 'rendezvous-2-docked.png') });

  // 6. Undock from the Stack section (closed by default, S10-27): both still in rendezvous. It is
  // in the Selection tab (S12-3 in planning/archive/sprint-12.md).
  await store(page, (g) => g.view.getState().setInspectorTab('selection'));
  const stack = page.getByRole('region', { name: 'Stack' });
  const stackToggle = stack.getByRole('button', { name: 'Stack', exact: true });
  if ((await stackToggle.getAttribute('aria-expanded')) === 'false') await stackToggle.click();
  await stack.getByRole('button', { name: 'Undock' }).click();
  const after = await inRendezvousWith(page, wren);
  check(
    after.includes('ship:ship-2') &&
      (await store(page, (g) => g.world.getState().world.ships['ship-2'].dockedTo)) === null,
    `6. Undock: Wren and Tern are separate and still in rendezvous (${after.join()})`,
  );
  await page.screenshot({ path: resolve(outDir, 'rendezvous-3-undocked.png') });
}

smoke('Rendezvous and docking', run);
