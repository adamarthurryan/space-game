# Play-test feedback (sprint 10b)

A working file for collecting play-test notes before sprint 10b is planned. Capture fast while playing, triage afterwards. Each session gets its own section at the bottom; items keep their ID for good, so the sprint plan and commits can refer to them (`F-012`).

## How to run a session

1. Pick one or two **scripts** below (or play freely and say so). Note the build (`git rev-parse --short HEAD`) and the scenario.
2. Play for 20–40 minutes. Whenever something snags, write **one line** in the capture format. Don't stop to fix or design it.
3. At the end, spend five minutes on the **reflection prompts**, then add a screenshot or two of anything visual (put them in `planning/notes/playtest/` and link them).
4. Triage later, in one sitting, across all sessions (see [Triage](#triage)).

### Capture format

One line per item, written while playing:

```
- F-### [area] what happened → what I expected (or: why it bothered me)
```

Optional trailing tags, only if obvious at the time: `!` (it hurt: lost work, wrong result, had to restart), `?` (not sure it's a problem), `+` (something that worked well; keep it).

Areas: `map`, `camera`, `labels`, `timeline`, `clock`, `sidebar-left`, `inspector`, `plan`, `node-editor`, `tools`, `porkchop`, `target`, `rendezvous`, `fleets`, `alarms`, `filters`, `saves`, `menu`, `keys`, `units`, `perf`, `text` (wording, tooltips), `other`.

Examples:

```
- F-001 [inspector] Opening a tool scrolls the Orbit section out of view → keep the section I was reading in place
- F-002 [timeline] Right-click "Warp to this time" lands a few seconds early on ×10⁷ ?
- F-003 [keys] N while hovering the target's orbit adds a node to the active ship's path, not where the ghost was !
- F-004 [porkchop] Hohmann windows list under the plot is great for a quick read +
```

### Scripts

Each covers a slice of the game. Do them in the default real-system sandbox unless noted.

| #   | Script                       | Steps |
| --- | ---------------------------- | ----- |
| S1  | First five minutes           | New game. Without the docs, find a ship, fly it, read its orbit, add a node, warp to it. Note every moment of "where is…?" |
| S2  | Lunar flight by hand         | LEO → trans-lunar injection → lunar orbit insertion using only the node editor and gizmo. Then redo it with the planning tools. |
| S3  | Mars by porkchop             | Target Mars, open the porkchop, pick a cell other than the cheapest, apply, warp through departure, mid-course, capture. |
| S4  | Rendezvous and dock          | Near-target spawn; intercept, fine-tune closest approach, match velocity, arm Dock on rendezvous, warp. Undock and leave. |
| S5  | Fleet juggling               | Five or more ships in two fleets on different missions; use `[ ] { } I`, alarms, Show on timeline and filters to keep all of them moving without missing an event. |
| S6  | Save, quit, resume           | Save mid-transfer, reload, export, import, check that nothing changed. Use the autosave. |
| S7  | Busy system                  | Stress scene at ×10⁷; pan, zoom, select through the clutter; check labels and the frame rate. |
| S8  | Sidebar tour                 | Select one of each: ship (active, inactive, docked), body, fleet, node. For each, read the whole inspector top to bottom and note what you looked for and where you found it (or didn't). |

### Reflection prompts

Answer the ones that apply, a line or two each, at the end of the session:

- What did I do most often, and how many clicks or keys did it take?
- Where did I look for something and find it elsewhere (or not at all)?
- What did I have to remember or work out in my head that the screen could have told me?
- Which numbers did I read, and were they where my eye already was?
- Was I ever unsure what the game was doing (warp, preview, which ship was active, which node was selected)?
- What did I avoid doing because it was fiddly?
- In the sidebars: which sections did I open, which did I never open, and which did I close because they were in the way?
- What surprised me in a good way?

## Triage

Done once the sessions are in, before the sprint is planned. Every captured item gets a row; nothing is dropped silently.

| ID    | Area      | Kind     | Sev | Size | Decision | Note |
| ----- | --------- | -------- | --- | ---- | -------- | ---- |
| F-001 | inspector | friction | 2   | S    | 10b      |      |

- **Kind:** `bug` (does the wrong thing), `friction` (works, but costs effort), `clarity` (works, but hard to read or understand), `layout` (sidebar or panel structure), `polish` (looks or feels off), `idea` (a new feature).
- **Sev:** 1 hurts play (lost work, wrong result), 2 slows every session, 3 noticeable, 4 cosmetic.
- **Size:** S under an hour, M a few hours, L a day or more.
- **Decision:** `10b` (in the sprint), `layout` (absorbed by the sidebar restructure), `later` (named sprint or milestone), `no` (with a reason), `dup F-###`.

Rule of thumb for 10b: kinds `bug`, `friction`, `clarity` and `polish` at size S or M go in; `layout` items feed the sidebar design; `idea` and size L items go to `later` unless they are severity 1.

### Prompt for Claude to triage

> Read `planning/notes/playtest-feedback.md`. For every captured item not yet in the triage table, add a row with kind, severity, size and a proposed decision, using the rules in the Triage section. Check the code for each item marked `!` or `bug` and note the likely cause in one line. Group duplicates. Then list the `layout` items as an inventory of sidebar problems, and the items you are least sure about as questions for me.

## Sessions

<!-- Copy this block for each session. -->

### Session 1 — YYYY-MM-DD

- **Build:** `abc1234`
- **Scenario / scripts:** S1, S8
- **Length:** 30 min

**Captured:**

- F-001 [area] …

**Reflection:**

- …

**Screenshots:**

- …
