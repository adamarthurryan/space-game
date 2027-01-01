// The maps of generated worlds as PNG files, with a contact sheet for each kind of world, by the game's
// own TypeScript, which Vite's module runner loads: `npm run surfaces -- --help`. For looks, without a
// browser (sprint 16d). Changes nothing.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';
import { canvas, png, write } from './png.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const HELP = `Maps of generated worlds as PNG files, and a contact sheet for each kind of world.

  npm run surfaces -- [seed | seed/body …] --out <dir> [options]

  seed …          every planet and large moon of these systems; seed-1/gen-p2 for one body
  --out <dir>     where to write (made if absent)
  --kind <k>      only this surface: cratered, cratered-ice…
  --count <n>     without seeds: this many worlds, from seed-1 on (default 24)
  --from <n>      …or from this seed's number on
  --each <n>      no more than this many worlds of one kind from one system (default 2 with
                  --count, else all)
  --level <0-2>   the maps' size: 128, 1024 or 2048 wide (default 1)
  --columns <n>   worlds across a sheet (default 6)
  --flat          sheets of flat maps, not of lit globes
  --night         globes lit from far round, so that most of each is night
  --clouds        with their clouds over them, but no air (the game draws that)
  --turn <deg>    …and turned this far east
  --size <px>     a globe's width (default 230)
  --no-maps       only the sheets
  --help          this text

Each file is <seed>_<body>.png, a map as the game draws it (0° in the middle). A sheet shows each world
lit from the left (one locked to its star on its day side), with its radius, density and temperature, and the facts that tell its kind apart (craters, basins and lava;
sea, lava, oxygen and caps; a giant's day and gravity). Kinds with no map are counted and
left out, never drawn as something else.`;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string' },
    kind: { type: 'string' },
    count: { type: 'string', default: '24' },
    from: { type: 'string', default: '1' },
    each: { type: 'string' },
    level: { type: 'string', default: '1' },
    columns: { type: 'string', default: '6' },
    flat: { type: 'boolean', default: false },
    night: { type: 'boolean', default: false },
    clouds: { type: 'boolean', default: false },
    turn: { type: 'string', default: '0' },
    size: { type: 'string', default: '230' },
    'no-maps': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});
if (opt.help) {
  console.log(HELP);
  process.exit(0);
}
const whole = (name) => {
  if (!/^\d+$/.test(opt[name])) throw new Error(`--${name} must be a whole number`);
  return Number(opt[name]);
};
if (!opt.out) throw new Error('--out is needed. See "npm run surfaces -- --help".');
const width = [128, 1024, 2048][whole('level')];
if (!width) throw new Error('--level must be 0, 1 or 2');

const load = async (path) =>
  (await runnerImport(resolve(root, path), { root, logLevel: 'error', configFile: false })).module;
const { generateSystem } = await load('src/generation/systems/generate.ts');
const { J2000_JD } = await load('src/foundation/math/time.ts');
const { SURFACE_TYPES } = await load('src/model/system/body.ts');
const { surfaceInputOf } = await load('src/model/surface/input.ts');
const { surfaceFeatures } = await load('src/model/surface/features.ts');
const { familyOf, surfaceLayers } = await load('src/model/surface/layers.ts');
const { makeupOf } = await load('src/model/surface/makeup.ts');
const { eyeWhite, paint } = await load('src/model/surface/paint.ts');
const { slopeAt, slopeMap } = await load('src/model/surface/slopes.ts');
const { glowLook, glowMap, glows: shines, heatMap } = await load('src/model/surface/heat.ts');
const { cloudMap } = await load('src/model/surface/clouds.ts');
if (opt.kind && !SURFACE_TYPES.includes(opt.kind)) {
  throw new Error(`--kind must be one of ${SURFACE_TYPES.join(', ')}`);
}

/** The worlds asked for: { seed, input }. Unbuilt kinds are counted, by surface. */
const unbuilt = {};
function worldsOf(seed, only, most) {
  const { system } = generateSystem({ seed, epochJd: J2000_JD });
  if (only && !system.bodies[only]) throw new Error(`${seed} has no body "${only}"`);
  const taken = {};
  const out = [];
  for (const id of only ? [only] : Object.keys(system.bodies)) {
    const input = surfaceInputOf(system, id);
    if (!input) {
      if (only) console.log(`${seed} ${id}: keeps a generic map (no world of its own)`);
      continue;
    }
    const { surface } = input.world;
    if (opt.kind && surface !== opt.kind) continue;
    if (!familyOf(input.world)) {
      unbuilt[surface] = (unbuilt[surface] ?? 0) + 1;
      continue;
    }
    taken[surface] = (taken[surface] ?? 0) + 1;
    if (taken[surface] <= most) out.push({ seed, input });
  }
  return out;
}

const worlds = [];
if (positionals.length > 0) {
  for (const name of positionals) {
    const [seed, body] = name.split('/');
    worlds.push(...worldsOf(seed, body, opt.each ? whole('each') : Infinity));
  }
} else {
  const count = whole('count');
  const each = opt.each ? whole('each') : 2;
  const last = whole('from') + 5000;
  for (let n = whole('from'); worlds.length < count && n < last; n++) {
    worlds.push(...worldsOf(`seed-${n}`, undefined, each));
    // A kind that isn't built would never fill the list.
    if (opt.kind && unbuilt[opt.kind]) break;
  }
  worlds.length = Math.min(worlds.length, count);
}

/** An sRGB byte as linear light. */
const LINEAR = Float64Array.from({ length: 256 }, (_, k) =>
  k <= 10 ? k / 255 / 12.92 : ((k / 255 + 0.055) / 1.055) ** 2.4,
);
/** As the game's lights are (`app/render/layers/BodyLayer.ts`), over π, and three.js's ACES film curve. */
const SUN = 3 / Math.PI;
const AMBIENT = 0;
/** …and the ground as steep as `RELIEF_LIGHTING` in `app/render/surfaceTextures.ts` draws it. */
const RELIEF_LIGHTING = 2;
function film([r, g, b]) {
  const curve = (v) =>
    (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const [x, y, z] = [r / 0.6, g / 0.6, b / 0.6];
  const p = curve(0.59719 * x + 0.35458 * y + 0.04823 * z);
  const q = curve(0.076 * x + 0.90834 * y + 0.01566 * z);
  const s = curve(0.0284 * x + 0.13383 * y + 0.83777 * z);
  return [
    1.60475 * p - 0.53108 * q - 0.07367 * s,
    -0.10208 * p + 1.10813 * q - 0.00605 * s,
    -0.00327 * p - 0.07276 * q + 1.07602 * s,
  ];
}
const srgb = (v) =>
  255 * (v <= 0.0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);

/**
 * A map wrapped on a globe seen from over the equator at 0°, a little north, lit from the left as in the game, with
 * its slopes and its glow; a planet locked to its star is turned so that the light falls on its day side.
 */
function globe(sheet, map, left, top, size, { frame }) {
  const r = size / 2;
  const tilt = 0.25;
  const [lx, ly, lz] = opt.night ? [-0.93, 0.25, 0.27] : [-0.62, 0.3, 0.725];
  const middle =
    (frame.dayside ? frame.facing - Math.atan2(lx, lz) : 0) + (Number(opt.turn) * Math.PI) / 180;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      // Four samples a pixel, for a smooth limb.
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        const x = (px + ox - r) / r;
        const y = -(py + oy - r) / r;
        const d = 1 - x * x - y * y;
        if (d <= 0) continue;
        const z = Math.sqrt(d);
        const up = y * ct + z * st;
        const out = z * ct - y * st;
        const turned = (Math.atan2(x, out) + middle) / (2 * Math.PI) + 0.5;
        const u = turned - Math.floor(turned);
        const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, up))) / Math.PI;
        const column = Math.min(map.width - 1, Math.floor(u * map.width));
        const row = Math.min(map.height - 1, Math.floor(v * map.height));
        const at = row * map.width + column;
        const day = x * lx + y * ly + z * lz;
        let facing = day;
        if (map.slopes) {
          const rise = slopeAt(map.slopes, at).map((s) => RELIEF_LIGHTING * s);
          const long = Math.hypot(1, ...rise);
          const [e, n] = rise.map((s) => -s / long);
          // East and north here, as seen.
          const flat = Math.hypot(x, out) || 1e-9;
          const [ex, ez] = [out / flat, -x / flat];
          // In the globe's own frame: u right, up, out.
          const north = [(-up * x) / flat, flat, (-up * out) / flat];
          const east = [ex, 0, ez];
          const w = Math.sqrt(Math.max(0, 1 - e * e - n * n));
          const own = [x, up, out].map((c, k) => w * c + e * east[k] + n * north[k]);
          // Back to the view's.
          facing =
            own[0] * lx + (own[1] * ct - own[2] * st) * ly + (own[1] * st + own[2] * ct) * lz;
        }
        const light = SUN * Math.max(0, facing) + AMBIENT;
        const ground = [0, 1, 2].map((c) => LINEAR[map.data[4 * at + c]] * light);
        const glow = [0, 1, 2].map((c) => (map.glow ? LINEAR[map.glow[4 * at + c]] : 0));
        // As `app/render/glowMaterial.ts`.
        const [sunlit, glows] = [ground, glow].map(luminance);
        const most = glows * (1 + (map.look.night - 1) * smooth(-0.05, 0.1, facing));
        const shine = Math.max(
          map.look.byDay,
          (Math.cbrt(most ** 3 + sunlit ** 3) - sunlit) / Math.max(glows, 1e-6),
        );
        for (let c = 0; c < 3; c++) sum[c] += ground[c] + glow[c] * shine;
      }
      const at = 4 * ((top + py) * sheet.width + left + px);
      const seen = film(sum.map((s) => s / 4));
      for (let c = 0; c < 3; c++) sheet.data[at + c] = Math.max(sheet.data[at + c], srgb(seen[c]));
    }
  }
}
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The map made smaller by averaging, for a flat sheet. */
function shrunk(sheet, map, left, top, size) {
  const by = map.width / (2 * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < 2 * size; x++) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let row = Math.floor(y * by); row < Math.max(y * by + 1, (y + 1) * by); row++) {
        for (let col = Math.floor(x * by); col < Math.max(x * by + 1, (x + 1) * by); col++) {
          n++;
          for (let c = 0; c < 3; c++) sum[c] += map.data[4 * (row * map.width + col) + c] ?? 0;
        }
      }
      const at = 4 * ((top + y) * sheet.width + left + x);
      for (let c = 0; c < 3; c++) sheet.data[at + c] = sum[c] / n;
    }
  }
}

/** Lays a world's clouds on its map. A glow shows through as far as the ground does. */
function cloud(map, clouds) {
  if (!clouds) return;
  const { cover, color, dark } = clouds;
  for (let k = 0; k < map.width * map.height; k++) {
    const thick = cover[2 * k] / 255;
    const hidden = cover[2 * k + 1] / 255;
    for (let c = 0; c < 3; c++) {
      const own = dark[c] + (color[c] - dark[c]) * thick;
      const at = 4 * k + c;
      map.data[at] = Math.round(srgb(LINEAR[map.data[at]] * (1 - hidden) + own * hidden));
      if (map.glow) map.glow[at] = Math.round(map.glow[at] * (1 - hidden));
    }
  }
}

mkdirSync(opt.out, { recursive: true });
const spec = { width, height: width / 2 };
const byKind = {};
for (const { seed, input } of worlds) {
  const start = performance.now();
  const features = surfaceFeatures(input);
  const layers = surfaceLayers(input, features, spec, 0, spec.height);
  const middle = performance.now();
  const heat = heatMap(layers, input);
  const map = {
    ...spec,
    data: paint(layers, makeupOf(input), 'visible', { lit: !opt.flat }),
    slopes: slopeMap(layers, input),
    glow: shines(input, heat) ? glowMap(heat) : null,
    look: glowLook(input),
  };
  const ms = [middle - start, performance.now() - middle].map((t) => Math.round(t));
  // As the map shows it: the eye takes a bare world's own ground for nearly white.
  const white = eyeWhite(makeupOf(input));
  if (white) {
    const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const coded = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    const seen = white.map((f) =>
      Uint8Array.from({ length: 256 }, (_, v) =>
        Math.min(255, Math.round(255 * coded(f * linear(v / 255)))),
      ),
    );
    for (let k = 0; k < map.data.length; k++) if (k % 4 < 3) map.data[k] = seen[k % 4][map.data[k]];
  }
  if (opt.clouds) cloud(map, cloudMap(input, spec));
  // The alpha is the water mask, not how clear the map is.
  for (let k = 3; k < map.data.length; k += 4) map.data[k] = 255;
  const { world, radius, density } = input;
  const c = world.cratering;
  const { pressure } = world.atmosphere;
  let facts =
    `${Math.round(radius)} km, ${Math.round(density)} kg/m³, ${Math.round(world.temperature)} K` +
    (world.surface === 'gaseous' ? `, a day of ${input.dayHours.toFixed(1)} h` : '') +
    (input.frame.dayside ? ', locked to its star' : '') +
    (pressure
      ? `, ${pressure.toPrecision(2)} bar${world.atmosphere.oxygen ? ' with oxygen' : ''}`
      : '') +
    (world.water ? `, water over ${world.water.cover.toFixed(3)}` : '') +
    (world.ice.capEdge ? `, caps to ${Math.round(world.ice.capEdge)}°` : '') +
    (c
      ? `, craters ${c.density.toPrecision(2)}/km², ${c.basins} basins, largest ` +
        `${((c.largestBasin ?? 0) / radius).toFixed(2)} radii, lava ${c.lavaCover.toFixed(2)}`
      : '');
  if (world.dried)
    facts += `, dried ${world.dried.cover.toFixed(3)}, ${(world.dried.age / 1e9).toFixed(1)} Gyr ago`;
  const traits = [...world.traits, ...world.ongoing].join(' ');
  console.log(
    `${seed} ${input.id} ${world.surface}: ${facts}${traits ? `, ${traits}` : ''}; ${ms[0]} + ${ms[1]} ms`,
  );
  if (!opt['no-maps']) writeFileSync(join(opt.out, `${seed}_${input.id}.png`), png(map));
  (byKind[world.surface] ??= []).push({ seed, input, map });
}

/** What tells worlds of its kind apart, in the few letters a sheet has room for. */
function factsLine({ world, dayHours, gravity, frame }) {
  const { cratering: c, water, atmosphere, ice } = world;
  const lava = `L${(c?.lavaCover ?? 0).toFixed(2)}`;
  if (world.surface === 'gaseous') {
    return `DAY ${dayHours.toFixed(0)}H G${gravity.toFixed(0)}${frame.dayside ? ' LOCKED' : ''}`;
  }
  if (familyOf(world) === 'wet') {
    const more = `${atmosphere.oxygen ? ' O2' : ''}${ice.capEdge ? ` CAP${Math.round(ice.capEdge)}` : ''}`;
    return `SEA${water.cover.toFixed(3)} ${lava}${more}${frame.dayside ? ' LOCK' : ''}`;
  }
  return `C${c ? c.density.toFixed(4) : '-'} B${c?.basins ?? 0} ${lava}`;
}

const SIZE = whole('size');
const GAP = 14;
const TEXT = 44;
for (const [kind, list] of Object.entries(byKind)) {
  const across = opt.flat ? 2 * SIZE : SIZE;
  const columns = Math.min(whole('columns'), list.length);
  const rows = Math.ceil(list.length / columns);
  const sheet = canvas(columns * (across + GAP) + GAP, rows * (SIZE + TEXT + GAP) + GAP);
  list.forEach(({ seed, input, map }, k) => {
    const left = GAP + (k % columns) * (across + GAP);
    const top = GAP + Math.floor(k / columns) * (SIZE + TEXT + GAP);
    (opt.flat ? shrunk : globe)(sheet, map, left, top, SIZE, input);
    const { world, radius, density } = input;
    const lines = [
      `${seed} ${input.id.replace('gen-', '')}`,
      `R${Math.round(radius)} D${Math.round(density)} ${Math.round(world.temperature)}K`,
      factsLine(input),
    ];
    lines.forEach((t, n) => write(sheet, t, left, top + SIZE + 5 + 13 * n));
  });
  const file = join(opt.out, `sheet-${kind}.png`);
  writeFileSync(file, png(sheet));
  console.log(`${file}: ${list.length} worlds`);
}
for (const [kind, n] of Object.entries(unbuilt)) {
  console.log(`Not built yet (sprint 16d): ${kind}, ${n} worlds left out`);
}
