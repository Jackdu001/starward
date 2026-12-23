// Checks the camera path and the counter without drawing anything.
import { state, rel, FRAMES } from '../src/core/path.js';
import { ANCHORS } from '../src/core/space.js';
import { AU, LY, KM, len, sub, quatApply, dot, norm, DEG } from '../src/core/math.js';
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); };
const want = [[2, 0, 1e-9, 'Shibuya'], [9.5, 0.0001, 0.0006, 'Earth and Moon'], [11.25, 0.55, 0.7, 'Mars and Venus'], [15, 1.5, 1.7, 'Vesta'], [18, 2, 3, 'giants begin'], [19.8, 28, 31.5, 'Neptune'],
  [22.5, 38, 40.5, 'Pluto'], [28, 60, 75, 'Kuiper belt from outside'], [34, 117, 123, 'heliopause'], [46.4, 95000, 105000, 'Oort cloud'], [49, 4.3 * LY / AU, 4.39 * LY / AU, 'Alpha Centauri'],
  [54, 700 * LY / AU, 1500 * LY / AU, 'Orion Arm'], [70, 5680 * LY / AU, 5720 * LY / AU, 'Pillars'], [89, 80000 * LY / AU, 90000 * LY / AU, 'Milky Way'], [96.5, 0, 1e-9, 'home']];
for (const [t, a, b, n] of want) { const s = state(t); ok(s.au >= a && s.au <= b, `${n}: ${s.au} AU`); console.log(String(t).padStart(5), n.padEnd(26), s.au.toPrecision(6).padStart(12), 'AU', s.ly.toPrecision(4).padStart(11), 'ly'); }
ok(Math.abs(LY / AU - 63241) < 1, 'AU to light year');
// Smoothness, frame by frame: zoom step, turn speed, and change of turn speed.
let prev = state(0), prevTurn = 0, worst = { turn: [0, 0], jerk: [0, 0], back: [0, 0], zoom: [0, 0] };
for (let n = 1; n < FRAMES; n++) {
  const t = n / 60, s = state(t); ok([...s.off, ...s.q, s.D].every(Number.isFinite), `bad number at ${t}`);
  const f0 = quatApply(prev.q, [0, 0, -1]), f1 = quatApply(s.q, [0, 0, -1]), turn = Math.acos(Math.min(1, dot(f0, f1))) / DEG, jerk = Math.abs(turn - prevTurn);
  const z = Math.abs(Math.log(s.D / prev.D)); if (z > worst.zoom[0]) worst.zoom = [z, t];
  if (turn > worst.turn[0]) worst.turn = [turn, t]; if (n > 1 && jerk > worst.jerk[0]) worst.jerk = [jerk, t];
  if (t < 91 && s.D < prev.D * (1 - 1e-6) && (t > 0)) { const b = 1 - s.D / prev.D; if (b > worst.back[0]) worst.back = [b, t]; }
  prev = s; prevTurn = turn;
}
const slow = []; { let q0 = state(0).q; for (let n = 1; n < FRAMES; n++) { const q = state(n / 60).q, a = 2 * Math.acos(Math.min(1, Math.abs(q0.reduce((s, v, i) => s + v * q[i], 0)))) / DEG; if (a > 1.2) slow.push([n / 60, a]); q0 = q; } }
const runs = []; for (const [t, a] of slow) { const r = runs.at(-1); if (r && t - r[1] < 0.05) { r[1] = t; r[2] = Math.max(r[2], a); } else runs.push([t, t, a]); }
console.log('turns faster than 72 deg/s:', runs.map(r => `${r[0].toFixed(2)}-${r[1].toFixed(2)}s peak ${(r[2] * 60).toFixed(0)}`).join(' | ') || 'none');
ok(worst.turn[0] < 4, `camera whips ${worst.turn[0].toFixed(1)} deg in one frame at ${worst.turn[1].toFixed(2)} s`); ok(worst.jerk[0] < 0.6, `turn speed jumps at ${worst.jerk[1].toFixed(2)} s`); ok(worst.zoom[0] < Math.log(1.4), 'zoom too fast');
console.log('fastest zoom per frame x' + Math.exp(worst.zoom[0]).toFixed(2), 'at', worst.zoom[1].toFixed(2), 's');
console.log('fastest turn', worst.turn[0].toFixed(2), 'deg/frame at', worst.turn[1].toFixed(2), 's; sharpest change', worst.jerk[0].toFixed(3), 'at', worst.jerk[1].toFixed(2), 's');
console.log('counter runs backwards before 91 s by at most', (worst.back[0] * 100).toFixed(3), '% per frame at', worst.back[1].toFixed(2), 's');
// Nothing may slide across the picture, stop and slide back: whatever the camera leaves behind has to go out one way.
// Each entry: a place, and the seconds from when it starts to leave. It is followed until it is out of the frame.
const onFrame = (n, anchor) => { const s = state(n / 60), v = quatApply([-s.q[0], -s.q[1], -s.q[2], s.q[3]], rel(s, anchor)), F = 540 / Math.tan(s.fov / 2 * DEG); return v[2] < 0 ? [960 + v[0] / -v[2] * F, 540 - v[1] / -v[2] * F] : null; };
for (const [anchor, from, to, name] of [['sun', 46.2, 48, 'the Sun on the leap to Alpha Centauri']]) {
  let p = onFrame(Math.round(from * 60), anchor), v = null, slowest = [1, 0], n = Math.round(from * 60) + 1;
  for (; n < to * 60; n++) {
    const q = onFrame(n, anchor); if (!q || q[0] < 0 || q[0] > 1920 || q[1] < 0 || q[1] > 1080) break;
    const d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d);
    if (v && Math.hypot(...v) > 1) { const c = (d[0] * v[0] + d[1] * v[1]) / Math.max(1e-9, l * Math.hypot(...v)); ok(c > 0.9, `${name} changes direction at ${(n / 60).toFixed(2)} s`); const k = l / Math.hypot(...v); if (k < slowest[0]) slowest = [k, n / 60]; }
    p = q; v = d;
  }
  ok(slowest[0] > 0.8, `${name} nearly stops at ${slowest[1].toFixed(2)} s`); ok(n < to * 60, `${name} never leaves the frame`);
  console.log(name, 'goes out one way, gone at', (n / 60).toFixed(2), 's; biggest slowdown from one frame to the next', ((1 - slowest[0]) * 100).toFixed(0) + '%');
}
// The leap itself: speed and direction must change gently (it is the fastest flight between two stars, a kink there is a visible kick),
// and Alpha Centauri has to come in over the left edge and go straight to its place.
{ const step = n => { const p = rel(state(n / 60), 'sun'), q = rel(state((n + 1) / 60), 'sun'); return sub(p, q); }, all = []; for (let n = 46.4 * 60; n < 49 * 60; n++) all.push(step(Math.round(n)));
  const top = Math.max(...all.map(v => len(v))); let kick = [0, 0], come = 0, far = -1e9, back = 0; all.forEach((v, i) => { if (i) { const k = len(sub(v, all[i - 1])) / top; if (k > kick[0]) kick = [k, 46.4 + i / 60]; } });
  for (let n = 47.4 * 60; n < 49 * 60; n++) { const p = onFrame(Math.round(n), 'alphacen'); if (!p) continue; if (p[0] >= 0) { if (!come) { come = n / 60; ok(p[0] < 100, 'Alpha Centauri does not come in over the left edge'); } back = Math.max(back, far - p[0]); } far = Math.max(far, p[0]); }
  ok(kick[0] < 0.2, `the leap has a kink at ${kick[1].toFixed(2)} s`); ok(come > 0 && back < 2, 'Alpha Centauri turns back on its way in');
  console.log('the leap: sharpest change of speed or direction', (kick[0] * 100).toFixed(0) + '% of its top speed at', kick[1].toFixed(2), 's; Alpha Centauri comes in at', come.toFixed(2), 's'); }
// The icy specks of the leap (zones/sky.js) are to be seen from 47.36 to 47.95 s: until then they would stream the wrong way. While they
// are, those half a light year off must not swing round on the frame by more than 90 degrees, at five places on it.
{ let worst = [0, '']; for (const [X, Y] of [[960, 540], [300, 540], [1620, 540], [960, 900], [960, 180]]) { let was = null, low = 1e9, high = -1e9;
    for (let n = Math.round(47.36 * 60); n <= 47.95 * 60; n++) {
      const s = state(n / 60), e = state((n + 1) / 60), F = 540 / Math.tan(s.fov / 2 * DEG), d = quatApply(s.q, [(X - 960) / F, (540 - Y) / F, -1]), k = 0.5 * LY / len(d), o = rel(s, 'sun'), q = rel(e, 'sun');
      const v = quatApply([-e.q[0], -e.q[1], -e.q[2], e.q[3]], d.map((c, i) => c * k - o[i] + q[i])), dx = 960 + v[0] / -v[2] * F - X, dy = Y - (540 - v[1] / -v[2] * F); if (v[2] >= 0 || Math.hypot(dx, dy) < 25) continue;
      let g = Math.atan2(dy, dx) / DEG; if (was !== null) while (Math.abs(g - was) > 180) g += g < was ? 360 : -360; was = g; low = Math.min(low, g); high = Math.max(high, g); }
    if (high - low > worst[0]) worst = [high - low, X + ', ' + Y]; }
  ok(worst[0] < 90, 'the stream of the leap turns round on the frame'); console.log('the stream of the leap swings by at most', worst[0].toFixed(0), 'degrees, at', worst[1]); }
// Nothing may dart or twitch on the leap: from one frame to the next, the Sun may speed up by 15% at most as it leaves, and
// Alpha Centauri by 5% at most on its way in (it should only slow down).
for (const [anchor, from, to, least, most, name] of [['sun', 46.55, 47.45, 8, 1.15, 'the Sun'], ['alphacen', 47.78, 48.45, 1, 1.05, 'Alpha Centauri']]) {
  let was = null, pace = null, worst = [1, 0]; for (let n = Math.round(from * 60); n <= to * 60; n++) { const p = onFrame(n, anchor); if (!p) { was = pace = null; continue; } if (was) { const v = Math.hypot(p[0] - was[0], p[1] - was[1]); if (pace > least && v / pace > worst[0]) worst = [v / pace, n / 60]; pace = v; } was = p; }
  ok(worst[0] <= most, `${name} darts on the frame at ${worst[1].toFixed(2)} s`); console.log(`${name} on the leap speeds up by at most ${((worst[0] - 1) * 100).toFixed(0)}% from one frame to the next`); }
const a = state(0), b = state(96.99); ok(len(sub(a.off, b.off)) < 0.01 && Math.abs(a.fov - b.fov) < 1e-3 && Math.abs(Math.abs(a.q.reduce((s, v, i) => s + v * b.q[i], 0)) - 1) < 1e-6, 'the ending does not match the opening view');
const same = JSON.stringify(state(33.3)) === JSON.stringify(state(33.3)); ok(same, 'not repeatable');
console.log(fail.length ? 'FAILED:\n' + fail.join('\n') : 'path checks passed'); process.exitCode = fail.length ? 1 : 0;
