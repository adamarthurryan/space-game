import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../../foundation/math/time';
import { emptyWorkingSystem, generateSystem, STAGES } from '../generate';
import { stageRng } from '../seed';
import { ruleText } from '../types';
import { evolutionStage } from './evolve';
import { RULES } from './rules';

describe('stage 6, evolution (sprint 15, step 1)', () => {
  it('runs last, after bombardment (S15-1)', () => {
    expect(STAGES.map(([name]) => name)).toEqual([
      'cloud',
      'disk',
      'cores',
      'migration',
      'bombardment',
      'evolution',
    ]);
    expect(STAGES.at(-1)![1]).toBe(evolutionStage);
  });

  it('leaves its input unchanged and draws nothing yet', () => {
    let ws = emptyWorkingSystem('42');
    for (const [name, stage] of STAGES.slice(0, -1)) ws = stage(ws, stageRng('42', name));
    const before = structuredClone(ws);
    const out = evolutionStage(ws);
    expect(out).not.toBe(ws);
    expect(out).toEqual(before);
    expect(ws).toEqual(before);
  });

  it('fills the summary’s new fields with neutral values until it does more', () => {
    const { summary, system } = generateSystem({ seed: '42', epochJd: J2000_JD });
    expect(summary.hidden).toEqual({});
    for (const p of summary.planets) {
      // The envelope is stage 3's until stage 6 strips it (step 4).
      expect(p.envelope).toBe(p.mass.gas / Object.values(p.mass).reduce((t, m) => t + m, 0));
      expect(p.world.temperature).toBe(p.temperature);
      expect(p.world.life).toBe('none');
      // Not on the body yet: that comes with the conversion in step 6.
      expect(system.bodies[p.id]!.world).toBeUndefined();
    }
    for (const b of summary.smallBodies) expect([b.melt, b.brokenCore]).toEqual(['none', false]);
  });
});

describe('ruleText (S15-11)', () => {
  it('gives a rule’s line, or the id itself when it knows none', () => {
    expect(RULES).toEqual([]);
    expect(ruleText('no-such-rule')).toBe('no-such-rule');
  });
});
