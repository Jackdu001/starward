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
export const vesta = { anchor: 'vesta', offset: drift(V, [[12, -700, S[1] * 1900, 520], [15, -330, S[1] * 1250, 230], [18.5, -420, S[1] * -250, -60]]), look: () => ({ anchor: 'vesta', offset: mul(inBasis(V, 160, -40, 22), KM), up: ECL_NORTH }) };
export const pluto = { anchor: 'pluto', offset: drift(P, [[20, -9500, S[2] * 5200, 1500], [21.5, -7400, S[2] * 4200, 900], [22.2, -5200, S[2] * 5000, 500], [22.85, -600, S[2] * 6800, 100], [23.5, 6200, S[2] * 1800, -100], [25.5, 6200, S[2] * 1800, -100]]), look: t => ({ anchor: 'pluto', offset: mul(inBasis(P, 300, S[2] * -900, 0), KM * (1 - smoother(22.7, 23.5, t))), up: ECL_NORTH }) };
