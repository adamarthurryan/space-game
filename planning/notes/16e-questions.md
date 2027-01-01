# Sprint 16e: outstanding questions and issues

Gathered on 1 January 2027 at look 2, with steps 1 to 14 of [sprint-16e.md](../sprint-16e.md) built. Steps 15 (the study of more bands, on paper) and 16 (documents, all checks, the closing look) are still to come.

Nothing waits on an answer: each entry says what is done *meanwhile*. Suggestions are Claude's, and not decided. Details and measurements are in the plan's [Build notes](../sprint-16e.md#build-notes), under the step named in brackets.

**Contents:** [A. Questions for look 2](#a-questions-for-look-2) · [B. Smaller questions](#b-smaller-questions) · [C. Known faults](#c-known-faults) · [D. Left out of the picture](#d-left-out-of-the-picture) · [E. Speed](#e-speed) · [F. Values without a source](#f-values-without-a-source) · [G. To check on a real computer](#g-to-check-on-a-real-computer) · [H. Already answered](#h-already-answered-to-enter-in-decisionsmd)

## A. Questions for look 2

1.  **How should the CCD's resolution work?** (S16e-21; steps 9, 11) The user isn't settled on it.

    - *Meanwhile:* one sensor pixel is one pixel of the picture, at every zoom. Zoomed out, each pixel takes in a great deal of light, so automatic exposures are far too short to be real: 7.4 ps for the Earth from 60,000 km on the 30 m class, 1.2 ns on the Hubble class. In heat they are some 1 to 30 ps.
    - Automatic exposure leaves next to no grain at any zoom, as the brightest part is always nearly full. Grain shows only in dark parts, in exposures set by hand, and where an hour isn't enough.
    - Near a world, the real field of any telescope from 1 m up is a dot in the picture.
    - *Suggestion:* set the exposure by the telescope's real pixels, and treat a wide view as many shots joined together. With pixel sizes from memory (about 0.04″ for Hubble and 0.004″ for the 30 m class), both exposures above become a few milliseconds. Each telescope would need its pixel size, with a source. Wide views would have still less grain.

    > suggestion accepted, for automatic mosaicing, show the outline of the component images - eventually when exposures take real time, the mosaic components will be rendered one at a time

2.  **Should the ship's own motion smear the picture?** (step 14)

    - *Meanwhile:* no, as the plan has it. A fast flyby or a low orbit looks too sharp: Deimos passed at 10 km/s moves 199 px in 4.4 s, and is smeared by 23.

    - *Suggestion:* yes. It is built, behind `__spaceGame.sensorShipMoves(true)`.

      > yes

3.  **Should the automatic exposure stop before it smears?** (step 14)

    - *Meanwhile:* no. A faint world with a 9.4-hour day gets 20 minutes, in which its ground moves 69 px. With nothing to see, the exposure goes to its limit of an hour, which also costs the most to draw.

    - *Suggestion:* stop at about one pixel of smear, accept more grain, and leave longer times to be set by hand. If the target's ground can't be seen at all, this needs a rule of its own.

      > try the suggestion

4.  **Should lava be allowed to burn out in heat pictures?** (step 13)

    - *Meanwhile:* no. The automatic exposure goes by the hottest part, so one small lava lake leaves the rest of its world dark.

    - *Suggestion:* yes: expose for the ground.

      > try the suggestion
      >
      > automatic exposure could be controllable eg by clicking on the image to set an auto exposure region

5.  **Should the telescope's own warmth show in heat pictures?** (steps 1, 13)

    - *Meanwhile:* it isn't drawn. Instead, only telescopes with optics under 120 K carry the thermal sensor. That limit is ours.

    - Mirrors at 120 K that give off a tenth of a black body's light would outshine anything under about 99 K: the Moon's night side, Saturn, Uranus. At 50 K, like Webb's, they wouldn't.

    - *Suggestion:* leave it out for now.

      > telescope warmth should limit detection. more sophisticated modelling of telescope temperature might be needed. Eg. is there a sun shield, orientation relative to heat sources. For now though telescopes can continue to just have a fixed temperature setting.
      >
      > Add a Webb-class instrument.

6.  **Does the eye look right?** (step 12)

    - Is the white flash comfortable, when it turns from something faint to something bright? It lasts a second or two. *Meanwhile:* only a system set to less motion goes without it.

    - Is the brightness right? A bright world is shown at 0.4 of the screen's light, chosen from pictures. The published curve's 0.68 washed bright worlds out.

    - Should the eyepiece's round edge be drawn? *Meanwhile:* no. *Suggestion:* leave it out.

      > the brightness looks good, could reassess later. Leave the eyepiece edge out as suggested

7.  **Streaks from overexposed pixels?** (step 11b) *Meanwhile:* none; the user thinks not. *Suggestion:* leave them out.

    > No leave them out

## B. Smaller questions

8.  **Grain at a high warp** (the plan's open question 1). Each frame is a new exposure of a world that has turned, so the grain boils. It could be redrawn a few times a second, or averaged. *Meanwhile:* drawn afresh with each picture.

    > leave for now

9.  **Is the 30 m class's eye of use?** (S16e-20, step 9) The widest it sees is 42″, so near a world it shows only a patch of ground. *Meanwhile:* left, as it follows from the limit asked for.

    > leave it for now, schedule a full review of telescope classes and definitions for end of sprint

10. **Telescopes that differ from the real ones** (step 1). The Roman and 6 m classes pass light from 0.4 µm, unlike Roman (0.48) and Webb (0.6), or they couldn't take a colour picture. The 30 m class is as cold as Webb, where the real one stands on warm ground. *Meanwhile:* left so.

    > pin this question for telescope review end of sprint

11. **The CCD's panel is taller than a 900 px window,** so it scrolls (step 10). *Meanwhile:* its section titles stay in sight.

    > leave for now

12. **The map's aurorae have about a third of their true light** (step 2). The sensors view puts this right for itself. *Meanwhile:* left on the map, as its look wasn't to change (S16e-2).

    > fix map aurorae in small map step end of sprint

13. **The map's aurorae don't use the generator's stored field strength** (step 5), as that would change their size and brightness. It is one line to change, when the map is next worked on.

    > fix map aurorae in small map step end of sprint

14. **Locked worlds without air are too hot under their star in the map's temperatures** (step 13): 2.07 times the mean, where sunlight allows √2. Ice and the map's look go by these. *Meanwhile:* the thermal sensor works out its own, and so the two disagree.

    > discuss further - how is it that the thermal sensor is working out its own? shouldn't the thermal sensor be reflecting the "truth" held in the model? Is there an information channel lacking in the model or is the information just wrong? This and other similar fixes should be made at the model level not sensor, if I'm understanding right.

## C. Known faults

15. **Saturn's B ring is too dim in the sensors view** (step 11b): 0.80 of the light Hubble measured from 4.5° high, and 0.61 from 26°. A mend needs published simulations' curves as a table, a job of its own.

    > do a Solar System fix step at end of sprint

16. **Mars's winter pole is too cold in heat,** 125 K, as frost isn't modelled (step 13).

    > addressed in map fix step? Or is it more complicated? What is involved in adding frost modelling?

17. **Mercury and Europa are too cold at noon in heat** (step 13): Mercury 566 K at its farthest from the Sun (590 to 725 over its orbit), Europa 120 (128).

    > seems pretty close - close enough since we're not making an accurate model of the solar system as a goal

18. **Jupiter's moons look fainter by eye than observers report** (step 12), as a screen's pixel can't be as bright as a star is to the eye.

    > tricky one, put a pin in this for further thought

19. **Temperatures in a long exposure** (step 14) are those of its end. That is harmless, but for a very close and eccentric world: up to 6% off at its dawn line.

    > would this be fixed with blurring/streaking?

20. **A star just out of view** loses its glow once it is over 1,024 px beyond the picture's edge (step 11b).

    > is this a question?

21. **A point in front of a disc** adds its light and hides nothing (step 11).

    > what is an example of when this happens?

22. **Exposures are some three times too short** for a real telescope, as light lost at mirrors and filters is left out (step 9).

    > sensors should have a minimum exposure time

## D. Left out of the picture

- **From the whole view:** eclipses and shadows from one body on another, background stars, belts, ships, a second neighbour's light, and light's travel time.

  > pin these. Eclipses and shadows would be very nice to have - what is the cost?

- **From heat:** water vapour and thick CO₂, which dim this band; mountains, weather and a giant's belts; eclipses, neighbours' light and a companion star's heat.

  > do we need water vapour and CO2 maps? atmospheric heat map separate from ground heat map? weather could be interesting... giant's belts would be good.

- **From the eye:** glare from what is outside the picture, the shift to blue in the dark, and after-images.

  > all of these could be interesting. shift to blue this sprint, the others pin for later

- **Noted for later sprints** in the plan's [Later work](../sprint-16e.md#later-work): telescopes as ship modules, sunshields and coolers, exposures that take game time, more bands, and systems made ahead of time with larger maps.

  > exposure time takes game time to be added to this sprint

## E. Speed

All measured in software rendering. **No figure has been taken on a real graphics card.**

- **A picture** takes about 0.4 s when nothing moves, and 1.4 to 1.6 s with full smear. The rest of the screen stays at 17 ms a frame at the median.
- **The halo** cut the Earth's pictures from 42 to 22 in 20 s (step 11b). **Smear** cut Jupiter's from 8 to 3 in 10 s, in a test whose ship sits over the night side, with exposures up to an hour and a longest frame of 2 s (step 14). Question 3 would mend most of that.
- **Slow computers** draw half as many pictures of a still scene since step 14, so that the panel answers.
- **Waste:** the Earth's dark ground is drawn 8 times over in such exposures, to no use.
- **Maps:** the view has one map made at a time. Making ground and clouds side by side would shorten the 10 s or so that the largest take (step 8).

## F. Values without a source

Each is named as an assumption in the code or the Build notes.

- **Light:** the brightness of the Earth's city lights (100 nW/cm²/sr, which a search didn't confirm).
- **Exposure:** the brightest pixel at 80% of full; the steps of the zoom and the widest view of 60°.
- **The eye:** the 0.4 above; an eye of 35 with middling pigment; ten seconds to take a colour for white.
- **The glare formula's 0.0046°:** our source prints 0.046°, which would scatter 36 times the light there is. We take that for a misprint, and haven't checked it against the original (Vos and van den Berg 1999).
- **The halo:** Hubble's measured mirror stands for every telescope with mirrors, and Cassini's wide-angle camera for the two smallest.
- **Heat:** the wind of the Earth's land on every world; air under 0.001 bar counts as none; the split between kinds of giant at 50 Earth masses; 120 K for the optics; 3 times the noise to be counted.
- **Smear:** half a pixel to smear from, and the number of moments. These are for speed and not for looks.

## G. To check on a real computer

- How smoothly the sensors view runs on a real graphics card, by eye, by CCD and in heat, near a world and with long exposures.

  > adequate

- Whether making maps in the background slows the map view.

  > no

- Whether the white flash and the eye's pace are comfortable on a real screen.

  > the flash is good, the dark sensitivity feels a bit slow - try 1/2 the time

## H. Already answered, to enter in `decisions.md`

Step 16 enters these, and puts right decisions 636 and 637, which still describe how it was before.

- **5 systems are kept on disk,** with all their maps.
- **Quality goes before speed** in making maps: 10 s a map, and 10 ms a row of the system browser. It amends 678 and 686.
- **The sensors view is built in this sprint.**
- **Mercury's magnetic field,** twelve times too strong by the law used, is accepted.
- **The browser is asked to protect saves only,** and not cached maps. A player who never saves by hand isn't protected.
- **Overexposed parts bloom** (step 11b).

**To keep in mind:** if the generator changes again, saves of version 8 are refused unless their migration is kept working (step 5).

# Other Notes:

> - view of usa V from mothership orbiting usa I: - the dark side of the planet is black, below the light-colored atmospheric haze - is this right? the dark side / haze transition looks too abrupt
>
> <!-- -->
>
> - zoom is too jumpy and fast - smaller steps, slower transition between them
>
> - switching between ccd/eye and thermal sensor jumps the zoom and center of view - should stay consistent
>
> - what sets the minimum zoom? it seems to depend on the body, not the instrument
>
> - lets add a step to the sprint for real exposure times
>
>   - exposures could display as they come in, grainy and then more clear
>
>   - a progress bar showing exposure progress
>
>   - bodies can get in the way and ruin the exposure
>
>   - how is it simulated? a frame takes a certain time to render on the local computer - do we need to know in advance how long this will take? the long exposures could be modelled as stacked frames, this adds complexity maybe? but we could have a frame increment larger than how long rendering takes.
>
>   - maybe the camera has a readout speed that limits maximum frame rate in game to frame rate of renderer
>
>   - any ideas? discuss further
>
> - make some identified fixes to the generator, renderer and map view in end-of-sprint steps