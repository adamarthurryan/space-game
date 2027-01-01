// Shared helpers for the headless-browser smoke checks (shell.mjs, map.mjs): the Vite server,
// the browser, PASS/FAIL reporting, and the console and network watch.
//
// Environment:
//   SMOKE_PORT   dev server port (default 5199)
//   SMOKE_SERVER set to 1 when a server is already running on SMOKE_PORT (run.mjs sets it): the
//                file then neither starts nor stops one
//   SMOKE_GPU    1 to render with the GPU, 0 with SwiftShader (default: the GPU if
//                /dev/dri/renderD128 exists)
//   CHROME_PATH  browser executable (default: the installed Google Chrome)
//   SMOKE_VERBOSE set to 1 to print a PASS line for every check (by default only FAIL lines and
//                a one-line summary per file, to keep agents' context small)

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const outDir = resolve(root, 'test/smoke/out');
const port = Number(process.env.SMOKE_PORT ?? 5199);
export const url = `http://localhost:${port}/`;

/**
 * Console messages that come from the test harness, not the app. SwiftShader's GL driver warns
 * of a "GPU stall due to ReadPixels" when Playwright screenshots a WebGL canvas, and when the sensors view
 * reads its small copies back (sprint 16e), which is meant. Anything else, including other driver messages, still fails
 * the check.
 */
const HARNESS_NOISE = [
  /GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels/,
];

/** Starts Vite directly (not through npm, so that killing it stops the server). */
export async function startServer() {
  const viteBin = resolve(root, 'node_modules/vite/bin/vite.js');
  // --force rebuilds Vite's dependency cache, so a stale cache can't hide a dependency change.
  // --bypass-lock lets the smoke test run beside a developer's `npm run dev` (its own port).
  const server = spawn(
    process.execPath,
    [viteBin, '--port', String(port), '--strictPort', '--force', '--bypass-lock'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let output = '';
  server.stdout.on('data', (d) => (output += d));
  server.stderr.on('data', (d) => (output += d));

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${output}`);
    try {
      if ((await fetch(url)).ok) return server;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  server.kill();
  throw new Error(`Vite did not respond on ${url} within 30 s:\n${output}`);
}

/**
 * Whether the browser renders with the machine's GPU (ANGLE's OpenGL backend) rather than
 * SwiftShader. SwiftShader renders the map at a few frames a second, which makes the checks slow
 * and their timings flaky; it stays the fallback where there is no GPU (CI, cloud sessions).
 */
export const useGpu = process.env.SMOKE_GPU
  ? process.env.SMOKE_GPU === '1'
  : existsSync('/dev/dri/renderD128');

/** Headless Chrome with the GPU's WebGL, or SwiftShader's (see useGpu). */
export async function launchBrowser(gpu = useGpu) {
  const args = gpu
    ? ['--no-sandbox', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const executablePath = process.env.CHROME_PATH;
  return chromium.launch(executablePath ? { executablePath, args } : { channel: 'chrome', args });
}

/**
 * Runs one smoke file: starts the server and the browser, calls `run(page, check)`, then checks
 * that the console showed no errors or warnings and no request failed. Prints a FAIL line per
 * failed check (a PASS line too with SMOKE_VERBOSE=1), a summary line, and sets the exit code.
 */
export async function smoke(name, run) {
  const verbose = process.env.SMOKE_VERBOSE === '1';
  const failures = [];
  let passed = 0;
  const check = (ok, what) => {
    if (ok) passed++;
    else failures.push(what);
    if (verbose || !ok) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${what}`);
    return ok;
  };

  mkdirSync(outDir, { recursive: true });
  const server = process.env.SMOKE_SERVER === '1' ? null : await startServer();
  let browser;
  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ viewport: { width: 1400, height: 800 } });
    const problems = [];
    context.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
    context.on('response', (r) => {
      if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() !== 'error' && msg.type() !== 'warning') return;
      if (HARNESS_NOISE.some((re) => re.test(msg.text()))) return;
      problems.push(`console ${msg.type()}: ${msg.text()}`);
    });
    page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));

    await run(page, check);

    check(problems.length === 0, 'no console errors, warnings or failed requests');
    for (const p of problems) console.log(`      ${p}`);
  } catch (e) {
    check(false, `smoke run completed (${e instanceof Error ? e.message : String(e)})`);
  } finally {
    await browser?.close();
    server?.kill();
  }

  console.log(
    failures.length === 0
      ? `${name}: ${passed} checks passed.`
      : `${name}: ${failures.length} of ${passed + failures.length} check(s) failed.`,
  );
  process.exitCode = failures.length === 0 ? 0 : 1;
}

/**
 * Stops (true) or restarts (false) the clock stage through the debug handle, without the game
 * menu (S10-1 in planning/archive/sprint-10.md): the smoke tests' stand-in for the old pause. 'on-drop'
 * freezes it at the next drop to ×1.
 */
export const freeze = (page, on) => page.evaluate((o) => window.__spaceGame.freeze(o), on);

/**
 * Runs until the warp drops to ×1 (an event, an alarm or a warp-to's arrival, S10-2) and freezes
 * the clock there, so t is the drop's time exactly. Sets the warp index first unless it is null
 * (a warp-to in progress would be cancelled). Returns `{ reason, t, clock }`, or null on timeout
 * (left running).
 */
export async function warpUntilDrop(page, warpIndex, timeoutMs = 15_000) {
  await page.evaluate((i) => {
    const g = window.__spaceGame;
    g.freeze('on-drop');
    if (i !== null) g.world.getState().setWarpIndex(i);
  }, warpIndex);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const r = await page.evaluate(() => {
      const g = window.__spaceGame;
      return g.frozen() === true ? { ...g.lastDrop(), clock: g.clock() } : null;
    });
    if (r) return r;
    await new Promise((res) => setTimeout(res, 30));
  }
  return null;
}
