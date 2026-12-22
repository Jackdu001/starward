# Check notes

Newest checker verdict and builder report for each part, saved so work can be picked up in a new session. Pass mark: 8 out of 10 with no blocking or major problems. Snapshot: 2026-12-22, about 2:35 a.m.

Working when saved: fix:planets:1, fix:shibuya:1, fix:pillars:2, check:edge:3. Not started: galaxy.

## Shibuya and the climb

Scores so far: 5

**Good:** The still rooftop view is rich and reads at once as a rainy Japanese night crossing. It has a large walking crowd with umbrellas, coloured wet reflections, screens and signs that are all invented (I saw no real brands), and cars that wait on the correct left-hand side. 0-4 s and the landing give the same composition, and tools/check-path.mjs passes. The far Japan and Tokyo Bay night lights at about 7.2 s and on the way down are clean and convincing. My renders printed no console errors in the output I saw.

**Problems at check 1:**

- **blocking, 4.6-6.0 s and 94.0-95.2 s:** The climb and dive turn into smeared mush. 4.8 s is an unreadable radial smear of dark boxes. At 5.3-5.8 s and 94.8 s every road is drawn as several parallel ghost copies, like flat yellow tape with comb lines, even at sub 8. This is the hardest and most important move, and it looks like a rendering fault. *Fix:* Render these windows with many more moments (sub 24-32 for t 4.3-7.5 and 93.5-95.5; ask the lead to make sub depend on t). The radial zoom pass does not fill the gaps left by rotation (topUp turn). In climb.js, widen or soften lines as per-frame screen motion grows (derive it from log-altitude speed, mip bias on uNear and uMid). Also retime the climb so zoom per frame is lower between 4.6 and 6 s.
- **blocking, 5.0-6.0 s and 94.3-95 s:** There is no readable cloud layer and no sense of flying through it. The camera crosses 1.5-2.9 km in about a tenth of a second (87 m at 4.6 s, 9 km at 5.5 s). Afterwards the cloud is a set of flat brown-grey smudges over the map, with no volume, no bright undersides and no shadowed tops, like dirt on the lens. *Fix:* In shibuya.js retime the climb keys, for example [4.6,87],[5.2,500],[5.7,1500],[6.2,3200],[6.7,25 km],[7.2,600 km], mirrored on the way down, so the deck gets at least 0.6 s. In climb-cloud.js raise density contrast and use smaller separate cumulus with clear gaps. Give a stronger warm underlight that follows the lamp map and a cool moonlit top. Keep a near tuft dense enough to white out part of the frame for a few frames.
- **major, 5.8-6.6 s (and about 94.0-94.5 s):** The look changes abruptly from a vector road map to a sandy speckle field. At 6.0-6.6 s Tokyo is uniform beige and grey-green grain with blocky edges, no road structure, no rail or river, and a ragged orange-fringed bay. It reads as noise, not city lights, and brightness jumps sharply compared with the murk at 5.5 s. *Fix:* In the climb.js ground shader keep the main roads (uMid plus a wider roads texture, about 60-100 km) visible into the far layer. Fade farK over a wider altitude range. Cut the contrast of the n2 and n3 fabric noise and the sparkle gain, and prefilter so cells smaller than about 2 px average out. Match mean brightness across 5.5-6.5 s.
- **major, 4.3-5.0 s:** As the camera lifts, the city becomes dull blue-grey untextured boxes with repeating window dots. There are no rooftop details, no red beacons to speak of, no street glow between the blocks and no distance haze, so it looks like a default 3D city. *Fix:* Add roof clutter and parapet edge light, make street canyons glow warmly from below (emissive ground plus a height falloff on walls), add clearly blinking red beacons on tall roofs, and apply stronger aerial haze with distance in both city-buildings.js and climb.js blocks.
- **major, 0-4 s, 95.5-97 s:** The facades look computer-made and repetitive. The same window module is tiled over whole towers, many windows hold a speckled static-like pattern (clear on the central and left towers), and lit interiors show no people, blinds or furniture depth. The large right-hand tower and its upper floors are almost pure black slab covering about a fifth of the frame. *Fix:* In city-buildings.js replace the noisy window interiors with a small set of clean variants (blinds, ceiling lights, partitions) and mip or fade them to a flat mean at small size. Vary floor height, bay width, spandrel material and whole lit floors per building. Lift the right tower with screen spill, edge light and some lit floors or a vertical sign.
- **major, 0-4 s, 95.5-97 s:** The centre of the scramble is a large muddy black hole. Crosswalk paint fades to dull grey or vanishes there, so the crosswalks do not read as a clear four-sides-plus-diagonal pattern. Reflections are soft blotches rather than long mirrored streaks of the signs and screens. The light of the big screens barely falls on people. *Fix:* In city-ground.js raise the wet-road base and paint albedo in the middle of the crossing, and add light from the three big screens and the street lamps into the light grid. Stretch reflections vertically with lower roughness in puddles so each screen makes a recognisable streak. Add matching coloured rim light on the crowd.
- **major, 0-4 s:** No night sky or city glow is visible and there is almost no depth haze. Buildings fill the top edge, the far blocks are as crisp and contrasty as the near ones, and the frame feels like a closed model on a table, well short of the depth in the reference stills. *Fix:* Add height and distance fog with warm in-scatter from the streets (starting about 80-100 m), halos and light shafts in the drizzle around lamps and screens, and optionally raise the aim in shibuya.js a little so a band of glowing sky and receding skyline shows at the top.
- **major, 0-4 s:** The title card is hard to read and buries the picture. 'Tokyo, Japan', 'Often called the world's busiest crossing' and the orange 'Ready for your space journey?' are thin small text over crowds, shop signs and crosswalk stripes. The large title runs to x=1150 and cuts across the main teal screen. *Fix:* Lead-owned hud.js: add a soft dark gradient behind the left 45% during 0-4 s, raise the weight and size of the small lines and add a soft shadow. Reduce the title size so it ends before x=960, or move the aim so the big screen sits clear below and to the right of it.
- **minor, 0-4 s, 95.5-97 s:** Toy-like props. Cars and taxis are flat-shaded extruded shapes with glowing white dot headlights, odd mustard patches on roofs and no real glass reflection. Trees are clumps of small cubes. People are stiff pin figures, and umbrellas have bright gold rims that look like outlines. *Fix:* Give the cars darker glossy paint with environment reflections, rounded cabins, and headlight cones on the wet road. Build trees from alpha-tested leaf cards. Reduce the umbrella rim term and vary umbrella size and tilt. Add slight lean and stride variation to the crowd.
- **minor, 95.4-97 s:** The two-line credit sits on a dark band across the crowd in very small type and will be unreadable on a phone, especially while fading in at 95.5 s. *Fix:* Lead-owned hud.js: use larger type (at least 30 px at 1080p), break it into three shorter lines and have it fully opaque by 95.5 s.

<details><summary>Builder's last report (build:shibuya)</summary>

The opening/ending builder (city and climb) is finished. All paths are under .

BUILT
- City (src/zones/city.js, city-*.js): a rainy Shibuya scramble at night, from PLATEAU buildings plus OpenStreetMap crosswalks. It has varied lit windows and shop fronts, invented Japanese signs and animated video screens, mirrored wet asphalt with puddles and rain rings, a walking crowd with umbrellas, queued cars and taxis (left-hand traffic), lamps, signals, rails, trees and a viaduct.
- Climb (src/zones/climb.js, climb-*.js): dark blocks with window lights and beacons, road light lines with moving cars, a lit cloud deck, the bay coast, and a blend into Black Marble matched to the Earth zone.
- Data prep: tools/prepare-city.mjs writes assets/large/city (81 MB). It has been re-run with the final code.
- src/stops/shibuya.js: the aim is now [-8,14,8], and the climb altitude at 4.6 s is 87 m (was 90). The 0-4 s hold is unchanged.

CHECKS
- tools/check-path.mjs passes.
- No console errors or warnings on sampled frames 0, 180, 354, 456, 5634, 5730 and 5819 with city alone, climb alone, both together, and with sky, earth and planets. The cloud shader and other code did not change after that run.
- Loop: the last and first frames differ by about the same amount as frames 0 and 1 (PSNR 37.6 vs 38.4). It reads as continuous motion, not a pixel-identical frame.
- Speed at 1080p, sky+earth+climb+city: 60-frame runs at 8 blended moments took 0.25 s per frame at the start and 0.33 s during the climb. That is about 30-40 ms per blended moment including overhead, under the 80 ms limit. First load takes about 9 s.
- Graphics memory is an estimate, not measured: city about 450 MB, climb about 350 MB.

WEAK SPOTS
- Cars look blocky, trees blobby, and people are simple figures when looked at closely.
- The sky is barely visible from the rooftop, and the upper left and lower third are quite dim.
- The pink screen's small text is faint.
- Clouds are still on the soft side, and from above they read bluish-brown.
- Around 4.5-5.3 s and 95-95.5 s the engine's zoom blur smears most of the detail.
- At about 6.1 s the Tokyo Bay outline is hard-edged, with one thin straight line across the water.
- The video has not been watched in motion. I checked stills and contact sheets only.

SHARED FILES (none edited)
- No change is required.
- Note: climb fades out over 350-1400 km, not by 300 km as planned, because the Earth zone dims Tokyo below about 1200 km and an earlier fade would risk a visible swap. If the lead wants 300 km, the Earth zone's near-Tokyo dimming has to change with it.

OUTSIDE ASSETS USED (names and licences as in docs/assets.md)
- Project PLATEAU Shibuya 2025 3D tiles: Public Data License 1.0, must say it was processed.
- OpenStreetMap via Overpass (crossing, buildings, streets, roads, coast): ODbL, credit must be visible in the video.
- NASA Black Marble 2016, tile D1: NASA media guidelines.
- Poly Haven asphalt_01 and shanghai_bund: CC0.
- The ISS054-E-62910 photo was only looked at, not used.

My test renders are in out/city/. Nothing was installed, downloaded, committed or pushed.

</details>

## Earth to Pluto

Scores so far: 4

**Good:** The held stills are often good.
- Earth at 8.6 s is a believable night globe of the right size, with East Asia lights, a sunlit crescent, a twilight band and a small true-scale Moon.
- Japan at 7.2 s is geographically right and has warm-white lamps.
- Jupiter, Saturn, Uranus and Neptune are all in one deep shot at 18 s, with correct colour families, readable non-overlapping tags and a pale Neptune.
- Venus is a soft cream ball, not the radar map.
- Vesta reads as a real, hard-lit, dark grey body in empty space.
- Pluto with the pale heart facing us and grey Charon behind is the best frame in the group.
- tools/check-path.mjs passes, and the renders I ran printed no console errors or warnings.

**Problems at check 1:**

- **blocking, 9.45-10.5 s:** The Earth is swung out of the top-left corner at about 9.45-9.55 s, but 'EARTH AND MOON' stays up until 10.0 s, labelling pure black (the 9.6 s still has no Earth and no Mars). The screen then stays black with only star dashes until about 10.5 s, when Mars and Venus have not yet appeared. That is about 1 s of dead film right after the Earth reveal. *Fix:* Keep the look on Earth until the title is gone (end the callout at about 9.4 s or delay the mars look in path.js, which the lead owns). Bring Mars and Venus up earlier so they are visible while Earth is still leaving: widen the fade smooth(9.3,9.9) only once the camera can see them, and add a sunlit dot or glint along the travel direction. Re-check every 0.1 s from 9.3 to 10.7.
- **blocking, 11.7-13.0 s, 16.3-17.0 s, 20.0-20.9 s:** Three more empty stretches with no subject. At 11.8 s 'VENUS AND MARS' sits over black with no planet. At 12.6 and 16.8 s there is only the Milky Way band. From 20.0 to about 20.9 s (38.3 AU already on the counter) there is nothing but sky before Pluto appears as two pixels. The sweep does not flow from the asteroid to the giants to Pluto; it reads as cuts to an empty sky. *Fix:* Overlap the subjects. Keep Mars in frame until the title fades. Make Vesta visible as a growing lit speck from about 12.2 s. Start Jupiter entering while Vesta is still on screen (start the giants at about 16.4 s; today they fade in over 16.6-17.5 while the look turns). After Neptune, have Pluto and Charon already a visible dot by 20.1 s: change the vesta-to-pluto leg mid keys or the pluto look timing, or end the Neptune pass later.
- **major, 9.3-9.6 s (also the Moon):** Motion blur breaks into multiple exposures. At 9.45 s, even at sub 8, the Earth is a stack of about 8 offset rims with the city lights repeated in rows, and the Moon is a comb of copies. At sub 4, the 9.6 s Moon is four separate crescents. It looks like a render bug, not a camera move. *Fix:* Slow the Earth-to-Mars turn (check-path reports 114 deg/s at 9.77-10.57 s and Earth already crosses the frame at 9.4-9.6 s). Alternatively, ask the lead for adaptive sub-sampling (32 or more where the on-screen motion per sub-step exceeds about 2 px), or add a directional blur pass for the ray-traced Earth and Moon.
- **major, 17.9-20.0 s:** The four-giants moment is too short to read. The name tags only reach full strength at about 18.2 s. By then Jupiter is already leaving the left edge and covering the distance counter (18.17-18.3 s). By about 18.45 s it is gone, so all four named and visible together lasts about a quarter of a second. At 19.6 s only Neptune is left. *Fix:* Hold the wide composition longer: flatten the leg near 18 s, for example mid keys that keep D about 2.3-3 AU from 17.6 to 18.8 s, then accelerate. Start the tags at 17.5 s so they are full by 17.8 s. Raise Jupiter's at[] y from 700 to about 620 and move it inward so it does not sweep over the lower-left counter.
- **major, about 5.5-6.5 s (Tokyo join):** The globe close to Tokyo is a mottled grey-and-tan noise field, like mould or TV static, with no coastline sharpness or street structure. Tokyo Bay is a soft black blob, and with climb on top its edge breaks into orange blocky blotches. Rendering with --zones earth alone shows the noise comes from the earth.js lamp and street mottling. An expert would not recognise Tokyo from this. *Fix:* In EARTH, stop multiplying the lamps by the isotropic vnoise product (big*mid*fine*grain) when fp<2. Use much lower contrast, elongated or grid-like structure tied to the 500 m data, and fade the e term far more near Tokyo while climb draws real roads. Filter the Japan sheet with bicubic sampling and sharpen the coast with the water mask so the bay edge is crisp. Ask the climb owner to check the orange blotches along the bay.
- **major, 12.8-13.1 s, 22.9-23.4 s:** The camera whips round as it passes a body: check-path reports 218 deg/s going into Vesta and 196 deg/s at the Pluto flyby. In plain terms, the camera comes at the body from an awkward side and has to swing sharply to keep looking at it, which breaks the calm one-move feel and smears the starfield. *Fix:* Retune the drifts in src/stops/planets.js so the approach comes in closer to the direction of travel (less sideways offset at the first key, a longer lead-in before the closest point) and spread the look blends over a longer time. Target under about 70 deg/s, then re-run check-path.
- **major, 23.3-24.8 s:** The backlit Pluto is a flat, pure black disc inside one uniform, thick blue outline. It reads as a neon ring or glass bubble. There are no thin haze layers, no brighter arc on the Sun's side and no night-side detail. The 'PLUTO' title and leader sit over this black hole. *Fix:* In planets-body.js, make the haze thinner (about half the width) with 3-5 distinct faint layers. Weight its brightness strongly toward the Sun's azimuth with a forward-scattering phase function, and add very faint Charon-light or haze-light on the night side so terrain is just readable. Keep Charon visible a little longer instead of hiding it at 23.6-24.1 s.
- **minor, 10.8-11.6 s:** Mars is salmon-orange and soft, with no visible polar cap (the pole is lost in the terminator). The dark limb carries horizontal smear and ripple texture from the fast drift, and the limb shows a double outline. *Fix:* Shift the albedo toward butterscotch (less red, slightly more yellow-brown) and tilt the pole or choose the longitude so the cap is in sunlight. Slow the drift between 11.0 and 11.6 s. Make the haze a single soft falloff.
- **minor, 13-16 s:** Vesta's added fine detail shows as hundreds of identical small ring stamps, like bubbles, and a regular dotted grid of black pits near the terminator. It looks procedural when held close. *Fix:* In planets-vesta.js, vary crater size by a power law and add randomised depth, rim sharpness and overlap, with shading lit from the real Sun direction instead of symmetric rings. Jitter or rotate the noise lattice between octaves and soften the self-shadow threshold to remove the grid.
- **minor, 17.5-18.5 s:** Saturn's inner ring and gap region is a saturated indigo-purple. No ring shadow is readable on the globe, and the planet's shadow on the rings shows as a brown tab that seems to stick out past the outline. Jupiter's Great Red Spot is pale orange and easy to miss. *Fix:* Make the C ring a faint neutral brown-grey and see-through. Tilt the giants' Sun or ring pole so the ring shadow falls visibly across the globe. Clip the planet shadow to ring opacity. Deepen the red spot's colour slightly.
- **minor, 22.6-23.6 s:** The PLUTO title overlaps the disc's limb as Pluto swings right, and the leader collapses to a stub inside the planet. *Fix:* Tune the pluto look offset in src/stops/planets.js to hold the disc left of x=1180 while the title is up, or ask the lead to move the callout's at[] position.
- **minor, 9.5-11 s, 11.8 s, 21.5-22.8 s (stars, sky zone):** During camera turns the stars render as rows of separate dots (dotted lines) instead of smooth streaks, which reads as noise or jitter. This was mostly seen at sub 4. *Fix:* Draw the stars as velocity-stretched streaks in the sky zone (not this group's file), or lower the turn rates and raise sub-samples for the final render. Verify at sub 8 or higher.

<details><summary>Builder's last report (build:planets)</summary>

**Report: earth and planets scene group (builder)**

**Built.** All files are under ``.
- `src/zones/earth.js` and `earth-ray.js`: the night globe with Black Marble lights, cloud shadows, sunlit crescent, ocean glint, twilight band, thin atmosphere with airglow, and a true-size Moon. Lights around Tokyo are dimmed in the last 90 km so `climb.js` can draw over them.
- `src/zones/planets.js` and `planets-body.js`: Mars and Venus, the four giants in one staged shot with name tags, Pluto with a backlit blue haze, and Charon.
- `src/zones/planets-vesta.js`: the displaced, shadowed Vesta, with sparse far points.
- `tools/prepare-planets.mjs`, which writes `assets/large/planets/` (19 MB).
- `src/stops/planets.js`: retuned framing.

**Checks**
- Renders at the start, middle and end of both zones' active times printed no console errors or warnings.
- **`node tools/check-path.mjs` currently FAILS** with "turn speed jumps at 4.32 s". It failed twice, 90 seconds or more apart. It passed after my last `src/stops/planets.js` edit, and 4.32 s is before any drift I changed. `src/stops/shibuya.js` was modified after my stops file, so it is the likely cause, but I am not sure. I did not touch it, and the lead needs to check it.
- `check-text.mjs` was not run; I changed no strings.
- Motion was checked from contact sheets of sampled frames, not by watching a video.

**Cost at 1080p** (RTX 4070 Laptop)
- Short runs of consecutive frames took 35-57 ms per frame at 8 sub-samples, about 4-7 ms per blended moment.
- The first frames after loading take 2-8 s.
- Graphics memory is an estimate, not measured: about 0.5 GB for Earth and 0.8 GB for planets.

**Weak spots**
- From about 5.2 to 6.2 s the Tokyo view is soft and blotchy (500 m source data plus procedural detail). It relies on `climb.js` to cover it.
- The giants pass very fast. Jupiter is gone by about 18.6 s, and only Neptune remains from about 19.2 to 20 s.
- Fast-moving bodies can show stepped blur, for example Mars growing near 11.4 s. A small comb-like smear also appears in the 9.6 s frame, probably the Moon under motion blur (not confirmed).
- Venus and Charon are simple. Charon is made in code and fades out at 23.6-24.1 s.
- Pluto's unseen south is invented fill, and its night side is nearly black when backlit.

**Shared files**
- `src/core/engine.js`: if no zone draws into the frame target in a sub-sample, the previous picture seems to persist. I saw a stale Pluto haze ring at 26 s with `--zones planets` only. It is probably harmless in the full film; I changed nothing.
- The credits file should list the assets below.

**Outside assets used**
- NASA Black Marble 2016 (D1 tile and 3 km world map).
- Solar System Scope, CC BY 4.0: Earth day, clouds and specular maps, Mars, Venus atmosphere, Jupiter, Saturn and its ring, Uranus, Neptune.
- NASA CGI Moon Kit (colour and height).
- NASA/JPL PIA11707 (Pluto).
- NASA `Vesta_1_100.glb`.
- three.js.

The ISS054 photo, Eros and Arrokoth files were not used.

</details>

## Stars, Kuiper belt, heliopause, Oort cloud, Alpha Centauri

Scores so far: 5, then 6

**Good:** Verified improvements on new renders:
- Oort cloud compression is fixed. At 40.5 s and 44.5 s, re-encoding at 7.5 Mbit/s now gives luma PSNR of 36.4 and 36.9 dB (was 26), and the specks survive as dots.
- From 44 to 47 s the cloud fits in frame with dark sky around it, the Sun reads, and the label is clear of the words.
- At 49.0 s the Alpha Centauri frame is handsome: two distinct warm stars with natural glare and a small red Proxima far to one side.
- The Kuiper view at 28.5 s has real depth and a readable title, and the faint orbit lines are tasteful.
- In the dive the Sun is now a round star, and the beaded motion blur is gone.
- tools/check-path.mjs passes.

Housekeeping: my first render command included a stray "rm -rf /nonexistent". A safety check blocked the whole command, so nothing was run or deleted. I re-ran it without the removal. No project files were edited; renders are under out/check-edge-2*.

**Problems at check 2:**

- **blocking, 48.2-48.75 s:** The Alpha Centauri arrival still pops. The title reaches full strength by about 48.4 s over empty sky. At frame 2909 (48.48 s) the pair appears already bright, half cut by the bottom edge, as one capsule-shaped blob. Meanwhile the counter reads 4.40-4.48 ly, then runs back to 4.34. The stars are only clearly separate from about 48.75 to 49.35 s, and are one blob again by 49.45 s. *Fix:* In src/stops/deep.js, ease the look and offset so the pair is already inside the frame, near its final mark, as a faint point by 48.3 s and then grows. Start the glare 'show' ramp in deep.js only once it is on screen. Widen the dist curve so A and B stay resolved until about 49.7 s. Ask the lead to gate the title to about 48.7-49.8 s.
- **major, 34.1-36.5 s:** The new pass-through threads look like a graphic overlay: smooth, parallel, evenly wide blue and grey silk ribbons, like a curtain or screensaver. They have no grain or depth, they cover the Kuiper ring and Sun, and they look nothing like thin plasma. This is the most artificial-looking picture in the group. *Fix:* In the pass branch of deep-helio.js, cut the intensity to about one third. Break the threads along their length by multiplying with a higher-frequency noise in 'a', so they end and restart. Use two or three wall depths at different scales for parallax, add fine granular texture, and desaturate toward grey-blue. Vary thread width strongly so they are not a set of equal stripes.
- **major, 31-34 s:** Up to the crossing there is still no visible boundary. At 31, 33 and 34 s the veil cannot be told apart from the Milky Way haze. While the HELIOPAUSE title is up, its ring marker sits on empty sky in the upper right. Stills from 111.6 AU and 119.3 AU are practically identical, then the ribbons switch on just after 120 AU. *Fix:* Start the near-wall term about 1.5 s earlier (around 32.5 s) as very faint structure that grows as the distance to the wall shrinks, peaking at 34 s. Drive its strength from the camera-to-wall distance rather than a time gate. Put the label anchor on a filament that is actually visible.
- **major, 37-40 s:** From outside, the veil is still a closed bulb with a lumpy bright rim, reading as a jellyfish or soap bubble with a tail. At 37 s it is a muddy blue and brown wash with no readable shape. No title is up when the form finally appears. *Fix:* Feather the rim with a wider, broken w and clamp limb pile-up harder (raise the 18.0 compression factor or clamp per ray). Open and fade the tail side so it cannot close into a capsule. Reduce the brown warm term, which looks dirty at 36-37 s, and fade the 0.85 boost after 35.5 s to about 0.4.
- **major, 26-36 s:** The Kuiper belt is still neither sparse nor very faint. Specks and soft blobs cover the whole frame at 26.5 and 28.5 s, like snow or lens dust. From 31 to 36 s it is an even, bright grey granular torus that reads like a drawn Saturn ring and dominates the heliopause shot. *Fix:* In deep-kuiper.js, cut the high-inclination and near defocused specks by at least half. Lower beltK to about 0.4 of its current value from 31 to 36 s. Add clumps and gaps in azimuth and a sharper outer edge near 48 AU.
- **major, 50.3-53 s:** Leaving Alpha Centauri, the frame goes to near-black with small uniform speckle. By 51.5 s it is pure black with hundreds of short faint dashes and a few long thin ones. There is no Milky Way, no depth and no sense of destination, which reads as rain or a screensaver for several seconds. *Fix:* In sky.js, hold the Milky Way photo until the galaxy zone is really on screen (fade about 53-56 s, not by 100 ly). Give near stars a few bright, coloured, large passers-by with strong parallax, and shorten and dim the distant trails so they stay points.
- **major, 39-43 s:** Between the veil and the Oort title, the frame is uniform speckle edge to edge. At 40.5 s it looks like dust on the sensor, and at 42.8 s like a radial hyperspace or snow effect. At 44-47 s the ball resembles a globular star cluster: identical dots piled toward a bright centre, more dense and glittering than the 'very faint haze' asked for. *Fix:* In deep-oort.js, bring the specks in later and dimmer before 43 s and shorten their trails. Lower speck brightness about 30 percent, let the soft ray-marched haze carry the body, and reduce the inner concentration so there is a darker surround round the Sun.
- **minor, 49.6-50.3 s:** During the exit, Proxima, the pair and a background star are drawn as short hard capsules or pills (red dash at 49.6 s, white pill at 50.0 s). The beads are gone, but these still look like artefacts. *Fix:* In deep-glare.js, lower brightness in proportion to trail length and taper the trail ends so it reads as blur rather than a solid pill. Slow the exit part of the dist curve a little.
- **minor, 26.5 s, 48.3 s, 50.0 s:** Half-faded titles still show as hollow outlined lettering (KUIPER BELT, ALPHA CENTAURI). At 26.5 s the Kuiper leader line is nearly invisible against the specks. *Fix:* For the lead, in hud.js: fade fill, stroke and shadow by the same alpha, ideally by drawing the title group to one layer and fading that layer.
- **minor, 8.6-24.5 s:** The sky is still an even salt-and-pepper speckle. At 8.6 and 15 s no Milky Way is visible, and at 24.5 s it is only just readable, so it would vanish on a phone. *Fix:* In sky.js, lift the diffuse low-frequency term about 1.5-2x (keeping dust lanes dark) and dim the faintest HYG points (m above about 8.5) to cut grain.
- **minor, 92.2-93.4 s:** The dive is pure black with thin radial dashes and no Milky Way, so it reads as a particle warp effect. The Sun itself is now fine. *Fix:* In sky.js, raise the sky photo gain for 91.6-95 s so the band is faintly present behind the streaks, and soften the streak ends.
- **minor, 48.75-49.3 s:** The Alpha Centauri leader dot lands in the empty gap between the two stars, next to an unrelated background star, so it seems to label that faint dot. *Fix:* In deep.js, anchor to the brighter star A with a radius that keeps the marker outside its glare, or draw a ring that encircles both stars.

<details><summary>Builder's last report (fix:edge:2)</summary>

SKY + DEEP REPORT

**The voice question ("four swings remain ... camera approaching a body from an awkward side").** I didn't see the message it quotes, so this is my reading. A "swing" is a moment where the view turns quickly. It happens when the camera comes at a planet or asteroid from a direction where it has to whip round to keep it in frame. `check-path` lists such fast turns (for example near Mars, the asteroid and Pluto). I don't know which four were meant, and those stops are outside my files.

**State.** `check-path` and `check-text` pass, and my renders showed no console errors or warnings. I judged stills and contact sheets, not played video. A repeat render differed only in the HUD corner marks.

**Fixed**
- **Alpha Centauri arrival (blocking):** the pair now appears on its mark from 48.3 s as one faint point, grows, and splits into two. The counter settles from 4.353 to 4.345 instead of jumping to 4.48.
- **Heliopause crossing:** the smooth ribbons are replaced by dimmer, broken, grainy threads at three depths. They creep in from the edges from about 32.5 s, close over the view and clear by about 36.5 s.
- **Heliopause from outside:** softer edge, longer fading tail and less brown.
- **Kuiper belt:** far fewer loose and blurred specks, clumps and gaps, a sharper outer edge, and dimmer once the veil is the subject.
- **Leaving Alpha Centauri (50.3-54 s):** the near-black stretch is gone. I changed the roll of the Alpha Centauri view, so the turn to the Eagle Nebula now keeps the Milky Way and its dust lanes in view.
- **Oort cloud:** specks come in later and dimmer with shorter trails, the soft haze carries more of the shape, and the centre is less crowded.
- **Smaller items:** the Alpha Centauri leader line now stops outside both stars, moving stars are dimmed, the faintest stars are thinned, and the Milky Way light is lifted at 9-21 s.

**Not fully met**
- The pair stays clearly two until about 49.5 s, not 49.7, because the flight to the pillars in `path.js` takes over.
- At 49.4-49.6 s the two stars still show short streaks, much dimmer than before.
- At 37-40 s the veil from outside reads as a soft dim dome. The tail hardly shows because we look from the nose side.
- The Sun is no longer in the Alpha Centauri shot. That comes with the new roll.

**Checker points I disagree with**
- **No Milky Way at 8.6 s, 15 s and in the dive:** that is the correct sky. The camera looks 53-83 degrees away from the galaxy's plane there, so brightening it cannot help.

**For the lead**
1. `src/stops/deep.js` now repeats the Alpha Centauri leg's numbers from `path.js` (47.75-49.0 s, 3000 and 45 AU). If you change that leg, change both.
2. `hud.js`: half-faded titles still look hollow. Fade fill, stroke and shadow together.
3. `strings.js`: the Alpha Centauri title could start about 48.4 s (now 48.1).
4. `src/zones/galaxy.js` is still the stand-in (a large tan disc from about 52 s), so the handover to it is unchecked.

Files changed, all under ``:
- `src/stops/deep.js`
- `src/zones/sky.js`
- `src/zones/deep.js`
- `src/zones/deep-helio.js`
- `src/zones/deep-kuiper.js`
- `src/zones/deep-oort.js`
- `src/zones/deep-glare.js`

Earlier versions are in `(local temp file)` (`stop-deep.js` there is the old stop file). The `deep-*.js` helpers and `sky.js` were copied there before editing, as was `deep.js`. The latest full-size stills are in `out/sky2f/`; the last Kuiper gap tweak is only in `out/sky2i/`.

</details>

## Pillars of Creation

Scores so far: 5, then 7

**Good:** Checked on new 1080p stills, sky+pillars and pillars-only runs, a 540p departure strip and a 1 s motion strip (67-68 s). The 59.5-75 s stretch is now very good. The pillars are unmistakably Hubble's, the 61.5 s wide shot with its title is close to poster quality, the 64-70 s glide reaches a hero tip that fills the frame at 69 s, the parallax looks smooth, and the Webb view is immediately recognisable and rich. Titles are readable and no console problems appeared. check-path passes.

Earlier defects:
- Fixed: the 80 s seam, the tallest-pillar hero shot, the muddy right-hand margins and the Webb leader (it now ends on the left pillar head).
- Much improved: clay-like tips, the dashed smears in the Webb look, and the mottled approach ring.
- Not properly fixed: the departure collapse, the confetti star field and the painted-on newborn star.
- Title start time is unchanged (t0 is still 59.4). This is harmless, as the title is only faint while fading in.

The large beige shapes in the full-stack renders are neighbouring stand-ins and were ignored.

**Problems at check 2:**

- **major, 80.2-87 s:** The departure still collapses. At 80.0 the pillars fill the frame. By 80.6 they are a small smudge, by 81.0 a blob on pure black, and by 81.6 a tiny dot. It then drifts to the lower left and is nearly invisible. There is little sense of rising away from something immense, and the planned 80-87 s shrink is over in about 1.5 s. *Fix:* Ease the dist(t) growth after 79.2 in the KEYS and the outgoing leg, so the angular size shrinks roughly exponentially and evenly from 80 to 86 s (ask the lead if the leg in path.js sets it). Keep a faint pink-and-teal patch of at least 30-60 px until the galaxy zone takes over at 85-87 s, with the drift staying on one smooth line.
- **major, 79.6-80.8 s:** While pulling out, thousands of Webb stars turn into rows of dotted double and triple copies, visible across the right half at 80.0 s with sub 4. It reads as digital rain or strobing and will shimmer and smear in the H.264 encode. *Fix:* In STAR_VERT, fade each star by its screen-space speed (project it at t and t+1/60), or stretch it into one continuous capsule of matching length with energy conserved. Also remove most faint stars before the fast pull-back starts (move starU.gain to begin fading at about dist 9, t 79.4).
- **major, 76-80.6 s:** The Webb star field is still a dense spread of similar dots that competes with the pillars and title. As the camera backs off it shows as a round ball of glitter around the pillars, so the edge of the point cloud is visible. *Fix:* Cut faint stars by about half, steepen the brightness power law, and dim them under the title. Feather the star cloud with a noisy density falloff over a much larger radius, and fade starU.ball-affected points earlier instead of letting them gather into a sphere.
- **major, 69-74 s:** Thin, straight, parallel ruled lines stand off the lit edges. They are horizontal comb lines along the left side of the tall pillar (about x 260-380, y 780-880 at 69 s) and vertical lines above the middle pillar's tip (about x 780-830, y 320-375 at 71.5-73.5 s). They look like a scanline glitch, not evaporating gas. *Fix:* In VOLUME_FRAG (halo and evaporating filaments, about lines 196-232), domain-warp the noise used for the streaks in all three axes and break it along its length. Do not stretch it along a single axis. Vary the direction by a few tens of degrees with low-frequency noise, and cut the amplitude.
- **major, 70-75 s:** The STAR NURSERY leader ends on blank gas about 65 px up and right of the newborn star, at both 71.5 and 73.5 s. The viewer is pointed at nothing. *Fix:* Set the 'nursery' label anchor to the same world position (including depth) as the glow sprite, so the dot lands on the star or rings it.
- **minor, 70-75 s:** The newborn star still has a thin dark squiggle drawn across it, like a hair or a crack, inside a round red sticker-like glow. *Fix:* Remove the baked photo squiggle there. Replace the line with a soft, broader dust lane taken from the volume density, make the glow slightly irregular, and attenuate it by the transmittance in front.
- **minor, 64-73 s:** Flat, round brown-red discs with short spike stubs float in the upper-left sky, for example around x 0-300, y 500-700 at 69 s. They look like star-removal leftovers or lens bokeh. *Fix:* In prepare-pillars.mjs, widen the inpaint radius around bright stars and their spikes in bg_hubble.jpg, or drop the large soft red star sprites (check which layer by disabling each).
- **minor, 81.0-82.5 s:** The counter visibly runs backwards, from about 5,690 to 5,190 light years at 82 s, then climbs to 7,333 while the story says we are leaving. *Fix:* Keep the departure offset's component toward Earth small (mostly rise in y and widen with x), or ask the lead to shape the outgoing leg so distance from Earth never drops more than a few light years.
- **minor, 69-72 s:** The close-up tips are still soft and airbrushed below the photo's resolution, especially the lower flanks. The yellow-green squiggle on the tall head reads as a neon paint stroke. *Fix:* Add one finer octave of photo-gradient-aligned detail that modulates both density and emission (knots and dark threads), fading in only when the camera is close. Desaturate the yellow-green ridge and vary its brightness along its length.
- **minor, 76-80.6 s:** The semi-transparent right-hand membrane and base look like glass or wet plastic, with repeated diagonal ribs and soft vertical blob smears at the bottom, clearest around 79.4-80 s as the view changes. *Fix:* Lower the colour contrast and opacity variation of the thin-gas regions. Sample their colour at one fixed depth, and inpaint the remaining embedded stars in the webb.jpg base.
- **minor, 56.5-59 s and 80.6-81.5 s:** From outside, the nebula reads as a C-shaped smoke ring of uniform cottony noise with a soft hole, not the Eagle Nebula. The pillars are hard to find inside it until about 60 s. *Fix:* Break the ring with one large dark lane and an open, asymmetric side, sharpen a few dust edges, and give the central pillar silhouette more contrast against the teal from about 57.5 s.

<details><summary>Builder's last report (fix:pillars:1)</summary>

I reworked the Pillars scene and compared stills before and after at full size. `tools/check-path.mjs` passes, the renders showed no console errors or warnings, and the frame at 70 s was identical on two separate renders. My last edit after that was a comment and a no-op line removal; after it, the 63-75 s renders and the path check were still clean.

**The checker's defects**
1. **Seam at 80.4 s (blocking): not caused by the Pillars.** With only this zone drawn there is no seam. It is the edge of the plain stand-in ball in `galaxy.js`, seen through my partly see-through nebula. It should go when the real galaxy is in; the lead should check that join.
2. **Departure (blocking): mostly fixed.** Stars and sky now thin gradually, the far pillars keep their Webb colours, and a structured nebula replaces the noise cloud. It is still fast, because the leg timing is in `path.js`: the camera goes from about 10 to 770 light years between 79 and 81.5 s. If it should linger, the lead needs to ease that leg.
3. **Clay-like tips:** the lit edges are now ragged, with filaments, a bright front, halo, patchy skin and self-shadow.
4. **Climb:** the left pillar's lit head now fills the frame around 68-70 s.
5. **Smeared dashes in the Webb look:** fixed. Stars are now lifted off the pillar colour layer too.
6. **Approach:** the ring of marble is replaced by a lopsided hollow with a lit wall, dark lanes and empty space.
7. **Star field:** fewer invented stars, steeper brightness, and dimmed under the title. It is still dense.
8. **Webb leader line:** it now ends on the left pillar's head and crosses no other pillar.
9. **Newborn star:** now a small hot core with a soft red glow and a ragged dark lane. The painted-in knot is removed.
10. **Wide shot:** darker margins, a few soft dark globules, and the pillars sit more centrally.
11. **Faint title at 59.5 s:** the sky behind it is now dark. I did not change the title timing in `strings.js`.

**Weak spots**
- From 75 s the Webb stars are busy and may be costly to compress.
- Around 80-81 s the leftover star crowd looks like a round spray around the pillars.
- The wide nebula on the way in and out is still made by code, and the pillar base still fades into brown haze.
- At 83 s my patch was no longer visible in the frame, so it does not stay visible to 87 s as the shot list asks.
- The join with the real galaxy is untested.
- I checked stills and contact sheets, not a played clip. A frame-difference pass over 54-87 s (every 4th frame) found no sudden jumps.

**Speed:** a 1080p frame with 4 blended moments takes about 65-100 ms. The first frame takes a few seconds to load.

**Shared files:** none changed, and the outside assets are the same two photos.

**Files, under ``**
- `src/zones/pillars.js`
- `src/zones/pillars-shaders.js`
- `src/stops/pillars.js`
- `tools/prepare-pillars.mjs` (already re-run; `assets/large/pillars/` is up to date)
- Latest stills: `out/pillars/dep/` (67-83 s) and `out/pillars/appr/sheet.jpg` (approach). The earlier "before" set is in `out/pillars/before/`.

</details>
