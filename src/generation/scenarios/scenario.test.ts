import { DEFAULT_DROP_ON } from '../../model/sim/clock';
import { describe, expect, it } from 'vitest';
import { jdFromCalendar } from '../../foundation/math/time';
import { validateBodySystem } from '../../model/system/body';
import {
  createSandboxWorld,
  createScenario,
  DEFAULT_IMPACT_LEAD,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
  scenarioSeed,
} from './scenario';
import { ASTEROIDS } from './data/asteroids';

describe('sandbox scenario', () => {
  it('starts at 2030-01-01 00:00 TDB', () => {
    expect(SANDBOX_EPOCH_JD).toBe(
      jdFromCalendar({ year: 2030, month: 1, day: 1, hour: 0, minute: 0, second: 0 }),
    );
  });

  it('builds a valid real system with the clock at 0', () => {
    const w = createSandboxWorld();
    expect(w.system.epochJd).toBe(SANDBOX_EPOCH_JD);
    expect(validateBodySystem(w.system)).toEqual([]);
    expect(w.clock).toEqual({
      t: 0,
      warpIndex: 0,
      resumeWarpIndex: 0,
      dropOn: DEFAULT_DROP_ON,
      warpTo: null,
    });
    expect(Object.keys(w.system.bodies)).toHaveLength(31 + ASTEROIDS.length);
  });

  it('is deterministic', () => {
    expect(createSandboxWorld()).toEqual(createSandboxWorld());
  });

  it('has the default impact alarm, (S6-23)', () => {
    const w = createSandboxWorld();
    expect(Object.values(w.alarms)).toEqual([
      {
        id: 'alarm-1',
        seq: 1,
        scope: { kind: 'global' },
        trigger: { kind: 'event-type', type: 'impact' },
        leadTime: DEFAULT_IMPACT_LEAD,
        enabled: true,
        isDefault: true,
        fired: {},
      },
    ]);
  });
});

describe('createScenario (S10-6)', () => {
  it('makes the sandbox from its params, with seed 0', () => {
    expect(createScenario(SANDBOX_PARAMS)).toEqual(createSandboxWorld());
    expect(scenarioSeed(SANDBOX_PARAMS)).toBe(0);
    expect(scenarioSeed({ kind: 'stress', ships: 100, seed: 7 })).toBe(7);
    const later = createScenario({ kind: 'sandbox', epochJd: SANDBOX_EPOCH_JD + 10 });
    expect(later.system.epochJd).toBe(SANDBOX_EPOCH_JD + 10);
  });
});
