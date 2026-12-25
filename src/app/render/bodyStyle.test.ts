import { describe, expect, it } from 'vitest';
import { G } from '../../foundation/math/units';
import { ASTEROIDS } from '../../generation/scenarios/data/asteroids';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { getBody, type Body } from '../../model/system/body';
import {
  ATMO_MAX_FRACTION,
  ATMO_MIN_FRACTION,
  atmosphereStyle,
  bodyStyle,
  CLASS_COLORS,
  genericLook,
  genericTexture,
  MARKER_PX,
  planetTint,
  smallBodyTint,
  RINGS_BY_ID,
  starColor,
  starLight,
  STAR_MAP_MAX_WHITENING,
  starMap,
  SUN_TEMPERATURE,
} from './bodyStyle';
import type { PlanetLook } from './planetLooks';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);
const HEX = /^#[0-9a-f]{6}$/;

describe('bodyStyle', () => {
  it('gives every real body a colour and a marker size', () => {
    for (const b of Object.values(sys.bodies)) {
      const s = bodyStyle(b);
      expect(s.color).toMatch(HEX);
      expect(s.markerPx).toBe(b.major ? MARKER_PX.major : MARKER_PX.minor);
    }
  });

  it('colours markers by class, with moons and dwarf planets alike (S8b-9)', () => {
    const color = (id: string) => bodyStyle(getBody(sys, id)).color;
    expect(color('mars')).toBe(CLASS_COLORS.planet);
    expect(color('jupiter')).toBe(color('mars'));
    expect(color('moon')).toBe(CLASS_COLORS.moon);
    expect(color('pluto')).toBe(color('moon'));
    expect(color('mars')).not.toBe(color('moon'));
    expect(color('sun')).toBe('#fff4d6');
  });

  it('takes the surface tint from the ID first, then the class (S8b-10)', () => {
    expect(bodyStyle(getBody(sys, 'mars')).surface.tint).toBe('#c1643e');
    const fictional: Body = { ...getBody(sys, 'mars'), id: 'kerbin' };
    expect(bodyStyle(fictional).surface.tint).toMatch(HEX);
    expect(bodyStyle(fictional).surface.tint).not.toBe('#c1643e');
  });

  it('gives every real body its own map, and a fictional body none (S8b-10)', () => {
    // The SBDB asteroid sample (sprint 8, Ceres included) has no maps: generic surfaces only.
    const sampled = new Set<string>(ASTEROIDS.map((a) => a.id));
    for (const b of Object.values(sys.bodies)) {
      const own = sampled.has(b.id) ? undefined : `textures/bodies/${b.id}.webp`;
      expect(bodyStyle(b).surface.texture).toBe(own);
    }
    const fictional: Body = { ...getBody(sys, 'mars'), id: 'kerbin' };
    expect(bodyStyle(fictional).surface.texture).toBeUndefined();
  });

  it('gives Earth its night lights and clouds, and Saturn its rings', () => {
    const earth = bodyStyle(getBody(sys, 'earth')).surface;
    expect(earth.night).toBe('textures/bodies/earth-night.webp');
    expect(earth.clouds).toBe('textures/bodies/earth-clouds.webp');
    expect(bodyStyle(getBody(sys, 'mars')).surface.night).toBeUndefined();
    const rings = RINGS_BY_ID['saturn']!;
    expect(rings.inner).toBeGreaterThan(getBody(sys, 'saturn').radius);
    expect(rings.outer).toBeGreaterThan(rings.inner);
  });

  it('gives exactly the bodies with an atmosphere a shell (S8b-20)', () => {
    const withShell = Object.values(sys.bodies)
      .filter((b) => atmosphereStyle(b))
      .map((b) => b.id)
      .sort();
    expect(withShell).toEqual(
      ['earth', 'jupiter', 'mars', 'neptune', 'saturn', 'titan', 'uranus', 'venus'].sort(),
    );
    const scale = (id: string) => atmosphereStyle(getBody(sys, id))!.scale;
    // Earth: its 100 km; Jupiter: the minimum fraction; Titan: the maximum.
    expect(scale('earth')).toBeCloseTo(1 + 100 / getBody(sys, 'earth').radius, 12);
    expect(scale('jupiter')).toBeCloseTo(1 + ATMO_MIN_FRACTION, 12);
    expect(scale('titan')).toBeCloseTo(1 + ATMO_MAX_FRACTION, 12);
    expect(atmosphereStyle(getBody(sys, 'titan'))!.haze).toBeGreaterThan(0.5);
    const fictional: Body = { ...getBody(sys, 'mars'), id: 'kerbin' };
    expect(atmosphereStyle(fictional)).toMatchObject({ rim: 0.4, haze: 0 });
  });

  it('picks a generic look by class, mass and density (S8b-8)', () => {
    const look = (id: string) => genericLook(getBody(sys, id));
    expect(look('jupiter')).toBe('gas-giant');
    expect(look('saturn')).toBe('gas-giant');
    expect(look('neptune')).toBe('ice-giant');
    expect(look('uranus')).toBe('ice-giant');
    expect(look('earth')).toBe('rocky');
    expect(look('moon')).toBe('cratered');
    expect(look('io')).toBe('cratered');
    expect(look('enceladus')).toBe('icy');
    expect(look('callisto')).toBe('icy');
    // A fictional body with no entry: no map of its own, so the generic one is used.
    const fictional: Body = { ...getBody(sys, 'ganymede'), id: 'kerbin-moon' };
    expect(bodyStyle(fictional).surface).toMatchObject({ generic: 'icy' });
    expect(bodyStyle(fictional).surface.texture).toBeUndefined();
    expect(genericTexture('icy')).toBe('textures/generic/icy.webp');
  });

  it('gives minor bodies the smaller marker', () => {
    expect(bodyStyle(getBody(sys, 'phobos')).markerPx).toBe(4);
    expect(bodyStyle(getBody(sys, 'earth')).markerPx).toBe(6);
  });
});

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('stars and generated planets (S13-29)', () => {
  const sun = getBody(sys, 'sun');
  const withStar = (temperature: number): Body => ({
    ...sun,
    id: 'gen-star',
    star: { type: 'M', luminosity: 0.01, temperature },
  });

  it('keeps the Sun as it was: its colour, own map and white light', () => {
    expect(starColor(SUN_TEMPERATURE)).toBe('#fff4d6');
    expect(starLight(SUN_TEMPERATURE)).toBe('#ffffff');
    expect(bodyStyle(sun).surface).toMatchObject({
      tint: '#fff4d6',
      texture: 'textures/bodies/sun.webp',
    });
    expect(bodyStyle(sun).surface.desaturate).toBeUndefined();
  });

  it("colours a star by its temperature, borrowing the Sun's map, tinted", () => {
    const [r3, g3, b3] = rgb(starColor(3000));
    expect(r3).toBe(255);
    expect(g3).toBeLessThan(200);
    expect(b3).toBeLessThan(g3!);
    const [, g6, b6] = rgb(starColor(6300));
    expect(b6).toBeGreaterThan(214);
    expect(g6).toBeGreaterThan(244);
    const style = bodyStyle(withStar(3000));
    expect(style.color).toBe(starColor(3000));
    expect(style.surface).toMatchObject({
      tint: starColor(3000),
      texture: 'textures/bodies/sun.webp',
    });
    // The borrowed map: as the Sun's at its temperature, redder below, whiter above.
    expect(starMap(SUN_TEMPERATURE)).toEqual({ mapColor: [1, 1, 1], desaturate: 0 });
    const cool = starMap(3000);
    expect(style.surface).toMatchObject(cool);
    expect(cool.mapColor[2]).toBeLessThan(cool.mapColor[1]);
    expect(cool.mapColor[1]).toBeLessThan(1);
    expect(cool.desaturate).toBe(0);
    expect(starMap(6300).desaturate).toBeGreaterThan(0.2);
    expect(starMap(9000).desaturate).toBe(STAR_MAP_MAX_WHITENING);
    // A red dwarf's light is warm, but not deep red.
    const [lr, lg, lb] = rgb(starLight(3000));
    expect(lr).toBe(255);
    expect(lb).toBeLessThan(lg!);
    expect(lb).toBeGreaterThan(150);
  });

  it('tints a generated planet by kind and temperature, varied a little by its ID', () => {
    const mars = getBody(sys, 'mars');
    const planet: Body = { ...mars, id: 'gen-p1', atmosphereHeight: 100 };
    const style = (kind: PlanetLook['kind'], temperature: number, id = 'gen-p1') =>
      bodyStyle({ ...planet, id }, { kind, temperature }).surface;
    expect(style('rocky', 280).tint).toMatch(HEX);
    expect(style('rocky', 280).tint).toBe(style('rocky', 280).tint);
    expect(style('rocky', 280, 'gen-p2').tint).not.toBe(style('rocky', 280).tint);
    expect(style('rocky', 280).texture).toBeUndefined();
    expect(style('gas-giant', 100).generic).toBe('gas-giant');
    expect(style('ice-giant', 50).generic).toBe('ice-giant');
    expect(style('icy', 60).generic).toBe('icy');
    expect(style('rocky', 280).generic).toBe('rocky');
    // A small airless rock is cratered.
    const rock: Body = { ...getBody(sys, 'mercury'), id: 'gen-p3' };
    expect(bodyStyle(rock, { kind: 'rocky', temperature: 400 }).surface.generic).toBe('cratered');
    // Cold ice is white, a warm icy planet an ocean blue.
    const [r, g, b] = rgb(planetTint({ kind: 'icy', temperature: 60 }, 'x'));
    expect(Math.min(r!, g!, b!)).toBeGreaterThan(200);
    const [or, , ob] = rgb(planetTint({ kind: 'icy', temperature: 320 }, 'x'));
    expect(ob! - or!).toBeGreaterThan(60);
    // A giant's atmosphere glows in its own tint.
    const giant: Body = { ...getBody(sys, 'jupiter'), id: 'gen-p4' };
    const look: PlanetLook = { kind: 'gas-giant', temperature: 120 };
    expect(atmosphereStyle(giant, look)!.color).toBe(bodyStyle(giant, look).surface.tint);
  });
});

describe('generated moons and small bodies (S14-26)', () => {
  const KG_PER_KM3 = 1e12; // of 1 g/cm³
  /** A body of this class and density, g/cm³, with the generator's kind of ID. */
  const small = (cls: Body['class'], density: number, id = 'gen-p1-m1'): Body => {
    const radius = 500;
    const mu = G * density * KG_PER_KM3 * (4 / 3) * Math.PI * radius ** 3;
    return { ...getBody(sys, 'rhea'), id, class: cls, radius, mu };
  };
  const light = (hex: string) => rgb(hex).reduce((a, b) => a + b, 0) / 3;

  it('looks icy and pale when light, cratered and dark when dense', () => {
    for (const cls of ['moon', 'dwarf-planet', 'asteroid', 'comet'] as const) {
      const ice = bodyStyle(small(cls, 1)).surface;
      const rock = bodyStyle(small(cls, 3.3)).surface;
      expect(ice.generic).toBe('icy');
      expect(rock.generic).toBe('cratered');
      expect(light(ice.tint)).toBeGreaterThan(200);
      expect(light(rock.tint)).toBeLessThan(130);
      expect(light(bodyStyle(small(cls, 1.8)).surface.tint)).toBeGreaterThan(light(rock.tint));
      expect(ice.texture).toBeUndefined();
    }
    // Neighbours differ a little.
    expect(smallBodyTint(3300, 'gen-a1')).not.toBe(smallBodyTint(3300, 'gen-a2'));
  });

  it('leaves the real moons and asteroids as they were', () => {
    expect(bodyStyle(getBody(sys, 'vesta')).surface.tint).toBe('#8f8a80');
    expect(bodyStyle(getBody(sys, 'enceladus')).surface.tint).toBe('#a8a39c');
    expect(bodyStyle(getBody(sys, 'ceres')).surface.tint).toBe('#bba996');
    expect(bodyStyle(getBody(sys, 'titan')).surface.tint).toBe('#d9a65a');
  });
});
