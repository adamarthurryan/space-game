import { MeshLambertMaterial, ShaderLib, type WebGLProgramParametersWithUniforms } from 'three';
import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { caught } from './twilight';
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
  airLight,
  airOver,
  airThrough,
  createOverhead,
  seaSlopes,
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
  const air = { air: clearAir(1, 9.8), inMap: true };
  const at = (angle: number): Rgb => [Math.sin(angle), 0, Math.cos(angle)];
  const eye: Rgb = [0, 0, 1];
  const red = (normal: Rgb, star: Rgb) => glint(normal, star, eye, air)[0];

  it('is as strong straight down as Cox and Munk’s slopes make it', () => {
    // The mean of slopes that gust and lull, twice a Gaussian's peak, less what glare takes.
    const whole = 0.0211 / (2 * Math.PI * seaSlopes(7));
    const [r, g, b] = glint(eye, eye, eye, air);
    expect(r).toBeGreaterThan(0.7 * whole);
    expect(r).toBeLessThan(whole);
    // White there: the light and the map are as seen from above already.
    expect(g / r).toBeCloseTo(1, 1);
    expect(b / r).toBeCloseTo(1, 1);
  });

  it('is brightest half way to the star, and fades softly from there', () => {
    const star = at(1);
    const line = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((off) => red(at(0.5 - off), star));
    for (let k = 1; k < line.length; k++) expect(line[k]!).toBeLessThan(line[k - 1]!);
    // Its heart is smaller than a Gaussian's, which fell by a quarter here (the user's wish).
    expect(line[1]! / line[0]!).toBeGreaterThan(0.45);
    expect(line[5]! / line[0]!).toBeLessThan(0.02);
    // A small heart in a wide skirt: at a tenth of its height it is over twice as wide as at a half, where a Gaussian's is 1.8.
    const width = (share: number) => {
      let off = 0;
      while (red(at(0.5 - off), star) > share * line[0]!) off += 0.002;
      return off;
    };
    expect(width(0.1) / width(0.5)).toBeGreaterThan(2);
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
    // It never burns out (the user's wish; before step 9a a thin crescent's was over five times as bright as
    // this, all of it white): white ground square to the star sends back 1/π.
    expect(low.best[0]).toBeGreaterThan(1.5 * high.best[0]);
    expect(peak(2.8).best[0]).toBeLessThan(1.1 / Math.PI);
    expect(low.yellow).toBeLessThan(0.75 * high.yellow);
    // Half as bright as the peak over at least as much of the disc's curve on the side that is lit.
    expect(low.wide).toBeGreaterThan(20);
  });

  it('is broad and dull where it blows, small and bright in a lull', () => {
    const star = at(1);
    const [calm, windy] = [3, 14].map(
      (w) => (off: number) => glint(at(0.5 - off), star, eye, air, w)[0],
    );
    expect(calm!(0)).toBeGreaterThan(1.8 * windy!(0));
    expect(calm!(0.35)).toBeLessThan(windy!(0.35));
  });

  it('goes red and out under deep air, whose way straight down counts too where the map leaves it out', () => {
    const thin = glint(eye, eye, eye, { air: clearAir(1, 9.8), inMap: false });
    const deep = glint(eye, eye, eye, { air: clearAir(20, 9.8), inMap: false });
    expect(deep[2] / deep[0]).toBeLessThan(0.1 * (thin[2] / thin[0]));
    expect(deep[0]).toBeLessThan(0.3 * thin[0]);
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

describe('the light of the air (sprint 16d’s step 9a)', () => {
  it('is Rayleigh’s, by weight and gas', () => {
    const [r, g, b] = clearAir(1.01325, 9.81);
    expect([r, g, b].map((c) => +c.toFixed(3))).toEqual([0.041, 0.098, 0.235]);
    const co2 = clearAir(1.01325, 9.81, { 'carbon-dioxide': 1.01325 });
    expect(co2[2] / b).toBeCloseTo(1.65, 5);
    // By what each weighs: a tenth of hydrogen is next to nothing.
    const mixed =
      clearAir(1, 9.81, { nitrogen: 0.9, hydrogen: 0.1 })[2] /
      clearAir(1, 9.81, { nitrogen: 1 })[2];
    expect(mixed).toBeLessThan(1.05);
    expect(clearAir(1, 4.9)[0]).toBeCloseTo(2 * clearAir(1, 9.8)[0], 10);
  });

  it('is none in no air and white in the deepest, and hides the ground as it comes', () => {
    for (const [s, e] of [
      [1, 1],
      [0.5, 0.9],
      [0.9, 0.3],
    ] as const) {
      expect(airLight(0, s, e)).toBe(0);
      expect(airThrough(0, s, e)).toBe(1);
      let before = 0;
      for (const depth of [0.05, 0.2, 1, 5, 50]) {
        const now = airLight(depth, s, e);
        expect(now).toBeGreaterThan(before);
        expect(now).toBeLessThan(1.4);
        before = now;
        // White ground under it is never made much brighter.
        expect(now + airThrough(depth, s, e)).toBeLessThan(1.35);
      }
      expect(before).toBeGreaterThan(0.75);
      expect(airThrough(50, s, e)).toBeLessThan(0.01);
    }
    // Thin air brightens towards the limb.
    expect(airLight(0.1, 0.5, 0.2)).toBeGreaterThan(3 * airLight(0.1, 0.5, 1));
  });

  it('is duller where its grains soak light up, and as dull as they are however deep', () => {
    for (const depth of [0.1, 1, 10])
      expect(airLight(depth, 0.8, 0.9, 0.7)).toBeLessThan(airLight(depth, 0.8, 0.9));
    // Thin, by the light each grain gives back; deep, Hapke's bright, still cloud of them.
    expect(airLight(1e-3, 1, 1, 0.5) / airLight(1e-3, 1, 1)).toBeCloseTo(0.5, 2);
    expect(airLight(1e4, 1, 1, 0.75) / airLight(1e4, 1, 1)).toBeCloseTo(1 / 3, 2);
  });

  it('is warm with dust in it over land, whatever its blue, and still blue over the sea', () => {
    const air = {
      sea: [0.2, 0.45, 1.1],
      land: [0.02, 0.05, 0.12],
      dust: 0.5,
      grains: [0.9, 0.78, 0.55],
    } as const;
    const light = (water: number) => {
      const { depth, given } = airOver(air, water, 1);
      return [0, 1, 2].map((k) => airLight(depth[k]!, 0.7, 0.8, given[k]));
    };
    expect(light(0)[0]).toBeGreaterThan(light(0)[2]!);
    expect(light(1)[2]).toBeGreaterThan(1.3 * light(1)[0]!);
    // As it was with none, whichever is under it.
    expect(airOver({ ...air, dust: 0 }, 1, 1)).toEqual({ depth: [...air.sea], given: [1, 1, 1] });
    // From above land has less of the air's blue; towards the limb it has all of it again.
    const [above, along] = [1, 0].map((toEye) => airOver({ ...air, dust: 0 }, 0, toEye));
    expect(above!.depth).toEqual([...air.land]);
    expect(along!.depth[2]).toBeCloseTo(air.sea[2], 10);
  });

  it('is black at night', () => {
    expect(airLight(5, 0, 0.5)).toBe(0);
    // Past the edge of day it sends back no more than it still catches there, which is soon nothing (`twilight.test.ts`).
    for (const deg of [0, 3, 6, 15]) {
      const held = caught(-Math.sin(deg * DEG), 850);
      expect(held * airLight(5, held, 0.5)).toBeLessThan(1.1 * held);
      if (deg > 5) expect(held * airLight(5, held, 0.5)).toBeLessThan(1e-3);
    }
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
    // An asteroid, in plain grey.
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
    expect(bodyLight(wet, true)).toMatchObject({
      dust: null,
      water: { from: 'alpha', inMap: false },
    });
    // Its ground is seen through its air, its sea by all of it and its land by no more than some of the Earth's.
    const deep = world('callisto', {
      atmosphere: { ...thick, pressure: 100 },
      surface: 'ocean',
      ocean: 'surface',
    });
    const [a, b] = [bodyLight(wet, true), bodyLight(deep, true)];
    expect(b.air!.sea[0] / a.air!.sea[0]).toBeGreaterThan(10);
    expect(b.air!.sea[0] / a.air!.sea[0]).toBeLessThan(15);
    expect(b.air!.land[0]).toBeLessThan(2 * a.air!.land[0]);
    expect(a.air!.land[2] / a.air!.sea[2]).toBeGreaterThan(0.6);
    // Deep air dims its glint, and makes it hardly redder than an Earth's.
    const redder = ({ water }: ReturnType<typeof bodyLight>) => water!.air[2] - water!.air[0];
    expect(b.water!.air[0]).toBeGreaterThan(a.water!.air[2]);
    expect(redder(b)).toBeLessThan(2 * redder(a));
    expect(bodyLight(deep, false).air).toBeUndefined();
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
      vertexShader: ShaderLib.lambert.vertexShader,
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
    lightBody(b, { dust: null, water: { from: 'alpha', air: [0, 0, 0], inMap: false } });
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

  it('shows a world’s air, wind and clouds’ shadows by uniforms that change without a new shader', () => {
    const m = new MeshLambertMaterial();
    const over = createOverhead(5000);
    lightBody(
      m,
      {
        dust: null,
        water: null,
        air: { sea: [0.1, 0.2, 0.5], land: [0.1, 0.2, 0.3], dust: 0.4, grains: [1, 0.8, 0.6] },
        twilight: { tall: 850, depth: [0.1, 0.3, 0.6], ozone: [0, 0, 0], deck: false },
      },
      over,
    );
    expect(m.defines).toHaveProperty('UNDER_AIR');
    const { uniforms } = compile(m);
    expect(uniforms['uSeaAir']).toEqual({ value: [0.1, 0.2, 0.5] });
    expect(uniforms['uLandAir']).toEqual({ value: [0.1, 0.2, 0.3] });
    expect(uniforms['uDust']).toEqual({ value: [1, 0.8, 0.6, 0.4] });
    expect(uniforms['uAirOn']).toBe(over.uAirOn);
    expect(uniforms['uTall']).toEqual({ value: 850 });
    expect(over.uLift.value).toBeCloseTo(0.002, 10);
    lightBody(m, { dust: null, water: null }, over);
    expect(m.defines).not.toHaveProperty('UNDER_AIR');
  });

  it('takes the normal within a ball’s edge in real units alone', () => {
    const m = new MeshLambertMaterial();
    const inside = 'centroid varying vec3 vNormal;';
    lightBody(m, { ...dust(1), real: true });
    expect(compile(m).vertexShader).toContain(inside);
    expect(compile(m).fragmentShader).toContain(inside);
    lightBody(m, dust(1));
    expect(compile(m).fragmentShader).not.toContain(inside);
  });

  it('goes with a glow, and leaves a plain body three.js’s own', () => {
    const m = new MeshLambertMaterial();
    lightBody(m, dust(1));
    addGlow(m, { byDay: 0.5, night: 1 });
    expect(compile(m).fragmentShader).toContain('uGlow');
    expect(compile(m).fragmentShader).toContain('RE_Direct_Body');
    removeGlow(m);
    expect(compile(m).fragmentShader).not.toContain('uGlow');
    lightBody(m, { dust: null, water: null });
    expect(compile(m).fragmentShader).toBe(ShaderLib.lambert.fragmentShader);
    expect(m.customProgramCacheKey()).toBe('');
  });
});
