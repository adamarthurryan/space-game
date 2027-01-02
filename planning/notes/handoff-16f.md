# Handoff to sprint 16f

For whoever plans sprint 16f. What it holds is in [the sprint list](../milestone-2-sprints.md#sprint-16f--climate-the-map-and-the-real-worlds); this adds what to read, what is open, and how to keep its steps quick.

**State (2 January 2027):** sprint 16e is built, and waits for its [closing look](16e-closing-look.md). The answers there come first: some of them may add to 16f.

## Read first

- [sprint-16e.md](../sprint-16e.md), its Build notes: step 13 (heat), 14e (shadows; what heat would need), 15 and 16.
- [16e-bands.md](16e-bands.md), section 4, for belts, smog and heat through air.
- [16e-questions.md](16e-questions.md), section I, for the climate's faults and the aurorae.
- [world-rendering.md](../../docs/guides/world-rendering.md), and decisions 688 to 705.

## Know before planning

- **16f changes the map's look,** which 16e wasn't allowed to. The user agreed to new reference pictures for its aurorae and climate mends, and was promised pictures from before and after first. Record them once, at the end, and not step by step.
- **The climate comes first:** ice, frost, heat through air and the map all read it. Check what it changes in saved facts and deposits, and so in the versions of saves and maps, before building on it.
- **A small mend to begin with:** in heat, a streak one pixel wide on the Moon's night side. It may be that a software renderer's `atan` gives 0 where `up.z` is exactly 0 and `up.x` is negative (`heatBodies.ts`); not proved. Ask whether the user sees it on a graphics card.

## Keeping the steps quick

The user asked for this on 2 January 2027. What 16e's last steps took:

| Step | Time | |
| --- | --- | --- |
| 14a | 4 h 04 | five subjects in one step |
| 14b | 3 h 20 | about 20 minutes of thinking and writing; the rest was waiting on commands. It includes splitting the sensors checks |
| 14c, 14d, 14e | 39, 48 and 43 min | one subject each, with the rules below |
| 15 (paper), 16 (docs) | 15 and 37 min | |

The rules are in [step-brief.md](../step-brief.md), which every step reads first. For who plans and who writes the prompts:

- **One subject a step.** Split a list of mends by what they touch.
- **Name the hard questions** in the prompt, to be settled before any code, and say what isn't the step's.
- **Ask for the time taken, and what took longest,** and act on it in the next prompt.
- **The final checks are now the largest part,** about 15 minutes of a 40-minute step. Steps that change nothing in `render/`, `store/` or `ui/` don't need the whole smoke suite.
- **The slowest smoke files,** in software on the cloud machine: `cache` 172 s, `surfaces` 159 s, `shaders` 104 s, `sensors-eye` 97 s, `generated` 96 s. 16f works on `surfaces` and `shaders` in nearly every step, so splitting `surfaces` as `sensors` was split (794 s to 267 s) may be worth doing first.
- **No graphics card** is why pictures are slow. The smoke suite on the user's computer could be much quicker; not tried.
- **The cloud machine's speed varies up to threefold.** Limits missed there aren't proof of slower code.
