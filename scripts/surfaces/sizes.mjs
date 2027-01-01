// What a generated system's maps weigh, by each way of packing them, and how long a system takes to fill with
// so many workers, in Chrome, by the game's own code (sprint 16e, step 6; planning/notes/16e-sizes.md):
// `node scripts/surfaces/sizes.mjs --help`. By hand, and with nothing else running. Changes nothing.

import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { launchBrowser, root } from '../../test/smoke/lib.mjs';

const HELP = `The sizes of generated worlds' maps, and the time to fill a system with them.

  node scripts/surfaces/sizes.mjs <seed | seed/body …> [options]

  --mode <m>      sizes: every layer by every way of packing, each checked for an exact way back
                  fill: every map made, packed the chosen way and written to IndexedDB (the default)
  --workers <n>   how many at once (default 1). Times of packing mean little with more than 1
  --levels <l>    which maps (default 0,1,2)
  --out <file>    the whole result as JSON
  --help          this text

In the mode fill, each system is filled alone, in a browser of its own, with its memory watched.`;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: 'string', default: 'fill' },
    workers: { type: 'string', default: '1' },
    levels: { type: 'string', default: '0,1,2' },
    out: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
});
if (opt.help || positionals.length === 0) {
  console.log(HELP);
  process.exit(0);
}
if (!['sizes', 'fill'].includes(opt.mode)) throw new Error('--mode must be sizes or fill');
const workers = Number(opt.workers);
const levels = opt.levels.split(',').map(Number);

const MB = 1e6;
const mb = (bytes, digits = 2) => (bytes / MB).toFixed(digits);

/** The page and its worker, built as the game is, served from memory of a folder of their own. */
const dist = mkdtempSync(join(tmpdir(), 'sizes-'));
process.on('exit', () => rmSync(dist, { recursive: true, force: true }));
await build({
  root,
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  worker: { format: 'es' },
  build: {
    outDir: dist,
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(root, 'scripts/surfaces/sizesPage.mjs'),
      output: { entryFileNames: 'page.js' },
    },
  },
});
const TYPES = { '.js': 'text/javascript', '.html': 'text/html' };
const server = createServer(({ url }, res) => {
  const name = url.slice(1);
  try {
    const body = name
      ? readFileSync(join(dist, name))
      : '<script type="module" src="/page.js"></script>';
    res.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'text/html' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, 'localhost', r));

/** Bytes resident in the page's process, which holds its workers too: the largest renderer below ours. */
function residentBytes() {
  const processes = readdirSync('/proc')
    .filter((p) => /^\d+$/.test(p))
    .flatMap((pid) => {
      try {
        const status = readFileSync(`/proc/${pid}/status`, 'utf8');
        const parent = /PPid:\s+(\d+)/.exec(status)[1];
        const rss = Number(/VmRSS:\s+(\d+)/.exec(status)?.[1] ?? 0) * 1024;
        const line = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
        return [{ pid, parent, rss, renderer: line.includes('--type=renderer') }];
      } catch {
        return [];
      }
    });
  const byPid = new Map(processes.map((p) => [p.pid, p]));
  const ours = (p) => p && (p.pid === String(process.pid) || ours(byPid.get(p.parent)));
  return Math.max(0, ...processes.filter((p) => p.renderer && ours(p)).map((p) => p.rss));
}

async function measure(targets) {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e));
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.sizes);
    const idle = residentBytes();
    const peak = {};
    let over = false;
    const watch = (async () => {
      while (!over) {
        const level = await page.evaluate(() => window.sizes.level);
        peak[level] = Math.max(peak[level] ?? 0, residentBytes());
        await new Promise((r) => setTimeout(r, 200));
      }
    })();
    const result = await page
      .evaluate((a) => window.sizes.run(a), { targets, levels, workers, mode: opt.mode })
      .finally(() => (over = true));
    await watch;
    return { targets, workers, idle, peak, ...result };
  } finally {
    await browser.close();
  }
}

const sum = (xs, of) => xs.reduce((s, x) => s + of(x), 0);
const groupBy = (xs, of) => {
  const groups = new Map();
  for (const x of xs) groups.set(of(x), [...(groups.get(of(x)) ?? []), x]);
  return [...groups];
};

function printSizes({ maps }) {
  const layers = maps.flatMap((m) => m.layers.map((l) => ({ ...l, level: m.level })));
  for (const [level, here] of groupBy(layers, (l) => l.level)) {
    console.log(`\nLevel ${level}: MB, and ms to pack and unpack, over all its maps`);
    for (const [name, rows] of groupBy(here, (l) => l.name)) {
      console.log(`  ${name} (${rows.length}): raw ${mb(sum(rows, (r) => r.raw))}`);
      const ways = groupBy(
        rows.flatMap((r) => r.ways),
        (w) => w.way,
      );
      for (const [way, tries] of ways) {
        const [pack, unpack] = ['packMs', 'unpackMs'].map((k) =>
          sum(tries, (t) => t[k]).toFixed(0),
        );
        const wrong = tries.filter((t) => !t.exact).length;
        console.log(
          `    ${way.padEnd(20)} ${mb(sum(tries, (t) => t.bytes)).padStart(8)} ${pack.padStart(7)} ${unpack.padStart(6)}${wrong ? `  NOT EXACT: ${wrong}` : ''}`,
        );
      }
    }
  }
}

function printFill({ targets, maps, ms, writeMs, readMs, idle, peak }) {
  console.log(
    `\n${targets[0]}, ${workers} worker(s): ${(ms / 1000).toFixed(1)} s, ${maps.length} maps; writing ${writeMs.toFixed(0)} ms, reading back ${readMs.toFixed(0)} ms`,
  );
  for (const [level, here] of groupBy(maps, (m) => m.level)) {
    const layers = here.flatMap((m) => m.layers);
    console.log(
      `  level ${level}: ${here.length} maps, done at ${(Math.max(...here.map((m) => m.at)) / 1000).toFixed(1)} s; making ${(sum(here, (m) => m.ms) / 1000).toFixed(1)} s, packing ${(sum(layers, (l) => l.packMs) / 1000).toFixed(1)} s; ${mb(
        sum(layers, (l) => l.raw),
        1,
      )} MB raw, ${mb(
        sum(layers, (l) => l.bytes),
        1,
      )} packed; memory at most ${mb(peak[level] ?? 0, 0)} MB (${mb(idle, 0)} idle)`,
    );
  }
}

const results = [];
if (opt.mode === 'sizes') {
  results.push(await measure(positionals));
  printSizes(results[0]);
} else {
  for (const target of positionals) {
    results.push(await measure([target]));
    printFill(results.at(-1));
  }
}
if (opt.out) writeFileSync(opt.out, JSON.stringify(results));
server.close();
