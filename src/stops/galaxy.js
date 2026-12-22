// Stop 11. Offsets in thousands of light years from the galaxy's centre: toward the centre from the Sun, sideways, up.
import { LY, curve, mul } from '../core/math.js';
const k = [[80, -48, -10, 60], [86, -52, -5, 73], [91.5, -55, 0, 80]], c = [1, 2, 3].map(i => curve(k.map(v => [v[0], v[i]])));
export const galaxy = { anchor: 'gc', offset: t => mul([c[0](t), c[1](t), c[2](t)], 1000 * LY), look: () => ({ anchor: 'gc', offset: mul([-2, 0, 0], 1000 * LY), up: [1, 0, 0] }) };
