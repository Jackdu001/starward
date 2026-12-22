# Project Starward: Earth to the Milky Way

A 97-second, code-built zoom that starts above the Shibuya Crossing in Tokyo, leaves Earth, flies out through the solar system, past the heliopause and the Oort cloud, through our arm of the galaxy to the Pillars of Creation, pulls back until the whole Milky Way fills the screen, then dives all the way home to the Shibuya Crossing. Documentary-real visuals, a retro-futuristic mission HUD, and dreamy electronic music underneath.

This is a brief for Claude Code (Ultra). Also read `CLAUDE.md` (how to run on your own) and keep `PROGRESS.md` current. It says **what** to make. How to build it is your call: plan the workflow, split the work across subagents, and pick the tools. The only hard rules are in section 8.

---

## 1. The goal and the quality bar

- Quality and vibe target: Anthropic's Opus 5.6 launch demo, a single continuous zoom from a redwood forest down to atoms with a scale bar. Jack's reference stills are in `reference-frames/` (33 frames, one every 3 seconds of that 1:37 video, named by timestamp, e.g. `frame-00-03.png` = 0:03).
- Use those frames only to judge the **standard**: one unbroken camera move, smooth handoffs between scales, clean on-screen labels, a scale readout. Do not copy their subject, layout or any frame. Ours is a different subject and should look clearly our own.
- Jack knows a launch demo is a best-case run. Aim for that level anyway.

## 2. Output

- Length: **97 seconds** (same as the reference video).
- 1920x1080, 60 fps, MP4 (H.264 video, AAC audio). That is 5,820 frames.
- For Jack's friend to download and watch on an iPhone, so keep the file small enough to send, aiming under about 100 MB.

## 3. The 12 stops, in order, with time on screen

Time is uneven on purpose: Jack wants to move fast past what bores him and linger on what he loves.

| # | Stop | Seconds | Interest |
|---|------|---------|----------|
| 1 | Shibuya Crossing, Tokyo: hold 4 s on the title card, then fly up through the sky and atmosphere until Earth and the Moon are in view | 10 | high, the opening shot |
| 2 | Venus and Mars (inner planets) | 2 | low |
| 3 | Asteroid belt | 6 | medium |
| 4 | Gas and ice giants: Jupiter, Saturn, Uranus, Neptune | 2 | low |
| 5 | Kuiper belt, with Pluto | 10 | high |
| 6 | Heliopause (edge of the Sun's wind) | 8 | high |
| 7 | Oort cloud | 10 | high |
| 8 | Alpha Centauri (nearest stars) | 2 | low |
| 9 | Orion Arm (our arm of the Milky Way) | 8 | high |
| 10 | Pillars of Creation | 23 | highest, linger here |
| 11 | The whole Milky Way, filling the screen | 10 | high |
| 12 | Zoom back home to Earth, ending on the Shibuya Crossing | 6 | finale |
| | **Total** | **97** | |

**The opening shot (stop 1):** it is **night in Tokyo**: glowing neon, lit video screens, headlights and wet-looking reflections on the street. Start from a raised view of the Shibuya Crossing in Tokyo, as if from a rooftop or a few floors up looking down at the famous scramble crossing: crowds crossing in every direction, neon signs, giant video screens, cars and taxis waiting. A rooftop view on purpose, not street level, because close-up street detail is much harder to make look real. The camera **holds still for 4 seconds** (small movement in the scene is fine) while the title card shows: big title "SHIBUYA CROSSING 涩谷十字路口", subtitle "Tokyo, Japan 日本东京", one very short line about it (e.g. "The world's busiest crossing"), then "Ready for your space journey?". After 4 seconds the card clears and the camera flies straight up into the sky, through the clouds and out of the atmosphere into space, with the city lights of Tokyo and Japan glowing on Earth's night side below, until Earth is a ball with the Moon nearby. The finale (stop 12) dives back down and ends on this same night view of the crossing.

Free only: Jack does not want to pay for anything. Use free data and assets only (e.g. OpenStreetMap building outlines and heights for Shibuya, free models from Poly Haven or Sketchfab, code-made sky and lighting). No paid services or paid API keys. If a free service needs a key, walk Jack through getting it one step at a time and keep it in `.env`.

Transitions are part of the stop time. The whole thing should read as one continuous camera move, not 12 separate scenes.

## 4. Science facts for the visuals and the HUD

Distances are from the Sun. 1 AU (astronomical unit) = Sun to Earth distance. 1 light year = about 63,241 AU. Verify anything you put on screen; if a figure is an estimate, say "about".

1. **Shibuya, Earth and Moon.** The Shibuya Crossing in Tokyo is often called the world's busiest pedestrian crossing. Moon about 384,400 km away (about 0.0026 AU).
2. **Venus and Mars.** Venus orbits at about 0.72 AU, Mars at about 1.52 AU.
3. **Asteroid belt.** About 2.2 to 3.3 AU, between Mars and Jupiter. Mostly empty space; asteroids are far apart, so don't show a crowded rock field.
4. **Giants.** Jupiter about 5.2 AU, Saturn about 9.5 AU, Uranus about 19.2 AU, Neptune about 30 AU. Jupiter and Saturn are gas giants; Uranus and Neptune are ice giants.
5. **Kuiper belt.** About 30 to 50 AU, just past Neptune, a wide ring of icy bodies. Pluto orbits around 39 AU on average. Still inside the solar system.
6. **Heliopause.** About 120 AU. Where the solar wind meets interstellar space. Voyager 1 crossed it in 2012, Voyager 2 in 2018.
7. **Oort cloud.** A hypothesized shell of icy bodies, roughly 2,000 AU out to about 100,000 AU (over a light year). No object in it has ever been seen directly; we infer it from long-period comets whose orbits trace back there from every direction. Still loosely bound by the Sun's gravity. Show it as a faint, vast haze around everything, with the heliopause bubble a tiny dot inside.
8. **Alpha Centauri.** About 4.37 light years, the nearest star system (Proxima Centauri about 4.24 ly). The Sun and its neighbors sit in a thin gas region called the Local Interstellar Cloud.
9. **Orion Arm.** A minor spiral arm (spur) of the Milky Way that contains the Sun, a few thousand light years wide. The Sun is about 26,000 light years from the galaxy's center.
10. **Pillars of Creation.** Columns of cold gas and dust in the Eagle Nebula (M16), about 6,500 to 7,000 light years away, in the next spiral arm inward from ours. The tallest pillar is about 4 light years long. New stars are forming inside them. Made famous by Hubble (1995, re-imaged 2014) and the James Webb Space Telescope (2022). This stop gets 3 to 4 short callouts (see section 6), each showing something new as the camera moves along the pillars, e.g. the pillar heights, star birth inside, the gas being worn away by light from nearby young hot stars, the Hubble and Webb images.
11. **Milky Way.** A barred spiral galaxy about 100,000 light years across with roughly 100 to 400 billion stars. Mark where the Sun is ("You are here").
12. **Back to Earth.** A fast, smooth dive back through the scales to finish on Earth.

## 5. Look

- **Documentary real, not neon sci-fi.** Jack's words: real looking itself is cool. Match what people expect from NASA, Hubble and Webb imagery and good science documentaries: true-ish colors, believable lighting, dark space, soft nebula glow. Nothing that makes a viewer think "that's not what it looks like".
- Dreamy and cinematic, but grounded.
- Jack loves a retro-futuristic feel throughout, in the spirit of classic TV space shows' ship computer displays (see section 6 for the HUD); keep it all original.
- Free assets are fine where they help realism (e.g. NASA public-domain textures, Solar System Scope textures, ESA/Webb images under their licenses). Keep a credits list of every outside asset and its license in the repo.

## 6. HUD and callouts

A mission-style heads-up display over the whole video.

- **Light touch.** The HUD should feel retro-futuristic and blend into the visuals, never heavy or cluttered, and never a lot of text on screen, Pillars of Creation included.
- **Style:** retro-futuristic sci-fi, thin lines, rounded panels, warm orange and cool blue accents, clean technical lettering. The general vibe of classic TV space-show computer panels, but **all original**: no names, logos, fonts, sounds or layouts from Star Trek or any other franchise.
- **Distance counter:** always on screen in a corner, live, counting up as we travel out and back down as we return. Show **both AU and light years** (AU on top, light years under it). Early on the light-year figure will be tiny (like 0.00002 ly); that's fine and looks cool.
- **Callouts:** at each stop, a thin arrow or leader line points at the object, with a short text box explaining what we're looking at.
  - **Keep text to a minimum: the visuals are the show.** Jack's friends and family want a visual experience, not reading. Each callout is a **big, bold title** (e.g. "KUIPER BELT") plus at most one very short line (about 3 to 6 words, e.g. "Icy worlds past Neptune"). On screen about 3 seconds, then it clears.
  - **Every title is in both English and Chinese (Simplified),** for every stop including the Shibuya opening, e.g. "KUIPER BELT 柯伊伯带". Use a font that shows Chinese cleanly (e.g. Noto Sans SC, free OFL license). The Chinese names to use: Shibuya Crossing 涩谷十字路口; Tokyo, Japan 日本东京; Earth and Moon 地球与月球; Venus and Mars 金星与火星; Asteroid Belt 小行星带; Jupiter 木星, Saturn 土星, Uranus 天王星, Neptune 海王星; Kuiper Belt 柯伊伯带; Pluto 冥王星; Heliopause 日球层顶; Oort Cloud 奥尔特云; Alpha Centauri 半人马座α星; Orion Arm 猎户臂; Pillars of Creation 创生之柱; Eagle Nebula 鹰状星云; Milky Way 银河系.
  - Low-interest stops get one callout. High-interest stops get one or two. The Pillars of Creation get 3 to 4, spaced out as the camera moves along them, each still just a title and a few words, no longer descriptions.
  - Use the facts in section 4. Every claim must be accurate.
- **Double-check every number on the HUD.** The counter shows distance from Earth. It must be computed from the camera's real position, not typed in by hand, and AU and light years must agree (1 ly = 63,241 AU). When the camera reaches each stop, the counter should read about the right figure, for example: Neptune about 30 AU (0.00047 ly), heliopause about 120 AU (0.0019 ly), outer Oort cloud about 100,000 AU (1.6 ly), Alpha Centauri about 276,000 AU (4.37 ly), Pillars of Creation about 440 million AU (about 7,000 ly). Before Jack's previews, check the counter and every callout's numbers against section 4 and fix any that are off.

## 7. Music

- One track for the whole video, background music only. The vibe Jack wants: cool, grand, epic space music, retro-futuristic, electronic (think synthwave, ambient electronic, techno-leaning or experimental, dreamy and interstellar).
- It just plays underneath; it does not need to be timed to the visuals.
- Fade in at the start, fade out at the end.
- Find the soundtrack yourself: search free-to-use sources (e.g. Pixabay's free music license) and bring Jack a shortlist of **7 tracks**, all in that vibe, each with a link to listen, its length and its license. **Jack picks the track.** Do not add any music until he approves one.
- Put the chosen track's source and license in the credits list.

## 8. Hard rules

1. **First step: make the repo.** Create a new **public** GitHub repo for this project on Jack's account (Jackdu001), named `starward` (or a close variant if taken), with a short description: "A code-built zoom from Earth to the Milky Way and back." Commit and push as you go, so it's Jack's backup and undo button.
   - Commit with Jack's GitHub noreply email, not his real email (as in the Seawall FPS repo).
   - Never commit secrets (API keys, tokens, `.env`). Any key this project needs (e.g. a free map key for the Shibuya shot) lives only in this folder's `.env`, which is gitignored. Before every push, check that no key or token is in what's being pushed. This project never reads other project folders.
   - **When to commit and push:** on your own, no need to ask Jack: after each stop passes its check, and once before any big risky change, so he can always roll back to the last good stop.
2. **Keep big files out of GitHub.** Add a `.gitignore` before the first commit that excludes rendered frames, the final MP4 and any video, audio exports, and the `reference-frames/` folder (those stills are Anthropic's, and the repo is public). Commit only code, the brief, small assets you're allowed to share, and the credits list.
3. **Render locally on Jack's PC.** Draw each frame live in the browser with WebGL (e.g. three.js) on his NVIDIA RTX 4070 laptop GPU, capture every frame as an image. **Step time frame by frame, never real time:** frame N shows the scene at exactly N/60 seconds, and the next frame is drawn only after the current one is saved, so the video never stutters or skips however slow a frame is to draw. No real-time screen recording, then stitch with FFmpeg (already installed) into the MP4 and add the music. No Blender.
4. **Check your own work.** Render low-res previews and look at them before spending time on full renders. Check each stop against the quality bar in section 1 and the reference frames, fix what falls short and check again, up to about 5 rounds per stop. Check facts on screen against section 4.
5. **Stop for Jack's review at these checkpoints**, and wait for his OK before going on (work that doesn't depend on the checkpoint can keep going meanwhile):
   1. **Your plan.** Before building, show him the plan in plain words: stages, how the camera moves, how you'll split the work.
   2. **Look test.** A few still frames (e.g. Earth, Oort cloud, Pillars, Milky Way) with the HUD and a callout on them, so he can approve the visual style and the HUD early.
   3. **Rough preview.** A low-res, low-frame-rate preview of the whole 97 seconds, no music, so he can check the pacing and the stops.
   4. **Music pick.** The 7-track shortlist from section 7. He picks one.
   5. **Final render.** Only after he approves the preview and the music, render the full 1080p60 frames, stitch with FFmpeg, add the music with fade in and fade out, and make the MP4.
   6. **Final review.** He watches the MP4. Fix what he flags before calling it done.
6. **Keep a progress file.** Keep `PROGRESS.md` up to date: what's done, what's next, which checkpoint Jack has approved. Jack's usage limit can end a session mid-work; a fresh session must be able to read PROGRESS.md and carry on without redoing anything.
7. **Huge distances.** The zoom spans from street level to about 100,000 light years. Handle the scale so nothing jitters, flickers or vanishes as the camera moves between scales (e.g. switch or rescale scenes per stage).
8. **GPU check.** Before the first render, confirm Chrome is running on the NVIDIA RTX 4070, not the built-in graphics. If not, walk Jack through Windows graphics settings, one step at a time.
9. **Jack doesn't code.** When he has to do something himself, tell him one step at a time, in plain words, and wait.

## 9. Done means

- A 97-second, 1920x1080, 60 fps MP4 with music, following the 12 stops and timings above, with the HUD, distance counter and accurate callouts.
- The code pushed to the public repo, with a short README (what it is, how to re-render) and the credits list.
- Jack has watched it and is happy.
