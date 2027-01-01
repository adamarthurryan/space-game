// Headless-browser checks of the system browser and of what a generated system holds: sprint 14's
// smoke test (planning/sprint-14.md, "Tests", Smoke, and "done when" 1 and 5).
//
//   npm run smoke
//
// Game menu → System browser…: a range made in the background while the page answers clicks,
// Cancel, the numbers against `npm run systems -- --csv`, a scroll through 1 000 rows, sorting,
// filtering, the detail pane, the unsaved-changes question, Open on the map, the moons, asteroids
// and comets of the system opened, and the browser as it was on coming back; sprint 16's
// Materials column, its width beside the detail pane, the "has rich" filter and the detail's
// deposit lines; sprint 16b's Star and Companion columns, its three filters, and the detail pane of a
// binary, a red giant that swallowed planets and a ringed system. Screenshots systems-1-table.png to
// systems-11-rings.png; and the shortlist (systems-12-shortlist.png).

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { freeze, outDir, root, smoke, url } from './lib.mjs';

const COUNT = 300;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

/** The same systems from the command line: one object per seed, by the CSV's column names. */
function report(count) {
  const r = spawnSync(
    process.execPath,
    [resolve(root, 'scripts/systems/report.mjs'), '--csv', '--count', String(count)],
    { cwd: root, encoding: 'utf8' },
  );
  if (r.status !== 0) throw new Error(`npm run systems failed: ${r.stderr}`);
  const [head, ...lines] = r.stdout.trim().split('\n');
  const names = head.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [names[i], v])));
}

/** The raw materials in the CSV's order (`RAW_MATERIAL_IDS`), by the words the column uses. */
const MATERIALS = {
  'water-ice': 'water ice',
  'carbon-dioxide': 'carbon dioxide',
  methane: 'methane',
  ammonia: 'ammonia',
  nitrogen: 'nitrogen',
  'carbonaceous-rock': 'carbonaceous rock',
  'silicate-rock': 'silicate rock',
  'iron-nickel': 'iron-nickel',
  'light-metal-ore': 'light metals',
  'sulfide-ore': 'sulfide',
  'rare-earth-ore': 'rare earths',
  'uranium-ore': 'uranium',
  'platinum-ore': 'platinum',
  phosphate: 'phosphate',
  salts: 'salts',
};

/** The Materials column's text alternative for a CSV line (S16-28): by grade, rich first. */
const materialsShown = (r) =>
  ['rich', 'lean', 'bulk', 'none']
    .map((grade) => {
      const names = Object.keys(MATERIALS).filter((id) => r[id] === grade);
      return names.length > 0 ? `${grade}: ${names.map((id) => MATERIALS[id]).join(', ')}` : '';
    })
    .filter((part) => part !== '')
    .join('; ');

/** The star's column (S16b-29): its type, then its phase once it has left the main sequence. */
const PHASES = { 'main-sequence': '', subgiant: ' subg.', 'red-giant': ' giant' };

/** The Companion column, the last: its type and distance. */
const companionShown = (r) =>
  r.companionType === '' ? '—' : `${r.companionType} ${Number(r.companionDistance).toFixed(0)}`;

/** A CSV line as the table's row shows it, up to the temperate planets, then the companion. */
const asShown = (r) =>
  [
    r.seed,
    r.name,
    r.starType + PHASES[r.starPhase],
    Number(r.starMass).toFixed(2),
    // Two decimals under 1 Gyr, as the table (`ageText`; ages start at 0.3 Gyr since S16c-33).
    (Number(r.age) / 1e9).toFixed(Number(r.age) < 1e9 ? 2 : 1),
    Number(r.metallicity).toFixed(2),
    r.planets,
    Number(r.gasGiants) + Number(r.iceGiants),
    r.moons,
    Number(r.asteroids) + Number(r.dwarfPlanets) + Number(r.comets),
    r.temperate,
    companionShown(r),
  ].join(' | ');

/** The rows drawn, top to bottom: their cells' texts up to the temperate planets, then the companion's. */
const drawnRows = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[role="grid"] [role="row"][aria-selected]')]
      .sort((a, b) => a.getAttribute('aria-rowindex') - b.getAttribute('aria-rowindex'))
      .map((r) =>
        [
          ...[...r.querySelectorAll('[role="gridcell"]')].slice(0, 11),
          r.querySelector('[data-column="companion"]'),
        ]
          .map((c) => c.textContent)
          .join(' | '),
      ),
  );

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('main canvas');
  await page.waitForFunction(() => window.__spaceGame !== undefined);

  const menu = page.getByRole('dialog', { name: 'Game menu' });
  const openBrowser = async () => {
    await store(page, (g) => g.view.getState().openMenu());
    await menu.getByRole('button', { name: 'System browser…' }).click();
  };
  const browser = page.getByRole('region', { name: 'System browser' });
  const count = async () => (await browser.getByRole('status').textContent())?.trim();
  const make = browser.getByRole('button', { name: 'Make systems' });

  // 1. A range made in the background. Within one task of the page after the first progress, a
  // button is clicked and answers; the job is still running then, so nothing waited for it.
  await openBrowser();
  await browser.getByLabel('How many').fill(String(COUNT));
  await page.evaluate(() => {
    const s = { gaps: [], running: false };
    window.__browserProbe = s;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      if (document.querySelector('progress[aria-label="Making systems"]')) {
        s.running = true;
        s.gaps.push(now - last);
      }
      last = now;
      s.timer = setTimeout(tick, 0);
    };
    tick();
  });
  const whileRunning = page.evaluate(async () => {
    const running = () => document.querySelector('progress[aria-label="Making systems"]');
    const prefix = () => document.querySelector('form[aria-label="Range of seeds"] input');
    const until = async (f) => {
      for (let k = 0; k < 5000 && !f(); k++) await new Promise((r) => setTimeout(r, 1));
    };
    await until(running);
    const before = prefix().value;
    document.querySelector('button[aria-label="Random start"]').click();
    await until(() => prefix().value !== before);
    return { changed: prefix().value !== before, running: running() !== null };
  });
  await make.click();
  const clicked = await whileRunning;
  await browser.getByRole('grid').waitFor({ timeout: 60_000 });
  const gap = await page.evaluate(() => {
    clearTimeout(window.__browserProbe.timer);
    return Math.max(0, ...window.__browserProbe.gaps);
  });
  check(
    clicked.changed && clicked.running,
    `1. while ${COUNT} systems are made, the dice button answers (${JSON.stringify(clicked)}; longest gap between the page's tasks ${gap.toFixed(0)} ms)`,
  );
  check((await count()) === `${COUNT} of ${COUNT}`, `1. all are listed ("${await count()}")`);
  await browser.getByLabel('Seeds start with').fill('seed-');

  // 2. The table's numbers are the command-line report's, for the same seeds.
  const expected = report(COUNT);
  const drawn = await drawnRows(page);
  const top = expected.slice(0, drawn.length).map(asShown);
  check(
    drawn.length > 10 && drawn.join('\n') === top.join('\n'),
    `2. the ${drawn.length} rows drawn are \`npm run systems\`'s (first: "${drawn[0]}", report: "${top[0]}")`,
  );

  // 2b. The Materials column (S16-28): each drawn row's text alternative names the report's grades.
  const alternatives = await page.evaluate(() =>
    [...document.querySelectorAll('[role="grid"] [role="row"][aria-selected]')]
      .sort((a, b) => a.getAttribute('aria-rowindex') - b.getAttribute('aria-rowindex'))
      .map((r) =>
        r.querySelector('[data-column="materials"] [role="img"]')?.getAttribute('aria-label'),
      ),
  );
  const wanted = expected.slice(0, alternatives.length).map(materialsShown);
  check(
    alternatives.length > 10 && alternatives.join('\n') === wanted.join('\n'),
    `2b. the Materials column names each row's materials as the report has them ("${alternatives[0]}")`,
  );

  // 3. Sorting: by planets, then reversed.
  const byPlanets = browser.getByRole('columnheader', { name: /^Planets/ }).getByRole('button');
  await byPlanets.click();
  await byPlanets.click();
  const most = Math.max(...expected.map((r) => Number(r.planets)));
  const sorted = (await drawnRows(page)).map((r) => Number(r.split(' | ')[6]));
  check(
    sorted[0] === most && sorted.every((n, i) => i === 0 || n <= sorted[i - 1]),
    `3. sorted by planets, most first: ${sorted.slice(0, 8).join(', ')}… (the most is ${most})`,
  );

  // 4. Filters: G stars with an impact moon and a giant, as many as the report has.
  for (const type of ['M', 'K', 'F']) {
    await browser
      .getByRole('group', { name: 'Star types' })
      .getByRole('button', { name: type, exact: true })
      .click();
  }
  await browser.getByLabel('Impact moon').check();
  await browser.getByLabel('At least this many giants').fill('1');
  const passing = expected.filter(
    (r) =>
      r.starType === 'G' &&
      Number(r.impactMoons) > 0 &&
      Number(r.gasGiants) + Number(r.iceGiants) >= 1,
  );
  const filtered = await count();
  check(
    passing.length > 0 && filtered === `${passing.length} of ${COUNT}`,
    `4. the filters leave "${filtered}" (the report has ${passing.length})`,
  );

  // 5. The detail pane, from the keyboard: the first row's system, with an impact moon.
  await browser.getByRole('grid').focus();
  await page.keyboard.press('Home');
  const seed = await page
    .locator('[role="row"][aria-selected="true"] [role="gridcell"]')
    .first()
    .textContent();
  const row = expected.find((r) => r.seed === seed);
  const pane = browser.getByRole('region', { name: `System ${row?.name}` });
  const detail = (await pane.textContent()) ?? '';
  check(
    detail.includes(`Planets (${row?.planets})`) &&
      detail.includes('Giant impact') &&
      detail.includes('Formed in a disk'),
    `5. ${seed} (${row?.name}) in full: its planets, and moons with their origins`,
  );
  // 5b. With the detail pane open, the table, its Materials column included, fits a 1 400 px
  // window without a sideways scroll (S14-37, S16-28).
  const width = await page.evaluate(() => {
    const grid = document.querySelector('[role="grid"]');
    return { window: window.innerWidth, client: grid.clientWidth, scroll: grid.scrollWidth };
  });
  check(
    width.window === 1400 && width.scroll <= width.client,
    `5b. beside the detail pane the table fits without a sideways scroll (${JSON.stringify(width)})`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-1-table.png') });

  // 6. Cancel stops a job, and the systems from before stay. Clicked within the page, since the
  // job may be over before a click from outside lands.
  await browser.getByLabel('How many').fill('1000');
  await make.click({ trial: true });
  const cancelled = await page.evaluate(async () => {
    const form = document.querySelector('form[aria-label="Range of seeds"]');
    const button = (name) =>
      [...form.querySelectorAll('button')].find((b) => b.textContent === name);
    button('Make systems').click();
    for (let k = 0; k < 2000 && !button('Cancel'); k++) await new Promise((r) => setTimeout(r, 1));
    const seen = button('Cancel') !== undefined;
    button('Cancel')?.click();
    await new Promise((r) => setTimeout(r, 500));
    return { seen, gone: !button('Cancel') && !form.querySelector('progress') };
  });
  // Long enough for the job to have finished, had it gone on.
  await sleep(4000);
  check(
    cancelled.seen && cancelled.gone && (await count()) === filtered,
    `6. Cancel stops the job (${JSON.stringify(cancelled)}) and keeps the systems ("${await count()}")`,
  );

  // 7. Open on the map asks first, since the sandbox has unsaved changes; refusing keeps the page.
  await store(page, (g) => g.world.getState().createFleet('Unsaved'));
  await pane.getByRole('button', { name: 'Open on the map' }).click();
  const question = pane.getByRole('group', { name: 'Confirm new game' });
  await question.waitFor();
  await page.screenshot({ path: resolve(outDir, 'systems-2-question.png') });
  const asked = await question.textContent();
  await question.getByRole('button', { name: 'Cancel' }).click();
  check(
    /Unsaved changes will be lost/.test(asked ?? '') && (await browser.isVisible()),
    `7. with unsaved changes it asks first ("${asked}"), and Cancel stays on the page`,
  );
  await pane.getByRole('button', { name: 'Open on the map' }).click();
  await question.getByRole('button', { name: 'Open', exact: true }).click();
  const opened = await until(
    () =>
      store(page, (g) => {
        const w = g.world.getState();
        if (w.scenario.params.kind !== 'generated') return null;
        const n = { moon: 0, asteroid: 0, comet: 0, 'dwarf-planet': 0, planet: 0 };
        const { bodies } = w.world.system;
        for (const b of Object.values(bodies)) if (b.class in n) n[b.class]++;
        // The first impact or disk moon there is, for the map and the inspector.
        const moon = Object.values(bodies).find((b) => b.class === 'moon' && b.major);
        const comet = Object.values(bodies).find((b) => b.class === 'comet');
        return { seed: w.scenario.params.seed, menu: g.view.getState().menu, n, moon, comet };
      }),
    15_000,
  );
  await sleep(1000);
  await freeze(page, true);
  check(
    opened?.seed === seed && !(await menu.isVisible()),
    `7. Open starts a game in ${opened?.seed} and closes the menu`,
  );
  const n = opened?.n ?? {};
  check(
    n.planet === Number(row.planets) &&
      n.moon === Number(row.moons) &&
      n.asteroid === Number(row.asteroids) &&
      n['dwarf-planet'] === Number(row.dwarfPlanets) &&
      n.comet === Number(row.comets),
    `7. the map's system has the row's numbers (${JSON.stringify(n)})`,
  );

  // 8. The System tab: a comet under its group, and a moon under its planet.
  await page.getByRole('tab', { name: 'System' }).click();
  const tree = page.getByRole('tree');
  await tree.locator('[data-group="comets"] > div').click();
  const comet = tree.getByText(opened.comet.name, { exact: true });
  await comet.scrollIntoViewIfNeeded();
  check(await comet.isVisible(), `8. ${opened.comet.name} is in the System tab`);
  await comet.click();
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  const inspector = page.locator('#inspector');
  await inspector.getByRole('heading', { name: opened.comet.name }).waitFor();
  const cometText = (await inspector.textContent()) ?? '';
  check(
    /Comet · minor/.test(cometText) && !/gravity0\.00 /.test(cometText),
    `8. its inspector: a minor body, its gravity not rounded to nothing (${cometText.match(/Surface gravity[\d.]+ m\/s²/)?.[0]})`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-3-comet.png') });

  await store(
    page,
    (g, id) => {
      g.view.getState().select({ kind: 'body', id });
      g.view.getState().focusOn({ kind: 'body', id });
    },
    opened.moon.parentId,
  );
  await until(
    async () => !(await page.evaluate(() => window.__spaceGame.camera())).animating,
    5000,
  );
  await sleep(500);
  const label = await until(
    () =>
      page.evaluate(
        (planet) =>
          window.__spaceGame
            .labels()
            .map((l) => l.id)
            .filter((id) => id.startsWith(`${planet}-m`))[0],
        opened.moon.parentId,
      ),
    5000,
  );
  check(label !== undefined, `8. at its planet, a moon is labelled on the map (${label})`);
  await page.screenshot({ path: resolve(outDir, 'systems-4-moons.png') });
  await store(
    page,
    (g, id) => {
      g.view.getState().select({ kind: 'body', id });
      g.view.getState().focusOn({ kind: 'body', id });
    },
    opened.moon.id,
  );
  await sleep(1500);
  const moonText = (await inspector.textContent()) ?? '';
  const moonRow = tree.getByText(opened.moon.name, { exact: true });
  check(await moonRow.isVisible(), `8. ${opened.moon.name} is in the System tab, under its planet`);
  check(
    moonText.includes(opened.moon.name) &&
      /Density\d\.\d\d g\/cm³/.test(moonText) &&
      /Direction(With|Against) the spin/.test(moonText),
    `8. ${opened.moon.name}'s inspector tells its density and direction`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-5-moon.png') });

  // 8b. Settings → Developer → Show generator history (S15-36, S15-37): the planet's World rows,
  // which everyone sees, and its History, closed at first, oldest first.
  await store(page, (g) => g.view.getState().openMenu());
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu.getByRole('checkbox', { name: 'Show generator history' }).check();
  await store(page, (g) => g.view.getState().closeMenu());
  await store(
    page,
    (g, id) => g.view.getState().select({ kind: 'body', id }),
    opened.moon.parentId,
  );
  const historyToggle = inspector.getByRole('button', { name: 'History', exact: true });
  await historyToggle.waitFor();
  const closedAtFirst = (await historyToggle.getAttribute('aria-expanded')) === 'false';
  await historyToggle.click();
  const historyList = inspector.getByRole('list', { name: /^History of / });
  await historyList.waitFor();
  await historyList.scrollIntoViewIfNeeded();
  const lines = await historyList.getByRole('listitem').allTextContents();
  const worldText = (await inspector.getByRole('region', { name: 'World' }).textContent()) ?? '';
  const physicalText =
    (await inspector.getByRole('region', { name: 'Physical' }).textContent()) ?? '';
  check(
    closedAtFirst &&
      lines.length >= 3 &&
      /^\d.*A core formed at/.test(lines[0]) &&
      /Slow changes up to the present day/.test(lines.at(-1)) &&
      /Surface.*Air.*Ocean/.test(worldText) &&
      // Its temperatures are Physical's since sprint 16c's step 10 (S16c-47).
      !/temperature/i.test(worldText) &&
      /(Surface temperature|Temperature at 1 bar)\d+ K/.test(physicalText) &&
      /Equilibrium temperature\d+ K/.test(physicalText),
    `8b. with the setting on, the planet's History reads ${lines.length} lines ("${lines[0]}" … "${lines.at(-1)?.slice(0, 60)}"), under its World rows, with its temperatures in Physical`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-6-history.png') });

  // 9. Back in the browser, everything is as it was left.
  await openBrowser();
  const back = {
    count: await count(),
    sort: await browser.getByRole('columnheader', { name: /^Planets/ }).getAttribute('aria-sort'),
    impact: await browser.getByLabel('Impact moon').isChecked(),
    pane: await pane.isVisible(),
  };
  check(
    back.count === filtered && back.sort === 'descending' && back.impact && back.pane,
    `9. coming back, the range, sort, filters and selection are kept (${JSON.stringify(back)})`,
  );

  // 10. 1 000 systems, scrolled from end to end by a mouse wheel's notches: few rows are drawn, and
  // the ones in view are there within a frame of every step. The map behind the menu isn't drawn
  // meanwhile: without a GPU its frames take most of the page's time, and the table is measured.
  await browser.getByRole('button', { name: 'Reset' }).click();
  await make.click();
  await until(async () => (await count()) === '1000 of 1000', 60_000);
  // Nor are the open system's maps made, in workers that would share the few cores with other files.
  await page.evaluate(() => window.__spaceGame.holdFill(true));
  const scroll = await page.evaluate(async () => {
    const NOTCH = 120;
    const grid = document.querySelector('[role="grid"]');
    const drawn = () =>
      [...grid.querySelectorAll('[role="row"][aria-selected]')].map((r) =>
        r.getBoundingClientRect(),
      );
    const filled = () => {
      const view = grid.getBoundingClientRect();
      const header = grid.querySelector('[role="columnheader"]').getBoundingClientRect();
      const rows = drawn();
      return (
        Math.min(...rows.map((r) => r.top)) <= header.bottom + 2 &&
        Math.max(...rows.map((r) => r.bottom)) >= view.top + grid.clientHeight - 2
      );
    };
    // A task of its own, without setTimeout's least wait.
    const nextTask = () =>
      new Promise((r) => {
        const c = new MessageChannel();
        c.port1.onmessage = () => r();
        c.port2.postMessage(0);
      });
    const { requestAnimationFrame } = window;
    const held = [];
    window.requestAnimationFrame = (f) => held.push(f);
    const times = [];
    let most = 0;
    let late = 0;
    grid.scrollTop = 0;
    const end = grid.scrollHeight - grid.clientHeight;
    while (grid.scrollTop < end - 1) {
      const t0 = performance.now();
      grid.scrollTop += NOTCH;
      grid.dispatchEvent(new Event('scroll'));
      do await nextTask();
      while (!filled() && performance.now() - t0 < 1000);
      if (!filled()) late++;
      times.push(performance.now() - t0);
      most = Math.max(most, drawn().length);
    }
    window.requestAnimationFrame = requestAnimationFrame;
    for (const f of held) requestAnimationFrame(f);
    times.sort((a, b) => a - b);
    const at = (q) => Math.round(times[Math.floor(q * (times.length - 1))] * 10) / 10;
    return { steps: times.length, most, late, median: at(0.5), p95: at(0.95), max: at(1) };
  });
  check(
    scroll.steps > 200 && scroll.most < 60 && scroll.late === 0 && scroll.median < 16,
    `10. 1000 rows scrolled in ${scroll.steps} steps, ms to the rows in view: median ${scroll.median}, p95 ${scroll.p95}, max ${scroll.max}; at most ${scroll.most} drawn, ${scroll.late} views left with a gap`,
  );

  await page.evaluate(() => window.__spaceGame.holdFill(false));

  // 11. Has a surface ocean (S15-39): as many as the report has; one opened, with a History.
  const all = report(1000);
  await browser.getByLabel('Has a surface ocean').check();
  const withOceans = all.filter((r) => Number(r.oceans) > 0);
  const oceanCount = await count();
  check(
    withOceans.length > 0 && oceanCount === `${withOceans.length} of 1000`,
    `11. "Has a surface ocean" leaves "${oceanCount}" (the report has ${withOceans.length})`,
  );
  await browser.getByRole('grid').focus();
  await page.keyboard.press('Home');
  const oceanSeed = await page
    .locator('[role="row"][aria-selected="true"] [role="gridcell"]')
    .first()
    .textContent();
  const oceanRow = all.find((r) => r.seed === oceanSeed);
  const oceanPane = browser.getByRole('region', { name: `System ${oceanRow?.name}` });
  const planetList = oceanPane.getByRole('list', { name: 'Planets' });
  const surfaces = (await planetList.textContent()) ?? '';
  const expander = planetList.locator('summary', { hasText: 'History' }).first();
  await expander.click();
  const planetHistory = oceanPane.getByRole('list', { name: /^History of / }).first();
  await planetHistory.waitFor();
  await planetHistory.scrollIntoViewIfNeeded();
  const planetLines = await planetHistory.getByRole('listitem').allTextContents();
  check(
    Number(oceanRow?.oceans) > 0 &&
      /(ocean world|continental) · /.test(surfaces) &&
      planetLines.length >= 3 &&
      /A core formed at/.test(planetLines[0]),
    `11. ${oceanSeed} has an ocean in its detail pane, and its first planet's History reads ${planetLines.length} lines`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-7-browser-history.png') });

  // 12. Has rich platinum (S16-29): as many as the report has; the first opened shows what it
  // holds and lacks, and its bodies' deposits a line each (S16-30).
  await browser.getByRole('button', { name: 'Reset' }).click();
  await browser.getByRole('combobox', { name: 'Has rich' }).selectOption('platinum-ore');
  const richPlatinum = all.filter((r) => r['platinum-ore'] === 'rich');
  const richCount = await count();
  check(
    richPlatinum.length > 0 && richCount === `${richPlatinum.length} of 1000`,
    `12. "Has rich platinum" leaves "${richCount}" (the report has ${richPlatinum.length})`,
  );
  await browser.getByRole('grid').focus();
  await page.keyboard.press('Home');
  const richSeed = await page
    .locator('[role="row"][aria-selected="true"] [role="gridcell"]')
    .first()
    .textContent();
  const richRow = all.find((r) => r.seed === richSeed);
  const richPane = browser.getByRole('region', { name: `System ${richRow?.name}` });
  const holds =
    (await richPane.locator('dl[aria-label="Materials"] dd').first().textContent()) ?? '';
  const depositLines = await richPane
    .getByRole('list', { name: /^Deposits of / })
    .getByRole('listitem')
    .allTextContents();
  check(
    /^rich .*platinum/.test(holds) &&
      depositLines.length > 0 &&
      depositLines.every((l) => / · .+ · .+ · .+ t, (small|medium|large|huge) · ./.test(l)),
    `12. ${richSeed} holds "${holds.slice(0, 60)}…", with ${depositLines.length} deposit lines ("${depositLines[0]}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-8-deposits.png') });

  // 13. Sprint 16b's filters (S16b-29): each leaves as many as the report has, and the first system
  // left, selected, tells of it in its diagram's words and its detail pane.
  const FILTERS = [
    {
      name: 'Binary',
      test: (r) => r.companionType !== '',
      diagram: /Companion star [MKGF] \(.+\), \d+ AU away$/,
      pane: /Companion star.* B.*Distance\d+ AU, e 0\.\d\d.*Stable orbitsout to [\d.]+ AU/,
      picture: 'systems-9-binary.png',
    },
    {
      name: 'Evolved star',
      test: (r) => r.starPhase !== 'main-sequence',
      // The one that swallowed the most, shown from the search below.
      pick: (rows) => rows.toSorted((p, q) => q.swallowed - p.swallowed)[0],
      diagram: /^The star is a red giant\..*Swallowed planets: [\d.]+ AU/,
      pane: /\(red giant\).*swollen into a red giant.*It swallowed \d+ planets/,
      picture: 'systems-10-red-giant.png',
    },
    {
      name: 'Bright rings',
      test: (r) => Number(r.brightRings) > 0,
      diagram: /bright rings/,
      pane: /Bright (ice|rock) rings, [\d.]+ to [\d.]+ planet radii/,
      picture: 'systems-11-rings.png',
    },
  ];
  for (const f of FILTERS) {
    await browser.getByRole('button', { name: 'Reset' }).click();
    await browser.getByRole('checkbox', { name: f.name }).check();
    const passing = all.filter(f.test);
    const left = await count();
    check(
      passing.length > 0 && left === `${passing.length} of 1000`,
      `13. "${f.name}" leaves "${left}" (the report has ${passing.length})`,
    );
    // A seed of three figures, as the search finds what starts with it: "seed-2" fills the list, which
    // draws only the rows in view.
    const picked = f.pick?.(passing) ?? passing.find((r) => /\d{3}$/.test(r.seed));
    await browser.getByLabel('Search').fill(picked.seed);
    const found = page.locator('[role="row"][aria-selected]', {
      has: page.getByText(picked.seed, { exact: true }),
    });
    await found.click();
    const words = await found.locator('[role="img"]').last().getAttribute('aria-label');
    const text =
      (await browser.getByRole('region', { name: `System ${picked.name}` }).textContent()) ?? '';
    check(
      f.diagram.test(words ?? '') && f.pane.test(text),
      `13. ${picked.seed} (${picked.name}) shows it in its diagram ("${words}") and in full`,
    );
    await page.screenshot({ path: resolve(outDir, f.picture) });
  }

  // 14. The shortlist: the picked systems as the rows, each with why it was picked in full, at the
  // size the layout is designed for.
  await browser.getByRole('button', { name: 'Reset' }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await browser.getByRole('button', { name: 'Shortlist' }).click();
  await until(async () => !(await count()).endsWith('of 1000'), 20_000);
  const shortlisted = await count();
  const [n14, all14] = shortlisted.split(' of ').map(Number);
  const picks = page.locator('[role="row"][aria-selected]');
  const reasons = new Set();
  for (let k = 0; k < (await picks.count()); k++) {
    await picks.nth(k).click();
    reasons.add(await browser.getByText(/^Shortlisted: .+\.$/).textContent());
  }
  check(
    n14 >= 15 && n14 === all14 && reasons.size === (await picks.count()),
    `14. Shortlist lists "${shortlisted}", each with its own reason ("${[...reasons][0]}")`,
  );
  await page.screenshot({ path: resolve(outDir, 'systems-12-shortlist.png') });

  // 15. The record after a load (S16e-7): a save doesn't hold it, so in a fresh page the job worker makes
  // it again from the seed, and the History reads as it did in the new game.
  const slot = await store(page, (g) => g.saves.getState().saveAs('Generated'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await store(page, (g) => g.saves.getState().refresh());
  const loaded = await store(page, (g, id) => g.saves.getState().load(id), slot.value);
  await store(
    page,
    (g, id) => g.view.getState().select({ kind: 'body', id }),
    opened.moon.parentId,
  );
  await page.locator('#inspector [role="tab"][data-tab="selection"]').click();
  const toggle = inspector.getByRole('button', { name: 'History', exact: true });
  await toggle.waitFor();
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  const again = inspector.getByRole('list', { name: /^History of / });
  await again.waitFor();
  const linesAgain = await again.getByRole('listitem').allTextContents();
  check(
    loaded.ok && linesAgain.join('\n') === lines.join('\n'),
    `15. after a save, a reload and a load, its History is the same ${linesAgain.length} lines`,
  );
}

smoke('Systems', run);
