# Starward: the plan (checkpoint 1)

Status: **carried out; the film was finished and approved on 2026-12-23.** The plan was approved by Jack on 2026-12-22, with one title changed to SHAPED BY STARLIGHT 星光塑造. What turned out differently is at the end.

## Goal
A 97-second, 1920x1080, 60 fps MP4 that feels like one unbroken camera move from the Shibuya Crossing to the whole Milky Way and home again. Documentary-real, light retro-futuristic display on top, very little text. For Jack's friends and family to watch on a phone.

**Must not happen:** visible cuts between scenes, neon sci-fi space, crowded text, wrong numbers, anything paid, real brand logos, anything copied from a film or TV franchise or from the reference video.

## Approaches considered
| Way | Good | Bad |
|---|---|---|
| A. Everything from code | No outside assets, no credits | Shibuya, Earth and Pluto would look made up |
| B. Photos on flat layers | Real pixels, quick | Looks like a poster as soon as the camera moves past it |
| **C. Real data where it exists, code for the rest (chosen)** | Real where people know what it looks like, real depth everywhere | More work, needs a credits list |

## The camera
- One path for the whole film, made of fast travel legs and slow passes. Distance is handled on a "times ten" scale (each step is ten times farther), so travel feels even from metres to light years. At each close-up the camera brakes and drifts by, so the counter almost holds, then it speeds off again. Without that, an asteroid or Pluto would flash past in less than one frame.
- A throwaway test of this path gives the right counter reading at every stop while its title is on screen.
- The film is split into seven scale zones, each with its own units and centre: city, Earth, inner solar system, outer solar system, near stars, Pillars, galaxy. The camera's position is stored as "nearest landmark + offset", because one number cannot hold both one metre and 100,000 light years without shaking.
- Neighbouring zones overlap. An object is swapped only while both versions look the same on screen, usually as a dot or soft glow. The city-to-Earth join fills the screen, so it gets its own middle layer: a wider Tokyo street map drawn as lights, simple distant blocks for the skyline, then NASA's night map, with cloud passing over part of the join.
- The path depends only on the frame number. Frame N always shows exactly N/60 seconds. All randomness is seeded, so the same frame is always the same picture.
- **Motion blur:** normal parts blend a few in-between moments per frame. The dive home peaks at about 28% closer per frame, too fast for that alone, so it also uses a zoom blur that streaks outward from the centre. It is tested as a short clip early.

### True and staged
The counter always shows the camera's real distance. Distances from the Sun, colours, maps and shapes are real. Where the planets sit around the Sun, and how large the four giants look together, are arranged for the shot. At true scale Jupiter is less than one pixel wide from 3 AU away, so no real view holds all four.

## Shot list
Counter = distance from the Shibuya Crossing, computed from the camera's position.

| # | Time | What we see | Counter while the title is up | Callouts (English + Chinese) |
|---|---|---|---|---|
| 1 | 0-10 s | Early evening after dark, about 40 m up. Camera still for 4 s with the title card; crowd, cars, screens and reflections move. Then straight up: rooftops, city grid, through cloud, Tokyo Bay, Japan's lights, until Earth is a ball about 400 pixels wide with a thin sunlit edge and a small Moon beyond. | about 0.0003 AU | Title card (below). EARTH AND MOON 地球与月球 |
| 2 | 10-12 s | Sweep past pale yellow Venus and butterscotch Mars. | about 0.6 AU | VENUS AND MARS 金星与火星 |
| 3 | 12-18 s | Slow drift past one real asteroid shape, close and dark. Everything else is faint, far-off points. | about 1.6 AU | ASTEROID BELT 小行星带 / Mostly empty space |
| 4 | 18-20 s | One sweeping shot past all four giants, arranged so each is easy to see. | rising to 30 AU | Four small name tags: JUPITER 木星, SATURN 土星, URANUS 天王星, NEPTUNE 海王星 |
| 5 | 20-30 s | Slow pass of Pluto with its pale heart, Charon behind, then pull back to a faint thick ring round a star-like Sun. | about 39 AU at Pluto | PLUTO 冥王星. KUIPER BELT 柯伊伯带 / Icy worlds past Neptune |
| 6 | 30-38 s | Slow down through a faint, slightly stretched veil, then see it from outside with the solar system tiny inside. | 120 AU, then pulls out to about 300 | HELIOPAUSE 日球层顶 / Where the solar wind stops |
| 7 | 38-48 s | The veil shrinks to a dot inside a vast, very faint haze of far-apart icy specks. Most of the visible haze is within about 50,000 AU, so the whole cloud fits in view. | reaches 100,000 AU (1.6 ly) | OORT CLOUD 奥尔特云 / Predicted, never directly seen |
| 8 | 48-50 s | Brake beside the two Sun-like stars, with tiny red Proxima far to one side. | 4.34 ly | ALPHA CENTAURI 半人马座α星 |
| 9 | 50-58 s | Curve toward the Eagle Nebula through real nearby stars, then dark dust lanes and small pink gas clouds. | about 1,000 ly and climbing | ORION ARM 猎户臂 / Our home spiral arm |
| 10 | 58-81 s | See next section. | about 5,700 ly | 4 callouts |
| 11 | 81-91 s | Rise out of the disk until the tilted galaxy fills the frame. | up to 85,000 ly | MILKY WAY 银河系 / Hundreds of billions of stars. Marker: YOU ARE HERE 你在这里 |
| 12 | 91-97 s | Dive to our spot in the galaxy, the Sun, Earth, Japan, Tokyo. Arrive over the crossing at about 95.4 s and settle to the exact opening view by 96 s. | 0 | Small credit line for the last 1.3 s (planned as 1.6 s; it now waits until the landing has settled) |

**Title card (0-4 s):** SHIBUYA CROSSING 涩谷十字路口 / Tokyo, Japan 日本东京 / Often called the world's busiest crossing / Ready for your space journey?

**Credit line (last 1.6 s, small but readable, bottom edge):** sources of the pictures, map data and music actually used. Draft: "Imagery: NASA, ESA, CSA, STScI, Solar System Scope. Tokyo: © OpenStreetMap contributors; MLIT Project PLATEAU, processed. Stars: HYG. Music: (Jack's pick)." Full wording and licenses are in CREDITS.md.

### Pillars of Creation, 23 seconds
| Time | Shot | Callout |
|---|---|---|
| 58-64 s | Eagle Nebula opens up, the pillars appear against teal glow | PILLARS OF CREATION 创生之柱 / In the Eagle Nebula 鹰状星云 |
| 64-70 s | Glide up the tallest pillar to its ragged, lit tip | SHAPED BY STARLIGHT 星光塑造 / Young stars erode the gas |
| 70-75 s | Close on a finger of gas with a red newborn star inside | STAR NURSERY 恒星摇篮 / Stars are being born inside |
| 75-81 s | The gas thins from the Hubble (visible light) look to the Webb (infrared) look, stars shine through, then we start to rise away | HUBBLE TO WEBB 从哈勃到韦布 / Same pillars, infrared view |

The camera stays within about 20 degrees of the view from Earth, because that is the only side anyone has photographed. The wide shot carries the reveal; the depth comes from haze, slow parallax and light from above.

## The display (HUD)
- Thin lines, rounded corners, warm orange and cool blue. Jura for titles, Share Tech Mono for the counter (digits never jump), Noto Sans SC for Chinese. Own layout, no franchise look.
- Counter in one corner: AU on top, light years below, labelled FROM EARTH.
- Callout: thin leader line, big bold bilingual title, at most one line of 3 to 6 words, on screen about 3 s with soft fades. In the 2-second stops the title stays up for the whole stop, so about 2 s.
- All lettering is drawn sharp, after the glow and film grain.

## Where the pictures come from
Details and licenses: [assets.md](assets.md). Facts and wording: [facts.md](facts.md).
- **Shibuya:** Japan's free official 3D city model for the building shapes. Night lighting, lit windows, neon, screens, cars, taxis and the crowd are made by code. Signs and adverts are invented, and any real ones in the model's photo textures are covered.
- **Earth, Moon, planets, Pluto:** real NASA-based maps on code-made globes.
- **Asteroid:** a real NASA shape model.
- **Stars:** a real sky map behind, and a real star catalogue for the near stars.
- **Pillars:** NASA's free 3D shape for depth, filled with code-made gas, coloured to match Hubble and Webb.
- **Milky Way:** millions of code-made stars and dust, laid out from NASA's map.
- **Heliopause, Oort cloud, belts:** code, kept faint, since they cannot really be seen.

## How it is made
- three.js in the installed Chrome on the RTX 4070 (checked: Chrome already uses it). A small Node script asks for frame N, waits until it is drawn and saved, then asks for N+1. FFmpeg joins the frames.
- Every frame is drawn in high-range light, then exposure, glow, light film grain, then the display.
- Frames are saved in numbered folders, so a stopped render carries on from the last good frame.
- Video memory is 8 GB, so only the current zone and the next one are loaded, and very large photos are scaled down first.
- At the final render the music fades in at the start and out at the end.
- Final file: H.264, about 7 to 8 Mbit/s, which keeps 97 seconds under 100 MB.

## Splitting the work
1. **Foundation first, by the lead alone:** engine, camera path, zones, display, counter, frame capture, automatic checks.
2. **Then builders side by side, at most four at a time, each owning its own files:** (a) Shibuya and the climb; (b) Earth, Moon, planets, asteroid belt, Pluto; (c) heliopause, Oort cloud, near stars, Orion Arm, Milky Way; (d) Pillars.
3. **Checkers who did not build it** look at stills and short low-res clips against the brief and the reference frames. Up to 5 rounds per stop. Commit and push after each stop passes.
4. **The lead** owns the joins between zones, since that is what makes it feel like one move.

## Automatic checks
- Counter at every stop matches the shot list, and AU and light years agree (1 ly = 63,241 AU).
- No frame jumps: neighbouring frames are compared, and spikes are flagged for a look.
- The same frame drawn twice is identical.
- Every on-screen string matches the list in facts.md, in both languages.
- Final file: 5,820 frames, 97.00 s, 1920x1080, 60 fps, H.264 and AAC, under 100 MB, music silent at both ends and faded in and out.

## Differences from the brief (approved by Jack)
1. **Pillars distance: about 5,700 light years, not 7,000.** Newer star measurements put the Eagle Nebula there. NASA's pages still say 6,500 to 7,000. Only the counter shows it.
2. **No height for the pillars on screen.** NASA's own pages say 3, 4 and 5 light years.
3. **The planets are arranged for the shot**, as explained above. In reality they are never close enough together to see at once.
4. **Four name tags at the giants instead of one callout**, since the brief gives all four names. Titles in the three 2-second stops stay up about 2 s, not 3.
5. **A small credit line in the last 1.6 seconds.** The map data's license requires a credit people can see when they watch, and friends will only get the video file.
6. **"Often called the world's busiest crossing"** on the title card, not "The world's busiest crossing". The record is based on estimates.
7. **Alpha Centauri at 4.34 light years**, the current measurement, not 4.37.

## Honest risks
- **Shibuya is the hardest shot.** The aim is a rich, believable night city from above. It will probably not pass for real footage. It gets the first and most work, and is in the look test so Jack sees it early.
- **The Pillars from close up** go beyond the detail in the photos, so the finest detail is invented to match.
- **Render time is a guess until measured.** A heavy test frame took about 0.08 s to draw and about 0.1 s to turn into an image. Real frames blend many samples, so plan for hours, not minutes.

## Checkpoints
All six are done: 1. This plan. 2. Look test: stills of Shibuya, Earth, Oort cloud, Pillars and Milky Way with the display on. 3. Rough 97 s preview, no music. 4. Seven music tracks, Jack picks one. 5. Full render, after he approves 3 and 4. 6. Final review.

## What turned out differently
- **Music:** Jack turned down the first list and asked for trailer music that follows the journey. The film uses Age of Wonder by Scott Buckley, cut so that its big moments fall on the Pillars and the Milky Way and it ends in Tokyo ([music.md](music.md)).
- **Credits:** five lines from 95.7 s on, with the music named, instead of the draft above.
- **Pillars:** their depth is worked out by code from the Hubble and Webb photos. NASA's 3D shape was downloaded but not used.
- **Drawing time:** about 45 minutes for all 5,820 pictures, not hours.
