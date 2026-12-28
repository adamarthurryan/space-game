// The condensed report of `npm run describe -- --brief`: one table of planets and moons, with the
// written paragraphs of the notes file round it. Words and layout only, from facts `describe.mjs`
// gathers, so that it can be tested without making a system (test/describeBrief.test.ts).

/** Short names for the table; formulas, as the column is narrow. */
const GAS = {
  hydrogen: 'H₂',
  'carbon-dioxide': 'CO₂',
  nitrogen: 'N₂',
  methane: 'CH₄',
  water: 'steam',
  'rock-vapour': 'rock vapour',
};

const SURFACE = {
  gaseous: 'gas',
  molten: 'molten',
  volcanic: 'volcanic',
  cratered: 'cratered',
  desert: 'desert',
  ocean: 'ocean',
  continental: 'oceans and land',
  icy: 'young ice',
  'cratered-ice': 'old ice',
  hycean: 'sea under hydrogen',
};

/** What is going on now, shorter than the inspector's words. */
const NOW = {
  snowball: 'frozen over now',
  overturn: 'surface overturning now',
  'flood-basalt': 'flood lavas now',
  plumes: 'water plumes now',
  'methane-outgassing': 'methane rising now',
  'ice-vaporising': 'ice turning to vapour now',
  'water-escaping': 'water escaping now',
  'envelope-escaping': 'hydrogen escaping now',
  'oxygen-fading': 'oxygen fading now',
  'heavy-bombardment': 'heavily bombarded now',
};

const OCEAN = {
  none: 'none',
  surface: 'surface',
  'under-ice': 'under ice',
  'under-hydrogen': 'under hydrogen',
};

/** Left out of Notable, being common and saying little to a player. */
const DULL = new Set(['layered', 'partly-layered', 'unlayered', 'dead-field', 'resonant']);

/** A gas is named beside the main one from this share of the air. */
const GAS_SHARE = 0.1;
/** Gyr: a surface younger than this has no age given. */
const AGE_SHOWN = 0.1;
/** A basin is remarkable from this share of its body's radius. */
const LARGE_BASIN = 1.8;
/** An orbit is remarkable from this eccentricity. */
const ECCENTRIC = 0.3;

const EARTH_KG = 5.9722e24;
const MOON_KG = 7.346e22;

const cell = (x) =>
  String(x)
    .replace(/\|/g, '\\|')
    .replace(/\s*\n\s*/g, ' ');
const figures = (x, n) => String(Number(x.toPrecision(n)));

/** "0.062 M⊕", "318 M⊕"; moons in the Moon's masses, "1.8 M☾". */
export function massText(kg, role) {
  if (role === 'moon') {
    const m = kg / MOON_KG;
    return m < 0.001 ? '< 0.001 M☾' : `${m >= 100 ? m.toFixed(0) : figures(m, 2)} M☾`;
  }
  const m = kg / EARTH_KG;
  return `${m >= 100 ? m.toFixed(0) : figures(m, m < 1 ? 2 : 3)} M⊕`;
}

/** "cratered, 4.1 Gyr", "young ice", "gas". */
export function surfaceText(w) {
  const name = SURFACE[w.surface];
  const gyr = (w.surfaceAge ?? 0) / 1e9;
  const plain = w.surface === 'icy' || w.surface === 'gaseous' || w.surface === 'hycean';
  return plain || gyr < AGE_SHOWN ? name : `${name}, ${figures(gyr, 2)} Gyr`;
}

/** "CO₂ + N₂, 3.10 bar", "N₂ + O₂, 1.01 bar", "H₂" for a giant, "none". */
export function airText(w, formatPressure) {
  const { main, pressure, gases, oxygen } = w.atmosphere;
  if (main === 'none') return 'none';
  const others = pressure
    ? Object.entries(gases)
        .filter(([g, p]) => g !== main && p >= GAS_SHARE * pressure)
        .sort((a, b) => b[1] - a[1])
        .map(([g]) => GAS[g])
    : [];
  const names = [GAS[main], ...others, ...(oxygen ? ['O₂'] : [])].join(' + ');
  return pressure === undefined ? names : `${names}, ${formatPressure(pressure)}`;
}

/**
 * The ocean. Life at the surface needs seas, so where the world has life and no named ocean, its
 * seas are there but too small for the game to call an ocean.
 */
export const oceanText = (w) =>
  w.ocean === 'none' && w.life !== 'none' ? 'small seas' : OCEAN[w.ocean];

/** "complex", "simple (under ice)", "ended 1.2 Gyr ago", "none". */
export function lifeText(w, hidden, age) {
  const parts = [];
  if (w.life !== 'none') parts.push(w.life);
  if (hidden && hidden.lifeUnderIce !== 'none') parts.push(`${hidden.lifeUnderIce} (under ice)`);
  if (hidden?.lifeEnded !== undefined && w.life === 'none') {
    const ago = (age - hidden.lifeEnded) / 1e9;
    if (ago < 0.001) parts.push('just ended');
    else if (ago < 0.1) parts.push(`ended ${figures(ago * 1000, 2)} Myr ago`);
    else parts.push(`ended ${figures(ago, 2)} Gyr ago`);
  }
  return parts.join('; ') || 'none';
}

/**
 * What stands out, most telling first: going on now, then traits, volcanoes, cratering where it is
 * remarkable, orbit, chain, rings and small moons. `traitNames` are the inspector's words for
 * traits; the rest of `x` are facts of the body: `role`, `radius` (km), `e`, `origin`, `locked`,
 * `chain` (text), `rings` (text) and `smallMoons`.
 */
export function notableText(w, x, traitNames) {
  const parts = [];
  if (w) {
    if (w.traits.includes('hazy')) parts.push('hazy');
    for (const p of Object.keys(NOW)) if (w.ongoing.includes(p)) parts.push(NOW[p]);
    // A process going on says the trait it leaves.
    const again = { snowball: 'snowball-past', overturn: 'overturned' };
    const said = new Set(w.ongoing.map((p) => again[p]));
    if (w.ongoing.includes('plumes')) said.add('cryovolcanic');
    for (const t of w.traits)
      if (t !== 'hazy' && !DULL.has(t) && !said.has(t)) parts.push(traitNames[t]);
    // Under ice they are the ice volcanoes, named already.
    if (w.volcanic && w.surface !== 'volcanic' && !w.traits.includes('cryovolcanic'))
      parts.push('volcanoes');
    const c = w.cratering;
    if (c) {
      if (x.role === 'planet' && (c.level === 'heavy' || c.level === 'saturated'))
        parts.push(c.level === 'heavy' ? 'heavily cratered' : 'saturated with craters');
      if (c.basins > 0 && c.largestBasin >= LARGE_BASIN * x.radius)
        parts.push(`a basin ${figures(c.largestBasin, 2)} km wide`);
    }
  }
  if (x.role === 'planet' && x.e >= ECCENTRIC) parts.push(`eccentric orbit (${x.e.toFixed(2)})`);
  if (x.origin === 'capture') parts.push('captured');
  if (x.origin === 'impact') parts.push('from a giant impact');
  if (x.locked) parts.push('locked');
  if (x.chain) parts.push(x.chain);
  if (x.rings) parts.push(x.rings);
  if (x.smallMoons) parts.push(`${x.smallMoons} small moon${x.smallMoons === 1 ? '' : 's'}`);
  return parts.join('; ');
}

const HEAD = ['Body', 'Kind', 'Mass', 'Surface', 'Air', 'Temp.', 'Ocean', 'Life', 'Notable'];

/**
 * The one table: a row per planet with its large moons under it. A row is `{ name, role, kind, kg,
 * world, hidden, facts }`, `facts` as for `notableText`; `temperature` and `air` override the
 * world's text, for the real system's published values.
 */
export function bodyTable(rows, age, traitNames, formatPressure) {
  const line = (r) => {
    const w = r.world;
    return [
      r.role === 'moon' ? `↳ ${r.name}` : `**${r.name}**`,
      r.kind,
      massText(r.kg, r.role),
      surfaceText(w),
      r.air ?? airText(w, formatPressure),
      r.temperature ?? `${w.temperature.toFixed(0)} K`,
      oceanText(w),
      lifeText(w, r.hidden, age),
      notableText(w, { ...r.facts, role: r.role }, traitNames) || '—',
    ];
  };
  return [HEAD, HEAD.map(() => '---'), ...rows.map(line)]
    .map((cells) => `| ${cells.map(cell).join(' | ')} |`)
    .join('\n');
}

/**
 * A plain Resources paragraph from the deposits, for a system with no notes: `bodies` are
 * `{ name, deposits }`, and `materials` the whole table of raw materials by ID.
 */
export function resourcesText(bodies, materials) {
  const rich = {};
  const found = new Set();
  for (const b of bodies)
    for (const d of b.deposits) {
      found.add(d.material);
      if (d.grade === 'rich') (rich[d.material] ??= new Set()).add(b.name);
    }
  const name = (id) => materials[id].name.toLowerCase();
  const all = Object.keys(materials);
  const richText = all
    .filter((id) => rich[id])
    .map((id) => {
      const on = [...rich[id]];
      return `${name(id)} on ${on.length > 4 ? `${on.length} bodies` : on.join(', ')}`;
    });
  const missing = all.filter((id) => !found.has(id)).map(name);
  return [
    richText.length > 0 ? `Rich: ${richText.join('; ')}.` : 'Nothing is rich.',
    ...(missing.length > 0 ? [`Missing: ${missing.join(', ')}.`] : []),
  ].join(' ');
}

/**
 * The whole report. `note` is the notes file's entry (`note`, `summary`, `resources` and `worlds`,
 * a paragraph by the body's name as the table gives it); what it lacks is filled by the plain
 * `summary` and `resources` made from the facts, and worlds are left out.
 */
export function briefReport({ heading, title, systemName, note = {}, summary, resources, table }) {
  const worlds = Object.entries(note.worlds ?? {});
  return [
    `${heading} ${title}`,
    ...(note.note ? [`**Why this one:** ${note.note}`] : []),
    note.summary ?? summary,
    `**Resources.** ${note.resources ?? resources}`,
    table,
    ...worlds.map(([name, text]) => `**${[systemName, name].filter(Boolean).join(' ')}.** ${text}`),
  ].join('\n\n');
}
