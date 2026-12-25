import { describe, expect, it } from 'vitest';
import { next } from '../../foundation/math/rng';
import { bodyRng, normaliseSeed, seedProblem, stageRng } from './seed';

describe('seeds (S13-2)', () => {
  it('trims, and treats 42 and "42" alike', () => {
    expect(normaliseSeed('  Tavira ')).toBe('Tavira');
    expect(normaliseSeed(42)).toBe('42');
    expect(stageRng(42, 'cloud')).toEqual(stageRng(' 42', 'cloud'));
  });

  it('refuses empty, too long, slashed and non-finite seeds with a reason', () => {
    for (const bad of ['', '   ', 'a'.repeat(41), 'a/b', NaN, Infinity]) {
      expect(seedProblem(bad), String(bad)).not.toBeNull();
      expect(() => normaliseSeed(bad)).toThrow(RangeError);
    }
    expect(seedProblem('a'.repeat(40))).toBeNull();
    expect(seedProblem('x')).toBeNull();
  });
});

describe('streams (S13-3)', () => {
  it('a stage stream does not depend on draws from another', () => {
    const disk = next(stageRng('s', 'disk'));
    const cloud = stageRng('s', 'cloud');
    for (let k = 0; k < 100; k++) next(cloud);
    expect(next(stageRng('s', 'disk'))).toBe(disk);
  });

  it('streams of stages, bodies and seeds differ', () => {
    const a = stageRng('s', 'cores');
    const draws = [
      next(stageRng('s', 'cloud')),
      next(stageRng('s', 'disk')),
      next(stageRng('t', 'disk')),
      next(bodyRng(a, 'gen-p1')),
      next(bodyRng(a, 'gen-p2')),
    ];
    expect(new Set(draws).size).toBe(draws.length);
    // A body's stream does not depend on draws from its stage's stream.
    const p1 = next(bodyRng(stageRng('s', 'cores'), 'gen-p1'));
    next(a);
    expect(next(bodyRng(a, 'gen-p1'))).toBe(p1);
  });
});
