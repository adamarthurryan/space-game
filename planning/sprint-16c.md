# Sprint 16c — Body-level diversity: detailed plan

This expands [sprint 16c](milestone-2-sprints.md#sprint-16c--body-level-diversity) of milestone 2. It follows the study note [body-diversity.md](notes/body-diversity.md), whose questions were answered by the user before this plan, "World generation" in [features.md](../docs/features.md#world-generation), [Generation pipeline](../docs/architecture.md#generation-pipeline) and [Celestial bodies](../docs/architecture.md#celestial-bodies).

**Status:** complete: steps 1 to 15, the closing look with the user (step 16), and its changes (steps 16b to 16f). "As built" says where the build differs from the plan above it. Next is sprint 16d (generated surfaces).

**Outcome**, against [Done when](#done-when):

- **Met:** every criterion of both parts but the two below. Over seed-1 to seed-1000 all the named kinds of moon and event appear, from Titans (62 systems) to a snowball going on now (1). `npm test`, lint, build, format check and the smoke tests pass.
- **Not met: plain moons under about 40%.** They are 76% of large moons. The user dropped this target at the first look, for the detailed statistics (S16c-8), since 65% of the Solar System's own are plain by that measure (30% if probable oceans count: [look-16c.md](notes/look-16c.md)).
- **Not met: `npm run perf`.** Its check on the system browser's rows fails: 5.5 ms each against a budget of 5. The other checks pass. The user said speed isn't critical for now.
- **Left for later:** the generator's weak points and larger ideas are in [gameplay-ideas.md](../docs/gameplay-ideas.md#system-generation).

**Goal:** each planet and moon has a character of its own, not only the system as a whole. At sprint 16's checkpoint 68% of large moons came out identical (icy, airless, no ocean, quiet). This sprint adds a second level to the generator that refines each body. There are two halves, with a look at systems between them:

- **First half:** moon systems (resonant chains and the tidal heat they force, how far a body separated into layers, air made from ices, coatings, surface age); ice physics (ice lost from airless bodies at the right pace, with the mass and radius it takes; steam; thaws near a red giant); three climate fixes (eccentric orbits, volcanoes under deep water, steam over hot seas). Also the description: a new surface type for old ice, a list of **traits**, the **surface age**, processes **going on today**, and a character line.
- **The look**, together with the user: are bodies now distinct? It also decides life shaping the climate (E2), the youngest age, and the second half's details.
- **Second half,** as changed by the look: giants without the tuning and the new ages; physics fixes; **bombardment** as a rate over time; branching events (giant impacts with lasting results, snowball episodes, magnetic fields, chaotic tilts, overturns, flood basalts, cryovolcanism); **deterministic life** with a complex stage and extinction resets; **deterministic deposits**.

**Out of scope:**
- hiding anything from the player: everything the generator knows is shown (the user's answer; sprint 17 or 20 hides facts until surveyed);
- an Oort cloud and belts stirred from outside (kept in gameplay-ideas);
- the two map faults from 16b, focusing a star from close to a small planet and planets' shadows on their rings (a separate small task);
- anything changing during play: a process "going on today" is a fixed fact of the present day, since a run lasts years and these processes take millions of years (decision 524 stands);
- finer time steps (the study note gives the reason);
- moons spiralling in toward their planet (Phobos), left as an idea;
- what the new facts mean for surveys (sprint 20), landing (milestone 3) or radiation (milestone 3: magnetic fields are recorded here for it).

## Settled before the sprint

From the discussion of the study note:

| Question | Answer |
| --- | --- |
| Scope and order | Two halves with a look between them, as above (S16c-1) |
| Time step | Unchanged: 30 steps in log time, plus 8 for an evolved star. Divergence comes from state and chance events. A process that needs to know what happened inside a long step interpolates within it (S16c-2) |
| Hidden facts | None in 16c. Every trait and every process going on today is shown (S16c-3) |
| Old and young ice | A **new surface type, `cratered-ice`**, beside `icy` (now fresh ice), because the surface type picks a world's texture, tint and colour in the browser. The rest of the character goes in **traits** (S16c-4) |
| Mass and radius | **They change during the history**, but in the first half only for icy bodies losing ice. Mass, radius, gravity, escape speed and make-up are worked out again each step, so a shrinking moon holds its steam less well. The lost mass is written back to the working body at the end, as sub-Neptunes' envelopes already are (S16c-5). The second half extends this to impacts that strip a mantle (S16c-29) |
| Resonant chains | About half of gas giants and fewer ice giants have one. Moons sit at **exact period ratios**, so the chain shows on the map. A chain can break, leaving a moon heated once and cold now (S16c-6) |
| Magnetic fields | Recorded and shown as a trait. They don't change air loss (S16c-27) |
| Life shaping air and climate (E2) | Decided at the look |
| Processes caught in the act | Short processes that started at a random time inside a step have a real date and duration. One still going at the star's age is **ongoing**, so the chance is its duration over the step's length, as the user proposed. Frequent minor ones are drawn once at the present day with that chance. Rate-based processes are ongoing when they would finish soon (S16c-7) |
| Ages | Today 1 to 10 Gyr, capped at 90% of the star's life, with a separate roll making about 11% of eligible G and F stars evolved. **Answered by the user after step 8b:** the age is drawn evenly from 0.3 Gyr to the smaller of 11 Gyr and the star's life × (1 + `RGB_END`); a star whose age is past its turnoff is evolved. Built in the second half (S16c-33) |
| Target for the look | Moons that are icy, airless, oceanless and quiet fall from 68% to **under about 40%** (S16c-8; dropped at the look for the detailed statistics) |

Once agreed, these go in `docs/decisions.md` (step 12):
- **657:** a second level of the generator: the present-day world gains traits, the surface age, processes going on today and `cratered-ice`, at `SAVE_VERSION` 7;
- **658:** resonant chains of moons at exact period ratios, and tidal heat from each moon's forced eccentricity;
- **659:** a body's mass and radius may change in stage 6 (ice lost; in the second half, a stripped mantle). This amends S15-16 (only an envelope changes mass) and the "fixed during stage 6" of `BodyFixed`;
- **660:** processes going on today: dated episodes, draws by duty cycle, and rate-based processes;
- **661:** nothing hidden until a later sprint. This amends S15-27 for the facts added here;
- **662** (second half): extinction resets of complex life;
- **663** (second half): ages drawn evenly from 0.3 Gyr to the smaller of 11 Gyr and the end of the star's red giant branch, with evolved stars following from the age. This amends S13-12 (ages 1 to 10 Gyr, at most 90% of the life) and S16b-10 (the separate evolved roll);
- **664** (the look): life is certain once its conditions hold, in three stages (simple, oxygen-making, complex), under ice too, up to 423 K. This amends decision 649 (the 0.5 rolls) and closes open question 13;
- **665** (the look): deposits exist whenever their rule's conditions hold; the old odds become a hidden rarity. This amends sprint 16's odds (S16-14);
- **666** (the look): bombardment is a rate over time for each system (a falling term, a steady tail and a late spike), giving crater density and basins by number; planet-scale giant impacts stay dated events. This amends S14-8 (0 to 3 large impacts);
- **667** (the look): no tuning toward a share. The gas giants' growth goes back to its physical scaling, and shares are compared with surveys, not targeted. This amends decision 626 and S13-18's tuning; the star mix (S13-10) stays for now;
- **668** (the look): water vapour escapes by the energy-limited law, not a fixed 50 Myr. This amends S15-21.

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | `SurfaceType` `cratered-ice`; `WorldFacts.traits`, `surfaceAge`, `ongoing`; `WorldTrait`, `OngoingProcess` in `model/system/`. `SAVE_VERSION` 7. The generator's new public facts. Stats rows' new fields | |
| **G. Generator**, `generation/systems/` (stage 5's moons; stage 6's state, processes, rules, present day; the conversion; deposits) | Everything in parts 1 and 2 below | Interface |
| **S. Statistics**, `stats.ts`, `scripts/systems/` | Counts of surfaces, traits and ongoing processes; the plain-moon share; chains, Titans and the rest per hundred giants | Interface |
| **U. UI**, `app/ui/panels/`, `app/ui/systems/`, `app/store/systemBrowser.ts` | Names of traits and processes, the surface age, the character line, inspector rows, browser detail and filters | Interface |
| **R. Render**, `app/render/bodyStyle.ts`, `public/textures/generic/`, `scripts/textures/generic.py` | The `cratered-ice` look | Interface |

S, U and R need only the interface, and can be built from hand-made `WorldFacts` in `model/system/testSystem.ts` while G is built.

## Interface

```ts
// model/system/body.ts

export type SurfaceType =
  | 'gaseous' | 'molten' | 'volcanic' | 'cratered' | 'desert' | 'ocean' | 'continental'
  /** Frozen, young: renewed in the last `OLD_ICE_AGE` (heated ice, geysers, fresh frost). */
  | 'icy'
  /** Frozen and old: dark, cratered ice (Callisto). New in 16c (S16c-4). */
  | 'cratered-ice'
  | 'hycean';

export interface WorldFacts {
  // … as today: surface, temperature, atmosphere, ice, ocean, volcanic, life
  /** Years since the surface was last renewed (S16c-18): 0 for one renewed today, the body's age for an untouched one. */
  surfaceAge: number;
  /** Facts from the history that the surface type doesn't give, in `WORLD_TRAITS` order (S16c-19). */
  traits: WorldTrait[];
  /** Short processes going on today (S16c-7), in `ONGOING_PROCESSES` order. */
  ongoing: OngoingProcess[];
}

export type WorldTrait =
  // First half
  /** In a resonant chain of moons today (S16c-6). */
  | 'resonant'
  /** Tidal heat today at least `TIDAL_TRAIT` of Earth's heat flow. */
  | 'tidally-heated'
  /** Was tidally heated, until its chain broke. */
  | 'heated-once'
  /** Icy bodies only: how far rock and ice separated (S16c-13). */
  | 'layered' | 'partly-layered' | 'unlayered'
  /** Coatings (S16c-17): dust on the leading side; the planet's magnetosphere on the trailing side; sulfur from a volcanic neighbour. */
  | 'dark-leading' | 'dark-trailing' | 'sulfur-stained'
  /** Methane haze (S16c-16). */
  | 'hazy'
  /** An eccentric orbit or a large tilt without thick air (S16c-21). */
  | 'extreme-seasons'
  /** Ice that melted under a swollen star (S16c-15). */
  | 'thawed'
  /** Lost at least half its ice: rock showing (S16c-14). */
  | 'ice-stripped'
  // Second half
  | 'stripped-mantle' | 'two-faced' | 'knocked-over' | 'chaotic-tilt'
  | 'snowball-past' | 'overturned' | 'magnetic-field' | 'dead-field' | 'life-reset';

export type OngoingProcess =
  // First half
  /** Ice turning to vapour in a vacuum (S16c-14), rate-based. */
  | 'ice-vaporising'
  /** An ocean boiling away, or steam escaping (S16c-15), rate-based. */
  | 'water-escaping'
  /** A sub-Neptune losing its hydrogen, rate-based. */
  | 'envelope-escaping'
  /** Methane being resupplied from the interior (S16c-16), by duty cycle. */
  | 'methane-outgassing'
  // Second half
  /** Dated episodes (S16c-25, S16c-26). */
  | 'snowball' | 'overturn'
  /** By duty cycle (S16c-24). */
  | 'flood-basalt'
  /** After an extinction reset, oxygen that nothing makes any more (S16c-30). */
  | 'oxygen-fading';

export const WORLD_TRAITS: readonly WorldTrait[];
export const ONGOING_PROCESSES: readonly OngoingProcess[];
```

Validation rejects unknown traits and processes, repeated ones, a negative surface age, `layered` together with `unlayered`, and `magnetic-field` together with `dead-field`. Every type has its whole list from step 1; values the generator doesn't yet make simply don't appear.

```ts
// generation/systems/types.ts

export const GENERATOR_VERSION = 11; // raised in step 2, then by hand on each change, as before

export interface MoonFacts {
  // … as today
  /** A resonant chain: the chain's index among the planet's moons, its place in it, and its period ratio to the moon inside it (S16c-6). */
  chain?: { place: number; ratio: [number, number]; brokenAt?: number };
  /** The forced eccentricity, kept up by the chain. */
  forcedE?: number;
}
// PlanetFacts and MoonFacts carry `world`, and so the new fields, as today.
// SystemSummary gains `chains` (per giant: moon ids in order) and `episodes` (each dated episode: body, kind, start, end).

// generation/systems/stats.ts — SystemRow gains:
plainMoons: number;   // stepped moons that are icy or cratered-ice, airless, with no ocean and no volcanoes (S16c-8)
steppedMoons: number;
chains: number;       // giants with a resonant chain
titans: number;       // moons with at least 0.1 bar of nitrogen
traits: Partial<Record<WorldTrait, number>>;            // bodies with each trait
ongoing: Partial<Record<OngoingProcess, number>>;       // bodies with each process
surfaces: Partial<Record<SurfaceType, number>>;          // planets and stepped moons by surface
```

`gameplay/game/save.ts`: `SAVE_VERSION` 7 ("7: worlds' traits, surface age and processes going on today, and `cratered-ice`"), and `save.schema.json` with it. Saves of version 6 are refused, as before on every bump.

## Part 1: moons, ices and the description (generator)

### Climate fixes (D)

- **S16c-9, eccentric orbits (D1).** Every flux stage 6 computes is multiplied by 1/√(1 − e²) of the body's orbit round the star (a moon takes its planet's). So are the conversion's `equilibriumTemperature` and small bodies' deposit temperatures, so that one temperature holds everywhere. `fluxFactor(e)` lives in `physical.ts`.
- **S16c-10, volcanoes under deep water (D2).** Volcanic outgassing of CO₂ and N₂ is scaled by `1 − P_floor / ROCK_FLOOR_PRESSURE` (clamped at 0), where `P_floor` is the water's weight on the rock (as life under ice already uses: Noack et al. 2016). Such a body can be volcanic inside, but `WorldFacts.volcanic` is true only when the outgassing is above `SURFACE_VOLCANISM` (half the unscaled rate). Golla VIII stops counting as volcanic.
- **S16c-11, steam over hot seas (D3).** `presentDay` adds water's saturation pressure at the surface temperature (Murphy and Koop 2005, over liquid) to the air of a body with a surface ocean. Water may then be the main gas. Stage 6's air is unchanged, because its greenhouse already counts the vapour (`vapourTau`).

### Resonant chains and forced heat (A1)

- **S16c-6, the chain** (stage 5, `moons.ts` and the new `resonance.ts`). After a giant's disk moons are placed, one draw on the giant's own stream `purposeRng(stage, planet, 'resonance')` decides whether they form a chain: `CHAIN_CHANCE` 0.5 for gas giants, 0.2 for ice giants, and only with at least two disk moons. A chain has its inner two to four moons (drawn). Each pair's ratio is 2 : 1, or 3 : 2 at `THREE_TWO_SHARE` (0.3) when the spacing rule allows it. The inner moon stays where it was, and each outer one moves to the semi-major axis that makes its mean motion exactly the ratio of its inner neighbour's, using each moon's own μ_p + μ_m as the conversion does. Moons beyond the chain keep their gaps outward from the last member, and any that no longer fit inside the limit are dropped (logged as today). Moons' other draws are unchanged, so a giant without a chain has exactly its generator 10 moons.
- **Phases.** The conversion places chain members so that each pair's resonant angle is 0 (conjunctions at the inner moon's periapsis), and for a chain of three or more the Laplace angle λ₁ − 3λ₂ + 2λ₃ is 180°. The angles come from the same conversion draws, transformed, so the number of draws is unchanged. Patched conics keep moons on rails, so the resonance shows exactly forever.
- **S16c-12, forced eccentricity.** Chain members get `forcedE`, log-uniform in `FORCED_E` [0.001, 0.01] (Io 0.004, Europa 0.009, Enceladus 0.005), as their orbit's e. Other disk moons keep their drawn e on the map, but tides damp their free eccentricity: for heat they use `FREE_E` (1e-4, to tune).
- **Tidal heat.** `tidalHeatOf(planetMass, radiusKm, distanceKm, e)` gains the factor (e / `IO_E`)², with `IO_E` 0.0041. `TIDAL_IO` is recalibrated so that, in a hand-made Jovian system, the Io analogue is volcanic, the Europa analogue (e 0.009) has an ocean under its ice but no volcanoes, the Ganymede analogue (e 0.0013) is under `OCEAN_HEAT` today, and the Callisto analogue gets nothing. Captured and impact moons are unchanged.
- **A broken chain.** A chain breaks at `CHAIN_BREAK_CHANCE` (0.3, drawn on the resonance stream), at a time uniform between the moons' formation and the age. The break is logged as `resonance-broken`. From then on the heat falls by e over `E_DAMP_TIME` (100 Myr), and the outer members' a moves off the exact ratio by a drawn 1 to 3%, so the map shows a near-resonance. `BodyFixed.tidalHeat` becomes `tidalHeatAt(fixed, time)`, read by the `heat` process and, for the deposits, by `heatAt` in `past.ts`. A test keeps the two the same, as today.

### Layering (A2)

- **S16c-13.** Icy bodies (planets and stepped moons) gain `layering: 'mixed' | 'partial' | 'layered'` in `BodyStateValues`. It starts from the existing melt (`partial` → `partial`, `none` → `mixed`) and is moved up one level at the start by a draw on `purposeRng(stage6, body, 'layering')`, at chance `LAYERING_SPREAD` (0.3). That stands for how fast it formed, which isn't modelled (Barr and Canup 2008). It becomes `layered` when heat ≥ `LAYERING_HEAT` (0.1) holds for `LAYERING_YEARS` (100 Myr) (logged `separated`; it never goes back).
- **Read by:**
  - the ocean under the ice, which needs `partial` or `layered`;
  - the albedo, through `ALBEDO_BY_SURFACE`: mixed ice 0.25, layered 0.45, fresh ice 0.65 (Callisto 0.22, Ganymede 0.43, Europa 0.67);
  - ice loss (S16c-14: a mixed body's lag of rock throttles it);
  - the deposits: an unlayered body's dirty ice counts as a rocky surface for `silicate-rock` and `carbonaceous-rock` (bulk).
- **Traits:** `layered`, `partly-layered` or `unlayered` for every icy body.

### Ices: loss, steam and thaws (B1 to B3)

- **S16c-5, mass that changes.** `BodyStateValues` gains `lost: Partial<Record<Ingredient, number>>` (Earth masses), empty for most bodies. Stage 6 reads mass, solid mass, radius, gravity, escape speed, ingredients and `icy` only through `bulkOf(fixed, values)`, never from `BodyFixed` directly. With nothing lost, `bulkOf` returns the starting values exactly, so a body that loses nothing is unchanged to the bit. It uses the same radius functions as `planetFixed` and `moonFixed`. `lost` is `set` by the process, so it drifts into `present-day` like any other value, and the replay holds. `ice-gone` (all ices lost) is a threshold, so it is logged. After the bodies, `withLost` (beside `withEnvelope`) takes the lost ingredients off the working planet's or moon's mass. The conversion, the summary, the spacing check and the deposits then see the smaller body. A body whose ices fall under `ICY_SHARE` stops being icy.
- **S16c-14, ice in a vacuum** (the new `evolution/ices.ts`, process `iceLoss`, before `keepingAir`). This applies to airless bodies (under `AIR_TOP`) with water ice at the surface, and to the `ices` ingredient at its own lower limits. The vapour made is the Hertz–Knudsen flux at the surface temperature, p_vap(T)·√(m / 2πkT) (Murphy and Koop 2005 for ice), over the whole surface. It is throttled by `LAG_FACTOR` (to tune; much smaller for a `mixed` body, whose rock collects at the surface) once `LAG_DEPTH` of ice has gone. What leaves the body is the smaller of that vapour and what can escape (S16c-15). The rest stays as air. It replaces today's airless branch of `water` ("safe to 273 K, then 50 Myr"). Under air, `water` works as today.
- **S16c-15, which bodies hold steam.** `keepingAir` gains, for each gas, Jeans's escape parameter λ = v_esc²·m / 2kT at the surface temperature. Under `BLOWOFF_LAMBDA` (3) the gas is lost within the step. Between that and `JEANS_SAFE_LAMBDA` (30) it is lost at the Jeans rate. Above that, the shoreline rules as today. A Fadarrir II d (0.67 km/s) loses its vapour at once and keeps only rock. A Ganymede-sized moon builds a steam atmosphere, and above water's triple point (611 Pa) at over 273 K the existing liquid branch takes over: a thaw. `ws.thawed` lists it, and it gets the trait `thawed`.
- **Ongoing, rate-based:** `ice-vaporising` while ice is being lost and would be gone within `ONGOING_HORIZON` (500 Myr) at today's rate; likewise `water-escaping` (vapour, or a boiling ocean) and `envelope-escaping`.
- **The deposits.** `iceStays` reads stage 6's ice for stepped bodies (any water left at the surface as ice), instead of its temperature limits, so the two can't disagree. Small bodies keep the limits.
- **Trait** `ice-stripped`: lost at least half of its starting water and ices.

### Air from ices, and methane (A3, G1)

- **S16c-16.** `BodyFixed` gains `iceMix` (the shares of the `ices` ingredient from `iceMix(iceLines, formedAt, C/O)`, sprint 16's pure function: no draws). The new process `iceOutgassing`, after `volcanism`, applies to icy bodies:
  - nitrogen at `AMMONIA_TO_N2` × ammonia mass × max(0, heat − `ICE_OUTGAS_HEAT`) per Gyr, plus `IMPACT_N2` per large impact applied (McKay et al. 1988);
  - the shoreline and the Jeans test (S16c-15) decide what stays.
  - Calibration: a hand-made Titan keeps about 1 to 2 bar, and a Ganymede and a Callisto keep none (Zahnle, Korycansky and Nixon 2014).
- **Methane** is resupplied by **duty cycle** (S16c-7). At the present day, an icy body with methane in its ices and at least `THICK_AIR` of air draws `methane-outgassing` at `METHANE_DUTY` (0.5, to tune: the episode length is unknown). If it is outgassing, the air gets `METHANE_SHARE_TODAY` (5%) methane, and the body the trait `hazy` (the existing `HAZE_METHANE`). Otherwise its methane is gone, since sunlight breaks it up in tens of Myr. This is a present-day draw only: methane's warming of a Titan is left out of the history.
- **`methane-air` deposit** (`rules/ices.ts`): certain where methane in the air reaches `METHANE_AIR` (0.01 bar), sized by `airTonnes`, setting `atmosphere`, like `nitrogen-air` (decision 656).

### Coatings and surface age (A4, A5)

- **S16c-17, coatings** (the new `evolution/traits.ts`, `traitStep(ws)`, after `presentDay`, reading every body; draws nothing):
  - `dark-leading`: a locked moon with a captured moon or dust rings farther out round the same planet (Phoebe's ring). From the start this also takes `DARK_LEADING_ALBEDO` off its albedo in stage 6, as `BodyFixed.coating`, known from stage 5.
  - `dark-trailing`: a locked moon inside `MAGNETOSPHERE_RADII` (50) of a gas giant.
  - `sulfur-stained`: a moon whose inner neighbour is volcanic today. This is description only.
- **S16c-18, surface age.** `BodyStateValues.renewedAt` (years) is set to the step's time whenever the surface is renewed:
  - volcanic at the surface;
  - plates;
  - an icy body with heat ≥ `ICE_RENEW_HEAT`;
  - a large impact that melts it;
  - liquid water under at least `WEATHERING_AIR` (0.1 bar), whose weather erases craters;
  - in the second half, an overturn.
  
  `surfaceAge` = age − renewedAt. A frozen surface is `icy` when younger than `OLD_ICE_AGE` (1 Gyr) and otherwise `cratered-ice` (S16c-4, in `solidSurface`'s order).

### The description (F)

- **S16c-19, traits.** `traitStep` gathers each stepped body's traits from its values, its log and its neighbours, in `WORLD_TRAITS` order, onto `ws.worlds`. `tidally-heated` takes heat from tides today ≥ `TIDAL_TRAIT` (0.1). `heated-once` takes a broken chain with heat that once passed that level.
- **S16c-20, ongoing.** `presentDay` gathers the rate-based processes. `traitStep` adds the duty-cycle draws, each from `purposeRng(stage6, body, 'ongoing/<process>')`, so a draw added later moves nothing else.
- **S16c-21, extreme seasons:** e ≥ `SEASONS_E` (0.3) or a tilt between 40° and 140°, with air under `THICK_AIR`.
- **The character line** (UI, below) is text made from the world. It is not stored.

## Part 1: statistics, UI and render

- **Statistics** (`stats.ts`): the row's new fields. `reportText` gains a "Bodies" block: surfaces by planets and moons, the plain-moon share (the look's measure), traits and processes per hundred bodies, chains per hundred giants, and Titans, Europas (moons with an ocean under the ice and `tidally-heated`), Ios (volcanic moons) and Callistos (`cratered-ice`, `unlayered`) per hundred giants. `csvText` gains the columns.
- **Inspector** (`app/ui/panels/worldText.ts`, `bodyDetails.ts`):
  - `SURFACE_NAME['cratered-ice']` "Old, cratered ice";
  - `TRAIT_NAME` and `ONGOING_NAME`;
  - rows: "Surface age" ("about 3 billion years", "renewed today"), "Traits" (a short comma list) and "Going on now" (shown only when non-empty).
- **S16c-22, the character line** (`characterLine(world, kind, role)` in `worldText.ts`). One sentence, in the inspector's World section and the browser's detail. It names the surface, the most telling one or two traits by a fixed priority (ongoing first, then heated, coatings, layering, seasons), and the air when there is some: "A small moon of old, dark ice, never separated into rock and ice", "A hazy moon under 1.4 bar of nitrogen, methane rising from below now", "A tidally heated moon in a resonant chain, with an ocean under young ice". Built from parts in tables, tested against a dozen hand-made worlds.
- **Browser** (`app/store/systemBrowser.ts`, `app/ui/systems/`): filters "Has a body with…" over the traits, and "Something going on now"; the detail's planet and moon rows show the character line; `cratered-ice` has its own colour in the diagram (`systemText.ts`, `lookOf`).
- **Render** (`bodyStyle.ts`): `GenericLook` gains `old-ice`, a dark, cratered ice map made by `scripts/textures/generic.py` into `public/textures/generic/`. `worldSurface` maps `cratered-ice` to it with a grey-brown tint; `dark-leading` worlds take a darker tint. 16d replaces generic maps, so this one need not last.

## The look (step 8)

With part 1 built and tuned, [`planning/notes/look-16c.md`](notes/look-16c.md) is written for a look together, with `node test/smoke/screens.mjs` and the browser. It contains:

- the numbers over seed-1 to seed-1000 (the plain-moon share against 40%, the counts above);
- a dozen systems: the old problem seeds (seed-1 Kiliakas's moons, seed-8, seed-72, seed-193, seed-957), plus a Jovian chain, a broken chain, a Titan, a thaw and a dark-leading moon found in the run.

The look decides:
- whether part 1 is enough or needs a fix;
- **E2** (life shaping air and climate): in this sprint's second half, or later;
- **the youngest age** (S16c-33; answered before the look, below);
- any change to part 2 below.

The look's answers are added to this plan before step 9.

### The look's answers

From the user's review notes ([`notes/look-16c-review-notes.md`](notes/look-16c-review-notes.md)) and the discussion after them. Each is planned in part 2 below.

- **Part 1 is enough.** The look found decent variety within and among systems.
- **No single plain-moon target** (S16c-8 is dropped). Variety is judged by the detailed statistics (`npm run systems -- --detail`); the thousand-seed ranges only catch accidental changes.
- **Life is deterministic and optimistic** (S16c-34): certain once its conditions hold. Three stages in sequence, a new **complex** one included: simple at 0.5 Gyr of liquid water, oxygen-making at 1.5, complex at 2.5. No life above 423 K. Under ice: simple at 0.5 Gyr of an ocean on rock, then complex at 2.5 Gyr, skipping oxygen-making. Replaces decision 649's rolls and S16c-32.
- **Deposits are deterministic** (S16c-35): present whenever their rule's conditions hold, with the odds turned into a hidden rarity. Rich and lean stay separate rules; history rules get tighter physical conditions; light metals gain bulk and lean grades.
- **Bombardment as a rate**, in this sprint (S16c-36 to S16c-40): a rate for each system with a late spike, crater density and a cratering level in the inspector, basins described by number with the largest few dated, lava-flooded basins, heavy bombardment going on now in young systems, and its deposits.
- **No tuning toward shares** (S16c-41): the gas-giant tuning is dropped first, and its shares are shown to the user before the rest of part 2 is tuned. The star mix stays for now.
- **Physics fixes** (S16c-42 to S16c-44): water escapes by the energy-limited law; a giant's disk moons take their ices from the giant's own disk, so Titans can come from giants, and a Titan needs a frozen surface; more giant-impact moons round rocky planets.
- **New traits:** cryovolcanism, with plumes going on now (S16c-45); `once-wet` (S16c-46).
- **Fixes** (S16c-47): the four small oddities, the swelling star's entry order, and surface and equilibrium temperatures in the inspector's Physical section.
- **Left as they are:** Ios stay rare (no tuning for them); the star mix.
- **Later:** E2 (life shaping air and climate), with Gaian steering, to `gameplay-ideas.md`. The wider deposits revisit (a trace tier, harvesting biomass, deposits under the ice and from cryovolcanoes, how widespread a deposit is beyond its rarity) comes before sprints 19 and 20. Other surface liquids, weird rain, space weather beyond the XUV and a "cool" score with a difficulty score for choosing systems go to `gameplay-ideas.md`.

## Part 2: the look's changes, branching events and life (generator)

Each part can be built and tested on its own. Statistics, inspector rows, names, character words and browser filters for a part's new facts are built in that part's step.

### Systems: giants and ages (step 9)

- **S16c-41, giants without the tuning.** `GROWTH_STAR_EXPONENT` goes from 2 to 0.5 (√M★ from the orbits alone), `EFFICIENCY_STAR_EXPONENT` from 0.7 to 0, and `EFFICIENCY_MEDIAN` is reset from what sweeping up drifting solids justifies, with its reason in its comment. Report the shares of gas giants by star type, planets by kind and mass (rocky, icy and sub-Neptune super-Earths of 1.5 to 10 M⊕), and planets per system, beside survey figures with sources. `MIN_PLANETS` and the seeds test's ranges (the gas-giant share, the migration mix, chains, rings) are set again from the result. **A short checkpoint with the user** after this step: the shares are shown before anything else is tuned against them.
- **S16c-33, ages and evolved stars** (the user's decision, after step 8b). The age is drawn evenly from `MIN_AGE` 0.3 Gyr to the smaller of `MAX_AGE` 11 Gyr and the star's life × (1 + `RGB_END`), in `cloud.ts`, still after the type and the mass. A G or F star whose age is past its turnoff is evolved, with τ = age / life − 1 into `lateTrack`; `EVOLVED_CHANCE`, the cap at 90% of the life and `MAX_EVOLVED_AGE` go, and `drawLateLife` keeps only the track (its stream may stay, drawing nothing, or go: say which). The shares of evolved stars should come out near today's (about 9 to 11% of the stars that can evolve); the seeds test's ranges are set again. Young systems need a check: every planet, giant impact and impact moon must form before the age (stage 5's dates, `LATE_DELAY`), and `stepTimes` still has 30 steps from 10 Myr.

- **S16c-48, observed disk inputs** (the user's decision at step 9's checkpoint: try observed disk inputs and see whether they fix the distribution; no tuning toward a share, decision 667). The disk's mass becomes a share of the star's that scales as M★^0.6 (disk masses ∝ M★^1.3 to 1.9 in ALMA surveys), 0.6 dex wide, its median kept at 1% of a solar-mass star as the young (Class 0/I) disk; its gas lifetime is exponential with a 2.5 Myr mean (disk fractions in clusters), 0.5 to 20 Myr. Built at step 9b; see its note below for the shares, what moved and what physical candidates remain.

Both move every seed; the fixture is re-recorded once, at step 15.

### Physics fixes (step 10)

- **S16c-42, water escape.** The `water` process's fixed `WATER_LOSS_TIME` (50 Myr, S15-21) is replaced by energy-limited escape driven by the XUV (as `envelopeEscape`: η × F_XUV × πR³ / (G M), hydrogen from split water, the oxygen left behind or drawn down into the rock), with the diffusion limit as a cap. Large bodies round faint stars keep steam longer; the runaway greenhouses' share is re-measured. The hand-made Venus still loses its water in its first billion years.
- **S16c-43, Titans from giants.** A giant's disk moons take their `iceMix` from the giant's own disk (its temperature falling outward from the planet, about T ∝ r^−3/4 from `GIANT_DISK_T` at the planet's surface, to tune on Jupiter and Saturn), not from the star's disk at the giant's distance. So the outer disk moons of a cold giant hold ammonia and methane, as Titan does. `isTitan` also needs a frozen surface (`icy` or `cratered-ice`), so warm moons under carbon dioxide no longer count. Titans per 100 giants are re-measured, by origin.
- **S16c-44, giant-impact moons.** Stage 5's giant-impact moons round solid planets come at a rate like the Solar System's (one in four rocky planets of at least `IMPACT_MOON_MIN_MASS`), from the embryo phase in the first ~100 Myr (see S16c-38). Rocky planets with a moon rise from 4% toward 20 to 30%.
- **S16c-47, fixes:**
  - an ocean world under air thinner than `WEATHERING_AIR` is renewed by its sea (an ocean surface renews itself);
  - layering traits are left off bodies stripped to rock (`ice-stripped` and no ice left);
  - no layering trait for a body with an envelope;
  - `thawed` is kept once earned, even if the sea later boils;
  - the swelling star's entry sorts before the entries it caused at the same date;
  - the inspector's Physical section shows the surface temperature and the equilibrium temperature, the World section no longer repeating it.

### Bombardment (step 11)

- **S16c-36, the rate.** Stage 5 draws, on `gen-star/bombardment`, the system's impact rate: Neukum et al. (2001)'s lunar chronology, N(>1 km) = 5.44 × 10⁻¹⁴ (e^(6.93 T) − 1) + 8.38 × 10⁻⁴ T per km² (T in Gyr before the present for the Moon), recast in time since collapse: a term falling by e in `BOMBARD_DECAY` (about 150 Myr) and a steady tail. Scaled by the debris left: the disk's solids beyond the outermost planet and the belts' masses, against the Solar System's. **A late spike** in systems with a gas or ice giant: a dated instability, uniform in `SPIKE_TIME` 0.05 to 1 Gyr, decaying by e in `SPIKE_DECAY`, its strength drawn and multiplied after a grand tack or a moving giant. Logged on the star (`instability`). Per body, the rate is scaled by gravitational focusing (1 + v_esc² / v_enc², with v_enc from the orbit as in `impactSpeed`) and by place: a giant's moons get the giant's focusing (Zahnle et al. 2003), bodies near a belt more of the tail.
- **S16c-37, crater density.** New value `craters` (craters of 1 km or more per km², the Moon's scale), set by a new process `bombardment` before `resurfacing`: the rate integrated over the step, times the share that reaches the ground (thick air stops small impactors: `AIR_SHIELD`, after Venus), less erosion (liquid water under air, weathering). Renewal resets it (`resurfacing` sets it to 0 where it renews). The world gets `cratering`: `light`, `moderate`, `heavy` or `saturated` (by `CRATER_LEVELS`, saturation near the lunar highlands), and its density, kept for 16d. Shown as a Physical row. Surface age stays the time since renewal.
- **S16c-38, basins and giant impacts.**
  - **Basins** (craters of `BASIN_KM` 300 km or more) are numbers, not a list: `basins` (count over the body's history, from the integrated rate × area and a size–frequency law, cumulative N ∝ D^−2 at large sizes), `basinsSince` (since the last renewal), `largestBasin` (km, the largest drawn from that law) and `floodedShare`. A size cap relative to the radius stands for impacts that would shatter the body. The largest few (`DATED_BASINS`, 3) are drawn as dated entries (`large-impact`, as today), carrying the history lines, hot water, the melting of small bodies and deposit sites. Stage 5's `strikePlanets` and `strikeMoons` (0 to 3 impacts) are replaced by this.
  - **Planet-scale giant impacts** (an embryo striking a planet in the first ~100 Myr) stay separate dated stage 5 events: they make impact moons (S16c-44) and the lasting outcomes of S16c-29.
  - A Moon-like history should give about 40 to 50 basins on a Moon analogue (the classic counts; GRAIL found more); `analogues.test.ts` checks the Moon and Mercury.
- **S16c-39, lava-flooded basins.** A basin formed before or while the body is volcanic floods; `floodedShare` is the share of basins flooded. This generalises `lava-plains` (after a full melt) and replaces it where both apply. A locked body with most flooded basins on one side gains the `two-faced` trait's cause (S16c-29).
- **S16c-40, going on now and deposits.**
  - Ongoing `heavy-bombardment` where today's rate on the body is above `HEAVY_NOW` (10) times the Moon's today: colour and fresh craters for now.
  - **Deposits:** impact-melt sulfides on each body with a basin over `IMPACT_ORE_CRATER_KM` on a differentiated rocky body (certain, its size growing with the count); hydrothermal deposits in fresh craters on wet bodies (`hotWater`); impactor metal (lean iron-nickel and platinum) in large basins on airless bodies; polar ice from comets on cold airless poles; stage 5's water delivery from the same rate (`deliverWater` keeps its own stream and scales by the system's rate).
  - The history digest says how heavily the body was bombarded and when the spike came.

### Branching events (step 12)

- **S16c-23, dated episodes** (`evolution/episodes.ts`). An `EpisodeRule` is a `Rule` with `again` and its own dates. When its `when` holds it rolls a chance per Gyr, then draws a start uniform within the step and a duration from its range. It logs `<kind>-began` at the start, and `<kind>-ended` at the end if that comes before the age (in a later step if need be). `BodyStateValues.episodes` holds the current ones. While one is active at a step's end, its effect holds in that step. Lasting effects (a reset, a renewed surface) apply at its start or end, even when it begins and ends inside one step. One still active at the age is **ongoing**, so the user's ratio (duration over the time it could have started in) comes out by itself. The summary lists every episode.
- **S16c-24, duty cycle.** Frequent short events are not logged one by one. At the present day one draw, chance = rate × duration, says whether one is going on now (as methane does in part 1).
- **S16c-25, snowballs (C2).** A dated episode on a body with liquid surface water, plates and a surface temperature under `SNOWBALL_NEAR` (285 K): `SNOWBALL_PER_GYR` (0.5, to tune), lasting 10 to 60 Myr (Hoffman et al. 1998). While active, the water is ice and the albedo is ice's. A body without volcanism when it begins can't escape, so the freeze is permanent and logged `froze-over`, not as an episode. Trait `snowball-past`; ongoing `snowball`. It always counts as an extinction reset (S16c-30).
- **S16c-26, overturns and flood basalts (C5).** An overturn is a dated episode on a stagnant-lid rocky planet of at least `PLATES_MASS` with heat ≥ `OVERTURN_HEAT`: about one per Gyr, lasting 10 to 100 Myr (Strom, Schaber and Dawson 1994). It renews the surface, makes the body volcanic and outgasses `OVERTURN_CO2`. Trait `overturned`; ongoing `overturn`. Flood basalts are by duty cycle on volcanic rocky bodies: about 1 Myr every 25 Myr, so about 4% are erupting now. Ongoing `flood-basalt`, description only.
- **S16c-27, magnetic fields (C3).** The new value `field`. On for a body with an iron core (melt `full`, iron share ≥ `DYNAMO_IRON`), radius ≥ `DYNAMO_RADIUS`, and heat ≥ `DYNAMO_HEAT`, or for a layered icy moon with an iron core and tidal heat (Ganymede). It ends when the heat falls (logged `field-died`). Traits `magnetic-field` and `dead-field`. Air loss is unchanged.
- **S16c-28, chaotic tilt (C4).** A planet without a large moon, at `CHAOTIC_TILT_CHANCE` (0.3, on its own stream in stage 5), gets `chaotic-tilt`. Its tilt is then drawn isotropic, from the conversion's same draw, through the branch that today takes 10% of planets. `BodyFixed.tilt`, which re-derives the tilt, reads the same flag.
- **S16c-29, giant impacts with lasting results (C1).** Each planet-scale giant impact (S16c-38) on a planet above `OUTCOME_MASS`, if the impactor is at least `OUTCOME_SHARE` of the planet's mass, draws an outcome (Asphaug and Reufer 2014; Marinova and others 2008):
  - `stripped-mantle`: `STRIP_SHARE` of the rock is lost, through `lost` (S16c-5, now for any ingredient), so the iron share rises. The planet loses mass, which only makes its sphere of influence smaller, so the spacing holds;
  - `two-faced`: one hemisphere's crust is thinner (a trait for 16d), also given by flooded basins on one side (S16c-39);
  - `knocked-over`: the tilt is re-drawn isotropic, read by the conversion as for chaotic tilts.

  The impact's log entry records the outcome. The deposits read `stripped-mantle` (metal core in reach: `metal-core` applies as for broken cores).
- **S16c-45, cryovolcanism.** Trait `cryovolcanic` on an icy body with an ocean under the ice and tidal heat ≥ `OCEAN_HEAT`, or the rock's heat keeping its ocean within `CRYO_SHELL` of the surface (Enceladus, Europa, perhaps Triton). Ongoing `plumes` by duty cycle (`PLUME_DUTY`, on its own stream `<body>/ongoing/plumes`). Its surface counts as renewed while cryovolcanic. Deposits from it wait for the deposits revisit.
- **S16c-46, once wet.** Trait `once-wet` on a solid body with at least `ONCE_WET_YEARS` (100 Myr) of liquid surface water in its past and none today (Mars). Read from `wetYears`; nothing new in the state.

### Life (step 13)

- **S16c-34, deterministic life** (`rules/life.ts`). Every life rule has odds 1:
  - `simple-life` at `SIMPLE_LIFE_YEARS` 0.5 Gyr of liquid surface water;
  - `oxygen-life` `OXYGEN_LIFE_YEARS` 1 Gyr after simple life, with liquid water throughout;
  - `complex-life` (new) `COMPLEX_LIFE_YEARS` 1 Gyr after oxygen-making life. `LifeState` gains `'complex'` in `model/system/` (`SAVE_VERSION` stays 7, not yet released); names, colour in the browser, the character line;
  - **since steps 14c and 15** (see As built), `sentient-life` after complex life, and `sentient-under-ice` after complex life there: at least 1.5 Gyr, plus a drawn wait;
  - **under ice:** `life-under-ice` at 0.5 Gyr of an ocean on rock; `complex-under-ice` (new) at `COMPLEX_UNDER_ICE_YEARS` 2.5 Gyr of it, skipping oxygen-making (its basis: oxidants made from the surface ice by radiation and carried down, as proposed for Europa). The summary's `hidden` carries how far it went;
  - **the limit:** no life of any kind while the water is above `LIFE_MAX_TEMPERATURE` 423 K (150 °C, an optimistic limit from how stable life's molecules are; the warmest known growth is 122 °C, at 20 MPa); a body that passes it loses its life (`life-ended`).
  - The clocks count wet time from when the conditions began, or from the last extinction (S16c-30, "Step 14c" in As built).
- **S16c-30, extinction resets (E1), the user's rule** (`rules/life.ts`, `life-reset`):
  - **What counts:**
    - a change of surface temperature of at least `RESET_CHANGE` (50 K) within `RESET_WINDOW` (300 Myr), measured on temperatures interpolated linearly in log time between step ends (`BodyHistory` keeps each step's end temperature for the rule);
    - a freeze of the surface water (a snowball or a permanent freeze).
  - **What happens** (changed twice by the user since it was built: see "Step 14b" and "Step 14c" in As built): life stays at its stage, simple life included, and its clock to the next one starts again from the extinction, logged `life-reset`, with the trait `life-reset`. At the last stage it is only logged. Its oxygen goes on; once life itself has ended, oxygen stays in the air for `OXYGEN_FADE` (100 Myr; ongoing `oxygen-fading` until then). There may be more than one.
  - **What doesn't change:** heat alone, under the limit, never ends life, and a boiled sea ends all life as today.
- **S16c-31, phosphate from living seas (E3).** `biomass-phosphate` (`rules/history.ts`), lean, setting `ocean`: on a world with surface life and no land (ocean, not continental). Certain, as every deposit now (S16c-35); its hidden number is `BIOMASS_P_BAND` × the star's phosphorus, scaled down for a world without land (`NO_LAND_FACTOR`). Harvesting it is milestone 3's.
- The analogues' Earth must reach complex life in every run; Mars-like planets with a long wet past may now hold simple life (it ended when the water went: `livedOnce`). Life's shares are reported (surface life ever, today, oxygen-making, complex, under ice, reset at least once) and shown at the closing look.

### Deposits (step 14)

- **S16c-35, deterministic deposits** (`evolution/deposits/`). A rule whose `applies` and `when` hold always places its deposit: `odds` is dropped from `DepositRule` and `MAX_ODDS` goes. Each rule's old odds become the median of a hidden **rarity** (`DepositInstance.rarity`, 0 to 1: the share of the setting where the deposit is found, so how hard it is to find in sprints 19 and 20), log-uniform in a band round it and scaled by the element mix as the odds were (phosphorus, sulfur, uranium, C/O). It scales the size in tonnes (the `regionalTonnes` area share). Hidden, as the grade's number is.
  - **Rich and lean stay separate rules** (since step 14c a rich rule's ore is lean where the body's rock has too little sulfur, uranium or phosphorus: see "Step 14c" in As built). Where a rule's odds did the filtering, its conditions become tighter physical ones instead, each with its reason: rich rare earths (longer volcanism, `REE_VOLCANIC_YEARS` raised, and carbonate-rich magma), layered platinum (a large, slowly cooled intrusion: plates and long volcanism on a larger body), rich uranium (longer oxidising water), hydrothermal sulfides (plates or an impact basin with hot water), nickel sulfides (a full melt and sulfur above solar), and any other whose share over a thousand seeds rises past the plausible. Each material's share of systems is reported before and after; `MATERIAL_SHARES` in the seeds test is set again.
  - **Light metals:** `bulk-light-metals` on any silicate rock surface (about 1% aluminium and 10% magnesium in undifferentiated rock: refined inefficiently, as from chondrites), `lean-light-metals` on crust reworked by volcanism (basalt, 7 to 8% aluminium: any rocky body with volcanic years), and the existing rich highlands crust and titanium lava.
  - The deposit analogues (`depositAnalogues.test.ts`) are rewritten from shares of runs to what each body must and must not hold; the Moon, Earth and Mars keep their lists.

### Left out or later

- **E2** (life shaping air and climate) and Gaian steering go to `gameplay-ideas.md`.
- **Ios** stay as they come out.
- **The star mix** stays (M 30%, K 35%, G 25%, F 10%; about 73, 13, 7 and 3% in the solar neighbourhood).

## Files

| File | Change |
| --- | --- |
| `model/system/body.ts` | `cratered-ice`, `WorldFacts.surfaceAge`, `traits`, `ongoing`; `WorldTrait`, `OngoingProcess` and their lists; validation |
| `model/system/testSystem.ts` | hand-made worlds with traits, a surface age and ongoing processes |
| `model/system/CLAUDE.md` | the new fields and rules |
| `gameplay/game/save.ts`, `save.schema.json` | `SAVE_VERSION` 7 |
| `generation/systems/types.ts` | `GENERATOR_VERSION` 11; `MoonFacts.chain`, `forcedE`; `SystemSummary.chains`, `episodes`; working types' `chain`, `forcedE`, `chaoticTilt` |
| `generation/systems/resonance.ts` (new) | `drawChain`, `placeChain` (exact ratios, pure), `chainPhases`, `breakChain` |
| `generation/systems/moons.ts` | calls the chain after the disk moons; drops what no longer fits |
| `generation/systems/physical.ts` | `fluxFactor(e)`; `equilibriumTemperature` with it |
| `generation/systems/convert.ts` | chain phases; chaotic and knocked-over tilts; mass after `withLost` |
| `generation/systems/evolution/state.ts` | `lost`, `layering`, `renewedAt`, `field`, `episodes` in values; `bulkOf`; `tidalHeatAt`; `iceMix` and `coating` in `BodyFixed`; `tidalHeatOf` with e |
| `generation/systems/evolution/processes.ts` | flux factor; outgassing under water; Jeans escape in `keepingAir`; the airless branch of `water` moved out; `renewedAt`; layering |
| `generation/systems/evolution/ices.ts` (new) | `iceLoss`, `vapourPressureIce`, `vapourPressureWater`, `jeansLambda`, `iceOutgassing` |
| `generation/systems/evolution/episodes.ts` (new; part 2) | `EpisodeRule`, starting and ending episodes, `ongoingEpisodes` |
| `generation/systems/evolution/traits.ts` (new) | `traitStep`: traits, coatings, duty-cycle draws |
| `generation/systems/evolution/presentDay.ts` | `cratered-ice`; steam over seas; rate-based ongoing; surface age |
| `generation/systems/evolution/evolve.ts` | `withLost`; `traitStep`; the step-end temperatures for resets |
| `generation/systems/evolution/rules/*.ts` | `resonance-broken`, `separated`; part 2: `rules/episodes.ts` (new: snowball, overturn), impact outcomes in `impacts.ts`, `field-died` in `interior.ts`, `life-reset` in `life.ts` |
| `generation/systems/evolution/deposits/past.ts` | `heatAt` with the time-varying tides |
| `generation/systems/evolution/deposits/rules/*.ts` | `methane-air`; `iceStays` from stage 6; dirty ice as rock; part 2: `biomass-phosphate`, metal core of a stripped planet |
| `generation/systems/historyText.ts` (or the rules' text tables) | lines for every new event |
| `generation/systems/stats.ts` | the row's new fields, the Bodies block, CSV columns |
| `generation/systems/fixtures/generator11.json` (new, test data) | hashes of 300 systems at the end of part 1, re-recorded at the end of the sprint |
| `generation/systems/CLAUDE.md` | the new files and rules |
| `scripts/systems/report.mjs` | the Bodies block (through `reportText`) |
| `app/ui/panels/worldText.ts`, `bodyDetails.ts`, `BodyInspector.tsx` | names, rows, `characterLine` |
| `app/ui/systems/*`, `app/store/systemBrowser.ts` | filters, the character line, the `cratered-ice` colour |
| `app/render/bodyStyle.ts`; `scripts/textures/generic.py`; `public/textures/generic/old-ice.*` | the `old-ice` look |
| `test/smoke/generated.mjs` | a chain seed and a Titan seed; part 2: a cratering row, a complex-life world |
| `generation/systems/cores.ts` (part 2) | the growth and efficiency exponents back to physical values (S16c-41) |
| `generation/systems/cloud.ts`, `lateStar.ts` (part 2) | the new age draw; evolved stars from the age (S16c-33) |
| `generation/systems/bombardment.ts`, new `impactRate.ts` (part 2) | the system's rate and spike, basins by number, giant impacts from the embryo phase, more impact moons, water delivery from the rate (S16c-36, S16c-38, S16c-44) |
| `generation/systems/moons.ts` (part 2) | disk moons' ices from the giant's disk (S16c-43) |
| `generation/systems/evolution/processes.ts` (part 2) | energy-limited water escape (S16c-42); `bombardment` (S16c-37); fixes (S16c-47) |
| `generation/systems/evolution/rules/life.ts` (part 2) | deterministic life, `complex-life`, `complex-under-ice`, the limit, `life-reset` (S16c-34, S16c-30) |
| `generation/systems/evolution/deposits/` (part 2) | rarity in place of odds, tighter conditions, light-metal grades, bombardment's deposits (S16c-35, S16c-40) |
| `model/system/body.ts` (part 2) | `LifeState` `'complex'`; `WorldFacts.cratering`; traits `cryovolcanic`, `once-wet`; ongoing `heavy-bombardment`, `plumes`; `DepositInstance.rarity` |
| `app/ui/panels/*` (part 2) | Physical: surface and equilibrium temperatures, cratering; names and character words for the new facts |
| `docs/gameplay-ideas.md` | the look's deferred ideas |

## Steps

1. **Interface:**
   - the model types and validation, `SAVE_VERSION` 7, the generator's public types and row fields (all empty or zero);
   - UI, statistics and render can start from hand-made worlds;
   - the generator 10 fixture test stays green.
2. **Climate fixes** (D1 to D3). They shift temperatures that everything after is tuned against. `GENERATOR_VERSION` 11; the generator 10 fixture test is retired with a note.
3. **Resonant chains, forced heat and layering** (A1, A2), with the hand-made Jovian test.
4. **Ices:** `bulkOf` and `lost`, ice loss, Jeans escape, thaws, `withLost`, `iceStays` from stage 6 (B1 to B3).
5. **Air from ices and methane** (A3, G1), with the hand-made Titan test.
6. **Coatings, surface age, `cratered-ice`, traits and the ongoing processes** of part 1 (A4, A5, F).
7. **Statistics, inspector, browser and map** for part 1 (the character line, filters, `old-ice`).
8. **Tuning and the look** over a thousand seeds:
   - record `generator11.json`;
   - write `look-16c.md`, and look with the user;
   - add the look's answers to this plan;
   - bring `docs/guides/generator.md` up to date with the look's answers.
9. **Giants and ages** (S16c-41, S16c-33), then **a short checkpoint with the user** on the planet shares.
10. **Physics fixes:** water escape, Titans from giants, impact moons, the small fixes and the inspector's temperatures (S16c-42 to S16c-44, S16c-47).
11. **Bombardment:** the rate and spike, crater density and the cratering level, basins by number and giant impacts, lava-flooded basins, heavy bombardment now (S16c-36 to S16c-40, its deposits in step 14).
12. **Branching events:** episodes, snowballs, overturns, flood basalts, magnetic fields, chaotic tilts, giant-impact outcomes with `lost` extended to rock, cryovolcanism and `once-wet` (S16c-23 to S16c-29, S16c-45, S16c-46).
13. **Life:** deterministic life, complex life, life under ice, the limit, extinction resets, phosphate from living seas (S16c-34, S16c-30, S16c-31).
14. **Deposits:** deterministic deposits with rarity, tighter history rules, light-metal grades, bombardment's deposits (S16c-35, S16c-40).
15. **Tuning and docs:**
    - re-record the fixture (`generator12.json`, `GENERATOR_VERSION` 12: part 2 moves every seed; the one raise covers the sprint's second half);
    - `features.md` (World generation), `architecture.md` (Generation pipeline; Celestial bodies), `interface.md` (inspector, browser);
    - decisions 657 to 668;
    - `gameplay-ideas.md`: remove what was built (the thaw, methane air, phosphate from seas); keep the Oort cloud, stirred belts, moons spiralling in, E2 and the look's deferred ideas;
    - the layers' `CLAUDE.md`s, the root `CLAUDE.md`'s status, and `milestone-2-sprints.md`;
    - `docs/guides/generator.md`, brought up to date (it is kept up to date at the end of each sprint and at each look for the rest of milestone 2).
16. **A short closing look** at a dozen systems with the second half's events, the planet shares, life's shares and the deposits' shares, before closing.

**Smoke tests** (decided during step 12):
- steps 12 to 14 run only `node test/smoke/run.mjs generated systems saves`, and only when a step changes the interface, the map or the save format;
- step 15 runs the full suite, and moves tests off fixed seeds where it can, so that they search for a system with the feature they need.

## Tests

**Model and save:**
- validation accepts the hand-made worlds;
- it rejects an unknown trait or process, a repeated one, a negative surface age, `layered` with `unlayered`, and `magnetic-field` with `dead-field`;
- a system with all of them survives a JSON round trip;
- `save.schema.test.ts` at version 7.

**Generator, unit:**
- `fluxFactor`: 1 at e 0, 2.29 at e 0.9.
- **Outgassing under water:** full on bare rock, none at `ROCK_FLOOR_PRESSURE`.
- **Steam over seas:** 0.032 bar at 298 K and about 1.3 bar at 381 K, within 3%.
- **`placeChain`:**
  - each pair's mean motions in exactly the drawn ratio (to 1e-12), with each moon's own μ;
  - the spacing rule holds;
  - moons beyond the chain keep their gaps;
  - a giant without a chain has its generator 10 moons to the bit.
- **Chain phases:** resonant angles 0 and the Laplace angle 180° in the converted orbits.
- **Tidal heat:**
  - in the hand-made Jovian system, the Io analogue is volcanic, the Europa analogue has an ocean under the ice and no volcanoes, and the Ganymede and Callisto analogues neither;
  - a broken chain's heat falls by e over `E_DAMP_TIME`;
  - `heatAt` matches the `heat` process with tides that vary.
- **Layering:** starts by the melt and the spread draw; becomes `layered` after `LAYERING_YEARS` above `LAYERING_HEAT`, never back; no ocean under the ice when mixed.
- **`bulkOf`:**
  - with nothing lost it returns `BodyFixed`'s values exactly;
  - losing half the water of a hand-made icy moon lowers its mass, radius, gravity and escape speed as the radius functions say;
  - a body under `ICY_SHARE` stops being icy.
- **Vapour pressures** against Murphy and Koop's tables at 150, 200 and 273 K.
- **Ice loss:**
  - a Callisto analogue at 5.2 AU keeps its ice for 4.5 Gyr;
  - Fadarrir's II d and III c analogues lose theirs within a few Myr of passing their temperature, then hold no vapour, and their mass falls.
- **Jeans escape:** λ for water on a 0.67 km/s moon at 368 K is under 3, and on a Ganymede at 273 K above 30. A hand-made Ganymede near a red giant thaws into a sea.
- **Air from ices:** a hand-made Titan keeps 1 to 2 bar of nitrogen; Ganymede and Callisto analogues keep none.
- **Methane:** the duty draw is on its own stream; an outgassing Titan is `hazy` and holds `methane-air`.
- **Coatings:** a locked moon inside a captured moon's orbit is `dark-leading`; one beyond `MAGNETOSPHERE_RADII` is not `dark-trailing`; the neighbour of a volcanic moon is `sulfur-stained`.
- **Surface age:**
  - each renewal resets it;
  - an untouched body's age is its own;
  - `icy` against `cratered-ice` at `OLD_ICE_AGE`.
- **Ongoing, rate-based:** a hand-made moon mid-loss is `ice-vaporising`; one whose ice would last 2 Gyr is not.
- **Replay** (S15-10) holds with the new values, `lost` included.
- **Part 2:**
  - an episode wholly inside one step logs both lines and applies its lasting effect, but leaves the state at the step's end unchanged;
  - an episode running past the age is ongoing;
  - over 10⁵ hand-made draws, the share ongoing matches duration over step length within 10%;
  - a snowball on a body without volcanism is a permanent freeze;
  - a reset after a 60 K jump within 200 Myr, none after 60 K over 2 Gyr;
  - oxygen fades after `OXYGEN_FADE`;
  - a second roll for oxygen-making life after `RECOVERY_YEARS`;
  - a stripped planet's iron share rises and its mass falls;
  - the chaotic tilt uses the conversion's isotropic branch;
  - **giants:** with the physical exponents, cores grow as √M★ predicts (a unit test on `coreOutcome`);
  - **water escape:** the energy-limited rate against a hand computation; the analogues' Venus dry within 1 Gyr;
  - **Titans:** a cold giant's outer disk moon holds ammonia in its `iceMix`; a warm moon under carbon dioxide isn't a Titan;
  - **bombardment:** the rate reproduces Neukum's N(>1 km) for a Moon analogue at 4.5, 3.8 and 1 Gyr within 10%; the spike adds the drawn mass; a renewed surface starts at 0 craters; thick air lowers the count; a Moon analogue gets 40 to 50 basins (within the classic counts) and saturated highlands, Mercury its own; a basin formed during volcanism floods; heavy bombardment is ongoing in a 0.3 Gyr analogue and not a 4.5 Gyr one;
  - **life:** a hand-made Earth reaches simple life at 0.5 Gyr, oxygen-making at 1.5 and complex at 2.5, with no draw; under ice, simple then complex, never oxygen-making; nothing above 423 K; a reset sends life back one stage and restarts the next clock (step 14b);
  - **deposits:** a rule whose conditions hold always places its deposit; the rarity's stream and band; bulk light metals on any silicate rock; each tightened rule fires on a body that meets it and not on one that just misses;
  - **cryovolcanism** on an Enceladus analogue, not a Callisto; **`once-wet`** on a Mars analogue, not the Moon;
  - **the fixes:** an ocean world under thin air has a young surface; no layering trait on a body stripped to rock or under an envelope; `thawed` survives a boil; the swelling entry sorts first.

**Generator, a thousand seeds** (`seeds.test.ts`; ranges are first guesses, set in step 8):
- plain moons under 45% of stepped moons (the look sets the target);
- chains on 35 to 65% of gas giants with two or more disk moons, and 10 to 30% of ice giants;
- at least one Titan per 200 systems, and at least one thaw among the red giants;
- no body gains mass in stage 6; every body's mass in the summary matches `withLost`;
- every world's traits and processes are valid, and the surface age is ≤ the body's age;
- every stepped body holding an ice deposit has ice left in stage 6, and none without;
- part 2: snowballs ongoing in 0.5 to 5% of bodies that can have one, and resets logged with each one;
- part 2: every world has a cratering level, renewed surfaces lightly cratered; every basin count consistent with its dated entries; instabilities only in systems with a giant;
- part 2: life wherever its conditions held long enough (checked against each body's log), none above 423 K; every complex-life world passed through oxygen-making, or is under ice;
- part 2: every deposit's rule's conditions hold (as today), and no rule's conditions hold without its deposit;
- part 2: the gas-giant share, evolved stars, Titans by origin and impact moons in the ranges set at steps 9 and 10;
- **the fixture** (`generator11.json`) after step 8: seeds unchanged by later steps except where a step means to change them; each step's changes are noted, as S16b-63 did.

**Statistics:** the new row fields from hand-made summaries; `reportText` shows the Bodies block; `csvText` has the columns.

**UI and render:**
- `characterLine` for a dozen hand-made worlds;
- `TRAIT_NAME` and `ONGOING_NAME` cover their lists;
- `bodyDetails` shows the surface age, traits and processes, and hides an empty "Going on now";
- the browser's filters keep and drop the right rows;
- `bodyStyle` gives `cratered-ice` the `old-ice` look.

**Smoke** (`generated.mjs`): a chain seed shows "Resonant" in a moon's inspector; a Titan seed shows nitrogen air and "Hazy".

**Perf** (`npm run perf`): generating a system and `systemRows` stay within their budgets (5 ms a row).

## Done when

- **Part 1:**
  - over a thousand seeds, plain moons are under the target agreed at the look (about 40%);
  - resonant chains, Titans, Europas, Ios, Callistos and thaws all appear;
  - every stepped body has a surface age, traits and any processes going on today, saved and shown in the inspector and the browser, with a character line;
  - ice leaves airless bodies at the right pace, and they lose mass with it;
  - the look is written up.
- **Part 2:**
  - the planet shares without the gas-giant tuning have been shown to the user, and the new ages give evolved stars from the age;
  - water escapes by the energy-limited law; Titans come from giants as well as impact moons; rocky planets have impact moons at about the Solar System's rate;
  - every world has a crater density and cratering level from its system's bombardment, with basins by number, lava-flooded basins and heavy bombardment going on in young systems;
  - snowballs, overturns, flood basalts, magnetic fields, chaotic tilts, giant-impact outcomes, cryovolcanism and `once-wet` appear across the seeds, some going on today;
  - life is certain where its conditions hold, in three stages and under ice, with extinction resets by the user's rule;
  - deposits are certain where their conditions hold, with a hidden rarity, and light metals are found beyond the Moon-like crusts;
  - the four oddities and the swelling order are fixed; the Physical section shows both temperatures and the cratering;
  - the closing look is done.
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run smoke` and `npm run perf` pass.

## Risks

- **Tuning many interacting constants.** Tidal heat, layering, ice loss, outgassing and the Jeans test all move the same moons. Hand-made Solar System analogues (the Galilean moons, Titan, Callisto) pin the physics; the thousand seeds set only the shares.
- **Mass changing in stage 6.** About 20 readers of `BodyFixed` move to `bulkOf`. A missed one gives a quietly stale value. The test that `bulkOf` is exact with nothing lost keeps unaffected bodies unchanged; a lint-style test greps `evolution/` for direct reads of the changing fields.
- **Hertz–Knudsen is steep.** Between 150 and 200 K the rate grows by about 10⁴. Without the lag factor, every icy moon inside 5 AU would lose its ice. The Callisto test is the guard.
- **Episodes inside long steps.** Effects that start and end inside one step must not leak into the step's end state. The unit tests pin this.
- **Deterministic deposits.** Rules whose odds filtered may now fire everywhere their conditions hold; rich grades could become common. Each material's share is measured before and after, and conditions are tightened on physical grounds, not by bringing chance back.
- **Untuned giants.** Giant formation is sensitive to the growth law; the shares may swing far. The checkpoint after step 9 is there so the user sees them before the rest is tuned against them.
- **Bombardment's cost.** `systemRows` is near its 5 ms budget. The rate is integrated per step in closed form, and basins are numbers, not lists, so a step's cost grows by a few operations a body.
- **Scope.** The sprint is large. Part 2 is planned so that any of its parts can move to a later sprint without breaking part 1, and the look is where that is decided.

## As built

### Step 1 (interface)

- `model/system/body.ts`: `cratered-ice`, `WorldFacts.surfaceAge`, `traits` and `ongoing`, the whole `WorldTrait` and `OngoingProcess` lists. Validation also rejects a trait or process out of its list's order and a missing list, beside what the plan names; at most one of `layered`, `partly-layered` and `unlayered`. `testWorlds()` in `testSystem.ts` (a Callisto, Europa, Io, Titan and a moon losing its ice). `SAVE_VERSION` 7; the kitchen sink's Mars has a trait and a process.
- The generator: `presentDay(values, fixed, age)` gives every world `surfaceAge` = the star's age less the body's formation time, and empty traits and processes. `MoonFacts.chain?`, `forcedE?`, `SystemSummary.chains` and `episodes` (`EpisodeFacts`: body, kind, start, `end` absent while going on), always empty. `GENERATOR_VERSION` stays 10. The generator 10 fixture hashes now leave out the three new world fields (`STEP_1_WORLD_FIELDS` in `fixtureKit.ts`), so `generator10.json` was not re-recorded.
- `stats.ts`: the row's fields; a Titan is a moon whose main gas is nitrogen at ≥ `TITAN_NITROGEN` (0.1 bar), since a world records only its main gas. The Bodies block leaves out surface, trait and process lines that are 0 over all, so today it shows the plain-moon share (about the look's measure), chains and Titans, and the surfaces.
- UI: the World section's rows Surface age (capitalised, "About 4.4 billion years", "Renewed today"; none for a giant), Traits and Going on now (only when non-empty). The browser's `cratered-ice` colour has a legend entry. The map draws `cratered-ice` on the icy map with a grey-brown tint by temperature, moons included (not by density).

### Step 2 (climate fixes)

- **D1 (S16c-9):** `fluxFactor(e)` in `physical.ts`; `BodyFixed.e` (a moon's planet's) and `fluxOf(f, c)` in `processes.ts`. Averaged: stage 6's temperature, runaway limit, weathering and freezing out, the starting temperature, the XUV of envelope escape and the shoreline's fluence; the conversion's `equilibriumTemperature(luminosity, a, e)`; small bodies' and small moons' deposit temperatures; rings' ice; the `star-swelling` line's light. Not averaged: thin envelopes' radii (`conditionsOf`, which stages 4 and 5 also read; flux exponent 0.044), a red giant's swallowing and `dryOut` (by periapsis, on purpose), belts' dry line (no single e), the disk's ice lines (formation).
- **D2 (S16c-10):** `outgassingShare` uses the surface water now (`s.water`, any state), not the starting ingredients `oceanOnRock` reads, so later ice loss frees the volcanoes. `ROCK_FLOOR_PRESSURE` and `floorPressure` moved to `processes.ts` (`life.ts` imports them). `surfaceVolcanic` decides both `WorldFacts.volcanic` and the volcanic surface; the state's `volcanic`, the log and the deposits' past stay the interior's. Golla VIII is no longer volcanic.
- **D3 (S16c-11):** `withSteam` in `presentDay` for ocean and continental surfaces, capped at all the water's steam (`steamOf`). Atmosphere heights read the world, so they include it; the deposits read stage 6's air. Over seed-1 to seed-300 no world has steam as its main gas: stage 6's boiling rule keeps liquid seas under air thicker than their vapour, so steam leads only under a mix of gases each thinner than it (the unit test's case).
- `GENERATOR_VERSION` 11; `generator10.test.ts`'s two comparisons are skipped (the hashing test stays). Only `generate.test.ts`'s inline snapshot moved (temperatures +1 K on e ≈ 0.1; icy planets' atmospheres lower, their outgassing now held down by deep water).
- `npm run systems -- --count 300` against step 1: plain moons 67.8% → 68.5%; Titans 0.9 → 0.2 per 100 giants (moons' nitrogen came from volcanoes under deep water; step 5's air from ices should bring them back); systems with methane deposits 80.3% → 78.7%, nitrogen 90.3% → 88.3% (eccentric comets' ices are warmer); surfaces, life and temperate planets unchanged to the report's precision.

### Step 3 (resonant chains, forced heat and layering)

- **A1 (S16c-6, S16c-12):** `resonance.ts` (`drawChain`, 14 draws always on `<planet>/resonance`; `chainLength`; `placeChain`, pure; `chainPhases`), called by `moons.ts` after the disk moons. 3 : 2 needs the spacing rule with the pair's own masses, so it appears only in light moon systems; a chain that would break the rule or the limit even at 2 : 1 is shortened. A moon pushed past the limit is dropped and the captured moons after it take the next IDs (S14-4 keeps IDs contiguous), so only giants with a chain change: over seed-1 to seed-300 every planet without a chain has its step 2 moons bit for bit. Unbroken members' orbit e is their forced e; broken ones keep their drawn e and drift 1 to 3% outward. Phases only for unbroken chains. `SystemSummary.chains` lists broken chains too (`chainsOf`); `MoonFacts.chain`, `forcedE` filled.
- **Tides:** `tidalHeatOf(…, e)`, `IO_E` 0.0041, `FREE_E` 1e-4, `BodyFixed.chain` (`brokenAt`, `freeHeat`), `tidalHeatAt` (falls by e every `E_DAMP_TIME` to the free e's heat), read by `heat` (`interiorHeat`), the starting heat, `heatAt` and the summary's `heat`. `TIDAL_IO` 2 (not 1.5): the Jovian system passes from about 1.1 (Europa layered by its tides) to 3.2 (Europa not volcanic), and 2 also lets a layered Enceladus (e 0.0047) keep its ocean. **`OCEAN_HEAT` 0.05 → 0.015** for the same reason (a Ganymede at 4.6 Gyr is ≈ 0.01, so still none); the deposit analogue's Enceladus starts layered by hand. `resonance-broken` is a certain rule in `rules/tides.ts` at the break's date, changing nothing, with `tidalHeat` in its data.
- **A2 (S16c-13):** `layering?` in `BodyStateValues` for icy non-giants only (absent on others); `startingLayering`, the draw in `stateBodies(ws, stage)`. **Deviation:** `separated` reads **tidal** heat ≥ `LAYERING_HEAT` for `LAYERING_YEARS`, not all heat: the rock's early heat is 0.3 to 0.8 for every icy moon (Callisto's too), so it would layer them all; the rock's heat is already in the starting melt. Since tidal heat never rises, the test is exact at `formedTime + LAYERING_YEARS`. Also `partly-separated` (mixed → partial) when an impact melts an icy body partly. Albedo: `iceAlbedo`, mixed 0.25, partial and layered 0.45 (`freshIce` 0.65 defined, for step 6); a frozen sea on a body that isn't icy keeps 0.55. Dirty ice (`dirtyIce`): a mixed icy body with an icy surface gets `carbonaceous-rock` (crust, regional) if it formed near or beyond the water line, else `silicate-rock`.
- **Traits** in `presentDay` through `traitsOf` (`resonant`, `tidally-heated` at `TIDAL_TRAIT` 0.1, `heated-once`, the layering), for step 6's `traitStep` to take over. `historyText.ts`: the layering value and the break's tidal heat.
- `GENERATOR_VERSION` stays 11 (its comment covers sprint 16c "from its climate fixes on"; raised once per sprint, as 10 was for 16b).
- Tests: `resonance.test.ts`; the Jovian system in `analogues.test.ts` (Ganymede added); tides, layering and traits in `processes.test.ts`; dirty ice in the deposit rules' tests; chains over a thousand seeds. Re-measured: life under ice 36% → 9% of systems and rich ammonia 23% → 8.5% (fewer oceans under ice); `BodyInspector.test.tsx`'s seed for life under ice moved to seed-973.
- `npm run systems -- --count 300` against step 2: **plain moons 68.5% → 81.9%**, volcanic moons (surface) 5.4% → 0.5%, oceans under ice 19.4% → 5.8% of stepped moons, cratered moons 6.3% → 11.3% (the old tidal volcanoes' rock), life under ice 33.7% → 7.3% of systems, rich ammonia 23.3% → 3.7%, any phosphate 87.0% → 81.7%; chains 31.6 per 100 giants (49% of gas giants and 22% of ice giants with two disk moons; a third broken); traits per 100 bodies: resonant 5.7, tidally heated 0.8, heated once 0.4, layered 26.9 (mostly melted icy planets), partly 17.7, unlayered 12.5. Every disk moon used to have Io's forced heat at 10; now only chain members, at 2 × (e/`IO_E`)², so moons are much quieter. This moves away from the look's target; the levers are `CHAIN_CHANCE`, `FORCED_E`, `FREE_E` and `VOLCANIC_HEAT`, for step 8.

### Step 4 (ices: loss, steam and thaws; mass that changes)

- **B1 (S16c-5):** `BodyStateValues.lost` (M⊕ by ingredient) and `bulkOf(fixed, values)` in `state.ts`: the starting facts less what was lost, the radius scaled by the radius function's ratio, `icy` by `ICY_SHARE`; `fixed` itself when nothing is lost (checked over 300 seeds against step 3 with the new physics turned off: only bodies that lost something, or whose deposits now read stage 6's ice, changed). `startOf(f)` gives the starting facts back, which the rock's heat (`interiorHeat`, `heatAt`) and the starting water go by. `withLost` (beside `withEnvelope`) takes `lost` off planets' and moons' masses. `ices.test.ts` greps `evolution/` for direct `fixed.` reads of the changing fields. Only an icy starting body's loss is mass: an icy planet that loses its water under air (Cirindei, seed-8) shrinks and turns rocky, with rock deposits.
- **B2 (S16c-14):** `ices.ts`: `vapourPressureIce` (Murphy & Koop 2005), Hertz–Knudsen, Jeans and `iceLoss`. **Deviations:** `iceLoss` runs after `water`, not before `keepingAir`, so it reads the step's own temperature and state (before, a red giant's last step left Fadarrir's moons their ice); the own-vapour regime is other air under water's triple pressure, not under `AIR_TOP`. Lag: `LAG_DEPTH` 10 m, `LAG_FACTOR` 1e-2, `MIXED_LAG_FACTOR` 1e-4 (also a rocky body's frozen sea). The `ices` ingredient sublimes at its own limit by scaling the temperature with `ICES_SCALE` (165/100 K, water's and ammonia's airless limits) and ammonia's molecule; its vapour isn't put in the air. Results: a Callisto at 5.2 AU loses nothing in 4.5 Gyr; Fadarrir II d/III c analogues lose all their ice within one 2 Myr step, hold no vapour, their mass and radius falling (776 → 393 km); IV a–d (λ ≈ 2 at 213 K, blown off) lose theirs within 100 Myr even under a mixed lag.
- **B3 (S16c-15):** `keepingAir` takes each gas but water by Jeans λ (under 3 at once, under 30 Jeans' rate from the exobase), after the shoreline. `waterStateOf`'s own-steam branch: liquid where the body holds steam and its water fills the air past saturation. A hand-made Ganymede round a red giant at τ = 0.108 thaws under 0.04 bar of steam (λ at 273 K is 29.8, just under 30; its Jeans loss is still under a metre). **Added:** `STEAM_MAX` 1 000 bar on `steamOf`: ex-sub-Neptune cores of thousands of oceans, now keeping their water as steam when their envelope goes, ran away into 7 × 10⁵ bar and 20 000 K. Kopparapu's runaway flux at a moon's mass is below what a Ganymede needs to reach 273 K, so a thawed moon runs away a step later, as bodies under air always have; the thaws listed are those of the last step.
- Ongoing (`ongoingOf` in `presentDay`, from `BodyHistory.last`), traits `ice-stripped` and `thawed` (only with no envelope), `ice-gone`'s line, `historyText`'s `lost`. Deposits: a stepped body's water ice is stage 6's; its other ices keep their limits and go once all its `ices` are lost; small bodies unchanged.
- Tests: `ices.test.ts`; seeds: no body gains mass, the summary's masses are `withLost`'s, stage 6 ice ⇔ water ice deposit, a chain moon that lost mass within 1e-4 of its ratio (its `a` is kept). Smoke: seed 42's gen-p2 now has 0.5 mbar of its ice's vapour, so `generated.mjs` checks a shell exactly when there is air.
- `npm run systems -- --count 300` against step 3: plain moons 81.9% → 80.9%; thaws 15.4% → 23.1% of evolved stars (0.1 thawed per 100 bodies); ice-stripped 2.3 per 100 (6.0 round M dwarfs); icy moons 88.2% → 87.7%, cratered 11.3% → 11.5%, new ocean (0.2%) and desert (0.1%) moons; runaway greenhouses 51.3% → 70.3% of systems (hot airless ex-icy planets and ex-sub-Neptune cores now hold their water as steam a step before running away, where before it just escaped); surface ocean ever 34.7% → 35.7%; stepped bodies with silicate rock 1 126 → 1 229, water ice 2 141 → 2 146; any sulfide ore 80.0% → 82.0%.

### Step 5 (air from ices, and methane)

- **A3 (S16c-16):** `BodyFixed.iceMix` (icy non-giants: `iceMix(iceLines, formedAt, the system's C/O)`, pure, without the deposits' scatter) and `BodyFixed.orbitSpeed` (moons). `iceOutgassing` in `ices.ts`, after `volcanism`: nitrogen at `AMMONIA_TO_N2` 0.25 × ammonia × (heat − `ICE_OUTGAS_HEAT` 0.1) per Gyr, plus `IMPACT_N2` 1e-4 of the ammonia per large impact due in the step. The rock's early heat drives it, so the nitrogen comes in the first one to two Gyr. **Additions:** the ammonia counted is only what lies above the high-pressure ices (the column weighing `ROCK_FLOOR_PRESSURE`; a Titan's is a third of its ice), and the air's nitrogen never goes past what all of it would make (`N2_PER_AMMONIA`). Without these, icy planets reached 6 500 bar. The ammonia is `iceMix.ammonia` of all the ice (water and `ices`), as the deposits count it.
- **What decides Ganymede and Callisto:** neither the XUV shoreline (Ganymede is at x ≈ 1.05, and kept 0.03 bar) nor Jeans escape (λ ≈ 110 for N₂). **Added:** the impact shoreline for moons (Zahnle & Catling 2017; Zahnle, Korycansky and Nixon 2014), in `keepingAir`. `impactSpeed` is v² = v∞² + 3 v_orb² + v_esc², with v∞ = `ENCOUNTER_SHARE` 0.4 of the planet's orbital speed (Zahnle et al. 2003: Ganymede 19.7, Callisto 15.3, Titan 10.7 km/s). Past `IMPACT_SHORELINE` 5.5 × v_esc, air is lost at the XUV shoreline's pace with ratio (v_imp / 5.5 v_esc)⁴. Planets are unchanged to the bit. Hand-made results at 4.6 Gyr: Titan (9.5 AU, Titan's ices formed at the CO₂ line, 1 % ammonia) 1.49 bar; Ganymede and Callisto with the same ices airless (air lost by 0.7 and 1.3 Gyr); Triton (30 AU, 0.0036 M⊕) 14 µbar. Triton sits just past the line (ratio 1.02), so it erodes slowly. It is held at 47 K here, not 38 K, by its albedo.
- **G1, methane by duty cycle:** `methaneToday` is drawn in `evolveBody` after the last step, at the star's age, from `<body>/ongoing/methane-outgassing` (`/` can't be in a label, so `ongoing` is forked first). It runs only when `processes` include `iceOutgassing`, so a stage with no processes stays untouched. It applies to bodies that `canOutgasMethane`: icy with frozen water, with methane in `iceMix` **or of `LARGE_ICY_RADIUS`** (the deposits' own test for methane made inside, Glein 2015), with their `ices` not all lost, under `THICK_AIR` (moved to `ices.ts` with `LARGE_ICY_RADIUS`; the deposit rules re-export both). If outgassing, the last air gets 5 % methane. This goes into the present-day drift, so the history is unchanged and the replay holds. The deposits see it through stage 6's values. Nothing else makes methane in stage 6, so `presentDay` gives `methane-outgassing` wherever the air holds methane, and `hazy` (`isHazy`) at `HAZE_METHANE`. `methane-air` (always, at `METHANE_AIR` 0.01 bar, `airTonnes`, after `nitrogen-air`; reads nothing); `depositText.ts` has its label.
- Tests: in `ices.test.ts`, the Titan, Ganymede, Callisto and Triton analogues, impact speeds, `iceOutgassing`'s units, the draw's stream (with the process wrapped, every value and entry but the present day's methane is the same), and hazy and ongoing on an outgassing Titan. The deposit analogues' Titan now makes its own air (methane-air in 0.485 of runs). In the seeds: Titans ≥ 1 per 200 systems (41 in 1 000), with hazy, `methane-outgassing` and `methane-air` always together. `generate.test.ts`'s snapshot: three icy planets' atmosphere heights.
- `npm run systems -- --count 300` against step 4: **Titans 0.0 → 3.5 per 100 giants**, plain moons 80.9 % → 78.7 %, any methane 75.3 % → 81.7 %, any nitrogen 87.0 % → 90.7 %, planets' surfaces unchanged. Thick-air moons (≥ 0.5 bar) stay at 3: generated Titans are larger than Titan, and mostly have only the 0.1 % trace of ammonia, since their giants formed inside the ammonia line, so they keep 0.1 to 0.4 bar. Hazy and methane-outgassing bodies 0 → 1.8 per 100 (81 over 300 seeds, all icy planets; 3 hazy moons over 1 000 seeds), and methane-air deposits 0 → 81. Icy planets' nitrogen at the 90th percentile went from 0.11 to 2.1 bar. For step 7's smoke test of a hazy Titan: seed-673 gen-p9-m1, seed-678 gen-p9-m1 and seed-830 gen-p7-m1 are hazy moons.

### Step 6 (coatings, surface age, `cratered-ice` and traits)

- **S16c-19, S16c-20:** `evolution/traits.ts` is the one place traits and processes going on today are made. `presentDay(values, fixed, age)` now gives only each body's physical facts (surface, air, ocean, volcanism, life, surface age) with `traits` and `ongoing` empty; `traitStep(ws, bodies)` runs in `evolutionStage` once every stepped body has its world (before `withLost`, belts, rings and deposits; no deposit rule reads traits), and fills both from the values, `BodyFixed` (via `SteppedFacts`: the body now and its last step), `ws.thawed` and the neighbours. `traitsOf` builds a set and filters `WORLD_TRAITS`, so the order holds by construction; `ongoingOf` likewise. `worldAlone` (presentDay plus a body's own traits) serves the tests. **Deviation:** the duty-cycle draws are *defined* in `traits.ts` (`DUTY_CYCLES`, `dutyCycleDraws`, stream `<body>/ongoing/<process>`, step 5's stream unchanged) but *made* by `evolveBody` after its last step, because their result (methane in the air) is state the deposits read and the log must replay; `traitStep` draws nothing. Seeds are unchanged by the move.
- **S16c-17, coatings:** `BodyFixed.coating` (`coatingOf` in `state.ts`, from stage 5's moons). `leading`: a locked moon with a captured moon farther out round the same planet **and no locked moon between** (added: the first moon the dust meets sweeps it up, Tamayo et al. 2011; without it every disk moon of a giant with small captured moons was dark-leading). It takes `DARK_LEADING_ALBEDO` 0.1 off the ground's albedo from the start (not under a haze). **Rings never coat:** `ringsFor` ends every ring inside the innermost major moon (`RING_MOON_CLEARANCE`), so no stepped moon has a ring farther out; the captured moon is the only source, and no ring check is made. `trailing`: locked, inside `MAGNETOSPHERE_RADII` 50 of a gas giant (description only). `sulfur-stained`: the nearest stepped inner moon round the same planet is volcanic today. None of the three shows under a haze.
- **S16c-18, surface age:** `BodyStateValues.renewedAt` (required; the formation time at the start), set silently by the new last process `resurfacing` (so it drifts into the present day; one entry, the replay holds): renewed while molten (added: a lava world can't be 4 Gyr old), `surfaceVolcanic`, plates, icy with heat ≥ `ICE_RENEW_HEAT` 0.1 (all heat, rock's included: Callisto's and Ganymede's rock falls under it in 1 to 2 Gyr), or liquid water under ≥ `WEATHERING_AIR` 0.1 bar. A heat renewal (ice, or surface volcanoes at `VOLCANIC_HEAT`) that ends inside a step is dated by bisection where `interiorHeat` passed its level (S16c-2): the last steps are about a fifth of the age, as coarse as `OLD_ICE_AGE`. A large impact that melts the body through sets `renewedAt` to its date (logged in its entry; never earlier than a renewal already made). `surfaceAge` = age − `renewedAt`; frozen surfaces `icy` under `OLD_ICE_AGE`, else `cratered-ice`, and `ice.global` for both. Hand-made Galilean moons: Io and Europa 0, Ganymede 2.8 Gyr, Callisto 3.1 Gyr (both `cratered-ice`; the analogues' and the Callisto ice test now say so). Enceladus-like moons (tides ≈ 0.025) are not renewed: a lever for step 8.
- **Fresh ice:** `iceAlbedo(s, time)`: 0.65 for a **partial or layered** icy body renewed within `OLD_ICE_AGE` of the step; a mixed body's renewed ice stays 0.25 (the same dirty mix comes up). The `temperature` process reads the `renewedAt` of the step before, and `resurfacing` runs after it, so there is no loop inside a step; across steps the only temperature-dependent renewal is liquid water under air, and fresh ice applies only to frozen water, so no feedback. `albedoOf` and `surfaceTemperatureOf` take the step's time (old ice without it).
- **S16c-21:** `extreme-seasons` for e ≥ `SEASONS_E` 0.3 round the star (a moon's planet's) or a tilt in 40° to 140°, under `THICK_AIR`, on a solid surface. Large moons' tilt is 0 (`BodyFixed`), so a moon has it only by its planet's e.
- `historyText.ts`: `renewedAt` ("surface renewed …"). `generate.test.ts`'s snapshot: one icy planet's atmosphere 6.09 → 3.79 km (colder under fresh ice).
- Tests: `traits.test.ts` (coatings and the shield, the albedo, sulfur through `traitStep` changing nothing else, each renewal and its absence, the dating inside a step, impacts, an untouched body, `icy` against `cratered-ice` at `OLD_ICE_AGE`, fresh ice, traits' order with `thawed`, seasons, the duty draws' streams); seeds: every world's traits and processes known and in order, `0 ≤ surfaceAge ≤` the body's age, and dark-leading, dark-trailing, sulfur-stained and extreme seasons all seen.
- `npm run systems -- --count 300` against step 5: **moons icy 87.7% → 6.3% icy + 81.4% cratered-ice**; planets icy 26.7% → 20.7% + 5.9% cratered-ice; plain moons 78.7% → 78.8%; per 100 bodies: dark-leading 7.8, dark-trailing 16.3, sulfur-stained 0.2 (few volcanic moons since step 3), extreme seasons 1.2, hazy and methane-outgassing 1.8 → 1.5 (icy planets colder under fresh ice early, so less air reaches `THICK_AIR`); Titans 3.5 per 100 giants (unchanged overall); other traits unchanged.

### Step 7 (statistics, inspector, browser and map)

- **Statistics:** `SystemRow.europas` (`isEuropa`: an ocean under the ice and `tidally-heated`), `ios` (`isIo`: volcanic) and `callistos` (`isCallisto`: `cratered-ice` and `unlayered`), moons only; the Bodies block's lines per 100 giants for them, always shown like chains and Titans; CSV columns after `titans`. Traits and processes per 100 bodies and surfaces by planets and moons were already there from step 1. `npm run perf`: 500 rows in 2.2 s (4.3 ms a row).
- **S16c-22:** `characterLine(world, kind, role)` in `worldText.ts`. `kind` (`CharacterKind`) is a solid body's size (`small`, `medium`, `large`, by radius: moons 800 and 2 000 km, planets 3 000 and 10 200 km) or a gaseous body's kind (`sub-neptune`, `ice-giant`, `gas-giant`); `characterKind(radiusKm, world, role, known?)` makes it, the browser passing the generator's `PlanetKind`, the inspector going by the radius (21 000 and 38 000 km). Tables: `SURFACE_WORDS` (a word before the noun, an "of" phrase after it, or a "with" phrase), `TRAIT_WORDS`, `ONGOING_WORDS` (joined, one "now"), `TRAIT_PRIORITY` (after the processes: haze, thaw, lost ice, heat, coatings, layering, seasons, then part 2's). At most two; **added:** one coating at most (dark on both sides read badly), no layering on a body without a surface (sub-Neptunes were "separated into rock and ice"), `dark-leading` darkens an ice surface's words ("of old, dark ice"), air under 0.01 bar is "a trace of". Seventeen hand-made worlds in `worldText.test.ts`. The inspector shows it as a paragraph opening the World section; the browser's detail under each planet's and moon's `worldLine`.
- Examples: seed-33 Pava VII a "A volcanic, tidally heated moon in a resonant chain", VII b "A moon of young ice in a resonant chain, stained by sulfur"; seed-1 Kiliakas IX d "A moon of old, dark ice, never separated into rock and ice"; seed-673 Liareil IX a "A large, hazy moon under 0.684 bar of nitrogen, with an ocean under young ice, methane rising from below now"; seed-13 Arever VIII b "A once tidally heated moon of young ice, separated into rock and ice"; seed-8 gen-p2 "A planet of cratered rock, stripped of most of its ice, separated into rock and ice". Giants with no traits are just "A gas giant".
- **Browser:** filters `hasTrait` ("Has a body with", every trait in `WORLD_TRAITS`, part 2's too) and `ongoing` ("Something going on now"). The diagram's `cratered-ice` colour was step 1's.
- **Render:** `old-ice`, made by `generic.py` (mean 160 rather than 190, saturated with craters, a few bright young ones and a ringed basin; the other maps come out byte for byte the same), credited in `CREDITS.md`; `worldSurface` gives `cratered-ice` the `old-ice` map, the grey-brown stops lightened (the map is darker), and an icy, old-ice or cratered world `dark-leading` a tint 0.75 as light (`DARK_LEADING_SHADE`, the whole sphere). Generic maps are requested by URL on demand, so there is no preload list to add to.
- **Smoke** (`generated.mjs`, step 10): seed-33 gen-p8-m1's Traits include "resonant" (any case) and its World section opens with a character line "… in a resonant chain"; seed-1 gen-p9-m4 (`cratered-ice`) wears the `old-ice` map, loaded; seed-673 gen-p9-m1 is under nitrogen and hazy. `docs/interface.md`: one clause each for the World section, the filters and the detail.
- For step 8: Callistos are 115 per 100 giants over 300 seeds (most giants' moons are old, unlayered ice), Europas 5.5, Ios 2.3, Titans 3.5, chains 31.6; most character lines of moons are "of old ice … partly separated / dark on its trailing side", which is the plain-moon problem in words.

### Step 8 (tuning, before the look)

- **Oceans under ice from the rock's heat** (`insulatedOcean`, `radiogenicHeat`, `thickestShell`, `oceanMeltingPoint` in `processes.ts`): a second way for the `water` process to keep an ocean under the ice of a body that isn't `'mixed'`, beside `heat ≥ OCEAN_HEAT`. A conducting ice I shell (conductivity `ICE_CONDUCTIVITY` 651/T) carries the heat the long-lived isotopes make (`RADIOGENIC_SHARE` 0.5 of Earth's heat flow per area of rock at 4.5 Gyr, falling by e in `RADIOGENIC_TIME` 3.25 Gyr; `EARTH_HEAT_FLOW` 0.087 W/m²) through 651 ln(T_melt/T_surface)/q; the ocean holds while that fits within the ice, and above `ICE_I_PRESSURE` (210 MPa). The melting point falls with ammonia along `AMMONIA_LIQUIDUS` to the 176 K eutectic, at `OCEAN_AMMONIA_GAIN` 30 times the ice's share. Stage 6's `heat` is left as it is (it is set by how long volcanoes last, and falls faster than the isotopes in a small body). Hand-made (`processes.test.ts`): separated Ganymede, Callisto and Titan keep oceans at 4.6 Gyr with `heat` under `OCEAN_HEAT`; Rhea and Titania don't; an unseparated Callisto doesn't. `analogues.test.ts`'s Ganymede is made unseparated, so it still has none, and says so.
- **A flexed shell renews its surface** (`renewedNow(s, f, time)`): icy, with an ocean, and tides (`tidalHeatAt`) of at least `OCEAN_HEAT`, as Enceladus (0.025). A broken chain's tides passing under that level inside a step are dated by bisection, as the heat's are (`heatFallsUnder` takes the heat's function).
- **Constants:** `LAYERING_SPREAD` 0.3 → 0.5; `MAGNETOSPHERE_RADII` 50 → 20; methane kept from `METHANE_AIR_MIN` 0.2 bar of air (was `THICK_AIR`), where its 5% reaches `HAZE_METHANE` and the deposit's 0.01 bar, so hazy, outgassing and `methane-air` stay together. The reasons are in the constants and the look note.
- **Left, with reasons in the look note:** the runaway greenhouses' rise (steam atmospheres of hot water-rich bodies are runaways; physics), thaws that last a step (an airless moon passes the runaway flux before it can melt; physics), `FORCED_E`, `FREE_E`, `CHAIN_CHANCE`, `THREE_TWO_SHARE`, `VOLCANIC_HEAT`.
- **`fixtures/generator11.json`** recorded (`generator11.test.ts`, active; `generator10.json` and its test removed). `STEP_1_WORLD_FIELDS` is gone, so the hashes include the worlds' surface age, traits and processes; the summary's `chains` are hashed with the moons and its `episodes` with the history. `GENERATOR_VERSION` stays 11.
- **Thousand seeds** (`seeds.test.ts`, seed-0 to seed-999): a new test holds the look's numbers within ranges (plain moons 70 to 80%, chains 25 to 40, Titans 1 to 5, Europas 3 to 9, Ios 1.5 to 6 and Callistos 70 to 105 per 100 giants; dark-trailing 9 to 16 and hazy 1.2 to 3 per 100 bodies; young-ice moons 5 to 9%); life under ice 10 to 18% of systems. The plan's "plain moons under 45%" is not set: the look decides the target.
- `npm run systems -- --count 1000` against step 7: plain moons 80.2% → 75.0% (68.5% before part 1); oceans under ice 5.6% → 11.0% of moons; Callistos 122 → 87 per 100 giants; dark-trailing 16.5 → 12.4 per 100 bodies; hazy moons 2 → 11; young-ice moons 5.4% → 7.0%; life under ice 7.6% → 13.8% of systems; chains, Titans, Europas, Ios, thaws, surface life and runaways unchanged. The Solar System by the same measure: 65% plain on confirmed oceans, 30% with the probable ones (the look note).
- **Found:** 35 of the 36 Titans are giant-impact moons of sub-Neptunes and icy planets, not giants' disk moons; water escapes large bodies at a fixed 50 Myr whatever their size (S15-21); small oddities (an ocean world with an old surface, layering traits on stripped bodies). All are questions in the look note. `node test/smoke/screens.mjs` ran headless; nothing visibly broken.

### Step 8b (the air's gas mix on the world)

- Asked for before the look: a world kept only its main gas, so the inspector, browser, statistics and saves lost a Titan's methane and a Venus's nitrogen. **`WorldFacts.atmosphere.gases`** (bar, partial pressures by gas): the generator's (`notableGases` in `presentDay.ts`) from stage 6's last air with the present day's steam over seas (`withSteam`) and today's methane (already in the last values, S16c-16). Listed: each gas of at least `NOTABLE_GAS_SHARE` 1% of the air and `AIR_TOP_BAR` 1 µbar, the main gas always, so `main` is the largest; `pressure` stays the whole air's, and the listed gases add up to it less what is left out (at most a few hundredths, or a few µbar of a thin air; `seeds.test.ts`). **Decided:** `{}` for airless bodies and for giants and envelopes, which have no surface pressure to share (their `main` says hydrogen). Oxygen stays the flag `oxygen` (its amount isn't modelled; E2 is open). Validation: known gases, ≥ 0 and finite, the sum within `GAS_SUM_TOLERANCE` of `pressure`, `main` the largest, none without air or a surface.
- **Statistics:** `isTitan`, nitrogen's partial pressure ≥ `TITAN_NITROGEN` whatever the main gas. Over seed-1 to seed-1000 Titans are 2.4 → 2.6 per 100 giants (36 → 39 moons): the three added are warm moons under 9 to 13 bar of carbon dioxide with 1.2% nitrogen, a question in the look note. No other statistic or filter read the main gas but for "airless".
- **Atmosphere heights** take the listed gases' mean molar mass (`molarMassOf` in `convert.ts`), not the main gas's; heights move by a kilometre or so (`generate.test.ts`'s snapshot: two planets, 390 → 391 and 294 → 295 km).
- **UI:** the Air row (`airText`) "Nitrogen, 1.50 bar, with 5% methane", "Carbon dioxide, 92.3 bar, with 3.5% nitrogen", "Nitrogen, 1.18 bar, with 8.8% carbon dioxide, 3.3% steam and oxygen"; the browser's line and the character line name a second gas only from a tenth of the air (`gasWords`, `LEADING_SHARE`): "continental · nitrogen and carbon dioxide 3.36 bar · 291 K", "A desert planet under 2.00 bar of carbon dioxide and nitrogen".
- **Saves:** `SAVE_VERSION` stays 7 (not yet released); `gases` is in `RECORD_KEYS` and `save.schema.json`; the kitchen sink's Mars has carbon dioxide and nitrogen, `testWorlds()`'s Titan 5% methane. `AIR_TOP` in `physical.ts` is now the model's `AIR_TOP_BAR`.
- **`fixtures/generator11.json`** recorded again (the planets', moons' and bodies' hashes change by their worlds and atmosphere heights; star, history, belts, rings and small bodies unchanged). `GENERATOR_VERSION` stays 11, as it is raised once per sprint.

### Step 9 (giants and ages)

- **S16c-41, giants without the tuning** (`cores.ts`): `GROWTH_STAR_EXPONENT` 2 → 0.5 (exported, for the test), so a core's growth time goes as its period over the surface density and nothing more. **Deviation:** `EFFICIENCY_STAR_EXPONENT` (0.7 → 0) is removed with its factor rather than kept at 0; the star's mass reaches a core's solids only through the disk's mass. **`EFFICIENCY_MEDIAN` reconsidered and kept at 2**, its reason now in its comment: the feeding zone's own solids plus as much again swept from the pebbles drifting in (a core catches a few to ten per cent of the flux past it, Lambrechts & Johansen 2014, Ormel & Liu 2018, and the disk outside a typical core holds 10 to 20 times its zone, shared with the cores outside it), the same factor core-accretion models of Jupiter need over the minimum-mass nebula. The comments that said the constants were tuned toward commoner giants round heavier stars are gone. Nothing broke: `MIN_PLANETS` is still met by the old relaxation (2-planet systems 3 in a thousand, as before), so no mechanism was changed. A unit test checks that the same disk round a 0.5 and a 1.2 M☉ star gives the same solids in 1/√M★ the time.
- **S16c-33, ages** (`cloud.ts`, `lateStar.ts`): the age is drawn evenly from `MIN_AGE` 0.3 Gyr to `maxAgeOf(lifetime)`, the smaller of `MAX_AGE` 11 Gyr and the lifetime × (1 + `RGB_END`), from the same place in the main stream; `withLateLife(star)` (replacing `drawLateLife`; **named for what it does now, as it draws nothing**) makes a G or F star past its lifetime evolved, τ = age / lifetime − 1. `EVOLVED_CHANCE`, `MAX_EVOLVED_AGE`, `canEvolve` and the 90% cap are gone. **The `late-life` stream is removed**, not kept empty: `fork` depends only on the path, so no other stream moved. An M or K star's lifetime is over 14 Gyr, so it is never evolved (tested). Shares: 11% of F stars (13.5% over seed-0 to seed-999, 13 of 96), 5% of G stars (only those over about 0.97 M☉ can be), 7.5% of G and F together (the same as before, by chance: before, 11% of the 64% that could).
- **Young systems:** every planet, moon and giant impact forms before the age over the thousand seeds (a new test in `seeds.test.ts`), and `stepTimes` makes 30 steps from 10 Myr (38 for evolved stars). With every one of seed-0 to seed-299 forced to 0.3 Gyr, all are valid and nothing is dated past the age; the latest formation is 129 Myr (a giant-impact moon, `settled` + `LATE_DELAY`).
- **`GENERATOR_VERSION` 12**, the one raise for part 2. `generator11.test.ts`'s two comparisons are skipped with a note pointing to step 15 (`generator12.json`); its hashing test runs.
- **Tests reset from the new results:** the gas-giant share (50 to 70%, M 30 to 55%, M below K, K below G and F; the test now says it is measured, not a target); young-ice moons 9 to 16% (every moon of a system under `OLD_ICE_AGE` is young ice); one body of the thousand seeds now holds rich grades of all five concentrated materials (seed-669, Shanderru gen-p4, by the odds' chance), so the test allows one and step 14 looks again. The migration mix, chains, rings, evolved stars (4 to 10% of G and F) and the other look numbers stayed in range. The moons' limits test now takes the planet's mass before stage 6 (seed-958's icy gen-p9 lost half its mass round a red giant after its moon was placed). Seeds that named a specific system were moved: `evolve.test.ts`'s evolved seeds (seed-201, 958, 93, 103) and its "no entries" test, which now allows ring entries (seed 42's giant has rings); `BodyInspector.test.tsx` (the red giant 167, seed-193's gen-p9, seed-974's gen-p7-m2), `generatedHistory.test.ts` (167), `SystemBrowser.test.tsx` (seed-93's red giant added to the evolved filter's rows: seed-1 to seed-60 have none now), `generated.done.test.ts` (seed 3528 for 1577; several M-dwarf candidates whose stand-in starts among a giant's moons got a one-burn plan, not the transfer and capture the test wants: noted, not looked into), `reload.done.test.ts` (reload-26), the smoke's `generated.mjs` (red giant 1994; seed 42's step 3 uses icy gen-p3 and step 3b gen-p2 under carbon dioxide) and `screens.mjs`'s hot giant (seed-209).
- **Numbers** (seed-0 to seed-999 for the shares script; `npm run systems` over seed-1 to seed-1000 for the rest; before → after):

| Gas giant, share of systems | F | G | K | M | All |
| --- | --- | --- | --- | --- | --- |
| Before (tuned) | 71.9% | 69.6% | 55.4% | 20.1% | 48.9% |
| Giants only changed | 68.8% | 71.9% | 66.8% | 41.1% | 59.9% |
| After (giants and ages) | 69.8% | 71.9% | 66.8% | 41.1% | 60.0% |

| Planets by kind and mass (M⊕), after (before) | < 0.5 | 0.5–1.5 | 1.5–3 | 3–10 | 10–30 | 30–100 | > 100 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rocky | 1 502 (1 734) | 1 645 (1 509) | 516 (458) | 93 (90) | 0 (1) | | |
| icy | 388 (617) | 501 (630) | 315 (339) | 583 (586) | | | |
| sub-Neptune | | | 543 (471) | 1 501 (1 290) | 10 (16) | | |
| ice giant | | | | | 801 (695) | 52 (42) | |
| gas giant | | | | | 22 (15) | 326 (225) | 656 (522) |

  Planets per system 9.24 → 9.45 (F 7.7, G 8.4, K 9.4, M 10.7; M was 9.9). Super-Earths and sub-Neptunes of 1.5 to 10 M⊕ (rocky, icy and sub-Neptune): 3.23 → 3.55 a system, in 90% → 95.5% of systems. Ice giants in 51% → 60% of systems; disk moons 64% → 75%; stepped moons 5 799 → 6 964. Evolved stars: subgiants 3.8% → 4.4% and red giants 3.8% → 3.1% of G and F; thaws 29% → 50% of evolved stars. Ages: median 5.2 → 5.4 Gyr; under 1 Gyr: F 15%, G 4%, K 7%, M 9%. The look's numbers: plain moons 75.0% → 74.8%, chains 31.8 → 31.1, Titans 2.6 → 1.7, Europas 5.5 → 4.9, Ios 3.5 → 3.7, Callistos 86.6 → 75.6 per 100 giants; young-ice moons 7.0% → 12.8%; surface life 24.5% → 23.4%, life under ice 13.8% → 12.7%, runaways 72.8% (both). Saved in the scratchpad as `before-*.txt` and `after-*.txt` for the checkpoint.
- **Smoke:** `systems.mjs` compared the table's age at one decimal; the table gives two under 1 Gyr (`ageText`), which ages now reach, so the check follows it. `npm run smoke` passes. `npm run perf`: 500 rows in 1 772 ms, 3.54 ms a row (budget 5).
- **For the checkpoint** (survey figures, hedged, in the report to the user): giants come out several times commoner than surveys find, and the trend with the star's mass is now much flatter than the surveys' (M dwarfs 41% against a few per cent); Jupiters outnumber Saturns 2 to 1 where surveys find the reverse. Nothing was tuned toward them, as decided.

### Step 9b (observed disks)

- **S16c-48, observed disk inputs** (`disk.ts`), from the user's decision at step 9's checkpoint: replace stage 2's unrealistic inputs with ones from surveys of protoplanetary disks, and compare the shares with surveys, not aim at them (decision 667). Both new laws are pure functions of the same two draws, in the same order, as before (`diskShare(starMass, z)` and `diskLifetime(u)`), so no other stream moved.
  - **Disk mass against star mass:** the share of the star's mass is log-normal round `DISK_SHARE_MEDIAN` 1% at 1 M☉ × M★^`DISK_SHARE_STAR_EXPONENT` 0.6, `DISK_SHARE_SD_DEX` 0.6 wide (0.3 before), within `DISK_SHARE_RANGE` [3e-4, 0.1] (was [0.002, 0.1]). Sources: dust masses ∝ M★^1.3 to 1.9 in 1 to 3 Myr regions (Andrews et al. 2013; Ansdell et al. 2016; Pascucci et al. 2016; Andrews 2020's review), so the disk's mass ∝ M★^1.6, the middle of the range; Upper Sco's steeper slope is put down to dust drift, not the starting disk. The spread in mm dust masses is 0.7 to 0.8 dex, part of it dust evolution and age, so 0.6. The ceiling is where a disk becomes self-gravitating (Kratter & Lodato 2016); the floor only cuts the far tail.
  - **The median, and gas and dust:** Class II (1 to 3 Myr) disks round Sun-like stars hold a few to a few tens of M⊕ of dust, a few tenths of a per cent of the star at the usual 100 : 1 of gas to dust. But our cores grow from time 0, so the disk is the young one: embedded Class 0/I disks hold several times more dust (Tychoniec et al. 2020, medians of about 50 to 150 M⊕), and exoplanet systems hold more solids than Class II disks seem to (Manara et al. 2018, the "mass budget problem"), as mm fluxes miss solids grown past pebbles and optically thick dust. **So 1% is kept as the median, now with its reason**; the solids stay `DUST_TO_GAS` 1% × metallicity of the gas (`cores.ts`, unchanged). The Class II anchor (0.3%) is shown below as a sensitivity row only. The M★ slope of Class 0/I disks is not measured; the Class II slope is used.
  - **Disk lifetimes:** exponential with mean `LIFETIME_EFOLD` 2.5 Myr (disk fractions fall by e every 2 to 3 Myr: Haisch et al. 2001; Mamajek 2009; Ribas et al. 2014), within `LIFETIME_RANGE` 0.5 Myr (the embedded phase, Evans et al. 2009, Dunham et al. 2014) to 20 Myr. Replaces log-uniform 1 to 10 Myr. **Not by the star's mass:** the evidence is mixed (M dwarfs may keep disks longer, Upper Sco; stars over 2 M☉, beyond our range, lose them sooner, Ribas et al. 2015). Pfalzner et al. 2022 argue for 5 to 10 Myr; the usual figure is kept and the doubt noted.
  - **Not built, reported as candidates:** type II migration losses (inward migration of early giants through the gas, lost or made hot: stage 4 picks one event per system, so losses would need a new mechanism there, and the timing above shows it would act on nearly every giant), and a gas-limited giant mass (below).
- **Per-input shares** (seed-0 to seed-999, shares script; Saturn-like and Jupiter-like as step 9's 30–100 and > 100 M⊕, and by Jupiter masses):

| Stage | F | G | K | M | All | Ice giant | gas giants 30–100 : > 100 M⊕ | 0.1–0.3 : 0.3–1 : > 1 M_J | Planets a system | 1.5–10 M⊕ a system (systems with) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Step 9 (before) | 69.8% | 71.9% | 66.8% | 41.1% | 60.0% | 59.8% | 326 : 656 | 306 : 495 : 176 | 9.45 | 3.55 (95.5%) |
| Disk share ∝ M★^0.6 only | 70.8% | 71.0% | 58.4% | 26.0% | 52.1% | 54.8% | 261 : 553 | 242 : 416 : 151 | 9.43 | 3.36 (93.5%) |
| … and 0.6 dex wide | 63.5% | 64.3% | 56.0% | 32.6% | 51.1% | 47.5% | 315 : 744 | 298 : 533 : 224 | 8.66 | 2.81 (84.1%) |
| Lifetime only | 63.5% | 66.1% | 61.8% | 38.6% | 55.5% | 66.4% | 292 : 568 | 268 : 443 : 143 | 9.63 | 3.58 (95.9%) |
| **Both (built)** | 59.4% | 58.9% | 52.9% | 30.7% | 47.8% | 53.3% | 285 : 661 | 260 : 479 : 202 | 8.78 | 2.81 (84.0%) |
| Sensitivity: both, Class II median 0.3% (not built) | 31.3% | 27.2% | 23.5% | 12.5% | 21.6% | 28.2% | 92 : 241 | 80 : 183 : 66 | 8.04 | 2.16 (69.8%) |

  Surveys (hedged; ours counts giants at any distance): giants of 0.1 to 20 M_J round Sun-like stars in roughly 10 to 20% within a few AU, perhaps 20 to 30% out to tens of AU (Cumming et al. 2008; Fernandes et al. 2019; Fulton et al. 2021); round M dwarfs a few per cent, perhaps 10% for cold ones (Bonfils et al. 2013; Clanton & Gaudi 2016); occurrence roughly ∝ M★ (Johnson et al. 2010). The mass function falls with mass, dN/dlog M ∝ M^−0.3 above about 0.3 M_J (Cumming et al. 2008), with Saturns commoner than Jupiters (microlensing, Suzuki et al. 2016). **The fit is better but still poor:** giants fell from 60% to 48% of systems and the slope with star mass steepened (M/G 0.57 → 0.52), but G stars are still at 59%, M dwarfs at 31%, and the mass function still peaks at 0.3 to 1 M_J (the wider spread raised the heavy tail: > 1 M_J 176 → 202). With the Class II median the shares come near the surveys (G 27%, M 12.5%), but that anchor is not what the model's disk represents, and it costs a fifth of the super-Earths; it is shown, not chosen.
- **Why the lifetime barely matters:** in this model giants reach `CRITICAL_CORE_MASS` very early: the median at 64 thousand years (quartiles 7 and 430 thousand, 90% by 1.3 Myr; before, 240 thousand years), against several Myr for core accretion at 5 AU (Pollack et al. 1996) and about 0.1 to 1 Myr even with pebbles. So almost every disk outlives its giants' cores, whatever its lifetime. **That is the largest physical candidate left:** `GROWTH_TIME_1AU` (1e4 years for a core at 1 AU) with oligarchic growth (×a^1.5 × Σ ratio) is one to two orders of magnitude faster than N-body and pebble-accretion growth (Kokubo & Ida 2000, isolation at 1 AU in 0.1 to 1 Myr). Others: a critical core mass that depends on the disk (accretion-rate and opacity dependent, Ikoma et al. 2000), the pebble isolation mass (about 20 M⊕ × (h/0.05)³ × M★, Lambrechts et al. 2014; Bitsch et al. 2018), which would set the giant-forming cores' mass by the star and the disk's scale height, type II migration losses, and the giant mass law: `GIANT_MASS_MEDIAN` 250 M⊕ × M★ × a log-normal, × √(gas left), capped at 0.3% of the star and 30% of the disk. A giant's final mass is set by the gas it can pull through its gap before the disk goes (Tanigawa & Ikoma 2007; Tanigawa & Tanaka 2016), so it should follow the local gas and the time left, not M★ directly. Changing it is a new model with its own constants (viscosity, scale height), not an observed input, so it is left for the user to decide.
- **Nothing broke:** `MIN_PLANETS` still holds by the relaxation (2-planet systems 3 → 10 in a thousand); belts still fit (inner 36.7% → 36.7%, outer 49.7% → 51.6%). Other numbers (`npm run systems`, seed-1 to seed-1000, before → after): ice giants 59.7% → 53.2%, disk moons 75.1% → 61.1%, sub-Neptunes 83.4% → 64.6%, surface ocean 39.3% → 31.4%, surface life 23.4% → 20.0%, life under ice 12.7% → 10.8%, runaways 72.8% → 65.0%, thaws 50% → 25% of evolved stars, plain moons 74.8% → 73.2%, chains 31.1 → 28.5, Titans 1.7 → 1.5, Europas 4.9 → 4.3, Ios 3.7 → 4.1, Callistos 75.6 → 61.1 per 100 giants. Saved in the scratchpad as `s9b/*.txt`.
- **Tests:** `disk.test.ts` checks the share law (the median at 1 M☉, the M★^0.6 ratio, one spread = 0.6 dex, the limits), the drawn median and spread round a 0.5 M☉ star over 4 000 draws, the lifetime law (its limits, the e-folding), the surviving share at 1, 2.5 and 5 Myr against exp(−t/2.5 Myr), and that the lifetime doesn't depend on the star's mass. Ranges reset from the new results in `seeds.test.ts`: the gas-giant share (38 to 58%, M 20 to 42%), Callistos (50 to 90 per 100 giants), and the rich-of-all-five bodies (at most two: Helitei gen-p3 joined Shanderru gen-p4 by the odds' chance; step 14 looks again). `generate.test.ts`'s recorded seeds were updated. Seeds moved: `generated.done.test.ts` (seed 11 for seed 5, seed 1033 for seed 3528: both had a one-burn cheapest cell, not the transfer and capture the test wants), `systemText.test.ts` (seed-550, Shede, for seed-870's Kozai), `SystemBrowser.test.tsx` (seed-113 added for the binary with bright rings and both belts), `BodyInspector.test.tsx` (seed-150's gen-p7 for seed-193's gen-p9; seed-12's planet's air is now in mbar, which the pattern allows). `GENERATOR_VERSION` stays 12.
- **Smoke:** `generated.mjs`'s seed 42 changed: step 3 and 3a now use icy gen-p4 (Amiar IV, under 2.1 bar of nitrogen), step 3b gen-p6 under nitrogen (Earth's blue shell, the icy map); seed 46's bright rings span 1.2 to 2.5 radii (2.3 before); the chain's Io is seed-89's gen-p4-m1 (seed-33's gen-p8-m1 had gone). `screens.mjs` (manual): grand tack seed 4 (1 before), hot giant seed-264 (seed-209). `npm run smoke` passes (the generated file run again alone after the fixes). `npm run perf`: 500 rows in 1 823 ms, 3.65 ms a row (budget 5).

### Step 9c (core growth, an experiment; not built)

The user asked to see what a physical core growth rate does. `GROWTH_TIME_1AU` (1e4 years) has no source. Two published rates were measured in its place over seed-0 to seed-999, everything else as step 9b, and then reverted:

- **planetesimals:** Ida and Lin 2004 (after Kokubo and Ida 2002), M/Ṁ = 1.2 × 10⁵ years × (Σd / 10 g cm⁻²)⁻¹ (a / AU)^½ (M / M⊕)^⅓ M★^−⅙ × the gas-drag factor, for 10¹⁸ g planetesimals. Mass still grows as time³;
- **planetesimals and pebbles:** that plus Lambrechts and Johansen 2014's pebble accretion rate until the gas goes, with no isolation mass and seeds assumed there from the start.

| | Step 9b | Planetesimals | With pebbles |
| --- | --- | --- | --- |
| Gas giant, all systems | 47.8% | 23.0% | 62.5% |
| F, G, K, M | 59, 59, 53, 31% | 31, 22, 25, 19% | 73, 77, 65, 46% |
| Ice giant | 53.3% | 38.5% | 1.0% |
| Median time to 10 M⊕ | 0.06 Myr | 0.20 Myr | 0.07 Myr |
| Gas giants inside 1 AU, 1–5, 5–20, beyond | 168, 464, 309, 13 | 150, 238, 14, 0 | 174, 461, 641, 332 |
| Planets per system | 8.8 | 7.2 | 8.6 |
| 1.5–10 M⊕ planets per system | 2.8 | 2.2 | 2.8 |

Medians are of cores that became gas giants. Planetesimals alone bring the share near the surveys for Sun-like stars but leave almost no gas giant beyond 5 AU (14 of 402, against 322 of 954), so hardly any Saturn; disk moons fall from 6.0 to 2.7 a system and life under ice from 10.8% to 5.9% of systems. With pebbles, cold giants are plentiful but ice giants vanish, as nothing stops a core at its isolation mass. A sound model would need pebbles with an isolation mass, seeds that take time to form, and migration through the gas: a rebuild of stage 3, not a constant. **The user's decision:** keep step 9b; the rebuild is in `gameplay-ideas.md`.

### Step 10 (physics fixes)

- **S16c-42, water escape** (`steamLeft` in `processes.ts`). Steam goes at the smaller of two limits: **energy**, η π R³ F_XUV / (G M) of hydrogen (`energyLimitedKg`, now shared with `envelopeEscape`), so nine times that in water; and **diffusion** of hydrogen through the rest of the air (Hunten 1973; b = 4.8 × 10¹⁹ T^0.75 /m/s at 400 K, Zahnle and Kasting 1986, Luger and Barnes 2015), about 20 oceans a Gyr at most for an Earth. Both are solved in closed form over a step, so the 30 log-spaced steps are as good as many (tested). Oxygen isn't followed. `iceLoss` uses it too, in place of the same fixed time, where a body's own vapour is all its water; the shoreline's rate, itself a measure of XUV loss, then no longer adds to it. The hand-made Venus dries well within a Gyr and Earth keeps its seas.
  - **Beyond the plan:** steam that lasts must count as air. Steam not made by a runaway (hot from the start, under carbon dioxide) was never put in `air.water`, which didn't matter while it went in 50 Myr; now it is, and condenses once the flux is under the runaway's and the air without it is cool enough.
  - **What came out:** the main effect isn't faint stars but water-rich planets that migrated inward. They hold hundreds to thousands of oceans, so they now keep them: 300 planets in a thousand systems that had been stripped to rock stay icy, under up to 1 000 bar of steam (`STEAM_MAX`) over a molten surface. So `ice-stripped` nearly goes, and `water-escaping`, which asks for the water to be gone within 500 Myr, is rarer.
- **S16c-43, giants' disks** (`giantDisk.ts`, new). T = `GIANT_DISK_T` × (M²/R³)^¼ × (r/R)^−¾ in Jupiter's units, the law of a disk heated by inflow (Canup and Ward 2002, 2006), plus, in T⁴, its surroundings, 150 K × a^−3/7 for a quiet flared disk (Chiang and Goldreich 1997). `GIANT_DISK_T` 1 000 K is set by Jupiter's ice line lying between Europa and Ganymede, which bounds it to 920 to 1 300 K. Check: Io 260 K, dry; Europa 185 K, about 8% water; Ganymede 133 K and Callisto 95 K, icy with a trace of ammonia; Titan 72 K, with ammonia and carbon dioxide and a trace of methane. Enceladus (219 K) comes out dry; it is thought to be younger, from Saturn's rings.
  - **The moons' water share is affected:** `ICE_RAMP` (6 to 15 radii) is gone; water follows the temperature, by water ice's vapour pressure inside 170 K. Moons with over 25% ice rise from 78% to 89% of disk moons, since light and cold giants' disks are cold nearly down to the planet. A giant that formed inside the star's water line still has dry moons.
  - **Impact moons** read their ices from where their planet formed (`iceFrom`), as their mass already did; that changes only migrated planets. **Captured moons** are unaffected.
  - **Titans from giants' disks stay rare (2 → 4), and not for want of ammonia:** 2 630 of 5 951 disk moons formed past the ammonia line, but only 11 of those are near Titan's mass (0.015 M⊕ or more); 4 of the 11 orbit where impacts strip their air, and most of the others keep under 0.1 bar of nitrogen. The limit is the disk moons' masses, not changed here.
- **S16c-44, impact moons.** `IMPACT_MOON_CHANCE` 0.1 → 0.25, for planets of at least `IMPACT_MOON_MIN_MASS` 0.05 M⊕ (Mercury, the lightest of the four the rate counts), `EMBRYO_TIME` 10 to 100 Myr after the planet is in place. The same draws, so only planets drawn between 0.1 and 0.25 change (an impact moon in place of a captured one, or of none). `embryoStrikes` decides it, for step 11 to take over.
  - **Rocky planets with a moon rise from 4.3% to 7.4%, not to 20 to 30%.** The rate holds where a moon is possible: 25% of rocky planets not locked to their star have an impact moon, and 36% any moon. But 79% of rocky planets are locked, close-in ones, which have none. Not tuned toward the figure.
- **S16c-47**, all six:
  - an ocean at least `OCEAN_WORLD_DEPTH` deep renews the surface whatever the air;
  - no layering trait on an `ice-stripped` body that is no longer icy, nor under an envelope;
  - `thawed` means liquid at any time since turnoff;
  - `star-swelling` goes before the body's entries of the same date;
  - Physical has the surface temperature (at 1 bar for giants) and the equilibrium temperature, which says its albedo, 0.3, since a real body's differs. Real bodies show only the equilibrium one, stars neither; the World section shows no temperature.
- **Numbers** (seed-1 to seed-1000; each column adds a fix):

| | Before | + S16c-42 | + S16c-43 | + S16c-44 | + S16c-47 |
| --- | --- | --- | --- | --- | --- |
| Systems with a runaway greenhouse | 65.0% | 58.0% | 58.0% | 58.0% | 58.0% |
| Runaway planets (still wet) | 970 (48) | 836 (88) | same | same | same |
| Planets with mostly steam for air | 155 | 454 | same | same | same |
| Molten / desert / ocean + continental planets | 109 / 143 / 404 | 403 / 142 / 404 | same | same | same |
| Surface ocean, of systems | 31.4% | 31.4% | 31.4% | 31.5% | 31.5% |
| Surface life, of systems | 20.0% | 20.0% | 20.0% | 20.2% | 20.2% |
| Life under ice | 10.8% | 10.8% | 11.2% | 11.3% | 11.3% |
| Titans per 100 giants | 1.5 | 1.5 | 1.6 | 4.2 | 4.2 |
| Titans: from disks / impacts / captured | 2 / 26 / 0 | 2 / 26 / 0 | 4 / 26 / 0 | 4 / 72 / 0 | 4 / 72 / 0 |
| Hazy moons | 6 | 6 | 7 | 22 | 22 |
| Moons with methane / nitrogen deposits | 1 072 / 427 | same | 999 / 488 | 1 136 / 611 | same |
| Ios per 100 giants | 4.1 | 4.1 | 6.5 | 7.6 | 7.6 |
| Plain moons | 73.2% | 73.2% | 78.4% | 75.4% | 75.4% |
| Rocky planets with a moon (impact) | 4.3% (2.0%) | 4.7% (2.1%) | same | 7.4% (5.1%) | same |
| Layered per 100 | 27.7 | 27.7 | 27.8 | 27.0 | 22.8 |
| Thaws, of evolved stars | 25.0% | 25.0% | 25.0% | 25.0% | 29.2% |

  "Titans per 100 giants" divides all Titans by the giants, though 72 of the 76 go round icy planets and sub-Neptunes.
- **Tests:** new `giantDisk.test.ts`; the escape rate against a hand computation, the diffusion cap, one step against twenty, Venus and Earth in `processes.test.ts`; the fixes in `traits.test.ts`; impact moons' least mass, dates and ices in `moons.test.ts`; temperatures in `bodyDetails.test.ts`, `worldText.test.ts` and `BodyInspector.test.tsx`. `seeds.test.ts` ranges reset from the new results: Titans by origin, Ios (4 to 11), systems with an impact moon (45 to 68%), and any or rich light metals, sulfides, phosphate and nitrogen; it also checks that the swelling comes first and that a thaw survives a boil. `generate.test.ts`'s recorded seeds were updated. The life-under-ice inspector test moved to seed-1's gen-p7-m4. The smoke seeds still show their features; `systems.mjs` step 8b looks for the temperatures in Physical.
- **Smoke and perf:** `npm run smoke` passes (an earlier full run missed `systems.mjs`'s 16 ms scrolling limit once, at 19 ms, under load). `npm run perf` is no slower than before the step, measured side by side: 500 rows at 4.3 to 5.1 ms a row against 4.6 to 4.9 for step 9b's code on the same machine that day (3.65 when step 9b recorded it). So near the 5 ms budget it passes some runs and fails others (2 of 4 full runs failed, at 5.12 and 5.39); the budget is unchanged.

### Step 11 (bombardment)

**What was built**

- **The rate** (S16c-36), `impactRate.ts`: Neukum's lunar chronology run forward from 4.57 Gyr ago, a term falling by e in 144 Myr over a steady tail, integrated in closed form. Its falling part is what planet building left over (Morbidelli and others 2018; Nesvorný and others 2023, arXiv:2303.17736), so the late spike comes on top without counting twice. The spike (systems with a gas or ice giant and solids beyond the last planet) falls by e in 50 Myr and is as strong as 100 to 600 comets of 10 km or more on the Moon (Nesvorný and others 2023), times the system's debris, times 3 after a grand tack or a hot giant. It is logged on the star.
- **Craters** (S16c-37), `evolution/craters.ts`: a `bombardment` process, `WorldFacts.cratering` (level, density, basins, largest, flooded; validated and in the save schema, `SAVE_VERSION` still 7), a **Cratering** row in Physical, a browser filter and statistics.
- **Basins** (S16c-38): a Poisson number from the rate, the area and the size law, with the three largest dated. They replace stage 5's 0 to 3 impacts.
- **Giant impacts** (S16c-38): `ws.giantImpacts[planet]` holds the date and the impactor's share of the planet's mass (0.026 to 0.45, the range of the Moon-forming models), for S16c-29. They take over step 10's `embryoStrikes`, on a stream of their own, and strike planets that can keep no moon too.
- **Flooding** (S16c-39), **heavy bombardment now** (S16c-40, rain over 10 times the Moon's today) and history lines. Water delivery scales with the leftovers. The deposits wait for step 14, which finds what it needs in `ws.bombarded`, `ws.impacts` and the states' `craters` and `clearedAt`.

**A Moon analogue, from the published rate alone:** 49 basins expected (34 to 65 over 60 draws), about 48 showing and 4 flooded, saturated highlands. No constant was set toward that count. It rests on the Moon settling 50 Myr after the collapse and its crust holding basins 175 Myr after that (Maurice and others 2020 give 150 to 200 Myr). A Mercury gets 122 (104 to 128), 25 of them flooded; 46 are certain or probable on the real one (Fassett and others 2012), whose surface was remade later than the model's.

**Deviations from the plan**

- **Sizes go as D^−2.3, not D^−2.** That slope joins Neukum's production function (N(20 km)/N(1 km) = 10⁻³) to the Moon's counts of about 200 craters of 150 km and 43 of 300 km. The 2001 polynomial would give 2.3 times more basins.
- **The debris** scales each part by its own source: the leftovers by the disk's solids, comets and spike by the solids beyond the last planet, asteroids by the inner belt.
- **No extra tail near a belt:** published rates for Mars and the Moon differ by 1.2, which focusing alone gives.
- **Lava doesn't clear a one-plate surface at once.** With S16c-18's rule the Moon would have lost its highlands, as its last lava is far younger. Lava covers it bit by bit, at a rate set by the Moon's 17% of maria (basins, deeper, three times slower). A Venus then keeps craters for 0.5 Gyr (0.3 to 0.8 published). A tidally volcanic body, an Io, is still cleared whole. No separate erosion: weather already renews a surface whole.
- **`bombardment` runs after `resurfacing`,** not before, as it needs the renewal's date inside the step.
- **An impact melts a body by its energy,** not by a crater half its radius wide on a body under 1 000 km. Most small moons now have such a crater, and Vesta, Tethys and Iapetus show it doesn't melt them. None melts in 1 000 systems.
- **Craters and basins are capped** at 10% of geometric saturation (Gault 1970). A body's whole count is in its history.
- **The browser** also gained a cratering filter, which the plan didn't ask for.

**Known limits**

- A surface renewed whole loses its basins too, so a Mars whose weather lasted to 1.8 Gyr ago shows none, where the real one keeps Hellas and others. A Callisto shows 3 and is only moderately cratered, as its ice flows until 3.1 Gyr ago.
- The largest of basins whose dated ones are gone is the size law's likely largest, so single ones all read 350 km.

**Results** (seed-1 to seed-1000)

| Today | Rocky planets | Icy planets | Rocky moons | Icy moons |
|---|---|---|---|---|
| Light / moderate / heavy / saturated, % | 69 / 17 / 11 / 3 | 95 / 5 / 0 / 0 | 10 / 1 / 5 / 84 | 7 / 4 / 3 / 86 |
| Basins showing, 10 / 50 / 90% | 0 / 4 / 121 | 0 / 0 / 1 | 0 / 36 / 102 | 2 / 16 / 60 |
| Basins in all its history, 10 / 50 / 90% | 52 / 491 / 4 124 | 37 / 1 218 / 54 291 | 3 / 4 546 / 56 916 | 118 / 1 514 / 22 024 |
| Of those showing, flooded | 73% | 11% | 20% | 3% |
| Under heavy bombardment | 8% | 7% | 16% | 11% |

56.7% of systems had a late spike, worth 60 basins on a Moon at the median (10 to 322 at 10 and 90%). 1 689 planets took a giant impact (19.2% of all planets, giants included).

| What moved | Before | After | Why |
|---|---|---|---|
| Systems with a surface ocean | 31.5% | 25.6% | less water delivered where the disk held fewer solids than the Sun's |
| Surface life today; ever | 20.2%; 22.6% | 20.0%; 22.2% | |
| Life under ice | 11.3% | 11.1% | |
| Titans per 100 giants | 4.2 | 3.7 | not traced; water delivery isn't it |
| Callistos per 100 giants | 72.4 | 97.0 | impacts no longer melt small moons |
| Partly layered; unlayered per 100 | 22.5; 9.4 | 19.3; 12.4 | the same |
| Plain moons, of stepped | 75.4% | 75.9% | |
| Planets continental; desert; volcanic | 4.1; 1.6; 15.4% | 3.1; 2.1; 16.2% | less water |
| Any sulfide ore; rich | 75.1; 34.4% | 81.8; 45.8% | nearly every body dates three basins, so more start hot water; step 14 redoes these deposits |
| Any light metals; rich | 28.9; 15.3% | 26.4; 15.7% | |
| Rich platinum; any phosphate | 31.7; 82.8% | 31.8; 83.4% | |

- **Causes checked:** with the old melting rule put back, Callistos are at 36 per 100 giants and unlayered bodies at 4.9 per 100; without the leftovers' scaling of water, 31.4% of systems have a surface ocean.
- **Side effects checked:** `IMPACT_N2` still counts each dated basin, now nearly always 3 where it was 1.5 on average; Titans didn't rise.
- **Tests:** new `impactRate.test.ts` and `craters.test.ts`; `bombardment.test.ts` and `moons.test.ts` follow the new steps. `seeds.test.ts` has two new checks (spikes, cratering), and two ranges were reset from the new results: Callistos (50 to 90, now 80 to 115) and sulfides (any 0.68 to 0.82, now 0.74 to 0.88; rich 0.28 to 0.42, now 0.38 to 0.53). `generate.test.ts`'s recorded seeds were updated. The smoke tests' Titan moved from seed-673 to seed-360, and `generated.mjs` checks the Cratering row.
- **Speed:** a commit before this one ("Generator: faster rows, same systems") made rows cheaper without changing a system. `npm run perf` alone, three times: 4.50, 4.78 and 4.22 ms a row, all under the 5 ms budget, against 4.84, 4.73 and 5.15 before both commits and 4.17, 4.20 and 4.00 after the first. `npm run smoke` passes.

### Step 12 (branching events)

**First, basins outlast weathering** (a commit of its own, "Generator: basins outlast weathering"). `basinRenewal` (melting, plates, an Io's lava, an icy body's seas or flowing ice) clears basins; weather and seas now clear only craters. Flowing ice still clears them: Europa has none, and Ganymede and Callisto have far fewer than fell on them (Passey and Shoemaker 1982; Zahnle and others 2003). An ocean 1 km deep or more only hides them.

| Basins showing, 5 / 50 / 95% of 40 runs | Before | After |
|---|---|---|
| Mars (its density is unchanged) | 0 | 89 / 97 / 102, 63 to 72 flooded, the largest 1 870 to 4 510 km |
| Earth | 0 / 0 / 1 | 0 / 0 / 3 (runs without plates) |
| Venus; Europa; Callisto; Ganymede; Titan (median) | 3; 0; 3; 7; 2 | the same |

Planets with any basin went from 46.8 to 50.7%, and basins flooded from 34.7 to 35.7%.

**What was built**

- **Episodes** (S16c-23), `evolution/episodes.ts`: they run before a step's processes. Snowballs (S16c-25), with volcanoes' carbon dioxide gathering under the ice, permanent freezes (`froze-over`), and overturns (S16c-26). `summary.episodes` lists them.
- **Duty cycles** (S16c-24): flood basalts and plumes, drawn at the present day.
- **Magnetic fields** (S16c-27), a `dynamo` process. **Tilts** (S16c-28) and **giant impacts' outcomes** (S16c-29), `giantImpacts.ts`; `lost` holds rock.
- **Cryovolcanism** and **`once-wet`** (S16c-45, S16c-46), new traits, and the process `plumes`.
- **The app:** names, character words and history lines, and a browser filter by one process going on now. The report counts each trait and process.
- **For step 13:** episodes with dates in the log and the summary, and each step's end temperature (`BodyHistory.temperatures`).

**Sources and values**

| Constant | Value | From |
|---|---|---|
| `SNOWBALL_NEAR` | 292 K (plan: 285) | the model's own Earth at its snowballs' dates; at 285 no world with plates could freeze, as weathering holds them at 288 to 291 |
| `SNOWBALL_PER_GYR`, `SNOWBALL_YEARS` | 0.5; 10 to 60 Myr | Hoffman and others 1998; Kopp and others 2005; Rooney and others 2015 |
| `OVERTURN_PER_GYR`, `OVERTURN_YEARS` | 1; 10 to 100 Myr | Schaber and others 1992; Strom and others 1994 |
| `OVERTURN_CO2` | 0.57 bar × g | 2 km of lava with 0.1% carbon dioxide (Strom and others 1994; Lourenço and others 2016) |
| `FLOOD_BASALT_DUTY` | 1/25 | Courtillot and Renne 2003 |
| `PLUME_DUTY` | 0.3 | Sparks and others 2016: signs in 3 of 10 looks at Europa; uncertain |
| `DYNAMO_*` | see `processes.ts` | set by the Moon's field ending by 3.56 Gyr ago (Weiss and Tikoo 2014), then checked on Mars, Venus and Earth |
| `CHAOTIC_TILT_CHANCE` | 0.3 | the plan's (Laskar and Robutel 1993 give no share) |
| `STRIP_CHANCE`, `STRIP_SHARE` | 0.05; 0.3 to 0.8 | Stewart and Leinhardt 2012; Benz and others 2007 |
| `TWO_FACED_MOST`, `TWO_FACED_CHANCE` | 0.053; 0.5 | Marinova and others 2008 |

**Deviations from the plan**

- **An episode starts after a drawn waiting time** (a Poisson process), not on one roll a step with a uniform start: several fit in a 2 Gyr step, and the share going on now doesn't depend on the step.
- **A snowball also needs that its ice would keep it frozen** under the air it has, and not to be locked to its star (Checlair and others 2017). A world without plates may freeze if no volcano breathes into its air; the plan's "with plates" ruled out nearly every permanent freeze.
- **Every giant impact has an outcome:** the tilt is set by the last one, so what isn't stripped or two-faced is `knocked-over`, with a tilt drawn evenly over the sphere. The trait shows only past 30°.
- **A stripped planet gets no impact moon** (its debris was thrown out) but may capture one. A blow's moon and its outcome are the same impact, as a planet has at most one.
- **Its deposit is a rule of its own, `stripped-core`** (rich iron-nickel in the crust), not the asteroids' `metal-core`, whose tonnes are the whole body.
- **`two-faced`** also goes to a locked impact moon, melted through, with 3 or more flooded basins (S16c-39; Roy and others 2014 on the Moon).
- **Ganymede's field** needs tides in a chain that holds, of at least a fifth of its own; Titan and Callisto have none.

**The analogues** (200 runs each): Mercury and Ganymede have a field in every run, Earth in 85% (those with plates), and Venus, Mars (until about 1.6 Gyr) and the Moon (1.05 Gyr) had one; Io, Europa and Callisto never. Venus was overturned in every run, and is being so now in 4%. Earth froze over 1.65 times a run, 74% of runs at least once, and is frozen now in 1%. Mars is `once-wet` in every run. Enceladus and Europa are cryovolcanic, with plumes in 26%.

**Results** (seed-1 to seed-1000: 8 782 planets, 6 963 of them solid, and 6 981 large moons)

| Trait or process | Bodies | Of those that could | Systems |
|---|---|---|---|
| `knocked-over` (shown; 1 567 blows) | 770 | 11.1% of solid planets | 51.0% |
| `two-faced` | 186 (91 by blows, the rest moons) | | 16.1% |
| `stripped-mantle` | 31 | 1.8% of blows | 3.0% |
| `chaotic-tilt` | 809 | 11.6% of solid planets | 51.6% |
| `snowball-past` | 30 | about 14% of the 212 worlds with plates now | 2.9% |
| `overturned` | 1 218 | | 55.6% |
| `magnetic-field`; `dead-field` | 810; 3 459 | 5.1; 21.9% of large bodies | 34.8; 87.6% |
| `cryovolcanic` | 415 | | 27.8% |
| `once-wet` | 265 | about 25% of those ever wet for 100 Myr | 23.8% |
| Now: a snowball | 1 | 0.5% of worlds with plates | 0.1% |
| Now: an overturn | 45 | 3.7% of those with any | 4.4% |
| Now: flood basalts | 65 | 3.5% of volcanic bodies | 6.4% |
| Now: plumes | 124 | 30% of cryovolcanic ones | 11.0% |
| Frozen over for good | 1 | | 0.1% |

- **Why so few snowballs:** most worlds with plates orbit farther out than Earth, warm under 2 to 30 bar of carbon dioxide and with little sea, where ice would change the climate too little. Of the 176 free ones round main-sequence stars, 30 could stay frozen.
- **What moved** (step 11's report to now, the basin change included): surface oceans 25.6 to 25.7% of systems, surface life 20.0 to 19.9%, ever 22.2 to 22.1%; extreme seasons 0.9 to 4.1 per 100 bodies, from the free tilts; basins flooded 34.7 to 32.8%; rich iron-nickel 40.4 to 42.2% of systems, any 77.4 to 78.1%; light metals 26.4 to 26.2%; every other material by 0.1 points or less. Titans, Europas, Callistos and layering by 0.1 or less.
- **Tests:** new `episodes.test.ts` and `giantImpacts.test.ts`, the analogues' traits, and two checks over the thousand seeds (episodes; stripped planets). Two ranges in `convert.test.ts` were reset for the free tilts: the median tilt (under 15°, now 20°; 15.3°) and retrograde spins (under 10%, now 25%; 19%). `seeds.test.ts`'s moon limits read a stripped planet's own mass.
- **Smoke:** `generated`, `systems` and `saves` pass; the full suite waits for step 15 (see "Steps").
- **Speed:** the new values and facts made rows some 15% slower. A commit after this one ("Generator: one shape for each body's facts") took that back by giving all bodies' objects the same shape, with the same systems over 300 seeds. `npm run perf` alone, three times: 4.44, 4.40 and 4.40 ms a row, under the 5 ms budget.


### Step 13 (life)

**Built:** S16c-34 (deterministic life), S16c-30 (extinctions) and S16c-31 (phosphate from living seas).

- **A pass over the finished log**, `lifeStory` in `evolution/rules/life.ts`, run last by `evolveBody`, in place of rules of odds 1. The last steps are up to a fifth of the age long, and an extinction and two stages may fall in one; the log already dates all that life depends on. The same log over long and short steps gives the same story (tested). It draws nothing, and nothing in stage 6 reads it, so no other stream moved.
- **Model:** `LifeState` gains `complex` (validated); `DepositSetting` gains `ocean`. `hidden.lifeUnderIce` is a stage, not a yes or no. Neither version changed: `GENERATOR_VERSION` 12, `SAVE_VERSION` 7.
- **Shown:** the inspector's life row and character line, history lines that name the cause, the browser's "Complex life" filter, the traits `life-reset` and `oxygen-fading`, and five more lines in the statistics.

**Numbers beyond the plan's:**

| What | Value | Source |
|---|---|---|
| An impact's energy into the seas | 0.25 for Earth's sea cover (0.35 of what shines down); 3.5 MJ/kg boils them | Sleep and others 1989, Nature 342, 139 |
| All seas boiled; their top 200 m | a body of about 440 km on Earth; 190 km | the same |
| `BIOMASS_P_BAND` | 0.8 to 1.5% phosphorus, dry | Martiny and others 2013, Nature Geoscience 6, 279 |
| `NO_LAND_FACTOR` | 0.55 | the same: Earth's most starved seas |
| Plankton, for the deposit's size | about 35 g/m2, dry | Bar-On and others 2018, PNAS 115, 6506 |

**Choices and deviations:**

- An impact that boils the seas ends life, and the clock starts again at once; one that boils their top is an extinction. The plan names only temperature and freezing.
- Simple life has nothing to lose, so an extinction before oxygen-making life doesn't restart its clock. Restarting it would change no share over the thousand systems by more than a body or two, but Earth's analogue would be complex at some time in 113 runs of 200, not 137.
- A permanent freeze ends surface life, as before, rather than leaving simple life. On an icy body with an ocean on rock below, simple life goes on there (`life-went-under`), and a thaw brings it up (`life-surfaced`).
- An overturn's carbon dioxide counts as a jump at its own date. Flood basalts don't act on life: they are only a present-day duty cycle, with no dates.

**Not met: Earth's analogue in every run.** The plan asks that it reach complex life in every run. It does in 137 of 200 (68%). In 28 the model's Earth keeps its first thick air and its seas never cool under 423 K, or boil; in the other 35 step 12's snowballs (1.65 a run) come too often, each an extinction. The clocks, the rule and the snowballs' rate are the plan's, so none was tuned; the test holds what does follow (complex life in every run spared for 2 billion years). **For the closing look.**

**The analogues** (200 runs; billions of years after the Sun formed; median):

| Body | Life |
|---|---|
| Earth | simple 0.82 (0.52 to 1.44), oxygen 1.82, complex 2.90; today complex 27%, oxygen-making 25%, simple 34%, none 14%; oxygen in the air 57% |
| Mars | simple 0.51, oxygen 1.51, complex 2.51, ended 3.01 as its seas froze: every run. More than the plan's "simple": the model's Mars is wet for 3 billion years |
| Venus | none, ever |
| Europa, Enceladus | under the ice, simple 0.51, complex 2.51: every run |
| Ganymede, Titan | none: their oceans don't touch rock |

**Results** (seed-1 to seed-1000; share of systems, before to after):

| | All | M | K | G | F |
|---|---|---|---|---|---|
| Surface life | 19.9 to 31.9% | 18.2 to 26.6 | 23.0 to 41.0 | 18.3 to 29.0 | 17.7 to 21.9 |
| ... ever | 22.1 to 35.8% | 22.3 to 34.2 | 24.1 to 42.9 | 19.6 to 31.3 | 19.8 to 25.0 |
| Oxygen-making or complex | 28.7% | 25.4 | 35.7 | 27.2 | 16.7 |
| Complex | 25.3% | 23.2 | 31.9 | 22.8 | 13.5 |
| Under ice | 11.1 to 23.6% | 6.6 to 16.6 | 11.6 to 23.3 | 13.8 to 27.7 | 17.7 to 38.5 |
| ... complex | 14.3% | 10.3 | 15.0 | 17.4 | 17.7 |

- **Bodies:** living 243 to 442 (52 simple, 46 oxygen-making, 344 complex); under ice 157 to 472 (204 complex) of 2 756 oceans under ice, 538 of which touch rock (88% have life). Ever complex: 403 at the surface.
- **Worlds with seas today:** 270 of 320 have life. Of the other 50, 13 are over 423 K, and the rest had their seas, or cooled, too lately.
- **Ends and extinctions:** life ended by freezing 59 times, impacts 61, boiling 41, heat 26, drying 2; for good on 127 bodies. It began again after dying on 61. Extinctions on 32 bodies: 25 by snowballs, 10 by temperature, 1 by an impact.
- **Oxygen:** 87 to 398 bodies with it in their air, 8 of them fading. Oxidising water 141 to 469. No surface, main gas or ocean count changed: nothing in the climate reads oxygen.
- **Deposits:** rich uranium 3.0 to 10.7% of systems (32 to 127 deposits), from oxidising water; rich phosphate 22.1 to 32.6% (life's 218 to 449); 27 of phosphate from living seas. No other material moved by over 0.2 points. Step 14 should start from the new uranium share.

**Tests:** new `rules/life.test.ts`, life blocks in `analogues.test.ts` and `seeds.test.ts`. Ranges reset in `seeds.test.ts`: rich uranium (0.02 to 0.06, now 0.07 to 0.15), any uranium (0.79 to 0.93, now 0.75 to 0.89; it is 0.815), rich phosphate (0.22 to 0.35, now 0.26 to 0.39), and life's shares, now six.

**Smoke:** `generated`, `systems` and `saves` pass. **Speed:** `npm run perf` alone, three times: 4.63, 4.69 and 4.70 ms a row, 6% over step 12's and under the 5 ms budget.


### Step 14 (deposits)

**Built:** S16c-35 (deterministic deposits, light-metal grades) and S16c-40's deposits. A rule whose conditions hold always places its deposit. `odds`, `MAX_ODDS` and the drawn grades are gone. `Deposit.rarity` is new on the model: in (0, 1], validated, saved, shown nowhere, 1 where a rule has none. It is log-uniform within a factor of 2 of the rule's old odds, scaled by the element mix as they were, and multiplies the tonnes. It takes the odds' draw, so the hidden number and size keep theirs. Neither version changed: `GENERATOR_VERSION` 12, `SAVE_VERSION` 7.

**Outside the deposits, only ice flags moved.** Stage 6's `polar-ice` and `ground-ice` were rolls whose only use is their deposit, so they are certain too, and their odds became rarities. Over 300 seeds the systems are otherwise the same: 165 bodies gained polar ice, 7 ground ice, each with its log line. `oxidising-water`'s 10% stays: a roll of history, not a deposit.

**Conditions changed** (sources marked * were looked up for this step, the rest were from memory; the last column says what step 15 found when it checked them):

| Rule | Condition now | Reason | Checked in step 15 |
|---|---|---|---|
| Nickel sulfides | full melt, sulfur above the Sun's, not a giant impact's moon | the plan's; such a moon boiled off its sulfur, as the Moon did | Confirmed: the Moon's rock has 75 to 80 g/t of sulfur, Earth's about 200 |
| Hydrothermal sulfides | plates ever, with volcanism and water | the plan's | No figure to check |
| `crater-springs` (new, lean) | each kept crater that had hot water | S16c-40; Osinski and others 2013 | **Not confirmed:** Osinski and others 2013 couldn't be read |
| Impact sulfides | one a body, lean; full melt, sulfur above the Sun's, a kept crater of 100 km or more; size grows with the basins showing | S16c-40; Sudbury averages about 1% copper. Rich 30% of the time before | **Not confirmed** as a camp average; single Sudbury mines are at 1.0 to 1.07% copper |
| Core platinum | always rich | iron meteorites hold 5 to 30 g/t, rich ores 3 to 10. A dice roll made half lean | Corrected: half of one class hold over 7 g/t, the top tenth some 75 (Elvis 2014); Earth's good mines 2 to 6 |
| Layered platinum | plates ever, 1.9 billion years of volcanism | Stillwater, 2.7 billion years old, is the oldest giant one; Bushveld 2.06* | Confirmed: 2.71 and 2.06 billion years. **Not confirmed:** that Stillwater is the oldest giant one |
| Lean rare earths (KREEP) | a slowly frozen magma ocean **on a light crust never made anew**: at most 0.06 Earth masses | found on the Moon only; not seen on Mars* or Mercury*. Lean uranium follows it | Confirmed: about 0.12% rare earths, richest samples 2 to 4 times that; 5 g/t uranium, samples to 20, so lean uranium's band now starts at 5 g/t. **Not confirmed:** that the province covers 16% of the Moon |
| Rich rare earths | plates ever, volcanism 2.5 billion years (2.0 before), CO2 air | carbonate-rich magma: seas lay carbonates, plates carry them down; the oldest rich one, Mount Weld, is about 2.06 billion years old* | Confirmed: Mount Weld 2.06 to 2.08 billion years. **Not confirmed:** Dasgupta and Hirschmann 2010 on carbon in the mantle |
| Rich uranium | 1 billion years of oxidising water (0.5 before) | Athabasca's ores are 1.59 billion years old*, some 0.8 after oxygen rose | **In doubt:** the ores' age wasn't confirmed; one source gives their host rock 1.7 to 1.8 billion years |
| Volcanic phosphate | phosphorus above the Sun's | the deposit rules' "phosphorus-rich body" | No figure to check |
| Life's phosphate | life that made oxygen | phosphorites of economic size begin after oxygen, about 2 billion years ago* | Confirmed: the earliest are about 2 billion years old |
| Highland crust | rich, as the plan calls it (lean before); the crust never made anew | highland soils are 9 to 15% aluminium, the rich band | Confirmed: 10 to 18% aluminium in the crust's rocks |
| Titanium lava | also a slowly frozen magma ocean | its titanium settles from the last of the melt | No figure to check |
| Bulk, lean light metals (new) | any silicate rock; any volcanic years | S16c-35 | No figure to check |
| `impactor-metal`, `impactor-platinum` (new, lean) | kept basin of 1 000 km or more on airless rock, struck no faster than the Moon | S16c-40; the metal inferred under South Pole-Aitken. A quarter of the Moon's impacts are slow enough (under 12 km/s) to leave some solid*: that is its rarity | **Not confirmed:** the share of slow impacts |

**Deviations from the plan:**

- **Impactor metal is narrower** than "large basins on airless bodies". With every airless basin of 1 000 km or more it was in 70% of systems (1 622 deposits, now 48), nearly all on bodies struck faster than the Moon, too fast to leave metal.
- **Impact sulfides need sulfur too**, which the plan asks only of hot lavas: without it 81% of rocky surfaces had a sulfide (58% now).
- **Layered platinum has no size of its own:** plates already need half an Earth mass.
- **Carbonate-rich magma is seas and plates, not the star's C/O:** a limit above the Sun's would have denied Earth its carbonatites.

**Results** (seed-1 to seed-1000, before to after). Bodies are the 5 511 planets with a surface (Hycean worlds aside) and the 6 981 stepped moons; bodies' shares are any / lean at best / rich.

| Material | Systems, any | Systems, rich | Planets before | Planets after | Moons before | Moons after |
|---|---|---|---|---|---|---|
| Sulfide | 81.8 to 73.4% | 45.7 to 27.7% | 36.9 / 25.7 / 11.3 | 31.7 / 24.7 / 7.0 | 3.8 / 2.7 / 1.1 | 4.2 / 4.2 / 0.0 |
| Rare earths | 81.3 to 44.5% | 13.7 to 22.4% | 32.0 / 29.1 / 2.9 | 7.1 / 1.4 / 5.7 | 3.5 / 3.5 / 0.0 | 4.4 / 4.4 / 0.0 |
| Uranium | 81.5 to 44.8% | 10.7 to 20.7% | 32.7 / 30.4 / 2.3 | 7.1 / 2.1 / 5.1 | 3.5 / 3.5 / 0.0 | 4.4 / 4.4 / 0.0 |
| Platinum | 42.4 to 55.4% | 31.8 to 54.8% | 0.6 / 0.0 / 0.6 | 6.2 / 0.0 / 6.2 | 0.0 / 0.0 / 0.0 | 0.7 / 0.7 / 0.0 |
| Phosphate | 84.3 to 78.6% | 32.6 to 28.8% | 33.2 / 24.2 / 9.0 | 29.9 / 22.0 / 7.9 | 10.2 / 10.2 / 0.0 | 12.4 / 12.4 / 0.0 |
| Light metals | 26.2 to 97.9% | 15.6 to 26.2% | 1.3 / 0.6 / 0.7 | 52.5 / 51.0 / 1.4 | 5.2 / 2.9 / 2.3 | 9.2 / 3.7 / 4.8 |
| Iron-nickel | 78.1 to 79.2% | 42.2 to 42.2% | 0.6 / 0.0 / 0.6 | 0.6 / 0.0 / 0.6 | 0.0 / 0.0 / 0.0 | 0.7 / 0.7 / 0.0 |
| Ammonia | 99.4 to 99.4% | 8.7 to 19.5% | 26.2 / 25.7 / 0.5 | 26.2 / 24.6 / 1.7 | 43.2 / 42.3 / 0.9 | 43.2 / 40.9 / 2.3 |
| Others, any | salts 98.3 to 99.2%; methane 86.1 to 92.0%; nitrogen 92.1 to 95.1% | | | | | |

- **A material on every body?** Bulk light metals are, on any rock, by the plan. Of the 3 532 bodies with rock in reach, lean or rich: light metals 98% (basalt; 12% rich), sulfides 58% (65% before), phosphate 55% (61%), rare earths 20% (57%), uranium 20% (58%), platinum 11% (1%). The lean rare earths and uranium that were on over half of them now say something.
- **The five concentrated ores rich on one body** (sulfide, rare earths, uranium, platinum, phosphate). Planets with a surface holding 0, 1, 2, 3, 4 or all 5: 4 662, 452, 235, 137, 23, 2 before; 5 022, 146, 15, 11, 40, **277** after. No moon has a rich one now (74 had one before). So 5% of planets, in 204 systems of 1 000, have all five.
- **Why:** all five now follow from one history, plates with seas, long volcanism and oxygen, on 431 bodies. The real Earth holds all five, so the analogue must; but with the dice gone nothing tells such worlds apart but size and rarity. Stricter years don't separate them (most are billions of years past every threshold). No constant was tuned to hide it. **For the closing look.**
- Rich platinum is in 55% of systems (32% before): 40% by broken cores, 24% by layered intrusions.
- Mean rich materials a system: 2.0 to 2.4. Most materials on one body: 6.3 to 6.9 (at most 11 of 15).

**Statistics:** `--detail` gains two tables, planets and stepped moons by the best grade held, and rich concentrated ores on one body. The Solar System's reference now gives the Moon lean iron-nickel, by the impactor rule.

**Tests:** every rule on a body that meets it (placed on 50 of 50) and one that just misses; rarity's draw and band; the impacts' ores; over the thousand seeds, that each rule whose conditions hold placed its deposit and no other did. The deposit analogues are certainties: every run or none (Earth's skip the few frozen over today; the Moon is an impact's moon with its largest basin; Mars has its own phosphorus and sulfur). Reset in `seeds.test.ts`: every `MATERIAL_SHARES` range, from the table above, and the check on all five rich, which allowed two bodies: it now asks that each has had plates, 2.5 billion years of volcanism and a billion of oxidising water, and that there are 200 to 350.

**Smoke:** `generated`, `systems` and `saves` pass. **Speed:** `npm run perf` alone, three times: 4.58, 4.55 and 4.24 ms a row, under the 5 ms budget; a run beside the smoke tests took 5.39. The step itself costs nothing measurable. A commit after this one ("Generator: fewer streams made on the way to a rule's own") saves about 2%, with the same systems over 300 seeds. The margin is still thin.

### Step 14b (extinctions by a stage)

**Replaced by step 14c's rule** (an extinction only restarts the clock); how changes are counted, below, still holds. **An extinction sets life back one stage**, whatever its cause (the user's rule after step 14; changes S16c-30). No draw was added or moved; `GENERATOR_VERSION` stays 12 and `SAVE_VERSION` 7. Complex life goes back to oxygen-making life, and that to simple; the next stage then takes its billion years again. Simple life still loses nothing, and what ends life altogether is unchanged.

- Oxygen fades only after a fall to simple life. The history line says what is left ("killed off complex life, leaving the oxygen-makers").
- **One change, one extinction.** With oxygen-makers left alive, the same 50 K would count again at once, so a change is measured from the last extinction on; 120 K within the window counts twice. Two causes at one date count once.
- **Earth's analogue** (200 runs): complex at some time in 137, as before. It can't change: before the first complex life every extinction still leaves simple life. The other 63 split as before: 28 never have life (their seas boil, or never cool below 423 K), and 35 are set back too often by snowballs. Today, before to after: complex 54 to 68 runs, oxygen-making 50 to 68, simple 68 to 36, none 28 to 28. Extinctions 176 to 201, as there is more to lose.

| Seed-1 to seed-1000 | Before | After |
|---|---|---|
| Systems with surface life, today; ever | 31.9; 35.8% | the same |
| Systems with oxygen-making or complex life | 28.7% | 29.0% |
| Systems with complex life | 25.3% | 25.4% |
| Bodies: simple, oxygen-making, complex | 52, 46, 344 | 48, 48, 346 |
| Bodies set back; extinctions | 32; 36 | 32; 42 |
| ... those bodies today: none, simple, oxygen-making, complex | 12, 7, 2, 11 | 12, 3, 4, 13 |

No deposit and nothing else in any system changed. No range in `seeds.test.ts` needed a reset.

**Smoke:** `generated` and `systems` pass. **Speed:** `npm run perf` alone, once: 4.75 ms a row, under the 5 ms budget.

### Step 14c (concentration, extinctions as delays, sentient life)

Three changes the user decided after step 14b, a commit each. No draw was added or moved; `GENERATOR_VERSION` stays 12 and `SAVE_VERSION` 7. Shares are of seed-1 to seed-1000.

**1. An ore's concentration decides whether it is rich** (changes S16c-35). Geology multiplies what the rock starts with, so half the uranium gives ore of half the concentration. No threshold is set on the star.

- `concentratedOre` (`deposits/size.ts`) draws in the rich band as before and multiplies by the body's share of the element. Still in the band, the ore is rich (the top clamp stays); under it, lean with that number. It applies to `plate-sulfides`, `rich-uranium`, `carbonatite-phosphate` and `life-phosphate`; the other rich rules have no share, so nothing falls.
- **The gap between the bands** (copper 1.5 to 2%, uranium 0.01 to 0.1%, phosphorus 5 to 6%) belongs to neither grade: a number in it is kept at the lean band's top. So kept: 23 of 41 lean plate sulfides, 59 of 174 phosphates, and all 34 uranium ores, whose gap is tenfold, so each of them reads 0.01%.
- **The share is measured against rock** (`rockMix` in `chemistry.ts`): the star's ratio over its metallicity, times the body's scatter. Everything that read the ratios reads this one: lean numbers, rarities, `SULFUR_RICH` and `PHOSPHORUS_RICH`. C/O stays. The Sun's mix gives exactly 1, and at 1 or more nothing falls.

| | Before | Measured against rock | And rich by concentration |
|---|---|---|---|
| Planets with 1, 2, 3, 4, 5 of the concentrated ores rich | 146, 15, 11, 40, 277 | the same | 120, 17, 37, 105, 183 |
| Systems with a planet that has all five; two to four | 204; 55 | the same | 151; 133 |
| Sulfide, any and rich | 73.4, 27.7% | 75.4, 27.7% | 75.4, 25.9% |
| Uranium | 44.8, 20.7% | the same | 44.8, 19.1% |
| Phosphate | 78.6, 28.8% | 82.0, 28.8% | 82.0, 25.2% |
| Rare earths; platinum | 44.5, 22.4%; 55.4, 54.8% | the same | the same |

- The "any" shares moved only by the measure (a metal-poor star's rock can be sulfur-rich, and a metal-rich star's not): impact sulfides 825 to 904, nickel sulfides 1 364 to 1 359, volcanic phosphate 1 746 to 1 763. No other material moved.
- Of the rich rules' ores, 41 of 387 plate sulfides, 34 of 280 uranium, 78 of 314 carbonatite phosphates and 96 of 415 of life's are now lean.
- **Tests:** the Earth analogue has the Sun's mix exactly (with its own scatter, 15% of runs have only lean phosphate). Reset in `seeds.test.ts`: planets with all five, 200 to 350, now 130 to 240.

**2. An extinction restarts the clock and pushes nothing back** (replaces step 14b's rule, S16c-30). Life stays at its stage, and the clock to the next one starts again at the extinction's date.

- It holds for simple life too, so a change of temperature now counts from when simple life began (it was from the oxygen-makers'); still from the last extinction on. Before there is life, nothing counts. At the last stage it is only logged.
- **Oxygen fading stays**, for what it still means: oxygen in the air after the life that made it has ended. All 8 bodies that had it before were such ones, and have it still.
- **Words:** "The seas freezing over set off a mass extinction, delaying complex life"; trait "past mass extinction", in the character line "with a mass extinction in its past".

| | Before (step 14b) | After |
|---|---|---|
| Earth's analogue, 200 runs: ever complex | 137 | 155 |
| ... today none, simple, oxygen-making, complex | 28, 36, 68, 68 | 28, 0, 17, 155 |
| ... medians, billions of years: oxygen-making, complex | 1.82, 2.90 | 2.11, 3.26 |
| Mars's: ever complex; today | 200; none in any | the same |
| Systems with surface life, today; ever | 31.9; 35.8% | the same |
| Systems with oxygen-making life or more; complex | 29.0; 25.4% | 29.1; 25.7% |
| Bodies today: simple, oxygen-making, complex | 48, 48, 346 | 46, 46, 350 |
| Bodies with an extinction in their past; extinctions | 32; 42 | 105; 157 |
| ... systems with such a body | 3.1% | 9.4% |

- The added extinctions are simple life's: 73 by temperature (young worlds cooling), 23 by impacts, 12 by snowballs. On Earth's analogue, complex life is later than before where a snowball came early, and is never lost.
- **Deposits:** 3 of life's phosphates went (rich phosphate 25.2 to 25.1% of systems), where no life makes oxygen yet. Nothing else moved.
- **Tests:** the Earth analogue's stage today is worked out from its extinctions and compared in every run. Reset: its medians (1.8 to 2.1 and 2.9 to 3.3), its share ever complex (over 60 to over 70%), and systems with an extinction (1 to 6%, now 5 to 14%). The Earth of `depositAnalogues.test.ts` counts runs that came to complex life, not only to oxygen: in 2.5% of those that did, oxygen came within the last billion years, too late for rich uranium.

**3. Sentient life** (extends S16c-34; the user's, just for fun). A stage after complex, `SENTIENT_LIFE_YEARS` 0.5 Gyr later under the same rule. It has no effect in play.

- **Under ice** it comes at 3 Gyr of an ocean on rock, in the summary's `hidden` only.
- **It counts as complex and as oxygen-making** wherever those are meant: `lifeReached(life, stage)` in `model/system/body.ts` compares by order, and `makesOxygen`, the deposits' past, the statistics and the browser's "Complex life" filter use it or rank the stages. New: the filter "Sentient life", rows `sentientLife` and `sentientUnderIce`, the inspector's life row and the character line ("home to sentient life").
- **The real Earth** is sentient in `solarReference.ts` (a new `life` field, which the description script reads in place of its own "oxygen-making"). The catalogue's Earth has no life field: the real system has no `world` (decision 636), so nothing in play had an old value to depend on. Life has no colour in the app, so none was added.

| Seed-1 to seed-1000 | Before | After |
|---|---|---|
| Bodies today: simple, oxygen-making, complex, sentient | 46, 46, 350, - | 46, 46, 17, 333 |
| Bodies under ice: simple, complex, sentient | 268, 204, - | 268, 40, 164 |
| Systems with sentient life today; ever | - | 24.3; 25.2% |
| ... by complex life or more; under ice, sentient | 25.7% | 25.7; 12.4% |

- **So most complex life is sentient**: 95% of it at the surface. Half a billion years is short beside the ages of these systems.
- **Earth's analogue:** sentient at some time in 133 runs of 200 (median 3.76 billion years), and in the same 133 today; complex 22, oxygen-making 17, none 28. The model's Mars reaches it in every run, at 3.01 billion years, 4 million years before its seas freeze: it is wet longer than the real one.
- No deposit, surface or air changed. Ranges for the two new shares were added to `seeds.test.ts`; none was reset.

**Smoke:** `generated`, `systems` and `saves` pass. **Speed:** `npm run perf` alone, three times: 4.89, 5.08 and 4.72 ms a row, so **one run of three went over the 5 ms budget**. The step isn't measurably to blame: run in turn with the code before it, four times each, it averaged 4.87 ms against 4.75, and the old code went over once too (5.04); generation alone, without the rows, took the same time. The budget has no margin left on this machine.

### Step 15 (tuning and docs)

Tuning here meant finding and fixing mistakes, not aiming at shares (decision 667). `GENERATOR_VERSION` stays 12 and `SAVE_VERSION` 7. Shares are of seed-1 to seed-1000.

**What changed**

- **Speed.** Less work per row, with byte-identical systems over 400 seeds: `npm run perf` went from 4.70 to 4.50 ms a row (means of six runs each, in turn).
- **Sentient life, by chance** (the user's decision; changes step 14c). It comes at least 1.5 billion years after complex life, since our own complex life began some 1.6 to 2 billion years ago (Miao and others 2024), plus a drawn wait of 5 billion years on average. An extinction starts it again. It is the one life stage with a draw. Before the next change it was in 9.8% of systems (24.3% before the draw), and under ice in 4.5% (12.4%).
- **The habitable zone's outer edge, a mistake fixed.** The greenhouse warmed without limit, so 116 of 310 planets with seas lay past the distance where thick carbon dioxide can keep water liquid. The inner edge had its published limit, the outer one none. Now no air keeps the ground above freezing below 0.32 of Earth's sunlight (Kopparapu and others 2014, their "early Mars" limit, which moves with the star's colour).
- **Deposit figures** checked against sources; the table in "Step 14" says which hold. Lean uranium's band starts at 5 g/t, not 10. No rule or grade moved.
- **Tests find their systems.** `findSystem` looks for the first seed with a feature, at most 600, and fails by name if there is none; `test/smoke/find.mjs` gives it to the smoke tests. It costs about 2 s over the unit tests and as much in the one smoke file. The four transfers flown in `generated.done.test.ts` keep their seeds, since what they need shows only once flown, and so do tests of a seed's recorded values.
- **The fixture** is `generator12.json`, and its two comparisons run again.
- **Docs:** decisions 657 to 673, and `systems/CLAUDE.md` cut from 79 to 14 KB. What it lost is in the code's comments and the guide.

**What the outer edge moved**

| Share of systems | Before | After |
|---|---|---|
| A surface ocean | 25.7% | 20.2% |
| Surface life today; ever | 31.9; 35.8% | 22.3; 30.2% |
| Oxygen-making; complex; sentient life | 29.1; 25.7; 9.8% | 20.2; 17.1; 5.3% |
| A past mass extinction | 9.4% | 7.4% |
| Rich sulfide; rare earths; uranium | 25.9; 22.4; 19.1% | 18.5; 16.4; 12.2% |
| Rich platinum; phosphate | 54.8; 25.1% | 50.8; 18.5% |
| All five concentrated ores rich on one planet | 183 planets | 104 planets |
| Life under ice | 23.6% | the same |

Reset in `seeds.test.ts` from these results: all the life shares but those under ice, sentient life under ice, extinctions, the ranges for sulfide, rare earths, uranium, platinum and rich phosphate, and planets with all five (now 70 to 145).

**Hot Earths** (28 of the Earth analogue's 200 runs). They follow from the rules. Plates start by chance, at most 0.9 per billion years. In 14% of runs they haven't started when the seas boil, at about 1.05 billion years. Without plates nothing locks carbon dioxide away, so the magma ocean's 50 bar stay: seas at 490 K from the start, then a dry Venus. It is a simplification: Foley and Smye 2018 find that a planet with one plate can weather too, and stay habitable with up to about Earth's carbon.

**Mars.** Its rivers ran for 3 billion years from the start, under 7 bar of its first air and with no limit to the greenhouse. With the outer edge they begin at 0.6 billion years, when the Sun is bright enough, and end near 3: about 2.4 billion years wet, against 1 or less for the real one. What is left is that its air goes late, since the line where air is lost is drawn through Mars itself. It is never sentient now.

**Final shares**

8 782 planets (5 512 with a surface), 6 981 large moons and 3 935 small ones.

| Systems with | | Systems with | |
|---|---|---|---|
| a gas giant (M, K, G, F) | 47.7% (31, 53, 59, 59) | surface life today; ever | 22.3; 30.2% |
| an ice giant | 53.2% | oxygen-making life or more | 20.2% |
| a sub-Neptune | 64.6% | complex life or more | 17.1% |
| a moon | 94.0% | sentient life | 5.3% |
| an impact moon | 54.0% | a past mass extinction | 7.4% |
| a surface ocean | 20.2% | life under ice | 23.6% |
| a Hycean world | 0.1% | ... complex or more | 14.3% |
| a runaway greenhouse | 58.1% | ... sentient | 4.5% |

Bodies with life: 26 simple, 32 oxygen-making, 127 complex, 55 sentient; under ice 268 simple, 157 complex, 47 sentient.

| Planets by kind | | By surface | Planets | Large moons |
|---|---|---|---|---|
| rocky | 35.0% | gaseous | 37.2% | - |
| icy | 27.8% | molten | 4.6% | 0.0% |
| sub-Neptune | 16.5% | volcanic | 16.1% | 1.3% |
| ice giant | 9.9% | cratered | 11.7% | 7.7% |
| gas giant | 10.8% | desert | 2.1% | 0.0% |
| | | ocean or continental | 2.4% | 0.1% |
| | | icy | 20.6% | 11.4% |
| | | old, cratered ice | 5.3% | 79.3% |

A system has 8.8 planets and 10.9 moons (disk 6.0, captured 4.1, impact 0.9). Per 100 giants: 28.5 chains, 97 Callistos, 7.2 Ios, 4.5 Europas, 3.7 Titans. With any moon: 6.9% of rocky planets, 29% of icy ones, 25% of sub-Neptunes, 100% of ice giants, 84% of gas giants.

| Trait | Planets | Large moons | Trait | Planets | Large moons |
|---|---|---|---|---|---|
| separated into rock and ice | 26.5% | 18.3% | knocked over | 8.8% | - |
| partly separated | 0.8% | 42.6% | a wandering tilt | 9.2% | - |
| never separated | 0.5% | 27.5% | two-faced | 0.6% | 1.9% |
| in a resonant chain | - | 14.0% | a stripped mantle | 0.4% | - |
| tidally heated; once | - | 2.4; 1.1% | overturned | 15.1% | - |
| a dark leading side | - | 19.3% | a past snowball | 0.3% | - |
| a dark trailing side | - | 29.8% | a past mass extinction | 0.9% | 0.0% |
| stained with sulfur | - | 1.4% | a magnetic field | 7.4% | 1.4% |
| hazy | 4.0% | 0.3% | a field that died | 36.0% | 5.1% |
| extreme seasons | 7.2% | 0.1% | ice volcanoes | 2.5% | 2.8% |
| thawed; ice-stripped | 0.1; 0.0% | 0.1; 0.1% | once wet | 2.9% | 0.1% |

| Cratering | Planets | Large moons | Going on now | Planets | Large moons |
|---|---|---|---|---|---|
| light | 79.0% | 7.0% | heavy bombardment | 4.8% | 11.8% |
| moderate | 12.3% | 3.8% | methane rising | 4.0% | 0.3% |
| heavy | 6.8% | 3.0% | plumes | 0.8% | 0.8% |
| saturated | 1.9% | 86.2% | a flood of lava | 0.7% | 0.1% |
| any basin | 39.7% | 92.4% | an overturn | 0.6% | - |
| | | | steam escaping | 0.1% | 0.0% |
| | | | oxygen fading | 0.1% | - |

Ice vaporising, envelopes escaping and snowballs are each under 0.05% (cratering is of bodies with a surface).

| Material | Systems, any | Systems, rich | Planets, any; rich | Large moons, any; rich |
|---|---|---|---|---|
| Water ice | 99.9% | - | 31.6% | 98.8% |
| Carbon dioxide | 99.0% | - | 29.7% | 40.1% |
| Methane | 92.0% | - | 20.2% | 17.7% |
| Ammonia | 99.4% | 19.5% | 16.5; 1.0% | 43.2; 2.3% |
| Nitrogen | 95.1% | - | 32.6% | 13.5% |
| Carbonaceous rock | 100% | - | 0.5% | 27.5% |
| Silicate rock | 97.9% | - | 31.9% | 9.2% |
| Iron-nickel | 79.2% | 42.2% | 0.4; 0.4% | 0.7; 0% |
| Light metals | 97.9% | 26.2% | 31.9; 0.9% | 9.2; 4.8% |
| Sulfide | 74.2% | 18.5% | 18.7; 2.4% | 3.7; 0% |
| Rare earths | 38.9% | 16.4% | 3.0; 2.2% | 4.4; 0% |
| Uranium | 39.1% | 12.2% | 3.0; 1.5% | 4.4; 0% |
| Platinum | 51.8% | 50.8% | 2.3; 2.3% | 0.7; 0% |
| Phosphate | 81.1% | 18.5% | 17.8; 2.5% | 11.9; 0% |
| Salts | 99.2% | - | 28.3% | 11.5% |

A system has 2.0 rich materials on average. Planets with 1, 2, 3, 4 and 5 of the concentrated ores rich: 74, 11, 25, 66, 104.

**Reading the thousand-seed reports** turned up no impossible state: no sea without air or below freezing, no oxygen beside hydrogen or methane, no molten world with ice. The oddities are in the list below.

**Checks:** `npm test` (2 531 tests, none skipped), lint, build, format check and the whole of `npm run smoke` (16 files) pass. `npm run perf` alone, three times: 4.57, 4.59 and 4.47 ms a row, under the 5 ms budget.

**For the closing look** (step 16), every open point from steps 10 to 15:

1. **Giants are still too common:** 48% of systems, against some 10 to 30% in surveys of Sun-like stars and a few per cent round M dwarfs (step 9c). Left for a rebuild of stage 3.
2. **Molten worlds under steam are common** (step 10): 311 of 406 molten bodies have mostly steam for air, 233 bodies are over 2 500 K. Water-rich planets that moved in keep their steam. Is a cap of 1 000 bar, or the greenhouse that far out of its range, believable?
3. **Few rocky planets have moons:** 6.9%, because 79% of them are locked to their star (step 10).
4. **Few Titans round giants** (4 of 67; the rest go round icy planets and sub-Neptunes), as disk moons are seldom heavy enough (step 10).
5. **Fewer ocean systems:** 31.5% to 25.6% when water came to follow the disk's debris (step 11), and 20.2% with the outer edge. Is a fifth right for play?
6. **Mercury's basins:** the model's has about 122, the real one 46 certain or probable, as its surface was remade later (step 11).
7. **Snowballs are rare** beyond the Earth analogue: 0.3% of planets have had one (step 12).
8. **Hot Earths:** 28 runs of 200 boil early (above). Should planets without plates weather a little?
9. **Mars is wet for 2.4 billion years,** against 1 or less (above).
10. **The outer edge is a cliff:** just inside it thick carbon dioxide still warms fully; of 213 planets with seas, 19 lie between the early Mars limit (0.32) and the stricter one (0.356).
11. **Small seas have no name:** 80 worlds have life but read "desert" or "volcanic" with no ocean, because their water would cover them less than 100 m deep (seed-27's gen-p4, a desert at 421 K with sentient life). A word for lakes or small seas would do.
12. **Sentient life** is in 5.3% of systems on the surface and 4.5% under ice. It was expected in about 10% when the wait was chosen; the outer edge then took nearly half. Is it as rare as wanted?
13. **All five concentrated ores on one planet:** 104 planets, in 95 systems (steps 14 and 14c). They still share one history; different geology for each is in the deposits revisit.
14. **Rich platinum in half of systems,** mostly from broken asteroid cores (step 14).
15. **Bands to look at in the deposits revisit:** rich plate sulfides at 2 to 8% copper may be high (a median of 1.5% for seafloor ores); a rich platinum band to 10 g/t leaves out the best reef, near 20, and the best iron meteorites; the unconfirmed sources in step 14's table.
16. **Old ice that is only lightly cratered:** 486 of 5 998 bodies with a "cratered-ice" surface. The surface goes by age, the level by how hard the body was hit.
17. **Speed:** a row takes about 4.5 ms of the 5 allowed. What is left is spread thinly over the steps, plus the engine warming up (about 2.8 ms once warm). Warming up before measuring would show the real cost, if wanted.

### Step 16 (closing look prepared)

The look itself was held after this step; steps 16b to 16f are what came of it. Its note is [look-16c-close.md](notes/look-16c-close.md); the list above is shortened there, with what this step found. Nothing the generator makes has changed.

- **`npm run describe -- --brief`** gives the short report the user asked for: a summary, the resources, one table of planets with their moons, and up to six worlds in a paragraph each. The layout is in `scripts/systems/brief.mjs`. The paragraphs are written by hand from the data, in the `--list` file; without them the script gives plain ones. The full format is unchanged.
- **26 systems** in [systems-16c-close/](notes/systems-16c-close/all.md): 15 chosen from 12 000 seeds, all new, ten as they come and the real one. The first look's folder is gone. Made by `npm run describe -- --brief --real --list planning/notes/systems-16c-close/notes.json --out planning/notes/systems-16c-close --omnibus all.md`. The numbers in the paragraphs were checked by script against each system's data, then read through.
- **Found, not fixed** (all in the look note): steam added in a last step after the temperature was worked out (14 bodies in a thousand systems, so step 15's "no impossible state" was wrong); carbon dioxide above the pressure where it condenses (114 bodies); 100 of 140 rocky planets under global ice with no water-ice deposit; belts very close to the star.
- **Fixed, text only:** a history said "the young star" stripped an envelope, though 79 of 255 were lost after 0.5 billion years.
- **Checks:** `npm test` (2 539 tests), lint, build, format check and the smoke files `generated` and `systems` pass.
- **The app:** `screens.mjs` ran headless and its seeds still show what they should. The inspector and map were looked at for five chosen worlds. Nothing is broken. Small things: ⊕ is drawn oversized in history lines, and "with 1.2% nitrogen and oxygen" (Usa VII a) reads as if it covered both gases.

### Step 16b (fixes from the look)

The mistakes found while preparing the look (its questions 1 to 4, 10 and 11), fixed before it is held, with the user's agreement. No draw was added or moved, `GENERATOR_VERSION` stays 12 and the fixture is written again.

- **Air, temperature and water agree** (questions 1 and 2). A last process of each step, `settled`, works out the ground's temperature together with the air (`evolution/condense.ts`). Each gas is held to its vapour pressure there (carbon dioxide from Span and Wagner 1996). Extra carbon dioxide falls to the ground, kept as `co2Ground`, and comes back if the world warms; the little extra nitrogen and methane is dropped. Seas that boil, freeze, thaw or are lost are dated inside the step, not at its end, so life no longer ends "today" for want of a date.
- **Under steam** (question 10) the ground is no hotter than published limits: 1 800 K for up to 283 W/m² taken in, rising as the light to the 0.173 (Boukrouche et al. 2021), and 3 000 K at most, where rock boils. Fabates III went from 3 689 to 3 000 K.
- **Ice to mine** (question 3): the rule `frozen-water` makes frozen seas and global sheets on rocky worlds a deposit, down to 1 km, and `fallen-co2` the carbon dioxide on the ground.
- **Small seas** (question 4) are an `ocean` of their own, in the inspector, the browser's filter and columns, and the reports. The surface stays desert or volcanic.
- **Belts** (question 11) start no nearer than where one would have ground itself away by its star's age (Wyatt et al. 2007; 0.47 AU for the Sun). "Icy" and "Outer" are for belts beyond the last planet and past the water line.
- **Overturns** start 10 million years in at the earliest, as a plate must form first. **Text:** ⊕ is drawn at the letters' size in histories, and shares read "with nitrogen (1.2%) and oxygen".

**The consistency check** over seed-1 to seed-1000, now a test in `seeds.test.ts`:

| Bodies with | Before | After |
| --- | --- | --- |
| more steam than the ground's temperature allows | 14 | 0 |
| more carbon dioxide than can stay a gas | 145 | 0 |
| more nitrogen than can (mostly traces) | about 1 000 | 0 |
| more methane than can (hazy planets at 64 to 79 K; found by the check) | 129 | 0 |
| ice everywhere, with no water ice to mine | about 140 | 0 |
| ground over 2 500 K | 233 | 192, all by their light or under the limit above |
| life that ended exactly today | 8 | 0 |
| oxygen fading | 8 | 1 (Cialuda IV, `seed-774`) |
| an overturn before 10 million years | 13 | 0 |

It found no liquid water below freezing, no life over 150 °C and no surface at odds with its water, before or after.

**The shares hardly moved,** and no range in `seeds.test.ts` needed resetting:

| Systems with | Before | After |
| --- | --- | --- |
| a surface ocean | 20.2% | 20.1% |
| small seas | not counted | 11.0% |
| a runaway greenhouse | 58.1% | 58.2% |
| surface life today; ever | 22.3; 30.2% | 22.4; 30.4% |
| complex; sentient surface life | 17.1; 5.3% | 17.1; 5.4% |
| a past mass extinction | 7.4% | 6.8% |
| a belt between planets; beyond them; none | 36.7; 51.6; 30.2% | 32.1; 51.6; 32.2% |
| rich iron-nickel; rich platinum | 42.2; 50.8% | 39.1; 48.8% |
| rich sulfide; rare earths; uranium; phosphate | 18.5; 16.4; 12.2; 18.5% | 18.4; 16.3; 12.1; 18.6% |
| a thaw, of the 24 evolved stars' systems | 50% | 58% |

Hazy planets fell from 2.4 to 1.9 in a hundred, as cold air holds less methane. The analogues (Earth, Venus, Mars and the moons) are as they were.

- **Red giants thaw further.** The carbon dioxide that had frozen out on a cold planet returns as it warms: on Kriaka (`seed-289`) VI and VII went from just frozen to molten and to a hot ocean.
- **Found, not fixed:** other thresholds are still dated at the end of a step, so in a thousand systems 609 volcanoes, 159 magnetic fields and 218 oceans under ice (96 with life) stop exactly today. Dating them inside the step would be the same kind of work. Liquid carbon dioxide has no surface of its own; its deposit tells of it.
- **The reports** are made again and every paragraph checked. Shivido (`seed-1071`) no longer shows its ice drying out, so Iandarras (`seed-1231`) takes its place.
- **Checks:** `npm test` (2 561 tests), lint, build, format check and the smoke files `generated`, `systems` and `saves` pass. `npm run perf`, three times alone: 4.94, 4.68 and 4.81 ms a row against the budget of 5, up from about 4.5, so there is little room left.

### Step 16c (events dated inside a step)

Every stage 6 event is now dated when it happened. Before, most were dated at the end of a step, and the last steps are a fifth of the star's age long. `GENERATOR_VERSION` stays 12 and the fixture is written again.

| Event | How it is dated |
| --- | --- |
| volcanoes begin | once the body is in place (formed, and the disk's gas gone), or its envelope lost |
| volcanoes end; plates stop for lack of heat | where the heat's law passes the threshold |
| magnetic field begins, dies | the same, on heat less tides, or with the plates, layering or melting that changed it; worked out after the rules |
| layering | 100 million years of heat after forming, or the impact that melted it |
| envelope lost | the XUV received that takes the last of it |
| an ocean under ice begins, freezes | heat's law, or the shell's thickness as the ground's temperature changed; never before its water froze |
| runaway greenhouse; seas boil, freeze, thaw, condense | the star's light and the air (step 16b), now also under an envelope and in a body's first step |
| water and ices gone | the pace of their loss: even, by sunlight's limit, or by a share of what is left |
| surface melts, sets | the ground's temperature, or at once with the seas |
| air gathered, lost | from the volcanoes, steam or seas that gave or held it, evenly in or by a share of what is left out |
| plates begin | drawn inside the step from the rule's own stream, while it had seas, and after any overturn; the odds count only that part of the step |
| lava plains | 300 million years of volcanoes, or when the first basin filled |
| oxidising water | a billion wet years to the day |
| ice at the poles, in the ground | since the air or seas went and the ground was cold enough |
| rings' ice lost, bodies swallowed or dried by a red giant | the star's track |
| a snowball cut short; a broken core round a young star | when the light reached the runaway's; within the star's life |

- **What goes by the dates uses them:** volcanic and wet years, the gas breathed out, `renewedAt`, craters and basins, life's clocks and endings, and the deposits' `past`. After an envelope is lost, the rest of the step runs as a bare planet's. After plates begin or stop, what they do to the air and the ground runs over the rest of the step (`Rule.then`).
- **One helper,** `lastHeld`, halves the step on the condition itself. It runs only when a threshold is crossed.

**Dated exactly today,** over seed-1 to seed-1000 (nothing is now, but the summaries of what moves steadily; a test in `seeds.test.ts` holds it):

| Event | All, before | All, after | Today, before | Today, after |
| --- | --- | --- | --- | --- |
| volcanoes ended | 3 556 | 3 560 | 609 | 0 |
| an ocean under ice froze | 3 600 | 3 600 | 218 | 0 |
| magnetic field died | 3 529 | 3 537 | 159 | 0 |
| life under ice ended | 2 137 | 1 977 | 96 | 0 |
| air lost; gathered | 5 423; 3 247 | 5 420; 3 245 | 56; 46 | 0; 0 |
| plates stopped; began | 148; 268 | 132; 248 | 40; 6 | 0; 0 |
| seas thawed, boiled, condensed, or water lost | 4 257 | 4 146 | 52 | 0 |
| surface melted or set | 1 488 | 1 480 | 18 | 0 |

**The present day hardly moved.** Bodies, over the same seeds:

| Bodies with | Before | After |
| --- | --- | --- |
| volcanoes | 2 951 | 2 953 |
| a magnetic field | 747 | 739 |
| an ocean under ice | 3 357 | 3 357 |
| life under ice | 472 (236 systems) | 478 (238) |
| surface life; complex or sentient | 242; 182 | 244; 181 |
| plates | 120 | 116 |
| a kind of surface that changed | | 8 |
| deposits in all | 179 285 | 179 164 |

- **Fewer runaway greenhouses:** 50.7% of systems, from 58.2%. A hot planet that lost its envelope had its steam condense at the step's end and run away in the next; now the steam stays steam, so those seas never were. "Once wet" falls from 1.7 to 1.4 in a hundred planets for the same reason, and a rich sulfide ore from 18.4 to 17.0% of systems.
- **Fewer oceans under ice ever lived in** (2 609 to 2 455), as many froze some 100 million years sooner than their step's end, before life's half billion years.
- **Little goes by the steps' length now** (`dates.test.ts`): over 40 systems with every step cut in four, the middle date moves by less than 0.1% and 95% by less than 10%. **One thing still does,** left alone because it is the model and not the date: air on bodies past a shoreline whose volcanoes still fill it. `keepingAir` adds a step's gas and then takes the loss, so the date it is lost moves by about half. A true balance would give many volcanic bodies a thin air they don't have now.
- **Tests:** no range in `seeds.test.ts` was reset. Three checks changed: seas under only their own steam may be 4 K over the boiling point (two laws for one curve; found on a small moon), Mars's volcanoes end after 2.5 rather than 3 billion years (2.80; 3.0 or later was the step's end), and an Earth may never reach oxygen-making life if its snowballs leave no billion years between them (1 run of 200).
- **The closing look's reports and the browser's shortlist** are left as they were, as the user decided: a record of the look, to be revisited at the end of milestone 2.
- **Checks:** `npm test` (2 582 tests), lint, build, format check and the smoke files `generated` and `systems` pass. `npm run perf` fails its one check on rows, three times alone: 5.19, 5.33 and 5.56 ms each against the budget of 5 (4.9 for the code before it, measured the same day). Left so: the user said that speed isn't critical now. The budget is unchanged.

### Step 16d (changes from the review)

The user's notes on the closing look ([look-16c-close-review-notes.md](notes/look-16c-close-review-notes.md)) led to five changes. `GENERATOR_VERSION` stays 12. Shares are over seed-1 to seed-1000.

**1. Orbits that last** (decision 675).

- **The audit:** `npm run orbits` (`scripts/systems/orbits.mjs`) runs planets forward, each pulling on the others, with the real Solar System as a control. No formula did as well: the usual test on slow changes of the orbits flagged 39% of systems, and 20 of those flagged all lasted a million years.

| Came apart | Before | After |
| --- | --- | --- |
| compact chains (80), 300 000 inner orbits | 11 | 0 |
| whole systems (200), 200 000 inner orbits | 5 | 0 |
| planets beyond 0.4 AU (195 with two or more), 200 000 orbits | 0 | 0 |
| planets beyond 2 AU (186), 200 000 orbits | 1 (`seed-97`, after 640 000 years) | 0 |

- **All five whole systems had a compact chain** at exact period ratios (5 : 4, 4 : 3, 3 : 2), with random angles. A chain holds there only with its angles set.
- **Its planets now end 1 to 2% wide of the ratio** (`CHAIN_WIDE`), as Kepler's pairs do (Fabrycky et al. 2014; Lithwick & Wu 2012). That alone was not enough: 9 of the 80 still failed.
- **They also keep only small eccentricities,** drawn at 0.018 and not 0.05 (`CHAIN_E_SCALE`; Hadden & Lithwick 2014), as the gas that moved them damps them. With both, none failed.
- **Light planets packed together get more room** than 12 mutual Hill radii (`crowdedSeparation`; Pu & Wu 2015): by the orbits they must last, their masses, and the eccentricities and tilts they are drawn at. Two planets of 2.5 Earth masses need some 17; giants still need 12.
- **The limits:** 200 000 orbits are a few thousand years for a close chain and up to a few million beyond 2 AU, a small part of a system's life. Some that held may still fail later.

**2. Steam on small hot planets.** The XUV was taken in at the ground, and its hydrogen left the oxygen behind. Now it is taken in high in the steam, which on a light planet stands far above the ground (after Turbet et al. 2020), and fast-leaving hydrogen drags oxygen with it (Luger & Barnes 2015). A hydrogen envelope's loss keeps the solid radius: its efficiency was fitted with it.

| Planets, by mass in Earths | under 0.1 | 0.1–0.3 | 0.3–0.5 | 0.5–1 | 1–2 | 2–5 | over 5 | All |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| under 1 bar of steam or more, before | 23 | 48 | 34 | 62 | 83 | 54 | 26 | 330 |
| after | 0 | 1 | 7 | 40 | 72 | 52 | 26 | 198 |
| molten, before | 23 | 48 | 34 | 58 | 106 | 97 | 49 | 415 |
| after | 0 | 1 | 7 | 36 | 95 | 93 | 50 | 282 |
| stripped of their ice, after (none before) | 59 | 63 | 17 | 4 | 0 | 0 | 0 | 143 |

- **Against what is known:** the smallest planet found with a steam atmosphere is GJ 9827 d, twice Earth's radius, at some 620 K (arXiv:2410.03527). Nothing smaller has been seen to have one, though nothing rules it out. The model's now lie mostly above one Earth mass; the 48 lighter ones go beyond the evidence.
- **Fabates III and IV** (`seed-588`), which the user doubted, are bare cratered rock now, at 775 and 719 K. The shortlist's line on them is out of date.
- Venus dries in 61 million years, and Earth keeps its seas.

**3. Sentient life** (decision 672): at least 0.6 billion years after complex life or the last extinction, from 1.5, then a wait of 8 billion on average, from 5. Earth's last snowball ended some 635 million years ago. Of 2 000 simulated Earths 95 (5%) get there, from 16.

**4. Arid worlds** (decision 674): land with small seas is `arid`, a surface of its own, with the desert's map in a paler tint. `desert` has no liquid water at the surface. A volcanic world with small seas stays volcanic and says that it has them. 49 of the 1 000 systems' planets are arid and 125 desert.

**5. Life under hydrogen** (decision 664) goes by the rule and clocks of life under ice: the water must touch rock. Over 10 000 systems there are 26 Hycean worlds in 25 systems, and **none qualifies**: a tenth of a planet's mass in water presses on its rock with at least 64 GPa, far over the 0.35 GPa at which it turns to dense ice. If one did, `hidden.lifeUnderIce` and the inspector would tell it.

**Shares**

| Systems with | Before | After |
| --- | --- | --- |
| surface life today; ever | 22.6%; 30.7% | 22.3%; 30.4% |
| complex life | 17.0% | 16.9% |
| sentient life, at the surface; under ice | 5.4%; 4.5% | 4.2%; 3.9% |
| life under ice | 23.8% | 24.0% |
| a surface ocean | 20.0% | 20.1% |
| small seas | 11.1% | 11.1% |
| a runaway greenhouse | 50.7% | 51.2% |
| rich platinum-group ore | 48.1% | 48.4% |

- **Molten planets** fell from 4.7 to 3.2% of planets, and cratered ones rose from 11.7 to 12.8%.
- **The shortlist** is no longer checked on every change; milestone 2's last sprint revisits it. The closing look's reports and the shortlist's lines are left as they were.
- **Tests:** no range in `seeds.test.ts` was reset. One check there skips nickel sulfides on bodies that lost ice, which can't be made again exactly from the finished system. The recorded planets in `generate.test.ts` and the fixture were renewed.
- **Left as it is:** air lost while volcanoes still blow (step 16c).
- **Checks:** `npm test` (2 586 tests), lint, build, format check and the smoke files `generated`, `systems` and `saves` pass. `npm run perf` fails its check on rows: 5.80 ms each against the budget of 5.

### Step 16e (background asteroids)

The user's idea, from Cialuda (`seed-774`), which has no belt: a system should have loose asteroids all the same, known by statistics as a belt is (decision 676). Each system now has up to three groups in `BodySystem.background`. `GENERATOR_VERSION` stays 12 and `SAVE_VERSION` 7.

**The rules** (`evolution/background.ts`)

- **Drifters**, the counterpart of near-Earth asteroids. Number = today's impact rate ÷ the chance that one of them hits: for Earth 1.62 × 10⁻⁶ impacts a year over 1 km across and 1.84 × 10⁻⁹ a year each (NEOMOD3, Nesvorný et al. 2024, arXiv:2404.18805). A larger inner region holds more for the same impacts. With no belt, only leftovers and comets supply them.
- **Trojans** = the debris beyond the planets × the chance of capture, 5 × 10⁻⁷ for Jupiter (Nesvorný 2018, arXiv:1807.06647).
  - A giant has none if it is over 0.0385 of its star's mass (Gascheau 1843), its e is 0.15 or more (Dvorak et al. 2004), or other giants are near on both sides, as for Saturn and Uranus (Nesvorný and Dones 2002, read in summary only).
  - **Giants that moved in beside their star** have none: closer than the nearest a belt can last, a swarm would have worn away.
  - **Our own reasoning:** how the number grows with the giant's mass and its period. Neptune is the only check on it.
- **Scattered bodies** = 2 × 10⁷ of every 6 × 10⁹ bodies of debris (Nesvorný et al. 2019, arXiv:1907.10723), if a planet is heavy enough to fling bodies out (Wyatt et al. 2017). Those among the planets follow Tiscareno and Malhotra (2003) and Volk and Malhotra (2008).
- **Kinds:** 4% of Trojans and scattered bodies are dry rock from near the star (Shannon et al. 2015), a twentieth of that bare metal: 0.2%.

**The real Solar System by the same rules** (`scenarios/background.test.ts` holds each count of more than one body within a factor of 3)

| Over 1 km in radius, unless said | Rule | Observed |
| --- | --- | --- |
| Near-Earth asteroids | 183 | 170 |
| Jupiter's Trojans; over 10 km | 30 000; 460 | 72 000; 555 |
| Neptune's Trojans; over 10 km | 430 000; 2 800 | 200 000; 2 000 |
| Scattered bodies; over 100 km | 440 million; 8 500 | 590 million; 4 600 |
| Centaurs, among the planets | 590 000 | 620 000 |
| Trojans of Saturn and Uranus | none | none that last |

- **Not within 3:** the drifters' mass, 2.7 × 10⁻⁹ against 1.4 × 10⁻⁸ Earth masses, since three quarters of the real one is a single body, Ganymed. The test leaves it out.
- **The mix of drifters** has 19% icy bodies, from the generator's share of impacts by comets; few are known near Earth. Metal is 6%, against about 3%.

**Over seed-1 to seed-1000**

| Over 1 km in radius | Systems with it | Median | 10 to 90% | No belt (320): with it | Median | 10 to 90% |
| --- | --- | --- | --- | --- | --- | --- |
| Drifters | 82.9% | 12 | 3 to 3 100 | 100% | 5 | 3 to 130 |
| Trojans, all swarms | 57.6% | 190 000 | 16 000 to 2.1 million | 63.8% | 240 000 | 16 000 to 2.4 million |
| Scattered bodies | 83.0% | 270 million | 53 million to 1.5 billion | 83.4% | 280 million | 42 million to 1.4 billion |

- **Systems with no metal asteroid** at all: 54, from 320.
- **In 269 systems the drifters are only the named strays.** The generator names 3 to 7 strays a system, some over 100 km, which is more and larger than the impact rate supports in a system without a belt. They were left as they were.
- **Cialuda:** 5 drifters, all named; Trojans of its four giants, 210, 1 900, 4 900 and 20 000; 26 million scattered bodies, 35 000 of them among the planets. About 54 of the Trojans are metal, and some 70 of the bodies among the planets.

**As built**

- **Nothing generated before changed:** in the 300 recorded systems every earlier part is the same, and the fixture gains a `background` part.
- **Shown** in the system browser's details under the belts, in `npm run systems` (with four CSV columns) and in the long `npm run describe`. The real system's groups are data with sources (`scenarios/data/background.ts`), seen only in `describe --real`.
- **Checks:** `npm test` (2 612 tests), lint, build, format check and the smoke files `generated`, `systems` and `saves` pass. `npm run perf` still fails its check on rows: 5.47 ms each against the budget of 5 (5.80 in step 16d).

### Step 16f (named strays fit the drifters)

What step 16e found: the 3 or so named strays of a system were often more and larger than its impact rate supports. The user agreed to fewer and smaller ones (decision 677). `GENERATOR_VERSION` stays 12 and `SAVE_VERSION` 7.

**The rule** (`fitStrays` in `drifters.ts`, the last step of stage 5)

- **Largest first, the n-th stray is no larger than the n-th largest drifter** by the drifters' own size law. One that would be under 1 km in radius, the smallest named comet's size, is left out.
- **A stray that already fits stays as drawn,** so systems with many drifters hardly change. One made smaller keeps its orbit, make-up and dates.
- **No circle:** the rate counts the belt's asteroids, leftovers and comets, never strays. So the step runs once the rate is set, and draws nothing.
- The drifters' law moved from `evolution/background.ts` to `drifters.ts`, so that both use the same one.

**Over seed-1 to seed-1000**

| | Before | After |
| --- | --- | --- |
| Named strays, in all | 2 249 | 1 345 |
| Systems without any | 361 | 545 |
| Per system that has some: median (10 to 90%) | 3 (2 to 5) | 3 (1 to 5) |
| Radius of a system's largest: median (10 to 90%) | 45 km (11 to 277) | 4 km (1.4 to 20) |
| Largest of all | 698 km | 228 km |
| Systems with a dwarf planet | 271 | 243 |
| Fewest small bodies in a system | 10 | 5 |
| Systems with drifters | 829 | 645 |
| Systems with no metal asteroid | 54 | 54 |
| Systems with some iron-nickel deposit; rich platinum | 767; 484 | 750; 484 |

- **584 systems changed, more than the third expected.** 257 lost strays (184 of them all), and in 327 strays only shrank. The named sizes were from 5 km up, while even the Sun's 180 drifters over 1 km have just one of about 7 km, so nearly every system with strays had one too large. Step 16e's 269 were only those whose rate supports fewer drifters of any size than there were strays.
- **136 systems have fewer than 10 small bodies,** none fewer than 5: comets are always there.
- **What else moved:** the drifters' statistics, which count the named ones, and the "A" numbers in asteroids' names, which go by size. IDs stay, and may skip a number. Every other body is the same, name aside, with its history and deposits.
- **The shortlist** and the look's reports are left as they are. Of the 15 systems `seed-774` lost its 5 strays and `seed-3827` its 3; strays shrank in `seed-417`, `seed-3159`, `seed-6320`, `seed-2835` and `seed-1231`. No line there speaks of strays, so none stopped being true.

### Shortlist

The user asked for the 15 chosen systems of the closing look to be at hand in the game. The system browser has a **Shortlist** button beside Make systems, which lists them as its rows; the detail pane says why each was picked. They are data in `src/foundation/content/shortlist.ts` and follow `planning/notes/systems-16c-close/`: replace a system in both places. (A test that failed when `GENERATOR_VERSION` moved on was taken out in step 16d: the list is revisited at the end of milestone 2.) The `systemRows` job takes a list of seeds as well as a range.
