// node src/zones/planets-check.js   Tests the staged arrivals: each body only ever grows on screen, evenly, and nothing jumps.
import { state, rel } from '../core/path.js';
import { arrive, onScreen, venusPlace, MARS_IN, VENUS_IN, VESTA_IN, PLUTO_IN } from './planets-stage.js';
const venus = venusPlace(); let failed = 0;
// name, keys, radius, where it is, from and to (s), the greatest allowed change in growth and in speed (px) from one frame to the next
const LIST = [['Mars', MARS_IN, 3390e3, s => rel(s, 'mars'), 9.7, 11.25, 0.006, 1.6], ['Venus', VENUS_IN, 6052e3, s => rel(s, 'mars', venus), 9.7, 11.25, 0.006, 2.5],
  ['Vesta', VESTA_IN, 262e3, s => rel(s, 'vesta'), 11.6, 16.2, 0.02, 3], ['Pluto', PLUTO_IN, 1188.3e3, s => rel(s, 'pluto'), 19.7, 22.6, 0.006, 1]];
for (const [name, { keys, join }, R, where, a, b, most, push] of LIST) {
  const move = arrive(keys, ...join); let last = null, rate = null, step = null, bad = 0, jump = [0, 0], jerk = [0, 0], top = [0, 0];
  for (let f = Math.round(a * 60); f <= Math.round(b * 60); f++) {
    const s = state(f / 60), p = onScreen(s, move(s, where(s), R).v, R);
    if (last) {
      if (p[2] < last[2]) { bad++; console.log(`${name} shrinks at ${(f / 60).toFixed(2)} s: ${last[2].toFixed(2)} -> ${p[2].toFixed(2)} px`); }
      const r = Math.log(p[2] / last[2]), v = [p[0] - last[0], p[1] - last[1]];
      if (r > top[0]) top = [r, f / 60];
      if (rate !== null && Math.abs(r - rate) > jump[0]) jump = [Math.abs(r - rate), f / 60];
      if (step) { const j = Math.hypot(v[0] - step[0], v[1] - step[1]); if (j > jerk[0]) jerk = [j, f / 60]; }
      rate = r; step = v;
    }
    last = p;
  }
  if (jump[0] > most) { bad++; console.log(name + ': its growth changes suddenly'); }
  if (jerk[0] > push) { bad++; console.log(name + ': it is pushed sideways suddenly'); }
  console.log(`${name}: ${last[2].toFixed(0)} px at ${b} s, grows at most ${(top[0] * 100).toFixed(1)}% a frame (${top[1].toFixed(2)} s); that rate changes by at most ${(jump[0] * 100).toFixed(2)}% (${jump[1].toFixed(2)} s), its speed by ${jerk[0].toFixed(1)} px (${jerk[1].toFixed(2)} s)`);
  failed += bad;
}
console.log(failed ? 'FAILED' : 'planets check passed'); process.exit(failed ? 1 : 0);
