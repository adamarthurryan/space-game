import { describe, expect, it } from 'vitest';
import { cellOf } from './craters';
import { flowLooks, groundYears } from './lavaWear';
import { testInput, testInputs } from './testInputs';
import { createEruption, volcanoesOf, volcanoField } from './volcanoes';

const { volcanic } = testInputs();
const under = (pressure: number, temperature: number) =>
  testInput({
    ...volcanic.world,
    temperature,
    atmosphere: { ...volcanic.world.atmosphere, main: 'carbon-dioxide', pressure },
  });

describe('how long a flow stays dark (the closing changes of sprint 16d)', () => {
  it('loses only its black skin with no air, and keeps most of its dark ground for billions of years', () => {
    const look = flowLooks(under(0, 330));
    expect(look(0)).toEqual({ skin: 1, strewn: 0, recent: 1 });
    expect(look(1e8).skin).toBeLessThan(0.01);
    expect(look(1e8).strewn).toBeLessThan(0.02);
    expect(look(3.3e9).strewn).toBeGreaterThan(0.05);
    expect(look(3.3e9).strewn).toBeLessThan(0.4);
  });

  it('goes under dust within millions of years in thin, dry air, and rusts sooner in more or hotter air', () => {
    const mars = flowLooks(under(0.02, 250));
    expect(mars(3e7).strewn).toBeGreaterThan(0.8);
    const skins = [under(0.02, 250), under(1, 250), under(1, 720)].map(
      (w) => flowLooks(w)(5e3).skin,
    );
    expect(skins[0]).toBeGreaterThan(skins[1]!);
    expect(skins[1]).toBeGreaterThan(skins[2]!);
  });

  it('counts the ground’s years by its craters where nothing dates it', () => {
    const cratering = { ...volcanic.world.cratering!, basins: 0, dated: [] };
    const aged = (density: number) =>
      groundYears({
        world: {
          ...under(0, 330).world,
          surfaceAge: 0,
          traits: [],
          cratering: { ...cratering, density },
        },
      });
    expect(aged(1e-4)).toBeCloseTo(1e-4 / 8.38e-13, -4);
    expect(aged(1e-3)).toBeGreaterThan(aged(1e-4));
    expect(aged(1)).toBe(3e9);
  });
});

describe('a volcano’s flows', () => {
  it('are not cut along a line due west of the vent, where directions round it begin again', () => {
    const all = volcanoesOf(volcanic).slice(0, 12);
    let met = 0;
    for (const v of all) {
      const at = volcanoField([v], 0.001);
      const east = Math.hypot(v.at.x, v.at.y);
      if (east < 0.2) continue;
      const looks = [-1e-5, 1e-5].map((north) => {
        const out = createEruption();
        // Just past its foot, to the west, a hair to either side of the line.
        const w = 1.1 * v.foot;
        const p = {
          x: v.at.x + (w * v.at.y) / east - (north * v.at.z * v.at.x) / east,
          y: v.at.y - (w * v.at.x) / east - (north * v.at.z * v.at.y) / east,
          z: v.at.z + north * east,
        };
        const long = Math.hypot(p.x, p.y, p.z);
        const cells = cellOf(Math.asin(p.z / long), Math.atan2(p.y, p.x));
        at(cells, p.x / long, p.y / long, p.z / long, 0, 0, out);
        return out;
      });
      if (looks[0]!.flow < 1) met++;
      expect(Math.abs(looks[0]!.flow - looks[1]!.flow)).toBeLessThan(0.01);
      expect(Math.abs(looks[0]!.skin - looks[1]!.skin)).toBeLessThan(0.02);
    }
    expect(met).toBeGreaterThan(0);
  });
});
