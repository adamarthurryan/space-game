import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { starFor } from './cloud';
import {
  DISK_SHARE_MEDIAN,
  DISK_SHARE_RANGE,
  DISK_SHARE_SD_DEX,
  DISK_SHARE_STAR_EXPONENT,
  diskLifetime,
  diskShare,
  diskStage,
  diskTemperature,
  iceLinesFor,
  ICE_LINE_TEMPERATURE,
  LIFETIME_EFOLD,
  LIFETIME_RANGE,
} from './disk';
import { emptyWorkingSystem } from './generate';
import type { IceLines } from '../../model/system/record';
import { STAR_ID } from './types';

const withStar = (mass: number) => ({
  ...emptyWorkingSystem('d'),
  star: starFor('G', mass, 2e9, 1, 1),
});

describe('the disk (S13-14, S13-15)', () => {
  it("the Sun's ice lines", () => {
    const lines = iceLinesFor(1);
    expect(lines.water).toBeCloseTo(2.71, 2);
    expect(lines.ammonia).toBeCloseTo(10.85, 2);
    expect(lines.carbonDioxide).toBeCloseTo(12.25, 2);
    expect(lines.methane).toBeCloseTo(87.1, 1);
    expect(diskTemperature(1, 1)).toBe(280);
    for (const k of Object.keys(lines) as (keyof IceLines)[]) {
      expect(diskTemperature(1, lines[k])).toBeCloseTo(ICE_LINE_TEMPERATURE[k], 9);
    }
  });

  it("matches the plan's worked values", () => {
    // [star mass, water line, ammonia line]
    const rows: [number, number, number][] = [
      [0.3, 0.29, 1.2],
      [0.6, 0.86, 3.4],
      [1.0, 2.7, 10.9],
      [1.06, 3.1, 12.4],
    ];
    for (const [m, water, ammonia] of rows) {
      const ws = diskStage(withStar(m), createRng('w'));
      expect(Math.abs(ws.disk!.iceLines.water - water), `water(${m})`).toBeLessThan(0.05 * water);
      expect(Math.abs(ws.disk!.iceLines.ammonia - ammonia), `NH3(${m})`).toBeLessThan(
        0.05 * ammonia,
      );
    }
  });

  it('keeps its draws in range, with the edges in order', () => {
    for (let k = 0; k < 500; k++) {
      const m = 0.15 + (k / 500) * 1.05;
      const ws = diskStage(withStar(m), createRng(`d${k}`));
      const d = ws.disk!;
      expect(d.mass / m).toBeGreaterThanOrEqual(DISK_SHARE_RANGE[0]);
      expect(d.mass / m).toBeLessThanOrEqual(DISK_SHARE_RANGE[1]);
      expect(d.lifetime).toBeGreaterThanOrEqual(LIFETIME_RANGE[0]);
      expect(d.lifetime).toBeLessThanOrEqual(LIFETIME_RANGE[1]);
      expect(d.innerEdge).toBeGreaterThan(0);
      expect(d.innerEdge).toBeLessThan(d.iceLines.water);
      expect(d.outerEdge).toBeGreaterThan(d.iceLines.ammonia);
    }
  });

  it('takes its mass from surveys: a share ∝ M★^0.6, 0.6 dex wide, within its limits (S16c-48)', () => {
    expect(diskShare(1, 0)).toBeCloseTo(DISK_SHARE_MEDIAN, 12);
    // Disk mass ∝ M★^1.6: the share of a 0.3 M☉ star's median disk is 0.3^0.6 of the Sun's.
    expect(diskShare(0.3, 0) / diskShare(1, 0)).toBeCloseTo(0.3 ** DISK_SHARE_STAR_EXPONENT, 12);
    expect(DISK_SHARE_STAR_EXPONENT).toBe(0.6);
    expect(diskShare(1, 1) / diskShare(1, 0)).toBeCloseTo(10 ** DISK_SHARE_SD_DEX, 9);
    expect(diskShare(1.5, 5)).toBe(DISK_SHARE_RANGE[1]);
    expect(diskShare(0.1, -5)).toBe(DISK_SHARE_RANGE[0]);
    // Drawn: the median share and its spread in dex, round a 0.5 M☉ star.
    const dex: number[] = [];
    for (let k = 0; k < 4000; k++) {
      const ws = diskStage(withStar(0.5), createRng(`s${k}`));
      dex.push(Math.log10(ws.disk!.mass / 0.5));
    }
    dex.sort((a, b) => a - b);
    const median = dex[dex.length >> 1]!;
    const expected = Math.log10(DISK_SHARE_MEDIAN) + DISK_SHARE_STAR_EXPONENT * Math.log10(0.5);
    expect(Math.abs(median - expected)).toBeLessThan(0.04);
    const spread =
      (dex[Math.floor(0.8413 * dex.length)]! - dex[Math.floor(0.1587 * dex.length)]!) / 2;
    expect(Math.abs(spread - DISK_SHARE_SD_DEX)).toBeLessThan(0.04);
  });

  it('lives an exponential time of 2.5 Myr, from 0.5 to 20 Myr (S16c-48)', () => {
    expect(LIFETIME_EFOLD).toBe(2.5e6);
    expect(diskLifetime(0)).toBe(LIFETIME_RANGE[0]);
    expect(diskLifetime(1 - Math.exp(-1))).toBeCloseTo(LIFETIME_EFOLD, 3);
    expect(diskLifetime(1 - 1e-12)).toBe(LIFETIME_RANGE[1]);
    // The share of disks still there at t falls as exp(−t / 2.5 Myr) (Mamajek 2009), past the floor.
    const lives: number[] = [];
    for (let k = 0; k < 4000; k++)
      lives.push(diskStage(withStar(1), createRng(`l${k}`)).disk!.lifetime);
    for (const t of [1e6, 2.5e6, 5e6]) {
      const left = lives.filter((x) => x > t).length / lives.length;
      expect(Math.abs(left - Math.exp(-t / LIFETIME_EFOLD)), `${t}`).toBeLessThan(0.025);
    }
    // The lifetime doesn't depend on the star's mass (the evidence is mixed).
    const light = diskStage(withStar(0.3), createRng('same')).disk!.lifetime;
    expect(diskStage(withStar(1.2), createRng('same')).disk!.lifetime).toBe(light);
  });

  it('needs the star, and leaves its input unchanged (S13-4)', () => {
    expect(() => diskStage(emptyWorkingSystem('d'), createRng('d'))).toThrow(/stage 1/);
    const input = withStar(1);
    const copy = structuredClone(input);
    const out = diskStage(input, createRng('d'));
    expect(input).toEqual(copy);
    expect(out.history[STAR_ID]!.map((h) => h.event)).toEqual(['disk-formed', 'gas-dispersed']);
  });
});
