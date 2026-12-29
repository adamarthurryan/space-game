# Sprint 16d: questions and decisions for the end

On 29 December 2026 the user asked for the rest of the sprint to be built one step at a time with as little asking as possible: gather questions here, and look at them together at the end of the sprint. Pictures and notes go to the chat as they come. Looks 2 and 3 are therefore held together at the end, and step 12 takes up only what our own checks find.

Each entry says what was done meanwhile, so nothing waits on an answer.

## Decisions

1. **The magnetic field's strength.** The save keeps only whether a world has a field. Should the generator store the strength (the size of an aurora's ring; radiation later)? *Meanwhile:* aurorae use a size worked out from facts already saved.
2. **Largest maps over 5 s.** Continental maps take about 5.3 s, and the slowest battered icy worlds 7 to 8 s. *Meanwhile:* step 13 tries to bring them under; what's left comes here.
3. **Lava, sand and ice that look like stickers** on volcanic, arid and desert worlds (the blind critic's first fault). *Meanwhile:* left as they are until clouds and air are in, then judged again.
4. **Great ray systems.** Ours follow published lengths and fading, and come out fainter than Tycho's. Make a few stronger than that, for the look? *Meanwhile:* left as worked out.

## For step 12 (our own list, no answer needed)

- Callisto is now slightly too grey: its real ground keeps a trace of warmth (red over green about 1.11 on the game's map, ours 1.03).
- Rays of small craters look like drawn stars, on rock and on ice.
- Dark lava plains are smooth; Mercury has little contrast.
- For step 13: the crater follow-up made cratered rock and old ice 3 to 7% slower (`seed-1/gen-p3-m1` 5.7 s), and `generatedSurfaces.test.ts` runs close to its 30 s limit.

## Things only the user can check

- The laptop test on integrated graphics (`planning/notes/laptop-test-16d.md`), with Surface detail set to High by hand. Decision 640 waits on it.
