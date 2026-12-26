# Sprint 16 — Deposits and life: detailed plan

This expands [sprint 16](milestone-2-sprints.md#sprint-16--deposits-and-life) of milestone 2. It follows the [deposit rules](notes/deposit-rules.md), the [raw materials](notes/raw-materials.md), "World generation" in [features.md](../docs/features.md#world-generation) and [Generation pipeline](../docs/architecture.md#generation-pipeline).

**Status:** complete. Steps 1 to 11 are built, the checkpoint included; how it differs from the plan and what the checkpoint found are under [As built](#as-built).

**Goal:** the 15 raw materials, placed by each body's history. By the end, every generated planet, large moon, small moon and small body with a surface within reach holds a list of deposits: material, lean or rich (or bulk, for what is everywhere), a hidden exact number, a size, and where on the body it lies. Each deposit names the rule that placed it and the lines of the body's history that rule rests on. The system browser shows what each system holds and lacks, and what is found together. Then we look through many systems together, and write down which would be good to play.

**Out of scope:** hiding deposits from the player (sprint 17); clues drawn on surfaces (16d, first planned as 16c); surveys, confidence and samples (20); what life means for settling and mining (milestone 3 and 4, decision 620); extraction and processing (milestone 3); a difficulty rating or a measure of reach (decision 606; the user chose contents only for the checkpoint); lithium, deuterium and helium-3 (decision 615); helium-3 or any deposit inside a giant.

## Settled before the sprint

| Question | Answer |
| --- | --- |
| How much new chemistry? | Stage 1 rolls a few system-wide **element ratios** against the Sun's: phosphorus, sulfur, carbon to oxygen, and uranium with thorium. Each body inherits them with a small scatter of its own, and its ices split into water, carbon dioxide, ammonia, methane and nitrogen by where it formed against the ice lines. They move the deposit rules' odds and grades only (S16-3 to S16-6) |
| Is life tuned to 1 system in 20? | **No.** The user dropped the target: surface life stays where the current rules put it (about 1 system in 10). A review of life's abundance, and of the rules that decide whether life appears, is pinned as an open question for later. This sprint changes no life rule, and adds the statistics that review will need (S16-1) |
| Who sees deposits during play? | Only with Settings → Developer → Show generator history on, as a Deposits section after the History section. The system browser shows them to everyone, as decision 632 allows (S16-31) |
| Does the browser measure how far deposits are? | No: contents only. Reach is judged by eye from the diagram during the checkpoint (S16-27) |

Once agreed, these go in `docs/decisions.md` as **644** (life: the 1-in-20 target dropped, a review pinned; amends 620), **645** (deposits are on `Body` and saved; `SAVE_VERSION` 5), **646** (deposits during play only behind the developer setting, until sprint 17) and **647** (the element mix at stage 1). Decision 644 also adds an open question to `decisions.md`: _"Life's abundance and the rules behind it: is about 1 system in 10 right, and do `simple-life`, `oxygen-life` and `life-under-ice` and their conditions give the worlds we want?"_, to be settled before sprint 20 (where sampling a geyser can reveal life) or in sprint 23's balancing, whichever comes first.

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | The raw materials in `content/`, `Deposit` on `Body`, the new public types of `generation/systems/`, the save | |
| **A. Chemistry**, `generation/systems/` stage 1 | The element mix, and each body's chemistry | stages 1 and 2 as built |
| **B. Deposits**, `generation/systems/evolution/deposits/` | The past of each body, the rule engine, the rule tables, sizes and hidden numbers, the conversion | A, stage 6 as built |
| **C. Statistics**, `generation/systems/stats.ts`, `scripts/systems/` | Rows, shares, what is found together, life's numbers | `Deposit` |
| **D. Browser and inspector**, `app/ui/` | The browser's column, filters and detail; the inspector's Deposits section | `SystemRow`, `Body.deposits` |

C and D need only the interface, and can start from hand-made deposits. B needs A's `Chemistry`, but can begin with a fixed solar one.

## Interface

```ts
// foundation/content/materials.ts (new; imports nothing, as content must)
/** The 15 raw materials (decisions 612, 615), what deposits hold. Separate from `resources`,
 *  which are what ships carry today; milestone 3 joins them (S16-8). */
export const rawMaterials = {
  'water-ice':        { name: 'Water ice',          group: 'ices',         graded: false },
  'carbon-dioxide':   { name: 'Carbon dioxide',     group: 'ices',         graded: false },
  methane:            { name: 'Methane',            group: 'ices',         graded: false },
  ammonia:            { name: 'Ammonia',            group: 'ices',         graded: true  },
  nitrogen:           { name: 'Nitrogen',           group: 'ices',         graded: false },
  'carbonaceous-rock':{ name: 'Carbonaceous rock',  group: 'rock',         graded: false },
  'silicate-rock':    { name: 'Silicate rock',      group: 'rock',         graded: false },
  'iron-nickel':      { name: 'Iron-nickel',        group: 'rock',         graded: true  },
  'light-metal-ore':  { name: 'Light-metal ore',    group: 'rock',         graded: true  },
  'sulfide-ore':      { name: 'Sulfide ore',        group: 'concentrated', graded: true  },
  'rare-earth-ore':   { name: 'Rare-earth ore',     group: 'concentrated', graded: true  },
  'uranium-ore':      { name: 'Uranium ore',        group: 'concentrated', graded: true  },
  'platinum-ore':     { name: 'Platinum-group ore', group: 'concentrated', graded: true  },
  phosphate:          { name: 'Phosphate',          group: 'concentrated', graded: true  },
  salts:              { name: 'Salts',              group: 'concentrated', graded: false },
} as const satisfies Record<string, RawMaterial>;
export type RawMaterialId = keyof typeof rawMaterials;
export const RAW_MATERIAL_IDS: readonly RawMaterialId[];   // in the order above

/** What a deposit's hidden number measures, and its bands by grade (S16-12). The number is the
 *  mass share of the product in the ore: platinum group per tonne, rare earths, uranium, phosphorus,
 *  copper (sulfide), light metals, nitrogen (ammonia); the material's own share for the rest. */
export const DEPOSIT_BANDS: Record<RawMaterialId, {
  measures: string;                  // 'copper', 'platinum group'…, for the developer view
  bulk?: readonly [number, number];
  lean?: readonly [number, number];
  rich?: readonly [number, number];
}>;
```

```ts
// model/system/body.ts
export type DepositGrade = 'bulk' | 'lean' | 'rich';
/** Where on or in the body a deposit lies (S16-10). */
export type DepositSetting =
  | 'body'        // the whole small body is the ore: a metal asteroid, a comet's ice
  | 'crust'       // in the surface rock, regional
  | 'lava-plains' // in later lava plains (light metals, nickel sulfides)
  | 'crater'      // in or round a large impact crater
  | 'polar'       // in cold polar craters
  | 'subsoil'     // under the soil of a once-wet, now cold body
  | 'basin'       // in the beds of vanished seas and lakes
  | 'surface-ice' // frozen on the surface
  | 'atmosphere'  // as air
  | 'brine';      // in an ocean under ice

/** One deposit, as the generator placed it (S16-9). Plain data; never changes during play
 *  (decision 524): the economy will record what is mined, keyed by body. */
export interface Deposit {
  material: RawMaterialId;
  grade: DepositGrade;
  /** The hidden exact number behind the grade (decision 618): a mass share in (0, 1], inside the
   *  grade's band in `DEPOSIT_BANDS`. Surveys narrow it down (sprint 20). */
  concentration: number;
  /** Tonnes of ore within reach: a whole small body, or a regional estimate (S16-13). */
  tonnes: number;
  setting: DepositSetting;
  /** The deposit rule that placed it, e.g. 'rich-uranium' (S16-11). */
  rule: string;
}

interface BodyInput {
  …
  /** Generated bodies only; the real system has none (S16-9). Ordered as `RAW_MATERIAL_IDS`,
   *  then by grade (rich first), then size. */
  deposits?: Deposit[];
}
```

Validation (in `buildBodySystem`): a known material, a grade the material allows (bulk only where `DEPOSIT_BANDS` has a bulk band; lean and rich only where `graded`), a concentration in (0, 1] and a tonnage positive and finite.

```ts
// generation/systems/types.ts
export const GENERATOR_VERSION = 9;

/** System-wide element ratios against the Sun's (1 = solar), drawn in stage 1 (S16-3). */
export interface ElementMix {
  phosphorus: number;
  sulfur: number;
  /** C/O by number against the Sun's 0.55. */
  carbonToOxygen: number;
  /** Uranium and thorium together. */
  uranium: number;
}
interface StarFacts { …; elements: ElementMix }

/** A body's chemistry: the system's mix with its own scatter, and the make-up of its ices by
 *  where it formed (S16-4, S16-5). Pure, from stage 1, stage 2 and the body's formation. */
export interface Chemistry {
  elements: ElementMix;
  /** Shares of the body's `ices` ingredient (and of a comet's ice), adding up to 1. */
  ices: { water: number; carbonDioxide: number; ammonia: number; methane: number; nitrogen: number };
}

interface PlanetFacts     { …; deposits: Deposit[] }
interface MoonFacts       { …; deposits: Deposit[] }
interface SmallBodyFacts  { …; deposits: Deposit[] }
interface WorkingSystem   { …; deposits: Record<BodyId, Deposit[]> }   // private
```

```ts
// generation/systems/evolution/deposits/ (private to systems/)

/** What a deposit rule reads about one body: its fixed facts, its last values, its chemistry,
 *  and the facts of its past drawn from its log (S16-14). */
export interface DepositInput {
  id: BodyId;
  role: 'planet' | 'moon' | 'small-moon' | 'small-body';
  fixed: DepositFixed;          // mass, radius, area, ingredients, icy, group or origin, formedAt, formedTime, temperature today, tilt
  world?: WorldFacts;           // stepped bodies only
  chemistry: Chemistry;
  past: PastFacts;
}

/** A body's past, read from its last values and its stage 6 log (`pastOf`, S16-15). Each field
 *  that is true or set names the entry it came from, so a deposit can cite it. */
export interface PastFacts {
  melt: Melt;
  /** A full melt that froze over at least `SLOW_FREEZE_YEARS` (a magma ocean slowly frozen). */
  magmaOceanSlow: boolean;
  /** Years of volcanism in all. */
  volcanicYears: number;
  lavaPlains: boolean;
  /** Hot lavas early: volcanism while heat ≥ `HOT_LAVA_HEAT`. */
  hotLavas: boolean;
  everPlates: boolean;
  /** Years of liquid surface water; whether it dried up, and how. */
  wetYears: number;
  dried: 'no' | 'boiled' | 'froze' | 'lost';
  oceanUnderIce: boolean;
  oceanOnRock: boolean;
  /** Years of oxidising water. */
  oxidisingYears: number;
  life: 'none' | 'simple' | 'oxygen-making';          // the most it ever reached
  lifeUnderIce: boolean;
  impacts: { craterKm: number; time: number; hotWater: boolean }[];
  brokenCore: boolean;                                 // small bodies
  /** The log entries each fact rests on, by fact name: event ids and times. */
  basis: Partial<Record<keyof PastFacts, { event: string; time: number }[]>>;
}

/** One deposit rule: a row of the deposit rules' tables (S16-11). */
export interface DepositRule {
  id: string;
  material: RawMaterialId;
  /** Which bodies it is tried on. */
  applies: (input: DepositInput) => boolean;
  /** Its condition; a rule whose `when` fails draws nothing. */
  when: (input: DepositInput) => boolean;
  /** Chance it places the deposit: a number, or a function of the input (element ratios). */
  odds: number | ((input: DepositInput) => number);
  grade: DepositGrade | ((input: DepositInput, rng: Rng) => DepositGrade);
  setting: DepositSetting;
  /** Tonnes of ore within reach (S16-13). */
  tonnes: (input: DepositInput, rng: Rng) => number;
  /** A narrower band for the hidden number than the grade's, e.g. phosphate in brine. */
  band?: readonly [number, number];
  /** The facts of the past it rests on, for its basis (S16-16). */
  rests: readonly (keyof PastFacts)[];
}

export function placeDeposits(input: DepositInput, rules: readonly DepositRule[], stage: Rng): Deposit[];
export function depositStep(ws: WorkingSystem, stage: Rng, rules?: readonly DepositRule[]): WorkingSystem;
```

```ts
// generation/systems/stats.ts
interface SystemRow {
  …
  /** The best grade of each material anywhere in the system: 'none', 'lean', 'rich' or 'bulk'. */
  materials: Record<RawMaterialId, DepositGrade | 'none'>;
  /** Graded materials with a rich deposit somewhere. */
  rich: number;
  /** The most materials one body holds, and its name. */
  mostOnOneBody: { count: number; body: string };
  /** Bodies that ever had surface life, living or dead today; life under ice (hidden). */
  livedOnce: number;
  lifeUnderIce: number;
}
interface SystemStatistics {
  …
  /** For each pair of materials, the share of bodies holding one that also hold the other (S16-26). */
  together: Record<RawMaterialId, Record<RawMaterialId, number>>;
}
```

```ts
// gameplay/game/save.ts
export const SAVE_VERSION = 5;   // Body.deposits; version 4 saves are listed greyed, Delete only (as S15-4)
```

## Decisions made for this sprint

### Life

- **S16-1. No life tuning.** The user dropped decision 620's 1-in-20 target (decision 644): `simple-life`, `oxygen-life` and `life-under-ice` keep their odds and conditions. The sprint adds `livedOnce` and `lifeUnderIce` to the rows, and three shares to the report (life today, life ever, life under ice), so the pinned review has its numbers. `features.md` drops "Living worlds are to be rare, about 1 system in 20" for the measured share and a pointer to the open question; the deposit rules' line on the 1-in-20 target gets a note.
- **S16-2. Life's deposits come from its past, not its present.** Rules read `PastFacts.life`, the most life ever reached, so a dead world keeps the ores of its living past (the deposit rules' "a dead world can hold the ores of a living past").

### Chemistry

- **S16-3. The element mix at stage 1** (decision 647). `cloudStage` draws `elements` from `purposeRng(stage, 'gen-star', 'elements')`, so the star's existing draws, and every later stage, are unchanged. Each ratio is log-normal round the metallicity's influence: `ratio = metallicity^k × exp(normal(0, σ))`, clamped. Constants at the top of `cloud.ts`: `ELEMENT_SPREAD` (σ, about 0.3 for phosphorus and sulfur, 0.15 for C/O, 0.4 for uranium), `ELEMENT_METAL_POWER` (k: 1 for phosphorus, sulfur and uranium, 0.5 for C/O), `ELEMENT_LIMITS` (0.3 to 3; C/O 0.6 to 1.6 against the Sun's, so that no system turns to a carbon world). Mars's ten times Earth's phosphorus is a body's scatter, not the system's (S16-4).
- **S16-4. A body's chemistry is a pure function**, `chemistryOf(elements, iceLines, formedAt, scatter)` in `deposits/chemistry.ts`: the system's ratios times the body's own scatter, drawn from `purposeRng(stage6, body, 'chemistry')` (one normal per element, σ `BODY_SCATTER`, about 0.25, phosphorus 0.5). It is worked out when deposits are placed rather than carried on the working bodies through stages 3 to 5, because nothing before stage 6 reads it and so no draw or stage earlier changes. "Composition starts at stage 1 and is carried through" in the architecture still holds: the mix is drawn at stage 1, the ice lines at stage 2 and the place of formation at 3 to 5, and chemistry is fixed by them. A merged planet keeps the larger's formation, as its record already does. `architecture.md`'s line is reworded to say so.
- **S16-5. Ices by ice line.** A body's `ices` ingredient splits by the lines inside its formation distance, plus `ICE_MIXING` (10%) of the next one out (the deposit rules' "plus ~ 10% of the next one out"): carbon dioxide beyond its line, ammonia at `AMMONIA_SHARE` (about 1% of the ice) beyond its line, methane beyond the methane line, and nitrogen as `NITROGEN_SHARE` of the ammonia's and methane's (the deposit rules: nitrogen is scarce far out). Water is the rest. A high C/O moves ice from water to methane and carbon dioxide, by `CO_SHIFT`. The shares are for the deposit rules only: the five ingredients, and so every mass, radius and world, are unchanged.
- **S16-6. What the ratios move.** Phosphorus scales the odds of lean phosphate and the hidden number of every phosphate deposit; sulfur the odds of sulfide ore; uranium the hidden number of lean uranium and the odds of rich; C/O the carbon in carbonaceous rock and the odds of methane. Each through a named factor in its rule's file, capped so that no odds pass 0.95.

### Deposits

- **S16-7. Where it runs: the last step of stage 6.** `evolutionStage` ends with `depositStep`, after `presentDay` and the small bodies' pass, as the architecture's stage 6 says ("and, from sprint 16, places the deposits"). It reads the working system, draws only from its own streams, and changes nothing but `ws.deposits`. So generator 9's systems equal generator 8's in every other value, to the bit (`generate.test.ts` tests it); `GENERATOR_VERSION` still rises, because a `Body` gains `deposits`.
- **S16-8. Raw materials are content, apart from `resources`.** `content/materials.ts` holds the 15 and their bands. `resources` stays what ships carry (hydrogen, methane, oxygen, structural metals); milestone 3 joins the two when it adds refining. `model/system/` imports the IDs, as it may import `content/`.
- **S16-9. Deposits live on `Body`** (decision 645), as the system's true geology (decision 524: "a body's geology says what deposits it started with"). They are saved with the system, so `SAVE_VERSION` becomes 5. The summary's facts carry the same lists, for the rows. Sprint 17's knowledge layer decides what of them is known.
- **S16-10. Settings say what kind of geological setting holds a deposit, not where it is**, from a short list (`DepositSetting`), so that surveys (sprint 20) and surfaces (16d) have a place to point at. No coordinates yet: 16d places clues on the map, and milestone 3's landing sites give positions.
- **S16-11. Rules are typed tables**, as stage 6's are (decision 635): `deposits/rules/ices.ts`, `rock.ts` and `history.ts`, one row per row of the deposit rules, odds and bands as named constants at the top. Rule ids are kebab-case and unique (`polar-ice`, `rich-uranium`, `impact-sulfides`); a test checks that each row of the deposit rules' tables has one (by a list in the test).
- **S16-12. The hidden number.** Drawn log-uniformly inside the grade's band (or the rule's `band`), then scaled by the body's element ratio where S16-6 says so, and clamped to the band. Bands from the raw materials' table: platinum group rich 3 to 10 g/t (5 typical), lean 0.5 to 2 g/t; rare earths rich 3 to 8%, lean 0.05 to 0.2%; uranium rich 0.1 to 0.5%, lean 0.001 to 0.01%; phosphorus rich 6 to 15%, lean 1 to 5%, brine 0.003 to 0.07% (the rule's band); copper in sulfide rich 2 to 8%, lean 0.3 to 1.5%; light metals rich 9 to 15%, lean 4 to 8%; iron-nickel rich (a broken core) 85 to 95%, lean (metal grains) 5 to 20%; ammonia rich 3 to 10% of the ice, lean 0.5 to 1.5%. Bulk materials keep their share of the body (water ice, carbonaceous rock, silicate rock) or of the air.
- **S16-13. Sizes are tonnes, as estimates.** For a small body, the whole body times the material's share (a metal asteroid is its own ore). For a planet or moon, `regionalTonnes(input, rule)`: the body's surface area times a depth and a share of the area by setting (`SETTING_SHAPE` in `deposits/size.ts`: crust 30 m over 1 to 10% of the area for concentrated ores, 1 km over all of it for bulk rock; a basin 10 m over 0.1 to 1%; polar craters 5 m over 0.01 to 0.1%; a crater by its diameter; the air its whole column), drawn log-uniformly inside the range from the rule's stream. All placeholders, to tune at the checkpoint. The developer view shows a size class (`small`, `medium`, `large`, `huge`, by decades) beside the number.
- **S16-14. Who gets deposits.** Planets and moons with a surface (not `gaseous`, so no giants, no sub-Neptune under its envelope, no Hycean world under its hydrogen: nothing is in reach there); small moons and small bodies, all of them. Small moons below the major-body mass have no stage 6 state: they read as small bodies (`role: 'small-moon'`), primitive and unmelted unless their make-up is icy (a disk moon) or they are a giant impact's debris (melted, dry).
- **S16-15. The past from the log.** `pastOf(values, entries, fixed)` reads the last values and the body's stage 6 entries: `plates-began` for `everPlates`, `lava-plains`, `large-impact` with `craterKm` and `hotWater`, `simple-life` and `oxygen-life` for the most life reached, `oxidising-water` and `oxidising-by-life` with the water's end for the years of oxidising water, `melted-through` (small bodies) and the starting melt, `volcanicStart` and `volcanicEnd` for its years. A full melt is slowly frozen when the body's heat stayed above `VOLCANIC_HEAT` for `SLOW_FREEZE_YEARS` (about 100 Myr; the Moon's magma ocean took some tens to a hundred), which only bodies above a size reach.
- **S16-16. Every deposit can be traced.** A rule names the past facts it rests on (`rests`), and each fact keeps the entries it came from. The test over a thousand seeds checks that for every deposit, each fact its rule rests on is true and has an entry in the body's log, or is a starting fact (formation distance, melt at the start, make-up). The browser's and the inspector's lines show the rule and its basis.
- **S16-17. Streams.** A rule draws from `purposeRng(stage6, body, 'deposit/' + rule.id)`, made the first time its `when` holds: one number for the odds, then the grade, the hidden number and the size, in that order. So adding a rule moves no other's draws, and a body's deposits don't depend on any other body's.
- **S16-18. More than one deposit of a material** can sit on one body: lean phosphate in the crust and rich phosphate in an old sea's beds are two finds. The rows count a material once, at its best grade. A deposit is what one rule placed on one body: a kind of deposit in one setting (the body's nickel sulfides in its lava plains), not a single ore body. Individual sites, with sizes and places, come with landing in milestone 3. A rule that fires more than once (`impact-sulfides`, once per large crater) gives one deposit each time.
- **S16-19. Odds as the deposit rules give them**, with the ~ numbers as named constants. Where a rule says "always", it draws nothing for the odds. The checkpoint, and the distribution tests' first measurement (step 7), may move them; any change is listed under "As built".

### The rules, as tables

The tables below are what step 4 to 6 build. "Odds" are for a body that meets the condition.

**Ices and gases** (`rules/ices.ts`)

| Rule | Material | Applies, condition | Odds | Grade, setting |
| --- | --- | --- | --- | --- |
| `bulk-water-ice` | Water ice | Formed beyond the water line (an icy body or comet) | Always | bulk, body (small) or surface-ice |
| `polar-ice` | Water ice | `world.ice.polar` (stage 6's roll, S15-31) | Always (already rolled) | bulk, polar |
| `ground-ice` | Water ice | `world.ice.subsurface` on a rocky body | Always (already rolled) | bulk, subsoil |
| `co2-air` | Carbon dioxide | Rocky, volcanic in its past, keeps an atmosphere with CO2 | Always | bulk, atmosphere |
| `co2-ice` | Carbon dioxide | As above with cold poles, or icy with CO2 in its ices | Always | bulk, polar or surface-ice |
| `methane` | Methane | Large icy body, or methane in its ices (beyond the line) | ~70% × C/O | bulk, surface-ice |
| `lean-ammonia` | Ammonia | Ammonia in its ices | Always | lean, body or surface-ice |
| `brine-ammonia` | Ammonia | As above, with an ocean under ice now nearly frozen (`OCEAN_HEAT` margin) | ~40% | rich, brine |
| `nitrogen-air` | Nitrogen | Thick atmosphere (≥ `THICK_AIR`) with nitrogen, icy body | ~50% | bulk, atmosphere |
| `nitrogen-ice` | Nitrogen | Large (≥ `LARGE_ICY_RADIUS`), very cold (≤ `NITROGEN_FROST`) body | ~60% | bulk, surface-ice |

**Rock and metal** (`rules/rock.ts`)

| Rule | Material | Applies, condition | Odds | Grade, setting |
| --- | --- | --- | --- | --- |
| `silicate-rock` | Silicate rock | Any rocky surface | Always | bulk, crust or body |
| `carbonaceous-rock` | Carbonaceous rock | Small, formed late, near or beyond the water line, never melted | Always | bulk, body (carbon by C/O) |
| `metal-core` | Iron-nickel | A broken core | Always | rich, body |
| `metal-grains` | Iron-nickel | Unmelted stony small body | Always | lean, body |
| `highland-crust` | Light-metal ore | Full magma ocean, small or medium body (≤ `LIGHT_METAL_MAX_MASS`) | ~80% | lean, crust |
| `titanium-lava` | Light-metal ore | As above, with lava plains (S15-29's roll) | ~40% | rich, lava-plains |

**Concentrated by a body's history** (`rules/history.ts`)

| Rule | Material | Applies, condition | Odds | Grade, setting |
| --- | --- | --- | --- | --- |
| `nickel-sulfides` | Sulfide ore | Hot lavas | ~40% × sulfur | lean, lava-plains |
| `hydrothermal-sulfides` | Sulfide ore | Volcanism with water, on or under the surface | ~40% × sulfur | lean or rich (~25%), crust |
| `plate-sulfides` | Sulfide ore | Ever plate tectonics, with water | ~80% | rich, crust |
| `impact-sulfides` | Sulfide ore | A crater ≥ `IMPACT_ORE_CRATER_KM` (100 km) on a rocky body with a crust | ~15% each | lean or rich (~30%), crater |
| `core-platinum` | Platinum-group ore | Any iron-nickel body (a broken core) | Always | rich ~50%, else lean; body |
| `layered-platinum` | Platinum-group ore | A slowly frozen magma ocean on a large body (≥ `LAYERED_MASS`) | ~10% | rich, crust |
| `lean-rare-earths` | Rare-earth ore | A magma ocean slowly frozen | ~60% | lean, crust (huge) |
| `rich-rare-earths` | Rare-earth ore | Volcanism over `REE_VOLCANIC_YEARS` (2 Gyr), with CO2 in the air from it | ~20% | rich, crust |
| `lean-uranium` | Uranium ore | Wherever there is rare-earth ore | Always | lean, crust (by uranium) |
| `rich-uranium` | Uranium ore | Lean uranium or an evolved crust (ever plates), then oxidising water for `URANIUM_WATER_YEARS` | ~30% × uranium | rich, crust or basin |
| `volcanic-phosphate` | Phosphate | Volcanic crust | ~50% × phosphorus | lean, crust |
| `carbonatite-phosphate` | Phosphate | With rich rare-earth ore | ~60% | rich, crust |
| `brine-phosphate` | Phosphate | Ocean under ice on rock | ~70% | lean, brine (band 0.003–0.07%) |
| `life-phosphate` | Phosphate | Shallow seas with life, now or in the past | ~90% | rich, basin |
| `dry-basin-salts` | Salts | Seas or lakes that dried up | ~80% | bulk, basin |
| `brine-salts` | Salts | Ocean under ice, or a small body once warm and wet inside (partly melted, with water) | ~60% | bulk, brine or body |

Two rules need a fact the deposit rules leave open, settled here:

- **"Oxidising water" for rich uranium** is S15-26's `oxidising`, which life sets always and a wet planet gets at its roll; the rule needs it to have lasted `URANIUM_WATER_YEARS` (about 500 Myr). The "~10% of wet planets without life" is S15-26's odds already, so it isn't rolled twice.
- **"Shallow seas"** is surface water that once covered less than all of the ground (`water` under `OCEAN_WORLD_DEPTH` at some step with life): a body that was an ocean world throughout gets no `life-phosphate`.

### Statistics

- **S16-25. Rows and features.** `rowOf` adds `materials`, `rich`, `mostOnOneBody`, `livedOnce` and `lifeUnderIce` (S16-1). `FEATURES` gains one share per graded material for "a rich …" and one per material for "any …", plus "life ever" and "life under ice"; `NUMBERS` gains `rich` and `mostOnOneBody`. CSV gets one column per material (its best grade).
- **S16-26. What is found together**, in `aggregateRows`: over every body with deposits, the share of bodies holding material A that also hold B. To keep the rows plain, each row carries `bodyMaterials`, a bitmask of materials per body (15 bits); `together` comes from them. `reportText` prints it as a table of the five concentrated materials and iron-nickel and light metals (`npm run systems -- --together` prints all 15).

### The browser and the inspector

- **S16-27. Contents only.** No measure of distance or Δv (the user's choice).
- **S16-28. The browser's table** gains a **Materials** column: 15 small cells in the order of `RAW_MATERIAL_IDS`, grouped ices, rock, concentrated, each empty, a dot (lean or bulk) or filled (rich), with the materials named in its text alternative ("rich: sulfide, phosphate; lean: uranium; none: platinum"), sorted by `rich`. To fit 1 400 px it replaces nothing: the migration column gives up its width if it must (decided while building, against the smoke's width check).
- **S16-29. Filters:** "has rich" and "lacks" each with a material picker (one of each), and "life ever"; Reset clears them.
- **S16-30. The detail pane:** under each planet, moon and the five largest small bodies, a line per deposit ("Rich phosphate · basin · 4.1% P · 2.3 × 10⁹ t · life-phosphate (simple life 2.9 Gyr ago)"), and at the top a **Holds / Lacks** line for the system, and the body holding the most materials. The other small bodies' deposits fold under a "Small bodies' deposits" expander (count by material), as listing 40 of them would swamp the pane.
- **S16-31. The inspector** (decision 646): a Deposits section after History, only with the developer setting on and only for a body with `deposits`, closed at first. Words in the pure `panels/depositText.ts` (`depositLine`, `sizeClass`, `concentrationText` by what the band measures: g/t for platinum, % otherwise), shared with the browser's detail. Units: tonnes in the unit settings' style if they have one, else scientific notation.

## Files

| File | New or changed |
| --- | --- |
| `src/foundation/content/materials.ts` (+ test) | New: the 15, groups, `DEPOSIT_BANDS` |
| `src/model/system/body.ts` (+ test) | `Deposit`, `DepositGrade`, `DepositSetting`, `Body.deposits`, validation |
| `src/gameplay/game/save.ts` (+ test) | `SAVE_VERSION` 5, a deposits round trip |
| `src/generation/systems/types.ts` | `ElementMix`, `Chemistry`, facts' `deposits`, `ws.deposits`, `GENERATOR_VERSION` 9 |
| `src/generation/systems/cloud.ts` (+ test) | The element mix (S16-3) |
| `src/generation/systems/evolution/deposits/chemistry.ts` (+ test) | `chemistryOf`, `drawScatter`, `iceMix` (S16-4, S16-5) |
| `…/deposits/past.ts` (+ test) | `pastOf`, `PastFacts` (S16-15) |
| `…/deposits/rule.ts` | `DepositRule`, `DepositInput` |
| `…/deposits/size.ts` (+ test) | `regionalTonnes`, `bodyTonnes`, `SETTING_SHAPE`, `hiddenNumber` (S16-12, S16-13) |
| `…/deposits/place.ts` (+ test) | `placeDeposits`, `depositStep`, inputs for each role (S16-14, S16-17) |
| `…/deposits/rules/{ices,rock,history,index}.ts` (+ `rules.test.ts`) | The tables, `DEPOSIT_RULES`, `ruleLabel` |
| `src/generation/systems/evolution/evolve.ts` | Calls `depositStep` last |
| `src/generation/systems/convert.ts` (+ test) | Deposits onto `Body` and facts |
| `src/generation/systems/depositAnalogues.test.ts` | New: the solar system test (step 6) |
| `src/generation/systems/seeds.test.ts` | Distribution and spread checks (step 7) |
| `src/generation/systems/generate.test.ts` | Generator 8 equality; recorded deposits for three seeds |
| `src/generation/systems/stats.ts` (+ test, perf) | Rows, features, `together` |
| `scripts/systems/report.mjs` | `--together`; columns |
| `src/app/ui/panels/depositText.ts` (+ test), `DepositSection.tsx`, `BodyInspector.tsx` | The inspector's section |
| `src/app/ui/systems/{systemText,SystemTable,SystemBrowser,SystemDetail}.ts(x)` (+ tests) | Column, filters, detail |
| `test/smoke/systems.mjs`, `generated.mjs` | The column, a filter, the detail's lines; the inspector's section with the setting on |
| `planning/notes/checkpoint-16.md` | New: the checkpoint's write-up |
| Docs | `features.md`, `architecture.md` (generation pipeline, layout), `interface.md` (browser, inspector), `decisions.md` (644 to 647, the open question), `deposit-rules.md` (the life note; rules as built), `milestone-2-sprints.md` (as built), CLAUDE.md files of `content/`, `system/`, `systems/`, `ui/`, and the root's status |

## Steps

1. **Interface.** `content/materials.ts`, `Deposit` and validation, `SAVE_VERSION` 5 with the old-version listing, the new types and `GENERATOR_VERSION` 9, empty `deposits` through the conversion. Tests: validation, a save round trip with deposits, a version 4 save greyed.
2. **The element mix and chemistry.** Stage 1's draw on its own stream, `chemistryOf` and the ice split. Tests: generator 8's star and every later value equal for a thousand seeds; the ratios' spreads; ice shares against hand-made distances (inside the water line, between the lines, beyond methane).
3. **The past and the engine.** `pastOf` from hand-made logs; `placeDeposits` with a test rule table; `depositStep` over every role; streams (adding a rule leaves another's deposits the same). With `DEPOSIT_RULES` empty, every generated system equals generator 8's but for empty lists.
4. **Ices, gases, rock and metal** (the first two tables), with their sizes and hidden numbers. Small bodies and small moons get their deposits here.
5. **Concentrated deposits** (the third table).
6. **The solar system test** (`depositAnalogues.test.ts`): sprint 15's hand-made Moon, Earth and Mars, with new Enceladus, Titan, Triton and Pluto, and hand-made metallic and carbonaceous asteroids, against the deposit rules' table (see Tests).
7. **Measure and tune.** `npm run systems` over 1 000 and 5 000 seeds: each material's share of systems, rich shares, the most on one body, `together`. Compare with the expectations under "Done when", move ~ odds where a share is far out, then pin the shares in `seeds.test.ts` with margins.
8. **Statistics and the report.** Rows, features, `together`, life's three shares, CSV. `npm run perf` stays within budget.
9. **The browser and the inspector.** Column, filters, detail, the Deposits section; smoke tests.
10. **Docs**, as listed under Files.
11. **The checkpoint, together with you.** See below.

## The checkpoint

With the browser and the report built, we look through many systems together and ask which would be good to play. It replaces the difficulty rating for now (decision 606).

- **Before:** I prepare a sample. A table over seed-1 to seed-300 from the browser, and 20 systems picked to cover the spread: each star type, rich and poor in materials, with and without giants, belts and life, the system with the most on one body and the one with the least.
- **Together:** for each of the 20, open it in the browser (and a few on the map), and note in a line: what would draw a player there, what is missing, and whether it looks dull, unfair or interesting. Then the patterns across them.
- **After:** `planning/notes/checkpoint-16.md`: the sample, the verdicts, the patterns ("good systems tend to…", "dull ones are…"), what the generator lacks, and proposed changes, each marked as a change to the rules (in this sprint or a new one), to 16b or 16c (generated surfaces, since renamed 16d), or to sprints 17 to 23. Changes to the sprint list are proposed to you, not made.

## Tests

- **Content:** every material has a name, a group and bands that fit its `graded` flag; bands lie in (0, 1] and lean's top is under rich's bottom.
- **Model:** validation refuses an unknown material, a grade the material doesn't have, a concentration outside (0, 1] and a tonnage that isn't positive and finite.
- **Chemistry:** the mix's spreads and limits over many seeds; a body's chemistry is the same for the same seed; the ice shares at hand-made distances; nothing in stages 1 to 5 changes (generator 8 equality, below).
- **Past:** `pastOf` on hand-made logs: plates ever begun though stopped since; life reached then ended; years of oxidising water; a slowly frozen magma ocean against a quick one; impacts with hot water.
- **Rules alone** (`rules.test.ts`): each rule on a hand-made input that meets its condition and one that just misses it; rules with odds 1 draw nothing for them; streams: removing one rule leaves another's deposits unchanged; every row of the deposit rules' tables has a rule (by list).
- **Generator 8 equality** (`generate.test.ts`): for a thousand seeds, a system made with the deposit step and one made without it are deep-equal once `deposits` are removed. The recorded seeds gain their deposits (three seeds), updated only on purpose.
- **The solar system test** (`depositAnalogues.test.ts`), 200 streams each:

  | Body | Must have | Must not have |
  | --- | --- | --- |
  | Moon | Light metals (≥ 70% of runs), lean rare earths with lean uranium (≥ 50%), polar ice (≥ 50%) | Rich uranium, salts (0 runs) |
  | Earth | Rich phosphate (≥ 70%), rich sulfides (≥ 70%), salts (≥ 70%); rich uranium and rich rare earths in some runs (≥ 10%) | Exposed iron-nickel (0) |
  | Mars | Salts (≥ 70%), lean phosphate (≥ 40%), ground ice (≥ 70%); nickel sulfides in some runs | Rich sulfides from plates, light-metal crust (0) |
  | Metallic asteroid | Iron-nickel (all), platinum (all; rich in 35 to 65%) | Water ice, salts (0) |
  | Carbonaceous asteroid | Carbonaceous rock (all); salts in some runs | Any rich metal ore (0) |
  | Enceladus | Water ice (all), salts (≥ 50%), lean phosphate in brine (≥ 50%) | Metal ores (0) |
  | Titan | Water ice and methane (≥ 60%), nitrogen (≥ 40%) | Metal ores (0) |
  | Triton, Pluto | Water ice (all), nitrogen ice and methane (≥ 50%) | Metal ores (0) |

  "Metal ores" are iron-nickel, light metals, sulfides, platinum, rare earths and uranium. The shares come from the rules' odds; if a body misses because its starting state is off, the test's hand-made body is fixed, not the rule.
- **Over a thousand seeds** (`seeds.test.ts`, from its `stats`): every material in at least one system, and every graded material rich in at least 1% of systems; no body holds all 15, and none holds rich grades of all five concentrated materials (sulfide, rare earths, uranium, platinum, phosphate); every deposit's rule and basis traceable (S16-16); no gaseous body has deposits; every small body has at least one; validation passes. Shares pinned after step 7, with margins wide enough not to break on noise (as sprint 15's mixes are).
- **Statistics:** `rowOf` on a hand-made summary; `together` on hand-made masks; the report's and CSV's new columns.
- **UI:** `depositText` (lines, size classes, units by what is measured); the column's text alternative; the filters; the inspector's section only with the setting on; the detail's expander.
- **Smoke:** `systems.mjs` reads the column, uses the "has rich" filter and sees deposits in the detail; `generated.mjs` turns the setting on and finds the Deposits section.
- **Performance:** `npm run perf`'s 500 rows stay under 2.5 ms each (1.95 at the end of sprint 15).

## Done when

- Every material turns up somewhere across many seeds (a thousand), and every graded one is rich somewhere.
- No system has everything on one body: no body holds all 15, nor rich grades of all five concentrated materials.
- The solar system test passes, and the distribution tests pin each material's share.
- Every deposit can be traced to a rule and to the lines of its body's history it rests on.
- Apart from the new `deposits` and the element mix, generator 9's systems equal generator 8's.
- The browser shows what each system holds and lacks, and what is found together, for a few hundred seeds without freezing; the inspector shows deposits with the developer setting on.
- Life's three shares are in the report, and decisions 644 to 647 and the open question on life are logged.
- The checkpoint is written up in `planning/notes/checkpoint-16.md`.
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass; `npm run perf` within budget.

## Risks

- **Everything everywhere, or nothing anywhere.** Many rules are "always" or odds over 50%, and the bulk materials are nearly universal. The rows count bulk and graded apart, and the checkpoint looks at the rich grades, which are what make a system worth exploring. If rich ores turn out too common or too rare, step 7 tunes the odds rather than adding conditions.
- **Planets with surfaces are fewer than they seem.** Sub-Neptunes keep their envelopes in many systems, and giants hold nothing in reach, so some systems may have few bodies with deposits beyond their small bodies. The checkpoint will show whether that is a dull system or an interesting one (asteroids as the prize).
- **Sizes are guesses.** Tonnes within reach mean little until extraction (milestone 3); the risk is only that numbers shown in the developer view mislead. They are marked as estimates.
- **The browser's width.** A 15-cell column must fit beside the detail pane at 1 400 px (S14-37's check). If it doesn't, the column shrinks to the five concentrated materials, with the rest in the detail.
- **The past from the log** depends on stage 6 logging what deposits need. Where a fact isn't logged (e.g. the most life reached, if it ended), `pastOf` reads it from the entries' `changes`; if a fact can't be read at all, stage 6 gains a log entry, which changes no value and so keeps generator 8 equality apart from the history.

## As built

### Deviations from the plan

- **More metal asteroids** (decision 648, approved by the user in step 7): a tenth of belt bodies come from the dry inner disk, and a partly melted, not icy, body breaks to a bare core at 0.5 (was a full melt at 0.2). Broken cores 22 → 928 in 1 000 systems; rich platinum now mostly from asteroids. Only small bodies changed.
- **Rules tuned or widened:** hydrothermal sulfides lean only; layered platinum needs an evolved crust; carbonaceous rock also on partly melted icy small bodies (step 6); dry-basin salts also on still-wet worlds with land (step 5); `co2-ice` split in two (`co2-ices` for icy bodies); methane and ammonia need formation beyond their line; carbonaceous rock's hidden number is its carbon.
- **The engine:** a rule's stream is forked by its id (labels can't hold '/'); rules may repeat (`each`) and read earlier rules' deposits (`reads`); hot lavas and the slow freeze come from `heatAt`, as heat isn't logged; shallow seas are an upper bound from today's or the starting water.
- **Statistics:** `summary.hidden` carries `lifeEnded`, for life that died out.
- **The browser:** the Materials column is one SVG a row, not 15 cells (scroll speed); the migration column shrank to 56 px ("Migr.") and the diagram's least width to 160 px; the key under the table explains the cells (step 10). Deposit lines name the rule, not the history it rests on (a `Body` has no basis).
- **Ices need a cold surface today** (found at the checkpoint, seed-8): the ice rules check today's mean surface temperature against a limit per ice, airless (water 165 K, ammonia 100, CO2 80, methane 60, nitrogen 50) or under thick air (273, 240, 195, 112, 77 K). Methane fell from 95.8% to 81.7% of systems.
- **Life rolls at 50%** (decision 649, at the user's request at the checkpoint; amends 644): surface life in 24.9% of systems today, 27.5% ever, life under ice in 36%. Rich phosphate 18.9% → 28.3%, rich uranium 2.0% → 3.5%.
- **The checkpoint** didn't judge difficulty; it found the systems varied in structure but their bodies alike, and added sprint 16c, body-level diversity, before generated surfaces, now 16d (decision 650). See [checkpoint-16.md](notes/checkpoint-16.md).

### Step notes

- **Step 1 (interface).** As planned. Bulk-only materials have a bulk band of 0.01 to 1 (1e-4 to 1 for the gases and carbon dioxide); phosphate in brine keeps its band on the rule, not in `DEPOSIT_BANDS`; giants carry an empty list, so every planet has the same shape; validation also checks the setting is known and the rule isn't empty.
- **Step 2 (element mix and chemistry).** As planned; generator 8's systems are unchanged but for `summary.star.elements` (1 000 seeds hashed before and after). Over 1 000 seeds (5th / median / 95th percentile): phosphorus 0.39 / 1.01 / 2.58, sulfur 0.41 / 1.00 / 2.45, C/O 0.64 / 1.00 / 1.55, uranium 0.35 / 1.01 / 2.86 (4 to 7% clamped). Values the plan left open: `CARBON_DIOXIDE_SHARE` 0.15 and `METHANE_SHARE` 0.1 of the ice beyond their lines, `NITROGEN_SHARE` 0.1, `CO_SHIFT` 2 (applied as (C/O)²), loosely from comet ices. The ice split uses the body's own C/O after its scatter; a body's ratios aren't clamped after the scatter. `starFor` takes the mix as an optional last argument (solar by default).
- **Step 3 (the past and the engine).** Built in `evolution/deposits/` (`rule.ts`, `past.ts`, `size.ts`, `place.ts`, `rules/index.ts` empty), run last in `evolutionStage`, whose fifth argument is the table or `null` to skip it. Deviations: a rule's stream is `fork(purposeRng(stage, body, 'deposit'), rule.id)`, as labels can't hold '/'; a repeating rule has `each(input)` returning instances, each forking the rule's stream by its key, and `tonnes` sees the instance (a crater's size); `DepositRule` gained `scale` (S16-12's element factor) and a `setting` that may be a function; `DepositInput` gained `values`. Heat isn't logged, so hot lavas and the slow freeze use `heatAt`, which repeats the heat process's law (a test pins it to stage 6's last value); stage 6 is unchanged. Placeholders: `HOT_LAVA_HEAT` 1.5 (Earth and Mars have hot lavas, the Moon not), `SLOW_FREEZE_YEARS` 10⁸, `SETTING_SHAPE` for subsoil, surface ice and brine. Small moons melt by origin only (impact fully, icy partly). `dried` is 'boiled' after a runaway, 'froze' if the water is ice today, else 'lost'. Over 200 seeds, a busy test table against the step skipped gives deep-equal systems without deposits. The step costs about 0.2 ms a row; `npm run perf`'s 3 ms budget for 500 rows already failed on this machine before the step (3.2 to 3.8 ms), so it is a machine matter, not this step's.
- **Step 4 (ices, gases, rock and metal).** `rules/ices.ts` (the ten rules, with `co2-ice` split: `co2-ice` for a volcanic CO2 world's cold poles, `co2-ices` for icy bodies with CO2 in their ices, since a rule has one `rests` list), `rules/rock.ts` (six), helpers in `rules/facts.ts`. Values chosen: `THICK_AIR` 0.5 bar, `LARGE_ICY_RADIUS` 1 000 km, `NITROGEN_FROST` 50 K, `COLD_POLES` 230 K, `BRINE_MARGIN` 3 × `OCEAN_HEAT`, `NEAR_WATER_LINE` 0.8 of the water line, `LIGHT_METAL_MAX_MASS` 0.06 M⊕ (Mercury and the Moon, not Mars). Methane's odds 0.7 × C/O, at most 0.95. Deviations: carbonaceous rock's hidden number is its carbon (1 to 8%, Bennu about 4.5%, scaled by C/O), not its share of the body, so that S16-6 has a number to move (its `measures` is 'carbon'); methane and ammonia need the body to have formed beyond their line, not just the 10% mixing, which would put ammonia on every icy body; "formed late" for carbonaceous rock reads as never melted; `DepositFixed` carries the ice lines, and a `band` may be a function (a bulk share used exactly). Over seed-1 to seed-1000: water ice, CO2, ammonia (rich in 23.8%) and carbonaceous rock in every system, methane 95.8%, silicate rock 96.1%, nitrogen 66.8%, iron-nickel 36.3% (rich 1.7%: only 22 broken cores, from sprint 15's odds), light-metal ore 28.4% (rich 11.7%); 48 722 of 52 007 bodies hold deposits, every small body among them; validation passes.
- **Step 5 (concentrated deposits).** `rules/history.ts`, the sixteen rules. A rule that depends on another deposit names it in `reads`, and `when(input, placed)` sees only those rules' deposits; a read rule must come earlier in the table (the engine throws otherwise); streams are unchanged. Stage 6 doesn't log the water at each step, so `PastFacts.shallowSeas` uses today's water if liquid or ice, else the starting water (an upper bound: water shrinks only as steam). Sulfur scales only nickel and hydrothermal sulfides' odds, as the table marks. `rich-uranium` cites only `oxidisingYears` (its "or ever plates" route isn't cited); `brine-salts` and `lean-uranium` cite nothing (lean uranium rests on the rare-earth deposit it reads). `dry-basin-salts` also fires on a still-wet world whose seas leave land, or Earth would have no salts. Crustal ores need a rocky surface. Placeholders: `LAYERED_MASS` 0.1 M⊕, lean rare earths over 5 to 20% of the surface, salts 5 to 50%, a small body's salts 2%. Over seed-1 to seed-1000 (any / rich): sulfide 83.6 / 44.2%, rare earths 86.4 / 17.7%, uranium 86.5 / 2.0%, platinum 25.2 / 24.5%, phosphate 89.4 / 18.9%, salts 99.1% (bulk). The most materials on one body is 8; none holds all 15, nor rich grades of all five. 99.99% of cited facts trace to the log or a starting fact (one slowly frozen magma ocean melted from the start has no entry). Rich platinum is mostly in planets' crust (`layered-platinum`, 273 deposits, against 22 broken cores), and salts are nearly everywhere through `brine-salts` on partly melted icy small bodies (8 344 deposits): both for step 7.
- **Step 6 (the solar system test).** `depositAnalogues.test.ts`, 200 runs a body, every threshold met (shares at the top of the file): Moon light metals 0.86, lean rare earths with uranium 0.58, polar ice 0.59; Earth (runs that reached oxygen-making life, "a living world with oxygen") rich phosphate 0.93, rich sulfides 0.84, salts 0.82, rich uranium 0.30, rich rare earths 0.18; Mars salts 0.80, lean phosphate 0.49, ground ice 0.77, nickel sulfides 0.41; metallic asteroid platinum always (rich 0.48); carbonaceous asteroid salts 0.54; Enceladus salts 0.60, brine phosphate 0.70; Titan methane 0.71, nitrogen 0.48; Triton and Pluto nitrogen ice about 0.6, methane about 0.7; every "must not" at 0. `place.ts` exports `steppedInput` and `smallBodyInput`, which `depositInputs` uses too; Earth, Mars and the Moon moved to `testBodies.ts`. Changes: carbonaceous rock also forms on an icy small body that melted only partly (its ice, not its rock, as water-altered carbonaceous meteorites), or no carbonaceous asteroid could have salts; `MIN_WATER_ICE` 0.25 keeps a high C/O from taking all of a body's ice. Hand-made choices: Mars has about 50 m of water, not 500 m (stage 6 keeps it frozen, and an ice cover hides the rock from the rock rules); Titan starts with its air by hand (stage 6 makes air only from melted or volcanic rock, so generated Titans never get thick nitrogen air: for the checkpoint); the metallic asteroid starts broken.
- **Step 7 (measure and tune).** Measured over seed-1 to seed-1000 and seed-1 to seed-5000 with a throwaway script. **More metal asteroids** (approved by the user): only 12% of belt bodies are dry (most belts lie beyond the water line, and an icy body never melts through), and those sit in about a fifth of belt systems, so no tuning of melt, formation times or odds alone could give one metal asteroid per belt system. Two changes, small bodies only: `INNER_ORIGIN_SHARE` 10% of belt bodies are first-generation planetesimals of the dry inner disk scattered out into the belt (as iron meteorites' parent bodies were, Bottke et al. 2006), formed at 0.3 to 0.7 water lines by 1 Myr (stage 5, logged `scattered-out`; four draws after each body's own, so other bodies are unchanged); and a broken core needs only an iron core (melted at least partly, not icy: the deposit rules' cores from ~10 km) at `BROKEN_CORE_CHANCE` 0.5 (was full melt at 0.2). Broken cores: 22 → 928 in 1 000 systems (0.03 → 1.27 per belt system; 0.09% → 3.9% of belt bodies; a metal asteroid in 56% of belt systems). Every value but small bodies', their deposits and the asteroid and dwarf-planet counts is unchanged over 1 000 seeds (hashed before and after); `generate.test.ts`'s equality test and recorded seeds needed no change. **Hydrothermal sulfides** lean only (was rich 25%): rich sulfide 44.2 → 42.2% of systems. **Layered platinum** fired on every rocky planet over `LAYERED_MASS` (2 990 bodies qualified: all had a slowly frozen magma ocean); it now needs an evolved crust (plates ever, with volcanism): 273 → 35 deposits. Rich platinum by source: asteroids 492 deposits, planets 35 (rich platinum from an asteroid in 28.2% of systems, from a planet in 3.5%). No ~ odds moved: rich uranium is the rarest graded share (2.0%, 2.3% over 5 000), salts are in 99% (`brine-salts` 7 923 deposits on wet small bodies, `dry-basin-salts` 564), both for the checkpoint. Over 5 000 seeds, 2 bodies (seed-1181 gen-p7, seed-3649 gen-p5, Earth-like plate worlds with layered platinum) hold rich grades of all five concentrated materials; none in the pinned thousand. Pinned in `seeds.test.ts` (seed-0 to seed-999): `MATERIAL_SHARES` and the checks of "Tests".
- **Step 8 (statistics and the report).** As planned. `materials` orders rich > lean > bulk > none (a material has lean and rich bands or a bulk band, never both); ties for `mostOnOneBody` go to the first body (planets, moons, small bodies). The summary had nothing for life that died out, so `summary.hidden` entries also carry `lifeEnded`, and bodies whose surface life ended are listed there (no generated value changed). `lifeUnderIce` counts life under ice today. CSV adds the 15 materials, `livedOnce`, `lifeUnderIce` and `rich`; the report's label column is 26 wide. Over seed-1 to seed-1000: surface life today 11.1% of systems, ever 12.2%, under ice 4.6%; 1.9 rich materials a system on average (at most 7); the most on one body a median of 6 (at most 8); 96% of bodies with platinum hold iron-nickel, and rare earths and uranium always go together. A row costs about 0.05 ms more.
- **Step 9 (the browser and the inspector).** `panels/depositText.ts` and `panels/DepositList.tsx`, shared by the inspector's Deposits section (developer setting on, closed at first, with a count) and the browser's detail (Holds / Lacks / Most, deposit lines under each planet, moon and the five largest small bodies, a "Small bodies' deposits" expander with counts). The Materials column is one small SVG a row (15 HTML cells took the scroll check's median to 33 ms), with its text alternative, sorted by `rich`. Filters: Has rich (the ten graded materials), Lacks (all 15), Life ever. To fit 1 400 px the migration column went from 88 to 56 px ("Migr.": None, Chain, Hot, Tack, the full name as a tooltip) and the diagram's least width from 180 to 160 px; a smoke check (5b) tests the width. Size classes: small under 10¹¹ t, medium to 10¹⁴, large to 10¹⁷, huge above (deposits run 10⁷ to 10¹⁹ t). Tonnes in scientific notation, two figures (mass has no unit setting). Lines show the rule in words, its id as a tooltip, not the history it rests on (a `Body` doesn't carry the basis). The rule-label test reads rule ids from the generator's source, as `historyText.test.ts` does. Smoke: `generated` and `sidebar` pass; `systems` passes but for its scroll-timing check, which already failed on this machine (SwiftShader) before the step: median 17 to 22 ms before, 21 to 24 ms after, against 16.
- **Step 10 (docs).** `decisions.md` 644 to 648 and open question 13 (life), `features.md`, `architecture.md`, `interface.md`, `deposit-rules.md`, `milestone-2-sprints.md` and the root `CLAUDE.md`. Decision 648 (metal asteroids) was added to the four the plan listed. The browser's key gained a line for the Materials cells (`MaterialsLegend` in `SystemTable.tsx`).
- **Step 11 (the checkpoint).** The sample of 21 systems from seed-1 to seed-300, listed body by body in `notes/checkpoint-16-sample.md`, and the user's verdicts in `notes/checkpoint-16.md`. Two fixes followed: ice deposits need a surface cold enough today (`iceStays`, `iceLimit` in `rules/ices.ts`; a `seeds.test.ts` check), and the three life rolls became 50% (decision 649); `MATERIAL_SHARES` and the life bands were re-pinned, and `GENERATOR_VERSION` stays 9, which already covers sprint 16. Cirindei's hot icy planets now hold nothing, as the rock rules skip icy bodies: for 16c.
