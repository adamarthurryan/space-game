// One readable markdown file per system, at the present day (the game's era): the star, any
// companion, every planet with its moons under it, belts, small bodies, deposits and a short
// history, by the generator's own TypeScript, which Vite's module runner loads, and in the
// browser's and the inspector's words where they have them: `npm run describe -- --help`.
// Changes nothing. `--brief` gives the condensed form (`brief.mjs`), whose written paragraphs come from
// a notes file, as in planning/notes/systems-16c-close/.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';
import { bodyTable, briefReport, resourcesText } from './brief.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const HELP = `Readable tables of whole systems at the present day, one markdown file each.

  npm run describe -- [seed …] [options]

  seed …           the seeds to describe, e.g. seed-1 16c-10
  --real           also the real Solar System (written as real.md), first
  --list <file>    seeds from a JSON file: { "groups": [ { "title": "…", "seeds":
                   [ { "seed": "seed-1", "note": "why it is listed" } ] } ] }; its notes and
                   group titles go into the omnibus's contents
  --out <dir>      where to write (default: print to the terminal instead)
  --omnibus <name> also write every system into one file of this name in --out, with a
                   contents list linking to each (e.g. all.md)
  --brief          the condensed form: a summary, the resources, one table of planets and large
                   moons, and a paragraph for a few worlds
  --help           this text

With --brief, an entry of --list may also hold the written parts: "summary", "resources" and
"worlds" ({ "V": "a paragraph", "VI a": "…" }), and "gist", a line for the omnibus's index where
there is no "note". The list's "real" holds the same for the real Solar System. Without them the
script writes a plain summary and list of resources itself. A world named that isn't in the
system's table is an error, so that notes can't outlive a change of the generator unseen.

Without --brief, each file gives the star (today's values, and the main-sequence ones of an evolved star), the
companion, the planets outward with each planet's moons under it ("↳"), in four tables (orbit
and size; the world; its surface; character, chain, heat and rings), then deposits, belts, small bodies and a
short history of each planet and large moon. The real Solar System takes its orbits and sizes
from the game's catalogue, its worlds from the hand-classified src/generation/systems/
solarReference.ts and a few well-known pressures and temperatures, and says where a column is
not known.`;

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      real: { type: 'boolean', default: false },
      list: { type: 'string' },
      out: { type: 'string' },
      omnibus: { type: 'string' },
      brief: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) return { help: true };
  const groups = [];
  let realNote;
  if (values.list) {
    const list = JSON.parse(readFileSync(resolve(values.list), 'utf8'));
    realNote = list.real;
    for (const g of list.groups ?? []) groups.push({ title: g.title, seeds: g.seeds ?? [] });
  }
  if (positionals.length > 0) {
    groups.push({ title: 'Seeds', seeds: positionals.map((seed) => ({ seed })) });
  }
  if (!values.real && groups.every((g) => g.seeds.length === 0)) {
    throw new Error('Give at least one seed, --list or --real');
  }
  if (values.omnibus && !values.out) throw new Error('--omnibus needs --out');
  return {
    real: values.real,
    realNote,
    groups,
    out: values.out,
    omnibus: values.omnibus,
    brief: values.brief,
  };
}

const load = async (path) =>
  (await runnerImport(resolve(root, path), { root, logLevel: 'error', configFile: false })).module;

// ---- The modules -----------------------------------------------------------------------------

const { generateSystem } = await load('src/generation/systems/generate.ts');
const { GENERATOR_VERSION } = await load('src/generation/systems/types.ts');
const { todayStar } = await load('src/generation/systems/lateStar.ts');
const physical = await load('src/generation/systems/physical.ts');
const solar = await load('src/generation/systems/solarReference.ts');
const { generateRealSystem } = await load('src/generation/scenarios/realSystem.ts');
const { J2000_JD } = await load('src/foundation/math/time.ts');
const { AU_KM, G } = await load('src/foundation/math/units.ts');
const { rawMaterials } = await load('src/foundation/content/materials.ts');
const worldText = await load('src/app/ui/panels/worldText.ts');
const depositText = await load('src/app/ui/panels/depositText.ts');
const belts = await load('src/generation/systems/evolution/belts.ts');
const beltText = await load('src/app/ui/panels/beltText.ts');
const { PHASE_NAME, starTypeText } = await load('src/app/ui/panels/starText.ts');
const systemText = await load('src/app/ui/systems/systemText.ts');
const frozen = await load('src/model/surface/frozen.ts');
const orientation = await load('src/model/system/orientation.ts');
const historyText = await load('src/app/ui/historyText.ts');
const { formatPressure, formatScientific } = await load('src/app/ui/format.ts');

const { KG_PER_EARTH_MASS } = physical;

// ---- Small formatting ------------------------------------------------------------------------

/** A table cell: no pipes or line breaks to break the table. */
const cell = (x) =>
  String(x ?? '—')
    .replace(/\|/g, '\\|')
    .replace(/\s*\n\s*/g, ' ');
const row = (cells) => `| ${cells.map(cell).join(' | ')} |`;
function table(head, rows) {
  if (rows.length === 0) return '';
  return [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
}
const keyValues = (pairs) => table(['', ''], pairs);

const sig = (x, n = 3) => (x === 0 ? '0' : String(Number(x.toPrecision(n))));
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Degrees to one decimal, never "-0.0°". */
const deg = (rad) => `${(Math.round((rad * 1800) / Math.PI) / 10 + 0).toFixed(1)}°`;
const au = (x) => `${x < 0.1 ? x.toFixed(3) : x < 10 ? x.toFixed(2) : x.toFixed(1)} AU`;
const gyr = (years) => `${(years / 1e9).toFixed(2)} Gyr`;
const sci = (x, unit) => formatScientific(x, unit, 1);
/** "a" or "an" before a spectral type: "an M star", "a G star". */
const an = (type) => (/^[AEFHILMNORSX]/.test(type) ? 'an' : 'a');
const listText = (items) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Days under a thousand, else years. */
function periodText(meanMotion) {
  if (!meanMotion) return '—';
  // A few catalogue moons have a negative mean motion (retrograde elements).
  const days = (2 * Math.PI) / Math.abs(meanMotion) / 86400;
  return days < 1000 ? `${sig(days)} d` : `${sig(days / 365.25)} yr`;
}

const massKg = (body) => body.mu / G;
const earthMasses = (kg) => {
  const m = kg / KG_PER_EARTH_MASS;
  return m >= 100 ? `${m.toFixed(0)} M⊕` : `${sig(m)} M⊕`;
};
/** Planets in Earth masses; moons in kg, with Earth masses for the largest. */
const moonMass = (kg) =>
  kg >= 1e-3 * KG_PER_EARTH_MASS ? `${sci(kg, 'kg')} (${earthMasses(kg)})` : sci(kg, 'kg');
const density = (kg, radiusKm) =>
  (kg / ((4 / 3) * Math.PI * (radiusKm * 1000) ** 3) / 1000).toFixed(2);
const radiusText = (km) => (km >= 100 ? Math.round(km).toLocaleString('en-GB') : sig(km, 2));
const teqAt = (flux) => physical.equilibriumTemperatureAt(flux);

// ---- A generated system ----------------------------------------------------------------------

/** The air in full, as the inspector's Air row. */
const air = (w) => worldText.airText(w);

function lifeCell(w, hidden, age) {
  const parts = [];
  if (w.life !== 'none') parts.push(w.life);
  if (hidden && hidden.lifeUnderIce !== 'none') {
    const cover = w.ocean === 'under-hydrogen' ? 'hydrogen' : 'ice';
    parts.push(`${hidden.lifeUnderIce}, under the ${cover}`);
  }
  if (hidden?.lifeEnded !== undefined)
    parts.push(`surface life ended ${historyText.timeText(age - hidden.lifeEnded)} ago`);
  return parts.length > 0 ? parts.join('; ') : 'none';
}

const RING_ORIGIN = {
  'torn-moon': 'origin: a torn moon',
  debris: 'origin: impact debris',
  dust: 'origin: dust',
};

const OCEAN = {
  none: 'none',
  'small-seas': 'small seas',
  surface: 'surface',
  'under-ice': 'under ice',
  'under-hydrogen': 'under hydrogen',
};

function chainCell(m, summary) {
  if (!m.chain) return '';
  const { place, ratio, brokenAt } = m.chain;
  const head = place === 0 ? 'innermost' : `${ratio[0]} : ${ratio[1]} with the moon inside`;
  const forced = m.forcedE !== undefined ? `, forced e ${m.forcedE.toPrecision(2)}` : '';
  const broken =
    brokenAt !== undefined
      ? `, broke ${historyText.timeText(summary.star.age - brokenAt)} ago`
      : '';
  return `${head}${forced}${broken}`;
}

function depositsCell(deposits) {
  return deposits
    .map((d) => {
      const name = depositText.depositName(d);
      const text = `${name} (${depositText.SETTING_NAME[d.setting]}, ${depositText.concentrationText(d)}, ${depositText.tonnesText(d.tonnes)})`;
      return d.grade === 'rich' ? `**${text}**` : text;
    })
    .join('; ');
}

/** Where frozen water lies (S16d-12): `dayside` for a planet locked to its star. */
function iceCell(sys, id, w, dayside) {
  const ice = frozen.frozenWater({
    world: w,
    tilt: orientation.starTilt(sys, id) ?? 0,
    frame: dayside ? { dayside } : {},
  });
  const degrees = (rad) => `${((rad * 180) / Math.PI).toFixed(1)}°`;
  switch (ice?.kind) {
    case 'everywhere':
      return 'everywhere';
    case 'caps':
      return `polar caps down to ${degrees(ice.edge)}`;
    case 'night-side':
      return `the night side, within ${degrees(ice.radius)} of its middle`;
    case 'belt':
      return `along the equator, to ${degrees(ice.edge)} either side`;
    case 'polar-craters':
      return 'craters near the poles';
    default:
      return '';
  }
}

/** What a surface is made from (S16d-10 to S16d-15): its row in the Surfaces table. */
function surfaceCells(sys, id, w, dayside = false) {
  const share = (x) => (x > 0 && x < 0.001 ? 'under 0.1%' : `${sig(100 * x, 2)}%`);
  const depth = (km) => (km < 1 ? `${sig(1000 * km, 2)} m` : `${sig(km, 2)} km`);
  const c = w.cratering;
  const basin = (b) =>
    `${radiusText(b.diameter)} km, ${gyr(b.age)} old${b.flooded ? ', flooded with lava' : ''}`;
  return [
    w.water
      ? `${w.ocean === 'surface' || w.ocean === 'small-seas' ? '' : 'frozen, '}${depth(w.water.depth)} deep over ${share(w.water.cover)}`
      : '',
    w.dried
      ? `once over ${share(w.dried.cover)}, gone ${historyText.timeText(w.dried.age)} ago`
      : '',
    iceCell(sys, id, w, dayside),
    c ? worldText.crateringText(c) : '',
    c ? c.dated.map(basin).join('; ') : '',
    c ? share(c.lavaCover) : '',
    w.seed === undefined ? '' : w.seed,
  ];
}
const SURFACE_HEAD = [
  'Body',
  'Water on the ground',
  'Dried seas',
  'Where ice lies',
  'Craters',
  'Dated basins',
  'Covered by lava',
  'Seed',
];

const traitsText = (w) => w.traits.map((t) => worldText.TRAIT_NAME[t]).join(', ');
const ongoingText = (w) => w.ongoing.map((t) => worldText.ONGOING_NAME[t]).join(', ');

/** Events left out of the digest: routine, or said elsewhere in the file. */
const QUIET = new Set([
  'evolution/present-day',
  'evolution/melted-partly',
  'bombardment/formed',
  'bombardment/captured',
  'evolution/large-impact',
  'bombardment/large-impact',
  'cores/kept-envelope',
]);
const DIGEST_MAX = 12;

/** A body's key events in one line: "0.0 yr formed at 3.10 AU · 12 Myr … ". */
function digest(entries, nameOf) {
  if (!entries) return '';
  const shown = historyText.historyEntries(entries);
  const impacts = shown.filter((e) => e.event === 'large-impact' && e.stage === 'evolution');
  const lines = shown
    .filter((e) => !QUIET.has(`${e.stage}/${e.event}`))
    .map((e) => `${historyText.timeText(e.time)}: ${historyText.entryLine(e, nameOf)}`);
  // One line of the same text in a row is enough.
  const kept = lines.filter((l, k) => k === 0 || l !== lines[k - 1]);
  const more = kept.length > DIGEST_MAX ? [`… and ${kept.length - DIGEST_MAX} more`] : [];
  const largest = Math.max(0, ...impacts.map((e) => Number(e.data?.craterKm ?? 0)));
  const hits = impacts.length > 0 ? [`its largest basin ${largest.toFixed(0)} km`] : [];
  return [...kept.slice(0, DIGEST_MAX), ...more, ...hits].join(' · ');
}

function summaryParagraph(s, sys) {
  const star = todayStar(s.star);
  const phase = s.star.late ? ' that has left the main sequence' : '';
  const kinds = {};
  for (const p of s.planets) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
  const kindList = Object.entries(kinds).map(([k, n]) =>
    k === 'rocky' || k === 'icy'
      ? `${n} ${k}`
      : `${n} ${systemText.KIND_NAME[k]}${n === 1 ? '' : 's'}`,
  );
  const stepped = s.moons.filter((m) => m.world).length;
  const notes = [];
  const named = (pred) => [...s.planets, ...s.moons].filter((b) => b.world && pred(b.world, b));
  const life = named((w) => w.life !== 'none').map((b) => b.name);
  const underIce = [...s.planets, ...s.moons]
    .filter((b) => (s.hidden[b.id]?.lifeUnderIce ?? 'none') !== 'none')
    .map((b) => b.name);
  const oceans = named((w) => w.ocean === 'under-ice').map((b) => b.name);
  const seas = named((w) => w.ocean === 'surface').map((b) => b.name);
  const titans = named(
    (w) => (w.atmosphere.gases.nitrogen ?? 0) >= 0.1 && w.surface !== 'gaseous',
  ).map((b) => b.name);
  const volcanic = named((w) => w.volcanic).map((b) => b.name);
  const small = named((w) => w.ocean === 'small-seas').map((b) => b.name);
  if (seas.length) notes.push(`surface water on ${listText(seas)}`);
  if (small.length) notes.push(`small seas on ${listText(small)}`);
  if (life.length) notes.push(`surface life on ${listText(life)}`);
  if (underIce.length) notes.push(`life under the ice of ${listText(underIce)}`);
  if (oceans.length) notes.push(`oceans under ice on ${listText(oceans)}`);
  if (titans.length) notes.push(`0.1 bar or more of nitrogen on ${listText(titans)}`);
  if (volcanic.length) notes.push(`active volcanoes on ${listText(volcanic)}`);
  if (s.chains.length)
    notes.push(
      `resonant chains of moons round ${listText(s.chains.map((c) => sys.bodies[c.planetId]?.name ?? c.planetId))}`,
    );
  if (s.rings.length)
    notes.push(
      `rings round ${listText(s.rings.map((r) => sys.bodies[r.planetId]?.name ?? r.planetId))}`,
    );
  if (s.swallowed.length) notes.push(`${s.swallowed.length} bodies swallowed by the star`);
  if (s.thawed.length)
    notes.push(`thawed: ${listText(s.thawed.map((id) => sys.bodies[id]?.name ?? id))}`);
  const companion = s.star.companion
    ? ` ${capital(an(s.star.companion.type))} ${starTypeText(s.star.companion.type)} companion, ${s.star.companion.name}, orbits at ${s.star.companion.a.toFixed(0)} AU.`
    : '';
  return (
    `${s.name} is ${an(star.type)} ${starTypeText(star.type, s.star.late?.phase)} star of ${star.mass.toFixed(2)} M☉${phase}, ` +
    `${gyr(s.star.age)} old, with ${s.planets.length} planet${s.planets.length === 1 ? '' : 's'} ` +
    `(${listText(kindList)}), ${s.moons.length === 0 ? 'no moons' : `${s.moons.length} moon${s.moons.length === 1 ? '' : 's'} (${stepped} large enough to have a world)`}, ` +
    `${systemText.smallBodyCounts(s).toLowerCase()}. ${systemText.MIGRATION_NOTE[s.migration]}.${companion}` +
    (notes.length ? ` Of note: ${notes.join('; ')}.` : '')
  );
}

function describeGenerated(seed, h) {
  const {
    system: sys,
    record: { summary: s, history },
  } = generateSystem({ seed, epochJd: J2000_JD });
  const star = todayStar(s.star);
  const age = s.star.age;
  const swallowedName = Object.fromEntries(s.swallowed.map((b) => [b.id, b.name]));
  const nameOf = (id) => sys.bodies[id]?.name ?? swallowedName[id];
  const out = [];
  out.push(`${h} ${s.name} (\`${seed}\`)`);
  out.push(
    `Seed \`${seed}\` · generator ${GENERATOR_VERSION} · age ${gyr(age)} · migration: ${systemText.MIGRATION_NAME[s.migration]}${s.migrationGiant ? ` (${nameOf(s.migrationGiant)})` : ''}`,
  );
  out.push(summaryParagraph(s, sys));

  // The star.
  out.push(`${h}# Star`);
  const late = s.star.late;
  const el = s.star.elements;
  const starPairs = [
    ['Type', starTypeText(star.type, late?.phase)],
    [
      'Phase',
      late
        ? `${PHASE_NAME[late.phase]}, left the main sequence ${historyText.timeText(age - late.turnoff)} ago`
        : 'main sequence',
    ],
    [
      'Mass',
      `${star.mass.toFixed(3)} M☉${late ? ` (${s.star.mass.toFixed(3)} on the main sequence)` : ''}`,
    ],
    [
      'Luminosity',
      `${sig(star.luminosity)} L☉${late ? ` (${sig(s.star.luminosity)} on the main sequence)` : ''}`,
    ],
    [
      'Radius',
      `${sig(star.radius)} R☉${late ? ` (${sig(s.star.radius)} on the main sequence)` : ''}`,
    ],
    [
      'Temperature',
      `${star.temperature.toFixed(0)} K${late ? ` (${s.star.temperature.toFixed(0)} K on the main sequence)` : ''}`,
    ],
    ['Age; main-sequence lifetime', `${gyr(age)}; ${gyr(s.star.lifetime)}`],
    ['Metallicity', `${s.star.metallicity.toFixed(2)} × Sun`],
    ['Early heat (²⁶Al)', `${s.star.earlyHeat.toFixed(2)} × Sun`],
    [
      'Element mix (× Sun)',
      `phosphorus ${el.phosphorus.toFixed(2)}, sulfur ${el.sulfur.toFixed(2)}, C/O ${el.carbonToOxygen.toFixed(2)}, uranium and thorium ${el.uranium.toFixed(2)}`,
    ],
    [
      'Disk',
      `${sig(s.disk.mass, 2)} M☉, ${au(s.disk.innerEdge)} to ${au(s.disk.outerEdge)}, gas gone at ${sig(s.disk.lifetime / 1e6, 2)} Myr`,
    ],
    [
      'Ice lines',
      `water ${au(s.disk.iceLines.water)}, ammonia ${au(s.disk.iceLines.ammonia)}, carbon dioxide ${au(s.disk.iceLines.carbonDioxide)}, methane ${au(s.disk.iceLines.methane)}`,
    ],
  ];
  out.push(keyValues(starPairs));
  const notes = systemText.evolvedNotes(s);
  if (notes.length) out.push(notes.map((n) => `- ${n}.`).join('\n'));

  // The companion.
  const c = s.star.companion;
  if (c) {
    out.push(`${h}# Companion`);
    const starEntries = Object.values(history)
      .flat()
      .filter(
        (e) =>
          e.event === 'truncated' ||
          e.event.startsWith('companion') ||
          e.event.startsWith('kozai') ||
          e.event === 'held',
      );
    const effects = [
      ...new Set(
        Object.entries(history).flatMap(([id, list]) =>
          list
            .filter((e) => starEntries.includes(e))
            .map(
              (e) =>
                `${e.stage === 'disk' || e.stage === 'bombardment' ? '' : `${nameOf(id) ?? id}: `}${historyText.entryLine(e, nameOf)}`,
            ),
        ),
      ),
    ];
    const kozai = systemText.kozaiText(s);
    out.push(
      keyValues([
        ['Name', c.name],
        ['Type', starTypeText(c.type)],
        ['Mass', `${c.mass.toFixed(3)} M☉`],
        ['Luminosity', `${sig(c.luminosity)} L☉`],
        ['Radius; temperature', `${sig(c.radius)} R☉; ${c.temperature.toFixed(0)} K`],
        ['Orbit', `a ${c.a.toFixed(0)} AU, e ${c.e.toFixed(2)}, i ${deg(c.i)}`],
        ['Periapsis', au(c.a * (1 - c.e))],
        ['Stable orbits round the main star', `out to ${au(c.stableLimit)}`],
        [
          'What it did',
          (effects.length ? effects : kozai ? [kozai] : []).join('; ') || 'nothing logged',
        ],
      ]),
    );
  }

  // The bodies.
  const moonsOf = (p) => s.moons.filter((m) => m.planetId === p.id);
  const ringOf = Object.fromEntries(s.rings.map((r) => [r.planetId, r]));
  const orbitRows = [];
  const worldRows = [];
  const surfaceRows = [];
  const characterRows = [];
  const depositRows = [];
  const historyLines = [];
  for (const p of s.planets) {
    const b = sys.bodies[p.id];
    const kg = massKg(b);
    orbitRows.push([
      `**${p.name}**`,
      systemText.KIND_NAME[p.kind] + (p.locked ? ', locked' : ''),
      au(b.orbit.a / AU_KM),
      b.orbit.e.toFixed(3),
      deg(b.orbit.i),
      periodText(b.orbit.meanMotion),
      earthMasses(kg),
      radiusText(b.radius),
      density(kg, b.radius),
      `${p.temperature.toFixed(0)} K`,
      systemText.makeUpText(p.mass) +
        (p.envelope > 0 && p.kind !== 'gas-giant' && p.kind !== 'ice-giant'
          ? `; hydrogen envelope ${sig(100 * p.envelope, 2)}% of the mass`
          : ''),
    ]);
    const w = p.world;
    worldRows.push(worldRowOf(`**${p.name}**`, w, s.heat[p.id], s.hidden[p.id], age));
    if (w.surface !== 'gaseous')
      surfaceRows.push([`**${p.name}**`, ...surfaceCells(sys, p.id, w, p.locked)]);
    const ring = ringOf[p.id];
    characterRows.push([
      `**${p.name}**`,
      worldText.characterLine(w, worldText.characterKind(b.radius, w, 'planet', p.kind), 'planet'),
      '',
      ring
        ? `${systemText.ringsText(ring, p)}, ${RING_ORIGIN[ring.origin]}, ${sci(ring.mass, 'kg')}, τ ${sig(ring.opticalDepth, 2)}`
        : '',
    ]);
    if (p.deposits.length) depositRows.push([`**${p.name}**`, depositsCell(p.deposits)]);
    historyLines.push(`- **${p.name}**: ${digest(history[p.id], nameOf)}`);
    for (const m of moonsOf(p)) {
      const mb = sys.bodies[m.id];
      const name = `↳ ${m.name}`;
      if (!mb) continue;
      const mkg = massKg(mb);
      orbitRows.push([
        name,
        `${m.origin} moon${m.world ? '' : ', small'}`,
        `${sig(m.a)} Rp (${Math.round(mb.orbit.a).toLocaleString('en-GB')} km)`,
        mb.orbit.e.toFixed(3),
        deg(mb.orbit.i),
        periodText(mb.orbit.meanMotion),
        moonMass(mkg),
        radiusText(m.radius),
        density(mkg, m.radius),
        '',
        systemText.makeUpText(m.mass),
      ]);
      if (m.world) {
        worldRows.push(worldRowOf(name, m.world, s.heat[m.id], s.hidden[m.id], age));
        if (m.world.surface !== 'gaseous')
          surfaceRows.push([name, ...surfaceCells(sys, m.id, m.world)]);
        characterRows.push([
          name,
          worldText.characterLine(
            m.world,
            worldText.characterKind(m.radius, m.world, 'moon'),
            'moon',
          ),
          chainCell(m, s),
          '',
        ]);
        historyLines.push(`- ${m.name}: ${digest(history[m.id], nameOf)}`);
      }
      if (m.deposits.length) depositRows.push([name, depositsCell(m.deposits)]);
    }
  }
  out.push(`${h}# Planets and moons`);
  out.push(
    'Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.',
  );
  out.push(`${h}## Orbit and size`);
  out.push(
    table(
      [
        'Body',
        'Kind',
        'a',
        'e',
        'i',
        'Period',
        'Mass',
        'Radius, km',
        'Density, g/cm³',
        'T eq',
        'Made of',
      ],
      orbitRows,
    ),
  );
  out.push(
    "a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.",
  );
  out.push(`${h}## Worlds`);
  out.push(
    table(
      [
        'Body',
        'Surface',
        'Surface age',
        'Air',
        'Temperature',
        'Ocean',
        'Ice',
        'Volcanic',
        'Life',
        'Interior heat',
        'Traits',
        'Going on now',
      ],
      worldRows,
    ),
  );
  out.push(`${h}## Surfaces`);
  out.push(table(SURFACE_HEAD, surfaceRows) || 'No solid surfaces.');
  out.push(
    'Depths are of the water as a layer over the whole globe; a frozen sea is given as melted. The seed places what chance places on the surface.',
  );
  out.push(`${h}## Character, chains and rings`);
  out.push(table(['Body', 'Character', 'Resonant chain', 'Rings'], characterRows));
  out.push(`${h}## Deposits`);
  out.push(
    depositRows.length
      ? table(['Body', 'Deposits (setting, concentration, tonnes; rich in bold)'], depositRows)
      : 'None.',
  );

  // Belts and small bodies.
  out.push(`${h}# Belts and small bodies`);
  const beltRows = s.belts.map((bf) => {
    const p = bf.population;
    return [
      systemText.beltText(bf, belts.isIcyBelt(bf)),
      p ? p.kind : 'no population',
      p ? beltText.beltMassText(p.mass) : '',
      p
        ? `${beltText.roughCount(p.counts.over1km)} / ${beltText.roughCount(p.counts.over10km)} / ${beltText.roughCount(p.counts.over100km)}`
        : '',
      p ? `${radiusText(p.largestRadius)} km` : '',
      p ? beltText.beltKindsText(p.composition) : '',
      p ? `${p.eccentricity.toFixed(2)}, ${deg(p.inclination)}` : '',
    ];
  });
  out.push(
    beltRows.length
      ? table(
          [
            'Belt',
            'Kind',
            'Mass',
            'Over 1 / 10 / 100 km radius',
            'Largest radius',
            'Made of',
            'Typical e, i',
          ],
          beltRows,
        )
      : 'No belts.',
  );
  out.push(backgroundTable(s.background, 1, nameOf));
  out.push(smallBodySection(s));
  if (s.swallowed.length) {
    out.push(
      `Swallowed by the star: ${s.swallowed.map((b) => `${b.name} (${b.role}, ${au(b.a)}, ${historyText.timeText(age - b.time)} ago)`).join('; ')}.`,
    );
  }
  if (s.thawed.length) out.push(`Thawed today: ${listText(s.thawed.map(nameOf))}.`);

  out.push(`${h}# History digest`);
  out.push(
    'Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).',
  );
  out.push(historyLines.join('\n'));
  return { title: `${s.name} (\`${seed}\`)`, text: out.filter((x) => x !== '').join('\n\n') };
}

function worldRowOf(name, w, heat, hidden, age) {
  const gaseous = w.surface === 'gaseous';
  return [
    name,
    worldText.SURFACE_SHORT[w.surface],
    gaseous ? '' : worldText.surfaceAgeText(w.surfaceAge),
    air(w),
    worldText.temperatureText(w),
    OCEAN[w.ocean],
    worldText.iceText(w).toLowerCase(),
    w.volcanic ? 'yes' : '',
    lifeCell(w, hidden, age),
    heat ? worldText.heatText(heat) : '',
    traitsText(w),
    ongoingText(w),
  ];
}

const GROUP = {
  'inner-belt': 'belt between planets',
  'outer-belt': 'belt beyond the planets',
  stray: 'stray',
  comet: 'comet',
};
const CLASS = { asteroid: 'asteroid', 'dwarf-planet': 'dwarf planet', comet: 'comet' };

function smallBodySection(s) {
  const counts = {};
  for (const b of s.smallBodies) {
    const key = `${GROUP[b.group]}: ${CLASS[b.class]}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const melted = s.smallBodies.filter((b) => b.melt !== 'none').length;
  const cores = s.smallBodies.filter((b) => b.brokenCore).length;
  const lines = [
    `Named small bodies: ${systemText.smallBodyCounts(s).toLowerCase()}${
      Object.keys(counts).length
        ? ` (${Object.entries(counts)
            .map(([k, n]) => `${k} ${n}`)
            .join(', ')})`
        : ''
    }; ${melted} melted at least partly, ${cores} broken iron core${cores === 1 ? '' : 's'}.`,
  ];
  const largest = [...s.smallBodies].sort((p, q) => q.radius - p.radius).slice(0, 5);
  if (largest.length) {
    lines.push(
      table(
        ['Largest', 'Class, group', 'a, e', 'Radius, km', 'Melt', 'Deposits'],
        largest.map((b) => [
          b.name,
          `${CLASS[b.class]}, ${GROUP[b.group]}`,
          `${au(b.a)}, ${b.e.toFixed(2)}`,
          radiusText(b.radius),
          b.brokenCore ? `${b.melt}, broken core` : b.melt,
          depositsCell(b.deposits),
        ]),
      ),
    );
  }
  const rich = s.smallBodies.filter((b) => b.deposits.some((d) => d.grade === 'rich'));
  if (rich.length) {
    const byMaterial = {};
    for (const b of rich)
      for (const d of b.deposits)
        if (d.grade === 'rich') byMaterial[d.material] = (byMaterial[d.material] ?? 0) + 1;
    lines.push(
      `Rich deposits on small bodies: ${Object.entries(byMaterial)
        .map(([m, n]) => `${rawMaterials[m].name.toLowerCase()} on ${n}`)
        .join(', ')}.`,
    );
  }
  return lines.join('\n\n');
}

// ---- The real Solar System -------------------------------------------------------------------

/**
 * Well-known present-day values the catalogue and the reference don't hold: mean surface
 * temperature (at 1 bar for the giants), surface pressure and the air's mix by volume. NASA's
 * planetary fact sheets; Titan from Huygens (Niemann et al. 2005); Triton and Pluto from Voyager 2
 * and New Horizons. Bodies not listed: not known here.
 */
const REAL_VALUES = {
  mercury: { temperature: 440 },
  venus: { temperature: 737, pressure: 92, mix: '96.5% carbon dioxide, 3.5% nitrogen' },
  earth: { temperature: 288, pressure: 1.014, mix: '78% nitrogen, 21% oxygen, 0.9% argon' },
  mars: { temperature: 210, pressure: 0.006, mix: '95% carbon dioxide, 2.8% nitrogen, 2% argon' },
  jupiter: { temperature: 165, mix: 'hydrogen (no surface), 86% H₂, 14% He' },
  saturn: { temperature: 134, mix: 'hydrogen (no surface), 96% H₂, 3% He' },
  uranus: { temperature: 76, mix: 'hydrogen (no surface), 83% H₂, 15% He, 2% CH₄' },
  neptune: { temperature: 72, mix: 'hydrogen (no surface), 80% H₂, 19% He, 1.5% CH₄' },
  moon: { temperature: 250 },
  titan: { temperature: 94, pressure: 1.5, mix: '95% nitrogen, 5% methane' },
  triton: { temperature: 38, pressure: 1.4e-5, mix: 'nitrogen, traces of methane and CO' },
  pluto: { temperature: 44, pressure: 1e-5, mix: 'nitrogen, with methane and CO' },
};

const AIR_CLASS = {
  none: 'none',
  thin: 'thin (under 0.1 bar)',
  thick: 'thick (0.1 bar or more)',
  envelope: 'envelope',
};

function realAir(id, record) {
  const v = REAL_VALUES[id];
  if (record.air === 'none') return 'none';
  if (record.air === 'envelope') return v?.mix ? capital(v.mix) : 'Hydrogen (no surface)';
  const head = v?.pressure !== undefined ? `${formatPressure(v.pressure)}` : AIR_CLASS[record.air];
  return `${head}${v?.mix ? `: ${v.mix}` : `, mainly ${worldText.GAS_NAME[record.mainGas]}`}`;
}

/** A record of the reference as `WorldFacts` enough for the character line. */
function recordWorld(id, r) {
  const v = REAL_VALUES[id];
  const pressure =
    r.air === 'envelope'
      ? undefined
      : r.air === 'none'
        ? 0
        : (v?.pressure ?? (r.air === 'thick' ? 1 : 0.001));
  return {
    surface: r.surface,
    temperature: v?.temperature ?? 0,
    atmosphere: {
      pressure,
      main: r.mainGas,
      gases: r.mainGas === 'none' || pressure === undefined ? {} : { [r.mainGas]: pressure },
      oxygen: id === 'earth',
    },
    ice: { polar: false, subsurface: false, global: false },
    ocean: r.ocean,
    volcanic: r.volcanic,
    life: r.life ?? 'none',
    surfaceAge: 0,
    traits: r.traits,
    ongoing: r.ongoing,
  };
}

function describeReal(h) {
  const sys = generateRealSystem(J2000_JD);
  const planets = Object.values(sys.bodies)
    .filter((b) => b.class === 'planet')
    .sort((p, q) => p.orbit.a - q.orbit.a);
  const refPlanet = Object.fromEntries(solar.SOLAR_PLANETS.map((p) => [p.name, p]));
  const refMoon = Object.fromEntries(solar.SOLAR_MOONS.map((m) => [m.name, m]));
  const SMALL_ORIGIN = { Phobos: 'impact', Deimos: 'impact' };
  const out = [];
  out.push(`${h} The Solar System (real)`);
  out.push(
    `The game's catalogue (JPL elements at J2000, JPL physical parameters) for orbits and sizes · worlds hand-classified in the generator's terms (\`src/generation/systems/solarReference.ts\`, confirmed facts only) · age 4.57 Gyr · migration: a grand tack is one model of its history, not a fact the generator could check.`,
  );
  out.push(
    "The Sun, a G yellow dwarf of 1 M☉, 4.57 Gyr old, with 8 planets (4 rocky, 2 gas giants, 2 ice giants), the catalogue's 21 moons (20 above 10¹⁹ kg among all moons known, two of them, Proteus and Nereid, not in the catalogue), two belts and Pluto. Of note: surface water and oxygen-making life on Earth; oceans under ice on Europa, Ganymede, Enceladus and Titan; Titan's 1.5 bar of nitrogen; Io's volcanoes; the Laplace chain of Io, Europa and Ganymede; rings round all four giants, bright only round Saturn.",
  );
  out.push(`${h}# Star`);
  out.push(
    keyValues([
      ['Type', starTypeText('G')],
      ['Phase', 'main sequence'],
      ['Mass', '1.000 M☉'],
      ['Luminosity', '1 L☉'],
      ['Radius', '1 R☉'],
      ['Temperature', '5772 K'],
      ['Age; main-sequence lifetime', '4.57 Gyr; about 10 Gyr'],
      ['Metallicity', '1.00 × Sun (by definition)'],
      ['Early heat (²⁶Al)', '1.00 × Sun (by definition)'],
      ['Element mix (× Sun)', 'all 1 (by definition)'],
      [
        'Disk; ice lines',
        'not known: the generator would draw them; the water line is thought to have been near 2.7 AU',
      ],
    ]),
  );
  out.push(`${h}# Companion`);
  out.push('None.');

  const orbitRows = [];
  const worldRows = [];
  const characterRows = [];
  for (const p of planets) {
    const ref = refPlanet[p.name];
    const kg = massKg(p);
    const aAu = p.orbit.a / AU_KM;
    const allMoons = ref.moons.disk + ref.moons.impact + ref.moons.capture;
    orbitRows.push([
      `**${p.name}**`,
      systemText.KIND_NAME[ref.kind],
      au(aAu),
      p.orbit.e.toFixed(3),
      deg(p.orbit.i),
      periodText(p.orbit.meanMotion),
      earthMasses(kg),
      radiusText(p.radius),
      density(kg, p.radius),
      `${teqAt(1 / aAu ** 2).toFixed(0)} K`,
      `${allMoons} moon${allMoons === 1 ? '' : 's'} of 5 km or more (${ref.moons.disk} disk, ${ref.moons.impact} impact, ${ref.moons.capture} captured)`,
    ]);
    worldRows.push(realWorldRow(`**${p.name}**`, p.id, ref));
    const w = recordWorld(p.id, ref);
    characterRows.push([
      `**${p.name}**`,
      worldText.characterLine(
        w,
        worldText.characterKind(p.radius, w, 'planet', ref.kind),
        'planet',
      ),
      '',
      p.rings
        ? `${beltText.ringsLine(p.rings, p.radius)}, ${sci(p.rings.mass, 'kg')}, τ ${sig(p.rings.opticalDepth, 2)}`
        : '',
    ]);
    const moons = p.childIds.map((id) => sys.bodies[id]).sort((x, y) => x.orbit.a - y.orbit.a);
    const missing = solar.SOLAR_MOONS.filter(
      (m) => m.planet === p.name && !moons.some((b) => b.name === m.name),
    );
    for (const m of moons) {
      const r = refMoon[m.name];
      const mkg = massKg(m);
      const origin = r?.origin ?? SMALL_ORIGIN[m.name];
      orbitRows.push([
        `↳ ${m.name}`,
        `${origin ?? 'unknown origin'} moon${mkg < 1e19 ? ', small' : ''}`,
        `${sig(m.orbit.a / p.radius)} Rp (${Math.round(m.orbit.a).toLocaleString('en-GB')} km)`,
        m.orbit.e.toFixed(3),
        deg(m.orbit.i),
        periodText(m.orbit.meanMotion),
        moonMass(mkg),
        radiusText(m.radius),
        density(mkg, m.radius),
        '',
        '',
      ]);
      if (r) {
        worldRows.push(realWorldRow(`↳ ${m.name}`, m.id, r));
        const mw = recordWorld(m.id, r);
        characterRows.push([
          `↳ ${m.name}`,
          worldText.characterLine(mw, worldText.characterKind(m.radius, mw, 'moon'), 'moon'),
          REAL_CHAINS[m.name] ?? '',
          '',
        ]);
      }
    }
    for (const r of missing) {
      orbitRows.push([
        `↳ ${r.name}`,
        `${r.origin} moon (not in the game's catalogue)`,
        '—',
        '—',
        '—',
        '—',
        moonMass(r.mass),
        radiusText(r.radius),
        density(r.mass, r.radius),
        '',
        '',
      ]);
      worldRows.push(realWorldRow(`↳ ${r.name}`, r.name.toLowerCase(), r));
      const mw = recordWorld(r.name.toLowerCase(), r);
      characterRows.push([
        `↳ ${r.name}`,
        worldText.characterLine(mw, worldText.characterKind(r.radius, mw, 'moon'), 'moon'),
        '',
        '',
      ]);
    }
  }
  out.push(`${h}# Planets and moons`);
  out.push(
    "Moons follow their planet (↳): the catalogue's 21 moons, and Proteus and Nereid from the reference. Moons under 10¹⁹ kg are small and have no world, as in a generated system.",
  );
  out.push(`${h}## Orbit and size`);
  out.push(
    table(
      [
        'Body',
        'Kind',
        'a',
        'e',
        'i',
        'Period',
        'Mass',
        'Radius, km',
        'Density, g/cm³',
        'T eq',
        'Moons',
      ],
      orbitRows,
    ),
  );
  out.push(
    "a: planets in AU, moons in planet radii (Rp) and km. i: to the catalogue's reference plane (the ecliptic for planets; for moons, as JPL's elements give it). T eq: equilibrium temperature at a Bond albedo of 0.3, as the generator computes it. The make-up by ingredient is not known in the generator's terms, so the last column gives the moons instead.",
  );
  out.push(`${h}## Worlds`);
  out.push(
    table(
      [
        'Body',
        'Surface',
        'Surface age',
        'Air',
        'Temperature',
        'Ocean',
        'Volcanic',
        'Life',
        'Traits',
        'Going on now',
      ],
      worldRows,
    ),
  );
  out.push(
    "Surface, ocean, volcanism, traits and processes are the reference's (confirmed facts only: Callisto's, Dione's, Mimas's, the Uranian moons' and Triton's probable oceans and Venus's probable volcanism are left out). Air and temperature are the well-known values where listed (mean surface temperature, at 1 bar for a giant), else the reference's class; \"not known here\" means neither holds a value. Surface ages are given where the reference's notes have one; the generator's ice line \"old\" is over 1 Gyr. Interior heat and ice caps are not in the reference.",
  );
  out.push(`${h}## Surfaces`);
  const percent = (x) => (x === undefined ? 'not known' : `${sig(100 * x, 2)}%`);
  out.push(
    table(
      ['Body', 'Water on the ground', 'Largest basin', 'Covered by lava'],
      Object.entries(solar.SOLAR_SURFACES).map(([name, { water, basin, lavaCover }]) => [
        name,
        water ? `${sig(water.depth, 2)} km deep over ${percent(water.cover)}` : 'none',
        basin
          ? `${basin.name}, ${radiusText(basin.diameter)} km${basin.flooded ? ', flooded with lava' : ''}`
          : '',
        percent(lavaCover),
      ]),
    ),
  );
  out.push('Only what is well measured (`SOLAR_SURFACES`); other worlds are not listed.');
  out.push(`${h}## Character, chains and rings`);
  out.push(table(['Body', 'Character', 'Resonant chain', 'Rings'], characterRows));
  out.push(
    "The character line is the inspector's, from the reference's classification. Ring masses other than Saturn's are estimates.",
  );
  out.push(`${h}## Deposits`);
  out.push(
    "The real system's bodies carry no deposits. The reference judges each material's best grade by the deposit rules (`SOLAR_MATERIALS`):",
  );
  out.push(
    table(
      ['Material', 'Best on planets and moons', 'With small bodies', 'Where'],
      Object.entries(solar.SOLAR_MATERIALS).map(([id, m]) => [
        rawMaterials[id].name,
        m.planetsAndMoons === 'rich' ? '**rich**' : m.planetsAndMoons,
        m.all === 'rich' ? '**rich**' : m.all,
        m.why,
      ]),
    ),
  );

  out.push(`${h}# Belts and small bodies`);
  out.push(
    table(
      [
        'Belt',
        'Kind',
        'Mass',
        'Over 1 / 10 / 100 km radius',
        'Largest radius',
        'Made of',
        'Typical e, i',
      ],
      (sys.belts ?? []).map((b) => [
        `${b.name} ${au(b.inner / AU_KM)} to ${au(b.outer / AU_KM)}`,
        b.kind,
        beltText.beltMassText(b.mass),
        `${beltText.roughCount(b.counts.over1km)} / ${beltText.roughCount(b.counts.over10km)} / ${beltText.roughCount(b.counts.over100km)}`,
        `${radiusText(b.largestRadius)} km`,
        beltText.beltKindsText(b.composition),
        `${b.eccentricity.toFixed(2)}, ${deg(b.inclination)}`,
      ]),
    ),
  );
  out.push(backgroundTable(sys.background ?? [], AU_KM, (id) => sys.bodies[id].name));
  const small = Object.values(sys.bodies).filter(
    (b) => b.class === 'asteroid' || b.class === 'dwarf-planet' || b.class === 'comet',
  );
  const byClass = {};
  for (const b of small) byClass[CLASS[b.class]] = (byClass[CLASS[b.class]] ?? 0) + 1;
  out.push(
    `The catalogue's small bodies: ${Object.entries(byClass)
      .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
      .join(
        ', ',
      )} (a sample of the largest and best-known, not the whole populations, which the belts give). Melting and deposits are not known per body.`,
  );
  const largest = [...small].sort((p, q) => q.radius - p.radius).slice(0, 5);
  out.push(
    table(
      ['Largest', 'Class', 'a, e', 'Radius, km', 'Moons'],
      largest.map((b) => [
        b.name,
        CLASS[b.class],
        `${au(b.orbit.a / AU_KM)}, ${b.orbit.e.toFixed(2)}`,
        radiusText(b.radius),
        b.childIds.map((id) => sys.bodies[id].name).join(', '),
      ]),
    ),
  );
  out.push(
    'Pluto (dwarf planet, 39.5 AU, e 0.25): nitrogen ice and 10 µbar of nitrogen at 44 K; Charon is its moon (catalogue).',
  );
  out.push(`${h}# History digest`);
  out.push(
    "Not modelled for the real system. In outline (not the generator's log): the Sun formed 4.57 Gyr ago; the giant planets probably moved (a grand tack or the Nice model); the Moon formed in a giant impact on Earth about 4.5 Gyr ago; Triton was captured; Io, Europa and Ganymede sit in the Laplace resonance today; Earth has had oceans for over 4 Gyr and life for about 3.5 Gyr, oxygen from 2.4 Gyr ago; Mars and Venus lost their early water.",
  );
  return { title: 'The Solar System (real)', text: out.filter((x) => x !== '').join('\n\n') };
}

/** The real chains, as the generator would say them. */
const REAL_CHAINS = {
  Io: 'innermost (Laplace chain), forced e 0.004',
  Europa: '2 : 1 with Io, forced e 0.009',
  Ganymede: '2 : 1 with Europa, forced e 0.001',
  Mimas: 'innermost, 2 : 1 with Tethys',
  Tethys: '2 : 1 with Mimas',
  Enceladus: 'innermost, 2 : 1 with Dione, forced e 0.005',
  Dione: '2 : 1 with Enceladus',
};

/** Surface ages from the reference's notes. */
const REAL_AGES = {
  Earth: 'renewed today (plates)',
  Io: 'renewed today',
  Europa: 'about 60 million years',
  Ganymede: 'about 2 billion years',
  Enceladus: 'renewed today (south pole)',
  Titan: '0.2 to 1 billion years',
  Triton: 'tens of millions of years',
};

function realWorldRow(name, id, r) {
  const v = REAL_VALUES[id];
  const bare = name.replace(/\*\*|↳ /g, '');
  const life = r.life ?? 'none known';
  return [
    name,
    worldText.SURFACE_SHORT[r.surface],
    r.surface === 'gaseous' ? '' : (REAL_AGES[bare] ?? 'not known here'),
    realAir(id, r),
    v?.temperature !== undefined
      ? `${v.temperature} K${r.air === 'envelope' ? ' at 1 bar' : ''}`
      : 'not known here',
    OCEAN[r.ocean],
    r.volcanic ? 'yes' : '',
    life,
    r.traits.map((t) => worldText.TRAIT_NAME[t]).join(', '),
    r.ongoing.map((t) => worldText.ONGOING_NAME[t]).join(', '),
  ];
}

// ---- Writing ---------------------------------------------------------------------------------

function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}

// ---- The condensed form ----------------------------------------------------------------------

/** Throws where the notes describe a world the table doesn't have. */
function checkWorlds(note, names, seed) {
  for (const name of Object.keys(note?.worlds ?? {}))
    if (!names.has(name)) throw new Error(`${seed}: the notes describe ${name}, which isn't there`);
}

/** "2 : 1 with VII a"; for a broken chain, when it broke. */
function chainText(m, moons, short, age) {
  if (!m.chain) return '';
  if (m.chain.brokenAt !== undefined)
    return `resonance broke ${historyText.timeText(age - m.chain.brokenAt)} ago`;
  if (m.chain.place === 0) return 'innermost of a resonant chain';
  const inner = moons.find((x) => x.chain?.place === m.chain.place - 1);
  return `${m.chain.ratio.join(' : ')} with ${short(inner)}`;
}

/** "bright ice rings", "faint rings". */
const ringWords = (r) =>
  !r ? '' : r.kind === 'bright' ? `bright ${r.composition} rings` : 'faint rings';

function briefGenerated(seed, heading, note) {
  const {
    system: sys,
    record: { summary: s },
  } = generateSystem({ seed, epochJd: J2000_JD });
  const age = s.star.age;
  /** "V a" of "Teindora V a". */
  const short = (b) => b.name.slice(s.name.length + 1);
  const ringOf = Object.fromEntries(s.rings.map((r) => [r.planetId, r]));
  const rows = [];
  for (const p of s.planets) {
    const b = sys.bodies[p.id];
    const moons = s.moons.filter((m) => m.planetId === p.id);
    const ring = ringOf[p.id];
    rows.push({
      name: short(p),
      role: 'planet',
      kind: systemText.KIND_NAME[p.kind],
      kg: massKg(b),
      world: p.world,
      hidden: s.hidden[p.id],
      facts: {
        radius: b.radius,
        e: b.orbit.e,
        locked: p.locked,
        rings: ringWords(ring),
        smallMoons: moons.filter((m) => !m.world).length,
      },
    });
    for (const m of moons.filter((x) => x.world)) {
      const ices = Object.entries(m.mass).filter(([k]) => k !== 'iron' && k !== 'rock');
      const icy = ices.reduce((sum, [, x]) => sum + x, 0) > 0.01 * physical.totalMass(m.mass);
      rows.push({
        name: short(m),
        role: 'moon',
        kind: icy ? 'icy moon' : 'rocky moon',
        kg: massKg(sys.bodies[m.id]),
        world: m.world,
        hidden: s.hidden[m.id],
        facts: { radius: m.radius, origin: m.origin, chain: chainText(m, moons, short, age) },
      });
    }
  }
  checkWorlds(note, new Set(rows.map((r) => r.name)), seed);
  const star = todayStar(s.star);
  return {
    title: `${s.name} (\`${seed}\`)`,
    index: [
      s.name,
      `\`${seed}\``,
      starTypeText(star.type, s.star.late?.phase),
      gyr(age),
      s.planets.length,
    ],
    text: briefReport({
      heading,
      title: `${s.name} (\`${seed}\`)`,
      systemName: s.name,
      note,
      summary: summaryParagraph(s, sys),
      resources: resourcesText(
        [...s.planets, ...s.moons, ...s.smallBodies].map((b) => ({
          name: short(b),
          deposits: b.deposits,
        })),
        rawMaterials,
      ),
      table: bodyTable(rows, age, worldText.TRAIT_NAME, formatPressure),
    }),
  };
}

const REAL_PRESSURE_GAS = {
  venus: 'CO₂, 92 bar',
  earth: 'N₂ + O₂, 1.01 bar',
  mars: 'CO₂, 6 mbar',
  titan: 'N₂, 1.5 bar',
  triton: 'N₂, 0.014 mbar',
};

function briefReal(heading, note) {
  const sys = generateRealSystem(J2000_JD);
  const byName = Object.fromEntries(Object.values(sys.bodies).map((b) => [b.name, b]));
  const rows = [];
  const push = (r, role, kind, kg, facts) => {
    const id = r.name.toLowerCase();
    const v = REAL_VALUES[id];
    rows.push({
      name: r.name,
      role,
      kind,
      kg,
      world: recordWorld(id, r),
      facts,
      temperature: v ? `${v.temperature} K` : '—',
      ...(REAL_PRESSURE_GAS[id] ? { air: REAL_PRESSURE_GAS[id] } : {}),
    });
  };
  const planets = [...solar.SOLAR_PLANETS].sort(
    (p, q) => byName[p.name].orbit.a - byName[q.name].orbit.a,
  );
  for (const p of planets) {
    const b = byName[p.name];
    const moons = solar.SOLAR_MOONS.filter((m) => m.planet === p.name);
    const all = p.moons.disk + p.moons.impact + p.moons.capture;
    push(p, 'planet', systemText.KIND_NAME[p.kind], massKg(b), {
      radius: b.radius,
      e: b.orbit.e,
      rings: ringWords(b.rings),
      smallMoons: all - moons.length,
    });
    for (const m of moons)
      push(m, 'moon', m.name === 'Moon' || m.name === 'Io' ? 'rocky moon' : 'icy moon', m.mass, {
        radius: m.radius,
        origin: m.origin,
        chain: (REAL_CHAINS[m.name] ?? '').replace(/, forced.*$/, ''),
      });
  }
  checkWorlds(note, new Set(rows.map((r) => r.name)), 'real');
  const materials = Object.entries(solar.SOLAR_MATERIALS);
  const rich = materials.filter(([, m]) => m.all === 'rich');
  const title = 'The Solar System (real)';
  return {
    title,
    index: ['The Sun', 'real', starTypeText('G'), '4.57 Gyr', planets.length],
    text: briefReport({
      heading,
      title,
      systemName: '',
      note,
      summary: `The Sun is a ${starTypeText('G')} star, 4.57 Gyr old, with ${planets.length} planets.`,
      resources: `Rich: ${rich.map(([id, m]) => `${rawMaterials[id].name.toLowerCase()} (${m.why})`).join('; ')}.`,
      table: bodyTable(rows, 4.57e9, worldText.TRAIT_NAME, formatPressure),
    }),
  };
}

/** The condensed omnibus: an index table, then every report. */
function briefOmnibus(made, groups, realNote) {
  const byKey = Object.fromEntries(made.map((m) => [m.key, m]));
  const indexRow = (key, n) => {
    const [name, ...rest] = byKey[key].index;
    return [`[${name}](#${key})`, ...rest, n?.gist ?? n?.note ?? ''];
  };
  const head = ['System', 'Seed', 'Star', 'Age', 'Planets', 'Why, or in a line'];
  const parts = ['# Systems at the present day, in brief'];
  parts.push(
    `Made by \`npm run describe -- --brief\` with generator ${GENERATOR_VERSION}; each system is also in a file of its own beside this one. The tables come from the generator, the paragraphs from the notes file. M⊕ is the Earth's mass and M☾ the Moon's (0.0123 M⊕). A surface's age is the time since it was last renewed. "Small seas" are liquid water with life in it, too little for the game to call an ocean. A dash under temperature: the game holds no value for that real moon. "Locked" planets keep one face to their star. Whether a body is separated into rock and ice, and a magnetic field that died, are left out as too common to help.`,
  );
  if (byKey.real) parts.push(table(head, [indexRow('real', realNote)]));
  for (const g of groups)
    parts.push(
      `## ${g.title}`,
      table(
        head,
        g.seeds.map((e) => indexRow(e.seed, e)),
      ),
    );
  for (const m of made) parts.push(`<a id="${m.key}"></a>\n\n${m.omnibusText}`);
  return parts.join('\n\n') + '\n';
}

const fileName = (seed) => `${seed.replace(/[^A-Za-z0-9._-]/g, '_')}.md`;

/** The asteroids outside the belts, by group; `unit` is what their distances count an AU as. */
function backgroundTable(groups, unit, nameOf) {
  if (!groups.length) return 'No background asteroids.';
  const { roughCount } = beltText;
  return table(
    ['Background', 'Mass', 'Over 1 / 10 / 100 km radius', 'Largest radius', 'Made of'],
    groups.map((g) => {
      const place = { ...g, inner: g.inner / unit, outer: g.outer / unit };
      const among = g.amongPlanets ? ` (${roughCount(g.amongPlanets)} among the planets)` : '';
      const { over1km, over10km, over100km } = g.counts;
      return [
        systemText.backgroundText(place, nameOf),
        beltText.beltMassText(g.mass),
        `${roughCount(over1km)}${among} / ${roughCount(over10km)} / ${roughCount(over100km)}`,
        `${radiusText(g.largestRadius)} km`,
        beltText.beltKindsText(g.composition),
      ];
    }),
  );
}

function run({ real, realNote, groups, out, omnibus, brief }) {
  const made = [];
  const describe = (key, f) => {
    const one = f('#');
    const inOmnibus = f('##');
    made.push({ key, ...one, omnibusText: inOmnibus.text });
    if (out) writeFileSync(join(out, fileName(key)), one.text + '\n');
    else console.log(one.text + '\n');
  };
  if (out) mkdirSync(out, { recursive: true });
  if (real) describe('real', (h) => (brief ? briefReal(h, realNote) : describeReal(h)));
  for (const g of groups)
    for (const entry of g.seeds)
      describe(entry.seed, (h) =>
        brief ? briefGenerated(entry.seed, h, entry) : describeGenerated(entry.seed, h),
      );
  if (out) console.log(`Wrote ${made.length} files to ${out}`);
  if (!omnibus) return;
  if (brief) {
    writeFileSync(join(out, omnibus), briefOmnibus(made, groups, realNote));
    console.log(`Wrote ${join(out, omnibus)}`);
    return;
  }

  const byKey = Object.fromEntries(made.map((m) => [m.key, m]));
  const contents = [];
  if (real) contents.push(`- [${byKey.real.title}](#real)`);
  for (const g of groups) {
    contents.push(`- ${g.title}`);
    for (const { seed, note } of g.seeds)
      contents.push(`  - [${byKey[seed].title}](#${seed})${note ? `: ${note}` : ''}`);
  }
  const command = [
    'npm run describe --',
    ...(real ? ['--real'] : []),
    '--list <list> --out <dir> --omnibus',
    omnibus,
  ].join(' ');
  const parts = [
    '# Systems at the present day',
    `Every system of this folder in one file, made by \`scripts/systems/describe.mjs\` (\`${command}\`) with generator ${GENERATOR_VERSION} at commit \`${commit()}\`. Each system is also in a file of its own beside this one. Generated systems are made at J2000, the game's era; all values are today's.`,
    '## Contents',
    contents.join('\n'),
    ...made.map((m) => `<a id="${m.key}"></a>\n\n${m.omnibusText}`),
  ];
  writeFileSync(join(out, omnibus), parts.join('\n\n') + '\n');
  console.log(`Wrote ${join(out, omnibus)}`);
}

// A reader that stops early, such as `head`, is not an error.
process.stdout.on('error', (e) => {
  if (e.code !== 'EPIPE') throw e;
});

let args;
try {
  args = readArguments();
} catch (e) {
  console.error(`${e.message}\nSee "npm run describe -- --help".`);
  process.exitCode = 1;
}
if (args?.help) console.log(HELP);
else if (args) run(args);
