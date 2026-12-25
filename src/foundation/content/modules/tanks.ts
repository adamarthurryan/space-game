import type { Tank } from '../types';

/** Values are round estimates for Starship V3's main tanks (S3-23), not a spec. */
export const tanks = [
  {
    id: 'starship-lox-tank',
    name: 'Starship LOX tank',
    category: 'tank',
    resource: 'oxygen',
    mass: 12_000,
    volume: 1_100,
    capacity: 1_253_000,
    materials: { 'structural-metals': 12_000 },
  },
  {
    id: 'starship-ch4-tank',
    name: 'Starship CH₄ tank',
    category: 'tank',
    resource: 'methane',
    mass: 6_000,
    volume: 830,
    capacity: 347_000,
    materials: { 'structural-metals': 6_000 },
  },
  {
    // S13-33: liquid hydrogen (~71 kg/m³) for the stand-in mothership; tank mass 10% of the load.
    id: 'lh2-tank',
    name: 'Liquid hydrogen tank',
    category: 'tank',
    resource: 'hydrogen',
    mass: 25_000,
    volume: 3_600,
    capacity: 250_000,
    materials: { 'structural-metals': 25_000 },
  },
] as const satisfies readonly Tank[];
