import { describe, expect, it } from 'vitest';
import { SENSORS } from '../../foundation/content/telescopes';
import {
  addedBy,
  FIRST_LOOK,
  firstLook,
  gathered,
  grain,
  lasts,
  lightTime,
  noiseOfMean,
  pauseAfter,
  progressOf,
  repeats,
  sliceOf,
  worthOf,
  type Stack,
} from './index';

const stack = (seconds: number, subframes: number, filters = 1): Stack => ({
  exposure: { seconds },
  subframes,
  filters,
});
const { ccd } = SENSORS;

describe('exposures that take game time (sprint 16e’s step 14d)', () => {
  it('a colour picture takes three times as long, its filters in turns', () => {
    const colours = stack(10, 4, 3);
    expect([lightTime(colours), lasts(colours)]).toEqual([40, 120]);
    const after = (ran: number) => [0, 1, 2].map((k) => gathered(colours, k, ran));
    expect(after(25).map((d) => d.subframes)).toEqual([1, 1, 0.5]);
    expect(after(35).map((d) => d.subframes)).toEqual([1.5, 1, 1]);
    expect(after(35).map((d) => d.reads)).toEqual([2, 1, 1]);
    expect(after(120)).toEqual([0, 1, 2].map(() => ({ subframes: 4, reads: 4 })));
    expect(after(1e9)).toEqual(after(120));
    expect(progressOf(colours, 35)).toEqual({ share: 35 / 120, subframe: 1, filter: 0 });
    expect(progressOf(colours, 120)).toEqual({ share: 1, subframe: 3, filter: 2 });
  });

  it('slices add up to the whole however the time is cut, one or thousands of subframes at once', () => {
    for (const taken of [stack(10, 4, 3), stack(0.004, 90_000, 1), stack(7.3, 1, 3)]) {
      const all = lasts(taken);
      for (const cuts of [1, 2, 7, 1000])
        for (let k = 0; k < taken.filters; k++) {
          let [worth, reads, light] = [0, 0, 0];
          for (let n = 0; n < cuts; n++) {
            const slice = sliceOf(taken, k, (all * n) / cuts, (all * (n + 1)) / cuts);
            worth += worthOf(slice);
            reads += slice.reads;
            // A pixel that is full at 70% of a subframe.
            light += addedBy(1000, slice, ccd, { unwanted: 0, room: 700 }, 0);
          }
          expect(worth / taken.subframes).toBeCloseTo(1, 6);
          expect(reads).toBe(taken.subframes);
          expect(light / taken.subframes / 700).toBeCloseTo(1, 6);
        }
    }
  });

  it('the grain of a stack is what its subframes’ sum has, added in one draw or one by one', () => {
    const [unwanted, room, each] = [5, 60_000, 40];
    const spreadOf = (cuts: number) => {
      const taken = stack(1, 64);
      const draws = Array.from({ length: 3000 }, (_, pixel) => {
        let sum = 0;
        for (let n = 0; n < cuts; n++) {
          const slice = sliceOf(taken, 0, (64 * n) / cuts, (64 * (n + 1)) / cuts);
          sum += addedBy(each, slice, ccd, { unwanted, room }, grain(pixel, n, 3)[0]);
        }
        return sum / 64;
      });
      const mean = draws.reduce((a, b) => a + b) / draws.length;
      expect(mean).toBeCloseTo(each, 0);
      return Math.sqrt(draws.reduce((a, v) => a + (v - mean) ** 2, 0) / draws.length);
    };
    const asked = noiseOfMean(each, ccd, unwanted, { subframes: 64, reads: 64 });
    expect(asked).toBeCloseTo(Math.sqrt((45 + 3.1 ** 2) / 64), 9);
    for (const cuts of [1, 16, 64, 200]) expect(spreadOf(cuts) / asked).toBeCloseTo(1, 1);
  });

  it('a full pixel has no grain, and the next subframe starts empty', () => {
    const taken = stack(10, 2);
    const add = (from: number, to: number) =>
      addedBy(1e6, sliceOf(taken, 0, from, to), ccd, { unwanted: 0, room: 65_000 }, 2);
    expect(add(0, 5)).toBe(65_000);
    expect(add(5, 10)).toBe(0);
    expect(add(10, 20)).toBe(65_000);
  });

  it('a first look is all of a short exposure, and else a share of it that no camera’s shortest forbids', () => {
    expect(firstLook(stack(0.004, 1), 1e-5)).toEqual({ subframes: 1, reads: 1 });
    expect(firstLook(stack(0.1, 3, 3), 1e-5)).toEqual({ subframes: 3, reads: 3 });
    expect(firstLook(stack(0.1, 50), 1e-5)).toEqual({ subframes: 10, reads: 10 });
    expect(firstLook(stack(60, 20, 3), 1e-5)).toEqual({
      subframes: expect.closeTo(FIRST_LOOK / 180, 12),
      reads: 1,
    });
    expect(firstLook(stack(10.7, 1, 1), 10.7)).toEqual({ subframes: 1, reads: 1 });
    // It has the noise of a reading, in a subframe's units.
    expect(noiseOfMean(0, ccd, 0, { subframes: 0.01, reads: 1 })).toBeCloseTo(310, 9);
  });

  it('short ones follow each other by themselves and long ones stay, unless it is chosen', () => {
    const [short, long] = [stack(0.004, 1, 3), stack(60, 20, 3)];
    expect([repeats(null, short, 1e-5), repeats(null, long, 1e-5)]).toEqual([true, false]);
    // And only long ones wait for the camera to be read out.
    const camera = { shortest: 1e-5, readout: 96 };
    expect([pauseAfter(short, camera), pauseAfter(long, camera)]).toEqual([0, 96]);
    expect([repeats(false, short, 1e-5), repeats(true, long, 1e-5)]).toEqual([false, true]);
  });
});
