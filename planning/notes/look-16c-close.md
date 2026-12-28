# Sprint 16c: the closing look

**Not yet held.** Prepared at step 16 of [sprint-16c.md](../sprint-16c.md). Answers go into the plan; the sprint closes after them.

## What to look at

- **The reports:** [systems-16c-close/all.md](systems-16c-close/all.md), 26 systems in the short format: 15 chosen (each says why), ten as they come (`16c-10` to `16c-19`) and the real one. Best first: Raka (`seed-2835`), Brindeisos (`seed-417`), Thiandi (`seed-11323`), Kriaka (`seed-289`).
- **In the app:** New game ▾ → Generated system… and the seed. Settings → Developer → Show generator history adds History and Deposits to the inspector.
- **The full tables** of any system: `npm run describe -- <seed> --out <dir>`; add `--brief` for the short format.

## The numbers

Seed-1 to seed-1000. "Before" is recomputed at the commit before step 9. Surveys are approximate and see mostly large, close planets.

| Systems with | Before part 2 | Now | Surveys, or the Solar System |
| --- | --- | --- | --- |
| a gas giant (M, K, G, F) | 48.8% (20, 55, 70, 72) | 47.7% (31, 53, 59, 59) | about 10 to 30% of Sun-like stars, a few % of M dwarfs |
| a sub-Neptune | 75.5% | 64.6% | none here |
| an impact moon | 34.5% | 54.0% | yes |
| a surface ocean | 36.3% | 20.2% | yes |
| a runaway greenhouse | 72.8% | 58.1% | yes (Venus) |
| surface life today; ever | 24.5; 27.7% | 22.3; 30.2% | yes |
| complex; sentient surface life | not made | 17.1; 5.3% | yes |
| life under ice; sentient | 13.8%; not made | 23.6; 4.5% | unknown |
| rich sulfide; rare earths; uranium | 44.4; 17.8; 3.6% | 18.5; 16.4; 12.2% | yes (Earth) |
| rich platinum; phosphate | 30.7; 28.2% | 50.8; 18.5% | yes |
| Per 100 giants: chains, Titans, Europas | 31.8, 2.6, 5.5 | 28.5, 3.7, 4.5 | 1, 1 and 1 round four giants |

## Questions

**Mistakes found while reading the systems: fix before closing?**

1. **Steam too thick for its temperature.** When seas boil in a history's last step, the steam is added after the temperature was worked out: 14 bodies in a thousand systems, such as Cialuda IV (`seed-774`), 266 bar at 291 K, and Hedibi VII (`seed-1933`). Nearly every "oxygen fading" is the same moment: in 7 of 8, life ended exactly today. **Recommend: fix now**, by working out the temperature again after the last step.
2. **Carbon dioxide thicker than can stay a gas.** 114 bodies are over 1.3 times the pressure where it condenses, 4 of them over 3 times: Thiandi V (`seed-11323`), 80 bar at 272 K where about 34 can stay. **Recommend: fix with 1**, letting the excess rain or freeze out.
3. **Frozen worlds with no ice to mine.** Of 140 rocky planets under global ice, 100 have no water-ice deposit, among them Thiandi IV, whose oceans have just frozen. **Recommend: fix in the deposits revisit**, or now if the rule is simple.

**Life and water**

4. **Seas too small to name.** 80 living worlds read "desert" or "volcanic" with no ocean, such as Ono VI (`seed-3827`), with sentient life. The reports say "small seas". **Recommend: yes, use those words in the game too.**
5. **Is a fifth of systems with a surface ocean, and 5.3% with sentient surface life, right for play?** Sentience was expected in about 10%. Raka and Ono show it. **Recommend: keep both.** 4.5% more have it under ice, and the browser can filter for it.
6. **Snowballs are rare,** 0.3% of planets; one is going on now in about one system in 4 000 (Thiandi). **Recommend: keep.** They follow from the rules, and Earth's own analogue has them often.
7. **The outer edge of the warm zone is a cliff.** Thick carbon dioxide warms fully up to it, then not at all: 19 of 213 planets with seas lie just inside, between 0.32 and 0.356 of Earth's sunlight. Thiandi V lies beyond it. **Recommend: leave.**
8. **Planets without plates never lock their first air away.** 28 of 200 Earth analogues boil early for this, and Goda VI (`seed-1711`) has seas at 480 K. Research says one-plate planets weather a little. **Recommend: later, with the next climate work.**

**Planets and moons**

9. **Too many giants:** 48% of systems against some 10 to 30%, worst round small stars. Eileso (`seed-3639`) has four gas giants round 0.26 solar masses. **Recommend: a rebuild of the growth stage in a later sprint,** not another tuning.
10. **Molten worlds under steam:** 311 of 406 molten bodies, and 233 bodies are over 2 500 K. Fabates III and IV (`seed-588`) are at the 1 000 bar limit. **Recommend: keep the worlds, but cap their temperature** where the greenhouse formula stops being valid.
11. **Asteroid belts very close in:** Beri's (`16c-17`) lies at 0.02 to 0.03 AU between two planets; Fabates' "outer" belt is stony and at 0.12 to 0.23. **Recommend: a lower limit on belts' distance,** and a better name than "outer".
12. **Few rocky planets have moons** (6.9%, as 79% are locked), **and few Titans circle giants** (4 of 67; Kava IV d, `seed-10014`, is one). **Recommend: keep both.** The first is physics; moons of frozen planets fill the second gap.

**Ores**

13. **All five concentrated ores on one planet:** 104 planets in 95 systems, against 74 with only one. Brindeisos has two such neighbours. **Recommend: separate them in the deposits revisit,** with a different geology for each.
14. **Rich platinum in half of systems,** mostly from broken asteroid cores, as at Fabates and Beri. **Recommend: keep it in the asteroids,** and check the grade bands in the same revisit.

**No answer needed.** Known and left: Mercury's analogue has 122 basins against 46, Mars's is wet for 2.4 billion years against 1 or less, 486 old icy surfaces are only lightly cratered, and history logs can count absurd numbers of basins on icy planets (127 157 on Thiandi IX). A system takes 4.5 of the 5 ms allowed.
