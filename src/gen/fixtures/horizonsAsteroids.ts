/**
 * Heliocentric ecliptic J2000 vectors (km, km/s) of three asteroids from JPL Horizons
 * (https://ssd.jpl.nasa.gov/api/horizons.api, CENTER='500@10', REF_PLANE=ECLIPTIC, TIME_TYPE=TDB), at their SBDB element epoch and
 * ten Julian years later, copied verbatim. Captured 2026-11-29 by fetch_horizons_asteroids.py,
 * so that tests never use the network.
 */

export interface AsteroidVector {
  id: string;
  /** JD, TDB. */
  jd: number;
  r: readonly [number, number, number];
  v: readonly [number, number, number];
}

export const HORIZONS_ASTEROIDS: readonly AsteroidVector[] = [
  {
    id: 'vesta',
    jd: 2461200.5,
    r: [3.394417794091746e8, -8.138897624746057e7, -3.891717419691554e7],
    v: [6.096774074893688, 1.847131815658989e1, -1.290752094501381],
  },
  {
    id: 'vesta',
    jd: 2464853.0,
    r: [-1.234584605726775e8, -2.958341883404361e8, 2.374282639937854e7],
    v: [1.950573509137864e1, -8.063767014291765, -2.137386057432858],
  },
  {
    id: 'eros',
    jd: 2461200.5,
    r: [-1.733830319358056e8, -1.032308946749103e8, -3.852532749381296e7],
    v: [8.353170444746741, -2.474053445733561e1, -1.344165154492732],
  },
  {
    id: 'eros',
    jd: 2464853.0,
    r: [1.339752797500122e8, 1.404580441010494e8, 3.629356970654336e7],
    v: [-2.280106772513499e1, 1.455057996868909e1, -2.0412975610416],
  },
  {
    id: 'bennu',
    jd: 2455562.5,
    r: [-1.781652822075571e8, -3.521926567292057e7, -3.043647283240642e6],
    v: [1.523537150661212e-1, -2.58115062954121e1, -2.727629770472012],
  },
  {
    id: 'bennu',
    jd: 2459215.0,
    r: [5.477104512173298e7, -1.831816043944516e8, -1.955425007427938e7],
    v: [2.205618267738958e1, 1.02785541658829e1, 1.004310970789311],
  },
];
