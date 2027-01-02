import { describe, expect, it } from 'vitest';
import { fallsOn, hiddenFrom, hiddenOver, hiddenShare, mostHidden, shadowAt } from './shadows';
import { norm, type Vec3 } from './vec3';

const at = (x: number, y = 0, z = 0): Vec3 => ({ x, y, z });
const DEGREE = Math.PI / 180;
const SECOND = DEGREE / 3600;

/** The same by counting: a fine grid over the first disc. */
function counted(own: number, other: number, apart: number, n = 400): number {
  let [all, hidden] = [0, 0];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n; k++) {
      const [x, y] = [(2 * (i + 0.5)) / n - 1, (2 * (k + 0.5)) / n - 1];
      if (x * x + y * y > 1) continue;
      all++;
      if (Math.hypot(x * own - apart, y * own) < other) hidden++;
    }
  return hidden / all;
}

describe('the share of a disc that another covers (sprint 16e, step 14e)', () => {
  it('is none apart, all when wider and before it, and its own area within it', () => {
    expect(hiddenShare(1, 2, 3)).toBe(0);
    expect(hiddenShare(1, 2, 0.9)).toBe(1);
    expect(hiddenShare(2, 1, 0.9)).toBe(0.25);
    expect(hiddenShare(1, 1, 0)).toBe(1);
  });
  it('is what counting gives between those', () => {
    for (const other of [0.1, 0.6, 1, 1.05, 3.9, 4.1, 30])
      for (const part of [0.02, 0.3, 0.5, 0.8, 0.98]) {
        const apart = Math.abs(other - 1) + part * (1 + other - Math.abs(other - 1));
        expect(Math.abs(hiddenShare(1, other, apart) - counted(1, other, apart))).toBeLessThan(
          0.003,
        );
      }
  });
  it('is half by a straight edge through its middle', () => {
    expect(hiddenShare(1, 1e5, 1e5)).toBeCloseTo(0.5, 4);
  });
});

// Espenak's figures (EclipseWise.com, "Total Solar Eclipse of 2024 Apr 08", "Total Lunar Eclipse of 2018 Jul 27").
const EARTH = 6378.137;
/** km: how far what is seen under a horizontal parallax is. */
const farBy = (parallax: number) => EARTH / Math.sin(parallax);

describe('the solar eclipse of 8 April 2024', () => {
  const [sun, moon] = [farBy(8.794 * SECOND / 1.0015), farBy(3656.6 * SECOND)]; // prettier-ignore
  const star = { r: at(sun), radius: sun * Math.sin(958.2 * SECOND) };
  // The Moon's radius there is 0.2722810 of the Earth's, and the shadow's middle passes 0.34314 of it beside the Earth's.
  const aside = 0.34314 * EARTH;
  const ball = { r: at(moon, aside), radius: 0.272281 * EARTH };
  const ground = at(Math.sqrt(EARTH ** 2 - aside ** 2), aside);
  const shadow = shadowAt(star, ball, ground);

  it('has an umbra that makes a path of 197.5 km, under a Sun 69.8° high', () => {
    // The path is as wide as the shadow where it lies square to the slant, and 1 / sin 69.8° of it along that: 7% more.
    const wide = 2 * shadow.umbra;
    expect(wide).toBeLessThan(197.5 * 1.01);
    expect(wide / Math.sin(69.8 * DEGREE)).toBeGreaterThan(197.5 * 0.99);
  });
  it('has a penumbra of 0.5314 Earth radii', () => {
    // By its elements: l1 − ζ tan f1, a little off as the Moon is taken a little larger for it.
    const zeta = ground.x / EARTH;
    expect(shadow.penumbra / EARTH / (0.53583 - zeta * 0.0046683)).toBeCloseTo(1, 2);
  });
  it('hides all the Sun in the middle, and the Moon is 1.0566 of it wide', () => {
    expect(hiddenFrom(ground, star, ball)).toBe(1);
    const [s, m] = [star, ball].map(({ r, radius }) => Math.asin(radius / norm({ ...r, x: r.x - ground.x, y: r.y - ground.y }))); // prettier-ignore
    // The Sun isn't quite in the shadow's line here, which changes next to nothing.
    expect(m! / s!).toBeCloseTo(1.0566, 2);
  });
  it('hides some 40% of it half way out to the edge', () => {
    const half = (shadow.umbra + shadow.penumbra) / 2;
    expect(hiddenFrom({ ...ground, z: half }, star, ball)).toBeCloseTo(0.39, 1);
    expect(hiddenFrom({ ...ground, z: 1.01 * shadow.penumbra }, star, ball)).toBe(0);
  });
});

describe('the lunar eclipse of 27 July 2018', () => {
  const [sun, far] = [farBy(8.66 * SECOND), farBy(3239.7 * SECOND)];
  const star = { r: at(-sun), radius: sun * Math.sin(945 * SECOND) };
  const moon = far * Math.sin(882.7 * SECOND);
  // Its figures take the Earth for 87 km larger, for its air (Herald and Sinnott 2014), which ours doesn't.
  const earth = { r: at(0), radius: EARTH + 87 };
  const { umbra, penumbra } = shadowAt(star, earth, at(far));

  it('goes through an umbra of 0.6521° and a penumbra of 1.1771°', () => {
    expect(Math.asin(umbra / far) / DEGREE).toBeCloseTo(0.6521, 2);
    expect(Math.asin(penumbra / far) / DEGREE).toBeCloseTo(1.1771, 2);
  });
  it('is total for 103.8 minutes and partial for 235.4, and some 2% shorter without the air', () => {
    // Degrees an hour, and how near to the middle, by its elements.
    const [vx, vy] = [0.44963, 0.06407];
    const [x, y] = [-0.18649, 0.07958];
    const speed = Math.hypot(vx, vy);
    const least = Math.abs(x * vy - y * vx) / speed;
    /** Minutes between the first and last time that `dark` holds of the share it has lost. */
    const lasts = (radius: number, dark: (hidden: number) => boolean) => {
      let steps = 0;
      for (let k = -12_000; k <= 12_000; k++) {
        const along = (speed * k) / 6000;
        const r = at(far, far * Math.sin(along * DEGREE), far * Math.sin(least * DEGREE));
        const edge = (side: number) => {
          const off = Math.hypot(r.y, r.z);
          const way = (off + side * moon) / off;
          return hiddenFrom(at(far, r.y * way, r.z * way), star, { ...earth, radius });
        };
        if (dark(Math.min(edge(1), edge(-1)))) steps++;
      }
      return steps / 100;
    };
    const whole = (hidden: number) => hidden === 1;
    expect(Math.abs(lasts(EARTH + 87, whole) - 103.8)).toBeLessThan(1);
    const without = lasts(EARTH, whole);
    expect(without).toBeGreaterThan(95);
    expect(without).toBeLessThan(103);
  });
});

describe("Io's shadow on Jupiter", () => {
  const star = { r: at(-778.5e6), radius: 695_700 };
  const io = { r: at(-421_800), radius: 1821.5 };
  const shadow = shadowAt(star, io, at(-71_492));
  it('is some 3,600 km wide in the picture that Juno took (PIA23437)', () => {
    const half = (shadow.umbra + shadow.penumbra) / 2;
    expect(2 * half).toBeCloseTo(3643, -1);
    expect(shadow.umbra).toBeCloseTo(1821.5 - 312, -1);
    expect(shadow.penumbra).toBeCloseTo(1821.5 + 314, -1);
  });
  it('falls on it from where its edge first touches, also between two places that are both beside it', () => {
    const beside = (y: number) => shadowAt(star, { ...io, r: at(-421_800, y) }, at(0));
    expect(fallsOn(beside(73_000), 71_492)).toBe(true);
    expect(fallsOn(beside(75_000), 71_492)).toBe(false);
    expect(fallsOn(beside(-90_000), 71_492, beside(90_000))).toBe(true);
    // On the star's side of its planet only.
    expect(fallsOn(shadowAt(star, { ...io, r: at(421_800) }, at(0)), 71_492)).toBe(false);
  });
  it('hides all of the Sun there, and far behind a little of it', () => {
    expect(mostHidden(star, io, 421_800)).toBe(1);
    expect(mostHidden(star, io, 1e8)).toBeCloseTo(((1821.5 * 878.1e6) / (1e8 * 695_700)) ** 2, 4);
  });
});

describe("the light that a whole ball loses to another's shadow", () => {
  const star = { r: at(-778.5e6), radius: 695_700 };
  /** The mean over its disc by many places. */
  const added = (other: { r: Vec3; radius: number }, ball: { r: Vec3; radius: number }) => {
    let [sum, all] = [0, 0];
    for (let i = -60; i <= 60; i++)
      for (let k = -60; k <= 60; k++) {
        if (i * i + k * k > 3600) continue;
        const r = at(ball.r.x, ball.r.y + (i / 60) * ball.radius, ball.r.z + (k / 60) * ball.radius); // prettier-ignore
        sum += hiddenFrom(r, star, other);
        all++;
      }
    return sum / all;
  };
  it('is the mean over its disc: a moon going into its planet’s shadow, and a small one', () => {
    const jupiter = { r: at(0), radius: 71_492 };
    for (const radius of [1821.5, 400, 8])
      for (const y of [0, 69_500, 71_000, 71_492, 72_000, 73_000, 74_000]) {
        const ball = { r: at(421_800, y), radius };
        expect(Math.abs(hiddenOver(star, jupiter, ball) - added(jupiter, ball))).toBeLessThan(0.04);
      }
  });
  it('is the small one’s own area, where a whole shadow falls on a large one', () => {
    const io = { r: at(-421_800, 20_000), radius: 1821.5 };
    const lost = hiddenOver(star, io, { r: at(0), radius: 71_492 });
    expect(lost / (1821.5 / 71_492) ** 2).toBeCloseTo(1, 2);
    expect(hiddenOver(star, io, { r: at(-800_000, 20_000), radius: 1000 })).toBe(0);
  });
});
