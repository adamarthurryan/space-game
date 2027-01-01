# What a system's maps weigh, and how long they take (sprint 16e, step 6)

Measured on 1 January 2027 with `node scripts/surfaces/sizes.mjs` (`--help`), at the code of step 5: the game's own map job, built as the game is, in workers in Chrome 159. The machine has 4 cores (a 2.1 GHz Xeon, in a virtual machine), 15 GB, and no graphics card. Nothing else ran, and the page drew nothing. MB is 10⁶ bytes.

**A system is 15 to 135 MB, 64 on average, so the last 10 would be some 640 MB. The user decided on 1 January 2027, having seen this: the last 5 systems, with all their maps** (B under [The limit](#the-limit)), some 320 MB.

**Chosen:** each pixel less its left neighbour, channels apart, through `deflate-raw`; the plan's rule for the number of workers, `min(3, hardwareConcurrency − 2)` and at least 1.

## The six systems

Picked to run from small to the largest. Over seed-1 to seed-400 a system has 2 to 32 worlds with maps, 15 in the middle and 15.7 on average. These six hold 109. 82 have slopes (giants have none), 10 have clouds of their own.

| | Worlds | Raw | Level 0 | Level 1 | Level 2 | **All, packed** |
| --- | --- | --- | --- | --- | --- | --- |
| seed-7 | 5 | 123 MB | 0.1 | 3.4 | 11.8 | **15** |
| seed-25 | 13 | 263 MB | 0.1 | 11.5 | 44.0 | **56** |
| seed-75 (two worlds with seas, four skies) | 17 | 381 MB | 0.2 | 16.5 | 60.9 | **78** |
| seed-30 (one molten) | 19 | 426 MB | 0.2 | 15.7 | 57.3 | **73** |
| seed-4 | 23 | 473 MB | 0.2 | 19.1 | 70.0 | **89** |
| seed-391 (the most worlds of the 400) | 32 | 646 MB | 0.3 | 28.1 | 106.6 | **135** |

That is 4.1 MB a world. Level 2 is four fifths of it. By kind, one world's largest map: old cratered ice 4.7 MB (half of all worlds, and two thirds of the bytes), molten 3.1, continental 2.4 and as much again for its clouds, other ice 2.0, cratered rock 1.9, volcanic 1.8, giants 1.4.

## Each way of packing

All six systems, level 2, MB. Level 1 keeps the same order; at level 0 (1.2 MB in all) it hardly matters. **Every layer of all 357 maps came back exactly the same, by every way.** `gzip` is `deflate-raw` with 18 bytes more, and no faster.

| Layer (maps that have it) | Raw | As it is | Channels or bytes apart | Less the row above | Less the left | Median of both |
| --- | --- | --- | --- | --- | --- | --- |
| Colour (109) | 914.4 | 199.0 | 288.6 | 269.9 | 248.8 | 250.2 |
| …red and blue less green | | | | | **172.1** | 181.8 |
| Slopes (82) | 343.9 | 179.2 | 165.0 | 160.0 | **145.7** | 145.9 |
| Temperature (109) | 457.2 | 4.2 | 3.5 | 2.3 | **2.1** | 2.6 |
| Cloud cover (10) | 41.9 | 24.4 | 22.1 | 18.7 | **16.3** | 16.1 |
| A giant's `clear` (27) | 56.6 | 16.8 | 16.8 | 15.1 | **13.0** | 13.5 |
| Melt's share (5) | 10.5 | 0.41 | 0.41 | 0.52 | **0.45** | 0.50 |
| Melt's heat (5) | 21.0 | 0.47 | 0.53 | 0.69 | **0.58** | 0.67 |
| Wind (4) | 0.5 | 0.45 | 0.45 | 0.38 | **0.34** | 0.32 |
| Light on clouds (2) | 0.3 | 0.01 | 0.01 | 0.01 | **0.01** | 0.01 |
| **All** | 1,846 | 425 | | | **351** | |

- **The plan's guess, each row less the one above, is worse than the raw bytes for colours** and worse than the left neighbour for most layers. Colours repeat whole pixels, which deflate finds by itself; what helps is taking green from red and blue as well.
- **Two-byte numbers** (heat, melt's heat) are differenced as numbers and then split, all high bytes before all low ones.
- **A layer with one value is kept as that value.** Not one in these maps is so; one that is nearly so packs to a few kB.
- **The smallest found is lossless WebP** for colours: on all six 160 MB, 7% less than what was chosen. It is not worth it: it goes through a canvas, so the water mask must be packed apart, Safari writes none, and some browsers add noise to what a canvas gives back.
- **Brotli and Zstandard** are named in the standard, but this Chrome's `CompressionStream` refuses both. The script tries them wherever they are there.

**Time,** one worker alone, seed-75's 21 largest maps (17 worlds; 304 MB raw):

| | To pack | To unpack |
| --- | --- | --- |
| Colour: as it is / chosen | 3.5 s / 6.4 s | 0.3 s / 1.7 s |
| Slopes | 1.3 / 2.2 | 0.2 / 0.7 |
| Temperature | 0.2 / 0.6 | 0.1 / 0.5 |
| One level 2 map, all its layers, chosen | about 0.5 s | 0.17 s (0.23 at most) |
| One level 1 map | about 0.14 s | 0.05 s |

So a map from the disk is there in about a fifth of a second, where it took 1 to 6 s to make. Left as it is it would unpack in 0.04 s, for a fifth more bytes. Unpacking belongs in a worker as well.

## Filling a system

Every map of a system, in the plan's order (each level for all worlds before the next, the largest worlds first, ground then clouds), made, packed and written to IndexedDB. Each of these 18 runs was made, in a browser of its own. Seconds:

| | 1 worker | 2 workers | 3 workers | Level 1 done, with 2 |
| --- | --- | --- | --- | --- |
| seed-7 | 30 | 18 | 14 | 6 |
| seed-25 | 60 | 30 | 23 | 7 |
| seed-75 | 104 | 55 | 39 | 15 |
| seed-30 | 91 | 50 | 35 | 13 |
| seed-4 | 107 | 57 | 38 | 13 |
| seed-391 | 142 | 74 | 50 | 16 |

- Two workers are 1.7 to 2.0 times as fast as one, and three 2.2 to 2.8 times. Packing is 12 to 16% of the work. Writing is no cost (0.9 s in all at most, spread over the fill), and reading a whole system back takes under 0.4 s.
- **One world's level 2 map** takes 4.1 s in the middle for continental ground, 4.0 for old ice, 3 to 4.1 for other ground, 0.9 for a giant and 1.2 to 1.6 for clouds. The slowest was 5.9 s.
- **Level 0 takes up to 2.5 s with two workers, and nearly all of it is weather** (0.4 to 0.6 s for a world with clouds), which is worked out again at each level, as a worker remembers only three worlds' (`clouds.ts`). In systems with many skies that is a few seconds of the fill. Not changed.

**Memory,** the page's whole process, its workers with it, at the peak (131 to 134 MB idle):

| | 1 worker | 2 workers | 3 workers |
| --- | --- | --- | --- |
| At level 1 | 250 to 401 MB | 308 to 528 | 362 to 670 |
| At level 2 | 345 to 592 MB | 424 to 950 | 509 to 1,267 |

So three workers on level 2 maps add up to 1.1 GB for the half minute or so that it takes. A map in the making holds about 34 MB of layers and up to 26 MB of finished ones, so most of the peak is memory the browser hasn't yet taken back.

**The number of workers:** the plan's rule stands. It gives 2 here, and 3 on a machine that shows 5 cores or more. A third worker saves nearly a third of the time, for some 300 MB. More than 3 wasn't tried.

## On a desktop

Not measured. A current desktop's or laptop's core is faster than this server's, so making should take less time, and 3 workers would run there. The sizes are the same everywhere. With 4 cores and software rendering, the game's own drawing competes with the workers; here the page was still, so a fill during play will take longer than these numbers on this machine, and what it does to the map's frame rate is for step 8 to measure.

## The limit

Level 2 kept, on average: 64 MB a system, **some 640 MB for 10**; if all 10 were as large as the largest here, 1.35 GB. "Some tens of megabytes" holds for most systems but not for large ones, so the plan gives the choice to the user:

| | 10 average systems | What it costs |
| --- | --- | --- |
| **A. As planned: 10 systems, level 2 on disk** | 640 MB | Disk |
| B. 5 systems | 320 MB | The sixth last opened is made again: half a minute to a minute |
| C. Level 2 not kept | 140 MB | 1 to 6 s of a less sharp map at each close look, in every session |

**Chosen by the user: B.** Recommended had been A. Browsers allow far more: Chrome and Safari 60% of the disk, Firefox the smaller of 10% of the disk and 10 GiB ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). The cache can always be made again, and C would lose what it is for. If the size is a worry, B is the better cut.

**For step 7, whichever it is:** the saves are in the same origin and share its quota. A save that fails for lack of room should drop the cached maps and try again.

## The limit on time

**Settled by the user on 1 January 2027, after this was written:** a largest map may take 10 s, and perhaps more later, as quality goes before speed of rendering; a system browser's row 10 ms. The time to fill a system is reported and not limited, so the proposal below is not taken up.

`npm run perf`, once, on step 5's code: 23 pass and 2 fail.

- **`continental`'s largest map took 6.1 s, over its 5 s.** In the built worker the four real continental worlds took 4.1 s in the middle and 5.3 at most.
- **The system browser's rows** took 5.5 ms each, and 5.4 alone, over their 5 ms. The code before the sprint takes 5.3 on this machine today, so the sprint adds some 2% and the limit was already missed. Left as it is.

**Proposed, in place of the 5 s a map** (for step 8, when there is a fill to time):

- **Filling seed-75, a little over the average, in at most 75 s with 2 workers on this machine**, by `sizes.mjs` or the fill itself in Chrome: 55 s now, and a third more for the machine's moods.
- In `npm run perf`, which has one thread and no browser, the same system's maps of all three levels, ground and clouds without packing. They take 92 s in one built worker; Vitest's are slower, so the number is to be set from its first run there, and not from this one.
- The limits for levels 0 and 1, which are what a player waits for, stay as they are.
