/**
 * The raw materials (decisions 612 and 615; S16-8 and S16-12 in planning/sprint-16.md): what
 * generated bodies' deposits hold. Separate from `resources`, which are what ships carry today;
 * milestone 3 joins them when it adds refining. The keys are the material IDs, saved in worlds.
 */

export type RawMaterialGroup = 'ices' | 'rock' | 'concentrated';

export interface RawMaterial {
  name: string;
  group: RawMaterialGroup;
  /** Whether deposits of it come lean or rich; if not, they are bulk only. */
  graded: boolean;
}

export const rawMaterials = {
  'water-ice': { name: 'Water ice', group: 'ices', graded: false },
  'carbon-dioxide': { name: 'Carbon dioxide', group: 'ices', graded: false },
  methane: { name: 'Methane', group: 'ices', graded: false },
  ammonia: { name: 'Ammonia', group: 'ices', graded: true },
  nitrogen: { name: 'Nitrogen', group: 'ices', graded: false },
  'carbonaceous-rock': { name: 'Carbonaceous rock', group: 'rock', graded: false },
  'silicate-rock': { name: 'Silicate rock', group: 'rock', graded: false },
  'iron-nickel': { name: 'Iron-nickel', group: 'rock', graded: true },
  'light-metal-ore': { name: 'Light-metal ore', group: 'rock', graded: true },
  'sulfide-ore': { name: 'Sulfide ore', group: 'concentrated', graded: true },
  'rare-earth-ore': { name: 'Rare-earth ore', group: 'concentrated', graded: true },
  'uranium-ore': { name: 'Uranium ore', group: 'concentrated', graded: true },
  'platinum-ore': { name: 'Platinum-group ore', group: 'concentrated', graded: true },
  phosphate: { name: 'Phosphate', group: 'concentrated', graded: true },
  salts: { name: 'Salts', group: 'concentrated', graded: false },
} as const satisfies Record<string, RawMaterial>;

export type RawMaterialId = keyof typeof rawMaterials;

/** Every raw material, in the order above (ices, rock, concentrated). */
export const RAW_MATERIAL_IDS = Object.keys(rawMaterials) as readonly RawMaterialId[];

/** A range of a deposit's hidden number: a mass share, low to high. */
export type Band = readonly [number, number];

export interface DepositBands {
  /** What the hidden number measures ('copper', 'platinum group'…), for the developer view. */
  measures: string;
  bulk?: Band;
  lean?: Band;
  rich?: Band;
}

/** Grams per tonne, as a mass share. */
const G_PER_T = 1e-6;
/** Per cent, as a mass share. */
const PERCENT = 0.01;

/**
 * What a deposit's hidden number measures, and its bands by grade (S16-12). The number is the mass
 * share of the product in the ore: platinum group, rare earths, uranium, phosphorus, copper
 * (sulfide), light metals, metal (iron-nickel), nitrogen (ammonia, as a share of the ice) and carbon
 * (carbonaceous rock); the material's own share of the body or the air for the bulk materials. Graded
 * materials have lean and rich bands, the rest a bulk band only; light metals, in every rock, all three.
 */
export const DEPOSIT_BANDS: Record<RawMaterialId, DepositBands> = {
  'water-ice': { measures: 'water ice', bulk: [0.01, 1] },
  'carbon-dioxide': { measures: 'carbon dioxide', bulk: [1e-4, 1] },
  methane: { measures: 'methane', bulk: [1e-4, 1] },
  ammonia: {
    measures: 'ammonia',
    lean: [0.5 * PERCENT, 1.5 * PERCENT],
    rich: [3 * PERCENT, 10 * PERCENT],
  },
  nitrogen: { measures: 'nitrogen', bulk: [1e-4, 1] },
  // Carbonaceous rock's number is the carbon in it, moved by C/O (S16-6), not its share of the body.
  'carbonaceous-rock': { measures: 'carbon', bulk: [0.01, 1] },
  'silicate-rock': { measures: 'silicate rock', bulk: [0.01, 1] },
  'iron-nickel': {
    measures: 'metal',
    lean: [5 * PERCENT, 20 * PERCENT],
    rich: [85 * PERCENT, 95 * PERCENT],
  },
  'light-metal-ore': {
    measures: 'light metals',
    // Aluminium in rock that never separated: 0.85% in CI chondrites, 1.7 in CV (S16c-35).
    bulk: [0.8 * PERCENT, 1.7 * PERCENT],
    lean: [4 * PERCENT, 8 * PERCENT],
    rich: [9 * PERCENT, 15 * PERCENT],
  },
  'sulfide-ore': {
    measures: 'copper',
    lean: [0.3 * PERCENT, 1.5 * PERCENT],
    rich: [2 * PERCENT, 8 * PERCENT],
  },
  'rare-earth-ore': {
    measures: 'rare earths',
    lean: [0.05 * PERCENT, 0.2 * PERCENT],
    rich: [3 * PERCENT, 8 * PERCENT],
  },
  'uranium-ore': {
    measures: 'uranium',
    // From the Moon's last melt, 5 g/t, and its richest samples, 10 to 20 (Crawford 2015,
    // arXiv:1410.6865), up to a carbonatite's by-product.
    lean: [0.0005 * PERCENT, 0.01 * PERCENT],
    rich: [0.1 * PERCENT, 0.5 * PERCENT],
  },
  'platinum-ore': {
    measures: 'platinum group',
    lean: [0.5 * G_PER_T, 2 * G_PER_T],
    rich: [3 * G_PER_T, 10 * G_PER_T],
  },
  // Phosphorus in brine (0.003 to 0.07%) is its rule's own narrower band, not one here (S16-12).
  phosphate: {
    measures: 'phosphorus',
    lean: [1 * PERCENT, 5 * PERCENT],
    rich: [6 * PERCENT, 15 * PERCENT],
  },
  salts: { measures: 'salts', bulk: [0.01, 1] },
};
