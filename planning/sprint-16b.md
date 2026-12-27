# Sprint 16b — Wide binaries, red giants, belts and rings: detailed plan

This expands [sprint 16b](milestone-2-sprints.md#sprint-16b--wide-binaries-and-red-giants) of milestone 2. It follows "World generation" in [features.md](../docs/features.md#world-generation), [Generation pipeline](../docs/architecture.md#generation-pipeline) and [Celestial bodies](../docs/architecture.md#celestial-bodies). At the user's request it also takes two items from the 16c candidates raised at the [sprint 16 checkpoint](notes/checkpoint-16.md#rings-belts-and-clouds): **belts as regions with a population**, beyond their named bodies, and **planetary rings**.

**Status:** in progress: steps 1 (interface), 2 (the companion), 3 (red giants), 4 (belts), 5 (rings), 6 (play), 7 (statistics and the browser), 8 (the map and the inspector) and 9 (tuning and docs) built. Step 10, the last look with the user, is prepared in [look-16b.md](notes/look-16b.md); the sprint closes after it.

**Goal:** four things the generator can't make yet, each common in reality:

- **Wide binaries:** a second star at 100 to 1 000 AU in about a fifth of systems. It cuts the disk short and may stretch an outer planet's orbit. It is on the map as a real body with its own sphere of influence, a landmark and a faint second light.
- **Red giants:** a rare variety of G and F system whose star has left the main sequence. Inner planets are swallowed, orbits widen as the star loses mass, and the warm zone moves out, thawing water under hydrogen envelopes and boiling the ice off airless moons (icy moons that thaw into seas were moved to 16c during step 3).
- **Belts as populations:** each belt has a mass, counts of bodies by size, its largest body, a mix of kinds (stony, carbonaceous, metal, icy) and how stirred its orbits are. It is drawn on the map as a band.
- **Planetary rings:** whether a planet has rings, how far they reach, whether they are bright and massive or faint and dusty, and what they are made of. They are drawn on the map, the real Saturn's included.

**Out of scope:**
- planets of the companion (at 20 km/s it is about 70 years away), close binaries, white dwarfs, and stars past the red giant branch's tip (helium burning, the asymptotic giant branch);
- an Oort cloud, and the companion's effect on long-period comets (left to 16c or later; noted in gameplay-ideas);
- rings round moons, dwarf planets or small bodies (Haumea, Chariklo and Quaoar have them, but minor bodies are markers on the map);
- any physics for rings or belts: ships pass through both, as through Saturn's rings today (S8b-6);
- what is known of any of this (sprint 17), and finding belt bodies (sprint 19);
- the companion's pull during the arrival (sprint 18 uses what this sprint provides);
- solar power near a red giant (sprint 21).

## Settled before the sprint

| Question | Answer |
| --- | --- |
| **How does patched conics carry the companion?** (the sprint list's first decision) | The companion is an ordinary **major body**, class `'star'`, orbiting the main star on rails, with `star` info. Its **sphere of influence is capped at its Hill radius at periapsis**, `a(1−e)·(m/3M)^(1/3)`, because Laplace's formula fails when the masses are alike: for equal masses it reaches the main star. The cap applies only to non-root stars, so no existing body's SOI changes. The main star stays fixed at the origin. Its drift about the barycentre (about 1 km/s) is uniform over a run, and the companion's tidal pull on the inner system (about GM_c·r/d³) is ignored, as all n-body terms are (decision 64). A ship that flies out there enters the companion's SOI as it would a planet's (S16b-1) |
| What share of systems have a companion? | **About 20%**, near the real share of Sun-like stars with a companion between 100 and 1 000 AU. More round F stars, fewer round M dwarfs (S16b-2) |
| Where do belt populations and rings live? | **On the system model**, saved: `BodySystem.belts` and `Body.rings`, `SAVE_VERSION` 6. The map draws both from the model, and sprints 17 and 19 can use them. The real Sun's system gets its main belt, its Kuiper belt and the four giants' rings as data (S16b-3) |
| How does the companion light the map? | **A faint visible fill:** a second, dim light in the companion's colour, much brighter than physics gives (in reality about a millionth of the main star's light), so that bodies show a faint second terminator. The companion is also drawn as a bright, labelled star (S16b-4) |

Once agreed, these go in `docs/decisions.md` *(done in step 9, with 656, nitrogen in the air)*:
- **651:** the companion in the model, with an SOI capped at its periapsis Hill radius for non-root stars only, and the main star fixed;
- **652:** wide binaries, about 20% of systems: Öpik separations, a flat mass ratio, an isotropic tilt, and Holman and Wiegert's stable limit;
- **653:** red giants. An evolutionary track, about 7% of G and F systems, mass loss, swallowing. Stage 6 may widen orbits by the star's lost mass, which amends S15's "stage 6 changes no orbit";
- **654:** belts and rings on the system model, `SAVE_VERSION` 6;
- **655:** the companion's faint fill light.

Decision 650's list of 16c candidates loses "rings, belts as regions with an unseen population"; the Oort cloud stays there.

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | `StarInfo.phase`, non-root stars and their SOI cap, `Belt` and `Rings` in `model/system/`. The generator's new public types. `SAVE_VERSION` 6. A fixture of generator 9's systems | |
| **A. Companion**, `generation/systems/` stages 1 to 5 and the conversion | Drawing it, the stable zone, truncating the disk, belts and comets, the Kozai effect, the companion `Body` | Interface |
| **B. Red giants**, `generation/systems/` stage 1 and `evolution/` | The track, the late steps, swallowing, orbits widening, drying, today's star in the conversion | Interface |
| **C. Belts and rings**, `generation/systems/evolution/` (new last steps) and `generation/scenarios/` | Belt populations, ring rules, the real system's belts and rings | Interface; best after A and B, because both change belts and temperatures, but can start without them |
| **D. Play**, `model/sim/` (tests only), `generation/scenarios/`, `app/render/camera/` | The companion's SOI in flight, camera reach and framing, the stand-in's home | Interface, A |
| **E. Statistics and browser**, `stats.ts`, `scripts/systems/`, `app/store/systemBrowser.ts`, `app/ui/systems/` | Rows, the report, filters, columns, the diagram and the detail | Interface types of `SystemRow` |
| **F. Map and inspector**, `app/render/`, `app/ui/panels/` | The companion's light and look, a giant star's look, belt bands, model rings, the inspector's star, belt and ring sections | Interface |

A, B and C are independent after step 1 except where noted. D, E and F need only the interface and can start from hand-made systems (`model/system/testSystem.ts` gains a binary and a ringed giant).

## Interface

```ts
// model/system/body.ts

export interface StarInfo {
  type: 'M' | 'K' | 'G' | 'F';
  luminosity: number;
  temperature: number;
  /** Absent on the main sequence (S16b-12). */
  phase?: 'subgiant' | 'red-giant';
}

/**
 * A planet's rings, as the generator placed them, or the real giants' (S16b-20). Plain data;
 * render-only in play: nothing in the sim collides with them (S8b-6).
 */
export interface Rings {
  /** km from the planet's centre, in its equatorial plane. inner > radius, outer > inner. */
  inner: number;
  outer: number;
  /** Bright: massive and optically thick (Saturn). Faint: tenuous dust (Jupiter, Neptune). */
  kind: 'bright' | 'faint';
  composition: RingComposition;
  /** kg, an estimate. */
  mass: number;
  /** Typical normal optical depth: ~1 for bright rings, 10⁻⁶ to 10⁻³ for faint ones. */
  opticalDepth: number;
}
export type RingComposition = 'ice' | 'rock' | 'dust';

/** A belt: a region of small bodies round a star, beyond its named ones (S16b-16). Plain data. */
export interface Belt {
  /** 'gen-belt-inner', 'gen-belt-outer'; 'main-belt', 'kuiper-belt' in the real system. */
  id: string;
  /** "Tavira Belt", "Tavira Outer Belt". */
  name: string;
  kind: 'asteroid' | 'kuiper';
  /** The star it circles. */
  parentId: BodyId;
  /** km: the semi-major axes its bodies span. */
  inner: number;
  outer: number;
  /** The bodies' typical eccentricity and inclination (rad, to the parent's reference plane). */
  eccentricity: number;
  inclination: number;
  /** kg, all bodies together. */
  mass: number;
  /** Bodies larger than 1, 10 and 100 km in radius, the named ones included. */
  counts: { over1km: number; over10km: number; over100km: number };
  /** km: its largest body's radius (a named body, when it has any). */
  largestRadius: number;
  /** Shares of its bodies by number, adding up to 1. */
  composition: Record<BeltClass, number>;
}
export type BeltClass = 'stony' | 'carbonaceous' | 'metal' | 'icy';

export interface BodyInput {
  // … as now, plus:
  /** Planets only, generated or real (S16b-20). */
  rings?: Rings;
}

export interface BodySystem {
  epochJd: number;
  rootId: BodyId;
  bodies: Record<BodyId, Body>;
  /** Absent or [] when there are none (S16b-16). Ordered outward. */
  belts?: Belt[];
}
```

`buildBodySystem` (S16b-1): a **non-root star** must be a child of the root and have `star` info. Its `soiRadius` is `min(laplaceSoiRadius(a, μ, μ_parent), hillAtPeriapsis(a, e, μ, μ_parent))`. Every other body keeps its Laplace SOI, unchanged to the last bit. `hillAtPeriapsis` goes in `foundation/orbital/soi.ts`.

Validation, new:
- **rings:** only on `'planet'`; radius < inner < outer; finite positive mass; optical depth in (0, 10]; a known kind and composition; outer below the innermost major moon's periapsis;
- **belts:** a unique id; a parent that exists and is a star; 0 < inner < outer; mass > 0; counts that are whole and fall (≥ 1 over 100 km only if the largest is over 100 km); composition shares ≥ 0 adding up to 1 within 10⁻⁹; e in [0, 1); i in [0, π];
- **`StarInfo.phase`:** a known phase.

```ts
// foundation/orbital/soi.ts
/** The Hill radius at periapsis: a(1−e)·(μ/3μ_parent)^(1/3) (S16b-1). */
export function hillAtPeriapsis(a: number, e: number, mu: number, parentMu: number): number;

// gameplay/game/save.ts
export const SAVE_VERSION = 6; // 6: rings, belts, a star's phase, non-root stars (S16b-3)
```

```ts
// generation/systems/types.ts

export interface CompanionFacts {
  /** 'gen-companion'. */
  id: BodyId;
  name: string;           // "<star> B"
  type: StarType;
  mass: number;           // M☉
  luminosity: number;     // L☉
  radius: number;         // R☉
  temperature: number;    // K
  /** Orbit about the main star, AU and rad, relative to the disk's (the map's) plane. */
  a: number; e: number; i: number; node: number; periapsis: number; meanAnomaly: number;
  /** AU: Holman & Wiegert's critical semi-major axis round the main star (S16b-6). */
  stableLimit: number;
}

export interface LateStar {
  phase: 'subgiant' | 'red-giant';
  /** Years after collapse when it left the main sequence. */
  turnoff: number;
  /** Today's values; StarFacts' own stay the main-sequence star's (S16b-11). */
  luminosity: number;
  radius: number;
  temperature: number;
  mass: number;
}

export interface StarFacts {
  // … as now: mass, luminosity, radius and temperature stay the main-sequence star's, which is
  // what stages 2 to 5 read (S16b-11), plus:
  late?: LateStar;
  companion?: CompanionFacts;
}

export interface RingFacts extends Rings {
  planetId: BodyId;
  /** How the rings came to be (S16b-21). */
  origin: 'torn-moon' | 'debris' | 'dust';
}

export interface BeltFacts {
  group: 'inner-belt' | 'outer-belt';
  inner: number;     // AU, as now
  outer: number;
  /** The `Belt` the conversion puts on the system, distances in km there (S16b-16). */
  population: Omit<Belt, 'id' | 'name' | 'parentId' | 'inner' | 'outer'>;
}

export interface SystemSummary {
  // … as now, plus:
  rings: RingFacts[];
  /** Planets (and their moons) swallowed by a red giant, with the time (S16b-13). */
  swallowed: { id: BodyId; name: string; time: number }[];
  /** Bodies frozen at turnoff with liquid water today: a red giant's thaw (S16b-15). */
  thawed: BodyId[];
  /** The planet whose orbit the companion stretched, if any (S16b-8). */
  kozai?: BodyId;
}

export const GENERATOR_VERSION = 10;
```

`SystemRow` (`stats.ts`) gains:
- `companion: { type: StarType; a: number; e: number; massRatio: number; stableLimit: number } | null`;
- `starPhase: 'main-sequence' | 'subgiant' | 'red-giant'`;
- `starRadius` (R☉, today), `swallowed`, `thawed`, `kozai` (boolean);
- `rings` and `brightRings` (counts);
- `belts: { kind; mass; over1km; largestRadius }[]`;
- in `diagram`: each planet's `rings` (`'bright' | 'faint' | null`) and the companion's distance.

## Decisions made for this sprint

### The companion

- **S16b-2 Drawing it.** *(Chances tuned in step 2; the lightest companion: S16b-30.)* Stage 1, from its own stream `purposeRng(stage, STAR_ID, 'companion')`, after every other draw of the stage, so a system without a companion is unchanged.
  - **Chance by the main star's type**, `COMPANION_CHANCE`: F 0.30, G 0.22, K 0.18, M 0.12, tuned so that about 20% of all systems have one (Raghavan et al. 2010; Moe and Di Stefano 2017).
  - **Mass ratio** q uniform in [0.1, 1] (flat for wide pairs, Raghavan 2010). The companion's facts come from `starFor` by mass, at the same age: it is on the main sequence, being lighter.
  - **Separation** log-uniform from 100 to 1 000 AU (Öpik's law).
  - **Eccentricity** uniform in [0, min(0.7, 1 − `MIN_COMPANION_PERIAPSIS`/a)], with `MIN_COMPANION_PERIAPSIS` 60 AU, so the stable zone is never under about 10 AU.
  - **Orientation** isotropic to the disk's plane (cos i uniform); node, periapsis and mean anomaly uniform.
- **S16b-6 The stable zone.** Holman and Wiegert (1999, AJ 117, 621) eq. 1 for S-type orbits: `a_c/a_b = 0.464 − 0.380μ − 0.631e + 0.586μe + 0.150e² − 0.198μe²`, with μ = m_c/(m★ + m_c), in `stableLimit(a, e, μ)` (pure, in `companion.ts`). Everything round the main star keeps its **whole orbit** (apoapsis) under `STABLE_SHARE` (0.9) × a_c.
- **S16b-7 What it cuts short.** *(The disk ends at 0.9 a_c, not a_c: S16b-33.)*
  - **Stage 2:** the disk's outer edge is `min(drawn, a_c)`. No draw changes, so a system whose drawn edge is already inside is unchanged up to stage 4's Kozai step.
  - **Stage 3:** cores stop at the edge, as now.
  - **Stage 5:** `outerBeltZone` and the comets' orbits take an outer limit, `STABLE_SHARE` × a_c, for apoapsis. A belt or comet that can't fit isn't made: it falls back on the existing "no room" paths.
  - Each truncation logs `truncated` on the star, with a_c and the edge it removed.
- **S16b-8 The Kozai effect** *(two amendments: S16b-31, S16b-32)* (Kozai 1962; Lidov 1962; Takeda and Rasio 2005 for planets in binaries). A new last step of stage 4, `kozaiStep`, after `settleEccentricities` and before `roundCloseOrbits`, so a planet driven close to the star can be rounded into a hot planet (Fabrycky and Tremaine 2007). It applies to the **outermost planet only**, when:
  - the mutual inclination i_m lies between 39.2° and 140.8°;
  - it is decoupled from its neighbour: period ratio ≥ `KOZAI_DECOUPLED_RATIO` (4), or it is the only planet;
  - the Kozai time `(2/3π)·(P_b²/P_p)·(M_tot/m_c)·(1−e_b²)^(3/2)` is under the star's age;
  - and a draw at `KOZAI_CHANCE` (0.5, standing for the suppressions not modelled: relativity, the star's oblateness, a massive disk) succeeds, from `purposeRng(stage, planet, 'kozai')`.

  Its eccentricity is then drawn as a phase of the cycle, `e = e_max·|sin φ|`, with `e_max = √(1 − (5/3)cos² i_m)` and capped at `MAX_E_KOZAI` (0.9). Its inclination follows from `√(1−e²)·cos i` being kept, measured to the binary's plane and turned back into the map's frame. If its whole orbit then comes within `MIN_ORBIT_GAP_HILL` of its neighbour's, it is **ejected** (logged `kozai-ejected`, into `removed`). Otherwise it is logged `kozai`, with e and i before and after. Target: a few percent of binary systems; the share is reported.
- **S16b-9 The conversion.** The companion is `Body` `gen-companion`, named "<star> B", class `'star'`, with `star` info, `parentId: 'gen-star'`, μ = G·m_c, and its orbit with `n = √((μ★+μ_c)/a³)`. Its spin is drawn like the main star's from its own conversion stream. Planets' orbits keep `n = √((μ★+μ)/a³)`. The companion's history has its own entry, `formed`, with type, mass and orbit.

### Red giants

- **S16b-10 Who.** In stage 1, from `purposeRng(stage, STAR_ID, 'late-life')`: a G or F star is **evolved** at `EVOLVED_CHANCE` (tuned so that about 7% of G and F systems are, the sprint list's 5 to 10%), when its lifetime × (1 + `RGB_END`) ≤ `MAX_EVOLVED_AGE` (12 Gyr). Most low-mass G stars can't be. Its age becomes `lifetime × (1 + τ)`, with τ uniform in [0, `RGB_END`]. The main stream's age draw still happens, and is unused, so no other draw moves. Sampling τ evenly in time is what nature does: most evolved stars are subgiants or low on the giant branch, and few are near its tip.
- **S16b-11 Main-sequence facts stay put.** `StarFacts.mass`, `luminosity`, `radius` and `temperature` keep the main-sequence star's values, taken as those at turnoff, because the disk, the cores and the moons (stages 2 to 5) saw that star. Today's values are in `late`. Every reader of `star.luminosity`, `star.mass` and `star.radius` (43 today) is checked, and those that mean "today" go through one helper, `todayStar(star)`. That covers the conversion's `StarInfo`, its radius and μ, `conditionsOf`, present-day temperatures, small bodies' temperatures and the deposits' `fixed.temperature`.
- **S16b-12 The track** *(the base's radius is 2.2 R☉, not 4: step 3's note)* (`lateStar.ts`, pure: `lateTrack(star, τ)` → `LateStar`). It is anchored on Sackmann, Boothroyd and Kraemer (1993, ApJ 418, 457) for the Sun, scaled by lifetime:
  - **Subgiant**, τ in [0, `SUBGIANT_END` 0.07]: L rises from 1 to `RGB_BASE_GAIN` (2.5) times the turnoff luminosity, and T falls to `RGB_BASE_TEMPERATURE` (4 900 K).
  - **Red giant branch**, τ in [0.07, `RGB_END` 0.12]: with s the share of the way along, `log L = log L_base + (log L_tip − log L_base)·s^RGB_SHAPE`, with `L_TIP` 2 350 L☉ (nearly the same for every star under 2 M☉, since the helium flash comes at the same core mass) and `RGB_SHAPE` 3. T falls to `T_TIP` 3 100 K.
  - **Radius** from `R = √L·(5 772/T)²`: about 4 R☉ at the giant branch's base and 168 R☉ at the tip.
  - **Mass lost:** none as a subgiant. On the branch, `MASS_LOSS_TIP` (0.25 M☉, capped at 30% of the mass) × (L/L_tip)^`MASS_LOSS_POWER` (1.2), a stand-in for Reimers' law integrated.

  Since radius and lost mass only grow along the track, today's values are also the largest the star has had.
- **S16b-13 Stage 6's late steps.** *(The reach: S16b-34; belts inside it: S16b-36; swallowed bodies' list and names: step 3's note, S16b-37.)*
  - **Step times:** `stepTimes(age)` becomes `stepTimes(star)`. A main-sequence star keeps its 30 log-spaced steps to its age, unchanged. An evolved one has the 30 steps up to turnoff, then `LATE_STEPS` (8) evenly from turnoff to its age.
  - **Contexts:** `stepContexts` gains the star's radius and an `orbitScale`, M_turnoff/M(t), at each step. `luminosityAt` keeps Gough's brightening up to turnoff and follows the track after it. Every process that uses a body's `a` reads `a × orbitScale`.
  - **Swallowing:** before the processes of each step, a planet whose periapsis × `orbitScale` is under the star's radius × `tidalReach(mass)` is swallowed. `tidalReach` grows from `MIN_STAR_RADII` + 1 for small planets to 3 for a Jupiter mass and above (Villaver and Livio 2009, ApJ 705, L81). The planet's evolution ends, logged `swallowed`, and its moons go with it (`swallowed-with-planet`). They move to `ws.removed`, keep their history, and appear in `summary.swallowed`. Small bodies whose periapsis is inside the reach are removed the same way at the end of the stage.
  - **Orbits widen:** at the end of stage 6, before deposits and before the new steps, every planet's and small body's `a`, the belts' edges and the companion's orbit are multiplied by the last `orbitScale` (adiabatic mass loss). Moons keep their orbits about their planets. This is the one change of orbit stage 6 makes (decision 653).
- **S16b-14 Small bodies dry out.** *(Only past turnoff: S16b-35.)* `evolution/smallBodies.ts` gains a check after its melt pass. A comet or icy small body whose temperature at periapsis today is over `ICE_LOSS_TEMPERATURE` (180 K) loses `ICE_LOSS_SHARE` (0.9) of its ices and water, is logged `dried-out`, and a comet becomes class `'asteroid'` (an extinct comet). It is deterministic, with no draw. On a main-sequence star it changes nothing; this is asserted for generator 9's fixture.
- **S16b-15 Thawing** needs no new rule. *(Wrong for icy moons, which never thaw: step 3's note.)* The existing processes melt ice and form seas under the giant's light, and their threshold entries are logged as now. `summary.thawed` lists bodies whose water was frozen at turnoff and liquid today. Life's rules already run at their per-Gyr odds over the late steps: a short second chance, reported in the statistics, not tuned.

### Belts

- **S16b-16 What a belt is.** Each `BeltFacts` gains a `population`, made by a new last step of stage 6, `beltStep`. It runs after the orbits widen and before `depositStep`, and draws only from `purposeRng(stage, 'gen-belt-<group>', 'population')`. The conversion makes a `Belt` per `BeltFacts` (km, named "<star> Belt" and "<star> Outer Belt") and puts the list on `BodySystem.belts`. The named small bodies stay as they are; the belt describes the whole population they belong to.
- **S16b-17 Sizes.** *(Kuiper belts and the mass amended in step 4: S16b-39, S16b-40.)* The cumulative size distribution is a power law anchored on the belt's **largest named body**: `N(>R) = (R/R_largest)^−q`, with q drawn uniform in `BELT_SLOPE`. It is [2.0, 2.5] for asteroid belts (the main belt is about 2.2 over a few km; Bottke et al. 2005) and [2.5, 3.0] for Kuiper belts (Fraser et al. 2014, for the small end).
  - **Counts** over 1, 10 and 100 km follow, never fewer than the named bodies above each size.
  - **Mass** is the integral of the distribution from `BELT_MIN_RADIUS` (0.1 km) to R_largest, plus the named bodies' own masses at the top end, using the belt's mean density from its mix. With q < 3 the mass is dominated by the largest bodies, as in the main belt, where Ceres holds about a third.
  - A belt with no named bodies (possible when its share rounds to none) has no `Belt`.
- **S16b-18 The mix of kinds**, by number, from the same rules that give its named bodies their make-up (`drawMakeUp`, S14-20), integrated over the belt rather than taken from its sample of 10 to 60:
  - **stony:** the share of the belt's span inside the water line;
  - **carbonaceous:** the share beyond it;
  - **metal:** `INNER_ORIGIN_SHARE` × the odds of a broken core (S16-7);
  - **icy:** the share beyond the carbon-dioxide line, and all of a Kuiper belt but its metal share.

  The four are renormalised to add up to 1.
- **S16b-19 Stirring.** The eccentricity and inclination are the root mean square of its named bodies'. A Kuiper belt's are those of its named bodies as now. A belt whose neighbouring giant migrated in a grand tack, or whose star has a companion, gets no extra stirring this sprint; that is noted as a 16c candidate.

### Rings

- **S16b-20 Who has rings.** *(This and the next two amended in step 5: S16b-42 to S16b-46.)* A new last step of stage 6, `ringStep`, after `beltStep`, from `purposeRng(stage, planet, 'rings')`, reading today's planet, its moons and today's temperature (so a red giant's heat is allowed for).
  - **Gas giants, ice giants and sub-Neptunes:** faint rings at `FAINT_RING_CHANCE` (0.8; all four of the Sun's giants have them); bright rings at `BRIGHT_RING_CHANCE` (0.15 giants, 0.05 sub-Neptunes), drawn first.
  - **Rocky and icy planets:** faint rock rings at `ROCKY_RING_CHANCE` (0.02), as from a torn moon or impact debris.
  - **None** round a planet without room: `outer` must stay under `RING_MOON_CLEARANCE` (0.9) × the innermost major moon's periapsis, and over `inner`.
- **S16b-21 Extent and make-up.**
  - **Roche limit** for the particles: `d = 2.456·R_p·(ρ_p/ρ_r)^(1/3)`, with ρ_r 900 kg/m³ for ice and 2 500 for rock.
  - **Bright rings:**
    - inner edge 1.1 to 1.5 planet radii, and above the atmosphere's height;
    - outer edge 0.8 to 1.0 × the Roche limit for their material;
    - mass log-uniform 10¹⁸ to 10²⁰ kg (Saturn's about 1.5 × 10¹⁹; Iess et al. 2019);
    - optical depth 0.5 to 2;
    - origin `'torn-moon'` (Canup 2010), logged `rings-formed` on the planet at a time drawn after its moons formed.
  - **Faint rings:**
    - from 1.3 R to 2 to 3.2 R (Jupiter's gossamer rings reach 3.2), capped by the moons;
    - mass 10¹⁰ to 10¹⁴ kg; optical depth 10⁻⁶ to 10⁻³;
    - origin `'dust'`, from small inner moons; or `'debris'` round rocky planets.
  - **Composition:**
    - ice if the planet formed beyond the water line and its equilibrium temperature today is under `ICE_RING_TEMPERATURE` (150 K);
    - otherwise rock for bright rings and debris, and dust for faint rings.
    - A bright ring that would be ice but is too warm today (a red giant's thaw) is kept as a faint rock ring, logged `ring-ice-lost`.
- **S16b-22 The real system.** *(Belt figures corrected in step 4, ring figures in step 5; see their notes.)* In `scenarios/realSystem.ts` (data in `scenarios/data/`, cited):
  - **Saturn:** bright, ice, 74 500 to 140 220 km (the C ring to the A ring), 1.5 × 10¹⁹ kg, τ about 1;
  - **Jupiter:** faint, dust, 92 000 to 226 000 km;
  - **Uranus:** faint, dust, 41 800 to 51 150 km; its narrow dark rings are optically thick, but this sprint has only two kinds, as noted in the source;
  - **Neptune:** faint, dust, 41 900 to 62 930 km;
  - **the main belt:** 2.1 to 3.3 AU, 2.4 × 10²¹ kg (Pitjeva and Pitjev 2018), about 1.1 million over 1 km in diameter (so about 200 000 over 1 km in radius), about 200 over 50 km radius, Ceres 470 km; mix about 75% carbonaceous, 17% stony, 8% metal by number;
  - **the Kuiper belt:** 30 to 50 AU, about 0.02 M⊕, about 100 000 over 50 km radius, Pluto 1 188 km, icy.

  `RINGS_BY_ID` in `render/bodyStyle.ts` keeps only Saturn's texture and its calibrated edges for drawing.

### Play and the map

- **S16b-23 Flight.** *(One fix was needed: S16b-47.)* The sim needs no new code: the companion is a major child of the root, and SOI changes already handle any. A sim test flies a ship from a heliocentric orbit into a test companion's SOI and out again.
- **S16b-24 Camera.** *(The farthest zoom is worked out per system instead: S16b-48.)*
  - `MAX_DISTANCE` (5 × 10¹⁰ km, about 330 AU) rises to 4 × 10¹¹ km (about 2 700 AU), so the companion's whole orbit fits; precision at that zoom is checked by the existing precision tests.
  - Framing the main star ignores child stars, so "frame the system" still frames the planets.
  - Framing the companion shows the companion and the main star.
- **S16b-4 The companion's look.**
  - The companion is drawn as a star (`MeshBasicMaterial`, its temperature's tint).
  - `BodyLayer` adds a second `PointLight` for each non-root star, in its colour, at intensity `COMPANION_FILL` (0.25 of `SUN_INTENSITY`) × its luminosity relative to the main star's, raised to the power 0.25, so a dim M-dwarf companion still shows.
  - The light moves with the body each frame.
  - Its label and orbit line are those of any body; the system tree lists it under the star.
- **S16b-25 A giant star's look:** *(the lost mass: S16b-53)* the sphere at its radius (up to about 0.8 AU), its tint from its temperature, as now. The inspector's star section shows the phase, today's radius in R☉ and AU, and the mass it has lost.
- **S16b-26 Belts on the map:** *(how they are drawn and named: S16b-54, S16b-55)* a **Belts** layer (on by default, in the map filters).
  - Each belt is drawn as a faint flat annulus from inner to outer, in the parent star's plane: a ring mesh, its alpha falling towards the edges and scaled by log(mass).
  - It is labelled with its name at its outer edge.
  - It is not pickable. Its facts are in the star's inspector, under a **Belts** section: span, mass, counts, largest, mix, e and i.
- **S16b-27 Rings on the map** are drawn from `Body.rings` by `createRingMesh`:
  - Saturn keeps its texture.
  - Other bright rings get a radial strip made in `planetRings.ts` from the planet's id: a few gaps and bands, tinted by composition.
  - Faint rings are a uniform strip at low alpha.

  The planet's inspector shows a **Rings** line: kind, composition, span in planet radii, mass.

### Statistics and the browser

- **S16b-28 Report.** `npm run systems` gains a **Stars** block:
  - the share with a companion, by type;
  - the companion's median separation and stable limit;
  - the Kozai share;
  - the shares of subgiants and red giants among G and F;
  - mean swallowed, and the share with a thaw.

  A **Rings and belts** block adds:
  - the share of giants with bright and with faint rings;
  - rocky ring share;
  - the median belt mass and number over 1 km, by kind.

  `csvText` gains the matching columns.
- **S16b-29 Browser.** *(Changed in step 7: S16b-50 to S16b-52.)*
  - **Filters:** "Binary", "Evolved star" and "Bright rings".
  - **Columns:** "Companion" (type and separation, or —) and "Star" (its phase, after the type).
  - **The diagram:**
    - an arrow at its right edge with the companion's type and distance;
    - the main star drawn larger when evolved;
    - swallowed planets as hollow ghosts at their old distances;
    - rings as a short bar through a planet;
    - belts shaded by log(mass), as bands already are.
  - **The detail** lists the companion, the star's phase and what it swallowed and thawed, the rings, and each belt's population.

## Files

| File | Change |
| --- | --- |
| `foundation/orbital/soi.ts` | `hillAtPeriapsis` |
| `model/system/body.ts` | `StarInfo.phase`, `Rings`, `Belt`, `BeltClass`, `RingComposition`; `BodyInput.rings`, `BodySystem.belts`; the non-root star's SOI cap; validation |
| `model/system/testSystem.ts` | a binary test system and a ringed giant |
| `model/system/CLAUDE.md` | the new fields and rules |
| `gameplay/game/save.ts` | `SAVE_VERSION` 6 and its comment |
| `generation/systems/types.ts` | `CompanionFacts`, `LateStar`, `RingFacts`, `BeltFacts.population`, summary fields, `GENERATOR_VERSION` 10 |
| `generation/systems/companion.ts` (new) | `drawCompanion`, `stableLimit`, `kozaiStep`, `kozaiTime`, `kozaiMaxEccentricity` |
| `generation/systems/lateStar.ts` (new) | `drawLateLife`, `lateTrack`, `tidalReach`, `todayStar` |
| `generation/systems/cloud.ts` | calls both draws last, on their own streams |
| `generation/systems/disk.ts` | the outer edge truncated at a_c, logged |
| `generation/systems/migration.ts` | `kozaiStep` in stage 4's order |
| `generation/systems/smallBodies.ts` | the apoapsis limit for the outer belt and comets |
| `generation/systems/evolution/star.ts` | `luminosityAt` with the late track; `starMassAt`, `starRadiusAt`, `orbitScaleAt` |
| `generation/systems/evolution/evolve.ts` | `stepTimes(star)`, the late contexts, swallowing, widening, then `beltStep`, `ringStep`, `depositStep` |
| `generation/systems/evolution/processes.ts` | `a × orbitScale` wherever flux is computed |
| `generation/systems/evolution/smallBodies.ts` | drying out |
| `generation/systems/evolution/belts.ts` (new) | `beltStep`, `beltPopulation` (pure), `beltMix` |
| `generation/systems/evolution/rings.ts` (new) | `ringStep`, `rocheLimit`, `ringsFor` (pure, from the draws) |
| `generation/systems/convert.ts` | the companion `Body`, today's star, `rings`, `belts`, `phase` |
| `generation/systems/stats.ts` | the row's new fields, the report's blocks, csv columns |
| `generation/systems/CLAUDE.md` | the new files and rules |
| `generation/systems/fixtures/generator9.json` (new, test data) | per-seed hashes of 300 systems under generator 9, made in step 1 |
| `generation/scenarios/realSystem.ts`, `data/rings.ts`, `data/belts.ts` (new) | the real belts and rings |
| `generation/scenarios/generatedScenario.ts` | the stand-in's star fallback ignores child stars |
| `app/render/camera/framing.ts` | `MAX_DISTANCE`; the star's framing ignores child stars |
| `app/render/layers/BodyLayer.ts` | the companion's light; rings from the model |
| `app/render/planetRings.ts` | strips by kind and composition |
| `app/render/bodyStyle.ts` | `RINGS_BY_ID` texture only |
| `app/render/layers/BeltLayer.ts` (new) | the belt bands and labels |
| `app/store/mapFilters.ts`, `app/ui/filters/` | the Belts layer |
| `app/ui/panels/bodyDetails.ts`, `BodyInspector.tsx` | the star's phase, Belts and Rings sections |
| `app/store/systemBrowser.ts`, `app/ui/systems/*` | filters, columns, the diagram, the detail |
| `scripts/systems/report.mjs` | the new blocks (through `reportText`) |
| `test/smoke/generated.mjs` | a binary seed and a red giant seed |

## Steps

1. **Interface.**
   - The model types, validation and SOI cap, with their tests.
   - `SAVE_VERSION` 6.
   - The generator's public types, with empty values where the stages don't yet fill them.
   - The **generator 9 fixture**, recorded before any generator change: for 300 seeds, a hash of each body's inputs and of the summary's planets, moons and small bodies.
2. **The companion** (A): drawing it, the stable limit, truncating the disk, the belt and comet limits, the Kozai step, the conversion. Tests and a first tune of its share.
3. **Red giants** (B): the track, the late-life draw, `todayStar` and the audit of the 43 readers, the late steps, swallowing, widening, drying. Tests and a first tune.
4. **Belts** (C): `beltStep`, the population, the conversion, the real belts.
5. **Rings** (C): `ringStep`, the conversion, the real rings.
6. **Play** (D): the SOI flight test, the camera's reach and framing, the stand-in's fallback, a binary and a giant system opened and flown in the app.
7. **Statistics and the browser** (E).
8. **The map and the inspector** (F): the companion's look and light, the giant's look, belt bands and their filter, model rings, the inspector sections.
9. **Tuning** over a thousand seeds to the shares below. Docs:
   - `features.md` (World generation), `architecture.md` (Celestial bodies; Generation pipeline), `interface.md` (map layers, inspector);
   - `decisions.md` 651 to 655;
   - `gameplay-ideas.md` (the Oort cloud and belt stirring kept as ideas);
   - the layer `CLAUDE.md`s, the root `CLAUDE.md`'s status and `milestone-2-sprints.md`.
10. **A short look together** at a dozen systems (four binaries, four giants, four ringed), using `node test/smoke/screens.mjs`, before closing. Anything it finds becomes a fix here or a 16c candidate.

## Tests

**Model** (`model/system/body.test.ts`, `foundation/orbital/soi.test.ts`):
- `hillAtPeriapsis` by hand;
- a non-root star's SOI is the smaller of the two: equal masses at 300 AU give about 0.69 × 300 AU, not 300;
- every body of the real system and of 50 generated systems has exactly its Laplace SOI;
- validation rejects:
  - rings on a moon;
  - rings inside the radius or reaching a major moon;
  - a belt whose shares don't add up;
  - a star orbiting a planet;
  - an unknown phase;
- a system with rings and belts survives a JSON round trip.

**Save** (`save.schema.test.ts`): version 6. A saved binary system with rings and belts loads identically.

**Sim** (`model/sim/`): a ship on a heliocentric ellipse reaching the test companion's SOI changes frame to it, and back out, with position continuous to the usual tolerance.

**Generator, unit:**
- `stableLimit` against Holman and Wiegert's table 3 (μ = 0.1 and 0.5, e = 0 to 0.7) within their quoted error.
- `drawCompanion` alone: its ranges, and its share by type over 10⁵ draws.
- `kozaiStep` from hand-made systems:
  - nothing under 39.2°;
  - nothing for a coupled outer planet;
  - e within e_max;
  - √(1−e²)·cos i kept;
  - a crossing orbit ejected.
- `lateTrack`:
  - continuous in L, R and T across the phases;
  - the Sun's track gives R ≈ 168 R☉ and L ≈ 2 350 at the tip and loses 0.25 M☉;
  - radius and lost mass never fall.
- `stepTimes`: a main-sequence star's are unchanged to the bit; an evolved star's have 30 + 8, the 30th at turnoff.
- **Swallowing:** a hand-made giant swallows a 0.5 AU planet and its moon, keeps a 5 AU one, and logs both outcomes.
- **Widening:** every planet's a × M(today) is unchanged by the stage, and moons' orbits are untouched.
- **Drying:** a comet in a hot zone becomes an asteroid with its ices cut; on a main-sequence star nothing changes.
- **`beltPopulation`:**
  - counts fall with size;
  - none under the named bodies above that size;
  - mass ≥ the named bodies' mass;
  - the mix adds up to 1;
  - a belt with no named bodies gives none.
- **`rocheLimit` and `ringsFor`:**
  - Saturn's values give a Roche limit for ice near 140 000 km;
  - rings stay clear of moons;
  - warm ice rings become rock;
  - no rings without room.

**Generator, a thousand seeds** (`seeds.test.ts`) *(some ranges changed: see the deviations in steps 2, 3 and 4)*:
- **Companions:**
  - in 17 to 23% of systems;
  - by type in order F > G > K > M;
  - a in [100, 1000] AU, and periapsis ≥ 60 AU;
  - every planet's, belt's and small body's apoapsis under 0.9 a_c;
  - the companion never inside any planet's SOI, and no planet inside its SOI.
- **Kozai** in 1 to 10% of binary systems, each logged.
- **Evolved stars** in 4 to 10% of G and F systems, none round K or M stars; subgiants outnumber red giants.
- **Swallowing:**
  - every surviving planet and small body keeps periapsis ≥ `MIN_STAR_RADII` × today's radius;
  - every swallowed body is in `summary.swallowed` with a log entry;
  - at least one red giant system in the thousand has swallowed a planet and one has a thaw.
- **Replay** (S15-10) still holds, the late steps included.
- **Rings:**
  - bright on 8 to 25% of giants, faint on 70 to 90%;
  - rocky rings under 5%;
  - every ring valid against its planet's moons.
- **Belts:**
  - every belt has a population;
  - median mass of asteroid belts within 10⁻⁵ to 10⁻² M⊕, of Kuiper belts 10⁻³ to 1 M⊕;
  - counts over 1 km between 10³ and 10⁸.
- **The generator 9 fixture:** *(replaced after step 7: S16b-63)* every fixture seed with no companion and a main-sequence star has, once rings and belts are set aside, the same body inputs and facts as under generator 9. This shows that the new streams moved nothing else.

**Statistics** (`stats.test.ts`): the new row fields from hand-made summaries; `reportText` shows both blocks; `csvText` has the columns.

**UI and render:**
- `bodyDetails` gives the phase, belts and rings lines;
- `BodyLayer.test` adds one light per non-root star;
- `planetRings` strips are deterministic per id;
- `framing` ignores child stars;
- the browser's filters keep and drop the right rows.

**Smoke** (`generated.mjs`):
- **A binary seed:** the companion's label is on the map; focusing it frames it; a second light exists.
- **A red giant seed:** the inspector shows the phase.
- **A ringed giant:** the rings mesh is visible.
- **The real system:** the Belts layer draws the main belt.

**Perf** (`npm run perf`): generating a system, and `systemRows` over the browser's range, stay within their budgets. The rows' budget is 5 ms each, loosened from 3 by the user during the sprint: their speed is not critical.

## Done when

- Across a thousand seeds:
  - about 20% of systems have a companion and about 7% of G and F systems an evolved star, within the tested ranges;
  - a binary's planets, belts and comets all lie inside its stable zone;
  - a red giant's history logs what it swallowed and what thawed;
  - giants carry rings at the tested shares;
  - every belt has a population.
- A binary system and a red giant system can be opened from the browser and played on the map. The stand-in flies, the companion can be focused, and a ship can reach its SOI.
- The real system shows its main belt, Kuiper belt and the four giants' rings from model data.
- The browser and `npm run systems` show all four (binaries, evolved stars, rings, belts) with their filters and columns.
- Systems with no companion and a main-sequence star are unchanged apart from their rings and belts (the fixture test). *(True to step 8; then changed on purpose: S16b-63, S16b-64.)*
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run smoke` and `npm run perf` pass.

## Risks

- **The 43 readers of the star's values.** Mistaking a main-sequence value for today's, or the reverse, would give giants with frozen-in disks, or ordinary systems that change. The fixture test catches the second; the giant tests catch the first.
- **Camera range at 2 700 AU.** Raising `MAX_DISTANCE` could expose depth or float precision problems at the far end. The precision tests and a smoke check at full zoom-out cover it; framing keeps the default view on the planets.
- **Kozai's geometry.** Turning the conserved quantity back into the map frame is fiddly. The unit tests pin the conservation law, and a wrong frame would show in the thousand-seed tilt spreads.
- **Ring and belt numbers are estimates.** They are meant to be plausible and comparable between systems, not precise; sources are cited at each constant.
- **Scope.** Four features in one sprint. If it runs long, rings (step 5) and the belt bands (part of step 8) are the parts that can move to 16c without breaking the rest.

## As built

### Step notes

**Step 1 (interface).**
- `orbital/soi.ts`: `hillAtPeriapsis`, tested by hand (equal masses on a circle give 0.693 of the separation).
- `system/body.ts`: `StarInfo.phase` (`StarPhase`, `STAR_PHASES`), `Rings` (`RingKind`, `RingComposition`), `Belt` (`BeltKind`, `BeltClass`), `BodyInput.rings`, `BodySystem.belts`; the non-root star's rules and SOI cap (only bodies of class `'star'` get the `min`, so every other SOI is computed exactly as before); validation of rings, belts and the phase as listed. The real system's and 50 generated systems' SOIs are checked against Laplace's in `scenarios/realSystem.test.ts` and `systems/convert.test.ts`, not in `body.test.ts`, since `model/` may not import `generation/`.
- **Belts reach the system through a third argument**, `buildBodySystem(epochJd, inputs, belts?)`, copied like the inputs. Without it the system has no `belts` key, so existing callers and every saved or compared system are unchanged.
- Ring validation measures the clearance against every **major** child (minor moons, like Pan, may orbit inside rings).
- `testSystem.ts`: `binarySystem` (the synthetic system plus an M-dwarf companion of 0.4 M☉ at 300 AU, e 0.2, tilted 30°) and `ringedSystem` (a Saturn-like giant with bright ice rings, a Titan-like moon and an asteroid belt).
- `SAVE_VERSION` 6. The kitchen sink gains Saturn's rings, a belt and a `phase` on the Sun, so the schema records all three; `save.test.ts` round-trips a binary system with rings and belts; `store/saves.test.ts` refuses a version 5 save.
- `systems/types.ts`: `CompanionFacts`, `LateStar`, `StarFacts.late?` and `companion?`, `RingFacts`, `BeltFacts.population`, `SystemSummary.rings`, `swallowed`, `thawed` and `kozai?`. The summary's three lists are always `[]` until steps 3 and 5. **`BeltFacts.population` is optional** (absent until `beltStep` fills it in step 4); it may stay optional, since a belt with no named bodies has no population (S16b-17).
- `GENERATOR_VERSION` stays 9: nothing in step 1 changes a seed's system (the summary's new empty lists aside). It goes to 10 with step 2.
- **The generator 9 fixture**, `systems/fixtures/generator9.json` (64 KB): for `seed-1` to `seed-300`, 64-bit hashes (two FNV-1a runs over canonical JSON with sorted keys) of the body inputs (derived fields, `rings`, `phase`, belts' `population` and `gen-companion` set aside) and of the summary's planets, moons, belts and small bodies. `fixtureKit.ts` holds the hashing and `fixtureApplies` (no companion, no `late`); `scripts/systems/fixture.mjs` wrote it, and a check against a clean checkout of the previous commit gave the same file. `generator9.test.ts` regenerates every applicable seed and compares, needing more than 180 compared; it passes now with all 300.

**Step 2 (the companion).**
- `systems/companion.ts`: `drawCompanion`, `stableLimit`, `stableReach`, `kozaiTime`, `kozaiMaxEccentricity`, `kozaiTilt`, `kozaiStep` (with `applyKozai` for given draws) and `holdInStableZone`. `cloudStage` draws the companion last from `purposeRng(stage, STAR_ID, 'companion')` (every number drawn whether or not there is one), names it from the names stream and logs its `formed`. `disk.ts` cuts the edge, `smallBodies.ts` limits the outer belt and comets, each logged `truncated` on the star. Stage 4 runs `holdInStableZone`, then `kozaiStep`, after `settleEccentricities` and before `roundCloseOrbits`. `convert.ts` makes `gen-companion` as planned; `summary.kozai` is set. `GENERATOR_VERSION` 10. `app/ui/historyText.ts` gained lines for the new events (`cloud/formed`, `disk/truncated`, `bombardment/truncated`, `migration/held`, `companion-ejected`, `kozai`, `kozai-ejected`).
- Nothing else needed changing for a second star: validation, the stand-in (which picks among `summary.planets` and falls back on `rootId`), names and the statistics all passed as they were. The camera and play are step 6.
- **Measured over seed-0 to seed-999:** a companion in 18.4% of systems (F 32%, G 15%, K 23%, M 11%); 83 of the 184 binaries had their disk cut, 100 their comets; 8 planets `held`; Kozai in 7 binaries (3.8%): 2 stretched, 5 thrown out. `stableLimit` is within 11% of Holman and Wiegert's table 3 for μ 0.1 and 0.5, e 0 to 0.7 (their quoted worst case; the largest miss is 7%, at μ 0.1, e 0.2). The generator 9 fixture passes.
- **Tuning:** `COMPANION_CHANCE` G 0.24 and K 0.20 (the plan's 0.22 and 0.18), M 0.14 (0.12): 20.2% by the type mix, from the plan's 18.4%. `KOZAI_CHANCE` stays 0.5.
- **Deviation, the order by type:** over the thousand seeds G drew only 15% at a chance of 24% (224 G stars), below K, so the seeds test can't check F > G > K > M without tuning to the sample. It checks F and G together above K and M, and F above M; `companion.test.ts` checks the full order over 10⁵ draws.
- **S16b-30 The lightest companion.** The mass ratio's lower end rises to `MIN_COMPANION_MASS` (0.08 M☉, hydrogen burning) over the main star's mass, so a 0.15 M☉ dwarf never gets a 0.015 M☉ "star".
- **S16b-31 The outer planet's node.** The mutual inclination needs the planet's node, which only the conversion drew. In a binary, `kozaiStep` draws the outermost planet's node from its `kozai` stream and keeps it on the working body (`WorkingBody.lan`). The conversion uses it, and still makes its own draw, so nothing else moves. After a Kozai cycle the pole keeps its direction about the binary's pole, and only its angle to it changes.
- **S16b-32 Kozai in a system of two.** Throwing out the outer planet would leave one, below `MIN_PLANETS`. Its e is instead cut to the most that keeps the gap and the stable zone.
- **S16b-33 The disk ends at 0.9 a_c, and planets are held in the zone.** With the edge at a_c (S16b-7), 9 binaries in the thousand had planets reaching past 0.9 a_c, 4 of them with a beyond it (cores that formed between 0.9 a_c and a_c). The edge is now `min(drawn, STABLE_SHARE·a_c)`, and `holdInStableZone` (stage 4, before `kozaiStep`) lowers e for any planet whose apoapsis still reaches past it (`held`). If even a round orbit wouldn't fit, the companion throws the planet out (`companion-ejected`); in a system of `MIN_PLANETS` it is moved in instead. In the thousand seeds 8 were held and none thrown out.
- **The Kozai e:** a cycle phase that wouldn't raise e (`e_max·|sin φ|` ≤ e) changes nothing and logs nothing. An ejection also counts when the orbit would leave the stable zone, not only when it crosses the neighbour's.

**Step 3 (red giants).**
- `systems/lateStar.ts`: `drawLateLife` (from `purposeRng(stage, STAR_ID, 'late-life')`, two draws always, called by `cloudStage` after `starFor` and before the companion, which is drawn at the evolved age), `canEvolve`, `lateTrack`, `tidalReach`, `todayStar`, `lateOrbitScale`. `evolution/star.ts`: `lateAt`, `luminosityAt` (Gough's brightening to turnoff, then the track; unchanged for main-sequence stars), `starMassAt`, `starRadiusAt`, `starTemperatureAt`, `orbitScaleAt`. `StepContext` gains `radius`, `temperature` and `orbitScale`. `evolve.ts`: `stepTimes(star)`, `swallowStep`, swallowing in `evolveAll` and `evolutionStage`, drying, widening, `ws.swallowed` and `ws.thawed`; `summaryOf` fills `swallowed` (`swallowedOf`) and `thawed`. `evolution/smallBodies.ts`: `dryOut`, `ICE_LOSS_TEMPERATURE`, `ICE_LOSS_SHARE`. `convert.ts`: today's star, the phase, a dried comet as class `'asteroid'`.
- **The audit of the star's readers.** *Today* (through `todayStar` or the step's context): the conversion's `StarInfo` (with `phase`), star radius and μ★ (every orbit's n, the companion's), planets' radii (`conditionsOf`) and equilibrium temperatures; small bodies' and small moons' `fixed.temperature` for deposits (`place.ts`); the rows' `starMass` and `luminosity` (`stats.ts`); stage 6's fluxes (at `a × orbitScale`, with the step's luminosity) and the runaway limit (the step's temperature). *Main sequence* (S16b-11, unchanged): `disk.ts`, `cores.ts`, `migration.ts`, stage 5's `smallBodies.ts` and `moons.ts` (`reachOf`), `companion.ts`, `state.ts`'s `planetFixed`/`moonFixed` (radius and locking), `tides.ts`, the XUV (tied to activity). *Age* (the real age, evolved included): stage 4's rounding, the Kozai time, stage 5's impacts and scattering dates, `conditionsOf`, the deposits' age, the ice rules' present day. *Already today*: `generatedScenario.ts` (reads the star `Body`'s radius) and the inspector (`Body.star`). The browser's detail (`app/ui/systems/systemText.ts`) still shows `summary.star`'s main-sequence luminosity and temperature: step 7.
- **Measured over seed-0 to seed-999** (and seed-1000 to seed-3999): evolved 24 of 320 G and F stars, 7.5% (81 of 1 111, 7.3%), none round K or M; 12 subgiants and 12 red giants (51 and 30); 29 bodies swallowed in 4 systems (86 in 13), all round red giants; a thaw in 5 systems (18); 236 small bodies dried out (840). `EVOLVED_CHANCE` 0.11: 64% of G and F stars can evolve (all F, G from about 0.98 M☉).
- **Thaws are all under hydrogen.** Every thaw in the 4 000 seeds is a sub-Neptune or Hycean planet whose water under its envelope went from ice to liquid; no icy moon or surfaced planet ever thaws. Under a red giant an airless icy moon's ice goes straight to vapour (`water-boiled`), since without air the water process has no pressure for liquid, and the steam is not kept as air. A thawed Ganymede or Titan under a giant (Lorenz, Lunine and McKay 1997) would need sublimation to build a steam atmosphere: a process change. **Settled by the user after step 3: left for sprint 16c,** with its air made from ices.
- **Deviation, the phase split:** the thousand seeds hold 12 subgiants and 12 red giants, so `seeds.test.ts` checks only "not fewer subgiants"; `lateStar.test.ts` checks that subgiants outnumber giants, near 7 to 5, over 10⁵ draws (as step 2 did for the companion's order by type).
- **Deviation, the radius at the giant branch's base:** R = √L·(5 772/T)² gives about 2.2 R☉ for the Sun at L 2.5 and 4 900 K, not the plan's "about 4"; the tip's 168 R☉ is as planned. The formula was kept.
- **Deviation, swallowed moons:** `ws.removed` holds planets (`WorkingBody`), so swallowed moons and small bodies leave their lists and are recorded, with the planets, in a new `WorkingSystem.swallowed`; the planets also go to `removed` (so `counts.removed` counts them).
- **The companion widens with the planets**, its `a` and `stableLimit` both × `lateOrbitScale`, as planned. Strictly a binary's separation grows by (M★ + m_c)/(M★,now + m_c), less than the planets'; scaling every length alike keeps everything inside 0.9 a_c, and the difference is at most a few percent.
- **S16b-34 The reach.** The plan's "from `MIN_STAR_RADII` + 1 to 3" is constant with `MIN_STAR_RADII` 2. `tidalReach` runs from `TIDAL_REACH_SMALL` (3, `MIN_STAR_RADII` + 1) at an Earth mass and below to `TIDAL_REACH_JUPITER` (4) at a Jupiter mass, evenly in log(mass), so a Jupiter round a solar-mass giant at the tip (0.78 AU) is drawn in from about 3.1 AU today (Villaver and Livio 2009 find Jupiters swallowed out to about 3 AU). Checked only after turnoff.
- **S16b-35 Drying only past turnoff.** A comet on a main-sequence star can already pass 180 K at periapsis (sungrazers), so `dryOut` looks only at the late steps and is never called on a main-sequence star. That is what keeps the generator 9 fixture.
- **S16b-36 Belts inside the reach.** After widening, a belt whose outer edge lies inside `TIDAL_REACH_SMALL` of today's radius is dropped, and one reaching inside it starts there; its bodies inside were swallowed.
- **S16b-37 Names of the swallowed.** `summary.swallowed` names planets "<star> lost I", "<star> lost II"… outward, their moons lettered after them, small bodies "<star> lost A-1" or "<star> lost C-1" in the order swallowed, so no survivor's name moves.
- **S16b-38 What stays at the formed orbit.** The cosmic shoreline's XUV fluence stays at `a` (nearly all of it came on the main sequence, and dividing by a widening orbit would let a cumulative dose fall), and whether a planet is locked is judged at its orbit before widening (as stage 6 stepped it, so its tilt agrees).
- The conversion keeps a dried comet's group and C number with class `'asteroid'`. `reload.done.test.ts`'s seed `reload-42` became a red giant whose comets all dried out; its check now accepts C-numbered bodies and also checks the phase survives a reload.
- **Perf:** `systemRows` 500 rows 4.1 to 4.6 ms each against 4.0 to 4.1 before the step, both over the 3 ms budget on this machine (it fails before the step too); about 5% slower. The other perf checks pass. The generator 9 fixture passes, and `npm run smoke` for `generated` and `systems` passes.

**Step 4 (belts).**
- `systems/evolution/belts.ts`: `beltStep` (after widening, before `depositStep`, on both the main-sequence and red giant paths), `beltPopulation`, `beltMix`, `drawBelt` (three draws always, from `purposeRng(stage, 'gen-belt-inner' | 'gen-belt-outer', 'population')`). `convert.ts` puts a `Belt` per populated belt on the system (no `belts` key without any); `names.ts` has `beltName`. Real belts: `scenarios/data/belts.ts`, wired in `realSystem.ts`. No history entry and no other draw or value changes: the generator 9 fixture passes. `GENERATOR_VERSION` stays 10.
- **Measured over seed-0 to seed-999** (every belt has named bodies, so a population):

  | | Asteroid belts (362) | Kuiper belts (565) |
  | --- | --- | --- |
  | Mass, M⊕: median (5 to 95%) | 7.4 × 10⁻⁵ (7 × 10⁻⁷ to 1.2 × 10⁻³) | 0.013 (2 × 10⁻⁶ to 0.21) |
  | Over 1 km: median (5 to 95%) | 2.1 × 10⁵ (6 × 10³ to 2.8 × 10⁶) | 8 × 10⁷ (2 × 10⁴ to 1.4 × 10⁹) |
  | Over 100 km: median (95%) | 7 (58) | 640 (10 700) |
  | Mean mix: stony, carbonaceous, metal, icy | 33, 54, 5, 8% | 0, 0, 5, 95% |

  The Sun's: 4 × 10⁻⁴ and 0.020 M⊕, 6 × 10⁵ and 4 × 10⁸ over 1 km. Given Ceres and a slope of 2.15, `beltPopulation` gives the main belt's mass within a third and its counts within a factor of 2.5; given Pluto and 10⁵ over 50 km it gives the Kuiper belt's counts within 1.5, and 0.066 M⊕, over the dynamical 0.020 but inside the 0.01 to 0.2 of estimates made from counts.
- **S16b-39 Kuiper belts have a broken power law.** The plan's single slope of 2.5 to 3 was a mistake: 2.9 is Fraser et al.'s *differential* slope for small bodies (1.9 cumulative), and from Pluto it gives about 6 000 bodies over 50 km where there are about 10⁵. Now the count over `KUIPER_BREAK` (50 km) is drawn log-uniform in `KUIPER_BREAK_COUNT` (10⁴ to 10⁶); the steep slope above is the one that joins it to the largest named body, at most `KUIPER_MAX_SLOPE` (7.2); below, `KUIPER_SMALL_SLOPE` (1.8 to 2.2). For a largest body of 1 190, 700 and 250 km at 10⁵ that slope is 3.6, 4.4 and 7.2, near what is measured for the whole belt, the hot and the cold population. A belt whose largest body is under about 100 km comes out sparse.
- **S16b-40 The mass counts each body once.** The plan's integral up to the largest body, plus the named bodies, counted them twice. The unnamed part starts halfway to the second body and has the other named bodies' volume taken off. Checked against adding a belt up body by body.
- **S16b-41 The mix is a partition.** Stony, carbonaceous and icy split the belt at the ice lines instead of overlapping and being rescaled; metal is 5% (0.1 × 0.5). A Kuiper belt inside the water line (1 in 565) isn't icy; a grand tack's inner belt is half stony, half from beyond the water line, as its named bodies are; icy bodies inside a giant's 180 K line today count as carbonaceous, as `dryOut` does to the named ones.
- **Deviation, the test ranges.** The plan's 10³ to 10⁸ over 1 km leaves out the Sun's own Kuiper belt (4 × 10⁸), so it is kept for asteroid belts and Kuiper belts are checked against the Sun's (median within a factor of 10) and the draws' limit (5.5 × 10⁹). One asteroid belt in 362 falls under 10³ (442; its largest body is 16 km in radius); the test allows 2%, all with a largest body under 32 km. The mass medians are checked in the plan's ranges.
- **The real belts' figures** (counts by radius, so the sources' above 2, 20 and 200 km across). *Checked:* the main belt's mass (4.008 × 10⁻⁴ M⊕) and the Kuiper belt's (1.97 × 10⁻²), Pitjeva and Pitjev 2018; 22 and 1 884 asteroids over 100 and 10 km, and both belts' e and i, counted in JPL's Small-Body Database; about 200 over 50 km (189); NASA's 1.1 to 1.9 million over 1 km across; 75% C and 17% S (NSSDC). *Corrected:* over 1 km in radius about 600 000, not 200 000 (the slope there is only 1.3). *Estimates:* that 600 000, and the Kuiper belt's 10⁴, 2.9 × 10⁶ and 3.7 × 10⁸, from Morbidelli et al. 2021's ratios; the plan's 100 000 over 50 km agrees with 75 000 (theirs) and 130 000 (Petit et al. 2011). *Not verified:* Bottke et al. 2005 and Carry 2012's own tables (their values were read in later papers); 8% metal is what is left of 100%; "all icy", and the density of icy bodies, 1 g/cm³, are assumptions.
- The rows' `diagram.belts` now carry each population, since they copy `BeltFacts`; step 7 chooses what to keep.
- **Perf:** `systemRows` 3.75 ms a row, over the 3 ms budget as before the step; the other checks pass. Nothing visible changed, so no smoke run.

**Step 5 (rings).**
- `systems/evolution/rings.ts`: `ringStep(ws, stage, times)` (after `beltStep`, before `depositStep`, on both paths, so only on planets a red giant left), `ringsFor`, `rocheLimit`, `ringMass`, `drawRings` (six draws always, from `purposeRng(stage, planet, 'rings')`). New `WorkingSystem.rings`, which fills `summary.rings` and, through `convert.ts`, `Body.rings`. Entries `rings-formed` (torn moons, and debris with its own line) and `ring-ice-lost`, merged into stage 6's by time, with no `changes`, so the replay holds. Lines in `RING_TEXT` (`rules/index.ts`) and `historyText.ts`. Real rings: `scenarios/data/rings.ts`, wired in `realSystem.ts`. Rendering is unchanged: the map still draws Saturn's from `RINGS_BY_ID`. The generator 9 fixture passes; `GENERATOR_VERSION` stays 10.
- **Measured over seed-0 to seed-999** (and seed-1000 to seed-3999):

  | | Bright | Faint |
  | --- | --- | --- |
  | Giants (1 499; 4 492) | 13.6% (14.0%) | 79.6% (79.1%) |
  | Sub-Neptunes (1 777; 5 378) | 3.3% (3.7%) | 62% (63%) |
  | Rocky and icy (5 964; 17 666) | none | 0.9% (0.9%) |

  A giant's bright rings run from 1.29 to 2.5 radii (medians; the outer edge's 5 to 95% is 1.7 to 3.2) and weigh 8 × 10¹⁸ kg (1.5 × 10¹⁸ to 7 × 10¹⁹); 187 of 204 are ice. Faint ones weigh 2.5 × 10¹¹ kg (4 × 10⁹ to 2 × 10¹³). 232 systems in the thousand have bright rings, 11 planets lost their rings' ice.
- **S16b-42 One draw for who has rings.** Drawing bright first and then faint at 0.8 of the rest gives 68% faint, under the plan's own 70 to 90%. One draw now decides: 15% bright, 80% faint, 5% none.
- **S16b-43 Mass follows from the optical depth.** The plan drew them apart, which would put 10²⁰ kg at a depth of 1 round a small sub-Neptune, over 100 times Saturn's surface density. The draws are now the depth (the plan's) and a particle size, 0.1 to 1 m for bright rings (Saturn's figures give 0.35 m) and 10 µm to 1 mm for faint; mass = (4/3) × density × size × depth × area. Giants' bright rings stay near the plan's 10¹⁸ to 10²⁰ kg; sub-Neptunes' are lighter (2 × 10¹⁸), and faint ones reach below its 10¹⁰.
- **S16b-44 None round a planet locked to its star.** It has no moons to make or feed rings (S14-14). It leaves out 2% of giants, 21% of sub-Neptunes and 54% of solid planets. Rings also stay within a third of the Hill radius (Schlichting and Chang 2011).
- **S16b-45 Ice under 120 K, not 150 K.** At 150 K ice sublimates at 9 × 10⁻⁹ kg/m²/s, so Saturn's rings (400 kg/m²) would be gone in about 1 400 years. They last a billion years at 112 K, which is a planet's equilibrium temperature (albedo 0.3) of 122 K, since bright ice stays cooler (albedo 0.5). A cold Jupiter (112 K) can still have ice rings. It is judged when the rings formed; later warming, under a red giant or just the star's brightening, logs `ring-ice-lost`.
- **S16b-46 The Roche limit and room.** Ice is 800 kg/m³ (porous), not 900: Saturn's limit is then 135 900 km, against the A ring's 136 780; 900 gives 130 700, inside the A ring. Bright rings and debris end inside their material's limit; dust may pass it, as Jupiter's does. A ring is at least 20% of its outer edge wide. Where a light planet's limit leaves no such room, it has dust rings at the giants' odds instead of bright ones. After losing ice, the rock left is cut to its own nearer limit; where that leaves no room (2 of 47 planets, light ones), the log says the ice went and there are no rings.
- **Deviations:** giants' faint rings are always dust, as the plan's own data for Jupiter and Neptune, not ice when cold; debris rings can be ice.
- **The real rings.** *Corrected:* Saturn's A ring ends at 136 780 km (140 220 is about the F ring); Jupiter's run from 89 400 to 221 900 km, not 92 000 to 226 000; Uranus's are rock, being dark centimetre to metre particles with little dust. *Checked:* all edges and optical depths in NASA's ring fact sheets; Saturn's mass, 0.4 Mimas masses (Iess et al. 2019, read as quoted in arXiv:2305.13578); the 800 kg/m³ and Uranus's mass, about 10¹⁶ kg (Charnoz et al. 2018, arXiv:1703.09741); the Roche formula and rock rings on warm planets (Schlichting and Chang 2011, arXiv:1104.3863). *Estimates:* Uranus's depth of 0.01 is its narrow rings averaged over the span; Jupiter's 10¹¹ kg is worked out from its depth and 1 mm particles; Neptune's 10¹³ kg is a guess (its mass is unknown even to an order of magnitude: de Pater et al. 2018, arXiv:1906.11728). *Not verified:* Canup 2010 and Iess et al. 2019 themselves; the ice's vapour pressure formula (Murphy and Koop 2005) was used from memory; the ring chances outside the Solar System are guesses, since no exoplanet's rings are confirmed.
- **Model Saturns are light.** The radius curve (S13-22) makes a planet of Saturn's mass about 430 kg/m³, not 687. The Roche limit in km depends only on mass, so the rings' edges are right, but they look narrower against the planet (2.0 radii, not 2.3).
- **Perf:** `systemRows` 4.1 to 4.4 ms a row, the same as without the step. Nothing visible changed, so no smoke run.

**Step 6 (play).**
- **Flight:** `sim/binaryFlight.test.ts` flies a ship on a closed orbit round `binarySystem()`'s main star through the companion's SOI (123 AU in radius) and out again. Position and velocity are continuous to 10⁻⁹ at both crossings, and the same flight played at ×10⁷, predicted ten years at a time, follows the same path.
- **S16b-47 A companion moves faster than the main star's μ says.** The search for SOI entries, for coasts and for burns, bounded a child's speed by √(μ_parent(1+e)/q). With masses alike the real peak is up to √2 times that, so a step could pass over a shallow entry. Both now use `peakOrbitSpeed` (`orbital/soi.ts`), from the mean motion. Nothing else found in sim or planning needs one star or a small SOI; the window searches' synodic period still uses the main star's μ alone, which only sets how far and how finely they scan.
- **S16b-48 The farthest zoom is per system**, `maxDistance(sys)`: 5 × 10¹⁰ km as before, or 5.2 × the companion's semi-major axis if that is more. The plan's 4 × 10¹¹ km was too short: the widest orbit is 1 000 AU stretched by up to 1/0.7 by a red giant's lost mass, 2 860 AU across at e 0.7, and seeing all of it from the companion at any tilt takes 1.01 × 10¹² km (the framing, 3 × apoapsis, up to 1.09 × 10¹²). One constant that size would leave single stars and close binaries a dot at full zoom-out. The far clip plane went from 10¹² to 10¹³ km. There is no star field or background shell to clip, positions are relative to the focus in float64, and float32 is under a thousandth of a pixel out there.
- **Framing:** the main star's ignores child stars; the companion's is 3 × its apoapsis, which shows the main star wherever it is.
- **S16b-49 The stand-in:** homes were already right. Over 6 000 seeds (1 262 binaries, 146 evolved stars) every home is a planet, at least 3 star radii (today's) from the star and clear of the companion's SOI, and every binary and evolved start coasts to the horizon. The round-the-star fallback, which no seed uses, now also avoids the companion's SOI. The thousand-seed test checks these.
- **In the app:** seed 42 (already in the smoke test, and since generator 10 a binary: an M dwarf at 150 AU, e 0.27), seed 0 (an M dwarf at 281 AU) and seed 24 (a red giant of 0.13 AU). The tree, inspector, labels, orbit line, SOI sphere, target and frame need no change for a second star. `generated.mjs` checks seeds 42 and 24.
- **Limit found, not changed:** paths are predicted ten years ahead (`HORIZON_CAP`), and the cheapest trips to a companion take centuries. The tools run on one as the target without error, but give no encounter and no capture ("No encounter: capture not added"), or say the burn is too long to correct. A ship can still coast there. That is enough: decision 642 makes the companion a landmark, not a destination.
- **Smoke:** `saves.mjs` still expected save version 4. It has failed since sprint 16 made it 5; it now expects 6 (step 1's version).
- **Perf:** no measurable change. Four runs each, alternating with the commit before: `advanceWorld` medians 3.1 to 4.3 ms before and 2.9 to 3.8 after; `systemRows` 4.6 to 5.3 ms a row before and 4.7 to 5.2 after. Both sat at their budgets (4 and 5 ms) on this machine that day, so `npm run perf` failed about as often with the step as without.

**Step 7 (statistics and the browser).**
- `stats.ts`: the row's fields as planned; `details` in the statistics, which prints the **Stars** and **Rings and belts** blocks (a dash where there is nothing to measure); 18 new CSV columns, empty where a system has no companion or no such belt. `summary.swallowed` entries gain `role` and `a` (the orbit before widening), for the diagram's ghosts.
- Browser: the three filters, the Star and Companion columns, the diagram and the detail as in S16b-29, with the deviations below. `systems.mjs` checks the new columns and filters against the report, and opens a binary, the red giant that swallowed the most planets (seed-681, six) and a ringed system.
- **The star's figures, checked.** The detail showed an evolved star's main-sequence mass, luminosity and temperature: all now go through `todayStar`, with a new Radius row, and "G (yellow dwarf)" reads "G (red giant)". The rows, the report and the CSV already gave today's mass and luminosity; the companion's mass ratio is the one they formed with. The water line stays the young disk's, where it shaped the planets. The inspector reads `Body.star`, which is today's, but still calls every G star a yellow dwarf: step 8's phase line.
- **Measured over seed-1 to seed-1000:** a companion in 18.4% (M 10.7, K 23.0, G 16.1, F 32.3), median 334 AU, orbits stable out to 58 AU; an orbit stretched in 1.1% of binaries (2; planets thrown out aren't counted); of G and F stars 3.8% subgiants and 3.8% red giants; 1.08 planets swallowed per red giant; a thaw in 20.8% of evolved systems (5 of 24). Giants with bright rings 13.6%, faint 79.5%; rocky and icy planets with rings 0.9%. Median asteroid belt 7.4 × 10⁻⁵ M⊕ and 2.0 × 10⁵ bodies over 1 km; median Kuiper belt 0.013 M⊕ and 8.1 × 10⁷.
- **The thaw's words:** "Its heat thawed the water under the hydrogen of Geneis VI", said of a sub-Neptune. Any other body would read "thawed the ice of", which nothing does until sprint 16c.
- **S16b-50 `swallowed` counts planets only.** Their moons and small bodies would swamp it (seed-957: 5 planets, 4 moons, 6 small bodies). The detail names all three.
- **S16b-51 The diagram draws bright rings only.** Four giants in five have faint ones, so a bar on each would say little and hide the bright. The detail tells of both.
- **S16b-52 The companion's type and distance stand beside the diagram, not in it.** Written at the diagram's right edge they covered the outer planets and belts, and repeated the Companion column. That column is now the last, and the arrow points at it, so `diagram` holds no companion distance. The star's phase is in the old Type column, now headed Star, and the name's column is headed Name. To fit a 1 400 px window the diagram's least width went from 160 to 124 px and the detail pane from 330 to 316 px.
- **Perf:** no slower: 4.4 to 4.7 ms a row, against 4.7 to 5.2 for the commit before, run alternately (three runs each).

**After step 7 (three fixes from the user's look at Nukende, seed-72).** Built alongside step 8, and merged after it.
- **S16b-60 Nitrogen in rocky planets' air.** `nitrogen-air` asked for an icy body, so Nukende VII, with 2.5 bar of nitrogen in 19, had none listed. It now also takes the air a rocky body's volcanoes made, on `co2-air`'s terms: volcanic in its past, keeps its air, certain, molten worlds included, its true share as the hidden number, its part of the column as the tonnes. It goes by nitrogen's own pressure, at least `NITROGEN_AIR` (0.1 bar; Earth 0.78, Mars 2 × 10⁻⁴), not the air's. Icy bodies keep their condition and 50%. The bulk band (10⁻⁴ to 1) already allowed the shares, usually 1.2% and never under 0.07%. A rule's `rests` may now be a function of the input. In the solar system test Earth always holds nitrogen and Mars never does.
- **S16b-61 Slow drifts don't put off the bombardment.** `settledTime` took a planet's last entry before stage 5, and `rounded` is dated up to the star's age. So close-in planets got their water and large impacts at or after the present: 554 of seed-1 to seed-1000 had water dated later than today, and 567 had a planet with an entry at 0.999 of the age or later. `rounded` and `kozai` (`SLOW_DRIFTS`) no longer count, for water, impacts, captures and giant impacts alike, and both numbers are 0. The new test also found 313 planets in seed-0 to seed-999 stirred, moved, held or stretched before their core had formed (cores that finish after the gas has gone). Those entries now wait for the core, and `rounded` counts from the planet's last event. `seeds.test.ts` checks that no entry of any body is after the star's age, that each stage's are in order, that a planet's first entry is its forming, and that its water comes within 10⁸ years of the last planet's being in place.
- **S16b-62 The red giant phase in the history.** The star logs `left-main-sequence` at turnoff and, for a red giant, `giant-branch`, each with its light and radius; and at its age `star-swollen` (light and radius then and now, mass lost from 1%). Each surviving planet and large moon logs `star-swelling` at the star's age: its light and temperature at turnoff and today, and a planet's orbit if it widened by at least 1%. The threshold is light grown by `SWELLING_GAIN` (1.5), more than the 1.4 times of a star's whole main sequence. The light grows alike on every body, so a system has these entries on all of them or on none: 17 of the 24 evolved systems in seed-0 to seed-999 have them (275 bodies; the orbit is told on 15 planets). They hold no `changes`, so the replay holds, and main-sequence systems have none of them.
- **S16b-63 The fixture is now a generator 10 baseline.** S16b-60 and S16b-61 change ordinary systems on purpose, so the generator 9 fixture could no longer hold: 140 of its 237 ordinary seeds differed, all in planets' data but for one moon. A comparison with step 7's commit over seed-1 to seed-1000 found nothing unexplained:
  - 1 231 new nitrogen deposits, and the 65 old `nitrogen-air` ones identical;
  - dates moved on planets that drifted, and on their moons, in 699 systems, plus the S16b-61 dates of late cores;
  - 95 `impact-sulfides` deposits changed in 77 systems, because a planet's craters now come in another order;
  - no world, orbit, mass or radius moved.

  `fixtures/generator10.json` (`generator10.test.ts`) hashes seed-1 to seed-300 whole: star, bodies, planets, moons, belts, rings, small bodies and history, companions and evolved stars included, nothing set aside. Write it again only for a change meant to alter systems, after such a comparison. `GENERATOR_VERSION` stays 10.
- **Measured over seed-1 to seed-1000:** systems with nitrogen 65.2% to 88.5% (M 86.2 to 92.2, K 66.5 to 92.2, G 50.0 to 84.8, F 26.0 to 70.8), and the most materials on one body 5.9 to 6.3 on average. No other line of `npm run systems` moved. The test's range for nitrogen went from 0.58–0.76 to 0.82–0.94, for the new rule alone.

**Step 8 (the map and the inspector).**
- **Companion:** one `PointLight` per star that isn't the root, as S16b-4, with its share capped at 0.25 of the main star's. On seeds 42 and 38 it gives a planet a faint second day side; night sides stay dark.
- **Belts, rings, inspector** as S16b-25 to S16b-27, with the points below. The Sun's inspector has the real belts, Saturn's and the other giants' their rings.
- **S16b-53 Mass lost comes from the seed's generator run** (`massLostOf` in `store/generatedHistory.ts`, the run the History section already keeps), so the save format doesn't change. A save of another generator version leaves the line out.
- **S16b-54 Belts are drawn first, additively, with no depth test.** Everything else then draws over them, so they hide nothing. They fade out within a fraction of their radius (near a planet they would tint the whole view) and beyond 30 times it. Opacity 0.05 to 0.14 by mass. The band brightens, to twice at most, when seen at a slant.
- **S16b-55 A belt's name** is decluttered after ships' and before moons' and small bodies', or the main belt's is lost among its asteroids. It sits right of the star at the outer edge, else above, left or below, where there is room.
- **S16b-56 A companion's far marker is a four-pointed star.** As a dot it looked like another planet.
- **S16b-57 Faint rings are unlit, and rings are drawn in one pass.** Most giants have faint rings, which cover much of the view up close.
- **Star types:** "yellow dwarf" is now said only of main-sequence stars. The inspector, the browser's detail and its table take the phase; the G and F filters' tooltips add "and any now subgiants or red giants".
- **Also changed:** densities under 0.01 g/cm³ show two significant figures (a red giant read "0.00"); debug probes `belts()`, `setCamera()`, `body().world` and `bodySphere().fills`.
- **Saturn** looks the same beside the commit before, but isn't pixel-identical: 0.2% of the map's pixels differ, along fine ring texture and thin lines. The cause wasn't found; its map and edges are unchanged.
- **Not done:** planets cast no shadow on rings, as before for Saturn.
- **Seeds looked at:** 42 (binary), 38 (K companion, rock rings), 24 (red giant), 46 (ice rings), and the real Sun, Jupiter, Saturn, Uranus and both belts. `generated.mjs` checks 42, 24, 46 and the real belts.
- **Perf** (no GPU here: SwiftShader, which exaggerates the cost of filled pixels). `smoke:perf`, two runs each, alternating with the commit before: frame median 28.5 and 29.5 ms before, 29.9 and 27.8 after; render 6.5 and 6.2 against 6.7 and 6.6; draw calls 410 and 395 against 407 and 408. That scene has no belt or ring in view. Views that do cost more there: the main belt filling the map 17 ms a frame before, 22 to 29 after (one pair of runs on a busier machine gave 46); Jupiter filling it 33 to 52 before, 64 to 105 after, for one more draw call; a generated bright-ringed giant 35 to 44 before, 101 to 117 after, about what Saturn costs (102 to 118 before and after). **Not measured on a laptop's integrated graphics.**
- **Smoke:** all pass but one timing check in `systems.mjs` (1 000 rows scrolled), which fails on and off here, and did so in both runs of the commit before.

**Step 9 (tuning and docs).**
- **Shares, over seed-1 to seed-1000 and seed-10001 to seed-14000.** No constant was changed: every share is within its target, and what looked low in the first thousand was noise.

  | | Target | 1 000 | 4 000 |
  | --- | --- | --- | --- |
  | Systems with a companion | about 20% (17 to 23%) | 18.4% | 20.2% |
  | by type, F, G, K, M | F > G > K > M | 32, 16, 23, 11% | 28, 22, 21, 14% |
  | Evolved, of G and F | about 7% (4 to 10%) | 7.5% | 8.0% |
  | Giants with bright rings | 8 to 25% | 13.6% | 13.0% |
  | Giants with faint rings | 70 to 90% | 79.5% | 79.4% |
  | Rocky and icy with rings | under 5% | 0.9% | 0.9% |
  | Asteroid belt, median | 10⁻⁵ to 10⁻² M⊕ | 7.4 × 10⁻⁵ | 8.4 × 10⁻⁵ |
  | Kuiper belt, median | 10⁻³ to 1 M⊕ | 0.013 | 0.012 |

- **S16b-64 Nitrogen in the air is always a deposit** (decision 656). `nitrogen-air` has one condition for rocky and icy bodies: the body keeps its air, and nitrogen's own pressure is at least `NITROGEN_AIR` (0.1 bar). The icy bodies' 50% roll and their 0.5 bar of any gas are gone, as is the rocky ones' need for volcanoes in their past, which every body with such air has. Its words in the inspector went from "thick nitrogen air" to "nitrogen in the air", since a share of 1% now counts. Compared with step 8 over seed-1 to seed-1000, only this rule's deposits differ:
  - 472 more: 72 on bodies with 0.5 bar or more (the roll), and 400 on icy worlds with 0.1 to 0.5 bar, nearly all of it nitrogen;
  - 4 fewer: icy worlds under 1 to 6 bar of carbon dioxide with less than 0.1 bar of nitrogen;
  - the other 1 292 identical, as are all other deposits, worlds, orbits and histories.

  Systems with nitrogen: 88.5% to 91.3%. The generator 10 fixture was written again; `GENERATOR_VERSION` stays 10, as the sprint isn't closed.
- **S16b-65 Bright rings are lit once a frame, not per pixel.** Two costs could go without changing the look. A flat sheet lit from far off has one brightness all over, so the Lambert material (which also read the strip twice, for its own light) became an unlit one whose colour `lightRings` works out each frame by the same formula. Faint rings' strips, which hold no fine detail, are read with one plain sample. Saturn is identical to the pixel. Median frames on SwiftShader (two runs each, 840 × 716 px of map):

  | View | Before | After | With no rings |
  | --- | --- | --- | --- |
  | Seed 46's bright-ringed giant | 72, 67 ms | 51, 50 | 28 |
  | Saturn | 45, 44 | 40, 34 | 27 |
  | Jupiter, faint rings | 72, 71 | 65, 62 | 47 |
  | Jupiter, closer | 76, 78 | 76, 71 | 66 |

  What is left is blending over many pixels. Skipping rings a few pixels wide would save nothing: far off, frames were already at the display's rate. Still not measured on integrated graphics.
- **The scroll check in `systems.mjs`** asks for a median under 16 ms from a wheel notch to the new rows, and got 14.5 and 14.8 here. The app isn't slow: the same scroll of a production build takes about 4 ms (13 to 15 in development, much of it React's development checks). So the check has a margin of a tenth on this machine, and any other load tips it over. Left as it is.
- **"Done when", line by line:**
  - *Shares over a thousand seeds:* met, as above; `seeds.test.ts` checks the ranges.
  - *A binary's planets, belts and comets inside its stable zone:* met, tested on every binary of the thousand.
  - *A red giant's history logs what it swallowed and what thawed:* met. Thaws are only of water under hydrogen; icy moons that thaw are left for 16c.
  - *Giants carry rings at the tested shares, and every belt has a population:* met, tested.
  - *A binary and a red giant can be opened from the browser and played:* met. `systems.mjs` opens systems from the browser, `generated.mjs` flies, targets and focuses in both kinds, and `binaryFlight.test.ts` flies into a companion's SOI and out. The planning tools give no encounter there (step 6).
  - *The real belts and rings from model data:* met; Saturn keeps its own texture.
  - *The browser and `npm run systems` show all four:* met. The browser has no filter or column for belts beyond the diagram and the detail.
  - *Ordinary systems unchanged apart from rings and belts:* met up to step 8 and shown by the generator 9 fixture; no longer true, on purpose, since S16b-60, S16b-61 and S16b-64, each compared with the version before it.
  - *All the checks pass:* met: `npm test` (2 283 tests), lint, build, `format:check`, the whole smoke run (all 16 files, the scroll check included) and `perf` (3.6 ms a row, against 5).
- **Twelve systems for step 10** are in [look-16b.md](notes/look-16b.md), each opened in the app. Faults noted there: focusing a star from close to a planet can fill the view (an older rule), and markers pile up over the main star when a companion is framed. Neither was changed.
- **Docs:** as the plan lists, with decision 656 added. `interface.md` was already up to date from steps 7 and 8.

**Step 10 (the look together), so far.** Findings are in [look-16b.md](notes/look-16b.md). Fixed from the user's look at Fadarrir (seed-957):
- **S16b-66 Ice without air doesn't boil.** Ice going straight to vapour under water's triple-point pressure logs `ice-to-vapour` ("With too little air for liquid water, the ice turned straight to vapour"), not `water-boiled`. Only the entry's name changes: over seed-1 to seed-1000, 47 entries in 25 systems, and nothing else to the last byte. The fixture was rewritten for it.
- **S16b-67 Life under ice is shown.** The inspector's Life row says "Under the ice" where there is life in an ocean under the ice, and "None" where there is an ocean without it, at the user's request; a first version said "None seen" for both, to keep it hidden (S15-27). It is read from the generator's run, like the interior heat (S16b-68), so another generator's save says "Unknown". Sprint 20's surveys may hide it again; 16c may revise life under ice.
- **S16b-68 Interior heat in the inspector** (the user's request, from Golla VIII, seed-193). `SystemSummary.heat` holds each stepped planet's and moon's interior heat flow, relative to Earth's, and its tidal part. The World section shows it as "Interior heat: 0.61 × Earth’s, radioactive" (or partly or mostly tidal). Giants have none. It isn't saved: like the star's lost mass (S16b-53) it comes from running the generator on the seed, so `SAVE_VERSION` stays 6, earlier saves show it too, and another generator's saves leave it out. No system changed (the fixture passes as it was).
- **S16b-69 No smudge over a far star.** An asteroid or comet merges into its star (no marker, no name) while its whole orbit reaches under 16 px from the star on screen (`SMALL_ORBIT_PX`), unless it is focused, selected or flashing. It goes by the orbit's size, so belts seen edge-on stay whole and nothing flickers. With the companion framed, seed-193 goes from 44 markers to 4 and seed-255 from 42 to 2; the real system seen whole goes from 508 to 503, all close to the Sun. Planets and dwarf planets keep the 6 px rule. Hidden markers (size 0) also drew as single pixels, a ring of specks; the shader now clips them.
