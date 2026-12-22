# Building a scale zone

Read this, then `docs/plan.md` (shot list), then `src/core/engine.js` and `src/core/space.js`.

## How it fits together
- `src/core/path.js` is the camera. `state(t)` gives position, direction, zoom and counter. Owned by the lead.
- `src/stops/*.js` hold the local camera drift at each stop. The zone's builder may tune its own stop file, then must run `node tools/check-path.mjs`.
- `src/zones/index.js` lists zones far to near, with the seconds each is active. All active zones draw into one shared high-range picture, one after another. Owned by the lead.
- Each zone is `src/zones/<name>.js` exporting `async create(engine)`, which loads what it needs and returns:
  `{ update?(ctx), prerender?(ctx), render(ctx), dispose() }`.

## The rules that keep it steady
1. **The camera is always at the origin.** Every step, ask `ctx.rel(anchor, offsetMetres)` for the camera-relative vector (metres, world axes), divide by your zone's unit, and set your group's position. Never build large world coordinates.
2. World axes are galactic. `space.js` has the bases: `CITY` (x east, y up, z south), `enu(e,n,u)`, `OUT`, `ECL_NORTH`, `EQ_NORTH`, `galactic(l,b)`, `equatorial(ra,dec)`, `ecliptic(lon,lat)`, and all `ANCHORS`.
3. **Everything is a function of `ctx.t`.** No clocks, no `Math.random()`. Use `rng(seed)` from `math.js`. The same frame must always give the same picture. `ctx.sub` and `ctx.jitter` differ between the blended moments of one frame, so use them to offset ray-march steps.
4. Draw with `ctx.draw(scene, near, far)` (in your unit), or call `ctx.camera(near, far)` yourself with the target `ctx.target`. Depth is cleared before each zone, colour is not. Restore the render target if you change it. For full-screen passes use `engine.pass(material, target)`.
5. **Output linear light**, not display colour. The engine adds glow, an AgX film curve, grain and vignette after. 1.0 is a well-lit white surface; lamps and stars go far above it (5 to 200) and bloom by themselves. Set `toneMapped: false`; textures holding colour need `SRGBColorSpace`.
6. **Fade, never pop.** Things must be invisible or matching when your zone starts and ends.
7. Point the callouts with `ctx.label(name, relVector, radiusMetres)` or `ctx.labelPx(name, x, y, r)` in 1920x1080 pixels. Names are in `src/core/strings.js` under `to`.
8. Budget: under about 1.5 GB of graphics memory per zone, and under about 80 ms per blended moment at 1080p. Textures at most 8192 px.
9. three.js r188, WebGL2. `three/addons/...` works. `WebGLRenderer` with `ShaderMaterial` or `RawShaderMaterial` (GLSL3).

## Files
- Raw downloads: `assets/raw/<group>/` (not committed). Browsers cannot read TIF. Convert what you need with a script `tools/prepare-<zone>.mjs` (Node plus the `ffmpeg` command, no other packages) into `assets/large/<zone>/` (not committed). Serve paths look like `/assets/raw/planets/8k_mars.jpg`.
- Only touch your own zone files, stop file and prepare script. If something shared needs changing, say so in your report. Do not install, download, commit or push anything.

## Looking at your work
`node tools/render.mjs --t 2,5.2 --h 1080 --sub 4 --fmt jpg --out out/<zone> --zones city,climb --sheet 2`
Then open the pictures and judge them honestly. Leave out `--zones` to see it with its neighbours. For motion: `--frames 240-420:2 --h 540 --sub 2 --mp4 out/<zone>/clip.mp4 --fps 30`, and look at a contact sheet of consecutive frames. One render uses the graphics card at a time; others queue.

## The bar
Documentary-real, like NASA, Hubble and Webb imagery and a good science film. One clear subject per shot, real depth from haze, light and fine detail at every size, believable light direction, dark space, nothing that looks like a default 3D scene, a glass bubble, a game or neon sci-fi. Check "Mistakes to avoid" in `docs/facts.md`.
