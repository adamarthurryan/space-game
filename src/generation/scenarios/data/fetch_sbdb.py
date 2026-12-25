"""Fetches the asteroid sample from JPL's Small-Body Database and writes
src/generation/scenarios/data/asteroids.ts: the 30 of sprint 8 (decision S8-20 in planning/archive/sprint-8.md), then the
470 more of sprint 10 (S10-16 in planning/archive/sprint-10.md) chosen with the SBDB query API: the 300
largest numbered main-belt asteroids by diameter, the 150 brightest numbered near-Earth asteroids
(lowest H) and the 20 largest Jupiter trojans, without the 30 or each other.

Usage: python3 src/generation/scenarios/data/fetch_sbdb.py src/generation/scenarios/data/asteroids.ts <capture date>
           [--sample-only | --refetch-sample]
then `npx prettier --write src/generation/scenarios/data/asteroids.ts`.

Needs network access to ssd-api.jpl.nasa.gov. `--sample-only` writes the 30 alone (sprint 8's
file). Otherwise the 30 rows already in the output file are kept as they are, with their
retrieval date (`SBDB_SAMPLE_FETCHED`), so that sprint 8's tests and Horizons fixture still hold;
`--refetch-sample` fetches them again too. The numbers are written exactly as SBDB prints them:
heliocentric ecliptic J2000 osculating elements at their epoch (TDB), and GM and diameter where
SBDB has them. Requests are sequential, with a pause between them and retries with backoff.
"""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request

API = 'https://ssd-api.jpl.nasa.gov/sbdb.api'
QUERY_API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api'

# The second list (S10-16): (label, query parameters, count).
EXTRA = [
    ('main belt', {'sb-class': 'IMB,MBA,OMB', 'sort': '-diameter',
                   'sb-cdata': json.dumps({'AND': ['diameter|DF']})}, 300),
    ('near-Earth', {'sb-group': 'neo', 'sort': 'H',
                    'sb-cdata': json.dumps({'AND': ['H|DF']})}, 150),
    ('Jupiter trojans', {'sb-class': 'TJN', 'sort': '-diameter',
                         'sb-cdata': json.dumps({'AND': ['diameter|DF']})}, 20),
]

# Body IDs the real system already has (planets, moons): a new asteroid's ID mustn't take one.
PHYSICAL = 'src/generation/scenarios/data/physical.ts'

# (number, id) — main belt, near-Earth, Trojans and others.
SAMPLE = [
    (1, 'ceres'), (2, 'pallas'), (3, 'juno'), (4, 'vesta'), (5, 'astraea'), (6, 'hebe'),
    (7, 'iris'), (10, 'hygiea'), (16, 'psyche'), (21, 'lutetia'), (52, 'europa-52'),
    (87, 'sylvia'), (243, 'ida'), (253, 'mathilde'), (951, 'gaspra'),
    (433, 'eros'), (1036, 'ganymed'), (1566, 'icarus'), (1862, 'apollo'), (3200, 'phaethon'),
    (4179, 'toutatis'), (25143, 'itokawa'), (65803, 'didymos'), (99942, 'apophis'),
    (101955, 'bennu'), (162173, 'ryugu'), (469219, 'kamooalewa'),
    (624, 'hektor'), (588, 'achilles'), (2060, 'chiron'),
]

PAUSE = 0.5  # seconds between requests

def get_json(url):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if attempt == 5:
                raise
            print(f'retry {attempt + 1} after {e}', file=sys.stderr)
            time.sleep(2 * 2 ** attempt)

# Optional: a directory where each object's sbdb.api answer is kept, so that a rerun after a
# failure doesn't fetch it again (SBDB_CACHE=<dir>).
CACHE = os.environ.get('SBDB_CACHE')

def query(number):
    path = CACHE and os.path.join(CACHE, f'{number}.json')
    if path and os.path.exists(path):
        return json.load(open(path))
    d = get_json(API + '?' + urllib.parse.urlencode(
        {'sstr': str(number), 'phys-par': '1', 'full-prec': '1'}))
    if path:
        os.makedirs(CACHE, exist_ok=True)
        json.dump(d, open(path, 'w'))
    time.sleep(PAUSE)
    return d

def numbered(params, limit):
    """Numbered asteroids from the query API, in its sort order: their numbers."""
    q = {'fields': 'pdes,name', 'sb-kind': 'a', 'sb-ns': 'n', 'limit': str(limit), **params}
    d = get_json(QUERY_API + '?' + urllib.parse.urlencode(q))
    i = d['fields'].index('pdes')
    return [int(row[i]) for row in d['data']]

def slug(name):
    """"Dembowska" → "dembowska"; accents and apostrophes dropped ("Kamo`oalewa" → "kamooalewa")."""
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode()
    plain = re.sub(r"[`'ʻ’]", '', plain.lower())
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-')

def extra_sample(taken_numbers):
    """The 470 of S10-16: (number, id) in list order, none already taken."""
    out = []
    for label, params, count in EXTRA:
        # Over-fetch so that dropping duplicates still leaves `count`.
        found = [n for n in numbered(params, count + 60) if n not in taken_numbers][:count]
        if len(found) < count:
            raise SystemExit(f'{label}: only {len(found)} new asteroids')
        for n in found:
            taken_numbers.add(n)
            out.append((n, None))
        time.sleep(PAUSE)
    return out

def short_name(d):
    """"433 Eros" → "Eros"; "25916 (2001 CP44)" → "2001 CP44" (unnamed objects have no
    shortname, only a fullname)."""
    o = d['object']
    if 'shortname' in o:
        return o['shortname'].split(' ', 1)[1].strip('()')
    return re.search(r'\(([^)]*)\)', o['fullname']).group(1)

FIELD = re.compile(r"(\w+): ('(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"|[-+0-9.eE]+)")

def kept_sample(out_path):
    """The 30 rows already in the output file, as raw field text by ID, and their date."""
    if not os.path.exists(out_path):
        return None, None
    text = open(out_path, encoding='utf-8').read()
    m = re.search(r"SBDB_SAMPLE_FETCHED = '([^']+)'", text) or \
        re.search(r"SBDB_FETCHED = '([^']+)'", text)
    body = text[text.index('ASTEROIDS: readonly AsteroidRow[] = ['):]
    rows = {}
    for block in re.findall(r'\{([^{}]*)\}', body):
        fields = dict(FIELD.findall(block))
        rows[fields['id'].strip("'\"")] = fields
    if not all(body_id in rows for _, body_id in SAMPLE):
        return None, None
    return rows, m.group(1)

def main(out_path, captured, sample_only=False, refetch_sample=False):
    taken_ids = set(re.findall(r"id: '([a-z0-9-]+)'", open(PHYSICAL).read()))
    taken_ids.update(body_id for _, body_id in SAMPLE)
    kept, sample_captured = (None, None) if sample_only or refetch_sample else kept_sample(out_path)
    if kept is None:
        sample_captured = captured
    sample = list(SAMPLE)
    if not sample_only:
        sample += extra_sample({n for n, _ in SAMPLE})
    rows = []
    for number, body_id in sample:
        if kept is not None and body_id in kept:
            rows.append(('raw', kept[body_id]))
            continue
        d = query(number)
        o = d['orbit']
        assert o['equinox'] == 'J2000', o['equinox']
        el = {e['name']: e['value'] for e in o['elements']}
        phys = {p['name']: p['value'] for p in d.get('phys_par', [])}
        name = short_name(d)
        if body_id is None:
            # The name's slug, with the number when another body has it; a<number> when the
            # asteroid has only a provisional designation ("2001 SN263").
            s_ = slug(name)
            if re.match(r'^\d{4} ', name) or not re.match(r'^[a-z]', s_):
                body_id = f'a{number}'
            elif s_ in taken_ids:
                body_id = f'{s_}-{number}'
            else:
                body_id = s_
            taken_ids.add(body_id)
        rows.append((body_id, number, name, o['epoch'], el, phys.get('GM'), phys.get('diameter'),
                     phys.get('H')))
        print(f'{len(rows)}/{len(sample)} {number} {name} -> {body_id}', file=sys.stderr)
    dates = (f'Retrieved {captured}' if sample_captured == captured else
             f'The 30 of S8-20 retrieved {sample_captured}, the other {len(rows) - len(SAMPLE)} '
             f'retrieved {captured}')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(HEADER.format(dates=dates, captured=captured, sample_captured=sample_captured))
        for row in rows:
            if row[0] == 'raw':
                f.write('  { ' + ', '.join(f'{k}: {v}' for k, v in row[1].items()) + ' },\n')
                continue
            body_id, number, name, epoch, el, gm, diameter, h = row
            parts = [f"id: '{body_id}'", f'number: {number}', f'name: {json.dumps(name, ensure_ascii=False)}',
                     f'epochJd: {epoch}', f"a: {el['a']}", f"e: {el['e']}", f"i: {el['i']}",
                     f"om: {el['om']}", f"w: {el['w']}", f"ma: {el['ma']}", f"n: {el['n']}"]
            if gm is not None:
                parts.append(f'gm: {gm}')
            if diameter is not None:
                parts.append(f'diameter: {diameter}')
            elif h is not None:
                # No diameter: the absolute magnitude, for an estimate (S10-16).
                parts.append(f'h: {h}')
            f.write('  { ' + ', '.join(parts) + ' },\n')
        f.write('];\n')

HEADER = """/**
 * The asteroid sample (decisions S8-20 in planning/archive/sprint-8.md and S10-16 in
 * planning/archive/sprint-10.md), transcribed verbatim from JPL's
 * Small-Body Database (https://ssd-api.jpl.nasa.gov/sbdb.api) by `fetch_sbdb.py`: heliocentric
 * ecliptic J2000 osculating elements at their epoch (JD, TDB) — a (AU), e, i, Ω, ω, M (deg) and
 * n (deg/d) — and GM (km³/s²) and diameter (km) where SBDB gives them, and the absolute
 * magnitude H where it gives no diameter.
 *
 * {dates}.
 * Generated: edit fetch_sbdb.py, not this file.
 */

import type {{ BodyId }} from '../../sim/body';

export interface AsteroidRow {{
  id: BodyId;
  number: number;
  name: string;
  epochJd: number;
  a: number;
  e: number;
  i: number;
  om: number;
  w: number;
  ma: number;
  n: number;
  gm?: number;
  diameter?: number;
  /** Absolute magnitude, given only for rows with no diameter. */
  h?: number;
}}

/** When the rows were retrieved: the 30 of S8-20, and the rest (S10-16). */
export const SBDB_SAMPLE_FETCHED = '{sample_captured}';
export const SBDB_FETCHED = '{captured}';

export const ASTEROIDS: readonly AsteroidRow[] = [
"""

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--sample-only' in sys.argv[3:], '--refetch-sample' in sys.argv[3:])
