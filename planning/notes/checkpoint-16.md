# Sprint 16 checkpoint: which systems would be good to play

**Status:** complete. The sample, the statistics, the user's verdicts, the patterns and the proposed changes are written. It replaced the difficulty rating for now (decision 606). The numbers and the sample were taken before the checkpoint's two fixes (ices need a cold surface; life rolls at 50%, decision 649), so they show sprint 16 as built in steps 1 to 10.

**How to look:** System browser… (game menu), seeds starting `seed-`, from 1, 300 systems. Select a seed to see its Holds / Lacks line and each body's deposits; **Open on the map** to fly round it. `npm run systems -- --count 300 --from 1 --prefix seed-` gives the same numbers (`--together` for which materials share a body).

## The numbers, seed-1 to seed-300

- **Rich materials per system:** none in 59 (20%), one in 68, two in 87, three in 55, four in 21, five in 9, six in 1. By star: M 1.5 on average, K 2.0, G 1.9, F 1.8.
- **No rich concentrated ore at all** (sulfide, rare earths, uranium, platinum, phosphate) in 103 systems (34%).
- **Lacking altogether:** light-metal ore in 203 systems (68%), platinum in 186 (62%), uranium in 49 (16%).
- **Rich uranium** in 5 of 300 (2%; also 2% over 5 000).
- **Life** (surface life ever) in 41 systems (14% here; 12% over 1 000). They hold 2.7 rich materials on average against 1.7 without. Rich phosphate is in 32 of the 41, and in 22 of the other 259.
- **By migration:** compact chains hold 1.3 rich materials on average, quiet systems 1.9, grand tacks 2.1, hot giants 1.7.
- **Bulk materials** (water ice, carbon dioxide, carbonaceous rock, silicate rock, salts) are in nearly every system, so they don't tell systems apart.

## The sample

Picked to cover the spread. "Rich" lists the graded materials with a rich deposit somewhere in the system. Giants are gas + ice; small bodies are asteroids and dwarf planets + comets.

| Seed | Star | Type | Planets | Giants | Moons | Small bodies | Rich | Rich in | Life | Migration | Why picked | Verdict |
|------|------|------|------|------|------|------|------|------|------|------|------|------|
| seed-60 | Zunake | K | 11 | 0+1 | 10 | 36+4 | 6 | iron-nickel, sulfide, rare earths, platinum, phosphate, ammonia |  | none | the richest |  |
| seed-5 | Stakul | F | 5 | 3+1 | 21 | 2+10 | 0 |  |  | none | poorest, with giants |  |
| seed-8 | Cirindei | M | 7 | 0+0 | 0 | 36+7 | 0 |  |  | chain | poorest, no giants |  |
| seed-19 | Hekati | M | 11 | 0+0 | 0 | 37+12 | 3 | iron-nickel, light metals, platinum |  | none | M, rich |  |
| seed-3 | Motiala | M | 7 | 0+0 | 0 | 3+8 | 1 | light metals |  | none | M, poor |  |
| seed-7 | Sasu | K | 10 | 0+0 | 0 | 26+5 | 3 | sulfide, rare earths, phosphate | life | none | K, rich |  |
| seed-6 | Mialu | K | 3 | 1+0 | 1 | 3+8 | 1 | ammonia |  | hot giant | K, poor |  |
| seed-1 | Kiliakas | G | 9 | 2+2 | 30 | 28+5 | 3 | iron-nickel, sulfide, platinum |  | none | G, rich |  |
| seed-15 | Lurrodis | G | 8 | 0+2 | 13 | 34+4 | 1 | sulfide |  | none | G, poor |  |
| seed-106 | Bello | F | 10 | 1+2 | 21 | 42+7 | 5 | iron-nickel, sulfide, rare earths, phosphate, ammonia | life | none | F, rich |  |
| seed-22 | Thilalli | F | 9 | 0+0 | 0 | 5+5 | 0 |  |  | chain | F, poor |  |
| seed-12 | Giandin | G | 8 | 1+1 | 12 | 22+3 | 4 | iron-nickel, sulfide, platinum, phosphate | life | none | life, with a giant |  |
| seed-77 | Lenendal | K | 7 | 1+1 | 11 | 3+11 | 4 | sulfide, rare earths, phosphate, ammonia | past life | none | a dead world with a living past |  |
| seed-30 | Shaveille | F | 8 | 1+0 | 7 | 5+8 | 2 | phosphate, ammonia | life | grand tack | life under ice |  |
| seed-58 | Peimuvia | K | 3 | 2+0 | 6 | 24+6 | 1 | sulfide |  | hot giant | hot giant |  |
| seed-25 | Toben | G | 5 | 1+1 | 17 | 33+4 | 1 | sulfide |  | grand tack | grand tack |  |
| seed-35 | Gilomel | F | 8 | 0+0 | 2 | 33+6 | 2 | iron-nickel, platinum |  | chain | compact chain |  |
| seed-23 | Shiave | F | 11 | 2+3 | 31 | 38+6 | 2 | iron-nickel, platinum |  | none | most moons |  |
| seed-9 | Abiar | K | 7 | 5+0 | 23 | 5+8 | 1 | ammonia |  | none | few small bodies |  |
| seed-10 | Vukaka | K | 12 | 1+1 | 14 | 38+11 | 4 | iron-nickel, light metals, sulfide, platinum |  | none | light metals and platinum |  |
| seed-18 | Lollale | K | 11 | 0+0 | 2 | 34+5 | 3 | sulfide, uranium, ammonia |  | none | rich uranium |  |

No Hycean world turned up in these 300 seeds.

## A first reading, from the numbers (to check against the browser)

1.  **A fifth of systems hold nothing rich.** They are mostly compact chains round M and F stars with no giants, and giant-heavy systems with few asteroids. Whether that is a hard system or a dull one is the main question for the verdicts.
2.  **Life makes a system rich.** Through rich phosphate (and rich uranium, when there is any), living worlds are the best prizes, as the deposit rules intended. But with life in about one system in eight, most systems' phosphate is lean, and phosphate has no fallback (decision 613).
3.  **Rich uranium is almost never there** (2%). The deposit rules wanted it to be "a real find"; at this rate it is mostly absent. It needs long-lasting oxidising water, which mostly comes with oxygen-making life.
4.  **Light metals and platinum are each missing in about two thirds of systems.** Platinum now comes with metal asteroids (step 7), so it follows the belts. Light metals need a small or medium body that had a full magma ocean.
5.  **The bulk materials are everywhere,** so the Materials column tells systems apart only by the graded ones.
6.  **What the generator can't make yet:** a Titan-like moon never gets thick nitrogen air (stage 6 makes air only from melted or volcanic rock), so `nitrogen-air` never fires on a generated moon; and a Mars-like planet that keeps more than about 100 m of water hides its rock under ice from the rock rules.

## Verdicts

I am not able to make a meaningful determination of play difficulty at this point. Some general comments:

- seed-8 — Cirindei - inconsistent as you already flagged, due to hot icy planets

- seed-6 — Mialu - looks challenging - I suppose asteroid mining will supply some metals.

- seed-1 — Kiliakas - the gas and ice giant disk moons seem all pretty same-y, vs the variety we see in the disk moons of giant planets in the Solar System. Is this a matter of granularity of description? Ie. at the granularity tracked in this generator, would the disk moons of our solar system all look the same? Or is it that the generator needs more inputs - eg. a tidal heating factor for moons in a jovian-type system.

It's okay that ammonia is abundant.

#### Diversity and Variety in Planets

A general question related to the comment about Kiliakas. The systems show a lot of diversity in terms of the structure and composition of the system as a whole, but the planets themselves are somewhat lacking in diversity and individuality. In our solar system, we see tremendous variation and we could even say individual personalities among the planets and moons. (Of course it's difficult to imagine what variety might exist extra-solar - historically earth scientists tended to assume that the other solar system moons were all the same, until space exploration revealed their variety.)

Would more granular modeling of individual bodies create more interesting diversity? Perhaps planetary bodies need more random inputs? What kinds of processes could produce variety that haven't yet been considered? Would a shorter time-step allow more divergent evolution?

We could consider a second level of generator refinement. The existing level models the system: collapse from disk, evolution of orbits, bombardment, changing solar flux, etc. The second level could model planetary geology, climate, atmosphere and biology more closely - in essence refining the system with more granularity.

#### More Life?

One way to inject greater diversity would be to increase the probability of life - both existing and extinct. Then we could imagine a broad variety of different ecologically-mediated variations in atmosphere, surface geology, climate, etc. What are the factors currently determining whether life emerges? Is it weighted directly by a random factor, or is it just a mater of whether a suitable environment emerges?

#### Rings, Belts and Clouds

I think rings (eg. Saturn), belts (eg. asteroid, Kuiper) and maybe clouds (Oort) should be modeled more explicitly. But i'm not sure what that involves yet.

## Patterns

- **Difficulty can't be judged yet.** Without probes, surveys or ship design, nothing yet says what a system costs to play. The verdicts turned instead to what makes a system interesting.
- **Systems vary, bodies don't.** The systems differ well in structure and make-up (star, giants, chains, belts, migration). But their bodies are alike: a giant's disk moons all read "icy" at one temperature (Kiliakas), and rocky planets differ little beyond their distance. The Solar System's bodies each have a character of their own. Part of it is the description (nine surface types; every frozen body is "icy"), but mostly the generator lacks the processes that make bodies diverge:
  - resonances that heat moons;
  - air made from ices (no generated Titan);
  - how far a body separated into layers;
  - resurfacing;
  - branching events (stripping impacts, a dying magnetic field, chaotic tilts, snowballs);
  - life that does more than make oxygen.
- **Sparse systems are hard, not broken.** Mialu (one hot giant, three planets, few small bodies) looks challenging; asteroid mining would supply some metal. Systems with nothing rich are acceptable as long as they are interesting.
- **Abundant ammonia is fine.**
- **One bug:** icy planets pulled in to 600 to 700 K by a compact chain still held surface ice (Cirindei).

## Proposed changes

Decided with the user at the checkpoint:

1. **Fixed in sprint 16:** ice deposits need a surface cold enough today (Cirindei).
2. **Changed in sprint 16:** each life roll is 50%, on the thesis that life is near-inevitable given the right circumstances, the half standing for necessary conditions the model doesn't track (decision 649). Surface life is now in about a quarter of systems, life under ice in a third.
3. **A new sprint, 16c: body-level diversity** (decision 650), before generated surfaces (now 16d). It is a second level of the generator, refining each body's geology, climate, air and biology. It begins with research and discussion together with the user, to find interesting processes and outcomes; its plan follows. Candidates from this checkpoint:
   - resonances among a giant's moons and the tidal heat they force;
   - air from ices (Titan);
   - differentiation, surface age and coatings;
   - branching events;
   - more state per body, and a richer present-day description;
   - life's wider effects on air, climate and surfaces (open question 13);
   - rings, belts as regions with an unseen population, and an Oort cloud;
   - whether finer time steps add divergence (expected: less than events and state do);
   - rock exposed on icy bodies that lost their ice (Cirindei's hot planets now hold nothing at all).

Left open, for 16c or later: rich uranium stays rare (3.5% of systems even with more life), and salts are nearly everywhere through wet small bodies.
