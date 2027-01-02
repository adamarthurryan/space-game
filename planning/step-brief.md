# Standing brief for every step of a sprint

Each subagent that builds a step (`/build-sprint`) reads this first. What is particular to a step is in its own prompt and in the sprint's plan. Agreed with the user on 2 January 2027, from what made the steps of sprint 16e slow or quick.

## Before starting

- Read `CLAUDE.md`, the whole sprint plan including its Build notes, then the `CLAUDE.md` of each layer you touch.
- Build your step only. Settle the hard questions named in your prompt before writing code.

## Rules

- Never read or edit `docs/human/`. Never put the user's name, project or personal details in web requests. No AI model names in code, comments or docs. Don't commit `test/smoke/out`.
- Change only the looks and seed facts that the plan names.
- Comments cite the sprint's decision numbers. Match the codebase's style. Tests go with the code. Update a layer's `CLAUDE.md` when its entry points or rules change.
- Look up facts and published laws on the web, not from memory. Cite them in the code and in `docs/bibliography.md`, and say what wasn't read.
- Report measured numbers, and failures as they are. Never weaken or skip a test to get it passing. If an expectation has to change, say which and why.
- Never re-record the map's reference pictures (`SHADERS_RECORD=1`) to make a failure go away. If that seems unavoidable, stop and report the differences.
- Stop only processes you started. Look at what something holds before deleting it, if you didn't create it.

## Checks

- While developing, run only the tests and browser checks you touch.
- Once, on the final code: lint, build and `format:check` together; then `npm test` by itself; then `SMOKE_JOBS=2 npm run smoke` if anything visible changed. Repeat only if code changes afterwards.
- Don't edit source while the browser checks run in the same folder.

## Time

- Compare with older code only if a check fails, and then only that check.
- Look into a picture fault with one world, a small window and one page.
- Never wait a fixed time. Work on the next part while a long command runs.
- If a time limit is missed, run that check alone again first: a cloud machine's speed can vary threefold.
- New browser checks go in parts of their own, under about 30 seconds each. Measuring scripts take about a minute.
- Make 8 to 12 sample pictures, no more.

## Finish

- Add a Build notes entry: what was built, decisions, deviations, and notes for later steps.
- Commit and push to the session's branch. No pull request.
- If only the user can settle something, stop and report it with a recommendation. Otherwise choose, and record it.
- Report in under 250 words: what was built, decisions, deviations, check results, the time taken and what took longest.
