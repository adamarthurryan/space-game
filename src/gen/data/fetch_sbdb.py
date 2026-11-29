"""Fetches the sprint-8 asteroid sample from JPL's Small-Body Database and writes
src/gen/data/asteroids.ts (decision S8-20 in planning/sprint-8.md).

Usage: python3 src/gen/data/fetch_sbdb.py src/gen/data/asteroids.ts <capture date>
Needs network access to ssd-api.jpl.nasa.gov. The numbers are written exactly as SBDB prints
them: heliocentric ecliptic J2000 osculating elements at their epoch (TDB), and GM and
diameter where SBDB has them.
"""
import json, sys, time, urllib.parse, urllib.request

API = 'https://ssd-api.jpl.nasa.gov/sbdb.api'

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

def query(number):
    url = API + '?' + urllib.parse.urlencode({'sstr': str(number), 'phys-par': '1', 'full-prec': '1'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)

def main(out_path, captured):
    rows = []
    for number, body_id in SAMPLE:
        d = query(number)
        o = d['orbit']
        assert o['equinox'] == 'J2000', o['equinox']
        el = {e['name']: e['value'] for e in o['elements']}
        phys = {p['name']: p['value'] for p in d.get('phys_par', [])}
        name = d['object']['shortname'].split(' ', 1)[1]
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
 * The asteroid sample (decision S8-20 in planning/sprint-8.md), transcribed verbatim from JPL's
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
    main(sys.argv[1], sys.argv[2])
