# Sprint 16c: detailed body statistics for the look

Written during the look at part 1 of [sprint-16c.md](../sprint-16c.md) ([look-16c.md](look-16c.md)), because one "plain moon" share was not granular enough. These are the numbers only; the look's questions are answered there, not here.

## How to run it

`npm run systems -- --detail --count 1000` (seed-1 to seed-1000 by default; `--from`, `--prefix` as for the plain report). It takes about five seconds and prints:

- **Per system**, by quintiles (nearest rank: min, 20%, 40%, 60%, 80%, max, and the mean): materials present (any grade) and rich, on planets and moons only ("p+m") and on all bodies (with asteroids, comets and dwarf planets); planets of each kind and each surface; moons of each origin (all moons) and stepped moons of each origin and surface.
- **Systems holding each material**: the share of systems with it, any and rich, p+m and all. Ungraded materials have no rich share.
- **Per planet**: kind, surface, traits, processes going on now, air (none, thin under 0.1 bar, thick, or a giant's envelope), main gas, ocean and volcanism, over all planets and over those with a surface; planets with at least one moon of each origin, and moons per planet, by kind.
- **Per stepped moon** (above 10¹⁹ kg): the same rows, by origin and by radius (under 400 km, 400 to 1 000, 1 000 to 2 000, over 2 000).
- **Profiles**: the 25 most common profiles of planets with a surface and of stepped moons (surface, air and main gas, ocean, volcanic, traits), then every Solar System profile with its generated share.

The code is `src/generation/systems/detailStats.ts` (from the summaries, apart from `rowOf`); the Solar System is `src/generation/systems/solarReference.ts`, hand-classified.

## The Solar System column

The real bodies have no `WorldFacts`, so `solarReference.ts` classifies each planet and the twenty moons of planets above 10¹⁹ kg in the generator's terms. Its file comment gives the sources; in brief:

- **Confirmed facts only**, as the look note's comparison: oceans under ice on Europa, Ganymede, Enceladus and Titan; the probable ones (Callisto, Dione, Mimas, Ariel, Umbriel, Titania, Oberon, Triton) are not counted, nor Venus's probable volcanism. Counted with them, ocean under ice would be 60% of the Solar System's stepped moons, not 20%.
- **Only the traits the generator makes so far.** Magnetic fields (Mercury, Earth, Ganymede) are second-half traits and left out.
- **In the generator's words.** `volcanic` is rock volcanism (not Enceladus's plumes or Triton's geysers); `icy` is ice renewed within 1 Gyr (Europa, Enceladus, Titan, Triton), `cratered-ice` older (Ganymede's grooved terrain, Miranda's coronae and Ariel's plains are counted old, though their ages have wide errors); air under 1 µbar is none (Io's SO₂), so Triton's 14 µbar of nitrogen is thin air. Titan's methane, which must be resupplied, counts as `methane-outgassing`.
- **Choices on traits.** Callisto is counted `unlayered`, as the look's Callistos, though Galileo's gravity says partly separated. Layering of moons without gravity data is a guess: Tethys, Iapetus, Miranda, Proteus and Nereid unlayered, the Uranian four layered. The Uranian moons and Triton have `extreme-seasons` (Uranus's 98° tilt; Triton's subsolar latitude reaches 50°), which the generator can't give a moon, as it takes a large moon's tilt as 0. Iapetus (Phoebe's dust) and Callisto are dark-leading, as are Titania and Oberon (reddened by the irregular moons' dust); Europa, Ganymede, Tethys, Dione and Rhea dark-trailing; Mimas and Enceladus, frosted by the E ring, neither. Only Mimas–Tethys, Enceladus–Dione and the Laplace three are `resonant` (Titan's 4 : 3 with Hyperion is with a moon under 10¹⁹ kg).
- **Moons per planet** count moons of 5 km radius or more, the generator's smallest captured moon: 88 in all (the irregulars' radii rest on assumed albedos, so the captured counts are approximate). Regular moons are disk moons (Proteus too); the irregulars, Triton and Nereid captured; the Moon, Phobos and Deimos impact moons (the last two as Canup & Salmon 2018).
- **Materials** are judged from the deposit rules' table (`planning/notes/deposit-rules.md`), not measured: sprint 16's analogue tests give shares of runs for a few bodies, not per-body deposits. Planets and moons hold 14 of the 15 (no iron-nickel: no unmelted stony moon), rich in six (light metals from the Moon's maria; sulfides, rare earths, uranium, platinum and phosphate from Earth); with the asteroids, all 15 and rich iron-nickel too. Rich ammonia, which needs a nearly frozen brine, isn't counted.

A Solar System cell is one sample: a share of 1 system is 0% or 100%, and a "Sol" spread is the system's own count (for planets by kind, the mean over that kind).

## The tables, seed-1 to seed-1000

```
1000 systems: 9239 planets, 5799 stepped moons (above 1e19 kg) and 3709 smaller moons. Solar System: 8 planets, 20 stepped moons, 68 smaller moons of 5 km radius or more.

Per system                        min      20%      40%      60%      80%      max     mean      Sol
materials, planets+moons            4       11       12       12       13       14    11.46       14
  rich                              0        0        1        1        2        5     1.16        6
materials, all bodies               5       12       13       13       14       15    12.72       15
  rich                              0        0        1        2        3        7     1.84        7
planets                             2        8        9       10       11       14     9.24        8
  rocky                             0        2        3        4        6        9     3.79        4
  icy                               0        1        1        2        4        9     2.17        0
  sub-neptune                       0        0        1        2        3        6     1.78        0
  ice-giant                         0        0        0        1        1        3     0.73        2
  gas-giant                         0        0        0        1        1        5     0.76        2
  surface gaseous                   0        1        3        4        5        9     3.27        4
  surface molten                    0        0        0        0        0        2     0.10        0
  surface volcanic                  0        0        1        2        3        8     1.75        0
  surface cratered                  0        0        0        1        3        8     1.24        1
  surface desert                    0        0        0        0        0        3     0.12        2
  surface ocean                     0        0        0        0        0        1     0.05        0
  surface continental               0        0        0        0        1        3     0.43        1
  surface icy                       0        0        1        2        3        9     1.82        0
  surface cratered-ice              0        0        0        0        1        8     0.45        0
  surface hycean                    0        0        0        0        0        1     0.00        0
moons                               0        2        6       11       17       33     9.51       88
  disk                              0        0        4        7       10       21     5.23       50
  impact                            0        0        0        0        1        3     0.42        3
  capture                           0        1        2        4        7       17     3.86       35
  smaller (no world)                0        1        2        4        6       15     3.71       68
stepped moons                       0        0        4        7       10       21     5.80       20
  disk                              0        0        4        7       10       21     5.23       17
  impact                            0        0        0        0        1        3     0.42        1
  capture                           0        0        0        0        0        3     0.15        2
  surface volcanic                  0        0        0        0        0        2     0.04        1
  surface cratered                  0        0        0        0        1       16     0.62        1
  surface desert                    0        0        0        0        0        1     0.00        0
  surface ocean                     0        0        0        0        0        5     0.01        0
  surface continental               0        0        0        0        0        1     0.00        0
  surface icy                       0        0        0        0        1        9     0.41        4
  surface cratered-ice              0        0        3        6        9       17     4.73       14

Systems holding each material
                                      p+m     p+m rich          all     all rich      Sol p+m Sol p+m rich      Sol all Sol all rich
  of                                 1000         1000         1000         1000            1            1            1            1
water ice                           99.8%            -        99.9%            -       100.0%            -       100.0%            -
carbon dioxide                      98.8%            -        99.5%            -       100.0%            -       100.0%            -
methane                             80.4%            -        82.3%            -       100.0%            -       100.0%            -
ammonia                             97.8%         9.1%        99.4%         9.1%       100.0%         0.0%       100.0%         0.0%
nitrogen                            91.6%            -        91.6%            -       100.0%            -       100.0%            -
carbonaceous rock                   86.6%            -       100.0%            -       100.0%            -       100.0%            -
silicate rock                       95.7%            -        99.0%            -       100.0%            -       100.0%            -
iron-nickel                         17.0%         0.0%        81.6%        40.7%         0.0%         0.0%       100.0%       100.0%
light-metal ore                     29.6%         9.4%        29.6%         9.4%       100.0%       100.0%       100.0%       100.0%
sulfide ore                         85.1%        44.4%        85.1%        44.4%       100.0%       100.0%       100.0%       100.0%
rare-earth ore                      87.1%        17.8%        87.1%        17.8%       100.0%       100.0%       100.0%       100.0%
uranium ore                         87.2%         3.6%        87.2%         3.6%       100.0%       100.0%       100.0%       100.0%
platinum-group ore                   3.8%         3.8%        43.0%        30.7%       100.0%       100.0%       100.0%       100.0%
phosphate                           87.6%        28.2%        87.6%        28.2%       100.0%       100.0%       100.0%       100.0%
salts                               98.2%            -        99.5%            -       100.0%            -       100.0%            -

Planets
                                      all      surface      Sol all  Sol surface
  of                                 9239         5968            8            4
kind rocky                          41.1%        63.6%        50.0%       100.0%
kind icy                            23.5%        36.4%         0.0%         0.0%
kind sub-neptune                    19.2%         0.0%         0.0%         0.0%
kind ice-giant                       8.0%         0.0%        25.0%         0.0%
kind gas-giant                       8.2%         0.0%        25.0%         0.0%
surface gaseous                     35.4%         0.0%        50.0%         0.0%
surface molten                       1.1%         1.7%         0.0%         0.0%
surface volcanic                    18.9%        29.3%         0.0%         0.0%
surface cratered                    13.4%        20.8%        12.5%        25.0%
surface desert                       1.3%         2.0%        25.0%        50.0%
surface ocean                        0.5%         0.8%         0.0%         0.0%
surface continental                  4.7%         7.2%        12.5%        25.0%
surface icy                         19.7%        30.6%         0.0%         0.0%
surface cratered-ice                 4.9%         7.6%         0.0%         0.0%
surface hycean                       0.0%         0.0%         0.0%         0.0%
trait layered                       35.6%        39.8%         0.0%         0.0%
trait partly-layered                 0.6%         1.0%         0.0%         0.0%
trait unlayered                      0.5%         0.7%         0.0%         0.0%
trait hazy                           3.1%         4.8%         0.0%         0.0%
trait extreme-seasons                1.5%         2.3%         0.0%         0.0%
trait ice-stripped                   3.3%         5.1%         0.0%         0.0%
now ice-vaporising                   0.0%         0.0%         0.0%         0.0%
now water-escaping                   0.1%         0.2%         0.0%         0.0%
now envelope-escaping                0.0%         0.0%         0.0%         0.0%
now methane-outgassing               3.1%         4.8%         0.0%         0.0%
air none                            30.8%        47.6%        12.5%        25.0%
air thin                            12.8%        19.8%        12.5%        25.0%
air thick                           21.0%        32.6%        25.0%        50.0%
air envelope                        35.4%         0.0%        50.0%         0.0%
main gas hydrogen                   35.4%         0.0%        50.0%         0.0%
main gas carbon-dioxide             13.4%        20.7%        25.0%        50.0%
main gas nitrogen                   18.9%        29.2%        12.5%        25.0%
main gas water                       1.5%         2.4%         0.0%         0.0%
ocean none                          72.7%        57.8%        87.5%        75.0%
ocean surface                        5.2%         8.0%        12.5%        25.0%
ocean under-ice                     22.1%        34.1%         0.0%         0.0%
ocean under-hydrogen                 0.0%         0.0%         0.0%         0.0%
volcanic                            24.1%        37.3%        12.5%        25.0%

Planets with at least one moon
                                      all        rocky          icy  sub-neptune    ice-giant    gas-giant
  of                                 9239         3793         2174         1776          735          761
any moon                            26.2%         4.2%        21.9%        20.2%       100.0%        91.1%
disk moon                           14.4%         0.0%         0.0%         0.0%        90.5%        87.3%
impact moon                          4.5%         1.8%         9.3%         8.2%         0.0%         0.0%
capture moon                        19.1%         2.4%        12.6%        12.0%        83.0%        75.6%
any stepped moon                    20.3%         2.2%         9.3%         9.1%       100.0%        91.1%
stepped disk moon                   14.4%         0.0%         0.0%         0.0%        90.5%        87.3%
stepped impact moon                  4.5%         1.8%         9.3%         8.2%         0.0%         0.0%
stepped capture moon                 1.6%         0.3%         0.0%         1.0%         9.5%         5.8%

Planets with at least one moon, Solar System
                                      all        rocky          icy  sub-neptune    ice-giant    gas-giant
  of                                    8            4            0            0            2            2
any moon                            75.0%        50.0%            -            -       100.0%       100.0%
disk moon                           50.0%         0.0%            -            -       100.0%       100.0%
impact moon                         25.0%        50.0%            -            -         0.0%         0.0%
capture moon                        50.0%         0.0%            -            -       100.0%       100.0%
any stepped moon                    62.5%        25.0%            -            -       100.0%       100.0%
stepped disk moon                   50.0%         0.0%            -            -       100.0%       100.0%
stepped impact moon                 12.5%        25.0%            -            -         0.0%         0.0%
stepped capture moon                12.5%         0.0%            -            -        50.0%         0.0%

Moons per planet                  min      20%      40%      60%      80%      max     mean      Sol
all: all moons                      0        0        0        0        1       10     1.03       11
  disk                              0        0        0        0        0        6     0.57     6.25
  impact                            0        0        0        0        0        1     0.05     0.38
  capture                           0        0        0        0        0        5     0.42     4.38
  stepped disk                      0        0        0        0        0        6     0.57     2.13
  stepped impact                    0        0        0        0        0        1     0.05     0.13
  stepped capture                   0        0        0        0        0        3     0.02     0.25
rocky: all moons                    0        0        0        0        0        2     0.05     0.75
  impact                            0        0        0        0        0        1     0.02     0.75
  capture                           0        0        0        0        0        2     0.04        0
  stepped impact                    0        0        0        0        0        1     0.02     0.25
  stepped capture                   0        0        0        0        0        2     0.00        0
icy: all moons                      0        0        0        0        1        2     0.28        -
  impact                            0        0        0        0        0        1     0.09        -
  capture                           0        0        0        0        0        2     0.19        -
  stepped impact                    0        0        0        0        0        1     0.09        -
sub-neptune: all moons              0        0        0        0        1        2     0.26        -
  impact                            0        0        0        0        0        1     0.08        -
  capture                           0        0        0        0        0        2     0.18        -
  stepped impact                    0        0        0        0        0        1     0.08        -
  stepped capture                   0        0        0        0        0        1     0.01        -
ice-giant: all moons                1        4        5        6        8       10     5.86    21.50
  disk                              0        4        4        4        5        6     3.78    12.50
  capture                           0        1        2        3        4        5     2.09        9
  stepped disk                      0        4        4        4        5        6     3.78        3
  stepped capture                   0        0        0        0        0        1     0.10        1
gas-giant: all moons                0        4        5        6        7        9     5.17       21
  disk                              0        2        3        4        4        5     3.22    12.50
  capture                           0        0        1        2        3        5     1.94     8.50
  stepped disk                      0        2        3        4        4        5     3.22     5.50
  stepped capture                   0        0        0        0        0        3     0.07        0

Stepped moons
                                      all         disk       impact      capture        r<400     400-1000    1000-2000       r>2000
  of                                 5799         5230          417          152          142         2950         2043          664
surface volcanic                     0.7%         0.7%         1.2%         0.0%         0.7%         0.3%         1.0%         1.4%
surface cratered                    10.6%         9.3%        18.0%        36.2%        69.7%         9.8%         9.3%         6.0%
surface desert                       0.1%         0.0%         0.5%         0.0%         0.0%         0.0%         0.0%         0.5%
surface ocean                        0.1%         0.1%         0.0%         0.7%         0.0%         0.0%         0.3%         0.0%
surface continental                  0.0%         0.0%         0.2%         0.0%         0.0%         0.0%         0.0%         0.2%
surface icy                          7.0%         6.7%        13.7%         0.7%         2.1%         4.6%         6.3%        20.9%
surface cratered-ice                81.5%        83.3%        66.4%        62.5%        27.5%        85.4%        83.1%        71.1%
trait resonant                      15.9%        17.6%         0.0%         0.0%         9.2%        13.7%        20.2%        14.0%
trait tidally-heated                 2.3%         2.6%         0.0%         0.0%         1.4%         1.1%         3.4%         4.8%
trait heated-once                    1.1%         1.2%         0.0%         0.0%         0.0%         0.7%         1.5%         1.2%
trait layered                       13.9%        14.2%         5.3%        27.0%         4.2%         6.7%        22.1%        22.3%
trait partly-layered                50.8%        52.8%        30.7%        35.5%        28.2%        61.1%        41.0%        39.8%
trait unlayered                     23.2%        23.4%        29.0%         1.3%         4.2%        22.4%        25.3%        24.5%
trait dark-leading                  20.0%        20.7%         0.0%        49.3%         3.5%        17.8%        25.1%        17.9%
trait dark-trailing                 32.2%        35.1%         0.0%        19.1%         0.7%        14.5%        56.9%        41.6%
trait sulfur-stained                 0.7%         0.7%         0.0%         0.0%         0.0%         0.3%         1.0%         1.1%
trait hazy                           0.2%         0.0%         2.4%         0.0%         0.0%         0.0%         0.0%         1.7%
trait thawed                         0.1%         0.1%         0.0%         0.7%         0.0%         0.0%         0.3%         0.0%
trait ice-stripped                   0.5%         0.6%         0.0%         0.0%         7.7%         0.6%         0.0%         0.0%
now ice-vaporising                   0.0%         0.0%         0.2%         0.0%         0.0%         0.0%         0.0%         0.2%
now water-escaping                   0.0%         0.0%         0.2%         0.0%         0.0%         0.0%         0.0%         0.2%
now methane-outgassing               0.2%         0.0%         2.4%         0.0%         0.0%         0.0%         0.0%         1.7%
air none                            96.4%        99.5%        56.4%        98.7%       100.0%       100.0%        98.1%        74.7%
air thin                             2.8%         0.3%        34.8%         0.7%         0.0%         0.0%         1.7%        19.4%
air thick                            0.8%         0.1%         8.9%         0.7%         0.0%         0.0%         0.2%         5.9%
main gas carbon-dioxide              0.1%         0.0%         0.7%         0.0%         0.0%         0.0%         0.0%         0.6%
main gas nitrogen                    2.5%         0.2%        32.9%         0.7%         0.0%         0.0%         0.4%        20.8%
main gas water                       1.0%         0.3%        10.1%         0.7%         0.0%         0.0%         1.5%         3.9%
ocean none                          88.9%        88.9%        87.1%        94.1%       100.0%        95.9%        83.2%        72.7%
ocean surface                        0.1%         0.1%         0.2%         0.7%         0.0%         0.0%         0.3%         0.2%
ocean under-ice                     11.0%        11.0%        12.7%         5.3%         0.0%         4.1%        16.4%        27.1%
volcanic                             0.9%         0.8%         2.9%         0.0%         0.7%         0.3%         1.2%         2.4%

Stepped moons, Solar System
                                      all         disk       impact      capture        r<400     400-1000    1000-2000       r>2000
  of                                   20           17            1            2            5            8            4            3
surface volcanic                     5.0%         5.9%         0.0%         0.0%         0.0%         0.0%        25.0%         0.0%
surface cratered                     5.0%         0.0%       100.0%         0.0%         0.0%         0.0%        25.0%         0.0%
surface icy                         20.0%        17.6%         0.0%        50.0%        20.0%         0.0%        50.0%        33.3%
surface cratered-ice                70.0%        76.5%         0.0%        50.0%        80.0%       100.0%         0.0%        66.7%
trait resonant                      35.0%        41.2%         0.0%         0.0%        40.0%        25.0%        50.0%        33.3%
trait tidally-heated                15.0%        17.6%         0.0%         0.0%        20.0%         0.0%        50.0%         0.0%
trait layered                       50.0%        52.9%         0.0%        50.0%        40.0%        62.5%        50.0%        33.3%
trait partly-layered                10.0%        11.8%         0.0%         0.0%         0.0%        12.5%         0.0%        33.3%
trait unlayered                     30.0%        29.4%         0.0%        50.0%        60.0%        25.0%         0.0%        33.3%
trait dark-leading                  20.0%        23.5%         0.0%         0.0%         0.0%        37.5%         0.0%        33.3%
trait dark-trailing                 25.0%        29.4%         0.0%         0.0%         0.0%        37.5%        25.0%        33.3%
trait sulfur-stained                 5.0%         5.9%         0.0%         0.0%         0.0%         0.0%        25.0%         0.0%
trait hazy                           5.0%         5.9%         0.0%         0.0%         0.0%         0.0%         0.0%        33.3%
trait extreme-seasons               30.0%        29.4%         0.0%        50.0%        20.0%        50.0%        25.0%         0.0%
now methane-outgassing               5.0%         5.9%         0.0%         0.0%         0.0%         0.0%         0.0%        33.3%
air none                            90.0%        94.1%       100.0%        50.0%       100.0%       100.0%        75.0%        66.7%
air thin                             5.0%         0.0%         0.0%        50.0%         0.0%         0.0%        25.0%         0.0%
air thick                            5.0%         5.9%         0.0%         0.0%         0.0%         0.0%         0.0%        33.3%
main gas nitrogen                   10.0%         5.9%         0.0%        50.0%         0.0%         0.0%        25.0%        33.3%
ocean none                          80.0%        76.5%       100.0%       100.0%        80.0%       100.0%        75.0%        33.3%
ocean under-ice                     20.0%        23.5%         0.0%         0.0%        20.0%         0.0%        25.0%        66.7%
volcanic                             5.0%         5.9%         0.0%         0.0%         0.0%         0.0%        25.0%         0.0%

Planet profiles (with a surface)                                   share    count   Sol /4
cratered, airless                                                  17.8%     1065        1
volcanic, airless, volcanic                                        16.2%      966        0
icy, thin nitrogen, ocean under ice, layered                       13.0%      773        0
volcanic, thick carbon-dioxide, volcanic                            9.0%      536        0
icy, thick nitrogen, ocean under ice, layered                       5.6%      332        0
icy, airless, ocean under ice, layered                              4.7%      282        0
icy, thick nitrogen, ocean under ice, layered, hazy                 4.5%      268        0
continental, thick carbon-dioxide, surface ocean, volcanic          4.4%      261        0
cratered, airless, layered, ice-stripped                            2.3%      140        0
volcanic, airless, volcanic, layered, ice-stripped                  2.2%      132        0
continental, thick carbon-dioxide, surface ocean                    1.7%      102        0
desert, thick carbon-dioxide                                        1.6%       98        1
molten, thick carbon-dioxide, volcanic                              1.6%       95        0
cratered-ice, airless, ocean under ice, layered                     1.5%       92        0
cratered-ice, thin nitrogen, ocean under ice, layered               1.4%       86        0
icy, thin nitrogen, ocean under ice, layered, extreme-seasons       1.2%       72        0
continental, thick nitrogen, surface ocean, volcanic                1.1%       65        1
volcanic, thin carbon-dioxide, volcanic                             1.0%       62        0
cratered-ice, thin water                                            0.9%       54        0
cratered-ice, airless, layered                                      0.8%       46        0
cratered-ice, thick nitrogen, ocean under ice, layered              0.5%       30        0
ocean, thick carbon-dioxide, surface ocean, volcanic                0.5%       28        0
cratered, thin water                                                0.4%       26        0
icy, airless, ocean under ice, layered, extreme-seasons             0.4%       22        0
cratered-ice, airless, unlayered                                    0.3%       19        0
(59 others)                                                         5.3%      316        1

Planet profiles (with a surface), Solar System                     count      gen
continental, thick nitrogen, surface ocean, volcanic                   1     1.1%
cratered, airless                                                      1    17.8%
desert, thick carbon-dioxide                                           1     1.6%
desert, thin carbon-dioxide                                            1     0.1%

Moon profiles (stepped)                                                                              share    count  Sol /20
cratered-ice, airless, partly-layered                                                                22.3%     1292        0
cratered-ice, airless, unlayered                                                                     10.7%      619        2
cratered-ice, airless, partly-layered, dark-leading                                                   8.5%      493        0
cratered-ice, airless, partly-layered, dark-trailing                                                  6.3%      368        1
cratered, airless                                                                                     4.8%      277        1
cratered-ice, airless, unlayered, dark-leading                                                        4.3%      247        2
cratered-ice, airless, unlayered, dark-trailing                                                       3.4%      195        0
cratered-ice, airless, layered, dark-trailing                                                         3.1%      180        0
cratered, airless, dark-trailing                                                                      2.5%      143        0
cratered-ice, airless, resonant, partly-layered                                                       1.9%      113        0
cratered-ice, airless, resonant, partly-layered, dark-trailing                                        1.9%      110        0
cratered-ice, airless, layered, dark-leading                                                          1.8%      102        0
cratered-ice, airless, layered                                                                        1.7%       99        0
cratered-ice, airless, ocean under ice, partly-layered, dark-trailing                                 1.6%       90        0
cratered-ice, airless, resonant, unlayered, dark-trailing                                             1.4%       81        1
cratered-ice, airless, resonant, layered, dark-trailing                                               1.2%       69        1
cratered-ice, airless, resonant, unlayered                                                            1.1%       66        0
icy, airless, ocean under ice, resonant, tidally-heated, layered, dark-trailing                       1.0%       57        0
cratered-ice, airless, ocean under ice, layered, dark-trailing                                        0.9%       53        0
icy, airless, ocean under ice, resonant, partly-layered, dark-trailing                                0.7%       42        0
cratered, airless, resonant, dark-trailing                                                            0.7%       41        0
cratered-ice, airless, ocean under ice, partly-layered                                                0.7%       39        0
cratered-ice, thin nitrogen, unlayered                                                                0.7%       39        0
icy, airless, partly-layered                                                                          0.6%       36        0
cratered-ice, airless, ocean under ice, partly-layered, dark-leading                                  0.6%       34        0
(152 others)                                                                                         15.8%      914       12

Moon profiles (stepped), Solar System                                                                count      gen
cratered-ice, airless, layered, dark-leading, extreme-seasons                                            2     0.0%
cratered-ice, airless, layered, extreme-seasons                                                          2     0.0%
cratered-ice, airless, unlayered                                                                         2    10.7%
cratered-ice, airless, unlayered, dark-leading                                                           2     4.3%
cratered, airless                                                                                        1     4.8%
cratered-ice, airless, ocean under ice, resonant, layered, dark-trailing                                 1     0.2%
cratered-ice, airless, partly-layered, dark-trailing                                                     1     6.3%
cratered-ice, airless, resonant, layered                                                                 1     0.2%
cratered-ice, airless, resonant, layered, dark-trailing                                                  1     1.2%
cratered-ice, airless, resonant, unlayered, dark-trailing                                                1     1.4%
cratered-ice, airless, unlayered, extreme-seasons                                                        1     0.0%
icy, airless, ocean under ice, resonant, tidally-heated, layered                                         1     0.2%
icy, airless, ocean under ice, resonant, tidally-heated, layered, dark-trailing, sulfur-stained          1     0.2%
icy, thick nitrogen, ocean under ice, partly-layered, hazy                                               1     0.0%
icy, thin nitrogen, layered, extreme-seasons                                                             1     0.0%
volcanic, airless, volcanic, resonant, tidally-heated                                                    1     0.1%
```

## What stands out against the Solar System

- **The Solar System is richer than any generated system on its planets and moons.** It has 14 materials and 6 rich on planets and moons; the generator's median is 12 and 1 rich, its most 5 rich. Light-metal ore (the Moon's crust) is in 30% of systems and platinum on a planet or moon in 4%; both are on Earth or the Moon. Earth alone gives five of the six rich ones.
- **No icy planets or sub-Neptunes in the Solar System**, against 2.2 and 1.8 per generated system (23% and 19% of planets). Of planets with a surface, the generator's are 29% volcanic and 31% young ice; the Solar System's four are cratered, two deserts and one continental. Deserts are 2% of the generator's surfaces against half of the Solar System's.
- **Moons of rocky planets are rare in the generator:** 4% of rocky planets have one (1.8% an impact moon), against Earth and Mars, two of four.
- **Giants have a quarter of the Solar System's moons of 5 km or more**, about 5.5 against 21: the generator makes no small inner moonlets (its disk moons, at most six, are all stepped), and up to five captured ones. Its stepped disk moons per giant (3.2 for gas giants, 3.8 for ice giants) are close to the Solar System's (5.5 and 3). Smaller moons per system: 3.7 against 68.
- **"Plain" splits differently.** Of the generator's stepped moons, 75% are plain; 36% plain with nothing but their layering, 35% with a coating, 10% with an orbital or seasonal trait. Of the Solar System's twenty, 65% plain, but only Proteus and Nereid (10%) bare; 35% with a coating, 40% resonant or with extreme seasons. The most common generated profile, partly separated old ice and nothing else (22%), has no Solar System example.
- **Layering:** the generator's moons are mostly partly separated (51%) and seldom fully (14%); the Solar System's are mostly separated (50%, with guesses) and seldom partly (10%: Rhea and Titan).
- **Orbits and tides:** 16% of generated moons are resonant and 2.3% tidally heated, against 35% and 15% (Io, Europa, Enceladus). Extreme seasons: none among generated moons, 30% in the Solar System (Uranus's tilt).
- **Young ice and oceans:** young ice 7% against 20%, oceans under ice 11% against 20% (60% with the probable ones). By size the gap is in the large moons: the generator's over 2 000 km have oceans in 27%, the Solar System's three in two (Ganymede, Titan).
- **Coatings are close:** dark-leading 20% against 20%, dark-trailing 32% against 25%.
- **Air on moons comes from impact moons:** 35% of the generator's impact moons have thin air, 9% thick, while disk moons have 0.4%; the Solar System's two moons with air are a disk moon (Titan) and a captured one (Triton).
