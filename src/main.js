import { Engine } from './core/engine.js';
import { Hud } from './core/hud.js';
let engine;
window.starward = {
  async init(o) { await Hud.fonts(); engine = new Engine(o); document.body.append(engine.canvas); return engine.gpu; },
  /** Draws one frame and hands the picture to the local save server. */
  async frame(n, { name, type = 'image/png', quality = 0.95, ...o }) {
    const a = performance.now(), s = await engine.render(n, o), blob = await new Promise(r => engine.canvas.toBlob(r, type, quality)), b = performance.now();
    const res = await fetch('/save/' + name, { method: 'POST', body: blob }); if (!res.ok) throw Error('could not save ' + name);
    const gl = engine.renderer.getContext(), err = gl.getError(); if (err) throw Error('graphics error ' + err + (gl.isContextLost() ? ' (context lost)' : ''));
    return { ms: Math.round(b - a), au: s.au, ly: s.ly, labels: engine.labels };
  },
};
