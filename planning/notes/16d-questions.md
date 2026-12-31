# Sprint 16d: questions and decisions for the end

On 29 December 2026 the user asked for the rest of the sprint to be built one step at a time with as little asking as possible: gather questions here, and look at them together at the end of the sprint. Pictures and notes go to the chat as they come. Looks 2 and 3 are therefore held together at the end, and step 12 took up only what our own checks found. All building steps are now done.

Each entry says what was done meanwhile, so nothing waits on an answer.

## Answers from the closing look

Begun 31 December 2026, one question at a time.

- **The laptop test** looked good to the user: no trouble with performance, even on High. (No figures were given.)
- **What lags is the first making of a planet's maps and its clouds.** The user wants to move to **pre-rendered systems:** a fixed set of systems, chosen by some process for how interesting they are, with all their pictures made ahead of time and loaded when a system is opened on the map. To be planned; not part of this sprint's building steps. It bears on questions 2 and 24.
- **Question 1: yes, and the field's axis too.** The generator saves each field's strength and its axis (how far it leans from the spin axis, and which way). The aurora code already works out a lean, a direction and an offset of the middle from the seed (`dipoleOf` in `aurora.ts`), so these move into the generator's saved facts together. See the next answer for where they're kept.
- **The whole generation record is available in the game** (the user, on question 11), in place of adding facts to the save one by one. The map maker, saves and everything else can read all that is known of a system: its bodies, summary and every body's history. Anything worked out from it is a function on top. With pre-rendered systems the record is a data file on disk. It replaces decision 636's "the history log is not saved". Measured on six systems as JSON: 134 to 232 KB, 30 to 49 compressed, where the saved system alone is 56 to 100 and 14 to 23. The generator doesn't yet work out a field's strength and axis or an ocean's salt, so it must learn those; whether a world once melted may be readable from its history (to check). `HistoryEntry` lives in `generation/`, and the map maker is in `model/` below it, so its type must move down.
- **Question 11: yes, as long as it is plausible.** Pale crust and stained pools show wherever a world's past would cause them, with or without the deposit, so a clue means "worth a look". Only where the physics supports it: a floated crust needs a deep magma ocean on a body small enough to keep it; stained pools need salty water that reaches the surface. Sources to be checked when it is built.
- **Question 5: twilight, no stronger than the real thing.** The trial pictures looked too strong to the user. So its width and strength are worked out from the world's air, with no constant for looks: how far past the edge comes from how high its air still scatters light (gas, haze) and the world's radius; how bright, from how much light that air sends down, at the same exposure as the day side. At that exposure the Earth's own twilight is a narrow edge: light falls from some 400 lux at sunset to about 3 with the Sun 6° down, against 100,000 at noon. No air, no twilight. Most night-side ice stays dark until a later view with a longer exposure.

## Decisions

1. **The magnetic field's strength.** The save keeps only whether a world has a field. Should the generator store the strength (the size of an aurora's ring; radiation later)? *Meanwhile:* aurorae use a size worked out from facts already saved.
2. **Largest maps over 5 s.** After step 13 young, battered ice still takes about 7 s, and continental worlds 4.5 to 5 s in the built game (5.7 to 6.8 in the timing check, which still fails). Two or three background workers could share the largest map: three bring the ground's part from 7.3 to 4.2 s on young ice and from 4.7 to 3.5 on continents, for some 50 MB and a busy processor core each. Allow it, or accept the times and raise the limit? Recommended: decide after the laptop test, as only the last, sharpest map is slow and the view never stops for it. *Meanwhile:* one worker, limit unchanged.
3. **Lava, sand and ice that looked like stickers** on volcanic, arid and desert worlds. Step 12 mended most of it: lava has flows of several ages and fading shores, frost thins out, and dust softens dry ground. A few fresh black flows still look cut out (Cialuda III, Eileso I). Is it good enough now? *Meanwhile:* left as it is after step 12.
4. **Great ray systems.** Ours follow published lengths and fading, and come out fainter than Tycho's. Make a few stronger than that, for the look? *Meanwhile:* left as worked out.
5. **The night side of locked worlds** (ice that nobody sees). Black, a twilight carried a little past the edge by the air, or faint starlight over the whole night? Pictures were sent with step 9a. Recommended: twilight, on worlds with real air; starlight brings back the grey night that was taken out on purpose. *Meanwhile:* black.
6. **How deep air is drawn.** It is drawn at 35% of its true depth (`AIR_SHOWN`), as at its true depth most worlds' ground pales away. Keep it? *Meanwhile:* 35%.
7. **Clouds off** hides the air and the thin blue limb too, for the barest view of the ground. Should the limb stay? *Meanwhile:* hidden.
8. **Aurorae on sub-Neptunes and Hycean worlds.** The facts say nothing of a magnetic field under a hydrogen envelope. *Meanwhile:* they have one, as the four real giants do. (Goes with question 1.)
9. **Should Clouds off hide aurorae** on generated worlds? *Meanwhile:* yes, like the air.
10. **How bright aurorae are.** The Earth's are about half as bright as its day side, far brighter than life, so that they can be seen. *Meanwhile:* as is.
11. **Two clues give their deposit away.** Pale crust is drawn only where there is an ore that a magma ocean leaves, and stained pools on young ice only over a brine deposit, as no other saved fact tells of either. Should the generator save "once melted" and how salty an ocean is, so that worlds without the deposit show them too? It means a new generator version and save format, so it would go together with question 1 if that is a yes. *Meanwhile:* left so.
12. **Deposits under newer ground.** Some sites lie buried under later lava or ice, sometimes with no feature left to find them by. Is that right (only a survey finds them), or should the generator not put them there? *Meanwhile:* marked `buried` in the developer view.
13. **Look 2's page** is `planning/notes/look-16d-2.md`: the Shortlist's worlds, what their maps should show, and room for the user's remarks. Its pictures were made anew at step 14, from the finished code.
14. **Blotchy volcanic worlds and dark, dull ones.** The user put them off to a later sprint. Our review ranks lava's flat patches second among all faults. *Meanwhile:* step 12 gives lava softer edges and several ages, and volcanoes more shapes; the wide soft blotches stay for the later sprint.
15. **Thiandi V's frozen seas** are hidden by its closed cloud. *Meanwhile:* left, as the facts say so.
16. **The air's blue over land** stops growing at about 1.5 Earths of air, and over sea at 12. It is a choice for looks: true physics made plants mauve and dry ground look like sea. Keep it? *Meanwhile:* so. (Goes with question 6.)
17. **How much dust** dry worlds carry. Their dust is now as thick as over real deserts, and dry ground no longer looks like sea. It is one amount for a whole world, not less over its wet or living parts. Is the look right? *Meanwhile:* so.
18. **How heat is exposed.** One curve now says how bright heat glows on every world. It can't serve both ends: worlds near 1,500 K have nights almost black (Shaveille II, Kava I), and melt near 3,000 K is nearly one bright shade. An exposure for each world, as an eye or a camera would adjust, shows more at both ends, but two worlds' glows could no longer be compared by brightness. Recommended: an exposure for each world, still with no night brighter than its day. *Meanwhile:* one curve. The user has since said that later sprints will need different exposures and kinds of camera, which suits an exposure that is a setting of the view and not part of the world.
19. **The real Earth's sea** is tinted darker than its picture, to match our worlds' seas. Keep it? *Meanwhile:* tinted.
20. **Pink aurorae** (hydrogen worlds) are dimmer than the green and blue ones, as most of hydrogen's light can't be seen by eye. Keep it? *Meanwhile:* dimmer.
21. **Fewer active volcanoes.** Away from strong tides, 8% of the smallest volcanoes are now active, and more of the wide ones, where 35% of all were. The black "ink splats" are mostly gone, but volcanic worlds are plainer from afar and fewer lava lakes glow at night. Keep it? *Meanwhile:* so. (Goes with the later sprint in question 14.)
22. **Giavos IV a**, on the list of worlds to leave alone, lost most of its black flows to the same rule; its craters, sulfur and vents are as they were. Is that all right? *Meanwhile:* left so.
23. **Small ground faults not mended:** pale crust hardly shows, one lone stained pool on `seed-2/gen-p1`, salt pans that end at a crater wall or look blocky close up, Mercury's low contrast. Callisto's grey was looked at and left: ours follows Hubble's measurements. Do any of these matter enough for a later sprint? *Meanwhile:* left.
24. **The system browser's long lists** take 4.7 to 5.9 ms a row from run to run against a limit of 5 (the last full run passed). The code from before this sprint takes 5.0 to 5.8 on the same machine; the time goes into working out the bodies' histories. Look into it in a later sprint, or raise the limit? *Meanwhile:* left; the check passes or fails by the run.
25. **Separating what a world is from how it is seen.** For the cameras, wavelengths and exposures planned for later, step 13's notes in `planning/sprint-16d.md` list eight places where the code still mixes the two. Should that be a step of its own before the first sprint that needs it? *Meanwhile:* listed only.
26. **Snow in rows.** On Kesi V's mountains (`seed-57/gen-p5`) the snow lies in even rows. Found at step 14. *Meanwhile:* left, for the changes after the closing look.

## Left over from our own lists (no answer needed)

What steps 12 and 13 finished has gone from here; their notes in [sprint-16d.md](../sprint-16d.md#step-12a-notes-air-clouds-light-and-heat) say what was done. Still so, besides question 23:

- Straight scratch-like lines in the night-side ice of locked worlds. Bent ones were tried and looked no better. Nobody sees them while the night is black, so they matter only if question 5 lights it.
- Aurorae: little of their red tops shows from above. How smoothly they move at 60 frames a second can only be seen on a real graphics card, as can what a view full of them costs (in software some five times the bare planet).

## Things only the user can check

- The laptop test on integrated graphics (`planning/notes/laptop-test-16d.md`), with Surface detail set to High by hand. Decision 640 waits on it.
