# Sprint 16c: the look at part 1

**Not yet held.** Written at step 8 of [sprint-16c.md](../sprint-16c.md), once part 1 was built and tuned, for a look together before part 2. Its answers go into the plan before step 9.

## How to look

- **The browser:** New game ▾ → Generated system… and the seed, or the system browser (seeds starting with `seed-`; "Has a body with" filters by trait, "Something going on now" by process). Each planet and moon in the browser's detail has its character line; the inspector's World section opens with it, then Surface age, Traits and Going on now.
- **Histories:** Settings → Developer → Show generator history. A moon's history says when its chain broke, when it separated, when its ocean formed or froze, and when its surface was last renewed.
- **Numbers:** `npm run systems -- --count 1000` (the Bodies block); `--csv` for one line per system, with a column per surface, trait and process. `--detail` for the detailed body statistics beside the Solar System (quintiles per system, shares per planet and per moon by origin and size, and the most common profiles): [stats-16c.md](stats-16c.md).
- **Tables:** every flagged system, ten random ones (`16c-10` to `16c-19`) and the real Solar System, each in readable tables at the present day (star, companion, planets with their moons, worlds, deposits, belts, small bodies, history digest): [systems-16c/](systems-16c/), all in one file in [systems-16c/all.md](systems-16c/all.md). Made by `npm run describe -- --real --list planning/notes/systems-16c/seeds.json --out planning/notes/systems-16c --omnibus all.md`.
- **Screens:** `node test/smoke/screens.mjs <dir>` ran headless at this step (software rendering). Nothing was visibly broken in the browser, a chain system or the moons of the grand-tack and hot-giant systems.

## The numbers, seed-1 to seed-1000

"Before" is the commit before part 1 (`b3f11c3`, generator 10, recomputed); "step 7" is part 1 as built, before this step's tuning; "now" is after it. Per 100 giants means per 100 gas and ice giants (1 496 of them); per 100 bodies, per 100 planets and stepped moons (15 038).

| | Before | Step 7 | Now |
| --- | --- | --- | --- |
| **Plain moons** (icy or old ice, airless, no ocean, not volcanic), of 5 800 stepped moons | 68.5% | 80.2% | **75.0%** |
| … radius under 400 km / 400 to 1 000 / 1 000 to 2 000 / over 2 000 | 20 / 72 / 72 / 54% | 30 / 88 / 82 / 51% | 30 / 86 / 72 / 46% |
| Moons with an ocean under the ice | 19.6% | 5.6% | 11.0% |
| Moons volcanic | 12.3% (5.7% at the surface) | 0.9% | 0.9% (0.7% at the surface) |
| Moons' surfaces: young ice / old ice / cratered rock | 89% icy / – / 5.3% | 5.4 / 83.2 / 10.6% | 7.0 / 81.5 / 10.6% |
| Chains per 100 giants | – | 31.8 | 31.8 (a third broken) |
| Titans (≥ 0.1 bar of nitrogen; before step 8b, ≥ 0.1 bar mostly nitrogen) per 100 giants | 2.1 | 2.5 | 2.4 (2.6 by nitrogen's partial pressure, step 8b) |
| Europas (ocean under ice, tidally heated) per 100 giants | – | 5.5 | 5.5 |
| Ios (volcanic moons) per 100 giants | 48 | 3.5 | 3.5 |
| Callistos (old ice, unseparated) per 100 giants | – | 122 | 87 |
| Traits per 100 bodies: resonant, tidally heated, heated once | – | 6.1, 0.9, 0.4 | 6.1, 0.9, 0.4 |
| … layered, partly, unlayered | – | 25.4, 18.0, 13.0 | 27.2, 19.9, 9.2 |
| … dark-leading, dark-trailing, sulfur-stained | – | 7.7, 16.5, 0.3 | 7.7, 12.4, 0.3 |
| … hazy, extreme seasons, thawed, ice-stripped | – | 1.5, 0.9, 0.03, 2.2 | 2.0, 0.9, 0.03, 2.2 |
| Going on now per 100 bodies: methane rising, water escaping, ice vaporising, envelope escaping | – | 1.5, 0.1, 0.01, 0.01 | 2.0, 0.1, 0.01, 0.01 |
| Hazy moons (all others hazy are icy planets) | 0 | 2 | 11 |
| Systems with a thaw, of evolved stars | 20.8% | 29.2% | 29.2% |
| Systems with surface life ever / today | 27.2 / 24.5% | 27.7 / 24.5% | 27.7 / 24.5% |
| Systems with life under ice | 36.2% | 7.6% | 13.8% |
| Systems with a runaway greenhouse | 54.2% | 72.8% | 72.8% |

The plan's target was plain moons under about 40%. Part 1 moved them the other way at first, because before it every disk moon of a giant had Io's forced eccentricity, so tides heated (and gave oceans and volcanoes to) far more moons than in the Solar System. With tides only in chains, the generator's moons are what their size, rock and age make them. The comparison below is why this step did not force the share down.

## The Solar System, by the same measure

The Solar System's moons of planets above the major-body mass (10¹⁹ kg), judged as the statistics judge a stepped moon. The Moon and Io are rock; the other eighteen are icy. Proteus and Nereid (4.4 and 3.1 × 10¹⁹ kg) are dark ice and rock, counted as icy. Triton's 14 µbar of nitrogen is over `AIR_TOP` (1 µbar), so it counts as having air.

| Moon | Radius, km | Confirmed oceans only | With probable oceans |
| --- | --- | --- | --- |
| Moon, Io | 1 737, 1 822 | rock (Io volcanic) | rock |
| Europa, Ganymede, Enceladus, Titan | 1 561, 2 634, 252, 2 575 | ocean (Titan also air) | ocean |
| Triton | 1 353 | air | air, ocean (Hussmann et al. 2006) |
| Callisto | 2 410 | **plain** | ocean (Khurana et al. 1998; Zimmer et al. 2000) |
| Dione | 561 | **plain** | ocean (Beuthe et al. 2016) |
| Mimas | 198 | **plain** | ocean (Lainey et al. 2024) |
| Ariel, Umbriel, Titania, Oberon | 579, 585, 789, 761 | **plain** | ocean (Castillo-Rogez et al. 2023) |
| Tethys, Rhea, Iapetus, Miranda, Proteus, Nereid | 531, 764, 735, 236, 210, 170 | **plain** | **plain** |
| **Plain, of 20** (of the 18 icy) | | **13 = 65%** (72%) | **6 = 30%** (33%) |

So the generator's 75% sits a little above the Solar System counted by confirmed oceans and far above it counted with the probable ones. By size: of the Solar System's icy moons of 400 to 1 000 km, all eight are plain on confirmed oceans and three on probable ones (generator 86%); over 2 000 km, Callisto alone is plain on confirmed oceans, none on probable ones (generator 46%); under 400 km, four of five on confirmed (generator 30%, most small moons being bare rock near their giant).

The probable oceans of mid-sized moons (Dione, the Uranian moons) rest on things the generator doesn't model: tides from past or present eccentricities larger than its `FREE_E`, insulating crusts of clathrate or porous ice (Kamata et al. 2019), and ammonia in larger shares than its ice mix gives moons that form inside a system's ammonia line. Adding any of them is a new feature, so it is a question below, not a tuning.

## Systems to open

- **`seed-1`, Kiliakas** (2.5 Gyr), the old problem: "every moon the same". Now Kiliakas VI's four large moons (1 900 to 2 500 km) all keep oceans under old ice by their rock's heat alone, since the system is young; VII's mostly too; VIII a (718 km, innermost of a 2 : 1 chain, tides 0.07) has young ice over an ocean, renewed by its flexing shell, like Enceladus; IX d stays "a moon of old, dark ice, never separated into rock and ice". VIII's and IX's outer moons are dark on their leading side, from the captured moons beyond. Do the four giants' moons now read as four families?
- **`seed-8`, Cirindei** (M dwarf). II to IV are ex-icy planets of cratered rock, stripped of most of their ice and shrunk; V and VI are icy planets under thin nitrogen with oceans under young ice. The three bare ones are counted as runaway greenhouses (below).
- **`seed-72`, Nukende** (red giant, 10.5 Gyr). VIII b (2 837 km, partly separated) has no ocean at this age; its moons are all old ice. VII's 381 K ocean under 20 bar of carbon dioxide is unchanged (life at 381 K was left for 16c's second half).
- **`seed-193`, Golla.** Golla VIII (e 0.9) is now icy under 3.9 bar of nitrogen with an ocean under young ice; its seasons don't count as extreme under that much air. Golla II to VII are volcanic and airless: is that a pairing that reads oddly?
- **`seed-957`, Fadarrir** (red giant near the tip). Every moon of I to IV is now cratered rock, "stripped of most of its ice", smaller than it formed; the dark-leading moons are the outermost of each giant. None thawed: the swollen star took them past the runaway limit and their ice went to space.
- **A Jovian chain, `seed-33`, Pava.** VII a is volcanic, tidally heated, innermost of a 2 : 1 chain (Io); VII b, young ice stained by sulfur from it. VIII has a four-moon chain: VIII b is a Europa (ocean, tidally heated, young ice), VIII c and d old ice. Look at the exact ratios on the map.
- **A broken chain, `seed-13`, Arever** (1.3 Gyr). VIII's four-moon chain broke 0.6 Gyr ago: VIII b is "a once tidally heated moon of young ice", keeping its ocean by its rock's heat. VI's chain, one of the rare ones with a 3 : 2 pair, broke 0.85 Gyr ago. The moons sit 1 to 3% off their old ratios.
- **A Titan, `seed-134`, Tesomen IV c** (4 061 km, 0.29 bar, hazy), the only gas giant's disk moon with that much air in a thousand seeds. Compare **`seed-830`, Charribe VII a** (5 957 km, 0.46 bar, hazy, ocean under old ice), an icy planet's giant-impact moon, which is what nearly every generated Titan is.
- **A thaw, `seed-178`, Cidemo** (red giant). Five moons of V and VI are seas under 0.5 to 2 bar of steam, at 350 to 390 K; VI d's sea is under 7 mbar. They are thawed now; a step later they would run away.
- **Dark-leading, `seed-82`, Vitidin.** VII a is dark on both sides (leading from a captured moon, trailing from its giant), with an ocean under young ice; VIII e and IX d dark-leading only.
- **A hazy moon, `seed-678`, Saria IX a** (3 666 km, 0.78 bar of nitrogen, methane rising now, unseparated, young ice).
- **Going on now, `seed-675`, Naluria IV a**, a desert moon at 255 K whose last ice is vaporising, and `seed-202`, Sellul IV, a desert planet doing the same; `seed-366`, Otorri V, a sub-Neptune losing its envelope.

## Tuned in this step

1. **Oceans under ice kept by the rock's heat** (`insulatedOcean` in `processes.ts`). Ganymede, Callisto and Titan keep their oceans by the heat of their rock, not tides. A conducting ice shell over an ocean is 651 ln(T_melt/T_surface)/q thick for a heat flow q (ice's conductivity 651/T; Ojakangas and Stevenson 1989; Hussmann et al. 2006), so an ocean holds while that fits above where ice I gives way to ice III (210 MPa, about 160 km down in Ganymede). The heat is what the long-lived isotopes make (`radiogenicHeat`: half of Earth's heat flow per area of rock today, from KamLAND's 20 of 44 TW and chondritic potassium, four times as much 4.5 Gyr ago), not stage 6's `heat`, which falls faster in small bodies because it was set by how long volcanoes last. Ammonia lowers the melting point (the liquidus to the 176 K eutectic), the ocean holding the ammonia of the water frozen above it, so 1% in the ice reaches the eutectic. Hand-made: a separated Ganymede (about 4 mW/m²), Callisto and Titan keep oceans at 4.6 Gyr; Rhea and Titania don't; an unseparated Callisto doesn't. The tidal route (`OCEAN_HEAT`) is unchanged.
2. **A tidally flexed shell renews its surface:** an icy body with an ocean and tides of at least `OCEAN_HEAT` (0.015; Enceladus is 0.025) is renewed, as Enceladus's south is. Young-ice moons 5.4% → 7.0%.
3. **`LAYERING_SPREAD` 0.3 → 0.5.** Of the Solar System's icy moons over 400 km only Callisto, perhaps Rhea, is thought unseparated; the generator had a third of its moons unseparated. Callistos 122 → 87 per 100 giants.
4. **`MAGNETOSPHERE_RADII` 50 → 20.** Europa and Ganymede (15 Jupiter radii) have dark trailing sides; Callisto (26) doesn't, its leading side being the darker; Saturn's magnetopause is 20 to 25 radii out. Dark-trailing 16.5 → 12.4 per 100 bodies.
5. **Methane kept from 0.2 bar of air** (`METHANE_AIR_MIN`, was `THICK_AIR` 0.5): Pluto's haze forms under 10 µbar, so a 0.3 bar Titan can hold methane; 0.2 bar is where 5% methane reaches the haze's and the deposit's 0.01 bar, so hazy, outgassing and the deposit stay one fact. Hazy moons 2 → 11.

**Looked at and left:**
- **The runaway greenhouses (54% → 73% of systems in step 4)** are physics, not a bug. Hot icy planets and old sub-Neptune cores past the runaway limit now hold their water as a steam atmosphere until it escapes, which is a runaway greenhouse (Hamano et al. 2013; Turbet et al. 2019); before step 4 their ice went straight to vapour and away without being counted. The one step of liquid water before it boils is the step's coarseness. What may not be right is below (water lost too fast).
- **Thaws lasting only a step** are physics too: an airless moon must pass Kopparapu's runaway flux (0.99 F⊕ at its mass) before its ice can melt (about 1.7 F⊕ at its albedo), so its sea boils as soon as it forms. Only a thaw in the last step is seen, so the 29% of evolved stars with one is if anything generous.
- **`FORCED_E`, `CHAIN_CHANCE`, `THREE_TWO_SHARE`, `VOLCANIC_HEAT`**: left. The forced e of Io, Europa, Enceladus and Dione (0.002 to 0.009) lie in [0.001, 0.01]; Jupiter and Saturn both have resonant moons and Uranus and Neptune none today, about as the chances give; 3 : 2 pairs are rare in the Solar System too (none among large moons); `VOLCANIC_HEAT` keeps Io volcanic and Europa not.
- **`FREE_E`** (1e-4, tides' heat for moons outside chains): real free eccentricities are larger (Titan 0.029, Callisto 0.007, the Uranian moons about 0.001), but those moons are far enough out that their tides are tiny anyway; it would matter only for an inner moon left outside a chain, whose e tides would have damped.

## Questions for the look

1. **Is part 1 enough, or does it need a fix?** In particular, do the old problem seeds now read as distinct moons?
2. **The plain-moon target and its definition.** The generator gives 75% against the Solar System's 65% on confirmed oceans and 30% with probable ones. Is the 40% target to stand, be dropped (with a target nearer the Solar System's, say 60 to 75%), or reached by modelling some of what gives mid-sized moons their probable oceans (insulating crusts, more ammonia, past eccentricities)? Or should "plain" change, for example to leave out moons under 1 000 km, or to count traits such as dark coatings, broken chains and young ice as character?
3. **E2, life shaping air and climate:** in this sprint's second half, or later?
4. **The youngest age, 0.3 Gyr (S16c-33).** Young systems now look different: more moons keep oceans and young ice from their rock's heat (Kiliakas at 2.5 Gyr against Nukende at 10.5). Lowering the minimum would add more of these, and move every seed. _Answered by the user after step 8b: ages drawn evenly from 0.3 Gyr to the smaller of 11 Gyr and the end of the star's red giant branch, evolved stars following from the age; built in the second half (S16c-33 in the plan)._
5. **Part 2:** any change? Magnetic fields (Ganymede's needs a layered icy moon with tides) and impacts that strip mantles fit what is built; snowballs and overturns are for rocky planets.
6. **Titans come from impacts, not giants.** 35 of the 36 moons with 0.1 bar or more are giant-impact moons of sub-Neptunes and icy planets, 3 000 to 6 000 km across; a gas giant's disk moon keeps air once (`seed-134`). Disk moons are lost to the impact shoreline (their giant's fast orbit) and mostly have only a trace of ammonia, their giants forming inside the ammonia line. Is that acceptable, or should disk moons get more ammonia (a cold circumplanetary disk, as Titan's is thought to have had)? The statistic is "per 100 giants", which reads oddly when the giants aren't their hosts. Since step 8b a Titan is counted by nitrogen's own partial pressure, which adds three warm moons under 9 to 13 bar of carbon dioxide with 1.2% nitrogen (`seed-128` Arre IV a, `seed-317` Chobi V c, `seed-480` Iterei V a): 39 in all. Should a Titan also need a frozen surface?
7. **Ios are rare:** 3.5 per 100 giants against the Solar System's one in four giants; an Io needs the innermost of a chain to be large and close. Is it worth more (a larger `FORCED_E` for the innermost member, as Io's own forced e is set by Europa), or is one sample of Io too few to tune to?
8. **Water lost too fast from large bodies.** Vapour escapes with a fixed e-folding time of 50 Myr whatever the body's size and XUV (S15-21), so ex-icy planets of several Earth masses lose thousands of oceans of steam within a Gyr and shrink to bare rock (seed-8, Fadarrir). Energy-limited escape would keep many of them as steam worlds. For this sprint's second half, or a later one?
9. **Smaller oddities:** an ocean world with an old surface age (Cidemo VI d: a sea under 7 mbar is under `WEATHERING_AIR`, so nothing renews it); layering traits shown on ice-stripped bodies that are now bare rock (Fadarrir's moons "unlayered"); sub-Neptunes described as "separated into rock and ice" (16c-11's, from the layering of their icy core under the envelope); and the trait "thawed" lost by a body that thawed and then boiled. Fix now, or leave?

## Answers

The look's answers, from the user's review notes (`look-16c-review-notes.md`) and the discussion after them, are in [sprint-16c.md](../sprint-16c.md#the-looks-answers) and planned in its part 2 (S16c-33 to S16c-47).
