// Shadows and eclipses in the sensors view (sprint 16e's step 14e): how much light a moon's shadow on its planet and a planet's on its moon leave, pixel by pixel, against
// the share of the Sun that is hidden from there; rings; a body too small for a disc, in a shadow and before its planet; a smeared shadow; and nothing of it in heat. Each picture
// is drawn with shadows and without (`sensorShadows`). The times are those at which the game's own Solar System has such a shadow. The clock is stopped.

import { smoke } from './lib.mjs';
import { atTime, drawn, expose, lookFrom, narrow, openSensors } from './sensorsLib.mjs';

const ONE = { filter: 'green' };
const find = (s, id) => s.picture.seen.find((b) => b.id === id);
const field = (page, field, offset = [0, 0]) =>
  page.evaluate(
    ([field, offset]) => window.__spaceGame.sensorsStore.getState().setView({ field, offset }),
    [field, offset],
  );

/** The scene's green light at places in the picture, with shadows and without. */
async function both(page, places) {
  const read = () =>
    page.evaluate(
      (places) => window.__spaceGame.sensors(places).pixels.map((p) => p.scene[1]),
      places,
    );
  const shadowed = await read();
  await page.evaluate(() => window.__spaceGame.sensorShadows(false));
  await drawn(page);
  const open = await read();
  await page.evaluate(() => window.__spaceGame.sensorShadows(true));
  await drawn(page);
  return { shadowed, open };
}

/**
 * Pixels on a row and a column of the picture through a caster's shadow on a body, and the share of the Sun that is left at the place of its ground that each shows, all
 * worked out here. `km`: from the shadow's middle, or the disc's.
 */
const across = (page, body, caster, steps, about = 'shadow') =>
  page.evaluate(
    async ([body, caster, steps, about]) => {
      const g = window.__spaceGame;
      const v = await import('/src/foundation/math/vec3.ts');
      const { hiddenFrom, shadowAt } = await import('/src/foundation/math/shadows.ts');
      const { bodyStateIn } = await import('/src/model/system/body.ts');
      const { shipPointAt } = await import('/src/model/sim/world.ts');
      const { lookAt, placeIn } = await import('/src/app/render/sensor/sensorFrame.ts');
      const { world } = g.world.getState();
      const { t } = world.clock;
      const { bodies } = world.system;
      const s = g.sensors();
      const ship = shipPointAt(world, s.ship, t);
      const ball = (id) => ({
        r: bodyStateIn(world.system, id, body, t).r,
        radius: bodies[id].radius,
      });
      const [star, other] = [ball('sun'), ball(caster)];
      const eye = v.add(bodyStateIn(world.system, ship.parentId, body, t).r, ship.state.r);
      const { radius } = bodies[body];
      const middle = { x: 0, y: 0, z: 0 };
      const shadow = shadowAt(star, other, middle);
      const toStar = v.normalize(star.r);
      const up = Math.sqrt(Math.max(0, radius ** 2 - v.dot(shadow.aside, shadow.aside)));
      // Where the shadow's middle meets the ground; or the middle of the disc.
      const at =
        about === 'shadow'
          ? v.addScaled(shadow.aside, toStar, up)
          : v.scale(eye, radius / v.norm(eye));
      const frame = lookAt(v.sub(bodyStateIn(world.system, s.target, body, t).r, eye), s.view, s.picture.width); // prettier-ignore
      const where = placeIn(frame, v.sub(at, eye), 1);
      const found = [];
      for (const way of ['x', 'y'])
        for (const km of steps) {
          const px = Math.floor(where.x + (way === 'x' ? (km / where.depth) * frame.focal : 0));
          const py = Math.floor(where.y + (way === 'y' ? (km / where.depth) * frame.focal : 0));
          // What that pixel's middle looks at.
          const look = v.normalize(
            v.addScaled(
              v.addScaled(frame.forward, frame.right, (px + 0.5 - frame.width / 2) / frame.focal),
              frame.up,
              (py + 0.5 - 512) / frame.focal,
            ),
          );
          const b = v.dot(eye, look);
          const under = b * b - v.dot(eye, eye) + radius ** 2;
          if (under <= 0) continue;
          const place = v.addScaled(eye, look, -b - Math.sqrt(under));
          const high = v.dot(place, toStar) / radius;
          // Not where the ground lies nearly along the light or the look.
          if (high < 0.15 || -v.dot(place, look) / radius < 0.15) continue;
          found.push({ at: [px, py], left: 1 - hiddenFrom(place, star, other) });
        }
      return {
        found,
        kmPerPixel: where.depth / frame.focal,
        umbra: shadowAt(star, other, at).umbra,
        penumbra: shadowAt(star, other, at).penumbra,
      };
    },
    [body, caster, steps, about],
  );

/** The most that the picture is off what was worked out, and how many places were in no light, some and all. */
async function compared(page, body, caster, steps, about) {
  const made = await across(page, body, caster, steps, about);
  const { shadowed, open } = await both(
    page,
    made.found.map((f) => f.at),
  );
  const rows = made.found.map((f, k) => ({ ...f, drawn: shadowed[k] / open[k] }));
  return {
    ...made,
    rows,
    off: Math.max(...rows.map((r) => Math.abs(r.drawn - r.left))),
    dark: rows.filter((r) => r.left === 0).length,
    half: rows.filter((r) => r.left > 0 && r.left < 1).length,
    lit: rows.filter((r) => r.left === 1).length,
  };
}
const says = ({ off, dark, half, lit, umbra, penumbra }) =>
  `within ${off.toFixed(3)} of the Sun's share at ${dark} dark, ${half} dim and ${lit} lit places (umbra ${umbra.toFixed(0)} km, penumbra ${penumbra.toFixed(0)} km)`;
const spread = (most, n = 24) => Array.from({ length: n + 1 }, (_, k) => most * ((2 * k) / n - 1));

await smoke('Sensors: shadows and eclipses', async (page, check) => {
  await narrow(page);
  await openSensors(page);

  // Io's shadow on Jupiter.
  await atTime(page, 131_400);
  await lookFrom(page, 'jupiter', 900_000, 25, 'jupiter', 'close-range-camera', ONE);
  let s = await drawn(page);
  let c = await compared(page, 'jupiter', 'io', spread(3000));
  check(
    find(s, 'jupiter').shadedBy.includes('io') &&
      c.off < 0.06 &&
      c.dark > 4 &&
      c.half > 4 &&
      c.lit > 4,
    `14. Io's shadow on Jupiter: ${says(c)}`,
  );

  // In an exposure that it moves in, it is drawn out: lighter, and wider.
  const row = c.rows.map((r) => r.at);
  const sharp = (await both(page, row)).shadowed;
  const smeared = await expose(page, 400);
  const long = await both(page, row);
  // Its middle goes some 17.3 km/s × 400 s = 6,900 km, and it is 3,640 km wide: no place is in it for more than about half of the time.
  const left = row.map((_, k) => long.shadowed[k] / long.open[k]);
  check(
    Math.min(...sharp) < 1e-3 * Math.max(...sharp) &&
      Math.min(...left) > 0.3 &&
      Math.min(...left) < 0.6 &&
      find(smeared, 'jupiter').moments > 4,
    `14. and it is smeared with the exposure: no less than ${Math.min(...left).toFixed(2)} of the light in 400 s (${find(smeared, 'jupiter').moments} moments)`,
  );

  // A solar eclipse on the Earth: its clouds and its air too.
  await atTime(page, 28_379_700);
  await lookFrom(page, 'earth', 60_000, 20, 'earth', 'close-range-camera', ONE);
  await drawn(page);
  c = await compared(page, 'earth', 'moon', spread(4200, 30));
  check(c.off < 0.06 && c.half > 20, `14. the Moon's shadow on the Earth: ${says(c)}`);

  // The Moon in part in the Earth's shadow, and in all of it.
  for (const [t, name] of [
    [73_083_300 - 4500, 'in part'],
    [73_083_300, 'wholly'],
  ]) {
    await atTime(page, t);
    await lookFrom(page, 'moon', 12_000, 15, 'moon', 'close-range-camera', ONE);
    await drawn(page);
    c = await compared(page, 'moon', 'earth', spread(1600), 'disc');
    const partly = name === 'in part';
    check(
      c.off < 0.06 && (partly ? c.half > 20 && c.dark > 4 : c.dark === c.rows.length),
      `14. the Moon ${name} in the Earth's shadow: ${says(c)}`,
    );
  }

  // Saturn: none of its shadow on the night side of its rings, all of its light on the other; and the rings' on its ground.
  await atTime(page, 0);
  await lookFrom(page, 'saturn', 1_000_000, 100, 'saturn', 'close-range-camera', ONE);
  await field(page, 0.34);
  await drawn(page);
  const rings = await page.evaluate(async () => {
    const g = window.__spaceGame;
    const v = await import('/src/foundation/math/vec3.ts');
    const { bodyStateIn } = await import('/src/model/system/body.ts');
    const { bodyOrientation } = await import('/src/model/system/orientation.ts');
    const { shipPointAt } = await import('/src/model/sim/world.ts');
    const { lookAt, placeIn } = await import('/src/app/render/sensor/sensorFrame.ts');
    const { world } = g.world.getState();
    const { t } = world.clock;
    const s = g.sensors();
    const eye = shipPointAt(world, s.ship, t).state.r;
    const body = world.system.bodies.saturn;
    const star = v.normalize(bodyStateIn(world.system, 'sun', 'saturn', t).r);
    const pole = bodyOrientation(body, t).y;
    const frame = lookAt(v.scale(eye, -1), s.view, s.picture.width);
    const px = (r) => {
      const p = placeIn(frame, v.sub(r, eye), 1);
      return [Math.floor(p.x), Math.floor(p.y)];
    };
    // Along the rings' plane, away from the Sun and across.
    const out = v.normalize(v.addScaled(star, pole, -v.dot(star, pole)));
    const aside = v.cross(pole, out);
    const B = 105_000;
    // On the ground: where the Sun is seen through the B ring, by day.
    const high = v.dot(star, pole);
    const noon = [];
    for (let k = -80; k <= 80; k += 2)
      for (let turn = -80; turn <= 80; turn += 10) {
        const [lat, lon] = [(k * Math.PI) / 180, (turn * Math.PI) / 180];
        const round = v.addScaled(v.scale(out, Math.cos(lon)), aside, Math.sin(lon));
        const r = v.scale(
          v.addScaled(v.scale(round, Math.cos(lat)), pole, Math.sin(lat)),
          body.radius,
        );
        const way = -v.dot(r, pole) / high;
        const at = way > 0 ? v.norm(v.addScaled(r, star, way)) : 0;
        const up = v.dot(r, star) / body.radius;
        // And nothing of the rings before it.
        const look = v.sub(eye, r);
        const seen = v.dot(v.normalize(look), r) / body.radius;
        const cross = -v.dot(r, pole) / v.dot(look, pole);
        const before = cross > 0 && cross < 1 ? v.norm(v.addScaled(r, look, cross)) : 0;
        if (up > 0.2 && seen > 0.2 && !(before > 68_000 && before < 145_000))
          noon.push({ at, px: px(r) });
      }
    return {
      night: px(v.scale(out, -B)),
      beside: px(v.scale(aside, B)),
      noon,
      high,
    };
  });
  {
    const shaded = rings.noon.filter(({ at }) => at > 98_000 && at < 115_000);
    const clear = rings.noon.filter(({ at }) => at === 0);
    const places = [
      rings.night,
      rings.beside,
      ...shaded.map((p) => p.px),
      ...clear.map((p) => p.px),
    ];
    const { shadowed, open } = await both(page, places);
    const left = places.map((_, k) => shadowed[k] / open[k]);
    const [under, free] = [left.slice(2, 2 + shaded.length), left.slice(2 + shaded.length)];
    check(
      open[0] > 0 && left[0] < 1e-3 && Math.abs(left[1] - 1) < 1e-3,
      `14. Saturn's shadow lies on its rings behind it (${left[0].toFixed(3)} of their light), and not beside it (${left[1].toFixed(3)})`,
    );
    check(
      shaded.length > 0 && Math.max(...under) < 0.35 && Math.min(...free) > 0.999,
      `14. and its B ring's on its ground: ${Math.min(...under).toFixed(2)} to ${Math.max(...under).toFixed(2)} of its light at ${under.length} places, the Sun ${((Math.asin(rings.high) * 180) / Math.PI).toFixed(1)}° from their plane, and all of it at ${free.length} on the other side of them`,
    );
  }

  // Io too small for a disc: before Jupiter, seen from the Sun's side, and in its shadow.
  await atTime(page, 283_800);
  // From where its shadow is off Jupiter's seen side no more than 2°, but far from Io itself.
  await lookFrom(page, 'jupiter', 45_000_000, 6, 'jupiter', 'refractor-100mm', ONE);
  await field(page, 0.04);
  await expose(page, 1e-3);
  s = await drawn(page);
  const io = find(s, 'io');
  const jupiter = find(s, 'jupiter');
  {
    const before = Math.hypot(io.x - jupiter.x, io.y - jupiter.y) < 0.95 * jupiter.disc;
    const places = [];
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) places.push([Math.floor(io.x) + x, Math.floor(io.y) + y]);
    const { shadowed, open } = await both(page, places);
    const hides =
      open.reduce((sum, v, k) => sum + 1 - shadowed[k] / v, 0) / (Math.PI * io.disc ** 2);
    check(
      io.as === 'point' && before && Math.abs(hides - 1) < 0.02,
      `14. Io as a point (${io.disc.toFixed(2)} px) before Jupiter takes away ${hides.toFixed(3)} of its area of the light behind it`,
    );
  }
  await atTime(page, 55_320);
  await lookFrom(page, 'jupiter', 45_000_000, 60, 'jupiter', 'refractor-100mm', ONE);
  await field(page, 0.04);
  s = await drawn(page);
  const gone = find(s, 'io');
  check(
    gone.as === 'point' && gone.lit < 1e-3,
    `14. and in Jupiter's shadow it has ${gone.lit.toFixed(3)} of its light`,
  );

  // In heat there are no shadows yet.
  await atTime(page, 131_400);
  await lookFrom(page, 'jupiter', 900_000, 25, 'jupiter', 'close-range-camera', ONE);
  await page.evaluate(() => {
    const store = window.__spaceGame.sensorsStore.getState();
    store.setSensor('thermal');
    store.frameTarget();
  });
  s = await drawn(page);
  const disc = find(s, 'jupiter');
  const places = spread(0.9 * disc.disc, 60).map((x) => [
    Math.floor(disc.x + x),
    Math.floor(disc.y),
  ]);
  const heat = () => page.evaluate((places) => window.__spaceGame.sensors(places).pixels.map((p) => p.scene[0]), places); // prettier-ignore
  const warm = await heat();
  await page.evaluate(() => window.__spaceGame.sensorShadows(false));
  await drawn(page);
  const same = await heat();
  check(
    warm.every((v, k) => v > 0 && v === same[k]) && disc.shadedBy.length === 0,
    '14. and the picture in heat is the same to the last number with shadows and without',
  );
});
