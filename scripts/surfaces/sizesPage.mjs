// The page of `sizes.mjs`: queues a system's maps as the background fill will (S16e-3) over a pool of workers,
// and writes what they pack to IndexedDB. Driven through `window.sizes`.

import { J2000_JD } from '../../src/foundation/math/time.ts';
import { generateSystem } from '../../src/generation/systems/generate.ts';
import { skyOf } from '../../src/model/surface/clouds.ts';
import { surfaceInputOf } from '../../src/model/surface/input.ts';
import { familyOf } from '../../src/model/surface/layers.ts';

/** A system's drawn worlds, the largest first. */
function worldsOf(seed) {
  const { system, record } = generateSystem({ seed, epochJd: J2000_JD });
  const worlds = Object.keys(system.bodies)
    .map((id) => surfaceInputOf(system, id))
    .filter((i) => i && familyOf(i.world))
    .sort((a, b) => b.radius - a.radius);
  return { worlds, record: JSON.stringify(record).length };
}

/** Its maps in the fill's order: each level for all the worlds before the next, ground then clouds. */
function jobsOf(target, levels) {
  const [seed, only] = target.split('/');
  const worlds = worldsOf(seed).worlds.filter((w) => !only || w.id === only);
  return levels.flatMap((level) =>
    worlds.flatMap((input) =>
      [false, ...(skyOf(input) ? [true] : [])].map((clouds) => ({
        input,
        level,
        ...(clouds && { clouds }),
      })),
    ),
  );
}

const openDb = () =>
  new Promise((resolve, reject) => {
    const asked = indexedDB.open('sizes', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('maps');
    asked.onsuccess = () => resolve(asked.result);
    asked.onerror = () => reject(asked.error);
  });
/** One transaction over the maps, done when it is on disk. */
const over = (db, mode, work) =>
  new Promise((resolve, reject) => {
    const t = db.transaction('maps', mode);
    const asked = work(t.objectStore('maps'));
    t.oncomplete = () => resolve(asked.result);
    t.onerror = () => reject(t.error);
  });

/** Makes the maps of `targets` with so many workers. In the mode `fill` they are packed the best way and kept. */
async function run({ targets, levels, workers, mode }) {
  const jobs = targets.flatMap((t) => jobsOf(t, levels).map((args) => ({ target: t, args })));
  const db = mode === 'fill' ? await openDb() : null;
  if (db) await over(db, 'readwrite', (s) => s.clear());
  const maps = [];
  const writes = [];
  const t0 = performance.now();
  let writeMs = 0;
  const serve = async () => {
    const worker = new Worker(new URL('./sizesWorker.mjs', import.meta.url), { type: 'module' });
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { target, args } = job;
      window.sizes.level = args.level;
      const { packed, ...made } = await new Promise((resolve, reject) => {
        worker.onmessage = (e) => resolve(e.data);
        worker.onerror = (e) => reject(new Error(e.message));
        worker.postMessage({ args, mode });
      });
      if (made.error) throw new Error(`${target} ${args.input.id}: ${made.error}`);
      if (db) {
        const start = performance.now();
        const key = `${args.input.id}:${args.level}:${args.clouds ? 'clouds' : 'ground'}`;
        writes.push(
          over(db, 'readwrite', (s) => s.put(packed, key)).then(
            () => (writeMs += performance.now() - start),
          ),
        );
      }
      maps.push({
        target,
        id: args.input.id,
        surface: args.input.world.surface,
        level: args.level,
        clouds: !!args.clouds,
        at: performance.now() - t0,
        ...made,
      });
    }
    worker.terminate();
  };
  await Promise.all(Array.from({ length: workers }, serve));
  await Promise.all(writes);
  const ms = performance.now() - t0;
  let readMs = null;
  if (db) {
    const start = performance.now();
    for (const key of await over(db, 'readonly', (s) => s.getAllKeys())) {
      await over(db, 'readonly', (s) => s.get(key));
    }
    readMs = performance.now() - start;
    db.close();
  }
  return { ms, maps, writeMs, readMs };
}

window.sizes = { run, worlds: (seed) => worldsOf(seed), level: null };
