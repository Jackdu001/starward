// Shortens "Age of Wonder" (Scott Buckley, CC BY 4.0) to the 97 seconds of the film: the quiet opening, the track's own build-up,
// its big finale from the first crash on, and its real ending. The joins were found by comparing chords, sound and beat all over
// the track and lie on its beat to a few thousandths of a second (one beat is 0.731 s, eight bars are 23.39 s).
// Use: node tools/cut-music.mjs track.mp3 out.wav
import { spawnSync } from 'node:child_process';
const [, , src, dst] = process.argv, LEN = 97, START = 0.8, R = 48000;   // START: the film's second in which the track begins
// Each part: from, to (seconds in the track), and how long it melts into the next. The last join sits on a crash, which covers it.
const parts = [{ a: 0, b: 20.7, melt: 3 }, { a: 225.495, b: 247.4, melt: 0.6 }, { a: 270.795, b: 309.4, melt: 0.03 }, { a: 332.86, b: 349.8, melt: 0 }];
const HOLD = [[0, 0], [20, 0], [23.5, -4.5], [48, -4], [57.9, -3], [58.5, 0], [97, 0]];   // film second, dB: the build-up holds back until the crash
const run = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { maxBuffer: 1 << 29, input: input ?? '' }); if (r.status) throw Error(String(r.stderr)); return r.stdout; };
const raw = run(['-i', src, '-ac', '2', '-ar', String(R), '-f', 'f32le', 'pipe:1']), track = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
const out = new Float32Array(LEN * R * 2), hold = t => { for (let i = 1; i < HOLD.length; i++) if (t <= HOLD[i][0]) { const [a, x] = HOLD[i - 1], [b, y] = HOLD[i]; return 10 ** ((x + (y - x) * (t - a) / (b - a)) / 20); } return 1; };
let at = START; const film = []; parts.forEach((p, i) => { film.push(at); const pre = i ? parts[i - 1].melt / 2 : 0, post = p.melt / 2, len = p.b - p.a; for (let k = Math.round(-pre * R); k < (len + post) * R; k++) { const t = k / R, f = Math.round((at + t) * R); if (f < 0 || f >= LEN * R) continue; let g = 1; if (pre && t < pre) g = Math.sin(Math.PI / 2 * (t + pre) / (2 * pre)); if (post && t > len - post) g *= Math.cos(Math.PI / 2 * (t - len + post) / (2 * post)); const s = Math.round(p.a * R) + k; g *= hold(at + t); out[2 * f] += (track[2 * s] || 0) * g; out[2 * f + 1] += (track[2 * s + 1] || 0) * g; } at += len; });
let top = 0; for (let f = 0; f < LEN * R; f++) { const t = f / R, g = Math.min(1, Math.max(0, (t - START) / 0.4)) * Math.min(1, (LEN - t) / 0.9); for (const c of [0, 1]) { out[2 * f + c] *= g; top = Math.max(top, Math.abs(out[2 * f + c])); } }
const gain = 10 ** (-1.6 / 20) / top; for (let i = 0; i < out.length; i++) out[i] *= gain;
console.log('parts start in the film at', film.map(f => f.toFixed(2)).join(', '), `| last chord stops ${(film[3] + 346.73 - parts[3].a).toFixed(2)} s | turned down ${(20 * Math.log10(gain)).toFixed(1)} dB`);
run(['-y', '-f', 'f32le', '-ar', String(R), '-ac', '2', '-i', 'pipe:0', '-c:a', 'pcm_s24le', dst], Buffer.from(out.buffer)); console.log('written', dst);
