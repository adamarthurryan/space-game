/**
 * How strong a magnetic field is (S16e-8 in planning/sprint-16e.md). Stage 6 knows the heat and the
 * metal, and keeps them as a `Dynamo`; the conversion, which knows the size and the spin, makes the
 * `MagneticField` of it. Draws nothing: the axis is the surface seed's (`model/system/magnetism.ts`).
 *
 * **One law for all** (Christensen, Holzwarth & Reiners 2009, Nature 457, 167): the field inside a dynamo
 * goes by the heat that stirs it, and not by its spin: B² / 2μ₀ = 0.63 ρ^⅓ (F q)^⅔, where q is the heat
 * flow, F the share of it that can do work, and all losses are taken to be electric. At the dynamo's top
 * it is 3.5 times less. Reiners & Christensen's (2010, Astron. Astrophys. 522, A13) 4.8 kG for a Sun is the
 * same law with F = 1.
 *
 * **Three places for it:**
 * - *Iron cores* (rocky worlds and icy moons). The core's size from the iron; its heat, a share of the
 *   world's own; F = α ḡ R / c_p, the core's depth over the height in which its temperature falls by e.
 * - *Gas giants:* their own heat and mean density, the dynamo's top where hydrogen turns to metal, deeper
 *   in a light one (Reiners & Christensen 2010, eq. 2).
 * - *Ice giants and lesser envelopes:* a shell of water that conducts, its top three quarters of the way
 *   out (Stanley & Bloxham 2004, Nature 428, 151; Tian & Stanley 2013, arXiv:1304.0993).
 *
 * **What is a dipole:** half of the field at the dynamo's top (Reiners & Christensen 2010), and far less
 * once it tangles, as thin shells do and slow spins (Olson & Christensen 2006, Earth Planet. Sci. Lett. 250,
 * 561): 0.35 of the field at most, to the power 11/10 in the whole dynamo's (Zuluaga et al. 2013,
 * arXiv:1304.2909, eqs. 30 and 31). It falls off as the cube of the distance.
 *
 * **How well it does** (`analogues.test.ts`), in µT, with the real one after it: the Earth 27 (30),
 * Jupiter 470 (417), Uranus 29 (23), Ganymede 0.35 (0.72), Saturn 38 (21), Neptune 36 (13). Mercury fits
 * poorly, 2.4 (0.195), twelve times too strong:
 * its real dynamo is taken to be buried under a core that doesn't stir near its top (Christensen 2006, Nature
 * 444, 1056), which nothing the generator knows tells of.
 */

import { G, TWO_PI } from '../../../foundation/math/units';
import type { Body, MagneticField, WorldFacts } from '../../../model/system/body';
import { isSlanted, magneticAxis, METAL_MASS } from '../../../model/system/magnetism';
import type { BodyStateValues } from '../../../model/system/record';
import { coreRadius, GM_EARTH } from '../physical';
import { EARTH_HEAT_FLOW } from './processes';
import { isGiant, tidalHeatAt, type BodyFixed } from './state';

/** What stage 6 knows of the dynamo in a world with a field. */
export type Dynamo =
  | {
      kind: 'core';
      /** m. */
      radius: number;
      /** kg/m³. */
      density: number;
      /** W/m² out of the core's top, and the share of it that can do work (F). */
      flow: number;
      work: number;
    }
  | {
      kind: 'envelope';
      /** W, of its own, from inside. */
      heat: number;
    };

const KG_PER_EARTH_MASS = GM_EARTH / G;
const G_SI = G * 1e9;
const M_PER_EARTH_RADIUS = 6.371e6;
const MU0 = 4e-7 * Math.PI;

// ---- The law ----------------------------------------------------------------------------------------

/** The law's constant, fitted to models of dynamos, and the field inside over that at the top (Christensen et al. 2009). */
const FLUX_LAW = 0.63;
const INSIDE_OVER_TOP = 3.5;
/** A dipole's share of the field at the top, and its strength at the equator over its mean (Reiners & Christensen 2010). */
const DIPOLE_SHARE = 0.5;
const EQUATOR = Math.SQRT1_2;
/** The most of its field a tangled dynamo keeps as a dipole, and the power it goes by (Zuluaga et al. 2013). */
const TANGLED_SHARE = 0.35;
const SHARE_POWER = 1.1;

/** Tesla at the dynamo's top, on a dipole's equator, by the density (kg/m³) and the heat flow that works (W/m²). */
const atTop = (density: number, work: number): number =>
  (Math.sqrt(2 * MU0 * FLUX_LAW * Math.cbrt(density) * work ** (2 / 3)) / INSIDE_OVER_TOP) *
  DIPOLE_SHARE *
  EQUATOR;

// ---- Iron cores -------------------------------------------------------------------------------------

/**
 * Of a world's heat, what comes out of its core: the Earth's 12 of 46 TW (5 to 15: Lay, Hernlund & Buffett
 * 2008, Nature Geoscience 1, 25; Davies & Davies 2010, Solid Earth 1, 5)…
 */
export const CORE_HEAT = 0.26;
/** …and this much of that under one plate, whose mantle stays hot: as the dynamos' own threshold (`DYNAMO_HEAT_PLATES` over `DYNAMO_HEAT_LID`). */
const LID_HEAT = 0.25;
/** Liquid iron's: 1/K and J/(kg K) (Zuluaga et al. 2013, table 1). */
const EXPANSION = 1.4e-5;
const HEAT_CAPACITY = 850;

/**
 * The local Rossby number, by how hard the core is stirred and how fast it turns (Olson & Christensen
 * 2006): the Earth's is 0.09, and past 0.12 the field tangles.
 */
const TANGLES = 0.12;
const EARTH_ROSSBY = 0.09;
const EARTH_CORE = { radius: 3.48e6, density: 1.1e4, flow: 0.079, work: 0.31, day: 86164 };

function tangling(d: Extract<Dynamo, { kind: 'core' }>, spin: number): number {
  const e = EARTH_CORE;
  // The buoyancy that flows out: α g q / (ρ c_p), and α g / c_p = 2 F / R.
  const stirred = (d.work * d.flow) / (d.radius * d.density);
  const earth = (e.work * e.flow) / (e.radius * e.density);
  const day = TWO_PI / Math.max(spin, 1e-12);
  const rossby =
    EARTH_ROSSBY *
    Math.sqrt(stirred / earth) *
    (day / e.day) ** (7 / 6) *
    (d.radius / e.radius) ** (-1 / 3);
  // The models jump from one to the other; here it is a slope.
  return Math.min(Math.max(TANGLES / rossby, TANGLED_SHARE), 1);
}

// ---- Hydrogen envelopes -----------------------------------------------------------------------------

/**
 * A giant's own heat goes as M^2.64 t^−1.3 as it cools (Burrows & Liebert 1993, Rev. Mod. Phys. 65, 301),
 * from Jupiter's 7.485 W/m² (Li et al. 2018, Nature Communications 9, 3709).
 */
const COOLING_MASS = 2.64;
const COOLING_TIME = -1.3;
const SUN_AGE = 4.57e9;
const JUPITER = { mass: 317.8, heat: 7.485 * 4 * Math.PI * 6.9911e7 ** 2 };
/**
 * An ice giant gives off more than that curve says for its mass. So they have a curve of their own, through the middle (of
 * their logarithms) of Uranus's 0.078 W/m² (Wang et al. 2025, arXiv:2502.20722) and Neptune's 0.433 (Pearl & Conrath 1991,
 * J. Geophys. Res. 96, 18921), which no law tells apart.
 */
const ICE_GIANT = { mass: 15.8, heat: 0.184 * 4 * Math.PI * 2.5e7 ** 2 };

const cooling = (of: { mass: number; heat: number }, mass: number, age: number): number =>
  of.heat * (mass / of.mass) ** COOLING_MASS * (age / SUN_AGE) ** COOLING_TIME;

/** Of the radius: where water begins to conduct well, in an ice giant. */
const IONIC_TOP = 0.75;

// ---- Stage 6's part ---------------------------------------------------------------------------------

/** The dynamo of a stepped body at the star's age, as stage 6 left both; undefined without a field. */
export function dynamoOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
): Dynamo | undefined {
  const own = Math.max(0, s.heat - tidalHeatAt(f, age)) * EARTH_HEAT_FLOW;
  const area = (radius: number) => 4 * Math.PI * radius ** 2;
  if (isGiant(f) || s.envelope > 0) {
    // All it has with it, and a giant's `heat` isn't followed.
    const mass = f.solidMass / (1 - Math.min(s.envelope, 0.99));
    const since = Math.max(age - f.formedTime, 1e6);
    if (isGiant(f)) {
      const heat = Math.max(
        cooling(JUPITER, f.mass, since),
        f.kind === 'ice-giant' ? cooling(ICE_GIANT, f.mass, since) : 0,
      );
      return { kind: 'envelope', heat };
    }
    // A sub-Neptune's: what cools, and what its rock makes.
    const rock = own * area(f.radius * M_PER_EARTH_RADIUS);
    return { kind: 'envelope', heat: cooling(ICE_GIANT, mass, since) + rock };
  }
  if (!s.field) return undefined;
  const { iron, rock } = f.ingredients;
  // The core's share of the rock's radius is near the square root of the iron's share (Zeng & Jacobsen 2017, Astrophys. J. 837, 164).
  const ball = coreRadius({ iron, rock, water: 0, ices: 0, gas: 0 }) * M_PER_EARTH_RADIUS;
  const radius = ball * Math.sqrt(iron / (iron + rock));
  const mass = iron * KG_PER_EARTH_MASS;
  const gravity = (G_SI * mass) / radius ** 2;
  const share = CORE_HEAT * (s.tectonics === 'plate' ? 1 : LID_HEAT);
  return {
    kind: 'core',
    radius,
    density: mass / ((4 / 3) * Math.PI * radius ** 3),
    flow: (own * share * area(f.radius * M_PER_EARTH_RADIUS)) / area(radius),
    // Gravity falls evenly to nothing at the middle.
    work: (EXPANSION * (gravity / 2) * radius) / HEAT_CAPACITY,
  };
}

// ---- The conversion's part --------------------------------------------------------------------------

/** Tesla on the magnetic equator, at the radius (km) of a body of this μ (km³/s²) and spin (rad/s). */
export function strengthOf(d: Dynamo, body: Pick<Body, 'mu' | 'radius'>, spin: number): number {
  const radius = body.radius * 1000;
  if (d.kind === 'core') {
    const share = tangling(d, spin) ** SHARE_POWER;
    return atTop(d.density, d.work * d.flow) * share * (d.radius / radius) ** 3;
  }
  const mass = body.mu / G;
  const density = mass / ((4 / 3) * Math.PI * radius ** 3);
  const field = atTop(density, d.heat / (4 * Math.PI * radius ** 2));
  const metal = Math.max(0, 1 - METAL_MASS / (mass / (JUPITER.mass * KG_PER_EARTH_MASS)));
  return field * Math.max(metal, IONIC_TOP * Math.cbrt(TANGLED_SHARE ** SHARE_POWER)) ** 3;
}

/** A world's field, its axis from the seed of its surface. Null without a dynamo. */
export function fieldOf(
  dynamo: Dynamo | undefined,
  body: Pick<Body, 'mu' | 'radius' | 'rotation'>,
  world: Pick<WorldFacts, 'seed' | 'surface'>,
): MagneticField | null {
  if (!dynamo) return null;
  return {
    strength: strengthOf(dynamo, body, Math.abs(body.rotation?.wRate ?? 0)),
    ...magneticAxis(world.seed, isSlanted(body, world)),
  };
}
