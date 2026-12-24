import { describe, expect, it } from 'vitest';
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
  RINGS_BY_ID,
} from './bodyStyle';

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
