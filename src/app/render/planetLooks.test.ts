import { describe, expect, it } from 'vitest';
import { generatedParams, SANDBOX_PARAMS } from '../../generation/scenarios/scenario';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { generateSystem } from '../../generation/systems/generate';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import { fallbackKind, planetLooks } from './planetLooks';

const gen = (seed: string) => generateSystem({ seed, epochJd: SANDBOX_EPOCH_JD });

describe('planetLooks (S13-29)', () => {
  it('gives the real system no looks', () => {
    expect(planetLooks(generateRealSystem(SANDBOX_EPOCH_JD), SANDBOX_PARAMS)).toEqual({});
  });

  it("takes each planet's kind and temperature from the generator's summary", () => {
    for (const seed of ['1', '7', 'Tavira']) {
      const { system, summary } = gen(seed);
      const looks = planetLooks(system, generatedParams(seed));
      expect(Object.keys(looks).sort()).toEqual(summary.planets.map((p) => p.id).sort());
      for (const p of summary.planets) {
        expect(looks[p.id]!.kind).toBe(p.kind);
        expect(looks[p.id]!.temperature).toBeCloseTo(p.temperature, 6);
      }
    }
  });

  it('survives a JSON round trip of the system, as a save', () => {
    const { system } = gen('7');
    const saved = JSON.parse(JSON.stringify(system));
    expect(planetLooks(saved, generatedParams('7'))).toEqual(
      planetLooks(system, generatedParams('7')),
    );
  });

  it('falls back on mass and density when the seed no longer gives the saved planets', () => {
    // Another seed's system under this seed: no planet matches, so every kind is guessed.
    const { system, summary } = gen('1');
    const looks = planetLooks(system, generatedParams('not-the-seed'));
    expect(Object.keys(looks)).toHaveLength(summary.planets.length);
    for (const p of summary.planets) {
      expect(looks[p.id]!.kind).toBe(fallbackKind(system.bodies[p.id]!, looks[p.id]!.temperature));
    }
  });

  it('guesses giants and rock roughly right over many seeds', () => {
    let right = 0;
    let all = 0;
    for (let s = 0; s < 100; s++) {
      const { system, summary } = gen(String(s));
      for (const p of summary.planets) {
        all++;
        const giant = (k: string) => k.endsWith('giant');
        if (giant(fallbackKind(system.bodies[p.id]!, p.temperature)) === giant(p.kind)) right++;
      }
    }
    expect(right / all).toBeGreaterThan(0.9);
  });
});
