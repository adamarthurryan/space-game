import type { ShipDesign } from './types';

/**
 * Preset ship designs (S3-4). They are content until the designer (milestone 2) adds a design
 * library to the world. A ship copies its design when it is created.
 */
export const designs = [
  {
    id: 'starship',
    name: 'Starship',
    backboneId: 'starship-v3-structure',
    modules: [
      { moduleId: 'raptor-3', count: 3 },
      { moduleId: 'raptor-3-vac', count: 3 },
      { moduleId: 'starship-lox-tank', count: 1 },
      { moduleId: 'starship-ch4-tank', count: 1 },
    ],
    payload: 100_000,
  },
  {
    // S11-26: one vacuum engine on the Starship backbone and tanks, no payload, for long burns.
    id: 'heavy-tanker',
    name: 'Heavy Tanker',
    backboneId: 'starship-v3-structure',
    modules: [
      { moduleId: 'raptor-3-vac', count: 1 },
      { moduleId: 'starship-lox-tank', count: 1 },
      { moduleId: 'starship-ch4-tank', count: 1 },
    ],
    payload: 0,
  },
  {
    // S13-33: the generated scenario's stand-in mothership until sprint 18: heavy, ~20 km/s, so
    // a transfer and full capture between neighbouring planets fits for most seeds.
    id: 'stand-in-mothership',
    name: 'Stand-in mothership',
    backboneId: 'stand-in-mothership-structure',
    modules: [
      { moduleId: 'ntr-gas-closed', count: 6 },
      { moduleId: 'lh2-tank', count: 17 },
    ],
    payload: 300_000,
  },
] as const satisfies readonly ShipDesign[];
