# Starward

A code-built zoom from Earth to the Milky Way and back.

One unbroken 97-second camera move: up from the Shibuya Crossing in Tokyo at night, out through the solar system, past the heliopause and the Oort cloud, along our arm of the galaxy to the Pillars of Creation, back until the whole Milky Way fills the screen, then all the way home.

Every one of the 5,820 pictures is drawn by code in the browser (three.js, WebGL2), saved one at a time, and joined into a 1920x1080 film with 60 pictures per second. Nothing is recorded live, so it never stutters. The distances, sizes and star positions are real wherever real data exists; what is made up on purpose is listed in [docs/facts.md](docs/facts.md).

The film itself is not in this repository, only everything needed to make it.

## Make the film yourself

You need Node (made with version 26), Google Chrome, the `ffmpeg` command, a graphics card with 8 GB of memory (it was made on an RTX 4070 laptop) and about 25 GB of free disk space. The shell scripts run in Git Bash on Windows.

1. Get the code's two packages and the free pictures and data (about 600 MB):
   ```
   npm install
   npm run assets
   ```
2. Turn the downloads into what the film loads. Keep this order; the city comes before the climb:
   ```
   node tools/prepare-city.mjs
   node --max-old-space-size=14000 tools/prepare-climb.mjs
   node tools/prepare-planets.mjs
   node tools/prepare-sky.mjs
   node tools/prepare-pillars.mjs
   node tools/prepare-galaxy.mjs
   ```
3. Look at a few stills first, and run the checks:
   ```
   npm run stills
   npm run check
   ```
4. Draw all pictures at full quality into `out/final` (about 50 minutes on that laptop). You can stop and start it again; finished pictures are kept:
   ```
   bash tools/final.sh
   ```
5. Download the music, [Age of Wonder by Scott Buckley](https://www.scottbuckley.com.au/library/age-of-wonder/), as `assets/large/music/age-of-wonder.mp3`, shorten it to the film, and join everything into `out/starward.mp4`:
   ```
   mkdir -p out/music
   node tools/cut-music.mjs assets/large/music/age-of-wonder.mp3 out/music/age-of-wonder-97.wav
   bash tools/join.sh
   ```

## Where things are

- `src/core`: the camera path, the engine, the texts and the display
- `src/zones`: one file or more per scale, from the crossing to the galaxy
- `src/stops`: the camera at each stop
- `tools`: downloads, preparation, drawing, checks, music, joining
- `docs`: the plan, the facts with sources, notes from every check, how to build a zone

## Credits

Every picture, data set and the music, with licences: [CREDITS.md](CREDITS.md). The project's history: [PROGRESS.md](PROGRESS.md) and the [brief](PROJECT_BRIEF.md).
