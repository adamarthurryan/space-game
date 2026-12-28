# Laptop test: Surface detail on integrated graphics

For the user, about 15 minutes. It asks one question: does a laptop's own graphics keep up with **High**, now the default, or should the default be lower? (Decision 640 can't be called met without this. Cloud sessions have no graphics hardware.)

## Before you start

1. Plug the laptop in, close other heavy programs, and use Chrome.
2. If the laptop has a second, dedicated graphics chip, make Chrome use the integrated one: on Windows, Settings → System → Display → Graphics → Chrome → Power saving, then restart Chrome.
3. Open `chrome://gpu`. Under **Graphics Feature Status**, WebGL should say **Hardware accelerated**. Note the name after **GL_RENDERER**.
4. In the project folder: `git pull`, `npm install`, `npm run dev`, then open http://localhost:5173 and maximise the window.

## Set the scene

1. Menu (≡) → **New game ▾** → **Generated system…**, seed `seed-106`, **Create**. The system is called Bello.
2. Menu → **Settings** → **Surface detail** → **High**. Press it even if you never changed this setting: an older saved Standard is kept, so High may not be on yet.
3. Close the menu. In the System list open **Bello VII**, click **Bello VII a** (a cratered, icy moon) and press `F` to focus it. Zoom in until it nearly fills the map's height.
4. Wait 10 seconds, so that its largest map is made. Turn the view until the line between day and night is in sight: craters should stand out there.

## Measure

Do this three times, with Surface detail on **High**, then **Standard**, then **Generic**, with the same view. Wait 10 seconds after each change.

1. Press F12 for the developer tools, open **Console**, paste this and press Enter (Chrome may ask you to type `allow pasting` first):

   ```js
   (async () => {
     const t = [];
     let last = await new Promise(requestAnimationFrame);
     const end = last + 15000;
     while (last < end) {
       const now = await new Promise(requestAnimationFrame);
       t.push(now - last);
       last = now;
     }
     t.sort((a, b) => a - b);
     const at = (f) => t[Math.floor(f * t.length)].toFixed(1);
     const mb = (window.__spaceGame.surfaces().bytes / 2 ** 20).toFixed(0);
     console.log(`${Math.round(t.length / 15)} fps, median ${at(0.5)} ms, slowest 5% over ${at(0.95)} ms, maps ${mb} MB`);
   })();
   ```

2. Drag to turn the view for the 15 seconds until the line prints. Copy the line down.

Then, on **High** only:

3. Focus **Bello V** (seas and continents) and **Bello VII** (a gas giant) the same way, and turn round each for a few seconds.
4. Click quickly through six or seven planets and moons, focusing each. Watch for the view freezing, and for how long a world stays a plain ball before its map appears.
5. Play at a high warp (▶▶ a few times) for a minute with the whole system in view.

## What to report

| | High | Standard | Generic |
| --- | --- | --- | --- |
| The printed line | | | |
| Smooth when turning? (yes, slightly rough, no) | | | |

- The laptop's model, the GL_RENDERER name, the window's size and the screen's scaling (100%, 150%…).
- Any freeze, and what you were doing. About how long a world stayed plain.
- Whether the fans or the heat rose more on High.
- Whether the relief looks right near the line between day and night: too strong, too weak, or lit from the wrong side.
- Any message in red in the console.

**Reading it.** A 60 Hz screen caps the count at 60 fps (median 16.7 ms), so equal numbers at 60 mean that all three keep up. High stays the default if it holds about 60 fps, or is within a tenth of Standard. If High is slower than that but Standard isn't, tell me the figures, and we choose between a lower default and a lighter High.

**Without the clicking,** the same comparison can run by itself (it needs Google Chrome and takes a minute each; stop `npm run dev` or leave it, either is fine). In a Linux or macOS terminal:

```sh
for d in high standard generic; do
  SMOKE_GPU=1 PERF_DETAIL=$d PERF_SEED=seed-106 PERF_BODY=gen-p7-m1 npm run smoke:perf
done
```

Send the line for each that starts with `seed-106 gen-p7-m1`. If the figures there are only a few frames a second, it ran without the graphics hardware and doesn't count.
