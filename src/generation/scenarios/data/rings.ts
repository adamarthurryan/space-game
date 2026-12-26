/**
 * The four giants' rings (S16b-22 in planning/sprint-16b.md), in km from the planet's centre and kg.
 * Each planet has one entry, from the inner edge of its innermost ring counted here to the outer edge
 * of its outermost, with one typical optical depth.
 *
 * Edges and optical depths: NASA's ring fact sheets
 * (https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html, jupringfact, uranringfact and
 * nepringfact).
 *
 * - **Jupiter:** the halo's inner edge to the Thebe ring's outer (the faint Thebe extension, to
 *   280 000, left out). Optical depth: the main ring's, 5 × 10⁻⁶; the gossamer rings' is 10⁻⁷. Mass:
 *   an estimate to an order of magnitude or two, that depth over the main ring in particles of 1 mm.
 *   No measurement was found.
 * - **Saturn:** the C ring's inner edge to the A ring's outer. The narrow F ring at 139 826 and the
 *   D, G and E rings, of depth 10⁻⁵ or less, are left out. Optical depths from 0.05 (C) to 2.5 (B):
 *   1 is typical. Mass: 0.4 Mimas masses, 1.5 × 10¹⁹ kg (Iess et al. 2019, Science 364, aat2965, as
 *   quoted by Durisen & Estrada 2023, arXiv:2305.13578).
 * - **Uranus:** ring 6 to the epsilon ring; the two faint outer ones, to beyond 97 700, are left out.
 *   Its nine narrow rings are thick (0.3 to 2.3) but only 1 to 100 km wide, so the depth given is
 *   their mean over the whole span, about 0.01: "faint", since there are only two kinds. They are of
 *   dark centimetre to metre particles with little dust, much rockier than Saturn's (Tiscareno et al.
 *   2013, arXiv:1302.1253). Mass: that of a 10 to 20 km moonlet of 1 g/cm³, about 10¹⁶ kg (Esposito
 *   et al. 1991, as quoted by Charnoz et al. 2018, arXiv:1703.09741).
 * - **Neptune:** the Galle ring to the Adams ring. Optical depth: the broad Galle and Lassell rings',
 *   10⁻⁴; the narrow Le Verrier and Adams rings' are 0.01 to 0.1. Mass: unknown even to an order of
 *   magnitude, but much less than the Uranian rings' (de Pater et al. 2018, arXiv:1906.11728);
 *   10¹³ kg is a guess.
 *
 * All retrieved 2026-12-26.
 */

import type { Rings } from '../../../model/system/body';

/** By body ID. */
export const RINGS: Readonly<Record<string, Rings>> = {
  jupiter: {
    inner: 89_400,
    outer: 221_900,
    kind: 'faint',
    composition: 'dust',
    mass: 1e11,
    opticalDepth: 5e-6,
  },
  saturn: {
    inner: 74_658,
    outer: 136_780,
    kind: 'bright',
    composition: 'ice',
    mass: 1.5e19,
    opticalDepth: 1,
  },
  uranus: {
    inner: 41_837,
    outer: 51_149,
    kind: 'faint',
    composition: 'rock',
    mass: 1e16,
    opticalDepth: 0.01,
  },
  neptune: {
    inner: 41_900,
    outer: 62_933,
    kind: 'faint',
    composition: 'dust',
    mass: 1e13,
    opticalDepth: 1e-4,
  },
};
