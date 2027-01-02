// Runs the smoke files (`npm run smoke`): one Vite server for all of them, and the files as child
// processes, several at a time, then the SOLO files one at a time. Each file's output is printed
// whole when it finishes, so the lines of files running together don't interleave. Exits
// non-zero if any file fails.
//
//   node test/smoke/run.mjs              all the files in FILES
//   node test/smoke/run.mjs map ships    only those (`sensors` is all the parts of the sensors view's: sensors-shell and so on)
//
// Environment (besides lib.mjs's):
//   SMOKE_JOBS  how many files run at once (default: 4, or 1 with SwiftShader, whose rendering
//               already uses every core)
//
// perf.mjs is not in FILES: its frame-time report wants the machine to itself (`npm run
// smoke:perf`). screens.mjs is not either: it checks nothing.

import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { root, startServer, useGpu } from './lib.mjs';

const FILES = [
  'shell',
  'map',
  'ships',
  'maneuvers',
  'timeline',
  'usability',
  'fleets',
  'planning',
  'textures',
  'transfers',
  'rendezvous',
  'burns',
  'sidebar',
  'sensors-shell',
  'sensors-picture',
  'sensors-points',
  'sensors-eye',
  'sensors-heat',
  'sensors-smear',
  'sensors-edge',
  'sensors-pixels',
  'sensors-auto',
  'sensors-stack',
  'sensors-shadows',
  'generated',
  'systems',
  'surfaces',
  'cache',
  'shaders',
  'saves',
];

/**
 * Files with checks on wall-clock time, which fail when other files load the machine: transfers
 * (the porkchop's longest frame gap) and saves (a day's warp-to arriving within 30 s). They run
 * after the others, alone.
 */
const SOLO = new Set(['transfers', 'saves']);

const files =
  process.argv.length > 2
    ? process.argv
        .slice(2)
        .flatMap((name) => (name === 'sensors' ? FILES.filter((f) => f.startsWith(name)) : name))
    : FILES;
const jobs = Number(
  process.env.SMOKE_JOBS ?? (useGpu ? Math.min(4, Math.max(1, availableParallelism() / 2)) : 1),
);

/** Runs one file against the shared server; resolves to its exit code, output and duration. */
function runFile(name) {
  const start = Date.now();
  return new Promise((done) => {
    const child = spawn(process.execPath, [resolve(root, `test/smoke/${name}.mjs`)], {
      cwd: root,
      env: { ...process.env, SMOKE_SERVER: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => done({ name, code, output, seconds: (Date.now() - start) / 1000 }));
  });
}

const t0 = Date.now();
console.log(
  `Smoke: ${files.length} file(s), ${jobs} at a time, ${useGpu ? 'GPU' : 'SwiftShader'} rendering`,
);
const server = await startServer();
const failed = [];
try {
  const report = (r) => {
    process.stdout.write(`${r.output.trimEnd()}\n  (${r.name}.mjs, ${r.seconds.toFixed(1)} s)\n`);
    if (r.code !== 0) failed.push(r.name);
  };
  const queue = files.filter((f) => !SOLO.has(f));
  const worker = async () => {
    while (queue.length > 0) report(await runFile(queue.shift()));
  };
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, worker));
  for (const f of files.filter((f) => SOLO.has(f))) report(await runFile(f));
} finally {
  server.kill();
}

const total = ((Date.now() - t0) / 1000).toFixed(1);
console.log(
  failed.length === 0
    ? `\nSmoke: all ${files.length} file(s) passed in ${total} s.`
    : `\nSmoke: ${failed.length} file(s) failed in ${total} s: ${failed.join(', ')}.`,
);
process.exitCode = failed.length === 0 ? 0 : 1;
