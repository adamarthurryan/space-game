/**
 * A body's deposits in words (S16-28 to S16-31 in planning/sprint-16.md): the inspector's Deposits
 * section (developer setting only, decision 646) and the system browser's detail pane and Materials
 * column. Pure.
 */

import {
  DEPOSIT_BANDS,
  RAW_MATERIAL_IDS,
  rawMaterials,
  type RawMaterialId,
} from '../../../foundation/content/materials';
import type { Deposit, DepositGrade, DepositSetting } from '../../../model/system/body';

/** A material in a word or two, lower case, for lists: "sulfide", "rare earths". */
export const MATERIAL_SHORT: Readonly<Record<RawMaterialId, string>> = {
  'water-ice': 'water ice',
  'carbon-dioxide': 'carbon dioxide',
  methane: 'methane',
  ammonia: 'ammonia',
  nitrogen: 'nitrogen',
  'carbonaceous-rock': 'carbonaceous rock',
  'silicate-rock': 'silicate rock',
  'iron-nickel': 'iron-nickel',
  'light-metal-ore': 'light metals',
  'sulfide-ore': 'sulfide',
  'rare-earth-ore': 'rare earths',
  'uranium-ore': 'uranium',
  'platinum-ore': 'platinum',
  phosphate: 'phosphate',
  salts: 'salts',
};

/** Where on or in the body a deposit lies (S16-10), for a line. */
export const SETTING_NAME: Readonly<Record<DepositSetting, string>> = {
  body: 'whole body',
  crust: 'crust',
  'lava-plains': 'lava plains',
  crater: 'impact crater',
  polar: 'polar craters',
  subsoil: 'under the soil',
  basin: 'old sea beds',
  'surface-ice': 'surface ice',
  atmosphere: 'air',
  brine: 'ocean under ice',
  ocean: 'living seas',
};

/**
 * Each deposit rule in readable words (S16-11): what placed the deposit. `depositText.test.ts`
 * checks that every rule of the generator's tables has one.
 */
export const RULE_LABEL: Readonly<Record<string, string>> = {
  // Ices and gases
  'bulk-water-ice': 'formed beyond the water line',
  'frozen-water': 'frozen seas',
  'polar-ice': 'ice in cold polar craters',
  'ground-ice': 'ice left from a wet past',
  'co2-air': 'volcanic carbon dioxide air',
  'co2-ice': 'carbon dioxide frozen at the poles',
  'fallen-co2': 'fallen from a thick, cold air',
  'co2-ices': 'carbon dioxide in its ices',
  methane: 'methane in its ices',
  'lean-ammonia': 'ammonia in its ices',
  'brine-ammonia': 'ammonia in a freezing ocean',
  'nitrogen-air': 'nitrogen in the air',
  'methane-air': 'methane in the air',
  'nitrogen-ice': 'nitrogen frost',
  // Rock and metal
  'silicate-rock': 'rocky surface',
  'carbonaceous-rock': 'unmelted primitive rock',
  'metal-core': 'a broken metal core',
  'stripped-core': 'metal thrown up from a stripped core',
  'metal-grains': 'metal grains in unmelted stone',
  'bulk-light-metals': 'in any rock',
  'lean-light-metals': 'aluminium in basalt lava',
  'impactor-metal': 'metal of a giant impactor',
  'highland-crust': 'highland crust of a magma ocean',
  'titanium-lava': 'titanium-rich lava plains',
  // Concentrated by a body's history
  'nickel-sulfides': 'nickel sulfides in hot lavas',
  'hydrothermal-sulfides': 'hot springs',
  'crater-springs': 'hot springs in a fresh crater',
  'plate-sulfides': 'plate tectonics with water',
  'impact-sulfides': 'large impacts’ melt',
  'core-platinum': 'platinum in a broken core',
  'impactor-platinum': 'platinum of a giant impactor',
  'layered-platinum': 'a layered intrusion',
  'lean-rare-earths': 'the last of a magma ocean to freeze',
  'rich-rare-earths': 'long volcanism with plates (carbonatites)',
  'lean-uranium': 'with rare-earth ore',
  'rich-uranium': 'gathered by oxidising water',
  'volcanic-phosphate': 'volcanic crust',
  'carbonatite-phosphate': 'carbonatites, with rare earths',
  'brine-phosphate': 'dissolved in an ocean under ice',
  'life-phosphate': 'life in shallow seas',
  'biomass-phosphate': 'the living things themselves',
  'dry-basin-salts': 'seas that dried up',
  'brine-salts': 'salty water inside',
};

/** A rule's words, or its id for one without (a newer generator's). */
export const ruleLabel = (rule: string): string => RULE_LABEL[rule] ?? rule;

export type SizeClass = 'small' | 'medium' | 'large' | 'huge';

/**
 * Tonnes at the top of each size class but the last, by decades (S16-13): small under 10¹¹ t (a
 * small asteroid or a few polar craters), medium to 10¹⁴ t (a large asteroid, a regional ore
 * field), large to 10¹⁷ t (a crustal province on a planet), huge from there (a planet's whole crust
 * or air). Generated deposits run from about 10⁷ to 10¹⁹ t; placeholders, as the sizes are.
 */
export const SIZE_LIMITS: readonly [number, number, number] = [1e11, 1e14, 1e17];

export function sizeClass(tonnes: number): SizeClass {
  if (tonnes < SIZE_LIMITS[0]) return 'small';
  if (tonnes < SIZE_LIMITS[1]) return 'medium';
  if (tonnes < SIZE_LIMITS[2]) return 'large';
  return 'huge';
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** "2.3 × 10⁹ t", two figures; under 1 000 t plainly ("450 t"). Body masses have no unit setting. */
export function tonnesText(tonnes: number): string {
  if (tonnes < 1000) return `${Number(tonnes.toPrecision(2))} t`;
  let exp = Math.floor(Math.log10(tonnes));
  let mantissa = tonnes / 10 ** exp;
  if (Number(mantissa.toFixed(1)) >= 10) {
    mantissa /= 10;
    exp += 1;
  }
  const sup = [...String(exp)].map((c) => SUPERSCRIPT[Number(c)]).join('');
  return `${mantissa.toFixed(1)} × 10${sup} t`;
}

/** Two significant figures, without trailing zeros: 4.1, 0.0035, 92. */
const figures = (x: number) => String(Number(x.toPrecision(2)));

/** Rules whose deposit is a layer of its own, not a share of the body. */
const LAYER_RULES: ReadonlySet<string> = new Set(['frozen-water', 'fallen-co2', 'co2-ice']);

/**
 * The hidden number by what its band measures (S16-12): g/t for the platinum group, % otherwise,
 * of the product ("4.1% phosphorus", "5.2 g/t platinum group", "4.5% carbon"), or for a material
 * measured by its own share, of the body or the air ("92% of the body", "3.5% of the air"), or of the
 * ground or layer it lies in, and ammonia of the ice.
 */
export function concentrationText(
  d: Pick<Deposit, 'material' | 'concentration' | 'setting'> & { rule?: string },
) {
  const { measures } = DEPOSIT_BANDS[d.material];
  if (measures === 'platinum group') return `${figures(d.concentration * 1e6)} g/t ${measures}`;
  const percent = `${figures(d.concentration * 100)}%`;
  // Ammonia's number is its share of the body's ice (S16-12).
  if (d.material === 'ammonia') return `${percent} of the ice`;
  if (measures !== rawMaterials[d.material].name.toLowerCase()) return `${percent} ${measures}`;
  if (LAYER_RULES.has(d.rule ?? '')) return `${percent} pure`;
  if (d.setting === 'polar' || d.setting === 'subsoil') return `${percent} of the ground`;
  return `${percent} of the ${d.setting === 'atmosphere' ? 'air' : 'body'}`;
}

const GRADE_WORD: Readonly<Record<DepositGrade, string>> = { rich: 'Rich', lean: 'Lean', bulk: '' };

/** "Rich phosphate", "Lean platinum-group ore", "Water ice" (bulk has no word). */
export function depositName(d: Pick<Deposit, 'material' | 'grade'>): string {
  const name = rawMaterials[d.material].name;
  const word = GRADE_WORD[d.grade];
  return word === '' ? name : `${word} ${name.toLowerCase()}`;
}

/**
 * One deposit in a line (S16-30, S16-31): "Rich phosphate · old sea beds · 9.1% phosphorus ·
 * 2.3 × 10¹⁵ t, large · life in shallow seas". The body carries the rule but not the log entries it
 * rests on, so the line names the rule only.
 */
export function depositLine(d: Deposit): string {
  return [
    depositName(d),
    SETTING_NAME[d.setting],
    concentrationText(d),
    `${tonnesText(d.tonnes)}, ${sizeClass(d.tonnes)}`,
    ruleLabel(d.rule),
  ].join(' · ');
}

/** The best grade of a material, as `SystemRow.materials` holds it. */
export type BestGrade = DepositGrade | 'none';

/**
 * The Materials column in words (S16-28): "rich: sulfide, phosphate; lean: uranium; bulk: water
 * ice; none: platinum", in the order of `RAW_MATERIAL_IDS`, leaving out a grade with none.
 */
export function materialsText(materials: Readonly<Record<RawMaterialId, BestGrade>>): string {
  const order: readonly BestGrade[] = ['rich', 'lean', 'bulk', 'none'];
  return order
    .map((grade) => {
      const names = RAW_MATERIAL_IDS.filter((id) => materials[id] === grade);
      return names.length > 0
        ? `${grade}: ${names.map((id) => MATERIAL_SHORT[id]).join(', ')}`
        : '';
    })
    .filter((part) => part !== '')
    .join('; ');
}

/** The materials a list of deposits holds, each at its best grade (rich, lean, bulk). */
export function bestGrades(deposits: readonly Deposit[]): Record<RawMaterialId, BestGrade> {
  const rank: Readonly<Record<BestGrade, number>> = { none: 0, bulk: 1, lean: 2, rich: 3 };
  const best = Object.fromEntries(RAW_MATERIAL_IDS.map((id) => [id, 'none'])) as Record<
    RawMaterialId,
    BestGrade
  >;
  for (const d of deposits) if (rank[d.grade] > rank[best[d.material]]) best[d.material] = d.grade;
  return best;
}

/** How many different materials a list of deposits holds. */
export const materialCount = (deposits: readonly Deposit[]) =>
  new Set(deposits.map((d) => d.material)).size;

/**
 * The system's Holds / Lacks line (S16-30): "Holds rich sulfide, phosphate; lean uranium… Lacks
 * platinum, salts". Holds lists rich, then lean, then bulk.
 */
export function holdsLacks(materials: Readonly<Record<RawMaterialId, BestGrade>>): {
  holds: string;
  lacks: string;
} {
  const named = (grade: BestGrade) =>
    RAW_MATERIAL_IDS.filter((id) => materials[id] === grade).map((id) => MATERIAL_SHORT[id]);
  const holds = (['rich', 'lean', 'bulk'] as const)
    .map((grade) => (named(grade).length > 0 ? `${grade} ${named(grade).join(', ')}` : ''))
    .filter((part) => part !== '')
    .join('; ');
  const lacks = named('none').join(', ');
  return { holds: holds === '' ? 'nothing' : holds, lacks: lacks === '' ? 'nothing' : lacks };
}

/**
 * Small bodies' deposits by material (S16-30), for the folded list: "water ice 38 (rich 0),
 * iron-nickel 12 (rich 3)…": how many bodies hold each material, and how many of them rich.
 */
export function depositCounts(
  lists: readonly (readonly Deposit[])[],
): { material: RawMaterialId; bodies: number; rich: number }[] {
  return RAW_MATERIAL_IDS.map((material) => {
    let bodies = 0;
    let rich = 0;
    for (const list of lists) {
      const mine = list.filter((d) => d.material === material);
      if (mine.length === 0) continue;
      bodies++;
      if (mine.some((d) => d.grade === 'rich')) rich++;
    }
    return { material, bodies, rich };
  }).filter((c) => c.bodies > 0);
}
