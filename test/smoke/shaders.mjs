// Headless-browser checks of the shaders (sprint 16e; planning/sprint-16e.md, step 2), in two parts.
//
//   node test/smoke/run.mjs shaders
//
// 1. TWINS: a shader function that is written in TypeScript too (for tests, or for the game to reckon with) says the
//    same as its twin. Each is drawn for a few known inputs, one pixel each, into a picture of floats, so that the
//    numbers come back whole and not as bytes. To add one, add an entry to TWINS.
//
// 2. WORLDS: the map draws six generated worlds close up as it did when test/smoke/shaders/ was recorded, a
//    lossless WebP each: the guard for changes that must leave the map as it is. Everything that could vary is fixed: seeds,
//    a clock that never starts, the camera's pose, and no orbit lines. With nothing changed every pixel comes back the
//    same, run after run ("the same pixel for pixel"). When not, it says by how much: the largest difference of any
//    byte, their mean, and the share of pixels off by over ROUNDING. Up to LARGEST and MEAN it passes, as rounding
//    (a change of processor or Chrome may cause some). Over them it fails, and writes to test/smoke/out what was drawn
//    (shaders-<name>.webp) and where it differs, 32 times over (shaders-<name>-difference.webp).
//
//    Hashes and pictures depend on what renders them, so these are always drawn with SwiftShader, Chrome's own
//    software renderer, in a browser of their own where there is a GPU. The twins are drawn by whichever the other smoke
//    files use, GPU or not, as their numbers must come out alike on any.
//
// Environment:
//   SHADERS_RECORD  1 to write the pictures anew, for a change of looks that is wanted (or a generator that
//                   makes other worlds of these seeds). Look at them before committing them.
//   SHADERS_PART    'twins' or 'worlds' for one part alone (twins take some 15 s)
//   SHADERS_OUT     a folder to write the drawn pictures to as well, whatever comes of it: for before and after

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { freeze, launchBrowser, outDir, root, smoke, url, useGpu } from './lib.mjs';

// ---- 1. Twins -----------------------------------------------------------------------------------

/** Unit vectors from a place whose normal is +z: by the cosine from it, and the turn about it (rad). */
const way = (cosine, turn = 0) => {
  const out = Math.sqrt(1 - cosine * cosine);
  return [out * Math.cos(turn), out * Math.sin(turn), cosine];
};
/** Stars high, low, just set and long set, each with a look from above, from aside and nearly along the ground. */
const LOOKS = [1, 0.7, 0.3, 0.05, -0.02, -0.1, -0.4].flatMap((up, k) =>
  [0.95, 0.5, 0.1].map((eye) => ({ star: way(up), eye: way(eye, 2.2 + k) })),
);
const GROUND = [0.5, 0.3, 0.1];
/** Cases for `LIT`, below: its direction to the star and water's share, that to the eye, and the ground's colour. */
const lit = (waters) =>
  waters.flatMap((water) =>
    LOOKS.map(({ star, eye }) => [...star, water, ...eye, 0, ...GROUND, 0]),
  );

const EARTHLY = {
  tall: 750,
  depth: [0.06, 0.12, 0.26],
  ozone: [0.041, 0.027, 0.0014],
  deck: false,
};
const AIR = {
  sea: [0.02, 0.05, 0.12],
  land: [0.01, 0.03, 0.08],
  dust: 0.1,
  grains: [0.9, 0.7, 0.4],
};

/**
 * Each: `cases`, lists of up to 16 numbers, which the shader finds in `a`, `b`, `c` and `d` (vec4s), and `setup`, a function
 * that runs on the page and so can use nothing of this file but its arguments: `lab` (see `openLab`) and one of `configs`
 * (if given, all are tried: what goes in uniforms). It gives
 * - `code`: the GLSL before main, from the module that the game takes it from, with its `#include`s;
 * - `main`: what sets `gl_FragColor`, up to four numbers;
 * - `twin`: the same in TypeScript, from a case's numbers to a list;
 * - `uniforms` and `defines`, if any.
 * They must agree within `within` (1e-3 if not given) of the value, or of 1e-5 for smaller ones than 0.01.
 */
const TWINS = [
  {
    name: 'twilight: caught and limbLight',
    cases: [1, 0.5, 0.1, 0.01, 0, -0.01, -0.05, -0.2, -0.6].flatMap((up) =>
      [20, 750, 3000].map((tall) => [up, tall]),
    ),
    async setup() {
      const { CAUGHT, caught, limbLight } = await import('/src/app/render/twilight.ts');
      return {
        code: `#include <common>\n${CAUGHT}`,
        main: 'gl_FragColor = vec4( caught( a.x, a.y ), limbLight( a.x, a.y ), 0.0, 0.0 );',
        twin: ([up, tall]) => [caught(up, tall), limbLight(up, tall)],
      };
    },
  },
  {
    name: 'twilight: skyLight',
    cases: [1, 0.3, 0.05, 0, -0.05, -0.15].flatMap((up) =>
      [0.05, 1, 20].map((deep) => [up, 750, deep * 0.2, deep * 0.5, deep, 0.041, 0.027, 0.0014]),
    ),
    async setup() {
      const { CAUGHT, SKY_LIGHT, skyLight } = await import('/src/app/render/twilight.ts');
      return {
        code: `#include <common>\n${CAUGHT}${SKY_LIGHT}`,
        main: `gl_FragColor = vec4( skyLight( a.x, caught( a.x, a.y ), a.y, vec3( a.zw, b.x ), b.yzw ), 0.0 );`,
        twin: ([up, tall, ...rest]) =>
          skyLight(up, { tall, depth: rest.slice(0, 3), ozone: rest.slice(3) }),
      };
    },
  },
  {
    // All that `lightBody` adds: dust, glint, air, twilight and decks, by the very code and uniforms it gives a material.
    name: 'bodyLight',
    cases: lit([0, 0.4, 1]),
    configs: [
      { dust: { loose: 0.8, albedo: 0.6 }, white: [0.9, 1, 1.2], water: null },
      { dust: null, water: { from: 'alpha', air: [0.041, 0.098, 0.235], inMap: false } },
      { dust: null, water: { from: 'colour', air: [0.041, 0.098, 0.235], inMap: true } },
      { dust: null, water: null, twilight: EARTHLY },
      { dust: null, water: null, twilight: { ...EARTHLY, deck: true } },
      { dust: null, water: null, twilight: EARTHLY, air: AIR },
      {
        dust: null,
        water: { from: 'alpha', air: AIR.sea, inMap: false },
        twilight: EARTHLY,
        air: AIR,
      },
      // For a picture in real units (sprint 16e): the glint as bright as it is, and as much dust at sea.
      {
        dust: null,
        water: { from: 'alpha', air: AIR.sea, inMap: false },
        twilight: EARTHLY,
        air: { ...AIR, low: 0.3 },
        real: true,
      },
    ],
    async setup(lab, light) {
      const m = await import('/src/app/render/bodyLight.ts');
      const { hazeLight } = await import('/src/app/render/haze.ts');
      const { caught, skyLight } = await import('/src/app/render/twilight.ts');
      const material = new lab.THREE.MeshLambertMaterial();
      m.lightBody(material, light);
      return {
        ...lab.patched(material, lab.LIGHTS),
        main: `
          ${light.water ? 'openWater = a.w; seaSlopes = 0.003 + 0.00512 * 7.0;' : ''}
          ${lab.LIT('RE_Direct_Body')}`,
        twin: ([sx, sy, star, share, ex, ey, eye, , ...rest]) => {
          const ground = rest.slice(0, 3);
          const water = light.water ? share : 0;
          const shine =
            water > 0
              ? m.glint(
                  [0, 0, 1],
                  [sx, sy, star],
                  [ex, ey, eye],
                  light.water,
                  undefined,
                  light.real,
                )
              : [0, 0, 0];
          const over = light.air && m.airOver(light.air, water, eye, light.real);
          // In real units its own light is added up along the line of sight.
          const haze =
            light.real &&
            hazeLight(
              {
                tall: light.twilight.tall,
                gas: light.air.sea,
                dust: light.air.dust,
                grains: light.air.grains,
                low: light.air.low,
              },
              { up: star, eye, apart: sx * ex + sy * ey + star * eye, over: null },
            );
          return ground.map((albedo, k) => {
            const even = Math.max(star, 0);
            const { loose, albedo: times } = light.dust ?? { loose: 0, albedo: 1 };
            const dusty = m.dustLight(albedo * times, star, eye);
            let back = (even + loose * (dusty - even)) * (light.white?.[k] ?? 1);
            if (over) back *= m.airThrough(over.depth[k], star, eye);
            let air = 0;
            if (light.twilight) {
              const held = caught(star, light.twilight.tall);
              const sky = light.twilight.deck
                ? held - even
                : skyLight(
                    star,
                    // The shader's sky is the twilight's own, however much air is drawn.
                    light.twilight,
                  )[k];
              // A star so high that the way down through the air takes nothing.
              back += sky * (over ? m.airThrough(over.depth[k], 1e9, eye) : 1);
              if (haze) air = haze[k];
              else if (over) air = held * m.airLight(over.depth[k], held, eye, over.given[k]);
            }
            return (back * albedo + air) / Math.PI + water * shine[k];
          });
        },
      };
    },
  },
  {
    name: "haze: a world's air along the line of sight, and a deck's edge",
    // The star's height where the line of sight meets the ground or passes it, by the eye's height or how high the line passes, over it.
    cases: [1, 0.3, 0.02, -0.05, -0.15].flatMap((up, k) =>
      [0.95, 0.3, 0.02, 0, -0.1, -2, -6].map((eye) => {
        const e = Math.max(eye, 0);
        const apart = up * e + Math.sqrt((1 - up * up) * (1 - e * e)) * Math.cos(k + 0.5);
        return [up, e, apart, eye < 0 ? -eye : -1];
      }),
    ),
    configs: [
      { haze: { tall: 750, gas: [0.05, 0.1, 0.25], dust: 0.1, grains: [0.9, 0.7, 0.4], low: 0.3 } },
      { haze: { tall: 300, gas: [1e-3, 2e-3, 5e-3], dust: 0, grains: [1, 1, 1], low: 1 } },
      { haze: { tall: 60, gas: [3, 7, 16], dust: 2, grains: [0.95, 0.8, 0.5], low: 1 } },
      {
        haze: { tall: 120, gas: [0, 0, 0], dust: 1, grains: [1, 1, 1], low: 1 },
        deck: [0.8, 0.6, 0.3],
      },
      // Where a shadow lies over a part of the line of sight.
      {
        haze: { tall: 750, gas: [0.05, 0.1, 0.25], dust: 0.1, grains: [0.9, 0.7, 0.4], low: 0.3 },
        shadow: true,
      },
      {
        haze: { tall: 120, gas: [0, 0, 0], dust: 1, grains: [1, 1, 1], low: 1 },
        deck: [0.8, 0.6, 0.3],
        shadow: true,
      },
    ],
    async setup(_, { haze, deck = null, shadow = false }) {
      const { HAZE, hazeLight } = await import('/src/app/render/haze.ts');
      const { CAUGHT } = await import('/src/app/render/twilight.ts');
      const list = (v) => v.map((x) => x.toFixed(9)).join(', ');
      const { tall, gas, dust, grains, low } = haze;
      return {
        code: `#include <common>
          ${shadow ? '#define SHADOWED\nfloat hazeLit( const in float s, const in float tall ) { return 1.0 / ( 1.5 + 0.1 * ( s - 2.0 ) * ( s - 2.0 ) ); }' : ''}
          ${CAUGHT}${HAZE}`,
        main: `
          Haze haze = Haze( ${tall.toFixed(1)}, vec3( ${list(gas)} ), vec4( ${list([...grains, dust])} ), ${low.toFixed(3)} );
          gl_FragColor = vec4( hazeLight( haze, a.x, a.y, a.z, a.w, vec3( ${list(deck ?? [-1, -1, -1])} ) ), 0.0 );`,
        twin: ([up, eye, apart, over]) =>
          hazeLight(
            haze,
            { up, eye, apart, over: over < 0 ? null : over },
            deck,
            shadow ? (s) => 1 / (1.5 + 0.1 * (s - 2) ** 2) : undefined,
          ),
      };
    },
  },
  {
    name: "haze: a cloud shell's light in real units",
    cases: lit([0]),
    configs: [EARTHLY, { ...EARTHLY, deck: true }],
    async setup(lab, twilight) {
      const { hazeLight, lightRealClouds } = await import('/src/app/render/haze.ts');
      const { airThrough } = await import('/src/app/render/bodyLight.ts');
      const { skyLight } = await import('/src/app/render/twilight.ts');
      const haze = {
        tall: twilight.tall,
        gas: [0.05, 0.1, 0.25],
        dust: 0.1,
        grains: [1, 0.9, 0.7],
        low: 1,
      };
      const material = new lab.THREE.MeshLambertMaterial();
      lightRealClouds(material, twilight, haze);
      return {
        ...lab.patched(material, lab.LIGHTS),
        main: lab.LIT('RE_Direct_Clouds'),
        twin: ([sx, sy, up, , ex, ey, eye, , ...rest]) => {
          const ground = rest.slice(0, 3);
          const sight = { up, eye, apart: sx * ex + sy * ey + up * eye, over: null };
          const own = hazeLight(haze, sight, twilight.deck ? ground : null);
          if (twilight.deck) return own.map((l) => l / Math.PI);
          return skyLight(up, twilight).map(
            (sky, k) =>
              (own[k] +
                (Math.max(up, 0) + sky) *
                  airThrough(haze.gas[k] + haze.dust, Math.max(up, 0.02), Math.max(eye, 0.02)) *
                  ground[k]) /
              Math.PI,
          );
        },
      };
    },
  },
  {
    name: "bodyLight: water by the real Earth's colours, and the wind on it",
    cases: [
      [0.013, 0.044, 0.181, 1],
      [0.024, 0.049, 0.007, 1],
      [0.1, 0.15, 0.35, 1],
      [0.1, 0.1, 0.25, 1],
      [0.79, 0.79, 0.8, 1],
    ],
    async setup(lab) {
      const m = await import('/src/app/render/bodyLight.ts');
      const material = new lab.THREE.MeshLambertMaterial();
      m.lightBody(material, { dust: null, water: { from: 'colour', air: [0, 0, 0], inMap: true } });
      const made = lab.patched(material, lab.LIGHTS);
      return {
        ...made,
        defines: { ...made.defines, USE_MAP: 1 },
        // The map is the cases themselves, and the place in it this one's first four numbers.
        code: `uniform sampler2D uCases;\n#define map uCases\nvec2 vMapUv;\n${made.code}`,
        main: `
          vec4 diffuseColor = vec4( 1.0 );
          vMapUv = vec2( 0.125, gl_FragCoord.y / float( textureSize( uCases, 0 ).y ) );
          ${made.inMain.map_fragment}
          gl_FragColor = vec4( openWater, seaSlopes, 0.0, 0.0 );`,
        twin: (colour) => [m.waterByColour(colour.slice(0, 3)), m.seaSlopes(7)],
      };
    },
  },
  {
    name: "twilight: a cloud shell's light",
    cases: lit([0]),
    configs: [EARTHLY, { ...EARTHLY, deck: true }],
    async setup(lab, twilight) {
      const { lightClouds, caught, skyLight } = await import('/src/app/render/twilight.ts');
      const material = new lab.THREE.MeshLambertMaterial();
      lightClouds(material, twilight);
      return {
        ...lab.patched(material, lab.LIGHTS),
        main: lab.LIT('RE_Direct_Clouds'),
        twin: ([, , up, , , , , , ...ground]) =>
          skyLight(up, twilight).map(
            (sky, k) =>
              (ground[k] / Math.PI) *
              (twilight.deck ? caught(up, twilight.tall) : Math.max(up, 0) + sky),
          ),
      };
    },
  },
  {
    name: "glow: what an eye makes of a place's heat (glowOf)",
    // The ground's heat, melt's share and its heat, and how much gets out: cold, faint, about the steps of the table, past its end.
    cases: [50, 899, 900, 904.9, 905.1, 1100, 1500, 2200, 3200, 5000].flatMap((kelvin) =>
      [
        [0, 0, 1],
        [0, 0, 0.35],
        [0.2, 1450, 1],
        [1, 2900, 1],
      ].map((rest) => [kelvin, ...rest]),
    ),
    async setup() {
      const { GLOW_OF, glowTable } = await import('/src/app/render/glowMaterial.ts');
      const { glowOf } = await import('/src/model/surface/heat.ts');
      return {
        code: GLOW_OF,
        uniforms: { uGlows: { value: glowTable() } },
        main: 'gl_FragColor = vec4( glowOf( a.x, a.y, a.z, a.w ), 0.0 );',
        twin: ([kelvin, melt, molten, clear]) => glowOf(kelvin, melt, molten, clear),
      };
    },
  },
  {
    name: 'glow: by night and by day',
    // The map's light there, and the sunlight on it; how high its star stands.
    cases: [0.9, 0.05, 0, -0.03, -0.5].flatMap((up) =>
      [
        [0.8, 0.3, 0.05],
        [0.02, 0.005, 0],
        [0, 0, 0],
      ].flatMap((glow) => [0, 0.01, 0.3].map((sun) => [...glow, sun, ...way(up), 0])),
    ),
    configs: [
      { byDay: 0.05, night: 1 },
      { byDay: 0.4, night: 0.3 },
    ],
    async setup(lab, look) {
      const { addGlow, glowShown } = await import('/src/app/render/glowMaterial.ts');
      const material = new lab.THREE.MeshLambertMaterial();
      addGlow(material, look);
      const made = lab.patched(material, '#include <common>');
      return {
        ...made,
        main: `
          struct Star { vec3 position; };
          Star pointLights[ 1 ];
          pointLights[ 0 ].position = b.xyz;
          vec3 vViewPosition = vec3( 0.0 );
          vec3 normal = vec3( 0.0, 0.0, 1.0 );
          ReflectedLight reflectedLight;
          reflectedLight.directDiffuse = vec3( a.w );
          vec3 totalEmissiveRadiance = a.rgb;
          ${made.inMain.lights_fragment_end.replaceAll('NUM_POINT_LIGHTS', '1')}
          gl_FragColor = vec4( totalEmissiveRadiance, 0.0 );`,
        twin: ([r, g, b, sun, , , up]) => {
          const shown = glowShown(0.2126 * r + 0.7152 * g + 0.0722 * b, sun, up, look);
          return [r, g, b].map((c) => c * shown);
        },
      };
    },
  },
  {
    name: 'shadows: the share of a disc that another covers',
    cases: [0.01, 0.3, 0.9, 1, 1.05, 2, 3.9, 4.1, 50, 800].flatMap((other) =>
      [0, 0.01, 0.2, 0.5, 0.7, 0.99, 1.1].map((part) => [
        0.00465,
        0.00465 * other,
        0.00465 * (Math.abs(other - 1) + part * (1 + other - Math.abs(other - 1))),
      ]),
    ),
    async setup() {
      const { HIDDEN } = await import('/src/app/render/shadows.ts');
      const { hiddenShare } = await import('/src/foundation/math/shadows.ts');
      return {
        code: `#include <common>\n${HIDDEN}`,
        main: 'gl_FragColor = vec4( hiddenShare( a.x, a.y, a.z ), 0.0, 0.0, 0.0 );',
        twin: ([own, other, apart]) => [hiddenShare(own, other, apart)],
      };
    },
  },
  {
    // A world's ground, km from its middle: a moon and a far planet before the first of two stars, the moon beside the second, and rings.
    name: "shadows: what moons and rings leave of two stars' light",
    cases: [0, 0.2, 0.5, 0.9, 1, 1.1, 1.3, 2].flatMap((off) =>
      [-9000, 1500, 9000].map((z) => [20_000, 3000 * off, z + 400 * off]),
    ),
    async setup(lab) {
      const { Shadows, throughRings } = await import('/src/app/render/shadows.ts');
      const { hiddenFrom } = await import('/src/foundation/math/shadows.ts');
      const ball = (x, y, z, radius) => ({ r: { x, y, z }, radius });
      const stars = [ball(1.5e8, 0, 3e7, 7e5), ball(4e8, 3e8, 5e7, 4e5)];
      const casters = [ball(420_000, 1500, 82_000, 2600), ball(3e7, 1000, 6e6, 30_000)];
      const alpha = 0.6;
      const strip = new lab.THREE.DataTexture(
        new Uint8Array(4 * 16).fill(Math.round(255 * alpha)),
        16,
        1,
      );
      strip.needsUpdate = true;
      const shadows = new Shadows(2);
      const u = shadows.uniforms;
      const put = (to, { r, radius }) => to.set(r.x, r.y, r.z, radius);
      stars.forEach((b, k) => put(u.uStarBalls.value[k], b));
      casters.forEach((b, k) => put(u.uCasters.value[k], b));
      u.uCasting.value = casters.length;
      u.uOwnBall.value.set(0, 0, 0, 22_000);
      u.uRingPole.value.set(0, 0, 1);
      u.uRingSpan.value.set(30_000, 60_000, 16, 1);
      u.uRingStrip.value = strip;
      return {
        code: `#include <common>\n${shadows.code}`,
        uniforms: u,
        main: 'gl_FragColor = vec4( starLeft( 0, a.xyz ), starLeft( 1, a.xyz ), starLeft( 2, a.xyz ), 0.0 );',
        twin: ([x, y, z]) => {
          const left = stars.map((star) => {
            const way = [star.r.x - x, star.r.y - y, star.r.z - z];
            const up = way[2] / Math.hypot(...way);
            const on = -z / way[2];
            const out = Math.hypot(x + on * way[0], y + on * way[1]);
            const rings =
              on > 0 && out > 30_000 && out < 60_000
                ? throughRings(Math.round(255 * alpha) / 255, up)
                : 1;
            return casters.reduce((l, c) => l * (1 - hiddenFrom({ x, y, z }, star, c)), rings);
          });
          return [...left, 1];
        },
      };
    },
  },
  // The steps of the sensors view's picture (sprint 16e's step 11).
  {
    name: 'sensors: the grain of a picture',
    cases: [0, 1, 7, 511, 1103].flatMap((x) =>
      [0, 3, 1023].flatMap((y) => [0, 1, 12_345].map((seed) => [x, y, seed])),
    ),
    async setup() {
      const { GRAIN } = await import('/src/app/render/sensor/sensorPasses.ts');
      const { grain } = await import('/src/model/sensing/index.ts');
      return {
        code: GRAIN,
        main: 'gl_FragColor = vec4( grain( uvec2( a.xy ), uint( a.z ) ), 0.0 );',
        twin: ([x, y, seed]) => grain(x, y, seed),
      };
    },
  },
  {
    name: 'sensors: heat to light and back, by their tables, and a giant at a slant',
    // Logarithms, as the light goes over forty decades.
    cases: [20, 37, 61, 95, 101.3, 180, 255, 288, 385, 700, 1400, 2500, 6400].flatMap((kelvin) =>
      [0, 0.5, 1].map((cosine) => [kelvin, cosine]),
    ),
    async setup() {
      const { HEAT, heatTables } = await import('/src/app/render/sensor/heatBodies.ts');
      const { kelvinAt, radianceAt, towardsEdge } = await import('/src/model/sensing/index.ts');
      return {
        code: HEAT,
        uniforms: heatTables(),
        main: 'float light = radianceAt( a.x ); gl_FragColor = vec4( log( light ), a.x < 30.0 ? 0.0 : log( kelvinAt( light ) ), towardsEdge( a.y ), 0.0 );',
        twin: ([kelvin, cosine]) => {
          const light = radianceAt(kelvin);
          return [
            Math.log(light),
            kelvin < 30 ? 0 : Math.log(kelvinAt(light)),
            towardsEdge(cosine),
          ];
        },
      };
    },
  },
  {
    name: 'sensors: what a pixel counts',
    // Light in the picture's units, the exposure, the chance, and how many real pixels it is the mean of.
    cases: [0, 0.01, 30, 4096].flatMap((light) =>
      [1e-3, 1, 3600].flatMap((seconds) =>
        [-2, 0, 1.5].flatMap((chance) => [1, 37.5].map((many) => [light, seconds, chance, many])),
      ),
    ),
    async setup() {
      const { COUNT } = await import('/src/app/render/sensor/sensorPasses.ts');
      const { electrons, noiseOf, roomIn, unwanted } = await import('/src/model/sensing/index.ts');
      const { FILTERS, SENSORS, TELESCOPES } =
        await import('/src/foundation/content/telescopes.ts');
      const [telescope, sensor] = [TELESCOPES[4], SENSORS.ccd];
      const unit = 1000;
      const each = (s) =>
        electrons(1 / unit, telescope, sensor, 1e-7, { seconds: s }, FILTERS.green);
      const f = (x) => x.toExponential(9);
      return {
        code: COUNT,
        main: `gl_FragColor = vec4( counted( vec3( a.x ), vec3( a.y * ${f(each(1))} ), ${f(sensor.readNoise ** 2)} + a.y * ${f(sensor.dark)}, a.w, ${f(sensor.fullWell)} - a.y * ${f(sensor.dark)}, vec3( a.z ) ).r / ${f(sensor.fullWell)}, 0.0, 0.0, 0.0 );`,
        twin: ([light, seconds, chance, many]) => {
          const n = light * each(seconds);
          const lost = unwanted(telescope, sensor, { seconds }, FILTERS.green);
          const all = n + chance * noiseOf(n, sensor, lost, many);
          return [Math.min(roomIn(sensor, lost), all) / sensor.fullWell];
        },
      };
    },
  },
  {
    name: 'sensors: what a slice of an exposure adds',
    // Electrons in a whole subframe, where in an exposure of 400 subframes it begins and ends (in subframes), and the chance.
    cases: [0, 40, 30_000, 90_000].flatMap((n) =>
      [
        [0, 0.3],
        [0.3, 0.7],
        [0.6, 2.4],
        [5, 6],
        [7.5, 400],
      ].flatMap(([from, to]) => [-2, 0, 1.5].map((chance) => [n, from, to, chance])),
    ),
    async setup() {
      const { STACK } = await import('/src/app/render/sensor/sensorPasses.ts');
      const { addedBy, sliceOf, worthOf } = await import('/src/model/sensing/index.ts');
      const sensor = { readNoise: 3.1 };
      const [unwanted, room, many] = [50, 60_000, 4];
      const stack = { exposure: { seconds: 1 }, subframes: 400, filters: 1 };
      return {
        code: STACK,
        // The slice is worked out here as `sliceOf` does it: the passes are given it.
        main: `
          float open = floor( a.y );
          float part = a.y - open;
          float last = floor( a.z );
          bool within = part > 0.0 && last == open;
          float rest = part > 0.0 ? 1.0 : 0.0;
          vec4 s = within ? vec4( part, a.z - open, 0.0, 0.0 ) : vec4( part, rest, last - open - rest, a.z - last );
          float noise = 50.0 * ( a.z - a.y ) + ( ceil( a.z ) - ceil( a.y ) ) * 9.61;
          gl_FragColor = vec4( added( vec3( a.x ), vec3( 1.0 ), vec3( s.x ), vec3( s.y ), vec3( s.z ), vec3( s.w ), vec3( noise ), 4.0, 60000.0, vec3( a.w ) ).r / 60000.0, 0.0, 0.0, 0.0 );`,
        twin: ([n, from, to, chance]) => {
          const slice = sliceOf(stack, 0, from, to);
          if (Math.abs(worthOf(slice) - (to - from)) > 1e-9) return [NaN];
          return [addedBy(n, slice, sensor, { unwanted, room, many }, chance) / room];
        },
      };
    },
  },
  {
    name: 'sensors: the stretch',
    cases: [-20, 0, 15, 900, 30_000, 65_000].flatMap((n) =>
      [
        [0, 65_000],
        [10, 1000],
        [0, 1],
      ].flatMap((points) => [0, 1].map((log) => [n, ...points, log])),
    ),
    async setup() {
      const { SHOWN } = await import('/src/app/render/sensor/sensorPasses.ts');
      const { shown } = await import('/src/model/sensing/index.ts');
      return {
        code: SHOWN,
        main: 'gl_FragColor = vec4( stretched( a.x, a.y, a.z, a.w > 0.5 ), 0.0, 0.0, 0.0 );',
        twin: ([n, black, white, log]) => [
          shown(n, { black, white, curve: log ? 'log' : 'linear' }),
        ],
      };
    },
  },
  {
    name: 'sensors: what an eye sees of a light',
    cases: [1e-4, 0.003, 0.05, 1, 30, 4000, 2e5].flatMap((adapted) =>
      [1e-3, 0.02, 0.5, 1, 6, 40].flatMap((over) =>
        [
          [1, 1, 1],
          [3, 1, 0.2],
          [0.1, 0.5, 2],
        ].map((hue) => [...hue.map((h) => h * over), adapted]),
      ),
    ),
    async setup() {
      const { EYE } = await import('/src/app/render/sensor/sensorPasses.ts');
      const m = await import('/src/model/sensing/index.ts');
      const white = [1.3, 1, 0.8];
      const stateOf = (adapted) => ({ adapted: Math.max(adapted, m.DARKEST), white });
      // `a` is a light beside the one the eye is used to, as the twin's are, so that the numbers stay near 1.
      const per = (bands) => bands.map((e) => (e / m.luminanceOf([1, 1, 1])).toFixed(9)).join(', ');
      return {
        code: EYE,
        main: `float used = max( a.w, ${m.DARKEST.toFixed(9)} );
float middle = min( 0.4, 1.03 - 2.0 / ( 2.0 + log( used + 1.0 ) / 2.302585093 ) );
float scale = ( middle - 0.001 ) / ( 1.0 - middle );
gl_FragColor = vec4( sees( a.rgb, used * vec3( ${per(m.EFFICACY)} ), used * vec3( ${per(m.NIGHT_EFFICACY)} ), used, scale, vec3( 1.3, 1.0, 0.8 ) ), 0.0 );`,
        twin: ([r, g, b, adapted]) => {
          const state = stateOf(adapted);
          const unit = state.adapted / m.luminanceOf([1, 1, 1]);
          return [...m.sees([r * unit, g * unit, b * unit], state)];
        },
      };
    },
  },
  {
    name: "sensors: a point's light, pixel by pixel, with its halo",
    cases: [0.1, 1, 2, 2.6, 3.5, 4, 8].flatMap((finest) =>
      [0, 0.5, 1, 2.3, 5, 9, 40, 900].flatMap((x) =>
        [0, 0.4, 3].flatMap((y) => [0.05, 1200].map((shoulder) => [x, y, finest, shoulder])),
      ),
    ),
    async setup() {
      const { POINT_SHARE } = await import('/src/app/render/sensor/sensorPasses.ts');
      const { pointShare } = await import('/src/model/sensing/index.ts');
      return {
        code: POINT_SHARE,
        main: 'gl_FragColor = vec4( pointShare( a.xy, a.z, vec3[ 3 ]( vec3( 0.16, a.z, 3.0 ), vec3( 0.02, a.w, 2.5 ), vec3( 0.01, 9.0 * a.w, 3.0 ) ) ), 0.0, 0.0, 0.0 );',
        twin: ([x, y, finest, shoulder]) => [
          pointShare(x, y, finest, [
            { share: 0.16, shoulder: finest, slope: 3 },
            { share: 0.02, shoulder, slope: 2.5 },
            { share: 0.01, shoulder: 9 * shoulder, slope: 3 },
          ]),
        ],
      };
    },
  },
  {
    // What a piece of the way gathers: their twins are the sums they stand for, added up in small steps.
    name: "aurora: a curtain's light and a height's, over a piece of the way",
    cases: [
      [-3, 2, 0, 0.3, 0.2],
      [0.5, 0.5, 0.1, 0.1, 0.2],
      [0.2, 0.25, 0.2, 0.9, 0.35],
      [4, -1, 0.7, 0.05, 0.13],
      [-20, 20, 0, 1, 0.39],
    ],
    async setup(lab) {
      const material = (await lab.aurora('earth')).ring.material;
      const [code] = material.fragmentShader.split('void main()');
      const mean = (f, from, to, n = 20_000) => {
        let sum = 0;
        for (let k = 0; k < n; k++) sum += f(from + ((to - from) * (k + 0.5)) / n);
        return sum / n;
      };
      return {
        code,
        uniforms: material.uniforms,
        main: 'gl_FragColor = vec4( gathered( a.x, a.y ), fading( a.z, a.w, b.x ), 0.0, 0.0 );',
        twin: ([x0, x1, z0, z1, h]) => [
          mean((x) => (1 + x * x) ** -1.5, x0, x1),
          mean((z) => Math.exp(-z / h), z0, z1),
        ],
      };
    },
  },
];

/** Puts on the page what every twin needs, as `window.lab`. */
const openLab = (page) =>
  page.evaluate(async () => {
    const source = await (await fetch('/src/app/render/surfaceTextures.ts')).text();
    const THREE = await import(source.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
    const renderer = new THREE.WebGLRenderer();

    /** Draws an object into a picture of floats, and reads them: RGBA, from the bottom row up. */
    const read = (object, camera, width, height) => {
      const target = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.FloatType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
      const scene = new THREE.Scene();
      scene.add(object);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const out = new Float32Array(4 * width * height);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, out);
      renderer.setRenderTarget(null);
      target.dispose();
      object.geometry.dispose();
      object.material.dispose();
      return out;
    };

    /** The same of a ShaderMaterial alone, over all the picture. */
    const floats = (material, width, height) => {
      material.blending = THREE.NoBlending;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      mesh.frustumCulled = false;
      return read(mesh, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), width, height);
    };

    window.lab = {
      THREE,
      renderer,
      read,
      floats,

      /**
       * The code, uniforms and defines that the game's patches give a material (`patchShader`), with `code` in place of
       * three.js's own shader before main; `inMain` is what they make of the chunks that lie inside it, by name.
       */
      patched(material, code) {
        // The last is only for those that look for it (`lightWithinEdges`).
        const chunks = ['map_fragment', 'lights_fragment_end', 'normal_pars_fragment'];
        const mark = '// --- in main ---';
        const shader = {
          uniforms: {},
          vertexShader: '#include <normal_pars_vertex>',
          fragmentShader: [code, ...chunks.map((c) => `#include <${c}>`)].join(`\n${mark}\n`),
        };
        material.onBeforeCompile(shader, renderer);
        const [before, ...parts] = shader.fragmentShader.split(mark);
        return {
          code: before,
          inMain: Object.fromEntries(chunks.map((c, k) => [c, parts[k]])),
          uniforms: shader.uniforms,
          defines: { ...material.defines },
        };
      },
      /** Around a light function of three.js's shape (`RE_Direct_…`): what it needs before it, and a call of it. */
      LIGHTS: `#include <common>
        vec3 vNormal;
        #include <lights_lambert_pars_fragment>`,
      LIT: (name) => `
        vNormal = vec3( 0.0, 0.0, 1.0 );
        IncidentLight light;
        light.color = vec3( 1.0 );
        light.direction = a.xyz;
        light.visible = true;
        LambertMaterial ground;
        ground.diffuseColor = c.rgb;
        ground.specularStrength = 0.0;
        ReflectedLight sent = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
        ${name}( light, vec3( 0.0 ), vNormal, b.xyz, vNormal, ground, sent );
        gl_FragColor = vec4( sent.directDiffuse, 0.0 );`,

      /** A real body's aurora, with its northern ring as the map draws it. */
      async aurora(id, seed = null) {
        const { AuroraRings } = await import('/src/app/render/auroraMaterial.ts');
        const { auroraOf } = await import('/src/model/surface/aurora.ts');
        const { generateRealSystem } = await import('/src/generation/scenarios/realSystem.ts');
        window.lab.real ??= generateRealSystem(2461000.5);
        const own = auroraOf(window.lab.real, id);
        const aurora = seed === null ? own : { ...own, seed };
        const rings = new AuroraRings(aurora, { lux: 0, twilight: null });
        return { aurora, ring: rings.group.children[0] };
      },

      /** What the shader and the twin say of each case, or an error. */
      compare(cases, { code, main, twin, uniforms = {}, defines = {} }) {
        const data = new Float32Array(16 * cases.length);
        cases.forEach((c, k) => data.set(c, 16 * k));
        const given = new THREE.DataTexture(
          data,
          4,
          cases.length,
          THREE.RGBAFormat,
          THREE.FloatType,
        );
        given.needsUpdate = true;
        const from = (k) => `texelFetch( uCases, ivec2( ${k}, int( gl_FragCoord.y ) ), 0 )`;
        const drawn = floats(
          new THREE.ShaderMaterial({
            defines,
            uniforms: { ...uniforms, uCases: { value: given } },
            vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
            fragmentShader: `
              ${code.includes('uniform sampler2D uCases') ? '' : 'uniform sampler2D uCases;'}
              ${code}
              void main() {
                vec4 a = ${from(0)};
                vec4 b = ${from(1)};
                vec4 c = ${from(2)};
                vec4 d = ${from(3)};
                ${main}
              }`,
          }),
          1,
          cases.length,
        );
        given.dispose();
        return cases.map((c, k) => {
          const says = [...twin(c)];
          return { case: c, twin: says, drawn: [...drawn.slice(4 * k, 4 * k + says.length)] };
        });
      },
    };
  });

async function twins(page, check) {
  await openLab(page);
  for (const { name, cases, setup, configs = [null], within = 1e-3 } of TWINS) {
    for (const [n, config] of configs.entries()) {
      const rows = await page.evaluate(
        async ([source, cases, config]) => {
          // A method's source is not an expression by itself.
          const { setup } = new Function(`return { ${source} }`)();
          return window.lab.compare(cases, await setup(window.lab, config));
        },
        [setup.toString(), cases, config],
      );
      const off = (row) =>
        Math.max(
          ...row.twin.map((t, k) => {
            const d = Math.abs(row.drawn[k] - t) / Math.max(Math.abs(t), 0.01);
            return Number.isFinite(d) ? d : Infinity;
          }),
        );
      const worst = rows.reduce((a, b) => (off(b) > off(a) ? b : a));
      const some = rows.some((r) => r.drawn.some((c) => c !== 0));
      check(
        some && off(worst) <= within,
        `1. ${name}${configs.length > 1 ? ` (${n + 1} of ${configs.length})` : ''}: shader and twin within ${off(worst).toExponential(1)} over ${rows.length} cases${
          off(worst) <= within ? '' : `; worst ${JSON.stringify(worst)}`
        }${some ? '' : '; all drew nothing'}`,
      );
    }
  }
}

/**
 * The aurora's sum: the mean of what its shader adds up over a ring, looked at from far over the pole, is tied to the ring's
 * true luminance, cd/m², by `meanSum` in `auroraMaterial.ts`. Over many seeds' folds, as one ring's can be half or twice another's.
 *
 * **They don't agree as its comment says.** The mean should be that luminance, to some 15%; it is about a third of it, alike for a
 * ring that the wind drives and for one that the planet's spin does, so aurorae are drawn some three times too faint. To
 * mend it changes the map's look, which sprint 16e must not (S16e-2): see step 2's build notes. Until then this holds the
 * shader to what it draws, as measured with these seeds.
 */
const AURORA_SHARES = { earth: 0.39, jupiter: 0.334, saturn: 0.337 };

async function auroraSum(page, check) {
  for (const [id, measured] of Object.entries(AURORA_SHARES)) {
    const { mean, luminance } = await page.evaluate(async (id) => {
      const { THREE, renderer, aurora, read } = window.lab;
      const side = 200;
      const far = 100;
      // The ring's shader reckons a pixel's size by the canvas.
      renderer.setSize(side, side, false);
      const [seeds, sums] = [16, []];
      let luminance = 0;
      for (let k = 1; k <= seeds; k++) {
        // Spread over the noise's tile, which a seed gives a place in.
        const { aurora: says, ring } = await aurora(id, Math.floor(k * 610_646) % 988_027);
        luminance = says.luminance;
        const { material } = ring;
        // The sum itself, and not a picture of it.
        const shown =
          'gl_FragColor = vec4( max( film( behind + sum * uBright / uUnit ) - ground, 0.0 ), 1.0 );';
        if (!material.fragmentShader.includes(shown)) throw new Error("the aurora's last line");
        material.fragmentShader = material.fragmentShader.replace(
          shown,
          'gl_FragColor = vec4( sum * uBright, 1.0 );',
        );
        ring.quaternion.identity();
        const { size } = says.ovals[0];
        const wide = material.uniforms.uOval.value.y;
        const reach = 1.1 * Math.sin(size + 2.6 * wide);
        const camera = new THREE.PerspectiveCamera(
          (2 * Math.atan(reach / (far - Math.cos(size))) * 180) / Math.PI,
          1,
          1,
          2 * far,
        );
        camera.position.set(0, far, 0);
        camera.up.set(0, 0, 1);
        camera.lookAt(0, 0, 0);
        const drawn = read(ring, camera, side, side);
        let [sum, pixels] = [0, 0];
        for (let at = 0; at < side * side; at++) {
          const [x, y] = [at % side, Math.floor(at / side)].map(
            (c) => ((2 * (c + 0.5)) / side - 1) * reach,
          );
          if (Math.abs(Math.asin(Math.min(Math.hypot(x, y), 1)) - size) > wide) continue;
          const [r, g, b] = drawn.subarray(4 * at);
          sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          pixels++;
        }
        sums.push(sum / pixels);
      }
      return { mean: sums.reduce((a, b) => a + b) / seeds, luminance };
    }, id);
    const share = mean / luminance;
    check(
      Math.abs(share / measured - 1) <= 0.03,
      `1. aurora's sum: ${id}'s ring is drawn at ${mean.toExponential(2)} cd/m², ${share.toFixed(3)} of its luminance (${measured} measured)`,
    );
  }
}

/**
 * The picture of light that `createGlowDrawer` makes of a heat map: each pixel in its place, and as `glowOf` says to a byte; and the
 * same again after the graphics context was lost, as what a card has drawn is then gone. In a renderer of its own.
 */
async function glowDrawer(page, check) {
  const worst = await page.evaluate(async () => {
    const { THREE } = window.lab;
    const { createGlowDrawer } = await import('/src/app/render/glowMaterial.ts');
    const { glowOf, halfOf } = await import('/src/model/surface/heat.ts');
    const renderer = new THREE.WebGLRenderer();
    const drawer = createGlowDrawer(renderer);
    const [width, height] = [4, 2];
    const temperature = [300, 1500, 2000, 3000, 1800, 1200, 2500, 950];
    const melt = [255, 0, 51, 0, 102, 255, 0, 0];
    const molten = [2400, 0, 2200, 0, 2600, 1900, 0, 0];
    const texture = drawer.draw(
      {
        width,
        height,
        temperature: Uint16Array.from(temperature, halfOf),
        melt: Uint8Array.from(melt),
        molten: Uint16Array.from(molten, halfOf),
        clear: null,
      },
      1,
    );
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { uGlow: { value: texture } },
        vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader:
          'uniform sampler2D uGlow; void main() { gl_FragColor = texelFetch( uGlow, ivec2( gl_FragCoord.xy ), 0 ); }',
      }),
    );
    const scene = new THREE.Scene().add(quad);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const coded = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    /** The furthest off, in steps of an sRGB byte. */
    const off = () => {
      const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType });
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const out = new Float32Array(4 * width * height);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, out);
      renderer.setRenderTarget(null);
      let most = 0;
      for (let at = 0; at < width * height; at++) {
        // The map's first row is the north, which is the picture's last.
        const row = height - 1 - Math.floor(at / width);
        const light = glowOf(temperature[at], melt[at] / 255, molten[at]);
        light.forEach((c, k) => {
          const drawn = out[4 * (row * width + (at % width)) + k];
          most = Math.max(most, Math.abs(coded(drawn) - coded(c)));
        });
      }
      return most;
    };
    const before = off();
    const card = renderer.getContext().getExtension('WEBGL_lose_context');
    const said = (event) =>
      new Promise((done) =>
        renderer.domElement.addEventListener(event, () => setTimeout(done, 0), { once: true }),
      );
    const lost = said('webglcontextlost');
    card.loseContext();
    await lost;
    const back = said('webglcontextrestored');
    card.restoreContext();
    await back;
    const after = off();
    renderer.forceContextLoss();
    return [before, after];
  });
  check(
    worst.every((w) => w < 1),
    `1. a heat map is drawn as its glow, within ${worst[0].toFixed(2)} of a byte's step, and within ${worst[1].toFixed(2)} after the graphics context was lost`,
  );
}

/** The same picture for the sensors view (sprint 16e): W/m²/sr, as Planck's law has it, over the map's brightest. */
async function realGlowDrawer(page, check) {
  const { worst, brightest } = await page.evaluate(async () => {
    const { THREE, renderer } = window.lab;
    const { createGlowDrawer, REAL_DARK } = await import('/src/app/render/glowMaterial.ts');
    const { halfOf } = await import('/src/model/surface/heat.ts');
    const { BAND_RANGES, thermalRadiance } = await import('/src/model/sensing/index.ts');
    const [width, height] = [4, 2];
    const temperature = [300, 1500, 2000, 3000, 1800, 1200, 2500, 950];
    const melt = [255, 0, 51, 0, 102, 255, 0, 0];
    const molten = [2400, 0, 2200, 0, 2600, 1900, 0, 0];
    const drawer = createGlowDrawer(renderer, true);
    const texture = drawer.draw(
      {
        width,
        height,
        temperature: Uint16Array.from(temperature, halfOf),
        melt: Uint8Array.from(melt),
        molten: Uint16Array.from(molten, halfOf),
        clear: null,
      },
      1,
    );
    const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType });
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { uGlow: { value: texture } },
        vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader:
          'uniform sampler2D uGlow; void main() { gl_FragColor = texelFetch( uGlow, ivec2( gl_FragCoord.xy ), 0 ); }',
      }),
    );
    renderer.setRenderTarget(target);
    renderer.render(new THREE.Scene().add(quad), new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    const out = new Float32Array(4 * width * height);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, out);
    renderer.setRenderTarget(null);
    const unit = texture.userData.unit;
    const gives = (kelvin, k) => (kelvin < REAL_DARK ? 0 : thermalRadiance(kelvin, BAND_RANGES[k]));
    let worst = 0;
    let brightest = 0;
    for (let at = 0; at < width * height; at++) {
      const row = height - 1 - Math.floor(at / width);
      const part = melt[at] / 255;
      for (const k of [0, 1, 2]) {
        const wanted = (1 - part) * gives(temperature[at], k) + part * gives(molten[at], k);
        const drawn = unit * out[4 * (row * width + (at % width)) + k];
        brightest = Math.max(brightest, drawn);
        // A float16 over the brightest holds no more than a 10⁷th of it.
        worst = Math.max(worst, Math.abs(drawn - wanted) / (wanted + 1e-6 * unit));
      }
    }
    target.dispose();
    texture.dispose();
    drawer.dispose();
    return { worst, brightest };
  });
  check(
    worst < 0.01,
    `1. the sensors' glow is Planck's to ${(100 * worst).toFixed(2)}%, up to ${brightest.toExponential(2)} W/m²/sr`,
  );
}

/**
 * The sensors view's blur (sprint 16e): one bright pixel, drawn through `SensorPasses`' two passes of it, keeps its light and is as wide as asked, in each
 * band for itself; and a half-float picture is what all of it is drawn in.
 */
async function sensorBlur(page, check) {
  const { wide, kept, asked } = await page.evaluate(async () => {
    const { THREE, renderer } = window.lab;
    const { SensorPasses } = await import('/src/app/render/sensor/sensorPasses.ts');
    const size = 64;
    const target = (type) =>
      new THREE.WebGLRenderTarget(size, size, {
        type,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
    const [half, whole] = [target(THREE.HalfFloatType), target(THREE.FloatType)];
    const data = new Float32Array(4 * size * size);
    data.fill(1000, 4 * (32 * size + 32), 4 * (32 * size + 32) + 4);
    const from = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
    from.needsUpdate = true;
    const passes = new SensorPasses(renderer);
    const u = passes.uniforms('optics');
    const asked = [2.75, 2.2, 1];
    u.uBlur.value.set(...asked);
    u.uWay.value = [1, 0];
    passes.draw('optics', from, half);
    u.uWay.value = [0, 1];
    passes.draw('optics', half.texture, whole);
    const out = new Float32Array(4 * size * size);
    renderer.readRenderTargetPixels(whole, 0, 0, size, size, out);
    renderer.setRenderTarget(null);
    const sums = [0, 1, 2].map((k) => {
      let [all, across] = [0, 0];
      for (let at = 0; at < size * size; at++) {
        const light = out[4 * at + k];
        all += light;
        across += light * ((at % size) - 32) ** 2;
      }
      return { all: all / 1000, wide: Math.sqrt(across / all) };
    });
    passes.dispose();
    half.dispose();
    whole.dispose();
    from.dispose();
    return { wide: sums.map((s) => s.wide), kept: sums.map((s) => s.all), asked };
  });
  check(
    wide.every((w, k) => Math.abs(w / asked[k] - 1) < 0.02) &&
      kept.every((k) => Math.abs(k - 1) < 0.005),
    `1. the sensors' blur is ${wide.map((w) => w.toFixed(3)).join(', ')} px wide where ${asked.join(', ')} are asked, and keeps ${kept.map((k) => k.toFixed(4)).join(', ')} of the light`,
  );
}

/**
 * …and its halo (step 11b): a bright pixel in a picture of the real size, and a bright patch outside it, drawn through `SensorHalo`, against the
 * formula (`wingAt`) at distances from 3 to 1,000 pixels; for telescopes and zooms from a halo finer than a pixel to one wider than the picture.
 */
async function sensorHalo(page, check) {
  const cases = await page.evaluate(async () => {
    const { THREE, renderer } = window.lab;
    const { SensorPasses } = await import('/src/app/render/sensor/sensorPasses.ts');
    const halo = await import('/src/app/render/sensor/halo.ts');
    const m = await import('/src/model/sensing/index.ts');
    const { TELESCOPES } = await import('/src/foundation/content/telescopes.ts');
    const [width, height] = [1201, 1024];
    const target = (w, h, type = THREE.HalfFloatType) =>
      new THREE.WebGLRenderTarget(w, h, {
        type,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
    // As `SensorRenderer`'s: each pass says for itself whether it adds.
    const { autoClear } = renderer;
    renderer.autoClear = false;
    const passes = new SensorPasses(renderer);
    const drawn = new halo.SensorHalo();
    drawn.setSize(width);
    const light = (w, h, at, side) => {
      const t = target(w, h);
      renderer.setRenderTarget(t);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.setClearColor(new THREE.Color().setRGB(40_000, 20_000, 10_000), 1);
      t.scissorTest = true;
      t.scissor.set(at[0], at[1], side, side);
      renderer.setRenderTarget(t);
      renderer.clear();
      renderer.setClearColor(0x000000, 1);
      return t;
    };
    const [half, to] = [target(width, height), target(width, height, THREE.FloatType)];
    const black = light(width, height, [0, 0], 0);
    const point = light(width, height, [83, 301], 1);
    const around = halo.aroundSize(width);
    // Two of its pixels a side: 16 of the picture's, whose middle is 120 pixels left of it and at a height of 400.
    const beside = light(around.width, around.height, [112, 177], 2);
    const out = new Float32Array(4 * width * height);
    const draw = (telescope, wave, pixel, scene, outside) => {
      const wings = [1, 0.8, 0.7].map((k) => m.inPixels(m.haloOf(telescope, wave * k), pixel));
      renderer.setRenderTarget(to);
      renderer.clear();
      const mix = new THREE.Matrix3();
      drawn.draw(passes, { scene, around: outside, mix, star: null }, wings, half, to);
      renderer.readRenderTargetPixels(to, 0, 0, width, height, out);
      return wings;
    };
    const off = (wings, from, all, far) => {
      // The mean of 16 places round it, as a ring is what is asked for; the worst over distances and bands.
      let worst = [0, 0];
      for (const d of far)
        for (const k of [0, 1, 2]) {
          const errors = [];
          for (let way = 0; way < 16; way++) {
            const x = Math.round(from[0] + d * Math.cos((way * Math.PI) / 8));
            const y = Math.round(from[1] + d * Math.sin((way * Math.PI) / 8));
            if (x < 0 || y < 0 || x >= width || y >= height) continue;
            const r = Math.hypot(x - from[0], y - from[1]);
            const want = wings[k].reduce((s, w) => s + m.wingAt(w, r), 0) * all[k];
            errors.push(out[4 * (y * width + x) + k] / want - 1);
          }
          if (errors.length === 0) continue;
          const mean = errors.reduce((a, b) => a + b) / errors.length;
          if (Math.abs(mean) > Math.abs(worst[0])) worst = [mean, d, k];
        }
      return worst;
    };
    const far = [3, 4, 6, 9, 14, 20, 30, 45, 70, 100, 150, 220, 330, 500, 700, 1000];
    const results = [];
    for (const [id, finest] of [
      ['class-30m', 0.001],
      ['hubble-class', 0.05],
      ['hubble-class', 1],
      ['class-1m', 8],
      ['refractor-100mm', 0.5],
      ['close-range-camera', 8],
    ]) {
      const telescope = TELESCOPES.find((t) => t.id === id);
      const wave = 640e-9;
      const pixel = m.sharpness(telescope.aperture, wave) / finest;
      // A halo whose pixels are finer than the bell curves it is made of isn't drawn nearer than its middle.
      const near = far.filter((d) => d >= 1.5 * finest);
      const all = [40_000, 20_000, 10_000];
      const start = performance.now();
      const wings = draw(telescope, wave, pixel, point, null);
      const ms = performance.now() - start;
      const inside = off(wings, [83, 301], all, near);
      const from = [8 * 113 - halo.AROUND, 8 * 178 - halo.AROUND];
      draw(telescope, wave, pixel, black, beside);
      const outside = off(
        wings,
        [from[0] - 0.5, from[1] - 0.5],
        all.map((v) => 256 * v),
        [180, 300, 500, 700, 1000],
      );
      results.push({ id, finest, inside, outside, ms });
    }
    for (const t of [half, to, black, point, beside]) t.dispose();
    drawn.dispose();
    passes.dispose();
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(null);
    return results;
  });
  for (const { id, finest, inside, outside, ms } of cases)
    check(
      Math.abs(inside[0]) < 0.08 && Math.abs(outside[0]) < 0.04,
      `1. the sensors' halo of the ${id}, where the finest detail is ${finest} px, is within ${(100 * inside[0]).toFixed(1)}% of its formula (at ${inside[1]} px), and ${(100 * outside[0]).toFixed(1)}% from outside the picture (at ${outside[1]} px); ${ms.toFixed(0)} ms`,
    );
}

/**
 * …and the eye's own glare (step 12), drawn by the same class from `EYE_GLARE`, against the CIE's function (`glareAt`); with `pool`, which
 * gives the mean of each square.
 */
async function sensorGlare(page, check) {
  const { worst, pooled } = await page.evaluate(async () => {
    const { THREE, renderer } = window.lab;
    const { SensorPasses } = await import('/src/app/render/sensor/sensorPasses.ts');
    const { SensorHalo } = await import('/src/app/render/sensor/halo.ts');
    const m = await import('/src/model/sensing/index.ts');
    const [width, height] = [1201, 1024];
    const target = (w, h, type) =>
      new THREE.WebGLRenderTarget(w, h, {
        type,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
    const { autoClear } = renderer;
    renderer.autoClear = false;
    const passes = new SensorPasses(renderer);
    const halo = new SensorHalo();
    halo.setSize(width);
    const [scene, half] = [0, 1].map(() => target(width, height, THREE.HalfFloatType));
    const to = target(width, height, THREE.FloatType);
    const at = [83, 301];
    renderer.setRenderTarget(scene);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.setClearColor(new THREE.Color().setRGB(40_000, 40_000, 40_000), 1);
    scene.scissorTest = true;
    scene.scissor.set(...at, 1, 1);
    renderer.setRenderTarget(scene);
    renderer.clear();
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(to);
    renderer.clear();
    const light = { scene, around: null, mix: new THREE.Matrix3(), star: null };
    halo.drawLevels(passes, light, [m.EYE_GLARE, m.EYE_GLARE, m.EYE_GLARE], half, to);
    const out = new Float32Array(4 * width * height);
    renderer.readRenderTargetPixels(to, 0, 0, width, height, out);
    let worst = [0, 0];
    for (const d of [9, 14, 20, 30, 45, 70, 100, 150, 220, 330, 500, 700, 1000]) {
      const errors = [];
      for (let way = 0; way < 16; way++) {
        const x = Math.round(at[0] + d * Math.cos((way * Math.PI) / 8));
        const y = Math.round(at[1] + d * Math.sin((way * Math.PI) / 8));
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const r = Math.hypot(x - at[0], y - at[1]);
        const want = 40_000 * m.glareAt(r * m.EYE_PIXEL) * m.EYE_PIXEL ** 2;
        errors.push(out[4 * (y * width + x)] / want - 1);
      }
      const mean = errors.reduce((a, b) => a + b) / errors.length;
      if (Math.abs(mean) > Math.abs(worst[0])) worst = [mean, d];
    }
    const small = target(Math.floor(width / m.GAZE_OF), height / m.GAZE_OF, THREE.FloatType);
    passes.draw('pool', scene.texture, small);
    const squares = new Float32Array(4 * small.width * small.height);
    renderer.readRenderTargetPixels(small, 0, 0, small.width, small.height, squares);
    const [i, j] = at.map((v) => Math.floor(v / m.GAZE_OF));
    const pooled = (squares[4 * (j * small.width + i)] * m.GAZE_OF ** 2) / 40_000;
    for (const t of [scene, half, to, small]) t.dispose();
    halo.dispose();
    passes.dispose();
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(null);
    return { worst, pooled };
  });
  check(
    Math.abs(worst[0]) < 0.06 && Math.abs(pooled - 1) < 0.01,
    `1. the eye's glare is within ${(100 * worst[0]).toFixed(1)}% of the CIE's function (at ${worst[1]} px) from 9 to 1,000 px, and a square's mean within ${(100 * Math.abs(pooled - 1)).toFixed(2)}%`,
  );
}

// ---- 2. Worlds ----------------------------------------------------------------------------------

/**
 * Six worlds close up, posed as `screens.mjs` does, but for how far round from under its star each is seen (`turn`, rad). Their
 * seeds are fixed, as their pictures are. `needs`: what must be there for the picture to be a guard of it.
 */
const WORLDS = [
  // Sea, land and broken cloud under air.
  { name: 'continental', seed: 'seed-75', id: 'gen-p3', turn: 0.9, needs: ['clouds'] },
  // Open water with the star's glint on it.
  { name: 'ocean', seed: 'seed-138', id: 'gen-p4', turn: 0.9, needs: ['clouds'] },
  // A crust in cracks of melt, half of it in the night, with the deck over it taken off.
  { name: 'molten', seed: 'seed-30', id: 'gen-p2', turn: 1.6, bare: true, needs: ['glow'] },
  // Loose ground, no air, and steep slopes.
  { name: 'cratered', seed: 'seed-4', id: 'gen-p1', turn: 0.9, needs: [] },
  // A giant whose gas glows, and aurorae in its night.
  { name: 'hot-giant', seed: 'seed-391', id: 'gen-p2', turn: 1.9, needs: ['glow', 'aurora'] },
  { name: 'ringed-giant', seed: 'seed-1', id: 'gen-p6', turn: 0.9, needs: ['rings'] },
];
/** CSS px: the discs' radius, and the side of the square kept round them. */
const DISC = 300;
const SIDE = 640;
/** The most a byte may differ, and the mean of all, for it to be rounding. */
const LARGEST = 3;
const MEAN = 0.05;
const ROUNDING = 1;

const recorded = resolve(root, 'test/smoke/shaders');

const until = (page, f, arg, timeout = 40_000) => page.waitForFunction(f, arg, { timeout });
/** So many frames drawn. */
const frames = (page, n) =>
  page.evaluate(
    (n) =>
      new Promise((done) => {
        const next = () => (n-- > 0 ? requestAnimationFrame(next) : done());
        next();
      }),
    n,
  );

/** Brings a world up in its pose, with all its maps on, and the picture settled. */
async function pose(page, { seed, id, turn, bare = false }) {
  await page.evaluate(async (bare) => {
    const { useSettings } = await import('/src/app/store/settings.ts');
    useSettings.getState().setDeveloper('bareGround', bare);
  }, bare);
  await page.evaluate((seed) => window.__spaceGame.generated(seed), seed);
  await until(
    page,
    (seed) => window.__spaceGame.world.getState().scenario.params.seed === seed,
    seed,
  );
  await frames(page, 3);
  await page.evaluate((id) => {
    const view = window.__spaceGame.view.getState();
    view.resetFilters();
    view.setLayer('orbits', false);
    view.setLayer('trajectories', 'none');
    view.setLayer('belts', false);
    view.select(null);
    view.focusOn({ kind: 'body', id });
  }, id);
  await until(page, () => !window.__spaceGame.camera().animating);
  for (let k = 0; k < 4; k++) {
    await page.evaluate(
      ([id, turn, radius, first]) => {
        const g = window.__spaceGame;
        const { world, disc } = g.body(id);
        const { distance } = g.camera();
        g.setCamera({
          yaw: Math.atan2(-world[1], -world[0]) + turn,
          pitch: 0.2,
          // From a distance that is the same whatever the camera did before.
          distance: first
            ? 10 * g.world.getState().world.system.bodies[id].radius
            : (distance * disc) / radius,
        });
      },
      [id, turn, DISC, k === 0],
    );
    await frames(page, 3);
  }
  await until(
    page,
    (id) => {
      const s = window.__spaceGame.surface(id);
      return (
        (s.level === 2 || !s.groundShown) && (s.sky === null || !s.cloudsShown || s.clouds === 2)
      );
    },
    id,
  );
  // Everything else in view has its maps too, when nothing changes any more.
  await page.evaluate(async (side) => {
    const sum = () => {
      const { data } = window.__spaceGame.picture(side);
      let h = 0;
      for (let k = 0; k < data.length; k++) h = Math.imul(h ^ data[k], 0x01000193);
      return h;
    };
    let same = 0;
    for (let was = sum(); same < 3;) {
      await new Promise((r) => setTimeout(r, 150));
      const now = sum();
      same = now === was ? same + 1 : 0;
      was = now;
    }
  }, SIDE);
}

/** The picture drawn now (a WebP, which Chrome makes lossless at quality 1, in base 64) and its hash, and against a recorded one how far apart they are. */
const shoot = (page, before) =>
  page.evaluate(
    async ([side, before, rounding]) => {
      const now = window.__spaceGame.picture(side);
      const { width, height, data } = now;
      let hash = 0x811c9dc5;
      for (let k = 0; k < data.length; k++) hash = Math.imul(hash ^ data[k], 0x01000193);
      const webp = async (image) => {
        const canvas = new OffscreenCanvas(width, height);
        canvas.getContext('2d').putImageData(image, 0, 0);
        const bytes = new Uint8Array(
          await (await canvas.convertToBlob({ type: 'image/webp', quality: 1 })).arrayBuffer(),
        );
        let text = '';
        for (const b of bytes) text += String.fromCharCode(b);
        return btoa(text);
      };
      const drawn = { hash: (hash >>> 0).toString(16), webp: await webp(now) };
      if (!before) return drawn;
      const image = await createImageBitmap(
        await (await fetch(`data:image/webp;base64,${before}`)).blob(),
        { colorSpaceConversion: 'none' },
      );
      if (image.width !== width || image.height !== height)
        return { ...drawn, largest: 255, mean: 255, share: 1 };
      const canvas = new OffscreenCanvas(width, height).getContext('2d');
      canvas.drawImage(image, 0, 0);
      const old = canvas.getImageData(0, 0, width, height).data;
      const where = new ImageData(width, height);
      let [largest, sum, over] = [0, 0, 0];
      for (let k = 0; k < data.length; k += 4) {
        let most = 0;
        for (let c = 0; c < 3; c++) {
          const d = Math.abs(data[k + c] - old[k + c]);
          where.data[k + c] = 32 * d;
          sum += d;
          most = Math.max(most, d);
        }
        where.data[k + 3] = 255;
        largest = Math.max(largest, most);
        if (most > rounding) over++;
      }
      const pixels = width * height;
      return {
        ...drawn,
        largest,
        mean: sum / (3 * pixels),
        share: over / pixels,
        difference: largest > 0 ? await webp(where) : null,
      };
    },
    [SIDE, before, ROUNDING],
  );

async function worlds(page, check) {
  const record = process.env.SHADERS_RECORD === '1';
  const copies = process.env.SHADERS_OUT && resolve(process.env.SHADERS_OUT);
  if (record) mkdirSync(recorded, { recursive: true });
  if (copies) mkdirSync(copies, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__spaceGame?.frame);
  // Before the first system comes: its clock then never runs, and aurorae's folds, which go by it, stay where they begin.
  await freeze(page, true);
  for (const world of WORLDS) {
    const { name, seed, id, needs } = world;
    await pose(page, world);
    const has = await page.evaluate((id) => {
      const s = window.__spaceGame.surface(id);
      return {
        glow: s.glows === true && s.groundShown,
        clouds: s.cloudsShown,
        aurora: window.__spaceGame.bodySphere(id).aurorae?.length > 0,
        rings: !!window.__spaceGame.world.getState().world.system.bodies[id].rings,
        ground: s.hash,
      };
    }, id);
    check(
      needs.every((n) => has[n]),
      `2. ${name} (${seed}'s ${id}) shows its ${['ground', ...needs].join(', ')}: ${JSON.stringify(has)}`,
    );
    const file = resolve(recorded, `${name}.webp`);
    const before = !record && existsSync(file) ? readFileSync(file, 'base64') : null;
    const d = await shoot(page, before);
    const write = (path, webp) => writeFileSync(path, Buffer.from(webp, 'base64'));
    if (copies) write(resolve(copies, `${name}.webp`), d.webp);
    if (record) {
      write(file, d.webp);
      console.log(`  recorded ${name}.webp, ${d.hash}`);
      continue;
    }
    if (!check(before !== null, `2. ${name} has a picture in test/smoke/shaders`)) continue;
    const same = d.largest === 0;
    const close = d.largest <= LARGEST && d.mean <= MEAN;
    const says = same
      ? `the same pixel for pixel (${d.hash})`
      : `largest difference ${d.largest} of 255, mean ${d.mean.toFixed(4)}, ${(100 * d.share).toFixed(2)}% of pixels off by over ${ROUNDING} (${d.hash})`;
    check(close, `2. ${name} is drawn as recorded: ${says}`);
    // Said even when it passes: rounding, but something has changed.
    if (close && !same) console.log(`  shaders: ${name}: ${says}`);
    if (!close) {
      write(resolve(outDir, `shaders-${name}.webp`), d.webp);
      if (d.difference) write(resolve(outDir, `shaders-${name}-difference.webp`), d.difference);
    }
  }
}

await smoke('shaders', async (page, check) => {
  const part = process.env.SHADERS_PART;
  if (part !== 'worlds') {
    await page.goto(url, { waitUntil: 'networkidle' });
    await twins(page, check);
    await realGlowDrawer(page, check);
    await sensorBlur(page, check);
    await sensorHalo(page, check);
    await sensorGlare(page, check);
    await glowDrawer(page, check);
    await auroraSum(page, check);
  }
  if (part === 'twins') return;
  if (!useGpu) return worlds(page, check);
  const software = await launchBrowser(false);
  try {
    await worlds(await software.newPage(), check);
  } finally {
    await software.close();
  }
});
