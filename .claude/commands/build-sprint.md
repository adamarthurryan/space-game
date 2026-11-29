---
description: build the next sprint
argument-hint: <sprint>
arguments:
  - sprint
---

Begin development of sprint $sprint from the planning doc in `/planning` Code each step in sequence, spawning a fresh subagent per step. Stop and prompt me only if open questions or ambiguities arise. Have each subagent report back a short summary, including any additional decisions that were made or deviations from the plan. After each step commit changes and push.
