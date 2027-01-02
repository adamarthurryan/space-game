---
description: build the next sprint
argument-hint: <sprint>
arguments:
  - sprint
---

Begin development of sprint $sprint from the planning doc in `/planning` Code each step in sequence, spawning a fresh subagent per step. Stop and prompt me only if open questions or ambiguities arise. Have each subagent report back a short summary, including any additional decisions that were made or deviations from the plan. After each step commit changes and push.

Tell each subagent to read and follow `planning/step-brief.md` first.

At a look checkpoint, and at the end of the sprint, if the sprint changed `src/generation/systems/` (or decided or planned anything for it), bring `docs/guides/generator.md` up to date, including its "last brought up to date" line, and commit it.
