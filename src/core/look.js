// Camera "film" settings over time: exposure, glow, grain. Owned by the lead.
import { curve } from './math.js';
export const exposure = curve([[0, 1], [97, 1]]), bloom = curve([[0, 0.07], [4, 0.07], [8, 0.05], [97, 0.05]]);
export const GRAIN = 0.012, VIGNETTE = 0.16, SHUTTER = 0.5;
