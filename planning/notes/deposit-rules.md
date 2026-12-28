# Deposit rules

**Status:** the working basis for the generator. Platinum, uranium, the two grades and living worlds are decided (616 to 620). The other rules can change as the generator is built, and every ~ number is there to be tuned.

**As built (sprint 16):** the rules are typed tables in `src/generation/systems/evolution/deposits/rules/` (`ices.ts`, `rock.ts`, `history.ts`), one row per row of the tables below, with the values chosen in [sprint-16.md](../sprint-16.md) ("The rules, as tables" and "As built"). They differ from this note in a few places: hot-water sulfides are lean only; layered platinum needs an evolved crust (plates ever, with volcanism) as well as a slowly frozen magma ocean; carbonaceous rock also forms on an icy small body that melted only partly; salts from dried seas also form on a still-wet world whose seas leave land; and metal asteroids are more common (decision 648). Since sprint 16b, nitrogen is listed wherever a body's air holds enough of it, rocky or icy (S16b-60, S16b-64).

Which histories should produce which deposits, for the system generator (stage 6 in [architecture.md](../../docs/architecture.md)). The materials are listed in [raw-materials.md](raw-materials.md).

**How far to trust this.** The evidence comes from searches made in December 2026. The hosts of most papers were blocked, so the figures come from search extracts and abstracts, not from reading the papers. Three kinds of statement are kept apart:

- **Found:** a linked source supports it.
- **Inferred:** a step from the evidence, not something a source says.
- **~ numbers:** odds and grades chosen for the game. No source gives odds for deposits on other worlds.

**Since sprint 16c's step 14** (S16c-35, S16c-40) nothing here is a chance: a deposit is always there where its condition holds. The shares in the tables ("~ 40%") are now the median of a hidden rarity, how much of the setting holds the ore. Conditions were tightened where the chance had done the filtering, and light-metal grades and impact deposits were added: see "Step 14" in [sprint-16c.md](../sprint-16c.md).

**Since step 14c, the body's own rock decides rich or lean.** Geology multiplies what the rock starts with, so a rich sulfide, uranium or phosphate ore's concentration is drawn in its rich range and multiplied by the body's share of the element. It is rich only if the result is still in the rich range, else lean. The share is measured against rock: the star's ratio over its metals, times the body's own scatter, so the Sun's mix is 1. The same share decides what "sulfur-rich" and "phosphorus-rich" mean below.

## What the research changed

1. **Platinum is in the iron asteroids.** Many iron meteorites match the best mines on Earth, so a broken core is a platinum source, not only a trace by-product.
2. **Rich uranium needs oxidising water.** Bodies without it have only lean uranium, locked in with rare earths.
3. **Lean and rich rare earths are different things.** A frozen magma ocean leaves a huge but lean layer. Rich ore needs long-lived volcanism with carbon dioxide in the melt.
4. **Nitrogen can be scarce in the outer system.** Ammonia is about 1% of comet ice, not a major ingredient.
5. **Phosphate has more sources than dried lakes.** On Earth the great sedimentary beds depend on life. Without it, look to volcanic rock, brines and the oceans under icy crusts.
6. **Copper is the least certain metal.** Earth's main copper ores mostly need plate tectonics. Elsewhere it depends on hot water around volcanoes and impacts.

## What the generator must track

The rules need these values, most of them already in the proposed body state (see "how the rules are written" in [gameplay-ideas.md](../../docs/gameplay-ideas.md#system-generation)).

| Value | Belongs to | Used for |
| --- | --- | --- |
| Early radioactive heat (aluminium-26) | The system | How small a body can be and still melt |
| Formation distance, against the ice lines | Body | Which ices it started with |
| Formation time | Body | Early bodies melt, late ones stay primitive |
| Melting: none, partial, full | Body | Core, crust, leftover melt |
| Volcanic lifetime | Body | Sulfides, rare earths, platinum |
| Surface water: duration, and whether it dried up | Body | Salts, phosphate, uranium |
| Underground or under-ice water | Body | Hot-water ores, brines |
| Oxidising water: yes or no | Body | Uranium |
| Life: none, simple, oxygen-making, complex or sentient | Body | Uranium, phosphate |
| Plate tectonics: yes or no | Body | Copper |
| Large impacts, with size and date | Body | Exposed cores, impact ores |

## Setting the scene

**Ice lines.** Models of a disk like the Sun's put water ice beyond about 2.5 to 3.2 AU, ammonia beyond 9.5 to 12 and carbon dioxide beyond 10.5 to 17 (two models quoted in a search that returned [this](https://arxiv.org/pdf/2302.08317) and [this review](https://arxiv.org/pdf/2212.14529); which figure is whose needs checking, and the distances depend heavily on the model). Methane and carbon monoxide freeze much further out: [100 to 150 AU in one model](https://arxiv.org/pdf/1510.03556) of a young, larger disk.

- _Rule:_ set the lines by temperature, so that they scale with the star. A body gets the ices whose lines lie inside its formation distance, plus ~ 10% of the next one out, for mixing.
- _Inferred:_ methane on nearer moons, such as Titan's, was trapped in other ice or made later. Allow it on large icy bodies inside the methane line.

**Melting.** Small bodies melt only through early radioactive heat. At the Sun's level, bodies above about 10 km in radius formed iron cores; at 0.38 of it, only those above about 50 km ([source](https://arxiv.org/pdf/2206.09675)). Another model has complete melting for bodies that formed within about 2 million years and are larger than about 100 km ([source](https://www.arxiv.org/pdf/1101.4165)).

- _Rule:_ roll the early heat once per system. High heat gives many broken cores and few carbonaceous bodies; low heat gives the reverse. This one number makes systems feel different.

**Volcanic lifetime.** Most volcanic outgassing on planets without plate tectonics happens in the first 4.5 billion years, and is most efficient at about 2 to 3 Earth masses ([source](https://arxiv.org/pdf/1802.09264)). Models disagree about heavier planets ([source](https://meetingorganizer.copernicus.org/EGU24/EGU24-13059.html)).

- _Rule:_ lifetime rises with mass up to about 3 Earth masses, then levels off. Tidal heating extends it for close moons.

**Life.** The generator can create living worlds (decision 619). Life matters here for what it does to rock and air. On Earth, oxygen built up only about [2.4 to 2.2 billion years ago](https://par.nsf.gov/servlets/purl/10639302), some two billion years after the planet formed.

| Step | Condition | Effect | Basis |
| --- | --- | --- | --- |
| Simple life | Surface ocean lasting over ~ 1 billion years | ~ 20% | Game choice: nobody knows the real odds |
| Life under ice | Ocean under ice, touching a rocky core, lasting over ~ 1 billion years | ~ 5%: hidden, no effect on the air or on deposits | Game choice |
| Oxygen-making life | Simple life on the surface, and an ocean lasting ~ 2 billion years more | ~ 50%: oxygen in the air, oxidising water | Inferred, from Earth alone |
| Life dies out | The ocean boils away, freezes through or is lost | Always, on the surface; its deposits stay | Inferred |

A dead world can therefore hold the ores of a living past.

Living worlds are **rare**: about 1 system in 20 should have life on a surface (decision 620). Tune the odds above until many generated systems average that; never force life into a system to reach it. Life under ice is counted separately, and its odds are a placeholder.

**Note (sprint 16, decision 644):** the user dropped the 1-in-20 target. Life stays where the rules put it: over a thousand systems, surface life in about 11% today and 12% ever, life under ice in 4.6%. No odds were tuned for it. Life's abundance and the rules behind it are open question 13 in [decisions.md](../../docs/decisions.md#open-questions). **Then, at the checkpoint (decision 649):** each life roll is 50% (simple life was ~20%, life under ice ~5%), on the thesis that life is near-inevitable given the right circumstances: surface life in about 25% of systems today, 28% ever, life under ice in 36%. **Since sprint 16c** life has no odds (S16c-34, S16c-30): simple life after 0.5 billion years of seas, oxygen-making life 1 billion later, complex life 1 billion after that, and sentient life 0.5 billion after that; an extinction only starts the clock to the next stage again. Any stage from oxygen-making on makes the oxygen and the phosphate below.

## The rules

Odds are for a body that meets the condition. **Lean** and **rich** are the two grades (decision 618): lean needs far more digging and power for the same product. Each deposit also has a hidden exact number behind its grade, which surveys narrow down.

### Ices and gases

| Material | Condition | Effect | Basis |
| --- | --- | --- | --- |
| Water ice | Formed beyond the water line | Always, bulk | Found |
| Water ice | Rocky, airless, small axial tilt | ~ 60%: polar craters | Inferred, from the Moon and Mercury |
| Water ice | Rocky, once wet, now cold | ~ 80%: under the soil | Inferred, from Mars |
| Carbon dioxide | Rocky, volcanic, keeps an atmosphere | Always, as air; ice at cold poles | Inferred |
| Methane | Large icy body, or formed beyond the methane line | ~ 70% | Inferred |
| Ammonia | Formed beyond the ammonia line | Always, lean: ~ 1% of the ice | Found |
| Ammonia | As above, with an ocean that has nearly frozen | ~ 40%: richer, in the last brine | Inferred |
| Nitrogen | Keeps an atmosphere with at least ~ 0.1 bar of nitrogen, rocky or icy | Always, as air (sprint 16b) | Found for Titan, Earth and Venus |
| Nitrogen | Large, very cold body | ~ 60%: surface ice | Found for Triton and Pluto |

**Ammonia and nitrogen.** Ammonia is about [0.67% of the water](https://arxiv.org/pdf/1911.13005) in comet 67P, by number of molecules, and about 1.5% in Halley. At those levels a tonne of nitrogen takes roughly 90 to 190 tonnes of ice. More may be held in ammonium salts, which that paper detects but whose total is uncertain. Titan's nitrogen [probably began as ammonia](https://www.nature.com/ngeo/journal/v4/n6/pdf/ngeo1147.pdf); Triton and Pluto may have received nitrogen directly.

**Nitrogen in the air** (sprint 16b). Earth holds 0.78 bar, and Venus 3.2 bar in 93, more in all than Earth. Volcanoes give it out with the carbon dioxide, about a hundredth as much, so where the air is mostly carbon dioxide it is a small share of a huge column. The rule goes by nitrogen's own pressure, not the air's, and is certain, as carbon dioxide's is: the air is a fact. Icy bodies once needed 0.5 bar of any air and passed at 50%; the air is now theirs for certain too, since the generator works out which of them have any. Mars, with 0.0002 bar, has none worth listing.

So the best nitrogen is in thick atmospheres and on very cold large bodies. Elsewhere it is a slow by-product of propellant ice.

### Rock and metal

| Material | Condition | Effect | Basis |
| --- | --- | --- | --- |
| Silicate rock | Any rocky surface | Always | Found |
| Carbonaceous rock | Small, formed late, beyond or near the water line, never melted | Always | Inferred |
| Iron-nickel | Melted small body, broken open by an impact | Always, bulk | Found |
| Iron-nickel | Unmelted stony body | Lean: metal grains | Inferred |
| Light-metal ore | Full magma ocean, on a small or medium body | ~ 80%: aluminium-rich crust | Found for the Moon |
| Light-metal ore | As above, with later lava plains | ~ 40%: titanium-rich lava | Found for the Moon |

**Carbonaceous rock** holds roughly 3 to 14% water in the [CM meteorites](https://Www.wikipedia.org/wiki/CM_chondrite) and more in the CI group, though measurements vary by a factor of two. Samples of Bennu hold [about 4.5% carbon and up to 0.25% nitrogen](https://link.springer.com/article/10.1038/s41550-024-02472-9). The yields used (10% water, 3% carbon) fit.

**Light metals.** Lunar highland soils are 17 to 29% aluminium oxide ([source](https://corpora.tika.apache.org/base/docs/govdocs1/457/457989.html)), which is 9 to 15% aluminium. Mare lavas hold up to about [12.6% titanium oxide](https://science.nasa.gov/wp-content/uploads/2023/05/NuggetLROMapTiO220180223.pdf), or 7.6% titanium. The first draft's 20% is about the limit for a pure aluminium-rich rock, so the yield is now ~ 12%.

### Concentrated by a body's history

| Material | Condition | Effect | Basis |
| --- | --- | --- | --- |
| Sulfide ore, nickel-rich | Hot, fluid lavas crossing sulfur-rich rock | ~ 40% | Found, as a proposal for Mars |
| Sulfide ore, copper-bearing | Volcanism together with water, on or under the surface | ~ 40% | Partly found: see below |
| Sulfide ore, copper-rich | Plate tectonics and water | ~ 80% | Found for Earth |
| Sulfide ore | Impact crater over ~ 100 km, on a rocky body with a crust | ~ 15%: impact melt and hot water | Found for one crater on Earth |
| Platinum-group ore | Any iron-nickel body | ~ 50% rich, otherwise lean | Found in meteorites |
| Platinum-group ore | Very large, slowly cooled magma body in the crust | ~ 10% rich | Found for Earth |
| Rare-earth ore, lean | Full magma ocean, slowly frozen | ~ 60%, very large | Found for the Moon |
| Rare-earth ore, rich | Volcanic lifetime over ~ 2 billion years, with carbon dioxide in the melt | ~ 20% | Found for Earth, inferred elsewhere |
| Uranium ore, lean | Wherever there is rare-earth ore | Always, as a by-product | Found for the Moon |
| Uranium ore, rich | Lean uranium or evolved crust, then long-lasting oxidising water: with oxygen-making life, or ~ 10% of wet planets without it | ~ 30% | Found for Earth, inferred elsewhere |
| Phosphate, lean | Volcanic crust on a phosphorus-rich body | ~ 50% | Found for Mars |
| Phosphate, rich | With rich rare-earth ore | ~ 60% | Found for Earth |
| Phosphate, in brine | Ocean under ice, touching a rocky core | ~ 70%, very lean | Found for Enceladus |
| Phosphate, rich | Shallow seas with life, now or in the past | ~ 90% | Found for Earth |
| Salts | Seas or lakes that dried up | ~ 80% | Found for Mars |
| Salts | Ocean under ice, or a small body once warm and wet inside | ~ 60% | Found for Enceladus and Bennu |

**Sulfides and copper.** Two studies argue that Martian lavas could have made nickel sulfide ore, as ancient hot lavas did on Earth ([one](https://agu.confex.com/agu/fm14/webprogram/Paper8423.html), [two](https://ntrs.nasa.gov/citations/20210000945)). The second also expects hot-water ores around volcanoes, naming iron, zinc and lead; that copper would join them is inferred from the same ores on Earth. Earth's big copper ores come from [wet, oxidised magmas](https://www.nature.com/articles/ngeo2966), mostly above subduction zones.

**Impacts.** The Sudbury crater holds world-class [nickel, copper and platinum ore](https://doi.org/10.1038/nature02577). On early Mars, craters of 30, 100 and 180 km would have kept water hot for about 67 000, 290 000 and 380 000 years (Abramov and Kring, 2005, "Impact-induced hydrothermal activity on early Mars"; seen only as an extract). That gives time for ore, but one good example is not a rate.

**Platinum group.** In one class of iron meteorites, half have over [7 parts per million](https://arxiv.org/pdf/1312.4450), which that study compares with the best mines on Earth. It estimates the total from iridium alone. South Africa's reefs run at roughly 3 to 10. The yield of 5 g per tonne fits both.

**Rare earths.** Rich carbonatite ores hold about [4%](https://cris.brighton.ac.uk/ws/files/406833/geoscience%20frontiers%20REE%20smith%20et%20al.pdf) to [8%](https://www.ielf.tu-clausthal.de/fileadmin/IELF/images/Lagerst%C3%A4tten/pdf/Lehmann_2014_on_REEs.pdf). They [come from the mantle](https://pubs.usgs.gov/publication/sir20105070J) and are found on ocean islands as well as continents, so plate tectonics isn't clearly needed. The Moon's last melt held about 0.12%, some 30 to 70 times less, and [no lunar ore has been shown](https://arxiv.org/pdf/1410.6865).

**Uranium.** The USGS knows of [no uranium ore older than about 2.8 billion years](https://www.usgs.gov/publications/geology-and-concepts-genesis-important-types-uranium-deposits), and ties its history to the rise of oxygen. Water carries uranium only when oxidising, and drops it where it meets something that isn't. The Moon's richest region shows only about 2 parts per million from orbit. Oxidising water needn't mean life: manganese in Gale crater points to [strongly oxidising water on early Mars](https://pubs.usgs.gov/publication/70275619), though whether the air held oxygen is debated.

**Phosphate.** Mars's mantle may hold [about ten times](https://meetingorganizer.copernicus.org/EPSC2020/EPSC2020-464.html) Earth's phosphorus, and some of its rocks reach 5% phosphorus oxide. Earth's sedimentary beds (18% and up) form [where upwelling feeds plankton](https://www.deq.nc.gov/about/divisions/energy-mineral-and-land-resources/nc-geological-survey/mineral-resources/north-carolina-phosphate). Igneous ores run at [5 to 15%](https://link.springer.com/article/10.1007/s00126-020-01010-7), and weathered carbonatite at over 20%. Enceladus's ocean has at least 100 times the phosphate of Earth's ([source](https://pmc.ncbi.nlm.nih.gov/articles/PMC10266972)), but that is still under 0.7 kg of phosphorus per tonne of water.

The first draft's 15% phosphorus would need ore at 34% phosphorus oxide, better than any of these. The yields are now ~ 10% for rich ore and ~ 3% for lean.

**Salts.** Mars has [about 640 chloride deposits](https://en.wikipedia.com/wiki/Chloride-bearing_deposits_on_Mars), many in old lake basins. Bennu's samples hold [a sequence of salts from a dried brine](https://pmc.ncbi.nlm.nih.gov/articles/PMC11779627/), including phosphates and potassium chloride, so a small body can carry them too.

## Clues for the survey

| Clue, seen from orbit or a flyby | Suggests |
| --- | --- |
| Dense small body, metallic surface | Iron-nickel, perhaps platinum |
| Pale, ancient, light crust | Light metals; lean rare earths nearby |
| Raised natural radioactivity | Rare earths, with uranium |
| Rust or manganese in old lake beds, near such a region | Rich uranium |
| Salt flats | Salts; a former sea |
| Oxygen in the air, seen on arrival | Oxygen-making life; rich phosphate, and perhaps rich uranium |
| Long-lived volcanoes of unusual chemistry | Rich rare earths and phosphate |
| Hot-water minerals around volcanoes or large craters | Sulfides, perhaps copper |
| Geysers through ice | Brine: salts, phosphate, ammonia; sampling one can reveal life |

## A test against the solar system

Run on our own system's history, the rules should give roughly this. These are expectations to test the generator with, not known deposits.

| Body | Should have | Should not have |
| --- | --- | --- |
| Moon | Light metals, lean rare earths with lean uranium, polar ice | Rich uranium, salts |
| Earth | A living world with oxygen; rich phosphate, uranium, copper and rare earths; salts; nitrogen | Exposed iron-nickel |
| Mars | Salts, lean phosphate, under-soil ice, perhaps nickel sulfides | Copper-rich sulfides, light-metal crust |
| Metallic asteroids | Iron-nickel, often platinum | Volatiles |
| Carbonaceous asteroids | Carbonaceous rock, sometimes salts | Any rich metal ore |
| Enceladus | Water, salts, very lean phosphate | Metal ores within reach |
| Titan | Nitrogen, methane, water | Metal ores within reach |
| Triton, Pluto | Nitrogen ice, methane, water | Metal ores within reach |

## What this means for play

- **Uranium becomes a real find.** It takes a leftover melt and then oxidising water, in that order. Many systems will have only the lean by-product.
- **Asteroids are worth more.** Iron and platinum come from the same place, with no landing on a large body.
- **No single body has everything.** Icy bodies hide their metals under the ice, and metal-rich ones are dry.
- **Mars-like planets are the most varied,** which gives surveys a natural prize.
- **Life matters to mining,** through phosphate and oxygen. A living world is the best place for both phosphate and uranium, but never the only route to either.

## Still unverified

- The papers themselves: most were seen only as extracts. Reading them needs `arxiv.org`, `pubs.usgs.gov` and the journals allowed in this environment's network settings.
- **Checked in sprint 16c's step 15:** which figures behind the generator's rules hold is in the table of "Step 14" in [sprint-16c.md](../sprint-16c.md). Not confirmed: Sudbury's average grade, the size of the Moon's rare-earth province, the share of slow impacts on the Moon, and the age of Athabasca's ores. The Moon's last melt held about 5 g of uranium a tonne, its richest samples 10 to 20 ([Crawford 2015](https://arxiv.org/abs/1410.6865)), so lean ore starts there.
- Copper in hot-water ores on planets without plate tectonics: no source was found.
- Carbonatites, and so rich rare earths, beyond Earth: no evidence was found either way for Mars.
- The rarities (the old odds): no source gives them.
