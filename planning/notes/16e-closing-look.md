# Sprint 16e: the closing look

What to open and try, in order, then questions. The pictures of items 2, 4, 5, 8, 9 and 10 were looked at in the running app on 2 January 2027, in software rendering. Items 1, 3, 6 and 7 weren't gone through as written: smoke checks cover what they show, but not how it feels. Answer in the file, as for [16e-questions.md](16e-questions.md). The sprint is closed once these are answered.

To get to a date, add a global alarm with "At time" and warp; the clock drops to ×1 there. A ship is placed with **Fleets → Spawn ship…**: parent, altitude, eccentricity 0.

## What to look at

1. **Maps kept on disk.** System browser, seed `seed-75`. *Look for:* "Making maps…" in the lower left corner, and that nothing stutters meanwhile. Then start the sandbox and open `seed-75` again: its maps should be there at once, with no indicator.
2. **The Moon by the 0.4 m reflector.** Sandbox, S, ship Tern, target the Moon. *Look for:* a crescent in 3 × 3 outlined frames. Zoom with the wheel, drag, double click. Do the steps and the easing feel right?
3. **A part marked.** The same picture: click on the dark side, then on the bright one. *Look for:* the square, the exposure going by it, and the panel's words for why it isn't longer.
4. **Shadows.** Target Jupiter, Hubble class, at **2030-01-02 12:30**. *Look for:* two moons' shadows on the clouds, and Io at the edge. Then Saturn, any date: the rings' shadow on the planet, and the planet's on the rings.
5. **Eclipses.** From Heron, target the Earth, 0.4 m reflector, at **2030-11-25 10:25**: the Moon's shadow over the South Atlantic, and by 11:55 south of Africa. From Kestrel, target the Moon, at **2032-04-25 19:40**: half in the Earth's shadow. At 20:55 it is wholly black, which is question 5.
6. **The eye.** Kestrel or Tern, 100 mm refractor, Eye. Go from the Moon to Neptune and back. *Look for:* blind for some seconds, then used to it; dazzled on the way back. The dark time is now half of what it was.
7. **A long exposure.** Tern, target Neptune, 100 mm refractor, CCD in colour: 3 hours, in subframes of a minute. At the start the Earth is in the way: run on a little, then "Expose again". *Look for:* grain clearing, the progress bar, and the picture staying when done. Try it at ×1, then at ×1000, and with Repeat.
8. **Heat.** From Heron, target the Earth, close-range camera, Thermal: warm Australia, cold cloud tops, 237 to 307 K. Then spawn a ship 8,000 km over the Moon: a hot edge of day, and a night at about 110 K.
9. **Lava.** Seed `seed-13`, a ship 3,500 km over Arever II a, close-range camera, Thermal. Go round to the night side. *Look for:* one lava lake that burns out, while the ground round it is exposed for; the panel says so.
10. **A red star's light.** Seed `seed-4`, target Triadu IV, Hubble class. Change the balance: blue and white "To the star", orange "As counted". Then `usa`, target Edo V: haze at the edge.

## Questions

1. **Repeat, until it is touched,** repeats only exposures of about a second or less, so that bright worlds are live and long pictures stay. Is this third state right, or should it be plainly on or off? *Recommendation:* keep it.
2. **The wait for readout.** With Repeat on, a slow camera waits between long exposures: 96 s for the Hubble class, 50 s for the close-range one. Short ones that repeat by themselves don't wait. *Recommendation:* keep both; the wait is real, and it passes quickly at warp.
3. **A minute at most for a subframe, and a first look of a second.** Both are our choices: a minute so that the three colours fill in together, a second so that there is never an empty picture. *Recommendation:* keep them.
4. **Faint pictures brighten as their grain fades,** as the automatic stretch keeps an empty sky dark (white is at least 50 times its noise). *Recommendation:* keep it; the stretch can be set by hand.
5. **The red of a lunar eclipse.** A wholly eclipsed Moon is black, as the light that the Earth's air bends into its shadow is left out. *Recommendation:* build it, as a small step in 16f after the climate, for every world with air.
6. **The two things you asked to try at look 2:** the automatic exposure stops at about a pixel of smear, and lava burns out so that the ground shows. *Recommendation:* keep both.

## Known faults, and what is assumed

- **Found while trying these, not mended:** in heat, the Moon's far side at night shows a streak one pixel wide and a few high, as hot as its day. It is likely where longitude 180° is worked out in the shader (`heatBodies.ts`), so that a few pixels read the opposite hour. Seen in software rendering only so far.
- **Titan, and any smog world,** is far too faint in heat near 9 µm: 88 K, where Spitzer saw about 130. To be mended in 16f.
- **Ground under a few bar of CO₂** is shown some 35 to 55 K too warm in heat. For the end of 16f.
- **No shadows in heat:** the ground doesn't cool in an eclipse.
- **Assumed for the telescopes:** each dark filter passes a tenth; heat needs optics under 120 K; the 8 m class's frame, pixels and warmth come from different cameras of one observatory, and the 30 m class's are a mix; the readout of the Roman, Webb, 8 m and 30 m classes is as long as their shortest exposure.
- **Light lost in mirrors and filters is left out,** so exposures are some three times too short.
- **Speed on a graphics card was never measured.** In software a picture takes about 0.4 s, and more with smear or haze. How it runs on your computer is worth a word.
