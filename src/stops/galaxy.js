// Stop 11. Offsets in thousands of light years from the galaxy's centre: toward the centre from the Sun, sideways, up.
// The camera stands off the Sun's side of the disk, high enough that the whole galaxy sits in the frame.
import { LY, curve, mul } from '../core/math.js';
const k = [[80, -60, -12, 62], [86, -81.5, -4, 68], [89.3, -82, -0.6, 69], [91.5, -62, 14, 80]];
const c = [1, 2, 3].map(i => curve(k.map(v => [v[0], v[i]])));
export const galaxy = { anchor: 'gc', offset: t => mul([c[0](t), c[1](t), c[2](t)], 1000 * LY), look: () => ({ anchor: 'gc', offset: mul([-18, 0, 0], 1000 * LY), up: [1, 0, 0] }) };
