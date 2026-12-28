// Statistics over many generated systems (S14-38), by the generator's own TypeScript, which
// Vite's module runner loads: `npm run systems -- --help`. The rows and numbers are the system
// browser's (S14-39).

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** More than the browser's limit, but still minutes at most. */
const MAX_COUNT = 100_000;

const HELP = `Statistics over many generated systems, or one CSV line for each.

  npm run systems -- [options]

  --count <n>      how many systems, 1 to ${MAX_COUNT} (default 1000)
  --from <n>       the first seed's number (default 1)
  --prefix <text>  what comes before the number in each seed (default "seed-")
  --csv            one line per system instead of the statistics; use "npm run -s systems"
                   to keep npm's own lines out of a file
  --together       the table of what is found together for all 15 materials, not only the
                   five graded concentrated ones, iron-nickel and light metals
  --detail         detailed body statistics instead: per system by quintiles (materials with
                   and without asteroids and comets, planets and moons of each kind, surface
                   and origin), per planet and per stepped moon (kinds, surfaces, traits,
                   processes, air, oceans, moons by origin and size), and the most common
                   planet and moon profiles, each beside the hand-classified Solar System
  --help           this text`;

function readArguments() {
  const { values } = parseArgs({
    options: {
      count: { type: 'string', default: '1000' },
      from: { type: 'string', default: '1' },
      prefix: { type: 'string', default: 'seed-' },
      csv: { type: 'boolean', default: false },
      together: { type: 'boolean', default: false },
      detail: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  const whole = (name) => {
    if (!/^\d+$/.test(values[name])) {
      throw new Error(`--${name} must be a whole number, got "${values[name]}"`);
    }
    return Number(values[name]);
  };
  return values.help
    ? { help: true }
    : {
        csv: values.csv,
        together: values.together,
        detail: values.detail,
        range: { prefix: values.prefix, from: whole('from'), count: whole('count') },
      };
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const load = async (path) =>
  (
    await runnerImport(resolve(root, path), {
      root,
      logLevel: 'error',
      configFile: false,
    })
  ).module;

async function run({ csv, together, detail, range }) {
  const stats = await load('src/generation/systems/stats.ts');
  const problem = stats.seedRangeProblem(range, MAX_COUNT);
  if (problem !== null) return fail(`${problem}\nSee "npm run systems -- --help".`);
  const seeds = stats.seedsOf(range);
  if (detail) return runDetail(seeds);
  let rows;
  try {
    rows = stats.systemRows(seeds);
  } catch (e) {
    // A system the generator can't make: the message names the seed.
    return fail(e.message);
  }
  if (csv) return console.log(stats.csvText(rows));
  console.log(`Seeds ${seeds[0]} to ${seeds.at(-1)}\n`);
  console.log(stats.reportText(stats.aggregateRows(rows), { allTogether: together }));
}

async function runDetail(seeds) {
  const details = await load('src/generation/systems/detailStats.ts');
  const { solarSystemRecord } = await load('src/generation/systems/solarReference.ts');
  let records;
  try {
    records = details.systemRecords(seeds);
  } catch (e) {
    return fail(e.message);
  }
  console.log(`Seeds ${seeds[0]} to ${seeds.at(-1)}\n`);
  console.log(
    details.detailText(
      details.detailStatistics(records),
      details.detailStatistics([solarSystemRecord()]),
    ),
  );
}

// A reader that stops early, such as `head`, is not an error.
process.stdout.on('error', (e) => {
  if (e.code !== 'EPIPE') throw e;
});

let args;
try {
  args = readArguments();
} catch (e) {
  fail(`${e.message}\nSee "npm run systems -- --help".`);
}
if (args?.help) console.log(HELP);
else if (args) await run(args);
