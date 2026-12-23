# Check notes

Newest checker verdict and builder report for each part, saved so work can be picked up in a new session. Pass mark: 8 out of 10 with no blocking or major problems. Snapshot: 2026-12-22, about 2:35 a.m.

Working when saved: fix:planets:1, fix:shibuya:1, fix:pillars:2, check:edge:3. Not started: galaxy.

## Shibuya and the climb

Scores so far: 5, 6, 5, 7, then 8 (fifth check, 2026-12-22; street 8, climb 7) but **not passed yet**, because one major defect is left: the clouds

**Good:** NOT PASSED YET, but only one major defect is left: the clouds.

What I judged:
- 29 full-size stills, opened one by one.
- 14 more full-size frames around the joins and in the cloud. I opened seven one by one, four more only as a cropped comparison, and did not open the other three.
- One clean closing frame without the display.
- 162 small motion frames (every second frame), with brightness measured frame by frame for the cloud and landing runs.
- check-path and check-text both pass. No render printed an error, and none of the city, climb, earth or sky files changed while I was checking.

REALLY FIXED since the last check (all three majors):
- Wet street: open tarmac now measures about 25-85 out of 255 (it was 140). The Earth screen, the purple screen, signs and shop fronts pull long broken streaks towards the camera, and people have dark reflections at their feet. The clean closing frame reads as a rainy Shibuya night.
- Moss carpet at 6.7-7.0 s: gone. Shinjuku, Shibuya, Ginza and Marunouchi are near-white cores, suburbs are dim, expressways are amber and docks are orange. 6.85-7.1 s looks like a real Space Station photo and is the best thing in this part.
- Handover to space: one style across the frame, and Tokyo clearly wins. At 7.2 s its core measures 208 against Nagoya 155; at 7.35 s, 233 against 145. The brightness curve through the join has no jump in either direction.

ALSO FIXED:
- Black specks on the Earth screen.
- The diagonal pinstripe on dark walls.
- Lamps sprinkled over parks.
- Blur copies: lamps now draw clean single strokes. The '0000' shapes at 95.5 s are real four-lamp floodlight masts, not copies.
- Taxis are mostly dark now.
- Large walls keep lit floors and gaps from farther off.

PARTLY FIXED:
- Clouds: they no longer look like lichen at 6.75 s, but they are still wrong lower down.
- Roofs are still almost black.
- Rooms in the right-hand building are more varied, but still look illustrated.
- Headlights are still small white blocks.

Also good: the lift-off is smooth, the near and wide city join without a visible seam, traffic keeps left and waits, there are no real brands, and the last view matches the opening apart from crowd, rain and text.

**Problems at the last check:**

- **major, 5.95-6.6 s and 94.4-94.95 s:** The cloud pass is the one beat that still looks fake. (a) The clouds look like brown-stained grey cotton. The parts lit from below by the city are darker than the moonlit parts: at 6.2 s the brown areas measure 59 and 22, the grey lumps 108. Over Tokyo it should be the other way round, so the brown reads as dirt and not as glow. (b) City lamps stay needle-sharp through thick cloud. At 6.0 and 94.9 s the streets are thin scratches through flat murk. At 6.3-6.5 s the whole bank is covered in crisp sparks, like glitter on wool. Real cloud blurs lamps into soft glow or hides them. It fills the frame for about 35 frames each way. *Fix:* In climb-cloud.js: (1) Lamps in the picture are very bright (peaks of 10-20), so even 5% let through still shows as a sharp white dot. In the comp shader, hide the ground harder than the cloud's own opacity: output alpha = 1 - pow(1 - c.a, 2.5), leaving the colour as it is. If the hardware allows, also blur the ground by cloud thickness (mix in a half- or quarter-size copy where alpha is .3-.9), so lamps melt into soft discs at the edges. (2) Swap the light order: raise 'below' about 2-2.5x (.54 to about 1.2, .085 to about .2) and cut the moon from .30 to about .10. (3) Make the glow less brown: vec3(1.42,.80,.40) to about (1.25,.90,.62). Test at 6.2 s: thin parts over the city should measure above 120 and moonlit tops 50-70, with no sharp lamp wherever alpha is above .8.
- **minor, 5.2-5.75 s and 95.0-95.3 s:** From about 0.5 to 2 km up, the city is dim and flat, like a black-and-white block plan. Half of all pixels are below 23-33 out of 255. Roofs are near-black cut-outs (typical value 5) with jagged outlines. Shibuya itself is no brighter than the streets round it: at 95.1 s the crossing measures 67 on average, a road just north of it 58. On the way home nothing tells the eye where we are landing until the screens appear at 95.27 s. Real aerials show the crossing as a pool of white light. *Fix:* In climb.js: (1) In GROUND, the crossing pool (vec3(.046,.035,.029)*pl) should be about 4x stronger and whiter within 120 m of the crossing, with blue and pink from the big screens. Keep it on until about 3 km up. (2) Raise the roof base vec3(.0092,.0080,.0096) about 2.5x and the street spill on roofs (.075) about 2x, with more difference between roofs. (3) Soften roof outlines with a wider sub-pixel shift, or fade the parapet line in below 1 pixel.
- **minor, 0-4.2 s and 95.7-97 s:** The right-hand building still gives away the computer. Its rooms are now varied, but they look illustrated: the bookshop is stacks of flat coloured cubes, and the diners are simple dolls with no light and shade. Near the top left of that facade (about x 1560-1700, y 230-460) the floors of two wall sections do not line up. A dark slab with a notched corner cuts through the grey room, like a missing piece. *Fix:* In city-buildings.js, give both wall sections of that building the same floor base and floor height (fh, base), or cover the join with a full-height pillar and hide the notch. In city-rooms.js, make books thin upright spines (3-5 cm wide) in muted colours on dark shelves, not square blocks. Darken and blur people by about 1.5 pixels behind the glass, and light them from above so the shoulders are brighter than the legs.
- **minor, 0-4.9 s and 95.5-97 s:** Lit windows do not look like light sources. Most are flat beige panels averaging about 80-125 out of 255, dimmer than the Earth screen's white and with no halo. On the side walls of the towers left of centre they are blank vertical slats. In a night photo exposed for this street, lit offices run close to white and flare in the rain. This is what keeps the towers looking like model kits. *Fix:* In city-buildings.js, raise the room brightness (pw) about 1.8x and widen the spread: a third of rooms at 2-3 in linear light so they bloom, a third as now, a third dimmer. Add a bright ceiling-lamp line near the top of most office rooms. On walls seen at a steep angle, keep a ceiling-to-floor gradient instead of one flat colour. Add a little extra rain-haze halo round the brightest windows and blade signs.
- **minor, 95.4-95.7 s and 4.4-4.8 s:** When the camera looks down at the crossing buildings, windows turn into flat opaque tiles in beige, orange and grey, like a colour chart. It is clearest on the right-hand building at 95.5 s. The rooms only come back as the camera settles, and the white roof vents beside them look like loose paper scraps. *Fix:* In city-buildings.js, when rooms become too small or too steep to draw, do not fall back to one average colour. Keep a three-band version: bright ceiling strip, mid wall, dark floor or desks, plus a 20% brightness change across each bay. Lower the brightness of the lit strips on the roof by about half.
- **minor, 7.2-7.4 s and 94.0-94.12 s:** Nagoya and Osaka are flat, evenly filled beige patches with no bright centre and slightly smeared edges, next to a Tokyo with a white core and fine threads. The city colour also slides quickly from neutral white (7.1 s) to tan (7.35 s) to amber (7.6 s). It does not pop, but Japan looks painted for a few frames. *Fix:* In climb-common.js lampsNear(), the dips at Nagoya and Osaka flatten the burnt-out map. Instead of a plain dip, multiply by a small peaked shape (core about 1.6x inside 6 km, falling to .5 by 25 km) and add fine grain there. In earth.js, bring the lamp tint to its amber more slowly, between about 700 and 4,000 km up.
- **minor, 0-4.2 s and 95.8-97 s:** A black, notched object is cut off by the bottom edge of the frame just right of centre (about x 1015-1095, y 1065-1080). It is the top of a floodlight mast, but it looks like a glitch or a lens-cap edge, and it sits there for the whole still shot. *Fix:* In city-street.js or city-detail.js, move that mast 4-5 m so it is either fully in the picture or fully out of it.
- **minor, 0-4 s and 95.8-97 s:** The blue reflection of the Earth screen stops in a straight vertical line along the central zebra crossing (about x 985, y 780-1000). It looks like a cut-out next to the soft, broken streaks everywhere else. *Fix:* In city-ground.js, spread the reflection sideways as well as lengthways: add 3-4 samples about 1.5-3 degrees left and right, growing with distance from the wall. Let the white paint keep about 40% of the wet reflection, so blue carries on across the stripes.
- **minor, 0-4.6 s and 95.4-97 s:** Car headlights are still pairs of solid white blocks, and some look like dashes from above. The cars are now dark and much better, but the lights look stuck on. *Fix:* In city-street.js, use a small round hot core (about 12 cm, 20-30 in linear light) with a soft halo sprite 5-6x wider at low strength, and let the reflection on the wet road carry the brightness.
- **minor, 0-4 s and 95.7-97 s:** Small repeats and patterns: the invented shop name 和菓子 みずき appears both on the left shop row and in green on the right-hand corner building. Pulled-down blinds on the left tower show coarse diagonal stripes, because the slats are finer than a pixel. *Fix:* Give the right-hand corner its own words in city-signs.js. In the blind drawing, fade the slat contrast to zero once a slat is thinner than about 2 pixels (use fwidth).
- **minor, 95.3-97 s (lead-owned, NOT in the score):** The credit is much better: four lines, larger and readable at full size. It still covers the lower right third of the closing view, including the pink screen, and fades in while the camera is falling fast. *Fix:* Start the fade at about 95.6 s, once the move slows, and move the individual image-processor names to CREDITS.md if their licences allow it, so it drops to three shorter lines.

## Earth to Pluto

Scores so far: 4, 7, 6, 7, then **8 (fifth check, PASSED, 2026-12-22)**

**Good:** PASS: 8, with no blocking or major defects. I rendered all 30 required stills at 1080p, 34 extra stills, 5 motion sheets, a 15-frame Neptune exit and a 14-frame star-to-globe run. The planet and Earth files did not change while I was rendering. check-path, check-text and planets-check all pass, and I saw no page errors in the output I read.

BEST SHOTS
- Giants, 17.7-19.3 s: real cloud detail on Jupiter. Saturn has its ring shadow, the Cassini gap and a true globe shadow on the rings. Uranus and Neptune are pale. One light direction, and clear tags that fade out before their planets leave.
- Pluto, 21.5-24.8 s: the heart with real relief, then a thin crescent with a soft layered blue haze that is brightest toward the Sun. It shrinks to a point as the Sun enters the frame.
- Earth, 7.6-9.5 s: correct geography, near-black sea, warm city lights and a thin lit edge.
- Vesta, 13.5-16.3 s: a real cratered body with true cast shadows.

EARLIER DEFECTS, CHECKED ON NEW PICTURES

Really fixed:
- The brown square on the returning Earth (last round's major). It is gone in every frame from 93.40 to 93.70 s, and also at 10.2-10.5 s.
- The black hole in the blue star. Total light in the centre now dips only about 20% (255k to 205k) between 93.35 and 93.47 s, then rises smoothly.
- The combs and the straight cut around the Tokyo street photo, and the brown double hem at 94.0-94.15 s.
- Mars and Pluto stalling and then lunging. Growth now changes by at most 0.36% per frame for Mars and 0.21% for Pluto.
- Earth sliding through the VENUS AND MARS title. It now passes below it.
- Java's barcode ticks, now a soft chain of towns.
- The Moon breaking into three lumps at 10.2-10.4 s, now one clean streak.
- The black dots and dashed arc on Mars's ice cap.
- The stair-step teeth on Earth's rim at 93.55-93.75 s, now a smooth blur.
- The smeared ridges in Pluto's far south.

Mostly fixed:
- Vesta's dead-pixel specks. Only a few single white dots remain.
- Pluto's hard day-night line. It is softer but still straight at the top.

Not fixed:
- The Moon is still about 14 px wide with nothing pointing to it.
- Mars's lit side is still soft.

The counter is readable throughout. I judged stills and frame sequences, not real-time playback.

**Problems at the last check:**

- **minor, 10.8-11.8 s:** Mars is the weakest planet, and it is the subject of its title. The lit two thirds are soft, evenly orange and low in detail, while the dark stains near the day-night line (1060,610 and 1010,835 at 11.4 s) have hard inky edges, so it leans toward a painted ball. A fine hatch of parallel lines about 2 px apart also shows along the day-night line, near (1185,700-760) at 11.4 s and (820-835,690-750) at 11.7 s. It is there with only the planets zone drawn, so it belongs to this part. *Fix:* In planets-body.js, uKind 0: fade the map-slope relief (g, h) and the crater relief (g3) out where mu0 is below about 0.15, and sample g and h with dx and dy about 1.5 times wider. I think the hatch is fine relief beating against the blended moments, but I have not proved that. For the lit side, take 3-8 px detail from the 8k map itself (tex divided by the same map at dx*3) at about double today's strength, drop the broad vnoise(p*7), (p*19) and (p*31) blotches, and cut saturation by about 10%. Limit the contrast power so the dark stains do not fall to near black.
- **minor, 7.15-7.4 s and 94.0-94.15 s:** The Tokyo join is clean now, but the two sides still do not match in sharpness or brightness. Tokyo is fine, thin, greyish street light, while everything round it is fat, burnt-out, grainy blobs. Nagoya is a solid white slab brighter than Tokyo (237 against 211 of 255 at 7.3 s, 238 against 208 at 94.05 s), and the towns north of Tokyo bulge into the street map at (940,280) at 7.2 s. A flat grey-green wash also lies over the north-east of the street map near (1060,380). EARTH is at fault for the burnt blobs and grain, CLIMB for the grey wash. *Fix:* Earth side, earth.js: below about 3,000 km, lower the ceiling for big cities (the 1.7 in mix(.34, 1.7, smoothstep(.22,.92,core)) to about 1.1) and compress e softly above about 1.5, so Nagoya and Osaka stay under Tokyo. Weaken the vnoise(q/1.9) street grain, which streaks into wood grain under the zoom blur. Climb side: tint the photo's grey base to the same warm lamp colour, or lower its floor so unlit suburbs go black.
- **minor, 10.7-12.2 s and 19.95-20.15 s:** Planets away from the middle of the frame look egg-shaped. Venus is about 124 by 110 px at 11.7 s, tilted, for its whole titled shot. Neptune becomes a large flat blue oval as it leaves at top right (20.0-20.1 s). It is correct for a flat wide-angle lens, but viewers know planets are round and it reads as a mistake. Neptune at that size also has almost no shading or cloud detail. *Fix:* In planets-body.js, draw each body round its own centre. Take the pixel's offset from the body's centre in the image plane, then build the ray as normalize(centreDir + right2*offset.x + up2*offset.y), where right2 and up2 are the camera axes turned so that forward points at the body. The size stays R/dist*focal, which is what onScreen() already uses. Apply it to Venus, Mars and the giants, with the same ray for Saturn's rings. For Neptune, add a few thin white cloud streaks and stronger darkening on the side away from the Sun once its radius passes about 60 px.
- **minor, 20.95-22.4 s:** Charon looks like a toy beside the detailed Pluto. It is a smooth pale grey ball with one thin wiggly dark line drawn across it, like a cracked egg, and a pink smear at the top. No craters can be seen even at 32 px radius (21.5 s). It also fades in as a half-transparent disc at 21.0-21.3 s, exactly where the half-drawn PLUTO leader line is heading, so for a moment the line seems to point at Charon. *Fix:* In planets-body.js (Charon branch): replace the single exp() rift with a broken belt of 3 or 4 short canyons of varying width, shaded as relief (one lit wall, one shadowed) instead of a dark line. Raise the crater relief about 1.5 to 2 times and widen the tone range. Make the polar cap a darker, larger, soft-edged red-brown. In planets.js, let Charon grow in from a dot at full opacity rather than fade, or start its fade at about 20.6 s so it is solid before the leader draws.
- **minor, 8.0-10.0 s and 93.45-93.6 s:** Not fixed from last round: the Moon is named in the title but is only about 14 px wide and nothing points to it, so on a phone it will be missed or taken for a star. When it moves it also turns into odd shapes: a comma with a spike at 9.6 s (1121,574) and a small dart at 93.5 s (1153,624). *Fix:* Use the 'moon' label that earth.js already exports for a thin quiet ring of about 16 px radius, or a second short leader from the title, from about 8.3 to 9.4 s (lead: strings.js and hud.js). For the shape, let uSmear drop to zero while the movement per frame is under about half the Moon's width, or use an even weight along the smear, so the crescent stays a crescent.
- **minor, 12.4-12.95 s:** The far-off belt points stream out from behind Vesta as short dotted lines: rows of about 8 tiny beads, one per blended moment, for example at (960,568), (878,590) and (785,485) at 12.6 s, and (240,1033) at 12.9 s. They look like dashed marks drawn on the sky, not drifting specks. *Fix:* In planets.js, the 'far' points are drawn sharp at every blended moment. Either draw them all at the mid-frame position (state(ctx.frame/60)) while they move more than about 3 px per frame, or stretch each point into a line covering its movement for one moment, as sky.js does for stars. Fading them in only from about 13.0 s would also hide it.
- **minor, 12.4-13.2 s and 15.0-16.3 s:** Vesta is good but has two leftovers. (a) As it arrives (12.6-12.9 s) it is almost evenly lit pale grey with little shadow and looks like a smooth pebble. The lit left third stays low in contrast later too. (b) At its largest (16.2 s) the upper left, about (380-520,300-420), shows a crosshatch of straight lines at right angles, like woven cloth, and a few single white pixels sit on the lit face near (770,560) at 15 s. *Fix:* In planets-vesta.js: (a) darken the overall reflectance about 15% and add 10-20% light and dark patches at 30-80 km scale on the lit side. If the shot allows, swing the light a further 8-10 degrees during the arrival. (b) Find the source of the grid by switching the layers off one at a time. The groove or shape-map texels stretched at a slant are the likely cause, not proven. Then fade that layer by the angle to the viewer. Clamp the brightest slope so no single pixel exceeds about 1.3 times its neighbours.
- **minor, 22.5-22.9 s:** Pluto's day-night line is softer than last round, but near the top it is still a nearly straight vertical edge, at x about 775-800 and y 290-400 at 22.8 s. Brightness goes from 17 to about 60 of 255 in roughly 12 px, with a flat dark blue patch beside it. The smooth northern ground gives it nothing to break up on, so it looks like a mask edge. *Fix:* In planets-body.js, uKind 6: north of about 45 degrees, add gentle large-scale relief (vnoise(p*6) and vnoise(p*15) as slopes, about 0.05-0.08) so hills catch the light unevenly along the line. Shift the cut-off by noise too: smoothstep(-.10, .24, mu0 + .06*(vnoise(p*9.) - .5)). Break up the blue haze-lit patch with the same noise.
- **minor, 93.40-93.44 s:** The hand-over from star to globe is now smooth, with one small flaw for about two or three frames. The star's white core still shines through the middle of the tiny globe, so at 93.40-93.43 s it looks like a small eye: a pale ring with a bright dot in it. DEEP is at fault for the core lasting too long. The Earth side is fine. *Fix:* In deep.js line 72, end the core earlier: dot = e*(1 - smooth(93.30, 93.40, t)), and leave the wide glow as it is. Better still, tie it to the globe's size on screen, so the core is gone by the time the radius reaches about 6 px.
- **minor, 93.2-93.8 s:** Not this part's fault, but it sits behind the returning Earth: the sky is not black. It is a dim, mottled grey, up to 9 of 255 at the left (100,600) at 93.7 s, against 0.2 in the same kind of sky at 8.6 and 9.6 s on the way out. It looks like dirty film and weakens the globe's edge. SKY is the likely source. *Fix:* In sky.js, find what lifts the background on the way home (probably the Milky Way map drawn blurred with its grain) and fade it to the outbound level between about 93.0 and 93.4 s. Aim for an average under 2 of 255 beside the globe.

## Stars, Kuiper belt, heliopause, Oort cloud, Alpha Centauri

Scores so far: 5, 6, 6, 7, 7, then **8 (sixth check, PASSED, 2026-12-22)**

**Good:** PASS: 8, with no blocking or major defects. I rendered this myself: 36 required stills at 1080p, 16 extra stills, four motion sheets, a 37-frame flicker test and a sky+deep-only version of the dive.

BEST MOMENTS
- The heliopause at 32.5-34 s, and seen whole at 37-38.5 s, is one soft stretched shell. The Sun and Kuiper ring sit tiny inside it, against real Milky Way dust. It is not a bubble.
- Alpha Centauri at 48.6-50 s is close to the reference standard.
- The Kuiper belt at 26-29 s is a wide, thin ring with gaps, haze and hairline orbits.
- The quiet 39.5 s frame feels truly vast. Orion, the Hyades and the Pleiades are recognisable, and all titles read well.

TOOLS
- check-path passes: 119.78 AU at 34 s, 4.344 ly at 49 s.
- check-text passes: 19 callouts and the title card.
- check-pointer passes: never below 87% of the arc's peak.

EARLIER DEFECTS, checked on new pictures

FIXED
- The HELIOPAUSE ring (last round's major). Measured in display-free renders every 0.1 s from 33.8 to 35.4 s, the light under the ring is 87-100% of the brightest spot on its line. At 34.1-34.6 s it is 99-100%; last round it fell to 7%.
- The wall fading after the crossing. Its peak is now 98 at 34.0 s, 80 at 34.6 s and 80 at 35.0 s; it used to drop to 55 by 34.8 s.
- The Sun stretched into a bar at 36.9 s: now round.
- Proxima and the pair as smudges at 48.3 and 50.8 s: now sharp points.
- The Large Magellanic Cloud outshining the Sun: now about 22 against 173-245.
- The flat grey wash at 41.4-43.5 s.
- No flicker at the crossing: average brightness changes smoothly over 37 consecutive frames.

MOSTLY FIXED
- Oort brightness pulsing: 20.7, 16.3, 21.7, against 23, 18, 32, 18.5 before.
- The turn with no subject: about 0.65 s, was 0.95 s.
- The 30.6 s dip: average 8.6, was 7.4.
- Kuiper graininess.

ONLY IMPROVED
- The wall looking like a planet's horizon at 35.3-36.3 s.
- Lumpy star trails at 51.3-52.4 s.
- Kuiper specks drawn as dashes.

**Problems at the last check:**

- **minor, 35.3-36.3 s:** The strongest remaining weakness. For about a second the wall lies almost level across the frame: a layered blue-grey band with solid black beneath and faint wisps above. As a still (35.4, 35.8, 36.0 s) it looks like the airglow over the dark Earth from orbit. The outer edge is softer than last round (its fall-off grew from 72 to 108 px at 35.4 s and from 56 to 80 px at 36.0 s, mid-frame), but softness was not the main cue; the level band over black is. It stays minor because the camera has followed this same titled wall without a cut, stars show on the dark side, and by 36.6 s it curves up round the Sun. At 34.2-34.6 s the still-crisp edge (28-44 px) also hints at a planet's limb. *Fix:* In src/stops/deep.js, roll the camera through this stretch so the band crosses at 25-35 degrees instead of 2-10. Rotate the `up` vector returned by `outward.look` about the view direction, with a smooth bump from about 34.6 to 36.8 s, then rerun check-path and check-pointer. In src/zones/deep.js, start `feather` at about 34.0 s instead of 34.7. Optionally fade the thin inner layers (l1, l2 in src/zones/deep-helio.js) between 35 and 36.3 s, since the parallel stripes add to the atmosphere look.
- **minor, 30.4-31.3 s:** The handover from the Kuiper belt to the wall still has no clear subject. At 30.6 s (average brightness 8.6, the low point before the crossing) the belt is leaving at the top. What remains is loose scraps of blue haze: an arc at upper left (250,330), a hook at (1080,850), a cloud at (1420,880) and nested strands at lower left. They circle an empty black middle. It reads as stray nebula wisps, not ONE curved wall. By 31.7 s it is a single band and good. *Fix:* In src/zones/deep.js, delay the far side of the wall and let the near-left arc lead. For example, pass a factor to the shader in src/zones/deep-helio.js that dims wall light farther than about 150 AU along the line of sight until about 31.8 s, and raise the near arc by about 40% from 30.3 s. Lower the contrast of `m` and `a` in `tex` until 31.5 s so the arc looks continuous. Holding the belt in frame about 0.2 s longer (start of `wall()` in src/stops/deep.js) would also cover the gap.
- **minor, 48.8-49.9 s:** The ALPHA CENTAURI leader ends in a dot on empty dark sky. At 49.0 s the dot is at (677,486), about 195 px from the nearer star and 295 px from the brighter one. The sky beside it measures 9 of 255, against 38-55 between the stars. The code stops the line outside an invisible circle round the pair, but the viewer sees a pointer at nothing during the title's main shot. By 50.0 s the pair has closed up and the dot sits in its glow, which is fine. *Fix:* In src/zones/deep.js, change the `labelPx('alphacen', ...)` call. Either aim at star A itself with a radius just outside its glare (about 60-70 px), or cap the group radius at about 26 + 0.25 x the separation and centre it on A, so the dot always lands in visible glow. Aim for at least 30 of 255 under the dot from 48.7 to 50.2 s, and add this to tools/check-pointer.mjs.
- **minor, 43.5-46 s:** The Oort cloud still looks partly like a star cluster. Hundreds of crisp white specks of similar size gather in a clump up and left of the Sun (about 800-1000, 380-620 at 44.5-45.5 s), with an obvious thin patch beside it. They are as sharp as the real background stars, so the eye reads an open cluster round the Sun, not a predicted haze of dark, icy bodies. The haze itself is good and the ring sits on it (33-39 of 255, against 0-2 for open sky). *Fix:* In src/zones/deep-oort.js, cut the outer specks from 9000 to about 5000 and steepen the brightness spread (power -0.92 to about -1.1 with a lower base), so only a few dozen stand out. Weaken the clumping test (0.12 + 0.88*c*c to about 0.45 + 0.55*c*c) so no single clump forms beside the Sun. Raise `sigma` slightly (0.9 to about 1.2) and lower the peak so the specks look softer and dimmer than stars.
- **minor, 47.25-47.9 s:** There is still about 0.65 s in the turn to Alpha Centauri with no subject (was 0.95 s). The Oort haze has left at the top right and the pair only sweeps in at the lower left at about 47.93 s. Average brightness is 7.5-8 of 255. The brighter Milky Way band and Orion now help. The bright stars are 10-14 px pills, better than the 18-22 px of last round. *Fix:* In src/stops/deep.js, start `toPair` at about 47.45 s instead of 47.6, or shift the 48 s `mark` left so the pair enters the frame by about 47.7 s. In src/zones/deep.js, start `show` at about 47.5 s to match. Alternatively, keep the cloud's `gone` haze in the top right corner about 0.2 s longer by slowing the first part of `turning`.
- **minor, 51.3-52.4 s:** The longest star trails are now clean straight lines, but medium ones (about 15-30 px) are still beaded or wavy when enlarged. The clearest is the yellow one at about (1209,338) at 51.8 s, which looks like a twisted cord. Others are at about (900,243) at 51.5 s and (1040,920) at 52.3 s. At normal size it shows as slight roughness. *Fix:* In the star vertex shader in src/zones/sky.js, the per-moment jitter is only removed when the segment of ONE moment is 1-4 px long. A 25 px trail over 8 moments is about 3 px per moment, so it is still partly jittered sideways. Base the test on the whole frame's trail instead: smoothstep(3.0, 9.0, len * part.y / S).
- **minor, 30.0-30.6 s and 36.7-37.2 s:** When the camera turns, the Kuiper specks still become parallel dashes about 8-10 px long: slanted at 30.3 s, upright at 36.9 s where the ring round the Sun looks like falling rain. The belt is clean in the slow part (26-29 s), and the salt-and-pepper look there is much reduced. *Fix:* In src/zones/deep-kuiper.js, draw the specks at their mid-frame position whenever the turn is faster than about 25 degrees per second, as the Sun and Alpha Centauri already are, or lower `trail` from 5 to 2.5 px. Also fade speck brightness by up to half with on-screen speed so the haze carries the ring during turns.
- **minor, 92.2-93.2 s:** This part's own share of the dive home (rendered with only sky and deep) is clean but thin. The Sun is centred, round and grows well, but the field is near black, with a few dozen short orange and blue dashes of about 7-15 px, all with the same hard, blunt ends. The Large Magellanic Cloud is no longer too bright, but it is still a faint grey smudge with ripple-like streaks at about (1720,250) at 92.2-92.4 s. *Fix:* Taper the dashes: draw each star with a slightly lower peak and larger sigma while `soften` is on, or halve the zoom-blur amount for the sky from 92.6 s. In src/zones/sky.js, lower the grain and lift inside the cloud (use only the coarse level of the map where `over` > 1) so the ripples disappear.
- **minor, 49.85-50.3 s:** As the camera pulls away, the cores of both Alpha Centauri stars stretch into small ovals. At 50.0 s the brighter one is roughly 18 by 12 px and the two lean in different directions, inside round halos. Proxima's core is slightly slanted too. It is brief and only visible on a close look. *Fix:* In src/zones/deep.js, `quick` only switches to mid-frame drawing after 50.3 s. Change the second test to about t > 49.6, before the pull-away starts, so the cores stay round throughout.
- **minor, 39.9-43.3 s:** A small brightness dip remains on the way out through the Oort cloud: average 20.7 at 40.1 s, 16.3 at 42.1 s, 21.7 at 43.3 s. The small blue glow round the Sun shrinks and dims just before the large haze builds up, so for a moment one cloud seems to be replaced by another. It is far gentler than last round and easy to miss. *Fix:* In src/zones/deep.js, raise `level` slightly at 41.5-42.4 s (about 1.7 to 2.0 at 42.1 s), or start the `away` curve at about 20000 AU instead of 26000, so the outer haze is already present as the inner glow shrinks. Aim to stay within 18-22 from 40 to 43.5 s.
- **minor, OTHER PARTS, not in the score: 91.9-92.25 s, 92.2-92.75 s, 93.4 s:** For the other builders. Galaxy: blue fog still fills the frame until about 92.25 s (average 70 at 91.9 s, 23 at 92.2 s). At 92.2-92.75 s a dense field of coloured dashes and striped little boxes surrounds the Sun and looks like confetti; it vanishes when only sky and deep are drawn. Earth: at 93.40 s the blue star turns into a small ring with a dark centre just as the globe takes over. Vesta's leader now lands on its lit side at 15 s, and Neptune no longer sits in the corner at 24.8 s, so both of those look fixed. *Fix:* Galaxy builder: finish the near stars and fog by about 92.2 s, or fade them with the number of pixels they cross per frame. Draw them as round points at the mid-frame position so sideways turning does not make boxes. Earth builder: overlap the blue star and the globe by 0.1 s more so the centre never goes dark.

## Pillars of Creation

Scores so far: 5, 7, 7, 7, then **8 (fifth check, PASSED narrowly, 2026-12-22)**

**Good:** PASS, narrowly. No blocking or major defects. Defects 1 and 2 are the borderline ones and are worth fixing first.

HOW I CHECKED
- I rendered about 65 full-size stills, opened nearly all of them one by one, and zoomed into the doubtful spots.
- I ran motion strips at 540p for 57-59.8, 68-71 and 79-86 s, and measured frame-to-frame change and star detail. I judged frame sequences, not real-time playback.
- `check-path.mjs` and `check-text.mjs` both pass. The only counter run-back the path check reports is about 0.4% per frame at 90.98 s, outside this stop. During the departure the counter also dips about 1% (5,690 to 5,630 light years, 79-81.1 s) before it climbs.

WHAT WORKS
- Arrival, 56-61.5 s: a small teal, gold and rose nebula grows inside the Milky Way band. Its star cluster and the veils sliding past give real depth, and the pillars stand on a wide dust ridge.
- 60-67.5 s and 73.5-80.2 s hold up beside the reference photos: unmistakably the Hubble pillars, then the Webb pillars, with true parallax, glowing eroded rims and dark cores.
- Hubble to Webb is smooth. The thin gas clears, the cores stay rust and amber, and stars appear through it.
- The gas looks frozen: only light, parallax and slow drift.
- I found no pops, cuts, doubled or blinking pillars in the motion strips.
- Titles are readable and point at the right things.

EARLIER DEFECTS NOW FIXED
- Stars vanishing on the way out. Star detail never falls below 9.8 between 79.5 and 81.6 s; it used to drop to 0.3.
- The flesh-coloured webbed hand. The gaps between the pillars now stay clear.
- The glitter swarm at 57-58.3 s.
- The star dip on arrival at 58.7-59.7 s.
- The upper-left cloud at 77.5-79.7 s, which now changes to the Webb look with the rest.
- The hard red splatters at 82.15-82.75 s.
- SHAPED BY STARLIGHT colliding with the pillar head.
- Star-removal scratches.
- The vertical smear above the pillars, apart from a faint hint near 81.1 s.

EARLIER DEFECTS ONLY PARTLY FIXED
- The side view of the middle pillar (defect 1).
- The hand shape on departure (defect 2).
- Comb-like rims (defect 6).
- The cut notch at 61-64 s (defect 10).

HAND-OVER TO THE GALAXY
It works. By 82.6-83 s the nebula is a soft coral cloud on a spiral arm beside similar pink clouds, then it is lost among them. What remains is a quick lift from dark sky to grey-brown haze at 81.6-82.4 s. The haze itself is the galaxy side's fault; the short cross-fade is shared with the Pillars side.

**Problems at the last check:**

- **minor, 68.3-71.0 s (worst 69.3-70.7 s):** Borderline major. The middle pillar, the subject of the next shot, enters from the right soft and woolly, like brown felt beside the much crisper tall pillar. At 70.2 s the tip is a greenish smear with red lumps (x 1290-1510, y 520-640), the flank is streaked sideways, and the left edge is saw-toothed (x 1150-1250, y 590-780). Its light also switches: a bright white-gold rim at 67.4 s, none at 68.4-70.2 s, then back by about 71 s, although the stars lighting it have not moved. *Fix:* In VOLUME_FRAG the rim is switched off by viewing angle: rimK*(1-mid), halo*(1-0.80*mid), front*(1-0.7*oblique)*(1-0.8*mid). Put a floor under these (for example 1-0.45*mid) and drive the rim from dot(surface normal, LIGHT), so the lit side stays lit from every angle. Cut the blur: lodc adds max(2.6*wall, 0.7*mid) and 2.6*brow, so try about 1.2, and replace the lost detail with the world-space relief noise already used for edgeOn. Halve the brow offset for mid (40 to about 20), which is what crumples the tip. Also swing the 68.9 s camera key less to the left (x -0.75 to about -0.55) so the unphotographed flank is seen less.
- **minor, 80.6-81.05 s:** Borderline major. In the centre of the frame the pillars lose their glow, turn one flat brown and read as a small skeletal hand (80.8 s: x 850-1035, y 435-750). They then go see-through and vanish in about 0.3 s while still about 300 px tall, instead of shrinking away. On arrival they stay visible down to about 70 px. *Fix:* The gaps now stay clear, so the early fade is no longer needed. Change solid from 1-smooth(26,62,dist) to about 1-smooth(60,150,dist), so they go at about 81.2-81.7 s when small. Make dusk later and weaker (about 0.5*smooth(35,110,dist)) and keep the lit rim and dark core contrast instead of remapping everything to 'warm'. Dissolve the base into the nebula's dust ridge first, so what remains is tips on a ridge and not a wrist with fingers.
- **minor, 81.6-82.4 s:** Hand-over to the galaxy. In about 0.3 s the star detail nearly doubles and the deep, dark Milky Way band lifts to a flat grey-brown wash (mean brightness 43 to 56 between 81.57 and 81.9 s, then 76 by 82.4 s). It reads as a quick dissolve between two skies rather than one continuous pull-back. *Fix:* Shared fault. Pillars side: widen cover = 1-smooth(81.15,82.1,t) to about 81.0-82.6 s and overlap the field-star fade (now 81.3-82.4 s) with the galaxy's own stars, so the total star light stays level. Galaxy side: lower the smooth disk haze and the faint-star level while the camera is close to the disk, and bring them up from about 82 to 83.5 s.
- **minor, 80.2-81.1 s:** A saturated cobalt-blue patch from the Webb backdrop stays around the pillars after the surrounding nebula has already returned to teal, gold and rose (80.8 s: x 950-1200, y 370-730). It looks like a piece of a different picture set into the middle. *Fix:* The infrared look of the nebula fades over 79.7-80.9 s, but the photo backdrop keeps its Webb colours because shared.webb stays at 1. Drive the backdrop's colour from the same infra value, or shift it toward teal and lower its saturation as infra falls. Otherwise fade it sooner: 1-smooth(12,40,dist) instead of (14,85).
- **minor, 79.6-81.4 s; also top right at 59.3-60.3 s:** The surrounding stars are hundreds of short dashes of nearly equal size and brightness, evenly spread, which reads as snow or confetti (80.0 s: whole right half; 80.8 s: left edge x 0-450; 59.5 s: x 1200-1900, y 0-500). Real star fields have a few bright stars, very many faint ones, and clumps and gaps. *Fix:* Steepen the brightness spread of fieldMat so most stars fall to barely visible, and lower its gain (the 3 to about 2). Let faint stars fade in brightness instead of being held at a minimum size, modulate density with large-scale noise and the dust map, and dim each star as its streak lengthens so the total light stays constant.
- **minor, 67.0-69.6 s and 71.0-74 s:** Lit edges still break into short parallel hairs, like a comb or fur. Clearest on the middle pillar's bright left edge at 67.4 s (x 1210-1310, y 590-700), the tall pillar's top left at 69 s (x 440-560, y 330-390), and the middle pillar at 71.5 s (x 640-760, y 530-690) and 73.5 s (x 580-680, y 510-680). Softer than before, but a close look catches it. *Fix:* In the er and halo terms, break up the shared direction. Raise the 'turn' range or its frequency (vn(p*2.6) to about p*6) so neighbouring strands diverge, vary strand length by 3-4 times with low-frequency noise, and leave some stretches of rim smooth. Fade the r2 fine term and the 'fil' filaments into the soft halo instead of ending them as separate spikes.
- **minor, 81.2-82.2 s; also 58.5-58.9 s:** The edge of the dark rift through the nebula is a row of small regular teeth, like torn paper, while the gas around it is soft (82.0 s: x 855-900, y 700-750; 81.2 s: x 480-660, y 540-650; 58.6 s: x 590-690, y 680-790). *Fix:* In the EAGLE / SKY_FRAG dust river, widen the smoothstep that cuts the edge and reduce the weight of its finest noise octave as the pixel footprint grows. Warp the edge with a lower-frequency noise so the bites differ in size, and let a thin veil of dust spill over the bright side.
- **minor, 58.1-59.0 s:** The first tiny pillars are much sharper and more contrasty than the soft nebula around them, so for about a second they look slightly pasted on (58.6 s: x 870-970, y 495-650). *Fix:* While flatK is active, mix 20-30% of the local nebula colour over them, soften the mask by about half a pixel level, and lift their blacks. Ease this off by about 59.2 s. Let a little dust from the ridge cross their feet.
- **minor, 70.0-71.3 s and 75.5 s:** The small spur on the tall pillar shows a cyan-white rimmed hoop with a hole through it, glassy and out of keeping with the gas (70.2 s: x 225-355, y 985-1080; 71.15 s: x 0-70, y 840-970; 75.5 s: x 635-710, y 645-700). *Fix:* Fill the hole in that spur's mask and geometry distance field, and cap halo plus front there so the rim is a soft edge and not a closed bright outline.
- **minor, 61.5-64 s:** What is left of the old scissor-cut notch at the lower left of the tall pillar: the edges are now frayed, but one smooth, even curve and a flat grey slab remain (64 s: x 640-680, y 780-880). Easy to miss at normal speed. *Fix:* Widen the existing 'fray' zone around ref (478,1215) by about 40%, add mid-size noise to its inner boundary so the curve breaks up, and give the slab colour variation and shading from the neighbouring gas.
- **minor, 540p previews only, not the final film:** Code slip in src/zones/pillars.js, prerender(): the B.lod.value = Math.max(0, ...) assignment sits behind a // comment on the same line, so it never runs and the value stays 0. By the formula it is 0 at 1080p anyway, so the final film is unaffected; small previews can look slightly harsher than the real thing. *Fix:* Move the B.lod.value assignment onto its own line, above or below the comment.

## Orion Arm, Milky Way and the start of the dive home

Scores so far: 6, 7, 7, then **8 (fourth check, PASSED, 2026-12-22)**

**Good:** VERDICT: 8, pass. No blocking or major defects found. check-path and check-text both pass.

THE THREE EARLIER MAJORS ARE FIXED, checked on full-size stills and enlargements.
- Comb/scan lines at the core, 82.7-83.8 s: gone. Natural brown dust threads at 83.0, 83.1, 83.4 and 83.7 s (checked at 8 blended moments, not at 16).
- Tilted coloured boxes on the left, 92.15-92.6 s: gone. Now thin radial streaks and small points.
- Near-black dust bands like drop shadows, 84-91 s: gone. Lanes are warm brown, patchy and broken.

EARLIER MINORS
- Fixed: ORION ARM ring now sits on the lit edge of the Rift; dark hollow at home at 91.8 s; blunt pink blocks at 91.6-91.75 s.
- Mostly fixed: airbrushed gaps between arms; flat pink knots (a few small ones remain).
- Only partly fixed: Eagle Nebula colour on the rise; salt of star dashes on the left at 81.0-81.6 s.

WHAT IS STRONG
- Orion flight (53-57 s) looks like a deep Milky Way photograph with real depth: dark rift, pink nebulae, clusters, steady brightness. It hands over well to the Eagle Nebula at 57-59 s.
- The rise opens without a pop, and the core with M31-like dust threads at 83-83.7 s is among the best pictures here.
- The hero shot has a black sky, rich arms and room for both titles. Projected into the same camera, its arms, bar angle and pink regions line up with NASA's map.
- The dive falls into a real star cloud, and the Sun takes over cleanly, centred, from about 92.2 s.

LEAD'S ITEMS, NOT SCORED
- YOU ARE HERE ring: now good, about 58 px, thick, easy to read.
- Empty turn at 51.4-52.5 s: still there. 52.0 s is almost black except the lower left.

LIMITS OF THIS CHECK: flicker was judged by eye only, on 4 consecutive frames at 83 s and at 88 s, and looked steady. My numeric flicker test failed, so there is no measurement behind that.

**Problems at the last check:**

- **minor, 84-91 s (measured at 88 s):** Galaxy side. The central bar is bronze-brown instead of warm gold, and its ends barely stand out, so it reads as a broad brown oval. At 8,000 light years, the lower-left end of the bar is 116/86/57 against 103/79/55 across it, about 1.1x contrast. NASA's map in the same camera gives 229/208/163 against 113/116/131, about 2x. The lower-left end is dark brown. The bar's angle and length are right, so it is still recognisable, but this is the hero shot and the weakest match to the map. *Fix:* In smoothLight() in galaxy-shaders.js, raise the bar term from 0.70 to about 1.1-1.2 and shift its colour from vec3(1.0,0.51,0.15) towards vec3(1.0,0.68,0.34). Soften exp(-vein*3.4) to about 2.0. Cut the warm old-star light off the bar axis inside about 10,000 ly by about 30%. Target: at least 1.5x contrast at 8,000 ly.
- **minor, 91.90-92.03 s:** Galaxy side. The light goes out too fast on the way home. Average frame brightness falls from 77/77/91 at 91.90 s to 35/35/47 at 91.97 s and 21/20/28 at 92.00 s, about 4x in 6 frames. The star cloud blinks out and the blue turns to neutral grey-black, so it feels like a cut to another scene. *Fix:* Overlap and lengthen the fades in galaxy.js: disk (now 91.94-92.26), gain (91.78-92.0), home (91.86-91.98) and the home clouds in galaxy-clouds.js (91.98-92.1). Spread them over about 91.8-92.3 s with staggered ends, and keep a faint blue floor until about 92.2 s.
- **minor, 84-91 s (88 s: x 480-640, y 390-560; also lower right edge):** Galaxy side. Blue wisps between the arms and at the outer rim look like curly hairs or slanted brush strokes, mostly leaning one way and very saturated. The outer disk also goes black too early: at 36-42k ly ours is 30/37/59 against NASA's 83/95/123, and at 42-50k ly 4/5/12 against 52/61/82. The wisps therefore float on black. *Fix:* In leaf(), sample the faint end of the young-light map 1-1.5 mip levels blurrier, lower its saturation, and cut its strength about 40% outside the arms. Add a smooth, dim old-star glow reaching about 50,000 ly by moving the rim smoothstep(33000,51000,r) outwards.
- **minor, 92.0-92.3 s:** Galaxy side. Dense radial streaks on neutral black give a short 'hyperspace' look. By calculation from the camera path, they spread from a point 60-70 px above the Sun (about 938,471 at 92.0 s and 951,479 at 92.23 s, with the Sun at 960,540), so the eye is pulled away from the target. *Fix:* Use fewer and fainter fall stars (k 2.4 to about 1.2) and start their fade at about 91.95 s. The offset comes from the camera path: the travel direction is not aimed at the Sun. Either have the lead aim it by 92.0 s, or fade streaks near the centre so the offset is not visible.
- **minor, 82.05-82.6 s:** Mostly the Pillars side. The Eagle Nebula still looks pasted on during the rise. At final quality (16 moments) it is a hot salmon-red patch, sharper, brighter and more saturated than anything nearby: about x 910-1130, y 660-850 at 82.2 s and x 980-1160, y 680-840 at 82.35 s. It is gone by 83.0 s. *Fix:* From about 81.9 s, blend the nebula's colour towards the galaxy's own pink knots, lower saturation about 35% and peak brightness about 30%, and soften fine detail as it shrinks. Let the galaxy's dust and stars pass in front of it.
- **minor, 81.0-81.7 s, left quarter (81.2 s: x 0-450):** Galaxy side. Partly fixed only. The left side is still a dense, even sprinkle of small hard orange, blue and white dashes on near-black, like salt, not a star field with a few bright stars and many faint ones. *Fix:* Use a steeper brightness law for the near-star boxes, cut the counts in the loc(...2000...) and loc(...700...) boxes by about 40%, make the faint stars nearly colourless, and tie their density to the cloud light so they gather in clouds.
- **minor, 81.8-82.2 s:** Galaxy side. The whole sky fills with short dashes, like fine rain, which competes with the opening galaxy. In the 8-moment still at 81.8 s many faint stars on the left were bent hooks. At 16 moments (81.9 s) most are straight, with a few crossed or doubled ones left, so this depends on the final render quality. *Fix:* Render this part at 16 moments or more. Shorten shutter(t) further for 81.6-82.3 s, or draw each star once at the mid-frame view with one straight trail, as FALL_VERT does. Fade the faintest third of the stars while the camera turns fastest.
- **minor, 55.5 s (x 1690-1720, y 865-885) and 57 s (x 1815, y 754):** Galaxy side. A few bright near stars turn into beaded, slightly wavy white sticks as they pass. They are small, but they stand out in an otherwise photographic shot. *Fix:* In LOCAL_VERT, raise the trail cap maxLen from 6 px so the trails of neighbouring moments overlap, remove the sub-pixel jitter fully from trailed stars, and limit the peak brightness of the nearest stars.
- **minor, 84-91 s (88 s: x 1055 y 823, x 685 y 780, x 925 y 928):** Galaxy side. The main pink regions now have pale cores and soft edges, but several small isolated ones are still plain red spots. Single white dots are also spread too evenly between the arms, which looks computer-made. *Fix:* Give small knots the same pale core and soft falloff as the large ones, or fade out knots below about 6 px that have no blue light around them. Vary the density of single stars between the arms with low-frequency noise, and cut their number about 30%.
- **minor, 92.15-92.6 s, upper right (x 1600-1880, y 130-330):** A blurry grey smudge sits in the upper right during the hand-over to the Sun. It looks like a leftover of another layer. It is probably on the sky side, not the galaxy side, but I did not verify the source. *Fix:* Render 92.3 s with the sky zone off and then with the galaxy zone off to find the owner. Then sharpen it into recognisable Milky Way structure or fade it in later, after about 92.6 s.
