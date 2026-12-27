import { describe, expect, it } from 'vitest';
import { massLostText, showStarsText, starRadiusText, starTypeText } from './starText';

describe('starText (S16b-25)', () => {
  it('calls only a main-sequence star a dwarf', () => {
    expect(starTypeText('G')).toBe('G (yellow dwarf)');
    expect(starTypeText('G', 'subgiant')).toBe('G (subgiant)');
    expect(starTypeText('G', 'red-giant')).toBe('G (red giant)');
    expect(showStarsText('M')).toBe('Show M stars (red dwarfs)');
    expect(showStarsText('G')).toMatch(/subgiants or red giants/);
  });

  it('gives a radius in AU too once it matters, and the mass lost', () => {
    expect(starRadiusText(28.78)).toBe('28.8 R☉ (0.13 AU)');
    expect(starRadiusText(1.74)).toBe('1.74 R☉');
    expect(massLostText(0.0103)).toBe('0.010 M☉');
    expect(massLostText(0)).toBe('almost none');
  });
});
