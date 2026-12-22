// node src/zones/planets-check.js   Tests the staged moves: Vesta only ever grows on screen from 11.6 to 16.2 s, and nothing jumps.
import { state, rel } from '../core/path.js';
import { arrive, onScreen, VESTA_IN } from './planets-stage.js';
const R = 262e3, move = arrive(VESTA_IN.keys, ...VESTA_IN.join); let last = null, rate = null, bad = 0, jump = [0, 0];
for (let f = Math.round(11.6 * 60); f <= Math.round(16.2 * 60); f++) {
  const s = state(f / 60), p = onScreen(s, move(s, rel(s, 'vesta'), R).v, R);
  if (last) {
    if (p[2] < last[2]) { bad++; console.log(`Vesta shrinks at ${(f / 60).toFixed(2)} s: ${last[2].toFixed(2)} -> ${p[2].toFixed(2)} px`); }
    const r = Math.log(p[2] / last[2]); if (rate !== null && Math.abs(r - rate) > jump[0]) jump = [Math.abs(r - rate), f / 60]; rate = r;
  }
  last = p;
}
if (jump[0] > 0.02) { bad++; console.log('its growth changes suddenly'); }
console.log(`Vesta: ${last[2].toFixed(0)} px at 16.2 s, biggest change in growth ${(jump[0] * 100).toFixed(2)}% per frame at ${jump[1].toFixed(2)} s`); console.log(bad ? 'FAILED' : 'planets check passed'); process.exit(bad ? 1 : 0);
