import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { AU_KM, G } from '../../../foundation/math/units';
import { emptyWorkingSystem, runStages } from '../generate';
import { lateTrack, RGB_END } from '../lateStar';
import { KG_PER_EARTH_MASS } from '../physical';
import { stageRng } from '../seed';
import type { HistoryEntry } from '../../../model/system/record';
import { ruleText, type WorkingBody, type WorkingSystem } from '../types';
import { stepTimes } from './evolve';
import {
  BRIGHT_RING_CHANCE,
  BRIGHT_RING_GRAIN,
  drawRings,
  FAINT_RING_CHANCE,
  ICE_RING_TEMPERATURE,
  RING_DENSITY,
  RING_MIN_WIDTH,
  RING_MOON_CLEARANCE,
  ringMass,
  ringsFor,
  ringStep,
  ROCKY_RING_CHANCE,
  rocheLimit,
  type RingDraws,
  type RingPlace,
} from './rings';
import { DISK, SUN } from './testBodies';

/** Mean density, kg/m³, from GM (km³/s²) and mean radius (km). */
const density = (gm: number, radius: number) => gm / G / ((4 / 3) * Math.PI * radius ** 3 * 1e9);
const SATURN_DENSITY = density(37931206, 58232);

const SATURN: RingPlace = {
  kind: 'gas-giant',
  mass: 5.683e26,
  radius: 58232,
  atmosphereHeight: 1000,
  limit: Infinity,
  icy: true,
  settled: 1e7,
  times: [1e8, 1e9, 4.6e9],
  temperatureAt: () => 82,
};
/** A bright ring's draws. */
const BRIGHT: RingDraws = { kind: 0, inner: 0.5, outer: 1, depth: 0.5, grain: 0.5, time: 0.5 };
const FAINT: RingDraws = { ...BRIGHT, kind: 0.5 };
const events = (entries: readonly HistoryEntry[]) => entries.map((h) => h.event);

describe('rocheLimit (S16b-21)', () => {
  it('puts Saturn’s for ice near 140 000 km, at the edge of its main rings', () => {
    const ice = rocheLimit(58232, SATURN_DENSITY, RING_DENSITY.ice);
    expect(ice / 140_000).toBeGreaterThan(0.95);
    expect(ice / 140_000).toBeLessThan(1.05);
    // The A ring ends at 136 780 km.
    expect(Math.abs(ice / 136_780 - 1)).toBeLessThan(0.02);
  });

  it('is nearer for rock, and 2.456 radii where the densities are alike', () => {
    expect(rocheLimit(1, 3000, 3000)).toBeCloseTo(2.456, 12);
    expect(rocheLimit(58232, SATURN_DENSITY, RING_DENSITY.rock)).toBeLessThan(100_000);
  });

  it('has Uranus’s rings inside its limit for rock', () => {
    const rock = rocheLimit(25362, density(5793951, 25362), RING_DENSITY.rock);
    expect(rock).toBeGreaterThan(45_000);
    // Its porous clumps are lighter than the rock here, so its outermost ring lies a little outside.
    expect(rock / 51_149).toBeGreaterThan(0.95);
  });
});

describe('ringMass (S16b-43)', () => {
  it('gives Saturn’s mass from its optical depth and particles of a size in the range', () => {
    const [lo, hi] = BRIGHT_RING_GRAIN;
    const at = (grain: number) => ringMass(74_658, 136_780, 1, grain, RING_DENSITY.ice);
    expect(at(lo)).toBeLessThan(1.5e19);
    expect(at(hi)).toBeGreaterThan(1.5e19);
    expect(at(0.35) / 1.5e19).toBeCloseTo(1, 1);
  });
});

describe('ringsFor (S16b-20, S16b-21)', () => {
  it('gives a Saturn bright ice rings inside the Roche limit, from a torn moon, logged', () => {
    const { rings, entries } = ringsFor(SATURN, BRIGHT);
    expect(rings).toMatchObject({ kind: 'bright', composition: 'ice', origin: 'torn-moon' });
    expect(rings!.inner).toBeGreaterThanOrEqual(1.1 * SATURN.radius);
    const roche = rocheLimit(SATURN.radius, SATURN_DENSITY, RING_DENSITY.ice);
    expect(rings!.outer / roche).toBeCloseTo(1, 3);
    expect(rings!.mass).toBeGreaterThan(1e18);
    expect(rings!.mass).toBeLessThan(1e20);
    expect(events(entries)).toEqual(['rings-formed']);
    expect(entries[0]!.time).toBeGreaterThan(SATURN.settled);
    expect(entries[0]!.time).toBeLessThan(4.6e9);
  });

  it('decides by one draw: bright, then faint, then none', () => {
    const at = (kind: RingPlace['kind'], u: number) =>
      ringsFor({ ...SATURN, kind }, { ...BRIGHT, kind: u }).rings?.kind;
    const bright = BRIGHT_RING_CHANCE['gas-giant'];
    expect(at('gas-giant', bright - 1e-9)).toBe('bright');
    expect(at('gas-giant', bright)).toBe('faint');
    expect(at('ice-giant', bright + FAINT_RING_CHANCE)).toBeUndefined();
    expect(at('sub-neptune', 0.1)).toBe('faint');
    expect(at('rocky', 0)).toBe('faint');
    expect(at('rocky', ROCKY_RING_CHANCE)).toBeUndefined();
  });

  it('gives faint dust rings to a giant, unlogged, and debris rings to a solid planet, logged', () => {
    const giant = ringsFor(SATURN, FAINT);
    expect(giant.rings).toMatchObject({ kind: 'faint', composition: 'dust', origin: 'dust' });
    expect(giant.rings!.outer / SATURN.radius).toBeCloseTo(3.2, 9);
    expect(giant.entries).toEqual([]);
    const earth: RingPlace = {
      ...SATURN,
      kind: 'rocky',
      mass: 5.97e24,
      radius: 6371,
      atmosphereHeight: 120,
      icy: false,
      temperatureAt: () => 255,
    };
    const solid = ringsFor(earth, BRIGHT);
    expect(solid.rings).toMatchObject({ kind: 'faint', composition: 'rock', origin: 'debris' });
    const roche = rocheLimit(6371, density(398600, 6371), RING_DENSITY.rock);
    expect(solid.rings!.outer).toBeLessThanOrEqual(roche * 1.001);
    expect(events(solid.entries)).toEqual(['rings-formed']);
  });

  it('keeps rings within the limit its moons set, and has none without room', () => {
    for (const draws of [BRIGHT, FAINT]) {
      expect(ringsFor({ ...SATURN, limit: 100_000 }, draws).rings!.outer).toBe(100_000);
      expect(ringsFor({ ...SATURN, limit: 60_000 }, draws)).toEqual({ entries: [] });
    }
  });

  it('starts above the atmosphere of a small planet', () => {
    const small: RingPlace = { ...SATURN, kind: 'sub-neptune', radius: 7000, mass: 1.5e25 };
    for (const inner of [0, 1]) {
      const { rings } = ringsFor({ ...small, atmosphereHeight: 2500 }, { ...BRIGHT, inner });
      expect(rings!.inner).toBeGreaterThanOrEqual(9500);
    }
  });

  it('gives a planet too light for a Roche limit clear of it only dust', () => {
    // 100 kg/m³, warm: the limit for rock lies at 0.84 radii.
    const puffy: RingPlace = {
      ...SATURN,
      mass: 100 * (4 / 3) * Math.PI * SATURN.radius ** 3 * 1e9,
      temperatureAt: () => 400,
    };
    const made = ringsFor(puffy, BRIGHT);
    expect(made.rings).toMatchObject({ kind: 'faint', origin: 'dust' });
    expect(made.entries).toEqual([]);
    // 400 kg/m³: the limit for rock is at 1.33 radii, less than a ring's width past 1.1.
    const light = { ...puffy, mass: puffy.mass * 4 };
    expect(ringsFor(light, { ...BRIGHT, outer: 0 }).rings!.kind).toBe('faint');
  });

  it('makes them of rock where it was already too warm for ice, or never icy', () => {
    const warm = ringsFor({ ...SATURN, temperatureAt: () => 200 }, BRIGHT);
    expect(warm.rings).toMatchObject({ kind: 'bright', composition: 'rock' });
    expect(events(warm.entries)).toEqual(['rings-formed']);
    expect(ringsFor({ ...SATURN, icy: false }, BRIGHT).rings!.composition).toBe('rock');
  });

  it('turns ice rings that grew too warm into faint rock ones inside its own limit, logged', () => {
    const heated: RingPlace = {
      ...SATURN,
      temperatureAt: (t) => (t < 1e9 ? 90 : ICE_RING_TEMPERATURE),
    };
    const { rings, entries } = ringsFor(heated, BRIGHT);
    expect(rings).toMatchObject({ kind: 'faint', composition: 'rock', origin: 'torn-moon' });
    expect(rings!.opticalDepth).toBeLessThanOrEqual(1e-3);
    const roche = rocheLimit(SATURN.radius, SATURN_DENSITY, RING_DENSITY.rock);
    expect(rings!.outer).toBeLessThanOrEqual(roche * 1.001);
    expect(rings!.inner).toBeLessThanOrEqual((1 - RING_MIN_WIDTH) * rings!.outer);
    expect(events(entries)).toEqual(['rings-formed', 'ring-ice-lost']);
    expect(entries.map((h) => h.time)[1]).toBe(1e9);
    for (const { event } of entries) expect(ruleText(event)).not.toBe(event);
  });

  it('draws six numbers whatever they are used for', () => {
    const draws = Object.values(drawRings(createRng('rings')));
    expect(draws).toHaveLength(6);
    for (const u of draws) expect(u >= 0 && u < 1).toBe(true);
  });
});

/** Saturn as the generator would hold it, with a Titan so close that it bounds the rings. */
function ringed(a: number, late: boolean, gas = 75): WorkingSystem {
  const planet: WorkingBody = {
    id: 'gen-p1',
    kind: 'gas-giant',
    mass: { iron: 3, rock: 7, water: 8, ices: 2, gas },
    a,
    e: 0.05,
    i: 0,
    formedAt: 9,
    formedTime: 2e6,
  };
  const star = late ? { ...SUN, age: 1e10 * (1 + RGB_END), late: lateTrack(SUN, RGB_END) } : SUN;
  return {
    ...emptyWorkingSystem('ringed'),
    star,
    disk: DISK,
    bodies: [planet],
    moons: [
      {
        id: 'gen-p1-m1',
        planetId: 'gen-p1',
        origin: 'disk',
        mass: { iron: 0, rock: 0.01, water: 0.01, ices: 0, gas: 0 },
        a: 150_000 / AU_KM,
        e: 0.01,
        i: 0,
        plane: 'equator',
        formedAt: 9,
        formedTime: 3e6,
      },
    ],
    worlds: {
      'gen-p1': {
        surface: 'gaseous',
        temperature: 130,
        atmosphere: { main: 'hydrogen' },
      } as unknown as WorkingSystem['worlds'][string],
    },
    history: { 'gen-p1': [{ stage: 'evolution', time: 5e10, event: 'present-day', changes: {} }] },
  };
}

describe('ringStep (S16b-20)', () => {
  const streams = Array.from({ length: 60 }, (_, k) => stageRng(`rings-${k}`, 'evolution'));

  it('keeps rings clear of the innermost major moon, and changes only rings and history', () => {
    const ws = ringed(9.5, false);
    let bright = 0;
    for (const stage of streams) {
      const out = ringStep(ws, stage, stepTimes(SUN));
      expect({ ...out, rings: [], history: ws.history }).toEqual(ws);
      expect(ringStep(ws, stage, stepTimes(SUN))).toEqual(out);
      for (const r of out.rings) {
        expect(r.outer).toBeLessThanOrEqual(RING_MOON_CLEARANCE * 150_000 * 0.99 * (1 + 1e-12));
        if (r.kind !== 'bright') continue;
        bright++;
        expect(r.composition).toBe('ice');
        // Merged into stage 6's entries by time.
        expect(events(out.history['gen-p1']!)).toEqual(['rings-formed', 'present-day']);
      }
    }
    expect(bright).toBeGreaterThan(0);
    // The moon counts because it is major.
    expect(0.02 * KG_PER_EARTH_MASS).toBeGreaterThan(1e19);
  });

  it('loses the ice of rings under a red giant', () => {
    // As heavy as Jupiter: a Saturn's rock would have no room inside its own limit.
    const ws = ringed(9.5, true, 300);
    const star = ws.star!;
    const lost = streams
      .map((stage) => ringStep(ws, stage, stepTimes(star)))
      .filter((out) => events(out.history['gen-p1']!).includes('ring-ice-lost'));
    expect(lost.length).toBeGreaterThan(0);
    for (const out of lost) {
      expect(out.rings[0]).toMatchObject({ kind: 'faint', composition: 'rock' });
      const at = out.history['gen-p1']!.find((h) => h.event === 'ring-ice-lost')!.time;
      expect(at).toBeGreaterThan(star.late!.turnoff);
    }
  });

  it('gives none to a planet locked to its star (S16b-44)', () => {
    const ws = ringed(0.05, false);
    for (const stage of streams) expect(ringStep(ws, stage, stepTimes(SUN))).toEqual(ws);
  });

  it('puts none on what a red giant swallowed', () => {
    let swallowed = 0;
    for (let k = 0; k < 600 && swallowed < 1; k++) {
      const ws = runStages(`seed-${k}`);
      if (!ws.swallowed) continue;
      swallowed++;
      const left = new Set(ws.bodies.map((b) => b.id));
      for (const r of ws.rings) expect(left.has(r.planetId)).toBe(true);
    }
    expect(swallowed).toBe(1);
  });
});
