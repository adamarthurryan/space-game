import { hasShape } from '../../model/system/shape';
import { describe, expect, it } from 'vitest';
import { G } from '../../foundation/math/units';
import { ASTEROIDS } from '../../generation/scenarios/data/asteroids';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { bodyDensity, getBody, type Body, type WorldFacts } from '../../model/system/body';
import type { Makeup } from '../../model/surface/makeup';
import { testInputs } from '../../model/surface/testInputs';
import { skyOf } from '../../model/surface/clouds';
import { binarySystem } from '../../model/system/testSystem';
import {
  ATMO_MAX_FRACTION,
  ATMO_MIN_FRACTION,
  atmosphereStyle,
  bodyColor,
  bodyStyle,
  CLASS_COLORS,
  COLOUR_LOOKS,
  GAS_COLORS,
  genericLook,
  PLAIN_GREY,
  genericTexture,
  drawnAir,
  limbStyle,
  MARKER_PX,
  smallBodyTint,
  RINGS_BY_ID,
  starColor,
  starLight,
  STAR_MAP_MAX_WHITENING,
  starMap,
  SUN_TEMPERATURE,
} from './bodyStyle';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);
const HEX = /^#[0-9a-f]{6}$/;

describe('bodyStyle', () => {
  it('gives every real body a colour and a marker size', () => {
    for (const b of Object.values(sys.bodies)) {
      const s = bodyStyle(b);
      expect(s.color).toMatch(HEX);
      expect(s.markerPx).toBe(b.major && !hasShape(b) ? MARKER_PX.major : MARKER_PX.minor);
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
    // The SBDB asteroid sample (sprint 8, Ceres included) has no maps.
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
    // One size for all of them, the heaviest too.
    for (const id of ['bennu', 'vesta', 'ceres'])
      expect(bodyStyle(getBody(sys, id)).markerPx).toBe(4);
    expect(bodyStyle(getBody(sys, 'earth')).markerPx).toBe(6);
    expect(bodyStyle(getBody(binarySystem(), 'companion')).markerPx).toBe(MARKER_PX.companion);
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
});

describe('looks from world (S15-33 to S15-35)', () => {
  const world = (over: Partial<WorldFacts> = {}, air: Partial<WorldFacts['atmosphere']> = {}) =>
    ({
      surface: 'cratered',
      temperature: 280,
      atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false, ...air },
      ice: { polar: false, subsurface: false, global: false },
      ocean: 'none',
      volcanic: false,
      life: 'none',
      surfaceAge: 4e9,
      traits: [],
      ongoing: [],
      ...over,
    }) as WorldFacts;
  /** A Mars-sized generated planet with this world. */
  const planet = (w: WorldFacts, id = 'gen-p1', base = 'mars'): Body => ({
    ...getBody(sys, base),
    id,
    atmosphereHeight: w.atmosphere.main === 'none' ? 0 : 100,
    world: w,
  });
  const surface = (w: WorldFacts, id?: string, base?: string) =>
    bodyStyle(planet(w, id, base)).surface;

  it('picks a generic map by surface', () => {
    const cases: [WorldFacts['surface'], string, string][] = [
      ['ocean', 'mars', 'ocean'],
      ['continental', 'mars', 'continental'],
      ['desert', 'mars', 'desert'],
      ['arid', 'mars', 'desert'],
      ['volcanic', 'mars', 'volcanic'],
      ['molten', 'mars', 'lava'],
      ['cratered', 'mars', 'cratered'],
      ['icy', 'mars', 'icy'],
      ['cratered-ice', 'mars', 'old-ice'],
      ['hycean', 'neptune', 'banded'],
      ['gaseous', 'jupiter', 'gas-giant'],
      ['gaseous', 'neptune', 'ice-giant'],
    ];
    for (const [kind, base, generic] of cases) {
      const s = surface(world({ surface: kind }), 'gen-p1', base);
      expect(s.generic, kind).toBe(generic);
      expect(s.tint).toMatch(HEX);
      expect(s.texture).toBeUndefined();
    }
    // A sub-Neptune: gaseous, under 10.5 Earth masses (Earth's mass here).
    expect(surface(world({ surface: 'gaseous' }), 'gen-p1', 'earth').generic).toBe('banded');
  });

  it('draws the maps in colour under a near-white, and the others under the tint', () => {
    const ocean = surface(world({ surface: 'ocean' }));
    expect(COLOUR_LOOKS.has(ocean.generic)).toBe(true);
    expect(Math.min(...ocean.mapColor!)).toBeGreaterThan(0.8);
    // Before the map loads, the flat sphere is ocean blue.
    const [r, , b] = rgb(ocean.tint);
    expect(b! - r!).toBeGreaterThan(60);
    expect(surface(world({ surface: 'desert' })).mapColor).toBeUndefined();
  });

  it('tints by temperature, varied a little by ID', () => {
    const desert = (t: number, id = 'gen-p1') =>
      surface(world({ surface: 'desert', temperature: t }), id);
    expect(desert(280).tint).toBe(desert(280).tint);
    expect(desert(280, 'gen-p2').tint).not.toBe(desert(280).tint);
    expect(desert(280).tint).not.toBe(desert(900).tint);
    const ocean = (id: string) => surface(world({ surface: 'ocean' }), id).mapColor;
    expect(ocean('gen-p1')).not.toEqual(ocean('gen-p2'));
    // Cold ice is frost white.
    const [ir, ig, ib] = rgb(surface(world({ surface: 'icy', temperature: 60 })).tint);
    expect(Math.min(ir!, ig!, ib!)).toBeGreaterThan(200);
    // A moon's ice keeps its tint by density (S14-26).
    const moon: Body = {
      ...getBody(sys, 'ganymede'),
      id: 'gen-p1-m1',
      world: world({ surface: 'icy' }),
    };
    expect(bodyStyle(moon).surface.tint).toBe(smallBodyTint(bodyDensity(moon), moon.id));
    // Old, cratered ice is grey-brown and darker than fresh ice, on a moon too (S16c-4).
    const old = rgb(surface(world({ surface: 'cratered-ice', temperature: 60 })).tint);
    expect(Math.max(...old.map((c) => c!))).toBeLessThan(170);
    expect(old[0]!).toBeGreaterThan(old[2]!);
    const oldMoon = bodyStyle({ ...moon, world: world({ surface: 'cratered-ice' }) }).surface;
    expect(oldMoon.generic).toBe('old-ice');
    expect(oldMoon.tint).not.toBe(smallBodyTint(bodyDensity(moon), moon.id));
    // Dark on its leading side: darker still (S16c-17), and so are ice and craters.
    const lightness = (hex: string) => Math.max(...rgb(hex).map((c) => c!));
    for (const kind of ['cratered-ice', 'icy', 'cratered'] as const) {
      const plain = surface(world({ surface: kind, temperature: 60 })).tint;
      const dark = surface(
        world({ surface: kind, temperature: 60, traits: ['dark-leading'] }),
      ).tint;
      expect(lightness(dark), kind).toBeLessThan(0.85 * lightness(plain));
    }
  });

  it('colours the shell by main gas, hazy in thick air, and none without air', () => {
    expect(atmosphereStyle(planet(world()))).toBeNull();
    // Even with a height, 'none' has no shell.
    expect(atmosphereStyle({ ...planet(world()), atmosphereHeight: 50 })).toBeNull();
    const venus = atmosphereStyle(
      planet(
        world({ surface: 'desert', temperature: 730 }, { pressure: 90, main: 'carbon-dioxide' }),
      ),
    )!;
    expect(venus.color).toBe(GAS_COLORS['carbon-dioxide']);
    expect(venus.haze).toBeGreaterThan(0.5);
    const earth = atmosphereStyle(
      planet(world({ surface: 'continental' }, { pressure: 1, main: 'nitrogen' })),
    )!;
    expect(earth.color).toBe(GAS_COLORS.nitrogen);
    expect(earth.haze).toBe(0);
    const titan = atmosphereStyle(
      planet(world({ surface: 'icy', temperature: 94 }, { pressure: 1.5, main: 'methane' })),
    )!;
    expect(titan.haze).toBeGreaterThanOrEqual(0.5);
    const mars = atmosphereStyle(planet(world({}, { pressure: 0.006, main: 'carbon-dioxide' })))!;
    expect(mars.rim).toBeLessThan(earth.rim);
    // A giant's glows in its own tint.
    const giant: Body = {
      ...getBody(sys, 'jupiter'),
      id: 'gen-p4',
      world: world({
        surface: 'gaseous',
        temperature: 160,
        atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
      }),
    };
    expect(atmosphereStyle(giant)!.color).toBe(bodyStyle(giant).surface.tint);
  });

  it("keeps a marker's colour by class, cheaply", () => {
    const p = planet(world({ surface: 'ocean' }));
    expect(bodyColor(p)).toBe(CLASS_COLORS.planet);
    expect(bodyColor(p)).toBe(bodyStyle(p).color);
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

  it('are plain grey while they are minor (sprint 16d, closing changes)', () => {
    for (const cls of ['dwarf-planet', 'asteroid', 'comet'] as const)
      for (const density of [1, 3.3])
        expect(bodyStyle(small(cls, density)).surface).toMatchObject({
          tint: PLAIN_GREY,
          plain: true,
        });
    const moon = small('moon', 1);
    expect(bodyStyle({ ...moon, major: false }).surface.plain).toBe(true);
    expect(bodyStyle(moon).surface.plain).toBeUndefined();
  });

  it('large moons’ tints are pale when light and dark when dense, and vary a little', () => {
    const tint = (density: number) => light(smallBodyTint(density, 'gen-p1-m1'));
    expect(tint(1000)).toBeGreaterThan(200);
    expect(tint(3300)).toBeLessThan(130);
    expect(tint(1800)).toBeGreaterThan(tint(3300));
    // Neighbours differ a little.
    expect(smallBodyTint(3300, 'gen-a1')).not.toBe(smallBodyTint(3300, 'gen-a2'));
  });

  it('leaves the real moons as they were, and real asteroids are plain too', () => {
    expect(bodyStyle(getBody(sys, 'vesta')).surface.tint).toBe(PLAIN_GREY);
    expect(bodyStyle(getBody(sys, 'enceladus')).surface.tint).toBe('#a8a39c');
    expect(bodyStyle(getBody(sys, 'ceres')).surface.tint).toBe(PLAIN_GREY);
    expect(bodyStyle(getBody(sys, 'titan')).surface.tint).toBe('#d9a65a');
  });
});

describe('a generated world’s air (sprint 16d’s step 9a)', () => {
  const { titan } = testInputs();
  const under = (gases: WorldFacts['atmosphere']['gases']): Body => {
    const pressure = Object.values(gases).reduce((a, b) => a + b, 0);
    const main = Object.keys(gases)[0] as WorldFacts['atmosphere']['main'];
    const world = { ...titan.world, atmosphere: { pressure, gases, main, oxygen: false } };
    return { ...getBody(sys, 'earth'), id: 'gen-p1', world };
  };
  const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));

  it('has no depth where there is next to none, and grows with it', () => {
    expect(drawnAir(getBody(sys, 'earth'))).toBeNull();
    expect(drawnAir(under({ nitrogen: 1e-4 }))).toBeNull();
    const [one, ten] = [1, 10].map((bar) => drawnAir(under({ nitrogen: bar }))!);
    expect(ten!.sea[2] / one!.sea[2]).toBeGreaterThan(8.5);
    expect(ten!.sea[2] / one!.sea[2]).toBeLessThan(10);
    // Over land its blue stops growing past the Earth's.
    expect(one!.land[2]).toBeGreaterThan(0.9 * one!.sea[2]);
    expect(ten!.land[2]).toBeLessThan(1.8 * one!.land[2]);
    expect(drawnAir(under({ nitrogen: 100 }))!.land[2]).toBeGreaterThanOrEqual(ten!.land[2]);
  });

  it('holds dust by the make-up, red with rust, which warms the limb', () => {
    const makeup = (dust: number, share: number) => ({
      air: { dust },
      rust: { share, hematite: 1 },
      crust: { pale: 1, warm: 0, carbon: 0 },
    });
    const air = under({ nitrogen: 1 });
    expect(drawnAir(air, makeup(0, 1))!.dust).toBe(0);
    const [pale, red] = [0, 1].map((share) => drawnAir(air, makeup(1, share))!);
    expect(pale!.dust).toBeGreaterThan(0.1);
    // Less than its optical depth: most of what grains scatter goes on nearly straight.
    expect(pale!.dust).toBeLessThan(0.6);
    expect(red!.grains[2]).toBeLessThan(pale!.grains[2]);
    expect(red!.grains[0]).toBeGreaterThan(1.3 * red!.grains[2]);
  });

  it('keeps the limb of a world with rain blue over its dust, and not a dry one’s', () => {
    const world = under({ nitrogen: 1 });
    const dusty = (cover: number, dust: number) => {
      const body = { ...world, world: { ...world.world!, water: { depth: 1, cover } } } as Body;
      const makeup = {
        air: { dust },
        rust: { share: 1, hematite: 1 },
        crust: { pale: 1, warm: 0, carbon: 0 },
      } as Makeup;
      const [r, , b] = rgb(limbStyle(body, null, makeup)!.color);
      return r! / b!;
    };
    expect(dusty(0.3, 0.1)).toBeLessThan(0.9);
    expect(dusty(0, 0.4)).toBeGreaterThan(dusty(0.3, 0.4) + 0.05);
  });

  it('is blue at the limb where it is thin, pale where it is deep, and its smog’s colour under one', () => {
    const [thin, deep] = [1, 30].map((bar) => {
      const [r, , b] = rgb(limbStyle(under({ nitrogen: bar }), null)!.color);
      return r! / b!;
    });
    expect(thin).toBeLessThan(0.8);
    expect(deep).toBeGreaterThan(0.95);
    const smoggy = under({ nitrogen: 1.4, methane: 0.07 });
    const [r, g, b] = rgb(limbStyle(smoggy, skyOf({ world: smoggy.world! }))!.color);
    expect(r! > g! && g! > b!).toBe(true);
  });

  it('leaves the disc to the ground’s own shader', () => {
    const style = limbStyle(under({ nitrogen: 1 }), null)!;
    expect(style.haze).toBe(0);
  });
});
