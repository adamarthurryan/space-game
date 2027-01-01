// Headless-browser checks of generated worlds' own maps (sprint 16d; planning/sprint-16d.md, "Tests",
// Smoke): a cratered planet and a moon of old ice up close wear maps of their own, in sizes that follow
// the disc; on Medium, the default, they are lit by their slopes, a crater on its proper side; young ice wears one of its own too;
// the same after a reload; the shared maps with Settings → Graphics → Surface detail on Low; a new system drops the old one's; and in it, a world
// with seas and a gas giant; and in a third, a molten world under a closed deck, whose ground is made and seen only with Hide clouds and air on; the star's glint on open water, on a world of sea and the real Earth, and not on land,
// ice or at night, and the flat full disc of dusty ground. And in a fourth, aurorae at night, by field and air. Screenshots surfaces-1-cratered.png to surfaces-11-aurora.png.
//
//   node test/smoke/run.mjs surfaces

import { resolve } from 'node:path';
import { findSystem } from './find.mjs';
import { freeze, outDir, smoke, url } from './lib.mjs';

/** A system with a cratered planet, a moon of old ice with basins, and a world of young ice. */
const { seed: SEED, found } = findSystem(
  'a cratered planet, a large moon of old ice and an icy world',
  ({ system }) => {
    const worlds = Object.values(system.bodies).filter((b) => b.world);
    const first = (test) => worlds.find(test)?.id;
    const rock = first((b) => b.class === 'planet' && b.world.surface === 'cratered');
    const ice = first(
      (b) =>
        b.class !== 'planet' &&
        b.world.surface === 'cratered-ice' &&
        b.world.cratering?.basins > 1 &&
        b.radius > 800,
    );
    const other = first((b) => b.world.surface === 'icy');
    return rock && ice && other && { rock, ice, other };
  },
);
/** One all sea under clear air, to look for the star's glint on. */
const { seed: WET, found: wet } = findSystem('a world of open sea', ({ system }) => {
  const id = Object.values(system.bodies).find(
    (b) =>
      b.world?.surface === 'ocean' &&
      b.world.ocean === 'surface' &&
      b.world.atmosphere.pressure < 10,
  )?.id;
  return id && { id };
});
/** A third, for ground that shines by itself: near its melting point, so most of it is crust. */
const { seed: HOT, found: hot } = findSystem('a molten planet with a crust', ({ system }) => {
  const id = Object.values(system.bodies).find(
    (b) => b.world?.surface === 'molten' && b.world.temperature < 1900,
  )?.id;
  return id && { id };
});
/** And for aurorae: a world with a live field under air that isn't a closed deck, and one with air and no field. */
const { seed: LIT, found: lit } = findSystem(
  'a world with a magnetic field and air, and one with air alone',
  ({ system }) => {
    const first = (field) =>
      Object.values(system.bodies).find(
        ({ class: kind, world }) =>
          kind === 'planet' &&
          world?.atmosphere.pressure > 0.1 &&
          world.atmosphere.pressure < 10 &&
          world.traits.includes('magnetic-field') === field,
      )?.id;
    const [field, none] = [first(true), first(false)];
    return field && none && { field, none };
  },
);
/** Another system to change to, with a world of seas and land and a gas giant to look at. */
const { seed: NEXT, found: next } = findSystem(
  'a continental planet and a gas giant',
  ({ system, record: { summary } }) => {
    const sea = Object.values(system.bodies).find(
      (b) => b.world?.surface === 'continental' && b.world.water.cover > 0.2,
    )?.id;
    const giant = summary.planets.find((p) => p.kind === 'gas-giant')?.id;
    return sea && giant && { sea, giant };
  },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__spaceGame[n](...a), [name, args]);

async function until(f, timeoutMs, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let v = await f();
  while (!v && Date.now() < deadline) {
    await sleep(everyMs);
    v = await f();
  }
  return v;
}

async function start(page, seed) {
  await probe(page, 'generated', seed);
  await until(
    () =>
      page.evaluate((s) => window.__spaceGame.world.getState().scenario.params.seed === s, seed),
    15_000,
  );
  await freeze(page, true);
  await sleep(500);
}

/** Looks at a body, its disc about `px` in radius, from this far (rad) round from under its star. */
async function look(page, id, px, turn = 0.5) {
  await page.evaluate((id) => {
    const v = window.__spaceGame.view.getState();
    v.select({ kind: 'body', id });
    v.focusOn({ kind: 'body', id });
  }, id);
  await until(async () => !(await probe(page, 'camera')).animating, 5000);
  const [x, y] = (await probe(page, 'body', id)).world;
  const { disc } = await probe(page, 'body', id);
  const { distance } = await probe(page, 'camera');
  await probe(page, 'setCamera', {
    yaw: Math.atan2(-y, -x) + turn,
    pitch: 0.2,
    distance: (distance * disc) / px,
  });
  // The first guess is off where the disc is large; from there it is close.
  await sleep(300);
  const near = await probe(page, 'body', id);
  await probe(page, 'setCamera', {
    distance: ((await probe(page, 'camera')).distance * near.disc) / px,
  });
  await sleep(300);
}

/** Settings → Developer → Hide clouds and air, the other way round (S16d-3). */
const setClouds = (page, on) =>
  page.evaluate(async (on) => {
    const { useSettings } = await import('/src/app/store/settings.ts');
    useSettings.getState().setDeveloper('bareGround', !on);
  }, on);

const reaches = (page, id, level) =>
  until(async () => {
    const s = await probe(page, 'surface', id);
    return s?.level === level && s;
  }, 30_000);

async function setDetail(page, name) {
  await page.evaluate(() => window.__spaceGame.view.getState().openMenu());
  const menu = page.getByRole('dialog', { name: 'Game menu' });
  await menu.getByRole('button', { name: 'Settings' }).click();
  await menu
    .getByRole('group', { name: 'Surface detail' })
    .getByRole('button', { name, exact: true })
    .click();
  await page.evaluate(() => window.__spaceGame.view.getState().closeMenu());
}

/**
 * How bright the four sides of a pit are drawn, by the game's own sphere, slopes and textures, with the light low in
 * the east and then in the north: light from the east falls on a pit's west wall. A map of one pit at a
 * latitude and longitude (degrees), white, 2048 wide.
 */
const litPit = (page, latitude, longitude) =>
  page.evaluate(
    async ([latitude, longitude]) => {
      // The three.js the app has, by the address Vite gave it: a second one would warn.
      const code = await (await fetch('/src/app/render/surfaceTextures.ts')).text();
      const THREE = await import(code.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
      const { bodySphere } = await import('/src/app/render/layers/BodyLayer.ts');
      const { SLOPE_SCALE, slopesTexture } = await import('/src/app/render/surfaceTextures.ts');
      const { createLayers } = await import('/src/model/surface/layers.ts');
      const { slopeMap } = await import('/src/model/surface/slopes.ts');
      const [width, height] = [2048, 1024];
      const rad = Math.PI / 180;
      const out = ([lat, lon]) => [
        Math.cos(lat) * Math.cos(lon),
        Math.sin(lat),
        -Math.cos(lat) * Math.sin(lon),
      ];
      const middle = [latitude * rad, longitude * rad];
      const m = out(middle);
      const layers = createLayers(width, height);
      layers.unit.fill(1);
      layers.other.fill(1);
      for (let at = 0; at < width * height; at++) {
        const lat = Math.PI / 2 - ((Math.floor(at / width) + 0.5) * Math.PI) / height;
        const d = out([lat, (((at % width) + 0.5) * 2 * Math.PI) / width - Math.PI]);
        const from = Math.acos(Math.min(1, d[0] * m[0] + d[1] * m[1] + d[2] * m[2]));
        layers.elevation[at] = Math.min(0, 300 * (from - 0.2));
      }
      const slopes = slopeMap(layers, { radius: 1000, world: { surface: 'cratered' } });
      const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
      material.normalMap = slopesTexture({ width, height, slopes }, 1);
      material.normalScale.setScalar(SLOPE_SCALE);
      const scene = new THREE.Scene().add(new THREE.Mesh(bodySphere(), material));
      const light = new THREE.DirectionalLight(0xffffff, 1.5);
      scene.add(light);
      // Straight over the pit, north up.
      const camera = new THREE.OrthographicCamera(-0.3, 0.3, 0.3, -0.3, 0.1, 10);
      const up = new THREE.Vector3(...m);
      const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
      const north = up.clone().cross(east);
      camera.position.copy(up).multiplyScalar(3);
      camera.up.copy(north);
      camera.lookAt(0, 0, 0);
      const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
      const size = 120;
      renderer.setSize(size, size, false);
      const gl = renderer.getContext();
      const sides = { east: [100, 60], west: [20, 60], north: [60, 100], south: [60, 20] };
      const shot = (from) => {
        light.position.copy(up).multiplyScalar(0.7).add(from);
        renderer.render(scene, camera);
        const pixel = new Uint8Array(4);
        return Object.fromEntries(
          Object.entries(sides).map(([k, [x, y]]) => {
            // Half way up each wall.
            const [px, py] = [60 + (x - 60) * 0.6, 60 + (y - 60) * 0.6];
            gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            return [k, pixel[0]];
          }),
        );
      };
      const lit = { fromEast: shot(east), fromNorth: shot(north) };
      renderer.dispose();
      renderer.forceContextLoss();
      return lit;
    },
    [latitude, longitude],
  );

/**
 * The game's own light on a sphere of even ground, `toStar` (a unit vector; the eye is at +z) from it: for each place
 * (x, y on the unit disc) what the shader drew and what `glint` and `dustLight` say, as shares of the star's light.
 * `rgba` is the map's one colour, in sRGB bytes.
 */
const litGround = (page, light, rgba, toStar, places) =>
  page.evaluate(
    async ([light, rgba, toStar, places]) => {
      const code = await (await fetch('/src/app/render/surfaceTextures.ts')).text();
      const THREE = await import(code.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
      const { lightBody, glint, dustLight, airLight, airOver, airThrough } =
        await import('/src/app/render/bodyLight.ts');
      const { caught, skyLight } = await import('/src/app/render/twilight.ts');
      const map = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
      map.colorSpace = THREE.SRGBColorSpace;
      map.needsUpdate = true;
      const material = new THREE.MeshLambertMaterial({ map });
      lightBody(material, light);
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 256, 128), material));
      // Small enough that nothing is brighter than a byte can say.
      const power = 0.4;
      const star = new THREE.DirectionalLight(0xffffff, power);
      star.position.set(...toStar);
      scene.add(star);
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
      camera.position.z = 3;
      const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      const size = 400;
      renderer.setSize(size, size, false);
      renderer.render(scene, camera);
      const gl = renderer.getContext();
      const pixel = new Uint8Array(4);
      const linear = rgba.map((c) => new THREE.Color().setRGB(c / 255, 0, 0, 'srgb').r);
      const out = places.map(([x, y]) => {
        gl.readPixels((x + 1) * 200, (y + 1) * 200, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const [u, v] = [x, y].map((c) => (Math.floor((c + 1) * 200) + 0.5) / 200 - 1);
        const normal = [u, v, Math.sqrt(1 - u * u - v * v)];
        const cosine = normal.reduce((sum, c, k) => sum + c * toStar[k], 0);
        const shine = light.water ? glint(normal, toStar, [0, 0, 1], light.water) : [0, 0, 0];
        const water = light.water && rgba[3] < 255 ? 1 - rgba[3] / 255 : 0;
        const over = light.air && airOver(light.air, water, normal[2]);
        const ground = linear.slice(0, 3).map((map, k) => {
          const albedo = map * (light.water?.tint?.[k] ?? 1);
          const share = light.dust
            ? dustLight(albedo * light.dust.albedo, cosine, normal[2])
            : Math.max(cosine, 0);
          if (!light.air) return (share * albedo) / Math.PI;
          // The same through the air over it, which sends light back too, and down, somewhat past the edge of day as well.
          const held = caught(cosine, light.twilight.tall);
          const under = airThrough(over.depth[k], cosine, normal[2]);
          const back = airLight(over.depth[k], held, normal[2], over.given[k]);
          const sky =
            skyLight(cosine, light.twilight)[k] * airThrough(over.depth[k], 1e9, normal[2]);
          return ((share * under + sky) * albedo + held * back) / Math.PI;
        });
        return {
          drawn: [...pixel.slice(0, 3)],
          ground: ground.map((c) => Math.round(255 * power * c)),
          wet: ground.map((c, k) => Math.round(255 * power * (c + shine[k]))),
        };
      });
      renderer.dispose();
      renderer.forceContextLoss();
      return out;
    },
    [light, rgba, toStar, places],
  );

/** The mean colour of a small square of the page round a place, CSS px. */
async function colourAt(page, x, y) {
  const clip = { x: Math.round(x) - 6, y: Math.round(y) - 6, width: 12, height: 12 };
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (shot) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${shot}`)).blob(),
    );
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const { data } = canvas.getImageData(0, 0, image.width, image.height);
    const sum = [0, 0, 0];
    for (let k = 0; k < data.length; k++) if (k % 4 < 3) sum[k % 4] += data[k];
    return sum.map((c) => Math.round((4 * c) / data.length));
  }, shot);
}

/** The brightest value, of 255, of the Earth's aurora drawn alone from over its magnetic pole: with its star high over that pole or under it, at an exposure. */
const ringAlone = (page, starUp, exposure) =>
  page.evaluate(
    async ([starUp, exposure]) => {
      const source = await (await fetch('/src/app/render/surfaceTextures.ts')).text();
      const three = await import(source.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
      const { AuroraRings } = await import('/src/app/render/auroraMaterial.ts');
      const { auroraOf, daylight } = await import('/src/model/surface/aurora.ts');
      const { generateRealSystem } = await import('/src/generation/scenarios/realSystem.ts');
      const system = generateRealSystem(2461000.5);
      const rings = new AuroraRings(
        auroraOf(system, 'earth'),
        { lux: daylight(system, 'earth'), twilight: null },
        exposure,
      );
      const ring = rings.group.children[0];
      ring.quaternion.identity();
      ring.material.uniforms.uStar.value.set(0, starUp, 0);
      const renderer = new three.WebGLRenderer({ preserveDrawingBuffer: true });
      renderer.setSize(200, 200, false);
      renderer.toneMapping = three.ACESFilmicToneMapping;
      const scene = new three.Scene();
      scene.add(ring);
      const camera = new three.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0.1, 1000);
      camera.position.set(0, 100, 0);
      camera.up.set(0, 0, 1);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      const canvas = new OffscreenCanvas(200, 200).getContext('2d');
      canvas.drawImage(renderer.domElement, 0, 0);
      const { data } = canvas.getImageData(0, 0, 200, 200);
      let most = 0;
      for (let k = 0; k < data.length; k++) if (k % 4 < 3) most = Math.max(most, data[k]);
      renderer.dispose();
      renderer.forceContextLoss();
      return most;
    },
    [starUp, exposure],
  );

/** How many pixels of a body's inner disc in the night are lit, on the page: over 8 of 255, as an aurora is drawn no brighter than it is. */
async function litPixels(page, id) {
  const { x, y, disc } = await probe(page, 'body', id);
  const canvas = await page.locator('main canvas').boundingBox();
  const half = 0.6 * disc;
  const clip = {
    x: canvas.x + x - half,
    y: canvas.y + y - half,
    width: 2 * half,
    height: 2 * half,
  };
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (shot) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${shot}`)).blob(),
    );
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const { data } = canvas.getImageData(0, 0, image.width, image.height);
    let lit = 0;
    for (let k = 0; k < data.length; k += 4)
      if (Math.max(data[k], data[k + 1], data[k + 2]) > 8) lit++;
    return lit;
  }, shot);
}

async function run(page, check) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__spaceGame?.frame);

  // 0. A pit is lit on the side away from the light, whichever way it faces: at the middle of the map, across
  // its edge, and near a pole.
  for (const [latitude, longitude] of [
    [0, 0],
    [35, 179],
    [-80, -60],
  ]) {
    const { fromEast: e, fromNorth: n } = await litPit(page, latitude, longitude);
    check(
      e.west > e.east + 40 && n.south > n.north + 40,
      `0. a pit at ${latitude}°, ${longitude}°: lit from the east, its walls are ${JSON.stringify(e)}; from the north, ${JSON.stringify(n)}`,
    );
    // The same slope both ways, so the same light.
    check(
      Math.abs(e.west - n.south) < 12 && Math.abs(e.east - n.north) < 12,
      `0. …and as much from either way (${e.west}, ${n.south}; ${e.east}, ${n.north})`,
    );
  }

  // 0. The light on bare spheres is what its functions say: the glint on water alone, by a map's alpha or by the
  // colours of the real Earth's, none on land, on ice or at night; and dust as bright at the edge as in the middle.
  const near = (a, b) => a.every((c, k) => Math.abs(c - b[k]) <= 2);
  const air = [0.041, 0.098, 0.235];
  // The star 60° round to the right, so the glint is half way, at x = 0.5.
  const round = [Math.sin(Math.PI / 3), 0, 0.5];
  const spots = [
    [0.5, 0],
    [0.62, 0.1],
    [-0.2, 0.3],
    [-0.8, 0],
  ];
  for (const [what, from, rgba, shines, tint] of [
    ['open water', 'alpha', [10, 30, 60, 0], true],
    ["the real Earth's sea, tinted", 'colour', [30, 59, 118, 255], true, [0.6, 0.6, 0.4]],
    ['land', 'alpha', [10, 30, 60, 255], false],
    ["the real Earth's sea", 'colour', [30, 59, 118, 255], true],
    ['its forest', 'colour', [43, 63, 19, 255], false],
    ['its ice', 'colour', [230, 230, 232, 255], false],
  ]) {
    const lit = await litGround(
      page,
      { dust: null, water: { from, air, inMap: true, ...(tint && { tint }) } },
      rgba,
      round,
      spots,
    );
    check(
      lit.every((p) => near(p.drawn, shines ? p.wet : p.ground)) &&
        lit[0].wet[0] > lit[0].ground[0] + 4 &&
        lit[3].drawn.every((c) => c === 0),
      `0. the glint on ${what} is drawn as worked out: ${JSON.stringify(lit)}`,
    );
  }
  const dusty = await litGround(
    page,
    { dust: { loose: 1, albedo: 0.05 }, water: null },
    [255, 255, 255, 255],
    [0, 0, 1],
    [
      [0, 0],
      [0.7, 0],
      [0, 0.97],
    ],
  );
  check(
    dusty.every((p) => near(p.drawn, p.ground)) &&
      dusty[2].drawn[0] > 0.8 * dusty[0].drawn[0] &&
      dusty[0].drawn[0] > 10,
    `0. a full disc of dark dust is as bright at its edge: ${JSON.stringify(dusty)}`,
  );

  // 0. And through a world's own air, blue first, a little of it past the edge of day, and none deep in the night. A puffy world, so
  // that there is something to see of its twilight at x = -0.6, where the star is 7° down.
  const twilight = { tall: 40, depth: [0.12, 0.3, 0.7], ozone: [0.04, 0.03, 0], deck: false };
  const dusk = [...spots, [-0.6, 0]];
  const airy = { dust: null, water: { from: 'alpha', air: [0.2, 1, 4], inMap: false } };
  const clean = { sea: [0.2, 1, 4], land: [0.02, 0.1, 0.4], dust: 0, grains: [1, 1, 1] };
  const veiled = await litGround(
    page,
    { ...airy, air: clean, twilight },
    [10, 30, 60, 0],
    round,
    dusk,
  );
  check(
    veiled.every((p) => near(p.drawn, p.wet)) &&
      veiled[2].drawn[2] > 2 * veiled[2].drawn[0] &&
      veiled[3].drawn.every((c) => c === 0) &&
      veiled[4].drawn[2] > 0,
    `0. ground and glint under air are drawn as worked out: ${JSON.stringify(veiled)}`,
  );
  // 0. Dust in it is warm over dark dry land, on a world with seas and on one without, and leaves the sea blue.
  const gritty = { ...clean, dust: 0.7, grains: [0.9, 0.78, 0.55] };
  for (const [what, light, alpha] of [
    ['land by a sea', { ...airy, air: gritty, twilight }, 255],
    ['a world without seas', { dust: null, water: null, air: gritty, twilight }, 255],
    ['the sea', { ...airy, air: gritty, twilight }, 0],
  ]) {
    // Grey land, so that any warmth is the dust's; all the places together, as each is dark and rounded.
    const rgba = alpha ? [60, 60, 60, 255] : [27, 23, 21, 0];
    const lit = await litGround(page, light, rgba, round, dusk);
    const [r, b] = [0, 2].map((k) => lit.reduce((sum, p) => sum + p.drawn[k], 0));
    check(
      lit.every((p) => near(p.drawn, alpha ? p.ground : p.wet)) && (alpha ? r > b : b > r),
      `0. dusty air over ${what} is drawn as worked out: ${JSON.stringify(lit)}`,
    );
  }

  // 0. In the game, on the real Earth: at a half phase the Pacific mirrors the Sun half way round to it, and the night is
  // black. Water that glints is white, else deep blue.
  const seen = async (id, turn, shot) => {
    await look(page, id, 300, turn);
    if (id !== 'earth') await reaches(page, id, 2);
    await sleep(1500);
    const { x, y, disc } = await probe(page, 'body', id);
    // Where the pitch puts it: half way between the eye's direction and the star's.
    const pitch = 0.2;
    const star = [
      -Math.sin(turn),
      -Math.sin(pitch) * Math.cos(turn),
      Math.cos(pitch) * Math.cos(turn),
    ];
    const half = [star[0], star[1], star[2] + 1];
    const long = Math.hypot(...half);
    const canvas = await page.locator('main canvas').boundingBox();
    const at = (px, py) => colourAt(page, canvas.x + x + px * disc, canvas.y + y - py * disc);
    const [glint, away, night] = [
      await at(half[0] / long, half[1] / long),
      await at(half[0] / long, half[1] / long - 0.45),
      await at(0.55, -0.75),
    ];
    await page.screenshot({ path: resolve(outDir, shot) });
    return { glint, away, night };
  };
  const mirrors = ({ glint, away, night }) =>
    glint[0] > 90 &&
    glint[0] > 0.6 * glint[2] &&
    away[0] < 0.6 * glint[0] &&
    Math.max(...night) < 12;
  await freeze(page, true);
  const earth = await seen('earth', 1.4, 'surfaces-8-earth-glint.png');
  const { ground } = await probe(page, 'bodySphere', 'earth');
  check(
    mirrors(earth) && ground.join() === 'OPEN_WATER',
    `0. the real Earth's sea glints, and only where it faces the Sun: ${JSON.stringify(earth)}`,
  );
  await start(page, WET);
  // Its clouds would be in the way.
  await setClouds(page, false);
  const sea = await seen(wet.id, 1.4, 'surfaces-9-sea-glint.png');
  await setClouds(page, true);
  check(mirrors(sea), `0. and ${WET}'s ${wet.id}'s: ${JSON.stringify(sea)}`);
  await start(page, SEED);

  // 1. A cratered planet, on Medium as the game begins: the largest map up close, with its slopes.
  await look(page, found.rock, 260);
  const first = await reaches(page, found.rock, 2);
  check(
    first?.width === 2048 && first.lit === true,
    `1. as the game begins, ${found.rock} wears a map ${first?.width} px wide with its slopes (${first?.lit})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-0-lit.png') });
  const { ground: dust } = await probe(page, 'bodySphere', found.rock);
  check(!dust.includes('OPEN_WATER'), `1. and no water glints on it (${dust})`);
  let sphere = await probe(page, 'bodySphere', found.rock);
  check(
    sphere.textured && sphere.generic === null,
    `1. ${SEED}'s ${found.rock} wears its own map, not a generic one (${sphere.generic})`,
  );
  check(
    sphere.color === '#ffffff',
    `1. its map is drawn in its own colours, untinted (${sphere.color})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-1-cratered.png') });

  // 2. A small disc wears the least map. Focusing brings a world close first, so with the maps off.
  await setDetail(page, 'Low');
  await look(page, found.ice, 12);
  await setDetail(page, 'Medium');
  const small = await reaches(page, found.ice, 0);
  await sleep(500);
  const still = await probe(page, 'surface', found.ice);
  check(
    small?.width === 128 && still.level === 0 && still.asked === null,
    `2. ${found.ice}, 24 px across, wears a map ${small?.width} px wide, and asks for no larger one`,
  );

  // 3. Nearer, the middle one, and up close the largest. Another world's is another map.
  await look(page, found.ice, 150);
  const mid = await reaches(page, found.ice, 1);
  await sleep(500);
  const held = await probe(page, 'surface', found.ice);
  check(
    mid?.width === 1024 && mid.lit === true && held.level === 1 && held.asked === null,
    `3. ${found.ice}, 300 px across, wears a map ${mid?.width} px wide with its slopes (${mid?.lit}), and asks for no larger one`,
  );
  await look(page, found.ice, 300);
  const ice = await reaches(page, found.ice, 2);
  check(
    ice && ice.hash !== first?.hash && ice.features.length > 1,
    `3. ${found.ice} up close wears its own (${ice?.hash}, the planet's ${first?.hash}), with ${ice?.features.length} features`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-2-old-ice.png') });

  // 4. Young ice wears its own, not the shared map or old ice's.
  await look(page, found.other, 300);
  const young = await reaches(page, found.other, 2);
  sphere = await probe(page, 'bodySphere', found.other);
  check(
    young && young.hash !== ice?.hash && sphere.textured && sphere.generic === null,
    `4. ${found.other}, of young ice, wears its own (${young?.hash}), not a shared map (${sphere.generic})`,
  );

  // 5. After a reload, the same map, pixel for pixel.
  await page.reload();
  await page.waitForFunction(() => window.__spaceGame?.frame);
  await start(page, SEED);
  await look(page, found.ice, 300);
  const again = await reaches(page, found.ice, 2);
  check(
    !!ice && again?.hash === ice.hash,
    `5. the same map after a reload (${again?.hash}, ${ice?.hash})`,
  );

  // 6. Surface detail: Low puts the shared map back, and Medium its own.
  await setDetail(page, 'Low');
  await until(async () => (await probe(page, 'bodySphere', found.ice)).generic, 5000);
  await until(async () => (await probe(page, 'bodySphere', found.ice)).textured, 10_000);
  sphere = await probe(page, 'bodySphere', found.ice);
  const none = await probe(page, 'surfaces');
  check(
    sphere.textured &&
      sphere.generic === 'old-ice' &&
      sphere.color !== '#ffffff' &&
      Object.values(none.textures).every((n) => n === 0),
    `6. on Low it wears the ${sphere.generic} map, tinted ${sphere.color}, and no map of its own is on the GPU (${JSON.stringify(none.textures)})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-3-generic.png') });
  await setDetail(page, 'Medium');
  const back = await reaches(page, found.ice, 2);
  check(
    back?.width === 2048 && back.lit === true && back.hash === ice?.hash,
    `6. and on Medium its own again, ${back?.width} px wide with its slopes (${back?.lit})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-4-old-ice-medium.png') });

  // 7. A new system: the old one's maps are gone.
  const before = await probe(page, 'surfaces');
  await start(page, NEXT);
  const after = await probe(page, 'surfaces');
  const old = new Set(before.kept.map((k) => k.key));
  check(
    before.kept.length > 0 && after.kept.every((k) => !old.has(k.key)),
    `7. a new system drops the ${before.kept.length} maps kept (${after.kept.length} of its own since)`,
  );

  // 8. In it, a world with seas and a gas giant wear maps of their own, each with its features.
  for (const [id, kind, shot] of [
    [next.sea, 'sea', 'surfaces-5-seas.png'],
    [next.giant, 'storm', 'surfaces-6-giant.png'],
  ]) {
    await look(page, id, 300);
    const own = await reaches(page, id, 2);
    sphere = await probe(page, 'bodySphere', id);
    const kinds = own ? own.features.map((f) => f.kind) : [];
    check(
      own?.width === 2048 &&
        sphere.generic === null &&
        (kind === 'storm' ? kinds.every((k) => k === 'storm') : kinds.includes(kind)),
      `8. ${NEXT}'s ${id} wears its own map (${own?.hash}), with ${kinds.filter((k) => k === kind).length} of ${kind}`,
    );
    await page.screenshot({ path: resolve(outDir, shot) });
  }

  // 9. A molten world under deep air: a closed deck, lit dull red from below at night, and its ground isn't even made
  // until clouds and air are hidden, when it shines by itself, most where rock is open.
  await start(page, HOT);
  await look(page, hot.id, 260, 2.3);
  const decked = await until(async () => {
    const s = await probe(page, 'surface', hot.id);
    return s?.clouds === 2 && !s.groundShown && s;
  }, 30_000);
  check(
    decked?.sky.opaque === true &&
      decked.cloudsShown &&
      decked.level === null &&
      decked.asked === null,
    `9. ${HOT}'s ${hot.id} is under a closed deck, and its ground isn't asked for (level ${decked?.level})`,
  );
  await sleep(500);
  const canvas = await page.locator('main canvas').boundingBox();
  const deck = await probe(page, 'body', hot.id);
  const dark = () => colourAt(page, canvas.x + deck.x + 0.4 * deck.disc, canvas.y + deck.y);
  const below = await dark();
  check(
    below[0] > 15 && below[0] > 2.5 * below[1] && below[1] >= below[2],
    `9. its night side is lit from below, a dull red (${below})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-10-deck.png') });
  // By the setting itself: a developer's, and not among the player's filters.
  await page.getByText(/^Filters/).click();
  check((await page.getByLabel('Clouds').count()) === 0, '9. Clouds is not in the Filters panel');
  await page.getByText(/^Filters/).click();
  const hide = async (on) => {
    await page.evaluate(() => window.__spaceGame.view.getState().openMenu());
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const box = page.getByLabel('Hide clouds and air');
    const was = await box.isChecked();
    await box.setChecked(on);
    await page.evaluate(() => window.__spaceGame.view.getState().closeMenu());
    return was;
  };
  check((await hide(true)) === false, '9. Hide clouds and air is off in Settings → Developer');
  const molten = await reaches(page, hot.id, 2);
  sphere = await probe(page, 'bodySphere', hot.id);
  check(
    molten?.glows === true &&
      molten.groundShown &&
      !molten.cloudsShown &&
      sphere.nightLights === false &&
      ice?.glows === false,
    `9. with clouds and air hidden, it shows its ground, which wears a glow of its own (${molten?.glows}), and ${found.ice} none (${ice?.glows})`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-7-molten.png') });
  await hide(false);
  const covered = await until(async () => {
    const s = await probe(page, 'surface', hot.id);
    return s?.cloudsShown && !s.groundShown;
  }, 5000);
  check(covered, '9. and with them shown again, its deck');

  // 10. Aurorae: on the night side of a world with a live field and air, and gone with its air when that is hidden; none where there is no
  // field, whose night is black.
  await start(page, LIT);
  const cloudsOn = (id) =>
    until(async () => (await probe(page, 'surface', id))?.clouds !== null, 30_000);
  await look(page, lit.field, 260, Math.PI);
  await cloudsOn(lit.field);
  // From half way between a magnetic pole whose ring is in the dark and midnight, so that no daylight is in the middle of the disc.
  const [pole] = (await probe(page, 'bodySphere', lit.field)).aurorae ?? [];
  if (pole) {
    const { world } = await probe(page, 'body', lit.field);
    const [x, y, z] = pole.map((c, k) => c + world[k] / Math.hypot(...world));
    await probe(page, 'setCamera', {
      yaw: Math.atan2(y, x),
      pitch: Math.atan2(z, Math.hypot(x, y)),
    });
  }
  await sleep(500);
  const bright = await litPixels(page, lit.field);
  check(
    !!pole && bright > 300,
    `10. ${LIT}'s ${lit.field}, with a field and air, has aurorae at night: ${bright} bright pixels round ${pole}`,
  );
  await page.screenshot({ path: resolve(outDir, 'surfaces-11-aurora.png') });
  const alone = {
    night: await ringAlone(page, -1, 'night'),
    day: await ringAlone(page, 1, 'night'),
    exposed: await ringAlone(page, -1, 'day'),
  };
  check(
    alone.night > 2 && alone.day === 0 && alone.exposed === 0,
    `10. the Earth's shows at night (${alone.night} of 255), and neither by day (${alone.day}) nor at the day's exposure (${alone.exposed})`,
  );
  await setClouds(page, false);
  await sleep(500);
  const bare = await litPixels(page, lit.field);
  const { aurorae: hidden } = await probe(page, 'bodySphere', lit.field);
  check(
    hidden?.length === 0 && bare < 20,
    `10. and with clouds and air hidden none (${bare} bright pixels)`,
  );
  await setClouds(page, true);
  await look(page, lit.none, 260, Math.PI);
  await cloudsOn(lit.none);
  await sleep(500);
  const dull = await litPixels(page, lit.none);
  const { aurorae } = await probe(page, 'bodySphere', lit.none);
  check(
    aurorae === null && dull < 20,
    `10. its ${lit.none}, with air and no field, has none: ${dull} bright pixels, ${aurorae}`,
  );
}

await smoke('Generated surfaces (sprint 16d)', run);
