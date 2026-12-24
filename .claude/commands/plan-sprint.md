---
description: plan the next sprint
argument-hint: <sprint> <milestone> [area]
arguments:
  - sprint
  - milestone
  - area
---

Read the Milestone $milestone sprint list from `/planning`, and "Layered structure" in docs/architecture.md. Propose a detailed plan for sprint $sprint: files to create, interfaces, data models, tests, and acceptance criteria. Ask me about anything ambiguous. Save the plan to a markdown file in `/planning`.

Area: $area

If an area is given (a group or layer of `src/`, such as `generation/systems`), read only that folder's `CLAUDE.md`, the architecture sections about it, and the exports of the layers it imports. If none is given, work out which layers the sprint touches, and read the architecture sections for those. If the sprint needs changes in more than one area, first plan the interface between them, then each area as its own section that can be built from that interface alone.
