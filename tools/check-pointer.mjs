// The heliopause callout must point at the bright arc for as long as it is on screen, and glide, not jump.
// This tests the calculated arc (column() in deep-helio.js), not the drawn one: after changing the wall, also measure a rendered picture.
import { onArc } from '../src/zones/deep.js';
import { CALLOUTS } from '../src/core/strings.js';
const c = CALLOUTS.find(c => c.id === 'heliopause'), step = 2; let low = 9, lowT = 0, fast = 0, fastT = 0, prev;
for (let f = Math.ceil(c.t0 * 60); f <= c.t1 * 60; f += step) {
  const t = f / 60, { p, share } = onArc(t);
  if (share < low) { low = share; lowT = t; }
  if (prev) { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]) / step; if (d > fast) { fast = d; fastT = t; } }
  prev = p;
}
console.log(`heliopause pointer: never on less than ${(low * 100).toFixed(0)}% of the arc's peak (${lowT.toFixed(2)} s), moves at most ${fast.toFixed(1)} px per frame (${fastT.toFixed(2)} s)`);
if (low < 0.8 || fast > 12) { console.error('pointer check FAILED'); process.exit(1); }
console.log('pointer check passed');
