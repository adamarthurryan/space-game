import { describe, expect, it } from 'vitest';
import { SANDBOX_EPOCH_JD } from '../gen/scenario';
import { generateRealSystem } from '../gen/realSystem';
import { getBody, type Body } from '../sim/body';
import { bodyStyle, CLASS_COLORS, MARKER_PX } from './bodyStyle';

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
    for (const b of Object.values(sys.bodies)) {
      expect(bodyStyle(b).surface.texture).toBe(`textures/bodies/${b.id}.webp`);
    }
    const fictional: Body = { ...getBody(sys, 'mars'), id: 'kerbin' };
    expect(bodyStyle(fictional).surface.texture).toBeUndefined();
  });

  it('gives minor bodies the smaller marker', () => {
    expect(bodyStyle(getBody(sys, 'phobos')).markerPx).toBe(4);
    expect(bodyStyle(getBody(sys, 'earth')).markerPx).toBe(6);
  });
});
