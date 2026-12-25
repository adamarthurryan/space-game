"""Fetches the sprint-8 asteroid fixture from JPL Horizons and writes
src/generation/scenarios/fixtures/horizonsAsteroids.ts (test 33 in planning/archive/sprint-8.md).

Usage: python3 src/generation/scenarios/fixtures/fetch_horizons_asteroids.py src/generation/scenarios/fixtures/horizonsAsteroids.ts <capture date>
Needs network access. Heliocentric (500@10) ecliptic J2000 vectors for Vesta, Eros and Bennu, and
(sprint 10, S10-16) Interamnia, 25916 (2001 CP44) and Patroclus, at their SBDB element epoch and
ten Julian years later, copied verbatim.
"""
import json, sys, time, urllib.parse, urllib.request

API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
COMMON = dict(format='json', EPHEM_TYPE='VECTORS', REF_PLANE='ECLIPTIC', REF_SYSTEM='ICRF',
              OUT_UNITS='KM-S', TIME_TYPE='TDB', VEC_TABLE='2', CSV_FORMAT='YES', OBJ_DATA='NO',
              CENTER="'500@10'")
# (id, Horizons command, SBDB element epoch)
TARGETS = [('vesta', "'4;'", 2461200.5), ('eros', "'433;'", 2461200.5), ('bennu', "'101955;'", 2455562.5),
           # Sprint 10's 470 (S10-16): a main-belt asteroid, a near-Earth asteroid with only a
           # provisional designation, and a Jupiter trojan.
           ('interamnia', "'704;'", 2461200.5), ('a25916', "'25916;'", 2461200.5),
           ('patroclus', "'617;'", 2461200.5)]

def query(command, jds):
    params = dict(COMMON, COMMAND=command, TLIST=' '.join(f"'{j:.1f}'" for j in jds))
    url = API + '?' + urllib.parse.urlencode(params)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=120) as resp:
                d = json.load(resp)
            break
        except Exception as e:
            print('retry', command, e, file=sys.stderr); time.sleep(3)
    r = d['result']
    if '$$SOE' not in r:
        raise SystemExit(f'No data for {command}:\n{r[-1500:]}')
    rows = []
    for line in r[r.index('$$SOE') + 5:r.index('$$EOE')].strip().splitlines():
        f = [x.strip() for x in line.split(',')]
        rows.append(dict(jd=f[0], r=f[2:5], v=f[5:8]))
    return rows

out = []
for body_id, command, epoch in TARGETS:
    for row in query(command, [epoch, epoch + 3652.5]):
        out.append(f"  {{ id: '{body_id}', jd: {row['jd']}, r: [{', '.join(row['r'])}], v: [{', '.join(row['v'])}] }},")
with open(sys.argv[1], 'w') as f:
    f.write(f"""/**
 * Heliocentric ecliptic J2000 vectors (km, km/s) of six asteroids from JPL Horizons
 * ({API}, CENTER='500@10', REF_PLANE=ECLIPTIC, TIME_TYPE=TDB), at their SBDB element epoch and
 * ten Julian years later, copied verbatim. Captured {sys.argv[2]} by fetch_horizons_asteroids.py,
 * so that tests never use the network.
 */

export interface AsteroidVector {{
  id: string;
  /** JD, TDB. */
  jd: number;
  r: readonly [number, number, number];
  v: readonly [number, number, number];
}}

export const HORIZONS_ASTEROIDS: readonly AsteroidVector[] = [
""" + '\n'.join(out) + '\n];\n')
