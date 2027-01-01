// Headless-browser checks of the disk cache of generated systems' maps and records (sprint 16e, steps 7 and 8;
// planning/sprint-16e.md, "The disk cache"), in the browser's own IndexedDB:
//
//   0. without storage buckets the cache is beside the saves; with them it is in a bucket that the browser may clear,
//      the old one is deleted, the saves are untouched, and the first save asks the browser to keep those (look 1);
//   1. two worlds seen close up have their maps made and written, with the system's record;
//   2. after a reload none of them is made again, and every layer and the picture drawn are the same;
//   3. a damaged map is deleted and made again, the same;
//   4. what another version of the game made is deleted when the page is loaded;
//   5. the last five systems opened are kept, and no more;
//   6. the background fill (step 8): a whole system's maps are made unasked, with the indicator saying how far along,
//      and after a reload none is made again and the indicator never shows; Low, another system and the sandbox end it;
//   7. a save that finds no room takes the maps', and is saved;
//   8. two tabs: one with a newer database gets it at once, and the older one goes on without;
//   9. and so does a browser without IndexedDB, or with a newer database than the game's; each says so once.
//
// All but 6 hold the fill back, so that the maps counted are those the view asked for.
//
//   node test/smoke/run.mjs cache

import { findSystem } from './find.mjs';
import { freeze, smoke, url } from './lib.mjs';

/** The database, as `src/app/store/surfaceDb.ts` names it. */
const DB = 'space-game-surfaces';
const BUCKET = 'space-game-maps';
/** `SYSTEMS_KEPT` in `src/app/store/surfaceCache.ts`. */
const KEPT = 5;

/** A system with bare cratered ground, and with ground under broken cloud. */
const { seed: SEED, found } = findSystem(
  'an airless cratered planet and one under broken cloud',
  ({ system }) => {
    const planets = Object.values(system.bodies).filter((b) => b.class === 'planet' && b.world);
    const rock = planets.find(
      (b) => b.world.surface === 'cratered' && b.world.atmosphere.main === 'none',
    )?.id;
    const cloudy = planets.find((b) => b.world.surface === 'continental')?.id;
    return rock && cloudy && [rock, cloudy];
  },
);

/** A system with few maps to make, and the smallest of its worlds. */
const {
  seed: SMALL,
  found: [smallest],
} = findSystem('a system with two to four worlds that wear maps', ({ system }) => {
  const worlds = Object.values(system.bodies).filter((b) => b.world);
  worlds.sort((a, b) => a.radius - b.radius);
  return worlds.length >= 2 && worlds.length <= 4 && [worlds[0].id];
});
const INDICATOR = '[role="progressbar"][aria-label="Making maps"]';

const until = (page, f, arg, timeout = 40_000) => page.waitForFunction(f, arg, { timeout });
const cacheState = (page) => page.evaluate(() => window.__spaceGame.surfaces().cache);

async function load(page, { fill = false } = {}) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await until(page, () => window.__spaceGame?.frame);
  // Before the system comes, so that its clock never runs and a world is always seen as it was.
  await freeze(page, true);
  if (!fill) await page.evaluate(() => window.__spaceGame.holdFill(true));
}
async function open(page, seed) {
  await page.evaluate((seed) => window.__spaceGame.generated(seed), seed);
  await until(
    page,
    (seed) => window.__spaceGame.world.getState().scenario.params.seed === seed,
    seed,
  );
}

/** Looks at a world close up until it wears its largest maps, and gives hashes of every layer it has and of the picture. */
async function look(page, id) {
  await page.evaluate((id) => {
    const view = window.__spaceGame.view.getState();
    for (const layer of ['orbits', 'belts']) view.setLayer(layer, false);
    view.setLayer('trajectories', 'none');
    view.select(null);
    view.focusOn({ kind: 'body', id });
  }, id);
  await until(page, () => !window.__spaceGame.camera().animating);
  for (let k = 0; k < 4; k++) {
    await page.evaluate(
      async ([id, first]) => {
        const g = window.__spaceGame;
        const { world, disc } = g.body(id);
        g.setCamera({
          yaw: Math.atan2(-world[1], -world[0]) + 0.9,
          pitch: 0.2,
          distance: first
            ? 10 * g.world.getState().world.system.bodies[id].radius
            : (g.camera().distance * disc) / 300,
        });
        for (let n = 0; n < 3; n++) await new Promise((r) => requestAnimationFrame(r));
      },
      [id, k === 0],
    );
  }
  await until(
    page,
    (id) => {
      const s = window.__spaceGame.surface(id);
      const { waiting, running } = window.__spaceGame.surfaces();
      return (
        s.level === 2 && (s.sky === null || s.clouds === 2) && waiting.length === 0 && !running
      );
    },
    id,
  );
  return page.evaluate(async (id) => {
    const { requestSurface } = await import('/src/app/store/surfaces.ts');
    const { surfaceInputOf } = await import('/src/model/surface/input.ts');
    const add = (h, bytes) => {
      for (let k = 0; k < bytes.length; k++) h = Math.imul(h ^ bytes[k], 0x01000193);
      return h;
    };
    const layers = {};
    const note = (name, x) => {
      if (ArrayBuffer.isView(x)) {
        const bytes = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
        layers[name] = `${x.constructor.name} ${x.length} ${add(0x811c9dc5, bytes) >>> 0}`;
      } else if (x && typeof x === 'object' && !Array.isArray(x)) {
        for (const [k, v] of Object.entries(x)) note(`${name}.${k}`, v);
      } else layers[name] = JSON.stringify(x);
    };
    const input = surfaceInputOf(window.__spaceGame.world.getState().world.system, id);
    // They are in memory, so these come at once, and nothing is made or read for them.
    for (const clouds of [false, true]) {
      requestSurface(input, 2, {
        clouds,
        size: () => 1,
        onReady: (map) => note(clouds ? 'clouds' : 'ground', map),
      })();
    }
    // The picture, when it has stopped changing: the moons in view get their maps later.
    const picture = () => add(0x811c9dc5, window.__spaceGame.picture(640).data);
    let was = picture();
    for (let same = 0, k = 0; same < 3; k++) {
      if (k > 200) throw new Error('the picture never settles');
      await new Promise((r) => setTimeout(r, 150));
      const now = picture();
      same = now === was ? same + 1 : 0;
      was = now;
    }
    return { layers, picture: was };
  }, id);
}
const lookAtAll = async (page) => {
  const seen = [];
  for (const id of found) seen.push(await look(page, id));
  return seen;
};

/** What the database holds, by way of a connection of the test's own; `change` may edit it first. */
const stored = (page, change = null, bucket = BUCKET) =>
  page.evaluate(
    async ([name, change, bucket]) => {
      const done = (r) =>
        new Promise((resolve, reject) => {
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      const from = bucket ? (await navigator.storageBuckets.open(bucket)).indexedDB : indexedDB;
      const db = await done(from.open(name));
      const tx = db.transaction(['systems', 'records', 'maps'], 'readwrite');
      const store = (s) => tx.objectStore(s);
      const all = await done(store('systems').getAll());
      if (change === 'version') {
        for (const s of all) await done(store('systems').put({ ...s, generator: 1 }, s.seed));
      }
      if (change === 'damage') {
        // Half of the colours of a largest map of ground are lost.
        const key = (await done(store('maps').getAllKeys())).find((k) => k.endsWith(':2'));
        const map = await done(store('maps').get(key));
        map.color.bytes = map.color.bytes.slice(0, map.color.bytes.length / 2);
        await done(store('maps').put(map, key));
      }
      const out = {
        systems: all.map((s) => s.seed).sort(),
        records: (await done(store('records').getAllKeys())).sort(),
        maps: await done(store('maps').count()),
        listed: all.reduce((n, s) => n + Object.keys(s.maps).length, 0),
        bytes: all.reduce((n, s) => n + Object.values(s.maps).reduce((a, b) => a + b, 0), 0),
      };
      db.close();
      return out;
    },
    [DB, change, bucket],
  );
/** …once it is as it should be, or as it is after some seconds. */
async function storedWhen(page, test, bucket = BUCKET) {
  let now = await stored(page, null, bucket);
  for (let k = 0; k < 50 && !test(now); k++) {
    await page.waitForTimeout(100);
    now = await stored(page, null, bucket);
  }
  return now;
}

/** The databases of the default storage and of the maps' bucket, and every save as it is stored. */
const places = (page) =>
  page.evaluate(async (bucket) => {
    const names = async (from) => (await from.databases()).map((d) => d.name).sort();
    const buckets = await navigator.storageBuckets.keys();
    const own = buckets.includes(bucket) && (await navigator.storageBuckets.open(bucket));
    const { useSaves } = await import('/src/app/store/saves.ts');
    await useSaves.getState().refresh();
    const saves = [];
    for (const { id, name } of useSaves.getState().list) {
      const file = await useSaves.getState().exportFile(id);
      saves.push([name, await file.value.text()]);
    }
    return {
      beside: await names(indexedDB),
      bucket: own ? await names(own.indexedDB) : null,
      saves,
      kept: { saves: await navigator.storage.persisted(), maps: own && (await own.persisted()) },
    };
  }, BUCKET);

/** A tab of its own, whose warnings are wanted. `before`: a script that its page runs first. */
async function tab(page, before) {
  const other = await page.context().newPage();
  const warnings = [];
  other.on('console', (m) => {
    if (m.type() === 'warning' && m.text().startsWith('Maps of generated')) warnings.push(m.text());
  });
  if (before) await other.addInitScript(before);
  return { other, warnings };
}

await smoke('cache', async (page, check) => {
  // 0. Where it is.
  {
    // Chrome says no by itself to a site it hardly knows, so yes is said for it here.
    const cdp = await page.context().browser().newBrowserCDPSession();
    const { browserContextIds } = await cdp.send('Target.getBrowserContexts');
    for (const browserContextId of browserContextIds) {
      await cdp.send('Browser.setPermission', {
        permission: { name: 'persistent-storage' },
        setting: 'granted',
        origin: new URL(url).origin,
        browserContextId,
      });
    }
    const { other, warnings } = await tab(page, () => {
      Object.defineProperty(navigator, 'storageBuckets', { value: undefined });
      // As if not granted before the first time it is asked for.
      window.asked = 0;
      const { persist, persisted } = StorageManager.prototype;
      StorageManager.prototype.persisted = async function () {
        return window.asked > 0 && persisted.call(this);
      };
      StorageManager.prototype.persist = function () {
        window.asked++;
        return persist.call(this);
      };
    });
    const asked = () => other.evaluate(() => window.asked);
    await load(other);
    await open(other, SMALL);
    await look(other, smallest);
    const beside = await storedWhen(other, (s) => s.maps >= 3 && s.records.length === 1, null);
    check(
      beside.maps >= 3 && beside.systems.join() === SMALL && warnings.length === 0,
      `0. without buckets the cache is beside the saves (${JSON.stringify(beside)})`,
    );
    const before = await asked();
    const save = (name) =>
      other.evaluate((name) => window.__spaceGame.saves.getState().saveAs(name), name);
    await save('Before the bucket');
    await until(other, () => window.asked > 0);
    await save('A second');
    await other.waitForTimeout(200);
    const files = await other.evaluate(async () => {
      const { list, exportFile } = window.__spaceGame.saves.getState();
      return Promise.all(
        list.map(async (m) => [m.name, await (await exportFile(m.id)).value.text()]),
      );
    });
    check(
      before === 0 && (await asked()) === 1,
      `0. the browser is asked to keep the saves at the first of them, once (${before}, ${await asked()})`,
    );
    await other.close();

    await load(page);
    let now = await places(page);
    for (let k = 0; k < 50 && now.beside.includes(DB); k++) {
      await page.waitForTimeout(100);
      now = await places(page);
    }
    check(
      now.beside.join() === 'space-game' && now.bucket?.join() === DB,
      `0. with buckets it is in its own, and the old one is gone (${now.beside}; ${now.bucket})`,
    );
    check(
      files.length === 2 && JSON.stringify(now.saves) === JSON.stringify(files),
      `0. the saves are untouched (${now.saves.map(([name]) => name)})`,
    );
    check(
      now.kept.saves === true && now.kept.maps === false,
      `0. the browser keeps the saves, and may clear the maps (${JSON.stringify(now.kept)})`,
    );
  }

  // 1. Made, and written.
  await load(page);
  await open(page, SEED);
  const first = await lookAtAll(page);
  const made = await cacheState(page);
  const kept = await storedWhen(page, (s) => s.maps === made.made);
  check(
    made.made >= 9 && made.read === 0 && made.off === null,
    `1. the maps of ${SEED}'s ${found.join(' and ')} are made (${JSON.stringify(made)})`,
  );
  check(
    kept.maps === made.made && kept.listed === kept.maps && kept.records.join() === SEED,
    `1. and written, with the record (${JSON.stringify(kept)})`,
  );

  // 2. After a reload.
  await load(page);
  await open(page, SEED);
  const second = await lookAtAll(page);
  const read = await cacheState(page);
  check(
    read.made === 0 && read.read >= 9,
    `2. after a reload none is made again (${JSON.stringify(read)})`,
  );
  found.forEach((id, k) => {
    check(
      JSON.stringify(second[k].layers) === JSON.stringify(first[k].layers),
      `2. ${id}'s largest maps are the same in every layer (${JSON.stringify(second[k].layers)}, ${JSON.stringify(first[k].layers)})`,
    );
    check(
      second[k].picture === first[k].picture,
      `2. ${id} is drawn the same, pixel for pixel (${second[k].picture}, ${first[k].picture})`,
    );
  });

  // 3. A damaged map.
  await load(page);
  await stored(page, 'damage');
  await open(page, SEED);
  const third = await lookAtAll(page);
  const mended = await cacheState(page);
  check(
    mended.made === 1 && JSON.stringify(third) === JSON.stringify(first),
    `3. a damaged map is made again, the same (${JSON.stringify(mended)})`,
  );
  const again = await storedWhen(page, (s) => s.maps === kept.maps);
  check(
    again.maps === kept.maps && again.bytes === kept.bytes,
    `3. and written again (${JSON.stringify(again)})`,
  );

  // 4. Another version's.
  await stored(page, 'version');
  await load(page);
  const emptied = await storedWhen(page, (s) => s.systems.length === 0);
  check(
    emptied.systems.length + emptied.records.length + emptied.maps === 0,
    `4. what another version made is gone once the page is loaded (${JSON.stringify(emptied)})`,
  );

  // 5. The limit.
  await open(page, SEED);
  await until(page, () => window.__spaceGame.surfaces().cache.seed);
  const others = Array.from({ length: KEPT }, (_, k) => `cache-${k + 1}`);
  for (const seed of others.slice(0, -1)) await open(page, seed);
  const five = await storedWhen(page, (s) => s.records.length === KEPT);
  check(
    five.systems.length === KEPT && five.systems.includes(SEED),
    `5. five systems are kept (${five.systems})`,
  );
  await open(page, others.at(-1));
  const sixth = await storedWhen(page, (s) => s.records.includes(others.at(-1)));
  check(
    sixth.systems.join() === others.join() && sixth.records.join() === others.join(),
    `5. and with a sixth, the one opened longest ago is gone (${sixth.systems})`,
  );

  // 6. The background fill.
  {
    await load(page, { fill: true });
    await open(page, SMALL);
    const { worlds, maps } = await until(
      page,
      () => window.__spaceGame.surfaces().fill.running && window.__spaceGame.surfaces().fill,
    ).then((h) => h.jsonValue());
    const said = await page.locator(INDICATOR).textContent();
    check(
      worlds.done === 0 && said === `Making maps: 0 of ${worlds.total} worlds`,
      `6. opened, ${SMALL}'s maps are being made, and the map says so (${said}, ${JSON.stringify(maps)})`,
    );
    const states = await page.evaluate(async () => {
      const states = [];
      for (;;) {
        const { fill } = window.__spaceGame.surfaces();
        const bar = document.querySelector('[role="progressbar"][aria-label="Making maps"]');
        states.push({ ...fill, text: bar?.textContent ?? null, now: +bar?.ariaValueNow });
        if (!fill.running) return states;
        await new Promise((r) => setTimeout(r, 50));
      }
    });
    const going = states.filter((s) => s.running);
    check(
      going.every((s, k) => k === 0 || s.share >= going[k - 1].share) &&
        going.some((s) => s.worlds.done > 0 && s.text.startsWith(`Making maps: ${s.worlds.done} `)),
      `6. it goes up to the end (${going.length} seen, the last ${JSON.stringify(going.at(-1))})`,
    );
    check((await page.locator(INDICATOR).count()) === 0, '6. and it is gone when all are made');
    const filled = await cacheState(page);
    const disk = (await stored(page)).systems.includes(SMALL);
    // What the view asked for meanwhile wasn't made twice.
    check(
      disk && filled.made === maps.total && filled.written === maps.total,
      `6. each once (${maps.total} maps, ${JSON.stringify(filled)})`,
    );
    const first = await look(page, smallest);
    check(
      (await cacheState(page)).made === maps.total,
      '6. a world seen close up after that has its maps from the disk',
    );

    await load(page, { fill: true });
    await page.evaluate((selector) => {
      window.shown = 0;
      new MutationObserver(
        () => (window.shown += document.querySelectorAll(selector).length),
      ).observe(document.body, { childList: true, subtree: true });
    }, INDICATOR);
    await open(page, SMALL);
    const second = await look(page, smallest);
    const again = await cacheState(page);
    const shown = await page.evaluate(() => window.shown);
    check(
      again.made === 0 && again.read >= 3 && shown === 0,
      `6. after a reload none is made, and the indicator never shows (${shown}, ${JSON.stringify(again)})`,
    );
    check(
      JSON.stringify(second) === JSON.stringify(first),
      `6. ${smallest}'s largest maps and its picture are the same (${second.picture}, ${first.picture})`,
    );

    // What ends it, and starts it again.
    const fill = () => page.evaluate(() => window.__spaceGame.surfaces().fill);
    const indicators = () => page.locator(INDICATOR).count();
    const detail = (d) =>
      page.evaluate(async (d) => {
        const { useSettings } = await import('/src/app/store/settings.ts');
        useSettings.getState().setGraphics('surfaceDetail', d);
      }, d);
    await open(page, SEED);
    await until(page, () => window.__spaceGame.surfaces().fill.maps.done >= 3);
    await detail('low');
    const low = { ...(await fill()), indicators: await indicators() };
    check(!low.running && low.indicators === 0, `6. Low ends it (${JSON.stringify(low)})`);
    await detail('medium');
    await until(page, () => window.__spaceGame.surfaces().fill.running);
    const back = await fill();
    check(
      back.maps.done >= 3 && (await indicators()) === 1,
      `6. and with Medium it goes on from there (${JSON.stringify(back)})`,
    );
    await open(page, SMALL);
    await page.waitForTimeout(500);
    const other = { ...(await fill()), indicators: await indicators() };
    check(
      !other.running && other.indicators === 0,
      `6. another system, all on disk, ends it (${JSON.stringify(other)})`,
    );
    await open(page, 'cache-fill');
    await until(page, () => window.__spaceGame.surfaces().fill.running);
    await page.evaluate(() => window.__spaceGame.saves.getState().newGame({ kind: 'sandbox' }));
    await page.waitForTimeout(500);
    const sandbox = { ...(await fill()), indicators: await indicators() };
    const { seed } = await cacheState(page);
    check(
      seed === null && !sandbox.running && sandbox.indicators === 0,
      `6. and the real Solar System has none (${JSON.stringify(sandbox)})`,
    );
  }

  // 7. No room for a save. The refusal is made up, once, as Chrome's own can't be had here: the quota that its tools set
  // isn't used for IndexedDB. What is behind it is real.
  {
    const { other, warnings } = await tab(page);
    await load(other);
    await open(other, SEED);
    await look(other, found[0]);
    const before = await storedWhen(other, (s) => s.maps >= 3);
    const { saved, list, refused } = await other.evaluate(async () => {
      const { put } = IDBObjectStore.prototype;
      let refused = 0;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name !== 'files' || refused > 0) return put.apply(this, args);
        refused++;
        throw new DOMException('no room', 'QuotaExceededError');
      };
      const saves = window.__spaceGame.saves.getState();
      const saved = await saves.saveAs('In a tight place');
      const list = window.__spaceGame.saves.getState().list.map((m) => m.name);
      return { saved, list, refused };
    });
    const after = await stored(other);
    check(
      refused === 1 && saved.ok && list.includes('In a tight place') && before.maps >= 3,
      `7. a save that finds no room is saved at the second try (${JSON.stringify({ saved, refused, list })})`,
    );
    check(
      after.maps + after.systems.length + after.records.length === 0 && warnings.length === 0,
      `7. in the place of the cached maps (${JSON.stringify({ before, after, warnings })})`,
    );
    await other.close();
  }

  // 8. A newer database, asked for by another tab.
  {
    const { other, warnings } = await tab(page);
    await load(other);
    await open(other, SEED);
    const took = await page.evaluate(
      async ([name, bucket]) => {
        const { indexedDB } = await navigator.storageBuckets.open(bucket);
        const t0 = performance.now();
        const r = indexedDB.open(name, 99);
        r.onblocked = () => {};
        const db = await new Promise((resolve, reject) => {
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        db.close();
        return performance.now() - t0;
      },
      [DB, BUCKET],
    );
    check(
      took < 5000,
      `8. a newer database is opened beside two open tabs (${took.toFixed(0)} ms)`,
    );
    await look(other, found[0]);
    const { made, off } = await cacheState(other);
    check(
      made >= 3 && off !== null && warnings.length === 1,
      `8. the older tab makes its maps, and says so once (${made} made, ${JSON.stringify(warnings)})`,
    );
    await other.close();
  }

  // …and where a tab doesn't give way, the game doesn't wait for it, nor hold up others later.
  const held = await page.evaluate(async () => {
    const { indexedSurfaceDb, mapsStorage } = await import('/src/app/store/surfaceDb.ts');
    const indexedDB = await mapsStorage();
    const opened = (version) =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open('cache-test', version);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    const stubborn = await opened(1);
    const why = await indexedSurfaceDb('cache-test', 2)
      .run(['systems'], 'readonly', (t) => t.all('systems'))
      .then(String, (e) => e.message);
    stubborn.close();
    const after = await Promise.race([
      opened(3).then((db) => (db.close(), db.version)),
      new Promise((r) => setTimeout(r, 5000, 'held up')),
    ]);
    indexedDB.deleteDatabase('cache-test');
    return { why, after };
  });
  check(
    held.why.includes('another tab') && held.after === 3,
    `8. a tab that holds the database is not waited for (${JSON.stringify(held)})`,
  );

  // 9. None to be had.
  const without = [
    ['a newer database on the disk', null],
    ['no IndexedDB', () => Object.defineProperty(window, 'indexedDB', { value: undefined })],
  ];
  for (const [what, before] of without) {
    const { other, warnings } = await tab(page, before);
    await load(other);
    check(warnings.length === 0, `9. ${what}: nothing is said in the sandbox`);
    await open(other, SEED);
    const seen = await look(other, found[0]);
    const { off } = await cacheState(other);
    check(
      JSON.stringify(seen) === JSON.stringify(first[0]) && off !== null && warnings.length === 1,
      `9. ${what}: the maps are made, the same, and it is said once (${JSON.stringify(warnings)})`,
    );
    await other.close();
  }
});
