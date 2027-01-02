# Sprint 16e: outstanding questions and issues

Gathered on 1 January 2027 at look 2, with steps 1 to 14 of [sprint-16e.md](../sprint-16e.md) built. Steps 15 (the study of more bands, on paper) and 16 (documents, all checks, the closing look) are still to come.

Nothing waits on an answer: each entry says what is done *meanwhile*. Suggestions are Claude's, and not decided. Details and measurements are in the plan's [Build notes](../sprint-16e.md#build-notes), under the step named in brackets.

**Contents:** [A. Questions for look 2](#a-questions-for-look-2) · [B. Smaller questions](#b-smaller-questions) · [C. Known faults](#c-known-faults) · [D. Left out of the picture](#d-left-out-of-the-picture) · [E. Speed](#e-speed) · [F. Values without a source](#f-values-without-a-source) · [G. To check on a real computer](#g-to-check-on-a-real-computer) · [H. Already answered](#h-already-answered-to-enter-in-decisionsmd) · [I. Still to discuss](#i-still-to-discuss)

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

## I. Still to discuss

Claude's replies to the answers above, 1 January 2027, after reading the code. Suggestions aren't decided. Everything answered above and not named here is taken as settled.

### Needs the user's decision

1. **Mosaics near a world would need very many frames.** The Earth from 60,000 km, as framed, is some 200,000 fields of the Hubble class, and about 40 of the close-range camera's. Once exposures take time, a large telescope can't picture a near world whole. *Suggestion:* allow it, as a reason to use the small telescopes near by; draw the outlines while there are up to a few hundred, and give the number in words beyond that. Until mosaics are taken frame by frame, the time is that of one frame.
   - **Decided by the user, 1 January 2027: a mosaic has at most about 200 frames,** and that is as far out as the CCD and the thermal sensor zoom. All the outlines are drawn. It replaces the suggestion above.
   - So the widest view goes by the instrument, as the user asked under "Other Notes", and replaces the 60° suggested for every camera below. A square picture is then about 38′ high on the Hubble class and 70′ on the 30 m class, and some 50° on the close-range camera. The Earth fits whole into the Hubble class's from about 1.2 million km.
2. **What happens when the shortest exposure is still too long?** With real pixels the Earth needs about 4 ms on the Hubble class, 2 ms on the 30 m class and under 0.1 ms on the close-range camera (pixel sizes from memory, to be checked). Hubble's own shortest is 0.5 s, so it would burn out 100 times over. *Suggestion:* a shortest time for each sensor, with a source, and dark filters that the automatic exposure puts in when it needs them, named in the panel.
3. **How do exposures in game time work?** *Suggestion,* following the user's idea of stacked frames:
   - Each picture drawn adds the light of the game time since the one before. So nobody needs to know how long drawing takes: a slow computer, or a high warp, adds fewer and longer slices. An exposure shorter than a slice is done in one.
   - It starts grainy and clears, with a progress bar. What gets in the way is in the slices it spoils. Smear comes by itself between slices, and within a long one as now.
   - Changing the target, view, filter or telescope starts it again. Pausing the game holds it.
   - **To decide:** does a finished exposure stay until a new one is asked for, or start again by itself? *Suggestion:* it stays, with its time in the caption, and a "Repeat" switch takes one after another.
   - **To decide:** is a colour picture three exposures one after another, and so three times as long? *Suggestion:* yes, as on a real telescope.
   - A readout time for each sensor then limits how often frames come. With "Repeat" it also settles the boiling grain at a high warp (question 8).
   - Exposures aren't saved with the game until sprint 17 keeps pictures.
4. **A Webb-class instrument.** The 6 m class already is Webb by size, temperature and field, but for silver mirrors that let it take blue and green. *Suggestion:* add Webb as it is, with gold mirrors, from 0.6 µm, so without colour pictures or an eye, and decide in the telescope review whether the 6 m class stays.
5. **Shadows and eclipses: this sprint or later?** See the cost below. *Suggestion:* for light, a step of its own; for heat, later.
6. **The sprint is growing** by some eight steps. *Suggestion:* finish the sensors view in 16e, and put the map, climate and Solar System fixes and the telescope review in a sprint 16f. Everything in 16e as asked is possible too.
7. **The map's look will change** with the climate and aurora fixes, so its recorded pictures in `test/smoke/shaders/` must be recorded anew. That needs the user's leave: until now the rule was that the map stays as it is (S16e-2).

### Answers to the user's questions

- **The dark gap under the haze: a real fault, and the user's reading is nearly right.** Seen again on seed `usa`'s Edo V, 25° round from under its star: at the night edge the picture goes from lit ground to black and then to a thin bright ring (61, 6 and 92 of 255, over four pixels).
  - On the disc, haze is drawn with the ground, and lit as the *ground* under it is, so it goes dark where the ground does. Off the disc a shell is drawn, and lit as *high air* is, which still sees the star. So they don't meet.
  - The shell's own brightening over the edge of the disc is switched off for generated worlds in the sensors view (`rimOnDisc` in `BodyLayer.ts`), so as not to count the air twice. The map keeps it, and so does the real Earth.
  - *Mend:* light the haze on the disc along the line of sight, so that both give the same at the edge. In the sensors view only.
- **Question 14, the thermal sensor's own temperatures.** The user is right: the truth belongs in the model. Two things are wrong there.
  - *The information is wrong:* `climateOf` scales every world so that its average is the world's temperature. For a world without air that temperature is the balance with sunlight, and the average of an uneven world is lower. So its hot side comes out too hot.
  - *A channel is missing:* the model has one temperature a place, the year's mean, and no hours. The real planets have none at all.
  - *Mend:* put `climateOf` right, move the day's course from `sensing/` down to the world's model, and have the map, ice, heat and sensors all read that. Ice on airless worlds will move, and their maps are made again. Whether the generator's own facts for ice agree must be checked first.
- **16, frost.** For heat it is small: where air would freeze out, the ground stays at the temperature at which it does. Mars's winter pole would come to about 148 K, from memory. The gases' freezing points are already in the generator (`condense.ts`). It fits in the climate fix. White frost that comes and goes with the seasons on the map is a larger job, for later.
- **19, temperatures in a long exposure.** Blurring isn't what is missing: the smear is drawn, but each moment uses the temperatures at the exposure's end. Exposures in game time mend it by themselves, as each slice has its own.
- **20, a star just out of view.** Not a question, but a limit: its glow vanishes at once when it is over a picture's height outside. *Suggestion:* leave it.
- **21, a point in front of a disc.** Io as a point, crossing Jupiter as seen from far off: it makes the spot brighter, where it should cover Jupiter with its own light. Seen only for bodies under about two pixels wide. *Suggestion:* mend it with the shadows.
- **The least zoom does go by the body:** the widest of ten times its width, its moons' orbits with some room, or where the finest detail is a pixel, and never over 60°. By eye the telescope limits it too. *Suggestion:* up to 60° for every camera whatever the target, with the Frame button to come back. The nearest zoom already goes by the instrument.
- **The zoom that jumps between sensors** was built so: each telescope and sensor remembers its own view. *Change:* one view for each ship, shared by all, held within what the sensor in use allows and restored after.
- **What shadows cost.** Each body drawn checks the few others that can stand between it and its star, and dims by how much of the star they cover. That is a little arithmetic for each pixel, so drawing should hardly slow (not measured). The work is in the code: ground, clouds, air and rings each need it. In heat, the ground must also cool and warm again.
- **Water vapour and CO₂ in heat need no new maps.** Each world already has its gases and their pressure, and how hot its air is at each height can be worked out from them. So the air gets its own temperature, apart from the ground's. Weather can use the cloud maps. A giant's belts need to be told apart in its map. *Suggestion:* look at these in step 15's study, and build them later.

### Decided by the user, 1 January 2027

All seven are settled. Where they differ from the suggestions, this holds.

1. **Mosaics:** at most about 200 frames, which is as far out as the cameras zoom.
2. **A shortest exposure for each sensor,** with dark filters put in when it is still too long.
3. **Exposures take game time.** A finished one stays, with a "Repeat" switch. **A long exposure is a stack of shorter subframes, and a colour picture's filters take turns from one subframe to the next,** so that all colours fill in together.
4. **A Webb class is added. An 8 m telescope for visible light, like Gemini, takes the place of the 6 m class.**
5. **Shadows and eclipses:** for light in this sprint, for heat later.
6. **The sprint is split:** 16e finishes the sensors view; 16f has the map, the climate, the Solar System and the telescope review.
7. **The map's reference pictures may be recorded anew** for the aurora and climate fixes of 16f, with pictures from before and after shown to the user first. Until then the map stays as it is.

### Decided by the user, 2 January 2027

- **The sensors view starts with the 0.4 m reflector,** in place of the Hubble class, which shows only a patch of a world that is near. A telescope already chosen for a ship stays.
