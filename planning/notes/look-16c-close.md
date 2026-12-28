# Sprint 16c: the closing look

**Not yet held.** Prepared at step 16 of [sprint-16c.md](../sprint-16c.md), and brought up to date after step 16b, which fixed questions 1 to 4, 10 and 11. The questions keep their numbers. Answers go into the plan; the sprint closes after them.

## What to look at

- **The reports:** [systems-16c-close/all.md](systems-16c-close/all.md), 26 systems in the short format: 15 chosen (each says why), ten as they come (`16c-10` to `16c-19`) and the real one. Best first: Raka (`seed-2835`), Brindeisos (`seed-417`), Thiandi (`seed-11323`), Kriaka (`seed-289`).
- **In the app:** New game ▾ → Generated system… and the seed. Settings → Developer → Show generator history adds History and Deposits to the inspector.
- **The full tables** of any system: `npm run describe -- <seed> --out <dir>`; add `--brief` for the short format.

## The numbers

Seed-1 to seed-1000, after step 16b. "Before" is recomputed at the commit before step 9. Surveys are approximate and see mostly large, close planets.

| Systems with | Before part 2 | Now | Surveys, or the Solar System |
| --- | --- | --- | --- |
| a gas giant (M, K, G, F) | 48.8% (20, 55, 70, 72) | 47.7% (31, 53, 59, 59) | about 10 to 30% of Sun-like stars, a few % of M dwarfs |
| a sub-Neptune | 75.5% | 64.6% | none here |
| an impact moon | 34.5% | 54.0% | yes |
| a surface ocean | 36.3% | 20.1% | yes |
| small seas on a desert or volcanic world | not counted | 11.0% | none here |
| a runaway greenhouse | 72.8% | 58.2% | yes (Venus) |
| surface life today; ever | 24.5; 27.7% | 22.4; 30.4% | yes |
| complex; sentient surface life | not made | 17.1; 5.4% | yes |
| life under ice; sentient | 13.8%; not made | 23.6; 4.5% | unknown |
| rich sulfide; rare earths; uranium | 44.4; 17.8; 3.6% | 18.4; 16.3; 12.1% | yes (Earth) |
| rich platinum; phosphate | 30.7; 28.2% | 48.8; 18.6% | yes |
| Per 100 giants: chains, Titans, Europas | 31.8, 2.6, 5.5 | 28.5, 3.7, 4.5 | 1, 1 and 1 round four giants |

## Questions

**Mistakes found while reading the systems: fixed in step 16b, nothing to answer**

1. **Fixed: steam too thick for its temperature.** The ground's temperature is now worked out together with the air. Cialuda IV (`seed-774`) is at 805 K under 225 bar of steam, and its life ended 52 million years ago, not "today". Oxygen fading is now rare, 1 body in a thousand systems, as the date is no longer always the last step's.
2. **Fixed: carbon dioxide thicker than can stay a gas.** The excess now lies on the ground as a deposit, and returns if the world warms. Thiandi V (`seed-11323`) has 36 bar at 272 K. The same check found methane and nitrogen over their limits on very cold worlds, also fixed.
3. **Fixed: frozen worlds with no ice to mine.** Frozen seas are now a water-ice deposit, as on Thiandi IV.

**Life and water**

4. **Fixed: seas too small to name** are "small seas" in the game and the browser too, on 116 worlds in a thousand systems, 80 of them living. Ono VI (`seed-3827`) has sentient life in them.
5. **Is a fifth of systems with a surface ocean, and 5.4% with sentient surface life, right for play?** Sentience was expected in about 10%. Raka and Ono show it. **Recommend: keep both.** 4.5% more have it under ice, and the browser can filter for it.
6. **Snowballs are rare,** 0.3% of planets; one is going on now in about one system in 4 000 (Thiandi). **Recommend: keep.** They follow from the rules, and Earth's own analogue has them often.
7. **The outer edge of the warm zone is a cliff.** Thick carbon dioxide warms fully up to it, then not at all: 15 of 210 planets with a surface ocean round a star in its prime lie just inside, between 0.32 and 0.356 of Earth's sunlight. Thiandi V lies beyond it. **Recommend: leave.**
8. **Planets without plates never lock their first air away.** 28 of 200 Earth analogues boil early for this, and Goda VI (`seed-1711`) has seas at 509 K. Research says one-plate planets weather a little. **Recommend: later, with the next climate work.**

**Planets and moons**

9. **Too many giants:** 48% of systems against some 10 to 30%, worst round small stars. Eileso (`seed-3639`) has four gas giants round 0.26 solar masses. **Recommend: a rebuild of the growth stage in a later sprint,** not another tuning.
10. **Fixed: molten worlds under steam** were hotter than any published model. They are kept (322 of 414 molten bodies), but the ground is held to 1 800 K or a little more by the light, and 3 000 K at most. Fabates III and IV (`seed-588`) are at 3 000 and 2 881 K, against 3 689 and 3 425.
11. **Fixed: asteroid belts very close in.** None lies where it would have ground itself away by now. Beri (`16c-17`) has lost its belt, and its metal asteroids with it; Fabates' is now a "rocky belt" at 0.5 to 1.0 AU. Belts between planets went from 36.7 to 32.1% of systems.
12. **Few rocky planets have moons** (6.9%, as 79% are locked), **and few Titans circle giants** (4 of 67; Kava IV d, `seed-10014`, is one). **Recommend: keep both.** The first is physics; moons of frozen planets fill the second gap.

**Ores**

13. **All five concentrated ores on one planet:** 104 planets in 95 systems, against 74 with only one. Brindeisos has two such neighbours. **Recommend: separate them in the deposits revisit,** with a different geology for each.
14. **Rich platinum in half of systems,** mostly from broken asteroid cores, as at Fabates. **Recommend: keep it in the asteroids,** and check the grade bands in the same revisit.

**No answer needed.** One chosen system was replaced: Shivido (`seed-1071`) lost the drying ice it was chosen for, so Iandarras (`seed-1231`) shows it. Kriaka (`seed-289`) changed most: as its frozen carbon dioxide returns to the air, one frozen planet has become a hot ocean and another is molten.

Known and left: many events are still dated at the end of a history's last step, so "the volcanoes have only now fallen silent" often means some time in the last fifth of the star's life (in a thousand systems, 609 volcanoes and 218 oceans under ice, 96 of them with life); Mercury's analogue has 122 basins against 46, Mars's is wet for 2.4 billion years against 1 or less, 486 old icy surfaces are only lightly cratered, and history logs can count absurd numbers of basins on icy planets (127 157 on Thiandi IX). A system takes 4.7 to 4.9 of the 5 ms allowed.

## Answers

What the user's [notes](look-16c-close-review-notes.md) led to, in step 16d of the [plan](../sprint-16c.md):

- **Choosing systems in batches,** with written descriptions: in the [ideas](../../docs/gameplay-ideas.md), not scheduled. The 15 are in the browser's shortlist, to be revisited at the end of milestone 2.
- **Sentient life and Earth:** the times are changed, and 5% of simulated Earths now get there.
- **Rare earths, uranium and platinum missing** (Thiandi): all rock holds a trace, but the game has no grade for it yet. It is noted for the deposits revisit.
- **Desert:** worlds with small seas are now called arid; a desert has no open water.
- **Steam and lava planets:** the doubt was right. Small planets lose their steam now, and Fabates III and IV are bare rock.
- **Orbital stability:** checked by running systems forward. Some compact chains came apart within thousands of years; that is fixed, and none of 200 systems does now.
- **No life under hydrogen:** the rule is now the one for oceans under ice. No world meets it yet, as their oceans lie on dense ice, not rock.
