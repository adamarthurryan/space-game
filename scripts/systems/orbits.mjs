// Whether generated systems hold together: their planets' orbits run forward in time with every
// planet pulling on every other, `npm run orbits -- --help`. The systems come from the generator's own
// TypeScript, which Vite's module runner loads. Not part of `npm test`: a run takes minutes.
//
// The method is Wisdom and Holman's (1991, Astron. J. 102, 1528), in the democratic heliocentric
// coordinates of Duncan, Levison and Lee (1998, Astron. J. 116, 2067): each planet goes round the star
// on its exact ellipse, and between steps the planets pull on each other. It is exact in the long run
// while no two planets come close, and a close approach is where a run ends anyway.

import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const AU_KM = 149_597_870.7;
const YEAR_S = 365.25 * 86_400;
const MAX_COUNT = 10_000;
/** Steps in the shortest passage of a periapsis: 2π / n × (1 − e)^1.5 over this. */
const STEPS_PER_ORBIT = 20;
/** A run is checked for its orbits' size and shape every this many steps. */
const CHECK_EVERY = 1000;
/** An orbit whose size has changed by more than this share has come apart. */
const MOVED = 0.2;

const HELP = `Runs the planets of generated systems forward, each pulling on the others, and says which
systems came apart.

  npm run orbits -- [seed ...] [options]

  seed ...         the systems to run; or a range:
  --count <n>      how many systems, 1 to ${MAX_COUNT} (default 30, if no seed is given)
  --from <n>       the first seed's number (default 1)
  --prefix <text>  what comes before the number in each seed (default "seed-")
  --orbits <n>     how long, in orbits of the innermost planet run (default 100000)
  --years <n>      how long, in years, instead
  --inner <au>     leave out planets nearer the star than this, to run the outer ones for longer
                   (default 0; systems with fewer than two planets left are skipped)
  --jobs <n>       processes at a time (default 3, or as many as the machine has)
  --failed         one line only for the systems that came apart
  --no-real        leave out the real Solar System, run first as a control
  --help           this text

A system came apart when two planets came within their mutual Hill radius of each other, or an
orbit's size changed by over ${MOVED * 100}%, or a planet left the star. Each line gives the planets' largest
eccentricities, inner first. The planets start as they are on the map today, round the star as it is
now; moons, small bodies, a companion star, relativity and tides are left out. A run of 100 000 orbits
of nine planets takes a few seconds, and a million orbits is "long" here but under a thousandth
of a real system's life: what holds may still come apart later.`;

// ---- The integrator (in a worker) --------------------------------------------------------------

/** Runs `planets` (mu km³/s², orbit in km and rad) round `mu` for `seconds`, or `orbits` innermost ones. */
function integrate({ mu, planets, orbits, years }) {
  const n = planets.length;
  const m = Float64Array.from(planets, (p) => p.mu);
  const a0 = Float64Array.from(planets, (p) => p.orbit.a);
  const x = new Float64Array(3 * n);
  const v = new Float64Array(3 * n);
  let shortest = Infinity;
  let innermost = Infinity;
  for (let i = 0; i < n; i++) {
    const { a, e, i: inc, lan, argp, meanAnomaly } = planets[i].orbit;
    let E = meanAnomaly;
    for (let k = 0; k < 50; k++) E -= (E - e * Math.sin(E) - meanAnomaly) / (1 - e * Math.cos(E));
    const rate = Math.sqrt((mu + m[i]) / a ** 3);
    const b = Math.sqrt(1 - e * e);
    const [X, Y] = [a * (Math.cos(E) - e), a * b * Math.sin(E)];
    const speed = (rate * a) / (1 - e * Math.cos(E));
    const [VX, VY] = [-speed * Math.sin(E), speed * b * Math.cos(E)];
    const [cO, sO, cw, sw] = [Math.cos(lan), Math.sin(lan), Math.cos(argp), Math.sin(argp)];
    const [ci, si] = [Math.cos(inc), Math.sin(inc)];
    const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
    const Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
    for (let k = 0; k < 3; k++) {
      x[3 * i + k] = X * P[k] + Y * Q[k];
      v[3 * i + k] = VX * P[k] + VY * Q[k];
    }
    const period = (2 * Math.PI) / rate;
    innermost = Math.min(innermost, period);
    shortest = Math.min(shortest, period * (1 - e) ** 1.5);
  }
  // Speeds are from the centre of mass, places from the star.
  let total = mu;
  for (let i = 0; i < n; i++) total += m[i];
  for (let k = 0; k < 3; k++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += m[i] * v[3 * i + k];
    for (let i = 0; i < n; i++) v[3 * i + k] -= sum / total;
  }
  const hill2 = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      hill2[i * n + j] = (((a0[i] + a0[j]) / 2) * Math.cbrt((m[i] + m[j]) / (3 * mu))) ** 2;
    }
  }

  const h = shortest / STEPS_PER_ORBIT;
  const steps = Math.ceil((years !== undefined ? years * YEAR_S : orbits * innermost) / h);
  const largest = new Float64Array(n);
  let why = null;

  const kick = (dt) => {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = x[3 * j] - x[3 * i];
        const dy = x[3 * j + 1] - x[3 * i + 1];
        const dz = x[3 * j + 2] - x[3 * i + 2];
        const r2 = dx * dx + dy * dy + dz * dz;
        if (r2 < hill2[i * n + j]) why ??= { how: 'met', planets: [i, j] };
        const q = dt / (r2 * Math.sqrt(r2));
        const qi = m[j] * q;
        const qj = m[i] * q;
        v[3 * i] += qi * dx;
        v[3 * i + 1] += qi * dy;
        v[3 * i + 2] += qi * dz;
        v[3 * j] -= qj * dx;
        v[3 * j + 1] -= qj * dy;
        v[3 * j + 2] -= qj * dz;
      }
    }
  };
  /** The star's own motion. */
  const jump = (dt) => {
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let i = 0; i < n; i++) {
      px += m[i] * v[3 * i];
      py += m[i] * v[3 * i + 1];
      pz += m[i] * v[3 * i + 2];
    }
    const q = dt / mu;
    for (let i = 0; i < n; i++) {
      x[3 * i] += px * q;
      x[3 * i + 1] += py * q;
      x[3 * i + 2] += pz * q;
    }
  };
  /** Each planet along its ellipse, by Gauss's f and g functions. */
  const drift = (dt) => {
    for (let i = 0; i < 3 * n; i += 3) {
      const x0 = x[i];
      const y0 = x[i + 1];
      const z0 = x[i + 2];
      const vx = v[i];
      const vy = v[i + 1];
      const vz = v[i + 2];
      const r0 = Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0);
      const inverse = 2 / r0 - (vx * vx + vy * vy + vz * vz) / mu;
      if (!(inverse > 0)) {
        why ??= { how: 'left', planets: [i / 3] };
        return;
      }
      const a = 1 / inverse;
      const rate = Math.sqrt(mu * inverse) * inverse;
      const ec = 1 - r0 * inverse;
      const es = (x0 * vx + y0 * vy + z0 * vz) / (rate * a * a);
      const dM = rate * dt;
      // A first guess good to the square of e, and Newton's method from it.
      let E = dM + ec * Math.sin(dM) - es * (1 - Math.cos(dM));
      for (let k = 0; k < 30; k++) {
        const s = Math.sin(E);
        const c = Math.cos(E);
        const step = (E - ec * s + es * (1 - c) - dM) / (1 - ec * c + es * s);
        E -= step;
        if (Math.abs(step) < 1e-9) break;
      }
      const s = Math.sin(E);
      const c = Math.cos(E);
      const shrink = 1 - ec * c + es * s;
      const f = 1 - (a / r0) * (1 - c);
      const g = dt + (s - E) / rate;
      const fd = (-a / r0 / shrink) * rate * s;
      const gd = 1 - (1 - c) / shrink;
      x[i] = x0 * f + vx * g;
      x[i + 1] = y0 * f + vy * g;
      x[i + 2] = z0 * f + vz * g;
      v[i] = x0 * fd + vx * gd;
      v[i + 1] = y0 * fd + vy * gd;
      v[i + 2] = z0 * fd + vz * gd;
    }
  };
  const check = () => {
    for (let i = 0; i < n; i++) {
      const [X, Y, Z] = [x[3 * i], x[3 * i + 1], x[3 * i + 2]];
      const [VX, VY, VZ] = [v[3 * i], v[3 * i + 1], v[3 * i + 2]];
      const r2 = X * X + Y * Y + Z * Z;
      const v2 = VX * VX + VY * VY + VZ * VZ;
      const rv = X * VX + Y * VY + Z * VZ;
      const a = 1 / (2 / Math.sqrt(r2) - v2 / mu);
      const e = Math.sqrt(Math.max(0, 1 - (r2 * v2 - rv * rv) / (mu * a)));
      largest[i] = Math.max(largest[i], e);
      if (!(Math.abs(a / a0[i] - 1) <= MOVED)) why ??= { how: 'moved', planets: [i] };
    }
  };

  let done = 0;
  check();
  for (; done < steps && !why; done++) {
    kick(h / 2);
    jump(h / 2);
    drift(h);
    jump(h / 2);
    kick(h / 2);
    if (done % CHECK_EVERY === 0) check();
  }
  return { why, years: (done * h) / YEAR_S, largest: [...largest] };
}

if (!isMainThread) parentPort.on('message', (job) => parentPort.postMessage(integrate(job)));

// ---- The command ---------------------------------------------------------------------------------

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      count: { type: 'string', default: '30' },
      from: { type: 'string', default: '1' },
      prefix: { type: 'string', default: 'seed-' },
      orbits: { type: 'string', default: '100000' },
      years: { type: 'string' },
      inner: { type: 'string', default: '0' },
      jobs: { type: 'string', default: String(Math.min(3, availableParallelism())) },
      failed: { type: 'boolean', default: false },
      'no-real': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) return { help: true };
  const number = (name, least, whole = true) => {
    const n = Number(values[name]);
    if (!(n >= least) || !Number.isFinite(n) || (whole && !Number.isInteger(n))) {
      throw new Error(`--${name} must be a ${whole ? 'whole ' : ''}number of at least ${least}`);
    }
    return n;
  };
  const count = number('count', 1);
  if (count > MAX_COUNT) throw new Error(`--count is at most ${MAX_COUNT}`);
  const from = number('from', 0);
  const seeds = positionals.length
    ? positionals
    : Array.from({ length: count }, (_, k) => `${values.prefix}${from + k}`);
  return {
    seeds,
    orbits: number('orbits', 1),
    years: values.years === undefined ? undefined : number('years', 1, false),
    inner: number('inner', 0, false),
    jobs: number('jobs', 1),
    failed: values.failed,
    real: !values['no-real'],
  };
}

/** The star and planets of a system as the integrator takes them, inner first. */
function planetsOf(system, inner) {
  const bodies = Object.values(system.bodies ?? system);
  const star = bodies.find((b) => b.class === 'star' && !b.parentId);
  const planets = bodies
    .filter((b) => b.class === 'planet' && b.parentId === star.id && b.orbit.a >= inner * AU_KM)
    .sort((p, q) => p.orbit.a - q.orbit.a)
    .map((p) => ({ name: p.name, mu: p.mu, orbit: p.orbit }));
  return { mu: star.mu, planets };
}

function yearsText(years) {
  if (years >= 1e6) return `${(years / 1e6).toPrecision(3)} million years`;
  return `${Math.round(years).toLocaleString('en').replaceAll(',', ' ')} years`;
}

async function run(args) {
  const { runnerImport } = await import('vite');
  const load = async (path) =>
    (await runnerImport(resolve(root, path), { root, logLevel: 'error', configFile: false }))
      .module;
  const { J2000_JD } = await load('src/foundation/math/time.ts');
  const { generateSystem } = await load('src/generation/systems/generate.ts');
  const queue = [];
  if (args.real) {
    const { generateRealSystem } = await load('src/generation/scenarios/realSystem.ts');
    queue.push({
      name: 'the Solar System',
      control: true,
      make: () => generateRealSystem(J2000_JD),
    });
  }
  for (const seed of args.seeds) {
    queue.push({ name: seed, make: () => generateSystem({ seed, epochJd: J2000_JD }).system });
  }

  const count = { run: 0, apart: 0, skipped: 0 };
  const failures = [];
  const worker = async () => {
    const thread = new Worker(fileURLToPath(import.meta.url));
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { mu, planets } = planetsOf(job.make(), args.inner);
      if (planets.length < 2) {
        if (!job.control) count.skipped++;
        continue;
      }
      const result = await new Promise((done, fail) => {
        thread.once('message', done);
        thread.once('error', fail);
        thread.postMessage({ mu, planets, orbits: args.orbits, years: args.years });
      });
      thread.removeAllListeners('error');
      const { why, years, largest } = result;
      if (!job.control) {
        count.run++;
        if (why) {
          count.apart++;
          failures.push(job.name);
        }
      }
      if (args.failed && !why && !job.control) continue;
      const names = why?.planets.map((k) => planets[k].name).join(' and ');
      const end = !why
        ? `held for ${yearsText(years)}`
        : `CAME APART after ${yearsText(years)}: ` +
          { met: `${names} met`, moved: `${names} moved`, left: `${names} left the star` }[why.how];
      const most = largest.map((e) => e.toFixed(2)).join(' ');
      console.log(`${job.name}, ${planets.length} planets, ${end}; largest e ${most}`);
    }
    await thread.terminate();
  };
  await Promise.all(Array.from({ length: args.jobs }, worker));

  const share = count.run > 0 ? ` (${((100 * count.apart) / count.run).toFixed(1)}%)` : '';
  const skipped =
    count.skipped > 0 ? `; ${count.skipped} skipped, with under two planets left` : '';
  console.log(`\n${count.apart} of ${count.run} systems came apart${share}${skipped}`);
  if (failures.length > 0) console.log(failures.join(' '));
}

if (isMainThread) {
  let args;
  try {
    args = readArguments();
  } catch (e) {
    console.error(`${e.message}\nSee "npm run orbits -- --help".`);
    process.exitCode = 1;
  }
  if (args?.help) console.log(HELP);
  else if (args) await run(args);
}
