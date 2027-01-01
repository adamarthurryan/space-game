/** The grain of a counted picture: chance that a shader can draw too, and that a test can hold still (sprint 16e). */

/** Spreads three whole numbers into three others (Jarzynski and Olano 2020, J. Comput. Graph. Tech. 9, 3, 20: `pcg3d`). */
function pcg3d(a: number, b: number, c: number): [number, number, number] {
  const mixed = (v: number) => (Math.imul(v, 1664525) + 1013904223) | 0;
  let [x, y, z] = [mixed(a), mixed(b), mixed(c)];
  const stir = () => {
    x = (x + Math.imul(y, z)) | 0;
    y = (y + Math.imul(z, x)) | 0;
    z = (z + Math.imul(x, y)) | 0;
  };
  stir();
  x ^= x >>> 16;
  y ^= y >>> 16;
  z ^= z >>> 16;
  stir();
  return [x >>> 0, y >>> 0, z >>> 0];
}

const share = (whole: number): number => (whole + 0.5) / 2 ** 32;

/**
 * Chance for a pixel of a picture, one number for each band: 0 on the mean, spread by 1, as a bell curve is (Box and Muller 1958). The
 * same pixel (`x`, `y`) of the same picture (`seed`, a whole number) always has the same. Times `noiseOf`, it is the grain. **Its
 * twin is `GRAIN` in `app/render/sensor/sensorPasses.ts`.**
 */
export function grain(x: number, y: number, seed: number): [number, number, number] {
  const far = pcg3d(x, y, 2 * seed);
  const way = pcg3d(x, y, 2 * seed + 1);
  const one = (k: 0 | 1 | 2) =>
    Math.sqrt(-2 * Math.log(share(far[k]))) * Math.cos(2 * Math.PI * share(way[k]));
  return [one(0), one(1), one(2)];
}
