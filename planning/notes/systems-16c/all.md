# Systems at the present day

Every system of this folder in one file, made by `scripts/systems/describe.mjs` (`npm run describe -- --real --list <list> --out <dir> --omnibus all.md`) with generator 11 at commit `555fff4`. Each system is also in a file of its own beside this one. Generated systems are made at J2000, the game's era; all values are today's.

## Contents

- [The Solar System (real)](#real)
- Flagged in the look note
  - [Kiliakas (`seed-1`)](#seed-1): Kiliakas, the old problem "every moon the same": do the four giants' moons read as four families?
  - [Cirindei (`seed-8`)](#seed-8): Cirindei (M dwarf): ex-icy planets of bare rock, and icy planets under thin nitrogen
  - [Arever (`seed-13`)](#seed-13): Arever: a broken chain; VIII b once tidally heated
  - [Pava (`seed-33`)](#seed-33): Pava: a Jovian chain, an Io and a Europa
  - [Nukende (`seed-72`)](#seed-72): Nukende (red giant, 10.5 Gyr): VII's 381 K ocean under 20 bar of carbon dioxide
  - [Vitidin (`seed-82`)](#seed-82): Vitidin: dark-leading moons; VII a dark on both sides
  - [Arre (`seed-128`)](#seed-128): Arre IV a: a warm Titan by nitrogen's partial pressure, under carbon dioxide
  - [Tesomen (`seed-134`)](#seed-134): Tesomen IV c: the only gas giant's disk moon with a Titan's air
  - [Cidemo (`seed-178`)](#seed-178): Cidemo (red giant): a thaw, seas under steam
  - [Golla (`seed-193`)](#seed-193): Golla: VIII (e 0.9) icy under nitrogen; II to VII volcanic and airless
  - [Sellul (`seed-202`)](#seed-202): Sellul IV: a desert planet whose last ice is vaporising
  - [Chobi (`seed-317`)](#seed-317): Chobi V c: a warm Titan by nitrogen's partial pressure, under carbon dioxide
  - [Otorri (`seed-366`)](#seed-366): Otorri V: a sub-Neptune losing its envelope
  - [Iterei (`seed-480`)](#seed-480): Iterei V a: a warm Titan by nitrogen's partial pressure, under carbon dioxide
  - [Naluria (`seed-675`)](#seed-675): Naluria IV a: a desert moon whose last ice is vaporising
  - [Saria (`seed-678`)](#seed-678): Saria IX a: a hazy moon, methane rising now
  - [Charribe (`seed-830`)](#seed-830): Charribe VII a: an icy planet's giant-impact Titan, as nearly every generated Titan is
  - [Fadarrir (`seed-957`)](#seed-957): Fadarrir (red giant near the tip): every giant's moon stripped to cratered rock
- Ten random systems
  - [Teindora (`16c-10`)](#16c-10)
  - [Thelo (`16c-11`)](#16c-11)
  - [Vevindir (`16c-12`)](#16c-12)
  - [Drusorir (`16c-13`)](#16c-13)
  - [Ilader (`16c-14`)](#16c-14)
  - [Kreillirri (`16c-15`)](#16c-15)
  - [Zeisi (`16c-16`)](#16c-16)
  - [Beri (`16c-17`)](#16c-17)
  - [Beindena (`16c-18`)](#16c-18)
  - [Thomondei (`16c-19`)](#16c-19)

<a id="real"></a>

## The Solar System (real)

The game's catalogue (JPL elements at J2000, JPL physical parameters) for orbits and sizes · worlds hand-classified in the generator's terms (`src/generation/systems/solarReference.ts`, confirmed facts only) · age 4.57 Gyr · migration: a grand tack is one model of its history, not a fact the generator could check.

The Sun, a G yellow dwarf of 1 M☉, 4.57 Gyr old, with 8 planets (4 rocky, 2 gas giants, 2 ice giants), the catalogue's 21 moons (20 above 10¹⁹ kg among all moons known, two of them, Proteus and Nereid, not in the catalogue), two belts and Pluto. Of note: surface water and oxygen-making life on Earth; oceans under ice on Europa, Ganymede, Enceladus and Titan; Titan's 1.5 bar of nitrogen; Io's volcanoes; the Laplace chain of Io, Europa and Ganymede; rings round all four giants, bright only round Saturn.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 1.000 M☉ |
| Luminosity | 1 L☉ |
| Radius | 1 R☉ |
| Temperature | 5772 K |
| Age; main-sequence lifetime | 4.57 Gyr; about 10 Gyr |
| Metallicity | 1.00 × Sun (by definition) |
| Early heat (²⁶Al) | 1.00 × Sun (by definition) |
| Element mix (× Sun) | all 1 (by definition) |
| Disk; ice lines | not known: the generator would draw them; the water line is thought to have been near 2.7 AU |

### Companion

None.

### Planets and moons

Moons follow their planet (↳): the catalogue's 21 moons, and Proteus and Nereid from the reference. Moons under 10¹⁹ kg are small and have no world, as in a generated system.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Moons |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Mercury** | rocky | 0.39 AU | 0.206 | 7.0° | 88 d | 0.0553 M⊕ | 2,439 | 5.43 | 410 K | 0 moons of 5 km or more (0 disk, 0 impact, 0 captured) |
| **Venus** | rocky | 0.72 AU | 0.007 | 3.4° | 225 d | 0.815 M⊕ | 6,052 | 5.24 | 300 K | 0 moons of 5 km or more (0 disk, 0 impact, 0 captured) |
| **Earth** | rocky | 1.00 AU | 0.017 | 0.0° | 365 d | 1 M⊕ | 6,371 | 5.51 | 255 K | 1 moon of 5 km or more (0 disk, 1 impact, 0 captured) |
| ↳ Moon | impact moon | 60.3 Rp (384,400 km) | 0.055 | 5.2° | 27.6 d | 7.3 × 10²² kg (0.0123 M⊕) | 1,737 | 3.34 |  |  |
| **Mars** | rocky | 1.52 AU | 0.093 | 1.9° | 687 d | 0.107 M⊕ | 3,390 | 3.93 | 206 K | 2 moons of 5 km or more (0 disk, 2 impact, 0 captured) |
| ↳ Phobos | impact moon, small | 2.77 Rp (9,375 km) | 0.015 | 1.1° | 0.319 d | 1.1 × 10¹⁶ kg | 11 | 1.86 |  |  |
| ↳ Deimos | impact moon, small | 6.92 Rp (23,457 km) | 0.000 | 1.8° | 1.26 d | 1.4 × 10¹⁵ kg | 6.2 | 1.44 |  |  |
| **Jupiter** | gas giant | 5.20 AU | 0.049 | 1.3° | 11.9 yr | 318 M⊕ | 69,911 | 1.33 | 112 K | 16 moons of 5 km or more (8 disk, 0 impact, 8 captured) |
| ↳ Io | disk moon | 6.03 Rp (421,800 km) | 0.004 | 0.0° | 1.77 d | 8.9 × 10²² kg (0.015 M⊕) | 1,821 | 3.53 |  |  |
| ↳ Europa | disk moon | 9.6 Rp (671,100 km) | 0.009 | 0.5° | 3.55 d | 4.8 × 10²² kg (0.00803 M⊕) | 1,561 | 3.01 |  |  |
| ↳ Ganymede | disk moon | 15.3 Rp (1,070,400 km) | 0.001 | 0.2° | 7.16 d | 1.5 × 10²³ kg (0.0248 M⊕) | 2,631 | 1.94 |  |  |
| ↳ Callisto | disk moon | 26.9 Rp (1,882,700 km) | 0.007 | 0.3° | 16.7 d | 1.1 × 10²³ kg (0.018 M⊕) | 2,410 | 1.83 |  |  |
| **Saturn** | gas giant | 9.54 AU | 0.056 | 2.5° | 29.5 yr | 95.2 M⊕ | 58,232 | 0.69 | 82 K | 26 moons of 5 km or more (17 disk, 0 impact, 9 captured) |
| ↳ Mimas | disk moon | 3.19 Rp (186,000 km) | 0.020 | 1.6° | 0.945 d | 3.8 × 10¹⁹ kg | 198 | 1.15 |  |  |
| ↳ Enceladus | disk moon | 4.09 Rp (238,400 km) | 0.005 | 0.0° | 1.37 d | 1.1 × 10²⁰ kg | 252 | 1.61 |  |  |
| ↳ Tethys | disk moon | 5.07 Rp (295,000 km) | 0.001 | 1.1° | 57.8 d | 6.2 × 10²⁰ kg | 531 | 0.98 |  |  |
| ↳ Dione | disk moon | 6.49 Rp (377,700 km) | 0.002 | 0.0° | 2.74 d | 1.1 × 10²¹ kg | 561 | 1.48 |  |  |
| ↳ Rhea | disk moon | 9.05 Rp (527,200 km) | 0.001 | 0.3° | 4.52 d | 2.3 × 10²¹ kg | 764 | 1.24 |  |  |
| ↳ Titan | disk moon | 21 Rp (1,221,900 km) | 0.029 | 0.3° | 15.9 d | 1.3 × 10²³ kg (0.0225 M⊕) | 2,575 | 1.88 |  |  |
| ↳ Iapetus | disk moon | 61.2 Rp (3,561,700 km) | 0.028 | 7.6° | 79.3 d | 1.8 × 10²¹ kg | 734 | 1.09 |  |  |
| **Uranus** | ice giant | 19.2 AU | 0.047 | 0.8° | 84 yr | 14.5 M⊕ | 25,362 | 1.27 | 58 K | 27 moons of 5 km or more (18 disk, 0 impact, 9 captured) |
| ↳ Miranda | disk moon | 5.12 Rp (129,846 km) | 0.001 | 4.4° | 1.41 d | 6.4 × 10¹⁹ kg | 236 | 1.17 |  |  |
| ↳ Ariel | disk moon | 7.53 Rp (190,929 km) | 0.001 | 0.0° | 2.52 d | 1.3 × 10²¹ kg | 579 | 1.54 |  |  |
| ↳ Umbriel | disk moon | 10.5 Rp (265,986 km) | 0.004 | 0.1° | 4.14 d | 1.3 × 10²¹ kg | 585 | 1.52 |  |  |
| ↳ Titania | disk moon | 17.2 Rp (436,298 km) | 0.002 | 0.1° | 8.71 d | 3.4 × 10²¹ kg | 789 | 1.65 |  |  |
| ↳ Oberon | disk moon | 23 Rp (583,511 km) | 0.002 | 0.1° | 13.5 d | 3.1 × 10²¹ kg | 761 | 1.66 |  |  |
| **Neptune** | ice giant | 30.1 AU | 0.009 | 1.8° | 165 yr | 17.1 M⊕ | 24,622 | 1.64 | 46 K | 16 moons of 5 km or more (7 disk, 0 impact, 9 captured) |
| ↳ Triton | capture moon | 14.4 Rp (354,800 km) | 0.000 | 157.3° | 5.88 d | 2.1 × 10²² kg (0.00358 M⊕) | 1,353 | 2.06 |  |  |
| ↳ Proteus | disk moon (not in the game's catalogue) | — | — | — | — | 4.4 × 10¹⁹ kg | 210 | 1.13 |  |  |
| ↳ Nereid | capture moon (not in the game's catalogue) | — | — | — | — | 3.1 × 10¹⁹ kg | 170 | 1.51 |  |  |

a: planets in AU, moons in planet radii (Rp) and km. i: to the catalogue's reference plane (the ecliptic for planets; for moons, as JPL's elements give it). T eq: equilibrium temperature at a Bond albedo of 0.3, as the generator computes it. The make-up by ingredient is not known in the generator's terms, so the last column gives the moons instead.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Volcanic | Life | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Mercury** | cratered | not known here | none | 440 K | none |  | none known |  |  |
| **Venus** | desert | not known here | 92.0 bar: 96.5% carbon dioxide, 3.5% nitrogen | 737 K | none |  | none known |  |  |
| **Earth** | continental | renewed today (plates) | 1.01 bar: 78% nitrogen, 21% oxygen, 0.9% argon | 288 K | surface | yes | oxygen-making |  |  |
| ↳ Moon | cratered | not known here | none | 250 K | none |  | none known |  |  |
| **Mars** | desert | not known here | 6.00 mbar: 95% carbon dioxide, 2.8% nitrogen, 2% argon | 210 K | none |  | none known |  |  |
| **Jupiter** | gaseous |  | Hydrogen (no surface), 86% H₂, 14% He | 165 K at 1 bar | none |  | none known |  |  |
| ↳ Io | volcanic | renewed today | none | not known here | none | yes | none known | resonant chain, tidally heated |  |
| ↳ Europa | icy | about 60 million years | none | not known here | under ice |  | none known | resonant chain, tidally heated, separated into rock and ice, dark trailing side, stained by sulfur |  |
| ↳ Ganymede | old ice | about 2 billion years | none | not known here | under ice |  | none known | resonant chain, separated into rock and ice, dark trailing side |  |
| ↳ Callisto | old ice | not known here | none | not known here | none |  | none known | never separated, dark leading side |  |
| **Saturn** | gaseous |  | Hydrogen (no surface), 96% H₂, 3% He | 134 K at 1 bar | none |  | none known |  |  |
| ↳ Mimas | old ice | not known here | none | not known here | none |  | none known | resonant chain, separated into rock and ice |  |
| ↳ Enceladus | icy | renewed today (south pole) | none | not known here | under ice |  | none known | resonant chain, tidally heated, separated into rock and ice |  |
| ↳ Tethys | old ice | not known here | none | not known here | none |  | none known | resonant chain, never separated, dark trailing side |  |
| ↳ Dione | old ice | not known here | none | not known here | none |  | none known | resonant chain, separated into rock and ice, dark trailing side |  |
| ↳ Rhea | old ice | not known here | none | not known here | none |  | none known | partly separated, dark trailing side |  |
| ↳ Titan | icy | 0.2 to 1 billion years | 1.50 bar: 95% nitrogen, 5% methane | 94 K | under ice |  | none known | partly separated, hazy | methane rising from below |
| ↳ Iapetus | old ice | not known here | none | not known here | none |  | none known | never separated, dark leading side |  |
| **Uranus** | gaseous |  | Hydrogen (no surface), 83% H₂, 15% He, 2% CH₄ | 76 K at 1 bar | none |  | none known |  |  |
| ↳ Miranda | old ice | not known here | none | not known here | none |  | none known | never separated, extreme seasons |  |
| ↳ Ariel | old ice | not known here | none | not known here | none |  | none known | separated into rock and ice, extreme seasons |  |
| ↳ Umbriel | old ice | not known here | none | not known here | none |  | none known | separated into rock and ice, extreme seasons |  |
| ↳ Titania | old ice | not known here | none | not known here | none |  | none known | separated into rock and ice, dark leading side, extreme seasons |  |
| ↳ Oberon | old ice | not known here | none | not known here | none |  | none known | separated into rock and ice, dark leading side, extreme seasons |  |
| **Neptune** | gaseous |  | Hydrogen (no surface), 80% H₂, 19% He, 1.5% CH₄ | 72 K at 1 bar | none |  | none known |  |  |
| ↳ Triton | icy | tens of millions of years | 0.014 mbar: nitrogen, traces of methane and CO | 38 K | none |  | none known | separated into rock and ice, extreme seasons |  |
| ↳ Proteus | old ice | not known here | none | not known here | none |  | none known | never separated |  |
| ↳ Nereid | old ice | not known here | none | not known here | none |  | none known | never separated |  |

Surface, ocean, volcanism, traits and processes are the reference's (confirmed facts only: Callisto's, Dione's, Mimas's, the Uranian moons' and Triton's probable oceans and Venus's probable volcanism are left out). Air and temperature are the well-known values where listed (mean surface temperature, at 1 bar for a giant), else the reference's class; "not known here" means neither holds a value. Surface ages are given where the reference's notes have one; the generator's ice line "old" is over 1 Gyr. Interior heat and ice caps are not in the reference.

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Mercury** | A small planet of cratered rock |  |  |
| **Venus** | A desert planet under 92.0 bar of carbon dioxide |  |  |
| **Earth** | A volcanic planet under 1.01 bar of nitrogen and oxygen, with oceans and continents |  |  |
| ↳ Moon | A moon of cratered rock |  |  |
| **Mars** | A desert planet, with a trace of carbon dioxide |  |  |
| **Jupiter** | A gas giant |  | Faint dust rings, 1.3 to 3.2 planet radii, 1.0 × 10¹¹ kg, τ 0.000005 |
| ↳ Io | A volcanic, tidally heated moon in a resonant chain | innermost (Laplace chain), forced e 0.004 |  |
| ↳ Europa | A tidally heated moon in a resonant chain, with an ocean under young ice | 2 : 1 with Io, forced e 0.009 |  |
| ↳ Ganymede | A large moon in a resonant chain, with an ocean under old ice, dark on its trailing side | 2 : 1 with Europa, forced e 0.001 |  |
| ↳ Callisto | A large moon of old, dark ice, never separated into rock and ice |  |  |
| **Saturn** | A gas giant |  | Bright ice rings, 1.3 to 2.3 planet radii, 1.5 × 10¹⁹ kg, τ 1 |
| ↳ Mimas | A small moon of old ice in a resonant chain, separated into rock and ice | innermost, 2 : 1 with Tethys |  |
| ↳ Enceladus | A small, tidally heated moon in a resonant chain, with an ocean under young ice | innermost, 2 : 1 with Dione, forced e 0.005 |  |
| ↳ Tethys | A small moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with Mimas |  |
| ↳ Dione | A small moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with Enceladus |  |
| ↳ Rhea | A small moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Titan | A large, hazy moon under 1.50 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| ↳ Iapetus | A small moon of old, dark ice, never separated into rock and ice |  |  |
| **Uranus** | An ice giant |  | Faint rock rings, 1.6 to 2.0 planet radii, 1.0 × 10¹⁶ kg, τ 0.01 |
| ↳ Miranda | A small moon of old ice, never separated into rock and ice, with extreme seasons |  |  |
| ↳ Ariel | A small moon of old ice, separated into rock and ice, with extreme seasons |  |  |
| ↳ Umbriel | A small moon of old ice, separated into rock and ice, with extreme seasons |  |  |
| ↳ Titania | A small moon of old, dark ice, separated into rock and ice |  |  |
| ↳ Oberon | A small moon of old, dark ice, separated into rock and ice |  |  |
| **Neptune** | An ice giant |  | Faint dust rings, 1.7 to 2.6 planet radii, 1.0 × 10¹³ kg, τ 0.0001 |
| ↳ Triton | A moon of young ice, separated into rock and ice, with extreme seasons, with a trace of nitrogen |  |  |
| ↳ Proteus | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Nereid | A small moon of old ice, never separated into rock and ice |  |  |

The character line is the inspector's, from the reference's classification. Ring masses other than Saturn's are estimates.

#### Deposits

The real system's bodies carry no deposits. The reference judges each material's best grade by the deposit rules (`SOLAR_MATERIALS`):

| Material | Best on planets and moons | With small bodies | Where |
| --- | --- | --- | --- |
| Water ice | bulk | bulk | icy moons; lunar poles; Mars |
| Carbon dioxide | bulk | bulk | Venus's and Mars's air |
| Methane | bulk | bulk | Titan |
| Ammonia | lean | lean | the ice of the outer moons |
| Nitrogen | bulk | bulk | Earth's, Venus's and Titan's air |
| Carbonaceous rock | bulk | bulk | Callisto's dirty ice; captured moons such as Phoebe |
| Silicate rock | bulk | bulk | the rocky planets and the Moon |
| Iron-nickel | none | **rich** | metallic asteroids |
| Light-metal ore | **rich** | **rich** | the Moon's highlands and titanium-rich maria |
| Sulfide ore | **rich** | **rich** | Earth's plates |
| Rare-earth ore | **rich** | **rich** | Earth's carbonatites |
| Uranium ore | **rich** | **rich** | Earth's oxidising water |
| Platinum-group ore | **rich** | **rich** | Earth's layered intrusions; metallic asteroids |
| Phosphate | **rich** | **rich** | Earth's shallow seas with life |
| Salts | bulk | bulk | Earth; Mars's basins; Enceladus |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Main Belt 2.10 AU to 3.30 AU | asteroid | 4.0 × 10⁻⁴ M⊕ | 600,000 / 1,900 / 22 | 470 km | 75% carbon-rich, 17% stony, 8% metal | 0.15, 12.3° |
| Kuiper Belt 30.0 AU to 50.0 AU | kuiper | 0.02 M⊕ | 370 million / 2.9 million / 10,000 | 1,188 km | 100% icy | 0.15, 15.4° |

The catalogue's small bodies: 2 dwarf planets, 499 asteroids (a sample of the largest and best-known, not the whole populations, which the belts give). Melting and deposits are not known per body.

| Largest | Class | a, e | Radius, km | Moons |
| --- | --- | --- | --- | --- |
| Pluto | dwarf planet | 39.5 AU, 0.25 | 1,188 | Charon |
| Ceres | dwarf planet | 2.77 AU, 0.08 | 470 |  |
| Vesta | asteroid | 2.36 AU, 0.09 | 261 |  |
| Pallas | asteroid | 2.77 AU, 0.23 | 257 |  |
| Hygiea | asteroid | 3.15 AU, 0.11 | 204 |  |

Pluto (dwarf planet, 39.5 AU, e 0.25): nitrogen ice and 10 µbar of nitrogen at 44 K; Charon is its moon (catalogue).

### History digest

Not modelled for the real system. In outline (not the generator's log): the Sun formed 4.57 Gyr ago; the giant planets probably moved (a grand tack or the Nice model); the Moon formed in a giant impact on Earth about 4.5 Gyr ago; Triton was captured; Io, Europa and Ganymede sit in the Laplace resonance today; Earth has had oceans for over 4 Gyr and life for about 3.5 Gyr, oxygen from 2.4 Gyr ago; Mars and Venus lost their early water.

<a id="seed-1"></a>

## Kiliakas (`seed-1`)

Seed `seed-1` · generator 11 · age 2.47 Gyr · migration: None

Kiliakas is a G (yellow dwarf) star of 0.98 M☉, 2.47 Gyr old, with 9 planets (4 sub-Neptunes, 1 rocky, 2 gas giants and 2 ice giants), 30 moons (16 large enough to have a world), 27 asteroids, 1 dwarf planet, 5 comets. The planets stayed about where they formed. Of note: life under the ice of Kiliakas VII a, Kiliakas VII b, Kiliakas VII d and Kiliakas VIII a; oceans under ice on Kiliakas VI a, Kiliakas VI b, Kiliakas VI c, Kiliakas VI d, Kiliakas VII a, Kiliakas VII b, Kiliakas VII d and Kiliakas VIII a; 0.1 bar or more of nitrogen on Kiliakas II; active volcanoes on Kiliakas II; resonant chains of moons round Kiliakas VIII; rings round Kiliakas IV, Kiliakas V, Kiliakas VI, Kiliakas VII and Kiliakas IX.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 0.981 M☉ |
| Luminosity | 0.916 L☉ |
| Radius | 0.985 R☉ |
| Temperature | 5691 K |
| Age; main-sequence lifetime | 2.47 Gyr; 10.71 Gyr |
| Metallicity | 1.74 × Sun |
| Early heat (²⁶Al) | 1.02 × Sun |
| Element mix (× Sun) | phosphorus 1.54, sulfur 2.33, C/O 1.24, uranium and thorium 1.41 |
| Disk | 0.016 M☉, 0.071 AU to 61.8 AU, gas gone at 2.1 Myr |
| Ice lines | water 2.60 AU, ammonia 10.4 AU, carbon dioxide 11.7 AU, methane 83.4 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Kiliakas I** | sub-Neptune, locked | 0.17 AU | 0.005 | 7.4° | 25 d | 4.51 M⊕ | 11,745 | 3.97 | 611 K | 65% rock, 34% iron; hydrogen envelope 0.15% of the mass |
| **Kiliakas II** | rocky, locked | 0.26 AU | 0.115 | 10.9° | 47.6 d | 1.42 M⊕ | 7,116 | 5.62 | 494 K | 74% rock, 26% iron |
| **Kiliakas III** | sub-Neptune | 0.53 AU | 0.115 | 5.2° | 141 d | 4.02 M⊕ | 12,238 | 3.12 | 344 K | 66% rock, 34% iron; hydrogen envelope 0.39% of the mass |
| **Kiliakas IV** | sub-Neptune | 0.90 AU | 0.098 | 2.3° | 316 d | 4.71 M⊕ | 11,176 | 4.81 | 263 K | 66% rock, 34% iron; hydrogen envelope 0.14% of the mass |
| **Kiliakas V** | sub-Neptune | 1.29 AU | 0.102 | 1.9° | 541 d | 2.21 M⊕ | 11,758 | 1.94 | 220 K | 68% rock, 32% iron; hydrogen envelope 0.6% of the mass |
| **Kiliakas VI** | gas giant | 3.64 AU | 0.105 | 2.0° | 7.01 yr | 485 M⊕ | 70,101 | 2.01 | 131 K | 96% gas, 3% water, 1% rock |
| ↳ Kiliakas VI a | disk moon | 7.02 Rp (492,134 km) | 0.010 | 0.8° | 1.81 d | 6.5 × 10²² kg (0.0108 M⊕) | 1,876 | 2.34 |  | 52% rock, 26% iron, 23% water |
| ↳ Kiliakas VI b | disk moon | 11.3 Rp (794,895 km) | 0.006 | 0.1° | 3.71 d | 6.9 × 10²² kg (0.0115 M⊕) | 2,176 | 1.59 |  | 47% water, 39% rock, 15% iron |
| ↳ Kiliakas VI c | disk moon | 16.8 Rp (1,180,995 km) | 0.006 | 0.5° | 6.71 d | 7.9 × 10²² kg (0.0133 M⊕) | 2,414 | 1.34 |  | 61% water, 29% rock, 10% iron |
| ↳ Kiliakas VI d | disk moon | 26.5 Rp (1,859,445 km) | 0.001 | 0.3° | 13.3 d | 8.8 × 10²² kg (0.0147 M⊕) | 2,505 | 1.33 |  | 62% water, 28% rock, 10% iron |
| ↳ Kiliakas VI e | capture moon, small | 65.1 Rp (4,563,019 km) | 0.132 | 28.8° | 51 d | 3.9 × 10¹⁶ kg | 20 | 1.11 |  | 59% water, 25% rock, 16% iron |
| ↳ Kiliakas VI f | capture moon, small | 106 Rp (7,442,176 km) | 0.492 | 144.5° | 106 d | 8.6 × 10¹⁶ kg | 27 | 1.03 |  | 65% water, 26% rock, 9% iron |
| ↳ Kiliakas VI g | capture moon, small | 162 Rp (11,361,090 km) | 0.129 | 47.2° | 200 d | 1.1 × 10¹⁷ kg | 28 | 1.17 |  | 54% water, 33% rock, 13% iron |
| ↳ Kiliakas VI h | capture moon, small | 187 Rp (13,087,427 km) | 0.358 | 154.8° | 248 d | 1.1 × 10¹⁵ kg | 6.3 | 1.05 |  | 63% water, 27% rock, 9% iron |
| **Kiliakas VII** | gas giant | 11.5 AU | 0.035 | 1.5° | 39.5 yr | 75.4 M⊕ | 59,121 | 0.52 | 73 K | 67% gas, 18% water, 10% rock, 4% iron, 2% other ices |
| ↳ Kiliakas VII a | disk moon | 6.57 Rp (388,472 km) | 0.004 | 0.8° | 3.21 d | 2.4 × 10²² kg (0.00399 M⊕) | 1,299 | 2.59 |  | 55% rock, 27% iron, 16% water, 2% other ices |
| ↳ Kiliakas VII b | disk moon | 10.2 Rp (603,965 km) | 0.008 | 0.4° | 6.23 d | 9.8 × 10²¹ kg (0.00165 M⊕) | 1,152 | 1.54 |  | 46% water, 35% rock, 15% iron, 5% other ices |
| ↳ Kiliakas VII c | disk moon | 15.9 Rp (938,092 km) | 0.008 | 0.2° | 12.1 d | 1.3 × 10²² kg (0.0021 M⊕) | 1,310 | 1.33 |  | 58% water, 23% rock, 14% iron, 6% other ices |
| ↳ Kiliakas VII d | disk moon | 31.2 Rp (1,847,484 km) | 0.005 | 0.3° | 33.3 d | 1.7 × 10²² kg (0.00291 M⊕) | 1,450 | 1.36 |  | 55% water, 27% rock, 13% iron, 6% other ices |
| ↳ Kiliakas VII e | capture moon, small | 379 Rp (22,421,647 km) | 0.328 | 142.5° | 3.86 yr | 3.9 × 10¹⁸ kg | 96 | 1.07 |  | 52% water, 27% rock, 10% iron, 10% other ices |
| ↳ Kiliakas VII f | capture moon, small | 581 Rp (34,349,210 km) | 0.106 | 127.5° | 7.31 yr | 3.4 × 10¹⁷ kg | 41 | 1.18 |  | 54% water, 31% rock, 15% iron |
| **Kiliakas VIII** | ice giant | 21.7 AU | 0.138 | 2.5° | 102 yr | 30.3 M⊕ | 34,574 | 1.05 | 54 K | 50% water, 19% rock, 11% gas, 10% other ices, 10% iron |
| ↳ Kiliakas VIII a | disk moon | 7.31 Rp (252,716 km) | 0.008 | 0.0° | 2.66 d | 3.1 × 10²¹ kg | 718 | 1.97 |  | 43% rock, 28% water, 24% iron, 6% other ices |
| ↳ Kiliakas VIII b | disk moon | 11.6 Rp (401,162 km) | 0.004 | 0.2° | 5.32 d | 4.0 × 10²¹ kg | 893 | 1.36 |  | 51% water, 27% rock, 12% iron, 10% other ices |
| ↳ Kiliakas VIII c | disk moon | 17.3 Rp (598,565 km) | 0.005 | 0.5° | 9.69 d | 5.3 × 10²¹ kg | 970 | 1.40 |  | 49% water, 30% rock, 12% iron, 10% other ices |
| ↳ Kiliakas VIII d | disk moon | 28.8 Rp (994,494 km) | 0.004 | 0.2° | 20.7 d | 5.9 × 10²¹ kg | 1,010 | 1.36 |  | 51% water, 25% rock, 13% iron, 10% other ices |
| ↳ Kiliakas VIII e | capture moon, small | 231 Rp (7,989,515 km) | 0.229 | 170.3° | 472 d | 2.3 × 10¹⁸ kg | 81 | 1.01 |  | 57% water, 23% rock, 11% other ices, 9% iron |
| ↳ Kiliakas VIII f | capture moon, small | 342 Rp (11,826,783 km) | 0.351 | 36.1° | 851 d | 5.5 × 10¹⁷ kg | 50 | 1.06 |  | 53% water, 23% rock, 13% iron, 11% other ices |
| ↳ Kiliakas VIII g | capture moon, small | 367 Rp (12,675,912 km) | 0.273 | 32.5° | 944 d | 2.8 × 10¹⁷ kg | 40 | 1.04 |  | 54% water, 24% rock, 11% iron, 11% other ices |
| ↳ Kiliakas VIII h | capture moon, small | 686 Rp (23,707,958 km) | 0.125 | 149.5° | 6.61 yr | 1.4 × 10¹⁷ kg | 31 | 1.14 |  | 48% water, 26% rock, 17% iron, 10% other ices |
| **Kiliakas IX** | ice giant | 40.9 AU | 0.052 | 2.6° | 264 yr | 23.6 M⊕ | 27,749 | 1.58 | 39 K | 54% water, 21% rock, 11% other ices, 8% iron, 7% gas |
| ↳ Kiliakas IX a | disk moon | 6.32 Rp (175,459 km) | 0.005 | 0.9° | 1.74 d | 4.5 × 10²¹ kg | 689 | 3.29 |  | 64% rock, 29% iron, 6% water, 1% other ices |
| ↳ Kiliakas IX b | disk moon | 10.7 Rp (297,158 km) | 0.008 | 0.5° | 3.84 d | 1.6 × 10²¹ kg | 639 | 1.48 |  | 45% water, 29% rock, 17% iron, 9% other ices |
| ↳ Kiliakas IX c | disk moon | 17.8 Rp (494,878 km) | 0.009 | 0.3° | 8.25 d | 2.7 × 10²¹ kg | 802 | 1.26 |  | 57% water, 20% rock, 12% iron, 11% other ices |
| ↳ Kiliakas IX d | disk moon | 35.9 Rp (995,067 km) | 0.003 | 0.4° | 23.5 d | 4.3 × 10²¹ kg | 929 | 1.29 |  | 55% water, 23% rock, 11% other ices, 11% iron |
| ↳ Kiliakas IX e | capture moon, small | 807 Rp (22,407,388 km) | 0.226 | 52.9° | 6.88 yr | 7.1 × 10¹⁴ kg | 5.3 | 1.15 |  | 47% water, 29% rock, 15% iron, 9% other ices |
| ↳ Kiliakas IX f | capture moon, small | 894 Rp (24,815,316 km) | 0.130 | 38.9° | 8.02 yr | 8.9 × 10¹⁵ kg | 13 | 1.05 |  | 54% water, 23% rock, 13% iron, 11% other ices |
| ↳ Kiliakas IX g | capture moon, small | 948 Rp (26,295,584 km) | 0.437 | 36.4° | 8.75 yr | 6.7 × 10¹⁴ kg | 5.3 | 1.07 |  | 53% water, 23% rock, 14% iron, 11% other ices |
| ↳ Kiliakas IX h | capture moon, small | 2610 Rp (72,472,562 km) | 0.251 | 139.4° | 40 yr | 7.5 × 10¹⁴ kg | 5.4 | 1.11 |  | 50% water, 29% rock, 11% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Kiliakas I** | gaseous |  | Hydrogen (no surface) | 917 K at 1 bar | none | none |  | none | 4.39 × Earth’s, radioactive |  |  |
| **Kiliakas II** | volcanic | renewed today | Carbon dioxide, 146 bar, with 1.2% nitrogen | 1399 K | none | none | yes | none | 2.83 × Earth’s, radioactive |  |  |
| **Kiliakas III** | gaseous |  | Hydrogen (no surface) | 516 K at 1 bar | none | none |  | none | 4.39 × Earth’s, radioactive |  |  |
| **Kiliakas IV** | gaseous |  | Hydrogen (no surface) | 394 K at 1 bar | none | none |  | none | 4.39 × Earth’s, radioactive |  |  |
| **Kiliakas V** | gaseous |  | Hydrogen (no surface) | 330 K at 1 bar | none | none |  | none | 3.54 × Earth’s, radioactive |  |  |
| **Kiliakas VI** | gaseous |  | Hydrogen (no surface) | 196 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kiliakas VI a | old ice | about 1.2 billion years | None | 123 K | under ice | global |  | none | 0.03 × Earth’s, radioactive | partly separated, dark trailing side |  |
| ↳ Kiliakas VI b | old ice | about 1.5 billion years | None | 123 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Kiliakas VI c | old ice | about 1.7 billion years | None | 123 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Kiliakas VI d | old ice | about 1.7 billion years | None | 128 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice, dark leading side |  |
| **Kiliakas VII** | gaseous |  | Hydrogen (no surface) | 110 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kiliakas VII a | old ice | about 1.7 billion years | None | 69 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | separated into rock and ice, dark trailing side |  |
| ↳ Kiliakas VII b | old ice | about 2.3 billion years | None | 69 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Kiliakas VII c | old ice | about 2.5 billion years | None | 69 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark trailing side |  |
| ↳ Kiliakas VII d | old ice | about 2.4 billion years | None | 72 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Kiliakas VIII** | gaseous |  | Hydrogen (no surface) | 81 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kiliakas VIII a | icy | renewed today | None | 45 K | under ice | global |  | under the ice | 0.07 × Earth’s, mostly tidal | resonant chain, partly separated |  |
| ↳ Kiliakas VIII b | old ice | about 1.9 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated |  |
| ↳ Kiliakas VIII c | old ice | about 2.4 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kiliakas VIII d | old ice | about 2.5 billion years | None | 53 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side |  |
| **Kiliakas IX** | gaseous |  | Hydrogen (no surface) | 59 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kiliakas IX a | old ice | about 2.1 billion years | None | 37 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kiliakas IX b | old ice | about 2.4 billion years | None | 37 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kiliakas IX c | old ice | about 2.4 billion years | None | 37 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kiliakas IX d | old ice | about 2.4 billion years | None | 41 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Kiliakas I** | A sub-Neptune |  |  |
| **Kiliakas II** | A volcanic planet under 146 bar of carbon dioxide |  |  |
| **Kiliakas III** | A sub-Neptune |  |  |
| **Kiliakas IV** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 5.8 × 10¹¹ kg, τ 0.00024 |
| **Kiliakas V** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 5.1 × 10⁹ kg, τ 0.000044 |
| **Kiliakas VI** | A gas giant |  | Bright rock rings, 1.4 to 1.9 planet radii, origin: a torn moon, 5.9 × 10¹⁸ kg, τ 0.7 |
| ↳ Kiliakas VI a | A moon with an ocean under old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Kiliakas VI b | A large moon with an ocean under old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Kiliakas VI c | A large moon with an ocean under old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Kiliakas VI d | A large moon with an ocean under old ice, dark on its leading side, separated into rock and ice |  |  |
| **Kiliakas VII** | A gas giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 1.3 × 10¹² kg, τ 0.00014 |
| ↳ Kiliakas VII a | A moon with an ocean under old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Kiliakas VII b | A moon with an ocean under old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Kiliakas VII c | A moon of old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Kiliakas VII d | A moon with an ocean under old ice, dark on its leading side, partly separated into rock and ice |  |  |
| **Kiliakas VIII** | An ice giant |  |  |
| ↳ Kiliakas VIII a | A small moon in a resonant chain, with an ocean under young ice, partly separated into rock and ice | innermost, forced e 0.0085 |  |
| ↳ Kiliakas VIII b | A moon of old ice in a resonant chain, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0041 |  |
| ↳ Kiliakas VIII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kiliakas VIII d | A moon of old, dark ice, separated into rock and ice |  |  |
| **Kiliakas IX** | An ice giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 1.0 × 10⁹ kg, τ 0.0000015 |
| ↳ Kiliakas IX a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kiliakas IX b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kiliakas IX c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kiliakas IX d | A moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Kiliakas II** | Carbon dioxide (air, 99% of the air, 8.2 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 9.8 × 10¹⁵ t); Silicate rock (crust, 74% of the body, 1.9 × 10¹⁸ t); **Rich sulfide ore (impact crater, 5.5% copper, 3.4 × 10¹⁰ t)**; Lean sulfide ore (lava plains, 0.47% copper, 3.2 × 10¹⁵ t); Lean rare-earth ore (crust, 0.051% rare earths, 5.4 × 10¹⁵ t); Lean uranium ore (crust, 0.0026% uranium, 6.1 × 10¹⁴ t) |
| ↳ Kiliakas VI a | Water ice (surface ice, 23% of the body, 9.3 × 10¹⁵ t); Salts (ocean under ice, 14% of the body, 4.4 × 10¹⁷ t) |
| ↳ Kiliakas VI b | Water ice (surface ice, 47% of the body, 2.6 × 10¹⁶ t); Salts (ocean under ice, 13% of the body, 5.9 × 10¹⁷ t) |
| ↳ Kiliakas VI c | Water ice (surface ice, 61% of the body, 4.2 × 10¹⁶ t); Salts (ocean under ice, 7.3% of the body, 7.3 × 10¹⁷ t) |
| ↳ Kiliakas VI d | Water ice (surface ice, 62% of the body, 4.5 × 10¹⁶ t); Salts (ocean under ice, 36% of the body, 7.9 × 10¹⁷ t) |
| ↳ Kiliakas VI e | Water ice (whole body, 59% of the body, 2.3 × 10¹³ t); Carbonaceous rock (whole body, 3.8% carbon, 1.6 × 10¹³ t); Salts (whole body, 9.5% of the body, 7.8 × 10¹¹ t) |
| ↳ Kiliakas VI f | Water ice (whole body, 65% of the body, 5.6 × 10¹³ t); Carbonaceous rock (whole body, 1.5% carbon, 3.0 × 10¹³ t) |
| ↳ Kiliakas VI g | Water ice (whole body, 54% of the body, 5.8 × 10¹³ t); Carbonaceous rock (whole body, 1.8% carbon, 4.9 × 10¹³ t) |
| ↳ Kiliakas VI h | Water ice (whole body, 63% of the body, 7.0 × 10¹¹ t); Carbonaceous rock (whole body, 8% carbon, 4.0 × 10¹¹ t); Salts (whole body, 5.2% of the body, 2.2 × 10¹⁰ t) |
| ↳ Kiliakas VII a | Water ice (surface ice, 17% of the body, 3.3 × 10¹⁵ t); Carbon dioxide (surface ice, 0.29% of the body, 5.8 × 10¹³ t); Lean ammonia (surface ice, 1.4% of the ice, 3.4 × 10¹⁵ t); Salts (ocean under ice, 37% of the body, 2.1 × 10¹⁷ t) |
| ↳ Kiliakas VII b | Water ice (surface ice, 48% of the body, 7.5 × 10¹⁵ t); Carbon dioxide (surface ice, 1.3% of the body, 2.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.66% of the ice, 7.8 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.011% phosphorus, 1.7 × 10¹⁷ t); Salts (ocean under ice, 5.7% of the body, 1.7 × 10¹⁷ t) |
| ↳ Kiliakas VII c | Water ice (surface ice, 62% of the body, 1.2 × 10¹⁶ t); Carbon dioxide (surface ice, 0.81% of the body, 1.6 × 10¹⁴ t); Lean ammonia (surface ice, 1.5% of the ice, 1.3 × 10¹⁶ t) |
| ↳ Kiliakas VII d | Water ice (surface ice, 58% of the body, 1.4 × 10¹⁶ t); Carbon dioxide (surface ice, 2.1% of the body, 5.0 × 10¹⁴ t); **Rich ammonia (ocean under ice, 6.6% of the ice, 2.6 × 10¹⁷ t)**; Lean ammonia (surface ice, 0.84% of the ice, 1.5 × 10¹⁶ t) |
| ↳ Kiliakas VII e | Water ice (whole body, 39% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (whole body, 21% of the body, 8.1 × 10¹⁴ t); Lean ammonia (whole body, 1.1% of the ice, 2.4 × 10¹⁵ t); Carbonaceous rock (whole body, 3.3% carbon, 1.5 × 10¹⁵ t); Salts (whole body, 5.7% of the body, 7.9 × 10¹³ t) |
| ↳ Kiliakas VII f | Water ice (whole body, 54% of the body, 1.8 × 10¹⁴ t); Carbonaceous rock (whole body, 8% carbon, 1.6 × 10¹⁴ t) |
| ↳ Kiliakas VIII a | Water ice (surface ice, 19% of the body, 1.1 × 10¹⁵ t); Carbon dioxide (surface ice, 13% of the body, 7.8 × 10¹⁴ t); Lean ammonia (surface ice, 0.63% of the ice, 2.0 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.07% phosphorus, 6.5 × 10¹⁶ t) |
| ↳ Kiliakas VIII b | Water ice (surface ice, 48% of the body, 4.5 × 10¹⁵ t); Carbon dioxide (surface ice, 11% of the body, 1.1 × 10¹⁵ t); Lean ammonia (surface ice, 1.1% of the ice, 5.7 × 10¹⁵ t) |
| ↳ Kiliakas VIII c | Water ice (surface ice, 28% of the body, 3.0 × 10¹⁵ t); Carbon dioxide (surface ice, 28% of the body, 3.1 × 10¹⁵ t); Lean ammonia (surface ice, 0.51% of the ice, 6.4 × 10¹⁵ t) |
| ↳ Kiliakas VIII d | Water ice (surface ice, 47% of the body, 5.6 × 10¹⁵ t); Carbon dioxide (surface ice, 13% of the body, 1.5 × 10¹⁵ t); Methane (surface ice, 0.84% of the body, 1.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.98% of the ice, 7.3 × 10¹⁵ t) |
| ↳ Kiliakas VIII e | Water ice (whole body, 49% of the body, 1.1 × 10¹⁵ t); Carbon dioxide (whole body, 17% of the body, 3.8 × 10¹⁴ t); Lean ammonia (whole body, 1.1% of the ice, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 8% carbon, 7.2 × 10¹⁴ t) |
| ↳ Kiliakas VIII f | Water ice (whole body, 48% of the body, 2.7 × 10¹⁴ t); Carbon dioxide (whole body, 14% of the body, 7.7 × 10¹³ t); Lean ammonia (whole body, 0.65% of the ice, 3.5 × 10¹⁴ t); Carbonaceous rock (whole body, 4.3% carbon, 2.0 × 10¹⁴ t); Salts (whole body, 26% of the body, 1.1 × 10¹³ t) |
| ↳ Kiliakas VIII g | Water ice (whole body, 55% of the body, 1.5 × 10¹⁴ t); Carbon dioxide (whole body, 9.3% of the body, 2.6 × 10¹³ t); Lean ammonia (whole body, 0.93% of the ice, 1.8 × 10¹⁴ t); Carbonaceous rock (whole body, 4.6% carbon, 9.6 × 10¹³ t) |
| ↳ Kiliakas VIII h | Water ice (whole body, 45% of the body, 6.5 × 10¹³ t); Carbon dioxide (whole body, 11% of the body, 1.6 × 10¹³ t); Lean ammonia (whole body, 1.1% of the ice, 8.3 × 10¹³ t); Carbonaceous rock (whole body, 1.5% carbon, 6.1 × 10¹³ t) |
| ↳ Kiliakas IX a | Water ice (surface ice, 5.7% of the body, 3.2 × 10¹⁴ t); Carbon dioxide (surface ice, 1.1% of the body, 6.0 × 10¹³ t); Lean ammonia (surface ice, 0.98% of the ice, 3.9 × 10¹⁴ t) |
| ↳ Kiliakas IX b | Water ice (surface ice, 42% of the body, 2.0 × 10¹⁵ t); Carbon dioxide (surface ice, 10% of the body, 5.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.98% of the ice, 2.6 × 10¹⁵ t) |
| ↳ Kiliakas IX c | Water ice (surface ice, 43% of the body, 3.2 × 10¹⁵ t); Carbon dioxide (surface ice, 23% of the body, 1.8 × 10¹⁵ t); Lean ammonia (surface ice, 0.95% of the ice, 5.2 × 10¹⁵ t) |
| ↳ Kiliakas IX d | Water ice (surface ice, 42% of the body, 4.2 × 10¹⁵ t); Carbon dioxide (surface ice, 22% of the body, 2.2 × 10¹⁵ t); Lean ammonia (surface ice, 0.65% of the ice, 6.7 × 10¹⁵ t); Carbonaceous rock (crust, 6.5% carbon, 3.3 × 10¹⁶ t) |
| ↳ Kiliakas IX e | Water ice (whole body, 42% of the body, 3.0 × 10¹¹ t); Carbon dioxide (whole body, 13% of the body, 9.2 × 10¹⁰ t); Lean ammonia (whole body, 1.1% of the ice, 4.0 × 10¹¹ t); Carbonaceous rock (whole body, 6.4% carbon, 3.1 × 10¹¹ t) |
| ↳ Kiliakas IX f | Water ice (whole body, 51% of the body, 4.5 × 10¹² t); Carbon dioxide (whole body, 12% of the body, 1.1 × 10¹² t); Lean ammonia (whole body, 1.2% of the ice, 5.8 × 10¹² t); Carbonaceous rock (whole body, 8% carbon, 3.2 × 10¹² t); Salts (whole body, 5% of the body, 1.8 × 10¹¹ t) |
| ↳ Kiliakas IX g | Water ice (whole body, 32% of the body, 2.2 × 10¹¹ t); Carbon dioxide (whole body, 28% of the body, 1.9 × 10¹¹ t); Lean ammonia (whole body, 1.5% of the ice, 4.3 × 10¹¹ t); Carbonaceous rock (whole body, 2.3% carbon, 2.5 × 10¹¹ t) |
| ↳ Kiliakas IX h | Water ice (whole body, 47% of the body, 3.5 × 10¹¹ t); Carbon dioxide (whole body, 11% of the body, 8.0 × 10¹⁰ t); Lean ammonia (whole body, 0.58% of the ice, 4.4 × 10¹¹ t); Carbonaceous rock (whole body, 2% carbon, 3.0 × 10¹¹ t); Salts (whole body, 13% of the body, 1.5 × 10¹⁰ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 49.18 to 61.78 AU | kuiper | 0.15 M⊕ | 720 million / 8.5 million / 8,500 | 520 km | 95% icy, 5% metal | 0.09, 9.0° |

Named small bodies: 27 asteroids, 1 dwarf planet, 5 comets (outer belt: dwarf planet 1, outer belt: asteroid 27, comet: comet 5); 16 melted at least partly, 2 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Kiliakas A-1 | dwarf planet, outer belt | 52.2 AU, 0.10 | 520 | full | Silicate rock (whole body, 73% of the body, 1.7 × 10¹⁸ t) |
| Kiliakas A-2 | asteroid, outer belt | 49.6 AU, 0.08 | 243 | partial | Water ice (whole body, 15% of the body, 1.3 × 10¹⁶ t); Carbon dioxide (whole body, 42% of the body, 3.5 × 10¹⁶ t); Lean ammonia (whole body, 0.77% of the ice, 5.0 × 10¹⁶ t); Carbonaceous rock (whole body, 6.1% carbon, 3.1 × 10¹⁶ t); Salts (whole body, 19% of the body, 1.6 × 10¹⁵ t) |
| Kiliakas A-3 | asteroid, outer belt | 49.5 AU, 0.08 | 133 | partial | Water ice (whole body, 45% of the body, 5.6 × 10¹⁵ t); Carbon dioxide (whole body, 21% of the body, 2.6 × 10¹⁵ t); Lean ammonia (whole body, 1% of the ice, 8.5 × 10¹⁵ t); Carbonaceous rock (whole body, 3.8% carbon, 4.0 × 10¹⁵ t); Salts (whole body, 34% of the body, 2.5 × 10¹⁴ t) |
| Kiliakas A-4 | asteroid, outer belt | 54.0 AU, 0.12 | 110 | partial | Water ice (whole body, 56% of the body, 3.2 × 10¹⁵ t); Carbon dioxide (whole body, 8.7% of the body, 5.0 × 10¹⁴ t); Lean ammonia (whole body, 0.67% of the ice, 3.8 × 10¹⁵ t); Carbonaceous rock (whole body, 3.4% carbon, 1.9 × 10¹⁵ t); Salts (whole body, 11% of the body, 1.1 × 10¹⁴ t) |
| Kiliakas A-5 | asteroid, outer belt | 56.1 AU, 0.10 | 90 | partial | Water ice (whole body, 43% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (whole body, 15% of the body, 4.9 × 10¹⁴ t); Lean ammonia (whole body, 0.76% of the ice, 2.0 × 10¹⁵ t); Carbonaceous rock (whole body, 1.8% carbon, 1.4 × 10¹⁵ t) |

Rich deposits on small bodies: iron-nickel on 2, platinum-group ore on 2.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Kiliakas I**: 29 yr: A core formed at 0.17 AU, 4.50 M⊕ of solids · 20 Myr: Asteroids and comets brought water, 0.00188 M⊕ · 2.5 Gyr: The star's tides rounded its orbit from e 0.005 to 0.005 · 2 large impacts, the largest crater 1474 km
- **Kiliakas II**: 37 yr: A core formed at 0.26 AU, 1.42 M⊕ of solids · 10 Myr: Volcanoes became active · 48 Myr: Asteroids and comets brought water, 0.00225 M⊕ · 369 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 540 Myr: The last of the water escaped to space · 3 large impacts, the largest crater 951 km
- **Kiliakas III**: 554 yr: A core formed at 0.53 AU, 4.00 M⊕ of solids · 10 Myr: The surface water boiled · 66 Myr: Asteroids and comets brought water, 0.0107 M⊕
- **Kiliakas IV**: 3.3 kyr: A core formed at 0.90 AU, 4.70 M⊕ of solids · 10 Myr: The surface ice melted into seas · 46 Myr: Asteroids and comets brought water, 0.00250 M⊕
- **Kiliakas V**: 8.7 kyr: A core formed at 1.29 AU, 2.20 M⊕ of solids · 10 Myr: The surface ice melted into seas · 24 Myr: Asteroids and comets brought water, 0.00214 M⊕ · 2 large impacts, the largest crater 1939 km
- **Kiliakas VI**: 56 kyr: A core formed at 3.64 AU, 21.3 M⊕ of solids · 56 kyr: It gathered gas into a gas giant of 485 M⊕ · 14 Myr: A moon that came too close was torn apart into rings
- Kiliakas VI a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 18 Myr: The last of the atmosphere was lost · 446 Myr: The volcanoes fell silent
- Kiliakas VI b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 21 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 170 km
- Kiliakas VI c: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 55 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 163 km
- Kiliakas VI d: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 143 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 832 km
- **Kiliakas VII**: 1.7 Myr: A core formed at 11.52 AU, 25.2 M⊕ of solids · 1.7 Myr: It gathered gas into a gas giant of 75.4 M⊕
- Kiliakas VII a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 118 Myr: The last of the atmosphere was lost · 173 Myr: The volcanoes fell silent · 1.2 Gyr: Life began in the ocean under the ice · 3 large impacts, the largest crater 554 km
- Kiliakas VII b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 38 Myr: The last of the atmosphere was lost · 1.2 Gyr: Life began in the ocean under the ice · 3 large impacts, the largest crater 785 km
- Kiliakas VII c: 10 Myr: An ocean formed under the ice · 46 Myr: An atmosphere gathered · 67 Myr: The last of the atmosphere was lost · 2.5 Gyr: The ocean under the ice froze solid · 3 large impacts, the largest crater 1009 km
- Kiliakas VII d: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 173 Myr: The last of the atmosphere was lost · 1.2 Gyr: Life began in the ocean under the ice
- **Kiliakas VIII**: 2.8 Myr: A core formed at 21.65 AU, 27.1 M⊕ of solids · 2.8 Myr: It gathered gas into an ice giant of 30.3 M⊕
- Kiliakas VIII a: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 15 Myr: The last of the atmosphere was lost · 1.2 Gyr: Life began in the ocean under the ice · 3 large impacts, the largest crater 560 km
- Kiliakas VIII b: 789 Myr: Some of its rock sank through its melted ice · 2 large impacts, the largest crater 640 km
- Kiliakas VIII c: 10 Myr: An ocean formed under the ice · 67 Myr: An atmosphere gathered · 81 Myr: The last of the atmosphere was lost · 1.2 Gyr: Life began in the ocean under the ice · 2.0 Gyr: The ocean under the ice froze solid · 2.0 Gyr: Life under the ice died out as its ocean froze · 3 large impacts, the largest crater 795 km
- Kiliakas VIII d: 10 Myr: An ocean formed under the ice · 1.7 Gyr: The ocean under the ice froze solid
- **Kiliakas IX**: 19 Myr: A core formed at 40.86 AU, 22.1 M⊕ of solids · 19 Myr: It gathered gas into an ice giant of 23.6 M⊕
- Kiliakas IX a: 21 Myr: Volcanoes became active · 21 Myr: An ocean formed under the ice · 21 Myr: An atmosphere gathered · 26 Myr: The volcanoes fell silent · 26 Myr: The last of the atmosphere was lost · 1.0 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 475 km
- Kiliakas IX b: 21 Myr: An ocean formed under the ice · 446 Myr: The ocean under the ice froze solid
- Kiliakas IX c: 21 Myr: An ocean formed under the ice · 446 Myr: The ocean under the ice froze solid · 2 large impacts, the largest crater 293 km
- Kiliakas IX d: 1 large impact, the largest crater 166 km

<a id="seed-8"></a>

## Cirindei (`seed-8`)

Seed `seed-8` · generator 11 · age 5.87 Gyr · migration: Compact chain

Cirindei is an M (red dwarf) star of 0.48 M☉, 5.87 Gyr old, with 7 planets (4 rocky and 3 icy), no moons, 34 asteroids, 2 dwarf planets, 7 comets. The planets drifted inward and packed close to the star. Of note: oceans under ice on Cirindei V and Cirindei VI.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.484 M☉ |
| Luminosity | 0.0407 L☉ |
| Radius | 0.56 R☉ |
| Temperature | 3464 K |
| Age; main-sequence lifetime | 5.87 Gyr; 119.03 Gyr |
| Metallicity | 0.91 × Sun |
| Early heat (²⁶Al) | 0.60 × Sun |
| Element mix (× Sun) | phosphorus 0.65, sulfur 0.89, C/O 0.99, uranium and thorium 0.78 |
| Disk | 0.0011 M☉, 0.016 AU to 35.2 AU, gas gone at 8.6 Myr |
| Ice lines | water 0.55 AU, ammonia 2.19 AU, carbon dioxide 2.47 AU, methane 17.6 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Cirindei I** | rocky, locked | 0.025 AU | 0.000 | 0.6° | 2.03 d | 0.0741 M⊕ | 3,124 | 3.47 | 730 K | 62% rock, 38% iron |
| **Cirindei II** | rocky, locked | 0.029 AU | 0.000 | 1.7° | 2.53 d | 0.0709 M⊕ | 3,077 | 3.47 | 677 K | 61% rock, 39% iron |
| **Cirindei III** | rocky, locked | 0.033 AU | 0.000 | 3.9° | 3.17 d | 0.097 M⊕ | 3,408 | 3.49 | 629 K | 69% rock, 31% iron |
| **Cirindei IV** | rocky, locked | 0.040 AU | 0.000 | 5.0° | 4.22 d | 0.236 M⊕ | 4,279 | 4.29 | 571 K | 63% rock, 37% iron |
| **Cirindei V** | icy | 3.16 AU | 0.144 | 2.2° | 8.06 yr | 1.51 M⊕ | 9,711 | 2.36 | 65 K | 58% water, 21% rock, 12% other ices, 9% iron |
| **Cirindei VI** | icy | 4.32 AU | 0.035 | 1.2° | 12.9 yr | 0.865 M⊕ | 8,112 | 2.31 | 55 K | 51% water, 29% rock, 10% iron, 10% other ices |
| **Cirindei VII** | icy | 7.98 AU | 0.088 | 4.2° | 32.4 yr | 0.0742 M⊕ | 4,150 | 1.48 | 41 K | 54% water, 23% rock, 13% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Cirindei I** | cratered | about 3.7 billion years | None | 772 K | none | none |  | none | 0.02 × Earth’s, radioactive |  |  |
| **Cirindei II** | cratered | about 4.9 billion years | None | 717 K | none | none |  | none | 0.04 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Cirindei III** | cratered | about 4 billion years | None | 666 K | none | none |  | none | 0.06 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Cirindei IV** | cratered | about 2.5 billion years | None | 605 K | none | none |  | none | 0.14 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Cirindei V** | icy | renewed today | Nitrogen, 95.9 mbar | 62 K | under ice | global |  | none | 0.23 × Earth’s, radioactive | separated into rock and ice |  |
| **Cirindei VI** | icy | renewed today | Nitrogen, 10.3 mbar | 52 K | under ice | global |  | none | 0.22 × Earth’s, radioactive | separated into rock and ice |  |
| **Cirindei VII** | old ice | about 3.8 billion years | None | 38 K | none | global |  | none | 0.01 × Earth’s, radioactive | partly separated |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Cirindei I** | A planet of cratered rock |  |  |
| **Cirindei II** | A planet of cratered rock, stripped of most of its ice, separated into rock and ice |  |  |
| **Cirindei III** | A planet of cratered rock, stripped of most of its ice, separated into rock and ice |  |  |
| **Cirindei IV** | A planet of cratered rock, stripped of most of its ice, separated into rock and ice |  |  |
| **Cirindei V** | A planet under 95.9 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Cirindei VI** | A planet under 10.3 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Cirindei VII** | A planet of old ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Cirindei I** | Silicate rock (crust, 62% of the body, 3.7 × 10¹⁷ t); Lean rare-earth ore (crust, 0.065% rare earths, 1.5 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 5.0 × 10¹⁴ t) |
| **Cirindei II** | Silicate rock (crust, 61% of the body, 3.6 × 10¹⁷ t); Lean rare-earth ore (crust, 0.2% rare earths, 2.1 × 10¹⁵ t); Lean uranium ore (crust, 0.0013% uranium, 2.9 × 10¹⁴ t); Salts (old sea beds, 48% of the body, 3.2 × 10¹³ t) |
| **Cirindei III** | Silicate rock (crust, 69% of the body, 4.4 × 10¹⁷ t); Lean rare-earth ore (crust, 0.18% rare earths, 7.7 × 10¹⁴ t); Lean uranium ore (crust, 0.0056% uranium, 1.4 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 1.2 × 10¹⁵ t); Salts (old sea beds, 5.4% of the body, 8.3 × 10¹² t) |
| **Cirindei IV** | Silicate rock (crust, 63% of the body, 6.9 × 10¹⁷ t); Lean rare-earth ore (crust, 0.13% rare earths, 3.2 × 10¹⁵ t); Lean uranium ore (crust, 0.0021% uranium, 4.3 × 10¹⁴ t); Lean phosphate (crust, 1.4% phosphorus, 1.4 × 10¹⁵ t); Salts (old sea beds, 29% of the body, 7.8 × 10¹² t) |
| **Cirindei V** | Water ice (surface ice, 57% of the body, 6.3 × 10¹⁷ t); Carbon dioxide (surface ice, 11% of the body, 1.2 × 10¹⁷ t); Lean ammonia (surface ice, 1% of the ice, 7.7 × 10¹⁷ t) |
| **Cirindei VI** | Water ice (surface ice, 50% of the body, 3.8 × 10¹⁷ t); Carbon dioxide (surface ice, 9.8% of the body, 7.6 × 10¹⁶ t); Methane (surface ice, 0.66% of the body, 5.0 × 10¹⁵ t); Lean ammonia (surface ice, 1.1% of the ice, 4.7 × 10¹⁷ t); Salts (ocean under ice, 17% of the body, 8.3 × 10¹⁸ t) |
| **Cirindei VII** | Water ice (surface ice, 54% of the body, 1.1 × 10¹⁷ t); Carbon dioxide (surface ice, 9.4% of the body, 1.9 × 10¹⁶ t); Methane (surface ice, 0.62% of the body, 1.3 × 10¹⁵ t); Lean ammonia (surface ice, 1.4% of the ice, 1.3 × 10¹⁷ t); Nitrogen (surface ice, 86% of the body, 4.2 × 10¹⁵ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 1.00 to 2.50 AU | asteroid | 1.4 × 10⁻⁵ M⊕ | 76,000 / 470 / 2 | 161 km | 93% carbon-rich, 5% metal, 2% icy | 0.10, 5.9° |
| Outer belt 8.92 to 17.84 AU | kuiper | 0.015 M⊕ | 100 million / 790,000 / 1,400 | 556 km | 95% icy, 5% metal | 0.14, 6.8° |

Named small bodies: 34 asteroids, 2 dwarf planets, 7 comets (outer belt: dwarf planet 2, inner belt: asteroid 13, outer belt: asteroid 19, stray: asteroid 2, comet: comet 7); 5 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Cirindei A-1 | dwarf planet, outer belt | 17.1 AU, 0.27 | 556 | none | Water ice (whole body, 48% of the body, 4.6 × 10¹⁷ t); Carbon dioxide (whole body, 14% of the body, 1.3 × 10¹⁷ t); Lean ammonia (whole body, 0.56% of the ice, 6.1 × 10¹⁷ t); Carbonaceous rock (whole body, 1.7% carbon, 3.4 × 10¹⁷ t) |
| Cirindei A-2 | dwarf planet, outer belt | 11.6 AU, 0.05 | 476 | partial | Water ice (whole body, 57% of the body, 3.3 × 10¹⁷ t); Carbon dioxide (whole body, 7.3% of the body, 4.3 × 10¹⁶ t); Lean ammonia (whole body, 0.52% of the ice, 3.8 × 10¹⁷ t); Carbonaceous rock (whole body, 1.3% carbon, 2.0 × 10¹⁷ t) |
| Cirindei A-3 | asteroid, inner belt | 1.81 AU, 0.06 | 161 | none | Water ice (whole body, 53% of the body, 1.4 × 10¹⁶ t); Carbonaceous rock (whole body, 2.6% carbon, 1.2 × 10¹⁶ t) |
| Cirindei A-4 | asteroid, inner belt | 1.80 AU, 0.16 | 147 | none | Water ice (whole body, 58% of the body, 1.1 × 10¹⁶ t); Carbonaceous rock (whole body, 5.8% carbon, 7.7 × 10¹⁵ t) |
| Cirindei A-5 | asteroid, outer belt | 16.1 AU, 0.14 | 114 | none | Water ice (whole body, 57% of the body, 3.7 × 10¹⁵ t); Carbon dioxide (whole body, 6.2% of the body, 4.0 × 10¹⁴ t); Lean ammonia (whole body, 0.55% of the ice, 4.2 × 10¹⁵ t); Carbonaceous rock (whole body, 4.2% carbon, 2.3 × 10¹⁵ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Cirindei I**: 18 kyr: A core formed at 0.38 AU, 0.0741 M⊕ of solids · 8.6 Myr: It migrated from 0.38 AU to 0.025 AU · 10 Myr: Volcanoes became active · 15 Myr: The star's tides rounded its orbit from e 0.041 to 0.000 · 19 Myr: The last of the water escaped to space · 37 Myr: The last of the atmosphere was lost · 54 Myr: Asteroids and comets brought water, 1.17e-6 M⊕ · 337 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.4 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1544 km
- **Cirindei II**: 30 kyr: A core formed at 0.61 AU, 0.202 M⊕ of solids · 8.6 Myr: It migrated from 0.61 AU to 0.029 AU · 10 Myr: Volcanoes became active · 11 Myr: The star's tides rounded its orbit from e 0.024 to 0.000 · 30 Myr: Steam condensed into seas · 37 Myr: The oceans boiled in a runaway greenhouse · 47 Myr: The surface grew hot enough to melt into lava · 523 Myr: The lava surface cooled and set into rock · 811 Myr: The last of the water escaped to space · 811 Myr: The last of the atmosphere was lost · 1.0 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1049 km
- **Cirindei III**: 249 kyr: A core formed at 0.96 AU, 0.236 M⊕ of solids · 8.6 Myr: It migrated from 0.96 AU to 0.033 AU · 10 Myr: Volcanoes became active · 16 Myr: The star's tides rounded its orbit from e 0.045 to 0.000 · 37 Myr: Steam condensed into seas · 47 Myr: The oceans boiled in a runaway greenhouse · 58 Myr: The surface grew hot enough to melt into lava · 523 Myr: The lava surface cooled and set into rock · 811 Myr: The last of the water escaped to space · 811 Myr: The last of the atmosphere was lost · 2.0 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 128 km
- **Cirindei IV**: 729 kyr: A core formed at 1.60 AU, 0.616 M⊕ of solids · 8.6 Myr: It migrated from 1.60 AU to 0.040 AU · 10 Myr: Volcanoes became active · 26 Myr: The star's tides rounded its orbit from e 0.010 to 0.000 · 112 Myr: Steam condensed into seas · 140 Myr: The oceans boiled in a runaway greenhouse · 174 Myr: The surface grew hot enough to melt into lava · 651 Myr: The lava surface cooled and set into rock · 1.0 Gyr: The last of the water escaped to space · 1.0 Gyr: The last of the atmosphere was lost · 3.8 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 728 km
- **Cirindei V**: 5.2 Myr: A core formed at 3.16 AU, 1.51 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 5.9 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 300 km
- **Cirindei VI**: 10 Myr: A core formed at 4.32 AU, 0.865 M⊕ of solids · 12 Myr: Volcanoes became active · 12 Myr: An ocean formed under the ice · 5.9 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 162 km
- **Cirindei VII**: 30 Myr: A core formed at 7.98 AU, 0.0742 M⊕ of solids · 30 Myr: An ocean formed under the ice · 30 Myr: An atmosphere gathered · 37 Myr: The last of the atmosphere was lost · 5.9 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 543 km

<a id="seed-13"></a>

## Arever (`seed-13`)

Seed `seed-13` · generator 11 · age 1.31 Gyr · migration: None

Arever is a G (yellow dwarf) star of 1.01 M☉, 1.31 Gyr old, with 9 planets (4 sub-Neptunes, 1 rocky, 1 gas giant and 3 ice giants), 21 moons (14 large enough to have a world), 36 asteroids, 9 comets. The planets stayed about where they formed. Of note: surface water on Arever IV; surface life on Arever IV; life under the ice of Arever VII b, Arever VII c, Arever VIII b and Arever VIII c; oceans under ice on Arever VI b, Arever VI c, Arever VI d, Arever VI e, Arever VII b, Arever VII c, Arever VII d, Arever VIII b, Arever VIII c and Arever IX a; 0.1 bar or more of nitrogen on Arever IV; active volcanoes on Arever IV; resonant chains of moons round Arever VI and Arever VIII; rings round Arever III, Arever VI, Arever VII, Arever VIII and Arever IX.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 1.014 M☉ |
| Luminosity | 1.06 L☉ |
| Radius | 1.01 R☉ |
| Temperature | 5839 K |
| Age; main-sequence lifetime | 1.31 Gyr; 9.53 Gyr |
| Metallicity | 0.93 × Sun |
| Early heat (²⁶Al) | 2.79 × Sun |
| Element mix (× Sun) | phosphorus 0.79, sulfur 0.67, C/O 0.80, uranium and thorium 1.09 |
| Disk | 0.022 M☉, 0.076 AU to 56.8 AU, gas gone at 1.3 Myr |
| Ice lines | water 2.80 AU, ammonia 11.2 AU, carbon dioxide 12.6 AU, methane 89.8 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Arever I** | sub-Neptune, locked | 0.38 AU | 0.067 | 5.5° | 83.5 d | 3.01 M⊕ | 17,332 | 0.82 | 422 K | 63% rock, 35% iron, 2% gas; hydrogen envelope 1.9% of the mass |
| **Arever II** | sub-Neptune | 0.69 AU | 0.040 | 3.0° | 210 d | 5.95 M⊕ | 16,481 | 1.89 | 311 K | 71% rock, 27% iron, 2% gas; hydrogen envelope 1.6% of the mass |
| ↳ Arever II a | capture moon, small | 21.2 Rp (348,850 km) | 0.486 | 58.1° | 9.73 d | 6.8 × 10¹⁷ kg | 36 | 3.42 |  | 60% rock, 40% iron |
| ↳ Arever II b | capture moon, small | 45.8 Rp (754,938 km) | 0.160 | 127.7° | 31 d | 1.2 × 10¹⁷ kg | 20 | 3.39 |  | 61% rock, 39% iron |
| **Arever III** | sub-Neptune | 1.15 AU | 0.030 | 2.7° | 446 d | 6.43 M⊕ | 12,885 | 4.29 | 242 K | 61% rock, 39% iron; hydrogen envelope 0.38% of the mass |
| **Arever IV** | rocky | 1.58 AU | 0.040 | 1.5° | 723 d | 1.62 M⊕ | 7,324 | 5.87 | 206 K | 71% rock, 29% iron |
| **Arever V** | sub-Neptune | 2.21 AU | 0.074 | 1.0° | 3.26 yr | 8.92 M⊕ | 14,518 | 4.16 | 174 K | 66% rock, 34% iron; hydrogen envelope 0.72% of the mass |
| **Arever VI** | gas giant | 5.19 AU | 0.078 | 4.2° | 11.7 yr | 268 M⊕ | 71,962 | 1.02 | 114 K | 93% gas, 5% water, 2% rock |
| ↳ Arever VI a | disk moon | 5.76 Rp (414,708 km) | 0.002 | 0.5° | 1.88 d | 4.1 × 10²² kg (0.00689 M⊕) | 1,327 | 4.21 |  | 63% rock, 37% iron |
| ↳ Arever VI b | disk moon | 9.32 Rp (671,038 km) | 0.006 | 0.7° | 3.87 d | 2.4 × 10²² kg (0.00409 M⊕) | 1,460 | 1.87 |  | 43% rock, 36% water, 22% iron |
| ↳ Arever VI c | disk moon | 12.4 Rp (894,514 km) | 0.009 | 0.6° | 5.96 d | 1.8 × 10²² kg (0.00308 M⊕) | 1,480 | 1.35 |  | 61% water, 25% rock, 13% iron |
| ↳ Arever VI d | disk moon | 18.8 Rp (1,353,939 km) | 0.002 | 0.2° | 11.1 d | 5.8 × 10²² kg (0.00971 M⊕) | 2,103 | 1.49 |  | 53% water, 33% rock, 14% iron |
| ↳ Arever VI e | disk moon | 28.5 Rp (2,049,782 km) | 0.004 | 0.4° | 20.7 d | 4.7 × 10²² kg (0.00792 M⊕) | 2,051 | 1.31 |  | 65% water, 22% rock, 14% iron |
| ↳ Arever VI f | capture moon, small | 107 Rp (7,683,410 km) | 0.150 | 51.1° | 150 d | 2.4 × 10¹⁷ kg | 38 | 1.07 |  | 62% water, 26% rock, 12% iron |
| ↳ Arever VI g | capture moon, small | 112 Rp (8,030,593 km) | 0.144 | 127.6° | 160 d | 3.1 × 10¹⁸ kg | 87 | 1.15 |  | 56% water, 27% rock, 17% iron |
| ↳ Arever VI h | capture moon, small | 180 Rp (12,971,228 km) | 0.335 | 157.4° | 329 d | 6.8 × 10¹⁷ kg | 53 | 1.11 |  | 59% water, 27% rock, 14% iron |
| **Arever VII** | ice giant | 12.0 AU | 0.071 | 3.9° | 41.2 yr | 23.7 M⊕ | 25,656 | 2.00 | 75 K | 47% water, 31% rock, 12% iron, 5% gas, 5% other ices |
| ↳ Arever VII a | disk moon | 5.67 Rp (145,592 km) | 0.000 | 0.7° | 1.31 d | 2.0 × 10²¹ kg | 492 | 4.07 |  | 67% rock, 33% iron |
| ↳ Arever VII b | disk moon | 11 Rp (283,275 km) | 0.007 | 1.0° | 3.57 d | 4.6 × 10²¹ kg | 920 | 1.41 |  | 53% water, 26% rock, 16% iron, 5% other ices |
| ↳ Arever VII c | disk moon | 16.9 Rp (432,934 km) | 0.008 | 0.8° | 6.74 d | 5.1 × 10²¹ kg | 976 | 1.32 |  | 58% water, 26% rock, 10% iron, 6% other ices |
| ↳ Arever VII d | disk moon | 26.1 Rp (670,568 km) | 0.001 | 0.4° | 13 d | 5.1 × 10²¹ kg | 955 | 1.39 |  | 54% water, 27% rock, 14% iron, 5% other ices |
| **Arever VIII** | ice giant | 19.1 AU | 0.065 | 2.1° | 83 yr | 27.1 M⊕ | 28,720 | 1.63 | 59 K | 47% water, 26% rock, 12% iron, 9% other ices, 6% gas |
| ↳ Arever VIII a | disk moon | 5.33 Rp (153,109 km) | 0.006 | 0.6° | 1.33 d | 5.8 × 10²¹ kg | 706 | 3.90 |  | 73% rock, 27% iron |
| ↳ Arever VIII b | disk moon | 8.57 Rp (246,010 km) | 0.007 | 0.5° | 2.7 d | 4.9 × 10²¹ kg | 910 | 1.56 |  | 41% water, 37% rock, 14% iron, 8% other ices |
| ↳ Arever VIII c | disk moon | 13.8 Rp (397,179 km) | 0.002 | 0.3° | 5.54 d | 4.7 × 10²¹ kg | 947 | 1.31 |  | 54% water, 27% rock, 11% other ices, 9% iron |
| ↳ Arever VIII d | disk moon | 22.2 Rp (637,737 km) | 0.006 | 0.2° | 11.3 d | 2.6 × 10²¹ kg | 798 | 1.24 |  | 58% water, 21% rock, 12% other ices, 9% iron |
| ↳ Arever VIII e | capture moon, small | 357 Rp (10,254,636 km) | 0.125 | 40.8° | 727 d | 2.1 × 10¹⁷ kg | 36 | 1.07 |  | 52% water, 26% rock, 11% iron, 10% other ices |
| ↳ Arever VIII f | capture moon, small | 737 Rp (21,156,096 km) | 0.334 | 30.7° | 5.9 yr | 8.5 × 10¹⁴ kg | 5.8 | 1.03 |  | 56% water, 20% rock, 13% iron, 11% other ices |
| **Arever IX** | ice giant | 30.7 AU | 0.038 | 1.8° | 169 yr | 19.4 M⊕ | 26,611 | 1.47 | 47 K | 51% water, 19% rock, 11% gas, 10% other ices, 8% iron |
| ↳ Arever IX a | capture moon | 18.1 Rp (482,798 km) | 0.009 | 156.7° | 8.76 d | 3.0 × 10²² kg (0.00498 M⊕) | 1,729 | 1.37 |  | 51% water, 24% rock, 15% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Arever I** | gaseous |  | Hydrogen (no surface) | 634 K at 1 bar | none | none |  | none | 5.60 × Earth’s, radioactive |  |  |
| **Arever II** | gaseous |  | Hydrogen (no surface) | 466 K at 1 bar | none | none |  | none | 5.90 × Earth’s, radioactive |  |  |
| **Arever III** | gaseous |  | Hydrogen (no surface) | 362 K at 1 bar | none | none |  | none | 5.90 × Earth’s, radioactive |  |  |
| **Arever IV** | continental | renewed today | Carbon dioxide, 7.25 bar, with 22% nitrogen | 290 K | surface | none | yes | simple | 4.30 × Earth’s, radioactive |  |  |
| **Arever V** | gaseous |  | Hydrogen (no surface) | 261 K at 1 bar | none | none |  | none | 5.90 × Earth’s, radioactive |  |  |
| **Arever VI** | gaseous |  | Hydrogen (no surface) | 171 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arever VI a | cratered | about 670 million years | None | 120 K | none | none |  | none | 0.08 × Earth’s, radioactive | once tidally heated, dark trailing side |  |
| ↳ Arever VI b | icy | about 680 million years | None | 96 K | under ice | global |  | none | 0.03 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Arever VI c | old ice | about 1.2 billion years | None | 107 K | under ice | global |  | none | 0.01 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Arever VI d | icy | about 580 million years | None | 96 K | under ice | global |  | none | 0.05 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Arever VI e | old ice | about 1.1 billion years | None | 112 K | under ice | global |  | none | 0.03 × Earth’s, radioactive | separated into rock and ice, dark leading side |  |
| **Arever VII** | gaseous |  | Hydrogen (no surface) | 112 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arever VII a | cratered | about 1.2 billion years | None | 79 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Arever VII b | icy | about 150 million years | None | 70 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arever VII c | old ice | about 1.3 billion years | None | 70 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Arever VII d | icy | about 810 million years | None | 63 K | under ice | global |  | none | Under 0.01 × Earth’s | separated into rock and ice |  |
| **Arever VIII** | gaseous |  | Hydrogen (no surface) | 89 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arever VIII a | cratered | about 420 million years | None | 63 K | none | none |  | none | 0.01 × Earth’s, partly tidal | once tidally heated |  |
| ↳ Arever VIII b | icy | about 410 million years | None | 50 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | once tidally heated, separated into rock and ice |  |
| ↳ Arever VIII c | old ice | about 1.3 billion years | None | 56 K | under ice | global |  | under the ice | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Arever VIII d | old ice | about 1.3 billion years | None | 62 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Arever IX** | gaseous |  | Hydrogen (no surface) | 70 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arever IX a | old ice | about 1.2 billion years | Nitrogen, 0.0068 mbar | 44 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | partly separated |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Arever I** | A sub-Neptune |  |  |
| **Arever II** | A sub-Neptune |  |  |
| **Arever III** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.0 planet radii, origin: dust, 1.1 × 10⁹ kg, τ 0.000017 |
| **Arever IV** | A volcanic planet under 7.25 bar of carbon dioxide and nitrogen, with oceans and continents |  |  |
| **Arever V** | A sub-Neptune |  |  |
| **Arever VI** | A gas giant |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 2.8 × 10¹² kg, τ 0.000041 |
| ↳ Arever VI a | A once tidally heated moon of cratered rock, dark on its trailing side | innermost, forced e 0.0030, broke 852 Myr ago |  |
| ↳ Arever VI b | A moon with an ocean under young ice, dark on its trailing side, separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0055, broke 852 Myr ago |  |
| ↳ Arever VI c | A moon with an ocean under old ice, dark on its trailing side, separated into rock and ice | 3 : 2 with the moon inside, forced e 0.0057, broke 852 Myr ago |  |
| ↳ Arever VI d | A large moon with an ocean under young ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Arever VI e | A large moon with an ocean under old ice, dark on its leading side, separated into rock and ice |  |  |
| **Arever VII** | An ice giant |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 8.5 × 10¹⁰ kg, τ 0.00018 |
| ↳ Arever VII a | A small moon of cratered rock |  |  |
| ↳ Arever VII b | A moon with an ocean under young ice, partly separated into rock and ice |  |  |
| ↳ Arever VII c | A moon with an ocean under old ice, separated into rock and ice |  |  |
| ↳ Arever VII d | A moon with an ocean under young ice, separated into rock and ice |  |  |
| **Arever VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.9 planet radii, origin: dust, 1.4 × 10⁹ kg, τ 0.0000012 |
| ↳ Arever VIII a | A small, once tidally heated moon of cratered rock | innermost, forced e 0.0075, broke 603 Myr ago |  |
| ↳ Arever VIII b | A once tidally heated moon with an ocean under young ice, separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0075, broke 603 Myr ago |  |
| ↳ Arever VIII c | A moon with an ocean under old ice, separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0072, broke 603 Myr ago |  |
| ↳ Arever VIII d | A small moon of old, dark ice, never separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0040, broke 603 Myr ago |  |
| **Arever IX** | An ice giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 1.6 × 10¹¹ kg, τ 0.000012 |
| ↳ Arever IX a | A moon with an ocean under old ice, partly separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| ↳ Arever II a | Silicate rock (whole body, 60% of the body, 4.1 × 10¹⁴ t); Lean iron-nickel (whole body, 5.1% metal, 6.8 × 10¹⁴ t) |
| ↳ Arever II b | Silicate rock (whole body, 61% of the body, 7.1 × 10¹³ t); Lean iron-nickel (whole body, 19% metal, 1.2 × 10¹⁴ t) |
| **Arever IV** | Carbon dioxide (air, 78% of the air, 3.2 × 10¹⁶ t); Nitrogen (air, 22% of the air, 9.0 × 10¹⁵ t); Silicate rock (crust, 71% of the body, 2.0 × 10¹⁸ t); **Rich sulfide ore (crust, 2.2% copper, 1.3 × 10¹⁵ t)**; Lean sulfide ore (crust, 1% copper, 4.0 × 10¹⁵ t); **Rich phosphate (old sea beds, 13% phosphorus, 8.8 × 10¹³ t)**; Salts (old sea beds, 16% of the body, 2.5 × 10¹³ t) |
| ↳ Arever VI a | Silicate rock (crust, 63% of the body, 6.6 × 10¹⁶ t); **Rich light-metal ore (lava plains, 9.6% light metals, 2.0 × 10¹⁴ t)**; Lean light-metal ore (crust, 6.9% light metals, 1.5 × 10¹⁴ t); Lean rare-earth ore (crust, 0.094% rare earths, 3.5 × 10¹⁴ t); Lean uranium ore (crust, 0.0019% uranium, 1.4 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 6.4 × 10¹³ t) |
| ↳ Arever VI b | Water ice (surface ice, 36% of the body, 8.9 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.0032% phosphorus, 2.7 × 10¹⁷ t); Salts (ocean under ice, 18% of the body, 2.7 × 10¹⁷ t) |
| ↳ Arever VI c | Water ice (surface ice, 61% of the body, 1.6 × 10¹⁶ t); Lean phosphate (ocean under ice, 0.022% phosphorus, 2.8 × 10¹⁷ t) |
| ↳ Arever VI d | Water ice (surface ice, 52% of the body, 2.7 × 10¹⁶ t); Salts (ocean under ice, 9% of the body, 5.6 × 10¹⁷ t) |
| ↳ Arever VI e | Water ice (surface ice, 65% of the body, 3.2 × 10¹⁶ t) |
| ↳ Arever VI f | Water ice (whole body, 62% of the body, 1.5 × 10¹⁴ t); Carbonaceous rock (whole body, 5.3% carbon, 9.1 × 10¹³ t); Salts (whole body, 25% of the body, 4.8 × 10¹² t) |
| ↳ Arever VI g | Water ice (whole body, 56% of the body, 1.8 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 1.4 × 10¹⁵ t) |
| ↳ Arever VI h | Water ice (whole body, 59% of the body, 4.0 × 10¹⁴ t); Carbonaceous rock (whole body, 3% carbon, 2.8 × 10¹⁴ t) |
| ↳ Arever VII a | Water ice (polar craters, 12% of the body, 4.9 × 10⁹ t); Silicate rock (crust, 67% of the body, 9.1 × 10¹⁵ t); Lean light-metal ore (crust, 5.3% light metals, 5.5 × 10¹² t) |
| ↳ Arever VII b | Water ice (surface ice, 57% of the body, 5.6 × 10¹⁵ t); Carbon dioxide (surface ice, 0.49% of the body, 4.9 × 10¹³ t); **Rich ammonia (ocean under ice, 5.1% of the ice, 1.1 × 10¹⁷ t)**; Lean ammonia (surface ice, 0.56% of the ice, 5.7 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.015% phosphorus, 1.1 × 10¹⁷ t) |
| ↳ Arever VII c | Water ice (surface ice, 62% of the body, 6.9 × 10¹⁵ t); Carbon dioxide (surface ice, 0.79% of the body, 8.8 × 10¹³ t); **Rich ammonia (ocean under ice, 7.4% of the ice, 1.2 × 10¹⁷ t)**; Lean ammonia (surface ice, 1.2% of the ice, 7.1 × 10¹⁵ t) |
| ↳ Arever VII d | Water ice (surface ice, 58% of the body, 6.2 × 10¹⁵ t); Carbon dioxide (surface ice, 0.55% of the body, 5.8 × 10¹³ t); Lean ammonia (surface ice, 1.3% of the ice, 6.3 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.0098% phosphorus, 1.1 × 10¹⁷ t) |
| ↳ Arever VIII a | Silicate rock (crust, 73% of the body, 1.9 × 10¹⁶ t); **Rich light-metal ore (lava plains, 15% light metals, 2.1 × 10¹³ t)**; Lean light-metal ore (crust, 4.2% light metals, 2.3 × 10¹³ t); Lean sulfide ore (lava plains, 1% copper, 1.5 × 10¹³ t); Lean sulfide ore (impact crater, 0.54% copper, 7.3 × 10¹¹ t); Lean rare-earth ore (crust, 0.14% rare earths, 3.1 × 10¹³ t); Lean uranium ore (crust, 0.0023% uranium, 3.1 × 10¹³ t) |
| ↳ Arever VIII b | Water ice (surface ice, 39% of the body, 3.8 × 10¹⁵ t); Carbon dioxide (surface ice, 8.5% of the body, 8.2 × 10¹⁴ t); Lean ammonia (surface ice, 0.89% of the ice, 4.7 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.0086% phosphorus, 1.0 × 10¹⁷ t); Salts (ocean under ice, 28% of the body, 1.0 × 10¹⁷ t) |
| ↳ Arever VIII c | Water ice (surface ice, 57% of the body, 5.9 × 10¹⁵ t); Carbon dioxide (surface ice, 6.4% of the body, 6.7 × 10¹⁴ t); **Rich ammonia (ocean under ice, 4.1% of the ice, 1.1 × 10¹⁷ t)**; Lean ammonia (surface ice, 0.64% of the ice, 6.7 × 10¹⁵ t) |
| ↳ Arever VIII d | Water ice (surface ice, 65% of the body, 4.9 × 10¹⁵ t); Carbon dioxide (surface ice, 3.7% of the body, 2.8 × 10¹⁴ t); Lean ammonia (surface ice, 1.1% of the ice, 5.2 × 10¹⁵ t); Carbonaceous rock (crust, 4.2% carbon, 2.4 × 10¹⁶ t) |
| ↳ Arever VIII e | Water ice (whole body, 56% of the body, 1.1 × 10¹⁴ t); Carbon dioxide (whole body, 5.7% of the body, 1.2 × 10¹³ t); Lean ammonia (whole body, 1.3% of the ice, 1.3 × 10¹⁴ t); Carbonaceous rock (whole body, 4% carbon, 7.7 × 10¹³ t); Salts (whole body, 6.5% of the body, 4.1 × 10¹² t) |
| ↳ Arever VIII f | Water ice (whole body, 62% of the body, 5.3 × 10¹¹ t); Carbon dioxide (whole body, 3.5% of the body, 3.0 × 10¹⁰ t); Lean ammonia (whole body, 1.4% of the ice, 5.7 × 10¹¹ t); Carbonaceous rock (whole body, 1% carbon, 2.8 × 10¹¹ t); Salts (whole body, 29% of the body, 1.7 × 10¹⁰ t) |
| ↳ Arever IX a | Water ice (surface ice, 47% of the body, 1.6 × 10¹⁶ t); Carbon dioxide (surface ice, 13% of the body, 4.4 × 10¹⁵ t); Methane (surface ice, 0.83% of the body, 2.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.89% of the ice, 2.1 × 10¹⁶ t); Lean phosphate (ocean under ice, 0.048% phosphorus, 3.8 × 10¹⁷ t); Salts (ocean under ice, 22% of the body, 3.8 × 10¹⁷ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 36.11 to 56.76 AU | kuiper | 0.0025 M⊕ | 12 million / 160,000 / 50 | 172 km | 95% icy, 5% metal | 0.12, 7.3° |

Named small bodies: 36 asteroids, 9 comets (outer belt: asteroid 36, comet: comet 9); 32 melted at least partly, 2 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Arever A-1 | asteroid, outer belt | 36.2 AU, 0.07 | 172 | partial | Water ice (whole body, 62% of the body, 1.7 × 10¹⁶ t); Carbon dioxide (whole body, 6.2% of the body, 1.6 × 10¹⁵ t); Lean ammonia (whole body, 0.54% of the ice, 1.9 × 10¹⁶ t); Carbonaceous rock (whole body, 1.5% carbon, 8.1 × 10¹⁵ t) |
| Arever A-2 | asteroid, outer belt | 38.9 AU, 0.04 | 30 | partial | Water ice (whole body, 62% of the body, 7.1 × 10¹³ t); Carbon dioxide (whole body, 3.9% of the body, 4.4 × 10¹² t); Lean ammonia (whole body, 1.5% of the ice, 7.6 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 3.7 × 10¹³ t) |
| Arever A-3 | asteroid, outer belt | 51.9 AU, 0.15 | 29 | partial | Water ice (whole body, 61% of the body, 6.2 × 10¹³ t); Carbon dioxide (whole body, 6% of the body, 6.1 × 10¹² t); Lean ammonia (whole body, 0.7% of the ice, 7.0 × 10¹³ t); Carbonaceous rock (whole body, 4.3% carbon, 3.2 × 10¹³ t); Salts (whole body, 16% of the body, 2.0 × 10¹² t) |
| Arever A-4 | asteroid, outer belt | 48.0 AU, 0.02 | 28 | partial | Water ice (whole body, 52% of the body, 5.1 × 10¹³ t); Carbon dioxide (whole body, 11% of the body, 1.1 × 10¹³ t); Lean ammonia (whole body, 0.74% of the ice, 6.3 × 10¹³ t); Carbonaceous rock (whole body, 4% carbon, 3.6 × 10¹³ t) |
| Arever A-5 | asteroid, outer belt | 54.1 AU, 0.15 | 18 | partial | Water ice (whole body, 59% of the body, 1.6 × 10¹³ t); Carbon dioxide (whole body, 6.8% of the body, 1.8 × 10¹² t); Lean ammonia (whole body, 0.5% of the ice, 1.8 × 10¹³ t); Carbonaceous rock (whole body, 1.4% carbon, 8.6 × 10¹² t) |

Rich deposits on small bodies: iron-nickel on 2, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Arever I**: 354 yr: A core formed at 0.38 AU, 2.95 M⊕ of solids · 75 Myr: Asteroids and comets brought water, 1.89e-4 M⊕
- **Arever II**: 1.5 kyr: A core formed at 0.69 AU, 5.85 M⊕ of solids · 10 Myr: The surface water boiled · 93 Myr: Asteroids and comets brought water, 0.00313 M⊕
- **Arever III**: 6.8 kyr: A core formed at 1.15 AU, 6.40 M⊕ of solids · 10 Myr: The surface ice melted into seas · 28 Myr: Asteroids and comets brought water, 0.00101 M⊕ · 1 large impact, the largest crater 235 km
- **Arever IV**: 18 kyr: A core formed at 1.58 AU, 1.62 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 36 Myr: Asteroids and comets brought water, 3.89e-4 M⊕ · 243 Myr: Plate tectonics began · 341 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: Simple life began in the seas
- **Arever V**: 46 kyr: A core formed at 2.21 AU, 8.86 M⊕ of solids · 96 Myr: Asteroids and comets brought water, 4.70e-4 M⊕ · 2 large impacts, the largest crater 1111 km
- **Arever VI**: 318 kyr: A core formed at 5.19 AU, 18.5 M⊕ of solids · 318 kyr: It gathered gas into a gas giant of 268 M⊕
- Arever VI a: 10 Myr: Volcanoes became active · 10 Myr: The last of the atmosphere was lost · 12 Myr: An atmosphere gathered · 23 Myr: The last of the atmosphere was lost · 341 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 454 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 667 Myr: The volcanoes fell silent
- Arever VI b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 17 Myr: The last of the atmosphere was lost · 454 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1 large impact, the largest crater 161 km
- Arever VI c: 10 Myr: An ocean formed under the ice · 454 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away
- Arever VI d: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 174 Myr: The last of the atmosphere was lost · 2 large impacts, the largest crater 1367 km
- Arever VI e: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 147 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 1011 km
- **Arever VII**: 3.4 Myr: A core formed at 11.99 AU, 22.5 M⊕ of solids · 3.4 Myr: It gathered gas into an ice giant of 23.7 M⊕
- Arever VII a: 1.3 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 313 km
- Arever VII b: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2 large impacts, the largest crater 823 km
- Arever VII c: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2 large impacts, the largest crater 484 km
- Arever VII d: 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 950 km
- **Arever VIII**: 3.8 Myr: A core formed at 19.12 AU, 25.3 M⊕ of solids · 3.8 Myr: It gathered gas into an ice giant of 27.1 M⊕
- Arever VIII a: 10 Myr: Volcanoes became active · 341 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 703 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 933 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 612 km
- Arever VIII b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 23 Myr: The last of the atmosphere was lost · 703 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1.1 Gyr: Life began in the ocean under the ice · 1 large impact, the largest crater 265 km
- Arever VIII c: 10 Myr: An ocean formed under the ice · 703 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1.1 Gyr: Life began in the ocean under the ice
- Arever VIII d: 703 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1 large impact, the largest crater 262 km
- **Arever IX**: 23 Myr: A core formed at 30.68 AU, 17.2 M⊕ of solids · 23 Myr: It gathered gas into an ice giant of 19.4 M⊕
- Arever IX a: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered

<a id="seed-33"></a>

## Pava (`seed-33`)

Seed `seed-33` · generator 11 · age 2.83 Gyr · migration: Grand tack (Pava VII)

Pava is a G (yellow dwarf) star of 0.91 M☉, 2.83 Gyr old, with 8 planets (2 rocky, 4 sub-Neptunes and 2 gas giants), 18 moons (10 large enough to have a world), 27 asteroids, 1 dwarf planet, 6 comets. A giant moved inward, then out again, and thinned the inner system. Of note: oceans under ice on Pava VIII b; 0.1 bar or more of nitrogen on Pava II; active volcanoes on Pava I, Pava II and Pava VII a; resonant chains of moons round Pava VII and Pava VIII; rings round Pava V, Pava VII and Pava VIII.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 0.914 M☉ |
| Luminosity | 0.668 L☉ |
| Radius | 0.931 R☉ |
| Temperature | 5409 K |
| Age; main-sequence lifetime | 2.83 Gyr; 13.68 Gyr |
| Metallicity | 0.86 × Sun |
| Early heat (²⁶Al) | 0.42 × Sun |
| Element mix (× Sun) | phosphorus 0.73, sulfur 1.05, C/O 1.10, uranium and thorium 0.44 |
| Disk | 0.026 M☉, 0.047 AU to 42.5 AU, gas gone at 5.1 Myr |
| Ice lines | water 2.22 AU, ammonia 8.87 AU, carbon dioxide 10.0 AU, methane 71.2 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Pava I** | rocky, locked | 0.095 AU | 0.072 | 7.4° | 11.3 d | 3.04 M⊕ | 8,714 | 6.54 | 746 K | 72% rock, 27% iron |
| **Pava II** | rocky, locked | 0.17 AU | 0.121 | 3.2° | 26.4 d | 3.1 M⊕ | 8,734 | 6.64 | 562 K | 71% rock, 29% iron |
| **Pava III** | sub-Neptune, locked | 0.28 AU | 0.078 | 7.3° | 56.7 d | 2.15 M⊕ | 10,008 | 3.05 | 436 K | 62% rock, 38% iron; hydrogen envelope 0.13% of the mass |
| **Pava IV** | sub-Neptune, locked | 0.46 AU | 0.090 | 4.1° | 120 d | 4.15 M⊕ | 19,453 | 0.80 | 339 K | 72% rock, 24% iron, 4% gas; hydrogen envelope 3.5% of the mass |
| **Pava V** | sub-Neptune | 0.62 AU | 0.042 | 4.6° | 187 d | 4.44 M⊕ | 19,656 | 0.83 | 292 K | 65% rock, 31% iron, 4% gas; hydrogen envelope 4.1% of the mass |
| **Pava VI** | sub-Neptune | 1.12 AU | 0.106 | 4.5° | 450 d | 6.03 M⊕ | 12,394 | 4.52 | 218 K | 73% rock, 27% iron; hydrogen envelope 0.27% of the mass |
| ↳ Pava VI a | capture moon, small | 39.8 Rp (493,240 km) | 0.478 | 155.8° | 16.2 d | 1.1 × 10¹⁸ kg | 44 | 3.11 |  | 74% rock, 26% iron |
| **Pava VII** | gas giant | 4.19 AU | 0.071 | 2.4° | 8.98 yr | 336 M⊕ | 71,249 | 1.32 | 113 K | 95% gas, 3% water, 1% rock |
| ↳ Pava VII a | disk moon | 5.35 Rp (381,451 km) | 0.003 | 0.8° | 1.48 d | 3.5 × 10²² kg (0.00582 M⊕) | 1,253 | 4.22 |  | 62% rock, 38% iron |
| ↳ Pava VII b | disk moon | 8.5 Rp (605,516 km) | 0.003 | 0.5° | 2.96 d | 4.5 × 10²² kg (0.00761 M⊕) | 1,756 | 2.01 |  | 47% rock, 31% water, 22% iron |
| ↳ Pava VII c | disk moon | 12.5 Rp (890,392 km) | 0.001 | 0.7° | 5.28 d | 3.1 × 10²² kg (0.00517 M⊕) | 1,703 | 1.49 |  | 52% water, 36% rock, 12% iron |
| ↳ Pava VII d | disk moon | 18.4 Rp (1,309,293 km) | 0.005 | 1.0° | 9.42 d | 3.9 × 10²² kg (0.00654 M⊕) | 1,839 | 1.50 |  | 52% water, 35% rock, 13% iron |
| ↳ Pava VII e | disk moon | 29.6 Rp (2,109,361 km) | 0.006 | 0.2° | 19.3 d | 4.2 × 10²² kg (0.00705 M⊕) | 1,924 | 1.41 |  | 57% water, 30% rock, 13% iron |
| ↳ Pava VII f | capture moon, small | 63 Rp (4,491,441 km) | 0.265 | 37.9° | 59.9 d | 5.1 × 10¹⁷ kg | 47 | 1.14 |  | 57% water, 28% rock, 16% iron |
| ↳ Pava VII g | capture moon, small | 83.1 Rp (5,921,075 km) | 0.451 | 57.2° | 90.6 d | 1.6 × 10¹⁸ kg | 71 | 1.07 |  | 62% water, 27% rock, 11% iron |
| ↳ Pava VII h | capture moon, small | 131 Rp (9,346,920 km) | 0.425 | 59.0° | 180 d | 2.9 × 10¹⁷ kg | 40 | 1.07 |  | 62% water, 28% rock, 10% iron |
| **Pava VIII** | gas giant | 14.1 AU | 0.172 | 2.4° | 55.1 yr | 222 M⊕ | 72,553 | 0.83 | 62 K | 91% gas, 4% water, 2% rock, 1% iron |
| ↳ Pava VIII a | disk moon | 5.8 Rp (421,168 km) | 0.003 | 1.0° | 2.11 d | 1.6 × 10²² kg (0.00266 M⊕) | 976 | 4.08 |  | 67% rock, 33% iron |
| ↳ Pava VIII b | disk moon | 9.21 Rp (668,569 km) | 0.007 | 0.9° | 4.22 d | 5.4 × 10²² kg (0.00908 M⊕) | 1,997 | 1.63 |  | 38% water, 37% rock, 17% iron, 8% other ices |
| ↳ Pava VIII c | disk moon | 14.6 Rp (1,061,287 km) | 0.008 | 0.7° | 8.45 d | 5.3 × 10²² kg (0.00889 M⊕) | 2,146 | 1.28 |  | 55% water, 25% rock, 11% other ices, 9% iron |
| ↳ Pava VIII d | disk moon | 23.2 Rp (1,684,675 km) | 0.001 | 0.0° | 16.9 d | 2.1 × 10²² kg (0.00346 M⊕) | 1,517 | 1.42 |  | 48% water, 28% rock, 14% iron, 10% other ices |
| ↳ Pava VIII e | disk moon | 36.2 Rp (2,628,573 km) | 0.005 | 0.8° | 32.9 d | 8.0 × 10²¹ kg (0.00134 M⊕) | 1,101 | 1.43 |  | 48% water, 26% rock, 16% iron, 10% other ices |
| ↳ Pava VIII f | capture moon, small | 285 Rp (20,692,130 km) | 0.419 | 172.4° | 727 d | 1.5 × 10¹⁷ kg | 33 | 1.00 |  | 58% water, 21% rock, 12% other ices, 9% iron |
| ↳ Pava VIII g | capture moon, small | 387 Rp (28,111,493 km) | 0.113 | 43.1° | 3.15 yr | 1.8 × 10¹⁸ kg | 73 | 1.10 |  | 55% water, 26% rock, 14% iron, 5% other ices |
| ↳ Pava VIII h | capture moon, small | 480 Rp (34,813,296 km) | 0.302 | 172.7° | 4.35 yr | 4.9 × 10¹⁵ kg | 10 | 1.02 |  | 56% water, 21% rock, 11% iron, 11% other ices |
| ↳ Pava VIII i | capture moon, small | 759 Rp (55,040,402 km) | 0.160 | 141.5° | 8.64 yr | 7.8 × 10¹⁵ kg | 12 | 1.05 |  | 54% water, 23% rock, 13% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Pava I** | volcanic | renewed today | Carbon dioxide, 0.65 mbar, with 1.2% nitrogen | 800 K | none | none | yes | none | 3.93 × Earth’s, radioactive |  |  |
| **Pava II** | lava world | renewed today | Carbon dioxide, 249 bar, with 1.2% nitrogen | 1866 K | none | none | yes | none | 3.93 × Earth’s, radioactive |  |  |
| **Pava III** | gaseous |  | Hydrogen (no surface) | 653 K at 1 bar | none | none |  | none | 2.88 × Earth’s, radioactive |  |  |
| **Pava IV** | gaseous |  | Hydrogen (no surface) | 509 K at 1 bar | none | none |  | none | 3.99 × Earth’s, radioactive |  |  |
| **Pava V** | gaseous |  | Hydrogen (no surface) | 438 K at 1 bar | none | none |  | none | 3.99 × Earth’s, radioactive |  |  |
| **Pava VI** | gaseous |  | Hydrogen (no surface) | 328 K at 1 bar | none | none |  | none | 3.99 × Earth’s, radioactive |  |  |
| **Pava VII** | gaseous |  | Hydrogen (no surface) | 169 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Pava VII a | volcanic | renewed today | None | 119 K | none | none | yes | none | 0.81 × Earth’s, mostly tidal | resonant chain, tidally heated, dark trailing side |  |
| ↳ Pava VII b | icy | about 650 million years | None | 115 K | none | global |  | none | 0.09 × Earth’s, mostly tidal | resonant chain, never separated, dark trailing side, stained by sulfur |  |
| ↳ Pava VII c | old ice | about 2.3 billion years | None | 115 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark trailing side |  |
| ↳ Pava VII d | old ice | about 2.3 billion years | None | 115 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark trailing side |  |
| ↳ Pava VII e | old ice | about 2.4 billion years | None | 118 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Pava VIII** | gaseous |  | Hydrogen (no surface) | 93 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Pava VIII a | cratered | about 1.7 billion years | None | 65 K | none | polar caps |  | none | 0.08 × Earth’s, mostly tidal | resonant chain, dark trailing side |  |
| ↳ Pava VIII b | icy | renewed today | None | 52 K | under ice | global |  | none | 0.11 × Earth’s, mostly tidal | resonant chain, tidally heated, separated into rock and ice, dark trailing side |  |
| ↳ Pava VIII c | old ice | about 2.4 billion years | None | 58 K | none | global |  | none | 0.01 × Earth’s, partly tidal | resonant chain, partly separated, dark trailing side |  |
| ↳ Pava VIII d | old ice | about 2.7 billion years | None | 58 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated |  |
| ↳ Pava VIII e | old ice | about 2.8 billion years | None | 65 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Pava I** | A volcanic planet, with a trace of carbon dioxide |  |  |
| **Pava II** | A molten planet under 249 bar of carbon dioxide |  |  |
| **Pava III** | A sub-Neptune |  |  |
| **Pava IV** | A sub-Neptune |  |  |
| **Pava V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.6 planet radii, origin: dust, 2.0 × 10¹¹ kg, τ 0.00013 |
| **Pava VI** | A sub-Neptune |  |  |
| **Pava VII** | A gas giant |  | Faint dust rings, 1.3 to 2.5 planet radii, origin: dust, 5.9 × 10⁹ kg, τ 0.0000013 |
| ↳ Pava VII a | A volcanic, tidally heated moon in a resonant chain | innermost, forced e 0.0029 |  |
| ↳ Pava VII b | A moon of young ice in a resonant chain, stained by sulfur | 2 : 1 with the moon inside, forced e 0.0031 |  |
| ↳ Pava VII c | A moon of old ice, dark on its trailing side, never separated into rock and ice |  |  |
| ↳ Pava VII d | A moon of old ice, dark on its trailing side, never separated into rock and ice |  |  |
| ↳ Pava VII e | A moon of old, dark ice, never separated into rock and ice |  |  |
| **Pava VIII** | A gas giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 2.3 × 10¹² kg, τ 0.00022 |
| ↳ Pava VIII a | A moon of cratered rock in a resonant chain, dark on its trailing side | innermost, forced e 0.0032 |  |
| ↳ Pava VIII b | A tidally heated moon in a resonant chain, with an ocean under young ice | 2 : 1 with the moon inside, forced e 0.0070 |  |
| ↳ Pava VIII c | A large moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0077 |  |
| ↳ Pava VIII d | A moon of old ice in a resonant chain, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0010 |  |
| ↳ Pava VIII e | A moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Pava I** | Carbon dioxide (air, 99% of the air, 3.9 × 10¹² t); Silicate rock (crust, 72% of the body, 2.9 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.4% copper, 6.9 × 10¹⁵ t); **Rich rare-earth ore (crust, 7.8% rare earths, 2.3 × 10¹⁵ t)**; Lean rare-earth ore (crust, 0.074% rare earths, 1.0 × 10¹⁶ t); Lean uranium ore (crust, 0.001% uranium, 4.0 × 10¹⁵ t); **Rich phosphate (crust, 6% phosphorus, 5.2 × 10¹⁵ t)** |
| **Pava II** | Carbon dioxide (air, 99% of the air, 1.5 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.7 × 10¹⁶ t) |
| ↳ Pava VI a | Silicate rock (whole body, 74% of the body, 8.2 × 10¹⁴ t); Lean iron-nickel (whole body, 7.2% metal, 1.1 × 10¹⁵ t) |
| ↳ Pava VII a | Silicate rock (crust, 62% of the body, 5.9 × 10¹⁶ t); Lean phosphate (crust, 1.3% phosphorus, 2.9 × 10¹³ t) |
| ↳ Pava VII b | Water ice (surface ice, 31% of the body, 1.1 × 10¹⁶ t); Carbonaceous rock (crust, 2.9% carbon, 1.2 × 10¹⁷ t) |
| ↳ Pava VII c | Water ice (surface ice, 52% of the body, 1.8 × 10¹⁶ t); Carbonaceous rock (crust, 3.9% carbon, 1.1 × 10¹⁷ t) |
| ↳ Pava VII d | Water ice (surface ice, 52% of the body, 2.0 × 10¹⁶ t); Carbonaceous rock (crust, 4.7% carbon, 1.3 × 10¹⁷ t) |
| ↳ Pava VII e | Water ice (surface ice, 57% of the body, 2.5 × 10¹⁶ t); Carbonaceous rock (crust, 8% carbon, 1.4 × 10¹⁷ t) |
| ↳ Pava VII f | Water ice (whole body, 56% of the body, 2.9 × 10¹⁴ t); Carbonaceous rock (whole body, 4% carbon, 2.2 × 10¹⁴ t); Salts (whole body, 10% of the body, 1.0 × 10¹³ t) |
| ↳ Pava VII g | Water ice (whole body, 62% of the body, 9.9 × 10¹⁴ t); Carbonaceous rock (whole body, 1.2% carbon, 6.0 × 10¹⁴ t); Salts (whole body, 36% of the body, 3.2 × 10¹³ t) |
| ↳ Pava VII h | Water ice (whole body, 62% of the body, 1.8 × 10¹⁴ t); Carbonaceous rock (whole body, 4.4% carbon, 1.1 × 10¹⁴ t) |
| ↳ Pava VIII a | Water ice (polar craters, 4% of the body, 5.4 × 10¹⁰ t); Silicate rock (crust, 67% of the body, 3.6 × 10¹⁶ t); Lean light-metal ore (crust, 4.3% light metals, 3.3 × 10¹³ t); **Rich sulfide ore (impact crater, 5.6% copper, 3.9 × 10¹² t)**; Lean rare-earth ore (crust, 0.069% rare earths, 1.1 × 10¹⁴ t); Lean uranium ore (crust, 0.002% uranium, 1.3 × 10¹³ t); Lean phosphate (crust, 5% phosphorus, 8.5 × 10¹³ t) |
| ↳ Pava VIII b | Water ice (surface ice, 38% of the body, 1.8 × 10¹⁶ t); Carbon dioxide (surface ice, 7.3% of the body, 3.4 × 10¹⁵ t); Methane (surface ice, 0.48% of the body, 2.3 × 10¹⁴ t); Lean ammonia (surface ice, 1.4% of the ice, 2.1 × 10¹⁶ t); Salts (ocean under ice, 47% of the body, 5.0 × 10¹⁷ t) |
| ↳ Pava VIII c | Water ice (surface ice, 42% of the body, 2.2 × 10¹⁶ t); Carbon dioxide (surface ice, 22% of the body, 1.2 × 10¹⁶ t); Methane (surface ice, 1.5% of the body, 8.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.61% of the ice, 3.6 × 10¹⁶ t) |
| ↳ Pava VIII d | Water ice (surface ice, 40% of the body, 1.1 × 10¹⁶ t); Carbon dioxide (surface ice, 16% of the body, 4.4 × 10¹⁵ t); Methane (surface ice, 1.1% of the body, 2.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.76% of the ice, 1.6 × 10¹⁶ t) |
| ↳ Pava VIII e | Water ice (surface ice, 42% of the body, 5.9 × 10¹⁵ t); Carbon dioxide (surface ice, 14% of the body, 2.0 × 10¹⁵ t); Lean ammonia (surface ice, 1% of the ice, 8.1 × 10¹⁵ t); Carbonaceous rock (crust, 1.7% carbon, 4.6 × 10¹⁶ t) |
| ↳ Pava VIII f | Water ice (whole body, 63% of the body, 9.3 × 10¹³ t); Carbon dioxide (whole body, 5.6% of the body, 8.4 × 10¹² t); Lean ammonia (whole body, 1.5% of the ice, 1.0 × 10¹⁴ t); Carbonaceous rock (whole body, 2% carbon, 4.5 × 10¹³ t) |
| ↳ Pava VIII g | Water ice (whole body, 58% of the body, 1.0 × 10¹⁵ t); Carbon dioxide (whole body, 1.6% of the body, 2.9 × 10¹³ t); Lean ammonia (whole body, 0.83% of the ice, 1.1 × 10¹⁵ t); Carbonaceous rock (whole body, 1.4% carbon, 7.0 × 10¹⁴ t) |
| ↳ Pava VIII h | Water ice (whole body, 50% of the body, 2.5 × 10¹² t); Carbon dioxide (whole body, 15% of the body, 7.6 × 10¹¹ t); Lean ammonia (whole body, 1.2% of the ice, 3.3 × 10¹² t); Carbonaceous rock (whole body, 4.3% carbon, 1.6 × 10¹² t); Salts (whole body, 7.1% of the body, 9.9 × 10¹⁰ t) |
| ↳ Pava VIII i | Water ice (whole body, 57% of the body, 4.4 × 10¹² t); Carbon dioxide (whole body, 6.9% of the body, 5.4 × 10¹¹ t); Lean ammonia (whole body, 1.2% of the ice, 5.1 × 10¹² t); Carbonaceous rock (whole body, 4.7% carbon, 2.8 × 10¹² t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 21.62 to 42.48 AU | kuiper | 0.029 M⊕ | 230 million / 1.8 million / 2,000 | 464 km | 95% icy, 5% metal | 0.11, 7.0° |

Named small bodies: 27 asteroids, 1 dwarf planet, 6 comets (outer belt: dwarf planet 1, outer belt: asteroid 27, comet: comet 6); 2 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Pava A-1 | dwarf planet, outer belt | 28.1 AU, 0.09 | 464 | partial | Water ice (whole body, 50% of the body, 2.8 × 10¹⁷ t); Carbon dioxide (whole body, 12% of the body, 6.9 × 10¹⁶ t); Lean ammonia (whole body, 0.63% of the ice, 3.5 × 10¹⁷ t); Carbonaceous rock (whole body, 3.1% carbon, 2.0 × 10¹⁷ t); Salts (whole body, 43% of the body, 1.1 × 10¹⁶ t) |
| Pava A-2 | asteroid, outer belt | 33.2 AU, 0.04 | 156 | none | Water ice (whole body, 53% of the body, 1.1 × 10¹⁶ t); Carbon dioxide (whole body, 8.2% of the body, 1.7 × 10¹⁵ t); Lean ammonia (whole body, 0.78% of the ice, 1.3 × 10¹⁶ t); Carbonaceous rock (whole body, 1.2% carbon, 7.9 × 10¹⁵ t) |
| Pava A-3 | asteroid, outer belt | 30.0 AU, 0.23 | 81 | none | Water ice (whole body, 53% of the body, 1.3 × 10¹⁵ t); Carbon dioxide (whole body, 10% of the body, 2.4 × 10¹⁴ t); Lean ammonia (whole body, 0.71% of the ice, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 5.8% carbon, 8.4 × 10¹⁴ t) |
| Pava A-4 | asteroid, outer belt | 32.8 AU, 0.07 | 64 | partial | Water ice (whole body, 55% of the body, 6.2 × 10¹⁴ t); Carbon dioxide (whole body, 12% of the body, 1.4 × 10¹⁴ t); Lean ammonia (whole body, 1.2% of the ice, 7.8 × 10¹⁴ t); Carbonaceous rock (whole body, 1.6% carbon, 3.5 × 10¹⁴ t); Salts (whole body, 6.2% of the body, 2.3 × 10¹³ t) |
| Pava A-5 | asteroid, outer belt | 26.9 AU, 0.06 | 43 | none | Water ice (whole body, 50% of the body, 1.8 × 10¹⁴ t); Carbon dioxide (whole body, 8.5% of the body, 3.1 × 10¹³ t); Lean ammonia (whole body, 1.5% of the ice, 2.2 × 10¹⁴ t); Carbonaceous rock (whole body, 5.6% carbon, 1.5 × 10¹⁴ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Pava I**: 5 yr: A core formed at 0.095 AU, 3.04 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.156, i 7.4° · 28 Myr: Asteroids and comets brought water, 0.00438 M⊕ · 39 Myr: The young star stripped away the hydrogen envelope · 39 Myr: An atmosphere gathered · 47 Myr: Volcanoes became active · 47 Myr: The surface grew hot enough to melt into lava · 404 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 597 Myr: The last of the water escaped to space · 725 Myr: The lava surface cooled and set into rock · 2.8 Gyr: The star's tides rounded its orbit from e 0.156 to 0.072 · 3 large impacts, the largest crater 1842 km
- **Pava II**: 39 yr: A core formed at 0.17 AU, 3.10 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.123, i 3.2° · 16 Myr: Asteroids and comets brought water, 0.00399 M⊕ · 85 Myr: The young star stripped away the hydrogen envelope · 85 Myr: Steam condensed into seas · 85 Myr: An atmosphere gathered · 103 Myr: Volcanoes became active · 103 Myr: The oceans boiled in a runaway greenhouse · 126 Myr: The surface grew hot enough to melt into lava · 274 Myr: The lava surface cooled and set into rock · 404 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 725 Myr: The last of the water escaped to space · … and 2 more · 3 large impacts, the largest crater 335 km
- **Pava III**: 188 yr: A core formed at 0.28 AU, 2.14 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.094, i 7.3° · 27 Myr: Asteroids and comets brought water, 0.00430 M⊕ · 2 large impacts, the largest crater 1161 km
- **Pava IV**: 576 yr: A core formed at 0.46 AU, 4.00 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.272, i 4.1° · 10 Myr: The surface water boiled · 23 Myr: Asteroids and comets brought water, 0.0173 M⊕ · 3 large impacts, the largest crater 1010 km
- **Pava V**: 1.2 kyr: A core formed at 0.62 AU, 4.26 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.104, i 4.6° · 10 Myr: The surface water boiled · 38 Myr: Asteroids and comets brought water, 0.00136 M⊕
- **Pava VI**: 2.9 kyr: A core formed at 1.12 AU, 6.02 M⊕ of solids · 5.1 Myr: A moving giant stirred its orbit to e 0.106, i 4.5° · 10 Myr: The surface ice melted into seas · 36 Myr: Asteroids and comets brought water, 0.0145 M⊕ · 1 large impact, the largest crater 1169 km
- **Pava VII**: 94 kyr: A core formed at 4.22 AU, 16.2 M⊕ of solids · 94 kyr: It gathered gas into a gas giant of 336 M⊕ · 5.1 Myr: It turned back outward at 1.68 AU (the grand tack) · 5.1 Myr: It migrated from 4.22 AU to 4.19 AU
- Pava VII a: 10 Myr: Volcanoes became active · 12 Myr: An atmosphere gathered · 15 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 804 km
- Pava VII b: 10 Myr: Volcanoes became active · 12 Myr: An atmosphere gathered · 18 Myr: The last of the atmosphere was lost · 404 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 1304 km
- Pava VII c: 12 Myr: An atmosphere gathered · 15 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 905 km
- Pava VII d: 10 Myr: An atmosphere gathered · 58 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 454 km
- Pava VII e: 10 Myr: An atmosphere gathered · 126 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 691 km
- **Pava VIII**: 3.0 Myr: A core formed at 14.06 AU, 19.9 M⊕ of solids · 3.0 Myr: It gathered gas into a gas giant of 222 M⊕ · 5.1 Myr: A moving giant stirred its orbit to e 0.172, i 2.4°
- Pava VIII a: 10 Myr: Volcanoes became active · 333 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 491 Myr: The volcanoes fell silent · 2.8 Gyr: Ice gathered in craters at the poles that never see the sun · 3 large impacts, the largest crater 884 km
- Pava VIII b: 10 Myr: Volcanoes became active · 10 Myr: An atmosphere gathered · 103 Myr: The last of the atmosphere was lost · 126 Myr: Its rock sank through its melted ice, leaving a rocky core under a mantle of ice · 126 Myr: An ocean formed under the ice · 225 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 1266 km
- Pava VIII c: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 186 Myr: The last of the atmosphere was lost · 2.8 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 398 km
- Pava VIII d: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 103 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 2.8 Gyr: The ocean under the ice froze solid · 2.8 Gyr: Life under the ice died out as its ocean froze
- Pava VIII e: 2 large impacts, the largest crater 552 km

<a id="seed-72"></a>

## Nukende (`seed-72`)

Seed `seed-72` · generator 11 · age 10.46 Gyr · migration: None

Nukende is a G (red giant) star of 1.01 M☉ that has left the main sequence, 10.46 Gyr old, with 10 planets (5 rocky, 2 sub-Neptunes, 1 gas giant, 1 ice giant and 1 icy), 14 moons (9 large enough to have a world), 40 asteroids, 1 dwarf planet, 2 comets. The planets stayed about where they formed. Of note: surface water on Nukende VII; surface life on Nukende VII; oceans under ice on Nukende X; 0.1 bar or more of nitrogen on Nukende III, Nukende V and Nukende VII; rings round Nukende VI, Nukende VIII and Nukende IX.

### Star

|  |  |
| --- | --- |
| Type | G (red giant) |
| Phase | red giant, left the main sequence 812 Myr ago |
| Mass | 1.010 M☉ (1.010 on the main sequence) |
| Luminosity | 3.05 L☉ (1.05 on the main sequence) |
| Radius | 2.46 R☉ (1.01 on the main sequence) |
| Temperature | 4859 K (5821 K on the main sequence) |
| Age; main-sequence lifetime | 10.46 Gyr; 9.65 Gyr |
| Metallicity | 0.56 × Sun |
| Early heat (²⁶Al) | 1.69 × Sun |
| Element mix (× Sun) | phosphorus 0.57, sulfur 0.91, C/O 0.65, uranium and thorium 0.86 |
| Disk | 0.017 M☉, 0.055 AU to 55.7 AU, gas gone at 1.5 Myr |
| Ice lines | water 2.78 AU, ammonia 11.1 AU, carbon dioxide 12.5 AU, methane 89.1 AU |

- The star is past its prime and has swollen into a red giant.

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Nukende I** | rocky, locked | 0.11 AU | 0.026 | 3.9° | 13.4 d | 0.286 M⊕ | 4,562 | 4.29 | 1013 K | 69% rock, 31% iron |
| **Nukende II** | rocky, locked | 0.16 AU | 0.093 | 6.0° | 22.4 d | 0.642 M⊕ | 5,592 | 5.24 | 854 K | 62% rock, 38% iron |
| **Nukende III** | rocky, locked | 0.27 AU | 0.067 | 1.0° | 50.7 d | 1.83 M⊕ | 7,584 | 6.00 | 650 K | 71% rock, 29% iron |
| **Nukende IV** | sub-Neptune, locked | 0.44 AU | 0.093 | 6.0° | 107 d | 2.44 M⊕ | 12,816 | 1.65 | 507 K | 67% rock, 32% iron; hydrogen envelope 0.7% of the mass |
| **Nukende V** | rocky | 0.75 AU | 0.016 | 3.6° | 237 d | 1.93 M⊕ | 7,533 | 6.42 | 388 K | 62% rock, 38% iron |
| **Nukende VI** | sub-Neptune | 1.44 AU | 0.053 | 5.8° | 625 d | 2.21 M⊕ | 11,077 | 2.32 | 281 K | 67% rock, 33% iron; hydrogen envelope 0.48% of the mass |
| **Nukende VII** | rocky | 2.14 AU | 0.056 | 4.5° | 3.11 yr | 1.48 M⊕ | 7,211 | 5.64 | 230 K | 74% rock, 26% iron |
| ↳ Nukende VII a | capture moon | 48.2 Rp (347,902 km) | 0.389 | 55.8° | 19.4 d | 1.9 × 10¹⁹ kg | 104 | 4.13 |  | 65% rock, 35% iron |
| ↳ Nukende VII b | capture moon, small | 65 Rp (468,973 km) | 0.188 | 52.2° | 30.4 d | 5.2 × 10¹⁶ kg | 15 | 3.40 |  | 61% rock, 39% iron |
| **Nukende VIII** | gas giant | 6.40 AU | 0.055 | 4.3° | 16.1 yr | 467 M⊕ | 70,223 | 1.92 | 133 K | 95% gas, 3% water, 1% rock |
| ↳ Nukende VIII a | disk moon | 7.8 Rp (547,959 km) | 0.002 | 0.1° | 2.16 d | 1.8 × 10²² kg (0.00296 M⊕) | 1,262 | 2.10 |  | 47% rock, 29% water, 24% iron |
| ↳ Nukende VIII b | disk moon | 15.9 Rp (1,115,323 km) | 0.005 | 0.9° | 6.28 d | 1.2 × 10²³ kg (0.0209 M⊕) | 2,838 | 1.30 |  | 65% water, 23% rock, 12% iron |
| ↳ Nukende VIII c | disk moon | 29.1 Rp (2,041,275 km) | 0.004 | 0.5° | 15.6 d | 3.0 × 10²² kg (0.0051 M⊕) | 1,720 | 1.43 |  | 57% water, 28% rock, 15% iron |
| ↳ Nukende VIII d | capture moon, small | 128 Rp (8,985,324 km) | 0.415 | 148.9° | 144 d | 6.1 × 10¹⁶ kg | 24 | 1.09 |  | 61% water, 24% rock, 15% iron |
| ↳ Nukende VIII e | capture moon, small | 206 Rp (14,468,687 km) | 0.376 | 160.3° | 293 d | 5.0 × 10¹⁷ kg | 47 | 1.14 |  | 56% water, 30% rock, 13% iron |
| ↳ Nukende VIII f | capture moon, small | 387 Rp (27,167,303 km) | 0.456 | 144.3° | 755 d | 1.3 × 10¹⁵ kg | 6.6 | 1.12 |  | 57% water, 31% rock, 12% iron |
| **Nukende IX** | ice giant | 17.8 AU | 0.095 | 0.9° | 74.5 yr | 19 M⊕ | 24,648 | 1.81 | 80 K | 53% water, 22% rock, 11% other ices, 10% iron, 6% gas |
| ↳ Nukende IX a | disk moon | 5.66 Rp (139,554 km) | 0.004 | 0.5° | 1.38 d | 6.4 × 10²⁰ kg | 338 | 3.95 |  | 72% rock, 28% iron |
| ↳ Nukende IX b | disk moon | 10.1 Rp (247,911 km) | 0.002 | 0.8° | 3.26 d | 8.4 × 10²⁰ kg | 519 | 1.43 |  | 48% water, 27% rock, 16% iron, 10% other ices |
| ↳ Nukende IX c | disk moon | 16.6 Rp (409,285 km) | 0.005 | 0.6° | 6.92 d | 7.7 × 10²⁰ kg | 520 | 1.30 |  | 55% water, 22% rock, 12% iron, 11% other ices |
| ↳ Nukende IX d | disk moon | 23.8 Rp (586,513 km) | 0.003 | 0.2° | 11.9 d | 4.5 × 10²¹ kg | 936 | 1.31 |  | 54% water, 21% rock, 14% iron, 11% other ices |
| ↳ Nukende IX e | disk moon | 38.7 Rp (953,330 km) | 0.002 | 0.8° | 24.6 d | 2.2 × 10²¹ kg | 723 | 1.36 |  | 51% water, 29% rock, 10% iron, 10% other ices |
| ↳ Nukende IX f | capture moon, small | 473 Rp (11,656,437 km) | 0.417 | 48.3° | 2.88 yr | 4.2 × 10¹⁸ kg | 99 | 1.04 |  | 54% water, 24% rock, 11% iron, 11% other ices |
| **Nukende X** | icy | 27.8 AU | 0.009 | 10.3° | 146 yr | 2.42 M⊕ | 11,023 | 2.57 | 64 K | 57% water, 24% rock, 11% other ices, 8% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Nukende I** | cratered | about 6 billion years | None | 1073 K | none | none |  | none | 0.02 × Earth’s, radioactive |  |  |
| **Nukende II** | cratered | about 4.2 billion years | None | 904 K | none | none |  | none | 0.05 × Earth’s, radioactive |  |  |
| **Nukende III** | lava world | renewed today | Carbon dioxide, 285 bar, with 1.2% nitrogen | 2246 K | none | none |  | none | 0.30 × Earth’s, radioactive |  |  |
| **Nukende IV** | gaseous |  | Hydrogen (no surface) | 760 K at 1 bar | none | none |  | none | 0.40 × Earth’s, radioactive |  |  |
| **Nukende V** | desert | about 360 million years | Carbon dioxide, 305 bar, with 1.2% nitrogen | 1368 K | none | none |  | none | 0.27 × Earth’s, radioactive |  |  |
| **Nukende VI** | gaseous |  | Hydrogen (no surface) | 422 K at 1 bar | none | none |  | none | 0.35 × Earth’s, radioactive |  |  |
| **Nukende VII** | ocean world | renewed today | Carbon dioxide, 20.1 bar, with 10% nitrogen, 6.7% steam and oxygen | 381 K | surface | none |  | oxygen-making | 0.23 × Earth’s, radioactive |  |  |
| ↳ Nukende VII a | cratered | about 9.7 billion years | None | 244 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| **Nukende VIII** | gaseous |  | Hydrogen (no surface) | 200 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Nukende VIII a | old ice | about 9.9 billion years | None | 125 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Nukende VIII b | old ice | about 9.7 billion years | None | 125 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Nukende VIII c | old ice | about 10 billion years | None | 131 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side |  |
| **Nukende IX** | gaseous |  | Hydrogen (no surface) | 120 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Nukende IX a | cratered | about 10 billion years | None | 85 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Nukende IX b | old ice | about 9 billion years | None | 75 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Nukende IX c | old ice | about 10 billion years | None | 75 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Nukende IX d | old ice | about 10 billion years | None | 75 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Nukende IX e | old ice | about 10 billion years | None | 84 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Nukende X** | icy | about 28 million years | Nitrogen, 5.61 mbar | 54 K | under ice | global |  | none | 0.10 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Nukende I** | A planet of cratered rock |  |  |
| **Nukende II** | A planet of cratered rock |  |  |
| **Nukende III** | A molten planet under 285 bar of carbon dioxide |  |  |
| **Nukende IV** | A sub-Neptune |  |  |
| **Nukende V** | A desert planet under 305 bar of carbon dioxide |  |  |
| **Nukende VI** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 2.6 × 10¹⁰ kg, τ 0.0004 |
| **Nukende VII** | A planet under 20.1 bar of carbon dioxide, nitrogen and oxygen, with a global ocean |  |  |
| ↳ Nukende VII a | A small moon of cratered rock |  |  |
| **Nukende VIII** | A gas giant |  | Faint dust rings, 1.3 to 2.6 planet radii, origin: dust, 1.2 × 10¹¹ kg, τ 0.000038 |
| ↳ Nukende VIII a | A moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Nukende VIII b | A large moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Nukende VIII c | A moon of old, dark ice, separated into rock and ice |  |  |
| **Nukende IX** | An ice giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 1.5 × 10¹² kg, τ 0.00022 |
| ↳ Nukende IX a | A small moon of cratered rock |  |  |
| ↳ Nukende IX b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Nukende IX c | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Nukende IX d | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Nukende IX e | A small moon of old, dark ice, never separated into rock and ice |  |  |
| **Nukende X** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Nukende I** | Silicate rock (crust, 69% of the body, 7.8 × 10¹⁷ t); Lean sulfide ore (impact crater, 0.95% copper, 3.6 × 10¹⁰ t); Lean rare-earth ore (crust, 0.12% rare earths, 4.6 × 10¹⁵ t); Lean uranium ore (crust, 0.0019% uranium, 1.4 × 10¹⁵ t) |
| **Nukende II** | Silicate rock (crust, 62% of the body, 1.2 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.83% copper, 2.2 × 10¹⁵ t); Lean rare-earth ore (crust, 0.12% rare earths, 4.7 × 10¹⁵ t); Lean uranium ore (crust, 0.005% uranium, 7.4 × 10¹⁴ t) |
| **Nukende III** | Carbon dioxide (air, 99% of the air, 1.6 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.9 × 10¹⁶ t) |
| **Nukende V** | Carbon dioxide (air, 99% of the air, 1.6 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.9 × 10¹⁶ t); Silicate rock (crust, 62% of the body, 2.1 × 10¹⁸ t); Lean rare-earth ore (crust, 0.091% rare earths, 5.1 × 10¹⁵ t); Lean uranium ore (crust, 0.0024% uranium, 8.6 × 10¹⁴ t) |
| **Nukende VII** | Carbon dioxide (air, 89% of the air, 9.6 × 10¹⁶ t); Nitrogen (air, 11% of the air, 1.2 × 10¹⁶ t) |
| ↳ Nukende VII a | Water ice (polar craters, 3.5% of the body, 9.3 × 10⁷ t); Silicate rock (crust, 65% of the body, 4.0 × 10¹⁴ t); Lean light-metal ore (crust, 4.2% light metals, 3.2 × 10¹¹ t) |
| ↳ Nukende VII b | Silicate rock (whole body, 61% of the body, 3.2 × 10¹³ t); Lean iron-nickel (whole body, 7.7% metal, 5.2 × 10¹³ t) |
| ↳ Nukende VIII a | Water ice (surface ice, 29% of the body, 5.3 × 10¹⁵ t) |
| ↳ Nukende VIII b | Water ice (surface ice, 65% of the body, 6.1 × 10¹⁶ t) |
| ↳ Nukende VIII c | Water ice (surface ice, 56% of the body, 2.0 × 10¹⁶ t) |
| ↳ Nukende VIII d | Water ice (whole body, 61% of the body, 3.7 × 10¹³ t); Carbonaceous rock (whole body, 1.4% carbon, 2.4 × 10¹³ t) |
| ↳ Nukende VIII e | Water ice (whole body, 56% of the body, 2.8 × 10¹⁴ t); Carbonaceous rock (whole body, 2.2% carbon, 2.2 × 10¹⁴ t) |
| ↳ Nukende VIII f | Water ice (whole body, 57% of the body, 7.6 × 10¹¹ t); Carbonaceous rock (whole body, 1% carbon, 5.7 × 10¹¹ t) |
| ↳ Nukende IX a | Silicate rock (crust, 72% of the body, 4.3 × 10¹⁵ t) |
| ↳ Nukende IX b | Water ice (surface ice, 55% of the body, 1.7 × 10¹⁵ t); Carbon dioxide (surface ice, 2% of the body, 6.2 × 10¹³ t); Lean ammonia (surface ice, 0.68% of the ice, 1.8 × 10¹⁵ t) |
| ↳ Nukende IX c | Water ice (surface ice, 60% of the body, 1.9 × 10¹⁵ t); Carbon dioxide (surface ice, 4.8% of the body, 1.5 × 10¹⁴ t); Lean ammonia (surface ice, 1.4% of the ice, 2.1 × 10¹⁵ t) |
| ↳ Nukende IX d | Water ice (surface ice, 55% of the body, 5.6 × 10¹⁵ t); Carbon dioxide (surface ice, 9.3% of the body, 9.5 × 10¹⁴ t); Lean ammonia (surface ice, 1.3% of the ice, 6.7 × 10¹⁵ t) |
| ↳ Nukende IX e | Water ice (surface ice, 58% of the body, 3.6 × 10¹⁵ t); Lean ammonia (surface ice, 1.2% of the ice, 3.7 × 10¹⁵ t); Carbonaceous rock (crust, 1% carbon, 2.0 × 10¹⁶ t) |
| ↳ Nukende IX f | Water ice (whole body, 62% of the body, 2.6 × 10¹⁵ t); Lean ammonia (whole body, 0.92% of the ice, 2.8 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 1.5 × 10¹⁵ t) |
| **Nukende X** | Water ice (surface ice, 58% of the body, 8.3 × 10¹⁷ t); Carbon dioxide (surface ice, 8.5% of the body, 1.2 × 10¹⁷ t); Methane (surface ice, 0.57% of the body, 8.0 × 10¹⁵ t); Lean ammonia (surface ice, 1.1% of the ice, 9.7 × 10¹⁷ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 2.38 to 3.71 AU | asteroid | 1.7 × 10⁻⁵ M⊕ | 76,000 / 370 / 1 | 128 km | 67% carbon-rich, 28% stony, 5% metal | 0.11, 6.5° |
| Outer belt 29.94 to 55.68 AU | kuiper | 0.18 M⊕ | 1.3 billion / 11 million / 8,300 | 491 km | 95% icy, 5% metal | 0.11, 5.7° |

Named small bodies: 40 asteroids, 1 dwarf planet, 2 comets (outer belt: dwarf planet 1, outer belt: asteroid 19, inner belt: asteroid 14, stray: asteroid 2, comet: asteroid 5, comet: comet 2); 26 melted at least partly, 3 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Nukende A-1 | dwarf planet, outer belt | 33.8 AU, 0.15 | 491 | partial | Water ice (whole body, 55% of the body, 3.7 × 10¹⁷ t); Carbon dioxide (whole body, 4.3% of the body, 2.9 × 10¹⁶ t); Lean ammonia (whole body, 1.3% of the ice, 4.1 × 10¹⁷ t); Carbonaceous rock (whole body, 3% carbon, 2.7 × 10¹⁷ t); Salts (whole body, 5.4% of the body, 1.4 × 10¹⁶ t) |
| Nukende A-2 | asteroid, outer belt | 51.6 AU, 0.02 | 240 | partial | Water ice (whole body, 60% of the body, 4.5 × 10¹⁶ t); Carbon dioxide (whole body, 3.9% of the body, 3.0 × 10¹⁵ t); Lean ammonia (whole body, 1% of the ice, 4.9 × 10¹⁶ t); Carbonaceous rock (whole body, 1.3% carbon, 2.6 × 10¹⁶ t); Salts (whole body, 6.5% of the body, 1.5 × 10¹⁵ t) |
| Nukende A-3 | asteroid, inner belt | 2.57 AU, 0.05 | 128 | full, broken core | **Rich iron-nickel (whole body, 85% metal, 5.6 × 10¹⁶ t)**; Lean platinum-group ore (whole body, 0.67 g/t platinum group, 5.6 × 10¹⁶ t) |
| Nukende A-4 | asteroid, inner belt | 3.49 AU, 0.05 | 83 | partial | Carbonaceous rock (whole body, 1.1% carbon, 4.5 × 10¹⁵ t); Salts (whole body, 23% of the body, 1.0 × 10¹⁴ t) |
| Nukende A-5 | asteroid, outer belt | 31.3 AU, 0.08 | 68 | partial | Water ice (whole body, 56% of the body, 7.6 × 10¹⁴ t); Carbon dioxide (whole body, 7.5% of the body, 1.0 × 10¹⁴ t); Lean ammonia (whole body, 0.79% of the ice, 8.7 × 10¹⁴ t); Carbonaceous rock (whole body, 3.7% carbon, 4.7 × 10¹⁴ t) |

Rich deposits on small bodies: iron-nickel on 3, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Nukende I**: 14 yr: A core formed at 0.11 AU, 0.286 M⊕ of solids · 10 Myr: Volcanoes became active · 23 Myr: Asteroids and comets brought water, 4.78e-5 M⊕ · 67 Myr: The last of the water escaped to space · 107 Myr: The last of the atmosphere was lost · 350 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 4.7 Gyr: The volcanoes fell silent · 10 Gyr: The star's tides rounded its orbit from e 0.044 to 0.026 · 10 Gyr: The swelling star's light on it grew from 85.7 to 250 times Earth's, and it warmed from 821 K to 1073 K · 2 large impacts, the largest crater 387 km
- **Nukende II**: 26 yr: A core formed at 0.16 AU, 0.642 M⊕ of solids · 10 Myr: Volcanoes became active · 46 Myr: Asteroids and comets brought water, 2.18e-5 M⊕ · 218 Myr: The last of the water escaped to space · 350 Myr: The last of the atmosphere was lost · 350 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 7.6 Gyr: The volcanoes fell silent · 10 Gyr: The star's tides rounded its orbit from e 0.100 to 0.093 · 10 Gyr: The swelling star's light on it grew from 43.2 to 126 times Earth's, and it warmed from 692 K to 904 K · 3 large impacts, the largest crater 1505 km
- **Nukende III**: 199 yr: A core formed at 0.27 AU, 1.83 M⊕ of solids · 10 Myr: Volcanoes became active · 97 Myr: Asteroids and comets brought water, 0.00138 M⊕ · 350 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 562 Myr: The last of the water escaped to space · 2.3 Gyr: The surface grew hot enough to melt into lava · 10 Gyr: The volcanoes fell silent · 10 Gyr: The swelling star's light on it grew from 14.5 to 42.3 times Earth's, and it warmed from 1714 K to 2246 K · 1 large impact, the largest crater 727 km
- **Nukende IV**: 1.1 kyr: A core formed at 0.44 AU, 2.42 M⊕ of solids · 10 Myr: The surface water boiled · 12 Myr: Asteroids and comets brought water, 2.02e-4 M⊕ · 10 Gyr: The swelling star's light on it grew from 5.36 to 15.6 times Earth's, and it warmed from 582 K to 760 K · 3 large impacts, the largest crater 1608 km
- **Nukende V**: 3.6 kyr: A core formed at 0.75 AU, 1.93 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface water boiled · 15 Myr: Asteroids and comets brought water, 7.70e-5 M⊕ · 350 Myr: The last of the water escaped to space · 350 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 10 Gyr: The volcanoes fell silent · 10 Gyr: The swelling star's light on it grew from 1.85 to 5.38 times Earth's, and it warmed from 1045 K to 1368 K · 3 large impacts, the largest crater 1629 km
- **Nukende VI**: 29 kyr: A core formed at 1.44 AU, 2.20 M⊕ of solids · 10 Myr: The surface ice melted into seas · 40 Myr: Asteroids and comets brought water, 0.00104 M⊕ · 10 Gyr: The surface water boiled · 10 Gyr: The swelling star's light on it grew from 0.508 to 1.48 times Earth's, and it warmed from 323 K to 422 K · 3 large impacts, the largest crater 416 km
- **Nukende VII**: 178 kyr: A core formed at 2.14 AU, 1.48 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 47 Myr: Asteroids and comets brought water, 0.00291 M⊕ · 350 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 902 Myr: Plate tectonics began · 1.1 Gyr: Simple life began in the seas · 3.7 Gyr: Life began to make oxygen · 3.7 Gyr: Oxygen from life made the water oxidising · 9.7 Gyr: Plate tectonics stopped · 9.8 Gyr: The volcanoes fell silent · 10 Gyr: The swelling star's light on it grew from 0.229 to 0.669 times Earth's, and it warmed from 289 K to 381 K · 1 large impact, the largest crater 330 km
- Nukende VII a: 10 Gyr: Ice gathered in craters at the poles that never see the sun · 10 Gyr: The swelling star's light on it grew from 0.229 to 0.669 times Earth's, and it warmed from 187 K to 244 K · 3 large impacts, the largest crater 101 km
- **Nukende VIII**: 663 kyr: A core formed at 6.40 AU, 22.6 M⊕ of solids · 663 kyr: It gathered gas into a gas giant of 467 M⊕ · 10 Gyr: The swelling star's light on it grew from 0.0256 to 0.0746 times Earth's, and it warmed from 153 K to 200 K
- Nukende VIII a: 10 Myr: An ocean formed under the ice · 4.7 Gyr: The ocean under the ice froze solid · 10 Gyr: The swelling star's light on it grew from 0.0256 to 0.0746 times Earth's, and it warmed from 96 K to 125 K
- Nukende VIII b: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 84 Myr: The last of the atmosphere was lost · 3.7 Gyr: The ocean under the ice froze solid · 10 Gyr: The swelling star's light on it grew from 0.0256 to 0.0746 times Earth's, and it warmed from 96 K to 125 K · 2 large impacts, the largest crater 317 km
- Nukende VIII c: 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 33 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 3.7 Gyr: The ocean under the ice froze solid · 3.7 Gyr: Life under the ice died out as its ocean froze · 10 Gyr: The swelling star's light on it grew from 0.0256 to 0.0746 times Earth's, and it warmed from 100 K to 131 K · 3 large impacts, the largest crater 994 km
- **Nukende IX**: 12 Myr: A core formed at 17.76 AU, 18.0 M⊕ of solids · 12 Myr: It gathered gas into an ice giant of 19.0 M⊕ · 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 92 K to 120 K
- Nukende IX a: 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 65 K to 85 K · 1 large impact, the largest crater 142 km
- Nukende IX b: 13 Myr: An ocean formed under the ice · 276 Myr: The ocean under the ice froze solid · 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 58 K to 75 K · 3 large impacts, the largest crater 308 km
- Nukende IX c: 13 Myr: An ocean formed under the ice · 218 Myr: The ocean under the ice froze solid · 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 58 K to 75 K
- Nukende IX d: 13 Myr: An ocean formed under the ice · 562 Myr: The ocean under the ice froze solid · 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 58 K to 75 K · 1 large impact, the largest crater 399 km
- Nukende IX e: 10 Gyr: The swelling star's light on it grew from 0.00333 to 0.00972 times Earth's, and it warmed from 64 K to 84 K · 1 large impact, the largest crater 143 km
- **Nukende X**: 30 Myr: A core formed at 27.81 AU, 2.42 M⊕ of solids · 33 Myr: Volcanoes became active · 33 Myr: An ocean formed under the ice · 7.6 Gyr: The volcanoes fell silent · 10 Gyr: The swelling star's light on it grew from 0.00135 to 0.00395 times Earth's, and it warmed from 46 K to 54 K · 2 large impacts, the largest crater 184 km

<a id="seed-82"></a>

## Vitidin (`seed-82`)

Seed `seed-82` · generator 11 · age 1.31 Gyr · migration: None

Vitidin is a K (orange dwarf) star of 0.68 M☉, 1.31 Gyr old, with 10 planets (4 rocky, 2 sub-Neptunes, 2 gas giants and 2 ice giants), 24 moons (14 large enough to have a world), 5 asteroids, 10 comets. The planets stayed about where they formed. An M (red dwarf) companion, Vitidin B, orbits at 130 AU. Of note: surface water on Vitidin VI; surface life on Vitidin VI; life under the ice of Vitidin VIII b and Vitidin VIII d; oceans under ice on Vitidin VII a, Vitidin VIII b, Vitidin VIII c, Vitidin VIII d, Vitidin VIII e and Vitidin IX a; 0.1 bar or more of nitrogen on Vitidin VI; active volcanoes on Vitidin I, Vitidin II, Vitidin III and Vitidin VI; resonant chains of moons round Vitidin IX; rings round Vitidin V, Vitidin VII, Vitidin VIII, Vitidin IX and Vitidin X.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.681 M☉ |
| Luminosity | 0.177 L☉ |
| Radius | 0.735 R☉ |
| Temperature | 4367 K |
| Age; main-sequence lifetime | 1.31 Gyr; 38.43 Gyr |
| Metallicity | 1.20 × Sun |
| Early heat (²⁶Al) | 0.70 × Sun |
| Element mix (× Sun) | phosphorus 1.06, sulfur 0.94, C/O 1.25, uranium and thorium 0.96 |
| Disk | 0.016 M☉, 0.026 AU to 25.9 AU, gas gone at 2.9 Myr |
| Ice lines | water 1.14 AU, ammonia 4.57 AU, carbon dioxide 5.16 AU, methane 36.7 AU |

### Companion

|  |  |
| --- | --- |
| Name | Vitidin B |
| Type | M (red dwarf) |
| Mass | 0.378 M☉ |
| Luminosity | 0.0214 L☉ |
| Radius; temperature | 0.459 R☉; 3257 K |
| Orbit | a 130 AU, e 0.27, i 91.1° |
| Periapsis | 95.5 AU |
| Stable orbits round the main star | out to 28.8 AU |
| What it did | The companion's pull cut the disk short at 25.95 AU, not 47.39 AU; The companion's pull kept comets within 25.95 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Vitidin I** | rocky, locked | 0.039 AU | 0.000 | 2.8° | 3.47 d | 2.16 M⊕ | 7,813 | 6.45 | 832 K | 64% rock, 36% iron |
| **Vitidin II** | rocky, locked | 0.074 AU | 0.020 | 3.8° | 8.98 d | 1.34 M⊕ | 6,893 | 5.82 | 606 K | 67% rock, 33% iron |
| **Vitidin III** | rocky, locked | 0.12 AU | 0.089 | 3.4° | 18.5 d | 0.941 M⊕ | 6,347 | 5.25 | 477 K | 73% rock, 27% iron |
| **Vitidin IV** | sub-Neptune, locked | 0.20 AU | 0.044 | 1.6° | 39 d | 2.49 M⊕ | 10,841 | 2.79 | 372 K | 68% rock, 32% iron; hydrogen envelope 0.2% of the mass |
| **Vitidin V** | sub-Neptune | 0.42 AU | 0.074 | 1.9° | 120 d | 4.02 M⊕ | 11,816 | 3.48 | 256 K | 70% rock, 30% iron; hydrogen envelope 0.29% of the mass |
| **Vitidin VI** | rocky | 0.63 AU | 0.065 | 1.3° | 224 d | 1.22 M⊕ | 6,753 | 5.63 | 208 K | 69% rock, 31% iron |
| **Vitidin VII** | gas giant | 1.20 AU | 0.084 | 2.9° | 582 d | 90.7 M⊕ | 65,924 | 0.45 | 151 K | 83% gas, 9% water, 5% rock, 3% iron |
| ↳ Vitidin VII a | disk moon | 7.65 Rp (504,515 km) | 0.008 | 0.5° | 4.33 d | 8.7 × 10²² kg (0.0146 M⊕) | 2,056 | 2.40 |  | 48% rock, 30% iron, 22% water |
| ↳ Vitidin VII b | capture moon, small | 13.6 Rp (897,204 km) | 0.339 | 45.9° | 10.3 d | 2.2 × 10¹⁶ kg | 17 | 1.14 |  | 57% water, 27% rock, 16% iron |
| ↳ Vitidin VII c | capture moon, small | 20.2 Rp (1,329,428 km) | 0.282 | 34.4° | 18.5 d | 9.4 × 10¹⁶ kg | 19 | 3.12 |  | 73% rock, 27% iron |
| ↳ Vitidin VII d | capture moon, small | 26.5 Rp (1,745,011 km) | 0.150 | 131.2° | 27.9 d | 5.8 × 10¹⁴ kg | 5 | 1.08 |  | 61% water, 27% rock, 12% iron |
| **Vitidin VIII** | gas giant | 3.45 AU | 0.044 | 1.2° | 7.75 yr | 263 M⊕ | 72,016 | 1.00 | 89 K | 94% gas, 4% water, 1% rock |
| ↳ Vitidin VIII a | disk moon | 6.02 Rp (433,306 km) | 0.009 | 0.6° | 2.03 d | 2.5 × 10²² kg (0.00424 M⊕) | 1,137 | 4.11 |  | 64% rock, 36% iron |
| ↳ Vitidin VIII b | disk moon | 8.8 Rp (633,450 km) | 0.002 | 0.6° | 3.58 d | 2.8 × 10²² kg (0.00469 M⊕) | 1,576 | 1.71 |  | 42% rock, 42% water, 16% iron |
| ↳ Vitidin VIII c | disk moon | 12.9 Rp (926,040 km) | 0.008 | 0.3° | 6.33 d | 2.2 × 10²² kg (0.00375 M⊕) | 1,541 | 1.46 |  | 55% water, 28% rock, 17% iron |
| ↳ Vitidin VIII d | disk moon | 18.9 Rp (1,359,768 km) | 0.000 | 0.1° | 11.3 d | 1.1 × 10²² kg (0.00192 M⊕) | 1,234 | 1.46 |  | 54% water, 32% rock, 14% iron |
| ↳ Vitidin VIII e | disk moon | 32.7 Rp (2,358,175 km) | 0.009 | 0.4° | 25.7 d | 5.7 × 10²² kg (0.00953 M⊕) | 2,114 | 1.44 |  | 55% water, 32% rock, 13% iron |
| ↳ Vitidin VIII f | capture moon, small | 77.2 Rp (5,557,087 km) | 0.415 | 31.2° | 93 d | 6.9 × 10¹⁴ kg | 5.3 | 1.08 |  | 56% water, 24% rock, 14% iron, 6% other ices |
| ↳ Vitidin VIII g | capture moon, small | 80.1 Rp (5,766,210 km) | 0.251 | 27.7° | 98.3 d | 1.6 × 10¹⁵ kg | 6.9 | 1.13 |  | 58% water, 27% rock, 15% iron |
| ↳ Vitidin VIII h | capture moon, small | 81.8 Rp (5,889,823 km) | 0.245 | 170.5° | 102 d | 5.1 × 10¹⁷ kg | 48 | 1.07 |  | 63% water, 23% rock, 15% iron |
| ↳ Vitidin VIII i | capture moon, small | 139 Rp (10,016,054 km) | 0.455 | 166.0° | 225 d | 4.0 × 10¹⁶ kg | 20 | 1.18 |  | 49% water, 34% rock, 12% iron, 5% other ices |
| **Vitidin IX** | ice giant | 11.1 AU | 0.076 | 1.2° | 44.6 yr | 26.8 M⊕ | 31,993 | 1.17 | 50 K | 48% water, 24% rock, 10% gas, 10% other ices, 8% iron |
| ↳ Vitidin IX a | disk moon | 6.75 Rp (216,103 km) | 0.005 | 0.1° | 2.24 d | 4.3 × 10²¹ kg | 724 | 2.70 |  | 59% rock, 26% iron, 13% water, 3% other ices |
| ↳ Vitidin IX b | disk moon | 10.7 Rp (343,042 km) | 0.001 | 0.2° | 4.47 d | 4.1 × 10²¹ kg | 851 | 1.57 |  | 41% water, 34% rock, 16% iron, 8% other ices |
| ↳ Vitidin IX c | disk moon | 17 Rp (544,552 km) | 0.008 | 0.9° | 8.94 d | 1.1 × 10²² kg (0.00176 M⊕) | 1,225 | 1.36 |  | 51% water, 27% rock, 12% iron, 10% other ices |
| ↳ Vitidin IX d | disk moon | 27 Rp (864,410 km) | 0.005 | 0.3° | 17.9 d | 3.4 × 10²¹ kg | 860 | 1.27 |  | 57% water, 21% rock, 11% other ices, 11% iron |
| ↳ Vitidin IX e | capture moon, small | 459 Rp (14,674,243 km) | 0.279 | 144.3° | 3.43 yr | 1.8 × 10¹⁸ kg | 72 | 1.16 |  | 47% water, 29% rock, 15% iron, 9% other ices |
| **Vitidin X** | ice giant | 18.5 AU | 0.025 | 4.1° | 96.5 yr | 23.3 M⊕ | 27,121 | 1.67 | 38 K | 52% water, 20% rock, 12% iron, 10% other ices, 6% gas |
| ↳ Vitidin X a | disk moon | 7.67 Rp (207,901 km) | 0.005 | 0.4° | 2.26 d | 1.7 × 10²¹ kg | 580 | 2.03 |  | 48% rock, 26% water, 22% iron, 5% other ices |
| ↳ Vitidin X b | disk moon | 13 Rp (351,985 km) | 0.009 | 0.3° | 4.98 d | 3.0 × 10²¹ kg | 796 | 1.41 |  | 49% water, 27% rock, 15% iron, 10% other ices |
| ↳ Vitidin X c | disk moon | 20.1 Rp (545,385 km) | 0.005 | 0.3° | 9.61 d | 1.4 × 10²¹ kg | 632 | 1.34 |  | 53% water, 23% rock, 14% iron, 11% other ices |
| ↳ Vitidin X d | disk moon | 33.6 Rp (910,034 km) | 0.007 | 0.2° | 20.7 d | 6.1 × 10²¹ kg (0.00102 M⊕) | 1,045 | 1.27 |  | 56% water, 24% rock, 11% other ices, 9% iron |
| ↳ Vitidin X e | capture moon, small | 461 Rp (12,503,664 km) | 0.141 | 57.3° | 2.89 yr | 3.2 × 10¹⁷ kg | 41 | 1.10 |  | 50% water, 29% rock, 11% iron, 10% other ices |
| ↳ Vitidin X f | capture moon, small | 869 Rp (23,575,750 km) | 0.424 | 41.2° | 7.47 yr | 2.0 × 10¹⁵ kg | 7.7 | 1.01 |  | 57% water, 22% rock, 11% other ices, 10% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Vitidin I** | volcanic | renewed today | None | 881 K | none | none | yes | none | 4.64 × Earth’s, radioactive |  |  |
| **Vitidin II** | volcanic | renewed today | None | 642 K | none | none | yes | none | 3.66 × Earth’s, radioactive |  |  |
| **Vitidin III** | volcanic | renewed today | Carbon dioxide, 0.15 mbar, with 1.2% nitrogen | 509 K | none | none | yes | none | 3.19 × Earth’s, radioactive |  |  |
| **Vitidin IV** | gaseous |  | Hydrogen (no surface) | 557 K at 1 bar | none | none |  | none | 5.26 × Earth’s, radioactive |  |  |
| **Vitidin V** | gaseous |  | Hydrogen (no surface) | 383 K at 1 bar | none | none |  | none | 5.89 × Earth’s, radioactive |  |  |
| **Vitidin VI** | continental | renewed today | Carbon dioxide, 6.43 bar, with 18% nitrogen | 289 K | surface | none | yes | simple | 3.55 × Earth’s, radioactive |  |  |
| **Vitidin VII** | gaseous |  | Hydrogen (no surface) | 227 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Vitidin VII a | icy | renewed today | None | 135 K | under ice | global |  | none | 0.12 × Earth’s, radioactive | separated into rock and ice, dark leading side, dark trailing side |  |
| **Vitidin VIII** | gaseous |  | Hydrogen (no surface) | 134 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Vitidin VIII a | icy | about 940 million years | None | 88 K | none | global |  | none | 0.05 × Earth’s, radioactive | dark trailing side |  |
| ↳ Vitidin VIII b | icy | about 710 million years | None | 75 K | under ice | global |  | under the ice | 0.04 × Earth’s, radioactive | partly separated, dark trailing side |  |
| ↳ Vitidin VIII c | old ice | about 1.1 billion years | None | 84 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Vitidin VIII d | old ice | about 1.2 billion years | None | 84 K | under ice | global |  | under the ice | 0.01 × Earth’s, radioactive | separated into rock and ice, dark trailing side |  |
| ↳ Vitidin VIII e | icy | about 640 million years | None | 80 K | under ice | global |  | none | 0.05 × Earth’s, radioactive | separated into rock and ice, dark leading side |  |
| **Vitidin IX** | gaseous |  | Hydrogen (no surface) | 75 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Vitidin IX a | icy | renewed today | None | 42 K | under ice | global |  | none | 0.06 × Earth’s, mostly tidal | resonant chain, partly separated |  |
| ↳ Vitidin IX b | old ice | about 1.3 billion years | None | 47 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated |  |
| ↳ Vitidin IX c | old ice | about 1.3 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated |  |
| ↳ Vitidin IX d | icy | about 30 million years | None | 52 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark leading side |  |
| **Vitidin X** | gaseous |  | Hydrogen (no surface) | 58 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Vitidin X a | old ice | about 1.3 billion years | None | 36 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Vitidin X b | old ice | about 1.3 billion years | None | 39 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Vitidin X c | old ice | about 1.1 billion years | None | 36 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Vitidin X d | old ice | about 1.3 billion years | None | 40 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Vitidin I** | A volcanic planet |  |  |
| **Vitidin II** | A volcanic planet |  |  |
| **Vitidin III** | A volcanic planet, with a trace of carbon dioxide |  |  |
| **Vitidin IV** | A sub-Neptune |  |  |
| **Vitidin V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.9 planet radii, origin: dust, 1.7 × 10¹¹ kg, τ 0.00046 |
| **Vitidin VI** | A volcanic planet under 6.43 bar of carbon dioxide and nitrogen, with oceans and continents |  |  |
| **Vitidin VII** | A gas giant |  | Faint dust rings, 1.3 to 2.6 planet radii, origin: dust, 2.6 × 10¹³ kg, τ 0.00021 |
| ↳ Vitidin VII a | A large moon with an ocean under young ice, dark on its leading side, separated into rock and ice |  |  |
| **Vitidin VIII** | A gas giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 3.0 × 10¹² kg, τ 0.00016 |
| ↳ Vitidin VIII a | A moon of young ice, dark on its trailing side |  |  |
| ↳ Vitidin VIII b | A moon with an ocean under young ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Vitidin VIII c | A moon with an ocean under old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Vitidin VIII d | A moon with an ocean under old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Vitidin VIII e | A large moon with an ocean under young ice, dark on its leading side, separated into rock and ice |  |  |
| **Vitidin IX** | An ice giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 6.7 × 10¹¹ kg, τ 0.000024 |
| ↳ Vitidin IX a | A small moon in a resonant chain, with an ocean under young ice, partly separated into rock and ice | innermost, forced e 0.0050 |  |
| ↳ Vitidin IX b | A moon of old ice in a resonant chain, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0012 |  |
| ↳ Vitidin IX c | A moon of old ice in a resonant chain, never separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0083 |  |
| ↳ Vitidin IX d | A moon of young, dark ice in a resonant chain | 2 : 1 with the moon inside, forced e 0.0051 |  |
| **Vitidin X** | An ice giant |  | Bright ice rings, 1.1 to 2.9 planet radii, origin: a torn moon, 2.0 × 10¹⁹ kg, τ 1.7 |
| ↳ Vitidin X a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Vitidin X b | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Vitidin X c | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Vitidin X d | A moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Vitidin I** | Silicate rock (crust, 64% of the body, 2.3 × 10¹⁸ t); Lean rare-earth ore (crust, 0.074% rare earths, 6.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0023% uranium, 2.5 × 10¹⁵ t); Lean phosphate (crust, 1.6% phosphorus, 1.5 × 10¹⁵ t) |
| **Vitidin II** | Silicate rock (crust, 67% of the body, 1.8 × 10¹⁸ t); Lean rare-earth ore (crust, 0.071% rare earths, 3.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0018% uranium, 3.7 × 10¹⁵ t); Lean phosphate (crust, 3% phosphorus, 4.8 × 10¹⁵ t) |
| **Vitidin III** | Carbon dioxide (air, 99% of the air, 7.9 × 10¹¹ t); Silicate rock (crust, 73% of the body, 1.5 × 10¹⁸ t); Lean rare-earth ore (crust, 0.08% rare earths, 7.9 × 10¹⁵ t); Lean uranium ore (crust, 0.0029% uranium, 7.7 × 10¹⁴ t) |
| **Vitidin VI** | Carbon dioxide (air, 82% of the air, 2.8 × 10¹⁶ t); Nitrogen (air, 18% of the air, 6.2 × 10¹⁵ t); Silicate rock (crust, 69% of the body, 1.7 × 10¹⁸ t); **Rich sulfide ore (crust, 3.4% copper, 1.7 × 10¹⁵ t)**; Lean rare-earth ore (crust, 0.087% rare earths, 4.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0053% uranium, 1.9 × 10¹⁵ t); **Rich phosphate (old sea beds, 7.2% phosphorus, 4.1 × 10¹³ t)**; Lean phosphate (crust, 1.4% phosphorus, 1.0 × 10¹⁵ t); Salts (old sea beds, 11% of the body, 3.5 × 10¹³ t) |
| ↳ Vitidin VII a | Water ice (surface ice, 22% of the body, 1.1 × 10¹⁶ t) |
| ↳ Vitidin VII b | Water ice (whole body, 57% of the body, 1.3 × 10¹³ t); Carbonaceous rock (whole body, 8% carbon, 9.7 × 10¹² t); Salts (whole body, 12% of the body, 4.5 × 10¹¹ t) |
| ↳ Vitidin VII c | Silicate rock (whole body, 73% of the body, 6.9 × 10¹³ t); Lean iron-nickel (whole body, 5.3% metal, 9.4 × 10¹³ t) |
| ↳ Vitidin VII d | Water ice (whole body, 61% of the body, 3.6 × 10¹¹ t); Carbonaceous rock (whole body, 5% carbon, 2.2 × 10¹¹ t) |
| ↳ Vitidin VIII b | Water ice (surface ice, 41% of the body, 1.2 × 10¹⁶ t) |
| ↳ Vitidin VIII c | Water ice (surface ice, 55% of the body, 1.5 × 10¹⁶ t) |
| ↳ Vitidin VIII d | Water ice (surface ice, 54% of the body, 9.6 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.0044% phosphorus, 1.9 × 10¹⁷ t); Salts (ocean under ice, 25% of the body, 1.9 × 10¹⁷ t) |
| ↳ Vitidin VIII e | Water ice (surface ice, 55% of the body, 2.9 × 10¹⁶ t); Salts (ocean under ice, 17% of the body, 5.6 × 10¹⁷ t) |
| ↳ Vitidin VIII f | Water ice (whole body, 59% of the body, 4.1 × 10¹¹ t); Lean ammonia (whole body, 0.66% of the ice, 4.3 × 10¹¹ t); Carbonaceous rock (whole body, 2.4% carbon, 2.6 × 10¹¹ t); Salts (whole body, 7.8% of the body, 1.4 × 10¹⁰ t) |
| ↳ Vitidin VIII g | Water ice (whole body, 58% of the body, 9.1 × 10¹¹ t); Carbonaceous rock (whole body, 1.4% carbon, 6.6 × 10¹¹ t) |
| ↳ Vitidin VIII h | Water ice (whole body, 62% of the body, 3.2 × 10¹⁴ t); Carbonaceous rock (whole body, 1.8% carbon, 1.9 × 10¹⁴ t); Salts (whole body, 29% of the body, 1.0 × 10¹³ t) |
| ↳ Vitidin VIII i | Water ice (whole body, 52% of the body, 2.1 × 10¹³ t); Lean ammonia (whole body, 0.93% of the ice, 2.2 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 1.9 × 10¹³ t) |
| ↳ Vitidin IX a | Water ice (surface ice, 11% of the body, 6.6 × 10¹⁴ t); Carbon dioxide (surface ice, 4.1% of the body, 2.5 × 10¹⁴ t); Lean ammonia (surface ice, 0.71% of the ice, 9.4 × 10¹⁴ t); Lean phosphate (ocean under ice, 0.0079% phosphorus, 6.6 × 10¹⁶ t) |
| ↳ Vitidin IX b | Water ice (surface ice, 35% of the body, 3.0 × 10¹⁵ t); Carbon dioxide (surface ice, 12% of the body, 1.1 × 10¹⁵ t); Lean ammonia (surface ice, 0.59% of the ice, 4.2 × 10¹⁵ t) |
| ↳ Vitidin IX c | Water ice (surface ice, 48% of the body, 8.5 × 10¹⁵ t); Carbon dioxide (surface ice, 11% of the body, 2.0 × 10¹⁵ t); Methane (surface ice, 0.74% of the body, 1.3 × 10¹⁴ t); Lean ammonia (surface ice, 0.96% of the ice, 1.1 × 10¹⁶ t); Carbonaceous rock (crust, 1.4% carbon, 5.7 × 10¹⁶ t) |
| ↳ Vitidin IX d | Water ice (surface ice, 45% of the body, 3.9 × 10¹⁵ t); Carbon dioxide (surface ice, 21% of the body, 1.8 × 10¹⁵ t); Lean ammonia (surface ice, 1.4% of the ice, 5.9 × 10¹⁵ t); Carbonaceous rock (crust, 2.2% carbon, 2.8 × 10¹⁶ t) |
| ↳ Vitidin IX e | Water ice (whole body, 43% of the body, 7.8 × 10¹⁴ t); Carbon dioxide (whole body, 12% of the body, 2.2 × 10¹⁴ t); Lean ammonia (whole body, 0.8% of the ice, 1.0 × 10¹⁵ t); Carbonaceous rock (whole body, 4.3% carbon, 8.0 × 10¹⁴ t); Salts (whole body, 15% of the body, 3.7 × 10¹³ t) |
| ↳ Vitidin X a | Water ice (surface ice, 22% of the body, 8.8 × 10¹⁴ t); Carbon dioxide (surface ice, 7.4% of the body, 2.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.64% of the ice, 1.2 × 10¹⁵ t) |
| ↳ Vitidin X b | Water ice (surface ice, 47% of the body, 3.5 × 10¹⁵ t); Carbon dioxide (surface ice, 9.9% of the body, 7.3 × 10¹⁴ t); Lean ammonia (surface ice, 0.52% of the ice, 4.3 × 10¹⁵ t); Carbonaceous rock (crust, 1.3% carbon, 2.4 × 10¹⁶ t) |
| ↳ Vitidin X c | Water ice (surface ice, 48% of the body, 2.2 × 10¹⁵ t); Carbon dioxide (surface ice, 14% of the body, 6.4 × 10¹⁴ t); Lean ammonia (surface ice, 1% of the ice, 2.9 × 10¹⁵ t) |
| ↳ Vitidin X d | Water ice (surface ice, 61% of the body, 7.8 × 10¹⁵ t); Carbon dioxide (surface ice, 5.1% of the body, 6.4 × 10¹⁴ t); Lean ammonia (surface ice, 0.53% of the ice, 8.6 × 10¹⁵ t); Carbonaceous rock (crust, 1.1% carbon, 4.1 × 10¹⁶ t) |
| ↳ Vitidin X e | Water ice (whole body, 43% of the body, 1.4 × 10¹⁴ t); Carbon dioxide (whole body, 15% of the body, 4.9 × 10¹³ t); Lean ammonia (whole body, 1.1% of the ice, 1.9 × 10¹⁴ t); Carbonaceous rock (whole body, 1.9% carbon, 1.3 × 10¹⁴ t); Salts (whole body, 25% of the body, 6.4 × 10¹² t) |
| ↳ Vitidin X f | Water ice (whole body, 48% of the body, 9.5 × 10¹¹ t); Carbon dioxide (whole body, 18% of the body, 3.5 × 10¹¹ t); Lean ammonia (whole body, 0.8% of the ice, 1.3 × 10¹² t); Carbonaceous rock (whole body, 3.1% carbon, 6.3 × 10¹¹ t); Salts (whole body, 46% of the body, 3.9 × 10¹⁰ t) |

### Belts and small bodies

No belts.

Named small bodies: 5 asteroids, 10 comets (stray: asteroid 5, comet: comet 10); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Vitidin A-1 | asteroid, stray | 0.66 AU, 0.20 | 30 | none | Silicate rock (whole body, 68% of the body, 2.4 × 10¹⁴ t); Lean iron-nickel (whole body, 7.7% metal, 3.6 × 10¹⁴ t) |
| Vitidin A-2 | asteroid, stray | 0.70 AU, 0.71 | 16 | none | Carbonaceous rock (whole body, 2.7% carbon, 9.9 × 10¹² t) |
| Vitidin C-1 | comet, comet | 11.5 AU, 0.85 | 15 | none | Water ice (whole body, 59% of the body, 8.8 × 10¹² t); Carbonaceous rock (whole body, 2.3% carbon, 6.2 × 10¹² t) |
| Vitidin C-2 | comet, comet | 12.3 AU, 0.97 | 8.2 | none | Water ice (whole body, 59% of the body, 1.5 × 10¹² t); Carbonaceous rock (whole body, 3.4% carbon, 1.1 × 10¹² t) |
| Vitidin A-3 | asteroid, stray | 0.83 AU, 0.30 | 7.2 | none | Carbonaceous rock (whole body, 5.9% carbon, 5.1 × 10¹² t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Vitidin I**: 0 yr: A core formed at 0.039 AU, 2.16 M⊕ of solids · 21 Myr: Asteroids and comets brought water, 0.00627 M⊕ · 26 Myr: The star's tides rounded its orbit from e 0.053 to 0.000 · 54 Myr: The young star stripped away the hydrogen envelope · 54 Myr: An atmosphere gathered · 64 Myr: Volcanoes became active · 64 Myr: The surface grew hot enough to melt into lava · 405 Myr: The last of the water escaped to space · 405 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 479 Myr: The lava surface cooled and set into rock · 671 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1676 km
- **Vitidin II**: 4 yr: A core formed at 0.074 AU, 1.34 M⊕ of solids · 10 Myr: Volcanoes became active · 19 Myr: Asteroids and comets brought water, 9.12e-5 M⊕ · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 405 Myr: The last of the water escaped to space · 1.1 Gyr: The last of the atmosphere was lost · 1.3 Gyr: The star's tides rounded its orbit from e 0.045 to 0.020 · 2 large impacts, the largest crater 1962 km
- **Vitidin III**: 17 yr: A core formed at 0.12 AU, 0.941 M⊕ of solids · 10 Myr: Volcanoes became active · 47 Myr: Asteroids and comets brought water, 2.21e-4 M⊕ · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 405 Myr: The last of the water escaped to space · 1.3 Gyr: The star's tides rounded its orbit from e 0.092 to 0.089
- **Vitidin IV**: 120 yr: A core formed at 0.20 AU, 2.49 M⊕ of solids · 10 Myr: The surface water boiled · 15 Myr: Asteroids and comets brought water, 8.44e-4 M⊕ · 2 large impacts, the largest crater 769 km
- **Vitidin V**: 1.1 kyr: A core formed at 0.42 AU, 4.01 M⊕ of solids · 10 Myr: The surface ice melted into seas · 25 Myr: Asteroids and comets brought water, 0.00282 M⊕ · 1 large impact, the largest crater 185 km
- **Vitidin VI**: 1.5 kyr: A core formed at 0.63 AU, 1.22 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 64 Myr: Asteroids and comets brought water, 7.84e-4 M⊕ · 207 Myr: Plate tectonics began · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: Simple life began in the seas · 1 large impact, the largest crater 347 km
- **Vitidin VII**: 4.9 kyr: A core formed at 1.20 AU, 15.0 M⊕ of solids · 4.9 kyr: It gathered gas into a gas giant of 90.7 M⊕
- Vitidin VII a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 244 Myr: The last of the atmosphere was lost · 479 Myr: The volcanoes fell silent
- **Vitidin VIII**: 56 kyr: A core formed at 3.45 AU, 16.0 M⊕ of solids · 56 kyr: It gathered gas into a gas giant of 263 M⊕
- Vitidin VIII a: 10 Myr: Volcanoes became active · 405 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 1041 km
- Vitidin VIII b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 14 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 2 large impacts, the largest crater 1386 km
- Vitidin VIII c: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 14 Myr: The last of the atmosphere was lost · 2 large impacts, the largest crater 1110 km
- Vitidin VIII d: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2 large impacts, the largest crater 403 km
- Vitidin VIII e: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 479 Myr: The last of the atmosphere was lost
- **Vitidin IX**: 3.3 Myr: A core formed at 11.07 AU, 24.2 M⊕ of solids · 3.3 Myr: It gathered gas into an ice giant of 26.8 M⊕
- Vitidin IX a: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 23 Myr: The last of the atmosphere was lost
- Vitidin IX b: 38 Myr: Some of its rock sank through its melted ice · 38 Myr: An ocean formed under the ice · 939 Myr: The ocean under the ice froze solid · 1.1 Gyr: An ocean formed under the ice · 1.3 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 502 km
- Vitidin IX c: 1 large impact, the largest crater 222 km
- Vitidin IX d: 1 large impact, the largest crater 715 km
- **Vitidin X**: 5.3 Myr: A core formed at 18.51 AU, 21.8 M⊕ of solids · 5.3 Myr: It gathered gas into an ice giant of 23.3 M⊕ · 891 Myr: A moon that came too close was torn apart into rings
- Vitidin X a: 10 Myr: An ocean formed under the ice · 567 Myr: The ocean under the ice froze solid
- Vitidin X b: 
- Vitidin X c: 10 Myr: An ocean formed under the ice · 289 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 503 km
- Vitidin X d: 148 Myr: An atmosphere gathered · 244 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 465 km

<a id="seed-128"></a>

## Arre (`seed-128`)

Seed `seed-128` · generator 11 · age 6.47 Gyr · migration: None

Arre is an F (yellow-white dwarf) star of 1.08 M☉, 6.47 Gyr old, with 8 planets (3 rocky, 2 sub-Neptunes and 3 ice giants), 23 moons (12 large enough to have a world), 29 asteroids, 1 dwarf planet, 8 comets. The planets stayed about where they formed. Of note: surface water on Arre IV a; surface life on Arre IV a; 0.1 bar or more of nitrogen on Arre I, Arre II, Arre III and Arre IV a; active volcanoes on Arre I, Arre II and Arre III; rings round Arre IV, Arre V, Arre VI and Arre VIII.

### Star

|  |  |
| --- | --- |
| Type | F (yellow-white dwarf) |
| Phase | main sequence |
| Mass | 1.081 M☉ |
| Luminosity | 1.42 L☉ |
| Radius | 1.05 R☉ |
| Temperature | 6164 K |
| Age; main-sequence lifetime | 6.47 Gyr; 7.60 Gyr |
| Metallicity | 0.70 × Sun |
| Early heat (²⁶Al) | 2.54 × Sun |
| Element mix (× Sun) | phosphorus 0.53, sulfur 0.98, C/O 1.01, uranium and thorium 0.30 |
| Disk | 0.01 M☉, 0.081 AU to 37.1 AU, gas gone at 1.2 Myr |
| Ice lines | water 3.24 AU, ammonia 12.9 AU, carbon dioxide 14.6 AU, methane 103.9 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Arre I** | rocky, locked | 0.41 AU | 0.055 | 2.9° | 91.8 d | 1.22 M⊕ | 6,785 | 5.58 | 435 K | 71% rock, 29% iron |
| **Arre II** | rocky, locked | 0.57 AU | 0.073 | 1.1° | 150 d | 1 M⊕ | 6,345 | 5.59 | 370 K | 65% rock, 35% iron |
| **Arre III** | rocky | 0.97 AU | 0.106 | 1.2° | 337 d | 1.11 M⊕ | 6,510 | 5.73 | 283 K | 64% rock, 36% iron |
| ↳ Arre III a | impact moon | 28.2 Rp (183,862 km) | 0.040 | 2.2° | 8.59 d | 4.8 × 10²² kg (0.00798 M⊕) | 1,490 | 3.44 |  | 93% rock, 7% iron |
| **Arre IV** | sub-Neptune | 1.92 AU | 0.063 | 8.8° | 931 d | 5.96 M⊕ | 14,144 | 3.00 | 201 K | 69% rock, 30% iron, 1% gas; hydrogen envelope 1.1% of the mass |
| ↳ Arre IV a | impact moon | 30.1 Rp (425,405 km) | 0.050 | 12.7° | 13 d | 7.2 × 10²³ kg (0.121 M⊕) | 3,695 | 3.42 |  | 94% rock, 6% iron |
| **Arre V** | sub-Neptune | 2.84 AU | 0.076 | 3.4° | 4.61 yr | 3.12 M⊕ | 11,919 | 2.63 | 165 K | 61% rock, 38% iron; hydrogen envelope 0.76% of the mass |
| ↳ Arre V a | capture moon, small | 52 Rp (619,309 km) | 0.499 | 40.5° | 31.8 d | 1.6 × 10¹⁶ kg | 11 | 3.10 |  | 74% rock, 26% iron |
| ↳ Arre V b | capture moon, small | 102 Rp (1,217,016 km) | 0.189 | 35.2° | 87.5 d | 7.3 × 10¹⁶ kg | 18 | 3.09 |  | 75% rock, 25% iron |
| **Arre VI** | ice giant | 7.51 AU | 0.053 | 0.9° | 19.8 yr | 21 M⊕ | 27,820 | 1.39 | 102 K | 45% water, 25% rock, 16% iron, 15% gas |
| ↳ Arre VI a | disk moon | 6.19 Rp (172,281 km) | 0.003 | 0.3° | 1.8 d | 3.8 × 10²¹ kg | 636 | 3.54 |  | 68% rock, 28% iron, 4% water |
| ↳ Arre VI b | disk moon | 9.95 Rp (276,711 km) | 0.005 | 0.7° | 3.66 d | 4.3 × 10²¹ kg | 864 | 1.61 |  | 46% water, 39% rock, 15% iron |
| ↳ Arre VI c | disk moon | 14.6 Rp (405,661 km) | 0.003 | 0.3° | 6.5 d | 9.9 × 10²⁰ kg | 562 | 1.33 |  | 62% water, 28% rock, 10% iron |
| ↳ Arre VI d | disk moon | 25.6 Rp (712,212 km) | 0.001 | 0.0° | 15.1 d | 1.4 × 10²¹ kg | 627 | 1.37 |  | 60% water, 29% rock, 11% iron |
| ↳ Arre VI e | disk moon | 38.7 Rp (1,075,548 km) | 0.001 | 0.4° | 28.1 d | 1.2 × 10²¹ kg | 593 | 1.35 |  | 61% water, 25% rock, 14% iron |
| ↳ Arre VI f | capture moon, small | 110 Rp (3,070,497 km) | 0.403 | 141.4° | 135 d | 1.1 × 10¹⁵ kg | 6.2 | 1.09 |  | 60% water, 28% rock, 12% iron |
| ↳ Arre VI g | capture moon, small | 168 Rp (4,664,974 km) | 0.406 | 57.5° | 253 d | 1.8 × 10¹⁷ kg | 34 | 1.09 |  | 61% water, 27% rock, 13% iron |
| ↳ Arre VI h | capture moon, small | 193 Rp (5,370,311 km) | 0.165 | 30.1° | 313 d | 2.6 × 10¹⁵ kg | 8.1 | 1.16 |  | 55% water, 33% rock, 12% iron |
| ↳ Arre VI i | capture moon, small | 272 Rp (7,554,515 km) | 0.113 | 25.2° | 522 d | 6.9 × 10¹⁴ kg | 5.3 | 1.10 |  | 60% water, 26% rock, 14% iron |
| **Arre VII** | ice giant | 13.3 AU | 0.032 | 1.0° | 46.8 yr | 22.1 M⊕ | 25,946 | 1.80 | 76 K | 58% water, 23% rock, 8% iron, 6% other ices, 6% gas |
| ↳ Arre VII a | disk moon | 7.15 Rp (185,550 km) | 0.008 | 0.8° | 1.96 d | 1.7 × 10²¹ kg | 570 | 2.14 |  | 46% rock, 26% water, 25% iron, 3% other ices |
| ↳ Arre VII b | disk moon | 10.5 Rp (271,749 km) | 0.005 | 0.6° | 3.47 d | 1.2 × 10²¹ kg | 586 | 1.46 |  | 49% water, 33% rock, 13% iron, 5% other ices |
| ↳ Arre VII c | disk moon | 19.8 Rp (512,615 km) | 0.003 | 0.9° | 8.99 d | 3.1 × 10²¹ kg | 806 | 1.44 |  | 51% water, 31% rock, 13% iron, 5% other ices |
| ↳ Arre VII d | disk moon | 35.9 Rp (932,738 km) | 0.002 | 0.5° | 22.1 d | 2.1 × 10²¹ kg | 711 | 1.39 |  | 54% water, 28% rock, 13% iron, 5% other ices |
| ↳ Arre VII e | capture moon, small | 236 Rp (6,130,468 km) | 0.326 | 37.1° | 372 d | 4.0 × 10¹⁸ kg | 98 | 1.01 |  | 57% water, 21% rock, 11% other ices, 10% iron |
| ↳ Arre VII f | capture moon, small | 333 Rp (8,650,629 km) | 0.375 | 25.9° | 623 d | 3.4 × 10¹⁸ kg | 92 | 1.05 |  | 64% water, 22% rock, 14% iron |
| ↳ Arre VII g | capture moon, small | 387 Rp (10,053,310 km) | 0.469 | 43.4° | 781 d | 5.9 × 10¹⁸ kg | 108 | 1.11 |  | 49% water, 28% rock, 13% iron, 10% other ices |
| ↳ Arre VII h | capture moon, small | 559 Rp (14,496,072 km) | 0.263 | 40.8° | 3.7 yr | 4.9 × 10¹⁸ kg | 101 | 1.14 |  | 48% water, 28% rock, 15% iron, 10% other ices |
| **Arre VIII** | ice giant | 25.4 AU | 0.005 | 2.4° | 123 yr | 25.3 M⊕ | 31,051 | 1.20 | 55 K | 48% water, 18% rock, 15% gas, 10% other ices, 9% iron |
| ↳ Arre VIII a | capture moon | 15.8 Rp (490,286 km) | 0.002 | 143.9° | 7.87 d | 1.1 × 10²² kg (0.0019 M⊕) | 1,242 | 1.41 |  | 48% water, 28% rock, 14% iron, 10% other ices |
| ↳ Arre VIII b | capture moon, small | 1670 Rp (51,724,825 km) | 0.190 | 121.9° | 23.3 yr | 3.2 × 10¹⁶ kg | 19 | 1.10 |  | 50% water, 26% rock, 14% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Arre I** | volcanic | renewed today | Carbon dioxide, 156 bar, with 1.2% nitrogen | 1258 K | none | none | yes | none | 0.64 × Earth’s, radioactive |  |  |
| **Arre II** | volcanic | renewed today | Carbon dioxide, 121 bar, with 1.2% nitrogen | 989 K | none | none | yes | none | 0.47 × Earth’s, radioactive |  |  |
| **Arre III** | volcanic | renewed today | Carbon dioxide, 138 bar, with 1.2% nitrogen | 787 K | none | none | yes | none | 0.52 × Earth’s, radioactive |  |  |
| ↳ Arre III a | cratered | about 5.7 billion years | None | 299 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| **Arre IV** | gaseous |  | Hydrogen (no surface) | 302 K at 1 bar | none | none |  | none | 1.58 × Earth’s, radioactive |  |  |
| ↳ Arre IV a | continental | renewed today | Carbon dioxide, 9.15 bar, with 1.2% nitrogen and oxygen | 306 K | surface | none |  | oxygen-making | 0.05 × Earth’s, radioactive |  |  |
| **Arre V** | gaseous |  | Hydrogen (no surface) | 248 K at 1 bar | none | none |  | none | 1.40 × Earth’s, radioactive |  |  |
| **Arre VI** | gaseous |  | Hydrogen (no surface) | 152 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arre VI a | old ice | about 6.1 billion years | None | 96 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VI b | old ice | about 6.4 billion years | None | 96 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VI c | old ice | about 6.5 billion years | None | 96 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VI d | old ice | about 6.5 billion years | None | 96 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Arre VI e | old ice | about 6.5 billion years | None | 100 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Arre VII** | gaseous |  | Hydrogen (no surface) | 114 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arre VII a | old ice | about 6.4 billion years | None | 72 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VII b | old ice | about 6.5 billion years | None | 72 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VII c | old ice | about 6.5 billion years | None | 72 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Arre VII d | old ice | about 5.9 billion years | None | 75 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Arre VIII** | gaseous |  | Hydrogen (no surface) | 83 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Arre VIII a | old ice | about 6.5 billion years | None | 54 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Arre I** | A volcanic planet under 156 bar of carbon dioxide |  |  |
| **Arre II** | A volcanic planet under 121 bar of carbon dioxide |  |  |
| **Arre III** | A volcanic planet under 138 bar of carbon dioxide |  |  |
| ↳ Arre III a | A moon of cratered rock |  |  |
| **Arre IV** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.0 planet radii, origin: dust, 1.3 × 10¹⁰ kg, τ 0.000014 |
| ↳ Arre IV a | A large moon under 9.15 bar of carbon dioxide and oxygen, with oceans and continents |  |  |
| **Arre V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 2.7 × 10¹⁰ kg, τ 0.00031 |
| **Arre VI** | An ice giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 4.2 × 10¹⁰ kg, τ 0.000029 |
| ↳ Arre VI a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VI b | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VI c | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VI d | A small moon of old ice, separated into rock and ice |  |  |
| ↳ Arre VI e | A small moon of old, dark ice, partly separated into rock and ice |  |  |
| **Arre VII** | An ice giant |  |  |
| ↳ Arre VII a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VII b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Arre VII d | A small moon of old, dark ice, partly separated into rock and ice |  |  |
| **Arre VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 8.7 × 10¹⁰ kg, τ 0.0000024 |
| ↳ Arre VIII a | A moon of old, dark ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Arre I** | Carbon dioxide (air, 99% of the air, 8.4 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 1.0 × 10¹⁶ t); Silicate rock (crust, 71% of the body, 1.7 × 10¹⁸ t); Lean sulfide ore (lava plains, 1.1% copper, 3.9 × 10¹⁵ t) |
| **Arre II** | Carbon dioxide (air, 99% of the air, 6.1 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 7.3 × 10¹⁵ t); Silicate rock (crust, 65% of the body, 1.5 × 10¹⁸ t); Lean sulfide ore (lava plains, 1.2% copper, 2.6 × 10¹⁵ t) |
| **Arre III** | Carbon dioxide (air, 99% of the air, 7.0 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 8.4 × 10¹⁵ t); Silicate rock (crust, 64% of the body, 1.6 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.32% copper, 1.7 × 10¹⁵ t); Lean sulfide ore (impact crater, 0.91% copper, 4.4 × 10¹² t); **Rich rare-earth ore (crust, 3% rare earths, 1.1 × 10¹⁵ t)**; Lean uranium ore (crust, 0.0017% uranium, 1.1 × 10¹⁵ t) |
| ↳ Arre III a | Water ice (polar craters, 6.4% of the body, 5.7 × 10¹⁰ t); Silicate rock (crust, 93% of the body, 8.4 × 10¹⁶ t); Lean sulfide ore (crust, 0.3% copper, 2.4 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 3.7 × 10¹³ t); Salts (old sea beds, 9.3% of the body, 1.9 × 10¹² t) |
| ↳ Arre IV a | Carbon dioxide (air, 99% of the air, 4.4 × 10¹⁶ t); Nitrogen (air, 1.2% of the air, 5.2 × 10¹⁴ t); Silicate rock (crust, 94% of the body, 5.1 × 10¹⁷ t); Lean sulfide ore (crust, 0.71% copper, 8.4 × 10¹⁴ t); Lean rare-earth ore (crust, 0.1% rare earths, 9.8 × 10¹⁴ t); Lean uranium ore (crust, 0.001% uranium, 6.5 × 10¹⁴ t); **Rich phosphate (old sea beds, 10% phosphorus, 6.0 × 10¹² t)**; Lean phosphate (crust, 2.1% phosphorus, 1.4 × 10¹⁵ t); Salts (old sea beds, 33% of the body, 4.6 × 10¹³ t) |
| ↳ Arre V a | Silicate rock (whole body, 74% of the body, 1.2 × 10¹³ t); Lean iron-nickel (whole body, 7.1% metal, 1.6 × 10¹³ t) |
| ↳ Arre V b | Carbonaceous rock (whole body, 1.7% carbon, 7.3 × 10¹³ t) |
| ↳ Arre VI a | Water ice (surface ice, 3.8% of the body, 1.8 × 10¹⁴ t) |
| ↳ Arre VI b | Water ice (surface ice, 46% of the body, 4.0 × 10¹⁵ t) |
| ↳ Arre VI c | Water ice (surface ice, 62% of the body, 2.3 × 10¹⁵ t) |
| ↳ Arre VI d | Water ice (surface ice, 60% of the body, 2.7 × 10¹⁵ t) |
| ↳ Arre VI e | Water ice (surface ice, 61% of the body, 2.5 × 10¹⁵ t) |
| ↳ Arre VI f | Water ice (whole body, 60% of the body, 6.5 × 10¹¹ t); Carbonaceous rock (whole body, 2.3% carbon, 4.3 × 10¹¹ t); Salts (whole body, 37% of the body, 2.2 × 10¹⁰ t) |
| ↳ Arre VI g | Water ice (whole body, 60% of the body, 1.1 × 10¹⁴ t); Carbonaceous rock (whole body, 1.7% carbon, 7.1 × 10¹³ t) |
| ↳ Arre VI h | Water ice (whole body, 55% of the body, 1.4 × 10¹² t); Carbonaceous rock (whole body, 1.3% carbon, 1.2 × 10¹² t); Salts (whole body, 13% of the body, 5.2 × 10¹⁰ t) |
| ↳ Arre VI i | Water ice (whole body, 60% of the body, 4.2 × 10¹¹ t); Carbonaceous rock (whole body, 3.1% carbon, 2.8 × 10¹¹ t) |
| ↳ Arre VII a | Water ice (surface ice, 27% of the body, 1.0 × 10¹⁵ t); Carbon dioxide (surface ice, 0.61% of the body, 2.3 × 10¹³ t); Lean ammonia (surface ice, 1.4% of the ice, 1.1 × 10¹⁵ t) |
| ↳ Arre VII b | Water ice (surface ice, 52% of the body, 2.1 × 10¹⁵ t); Carbon dioxide (surface ice, 1.1% of the body, 4.2 × 10¹³ t); Lean ammonia (surface ice, 0.75% of the ice, 2.2 × 10¹⁵ t) |
| ↳ Arre VII c | Water ice (surface ice, 55% of the body, 4.1 × 10¹⁵ t); Carbon dioxide (surface ice, 0.65% of the body, 4.9 × 10¹³ t); Lean ammonia (surface ice, 1.3% of the ice, 4.2 × 10¹⁵ t) |
| ↳ Arre VII d | Water ice (surface ice, 57% of the body, 3.4 × 10¹⁵ t); Carbon dioxide (surface ice, 1.1% of the body, 6.3 × 10¹³ t); Lean ammonia (surface ice, 0.63% of the ice, 3.5 × 10¹⁵ t) |
| ↳ Arre VII e | Water ice (whole body, 62% of the body, 2.4 × 10¹⁵ t); Carbon dioxide (whole body, 6.1% of the body, 2.4 × 10¹⁴ t); Lean ammonia (whole body, 1.1% of the ice, 2.7 × 10¹⁵ t); Carbonaceous rock (whole body, 2.3% carbon, 1.2 × 10¹⁵ t); Salts (whole body, 17% of the body, 7.9 × 10¹³ t) |
| ↳ Arre VII f | Water ice (whole body, 64% of the body, 2.2 × 10¹⁵ t); Carbonaceous rock (whole body, 5.1% carbon, 1.2 × 10¹⁵ t); Salts (whole body, 23% of the body, 6.8 × 10¹³ t) |
| ↳ Arre VII g | Water ice (whole body, 54% of the body, 3.2 × 10¹⁵ t); Carbon dioxide (whole body, 4.4% of the body, 2.6 × 10¹⁴ t); Lean ammonia (whole body, 1.2% of the ice, 3.5 × 10¹⁵ t); Carbonaceous rock (whole body, 1.1% carbon, 2.4 × 10¹⁵ t); Salts (whole body, 28% of the body, 1.2 × 10¹⁴ t) |
| ↳ Arre VII h | Water ice (whole body, 54% of the body, 2.6 × 10¹⁵ t); Carbon dioxide (whole body, 2.8% of the body, 1.4 × 10¹⁴ t); Lean ammonia (whole body, 0.84% of the ice, 2.8 × 10¹⁵ t); Carbonaceous rock (whole body, 3.4% carbon, 2.1 × 10¹⁵ t) |
| ↳ Arre VIII a | Water ice (surface ice, 47% of the body, 8.5 × 10¹⁵ t); Carbon dioxide (surface ice, 9.7% of the body, 1.8 × 10¹⁵ t); Methane (surface ice, 0.65% of the body, 1.2 × 10¹⁴ t); Lean ammonia (surface ice, 1.2% of the ice, 1.0 × 10¹⁶ t) |
| ↳ Arre VIII b | Water ice (whole body, 47% of the body, 1.5 × 10¹³ t); Carbon dioxide (whole body, 12% of the body, 3.8 × 10¹² t); Lean ammonia (whole body, 0.91% of the ice, 1.9 × 10¹³ t); Carbonaceous rock (whole body, 5% carbon, 1.3 × 10¹³ t); Salts (whole body, 38% of the body, 6.4 × 10¹¹ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 3.28 to 6.16 AU | asteroid | 9.1 × 10⁻⁴ M⊕ | 970,000 / 7,400 / 56 | 669 km | 95% carbon-rich, 5% metal | 0.10, 7.3° |

Named small bodies: 29 asteroids, 1 dwarf planet, 8 comets (inner belt: dwarf planet 1, inner belt: asteroid 26, stray: asteroid 3, comet: comet 8); 29 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Arre A-1 | dwarf planet, inner belt | 3.97 AU, 0.12 | 669 | partial | Water ice (whole body, 53% of the body, 9.9 × 10¹⁷ t); Carbonaceous rock (whole body, 7.3% carbon, 8.7 × 10¹⁷ t); Salts (whole body, 12% of the body, 3.7 × 10¹⁶ t) |
| Arre A-2 | asteroid, inner belt | 5.06 AU, 0.15 | 383 | partial | Water ice (whole body, 60% of the body, 1.9 × 10¹⁷ t); Carbonaceous rock (whole body, 4.5% carbon, 1.3 × 10¹⁷ t) |
| Arre A-3 | asteroid, inner belt | 5.79 AU, 0.09 | 46 | partial | Water ice (whole body, 63% of the body, 2.7 × 10¹⁴ t); Carbonaceous rock (whole body, 1.1% carbon, 1.6 × 10¹⁴ t); Salts (whole body, 13% of the body, 8.4 × 10¹² t) |
| Arre A-4 | asteroid, stray | 3.55 AU, 0.61 | 26 | partial | Water ice (whole body, 65% of the body, 4.9 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 2.6 × 10¹³ t) |
| Arre A-5 | asteroid, inner belt | 5.18 AU, 0.06 | 24 | partial | Water ice (whole body, 65% of the body, 4.0 × 10¹³ t); Carbonaceous rock (whole body, 2.1% carbon, 2.1 × 10¹³ t); Salts (whole body, 26% of the body, 1.2 × 10¹² t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Arre I**: 793 yr: A core formed at 0.41 AU, 1.22 M⊕ of solids · 10 Myr: Volcanoes became active · 14 Myr: Asteroids and comets brought water, 4.17e-5 M⊕ · 356 Myr: The last of the water escaped to space · 356 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3 large impacts, the largest crater 1040 km
- **Arre II**: 846 yr: A core formed at 0.57 AU, 1.00 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 14 Myr: Asteroids and comets brought water, 7.44e-5 M⊕ · 356 Myr: The last of the water escaped to space · 356 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1 large impact, the largest crater 409 km
- **Arre III**: 4.2 kyr: A core formed at 0.97 AU, 1.11 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface water boiled · 33 Myr: Asteroids and comets brought water, 5.07e-5 M⊕ · 356 Myr: The last of the water escaped to space · 356 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2 large impacts, the largest crater 1196 km
- Arre III a: 16 Myr: Volcanoes became active · 16 Myr: The surface ice melted into seas · 16 Myr: An atmosphere gathered · 20 Myr: The oceans boiled in a runaway greenhouse · 116 Myr: The last of the water escaped to space · 116 Myr: The last of the atmosphere was lost · 868 Myr: The volcanoes fell silent · 6.5 Gyr: Ice gathered in craters at the poles that never see the sun · 2 large impacts, the largest crater 652 km
- **Arre IV**: 108 kyr: A core formed at 1.92 AU, 5.89 M⊕ of solids · 10 Myr: The surface ice melted into seas · 14 Myr: Asteroids and comets brought water, 5.83e-4 M⊕ · 1 large impact, the largest crater 115 km
- Arre IV a: 20 Myr: Volcanoes became active · 356 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: The surface ice melted into seas · 2.1 Gyr: Simple life began in the seas · 4.1 Gyr: The volcanoes fell silent · 4.1 Gyr: Life began to make oxygen · 4.1 Gyr: Oxygen from life made the water oxidising · 2 large impacts, the largest crater 1253 km
- **Arre V**: 143 kyr: A core formed at 2.84 AU, 3.10 M⊕ of solids · 29 Myr: Asteroids and comets brought water, 0.00109 M⊕
- **Arre VI**: 1.9 Myr: A core formed at 7.51 AU, 17.9 M⊕ of solids · 1.9 Myr: It gathered gas into an ice giant of 21.0 M⊕
- Arre VI a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 24 Myr: The volcanoes fell silent · 868 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 282 km
- Arre VI b: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2.7 Gyr: The ocean under the ice froze solid · 2.7 Gyr: Life under the ice died out as its ocean froze · 2 large impacts, the largest crater 392 km
- Arre VI c: 10 Myr: An ocean formed under the ice · 284 Myr: The ocean under the ice froze solid
- Arre VI d: 10 Myr: An ocean formed under the ice · 356 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 280 km
- Arre VI e: 10 Myr: An ocean formed under the ice · 284 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 137 km
- **Arre VII**: 20 Myr: A core formed at 13.32 AU, 20.9 M⊕ of solids · 20 Myr: It gathered gas into an ice giant of 22.1 M⊕
- Arre VII a: 24 Myr: An ocean formed under the ice · 556 Myr: The ocean under the ice froze solid
- Arre VII b: 24 Myr: An ocean formed under the ice · 445 Myr: The ocean under the ice froze solid
- Arre VII c: 24 Myr: An ocean formed under the ice · 1.7 Gyr: The ocean under the ice froze solid
- Arre VII d: 24 Myr: An ocean formed under the ice · 556 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 639 km
- **Arre VIII**: 19 Myr: A core formed at 25.36 AU, 21.5 M⊕ of solids · 19 Myr: It gathered gas into an ice giant of 25.3 M⊕
- Arre VIII a: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 38 Myr: The last of the atmosphere was lost · 93 Myr: An atmosphere gathered · 182 Myr: The last of the atmosphere was lost · 2.7 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 162 km

<a id="seed-134"></a>

## Tesomen (`seed-134`)

Seed `seed-134` · generator 11 · age 5.71 Gyr · migration: None

Tesomen is an F (yellow-white dwarf) star of 1.12 M☉, 5.71 Gyr old, with 5 planets (4 gas giants and 1 ice giant), 16 moons (10 large enough to have a world), 31 asteroids, 1 dwarf planet, 4 comets. The planets stayed about where they formed. Of note: oceans under ice on Tesomen IV c; 0.1 bar or more of nitrogen on Tesomen IV c; active volcanoes on Tesomen III a; resonant chains of moons round Tesomen III and Tesomen V; rings round Tesomen II, Tesomen III, Tesomen IV and Tesomen V.

### Star

|  |  |
| --- | --- |
| Type | F (yellow-white dwarf) |
| Phase | main sequence |
| Mass | 1.124 M☉ |
| Luminosity | 1.69 L☉ |
| Radius | 1.07 R☉ |
| Temperature | 6368 K |
| Age; main-sequence lifetime | 5.71 Gyr; 6.64 Gyr |
| Metallicity | 1.05 × Sun |
| Early heat (²⁶Al) | 0.41 × Sun |
| Element mix (× Sun) | phosphorus 1.42, sulfur 2.23, C/O 0.86, uranium and thorium 0.40 |
| Disk | 0.071 M☉, 0.062 AU to 38.0 AU, gas gone at 1.3 Myr |
| Ice lines | water 3.53 AU, ammonia 14.1 AU, carbon dioxide 15.9 AU, methane 113.3 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Tesomen I** | gas giant | 0.36 AU | 0.057 | 3.3° | 73.6 d | 286 M⊕ | 71,755 | 1.10 | 486 K | 95% gas, 4% rock, 1% iron |
| **Tesomen II** | gas giant | 0.87 AU | 0.112 | 1.6° | 281 d | 97.5 M⊕ | 68,802 | 0.43 | 311 K | 77% gas, 15% rock, 9% iron |
| **Tesomen III** | gas giant | 2.59 AU | 0.033 | 4.2° | 3.92 yr | 530 M⊕ | 69,827 | 2.22 | 181 K | 98% gas, 2% rock |
| ↳ Tesomen III a | disk moon | 7.64 Rp (533,786 km) | 0.008 | 0.7° | 1.95 d | 1.0 × 10²³ kg (0.0176 M⊕) | 1,820 | 4.16 |  | 64% rock, 36% iron |
| ↳ Tesomen III b | disk moon | 12.1 Rp (847,336 km) | 0.003 | 0.3° | 3.9 d | 1.4 × 10²³ kg (0.0232 M⊕) | 1,999 | 4.15 |  | 65% rock, 35% iron |
| ↳ Tesomen III c | disk moon | 19.3 Rp (1,345,068 km) | 0.001 | 1.0° | 7.8 d | 1.8 × 10²³ kg (0.0305 M⊕) | 2,178 | 4.21 |  | 63% rock, 37% iron |
| ↳ Tesomen III d | capture moon, small | 59.5 Rp (4,154,913 km) | 0.374 | 36.8° | 42.4 d | 5.5 × 10¹⁵ kg | 7.5 | 3.09 |  | 75% rock, 25% iron |
| ↳ Tesomen III e | capture moon, small | 62.2 Rp (4,341,218 km) | 0.316 | 147.1° | 45.2 d | 1.6 × 10¹⁶ kg | 11 | 3.14 |  | 72% rock, 28% iron |
| **Tesomen IV** | gas giant | 10.1 AU | 0.040 | 5.1° | 30.5 yr | 550 M⊕ | 69,714 | 2.32 | 91 K | 95% gas, 3% water, 2% rock |
| ↳ Tesomen IV a | disk moon | 7.66 Rp (534,106 km) | 0.007 | 0.9° | 1.92 d | 2.7 × 10²³ kg (0.0451 M⊕) | 3,054 | 2.26 |  | 46% rock, 29% iron, 25% water |
| ↳ Tesomen IV b | disk moon | 15.8 Rp (1,103,955 km) | 0.008 | 0.6° | 5.7 d | 1.3 × 10²³ kg (0.0225 M⊕) | 2,799 | 1.46 |  | 54% water, 34% rock, 13% iron |
| ↳ Tesomen IV c | disk moon | 27.1 Rp (1,888,093 km) | 0.003 | 0.3° | 12.7 d | 4.2 × 10²³ kg (0.0699 M⊕) | 4,062 | 1.49 |  | 52% water, 35% rock, 13% iron |
| ↳ Tesomen IV d | capture moon, small | 271 Rp (18,891,232 km) | 0.495 | 143.7° | 403 d | 1.3 × 10¹⁶ kg | 14 | 1.21 |  | 52% water, 30% rock, 18% iron |
| ↳ Tesomen IV e | capture moon, small | 428 Rp (29,859,723 km) | 0.163 | 134.1° | 801 d | 7.7 × 10¹⁸ kg | 120 | 1.07 |  | 62% water, 26% rock, 12% iron |
| ↳ Tesomen IV f | capture moon, small | 468 Rp (32,638,544 km) | 0.254 | 47.5° | 916 d | 6.2 × 10¹⁷ kg | 50 | 1.22 |  | 51% water, 31% rock, 18% iron |
| **Tesomen V** | ice giant | 34.4 AU | 0.086 | 2.4° | 191 yr | 32.7 M⊕ | 36,182 | 0.99 | 50 K | 48% water, 23% rock, 11% gas, 10% other ices, 9% iron |
| ↳ Tesomen V a | disk moon | 6.24 Rp (225,611 km) | 0.001 | 0.9° | 2.16 d | 9.1 × 10²¹ kg (0.00152 M⊕) | 864 | 3.36 |  | 67% rock, 27% iron, 5% water |
| ↳ Tesomen V b | disk moon | 9.9 Rp (358,132 km) | 0.005 | 0.7° | 4.31 d | 3.7 × 10²¹ kg | 834 | 1.53 |  | 43% water, 32% rock, 17% iron, 9% other ices |
| ↳ Tesomen V c | disk moon | 17.8 Rp (642,861 km) | 0.007 | 0.6° | 10.4 d | 5.6 × 10²¹ kg | 999 | 1.35 |  | 51% water, 27% rock, 12% iron, 10% other ices |
| ↳ Tesomen V d | disk moon | 28.2 Rp (1,021,468 km) | 0.004 | 0.4° | 20.8 d | 4.9 × 10²¹ kg | 959 | 1.33 |  | 53% water, 24% rock, 13% iron, 11% other ices |
| ↳ Tesomen V e | capture moon, small | 1160 Rp (42,137,573 km) | 0.438 | 135.0° | 15.1 yr | 3.5 × 10¹⁶ kg | 20 | 1.07 |  | 53% water, 22% rock, 15% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Tesomen I** | gaseous |  | Hydrogen (no surface) | 729 K at 1 bar | none | none |  | none |  |  |  |
| **Tesomen II** | gaseous |  | Hydrogen (no surface) | 467 K at 1 bar | none | none |  | none |  |  |  |
| **Tesomen III** | gaseous |  | Hydrogen (no surface) | 271 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Tesomen III a | volcanic | renewed today | None | 191 K | none | polar caps | yes | none | 4.93 × Earth’s, mostly tidal | resonant chain, tidally heated, dark trailing side |  |
| ↳ Tesomen III b | cratered | about 4.5 billion years | None | 191 K | none | polar caps |  | none | 0.02 × Earth’s, mostly tidal | resonant chain, dark trailing side, stained by sulfur |  |
| ↳ Tesomen III c | cratered | about 4.4 billion years | None | 196 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, dark leading side, dark trailing side |  |
| **Tesomen IV** | gaseous |  | Hydrogen (no surface) | 137 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Tesomen IV a | old ice | about 3.1 billion years | None | 86 K | none | global |  | none | 0.01 × Earth’s, partly tidal | partly separated, dark trailing side |  |
| ↳ Tesomen IV b | old ice | about 4.4 billion years | None | 86 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark trailing side |  |
| ↳ Tesomen IV c | old ice | about 3 billion years | Nitrogen, 0.292 bar, with 5% methane | 91 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | partly separated, hazy | methane rising from below |
| **Tesomen V** | gaseous |  | Hydrogen (no surface) | 74 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Tesomen V a | old ice | about 5.1 billion years | None | 47 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated |  |
| ↳ Tesomen V b | old ice | about 5.7 billion years | None | 50 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated |  |
| ↳ Tesomen V c | old ice | about 5.2 billion years | None | 47 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Tesomen V d | old ice | about 5.6 billion years | None | 49 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Tesomen I** | A gas giant |  |  |
| **Tesomen II** | A gas giant |  | Faint dust rings, 1.3 to 2.7 planet radii, origin: dust, 4.1 × 10⁹ kg, τ 0.0000013 |
| **Tesomen III** | A gas giant |  | Faint dust rings, 1.3 to 2.5 planet radii, origin: dust, 1.9 × 10¹² kg, τ 0.00012 |
| ↳ Tesomen III a | A volcanic, tidally heated moon in a resonant chain | innermost, forced e 0.0082 |  |
| ↳ Tesomen III b | A moon of cratered rock in a resonant chain, stained by sulfur | 2 : 1 with the moon inside, forced e 0.0028 |  |
| ↳ Tesomen III c | A large moon of cratered rock in a resonant chain, dark on its leading side | 2 : 1 with the moon inside, forced e 0.0011 |  |
| **Tesomen IV** | A gas giant |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 1.2 × 10¹² kg, τ 0.00023 |
| ↳ Tesomen IV a | A large moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Tesomen IV b | A large moon of old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Tesomen IV c | A large, hazy moon under 0.292 bar of nitrogen, with an ocean under old ice, methane rising from below now |  |  |
| **Tesomen V** | An ice giant |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 1.5 × 10¹¹ kg, τ 0.0002 |
| ↳ Tesomen V a | A moon of old ice in a resonant chain, partly separated into rock and ice | innermost, forced e 0.0011 |  |
| ↳ Tesomen V b | A moon of old ice in a resonant chain, never separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0051 |  |
| ↳ Tesomen V c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Tesomen V d | A moon of old, dark ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| ↳ Tesomen III a | Water ice (polar craters, 3.9% of the body, 8.5 × 10¹⁰ t); Silicate rock (crust, 64% of the body, 1.2 × 10¹⁷ t); **Rich light-metal ore (lava plains, 11% light metals, 5.2 × 10¹³ t)**; Lean light-metal ore (crust, 5.7% light metals, 1.3 × 10¹⁴ t); Lean sulfide ore (lava plains, 0.62% copper, 8.8 × 10¹³ t); Lean sulfide ore (impact crater, 1.2% copper, 3.8 × 10¹¹ t); Lean rare-earth ore (crust, 0.17% rare earths, 4.6 × 10¹⁴ t); Lean uranium ore (crust, 0.0012% uranium, 5.3 × 10¹³ t) |
| ↳ Tesomen III b | Water ice (polar craters, 2.5% of the body, 2.8 × 10¹⁰ t); Silicate rock (crust, 65% of the body, 1.5 × 10¹⁷ t); Lean light-metal ore (crust, 4.4% light metals, 5.7 × 10¹³ t); Lean rare-earth ore (crust, 0.069% rare earths, 6.6 × 10¹⁴ t); Lean uranium ore (crust, 0.0026% uranium, 3.5 × 10¹⁴ t); Lean phosphate (crust, 2.2% phosphorus, 3.8 × 10¹⁴ t) |
| ↳ Tesomen III c | Silicate rock (crust, 63% of the body, 1.8 × 10¹⁷ t); Lean light-metal ore (crust, 4.6% light metals, 6.6 × 10¹³ t); Lean phosphate (crust, 5% phosphorus, 2.7 × 10¹⁴ t) |
| ↳ Tesomen III d | Silicate rock (whole body, 75% of the body, 4.1 × 10¹² t); Lean iron-nickel (whole body, 13% metal, 5.5 × 10¹² t) |
| ↳ Tesomen III e | Carbonaceous rock (whole body, 1.9% carbon, 1.6 × 10¹³ t) |
| ↳ Tesomen IV a | Water ice (surface ice, 25% of the body, 2.8 × 10¹⁶ t) |
| ↳ Tesomen IV b | Water ice (surface ice, 54% of the body, 4.9 × 10¹⁶ t) |
| ↳ Tesomen IV c | Water ice (surface ice, 52% of the body, 1.0 × 10¹⁷ t); Methane (air, 5% of the air, 1.8 × 10¹⁴ t); Nitrogen (air, 95% of the air, 3.4 × 10¹⁵ t); Salts (ocean under ice, 22% of the body, 2.1 × 10¹⁸ t) |
| ↳ Tesomen IV d | Water ice (whole body, 52% of the body, 6.6 × 10¹² t); Carbonaceous rock (whole body, 1.1% carbon, 6.1 × 10¹² t); Salts (whole body, 39% of the body, 2.6 × 10¹¹ t) |
| ↳ Tesomen IV e | Water ice (whole body, 62% of the body, 4.8 × 10¹⁵ t); Carbonaceous rock (whole body, 4.8% carbon, 3.0 × 10¹⁵ t) |
| ↳ Tesomen IV f | Water ice (whole body, 51% of the body, 3.2 × 10¹⁴ t); Carbonaceous rock (whole body, 3.4% carbon, 3.0 × 10¹⁴ t); Salts (whole body, 17% of the body, 1.2 × 10¹³ t) |
| ↳ Tesomen V a | Water ice (surface ice, 4.8% of the body, 4.2 × 10¹⁴ t); Carbon dioxide (surface ice, 0.75% of the body, 6.5 × 10¹³ t); Lean ammonia (surface ice, 0.74% of the ice, 4.9 × 10¹⁴ t) |
| ↳ Tesomen V b | Water ice (surface ice, 45% of the body, 3.7 × 10¹⁵ t); Carbon dioxide (surface ice, 5% of the body, 4.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.3% of the ice, 4.2 × 10¹⁵ t); Carbonaceous rock (crust, 6.4% carbon, 2.6 × 10¹⁶ t) |
| ↳ Tesomen V c | Water ice (surface ice, 47% of the body, 5.5 × 10¹⁵ t); Carbon dioxide (surface ice, 13% of the body, 1.5 × 10¹⁵ t); Lean ammonia (surface ice, 0.53% of the ice, 7.2 × 10¹⁵ t) |
| ↳ Tesomen V d | Water ice (surface ice, 48% of the body, 5.2 × 10¹⁵ t); Carbon dioxide (surface ice, 14% of the body, 1.5 × 10¹⁵ t); Lean ammonia (surface ice, 1.2% of the ice, 6.9 × 10¹⁵ t) |
| ↳ Tesomen V e | Water ice (whole body, 55% of the body, 1.9 × 10¹³ t); Carbon dioxide (whole body, 6.6% of the body, 2.3 × 10¹² t); Lean ammonia (whole body, 0.98% of the ice, 2.2 × 10¹³ t); Carbonaceous rock (whole body, 1.6% carbon, 1.3 × 10¹³ t); Salts (whole body, 38% of the body, 7.0 × 10¹¹ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 3.71 to 5.90 AU | asteroid | 3.3 × 10⁻⁴ M⊕ | 360,000 / 3,100 / 26 | 492 km | 95% carbon-rich, 5% metal | 0.09, 6.7° |

Named small bodies: 31 asteroids, 1 dwarf planet, 4 comets (inner belt: dwarf planet 1, inner belt: asteroid 28, stray: asteroid 3, comet: comet 4); 2 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Tesomen A-1 | dwarf planet, inner belt | 5.03 AU, 0.03 | 492 | partial | Water ice (whole body, 59% of the body, 4.1 × 10¹⁷ t); Carbonaceous rock (whole body, 1% carbon, 2.8 × 10¹⁷ t) |
| Tesomen A-2 | asteroid, inner belt | 5.06 AU, 0.02 | 100 | none | Water ice (whole body, 56% of the body, 2.7 × 10¹⁵ t); Carbonaceous rock (whole body, 2.4% carbon, 2.1 × 10¹⁵ t) |
| Tesomen A-3 | asteroid, inner belt | 5.16 AU, 0.02 | 92 | partial, broken core | **Rich iron-nickel (whole body, 90% metal, 2.1 × 10¹⁶ t)**; **Rich platinum-group ore (whole body, 3.3 g/t platinum group, 2.1 × 10¹⁶ t)** |
| Tesomen A-4 | asteroid, stray | 3.53 AU, 0.48 | 79 | none | Water ice (whole body, 58% of the body, 1.3 × 10¹⁵ t); Carbonaceous rock (whole body, 2.1% carbon, 9.6 × 10¹⁴ t) |
| Tesomen A-5 | asteroid, inner belt | 4.10 AU, 0.13 | 56 | none | Water ice (whole body, 60% of the body, 4.7 × 10¹⁴ t); Carbonaceous rock (whole body, 1% carbon, 3.2 × 10¹⁴ t) |

Rich deposits on small bodies: iron-nickel on 1, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Tesomen I**: 95 yr: A core formed at 0.36 AU, 13.7 M⊕ of solids · 95 yr: It gathered gas into a gas giant of 286 M⊕
- **Tesomen II**: 185 yr: A core formed at 0.87 AU, 22.9 M⊕ of solids · 185 yr: It gathered gas into a gas giant of 97.5 M⊕
- **Tesomen III**: 19 kyr: A core formed at 2.59 AU, 13.3 M⊕ of solids · 19 kyr: It gathered gas into a gas giant of 530 M⊕
- Tesomen III a: 10 Myr: Volcanoes became active · 37 Myr: The last of the atmosphere was lost · 332 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 5.7 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 529 km
- Tesomen III b: 10 Myr: Volcanoes became active · 138 Myr: The last of the atmosphere was lost · 332 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.5 Gyr: The volcanoes fell silent · 5.7 Gyr: Ice gathered in craters at the poles that never see the sun
- Tesomen III c: 10 Myr: Volcanoes became active · 332 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 413 Myr: The last of the atmosphere was lost · 1.5 Gyr: The volcanoes fell silent
- **Tesomen IV**: 35 kyr: A core formed at 10.15 AU, 27.1 M⊕ of solids · 35 kyr: It gathered gas into a gas giant of 550 M⊕
- Tesomen IV a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 89 Myr: The last of the atmosphere was lost · 1.2 Gyr: The volcanoes fell silent · 5.7 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 1565 km
- Tesomen IV b: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 89 Myr: The last of the atmosphere was lost · 3.7 Gyr: The ocean under the ice froze solid
- Tesomen IV c: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 797 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 1701 km
- **Tesomen V**: 4.9 Myr: A core formed at 34.43 AU, 29.2 M⊕ of solids · 4.9 Myr: It gathered gas into an ice giant of 32.7 M⊕
- Tesomen V a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 58 Myr: The last of the atmosphere was lost · 138 Myr: The volcanoes fell silent · 1.5 Gyr: The ocean under the ice froze solid
- Tesomen V b: 
- Tesomen V c: 640 Myr: Some of its rock sank through its melted ice · 640 Myr: An ocean formed under the ice · 1.2 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 713 km
- Tesomen V d: 10 Myr: An ocean formed under the ice · 89 Myr: An atmosphere gathered · 111 Myr: The last of the atmosphere was lost · 640 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 736 km

<a id="seed-178"></a>

## Cidemo (`seed-178`)

Seed `seed-178` · generator 11 · age 9.55 Gyr · migration: None

Cidemo is a G (red giant) star of 1.03 M☉ that has left the main sequence, 9.55 Gyr old, with 7 planets (4 sub-Neptunes, 2 gas giants and 1 ice giant), 21 moons (13 large enough to have a world), 34 asteroids. The planets stayed about where they formed. Of note: surface water on Cidemo V b, Cidemo V c, Cidemo V d, Cidemo V e and Cidemo VI d; resonant chains of moons round Cidemo VI; rings round Cidemo I, Cidemo II, Cidemo III, Cidemo IV, Cidemo VI and Cidemo VII; 1 bodies swallowed by the star; thawed: Cidemo V b, Cidemo V c, Cidemo V d, Cidemo V e and Cidemo VI d.

### Star

|  |  |
| --- | --- |
| Type | G (red giant) |
| Phase | red giant, left the main sequence 1.0 Gyr ago |
| Mass | 1.033 M☉ (1.044 on the main sequence) |
| Luminosity | 178 L☉ (1.22 on the main sequence) |
| Radius | 30.9 R☉ (1.03 on the main sequence) |
| Temperature | 3798 K (5987 K on the main sequence) |
| Age; main-sequence lifetime | 9.55 Gyr; 8.59 Gyr |
| Metallicity | 1.36 × Sun |
| Early heat (²⁶Al) | 0.42 × Sun |
| Element mix (× Sun) | phosphorus 1.12, sulfur 1.25, C/O 1.25, uranium and thorium 2.42 |
| Disk | 0.0062 M☉, 0.073 AU to 47.0 AU, gas gone at 5.5 Myr |
| Ice lines | water 2.99 AU, ammonia 12.0 AU, carbon dioxide 13.5 AU, methane 96.1 AU |

- The star is past its prime and has swollen into a red giant.
- It swallowed 1 planet.
- Its heat thawed the ice of Cidemo V b, Cidemo V c, Cidemo V d, Cidemo V e and Cidemo VI d.

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Cidemo I** | sub-Neptune | 0.66 AU | 0.129 | 3.5° | 194 d | 2.26 M⊕ | 14,874 | 0.98 | 1147 K | 68% rock, 32% iron; hydrogen envelope 0.64% of the mass |
| **Cidemo II** | sub-Neptune | 1.23 AU | 0.090 | 1.7° | 488 d | 4.51 M⊕ | 18,002 | 1.10 | 842 K | 72% rock, 26% iron, 2% gas; hydrogen envelope 2% of the mass |
| **Cidemo III** | sub-Neptune | 2.28 AU | 0.071 | 3.1° | 3.4 yr | 2.42 M⊕ | 13,406 | 1.43 | 617 K | 69% rock, 30% iron; hydrogen envelope 0.72% of the mass |
| **Cidemo IV** | sub-Neptune | 3.18 AU | 0.086 | 4.1° | 5.58 yr | 7.38 M⊕ | 18,666 | 1.62 | 523 K | 64% water, 25% rock, 10% iron; hydrogen envelope 0.84% of the mass |
| **Cidemo V** | gas giant | 6.20 AU | 0.076 | 0.7° | 15.2 yr | 151 M⊕ | 73,797 | 0.54 | 374 K | 87% gas, 7% water, 4% rock, 2% iron |
| ↳ Cidemo V a | disk moon | 5.23 Rp (385,677 km) | 0.004 | 179.6° | 2.25 d | 2.6 × 10²¹ kg | 542 | 3.96 |  | 71% rock, 29% iron |
| ↳ Cidemo V b | disk moon | 8 Rp (590,377 km) | 0.001 | 180.0° | 4.25 d | 1.5 × 10²² kg (0.0025 M⊕) | 1,176 | 2.19 |  | 49% rock, 26% water, 25% iron |
| ↳ Cidemo V c | disk moon | 13 Rp (961,179 km) | 0.001 | 179.3° | 8.83 d | 2.2 × 10²² kg (0.0036 M⊕) | 1,537 | 1.41 |  | 57% water, 27% rock, 16% iron |
| ↳ Cidemo V d | disk moon | 20.3 Rp (1,497,394 km) | 0.003 | 179.2° | 17.2 d | 1.1 × 10²² kg (0.00187 M⊕) | 1,249 | 1.36 |  | 61% water, 25% rock, 14% iron |
| ↳ Cidemo V e | disk moon | 34.5 Rp (2,547,885 km) | 0.007 | 179.1° | 38.1 d | 1.7 × 10²² kg (0.00281 M⊕) | 1,388 | 1.50 |  | 52% water, 36% rock, 12% iron |
| ↳ Cidemo V f | capture moon, small | 61.5 Rp (4,535,103 km) | 0.243 | 31.6° | 90.5 d | 7.1 × 10¹⁴ kg | 5.4 | 1.06 |  | 63% water, 25% rock, 12% iron |
| ↳ Cidemo V g | capture moon, small | 91.2 Rp (6,729,253 km) | 0.222 | 33.0° | 164 d | 3.0 × 10¹⁷ kg | 40 | 1.12 |  | 59% water, 26% rock, 15% iron |
| **Cidemo VI** | gas giant | 12.7 AU | 0.135 | 3.5° | 44.5 yr | 42.3 M⊕ | 42,056 | 0.81 | 262 K | 50% gas, 29% water, 12% rock, 6% iron, 3% other ices |
| ↳ Cidemo VI a | disk moon | 5.98 Rp (251,586 km) | 0.002 | 0.9° | 2.24 d | 4.8 × 10²¹ kg | 649 | 4.16 |  | 64% rock, 36% iron |
| ↳ Cidemo VI b | disk moon | 9.73 Rp (409,301 km) | 0.008 | 0.0° | 4.64 d | 2.0 × 10²¹ kg | 487 | 4.24 |  | 62% rock, 38% iron |
| ↳ Cidemo VI c | disk moon | 13.1 Rp (549,446 km) | 0.005 | 0.8° | 7.22 d | 1.3 × 10²¹ kg | 422 | 4.21 |  | 63% rock, 37% iron |
| ↳ Cidemo VI d | disk moon | 24.1 Rp (1,015,379 km) | 0.003 | 0.7° | 18.1 d | 9.6 × 10²¹ kg (0.0016 M⊕) | 1,201 | 1.32 |  | 59% water, 21% rock, 14% iron, 6% other ices |
| ↳ Cidemo VI e | capture moon, small | 157 Rp (6,596,773 km) | 0.202 | 173.0° | 300 d | 6.6 × 10¹⁷ kg | 53 | 1.07 |  | 63% water, 24% rock, 13% iron |
| ↳ Cidemo VI f | capture moon, small | 208 Rp (8,736,296 km) | 0.474 | 43.6° | 457 d | 6.9 × 10¹⁵ kg | 12 | 1.05 |  | 64% water, 24% rock, 12% iron |
| ↳ Cidemo VI g | capture moon, small | 410 Rp (17,250,144 km) | 0.222 | 58.7° | 3.47 yr | 1.2 × 10¹⁶ kg | 14 | 1.04 |  | 55% water, 24% rock, 11% other ices, 10% iron |
| ↳ Cidemo VI h | capture moon, small | 419 Rp (17,629,788 km) | 0.137 | 174.8° | 3.59 yr | 9.9 × 10¹⁵ kg | 13 | 1.03 |  | 56% water, 23% rock, 11% other ices, 10% iron |
| **Cidemo VII** | ice giant | 20.8 AU | 0.030 | 2.9° | 93.5 yr | 20.7 M⊕ | 27,582 | 1.40 | 204 K | 50% water, 17% rock, 14% gas, 10% other ices, 9% iron |
| ↳ Cidemo VII a | disk moon | 7.12 Rp (196,386 km) | 0.010 | 0.4° | 2.21 d | 9.8 × 10²⁰ kg | 386 | 4.07 |  | 67% rock, 33% iron |
| ↳ Cidemo VII b | disk moon | 14.2 Rp (392,258 km) | 0.003 | 0.3° | 6.23 d | 9.6 × 10²⁰ kg | 384 | 4.07 |  | 67% rock, 33% iron |
| ↳ Cidemo VII c | disk moon | 22.6 Rp (622,737 km) | 0.000 | 0.3° | 12.5 d | 1.3 × 10²¹ kg | 425 | 4.08 |  | 67% rock, 33% iron |
| ↳ Cidemo VII d | disk moon | 31.9 Rp (879,508 km) | 0.006 | 0.8° | 20.9 d | 3.5 × 10²⁰ kg | 269 | 4.24 |  | 62% rock, 38% iron |
| ↳ Cidemo VII e | capture moon, small | 568 Rp (15,655,346 km) | 0.202 | 40.9° | 4.3 yr | 3.9 × 10¹⁵ kg | 9.5 | 1.11 |  | 49% water, 28% rock, 13% iron, 10% other ices |
| ↳ Cidemo VII f | capture moon, small | 752 Rp (20,752,709 km) | 0.188 | 27.7° | 6.56 yr | 2.0 × 10¹⁷ kg | 36 | 1.02 |  | 56% water, 24% rock, 11% other ices, 9% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Cidemo I** | gaseous |  | Hydrogen (no surface) | 1720 K at 1 bar | none | none |  | none | 0.47 × Earth’s, radioactive |  |  |
| **Cidemo II** | gaseous |  | Hydrogen (no surface) | 1263 K at 1 bar | none | none |  | none | 0.72 × Earth’s, radioactive |  |  |
| **Cidemo III** | gaseous |  | Hydrogen (no surface) | 925 K at 1 bar | none | none |  | none | 0.52 × Earth’s, radioactive |  |  |
| **Cidemo IV** | gaseous |  | Hydrogen (no surface) | 784 K at 1 bar | none | none |  | none | 0.23 × Earth’s, radioactive | separated into rock and ice |  |
| **Cidemo V** | gaseous |  | Hydrogen (no surface) | 561 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Cidemo V a | cratered | about 9 billion years | None | 396 K | none | none |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Cidemo V b | ocean world | renewed today | Steam, 0.464 bar | 353 K | surface | none |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side, thawed |  |
| ↳ Cidemo V c | ocean world | renewed today | Steam, 0.464 bar | 353 K | surface | none |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side, thawed |  |
| ↳ Cidemo V d | ocean world | renewed today | Steam, 0.464 bar | 353 K | surface | none |  | none | Under 0.01 × Earth’s | partly separated, thawed |  |
| ↳ Cidemo V e | ocean world | renewed today | Steam, 2.03 bar | 393 K | surface | none |  | none | Under 0.01 × Earth’s | never separated, dark leading side, thawed |  |
| **Cidemo VI** | gaseous |  | Hydrogen (no surface) | 393 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Cidemo VI a | cratered | about 9.5 billion years | None | 277 K | none | polar caps |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Cidemo VI b | cratered | about 9 billion years | None | 247 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side, stripped of ice |  |
| ↳ Cidemo VI c | cratered | about 9.5 billion years | None | 267 K | none | none |  | none | Under 0.01 × Earth’s | never separated, dark trailing side, stripped of ice |  |
| ↳ Cidemo VI d | ocean world | about 9.5 billion years | Steam, 7.02 mbar | 275 K | surface | none |  | none | Under 0.01 × Earth’s | never separated, dark leading side, thawed |  |
| **Cidemo VII** | gaseous |  | Hydrogen (no surface) | 306 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Cidemo VII a | cratered | about 9.5 billion years | None | 192 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| ↳ Cidemo VII b | cratered | about 9.5 billion years | None | 192 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| ↳ Cidemo VII c | cratered | about 9.5 billion years | None | 208 K | none | none |  | none | Under 0.01 × Earth’s | never separated, stripped of ice |  |
| ↳ Cidemo VII d | cratered | about 9.5 billion years | None | 200 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, dark leading side, stripped of ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Cidemo I** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.9 planet radii, origin: dust, 1.7 × 10⁹ kg, τ 0.0000032 |
| **Cidemo II** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 1.2 × 10¹² kg, τ 0.00012 |
| **Cidemo III** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.6 planet radii, origin: dust, 7.7 × 10⁸ kg, τ 0.0000045 |
| **Cidemo IV** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.0 planet radii, origin: dust, 3.3 × 10¹⁰ kg, τ 0.000031 |
| **Cidemo V** | A gas giant |  |  |
| ↳ Cidemo V a | A small moon of cratered rock, dark on its trailing side |  |  |
| ↳ Cidemo V b | A thawed moon under 0.464 bar of steam, with a global ocean, dark on its trailing side |  |  |
| ↳ Cidemo V c | A thawed moon under 0.464 bar of steam, with a global ocean, dark on its trailing side |  |  |
| ↳ Cidemo V d | A thawed moon under 0.464 bar of steam, with a global ocean, partly separated into rock and ice |  |  |
| ↳ Cidemo V e | A thawed moon under 2.03 bar of steam, with a global ocean, dark on its leading side |  |  |
| **Cidemo VI** | A gas giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 2.7 × 10¹² kg, τ 0.000054 |
| ↳ Cidemo VI a | A small moon of cratered rock, dark on its trailing side | innermost, forced e 0.0019, broke 1.5 Gyr ago |  |
| ↳ Cidemo VI b | A small moon of cratered rock, stripped of most of its ice, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0026, broke 1.5 Gyr ago |  |
| ↳ Cidemo VI c | A small moon of cratered rock, stripped of most of its ice, dark on its trailing side | 3 : 2 with the moon inside, forced e 0.0017, broke 1.5 Gyr ago |  |
| ↳ Cidemo VI d | A thawed moon with a global ocean, dark on its leading side, with a trace of steam |  |  |
| **Cidemo VII** | An ice giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 6.2 × 10¹¹ kg, τ 0.000029 |
| ↳ Cidemo VII a | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| ↳ Cidemo VII b | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| ↳ Cidemo VII c | A small moon of cratered rock, stripped of most of its ice, never separated into rock and ice |  |  |
| ↳ Cidemo VII d | A small moon of cratered rock, stripped of most of its ice, dark on its leading side |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| ↳ Cidemo V a | Silicate rock (crust, 71% of the body, 1.1 × 10¹⁶ t); Lean light-metal ore (crust, 4.3% light metals, 4.2 × 10¹² t); Lean sulfide ore (impact crater, 0.4% copper, 3.8 × 10¹¹ t) |
| ↳ Cidemo V f | Carbonaceous rock (whole body, 1.6% carbon, 2.7 × 10¹¹ t); Salts (whole body, 11% of the body, 1.4 × 10¹⁰ t) |
| ↳ Cidemo V g | Carbonaceous rock (whole body, 7.3% carbon, 1.2 × 10¹⁴ t) |
| ↳ Cidemo VI a | Water ice (polar craters, 4.1% of the body, 1.3 × 10¹⁰ t); Silicate rock (crust, 64% of the body, 1.6 × 10¹⁶ t); **Rich sulfide ore (impact crater, 3.8% copper, 1.6 × 10¹¹ t)** |
| ↳ Cidemo VI b | Silicate rock (crust, 62% of the body, 8.9 × 10¹⁵ t) |
| ↳ Cidemo VI c | Silicate rock (crust, 63% of the body, 6.7 × 10¹⁵ t); **Rich sulfide ore (impact crater, 5.2% copper, 5.1 × 10¹¹ t)** |
| ↳ Cidemo VI e | Carbonaceous rock (whole body, 1.4% carbon, 2.5 × 10¹⁴ t); Salts (whole body, 46% of the body, 1.3 × 10¹³ t) |
| ↳ Cidemo VI f | Carbonaceous rock (whole body, 2.1% carbon, 2.5 × 10¹² t) |
| ↳ Cidemo VI g | Carbonaceous rock (whole body, 4.6% carbon, 4.1 × 10¹² t) |
| ↳ Cidemo VI h | Carbonaceous rock (whole body, 2.2% carbon, 3.3 × 10¹² t) |
| ↳ Cidemo VII a | Silicate rock (crust, 67% of the body, 5.6 × 10¹⁵ t) |
| ↳ Cidemo VII b | Silicate rock (crust, 67% of the body, 5.6 × 10¹⁵ t); **Rich sulfide ore (impact crater, 5.8% copper, 2.2 × 10¹¹ t)** |
| ↳ Cidemo VII c | Silicate rock (crust, 67% of the body, 6.8 × 10¹⁵ t); Lean sulfide ore (impact crater, 0.97% copper, 4.6 × 10¹¹ t) |
| ↳ Cidemo VII d | Silicate rock (crust, 62% of the body, 2.7 × 10¹⁵ t) |
| ↳ Cidemo VII e | Carbonaceous rock (whole body, 8% carbon, 1.6 × 10¹² t); Salts (whole body, 28% of the body, 7.9 × 10¹⁰ t) |
| ↳ Cidemo VII f | Carbonaceous rock (whole body, 4.7% carbon, 6.6 × 10¹³ t); Salts (whole body, 21% of the body, 4.0 × 10¹² t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 24.35 to 47.47 AU | kuiper | 0.052 M⊕ | 230 million / 3.1 million / 1,000 | 263 km | 85% icy, 10% carbon-rich, 5% metal | 0.10, 7.2° |

Named small bodies: 34 asteroids (outer belt: asteroid 29, comet: asteroid 5); 1 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Cidemo A-1 | asteroid, outer belt | 24.7 AU, 0.07 | 263 | none | Carbonaceous rock (whole body, 1.6% carbon, 2.0 × 10¹⁷ t) |
| Cidemo A-2 | asteroid, outer belt | 46.6 AU, 0.10 | 256 | partial | Water ice (whole body, 43% of the body, 4.0 × 10¹⁶ t); Carbonaceous rock (whole body, 3.4% carbon, 3.2 × 10¹⁶ t); Salts (whole body, 13% of the body, 1.8 × 10¹⁵ t) |
| Cidemo A-3 | asteroid, outer belt | 38.0 AU, 0.04 | 69 | none | Water ice (whole body, 39% of the body, 5.9 × 10¹⁴ t); Carbonaceous rock (whole body, 2.4% carbon, 5.9 × 10¹⁴ t) |
| Cidemo A-4 | asteroid, outer belt | 35.4 AU, 0.07 | 45 | none | Silicate rock (whole body, 66% of the body, 8.2 × 10¹⁴ t); Lean iron-nickel (whole body, 9.8% metal, 1.3 × 10¹⁵ t) |
| Cidemo A-5 | asteroid, outer belt | 40.6 AU, 0.09 | 35 | none | Water ice (whole body, 52% of the body, 9.6 × 10¹³ t); Carbonaceous rock (whole body, 8% carbon, 5.5 × 10¹³ t) |

Swallowed by the star: Cidemo lost I (planet, 0.39 AU, 0 yr ago).

Thawed today: Cidemo V b, Cidemo V c, Cidemo V d, Cidemo V e and Cidemo VI d.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Cidemo I**: 1.4 kyr: A core formed at 0.66 AU, 2.25 M⊕ of solids · 10 Myr: The surface water boiled · 91 Myr: Asteroids and comets brought water, 7.64e-4 M⊕ · 9.6 Gyr: The swelling star's light on it grew from 2.86 to 410 times Earth's, and it warmed from 497 K to 1720 K; as the star lost mass, its orbit widened from 0.66 AU to 0.66 AU
- **Cidemo II**: 16 kyr: A core formed at 1.21 AU, 4.42 M⊕ of solids · 10 Myr: The surface ice melted into seas · 16 Myr: Asteroids and comets brought water, 0.00213 M⊕ · 9.0 Gyr: The surface water boiled · 9.6 Gyr: The swelling star's light on it grew from 0.829 to 119 times Earth's, and it warmed from 365 K to 1263 K; as the star lost mass, its orbit widened from 1.21 AU to 1.23 AU
- **Cidemo III**: 156 kyr: A core formed at 2.26 AU, 2.40 M⊕ of solids · 18 Myr: Asteroids and comets brought water, 0.00725 M⊕ · 8.7 Gyr: The surface ice melted into seas · 9.4 Gyr: The surface water boiled · 9.6 Gyr: The swelling star's light on it grew from 0.239 to 34.3 times Earth's, and it warmed from 267 K to 925 K; as the star lost mass, its orbit widened from 2.26 AU to 2.28 AU · 1 large impact, the largest crater 277 km
- **Cidemo IV**: 134 kyr: A core formed at 3.15 AU, 7.32 M⊕ of solids · 10 Myr: An ocean formed under the ice · 9.2 Gyr: The surface ice melted into seas · 9.2 Gyr: The ocean under the ice froze solid · 9.6 Gyr: The surface water boiled · 9.6 Gyr: The swelling star's light on it grew from 0.123 to 17.7 times Earth's, and it warmed from 226 K to 784 K; as the star lost mass, its orbit widened from 3.15 AU to 3.18 AU
- **Cidemo V**: 538 kyr: A core formed at 6.14 AU, 19.3 M⊕ of solids · 538 kyr: It gathered gas into a gas giant of 151 M⊕ · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 162 K to 561 K; as the star lost mass, its orbit widened from 6.14 AU to 6.20 AU
- Cidemo V a: 10 Myr: Volcanoes became active · 25 Myr: The volcanoes fell silent · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 114 K to 396 K · 3 large impacts, the largest crater 485 km
- Cidemo V b: 10 Myr: An ocean formed under the ice · 5.4 Gyr: The ocean under the ice froze solid · 9.6 Gyr: The surface ice melted into seas · 9.6 Gyr: An atmosphere gathered · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 102 K to 353 K · 1 large impact, the largest crater 107 km
- Cidemo V c: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 32 Myr: The last of the atmosphere was lost · 3.4 Gyr: The ocean under the ice froze solid · 9.6 Gyr: The surface ice melted into seas · 9.6 Gyr: An atmosphere gathered · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 102 K to 353 K · 1 large impact, the largest crater 1165 km
- Cidemo V d: 10 Myr: An ocean formed under the ice · 2.7 Gyr: The ocean under the ice froze solid · 9.6 Gyr: The surface ice melted into seas · 9.6 Gyr: An atmosphere gathered · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 102 K to 353 K
- Cidemo V e: 10 Myr: An atmosphere gathered · 103 Myr: The last of the atmosphere was lost · 9.6 Gyr: The surface ice melted into seas · 9.6 Gyr: An atmosphere gathered · 9.6 Gyr: The swelling star's light on it grew from 0.0324 to 4.65 times Earth's, and it warmed from 113 K to 393 K
- **Cidemo VI**: 5.2 Myr: A core formed at 12.55 AU, 21.1 M⊕ of solids · 5.2 Myr: It gathered gas into a gas giant of 42.3 M⊕ · 9.6 Gyr: The swelling star's light on it grew from 0.00779 to 1.12 times Earth's, and it warmed from 114 K to 393 K; as the star lost mass, its orbit widened from 12.55 AU to 12.69 AU
- Cidemo VI a: 10 Myr: Volcanoes became active · 81 Myr: The volcanoes fell silent · 8.0 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 9.6 Gyr: Ice gathered in craters at the poles that never see the sun · 9.6 Gyr: The swelling star's light on it grew from 0.00779 to 1.12 times Earth's, and it warmed from 80 K to 277 K · 2 large impacts, the largest crater 266 km
- Cidemo VI b: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2.1 Gyr: The ocean under the ice froze solid · 2.1 Gyr: Life under the ice died out as its ocean froze · 8.0 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00779 to 1.12 times Earth's, and it warmed from 71 K to 247 K · 3 large impacts, the largest crater 803 km
- Cidemo VI c: 8.0 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00779 to 1.12 times Earth's, and it warmed from 77 K to 267 K · 2 large impacts, the largest crater 429 km
- Cidemo VI d: 9.6 Gyr: The surface ice melted into seas · 9.6 Gyr: An atmosphere gathered · 9.6 Gyr: The swelling star's light on it grew from 0.00779 to 1.12 times Earth's, and it warmed from 79 K to 275 K · 1 large impact, the largest crater 198 km
- **Cidemo VII**: 11 Myr: A core formed at 20.60 AU, 17.8 M⊕ of solids · 11 Myr: It gathered gas into an ice giant of 20.7 M⊕ · 9.6 Gyr: The swelling star's light on it grew from 0.00287 to 0.412 times Earth's, and it warmed from 88 K to 306 K; as the star lost mass, its orbit widened from 20.60 AU to 20.83 AU
- Cidemo VII a: 13 Myr: An ocean formed under the ice · 525 Myr: The ocean under the ice froze solid · 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00287 to 0.412 times Earth's, and it warmed from 56 K to 192 K · 1 large impact, the largest crater 204 km
- Cidemo VII b: 13 Myr: An ocean formed under the ice · 525 Myr: The ocean under the ice froze solid · 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00287 to 0.412 times Earth's, and it warmed from 56 K to 192 K · 2 large impacts, the largest crater 290 km
- Cidemo VII c: 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00287 to 0.412 times Earth's, and it warmed from 60 K to 208 K · 2 large impacts, the largest crater 262 km
- Cidemo VII d: 64 Myr: Some of its rock sank through its melted ice · 64 Myr: An ocean formed under the ice · 261 Myr: The ocean under the ice froze solid · 9.6 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 9.6 Gyr: The swelling star's light on it grew from 0.00287 to 0.412 times Earth's, and it warmed from 58 K to 200 K · 1 large impact, the largest crater 451 km

<a id="seed-193"></a>

## Golla (`seed-193`)

Seed `seed-193` · generator 11 · age 3.39 Gyr · migration: Compact chain

Golla is a K (orange dwarf) star of 0.77 M☉, 3.39 Gyr old, with 8 planets (7 rocky and 1 icy), no moons, 34 asteroids, 1 dwarf planet, 7 comets. The planets drifted inward and packed close to the star. An M (red dwarf) companion, Golla B, orbits at 374 AU. Of note: oceans under ice on Golla VIII; 0.1 bar or more of nitrogen on Golla VIII; active volcanoes on Golla II, Golla III, Golla IV, Golla V, Golla VI and Golla VII.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.771 M☉ |
| Luminosity | 0.311 L☉ |
| Radius | 0.812 R☉ |
| Temperature | 4782 K |
| Age; main-sequence lifetime | 3.39 Gyr; 24.81 Gyr |
| Metallicity | 0.56 × Sun |
| Early heat (²⁶Al) | 0.41 × Sun |
| Element mix (× Sun) | phosphorus 0.59, sulfur 0.73, C/O 0.68, uranium and thorium 0.48 |
| Disk | 0.0025 M☉, 0.031 AU to 65.8 AU, gas gone at 2.9 Myr |
| Ice lines | water 1.51 AU, ammonia 6.05 AU, carbon dioxide 6.83 AU, methane 48.6 AU |

### Companion

|  |  |
| --- | --- |
| Name | Golla B |
| Type | M (red dwarf) |
| Mass | 0.364 M☉ |
| Luminosity | 0.0193 L☉ |
| Radius; temperature | 0.445 R☉; 3225 K |
| Orbit | a 374 AU, e 0.13, i 100.1° |
| Periapsis | 324.3 AU |
| Stable orbits round the main star | out to 106.5 AU |
| What it did | Golla VIII: The companion stretched its orbit (the Kozai effect) from e 0.053 to 0.900, i 1.2° to 11.0° |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Golla I** | rocky, locked | 0.039 AU | 0.000 | 0.2° | 3.22 d | 0.0796 M⊕ | 3,225 | 3.38 | 962 K | 68% rock, 32% iron |
| **Golla II** | rocky, locked | 0.045 AU | 0.000 | 0.5° | 4.03 d | 0.256 M⊕ | 4,371 | 4.37 | 893 K | 63% rock, 37% iron |
| **Golla III** | rocky, locked | 0.053 AU | 0.000 | 6.5° | 5.04 d | 0.184 M⊕ | 4,063 | 3.91 | 829 K | 70% rock, 30% iron |
| **Golla IV** | rocky, locked | 0.061 AU | 0.000 | 4.8° | 6.3 d | 0.594 M⊕ | 5,488 | 5.12 | 769 K | 63% rock, 37% iron |
| **Golla V** | rocky, locked | 0.071 AU | 0.001 | 4.9° | 7.87 d | 0.75 M⊕ | 5,829 | 5.40 | 714 K | 61% rock, 39% iron |
| **Golla VI** | rocky, locked | 0.086 AU | 0.002 | 5.1° | 10.5 d | 0.353 M⊕ | 4,837 | 4.45 | 649 K | 69% rock, 31% iron |
| **Golla VII** | rocky, locked | 0.10 AU | 0.022 | 4.0° | 14 d | 0.35 M⊕ | 4,754 | 4.65 | 590 K | 62% rock, 38% iron |
| **Golla VIII** | icy | 6.29 AU | 0.900 | 11.0° | 18 yr | 3.01 M⊕ | 11,421 | 2.89 | 93 K | 61% water, 21% rock, 12% iron, 6% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Golla I** | cratered | about 1 billion years | None | 1018 K | none | none |  | none | 0.14 × Earth’s, radioactive |  |  |
| **Golla II** | volcanic | renewed today | None | 945 K | none | none | yes | none | 0.43 × Earth’s, radioactive |  |  |
| **Golla III** | volcanic | renewed today | None | 877 K | none | none | yes | none | 0.35 × Earth’s, radioactive |  |  |
| **Golla IV** | volcanic | renewed today | None | 815 K | none | none | yes | none | 0.91 × Earth’s, radioactive |  |  |
| **Golla V** | volcanic | renewed today | None | 756 K | none | none | yes | none | 1.09 × Earth’s, radioactive |  |  |
| **Golla VI** | volcanic | renewed today | None | 687 K | none | none | yes | none | 0.46 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Golla VII** | volcanic | renewed today | None | 624 K | none | none | yes | none | 0.40 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Golla VIII** | icy | renewed today | Nitrogen, 3.85 bar | 86 K | under ice | global |  | none | 0.61 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Golla I** | A planet of cratered rock |  |  |
| **Golla II** | A volcanic planet |  |  |
| **Golla III** | A volcanic planet |  |  |
| **Golla IV** | A volcanic planet |  |  |
| **Golla V** | A volcanic planet |  |  |
| **Golla VI** | A volcanic planet, stripped of most of its ice, separated into rock and ice |  |  |
| **Golla VII** | A volcanic planet, stripped of most of its ice, separated into rock and ice |  |  |
| **Golla VIII** | A large planet under 3.85 bar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Golla I** | Silicate rock (crust, 68% of the body, 3.9 × 10¹⁷ t); Lean rare-earth ore (crust, 0.052% rare earths, 1.2 × 10¹⁵ t); Lean uranium ore (crust, 0.0036% uranium, 2.6 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 3.7 × 10¹⁴ t) |
| **Golla II** | Silicate rock (crust, 63% of the body, 7.2 × 10¹⁷ t); Lean rare-earth ore (crust, 0.18% rare earths, 2.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0031% uranium, 2.4 × 10¹⁴ t) |
| **Golla III** | Silicate rock (crust, 70% of the body, 6.2 × 10¹⁷ t) |
| **Golla IV** | Silicate rock (crust, 63% of the body, 1.1 × 10¹⁸ t) |
| **Golla V** | Silicate rock (crust, 61% of the body, 1.3 × 10¹⁸ t); Lean rare-earth ore (crust, 0.13% rare earths, 5.3 × 10¹⁵ t); Lean uranium ore (crust, 0.0016% uranium, 3.1 × 10¹⁵ t) |
| **Golla VI** | Silicate rock (crust, 69% of the body, 8.8 × 10¹⁷ t); Lean sulfide ore (crust, 0.42% copper, 8.8 × 10¹⁴ t); Lean rare-earth ore (crust, 0.092% rare earths, 4.3 × 10¹⁵ t); Lean uranium ore (crust, 0.0019% uranium, 8.1 × 10¹⁴ t); Lean phosphate (crust, 2.5% phosphorus, 1.2 × 10¹⁵ t); Salts (old sea beds, 18% of the body, 9.9 × 10¹² t) |
| **Golla VII** | Silicate rock (crust, 62% of the body, 8.5 × 10¹⁷ t); Salts (old sea beds, 10% of the body, 3.3 × 10¹³ t) |
| **Golla VIII** | Water ice (surface ice, 66% of the body, 1.0 × 10¹⁸ t); Carbon dioxide (surface ice, 0.69% of the body, 1.0 × 10¹⁶ t); Methane (surface ice, 0.1% of the body, 1.5 × 10¹⁵ t); Lean ammonia (surface ice, 1.2% of the ice, 1.0 × 10¹⁸ t); Nitrogen (air, 100% of the air, 6.9 × 10¹⁶ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 12.90 to 25.80 AU | kuiper | 0.045 M⊕ | 150 million / 2.1 million / 4,000 | 581 km | 95% icy, 5% metal | 0.11, 7.3° |

Named small bodies: 34 asteroids, 1 dwarf planet, 7 comets (outer belt: dwarf planet 1, outer belt: asteroid 34, comet: comet 7); 3 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Golla A-1 | dwarf planet, outer belt | 14.0 AU, 0.12 | 581 | partial | Water ice (whole body, 59% of the body, 6.2 × 10¹⁷ t); Carbon dioxide (whole body, 5.5% of the body, 5.9 × 10¹⁶ t); Lean ammonia (whole body, 0.67% of the ice, 6.9 × 10¹⁷ t); Carbonaceous rock (whole body, 1% carbon, 3.7 × 10¹⁷ t); Salts (whole body, 5.5% of the body, 2.1 × 10¹⁶ t) |
| Golla A-2 | asteroid, outer belt | 23.0 AU, 0.05 | 127 | none | Water ice (whole body, 57% of the body, 6.5 × 10¹⁵ t); Carbon dioxide (whole body, 4.1% of the body, 4.7 × 10¹⁴ t); Lean ammonia (whole body, 0.62% of the ice, 7.1 × 10¹⁵ t); Carbonaceous rock (whole body, 4.5% carbon, 4.4 × 10¹⁵ t) |
| Golla A-3 | asteroid, outer belt | 19.8 AU, 0.04 | 105 | partial | Water ice (whole body, 61% of the body, 3.0 × 10¹⁵ t); Carbon dioxide (whole body, 5.3% of the body, 2.6 × 10¹⁴ t); Lean ammonia (whole body, 0.79% of the ice, 3.3 × 10¹⁵ t); Carbonaceous rock (whole body, 2% carbon, 1.6 × 10¹⁵ t); Salts (whole body, 6.6% of the body, 9.8 × 10¹³ t) |
| Golla A-4 | asteroid, outer belt | 18.1 AU, 0.04 | 80 | partial | Water ice (whole body, 63% of the body, 1.4 × 10¹⁵ t); Carbon dioxide (whole body, 5.9% of the body, 1.3 × 10¹⁴ t); Lean ammonia (whole body, 0.89% of the ice, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 3.9% carbon, 6.5 × 10¹⁴ t) |
| Golla A-5 | asteroid, outer belt | 14.5 AU, 0.10 | 43 | none | Water ice (whole body, 56% of the body, 1.9 × 10¹⁴ t); Carbon dioxide (whole body, 5.9% of the body, 2.0 × 10¹³ t); Lean ammonia (whole body, 1.1% of the ice, 2.2 × 10¹⁴ t); Carbonaceous rock (whole body, 2.6% carbon, 1.3 × 10¹⁴ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Golla I**: 198 yr: A core formed at 0.14 AU, 0.0796 M⊕ of solids · 2.9 Myr: It migrated from 0.14 AU to 0.039 AU · 10 Myr: Volcanoes became active · 10 Myr: The last of the water escaped to space · 19 Myr: Asteroids and comets brought water, 4.31e-5 M⊕ · 22 Myr: The last of the atmosphere was lost · 58 Myr: The star's tides rounded its orbit from e 0.046 to 0.000 · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.8 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 198 km
- **Golla II**: 4.7 kyr: A core formed at 0.30 AU, 0.256 M⊕ of solids · 2.9 Myr: It migrated from 0.30 AU to 0.045 AU · 10 Myr: Volcanoes became active · 41 Myr: The last of the water escaped to space · 75 Myr: The last of the atmosphere was lost · 88 Myr: Asteroids and comets brought water, 3.84e-6 M⊕ · 104 Myr: The star's tides rounded its orbit from e 0.029 to 0.000 · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains
- **Golla III**: 11 kyr: A core formed at 0.45 AU, 0.184 M⊕ of solids · 2.9 Myr: It migrated from 0.45 AU to 0.053 AU · 10 Myr: Volcanoes became active · 41 Myr: The last of the water escaped to space · 46 Myr: Asteroids and comets brought water, 1.05e-4 M⊕ · 61 Myr: The last of the atmosphere was lost · 279 Myr: The star's tides rounded its orbit from e 0.051 to 0.000 · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains
- **Golla IV**: 94 kyr: A core formed at 0.71 AU, 0.594 M⊕ of solids · 2.9 Myr: It migrated from 0.71 AU to 0.061 AU · 10 Myr: Volcanoes became active · 59 Myr: Asteroids and comets brought water, 5.41e-5 M⊕ · 111 Myr: The last of the water escaped to space · 203 Myr: The last of the atmosphere was lost · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 523 Myr: The star's tides rounded its orbit from e 0.018 to 0.000
- **Golla V**: 502 kyr: A core formed at 1.40 AU, 0.750 M⊕ of solids · 2.9 Myr: It migrated from 1.40 AU to 0.071 AU · 10 Myr: Volcanoes became active · 18 Myr: Asteroids and comets brought water, 2.20e-5 M⊕ · 166 Myr: The last of the water escaped to space · 304 Myr: The last of the atmosphere was lost · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.3 Gyr: The star's tides rounded its orbit from e 0.020 to 0.001 · 1 large impact, the largest crater 156 km
- **Golla VI**: 424 kyr: A core formed at 2.22 AU, 0.775 M⊕ of solids · 2.9 Myr: It migrated from 2.22 AU to 0.086 AU · 10 Myr: Volcanoes became active · 111 Myr: Steam condensed into seas · 136 Myr: The oceans boiled in a runaway greenhouse · 166 Myr: The surface grew hot enough to melt into lava · 679 Myr: The lava surface cooled and set into rock · 1.0 Gyr: The last of the water escaped to space · 1.0 Gyr: The last of the atmosphere was lost · 1.2 Gyr: The star's tides rounded its orbit from e 0.035 to 0.002 · 2 large impacts, the largest crater 929 km
- **Golla VII**: 2.1 Myr: A core formed at 3.81 AU, 0.856 M⊕ of solids · 2.9 Myr: It migrated from 3.81 AU to 0.10 AU · 10 Myr: Volcanoes became active · 136 Myr: Steam condensed into seas · 166 Myr: The oceans boiled in a runaway greenhouse · 203 Myr: The surface grew hot enough to melt into lava · 679 Myr: The lava surface cooled and set into rock · 1.0 Gyr: The last of the water escaped to space · 1.0 Gyr: The last of the atmosphere was lost · 3.4 Gyr: The star's tides rounded its orbit from e 0.052 to 0.022 · 1 large impact, the largest crater 1619 km
- **Golla VIII**: 9.2 Myr: A core formed at 6.29 AU, 3.01 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 11 Myr: The companion stretched its orbit (the Kozai effect) from e 0.053 to 0.900, i 1.2° to 11.0° · 3 large impacts, the largest crater 810 km

<a id="seed-202"></a>

## Sellul (`seed-202`)

Seed `seed-202` · generator 11 · age 7.82 Gyr · migration: None

Sellul is an M (red dwarf) star of 0.57 M☉, 7.82 Gyr old, with 12 planets (6 rocky, 3 sub-Neptunes and 3 icy), 1 moon (1 large enough to have a world), 3 asteroids, 10 comets. The planets stayed about where they formed. Of note: surface water on Sellul VI; oceans under ice on Sellul X, Sellul XI and Sellul XII; 0.1 bar or more of nitrogen on Sellul VI; active volcanoes on Sellul VI; rings round Sellul VIII and Sellul IX.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.569 M☉ |
| Luminosity | 0.079 L☉ |
| Radius | 0.637 R☉ |
| Temperature | 3835 K |
| Age; main-sequence lifetime | 7.82 Gyr; 71.98 Gyr |
| Metallicity | 1.26 × Sun |
| Early heat (²⁶Al) | 2.22 × Sun |
| Element mix (× Sun) | phosphorus 1.65, sulfur 1.22, C/O 1.19, uranium and thorium 1.34 |
| Disk | 0.0049 M☉, 0.017 AU to 45.2 AU, gas gone at 3.1 Myr |
| Ice lines | water 0.76 AU, ammonia 3.05 AU, carbon dioxide 3.44 AU, methane 24.5 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Sellul I** | rocky, locked | 0.070 AU | 0.003 | 2.1° | 8.96 d | 0.394 M⊕ | 4,928 | 4.69 | 511 K | 64% rock, 36% iron |
| **Sellul II** | rocky, locked | 0.100 AU | 0.045 | 3.9° | 15.2 d | 0.178 M⊕ | 3,984 | 4.01 | 428 K | 65% rock, 35% iron |
| **Sellul III** | rocky, locked | 0.17 AU | 0.060 | 1.3° | 34.3 d | 0.229 M⊕ | 4,249 | 4.25 | 327 K | 64% rock, 36% iron |
| **Sellul IV** | rocky, locked | 0.27 AU | 0.045 | 2.3° | 66.4 d | 0.324 M⊕ | 4,665 | 4.54 | 262 K | 63% rock, 37% iron |
| **Sellul V** | rocky, locked | 0.35 AU | 0.042 | 2.2° | 102 d | 0.519 M⊕ | 5,280 | 5.03 | 227 K | 62% rock, 38% iron |
| **Sellul VI** | rocky | 0.63 AU | 0.054 | 2.4° | 240 d | 1.05 M⊕ | 6,455 | 5.55 | 171 K | 67% rock, 33% iron |
| **Sellul VII** | sub-Neptune | 1.23 AU | 0.112 | 3.7° | 657 d | 3.84 M⊕ | 15,450 | 1.48 | 122 K | 56% water, 32% rock, 11% iron, 1% gas; hydrogen envelope 1% of the mass |
| **Sellul VIII** | sub-Neptune | 2.19 AU | 0.051 | 1.5° | 4.29 yr | 6.47 M⊕ | 15,017 | 2.72 | 91 K | 64% water, 23% rock, 13% iron; hydrogen envelope 0.2% of the mass |
| ↳ Sellul VIII a | impact moon | 32.6 Rp (489,508 km) | 0.024 | 13.8° | 15.5 d | 1.7 × 10²³ kg (0.028 M⊕) | 3,222 | 1.19 |  | 72% water, 26% rock, 3% iron |
| **Sellul IX** | sub-Neptune | 3.79 AU | 0.031 | 2.7° | 9.78 yr | 7.33 M⊕ | 16,871 | 2.18 | 69 K | 57% water, 20% rock, 11% other ices, 11% iron; hydrogen envelope 0.77% of the mass |
| **Sellul X** | icy | 6.35 AU | 0.031 | 2.4° | 21.2 yr | 6.5 M⊕ | 14,309 | 3.16 | 54 K | 56% water, 23% rock, 11% other ices, 9% iron |
| **Sellul XI** | icy | 11.6 AU | 0.017 | 4.2° | 52.2 yr | 3.66 M⊕ | 11,957 | 3.05 | 40 K | 50% water, 29% rock, 10% iron, 10% other ices |
| **Sellul XII** | icy | 22.3 AU | 0.038 | 1.3° | 139 yr | 0.689 M⊕ | 7,693 | 2.16 | 29 K | 58% water, 19% rock, 12% other ices, 12% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Sellul I** | cratered | about 2.7 billion years | None | 541 K | none | none |  | none | 0.08 × Earth’s, radioactive |  |  |
| **Sellul II** | cratered | about 4.3 billion years | None | 454 K | none | none |  | none | 0.03 × Earth’s, radioactive |  |  |
| **Sellul III** | cratered | about 3.9 billion years | None | 346 K | none | polar caps |  | none | 0.04 × Earth’s, radioactive |  |  |
| **Sellul IV** | desert | about 3.2 billion years | Steam, 5.46 mbar | 272 K | none | under the soil |  | none | 0.06 × Earth’s, radioactive |  | ice turning to vapour |
| **Sellul V** | old ice | about 2.2 billion years | Steam, 0.27 mbar | 240 K | none | global, under the soil |  | none | 0.12 × Earth’s, radioactive |  |  |
| **Sellul VI** | continental | renewed today | Carbon dioxide, 21.7 bar, with 6.7% nitrogen | 289 K | surface | none | yes | none | 0.32 × Earth’s, radioactive |  |  |
| **Sellul VII** | gaseous |  | Hydrogen (no surface) | 183 K at 1 bar | none | none |  | none | 0.36 × Earth’s, radioactive | separated into rock and ice |  |
| **Sellul VIII** | gaseous |  | Hydrogen (no surface) | 137 K at 1 bar | none | none |  | none | 0.31 × Earth’s, radioactive | separated into rock and ice |  |
| ↳ Sellul VIII a | old ice | about 6.8 billion years | None | 86 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| **Sellul IX** | gaseous |  | Hydrogen (no surface) | 104 K at 1 bar | none | none |  | none | 0.28 × Earth’s, radioactive | separated into rock and ice |  |
| **Sellul X** | icy | renewed today | Nitrogen, 7.73 mbar | 51 K | under ice | global |  | none | 0.30 × Earth’s, radioactive | separated into rock and ice |  |
| **Sellul XI** | icy | renewed today | Nitrogen, 0.035 mbar | 37 K | under ice | global |  | none | 0.31 × Earth’s, radioactive | separated into rock and ice |  |
| **Sellul XII** | old ice | about 1.5 billion years | None | 27 K | under ice | global |  | none | 0.06 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Sellul I** | A planet of cratered rock |  |  |
| **Sellul II** | A planet of cratered rock |  |  |
| **Sellul III** | A planet of cratered rock |  |  |
| **Sellul IV** | A desert planet, its ice turning to vapour now, with a trace of steam |  |  |
| **Sellul V** | A planet of old ice, with a trace of steam |  |  |
| **Sellul VI** | A volcanic planet under 21.7 bar of carbon dioxide, with oceans and continents |  |  |
| **Sellul VII** | A sub-Neptune |  |  |
| **Sellul VIII** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 3.6 × 10¹¹ kg, τ 0.000031 |
| ↳ Sellul VIII a | A large moon of old ice, partly separated into rock and ice |  |  |
| **Sellul IX** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 2.0 × 10⁹ kg, τ 0.0000017 |
| **Sellul X** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| **Sellul XI** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| **Sellul XII** | A planet with an ocean under old ice, separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Sellul I** | Silicate rock (crust, 64% of the body, 9.2 × 10¹⁷ t); Lean rare-earth ore (crust, 0.06% rare earths, 3.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0021% uranium, 1.1 × 10¹⁵ t); Lean phosphate (crust, 4.1% phosphorus, 1.5 × 10¹⁵ t) |
| **Sellul II** | Silicate rock (crust, 65% of the body, 6.0 × 10¹⁷ t); Lean phosphate (crust, 5% phosphorus, 1.7 × 10¹⁵ t) |
| **Sellul III** | Water ice (polar craters, 10% of the body, 1.3 × 10¹¹ t); Silicate rock (crust, 64% of the body, 6.8 × 10¹⁷ t); Lean sulfide ore (lava plains, 1.3% copper, 2.4 × 10¹⁴ t); Lean rare-earth ore (crust, 0.088% rare earths, 2.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0081% uranium, 1.5 × 10¹⁵ t); Lean phosphate (crust, 5% phosphorus, 1.2 × 10¹⁵ t) |
| **Sellul IV** | Water ice (under the soil, 57% of the body, 4.3 × 10¹⁴ t); Silicate rock (crust, 63% of the body, 8.2 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.65% copper, 2.3 × 10¹⁵ t); Lean phosphate (crust, 1.5% phosphorus, 1.6 × 10¹⁵ t); Salts (old sea beds, 30% of the body, 3.2 × 10¹³ t) |
| **Sellul V** | Water ice (under the soil, 19% of the body, 4.3 × 10¹⁴ t) |
| **Sellul VI** | Carbon dioxide (air, 93% of the air, 1.1 × 10¹⁷ t); Nitrogen (air, 6.7% of the air, 7.6 × 10¹⁵ t); Silicate rock (crust, 67% of the body, 1.6 × 10¹⁸ t); **Rich sulfide ore (crust, 7.3% copper, 1.8 × 10¹⁵ t)**; Lean sulfide ore (lava plains, 0.68% copper, 4.5 × 10¹⁵ t); Lean rare-earth ore (crust, 0.15% rare earths, 4.2 × 10¹⁵ t); **Rich uranium ore (crust, 0.3% uranium, 1.0 × 10¹⁵ t)**; Lean uranium ore (crust, 0.0096% uranium, 1.2 × 10¹⁵ t); Salts (old sea beds, 12% of the body, 2.2 × 10¹³ t) |
| ↳ Sellul VIII a | Water ice (surface ice, 72% of the body, 8.7 × 10¹⁶ t) |
| **Sellul X** | Water ice (surface ice, 50% of the body, 1.2 × 10¹⁸ t); Carbon dioxide (surface ice, 16% of the body, 3.7 × 10¹⁷ t); Methane (surface ice, 1% of the body, 2.5 × 10¹⁶ t); Lean ammonia (surface ice, 0.95% of the ice, 1.6 × 10¹⁸ t); Salts (ocean under ice, 8.2% of the body, 2.6 × 10¹⁹ t) |
| **Sellul XI** | Water ice (surface ice, 45% of the body, 7.4 × 10¹⁷ t); Carbon dioxide (surface ice, 14% of the body, 2.4 × 10¹⁷ t); Methane (surface ice, 0.94% of the body, 1.6 × 10¹⁶ t); Lean ammonia (surface ice, 1.1% of the ice, 1.0 × 10¹⁸ t); Salts (ocean under ice, 12% of the body, 1.8 × 10¹⁹ t) |
| **Sellul XII** | Water ice (surface ice, 52% of the body, 3.6 × 10¹⁷ t); Carbon dioxide (surface ice, 16% of the body, 1.1 × 10¹⁷ t); Methane (surface ice, 1.1% of the body, 7.3 × 10¹⁵ t); Lean ammonia (surface ice, 0.55% of the ice, 4.8 × 10¹⁷ t); Nitrogen (surface ice, 67% of the body, 9.1 × 10¹⁵ t) |

### Belts and small bodies

No belts.

Named small bodies: 3 asteroids, 10 comets (stray: asteroid 3, comet: comet 10); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Sellul A-1 | asteroid, stray | 0.86 AU, 0.40 | 53 | none | Water ice (whole body, 66% of the body, 4.1 × 10¹⁴ t); Carbonaceous rock (whole body, 5.3% carbon, 2.1 × 10¹⁴ t) |
| Sellul A-2 | asteroid, stray | 0.85 AU, 0.64 | 18 | none | Water ice (whole body, 55% of the body, 1.5 × 10¹³ t); Carbonaceous rock (whole body, 2.8% carbon, 1.3 × 10¹³ t) |
| Sellul C-1 | comet, comet | 22.8 AU, 0.96 | 13 | none | Water ice (whole body, 59% of the body, 6.0 × 10¹² t); Carbonaceous rock (whole body, 7.9% carbon, 4.1 × 10¹² t) |
| Sellul A-3 | asteroid, stray | 0.65 AU, 0.33 | 6 | none | Carbonaceous rock (whole body, 4.9% carbon, 3.6 × 10¹¹ t) |
| Sellul C-2 | comet, comet | 8.10 AU, 0.97 | 4.1 | none | Water ice (whole body, 17% of the body, 5.1 × 10¹⁰ t); Carbon dioxide (whole body, 30% of the body, 8.7 × 10¹⁰ t); Lean ammonia (whole body, 0.53% of the ice, 2.0 × 10¹¹ t); Carbonaceous rock (whole body, 6.4% carbon, 9.0 × 10¹⁰ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Sellul I**: 17 yr: A core formed at 0.070 AU, 0.394 M⊕ of solids · 10 Myr: Volcanoes became active · 38 Myr: Asteroids and comets brought water, 2.14e-4 M⊕ · 198 Myr: The last of the water escaped to space · 314 Myr: The last of the atmosphere was lost · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.2 Gyr: The star's tides rounded its orbit from e 0.102 to 0.003 · 6.2 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 373 km
- **Sellul II**: 54 yr: A core formed at 0.100 AU, 0.178 M⊕ of solids · 10 Myr: Volcanoes became active · 52 Myr: Asteroids and comets brought water, 9.94e-6 M⊕ · 157 Myr: The last of the water escaped to space · 249 Myr: The last of the atmosphere was lost · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.9 Gyr: The volcanoes fell silent · 7.8 Gyr: The star's tides rounded its orbit from e 0.060 to 0.045 · 1 large impact, the largest crater 1452 km
- **Sellul III**: 305 yr: A core formed at 0.17 AU, 0.229 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 22 Myr: Asteroids and comets brought water, 1.34e-4 M⊕ · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 395 Myr: The last of the water escaped to space · 625 Myr: The last of the atmosphere was lost · 3.9 Gyr: The volcanoes fell silent · 7.8 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 279 km
- **Sellul IV**: 754 yr: A core formed at 0.27 AU, 0.324 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 13 Myr: Asteroids and comets brought water, 8.70e-6 M⊕ · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.0 Gyr: The surface water froze · 4.9 Gyr: The volcanoes fell silent · 7.8 Gyr: The water of its wet past lies frozen under the soil
- **Sellul V**: 2.2 kyr: A core formed at 0.35 AU, 0.519 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 78 Myr: Asteroids and comets brought water, 7.05e-5 M⊕ · 249 Myr: Plate tectonics began · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 4.9 Gyr: The surface water froze · 4.9 Gyr: Plate tectonics stopped · 6.2 Gyr: The volcanoes fell silent · 7.8 Gyr: The water of its wet past lies frozen under the soil · 3 large impacts, the largest crater 732 km
- **Sellul VI**: 22 kyr: A core formed at 0.63 AU, 1.05 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 25 Myr: Asteroids and comets brought water, 0.00103 M⊕ · 314 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 786 Myr: Plate tectonics began · 1.2 Gyr: The long-lived seas became oxidising · 7.8 Gyr: Plate tectonics stopped
- **Sellul VII**: 111 kyr: A core formed at 1.23 AU, 3.80 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 241 km
- **Sellul VIII**: 265 kyr: A core formed at 2.19 AU, 6.46 M⊕ of solids · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 590 km
- Sellul VIII a: 32 Myr: An ocean formed under the ice · 32 Myr: An atmosphere gathered · 1.2 Gyr: The last of the atmosphere was lost · 3.9 Gyr: The ocean under the ice froze solid
- **Sellul IX**: 1.1 Myr: A core formed at 3.79 AU, 7.27 M⊕ of solids · 10 Myr: An ocean formed under the ice · 3 large impacts, the largest crater 894 km
- **Sellul X**: 3.7 Myr: A core formed at 6.35 AU, 6.50 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice
- **Sellul XI**: 30 Myr: A core formed at 11.58 AU, 3.66 M⊕ of solids · 32 Myr: Volcanoes became active · 32 Myr: An ocean formed under the ice · 40 Myr: The last of the atmosphere was lost · 1.2 Gyr: An atmosphere gathered · 1 large impact, the largest crater 153 km
- **Sellul XII**: 30 Myr: A core formed at 22.28 AU, 0.689 M⊕ of solids · 32 Myr: Volcanoes became active · 32 Myr: An ocean formed under the ice · 32 Myr: The last of the atmosphere was lost · 3.1 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 1144 km

<a id="seed-317"></a>

## Chobi (`seed-317`)

Seed `seed-317` · generator 11 · age 6.79 Gyr · migration: None

Chobi is a G (yellow dwarf) star of 0.92 M☉, 6.79 Gyr old, with 8 planets (2 rocky, 2 sub-Neptunes, 2 gas giants and 2 ice giants), 28 moons (15 large enough to have a world), 29 asteroids, 2 dwarf planets, 7 comets. The planets stayed about where they formed. Of note: oceans under ice on Chobi VI a and Chobi VI b; 0.1 bar or more of nitrogen on Chobi II and Chobi V c; active volcanoes on Chobi I and Chobi II; resonant chains of moons round Chobi V and Chobi VI; rings round Chobi V, Chobi VI, Chobi VII and Chobi VIII.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 0.915 M☉ |
| Luminosity | 0.671 L☉ |
| Radius | 0.932 R☉ |
| Temperature | 5413 K |
| Age; main-sequence lifetime | 6.79 Gyr; 13.64 Gyr |
| Metallicity | 1.76 × Sun |
| Early heat (²⁶Al) | 2.17 × Sun |
| Element mix (× Sun) | phosphorus 1.47, sulfur 1.21, C/O 1.60, uranium and thorium 1.01 |
| Disk | 0.017 M☉, 0.034 AU to 56.4 AU, gas gone at 1.3 Myr |
| Ice lines | water 2.22 AU, ammonia 8.89 AU, carbon dioxide 10.0 AU, methane 71.4 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Chobi I** | rocky, locked | 0.079 AU | 0.000 | 2.2° | 8.55 d | 1.78 M⊕ | 7,400 | 6.28 | 818 K | 63% rock, 37% iron |
| **Chobi II** | rocky, locked | 0.16 AU | 0.103 | 2.7° | 24.3 d | 2.39 M⊕ | 8,132 | 6.34 | 579 K | 71% rock, 29% iron |
| **Chobi III** | sub-Neptune, locked | 0.26 AU | 0.055 | 2.5° | 51.1 d | 6.87 M⊕ | 12,888 | 4.58 | 451 K | 65% rock, 35% iron; hydrogen envelope 0.3% of the mass |
| **Chobi IV** | sub-Neptune, locked | 0.46 AU | 0.041 | 0.7° | 119 d | 5.7 M⊕ | 14,538 | 2.64 | 340 K | 61% rock, 38% iron, 1% gas; hydrogen envelope 1.2% of the mass |
| **Chobi V** | gas giant | 1.84 AU | 0.048 | 2.8° | 955 d | 914 M⊕ | 68,175 | 4.11 | 170 K | 98% gas, 1% rock |
| ↳ Chobi V a | disk moon | 7.48 Rp (509,810 km) | 0.005 | 0.0° | 1.39 d | 1.9 × 10²³ kg (0.0322 M⊕) | 2,275 | 3.90 |  | 73% rock, 27% iron |
| ↳ Chobi V b | disk moon | 12.1 Rp (828,189 km) | 0.004 | 0.6° | 2.87 d | 2.0 × 10²³ kg (0.0328 M⊕) | 2,295 | 3.87 |  | 75% rock, 25% iron |
| ↳ Chobi V c | disk moon | 20.6 Rp (1,404,746 km) | 0.005 | 0.1° | 6.34 d | 9.2 × 10²³ kg (0.154 M⊕) | 3,740 | 4.19 |  | 63% rock, 37% iron |
| ↳ Chobi V d | capture moon, small | 61.2 Rp (4,172,158 km) | 0.417 | 40.7° | 32.5 d | 5.4 × 10¹⁶ kg | 16 | 3.13 |  | 73% rock, 27% iron |
| ↳ Chobi V e | capture moon, small | 67.3 Rp (4,590,645 km) | 0.168 | 165.9° | 37.5 d | 1.1 × 10¹⁸ kg | 61 | 1.10 |  | 60% water, 27% rock, 13% iron |
| ↳ Chobi V f | capture moon, small | 83.4 Rp (5,688,527 km) | 0.480 | 52.1° | 51.7 d | 5.2 × 10¹⁸ kg | 105 | 1.06 |  | 62% water, 27% rock, 10% iron |
| ↳ Chobi V g | capture moon, small | 95.5 Rp (6,509,406 km) | 0.491 | 46.3° | 63.3 d | 1.2 × 10¹⁶ kg | 14 | 1.13 |  | 57% water, 31% rock, 12% iron |
| **Chobi VI** | gas giant | 9.69 AU | 0.028 | 1.5° | 31.5 yr | 327 M⊕ | 71,328 | 1.29 | 74 K | 93% gas, 4% water, 2% rock |
| ↳ Chobi VI a | disk moon | 7.58 Rp (540,901 km) | 0.005 | 0.4° | 2.53 d | 3.4 × 10²² kg (0.00576 M⊕) | 1,522 | 2.33 |  | 50% rock, 27% iron, 21% water, 2% other ices |
| ↳ Chobi VI b | disk moon | 12 Rp (858,628 km) | 0.006 | 0.3° | 5.07 d | 4.3 × 10²² kg (0.00718 M⊕) | 1,952 | 1.38 |  | 54% water, 29% rock, 11% iron, 5% other ices |
| ↳ Chobi VI c | disk moon | 21.3 Rp (1,522,321 km) | 0.009 | 0.5° | 12 d | 1.5 × 10²² kg (0.00244 M⊕) | 1,378 | 1.33 |  | 57% water, 27% rock, 10% iron, 6% other ices |
| ↳ Chobi VI d | disk moon | 35 Rp (2,494,692 km) | 0.008 | 1.0° | 25.1 d | 1.7 × 10²² kg (0.00278 M⊕) | 1,462 | 1.27 |  | 62% water, 21% rock, 11% iron, 6% other ices |
| ↳ Chobi VI e | capture moon, small | 196 Rp (13,954,050 km) | 0.406 | 34.5° | 332 d | 9.9 × 10¹⁴ kg | 6 | 1.12 |  | 58% water, 28% rock, 14% iron |
| **Chobi VII** | ice giant | 24.9 AU | 0.044 | 0.8° | 130 yr | 32 M⊕ | 35,692 | 1.00 | 46 K | 44% water, 20% rock, 15% gas, 12% iron, 9% other ices |
| ↳ Chobi VII a | disk moon | 6.29 Rp (224,626 km) | 0.007 | 0.0° | 2.17 d | 7.7 × 10²¹ kg (0.00128 M⊕) | 836 | 3.13 |  | 58% rock, 32% iron, 8% water, 2% other ices |
| ↳ Chobi VII b | disk moon | 10.2 Rp (365,176 km) | 0.005 | 0.4° | 4.49 d | 5.0 × 10²¹ kg | 937 | 1.45 |  | 46% water, 33% rock, 12% iron, 9% other ices |
| ↳ Chobi VII c | disk moon | 18.5 Rp (660,861 km) | 0.003 | 0.0° | 10.9 d | 1.6 × 10²² kg (0.00266 M⊕) | 1,449 | 1.25 |  | 58% water, 19% rock, 12% other ices, 12% iron |
| ↳ Chobi VII d | disk moon | 33.6 Rp (1,200,050 km) | 0.006 | 0.4° | 26.8 d | 7.4 × 10²¹ kg (0.00123 M⊕) | 1,081 | 1.39 |  | 50% water, 27% rock, 14% iron, 10% other ices |
| ↳ Chobi VII e | capture moon, small | 310 Rp (11,056,758 km) | 0.342 | 43.7° | 749 d | 1.6 × 10¹⁷ kg | 33 | 1.03 |  | 55% water, 24% rock, 11% other ices, 9% iron |
| ↳ Chobi VII f | capture moon, small | 416 Rp (14,852,462 km) | 0.306 | 36.2° | 3.19 yr | 1.7 × 10¹⁶ kg | 16 | 1.08 |  | 52% water, 25% rock, 12% iron, 10% other ices |
| ↳ Chobi VII g | capture moon, small | 636 Rp (22,684,553 km) | 0.234 | 30.1° | 6.02 yr | 5.4 × 10¹⁵ kg | 11 | 1.09 |  | 51% water, 23% rock, 15% iron, 10% other ices |
| ↳ Chobi VII h | capture moon, small | 1350 Rp (48,014,760 km) | 0.273 | 165.3° | 18.5 yr | 2.4 × 10¹⁸ kg | 81 | 1.07 |  | 52% water, 28% rock, 10% other ices, 10% iron |
| **Chobi VIII** | ice giant | 44.0 AU | 0.034 | 2.2° | 306 yr | 14.7 M⊕ | 22,586 | 1.82 | 35 K | 46% water, 24% rock, 12% gas, 9% other ices, 9% iron |
| ↳ Chobi VIII a | disk moon | 6.42 Rp (144,959 km) | 0.001 | 0.5° | 1.66 d | 5.5 × 10²⁰ kg | 357 | 2.91 |  | 60% rock, 28% iron, 10% water, 2% other ices |
| ↳ Chobi VIII b | disk moon | 11.2 Rp (252,715 km) | 0.002 | 0.8° | 3.81 d | 9.4 × 10²⁰ kg | 539 | 1.44 |  | 47% water, 29% rock, 14% iron, 9% other ices |
| ↳ Chobi VIII c | disk moon | 16.6 Rp (375,502 km) | 0.008 | 0.4° | 6.91 d | 3.3 × 10²¹ kg | 824 | 1.41 |  | 49% water, 25% rock, 16% iron, 10% other ices |
| ↳ Chobi VIII d | disk moon | 28 Rp (633,234 km) | 0.000 | 1.0° | 15.1 d | 2.0 × 10²¹ kg | 726 | 1.25 |  | 58% water, 22% rock, 12% other ices, 9% iron |
| ↳ Chobi VIII e | capture moon, small | 821 Rp (18,537,383 km) | 0.355 | 41.7° | 6.56 yr | 3.9 × 10¹⁷ kg | 44 | 1.11 |  | 49% water, 28% rock, 13% iron, 10% other ices |
| ↳ Chobi VIII f | capture moon, small | 1030 Rp (23,302,013 km) | 0.479 | 25.5° | 9.25 yr | 7.1 × 10¹⁸ kg | 118 | 1.04 |  | 55% water, 22% rock, 12% iron, 11% other ices |
| ↳ Chobi VIII g | capture moon, small | 1360 Rp (30,815,567 km) | 0.204 | 148.0° | 14.1 yr | 1.4 × 10¹⁷ kg | 32 | 1.04 |  | 54% water, 26% rock, 11% other ices, 9% iron |
| ↳ Chobi VIII h | capture moon, small | 1590 Rp (35,799,662 km) | 0.341 | 35.4° | 17.6 yr | 4.2 × 10¹⁷ kg | 45 | 1.06 |  | 53% water, 24% rock, 12% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Chobi I** | volcanic | renewed today | None | 866 K | none | none | yes | none | 0.77 × Earth’s, radioactive |  |  |
| **Chobi II** | lava world | renewed today | Carbon dioxide, 230 bar, with 1.2% nitrogen | 1876 K | none | none | yes | none | 1.15 × Earth’s, radioactive |  |  |
| **Chobi III** | gaseous |  | Hydrogen (no surface) | 677 K at 1 bar | none | none |  | none | 1.46 × Earth’s, radioactive |  |  |
| **Chobi IV** | gaseous |  | Hydrogen (no surface) | 511 K at 1 bar | none | none |  | none | 1.46 × Earth’s, radioactive |  |  |
| **Chobi V** | gaseous |  | Hydrogen (no surface) | 255 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Chobi V a | cratered | about 2.2 billion years | None | 180 K | none | none |  | none | Under 0.01 × Earth’s | once tidally heated, dark trailing side |  |
| ↳ Chobi V b | cratered | about 5.1 billion years | None | 180 K | none | none |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Chobi V c | desert | about 3.6 billion years | Carbon dioxide, 13.2 bar, with 1.2% nitrogen | 274 K | none | none |  | none | 0.03 × Earth’s, radioactive | dark leading side |  |
| **Chobi VI** | gaseous |  | Hydrogen (no surface) | 111 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Chobi VI a | icy | renewed today | None | 70 K | under ice | global |  | none | 0.35 × Earth’s, mostly tidal | resonant chain, tidally heated, separated into rock and ice, dark trailing side |  |
| ↳ Chobi VI b | icy | renewed today | None | 70 K | under ice | global |  | none | 0.03 × Earth’s, mostly tidal | resonant chain, partly separated, dark trailing side |  |
| ↳ Chobi VI c | old ice | about 6.8 billion years | None | 70 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Chobi VI d | old ice | about 6.8 billion years | None | 73 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side |  |
| **Chobi VII** | gaseous |  | Hydrogen (no surface) | 69 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Chobi VII a | old ice | about 6.3 billion years | None | 44 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Chobi VII b | old ice | about 6.8 billion years | None | 44 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Chobi VII c | old ice | about 6.8 billion years | None | 47 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Chobi VII d | old ice | about 6.8 billion years | None | 45 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Chobi VIII** | gaseous |  | Hydrogen (no surface) | 52 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Chobi VIII a | old ice | about 6.7 billion years | None | 33 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Chobi VIII b | old ice | about 6.8 billion years | None | 35 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Chobi VIII c | old ice | about 5.6 billion years | None | 33 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Chobi VIII d | old ice | about 6.8 billion years | None | 36 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Chobi I** | A volcanic planet |  |  |
| **Chobi II** | A molten planet under 230 bar of carbon dioxide |  |  |
| **Chobi III** | A sub-Neptune |  |  |
| **Chobi IV** | A sub-Neptune |  |  |
| **Chobi V** | A gas giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 8.7 × 10¹¹ kg, τ 0.0000092 |
| ↳ Chobi V a | A large, once tidally heated moon of cratered rock, dark on its trailing side | innermost, forced e 0.0046, broke 2.6 Gyr ago |  |
| ↳ Chobi V b | A large moon of cratered rock, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0013, broke 2.6 Gyr ago |  |
| ↳ Chobi V c | A large, desert moon under 13.2 bar of carbon dioxide, dark on its leading side |  |  |
| **Chobi VI** | A gas giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 1.8 × 10¹¹ kg, τ 0.0000015 |
| ↳ Chobi VI a | A tidally heated moon in a resonant chain, with an ocean under young ice | innermost, forced e 0.0055 |  |
| ↳ Chobi VI b | A moon in a resonant chain, with an ocean under young ice, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0065 |  |
| ↳ Chobi VI c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Chobi VI d | A moon of old, dark ice, separated into rock and ice |  |  |
| **Chobi VII** | An ice giant |  | Faint dust rings, 1.3 to 3.0 planet radii, origin: dust, 2.5 × 10¹¹ kg, τ 0.000011 |
| ↳ Chobi VII a | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Chobi VII b | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Chobi VII c | A moon of old ice, never separated into rock and ice |  |  |
| ↳ Chobi VII d | A moon of old, dark ice, partly separated into rock and ice |  |  |
| **Chobi VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.6 planet radii, origin: dust, 1.9 × 10¹¹ kg, τ 0.00004 |
| ↳ Chobi VIII a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Chobi VIII b | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Chobi VIII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Chobi VIII d | A small moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Chobi I** | Silicate rock (crust, 63% of the body, 2.1 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.33% copper, 5.1 × 10¹⁵ t); Lean rare-earth ore (crust, 0.18% rare earths, 8.1 × 10¹⁵ t); Lean uranium ore (crust, 0.0011% uranium, 5.8 × 10¹⁵ t); Lean phosphate (crust, 4% phosphorus, 1.3 × 10¹⁵ t) |
| **Chobi II** | Carbon dioxide (air, 99% of the air, 1.3 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.6 × 10¹⁶ t) |
| ↳ Chobi V a | Silicate rock (crust, 73% of the body, 2.0 × 10¹⁷ t); **Rich light-metal ore (lava plains, 10% light metals, 3.2 × 10¹⁴ t)**; Lean light-metal ore (crust, 4.9% light metals, 3.4 × 10¹⁴ t); Lean rare-earth ore (crust, 0.063% rare earths, 4.3 × 10¹⁴ t); Lean uranium ore (crust, 0.001% uranium, 1.2 × 10¹⁴ t); Lean phosphate (crust, 2.2% phosphorus, 3.0 × 10¹⁴ t) |
| ↳ Chobi V b | Silicate rock (crust, 75% of the body, 2.0 × 10¹⁷ t); **Rich light-metal ore (lava plains, 11% light metals, 5.6 × 10¹⁴ t)**; Lean light-metal ore (crust, 7% light metals, 3.1 × 10¹⁴ t); Lean phosphate (crust, 2.2% phosphorus, 2.6 × 10¹⁴ t) |
| ↳ Chobi V c | Carbon dioxide (air, 99% of the air, 5.2 × 10¹⁶ t); Nitrogen (air, 1.2% of the air, 6.3 × 10¹⁴ t); Silicate rock (crust, 63% of the body, 5.3 × 10¹⁷ t); Lean sulfide ore (lava plains, 1.2% copper, 5.7 × 10¹⁴ t); Lean phosphate (crust, 1.5% phosphorus, 5.8 × 10¹⁴ t) |
| ↳ Chobi V d | Carbonaceous rock (whole body, 1.9% carbon, 5.4 × 10¹³ t) |
| ↳ Chobi V e | Carbonaceous rock (whole body, 8% carbon, 4.3 × 10¹⁴ t); Salts (whole body, 17% of the body, 2.1 × 10¹³ t) |
| ↳ Chobi V f | Carbonaceous rock (whole body, 4.4% carbon, 1.9 × 10¹⁵ t) |
| ↳ Chobi V g | Carbonaceous rock (whole body, 8% carbon, 5.0 × 10¹² t); Salts (whole body, 14% of the body, 2.3 × 10¹¹ t) |
| ↳ Chobi VI a | Water ice (surface ice, 20% of the body, 5.5 × 10¹⁵ t); Carbon dioxide (surface ice, 2.6% of the body, 7.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.94% of the ice, 6.3 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.018% phosphorus, 2.9 × 10¹⁷ t); Salts (ocean under ice, 8.8% of the body, 2.9 × 10¹⁷ t) |
| ↳ Chobi VI b | Water ice (surface ice, 56% of the body, 2.5 × 10¹⁶ t); Carbon dioxide (surface ice, 2.7% of the body, 1.2 × 10¹⁵ t); **Rich ammonia (ocean under ice, 5.7% of the ice, 4.8 × 10¹⁷ t)**; Lean ammonia (surface ice, 0.68% of the ice, 2.6 × 10¹⁶ t); Salts (ocean under ice, 22% of the body, 4.8 × 10¹⁷ t) |
| ↳ Chobi VI c | Water ice (surface ice, 60% of the body, 1.3 × 10¹⁶ t); Carbon dioxide (surface ice, 1.5% of the body, 3.4 × 10¹⁴ t); Lean ammonia (surface ice, 0.52% of the ice, 1.4 × 10¹⁶ t) |
| ↳ Chobi VI d | Water ice (surface ice, 65% of the body, 1.6 × 10¹⁶ t); Carbon dioxide (surface ice, 2% of the body, 4.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.52% of the ice, 1.7 × 10¹⁶ t) |
| ↳ Chobi VI e | Water ice (whole body, 58% of the body, 5.8 × 10¹¹ t); Carbonaceous rock (whole body, 8% carbon, 4.2 × 10¹¹ t); Salts (whole body, 5.6% of the body, 2.0 × 10¹⁰ t) |
| ↳ Chobi VII a | Water ice (surface ice, 3.7% of the body, 3.0 × 10¹⁴ t); Carbon dioxide (surface ice, 5.6% of the body, 4.5 × 10¹⁴ t); Lean ammonia (surface ice, 0.53% of the ice, 8.0 × 10¹⁴ t) |
| ↳ Chobi VII b | Water ice (surface ice, 44% of the body, 4.5 × 10¹⁵ t); Carbon dioxide (surface ice, 9.6% of the body, 9.8 × 10¹⁴ t); Lean ammonia (surface ice, 0.5% of the ice, 5.7 × 10¹⁵ t) |
| ↳ Chobi VII c | Water ice (surface ice, 24% of the body, 5.9 × 10¹⁵ t); Carbon dioxide (surface ice, 42% of the body, 1.0 × 10¹⁶ t); Methane (surface ice, 2.8% of the body, 6.9 × 10¹⁴ t); Lean ammonia (surface ice, 1.5% of the ice, 1.7 × 10¹⁶ t); Nitrogen (surface ice, 53% of the body, 5.6 × 10¹⁴ t); Carbonaceous rock (crust, 5.2% carbon, 7.9 × 10¹⁶ t) |
| ↳ Chobi VII d | Water ice (surface ice, 15% of the body, 2.0 × 10¹⁵ t); Carbon dioxide (surface ice, 41% of the body, 5.6 × 10¹⁵ t); Methane (surface ice, 2.8% of the body, 3.8 × 10¹⁴ t); Lean ammonia (surface ice, 0.65% of the ice, 8.1 × 10¹⁵ t); Nitrogen (surface ice, 70% of the body, 2.3 × 10¹⁴ t) |
| ↳ Chobi VII e | Water ice (whole body, 38% of the body, 6.0 × 10¹³ t); Carbon dioxide (whole body, 26% of the body, 4.0 × 10¹³ t); Lean ammonia (whole body, 1.2% of the ice, 1.0 × 10¹⁴ t); Carbonaceous rock (whole body, 4.4% carbon, 5.2 × 10¹³ t); Salts (whole body, 7.9% of the body, 3.1 × 10¹² t) |
| ↳ Chobi VII f | Water ice (whole body, 35% of the body, 6.0 × 10¹² t); Carbon dioxide (whole body, 24% of the body, 4.2 × 10¹² t); Lean ammonia (whole body, 0.75% of the ice, 1.1 × 10¹³ t); Carbonaceous rock (whole body, 2% carbon, 6.4 × 10¹² t); Salts (whole body, 19% of the body, 3.4 × 10¹¹ t) |
| ↳ Chobi VII g | Water ice (whole body, 15% of the body, 8.3 × 10¹¹ t); Carbon dioxide (whole body, 42% of the body, 2.3 × 10¹² t); Lean ammonia (whole body, 0.98% of the ice, 3.3 × 10¹² t); Carbonaceous rock (whole body, 2.8% carbon, 2.1 × 10¹² t); Salts (whole body, 42% of the body, 1.1 × 10¹¹ t) |
| ↳ Chobi VII h | Water ice (whole body, 34% of the body, 8.2 × 10¹⁴ t); Carbon dioxide (whole body, 25% of the body, 6.1 × 10¹⁴ t); Lean ammonia (whole body, 0.62% of the ice, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 2.3% carbon, 9.2 × 10¹⁴ t); Salts (whole body, 32% of the body, 4.8 × 10¹³ t) |
| ↳ Chobi VIII a | Water ice (surface ice, 9.1% of the body, 1.4 × 10¹⁴ t); Carbon dioxide (surface ice, 2.7% of the body, 4.0 × 10¹³ t); Lean ammonia (surface ice, 1.3% of the ice, 1.8 × 10¹⁴ t) |
| ↳ Chobi VIII b | Water ice (surface ice, 43% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (surface ice, 11% of the body, 3.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.84% of the ice, 1.9 × 10¹⁵ t); Carbonaceous rock (crust, 6.2% carbon, 1.1 × 10¹⁶ t) |
| ↳ Chobi VIII c | Water ice (surface ice, 44% of the body, 3.5 × 10¹⁵ t); Carbon dioxide (surface ice, 12% of the body, 9.9 × 10¹⁴ t); Lean ammonia (surface ice, 0.56% of the ice, 4.6 × 10¹⁵ t) |
| ↳ Chobi VIII d | Water ice (surface ice, 35% of the body, 2.1 × 10¹⁵ t); Carbon dioxide (surface ice, 31% of the body, 1.9 × 10¹⁵ t); Lean ammonia (surface ice, 1.3% of the ice, 4.2 × 10¹⁵ t); Carbonaceous rock (crust, 6.6% carbon, 2.0 × 10¹⁶ t) |
| ↳ Chobi VIII e | Water ice (whole body, 51% of the body, 2.0 × 10¹⁴ t); Carbon dioxide (whole body, 7.4% of the body, 2.9 × 10¹³ t); Lean ammonia (whole body, 1.5% of the ice, 2.3 × 10¹⁴ t); Carbonaceous rock (whole body, 6.7% carbon, 1.6 × 10¹⁴ t) |
| ↳ Chobi VIII f | Water ice (whole body, 29% of the body, 2.0 × 10¹⁵ t); Carbon dioxide (whole body, 34% of the body, 2.4 × 10¹⁵ t); Lean ammonia (whole body, 1% of the ice, 4.7 × 10¹⁵ t); Carbonaceous rock (whole body, 8% carbon, 2.4 × 10¹⁵ t) |
| ↳ Chobi VIII g | Water ice (whole body, 18% of the body, 2.5 × 10¹³ t); Carbon dioxide (whole body, 43% of the body, 6.0 × 10¹³ t); Lean ammonia (whole body, 0.96% of the ice, 9.1 × 10¹³ t); Carbonaceous rock (whole body, 5.3% carbon, 4.9 × 10¹³ t); Salts (whole body, 23% of the body, 2.8 × 10¹² t) |
| ↳ Chobi VIII h | Water ice (whole body, 44% of the body, 1.8 × 10¹⁴ t); Carbon dioxide (whole body, 18% of the body, 7.6 × 10¹³ t); Lean ammonia (whole body, 0.85% of the ice, 2.7 × 10¹⁴ t); Carbonaceous rock (whole body, 2% carbon, 1.5 × 10¹⁴ t); Salts (whole body, 25% of the body, 8.3 × 10¹² t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 2.90 to 6.07 AU | asteroid | 7.0 × 10⁻⁴ M⊕ | 760,000 / 5,900 / 46 | 617 km | 95% carbon-rich, 5% metal | 0.10, 7.1° |

Named small bodies: 29 asteroids, 2 dwarf planets, 7 comets (inner belt: dwarf planet 2, inner belt: asteroid 26, stray: asteroid 3, comet: comet 7); 27 melted at least partly, 3 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Chobi A-1 | dwarf planet, inner belt | 5.05 AU, 0.05 | 617 | partial | Water ice (whole body, 54% of the body, 7.7 × 10¹⁷ t); Carbonaceous rock (whole body, 4.2% carbon, 6.6 × 10¹⁷ t); Salts (whole body, 11% of the body, 2.9 × 10¹⁶ t) |
| Chobi A-2 | dwarf planet, inner belt | 5.81 AU, 0.12 | 430 | partial | Water ice (whole body, 63% of the body, 2.8 × 10¹⁷ t); Carbonaceous rock (whole body, 5.9% carbon, 1.6 × 10¹⁷ t) |
| Chobi A-3 | asteroid, inner belt | 3.80 AU, 0.05 | 112 | partial | Water ice (whole body, 51% of the body, 3.7 × 10¹⁵ t); Carbonaceous rock (whole body, 4.4% carbon, 3.5 × 10¹⁵ t); Salts (whole body, 47% of the body, 1.4 × 10¹⁴ t) |
| Chobi A-4 | asteroid, inner belt | 4.49 AU, 0.06 | 104 | full | Silicate rock (whole body, 73% of the body, 1.4 × 10¹⁶ t) |
| Chobi A-5 | asteroid, inner belt | 5.11 AU, 0.02 | 81 | partial | Water ice (whole body, 59% of the body, 1.4 × 10¹⁵ t); Carbonaceous rock (whole body, 1.2% carbon, 9.9 × 10¹⁴ t); Salts (whole body, 37% of the body, 4.9 × 10¹³ t) |

Rich deposits on small bodies: iron-nickel on 3, platinum-group ore on 3.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Chobi I**: 2 yr: A core formed at 0.079 AU, 1.78 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface grew hot enough to melt into lava · 28 Myr: Asteroids and comets brought water, 8.77e-4 M⊕ · 149 Myr: The lava surface cooled and set into rock · 365 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 457 Myr: The last of the water escaped to space · 717 Myr: The last of the atmosphere was lost · 1.5 Gyr: The star's tides rounded its orbit from e 0.024 to 0.000
- **Chobi II**: 6 yr: A core formed at 0.16 AU, 2.39 M⊕ of solids · 15 Myr: Asteroids and comets brought water, 4.37e-4 M⊕ · 457 Myr: The young star stripped away the hydrogen envelope · 457 Myr: Steam condensed into seas · 457 Myr: An atmosphere gathered · 457 Myr: Plate tectonics began · 572 Myr: Volcanoes became active · 572 Myr: The oceans boiled in a runaway greenhouse · 572 Myr: Plate tectonics stopped · 717 Myr: The surface grew hot enough to melt into lava · 897 Myr: The lava surface cooled and set into rock · 897 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · … and 3 more · 1 large impact, the largest crater 1298 km
- **Chobi III**: 239 yr: A core formed at 0.26 AU, 6.85 M⊕ of solids · 84 Myr: Asteroids and comets brought water, 0.00375 M⊕ · 3 large impacts, the largest crater 694 km
- **Chobi IV**: 350 yr: A core formed at 0.46 AU, 5.63 M⊕ of solids · 10 Myr: The surface water boiled · 82 Myr: Asteroids and comets brought water, 0.00263 M⊕
- **Chobi V**: 21 kyr: A core formed at 1.84 AU, 16.3 M⊕ of solids · 21 kyr: It gathered gas into a gas giant of 914 M⊕
- Chobi V a: 10 Myr: Volcanoes became active · 10 Myr: The last of the atmosphere was lost · 13 Myr: An atmosphere gathered · 31 Myr: The last of the atmosphere was lost · 365 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 4.1 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 5.4 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 175 km
- Chobi V b: 10 Myr: Volcanoes became active · 60 Myr: The last of the atmosphere was lost · 365 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.8 Gyr: The volcanoes fell silent · 4.1 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 3 large impacts, the largest crater 1327 km
- Chobi V c: 10 Myr: Volcanoes became active · 365 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.5 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1597 km
- **Chobi VI**: 508 kyr: A core formed at 9.69 AU, 24.2 M⊕ of solids · 508 kyr: It gathered gas into a gas giant of 327 M⊕
- Chobi VI a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 20 Myr: The last of the atmosphere was lost · 119 Myr: Its rock sank through its melted ice, leaving a rocky core under a mantle of ice · 1 large impact, the largest crater 361 km
- Chobi VI b: 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 39 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 812 km
- Chobi VI c: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 3.5 Gyr: The ocean under the ice froze solid · 3.5 Gyr: Life under the ice died out as its ocean froze
- Chobi VI d: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2.2 Gyr: The ocean under the ice froze solid · 2.2 Gyr: Life under the ice died out as its ocean froze · 2 large impacts, the largest crater 1118 km
- **Chobi VII**: 13 Myr: A core formed at 24.89 AU, 27.3 M⊕ of solids · 13 Myr: It gathered gas into an ice giant of 32.0 M⊕
- Chobi VII a: 16 Myr: Volcanoes became active · 16 Myr: An ocean formed under the ice · 16 Myr: An atmosphere gathered · 39 Myr: The volcanoes fell silent · 39 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 1.4 Gyr: The ocean under the ice froze solid · 1.4 Gyr: Life under the ice died out as its ocean froze
- Chobi VII b: 16 Myr: An ocean formed under the ice · 1.4 Gyr: The ocean under the ice froze solid
- Chobi VII c: 
- Chobi VII d: 16 Myr: An ocean formed under the ice · 365 Myr: An atmosphere gathered · 457 Myr: The last of the atmosphere was lost · 1.8 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 137 km
- **Chobi VIII**: 27 Myr: A core formed at 44.05 AU, 12.9 M⊕ of solids · 27 Myr: It gathered gas into an ice giant of 14.7 M⊕
- Chobi VIII a: 31 Myr: An ocean formed under the ice · 457 Myr: The ocean under the ice froze solid · 2 large impacts, the largest crater 286 km
- Chobi VIII b: 1 large impact, the largest crater 157 km
- Chobi VIII c: 1.8 Gyr: Some of its rock sank through its melted ice · 2 large impacts, the largest crater 465 km
- Chobi VIII d: 

<a id="seed-366"></a>

## Otorri (`seed-366`)

Seed `seed-366` · generator 11 · age 1.42 Gyr · migration: Compact chain

Otorri is an M (red dwarf) star of 0.57 M☉, 1.42 Gyr old, with 10 planets (5 rocky, 2 sub-Neptunes, 2 gas giants and 1 ice giant), 15 moons (11 large enough to have a world), 39 asteroids, 5 comets. The planets drifted inward and packed close to the star. Of note: life under the ice of Otorri VIII a and Otorri VIII b; oceans under ice on Otorri VIII a, Otorri VIII b, Otorri IX b, Otorri IX c, Otorri IX d and Otorri IX e; 0.1 bar or more of nitrogen on Otorri VI; active volcanoes on Otorri I, Otorri II, Otorri III, Otorri IV, Otorri VI and Otorri IX a; resonant chains of moons round Otorri VIII and Otorri IX; rings round Otorri VIII and Otorri IX.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.568 M☉ |
| Luminosity | 0.0782 L☉ |
| Radius | 0.636 R☉ |
| Temperature | 3828 K |
| Age; main-sequence lifetime | 1.42 Gyr; 72.58 Gyr |
| Metallicity | 2.56 × Sun |
| Early heat (²⁶Al) | 0.42 × Sun |
| Element mix (× Sun) | phosphorus 3.00, sulfur 2.41, C/O 1.60, uranium and thorium 2.47 |
| Disk | 0.0092 M☉, 0.015 AU to 34.7 AU, gas gone at 1.2 Myr |
| Ice lines | water 0.76 AU, ammonia 3.03 AU, carbon dioxide 3.43 AU, methane 24.4 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Otorri I** | rocky, locked | 0.018 AU | 0.000 | 1.7° | 1.16 d | 0.898 M⊕ | 6,231 | 5.29 | 1006 K | 70% rock, 30% iron |
| **Otorri II** | rocky, locked | 0.024 AU | 0.000 | 3.2° | 1.75 d | 1.83 M⊕ | 7,457 | 6.29 | 879 K | 64% rock, 36% iron |
| **Otorri III** | rocky, locked | 0.031 AU | 0.000 | 0.3° | 2.62 d | 3.16 M⊕ | 8,811 | 6.58 | 768 K | 73% rock, 27% iron |
| **Otorri IV** | rocky, locked | 0.043 AU | 0.000 | 1.7° | 4.37 d | 0.955 M⊕ | 6,256 | 5.56 | 648 K | 63% rock, 36% iron |
| **Otorri V** | sub-Neptune, locked | 0.057 AU | 0.000 | 5.3° | 6.55 d | 3.1 M⊕ | 10,770 | 3.54 | 566 K | 61% rock, 39% iron; hydrogen envelope 0.12% of the mass |
| **Otorri VI** | rocky, locked | 0.080 AU | 0.028 | 9.4° | 10.9 d | 3.08 M⊕ | 8,570 | 6.98 | 477 K | 63% rock, 37% iron |
| **Otorri VII** | sub-Neptune, locked | 0.13 AU | 0.046 | 0.6° | 21.8 d | 3.73 M⊕ | 17,773 | 0.95 | 379 K | 65% rock, 33% iron, 2% gas; hydrogen envelope 2.2% of the mass |
| **Otorri VIII** | gas giant | 1.33 AU | 0.121 | 0.8° | 742 d | 72.7 M⊕ | 57,866 | 0.53 | 117 K | 73% gas, 16% water, 6% rock, 4% iron |
| ↳ Otorri VIII a | disk moon | 6.48 Rp (374,765 km) | 0.001 | 0.4° | 3.1 d | 1.5 × 10²² kg (0.00259 M⊕) | 1,084 | 2.90 |  | 60% rock, 28% iron, 12% water |
| ↳ Otorri VIII b | disk moon | 10.3 Rp (594,906 km) | 0.001 | 0.7° | 6.2 d | 2.4 × 10²² kg (0.00398 M⊕) | 1,468 | 1.79 |  | 41% rock, 39% water, 20% iron |
| **Otorri IX** | gas giant | 5.75 AU | 0.092 | 2.4° | 18.3 yr | 567 M⊕ | 69,623 | 2.40 | 56 K | 97% gas, 2% water |
| ↳ Otorri IX a | disk moon | 5.14 Rp (357,776 km) | 0.003 | 0.4° | 1.04 d | 1.1 × 10²³ kg (0.0178 M⊕) | 1,821 | 4.20 |  | 63% rock, 37% iron |
| ↳ Otorri IX b | disk moon | 8.16 Rp (567,939 km) | 0.004 | 0.9° | 2.07 d | 2.0 × 10²³ kg (0.0338 M⊕) | 3,021 | 1.75 |  | 37% rock, 35% water, 21% iron, 7% other ices |
| ↳ Otorri IX c | disk moon | 12.9 Rp (901,533 km) | 0.004 | 0.8° | 4.14 d | 5.3 × 10²² kg (0.00893 M⊕) | 2,171 | 1.24 |  | 58% water, 21% rock, 12% other ices, 9% iron |
| ↳ Otorri IX d | disk moon | 20.6 Rp (1,431,092 km) | 0.001 | 0.9° | 8.28 d | 3.6 × 10²² kg (0.00601 M⊕) | 1,893 | 1.26 |  | 57% water, 24% rock, 11% other ices, 8% iron |
| ↳ Otorri IX e | disk moon | 31.7 Rp (2,206,093 km) | 0.009 | 0.6° | 15.9 d | 5.8 × 10²² kg (0.00968 M⊕) | 2,162 | 1.36 |  | 51% water, 26% rock, 13% iron, 10% other ices |
| ↳ Otorri IX f | capture moon, small | 194 Rp (13,539,657 km) | 0.437 | 156.7° | 241 d | 8.0 × 10¹⁵ kg | 12 | 1.02 |  | 57% water, 19% rock, 13% iron, 11% other ices |
| ↳ Otorri IX g | capture moon, small | 326 Rp (22,714,367 km) | 0.314 | 128.2° | 524 d | 2.2 × 10¹⁵ kg | 7.8 | 1.09 |  | 51% water, 28% rock, 11% iron, 10% other ices |
| **Otorri X** | ice giant | 23.6 AU | 0.057 | 2.1° | 152 yr | 21.6 M⊕ | 28,044 | 1.40 | 28 K | 53% water, 20% rock, 11% other ices, 9% gas, 8% iron |
| ↳ Otorri X a | disk moon | 7.77 Rp (217,849 km) | 0.000 | 0.2° | 2.52 d | 5.1 × 10²¹ kg | 852 | 1.99 |  | 43% rock, 27% water, 24% iron, 5% other ices |
| ↳ Otorri X b | disk moon | 12.2 Rp (342,623 km) | 0.006 | 0.3° | 4.97 d | 2.2 × 10²¹ kg | 721 | 1.39 |  | 49% water, 29% rock, 12% iron, 10% other ices |
| ↳ Otorri X c | disk moon | 20.2 Rp (567,132 km) | 0.003 | 0.0° | 10.6 d | 2.5 × 10²¹ kg | 768 | 1.30 |  | 54% water, 25% rock, 11% other ices, 10% iron |
| ↳ Otorri X d | disk moon | 30 Rp (840,856 km) | 0.001 | 0.4° | 19.1 d | 3.4 × 10²¹ kg | 856 | 1.28 |  | 55% water, 24% rock, 11% other ices, 10% iron |
| ↳ Otorri X e | capture moon, small | 819 Rp (22,955,440 km) | 0.459 | 36.6° | 7.46 yr | 6.7 × 10¹⁷ kg | 54 | 1.00 |  | 57% water, 21% rock, 11% other ices, 10% iron |
| ↳ Otorri X f | capture moon, small | 992 Rp (27,830,033 km) | 0.470 | 153.5° | 9.96 yr | 2.2 × 10¹⁷ kg | 37 | 1.00 |  | 49% water, 23% rock, 20% other ices, 8% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Otorri I** | volcanic | renewed today | None | 1066 K | none | none | yes | none | 2.89 × Earth’s, radioactive |  |  |
| **Otorri II** | volcanic | renewed today | None | 931 K | none | none | yes | none | 4.08 × Earth’s, radioactive |  |  |
| **Otorri III** | volcanic | renewed today | None | 813 K | none | none | yes | none | 5.70 × Earth’s, radioactive |  |  |
| **Otorri IV** | volcanic | renewed today | None | 686 K | none | none | yes | none | 2.77 × Earth’s, radioactive |  |  |
| **Otorri V** | gaseous |  | Hydrogen (no surface) | 849 K at 1 bar | none | none |  | none | 5.29 × Earth’s, radioactive |  | hydrogen escaping |
| **Otorri VI** | volcanic | renewed today | Carbon dioxide, 65.0 bar, with 1.2% nitrogen | 1069 K | none | none | yes | none | 5.43 × Earth’s, radioactive |  |  |
| **Otorri VII** | gaseous |  | Hydrogen (no surface) | 568 K at 1 bar | none | none |  | none | 5.73 × Earth’s, radioactive |  |  |
| **Otorri VIII** | gaseous |  | Hydrogen (no surface) | 176 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Otorri VIII a | icy | about 750 million years | None | 98 K | under ice | global |  | under the ice | 0.02 × Earth’s, partly tidal | resonant chain, separated into rock and ice, dark trailing side |  |
| ↳ Otorri VIII b | icy | about 890 million years | None | 98 K | under ice | global |  | under the ice | 0.03 × Earth’s, radioactive | resonant chain, partly separated, dark trailing side |  |
| **Otorri IX** | gaseous |  | Hydrogen (no surface) | 84 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Otorri IX a | volcanic | renewed today | None | 60 K | none | polar caps | yes | none | 14.57 × Earth’s, mostly tidal | resonant chain, tidally heated, dark trailing side |  |
| ↳ Otorri IX b | icy | renewed today | None | 47 K | under ice | global |  | none | 3.60 × Earth’s, mostly tidal | resonant chain, tidally heated, separated into rock and ice, dark trailing side, stained by sulfur |  |
| ↳ Otorri IX c | icy | renewed today | None | 47 K | under ice | global |  | none | 0.06 × Earth’s, mostly tidal | resonant chain, separated into rock and ice, dark trailing side |  |
| ↳ Otorri IX d | old ice | about 1.3 billion years | None | 53 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | resonant chain, separated into rock and ice |  |
| ↳ Otorri IX e | icy | about 980 million years | None | 50 K | under ice | global |  | none | 0.04 × Earth’s, radioactive | partly separated, dark leading side |  |
| **Otorri X** | gaseous |  | Hydrogen (no surface) | 42 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Otorri X a | icy | about 480 million years | None | 23 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Otorri X b | old ice | about 1.4 billion years | None | 26 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Otorri X c | old ice | about 1.4 billion years | None | 28 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Otorri X d | old ice | about 1.4 billion years | None | 29 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Otorri I** | A volcanic planet |  |  |
| **Otorri II** | A volcanic planet |  |  |
| **Otorri III** | A volcanic planet |  |  |
| **Otorri IV** | A volcanic planet |  |  |
| **Otorri V** | A sub-Neptune, its hydrogen escaping now |  |  |
| **Otorri VI** | A volcanic planet under 65.0 bar of carbon dioxide |  |  |
| **Otorri VII** | A sub-Neptune |  |  |
| **Otorri VIII** | A gas giant |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 3.8 × 10¹³ kg, τ 0.00095 |
| ↳ Otorri VIII a | A moon in a resonant chain, with an ocean under young ice, dark on its trailing side | innermost, forced e 0.0015 |  |
| ↳ Otorri VIII b | A moon in a resonant chain, with an ocean under young ice, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0011 |  |
| **Otorri IX** | A gas giant |  | Faint dust rings, 1.3 to 3.0 planet radii, origin: dust, 5.5 × 10¹¹ kg, τ 0.000067 |
| ↳ Otorri IX a | A volcanic, tidally heated moon in a resonant chain | innermost, forced e 0.0029 |  |
| ↳ Otorri IX b | A large, tidally heated moon in a resonant chain, with an ocean under young ice | 2 : 1 with the moon inside, forced e 0.0037 |  |
| ↳ Otorri IX c | A large moon in a resonant chain, with an ocean under young ice, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0036 |  |
| ↳ Otorri IX d | A moon in a resonant chain, with an ocean under old ice, separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0012 |  |
| ↳ Otorri IX e | A large moon with an ocean under young ice, dark on its leading side, partly separated into rock and ice |  |  |
| **Otorri X** | An ice giant |  |  |
| ↳ Otorri X a | A moon of young ice, partly separated into rock and ice |  |  |
| ↳ Otorri X b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Otorri X c | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Otorri X d | A moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Otorri I** | Silicate rock (crust, 70% of the body, 1.5 × 10¹⁸ t); Lean sulfide ore (impact crater, 0.36% copper, 9.7 × 10¹⁰ t); Lean rare-earth ore (crust, 0.18% rare earths, 4.3 × 10¹⁵ t); Lean uranium ore (crust, 0.0045% uranium, 3.0 × 10¹⁵ t); Lean phosphate (crust, 4% phosphorus, 4.0 × 10¹⁵ t) |
| **Otorri II** | Silicate rock (crust, 64% of the body, 2.1 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.51% copper, 7.0 × 10¹⁴ t); Lean sulfide ore (impact crater, 0.39% copper, 7.5 × 10¹² t); Lean rare-earth ore (crust, 0.078% rare earths, 1.1 × 10¹⁶ t); Lean uranium ore (crust, 0.0086% uranium, 1.7 × 10¹⁵ t); Lean phosphate (crust, 5% phosphorus, 1.7 × 10¹⁵ t) |
| **Otorri III** | Silicate rock (crust, 73% of the body, 2.9 × 10¹⁸ t); Lean sulfide ore (impact crater, 1.4% copper, 2.4 × 10¹⁰ t); Lean phosphate (crust, 5% phosphorus, 3.0 × 10¹⁵ t) |
| **Otorri IV** | Silicate rock (crust, 63% of the body, 1.5 × 10¹⁸ t); Lean sulfide ore (lava plains, 1.1% copper, 2.7 × 10¹⁵ t); Lean rare-earth ore (crust, 0.17% rare earths, 3.2 × 10¹⁵ t); Lean uranium ore (crust, 0.005% uranium, 1.3 × 10¹⁵ t); Lean phosphate (crust, 4.9% phosphorus, 2.0 × 10¹⁵ t) |
| **Otorri VI** | Carbon dioxide (air, 99% of the air, 3.6 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 4.3 × 10¹⁵ t); Silicate rock (crust, 63% of the body, 2.8 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.83% copper, 1.3 × 10¹⁵ t); Lean phosphate (crust, 2.4% phosphorus, 6.5 × 10¹⁵ t); Salts (old sea beds, 30% of the body, 4.8 × 10¹³ t) |
| ↳ Otorri VIII a | Water ice (surface ice, 12% of the body, 1.7 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.07% phosphorus, 1.5 × 10¹⁷ t); Salts (ocean under ice, 6.2% of the body, 1.5 × 10¹⁷ t) |
| ↳ Otorri VIII b | Water ice (surface ice, 39% of the body, 9.7 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.0056% phosphorus, 2.7 × 10¹⁷ t); Salts (ocean under ice, 15% of the body, 2.7 × 10¹⁷ t) |
| ↳ Otorri IX a | Water ice (polar craters, 14% of the body, 2.7 × 10¹⁰ t); Silicate rock (crust, 63% of the body, 1.3 × 10¹⁷ t); **Rich light-metal ore (lava plains, 15% light metals, 7.0 × 10¹³ t)**; Lean light-metal ore (crust, 5.6% light metals, 7.7 × 10¹³ t); Lean phosphate (crust, 3.4% phosphorus, 1.0 × 10¹⁴ t) |
| ↳ Otorri IX b | Water ice (surface ice, 30% of the body, 3.2 × 10¹⁶ t); Carbon dioxide (surface ice, 9.8% of the body, 1.1 × 10¹⁶ t); Methane (surface ice, 0.66% of the body, 7.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.69% of the ice, 4.4 × 10¹⁶ t); Nitrogen (surface ice, 31% of the body, 8.5 × 10¹⁴ t) |
| ↳ Otorri IX c | Water ice (surface ice, 53% of the body, 2.9 × 10¹⁶ t); Carbon dioxide (surface ice, 15% of the body, 8.2 × 10¹⁵ t); Lean ammonia (surface ice, 0.69% of the ice, 3.8 × 10¹⁶ t); Salts (ocean under ice, 10% of the body, 5.9 × 10¹⁷ t) |
| ↳ Otorri IX d | Water ice (surface ice, 47% of the body, 2.0 × 10¹⁶ t); Carbon dioxide (surface ice, 19% of the body, 7.9 × 10¹⁵ t); Methane (surface ice, 1.3% of the body, 5.2 × 10¹⁴ t); **Rich ammonia (ocean under ice, 7.9% of the ice, 4.5 × 10¹⁷ t)**; Lean ammonia (surface ice, 0.63% of the ice, 2.8 × 10¹⁶ t); Lean phosphate (ocean under ice, 0.011% phosphorus, 4.5 × 10¹⁷ t); Salts (ocean under ice, 12% of the body, 4.5 × 10¹⁷ t) |
| ↳ Otorri IX e | Water ice (surface ice, 45% of the body, 2.4 × 10¹⁶ t); Carbon dioxide (surface ice, 15% of the body, 8.1 × 10¹⁵ t); Methane (surface ice, 0.99% of the body, 5.4 × 10¹⁴ t); **Rich ammonia (ocean under ice, 4.9% of the ice, 5.9 × 10¹⁷ t)**; Lean ammonia (surface ice, 1.4% of the ice, 3.3 × 10¹⁶ t); Salts (ocean under ice, 30% of the body, 5.9 × 10¹⁷ t) |
| ↳ Otorri IX f | Water ice (whole body, 54% of the body, 4.3 × 10¹² t); Carbon dioxide (whole body, 12% of the body, 1.0 × 10¹² t); Lean ammonia (whole body, 1.3% of the ice, 5.5 × 10¹² t); Carbonaceous rock (whole body, 1.5% carbon, 2.6 × 10¹² t); Salts (whole body, 38% of the body, 1.6 × 10¹¹ t) |
| ↳ Otorri IX g | Water ice (whole body, 35% of the body, 7.5 × 10¹¹ t); Carbon dioxide (whole body, 24% of the body, 5.1 × 10¹¹ t); Lean ammonia (whole body, 1.1% of the ice, 1.3 × 10¹² t); Carbonaceous rock (whole body, 5.3% carbon, 8.4 × 10¹¹ t); Salts (whole body, 5.3% of the body, 4.3 × 10¹⁰ t) |
| ↳ Otorri X a | Water ice (surface ice, 27% of the body, 2.3 × 10¹⁵ t); Carbon dioxide (surface ice, 5.3% of the body, 4.5 × 10¹⁴ t); Lean ammonia (surface ice, 1.3% of the ice, 2.8 × 10¹⁵ t) |
| ↳ Otorri X b | Water ice (surface ice, 40% of the body, 2.4 × 10¹⁵ t); Carbon dioxide (surface ice, 17% of the body, 1.0 × 10¹⁵ t); Lean ammonia (surface ice, 1.2% of the ice, 3.6 × 10¹⁵ t) |
| ↳ Otorri X c | Water ice (surface ice, 43% of the body, 3.0 × 10¹⁵ t); Carbon dioxide (surface ice, 20% of the body, 1.4 × 10¹⁵ t); Lean ammonia (surface ice, 0.51% of the ice, 4.5 × 10¹⁵ t); Carbonaceous rock (crust, 2.8% carbon, 2.2 × 10¹⁶ t) |
| ↳ Otorri X d | Water ice (surface ice, 18% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (surface ice, 45% of the body, 3.8 × 10¹⁵ t); Lean ammonia (surface ice, 0.66% of the ice, 5.7 × 10¹⁵ t); Carbonaceous rock (crust, 3% carbon, 2.8 × 10¹⁶ t) |
| ↳ Otorri X e | Water ice (whole body, 58% of the body, 3.9 × 10¹⁴ t); Carbon dioxide (whole body, 9.6% of the body, 6.5 × 10¹³ t); Lean ammonia (whole body, 1% of the ice, 4.6 × 10¹⁴ t); Carbonaceous rock (whole body, 2.8% carbon, 2.1 × 10¹⁴ t) |
| ↳ Otorri X f | Water ice (whole body, 17% of the body, 3.8 × 10¹³ t); Carbon dioxide (whole body, 30% of the body, 6.5 × 10¹³ t); Methane (whole body, 20% of the body, 4.4 × 10¹³ t); Lean ammonia (whole body, 0.66% of the ice, 1.5 × 10¹⁴ t); Carbonaceous rock (whole body, 3.1% carbon, 6.8 × 10¹³ t); Salts (whole body, 10% of the body, 4.4 × 10¹² t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 0.35 to 0.87 AU | asteroid | 4.4 × 10⁻⁶ M⊕ | 10,000 / 79 / 0 | 78 km | 74% stony, 21% carbon-rich, 5% metal | 0.10, 6.0° |

Named small bodies: 39 asteroids, 5 comets (inner belt: asteroid 35, stray: asteroid 4, comet: comet 5); 1 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Otorri A-1 | asteroid, inner belt | 0.56 AU, 0.17 | 78 | none | Silicate rock (whole body, 72% of the body, 4.6 × 10¹⁵ t); Lean iron-nickel (whole body, 16% metal, 6.4 × 10¹⁵ t) |
| Otorri A-2 | asteroid, inner belt | 0.73 AU, 0.09 | 75 | partial, broken core | **Rich iron-nickel (whole body, 90% metal, 9.3 × 10¹⁵ t)**; **Rich platinum-group ore (whole body, 6.8 g/t platinum group, 9.3 × 10¹⁵ t)** |
| Otorri A-3 | asteroid, inner belt | 0.44 AU, 0.19 | 68 | none | Silicate rock (whole body, 71% of the body, 2.9 × 10¹⁵ t); Lean iron-nickel (whole body, 9.2% metal, 4.1 × 10¹⁵ t) |
| Otorri A-4 | asteroid, inner belt | 0.84 AU, 0.14 | 54 | none | Water ice (whole body, 61% of the body, 4.3 × 10¹⁴ t); Carbonaceous rock (whole body, 3.7% carbon, 2.7 × 10¹⁴ t) |
| Otorri A-5 | asteroid, inner belt | 0.44 AU, 0.08 | 45 | none | Silicate rock (whole body, 63% of the body, 8.1 × 10¹⁴ t); Lean iron-nickel (whole body, 6.9% metal, 1.3 × 10¹⁵ t) |

Rich deposits on small bodies: iron-nickel on 1, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Otorri I**: 0 yr: A core formed at 0.029 AU, 0.898 M⊕ of solids · 1.2 Myr: It migrated from 0.029 AU to 0.018 AU · 1.5 Myr: The star's tides rounded its orbit from e 0.045 to 0.000 · 10 Myr: Volcanoes became active · 10 Myr: The surface grew hot enough to melt into lava · 39 Myr: The lava surface cooled and set into rock · 65 Myr: Asteroids and comets brought water, 2.10e-4 M⊕ · 110 Myr: The last of the water escaped to space · 154 Myr: The last of the atmosphere was lost · 362 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1 large impact, the largest crater 169 km
- **Otorri II**: 2 yr: A core formed at 0.057 AU, 1.83 M⊕ of solids · 1.2 Myr: It migrated from 0.057 AU to 0.024 AU · 2.3 Myr: The star's tides rounded its orbit from e 0.065 to 0.000 · 10 Myr: Volcanoes became active · 10 Myr: The surface grew hot enough to melt into lava · 45 Myr: Asteroids and comets brought water, 0.00135 M⊕ · 130 Myr: The lava surface cooled and set into rock · 257 Myr: The last of the water escaped to space · 362 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 430 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1075 km
- **Otorri III**: 9 yr: A core formed at 0.11 AU, 3.16 M⊕ of solids · 1.2 Myr: It migrated from 0.11 AU to 0.031 AU · 6.2 Myr: The star's tides rounded its orbit from e 0.040 to 0.000 · 40 Myr: Asteroids and comets brought water, 9.01e-4 M⊕ · 305 Myr: The young star stripped away the hydrogen envelope · 305 Myr: An atmosphere gathered · 362 Myr: Volcanoes became active · 362 Myr: The surface grew hot enough to melt into lava · 605 Myr: The last of the water escaped to space · 718 Myr: The lava surface cooled and set into rock · 718 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 852 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 495 km
- **Otorri IV**: 28 yr: A core formed at 0.16 AU, 0.955 M⊕ of solids · 1.2 Myr: It migrated from 0.16 AU to 0.043 AU · 10 Myr: Volcanoes became active · 17 Myr: Asteroids and comets brought water, 0.00172 M⊕ · 74 Myr: The star's tides rounded its orbit from e 0.065 to 0.000 · 305 Myr: The last of the water escaped to space · 362 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 430 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1814 km
- **Otorri V**: 144 yr: A core formed at 0.24 AU, 3.10 M⊕ of solids · 1.2 Myr: It migrated from 0.24 AU to 0.057 AU · 95 Myr: Asteroids and comets brought water, 0.00164 M⊕ · 303 Myr: The star's tides rounded its orbit from e 0.050 to 0.000 · 1 large impact, the largest crater 1189 km
- **Otorri VI**: 598 yr: A core formed at 0.37 AU, 3.08 M⊕ of solids · 1.2 Myr: It migrated from 0.37 AU to 0.080 AU · 22 Myr: Asteroids and comets brought water, 0.00240 M⊕ · 718 Myr: The young star stripped away the hydrogen envelope · 718 Myr: Steam condensed into seas · 718 Myr: An atmosphere gathered · 852 Myr: Volcanoes became active · 852 Myr: The oceans boiled in a runaway greenhouse · 1.0 Gyr: The surface grew hot enough to melt into lava · 1.2 Gyr: The lava surface cooled and set into rock · 1.2 Gyr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.4 Gyr: The star's tides rounded its orbit from e 0.048 to 0.028 · … and 1 more · 1 large impact, the largest crater 115 km
- **Otorri VII**: 1.4 kyr: A core formed at 0.70 AU, 3.65 M⊕ of solids · 1.2 Myr: It migrated from 0.70 AU to 0.13 AU · 10 Myr: The surface water boiled · 93 Myr: Asteroids and comets brought water, 0.00204 M⊕ · 1.4 Gyr: The star's tides rounded its orbit from e 0.047 to 0.046 · 2 large impacts, the largest crater 1116 km
- **Otorri VIII**: 6.0 kyr: A core formed at 1.33 AU, 19.3 M⊕ of solids · 6.0 kyr: It gathered gas into a gas giant of 72.7 M⊕
- Otorri VIII a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 33 Myr: The last of the atmosphere was lost · 154 Myr: The volcanoes fell silent · 1.0 Gyr: Life began in the ocean under the ice · 2 large impacts, the largest crater 496 km
- Otorri VIII b: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 78 Myr: The last of the atmosphere was lost · 1.0 Gyr: Life began in the ocean under the ice · 1 large impact, the largest crater 361 km
- **Otorri IX**: 363 kyr: A core formed at 5.75 AU, 19.2 M⊕ of solids · 363 kyr: It gathered gas into a gas giant of 567 M⊕
- Otorri IX a: 10 Myr: Volcanoes became active · 10 Myr: The last of the atmosphere was lost · 362 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.4 Gyr: Ice gathered in craters at the poles that never see the sun
- Otorri IX b: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 92 Myr: The last of the atmosphere was lost
- Otorri IX c: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 20 Myr: The last of the atmosphere was lost
- Otorri IX d: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 20 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1882 km
- Otorri IX e: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 154 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 999 km
- **Otorri X**: 21 Myr: A core formed at 23.62 AU, 19.7 M⊕ of solids · 21 Myr: It gathered gas into an ice giant of 21.6 M⊕
- Otorri X a: 1.2 Gyr: Some of its rock sank through its melted ice · 3 large impacts, the largest crater 465 km
- Otorri X b: 24 Myr: An ocean formed under the ice · 510 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 151 km
- Otorri X c: 1 large impact, the largest crater 138 km
- Otorri X d: 

<a id="seed-480"></a>

## Iterei (`seed-480`)

Seed `seed-480` · generator 11 · age 3.06 Gyr · migration: None

Iterei is an F (yellow-white dwarf) star of 1.14 M☉, 3.06 Gyr old, with 8 planets (1 rocky, 4 sub-Neptunes and 3 gas giants), 21 moons (14 large enough to have a world), 33 asteroids, 6 comets. The planets stayed about where they formed. Of note: life under the ice of Iterei VII a; oceans under ice on Iterei VI c and Iterei VII a; 0.1 bar or more of nitrogen on Iterei I and Iterei V a; active volcanoes on Iterei I and Iterei V a; resonant chains of moons round Iterei VI and Iterei VII; rings round Iterei II, Iterei III, Iterei IV, Iterei V, Iterei VI, Iterei VII and Iterei VIII.

### Star

|  |  |
| --- | --- |
| Type | F (yellow-white dwarf) |
| Phase | main sequence |
| Mass | 1.135 M☉ |
| Luminosity | 1.77 L☉ |
| Radius | 1.07 R☉ |
| Temperature | 6421 K |
| Age; main-sequence lifetime | 3.06 Gyr; 6.41 Gyr |
| Metallicity | 0.41 × Sun |
| Early heat (²⁶Al) | 1.32 × Sun |
| Element mix (× Sun) | phosphorus 0.30, sulfur 0.43, C/O 0.60, uranium and thorium 0.55 |
| Disk | 0.025 M☉, 0.083 AU to 39.9 AU, gas gone at 8.3 Myr |
| Ice lines | water 3.61 AU, ammonia 14.4 AU, carbon dioxide 16.3 AU, methane 115.9 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Iterei I** | rocky, locked | 0.40 AU | 0.043 | 2.2° | 88.3 d | 1.34 M⊕ | 6,807 | 6.05 | 462 K | 61% rock, 39% iron |
| **Iterei II** | sub-Neptune | 0.71 AU | 0.023 | 2.2° | 207 d | 8.96 M⊕ | 17,970 | 2.20 | 348 K | 68% rock, 30% iron, 2% gas; hydrogen envelope 2.4% of the mass |
| **Iterei III** | sub-Neptune | 1.21 AU | 0.069 | 0.9° | 459 d | 3.89 M⊕ | 10,930 | 4.24 | 267 K | 71% rock, 29% iron; hydrogen envelope 0.15% of the mass |
| **Iterei IV** | sub-Neptune | 1.81 AU | 0.075 | 3.1° | 836 d | 7.2 M⊕ | 12,846 | 4.84 | 218 K | 72% rock, 28% iron; hydrogen envelope 0.29% of the mass |
| **Iterei V** | sub-Neptune | 2.77 AU | 0.059 | 3.3° | 4.34 yr | 4.73 M⊕ | 11,934 | 3.97 | 177 K | 62% rock, 38% iron; hydrogen envelope 0.41% of the mass |
| ↳ Iterei V a | impact moon | 42.9 Rp (511,631 km) | 0.058 | 4.9° | 19.1 d | 8.1 × 10²³ kg (0.135 M⊕) | 3,825 | 3.45 |  | 92% rock, 8% iron |
| **Iterei VI** | gas giant | 5.91 AU | 0.057 | 0.9° | 13.5 yr | 35.5 M⊕ | 37,931 | 0.93 | 121 K | 65% gas, 22% water, 8% rock, 5% iron |
| ↳ Iterei VI a | disk moon | 7.15 Rp (271,370 km) | 0.001 | 0.1° | 2.73 d | 8.9 × 10²⁰ kg | 455 | 2.25 |  | 55% rock, 24% water, 21% iron |
| ↳ Iterei VI b | disk moon | 11.4 Rp (430,775 km) | 0.004 | 0.4° | 5.47 d | 4.1 × 10²¹ kg | 822 | 1.77 |  | 44% rock, 39% water, 17% iron |
| ↳ Iterei VI c | disk moon | 18 Rp (683,815 km) | 0.003 | 0.5° | 10.9 d | 5.8 × 10²¹ kg | 1,002 | 1.38 |  | 58% water, 31% rock, 10% iron |
| ↳ Iterei VI d | disk moon | 28.6 Rp (1,085,492 km) | 0.001 | 0.4° | 21.9 d | 7.7 × 10²¹ kg (0.00129 M⊕) | 1,083 | 1.45 |  | 55% water, 29% rock, 16% iron |
| ↳ Iterei VI e | capture moon, small | 69.4 Rp (2,632,786 km) | 0.244 | 45.8° | 82.6 d | 2.6 × 10¹⁸ kg | 82 | 1.12 |  | 58% water, 26% rock, 15% iron |
| ↳ Iterei VI f | capture moon, small | 98.6 Rp (3,739,574 km) | 0.438 | 48.7° | 140 d | 5.3 × 10¹⁵ kg | 10 | 1.16 |  | 55% water, 31% rock, 14% iron |
| **Iterei VII** | gas giant | 12.2 AU | 0.115 | 1.4° | 39.8 yr | 175 M⊕ | 73,316 | 0.63 | 84 K | 91% gas, 5% water, 2% rock, 2% iron |
| ↳ Iterei VII a | disk moon | 6.16 Rp (451,427 km) | 0.008 | 179.0° | 2.64 d | 9.6 × 10²¹ kg (0.0016 M⊕) | 851 | 3.71 |  | 62% rock, 34% iron, 4% water |
| ↳ Iterei VII b | disk moon | 9.77 Rp (716,601 km) | 0.003 | 179.6° | 5.28 d | 3.1 × 10²² kg (0.00511 M⊕) | 1,624 | 1.70 |  | 42% water, 39% rock, 19% iron |
| ↳ Iterei VII c | disk moon | 15.5 Rp (1,137,532 km) | 0.006 | 179.6° | 10.6 d | 2.9 × 10²² kg (0.00491 M⊕) | 1,747 | 1.31 |  | 64% water, 22% rock, 13% iron |
| ↳ Iterei VII d | disk moon | 26.2 Rp (1,917,889 km) | 0.001 | 179.0° | 23.1 d | 7.8 × 10²¹ kg (0.00131 M⊕) | 1,084 | 1.47 |  | 55% water, 28% rock, 18% iron |
| ↳ Iterei VII e | capture moon, small | 115 Rp (8,406,908 km) | 0.244 | 36.0° | 212 d | 4.2 × 10¹⁶ kg | 20 | 1.17 |  | 54% water, 32% rock, 14% iron |
| ↳ Iterei VII f | capture moon, small | 119 Rp (8,698,556 km) | 0.253 | 131.8° | 223 d | 1.3 × 10¹⁸ kg | 67 | 1.06 |  | 53% water, 27% rock, 11% other ices, 10% iron |
| ↳ Iterei VII g | capture moon, small | 212 Rp (15,564,185 km) | 0.456 | 56.2° | 534 d | 1.2 × 10¹⁵ kg | 6.6 | 1.04 |  | 64% water, 25% rock, 10% iron |
| ↳ Iterei VII h | capture moon, small | 488 Rp (35,757,902 km) | 0.437 | 152.3° | 5.1 yr | 4.4 × 10¹⁵ kg | 9.9 | 1.09 |  | 60% water, 27% rock, 13% iron |
| **Iterei VIII** | gas giant | 24.9 AU | 0.087 | 3.7° | 116 yr | 37.5 M⊕ | 39,207 | 0.89 | 59 K | 50% gas, 24% water, 15% rock, 7% iron, 5% other ices |
| ↳ Iterei VIII a | disk moon | 6.03 Rp (236,245 km) | 0.007 | 0.8° | 2.16 d | 3.6 × 10²¹ kg | 611 | 3.81 |  | 72% rock, 27% iron |
| ↳ Iterei VIII b | disk moon | 8.72 Rp (342,036 km) | 0.007 | 0.5° | 3.76 d | 4.5 × 10²¹ kg | 851 | 1.76 |  | 43% rock, 33% water, 17% iron, 7% other ices |
| ↳ Iterei VIII c | disk moon | 14.5 Rp (568,053 km) | 0.007 | 0.1° | 8.05 d | 4.7 × 10²¹ kg | 916 | 1.45 |  | 46% water, 30% rock, 15% iron, 9% other ices |
| ↳ Iterei VIII d | disk moon | 23.8 Rp (933,291 km) | 0.001 | 0.2° | 17 d | 1.8 × 10²¹ kg | 697 | 1.29 |  | 55% water, 23% rock, 11% other ices, 10% iron |
| ↳ Iterei VIII e | disk moon | 37 Rp (1,449,989 km) | 0.005 | 0.3° | 32.8 d | 4.4 × 10²¹ kg | 910 | 1.39 |  | 50% water, 24% rock, 16% iron, 10% other ices |
| ↳ Iterei VIII f | capture moon, small | 711 Rp (27,881,808 km) | 0.356 | 166.0° | 7.58 yr | 7.3 × 10¹⁶ kg | 25 | 1.07 |  | 52% water, 28% rock, 10% other ices, 10% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Iterei I** | volcanic | renewed today | Carbon dioxide, 150 bar, with 1.2% nitrogen | 1321 K | none | none | yes | none | 1.89 × Earth’s, radioactive |  |  |
| **Iterei II** | gaseous |  | Hydrogen (no surface) | 522 K at 1 bar | none | none |  | none | 3.77 × Earth’s, radioactive |  |  |
| **Iterei III** | gaseous |  | Hydrogen (no surface) | 400 K at 1 bar | none | none |  | none | 3.77 × Earth’s, radioactive |  |  |
| **Iterei IV** | gaseous |  | Hydrogen (no surface) | 328 K at 1 bar | none | none |  | none | 3.77 × Earth’s, radioactive |  |  |
| **Iterei V** | gaseous |  | Hydrogen (no surface) | 265 K at 1 bar | none | none |  | none | 3.77 × Earth’s, radioactive |  |  |
| ↳ Iterei V a | volcanic | renewed today | Carbon dioxide, 10.0 bar, with 1.2% nitrogen | 268 K | none | none | yes | none | 0.42 × Earth’s, radioactive |  |  |
| **Iterei VI** | gaseous |  | Hydrogen (no surface) | 181 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Iterei VI a | old ice | about 2.9 billion years | None | 114 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark trailing side |  |
| ↳ Iterei VI b | old ice | about 2.9 billion years | None | 114 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark trailing side |  |
| ↳ Iterei VI c | old ice | about 3.1 billion years | None | 114 K | under ice | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark trailing side |  |
| ↳ Iterei VI d | old ice | about 3.1 billion years | None | 127 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark leading side |  |
| **Iterei VII** | gaseous |  | Hydrogen (no surface) | 127 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Iterei VII a | icy | renewed today | None | 71 K | under ice | global |  | under the ice | 0.10 × Earth’s, mostly tidal | resonant chain, tidally heated, separated into rock and ice, dark trailing side |  |
| ↳ Iterei VII b | old ice | about 2.4 billion years | None | 86 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark trailing side |  |
| ↳ Iterei VII c | old ice | about 3 billion years | None | 86 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark trailing side |  |
| ↳ Iterei VII d | old ice | about 3.1 billion years | None | 83 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Iterei VIII** | gaseous |  | Hydrogen (no surface) | 88 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Iterei VIII a | old ice | about 3 billion years | None | 59 K | none | global |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Iterei VIII b | old ice | about 2.9 billion years | None | 60 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark trailing side |  |
| ↳ Iterei VIII c | old ice | about 3 billion years | None | 56 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Iterei VIII d | old ice | about 3.1 billion years | None | 60 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Iterei VIII e | old ice | about 3.1 billion years | None | 62 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Iterei I** | A volcanic planet under 150 bar of carbon dioxide |  |  |
| **Iterei II** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.0 planet radii, origin: dust, 1.4 × 10⁹ kg, τ 0.0000047 |
| **Iterei III** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.5 planet radii, origin: dust, 3.7 × 10⁹ kg, τ 0.000029 |
| **Iterei IV** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.7 planet radii, origin: dust, 1.9 × 10⁹ kg, τ 0.0000013 |
| **Iterei V** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.0 planet radii, origin: dust, 1.1 × 10⁹ kg, τ 0.0000054 |
| ↳ Iterei V a | A large, volcanic moon under 10.0 bar of carbon dioxide |  |  |
| **Iterei VI** | A gas giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 2.0 × 10¹² kg, τ 0.00039 |
| ↳ Iterei VI a | A small moon of old ice in a resonant chain, dark on its trailing side | innermost, forced e 0.0015 |  |
| ↳ Iterei VI b | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0043 |  |
| ↳ Iterei VI c | A moon in a resonant chain, with an ocean under old ice, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0025 |  |
| ↳ Iterei VI d | A moon of old, dark ice in a resonant chain | 2 : 1 with the moon inside, forced e 0.0011 |  |
| **Iterei VII** | A gas giant |  | Faint dust rings, 1.3 to 2.0 planet radii, origin: dust, 6.6 × 10¹² kg, τ 0.00015 |
| ↳ Iterei VII a | A tidally heated moon in a resonant chain, with an ocean under young ice | innermost, forced e 0.0080 |  |
| ↳ Iterei VII b | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0025 |  |
| ↳ Iterei VII c | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0057 |  |
| ↳ Iterei VII d | A moon of old, dark ice, partly separated into rock and ice |  |  |
| **Iterei VIII** | A gas giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 6.2 × 10⁹ kg, τ 0.0000045 |
| ↳ Iterei VIII a | A small moon of old ice, dark on its trailing side |  |  |
| ↳ Iterei VIII b | A moon of old ice, dark on its trailing side, never separated into rock and ice |  |  |
| ↳ Iterei VIII c | A moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Iterei VIII d | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Iterei VIII e | A moon of old, dark ice, never separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Iterei I** | Carbon dioxide (air, 99% of the air, 7.5 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 9.0 × 10¹⁵ t); Silicate rock (crust, 61% of the body, 1.7 × 10¹⁸ t); Lean rare-earth ore (crust, 0.066% rare earths, 3.1 × 10¹⁵ t); Lean uranium ore (crust, 0.0037% uranium, 3.1 × 10¹⁵ t) |
| ↳ Iterei V a | Carbon dioxide (air, 99% of the air, 5.0 × 10¹⁶ t); Nitrogen (air, 1.2% of the air, 5.9 × 10¹⁴ t); Silicate rock (crust, 92% of the body, 5.5 × 10¹⁷ t) |
| ↳ Iterei VI a | Water ice (surface ice, 24% of the body, 5.8 × 10¹⁴ t) |
| ↳ Iterei VI b | Water ice (surface ice, 39% of the body, 3.1 × 10¹⁵ t) |
| ↳ Iterei VI c | Water ice (surface ice, 58% of the body, 6.9 × 10¹⁵ t); Salts (ocean under ice, 18% of the body, 1.3 × 10¹⁷ t) |
| ↳ Iterei VI d | Water ice (surface ice, 55% of the body, 7.6 × 10¹⁵ t); Carbonaceous rock (crust, 1.1% carbon, 4.4 × 10¹⁶ t) |
| ↳ Iterei VI e | Water ice (whole body, 58% of the body, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 1.1% carbon, 1.1 × 10¹⁵ t) |
| ↳ Iterei VI f | Water ice (whole body, 55% of the body, 2.9 × 10¹² t); Carbonaceous rock (whole body, 4.1% carbon, 2.4 × 10¹² t); Salts (whole body, 40% of the body, 1.1 × 10¹¹ t) |
| ↳ Iterei VII a | Water ice (surface ice, 3.5% of the body, 3.0 × 10¹⁴ t) |
| ↳ Iterei VII b | Water ice (surface ice, 42% of the body, 1.3 × 10¹⁶ t); Carbonaceous rock (crust, 1% carbon, 9.9 × 10¹⁶ t) |
| ↳ Iterei VII c | Water ice (surface ice, 64% of the body, 2.3 × 10¹⁶ t); Carbonaceous rock (crust, 1.9% carbon, 1.2 × 10¹⁷ t) |
| ↳ Iterei VII d | Water ice (surface ice, 55% of the body, 7.5 × 10¹⁵ t) |
| ↳ Iterei VII e | Water ice (whole body, 54% of the body, 2.3 × 10¹³ t); Carbonaceous rock (whole body, 2.4% carbon, 1.9 × 10¹³ t) |
| ↳ Iterei VII f | Water ice (whole body, 58% of the body, 7.7 × 10¹⁴ t); Lean ammonia (whole body, 0.77% of the ice, 8.5 × 10¹⁴ t); Carbonaceous rock (whole body, 1.1% carbon, 4.9 × 10¹⁴ t) |
| ↳ Iterei VII g | Water ice (whole body, 64% of the body, 7.9 × 10¹¹ t); Carbonaceous rock (whole body, 3.4% carbon, 4.4 × 10¹¹ t); Salts (whole body, 24% of the body, 2.5 × 10¹⁰ t) |
| ↳ Iterei VII h | Water ice (whole body, 60% of the body, 2.6 × 10¹² t); Carbonaceous rock (whole body, 1.1% carbon, 1.8 × 10¹² t); Salts (whole body, 41% of the body, 8.8 × 10¹⁰ t) |
| ↳ Iterei VIII b | Water ice (surface ice, 37% of the body, 3.1 × 10¹⁵ t); Carbon dioxide (surface ice, 2% of the body, 1.7 × 10¹⁴ t); Lean ammonia (surface ice, 1.2% of the ice, 3.4 × 10¹⁵ t); Carbonaceous rock (crust, 2.5% carbon, 2.7 × 10¹⁶ t) |
| ↳ Iterei VIII c | Water ice (surface ice, 53% of the body, 5.2 × 10¹⁵ t); Carbon dioxide (surface ice, 1.7% of the body, 1.7 × 10¹⁴ t); Lean ammonia (surface ice, 0.77% of the ice, 5.5 × 10¹⁵ t) |
| ↳ Iterei VIII d | Water ice (surface ice, 60% of the body, 3.4 × 10¹⁵ t); Carbon dioxide (surface ice, 5.6% of the body, 3.2 × 10¹⁴ t); Lean ammonia (surface ice, 0.95% of the ice, 3.8 × 10¹⁵ t); Carbonaceous rock (crust, 1% carbon, 1.8 × 10¹⁶ t) |
| ↳ Iterei VIII e | Water ice (surface ice, 55% of the body, 5.3 × 10¹⁵ t); Carbon dioxide (surface ice, 4.1% of the body, 4.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.4% of the ice, 5.8 × 10¹⁵ t); Carbonaceous rock (crust, 1.5% carbon, 3.1 × 10¹⁶ t) |
| ↳ Iterei VIII f | Water ice (whole body, 54% of the body, 3.9 × 10¹³ t); Carbon dioxide (whole body, 6.7% of the body, 4.9 × 10¹² t); Lean ammonia (whole body, 0.62% of the ice, 4.5 × 10¹³ t); Carbonaceous rock (whole body, 1.3% carbon, 2.7 × 10¹³ t); Salts (whole body, 9.4% of the body, 1.5 × 10¹² t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 31.37 to 39.94 AU | kuiper | 0.0031 M⊕ | 24 million / 220,000 / 56 | 175 km | 95% icy, 5% metal | 0.11, 5.4° |

Named small bodies: 33 asteroids, 6 comets (outer belt: asteroid 33, comet: comet 6); 9 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Iterei A-1 | asteroid, outer belt | 34.0 AU, 0.13 | 175 | partial | Water ice (whole body, 55% of the body, 1.6 × 10¹⁶ t); Carbon dioxide (whole body, 8.4% of the body, 2.5 × 10¹⁵ t); Lean ammonia (whole body, 0.7% of the ice, 1.9 × 10¹⁶ t); Carbonaceous rock (whole body, 1.1% carbon, 1.0 × 10¹⁶ t); Salts (whole body, 17% of the body, 5.9 × 10¹⁴ t) |
| Iterei A-2 | asteroid, outer belt | 32.0 AU, 0.10 | 145 | partial | Water ice (whole body, 53% of the body, 9.5 × 10¹⁵ t); Carbon dioxide (whole body, 3.6% of the body, 6.5 × 10¹⁴ t); Lean ammonia (whole body, 1.1% of the ice, 1.0 × 10¹⁶ t); Carbonaceous rock (whole body, 2.4% carbon, 7.7 × 10¹⁵ t); Salts (whole body, 8.3% of the body, 3.6 × 10¹⁴ t) |
| Iterei A-3 | asteroid, outer belt | 35.5 AU, 0.03 | 69 | none | Water ice (whole body, 63% of the body, 8.7 × 10¹⁴ t); Carbon dioxide (whole body, 4.2% of the body, 5.8 × 10¹³ t); Lean ammonia (whole body, 0.71% of the ice, 9.4 × 10¹⁴ t); Carbonaceous rock (whole body, 2.2% carbon, 4.4 × 10¹⁴ t) |
| Iterei A-4 | asteroid, outer belt | 35.2 AU, 0.09 | 58 | none | Water ice (whole body, 53% of the body, 4.8 × 10¹⁴ t); Carbon dioxide (whole body, 3.8% of the body, 3.5 × 10¹³ t); Lean ammonia (whole body, 1.4% of the ice, 5.2 × 10¹⁴ t); Carbonaceous rock (whole body, 4.9% carbon, 3.9 × 10¹⁴ t) |
| Iterei A-5 | asteroid, outer belt | 34.8 AU, 0.13 | 40 | none | Water ice (whole body, 63% of the body, 1.7 × 10¹⁴ t); Carbon dioxide (whole body, 2.2% of the body, 5.9 × 10¹² t); Lean ammonia (whole body, 0.69% of the ice, 1.8 × 10¹⁴ t); Carbonaceous rock (whole body, 3.4% carbon, 9.3 × 10¹³ t) |

Rich deposits on small bodies: iron-nickel on 1, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Iterei I**: 343 yr: A core formed at 0.40 AU, 1.34 M⊕ of solids · 10 Myr: Volcanoes became active · 90 Myr: Asteroids and comets brought water, 9.82e-5 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 426 Myr: The last of the water escaped to space
- **Iterei II**: 5.3 kyr: A core formed at 0.71 AU, 8.75 M⊕ of solids · 10 Myr: The surface water boiled · 27 Myr: Asteroids and comets brought water, 0.00233 M⊕ · 1 large impact, the largest crater 835 km
- **Iterei III**: 25 kyr: A core formed at 1.21 AU, 3.88 M⊕ of solids · 10 Myr: The surface ice melted into seas · 35 Myr: Asteroids and comets brought water, 6.74e-4 M⊕ · 3.1 Gyr: The surface water boiled · 1 large impact, the largest crater 1350 km
- **Iterei IV**: 80 kyr: A core formed at 1.81 AU, 7.18 M⊕ of solids · 10 Myr: The surface ice melted into seas · 98 Myr: Asteroids and comets brought water, 0.00599 M⊕ · 1 large impact, the largest crater 354 km
- **Iterei V**: 64 kyr: A core formed at 2.77 AU, 4.71 M⊕ of solids · 31 Myr: Asteroids and comets brought water, 1.93e-4 M⊕ · 2 large impacts, the largest crater 596 km
- Iterei V a: 22 Myr: Volcanoes became active · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2 large impacts, the largest crater 1217 km
- **Iterei VI**: 853 kyr: A core formed at 5.91 AU, 12.5 M⊕ of solids · 853 kyr: It gathered gas into a gas giant of 35.5 M⊕
- Iterei VI a: 235 Myr: Some of its rock sank through its melted ice · 235 Myr: An ocean formed under the ice · 426 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 426 km
- Iterei VI b: 10 Myr: An ocean formed under the ice · 3.1 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 367 km
- Iterei VI c: 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 435 km
- Iterei VI d: 18 Myr: An atmosphere gathered · 27 Myr: The last of the atmosphere was lost · 33 Myr: An atmosphere gathered · 40 Myr: The last of the atmosphere was lost · 2 large impacts, the largest crater 232 km
- **Iterei VII**: 7.2 Myr: A core formed at 12.15 AU, 16.4 M⊕ of solids · 7.2 Myr: It gathered gas into a gas giant of 175 M⊕
- Iterei VII a: 10 Myr: Volcanoes became active · 130 Myr: Its rock sank through its melted ice, leaving a rocky core under a mantle of ice · 130 Myr: An ocean formed under the ice · 349 Myr: The volcanoes fell silent · 1.1 Gyr: Life began in the ocean under the ice
- Iterei VII b: 10 Myr: An atmosphere gathered · 49 Myr: The last of the atmosphere was lost · 2 large impacts, the largest crater 187 km
- Iterei VII c: 10 Myr: An atmosphere gathered · 59 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 236 km
- Iterei VII d: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2.5 Gyr: The ocean under the ice froze solid · 2.5 Gyr: Life under the ice died out as its ocean froze · 3 large impacts, the largest crater 689 km
- **Iterei VIII**: 6.3 Myr: A core formed at 24.87 AU, 18.8 M⊕ of solids · 6.3 Myr: It gathered gas into a gas giant of 37.5 M⊕
- Iterei VIII a: 10 Myr: Volcanoes became active · 59 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 154 km
- Iterei VIII b: 10 Myr: An atmosphere gathered · 15 Myr: The last of the atmosphere was lost
- Iterei VIII c: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 1.7 Gyr: The ocean under the ice froze solid · 1.7 Gyr: Life under the ice died out as its ocean froze · 3 large impacts, the largest crater 663 km
- Iterei VIII d: 1 large impact, the largest crater 225 km
- Iterei VIII e: 2 large impacts, the largest crater 317 km

<a id="seed-675"></a>

## Naluria (`seed-675`)

Seed `seed-675` · generator 11 · age 6.04 Gyr · migration: None

Naluria is a G (yellow dwarf) star of 1.01 M☉, 6.04 Gyr old, with 10 planets (3 rocky, 3 sub-Neptunes, 3 ice giants and 1 icy), 23 moons (14 large enough to have a world), 35 asteroids, 9 comets. The planets stayed about where they formed. An M (red dwarf) companion, Naluria B, orbits at 531 AU. Of note: surface water on Naluria V; oceans under ice on Naluria X; 0.1 bar or more of nitrogen on Naluria II and Naluria V; active volcanoes on Naluria I, Naluria II and Naluria V; rings round Naluria III, Naluria IV, Naluria VI, Naluria VII, Naluria VIII and Naluria IX.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 1.013 M☉ |
| Luminosity | 1.06 L☉ |
| Radius | 1.01 R☉ |
| Temperature | 5834 K |
| Age; main-sequence lifetime | 6.04 Gyr; 9.56 Gyr |
| Metallicity | 0.75 × Sun |
| Early heat (²⁶Al) | 0.35 × Sun |
| Element mix (× Sun) | phosphorus 0.66, sulfur 0.90, C/O 1.20, uranium and thorium 0.59 |
| Disk | 0.017 M☉, 0.071 AU to 75.7 AU, gas gone at 1.1 Myr |
| Ice lines | water 2.79 AU, ammonia 11.2 AU, carbon dioxide 12.6 AU, methane 89.6 AU |

### Companion

|  |  |
| --- | --- |
| Name | Naluria B |
| Type | M (red dwarf) |
| Mass | 0.279 M☉ |
| Luminosity | 0.00969 L☉ |
| Radius; temperature | 0.36 R☉; 3018 K |
| Orbit | a 531 AU, e 0.49, i 154.4° |
| Periapsis | 268.0 AU |
| Stable orbits round the main star | out to 84.1 AU |
| What it did | The companion's pull cut the disk short at 75.71 AU, not 76.32 AU; The companion's pull kept comets within 75.71 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Naluria I** | rocky, locked | 0.17 AU | 0.052 | 4.1° | 24.7 d | 1.47 M⊕ | 7,091 | 5.87 | 633 K | 68% rock, 32% iron |
| **Naluria II** | rocky, locked | 0.36 AU | 0.018 | 0.8° | 77.2 d | 1.25 M⊕ | 6,738 | 5.83 | 433 K | 64% rock, 36% iron |
| **Naluria III** | sub-Neptune | 0.78 AU | 0.037 | 2.7° | 250 d | 2.16 M⊕ | 13,428 | 1.27 | 293 K | 68% rock, 31% iron, 1% gas; hydrogen envelope 1.1% of the mass |
| **Naluria IV** | sub-Neptune | 1.18 AU | 0.020 | 4.1° | 464 d | 3.08 M⊕ | 10,163 | 4.18 | 238 K | 72% rock, 28% iron; hydrogen envelope 0.12% of the mass |
| ↳ Naluria IV a | impact moon | 24.3 Rp (246,778 km) | 0.035 | 7.3° | 7.98 d | 3.1 × 10²³ kg (0.0521 M⊕) | 2,793 | 3.41 |  | 94% rock, 6% iron |
| **Naluria V** | rocky | 1.69 AU | 0.060 | 1.8° | 799 d | 1.77 M⊕ | 7,376 | 6.28 | 199 K | 63% rock, 37% iron |
| **Naluria VI** | sub-Neptune | 2.99 AU | 0.076 | 3.0° | 5.14 yr | 7.24 M⊕ | 15,383 | 2.84 | 150 K | 66% water, 22% rock, 12% iron; hydrogen envelope 0.11% of the mass |
| **Naluria VII** | ice giant | 6.80 AU | 0.097 | 4.6° | 17.6 yr | 25.6 M⊕ | 30,979 | 1.23 | 99 K | 56% water, 25% rock, 10% iron, 9% gas |
| ↳ Naluria VII a | disk moon | 6.07 Rp (188,194 km) | 0.001 | 0.4° | 1.86 d | 8.7 × 10²¹ kg (0.00145 M⊕) | 820 | 3.76 |  | 68% rock, 30% iron, 2% water |
| ↳ Naluria VII b | disk moon | 10.7 Rp (332,082 km) | 0.009 | 1.0° | 4.36 d | 2.5 × 10²¹ kg | 709 | 1.67 |  | 44% water, 35% rock, 21% iron |
| ↳ Naluria VII c | disk moon | 15.9 Rp (493,311 km) | 0.008 | 0.3° | 7.89 d | 1.3 × 10²¹ kg | 620 | 1.31 |  | 64% water, 24% rock, 12% iron |
| ↳ Naluria VII d | disk moon | 25.9 Rp (802,495 km) | 0.007 | 0.1° | 16.4 d | 1.9 × 10²¹ kg | 683 | 1.43 |  | 56% water, 32% rock, 12% iron |
| ↳ Naluria VII e | disk moon | 38.5 Rp (1,192,117 km) | 0.010 | 0.2° | 29.6 d | 1.4 × 10²¹ kg | 614 | 1.49 |  | 53% water, 29% rock, 18% iron |
| ↳ Naluria VII f | capture moon, small | 110 Rp (3,396,185 km) | 0.413 | 35.8° | 142 d | 6.2 × 10¹⁶ kg | 23 | 1.15 |  | 56% water, 29% rock, 15% iron |
| ↳ Naluria VII g | capture moon, small | 169 Rp (5,240,233 km) | 0.428 | 33.6° | 273 d | 6.3 × 10¹⁵ kg | 11 | 1.11 |  | 60% water, 24% rock, 16% iron |
| ↳ Naluria VII h | capture moon, small | 218 Rp (6,762,438 km) | 0.433 | 29.6° | 400 d | 1.3 × 10¹⁸ kg | 66 | 1.07 |  | 62% water, 26% rock, 12% iron |
| ↳ Naluria VII i | capture moon, small | 325 Rp (10,083,298 km) | 0.390 | 132.6° | 729 d | 3.4 × 10¹⁷ kg | 43 | 1.04 |  | 65% water, 21% rock, 14% iron |
| **Naluria VIII** | ice giant | 11.6 AU | 0.104 | 2.4° | 39.2 yr | 24.6 M⊕ | 30,595 | 1.23 | 76 K | 52% water, 22% rock, 13% gas, 8% iron, 5% other ices |
| ↳ Naluria VIII a | disk moon | 6.32 Rp (193,436 km) | 0.005 | 0.1° | 1.97 d | 5.0 × 10²¹ kg | 712 | 3.31 |  | 55% rock, 36% iron, 8% water |
| ↳ Naluria VIII b | disk moon | 10.6 Rp (325,230 km) | 0.009 | 0.6° | 4.3 d | 2.1 × 10²² kg (0.00349 M⊕) | 1,491 | 1.50 |  | 48% water, 32% rock, 15% iron, 5% other ices |
| ↳ Naluria VIII c | disk moon | 17.9 Rp (546,820 km) | 0.001 | 0.9° | 9.38 d | 3.3 × 10²¹ kg | 826 | 1.38 |  | 54% water, 31% rock, 11% iron, 5% other ices |
| ↳ Naluria VIII d | disk moon | 30.1 Rp (919,385 km) | 0.004 | 0.2° | 20.5 d | 4.4 × 10²¹ kg | 918 | 1.36 |  | 55% water, 28% rock, 11% iron, 5% other ices |
| ↳ Naluria VIII e | capture moon, small | 326 Rp (9,970,792 km) | 0.235 | 26.0° | 731 d | 2.2 × 10¹⁸ kg | 79 | 1.07 |  | 58% water, 23% rock, 14% iron, 6% other ices |
| **Naluria IX** | ice giant | 20.7 AU | 0.018 | 0.6° | 93.7 yr | 25.4 M⊕ | 30,730 | 1.25 | 57 K | 51% water, 22% rock, 10% other ices, 9% gas, 8% iron |
| ↳ Naluria IX a | disk moon | 5.17 Rp (158,811 km) | 0.004 | 0.5° | 1.45 d | 2.8 × 10²¹ kg | 544 | 4.20 |  | 63% rock, 37% iron |
| ↳ Naluria IX b | disk moon | 9.82 Rp (301,854 km) | 0.003 | 0.8° | 3.79 d | 1.2 × 10²² kg (0.00199 M⊕) | 1,206 | 1.62 |  | 39% water, 38% rock, 16% iron, 8% other ices |
| ↳ Naluria IX c | disk moon | 15.6 Rp (480,194 km) | 0.002 | 0.5° | 7.6 d | 9.0 × 10²¹ kg (0.0015 M⊕) | 1,173 | 1.32 |  | 53% water, 26% rock, 11% other ices, 11% iron |
| ↳ Naluria IX d | disk moon | 24.9 Rp (765,233 km) | 0.006 | 0.2° | 15.3 d | 9.3 × 10²⁰ kg | 554 | 1.31 |  | 54% water, 26% rock, 11% other ices, 9% iron |
| ↳ Naluria IX e | capture moon, small | 461 Rp (14,181,434 km) | 0.426 | 129.5° | 3.34 yr | 1.1 × 10¹⁸ kg | 64 | 1.01 |  | 57% water, 24% rock, 11% other ices, 8% iron |
| ↳ Naluria IX f | capture moon, small | 500 Rp (15,351,069 km) | 0.344 | 58.2° | 3.76 yr | 1.3 × 10¹⁵ kg | 6.8 | 1.00 |  | 58% water, 20% rock, 12% other ices, 10% iron |
| ↳ Naluria IX g | capture moon, small | 572 Rp (17,582,414 km) | 0.201 | 35.1° | 4.61 yr | 2.4 × 10¹⁸ kg | 82 | 1.05 |  | 54% water, 25% rock, 11% other ices, 11% iron |
| **Naluria X** | icy | 34.6 AU | 0.090 | 2.6° | 202 yr | 0.18 M⊕ | 5,397 | 1.64 | 44 K | 55% water, 25% rock, 11% other ices, 9% iron |
| ↳ Naluria X a | capture moon, small | 1340 Rp (7,232,406 km) | 0.315 | 141.8° | 14.4 yr | 1.8 × 10¹⁷ kg | 33 | 1.14 |  | 48% water, 27% rock, 15% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Naluria I** | volcanic | renewed today | None | 670 K | none | none | yes | none | 0.86 × Earth’s, radioactive |  |  |
| **Naluria II** | volcanic | renewed today | Carbon dioxide, 160 bar, with 1.2% nitrogen | 1260 K | none | none | yes | none | 0.69 × Earth’s, radioactive |  |  |
| **Naluria III** | gaseous |  | Hydrogen (no surface) | 439 K at 1 bar | none | none |  | none | 1.24 × Earth’s, radioactive |  |  |
| **Naluria IV** | gaseous |  | Hydrogen (no surface) | 357 K at 1 bar | none | none |  | none | 1.70 × Earth’s, radioactive |  |  |
| ↳ Naluria IV a | desert | about 3.7 billion years | Steam, 1.28 mbar | 255 K | none | under the soil |  | none | 0.01 × Earth’s, radioactive |  | ice turning to vapour |
| **Naluria V** | continental | renewed today | Carbon dioxide, 10.6 bar, with 26% nitrogen | 290 K | surface | none | yes | none | 0.95 × Earth’s, radioactive |  |  |
| **Naluria VI** | gaseous |  | Hydrogen (no surface) | 224 K at 1 bar | none | none |  | none | 0.50 × Earth’s, radioactive | separated into rock and ice |  |
| **Naluria VII** | gaseous |  | Hydrogen (no surface) | 149 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Naluria VII a | old ice | about 5.5 billion years | None | 93 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Naluria VII b | old ice | about 6 billion years | None | 93 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Naluria VII c | old ice | about 5.8 billion years | None | 93 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Naluria VII d | old ice | about 5.6 billion years | None | 93 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice |  |
| ↳ Naluria VII e | old ice | about 6 billion years | None | 97 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side |  |
| **Naluria VIII** | gaseous |  | Hydrogen (no surface) | 114 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Naluria VIII a | old ice | about 5.7 billion years | None | 77 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Naluria VIII b | old ice | about 5.8 billion years | None | 77 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Naluria VIII c | old ice | about 6 billion years | None | 77 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Naluria VIII d | old ice | about 6 billion years | None | 80 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Naluria IX** | gaseous |  | Hydrogen (no surface) | 85 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Naluria IX a | cratered | about 5.7 billion years | None | 60 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Naluria IX b | old ice | about 5.8 billion years | None | 58 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Naluria IX c | old ice | about 6 billion years | None | 58 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Naluria IX d | old ice | about 5.1 billion years | None | 56 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Naluria X** | old ice | about 2.4 billion years | Nitrogen, 0.0046 mbar | 41 K | under ice | global |  | none | 0.04 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Naluria I** | A volcanic planet |  |  |
| **Naluria II** | A volcanic planet under 160 bar of carbon dioxide |  |  |
| **Naluria III** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 2.8 × 10¹² kg, τ 0.00067 |
| **Naluria IV** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.0 planet radii, origin: dust, 3.5 × 10¹¹ kg, τ 0.00051 |
| ↳ Naluria IV a | A large, desert moon, its ice turning to vapour now, with a trace of steam |  |  |
| **Naluria V** | A volcanic planet under 10.6 bar of carbon dioxide and nitrogen, with oceans and continents |  |  |
| **Naluria VI** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 6.0 × 10¹¹ kg, τ 0.000084 |
| **Naluria VII** | An ice giant |  | Faint dust rings, 1.3 to 2.7 planet radii, origin: dust, 4.7 × 10¹³ kg, τ 0.00082 |
| ↳ Naluria VII a | A moon of old ice, separated into rock and ice |  |  |
| ↳ Naluria VII b | A small moon of old ice, separated into rock and ice |  |  |
| ↳ Naluria VII c | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Naluria VII d | A small moon of old ice, separated into rock and ice |  |  |
| ↳ Naluria VII e | A small moon of old, dark ice, separated into rock and ice |  |  |
| **Naluria VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 7.4 × 10¹⁰ kg, τ 0.0000089 |
| ↳ Naluria VIII a | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Naluria VIII b | A moon of old ice, never separated into rock and ice |  |  |
| ↳ Naluria VIII c | A moon of old ice, never separated into rock and ice |  |  |
| ↳ Naluria VIII d | A moon of old, dark ice, never separated into rock and ice |  |  |
| **Naluria IX** | An ice giant |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 4.0 × 10⁹ kg, τ 0.0000013 |
| ↳ Naluria IX a | A small moon of cratered rock |  |  |
| ↳ Naluria IX b | A moon of old ice, never separated into rock and ice |  |  |
| ↳ Naluria IX c | A moon of old ice, never separated into rock and ice |  |  |
| ↳ Naluria IX d | A small moon of old, dark ice, partly separated into rock and ice |  |  |
| **Naluria X** | A planet with an ocean under old ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Naluria I** | Silicate rock (crust, 68% of the body, 1.9 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.61% copper, 2.6 × 10¹⁵ t); Lean rare-earth ore (crust, 0.056% rare earths, 9.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0036% uranium, 2.2 × 10¹⁵ t) |
| **Naluria II** | Carbon dioxide (air, 99% of the air, 8.2 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 9.9 × 10¹⁵ t); Silicate rock (crust, 64% of the body, 1.7 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.33% copper, 1.5 × 10¹⁵ t); Lean rare-earth ore (crust, 0.062% rare earths, 5.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0018% uranium, 4.2 × 10¹⁵ t); Lean phosphate (crust, 2.1% phosphorus, 7.7 × 10¹⁴ t) |
| ↳ Naluria IV a | Water ice (under the soil, 56% of the body, 1.9 × 10¹⁴ t); Silicate rock (crust, 94% of the body, 2.9 × 10¹⁷ t); **Rich light-metal ore (lava plains, 10% light metals, 7.3 × 10¹⁴ t)**; Lean light-metal ore (crust, 6.6% light metals, 5.0 × 10¹⁴ t); **Rich sulfide ore (impact crater, 3.4% copper, 1.6 × 10¹⁰ t)** |
| **Naluria V** | Carbon dioxide (air, 73% of the air, 4.1 × 10¹⁶ t); Nitrogen (air, 27% of the air, 1.5 × 10¹⁶ t); Silicate rock (crust, 63% of the body, 2.1 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.89% copper, 1.8 × 10¹⁵ t); Lean rare-earth ore (crust, 0.1% rare earths, 9.3 × 10¹⁵ t); Lean uranium ore (crust, 0.0015% uranium, 1.1 × 10¹⁵ t); Lean phosphate (crust, 1.6% phosphorus, 5.2 × 10¹⁵ t); Salts (old sea beds, 48% of the body, 2.3 × 10¹³ t) |
| ↳ Naluria VII a | Water ice (surface ice, 2.1% of the body, 1.6 × 10¹⁴ t) |
| ↳ Naluria VII b | Water ice (surface ice, 44% of the body, 2.6 × 10¹⁵ t) |
| ↳ Naluria VII c | Water ice (surface ice, 64% of the body, 2.9 × 10¹⁵ t) |
| ↳ Naluria VII d | Water ice (surface ice, 56% of the body, 3.0 × 10¹⁵ t) |
| ↳ Naluria VII e | Water ice (surface ice, 53% of the body, 2.3 × 10¹⁵ t) |
| ↳ Naluria VII f | Water ice (whole body, 56% of the body, 3.4 × 10¹³ t); Carbonaceous rock (whole body, 1.2% carbon, 2.7 × 10¹³ t) |
| ↳ Naluria VII g | Water ice (whole body, 60% of the body, 3.7 × 10¹² t); Carbonaceous rock (whole body, 7.2% carbon, 2.5 × 10¹² t) |
| ↳ Naluria VII h | Water ice (whole body, 62% of the body, 8.0 × 10¹⁴ t); Carbonaceous rock (whole body, 3.4% carbon, 4.9 × 10¹⁴ t); Salts (whole body, 31% of the body, 2.6 × 10¹³ t) |
| ↳ Naluria VII i | Water ice (whole body, 65% of the body, 2.2 × 10¹⁴ t); Carbonaceous rock (whole body, 1.7% carbon, 1.2 × 10¹⁴ t) |
| ↳ Naluria VIII a | Water ice (surface ice, 8.2% of the body, 4.9 × 10¹⁴ t); Carbon dioxide (surface ice, 0.11% of the body, 6.5 × 10¹² t); Lean ammonia (surface ice, 0.62% of the ice, 5.0 × 10¹⁴ t); Carbonaceous rock (crust, 3.7% carbon, 1.9 × 10¹⁶ t) |
| ↳ Naluria VIII b | Water ice (surface ice, 51% of the body, 1.3 × 10¹⁶ t); Carbon dioxide (surface ice, 0.75% of the body, 2.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.2% of the ice, 1.4 × 10¹⁶ t); Carbonaceous rock (crust, 3.9% carbon, 8.4 × 10¹⁶ t) |
| ↳ Naluria VIII c | Water ice (surface ice, 57% of the body, 4.6 × 10¹⁵ t); Carbon dioxide (surface ice, 0.96% of the body, 7.7 × 10¹³ t); Lean ammonia (surface ice, 0.73% of the ice, 4.7 × 10¹⁵ t); Carbonaceous rock (crust, 1.7% carbon, 2.6 × 10¹⁶ t) |
| ↳ Naluria VIII d | Water ice (surface ice, 59% of the body, 5.8 × 10¹⁵ t); Carbon dioxide (surface ice, 1% of the body, 1.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.5% of the ice, 5.9 × 10¹⁵ t); Carbonaceous rock (crust, 6.2% carbon, 3.2 × 10¹⁶ t) |
| ↳ Naluria VIII e | Water ice (whole body, 60% of the body, 1.3 × 10¹⁵ t); Carbon dioxide (whole body, 2.4% of the body, 5.2 × 10¹³ t); Lean ammonia (whole body, 0.56% of the ice, 1.4 × 10¹⁵ t); Carbonaceous rock (whole body, 2% carbon, 8.0 × 10¹⁴ t); Salts (whole body, 7.7% of the body, 4.4 × 10¹³ t) |
| ↳ Naluria IX a | Water ice (polar craters, 11% of the body, 2.2 × 10⁹ t); Silicate rock (crust, 63% of the body, 1.1 × 10¹⁶ t); Lean light-metal ore (crust, 5.1% light metals, 3.6 × 10¹² t) |
| ↳ Naluria IX b | Water ice (surface ice, 40% of the body, 6.9 × 10¹⁵ t); Carbon dioxide (surface ice, 4.9% of the body, 8.4 × 10¹⁴ t); Methane (surface ice, 0.33% of the body, 5.6 × 10¹³ t); Lean ammonia (surface ice, 0.94% of the ice, 7.9 × 10¹⁵ t); Carbonaceous rock (crust, 4.6% carbon, 5.5 × 10¹⁶ t) |
| ↳ Naluria IX c | Water ice (surface ice, 56% of the body, 9.0 × 10¹⁵ t); Carbon dioxide (surface ice, 6.4% of the body, 1.0 × 10¹⁵ t); Lean ammonia (surface ice, 0.58% of the ice, 1.0 × 10¹⁶ t); Carbonaceous rock (crust, 5.4% carbon, 5.2 × 10¹⁶ t) |
| ↳ Naluria IX d | Water ice (surface ice, 41% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (surface ice, 21% of the body, 7.6 × 10¹⁴ t); Lean ammonia (surface ice, 0.85% of the ice, 2.3 × 10¹⁵ t) |
| ↳ Naluria IX e | Water ice (whole body, 52% of the body, 5.9 × 10¹⁴ t); Carbon dioxide (whole body, 15% of the body, 1.6 × 10¹⁴ t); Lean ammonia (whole body, 1.5% of the ice, 7.7 × 10¹⁴ t); Carbonaceous rock (whole body, 1.9% carbon, 3.6 × 10¹⁴ t); Salts (whole body, 28% of the body, 2.3 × 10¹³ t) |
| ↳ Naluria IX f | Water ice (whole body, 47% of the body, 6.1 × 10¹¹ t); Carbon dioxide (whole body, 21% of the body, 2.7 × 10¹¹ t); Lean ammonia (whole body, 0.64% of the ice, 9.1 × 10¹¹ t); Carbonaceous rock (whole body, 5.5% carbon, 3.9 × 10¹¹ t) |
| ↳ Naluria IX g | Water ice (whole body, 45% of the body, 1.1 × 10¹⁵ t); Carbon dioxide (whole body, 18% of the body, 4.4 × 10¹⁴ t); Lean ammonia (whole body, 0.57% of the ice, 1.6 × 10¹⁵ t); Carbonaceous rock (whole body, 3.4% carbon, 8.5 × 10¹⁴ t); Salts (whole body, 42% of the body, 4.8 × 10¹³ t) |
| **Naluria X** | Water ice (surface ice, 58% of the body, 2.0 × 10¹⁷ t); Carbon dioxide (surface ice, 6.2% of the body, 2.1 × 10¹⁶ t); **Rich ammonia (ocean under ice, 6.6% of the ice, 3.7 × 10¹⁸ t)**; Lean ammonia (surface ice, 1.3% of the ice, 2.2 × 10¹⁷ t); Salts (ocean under ice, 23% of the body, 3.7 × 10¹⁸ t) |
| ↳ Naluria X a | Water ice (whole body, 44% of the body, 8.0 × 10¹³ t); Carbon dioxide (whole body, 12% of the body, 2.1 × 10¹³ t); Lean ammonia (whole body, 1.1% of the ice, 1.0 × 10¹⁴ t); Carbonaceous rock (whole body, 6.1% carbon, 7.6 × 10¹³ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 0.38 to 0.70 AU | asteroid | 6.5 × 10⁻⁵ M⊕ | 180,000 / 840 / 4 | 183 km | 95% stony, 5% metal | 0.10, 8.0° |
| Outer belt 38.80 to 75.71 AU | kuiper | 3.0 × 10⁻⁷ M⊕ | 1,900 / 19 / 0 | 44 km | 95% icy, 5% metal | 0.12, 6.6° |

Named small bodies: 35 asteroids, 9 comets (stray: asteroid 2, inner belt: asteroid 20, outer belt: asteroid 13, comet: comet 9); 2 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Naluria A-1 | asteroid, stray | 0.36 AU, 0.43 | 185 | partial | Silicate rock (whole body, 68% of the body, 7.3 × 10¹⁶ t) |
| Naluria A-2 | asteroid, inner belt | 0.46 AU, 0.12 | 183 | partial, broken core | **Rich iron-nickel (whole body, 86% metal, 1.6 × 10¹⁷ t)**; Lean platinum-group ore (whole body, 0.77 g/t platinum group, 1.6 × 10¹⁷ t) |
| Naluria A-3 | asteroid, inner belt | 0.41 AU, 0.08 | 129 | none | Silicate rock (whole body, 68% of the body, 2.5 × 10¹⁶ t); Lean iron-nickel (whole body, 9.2% metal, 3.6 × 10¹⁶ t) |
| Naluria A-4 | asteroid, inner belt | 0.60 AU, 0.10 | 86 | none | Silicate rock (whole body, 69% of the body, 7.3 × 10¹⁵ t); Lean iron-nickel (whole body, 6.7% metal, 1.1 × 10¹⁶ t) |
| Naluria A-5 | asteroid, inner belt | 0.54 AU, 0.05 | 71 | none | Silicate rock (whole body, 70% of the body, 3.3 × 10¹⁵ t); Lean iron-nickel (whole body, 19% metal, 4.7 × 10¹⁵ t) |

Rich deposits on small bodies: iron-nickel on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Naluria I**: 90 yr: A core formed at 0.17 AU, 1.47 M⊕ of solids · 10 Myr: Volcanoes became active · 43 Myr: Asteroids and comets brought water, 1.81e-4 M⊕ · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 427 Myr: The last of the water escaped to space · 2.0 Gyr: The last of the atmosphere was lost · 6.0 Gyr: The star's tides rounded its orbit from e 0.054 to 0.052 · 1 large impact, the largest crater 226 km
- **Naluria II**: 411 yr: A core formed at 0.36 AU, 1.25 M⊕ of solids · 10 Myr: Volcanoes became active · 50 Myr: Asteroids and comets brought water, 5.87e-4 M⊕ · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 533 Myr: The last of the water escaped to space
- **Naluria III**: 1.5 kyr: A core formed at 0.78 AU, 2.13 M⊕ of solids · 10 Myr: The surface water boiled · 17 Myr: Asteroids and comets brought water, 7.63e-4 M⊕ · 3 large impacts, the largest crater 314 km
- **Naluria IV**: 16 kyr: A core formed at 1.18 AU, 3.08 M⊕ of solids · 10 Myr: The surface ice melted into seas · 58 Myr: Asteroids and comets brought water, 8.43e-5 M⊕
- Naluria IV a: 73 Myr: Volcanoes became active · 73 Myr: The surface ice melted into seas · 142 Myr: The surface water froze · 427 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.5 Gyr: The volcanoes fell silent · 6.0 Gyr: The water of its wet past lies frozen under the soil · 2 large impacts, the largest crater 948 km
- **Naluria V**: 42 kyr: A core formed at 1.69 AU, 1.77 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 58 Myr: Asteroids and comets brought water, 0.00104 M⊕ · 275 Myr: Plate tectonics began · 342 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3 large impacts, the largest crater 1938 km
- **Naluria VI**: 103 kyr: A core formed at 2.99 AU, 7.23 M⊕ of solids · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 612 km
- **Naluria VII**: 1.3 Myr: A core formed at 6.80 AU, 23.2 M⊕ of solids · 1.3 Myr: It gathered gas into an ice giant of 25.6 M⊕
- Naluria VII a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 24 Myr: The last of the atmosphere was lost · 142 Myr: The volcanoes fell silent · 1.0 Gyr: Life began in the ocean under the ice · 1.3 Gyr: The ocean under the ice froze solid · 1.3 Gyr: Life under the ice died out as its ocean froze · 1 large impact, the largest crater 429 km
- Naluria VII b: 10 Myr: An ocean formed under the ice · 664 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 223 km
- Naluria VII c: 10 Myr: An ocean formed under the ice · 275 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 355 km
- Naluria VII d: 10 Myr: An ocean formed under the ice · 533 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 434 km
- Naluria VII e: 10 Myr: An ocean formed under the ice · 427 Myr: The ocean under the ice froze solid · 2 large impacts, the largest crater 272 km
- **Naluria VIII**: 3.0 Myr: A core formed at 11.58 AU, 21.5 M⊕ of solids · 3.0 Myr: It gathered gas into an ice giant of 24.6 M⊕
- Naluria VIII a: 12 Myr: An atmosphere gathered · 24 Myr: The last of the atmosphere was lost
- Naluria VIII b: 10 Myr: An atmosphere gathered · 275 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 893 km
- Naluria VIII c: 1 large impact, the largest crater 134 km
- Naluria VIII d: 
- **Naluria IX**: 11 Myr: A core formed at 20.72 AU, 23.1 M⊕ of solids · 11 Myr: It gathered gas into an ice giant of 25.4 M⊕
- Naluria IX a: 12 Myr: Volcanoes became active · 16 Myr: The volcanoes fell silent · 6.0 Gyr: Ice gathered in craters at the poles that never see the sun · 3 large impacts, the largest crater 400 km
- Naluria IX b: 12 Myr: An atmosphere gathered · 142 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 227 km
- Naluria IX c: 1 large impact, the largest crater 753 km
- Naluria IX d: 12 Myr: An ocean formed under the ice · 275 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 419 km
- **Naluria X**: 30 Myr: A core formed at 34.61 AU, 0.180 M⊕ of solids · 30 Myr: Volcanoes became active · 30 Myr: An ocean formed under the ice · 1.3 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 1385 km

<a id="seed-678"></a>

## Saria (`seed-678`)

Seed `seed-678` · generator 11 · age 1.55 Gyr · migration: Compact chain

Saria is an M (red dwarf) star of 0.19 M☉, 1.55 Gyr old, with 14 planets (7 rocky, 3 sub-Neptunes, 3 icy and 1 ice giant), 6 moons (5 large enough to have a world), 4 asteroids, 8 comets. The planets drifted inward and packed close to the star. Of note: oceans under ice on Saria X, Saria XII and Saria XIV; 0.1 bar or more of nitrogen on Saria IX a; active volcanoes on Saria I, Saria II, Saria III, Saria IV, Saria V, Saria VI and Saria VII; rings round Saria IX, Saria XI and Saria XIII.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.186 M☉ |
| Luminosity | 0.00339 L☉ |
| Radius | 0.261 R☉ |
| Temperature | 2900 K |
| Age; main-sequence lifetime | 1.55 Gyr; 549.71 Gyr |
| Metallicity | 2.49 × Sun |
| Early heat (²⁶Al) | 1.86 × Sun |
| Element mix (× Sun) | phosphorus 2.51, sulfur 2.84, C/O 1.60, uranium and thorium 3.00 |
| Disk | 0.0047 M☉, 0.006 AU to 28.1 AU, gas gone at 4.8 Myr |
| Ice lines | water 0.16 AU, ammonia 0.63 AU, carbon dioxide 0.71 AU, methane 5.07 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Saria I** | rocky, locked | 0.011 AU | 0.000 | 0.6° | 0.942 d | 0.19 M⊕ | 4,090 | 3.95 | 593 K | 70% rock, 30% iron |
| **Saria II** | rocky, locked | 0.012 AU | 0.000 | 2.8° | 1.18 d | 0.144 M⊕ | 3,759 | 3.87 | 551 K | 65% rock, 35% iron |
| **Saria III** | rocky, locked | 0.014 AU | 0.000 | 4.1° | 1.47 d | 0.203 M⊕ | 4,172 | 3.98 | 511 K | 71% rock, 29% iron |
| **Saria IV** | rocky, locked | 0.018 AU | 0.000 | 7.8° | 1.96 d | 0.379 M⊕ | 4,909 | 4.57 | 465 K | 67% rock, 33% iron |
| **Saria V** | rocky, locked | 0.023 AU | 0.000 | 1.4° | 2.94 d | 0.268 M⊕ | 4,518 | 4.15 | 406 K | 72% rock, 28% iron |
| **Saria VI** | rocky, locked | 0.030 AU | 0.000 | 3.0° | 4.41 d | 0.335 M⊕ | 4,706 | 4.59 | 355 K | 63% rock, 37% iron |
| **Saria VII** | rocky, locked | 0.042 AU | 0.000 | 2.8° | 7.36 d | 0.633 M⊕ | 5,719 | 4.83 | 299 K | 74% rock, 26% iron |
| **Saria VIII** | sub-Neptune, locked | 0.059 AU | 0.003 | 2.3° | 12.3 d | 2.65 M⊕ | 16,811 | 0.79 | 252 K | 65% water, 24% rock, 10% iron, 1% gas; hydrogen envelope 1% of the mass |
| **Saria IX** | sub-Neptune | 0.71 AU | 0.095 | 3.4° | 510 d | 4.48 M⊕ | 13,385 | 2.67 | 73 K | 50% water, 25% rock, 14% iron, 10% other ices; hydrogen envelope 0.1% of the mass |
| ↳ Saria IX a | impact moon | 17.1 Rp (228,634 km) | 0.004 | 2.7° | 5.92 d | 2.6 × 10²³ kg (0.043 M⊕) | 3,666 | 1.24 |  | 57% water, 29% rock, 11% other ices, 3% iron |
| **Saria X** | icy | 1.18 AU | 0.084 | 0.8° | 2.96 yr | 1.96 M⊕ | 10,151 | 2.67 | 57 K | 54% water, 24% rock, 11% iron, 11% other ices |
| **Saria XI** | sub-Neptune | 1.79 AU | 0.028 | 5.0° | 5.57 yr | 4.3 M⊕ | 14,125 | 2.17 | 46 K | 57% water, 23% rock, 11% other ices, 9% iron; hydrogen envelope 0.2% of the mass |
| **Saria XII** | icy | 3.18 AU | 0.034 | 3.1° | 13.1 yr | 6.71 M⊕ | 13,558 | 3.84 | 34 K | 48% water, 26% rock, 17% iron, 10% other ices |
| **Saria XIII** | ice giant | 7.01 AU | 0.115 | 4.7° | 43 yr | 19.9 M⊕ | 26,863 | 1.46 | 23 K | 39% water, 23% rock, 16% other ices, 13% iron, 9% gas |
| ↳ Saria XIII a | disk moon | 5.55 Rp (149,039 km) | 0.000 | 0.6° | 1.49 d | 4.7 × 10²¹ kg | 642 | 4.21 |  | 62% rock, 38% iron |
| ↳ Saria XIII b | disk moon | 8.67 Rp (232,997 km) | 0.002 | 0.7° | 2.9 d | 2.5 × 10²¹ kg | 722 | 1.60 |  | 35% water, 32% rock, 20% iron, 14% other ices |
| ↳ Saria XIII c | disk moon | 16.5 Rp (442,963 km) | 0.006 | 0.6° | 7.61 d | 3.4 × 10²¹ kg | 871 | 1.22 |  | 52% water, 21% other ices, 18% rock, 10% iron |
| ↳ Saria XIII d | disk moon | 28.2 Rp (758,835 km) | 0.009 | 0.7° | 17.1 d | 4.9 × 10²¹ kg | 957 | 1.33 |  | 45% water, 26% rock, 18% other ices, 11% iron |
| **Saria XIV** | icy | 13.5 AU | 0.060 | 5.8° | 114 yr | 3.8 M⊕ | 12,327 | 2.89 | 17 K | 51% water, 21% other ices, 18% rock, 10% iron |
| ↳ Saria XIV a | capture moon, small | 948 Rp (11,686,939 km) | 0.323 | 142.1° | 6.47 yr | 3.3 × 10¹⁸ kg | 89 | 1.10 |  | 44% water, 24% rock, 18% other ices, 15% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Saria I** | volcanic | renewed today | None | 628 K | none | none | yes | none | 1.00 × Earth’s, radioactive |  |  |
| **Saria II** | volcanic | renewed today | None | 583 K | none | none | yes | none | 0.78 × Earth’s, radioactive |  |  |
| **Saria III** | volcanic | renewed today | None | 541 K | none | none | yes | none | 1.06 × Earth’s, radioactive |  |  |
| **Saria IV** | volcanic | renewed today | None | 492 K | none | polar caps | yes | none | 1.55 × Earth’s, radioactive |  |  |
| **Saria V** | volcanic | renewed today | None | 430 K | none | none | yes | none | 1.31 × Earth’s, radioactive |  |  |
| **Saria VI** | volcanic | renewed today | None | 375 K | none | none | yes | none | 1.35 × Earth’s, radioactive |  |  |
| **Saria VII** | volcanic | renewed today | Carbon dioxide, 1.23 mbar, with 1.3% nitrogen | 309 K | none | none | yes | none | 1.20 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Saria VIII** | Hycean | about 1.6 billion years | Hydrogen (no surface) | 378 K at 1 bar | under hydrogen | none |  | none | 1.04 × Earth’s, radioactive | separated into rock and ice |  |
| **Saria IX** | gaseous |  | Hydrogen (no surface) | 109 K at 1 bar | none | none |  | none | 1.50 × Earth’s, radioactive | separated into rock and ice |  |
| ↳ Saria IX a | icy | renewed today | Nitrogen, 0.777 bar, with 5% methane | 77 K | none | global |  | none | 0.11 × Earth’s, radioactive | never separated, hazy | methane rising from below |
| **Saria X** | icy | renewed today | Nitrogen, 3.34 mbar | 48 K | under ice | global |  | none | 0.93 × Earth’s, radioactive | separated into rock and ice |  |
| **Saria XI** | gaseous |  | Hydrogen (no surface) | 69 K at 1 bar | none | none |  | none | 1.22 × Earth’s, radioactive | separated into rock and ice |  |
| **Saria XII** | icy | renewed today | None | 29 K | under ice | global |  | none | 1.92 × Earth’s, radioactive | separated into rock and ice |  |
| **Saria XIII** | gaseous |  | Hydrogen (no surface) | 35 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Saria XIII a | cratered | about 1.1 billion years | None | 25 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Saria XIII b | old ice | about 1.5 billion years | None | 24 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Saria XIII c | old ice | about 1.5 billion years | None | 22 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Saria XIII d | old ice | about 1.5 billion years | None | 24 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| **Saria XIV** | icy | renewed today | None | 14 K | under ice | global |  | none | 0.90 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Saria I** | A volcanic planet |  |  |
| **Saria II** | A volcanic planet |  |  |
| **Saria III** | A volcanic planet |  |  |
| **Saria IV** | A volcanic planet |  |  |
| **Saria V** | A volcanic planet |  |  |
| **Saria VI** | A volcanic planet |  |  |
| **Saria VII** | A volcanic planet, stripped of most of its ice, separated into rock and ice, with a trace of carbon dioxide |  |  |
| **Saria VIII** | A sub-Neptune with an ocean under hydrogen |  |  |
| **Saria IX** | A sub-Neptune |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 4.1 × 10¹¹ kg, τ 0.00022 |
| ↳ Saria IX a | A large, hazy moon of young ice under 0.777 bar of nitrogen, methane rising from below now |  |  |
| **Saria X** | A planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| **Saria XI** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 2.2 × 10¹¹ kg, τ 0.00018 |
| **Saria XII** | A large planet with an ocean under young ice, separated into rock and ice |  |  |
| **Saria XIII** | An ice giant |  | Faint dust rings, 1.3 to 2.2 planet radii, origin: dust, 4.8 × 10⁹ kg, τ 0.000002 |
| ↳ Saria XIII a | A small moon of cratered rock |  |  |
| ↳ Saria XIII b | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Saria XIII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Saria XIII d | A moon of old ice, never separated into rock and ice |  |  |
| **Saria XIV** | A large planet with an ocean under young ice, separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Saria I** | Silicate rock (crust, 70% of the body, 6.3 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.91% copper, 2.6 × 10¹⁴ t); Lean rare-earth ore (crust, 0.065% rare earths, 2.8 × 10¹⁵ t); Lean uranium ore (crust, 0.01% uranium, 1.2 × 10¹⁵ t); Lean phosphate (crust, 5% phosphorus, 6.2 × 10¹⁴ t) |
| **Saria II** | Silicate rock (crust, 65% of the body, 5.3 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.32% copper, 3.1 × 10¹⁴ t); Lean phosphate (crust, 2.6% phosphorus, 7.2 × 10¹⁴ t) |
| **Saria III** | Silicate rock (crust, 71% of the body, 6.6 × 10¹⁷ t); Lean rare-earth ore (crust, 0.068% rare earths, 1.6 × 10¹⁵ t); Lean uranium ore (crust, 0.01% uranium, 1.4 × 10¹⁵ t); Lean phosphate (crust, 3% phosphorus, 6.5 × 10¹⁴ t) |
| **Saria IV** | Water ice (polar craters, 20% of the body, 4.4 × 10¹¹ t); Silicate rock (crust, 67% of the body, 9.1 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.6% copper, 7.6 × 10¹⁴ t); Lean rare-earth ore (crust, 0.093% rare earths, 1.9 × 10¹⁵ t); Lean uranium ore (crust, 0.01% uranium, 1.5 × 10¹⁵ t) |
| **Saria V** | Silicate rock (crust, 72% of the body, 7.7 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.37% copper, 9.7 × 10¹⁴ t); Lean phosphate (crust, 5% phosphorus, 8.4 × 10¹⁴ t) |
| **Saria VI** | Silicate rock (crust, 63% of the body, 8.4 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.85% copper, 2.0 × 10¹⁵ t); Lean rare-earth ore (crust, 0.052% rare earths, 3.7 × 10¹⁵ t); Lean uranium ore (crust, 0.01% uranium, 8.2 × 10¹⁴ t); Lean phosphate (crust, 5% phosphorus, 7.6 × 10¹⁴ t) |
| **Saria VII** | Carbon dioxide (air, 99% of the air, 6.5 × 10¹² t); Silicate rock (crust, 74% of the body, 1.2 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.37% copper, 1.3 × 10¹⁵ t); Lean rare-earth ore (crust, 0.069% rare earths, 5.8 × 10¹⁵ t); Lean uranium ore (crust, 0.01% uranium, 1.0 × 10¹⁵ t); Lean phosphate (crust, 5% phosphorus, 2.0 × 10¹⁵ t) |
| ↳ Saria IX a | Water ice (surface ice, 32% of the body, 5.1 × 10¹⁶ t); Carbon dioxide (surface ice, 33% of the body, 5.2 × 10¹⁶ t); Methane (surface ice, 2.2% of the body, 3.4 × 10¹⁵ t); Methane (air, 5% of the air, 5.2 × 10¹⁴ t); Lean ammonia (surface ice, 0.61% of the ice, 1.1 × 10¹⁷ t); Nitrogen (air, 95% of the air, 9.8 × 10¹⁵ t); Carbonaceous rock (crust, 5.6% carbon, 5.1 × 10¹⁷ t) |
| **Saria X** | Water ice (surface ice, 41% of the body, 4.9 × 10¹⁷ t); Carbon dioxide (surface ice, 22% of the body, 2.6 × 10¹⁷ t); Methane (surface ice, 1.4% of the body, 1.7 × 10¹⁶ t); Lean ammonia (surface ice, 0.72% of the ice, 7.8 × 10¹⁷ t); Nitrogen (surface ice, 57% of the body, 1.5 × 10¹⁶ t) |
| **Saria XII** | Water ice (surface ice, 40% of the body, 8.6 × 10¹⁷ t); Carbon dioxide (surface ice, 16% of the body, 3.3 × 10¹⁷ t); Methane (surface ice, 1% of the body, 2.2 × 10¹⁶ t); Lean ammonia (surface ice, 0.85% of the ice, 1.2 × 10¹⁸ t); Nitrogen (surface ice, 35% of the body, 1.5 × 10¹⁶ t) |
| ↳ Saria XIII a | Water ice (polar craters, 9.7% of the body, 1.9 × 10¹⁰ t); Silicate rock (crust, 62% of the body, 1.6 × 10¹⁶ t); Lean sulfide ore (impact crater, 0.71% copper, 5.8 × 10¹¹ t); Lean phosphate (crust, 4.7% phosphorus, 6.0 × 10¹² t) |
| ↳ Saria XIII b | Water ice (surface ice, 23% of the body, 1.4 × 10¹⁵ t); Carbon dioxide (surface ice, 14% of the body, 8.6 × 10¹⁴ t); Methane (surface ice, 9.5% of the body, 5.8 × 10¹⁴ t); Lean ammonia (surface ice, 0.6% of the ice, 2.9 × 10¹⁵ t); Carbonaceous rock (crust, 5.9% carbon, 2.0 × 10¹⁶ t) |
| ↳ Saria XIII c | Water ice (surface ice, 18% of the body, 1.6 × 10¹⁵ t); Carbon dioxide (surface ice, 31% of the body, 2.7 × 10¹⁵ t); Methane (surface ice, 21% of the body, 1.8 × 10¹⁵ t); Lean ammonia (surface ice, 0.92% of the ice, 6.4 × 10¹⁵ t) |
| ↳ Saria XIII d | Water ice (surface ice, 32% of the body, 3.4 × 10¹⁵ t); Carbon dioxide (surface ice, 18% of the body, 1.9 × 10¹⁵ t); Methane (surface ice, 12% of the body, 1.3 × 10¹⁵ t); Lean ammonia (surface ice, 1.2% of the ice, 6.8 × 10¹⁵ t); Carbonaceous rock (crust, 6.5% carbon, 3.4 × 10¹⁶ t) |
| **Saria XIV** | Water ice (surface ice, 34% of the body, 6.1 × 10¹⁷ t); Carbon dioxide (surface ice, 21% of the body, 3.8 × 10¹⁷ t); Methane (surface ice, 14% of the body, 2.5 × 10¹⁷ t); Lean ammonia (surface ice, 1.2% of the ice, 1.3 × 10¹⁸ t) |
| ↳ Saria XIV a | Water ice (whole body, 29% of the body, 9.5 × 10¹⁴ t); Carbon dioxide (whole body, 18% of the body, 6.0 × 10¹⁴ t); Methane (whole body, 12% of the body, 4.0 × 10¹⁴ t); Lean ammonia (whole body, 0.72% of the ice, 2.0 × 10¹⁵ t); Carbonaceous rock (whole body, 3.8% carbon, 1.3 × 10¹⁵ t); Salts (whole body, 16% of the body, 6.6 × 10¹³ t) |

### Belts and small bodies

No belts.

Named small bodies: 4 asteroids, 8 comets (stray: asteroid 4, comet: comet 8); 1 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Saria A-1 | asteroid, stray | 0.077 AU, 0.57 | 20 | none | Silicate rock (whole body, 70% of the body, 7.7 × 10¹³ t); Lean iron-nickel (whole body, 15% metal, 1.1 × 10¹⁴ t) |
| Saria A-2 | asteroid, stray | 0.064 AU, 0.12 | 17 | none | Silicate rock (whole body, 71% of the body, 4.3 × 10¹³ t); Lean iron-nickel (whole body, 13% metal, 6.1 × 10¹³ t) |
| Saria A-3 | asteroid, stray | 0.064 AU, 0.68 | 17 | none | Silicate rock (whole body, 70% of the body, 4.3 × 10¹³ t); Lean iron-nickel (whole body, 6.7% metal, 6.1 × 10¹³ t) |
| Saria A-4 | asteroid, stray | 0.064 AU, 0.42 | 15 | partial | Silicate rock (whole body, 62% of the body, 3.2 × 10¹³ t) |
| Saria C-1 | comet, comet | 5.27 AU, 0.97 | 4.6 | none | Water ice (whole body, 54% of the body, 2.6 × 10¹¹ t); Carbonaceous rock (whole body, 6.2% carbon, 2.2 × 10¹¹ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Saria I**: 0 yr: A core formed at 0.012 AU, 0.190 M⊕ of solids · 4.8 Myr: It migrated from 0.012 AU to 0.011 AU · 4.9 Myr: The star's tides rounded its orbit from e 0.037 to 0.000 · 10 Myr: Volcanoes became active · 42 Myr: Asteroids and comets brought water, 3.92e-6 M⊕ · 68 Myr: The last of the water escaped to space · 136 Myr: The last of the atmosphere was lost · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains
- **Saria II**: 1 yr: A core formed at 0.017 AU, 0.144 M⊕ of solids · 4.8 Myr: It migrated from 0.017 AU to 0.012 AU · 5.1 Myr: The star's tides rounded its orbit from e 0.007 to 0.000 · 10 Myr: Volcanoes became active · 68 Myr: The last of the water escaped to space · 92 Myr: Asteroids and comets brought water, 3.73e-6 M⊕ · 136 Myr: The last of the atmosphere was lost · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1 large impact, the largest crater 795 km
- **Saria III**: 4 yr: A core formed at 0.027 AU, 0.203 M⊕ of solids · 4.8 Myr: It migrated from 0.027 AU to 0.014 AU · 5.3 Myr: The star's tides rounded its orbit from e 0.037 to 0.000 · 10 Myr: Volcanoes became active · 22 Myr: Asteroids and comets brought water, 3.60e-6 M⊕ · 114 Myr: The last of the water escaped to space · 193 Myr: The last of the atmosphere was lost · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2 large impacts, the largest crater 510 km
- **Saria IV**: 16 yr: A core formed at 0.043 AU, 0.379 M⊕ of solids · 4.8 Myr: It migrated from 0.043 AU to 0.018 AU · 6.3 Myr: The star's tides rounded its orbit from e 0.037 to 0.000 · 10 Myr: Volcanoes became active · 53 Myr: Asteroids and comets brought water, 6.60e-6 M⊕ · 229 Myr: The last of the water escaped to space · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 460 Myr: The last of the atmosphere was lost · 1.6 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 254 km
- **Saria V**: 72 yr: A core formed at 0.071 AU, 0.268 M⊕ of solids · 4.8 Myr: It migrated from 0.071 AU to 0.023 AU · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 14 Myr: The star's tides rounded its orbit from e 0.053 to 0.000 · 38 Myr: Asteroids and comets brought water, 1.33e-5 M⊕ · 273 Myr: The last of the water escaped to space · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 460 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 549 km
- **Saria VI**: 334 yr: A core formed at 0.11 AU, 0.335 M⊕ of solids · 4.8 Myr: It migrated from 0.11 AU to 0.030 AU · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 55 Myr: Asteroids and comets brought water, 3.69e-6 M⊕ · 58 Myr: The star's tides rounded its orbit from e 0.042 to 0.000 · 229 Myr: The last of the water escaped to space · 325 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 775 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 1976 km
- **Saria VII**: 837 yr: A core formed at 0.19 AU, 1.35 M⊕ of solids · 4.8 Myr: It migrated from 0.19 AU to 0.042 AU · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 86 Myr: The star's tides rounded its orbit from e 0.031 to 0.000 · 193 Myr: The surface grew hot enough to melt into lava · 460 Myr: The lava surface cooled and set into rock · 922 Myr: The last of the water escaped to space · 1 large impact, the largest crater 149 km
- **Saria VIII**: 8.1 kyr: A core formed at 0.35 AU, 2.62 M⊕ of solids · 4.8 Myr: It migrated from 0.35 AU to 0.059 AU · 10 Myr: The surface ice melted into seas · 495 Myr: The star's tides rounded its orbit from e 0.063 to 0.003 · 2 large impacts, the largest crater 1387 km
- **Saria IX**: 22 kyr: A core formed at 0.71 AU, 4.48 M⊕ of solids · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 642 km
- Saria IX a: 96 Myr: An atmosphere gathered
- **Saria X**: 62 kyr: A core formed at 1.18 AU, 1.96 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice
- **Saria XI**: 311 kyr: A core formed at 1.79 AU, 4.29 M⊕ of solids · 10 Myr: An ocean formed under the ice
- **Saria XII**: 1.3 Myr: A core formed at 3.18 AU, 6.71 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 12 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 866 km
- **Saria XIII**: 12 Myr: A core formed at 7.01 AU, 18.0 M⊕ of solids · 12 Myr: It gathered gas into an ice giant of 19.9 M⊕
- Saria XIII a: 14 Myr: Volcanoes became active · 68 Myr: The volcanoes fell silent · 1.6 Gyr: Ice gathered in craters at the poles that never see the sun · 2 large impacts, the largest crater 516 km
- Saria XIII b: 1 large impact, the largest crater 321 km
- Saria XIII c: 14 Myr: An ocean formed under the ice · 386 Myr: The ocean under the ice froze solid
- Saria XIII d: 
- **Saria XIV**: 30 Myr: A core formed at 13.46 AU, 3.80 M⊕ of solids · 34 Myr: Volcanoes became active · 34 Myr: An ocean formed under the ice · 34 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 439 km

<a id="seed-830"></a>

## Charribe (`seed-830`)

Seed `seed-830` · generator 11 · age 6.42 Gyr · migration: None

Charribe is a G (yellow dwarf) star of 0.98 M☉, 6.42 Gyr old, with 10 planets (4 rocky, 1 sub-Neptune, 1 gas giant and 4 icy), 12 moons (5 large enough to have a world), 29 asteroids, 1 dwarf planet, 6 comets. The planets stayed about where they formed. Of note: surface water on Charribe IV; surface life on Charribe IV; oceans under ice on Charribe VII, Charribe VIII, Charribe IX, Charribe X and Charribe VII a; 0.1 bar or more of nitrogen on Charribe III, Charribe IV, Charribe VII, Charribe VIII and Charribe VII a; active volcanoes on Charribe I, Charribe III and Charribe IV; rings round Charribe V and Charribe VI.

### Star

|  |  |
| --- | --- |
| Type | G (yellow dwarf) |
| Phase | main sequence |
| Mass | 0.981 M☉ |
| Luminosity | 0.917 L☉ |
| Radius | 0.985 R☉ |
| Temperature | 5692 K |
| Age; main-sequence lifetime | 6.42 Gyr; 10.69 Gyr |
| Metallicity | 0.60 × Sun |
| Early heat (²⁶Al) | 0.83 × Sun |
| Element mix (× Sun) | phosphorus 0.62, sulfur 0.48, C/O 0.60, uranium and thorium 0.30 |
| Disk | 0.011 M☉, 0.050 AU to 45.4 AU, gas gone at 3 Myr |
| Ice lines | water 2.60 AU, ammonia 10.4 AU, carbon dioxide 11.7 AU, methane 83.4 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Charribe I** | rocky, locked | 0.20 AU | 0.099 | 4.9° | 32.4 d | 0.954 M⊕ | 6,216 | 5.66 | 562 K | 60% rock, 39% iron |
| **Charribe II** | rocky, locked | 0.32 AU | 0.069 | 3.0° | 65.6 d | 0.418 M⊕ | 5,052 | 4.62 | 444 K | 69% rock, 31% iron |
| **Charribe III** | rocky | 0.59 AU | 0.134 | 3.3° | 167 d | 1.26 M⊕ | 6,790 | 5.74 | 325 K | 67% rock, 33% iron |
| ↳ Charribe III a | impact moon | 23.3 Rp (157,983 km) | 0.004 | 1.6° | 6.36 d | 2.1 × 10²³ kg (0.0347 M⊕) | 2,436 | 3.43 |  | 93% rock, 7% iron |
| **Charribe IV** | rocky | 1.08 AU | 0.045 | 3.0° | 416 d | 1.36 M⊕ | 6,961 | 5.74 | 240 K | 69% rock, 31% iron |
| ↳ Charribe IV a | capture moon, small | 18.2 Rp (126,668 km) | 0.173 | 160.2° | 4.46 d | 1.1 × 10¹⁶ kg | 9.3 | 3.30 |  | 65% rock, 35% iron |
| **Charribe V** | sub-Neptune | 1.92 AU | 0.039 | 4.1° | 980 d | 2.75 M⊕ | 12,065 | 2.23 | 180 K | 60% rock, 39% iron; hydrogen envelope 0.86% of the mass |
| **Charribe VI** | gas giant | 3.99 AU | 0.043 | 3.1° | 8.04 yr | 186 M⊕ | 73,125 | 0.68 | 125 K | 94% gas, 4% water, 2% rock |
| ↳ Charribe VI a | disk moon | 5.69 Rp (415,864 km) | 0.007 | 0.9° | 2.27 d | 3.8 × 10²² kg (0.00636 M⊕) | 1,296 | 4.16 |  | 64% rock, 36% iron |
| ↳ Charribe VI b | disk moon | 10 Rp (732,161 km) | 0.006 | 0.3° | 5.29 d | 4.9 × 10²² kg (0.00828 M⊕) | 1,943 | 1.61 |  | 46% water, 37% rock, 16% iron |
| ↳ Charribe VI c | disk moon | 14.8 Rp (1,085,410 km) | 0.007 | 0.1° | 9.55 d | 2.6 × 10²² kg (0.00431 M⊕) | 1,662 | 1.34 |  | 62% water, 28% rock, 11% iron |
| ↳ Charribe VI d | capture moon, small | 41.4 Rp (3,027,178 km) | 0.269 | 162.1° | 44.5 d | 1.5 × 10¹⁸ kg | 69 | 1.10 |  | 60% water, 27% rock, 13% iron |
| ↳ Charribe VI e | capture moon, small | 57.3 Rp (4,187,055 km) | 0.133 | 58.3° | 72.4 d | 9.3 × 10¹⁵ kg | 13 | 1.04 |  | 65% water, 25% rock, 10% iron |
| ↳ Charribe VI f | capture moon, small | 112 Rp (8,159,965 km) | 0.454 | 165.7° | 197 d | 5.7 × 10¹⁸ kg | 108 | 1.09 |  | 60% water, 30% rock, 10% iron |
| ↳ Charribe VI g | capture moon, small | 123 Rp (9,022,993 km) | 0.256 | 52.4° | 229 d | 6.8 × 10¹⁵ kg | 12 | 1.03 |  | 65% water, 25% rock, 9% iron |
| **Charribe VII** | icy | 8.30 AU | 0.045 | 3.5° | 24.1 yr | 9.76 M⊕ | 15,049 | 4.08 | 87 K | 53% water, 33% rock, 14% iron |
| ↳ Charribe VII a | impact moon | 31.1 Rp (468,750 km) | 0.052 | 11.2° | 11.7 d | 1.2 × 10²⁴ kg (0.198 M⊕) | 5,958 | 1.33 |  | 60% water, 37% rock, 3% iron |
| **Charribe VIII** | icy | 12.5 AU | 0.038 | 2.4° | 44.8 yr | 8.89 M⊕ | 14,907 | 3.83 | 70 K | 49% water, 28% rock, 13% iron, 10% other ices |
| **Charribe IX** | icy | 20.4 AU | 0.060 | 4.5° | 93.2 yr | 1.45 M⊕ | 9,058 | 2.78 | 55 K | 47% water, 30% rock, 14% iron, 9% other ices |
| **Charribe X** | icy | 31.2 AU | 0.050 | 7.5° | 176 yr | 0.386 M⊕ | 6,378 | 2.12 | 45 K | 51% water, 24% rock, 15% iron, 10% other ices |
| ↳ Charribe X a | capture moon, small | 819 Rp (5,223,972 km) | 0.369 | 158.2° | 6.06 yr | 3.6 × 10¹⁸ kg | 92 | 1.09 |  | 51% water, 24% rock, 14% iron, 10% other ices |
| ↳ Charribe X b | capture moon, small | 1190 Rp (7,604,777 km) | 0.112 | 136.2° | 10.6 yr | 1.6 × 10¹⁸ kg | 71 | 1.03 |  | 56% water, 20% rock, 13% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Charribe I** | volcanic | renewed today | None | 595 K | none | none | yes | none | 0.43 × Earth’s, radioactive |  |  |
| **Charribe II** | cratered | about 1 billion years | None | 470 K | none | polar caps |  | none | 0.19 × Earth’s, radioactive |  |  |
| **Charribe III** | volcanic | renewed today | Carbon dioxide, 163 bar, with 1.2% nitrogen | 951 K | none | none | yes | none | 0.64 × Earth’s, radioactive |  |  |
| ↳ Charribe III a | cratered | about 4.5 billion years | None | 344 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| **Charribe IV** | ocean world | renewed today | Nitrogen, 2.64 bar, with 38% carbon dioxide and oxygen | 290 K | surface | none | yes | oxygen-making | 0.71 × Earth’s, radioactive |  |  |
| **Charribe V** | gaseous |  | Hydrogen (no surface) | 270 K at 1 bar | none | none |  | none | 1.24 × Earth’s, radioactive |  |  |
| **Charribe VI** | gaseous |  | Hydrogen (no surface) | 187 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Charribe VI a | cratered | about 5.9 billion years | None | 132 K | none | none |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Charribe VI b | old ice | about 5.6 billion years | None | 118 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Charribe VI c | old ice | about 6.2 billion years | None | 123 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side, dark trailing side |  |
| **Charribe VII** | icy | renewed today | Nitrogen, 2.36 bar | 85 K | under ice | global |  | none | 0.82 × Earth’s, radioactive | separated into rock and ice |  |
| ↳ Charribe VII a | old ice | about 1.6 billion years | Nitrogen, 0.459 bar, with 5% methane | 84 K | under ice | global |  | none | 0.06 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Charribe VIII** | icy | renewed today | Nitrogen, 0.530 bar, with 5% methane | 68 K | under ice | global |  | none | 0.65 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Charribe IX** | icy | renewed today | Nitrogen, 11.2 mbar | 52 K | under ice | global |  | none | 0.31 × Earth’s, radioactive | separated into rock and ice |  |
| **Charribe X** | icy | about 980 million years | Nitrogen, 0.12 mbar | 42 K | under ice | global |  | none | 0.07 × Earth’s, radioactive | separated into rock and ice, extreme seasons |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Charribe I** | A volcanic planet |  |  |
| **Charribe II** | A planet of cratered rock |  |  |
| **Charribe III** | A volcanic planet under 163 bar of carbon dioxide |  |  |
| ↳ Charribe III a | A large moon of cratered rock |  |  |
| **Charribe IV** | A volcanic planet under 2.64 bar of nitrogen, carbon dioxide and oxygen, with a global ocean |  |  |
| **Charribe V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 2.1 × 10¹⁰ kg, τ 0.00011 |
| **Charribe VI** | A gas giant |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 1.2 × 10¹³ kg, τ 0.00057 |
| ↳ Charribe VI a | A moon of cratered rock, dark on its trailing side |  |  |
| ↳ Charribe VI b | A moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Charribe VI c | A moon of old, dark ice, partly separated into rock and ice |  |  |
| **Charribe VII** | A large planet under 2.36 bar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| ↳ Charribe VII a | A large, hazy moon under 0.459 bar of nitrogen, with an ocean under old ice, methane rising from below now |  |  |
| **Charribe VIII** | A large, hazy planet under 0.530 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Charribe IX** | A planet under 11.2 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Charribe X** | A planet with an ocean under young ice, separated into rock and ice, with extreme seasons, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Charribe I** | Silicate rock (crust, 60% of the body, 1.5 × 10¹⁸ t); Lean sulfide ore (impact crater, 1% copper, 8.0 × 10¹⁰ t) |
| **Charribe II** | Water ice (polar craters, 14% of the body, 5.7 × 10¹¹ t); Silicate rock (crust, 69% of the body, 9.6 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.65% copper, 4.8 × 10¹⁴ t); Lean rare-earth ore (crust, 0.054% rare earths, 1.6 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 5.5 × 10¹⁴ t); Lean phosphate (crust, 1.4% phosphorus, 2.5 × 10¹⁵ t) |
| **Charribe III** | Carbon dioxide (air, 99% of the air, 8.6 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 1.0 × 10¹⁶ t); Silicate rock (crust, 67% of the body, 1.7 × 10¹⁸ t); Lean sulfide ore (impact crater, 1.3% copper, 6.4 × 10¹⁰ t) |
| ↳ Charribe III a | Water ice (polar craters, 29% of the body, 6.8 × 10¹⁰ t); Silicate rock (crust, 93% of the body, 2.2 × 10¹⁷ t); **Rich light-metal ore (lava plains, 13% light metals, 3.4 × 10¹⁴ t)**; Lean light-metal ore (crust, 6.1% light metals, 3.3 × 10¹⁴ t); Lean rare-earth ore (crust, 0.062% rare earths, 3.9 × 10¹⁴ t); Lean uranium ore (crust, 0.001% uranium, 6.6 × 10¹⁴ t) |
| **Charribe IV** | Carbon dioxide (air, 39% of the air, 5.5 × 10¹⁵ t); Nitrogen (air, 61% of the air, 8.8 × 10¹⁵ t) |
| ↳ Charribe IV a | Silicate rock (whole body, 65% of the body, 7.2 × 10¹² t); Lean iron-nickel (whole body, 8% metal, 1.1 × 10¹³ t) |
| ↳ Charribe VI a | Silicate rock (crust, 64% of the body, 6.3 × 10¹⁶ t); Lean phosphate (crust, 1.3% phosphorus, 5.1 × 10¹³ t) |
| ↳ Charribe VI b | Water ice (surface ice, 46% of the body, 2.0 × 10¹⁶ t) |
| ↳ Charribe VI c | Water ice (surface ice, 62% of the body, 2.0 × 10¹⁶ t) |
| ↳ Charribe VI d | Water ice (whole body, 60% of the body, 9.0 × 10¹⁴ t); Carbonaceous rock (whole body, 3.5% carbon, 6.0 × 10¹⁴ t); Salts (whole body, 17% of the body, 3.0 × 10¹³ t) |
| ↳ Charribe VI e | Water ice (whole body, 64% of the body, 6.0 × 10¹² t); Carbonaceous rock (whole body, 4.1% carbon, 3.3 × 10¹² t); Salts (whole body, 17% of the body, 1.9 × 10¹¹ t) |
| ↳ Charribe VI f | Water ice (whole body, 60% of the body, 3.4 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 2.3 × 10¹⁵ t); Salts (whole body, 20% of the body, 1.1 × 10¹⁴ t) |
| ↳ Charribe VI g | Water ice (whole body, 65% of the body, 4.5 × 10¹² t); Carbonaceous rock (whole body, 3.8% carbon, 2.4 × 10¹² t); Salts (whole body, 15% of the body, 1.4 × 10¹¹ t) |
| **Charribe VII** | Water ice (surface ice, 53% of the body, 1.4 × 10¹⁸ t); Methane (surface ice, 0.1% of the body, 2.6 × 10¹⁵ t); Nitrogen (air, 100% of the air, 3.9 × 10¹⁶ t); Salts (ocean under ice, 6.2% of the body, 2.8 × 10¹⁹ t) |
| ↳ Charribe VII a | Water ice (surface ice, 60% of the body, 2.5 × 10¹⁷ t); Methane (air, 5% of the air, 4.6 × 10¹⁴ t); Nitrogen (air, 95% of the air, 8.8 × 10¹⁵ t) |
| **Charribe VIII** | Water ice (surface ice, 57% of the body, 1.5 × 10¹⁸ t); Carbon dioxide (surface ice, 1.4% of the body, 3.5 × 10¹⁶ t); Methane (surface ice, 0.1% of the body, 2.6 × 10¹⁵ t); Methane (air, 5% of the air, 4.6 × 10¹⁴ t); Lean ammonia (surface ice, 0.6% of the ice, 1.5 × 10¹⁸ t); Nitrogen (air, 95% of the air, 8.8 × 10¹⁵ t) |
| **Charribe IX** | Water ice (surface ice, 53% of the body, 5.1 × 10¹⁷ t); Carbon dioxide (surface ice, 2.8% of the body, 2.7 × 10¹⁶ t); Lean ammonia (surface ice, 0.73% of the ice, 5.4 × 10¹⁷ t) |
| **Charribe X** | Water ice (surface ice, 59% of the body, 2.8 × 10¹⁷ t); Carbon dioxide (surface ice, 1.2% of the body, 5.5 × 10¹⁵ t); Lean ammonia (surface ice, 1% of the ice, 2.9 × 10¹⁷ t) |
| ↳ Charribe X a | Water ice (whole body, 58% of the body, 2.1 × 10¹⁵ t); Carbon dioxide (whole body, 2.3% of the body, 8.2 × 10¹³ t); Lean ammonia (whole body, 1.2% of the ice, 2.2 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 1.4 × 10¹⁵ t) |
| ↳ Charribe X b | Water ice (whole body, 62% of the body, 9.6 × 10¹⁴ t); Carbon dioxide (whole body, 4.5% of the body, 7.0 × 10¹³ t); Lean ammonia (whole body, 0.82% of the ice, 1.0 × 10¹⁵ t); Carbonaceous rock (whole body, 1.9% carbon, 5.1 × 10¹⁴ t); Salts (whole body, 39% of the body, 3.1 × 10¹³ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 33.92 to 45.41 AU | kuiper | 0.24 M⊕ | 1.1 billion / 14 million / 11,000 | 495 km | 95% icy, 5% metal | 0.10, 5.2° |

Named small bodies: 29 asteroids, 1 dwarf planet, 6 comets (outer belt: dwarf planet 1, outer belt: asteroid 29, comet: comet 6); 6 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Charribe A-1 | dwarf planet, outer belt | 41.7 AU, 0.13 | 495 | partial | Water ice (whole body, 58% of the body, 3.8 × 10¹⁷ t); Carbon dioxide (whole body, 6.2% of the body, 4.2 × 10¹⁶ t); Lean ammonia (whole body, 0.81% of the ice, 4.3 × 10¹⁷ t); Carbonaceous rock (whole body, 1.6% carbon, 2.3 × 10¹⁷ t) |
| Charribe A-2 | asteroid, outer belt | 44.9 AU, 0.06 | 372 | none | Water ice (whole body, 59% of the body, 1.6 × 10¹⁷ t); Carbon dioxide (whole body, 8% of the body, 2.2 × 10¹⁶ t); Lean ammonia (whole body, 1.3% of the ice, 1.9 × 10¹⁷ t); Carbonaceous rock (whole body, 4.9% carbon, 8.7 × 10¹⁶ t) |
| Charribe A-3 | asteroid, outer belt | 42.5 AU, 0.02 | 173 | partial | Water ice (whole body, 58% of the body, 1.7 × 10¹⁶ t); Carbon dioxide (whole body, 2.1% of the body, 6.2 × 10¹⁴ t); Lean ammonia (whole body, 0.63% of the ice, 1.8 × 10¹⁶ t); Carbonaceous rock (whole body, 2.5% carbon, 1.2 × 10¹⁶ t) |
| Charribe A-4 | asteroid, outer belt | 43.9 AU, 0.09 | 141 | none | Water ice (whole body, 62% of the body, 9.3 × 10¹⁵ t); Carbon dioxide (whole body, 4.3% of the body, 6.5 × 10¹⁴ t); Lean ammonia (whole body, 0.89% of the ice, 1.0 × 10¹⁶ t); Carbonaceous rock (whole body, 1.5% carbon, 4.9 × 10¹⁵ t) |
| Charribe A-5 | asteroid, outer belt | 38.4 AU, 0.06 | 89 | partial | Water ice (whole body, 56% of the body, 1.8 × 10¹⁵ t); Carbon dioxide (whole body, 6.4% of the body, 2.0 × 10¹⁴ t); Lean ammonia (whole body, 0.83% of the ice, 2.0 × 10¹⁵ t); Carbonaceous rock (whole body, 1.2% carbon, 1.1 × 10¹⁵ t); Salts (whole body, 11% of the body, 6.3 × 10¹³ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Charribe I**: 76 yr: A core formed at 0.20 AU, 0.954 M⊕ of solids · 10 Myr: Volcanoes became active · 16 Myr: Asteroids and comets brought water, 0.00201 M⊕ · 354 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 553 Myr: The last of the water escaped to space · 1.7 Gyr: The last of the atmosphere was lost · 6.4 Gyr: The star's tides rounded its orbit from e 0.100 to 0.099 · 2 large impacts, the largest crater 1598 km
- **Charribe II**: 752 yr: A core formed at 0.32 AU, 0.418 M⊕ of solids · 10 Myr: Volcanoes became active · 46 Myr: Asteroids and comets brought water, 4.21e-5 M⊕ · 354 Myr: The last of the water escaped to space · 354 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: The last of the atmosphere was lost · 6.4 Gyr: The volcanoes fell silent · 6.4 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 1696 km
- **Charribe III**: 2.9 kyr: A core formed at 0.59 AU, 1.26 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 50 Myr: Asteroids and comets brought water, 4.11e-4 M⊕ · 354 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 442 Myr: The last of the water escaped to space · 3 large impacts, the largest crater 461 km
- Charribe III a: 116 Myr: Volcanoes became active · 116 Myr: The oceans boiled in a runaway greenhouse · 442 Myr: The last of the water escaped to space · 442 Myr: The last of the atmosphere was lost · 442 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.1 Gyr: The volcanoes fell silent · 6.4 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 1957 km
- **Charribe IV**: 60 kyr: A core formed at 1.08 AU, 1.36 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 29 Myr: Asteroids and comets brought water, 0.00395 M⊕ · 60 Myr: Plate tectonics began · 354 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: Simple life began in the seas · 1.1 Gyr: The long-lived seas became oxidising · 3.3 Gyr: Life began to make oxygen
- **Charribe V**: 211 kyr: A core formed at 1.92 AU, 2.73 M⊕ of solids · 16 Myr: Asteroids and comets brought water, 0.00747 M⊕
- **Charribe VI**: 595 kyr: A core formed at 3.99 AU, 11.7 M⊕ of solids · 595 kyr: It gathered gas into a gas giant of 186 M⊕
- Charribe VI a: 10 Myr: Volcanoes became active · 12 Myr: An atmosphere gathered · 30 Myr: The last of the atmosphere was lost · 553 Myr: The volcanoes fell silent
- Charribe VI b: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 74 Myr: The last of the atmosphere was lost · 5.1 Gyr: The ocean under the ice froze solid · 3 large impacts, the largest crater 660 km
- Charribe VI c: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 38 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 4.1 Gyr: The ocean under the ice froze solid · 4.1 Gyr: Life under the ice died out as its ocean froze · 3 large impacts, the largest crater 1040 km
- **Charribe VII**: 5.5 Myr: A core formed at 8.30 AU, 9.76 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 582 km
- Charribe VII a: 116 Myr: Volcanoes became active · 116 Myr: An ocean formed under the ice · 2.1 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 450 km
- **Charribe VIII**: 10 Myr: A core formed at 12.54 AU, 8.89 M⊕ of solids · 12 Myr: Volcanoes became active · 12 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 184 km
- **Charribe IX**: 30 Myr: A core formed at 20.43 AU, 1.45 M⊕ of solids · 30 Myr: Volcanoes became active · 30 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 807 km
- **Charribe X**: 30 Myr: A core formed at 31.15 AU, 0.386 M⊕ of solids · 30 Myr: Volcanoes became active · 30 Myr: An ocean formed under the ice · 2.6 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1910 km

<a id="seed-957"></a>

## Fadarrir (`seed-957`)

Seed `seed-957` · generator 11 · age 10.22 Gyr · migration: Grand tack (Fadarrir lost V)

Fadarrir is a G (red giant) star of 0.83 M☉ that has left the main sequence, 10.22 Gyr old, with 4 planets (1 gas giant and 3 ice giants), 19 moons (16 large enough to have a world), 4 asteroids. A giant moved inward, then out again, and thinned the inner system. Of note: resonant chains of moons round Fadarrir II and Fadarrir III; rings round Fadarrir I, Fadarrir II, Fadarrir III and Fadarrir IV; 15 bodies swallowed by the star.

### Star

|  |  |
| --- | --- |
| Type | G (red giant) |
| Phase | red giant, left the main sequence 1.1 Gyr ago |
| Mass | 0.829 M☉ (1.026 on the main sequence) |
| Luminosity | 1930 L☉ (1.12 on the main sequence) |
| Radius | 147 R☉ (1.01 on the main sequence) |
| Temperature | 3153 K (5900 K on the main sequence) |
| Age; main-sequence lifetime | 10.22 Gyr; 9.13 Gyr |
| Metallicity | 1.64 × Sun |
| Early heat (²⁶Al) | 2.45 × Sun |
| Element mix (× Sun) | phosphorus 2.14, sulfur 1.33, C/O 1.50, uranium and thorium 2.05 |
| Disk | 0.017 M☉, 0.066 AU to 49.9 AU, gas gone at 1.1 Myr |
| Ice lines | water 2.88 AU, ammonia 11.5 AU, carbon dioxide 13.0 AU, methane 92.4 AU |

- The star is past its prime and has swollen into a red giant.
- It swallowed 5 planets, 4 moons and 6 small bodies.

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Fadarrir I** | gas giant | 5.57 AU | 0.175 | 5.1° | 14.4 yr | 271 M⊕ | 71,916 | 1.04 | 718 K | 91% gas, 5% water, 2% rock, 1% iron |
| ↳ Fadarrir I a | disk moon | 5 Rp (359,855 km) | 0.008 | 0.5° | 1.51 d | 5.8 × 10²² kg (0.00964 M⊕) | 1,519 | 3.92 |  | 72% rock, 28% iron |
| ↳ Fadarrir I b | disk moon | 9.21 Rp (662,560 km) | 0.004 | 0.7° | 3.77 d | 2.6 × 10²² kg (0.0043 M⊕) | 1,150 | 4.03 |  | 69% rock, 31% iron |
| ↳ Fadarrir I c | disk moon | 21.7 Rp (1,559,295 km) | 0.005 | 0.6° | 13.6 d | 1.3 × 10²² kg (0.00217 M⊕) | 916 | 4.02 |  | 69% rock, 31% iron |
| ↳ Fadarrir I d | disk moon | 31.7 Rp (2,278,926 km) | 0.010 | 0.5° | 24.1 d | 8.3 × 10²¹ kg (0.00139 M⊕) | 780 | 4.17 |  | 64% rock, 36% iron |
| ↳ Fadarrir I e | capture moon, small | 94.5 Rp (6,799,578 km) | 0.181 | 130.1° | 124 d | 6.5 × 10¹⁴ kg | 5.2 | 1.10 |  | 59% water, 30% rock, 12% iron |
| ↳ Fadarrir I f | capture moon, small | 157 Rp (11,278,449 km) | 0.195 | 28.6° | 265 d | 4.9 × 10¹⁵ kg | 10 | 1.17 |  | 55% water, 28% rock, 17% iron |
| **Fadarrir II** | ice giant | 16.9 AU | 0.058 | 3.7° | 76 yr | 28.9 M⊕ | 33,611 | 1.08 | 412 K | 41% water, 24% rock, 14% iron, 13% gas, 8% other ices |
| ↳ Fadarrir II a | disk moon | 7.16 Rp (240,630 km) | 0.002 | 0.3° | 2.53 d | 3.4 × 10²¹ kg | 591 | 3.90 |  | 73% rock, 27% iron |
| ↳ Fadarrir II b | disk moon | 11.4 Rp (381,978 km) | 0.001 | 0.5° | 5.06 d | 2.8 × 10²¹ kg | 544 | 4.15 |  | 64% rock, 36% iron |
| ↳ Fadarrir II c | disk moon | 20.7 Rp (696,767 km) | 0.008 | 0.5° | 12.5 d | 2.6 × 10²¹ kg | 545 | 3.89 |  | 74% rock, 26% iron |
| ↳ Fadarrir II d | disk moon | 32.4 Rp (1,087,759 km) | 0.010 | 0.3° | 24.3 d | 9.9 × 10²⁰ kg | 393 | 3.90 |  | 73% rock, 27% iron |
| **Fadarrir III** | ice giant | 27.0 AU | 0.089 | 5.9° | 154 yr | 29.4 M⊕ | 33,590 | 1.11 | 326 K | 51% water, 21% rock, 10% other ices, 9% gas, 8% iron |
| ↳ Fadarrir III a | disk moon | 6.63 Rp (222,825 km) | 0.002 | 0.2° | 2.23 d | 1.4 × 10²¹ kg | 434 | 4.11 |  | 66% rock, 34% iron |
| ↳ Fadarrir III b | disk moon | 10.5 Rp (353,715 km) | 0.006 | 0.5° | 4.47 d | 2.5 × 10²¹ kg | 524 | 4.18 |  | 63% rock, 37% iron |
| ↳ Fadarrir III c | disk moon | 16.7 Rp (561,485 km) | 0.008 | 0.4° | 8.93 d | 8.0 × 10²⁰ kg | 362 | 4.01 |  | 69% rock, 31% iron |
| ↳ Fadarrir III d | disk moon | 24.2 Rp (813,948 km) | 0.007 | 0.3° | 15.6 d | 1.3 × 10²¹ kg | 413 | 4.29 |  | 60% rock, 40% iron |
| ↳ Fadarrir III e | capture moon, small | 490 Rp (16,474,286 km) | 0.301 | 54.9° | 3.89 yr | 2.6 × 10¹⁷ kg | 38 | 1.13 |  | 48% water, 32% rock, 11% iron, 10% other ices |
| **Fadarrir IV** | ice giant | 50.5 AU | 0.148 | 3.0° | 394 yr | 16.3 M⊕ | 23,962 | 1.69 | 238 K | 47% water, 20% rock, 15% gas, 9% other ices, 8% iron |
| ↳ Fadarrir IV a | disk moon | 7.54 Rp (180,610 km) | 0.001 | 0.5° | 2.19 d | 1.3 × 10²¹ kg | 420 | 4.09 |  | 67% rock, 33% iron |
| ↳ Fadarrir IV b | disk moon | 13.4 Rp (321,523 km) | 0.007 | 0.0° | 5.21 d | 7.5 × 10²⁰ kg | 348 | 4.24 |  | 62% rock, 38% iron |
| ↳ Fadarrir IV c | disk moon | 19.6 Rp (469,346 km) | 0.001 | 0.3° | 9.18 d | 5.8 × 10²⁰ kg | 320 | 4.25 |  | 61% rock, 39% iron |
| ↳ Fadarrir IV d | disk moon | 29.7 Rp (712,371 km) | 0.010 | 1.0° | 17.2 d | 1.1 × 10²¹ kg | 412 | 3.91 |  | 73% rock, 27% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Fadarrir I** | gaseous |  | Hydrogen (no surface) | 1078 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Fadarrir I a | cratered | about 9.5 billion years | None | 761 K | none | none |  | none | Under 0.01 × Earth’s | dark trailing side |  |
| ↳ Fadarrir I b | cratered | about 9.4 billion years | None | 687 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side, stripped of ice |  |
| ↳ Fadarrir I c | cratered | about 9.9 billion years | None | 687 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| ↳ Fadarrir I d | cratered | about 10 billion years | None | 720 K | none | none |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side, stripped of ice |  |
| **Fadarrir II** | gaseous |  | Hydrogen (no surface) | 617 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Fadarrir II a | cratered | about 10 billion years | None | 387 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, stripped of ice |  |
| ↳ Fadarrir II b | cratered | about 10 billion years | None | 387 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, separated into rock and ice, stripped of ice |  |
| ↳ Fadarrir II c | cratered | about 10 billion years | None | 387 K | none | none |  | none | Under 0.01 × Earth’s | separated into rock and ice, stripped of ice |  |
| ↳ Fadarrir II d | cratered | about 10 billion years | None | 387 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| **Fadarrir III** | gaseous |  | Hydrogen (no surface) | 488 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Fadarrir III a | cratered | about 10 billion years | None | 331 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, never separated, stripped of ice |  |
| ↳ Fadarrir III b | cratered | about 9.6 billion years | None | 307 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, stripped of ice |  |
| ↳ Fadarrir III c | cratered | about 10 billion years | None | 331 K | none | none |  | none | Under 0.01 × Earth’s | resonant chain, never separated, stripped of ice |  |
| ↳ Fadarrir III d | cratered | about 10 billion years | None | 342 K | none | none |  | none | Under 0.01 × Earth’s | never separated, dark leading side, stripped of ice |  |
| **Fadarrir IV** | gaseous |  | Hydrogen (no surface) | 358 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Fadarrir IV a | cratered | about 10 billion years | None | 243 K | none | none |  | none | Under 0.01 × Earth’s | never separated, stripped of ice |  |
| ↳ Fadarrir IV b | cratered | about 9.7 billion years | None | 224 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| ↳ Fadarrir IV c | cratered | about 10 billion years | None | 224 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |
| ↳ Fadarrir IV d | cratered | about 10 billion years | None | 224 K | none | none |  | none | Under 0.01 × Earth’s | partly separated, stripped of ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Fadarrir I** | A gas giant |  | Faint rock rings, 1.3 to 1.8 planet radii, origin: a torn moon, 9.9 × 10¹⁰ kg, τ 0.000032 |
| ↳ Fadarrir I a | A moon of cratered rock, dark on its trailing side |  |  |
| ↳ Fadarrir I b | A moon of cratered rock, stripped of most of its ice, dark on its trailing side |  |  |
| ↳ Fadarrir I c | A moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| ↳ Fadarrir I d | A small moon of cratered rock, stripped of most of its ice, dark on its leading side |  |  |
| **Fadarrir II** | An ice giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 3.5 × 10¹⁰ kg, τ 0.000003 |
| ↳ Fadarrir II a | A small moon of cratered rock in a resonant chain, stripped of most of its ice | innermost, forced e 0.0017 |  |
| ↳ Fadarrir II b | A small moon of cratered rock in a resonant chain, stripped of most of its ice | 2 : 1 with the moon inside, forced e 0.0011 |  |
| ↳ Fadarrir II c | A small moon of cratered rock, stripped of most of its ice, separated into rock and ice |  |  |
| ↳ Fadarrir II d | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| **Fadarrir III** | An ice giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 1.3 × 10¹¹ kg, τ 0.000081 |
| ↳ Fadarrir III a | A small moon of cratered rock in a resonant chain, stripped of most of its ice | innermost, forced e 0.0023 |  |
| ↳ Fadarrir III b | A small moon of cratered rock in a resonant chain, stripped of most of its ice | 2 : 1 with the moon inside, forced e 0.0060 |  |
| ↳ Fadarrir III c | A small moon of cratered rock in a resonant chain, stripped of most of its ice | 2 : 1 with the moon inside, forced e 0.0081 |  |
| ↳ Fadarrir III d | A small moon of cratered rock, stripped of most of its ice, dark on its leading side |  |  |
| **Fadarrir IV** | An ice giant |  | Faint rock rings, 1.5 to 2.2 planet radii, origin: a torn moon, 8.5 × 10¹¹ kg, τ 0.00032 |
| ↳ Fadarrir IV a | A small moon of cratered rock, stripped of most of its ice, never separated into rock and ice |  |  |
| ↳ Fadarrir IV b | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| ↳ Fadarrir IV c | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |
| ↳ Fadarrir IV d | A small moon of cratered rock, stripped of most of its ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| ↳ Fadarrir I a | Silicate rock (crust, 72% of the body, 8.7 × 10¹⁶ t); **Rich light-metal ore (lava plains, 12% light metals, 2.3 × 10¹⁴ t)**; Lean light-metal ore (crust, 4.7% light metals, 2.0 × 10¹⁴ t); Lean rare-earth ore (crust, 0.073% rare earths, 2.3 × 10¹⁴ t); Lean uranium ore (crust, 0.0091% uranium, 6.2 × 10¹³ t); Lean phosphate (crust, 5% phosphorus, 7.3 × 10¹³ t) |
| ↳ Fadarrir I b | Silicate rock (crust, 69% of the body, 5.0 × 10¹⁶ t) |
| ↳ Fadarrir I c | Silicate rock (crust, 69% of the body, 3.2 × 10¹⁶ t); Lean sulfide ore (impact crater, 0.42% copper, 9.8 × 10¹¹ t) |
| ↳ Fadarrir I d | Silicate rock (crust, 64% of the body, 2.3 × 10¹⁶ t); Lean sulfide ore (impact crater, 0.85% copper, 7.4 × 10¹¹ t) |
| ↳ Fadarrir I e | Carbonaceous rock (whole body, 3.9% carbon, 2.7 × 10¹¹ t); Salts (whole body, 5.1% of the body, 1.3 × 10¹⁰ t) |
| ↳ Fadarrir I f | Carbonaceous rock (whole body, 8% carbon, 2.2 × 10¹² t); Salts (whole body, 24% of the body, 9.7 × 10¹⁰ t) |
| ↳ Fadarrir II a | Silicate rock (crust, 73% of the body, 1.3 × 10¹⁶ t) |
| ↳ Fadarrir II b | Silicate rock (crust, 64% of the body, 1.1 × 10¹⁶ t) |
| ↳ Fadarrir II c | Silicate rock (crust, 74% of the body, 1.1 × 10¹⁶ t) |
| ↳ Fadarrir II d | Silicate rock (crust, 73% of the body, 5.8 × 10¹⁵ t) |
| ↳ Fadarrir III a | Silicate rock (crust, 66% of the body, 7.1 × 10¹⁵ t) |
| ↳ Fadarrir III b | Silicate rock (crust, 63% of the body, 1.0 × 10¹⁶ t) |
| ↳ Fadarrir III c | Silicate rock (crust, 69% of the body, 4.9 × 10¹⁵ t) |
| ↳ Fadarrir III d | Silicate rock (crust, 60% of the body, 6.4 × 10¹⁵ t) |
| ↳ Fadarrir III e | Carbonaceous rock (whole body, 6.1% carbon, 1.1 × 10¹⁴ t); Salts (whole body, 31% of the body, 5.2 × 10¹² t) |
| ↳ Fadarrir IV a | Silicate rock (crust, 67% of the body, 6.6 × 10¹⁵ t) |
| ↳ Fadarrir IV b | Silicate rock (crust, 62% of the body, 4.6 × 10¹⁵ t) |
| ↳ Fadarrir IV c | Silicate rock (crust, 61% of the body, 3.9 × 10¹⁵ t); **Rich sulfide ore (impact crater, 3.2% copper, 8.8 × 10¹⁰ t)**; Lean sulfide ore (impact crater, 0.73% copper, 7.2 × 10¹¹ t) |
| ↳ Fadarrir IV d | Silicate rock (crust, 73% of the body, 6.4 × 10¹⁵ t) |

### Belts and small bodies

No belts.

Named small bodies: 4 asteroids (comet: asteroid 4); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Fadarrir C-1 | asteroid, comet | 37.7 AU, 0.91 | 4.6 | none | Carbonaceous rock (whole body, 8% carbon, 7.0 × 10¹¹ t) |
| Fadarrir C-2 | asteroid, comet | 69.9 AU, 0.94 | 1.3 | none | Carbonaceous rock (whole body, 8% carbon, 1.9 × 10¹⁰ t) |
| Fadarrir C-3 | asteroid, comet | 40.6 AU, 0.92 | 0.93 | none | Carbonaceous rock (whole body, 5.8% carbon, 6.8 × 10⁹ t) |
| Fadarrir C-4 | asteroid, comet | 82.0 AU, 0.97 | 0.83 | none | Carbonaceous rock (whole body, 4.8% carbon, 4.6 × 10⁹ t) |

Swallowed by the star: Fadarrir lost I (planet, 0.11 AU, 136 Myr ago); Fadarrir lost II (planet, 0.15 AU, 0 yr ago); Fadarrir lost III (planet, 0.24 AU, 0 yr ago); Fadarrir lost IV (planet, 0.47 AU, 0 yr ago); Fadarrir lost V (planet, 1.47 AU, 0 yr ago); Fadarrir lost V a (moon, 1.47 AU, 0 yr ago); Fadarrir lost V b (moon, 1.47 AU, 0 yr ago); Fadarrir lost V c (moon, 1.47 AU, 0 yr ago); Fadarrir lost V d (moon, 1.47 AU, 0 yr ago); Fadarrir lost A-1 (small-body, 2.22 AU, 0 yr ago); Fadarrir lost A-2 (small-body, 1.95 AU, 0 yr ago); Fadarrir lost A-3 (small-body, 1.36 AU, 0 yr ago); Fadarrir lost A-4 (small-body, 2.27 AU, 0 yr ago); Fadarrir lost C-1 (small-body, 29.4 AU, 0 yr ago); Fadarrir lost C-2 (small-body, 37.6 AU, 0 yr ago).

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Fadarrir I**: 191 kyr: A core formed at 4.50 AU, 23.9 M⊕ of solids · 191 kyr: It gathered gas into a gas giant of 271 M⊕ · 1.1 Myr: A moving giant stirred its orbit to e 0.175, i 5.1° · 2.0 Myr: A moon that came too close was torn apart into rings · 7.2 Gyr: Its rings grew too warm to keep their ice · 10 Gyr: The swelling star's light on it grew from 0.0564 to 63.1 times Earth's, and it warmed from 186 K to 1078 K; as the star lost mass, its orbit widened from 4.50 AU to 5.57 AU
- Fadarrir I a: 10 Myr: Volcanoes became active · 10 Myr: The last of the atmosphere was lost · 13 Myr: An atmosphere gathered · 20 Myr: The last of the atmosphere was lost · 340 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 870 Myr: The volcanoes fell silent · 10 Gyr: The swelling star's light on it grew from 0.0564 to 63.1 times Earth's, and it warmed from 131 K to 761 K · 1 large impact, the largest crater 149 km
- Fadarrir I b: 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 26 Myr: The last of the atmosphere was lost · 5.7 Gyr: The ocean under the ice froze solid · 10 Gyr: An ocean formed under the ice · 10 Gyr: An atmosphere gathered · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The last of the atmosphere was lost · 10 Gyr: The swelling star's light on it grew from 0.0564 to 63.1 times Earth's, and it warmed from 117 K to 687 K · 3 large impacts, the largest crater 1414 km
- Fadarrir I c: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 52 Myr: The last of the atmosphere was lost · 4.5 Gyr: The ocean under the ice froze solid · 10 Gyr: An ocean formed under the ice · 10 Gyr: An atmosphere gathered · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The last of the atmosphere was lost · 10 Gyr: The swelling star's light on it grew from 0.0564 to 63.1 times Earth's, and it warmed from 117 K to 687 K · 3 large impacts, the largest crater 607 km
- Fadarrir I d: 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 41 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 3.6 Gyr: The ocean under the ice froze solid · 3.6 Gyr: Life under the ice died out as its ocean froze · 10 Gyr: An ocean formed under the ice · 10 Gyr: An atmosphere gathered · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The last of the atmosphere was lost · … and 1 more · 1 large impact, the largest crater 567 km
- **Fadarrir II**: 2.3 Myr: A core formed at 13.61 AU, 25.1 M⊕ of solids · 2.3 Myr: It gathered gas into an ice giant of 28.9 M⊕ · 2.3 Myr: A moving giant stirred its orbit to e 0.123, i 3.7° · 10 Gyr: The swelling star's light on it grew from 0.00608 to 6.80 times Earth's, and it warmed from 107 K to 617 K; as the star lost mass, its orbit widened from 13.61 AU to 16.86 AU
- Fadarrir II a: 10 Myr: An ocean formed under the ice · 13 Myr: An atmosphere gathered · 16 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 2.8 Gyr: The ocean under the ice froze solid · 2.8 Gyr: Life under the ice died out as its ocean froze · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00608 to 6.80 times Earth's, and it warmed from 67 K to 387 K · 1 large impact, the largest crater 226 km
- Fadarrir II b: 10 Myr: An ocean formed under the ice · 41 Myr: An atmosphere gathered · 52 Myr: The last of the atmosphere was lost · 1.1 Gyr: Life began in the ocean under the ice · 2.8 Gyr: The ocean under the ice froze solid · 2.8 Gyr: Life under the ice died out as its ocean froze · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00608 to 6.80 times Earth's, and it warmed from 67 K to 387 K · 2 large impacts, the largest crater 285 km
- Fadarrir II c: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 2.8 Gyr: The ocean under the ice froze solid · 2.8 Gyr: Life under the ice died out as its ocean froze · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00608 to 6.80 times Earth's, and it warmed from 67 K to 387 K · 2 large impacts, the largest crater 1074 km
- Fadarrir II d: 10 Myr: An ocean formed under the ice · 544 Myr: The ocean under the ice froze solid · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00608 to 6.80 times Earth's, and it warmed from 67 K to 387 K · 2 large impacts, the largest crater 608 km
- **Fadarrir III**: 4.6 Myr: A core formed at 21.78 AU, 26.7 M⊕ of solids · 4.6 Myr: It gathered gas into an ice giant of 29.4 M⊕ · 4.6 Myr: A moving giant stirred its orbit to e 0.187, i 5.9° · 10 Gyr: The swelling star's light on it grew from 0.00238 to 2.66 times Earth's, and it warmed from 84 K to 488 K; as the star lost mass, its orbit widened from 21.78 AU to 26.97 AU
- Fadarrir III a: 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00238 to 2.66 times Earth's, and it warmed from 57 K to 331 K · 3 large impacts, the largest crater 202 km
- Fadarrir III b: 13 Myr: An atmosphere gathered · 16 Myr: The last of the atmosphere was lost · 870 Myr: Some of its rock sank through its melted ice · 870 Myr: An ocean formed under the ice · 1.4 Gyr: The ocean under the ice froze solid · 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00238 to 2.66 times Earth's, and it warmed from 53 K to 307 K · 3 large impacts, the largest crater 625 km
- Fadarrir III c: 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00238 to 2.66 times Earth's, and it warmed from 57 K to 331 K · 1 large impact, the largest crater 228 km
- Fadarrir III d: 10 Gyr: With too little air for liquid water, the ice turned straight to vapour · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.00238 to 2.66 times Earth's, and it warmed from 59 K to 342 K
- **Fadarrir IV**: 26 Myr: A core formed at 40.76 AU, 13.8 M⊕ of solids · 26 Myr: It gathered gas into an ice giant of 16.3 M⊕ · 26 Myr: A moving giant stirred its orbit to e 0.148, i 3.0° · 442 Myr: A moon that came too close was torn apart into rings · 10 Gyr: The swelling star's light on it grew from 0.000684 to 0.766 times Earth's, and it warmed from 62 K to 358 K; as the star lost mass, its orbit widened from 40.76 AU to 50.47 AU · 10 Gyr: Its rings grew too warm to keep their ice
- Fadarrir IV a: 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.000684 to 0.766 times Earth's, and it warmed from 42 K to 243 K
- Fadarrir IV b: 32 Myr: An ocean formed under the ice · 430 Myr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.000684 to 0.766 times Earth's, and it warmed from 39 K to 224 K · 2 large impacts, the largest crater 696 km
- Fadarrir IV c: 133 Myr: Some of its rock sank through its melted ice · 133 Myr: An ocean formed under the ice · 340 Myr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.000684 to 0.766 times Earth's, and it warmed from 39 K to 224 K · 3 large impacts, the largest crater 504 km
- Fadarrir IV d: 32 Myr: An ocean formed under the ice · 688 Myr: The ocean under the ice froze solid · 10 Gyr: The last of its ice turned to vapour and escaped to space, leaving bare rock · 10 Gyr: The swelling star's light on it grew from 0.000684 to 0.766 times Earth's, and it warmed from 39 K to 224 K · 3 large impacts, the largest crater 698 km

<a id="16c-10"></a>

## Teindora (`16c-10`)

Seed `16c-10` · generator 11 · age 3.04 Gyr · migration: Compact chain

Teindora is an M (red dwarf) star of 0.56 M☉, 3.04 Gyr old, with 8 planets (4 rocky and 4 icy), no moons, 30 asteroids, 1 dwarf planet, 5 comets. The planets drifted inward and packed close to the star. Of note: oceans under ice on Teindora V, Teindora VI, Teindora VII and Teindora VIII; 0.1 bar or more of nitrogen on Teindora V.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.562 M☉ |
| Luminosity | 0.0745 L☉ |
| Radius | 0.63 R☉ |
| Temperature | 3799 K |
| Age; main-sequence lifetime | 3.04 Gyr; 75.35 Gyr |
| Metallicity | 0.45 × Sun |
| Early heat (²⁶Al) | 2.00 × Sun |
| Element mix (× Sun) | phosphorus 0.69, sulfur 0.35, C/O 0.79, uranium and thorium 0.51 |
| Disk | 0.003 M☉, 0.016 AU to 55.9 AU, gas gone at 2.8 Myr |
| Ice lines | water 0.74 AU, ammonia 2.96 AU, carbon dioxide 3.34 AU, methane 23.8 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Teindora I** | rocky, locked | 0.026 AU | 0.000 | 3.7° | 2.08 d | 0.0622 M⊕ | 3,018 | 3.23 | 821 K | 68% rock, 32% iron |
| **Teindora II** | rocky, locked | 0.031 AU | 0.000 | 2.0° | 2.6 d | 0.0672 M⊕ | 3,045 | 3.40 | 762 K | 62% rock, 38% iron |
| **Teindora III** | rocky, locked | 0.037 AU | 0.000 | 0.9° | 3.47 d | 0.0803 M⊕ | 3,212 | 3.45 | 692 K | 65% rock, 35% iron |
| **Teindora IV** | rocky, locked | 0.043 AU | 0.000 | 3.2° | 4.34 d | 0.115 M⊕ | 3,506 | 3.82 | 642 K | 60% rock, 40% iron |
| **Teindora V** | icy | 2.26 AU | 0.056 | 1.9° | 4.54 yr | 1.19 M⊕ | 8,755 | 2.53 | 89 K | 65% water, 22% rock, 13% iron |
| **Teindora VI** | icy | 4.82 AU | 0.041 | 1.2° | 14.1 yr | 1.04 M⊕ | 8,541 | 2.38 | 61 K | 51% water, 29% rock, 10% other ices, 10% iron |
| **Teindora VII** | icy | 8.02 AU | 0.075 | 0.5° | 30.3 yr | 0.569 M⊕ | 7,305 | 2.08 | 47 K | 58% water, 19% rock, 12% other ices, 11% iron |
| **Teindora VIII** | icy | 11.1 AU | 0.067 | 5.7° | 49.5 yr | 0.392 M⊕ | 6,518 | 2.02 | 40 K | 50% water, 29% rock, 11% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Teindora I** | cratered | about 1 billion years | None | 869 K | none | none |  | none | 0.14 × Earth’s, radioactive |  |  |
| **Teindora II** | cratered | about 1 billion years | None | 807 K | none | none |  | none | 0.14 × Earth’s, radioactive |  |  |
| **Teindora III** | cratered | about 750 million years | None | 733 K | none | none |  | none | 0.18 × Earth’s, radioactive |  |  |
| **Teindora IV** | cratered | about 1.1 billion years | None | 680 K | none | none |  | none | 0.19 × Earth’s, radioactive | separated into rock and ice, stripped of ice |  |
| **Teindora V** | icy | renewed today | Nitrogen, 1.07 bar, with 5% methane | 78 K | under ice | global |  | none | 0.47 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Teindora VI** | icy | renewed today | Nitrogen, 10.7 mbar | 51 K | under ice | global |  | none | 0.55 × Earth’s, radioactive | separated into rock and ice |  |
| **Teindora VII** | icy | renewed today | Nitrogen, 0.08 mbar | 40 K | under ice | global |  | none | 0.24 × Earth’s, radioactive | separated into rock and ice |  |
| **Teindora VIII** | icy | renewed today | Nitrogen, 0.0027 mbar | 34 K | under ice | global |  | none | 0.29 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Teindora I** | A planet of cratered rock |  |  |
| **Teindora II** | A planet of cratered rock |  |  |
| **Teindora III** | A planet of cratered rock |  |  |
| **Teindora IV** | A planet of cratered rock, stripped of most of its ice, separated into rock and ice |  |  |
| **Teindora V** | A hazy planet under 1.07 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Teindora VI** | A planet under 10.7 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Teindora VII** | A planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| **Teindora VIII** | A planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Teindora I** | Silicate rock (crust, 68% of the body, 3.4 × 10¹⁷ t); Lean rare-earth ore (crust, 0.13% rare earths, 1.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0041% uranium, 1.2 × 10¹⁴ t) |
| **Teindora II** | Silicate rock (crust, 62% of the body, 3.5 × 10¹⁷ t); Lean rare-earth ore (crust, 0.16% rare earths, 5.9 × 10¹⁴ t); Lean uranium ore (crust, 0.001% uranium, 1.4 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 3.9 × 10¹⁴ t) |
| **Teindora III** | Silicate rock (crust, 65% of the body, 3.9 × 10¹⁷ t) |
| **Teindora IV** | Silicate rock (crust, 60% of the body, 4.6 × 10¹⁷ t); Lean sulfide ore (crust, 0.32% copper, 8.7 × 10¹⁴ t); Lean phosphate (crust, 5% phosphorus, 1.4 × 10¹⁴ t); Salts (old sea beds, 10% of the body, 1.1 × 10¹³ t) |
| **Teindora V** | Water ice (surface ice, 64% of the body, 5.8 × 10¹⁷ t); Methane (air, 5% of the air, 8.3 × 10¹⁴ t); Nitrogen (air, 95% of the air, 1.6 × 10¹⁶ t); Salts (ocean under ice, 11% of the body, 9.6 × 10¹⁸ t) |
| **Teindora VI** | Water ice (surface ice, 52% of the body, 4.4 × 10¹⁷ t); Carbon dioxide (surface ice, 8% of the body, 6.8 × 10¹⁶ t); Lean ammonia (surface ice, 0.95% of the ice, 5.2 × 10¹⁷ t); Salts (ocean under ice, 13% of the body, 9.2 × 10¹⁸ t) |
| **Teindora VII** | Water ice (surface ice, 59% of the body, 3.7 × 10¹⁷ t); Carbon dioxide (surface ice, 9% of the body, 5.6 × 10¹⁶ t); Lean ammonia (surface ice, 0.88% of the ice, 4.3 × 10¹⁷ t); Nitrogen (surface ice, 43% of the body, 1.8 × 10¹⁶ t); Salts (ocean under ice, 7.9% of the body, 6.7 × 10¹⁸ t) |
| **Teindora VIII** | Water ice (surface ice, 48% of the body, 2.4 × 10¹⁷ t); Carbon dioxide (surface ice, 10% of the body, 5.2 × 10¹⁶ t); Methane (surface ice, 0.7% of the body, 3.5 × 10¹⁵ t); Lean ammonia (surface ice, 0.71% of the ice, 3.0 × 10¹⁷ t); Nitrogen (surface ice, 65% of the body, 1.8 × 10¹⁶ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 12.38 to 24.77 AU | kuiper | 0.14 M⊕ | 740 million / 8.2 million / 8,200 | 526 km | 95% icy, 5% metal | 0.10, 6.5° |

Named small bodies: 30 asteroids, 1 dwarf planet, 5 comets (outer belt: dwarf planet 1, outer belt: asteroid 30, comet: comet 5); 24 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Teindora A-1 | dwarf planet, outer belt | 14.7 AU, 0.12 | 526 | partial | Water ice (whole body, 53% of the body, 4.3 × 10¹⁷ t); Carbon dioxide (whole body, 9.3% of the body, 7.5 × 10¹⁶ t); Lean ammonia (whole body, 0.91% of the ice, 5.1 × 10¹⁷ t); Carbonaceous rock (whole body, 3.8% carbon, 3.0 × 10¹⁷ t) |
| Teindora A-2 | asteroid, outer belt | 24.2 AU, 0.16 | 300 | partial | Water ice (whole body, 57% of the body, 7.8 × 10¹⁶ t); Carbon dioxide (whole body, 8.9% of the body, 1.2 × 10¹⁶ t); Methane (whole body, 6% of the body, 8.1 × 10¹⁵ t); Lean ammonia (whole body, 1% of the ice, 1.0 × 10¹⁷ t); Carbonaceous rock (whole body, 2% carbon, 3.7 × 10¹⁶ t); Salts (whole body, 21% of the body, 2.7 × 10¹⁵ t) |
| Teindora A-3 | asteroid, outer belt | 20.3 AU, 0.20 | 228 | partial | Water ice (whole body, 59% of the body, 3.8 × 10¹⁶ t); Carbon dioxide (whole body, 5.2% of the body, 3.4 × 10¹⁵ t); Lean ammonia (whole body, 0.51% of the ice, 4.2 × 10¹⁶ t); Carbonaceous rock (whole body, 3.5% carbon, 2.3 × 10¹⁶ t); Salts (whole body, 7% of the body, 1.3 × 10¹⁵ t) |
| Teindora A-4 | asteroid, outer belt | 20.7 AU, 0.09 | 211 | partial | Water ice (whole body, 57% of the body, 2.9 × 10¹⁶ t); Carbon dioxide (whole body, 7.9% of the body, 4.0 × 10¹⁵ t); Lean ammonia (whole body, 1.5% of the ice, 3.4 × 10¹⁶ t); Carbonaceous rock (whole body, 2.8% carbon, 1.7 × 10¹⁶ t) |
| Teindora A-5 | asteroid, outer belt | 15.2 AU, 0.02 | 123 | partial | Water ice (whole body, 59% of the body, 4.6 × 10¹⁵ t); Carbon dioxide (whole body, 7.2% of the body, 5.6 × 10¹⁴ t); Lean ammonia (whole body, 0.96% of the ice, 5.3 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 2.6 × 10¹⁵ t); Salts (whole body, 18% of the body, 1.6 × 10¹⁴ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Teindora I**: 10 yr: A core formed at 0.030 AU, 0.0622 M⊕ of solids · 2.8 Myr: It migrated from 0.030 AU to 0.026 AU · 10 Myr: Volcanoes became active · 10 Myr: The last of the water escaped to space · 10 Myr: The star's tides rounded its orbit from e 0.022 to 0.000 · 27 Myr: The last of the atmosphere was lost · 88 Myr: Asteroids and comets brought water, 5.92e-5 M⊕ · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.1 Gyr: The volcanoes fell silent
- **Teindora II**: 475 yr: A core formed at 0.095 AU, 0.0672 M⊕ of solids · 2.8 Myr: It migrated from 0.095 AU to 0.031 AU · 10 Myr: Volcanoes became active · 18 Myr: The last of the water escaped to space · 23 Myr: The star's tides rounded its orbit from e 0.047 to 0.000 · 33 Myr: The last of the atmosphere was lost · 49 Myr: Asteroids and comets brought water, 1.26e-5 M⊕ · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.1 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 1052 km
- **Teindora III**: 48 kyr: A core formed at 0.60 AU, 0.0803 M⊕ of solids · 2.8 Myr: It migrated from 0.60 AU to 0.037 AU · 10 Myr: Volcanoes became active · 17 Myr: Asteroids and comets brought water, 1.62e-5 M⊕ · 27 Myr: The last of the water escaped to space · 48 Myr: The last of the atmosphere was lost · 66 Myr: The star's tides rounded its orbit from e 0.051 to 0.000 · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.5 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 732 km
- **Teindora IV**: 162 kyr: A core formed at 1.22 AU, 0.264 M⊕ of solids · 2.8 Myr: It migrated from 1.22 AU to 0.043 AU · 10 Myr: Volcanoes became active · 36 Myr: The star's tides rounded its orbit from e 0.031 to 0.000 · 48 Myr: Steam condensed into seas · 59 Myr: The oceans boiled in a runaway greenhouse · 72 Myr: The surface grew hot enough to melt into lava · 516 Myr: The lava surface cooled and set into rock · 932 Myr: The last of the water escaped to space · 932 Myr: The last of the atmosphere was lost · 2.1 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 1828 km
- **Teindora V**: 704 kyr: A core formed at 2.26 AU, 1.19 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 1519 km
- **Teindora VI**: 21 Myr: A core formed at 4.82 AU, 1.04 M⊕ of solids · 22 Myr: Volcanoes became active · 22 Myr: An ocean formed under the ice · 1 large impact, the largest crater 496 km
- **Teindora VII**: 30 Myr: A core formed at 8.02 AU, 0.569 M⊕ of solids · 33 Myr: Volcanoes became active · 33 Myr: An ocean formed under the ice · 2.5 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 323 km
- **Teindora VIII**: 30 Myr: A core formed at 11.12 AU, 0.392 M⊕ of solids · 33 Myr: Volcanoes became active · 33 Myr: An ocean formed under the ice · 40 Myr: The last of the atmosphere was lost · 1.7 Gyr: An atmosphere gathered · 3.0 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 420 km

<a id="16c-11"></a>

## Thelo (`16c-11`)

Seed `16c-11` · generator 11 · age 5.91 Gyr · migration: None

Thelo is a K (orange dwarf) star of 0.66 M☉, 5.91 Gyr old, with 11 planets (6 rocky, 3 sub-Neptunes, 1 gas giant and 1 ice giant), 14 moons (8 large enough to have a world), 3 asteroids, 10 comets. The planets stayed about where they formed. Of note: surface water on Thelo V and Thelo VI; surface life on Thelo V and Thelo VI; 0.1 bar or more of nitrogen on Thelo VI; active volcanoes on Thelo VI; resonant chains of moons round Thelo X and Thelo XI; rings round Thelo VII, Thelo VIII, Thelo IX, Thelo X and Thelo XI.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.662 M☉ |
| Luminosity | 0.157 L☉ |
| Radius | 0.719 R☉ |
| Temperature | 4282 K |
| Age; main-sequence lifetime | 5.91 Gyr; 42.29 Gyr |
| Metallicity | 0.64 × Sun |
| Early heat (²⁶Al) | 0.31 × Sun |
| Element mix (× Sun) | phosphorus 0.69, sulfur 0.51, C/O 0.77, uranium and thorium 0.55 |
| Disk | 0.0067 M☉, 0.021 AU to 28.2 AU, gas gone at 7.2 Myr |
| Ice lines | water 1.07 AU, ammonia 4.29 AU, carbon dioxide 4.85 AU, methane 34.5 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Thelo I** | rocky, locked | 0.055 AU | 0.000 | 3.1° | 5.76 d | 0.133 M⊕ | 3,658 | 3.87 | 685 K | 62% rock, 38% iron |
| **Thelo II** | rocky, locked | 0.092 AU | 0.062 | 2.4° | 12.5 d | 0.428 M⊕ | 5,074 | 4.67 | 529 K | 67% rock, 33% iron |
| **Thelo III** | rocky, locked | 0.15 AU | 0.004 | 0.5° | 26.6 d | 0.259 M⊕ | 4,393 | 4.35 | 411 K | 64% rock, 36% iron |
| **Thelo IV** | rocky, locked | 0.27 AU | 0.071 | 2.9° | 61.9 d | 0.439 M⊕ | 5,188 | 4.48 | 310 K | 75% rock, 25% iron |
| **Thelo V** | rocky, locked | 0.43 AU | 0.052 | 2.9° | 125 d | 0.341 M⊕ | 4,774 | 4.46 | 246 K | 68% rock, 32% iron |
| **Thelo VI** | rocky | 0.68 AU | 0.074 | 1.9° | 249 d | 1.08 M⊕ | 6,560 | 5.46 | 195 K | 70% rock, 29% iron |
| ↳ Thelo VI a | capture moon, small | 31.5 Rp (206,667 km) | 0.220 | 39.6° | 10.4 d | 6.7 × 10¹⁸ kg | 80 | 3.12 |  | 73% rock, 27% iron |
| **Thelo VII** | sub-Neptune | 1.17 AU | 0.021 | 3.3° | 569 d | 3.73 M⊕ | 16,048 | 1.29 | 148 K | 63% water, 23% rock, 13% iron, 1% gas; hydrogen envelope 1.2% of the mass |
| ↳ Thelo VII a | capture moon, small | 29.7 Rp (476,821 km) | 0.442 | 123.9° | 19.6 d | 1.1 × 10¹⁸ kg | 62 | 1.06 |  | 63% water, 26% rock, 11% iron |
| **Thelo VIII** | sub-Neptune | 1.80 AU | 0.023 | 1.8° | 2.98 yr | 2.05 M⊕ | 15,654 | 0.76 | 119 K | 52% water, 30% rock, 16% iron, 2% gas; hydrogen envelope 1.9% of the mass |
| ↳ Thelo VIII a | capture moon, small | 42.3 Rp (662,155 km) | 0.279 | 29.1° | 43.3 d | 1.5 × 10¹⁶ kg | 15 | 1.07 |  | 62% water, 28% rock, 10% iron |
| **Thelo IX** | sub-Neptune | 4.35 AU | 0.051 | 1.5° | 11.2 yr | 5.37 M⊕ | 16,057 | 1.85 | 77 K | 48% water, 34% rock, 12% iron, 5% other ices, 1% gas; hydrogen envelope 1.1% of the mass |
| **Thelo X** | gas giant | 8.34 AU | 0.041 | 2.8° | 29.6 yr | 51.2 M⊕ | 47,084 | 0.70 | 56 K | 68% gas, 17% water, 9% rock, 3% other ices, 3% iron |
| ↳ Thelo X a | disk moon | 7.53 Rp (354,681 km) | 0.004 | 0.1° | 3.4 d | 3.9 × 10²¹ kg | 742 | 2.29 |  | 50% rock, 26% iron, 20% water, 4% other ices |
| ↳ Thelo X b | disk moon | 12 Rp (563,025 km) | 0.009 | 0.9° | 6.8 d | 1.1 × 10²² kg (0.00182 M⊕) | 1,181 | 1.58 |  | 40% water, 35% rock, 17% iron, 8% other ices |
| ↳ Thelo X c | disk moon | 19 Rp (893,749 km) | 0.001 | 0.9° | 13.6 d | 1.3 × 10²² kg (0.00213 M⊕) | 1,313 | 1.34 |  | 53% water, 22% rock, 14% iron, 11% other ices |
| ↳ Thelo X d | disk moon | 29 Rp (1,363,149 km) | 0.009 | 1.0° | 25.6 d | 3.1 × 10²¹ kg | 838 | 1.27 |  | 57% water, 22% rock, 11% other ices, 10% iron |
| ↳ Thelo X e | capture moon, small | 218 Rp (10,250,295 km) | 0.457 | 28.0° | 528 d | 2.0 × 10¹⁸ kg | 78 | 1.04 |  | 55% water, 22% rock, 11% iron, 11% other ices |
| **Thelo XI** | ice giant | 14.9 AU | 0.088 | 4.6° | 70.9 yr | 18.3 M⊕ | 23,958 | 1.90 | 42 K | 55% water, 21% rock, 11% other ices, 8% iron, 5% gas |
| ↳ Thelo XI a | disk moon | 7.45 Rp (178,466 km) | 0.005 | 0.2° | 2.03 d | 2.1 × 10²¹ kg | 616 | 2.15 |  | 45% rock, 27% iron, 23% water, 5% other ices |
| ↳ Thelo XI b | disk moon | 12 Rp (286,492 km) | 0.002 | 1.0° | 4.13 d | 7.2 × 10²¹ kg (0.00121 M⊕) | 1,061 | 1.44 |  | 47% water, 26% rock, 17% iron, 9% other ices |
| ↳ Thelo XI c | disk moon | 19.4 Rp (463,782 km) | 0.008 | 0.1° | 8.5 d | 2.0 × 10²¹ kg | 695 | 1.42 |  | 48% water, 28% rock, 14% iron, 10% other ices |
| ↳ Thelo XI d | disk moon | 35 Rp (838,673 km) | 0.005 | 0.8° | 20.7 d | 7.2 × 10²¹ kg (0.0012 M⊕) | 1,070 | 1.40 |  | 49% water, 26% rock, 15% iron, 10% other ices |
| ↳ Thelo XI e | capture moon, small | 426 Rp (10,210,586 km) | 0.396 | 43.0° | 878 d | 2.1 × 10¹⁸ kg | 80 | 1.00 |  | 58% water, 20% rock, 12% other ices, 10% iron |
| ↳ Thelo XI f | capture moon, small | 530 Rp (12,704,385 km) | 0.365 | 128.3° | 3.34 yr | 1.2 × 10¹⁷ kg | 30 | 1.02 |  | 57% water, 19% rock, 13% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Thelo I** | cratered | about 3 billion years | None | 725 K | none | none |  | none | 0.05 × Earth’s, radioactive |  |  |
| **Thelo II** | cratered | about 530 million years | None | 560 K | none | none |  | none | 0.24 × Earth’s, radioactive |  |  |
| **Thelo III** | cratered | about 1.8 billion years | None | 435 K | none | polar caps |  | none | 0.12 × Earth’s, radioactive |  |  |
| **Thelo IV** | cratered | about 200 million years | None | 329 K | none | polar caps |  | none | 0.27 × Earth’s, radioactive |  |  |
| **Thelo V** | continental | renewed today | Carbon dioxide, 39.1 bar, with 23% steam and oxygen | 446 K | surface | none |  | oxygen-making | 0.18 × Earth’s, radioactive |  |  |
| **Thelo VI** | continental | renewed today | Carbon dioxide, 9.64 bar, with 16% nitrogen and oxygen | 289 K | surface | none | yes | oxygen-making | 0.69 × Earth’s, radioactive |  |  |
| **Thelo VII** | gaseous |  | Hydrogen (no surface) | 222 K at 1 bar | none | none |  | none | 0.40 × Earth’s, radioactive | separated into rock and ice |  |
| **Thelo VIII** | gaseous |  | Hydrogen (no surface) | 179 K at 1 bar | none | none |  | none | 0.44 × Earth’s, radioactive | separated into rock and ice |  |
| **Thelo IX** | gaseous |  | Hydrogen (no surface) | 115 K at 1 bar | none | none |  | none | 0.72 × Earth’s, radioactive | separated into rock and ice |  |
| **Thelo X** | gaseous |  | Hydrogen (no surface) | 83 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Thelo X a | old ice | about 5.7 billion years | None | 56 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark trailing side |  |
| ↳ Thelo X b | old ice | about 5.7 billion years | None | 56 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark trailing side |  |
| ↳ Thelo X c | old ice | about 5.9 billion years | None | 52 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark trailing side |  |
| ↳ Thelo X d | old ice | about 5.2 billion years | None | 54 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Thelo XI** | gaseous |  | Hydrogen (no surface) | 62 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Thelo XI a | old ice | about 5.5 billion years | None | 39 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Thelo XI b | old ice | about 5.9 billion years | None | 39 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Thelo XI c | old ice | about 5.8 billion years | None | 39 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Thelo XI d | old ice | about 5.9 billion years | None | 41 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Thelo I** | A planet of cratered rock |  |  |
| **Thelo II** | A planet of cratered rock |  |  |
| **Thelo III** | A planet of cratered rock |  |  |
| **Thelo IV** | A planet of cratered rock |  |  |
| **Thelo V** | A planet under 39.1 bar of carbon dioxide, steam and oxygen, with oceans and continents |  |  |
| **Thelo VI** | A volcanic planet under 9.64 bar of carbon dioxide, nitrogen and oxygen, with oceans and continents |  |  |
| **Thelo VII** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 2.9 × 10⁸ kg, τ 0.0000026 |
| **Thelo VIII** | A sub-Neptune |  | Bright ice rings, 1.4 to 2.0 planet radii, origin: a torn moon, 1.6 × 10¹⁸ kg, τ 1.8 |
| **Thelo IX** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.5 planet radii, origin: dust, 6.5 × 10⁸ kg, τ 0.0000044 |
| **Thelo X** | A gas giant |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 2.8 × 10¹² kg, τ 0.00099 |
| ↳ Thelo X a | A small moon of old ice in a resonant chain, dark on its trailing side | innermost, forced e 0.0042 |  |
| ↳ Thelo X b | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0093 |  |
| ↳ Thelo X c | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0011 |  |
| ↳ Thelo X d | A moon of old, dark ice, partly separated into rock and ice |  |  |
| **Thelo XI** | An ice giant |  | Bright ice rings, 1.1 to 3.0 planet radii, origin: a torn moon, 1.5 × 10¹⁹ kg, τ 1.8 |
| ↳ Thelo XI a | A small moon of old ice, partly separated into rock and ice | innermost, forced e 0.0017, broke 5.8 Gyr ago |  |
| ↳ Thelo XI b | A moon of old ice, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0048, broke 5.8 Gyr ago |  |
| ↳ Thelo XI c | A small moon of old ice, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0045, broke 5.8 Gyr ago |  |
| ↳ Thelo XI d | A moon of old, dark ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Thelo I** | Silicate rock (crust, 62% of the body, 5.0 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.44% copper, 1.4 × 10¹⁵ t); Lean rare-earth ore (crust, 0.16% rare earths, 1.8 × 10¹⁵ t); Lean uranium ore (crust, 0.004% uranium, 2.3 × 10¹⁴ t); Lean phosphate (crust, 1.2% phosphorus, 2.4 × 10¹⁴ t) |
| **Thelo II** | Silicate rock (crust, 67% of the body, 9.7 × 10¹⁷ t); Lean rare-earth ore (crust, 0.066% rare earths, 4.6 × 10¹⁵ t); Lean uranium ore (crust, 0.0048% uranium, 2.0 × 10¹⁵ t) |
| **Thelo III** | Water ice (polar craters, 5.9% of the body, 1.4 × 10¹¹ t); Silicate rock (crust, 64% of the body, 7.3 × 10¹⁷ t); **Rich sulfide ore (impact crater, 3.6% copper, 1.0 × 10¹¹ t)**; Lean phosphate (crust, 1.3% phosphorus, 6.5 × 10¹⁴ t) |
| **Thelo IV** | Water ice (polar craters, 6.9% of the body, 2.6 × 10¹¹ t); Silicate rock (crust, 75% of the body, 1.0 × 10¹⁸ t) |
| **Thelo V** | Carbon dioxide (air, 99% of the air, 1.4 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 1.7 × 10¹⁵ t); Silicate rock (crust, 68% of the body, 8.6 × 10¹⁷ t); Lean rare-earth ore (crust, 0.051% rare earths, 1.9 × 10¹⁵ t); Lean uranium ore (crust, 0.0014% uranium, 3.2 × 10¹⁴ t); **Rich phosphate (old sea beds, 6% phosphorus, 7.5 × 10¹³ t)**; Salts (old sea beds, 48% of the body, 3.5 × 10¹³ t) |
| **Thelo VI** | Carbon dioxide (air, 84% of the air, 4.4 × 10¹⁶ t); Nitrogen (air, 16% of the air, 8.3 × 10¹⁵ t); Silicate rock (crust, 70% of the body, 1.6 × 10¹⁸ t); Lean sulfide ore (crust, 0.48% copper, 7.7 × 10¹⁴ t); **Rich uranium ore (crust, 0.16% uranium, 4.0 × 10¹⁵ t)**; **Rich phosphate (old sea beds, 6% phosphorus, 1.0 × 10¹⁴ t)**; Salts (old sea beds, 24% of the body, 1.5 × 10¹⁴ t) |
| ↳ Thelo VI a | Silicate rock (whole body, 73% of the body, 4.9 × 10¹⁵ t); Lean iron-nickel (whole body, 8.2% metal, 6.7 × 10¹⁵ t) |
| ↳ Thelo VII a | Water ice (whole body, 63% of the body, 6.7 × 10¹⁴ t); Carbonaceous rock (whole body, 2.1% carbon, 3.9 × 10¹⁴ t); Salts (whole body, 32% of the body, 2.1 × 10¹³ t) |
| ↳ Thelo VIII a | Water ice (whole body, 61% of the body, 9.3 × 10¹² t); Carbonaceous rock (whole body, 4.9% carbon, 5.8 × 10¹² t); Salts (whole body, 22% of the body, 3.0 × 10¹¹ t) |
| ↳ Thelo X a | Water ice (surface ice, 18% of the body, 1.1 × 10¹⁵ t); Carbon dioxide (surface ice, 5.8% of the body, 3.8 × 10¹⁴ t); Lean ammonia (surface ice, 0.55% of the ice, 1.6 × 10¹⁵ t); Carbonaceous rock (crust, 2.9% carbon, 2.1 × 10¹⁶ t) |
| ↳ Thelo X b | Water ice (surface ice, 45% of the body, 7.4 × 10¹⁵ t); Carbon dioxide (surface ice, 2.5% of the body, 4.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.1% of the ice, 7.9 × 10¹⁵ t); Carbonaceous rock (crust, 3.9% carbon, 5.3 × 10¹⁶ t) |
| ↳ Thelo X c | Water ice (surface ice, 61% of the body, 1.2 × 10¹⁶ t); Carbon dioxide (surface ice, 1.5% of the body, 3.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.2% of the ice, 1.3 × 10¹⁶ t) |
| ↳ Thelo X d | Water ice (surface ice, 59% of the body, 4.8 × 10¹⁵ t); Carbon dioxide (surface ice, 8.1% of the body, 6.7 × 10¹⁴ t); Lean ammonia (surface ice, 1.5% of the ice, 5.6 × 10¹⁵ t) |
| ↳ Thelo X e | Water ice (whole body, 61% of the body, 1.3 × 10¹⁵ t); Carbon dioxide (whole body, 3.7% of the body, 7.5 × 10¹³ t); Lean ammonia (whole body, 1.2% of the ice, 1.4 × 10¹⁵ t); Carbonaceous rock (whole body, 1.7% carbon, 6.9 × 10¹⁴ t) |
| ↳ Thelo XI a | Water ice (surface ice, 26% of the body, 1.2 × 10¹⁵ t); Carbon dioxide (surface ice, 1.6% of the body, 7.2 × 10¹³ t); Lean ammonia (surface ice, 0.71% of the ice, 1.2 × 10¹⁵ t) |
| ↳ Thelo XI b | Water ice (surface ice, 48% of the body, 6.4 × 10¹⁵ t); Carbon dioxide (surface ice, 7% of the body, 9.2 × 10¹⁴ t); Methane (surface ice, 0.47% of the body, 6.1 × 10¹³ t); Lean ammonia (surface ice, 1% of the ice, 7.4 × 10¹⁵ t); Nitrogen (surface ice, 73% of the body, 8.6 × 10¹³ t) |
| ↳ Thelo XI c | Water ice (surface ice, 51% of the body, 2.9 × 10¹⁵ t); Carbon dioxide (surface ice, 5.7% of the body, 3.2 × 10¹⁴ t); Lean ammonia (surface ice, 0.76% of the ice, 3.3 × 10¹⁵ t) |
| ↳ Thelo XI d | Water ice (surface ice, 52% of the body, 6.9 × 10¹⁵ t); Carbon dioxide (surface ice, 6.5% of the body, 8.6 × 10¹⁴ t); Lean ammonia (surface ice, 0.7% of the ice, 7.9 × 10¹⁵ t) |
| ↳ Thelo XI e | Water ice (whole body, 63% of the body, 1.4 × 10¹⁵ t); Carbon dioxide (whole body, 5% of the body, 1.1 × 10¹⁴ t); Lean ammonia (whole body, 0.65% of the ice, 1.5 × 10¹⁵ t); Carbonaceous rock (whole body, 1.9% carbon, 6.5 × 10¹⁴ t); Salts (whole body, 42% of the body, 4.3 × 10¹³ t) |
| ↳ Thelo XI f | Water ice (whole body, 62% of the body, 7.3 × 10¹³ t); Carbon dioxide (whole body, 5.2% of the body, 6.2 × 10¹² t); Lean ammonia (whole body, 0.68% of the ice, 8.1 × 10¹³ t); Carbonaceous rock (whole body, 1.3% carbon, 3.8 × 10¹³ t); Salts (whole body, 49% of the body, 2.4 × 10¹² t) |

### Belts and small bodies

No belts.

Named small bodies: 3 asteroids, 10 comets (stray: asteroid 3, comet: comet 10); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Thelo A-1 | asteroid, stray | 0.58 AU, 0.56 | 56 | none | Carbonaceous rock (whole body, 1.1% carbon, 2.2 × 10¹⁵ t) |
| Thelo C-1 | comet, comet | 12.0 AU, 0.89 | 17 | none | Water ice (whole body, 53% of the body, 1.3 × 10¹³ t); Carbonaceous rock (whole body, 1.3% carbon, 1.2 × 10¹³ t) |
| Thelo C-2 | comet, comet | 14.7 AU, 0.92 | 14 | none | Water ice (whole body, 66% of the body, 8.1 × 10¹² t); Carbonaceous rock (whole body, 2.4% carbon, 4.2 × 10¹² t) |
| Thelo A-2 | asteroid, stray | 0.56 AU, 0.46 | 13 | none | Silicate rock (whole body, 61% of the body, 1.8 × 10¹³ t); Lean iron-nickel (whole body, 6.9% metal, 2.9 × 10¹³ t) |
| Thelo C-3 | comet, comet | 13.0 AU, 0.97 | 7.3 | none | Water ice (whole body, 55% of the body, 1.0 × 10¹² t); Carbonaceous rock (whole body, 3.1% carbon, 8.4 × 10¹¹ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Thelo I**: 4 yr: A core formed at 0.055 AU, 0.133 M⊕ of solids · 10 Myr: Volcanoes became active · 37 Myr: Asteroids and comets brought water, 6.12e-5 M⊕ · 47 Myr: The last of the water escaped to space · 72 Myr: The last of the atmosphere was lost · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 550 Myr: The star's tides rounded its orbit from e 0.033 to 0.000 · 3.1 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 779 km
- **Thelo II**: 32 yr: A core formed at 0.092 AU, 0.428 M⊕ of solids · 10 Myr: Volcanoes became active · 34 Myr: Asteroids and comets brought water, 4.70e-4 M⊕ · 218 Myr: The last of the water escaped to space · 338 Myr: The last of the atmosphere was lost · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 5.9 Gyr: The star's tides rounded its orbit from e 0.113 to 0.062 · 5.9 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 519 km
- **Thelo III**: 197 yr: A core formed at 0.15 AU, 0.259 M⊕ of solids · 10 Myr: Volcanoes became active · 79 Myr: Asteroids and comets brought water, 2.88e-5 M⊕ · 218 Myr: The last of the water escaped to space · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 421 Myr: The last of the atmosphere was lost · 4.7 Gyr: The volcanoes fell silent · 5.9 Gyr: The star's tides rounded its orbit from e 0.005 to 0.004 · 5.9 Gyr: Ice gathered in craters at the poles that never see the sun · 3 large impacts, the largest crater 1410 km
- **Thelo IV**: 782 yr: A core formed at 0.27 AU, 0.439 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 18 Myr: Asteroids and comets brought water, 2.01e-5 M⊕ · 338 Myr: The last of the water escaped to space · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 4.7 Gyr: The last of the atmosphere was lost · 5.9 Gyr: The volcanoes fell silent · 5.9 Gyr: Ice gathered in craters at the poles that never see the sun · 2 large impacts, the largest crater 302 km
- **Thelo V**: 5.1 kyr: A core formed at 0.43 AU, 0.341 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 71 Myr: Asteroids and comets brought water, 1.67e-4 M⊕ · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.0 Gyr: Simple life began in the seas · 3.1 Gyr: Life began to make oxygen · 3.1 Gyr: Oxygen from life made the water oxidising · 5.9 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 1796 km
- **Thelo VI**: 10 kyr: A core formed at 0.68 AU, 1.08 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 20 Myr: Asteroids and comets brought water, 1.20e-4 M⊕ · 338 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 421 Myr: Plate tectonics began · 1.0 Gyr: Simple life began in the seas · 3.1 Gyr: Life began to make oxygen · 3.1 Gyr: Oxygen from life made the water oxidising · 2 large impacts, the largest crater 417 km
- **Thelo VII**: 28 kyr: A core formed at 1.17 AU, 3.69 M⊕ of solids · 10 Myr: An ocean formed under the ice
- **Thelo VIII**: 71 kyr: A core formed at 1.80 AU, 2.02 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1.3 Gyr: A moon that came too close was torn apart into rings
- **Thelo IX**: 5.3 Myr: A core formed at 4.35 AU, 5.32 M⊕ of solids · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 215 km
- **Thelo X**: 6.7 Myr: A core formed at 8.34 AU, 16.2 M⊕ of solids · 6.7 Myr: It gathered gas into a gas giant of 51.2 M⊕
- Thelo X a: 1 large impact, the largest crater 357 km
- Thelo X b: 10 Myr: An atmosphere gathered · 90 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 776 km
- Thelo X c: 10 Myr: An ocean formed under the ice · 47 Myr: An atmosphere gathered · 90 Myr: The last of the atmosphere was lost · 1.6 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 646 km
- Thelo X d: 10 Myr: An ocean formed under the ice · 525 Myr: The ocean under the ice froze solid · 2 large impacts, the largest crater 472 km
- **Thelo XI**: 20 Myr: A core formed at 14.94 AU, 17.4 M⊕ of solids · 20 Myr: It gathered gas into an ice giant of 18.3 M⊕ · 938 Myr: A moon that came too close was torn apart into rings
- Thelo XI a: 62 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 525 Myr: Some of its rock sank through its melted ice · 525 Myr: An ocean formed under the ice · 654 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 310 km
- Thelo XI b: 24 Myr: An ocean formed under the ice · 62 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1.6 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 210 km
- Thelo XI c: 62 Myr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 175 Myr: Some of its rock sank through its melted ice · 175 Myr: An ocean formed under the ice · 525 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 441 km
- Thelo XI d: 24 Myr: An ocean formed under the ice · 1.3 Gyr: Life began in the ocean under the ice · 1.6 Gyr: The ocean under the ice froze solid · 1.6 Gyr: Life under the ice died out as its ocean froze

<a id="16c-12"></a>

## Vevindir (`16c-12`)

Seed `16c-12` · generator 11 · age 6.25 Gyr · migration: None

Vevindir is an F (yellow-white dwarf) star of 1.08 M☉, 6.25 Gyr old, with 9 planets (6 rocky, 1 sub-Neptune, 1 ice giant and 1 icy), 4 moons (1 large enough to have a world), 3 asteroids, 10 comets. The planets stayed about where they formed. Of note: surface water on Vevindir IV; surface life on Vevindir IV; oceans under ice on Vevindir IX; 0.1 bar or more of nitrogen on Vevindir III, Vevindir IV, Vevindir V, Vevindir VI and Vevindir IX; active volcanoes on Vevindir II, Vevindir III, Vevindir IV and Vevindir VI; rings round Vevindir VIII.

### Star

|  |  |
| --- | --- |
| Type | F (yellow-white dwarf) |
| Phase | main sequence |
| Mass | 1.080 M☉ |
| Luminosity | 1.42 L☉ |
| Radius | 1.05 R☉ |
| Temperature | 6160 K |
| Age; main-sequence lifetime | 6.25 Gyr; 7.63 Gyr |
| Metallicity | 0.69 × Sun |
| Early heat (²⁶Al) | 0.40 × Sun |
| Element mix (× Sun) | phosphorus 0.94, sulfur 0.50, C/O 0.69, uranium and thorium 0.40 |
| Disk | 0.0051 M☉, 0.051 AU to 51.7 AU, gas gone at 3.1 Myr |
| Ice lines | water 3.23 AU, ammonia 12.9 AU, carbon dioxide 14.6 AU, methane 103.7 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Vevindir I** | rocky, locked | 0.24 AU | 0.034 | 2.8° | 41.4 d | 0.221 M⊕ | 4,215 | 4.22 | 567 K | 64% rock, 36% iron |
| **Vevindir II** | rocky, locked | 0.44 AU | 0.027 | 4.1° | 103 d | 0.668 M⊕ | 5,655 | 5.27 | 418 K | 62% rock, 38% iron |
| **Vevindir III** | rocky | 0.84 AU | 0.114 | 3.1° | 271 d | 1.04 M⊕ | 6,374 | 5.72 | 304 K | 62% rock, 38% iron |
| **Vevindir IV** | rocky | 1.24 AU | 0.068 | 4.2° | 487 d | 0.793 M⊕ | 5,987 | 5.27 | 249 K | 67% rock, 33% iron |
| ↳ Vevindir IV a | capture moon, small | 69.9 Rp (418,738 km) | 0.273 | 29.2° | 35 d | 3.8 × 10¹⁷ kg | 30 | 3.28 |  | 66% rock, 34% iron |
| **Vevindir V** | rocky | 1.83 AU | 0.053 | 1.6° | 872 d | 0.536 M⊕ | 5,398 | 4.86 | 205 K | 68% rock, 32% iron |
| **Vevindir VI** | rocky | 3.06 AU | 0.043 | 2.1° | 5.16 yr | 1.77 M⊕ | 7,461 | 6.07 | 159 K | 68% rock, 32% iron |
| **Vevindir VII** | sub-Neptune | 5.05 AU | 0.067 | 1.1° | 10.9 yr | 8.03 M⊕ | 15,999 | 2.79 | 124 K | 66% water, 25% rock, 9% iron; hydrogen envelope 0.12% of the mass |
| ↳ Vevindir VII a | capture moon, small | 357 Rp (5,707,886 km) | 0.317 | 120.4° | 554 d | 7.3 × 10¹⁷ kg | 55 | 1.05 |  | 65% water, 23% rock, 13% iron |
| **Vevindir VIII** | ice giant | 8.16 AU | 0.103 | 1.0° | 22.4 yr | 17.7 M⊕ | 25,328 | 1.55 | 97 K | 56% water, 24% rock, 12% iron, 8% gas |
| ↳ Vevindir VIII a | capture moon | 16.2 Rp (410,951 km) | 0.005 | 155.6° | 7.21 d | 4.3 × 10²¹ kg | 913 | 1.36 |  | 61% water, 23% rock, 15% iron |
| ↳ Vevindir VIII b | capture moon, small | 269 Rp (6,803,904 km) | 0.192 | 30.4° | 486 d | 4.9 × 10¹⁶ kg | 22 | 1.06 |  | 64% water, 24% rock, 13% iron |
| **Vevindir IX** | icy | 16.1 AU | 0.025 | 3.0° | 62.3 yr | 4.15 M⊕ | 12,377 | 3.12 | 69 K | 56% water, 20% rock, 12% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Vevindir I** | cratered | about 2.4 billion years | None | 601 K | none | none |  | none | 0.08 × Earth’s, radioactive |  |  |
| **Vevindir II** | volcanic | renewed today | None | 443 K | none | none | yes | none | 0.31 × Earth’s, radioactive |  |  |
| **Vevindir III** | volcanic | renewed today | Carbon dioxide, 126 bar, with 1.2% nitrogen | 823 K | none | none | yes | none | 0.51 × Earth’s, radioactive |  |  |
| **Vevindir IV** | continental | renewed today | Nitrogen, 1.07 bar, with 1.8% steam, 1.6% carbon dioxide and oxygen | 290 K | surface | none | yes | oxygen-making | 0.41 × Earth’s, radioactive |  |  |
| **Vevindir V** | desert | renewed today | Carbon dioxide, 6.66 bar, with 9.4% nitrogen | 295 K | none | none |  | none | 0.27 × Earth’s, radioactive |  |  |
| **Vevindir VI** | volcanic | renewed today | Carbon dioxide, 33.2 bar, with 9.1% nitrogen | 288 K | none | none | yes | none | 0.97 × Earth’s, radioactive |  |  |
| **Vevindir VII** | gaseous |  | Hydrogen (no surface) | 186 K at 1 bar | none | none |  | none | 0.53 × Earth’s, radioactive | separated into rock and ice |  |
| **Vevindir VIII** | gaseous |  | Hydrogen (no surface) | 146 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Vevindir VIII a | old ice | about 6 billion years | None | 96 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side |  |
| **Vevindir IX** | icy | renewed today | Nitrogen, 0.258 bar, with 5% methane | 66 K | under ice | global |  | none | 0.34 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Vevindir I** | A planet of cratered rock |  |  |
| **Vevindir II** | A volcanic planet |  |  |
| **Vevindir III** | A volcanic planet under 126 bar of carbon dioxide |  |  |
| **Vevindir IV** | A volcanic planet under 1.07 bar of nitrogen and oxygen, with oceans and continents |  |  |
| **Vevindir V** | A desert planet under 6.66 bar of carbon dioxide |  |  |
| **Vevindir VI** | A volcanic planet under 33.2 bar of carbon dioxide |  |  |
| **Vevindir VII** | A sub-Neptune |  |  |
| **Vevindir VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 1.1 × 10¹² kg, τ 0.00015 |
| ↳ Vevindir VIII a | A moon of old, dark ice, separated into rock and ice |  |  |
| **Vevindir IX** | A large, hazy planet under 0.258 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Vevindir I** | Silicate rock (crust, 64% of the body, 6.7 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.89% copper, 1.1 × 10¹⁵ t); Lean rare-earth ore (crust, 0.13% rare earths, 1.8 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 2.1 × 10¹⁴ t); Lean phosphate (crust, 5% phosphorus, 1.3 × 10¹⁵ t) |
| **Vevindir II** | Silicate rock (crust, 62% of the body, 1.2 × 10¹⁸ t); Lean phosphate (crust, 3.1% phosphorus, 5.8 × 10¹⁴ t) |
| **Vevindir III** | Carbon dioxide (air, 99% of the air, 6.2 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 7.5 × 10¹⁵ t); Silicate rock (crust, 62% of the body, 1.5 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.91% copper, 6.5 × 10¹⁴ t); Lean rare-earth ore (crust, 0.12% rare earths, 4.5 × 10¹⁵ t); Lean uranium ore (crust, 0.0052% uranium, 9.3 × 10¹⁴ t) |
| **Vevindir IV** | Carbon dioxide (air, 1.6% of the air, 8.5 × 10¹³ t); Nitrogen (air, 98% of the air, 5.3 × 10¹⁵ t); Silicate rock (crust, 67% of the body, 1.4 × 10¹⁸ t); **Rich sulfide ore (crust, 2.3% copper, 2.0 × 10¹⁵ t)**; Lean sulfide ore (lava plains, 0.49% copper, 5.5 × 10¹⁴ t); Lean rare-earth ore (crust, 0.075% rare earths, 3.5 × 10¹⁵ t); Lean uranium ore (crust, 0.0028% uranium, 2.9 × 10¹⁵ t); **Rich platinum-group ore (crust, 5.7 g/t platinum group, 1.3 × 10¹⁵ t)**; **Rich phosphate (old sea beds, 9.6% phosphorus, 5.8 × 10¹³ t)**; Lean phosphate (crust, 2.5% phosphorus, 4.0 × 10¹⁵ t); Salts (old sea beds, 8.3% of the body, 5.0 × 10¹³ t) |
| ↳ Vevindir IV a | Silicate rock (whole body, 66% of the body, 2.5 × 10¹⁴ t); Lean iron-nickel (whole body, 5.2% metal, 3.8 × 10¹⁴ t) |
| **Vevindir V** | Carbon dioxide (air, 91% of the air, 3.0 × 10¹⁶ t); Nitrogen (air, 9.4% of the air, 3.1 × 10¹⁵ t); Silicate rock (crust, 68% of the body, 1.1 × 10¹⁸ t); **Rich sulfide ore (crust, 7.5% copper, 1.5 × 10¹⁵ t)**; **Rich platinum-group ore (crust, 7.5 g/t platinum group, 1.0 × 10¹⁵ t)**; Lean phosphate (crust, 1.1% phosphorus, 1.8 × 10¹⁵ t) |
| **Vevindir VI** | Carbon dioxide (air, 91% of the air, 1.7 × 10¹⁷ t); Nitrogen (air, 9.1% of the air, 1.7 × 10¹⁶ t); Silicate rock (crust, 68% of the body, 2.1 × 10¹⁸ t); **Rich sulfide ore (crust, 6.3% copper, 2.7 × 10¹⁵ t)**; Lean phosphate (crust, 2% phosphorus, 7.4 × 10¹⁴ t) |
| ↳ Vevindir VII a | Water ice (whole body, 64% of the body, 4.7 × 10¹⁴ t); Carbonaceous rock (whole body, 1% carbon, 2.6 × 10¹⁴ t) |
| ↳ Vevindir VIII a | Water ice (surface ice, 61% of the body, 6.0 × 10¹⁵ t) |
| ↳ Vevindir VIII b | Water ice (whole body, 63% of the body, 3.1 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 1.8 × 10¹³ t); Salts (whole body, 34% of the body, 9.9 × 10¹¹ t) |
| **Vevindir IX** | Water ice (surface ice, 63% of the body, 1.1 × 10¹⁸ t); Carbon dioxide (surface ice, 3.3% of the body, 6.0 × 10¹⁶ t); Methane (air, 5% of the air, 2.3 × 10¹⁴ t); Lean ammonia (surface ice, 1.1% of the ice, 1.2 × 10¹⁸ t); Nitrogen (air, 95% of the air, 4.4 × 10¹⁵ t) |

### Belts and small bodies

No belts.

Named small bodies: 3 asteroids, 10 comets (stray: asteroid 3, comet: comet 10); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Vevindir A-1 | asteroid, stray | 3.99 AU, 0.62 | 28 | none | Water ice (whole body, 53% of the body, 5.9 × 10¹³ t); Carbonaceous rock (whole body, 1.3% carbon, 5.2 × 10¹³ t) |
| Vevindir A-2 | asteroid, stray | 3.27 AU, 0.27 | 16 | none | Water ice (whole body, 54% of the body, 1.0 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 8.6 × 10¹² t) |
| Vevindir C-1 | comet, comet | 11.8 AU, 0.79 | 14 | none | Water ice (whole body, 64% of the body, 7.8 × 10¹² t); Lean ammonia (whole body, 0.94% of the ice, 8.1 × 10¹² t); Carbonaceous rock (whole body, 1% carbon, 4.1 × 10¹² t) |
| Vevindir C-2 | comet, comet | 10.5 AU, 0.71 | 11 | none | Water ice (whole body, 63% of the body, 3.3 × 10¹² t); Carbonaceous rock (whole body, 8% carbon, 1.9 × 10¹² t) |
| Vevindir A-3 | asteroid, stray | 3.43 AU, 0.48 | 8.2 | none | Water ice (whole body, 66% of the body, 1.6 × 10¹² t); Carbonaceous rock (whole body, 1.5% carbon, 8.3 × 10¹¹ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Vevindir I**: 319 yr: A core formed at 0.24 AU, 0.221 M⊕ of solids · 10 Myr: Volcanoes became active · 42 Myr: Asteroids and comets brought water, 1.89e-4 M⊕ · 115 Myr: The last of the water escaped to space · 179 Myr: The last of the atmosphere was lost · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 4.0 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 894 km
- **Vevindir II**: 7.4 kyr: A core formed at 0.44 AU, 0.668 M⊕ of solids · 10 Myr: Volcanoes became active · 26 Myr: Asteroids and comets brought water, 5.91e-4 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 544 Myr: The last of the water escaped to space · 5.0 Gyr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1022 km
- **Vevindir III**: 26 kyr: A core formed at 0.84 AU, 1.04 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 16 Myr: Asteroids and comets brought water, 6.89e-4 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 544 Myr: The last of the water escaped to space · 1 large impact, the largest crater 225 km
- **Vevindir IV**: 135 kyr: A core formed at 1.24 AU, 0.793 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 32 Myr: Asteroids and comets brought water, 3.53e-4 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 848 Myr: Plate tectonics began · 1.1 Gyr: Simple life began in the seas · 3.2 Gyr: Life began to make oxygen · 3.2 Gyr: Oxygen from life made the water oxidising · 6.3 Gyr: Plate tectonics stopped · 1 large impact, the largest crater 317 km
- **Vevindir V**: 171 kyr: A core formed at 1.83 AU, 0.536 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 49 Myr: Asteroids and comets brought water, 1.81e-5 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.6 Gyr: Plate tectonics began · 5.0 Gyr: Plate tectonics stopped · 6.3 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 164 km
- **Vevindir VI**: 1.2 Myr: A core formed at 3.06 AU, 1.77 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 74 Myr: Plate tectonics began · 76 Myr: Asteroids and comets brought water, 2.00e-5 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2 large impacts, the largest crater 625 km
- **Vevindir VII**: 1.4 Myr: A core formed at 5.05 AU, 8.02 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 355 km
- **Vevindir VIII**: 8.5 Myr: A core formed at 8.16 AU, 16.3 M⊕ of solids · 8.5 Myr: It gathered gas into an ice giant of 17.7 M⊕
- Vevindir VIII a: 10 Myr: An ocean formed under the ice · 1.1 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 751 km
- **Vevindir IX**: 30 Myr: A core formed at 16.12 AU, 4.15 M⊕ of solids · 30 Myr: Volcanoes became active · 30 Myr: An ocean formed under the ice · 1 large impact, the largest crater 1375 km

<a id="16c-13"></a>

## Drusorir (`16c-13`)

Seed `16c-13` · generator 11 · age 6.72 Gyr · migration: None

Drusorir is a K (orange dwarf) star of 0.72 M☉, 6.72 Gyr old, with 12 planets (7 rocky, 4 icy and 1 sub-Neptune), 4 moons (2 large enough to have a world), 5 asteroids, 5 comets. The planets stayed about where they formed. Of note: surface water on Drusorir VI; surface life on Drusorir VII; oceans under ice on Drusorir VIII, Drusorir X, Drusorir XI and Drusorir XII; 0.1 bar or more of nitrogen on Drusorir VI, Drusorir VII, Drusorir VIII, Drusorir X and Drusorir XI; active volcanoes on Drusorir VII; rings round Drusorir IX.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.717 M☉ |
| Luminosity | 0.223 L☉ |
| Radius | 0.766 R☉ |
| Temperature | 4533 K |
| Age; main-sequence lifetime | 6.72 Gyr; 32.10 Gyr |
| Metallicity | 0.93 × Sun |
| Early heat (²⁶Al) | 2.99 × Sun |
| Element mix (× Sun) | phosphorus 1.03, sulfur 0.68, C/O 0.82, uranium and thorium 0.96 |
| Disk | 0.0031 M☉, 0.019 AU to 42.3 AU, gas gone at 1.9 Myr |
| Ice lines | water 1.28 AU, ammonia 5.13 AU, carbon dioxide 5.79 AU, methane 41.2 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Drusorir I** | rocky, locked | 0.037 AU | 0.000 | 4.2° | 3.08 d | 0.142 M⊕ | 3,731 | 3.90 | 909 K | 63% rock, 37% iron |
| **Drusorir II** | rocky, locked | 0.062 AU | 0.000 | 3.5° | 6.7 d | 0.403 M⊕ | 5,006 | 4.58 | 702 K | 69% rock, 31% iron |
| **Drusorir III** | rocky, locked | 0.091 AU | 0.089 | 2.2° | 11.8 d | 0.0794 M⊕ | 3,185 | 3.50 | 582 K | 63% rock, 37% iron |
| **Drusorir IV** | rocky, locked | 0.19 AU | 0.133 | 1.7° | 36.2 d | 0.35 M⊕ | 4,800 | 4.52 | 401 K | 67% rock, 33% iron |
| **Drusorir V** | rocky, locked | 0.38 AU | 0.040 | 2.6° | 99.5 d | 0.365 M⊕ | 4,794 | 4.73 | 286 K | 61% rock, 39% iron |
| **Drusorir VI** | rocky | 0.69 AU | 0.020 | 5.4° | 248 d | 0.39 M⊕ | 4,980 | 4.50 | 211 K | 71% rock, 29% iron |
| ↳ Drusorir VI a | impact moon | 55.2 Rp (274,938 km) | 0.005 | 5.6° | 26.5 d | 1.6 × 10²² kg (0.00266 M⊕) | 1,036 | 3.41 |  | 94% rock, 6% iron |
| **Drusorir VII** | rocky | 1.22 AU | 0.097 | 3.0° | 582 d | 1.05 M⊕ | 6,404 | 5.72 | 159 K | 62% rock, 38% iron |
| ↳ Drusorir VII a | impact moon | 36.6 Rp (234,406 km) | 0.022 | 13.2° | 12.6 d | 1.1 × 10²³ kg (0.0185 M⊕) | 1,969 | 3.45 |  | 92% rock, 8% iron |
| **Drusorir VIII** | icy | 1.76 AU | 0.103 | 3.7° | 2.76 yr | 0.973 M⊕ | 8,013 | 2.70 | 132 K | 52% water, 34% rock, 15% iron |
| **Drusorir IX** | sub-Neptune | 3.24 AU | 0.049 | 4.3° | 6.89 yr | 4.4 M⊕ | 17,773 | 1.12 | 97 K | 62% water, 26% rock, 10% iron, 2% gas; hydrogen envelope 2.3% of the mass |
| **Drusorir X** | icy | 4.21 AU | 0.039 | 2.4° | 10.2 yr | 2.88 M⊕ | 11,131 | 2.97 | 85 K | 63% water, 25% rock, 13% iron |
| **Drusorir XI** | icy | 6.96 AU | 0.039 | 2.4° | 21.7 yr | 3.45 M⊕ | 12,164 | 2.73 | 66 K | 58% water, 22% rock, 12% other ices, 8% iron |
| ↳ Drusorir XI a | capture moon, small | 141 Rp (1,717,325 km) | 0.145 | 55.0° | 140 d | 4.0 × 10¹⁷ kg | 44 | 1.13 |  | 49% water, 26% rock, 15% iron, 10% other ices |
| ↳ Drusorir XI b | capture moon, small | 268 Rp (3,258,712 km) | 0.239 | 130.8° | 365 d | 1.3 × 10¹⁵ kg | 6.4 | 1.14 |  | 47% water, 31% rock, 12% iron, 9% other ices |
| **Drusorir XII** | icy | 11.6 AU | 0.054 | 1.8° | 46.8 yr | 3.36 M⊕ | 11,624 | 3.05 | 51 K | 50% water, 29% rock, 11% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Drusorir I** | cratered | about 3.7 billion years | None | 963 K | none | none |  | none | 0.03 × Earth’s, radioactive |  |  |
| **Drusorir II** | cratered | about 1.4 billion years | None | 743 K | none | none |  | none | 0.16 × Earth’s, radioactive |  |  |
| **Drusorir III** | cratered | about 4.5 billion years | None | 617 K | none | none |  | none | 0.01 × Earth’s, radioactive |  |  |
| **Drusorir IV** | cratered | about 1.8 billion years | None | 424 K | none | polar caps |  | none | 0.13 × Earth’s, radioactive |  |  |
| **Drusorir V** | cratered | about 1.9 billion years | None | 303 K | none | polar caps |  | none | 0.12 × Earth’s, radioactive |  |  |
| **Drusorir VI** | continental | renewed today | Carbon dioxide, 37.2 bar, with 6.1% steam and 1.1% nitrogen | 397 K | surface | none |  | none | 0.15 × Earth’s, radioactive |  |  |
| ↳ Drusorir VI a | cratered | about 6.3 billion years | Steam, 0.042 mbar | 224 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Drusorir VII** | volcanic | renewed today | Carbon dioxide, 32.0 bar, with 4.8% nitrogen | 288 K | none | none | yes | simple | 0.44 × Earth’s, radioactive |  |  |
| ↳ Drusorir VII a | cratered | about 5.3 billion years | None | 168 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Drusorir VIII** | icy | renewed today | Nitrogen, 3.03 bar, with 5% methane | 131 K | under ice | global |  | none | 0.23 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Drusorir IX** | gaseous |  | Hydrogen (no surface) | 146 K at 1 bar | none | none |  | none | 0.39 × Earth’s, radioactive | separated into rock and ice |  |
| **Drusorir X** | icy | renewed today | Nitrogen, 1.01 bar | 84 K | under ice | global |  | none | 0.31 × Earth’s, radioactive | separated into rock and ice |  |
| **Drusorir XI** | icy | renewed today | Nitrogen, 0.141 bar | 63 K | under ice | global |  | none | 0.28 × Earth’s, radioactive | separated into rock and ice |  |
| **Drusorir XII** | icy | renewed today | Nitrogen, 4.38 mbar | 49 K | under ice | global |  | none | 0.40 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Drusorir I** | A planet of cratered rock |  |  |
| **Drusorir II** | A planet of cratered rock |  |  |
| **Drusorir III** | A planet of cratered rock |  |  |
| **Drusorir IV** | A planet of cratered rock |  |  |
| **Drusorir V** | A planet of cratered rock |  |  |
| **Drusorir VI** | A planet under 37.2 bar of carbon dioxide, with oceans and continents |  |  |
| ↳ Drusorir VI a | A moon of cratered rock, with a trace of steam |  |  |
| **Drusorir VII** | A volcanic planet under 32.0 bar of carbon dioxide |  |  |
| ↳ Drusorir VII a | A moon of cratered rock |  |  |
| **Drusorir VIII** | A hazy planet under 3.03 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Drusorir IX** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.0 planet radii, origin: dust, 1.2 × 10¹⁰ kg, τ 0.0000015 |
| **Drusorir X** | A large planet under 1.01 bar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Drusorir XI** | A large planet under 0.141 bar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Drusorir XII** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Drusorir I** | Silicate rock (crust, 63% of the body, 5.2 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.89% copper, 1.3 × 10¹⁵ t) |
| **Drusorir II** | Silicate rock (crust, 69% of the body, 9.4 × 10¹⁷ t) |
| **Drusorir III** | Silicate rock (crust, 63% of the body, 3.8 × 10¹⁷ t); Lean rare-earth ore (crust, 0.054% rare earths, 6.4 × 10¹⁴ t); Lean uranium ore (crust, 0.0019% uranium, 1.7 × 10¹⁴ t) |
| **Drusorir IV** | Water ice (polar craters, 14% of the body, 2.8 × 10¹¹ t); Silicate rock (crust, 67% of the body, 8.7 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.69% copper, 5.0 × 10¹⁴ t); Lean rare-earth ore (crust, 0.2% rare earths, 2.7 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 2.2 × 10¹⁵ t); Lean phosphate (crust, 4.1% phosphorus, 2.9 × 10¹⁴ t) |
| **Drusorir V** | Water ice (polar craters, 2.4% of the body, 2.9 × 10¹¹ t); Silicate rock (crust, 61% of the body, 8.7 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.66% copper, 4.2 × 10¹⁴ t); Lean rare-earth ore (crust, 0.13% rare earths, 3.4 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 2.4 × 10¹⁵ t); Salts (old sea beds, 7% of the body, 1.9 × 10¹³ t) |
| **Drusorir VI** | Carbon dioxide (air, 99% of the air, 1.7 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 2.1 × 10¹⁵ t); Silicate rock (crust, 71% of the body, 9.4 × 10¹⁷ t); Lean rare-earth ore (crust, 0.15% rare earths, 1.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0094% uranium, 1.8 × 10¹⁵ t); Salts (old sea beds, 27% of the body, 1.4 × 10¹³ t) |
| ↳ Drusorir VI a | Silicate rock (crust, 94% of the body, 4.0 × 10¹⁶ t) |
| **Drusorir VII** | Carbon dioxide (air, 95% of the air, 1.5 × 10¹⁷ t); Nitrogen (air, 4.8% of the air, 7.7 × 10¹⁵ t); Silicate rock (crust, 62% of the body, 1.5 × 10¹⁸ t); **Rich sulfide ore (crust, 2.2% copper, 7.8 × 10¹⁴ t)**; Lean sulfide ore (impact crater, 0.32% copper, 5.0 × 10¹¹ t); Lean rare-earth ore (crust, 0.078% rare earths, 3.4 × 10¹⁵ t); Lean uranium ore (crust, 0.0011% uranium, 3.5 × 10¹⁵ t); **Rich phosphate (old sea beds, 11% phosphorus, 3.7 × 10¹³ t)** |
| ↳ Drusorir VII a | Silicate rock (crust, 92% of the body, 1.5 × 10¹⁷ t); Lean light-metal ore (crust, 5.3% light metals, 1.4 × 10¹⁴ t); Lean phosphate (crust, 5% phosphorus, 6.3 × 10¹³ t) |
| **Drusorir VIII** | Water ice (surface ice, 52% of the body, 3.9 × 10¹⁷ t); Methane (air, 5% of the air, 2.0 × 10¹⁵ t); Nitrogen (air, 95% of the air, 3.8 × 10¹⁶ t); Salts (ocean under ice, 6.2% of the body, 8.1 × 10¹⁸ t) |
| **Drusorir X** | Water ice (surface ice, 63% of the body, 9.1 × 10¹⁷ t); Methane (surface ice, 0.1% of the body, 1.4 × 10¹⁵ t); Nitrogen (air, 100% of the air, 1.7 × 10¹⁶ t) |
| **Drusorir XI** | Water ice (surface ice, 53% of the body, 9.2 × 10¹⁷ t); Carbon dioxide (surface ice, 15% of the body, 2.5 × 10¹⁷ t); Lean ammonia (surface ice, 0.9% of the ice, 1.2 × 10¹⁸ t); Nitrogen (air, 100% of the air, 2.8 × 10¹⁵ t) |
| ↳ Drusorir XI a | Water ice (whole body, 46% of the body, 1.8 × 10¹⁴ t); Carbon dioxide (whole body, 11% of the body, 4.6 × 10¹³ t); Lean ammonia (whole body, 0.79% of the ice, 2.4 × 10¹⁴ t); Carbonaceous rock (whole body, 3% carbon, 1.7 × 10¹⁴ t); Salts (whole body, 50% of the body, 8.1 × 10¹² t) |
| ↳ Drusorir XI b | Water ice (whole body, 46% of the body, 5.9 × 10¹¹ t); Carbon dioxide (whole body, 9.1% of the body, 1.1 × 10¹¹ t); Lean ammonia (whole body, 0.55% of the ice, 7.2 × 10¹¹ t); Carbonaceous rock (whole body, 1% carbon, 5.5 × 10¹¹ t) |
| **Drusorir XII** | Water ice (surface ice, 57% of the body, 9.0 × 10¹⁷ t); Carbon dioxide (surface ice, 2% of the body, 3.2 × 10¹⁶ t); Lean ammonia (surface ice, 1.4% of the ice, 9.4 × 10¹⁷ t); Nitrogen (surface ice, 84% of the body, 6.5 × 10¹⁶ t); Salts (ocean under ice, 13% of the body, 1.7 × 10¹⁹ t) |

### Belts and small bodies

No belts.

Named small bodies: 5 asteroids, 5 comets (stray: asteroid 5, comet: comet 5); 4 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Drusorir A-1 | asteroid, stray | 1.29 AU, 0.32 | 37 | partial | Water ice (whole body, 61% of the body, 1.4 × 10¹⁴ t); Carbonaceous rock (whole body, 6% carbon, 8.7 × 10¹³ t) |
| Drusorir C-1 | comet, comet | 11.9 AU, 0.79 | 18 | none | Water ice (whole body, 65% of the body, 1.5 × 10¹³ t); Carbon dioxide (whole body, 3.4% of the body, 7.5 × 10¹¹ t); Lean ammonia (whole body, 0.98% of the ice, 1.6 × 10¹³ t); Carbonaceous rock (whole body, 1% carbon, 6.8 × 10¹² t) |
| Drusorir A-2 | asteroid, stray | 1.40 AU, 0.69 | 13 | partial | Water ice (whole body, 61% of the body, 5.6 × 10¹² t); Carbonaceous rock (whole body, 1.7% carbon, 3.7 × 10¹² t); Salts (whole body, 25% of the body, 1.9 × 10¹¹ t) |
| Drusorir C-2 | comet, comet | 13.1 AU, 0.95 | 12 | none | Water ice (whole body, 57% of the body, 4.5 × 10¹² t); Carbon dioxide (whole body, 3.8% of the body, 3.0 × 10¹¹ t); Lean ammonia (whole body, 1% of the ice, 4.9 × 10¹² t); Carbonaceous rock (whole body, 1% carbon, 3.1 × 10¹² t) |
| Drusorir A-3 | asteroid, stray | 1.06 AU, 0.58 | 11 | partial | Carbonaceous rock (whole body, 1.4% carbon, 2.5 × 10¹² t); Salts (whole body, 14% of the body, 1.3 × 10¹¹ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Drusorir I**: 1 yr: A core formed at 0.037 AU, 0.142 M⊕ of solids · 10 Myr: Volcanoes became active · 25 Myr: The last of the water escaped to space · 38 Myr: The last of the atmosphere was lost · 39 Myr: The star's tides rounded its orbit from e 0.081 to 0.000 · 40 Myr: Asteroids and comets brought water, 4.65e-5 M⊕ · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.4 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 179 km
- **Drusorir II**: 13 yr: A core formed at 0.062 AU, 0.403 M⊕ of solids · 10 Myr: Volcanoes became active · 64 Myr: Asteroids and comets brought water, 1.48e-4 M⊕ · 118 Myr: The last of the water escaped to space · 185 Myr: The last of the atmosphere was lost · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 701 Myr: The star's tides rounded its orbit from e 0.096 to 0.000 · 5.4 Gyr: The volcanoes fell silent
- **Drusorir III**: 29 yr: A core formed at 0.091 AU, 0.0794 M⊕ of solids · 10 Myr: Volcanoes became active · 16 Myr: Asteroids and comets brought water, 1.04e-5 M⊕ · 38 Myr: The last of the water escaped to space · 60 Myr: The last of the atmosphere was lost · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.7 Gyr: The volcanoes fell silent · 6.7 Gyr: The star's tides rounded its orbit from e 0.138 to 0.089
- **Drusorir IV**: 166 yr: A core formed at 0.19 AU, 0.350 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 75 Myr: Asteroids and comets brought water, 9.16e-5 M⊕ · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 454 Myr: The last of the water escaped to space · 712 Myr: The last of the atmosphere was lost · 5.4 Gyr: The volcanoes fell silent · 6.7 Gyr: Ice gathered in craters at the poles that never see the sun
- **Drusorir V**: 11 kyr: A core formed at 0.38 AU, 0.365 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 12 Myr: Asteroids and comets brought water, 1.81e-5 M⊕ · 13 Myr: The oceans boiled in a runaway greenhouse · 290 Myr: The last of the water escaped to space · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 5.4 Gyr: The volcanoes fell silent · 5.4 Gyr: The last of the atmosphere was lost · 6.7 Gyr: Ice gathered in craters at the poles that never see the sun · 3 large impacts, the largest crater 343 km
- **Drusorir VI**: 47 kyr: A core formed at 0.69 AU, 0.390 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 98 Myr: Asteroids and comets brought water, 6.11e-5 M⊕ · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 5.4 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1471 km
- Drusorir VI a: 20 Myr: Volcanoes became active · 20 Myr: An atmosphere gathered · 454 Myr: The volcanoes fell silent · 1 large impact, the largest crater 108 km
- **Drusorir VII**: 86 kyr: A core formed at 1.22 AU, 1.05 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 18 Myr: Asteroids and comets brought water, 2.78e-5 M⊕ · 363 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 454 Myr: Plate tectonics began · 1.1 Gyr: Simple life began in the seas · 6.7 Gyr: Plate tectonics stopped · 2 large impacts, the largest crater 605 km
- Drusorir VII a: 94 Myr: Volcanoes became active · 363 Myr: The last of the atmosphere was lost · 454 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.4 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 120 km
- **Drusorir VIII**: 72 kyr: A core formed at 1.76 AU, 0.973 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 6.7 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 453 km
- **Drusorir IX**: 896 kyr: A core formed at 3.24 AU, 4.30 M⊕ of solids · 10 Myr: An ocean formed under the ice
- **Drusorir X**: 3.1 Myr: A core formed at 4.21 AU, 2.88 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 3 large impacts, the largest crater 1116 km
- **Drusorir XI**: 11 Myr: A core formed at 6.96 AU, 3.45 M⊕ of solids · 13 Myr: Volcanoes became active · 13 Myr: An ocean formed under the ice · 6.7 Gyr: The volcanoes fell silent
- **Drusorir XII**: 30 Myr: A core formed at 11.62 AU, 3.36 M⊕ of solids · 31 Myr: Volcanoes became active · 31 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 1140 km

<a id="16c-14"></a>

## Ilader (`16c-14`)

Seed `16c-14` · generator 11 · age 9.61 Gyr · migration: None

Ilader is an M (red dwarf) star of 0.28 M☉, 9.61 Gyr old, with 14 planets (5 rocky, 8 icy and 1 sub-Neptune), 4 moons (0 large enough to have a world), 29 asteroids, 5 comets. The planets stayed about where they formed. Of note: oceans under ice on Ilader VI, Ilader VII, Ilader VIII, Ilader IX, Ilader X, Ilader XII, Ilader XIII and Ilader XIV; 0.1 bar or more of nitrogen on Ilader VI, Ilader VII, Ilader VIII and Ilader IX; rings round Ilader XI and Ilader XIV.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.281 M☉ |
| Luminosity | 0.00992 L☉ |
| Radius | 0.363 R☉ |
| Temperature | 3025 K |
| Age; main-sequence lifetime | 9.61 Gyr; 283.72 Gyr |
| Metallicity | 0.95 × Sun |
| Early heat (²⁶Al) | 0.37 × Sun |
| Element mix (× Sun) | phosphorus 1.12, sulfur 0.86, C/O 0.82, uranium and thorium 0.88 |
| Disk | 0.004 M☉, 0.008 AU to 25.7 AU, gas gone at 2.4 Myr |
| Ice lines | water 0.27 AU, ammonia 1.08 AU, carbon dioxide 1.22 AU, methane 8.68 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Ilader I** | rocky, locked | 0.018 AU | 0.000 | 3.8° | 1.73 d | 0.106 M⊕ | 3,512 | 3.47 | 592 K | 72% rock, 28% iron |
| **Ilader II** | rocky, locked | 0.035 AU | 0.000 | 2.8° | 4.54 d | 0.18 M⊕ | 4,045 | 3.87 | 429 K | 71% rock, 29% iron |
| **Ilader III** | rocky, locked | 0.060 AU | 0.007 | 4.9° | 10.1 d | 0.138 M⊕ | 3,746 | 3.75 | 329 K | 68% rock, 32% iron |
| **Ilader IV** | rocky, locked | 0.090 AU | 0.059 | 1.3° | 18.6 d | 0.157 M⊕ | 3,884 | 3.83 | 268 K | 69% rock, 31% iron |
| **Ilader V** | rocky, locked | 0.19 AU | 0.019 | 2.7° | 56.2 d | 0.21 M⊕ | 4,229 | 3.96 | 185 K | 72% rock, 28% iron |
| **Ilader VI** | icy, locked | 0.30 AU | 0.033 | 3.3° | 113 d | 1.18 M⊕ | 8,411 | 2.83 | 147 K | 52% water, 33% rock, 15% iron |
| **Ilader VII** | icy, locked | 0.40 AU | 0.092 | 0.9° | 172 d | 0.328 M⊕ | 6,235 | 1.93 | 128 K | 63% water, 26% rock, 11% iron |
| **Ilader VIII** | icy | 0.63 AU | 0.123 | 2.6° | 347 d | 1.1 M⊕ | 8,582 | 2.47 | 101 K | 63% water, 25% rock, 12% iron |
| **Ilader IX** | icy | 1.05 AU | 0.072 | 0.8° | 746 d | 1.23 M⊕ | 8,388 | 2.96 | 78 K | 51% water, 31% rock, 18% iron |
| ↳ Ilader IX a | capture moon, small | 47.6 Rp (399,475 km) | 0.499 | 26.2° | 26.3 d | 1.0 × 10¹⁸ kg | 63 | 1.01 |  | 57% water, 21% rock, 11% other ices, 11% iron |
| **Ilader X** | icy | 1.61 AU | 0.088 | 1.1° | 3.85 yr | 1.44 M⊕ | 9,428 | 2.45 | 63 K | 56% water, 22% rock, 11% other ices, 10% iron |
| **Ilader XI** | sub-Neptune | 2.67 AU | 0.064 | 6.3° | 8.23 yr | 4.49 M⊕ | 15,666 | 1.66 | 49 K | 57% water, 20% rock, 11% other ices, 11% iron, 1% gas; hydrogen envelope 1.2% of the mass |
| ↳ Ilader XI a | capture moon, small | 197 Rp (3,082,831 km) | 0.118 | 135.2° | 294 d | 1.7 × 10¹⁸ kg | 72 | 1.10 |  | 51% water, 23% rock, 15% iron, 10% other ices |
| **Ilader XII** | icy | 3.80 AU | 0.055 | 3.1° | 14 yr | 2.5 M⊕ | 10,664 | 2.94 | 41 K | 48% water, 32% rock, 11% iron, 10% other ices |
| ↳ Ilader XII a | capture moon, small | 71.9 Rp (766,904 km) | 0.164 | 51.9° | 49 d | 7.0 × 10¹⁵ kg | 12 | 1.05 |  | 54% water, 25% rock, 11% iron, 11% other ices |
| ↳ Ilader XII b | capture moon, small | 132 Rp (1,404,412 km) | 0.482 | 28.9° | 121 d | 2.7 × 10¹⁶ kg | 18 | 1.10 |  | 50% water, 29% rock, 11% iron, 10% other ices |
| **Ilader XIII** | icy | 6.14 AU | 0.047 | 4.1° | 28.7 yr | 3.76 M⊕ | 12,262 | 2.91 | 32 K | 55% water, 24% rock, 11% other ices, 9% iron |
| **Ilader XIV** | icy | 8.33 AU | 0.046 | 2.4° | 45.3 yr | 0.407 M⊕ | 6,395 | 2.22 | 28 K | 49% water, 25% rock, 16% iron, 10% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Ilader I** | cratered | about 6.8 billion years | None | 627 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Ilader II** | cratered | about 5.9 billion years | None | 454 K | none | polar caps |  | none | 0.01 × Earth’s, radioactive |  |  |
| **Ilader III** | cratered | about 6.5 billion years | None | 348 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Ilader IV** | cratered | about 6.2 billion years | None | 284 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Ilader V** | old ice | about 5.6 billion years | None | 195 K | none | global, polar caps, under the soil |  | none | 0.01 × Earth’s, radioactive |  |  |
| **Ilader VI** | icy | renewed today | Nitrogen, 2.88 bar | 146 K | under ice | global |  | none | 0.12 × Earth’s, radioactive | separated into rock and ice |  |
| **Ilader VII** | old ice | about 4.4 billion years | Nitrogen, 0.878 bar, with 5% methane | 125 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Ilader VIII** | icy | about 520 million years | Nitrogen, 2.48 bar, with 5% methane | 100 K | under ice | global |  | none | 0.09 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Ilader IX** | icy | renewed today | Nitrogen, 0.566 bar, with 5% methane | 76 K | under ice | global |  | none | 0.12 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Ilader X** | icy | about 360 million years | Nitrogen, 50.7 mbar | 60 K | under ice | global |  | none | 0.09 × Earth’s, radioactive | separated into rock and ice |  |
| **Ilader XI** | gaseous |  | Hydrogen (no surface) | 74 K at 1 bar | none | none |  | none | 0.14 × Earth’s, radioactive | separated into rock and ice |  |
| **Ilader XII** | icy | renewed today | Nitrogen, 0.064 mbar | 39 K | under ice | global |  | none | 0.18 × Earth’s, radioactive | separated into rock and ice |  |
| **Ilader XIII** | icy | renewed today | None | 31 K | under ice | global |  | none | 0.16 × Earth’s, radioactive | separated into rock and ice |  |
| **Ilader XIV** | old ice | about 4 billion years | None | 26 K | under ice | global |  | none | 0.02 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Ilader I** | A planet of cratered rock |  |  |
| **Ilader II** | A planet of cratered rock |  |  |
| **Ilader III** | A planet of cratered rock |  |  |
| **Ilader IV** | A planet of cratered rock |  |  |
| **Ilader V** | A planet of old ice |  |  |
| **Ilader VI** | A planet under 2.88 bar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Ilader VII** | A hazy planet under 0.878 bar of nitrogen, with an ocean under old ice, methane rising from below now |  |  |
| **Ilader VIII** | A hazy planet under 2.48 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Ilader IX** | A hazy planet under 0.566 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Ilader X** | A planet under 50.7 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Ilader XI** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 1.8 × 10⁸ kg, τ 0.0000025 |
| **Ilader XII** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| **Ilader XIII** | A large planet with an ocean under young ice, separated into rock and ice |  |  |
| **Ilader XIV** | A planet with an ocean under old ice, separated into rock and ice |  | Faint ice rings, 1.3 to 2.2 planet radii, origin: impact debris, 9.5 × 10⁶ kg, τ 0.000002 |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Ilader I** | Silicate rock (crust, 72% of the body, 4.6 × 10¹⁷ t) |
| **Ilader II** | Water ice (polar craters, 18% of the body, 1.5 × 10¹¹ t); Silicate rock (crust, 71% of the body, 6.2 × 10¹⁷ t); Lean sulfide ore (lava plains, 1.1% copper, 6.5 × 10¹⁴ t); Lean phosphate (crust, 4.6% phosphorus, 1.1 × 10¹⁵ t) |
| **Ilader III** | Silicate rock (crust, 68% of the body, 5.3 × 10¹⁷ t); Lean sulfide ore (impact crater, 0.96% copper, 9.8 × 10¹¹ t); Lean rare-earth ore (crust, 0.14% rare earths, 1.5 × 10¹⁵ t); Lean uranium ore (crust, 0.0011% uranium, 1.6 × 10¹⁵ t) |
| **Ilader IV** | Silicate rock (crust, 69% of the body, 5.7 × 10¹⁷ t); Lean rare-earth ore (crust, 0.076% rare earths, 1.2 × 10¹⁵ t); Lean uranium ore (crust, 0.0017% uranium, 7.1 × 10¹⁴ t); Lean phosphate (crust, 3.8% phosphorus, 6.3 × 10¹⁴ t) |
| **Ilader V** | Water ice (under the soil, 25% of the body, 4.8 × 10¹⁴ t); Water ice (polar craters, 20% of the body, 7.4 × 10¹¹ t) |
| **Ilader VI** | Water ice (surface ice, 52% of the body, 4.3 × 10¹⁷ t); Nitrogen (air, 100% of the air, 3.9 × 10¹⁶ t); Salts (ocean under ice, 22% of the body, 8.9 × 10¹⁸ t) |
| **Ilader VII** | Water ice (surface ice, 62% of the body, 2.8 × 10¹⁷ t); Methane (air, 5% of the air, 6.4 × 10¹⁴ t); Nitrogen (air, 95% of the air, 1.2 × 10¹⁶ t); Salts (ocean under ice, 9.5% of the body, 4.9 × 10¹⁸ t) |
| **Ilader VIII** | Water ice (surface ice, 63% of the body, 5.4 × 10¹⁷ t); Methane (air, 5% of the air, 1.9 × 10¹⁵ t); Methane (surface ice, 0.1% of the body, 8.6 × 10¹⁴ t); Nitrogen (air, 95% of the air, 3.7 × 10¹⁶ t) |
| **Ilader IX** | Water ice (surface ice, 51% of the body, 4.2 × 10¹⁷ t); Methane (surface ice, 0.1% of the body, 8.2 × 10¹⁴ t); Methane (air, 5% of the air, 3.6 × 10¹⁴ t); Nitrogen (air, 95% of the air, 6.9 × 10¹⁵ t) |
| ↳ Ilader IX a | Water ice (whole body, 61% of the body, 6.3 × 10¹⁴ t); Carbon dioxide (whole body, 6.1% of the body, 6.3 × 10¹³ t); Lean ammonia (whole body, 0.62% of the ice, 7.1 × 10¹⁴ t); Carbonaceous rock (whole body, 2.2% carbon, 3.2 × 10¹⁴ t); Salts (whole body, 7.8% of the body, 2.1 × 10¹³ t) |
| **Ilader X** | Water ice (surface ice, 56% of the body, 5.9 × 10¹⁷ t); Carbon dioxide (surface ice, 10% of the body, 1.0 × 10¹⁷ t); Lean ammonia (surface ice, 1.3% of the ice, 7.0 × 10¹⁷ t) |
| ↳ Ilader XI a | Water ice (whole body, 42% of the body, 7.3 × 10¹⁴ t); Carbon dioxide (whole body, 17% of the body, 2.9 × 10¹⁴ t); Lean ammonia (whole body, 0.51% of the ice, 1.0 × 10¹⁵ t); Carbonaceous rock (whole body, 2.6% carbon, 6.6 × 10¹⁴ t); Salts (whole body, 8.8% of the body, 3.4 × 10¹³ t) |
| **Ilader XII** | Water ice (surface ice, 49% of the body, 6.4 × 10¹⁷ t); Carbon dioxide (surface ice, 7.6% of the body, 1.0 × 10¹⁷ t); Methane (surface ice, 0.5% of the body, 6.7 × 10¹⁵ t); Lean ammonia (surface ice, 0.67% of the ice, 7.6 × 10¹⁷ t); Nitrogen (surface ice, 54% of the body, 2.6 × 10¹⁶ t); Salts (ocean under ice, 5.8% of the body, 1.4 × 10¹⁹ t) |
| ↳ Ilader XII a | Water ice (whole body, 55% of the body, 3.8 × 10¹² t); Carbon dioxide (whole body, 8.5% of the body, 5.9 × 10¹¹ t); Lean ammonia (whole body, 0.5% of the ice, 4.5 × 10¹² t); Carbonaceous rock (whole body, 5.1% carbon, 2.5 × 10¹² t); Salts (whole body, 9.8% of the body, 1.4 × 10¹¹ t) |
| ↳ Ilader XII b | Water ice (whole body, 47% of the body, 1.2 × 10¹³ t); Carbon dioxide (whole body, 12% of the body, 3.1 × 10¹² t); Lean ammonia (whole body, 1.4% of the ice, 1.6 × 10¹³ t); Carbonaceous rock (whole body, 2.9% carbon, 1.1 × 10¹³ t); Salts (whole body, 32% of the body, 5.3 × 10¹¹ t) |
| **Ilader XIII** | Water ice (surface ice, 62% of the body, 1.1 × 10¹⁸ t); Carbon dioxide (surface ice, 2.9% of the body, 5.0 × 10¹⁶ t); Methane (surface ice, 0.19% of the body, 3.4 × 10¹⁵ t); Lean ammonia (surface ice, 0.63% of the ice, 1.2 × 10¹⁸ t) |
| **Ilader XIV** | Water ice (surface ice, 51% of the body, 2.4 × 10¹⁷ t); Carbon dioxide (surface ice, 7.6% of the body, 3.6 × 10¹⁶ t); Methane (surface ice, 0.5% of the body, 2.4 × 10¹⁵ t); Lean ammonia (surface ice, 0.6% of the ice, 2.8 × 10¹⁷ t); Nitrogen (surface ice, 69% of the body, 1.8 × 10¹⁶ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 9.20 to 18.40 AU | kuiper | 0.005 M⊕ | 40 million / 350,000 / 88 | 186 km | 95% icy, 5% metal | 0.12, 5.7° |

Named small bodies: 29 asteroids, 5 comets (outer belt: asteroid 29, comet: comet 5); 2 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Ilader A-1 | asteroid, outer belt | 12.8 AU, 0.17 | 186 | none | Water ice (whole body, 54% of the body, 1.9 × 10¹⁶ t); Carbon dioxide (whole body, 6.9% of the body, 2.4 × 10¹⁵ t); Lean ammonia (whole body, 1.1% of the ice, 2.3 × 10¹⁶ t); Carbonaceous rock (whole body, 6.5% carbon, 1.2 × 10¹⁶ t) |
| Ilader A-2 | asteroid, outer belt | 9.60 AU, 0.07 | 164 | none | Water ice (whole body, 30% of the body, 7.4 × 10¹⁵ t); Carbon dioxide (whole body, 19% of the body, 4.7 × 10¹⁵ t); Methane (whole body, 13% of the body, 3.1 × 10¹⁵ t); Lean ammonia (whole body, 0.84% of the ice, 1.6 × 10¹⁶ t); Carbonaceous rock (whole body, 4.6% carbon, 8.8 × 10¹⁵ t) |
| Ilader A-3 | asteroid, outer belt | 18.1 AU, 0.15 | 99 | partial | Water ice (whole body, 53% of the body, 2.3 × 10¹⁵ t); Carbon dioxide (whole body, 6.4% of the body, 2.7 × 10¹⁴ t); Lean ammonia (whole body, 0.52% of the ice, 2.8 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 1.5 × 10¹⁵ t); Salts (whole body, 17% of the body, 8.5 × 10¹³ t) |
| Ilader A-4 | asteroid, outer belt | 14.6 AU, 0.13 | 82 | none | Water ice (whole body, 57% of the body, 1.3 × 10¹⁵ t); Carbon dioxide (whole body, 6.8% of the body, 1.6 × 10¹⁴ t); Methane (whole body, 4.5% of the body, 1.0 × 10¹⁴ t); Lean ammonia (whole body, 1.3% of the ice, 1.6 × 10¹⁵ t); Carbonaceous rock (whole body, 1% carbon, 7.0 × 10¹⁴ t) |
| Ilader A-5 | asteroid, outer belt | 9.58 AU, 0.04 | 69 | partial | Water ice (whole body, 51% of the body, 6.8 × 10¹⁴ t); Carbon dioxide (whole body, 12% of the body, 1.5 × 10¹⁴ t); Lean ammonia (whole body, 0.57% of the ice, 9.5 × 10¹⁴ t); Carbonaceous rock (whole body, 3.1% carbon, 3.8 × 10¹⁴ t); Salts (whole body, 19% of the body, 2.7 × 10¹³ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Ilader I**: 1 yr: A core formed at 0.018 AU, 0.106 M⊕ of solids · 4.0 Myr: The star's tides rounded its orbit from e 0.041 to 0.000 · 10 Myr: Volcanoes became active · 40 Myr: Asteroids and comets brought water, 4.19e-6 M⊕ · 41 Myr: The last of the water escaped to space · 66 Myr: The last of the atmosphere was lost · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.9 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 416 km
- **Ilader II**: 20 yr: A core formed at 0.035 AU, 0.180 M⊕ of solids · 10 Myr: Volcanoes became active · 47 Myr: Asteroids and comets brought water, 1.21e-5 M⊕ · 92 Myr: The star's tides rounded its orbit from e 0.035 to 0.000 · 135 Myr: The last of the water escaped to space · 217 Myr: The last of the atmosphere was lost · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.7 Gyr: The volcanoes fell silent · 9.6 Gyr: Ice gathered in craters at the poles that never see the sun · 2 large impacts, the largest crater 1172 km
- **Ilader III**: 37 yr: A core formed at 0.060 AU, 0.138 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 45 Myr: Asteroids and comets brought water, 4.39e-5 M⊕ · 349 Myr: The last of the water escaped to space · 349 Myr: The last of the atmosphere was lost · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.2 Gyr: The star's tides rounded its orbit from e 0.149 to 0.007 · 3.7 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 418 km
- **Ilader IV**: 164 yr: A core formed at 0.090 AU, 0.157 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 13 Myr: The oceans boiled in a runaway greenhouse · 32 Myr: Asteroids and comets brought water, 9.11e-6 M⊕ · 275 Myr: The last of the water escaped to space · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 710 Myr: The last of the atmosphere was lost · 3.7 Gyr: The volcanoes fell silent · 9.6 Gyr: The star's tides rounded its orbit from e 0.074 to 0.059
- **Ilader V**: 3.6 kyr: A core formed at 0.19 AU, 0.210 M⊕ of solids · 10 Myr: Volcanoes became active · 13 Myr: Asteroids and comets brought water, 2.51e-5 M⊕ · 349 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 900 Myr: The surface ice melted into seas · 1.4 Gyr: The surface water froze · 2.9 Gyr: The last of the atmosphere was lost · 4.7 Gyr: The volcanoes fell silent · 9.6 Gyr: Ice gathered in craters at the poles that never see the sun · 9.6 Gyr: The water of its wet past lies frozen under the soil · 1 large impact, the largest crater 108 km
- **Ilader VI**: 3.3 kyr: A core formed at 0.30 AU, 1.18 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 7.6 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1278 km
- **Ilader VII**: 5.1 kyr: A core formed at 0.40 AU, 0.328 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 2.3 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 572 km
- **Ilader VIII**: 37 kyr: A core formed at 0.63 AU, 1.10 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 6.0 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1473 km
- **Ilader IX**: 105 kyr: A core formed at 1.05 AU, 1.23 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 7.6 Gyr: The volcanoes fell silent
- **Ilader X**: 238 kyr: A core formed at 1.61 AU, 1.44 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 6.0 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 966 km
- **Ilader XI**: 1.8 Myr: A core formed at 2.67 AU, 4.43 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 1298 km
- **Ilader XII**: 4.0 Myr: A core formed at 3.80 AU, 2.50 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 13 Myr: The last of the atmosphere was lost · 442 Myr: An atmosphere gathered · 9.6 Gyr: The volcanoes fell silent
- **Ilader XIII**: 18 Myr: A core formed at 6.14 AU, 3.76 M⊕ of solids · 20 Myr: Volcanoes became active · 20 Myr: An ocean formed under the ice · 26 Myr: The last of the atmosphere was lost · 7.6 Gyr: The volcanoes fell silent · 2 large impacts, the largest crater 930 km
- **Ilader XIV**: 30 Myr: A core formed at 8.33 AU, 0.407 M⊕ of solids · 31 Myr: Debris thrown up round it settled into rings · 33 Myr: Volcanoes became active · 33 Myr: An ocean formed under the ice · 33 Myr: The last of the atmosphere was lost · 2.9 Gyr: The volcanoes fell silent · 3 large impacts, the largest crater 1791 km

<a id="16c-15"></a>

## Kreillirri (`16c-15`)

Seed `16c-15` · generator 11 · age 6.69 Gyr · migration: Grand tack (Kreillirri IV)

Kreillirri is an F (red giant) star of 1.15 M☉ that has left the main sequence, 6.69 Gyr old, with 7 planets (2 rocky, 1 sub-Neptune, 1 gas giant, 2 ice giants and 1 icy), 18 moons (13 large enough to have a world), 26 asteroids. A giant moved inward, then out again, and thinned the inner system. Of note: oceans under ice on Kreillirri VII, Kreillirri IV a, Kreillirri IV b, Kreillirri IV c and Kreillirri IV d; 0.1 bar or more of nitrogen on Kreillirri II; active volcanoes on Kreillirri I and Kreillirri II; resonant chains of moons round Kreillirri IV; rings round Kreillirri III, Kreillirri IV, Kreillirri V and Kreillirri VI.

### Star

|  |  |
| --- | --- |
| Type | F (red giant) |
| Phase | red giant, left the main sequence 618 Myr ago |
| Mass | 1.152 M☉ (1.153 on the main sequence) |
| Luminosity | 23 L☉ (1.9 on the main sequence) |
| Radius | 8.09 R☉ (1.08 on the main sequence) |
| Temperature | 4442 K (6505 K on the main sequence) |
| Age; main-sequence lifetime | 6.69 Gyr; 6.08 Gyr |
| Metallicity | 0.74 × Sun |
| Early heat (²⁶Al) | 0.36 × Sun |
| Element mix (× Sun) | phosphorus 0.77, sulfur 1.26, C/O 0.94, uranium and thorium 0.50 |
| Disk | 0.012 M☉, 0.093 AU to 49.6 AU, gas gone at 1.5 Myr |
| Ice lines | water 3.74 AU, ammonia 14.9 AU, carbon dioxide 16.9 AU, methane 120.0 AU |

- The star is past its prime and has swollen into a red giant.

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Kreillirri I** | rocky, locked | 0.30 AU | 0.144 | 3.1° | 55 d | 1.46 M⊕ | 7,116 | 5.76 | 1027 K | 71% rock, 29% iron |
| **Kreillirri II** | rocky, locked | 0.51 AU | 0.158 | 1.8° | 124 d | 1.6 M⊕ | 7,329 | 5.80 | 783 K | 73% rock, 27% iron |
| **Kreillirri III** | sub-Neptune | 1.07 AU | 0.181 | 3.1° | 378 d | 2.66 M⊕ | 12,742 | 1.83 | 541 K | 65% rock, 34% iron; hydrogen envelope 0.59% of the mass |
| ↳ Kreillirri III a | impact moon | 13.1 Rp (167,435 km) | 0.051 | 14.9° | 4.79 d | 3.4 × 10²³ kg (0.0565 M⊕) | 2,869 | 3.41 |  | 93% rock, 7% iron |
| **Kreillirri IV** | gas giant | 4.65 AU | 0.027 | 3.9° | 9.35 yr | 169 M⊕ | 73,437 | 0.61 | 259 K | 89% gas, 7% water, 2% rock, 2% iron |
| ↳ Kreillirri IV a | disk moon | 6.7 Rp (492,370 km) | 0.010 | 179.6° | 3.06 d | 4.2 × 10²¹ kg | 728 | 2.60 |  | 60% rock, 24% iron, 16% water |
| ↳ Kreillirri IV b | disk moon | 10.8 Rp (796,716 km) | 0.001 | 179.8° | 6.31 d | 2.2 × 10²² kg (0.00366 M⊕) | 1,528 | 1.46 |  | 55% water, 27% rock, 18% iron |
| ↳ Kreillirri IV c | disk moon | 17.5 Rp (1,287,088 km) | 0.010 | 179.0° | 12.9 d | 1.7 × 10²² kg (0.00287 M⊕) | 1,445 | 1.35 |  | 61% water, 26% rock, 13% iron |
| ↳ Kreillirri IV d | disk moon | 28.4 Rp (2,083,358 km) | 0.002 | 179.0° | 26.7 d | 6.4 × 10²¹ kg (0.00108 M⊕) | 1,042 | 1.36 |  | 60% water, 29% rock, 11% iron |
| **Kreillirri V** | ice giant | 11.2 AU | 0.099 | 4.8° | 35 yr | 27.4 M⊕ | 32,579 | 1.13 | 167 K | 52% water, 25% rock, 13% gas, 11% iron |
| ↳ Kreillirri V a | disk moon | 5.49 Rp (179,018 km) | 0.006 | 0.1° | 1.67 d | 2.1 × 10²¹ kg | 508 | 3.90 |  | 74% rock, 26% iron |
| ↳ Kreillirri V b | disk moon | 9.29 Rp (302,560 km) | 0.007 | 0.4° | 3.66 d | 1.4 × 10²¹ kg | 561 | 1.87 |  | 39% rock, 37% water, 24% iron |
| ↳ Kreillirri V c | disk moon | 15.1 Rp (492,914 km) | 0.010 | 0.7° | 7.61 d | 2.9 × 10²¹ kg | 770 | 1.50 |  | 51% water, 36% rock, 13% iron |
| ↳ Kreillirri V d | disk moon | 26.5 Rp (864,100 km) | 0.002 | 0.5° | 17.7 d | 2.1 × 10²¹ kg | 707 | 1.43 |  | 56% water, 30% rock, 14% iron |
| ↳ Kreillirri V e | capture moon, small | 175 Rp (5,701,373 km) | 0.182 | 120.1° | 300 d | 5.5 × 10¹⁶ kg | 23 | 1.04 |  | 64% water, 24% rock, 11% iron |
| ↳ Kreillirri V f | capture moon, small | 286 Rp (9,325,133 km) | 0.239 | 54.8° | 627 d | 6.2 × 10¹⁵ kg | 11 | 1.05 |  | 63% water, 26% rock, 10% iron |
| ↳ Kreillirri V g | capture moon, small | 331 Rp (10,772,304 km) | 0.361 | 57.3° | 778 d | 5.0 × 10¹⁵ kg | 10 | 1.14 |  | 56% water, 31% rock, 12% iron |
| **Kreillirri VI** | ice giant | 17.6 AU | 0.061 | 5.4° | 68.6 yr | 26.6 M⊕ | 26,696 | 1.99 | 133 K | 49% water, 27% rock, 10% other ices, 9% iron, 5% gas |
| ↳ Kreillirri VI a | disk moon | 5.03 Rp (134,244 km) | 0.001 | 0.1° | 1.1 d | 1.1 × 10²¹ kg | 405 | 3.87 |  | 74% rock, 26% iron |
| ↳ Kreillirri VI b | disk moon | 7.91 Rp (211,211 km) | 0.006 | 0.1° | 2.17 d | 1.9 × 10²¹ kg | 621 | 1.85 |  | 44% rock, 30% water, 19% iron, 6% other ices |
| ↳ Kreillirri VI c | disk moon | 16.8 Rp (449,081 km) | 0.001 | 0.1° | 6.72 d | 2.2 × 10²¹ kg | 727 | 1.38 |  | 50% water, 28% rock, 12% iron, 10% other ices |
| ↳ Kreillirri VI d | disk moon | 28 Rp (747,210 km) | 0.007 | 0.8° | 14.4 d | 5.6 × 10²¹ kg | 1,022 | 1.25 |  | 57% water, 23% rock, 11% other ices, 8% iron |
| ↳ Kreillirri VI e | capture moon, small | 267 Rp (7,140,221 km) | 0.163 | 56.0° | 426 d | 8.4 × 10¹⁷ kg | 58 | 1.04 |  | 55% water, 24% rock, 11% iron, 11% other ices |
| ↳ Kreillirri VI f | capture moon, small | 1150 Rp (30,727,450 km) | 0.342 | 164.8° | 10.4 yr | 5.4 × 10¹⁵ kg | 11 | 1.01 |  | 57% water, 22% rock, 11% other ices, 10% iron |
| **Kreillirri VII** | icy | 33.6 AU | 0.202 | 7.0° | 182 yr | 0.813 M⊕ | 8,021 | 2.25 | 97 K | 56% water, 22% rock, 11% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Kreillirri I** | volcanic | renewed today | Carbon dioxide, 0.151 bar, with 1.2% nitrogen | 1119 K | none | none | yes | none | 0.72 × Earth’s, radioactive |  |  |
| **Kreillirri II** | lava world | renewed today | Carbon dioxide, 226 bar, with 1.2% nitrogen | 2525 K | none | none | yes | none | 0.82 × Earth’s, radioactive |  |  |
| **Kreillirri III** | gaseous |  | Hydrogen (no surface) | 811 K at 1 bar | none | none |  | none | 1.20 × Earth’s, radioactive |  |  |
| ↳ Kreillirri III a | cratered | about 4.3 billion years | None | 573 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| **Kreillirri IV** | gaseous |  | Hydrogen (no surface) | 388 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kreillirri IV a | old ice | about 6.4 billion years | Steam, 0.4 mbar | 244 K | under ice | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Kreillirri IV b | old ice | about 6.5 billion years | Steam, 0.4 mbar | 244 K | under ice | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Kreillirri IV c | old ice | about 6.7 billion years | Steam, 0.4 mbar | 244 K | under ice | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Kreillirri IV d | old ice | about 6.7 billion years | Steam, 0.4 mbar | 244 K | under ice | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| **Kreillirri V** | gaseous |  | Hydrogen (no surface) | 250 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kreillirri V a | cratered | about 5.7 billion years | None | 177 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Kreillirri V b | old ice | about 6.7 billion years | None | 157 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kreillirri V c | old ice | about 6 billion years | None | 157 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kreillirri V d | old ice | about 6.7 billion years | None | 175 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Kreillirri VI** | gaseous |  | Hydrogen (no surface) | 200 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Kreillirri VI a | cratered | about 6.7 billion years | None | 141 K | none | none |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Kreillirri VI b | old ice | about 6 billion years | None | 125 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Kreillirri VI c | old ice | about 6.7 billion years | None | 136 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Kreillirri VI d | old ice | about 6.7 billion years | None | 140 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Kreillirri VII** | icy | renewed today | Nitrogen, 51.0 mbar | 82 K | under ice | global |  | none | 0.12 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Kreillirri I** | A volcanic planet under 0.151 bar of carbon dioxide |  |  |
| **Kreillirri II** | A molten planet under 226 bar of carbon dioxide |  |  |
| **Kreillirri III** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 4.4 × 10¹⁰ kg, τ 0.00002 |
| ↳ Kreillirri III a | A large moon of cratered rock |  |  |
| **Kreillirri IV** | A gas giant |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 7.6 × 10¹¹ kg, τ 0.000013 |
| ↳ Kreillirri IV a | A small moon with an ocean under old ice, dark on its trailing side, partly separated into rock and ice, with a trace of steam | innermost, forced e 0.0015, broke 4.8 Gyr ago |  |
| ↳ Kreillirri IV b | A moon with an ocean under old ice, dark on its trailing side, partly separated into rock and ice, with a trace of steam | 2 : 1 with the moon inside, forced e 0.0013, broke 4.8 Gyr ago |  |
| ↳ Kreillirri IV c | A moon with an ocean under old ice, dark on its trailing side, partly separated into rock and ice, with a trace of steam | 2 : 1 with the moon inside, forced e 0.0012, broke 4.8 Gyr ago |  |
| ↳ Kreillirri IV d | A moon with an ocean under old ice, partly separated into rock and ice, with a trace of steam | 2 : 1 with the moon inside, forced e 0.0061, broke 4.8 Gyr ago |  |
| **Kreillirri V** | An ice giant |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 5.5 × 10¹⁰ kg, τ 0.000056 |
| ↳ Kreillirri V a | A small moon of cratered rock |  |  |
| ↳ Kreillirri V b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kreillirri V c | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kreillirri V d | A small moon of old, dark ice, never separated into rock and ice |  |  |
| **Kreillirri VI** | An ice giant |  | Faint dust rings, 1.3 to 3.1 planet radii, origin: dust, 1.4 × 10¹⁰ kg, τ 0.000016 |
| ↳ Kreillirri VI a | A small moon of cratered rock |  |  |
| ↳ Kreillirri VI b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Kreillirri VI c | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Kreillirri VI d | A moon of old, dark ice, never separated into rock and ice |  |  |
| **Kreillirri VII** | A planet under 51.0 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Kreillirri I** | Carbon dioxide (air, 99% of the air, 8.3 × 10¹⁴ t); Silicate rock (crust, 71% of the body, 1.9 × 10¹⁸ t); **Rich sulfide ore (impact crater, 4.9% copper, 2.9 × 10¹¹ t)**; Lean phosphate (crust, 1.5% phosphorus, 5.7 × 10¹⁵ t) |
| **Kreillirri II** | Carbon dioxide (air, 99% of the air, 1.3 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.5 × 10¹⁶ t) |
| ↳ Kreillirri III a | Silicate rock (crust, 93% of the body, 3.1 × 10¹⁷ t); **Rich sulfide ore (impact crater, 2.1% copper, 6.8 × 10¹⁰ t)**; Lean sulfide ore (crust, 0.59% copper, 1.1 × 10¹⁴ t); Lean rare-earth ore (crust, 0.081% rare earths, 4.9 × 10¹⁴ t); Lean uranium ore (crust, 0.001% uranium, 2.0 × 10¹⁴ t); Salts (old sea beds, 9.3% of the body, 1.0 × 10¹³ t) |
| ↳ Kreillirri IV a | Water ice (surface ice, 16% of the body, 1.0 × 10¹⁵ t); Lean phosphate (ocean under ice, 0.005% phosphorus, 6.7 × 10¹⁶ t) |
| ↳ Kreillirri IV b | Water ice (surface ice, 55% of the body, 1.5 × 10¹⁶ t); Lean phosphate (ocean under ice, 0.003% phosphorus, 2.9 × 10¹⁷ t) |
| ↳ Kreillirri IV c | Water ice (surface ice, 61% of the body, 1.5 × 10¹⁶ t); Salts (ocean under ice, 28% of the body, 2.6 × 10¹⁷ t) |
| ↳ Kreillirri IV d | Water ice (surface ice, 60% of the body, 7.6 × 10¹⁵ t); Salts (ocean under ice, 9.3% of the body, 1.4 × 10¹⁷ t) |
| ↳ Kreillirri V a | Water ice (polar craters, 2.8% of the body, 3.2 × 10⁹ t); Silicate rock (crust, 74% of the body, 9.7 × 10¹⁵ t) |
| ↳ Kreillirri V b | Water ice (surface ice, 37% of the body, 1.3 × 10¹⁵ t) |
| ↳ Kreillirri V c | Water ice (surface ice, 51% of the body, 3.6 × 10¹⁵ t) |
| ↳ Kreillirri V d | Water ice (surface ice, 56% of the body, 3.3 × 10¹⁵ t); Carbonaceous rock (crust, 2.6% carbon, 1.9 × 10¹⁶ t) |
| ↳ Kreillirri V e | Carbonaceous rock (whole body, 2% carbon, 2.0 × 10¹³ t) |
| ↳ Kreillirri V f | Carbonaceous rock (whole body, 2% carbon, 2.3 × 10¹² t); Salts (whole body, 13% of the body, 1.2 × 10¹¹ t) |
| ↳ Kreillirri V g | Carbonaceous rock (whole body, 1.3% carbon, 2.2 × 10¹² t) |
| ↳ Kreillirri VI a | Silicate rock (crust, 74% of the body, 6.2 × 10¹⁵ t) |
| ↳ Kreillirri VI b | Water ice (surface ice, 32% of the body, 1.5 × 10¹⁵ t) |
| ↳ Kreillirri VI c | Water ice (surface ice, 53% of the body, 3.3 × 10¹⁵ t); Carbonaceous rock (crust, 1% carbon, 2.0 × 10¹⁶ t) |
| ↳ Kreillirri VI d | Water ice (surface ice, 56% of the body, 6.8 × 10¹⁵ t); Carbonaceous rock (crust, 1.2% carbon, 3.9 × 10¹⁶ t) |
| ↳ Kreillirri VI e | Water ice (whole body, 55% of the body, 4.6 × 10¹⁴ t); Carbonaceous rock (whole body, 1.4% carbon, 2.9 × 10¹⁴ t); Salts (whole body, 6.9% of the body, 1.7 × 10¹³ t) |
| ↳ Kreillirri VI f | Water ice (whole body, 62% of the body, 3.3 × 10¹² t); Carbonaceous rock (whole body, 1.9% carbon, 1.7 × 10¹² t); Salts (whole body, 29% of the body, 1.1 × 10¹¹ t) |
| **Kreillirri VII** | Water ice (surface ice, 50% of the body, 3.7 × 10¹⁷ t); Lean ammonia (surface ice, 0.68% of the ice, 5.0 × 10¹⁷ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 1.35 to 3.33 AU | asteroid | 7.5 × 10⁻⁵ M⊕ | 110,000 / 820 / 6 | 231 km | 48% stony, 48% carbon-rich, 5% metal | 0.11, 6.7° |

Named small bodies: 26 asteroids (inner belt: asteroid 20, stray: asteroid 2, comet: asteroid 4); 2 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Kreillirri A-1 | asteroid, inner belt | 1.96 AU, 0.08 | 231 | partial | Silicate rock (whole body, 65% of the body, 1.4 × 10¹⁷ t) |
| Kreillirri A-2 | asteroid, inner belt | 1.95 AU, 0.05 | 70 | none | Silicate rock (whole body, 70% of the body, 3.2 × 10¹⁵ t); Lean iron-nickel (whole body, 15% metal, 4.6 × 10¹⁵ t) |
| Kreillirri A-3 | asteroid, inner belt | 3.32 AU, 0.13 | 64 | partial, broken core | **Rich iron-nickel (whole body, 94% metal, 5.6 × 10¹⁵ t)**; Lean platinum-group ore (whole body, 0.56 g/t platinum group, 5.6 × 10¹⁵ t) |
| Kreillirri A-4 | asteroid, inner belt | 2.83 AU, 0.20 | 30 | none | Silicate rock (whole body, 63% of the body, 2.4 × 10¹⁴ t); Lean iron-nickel (whole body, 17% metal, 3.8 × 10¹⁴ t) |
| Kreillirri A-5 | asteroid, inner belt | 2.01 AU, 0.10 | 27 | none | Silicate rock (whole body, 68% of the body, 1.8 × 10¹⁴ t); Lean iron-nickel (whole body, 9.6% metal, 2.6 × 10¹⁴ t) |

Rich deposits on small bodies: iron-nickel on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Kreillirri I**: 197 yr: A core formed at 0.30 AU, 1.46 M⊕ of solids · 1.5 Myr: A moving giant stirred its orbit to e 0.144, i 3.1° · 10 Myr: Volcanoes became active · 18 Myr: Asteroids and comets brought water, 3.43e-4 M⊕ · 343 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 428 Myr: The last of the water escaped to space · 6.1 Gyr: The last of the atmosphere was lost · 6.2 Gyr: An atmosphere gathered · 6.7 Gyr: The swelling star's light on it grew from 21.8 to 264 times Earth's, and it warmed from 583 K to 1119 K · 2 large impacts, the largest crater 532 km
- **Kreillirri II**: 318 yr: A core formed at 0.51 AU, 1.60 M⊕ of solids · 1.5 Myr: A moving giant stirred its orbit to e 0.158, i 1.8° · 10 Myr: Volcanoes became active · 23 Myr: Asteroids and comets brought water, 1.76e-4 M⊕ · 343 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 428 Myr: The last of the water escaped to space · 6.2 Gyr: The surface grew hot enough to melt into lava · 6.7 Gyr: The swelling star's light on it grew from 7.36 to 89.0 times Earth's, and it warmed from 1345 K to 2525 K · 3 large impacts, the largest crater 628 km
- **Kreillirri III**: 19 kyr: A core formed at 1.07 AU, 2.64 M⊕ of solids · 1.5 Myr: A moving giant stirred its orbit to e 0.181, i 3.1° · 10 Myr: The surface water boiled · 13 Myr: Asteroids and comets brought water, 0.00545 M⊕ · 6.7 Gyr: The swelling star's light on it grew from 1.68 to 20.3 times Earth's, and it warmed from 435 K to 811 K · 1 large impact, the largest crater 1761 km
- Kreillirri III a: 38 Myr: Volcanoes became active · 38 Myr: The surface ice melted into seas · 47 Myr: The oceans boiled in a runaway greenhouse · 343 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 534 Myr: The last of the water escaped to space · 534 Myr: The last of the atmosphere was lost · 2.5 Gyr: The volcanoes fell silent · 6.7 Gyr: The swelling star's light on it grew from 1.68 to 20.3 times Earth's, and it warmed from 307 K to 573 K · 3 large impacts, the largest crater 337 km
- **Kreillirri IV**: 690 kyr: A core formed at 5.62 AU, 18.1 M⊕ of solids · 690 kyr: It gathered gas into a gas giant of 169 M⊕ · 1.5 Myr: It turned back outward at 1.83 AU (the grand tack) · 1.5 Myr: It migrated from 5.62 AU to 4.65 AU · 6.7 Gyr: The swelling star's light on it grew from 0.0878 to 1.06 times Earth's, and it warmed from 208 K to 388 K
- Kreillirri IV a: 10 Myr: An ocean formed under the ice · 1.0 Gyr: Life began in the ocean under the ice · 1.9 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 3.1 Gyr: The ocean under the ice froze solid · 3.1 Gyr: Life under the ice died out as its ocean froze · 6.7 Gyr: An ocean formed under the ice · 6.7 Gyr: An atmosphere gathered · 6.7 Gyr: The swelling star's light on it grew from 0.0878 to 1.06 times Earth's, and it warmed from 131 K to 244 K
- Kreillirri IV b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 19 Myr: The last of the atmosphere was lost · 1.0 Gyr: Life began in the ocean under the ice · 1.9 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 3.9 Gyr: The ocean under the ice froze solid · 3.9 Gyr: Life under the ice died out as its ocean froze · 6.7 Gyr: An ocean formed under the ice · 6.7 Gyr: An atmosphere gathered · 6.7 Gyr: The swelling star's light on it grew from 0.0878 to 1.06 times Earth's, and it warmed from 131 K to 244 K
- Kreillirri IV c: 10 Myr: An ocean formed under the ice · 1.9 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 3.9 Gyr: The ocean under the ice froze solid · 6.7 Gyr: An ocean formed under the ice · 6.7 Gyr: An atmosphere gathered · 6.7 Gyr: The swelling star's light on it grew from 0.0878 to 1.06 times Earth's, and it warmed from 131 K to 244 K · 3 large impacts, the largest crater 1378 km
- Kreillirri IV d: 10 Myr: An ocean formed under the ice · 1.9 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 3.9 Gyr: The ocean under the ice froze solid · 6.7 Gyr: An ocean formed under the ice · 6.7 Gyr: An atmosphere gathered · 6.7 Gyr: The swelling star's light on it grew from 0.0878 to 1.06 times Earth's, and it warmed from 131 K to 244 K · 1 large impact, the largest crater 141 km
- **Kreillirri V**: 3.4 Myr: A core formed at 11.22 AU, 23.9 M⊕ of solids · 3.4 Myr: It gathered gas into an ice giant of 27.4 M⊕ · 3.4 Myr: A moving giant stirred its orbit to e 0.300, i 4.8° · 6.7 Gyr: The swelling star's light on it grew from 0.0152 to 0.183 times Earth's, and it warmed from 134 K to 250 K
- Kreillirri V a: 6.7 Gyr: Ice gathered in craters at the poles that never see the sun · 6.7 Gyr: The swelling star's light on it grew from 0.0152 to 0.183 times Earth's, and it warmed from 95 K to 177 K · 3 large impacts, the largest crater 487 km
- Kreillirri V b: 10 Myr: An ocean formed under the ice · 534 Myr: The ocean under the ice froze solid · 6.7 Gyr: The swelling star's light on it grew from 0.0152 to 0.183 times Earth's, and it warmed from 84 K to 157 K
- Kreillirri V c: 10 Myr: An ocean formed under the ice · 666 Myr: The ocean under the ice froze solid · 6.7 Gyr: The swelling star's light on it grew from 0.0152 to 0.183 times Earth's, and it warmed from 84 K to 157 K · 3 large impacts, the largest crater 487 km
- Kreillirri V d: 6.7 Gyr: The swelling star's light on it grew from 0.0152 to 0.183 times Earth's, and it warmed from 94 K to 175 K · 1 large impact, the largest crater 149 km
- **Kreillirri VI**: 11 Myr: A core formed at 17.55 AU, 25.2 M⊕ of solids · 11 Myr: It gathered gas into an ice giant of 26.6 M⊕ · 11 Myr: A moving giant stirred its orbit to e 0.160, i 5.4° · 6.7 Gyr: The swelling star's light on it grew from 0.00617 to 0.0747 times Earth's, and it warmed from 107 K to 200 K
- Kreillirri VI a: 6.7 Gyr: The swelling star's light on it grew from 0.00617 to 0.0747 times Earth's, and it warmed from 76 K to 141 K · 1 large impact, the largest crater 101 km
- Kreillirri VI b: 12 Myr: An ocean formed under the ice · 666 Myr: The ocean under the ice froze solid · 6.7 Gyr: The swelling star's light on it grew from 0.00617 to 0.0747 times Earth's, and it warmed from 67 K to 125 K · 2 large impacts, the largest crater 506 km
- Kreillirri VI c: 6.7 Gyr: The swelling star's light on it grew from 0.00617 to 0.0747 times Earth's, and it warmed from 73 K to 136 K
- Kreillirri VI d: 6.7 Gyr: The swelling star's light on it grew from 0.00617 to 0.0747 times Earth's, and it warmed from 75 K to 140 K · 3 large impacts, the largest crater 817 km
- **Kreillirri VII**: 30 Myr: A core formed at 33.59 AU, 0.813 M⊕ of solids · 30 Myr: A moving giant stirred its orbit to e 0.202, i 7.0° · 30 Myr: Volcanoes became active · 30 Myr: An ocean formed under the ice · 3.9 Gyr: The volcanoes fell silent · 6.7 Gyr: The swelling star's light on it grew from 0.00172 to 0.0208 times Earth's, and it warmed from 49 K to 82 K · 1 large impact, the largest crater 565 km

<a id="16c-16"></a>

## Zeisi (`16c-16`)

Seed `16c-16` · generator 11 · age 4.78 Gyr · migration: None

Zeisi is an F (yellow-white dwarf) star of 1.10 M☉, 4.78 Gyr old, with 10 planets (6 rocky, 1 sub-Neptune, 2 ice giants and 1 icy), 18 moons (9 large enough to have a world), 5 asteroids, 9 comets. The planets stayed about where they formed. Of note: surface water on Zeisi V and Zeisi VI; surface life on Zeisi V; oceans under ice on Zeisi X; 0.1 bar or more of nitrogen on Zeisi IV and Zeisi VI; active volcanoes on Zeisi II, Zeisi III, Zeisi IV, Zeisi V and Zeisi VI; rings round Zeisi VII, Zeisi VIII and Zeisi IX.

### Star

|  |  |
| --- | --- |
| Type | F (yellow-white dwarf) |
| Phase | main sequence |
| Mass | 1.103 M☉ |
| Luminosity | 1.56 L☉ |
| Radius | 1.06 R☉ |
| Temperature | 6270 K |
| Age; main-sequence lifetime | 4.78 Gyr; 7.08 Gyr |
| Metallicity | 0.59 × Sun |
| Early heat (²⁶Al) | 0.30 × Sun |
| Element mix (× Sun) | phosphorus 0.62, sulfur 0.44, C/O 0.73, uranium and thorium 0.36 |
| Disk | 0.0068 M☉, 0.074 AU to 60.9 AU, gas gone at 1.1 Myr |
| Ice lines | water 3.39 AU, ammonia 13.5 AU, carbon dioxide 15.3 AU, methane 108.7 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Zeisi I** | rocky, locked | 0.20 AU | 0.057 | 3.2° | 31.6 d | 0.198 M⊕ | 4,063 | 4.21 | 633 K | 61% rock, 39% iron |
| **Zeisi II** | rocky, locked | 0.35 AU | 0.004 | 1.4° | 73.2 d | 1.05 M⊕ | 6,367 | 5.78 | 479 K | 61% rock, 39% iron |
| **Zeisi III** | rocky, locked | 0.54 AU | 0.073 | 1.6° | 139 d | 0.416 M⊕ | 5,039 | 4.63 | 386 K | 68% rock, 32% iron |
| **Zeisi IV** | rocky | 0.84 AU | 0.022 | 1.0° | 270 d | 1.13 M⊕ | 6,656 | 5.45 | 310 K | 72% rock, 28% iron |
| **Zeisi V** | rocky | 1.40 AU | 0.084 | 1.9° | 574 d | 0.492 M⊕ | 5,316 | 4.67 | 241 K | 72% rock, 28% iron |
| ↳ Zeisi V a | capture moon, small | 33.8 Rp (179,565 km) | 0.127 | 43.0° | 12.5 d | 7.7 × 10¹⁸ kg | 82 | 3.28 |  | 66% rock, 34% iron |
| ↳ Zeisi V b | capture moon, small | 43.2 Rp (229,890 km) | 0.448 | 164.1° | 18.1 d | 3.0 × 10¹⁷ kg | 29 | 3.11 |  | 74% rock, 26% iron |
| **Zeisi VI** | rocky | 2.19 AU | 0.104 | 1.8° | 3.09 yr | 0.839 M⊕ | 6,084 | 5.31 | 193 K | 67% rock, 33% iron |
| **Zeisi VII** | sub-Neptune | 3.90 AU | 0.056 | 1.2° | 7.35 yr | 3.61 M⊕ | 13,108 | 2.28 | 144 K | 61% water, 26% rock, 12% iron; hydrogen envelope 0.12% of the mass |
| **Zeisi VIII** | ice giant | 7.16 AU | 0.063 | 2.2° | 18.2 yr | 16.9 M⊕ | 25,053 | 1.53 | 106 K | 59% water, 24% rock, 10% iron, 7% gas |
| ↳ Zeisi VIII a | disk moon | 7.62 Rp (191,016 km) | 0.010 | 0.8° | 2.34 d | 2.9 × 10²¹ kg | 666 | 2.34 |  | 51% rock, 26% iron, 23% water |
| ↳ Zeisi VIII b | disk moon | 11.4 Rp (286,451 km) | 0.006 | 1.0° | 4.3 d | 3.0 × 10²¹ kg | 796 | 1.43 |  | 56% water, 33% rock, 11% iron |
| ↳ Zeisi VIII c | disk moon | 18.5 Rp (464,500 km) | 0.009 | 0.1° | 8.87 d | 2.1 × 10²¹ kg | 724 | 1.30 |  | 64% water, 27% rock, 9% iron |
| ↳ Zeisi VIII d | disk moon | 31 Rp (777,227 km) | 0.004 | 0.6° | 19.2 d | 3.2 × 10²¹ kg | 804 | 1.48 |  | 53% water, 35% rock, 12% iron |
| ↳ Zeisi VIII e | capture moon, small | 132 Rp (3,303,725 km) | 0.479 | 130.3° | 168 d | 6.9 × 10¹⁶ kg | 25 | 1.07 |  | 63% water, 23% rock, 14% iron |
| ↳ Zeisi VIII f | capture moon, small | 259 Rp (6,495,551 km) | 0.198 | 171.6° | 464 d | 1.2 × 10¹⁸ kg | 62 | 1.16 |  | 54% water, 34% rock, 12% iron |
| ↳ Zeisi VIII g | capture moon, small | 304 Rp (7,620,151 km) | 0.430 | 134.8° | 590 d | 2.0 × 10¹⁵ kg | 7.4 | 1.19 |  | 52% water, 35% rock, 13% iron |
| **Zeisi IX** | ice giant | 11.6 AU | 0.072 | 3.5° | 37.8 yr | 17.6 M⊕ | 25,067 | 1.59 | 84 K | 55% water, 17% rock, 17% gas, 11% iron |
| ↳ Zeisi IX a | disk moon | 5.65 Rp (141,685 km) | 0.001 | 0.1° | 1.47 d | 3.9 × 10²⁰ kg | 280 | 4.17 |  | 64% rock, 36% iron |
| ↳ Zeisi IX b | disk moon | 9.58 Rp (240,111 km) | 0.002 | 0.4° | 3.23 d | 1.1 × 10²¹ kg | 513 | 1.88 |  | 39% rock, 36% water, 25% iron |
| ↳ Zeisi IX c | disk moon | 16.7 Rp (419,507 km) | 0.000 | 0.9° | 7.47 d | 3.0 × 10²¹ kg | 786 | 1.48 |  | 54% water, 30% rock, 16% iron |
| ↳ Zeisi IX d | disk moon | 24.2 Rp (607,403 km) | 0.006 | 0.9° | 13 d | 3.0 × 10²¹ kg | 801 | 1.39 |  | 59% water, 28% rock, 14% iron |
| ↳ Zeisi IX e | disk moon | 35.1 Rp (879,458 km) | 0.008 | 0.1° | 22.7 d | 1.5 × 10²¹ kg | 624 | 1.44 |  | 55% water, 31% rock, 14% iron |
| ↳ Zeisi IX f | capture moon, small | 123 Rp (3,076,446 km) | 0.236 | 133.7° | 148 d | 1.3 × 10¹⁵ kg | 6.5 | 1.10 |  | 55% water, 25% rock, 15% iron, 5% other ices |
| ↳ Zeisi IX g | capture moon, small | 222 Rp (5,570,318 km) | 0.169 | 34.3° | 361 d | 3.7 × 10¹⁸ kg | 94 | 1.05 |  | 54% water, 24% rock, 11% iron, 11% other ices |
| ↳ Zeisi IX h | capture moon, small | 302 Rp (7,563,299 km) | 0.208 | 128.5° | 572 d | 2.7 × 10¹⁸ kg | 84 | 1.12 |  | 49% water, 29% rock, 13% iron, 10% other ices |
| ↳ Zeisi IX i | capture moon, small | 516 Rp (12,944,949 km) | 0.230 | 172.7° | 3.5 yr | 1.6 × 10¹⁸ kg | 71 | 1.06 |  | 64% water, 22% rock, 14% iron |
| **Zeisi X** | icy | 23.7 AU | 0.041 | 5.0° | 110 yr | 2.95 M⊕ | 11,321 | 2.90 | 58 K | 56% water, 21% rock, 12% iron, 11% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Zeisi I** | cratered | about 1.2 billion years | None | 671 K | none | none |  | none | 0.15 × Earth’s, radioactive |  |  |
| **Zeisi II** | volcanic | renewed today | Carbon dioxide, 3.16 mbar, with 1.2% nitrogen | 497 K | none | none | yes | none | 0.85 × Earth’s, radioactive |  |  |
| **Zeisi III** | volcanic | renewed today | None | 409 K | none | none | yes | none | 0.39 × Earth’s, radioactive |  |  |
| **Zeisi IV** | volcanic | renewed today | Carbon dioxide, 133 bar, with 1.2% nitrogen | 854 K | none | none | yes | none | 1.08 × Earth’s, radioactive |  |  |
| **Zeisi V** | continental | renewed today | Carbon dioxide, 71.8 bar, with 35% steam | 494 K | surface | none | yes | simple | 0.49 × Earth’s, radioactive |  |  |
| **Zeisi VI** | continental | renewed today | Carbon dioxide, 9.86 bar, with 11% nitrogen | 289 K | surface | none | yes | none | 0.77 × Earth’s, radioactive |  |  |
| **Zeisi VII** | gaseous |  | Hydrogen (no surface) | 216 K at 1 bar | none | none |  | none | 0.60 × Earth’s, radioactive | separated into rock and ice |  |
| **Zeisi VIII** | gaseous |  | Hydrogen (no surface) | 160 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Zeisi VIII a | old ice | about 4.6 billion years | None | 100 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Zeisi VIII b | old ice | about 4.8 billion years | None | 100 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Zeisi VIII c | old ice | about 4.8 billion years | None | 108 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Zeisi VIII d | old ice | about 4.8 billion years | None | 112 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Zeisi IX** | gaseous |  | Hydrogen (no surface) | 125 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Zeisi IX a | cratered | about 4.8 billion years | None | 88 K | none | polar caps |  | none | Under 0.01 × Earth’s |  |  |
| ↳ Zeisi IX b | old ice | about 4.3 billion years | None | 79 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Zeisi IX c | old ice | about 4.8 billion years | None | 85 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Zeisi IX d | old ice | about 4.8 billion years | None | 79 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Zeisi IX e | old ice | about 4.8 billion years | None | 88 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Zeisi X** | icy | renewed today | Nitrogen, 6.97 mbar | 49 K | under ice | global |  | none | 0.44 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Zeisi I** | A planet of cratered rock |  |  |
| **Zeisi II** | A volcanic planet, with a trace of carbon dioxide |  |  |
| **Zeisi III** | A volcanic planet |  |  |
| **Zeisi IV** | A volcanic planet under 133 bar of carbon dioxide |  |  |
| **Zeisi V** | A volcanic planet under 71.8 bar of carbon dioxide and steam, with oceans and continents |  |  |
| **Zeisi VI** | A volcanic planet under 9.86 bar of carbon dioxide and nitrogen, with oceans and continents |  |  |
| **Zeisi VII** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.7 planet radii, origin: dust, 1.2 × 10¹⁰ kg, τ 0.000037 |
| **Zeisi VIII** | An ice giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 5.4 × 10¹² kg, τ 0.00033 |
| ↳ Zeisi VIII a | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Zeisi VIII b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Zeisi VIII c | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Zeisi VIII d | A moon of old, dark ice, never separated into rock and ice |  |  |
| **Zeisi IX** | An ice giant |  | Faint dust rings, 1.3 to 2.3 planet radii, origin: dust, 5.3 × 10⁸ kg, τ 0.0000015 |
| ↳ Zeisi IX a | A small moon of cratered rock |  |  |
| ↳ Zeisi IX b | A small moon of old ice, partly separated into rock and ice |  |  |
| ↳ Zeisi IX c | A small moon of old ice, never separated into rock and ice |  |  |
| ↳ Zeisi IX d | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Zeisi IX e | A small moon of old, dark ice, never separated into rock and ice |  |  |
| **Zeisi X** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Zeisi I** | Silicate rock (crust, 61% of the body, 6.2 × 10¹⁷ t); **Rich sulfide ore (impact crater, 4.1% copper, 5.0 × 10¹¹ t)**; Lean sulfide ore (lava plains, 0.35% copper, 3.3 × 10¹⁴ t); Lean phosphate (crust, 1% phosphorus, 7.2 × 10¹⁴ t) |
| **Zeisi II** | Carbon dioxide (air, 99% of the air, 1.5 × 10¹³ t); Silicate rock (crust, 61% of the body, 1.5 × 10¹⁸ t); Lean rare-earth ore (crust, 0.14% rare earths, 3.6 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 1.6 × 10¹⁵ t) |
| **Zeisi III** | Silicate rock (crust, 68% of the body, 9.6 × 10¹⁷ t); Lean rare-earth ore (crust, 0.081% rare earths, 5.6 × 10¹⁵ t); Lean uranium ore (crust, 0.002% uranium, 6.6 × 10¹⁴ t); Lean phosphate (crust, 1.8% phosphorus, 2.4 × 10¹⁵ t) |
| **Zeisi IV** | Carbon dioxide (air, 99% of the air, 7.2 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 8.7 × 10¹⁵ t); Silicate rock (crust, 72% of the body, 1.7 × 10¹⁸ t); Lean sulfide ore (impact crater, 0.6% copper, 2.0 × 10¹⁰ t); Lean rare-earth ore (crust, 0.11% rare earths, 6.8 × 10¹⁵ t); Lean uranium ore (crust, 0.002% uranium, 1.8 × 10¹⁵ t) |
| **Zeisi V** | Carbon dioxide (air, 99% of the air, 2.4 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 2.8 × 10¹⁵ t); Silicate rock (crust, 72% of the body, 1.1 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.42% copper, 5.2 × 10¹⁴ t); Lean rare-earth ore (crust, 0.1% rare earths, 3.7 × 10¹⁵ t); Lean uranium ore (crust, 0.001% uranium, 3.8 × 10¹⁴ t); **Rich phosphate (old sea beds, 7.8% phosphorus, 6.1 × 10¹³ t)**; Salts (old sea beds, 31% of the body, 5.6 × 10¹³ t) |
| ↳ Zeisi V a | Silicate rock (whole body, 66% of the body, 5.1 × 10¹⁵ t); Lean iron-nickel (whole body, 9.3% metal, 7.7 × 10¹⁵ t) |
| ↳ Zeisi V b | Silicate rock (whole body, 74% of the body, 2.2 × 10¹⁴ t); Lean iron-nickel (whole body, 7.1% metal, 3.0 × 10¹⁴ t) |
| **Zeisi VI** | Carbon dioxide (air, 89% of the air, 4.5 × 10¹⁶ t); Nitrogen (air, 11% of the air, 5.6 × 10¹⁵ t); Silicate rock (crust, 67% of the body, 1.4 × 10¹⁸ t); **Rich sulfide ore (crust, 4.6% copper, 1.2 × 10¹⁵ t)**; Salts (old sea beds, 43% of the body, 4.1 × 10¹³ t) |
| ↳ Zeisi VIII a | Water ice (surface ice, 23% of the body, 1.2 × 10¹⁵ t) |
| ↳ Zeisi VIII b | Water ice (surface ice, 56% of the body, 4.1 × 10¹⁵ t) |
| ↳ Zeisi VIII c | Water ice (surface ice, 64% of the body, 3.9 × 10¹⁵ t); Carbonaceous rock (crust, 1% carbon, 2.0 × 10¹⁶ t) |
| ↳ Zeisi VIII d | Water ice (surface ice, 53% of the body, 4.0 × 10¹⁵ t); Carbonaceous rock (crust, 3.1% carbon, 2.4 × 10¹⁶ t) |
| ↳ Zeisi VIII e | Water ice (whole body, 63% of the body, 4.3 × 10¹³ t); Carbonaceous rock (whole body, 1.4% carbon, 2.6 × 10¹³ t); Salts (whole body, 30% of the body, 1.4 × 10¹² t) |
| ↳ Zeisi VIII f | Water ice (whole body, 54% of the body, 6.3 × 10¹⁴ t); Carbonaceous rock (whole body, 1.6% carbon, 5.3 × 10¹⁴ t); Salts (whole body, 7.8% of the body, 2.3 × 10¹³ t) |
| ↳ Zeisi VIII g | Water ice (whole body, 52% of the body, 1.0 × 10¹² t); Carbonaceous rock (whole body, 7.4% carbon, 9.5 × 10¹¹ t); Salts (whole body, 20% of the body, 4.0 × 10¹⁰ t) |
| ↳ Zeisi IX a | Water ice (polar craters, 2.8% of the body, 7.2 × 10⁸ t); Silicate rock (crust, 64% of the body, 3.0 × 10¹⁵ t) |
| ↳ Zeisi IX b | Water ice (surface ice, 36% of the body, 1.1 × 10¹⁵ t) |
| ↳ Zeisi IX c | Water ice (surface ice, 54% of the body, 3.9 × 10¹⁵ t); Carbonaceous rock (crust, 1.2% carbon, 2.3 × 10¹⁶ t) |
| ↳ Zeisi IX d | Water ice (surface ice, 59% of the body, 4.4 × 10¹⁵ t) |
| ↳ Zeisi IX e | Water ice (surface ice, 55% of the body, 2.5 × 10¹⁵ t); Carbonaceous rock (crust, 2.4% carbon, 1.5 × 10¹⁶ t) |
| ↳ Zeisi IX f | Water ice (whole body, 59% of the body, 7.6 × 10¹¹ t); Lean ammonia (whole body, 0.66% of the ice, 7.8 × 10¹¹ t); Carbonaceous rock (whole body, 1.9% carbon, 5.1 × 10¹¹ t) |
| ↳ Zeisi IX g | Water ice (whole body, 59% of the body, 2.2 × 10¹⁵ t); Lean ammonia (whole body, 1.4% of the ice, 2.4 × 10¹⁵ t); Carbonaceous rock (whole body, 1.5% carbon, 1.3 × 10¹⁵ t) |
| ↳ Zeisi IX h | Water ice (whole body, 45% of the body, 1.2 × 10¹⁵ t); Lean ammonia (whole body, 0.69% of the ice, 1.6 × 10¹⁵ t); Carbonaceous rock (whole body, 1.4% carbon, 1.1 × 10¹⁵ t); Salts (whole body, 7.4% of the body, 5.5 × 10¹³ t) |
| ↳ Zeisi IX i | Water ice (whole body, 64% of the body, 1.0 × 10¹⁵ t); Carbonaceous rock (whole body, 5.5% carbon, 5.8 × 10¹⁴ t); Salts (whole body, 31% of the body, 3.2 × 10¹³ t) |
| **Zeisi X** | Water ice (surface ice, 60% of the body, 9.0 × 10¹⁷ t); Carbon dioxide (surface ice, 5.3% of the body, 8.0 × 10¹⁶ t); Methane (surface ice, 0.36% of the body, 5.3 × 10¹⁵ t); Lean ammonia (surface ice, 0.62% of the ice, 1.0 × 10¹⁸ t); Nitrogen (surface ice, 32% of the body, 5.2 × 10¹⁶ t) |

### Belts and small bodies

No belts.

Named small bodies: 5 asteroids, 9 comets (stray: asteroid 5, comet: comet 9); 0 melted at least partly, 0 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Zeisi A-1 | asteroid, stray | 3.10 AU, 0.57 | 15 | none | Carbonaceous rock (whole body, 1% carbon, 6.0 × 10¹² t) |
| Zeisi A-2 | asteroid, stray | 2.04 AU, 0.34 | 11 | none | Carbonaceous rock (whole body, 5.1% carbon, 1.7 × 10¹³ t) |
| Zeisi A-3 | asteroid, stray | 2.10 AU, 0.68 | 8 | none | Carbonaceous rock (whole body, 1% carbon, 1.2 × 10¹² t) |
| Zeisi A-4 | asteroid, stray | 1.71 AU, 0.53 | 8 | none | Silicate rock (whole body, 67% of the body, 4.6 × 10¹² t); Lean iron-nickel (whole body, 7.9% metal, 6.9 × 10¹² t) |
| Zeisi A-5 | asteroid, stray | 3.03 AU, 0.62 | 6.2 | none | Carbonaceous rock (whole body, 5.4% carbon, 5.4 × 10¹¹ t) |

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Zeisi I**: 179 yr: A core formed at 0.20 AU, 0.198 M⊕ of solids · 10 Myr: Volcanoes became active · 32 Myr: Asteroids and comets brought water, 3.59e-5 M⊕ · 84 Myr: The last of the water escaped to space · 128 Myr: The last of the atmosphere was lost · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3.9 Gyr: The volcanoes fell silent · 1 large impact, the largest crater 653 km
- **Zeisi II**: 1.6 kyr: A core formed at 0.35 AU, 1.05 M⊕ of solids · 10 Myr: Volcanoes became active · 13 Myr: Asteroids and comets brought water, 2.09e-4 M⊕ · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 460 Myr: The last of the water escaped to space · 3 large impacts, the largest crater 1890 km
- **Zeisi III**: 3.3 kyr: A core formed at 0.54 AU, 0.416 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 51 Myr: Asteroids and comets brought water, 5.98e-5 M⊕ · 372 Myr: The last of the water escaped to space · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 2.0 Gyr: The last of the atmosphere was lost · 2 large impacts, the largest crater 423 km
- **Zeisi IV**: 4.0 kyr: A core formed at 0.84 AU, 1.13 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 39 Myr: Asteroids and comets brought water, 2.01e-5 M⊕ · 301 Myr: The last of the water escaped to space · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3 large impacts, the largest crater 1844 km
- **Zeisi V**: 23 kyr: A core formed at 1.40 AU, 0.492 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 68 Myr: Asteroids and comets brought water, 1.16e-4 M⊕ · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: Simple life began in the seas · 2 large impacts, the largest crater 186 km
- **Zeisi VI**: 356 kyr: A core formed at 2.19 AU, 0.839 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 42 Myr: Asteroids and comets brought water, 1.20e-4 M⊕ · 372 Myr: Plate tectonics began · 372 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3 large impacts, the largest crater 744 km
- **Zeisi VII**: 501 kyr: A core formed at 3.90 AU, 3.60 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 105 km
- **Zeisi VIII**: 1.7 Myr: A core formed at 7.16 AU, 15.7 M⊕ of solids · 1.7 Myr: It gathered gas into an ice giant of 16.9 M⊕
- Zeisi VIII a: 10 Myr: An ocean formed under the ice · 872 Myr: The ocean under the ice froze solid · 2 large impacts, the largest crater 646 km
- Zeisi VIII b: 10 Myr: An ocean formed under the ice · 1.1 Gyr: Life began in the ocean under the ice · 1.7 Gyr: The ocean under the ice froze solid · 1.7 Gyr: Life under the ice died out as its ocean froze
- Zeisi VIII c: 
- Zeisi VIII d: 2 large impacts, the largest crater 337 km
- **Zeisi IX**: 14 Myr: A core formed at 11.63 AU, 14.7 M⊕ of solids · 14 Myr: It gathered gas into an ice giant of 17.6 M⊕
- Zeisi IX a: 4.8 Gyr: Ice gathered in craters at the poles that never see the sun
- Zeisi IX b: 15 Myr: An ocean formed under the ice · 460 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 388 km
- Zeisi IX c: 3 large impacts, the largest crater 318 km
- Zeisi IX d: 15 Myr: An ocean formed under the ice · 570 Myr: The ocean under the ice froze solid
- Zeisi IX e: 2 large impacts, the largest crater 243 km
- **Zeisi X**: 30 Myr: A core formed at 23.75 AU, 2.95 M⊕ of solids · 36 Myr: Volcanoes became active · 36 Myr: An ocean formed under the ice · 1 large impact, the largest crater 218 km

<a id="16c-17"></a>

## Beri (`16c-17`)

Seed `16c-17` · generator 11 · age 1.35 Gyr · migration: None

Beri is an M (red dwarf) star of 0.25 M☉, 1.35 Gyr old, with 13 planets (5 rocky and 8 icy), 1 moon (1 large enough to have a world), 44 asteroids, 13 comets. The planets stayed about where they formed. Of note: oceans under ice on Beri VI, Beri VII, Beri VIII, Beri IX, Beri X, Beri XI, Beri XII, Beri XIII and Beri X a; 0.1 bar or more of nitrogen on Beri V, Beri VI, Beri VII and Beri VIII; active volcanoes on Beri I, Beri II, Beri III, Beri IV and Beri V.

### Star

|  |  |
| --- | --- |
| Type | M (red dwarf) |
| Phase | main sequence |
| Mass | 0.254 M☉ |
| Luminosity | 0.00762 L☉ |
| Radius | 0.334 R☉ |
| Temperature | 2949 K |
| Age; main-sequence lifetime | 1.35 Gyr; 333.74 Gyr |
| Metallicity | 0.77 × Sun |
| Early heat (²⁶Al) | 2.62 × Sun |
| Element mix (× Sun) | phosphorus 0.56, sulfur 0.48, C/O 0.88, uranium and thorium 1.28 |
| Disk | 0.004 M☉, 0.008 AU to 17.3 AU, gas gone at 3.1 Myr |
| Ice lines | water 0.24 AU, ammonia 0.95 AU, carbon dioxide 1.07 AU, methane 7.60 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Beri I** | rocky, locked | 0.016 AU | 0.000 | 2.0° | 1.44 d | 0.0967 M⊕ | 3,387 | 3.55 | 598 K | 66% rock, 34% iron |
| **Beri II** | rocky, locked | 0.029 AU | 0.000 | 1.3° | 3.64 d | 0.12 M⊕ | 3,648 | 3.52 | 440 K | 74% rock, 26% iron |
| **Beri III** | rocky, locked | 0.074 AU | 0.041 | 3.2° | 14.5 d | 0.0417 M⊕ | 2,736 | 2.90 | 277 K | 73% rock, 27% iron |
| **Beri IV** | rocky, locked | 0.13 AU | 0.056 | 2.0° | 35.1 d | 0.216 M⊕ | 4,160 | 4.28 | 207 K | 61% rock, 39% iron |
| **Beri V** | rocky, locked | 0.21 AU | 0.066 | 0.8° | 71.1 d | 0.296 M⊕ | 4,602 | 4.33 | 163 K | 68% rock, 32% iron |
| **Beri VI** | icy, locked | 0.33 AU | 0.097 | 3.7° | 135 d | 0.253 M⊕ | 5,609 | 2.04 | 132 K | 55% water, 30% rock, 15% iron |
| **Beri VII** | icy | 0.60 AU | 0.049 | 3.1° | 334 d | 0.963 M⊕ | 7,998 | 2.68 | 97 K | 54% water, 30% rock, 16% iron |
| **Beri VIII** | icy | 0.88 AU | 0.129 | 3.0° | 601 d | 1.03 M⊕ | 8,422 | 2.45 | 80 K | 64% water, 23% rock, 13% iron |
| **Beri IX** | icy | 1.27 AU | 0.063 | 3.5° | 2.83 yr | 1.27 M⊕ | 8,857 | 2.60 | 67 K | 50% water, 27% rock, 13% iron, 10% other ices |
| **Beri X** | icy | 2.21 AU | 0.018 | 1.1° | 6.5 yr | 1.79 M⊕ | 10,014 | 2.55 | 51 K | 58% water, 20% rock, 12% other ices, 11% iron |
| ↳ Beri X a | impact moon | 23.6 Rp (236,469 km) | 0.040 | 13.4° | 9.85 d | 8.7 × 10²² kg (0.0146 M⊕) | 2,618 | 1.16 |  | 64% water, 22% rock, 13% other ices, 2% iron |
| **Beri XI** | icy | 4.13 AU | 0.127 | 1.0° | 16.6 yr | 3.3 M⊕ | 11,336 | 3.23 | 37 K | 48% water, 29% rock, 14% iron, 10% other ices |
| **Beri XII** | icy | 6.53 AU | 0.085 | 2.3° | 33.1 yr | 1.81 M⊕ | 9,846 | 2.70 | 29 K | 56% water, 20% rock, 13% iron, 11% other ices |
| **Beri XIII** | icy | 11.7 AU | 0.105 | 3.3° | 79.5 yr | 0.0752 M⊕ | 4,322 | 1.33 | 22 K | 51% water, 21% rock, 20% other ices, 9% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Beri I** | volcanic | renewed today | None | 633 K | none | none | yes | none | 0.68 × Earth’s, radioactive |  |  |
| **Beri II** | volcanic | renewed today | None | 465 K | none | polar caps | yes | none | 0.87 × Earth’s, radioactive |  |  |
| **Beri III** | volcanic | renewed today | None | 294 K | none | none | yes | none | 0.40 × Earth’s, radioactive |  |  |
| **Beri IV** | volcanic | renewed today | Carbon dioxide, 8.61 mbar, with 1.2% nitrogen | 216 K | none | under the soil | yes | none | 1.10 × Earth’s, radioactive |  |  |
| **Beri V** | volcanic | renewed today | Carbon dioxide, 21.7 bar, with 1.2% nitrogen | 281 K | none | none | yes | none | 1.48 × Earth’s, radioactive |  |  |
| **Beri VI** | icy | renewed today | Nitrogen, 0.577 bar, with 5% methane | 114 K | under ice | global |  | none | 0.42 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Beri VII** | icy | renewed today | Nitrogen, 1.37 bar, with 5% methane | 86 K | under ice | global |  | none | 0.93 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Beri VIII** | icy | renewed today | Nitrogen, 0.293 bar, with 5% methane | 69 K | under ice | global |  | none | 0.69 × Earth’s, radioactive | separated into rock and ice, hazy | methane rising from below |
| **Beri IX** | icy | renewed today | Nitrogen, 37.7 mbar | 57 K | under ice | global |  | none | 0.91 × Earth’s, radioactive | separated into rock and ice |  |
| **Beri X** | icy | renewed today | Nitrogen, 0.42 mbar | 43 K | under ice | global |  | none | 0.75 × Earth’s, radioactive | separated into rock and ice |  |
| ↳ Beri X a | icy | about 920 million years | Nitrogen, 0.082 mbar | 43 K | under ice | global |  | none | 0.05 × Earth’s, radioactive | partly separated |  |
| **Beri XI** | icy | renewed today | None | 31 K | under ice | global |  | none | 1.59 × Earth’s, radioactive | separated into rock and ice |  |
| **Beri XII** | icy | renewed today | None | 25 K | under ice | global |  | none | 0.80 × Earth’s, radioactive | separated into rock and ice |  |
| **Beri XIII** | icy | renewed today | None | 19 K | under ice | global |  | none | 0.12 × Earth’s, radioactive | partly separated |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Beri I** | A volcanic planet |  |  |
| **Beri II** | A volcanic planet |  |  |
| **Beri III** | A small, volcanic planet |  |  |
| **Beri IV** | A volcanic planet, with a trace of carbon dioxide |  |  |
| **Beri V** | A volcanic planet under 21.7 bar of carbon dioxide |  |  |
| **Beri VI** | A hazy planet under 0.577 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Beri VII** | A hazy planet under 1.37 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Beri VIII** | A hazy planet under 0.293 bar of nitrogen, with an ocean under young ice, methane rising from below now |  |  |
| **Beri IX** | A planet under 37.7 mbar of nitrogen, with an ocean under young ice, separated into rock and ice |  |  |
| **Beri X** | A planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |
| ↳ Beri X a | A large moon with an ocean under young ice, partly separated into rock and ice, with a trace of nitrogen |  |  |
| **Beri XI** | A large planet with an ocean under young ice, separated into rock and ice |  |  |
| **Beri XII** | A planet with an ocean under young ice, separated into rock and ice |  |  |
| **Beri XIII** | A planet with an ocean under young ice, partly separated into rock and ice |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Beri I** | Silicate rock (crust, 66% of the body, 4.3 × 10¹⁷ t); Lean sulfide ore (impact crater, 0.46% copper, 6.5 × 10¹⁰ t) |
| **Beri II** | Water ice (polar craters, 2.2% of the body, 2.8 × 10¹¹ t); Silicate rock (crust, 74% of the body, 5.0 × 10¹⁷ t); Lean rare-earth ore (crust, 0.16% rare earths, 1.8 × 10¹⁵ t); Lean uranium ore (crust, 0.0015% uranium, 2.6 × 10¹⁴ t) |
| **Beri III** | Silicate rock (crust, 73% of the body, 2.8 × 10¹⁷ t); Lean light-metal ore (crust, 5.1% light metals, 5.8 × 10¹⁴ t); **Rich sulfide ore (impact crater, 3.3% copper, 1.2 × 10¹² t)**; Salts (old sea beds, 22% of the body, 2.1 × 10¹³ t) |
| **Beri IV** | Water ice (under the soil, 51% of the body, 2.7 × 10¹⁴ t); Carbon dioxide (air, 99% of the air, 3.7 × 10¹³ t); Carbon dioxide (polar craters, 72% of the body, 4.0 × 10¹¹ t); Silicate rock (crust, 61% of the body, 6.5 × 10¹⁷ t); Lean sulfide ore (lava plains, 0.85% copper, 6.3 × 10¹⁴ t); Lean sulfide ore (impact crater, 1% copper, 1.0 × 10¹⁰ t); Salts (old sea beds, 27% of the body, 5.2 × 10¹³ t) |
| **Beri V** | Carbon dioxide (air, 99% of the air, 1.0 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 1.2 × 10¹⁵ t); Silicate rock (crust, 68% of the body, 8.0 × 10¹⁷ t); Lean rare-earth ore (crust, 0.068% rare earths, 1.7 × 10¹⁵ t); Lean uranium ore (crust, 0.0075% uranium, 7.5 × 10¹⁴ t); Lean phosphate (crust, 1.9% phosphorus, 8.5 × 10¹⁴ t) |
| **Beri VI** | Water ice (surface ice, 55% of the body, 2.0 × 10¹⁷ t); Methane (air, 5% of the air, 3.6 × 10¹⁴ t); Nitrogen (air, 95% of the air, 6.8 × 10¹⁵ t); Salts (ocean under ice, 5.7% of the body, 4.0 × 10¹⁸ t) |
| **Beri VII** | Water ice (surface ice, 54% of the body, 4.0 × 10¹⁷ t); Methane (air, 5% of the air, 9.2 × 10¹⁴ t); Methane (surface ice, 0.1% of the body, 7.5 × 10¹⁴ t); Nitrogen (air, 95% of the air, 1.8 × 10¹⁶ t); Salts (ocean under ice, 37% of the body, 8.0 × 10¹⁸ t) |
| **Beri VIII** | Water ice (surface ice, 64% of the body, 5.3 × 10¹⁷ t); Methane (air, 5% of the air, 2.3 × 10¹⁴ t); Nitrogen (air, 95% of the air, 4.3 × 10¹⁵ t); Salts (ocean under ice, 6% of the body, 8.9 × 10¹⁸ t) |
| **Beri IX** | Water ice (surface ice, 52% of the body, 4.8 × 10¹⁷ t); Carbon dioxide (surface ice, 6.9% of the body, 6.3 × 10¹⁶ t); Methane (surface ice, 0.46% of the body, 4.2 × 10¹⁵ t); Lean ammonia (surface ice, 0.58% of the ice, 5.5 × 10¹⁷ t) |
| **Beri X** | Water ice (surface ice, 59% of the body, 6.9 × 10¹⁷ t); Carbon dioxide (surface ice, 9.2% of the body, 1.1 × 10¹⁷ t); Methane (surface ice, 0.62% of the body, 7.2 × 10¹⁵ t); Lean ammonia (surface ice, 0.59% of the ice, 8.2 × 10¹⁷ t); Nitrogen (surface ice, 82% of the body, 1.1 × 10¹⁶ t) |
| ↳ Beri X a | Water ice (surface ice, 66% of the body, 5.3 × 10¹⁶ t); Carbon dioxide (surface ice, 8.7% of the body, 7.0 × 10¹⁵ t); Lean ammonia (surface ice, 1.1% of the ice, 6.1 × 10¹⁶ t) |
| **Beri XI** | Water ice (surface ice, 54% of the body, 8.0 × 10¹⁷ t); Carbon dioxide (surface ice, 2.8% of the body, 4.2 × 10¹⁶ t); Lean ammonia (surface ice, 0.96% of the ice, 8.6 × 10¹⁷ t); Salts (ocean under ice, 13% of the body, 1.6 × 10¹⁹ t) |
| **Beri XII** | Water ice (surface ice, 49% of the body, 5.6 × 10¹⁷ t); Carbon dioxide (surface ice, 16% of the body, 1.8 × 10¹⁷ t); Methane (surface ice, 1% of the body, 1.2 × 10¹⁶ t); Lean ammonia (surface ice, 0.72% of the ice, 7.6 × 10¹⁷ t); Nitrogen (surface ice, 45% of the body, 5.8 × 10¹⁶ t) |
| **Beri XIII** | Water ice (surface ice, 55% of the body, 1.2 × 10¹⁷ t); Carbon dioxide (surface ice, 8.8% of the body, 1.9 × 10¹⁶ t); Methane (surface ice, 5.9% of the body, 1.3 × 10¹⁶ t); Lean ammonia (surface ice, 0.77% of the ice, 1.5 × 10¹⁷ t); Nitrogen (surface ice, 67% of the body, 3.5 × 10¹⁵ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 0.03 to 0.069 AU | asteroid | 5.1 × 10⁻⁴ M⊕ | 230,000 / 1,900 / 15 | 377 km | 95% stony, 5% metal | 0.10, 8.0° |

Named small bodies: 44 asteroids, 13 comets (inner belt: asteroid 40, stray: asteroid 4, comet: comet 13); 30 melted at least partly, 12 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Beri A-1 | asteroid, inner belt | 0.039 AU, 0.18 | 377 | full, broken core | **Rich iron-nickel (whole body, 88% metal, 1.5 × 10¹⁸ t)**; **Rich platinum-group ore (whole body, 6.9 g/t platinum group, 1.5 × 10¹⁸ t)** |
| Beri A-2 | asteroid, inner belt | 0.047 AU, 0.08 | 270 | full, broken core | **Rich iron-nickel (whole body, 90% metal, 5.4 × 10¹⁷ t)**; Lean platinum-group ore (whole body, 0.71 g/t platinum group, 5.4 × 10¹⁷ t) |
| Beri A-3 | asteroid, inner belt | 0.044 AU, 0.06 | 142 | full, broken core | **Rich iron-nickel (whole body, 88% metal, 7.8 × 10¹⁶ t)**; **Rich platinum-group ore (whole body, 7.1 g/t platinum group, 7.8 × 10¹⁶ t)** |
| Beri A-4 | asteroid, inner belt | 0.046 AU, 0.08 | 129 | full, broken core | **Rich iron-nickel (whole body, 90% metal, 5.8 × 10¹⁶ t)**; Lean platinum-group ore (whole body, 0.7 g/t platinum group, 5.8 × 10¹⁶ t) |
| Beri A-5 | asteroid, inner belt | 0.062 AU, 0.11 | 82 | full, broken core | **Rich iron-nickel (whole body, 91% metal, 1.5 × 10¹⁶ t)**; **Rich platinum-group ore (whole body, 9.8 g/t platinum group, 1.5 × 10¹⁶ t)** |

Rich deposits on small bodies: iron-nickel on 12, platinum-group ore on 6.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Beri I**: 1 yr: A core formed at 0.016 AU, 0.0967 M⊕ of solids · 3.9 Myr: The star's tides rounded its orbit from e 0.026 to 0.000 · 10 Myr: Volcanoes became active · 41 Myr: Asteroids and comets brought water, 4.05e-6 M⊕ · 46 Myr: The last of the water escaped to space · 76 Myr: The last of the atmosphere was lost · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 3 large impacts, the largest crater 1339 km
- **Beri II**: 13 yr: A core formed at 0.029 AU, 0.120 M⊕ of solids · 10 Myr: Volcanoes became active · 31 Myr: Asteroids and comets brought water, 3.85e-5 M⊕ · 39 Myr: The star's tides rounded its orbit from e 0.022 to 0.000 · 107 Myr: The last of the water escaped to space · 177 Myr: The last of the atmosphere was lost · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.3 Gyr: Ice gathered in craters at the poles that never see the sun · 1 large impact, the largest crater 270 km
- **Beri III**: 54 yr: A core formed at 0.074 AU, 0.0417 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 12 Myr: The oceans boiled in a runaway greenhouse · 16 Myr: Asteroids and comets brought water, 2.90e-5 M⊕ · 348 Myr: The last of the water escaped to space · 348 Myr: The last of the atmosphere was lost · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.3 Gyr: The star's tides rounded its orbit from e 0.044 to 0.041 · 2 large impacts, the largest crater 1117 km
- **Beri IV**: 1.3 kyr: A core formed at 0.13 AU, 0.216 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 22 Myr: Asteroids and comets brought water, 4.41e-6 M⊕ · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: The surface water froze · 1.3 Gyr: The water of its wet past lies frozen under the soil · 3 large impacts, the largest crater 399 km
- **Beri V**: 3.0 kyr: A core formed at 0.21 AU, 0.296 M⊕ of solids · 10 Myr: Volcanoes became active · 30 Myr: Asteroids and comets brought water, 3.45e-6 M⊕ · 348 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.1 Gyr: The surface ice melted into seas · 2 large impacts, the largest crater 286 km
- **Beri VI**: 2.5 kyr: A core formed at 0.33 AU, 0.253 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 1069 km
- **Beri VII**: 17 kyr: A core formed at 0.60 AU, 0.963 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 1828 km
- **Beri VIII**: 59 kyr: A core formed at 0.88 AU, 1.03 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 1854 km
- **Beri IX**: 200 kyr: A core formed at 1.27 AU, 1.27 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 419 km
- **Beri X**: 1.4 Myr: A core formed at 2.21 AU, 1.79 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice
- Beri X a: 64 Myr: An ocean formed under the ice · 64 Myr: An atmosphere gathered · 2 large impacts, the largest crater 353 km
- **Beri XI**: 17 Myr: A core formed at 4.13 AU, 3.30 M⊕ of solids · 20 Myr: Volcanoes became active · 20 Myr: An ocean formed under the ice · 23 Myr: The last of the atmosphere was lost · 3 large impacts, the largest crater 1795 km
- **Beri XII**: 14 Myr: A core formed at 6.53 AU, 1.81 M⊕ of solids · 17 Myr: Volcanoes became active · 17 Myr: An ocean formed under the ice · 20 Myr: The last of the atmosphere was lost
- **Beri XIII**: 30 Myr: A core formed at 11.71 AU, 0.0752 M⊕ of solids · 33 Myr: An ocean formed under the ice

<a id="16c-18"></a>

## Beindena (`16c-18`)

Seed `16c-18` · generator 11 · age 7.28 Gyr · migration: Grand tack (Beindena VI)

Beindena is a K (orange dwarf) star of 0.80 M☉, 7.28 Gyr old, with 9 planets (3 rocky, 2 sub-Neptunes, 1 gas giant, 2 ice giants and 1 icy), 15 moons (11 large enough to have a world), 29 asteroids, 5 comets. A giant moved inward, then out again, and thinned the inner system. Of note: oceans under ice on Beindena IX; 0.1 bar or more of nitrogen on Beindena II and Beindena IV; active volcanoes on Beindena I, Beindena II and Beindena IV; resonant chains of moons round Beindena VII and Beindena VIII; rings round Beindena V, Beindena VI, Beindena VII and Beindena VIII.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.802 M☉ |
| Luminosity | 0.371 L☉ |
| Radius | 0.838 R☉ |
| Temperature | 4919 K |
| Age; main-sequence lifetime | 7.28 Gyr; 21.64 Gyr |
| Metallicity | 0.95 × Sun |
| Early heat (²⁶Al) | 2.70 × Sun |
| Element mix (× Sun) | phosphorus 1.23, sulfur 1.09, C/O 0.89, uranium and thorium 0.64 |
| Disk | 0.019 M☉, 0.031 AU to 40.3 AU, gas gone at 1.3 Myr |
| Ice lines | water 1.65 AU, ammonia 6.61 AU, carbon dioxide 7.46 AU, methane 53.0 AU |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Beindena I** | rocky, locked | 0.14 AU | 0.111 | 5.0° | 21.5 d | 1.21 M⊕ | 6,808 | 5.47 | 531 K | 74% rock, 26% iron |
| **Beindena II** | rocky, locked | 0.21 AU | 0.053 | 3.8° | 39.1 d | 1.53 M⊕ | 7,212 | 5.81 | 435 K | 71% rock, 29% iron |
| **Beindena III** | sub-Neptune, locked | 0.40 AU | 0.164 | 7.8° | 103 d | 4.3 M⊕ | 19,602 | 0.81 | 315 K | 69% rock, 26% iron, 5% gas; hydrogen envelope 4.6% of the mass |
| **Beindena IV** | rocky | 0.59 AU | 0.084 | 4.7° | 187 d | 1.82 M⊕ | 7,436 | 6.33 | 258 K | 63% rock, 37% iron |
| **Beindena V** | sub-Neptune | 1.02 AU | 0.225 | 3.4° | 419 d | 4.55 M⊕ | 11,791 | 3.95 | 198 K | 67% rock, 32% iron; hydrogen envelope 0.39% of the mass |
| **Beindena VI** | gas giant | 2.69 AU | 0.064 | 2.6° | 4.92 yr | 197 M⊕ | 72,944 | 0.72 | 121 K | 91% gas, 5% water, 2% rock, 1% iron |
| ↳ Beindena VI a | disk moon | 6.51 Rp (474,785 km) | 0.001 | 0.8° | 2.69 d | 1.4 × 10²² kg (0.00231 M⊕) | 1,019 | 3.12 |  | 56% rock, 34% iron, 10% water |
| ↳ Beindena VI b | disk moon | 11.1 Rp (806,072 km) | 0.000 | 0.3° | 5.95 d | 4.8 × 10²² kg (0.00809 M⊕) | 2,003 | 1.44 |  | 56% water, 26% rock, 17% iron |
| ↳ Beindena VI c | disk moon | 15.8 Rp (1,155,133 km) | 0.003 | 0.8° | 10.2 d | 3.0 × 10²² kg (0.00499 M⊕) | 1,717 | 1.41 |  | 57% water, 32% rock, 11% iron |
| ↳ Beindena VI d | capture moon, small | 67.3 Rp (4,910,727 km) | 0.297 | 53.3° | 89.4 d | 9.3 × 10¹⁶ kg | 27 | 1.09 |  | 59% water, 30% rock, 10% iron |
| ↳ Beindena VI e | capture moon, small | 104 Rp (7,611,598 km) | 0.180 | 127.5° | 173 d | 5.8 × 10¹⁵ kg | 11 | 1.11 |  | 60% water, 25% rock, 15% iron |
| **Beindena VII** | ice giant | 13.6 AU | 0.026 | 8.2° | 55.9 yr | 29.4 M⊕ | 30,976 | 1.41 | 54 K | 52% water, 20% rock, 10% other ices, 10% iron, 8% gas |
| ↳ Beindena VII a | disk moon | 5.96 Rp (184,675 km) | 0.003 | 0.3° | 1.69 d | 6.9 × 10²¹ kg (0.00115 M⊕) | 747 | 3.95 |  | 72% rock, 28% iron |
| ↳ Beindena VII b | disk moon | 9.46 Rp (293,151 km) | 0.002 | 0.0° | 3.37 d | 4.2 × 10²¹ kg | 856 | 1.59 |  | 39% water, 39% rock, 14% iron, 8% other ices |
| ↳ Beindena VII c | disk moon | 16.7 Rp (518,342 km) | 0.003 | 0.1° | 7.93 d | 4.0 × 10²¹ kg | 873 | 1.45 |  | 47% water, 27% rock, 17% iron, 9% other ices |
| ↳ Beindena VII d | disk moon | 32.8 Rp (1,017,399 km) | 0.000 | 0.7° | 21.8 d | 5.6 × 10²¹ kg | 988 | 1.38 |  | 50% water, 24% rock, 15% iron, 10% other ices |
| **Beindena VIII** | ice giant | 22.3 AU | 0.049 | 2.7° | 118 yr | 23.1 M⊕ | 27,625 | 1.56 | 42 K | 53% water, 20% rock, 11% other ices, 9% iron, 7% gas |
| ↳ Beindena VIII a | disk moon | 5.12 Rp (141,512 km) | 0.001 | 0.1° | 1.28 d | 7.7 × 10²¹ kg (0.00129 M⊕) | 773 | 3.98 |  | 71% rock, 29% iron |
| ↳ Beindena VIII b | disk moon | 8.28 Rp (228,635 km) | 0.005 | 0.6° | 2.62 d | 2.1 × 10²¹ kg | 653 | 1.79 |  | 39% rock, 33% water, 21% iron, 7% other ices |
| ↳ Beindena VIII c | disk moon | 13.3 Rp (367,288 km) | 0.001 | 0.7° | 5.34 d | 3.0 × 10²¹ kg | 807 | 1.35 |  | 52% water, 26% rock, 12% iron, 10% other ices |
| ↳ Beindena VIII d | disk moon | 21.9 Rp (603,678 km) | 0.003 | 0.9° | 11.2 d | 1.8 × 10²¹ kg | 671 | 1.43 |  | 48% water, 28% rock, 15% iron, 10% other ices |
| ↳ Beindena VIII e | capture moon, small | 768 Rp (21,207,958 km) | 0.449 | 129.0° | 6.41 yr | 1.0 × 10¹⁸ kg | 62 | 1.02 |  | 56% water, 25% rock, 11% other ices, 8% iron |
| ↳ Beindena VIII f | capture moon, small | 1100 Rp (30,422,905 km) | 0.129 | 32.6° | 11 yr | 1.2 × 10¹⁸ kg | 65 | 1.04 |  | 55% water, 20% rock, 13% iron, 11% other ices |
| **Beindena IX** | icy | 33.7 AU | 0.090 | 4.4° | 218 yr | 4.16 M⊕ | 12,224 | 3.25 | 34 K | 47% water, 32% rock, 11% iron, 9% other ices |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Beindena I** | volcanic | renewed today | None | 563 K | none | none | yes | none | 0.51 × Earth’s, radioactive |  |  |
| **Beindena II** | volcanic | renewed today | Carbon dioxide, 214 bar, with 1.2% nitrogen | 1379 K | none | none | yes | none | 0.63 × Earth’s, radioactive |  |  |
| **Beindena III** | gaseous |  | Hydrogen (no surface) | 473 K at 1 bar | none | none |  | none | 1.29 × Earth’s, radioactive |  |  |
| **Beindena IV** | volcanic | renewed today | Carbon dioxide, 273 bar, with 1.2% nitrogen | 880 K | none | none | yes | none | 0.67 × Earth’s, radioactive |  |  |
| **Beindena V** | gaseous |  | Hydrogen (no surface) | 298 K at 1 bar | none | none |  | none | 1.29 × Earth’s, radioactive |  |  |
| **Beindena VI** | gaseous |  | Hydrogen (no surface) | 182 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Beindena VI a | old ice | about 6.7 billion years | None | 114 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark trailing side |  |
| ↳ Beindena VI b | old ice | about 6.9 billion years | None | 114 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark trailing side |  |
| ↳ Beindena VI c | old ice | about 6.9 billion years | None | 119 K | none | global |  | none | Under 0.01 × Earth’s | separated into rock and ice, dark leading side, dark trailing side |  |
| **Beindena VII** | gaseous |  | Hydrogen (no surface) | 81 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Beindena VII a | cratered | about 6.3 billion years | None | 57 K | none | polar caps |  | none | 0.10 × Earth’s, mostly tidal | resonant chain, tidally heated |  |
| ↳ Beindena VII b | old ice | about 7.2 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, separated into rock and ice |  |
| ↳ Beindena VII c | old ice | about 7.3 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Beindena VII d | old ice | about 6.9 billion years | None | 51 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| **Beindena VIII** | gaseous |  | Hydrogen (no surface) | 63 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Beindena VIII a | cratered | about 6 billion years | None | 45 K | none | polar caps |  | none | Under 0.01 × Earth’s | once tidally heated |  |
| ↳ Beindena VIII b | old ice | about 7.3 billion years | None | 43 K | none | global |  | none | Under 0.01 × Earth’s | never separated |  |
| ↳ Beindena VIII c | old ice | about 7.3 billion years | None | 40 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Beindena VIII d | old ice | about 7.3 billion years | None | 44 K | none | global |  | none | Under 0.01 × Earth’s | never separated, dark leading side |  |
| **Beindena IX** | icy | renewed today | Nitrogen, 0.0018 mbar | 32 K | under ice | global |  | none | 0.42 × Earth’s, radioactive | separated into rock and ice |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Beindena I** | A volcanic planet |  |  |
| **Beindena II** | A volcanic planet under 214 bar of carbon dioxide |  |  |
| **Beindena III** | A sub-Neptune |  |  |
| **Beindena IV** | A volcanic planet under 273 bar of carbon dioxide |  |  |
| **Beindena V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.8 planet radii, origin: dust, 1.6 × 10⁹ kg, τ 0.000011 |
| **Beindena VI** | A gas giant |  | Faint dust rings, 1.3 to 2.5 planet radii, origin: dust, 5.6 × 10¹¹ kg, τ 0.00022 |
| ↳ Beindena VI a | A moon of old ice, dark on its trailing side, partly separated into rock and ice |  |  |
| ↳ Beindena VI b | A large moon of old ice, dark on its trailing side, separated into rock and ice |  |  |
| ↳ Beindena VI c | A moon of old, dark ice, separated into rock and ice |  |  |
| **Beindena VII** | An ice giant |  | Bright ice rings, 1.2 to 2.5 planet radii, origin: a torn moon, 1.4 × 10¹⁹ kg, τ 1.8 |
| ↳ Beindena VII a | A small, tidally heated moon of cratered rock in a resonant chain | innermost, forced e 0.0032 |  |
| ↳ Beindena VII b | A moon of old ice in a resonant chain, separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0019 |  |
| ↳ Beindena VII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Beindena VII d | A moon of old ice, partly separated into rock and ice |  |  |
| **Beindena VIII** | An ice giant |  | Faint dust rings, 1.3 to 3.2 planet radii, origin: dust, 1.0 × 10¹² kg, τ 0.000057 |
| ↳ Beindena VIII a | A small, once tidally heated moon of cratered rock | innermost, forced e 0.0030, broke 6.0 Gyr ago |  |
| ↳ Beindena VIII b | A small moon of old ice, never separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0015, broke 6.0 Gyr ago |  |
| ↳ Beindena VIII c | A moon of old ice, partly separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0044, broke 6.0 Gyr ago |  |
| ↳ Beindena VIII d | A small moon of old, dark ice, never separated into rock and ice |  |  |
| **Beindena IX** | A large planet with an ocean under young ice, separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Beindena I** | Silicate rock (crust, 74% of the body, 1.7 × 10¹⁸ t); Lean sulfide ore (lava plains, 0.73% copper, 3.4 × 10¹⁵ t); Lean rare-earth ore (crust, 0.052% rare earths, 3.0 × 10¹⁵ t); Lean uranium ore (crust, 0.0015% uranium, 1.4 × 10¹⁵ t); Lean phosphate (crust, 2.9% phosphorus, 9.3 × 10¹⁴ t) |
| **Beindena II** | Carbon dioxide (air, 99% of the air, 1.2 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.4 × 10¹⁶ t); Silicate rock (crust, 71% of the body, 2.0 × 10¹⁸ t); Lean sulfide ore (lava plains, 1.2% copper, 4.3 × 10¹⁵ t); Lean sulfide ore (impact crater, 0.38% copper, 1.4 × 10¹² t); Lean rare-earth ore (crust, 0.14% rare earths, 6.3 × 10¹⁵ t); Lean uranium ore (crust, 0.0011% uranium, 7.9 × 10¹⁴ t); Lean phosphate (crust, 1.6% phosphorus, 6.1 × 10¹⁴ t) |
| **Beindena IV** | Carbon dioxide (air, 99% of the air, 1.4 × 10¹⁸ t); Nitrogen (air, 1.2% of the air, 1.7 × 10¹⁶ t); Silicate rock (crust, 63% of the body, 2.1 × 10¹⁸ t); Lean phosphate (crust, 3.7% phosphorus, 3.1 × 10¹⁵ t) |
| ↳ Beindena VI a | Water ice (surface ice, 10% of the body, 1.3 × 10¹⁵ t) |
| ↳ Beindena VI b | Water ice (surface ice, 56% of the body, 2.6 × 10¹⁶ t) |
| ↳ Beindena VI c | Water ice (surface ice, 57% of the body, 2.0 × 10¹⁶ t) |
| ↳ Beindena VI d | Water ice (whole body, 59% of the body, 5.6 × 10¹³ t); Carbonaceous rock (whole body, 2% carbon, 3.8 × 10¹³ t) |
| ↳ Beindena VI e | Water ice (whole body, 59% of the body, 3.4 × 10¹² t); Carbonaceous rock (whole body, 1% carbon, 2.3 × 10¹² t); Salts (whole body, 12% of the body, 1.2 × 10¹¹ t) |
| ↳ Beindena VII a | Water ice (polar craters, 2.2% of the body, 9.1 × 10⁹ t); Silicate rock (crust, 72% of the body, 2.1 × 10¹⁶ t); Lean light-metal ore (crust, 6.8% light metals, 4.2 × 10¹³ t) |
| ↳ Beindena VII b | Water ice (surface ice, 40% of the body, 3.4 × 10¹⁵ t); Carbon dioxide (surface ice, 6.3% of the body, 5.4 × 10¹⁴ t); Lean ammonia (surface ice, 1.2% of the ice, 4.0 × 10¹⁵ t) |
| ↳ Beindena VII c | Water ice (surface ice, 44% of the body, 3.9 × 10¹⁵ t); Carbon dioxide (surface ice, 10% of the body, 9.3 × 10¹⁴ t); Lean ammonia (surface ice, 1.4% of the ice, 5.0 × 10¹⁵ t) |
| ↳ Beindena VII d | Water ice (surface ice, 46% of the body, 5.3 × 10¹⁵ t); Carbon dioxide (surface ice, 13% of the body, 1.5 × 10¹⁵ t); Lean ammonia (surface ice, 0.77% of the ice, 6.9 × 10¹⁵ t) |
| ↳ Beindena VIII a | Water ice (polar craters, 4.9% of the body, 1.2 × 10¹⁰ t); Silicate rock (crust, 71% of the body, 2.3 × 10¹⁶ t); **Rich light-metal ore (lava plains, 12% light metals, 1.1 × 10¹³ t)**; Lean light-metal ore (crust, 6.2% light metals, 1.2 × 10¹³ t); Lean sulfide ore (impact crater, 1.4% copper, 2.4 × 10¹² t); Lean rare-earth ore (crust, 0.18% rare earths, 3.6 × 10¹³ t); Lean uranium ore (crust, 0.0016% uranium, 9.7 × 10¹² t) |
| ↳ Beindena VIII b | Water ice (surface ice, 37% of the body, 1.8 × 10¹⁵ t); Carbon dioxide (surface ice, 2% of the body, 1.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.65% of the ice, 2.0 × 10¹⁵ t); Carbonaceous rock (crust, 1% carbon, 1.6 × 10¹⁶ t) |
| ↳ Beindena VIII c | Water ice (surface ice, 55% of the body, 4.2 × 10¹⁵ t); Carbon dioxide (surface ice, 5.9% of the body, 4.5 × 10¹⁴ t); Lean ammonia (surface ice, 1.3% of the ice, 4.7 × 10¹⁵ t) |
| ↳ Beindena VIII d | Water ice (surface ice, 50% of the body, 2.7 × 10¹⁵ t); Carbon dioxide (surface ice, 5.8% of the body, 3.0 × 10¹⁴ t); Lean ammonia (surface ice, 1.3% of the ice, 3.0 × 10¹⁵ t); Carbonaceous rock (crust, 6.3% carbon, 1.7 × 10¹⁶ t) |
| ↳ Beindena VIII e | Water ice (whole body, 59% of the body, 6.1 × 10¹⁴ t); Carbon dioxide (whole body, 6.4% of the body, 6.6 × 10¹³ t); Lean ammonia (whole body, 0.62% of the ice, 6.9 × 10¹⁴ t); Carbonaceous rock (whole body, 1.7% carbon, 3.4 × 10¹⁴ t) |
| ↳ Beindena VIII f | Water ice (whole body, 57% of the body, 6.8 × 10¹⁴ t); Carbon dioxide (whole body, 8.1% of the body, 9.8 × 10¹³ t); Lean ammonia (whole body, 0.62% of the ice, 7.9 × 10¹⁴ t); Carbonaceous rock (whole body, 6% carbon, 4.1 × 10¹⁴ t); Salts (whole body, 5.6% of the body, 2.4 × 10¹³ t) |
| **Beindena IX** | Water ice (surface ice, 50% of the body, 8.8 × 10¹⁷ t); Carbon dioxide (surface ice, 5.7% of the body, 1.0 × 10¹⁷ t); Methane (surface ice, 0.38% of the body, 6.6 × 10¹⁵ t); Lean ammonia (surface ice, 1.4% of the ice, 1.0 × 10¹⁸ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Inner belt 4.42 to 11.04 AU | asteroid | 4.3 × 10⁻⁴ M⊕ | 1.4 million / 6,100 / 26 | 396 km | 48% stony, 48% carbon-rich, 5% metal | 0.12, 8.0° |

Named small bodies: 29 asteroids, 5 comets (inner belt: asteroid 26, stray: asteroid 3, comet: comet 5); 23 melted at least partly, 9 broken iron cores.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Beindena A-1 | asteroid, inner belt | 7.39 AU, 0.26 | 396 | partial | Water ice (whole body, 59% of the body, 2.1 × 10¹⁷ t); Carbonaceous rock (whole body, 1.6% carbon, 1.5 × 10¹⁷ t); Salts (whole body, 17% of the body, 7.2 × 10¹⁵ t) |
| Beindena A-2 | asteroid, inner belt | 6.36 AU, 0.12 | 279 | full, broken core | **Rich iron-nickel (whole body, 89% metal, 5.9 × 10¹⁷ t)**; Lean platinum-group ore (whole body, 0.75 g/t platinum group, 5.9 × 10¹⁷ t) |
| Beindena A-3 | asteroid, inner belt | 4.89 AU, 0.08 | 84 | partial | Water ice (whole body, 59% of the body, 1.6 × 10¹⁵ t); Carbonaceous rock (whole body, 2.3% carbon, 1.1 × 10¹⁵ t) |
| Beindena A-4 | asteroid, inner belt | 9.58 AU, 0.15 | 73 | partial | Water ice (whole body, 60% of the body, 1.1 × 10¹⁵ t); Carbonaceous rock (whole body, 2.4% carbon, 7.1 × 10¹⁴ t) |
| Beindena A-5 | asteroid, stray | 4.93 AU, 0.80 | 53 | full | Silicate rock (whole body, 64% of the body, 1.4 × 10¹⁵ t) |

Rich deposits on small bodies: iron-nickel on 9, platinum-group ore on 3.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Beindena I**: 14 yr: A core formed at 0.14 AU, 1.21 M⊕ of solids · 1.3 Myr: A moving giant stirred its orbit to e 0.123, i 5.0° · 10 Myr: Volcanoes became active · 90 Myr: Asteroids and comets brought water, 4.81e-4 M⊕ · 379 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 476 Myr: The last of the water escaped to space · 1.5 Gyr: The last of the atmosphere was lost · 7.3 Gyr: The star's tides rounded its orbit from e 0.123 to 0.111 · 2 large impacts, the largest crater 1748 km
- **Beindena II**: 161 yr: A core formed at 0.21 AU, 1.53 M⊕ of solids · 1.3 Myr: A moving giant stirred its orbit to e 0.053, i 3.8° · 10 Myr: Volcanoes became active · 68 Myr: Asteroids and comets brought water, 2.07e-4 M⊕ · 379 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 476 Myr: The last of the water escaped to space · 3 large impacts, the largest crater 1042 km
- **Beindena III**: 510 yr: A core formed at 0.40 AU, 4.10 M⊕ of solids · 1.3 Myr: A moving giant stirred its orbit to e 0.213, i 7.8° · 10 Myr: The surface water boiled · 91 Myr: Asteroids and comets brought water, 0.00801 M⊕ · 1 large impact, the largest crater 230 km
- **Beindena IV**: 942 yr: A core formed at 0.59 AU, 1.82 M⊕ of solids · 1.3 Myr: A moving giant stirred its orbit to e 0.110, i 4.7° · 10 Myr: Volcanoes became active · 10 Myr: The surface water boiled · 12 Myr: Asteroids and comets brought water, 4.18e-4 M⊕ · 379 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 476 Myr: The last of the water escaped to space
- **Beindena V**: 9.2 kyr: A core formed at 1.02 AU, 4.53 M⊕ of solids · 1.3 Myr: A moving giant stirred its orbit to e 0.225, i 3.4° · 10 Myr: The surface ice melted into seas · 26 Myr: Asteroids and comets brought water, 0.0201 M⊕ · 3 large impacts, the largest crater 1528 km
- **Beindena VI**: 33 kyr: A core formed at 2.26 AU, 17.3 M⊕ of solids · 33 kyr: It gathered gas into a gas giant of 197 M⊕ · 1.3 Myr: It turned back outward at 0.87 AU (the grand tack) · 1.3 Myr: It migrated from 2.26 AU to 2.69 AU
- Beindena VI a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 122 Myr: The volcanoes fell silent · 1.2 Gyr: Life began in the ocean under the ice · 3.7 Gyr: The ocean under the ice froze solid · 3.7 Gyr: Life under the ice died out as its ocean froze · 1 large impact, the largest crater 598 km
- Beindena VI b: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 62 Myr: The last of the atmosphere was lost · 3.7 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 1730 km
- Beindena VI c: 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 49 Myr: The last of the atmosphere was lost · 1.2 Gyr: Life began in the ocean under the ice · 4.6 Gyr: The ocean under the ice froze solid · 4.6 Gyr: Life under the ice died out as its ocean froze · 1 large impact, the largest crater 1050 km
- **Beindena VII**: 2.7 Myr: A core formed at 13.59 AU, 27.2 M⊕ of solids · 2.7 Myr: It gathered gas into an ice giant of 29.4 M⊕ · 2.7 Myr: A moving giant stirred its orbit to e 0.029, i 8.2° · 330 Myr: A moon that came too close was torn apart into rings
- Beindena VII a: 10 Myr: Volcanoes became active · 302 Myr: The volcanoes fell silent · 7.3 Gyr: Ice gathered in craters at the poles that never see the sun · 2 large impacts, the largest crater 592 km
- Beindena VII b: 10 Myr: An ocean formed under the ice · 1.9 Gyr: The ocean under the ice froze solid · 1 large impact, the largest crater 198 km
- Beindena VII c: 10 Myr: An ocean formed under the ice · 750 Myr: The ocean under the ice froze solid · 1 large impact, the largest crater 136 km
- Beindena VII d: 10 Myr: An ocean formed under the ice · 97 Myr: An atmosphere gathered · 122 Myr: The last of the atmosphere was lost · 1.2 Gyr: The ocean under the ice froze solid · 3 large impacts, the largest crater 851 km
- **Beindena VIII**: 19 Myr: A core formed at 22.31 AU, 21.4 M⊕ of solids · 19 Myr: It gathered gas into an ice giant of 23.1 M⊕ · 19 Myr: A moving giant stirred its orbit to e 0.132, i 2.7°
- Beindena VIII a: 20 Myr: Volcanoes became active · 379 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.3 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1.5 Gyr: The volcanoes fell silent · 7.3 Gyr: Ice gathered in craters at the poles that never see the sun · 3 large impacts, the largest crater 692 km
- Beindena VIII b: 1.3 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away · 1 large impact, the largest crater 265 km
- Beindena VIII c: 20 Myr: An ocean formed under the ice · 598 Myr: The ocean under the ice froze solid · 1.3 Gyr: Its resonance with its neighbouring moons broke, and the tides that heated it began to die away
- Beindena VIII d: 
- **Beindena IX**: 30 Myr: A core formed at 33.70 AU, 4.16 M⊕ of solids · 30 Myr: A moving giant stirred its orbit to e 0.214, i 4.4° · 31 Myr: Volcanoes became active · 31 Myr: An ocean formed under the ice · 39 Myr: The last of the atmosphere was lost · 5.8 Gyr: An atmosphere gathered · 3 large impacts, the largest crater 1534 km

<a id="16c-19"></a>

## Thomondei (`16c-19`)

Seed `16c-19` · generator 11 · age 4.23 Gyr · migration: None

Thomondei is a K (orange dwarf) star of 0.69 M☉, 4.23 Gyr old, with 9 planets (3 rocky, 3 sub-Neptunes, 1 gas giant, 1 ice giant and 1 icy), 11 moons (8 large enough to have a world), 25 asteroids, 6 comets. The planets stayed about where they formed. An M (red dwarf) companion, Thomondei B, orbits at 529 AU. Of note: surface water on Thomondei IV; surface life on Thomondei IV; life under the ice of Thomondei VII a; oceans under ice on Thomondei VII a; 0.1 bar or more of nitrogen on Thomondei II and Thomondei IV; active volcanoes on Thomondei I, Thomondei II and Thomondei IV; resonant chains of moons round Thomondei VII and Thomondei VIII; rings round Thomondei III, Thomondei V, Thomondei VII and Thomondei VIII.

### Star

|  |  |
| --- | --- |
| Type | K (orange dwarf) |
| Phase | main sequence |
| Mass | 0.686 M☉ |
| Luminosity | 0.184 L☉ |
| Radius | 0.74 R☉ |
| Temperature | 4393 K |
| Age; main-sequence lifetime | 4.23 Gyr; 37.37 Gyr |
| Metallicity | 0.76 × Sun |
| Early heat (²⁶Al) | 0.96 × Sun |
| Element mix (× Sun) | phosphorus 0.60, sulfur 0.75, C/O 0.99, uranium and thorium 0.76 |
| Disk | 0.0069 M☉, 0.021 AU to 34.8 AU, gas gone at 6.4 Myr |
| Ice lines | water 1.16 AU, ammonia 4.65 AU, carbon dioxide 5.25 AU, methane 37.3 AU |

### Companion

|  |  |
| --- | --- |
| Name | Thomondei B |
| Type | M (red dwarf) |
| Mass | 0.430 M☉ |
| Luminosity | 0.0298 L☉ |
| Radius; temperature | 0.509 R☉; 3362 K |
| Orbit | a 529 AU, e 0.29, i 10.7° |
| Periapsis | 375.4 AU |
| Stable orbits round the main star | out to 109.1 AU |
| What it did | nothing logged |

### Planets and moons

Moons follow their planet (↳). Small moons, under 10¹⁹ kg, have no world and appear only in the first and last tables.

#### Orbit and size

| Body | Kind | a | e | i | Period | Mass | Radius, km | Density, g/cm³ | T eq | Made of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Thomondei I** | rocky, locked | 0.19 AU | 0.056 | 4.4° | 36.3 d | 0.65 M⊕ | 5,611 | 5.24 | 384 K | 61% rock, 39% iron |
| **Thomondei II** | rocky, locked | 0.33 AU | 0.077 | 1.6° | 85.2 d | 0.835 M⊕ | 6,010 | 5.48 | 289 K | 62% rock, 38% iron |
| **Thomondei III** | sub-Neptune | 0.63 AU | 0.024 | 4.2° | 221 d | 2.43 M⊕ | 16,471 | 0.77 | 210 K | 58% rock, 39% iron, 3% gas; hydrogen envelope 2.8% of the mass |
| **Thomondei IV** | rocky | 0.98 AU | 0.097 | 1.7° | 425 d | 0.842 M⊕ | 6,013 | 5.52 | 169 K | 61% rock, 39% iron |
| **Thomondei V** | sub-Neptune | 1.64 AU | 0.055 | 2.5° | 924 d | 5.78 M⊕ | 19,546 | 1.10 | 130 K | 50% water, 32% rock, 15% iron, 3% gas; hydrogen envelope 3.3% of the mass |
| ↳ Thomondei V a | capture moon, small | 54.1 Rp (1,056,678 km) | 0.253 | 160.8° | 52 d | 7.0 × 10¹⁴ kg | 5.4 | 1.04 |  | 65% water, 22% rock, 13% iron |
| **Thomondei VI** | sub-Neptune | 2.78 AU | 0.012 | 3.9° | 5.59 yr | 4.88 M⊕ | 20,141 | 0.85 | 100 K | 58% water, 23% rock, 15% iron, 4% gas; hydrogen envelope 4.2% of the mass |
| **Thomondei VII** | gas giant | 5.97 AU | 0.062 | 2.5° | 17.6 yr | 141 M⊕ | 74,008 | 0.50 | 68 K | 92% gas, 4% water, 2% rock, 1% iron |
| ↳ Thomondei VII a | disk moon | 6.51 Rp (481,837 km) | 0.005 | 0.4° | 3.24 d | 2.1 × 10²² kg (0.0035 M⊕) | 1,175 | 3.08 |  | 55% rock, 34% iron, 9% water, 2% other ices |
| ↳ Thomondei VII b | disk moon | 10.3 Rp (764,866 km) | 0.002 | 0.8° | 6.48 d | 1.2 × 10²² kg (0.00194 M⊕) | 1,214 | 1.55 |  | 42% water, 32% rock, 17% iron, 8% other ices |
| ↳ Thomondei VII c | disk moon | 16.4 Rp (1,214,151 km) | 0.005 | 0.1° | 13 d | 1.7 × 10²² kg (0.00285 M⊕) | 1,486 | 1.24 |  | 58% water, 22% rock, 12% other ices, 8% iron |
| ↳ Thomondei VII d | disk moon | 26 Rp (1,927,342 km) | 0.003 | 0.8° | 25.9 d | 1.4 × 10²² kg (0.00233 M⊕) | 1,373 | 1.28 |  | 55% water, 24% rock, 11% other ices, 10% iron |
| ↳ Thomondei VII e | capture moon, small | 125 Rp (9,252,916 km) | 0.487 | 150.3° | 273 d | 2.2 × 10¹⁵ kg | 8.1 | 1.01 |  | 58% water, 19% rock, 12% iron, 12% other ices |
| **Thomondei VIII** | ice giant | 12.9 AU | 0.064 | 3.2° | 56 yr | 16.6 M⊕ | 24,270 | 1.66 | 46 K | 45% water, 23% rock, 16% gas, 9% other ices, 8% iron |
| ↳ Thomondei VIII a | disk moon | 5.44 Rp (131,982 km) | 0.002 | 0.3° | 1.35 d | 7.3 × 10²¹ kg (0.00122 M⊕) | 765 | 3.89 |  | 74% rock, 26% iron |
| ↳ Thomondei VIII b | disk moon | 8.63 Rp (209,507 km) | 0.004 | 0.3° | 2.71 d | 4.4 × 10²¹ kg | 827 | 1.84 |  | 44% rock, 31% water, 19% iron, 6% other ices |
| ↳ Thomondei VIII c | disk moon | 14.4 Rp (349,115 km) | 0.009 | 0.1° | 5.83 d | 8.3 × 10²¹ kg (0.0014 M⊕) | 1,163 | 1.27 |  | 56% water, 23% rock, 11% other ices, 9% iron |
| ↳ Thomondei VIII d | disk moon | 26.7 Rp (649,027 km) | 0.003 | 0.8° | 14.8 d | 1.5 × 10²¹ kg | 659 | 1.27 |  | 57% water, 22% rock, 11% other ices, 10% iron |
| ↳ Thomondei VIII e | capture moon, small | 385 Rp (9,346,769 km) | 0.380 | 171.4° | 807 d | 1.4 × 10¹⁷ kg | 32 | 1.03 |  | 55% water, 22% rock, 12% iron, 11% other ices |
| **Thomondei IX** | icy | 20.0 AU | 0.059 | 3.0° | 108 yr | 0.0996 M⊕ | 4,534 | 1.52 | 37 K | 52% water, 28% rock, 10% other ices, 10% iron |

a: planets in AU, moons in planet radii (Rp) and km. i: planets' and most moons' to the disk's plane, disk moons' to their planet's equator. T eq: a planet's equilibrium temperature at a Bond albedo of 0.3.

#### Worlds

| Body | Surface | Surface age | Air | Temperature | Ocean | Ice | Volcanic | Life | Interior heat | Traits | Going on now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Thomondei I** | volcanic | renewed today | None | 406 K | none | none | yes | none | 0.68 × Earth’s, radioactive |  |  |
| **Thomondei II** | volcanic | renewed today | Carbon dioxide, 90.2 bar, with 1.2% nitrogen | 710 K | none | none | yes | none | 0.87 × Earth’s, radioactive |  |  |
| **Thomondei III** | gaseous |  | Hydrogen (no surface) | 315 K at 1 bar | none | none |  | none | 2.02 × Earth’s, radioactive |  |  |
| **Thomondei IV** | continental | renewed today | Carbon dioxide, 22.3 bar, with 4.8% nitrogen and oxygen | 289 K | surface | none | yes | oxygen-making | 0.87 × Earth’s, radioactive |  |  |
| **Thomondei V** | gaseous |  | Hydrogen (no surface) | 196 K at 1 bar | none | none |  | none | 1.14 × Earth’s, radioactive | separated into rock and ice |  |
| **Thomondei VI** | gaseous |  | Hydrogen (no surface) | 150 K at 1 bar | none | none |  | none | 0.74 × Earth’s, radioactive | separated into rock and ice |  |
| **Thomondei VII** | gaseous |  | Hydrogen (no surface) | 102 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Thomondei VII a | icy | renewed today | None | 57 K | under ice | global |  | under the ice | 0.04 × Earth’s, mostly tidal | resonant chain, partly separated, dark trailing side |  |
| ↳ Thomondei VII b | old ice | about 4.1 billion years | None | 64 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark trailing side |  |
| ↳ Thomondei VII c | old ice | about 4.2 billion years | None | 70 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, never separated, dark trailing side |  |
| ↳ Thomondei VII d | old ice | about 4.2 billion years | None | 67 K | none | global |  | none | Under 0.01 × Earth’s | resonant chain, partly separated, dark leading side |  |
| **Thomondei VIII** | gaseous |  | Hydrogen (no surface) | 70 K at 1 bar | none | none |  | none |  |  |  |
| ↳ Thomondei VIII a | cratered | about 3.3 billion years | None | 49 K | none | none |  | none | 0.15 × Earth’s, mostly tidal | resonant chain, tidally heated |  |
| ↳ Thomondei VIII b | old ice | about 4 billion years | None | 47 K | none | global |  | none | 0.02 × Earth’s, mostly tidal | resonant chain, never separated |  |
| ↳ Thomondei VIII c | old ice | about 4.2 billion years | None | 44 K | none | global |  | none | Under 0.01 × Earth’s | partly separated |  |
| ↳ Thomondei VIII d | old ice | about 4.1 billion years | None | 46 K | none | global |  | none | Under 0.01 × Earth’s | partly separated, dark leading side |  |
| **Thomondei IX** | old ice | about 1.4 billion years | Nitrogen, 0.0098 mbar | 38 K | none | global |  | none | 0.05 × Earth’s, radioactive | never separated |  |

#### Character, chains and rings

| Body | Character | Resonant chain | Rings |
| --- | --- | --- | --- |
| **Thomondei I** | A volcanic planet |  |  |
| **Thomondei II** | A volcanic planet under 90.2 bar of carbon dioxide |  |  |
| **Thomondei III** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 3.2 × 10¹⁰ kg, τ 0.000042 |
| **Thomondei IV** | A volcanic planet under 22.3 bar of carbon dioxide and oxygen, with oceans and continents |  |  |
| **Thomondei V** | A sub-Neptune |  | Faint dust rings, 1.3 to 2.4 planet radii, origin: dust, 1.7 × 10⁹ kg, τ 0.0000011 |
| **Thomondei VI** | A sub-Neptune |  |  |
| **Thomondei VII** | A gas giant |  | Bright ice rings, 1.1 to 1.7 planet radii, origin: a torn moon, 4.2 × 10¹⁹ kg, τ 1.7 |
| ↳ Thomondei VII a | A moon in a resonant chain, with an ocean under young ice, dark on its trailing side | innermost, forced e 0.0051 |  |
| ↳ Thomondei VII b | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0018 |  |
| ↳ Thomondei VII c | A moon of old ice in a resonant chain, dark on its trailing side | 2 : 1 with the moon inside, forced e 0.0047 |  |
| ↳ Thomondei VII d | A moon of old, dark ice in a resonant chain | 2 : 1 with the moon inside, forced e 0.0028 |  |
| **Thomondei VIII** | An ice giant |  | Faint dust rings, 1.3 to 2.1 planet radii, origin: dust, 8.8 × 10¹⁰ kg, τ 0.000018 |
| ↳ Thomondei VIII a | A small, tidally heated moon of cratered rock in a resonant chain | innermost, forced e 0.0021 |  |
| ↳ Thomondei VIII b | A moon of old ice in a resonant chain, never separated into rock and ice | 2 : 1 with the moon inside, forced e 0.0041 |  |
| ↳ Thomondei VIII c | A moon of old ice, partly separated into rock and ice |  |  |
| ↳ Thomondei VIII d | A small moon of old, dark ice, partly separated into rock and ice |  |  |
| **Thomondei IX** | A planet of old ice, never separated into rock and ice, with a trace of nitrogen |  |  |

#### Deposits

| Body | Deposits (setting, concentration, tonnes; rich in bold) |
| --- | --- |
| **Thomondei I** | Silicate rock (crust, 61% of the body, 1.2 × 10¹⁸ t); Lean phosphate (crust, 1.5% phosphorus, 6.2 × 10¹⁴ t) |
| **Thomondei II** | Carbon dioxide (air, 99% of the air, 4.4 × 10¹⁷ t); Nitrogen (air, 1.2% of the air, 5.3 × 10¹⁵ t); Silicate rock (crust, 62% of the body, 1.4 × 10¹⁸ t); Lean rare-earth ore (crust, 0.14% rare earths, 5.9 × 10¹⁵ t); Lean uranium ore (crust, 0.0017% uranium, 2.6 × 10¹⁵ t) |
| **Thomondei IV** | Carbon dioxide (air, 95% of the air, 1.0 × 10¹⁷ t); Nitrogen (air, 4.8% of the air, 5.3 × 10¹⁵ t); Silicate rock (crust, 61% of the body, 1.4 × 10¹⁸ t); **Rich sulfide ore (crust, 3.2% copper, 1.5 × 10¹⁵ t)**; Lean sulfide ore (lava plains, 0.57% copper, 4.7 × 10¹⁴ t); Lean sulfide ore (impact crater, 0.78% copper, 1.2 × 10¹² t); **Rich uranium ore (crust, 0.13% uranium, 1.5 × 10¹⁵ t)**; **Rich phosphate (old sea beds, 6% phosphorus, 1.5 × 10¹³ t)**; Salts (old sea beds, 7.3% of the body, 7.6 × 10¹³ t) |
| ↳ Thomondei V a | Water ice (whole body, 65% of the body, 4.6 × 10¹¹ t); Carbonaceous rock (whole body, 2% carbon, 2.5 × 10¹¹ t) |
| ↳ Thomondei VII a | Water ice (surface ice, 9.3% of the body, 1.5 × 10¹⁵ t); Carbon dioxide (surface ice, 1.4% of the body, 2.3 × 10¹⁴ t); Methane (surface ice, 0.1% of the body, 1.6 × 10¹³ t); Lean ammonia (surface ice, 0.68% of the ice, 1.8 × 10¹⁵ t); Salts (ocean under ice, 49% of the body, 1.7 × 10¹⁷ t) |
| ↳ Thomondei VII b | Water ice (surface ice, 45% of the body, 7.7 × 10¹⁵ t); Carbon dioxide (surface ice, 4.9% of the body, 8.5 × 10¹⁴ t); Lean ammonia (surface ice, 0.61% of the ice, 8.7 × 10¹⁵ t) |
| ↳ Thomondei VII c | Water ice (surface ice, 51% of the body, 1.3 × 10¹⁶ t); Carbon dioxide (surface ice, 17% of the body, 4.4 × 10¹⁵ t); Lean ammonia (surface ice, 1.4% of the ice, 1.8 × 10¹⁶ t); Carbonaceous rock (crust, 3.2% carbon, 8.3 × 10¹⁶ t) |
| ↳ Thomondei VII d | Water ice (surface ice, 52% of the body, 1.1 × 10¹⁶ t); Carbon dioxide (surface ice, 13% of the body, 2.8 × 10¹⁵ t); Lean ammonia (surface ice, 1% of the ice, 1.5 × 10¹⁶ t) |
| ↳ Thomondei VII e | Water ice (whole body, 51% of the body, 1.1 × 10¹² t); Carbon dioxide (whole body, 16% of the body, 3.5 × 10¹¹ t); Lean ammonia (whole body, 0.68% of the ice, 1.5 × 10¹² t); Carbonaceous rock (whole body, 1.4% carbon, 6.9 × 10¹¹ t); Salts (whole body, 12% of the body, 4.4 × 10¹⁰ t) |
| ↳ Thomondei VIII a | Silicate rock (crust, 74% of the body, 2.2 × 10¹⁶ t); Lean light-metal ore (crust, 5.6% light metals, 2.2 × 10¹³ t) |
| ↳ Thomondei VIII b | Water ice (surface ice, 30% of the body, 2.4 × 10¹⁵ t); Carbon dioxide (surface ice, 5.8% of the body, 4.7 × 10¹⁴ t); Lean ammonia (surface ice, 0.85% of the ice, 3.0 × 10¹⁵ t); Carbonaceous rock (crust, 3.6% carbon, 2.6 × 10¹⁶ t) |
| ↳ Thomondei VIII c | Water ice (surface ice, 59% of the body, 9.2 × 10¹⁵ t); Carbon dioxide (surface ice, 7.9% of the body, 1.2 × 10¹⁵ t); Methane (surface ice, 0.52% of the body, 8.3 × 10¹³ t); Lean ammonia (surface ice, 0.57% of the ice, 1.1 × 10¹⁶ t); Nitrogen (surface ice, 60% of the body, 2.1 × 10¹⁴ t) |
| ↳ Thomondei VIII d | Water ice (surface ice, 46% of the body, 2.3 × 10¹⁵ t); Carbon dioxide (surface ice, 20% of the body, 1.0 × 10¹⁵ t); Lean ammonia (surface ice, 0.54% of the ice, 3.4 × 10¹⁵ t) |
| ↳ Thomondei VIII e | Water ice (whole body, 44% of the body, 6.4 × 10¹³ t); Carbon dioxide (whole body, 20% of the body, 2.9 × 10¹³ t); Lean ammonia (whole body, 0.62% of the ice, 9.6 × 10¹³ t); Carbonaceous rock (whole body, 3.8% carbon, 4.9 × 10¹³ t); Salts (whole body, 37% of the body, 2.9 × 10¹² t) |
| **Thomondei IX** | Water ice (surface ice, 55% of the body, 1.3 × 10¹⁷ t); Carbon dioxide (surface ice, 5.6% of the body, 1.3 × 10¹⁶ t); Methane (surface ice, 0.37% of the body, 9.0 × 10¹⁴ t); Lean ammonia (surface ice, 0.93% of the ice, 1.5 × 10¹⁷ t); Carbonaceous rock (crust, 1.1% carbon, 7.8 × 10¹⁷ t) |

### Belts and small bodies

| Belt | Kind | Mass | Over 1 / 10 / 100 km radius | Largest radius | Made of | Typical e, i |
| --- | --- | --- | --- | --- | --- | --- |
| Outer belt 21.71 to 34.78 AU | kuiper | 0.28 M⊕ | 1.6 billion / 18 million / 7,000 | 367 km | 95% icy, 5% metal | 0.12, 7.2° |

Named small bodies: 25 asteroids, 6 comets (outer belt: asteroid 25, comet: comet 6); 11 melted at least partly, 1 broken iron core.

| Largest | Class, group | a, e | Radius, km | Melt | Deposits |
| --- | --- | --- | --- | --- | --- |
| Thomondei A-1 | asteroid, outer belt | 26.5 AU, 0.16 | 367 | partial | Water ice (whole body, 44% of the body, 1.2 × 10¹⁷ t); Carbon dioxide (whole body, 22% of the body, 5.7 × 10¹⁶ t); Lean ammonia (whole body, 0.52% of the ice, 1.8 × 10¹⁷ t); Carbonaceous rock (whole body, 2.7% carbon, 8.1 × 10¹⁶ t) |
| Thomondei A-2 | asteroid, outer belt | 33.3 AU, 0.18 | 161 | partial | Silicate rock (whole body, 69% of the body, 4.8 × 10¹⁶ t) |
| Thomondei A-3 | asteroid, outer belt | 34.4 AU, 0.15 | 113 | partial | Water ice (whole body, 51% of the body, 3.4 × 10¹⁵ t); Carbon dioxide (whole body, 7.4% of the body, 5.0 × 10¹⁴ t); Lean ammonia (whole body, 0.8% of the ice, 4.0 × 10¹⁵ t); Carbonaceous rock (whole body, 6.6% carbon, 2.7 × 10¹⁵ t); Salts (whole body, 5.3% of the body, 1.3 × 10¹⁴ t) |
| Thomondei A-4 | asteroid, outer belt | 23.9 AU, 0.07 | 100 | partial | Water ice (whole body, 42% of the body, 1.9 × 10¹⁵ t); Carbon dioxide (whole body, 18% of the body, 8.3 × 10¹⁴ t); Lean ammonia (whole body, 0.79% of the ice, 2.8 × 10¹⁵ t); Carbonaceous rock (whole body, 5% carbon, 1.7 × 10¹⁵ t); Salts (whole body, 48% of the body, 9.0 × 10¹³ t) |
| Thomondei A-5 | asteroid, outer belt | 31.7 AU, 0.04 | 88 | partial | Water ice (whole body, 31% of the body, 9.5 × 10¹⁴ t); Carbon dioxide (whole body, 27% of the body, 8.3 × 10¹⁴ t); Lean ammonia (whole body, 1.4% of the ice, 1.9 × 10¹⁵ t); Carbonaceous rock (whole body, 8% carbon, 1.2 × 10¹⁵ t); Salts (whole body, 29% of the body, 6.2 × 10¹³ t) |

Rich deposits on small bodies: iron-nickel on 1, platinum-group ore on 1.

### History digest

Key events of each planet and large moon, in years after the cloud collapsed (large impacts summed up; routine ones left out).

- **Thomondei I**: 154 yr: A core formed at 0.19 AU, 0.650 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The oceans boiled in a runaway greenhouse · 12 Myr: The surface grew hot enough to melt into lava · 19 Myr: The lava surface cooled and set into rock · 58 Myr: Asteroids and comets brought water, 0.00124 M⊕ · 346 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 526 Myr: The last of the water escaped to space · 2.8 Gyr: The last of the atmosphere was lost
- **Thomondei II**: 664 yr: A core formed at 0.33 AU, 0.835 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface water boiled · 37 Myr: Asteroids and comets brought water, 1.90e-4 M⊕ · 346 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 427 Myr: The last of the water escaped to space
- **Thomondei III**: 12 kyr: A core formed at 0.63 AU, 2.36 M⊕ of solids · 10 Myr: The surface ice melted into seas · 62 Myr: Asteroids and comets brought water, 0.00251 M⊕ · 3 large impacts, the largest crater 445 km
- **Thomondei IV**: 17 kyr: A core formed at 0.98 AU, 0.842 M⊕ of solids · 10 Myr: Volcanoes became active · 10 Myr: The surface ice melted into seas · 49 Myr: Asteroids and comets brought water, 1.29e-4 M⊕ · 150 Myr: Plate tectonics began · 346 Myr: Lava flooded the old magma ocean’s crust, leaving dark plains · 1.2 Gyr: Simple life began in the seas · 3.4 Gyr: Life began to make oxygen · 3.4 Gyr: Oxygen from life made the water oxidising · 2 large impacts, the largest crater 841 km
- **Thomondei V**: 35 kyr: A core formed at 1.64 AU, 5.59 M⊕ of solids · 10 Myr: An ocean formed under the ice · 1 large impact, the largest crater 439 km
- **Thomondei VI**: 637 kyr: A core formed at 2.78 AU, 4.67 M⊕ of solids · 10 Myr: An ocean formed under the ice · 2 large impacts, the largest crater 896 km
- **Thomondei VII**: 2.1 Myr: A core formed at 5.97 AU, 11.0 M⊕ of solids · 2.1 Myr: It gathered gas into a gas giant of 141 M⊕ · 16 Myr: A moon that came too close was torn apart into rings
- Thomondei VII a: 10 Myr: Volcanoes became active · 10 Myr: An ocean formed under the ice · 10 Myr: An atmosphere gathered · 43 Myr: The last of the atmosphere was lost · 281 Myr: The volcanoes fell silent · 1.2 Gyr: Life began in the ocean under the ice · 1 large impact, the largest crater 103 km
- Thomondei VII b: 10 Myr: An ocean formed under the ice · 12 Myr: An atmosphere gathered · 19 Myr: The last of the atmosphere was lost · 3.4 Gyr: The ocean under the ice froze solid
- Thomondei VII c: 
- Thomondei VII d: 10 Myr: An ocean formed under the ice · 1.2 Gyr: Life began in the ocean under the ice · 2.8 Gyr: The ocean under the ice froze solid · 2.8 Gyr: Life under the ice died out as its ocean froze · 1 large impact, the largest crater 349 km
- **Thomondei VIII**: 22 Myr: A core formed at 12.91 AU, 14.0 M⊕ of solids · 22 Myr: It gathered gas into an ice giant of 16.6 M⊕
- Thomondei VIII a: 23 Myr: Volcanoes became active · 427 Myr: The volcanoes fell silent · 3 large impacts, the largest crater 420 km
- Thomondei VIII b: 23 Myr: An atmosphere gathered · 35 Myr: The last of the atmosphere was lost · 1 large impact, the largest crater 112 km
- Thomondei VIII c: 23 Myr: An ocean formed under the ice · 99 Myr: An atmosphere gathered · 122 Myr: The last of the atmosphere was lost · 1.0 Gyr: The ocean under the ice froze solid · 2 large impacts, the largest crater 261 km
- Thomondei VIII d: 185 Myr: Some of its rock sank through its melted ice · 185 Myr: An ocean formed under the ice · 346 Myr: The ocean under the ice froze solid · 3 large impacts, the largest crater 337 km
- **Thomondei IX**: 30 Myr: A core formed at 19.98 AU, 0.0996 M⊕ of solids · 35 Myr: Volcanoes became active · 35 Myr: An atmosphere gathered · 647 Myr: The volcanoes fell silent · 1 large impact, the largest crater 123 km
