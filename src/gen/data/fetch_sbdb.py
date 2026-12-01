"""Fetches the asteroid sample from JPL's Small-Body Database and writes
src/gen/data/asteroids.ts: the 30 of sprint 8 (decision S8-20 in planning/sprint-8.md), then the
470 more of sprint 10 (S10-16 in planning/sprint-10.md) chosen with the SBDB query API: the 300
largest numbered main-belt asteroids by diameter, the 150 brightest numbered near-Earth asteroids
(lowest H) and the 20 largest Jupiter trojans, without the 30 or each other.

Usage: python3 src/gen/data/fetch_sbdb.py src/gen/data/asteroids.ts <capture date> [--sample-only]
Needs network access to ssd-api.jpl.nasa.gov. `--sample-only` writes the 30 alone (sprint 8's
file). The numbers are written exactly as SBDB prints them: heliocentric ecliptic J2000
osculating elements at their epoch (TDB), and GM and diameter where SBDB has them.
"""
import json, re, sys, time, urllib.parse, urllib.request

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
PHYSICAL = 'src/gen/data/physical.ts'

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

def get_json(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)

def query(number):
    return get_json(API + '?' + urllib.parse.urlencode(
        {'sstr': str(number), 'phys-par': '1', 'full-prec': '1'}))

def numbered(params, limit):
    """Numbered asteroids from the query API, in its sort order: their numbers."""
    q = {'fields': 'pdes,name', 'sb-kind': 'a', 'sb-ns': 'n', 'limit': str(limit), **params}
    d = get_json(QUERY_API + '?' + urllib.parse.urlencode(q))
    i = d['fields'].index('pdes')
    return [int(row[i]) for row in d['data']]

def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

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
        time.sleep(0.3)
    return out

def short_name(d):
    """"433 Eros" → "Eros"; "153591 (2001 SN263)" → "2001 SN263"."""
    return d['object']['shortname'].split(' ', 1)[1].strip('()')

def main(out_path, captured, sample_only=False):
    taken_ids = set(re.findall(r"id: '([a-z0-9-]+)'", open(PHYSICAL).read()))
    taken_ids.update(body_id for _, body_id in SAMPLE)
    sample = list(SAMPLE)
    if not sample_only:
        sample += extra_sample({n for n, _ in SAMPLE})
    rows = []
    for number, body_id in sample:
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
        rows.append((body_id, number, name, o['epoch'], el, phys.get('GM'), phys.get('diameter')))
        time.sleep(0.3)
    with open(out_path, 'w') as f:
        f.write(HEADER.format(captured=captured))
        for body_id, number, name, epoch, el, gm, diameter in rows:
            parts = [f"id: '{body_id}'", f'number: {number}', f'name: {json.dumps(name, ensure_ascii=False)}',
                     f'epochJd: {epoch}', f"a: {el['a']}", f"e: {el['e']}", f"i: {el['i']}",
                     f"om: {el['om']}", f"w: {el['w']}", f"ma: {el['ma']}", f"n: {el['n']}"]
            if gm is not None:
                parts.append(f'gm: {gm}')
            if diameter is not None:
                parts.append(f'diameter: {diameter}')
            f.write('  { ' + ', '.join(parts) + ' },\n')
        f.write('];\n')

HEADER = """/**
 * The asteroid sample (decisions S8-20 in planning/sprint-8.md and S10-16 in
 * planning/sprint-10.md), transcribed verbatim from JPL's
 * Small-Body Database (https://ssd-api.jpl.nasa.gov/sbdb.api) by `fetch_sbdb.py`: heliocentric
 * ecliptic J2000 osculating elements at their epoch (JD, TDB) — a (AU), e, i, Ω, ω, M (deg) and
 * n (deg/d) — and GM (km³/s²) and diameter (km) where SBDB gives them.
 *
 * Retrieved {captured}. Generated: edit fetch_sbdb.py, not this file.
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
}}

export const SBDB_FETCHED = '{captured}';

export const ASTEROIDS: readonly AsteroidRow[] = [
"""

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--sample-only' in sys.argv[3:])
