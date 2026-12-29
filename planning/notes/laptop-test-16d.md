# Laptop test: Surface detail on integrated graphics

For the user, about 20 minutes. It asks one question: do a laptop's own graphics keep up with **High**, now the default, or should the default be lower? (Decision 640 can't be called met without this. Cloud sessions have no graphics hardware.)

## Before you start

1. Plug the laptop in, close other heavy programs, and use Chrome.
2. If the laptop has a second, dedicated graphics chip, make Chrome use the integrated one: on Windows, Settings → System → Display → Graphics → Chrome → Power saving, then restart Chrome.
3. Open `chrome://gpu`. Under **Graphics Feature Status**, WebGL should say **Hardware accelerated**. Note the name after **GL_RENDERER**.
4. In the project folder: `git pull`, `npm install`, `npm run dev`, then open http://localhost:5173 and maximise the window.

## Set the scene

1. Menu (≡) → **New game ▾** → **Generated system…**, seed `seed-106`, **Create**. The system is called Bello.
2. Menu → **Settings** → **Surface detail** → **High**. Press it even if it looks right: an older saved setting is kept. Close the menu.
3. In the System list open **Bello VII**, click **Bello VII a** (a cratered, icy moon) and press `F` to focus it. Zoom in until it nearly fills the map's height.
4. Wait 10 seconds, so that its largest map is made. Turn the view until the line between day and night is in sight: craters should stand out there.

## Part 1: how smoothly it turns

Do this three times with the same view: Surface detail on **High**, then **Standard**, then **Generic**. Wait 10 seconds after each change.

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

2. Drag to turn the view for 15 seconds, until a line prints.
3. **Write down** the line (columns 1 to 3 of the table), and whether turning felt smooth, slightly rough or not smooth.

## Part 2: clouds and aurorae

Set Surface detail back to **High**.

1. Focus **Bello V** (seas, land and clouds) and zoom in until it nearly fills the map's height. Wait 15 seconds.
2. Paste the same lines again and turn the view until a line prints. **Write it down** (row "Bello V").
3. Now the night side: turn until the planet is dark. Blue and violet curtains of light stand at its top or bottom edge. Tilt the view towards that pole until you see them as a ring, and zoom in until the ring fills most of the view.
4. Paste the lines again, turn the view a little back and forth, and **write the line down** (row "Aurora"). This is the heaviest thing drawn, so it matters most.

## Part 3: how long maps take

1. Reload the page and make `seed-106` again, on **High**.
2. Focus **Bello V** and zoom in at once until it nearly fills the map's height. Count the seconds until it has clouds and sharp coasts and nothing changes any more. **Write down** the seconds.
3. Do the same with **Bello VII a**. **Write down** the seconds.
4. Click quickly through six or seven planets and moons, focusing each. **Write down** whether the view froze at any time, and about how long a world stayed a plain ball.
5. Play at a high warp (▶▶ a few times) for a minute with the whole system in view. **Write down** any stutter.

## What to write down

| On High unless it says otherwise | The printed line | Smooth, slightly rough, or not |
| --- | --- | --- |
| Bello VII a, High | | |
| Bello VII a, Standard | | |
| Bello VII a, Generic | | |
| Bello V | | |
| Aurora | | |

| | Seconds |
| --- | --- |
| Bello V finished | |
| Bello VII a finished | |

- The laptop's model, the GL_RENDERER name, the window's size and the screen's scaling (100%, 150%…).
- Any freeze, and what you were doing.
- Whether the fans or the heat rose more on High.
- Whether the relief looks right near the line between day and night: too strong, too weak, or lit from the wrong side.
- Any message in red in the console.

**Reading it.** A 60 Hz screen caps the count at 60 fps (median 16.7 ms), so equal numbers at 60 mean that all three keep up. High stays the default if it holds about 60 fps, or is within a tenth of Standard. If High is slower than that but Standard isn't, tell me the figures, and we choose between a lower default and a lighter High. For comparison, a cloud session's processor needs about 11 s for Bello V and 6 s for Bello VII a, and its maps take 25 to 65 MB of graphics memory with up to eight worlds visited.

**Without the clicking,** the same comparison can run by itself (it needs Google Chrome and takes a minute each; stop `npm run dev` or leave it, either is fine). In a Linux or macOS terminal:

```sh
for d in high standard generic; do
  SMOKE_GPU=1 PERF_DETAIL=$d PERF_SEED=seed-106 PERF_BODY=gen-p7-m1 npm run smoke:perf
done
```

Send the line for each that starts with `seed-106 gen-p7-m1`. If the figures there are only a few frames a second, it ran without the graphics hardware and doesn't count.
