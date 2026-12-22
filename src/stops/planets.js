// Stops 2 to 5: Mars and Venus, Vesta, Pluto. Offsets are metres from each body's centre.
import { KM, AU, smoother, curve, logCurve, add, mul, norm, cross, inBasis, rotate, DEG, sub } from '../core/math.js';
import { ANCHORS, ECL_NORTH, OUT } from '../core/space.js';
const frame = a => { const out = norm(sub(ANCHORS[a], ANCHORS.sun)), side = norm(cross(ECL_NORTH, out)); return [out, side, cross(out, side)]; };
const drift = (B, ks) => { const [x, y, z] = [1, 2, 3].map(i => curve(ks.map(k => [k[0], k[i]]))); return t => mul(inBasis(B, x(t), y(t), z(t)), KM); };
const M = frame('mars'), V = frame('vesta'), P = frame('pluto');
// Which side of each body the camera passes on, picked by a search for the gentlest turns.
const S = [-1, -1, 1];
// [time, away from Sun, sideways, north] in km. Negative first number = on the sunlit side.
export const mars = { anchor: 'mars', offset: drift(M, [[10.3, -9000, S[0] * 16000, 2500], [12.2, -6500, S[0] * 11500, 1500]]), look: () => ({ anchor: 'mars', offset: mul(inBasis(M, 0, S[0] * -4200, 300), KM), up: ECL_NORTH }) };
// Vesta: come in nearly along the line of travel (so the view barely has to swing), then drift round it toward the side.
const near = drift(V, [[12, -1750, S[1] * 720, 360], [13.4, -1500, S[1] * 850, 310], [15, -950, S[1] * 1080, 240], [16.4, -520, S[1] * 930, 150], [18.5, -420, S[1] * -250, -60]]);
export const vesta = { anchor: 'vesta', offset: near, look: t => ({ anchor: 'vesta', offset: mul(norm(cross(mul(near(t), -1), ECL_NORTH)), 190 * KM), up: ECL_NORTH }) };
// Pluto: in on the sunlit side, then a steady swing round to where it is lit from behind (about 100 degrees in 2 s).
const past = drift(P, [[20, -9500, S[2] * 5200, 1500], [21.5, -7400, S[2] * 4200, 900], [21.9, -6700, S[2] * 4550, 700], [22.4, -3950, S[2] * 6350, 400], [22.9, 250, S[2] * 7200, 100], [23.5, 4800, S[2] * 5500, -100], [25.5, 4800, S[2] * 5500, -100]]);
// Aim a little to the right of the globe, so it stays left of its title.
export const pluto = { anchor: 'pluto', offset: past, look: t => ({ anchor: 'pluto', offset: mul(norm(cross(mul(past(t), -1), ECL_NORTH)), 700 * KM), up: ECL_NORTH }) };
