# More bands, and heat through air: a study

Sprint 16e's step 15, 2 January 2027. On paper: no code was changed. What was asked is in [sprint-16e.md](../sprint-16e.md) and [16e-questions.md](16e-questions.md). Sources are in [the bibliography](../../docs/bibliography.md). **Measured** figures were measured here or come from data opened here; **estimated** ones are marked.

## 1. Summary and recommendation

- **The bands that help play most are in the near infrared**, not the four first thought of. 1.25, 1.5, 2.2 and 2.3 µm tell ice, salts, clays and carbonates apart, which red, green and blue show as much the same pale ground. They need one new sensor, and most telescopes already pass that light.
- **889 nm and i′ are worth having on today's CCD:** high clouds on giants, plants and rust. z′ adds dark lavas' iron minerals and u′ sulfur. Once one is built, each of the others costs a column of reflectances.
- **Don't store pictures of each band. Store what the ground is,** and paint a band when it is asked for. That is half again as much disk, however many bands there are; eight stored bands would double it.
- **In heat, two faults are large and cheap to mend:** giants have no belts, and a smog world like Titan shines some hundreds of times too faintly near 9 µm.
- **Carbon dioxide matters more than water vapour.** Water takes 6 K off the Earth's tropics. On the living worlds tried, with 0.7 to 9 bar of carbon dioxide, the camera hardly sees the ground: seed `usa`'s Edo V would read about 254 K, where we show its 289 K ground.

| Order | Build | Work (*estimated*; a step is one like 16e's) | Waits for |
| --- | --- | --- | --- |
| 1 | Giants' belts and smog's own warmth, in heat | Half a step | Nothing |
| 2 | What the ground is, kept on disk; i′, z′, u′ and 889 nm | Two steps, the second mostly looking up reflectances | Nothing |
| 3 | An infrared camera: 1.25, 1.5, 2.2 and 2.3 µm | One step | 2 |
| 4 | Water vapour, carbon dioxide and dust in heat, with the air's own temperature | One step | 16f's climate |
| 5 | Weather in heat: how high each cloud stands | Half a step | 4 |
| May be left | Separate filters within heat (section 4); spectra; frost by season | | Sprint 19 or later |

## 2. Bands in reflected light

Reflectance, 0 to 1, averaged over each band. Ground is from samples in the USGS library, giants and Titan from Karkoschka's whole-disc spectra of 1995. One sample each: read the pattern, not the second figure.

| | Blue | Red | u′ 355 nm | i′ 763 | z′ 913 | 1.25 µm | 1.5 | 2.2 | 2.3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fresh basalt | 0.08 | 0.11 | 0.06 | 0.11 | 0.11 | 0.12 | 0.11 | 0.10 | 0.09 |
| Pyroxene (hypersthene) | 0.14 | 0.19 | 0.07 | 0.15 | **0.04** | 0.22 | 0.13 | 0.12 | 0.16 |
| Olivine | 0.24 | 0.37 | 0.13 | 0.30 | 0.17 | **0.14** | 0.36 | 0.64 | 0.65 |
| Sand with 2% hematite | 0.24 | 0.58 | 0.26 | 0.70 | 0.69 | 0.91 | 0.92 | 0.91 | 0.92 |
| Clay (kaolinite) | 0.66 | 0.75 | 0.47 | 0.75 | 0.75 | 0.75 | 0.76 | **0.32** | 0.33 |
| Carbonate (calcite) | 0.89 | 0.92 | 0.83 | 0.93 | 0.93 | 0.93 | 0.93 | 0.89 | **0.73** |
| Gypsum | 0.90 | 0.92 | 0.87 | 0.93 | 0.91 | 0.79 | **0.45** | **0.28** | 0.32 |
| Rock salt | 0.78 | 0.83 | 0.73 | 0.84 | 0.86 | 0.88 | 0.87 | 0.89 | 0.88 |
| Sulfur | 0.40 | 0.82 | **0.04** | 0.83 | 0.82 | 0.80 | 0.79 | 0.79 | 0.80 |
| Melting snow | 0.83 | 0.82 | 0.81 | 0.79 | 0.70 | 0.26 | **0.01** | 0.01 | 0.01 |
| Grass | 0.04 | 0.05 | 0.02 | **0.45** | **0.70** | 0.58 | 0.18 | 0.16 | 0.12 |

| | Blue | Red | u′ | i′ | z′ | 889 nm |
| --- | --- | --- | --- | --- | --- | --- |
| Jupiter | 0.45 | 0.53 | 0.31 | 0.45 | 0.30 | **0.053** |
| Saturn | 0.35 | 0.55 | 0.20 | 0.51 | 0.37 | **0.076** |
| Uranus | 0.58 | 0.34 | 0.53 | 0.16 | 0.07 | **0.016** |
| Neptune | 0.57 | 0.26 | 0.58 | 0.11 | 0.05 | **0.017** |
| Titan | 0.13 | 0.27 | 0.07 | 0.25 | 0.17 | **0.092** |

**What each would be for**

| Band | Shows | Tells for play | Worth |
| --- | --- | --- | --- |
| **i′** | Plants nine times as bright as in red; rust; Uranus and Neptune darker | Life on land; iron that met oxygen or water | High |
| **889 nm** | Gas under methane goes dark, and high haze, storms and polar hoods stand out | How high a giant's clouds are; methane | High on giants, no better than z′ on ground |
| **z′** | Dark bands of pyroxene, which basalt has | Fresh lava from old crust | Middling |
| **u′** | Sulfur black; finest detail (1.8 times sharper than red). Sulfur dioxide frost goes dark only below 0.32 µm, so u′ misses it | Sulfur beside volcanoes | Low to middling |
| **1.5 µm** against 1.25 | Water ice and snow go black where clouds and salt don't; coarse ice most | Propellant | **Highest** |
| **2.2 and 2.3 µm** against 1.25 | Clay, gypsum and carbonate dip, rock salt doesn't | Dried seas, long wet ground, salts | **High** |

- **Ore itself mostly doesn't show.** Copper sulfide is 0.02 to 0.05 at every band, and a lean ore is a small share of its rock. Rare earths have sharp lines that take a spectrum. Bands show the *setting* (sulfur, salt flats, sea beds, pale crust), which is how our deposits are clued already.
- **Titanium in lava** is mapped on the Moon from 415 against 750 nm, near our blue and i′.
- **Lava** shines by itself, far more at 2.2 µm than in red: `thermalRadiance` gives it.
- **Clouds and air.** From memory: cloud stays brighter than snow at 1.5 µm; blue haze all but goes from i′ on; and wet or carbon dioxide air takes some of 1.5, 2.2 and 2.3, so ground there needs the gases of section 4.

**What ground and gas must be known by**

- *Ground:* each of the 27 units needs its clean and dark ends at each band, as `PALETTE` has for three, and the world-wide tints (rust, wear, dirt, tholins) the same. Some 300 numbers for eight bands (*estimated*).
- *Three units are too coarse:* `volatile-ice` is nitrogen, methane or carbon dioxide, which differ most in the infrared; `salt` is rock salt or gypsum; `sea-bed` is clay and carbonate together. The deposits already say which ice. The other two need a rule from the world's history.
- *Giants:* the depth of clear gas over the clouds, from `mix` and the make-up's `methane`, with Karkoschka's absorption.

**Measured spectra, and their terms**

| Source | Holds | Terms, as found |
| --- | --- | --- |
| USGS library, version 7 | Minerals, soils, plants, water, ice, 0.2 to 200 µm | Public domain (CC0), by a search extract: **first choice** |
| Karkoschka 1998, by NASA's archive | Giants, Titan and methane's absorption, 300 to 1,050 nm | In a public archive; none stated in its guide |
| SSHADE | Ices: nitrogen, methane, carbon dioxide | Free, if it and the data set are cited |
| ECOSTRESS (JPL) | 3,400 spectra, to 15.4 µm | "All rights reserved", with a credit: to check before use |
| RELAB (Brown) | Meteorites, lunar and Mars-like rock | Not for commercial products, by a search extract. Avoid without leave |
| HITRAN 2024 | Gases, line by line | Free; asks to be cited. No licence found. We would ship only averages made from it |

**Telescopes.** From the ranges in `telescopes.ts`: u′ passes on the 1 m, Hubble and 30 m classes only; i′, z′ and 889 nm on all. The infrared passes on all but the 100 mm refractor, though Roman's stops at 2.3 µm. It needs a sensor of its own, as silicon stops at 1 µm. At 2.2 µm a picture is 3.4 times blurrier than in red, and a warm telescope adds its own glow.

## 3. What it adds to the maps

Today a map stores colour, heat and slopes, and throws away the layers it was painted from. 30 worlds of seed-75 and seed-25 were made again at the largest size and packed by the cache's own method, in Node. An average system has 15.7 worlds; all three levels are 1.27 times the largest (from [16e-sizes.md](16e-sizes.md)).

| Measured, mean of one largest map | |
| --- | --- |
| Colour, packed | 1.60 MB (16e-sizes.md's six systems: 1.58) |
| …one channel less green / by itself | 0.4 / 0.8 MB |
| What the ground is: kind, second kind, its share, both mixtures, wear | 1.63 MB |
| To make the layers | 3.8 s, 6.3 at most |
| To paint three bands from them | 0.13 s, 0.27 at most |

| *Estimated* from those | A system | Five systems | A picture in a new band |
| --- | --- | --- | --- |
| Today | 64 MB | 320 MB | None |
| **A. Store 4 more bands** | 96 | 480 | 0.05 s to unpack |
| **A. Store 8 more** | 128 (190 if they pack like green) | 640 (960) | 0.05 s |
| **B. Store what the ground is, paint when asked** | **96** | **480** | **0.3 s, in the worker** |
| C. Store nothing, make the layers again | 64 | 320 | Up to 7 s, once a world |
| D. B, without colour, which is painted as well | 64 | 320 | 0.3 s, for the map too |

**Recommended: B.** A new band then makes no stored map out of date, and surveys can read the same layers. Filling a system takes some 5 to 10% longer (*estimated*, for packing).

- **Not in the shader itself:** kinds of ground are numbers that can't be averaged, so far or slanting ground would flicker. A band is painted as a map of one channel first, 2.8 MB of graphics memory.
- **D** is no larger than today, but touches the map's own colour.
- Wet and molten worlds also shade colour by height: one more layer for B, not measured.
- The real planets have photographs in three colours and no layers. They would need published maps, or stay without the new bands.

## 4. Heat through air

Now: clear air lets all of 8 to 12 µm through; clouds and closed skies shine at the world's effective temperature, and giants too.

**A simple model.** From what is saved: pressure, gases, temperature, seas, `oxygen`, gravity and radius.

1. *The air's own temperature:* from the ground's, falling 6.5 K a km or so to a floor near the cold of its upper air.
2. *Water vapour:* the saved steam, or else 65% of what air at that temperature holds over a world with seas.
3. *What the air stops,* from small tables made once, outside the game, from HITRAN's lines and water's continuum.
4. *For each world,* two small tables by the ground's climate and the slant: the share of the ground's light let through, and the light the air adds. A few kB, and no new maps (*estimated*).

**Tried out** in a throwaway program: 14 layers, line by line at 0.02 cm⁻¹, straight down and at 60°.

| | Ground | Water | Let through | The camera sees | At 60° | We show now |
| --- | --- | --- | --- | --- | --- | --- |
| Earth, tropics | 300 K | 4.3 g/cm² | 48% | 291 (294 at 11 µm) | 286 | 300 |
| Earth, mean | 288 | 1.8 | 74% | 283 | 280 | 288 |
| Mars, noon, its gas alone | 280 | – | 99% | 279.5 | 279.3 | 280 |
| Edo V (`usa`), 3.4 bar CO₂ | 289 | 2.0 | 13% | 254 | 248 | 289 |
| Monilla III, 1.1 bar | 290 | 2.1 | 20% | 262 | 256 | 290 |
| Shaveille V (`seed-30`), 0.7 bar | 311 | 7.9 | 7% | 277 | 269 | 311 |
| Triadu IV (`seed-4`), 8.8 bar | 304 | 5.2 | 3% | 251 | 244 | 304 |

These are between clouds.

**Checked against measurements**

| | Model | Measured |
| --- | --- | --- |
| Earth, equator, at 11 µm: how much colder than the sea | 6 K | Up to about 8 (NASA's sea temperature notes, by search extract) |
| …in cold dry air | 0.2 K | Under 1 |
| Earth's whole disc, 60 to 67% cloud | 272 to 271 K (277 to 275 without air) | 270, 8.3 to 12.5 µm, over the Pacific (Mars Global Surveyor, 1996; by search extract) |

So the method holds for the Earth to a few kelvin. The water continuum's formula is from memory, and ozone was put in by hand. For thick carbon dioxide there is nothing to check against at these pressures. Cutting lines off at 10 or 25 cm⁻¹ changed it by under 1 K.

**World by world**

- **Venus:** right already. We show 227 K; Japan's Akatsuki saw about 230 in the middle of the disc.
- **Mars:** the gas does nothing, but dust does. At a common depth of 0.15 at 9 µm (from memory) noon ground of 280 K reads 274; in a great storm, at 2, it reads 232. Our `dust` gives a depth in visible light, to be turned into one here.
- **Titan: wrong now.** We show 88 K. Spitzer's spectrum, read off its figure, gives about 134 K at 8.6 µm and 127 at 9.0: warm smog far above the cold ground. In light that is some 270 to 680 times as much. Any generated smog world shares the fault. Mend: smog shines at its own warm temperature. What holds from 9 to 12 µm wasn't found.
- **Jupiter:** we show 132 K in the middle of the disc, with no belts. Very Large Telescope scans of 2010, read off a figure:

| | Zone at the equator | North Equatorial Belt | Difference |
| --- | --- | --- | --- |
| 8.6 µm | 141 K | 148 K | 7 |
| 10.8 µm | 126 K | 130 K | 4 |

**Giants' belts need no new data on generated worlds:** the heat map's `clear` already holds, for each pixel, how much deep light gets out between high clouds. Mixing a zone's and a belt's temperature by it, 5 K apart and keeping the mean, gives belts. A belt is then about half as bright again (*estimated*). The five degrees are Jupiter's, and assumed for others. The real giants have only photographs, and need a short table of belts by latitude.

**Weather.** Cloud maps give where clouds are, not how high. All tops now have one temperature for the place, where towers in the rain belt should be near 210 K and low sea cloud near 285 (from memory). Height could follow from where air rises, which `weather.ts` knows. It needs the air's temperature first. Weather that changes isn't proposed.

**Telling gases apart.** Separate filters in the same sensor (8.6, 9.6, 10.8 and 12 µm) would show oxygen, by its ozone at 9.6, and carbon dioxide, by 10.4 against 12. Best decided with sprint 19's instruments.

## 5. What comes first, and what is later

| Needed | From | For |
| --- | --- | --- |
| One true ground temperature by place and hour, in the model | 16f | The air's temperature starts from it, and heat now works out its own |
| Frost: ground no colder than its air freezes at | 16f | Cold poles through thin air |
| The telescope review | 16f | Which carry the infrared camera; how warm optics count at 2.2 µm |
| The known world | 17 | What a picture teaches the player |
| Observing, instruments and their costs | 19, 20 | Thermal filters, spectra, surveys from band pictures |

The air's temperature by height belongs in `model/`, beside 16f's climate, and not in `sensing/`: water vapour, clouds and frost should all read it.

## 6. Questions for the user

**Answered by the user on 2 January 2027: yes to all three recommendations** (decision 705). The other proposals of this study stay proposals.

1. **May five systems take about 480 MB on disk, up from 320?** That buys every band, present and future. *Recommended: yes.* Otherwise each world takes up to 7 s the first time it is looked at in a new band.
2. **When?** *Recommended:* belts and smog in 16f, and air in heat at its end, on the new climate; the bands and the infrared camera as a small sprint of their own before sprint 19, which would use them.
3. **Should the game name what a band shows** ("water ice likely"), or only show the picture? *Recommended:* the picture and a comparison of two bands for now, with one line on what the band is good for. Naming is for sprint 19, when a reading shifts belief.
