// Stops 5 to 9: pulling away from the Sun through the Kuiper belt, heliopause and Oort cloud, then Alpha Centauri.
import { AU, logCurve, smoother, slerpDir, mul, curve, inBasis, norm, cross, sub } from '../core/math.js';
import { ANCHORS, ecliptic, EARTH_LON, galactic, ECL_NORTH } from '../core/space.js';
const toAC = norm(sub(ANCHORS.alphacen, ANCHORS.sun)), toPluto = ecliptic(EARTH_LON + 2, -8);
const r = logCurve([[23, 40.2 * AU], [25.4, 47 * AU], [28, 66 * AU], [30, 82 * AU], [32.2, 106 * AU], [34, 120 * AU], [35.6, 136 * AU], [38, 320 * AU], [44, 55000 * AU], [47.4, 97000 * AU], [48.4, 101000 * AU], [50, 104000 * AU]]);
export const outward = {
  anchor: 'sun', offset: t => mul(slerpDir(toPluto, toAC, smoother(23.6, 35, t)), r(t)),
  look: () => ({ anchor: 'sun', offset: [0, 0, 0], up: ECL_NORTH }),
};
// Offsets from the A-B pair in AU: along the line from the Sun, sideways, up.
const side = norm(cross(ECL_NORTH, toAC)), B = [toAC, side, cross(toAC, side)];
const f = [[48, 62, -12, 5], [50.2, 44, 9, 3]], c = [1, 2, 3].map(i => curve(f.map(k => [k[0], k[i]])));
export const alphacen = { anchor: 'alphacen', offset: t => mul(inBasis(B, c[0](t), c[1](t), c[2](t)), AU), look: () => ({ anchor: 'alphacen', offset: [0, 0, 0], up: ECL_NORTH }) };
