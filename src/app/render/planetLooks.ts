import { AU_KM, G } from '../../foundation/math/units';
import type { ScenarioParams } from '../../generation/scenarios/scenario';
import { equilibriumTemperature } from '../../generation/systems/convert';
import { generateSystem } from '../../generation/systems/generate';
import type { PlanetFacts } from '../../generation/systems/types';
import type { Body, BodyId, BodySystem } from '../../model/system/body';

/**
 * What a generated planet's look depends on (S13-29 in planning/sprint-13.md): its kind and
 * equilibrium temperature. The `BodySystem` doesn't carry the kind, and the generator's summary
 * isn't saved (S13-7), so `planetLooks` makes the summary again from the scenario's seed (S13-31).
 */
export type PlanetKind = PlanetFacts['kind'];

export interface PlanetLook {
  kind: PlanetKind;
  /** Equilibrium temperature, K. */
  temperature: number;
}

/** Each generated planet's look, by body ID; empty for the real system. */
export type PlanetLooks = Readonly<Record<BodyId, PlanetLook>>;

const EARTH_MASS_KG = 5.972e24;
/** Fallback kinds, when the seed no longer gives the saved planet: by mass (M⊕) and density. */
const GIANT_MASS = 10;
const GAS_GIANT_MASS = 50;
const GIANT_DENSITY = 2500;
const ICY_DENSITY = 3500;
/** And ice is kept only where it would stay frozen, K (the water line's 170 K). */
const ICE_TEMPERATURE = 170;

/** Same mass and radius to this relative tolerance: the seed still gives the saved planet. */
const MATCH_TOLERANCE = 1e-9;

const near = (a: number, b: number) => Math.abs(a - b) <= MATCH_TOLERANCE * Math.max(a, b);

/**
 * The looks of a system's generated planets: the planets orbiting a star with `StarInfo` whose
 * IDs are generated (`gen-p…`, S13-9). The kind comes from the generator run again on the
 * scenario's seed, when it still gives a planet of the same ID, mass and radius (it may not, if
 * the generator has changed since the save); otherwise from mass and density (`fallbackKind`).
 * The temperature comes from the saved body: its distance and the star's luminosity.
 */
export function planetLooks(system: BodySystem, params: ScenarioParams): PlanetLooks {
  const root = system.bodies[system.rootId];
  if (!root?.star) return {};
  const planets = root.childIds
    .map((id) => system.bodies[id]!)
    .filter((b) => b.class === 'planet' && b.id.startsWith('gen-'));
  if (planets.length === 0) return {};

  const kinds = new Map<BodyId, PlanetKind>();
  if (params.kind === 'generated') {
    const again = generateSystem({ seed: params.seed, epochJd: params.epochJd });
    for (const facts of again.summary.planets) {
      const fresh = again.system.bodies[facts.id];
      const saved = system.bodies[facts.id];
      if (fresh && saved && near(fresh.mu, saved.mu) && near(fresh.radius, saved.radius)) {
        kinds.set(facts.id, facts.kind);
      }
    }
  }

  const looks: Record<BodyId, PlanetLook> = {};
  for (const b of planets) {
    const temperature = equilibriumTemperature(root.star.luminosity, b.orbit!.a / AU_KM);
    looks[b.id] = { kind: kinds.get(b.id) ?? fallbackKind(b, temperature), temperature };
  }
  return looks;
}

/** A planet's kind from its mass, density and temperature alone: a rough guess. */
export function fallbackKind(body: Body, temperature: number): PlanetKind {
  const mass = body.mu / G;
  const earths = mass / EARTH_MASS_KG;
  // kg per km³ to kg per m³.
  const density = (mass / ((4 / 3) * Math.PI * body.radius ** 3)) * 1e-9;
  if (earths >= GIANT_MASS && density < GIANT_DENSITY) {
    return earths >= GAS_GIANT_MASS ? 'gas-giant' : 'ice-giant';
  }
  return density < ICY_DENSITY && temperature < ICE_TEMPERATURE ? 'icy' : 'rocky';
}
