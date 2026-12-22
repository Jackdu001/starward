// Stops 2 to 5: Mars and Venus, Vesta, Pluto. Offsets are metres from each body's centre.
import { KM, AU, curve, logCurve, add, mul, norm, cross, inBasis, rotate, DEG, sub } from '../core/math.js';
import { ANCHORS, ECL_NORTH, OUT } from '../core/space.js';
const frame = a => { const out = norm(sub(ANCHORS[a], ANCHORS.sun)), side = norm(cross(ECL_NORTH, out)); return [out, side, cross(out, side)]; };
const drift = (B, ks) => { const [x, y, z] = [1, 2, 3].map(i => curve(ks.map(k => [k[0], k[i]]))); return t => mul(inBasis(B, x(t), y(t), z(t)), KM); };
const M = frame('mars'), V = frame('vesta'), P = frame('pluto');
// Which side of each body the camera passes on, picked by a search for the gentlest turns.
const S = [-1, -1, 1];
// [time, away from Sun, sideways, north] in km. Negative first number = on the sunlit side.
export const mars = { anchor: 'mars', offset: drift(M, [[10.3, -9000, S[0] * 16000, 2500], [12.2, -6500, S[0] * 11500, 1500]]), look: () => ({ anchor: 'mars', offset: mul(inBasis(M, 0, S[0] * -4200, 300), KM), up: ECL_NORTH }) };
export const vesta = { anchor: 'vesta', offset: drift(V, [[12, -1500, S[1] * 1500, 420], [15, -900, S[1] * 800, 150], [18.5, -620, S[1] * -250, -60]]), look: () => ({ anchor: 'vesta', offset: [0, 0, 0], up: ECL_NORTH }) };
export const pluto = { anchor: 'pluto', offset: drift(P, [[20, -9500, S[2] * 5200, 1500], [22.5, -5600, S[2] * 3300, 500], [25.5, -1200, S[2] * 6100, -900]]), look: () => ({ anchor: 'pluto', offset: mul(inBasis(P, 300, S[2] * -900, 0), KM), up: ECL_NORTH }) };
