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

Scores so far: 5, then 6, then 6 (third check, **not passed**, 2026-12-22 2:41 a.m.)

**Good:** Third check, rendered fresh: the score is below the bar of 8. tools/check-path.mjs passes. I did not edit any project file.

What works:
- The Alpha Centauri close view (48.6-49.4 s) is the best picture in the group. A and B are clearly separate with the right colours, Proxima is small and red far to the side, the glare looks natural and the title reads well. The pair is no longer half cut by the frame edge.
- The Kuiper belt at 26.5-31 s now has azimuthal clumps and depth, and is calmer behind the heliopause from 34 s.
- The Oort cloud at 44-46.5 s is softer, with a darker surround, a few comets and a readable title.
- The outside veil has lost its hard lumpy jellyfish rim.
- The Milky Way photo is now held after Alpha Centauri, so 50-53 s is no longer pure black.
- The sampled motion frames (heliopause crossing and Alpha Centauri arrival) show no flicker or jumps in the background.

Status of the earlier defects:
- Fixed or largely fixed: the jellyfish rim, and the black exit from Alpha Centauri.
- Partly fixed: the Alpha Centauri arrival and label, the early heliopause boundary, the Kuiper density, and the speckle before the Oort title.
- Not fixed: the heliopause ribbons, the capsule-shaped stars on exit, the hollow half-faded titles, the salt-and-pepper early sky, and the black dive.

**Problems at check 3:**

- **blocking, 33-36.5 s:** The heliopause still reads as a curtain or screensaver. Long wavy blue streaks of similar width wallpaper the whole frame around a dark oval, with brown patches low down. It has no surface, nose, tail or sense of being passed through, only texture that switches to full strength around the edges. It is the most artificial picture in the group. *Fix:* In deep-helio.js, stop drawing full-frame flow lines. Shade one curved wall whose brightness depends on path length through the shell (1/|dot(n,v)| with a clamp), so there is one clear limb or arc that slides across and behind the camera. Cut the thread contrast by at least half, break the threads with higher-frequency noise, keep most of the frame dark and drop the brown term.
- **major, 31-34 s:** While the HELIOPAUSE title is up there is still no identifiable boundary. The ring marker sits on empty grey Milky Way haze at the upper right at 111.6 AU, 119.3 AU and 133.7 AU, so the label points at nothing. *Fix:* Compute the anchor from a point on the wall that is actually bright on screen (the nose limb or the arc from the fix above) and grow that arc from about 32 s according to camera-to-wall distance.
- **major, 37-43 s:** From outside, the heliopause is a formless dim blue wash at 37-38 s. It then becomes a small smooth blue ball with a crisp circular edge around the Sun (clear at 1,300 and 4,200 AU), which is exactly the glass-bubble look the brief forbids. It never looks like a stretched shape with a tail. *Fix:* In deep-helio.js, give the outside view a visible blunt nose and a long fading tail (scale the tail axis 2 to 3 times and brighten the limb on the nose side only). Feather the silhouette with noise, and fade the shell out before it is under about 150 px instead of leaving a uniform disc.
- **major, 49.5-50.3 s:** The exit still looks broken. A, B and their glare slide up out of the top of the frame as short hard pills, the leader line stretches after them, and then the ALPHA CENTAURI title hangs over empty sky for about 0.6 s (roughly 49.6-50.2 s). *Fix:* In src/stops/deep.js, slow the exit and keep the pair in frame while it shrinks. Ask the lead to end the title gate at about 49.6 s. In deep-glare.js, dim in proportion to trail length and taper the ends.
- **major, 92.2-93.4 s:** The dive is still pure black with radial coloured dashes and no Milky Way. It reads as a hyperspace particle effect. At 92.6 s the Sun is a lone dot at the very bottom edge with almost nothing else in the frame. *Fix:* In sky.js, keep the sky photo faintly visible from 91.6 to 95 s (the current gain is evidently near zero there). Shorten and soften the streaks. Check the Sun's framing against the dive path so it does not sit on the bottom edge.
- **major, 39-43 s:** The speckle is much reduced, but now these seconds are a near-empty black frame with the Sun dot, a faint Milky Way and one odd clumped comet blob near the bottom (4,200-7,000 AU). There is no sense of an immense cloud arriving, and no title. *Fix:* In deep-oort.js, bring the soft haze in gradually from about 40 s with two or three parallax layers of very faint specks. Replace or remove the clumped blob, which looks like a sprite cluster.
- **minor, 41-47 s:** The comets have bright heads and clear dust tails at tens of thousands of AU. An astronomer would object, since comets are inactive that far out. They also draw the eye more than the cloud does. *Fix:* In deep-oort.js, draw them as very faint thin orbit streaks without a head or coma, at about a third of the current brightness, or keep any tail only close to the Sun.
- **minor, 8.6-24.5 s and 50-53 s:** The early sky is still an even salt-and-pepper speckle with no visible Milky Way at 8.6 and 15 s. At 51.5 s the whole sky is covered in fine diagonal hatching, and the few long trails are broken into two segments like '=' marks. *Fix:* In sky.js, lift the diffuse Milky Way term and dim the faintest HYG points. For the trails, stretch each point along its full screen motion per sub-frame so the segments join, and drop trails on the faint stars.
- **minor, 48.2-48.35 s:** The title is already fading in over empty sky from about 48.1 s. The pair then appears within about two frames (absent at frame 2896, visible at 2898, full glare by 2902), which is a small pop. *Fix:* In deep.js, have the pair visible as a faint point by 48.0 s and ramp its brightness over at least 0.4 s. Ask the lead to start the title at about 48.6 s.
- **minor, 26.5 s, 48.3 s, 50.0 s:** Half-faded titles still render as hollow outlined lettering (KUIPER BELT, ALPHA CENTAURI). At 26.5 s the Kuiper leader line is broken and barely visible. *Fix:* For the lead, in hud.js: draw the whole title group to one layer and fade that layer with a single alpha.
- **minor, 26.5-31 s:** The Kuiper belt is still a fairly bright, dense granular band, and uniform specks crowd the top third of the frame at 28.5 s like snow. This is more than the sparse, barely luminous doughnut in the brief. *Fix:* In deep-kuiper.js, lower the brightness about 30 percent and cut the high-inclination and near-camera specks that fill the upper frame.
- **minor, 48.6-49.4 s:** The leader dot sits just right of star B only, so it reads as naming that one star and not the system. *Fix:* In deep.js, anchor to the midpoint of A and B with a radius that encircles both, or end the leader on a ring around the pair.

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
