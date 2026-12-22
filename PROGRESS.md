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
- 2026-12-22, 2:35 a.m.: four of the five parts have a working version, saved unfinished. Scores out of 10 (pass is 8): Shibuya 5; Earth to Pluto 4; stars to Alpha Centauri 5, then 6; Pillars 5, then 7. **None has passed yet.** The Milky Way part (`src/zones/galaxy.js`) is still a stand-in. Open problems are in `docs/check-notes.md`.
- 2026-12-22, 2:41 a.m.: stars to Alpha Centauri had its third check: 6 out of 10, **not passed**. Main problem: the heliopause. Jack said to fix it again with Opus. Started 2:45 a.m.: one Opus 5.6 fixer at extra effort with a new heliopause design (one faint curved wall of light instead of wavy lines), then one fresh Opus check (its fourth). The Milky Way build has started.
- 2026-12-22, 2:50 a.m.: two shared fixes done and tested: half-faded titles no longer look hollow, and an empty moment no longer keeps the last picture. Second checks: Shibuya 6, Earth to Pluto 7 (both being fixed again).
- 2026-12-22, 3:00 a.m.: Pillars had its third check (by Opus): 7 out of 10, **not passed**. The middle (62 to 79 s) is close; the arrival, the base of the pillars and the departure (79 to 85.5 s) are not. Reported to Jack; waiting for the decision before fixing that part again. The counter running backwards at 81 to 82.6 s is a shared path fix.
- 2026-12-22, 3:03 a.m.: Shibuya had its third check (the first by Opus): 5 out of 10, **not passed**, 8 major problems. Reported to Jack; waiting for the decision before fixing that part again. Two of the listed faults are shared ones for the lead: the camera jerk at 4.30 s (also 80.60 and 91.80 s) in path.js, and the small credit line.
- 2026-12-22, 3:03 a.m. (by voice): Jack said to fix the Pillars again with Opus. One Opus fixer, then one fresh Opus check; report the score after it. The Milky Way's first version is built and having its first check.
- 2026-12-22, 3:08 a.m.: Jack said to fix Shibuya again with two Opus fixers at once: one owns the street (`city*.js`), one owns the climb and clouds (`climb*.js`). One fresh Opus check follows; report the score, and if it is under 8, wait for Jack.
- The camera jerk at 4.30 s is fixed in `src/core/path.js` (the look down now starts at 4.0 s; biggest sudden change in turning speed there went from 0.555 to 0.020 degrees per frame). The edit is in the working copy and gets saved with the Edge and Pillars fixers' changes to the same file. Still open: the same kind of jerk at 91.80 s, and the one at 80.60 s if the Pillars fixer leaves it.
- 2026-12-22, 3:10 a.m.: Earth to Pluto had its third check (the first by Opus): 6 out of 10, **not passed**, 5 major problems. Reported to Jack; waiting for the decision before fixing that part again. The Tokyo join is partly in `climb.js`, which the Shibuya climb fixer is rebuilding now. The title line that jumped sides at 11.97 s is fixed (hud.js, strings.js). The zoom blur no longer stops at exactly 8 s, but that did not cure the city-light ticks: their cause is in earth.js, so they belong to the next Planets fix.
- 2026-12-22, 3:17 a.m.: Jack said to fix the Planets again: one Opus fixer, then one fresh Opus check. The Milky Way scored 6 at its first check and its first fix is running (Opus). Usage was at 83%, so everybody's half-finished work was saved here in case the limit is hit.
- **If the limit was hit:** four separate runs were going besides the main one: Edge (fix 3, then check 4), Pillars (fix 3, then check 4), Shibuya (street fixer and climb fixer, then check 4), Planets (fix 3, then check 4); the main run still had the Milky Way (fix 1, check 2, fix 2, check 3). After the reset, resume each run in the same session (finished steps are kept). In a new session, start a fresh Opus fixer for each unfinished part from the files as they are and the newest notes in `docs/check-notes.md`, then one fresh Opus check each. Report every score to Jack; under 8, wait for the decision.
- 2026-12-22, 3:20 AM: usage at 96%, saved again. Edge's third fix (by Opus) is finished and its fourth check was running. The other fixes were still under way.
- 2026-12-22, 3:20 a.m.: Edge had its fourth check: 7 out of 10, **not passed**, one point short. The new heliopause works. Two major problems left: the callout ring slides off the bright arc at 34.6 to 35.4 s (`inward` in deep.js), and the dive home is nearly empty at 91.9 to 92.8 s because the camera keeps the Sun at the bottom edge (shared camera path, for the lead; some of the streaks come from the galaxy zone). Reported to Jack; waiting for the decision.
- 2026-12-22, about 3:25 a.m., usage limit reached: Jack said the lead should repair Edge directly. Done: the heliopause pointer now sits on the bright arc from 34.4 s (measured 84 to 99% of the arc's peak, was 33 to 63%), and the dive home uses one look at Earth from 90.5 s on, so the Sun stays near the middle and the 91.80 s jerk is gone. Pictures of both still have to be looked at. Not done yet: the smaller Edge repairs (list in docs/check-notes.md), then one fresh Opus check of Edge (its fifth). Then resume the Pillars, Shibuya, Planets and Milky Way runs.
- 2026-12-22, about 12:40 p.m.: the limit was reset and all helpers carried on by themselves. The lead's Edge repairs are done and looked at: pointer on the arc, Sun in the middle of the dive, no notch in the heliopause edge, fewer and more uneven Kuiper and Oort specks with more haze, smooth star trails, no over-long streaks. A fresh Opus checker is scoring Edge (its fifth check). Left for the joins, once the Planets fixer is done with earth.js: at 93.3 to 93.4 s Earth shows as a dark dot inside its own glow; fade the globe in over about 0.1 s instead.
- 2026-12-22, 12:51 p.m.: Edge had its fifth check: 7 out of 10, **not passed**. One major problem: the callout ring was off the arc at 34.1 to 34.6 s, because the wall's drawing loop in deep-helio.js stopped after 170 steps, before it reached the outer edge, so the brightest part of the arc was never drawn there. Commit a1871f2 said this was repaired; it was not (the real picture still showed as little as 4% under the ring). Now repaired by letting the loop run to 420 steps, and measured on rendered pictures at 14 moments from 32.6 to 35.4 s: 90 to 100% of the arc's peak. `tools/check-pointer.mjs` (part of `npm run check`) tests the calculated arc only, so after any change to the wall also measure a rendered picture. The other defects are minor and not started. Reported to Jack; waiting for the decision on another check.
- 2026-12-22, about 1:15 p.m.: Jack said "Repair and recheck" for Edge. The lead repairs the checker's small points alone, then ONE new Opus checker scores it (check 6, pictures to out/check-edge-6); report the score, and if it is under 8 wait for Jack. **State: the code is read and the repairs are planned, but none of them is made yet.** The pointer (the one major defect) is already repaired in fcd86ce. The full list is in docs/check-notes.md. Planned repairs, all in src/zones/deep*.js, src/zones/sky.js and src/stops/deep.js:
  1. 47.2 to 48.15 s, empty turn: in stops/deep.js bring the pair into view earlier (`toPair` about 47.62 to 48.0, its `show` about 47.75 to 48.05), only if check-path still passes; cap the trails of near bright stars at about 10 px over the whole frame before 50 s.
  2. 92.2 to 92.6 s, bright smudge (the Large Magellanic Cloud): squeeze the bright parts of the sky map before `lift` in sky.js.
  3. 92.35 to 92.95 s, dashes: fewer faint stars in the dive (fade out from magnitude 3.5 to 5.5); Sun up from 92.1 s.
  4. 40 to 44 s, grey-blue wash and pulsing: start `away` later and lower `outerK`; measure the average brightness every 0.4 s and make it change in one direction, at most about 22 of 255.
  5. 34.2 to 36.2 s, wall fades: measure again first, since fcd86ce already made it brighter there; then hold `veilK` to 34.9 s and soften the outer edge a little.
  6. 30.2 to 30.8 s, gap: wall 0.3 s earlier; Kuiper trails at most 5 px over the whole frame, not per moment.
  7. 27 to 29.5 s, grain: steeper brightness spread, fewer middling specks, a little more haze.
  8. 48.2 and 50.8 s, Proxima and the pair smudged: halo fades faster than the core, drawn at the mid-frame place while fading.
  9. 36.5 to 37.2 s, Sun stretched: draw it at the mid-frame place from 35 s on.
  10. 51.3 to 51.9 s, lumpy trails: leave out the sub-pixel jitter for long trails.
  Way of working: test in a separate copy of the project first and copy files over only when they render without errors, because the other helpers' pictures use these files too.

## Next
1. Finish the parts: fix what is in `docs/check-notes.md`, check again, up to about 5 rounds each. Build the Milky Way part (inside view 50 to 60 s, outside view 80 to 92.6 s).
2. Shared fixes, once no builder is working: empty screen between planets (9.45 to 10.5, 11.7 to 13, 16.3 to 17 and 20 to 20.9 s), more time on the four giants, title times (Earth, Venus and Mars, Alpha Centauri) and what each title points at, smoother blur when things move fast. Then check every join.
3. Fill in `CREDITS.md` with what was really used. Do not list NASA's pillars 3D model, the Webb mid-infrared image, Eros, Arrokoth or the space station photo unless they get used.
4. Then the look test (checkpoint 2): stills of Shibuya, Earth, Oort cloud, Pillars and Milky Way.

On a fresh copy of the project, first run `npm run assets`, then every `tools/prepare-*.mjs`.

## Checkpoints approved by Jack
- 2026-12-22, checkpoint 1 (plan): approved by Jack by voice, including the 7 changes from the brief and the free downloads. He asked for one change: SHAPED BY STARLIGHT 星光塑造 instead of Carved by starlight.

## Jack's standing requests
- 2026-12-22 (by voice): when any part finishes its third check, tell him the score and whether it passed. If it is still under 8, report it and wait for his decision on that part before starting another fix round on it. The other parts and the shared camera and title work carry on meanwhile.
- 2026-12-22 (by voice): every helper that starts from now on, on any part, uses Opus. Helpers already running finish on Sonnet and are not interrupted. This is set in `.claude/settings.local.json` on this PC, for this project only; the PC-wide setting (Sonnet) is unchanged. A new session in this folder picks it up by itself.

## Choices made without asking
- `CLAUDE.md` stays on this PC only. The brief lists what goes in the public repo and it isn't on that list.
- Look: real data where it exists, code for the rest. Reasons are in `docs/plan.md`.
- Shibuya is added to the look test, because it is the hardest shot.

## Music (for checkpoint 4)
Ten free candidates found, not listened to. Strongest on license: Scott Buckley (Aphelion, Shadows and Dust, Machina, Computations in a Snowstorm), JMHBM (Futuristic), Amarent (Outer Space), Kevin MacLeod (Space 1990, Odyssey). Weaker: Interface by Three Chain Links (its pages disagree on the license), Voyager by JohnJRenns (share-alike). Still to do: look at Pixabay, open every link in a real browser, find more synthwave, trim to 7.
