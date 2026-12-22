# Progress

## Where things stand
**Checkpoint 1 is approved. Building toward checkpoint 2 (the look test).**

## Done
- 2026-12-22: read the brief, looked at the reference frames (video area only).
- 2026-12-22: public repo created at https://github.com/Jackdu001/starward
- 2026-12-22: graphics check passed. Chrome draws on the RTX 4070 with no settings to change. A heavy 1080p test cloud took about 0.08 s to draw and about 0.1 s to turn into an image.
- 2026-12-22: facts, free assets and music researched, then re-checked by a separate reviewer. See `docs/facts.md` and `docs/assets.md`.
- 2026-12-22: plan written (`docs/plan.md`), checked by a builder and a brief checker, and fixed. Biggest fixes: the camera now brakes at each close-up, Earth is large at the end of the opening, and the climb has a middle layer between street and orbit.
- 2026-12-22: all free assets downloaded (618 MB, in `assets/raw`, not committed; `npm run assets` fetches them again).
- 2026-12-22: foundation built and tested with stand-in shapes: camera path, counter, display, engine, frame saving. `npm run check` tests the path, counter and on-screen text. How to build a zone: `docs/building.md`.

## Next
1. Build the zones in `src/zones/` (any file that still imports `_standin.js` is not built yet), each checked by someone who did not build it.
2. Then the look test (checkpoint 2): stills of Shibuya, Earth, Oort cloud, Pillars and Milky Way.

## Checkpoints approved by Jack
- 2026-12-22, checkpoint 1 (plan): approved by Jack by voice, including the 7 changes from the brief and the free downloads. He asked for one change: SHAPED BY STARLIGHT 星光塑造 instead of Carved by starlight.

## Choices made without asking
- `CLAUDE.md` stays on this PC only. The brief lists what goes in the public repo and it isn't on that list.
- Look: real data where it exists, code for the rest. Reasons are in `docs/plan.md`.
- Shibuya is added to the look test, because it is the hardest shot.

## Music (for checkpoint 4)
Ten free candidates found, not listened to. Strongest on license: Scott Buckley (Aphelion, Shadows and Dust, Machina, Computations in a Snowstorm), JMHBM (Futuristic), Amarent (Outer Space), Kevin MacLeod (Space 1990, Odyssey). Weaker: Interface by Three Chain Links (its pages disagree on the license), Voyager by JohnJRenns (share-alike). Still to do: look at Pixabay, open every link in a real browser, find more synthwave, trim to 7.
