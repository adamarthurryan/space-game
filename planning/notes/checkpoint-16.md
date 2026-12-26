# Sprint 16 checkpoint: which systems would be good to play

**Status:** draft. The sample, the statistics and a first reading are written; the user's verdicts are still to come. It replaces the difficulty rating for now (decision 606). Findings may change the sprints after 16, and may add one to rework the rules. Changes are proposed, not made.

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
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed-60 | Zunake | K | 11 | 0+1 | 10 | 36+4 | 6 | iron-nickel, sulfide, rare earths, platinum, phosphate, ammonia | | none | the richest | |
| seed-5 | Stakul | F | 5 | 3+1 | 21 | 2+10 | 0 | | | none | poorest, with giants | |
| seed-8 | Cirindei | M | 7 | 0+0 | 0 | 36+7 | 0 | | | chain | poorest, no giants | |
| seed-19 | Hekati | M | 11 | 0+0 | 0 | 37+12 | 3 | iron-nickel, light metals, platinum | | none | M, rich | |
| seed-3 | Motiala | M | 7 | 0+0 | 0 | 3+8 | 1 | light metals | | none | M, poor | |
| seed-7 | Sasu | K | 10 | 0+0 | 0 | 26+5 | 3 | sulfide, rare earths, phosphate | life | none | K, rich | |
| seed-6 | Mialu | K | 3 | 1+0 | 1 | 3+8 | 1 | ammonia | | hot giant | K, poor | |
| seed-1 | Kiliakas | G | 9 | 2+2 | 30 | 28+5 | 3 | iron-nickel, sulfide, platinum | | none | G, rich | |
| seed-15 | Lurrodis | G | 8 | 0+2 | 13 | 34+4 | 1 | sulfide | | none | G, poor | |
| seed-106 | Bello | F | 10 | 1+2 | 21 | 42+7 | 5 | iron-nickel, sulfide, rare earths, phosphate, ammonia | life | none | F, rich | |
| seed-22 | Thilalli | F | 9 | 0+0 | 0 | 5+5 | 0 | | | chain | F, poor | |
| seed-12 | Giandin | G | 8 | 1+1 | 12 | 22+3 | 4 | iron-nickel, sulfide, platinum, phosphate | life | none | life, with a giant | |
| seed-77 | Lenendal | K | 7 | 1+1 | 11 | 3+11 | 4 | sulfide, rare earths, phosphate, ammonia | past life | none | a dead world with a living past | |
| seed-30 | Shaveille | F | 8 | 1+0 | 7 | 5+8 | 2 | phosphate, ammonia | life | grand tack | life under ice | |
| seed-58 | Peimuvia | K | 3 | 2+0 | 6 | 24+6 | 1 | sulfide | | hot giant | hot giant | |
| seed-25 | Toben | G | 5 | 1+1 | 17 | 33+4 | 1 | sulfide | | grand tack | grand tack | |
| seed-35 | Gilomel | F | 8 | 0+0 | 2 | 33+6 | 2 | iron-nickel, platinum | | chain | compact chain | |
| seed-23 | Shiave | F | 11 | 2+3 | 31 | 38+6 | 2 | iron-nickel, platinum | | none | most moons | |
| seed-9 | Abiar | K | 7 | 5+0 | 23 | 5+8 | 1 | ammonia | | none | few small bodies | |
| seed-10 | Vukaka | K | 12 | 1+1 | 14 | 38+11 | 4 | iron-nickel, light metals, sulfide, platinum | | none | light metals and platinum | |
| seed-18 | Lollale | K | 11 | 0+0 | 2 | 34+5 | 3 | sulfide, uranium, ammonia | | none | rich uranium | |

No Hycean world turned up in these 300 seeds.

## A first reading, from the numbers (to check against the browser)

1. **A fifth of systems hold nothing rich.** They are mostly compact chains round M and F stars with no giants, and giant-heavy systems with few asteroids. Whether that is a hard system or a dull one is the main question for the verdicts.
2. **Life makes a system rich.** Through rich phosphate (and rich uranium, when there is any), living worlds are the best prizes, as the deposit rules intended. But with life in about one system in eight, most systems' phosphate is lean, and phosphate has no fallback (decision 613).
3. **Rich uranium is almost never there** (2%). The deposit rules wanted it to be "a real find"; at this rate it is mostly absent. It needs long-lasting oxidising water, which mostly comes with oxygen-making life.
4. **Light metals and platinum are each missing in about two thirds of systems.** Platinum now comes with metal asteroids (step 7), so it follows the belts. Light metals need a small or medium body that had a full magma ocean.
5. **The bulk materials are everywhere,** so the Materials column tells systems apart only by the graded ones.
6. **What the generator can't make yet:** a Titan-like moon never gets thick nitrogen air (stage 6 makes air only from melted or volcanic rock), so `nitrogen-air` never fires on a generated moon; and a Mars-like planet that keeps more than about 100 m of water hides its rock under ice from the rock rules.

## Verdicts

_To be filled in together: for each system in the sample, what would draw a player there, what is missing, and whether it looks dull, unfair or interesting._

## Patterns

_After the verdicts._

## Proposed changes

_After the verdicts: each marked as a change to the rules (in sprint 16 or a new sprint), to 16b or 16c, or to sprints 17 to 23._
