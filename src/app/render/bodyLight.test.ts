import { MeshLambertMaterial, ShaderLib, type WebGLProgramParametersWithUniforms } from 'three';
import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import type { Body } from '../../model/system/body';
import { circularSystem, testWorlds } from '../../model/system/testSystem';
import {
  clearAir,
  dustLight,
  glint,
  lightBody,
  looseGround,
  SEA_SLOPES,
  waterByColour,
  type Rgb,
} from './bodyLight';
import { bodyLight } from './bodyStyle';
import { addGlow, removeGlow } from './glowMaterial';

/** The light of a whole disc under a law, the star `phase` (rad) round from behind the eye. */
function wholeDisc(law: (toStar: number, toEye: number) => number, phase: number): number {
  const n = 200;
  let sum = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (2 * (i + 0.5)) / n - 1;
      const y = (2 * (j + 0.5)) / n - 1;
      const z2 = 1 - x * x - y * y;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2);
      sum += law(x * Math.sin(phase) + z * Math.cos(phase), z);
    }
  }
  return sum / (n * n);
}
const lambert = (toStar: number) => Math.max(toStar, 0);

describe('light on loose ground (sprint 16d)', () => {
  it('is Lommel and Seeliger’s on dark dust: a full disc is flat to its edge', () => {
    for (const x of [0.05, 0.3, 0.7, 1]) expect(dustLight(0, x, x)).toBeCloseTo(2 / 3, 10);
    expect(dustLight(0, 0.4, 0.8) / dustLight(0, 0.4, 0.4)).toBeCloseTo(0.8 / 1.2, 10);
    // The Moon's albedo.
    expect(dustLight(0.11, 0.1, 0.1) / dustLight(0.11, 1, 1)).toBeGreaterThan(0.75);
  });

  it('comes near to Lambert’s on bright ice, whose edge darkens', () => {
    expect(dustLight(0.8, 0.1, 0.1) / dustLight(0.8, 1, 1)).toBeLessThan(0.35);
    for (const [s, e] of [
      [1, 1],
      [0.5, 0.8],
      [0.8, 0.5],
    ] as const)
      expect(Math.abs(dustLight(1, s, e) / s - 1)).toBeLessThan(0.2);
  });

  it('sends back as much from a whole full disc as Lambert’s, and about as much at a half', () => {
    for (const albedo of [0, 0.1, 0.4, 0.8, 1]) {
      const over = (phase: number) =>
        wholeDisc((s, e) => dustLight(albedo, s, e), phase) / wholeDisc(lambert, phase);
      expect(Math.abs(over(0) - 1)).toBeLessThan(0.07);
      expect(over(Math.PI / 2)).toBeGreaterThan(0.9);
      expect(over(Math.PI / 2)).toBeLessThan(1.25);
    }
  });

  it('is never more than a third brighter than Lambert’s brightest, and is dark at night', () => {
    for (let s = 0; s <= 1; s += 0.05)
      for (let e = 0; e <= 1; e += 0.05)
        for (const albedo of [0, 0.3, 1])
          expect(dustLight(albedo, s, e)).toBeLessThanOrEqual(4 / 3 + 1e-9);
    expect(dustLight(0.1, -0.01, 0.5)).toBe(0);
    expect(dustLight(0.1, 0, 0)).toBe(0);
  });

  it('is for ground that meteoroids reach through its air', () => {
    expect(looseGround(0, 1.62)).toBe(1);
    // Io's nanobar; then Mars's air, and the Earth's.
    expect(looseGround(1e-9, 1.8)).toBe(1);
    expect(looseGround(0.006, 3.7)).toBe(0);
    expect(looseGround(1, 9.8)).toBe(0);
    // No step between.
    let before = 1;
    for (let p = -8; p < -3; p += 0.05) {
      const now = looseGround(10 ** p, 1.6);
      expect(now).toBeLessThanOrEqual(before);
      expect(before - now).toBeLessThan(0.06);
      before = now;
    }
    expect(before).toBe(0);
  });
});

describe('the glint on water (sprint 16d)', () => {
  const air = clearAir(1, 9.8);
  const at = (angle: number): Rgb => [Math.sin(angle), 0, Math.cos(angle)];
  const eye: Rgb = [0, 0, 1];
  const red = (normal: Rgb, star: Rgb) => glint(normal, star, eye, air)[0];

  it('is as strong straight down as Cox and Munk’s slopes make it', () => {
    const [r, g, b] = glint(eye, eye, eye, air);
    expect(r).toBeCloseTo(0.0211 / (4 * Math.PI * SEA_SLOPES), 4);
    // White there: the light and the map are as seen from above already.
    expect(g / r).toBeCloseTo(1, 1);
    expect(b / r).toBeCloseTo(1, 1);
  });

  it('is brightest half way to the star, and fades softly from there', () => {
    const star = at(1);
    const line = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((off) => red(at(0.5 - off), star));
    for (let k = 1; k < line.length; k++) expect(line[k]!).toBeLessThan(line[k - 1]!);
    expect(line[1]! / line[0]!).toBeGreaterThan(0.7);
    expect(line[5]! / line[0]!).toBeLessThan(0.01);
  });

  it('is stronger, wider and yellower towards the edge of the disc', () => {
    const peak = (phase: number) => {
      const star = at(phase);
      let best: Rgb = [0, 0, 0];
      let wide = 0;
      const all: Rgb[] = [];
      for (let k = 0; k < 300; k++) all.push(glint(at((k / 300) * 1.57), star, eye, air));
      for (const c of all) if (c[0] > best[0]) best = c;
      for (const c of all) if (c[0] > best[0] / 2) wide++;
      return { best, wide, yellow: best[2] / best[0] };
    };
    const [high, low] = [peak(0.8), peak(2.4)];
    expect(low.best[0]).toBeGreaterThan(5 * high.best[0]);
    expect(low.yellow).toBeLessThan(0.75 * high.yellow);
    // Half as bright as the peak over at least as much of the disc's curve on the side that is lit.
    expect(low.wide).toBeGreaterThan(20);
  });

  it('is finite and never negative anywhere, and none at night', () => {
    for (let phase = 0; phase <= 3.14; phase += 0.157) {
      for (let a = -1.57; a <= 1.57; a += 0.05) {
        const c = glint(at(a), at(phase), eye, air);
        for (const part of c) expect(part >= 0 && part < 100).toBe(true);
        if (Math.cos(a - phase) <= 0) expect(c).toEqual([0, 0, 0]);
      }
    }
  });

  it('finds the water in the real Earth’s map by its colour alone', () => {
    const linear = (rgb: Rgb): Rgb => rgb.map((c) => ((c / 255 + 0.055) / 1.055) ** 2.4) as never;
    const sea: Rgb = [30, 59, 118];
    expect(waterByColour(linear(sea))).toBe(1);
    // Lake Superior; then the Amazon, the Sahara, Hudson Bay's south shore, Greenland, the Arctic's pack, Bahaman shoals.
    expect(waterByColour(linear([38, 61, 77]))).toBeGreaterThan(0.2);
    for (const dry of [
      [43, 63, 19],
      [215, 195, 171],
      [80, 75, 61],
      [230, 230, 232],
      [211, 218, 228],
      [101, 148, 114],
    ] as const)
      expect(waterByColour(linear(dry))).toBe(0);
    // A pixel half sea and half ice, as in a small map, isn't made water by its blue.
    const [a, b] = [linear(sea), linear([230, 230, 232])];
    expect(waterByColour([0, 1, 2].map((k) => (a[k]! + b[k]!) / 2) as never)).toBeLessThan(0.5);
  });
});

describe('which light a body has', () => {
  const real = generateRealSystem(SANDBOX_EPOCH_JD).bodies;
  const world = (name: keyof ReturnType<typeof testWorlds>, change = {}): Body => ({
    ...circularSystem().bodies['planet']!,
    world: { ...testWorlds()[name], ...change },
  });

  it('dust on airless bodies, water on the Earth, neither under other air', () => {
    for (const id of ['moon', 'mercury', 'io', 'europa', 'triton'])
      expect(bodyLight(real[id]!, true)).toMatchObject({ dust: { loose: 1 }, water: null });
    expect(bodyLight(real['earth']!, true)).toMatchObject({
      dust: null,
      water: { from: 'colour' },
    });
    for (const id of ['sun', 'venus', 'mars', 'jupiter', 'titan', 'neptune'])
      expect(bodyLight(real[id]!, true)).toEqual({ dust: null, water: null });
    // An asteroid, under a generic map.
    const small = Object.values(real).find((b) => b.class === 'asteroid')!;
    expect(bodyLight(small, false).dust!.loose).toBe(1);
  });

  it('a generated world’s goes by its air and its seas', () => {
    const none = { pressure: 0, main: 'none', gases: {}, oxygen: false };
    expect(bodyLight(world('callisto', { atmosphere: none }), true).dust).toEqual({
      loose: 1,
      albedo: 1,
    });
    const molten = world('callisto', { atmosphere: none, surface: 'molten' });
    expect(bodyLight(molten, true).dust).toBeNull();
    const thick = { pressure: 1, main: 'nitrogen', gases: {}, oxygen: false };
    const wet = world('callisto', { atmosphere: thick, surface: 'ocean', ocean: 'surface' });
    expect(bodyLight(wet, true)).toMatchObject({ dust: null, water: { from: 'alpha', haze: 0 } });
    // The haze of thick air dims it.
    const deep = world('callisto', {
      atmosphere: { ...thick, pressure: 100 },
      surface: 'ocean',
      ocean: 'surface',
    });
    expect(bodyLight(deep, true).water!.haze).toBeCloseTo(0.6, 5);
    // A generic map holds no mask, and a sea under hydrogen or ice isn't seen.
    expect(bodyLight(wet, false).water).toBeNull();
    for (const ocean of ['under-hydrogen', 'under-ice', 'none'])
      expect(bodyLight(world('callisto', { atmosphere: thick, ocean }), true).water).toBeNull();
    const giant = { main: 'hydrogen', gases: {}, oxygen: false };
    expect(bodyLight(world('callisto', { atmosphere: giant }), true)).toEqual({
      dust: null,
      water: null,
    });
  });
});

describe('the shader', () => {
  const compile = (m: MeshLambertMaterial) => {
    const shader = {
      uniforms: {},
      fragmentShader: ShaderLib.lambert.fragmentShader,
    } as unknown as WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(shader, undefined as never);
    return shader;
  };
  const program = (m: MeshLambertMaterial) =>
    JSON.stringify([m.defines, m.customProgramCacheKey(), compile(m).fragmentShader]);
  const dust = (loose: number) => ({ dust: { loose, albedo: 0.3 }, water: null });

  it('is one for all bodies of a sort, with what is their own in uniforms', () => {
    const [a, b] = [new MeshLambertMaterial(), new MeshLambertMaterial()];
    lightBody(a, dust(1));
    lightBody(b, dust(0.4));
    expect(program(a)).toBe(program(b));
    expect(compile(b).uniforms['uLoose']).toEqual({ value: 0.4 });
    lightBody(b, { dust: null, water: { from: 'alpha', air: [0, 0, 0], haze: 0 } });
    expect(program(a)).not.toBe(program(b));
    expect(b.defines).not.toHaveProperty('LOOSE_GROUND');
  });

  it('shows bare ground as the eye takes it, by a factor of the body’s own, white for none', () => {
    const [a, b] = [new MeshLambertMaterial(), new MeshLambertMaterial()];
    lightBody(a, { ...dust(1), white: [0.9, 1.01, 1.15] });
    lightBody(b, dust(1));
    expect(program(a)).toBe(program(b));
    expect(compile(a).uniforms['uWhite']).toEqual({ value: [0.9, 1.01, 1.15] });
    expect(compile(b).uniforms['uWhite']).toEqual({ value: [1, 1, 1] });
    expect(compile(a).fragmentShader).toContain('* uWhite');
  });

  it('goes with a glow, and leaves a plain body three.js’s own', () => {
    const m = new MeshLambertMaterial();
    lightBody(m, dust(1));
    addGlow(m, 0.5);
    expect(compile(m).fragmentShader).toContain('glowByDay');
    expect(compile(m).fragmentShader).toContain('RE_Direct_Body');
    removeGlow(m);
    expect(compile(m).fragmentShader).not.toContain('glowByDay');
    lightBody(m, { dust: null, water: null });
    expect(compile(m).fragmentShader).toBe(ShaderLib.lambert.fragmentShader);
    expect(m.customProgramCacheKey()).toBe('');
  });
});
