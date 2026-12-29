# Sprint 16d: questions and decisions for the end

On 29 December 2026 the user asked for the rest of the sprint to be built one step at a time with as little asking as possible: gather questions here, and look at them together at the end of the sprint. Pictures and notes go to the chat as they come. Looks 2 and 3 are therefore held together at the end, and step 12 takes up only what our own checks find.

Each entry says what was done meanwhile, so nothing waits on an answer.

## Decisions

1. **The magnetic field's strength.** The save keeps only whether a world has a field. Should the generator store the strength (the size of an aurora's ring; radiation later)? *Meanwhile:* aurorae use a size worked out from facts already saved.
2. **Largest maps over 5 s.** After step 13 young, battered ice still takes about 7 s, and continental worlds 4.5 to 5 s in the built game (5.7 to 6.8 in the timing check, which still fails). Two or three background workers could share the largest map: three bring the ground's part from 7.3 to 4.2 s on young ice and from 4.7 to 3.5 on continents, for some 50 MB and a busy processor core each. Allow it, or accept the times and raise the limit? Recommended: decide after the laptop test, as only the last, sharpest map is slow and the view never stops for it. *Meanwhile:* one worker, limit unchanged.
3. **Lava, sand and ice that look like stickers** on volcanic, arid and desert worlds (the blind critic's first fault). *Meanwhile:* left as they are until clouds and air are in, then judged again.
4. **Great ray systems.** Ours follow published lengths and fading, and come out fainter than Tycho's. Make a few stronger than that, for the look? *Meanwhile:* left as worked out.
5. **The night side of locked worlds** (ice that nobody sees). Black, a twilight carried a little past the edge by the air, or faint starlight over the whole night? Pictures were sent with step 9a. Recommended: twilight, on worlds with real air; starlight brings back the grey night that was taken out on purpose. *Meanwhile:* black.
6. **How deep air is drawn.** It is drawn at 35% of its true depth (`AIR_SHOWN`), as at its true depth most worlds' ground pales away. Keep it? *Meanwhile:* 35%.
7. **Clouds off** hides the air and the thin blue limb too, for the barest view of the ground. Should the limb stay? *Meanwhile:* hidden.
8. **Aurorae on sub-Neptunes and Hycean worlds.** The facts say nothing of a magnetic field under a hydrogen envelope. *Meanwhile:* they have one, as the four real giants do. (Goes with question 1.)
9. **Should Clouds off hide aurorae** on generated worlds? *Meanwhile:* yes, like the air.
10. **How bright aurorae are.** The Earth's are about half as bright as its day side, far brighter than life, so that they can be seen. *Meanwhile:* as is.
11. **Two clues give their deposit away.** Pale crust is drawn only where there is an ore that a magma ocean leaves, and stained pools on young ice only over a brine deposit, as no other saved fact tells of either. Should the generator save "once melted" and how salty an ocean is, so that worlds without the deposit show them too? It means a new generator version and save format, so it would go together with question 1 if that is a yes. *Meanwhile:* left so.
12. **Deposits under newer ground.** Some sites lie buried under later lava or ice, sometimes with no feature left to find them by. Is that right (only a survey finds them), or should the generator not put them there? *Meanwhile:* marked `buried` in the developer view.
13. **Look 2's page** is `planning/notes/look-16d-2.md`: the Shortlist's worlds, what their maps should show, and room for the user's remarks. Its pictures are from before step 12, which mends much of what it finds; new ones come with step 12.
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
24. **The system browser's long lists** take 5.3 to 5.9 ms a row against a limit of 5. The code from before this sprint takes 5.0 to 5.8 on the same machine; the time goes into working out the bodies' histories. Look into it in a later sprint, or raise the limit? *Meanwhile:* left, failing.
25. **Separating what a world is from how it is seen.** For the cameras, wavelengths and exposures planned for later, step 13's notes in `planning/sprint-16d.md` list eight places where the code still mixes the two. Should that be a step of its own before the first sprint that needs it? *Meanwhile:* listed only.

## For step 12 (our own list, no answer needed)

- Callisto is now slightly too grey: its real ground keeps a trace of warmth (red over green about 1.11 on the game's map, ours 1.03).
- Rays of small craters look like drawn stars, on rock and on ice.
- Dark lava plains are smooth; Mercury has little contrast.
- Clouds (9a): dry worlds under some 10 bar of clear carbon dioxide look sea-blue, with no dust in the air; the thickest rain cloud is flat at noon; wind patches in the glint are faint; clouds drift off the coasts they formed on; `rain.ts` gives fast spinners one dry belt where the clouds have several.
- Beside our worlds the real Earth now looks too blue and nearly cloudless; see whether its own cloud map is drawn too faintly.
- Straight scratch-like lines in the night-side ice of locked worlds (seen in the starlight pictures).
- Aurorae (9b): red tops barely show from above; giants' rings are plain; some sources were cited from memory and need checking; their motion was tested but never watched.
- Clues (step 10): a salt pan in a crater still ends at a crisp wall; small pans on wet worlds are blocky close up; pale crust hardly shows; the stained pool on `seed-2/gen-p1` is one lone blot on a plain world.
- For step 13: a frame with an aurora filling the view takes 1.6 to 2.1 times as long in software rendering.
- For step 13: `surfaceFeatures` of wet worlds takes 190 ms whatever the map's size, half of the time of `generatedSurfaces.test.ts` (now in five parts; the same checks, no faster in all).
- For step 13: the crater follow-up made cratered rock and old ice 3 to 7% slower (`seed-1/gen-p3-m1` 5.7 s), and `generatedSurfaces.test.ts` runs close to its 30 s limit.

## Things only the user can check

- The laptop test on integrated graphics (`planning/notes/laptop-test-16d.md`), with Surface detail set to High by hand. Decision 640 waits on it.
