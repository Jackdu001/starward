# Progress

## Where things stand
Working on checkpoint 1 (the plan). Nothing is built yet.

## Done
- 2026-12-22: read the brief, looked at the reference frames (video area only).
- 2026-12-22: public repo created at https://github.com/Jackdu001/starward
- 2026-12-22: graphics check passed. Chrome draws on the RTX 4070 with no settings to change. A heavy 1080p test cloud took about 0.08 s to draw and about 0.07 to 0.12 s to turn into an image.
- 2026-12-22: tested the camera distance curve against the 12 stop times. They add up to 97 s and the counter values match the brief.

## In progress
- Research on facts, free assets and music (four agents). Results go into `docs/` when checked.

## Next
1. Write the plan from the research and show it to Jack (checkpoint 1). Wait for his OK before building.

## Checkpoints approved by Jack
(none yet)

## Choices made without asking
- `CLAUDE.md` stays on this PC only. The brief lists what goes in the public repo and it isn't on that list.

## Things found that the plan must handle
- The dive home crosses about 19 powers of ten in under 5 s. At its fastest each frame is about 24% closer than the one before, so it needs motion blur or it will strobe.
- Stops 2, 4 and 8 last 2 s, but callouts are meant to stay about 3 s. Those need to be one short title each.
- The counter shows distance from Earth, while section 4 lists distances from the Sun. They differ by up to 1 AU, which only matters inside the solar system.
- Alpha Centauri and the Pillars are about 61 degrees apart in the sky, so the path has to curve between them.
