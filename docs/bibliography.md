# Bibliography

The outside sources the project has consulted, with the facts taken from each and the files that use them. Add to it whenever a new source is consulted (see `CLAUDE.md`): an entry under its first letter, headed by first author and year, with the full reference, links, the facts taken and the files that use them.

**What was checked (January 2027):** that each source exists, by matching its citation against Crossref, OpenAlex, arXiv or a web search. **The sources were not read**, so no fact here has been checked against its source, but for some of sprint 16e's: where a *Note* says a page was opened or a figure looked up, that much was. The facts are as the repository states them. Open-access links come from those indexes and were not all opened.

Entry status, where it isn't plain "found": **likely** means a fitting record, but the citation in the repository is too thin to be sure it is the one meant; **not found**; **not a single source**.

638 entries: 566 found, 53 likely, 2 not found, 17 not a single source; 391 with an open-access link. The archived milestone 1 plans (`planning/archive/`) are not covered.

## 0-9

### 1970s gas-core engine studies

The 1970s studies of gas-core nuclear engines (as cited in the repo)

**Not a single source.** No work, author or title named; the repo calls its numbers round guesses.

*Repo caveat:* its numbers are round guesses

- The stand-in's gas-core engine has about three times the thrust per tonne of the 1970s studies (Isp 1,800 s, 5 MN each, closed cycle, liquid hydrogen).

Used in: `planning/sprint-13.md`

## A

### Abe 2011

Abe, Y.; Abe-Ouchi, A.; Sleep, N. H. et al. (2011). Habitable Zone Limits for Dry Planets. Astrobiology 11, 443-460.

Record: <https://doi.org/10.1089/ast.2010.0545>

- A rocky world with an atmosphere and liquid water too little to count as an ocean is called a 'land planet'.

Used in: `src/model/system/body.ts`

### Abramov 2005

Abramov, O.; Kring, D. A. (2005). Impact-induced hydrothermal activity on early Mars. Journal of Geophysical Research: Planets 110, 2005JE002453.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2005JE002453> · Record: <https://doi.org/10.1029/2005je002453>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read; Seen only as an extract

- On early Mars, craters of 30, 100 and 180 km would have kept water hot for about 67,000, 290,000 and 380,000 years.

Used in: `planning/notes/deposit-rules.md`

### ACES tone mapping

ACES tone mapping curve, as implemented in three.js (as cited in the repo)

Open access: <https://www.oscars.org/science-technology/aces/aces-documentation> · Record: <https://threejs.org/docs/>

**Not a single source.** A software implementation and industry standard, not one paper. The oa link is the Academy ACES documentation page (seen in search results).

- The whole view uses one film curve (three.js ACES tone mapping) and sRGB.

Used in: `docs/guides/render.md`, `docs/guides/world-rendering.md`

### Abramowitz & Stegun 1964

Abramowitz, M.; Stegun, I. A. (eds.) (1964). Handbook of Mathematical Functions with Formulas, Graphs, and Mathematical Tables. National Bureau of Standards, Applied Mathematics Series 55.

Open access: <https://personal.math.ubc.ca/~cbm/aands/>

*Note:* Pages 299 and 370 opened, and every number of 7.1.26, 9.4.4 and 9.4.6 compared with the code. 7.1.13 was not looked up, and 6.1.15 and 6.1.37 are from memory. Table 25.4 is from memory too; a test compares what comes of it with a sum in small steps.

- 7.1.26: the error function as a polynomial times exp(−x²), to 1.5 × 10⁻⁷.
- 9.4.4 and 9.4.6: Bessel's J₁ as polynomials, up to x = 3 and beyond it, to about 10⁻⁷. A telescope's pattern is made of it.
- 7.1.13: bounds of the error function, which give the light of a twilight sky to some 5%.
- 6.1.15 and 6.1.37: the gamma function's step from x to x + 1, and Stirling's series for it.
- Table 25.4: the places and weights of Gauss and Legendre's sum with eight of them.

Used in: `src/app/render/haze.ts`, `src/app/render/sensor/sensorPasses.ts`, `src/app/render/twilight.ts`, `src/model/sensing/halo.ts`, `src/model/sensing/optics.ts`

### Acuña 1999

Acuña, M. H.; Connerney, J. E. P.; Ness, N. F. et al. (1999). Global Distribution of Crustal Magnetization Discovered by the Mars Global Surveyor MAG/ER Experiment. Science 284, 790-793.

Open access: <https://zenodo.org/records/1231157> · Record: <https://doi.org/10.1126/science.284.5415.790>

- Mars had an ancient magnetic field, which stopped about 4.1 billion years ago.

Used in: `planning/notes/body-diversity.md`

### Agnor 1999

Agnor, C. B.; Canup, R. M.; Levison, H. F. (1999). On the Character and Consequences of Large Impacts in the Late Stage of Terrestrial Planet Formation. Icarus 142, 219-237.

Record: <https://doi.org/10.1006/icar.1999.6201>

*Note:* Crossref record lists only Agnor; the co-authors are as the repo cites them.

- The last giant impact sets a planet's spin.

Used in: `src/generation/systems/giantImpacts.ts`

### AGU 2014 Paper8423

Baumgartner, R. et al. (2014). Magmatic controls on the genesis of Ni-Cu-PGE sulphide mineralisation on Mars. AGU Fall Meeting 2014, abstract, Paper 8423.

Open access: <https://agu.confex.com/agu/fm14/webprogram/Paper8423.html>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Martian lavas could have made nickel sulfide ore, as ancient hot lavas did on Earth.

Used in: `planning/notes/deposit-rules.md`

### Airy 1835

Airy, G. B. (1835). On the Diffraction of an Object-glass with Circular Aperture. Transactions of the Cambridge Philosophical Society 5, 283-291.

Record: <https://doi.org/10.1163/9789004460409_mor2-b20773262>

*Note:* Quoted from memory, and not read. The record is a library's catalogue entry of a reprint; the pages are from memory.

- The light of a point through a round aperture falls as (2 J₁(x) / x)², with x = π × angle × aperture ÷ wavelength: a bright middle and rings, the first dark one at 1.22 wavelengths ÷ aperture.
- Far out the rings' mean is wavelength ÷ (π³ × aperture × angle³) of the light in a steradian (worked out from that).

Used in: `src/model/sensing/halo.ts`, `src/model/sensing/optics.ts`

### Alken 2021

Alken, P.; Thébault, E.; Beggan, C. D. et al. (2021). International Geomagnetic Reference Field: the thirteenth generation. Earth, Planets and Space 73, 49.

Open access: <https://earth-planets-space.springeropen.com/track/pdf/10.1186/s40623-020-01288-x> · Record: <https://doi.org/10.1186/s40623-020-01288-x>

*Repo caveat:* the numbers of tilt and offset appear as code values for the Earth's IGRF-13 dipole

- Earth's dipole model: tilt 9.4°, offset from the centre; field 0.298 gauss at the magnetic equator.

Used in: `src/model/surface/aurora.ts`

### Anderson 2001

Anderson, J. (2001). Shape, Mean Radius, Gravity Field, and Interior Structure of Callisto. Icarus 153, 157-161.

Record: <https://doi.org/10.1006/icar.2001.6664>

*Note:* Crossref record lists only one author (Anderson, J.); the repo writes 'et al.'.

- Galileo measured Callisto's moment of inertia (gravity data): its interior has only partly separated into rock and ice.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/solarReference.ts`

### Anderson 2011

Anderson, Johnson, Korth et al. (2011). The Global Magnetic Field of Mercury from MESSENGER Orbital Observations. Science 333, 1859-1862.

Record: <https://doi.org/10.1126/science.1211001>

- Mercury's field on its magnetic equator is 0.195 µT, some 12 times less than the game's law gives.

Used in: `src/generation/systems/analogues.test.ts`, `src/generation/systems/evolution/fieldStrength.ts`

### Andrews 2013

Andrews, S. M.; Rosenfeld, K. A.; Kraus, A. L. et al. (2013). The mass dependence between protoplanetary disks and their stellar hosts. The Astrophysical Journal 771, 129.

Open access: <https://arxiv.org/abs/1305.5262> · Record: <https://doi.org/10.1088/0004-637x/771/2/129>

- Disk dust mass scales as stellar mass^1.3 to 1.9 in 1 to 3 Myr regions.
- Disk mm dust masses scatter by 0.7 to 0.8 dex at a given stellar mass.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Andrews 2020

Andrews, S. M. (2020). Observations of Protoplanetary Disk Structures. Annual Review of Astronomy and Astrophysics 58, 483-528.

Open access: <https://arxiv.org/abs/2001.05007> · Record: <https://doi.org/10.1146/annurev-astro-031220-010302>

- Disk dust mass scales as stellar mass^1.3 to 1.9; the disk's mass is taken as stellar mass^1.6.
- Disk mm dust masses scatter by 0.7 to 0.8 dex at a given stellar mass.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Andrews-Hanna 2008

Andrews-Hanna, J. C.; Zuber, M. T.; Banerdt, W. B. (2008). The Borealis basin and the origin of the martian crustal dichotomy. Nature 453, 1212-1215.

Record: <https://doi.org/10.1038/nature07011>

- Mars's two hemispheres reflect the Borealis impact basin.

Used in: `planning/notes/body-diversity.md`

### Ansdell 2016

Ansdell, M.; Williams, J. P.; Marel, N. v. d. et al. (2016). ALMA survey of Lupus protoplanetary disks. I. Dust and gas masses. The Astrophysical Journal 828, 46.

Open access: <https://arxiv.org/abs/1604.05719> · Record: <https://doi.org/10.3847/0004-637x/828/1/46>

- ALMA surveys of 1 to 3 Myr disks find dust masses of a few to a few tens of Earth masses round Sun-like stars.
- Disk dust mass scales as stellar mass^1.3 to 1.9 in 1 to 3 Myr regions.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Archer 2005

Archer, C. L.; Jacobson, M. Z. (2005). Evaluation of global wind power. Journal of Geophysical Research: Atmospheres 110, 2004JD005462.

Record: <https://doi.org/10.1029/2004JD005462>

*Note:* the figure was looked up; the paper wasn't read through.

- The mean wind 10 m over the Earth's land is 3.28 m/s. We use it on every world, which is an assumption.

Used in: `src/model/sensing/warmth.ts`

### Archinal 2018

Archinal, B. A.; Acton, C. H.; A’Hearn, M. F. et al. (2018). Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015. Celestial Mechanics and Dynamical Astronomy 130, 22.

Open access: <https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc> · Record: <https://doi.org/10.1007/s10569-017-9805-5>

**Likely.** The free link is the NAIF kernel the repo cites, not the report itself. Also cited as "IAU rotation": Repo names no report or year; this is the 2015 report, chosen by judgment. A correction exists: 10.1007/s10569-019-9925-1 (vol 131, 61).

- Gives pole right ascension and declination at J2000 and prime meridian W = W0 + Wdot d for the Sun, planets, Pluto and moons.
- North poles are on the north side of the invariable plane (Venus and Uranus rotate with negative Wdot); dwarf planets use the spin pole.
- A body's rotation is set by its IAU pole and prime meridian W(t); the map has +Y on the IAU pole and +X on the prime meridian.
- The prime meridian is the node Q (equator's ascending node on the ICRF equator) turned by angle W about the pole; retrograde rotators have negative dW/dt.
- Rotation keeps the IAU pole's constant terms and W = W0 + Wdot*d.
- Physical data and spin of real bodies come from JPL, DE440 and the IAU.
- The IAU does not give rotation elements for every body.

Used in: `docs/architecture.md`, `docs/guides/render.md`, `docs/guides/scenarios.md`, `src/generation/scenarios/data/physical.ts`, `src/model/system/body.ts`, `src/model/system/orientation.ts`

### arXiv 1101.4165

Moskovitz, N.; Gaidos, E. (2011). Differentiation of planetesimals and the thermal consequences of melt migration. Meteoritics & Planetary Science 46, 903-918.

Open access: <https://arxiv.org/abs/1101.4165> · Record: <https://doi.org/10.1111/j.1945-5100.2011.01201.x>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- One model has complete melting for bodies that formed within about 2 million years and are larger than about 100 km.

Used in: `planning/notes/deposit-rules.md`

### arXiv 1302.7190

Fang, J.; Margot, J. L. (2013). Are planetary systems filled to capacity? A study based on Kepler results. The Astrophysical Journal 767, 115.

Open access: <https://arxiv.org/abs/1302.7190> · Record: <https://doi.org/10.1088/0004-637x/767/2/115>

- Neighbouring planets in known systems are spaced on average about 22 mutual Hill radii apart; systems spaced closer than about 8 to 12 tend not to last.

Used in: `planning/sprint-13.md`

### arXiv 1510.03556

Okuzumi, S.; Momose, M.; Sirono, S. i. et al. (2016). Sintering-induced dust ring formation in protoplanetary disks: application to the HL Tau disk. The Astrophysical Journal 821, 82.

Open access: <https://arxiv.org/abs/1510.03556> · Record: <https://doi.org/10.3847/0004-637x/821/2/82>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Methane and carbon monoxide freeze at 100 to 150 AU in one model of a young, larger disk.

Used in: `planning/notes/deposit-rules.md`

### arXiv 1802.09264

Dorn, C.; Noack, L.; Rozel, A. B. (2018). Outgassing on stagnant-lid super-Earths. Astronomy & Astrophysics 614, A18.

Open access: <https://arxiv.org/abs/1802.09264> · Record: <https://doi.org/10.1051/0004-6361/201731513>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read; no author or title given; repo says 'after'

- Most volcanic outgassing on planets without plate tectonics happens in the first 4.5 billion years and is most efficient at about 2 to 3 Earth masses.
- The volcanic lifetime of rocky planets levels off above about 3 Earth masses of rock.

Used in: `planning/notes/deposit-rules.md`, `src/generation/systems/evolution/state.ts`

### arXiv 1804.09913

Li, J.; Sun, Y. S. (2018). Constructing a refined model of small bodies in the solar system. Astronomy & Astrophysics 616, A70.

Open access: <https://arxiv.org/abs/1804.09913> · Record: <https://doi.org/10.1051/0004-6361/201832809>

*Repo caveat:* no authors or year given

- An alternative Jupiter Trojan mass of 1.9e-5 Earth masses.

Used in: `src/generation/scenarios/data/background.ts`

### arXiv 1911.13005

Altwegg, K.; Balsiger, H.; Berthelier, J.-J. et al. (2019). Evidence of ammonium salts in comet 67P as explanation for the nitrogen depletion in cometary comae. arXiv:1911.13005.

Open access: <https://arxiv.org/abs/1911.13005>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Ammonia is about 0.67% of the water in comet 67P by number of molecules (about 1.5% in Halley).
- Ammonium salts, which may hold more nitrogen, are detected in 67P but their total is uncertain.

Used in: `planning/notes/deposit-rules.md`

### arXiv 2103.02045

Canup, R. M.; Righter, K.; Dauphas, N. et al. (2021). Origin of the Moon. arXiv:2103.02045.

Open access: <https://arxiv.org/abs/2103.02045>

*Repo caveat:* no author or title given

- The Moon's rock holds about 75 to 80 g/t sulfur and Earth's some 200 g/t (a giant impact boiled sulfur and water off the Moon).

Used in: `src/generation/systems/evolution/deposits/rules/history.ts`

### arXiv 2206.09675

Curry, A.; Bonsor, A.; Lichtenberg, T. et al. (2022). Prevalence of short-lived radioactive isotopes across exoplanetary systems inferred from polluted white dwarfs. Monthly Notices of the Royal Astronomical Society 515, 395-406.

Open access: <https://arxiv.org/abs/2206.09675> · Record: <https://doi.org/10.1093/mnras/stac1709>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- At the Sun's level of early radioactive heat, bodies above about 10 km in radius formed iron cores; at 0.38 of it, only those above about 50 km.

Used in: `planning/notes/deposit-rules.md`

### arXiv 2212.14529 (ice line review)

Aikawa, Y.; Okuzumi, S.; Pontoppidan, K. (2022). The physical and chemical processes in protoplanetary disks: constraints on the composition of comets. arXiv:2212.14529.

Open access: <https://arxiv.org/abs/2212.14529>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read; Which figure is whose needs checking; distances depend heavily on the model

- Models of a Sun-like disk put water ice beyond about 2.5 to 3.2 AU, ammonia beyond 9.5 to 12 AU and carbon dioxide beyond 10.5 to 17 AU (two models).

Used in: `planning/notes/deposit-rules.md`

### arXiv 2302.02810 (10 pc census)

Reylé, C.; Jardine, K.; Fouqué, P. et al. (2023). The 10 parsec sample in the Gaia era: first update. 21st Cambridge Workshop on Cool Stars, Stellar Systems, and the Sun (arXiv:2302.02810).

Open access: <https://arxiv.org/abs/2302.02810>

- 336 systems lie within 10 parsecs (at the same density, about 1,100 within 15 parsecs, the repo's extrapolation).

Used in: `docs/gameplay-ideas.md`

### arXiv 2302.08317

Turrini, D. (2023). The Compositional Dimension of Planet Formation. Planetary Systems Now, 1-47.

Open access: <https://arxiv.org/abs/2302.08317> · Record: <https://doi.org/10.1142/9781800613140_0001>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read; Which figure is whose needs checking; distances depend heavily on the model

- Models of a Sun-like disk put water ice beyond about 2.5 to 3.2 AU, ammonia beyond 9.5 to 12 AU and carbon dioxide beyond 10.5 to 17 AU (two models).

Used in: `planning/notes/deposit-rules.md`

### arXiv 2410.03527

Piaulet-Ghorayeb, C.; Benneke, B.; Radica, M. et al. (2024). JWST/NIRISS Reveals the Water-rich “Steam World” Atmosphere of GJ 9827 d. The Astrophysical Journal Letters 974, L10.

Open access: <https://arxiv.org/abs/2410.03527> · Record: <https://doi.org/10.3847/2041-8213/ad6f00>

- The smallest planet found with a steam atmosphere is GJ 9827 d, twice Earth's radius, at some 620 K.

Used in: `planning/sprint-16c.md`

### Asphaug 2014

Asphaug, E.; Reufer, A. (2014). Mercury and other iron-rich planetary bodies as relics of inefficient accretion. Nature Geoscience 7, 564-568.

Record: <https://doi.org/10.1038/ngeo2189>

- Planet-scale giant impacts can have lasting results such as a stripped mantle; mantle-stripping collisions can make a Mercury-like, iron-rich body, explaining Mercury's large core.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/giantImpacts.ts`

### ASTM G173

ASTM International. G173-03, Standard Tables for Reference Solar Spectral Irradiances: Direct Normal and Hemispherical on 37° Tilted Surface.

Record: <https://store.astm.org/g0173-03r20.html>

*Note:* Sold by ASTM: its page was seen, not its tables, so the sums were not redone.

- The Sun's measured light above the air is 153, 168 and 206 W/m² in the game's red, green and blue: 4, 6 and 8% more than a black body's of its temperature (sums over the bands made for the game).

Used in: `planning/sprint-16e.md`, `src/model/sensing/light.ts`

### astropy LogStretch

The Astropy Collaboration. astropy.visualization.LogStretch (documentation).

Open access: <https://docs.astropy.org/en/stable/api/astropy.visualization.LogStretch.html>

*Note:* Page opened, and these figures seen on it. See also SAOImage DS9.

- The log stretch of a picture is log(a x + 1) / log(a + 1), with a = 1,000 by default.

Used in: `src/model/sensing/stretch.ts`

### Atreya 1978

Atreya, S. K.; Donahue, T. M.; Kuhn, W. R. (1978). Evolution of a Nitrogen Atmosphere on Titan. Science 201, 611-613.

Record: <https://doi.org/10.1126/science.201.4356.611>

- Sunlight breaking up ammonia can turn it into N2 (possibly in an early warm atmosphere), a source of Titan's nitrogen.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/ices.ts`

### Atreya 2006

Atreya, S. K.; Adams, E. Y.; Niemann, H. B. et al. (2006). Titan's methane cycle. Planetary and Space Science 54, 1177-1187.

Record: <https://doi.org/10.1016/j.pss.2006.05.028>

- Methane is broken up by sunlight in about 10 to 100 million years, so Titan's methane must be resupplied from inside.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/ices.ts`

### Auclair-Desrotour 2020

Auclair-Desrotour, P.; Heng, K. (2020). Atmospheric stability and collapse on tidally locked rocky planets. Astronomy & Astrophysics.

Open access: <https://arxiv.org/abs/2004.07134>

*Note:* the preprint was opened for this figure.

- The bulk drag coefficient of ground under air is taken as 3.4 × 10⁻³, after Wordsworth (2015), ApJ 806, 180, which we didn't open.

Used in: `src/model/sensing/warmth.ts`

## B

### Baker 2011

Baker, D. M. H.; Head, J. W.; Schon, S. C. et al. (2011). The transition from complex crater to peak-ring basin on Mercury: New observations from MESSENGER flyby data and constraints on basin formation models. Planetary and Space Science 59, 1932-1948.

Record: <https://doi.org/10.1016/j.pss.2011.05.010>

*Repo caveat:* Mars figure not checked; checked as right

- Central peaks give way to peak rings at 206 km on the Moon, 126 km on Mercury and 56 km on Mars (Mars figure not checked), about as 1/gravity.
- Crater shapes (bowl, peak, ring, basin) go by size and 1/gravity.
- Gives ring sizes of basins on the Moon and Mercury.
- The lunar peak-ring diameter is 0.14 D^1.21 km (0.14 ± 0.10 and 1.21 ± 0.13).

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Baker 2012

Baker, D. M. H.; Head, J. W.; Neumann, G. A. et al. (2012). The transition from complex craters to multi-ring basins on the Moon: Quantitative geometric properties from Lunar Reconnaissance Orbiter Lunar Orbiter Laser Altimeter (LOLA) data. Journal of Geophysical Research: Planets 117, 2011JE004021.

Open access: <https://dspace.mit.edu/handle/1721.1/86030> · Record: <https://doi.org/10.1029/2011je004021>

*Note:* Article number E00H16 confirmed by search (Crossref gives 2011JE004021). The MIT DSpace link appeared in that search under Baker; the page itself could not be opened (bot check).

*Repo caveat:* repo says 'after Baker et al. 2012'

- Lunar impact basins 300 km across and more are 3 to 5 km deep.
- Reports Pike's central peak height of 0.032 D^0.9 km.

Used in: `src/generation/systems/evolution/craters.ts`, `src/model/surface/craters.ts`

### Bar-On 2018

Bar-On, Y. M.; Phillips, R.; Milo, R. (2018). The biomass distribution on Earth. Proceedings of the National Academy of Sciences 115, 6506-6511.

Open access: <https://www.pnas.org/content/pnas/115/25/6506.full.pdf> · Record: <https://doi.org/10.1073/pnas.1711842115>

- Plankton amount to about 35 g/m^2, dry.

Used in: `planning/sprint-16c.md`

### Barker equation

Barker's equation (as cited in the repo)

**Not a single source.** A named classical equation; no work cited.

- Barker's equation handles the parabolic anomaly.

Used in: `docs/guides/orbital.md`

### Barnes 2014

Barnes, R.; Lehman, C.; Mulla, D. (2014). Priority-flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models. Computers & Geosciences 62, 117-127.

Open access: <https://arxiv.org/abs/1511.04463> · Record: <https://doi.org/10.1016/j.cageo.2013.04.024>

*Repo caveat:* by name; the paper wasn't read

- The 'priority flood' algorithm works inland from every shore and sink at once, lowest ground first.

Used in: `src/model/surface/kinds/rivers.ts`

### Barr 2008

Barr, A. C.; Canup, R. M. (2008). Constraints on gas giant satellite formation from the interior states of partially differentiated satellites. Icarus 198, 163-177.

Record: <https://doi.org/10.1016/j.icarus.2008.07.004>

- How far an icy moon separates into rock and ice depends on how fast it formed, which decides how much accretion heat it kept; Callisto's state limits how slowly it formed (slow growth left it undifferentiated).

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/state.ts`

### Baylor 1979

Baylor, Lamb, Yau (1979). Responses of retinal rods to single photons. Journal of Physiology 288, 613-634.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC1281447/pdf/jphysiol00752-0614.pdf> · Record: <https://doi.org/10.1113/jphysiol.1979.sp012716>

**Likely.** The repo gives only "Baylor 1979".

*Note:* The figure was taken from Manasseh 2013, which cites a Baylor 1979. That this is the paper it means was not checked.

- An eye uses 0.03 to 0.06 of the photons that enter it.

Used in: `src/foundation/content/telescopes.ts`

### Bennett 2014

Bennett, M. F.; Melatos, A. (2014). Stochastic microhertz gravitational radiation from stellar convection. The Astrophysical Journal 792, 55.

Open access: <https://arxiv.org/abs/1407.2281> · Record: <https://doi.org/10.1088/0004-637x/792/1/55>

*Note:* A paper on another subject, used for the fits it adopts.

*Repo caveat:* seen as an extract

- Stellar luminosity goes as mass^4.5 above half a solar mass and mass^2.6 below, joined at 0.5 solar masses.
- Stellar radius goes as mass^0.8 up to the Sun's mass and mass^0.57 above it.

Used in: `planning/sprint-13.md`

### Bennu samples 2024 (s41550-024-02472-9)

Glavin, D. P.; Dworkin, J. P.; Alexander, C. M. O. et al. (2025). Abundant ammonia and nitrogen-rich soluble organic matter in samples from asteroid (101955) Bennu. Nature Astronomy 9, 199-210.

Open access: <https://www.nature.com/articles/s41550-024-02472-9.pdf> · Record: <https://doi.org/10.1038/s41550-024-02472-9>

*Note:* Record is Glavin et al., published 2025 (vol 9, Feb 2025); the DOI carries 2024. Repo cites only the article number of the DOI.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Samples of Bennu hold about 4.5% carbon and up to 0.25% nitrogen.

Used in: `planning/notes/deposit-rules.md`

### Benz 1988

Benz, W.; Slattery, W. L.; Cameron, A. G. W. (1988). Collisional stripping of Mercury's mantle. Icarus 74, 516-528.

Open access: <https://zenodo.org/records/1253898> · Record: <https://doi.org/10.1016/0019-1035(88)90118-2>

- A giant impact can strip a mantle, explaining Mercury's large core.

Used in: `planning/notes/body-diversity.md`

### Benz 2007

Benz, W.; Anic, A.; Horner, J. et al. (2007). The Origin of Mercury. Space Science Reviews 132, 189-202.

Open access: <https://boris.unibe.ch/25378/> · Record: <https://doi.org/10.1007/s11214-007-9284-1>

- A giant impact can strip 0.3 to 0.8 of a planet's rock; removing about 0.8 of the rock makes a Mercury (70% iron) from a body with Earth's one-third iron.

Used in: `planning/sprint-16c.md`, `src/generation/systems/giantImpacts.ts`

### Bertrand 2018

Bertrand, T.; Forget, F.; Umurhan, O. M. et al. (2018). The nitrogen cycles on Pluto over seasonal and astronomical timescales. Icarus 309, 277-296.

Open access: <https://arxiv.org/abs/1804.02434> · Record: <https://doi.org/10.1016/j.icarus.2018.03.012>

**Likely.** Repo cites only 'Bertrand et al. 2018' from memory; chosen as the Pluto nitrogen-cycle paper by subject.

*Repo caveat:* from memory; quoted from memory

- On Pluto, seasonal frost lasts longer in hollows. (The plan states no fact from it; it only lists it among cited sources.)

Used in: `planning/sprint-16d.md`, `src/model/surface/kinds/frosts.ts`

### Beuthe 2016

Beuthe, M.; Rivoldini, A.; Trinh, A. (2016). Enceladus's and Dione's floating ice shells supported by minimum stress isostasy. Geophysical Research Letters 43.

Open access: <https://arxiv.org/abs/1610.00548> · Record: <https://doi.org/10.1002/2016gl070650>

*Note:* Chosen by subject among 2016 Beuthe papers.

- Dione probably has a subsurface ocean under its ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/solarReference.ts`

### Bierhaus 2009

Bierhaus, E. B.; Zahnle, K.; Chapman, C. R. (2009). Europa’s Crater Distributions and Surface Ages. Europa, 161-180.

Record: <https://doi.org/10.2307/j.ctt1xp3wdw.13>

*Note:* Book chapter in Europa (University of Arizona Press); year 2009 from the repo, Crossref record has none.

- Source on surface age from craters: Europa's surface is 40 to 90 million years old.

Used in: `planning/notes/body-diversity.md`

### Bitsch 2018

Bitsch, B.; Morbidelli, A.; Johansen, A. et al. (2018). Pebble-isolation mass: Scaling law and implications for the formation of super-Earths and gas giants. Astronomy & Astrophysics 612, A30.

Open access: <https://arxiv.org/abs/1801.02341> · Record: <https://doi.org/10.1051/0004-6361/201731931>

- The pebble isolation mass sets the giant-forming cores' mass by the star and the disk's scale height.

Used in: `planning/sprint-16c.md`

### Bland 2008

Bland, M. T.; Showman, A. P.; Tobie, G. (2008). The production of Ganymede's magnetic field. Icarus 198, 384-399.

Record: <https://doi.org/10.1016/j.icarus.2008.07.011>

- Ganymede's orbital resonance may have affected its core's dynamo.

Used in: `src/generation/systems/evolution/processes.ts`

### Bland 2009

Bland, M. T.; Showman, A. P.; Tobie, G. (2009). The orbital–thermal evolution and global expansion of Ganymede. Icarus 200, 207-221.

Record: <https://doi.org/10.1016/j.icarus.2008.11.016>

**Likely.** Repo cites only 'Bland et al. 2009'; chosen by subject (Ganymede thermal evolution).

- Ganymede's heat flow is taken as 3 to 4 mW/m^2.

Used in: `src/generation/systems/evolution/processes.test.ts`

### Bonfils 2013

Bonfils, X.; Delfosse, X.; Udry, S. et al. (2013). The HARPS search for southern extra-solar planets. Astronomy & Astrophysics 549, A109.

Open access: <https://arxiv.org/abs/1111.5019> · Record: <https://doi.org/10.1051/0004-6361/201014704>

*Repo caveat:* hedged

- Giants orbit a few per cent of M dwarfs.

Used in: `planning/sprint-16c.md`

### Born & Wolf 1980

Born, M.; Wolf, E. (1980). Principles of Optics, 6th edition. Pergamon Press, Oxford.

Record: <https://doi.org/10.1016/b978-0-08-026482-0.50010-4>

*Note:* Quoted from memory, and not read. The record is of one chapter.

- A round aperture sends 83.8% of a point's light within the first dark ring, and so 16.2% outside it.

Used in: `src/model/sensing/halo.ts`, `src/model/sensing/sensing.test.ts`

### Bottke 2005

Bottke, W. F. Jr.; Durda, D.; Nesvorny, D. et al. (2005). The fossilized size distribution of the main asteroid belt. Icarus 175, 111-140.

Record: <https://doi.org/10.1016/j.icarus.2004.10.026>

**Likely.** Repo cites only 'Bottke et al. 2005'; two 2005 Bottke Icarus papers exist, this one chosen by subject (size distribution).

*Repo caveat:* not verified: its table's values were read in later papers

- The main asteroid belt's cumulative size distribution has a slope of about 2.2 over a few km.

Used in: `planning/sprint-16b.md`

### Bottke 2006

Bottke, W. F.; Nesvorný, D.; Grimm, R. E. et al. (2006). Iron meteorites as remnants of planetesimals formed in the terrestrial planet region. Nature 439, 821-824.

Record: <https://doi.org/10.1038/nature04536>

- Iron meteorites' parent bodies were planetesimals formed in the dry inner disk and scattered out into the asteroid belt.

Used in: `planning/sprint-16.md`, `src/generation/systems/smallBodies.ts`

### Bottke 2013

Bottke, W. F.; Vokrouhlický, D.; Nesvorný, D. et al. (2013). Black rain: The burial of the Galilean satellites in irregular satellite debris. Icarus 223, 775-795.

Record: <https://doi.org/10.1016/j.icarus.2013.01.008>

- Europa and Ganymede (within about 15 Jupiter radii) have dark trailing sides, while Callisto (26 radii) does not, its leading side being darker.

Used in: `src/generation/systems/evolution/state.ts`

### Bottke 2017

Bottke, W. F.; Norman, M. D. (2017). The Late Heavy Bombardment. Annual Review of Earth and Planetary Sciences 45, 619-647.

Record: <https://doi.org/10.1146/annurev-earth-063016-020131>

- The Moon has about 200 craters of 150 km or more.

Used in: `src/generation/systems/impactRate.ts`

### Boukrouche 2021

Boukrouche, R.; Lichtenberg, T.; Pierrehumbert, R. T. (2021). Beyond Runaway: Initiation of the Post-runaway Greenhouse State on Rocky Exoplanets. The Astrophysical Journal 919, 130.

Open access: <https://arxiv.org/abs/2107.14150> · Record: <https://doi.org/10.3847/1538-4357/ac1345>

- A thick steam atmosphere radiates no more than about 283 W/m^2 for surface temperatures up to 1800 K; above that hot deep light escapes and outgoing flux climbs steeply.
- Above 283 W/m^2 absorbed, ground under steam is held to 1800 K up to that flux, rising slowly beyond as flux^0.173.
- Under 260 bar of steam the surface is 1835 K for 311 W/m^2 absorbed and 2364 K for 1343 W/m^2.

Used in: `docs/guides/generator.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### Boutle 2020

Boutle, I. A.; Joshi, M.; Lambert, F. H. et al. (2020). Mineral dust increases the habitability of terrestrial planets but confounds biomarker detection. Nature Communications 11, 2731.

Open access: <https://arxiv.org/abs/2006.04867> · Record: <https://doi.org/10.1038/s41467-020-16543-8>

*Repo caveat:* From memory

- There are published models of dust on dry exoplanets (to be looked up).

Used in: `planning/notes/16d-questions.md`

### Box & Muller 1958

Box, G. E. P.; Muller, M. E. (1958). A Note on the Generation of Random Normal Deviates. The Annals of Mathematical Statistics 29, 610-611.

Record: <https://doi.org/10.1214/aoms/1177706645>

*Note:* Citation checked with Crossref; the method is quoted from memory, and a test holds the numbers it makes to a bell curve.

- √(−2 ln u) cos(2πv), of two even chances u and v, is spread as a bell curve is.

Used in: `src/app/render/sensor/sensorPasses.ts`, `src/model/sensing/grain.ts`

### Braden 2013

Braden, S. E.; Robinson, M. S. (2013). Relative rates of optical maturation of regolith on Mercury and the Moon. Journal of Geophysical Research: Planets 118, 1903-1914.

Record: <https://doi.org/10.1002/jgre.20143>

*Note:* Only Braden & Robinson 2013 paper found; the repo knows it at second hand.

*Repo caveat:* At second hand; the 1.1 billion year ray lifetime is a textbook figure with no source read; known here by a report of it, not read

- Crater rays are as a rule 16 crater radii long and 50 at most.
- Lunar crater rays reach 8 ± 4 crater diameters on average, and Mercury's rays scale with crater size as the Moon's do.
- Young craters are bright and have rays.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Brent method

Brent, R. P. (1973). Algorithms for Minimization without Derivatives. Prentice-Hall, Englewood Cliffs, New Jersey.

Open access: <https://maths-people.anu.edu.au/~brent/pub/pub011.html>

**Likely.** The repo names only the method, no work or year; this is Brent's book (zeroin).

*Repo caveat:* no year or work given for Brent himself

- Brent's method (zeroin): root finding by inverse quadratic interpolation and the secant method with bisection as fallback; used to refine event crossings and closest approaches.

Used in: `docs/architecture.md`, `src/foundation/math/roots.ts`

### Breza 2025

Breza, Nixon, Kempton (2025). Not All Sub-Neptune Exoplanets Have Magma Oceans. Astrophysical Journal Letters 993, L46.

Open access: <https://arxiv.org/abs/2509.20429> · Record: <https://doi.org/10.3847/2041-8213/ae0c07>

- Not every sub-Neptune keeps molten rock under its hydrogen.

Used in: `src/generation/systems/evolution/onceMolten.ts`

### Brown 2013

Brown, Baliber, Bianco et al. (2013). Las Cumbres Observatory Global Telescope Network. Publications of the Astronomical Society of the Pacific 125, 1031-1055.

Open access: <https://arxiv.org/abs/1305.2437> · Record: <https://doi.org/10.1086/673168>

*Note:* These figures were looked up in the arXiv version, which was not read through. Its table 3 has 26.4′.

- The 1 m telescopes are f/8 (nominal), and their Sinistro camera takes in 26.6′ at 0.387″ a pixel.

Used in: `src/foundation/content/telescopes.ts`

### Budyko 1969

Budyko, M. I. (1969). The effect of solar radiation variations on the climate of the Earth. Tellus 21, 611-619.

Open access: <https://storage.googleapis.com/jnl-su-j-tadmo-files/journals/1/articles/2875/submission/proof/2875-1-46546-1-10-20221018.pdf> · Record: <https://doi.org/10.1111/j.2153-3490.1969.tb00466.x>

- The ice-albedo feedback can run a cooling climate away into global ice.

Used in: `planning/notes/body-diversity.md`

### Burbine 1996

Burbine, T. H.; Meibom, A.; Binzel, R. P. (1996). Mantle material in the main belt: Battered to bits? Meteoritics & Planetary Science 31, 607-620.

Record: <https://doi.org/10.1111/j.1945-5100.1996.tb02033.x>

- Iron cores outlast the mantles ground off them, shown by the asteroid belt's 'missing mantle' problem.

Used in: `src/generation/systems/evolution/smallBodies.ts`

### Burrows 1993

Burrows, A.; Liebert, J. (1993). The science of brown dwarfs. Reviews of Modern Physics 65, 301-336.

Record: <https://doi.org/10.1103/revmodphys.65.301>

- Describes how a giant planet cools with age.
- A giant's own heat goes as M^2.64 t^−1.3 as it cools.
- A giant's own heat is scaled from Jupiter's by M^2.64, at the Sun's age.

Used in: `src/generation/systems/evolution/fieldStrength.ts`, `src/model/surface/aurora.ts`, `src/model/sensing/warmth.ts`

## C

### Canup 2001

Canup, R. M.; Asphaug, E. (2001). Origin of the Moon in a giant impact near the end of the Earth's formation. Nature 412, 708-712.

Record: <https://doi.org/10.1038/35089010>

- The Moon formed in a giant impact.

Used in: `planning/notes/body-diversity.md`

### Canup 2002

Canup, R. M.; Ward, W. R. (2002). Formation of the Galilean Satellites: Conditions of Accretion. The Astronomical Journal 124, 3404-3423.

Open access: <https://iopscience.iop.org/article/10.1086/344684/pdf> · Record: <https://doi.org/10.1086/344684>

- A disk with steady inflow radiates 3 G M Mdot / 8π r^3 per unit area, so its temperature goes as (G M Mdot)^(1/4) r^(-3/4).
- Moons migrated in the planet's disk, forming resonant moon chains.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/giantDisk.ts`, `src/generation/systems/resonance.ts`

### Canup 2004

Canup, R. M. (2004). Simulations of a late lunar-forming impact. Icarus 168, 433-456.

Record: <https://doi.org/10.1016/j.icarus.2003.09.028>

- A proposed Moon-forming impactor: Mars-sized, 0.11 to 0.15 of the planet's mass.

Used in: `src/generation/systems/bombardment.ts`

### Canup 2006

Canup, R. M.; Ward, W. R. (2006). A common mass scaling for satellite systems of gaseous planets. Nature 441, 834-839.

Record: <https://doi.org/10.1038/nature04860>

- A giant's disk heated by inflow has a temperature falling as r^-3/4.
- The gas that makes a giant's moons falls in at a rate proportional to the giant's mass.
- The surviving moons are the last formed by the giant's disk, as its gas waned, so disk moons form late.

Used in: `planning/sprint-15.md`, `planning/sprint-16c.md`, `src/generation/systems/giantDisk.ts`, `src/generation/systems/moons.ts`

### Canup 2010

Canup, R. M. (2010). Origin of Saturn’s rings and inner moons by mass removal from a lost Titan-sized satellite. Nature 468, 943-946.

Record: <https://doi.org/10.1038/nature09661>

*Repo caveat:* not verified

- Bright, massive rings like Saturn's are the remains of a torn-apart moon, so they lie inside the Roche limit of their material; beyond it they would gather into moons.

Used in: `planning/sprint-16b.md`, `src/generation/systems/evolution/rings.ts`

### Canup 2012

Canup, R. M. (2012). Forming a Moon with an Earth-like Composition via a Giant Impact. Science 338, 1052-1055.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC6476314/pdf/nihms-1021278.pdf> · Record: <https://doi.org/10.1126/science.1226073>

- A proposed Moon-forming impact: two half-Earth bodies (impactor share 0.45).

Used in: `src/generation/systems/bombardment.ts`

### Canup 2018

Canup, R.; Salmon, J. (2018). Origin of Phobos and Deimos by the impact of a Vesta-to-Ceres sized body with Mars. Science Advances 4, eaar6887.

Open access: <https://doi.org/10.1126/sciadv.aar6887>

- Phobos and Deimos are debris of a giant impact (impact moons); capture is the older view.

Used in: `planning/notes/stats-16c.md`, `src/generation/systems/solarReference.ts`

### Cao 2020

Cao, H.; Dougherty, M. K.; Hunt, G. J. et al. (2020). The landscape of Saturn’s internal magnetic field from the Cassini Grand Finale. Icarus 344, 113541.

Open access: <https://arxiv.org/abs/1911.06952> · Record: <https://doi.org/10.1016/j.icarus.2019.113541>

- Saturn's field is 0.211 gauss at the equator with no measurable dipole tilt.

Used in: `src/model/surface/aurora.ts`

### Carlson 2009

Carlson, R. W.; Calvin, W. M.; Dalton, J. B. et al. (2009). Europa’s Surface Composition. Europa, 283-328.

Record: <https://doi.org/10.2307/j.ctt1xp3wdw.18>

*Note:* Book chapter in Europa; year 2009 from the repo, Crossref record has none.

- Europa is stained with salts and sulfur from Io, its volcanic inner neighbour.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/traits.ts`

### Carry 2012

Carry, B. (2012). Density of asteroids. Planetary and Space Science 73, 98-118.

Open access: <https://arxiv.org/abs/1203.4336> · Record: <https://doi.org/10.1016/j.pss.2012.03.009>

*Repo caveat:* not verified: its table's values were read in later papers

- Gives bulk densities of S, C and M type asteroids; source of asteroid values used for the real belts (no specific value stated).

Used in: `planning/sprint-16b.md`, `src/generation/systems/evolution/belts.ts`

### Cartwright 2018

Cartwright, R. J.; Emery, J. P.; Pinilla-Alonso, N. et al. (2018). Red material on the large moons of Uranus: Dust from the irregular satellites? Icarus 314, 210-231.

Open access: <https://arxiv.org/abs/1806.01809> · Record: <https://doi.org/10.1016/j.icarus.2018.06.004>

- The Uranian moons' leading sides are reddened by dust from the irregular moons.

Used in: `src/generation/systems/solarReference.ts`

### Castillo-Rogez 2023

Castillo‐Rogez, J.; Weiss, B.; Beddingfield, C. et al. (2023). Compositions and Interior Structures of the Large Moons of Uranus and Implications for Future Spacecraft Observations. Journal of Geophysical Research: Planets 128, e2022JE007432.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2022JE007432> · Record: <https://doi.org/10.1029/2022je007432>

*Repo caveat:* probable; not counted

- Ariel, Umbriel, Titania and Oberon probably have oceans under their ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/solarReference.ts`

### Catling 2001

Catling, D. C.; Zahnle, K. J.; McKay, C. P. (2001). Biogenic Methane, Hydrogen Escape, and the Irreversible Oxidation of Early Earth. Science 293, 839-843.

Record: <https://doi.org/10.1126/science.1061976>

- Hydrogen escape drives oxidation.

Used in: `planning/notes/body-diversity.md`

### Catling 2017

Catling, D. C.; Kasting, J. F. (2017). Escape of atmospheres to space. In Atmospheric Evolution on Inhabited and Lifeless Worlds, 129-168. Cambridge University Press.

Record: <https://doi.org/10.1017/9781139020558.006>

*Note:* Crossref's chapter record lists no authors or chapter number; authors are the book's. Taken to be the cited chapter 5.

- Hydrodynamic escape (blow-off) takes over at a Jeans parameter of about 2 to 3.
- Jeans escape flux of a gas from an isothermal atmosphere is m n v0 (1 + lambda) exp(-lambda) / (2 sqrt(pi)), with density n at the exobase (or at the ground if the air is too thin to have one).
- For small bodies, water vapour's escape at the surface temperature matters.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/ices.ts`

### Caussi 2024

Caussi, M. L.; Dombard, A. J.; Korycansky, D. G. et al. (2024). Dome Craters on Ganymede and Callisto May Form by Topographic Relaxation of Pit Craters Aided by Remnant Impact Heat. Journal of Geophysical Research: Planets 129, e2023JE008258.

Open access: <https://arxiv.org/abs/2403.15653> · Record: <https://doi.org/10.1029/2023je008258>

- Domed craters on icy moons occur from about 60 to 175 km diameter, where craters turn to scars.

Used in: `src/model/surface/craters.ts`

### Chamberlain 1987

Chamberlain, J. W.; Hunten, D. M. (1987). Theory of Planetary Atmospheres: An Introduction to Their Physics and Chemistry, 2nd edition. International Geophysics (Elsevier).

Record: <https://doi.org/10.1016/s0074-6142(08)x6046-2>

*Note:* Authors come from published reviews of the book; the Crossref book record lists none.

- Jeans escape flux is m n v0 (1 + lambda) exp(-lambda) / (2 sqrt(pi)), with density n at the exobase.
- The exobase is set by a gas molecule's collision cross-section (used for the exobase density).

Used in: `src/generation/systems/evolution/ices.ts`

### Chambers 1996

Chambers, J. E.; Wetherill, G. W.; Boss, A. P. (1996). The Stability of Multi-Planet Systems. Icarus 119, 261-268.

Record: <https://doi.org/10.1006/icar.1996.0019>

- Stability time rises slowly with planet separation, as Pu & Wu found.

Used in: `src/generation/systems/spacing.ts`

### Chandrasekhar 1960

Chandrasekhar, S. (1960). Radiative Transfer. Dover, New York. First published in 1950.

Record: <https://openlibrary.org/works/OL3267043W>

*Note:* The book was not read. Its formulas were seen as Scharringhausen 2013 gives them.

- The light that a flat, even layer scatters once, back to the lit side and through to the other, by its optical depth and the two angles.

Used in: `src/app/render/planetRings.ts`

### Chapman & Ferraro

Chapman, S.; Ferraro, V. C. A. (1931). A new theory of magnetic storms. Terrestrial Magnetism and Atmospheric Electricity 36, 77-97.

Record: <https://doi.org/10.1029/te036i002p00077>

**Likely.** Repo names no work or year; this is the first part of their 1931-32 series (there is also a 1930 Nature note).

*Repo caveat:* no year or work given

- A magnetosphere's boundary stands where field pressure balances the stellar wind's; Earth's stands at 10 radii.

Used in: `src/model/surface/aurora.ts`

### Charette 2010

Charette, M.; Smith, W. (2010). The Volume of Earth’s Ocean. Oceanography 23, 112-114.

Open access: <https://tos.org/oceanography/assets/docs/23-2_charette.pdf> · Record: <https://doi.org/10.5670/oceanog.2010.51>

- Earth's ocean volume is 1.332e9 km³, covering 71% of the surface, 2.6 km spread over the whole globe.

Used in: `src/generation/systems/solarReference.ts`

### Charnoz 2018

Charnoz, S.; Canup, R. M.; Crida, A. et al. (2018). The Origin of Planetary Ring Systems. Planetary Ring Systems, 517-538.

Open access: <https://arxiv.org/abs/1703.09741> · Record: <https://doi.org/10.1017/9781316286791.018>

*Note:* Book chapter in Planetary Ring Systems; year 2018 from the repo, Crossref record has none.

*Repo caveat:* checked

- Porous ring ice particles have a density of 800 kg/m^3, which puts the Roche limit at Saturn's F ring.
- Uranus's rings weigh about 10^16 kg.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/rings.ts`, `src/generation/systems/evolution/rings.ts`

### Checlair 2017

Checlair, J.; Menou, K.; Abbot, D. S. (2017). No Snowball on Habitable Tidally Locked Planets. The Astrophysical Journal 845, 132.

Open access: <https://arxiv.org/abs/1705.08904> · Record: <https://doi.org/10.3847/1538-4357/aa80e1>

- A planet tidally locked to its star does not freeze into snowball episodes: its day side keeps open water and it thaws as smoothly as it froze.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`

### Chen 2017

Chen, J.; Kipping, D. (2017). Probabilistic forecasting of the masses and radii of other worlds. The Astrophysical Journal 834, 17.

Open access: <https://arxiv.org/abs/1603.08614> · Record: <https://doi.org/10.3847/1538-4357/834/1/17>

- Planet radius scales as M^0.279 below about 2 Earth masses, M^0.589 for Neptunian worlds and M^-0.044 for Jovian worlds.
- Their Neptunian and Jovian normalisations include inflated hot Jupiters and give about 4.3 R_Earth at 17 M_Earth and about 14 R_Earth near Saturn's mass.

Used in: `src/generation/systems/physical.ts`

### Chiang 1997

Chiang, E. I.; Goldreich, P. (1997). Spectral Energy Distributions of T Tauri Stars with Passive Circumstellar Disks. The Astrophysical Journal 490, 368-376.

Open access: <https://arxiv.org/abs/astro-ph/9706042> · Record: <https://doi.org/10.1086/304869>

- A passively irradiated flared disk has a midplane temperature of about 150 K (a/AU)^(-3/7) round a young Sun.

Used in: `planning/sprint-16c.md`, `src/generation/systems/giantDisk.ts`

### Chopra 2016

Chopra, A.; Lineweaver, C. H. (2016). The Case for a Gaian Bottleneck: The Biology of Habitability. Astrobiology 16, 7-22.

Record: <https://doi.org/10.1089/ast.2015.1387>

- "Gaian bottleneck": early life which cannot keep its climate steady dies out.

Used in: `planning/notes/body-diversity.md`

### Christensen 1986

Christensen, P. R. (1986). Regional dust deposits on Mars: Physical properties, age, and history. Journal of Geophysical Research: Solid Earth 91, 3533-3545.

Record: <https://doi.org/10.1029/jb091ib03p03533>

**Likely.** Repo cites only 'Christensen 1986'; the JGR dust-deposit paper fits the dust facts. Christensen also published 'The spatial distribution of rocks on Mars' (Icarus 68, 217) in 1986.

*Repo caveat:* By abstract; by its abstract; the two-fifths share of ground where it settles is from memory

- Dust buries lava where it settles; under a sky like Mars's it does so in about 300,000 years, with a tenth standing out.
- Dust mantles on Tharsis and Arabia are 0.1 to 2 m thick, laid within 100,000 to a million years at up to 0.25 mm a year, while storms sweep the dark regions clean.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/lavaWear.ts`

### Christensen 1997

Christensen, P. R.; Pearl, J. C. (1997). Initial data from the Mars Global Surveyor thermal emission spectrometer experiment: Observations of the Earth. Journal of Geophysical Research 102.

Record: <https://doi.org/10.1029/97JE00637>

*Note:* seen only as a search extract.

- From 4.7 million km, the Earth's whole disc shone as at 270 K between 800 and 1,200 cm⁻¹ (8.3 to 12.5 µm), over the Pacific and partly cloudy.

Used in: `planning/notes/16e-bands.md`

### Christensen 2004

Christensen, Jakosky, Kieffer et al. (2004). The Thermal Emission Imaging System (THEMIS) for the Mars 2001 Odyssey Mission. Space Science Reviews 110, 85-130.

Record: <https://doi.org/10.1023/b:spac.0000021008.16305.94>

- One set of mirrors can serve for both visible light and heat, to 14.9 µm, as in THEMIS.
- Its camera for heat has 320 × 240 pixels of 0.25 mrad, a field of 80 × 60 mrad, and takes 30 frames a second.

Used in: `src/foundation/content/telescopes.ts`

### Christensen 2006

Christensen, U. R. (2006). A deep dynamo generating Mercury's magnetic field. Nature 444, 1056-1058.

Open access: <https://resolver.sub.uni-goettingen.de/purl?gro-2/65564> · Record: <https://doi.org/10.1038/nature05342>

- Mercury's field is so weak because its dynamo is buried under a part of the core that doesn't stir.

Used in: `docs/guides/generator.md`, `src/generation/systems/evolution/fieldStrength.ts`

### Christensen 2009

Christensen, U. R.; Holzwarth, V.; Reiners, A. (2009). Energy flux determines magnetic field strength of planets and stars. Nature 457, 167-169.

Record: <https://doi.org/10.1038/nature07626>

- A gas giant's magnetic field strength follows from the heat (energy flux) it gives off.
- The law: B² / 2μ₀ = 0.63 ρ^⅓ (F q)^⅔ inside a dynamo, with q the heat flow and F the share of it that can do work; 3.5 times less at the dynamo's top. It holds for rocky planets, giants and stars alike, whatever their spin.

Used in: `docs/guides/generator.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `planning/sprint-16e.md`, `src/generation/systems/evolution/fieldStrength.ts`, `src/model/surface/aurora.ts`

### Chrome Storage Buckets

Chrome for Developers. Not all storage is created equal: introducing Storage Buckets (blog post).

Open access: <https://developer.chrome.com/docs/web-platform/storage-buckets>

*Note:* Page opened, and these figures seen on it. See also WICG Storage Buckets.

- Storage buckets are in Chromium browsers from version 122 on, and each can be cleared without the others.

Used in: `planning/sprint-16e.md`, `src/app/store/surfaceDb.ts`

### Chromium quota database

The Chromium Authors. storage/browser/quota/quota_database.h (source code).

Open access: <https://raw.githubusercontent.com/chromium/chromium/main/storage/browser/quota/quota_database.h>

*Note:* The comment on that function was seen; that `persist()` marks only the default bucket was not.

- `GetBucketsForEviction` chooses what to clear bucket by bucket, and passes over those marked persistent: so `navigator.storage.persist()`, which marks the default bucket, covers no other.

Used in: `planning/sprint-16e.md`, `src/app/store/surfaceDb.ts`

### CIE 018 V′

CIE (2019). CIE spectral luminous efficiency for scotopic vision (data table). International Commission on Illumination, Vienna. From CIE 018:2019, The Basis of Physical Photometry, 3rd edition, table 2.

Open access: <https://files.cie.co.at/Publications-datasets/CIE_sle_scotopic.csv> · Record: <https://doi.org/10.25039/CIE.DS.gr6w4b5g>

*Note:* The table was downloaded and its values copied, every 10 nm from 400 to 700. CIE 018 itself was not read.

- How well the rods see each wavelength, V′: 1 at 507 nm, 0.402 at 555, 0.033 at 600 and 0.0003 at 660.

Used in: `src/model/sensing/light.ts`

### CIE 191

CIE (2010). CIE 191:2010, Recommended System for Mesopic Photometry Based on Visual Performance. ISBN 978 3 901906 88 6.

Record: <https://cie.co.at/publications/recommended-system-mesopic-photometry-based-visual-performance>

*Note:* Sold by the CIE. The two constants and the range were matched in search results of papers that quote them, not in the report.

- Daylight sight's share in dim light L (cd/m²) is 0.767 + 0.3334 log₁₀ L: none under 0.005 cd/m² and all over 5.
- Between, brightness is both sights' by that share, the two scales meeting at 555 nm. Its equations were read in Gao 2017, which restates them.

Used in: `src/model/sensing/eye.ts`

### CIE 1931

CIE (1931 standard observer). CIE 1931 colour-matching functions, 2 degree observer (data table).

Open access: <https://cie.co.at/datatable/cie-1931-colour-matching-functions-2-degree-observer>

**Not a single source.** A standard; the link is the official CIE data table.

- Standard colour matching functions, used to turn spectra into colour (including the colour of glowing hot ground as a black body) and, in approximate form, to turn albedos by filter into red, green and blue with sunlight as white.
- How well an eye in good light sees each wavelength (V, the second of the three functions) is 1 at its best, 555 nm.

Used in: `docs/guides/world-rendering.md`, `src/model/sensing/light.ts`, `src/model/surface/heat.ts`, `src/model/surface/paint.ts`

### CIECAM02

Moroney, N.; Fairchild, M. D.; Hunt, R. W. G. et al. (2002). The CIECAM02 color appearance model. Tenth Color Imaging Conference (IS&T/SID), 23-27.

Open access: <https://repository.rit.edu/other/143>

*Note:* Pages from search results; no DOI retrieved.

- Model of how an eye adapts to an even colour cast (adaptation 0.69 of the way), so plain ground on airless worlds looks nearly grey.
- The degree of chromatic adaptation is 0.8 (1 − e^(−(L + 42)/92)/3.6) in a dark room before a screen, with L the adapting field luminance, about 20 cd/m^2.
- The same degree, by the light an eye at a telescope is used to, in place of the fixed 20 cd/m².

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/sensing/eye.ts`, `src/model/surface/paint.ts`

### Clanton 2016

Clanton, C.; Gaudi, B. S. (2016). Synthesizing exoplanet demographics: a single population of long-period planetary companions to M dwarfs consistent with microlensing, radial velocity, and direct imaging surveys. The Astrophysical Journal 819, 125.

Open access: <https://arxiv.org/abs/1508.04434> · Record: <https://doi.org/10.3847/0004-637x/819/2/125>

*Note:* Chosen by subject (M dwarf long-period planets) for the 2016 paper.

*Repo caveat:* hedged

- Giants orbit a few per cent of M dwarfs, perhaps 10% counting cold ones.

Used in: `planning/sprint-16c.md`

### Clark 1983

Clark, R. N. (1983). Spectral properties of mixtures of montmorillonite and dark carbon grains: Implications for remote sensing minerals containing chemically and physically adsorbed water. Journal of Geophysical Research: Solid Earth 88, 10635-10644.

Record: <https://doi.org/10.1029/jb088ib12p10635>

- A little fine dark dust darkens bright ice out of all proportion, since light meets many grains before leaving.

Used in: `src/model/surface/coatings.ts`

### Clementine

Clementine mission to the Moon (1994). NASA.

Open access: <https://pds-imaging.jpl.nasa.gov/volumes/clementine.html> · Record: <https://science.nasa.gov/mission/clementine/>

**Not a single source.** Only the spacecraft is cited, from memory; no paper identifies the 415-750 nm figure. Links are the mission page and the PDS data bundle.

*Repo caveat:* quoted from memory

- Fresh lunar highland craters are some 15% less red from 415 to 750 nm than the surrounding soil.

Used in: `src/model/surface/palette.ts`

### CODATA 2018

Tiesinga, E.; Mohr, P. J.; Newell, D. B. et al. (2021). CODATA recommended values of the fundamental physical constants: 2018. Reviews of Modern Physics 93, 025010.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC9890581/pdf/nihms-1855294.pdf> · Record: <https://doi.org/10.1103/revmodphys.93.025010>

*Note:* Also tabulated at https://physics.nist.gov/cgi-bin/cuu/Value?bg (NIST).

- The gravitational constant is 6.6743e-20 km³ kg⁻¹ s⁻².

Used in: `src/foundation/math/units.ts`

### Condon 2005

Condon, D.; Zhu, M.; Bowring, S. et al. (2005). U-Pb Ages from the Neoproterozoic Doushantuo Formation, China. Science 308, 95-98.

Record: <https://doi.org/10.1126/science.1107765>

- Earth's last snowball, the Marinoan, ended some 635 million years ago.

Used in: `src/generation/systems/evolution/rules/life.ts`

### Connerney 2018

Connerney, J. E. P.; Kotsiaros, S.; Oliversen, R. J. et al. (2018). A New Model of Jupiter's Magnetic Field From Juno's First Nine Orbits. Geophysical Research Letters 45, 2590-2596.

Open access: <https://agupubs.onlinelibrary.wiley.com/doi/pdfdirect/10.1002/2018GL077312> · Record: <https://doi.org/10.1002/2018gl077312>

- Jupiter's field is 4.17 gauss at the magnetic equator, dipole tilted 10.3°.

Used in: `src/model/surface/aurora.ts`

### Courtillot 2003

Courtillot, V. E.; Renne, P. R. (2003). On the ages of flood basalt events. Comptes Rendus. Géoscience 335, 113-140.

Open access: <https://www.sciencedirect.com/science/article/pii/S1631071303000063/pdf> · Record: <https://doi.org/10.1016/s1631-0713(03)00006-3>

- Earth has had a flood basalt eruption about every 25 million years, with most of the lava out within a million years; flood basalts erupt about 1 part in 25 of the time.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/traits.ts`

### Cox 1954

Cox, C.; Munk, W. (1954). Measurement of the Roughness of the Sea Surface from Photographs of the Sun’s Glitter. Journal of the Optical Society of America 44, 838.

Record: <https://doi.org/10.1364/josa.44.000838>

*Repo caveat:* cited from general knowledge; not read

- Distribution of wind-roughened sea slopes, measured from photographs of sun glint: variance under wind U (m/s) is 0.003 + 0.00512 U, more peaked than a Gaussian with longer tails.
- Used for the star's glint on open water at 7 m/s wind.

Used in: `docs/guides/render.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/app/render/bodyLight.ts`, `src/app/render/haze.ts`

### Coy 2023

Coy, B. P.; Nixon, C. A.; Rowe-Gurney, N. et al. (2023). Spitzer IRS Observations of Titan as a Precursor to JWST MIRI Observations. The Planetary Science Journal 4, 114.

Open access: <https://arxiv.org/pdf/2305.13234> · Record: <https://doi.org/10.3847/PSJ/acd10f>

*Note:* only figure 2 was read, by eye; the temperatures are worked out from it here.

- Titan sends out about 1.0 µW/cm²/sr/µm at 8.6 µm and 0.7 at 9.0, as black bodies at some 134 and 127 K do.

Used in: `planning/notes/16e-bands.md`

### Crawford 2015

Crawford (2015). Lunar resources: A review. Progress in Physical Geography 39, 137-167.

Open access: <https://arxiv.org/abs/1410.6865> · Record: <https://doi.org/10.1177/0309133314567585>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- The Moon's last melt held about 0.12% rare earths, some 30 to 70 times less than rich ores; no lunar ore has been shown.
- Uranium on the Moon is about 5 g/t in the last melt and 10 to 20 g/t in the richest samples.

Used in: `planning/notes/deposit-rules.md`, `src/foundation/content/materials.ts`

### Cumming 2008

Cumming, Butler, Marcy et al. (2008). The Keck Planet Search: Detectability and the Minimum Mass and Orbital Period Distribution of Extrasolar Planets. PASP 120, 531-554.

Open access: <https://arxiv.org/abs/0803.3357> · Record: <https://doi.org/10.1086/588487>

*Repo caveat:* hedged

- Above about 0.3 Jupiter masses the mass function is dN/dlog M proportional to M^-0.3.
- Giants of 0.1 to 20 Jupiter masses orbit roughly 10 to 20% of Sun-like stars within a few AU.

Used in: `planning/sprint-16c.md`

### Curtis textbook

Curtis. Orbital Mechanics for Engineering Students (textbook; edition not stated in the repo).

Record: <https://openlibrary.org/works/OL15416209W>

**Likely.** Repo says only 'Curtis (textbook)'; no edition or year. Several editions exist.

*Repo caveat:* Written from memory; should be checked against the book

- Curtis textbook cases give test values for state/element conversion, Kepler's equation and propagation.

Used in: `docs/guides/orbital.md`, `planning/notes/milestone-1-review.md`

## D

### Dameron 2018

Dameron, Burr (2018). Europan double ridge morphometry as a test of formation models. Icarus 305, 225-249.

Open access: <https://www.sciencedirect.com/science/article/am/pii/S0019103516301932> · Record: <https://doi.org/10.1016/j.icarus.2017.12.009>

*Repo caveat:* checked in summary only; read in summary

- Nearly all of Europa's double ridges slope less steeply than loose ice can, the older ones less.

Used in: `planning/sprint-16d.md`, `src/model/surface/kinds/freshIce.ts`

### Dasgupta 2010

Dasgupta, Hirschmann (2010). The deep carbon cycle and melting in Earth's interior. Earth Planet. Sci. Lett. 298, 1-13.

Record: <https://doi.org/10.1016/j.epsl.2010.06.039>

*Repo caveat:* not confirmed

- Carbon in the mantle bears on carbonate-rich magma.
- Carbonatites need carbonate-rich magma: carbonates laid down by seas and carried into the mantle by plates.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/deposits/rules/history.ts`

### Davies 2010

Davies, Davies (2010). Earth's surface heat flux. Solid Earth 1, 5-24.

Open access: <https://se.copernicus.org/articles/1/5/2010/se-1-5-2010.pdf> · Record: <https://doi.org/10.5194/se-1-5-2010>

- The Earth gives off 46 TW of its own heat.

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### de Pater 2018

de Pater, Renner, Showalter et al. (2018). The Rings of Neptune. In Planetary Ring Systems (Cambridge Univ. Press), 112-124.

Open access: <https://arxiv.org/abs/1906.11728> · Record: <https://doi.org/10.1017/9781316286791.005>

*Note:* Book chapter. arXiv posting is 2019; the Crossref record gave no year.

*Repo caveat:* 10^13 kg used is a guess; the 10^13 kg used is a guess

- Neptune's ring mass is unknown even to an order of magnitude, but is much less than Uranus's.
- The 10^13 kg used is a guess.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/rings.ts`

### DE440

NAIF, JPL. gm_de440.tpc (generic PCK kernel of GM values). Ephemeris paper: Park, Folkner, Williams et al. (2021). The JPL Planetary and Lunar Ephemerides DE440 and DE441. Astron. J. 161, 105.

Open access: <https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc>

*Note:* DOI is of the ephemeris paper (also free at https://iopscience.iop.org/article/10.3847/1538-3881/abd414/pdf). The kernel's header says it is gm_Horizons.pck of 2022-11-28 with only some GMs reset to DE440 values.

- Body GM values in km^3/s^2 (bodies alone, not systems): Sun 1.32712440018e11, Earth 398600.435, Moon 4902.8, Mars 42828.37, Jupiter 126686531.9, Neptune 6835100, Phobos 7.087e-4.
- Source of GM of the Sun, planets and Pluto.
- Physical data and spin of real bodies come from JPL, DE440 and the IAU.

Used in: `docs/architecture.md`, `src/foundation/orbital/soi.test.ts`, `src/generation/scenarios/data/physical.ts`

### DeMeo 2013

DeMeo, Carry (2013). The taxonomic distribution of asteroids from multi-filter all-sky photometric surveys. Icarus 226, 723-741.

Open access: <https://arxiv.org/abs/1307.2424> · Record: <https://doi.org/10.1016/j.icarus.2013.06.027>

*Note:* The densities are after Carry (2012), Density of asteroids, Planet. Space Sci. 73, 98-118, doi 10.1016/j.pss.2012.03.009, https://arxiv.org/abs/1203.4336.

- Gives bulk densities of S, C and M type asteroids, after Carry 2012.

Used in: `src/generation/systems/evolution/belts.ts`

### Denevi 2013

Denevi, Ernst, Meyer et al. (2013). The distribution and origin of smooth plains on Mercury. J. Geophys. Res. Planets 118, 891-907.

Open access: <https://doi.org/10.7916/d8ws94dg> · Record: <https://doi.org/10.1002/jgre.20075>

- Smooth plains cover 27% of Mercury.

Used in: `src/generation/systems/solarReference.ts`

### Dominick 2024

Dominick, M. (2024). Photograph of an aurora from the International Space Station, posted 2 August 2024. Reported in PetaPixel, 9 August 2024.

Open access: <https://petapixel.com/2024/08/09/iss-astronaut-captures-gorgeous-green-aurora/>

*Note:* The original social-media post was not retrieved; settings confirmed through press reports (also https://www.space.com/aurora-soyuz-spacecraft-iss-astronaut-photo).

- The photograph was taken at f/1.4, 1/4 s, ISO 6400.

Used in: `src/app/render/exposure.ts`

### Dones 1993

Dones, L.; Cuzzi, J. N.; Showalter, M. R. (1993). Voyager Photometry of Saturn's A Ring. Icarus 105, 184-215.

Record: <https://doi.org/10.1006/icar.1993.1118>

*Note:* Not read. The law was seen as Salo 2010 gives it.

- Lumps of ice and rock send light back by the phase angle α as (π − α)^3.09, as Callisto does.

Used in: `src/app/render/planetRings.ts`

### Dormand-Prince 5(4)

Dormand, Prince (1980). A family of embedded Runge-Kutta formulae. J. Comput. Appl. Math. 6, 19-26.

Open access: <https://doi.org/10.1016/0771-050x(80)90013-3>

*Note:* Named method; this is its original paper.

- Finite burns are integrated with Dormand-Prince 5(4) with dense output (Hairer's DOPRI5), relative tolerance 1e-11, absolute 1e-6 km and 1e-9 km/s.
- The same thrust-segment integrator could also integrate coasts.

Used in: `docs/architecture.md`, `docs/guides/orbital.md`, `docs/ideas/orbital-motion-models.md`

### Draper's point

Draper (1847). On the production of light by heat. Philosophical Magazine 30, 345-360.

Open access: <https://archive.org/download/crossref-pre-1909-scholarly-works/10.1080%252F14786444708645643.zip/10.1080%252F14786444708647190.pdf> · Record: <https://doi.org/10.1080/14786444708647190>

**Likely.** Repo cites the named 'Draper's point', not a paper; this is Draper's 1847 paper (also printed in J. Franklin Inst. 44).

- Hot gas shines a dull red from near 800 K up.

Used in: `src/model/surface/heat.ts`, `src/model/surface/kinds/giant.ts`

### Dressing 2010

Dressing, Spiegel, Scharf et al. (2010). Habitable climates: the influence of eccentricity. Astrophys. J. 721, 1295-1307.

Open access: <https://arxiv.org/abs/1002.4875> · Record: <https://doi.org/10.1088/0004-637x/721/2/1295>

- A planet on an eccentric orbit receives more average light than at its semi-major axis; with an ocean or thick air the climate follows the average.
- A thick atmosphere carries heat round a planet, so extreme seasons from eccentricity or tilt need air thinner than that.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/traits.ts`

### Driscoll 2015

Driscoll, Barnes (2015). Tidal Heating of Earth-like Exoplanets around M Stars: Thermal, Magnetic, and Orbital Evolutions. Astrobiology 15, 739-760.

Open access: <https://arxiv.org/abs/1509.07452> · Record: <https://doi.org/10.1089/ast.2015.1325>

- Source on magnetic fields of tidally heated planets.

Used in: `planning/notes/body-diversity.md`

### Dunham 2014

Dunham, Stutz, Allen et al. (2014). The Evolution of Protostars: Insights from Ten Years of Infrared Surveys with Spitzer and Herschel. In Protostars and Planets VI (Univ. Arizona Press).

Open access: <https://arxiv.org/abs/1401.1809> · Record: <https://doi.org/10.2458/azu_uapress_9780816531240-ch009>

- The embedded phase of a disk lasts about 0.5 Myr.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Durisen 2023

Durisen, Estrada (2023). Large mass inflow rates in Saturn's rings due to ballistic transport and mass loading. Icarus 400, 115221.

Open access: <https://arxiv.org/abs/2305.13578> · Record: <https://doi.org/10.1016/j.icarus.2022.115221>

- Quotes Saturn's ring mass as 0.4 Mimas masses (1.5e19 kg).

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/rings.ts`

### Dvorak 2004

Dvorak, Pilat-Lohinger, Schwarz et al. (2004). Extrasolar Trojan planets close to habitable zones. Astron. Astrophys. 426, L37-L40.

Open access: <https://arxiv.org/abs/astro-ph/0408079> · Record: <https://doi.org/10.1051/0004-6361:200400075>

- A giant with eccentricity of 0.15 or more holds no Trojans.
- For planets of 0.8 to 2.6 Jupiter masses, the stable zone round L4 almost disappears by eccentricity 0.15.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Dyudina 2016

Dyudina, Ingersoll, Ewald et al. (2016). Saturn's aurora observed by the Cassini camera at visible wavelengths. Icarus 263, 32-43.

Open access: <https://arxiv.org/abs/1506.00664> · Record: <https://doi.org/10.1016/j.icarus.2015.05.022>

*Repo caveat:* checked as right

- Saturn's aurora is a few to 100 kilorayleighs.
- Saturn's hydrogen aurora (Balmer lines 656 and 486 nm) is pink below and purple above.
- One plan states no fact from it and only lists it among cited sources.

Used in: `planning/sprint-16d.md`, `src/generation/scenarios/aurorae.test.ts`, `src/model/surface/aurora.ts`

## E

### Edelbaum estimates

Edelbaum (1961). Propulsion Requirements for Controllable Satellites. ARS Journal 31, 1079-1089.

Record: <https://doi.org/10.2514/8.5723>

**Likely.** Repo names 'Edelbaum estimates' with no reference; this is the standard paper for them.

- Edelbaum estimates are planned later for low-thrust spirals and as test references.

Used in: `docs/architecture.md`

### EGU24-13059 abstract

Tackley (2024). Outgassing on Stagnant-Lid Planets: Influence of Rheology. EGU General Assembly 2024, EGU24-13059 (abstract).

Open access: <https://meetingorganizer.copernicus.org/EGU24/EGU24-13059.html>

*Note:* Title and author from web-search results; direct fetch redirected to copernicus.org, and the author list may be incomplete.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Models disagree about volcanic outgassing on planets heavier than about 2 to 3 Earth masses.

Used in: `planning/notes/deposit-rules.md`

### Elkins-Tanton 2008

Elkins-Tanton (2008). Linked magma ocean solidification and atmospheric growth for Earth and Mars. Earth Planet. Sci. Lett. 271, 181-191.

Record: <https://doi.org/10.1016/j.epsl.2008.03.062>

- A magma ocean breathes out a thick early atmosphere of tens to hundreds of bar of CO2 and steam, which is how early Mars could be warm and wet before losing its air.
- A body that melted through starts under thick CO2 (modelled as 50 bar per Earth mass of rock and iron times g/R^2).
- A new planet's magma ocean freezes in less than some 5 to 10 million years outside the runaway greenhouse's reach.
- A magma ocean is 98% solid in under 5 million years on an Earth or a Mars, however deep it was.

Used in: `planning/sprint-15.md`, `src/generation/systems/evolution/episodes.ts`, `src/generation/systems/evolution/onceMolten.ts`, `src/generation/systems/evolution/state.ts`

### Elvis 2014

Elvis (2014). How many ore-bearing asteroids? Planet. Space Sci. 91, 20-26.

Open access: <https://arxiv.org/abs/1312.4450> · Record: <https://doi.org/10.1016/j.pss.2013.11.008>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Half of one class of iron meteorites hold over 7 g/t (ppm) of platinum-group metals (total estimated from iridium alone) and the top tenth some 75 g/t, against 2 to 6 g/t in Earth's good mines.

Used in: `planning/notes/deposit-rules.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/deposits/rules/history.ts`

### EPSC2020-464 abstract

Payré, Dasgupta (2020). Effects of phosphorus on Martian magmas: an experimental study. Europlanet Science Congress 2020, EPSC2020-464 (abstract).

Open access: <https://meetingorganizer.copernicus.org/EPSC2020/EPSC2020-464.html>

*Note:* Title and authors from web-search results; direct fetch redirected to copernicus.org.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Mars's mantle may hold about ten times Earth's phosphorus, and some Martian rocks reach 5% phosphorus oxide.

Used in: `planning/notes/deposit-rules.md`

### ESO Aquarius

European Southern Observatory. Aquarius, a new infrared CCD (image page).

Open access: <https://www.eso.org/public/images/aquarius7255/>

*Note:* Page opened, and the figure seen on it.

- The Aquarius detector for heat, 1,024 pixels a side, can be read up to 150 times a second.

Used in: `src/foundation/content/telescopes.ts`

### Espenak EclipseWise

Espenak, F. EclipseWise.com: Total Solar Eclipse of 2024 Apr 08; Total Lunar Eclipse of 2018 Jul 27 (web pages of each eclipse's figures).

Open access: <https://eclipsewise.com/solar/SEprime/2001-2100/SE2024Apr08Tprime.html>, <https://eclipsewise.com/lunar/LEprime/2001-2100/LE2018Jul27Tprime.html>

*Note:* Both pages opened, and the figures taken from a summary of them.

- 8 April 2024: a path 197.5 km wide where the eclipse is greatest, with the Sun 69.8° high; gamma 0.34314, magnitude 1.05656; the Sun's semi-diameter 15′58.2″, the Moon's horizontal parallax 60′56.6″ and radius 0.2722810 of the Earth's (umbra); l1 0.53583, tan f1 0.0046683.
- 27 July 2018: umbra 0.6521° and penumbra 1.1771° in radius at the Moon, total for 103.8 minutes and partial for 235.4, with its elements. The Earth's shadow is taken larger for its air, by Herald and Sinnott's rule.

Used in: `src/foundation/math/shadows.test.ts`

### Esposito 1991

Esposito, Brahic, Burns et al. (1991). Particle properties and processes in Uranus' rings. In Uranus (Univ. Arizona Press), 410-466.

Record: <https://doi.org/10.2307/j.ctv1v7zdtq.14>

*Repo caveat:* as quoted by Charnoz et al. 2018

- Uranus's ring mass is that of a 10 to 20 km moonlet of 1 g/cm^3, about 1e16 kg (as quoted by Charnoz et al. 2018).

Used in: `src/generation/scenarios/data/rings.ts`

### Evans 2009

Evans, Dunham, Jørgensen et al. (2009). The Spitzer c2d Legacy results: star-formation rates and efficiencies; evolution and lifetimes. Astrophys. J. Suppl. 181, 321-350.

Open access: <https://arxiv.org/abs/0811.1059> · Record: <https://doi.org/10.1088/0067-0049/181/2/321>

- The embedded phase of a protostar (disk) lasts about 0.5 Myr, and no disk disappears before it.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

## F

### Fabrycky 2007

Fabrycky, Tremaine (2007). Shrinking Binary and Planetary Orbits by Kozai Cycles with Tidal Friction. Astrophys. J. 669, 1298-1315.

Open access: <https://arxiv.org/abs/0705.4285> · Record: <https://doi.org/10.1086/521702>

- A planet driven close to its star by the Kozai effect can be tidally rounded into a hot planet.

Used in: `planning/sprint-16b.md`

### Fabrycky 2014

Fabrycky, Lissauer, Ragozzine et al. (2014). Architecture of Kepler's multi-transiting systems. II. New investigations with twice as many candidates. Astrophys. J. 790, 146.

Open access: <https://arxiv.org/abs/1202.6328> · Record: <https://doi.org/10.1088/0004-637x/790/2/146>

- Kepler's planet pairs near first-order resonances mostly lie 1 to 2% wide of exact period ratios.
- Small planets near 3:2 crowd between period ratios 1.505 and 1.520.

Used in: `planning/sprint-16c.md`, `src/generation/systems/migration.ts`

### Fairchild 1995

Fairchild, Reniff (1995). Time course of chromatic adaptation for color-appearance judgments. Journal of the Optical Society of America A 12, 824-833.

Record: <https://doi.org/10.1364/josaa.12.000824>

*Note:* Taken from Rinner 2000, not from the paper itself.

- An eye gets used to a colour cast in two parts: half in about a second, the rest with a half-life of some 30 s.

Used in: `src/model/sensing/eye.ts`

### Fang 2010

Fang, Randall, Lummerzheim et al. (2010). Parameterization of monoenergetic electron impact ionization. Geophys. Res. Lett. 37.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2010GL045406> · Record: <https://doi.org/10.1029/2010gl045406>

*Repo caveat:* numbers from memory, not checked again

- Auroral electrons of 1 to 10 keV are stopped by about 1e-4 to 1e-3 kg/m^2 of air (numbers from memory, not checked again).

Used in: `src/model/surface/aurora.ts`

### Fassett 2012

Fassett, Head, Baker et al. (2012). Large impact basins on Mercury: Global distribution, characteristics, and modification history from MESSENGER orbital data. J. Geophys. Res. 117.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2012JE004154> · Record: <https://doi.org/10.1029/2012je004154>

- 46 certain or probable impact basins are known on Mercury.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/craters.test.ts`

### Feoktistova 2021

Feoktistova, Ipatov (2021). Depths of Copernican Craters on Lunar Maria and Highlands. Earth, Moon, and Planets 125, 1.

Open access: <https://arxiv.org/abs/2103.00291> · Record: <https://doi.org/10.1007/s11038-021-09538-y>

- Gives Pike's (1977) crater depths: 0.196 D^1.01 km under 15 km diameter, 1.044 D^0.301 km over.

Used in: `src/model/surface/craters.ts`

### Fernandes 2019

Fernandes, Mulders, Pascucci et al. (2019). Hints for a Turnover at the Snow Line in the Giant Planet Occurrence Rate. Astrophys. J. 874, 81.

Open access: <https://arxiv.org/abs/1812.05569> · Record: <https://doi.org/10.3847/1538-4357/ab0300>

*Repo caveat:* hedged

- Giants orbit roughly 10 to 30% of Sun-like stars (hedged).

Used in: `planning/sprint-16c.md`

### Filiberto 2020

Filiberto, Trang, Treiman et al. (2020). Present-day volcanism on Venus as evidenced from weathering rates of olivine. Science Advances 6, eaax7445.

Open access: <https://advances.sciencemag.org/content/advances/6/1/eaax7445.full.pdf> · Record: <https://doi.org/10.1126/sciadv.aax7445>

*Repo caveat:* By abstract; by its abstract

- Above some 700 K lava rusts within years.
- Hot gas rusts olivine within days at 870 K.
- In hot air of 450 to 700 K, lava rusts in about 10 years.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/lavaWear.ts`

### Fletcher 2011

Fletcher, L. N.; Orton, G. S.; Rogers, J. H. et al. (2011). Jovian temperature and cloud variability during the 2009-2010 fade of the South Equatorial Belt. Icarus 213, 564-580.

Open access: <https://arxiv.org/pdf/1701.00957> · Record: <https://doi.org/10.1016/j.icarus.2011.03.007>

*Note:* only figure 4 and the text about it were read, the figure by eye.

- In 2010 Jupiter's equatorial zone shone as at some 141 K at 8.6 µm and 126 at 10.8, and its North Equatorial Belt 148 and 130.
- 8.6 µm shows clouds and haze above the 800 mbar level.

Used in: `planning/notes/16e-bands.md`

### Flint 1974

Flint (1974). Stream gradient as a function of order, magnitude, and discharge. Water Resour. Res. 10, 969-973.

Record: <https://doi.org/10.1029/wr010i005p00969>

*Repo caveat:* as commonly given; no source was read for this

- A river's slope falls roughly with the square root of the area it drains: slope proportional to area^-0.4 to -0.6 (as commonly given; source not read).

Used in: `src/model/surface/kinds/rivers.ts`

### Foley 2018

Foley, Smye (2018). Carbon Cycling and Habitability of Earth-Sized Stagnant Lid Planets. Astrobiology 18, 873-896.

Open access: <https://arxiv.org/abs/1712.03614> · Record: <https://doi.org/10.1089/ast.2017.1695>

*Note:* The work is Foley and Smye; 'Foley 2018' omits the second author.

- A planet with one plate can weather and stay habitable with up to about Earth's carbon.

Used in: `planning/sprint-16c.md`

### Forsythe 1977

Forsythe, Malcolm, Moler (1977). Computer Methods for Mathematical Computations. Prentice-Hall, Englewood Cliffs, NJ.

Record: <https://libcat.library.tamu.edu/Record/in00000594813>

- Gives Brent's zeroin root finder (the repo's brent): inverse quadratic interpolation and secant steps, falling back to bisection.

Used in: `docs/guides/math.md`, `src/foundation/math/roots.ts`

### Fraser 2014

Fraser, Brown, Morbidelli et al. (2014). The Absolute Magnitude Distribution of Kuiper Belt Objects. Astrophys. J. 782, 100.

Open access: <https://arxiv.org/abs/1401.2157> · Record: <https://doi.org/10.1088/0004-637x/782/2/100>

- The Kuiper belt size distribution breaks at a radius of 55 to 70 km, steep above and shallow below.
- Below the break the cumulative slope is 1.9 +/- 0.3 (differential 2.9).
- The slope above the break is that of the hot Kuiper belt, which came from the same primordial debris.
- The steep cumulative slope is near 4.3 for the hot population and 7.2 for the cold one (whose largest body is about 200 km).

Used in: `planning/sprint-16b.md`, `src/generation/systems/evolution/background.ts`, `src/generation/systems/evolution/belts.ts`

### Fujiwara 1978

Fujiwara, Kamimoto, Tsukamoto (1978). Expected shape distribution of asteroids obtained from laboratory impact experiments. Nature 272, 602-603.

Record: <https://doi.org/10.1038/272602a0>

- Fragments from laboratory impacts have axis ratios of 2 : sqrt 2 : 1 on average.

Used in: `planning/sprint-16d.md`, `src/model/system/shape.test.ts`, `src/model/system/shape.ts`

### Fukugita 1996

Fukugita, M.; Ichikawa, T.; Gunn, J. E. et al. (1996). The Sloan Digital Sky Survey Photometric System. The Astronomical Journal 111, 1748.

Record: <https://doi.org/10.1086/117915>

*Note:* not read: the figures are from a search extract of a later thesis's table.

- The bands u′, i′ and z′ are at about 354, 763 and 913 nm, and 57, 153 and 95 nm wide.

Used in: `planning/notes/16e-bands.md`

### Fukuhara 2017

Fukuhara, T.; Taguchi, M.; Imamura, T. et al. (2017). Absolute calibration of brightness temperature of the Venus disk observed by the Longwave Infrared Camera onboard Akatsuki. Earth, Planets and Space 69, 141.

Open access: <https://link.springer.com/content/pdf/10.1186/s40623-017-0727-y.pdf> · Record: <https://doi.org/10.1186/s40623-017-0727-y>

*Note:* seen only as a search extract of its abstract.

- Between 8 and 12 µm the middle of Venus's disc shines as at about 230 K.

Used in: `planning/notes/16e-bands.md`

### Fulton 2021

Fulton, Rosenthal, Hirsch et al. (2021). California Legacy Survey. II. Occurrence of Giant Planets beyond the Ice Line. Astrophys. J. Suppl. 255, 14.

Open access: <https://arxiv.org/abs/2105.11584> · Record: <https://doi.org/10.3847/1538-4365/abfcc1>

*Repo caveat:* hedged

- Giants orbit perhaps 20 to 30% of Sun-like stars out to tens of AU (hedged).

Used in: `planning/sprint-16c.md`

## G

### Galileo

Ingersoll, Vasavada, Little et al. (1998). Imaging Jupiter's Aurora at Visible Wavelengths. Icarus 135, 251-264.

Open access: <https://resolver.caltech.edu/CaltechAUTHORS:20121212-113709740> · Record: <https://doi.org/10.1006/icar.1998.5971>

**Likely.** Repo cites only 'Galileo spacecraft observations of Jupiter'. My choice; Vasavada et al. (1999), J. Geophys. Res. 104, 27133, doi 10.1029/1999je001055, is the other candidate.

- Jupiter's aurora showed 80 to 300 kilorayleighs of visible light from above.

Used in: `planning/sprint-16d.md`

### Gao 2017

Gao, C.; Xu, Y.; Wang, Z. et al. (2017). Improved computation of the adaptation coefficient in the CIE system of mesopic photometry. Optics Express 25, 18365-18376.

Open access: <https://eprints.whiterose.ac.uk/119719/10/oe-25-15-18365.pdf> · Record: <https://doi.org/10.1364/OE.25.018365>

*Note:* Opened, and its equations 1 to 12 and 19 to 21 read.

- The CIE's mesopic luminance: (m Lp + (1 − m) Ls C) / (m + (1 − m) C), with C = 683/1699, m = a + b log₁₀ of the result, found by trying again and again from m = 0.5. Lp is by V and 683 lm/W, Ls by V′ and 1,700 lm/W.
- For it to have one answer, a and b must give 0 just at 0.005 cd/m² and 1 just at 5: so b = 1/3 in place of 0.3334. Trying again and again can fail for very blue light.

Used in: `src/model/sensing/eye.ts`

### García Muñoz 2018

García Muñoz, Cabrera (2018). Exoplanet phase curves at large phase angles. Diagnostics for extended hazy atmospheres. Mon. Not. R. Astron. Soc. 473, 1801-1818.

Open access: <https://arxiv.org/abs/1710.05176> · Record: <https://doi.org/10.1093/mnras/stx2428>

*Note:* Crossref gives 2017 (online); volume 473 is usually dated 2018. The paper is about exoplanet phase curves, not Titan as such.

- Titan's smog thins out over a 45 km scale height near where its limb is as good as opaque.

Used in: `planning/sprint-16d.md`, `src/model/surface/airHeight.ts`

### Garrick-Bethell 2009

Garrick-Bethell, Zuber (2009). Elliptical structure of the lunar South Pole-Aitken basin. Icarus 204, 399-408.

Record: <https://doi.org/10.1016/j.icarus.2009.05.032>

- The Moon's South Pole-Aitken basin is 2400 km across and not flooded.

Used in: `src/generation/systems/solarReference.ts`

### Gascheau 1843

Gascheau (1843). Work on the stability of the triangular three-body solution (original title, journal and pages not verified).

**Likely.** No primary record retrieved. Existence rests on later literature naming Gascheau's 1843 result, e.g. Sicardy (2010), Celest. Mech. Dyn. Astron. 107, 145, doi 10.1007/s10569-010-9259-5. The ref wording is a description, not a title.

- A planet over 0.0385 of its star's mass can have no stable Trojans.
- L4 and L5 are stable only if the planet's mass is below a limit relative to its star.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Gattinger 1974

Gattinger, Jones (1974). Quantitative Spectroscopy of the Aurora. II. The Spectrum of Medium Intensity Aurora Between 4500 and 8900 Å. Can. J. Phys. 52, 2343-2356.

Record: <https://doi.org/10.1139/p74-305>

- Nitrogen's red bands give some 900 to 2,400 kilorayleighs where the oxygen green line gives 100, mostly past 700 nm.

Used in: `src/model/surface/aurora.ts`

### Gault 1970

Gault (1970). Saturation and Equilibrium Conditions for Impact Cratering on the Lunar Surface: Criteria and Implications. Radio Science 5, 273-291.

Record: <https://doi.org/10.1029/rs005i002p00273>

- Crater and basin counts are capped at 10% of geometric saturation.
- Where new craters erase old ones, surfaces show 1 to 10% of the closest edge-to-edge packing, 1.54 D^-2 craters per km^2.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/craters.ts`

### Gemini GMOS

Gemini Observatory. Gemini Multi-Object Spectrographs (GMOS).

Open access: <https://www.gemini.edu/node/10450>

*Note:* The figures were seen in a web search's extract, and the page was not opened.

- GMOS takes in 5.5′, in pixels of 0.0807″.

Used in: `src/foundation/content/telescopes.ts`

### Gemini silver coating

Gemini Observatory. Protected silver coatings of the Gemini North telescope's mirrors (document in Gemini's files).

Open access: <https://www.gemini.edu/files/docman/websplash/websplash2004-23/GN_silver_coating.pdf>

*Note:* Opened, and searched for this figure.

- Gemini's two silver mirrors together give off some 2% of a black body's light at 10 µm.

Used in: `src/foundation/content/telescopes.ts`

### Gemini telescope

Gemini Observatory. Gemini Telescope (archived page, 16 July 2021).

Open access: <https://webarchive.gemini.edu/20210716-node--10215/>

*Note:* Page opened, and these figures seen on it.

- Gemini's telescopes: 8.1 m, f/16, an effective focal length of 128.12 m.

Used in: `src/foundation/content/telescopes.ts`

### Gkikas 2022

Gkikas, Proestakis, Amiridis et al. (2022). Quantification of the dust optical depth across spatiotemporal scales with the MIDAS global dataset (2003-2017). Atmos. Chem. Phys. 22, 3553-3578.

Open access: <https://doi.org/10.5194/acp-22-3553-2022>

- Dust optical depth of Earth's deserts: 0.3 at 1.013 bar (set beside Mars's 0.5 at 0.0061 bar, which is not from this paper).
- The whole Earth's dust optical depth is 0.032.
- Whole deserts on Earth: 0.25 to 0.30.
- Year-mean: 0.30 over the western Sahara, 0.25 over the Taklamakan, 1.2 over the Bodélé hollow.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/dust.ts`

### Gladman 1996

Gladman, Quinn, Nicholson et al. (1996). Synchronous Locking of Tidally Evolving Satellites. Icarus 122, 166-192.

Open access: <https://doi.org/10.1006/icar.1996.0117>

- Tidal locking time: omega a^6 I Q / (3 G M*^2 k2 R^5), starting from a 12-hour day.

Used in: `src/generation/systems/tides.ts`

### Gladstone 2016

Gladstone, Stern, Ennico et al. (2016). The atmosphere of Pluto as observed by New Horizons. Science 351, aad8866.

Open access: <https://arxiv.org/abs/1604.05356> · Record: <https://doi.org/10.1126/science.aad8866>

- Pluto's atmospheric haze forms under a pressure below 10 microbar.

Used in: `src/generation/systems/evolution/ices.ts`

### Glein 2015

Glein (2015). Noble gases, nitrogen, and methane from the deep interior to the atmosphere of Titan. Icarus 250, 570-586.

Record: <https://doi.org/10.1016/j.icarus.2015.01.001>

- Large icy bodies make methane inside.
- Titan's nitrogen and methane can come from the interior; ammonia may have been turned into N2 by interior heat, mostly early.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/ices.ts`

### Goldreich 1966

Goldreich, Soter (1966). Q in the solar system. Icarus 5, 375-389.

Record: <https://doi.org/10.1016/0019-1035(66)90051-0>

*Note:* Repo key 'Goldreich 1966' omits Soter.

- Tides raised in a planet by its star damp eccentricity on an e-folding time tau_e = (4/63) Q'p (mp/M*) (a^3/(G M*))^(1/2) (a/Rp)^5.
- e is multiplied by exp(-age/tau_e).

Used in: `docs/decisions.md`, `planning/sprint-15.md`, `src/generation/systems/tides.ts`

### Gough 1981

Gough (1981). Solar interior structure and luminosity variations. Solar Physics 74, 21-34.

Record: <https://doi.org/10.1007/bf00151270>

- L(t) = [1 + 2/5 (1 - t/t_now)]^-1 L_now (also written L_now / (1 + 0.4 (1 - t/age))).
- A Sun-like star starts at 1/1.4 (about 71%, about 70%) of present luminosity and reaches 100% at its present age (faint young Sun).
- A main-sequence star brightens up to turnoff by this law.

Used in: `docs/guides/generator.md`, `planning/sprint-15.md`, `planning/sprint-16b.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/star.ts`

### Grasset 1996

Grasset, Sotin (1996). The Cooling Rate of a Liquid Shell in Titan's Interior. Icarus 123, 101-112.

Record: <https://doi.org/10.1006/icar.1996.0144>

- An ocean under ice concentrates ammonia as water freezes above it, so its melting point falls and a thin ammonia-rich ocean lasts nearly to the eutectic.

Used in: `src/generation/systems/evolution/processes.ts`

### Grav 2012

Grav, Mainzer, Bauer et al. (2012). WISE/NEOWISE Observations of the Jovian Trojan Population: Taxonomy. Astrophys. J. 759, 49.

Open access: <https://arxiv.org/abs/1209.1549> · Record: <https://doi.org/10.1088/0004-637x/759/1/49>

- Jupiter Trojans are all dark C, P and D types.

Used in: `src/generation/scenarios/data/background.ts`

### Gray 1968

Gray (1968). Global view of the origin of tropical disturbances and storms. Mon. Weather Rev. 96, 669-700.

Open access: <https://journals.ametsoc.org/downloadpdf/journals/mwre/96/10/1520-0493_1968_096_0669_gvotoo_2_0_co_2.pdf> · Record: <https://doi.org/10.1175/1520-0493(1968)096<0669:gvotoo>2.0.co;2>

*Repo caveat:* as commonly given

- A sea at 26.5 °C or warmer feeds a tropical storm (as commonly given).

Used in: `src/model/surface/weather.ts`

### Greenberg 2010

Greenberg (2010). Transport Rates of Radiolytic Substances into Europa's Ocean: Implications for the Potential Origin and Maintenance of Life. Astrobiology 10, 275-283.

Record: <https://doi.org/10.1089/ast.2009.0386>

- Oxidants made on Europa's surface may be carried down into its ocean.

Used in: `src/generation/systems/evolution/rules/life.ts`

### Grundy 2006

Grundy, Young, Spencer et al. (2006). Distributions of H2O and CO2 ices on Ariel, Umbriel, Titania, and Oberon from IRTF/SpeX observations. Icarus 184, 543-555.

Open access: <https://arxiv.org/abs/0704.1525> · Record: <https://doi.org/10.1016/j.icarus.2006.04.016>

- Pure CO2 ice is found on Uranus's moons (60 to 80 K); on Jupiter's it is only bound in other material.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`

### Guillot 2009

Guillot, T.; Gautier, D. (2009). Giant Planets. arXiv 0912.2019 (a chapter of Treatise on Geophysics).

Open access: <https://arxiv.org/abs/0912.2019>

*Note:* opened. Its table gives the figures of Pearl and Conrath (1991).

- Effective temperatures: Jupiter 124.4 K, Saturn 95.0, Uranus 59.1, Neptune 59.3.

Used in: `src/model/sensing/warmth.ts`

### Gunell 2018

Gunell, Maggiolo, Nilsson et al. (2018). Why an intrinsic magnetic field does not protect a planet against atmospheric escape. Astron. Astrophys. 614, L3.

Open access: <https://www.aanda.org/articles/aa/pdf/2018/06/aa32934-18.pdf> · Record: <https://doi.org/10.1051/0004-6361/201832934>

*Note:* Also cited as "A&A aa32934-18 (escape rates 2018)": The aanda.org abstract URL the repo gives returned 403 to curl; identified by its article code via DOI.

- A magnetic field does not protect an atmosphere: Venus and Mars, without fields, lose air at rates like Earth's.
- Measured atmospheric escape rates for Venus, Earth and Mars are similar, so a magnetic field may not protect an atmosphere.

Used in: `docs/gameplay-ideas.md`, `planning/notes/body-diversity.md`

## H

### Hadden 2014

Hadden, Lithwick (2014). Densities and eccentricities of 139 Kepler planets from transit time variations. Astrophys. J. 787, 80.

Open access: <https://arxiv.org/abs/1310.7942> · Record: <https://doi.org/10.1088/0004-637x/787/1/80>

- Known planet pairs near resonance have a Rayleigh-scale eccentricity of about 0.018.
- Planets in compact chains keep only small eccentricities (drawn at 0.018).

Used in: `planning/sprint-16c.md`, `src/generation/systems/migration.ts`

### Haisch 2001

Haisch, Lada, Lada (2001). Disk Frequencies and Lifetimes in Young Clusters. Astrophys. J. 553, L153-L156.

Open access: <https://arxiv.org/abs/astro-ph/0104347> · Record: <https://doi.org/10.1086/320685>

- The fraction of young stars with a disk in clusters falls by a factor e every 2 to 3 Myr (2.5 Myr used).

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Hamano 2013

Hamano, Abe, Genda (2013). Emergence of two types of terrestrial planet on solidification of magma ocean. Nature 497, 607-610.

Record: <https://doi.org/10.1038/nature12163>

- A new planet's magma ocean freezes in less than some 5 to 10 million years outside the runaway greenhouse's reach.
- Worlds past the runaway limit hold their water as a steam atmosphere until it escapes.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/evolution/episodes.ts`

### Hand & Chyba 2007

Hand, Chyba (2007). Empirical constraints on the salinity of the europan ocean and implications for a thin ice shell. Icarus 189, 424-438.

Record: <https://doi.org/10.1016/j.icarus.2007.02.002>

- Of the salt in Europa's ocean, only that it is over 1 g to the kg is known.

Used in: `src/generation/systems/analogues.test.ts`

### Hand 2007

Hand, Carlson, Chyba (2007). Energy, Chemical Disequilibrium, and Geological Constraints on Europa. Astrobiology 7, 1006-1022.

Record: <https://doi.org/10.1089/ast.2007.0156>

- On Europa, radiation splits surface ice and the oxidants made (oxygen, peroxide) may be carried down to the ocean.

Used in: `src/generation/systems/evolution/rules/life.ts`

### Hapke 1981

Hapke (1981). Bidirectional reflectance spectroscopy: 1. Theory. J. Geophys. Res. 86, 3039-3054.

Record: <https://doi.org/10.1029/jb086ib04p03039>

*Repo caveat:* cited from general knowledge; not read

- Bidirectional reflectance of isotropically scattering grains, with Chandrasekhar's H functions approximated by (1 + 2x)/(1 + 2x sqrt(1 - w)).
- At zero albedo (dark ground) it reduces to the Lommel-Seeliger law mu0/(mu0 + mu).
- It replaces the cosine law for airless loose ground; dust there is nearly as bright at the disc's edge as in the middle.
- Geometric albedo is near r/2 + r^2/6, against Lambert's 2r/3.
- Cited from general knowledge; not read.

Used in: `docs/guides/render.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/app/render/bodyLight.ts`

### Haqq-Misra 2018

Haqq-Misra, Wolf, Joshi et al. (2018). Demarcating Circulation Regimes of Synchronously Rotating Terrestrial Planets within the Habitable Zone. Astrophys. J. 852, 67.

Open access: <https://arxiv.org/abs/1710.00435> · Record: <https://doi.org/10.3847/1538-4357/aa9f1f>

*Note:* Two errata exist: Astrophys. J. 896, 174 and 900, 88 (2020).

- On a locked world turning in under some weeks a jet runs round the equator in the direction of rotation.

Used in: `src/model/surface/weather.ts`

### Hardie 1978

Hardie, Smoot, Eugster (1978). Saline Lakes and their Deposits: A Sedimentological Approach. In Modern and Ancient Lake Sediments, 7-41.

Record: <https://doi.org/10.1002/9781444303698.ch2>

*Repo caveat:* as commonly given; not read for this

- Water with no outlet leaves dissolved salts in rings by order of precipitation: lime and clay first and farthest out, then gypsum, then rock salt where the last brine stood (as commonly given; not read).

Used in: `src/model/surface/kinds/salt.ts`

### Hasan 1995

Hasan, H.; Burrows, C. J. (1995). Telescope Image Modeling (TIM). Publications of the Astronomical Society of the Pacific 107, 289-298.

Open access: <https://iopscience.iop.org/article/10.1086/133552/pdf> · Record: <https://doi.org/10.1086/133552>

*Note:* Opened, and its equations 11 to 16 and 23 to 26 read. One factor of its equation 26, for the scattered part, doesn't fit its own statement that the three parts are alike at 1.35 µm and 194″; equations 11 to 14 do, and the code uses those.

- What a mirror's ripples scatter goes as the angle to the power −2.5. Hubble's are 0.0096 waves of 633 nm in ripples under 120 mm, as measured in orbit from the 20th to about the 1,000th diffraction ring.
- Far out, a round aperture's rings fall on the mean by the third power of the angle.
- Dust covered about 1% of Hubble's mirror before launch, as specks of 10 to 500 µm whose number falls by the power 4.5 of their radius. It matters most past some 400″.

Used in: `src/foundation/content/telescopes.ts`, `src/model/sensing/halo.ts`, `src/model/sensing/sensing.test.ts`

### Hayne 2017

Hayne, P. O.; Bandfield, J. L.; Siegler, M. A.; Vasavada, A. R. et al. (2017). Global Regolith Thermophysical Properties of the Moon From the Diviner Lunar Radiometer Experiment. Journal of Geophysical Research: Planets 122, 2371-2400.

Open access: <https://arxiv.org/abs/1711.00977> · Record: <https://doi.org/10.1002/2017je005387>

*Note:* the preprint was opened for these figures.

- The Moon's ground has a thermal inertia of 55 ± 2 J m⁻² K⁻¹ s^−½ at 273 K.
- The Moon's equator is at 385 K at noon, 101 K at midnight and 95 K at the least (its table A2, after Vasavada et al. 2012, J. Geophys. Res. 117, doi 10.1029/2011je003987, which we didn't open).

Used in: `src/model/sensing/warmth.ts`, `src/model/sensing/warmth.test.ts`, `test/smoke/sensors-heat.mjs`

### Head 1992

Head, Wilson (1992). Lunar mare volcanism: Stratigraphy, eruption conditions, and the evolution of secondary crusts. Geochim. Cosmochim. Acta 56, 2155-2175.

Record: <https://doi.org/10.1016/0016-7037(92)90183-j>

- Lunar lava maria cover 17% of the Moon's surface.

Used in: `src/generation/systems/evolution/craters.ts`, `src/generation/systems/solarReference.ts`

### Head 2010

Head, Fassett, Kadish et al. (2010). Global Distribution of Large Lunar Craters: Implications for Resurfacing and Impactor Populations. Science 329, 1504-1507.

Record: <https://doi.org/10.1126/science.1195050>

- The Moon has 137 craters over 20 km per million km^2.

Used in: `planning/sprint-16d.md`

### Held 1980

Held, Hou (1980). Nonlinear Axially Symmetric Circulations in a Nearly Inviscid Atmosphere. J. Atmos. Sci. 37, 515-533.

Record: <https://doi.org/10.1175/1520-0469(1980)037<0515:nascia>2.0.co;2>

- The latitude of dry belts goes by the planet's spin.
- The latitude where air risen at the equator sinks goes as 1/(spin x radius), leaving out the storms outside it.

Used in: `docs/guides/world-rendering.md`, `src/model/surface/winds.ts`

### Herrick 2023

Herrick, Hensley (2023). Surface changes observed on a Venusian volcano during the Magellan mission. Science 379, 1205-1208.

Record: <https://doi.org/10.1126/science.abm7735>

*Repo caveat:* noted as probable, not counted

- Venus is probably volcanically active today (noted as probable, not counted).

Used in: `src/generation/systems/solarReference.ts`

### Hertz-Knudsen

Hertz-Knudsen relation (general kinetic-theory law; no single work cited).

**Not a single source.** Named law. One original: Knudsen (1915), Ann. Phys. 352, 697, doi 10.1002/andp.19153521306.

- Airless bodies' ice sublimes at the Hertz-Knudsen rate, slowed by a lag of rock.

Used in: `docs/guides/generator.md`

### Hiesinger 2011

Hiesinger, Head, Wolf et al. (2011). Ages and stratigraphy of lunar mare basalts: A synthesis. GSA Special Paper 477.

Record: <https://doi.org/10.1130/2011.2477(01)>

*Note:* Published in the volume Recent Advances and Current Research Issues in Lunar Stratigraphy.

*Repo caveat:* from memory; quoted from memory

- The Moon's seas are mapped as some two hundred units of different age and colour (from memory).
- One plan states no fact from it and only lists it among cited sources.

Used in: `planning/sprint-16d.md`, `src/model/surface/plains.ts`

### Hill-Clohessy-Wiltshire

Hill-Clohessy-Wiltshire equations (named linearised relative-motion solution).

**Not a single source.** Originals: Hill (1878), Researches in the Lunar Theory, Am. J. Math. 1, doi 10.2307/2369430; Clohessy, Wiltshire (1960), Terminal Guidance System for Satellite Rendezvous, J. Aerospace Sci. 27, 653-658, doi 10.2514/8.8704.

- Used in curvilinear coordinates as a test reference for closest approaches; it agrees to micrometres at 1 and 5 AU over 20 days.

Used in: `docs/guides/orbital.md`

### Hirata 2020

Hirata, N.; Suetsugu, R.; Ohtsuki, K. (2020). A global system of furrows on Ganymede indicative of their creation in a single impact event. Icarus 352, 113941.

Open access: <https://arxiv.org/abs/2205.05221> · Record: <https://doi.org/10.1016/j.icarus.2020.113941>

- Valhalla's ridges and troughs lie close out to about 950 km from its centre, with lone troughs out to 1,500 to 1,900 km.

Used in: `src/model/surface/craters.ts`

### HITRAN2024

Gordon, I. E.; Rothman, L. S.; Hargreaves, R. J. et al. (2026). The HITRAN2024 molecular spectroscopic database. Journal of Quantitative Spectroscopy and Radiative Transfer 353, 109807.

Open access: <https://hitran.org/> · Record: <https://doi.org/10.1016/j.jqsrt.2026.109807>

*Note:* the paper wasn't read. Its lines for water, carbon dioxide and ozone from 800 to 1,300 cm⁻¹ were fetched and used (each file short of its last few lines). The site's citation page was read; no licence was found.

- The lines by which water vapour, carbon dioxide and ozone take up heat from 8 to 12 µm.

Used in: `planning/notes/16e-bands.md`

### Hoffman 1998

Hoffman, Kaufman, Halverson et al. (1998). A Neoproterozoic Snowball Earth. Science 281, 1342-1346.

Record: <https://doi.org/10.1126/science.281.5381.1342>

- A snowball Earth ends through the greenhouse of volcanic CO2 that builds up over millions of years while no rain weathers rock.
- Earth has had two or three snowball freezes in 4.5 Gyr (with Kopp et al. 2005); about 0.5 per Gyr.
- Episodes last about 10 to 60 Myr: from the Marinoan's 5 to 15 Myr to the Sturtian's 57 Myr (with Rooney et al. 2015).

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`, `src/generation/systems/evolution/processes.ts`

### Hoffman 2002

Hoffman, Schrag (2002). The snowball Earth hypothesis: testing the limits of global change. Terra Nova 14, 129-155.

Record: <https://doi.org/10.1046/j.1365-3121.2002.00408.x>

- Source on snowball Earth episodes.

Used in: `planning/notes/body-diversity.md`

### Holman 1999

Holman, Wiegert (1999). Long-Term Stability of Planets in Binary Systems. Astron. J. 117, 621-628.

Open access: <https://arxiv.org/abs/astro-ph/9809315> · Record: <https://doi.org/10.1086/300695>

- A companion star keeps planets well inside about a quarter to a third of its closest approach.
- Critical semi-major axis for an S-type orbit (eq. 1): a_c/a_b = 0.464 - 0.380 mu - 0.631 e + 0.586 mu e + 0.150 e^2 - 0.198 mu e^2, mu = m_c/(m_star + m_c).
- Valid for mu 0.1 to 0.9 and e <= 0.8; typically within 4% of their integrations, 11% at worst.
- Table 3: critical semi-major axis in binary separations from 1e4-period integrations, mu 0.1 and 0.5, e 0 to 0.7; worst-case fit error 11%.
- The generator keeps bodies within 0.9 of the limit.

Used in: `docs/guides/generator.md`, `planning/milestone-2-sprints.md`, `planning/sprint-16b.md`, `src/generation/systems/companion.test.ts`, `src/generation/systems/companion.ts`

### Holsapple 1993

Holsapple (1993). The Scaling of Impact Processes in Planetary Sciences. Annu. Rev. Earth Planet. Sci. 21, 333-373.

Record: <https://doi.org/10.1146/annurev.ea.21.050193.002001>

- Crater diameter scales as D proportional to g^-0.22 v^0.44 d^0.78.

Used in: `src/generation/systems/impactRate.ts`

### Hoppa 1999

Hoppa, Tufts, Greenberg et al. (1999). Formation of Cycloidal Features on Europa. Science 285, 1899-1902.

Record: <https://doi.org/10.1126/science.285.5435.1899>

- In scalloped (cycloidal) cracks each arc is opened by one tide, from one cusp to the next.

Used in: `src/model/surface/cracks.ts`

### Howell 2021

Howell (2021). The Likely Thickness of Europa's Icy Shell. Planet. Sci. J. 2, 129.

Open access: <https://iopscience.iop.org/article/10.3847/PSJ/abfe10/pdf> · Record: <https://doi.org/10.3847/psj/abfe10>

- Europa's ice shell is most likely 24 km thick.

Used in: `src/generation/systems/evolution/processes.ts`

### Hubble Callisto colour

Hubble measurements of Callisto's colour (no work named in the repo).

**Not found.** No author, year or URL. A search found no specific Hubble colour measurement; it may or may not be the HST/STIS study of wid 173.

- The repo's grey colour for Callisto follows Hubble's measurements.

Used in: `planning/notes/16d-questions.md`

### Hubble Callisto spectra

Davis, Trumbo, Brown et al. (2025). Spectroscopic Mapping of Callisto with HST/STIS and Implications for its Surface Composition. Planet. Sci. J.

Open access: <https://arxiv.org/abs/2506.00151> · Record: <https://doi.org/10.3847/psj/addec7>

*Repo caveat:* values read off the figure

- Under sunlight Callisto's dark ground has 1.08 of red and 0.83 of blue relative to green; the bright young crater Lofn has 1.04 and 0.88 (values read off the figure).
- Callisto's dark ice is less red than was drawn.

Used in: `planning/sprint-16d.md`, `src/model/surface/paint.ts`

### Hunten 1973

Hunten (1973). The Escape of Light Gases from Planetary Atmospheres. J. Atmos. Sci. 30, 1481-1494.

Record: <https://doi.org/10.1175/1520-0469(1973)030<1481:teolgf>2.0.co;2>

- Hydrogen escape is limited by diffusion: it has to rise through the heavier gas (about 20 oceans per Gyr at most for an Earth).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### Hunten 1987

Hunten, Pepin, Walker (1987). Mass fractionation in hydrodynamic escape. Icarus 69, 532-549.

Open access: <https://deepblue.lib.umich.edu/bitstreams/6f0e00e5-c779-4990-9dc1-98b9068c10fd/download> · Record: <https://doi.org/10.1016/0019-1035(87)90022-4>

- XUV stronger than the diffusion limit drags oxygen off along with hydrogen.

Used in: `src/generation/systems/evolution/processes.ts`

### Hussmann 2004

Hussmann, Spohn (2004). Thermal-orbital evolution of Io and Europa. Icarus 171, 391-410.

Record: <https://doi.org/10.1016/j.icarus.2004.05.020>

- The heat and orbit of Io and Europa are coupled.
- Tides damp an Io-like moon's eccentricity on a timescale of order 10^8 years.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/state.ts`

### Hussmann 2006

Hussmann, Sohl, Spohn (2006). Subsurface oceans and deep interiors of medium-sized outer planet satellites and large trans-neptunian objects. Icarus 185, 258-273.

Record: <https://doi.org/10.1016/j.icarus.2006.06.005>

*Repo caveat:* probable; not counted

- A conducting ice shell over an ocean is (ice conductivity) x ln(T_melt/T_surface) / q thick for heat flow q; about 651 ln(T_melt/T_surface)/q with conductivity 651/T.
- Ganymede's, Titan's and probably Callisto's oceans are kept this way, not by tides; mid-sized moons (Rhea, Titania) have too little rock.
- A thin ammonia-rich ocean lasts nearly to the ammonia-water eutectic.
- Triton probably has an ocean under its ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/evolution/processes.ts`, `src/generation/systems/solarReference.ts`

### Hörz 1975

Hörz, Schneider, Gault et al. (1975). Catastrophic rupture of lunar rocks: A Monte Carlo simulation. The Moon 13, 235-258.

Record: <https://doi.org/10.1007/bf00567517>

**Likely.** Repo says only 'Hörz et al. 1975'. Chosen because a search excerpt of this paper gives about 1 mm/Myr abrasion; other candidate: Hörz et al. (1975), Lunar microcraters: Implications for the micrometeoroid complex, Planet. Space Sci. 23, 151, doi 10.1016/0032-0633(75)90076-8.

*Repo caveat:* By summary; by a summary

- Impacts too small to see wear airless rock about 1 mm per million years.
- Without air, only the black glass on lava goes, in about 3 million years; the basalt stays dark (by summary).

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/lavaWear.ts`

## I

### IAPWS-95

Wagner, Pruß (2002). The IAPWS Formulation 1995 for the Thermodynamic Properties of Ordinary Water Substance for General and Scientific Use. J. Phys. Chem. Ref. Data 31, 387-535.

Record: <https://doi.org/10.1063/1.1461829>

- Reference standard for water's saturation pressure; Murphy & Koop's liquid formula is within about 1.5% of it to 400 K.
- Saturation pressure is 0.0317 bar at 298 K and 1.334 bar at 381 K.

Used in: `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`

### IAU

IAU (nominal values, dwarf-planet definitions and rotation convention; several resolutions and reports).

**Not a single source.** Relevant records: Prša et al. (2016), Nominal values for selected solar and planetary quantities: IAU 2015 Resolution B3, Astron. J. 152, 41, doi 10.3847/0004-6256/152/2/41; Archinal et al. (2018), Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015, Celest. Mech. Dyn. Astron. 130, 22, doi 10.1007/s10569-017-9805-5.

- Ceres is classed as a dwarf planet.
- Retrograde rotators are given a northern pole with a negative rotation rate.
- The Sun's nominal effective temperature is 5772 K.
- The Sun's radius is the IAU nominal radius, 695700 km.

Used in: `src/generation/scenarios/data/physical.ts`, `src/generation/scenarios/realSystem.ts`, `src/generation/systems/convert.ts`

### IAU 1976

Lieske, Lederle, Fricke et al. (1977). Expressions for the precession quantities based upon the IAU (1976) system of astronomical constants. Astron. Astrophys. 58, 1-16.

Open access: <https://articles.adsabs.harvard.edu/pdf/1977A%26A....58....1L>

**Likely.** Repo cites only 'IAU 1976 obliquity'; this is the paper giving the IAU 1976 precession expressions. Value not checked.

- The IAU 1976 obliquity, used by Horizons, is 84381.448 arcsec = 23° 26′ 21.448″.

Used in: `src/foundation/orbital/frames.test.ts`

### IAU 2006

Hilton, Capitaine, Chapront et al. (2006). Report of the International Astronomical Union Division I Working Group on Precession and the Ecliptic. Celest. Mech. Dyn. Astron. 94, 351-367.

Record: <https://doi.org/10.1007/s10569-006-0001-2>

**Likely.** Repo cites only 'IAU 2006 obliquity'; value not checked. A correction exists (Celest. Mech. Dyn. Astron. 133, 8, 2021).

- The IAU 2006 obliquity is 84381.406 arcsec.

Used in: `src/foundation/orbital/frames.test.ts`

### IAU 2012

IAU (2012). Resolution B2 on the re-definition of the astronomical unit of length. XXVIII General Assembly.

Open access: <https://syrte.obspm.fr/IAU_resolutions/Res_IAU2012_B2.pdf> · Record: <https://syrte.obspm.fr/IAU_resolutions/IAUResol_2012_0.html>

- The astronomical unit is exactly 149,597,870.7 km (the repo's AU constant follows IAU 2012).

Used in: `docs/guides/math.md`, `src/foundation/math/units.ts`

### IAU 2015

Mamajek, Prša, Torres et al. (2015). IAU 2015 Resolution B3 on Recommended Nominal Conversion Constants for Selected Solar and Planetary Properties.

Open access: <https://arxiv.org/abs/1510.07674>

*Note:* Published in full as Prša et al. (2016), for which see the entry IAU.

- The Sun's nominal light of every wavelength at 1 AU is 1,361 W/m².

Used in: `src/model/sensing/light.ts`

### Ida 2004

Ida, S. & Lin, D.N.C. (2004). Toward a Deterministic Model of Planetary Formation. I. A Desert in the Mass and Semimajor Axis Distributions of Extrasolar Planets. ApJ 604, 388.

Open access: <https://arxiv.org/abs/astro-ph/0312144> · Record: <https://doi.org/10.1086/381724>

**Likely.** Two Ida & Lin 2004 papers exist (Paper II is ApJ 616, 567); Paper I chosen by judgment for the core growth time.

- Planetesimal core growth time M/Mdot = 1.2 x 10^5 years x (Sigma_d / 10 g cm^-2)^-1 (a/AU)^1/2 (M/M_Earth)^1/3 Mstar^-1/6 x a gas-drag factor, for 10^18 g planetesimals.

Used in: `planning/sprint-16c.md`

### IEC 61966-2-1

International Electrotechnical Commission (1999). Multimedia systems and equipment - Colour measurement and management - Part 2-1: Colour management - Default RGB colour space - sRGB. IEC 61966-2-1:1999.

Record: <https://webstore.iec.ch/en/publication/6169>

- What red, green and blue each add to a screen's light: 0.2126, 0.7152 and 0.0722. Its white is daylight's (D65, 6,504 K).

*Note:* the record was opened; the standard is sold and was not read.

Used in: `src/model/sensing/eye.ts`

### Iess 2007

Iess, L., Rappaport, N.J., Tortora, P. et al. (2007). Gravity field and interior of Rhea from Cassini data analysis. Icarus 190, 585.

Record: <https://doi.org/10.1016/j.icarus.2007.03.027>

- Rhea's interior is not fully separated.

Used in: `src/generation/systems/solarReference.ts`

### Iess 2012

Iess, L., Jacobson, R.A., Ducci, M. et al. (2012). The Tides of Titan. Science 337, 457.

Record: <https://doi.org/10.1126/science.1219631>

- Titan has an ocean under its ice.
- Interior structure of Titan from gravity data.

Used in: `src/generation/systems/solarReference.ts`

### Iess 2014

Iess, L., Stevenson, D.J., Parisi, M. et al. (2014). The Gravity Field and Interior Structure of Enceladus. Science 344, 78.

Record: <https://doi.org/10.1126/science.1250551>

- Enceladus has a rocky core (layered interior).
- Interior structure of Enceladus from gravity data.

Used in: `src/generation/systems/depositAnalogues.test.ts`, `src/generation/systems/solarReference.ts`

### Iess 2019

Iess, L., Militzer, B., Kaspi, Y. et al. (2019). Measurement and implications of Saturn’s gravity field and ring mass. Science 364, eaat2965.

Open access: <https://repository.arizona.edu/bitstreams/36060b58-72cd-41e2-ba03-b4ebbf0ae9ec/download> · Record: <https://doi.org/10.1126/science.aat2965>

*Repo caveat:* as quoted by Durisen & Estrada 2023; not verified itself; read as quoted in arXiv:2305.13578

- Saturn's rings weigh about 1.5 x 10^19 kg (0.4 Mimas masses).

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/rings.ts`

### Ikoma 2000

Ikoma, M., Nakazawa, K. & Emori, H. (2000). Formation of Giant Planets: Dependences on Core Accretion Rate and Grain Opacity. ApJ 537, 1013.

Open access: <https://iopscience.iop.org/article/10.1086/309050/pdf> · Record: <https://doi.org/10.1086/309050>

- The critical core mass depends on the accretion rate and opacity.

Used in: `planning/sprint-16c.md`

### IRIS 2018

Walth, G. L.; Wright, S. A.; Rundquist, N.-E. et al. (2018). The Infrared Imaging Spectrograph (IRIS) for TMT: advancing the data reduction system. arXiv:1808.07495.

Open access: <https://arxiv.org/abs/1808.07495>

*Note:* The paper was looked at for these figures and not read through.

- The imager of IRIS, planned for the Thirty Meter Telescope, has pixels of 0.004″ over 34″.

Used in: `src/foundation/content/telescopes.ts`

### IRIS data rates

IRIS Data Reduction System. Data rates and storage (documentation).

Open access: <https://iris-drs-assembly.readthedocs.io/en/latest/data_rates.html>

*Note:* Page opened. Its authors worked the figure out, and no detector was measured.

- The least time in which the detectors of IRIS are read is 0.72 s.

Used in: `src/foundation/content/telescopes.ts`

### Irwin 2024

Irwin, P.G.J., Dobinson, J., James, A. et al. (2024). Modelling the seasonal cycle of Uranus’s colour and magnitude, and comparison with Neptune. MNRAS 527, 11521.

Open access: <https://academic.oup.com/mnras/article-pdf/527/4/11521/55118402/stad3761.pdf> · Record: <https://doi.org/10.1093/mnras/stad3761>

*Note:* Crossref dates it 2023 (online); volume 527. A correction exists (MNRAS 528, 4701, 10.1093/mnras/stae304).

- Uranus and Neptune are both pale cyan to blue, more alike and paler than often shown.

Used in: `src/model/surface/palette.ts`

### ISO 2720

ISO (1974). ISO 2720:1974. Photography — General purpose photographic exposure meters (photoelectric type) — Guide to product specification.

Record: <https://www.iso.org/standard/7690.html>

*Note:* Paid standard. The ISO page was found by search (direct request returned 403).

- A light meter puts K N²/(t S) on a picture's middle grey, with K = 12.5 cd s/m².

Used in: `src/app/render/exposure.ts`

### Izzo Lambert algorithm

Izzo, D. (2015). Revisiting Lambert’s problem. Celest. Mech. Dyn. Astron. 121, 1.

Open access: <https://arxiv.org/abs/1403.2705> · Record: <https://doi.org/10.1007/s10569-014-9587-y>

*Note:* Crossref dates it 2014 (online).

- Lambert transfers are solved with Izzo's algorithm, including multi-revolution arcs: one arc for zero revolutions, two branches for each M >= 1.

Used in: `docs/architecture.md`, `docs/guides/orbital.md`

## J

### Jackson 2008

Jackson, B., Greenberg, R. & Barnes, R. (2008). Tidal Evolution of Close-in Extrasolar Planets. ApJ 678, 1396.

Open access: <https://arxiv.org/abs/0801.0716> · Record: <https://doi.org/10.1086/529187>

- Tidal eccentricity damping from tides raised in a planet by its star: tau_e = (4/63) Q'p (mp/M*) (a^3/(G M*))^(1/2) (a/Rp)^5; e is multiplied by exp(-age/tau_e).
- Modified tidal quality Q' is about 1e2 for solid worlds and 1e5 to 1e6 for giants; hot Jupiters are fitted with 10^6.5.

Used in: `docs/decisions.md`, `planning/sprint-15.md`, `src/generation/systems/tides.ts`

### Jackson 2012

Jackson, A.P., Davis, T.A. & Wheatley, P.J. (2012). The coronal X-ray-age relation and its implications for the evaporation of exoplanets. MNRAS 422, 2024.

Open access: <https://arxiv.org/abs/1111.0031> · Record: <https://doi.org/10.1111/j.1365-2966.2012.20657.x>

- F, G and K stars stay XUV-saturated for 10^7.8 to 10^8.3 years, with no clear trend with type (K stars get 0.2 Gyr).

Used in: `planning/sprint-15.md`, `src/generation/systems/evolution/star.ts`

### Jacobson 2014

Jacobson, S.A., Morbidelli, A., Raymond, S.N. et al. (2014). Highly siderophile elements in Earth’s mantle as a clock for the Moon-forming impact. Nature 508, 84.

Open access: <https://arxiv.org/abs/1504.01421> · Record: <https://doi.org/10.1038/nature13172>

- The Moon-forming impact came about 30 to 100 Myr after the Solar System began.

Used in: `src/generation/systems/bombardment.ts`

### James 2019

James, P.B., Smith, D.E., Byrne, P.K. et al. (2019). Deep Structure of the Lunar South Pole-Aitken Basin. Geophys. Res. Lett. 46, 5100.

Record: <https://doi.org/10.1029/2019gl082252>

- Metal thought to be an impactor's core lies under the Moon's South Pole-Aitken basin.

Used in: `src/generation/systems/evolution/deposits/rules/facts.ts`

### Jarzynski 2020

Jarzynski, M.; Olano, M. (2020). Hash Functions for GPU Rendering. Journal of Computer Graphics Techniques 9(3), 20-38.

Open access: <https://jcgt.org/published/0009/03/02/>

*Note:* Opened, and `pcg3d` on page 32 compared with the code.

- `pcg3d` turns three whole numbers into three well-mixed ones, in a few multiplications: a good default on a GPU.

Used in: `src/app/render/sensor/sensorPasses.ts`, `src/model/sensing/grain.ts`

### Jiang 2021

Jiang, Fairchild (2021). Preliminary Result on the Direct Assessment of Perceptible Simultaneous Luminance Dynamic Range. Journal of Imaging Science and Technology 65, 050401.

Record: <https://doi.org/10.2352/J.ImagingSci.Technol.2021.65.5.050401>

**Likely.** The repo gives only the authors and the year; they also gave a conference paper that year (29th Color and Imaging Conference).

- An eye used to one light tells some 3.3 factors of ten apart.

Used in: `src/model/sensing/eye.ts`

### Johnson 1979

Johnson, T.V., Cook, A.F., Sagan, C. et al. (1979). Volcanic resurfacing rates and implications for volatiles on Io. Nature 280, 746.

Record: <https://doi.org/10.1038/280746a0>

- Io is covered with about 1 cm of lava a year, and not one impact crater is known there.

Used in: `src/generation/systems/evolution/processes.ts`

### Johnson 2010

Johnson, J.A., Aller, K.M., Howard, A.W. et al. (2010). Giant Planet Occurrence in the Stellar Mass-Metallicity Plane. PASP 122, 905.

Open access: <https://arxiv.org/abs/1005.3084> · Record: <https://doi.org/10.1086/655775>

*Repo caveat:* hedged

- Giant planet occurrence is roughly proportional to stellar mass.

Used in: `planning/sprint-16c.md`

### Johnson 2015

Johnson, C.L., Phillips, R.J., Purucker, M.E. et al. (2015). Low-altitude magnetic field measurements by MESSENGER reveal Mercury’s ancient crustal field. Science 348, 892.

Record: <https://doi.org/10.1126/science.aaa8720>

- Mercury (70% iron) had a magnetic field recorded in its crust 3.7 billion years ago.

Used in: `src/generation/systems/evolution/processes.ts`

### Johnson 2016

Johnson, B.C., Collins, G.S., Minton, D.A. et al. (2016). Spherule layers, crater scaling laws, and the population of ancient terrestrial impactors. Icarus 271, 350.

Open access: <http://hdl.handle.net/10044/1/29965> · Record: <https://doi.org/10.1016/j.icarus.2016.02.023>

**Likely.** Identified from the reference list of Nesvorný et al. 2023 (arXiv:2303.17736), which also lists Johnson et al. 2016b (Science 354, 441, Orientale basin); the crater-scaling paper chosen by judgment. The Nesvorný paper meant is 2303.17736, not the 2307.15670 one the repo also cites as "Nesvorný et al. 2023".

*Repo caveat:* cited second-hand, via Nesvorný et al. 2023 sect. 4.2

- A comet of 10 km or more hitting the Moon leaves a crater of 150 km or more.

Used in: `src/generation/systems/impactRate.ts`

### Johnstone 2015

Johnstone, C.P., Güdel, M., Brott, I. et al. (2015). Stellar winds on the main-sequence. II. The evolution of rotation and winds. A&A 577, A28.

Open access: <https://www.aanda.org/articles/aa/pdf/2015/05/aa25301-14.pdf> · Record: <https://doi.org/10.1051/0004-6361/201425301>

*Repo caveat:* Every star's wind is taken as the Sun's speed; checked as right

- A star loses mass as R^2 Omega^1.33 / M^3.36.
- A star's wind, slowing with age, sets how far off a planet's magnetic field holds it; auroral ring size goes by that distance.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/aurora.ts`

### Jordan 2022

Jordan, A.P., Shusterman, M.L. & Tai Udovicic, C.J. (2022). Modeling the production of submicroscopic iron in the lunar highlands. Icarus 387, 115184.

Open access: <https://www.sciencedirect.com/science/article/am/pii/S0019103522002834> · Record: <https://doi.org/10.1016/j.icarus.2022.115184>

*Note:* Identified by a text match: it gives the 2.2 t^0.45 cm gardening depth from Morris 1978. Its subject is submicroscopic iron.

- Source for Morris (1978) lunar regolith gardening (stirring) depth: 2.2 cm x (millions of years)^0.45.

Used in: `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### JPL Horizons

NASA/JPL Solar System Dynamics. Horizons system and Horizons API.

Open access: <https://ssd-api.jpl.nasa.gov/doc/horizons.html>

- World frame: heliocentric ecliptic, mean equinox J2000, as Horizons' ecliptic frame; obliquity 84381.448 arcsec at J2000 (IAU 1976).
- Pinned Horizons state vectors (EPHEM_TYPE=VECTORS, ecliptic J2000, ICRF, km and km/s, TDB), verbatim, are test fixtures for planet barycentres (1000 BC to 2950), Earth and moons (J2000 and 2025) and asteroids; used to catch errors in units, frames and signs.
- Vectors of Vesta, Eros, Bennu, Interamnia, 2001 CP44 and Patroclus (CENTER 500@10) at their SBDB element epoch and ten Julian years later; positions match at epoch and stay plausible ten years on under two-body motion.
- Planet centres are given only over the satellite ephemerides' spans (about 1600 to 2200).
- Horizons puts the Uranian moons at inclination about 180 deg to the IAU north pole of Uranus.
- J2000 moon errors are 0.06 to 0.53 deg for bounded rows; JPL's current rows for Saturnian moons and Triton disagree with Horizons by up to 157 deg, while the archived 2020 table version agrees.

Used in: `docs/architecture.md`, `docs/decisions.md`, `docs/guides/orbital.md`, `docs/guides/scenarios.md`, `planning/notes/milestone-1-review.md`, `src/foundation/orbital/frames.test.ts`, `src/foundation/orbital/frames.ts`, `src/generation/scenarios/asteroids.test.ts`, `src/generation/scenarios/fixtures/fetch_horizons.py`, `src/generation/scenarios/fixtures/fetch_horizons_asteroids.py`, `src/generation/scenarios/fixtures/horizons.ts`, `src/generation/scenarios/fixtures/horizonsAsteroids.ts`, `src/generation/scenarios/realSystem.test.ts`, `src/generation/scenarios/realSystem.ts`

### JPL physical parameters

NASA/JPL Solar System Dynamics. Planetary Physical Parameters; Planetary Satellite Physical Parameters (https://ssd.jpl.nasa.gov/sats/phys_par/).

Open access: <https://ssd.jpl.nasa.gov/planets/phys_par.html>

- GM and mean radius of the moons; masses and radii of planets and moons; mean radius of the planets and Pluto.
- Sidereal rotation periods of the planets in days (Pluto -6.3872; Jupiter 0.41354, the Earth 0.99727).

Used in: `src/generation/scenarios/data/physical.ts`, `src/generation/scenarios/realSystem.test.ts`, `src/generation/systems/solarReference.ts`, `test/smoke/sensors-smear.mjs`

### JPL planetary elements

Standish, E.M. Keplerian Elements for Approximate Positions of the Major Planets. NASA/JPL Solar System Dynamics.

Open access: <https://ssd.jpl.nasa.gov/planets/approx_pos.html>

*Note:* Current page exists. The three web.archive.org copies the repo cites could not be checked (web.archive.org did not respond from here).

*Repo caveat:* current page no longer lists Pluto; taken from the archived earlier version; the current JPL page no longer has this table

- Mean orbital elements and per-century rates (T in Julian centuries since J2000) of the eight planets (Earth as Earth-Moon barycentre) and Pluto, J2000 ecliptic, valid 3000 BC to 3000 AD, verbatim; Tables 2a/2b are fitted to planetary system barycentres.
- Approximate errors 3000 BC to 3000 AD: RA and Dec in arcsec and distance in 1000 km per planet (e.g. Earth-Moon barycentre 40", 15", 15 thousand km), verbatim; used as test tolerances.
- Each planet is within the published error of Horizons at five epochs from 1000 BC to 2950.
- Earth is on the Earth-Moon barycentre's orbit, about 4,700 km from the true Earth.
- In JPL's table Tethys's fitted apsidal rate exceeds its mean longitude rate, giving a negative mean motion (mean anomaly rate).

Used in: `docs/architecture.md`, `docs/guides/math.md`, `docs/guides/scenarios.md`, `src/foundation/math/time.ts`, `src/foundation/orbital/propagate.ts`, `src/foundation/orbital/sample.test.ts`, `src/generation/scenarios/data/jplPlanets.ts`, `src/generation/scenarios/fixtures/fetch_horizons.py`, `src/generation/scenarios/fixtures/table2Errors.ts`, `src/generation/scenarios/realSystem.test.ts`, `src/generation/scenarios/realSystem.ts`

### JPL satellite list

NASA/JPL Solar System Dynamics. Planetary Satellite Discovery Circumstances.

Open access: <https://ssd.jpl.nasa.gov/sats/discovery.html>

**Likely.** Repo says only "JPL satellite list"; radii may instead come from https://ssd.jpl.nasa.gov/sats/phys_par/.

*Repo caveat:* irregular moons' radii rest on assumed albedos, so captured counts are approximate

- Moon counts at 5 km radius or more; 97 Jupiter moons and 274 Saturn moons known in all.

Used in: `src/generation/systems/solarReference.ts`

### JPL satellite mean elements

NASA/JPL Solar System Dynamics. Planetary Satellite Mean Elements.

Open access: <https://ssd.jpl.nasa.gov/sats/elem/>

- Mean orbital elements, periods and precession periods at epoch J2000 for the Moon, Phobos, Deimos, Galilean, major Saturnian and Uranian moons, Triton and Charon, used verbatim and as given.
- Distances are tested against Horizons at J2000 and 2025.
- JPL's table puts the Uranian moons at inclination about 0.
- JPL notes mean elements are not intended for ephemeris computation.

Used in: `docs/architecture.md`, `docs/guides/scenarios.md`, `src/generation/scenarios/data/satellites.ts`, `src/generation/scenarios/realSystem.ts`, `test/smoke/sensors-smear.mjs`

### JPL SBDB

NASA/JPL Solar System Dynamics. Small-Body Database (SBDB) API and SBDB Query API.

Open access: <https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html>

*Note:* The bare https://ssd-api.jpl.nasa.gov/sbdb.api returns 400 without parameters (endpoint exists).

*Repo caveat:* checked

- 500 real asteroids (30 in sprint 8, 500 in sprint 10): 30 curated/by number, 300 largest numbered main-belt, 150 brightest numbered near-Earth, 20 largest numbered Jupiter Trojans.
- Heliocentric ecliptic J2000 osculating elements (a, e, i, Omega, omega, M, n) with epoch, GM and diameter where given, else H; used as mean elements, propagated two-body. Mass from GM, else diameter at 2.0 g/cm3; missing diameters from H at albedo 0.14.
- Bennu's orbit uses SBDB osculating elements. Pinned values of the 30 asteroids as first fetched (2026-11-29); element epochs of six asteroids used for Horizons requests.
- Main belt (a 2.1 to 3.3 AU): 1,884 asteroids over 20 km and 22 over 200 km diameter (also stated as 22 over 100 km radius and 1,884 over 10 km radius); rms e 0.154, i 12.3 deg.
- Both belts' eccentricities and inclinations were counted in it.
- Kuiper belt: rms e 0.152 and i 15.4 deg over 1685 objects with H under 7 and a 30 to 50 AU.
- Jupiter has 555 Trojans over 20 km and one (Hektor, 225 km) over 200 km.
- Largest near-Earth asteroid Ganymed is 37.7 km across (the only one over 20 km).
- Ceres is 939.4 km in diameter. Eris is 1163 km (radius, as used in the repo) with a = 68 AU.
- The brightest lasting Neptune Trojan has H = 7.3, about 180 km.

Used in: `docs/architecture.md`, `docs/guides/scenarios.md`, `planning/notes/milestone-1-review.md`, `planning/sprint-16b.md`, `src/app/ui/panels/BodyInspector.test.tsx`, `src/app/ui/panels/BodyInspector.tsx`, `src/generation/scenarios/asteroids.test.ts`, `src/generation/scenarios/data/asteroids.ts`, `src/generation/scenarios/data/background.ts`, `src/generation/scenarios/data/belts.ts`, `src/generation/scenarios/data/fetch_sbdb.py`, `src/generation/scenarios/fixtures/fetch_horizons_asteroids.py`, `src/generation/scenarios/realSystem.ts`

## K

### Kalloniatis (Webvision)

Kalloniatis, Luu. Light and Dark Adaptation. In: Webvision: The Organization of the Retina and Visual System.

Open access: <https://www.ncbi.nlm.nih.gov/books/NBK11525/>

*Note:* The page would not open from here; the figures were matched in search results.

- After some forty minutes in the dark an eye sees as little as 1e-5 cd/m².

Used in: `src/model/sensing/eye.ts`

### Kamata 2019

Kamata, S., Nimmo, F., Sekine, Y. et al. (2019). Pluto’s ocean is capped and insulated by gas hydrates. Nature Geoscience 12, 407.

Open access: <https://tokushima-u.repo.nii.ac.jp/record/2006443/files/naturegeo_12_6_407.pdf> · Record: <https://doi.org/10.1038/s41561-019-0369-8>

- Insulating crusts of clathrate or porous ice can help keep oceans in mid-sized moons.

Used in: `planning/notes/look-16c.md`

### KamLAND 2011

KamLAND Collaboration (2011). Partial radiogenic heat model for Earth revealed by geoneutrino measurements. Nature Geoscience 4, 647.

Record: <https://doi.org/10.1038/ngeo1205>

- About 20 of Earth's 44 TW heat flow comes from long-lived radioactive isotopes (a share of 0.45).

Used in: `planning/notes/look-16c.md`, `src/generation/systems/evolution/processes.ts`

### Kargel 1992

Kargel, J.S. (1992). Ammonia-water volcanism on icy satellites: Phase relations at 1 atmosphere. Icarus 100, 556.

Record: <https://doi.org/10.1016/0019-1035(92)90118-q>

- The ammonia-water liquidus falls to a eutectic of 176 K at 32.1% ammonia.

Used in: `src/generation/systems/evolution/processes.ts`

### Karkoschka 1998

Karkoschka, E. (1998). Methane, Ammonia, and Temperature Measurements of the Jovian Planets and Titan from CCD-Spectrophotometry. Icarus 133, 134-146.

Open access: <https://pds-atmospheres.nmsu.edu/PDS/data/gbat_0001/> · Record: <https://doi.org/10.1006/icar.1998.5913>

*Note:* the paper wasn't read. Its table in NASA's Planetary Data System was fetched and averaged over our bands; no terms of use are stated in the volume's guide.

- The albedos of Jupiter, Saturn, Uranus, Neptune and Titan, and methane's absorption, from 300 to 1,050 nm.

Used in: `planning/notes/16e-bands.md`

### Kasting 1991

Kasting, J.F. (1991). CO2 condensation and the climate of early Mars. Icarus 94, 1.

Record: <https://doi.org/10.1016/0019-1035(91)90137-i>

- 1 bar of CO2 on early Mars warms the surface by about 20 to 30 K.
- Past some 8 bar, CO2 scatters more light than the heat it holds and freezes out high up; this 'maximum greenhouse' limit is a flux of 0.356 for the Sun.

Used in: `src/generation/systems/evolution/processes.ts`

### Kharecha 2005

Kharecha, P., Kasting, J. & Siefert, J. (2005). A coupled atmosphere-ecosystem model of the early Archean Earth. Geobiology 3, 53.

Record: <https://doi.org/10.1111/j.1472-4669.2005.00049.x>

- Before oxygen, methanogens made methane that warmed the young Earth under a fainter Sun.

Used in: `planning/notes/body-diversity.md`

### Khurana 1998

Khurana, K.K., Kivelson, M.G., Stevenson, D.J. et al. (1998). Induced magnetic fields as evidence for subsurface oceans in Europa and Callisto. Nature 395, 777.

Record: <https://doi.org/10.1038/27394>

*Repo caveat:* probable; not counted

- Callisto probably has a subsurface ocean under its ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/solarReference.ts`

### Kirschvink 1992

Kirschvink, J.L. (1992). Late Proterozoic low-latitude global glaciation: the snowball Earth. In The Proterozoic Biosphere, 51. Cambridge University Press.

Open access: <https://authors.library.caltech.edu/records/vaysf-cca32/files/Kirschvink_1992p51.pdf?download=1> · Record: <https://authors.library.caltech.edu/records/vaysf-cca32>

*Note:* Chapter section, pp. 51-52.

- Earth froze over (snowball) at least twice, 720 to 635 million years ago and about 2.4 billion years ago.

Used in: `planning/notes/body-diversity.md`

### Kiseleva 1998

Kiseleva, L.G., Eggleton, P.P. & Mikkola, S. (1998). Tidal friction in triple stars. MNRAS 300, 292.

Open access: <https://academic.oup.com/mnras/article-pdf/300/1/292/3920716/300-1-292.pdf> · Record: <https://doi.org/10.1046/j.1365-8711.1998.01903.x>

- Kozai timescale: (2/3π)(P_b²/P_p)(M_tot/m_c)(1 - e_b²)^(3/2).

Used in: `src/generation/systems/companion.ts`

### Kite 2009

Kite, E.S., Manga, M. & Gaidos, E. (2009). Geodynamics and rate of volcanism on massive Earth-like planets. ApJ 700, 1732.

Open access: <https://arxiv.org/abs/0809.2305> · Record: <https://doi.org/10.1088/0004-637x/700/2/1732>

- Pressure from a deep ocean suppresses melting and outgassing.

Used in: `planning/notes/body-diversity.md`

### Kivelson 1996

Kivelson, M.G., Khurana, K.K., Russell, C.T. et al. (1996). Discovery of Ganymede’s magnetic field by the Galileo spacecraft. Nature 384, 537.

Record: <https://doi.org/10.1038/384537a0>

- Ganymede has a magnetic field.

Used in: `planning/notes/body-diversity.md`

### Kivelson 2000

Kivelson, M.G., Khurana, K.K., Russell, C.T. et al. (2000). Galileo Magnetometer Measurements: A Stronger Case for a Subsurface Ocean at Europa. Science 289, 1340.

Record: <https://doi.org/10.1126/science.289.5483.1340>

- Europa has an ocean under its ice.

Used in: `src/generation/systems/solarReference.ts`

### Kivelson 2002

Kivelson, Khurana, Volwerk (2002). The Permanent and Inductive Magnetic Moments of Ganymede. Icarus 157, 507-522.

Open access: <https://ntrs.nasa.gov/api/citations/20020044825/downloads/20020044825.pdf> · Record: <https://doi.org/10.1006/icar.2002.6834>

- Ganymede's own field on its magnetic equator is 719 nT.

Used in: `src/generation/systems/analogues.test.ts`

### Kleine 2009

Kleine, T., Touboul, M., Bourdon, B. et al. (2009). Hf-W chronology of the accretion and early evolution of asteroids and terrestrial planets. Geochim. Cosmochim. Acta 73, 5150.

Open access: <https://doi.org/10.7892/boris.38571> · Record: <https://doi.org/10.1016/j.gca.2008.11.047>

- The Moon-forming impact came about 30 to 100 Myr after the Solar System began.

Used in: `src/generation/systems/bombardment.ts`

### Klinger 1980

Klinger, J. (1980). Influence of a Phase Transition of Ice on the Heat and Mass Balance of Comets. Science 209, 271.

Record: <https://doi.org/10.1126/science.209.4453.271>

- Ice's thermal conductivity is inversely proportional to its temperature.

Used in: `src/generation/systems/evolution/processes.ts`

### Knauth 1998

Knauth (1998). Salinity history of the Earth's early ocean. Nature 395, 554-555.

Record: <https://doi.org/10.1038/26879>

- The Earth's oldest seas may have been up to twice as salty as today's.

Used in: `src/generation/systems/evolution/salt.ts`

### Knoll 2003

Knoll, A.H. (2003). Life on a Young Planet: The First Three Billion Years of Evolution on Earth. Princeton University Press.

Record: <https://doi.org/10.1515/9781400866045>

*Note:* The DOI is a later e-book edition (Crossref date 2015) of the 2003 book.

- Source on the history of early life and extinctions.

Used in: `planning/notes/body-diversity.md`

### Knutsen 2025

Knutsen, E.W., McConnochie, T.H., Lemmon, M. et al. (2025). Detection of visible-wavelength aurora on Mars. Science Advances 11, eads1563.

Open access: <https://www.science.org/doi/pdf/10.1126/sciadv.ads1563?download=true> · Record: <https://doi.org/10.1126/sciadv.ads1563>

- The oxygen green line from broken-up carbon dioxide was seen in Mars's aurora (2024, 0.1 kilorayleighs).

Used in: `src/model/surface/aurora.ts`

### Knutson 2007

Knutson, H.A., Charbonneau, D., Allen, L.E. et al. (2007). A map of the day-night contrast of the extrasolar planet HD 189733b. Nature 447, 183.

Open access: <https://arxiv.org/abs/0705.0993> · Record: <https://doi.org/10.1038/nature05782>

- The hottest gas of a hot giant was seen blown some 30° east of the point under its star.

Used in: `src/model/surface/kinds/giant.ts`

### Kok 2017

Kok, J.F., Ridley, D.A., Zhou, Q. et al. (2017). Smaller desert dust cooling effect estimated from analysis of dust size and abundance. Nature Geoscience 10, 274.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC7398272/pdf/nihms-948321.pdf> · Record: <https://doi.org/10.1038/ngeo2912>

**Likely.** Repo gives only "Kok (et al.) 2017"; chosen by judgment as the paper quoting Ridley et al. 2016 dust optical depth.

- Quotes Ridley et al. 2016's airborne dust: global dust optical depth 0.030 +/- 0.010.

Used in: `planning/sprint-16d.md`, `src/model/surface/dust.ts`

### Kokubo 2000

Kokubo, E. & Ida, S. (2000). Formation of Protoplanets from Planetesimals in the Solar Nebula. Icarus 143, 15.

Record: <https://doi.org/10.1006/icar.1999.6237>

*Note:* Crossref lists only Kokubo as author; title, volume and page match.

- Core isolation at 1 AU takes 0.1 to 1 Myr.

Used in: `planning/sprint-16c.md`

### Kokubo 2002

Kokubo, E. & Ida, S. (2002). Formation of Protoplanet Systems and Diversity of Planetary Systems. ApJ 581, 666.

Open access: <https://iopscience.iop.org/article/10.1086/344105/pdf> · Record: <https://doi.org/10.1086/344105>

- Basis of Ida and Lin 2004's planetesimal core growth time.

Used in: `planning/sprint-16c.md`

### Kokubo 2007

Kokubo, E. & Ida, S. (2007). Formation of Terrestrial Planets from Protoplanets. II. Statistics of Planetary Spin. ApJ 671, 2082.

Open access: <https://iopscience.iop.org/article/10.1086/522364/pdf> · Record: <https://doi.org/10.1086/522364>

- The last giant impact sets a planet's spin.

Used in: `src/generation/systems/giantImpacts.ts`

### Kopp 2005

Kopp, R.E., Kirschvink, J.L., Hilburn, I.A. et al. (2005). The Paleoproterozoic snowball Earth: A climate disaster triggered by the evolution of oxygenic photosynthesis. PNAS 102, 11131.

Open access: <https://europepmc.org/articles/PMC1183582> · Record: <https://doi.org/10.1073/pnas.0504878102>

- Earth has had two or three snowball freezes in 4.5 Gyr (with Hoffman et al. 1998).
- Dating source for snowball episodes (with their rate of 0.5 per Gyr and duration of 10 to 60 Myr).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`

### Kopparapu 2013

Kopparapu, R.K., Ramirez, R., Kasting, J.F. et al. (2013). Habitable zones around main-sequence stars: new estimates. ApJ 765, 131.

Open access: <https://arxiv.org/abs/1301.6674> · Record: <https://doi.org/10.1088/0004-637x/765/2/131>

*Note:* An erratum exists (ApJ 770, 82).

- The earlier runaway greenhouse threshold for a 1 Earth mass planet was 1.0512 times Earth's flux.

Used in: `planning/sprint-15.md`

### Kopparapu 2014

Kopparapu, R.K., Ramirez, R.M., SchottelKotte, J. et al. (2014). Habitable zones around main-sequence stars: dependence on planetary mass. ApJ Letters 787, L29.

Open access: <https://arxiv.org/abs/1404.5292> · Record: <https://doi.org/10.1088/2041-8205/787/2/l29>

- Early-Mars outer habitable-zone limit: stellar flux 0.32 (Earth = 1) for the Sun, same for every planet mass; less for a red dwarf. Below it no atmosphere (thick CO2) keeps ground above freezing (a stricter limit is 0.356). It was the light Mars had when its rivers ran 3.8 Gyr ago.
- Runaway greenhouse flux: 0.99, 1.107 and 1.188 times Earth's for planets of 0.1, 1 and 5 Earth masses, with a fit in stellar temperature.
- Habitable-zone limits shift with stellar effective temperature by a fit in T_eff - 5780 K, valid from 2600 to 7200 K.

Used in: `docs/decisions.md`, `docs/guides/generator.md`, `planning/sprint-15.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`

### Kozai 1962

Kozai, Y. (1962). Secular perturbations of asteroids with high inclination and eccentricity. AJ 67, 591.

Record: <https://doi.org/10.1086/108790>

- A companion inclined 39.2 to 140.8 degrees drives cycles in which an orbit's eccentricity and inclination are exchanged, sqrt(1-e^2) cos i being kept.

Used in: `planning/sprint-16b.md`

### Kratter 2016

Kratter, K. & Lodato, G. (2016). Gravitational Instabilities in Circumstellar Disks. ARA&A 54, 271.

Open access: <https://arxiv.org/abs/1603.01280> · Record: <https://doi.org/10.1146/annurev-astro-081915-023307>

- A disk above about 10% of its star's mass is self-gravitating and fragments or spreads.
- A disk becomes self-gravitating at about 0.1 of the star's mass, used as the disk-mass ceiling.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Krawczyk 2007

Krawczyk, G. (2007). Perception-inspired tone mapping. Doctoral thesis, Saarland University, Saarbrücken.

Open access: <https://people.mpi-inf.mpg.de/alumni/d4/2014/krawczyk/phd/krawczyk07phd_final.pdf>

- How bright the light an eye is used to is to be shown on a screen, by that light Y in cd/m²: 1.03 - 2/(2 + log10(Y + 1)) (eq. 4.11), fitted by judgement to views from night to day.

*Note:* opened, and section 4.3 with the equation read.

Used in: `src/model/sensing/eye.ts`

### Krenn 2021

Krenn, A.F., Fossati, L., Kubyshkina, D. et al. (2021). A critical assessment of the applicability of the energy-limited approximation for estimating exoplanetary mass-loss rates. A&A 650, A94.

Open access: <https://arxiv.org/abs/2105.05858> · Record: <https://doi.org/10.1051/0004-6361/202140437>

- XUV is absorbed at a pressure of about 1 nanobar.

Used in: `src/generation/systems/evolution/processes.ts`

### Kruijer 2017

Kruijer, T.S., Burkhardt, C., Budde, G. et al. (2017). Age of Jupiter inferred from the distinct genetics and formation times of meteorites. PNAS 114, 6712.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC5495263/pdf/pnas.201704461.pdf> · Record: <https://doi.org/10.1073/pnas.1704461114>

- Those parent bodies formed within about 1 Myr.

Used in: `src/generation/systems/smallBodies.ts`

### Kunkel 2010

Kunkel, Reinhard (2010). A reassessment of the simultaneous dynamic range of the human visual system. Proceedings of the 7th Symposium on Applied Perception in Graphics and Visualization (APGV), 17-24.

Open access: <https://dl.acm.org/doi/pdf/10.1145/1836248.1836251> · Record: <https://doi.org/10.1145/1836248.1836251>

- An eye used to one light tells some 3.7 factors of ten apart.

Used in: `src/model/sensing/eye.ts`

## L

### Lainey 2009

Lainey, V., Arlot, J.-E., Karatekin, Ö. et al. (2009). Strong tidal dissipation in Io and Jupiter from astrometric observations. Nature 459, 957.

Record: <https://doi.org/10.1038/nature08108>

- Io's tidal heat has been measured.

Used in: `planning/notes/body-diversity.md`

### Lainey 2024

Lainey, V., Rambaux, N., Tobie, G. et al. (2024). A recently formed ocean inside Saturn’s moon Mimas. Nature 626, 280.

Open access: <https://doi.org/10.1038/s41586-023-06975-9>

*Repo caveat:* probable; not counted

- Mimas probably has a subsurface ocean under its ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/solarReference.ts`

### Lamb 1981

Lamb (1981). The involvement of rod photoreceptors in dark adaptation. Vision Research 21, 1773-1782.

Record: <https://doi.org/10.1016/0042-6989(81)90211-x>

**Likely.** The repo gives only the author and the year.

- An eye's sight of the dark comes back in a straight line in factors of ten over time.

Used in: `src/model/sensing/eye.ts`

### Lambrechts 2014

Lambrechts, M. & Johansen, A. (2014). Forming the cores of giant planets from the radial pebble flux in protoplanetary discs. A&A 572, A107.

Open access: <https://arxiv.org/abs/1408.6094> · Record: <https://doi.org/10.1051/0004-6361/201424343>

- A core catches a few to about 10% of the pebble flux drifting past it.
- Their pebble accretion rate was tried for core growth.

Used in: `planning/sprint-16c.md`, `src/generation/systems/cores.ts`

### Lambrechts et al. 2014

Lambrechts, M., Johansen, A. & Morbidelli, A. (2014). Separating gas-giant and ice-giant planets by halting pebble accretion. A&A 572, A35.

Open access: <https://arxiv.org/abs/1408.6087> · Record: <https://doi.org/10.1051/0004-6361/201423814>

- The pebble isolation mass is about 20 Earth masses x (h/0.05)^3 x stellar mass.

Used in: `planning/sprint-16c.md`

### Laplace SOI formula

Laplace's sphere-of-influence formula (classical result).

**Not a single source.** General formula; no particular work cited.

- Laplace's SOI formula fails for bodies of like mass (for equal masses it reaches the main star), so a non-root star's SOI is capped at its Hill radius at periapsis.

Used in: `docs/architecture.md`

### Laskar 1993

Laskar, J. & Robutel, P. (1993). The chaotic obliquity of the planets. Nature 361, 608.

Open access: <https://hal.science/hal-04893810v1/file/S045.pdf> · Record: <https://doi.org/10.1038/361608a0>

*Note:* The repo also cites the companion paper: Laskar, J., Joutel, F. & Robutel, P. (1993). Stabilization of the Earth’s obliquity by the Moon. Nature 361, 615 (10.1038/361615a0); it exists, no OA link found.

*Repo caveat:* they give no share; 0.3 is the plan's

- A planet's tilt is chaotic if it resonates with its precession; Mars's swings between 0 and about 60 degrees over millions of years.
- Any of the four rocky planets could have had a chaotic tilt; Mars's still is, and Earth's would be without the Moon.
- Earth's tilt is held steady by the Moon.
- Planets without a large moon can have chaotic tilts.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/giantImpacts.ts`

### Laskar 2004

Laskar, J., Correia, A.C.M., Gastineau, M. et al. (2004). Long term evolution and chaotic diffusion of the insolation quantities of Mars. Icarus 170, 343.

Open access: <https://hal.science/hal-00000860v1/file/Ma_2004.laskar_prep.pdf> · Record: <https://doi.org/10.1016/j.icarus.2004.04.005>

- Source on the history of Mars's axial tilt.

Used in: `planning/notes/body-diversity.md`

### Lawler 2018

Lawler, S.M., Shankman, C., Kavelaars, J.J. et al. (2018). OSSOS. VIII. The Transition between Two Size Distribution Slopes in the Scattering Disk. AJ 155, 197.

Open access: <https://arxiv.org/abs/1803.07521> · Record: <https://doi.org/10.3847/1538-3881/aab8ff>

- 90000 scattered bodies over 100 km in diameter, a twentieth of them over 200 km.

Used in: `src/generation/scenarios/data/background.ts`

### Lay 2008

Lay, Hernlund, Buffett (2008). Core-mantle boundary heat flow. Nature Geoscience 1, 25-32.

Record: <https://doi.org/10.1038/ngeo.2007.44>

- 5 to 15 TW come out of the Earth's core (the game takes 12).

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### LCO 1-meter specifications

Las Cumbres Observatory. 1-meter Specifications.

Open access: <https://lco.global/observatory/telescopes/1m0/1m-spec/>

*Note:* Page opened, and this seen on it. It gives no focal ratio.

- The mirrors of its 1 m telescopes are of aluminium under quartz.

Used in: `src/foundation/content/telescopes.ts`

### LCO shutter tuning

Las Cumbres Observatory. Shutter tuning (news).

Open access: <https://lco.global/news/shutter-tuning/>

*Note:* Page opened. It gives no shortest exposure: that the disc's time is one is the game's assumption.

- The disc of a Sinistro camera's shutter takes some 130 ms to move.

Used in: `src/foundation/content/telescopes.ts`

### LCO Sinistro

Las Cumbres Observatory. Sinistro.

Open access: <https://lco.global/observatory/instruments/sinistro/>

*Note:* Page opened. It gives the field as 26.5′ square; 26.6′, as the game has, is from Brown 2013.

- The Sinistro camera has 15 µm pixels of 0.389″, which makes its telescope f/7.95 (worked out for the game).
- From one whole frame to the next take 28.0 s, reading it out included.

Used in: `src/foundation/content/telescopes.ts`

### LCROSS

Colaprete, A., Schultz, P., Heldmann, J. et al. (2010). Detection of Water in the LCROSS Ejecta Plume. Science 330, 463.

Record: <https://doi.org/10.1126/science.1186986>

**Likely.** Repo cites the LCROSS mission, not a paper; this is the water-detection paper, chosen by judgment.

- Water ice is 5.6% of the regolith found in a cold lunar polar crater.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`

### Lebrun 2013

Lebrun, Massol, Chassefière et al. (2013). Thermal evolution of an early magma ocean in interaction with the atmosphere. Journal of Geophysical Research: Planets 118, 1155-1176.

Open access: <https://hal.science/hal-00799240v1/document> · Record: <https://doi.org/10.1002/jgre.20068>

- Water can rain out 0.1 to 10 million years after a world was molten.

Used in: `src/generation/systems/evolution/onceMolten.ts`

### Lehmann 2014

Lehmann, B. (2014). Economic geology of rare-earth elements in 2014: a global perspective. European Geologist 37, 21.

Open access: <https://opac.geologie.ac.at/ais312/dokumente/EGJ_37_lr.pdf>

*Note:* The link is to the whole journal issue; the article starts at p. 21.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Rich carbonatite rare-earth ores hold about 4% to 8% rare earths.

Used in: `planning/notes/deposit-rules.md`

### Li 2003

Li, L. & Mustard, J.F. (2003). Highland contamination in lunar mare soils: Improved mapping with multiple end-member spectral mixture analysis (MESMA). J. Geophys. Res. Planets 108, 2002JE001917.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2002JE001917> · Record: <https://doi.org/10.1029/2002je001917>

*Repo caveat:* By abstract; a round figure; a round figure; by its abstract

- Impacts have thrown 5 to 40% highland material over the lunar Sea of Fertility and 20 to 80% over the Sea of Nectar.
- Impacts strew paler highland ground over airless lunar maria: about a fifth in 3.3 billion years.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/lavaWear.ts`

### Li 2011

Li, L.; Nixon, C. A.; Achterberg, R. K.; Smith, M. A. et al. (2011). The global energy balance of Titan. Geophysical Research Letters 38.

Record: <https://doi.org/10.1029/2011gl050053>

*Note:* only the abstract was read.

- Titan gives off 2.84 × 10¹⁴ W, from which we work out an effective temperature of 88 K for a body of its radius with its high air.

Used in: `src/model/sensing/warmth.ts`

### Li 2018

Li, Jiang, West et al. (2018). Less absorbed solar energy and more internal heat for Jupiter. Nature Communications 9, 3709.

Open access: <https://www.nature.com/articles/s41467-018-06107-2.pdf> · Record: <https://doi.org/10.1038/s41467-018-06107-2>

- Jupiter gives off 7.485 W/m² of its own heat.
- The same figure is where the heat of giants without measurements is scaled from.

Used in: `src/generation/systems/evolution/fieldStrength.ts`, `src/model/sensing/warmth.ts`

### Lidov 1962

Lidov, M.L. (1962). The evolution of orbits of artificial satellites of planets under the action of gravitational perturbations of external bodies. Planet. Space Sci. 9, 719.

Record: <https://doi.org/10.1016/0032-0633(62)90129-0>

- A companion inclined 39.2 to 140.8 degrees drives cycles in which an orbit's eccentricity and inclination are exchanged, sqrt(1-e^2) cos i being kept.

Used in: `planning/sprint-16b.md`

### Lin 2019

Lin, H.W., Gerdes, D.W., Hamilton, S.J. et al. (2019). Evidence for color dichotomy in the primordial Neptunian Trojan population. Icarus 321, 426.

Open access: <https://arxiv.org/abs/1806.09696> · Record: <https://doi.org/10.1016/j.icarus.2018.12.006>

*Note:* Found through Nesvorný et al. 2020. The preprint is from 2018.

*Repo caveat:* cited second-hand, via Nesvorný et al. 2020

- Basis for the count of about 100 Neptune Trojans over 100 km.

Used in: `src/generation/scenarios/data/background.ts`

### Lin 2021

Lin, H.W., Chen, Y.-T., Volk, K. et al. (2021). OSSOS: The eccentricity and inclination distributions of the stable neptunian Trojans. Icarus 361, 114391.

Open access: <https://arxiv.org/abs/2006.10674> · Record: <https://doi.org/10.1016/j.icarus.2021.114391>

- Neptune has 2.4 times Jupiter's number of Trojans over 100 km, about 60.

Used in: `src/generation/scenarios/data/background.ts`

### Lineweaver 2010

Lineweaver, C.H. & Norman, M. (2010). The Potato Radius: a Lower Minimum Size for Dwarf Planets. arXiv:1004.1091.

Open access: <https://arxiv.org/abs/1004.1091>

*Note:* Search results say it appeared in the proceedings of the 9th Australian Space Science Conference.

- Bodies are round under their own weight from about 200 km radius for ice and 300 km for rock (mean densities 1000 and 2500 kg/m^3), sooner the denser.
- By eq. 8, the largest ratio h of longest axis to mean radius follows h(2 + h) proportional to strength / (density x radius)^2.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/system/shape.ts`

### Lithwick 2012

Lithwick, Y. & Wu, Y. (2012). Resonant repulsion of Kepler planet pairs. ApJ Letters 756, L11.

Open access: <https://arxiv.org/abs/1204.2555> · Record: <https://doi.org/10.1088/2041-8205/756/1/l11>

- Kepler's planet pairs end slightly wide of exact period ratios.
- Tides or the disk push a resonant pair that loses eccentricity apart.

Used in: `planning/sprint-16c.md`, `src/generation/systems/migration.ts`

### Liu 2022

Liu, Q.; Abraham, R.; Gilhuly, C. et al. (2022). A Method to Characterize the Wide-angle Point-Spread Function of Astronomical Images. The Astrophysical Journal 925, 219.

Open access: <https://arxiv.org/abs/2110.11598> · Record: <https://doi.org/10.3847/1538-4357/ac32c6>

*Note:* Opened for its fitted powers, 3.62, 2.90 and 1.89 from 5, 54 and 126″ out. Used only to compare with.

- A telescope of camera lenses on the ground, with the air's own scatter, spreads light far out by about as much as Cassini's wide-angle camera: a fifth to one and a half times it between 0.06 and 0.3°, by our sum.

Used in: `src/foundation/content/telescopes.ts`

### Lodders 2003

Lodders, K. (2003). Solar System Abundances and Condensation Temperatures of the Elements. ApJ 591, 1220.

Open access: <https://iopscience.iop.org/article/10.1086/375492/pdf> · Record: <https://doi.org/10.1086/375492>

- Icy bodies' chondritic rock kept the potassium Earth's mantle lost, giving about 15% more radiogenic heat per kg.

Used in: `src/generation/systems/evolution/processes.ts`

### Lodders 2023

Lodders, Fegley (2023). Solar System abundances and condensation temperatures of the halogens fluorine, chlorine, bromine, and iodine. Geochemistry 83, 125957.

Open access: <https://arxiv.org/abs/2301.03674> · Record: <https://doi.org/10.1016/j.chemer.2023.125957>

- CI meteorites hold 717 ± 110 parts per million of chlorine and CM ones 310 to 470.

Used in: `src/generation/systems/evolution/salt.ts`

### Lommel-Seeliger law

Lommel-Seeliger photometric law (classical).

**Not a single source.** General law; no particular work cited.

- On dark dusty ground reflectance follows Lommel-Seeliger, so a full disc is flat to its edge as the Moon's is.

Used in: `docs/guides/render.md`

### Lopez 2013

Lopez, E.D. & Fortney, J.J. (2013). The role of core mass in controlling evaporation: the Kepler radius distribution and the Kepler-36 density dichotomy. ApJ 776, 2.

Open access: <https://arxiv.org/abs/1305.0269> · Record: <https://doi.org/10.1088/0004-637x/776/1/2>

- Energy-limited escape efficiency of hydrogen envelopes (with Owen & Wu 2017).

Used in: `src/generation/systems/evolution/processes.ts`

### Lopez 2014

Lopez, E.D. & Fortney, J.J. (2014). Understanding the mass-radius relation for sub-Neptunes: radius as a proxy for composition. ApJ 792, 1.

Open access: <https://arxiv.org/abs/1311.0329> · Record: <https://doi.org/10.1088/0004-637x/792/1/1>

*Repo caveat:* constants were from memory in the plan; equation 3 later checked against arXiv:1311.0329

- H/He envelope thickness added to the core radius: R_env = 2.06 R_Earth (M/M_Earth)^-0.21 (f_env/5%)^0.59 (F/F_Earth)^0.044 (age/5 Gyr)^-0.11 (eq. 3, solar metallicity; printed -0.18 is for enhanced opacity).
- R_env is measured from core to radiative-convective boundary (~100 bar); eq. 2 adds the radiative atmosphere of ln(P/P') scale heights at equilibrium temperature.
- The radiative atmosphere is added down to 1 bar (ln 100, about 4.6 scale heights); they take the transit radius at 20 mbar (about 9 scale heights above); the fit holds after 100 Myr.
- Used for radii of sub-Neptunes with thin hydrogen envelopes (depends on stellar flux and age).

Used in: `docs/architecture.md`, `planning/sprint-15.md`, `src/generation/systems/evolution/processes.ts`, `src/generation/systems/physical.test.ts`, `src/generation/systems/physical.ts`

### Lorenz 1997

Lorenz, R.D., Lunine, J.I. & McKay, C.P. (1997). Titan under a red giant sun: A new kind of “habitable” moon. Geophys. Res. Lett. 24, 2905.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/97GL52843> · Record: <https://doi.org/10.1029/97gl52843>

- Ganymede or Titan could thaw under a red giant.

Used in: `planning/sprint-16b.md`

### Lourenço 2016

Lourenço, D.L., Rozel, A. & Tackley, P.J. (2016). Melting-induced crustal production helps plate tectonics on Earth-like planets. Earth Planet. Sci. Lett. 439, 18.

Open access: <https://www.sciencedirect.com/science/article/pii/S0012821X16000467/pdf> · Record: <https://doi.org/10.1016/j.epsl.2016.01.024>

**Likely.** Repo gives only author and year; the one fitting 2016 record found.

- An overturn outgasses about 0.57 bar x g of CO2 (2 km of lava carrying about 0.1% of its weight in CO2).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`

### Love 1993

Love, Brownlee (1993). A Direct Measurement of the Terrestrial Mass Accretion Rate of Cosmic Dust. Science 262, 550-553.

Record: <https://doi.org/10.1126/science.262.5133.550>

*Repo caveat:* The span is judged

- Most of the mass of infalling small meteoroids is in grains near 0.2 mm.
- Source for what meteoroids fall; loose ground fades out from 0.05 to 5 kg/m2 of air.

Used in: `docs/guides/world-rendering.md`, `src/app/render/bodyLight.ts`

### Lovelock 1974

Lovelock, Margulis (1974). Atmospheric homeostasis by and for the biosphere: the gaia hypothesis. Tellus 26, 2-10.

Record: <https://doi.org/10.1111/j.2153-3490.1974.tb01946.x>

- Gaia: life shapes air and climate.

Used in: `planning/notes/body-diversity.md`

### Lucey 2000

Lucey, P. G.; Blewett, D. T.; Jolliff, B. L. (2000). Lunar iron and titanium abundance algorithms based on final processing of Clementine ultraviolet-visible images. Journal of Geophysical Research: Planets 105, 20297-20305.

Record: <https://doi.org/10.1029/1999JE001117>

*Note:* not read: from search extracts of it and of later work.

- Titanium in the Moon's lavas is mapped from its light at 415 and 750 nm.

Used in: `planning/notes/16e-bands.md`

### Luger & Barnes 2015

Luger, Barnes (2015). Extreme Water Loss and Abiotic O2 Buildup on Planets Throughout the Habitable Zones of M Dwarfs. Astrobiology 15, 119-143.

Open access: <https://arxiv.org/abs/1411.7412> · Record: <https://doi.org/10.1089/ast.2014.1231>

- Fast-escaping hydrogen drags oxygen with it.
- Binary diffusion coefficient b = 4.8 x 10^19 T^0.75 /m/s.
- Diffusion-limited hydrogen escape uses a thermosphere base temperature of 400 K.
- Under strong XUV, diffusion limits hydrogen escape to some 20 Earth oceans per Gyr; the excess drags off whole water (oxygen and all), removing a ninth of what hydrogen alone would.
- When a fraction eta of oxygen escapes, eta = (X - 1)/(X + 8) for X times the XUV diffusion can use; water lost is 9/(1 + 8 eta) times the hydrogen-equivalent gas.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`

### Luger et al. 2015

Luger, Barnes, Lopez et al. (2015). Habitable Evaporated Cores: Transforming Mini-Neptunes into Super-Earths in the Habitable Zones of M Dwarfs. Astrobiology 15, 57-88.

Open access: <https://arxiv.org/abs/1501.06572> · Record: <https://doi.org/10.1089/ast.2014.1215>

*Repo caveat:* a different paper from Luger & Barnes 2015 under the same key

- Energy-limited escape goes as the cube of the radius at which XUV is absorbed.

Used in: `src/generation/systems/evolution/processes.ts`

### Lunar highland soil (govdocs1 457989)

McKay, Williams. A Geologic Assessment of Potential Lunar Ores. (NASA paper; govdocs1 document 457989.)

Open access: <https://corpora.tika.apache.org/base/docs/govdocs1/457/457989.html>

*Note:* Repo cites only the corpus document number. Title and authors from search results (the page itself could not be fetched here); NTRS record https://ntrs.nasa.gov/citations/19790024068 appears to be the same paper (Space Resources and Space Settlements).

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Lunar highland soils are 17 to 29% aluminium oxide, which is 9 to 15% aluminium.

Used in: `planning/notes/deposit-rules.md`

### Lyons 2014

Lyons, Reinhard, Planavsky (2014). The rise of oxygen in Earth's early ocean and atmosphere. Nature 506, 307-315.

Record: <https://doi.org/10.1038/nature13068>

- Source on how oxygen rose on Earth.

Used in: `planning/notes/body-diversity.md`

## M

### Madhusudhan 2012

Madhusudhan, Burrows (2012). Analytic Models for Albedos, Phase Curves, and Polarization of Reflected Light from Exoplanets. The Astrophysical Journal 747, 25.

Open access: <https://arxiv.org/abs/1112.4476> · Record: <https://doi.org/10.1088/0004-637x/747/1/25>

*Note:* The repo cites only the arXiv number.

- A matt (Lambert) ball's light at a phase α is (sin α + (π − α) cos α) / π of that when full, which is two thirds of its reflectance.

Used in: `src/model/sensing/light.ts`

### Maier 2011

Maier, Groves (2011). Temporal and spatial controls on the formation of magmatic PGE and Ni-Cu deposits. Mineralium Deposita 46, 841-857.

Record: <https://doi.org/10.1007/s00126-011-0339-6>

- Earth's three giant platinum intrusions formed 1.9 (Stillwater, 2.71 Gyr ago) to 2.5 Gyr (Bushveld, 2.06 Gyr ago) after Earth formed, into the first old continents.

Used in: `src/generation/systems/evolution/deposits/rules/history.ts`

### Malhotra 1991

Malhotra (1991). Tidal origin of the Laplace resonance and the resurfacing of Ganymede. Icarus 94, 399-412.

Record: <https://doi.org/10.1016/0019-1035(91)90237-n>

- Tidal migration captures moons into a resonant chain.

Used in: `planning/notes/body-diversity.md`

### Mallama 2017

Mallama, Krobusek, Pavlov (2017). Comprehensive wide-band magnitudes and albedos for the planets, with applications to exo-planets and Planet Nine. Icarus 282, 19-33.

Open access: <https://arxiv.org/abs/1609.05048> · Record: <https://doi.org/10.1016/j.icarus.2016.09.023>

*Repo caveat:* read for those figures only

- Mercury's geometric albedos in U, B, V, RC and IC are 0.087, 0.105, 0.142, 0.158 and 0.180.

Used in: `src/model/surface/paint.ts`

### Mamajek 2008

Mamajek, Hillenbrand (2008). Improved Age Estimation for Solar-Type Dwarfs Using Activity-Rotation Diagnostics. Astrophys. J. 687, 1264-1293.

Open access: <https://arxiv.org/abs/0807.1686> · Record: <https://doi.org/10.1086/591785>

*Repo caveat:* checked as right

- Stars' rotation slows with age as t^−0.566.
- The plan states no fact from it; it only lists it among the cited sources.

Used in: `planning/sprint-16d.md`, `src/model/surface/aurora.ts`

### Mamajek 2009

Mamajek (2009). Initial Conditions of Planet Formation: Lifetimes of Primordial Disks. AIP Conf. Proc. 1158, 3-10.

Open access: <https://arxiv.org/abs/0906.5011> · Record: <https://doi.org/10.1063/1.3215910>

- The fraction or share of young stars with a disk falls by e every 2 to 3 Myr (2.5 Myr used): share left at time t = exp(-t / 2.5 Myr).

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.test.ts`, `src/generation/systems/disk.ts`

### Manara 2018

Manara, Morbidelli, Guillot (2018). Why do protoplanetary disks appear not massive enough to form the known exoplanet population? Astron. Astrophys. 618, L3.

Open access: <https://arxiv.org/abs/1809.07374> · Record: <https://doi.org/10.1051/0004-6361/201834076>

- Exoplanet systems (planets found round stars) hold more solids than Class II disks seem to (the mass budget problem).

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Manasseh 2013

Manasseh, de Balthasar, Sanguinetti et al. (2013). Retinal and post-retinal contributions to the quantum efficiency of the human eye revealed by electrical neuroimaging. Frontiers in Psychology 4, 845.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC3831599/> · Record: <https://doi.org/10.3389/fpsyg.2013.00845>

*Note:* The repo cites only the PMC number.

- Gives the 0.03 to 0.06 of Baylor 1979 for the share of photons that an eye uses.

Used in: `src/foundation/content/telescopes.ts`

### Marchi 2013

Marchi, Chapman, Fassett et al. (2013). Global resurfacing of Mercury 4.0-4.1 billion years ago by heavy bombardment and volcanism. Nature 499, 59-61.

Record: <https://doi.org/10.1038/nature12280>

**Likely.** Repo gives only 'Marchi et al. 2013'; chosen by subject (Mercury's oldest surface).

- Mercury's oldest ground starts later than Mars's 4.27 to 4.4 Gyr, for reasons not agreed on.

Used in: `src/generation/systems/impactRate.ts`

### Marinova 2008

Marinova, Aharonson, Asphaug (2008). Mega-impact formation of the Mars hemispheric dichotomy. Nature 453, 1216-1219.

Record: <https://doi.org/10.1038/nature07070>

- A giant impact can make Mars's two hemispheres (Borealis basin).
- Giant impacts can leave a planet two-faced (values used: impactor share at most 0.053, chance 0.5).
- Impactors of 1600 to 2700 km could have made Mars's northern lowlands.
- Impacts at 30 to 60 degrees make such a crust asymmetry; head-on melts too much, grazing too little.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/giantImpacts.ts`

### Marsset 2022

Marsset, DeMeo, Burt et al. (2022). The Debiased Compositional Distribution of MITHNEOS: Global Match between the Near-Earth and Main-belt Asteroid Populations, and Excess of D-type Near-Earth Objects. Astron. J. 163, 165.

Open access: <https://arxiv.org/abs/2202.13796> · Record: <https://doi.org/10.3847/1538-3881/ac532f>

- Near-Earth asteroids are 42% silicate (S, Q) and 48% carbonaceous (B, C, P, D) after bias correction (sect. 4.1); 3.3 ± 1.2% are M type (table 1).

Used in: `src/generation/scenarios/data/background.ts`

### Martiny 2013

Martiny, Pham, Primeau et al. (2013). Strong latitudinal patterns in the elemental ratios of marine plankton and organic matter. Nature Geoscience 6, 279-283.

Open access: <https://escholarship.org/uc/item/68n582hp> · Record: <https://doi.org/10.1038/ngeo1757>

- Dry plankton has 78 carbon atoms per phosphorus atom in rich cold seas and 137 in warm ones (dry matter 45% carbon).
- In Earth's most starved seas the factor is 0.55.
- In phosphorus-starved seas far from land the ratio is 195 to 1, against 106 overall.
- Plankton hold 0.8 to 1.5% phosphorus by dry weight.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/deposits/rules/history.ts`

### Marty 2018

Marty, Avice, Bekaert et al. (2018). Salinity of the Archaean oceans from analysis of fluid inclusions in quartz. Comptes Rendus Geoscience 350, 154-163.

Open access: <https://comptes-rendus.academie-sciences.fr/geoscience/item/10.1016/j.crte.2017.12.002.pdf> · Record: <https://doi.org/10.1016/j.crte.2017.12.002>

- The Earth's oldest seas were about as salty as today's.

Used in: `src/generation/systems/evolution/salt.ts`

### Matplotlib inferno

van der Walt, S.; Smith, N. (2015). The colormaps viridis, magma, inferno and plasma, made for matplotlib.

Open access: <https://bids.github.io/colormap/>

*Note:* the page was opened: the colours are under CC0.

- "Inferno" runs from black to pale yellow in steps that look equal, grows lighter all the way, and can be told apart by the colour-blind. We use it from its first tenth up.

Used in: `src/model/sensing/heatScale.ts`

### Matsuo 2025

Matsuo, Ito-Miwa, Hoshino et al. (2025). Archaean green-light environments drove the evolution of cyanobacteria's light-harvesting system. Nature Ecology & Evolution 9, 599-612.

Open access: <https://www.nature.com/articles/s41559-025-02637-3.pdf> · Record: <https://doi.org/10.1038/s41559-025-02637-3>

*Repo caveat:* By abstract; known here by its abstract and reports of it, not read whole; known only through summaries; those say such waters look brighter than blue seas

- A sea in which dissolved iron oxidised to fine iron hydroxide (as when life first made oxygen) loses its blue light and, with water absorbing red, looks green (models of the Archaean sea and today's green waters round Iwo Island, Japan).
- Seas are dull green, iron-rich, only while life is making oxygen and iron rusts in surface water; earlier, later or ended life leaves them blue (rests on models and one modern island's waters).

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/palette.ts`

### Maunakea temperature 2025

Tanaka, I.; Higashiyama, M.; Nakajima, M. et al. (2025). The Subaru-Asahi StarCam: Description of the system. arXiv:2508.00245.

Open access: <https://arxiv.org/abs/2508.00245>

*Note:* The figure was looked up in the paper, which was not read through.

- The summit of Maunakea is at 1.3 °C on average.

Used in: `src/foundation/content/telescopes.ts`

### Maurice 2020

Maurice, Tosi, Schwinger et al. (2020). A long-lived magma ocean on a young Moon. Science Advances 6, eaba8949.

Open access: <https://advances.sciencemag.org/content/advances/6/28/eaba8949.full.pdf> · Record: <https://doi.org/10.1126/sciadv.aba8949>

- The Moon's magma ocean took 150 to 200 Myr to freeze under its crust.
- The Moon's crust holds basins from 150 to 200 Myr after it settled.

Used in: `planning/sprint-16c.md`, `src/generation/systems/impactRate.ts`

### McCann 2018

McCann, J. J.; Vonikakis, V. (2018). Calculating Retinal Contrast from Scene Content: A Program. Frontiers in Psychology 8, 2079.

Open access: <https://doi.org/10.3389/fpsyg.2017.02079>

- The CIE's total glare function with all its numbers (eq. 2): the light an eye scatters, by angle, age and the colour of its iris.

*Note:* opened, and the equation read. Its first shoulder is printed as 0.046°, with which an eye would scatter 36 times the light it gets; the code has 0.0046°, with which the whole comes to 1.03.

Used in: `src/model/sensing/glare.ts`

### McGetchin 1973

McGetchin, Settle, Head (1973). Radial thickness variation in impact crater ejecta: implications for lunar basin deposits. Earth Planet. Sci. Lett. 20, 226-236.

Record: <https://doi.org/10.1016/0012-821x(73)90162-3>

*Repo caveat:* from memory in one note; its exponent later checked as right; the first number (0.14) not checked; Pike 1974 finds more

- Crater ejecta thin outward with distance; thickness falls as r^-3 from the crater.
- Ejecta thickness at a crater's rim is 0.14 R^0.74 m.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### McKay 1988

McKay, Scattergood, Pollack et al. (1988). High-temperature shock formation of N2 and organics on primordial Titan. Nature 332, 520-522.

Record: <https://doi.org/10.1038/332520a0>

- The shock of large impacts on an icy body turns ammonia into N2.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/ices.ts`

### McKinnon 1997

McKinnon, Zahnle, Ivanov et al. (1997). Cratering on Venus: Models and Observations. In Venus II, 969-1014.

Record: <https://doi.org/10.2307/j.ctv27tct5m.33>

**Likely.** Repo gives only 'McKinnon et al. 1997'; chosen by subject. Crossref dates the digital edition 2022.

- From its number of craters, Venus's surface buries craters within 0.3 to 0.8 Gyr.

Used in: `src/generation/systems/evolution/craters.ts`

### MDN storage quotas

MDN Web Docs. Storage quotas and eviction criteria.

Open access: <https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria>

*Note:* Page opened; the figures were not compared one by one.

- When the disk runs low a browser may clear a site's whole storage, unless it was asked to keep it. Firefox then asks the player; Chromium browsers and Safari decide by how much the site is used.
- A site may fill 60% of the disk in Chrome and Safari; in Firefox, the smaller of 10% of the disk and 10 GiB.

Used in: `planning/notes/16e-sizes.md`, `planning/sprint-16e.md`, `src/app/store/keepSaves.ts`

### Meerdink 2019

Meerdink, S. K.; Hook, S. J.; Roberts, D. A.; Abbott, E. A. (2019). The ECOSTRESS spectral library version 1.0. Remote Sensing of Environment 230, 111196.

Open access: <https://speclib.jpl.nasa.gov/> · Record: <https://doi.org/10.1016/j.rse.2019.05.015>

*Note:* the paper wasn't read, and no spectrum used. The library's front page was read for its terms.

- Over 3,400 spectra of natural and man-made materials, to 15.4 µm; "all rights reserved", with a credit line to be given.

Used in: `planning/notes/16e-bands.md`

### Meeus

Meeus, J. (1998). Astronomical Algorithms, 2nd ed. Willmann-Bell, Richmond. Ch. 7 (Julian Day).

Record: <https://caps.gsfc.nasa.gov/simpson/time/jd/julian-days.pdf>

*Note:* Repo gives no year or edition; 2nd edition (1998) taken from a NASA Goddard reference list returned by search. No canonical page; link is a page citing the book.

*Repo caveat:* named only; no title or year given; no year given

- Algorithm converting between Julian dates and calendar dates: Gregorian calendar from 1582-10-15, Julian before, astronomical year numbering.

Used in: `src/foundation/math/time.ts`, `src/generation/scenarios/fixtures/fetch_horizons.py`

### Meeus calendar algorithm

Meeus, J. (1998). Astronomical Algorithms, 2nd ed. Willmann-Bell, Richmond. Ch. 7 (Julian Day).

Record: <https://caps.gsfc.nasa.gov/simpson/time/jd/julian-days.pdf>

*Note:* Same work as wid 280; repo names only 'Meeus's algorithm'.

- Julian day and calendar conversion, Julian before 1582-10-15 and Gregorian after.

Used in: `docs/guides/math.md`

### MESSENGER

MESSENGER first Mercury flyby (January 2008).

**Not a single source.** A mission flyby, not a publication. A candidate is Robinson et al. (2008), Reflectance and Color Variations on Mercury, Science 321, 66 (10.1126/science.1160080), but nothing seen here confirms it states the 'less red than the Moon' comparison.

- Mercury is less red than the Moon, not more.

Used in: `src/model/surface/paint.ts`

### Miao 2024

Miao, Yin, Knoll et al. (2024). 1.63-billion-year-old multicellular eukaryotes from the Chuanlinggou Formation in North China. Science Advances 10, eadk3208.

Open access: <https://doi.org/10.1126/sciadv.adk3208>

- Earth's complex life began some 1.6 to 2 billion years ago.

Used in: `planning/sprint-16c.md`

### Michikami

Michikami, Nakamura, Hirata (2010). The shape distribution of boulders on Asteroid 25143 Itokawa: Comparison with fragments from impact experiments. Icarus 207, 277-284.

Record: <https://doi.org/10.1016/j.icarus.2009.10.008>

**Likely.** Judgment call; repo gives no year. The exact figure (b/a 0.73 +/- 0.17, Eros boulders 60-220 m) was seen only in a Michikami slide deck (https://sci.esa.int/documents/33159/36306/1567253725605-Michikami_axial_ratio_MP2009.pdf). Alternative: Michikami & Hagermann 2021, Icarus 357, 114282 (two authors, so not 'et al.').

*Repo caveat:* no year given

- Among boulders on Eros the middle axis is 0.73 ± 0.17 of the long axis.

Used in: `src/model/system/shape.ts`

### Miljković 2016

Miljkovic, Collins, Wieczorek et al. (2016). Subsurface morphology and scaling of lunar impact basins. J. Geophys. Res. Planets 121, 1695-1712.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1002/2016JE005038> · Record: <https://doi.org/10.1002/2016je005038>

**Likely.** Repo gives only author and year; chosen by subject.

- The impactor size that leaves a 300 km crater on the Moon is taken from this source.

Used in: `src/generation/systems/impactRate.ts`

### Miljković 2021

Miljkovic, Wieczorek, Laneuville et al. (2021). Large impact cratering during lunar magma ocean solidification. Nature Communications 12, 5433.

Open access: <https://www.nature.com/articles/s41467-021-25818-7.pdf> · Record: <https://doi.org/10.1038/s41467-021-25818-7>

*Note:* Repo gives only author and year; the subject matches.

- Lunar basins made before the magma ocean froze sank away.

Used in: `src/generation/systems/impactRate.ts`

### Mineralium Deposita s00126-020-01010-7

Broom-Fendley, Siegfried, Wall et al. (2020). The origin and composition of carbonatite-derived carbonate-bearing fluorapatite deposits. Mineralium Deposita 56, 863-884.

Open access: <https://link.springer.com/content/pdf/10.1007/s00126-020-01010-7.pdf> · Record: <https://doi.org/10.1007/s00126-020-01010-7>

*Note:* Published online 2020 in vol. 56.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Igneous phosphate ores run at 5 to 15%, and weathered carbonatite at over 20%.

Used in: `planning/notes/deposit-rules.md`

### Minton 2019

Minton, Fassett, Hirabayashi et al. (2019). The equilibrium size-frequency distribution of small craters reveals the effects of distal ejecta on lunar landscape morphology. Icarus 326, 63-87.

Open access: <https://arxiv.org/abs/1902.07746> · Record: <https://doi.org/10.1016/j.icarus.2019.02.021>

- At most about 2.2% of geometric saturation (closest packing) of craters shows, 0.034 craters of 1 km or more per km^2, as new ones erase as many (from counts on the Moon); the most battered real ground shows about this.
- The paper also reports Xiao & Werner 2015's 0.7 to 3.9% and Gault's 1 to 10%.

Used in: `docs/guides/generator.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/generation/systems/evolution/craters.ts`, `src/model/surface/craters.ts`

### Mittelholz 2020

Mittelholz, Johnson, Feinberg et al. (2020). Timing of the martian dynamo: New constraints for a core field 4.5 and 3.7 Ga ago. Science Advances 6, eaba0513.

Open access: <https://advances.sciencemag.org/content/advances/6/18/eaba0513.full.pdf> · Record: <https://doi.org/10.1126/sciadv.aba0513>

- Mars's magnetic dynamo was alive between 0.1 and 0.9 Gyr.

Used in: `src/generation/systems/evolution/processes.ts`

### Moe 2017

Moe, Di Stefano (2017). Mind Your Ps and Qs: The Interrelation between Period (P) and Mass-ratio (Q) Distributions of Binary Stars. Astrophys. J. Suppl. 230, 15.

Open access: <https://arxiv.org/abs/1606.05347> · Record: <https://doi.org/10.3847/1538-4365/aa6fb6>

- About 20% of Sun-like stars have a companion between 100 and 1,000 AU.
- Wide companion frequency: more round F stars, fewer round M dwarfs (about 20% of all systems at 100 to 1000 AU).

Used in: `planning/sprint-16b.md`, `src/generation/systems/companion.ts`

### Moore 1974

Moore, Hodges, Scott (1974). Multiringed basins - illustrated by Orientale and associated features. Proc. 5th Lunar Science Conference, vol. 1, 71-100.

**Likely.** Repo gives only authors and year. Record from OpenAlex and search; no DOI.

*Repo caveat:* quoted from memory

- On the Moon the continuous ejecta blanket reaches about 2.35 crater radii from the centre.

Used in: `src/model/surface/craters.ts`

### Moore 1999

Moore, Asphaug, Morrison et al. (1999). Mass Movement and Landform Degradation on the Icy Galilean Satellites: Results of the Galileo Nominal Mission. Icarus 140, 294-312.

Open access: <https://zenodo.org/records/1229836> · Record: <https://doi.org/10.1006/icar.1999.6132>

**Likely.** Repo gives only 'Moore et al. 1999'; chosen by subject.

*Repo caveat:* read about in later papers, not itself

- On Callisto (mean 134 K) warm noons drive ice off dark ground onto bright crests, which grow brighter as the hollows darken.

Used in: `src/model/surface/kinds/ice.ts`

### Morbidelli 2016

Morbidelli, Bitsch, Crida et al. (2016). Fossilized condensation lines in the Solar System protoplanetary disk. Icarus 267, 368-376.

Open access: <https://arxiv.org/abs/1511.06556> · Record: <https://doi.org/10.1016/j.icarus.2015.11.027>

- The region inside the water line stays dry as the disk cools because drifting ice is held up farther out.

Used in: `src/generation/systems/moons.ts`

### Morbidelli 2018

Morbidelli, Nesvorny, Laurenz et al. (2018). The timeline of the lunar bombardment: Revisited. Icarus 305, 262-276.

Open access: <https://arxiv.org/abs/1801.03756> · Record: <https://doi.org/10.1016/j.icarus.2017.12.046>

- The falling part of the early lunar impact (cratering) rate is what building the planets left over.

Used in: `planning/sprint-16c.md`, `src/generation/systems/impactRate.ts`

### Morbidelli 2021

Morbidelli, Nesvorny, Bottke et al. (2021). A re-assessment of the Kuiper belt size distribution for sub-kilometer objects, revealing collisional equilibrium at small sizes. Icarus 356, 114256.

Open access: <https://arxiv.org/abs/2012.03823> · Record: <https://doi.org/10.1016/j.icarus.2020.114256>

*Repo caveat:* estimates

- About 75,000 bodies over 100 km in diameter in the classical Kuiper belt and Plutinos (table 1); a tenth as many over 200 km.
- Kuiper size distribution is steep above a break and shallow below it: below 100 km the cumulative slope is -2.1, giving 3700 times as many over 2 km.
- The classical Kuiper belt holds about 75000 bodies larger than the break.
- Quotes the main-belt size slope of -1.29.
- Their ratios give the Kuiper belt about 10^4 bodies over 100 km, 2.9 x 10^6 over 10 km and 3.7 x 10^8 over 1 km in radius; about 75,000 over 50 km.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/belts.ts`, `src/generation/systems/evolution/belts.ts`

### Morris 1978

Morris, R.V. (1978). In situ reworking/gardening of the lunar surface: Evidence from the Apollo cores. Proc. 9th Lunar and Planetary Science Conference, 1801.

**Likely.** Repo gives only 'Morris 1978' (as Jordan et al. 2022 cite it; that paper was not identified). Chosen by subject among Morris's 1978 papers; record from reference lists and OpenAlex, no DOI.

*Repo caveat:* as Jordan et al. 2022 give it

- Lunar soil is turned over (stirred since a crater formed) to a depth of 2.2 cm x (time in millions of years)^0.45, from Apollo cores.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Murchie 2008

Murchie, Watters, Robinson et al. (2008). Geology of the Caloris Basin, Mercury: A View from MESSENGER. Science 321, 73-76.

Record: <https://doi.org/10.1126/science.1159261>

- Mercury's Caloris basin (1550 km, lava-flooded).

Used in: `src/generation/systems/solarReference.ts`

### Murphy 2005

Murphy, Koop (2005). Review of the vapour pressures of ice and supercooled water for atmospheric applications. Q. J. R. Meteorol. Soc. 131, 1539-1565.

Open access: <https://zenodo.org/records/1236243> · Record: <https://doi.org/10.1256/qj.04.94>

*Repo caveat:* cited without year; the formula was used from memory

- Water ice's vapour pressure (source; eq. 7, fitted above 110 K, the repo uses the same form below) is 6.106e-6 Pa at 150 K, 0.1626 Pa at 200 K and 611.657 Pa at 273.16 K.
- It sets how fast airless ice sublimes (Hertz-Knudsen flux): 9 x 10^-9 kg/m^2/s at 150 K, so ice rings last a billion years only near 112 K.
- A Saturn-like ring of 400 kg/m^2 loses all its ice in a billion years at 112 K; a bright ice particle (albedo 0.5) is that warm where a planet of albedo 0.3 has an equilibrium temperature of 122 K.
- Saturation vapour pressure over liquid water (eq. 10) is fitted from 123 to 332 K, within about 1.5% of IAPWS-95 up to 400 K: about 0.032 bar at 298 K and 1.3 bar at 381 K.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16b.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/ices.test.ts`, `src/generation/systems/evolution/ices.ts`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`, `src/generation/systems/evolution/rings.ts`

### Murray 1999

Murray, Dermott (1999). Solar System Dynamics. Cambridge University Press.

Record: <https://doi.org/10.1017/cbo9781139174817>

*Note:* Crossref dates the DOI record 2000; the repo's 1999 is the print year (not separately checked).

- Gives the half-width of the stable zone round the L4 and L5 points.

Used in: `src/generation/systems/evolution/background.ts`

### Murray-Clay 2009

Murray-Clay, Chiang, Murray (2009). Atmospheric Escape from Hot Jupiters. Astrophys. J. 693, 23-42.

Open access: <https://arxiv.org/abs/0811.0006> · Record: <https://doi.org/10.1088/0004-637x/693/1/23>

- XUV is absorbed where the pressure is about 1 nanobar, where the overlying air matches one atom's cross-section of about 5e-22 m^2.

Used in: `src/generation/systems/evolution/processes.ts`

## N

### Nadeau 2017

Nadeau, McGehee (2017). A simple formula for a planet's mean annual insolation by latitude. Icarus 291, 46-50.

Open access: <https://arxiv.org/abs/1510.04542> · Record: <https://doi.org/10.1016/j.icarus.2017.01.040>

- Annual mean insolation by latitude for axial tilt b has Legendre coefficients q2 = -5/8 P2(cos b), q4 = -9/64 P4(cos b), q6 = -65/1024 P6(cos b).
- Leading term: 1 - 5/8 P2(cos b) P2(sin latitude).

Used in: `docs/guides/world-rendering.md`, `src/generation/systems/evolution/capEdge.ts`, `src/model/surface/climate.ts`

### NAOJ TMT

National Astronomical Observatory of Japan. TMT (Thirty Meter Telescope).

Open access: <https://www.nao.ac.jp/en/telescopes/tmt/>

*Note:* Page opened, and these figures seen on it.

- The Thirty Meter Telescope: 30 m, a combined focal length of 450 m (so f/15), 0.31 to 28 µm.

Used in: `src/foundation/content/telescopes.ts`

### NASA 3D Resources

NASA. NASA 3D Resources (GitHub repository).

- Maps of the moons of Mars, Jupiter, Saturn, Uranus and Neptune, Pluto and Charon come from NASA 3D Resources (no copyright, NASA media guidelines).
- NASA 3D Resources is credited in the app's About panel.

Used in: `src/app/ui/about/credits.ts`, `src/app/ui/menu/menu.test.tsx`

### NASA asteroid count

NASA Science. Asteroid Facts (web page).

Open access: <https://science.nasa.gov/solar-system/asteroids/facts/>

**Likely.** Repo cites only 'NASA'; the facts page (same as wid 304) carries the 1.1 to 1.9 million figure.

- The main belt has 1.1 to 1.9 million asteroids over 1 km across.

Used in: `planning/sprint-16b.md`

### NASA asteroid facts

NASA Science. Asteroid Facts (web page).

Open access: <https://science.nasa.gov/solar-system/asteroids/facts/>

- There are 1.1 to 1.9 million main-belt asteroids over 1 km in diameter.

Used in: `src/generation/scenarios/data/belts.ts`

### NASA Cassini ISS

NASA. Imaging Science Subsystem (ISS).

Open access: <https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/imaging-science-subsystem/>

*Note:* Page opened, and these figures seen on it.

- Cassini's wide-angle camera: 200 mm at f/3.5, 3.5° square, from 380 nm.

Used in: `src/foundation/content/telescopes.ts`

### NASA Hubble optics

NASA. Optics (Hubble's design).

Open access: <https://science.nasa.gov/mission/hubble/observatory/design/optics/>

*Note:* Page opened, and these figures seen on it.

- Hubble's mirrors are kept at 21 °C.

Used in: `src/foundation/content/telescopes.ts`

### NASA LOLA

NASA Scientific Visualization Studio. CGI Moon Kit (LROC colour and LOLA elevation maps).

Open access: <https://svs.gsfc.nasa.gov/4720>

**Likely.** Repo names no page; the SVS page with both colour map and LOLA heights. NASA notes the colour imagery is tuned for aesthetics, not science.

*Repo caveat:* the map is itself adjusted, not a pure measure of albedo

- The Moon's darkest and brightest tenths are 0.54 and 1.35 of the middle brightness; its height range is 2.3 km.
- The Moon's seas are 2.7 times darker than its highlands in this map.

Used in: `planning/sprint-16d.md`

### NASA LRO TiO2 map nugget

NASA. Mapping Minerals On the Moon: TiO2 Abundances in Volcanic Regions (Lunar Reconnaissance Orbiter science nugget).

Open access: <https://science.nasa.gov/wp-content/uploads/2023/05/NuggetLROMapTiO220180223.pdf>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Lunar mare lavas hold up to about 12.6% titanium oxide, or 7.6% titanium.

Used in: `planning/notes/deposit-rules.md`

### NASA Moon colour map

NASA Scientific Visualization Studio. CGI Moon Kit (LROC colour and LOLA elevation maps).

Open access: <https://svs.gsfc.nasa.gov/4720>

**Likely.** Repo names no page; the SVS page with both colour map and LOLA heights. NASA notes the colour imagery is tuned for aesthetics, not science.

- The Moon's seas are some 5% bluer over green than the highlands.
- The brightest 2% of the Moon is as much bluer than the dullest third as new rock is than old soil (red, green, blue factors 0.955, 1, 1.05).

Used in: `src/model/surface/palette.ts`

### NASA mosaic of Enceladus

A NASA mosaic of Enceladus.

**Not found.** Repo names no image id, and several NASA/USGS Enceladus mosaics exist.

- It stood in for the unimaged parts of Enceladus in the comparison.

Used in: `planning/sprint-16d.md`

### NASA NTRS 20210000945

Humayun, Yang, Irving et al. (2021). Assimilation of Fossil Hydrothermal Sulfide by Early Amazonian Martian Magmas: Implications for Ore Mineralization on Mars. 52nd Lunar and Planetary Science Conference (NTRS 20210000945).

Open access: <https://ntrs.nasa.gov/citations/20210000945>

*Note:* Record details from search results; NTRS could not be fetched directly here.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Hot-water ores (iron, zinc, lead) are expected around Martian volcanoes; that copper would join them is the repo's inference.
- Martian lavas could have made nickel sulfide ore.

Used in: `planning/notes/deposit-rules.md`

### NASA PIA01664

NASA. PIA01664: Three Dimensional View of Double Ridges on Europa (Photojournal).

Open access: <https://science.nasa.gov/photojournal/pj-three-dimensional-view-of-double-ridges-on-europa/>

*Repo caveat:* checked in summary only

- Europa's double ridges stand some 0.3 km over the plain with 1.5 km from crest to crest.
- Height and spacing of Europa's ridges.

Used in: `planning/sprint-16d.md`, `src/model/surface/kinds/freshIce.ts`

### NASA PIA18434

NASA/JPL-Caltech/SSI/LPI (2014). PIA18434: Color Maps of Dione - 2014 (Photojournal).

Open access: <https://science.nasa.gov/photojournal/color-maps-of-dione-2014/>

- NASA image PIA18434 is a Dione map in infrared-to-ultraviolet colour; its makers sharpened the relief and stretched the contrast.

Used in: `planning/notes/16d-comparison/blind-key.md`

### NASA PIA23437

NASA/JPL-Caltech/SwRI/MSSS (2019). PIA23437: Moon Shadow (Photojournal).

Open access: <https://www.jpl.nasa.gov/images/pia23437-moon-shadow/>

*Note:* Page opened, and the figure taken from a summary of it.

- Io's shadow on Jupiter's cloud tops, seen by Juno on 11 September 2019, is about 3,600 km wide, as wide as Io.

Used in: `src/foundation/math/shadows.test.ts`

### NASA ring fact sheets

NASA NSSDC. Planetary ring fact sheets (Saturn, Jupiter, Uranus, Neptune).

Open access: <https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html>

*Note:* All four pages load: satringfact, jupringfact, uranringfact, nepringfact in the same folder.

*Repo caveat:* checked

- All ring edges and optical depths of the four giants were checked in them; masses of all but Saturn's are estimates.
- Ring inner and outer edges and optical depths of Jupiter, Saturn, Uranus and Neptune (e.g. Saturn 74658 to 136780 km, depth 0.05 in C to 2.5 in B; Jupiter main ring depth 5e-6).
- Saturn's A ring ends at 136,780 km (140,220 km is about the F ring); Jupiter's rings run from 89,400 to 221,900 km.
- Uranus's rings are rock: dark centimetre to metre particles with little dust.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/CLAUDE.md`, `src/generation/scenarios/data/rings.ts`

### NASA Roman technical parameters

NASA Goddard Space Flight Center. Observatory - Technical (Roman Space Telescope).

Open access: <https://science.nasa.gov/mission/roman-space-telescope/observatory-technical/>

*Note:* Page opened, and these figures seen on it.

- Roman: 2.4 m, f/7.9, mirrors at 265 K.

Used in: `src/foundation/content/telescopes.ts`

### NASA sea surface temperature

NASA Ocean Biology Processing Group. Sea Surface Temperature: algorithm description.

Open access: <https://oceancolor.gsfc.nasa.gov/resources/atbd/sst>

*Note:* seen only as a search extract; the page has since moved.

- From space at 11 µm the sea looks up to 8 K too cold at the equator, for the water vapour over it, and under 1 K in cold, dry air.

Used in: `planning/notes/16e-bands.md`

### NASA shape models

NASA shape models of Eros, Itokawa, Steins, Lutetia, Phobos and comet 67P.

**Not a single source.** Six separate models, no files or ids named.

- Heights of lumps on six real minor bodies were measured from them.

Used in: `planning/sprint-16d.md`

### NASA Webb fact sheet

NASA. Fact Sheet (James Webb Space Telescope).

Open access: <https://science.nasa.gov/mission/webb/fact-sheet/>

*Note:* Page opened, and these figures seen on it.

- Webb: a 6.5 m mirror, and 0.6 to 28.5 µm.

Used in: `src/foundation/content/telescopes.ts`

### NASA Webb temperature

NASA (2022). Is Webb at Its Final Temperature? (blog post, 21 April 2022).

Open access: <https://science.nasa.gov/blogs/webb/2022/04/21/is-webb-at-its-final-temperature/>

*Note:* Page opened, and these figures seen on it.

- Webb's main mirrors are at 34.4 to 54.5 K behind its sunshield.

Used in: `src/foundation/content/telescopes.ts`

### Nash 1980

Nash, D. B.; Fanale, F. P.; Nelson, R. M. (1980). SO₂ frost: UV-visible reflectivity and Io surface coverage. Geophysical Research Letters 7, 665-668.

Record: <https://doi.org/10.1029/GL007i009p00665>

*Note:* seen only as a search extract.

- Sulfur dioxide frost goes dark below 0.32 µm, and sends back 75 to 80% at 0.4 µm.

Used in: `planning/notes/16e-bands.md`

### Nature Geoscience ngeo1147

Sekine, Genda, Sugita et al. (2011). Replacement and late formation of atmospheric N2 on undifferentiated Titan by impacts. Nature Geoscience 4, 359-362.

Open access: <https://www.nature.com/articles/npre.2011.5880.1.pdf> · Record: <https://doi.org/10.1038/ngeo1147>

*Note:* OA copy is the Nature Precedings preprint. Repo cites only the article number.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Titan's nitrogen probably began as ammonia.

Used in: `planning/notes/deposit-rules.md`

### Nature Geoscience ngeo2966

Whitchurch (2017). Ocean and ore. Nature Geoscience 10, 399.

Record: <https://www.nature.com/articles/ngeo2966>

*Note:* A one-page item by a single author, apparently an editorial/news summary rather than a research paper; repo calls it a 'Nature article' (it is Nature Geoscience).

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Earth's big copper ores come from wet, oxidised magmas, mostly above subduction zones.

Used in: `planning/notes/deposit-rules.md`

### Nature nature02577

Mungall, Ames, Hanley (2004). Geochemical evidence from the Sudbury structure for crustal redistribution by large bolide impacts. Nature 429, 546-548.

Record: <https://doi.org/10.1038/nature02577>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- The Sudbury impact crater holds world-class nickel, copper and platinum ore.

Used in: `planning/notes/deposit-rules.md`

### Neish 2012

Neish, Lorenz (2012). Titan's global crater population: A new assessment. Planetary and Space Science 60, 26-33.

Record: <https://doi.org/10.1016/j.pss.2011.02.016>

*Repo caveat:* the 0.2 to 1 Gyr figure is stated in the file but not tied explicitly to this source beyond 'surface ages'

- Titan's surface age (0.2 to 1 Gyr).

Used in: `src/generation/systems/solarReference.ts`

### Ness 1986

Ness, Acuna, Behannon et al. (1986). Magnetic Fields at Uranus. Science 233, 85-89.

Record: <https://doi.org/10.1126/science.233.4759.85>

*Repo caveat:* longitudes and offset directions rough, and since Voyager drifted by more than a turn

- Uranus has an offset dipole of 0.228 gauss tilted 58.6°.
- Uranus's magnetic dipole places its auroral poles at latitudes of 44° and 15°.

Used in: `src/generation/scenarios/aurorae.test.ts`, `src/model/surface/aurora.ts`

### Ness 1989

Ness, Acuna, Burlaga et al. (1989). Magnetic Fields at Neptune. Science 246, 1473-1478.

Open access: <https://zenodo.org/records/1230994> · Record: <https://doi.org/10.1126/science.246.4936.1473>

*Repo caveat:* longitudes and offset directions rough, and since Voyager drifted by more than a turn

- Neptune has an offset dipole of 0.133 gauss tilted 46.8°.

Used in: `src/model/surface/aurora.ts`

### Nesvorný 2002

Nesvorny, Dones (2002). How Long-Lived Are the Hypothetical Trojan Populations of Saturn, Uranus, and Neptune? Icarus 160, 271-288.

Record: <https://doi.org/10.1006/icar.2002.6961>

*Note:* Crossref lists only Nesvorny as author; repo says Nesvorny & Dones.

*Repo caveat:* read in summary only

- Giants with other giants near on both sides, like Saturn and Uranus, keep no lasting Trojans.
- Saturn and Uranus lost 99% of their Trojans over the Sun's age, while Neptune, with a neighbour on one side only, kept half.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Nesvorný 2018

Nesvorny (2018). Dynamical Evolution of the Early Solar System. Annu. Rev. Astron. Astrophys. 56, 137-174.

Open access: <https://arxiv.org/abs/1807.06647> · Record: <https://doi.org/10.1146/annurev-astro-081817-052028>

- 20 Earth masses of comets lay beyond the outermost planet when the Sun's giant planets went unstable.
- Jupiter Trojans' mass is about 0.75 to 1e-5 Earth masses.
- The Sun's Jupiter Trojans were nearly all captured from the icy debris beyond the planets, asteroids giving next to none.
- The chance one debris body is captured as a Jupiter Trojan is 5 x 10^-7 (sect. 9).
- They kept the debris' size distribution: a break at 100 km diameter with slope about 2 below it, like the Kuiper belt's.

Used in: `planning/sprint-16c.md`, `src/generation/scenarios/data/background.ts`, `src/generation/systems/evolution/background.ts`, `src/generation/systems/impactRate.ts`

### Nesvorný 2019

Nesvorny, Vokrouhlicky, Stern et al. (2019). OSSOS. XIX. Testing Early Solar System Dynamical Models Using OSSOS Centaur Detections. Astron. J. 158, 132.

Open access: <https://arxiv.org/abs/1907.10723> · Record: <https://doi.org/10.3847/1538-3881/ab3651>

- 2 x 10^7 of every 6 x 10^9 debris bodies end up as scattered bodies (about 2e7 over 5 km remain in the scattered disc, 50 to 200 AU).
- 2e7 (+/- 0.8e7) scattered-disc bodies over 10 km in diameter between 50 and 200 AU, and 21000 (+/- 8000) Centaurs, at size slope 2.1.
- Scattered bodies' mass is a 300th of the 20 Earth masses they came from.
- The primordial debris disk held about 5e7 bodies over 50 km when the giant planets moved, in about 20 Earth masses.

Used in: `planning/sprint-16c.md`, `src/generation/scenarios/data/background.ts`, `src/generation/systems/evolution/background.ts`

### Nesvorný 2020

Nesvorny, Vokrouhlicky, Alexandersen et al. (2020). OSSOS XX: The Meaning of Kuiper Belt Colors. Astron. J. 160, 46.

Open access: <https://arxiv.org/abs/2006.01806> · Record: <https://doi.org/10.3847/1538-3881/ab98fb>

- Neptune has about 100 Trojans over 100 km in diameter.

Used in: `src/generation/scenarios/data/background.ts`

### Nesvorný 2023 (chronology)

Nesvorny, Roig, Vokrouhlicky et al. (2023). Early bombardment of the moon: Connecting the lunar crater record to the terrestrial planet formation. Icarus 399, 115545.

Open access: <https://arxiv.org/abs/2303.17736> · Record: <https://doi.org/10.1016/j.icarus.2023.115545>

- 100 comets of 10 km or more hit the Moon if most break up on the way in, 600 if none do; 1700 to 1e4 hit Earth, 17 times as many; each leaves a crater of 150 km or more (sect. 4.2). The late spike is as strong as 100 to 600 such comets hitting the Moon.
- Asteroids and comets gave the Moon's basins next to nothing; the basins and the falling part of the lunar cratering rate came from leftovers of planet formation.
- Asteroids make about 3 impacts per Gyr of 10 km or more bodies on Earth against 0.7 from comets (sects. 4.1, 4.2, with disruption).
- Comets loosed by the giants' instability did 90% of their hitting in 55 Myr and 99% in 370 Myr (sect. 4.2).
- Crater size ratio N20/N1 = 1e-3 (sect. 11), consistent with a cumulative slope of 2.3.
- Lunar chronology eq. 1 (Neukum's form): N1 = 5.44e-14 (e^(6.93 T) - 1) + 8.38e-4 T.
- Mars's oldest ground starts 4.27 to 4.4 Gyr ago (sect. 13).
- The Moon has about 50 basins, not ten times as many, because early basins sank into the magma ocean (sect. 8).
- The Solar System began 4.57 Gyr ago (used as the start of Neukum's T).
- The impactor that leaves a 1 km crater on the Moon is about 40 m across.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/craters.ts`, `src/generation/systems/impactRate.ts`

### Nesvorný 2023 (comets)

Nesvorny, Dones, De Pra et al. (2023). Impact Rates in the Outer Solar System. Planet. Sci. J. 4, 139.

Open access: <https://arxiv.org/abs/2307.15670> · Record: <https://doi.org/10.3847/PSJ/ace8ff>

- Published comet impact rates for Ganymede and Titan (and Mars, 1.2 times the Moon's impacts per area) agree with the repo's scaling within a factor of 1.5.
- Steady-rate impacts on Ganymede and Titan relative to the Moon are 7.2 and 4.8.

Used in: `src/generation/systems/impactRate.test.ts`, `src/generation/systems/impactRate.ts`

### Nesvorný 2024

Nesvorny, Vokrouhlicky, Shelly et al. (2024). NEOMOD 3: The debiased size distribution of Near Earth Objects. Icarus 417, 116110.

Open access: <https://arxiv.org/abs/2404.18805> · Record: <https://doi.org/10.1016/j.icarus.2024.116110>

- 830 (+/- 60) near-Earth asteroids are over 1 km in diameter, semi-major axes up to 4.2 AU; 0.21 of them over 2 km.
- Cumulative size slopes are 1.86 up to 1.39 km and 2.63 above (table 2).
- Each has a per-year impact chance at 1 km (sect. 5.4, between absolute magnitudes 15 and 20).
- Earth is hit 1.62e-6 times a year (1.51 to 1.74 per Myr; table 5) by bodies over 1 km, and each such body hits at 1.84e-9 a year.

Used in: `planning/sprint-16c.md`, `src/generation/scenarios/data/background.ts`, `src/generation/systems/drifters.ts`

### Neukum 2001

Neukum, Ivanov, Hartmann (2001). Cratering Records in the Inner Solar System in Relation to the Lunar Reference System. Space Sci. Rev. 96, 55-86.

Record: <https://doi.org/10.1023/a:1011989004263>

*Repo caveat:* form and numbers taken as given in Nesvorný et al. 2023, eq. 1; no year or publication given

- Crater ages come from an early rain that fades and a steady one (falling start and steady tail; each system's rate is shaped like it).
- Lunar chronology (eq. 5): N(>=1 km) per km^2 = 5.44e-14 (e^(6.93 T) - 1) + 8.38e-4 T, T in Gyr before present.
- Run forward from 4.57 Gyr ago, the rate falls by e every 144 Myr over a steady tail.
- Lunar eras used to grade cratering: youngest maria 3 Gyr old, Imbrium basin 3.9 Gyr, Nectaris basin 4.1 Gyr.
- Production function gives N(20 km)/N(1 km) = 10^-3.
- Extrapolated to 300 km craters, the 2001 polynomial gives 2.3 times more than a single power law of slope 2.3.

Used in: `docs/decisions.md`, `docs/guides/generator.md`, `docs/guides/world-rendering.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/craters.ts`, `src/generation/systems/impactRate.test.ts`, `src/generation/systems/impactRate.ts`

### Neumann 2015

Neumann, Zuber, Wieczorek et al. (2015). Lunar impact basins revealed by Gravity Recovery and Interior Laboratory measurements. Science Advances 1, e1500852.

Open access: <https://doi.org/10.1126/sciadv.1500852>

**Likely.** Also cited as "GRAIL": Repo cites only the 'GRAIL mission'; paper chosen by me as the GRAIL basin inventory.

- The Moon has 43 craters of 300 km or more.
- The Moon has more basins than the classic counts of about 40 to 50.

Used in: `planning/sprint-16c.md`, `src/generation/systems/impactRate.ts`

### Newell 2009

Newell, Sotirelis, Wing (2009). Diffuse, monoenergetic, and broadband aurora: The global precipitation budget. J. Geophys. Res. 114, A09207.

Record: <https://doi.org/10.1029/2009ja014326>

- Earth's aurora ring takes 17.4 GW per hemisphere on average over all weather (1.7 mW/m^2) from electrons: 12.6 GW diffuse, 3.3 and 1.5 GW in arcs.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/aurora.ts`

### Niemann 2005

Niemann, Atreya, Bauer et al. (2005). The abundances of constituents of Titan's atmosphere from the GCMS instrument on the Huygens probe. Nature 438, 779-784.

Record: <https://doi.org/10.1038/nature04122>

- Huygens measurements (14N/15N isotope ratio, lack of primordial argon) show Titan's nitrogen arrived as ammonia ice, not from rock.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/ices.ts`

### Nimmo 2002

Nimmo (2002). Why does Venus lack a magnetic field? Geology 30, 987.

Record: <https://doi.org/10.1130/0091-7613(2002)030<0987:wdvlam>2.0.co;2>

- Venus lacks a magnetic field because under a single plate its mantle stays hot and draws little heat from the core.

Used in: `src/generation/systems/evolution/processes.ts`

### Noack 2016

Noack, Honing, Rivoldini et al. (2016). Water-rich planets: How habitable is a water layer deeper than on Earth? Icarus 277, 215-236.

Record: <https://doi.org/10.1016/j.icarus.2016.05.009>

- On planets with water layers more than a few tens of km deep, the weight of water suppresses melting in the rock and volcanic outgassing, so volcanoes hardly feed the air (also affects life under ice).

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### North 1975

North (1975). Theory of Energy-Balance Climate Models. Journal of the Atmospheric Sciences 32, 2033.

Open access: <https://journals.ametsoc.org/downloadpdf/journals/atsc/32/11/1520-0469_1975_032_2033_toebcm_2_0_co_2.pdf> · Record: <https://doi.org/10.1175/1520-0469(1975)032<2033:toebcm>2.0.co;2>

- A linear energy-balance model's standard solution gives temperature by latitude: sunlight warms each latitude, air carries heat between them, and ground emits more the warmer it is.

Used in: `src/generation/systems/evolution/capEdge.ts`

### North Carolina Geological Survey phosphate

North Carolina Department of Environmental Quality, North Carolina Geological Survey. North Carolina Phosphate (web page).

Open access: <https://www.deq.nc.gov/about/divisions/energy-mineral-and-land-resources/nc-geological-survey/mineral-resources/north-carolina-phosphate>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Earth's sedimentary phosphate beds (18% and up) form where upwelling feeds plankton.

Used in: `planning/notes/deposit-rules.md`

### NSF PAR 10639302

Bauer, Li, Rybacki et al. (2025). Subaerial oxidative uranium mobilization at the culmination of the Great Oxidation Event. Proceedings of the National Academy of Sciences 122, e2510289122. (NSF PAR record 10639302)

Open access: <https://par.nsf.gov/servlets/purl/10639302> · Record: <https://doi.org/10.1073/pnas.2510289122>

*Note:* Repo cites only the NSF PAR record number; the record is this PNAS paper.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- On Earth, oxygen built up only about 2.4 to 2.2 billion years ago, some two billion years after the planet formed.

Used in: `planning/notes/deposit-rules.md`

### NSSDC

NASA NSSDC. Asteroids text page.

Open access: <https://nssdc.gsfc.nasa.gov/planetary/text/asteroids.txt>

**Likely.** Repo says only "NSSDC"; taken to be the asteroid text page cited elsewhere in the repo.

*Repo caveat:* 8% metal is what is left of 100%

- The main belt is about 75% carbonaceous (C) and 17% stony (S) by number.

Used in: `planning/sprint-16b.md`

### NSSDC asteroid page

NASA NSSDC. Asteroids text page.

Open access: <https://nssdc.gsfc.nasa.gov/planetary/text/asteroids.txt>

- Known main-belt asteroids are more than 75% C type, about 17% S, and M many of the rest.

Used in: `src/generation/scenarios/data/belts.ts`

### NSSDC planetary fact sheets

Williams, D. R. Planetary Fact Sheets. NASA NSSDC.

Open access: <https://nssdc.gsfc.nasa.gov/planetary/planetfact.html>

*Note:* the sheets were opened.

- Venus: Bond albedo 0.77, black-body temperature 226.6 K. Earth: 288 K, 0.294. Mars: 214 K, 0.25.
- The Moon's equator goes from 95 to 390 K; Mercury's sunlit side from 590 to 725 K.

Used in: `src/model/sensing/warmth.ts`

## O

### Origins 2019

Origins Space Telescope Study Team (2019). Origins Space Telescope Mission Concept Study Report. arXiv:1912.06213.

Open access: <https://arxiv.org/abs/1912.06213>

*Note:* Its section on the telescope's throughput was read. The measurement is by Keski-Kuha et al. (2012), which was not looked up.

- A mirror of protected gold, as Webb's are, gives off 2% of a black body's light, up to 29 µm.

Used in: `src/foundation/content/telescopes.ts`

### O'Rourke 2012

O'Rourke, Korenaga (2012). Terrestrial planet evolution in the stagnant-lid regime: Size effects and the formation of self-destabilizing crust. Icarus 221, 1043-1060.

Open access: <https://arxiv.org/abs/1210.3838> · Record: <https://doi.org/10.1016/j.icarus.2012.10.015>

- As heat falls or water goes, a planet may lose plate tectonics and become a stagnant lid.

Used in: `planning/notes/body-diversity.md`

### O6 model

Connerney (1992). Doing more with Jupiter's magnetic field. Planetary Radio Emissions III, 13-33.

Open access: <https://austriaca.at/0xc1aa5576_0x0015cd0e.pdf>

**Likely.** Repo names only the "O6 model"; a search result gives this chapter as the O6 citation (the model was not checked in the text).

*Repo caveat:* older model; taken as near enough

- Jupiter's dipole is offset from its centre by about 0.12 radii.

Used in: `src/model/surface/aurora.ts`

### Oberbeck 1975

Oberbeck, Morrison, Hörz (1975). Transport and emplacement of crater and basin deposits. The Moon 13, 9-26.

Open access: <https://link.springer.com/content/pdf/10.1007/BF00567505.pdf> · Record: <https://doi.org/10.1007/bf00567505>

**Likely.** Choice by judgment. Repo cites both "Oberbeck 1975" and "Oberbeck et al. 1975"; the single-author paper is Oberbeck (1975), The role of ballistic erosion and sedimentation in lunar stratigraphy, Reviews of Geophysics 13, 337-362 (https://doi.org/10.1029/rg013i002p00337).

*Repo caveat:* from memory; quoted from memory

- Ejecta digs up 0.0183 × (distance flown in km)^0.87 times its own weight of local soil; far-flung lumps dig up old local soil.

Used in: `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Ohmura 1992

Ohmura, Kasser, Funk (1992). Climate at the Equilibrium Line of Glaciers. Journal of Glaciology 38, 397-411.

Open access: <https://www.cambridge.org/core/services/aop-cambridge-core/content/view/8DCF1C24E32A6781CC365853535CD16F/S0022143000002276a.pdf/div-class-title-climate-at-the-equilibrium-line-of-glaciers-div.pdf> · Record: <https://doi.org/10.3189/s0022143000002276>

*Repo caveat:* As commonly given; as commonly given; not read for this; from general knowledge; the paper was not read

- On Earth glaciers begin near freezing by wet coasts and at −10 °C and under in dry continental interiors.
- Rule for where snow lies by temperature and precipitation: on ground under 271 K, or up to 11 K colder where little falls.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/kinds/wet.ts`

### Ojakangas 1989

Ojakangas, Stevenson (1989). Thermal state of an ice shell on Europa. Icarus 81, 220-241.

Record: <https://doi.org/10.1016/0019-1035(89)90052-3>

*Note:* Crossref record lists only Ojakangas as author.

- A conducting ice shell over an ocean has thickness (ice conductivity) × ln(T_melt/T_surface) / q for heat flow q, about 651 ln(T_melt/T_surface)/q (ice conductivity 651/T).

Used in: `planning/notes/look-16c.md`, `src/generation/systems/evolution/processes.ts`

### Olkin 2021

Olkin, Levison, Vincent et al. (2021). Lucy Mission to the Trojan Asteroids: Instrumentation and Encounter Concept of Operations. The Planetary Science Journal 2, 172.

Open access: <https://arxiv.org/abs/2104.04575> · Record: <https://doi.org/10.3847/psj/abf83f>

*Note:* The figure was looked up in the arXiv version, which was not read through. The repo first gave this number as Levison et al. 2021, another paper.

- The infrared detector of Lucy's L'Ralph is cooled to about 100 K by a radiator alone.

Used in: `src/foundation/content/telescopes.ts`

### Olson 2006

Olson, Christensen (2006). Dipole moment scaling for convection-driven planetary dynamos. Earth and Planetary Science Letters 250, 561-571.

Record: <https://doi.org/10.1016/j.epsl.2006.08.008>

- A rocky planet's dipole field strength follows core volume and the cube root of the heat driving it (from size, density and spin), not spin rate, unless it turns so slowly that the field tangles (weak) past a local Rossby number of 0.12 (Earth's is about 0.09).

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/generation/systems/evolution/fieldStrength.ts`, `src/model/surface/aurora.ts`

### Ormel 2018

Ormel, Liu (2018). Catching drifting pebbles: II. A stochastic equation of motion for pebbles. Astronomy & Astrophysics 615, A178.

Open access: <https://arxiv.org/abs/1803.06150> · Record: <https://doi.org/10.1051/0004-6361/201732562>

- A core catches a few to about 10% of the pebbles (pebble flux) drifting past it.

Used in: `planning/sprint-16c.md`, `src/generation/systems/cores.ts`

### Osinski 2013

Osinski, Tornabene, Banerjee et al. (2013). Impact-generated hydrothermal systems on Earth and Mars. Icarus 224, 347-363.

Open access: <https://eprints.gla.ac.uk/142388/1/142388.pdf> · Record: <https://doi.org/10.1016/j.icarus.2012.08.030>

*Repo caveat:* not confirmed: couldn't be read

- Impact craters host hot springs that leave hydrothermal deposits.
- Hot water in a large impact crater lasts up to a few million years and can form ores such as the zinc and copper ores over Sudbury's melt.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/deposits/rules/history.ts`

### Ostro 2006

Ostro, West, Janssen et al. (2006). Cassini RADAR observations of Enceladus, Tethys, Dione, Rhea, Iapetus, Hyperion, and Phoebe. Icarus 183, 479-490.

Record: <https://doi.org/10.1016/j.icarus.2006.02.019>

*Repo caveat:* cited via Tamayo et al. 2011

- Measurement behind the estimate that a few decimetres of dust lie on Iapetus's leading side.

Used in: `src/model/surface/coatings.ts`

### Owen 2017

Owen, Wu (2017). The Evaporation Valley in the Kepler Planets. The Astrophysical Journal 847, 29.

Open access: <https://arxiv.org/abs/1705.10810> · Record: <https://doi.org/10.3847/1538-4357/aa890a>

- Energy-limited atmospheric escape of hydrogen envelopes has an efficiency used from this work and Lopez & Fortney 2013: Mdot = eta pi R^3 F_xuv / (G M).
- XUV is absorbed at a radius some 20% higher than the planet's, but this is folded into the fitted efficiency (sect. 2.2).

Used in: `src/generation/systems/evolution/processes.ts`

## P

### Packham 2017

Packham, C. (2017). MICHI: A Thermal-IR Instrument for the TMT. Slides, TMT Science Forum 2017.

Open access: <https://conference.ipac.caltech.edu/tmtsf2017/system/media_files/binaries/33/original/TMTSF2017-Packham.pdf>

*Note:* The slides were read for the detector. The field of some 30″ is from a web search's extract of the instrument's own page, which couldn't be reached; the 0.029″ is the one over the other.

- MICHI, a camera for heat planned for the Thirty Meter Telescope, would take in some 30″ on a detector of 1,024 pixels a side: 0.029″ each.

Used in: `src/foundation/content/telescopes.ts`

### Papineau 2010

Papineau (2010). Global Biogeochemical Changes at Both Ends of the Proterozoic: Insights from Phosphorites. Astrobiology 10, 165-181.

Record: <https://doi.org/10.1089/ast.2009.0360>

- The oldest phosphorite deposits are about 2 Gyr old, after life's oxygen.

Used in: `src/generation/systems/evolution/deposits/rules/history.ts`

### Park 2025

Park, Jacobson, Gomez Casajus et al. (2025). Io's tidal response precludes a shallow magma ocean. Nature 638, 69-73.

Open access: <https://doi.org/10.1038/s41586-024-08442-5> · Record: <https://doi.org/10.1038/s41586-024-08442-5>

- Even Io, the most heated by tides, has no ocean of magma near its surface.

Used in: `src/generation/systems/evolution/onceMolten.ts`

### Pascucci 2016

Pascucci, Testi, Herczeg et al. (2016). A steeper than linear disk mass-stellar mass scaling relation. The Astrophysical Journal 831, 125.

Open access: <https://arxiv.org/abs/1608.03621> · Record: <https://doi.org/10.3847/0004-637x/831/2/125>

- ALMA surveys of 1 to 3 Myr disks find dust masses of a few to a few tens of Earth masses round Sun-like stars.
- Disk dust mass scales as stellar mass^1.3 to 1.9 in 1 to 3 Myr regions.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Passey 1982

Passey, Shoemaker (1982). Craters and basins on Ganymede and Callisto: Morphological indicators of crustal evolution. In Morrison (ed.), Satellites of Jupiter, 379-433. University of Arizona Press.

*Note:* Book chapter, no DOI; confirmed from reference lists in Crossref (Nature 417, 419 and Icarus 408, 115811).

- Ice flowing over a whole body erases basins; Europa has none and Ganymede and Callisto far fewer than fell on them.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### PDS Cassini ISS user guide

NASA Planetary Data System, Cartography and Imaging Sciences Node (2018). Cassini ISS Data User's Guide.

Open access: <https://pds-imaging.jpl.nasa.gov/documentation/iss_data_user_guide_180916.pdf>

*Note:* Opened, and this figure seen in its text; not read through.

- A whole picture of 12 bits by Cassini's cameras takes a readout window of 50.525 s at the usual rate of 24 packets a second (100.525 s at the most).

Used in: `src/foundation/content/telescopes.ts`

### PDS Cassini ISS wide-angle camera

NASA Planetary Data System, Ring-Moon Systems Node. Cassini ISS wide-angle camera, instrument description.

Open access: <https://pds-rings.seti.org/pds4/bundles/cassini_iss/cassini_iss_cruise/document/iss-wa-camera-description.txt>

*Note:* Page opened, and these figures seen on it.

- Cassini's wide-angle camera has 1,024 pixels a side of 59.749 µrad, and exposures from 5 ms to 20 min.

Used in: `src/foundation/content/telescopes.ts`

### Peale 1979

Peale, Cassen, Reynolds (1979). Melting of Io by Tidal Dissipation. Science 203, 892-894.

Record: <https://doi.org/10.1126/science.203.4383.892>

- Io's volcanism was predicted from its forced eccentricity.
- Moons in resonance keep each other's eccentricity up, so tides keep heating them.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/resonance.ts`

### Peale 2002

Peale, Lee (2002). A Primordial Origin of the Laplace Relation Among the Galilean Satellites. Science 298, 593-597.

Open access: <https://arxiv.org/abs/astro-ph/0210589> · Record: <https://doi.org/10.1126/science.1076557>

- Resonant moon chains formed as moons migrated in the planet's (circumplanetary) disk.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/resonance.ts`

### Pearl 1991

Pearl, Conrath (1991). The albedo, effective temperature, and energy balance of Neptune, as determined from Voyager data. Journal of Geophysical Research 96, 18921-18930.

Record: <https://doi.org/10.1029/91ja01087>

- Neptune gives off 0.433 W/m² of its own heat.

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### Perez-Becker 2013

Perez-Becker, Showman (2013). Atmospheric heat redistribution on hot Jupiters. The Astrophysical Journal 776, 134.

Open access: <https://arxiv.org/abs/1306.4673> · Record: <https://doi.org/10.1088/0004-637x/776/2/134>

- A hot giant's atmosphere carries heat to the night side less well the hotter its day side, as air cools before it can cross.

Used in: `src/model/surface/climate.ts`

### Perlin 1985

Perlin (1985). An image synthesizer. ACM SIGGRAPH Computer Graphics 19, 287-296.

Open access: <https://dl.acm.org/doi/pdf/10.1145/325165.325247> · Record: <https://doi.org/10.1145/325165.325247>

- Seeded gradient noise in three dimensions (here with 256 gradients spread over the sphere in place of Perlin's twelve).

Used in: `src/model/surface/noise.ts`

### Perlin 2002

Perlin (2002). Improving noise. ACM Transactions on Graphics 21, 681-682.

Record: <https://doi.org/10.1145/566654.566636>

- Improved gradient noise, which uses twelve gradients.

Used in: `src/model/surface/noise.ts`

### Petit 2011

Petit, Kavelaars, Gladman et al. (2011). The Canada-France Ecliptic Plane Survey - Full data release: the orbital structure of the Kuiper belt. The Astronomical Journal 142, 131.

Open access: <https://arxiv.org/abs/1108.4836> · Record: <https://doi.org/10.1088/0004-6256/142/4/131>

*Repo caveat:* counts good to a factor of a few

- The Kuiper belt holds about 130,000 bodies over 50 km in radius.
- The (main) classical Kuiper belt holds about 130,000 bodies larger than the break size / over 100 km in diameter.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/belts.ts`, `src/generation/systems/evolution/belts.ts`

### Petrenko 1999

Petrenko, Whitworth (1999). Physics of Ice. Oxford University Press.

Record: <https://doi.org/10.1093/acprof:oso/9780198518945.001.0001>

*Note:* Crossref dates the DOI record 2002 (online reissue); repo says 1999.

- Ice's thermal conductivity is inversely proportional to its temperature.

Used in: `src/generation/systems/evolution/processes.ts`

### Pfalzner 2022

Pfalzner, Dehghani, Michel (2022). Most Planets Might Have More than 5 Myr of Time to Form. The Astrophysical Journal Letters 939, L10.

Open access: <https://arxiv.org/abs/2210.02420> · Record: <https://doi.org/10.3847/2041-8213/ac9839>

*Repo caveat:* noted as a minority view; not used; the usual figure is kept and the doubt noted

- Disk lifetimes may be longer, 5 to 10 Myr, because nearby clusters are a biased sample.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Pierrehumbert 2011

Pierrehumbert, Abbot, Voigt et al. (2011). Climate of the Neoproterozoic. Annual Review of Earth and Planetary Sciences 39, 417-460.

Record: <https://doi.org/10.1146/annurev-earth-040809-152447>

- Source on snowball climates.

Used in: `planning/notes/body-diversity.md`

### Pike 1974

Pike (1974). Ejecta from large craters on the Moon: Comments on the geometric model of McGetchin et al. Earth and Planetary Science Letters 23, 265-271.

Record: <https://doi.org/10.1016/0012-821x(74)90114-9>

**Likely.** Repo gives author and year only; chosen by subject.

- Finds thicker ejecta at crater rims than McGetchin et al. 1973.

Used in: `src/model/surface/craters.ts`

### Pike 1977

Pike (1977). Size-dependence in the shape of fresh impact craters on the moon. In Roddy, Pepin, Merrill (eds.), Impact and Explosion Cratering, 489-509. Pergamon Press.

Record: <https://ui.adsabs.harvard.edu/abs/1977iecp.symp..489P/abstract>

*Repo caveat:* Terraces and roughness judged; checked as another paper quotes them; depth as given by Feoktistova & Ipatov 2021; rims quoted from memory; floor by the table in Stöffler et al. 2006; peak height as Baker et al. 2012 give it

- Lunar crater shape depends on width (and 1/gravity): bowl, then flat floor with slumped walls and central peak (also ring, basin).
- Bowls give way to flat floors with peaks at 15 to 20 km.
- Crater depth on the Moon is 0.196 D^1.01 km under 15 km diameter and 1.044 D^0.301 km over.
- Rim height is 0.236 D^0.399 km over 15 km and 0.036 D^1.014 km under.
- Flat floor diameter is 0.187 D^1.249 km for craters of 20 to 125 km.
- A central peak is 0.032 D^0.9 km high for craters over 27 km.
- Source of the crater depths used.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Pike 1988

Pike (1988). Geomorphology of impact craters on Mercury. In Mercury (University of Arizona Press), 165-273.

Record: <https://doi.org/10.2307/j.ctv1v090nx.12>

**Likely.** Repo gives author and year only; chosen by judgment (the fact is about the Moon's transition diameter). Crossref dates the record 1989.

- The change from simple bowls to craters with flat floors and peaks is at 19 km on the Moon.

Used in: `src/model/surface/craters.ts`

### Piqueux 2021

Piqueux, S.; Müller, N.; Grott, M.; Siegler, M. et al. (2021). Soil Thermophysical Properties Near the InSight Lander Derived From 50 Sols of Radiometer Measurements. Journal of Geophysical Research: Planets 126, e2021JE006859.

Record: <https://doi.org/10.1029/2021JE006859>

*Note:* only its abstract's figure was looked up.

- Mars's soil at InSight has a thermal inertia of 183 ± 25 J m⁻² K⁻¹ s^−½.

Used in: `src/model/sensing/warmth.ts`

### Pitjeva 2018

Pitjeva, Pitjev (2018). Masses of the Main Asteroid Belt and the Kuiper Belt from the Motions of Planets and Spacecraft. Astronomy Letters 44, 554-566.

Open access: <https://arxiv.org/abs/1811.05191> · Record: <https://doi.org/10.1134/s1063773718090050>

*Repo caveat:* checked; the three-quarters figure may not be from this source

- Main belt spans about 2.08 to 3.27 AU and weighs 4.008 × 10^-4 Earth masses (2.4 × 10^21 kg), about three quarters of it in its few dozen largest bodies.
- Most of the Kuiper belt lies between 39.4 and 47.8 AU; it weighs 1.97 × 10^-2 Earth masses (about 0.02) including the 31 largest trans-Neptunian objects.

Used in: `planning/sprint-16b.md`, `src/generation/scenarios/data/belts.ts`, `src/generation/systems/bombardment.ts`

### PlaneWave CDK17

PlaneWave Instruments. CDK17 OTA (product page).

Open access: <https://planewave.com/products/cdk17-ota>

*Note:* Page opened, and these figures seen on it. It now leads to the shop of Observable Space.

- 432 mm, a focal length of 2,939 mm, f/6.8, and a 70 mm image circle.

Used in: `src/foundation/content/telescopes.ts`

### PMC10266972 (Enceladus phosphate)

Postberg, Sekine, Klenner et al. (2023). Detection of phosphates originating from Enceladus's ocean. Nature 618, 489-493.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC10266972/> · Record: <https://doi.org/10.1038/s41586-023-05987-9>

*Note:* Repo cites only the PMC number.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Enceladus's ocean has at least 100 times the phosphate of Earth's, still under 0.7 kg of phosphorus per tonne of water.

Used in: `planning/notes/deposit-rules.md`

### PMC11779627 (Bennu brine salts)

McCoy, Russell, Zega et al. (2025). An evaporite sequence from ancient brine recorded in Bennu samples. Nature 637, 1072-1077.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC11779627/> · Record: <https://doi.org/10.1038/s41586-024-08495-6>

*Note:* Repo cites only the PMC number.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Bennu's samples hold a sequence of salts from a dried brine, including phosphates and potassium chloride.

Used in: `planning/notes/deposit-rules.md`

### PMC7375145 (Psyche assessment 2020)

Elkins-Tanton, Asphaug, Bell et al. (2020). Observations, Meteorites, and Models: A Preflight Assessment of the Composition and Formation of (16) Psyche. Journal of Geophysical Research: Planets 125, e2019JE006296.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC7375145/> · Record: <https://doi.org/10.1029/2019je006296>

- Psyche is estimated at roughly 30 to 60% metal by volume, the rest probably rock.

Used in: `docs/gameplay-ideas.md`

### Pollack 1993

Pollack, Hurter, Johnson (1993). Heat flow from the Earth's interior: Analysis of the global data set. Reviews of Geophysics 31, 267-280.

Record: <https://doi.org/10.1029/93rg01249>

- Earth's heat flow is 44 TW over 5.1e14 m^2.

Used in: `src/generation/systems/evolution/processes.ts`

### Pollack 1996

Pollack, Hubickyj, Bodenheimer et al. (1996). Formation of the Giant Planets by Concurrent Accretion of Solids and Gas. Icarus 124, 62-85.

Record: <https://doi.org/10.1006/icar.1996.0190>

- Core accretion at 5 AU takes several Myr to make a giant's core.
- Core-accretion models of Jupiter need about 4 times the minimum-mass nebula's solids at 5 AU.

Used in: `planning/sprint-16c.md`, `src/generation/systems/cores.ts`

### Presley 1997

Presley, M. A.; Christensen, P. R. (1997). Thermal conductivity measurements of particulate materials 2. Results. Journal of Geophysical Research: Planets 102, 6551-6566.

Record: <https://doi.org/10.1029/96je03303>

*Note:* read only as quoted in arXiv 1910.04520.

- Loose grains carry heat by about the power 0.6 of the pressure of the gas between them, for thin air. We use it up to thick air, which is beyond what they measured.

Used in: `src/model/sensing/warmth.ts`

### Prettyman 2017

Prettyman, Yamashita, Toplis et al. (2017). Extensive water ice within Ceres' aqueously altered regolith: Evidence from nuclear spectroscopy. Science 355, 55-59.

Record: <https://doi.org/10.1126/science.aah6765>

- Water ice survives buried in Ceres's crust under metres of regolith.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`

### Pu 2015

Pu, Wu (2015). Spacing of Kepler planets: Sculpting by dynamical instability. The Astrophysical Journal 807, 44.

Open access: <https://arxiv.org/abs/1502.05449> · Record: <https://doi.org/10.1088/0004-637x/807/1/44>

*Note:* An erratum exists: ApJ 819, 170 (2016), https://doi.org/10.3847/0004-637x/819/2/170.

- Light, tightly packed planets need more than 12 mutual Hill radii of spacing to last, depending on masses, eccentricities, tilts and time; a pair of 2.5 Earth-mass planets (5 in all) needs some 17.
- More separation is needed in proportion to the eccentricity and inclination Rayleigh scales over the Hill eccentricity R_H/a (eqs. 14, 15).
- Required separation grows slowly with the number of orbits to survive (values for 1e9 and 1e10 orbits).
- Separation for half of many-planet systems to survive τ inner orbits: 0.7 log10 τ + 2.87 mutual Hill radii (eq. 12, seven-planet systems).

Used in: `docs/decisions.md`, `docs/guides/generator.md`, `planning/sprint-16c.md`, `src/generation/systems/spacing.test.ts`, `src/generation/systems/spacing.ts`

## R

### Raghavan 2010

Raghavan, McAlister, Henry et al. (2010). A survey of stellar families: Multiplicity of solar-type stars. The Astrophysical Journal Supplement Series 190, 1-42.

Open access: <https://arxiv.org/abs/1007.0414> · Record: <https://doi.org/10.1088/0067-0049/190/1/1>

- About 20% of Sun-like stars/systems have a stellar companion at 100 to 1000 AU, more round F stars and fewer round M dwarfs.
- The mass ratio of wide pairs is flat (uniform).

Used in: `planning/sprint-16b.md`, `src/generation/systems/companion.ts`

### Ramirez 2016

Ramirez, Kaltenegger (2016). Habitable zones of post-main sequence stars. The Astrophysical Journal 823, 6.

Open access: <https://arxiv.org/abs/1605.04924> · Record: <https://doi.org/10.3847/0004-637x/823/1/6>

- Red giants have habitable zones where icy bodies can thaw.

Used in: `planning/notes/body-diversity.md`

### Raup 1982

Raup, Sepkoski (1982). Mass Extinctions in the Marine Fossil Record. Science 215, 1501-1503.

Record: <https://doi.org/10.1126/science.215.4539.1501>

- Earth's great extinctions follow sharp changes in climate.

Used in: `planning/notes/body-diversity.md`

### Rees 1974

Rees, Luckey (1974). Auroral electron energy derived from ratio of spectroscopic emissions 1. Model computations. Journal of Geophysical Research 79, 5181-5186.

Record: <https://doi.org/10.1029/ja079i034p05181>

- Nitrogen's violet emission is 0.2 kilorayleighs per mW/m² of electrons.

Used in: `src/model/surface/aurora.ts`

### Reimers 1975

Reimers (1975). Circumstellar absorption lines and mass loss from red giants. Mémoires de la Société Royale des Sciences de Liège 8, 369.

Record: <https://ui.adsabs.harvard.edu/abs/1975MSRSL...8..369R/abstract>

**Likely.** Repo names only Reimers' law (1975). This is the usual source; Reimers also published a 1975 chapter, Circumstellar Envelopes and Mass Loss of Red Giant Stars (https://doi.org/10.1007/978-3-642-80919-4_8).

*Repo caveat:* a stand-in for Reimers' law integrated; named only; no year or publication given

- Gives the mass loss of a red giant, whose wind is thick and slow.
- Red giant branch mass loss follows Reimers' law; stood in for (integrated) by a loss rising as (L/L_tip)^1.2, a power of luminosity.

Used in: `planning/sprint-16b.md`, `src/generation/systems/lateStar.ts`, `src/model/surface/aurora.ts`

### Reiners 2010

Reiners, Christensen (2010). A magnetic field evolution scenario for brown dwarfs and giant planets. Astronomy & Astrophysics 522, A13.

Open access: <https://arxiv.org/abs/1007.1514> · Record: <https://doi.org/10.1051/0004-6361/201014251>

*Repo caveat:* checked as right

- Gives a formula for a gas giant's magnetic field strength from its mass, heat and radius.
- Half of the field at a dynamo's top is a dipole, whose equator has √½ of the mean; 4.8 kG for a Sun is Christensen 2009's law with F = 1.
- Hydrogen turns to metal in giants from 0.17 of Jupiter's mass up, and deeper in a light one (eq. 2).

Used in: `docs/guides/generator.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/generation/systems/evolution/fieldStrength.ts`, `src/model/surface/aurora.ts`, `src/model/system/magnetism.ts`

### Reinhard 2002

Reinhard, Stark, Shirley et al. (2002). Photographic tone reproduction for digital images. ACM Transactions on Graphics 21, 267-276.

Record: <https://doi.org/10.1145/566654.566575>

- A curve that shows light of any strength on a screen: in proportion for dim light, white for some multiple of the middle one.

Used in: `src/model/sensing/eye.ts`

### RELAB

NASA Reflectance Experiment Laboratory (RELAB), Brown University. Public spectral database.

Open access: <https://sites.brown.edu/relab/relab-spectral-database/>

*Note:* no spectrum used. The page opened gives no terms; a search extract quotes a notice of Brown's that allows any use but in a commercial product.

- Spectra of meteorites, lunar samples and rocks like Mars's.

Used in: `planning/notes/16e-bands.md`

### Rhines 1975

Rhines (1975). Waves and turbulence on a beta-plane. Journal of Fluid Mechanics 69, 417-443.

Record: <https://doi.org/10.1017/s0022112075001504>

- Eddies grow until the change of spin with latitude turns them into jets, of width about π √(U R / 2Ω cos φ); a count of √(Ω R / U) gives Jupiter 11 bands, Saturn 10, Uranus and Neptune 5.
- The number of bands on a giant follows its spin and size.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/kinds/giantFacts.ts`

### Ribas 2005

Ribas, Guinan, Güdel et al. (2005). Evolution of the Solar Activity over Time and Effects on Planetary Atmospheres. I. High-Energy Irradiances (1-1700 A). The Astrophysical Journal 622, 680-694.

Open access: <https://arxiv.org/abs/astro-ph/0412253> · Record: <https://doi.org/10.1086/427977>

*Repo caveat:* the plan had said t^-1.2

- A Sun-like star's XUV output is saturated before 0.1 Gyr, then decays as t^-1.23.
- The Sun's 0.1-120 nm flux at 1 AU is F = 29.7 tau^-1.23 erg/s/cm^2 (tau in Gyr); today about 4.6 erg/s/cm^2 (4.6 mW/m^2).

Used in: `docs/guides/generator.md`, `planning/sprint-15.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/star.ts`

### Ribas 2014

Ribas, Merín, Bouy et al. (2014). Disk evolution in the solar neighborhood: I. Disk frequencies from 1 to 100 Myr. Astronomy & Astrophysics 561, A54.

Open access: <https://arxiv.org/abs/1312.0609> · Record: <https://doi.org/10.1051/0004-6361/201322597>

- Disk fractions fall by a factor e every 2 to 3 Myr (e-folding time about 2 Myr).

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Ribas 2015

Ribas, Bouy, Merín (2015). Protoplanetary disk lifetimes vs. stellar mass and possible implications for giant planet populations. Astronomy & Astrophysics 576, A52.

Open access: <https://arxiv.org/abs/1502.00631> · Record: <https://doi.org/10.1051/0004-6361/201424846>

- Stars over 2 solar masses lose their disks sooner; M dwarfs may keep theirs longer.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

### Ridley 2016

Ridley, Heald, Kok et al. (2016). An observationally constrained estimate of global dust aerosol optical depth. Atmospheric Chemistry and Physics 16, 15097-15117.

Open access: <https://www.atmos-chem-phys.net/16/15097/2016/acp-16-15097-2016.pdf> · Record: <https://doi.org/10.5194/acp-16-15097-2016>

*Note:* One repo cite reads "Ridley 2016 (by Kok 2017)", i.e. quoted via Kok et al. 2017.

*Repo caveat:* as Kok et al. 2017 quote it; checked as right

- Source for the amount of airborne dust.
- The global mean dust optical depth of the Earth is 0.030 ± 0.010.

Used in: `planning/sprint-16d.md`, `src/model/surface/dust.ts`

### Rieke 2015

Rieke, Ressler, Morrison et al. (2015). The Mid-Infrared Instrument for the James Webb Space Telescope, VII: The MIRI Detectors. Publications of the Astronomical Society of the Pacific 127, 665-674.

Open access: <https://arxiv.org/abs/1508.02362> · Record: <https://doi.org/10.1086/682257>

*Note:* The figure was looked up in the arXiv version, which was not read through. It puts the full well at some 250,000 electrons; the game has the 200,000 of STScI MIRI detectors.

- MIRI's detectors, of arsenic-doped silicon, use 60% of the light from 6 to 12 µm.

Used in: `src/foundation/content/telescopes.ts`

### Rinner 2000

Rinner, Gegenfurtner (2000). Time course of chromatic adaptation for color appearance and discrimination. Vision Research 40, 1813-1826.

Record: <https://doi.org/10.1016/s0042-6989(00)00050-x>

- Gives Fairchild 1995's times for getting used to a colour cast.

Used in: `src/model/sensing/eye.ts`

### Robbins 2012

Robbins, Hynek (2012). A new global database of Mars impact craters >=1 km: 2. Global crater properties and regional variations of the simple-to-complex transition diameter. Journal of Geophysical Research: Planets 117.

Record: <https://doi.org/10.1029/2011je003967>

**Likely.** Two 2012 Robbins & Hynek papers fit the cite; part 1 is https://doi.org/10.1029/2011je003966. Part 2 chosen by judgment.

- Weathering has worn Mars's oldest ground down by a few hundred metres to kilometres, against basins 3 to 9 km deep.

Used in: `src/generation/systems/evolution/processes.ts`

### Robbins 2019

Robbins (2019). A New Global Database of Lunar Impact Craters >1-2 km: 1. Crater Locations and Sizes, Comparisons With Published Databases, and Global Analysis. Journal of Geophysical Research: Planets 124, 871-892.

Record: <https://doi.org/10.1029/2018je005592>

**Likely.** Also cited as "published lunar crater catalogue": Repo names no catalogue ("from memory"). Judgment: elsewhere in the repo the same 0.034 per km^2 is attributed to Robbins 2019.

*Repo caveat:* from memory

- 0.034 per km2 is also the whole Moon's crater density.
- The Moon has 184 craters over 20 km per million km^2.
- The most battered real ground shows about 0.034 craters over 1 km per km^2.
- The whole Moon has 1.3 million craters of 1 km or more, 0.034 per km^2.
- The Moon has 0.034 craters over 1 km per km^2.

Used in: `docs/guides/generator.md`, `planning/sprint-16d.md`, `src/generation/systems/evolution/craters.ts`

### Roberts 1976

Roberts, R. E.; Selby, J. E. A.; Biberman, L. M. (1976). Infrared continuum absorption by atmospheric water vapor in the 8-12-μm window. Applied Optics 15, 2085-2090.

Record: <https://doi.org/10.1364/AO.15.002085>

*Note:* not read: the abstract's extract confirms the subject, and **the formula is quoted from memory**.

- Water vapour's continuum: (4.18 + 5,578 e^(−0.00787 ν)) cm²/g for each atm of vapour at 296 K, ν in cm⁻¹, and more in the cold as e^(1,800 (1/T − 1/296)).

Used in: `planning/notes/16e-bands.md`

### ROLO

Kieffer, Stone (2005). The Spectral Irradiance of the Moon. The Astronomical Journal 129, 2887-2901.

Open access: <https://iopscience.iop.org/article/10.1086/430185/pdf> · Record: <https://doi.org/10.1086/430185>

**Likely.** Repo names only ROLO (the observing programme); this paper chosen by judgment as its main publication.

- The Moon's rock is 1.2 red and 0.8 blue over green.

Used in: `planning/sprint-16d.md`

### Ronnet 2017

Ronnet, Mousis, Vernazza (2017). Pebble Accretion at the Origin of Water in Europa. The Astrophysical Journal 845, 92.

Open access: <https://arxiv.org/abs/1707.05496> · Record: <https://doi.org/10.3847/1538-4357/aa80e6>

- Europa's region keeps a few per cent water from solids only partly dried on the way in; Io's keeps none.

Used in: `src/generation/systems/giantDisk.ts`

### Rooney 2015

Rooney, Strauss, Brandon et al. (2015). A Cryogenian chronology: Two long-lasting synchronous Neoproterozoic glaciations. Geology 43, 459-462.

Record: <https://doi.org/10.1130/g36511.1>

- Dating source for snowball episodes (with their rate of 0.5 per Gyr and duration of 10 to 60 Myr).
- Snowball Earth episodes lasted up to 57 million years (Sturtian).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`

### Rossow 1999

Rossow, W. B.; Schiffer, R. A. (1999). Advances in Understanding Clouds from ISCCP. Bulletin of the American Meteorological Society 80, 2261-2287.

Record: <https://doi.org/10.1175/1520-0477(1999)080%3C2261:aiucfi%3E2.0.co;2>

*Note:* only the abstract was read.

- Clouds cover 0.675 of the Earth, and their tops are at 261.5 ± 2.8 K in the mean.

Used in: `src/app/render/sensor/heatBodies.ts`, `src/model/sensing/warmth.ts`, `src/model/sensing/warmth.test.ts`

### Roy 2014

Roy, Wright, Sigurðsson (2014). Earthshine on a young Moon: Explaining the lunar farside highlands. The Astrophysical Journal Letters 788, L42.

Open access: <https://arxiv.org/abs/1406.2020> · Record: <https://doi.org/10.1088/2041-8205/788/2/l42>

- Cited, for the Moon, for giving the two-faced trait to a locked impact moon, melted through, with 3 or more flooded basins.
- On the Moon, the ground facing Earth stayed hot under the young Earth's glow and kept a thinner crust, so lava filled its basins and not the far side's.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/traits.ts`

### Rozenberg

Rozenberg (1966). Twilight. (Book; Springer record.)

Record: <https://doi.org/10.1007/978-1-4899-6353-6>

**Likely.** Repo names only Rozenberg's formula, no year; this book is taken as its source, formula not checked in it. Crossref title is just 'Twilight'.

*Repo caveat:* no year given

- Airmass at zenith cosine x is 1/(x + 0.025 e^(−11x)), reaching 40 at the horizon.

Used in: `src/app/render/bodyLight.ts`

## S

### Sackmann 1993

Sackmann, Boothroyd, Kraemer (1993). Our Sun. III. Present and Future. The Astrophysical Journal 418, 457.

Record: <https://doi.org/10.1086/173407>

- The Sun's subgiant and red giant branch track, scaled by main-sequence lifetime: subgiant until 0.07 of a lifetime past turnoff, red giant branch to 0.12, tip luminosity about 2,350 solar, tip temperature 3,100 K, about 0.25 solar masses lost.

Used in: `planning/sprint-16b.md`, `src/generation/systems/lateStar.ts`

### SAOImage DS9

Smithsonian Astrophysical Observatory. SAOImage DS9 reference manual: How.

Open access: <https://ds9.si.edu/doc/ref/how.html>

*Note:* Page opened, and these figures seen on it.

- The log scale's exponent is 1,000 by default.

Used in: `src/model/sensing/stretch.ts`

### Salo 2010

Salo, H.; French, R. G. (2010). The opposition and tilt effects of Saturn's rings from HST observations. Icarus 210, 785-816.

Open access: <https://arxiv.org/abs/1007.0349> · Record: <https://doi.org/10.1016/j.icarus.2010.07.002>

*Note:* Opened; its phase laws (11 and 12), its section 5 and the B ring's rows of table 5 read.

- The particles of Saturn's B ring send back 0.21, 0.4 and 0.57 of the light in all at 336, 555 and 814 nm, if they shine back as Callisto does.
- At 814 nm and 6° from opposition the B ring has 0.426 of white ground's light from 4.5° high, and 0.558 from 26°.
- Light scattered more than once adds 15% there at the most, and 5% at 336 nm. Particles that lie close and hide each other's shadows add about 30% more from 26° high than from 4.5°.

Used in: `src/app/render/planetRings.ts`, `src/app/render/sensor/sensor.test.ts`

### Sasaki 2010

Sasaki, Stewart, Ida (2010). Origin of the different architectures of the Jovian and Saturnian satellite systems. The Astrophysical Journal 714, 1052-1064.

Open access: <https://arxiv.org/abs/1003.5737> · Record: <https://doi.org/10.1088/0004-637x/714/2/1052>

- Whether a giant's moons form resonant chains (as Jupiter's did and Saturn's did not) seems to depend on its disk, on whether it had an inner cavity.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/resonance.ts`

### Saur 2015

Saur, Duling, Roth et al. (2015). The search for a subsurface ocean in Ganymede with Hubble Space Telescope observations of its auroral ovals. Journal of Geophysical Research: Space Physics 120, 1715-1737.

Open access: <https://agupubs.onlinelibrary.wiley.com/doi/pdfdirect/10.1002/2014JA020778> · Record: <https://doi.org/10.1002/2014ja020778>

- Ganymede has an ocean under its ice.

Used in: `src/generation/systems/solarReference.ts`

### Schaber 1973

Schaber (1973). Lava flows in Mare Imbrium: Geologic evaluation from Apollo orbital photography. Proceedings of the Fourth Lunar Science Conference.

Record: <https://ntrs.nasa.gov/citations/19740040061>

**Likely.** Repo gives author and year only; chosen by subject (400-1200 km flow lengths appear in the search summary of its abstract). Title and link from a web search; the NTRS record could not be fetched directly.

*Repo caveat:* from memory; quoted from memory

- The last lava flows of Mare Imbrium ran 400 to 1,200 km from their vents.
- The plan states no fact from it; it only lists it among the cited sources.

Used in: `planning/sprint-16d.md`, `src/model/surface/plains.ts`

### Schaber 1992

Schaber, Strom, Moore et al. (1992). Geology and distribution of impact craters on Venus: What are they telling us? Journal of Geophysical Research: Planets 97, 13257-13301.

Record: <https://doi.org/10.1029/92je01246>

- Venus has almost no craters under 3 km across, its thick air (about 10^6 kg/m^2) stopping small impactors.
- Venus's craters are evenly spread with few modified, so its surface was remade at once, in 10 to 100 million years, about 0.5 billion years ago.
- Venus-like overturns: about 1 per Gyr, lasting 10 to 100 Myr.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/craters.ts`, `src/generation/systems/evolution/episodes.ts`

### Schaller 2007

Schaller, Brown (2007). Volatile Loss and Retention on Kuiper Belt Objects. The Astrophysical Journal 659, L61-L64.

Open access: <https://iopscience.iop.org/article/10.1086/516709/pdf> · Record: <https://doi.org/10.1086/516709>

- Methane ice is kept by Pluto, Eris, Makemake and Triton (35 to 50 K) and lost by smaller or warmer bodies.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`

### Scharringhausen 2013

Scharringhausen, B. R.; Nicholson, P. D. (2013). The Vertical Structure of the F Ring of Saturn from Ring-Plane Crossings. Icarus.

Open access: <https://arxiv.org/abs/1310.2966> · Record: <https://doi.org/10.1016/j.icarus.2013.08.010>

*Note:* Opened, and its equations A.6 and A.7 compared with the code.

- Saturn's main rings by light scattered once (Chandrasekhar 1960): I/F = ¼ P ϖ μ₀ ÷ (μ + μ₀) × (1 − exp(−τ (1/μ + 1/μ₀))) on the lit side, and ¼ P ϖ μ₀ ÷ (μ − μ₀) × (exp(−τ/μ) − exp(−τ/μ₀)) through to the other.

Used in: `src/app/render/planetRings.ts`

### Schenk 2002

Schenk (2002). Thickness constraints on the icy shells of the galilean satellites from a comparison of crater shapes. Nature 417, 419-421.

Open access: <https://ntrs.nasa.gov/api/citations/20030007903/downloads/20030007903.pdf> · Record: <https://doi.org/10.1038/417419a>

*Repo caveat:* Ring spacing of 50 km is a guess; read in part; that the width goes as 1/gravity is the sprint's own inference

- Crater depth on Ganymede and Callisto stops at about 1.1 km from about 26 km diameter; from about 150 km craters turn shallow and then to rings (transitions II and III).
- On Ganymede and Callisto craters have central peaks from some 2 km (transition I) and central pits from 26 km (II).
- Craters on ice are shallower, with pits and domes; large basins relax to ringed scars/flat patches with rings (sizes).

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### Schenk 2004

Schenk et al. (2004). Ages and interiors: The cratering record of the Galilean satellites. In Jupiter: The Planet, Satellites and Magnetosphere, from p. 427. Cambridge University Press.

**Likely.** Repo gives author and year only; chosen by judgment. Book chapter, no DOI found; confirmed from Crossref reference lists.

*Repo caveat:* Ring spacing of 50 km is a guess

- Craters on ice are shallower, with pits and domes, and basins sink to ringed scars.
- On Ganymede and Callisto craters have domes in their central pits from about 60 to 175 km, beyond which they become scars.

Used in: `docs/guides/world-rendering.md`, `src/model/surface/craters.ts`

### Schenk 2007

Schenk, Zahnle (2007). On the negligible surface age of Triton. Icarus 192, 135-149.

Record: <https://doi.org/10.1016/j.icarus.2007.07.004>

- Triton's surface is tens of Myr old.

Used in: `src/generation/systems/solarReference.ts`

### Schenk 2011

Schenk, Hamilton, Johnson et al. (2011). Plasma, plumes and rings: Saturn system dynamics as recorded in global color patterns on its midsize icy satellites. Icarus 211, 740-757.

Record: <https://doi.org/10.1016/j.icarus.2010.08.016>

- Saturn's magnetosphere (magnetopause about 20 to 25 radii out) darkens the trailing sides of Tethys, Dione and Rhea.

Used in: `src/generation/systems/evolution/state.ts`

### Schenk 2012

Schenk, O'Brien, Marchi et al. (2012). The Geologically Recent Giant Impact Basins at Vesta's South Pole. Science 336, 694-697.

Record: <https://doi.org/10.1126/science.1223272>

- Rheasilvia, a 500 km crater on Vesta (radius 263 km), is the widest crater for its body's size known.

Used in: `src/model/system/body.ts`

### Schlichting 2011

Schlichting, Chang (2011). Warm Saturns: On the nature of rings around extrasolar planets that reside inside the ice line. The Astrophysical Journal 734, 117.

Open access: <https://arxiv.org/abs/1104.3863> · Record: <https://doi.org/10.1088/0004-637x/734/2/117>

*Repo caveat:* checked

- Rings stay within a third of the Hill radius.
- Rings stay within about a third of the planet's Hill radius at periapsis.
- Solid rock has a density of 3000 kg/m^3 or more (used for rocky ring particles).
- The Roche limit for ring particles is d = 2.456 R_p (rho_p/rho_r)^(1/3).
- Warm planets have rock rings.

Used in: `planning/sprint-16b.md`, `src/app/render/sensor/sensorBodies.ts`, `src/generation/systems/evolution/rings.ts`

### Schlick

Schlick (1994). An Inexpensive BRDF Model for Physically-based Rendering. Computer Graphics Forum 13, 233-246.

Record: <https://doi.org/10.1111/1467-8659.1330233>

**Likely.** Repo says only "Schlick's Fresnel approximation"; this is the paper taken as its source.

*Repo caveat:* no year given

- Schlick's term approximates Fresnel reflection.

Used in: `src/app/render/bodyLight.ts`

### Schmidt 1987

Schmidt, Housen (1987). Some recent advances in the scaling of impact and explosion cratering. International Journal of Impact Engineering 5, 543-560.

Record: <https://doi.org/10.1016/0734-743x(87)90069-8>

- Crater diameter scales as D ∝ g^-0.22 v^0.44 d^0.78 (gravity, impact speed, impactor size).

Used in: `src/generation/systems/impactRate.ts`

### Schneider 2016

Schneider, Vucina, Ah Hee et al. (2016). The Gemini Observatory protected silver coating: ten years in operation. Proceedings of SPIE 9906, 990632.

Record: <https://doi.org/10.1117/12.2233756>

- Gemini's mirrors of protected silver are good from 0.4 µm.

Used in: `src/foundation/content/telescopes.ts`

### Schorghofer 2008

Schorghofer (2008). The Lifetime of Ice on Main Belt Asteroids. The Astrophysical Journal 682, 697-705.

Open access: <https://iopscience.iop.org/article/10.1086/588633/pdf> · Record: <https://doi.org/10.1086/588633>

- Buried water ice survives the age of the solar system in asteroids from about 2.5 AU out and in Ceres's crust (mean about 155 K) under metres of regolith; exposed ice needs under about 110 K.
- Buried ice on Ceres lies under a lag of dust about a metre or so thick.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`, `src/generation/systems/evolution/ices.ts`

### Schubert 1996

Schubert, Zhang, Kivelson et al. (1996). The magnetic field and internal structure of Ganymede. Nature 384, 544-545.

Record: <https://doi.org/10.1038/384544a0>

- Ganymede is the one moon with a magnetic field, while Titan and Callisto, as large but in no resonant chain, have none.

Used in: `src/generation/systems/evolution/processes.ts`

### Schubert 2004

Schubert, Anderson, Spohn et al. (2004). Interior composition, structure and dynamics of the Galilean satellites. In Jupiter: The Planet, Satellites and Magnetosphere, 281-306. Cambridge University Press.

Record: <https://elib.dlr.de/19157/>

- Source for the interiors of the Galilean moons.

Used in: `planning/notes/body-diversity.md`

### Schwieterman 2018

Schwieterman, Kiang, Parenteau et al. (2018). Exoplanet Biosignatures: A Review of Remotely Detectable Signs of Life. Astrobiology 18, 663-708.

Open access: <https://arxiv.org/abs/1705.05791> · Record: <https://doi.org/10.1089/ast.2017.1729>

- Source on biosignature gases.

Used in: `planning/notes/body-diversity.md`

### Scott 2021

Scott, N. J.; Howell, S. B.; Gnilka, C. L. et al. (2021). Twin High-Resolution, High-Speed Imagers for the Gemini Telescopes: Instrument Description and Science Verification Results. Frontiers in Astronomy and Space Sciences 8, 716560.

Open access: <https://www.frontiersin.org/articles/10.3389/fspas.2021.716560/full> · Record: <https://doi.org/10.3389/fspas.2021.716560>

*Note:* Page opened, and these figures seen on it.

- Gemini's speckle cameras have pixels of 0.0096″ (as designed) over 6.7″. Their shortest exposure of a whole frame is 38.3 ms, and 1 ms of a small part of it.

Used in: `src/foundation/content/telescopes.ts`

### Seager 2020

Seager, Huang, Petkowski et al. (2020). Laboratory studies on the viability of life in H2-dominated exoplanet atmospheres. Nature Astronomy 4, 802-806.

Open access: <https://arxiv.org/abs/2005.01668> · Record: <https://doi.org/10.1038/s41550-020-1069-4>

*Note:* An author correction exists: https://doi.org/10.1038/s41550-020-1124-1.

- E. coli and yeast grow in a pure hydrogen atmosphere, so hydrogen is no bar to life.

Used in: `src/generation/systems/evolution/rules/life.ts`

### Sellers 1969

Sellers (1969). A Global Climatic Model Based on the Energy Balance of the Earth-Atmosphere System. Journal of Applied Meteorology 8, 392-400.

Record: <https://doi.org/10.1175/1520-0450(1969)008<0392:agcmbo>2.0.co;2>

- The ice-albedo feedback can run a cooling climate away into global ice.

Used in: `planning/notes/body-diversity.md`

### Selsis 2023

Selsis, Leconte, Turbet et al. (2023). A cool runaway greenhouse without surface magma ocean. Nature 620, 287-291.

Open access: <https://arxiv.org/abs/2311.08444> · Record: <https://doi.org/10.1038/s41586-023-06258-3>

- Steam atmospheres that do not convect all the way down are 400 to 1500 K cooler round a Sun-like star, so the Boukrouche surface temperatures are an upper limit.

Used in: `src/generation/systems/evolution/processes.ts`

### Shannon 2015

Shannon, Jackson, Veras et al. (2015). Eight billion asteroids in the Oort cloud. Monthly Notices of the Royal Astronomical Society 446, 2059-2064.

Open access: <https://arxiv.org/abs/1410.7403> · Record: <https://doi.org/10.1093/mnras/stu2267>

*Note:* Crossref issue year is 2014 (online); volume 446 is dated 2015 in the repo.

- 4% of Trojans and scattered bodies are dry rock from near the star.
- Only a small share of the material the giants scattered formed dry inside 2.5 AU; about 1 in 500 of the scattered bodies is then an iron core, consistent with no metal body being known among the Trojans.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Shemansky 1968

Shemansky, Jones (1968). Type-B red aurora; The O2+ first negative system and the N2 first positive system. Planetary and Space Science 16, 1115-1130.

Record: <https://doi.org/10.1016/0032-0633(68)90124-4>

- Nitrogen's red auroral bands give some 900 to 2,400 kilorayleighs where the green line gives 100 (cited jointly with Gattinger & Vallance Jones 1974).

Used in: `src/model/surface/aurora.ts`

### Shlaer 1937

Shlaer (1937). The relation between visual acuity and illumination. Journal of General Physiology 21, 165-188.

Open access: <https://jgp.rupress.org/content/jgp/21/2/165.full.pdf> · Record: <https://doi.org/10.1085/jgp.21.2.165>

*Note:* Used by way of the curve in Ward Larson 1997.

- The finest lines an eye tells apart, by the light it is used to: some 2 cycles per degree in starlight and 50 in good light.

Used in: `src/model/sensing/eye.ts`

### Shoemaker 1962

Shoemaker (1962). Interpretation of lunar craters. In Physics and Astronomy of the Moon, 283-359.

Record: <https://doi.org/10.1016/b978-1-4832-3240-9.50012-2>

**Likely.** Repo gives author and year only; chosen by judgment. Crossref dates the record 1961.

- Impact angles are distributed as sin 2θ, so half of impacts fall between 30° and 60°.

Used in: `src/generation/systems/giantImpacts.ts`

### Showman 2009

Showman, Fortney, Lian et al. (2009). Atmospheric circulation of hot Jupiters: Coupled radiative-dynamical general circulation model simulations of HD 189733b and HD 209458b. The Astrophysical Journal 699, 564-584.

Open access: <https://arxiv.org/abs/0809.2089> · Record: <https://doi.org/10.1088/0004-637x/699/1/564>

**Likely.** Repo gives "Showman et al. 2009" only; chosen by subject. The fact about cold giants may point to a 2009/2010 review instead.

- Giant-planet winds are some 100 m/s on cold giants and some km/s where a fierce sun drives them.

Used in: `src/model/surface/kinds/giantFacts.ts`

### Showman 2011

Showman, Polvani (2011). Equatorial superrotation on tidally locked exoplanets. The Astrophysical Journal 738, 71.

Open access: <https://arxiv.org/abs/1103.3101> · Record: <https://doi.org/10.1088/0004-637x/738/1/71>

- Away from the equator a hot giant's hot gas lags behind the equatorial jet, giving a chevron-shaped edge.

Used in: `src/model/surface/kinds/giant.ts`

### SI 2019

BIPM (2019). The International System of Units (SI Brochure), 9th edition.

Open access: <https://www.bipm.org/en/publications/si-brochure> · Record: <https://doi.org/10.59161/AUEZ1291>

*Note:* Planck's constant and the candela were seen on pages of NIST and the BIPM; the brochure was not opened. The repo names only "the SI of 2019".

- Exact since 2019: Planck's constant, 6.62607015e-34 J s; the speed of light, 299,792,458 m/s; Boltzmann's constant, 1.380649e-23 J/K.
- The candela: 683 lumens per watt at 540e12 Hz, near 555 nm.

Used in: `src/model/sensing/light.ts`

### Skidmore 2015

Skidmore, Dell'Antonio, Fukugawa et al. (2015). Thirty Meter Telescope Detailed Science Case: 2015.

Open access: <https://arxiv.org/abs/1505.01195>

*Note:* The figure was looked up in the arXiv version, which was not read through. Its third version is titled "Detailed Science Case 2024".

- The field of its wide-field optical spectrometer is 8.3 by 3′.

Used in: `src/foundation/content/telescopes.ts`

### Slattery 1992

Slattery, Benz, Cameron (1992). Giant impacts on a primitive Uranus. Icarus 99, 167-174.

Record: <https://doi.org/10.1016/0019-1035(92)90180-f>

- A giant impact can knock over a planet, explaining Uranus's tilt.

Used in: `planning/notes/body-diversity.md`

### Sleep 1989

Sleep, Zahnle, Kasting et al. (1989). Annihilation of ecosystems by large asteroid impacts on the early Earth. Nature 342, 139-142.

Record: <https://doi.org/10.1038/342139a0>

- A body of about 440 km (2e28 J or more) boils all Earth's seas; one under 190 km (about 7e26 to 1e27 J) boils the sunlit top 200 m.
- Of an impact's energy, 0.25 goes into the seas for Earth's sea cover (0.35 of what shines down); 3.5 MJ/kg boils them.
- Steam from boiled seas rains out again within a few thousand years.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/rules/life.test.ts`, `src/generation/systems/evolution/rules/life.ts`

### Sleep 2001

Sleep, Zahnle (2001). Carbon dioxide cycling and implications for climate on ancient Earth. Journal of Geophysical Research: Planets 106, 1373-1399.

Record: <https://doi.org/10.1029/2000je001247>

- Earth's Hadean began with a hot (about 500 K) ocean under about 50 bar of air until plates locked the CO2 away at about 0.3 Gyr.

Used in: `planning/sprint-15.md`

### Smith 1999

Smith, Zuber, Solomon et al. (1999). The Global Topography of Mars and Implications for Surface Evolution. Science 284, 1495-1503.

Record: <https://doi.org/10.1126/science.284.5419.1495>

- Mars's Hellas basin (2300 km, not flooded).

Used in: `src/generation/systems/solarReference.ts`

### Smith 2009

Smith, Lissauer (2009). Orbital stability of systems of closely-spaced planets. Icarus 201, 381-394.

Record: <https://doi.org/10.1016/j.icarus.2008.12.027>

- Stability time rises slowly with planet separation, as Pu & Wu found.

Used in: `src/generation/systems/spacing.ts`

### Smith REE geoscience frontiers

Smith, Moore, Kavecsánszki et al. (2016). From mantle to critical zone: A review of large and giant sized deposits of the rare earth elements. Geoscience Frontiers 7, 315-334.

Open access: <https://cris.brighton.ac.uk/ws/files/406833/geoscience%20frontiers%20REE%20smith%20et%20al.pdf> · Record: <https://doi.org/10.1016/j.gsf.2015.12.006>

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Rich carbonatite rare-earth ores hold about 4% to 8% rare earths.

Used in: `planning/notes/deposit-rules.md`

### Solar System Scope textures

Solar System Scope. Solar Textures (web page).

Open access: <https://www.solarsystemscope.com/textures/>

- Maps of the Sun, planets, Moon, Earth's clouds and night lights, Saturn's rings and generic rocky, cratered, icy and giant surfaces come from Solar System Scope, credited under CC BY 4.0.

Used in: `src/app/ui/about/credits.ts`, `src/app/ui/menu/menu.test.tsx`

### Sommers-Bausch filters

Sommers-Bausch Observatory, University of Colorado Boulder. Filter Information.

Open access: <https://www.colorado.edu/sbo/filter-information>

*Note:* Page opened, and these figures seen on it.

- Baader's blue, green and red imaging filters pass 400 to 510, 490 to 580 and 595 to 690 nm.

Used in: `planning/sprint-16e.md`, `src/foundation/content/telescopes.ts`

### Span 1996

Span, Wagner (1996). A New Equation of State for Carbon Dioxide Covering the Fluid Region from the Triple-Point Temperature to 1100 K at Pressures up to 800 MPa. Journal of Physical and Chemical Reference Data 25, 1509-1596.

Record: <https://doi.org/10.1063/1.555991>

- CO2 vapour pressure over ice (eq. 3.12) and liquid (eq. 3.13) meet at the triple point; it is 1.013 bar at 194.7 K and 34.9 bar at 273.15 K.
- Source of carbon dioxide's vapour pressure curve.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/condense.ts`

### Sparks 2016

Sparks, Hand, McGrath et al. (2016). Probing for evidence of plumes on Europa with HST/STIS. The Astrophysical Journal 829, 121.

Open access: <https://arxiv.org/abs/1609.08215> · Record: <https://doi.org/10.3847/0004-637x/829/2/121>

*Repo caveat:* repo notes the detection has been doubted since; uncertain

- Hubble saw signs of a water plume on Europa in 3 of 10 transits/looks (duty cycle 0.3).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/traits.ts`

### Spencer 2010

Spencer, Denk (2010). Formation of Iapetus' extreme albedo dichotomy by exogenically triggered thermal ice migration. Science 327, 432-435.

Record: <https://doi.org/10.1126/science.1177132>

- Iapetus's two-tone surface is a thermal runaway: Phoebe-ring dust darkened one side, which warmed and lost its ice for good to the bright side.
- It runs away to black only because Iapetus turns slowly (long hot days) and its weak gravity lets vapour fly to the far side.
- The dark side has albedo 0.03 to 0.05 and covers about half the surface, against 0.5 to 0.6 on the other side.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16d.md`, `src/generation/systems/evolution/processes.ts`, `src/model/surface/coatings.ts`

### SSHADE

Schmitt, B. and the SSHADE consortium. SSHADE: the Solid Spectroscopy database infrastructure. OSUG Data Center.

Open access: <https://www.sshade.eu/> · Record: <https://doi.org/10.26302/SSHADE>

*Note:* its page of record was read for its terms; no spectrum used. What it holds is from a search extract.

- Spectra of ices, carbon dioxide and hydrocarbons among them; free to use if SSHADE and the data are both cited.

Used in: `planning/notes/16e-bands.md`

### Stanley 2004

Stanley, Bloxham (2004). Convective-region geometry as the cause of Uranus' and Neptune's unusual magnetic fields. Nature 428, 151-153.

Record: <https://doi.org/10.1038/nature02376>

- Uranus's and Neptune's fields come from a thin shell of water that conducts.

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### Steele & McEwen

Steele, McEwen (1990). Electron auroral excitation efficiencies and intensity ratios. Journal of Geophysical Research: Space Physics 95, 10321-10336.

Record: <https://doi.org/10.1029/ja095ia07p10321>

**Likely.** Repo gives no year, title or journal. This is the Steele & McEwen paper comparing ground-based auroral data with HiLAT satellite passes.

*Repo caveat:* no year given

- The oxygen green line gives 1.73 ± 0.51 and 1.23 ± 0.44 kilorayleighs per mW/m² of electrons on two nights.

Used in: `src/model/surface/aurora.ts`

### Stern 2003

Stern (2003). Delayed gratification habitable zones: when deep outer solar system regions become balmy during post-main sequence stellar evolution. Astrobiology 3, 317-321.

Record: <https://doi.org/10.1089/153110703769016406>

- "Delayed gratification" habitable zones appear in the Kuiper belt around red giants.

Used in: `planning/notes/body-diversity.md`

### Stevenson 2003

Stevenson (2003). Planetary magnetic fields. Earth and Planetary Science Letters 208, 1-11.

Record: <https://doi.org/10.1016/s0012-821x(02)01126-3>

- A core dynamo runs while the mantle draws more heat than the core can conduct, a threshold that scales with gravity (the adiabat's slope).
- Source on planetary magnetic fields.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/processes.ts`

### Stewart 2012

Stewart, Leinhardt (2012). Collisions between gravity-dominated bodies. II. The diversity of impact outcomes during the end stage of planet formation. The Astrophysical Journal 751, 32.

Open access: <https://arxiv.org/abs/1109.4588> · Record: <https://doi.org/10.1088/0004-637x/751/1/32>

- 5% of planets' last giant impacts were erosive, among 161 simulated planets.
- A giant impact strips a mantle with a chance of about 0.05, losing 0.3 to 0.8 of the rock.

Used in: `planning/sprint-16c.md`, `src/generation/systems/giantImpacts.ts`

### Strom 1994

Strom, Schaber, Dawson (1994). The global resurfacing of Venus. Journal of Geophysical Research: Planets 99, 10899-10926.

Open access: <https://zenodo.org/records/1231347> · Record: <https://doi.org/10.1029/94je00388>

- Venus's surface is about 500 million years old everywhere; it was remade at once, in 10 to 100 million years, about 0.5 billion years ago.
- The resurfacing plains are about 2 km of lava (1 to 3 km).
- An overturn outgasses about 0.57 bar x g of CO2: 2 km of lava with 0.1% carbon dioxide.
- Venus-like overturns renew the surface, about 1 per Gyr, lasting 10 to 100 Myr.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/episodes.ts`

### STScI HST Primer

Space Telescope Science Institute. The Hubble Space Telescope Primer: Optical Performance.

Open access: <https://hst-docs.stsci.edu/hsp/the-hubble-space-telescope-primer-for-cycle-35/hst-primer-optical-performance-guiding-performance-and-observing-efficiency>

*Note:* Page opened. The focal ratio and the 3 µm are there, but it starts at 90 nm; the 0.11 µm is an older edition's, seen at https://ssb.stsci.edu/cdbs/perigee/jyounger/cp_primer/Ch_3_TelescopePer2.html.

- Hubble: f/24, from 0.11 to some 3 µm, where its own heat sets the end.

Used in: `src/foundation/content/telescopes.ts`

### STScI JWST Telescope

Space Telescope Science Institute. JWST Telescope (JWST User Documentation).

Open access: <https://jwst-docs.stsci.edu/jwst-observatory-hardware/jwst-telescope>

*Note:* Page opened, and these figures seen on it.

- Webb: 6.5 m, f/20.

Used in: `src/foundation/content/telescopes.ts`

### STScI MIRI detectors

Space Telescope Science Institute. MIRI Detector Overview (JWST User Documentation).

Open access: <https://jwst-docs.stsci.edu/jwst-mid-infrared-instrument/miri-instrumentation/miri-detector-overview>

*Note:* Page opened, and these figures seen on it.

- MIRI's pixels hold some 200,000 electrons, with 14 of read noise and under 0.2 a second in the dark.

Used in: `src/foundation/content/telescopes.ts`

### STScI MIRI imaging

Space Telescope Science Institute. MIRI Imaging (JWST User Documentation).

Open access: <https://jwst-docs.stsci.edu/jwst-mid-infrared-instrument/miri-observing-modes/miri-imaging>

*Note:* Page opened, and these figures seen on it.

- MIRI's imager has pixels of 0.11″ over 74 × 113″. A whole frame is read in 2.775 s, and its smallest part in 0.085 s.

Used in: `src/foundation/content/telescopes.ts`

### STScI NIRCam field

Space Telescope Science Institute. NIRCam Field of View (JWST User Documentation).

Open access: <https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-instrumentation/nircam-field-of-view>

*Note:* Page opened, and these figures seen on it.

- NIRCam takes in two fields of 2.2′ with some 44″ between them.

Used in: `src/foundation/content/telescopes.ts`

### STScI NIRCam subarrays

Space Telescope Science Institute. NIRCam Detector Subarrays (JWST User Documentation).

Open access: <https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-instrumentation/nircam-detector-overview/nircam-detector-subarrays>

*Note:* Page opened, and these figures seen on it.

- NIRCam's short wavelengths have pixels of 0.031″ (64″ over 2,048 of them). A whole frame is read in 10.737 s, and its smallest part in 0.050 s.

Used in: `src/foundation/content/telescopes.ts`

### STScI Roman MultiAccum

Space Telescope Science Institute. Imaging MultiAccum Tables (Roman User Documentation).

Open access: <https://roman-docs.stsci.edu/roman-instruments/the-wide-field-instrument/observing-with-the-wfi/wfi-multiaccum-ma-tables/imaging-multiaccum-tables>

*Note:* Page opened, and the figure seen on it.

- A frame of Roman's Wide Field Instrument is read in 3.16247 s.

Used in: `src/foundation/content/telescopes.ts`

### STScI Roman WFI

Space Telescope Science Institute. Description of the WFI (Roman User Documentation).

Open access: <https://roman-docs.stsci.edu/roman-instruments/the-wide-field-instrument/description-of-the-wfi>

*Note:* Page opened, and these figures seen on it.

- The Wide Field Instrument takes in 2,800 by 1,400″ with its gaps, from 0.48 to 2.3 µm.

Used in: `src/foundation/content/telescopes.ts`

### STScI WFC3 handbook

Space Telescope Science Institute. Wide Field Camera 3 Instrument Handbook, chapters 2, 3, 5 and 6.

Open access: <https://hst-docs.stsci.edu/wfc3ihb>

*Note:* Sections 2.2, 3.3, 5.4, 6.2 and 6.7 opened, and the electrons, the read noise and the exposures seen there. The 69% and the 10.5 were not found in the text, which has both as charts.

- The visible channel (UVIS): 200 to 1,000 nm, 69% of the light used at 600 nm, 63,000 to 72,000 electrons a pixel, 3.1 of read noise, some 10.5 an hour in the dark.
- Its exposures are of 0.5 to 3,600 s (6.2).
- Its pixels are 0.0395″ on a side (2.2).
- A whole frame of both chips is read out in 96 s (6.7).

Used in: `src/foundation/content/telescopes.ts`, `src/model/sensing/ccd.ts`

### STScI WFC3 performance

Space Telescope Science Institute. WFC3 Performance.

Open access: <https://www.stsci.edu/hst/instrumentation/wfc3/performance>

*Note:* Page opened, and these figures seen on it.

- Wide Field Camera 3's visible channel takes in 162″ square.

Used in: `src/foundation/content/telescopes.ts`

### Stumpff functions

Stumpff functions

Record: <https://en.wikipedia.org/wiki/Stumpff_function>

**Not a single source.** Mathematical functions (after Karl Stumpff), not a cited work. Link is a background page.

- Stumpff functions switch to series below |psi| = 1e-3.

Used in: `docs/guides/orbital.md`

### Stöffler 2006

Stöffler, Ryder, Ivanov et al. (2006). Cratering history and lunar chronology. Reviews in Mineralogy and Geochemistry 60, 519-596.

Record: <https://doi.org/10.2138/rmg.2006.60.05>

*Note:* Also registered as chapter 5 of New Views of the Moon (doi 10.1515/9781501509537-009), which lists the full author set.

- Tabulates Pike's lunar flat-floor diameter, 0.187 D^1.249 km for craters of 20 to 125 km.

Used in: `src/model/surface/craters.ts`

### Sudarsky 2000

Sudarsky, Burrows, Pinto (2000). Albedo and reflection spectra of extrasolar giant planets. The Astrophysical Journal 538, 885-903.

Open access: <https://arxiv.org/abs/astro-ph/9910504> · Record: <https://doi.org/10.1086/309160>

*Repo caveat:* only hue and order of the three classes never seen close are the paper's

- A giant's cloud colour goes by its temperature (1-bar temperature, Sudarsky's classes).
- Classes: ammonia clouds to about 150 K, water clouds to 250 K, clear and blue by scattering 350 to 800 K, darkened by sodium and potassium 900 to 1400 K, silicate and iron clouds over 1400 K.
- Colours: ammonia cream, water white, clear blue, alkali dark, silicate glow.

Used in: `docs/guides/generator.md`, `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/palette.ts`

### Surveys of gas giant occurrence

Unnamed surveys of Sun-like stars

**Not a single source.** No work named.

- Gas giants are found round roughly 10 to 30% of Sun-like stars and fewer round red dwarfs.

Used in: `docs/gameplay-ideas.md`

### Surveys of young disks

Unnamed surveys of young disks (decision 669)

**Not a single source.** No work named.

- Disk mass is a share of the star's: 1% at the median for a Sun, scaling as M^0.6, spread by a factor of 4; gas falls by e every 2.5 Myr (0.5 to 20).

Used in: `docs/guides/generator.md`

### Suzuki 2016

Suzuki, Bennett, Sumi et al. (2016). The exoplanet mass-ratio function from the MOA-II survey: discovery of a break and likely peak at a Neptune mass. The Astrophysical Journal 833, 145.

Open access: <https://arxiv.org/abs/1612.03939> · Record: <https://doi.org/10.3847/1538-4357/833/2/145>

*Repo caveat:* hedged

- Microlensing shows Saturn-mass planets are commoner than Jupiters.

Used in: `planning/sprint-16c.md`

## T

### Takahashi FC-100DF

Takahashi Europe. FC-100DF refractor OTA (product page, TFK10110).

Open access: <https://takahashi-europe.com/references/TFK10110>

*Note:* Page opened, and these figures seen on it.

- With its flattener: 757 mm, f/7.6 and a 44 mm image circle.

Used in: `src/foundation/content/telescopes.ts`

### Takai 2008

Takai, Nakamura, Toki et al. (2008). Cell proliferation at 122°C and isotopically heavy CH4 production by a hyperthermophilic methanogen under high-pressure cultivation. PNAS 105, 10949-10954.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC2490668/pdf/zpq10949.pdf> · Record: <https://doi.org/10.1073/pnas.0712334105>

- The warmest known growth of life is at 122 C, under 20 MPa.

Used in: `src/generation/systems/evolution/rules/life.ts`

### Takeda 2005

Takeda, Rasio (2005). High orbital eccentricities of extrasolar planets induced by the Kozai mechanism. The Astrophysical Journal 627, 1001-1010.

Open access: <https://arxiv.org/abs/astro-ph/0502404> · Record: <https://doi.org/10.1086/430467>

- Kozai timescale: (2/3π)(P_b²/P_p)(M_tot/m_c)(1 - e_b²)^(3/2).
- The Kozai effect acts on planets in binary star systems.

Used in: `planning/sprint-16b.md`, `src/generation/systems/companion.ts`

### Tamayo 2011

Tamayo, Burns, Hamilton et al. (2011). Finding the trigger to Iapetus' odd global albedo pattern: dynamics of dust from Saturn's irregular satellites. Icarus 215, 260-278.

Open access: <https://arxiv.org/abs/1106.1893> · Record: <https://doi.org/10.1016/j.icarus.2011.06.027>

*Repo caveat:* after Ostro et al. 2006

- A few decimetres of dust gather on Iapetus's leading side.
- Dust spirals inward and the first locked moon it meets sweeps up most of it, shielding moons farther in from a dark leading side: Iapetus takes Phoebe's dust and shields Titan.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/state.ts`, `src/model/surface/coatings.ts`

### Tanigawa 2007

Tanigawa, Ikoma (2007). A systematic study of the final masses of gas giant planets. The Astrophysical Journal 667, 557-570.

Open access: <https://arxiv.org/abs/0705.4343> · Record: <https://doi.org/10.1086/520499>

- A giant's final mass is set by the gas it can pull through its gap before the disk goes.

Used in: `planning/sprint-16c.md`

### Tanigawa 2016

Tanigawa, Tanaka (2016). Final masses of giant planets. II. Jupiter formation in a gas-depleted disk. The Astrophysical Journal 823, 48.

Open access: <https://arxiv.org/abs/1510.06848> · Record: <https://doi.org/10.3847/0004-637x/823/1/48>

- A giant's final mass is set by the gas it can pull through its gap before the disk goes.

Used in: `planning/sprint-16c.md`

### Tanner Helland fit

Helland, T. (2012). How to convert temperature (K) to RGB: algorithm and sample code. tannerhelland.com.

Open access: <https://tannerhelland.com/2012/09/18/convert-temperature-rgb-algorithm-code.html>

*Note:* Web page; year taken from its URL.

*Repo caveat:* no year given

- Blackbody RGB colour for 1,000 to 40,000 K can be fitted by power and logarithm laws of temperature/100, with breaks at 6,600 K and 1,900 K.

Used in: `src/app/render/bodyStyle.ts`

### Tarduno 2010

Tarduno, Cottrell, Watkeys et al. (2010). Geodynamo, solar wind, and magnetopause 3.4 to 3.45 billion years ago. Science 327, 1238-1240.

Record: <https://doi.org/10.1126/science.1183445>

- Earth's magnetic field has lasted at least 3.4 billion years.

Used in: `src/generation/systems/evolution/processes.ts`

### Taylor 1979

Taylor, F. W.; McCleese, D. J.; Diner, D. J. (1979). Polar clearing in the Venus clouds observed from the Pioneer Orbiter. Nature 279, 613-614.

Record: <https://doi.org/10.1038/279613a0>

*Note:* only the abstract was read.

- At 11.5 µm Venus is seen at the tops of its clouds.

Used in: `src/model/sensing/warmth.ts`

### Thejll 2014

Thejll, Flynn, Gleisner et al. (2014). The colour of the dark side of the Moon. Astronomy & Astrophysics 563, A38.

Open access: <https://arxiv.org/abs/1401.1994> · Record: <https://doi.org/10.1051/0004-6361/201322776>

*Repo caveat:* read for that figure only; slope from blue to green carried on into the red

- The Moon reddens sunlight by 0.26 magnitudes in B − V.

Used in: `src/model/surface/paint.ts`

### Thomas 2016

Thomas, Tajeddine, Tiscareno et al. (2016). Enceladus's measured physical libration requires a global subsurface ocean. Icarus 264, 37-47.

Open access: <https://arxiv.org/abs/1509.07555> · Record: <https://doi.org/10.1016/j.icarus.2015.08.037>

- Enceladus has an ocean under its ice.

Used in: `src/generation/systems/solarReference.ts`

### Tian 2013

Tian, Stanley (2013). Interior Structure of Water Planets: Implications for their Dynamo Source Regions. The Astrophysical Journal 768, 156.

Open access: <https://arxiv.org/abs/1304.0993> · Record: <https://doi.org/10.1088/0004-637x/768/2/156>

- In worlds rich in water, the shell of water that conducts makes the field (the game puts its top three quarters of the way out).

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### Tiscareno 2003

Tiscareno, Malhotra (2003). The dynamics of known Centaurs. The Astronomical Journal 126, 3122-3131.

Open access: <https://arxiv.org/abs/astro-ph/0211076> · Record: <https://doi.org/10.1086/379554>

- Centaurs stay among the planets a median of 9 million years.
- Source for scattered bodies that are among the planets (centaurs).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Tiscareno 2013

Tiscareno, Hedman, Burns et al. (2013). Compositions and origins of outer planet systems: insights from the Roche critical density. The Astrophysical Journal Letters 765, L28.

Open access: <https://arxiv.org/abs/1302.1253> · Record: <https://doi.org/10.1088/2041-8205/765/2/l28>

- The clumps in Uranus's rings have densities of 1200 kg/m^3 or more.
- Uranus's rings are dark centimetre to metre particles with little dust, much rockier than Saturn's.

Used in: `src/generation/scenarios/data/rings.ts`, `src/generation/systems/evolution/rings.ts`

### Tobie 2006

Tobie, Lunine, Sotin (2006). Episodic outgassing as the origin of atmospheric methane on Titan. Nature 440, 61-64.

Record: <https://doi.org/10.1038/nature04497>

- Titan's methane may be resupplied from inside in episodes.

Used in: `src/generation/systems/evolution/ices.ts`

### Trainer 2006

Trainer, Pavlov, DeWitt et al. (2006). Organic haze on Titan and the early Earth. PNAS 103, 18035-18042.

Open access: <https://pmc.ncbi.nlm.nih.gov/articles/PMC1838702/pdf/zpq18035.pdf> · Record: <https://doi.org/10.1073/pnas.0608561103>

*Repo caveat:* As commonly given; as commonly given

- Organic smog haze forms where methane is over a tenth of the CO2 or more and there is no oxygen to burn it.

Used in: `docs/guides/world-rendering.md`, `src/model/surface/clouds.ts`

### Turbet 2017

Turbet, Forget, Leconte et al. (2017). CO2 condensation is a serious limit to the deglaciation of Earth-like planets. Earth and Planetary Science Letters 476, 11-21.

Open access: <https://arxiv.org/abs/1703.04624> · Record: <https://doi.org/10.1016/j.epsl.2017.07.050>

- Liquid CO2 above 217 K sinks under any water ice.

Used in: `src/generation/systems/evolution/deposits/rules/ices.ts`

### Turbet 2019

Turbet, Ehrenreich, Lovis et al. (2019). The runaway greenhouse radius inflation effect: an observational diagnostic to probe water on Earth-sized planets and test the habitable zone concept. Astronomy & Astrophysics 628, A12.

Open access: <https://arxiv.org/abs/1906.03527> · Record: <https://doi.org/10.1051/0004-6361/201935585>

- Worlds past the runaway limit hold their water as a steam atmosphere until it escapes (runaway greenhouse).

Used in: `planning/notes/look-16c.md`

### Turbet 2020

Turbet, Bolmont, Ehrenreich et al. (2020). Revised mass-radius relationships for water-rich rocky planets more irradiated than the runaway greenhouse limit. Astronomy & Astrophysics 638, A41.

Open access: <https://arxiv.org/abs/1911.08878> · Record: <https://doi.org/10.1051/0004-6361/201937151>

- A steam atmosphere extends some hundreds of km round an Earth-like planet and thousands of km round a Mars-like one.
- On a light planet it stands far above the ground, so XUV is absorbed high up.
- Steam atmospheres (up to 27 kbar) are fitted by isothermal air of effective temperature T_eff under gravity falling with height, T_eff being a polynomial in steam mass fraction, gravity and stellar flux.
- The calculations stop at 0.1 Pa, what a transit shows.
- The fit is good to 10% for 1 to 30 Earth fluxes and 0.2 to 6 g; for stronger light T_eff rises as flux^0.14.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`

### Turcotte 1993

Turcotte (1993). An episodic hypothesis for Venusian tectonics. Journal of Geophysical Research: Planets 98, 17061-17068.

Record: <https://doi.org/10.1029/93je01775>

- Venus may have had episodic overturn of its surface.

Used in: `planning/notes/body-diversity.md`

### Turcotte 2014

Turcotte, Schubert (2014). Geodynamics (3rd ed.). Book.

Record: <https://doi.org/10.1017/cbo9780511843877>

*Note:* Book; record confirms authors, title and 2014; edition number as the repo gives it.

- Radiogenic heat production 4.5 Gyr ago was about four times today's.

Used in: `src/generation/systems/evolution/processes.ts`

### Tychoniec 2020

Tychoniec, Manara, Rosotti et al. (2020). Dust masses of young disks: constraining the initial solid reservoir for planet formation. Astronomy & Astrophysics 640, A19.

Open access: <https://arxiv.org/abs/2006.02812> · Record: <https://doi.org/10.1051/0004-6361/202037851>

- Embedded (Class 0 and I) disks hold several times more dust, with median dust masses of about 50 to 150 Earth masses.

Used in: `planning/sprint-16c.md`, `src/generation/systems/disk.ts`

## U

### Uehata 2022

Uehata, Terai, Ohtsuki et al. (2022). Size distribution of small Jupiter Trojans in the L5 swarm. The Astronomical Journal 163, 213.

Open access: <https://arxiv.org/abs/2204.08617> · Record: <https://doi.org/10.3847/1538-3881/ac5b6d>

- Jupiter Trojan cumulative size slope is 1.85.

Used in: `src/generation/scenarios/data/background.ts`

### USGS 70275619 (Gale manganese)

Gasda, Lanza, Meslin et al. (2024). Manganese-rich sandstones as an indicator of ancient oxic lake water conditions in Gale crater, Mars. Journal of Geophysical Research: Planets 129, e2023JE007923.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2023JE007923> · Record: <https://pubs.usgs.gov/publication/70275619>

*Note:* Repo cites only the USGS record number; it is this journal article.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Manganese in Gale crater points to strongly oxidising water on early Mars, though whether the air held oxygen is debated.

Used in: `planning/notes/deposit-rules.md`

### USGS SIR 2010-5070-J

Verplanck, Van Gosen, Seal et al. (2014). A deposit model for carbonatite and peralkaline intrusion-related rare earth element deposits. U.S. Geological Survey Scientific Investigations Report 2010-5070-J.

Open access: <https://pubs.usgs.gov/publication/sir20105070J>

*Note:* Published 2014 although the series number begins 2010.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Carbonatite rare-earth ores come from the mantle and are found on ocean islands as well as continents.

Used in: `planning/notes/deposit-rules.md`

### USGS Spectral Library 7

Kokaly, R. F.; Clark, R. N.; Swayze, G. A. et al. (2017). USGS Spectral Library Version 7. U.S. Geological Survey Data Series 1035.

Open access: <https://www.sciencebase.gov/catalog/item/586e8c88e4b0f5ce109fccae> · Record: <https://doi.org/10.3133/ds1035>

*Note:* the report wasn't read. Its spectra (`ASCIIdata_splib07a.zip`) were fetched, and one sample of each material averaged over our bands. That the data are CC0 is from a search extract.

- Reflectances of basalt, minerals, salts, sulfur, snow, plants and sea water from 0.2 to 2.5 µm and beyond.

Used in: `planning/notes/16e-bands.md`

### USGS uranium deposit geology

USGS publication record (1981). Geology and concepts of genesis of important types of uranium deposits.

Record: <https://www.usgs.gov/publications/geology-and-concepts-genesis-important-types-uranium-deposits>

*Note:* USGS record is dated March 1981 (an old source); authors not captured.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- No uranium ore older than about 2.8 billion years is known, and uranium ore history is tied to the rise of oxygen.

Used in: `planning/notes/deposit-rules.md`

## V

### Vallado textbook

Vallado, D. A. Fundamentals of Astrodynamics and Applications (textbook; 4th ed. 2013, Microcosm Press).

Record: <https://celestrak.org/software/vallado-sw.php>

*Note:* Repo gives no edition or year; 4th edition is one of several. Link is the companion software and errata page.

*Repo caveat:* Written from memory; should be checked against the book

- Textbook test values come from Vallado cases (state/element conversion, Kepler's equation, propagation).
- The universal Kepler equation is solved by Newton from Vallado's starting guesses.

Used in: `docs/guides/orbital.md`, `planning/notes/milestone-1-review.md`

### Vallance Jones 1974

Vallance Jones (1974). Aurora. D. Reidel, Geophysics and Astrophysics Monographs 9.

Record: <https://doi.org/10.1007/978-94-010-2099-2>

- Nitrogen aurora shows blue-violet N₂⁺ (391 and 428 nm) and, at the lower edge, crimson N₂ first positive bands.

Used in: `src/model/surface/aurora.ts`

### van de Hulst 1980

van de Hulst, H. C. (1980). Multiple Light Scattering: Tables, Formulas, and Applications. Academic Press.

Record: <https://shop.elsevier.com/books/multiple-light-scattering/van-de-hulst/978-0-12-710701-1>

*Note:* Two-volume book.

- Forward-scattering dust behaves like optical depth τ(1 − g) scattered isotropically, plus its absorption.

Used in: `src/app/render/bodyStyle.ts`

### Vance 2018

Vance, Panning, Stähler et al. (2018). Geophysical investigations of habitability in ice-covered ocean worlds. Journal of Geophysical Research: Planets 123, 180-205.

Open access: <https://arxiv.org/abs/1705.03999> · Record: <https://doi.org/10.1002/2017je005341>

- An ice I shell is never thicker than the column weighing 209.9 MPa (the ice I-ice III-water triple point, at 251 K); an ocean lies above that depth or not at all. Ganymede's limit is about 160 km down.
- High-pressure ices (ice V and VI, from about 0.35 GPa near 0 C) lie between the ocean and rock in Ganymede, Titan and Callisto but not in Europa or Enceladus.
- High-pressure ices form under a column of water and ice weighing the rock-floor pressure and seal off what is below from the surface; only ammonia above them can reach the surface.

Used in: `src/generation/systems/evolution/ices.ts`, `src/generation/systems/evolution/processes.ts`

### Vasavada 1999 (aurora)

Vasavada, Bouchez, Ingersoll et al. (1999). Jupiter's visible aurora and Io footprint. Journal of Geophysical Research: Planets 104, 27133-27142.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/1999JE001055> · Record: <https://doi.org/10.1029/1999je001055>

- Galileo's camera saw Jupiter's auroral ring from above at 80 to 300 kilorayleighs of visible light, which takes some 100 mW/m² of electrons.

Used in: `src/model/surface/aurora.ts`

### Vasavada 1999 (polar ice)

Vasavada, Paige, Wood (1999). Near-surface temperatures on Mercury and the Moon and the stability of polar ice deposits. Icarus 141, 179-193.

Record: <https://doi.org/10.1006/icar.1999.6175>

- Ice is stable in lunar polar craters below about 110 K.

Used in: `planning/notes/body-diversity.md`

### Vazan 2018

Vazan, Ormel, Noack et al. (2018). Contribution of the Core to the Thermal Evolution of Sub-Neptunes. The Astrophysical Journal 869, 163.

Open access: <https://iopscience.iop.org/article/10.3847/1538-4357/aaef33/pdf> · Record: <https://doi.org/10.3847/1538-4357/aaef33>

- Hydrogen keeps the rock under it molten for billions of years.

Used in: `src/generation/systems/evolution/onceMolten.ts`

### Verbiscer 2009

Verbiscer, Skrutskie, Hamilton (2009). Saturn's largest ring. Nature 461, 1098-1100.

Record: <https://doi.org/10.1038/nature08515>

- Phoebe has a dust ring; its dust is swept up by Iapetus's leading side and darkened it.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/state.ts`

### Vernazza 2021

Vernazza, Ferrais, Jorda et al. (2021). VLT/SPHERE imaging survey of the largest main-belt asteroids: final results and synthesis. Astronomy & Astrophysics 654, A56.

Open access: <https://www.aanda.org/articles/aa/pdf/2021/10/aa41781-21.pdf> · Record: <https://doi.org/10.1051/0004-6361/202141781>

*Repo caveat:* nothing was fitted to them

- Measured radius, density and shortest-to-longest axis ratio of large asteroids, e.g. 469.7 km, 2.161 g/cm³, 0.925; 255.5 km, 2.92 g/cm³, 0.79; 97.5 km, 3.18 g/cm³, 0.75.
- Shortest over longest axis of 22 large asteroids, used as a check (model within 0.08 of the mean in three size classes).
- The mean ratio of short to long axis by size was measured for 42 asteroids.

Used in: `planning/sprint-16d.md`, `src/model/system/shape.test.ts`, `src/model/system/shape.ts`

### Vidotto 2013

Vidotto, Jardine, Morin et al. (2013). Effects of M dwarf magnetic fields on potentially habitable planets. Astronomy & Astrophysics 557, A67.

Open access: <https://arxiv.org/abs/1306.4789> · Record: <https://doi.org/10.1051/0004-6361/201321504>

*Repo caveat:* checked as right

- A dipole field line reaching L radii comes down where sin²θ = 1/L, so the auroral ring is sized by the standoff distance.
- The plan states no fact from it; it only lists it among the cited sources.

Used in: `planning/sprint-16d.md`, `src/model/surface/aurora.ts`

### Villaver 2009

Villaver, Livio (2009). The orbital evolution of gas giant planets around giant stars. The Astrophysical Journal 705, L81-L85.

Open access: <https://arxiv.org/abs/0910.2396> · Record: <https://doi.org/10.1088/0004-637x/705/1/l81>

- A red giant's tides swallow heavier planets from farther out; Jupiters are swallowed out to about 3 AU.
- Tides drag a planet into an evolved star before the stellar surface reaches it.

Used in: `planning/sprint-16b.md`, `src/generation/systems/lateStar.ts`

### Visscher 2013

Visscher, Fegley (2013). Chemistry of impact-generated silicate melt-vapor debris disks. The Astrophysical Journal Letters 767, L12.

Open access: <https://arxiv.org/abs/1303.3905> · Record: <https://doi.org/10.1088/2041-8205/767/1/l12>

- Molten rock gives off 0.2 bar of its own vapour at 3000 K and 14 bar at 4000 K.

Used in: `src/generation/systems/evolution/processes.ts`

### Vladilo 2013

Vladilo, Murante, Silva et al. (2013). The habitable zone of Earth-like planets with different levels of atmospheric pressure. The Astrophysical Journal 767, 65.

Open access: <https://arxiv.org/abs/1302.4566> · Record: <https://doi.org/10.1088/0004-637x/767/1/65>

- Gives the Williams & Kasting 1997 scaling of latitudinal heat transport with pressure, heat capacity, molar mass and spin.

Used in: `src/generation/systems/evolution/capEdge.ts`

### Volk 2008

Volk, Malhotra (2008). The scattered disk as the source of the Jupiter family comets. The Astrophysical Journal 687, 714-725.

Open access: <https://arxiv.org/abs/0802.3913> · Record: <https://doi.org/10.1086/591839>

- 1 to 2e-10 of the scattered disc become Centaurs each year.
- The scattered disc loses only a tenth or two of its bodies per billion years.
- Source for scattered bodies that are among the planets (centaurs).

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Vos 1999

Vos, J. J.; van den Berg, T. J. T. P. (1999). Report on disability glare. CIE Collection 135, 1-9 (CIE 135/1).

**Likely.** Matched by its citation in other papers; no record of its own was opened.

- The CIE's total glare function, for a standard observer: light scattered inside the eye, from the middle of a point's image out to 100°.

*Note:* not read. The function is taken from McCann 2018, which prints it.

Used in: `src/model/sensing/glare.ts`

### Voyager and Juno pictures

Voyager and Juno pictures

**Not a single source.** Mission imagery; no particular image or paper named.

*Repo caveat:* counts by eye

- Most small storms on Jupiter are white ovals; about one in three is a brown barge, a long low in which the clouds have sunk, as in the northern belt.

Used in: `src/model/surface/kinds/giantFacts.ts`

## W

### W3C radio group

W3C Web Accessibility Initiative. Radio Group Pattern (ARIA Authoring Practices Guide).

Open access: <https://www.w3.org/WAI/ARIA/apg/patterns/radio/>

*Note:* Page opened, and this seen on it. The repo names only "the ARIA radio group".

- Tab goes to the chosen one of a group, and the arrow keys change the choice.

Used in: `src/app/ui/sensors/Choice.tsx`

### Walker 1981

Walker, Hays, Kasting (1981). A negative feedback mechanism for the long-term stabilization of Earth's surface temperature. Journal of Geophysical Research: Oceans 86, 9776-9782.

Record: <https://doi.org/10.1029/jc086ic10p09776>

- The carbonate-silicate thermostat: with liquid water and plate tectonics, weathering locks CO2 into rock and regulates surface temperature.

Used in: `src/generation/systems/evolution/processes.ts`

### Walter 2007

Walter, Marschner, Li et al. (2007). Microfacet models for refraction through rough surfaces. Eurographics Symposium on Rendering 2007, 195-206.

Open access: <https://www.cs.cornell.edu/~srm/publications/EGSR07-btdf.pdf> · Record: <https://doi.org/10.2312/EGWR/EGSR07/195-206>

*Repo caveat:* cited from general knowledge; not read

- Microfacet reflection model for rough surfaces, including a fit of Smith's shadowing term.
- Used for the glint of a star on a wind-roughened sea.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/app/render/bodyLight.ts`

### Wang 2025

Wang, Li, Roman et al. (2025). Internal Heat Flux and Energy Imbalance of Uranus. Geophysical Research Letters 52, e2025GL115660.

Open access: <https://arxiv.org/abs/2502.20722> · Record: <https://doi.org/10.1029/2025gl115660>

- Uranus gives off 0.078 W/m² of its own heat.

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### Ward Larson 1997

Ward Larson, Rushmeier, Piatko (1997). A visibility matching tone reproduction operator for high dynamic range scenes. IEEE Transactions on Visualization and Computer Graphics 3, 291-306.

Open access: <https://www.osti.gov/servlets/purl/486125> · Record: <https://doi.org/10.1109/2945.646233>

- A curve through Shlaer's measurements of 1937 of how fine an eye sees by the light it is used to (eq. 15).
- An eye gets used to what its middle, about 1° wide, looks at.

Used in: `src/model/sensing/eye.ts`

### Weinberger 2000

Weinberger, Seroussi, Sapiro (2000). The LOCO-I lossless image compression algorithm: principles and standardization into JPEG-LS. IEEE Transactions on Image Processing 9, 1309-1324.

Record: <https://doi.org/10.1109/83.855427>

*Note:* The repo names only LOCO-I.

- A pixel is well guessed by the median of its left and upper neighbours, a and b, and a + b − c: an edge is followed and a slope carried on.

Used in: `scripts/surfaces/packing.mjs`

### Weiss 2014

Weiss, Tikoo (2014). The lunar dynamo. Science 346, 1246753.

Record: <https://doi.org/10.1126/science.1246753>

- The Moon's core is 1 to 2% of its rock and iron, and made a magnetic field while young.
- The Moon's strong magnetic field ended by 3.56 billion years ago.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### West 2010

West, R.; Knowles, B.; Birath, E. et al. (2010). In-flight calibration of the Cassini imaging science sub-system cameras. Planetary and Space Science 58, 1475-1488.

Open access (the patterns): <https://pds-rings.seti.org/holdings/volumes/COISS_0xxx/COISS_0011/calib/xpsf/> · Record: <https://doi.org/10.1016/j.pss.2010.07.006>

*Note:* Opened, and the published patterns of the wide-angle camera through red, green and blue downloaded. The fit to them is ours: to 44% (rms) from 12 to 512 pixels.

- How Cassini's wide-angle camera spreads a point's light out to 1.8°: 2.9 to 4.7% of it is in the halo. Our fit is 243 of the light in a steradian in the middle, a shoulder at 4.18 mrad, and a fall by the power 2.5.

Used in: `src/foundation/content/telescopes.ts`, `src/model/sensing/sensing.test.ts`

### West 2011

West, Balloch, Dumont et al. (2011). The evolution of Titan's detached haze layer near equinox in 2009. Geophysical Research Letters 38.

Record: <https://doi.org/10.1029/2011gl046843>

- Titan's smog forms high up in a layer of its own.

Used in: `src/app/render/bodyStyle.ts`

### White 2025

White, Moore, Schenk et al. (2025). Large impact features on Ganymede and Callisto as revealed by geological mapping and morphometry. Icarus 426, 116357.

Open access: <https://arxiv.org/abs/2403.13912> · Record: <https://doi.org/10.1016/j.icarus.2024.116357>

*Repo caveat:* Ring spacing of 50 km is a guess

- Central pits and domes on icy craters show from some 50 km under a low sun.
- Craters on ice are shallower, with pits and domes, and basins sink to ringed scars.
- For 11 craters of Ganymede and Callisto 40 to 253 km wide: pit depth below crater floor 0.07 to 0.7 km, raised ground round it 0.5 to 1.2 km, dome height 0.4 to 1.4 km.
- The raised ground ends at 0.55 of crater radius; the pit is 0.18 of it in craters of 40 to 76 km, about 0.3 at 105 km and 0.4 from 170 km; a dome is 0.62 of its pit.

Used in: `docs/guides/world-rendering.md`, `planning/sprint-16d.md`, `src/model/surface/craters.ts`

### WICG Storage Buckets

Web Incubator Community Group. Storage Buckets (proposal and explainer).

Open access: <https://github.com/WICG/storage-buckets>

*Note:* The explainer was opened and searched, not read through.

- A site can keep its data in buckets, each with its own say on being kept and each cleared on its own.

Used in: `planning/sprint-16e.md`, `src/app/store/surfaceDb.ts`

### Widger 1976

Widger, Woodall (1976). Integration of the Planck blackbody radiation function. Bulletin of the American Meteorological Society 57, 1217-1219.

Record: <https://doi.org/10.1175/1520-0477(1976)057%3C1217:iotpbr%3E2.0.co;2>

- The share of a black body's light beyond a wavelength, as a sum that soon converges.

Used in: `src/model/sensing/light.ts`

### Wieczorek 2012

Wieczorek, Weiss, Stewart (2012). An impactor origin for lunar magnetic anomalies. Science 335, 1212-1215.

Record: <https://doi.org/10.1126/science.1214773>

- Metal thought to be an impactor's core lies under the Moon's 2400 km South Pole-Aitken basin.

Used in: `src/generation/systems/evolution/deposits/rules/facts.ts`

### Wienbruch 1995

Wienbruch, Spohn (1995). A self sustained magnetic field on Io? Planetary and Space Science 43, 1045-1057.

Record: <https://doi.org/10.1016/0032-0633(95)00039-8>

- Tidal heating warms the mantle and stops the core cooling, so a hot Io has no magnetic field.

Used in: `src/generation/systems/evolution/processes.ts`

### Wikipedia Airy disk

Wikipedia. Airy disk.

Open access: <https://en.wikipedia.org/wiki/Airy_disk>

*Note:* Page opened, and the section on the Gaussian seen; its number was not compared.

- The bright middle of a round mirror's pattern is nearly a Gaussian. The width given there is double the standard deviation of 0.42 × wavelength ÷ aperture.

Used in: `src/model/sensing/optics.ts`

### Wikipedia chloride deposits on Mars

Wikipedia. Chloride-bearing deposits on Mars.

Open access: <https://en.wikipedia.org/wiki/Chloride-bearing_deposits_on_Mars>

*Note:* Repo URL uses en.wikipedia.com, which redirects to en.wikipedia.org.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- Mars has about 640 chloride deposits, many in old lake basins.

Used in: `planning/notes/deposit-rules.md`

### Wikipedia CM chondrite

Wikipedia. CM chondrite.

Open access: <https://en.wikipedia.org/wiki/CM_chondrite>

*Note:* Repo URL is https://Www.wikipedia.org/wiki/CM_chondrite, which redirects to en.wikipedia.org.

*Repo caveat:* From searches in December 2026; figures from search extracts and abstracts, papers not read

- CM meteorites hold roughly 3 to 14% water and the CI group more, though measurements vary by a factor of two.

Used in: `planning/notes/deposit-rules.md`

### Williams 1997

Williams, Kasting (1997). Habitable planets with high obliquities. Icarus 129, 254-267.

Record: <https://doi.org/10.1006/icar.1997.5759>

*Note:* Repo takes it via Vladilo et al. 2013.

*Repo caveat:* taken from Vladilo et al. 2013

- Latitudinal heat transport scales with atmospheric pressure and heat capacity, and with molar mass and spin rate each to the power -2.

Used in: `src/generation/systems/evolution/capEdge.ts`

### Williams 2002

Williams, Pollard (2002). Earth-like worlds on eccentric orbits: excursions beyond the habitable zone. International Journal of Astrobiology 1, 61-69.

Record: <https://doi.org/10.1017/s1473550402001064>

- A planet on an eccentric orbit receives on average L/(4 pi a^2 sqrt(1-e^2)), i.e. 1/sqrt(1 - e²) times the flux of a circular orbit of the same semi-major axis; with an ocean or thick air the climate follows the average.
- Seasons are extreme on orbits of eccentricity at or above a threshold at which light at periapsis, (1+e)^2/(1-e)^2, is 3.4 times that at apoapsis.

Used in: `planning/notes/body-diversity.md`, `src/generation/systems/evolution/traits.ts`, `src/generation/systems/physical.ts`

### Worley 1996

Worley (1996). A cellular texture basis function. Proceedings of SIGGRAPH '96 (23rd annual conference), 291-294.

Open access: <https://dl.acm.org/doi/pdf/10.1145/237170.237267> · Record: <https://doi.org/10.1145/237170.237267>

- Cellular noise: points scattered one to a cube of a lattice divide space by which is nearest.

Used in: `src/model/surface/cells.ts`

### Wyatt 2007

Wyatt, Smith, Greaves et al. (2007). Transience of hot dust around Sun-like stars. The Astrophysical Journal 658, 569-583.

Open access: <https://arxiv.org/abs/astro-ph/0610102> · Record: <https://doi.org/10.1086/510999>

- A belt starts no nearer than where it would have ground itself away within its star's age (0.47 AU for the Sun).
- Maximum belt mass surviving collisional grinding: 1.4e-9 r^(13/3) (dr/r) D Q^(5/6) e^(-5/3) M*^(-4/3) t^(-1) Earth masses (r in AU, D largest diameter in km, t in Myr).
- With their strength, eccentricity and width the Sun's main belt comes out at 4e-4 Earth masses at 3 AU.

Used in: `docs/guides/generator.md`, `planning/sprint-16c.md`, `src/generation/systems/smallBodies.ts`

### Wyatt 2017

Wyatt, Bonsor, Jackson et al. (2017). How to design a planetary system for different scattering outcomes: giant impact sweet spot, maximizing exocomets, scattered discs. MNRAS 464, 3385-3407.

Open access: <https://arxiv.org/abs/1610.00714> · Record: <https://doi.org/10.1093/mnras/stw2633>

*Note:* Crossref year is 2016 (online); volume 464 is cited as 2017.

- A planet ejects bodies rather than accreting them when its escape speed exceeds its orbital speed (eq. 1, at 1 g/cm^3 density) and it has had time to do so (eq. 2).
- Only a heavy enough planet can fling bodies out into a scattered disk.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/background.ts`

### Wyman 2013

Wyman, Sloan, Shirley (2013). Simple analytic approximations to the CIE XYZ color matching functions. Journal of Computer Graphics Techniques 2(2), 1.

Open access: <https://jcgt.org/published/0002/02/01/paper.pdf> · Record: <https://jcgt.org/published/0002/02/01/>

- The CIE 1931 colour matching functions can be approximated by sums of lobes.

Used in: `src/model/surface/heat.ts`

### Wänke 1988

Wänke, Dreibus (1988). Chemical composition and accretion history of terrestrial planets. Philosophical Transactions of the Royal Society of London A 325, 545-557.

Record: <https://doi.org/10.1098/rsta.1988.0067>

- Mars is richer than Earth in phosphorus (mantle about 0.16% P2O5 against 0.02%) and sulfur.

Used in: `src/generation/systems/depositAnalogues.test.ts`

## X

### Xiao 2015

Xiao, Werner (2015). Size-frequency distribution of crater populations in equilibrium on the Moon. Journal of Geophysical Research: Planets 120, 2277-2292.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1002/2015JE004860> · Record: <https://doi.org/10.1002/2015je004860>

*Repo caveat:* cited via Minton et al. 2019

- Crater saturation density is 0.7 to 3.9% of the closest packing.

Used in: `src/generation/systems/evolution/craters.ts`

## Y

### Yang 2013

Yang, Cowan, Abbot (2013). Stabilizing cloud feedback dramatically expands the habitable zone of tidally locked planets. The Astrophysical Journal Letters 771, L45.

Open access: <https://arxiv.org/abs/1307.0515> · Record: <https://doi.org/10.1088/2041-8205/771/2/l45>

- On a tidally locked world air rises over the warm middle of the day side, and the cloud it carries out aloft thins on the way.
- On locked worlds with seas, clouds pile up in one bank where the sun is highest.

Used in: `src/model/surface/clouds.ts`, `src/model/surface/kinds/hycean.ts`

### Yoder 1979

Yoder (1979). How tidal heating in Io drives the Galilean orbital resonance locks. Nature 279, 767-770.

Record: <https://doi.org/10.1038/279767a0>

- Tidal migration captures moons into a resonant chain (Io, Europa, Ganymede at periods 1:2:4).

Used in: `planning/notes/body-diversity.md`

### Yoshida 2007

Yoshida, Nakamura (2007). Subaru Main Belt Asteroid Survey (SMBAS): size and color distributions of small main-belt asteroids. Planetary and Space Science 55, 1113-1125.

Record: <https://doi.org/10.1016/j.pss.2006.11.016>

*Repo caveat:* as quoted by Morbidelli et al. 2021

- Main-belt cumulative size slope is -1.29 near 1 to 2 km.

Used in: `src/generation/scenarios/data/belts.ts`

### Yoshida 2026

Yoshida, Terai, Ohtsuki (2026). Color and size distributions of small Jupiter Trojans. The Astronomical Journal 171, 240.

Open access: <https://arxiv.org/abs/2603.16485> · Record: <https://doi.org/10.3847/1538-3881/ae47e4>

- Jupiter has 260000 Trojans over 1 km in diameter.

Used in: `src/generation/scenarios/data/background.ts`

### Yue 2013

Yue, Johnson, Minton et al. (2013). Projectile remnants in central peaks of lunar impact craters. Nature Geoscience 6, 435-437.

Record: <https://doi.org/10.1038/ngeo1828>

- A quarter of the Moon's impacts are slow enough (under 12 km/s) to leave some of the impactor solid.

Used in: `src/generation/systems/evolution/deposits/rules/facts.ts`

## Z

### Zahnle 1986

Zahnle, K. J.; Kasting, J. F. (1986). Mass fractionation during transonic escape and implications for loss of water from Mars and Venus. Icarus 68, 462-480.

Record: <https://doi.org/10.1016/0019-1035(86)90051-5>

*Repo caveat:* cited via Luger & Barnes 2015

- The binary diffusion coefficient of hydrogen through oxygen is b = 4.8 x 10^19 T^0.75 per m per s, used at 400 K.

Used in: `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### Zahnle 2003

Zahnle, Schenk, Levison et al. (2003). Cratering rates in the outer Solar System. Icarus 163, 263-289.

Record: <https://doi.org/10.1016/s0019-1035(03)00048-4>

- A giant's moons get the giant's gravitational focusing of impactors.
- Gravity focuses impactors by 1 + v_esc²/v∞²; for a moon also by its planet's pull at the moon's distance, 2 v_orb².
- Typical impact speed on a moon: v² = v∞² + 3 v_orb² + v_esc² (12.4 km/s on the Moon, as computed in the repo).
- Ecliptic comets meet giant planets at about 5 km/s at Jupiter and 3 km/s at Saturn.
- Impact speeds on Ganymede, Callisto and Titan are 19.7, 15.3 and 10.7 km/s (typical: about 20, 15 and 10.5 km/s).
- Europa has no impact basin, and Ganymede and Callisto have far fewer than fell on them, because flowing ice (and impacts) erase basins.
- Europa's surface is 40 to 90 Myr old, Ganymede's grooved terrain about 2 Gyr and Callisto's about 4 Gyr.
- Source for cratering rates in the outer Solar System, used to read surface ages; Uranian coronae and Ariel's plains may be under 1 Gyr old, with wide errors.

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/ices.test.ts`, `src/generation/systems/evolution/processes.ts`, `src/generation/systems/impactRate.ts`, `src/generation/systems/solarReference.ts`

### Zahnle 2014

Zahnle, Korycansky, Nixon (2014). Transient climate effects of large impacts on Titan. Icarus 229, 378-391.

Record: <https://doi.org/10.1016/j.icarus.2013.11.006>

- Impact erosion versus delivery: Titan (impacts about 10.5 km/s, escape speed 2.64 km/s) keeps its air; Ganymede (about 20 vs 2.74 km/s) and Callisto (about 15 vs 2.44 km/s) do not.
- Titan keeps about 1 to 2 bar of nitrogen; impacts strip moons' air (impact shoreline).

Used in: `planning/notes/body-diversity.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.ts`

### Zahnle 2017

Zahnle, Catling (2017). The cosmic shoreline: the evidence that escape determines which planets have atmospheres, and what this may mean for Proxima Centauri b. The Astrophysical Journal 843, 122.

Open access: <https://arxiv.org/abs/1702.03386> · Record: <https://doi.org/10.3847/1538-4357/aa7846>

*Repo caveat:* cited without year; taken to be Zahnle & Catling 2017; shoreline constant read off their Fig. 2

- Cosmic shoreline (XUV received against escape speed): a body keeps air while its escape speed to the fourth power is above a constant times the XUV it has received.
- It keeps air while XUV received relative to Earth's is under (v_esc / shoreline speed)^4; their line, drawn by eye through Mars, gives I_xuv = 10^-6 at 0.2 km/s, so 6.3 km/s at I = 1.
- I_xuv/I_Earth = (v_esc / 6.32 km/s)^4, with Mars on the line.
- Energy-limited hydrogen escape is Mdot = eta pi R^3 F_xuv / (G M) (eq. 28), used with efficiency 0.1.
- Impact shoreline: a moon keeps air while the typical impact speed on it is under a set multiple of its escape speed; air is stripped by fast impacts.
- The Sun's XUV today is 4.6 erg s^-1 cm^-2 at 1 AU.
- The same XUV decay law with saturation time 0.1 Gyr; a saturated L_x of 1.6e30 erg/s gives today's XUV flux within 10%.

Used in: `docs/guides/generator.md`, `planning/notes/body-diversity.md`, `planning/sprint-15.md`, `planning/sprint-16c.md`, `src/generation/systems/evolution/processes.test.ts`, `src/generation/systems/evolution/processes.ts`, `src/generation/systems/evolution/star.ts`

### Zeng 2016

Zeng, Sasselov, Jacobsen (2016). Mass-radius relation for rocky planets based on PREM. The Astrophysical Journal 819, 127.

Open access: <https://arxiv.org/abs/1512.08827> · Record: <https://doi.org/10.3847/0004-637x/819/2/127>

*Note:* Some repo cites say 'Zeng 2016 and 2017'; the 2017 paper is a separate entry.

*Repo caveat:* checked as right

- A rocky planet's core size can be found from its density.
- Solid planet radius: R = (1.07 - 0.21 x core mass fraction) x M^(1/3.7), in Earth units.
- Source for planet radii (mass-radius relation).
- The plan states no fact from it; it only lists it among the cited sources.

Used in: `docs/guides/generator.md`, `planning/sprint-16d.md`, `src/generation/systems/physical.ts`, `src/model/surface/aurora.ts`

### Zeng 2017

Zeng, Jacobsen (2017). A simple analytical model for rocky planet interiors. The Astrophysical Journal 837, 164.

Open access: <https://arxiv.org/abs/1606.03522> · Record: <https://doi.org/10.3847/1538-4357/aa6218>

- A core's share of the planet's radius is near the square root of its share of the mass.

Used in: `src/generation/systems/evolution/fieldStrength.ts`, `src/model/surface/aurora.ts`

### Zhang 2007

Zhang, Zerubia, Olivo-Marin (2007). Gaussian approximations of fluorescence microscope point-spread function models. Applied Optics 46, 1819-1829.

Record: <https://doi.org/10.1364/ao.46.001819>

- A Gaussian with a standard deviation of 0.42 × wavelength ÷ aperture fits the bright middle of a round mirror's pattern best.

Used in: `src/model/sensing/optics.ts`

### Zhu 2019

Zhu, Artemieva, Morbidelli et al. (2019). Reconstructing the late-accretion history of the Moon. Nature 571, 226-229.

Open access: <https://arxiv.org/abs/2011.13682> · Record: <https://doi.org/10.1038/s41586-019-1359-0>

**Likely.** Repo gives only 'Zhu et al. 2019'; chosen by judgment over Zhu, Wünnemann, Potter et al. 2019 (JGR Planets 124, 2117, on nearside-farside asymmetry). A press release on the Nature paper speaks of about 200 predicted versus 40-50 known basins, not ten times as many.

- The Moon has about 50 basins rather than ten times as many because early ones were not preserved.

Used in: `src/generation/systems/impactRate.ts`

### Zimmer 2000

Zimmer et al. (2000). Subsurface oceans on Europa and Callisto: constraints from Galileo magnetometer observations. Icarus 147, 329-347.

Record: <https://doi.org/10.1006/icar.2000.6456>

*Note:* Crossref record lists only Zimmer as author (incomplete).

*Repo caveat:* probable; not counted

- Callisto probably has a subsurface ocean under its ice.

Used in: `planning/notes/look-16c.md`, `src/generation/systems/solarReference.ts`

### Zolotov 2001

Zolotov, Shock (2001). Composition and stability of salts on the surface of Europa and their oceanic origin. Journal of Geophysical Research: Planets 106, 32815-32827.

Open access: <https://onlinelibrary.wiley.com/doi/pdfdirect/10.1029/2000JE001413> · Record: <https://doi.org/10.1029/2000je001413>

- Sulfates may outweigh table salt in Europa's ocean (the game leaves them out).

Used in: `src/generation/systems/evolution/salt.ts`

### Zuluaga 2013

Zuluaga, Bustamante, Cuartas et al. (2013). The influence of thermal evolution in the magnetic protection of terrestrial planets. The Astrophysical Journal 770, 23.

Open access: <https://arxiv.org/abs/1304.2909> · Record: <https://doi.org/10.1088/0004-637x/770/1/23>

- A tangled dynamo keeps at most 0.35 of its field as a dipole, which goes as that share to the power 11/10 in the whole dynamo's (eqs. 30 and 31).
- Liquid iron expands by 1.4e-5 /K and takes 850 J/(kg K) (table 1).

Used in: `src/generation/systems/evolution/fieldStrength.ts`

### ZWO ASI6200

ZWO (2021). ASI6200 Manual, revision 1.4.

Open access: <https://i.zwoastro.com/zwo-website/manuals/ASI6200_Manual_EN_v1.4.pdf>

*Note:* Read for these figures.

- A full-frame camera, 36 × 24 mm, with the Sony IMX455 sensor: pixels of 3.76 µm, exposures of 32 µs to 2,000 s.

Used in: `src/foundation/content/telescopes.ts`

### ZWO ASI6200 page

ZWO. ASI6200, product page.

Open access: <https://www.zwoastro.com/product/asi6200>

*Note:* Page opened, and the figure seen in its table, for the later model (P25). Shops give from 2 to 9 for the camera.

- The ASI6200 takes 6.3 frames a second.

Used in: `src/foundation/content/telescopes.ts`

## O

### Öpik (law)

Öpik's law

**Not a single source.** A general law (log-uniform separations); repo names no publication.

*Repo caveat:* named only; no year or publication given

- Binary separations are log-uniformly distributed (used from 100 to 1,000 AU).

Used in: `planning/sprint-16b.md`, `src/generation/systems/companion.ts`

### Öpik 1951

Öpik, E. J. (1951). Collision probabilities with the planets and the distribution of interplanetary matter. Proceedings of the Royal Irish Academy, Section A 54, 165-199.

Record: <https://ui.adsabs.harvard.edu/abs/1951PRIA...54..165O/abstract>

*Note:* Confirmed through web search of the ADS record; no DOI.

- A body's chance of hitting a planet goes as its encounter speed over the volume it roams.

Used in: `src/generation/systems/drifters.ts`

## C

### Ćuk 2012

Ćuk, Stewart (2012). Making the Moon from a fast-spinning Earth: a giant impact followed by resonant despinning. Science 338, 1047-1052.

Record: <https://doi.org/10.1126/science.1225542>

- A proposed Moon-forming impactor: small and fast, 0.026 of the planet's mass.

Used in: `src/generation/systems/bombardment.ts`
