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

Scores so far: 5, then 7, then 7 (third check, by Opus, **not passed**, 2026-12-22 3:00 a.m.)

**Good:** The middle of the stop (62-79 s) is close to the bar. The pillars are unmistakably Hubble's and then Webb's, with real parallax between the four columns. Light comes from the correct side (above), with believable glowing rims, dark cores and a teal-to-amber sky behind. The tall pillar's head at 67-69 s now has fine knots and threads and fills the frame well. The Hubble-to-Webb change at 76-79 s is smooth and beautiful.

Titles are readable in all four stops and the counter holds near 5,690-5,698 light years. The path check passes and my renders showed no console errors or warnings.

Checked against the earlier list:
- Fixed: the nursery label now rings the newborn star. The squiggle across that star is gone. The round discs in the sky are gone. The pull-back no longer collapses in 1.5 s.
- Better, not finished: Webb star density, the ruled lines, the close-up softness, the eagle ring shape.
- Worse: the counter running backwards.

What holds the score at 7 is both ends: the base of the pillars, the arrival at 58.6 s and the hand-over to the galaxy at 82-85 s.

**Problems at the last check:**

- **major, 81.9-82.5 s:** The pillars appear twice. While the 3D pillars fade out, a second, larger, ghostly copy of them fades in about 60-70 px higher and slightly right, so two sets of columns overlap (around x 800-910, y 460-750 at 82.0 and 82.25 s). It lasts about half a second in the centre of attention and reads as a plain double exposure. *Fix:* The cause is the painted copy in SKY_FRAG (the block using maskTex, colH and colW with m*(1.0-photo)), which sits on the nebula sheet at z=-7 and turns with 'face', while the volume sits near z=0. Project the painted copy onto the plane z=0 with the same camPos ray as the volume, scale 1.0 and not 10.5/17.5, so both line up to within 1-2 px before the crossfade. Or keep the volume at full strength until the pillars are under about 40 px tall and drop the painted copy on the way out.
- **major, 58.9-63 s and 79.4-82 s:** The pillars have no ground. Their base ends in a rounded, ragged-bottomed lump with a hard outline all round, so the whole thing reads as a severed hand or rubber glove floating in space. It is clearest at 59.1-59.5 s (base stops at about y 790) and 81-82 s (base stops at about y 835). In the Webb photo the base widens and runs into a large ridge of dust going down and to the left. This spoils the hero reveal and the farewell. *Fix:* Extend the volume and mask below the photo using the real Webb image, which covers that area: widen the base downward and to the left into the big lower ridge. Dissolve it into the eagle() dust over 3-4 light years with no closed outline. Replace the 'bottom' smoothstep(-4.9,-2.7) in VOLUME_FRAG with a much longer, noisy fade, switch off rim light and halo there, and put a dark dust bank of matching colour in front of and behind it.
- **major, 82.4-85.5 s:** The nebula sits on the galaxy like a pasted sticker. At 83-84 s it is a rainbow C-shape 150-450 px wide with crisp teal, gold and pink bands. Tiny readable pillars lie almost on their side inside it, over a galaxy seen from 14,000-38,000 light years. It covers a whole spiral arm, so it is wrong in scale by a factor of a hundred or more, and it matches none of the galaxy's own small pink clouds. The galaxy's stars also show through its dark lane. *Fix:* Speed up shrinkTo so the patch is about 60 px at 83 s, 30 px at 84 s and 12 px at 85 s, for example by raising the 83-85 keys from 140/360/760 to about 700/2500/6000. From about 82.3 s blend its colours toward the galaxy zone's soft pink cloud colour with only a hint of teal. Blur away all inner detail, and remove the painted pillars completely once dist is above about 90. Let it land on, and cross-fade into, one of the galaxy zone's own pink clouds.
- **major, 58.4-58.8 s:** The pillars disappear just as they should be revealed. At 58.3 s small dark pillars are visible. At 58.6 s they have dissolved into a faint brown box with a clump of pink-white star dots on top. At 58.9 s they are back as solid shapes. The viewer sees them blink out and return. *Fix:* The painted copy leaves (1-photo) before the ray-marched volume is opaque enough, and the photo stars are drawn at full strength meanwhile. Once both copies line up (first item), use a cross-fade that keeps total coverage constant: draw the volume fully opaque under the painted copy, then fade only the painted copy. Hold the photo-set stars at zero gain until dist is under about 28 light years and ramp them up by 59.4 s.
- **major, 81-82.6 s:** The counter still runs backwards while we are meant to be leaving, and more than before: 5,690 light years at 79 s, 5,256 at 81.5 s, about 4,632 at 82.03 s, then 6,925 at 82.5 s. Losing more than 1,000 light years is easy to notice in large digits. The path check also reports it (0.497 % per frame at 81.78 s). *Fix:* The straight leg from the Pillars to the galaxy viewpoint passes back over the Sun's side of the disk. Ask the lead to bend that leg in path.js upward first: add a sideways offset along galactic north, for example a bump that peaks near 82 s, so distance from Earth never falls below about 5,680. Or move the start of the galaxy stop so the line does not cut back toward the Sun.
- **major, 68.2-70.8 s:** When the middle pillar slides in at lower right, its left flank shows the photo stretched over a surface seen nearly side-on. There are rows of beaded, fishnet-like ribs (about x 1180-1290, y 620-800 at 70.2 s), smeared horizontal streaks lower down and a flat, squared-off tip at about x 1505, y 545. It looks like a melted texture for more than two seconds, right as the eye moves to it. *Fix:* Fade the projected photo colour by the angle between the surface normal and the line of sight from Earth. Below about 0.35, blend to a colour from a blurred mip (lod 4-5) multiplied by 3D noise detail in world space. The beads come from the ray step beating against the colour lookup, so halve the step near the surface or refine the hit point with 3-4 bisection steps. Moving KEYS 68.9-71.6 so the camera swings less far left would also reduce it.
- **minor, 59.5-64 s:** The extended base is a visible mirror image of the photo. Two identical orange square star stubs sit one above the other (x 795 at y 880 and y 972 at 61.5 s). The pair of pink dots and a dark blob beside them are also repeated upside down below. *Fix:* In prepare-pillars.mjs coreRef() reflects everything below the photo's last row. Take that area from the registered Webb image recoloured to the Hubble palette, or fill it from noise-warped patches. At the least, remove all stars and stubs from the source rows before mirroring and shift the mirrored part sideways by 150-300 px.
- **minor, 79.2-82 s:** The gap on the left between the base's spike and the body (about x 885-970, y 820-890 at 79.6 s) is filled with a flat grey-violet patch with a clean edge and no gas texture, like a piece of cellophane. The pale blue middle section around it also looks like glass, with soft vertical smears of leftover stars. *Fix:* Set the mask to zero in that notch so the real background and stars show, and check that the guided filter did not leave a partial mask of about 0.3 there. In webb.jpg, inpaint the remaining soft greenish star smears in the thin middle section and add fine wisps from the Webb photo's own detail.
- **minor, 64-74 s:** Leftovers from star removal are visible. Thin pink and lilac dashes, the ends of removed diffraction spikes, lie across the tall pillar (about x 540-660, y 880-990 at 69 s) and in the sky (about x 610, y 140 and x 1210, y 970). Dark slanted smudges like pencil scribbles also hang in the sky at x 200-255, y 540-660 and x 1430-1530, y 680-820 at 64 s. *Fix:* Extend the spike mask along the full 45-degree spike length of each bright Hubble star before inpainting, both on the pillars (hubble.jpg) and in bg_hubble.jpg. The slanted smudges look like painted-out globules or the 'dust' lane term in SKY_FRAG. Find which by switching each off, then inpaint with a wider radius or lower that term's strength.
- **minor, 79.4-83.5 s:** Fast stars still break into rows of two to four separate dots instead of streaks. This is visible at right around x 1300-1700, y 700-1000 at 79.8 s, and across the whole frame at 82-83 s, where most of the dots belong to the galaxy zone. It will shimmer in the final video. *Fix:* In the pillars STAR_VERT, stretch each star into one capsule covering its full movement during the exposure, or fade it once it moves more than about 1.5 px between blended moments. Ask the galaxy builder to do the same in its star shader. Check at the sub count planned for the final render.
- **minor, 79.2-80.4 s:** The Webb star field shows its construction as the camera backs off. There is a tight clump of yellow-white stars at about x 600-700, y 200-400, a second one lower right at about x 1300-1500, y 850-1050, and almost none over the teal cloud on the left. The crowd reads as a ball of glitter around the pillars. *Fix:* Thin the photo-derived stars by local density (cap the count per 110 px cell at the typical value, not only fill the empty cells). Feather the outer 30 % of the cloud with noise, and begin the gain fade at dist 9 instead of 11 so the field is mostly gone by 80 s.
- **minor, 71-74.6 s:** Faint, straight, evenly spaced parallel lines still stand off the lit upper-left side of the middle pillar and above its tip (about x 690-760, y 370-430 and x 800-860, y 320-390 at 72.5 s). They are much weaker than before but still look ruled. The pillars' right-hand edges also show small stair-step notches, for example x 960-1000, y 760-860 at 74.6 s. *Fix:* The leftover lines come from the exp(o1/0.085)*wisp halo term, whose noise direction follows out2, a direction that stays constant along a flat edge. Bend 'along' with a second low-frequency warp of about 0.1 light year, break it along its length and halve that term. For the notches, sample the sdf from a smoother or higher-resolution geo texture, or blur geo.a slightly before thresholding.
