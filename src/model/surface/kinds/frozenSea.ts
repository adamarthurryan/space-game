/**
 * A rocky world frozen over (sprint 16d's step 8): its sea under one sheet, and snow and glaciers on what land stands
 * above it. The sheet is hard as rock at these temperatures and still creeps, so it is smooth, with long seams. Where the
 * ground under it was `overturned`, the heat that came up has broken it into plates that froze together again.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import { cellsOf, createCellAt } from '../cells';
import { cracksOf } from '../cracks';
import { craterField, createStamp, drawCraters, stampCraters, wornBy } from '../craters';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { frostsOf } from './frosts';
import { basinCraters, coverOf, lay, layOver, leastCrater, type Prepare } from './ground';
import { createWetPlace, RISING, wetGround } from './wetGround';

export const frozenSea: Prepare = (input, features, width) => {
  const { world } = input;
  const relief = baseRelief(input);
  // The land it had when it was warm: its ranges and valleys, which ice keeps as they were.
  const ground = wetGround(input, basinCraters(features), width);
  const place = createWetPlace();
  const { fields } = place.river;
  const root = createRng(world.seed);
  const wobbleAt = octavesOf(createNoise(fork(root, 'outlines')), 5, 3);
  const broadAt = octavesOf(createNoise(fork(root, 'crust')), 1.8, 4, 0.6);
  const sweptAt = octavesOf(
    createNoise(fork(root, 'swept')),
    5,
    Math.min(5, octavesFor(5, width)),
    0.62,
  );
  const basins = craterField(input, basinCraters(features), {
    pixel: (2 * Math.PI) / width,
  });
  const craters = craterField(input, drawCraters(input, leastCrater(input, width), 0), {
    pixel: (2 * Math.PI) / width,
  });
  const basin = createStamp();
  const crater = createStamp();
  const frosts = frostsOf(input, root, relief, basins, wobbleAt);

  const turned = world.traits.includes('overturned');
  const pixel = (2 * Math.PI) / width;
  const seams = cracksOf(
    fork(root, 'seams'),
    3,
    [
      {
        count: turned ? 90 : 34,
        long: [0.25, 1.6],
        half: [0.0012, turned ? 0.008 : 0.004],
        kind: 0,
      },
      { count: turned ? 220 : 60, long: [0.06, 0.35], half: [0.0008, 0.002], kind: 0, strays: 0.8 },
    ],
    [],
    0.55 * pixel,
  );
  const plates = turned ? cellsOf(fork(root, 'plates'), 3.6) : null;
  const plate = createCellAt();
  const wear = wornBy(world.cratering?.density ?? 0, world.surfaceAge);

  let seam = 0;
  let press = 0;
  const visit = (c: number, off: number, open: number, half: number): void => {
    const own = half * (0.3 + 0.7 * open);
    const wide = Math.max(own, 0.55 * pixel);
    const a = (Math.abs(off) * half) / wide;
    if (a > 2.2 || open <= 0) return;
    const thin = own / wide;
    // Some are open still, or lately closed, blue and dark; most are only ridges where the two sides met.
    const lot = seams.lots[c]!;
    const much = thin * (1 - smoothstep(0.7, 1.3, a)) * (lot > 0.45 ? 1.4 * (lot - 0.3) : 0.16);
    if (much > seam) seam = much;
    press += open * thin * Math.exp(-2.5 * (a - 1.1) * (a - 1.1));
  };

  return {
    at(cell, x, y, z, out) {
      const wobble = wobbleAt(x, y, z);
      ground.at(cell, x, y, z, place);
      const { fine, river } = place;
      const broad = broadAt(x, y, z);
      const swept = sweptAt(x, y, z);
      stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
      stampCraters(craters, cell, x, y, z, basin.renewed, 0.6 * wobble, crater, basin.partly);
      const fresh = Math.max(crater.fresh, basin.fresh);
      const above = place.height - ground.seaLevel;
      const dry = ground.drowned ? 0 : coverOf(above, 0.02);
      seam = 0;
      press = 0;
      if (dry < 1) seams.near(cell, x, y, z, visit);
      const sea = 1 - dry;

      // Snow everywhere but where dry winds have swept it off old, blue ice.
      let mix = 0.1 + 0.2 * smoothstep(0.02, 0.45, swept + 0.6 * broad) + 0.1 * broad;
      if (plates && sea > 0) {
        plates(x + 0.05 * broad, y + 0.05 * wobble, z - 0.05 * broad, plate);
        mix +=
          sea *
          (0.26 * (plate.lot - 0.4) + 0.3 * (1 - smoothstep(0, 0.05, plate.gap + 0.05 * swept)));
      }
      mix +=
        sea * 0.62 * seam + dry * 0.55 * smoothstep(0.01, 0.06, ground.drowned ? 0 : river.valley);
      const rising = ground.drowned ? 0 : fields[RISING]!;
      const valley = ground.drowned ? 0 : river.valley;
      // Snow fills the hollows by half.
      out.elevation =
        ground.scale * 0.6 * Math.max(0, above) + sea * 0.15 * press + basin.height + crater.height;
      out.wear = Math.max(0, wear * (1 - fresh));
      const dust = 0.3 * wear;
      lay(out, UNIT['new-ice'], mix * (1 - 0.6 * fresh));
      // Dust of ages, and what craters threw out, dull an old sheet.
      if (dust > 0)
        layOver(
          out,
          UNIT['water-ice'],
          0.35 + 0.5 * broad - 0.2 * fresh,
          2.2 * dust * (1 - 0.7 * fresh),
        );
      if (dry > 0) {
        // Rock too steep for snow, on the crests of ranges, and blue ice in the valleys' glaciers.
        const bare = 1.5 * rising + 0.9 * fine - 2 * valley + 0.12 * swept;
        layOver(out, UNIT['bare-rock'], 0.6 + 0.6 * fine, dry * 0.8 * smoothstep(0.45, 0.95, bare));
      }
      frosts.lay(
        out,
        x,
        y,
        z,
        { wobble, kind: 0.25 * broad, flood: basin.flood, fine, dug: Math.max(0, fresh) },
        0.5 * (mix - 0.2),
      );
    },
  };
};
