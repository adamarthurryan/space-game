# Body-level diversity: a study for sprint 16c

**Status:** discussed with the user; the plan is [sprint-16c.md](../sprint-16c.md). Written at the start of sprint 16c (decision 650), before its plan. The sprint's scope was agreed first (below); this note covers, for each process in scope, what it is, where it comes from, how this generator could model it, and what it would mean for play. Then we choose what to build, and the plan follows (`planning/sprint-16c.md`).

## Why: how alike the bodies are today

Over seed-1 to seed-300 (generator as of sprint 16b):

| | Count |
| --- | --- |
| Moons stepped by stage 6 | 1 679 |
| … icy, airless, no ocean, quiet | **1 138 (68%)** |
| … icy, ocean under the ice | 301 |
| … with air of 0.1 bar or more | 5 (one Titan-like: none) |
| Planets: gaseous, icy, volcanic, cratered | 943, 732, 482, 400 |
| Planets: continental, desert, molten, ocean | 120, 28, 28, 13 |

Two thirds of the large moons go down one path, because what would split them is not modelled: every disk moon is heated as if it had Io's forced eccentricity (`tidalHeatOf`, `TIDAL_IO`), so heat falls as a^−7.5 and only the innermost warms; nothing records how far a body separated into rock and ice; air comes only from rock (magma oceans and volcanoes), never from ices; nothing lands on a surface from outside. The description adds to it: nine surface types, and every frozen body is `icy`.

## Scope agreed with the user

| Group | In 16c | When |
| --- | --- | --- |
| **A.** Moon systems: resonances, layering, air from ices, coatings, surface age | Yes | First half |
| **B.** Ice physics: loss from airless bodies, steam, thaws near a red giant | Yes | First half |
| **D.** Climate fixes: eccentric orbits, volcanoes under deep water, steam over hot seas | Yes | First half |
| **F.** Description: traits on `WorldFacts`, fresh and old ice, a character line | Yes | First half |
| **G.** Methane air as a deposit | Yes, with Titan's air | First half |
| — A look at systems together | | Middle |
| **C.** Branching events: giant impacts, snowballs, magnetic fields, chaotic tilt, the end of plates | Yes | Second half |
| **E.** Life: extinction resets, life shaping air and climate, phosphate from living seas, the odds again | Yes | Second half |
| **H.** Oort cloud, stirred belts, the two map faults | No: gameplay-ideas, and a separate small task for the map | — |

The time step stays as it is (30 steps in log time, 8 more for an evolved star). Divergence comes from state and branching events, not finer steps: a deterministic process run with finer steps converges on the same answer, and only a chance event or a threshold that a body may or may not cross makes two similar bodies differ. Where a process needs to know what happened inside a long late step (extinction resets, E1), it interpolates within the step rather than adding steps.

The C and E entries are researched here too, so the whole sprint is planned once; the look in the middle may change their details.

---

## Part 1 (first half): moons, ices and the description

### A1. Orbital resonances and forced tidal heat

**What.** Io, Europa and Ganymede are locked in the Laplace resonance (periods 1 : 2 : 4). Each moon's neighbours keep pumping its eccentricity, which tides would otherwise damp, so the tides keep heating it: Io is the most volcanic body known, Europa has an ocean under young ice, and Ganymede was heated in the past (its grooved terrain). Callisto, outside the chain, is cold, cratered and only partly separated into layers. Saturn's Enceladus (2 : 1 with Dione) shows the same at a small scale: a tiny moon with geysers.

**Sources.** Peale, Cassen and Reynolds 1979 (Science 203, 892: Io's volcanism predicted from the forced eccentricity); Yoder 1979 (Nature 279, 767) and Malhotra 1991 (Icarus 94, 399), on how tidal migration captures moons into the chain; Hussmann and Spohn 2004 (Icarus 171, 391), the coupled heat and orbit of Io and Europa; Peale and Lee 2002 (Science 298, 593) and Canup and Ward 2002 (AJ 124, 3404), resonances formed by migration in the circumplanetary disk; Sasaki, Stewart and Ida 2010 (ApJ 714, 1052), why Jupiter's moons ended in a chain and Saturn's did not (whether the disk had an inner cavity); Lainey et al. 2009 (Nature 459, 957), Io's measured heat.

**Modelling here.** Today the disk moons are spaced by a log-normal gap (`moons.ts`, `DISK_MOON_LN_SD`), and every one gets Io's forcing folded into `TIDAL_IO`. Instead:

- Stage 5, as a giant's disk moons are made: a roll for a resonant chain (Sasaki and others suggest it depends on the disk; a chance by kind, perhaps half for gas giants and less for ice giants, to tune). In a chain, the inner two to four disk moons sit at exact period ratios (2 : 1, sometimes 3 : 2), so a, and n, follow from the innermost; the moons beyond it keep today's spacing.
- Each moon gets a **forced eccentricity**: in a chain, drawn round 0.001 to 0.01 (Io 0.004, Europa 0.009, Enceladus 0.005); outside one, a free eccentricity that tides damp to almost nothing. Tidal heat then goes as e² (the formula already in `tidalHeatOf`, with e taken out of the constant). The heat today is a moon's own, not a fixed share of Io's.
- Optionally, the chain breaks at a drawn time (a `resonance-broken` event): heat stops, the moon freezes, and the past heating shows in its surface (Ganymede's grooves). This gives the "heated once, cold now" branch.

**For play.** The chain shows on the map: periods in exact ratios, conjunctions repeating at the same places. It decides which moons have oceans under their ice, geysers to sample (sprint 20) and volcanoes. Exact ratios are what we agreed (question 4 of the discussion).

### A2. How far a body separated into layers

**What.** A body heated enough melts its ice and lets the rock sink: a rocky core, an icy mantle. Ganymede did; Callisto (almost the same size) only partly, by its gravity field. Whether a moon separates depends on how fast it formed (heat of accretion has time to radiate away if it formed slowly), its aluminium-26, and tidal heat. A separated icy body can have an ocean, a magnetic field (Ganymede has one) and a surface of clean ice; an unseparated one keeps rock and ice mixed to the surface, darker and older.

**Sources.** Anderson et al. 2001 (Icarus 153, 157), Callisto's moment of inertia from Galileo; Barr and Canup 2008 (Icarus 198, 163), Callisto's state as a limit on how slowly it formed; Kivelson et al. 1996 (Nature 384, 537), Ganymede's field; Schubert et al. 2004, in Jupiter (Bagenal and others, eds.), the interiors of the Galilean moons.

**Modelling here.** The starting state already has `melt` (`none`, `partial`, `full`) from mass, radius and aluminium-26, and icy bodies are capped at `partial`. Add a **layered** state for icy bodies (`mixed`, `partial`, `layered`), from the formation time's aluminium-26 and size (already there), plus a random spread (formation speed, which isn't modelled), and moved on by tidal heat during stage 6 (a moon heated past a threshold separates, and logs it). Read by: an ocean under the ice (needs at least partial layering), the surface's colour (mixed is darker), and deposits (a mixed body's rock is at the surface; light metals and silicates in reach).

**For play.** Hidden from orbit except by gravity and by the surface's darkness; a survey (sprint 20) measures it. A good thing for probes to find out.

### A3. Air made from ices (Titan)

**What.** Titan's 1.5 bar of nitrogen came from ammonia, not from rock: its nitrogen isotopes and the lack of primordial argon say the nitrogen arrived as ammonia ice and was turned into N₂, by sunlight breaking it up in an early warm atmosphere, by impacts, or by heat inside. Methane, from the interior, is broken up by sunlight in about 10 to 100 million years, so Titan's methane must be resupplied (outgassing, perhaps in episodes). Holding the air takes a large, cold moon: Titan keeps it, Ganymede and Callisto (warmer at Jupiter, and with more impacts at higher speeds) do not.

**Sources.** Atreya, Donahue and Kuhn 1978 (Science 201, 611), ammonia photolysis to nitrogen; Niemann et al. 2005 (Nature 438, 779), Huygens' measurements; McKay et al. 1988 (Nature 332, 520), impact shock; Glein 2015 (Icarus 250, 570), nitrogen and methane from the interior; Atreya et al. 2006 (Planet. Space Sci. 54, 1177), the methane cycle; Zahnle, Korycansky and Nixon 2014 (Icarus 229, 378), why Titan has air and Callisto doesn't (impact erosion against delivery).

**Modelling here.** A process for icy bodies with ammonia in their ices (sprint 16's `iceMix` already knows this), heat or impacts to free it, and the shoreline to keep it (`keepingAir`, Zahnle and Catling 2017, already there). It outgasses nitrogen in proportion to the ammonia and the heat, during stage 6, and methane in proportion to the methane ices, with a short lifetime under the star's ultraviolet (the existing XUV dose). Titan would get its air; Ganymede would lose it by the shoreline. Near a red giant the same process works on water, for B3.

**For play.** The first generated Titans: thick, hazy, nitrogen and methane air on a cold moon; a nitrogen deposit already follows (decision 656) and a methane-air deposit with G1. Aerobraking and landing in milestone 3 make thick air worth a lot.

### A4. Coatings from outside (Iapetus)

**What.** Iapetus has one dark hemisphere and one bright: dust from Phoebe's ring, swept up by its leading side, darkened it, and the darkened side warmed and lost its ice, which froze out on the bright side, a runaway. Callisto and the Galilean moons' trailing sides are darkened by the planet's magnetosphere; Europa's surface has salts and sulfur from Io.

**Sources.** Spencer and Denk 2010 (Science 327, 432), the thermal runaway; Verbiscer, Skrutskie and Hamilton 2009 (Nature 461, 1098), the Phoebe ring; Carlson et al. 2009, in Europa (Pappalardo and others, eds.), Europa's surface chemistry.

**Modelling here.** A trait on locked moons: `dark-leading` when there is a source of dust outside them (a captured moon or ring further out, which stage 5 already makes), a trailing darkening for moons of a giant with a field, `sulfur-stained` for a moon outside a volcanic one. Changes nothing but the description and the albedo (and so the temperature, a little).

**For play.** Visible from far off, mostly for character and for 16d's surfaces. Low cost.

### A5. Surface age and resurfacing

**What.** A surface's age is how long since it was last renewed, read from its craters: Callisto 4 billion years, Ganymede's grooves 2, Europa 40 to 90 million, Io and Enceladus's south pole almost nothing. Renewal comes from volcanoes, from ice moving (heated moons), from air and weather, or from plates.

**Sources.** Zahnle et al. 2003 (Icarus 163, 263), cratering rates in the outer Solar System; Bierhaus, Zahnle and Chapman 2009, in Europa (eds. as above).

**Modelling here.** A value, `surfaceAge`, reset by volcanism, plates, heating of an icy body, large impacts that melt the surface, and air thick enough to weather it, and otherwise growing. It feeds the description (fresh and old ice, F2), 16d's craters, and deposits (a fresh surface hides old impact ores; an old one keeps them).

**For play.** Craters say "old and quiet, nothing happening inside"; smooth ice says "warm below". It makes moons readable from orbit.

### B1. How ice leaves airless bodies

**What.** In a vacuum, ice sublimates at a rate set by its vapour pressure (Hertz–Knudsen): negligible over billions of years below about 110 K, centimetres a year near 200 K, and fast above. A body that loses ice loses mass and radius with it; what is left is the rock it was mixed with (a lag) or, if it was layered, the rocky core. Today ice is safe up to 273 K and then lost over 50 million years, the pace meant for a steam atmosphere (look-16b, seed-957).

**Sources.** Murphy and Koop 2005 (QJRMS 131, 1539), the vapour pressure of ice; Vasavada, Paige and Wood 1999 (Icarus 141, 179), ice stable in lunar polar craters below about 110 K; Spencer and Denk 2010 above.

**Modelling here.** For airless bodies, a loss rate from the vapour pressure at the surface temperature, capped by what escape allows; for small bodies the existing 180 K stays. When the ice goes, mass and radius are recomputed (the mass and radius are in `BodyFixed`, fixed during stage 6 today: the cost is that they become values for icy bodies, or a once-only change at the end). A lag of mixed rock (A2) or the rocky core shows.

**For play.** Correct dry moons near a red giant; rock exposed on hot icy bodies (the checkpoint's Cirindei case), which then hold rock deposits instead of nothing.

### B2. Which bodies can hold steam

**What.** The shoreline (already modelled) says a body keeps air if its escape speed is high enough for its received XUV. For water vapour, Jeans escape at the surface temperature also matters for small bodies: II d at Fadarrir (0.67 km/s escape) can't hold steam; a Ganymede (2.7 km/s) can for a while.

**Sources.** Zahnle and Catling 2017 (ApJ 843, 122), the cosmic shoreline; Catling and Kasting 2017, Atmospheric Evolution on Inhabited and Lifeless Worlds, chapter 5, Jeans escape.

**Modelling here.** A Jeans parameter (escape speed against the thermal speed of the gas) in `keepingAir` for each gas, so a small moon loses steam at once, a large one slowly.

### B3. Icy moons that thaw into seas near a red giant

**What.** When the warm zone moves out to 5 to 30 AU, icy moons there warm past melting. A large one builds a steam atmosphere, which raises the pressure above water's triple point, and the surface melts into a sea under thick air, for the hundreds of millions of years the giant branch lasts. A small one sublimates instead (B1).

**Sources.** Ramirez and Kaltenegger 2016 (ApJ 823, 6), habitable zones of red giants; Stern 2003 (Astrobiology 3, 317), "delayed gratification" habitable zones in the Kuiper belt.

**Modelling here.** B1, B2 and A3 together: with steam held, the water process's existing liquid branch takes over. Logged as a thaw (`ws.thawed` already lists bodies that went from ice to liquid). It moved here from 16b.

**For play.** Rare, visible and striking: a sea world 15 AU from a swollen star, perhaps with life just beginning.

### D1. Eccentric orbits: the average light, and seasons

**What.** Averaged over an orbit, a planet receives L / (4π a² √(1 − e²)), more than at the semi-major axis: 2.3 times for Golla VIII (e 0.9). With an ocean or thick air the climate follows the average; without, the surface swings.

**Sources.** Williams and Pollard 2002 (Int. J. Astrobiology 1, 61); Dressing et al. 2010 (ApJ 721, 1295).

**Modelling here.** The flux factor in every flux stage 6 uses, cheap and exact. Seasons as a trait (`extreme-seasons`) for e above about 0.3 without thick air; the swing as a range in the description, not as state.

### D2. Volcanoes under a deep ocean

**What.** Pressure from a deep ocean, and high-pressure ice beneath one, suppresses melting and outgassing: on a planet with more than a few tens of kilometres of water, volcanoes hardly reach the surface and feed the air little.

**Sources.** Kite, Manga and Gaidos 2009 (ApJ 700, 1732); Noack et al. 2016 (Icarus 277, 215), water layers deeper than Earth's.

**Modelling here.** Outgassing scaled down by the water's weight over the rock (`ROCK_FLOOR_PRESSURE` exists for life under ice); the body is still `volcanic` inside but not at the surface. Golla VIII would stop counting as a volcanic world.

### D3. Steam over hot seas

**What.** Over liquid water the air holds water's vapour pressure: 0.03 bar at Earth's 298 K, about 1.3 bar at 381 K (Nukende VII).

**Modelling here.** Add the saturation pressure to the reported air (its warming is already counted). Lets "steam" be the main gas of a hot ocean world.

### F. The description

**F1. Traits.** A list on `WorldFacts`, `traits: WorldTrait[]`, each a fact from the history that the surface type doesn't say: `tidally-heated`, `resonant`, `layered` or `undifferentiated` (hidden during play until surveyed), `dark-leading`, `sulfur-stained`, `fresh-surface`, `ancient-surface`, `hazy`, `extreme-seasons`, `thawed`, and from the second half `stripped`, `hemispheres`, `snowball-past`, `dead-dynamo`, `chaotic-tilt`, `life-reset`. `SAVE_VERSION` 7.

**F2. Fresh and old ice.** `icy` splits into `icy` (young, smooth, by surface age) and `cratered-ice` (old); or keep one surface type and let the traits carry it. The split helps 16d and the map's tints; the trait alone is cheaper. **Proposal:** the split, as surface type is what the map, the browser and the inspector show first.

**F3. A character line.** One sentence per body from its surface, air, traits and history ("A cold moon of dirty, ancient ice, never warmed enough to separate"), in the browser and the inspector. Text, in `content/` or the UI's history text; nothing stored.

**For play.** Who sees what: traits known from orbit (colour, craters, haze, seasons) show in the inspector at once; traits about the interior (`layered`, `undifferentiated`) and life's resets follow S15-27's rule for hidden facts and wait for sprint 20's surveys (the inspector shows them with the developer setting).

### G1. Methane air as a deposit

With A3 making methane air, a `methane-air` rule like `nitrogen-air` (decision 656): certain above a threshold, sized from the column. Oxygen and giants' air stay out (gameplay-ideas).

---

## The look in the middle

With A, B, D, F and G built: open the systems that showed the problems (seed-1 Kiliakas's moons, seed-957, seed-193, seed-72, seed-8) and a fresh sample, with `npm run systems` counting surfaces and traits. Measure: the share of moons that are "icy, airless, no ocean, quiet" (from 68% today; a target is for us to choose, perhaps under 40%), how many Titans, Europas, Ios and Callistos per hundred giants. The second half's details may change after it.

---

## Part 2 (second half): branching events and life

### C1. Giant impacts that strip or melt a planet

**What.** Late in formation, bodies of planetary size collide. Results range from merging (Earth and the Moon's origin) to stripping a mantle away (Mercury's large core), to a hemisphere melted or buried (Mars's two hemispheres), to a planet knocked over (Uranus's tilt).

**Sources.** Canup and Asphaug 2001 (Nature 412, 708), the Moon; Benz, Slattery and Cameron 1988 (Icarus 74, 516) and Asphaug and Reufer 2014 (Nature Geoscience 7, 564), Mercury; Marinova, Aharonson and Asphaug 2008 (Nature 453, 1216) and Andrews-Hanna, Zuber and Banerdt 2008 (Nature 453, 1212), Mars's Borealis basin; Slattery, Benz and Cameron 1992 (Icarus 99, 167), Uranus.

**Modelling here.** Stage 5 already makes giant-impact moons and large impacts. Add outcomes to the giant impact, drawn by the impactor's size and speed: a stripped mantle (iron share up, radius down: a Mercury), a hemispheric basin (a `hemispheres` trait, a thinner crust on one side), a new tilt. Each is logged, and read by deposits (a stripped planet: metal core in reach, little rock).

**For play.** Iron worlds rich in metal near the surface; visible two-faced planets for 16d.

### C2. Snowball episodes

**What.** Ice reflects sunlight, so a cooling climate can run away into global ice (the ice-albedo feedback), and only volcanic carbon dioxide piling up over millions of years warms it out. Earth did so at least twice, 720 to 635 million years ago and about 2.4 billion. Life survived, but the episodes bracket the rise of complex life.

**Sources.** Budyko 1969 (Tellus 21, 611) and Sellers 1969, the feedback; Kirschvink 1992, in The Proterozoic Biosphere; Hoffman et al. 1998 (Science 281, 1342); Hoffman and Schrag 2002 (Terra Nova 14, 129); Pierrehumbert et al. 2011 (Annu. Rev. Earth Planet. Sci. 39, 417).

**Modelling here.** Stage 6's temperature already has the ice albedo, through water cover. A snowball is a state: the climate tips to ice when it cools past a limit (a drop in CO₂ from weathering, a dimmer star early on), stays until volcanic CO₂ reaches the level that melts it, then flips back (both thresholds logged). Plates are needed to drive weathering down; volcanism to escape. A body without volcanoes stays frozen. Feeds E1 (a reset), `snowball-past`, and banded iron or cap carbonates as a later deposit idea.

### C3. A magnetic field dying, and the air going with it

**What.** Mars's field stopped about 4.1 billion years ago; its air was later lost. Whether a field protects air is now doubted: Venus and Mars, without fields, lose air at rates like Earth's, and a field also gathers energy from the solar wind into the polar regions.

**Sources.** Acuña et al. 1999 (Science 284, 790), Mars's ancient field; Stevenson 2003 (Earth Planet. Sci. Lett. 208, 1), planetary fields; Gunell et al. 2018 (A&A 614, L3), why a field doesn't protect air; Driscoll and Barnes 2015 (Astrobiology 15, 739), fields of tidally heated planets.

**Modelling here.** A field from heat and a liquid iron core (melted, big enough, cooling fast enough), lasting while heat stays above a threshold; a `dead-dynamo` trait. **Proposal:** the field as state and trait, used by milestone 3's radiation, but without changing air loss, given that the science doesn't support it (the shoreline already loses Mars's air).

### C4. A chaotic axial tilt

**What.** A planet's tilt is stable if nothing resonates with its precession; Mars's swings between 0 and about 60° over millions of years, Earth's is held by the Moon. A big tilt changes where ice gathers, and the seasons.

**Sources.** Laskar and Robutel 1993 (Nature 361, 608); Laskar, Joutel and Robutel 1993 (Nature 361, 615), the Moon's role; Laskar et al. 2004 (Icarus 170, 343), Mars.

**Modelling here.** Without moons and with neighbours (the resonances aren't computed), a chance of a `chaotic-tilt` trait; the conversion's tilt then drawn wide. Polar and ground ice (stage 6's rolls) read it. Low cost, mostly description.

### C5. The end of plate tectonics

**What.** Plates need water, heat and a strong enough lithosphere; as heat falls or water goes, a planet may stop into a stagnant lid (perhaps what happened to Venus, whose surface is about 500 million years old everywhere, possibly from one overturn).

**Sources.** O'Rourke and Korenaga 2012 (Icarus 221, 1043); Strom, Schaber and Dawson 1994 (JGR 99, 10899), Venus's surface; Turcotte 1993 (JGR 98, 17061), episodic overturn.

**Modelling here.** `plates-stopped` exists, on water and heat. Add an optional catastrophic overturn on a stagnant planet with enough heat (resets surface age, A5, and logs it), a Venus.

### E1. Climate change as an extinction event (the user's idea)

**What.** Life today ends only when its sea does. The user's rule: liquid water stays the only condition for life, but an extreme change in conditions resets complex life. Freezing over (C2), or a change of about 50 K, ends oxygen-making life and leaves simple life; complex life needs about another billion years to come back. Earth's great extinctions follow sharp changes in climate, and the "Gaian bottleneck" idea is that early life which can't keep its climate steady dies out.

**Sources.** Raup and Sepkoski 1982 (Science 215, 1501); Chopra and Lineweaver 2016 (Astrobiology 16, 7), the Gaian bottleneck; Knoll 2003, Life on a Young Planet; Lyons, Reinhard and Planavsky 2014 (Nature 506, 307), how oxygen rose on Earth.

**Modelling here** (the picks agreed in the discussion):

- A change counts if it happens within about 300 Myr. Late steps are up to 2 billion years long, so the temperature is interpolated within a step (linear in log time, as the steps are), and the window's change measured on that.
- A reset sets `life` from `oxygen-making` to `simple`, logs `life-reset`, and starts a new 1-billion-year clock for oxygen-making life (one roll again, as `oxygen-life`). More than one reset may happen.
- Oxygen fades from the air over about 100 Myr when nothing makes it (oxidising water, already set, stays).
- A snowball (C2) always counts; a boiled sea already ends all life.
- The dead leave rich phosphate and organic-rich rock: a deposit change, decided after the look.

Then the life odds (decision 649) are checked again: resets make oxygen-making life rarer.

### E2. Life that shapes air, climate and surfaces

**What.** Before oxygen, Earth's life made methane (methanogens), which warmed the young planet under a fainter Sun; oxygen then ended that warming and may have set off the first snowball. Life speeds weathering (more CO₂ drawn down), builds reefs and limestone, and darkens or brightens a surface.

**Sources.** Kharecha, Kasting and Siefert 2005 (Geobiology 3, 53), the Archean methane biosphere; Lovelock and Margulis 1974 (Tellus 26, 2), Gaia; Schwieterman et al. 2018 (Astrobiology 18, 663), biosignature gases; Catling, Zahnle and McKay 2001 (Science 293, 839), hydrogen escape and oxidation.

**Modelling here.** Simple life adds methane to the air (warming, with a short lifetime), and oxygen-making life removes it (a cooling step, which can trigger C2 and E1: a feedback of its own). Life raises the weathering rate (CO₂ down, cooler). Each is a few lines in existing processes; the risk is tuning, and the look will tell.

### E3. Phosphate from living seas (the user's idea)

A deep ocean world with life has no rock in reach and so no phosphate today; plankton gather what is dissolved, about 1% phosphorus by dry mass, lean grade. **Modelling here:** a `biomass-phosphate` deposit on worlds with surface life and no land, lean, the hidden number scaled by the star's phosphorus and the world's weathering (a world without land is starved of it), setting `ocean`. Harvesting and renewal are milestone 3's.

### E4. Life under ice, revisited

The inspector shows life under ice for now (S16b-67) where sprint 20 meant a survey to reveal it. **Proposal:** decide in sprint 20, which builds surveys; nothing in 16c.

---

## Questions for the user, and the answers so far

1. **Resonant chains:** about half of gas giants, fewer ice giants; chains sometimes break (a Ganymede, heated once). _Agreed._
2. **Hidden facts:** none in 16c. Everything the generator knows is shown; hiding facts until surveyed waits for a later sprint (17 or 20). So `layered` and the rest are plain traits. _Agreed._
3. **Fresh and old ice:** a new surface type or a trait only. _Answered: a new surface type, `cratered-ice`, as the surface type picks the map's look; traits for the rest._
4. **Mass and radius changing** when a body loses its ice: during the history, the user's preference. _Answered: during the history, for icy bodies losing ice (and in the second half, stripped mantles), through `bulkOf`._
5. **The look's target:** icy, airless, oceanless and quiet moons from 68% to under about 40%. _Agreed._
6. **Magnetic fields:** state and trait only, without changing air loss. _Agreed._
7. **E2, life shaping the climate:** left until after the look. _Agreed._
8. **Processes caught in the act** (the user's idea): a body found today in the middle of a short process (a snowball, an overturn, a thaw, an ocean boiling away), with the chance of it being its duration over the time it could have started in. _Answered: dated episodes, duty-cycle draws and rate-based processes (S16c-7 in the plan)._
9. **The range of ages** (1 to 10 Gyr today, capped at 90% of the star's life): whether to allow younger systems. _Answered: a minimum of 0.3 Gyr, decided at the look._
