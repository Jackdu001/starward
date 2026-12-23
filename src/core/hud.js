// The display: distance counter, callouts, title card, credit line. Drawn on a 2D canvas, always sharp.
import { clamp, smooth } from './math.js';
import { TITLE_CARD, CALLOUTS, COUNTER, CREDITS } from './strings.js';
const ORANGE = '#ffb067', BLUE = '#8fc7ec', WHITE = '#f6f3ee';
const EN = 'Jura', ZH = '"Noto Sans SC"', NUM = '"Share Tech Mono"';
/** Five meaningful digits, commas on big numbers, never more than nine decimals. */
export function format(v) {
  if (!(v > 0)) return '0.000000000';
  const d = clamp(4 - Math.floor(Math.log10(v)), 0, 9), [i, f] = v.toFixed(d).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : '');
}
const fade = (t, a, b, i = 0.4, o = 0.35) => smooth(a, a + i, t) * (1 - smooth(b - o, b, t));
export class Hud {
  constructor(w, h) { this.canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }); this.g = this.canvas.getContext('2d'); this.s = h / 1080; }
  static async fonts() {
    const f = '/assets/raw/fonts/';
    await Promise.all([[EN, 'Jura.ttf', '300 700'], ['Noto Sans SC', 'NotoSansSC.ttf', '100 900'], ['Share Tech Mono', 'ShareTechMono.ttf', '400']]
      .map(async ([n, u, w]) => document.fonts.add(await new FontFace(n, `url(${f}${u})`, { weight: w }).load())));
  }
  /** Text that may mix Latin and Chinese; returns its width. */
  text(str, x, y, px, { weight = 600, color = WHITE, alpha = 1, font = EN, space = 0, align = 'left', bold = 0, edge = 0 } = {}) {
    const g = this.g; g.font = `${weight} ${px}px ${font}, ${ZH}`; g.letterSpacing = `${space}px`; g.textAlign = align; g.fillStyle = color; g.globalAlpha = alpha;
    if (edge) { g.strokeStyle = 'rgb(4,7,14)'; g.lineWidth = edge; g.lineJoin = 'round'; g.globalAlpha = 0.6 * alpha; g.shadowColor = 'rgba(4,7,14,0.9)'; g.shadowBlur = px * 0.5 * this.s; g.strokeText(str, x, y); g.globalAlpha = alpha; }   // a dark rim, for words over something bright
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = px * 0.35 * this.s; g.fillText(str, x, y); g.shadowBlur = 0; if (bold) { g.strokeStyle = color; g.lineWidth = bold; g.lineJoin = 'round'; g.strokeText(str, x, y); } return g.measureText(str).width;
  }
  line(pts, color, alpha, width = 1.6) { const g = this.g; g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  reticle(x, y, a, grow) { const g = this.g; g.strokeStyle = ORANGE; g.globalAlpha = a; g.lineWidth = 1.8; const r = 15 + 14 * (1 - grow); for (const q of [0, 1, 2, 3]) { g.beginPath(); g.arc(x, y, r, q * Math.PI / 2 + 0.28, (q + 1) * Math.PI / 2 - 0.28); g.stroke(); } g.beginPath(); g.arc(x, y, 2, 0, 7); g.fillStyle = ORANGE; g.fill(); }
  /** The big ring for YOU ARE HERE: a dark edge under a thick bright stroke, so it reads on a phone over a bright spiral arm. */
  ring(x, y, a, grow) { const g = this.g, r = 27 + 22 * (1 - grow); for (const [w, c, k] of [[9, 'rgb(4,7,14)', 0.5], [3.8, ORANGE, 1]]) { g.strokeStyle = c; g.lineWidth = w; g.globalAlpha = k * a; for (const q of [0, 1, 2, 3]) { g.beginPath(); g.arc(x, y, r, q * Math.PI / 2 + 0.2, (q + 1) * Math.PI / 2 - 0.2); g.stroke(); } } g.globalAlpha = a; g.fillStyle = WHITE; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }
  frame(a) {                                              // four quiet corner marks
    const g = this.g, m = 38, l = 58, r = 20; g.lineWidth = 2;
    for (const [x, y, sx, sy, c] of [[m, m, 1, 1, ORANGE], [1920 - m, m, -1, 1, BLUE], [m, 1080 - m, 1, -1, BLUE], [1920 - m, 1080 - m, -1, -1, ORANGE]]) {
      g.strokeStyle = c; g.globalAlpha = 0.42 * a; g.beginPath(); g.moveTo(x + sx * l, y); g.lineTo(x + sx * r, y); g.quadraticCurveTo(x, y, x, y + sy * r); g.lineTo(x, y + sy * l * 0.6); g.stroke();
    }
  }
  counter(s, a) {
    const g = this.g, x = 84, y = 952;
    g.globalAlpha = 0.85 * a; g.fillStyle = ORANGE; g.beginPath(); g.roundRect(x - 20, y - 52, 5, 100, 2.5); g.fill();
    this.text(COUNTER.label, x, y - 34, 19, { color: ORANGE, alpha: 0.95 * a, space: 3.4, weight: 700 });
    let w = this.text(format(s.au), x, y + 8, 42, { font: NUM, weight: 400, alpha: a }); this.text(COUNTER.au, x + w + 14, y + 8, 24, { color: BLUE, alpha: a, weight: 700, space: 1.5 });
    w = this.text(format(s.ly), x, y + 44, 28, { font: NUM, weight: 400, alpha: 0.86 * a }); this.text(COUNTER.ly, x + w + 12, y + 44, 18, { color: BLUE, alpha: 0.9 * a, weight: 700, space: 1.5 });
  }
  /** Draws a whole title at full strength on its own sheet, then fades the sheet, so half-faded text never looks hollow. */
  group(alpha, draw) {
    if (alpha <= 0) return; const main = this.g, c = this.canvas, L = this.layer ??= Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }), g = L.getContext('2d');
    g.reset(); g.setTransform(this.s, 0, 0, this.s, 0, 0); this.g = g; try { draw(); } finally { this.g = main; }
    main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.globalAlpha = alpha; main.drawImage(L, 0, 0); main.restore();
  }
  callout(c, t, p, q) { this.group(fade(t, c.t0, c.t1) * (p?.[3] ?? 1), () => { this.calloutBody(c, t, p); if (q) this.second(c, t, q); }); }
  /** A quiet ring and a short line from the top of a title to a second, smaller body it names. */
  second(c, t, q) {
    const [x, y] = c.at, a = fade(t, c.also.t0, c.also.t1); if (a <= 0 || q[0] < 20 || q[0] > 1900 || q[1] < 20 || q[1] > 1060) return;
    const g = this.g, r = Math.max((q[2] ?? 0) + 9, 17), ex = x + c.also.x, ey = y - 10, d = Math.hypot(ex - q[0], ey - q[1]) || 1;
    g.strokeStyle = ORANGE; g.lineWidth = 1.8; g.globalAlpha = 0.85 * a; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke();
    if (d > r + 8) this.line([[q[0] + (ex - q[0]) / d * (r + 3), q[1] + (ey - q[1]) / d * (r + 3)], [ex, ey]], ORANGE, 0.75 * a);
  }
  calloutBody(c, t, p) {
    const a = 1, grow = smooth(c.t0, c.t0 + 0.55, t);
    if (c.tag) {
      if (!p) return; const right = p[0] < 1500, dx = right ? 1 : -1, B = c.big ? 1.3 : 1, r = (p[2] ?? 0) + (c.big ? 31 : 16), x0 = p[0] + dx * r * 0.71, y0 = p[1] - r * 0.71, x1 = x0 + dx * 34 * B, y1 = y0 - 34 * B, al = right ? 'left' : 'right';
      if (c.big) this.ring(p[0], p[1], a, grow); else if (!p[2]) this.reticle(p[0], p[1], 0.9 * a, grow);
      this.line([[x0, y0], [x1, y1], [x1 + dx * 26, y1]], ORANGE, (c.big ? 1 : 0.8) * a, c.big ? 3 : 1.6);
      const w = this.text(c.en, x1 + dx * 36, y1 + 11 * B, 34 * B, { alpha: a, weight: 700, space: 1.5, align: al, bold: 1.2 * B, edge: c.big ? 11 : 0 }); this.text(c.zh, x1 + dx * (36 + w + 12), y1 + 11 * B, 30 * B, { alpha: a, weight: 700, font: ZH, color: BLUE, align: al, edge: c.big ? 11 : 0 }); return;
    }
    const [x, y] = c.at, W = Math.max(this.measure(c.en, 700, 66, EN, 3), 300), left = c.side ? c.side === 'left' : p && p[0] < x + W / 2;   // side: keeps the line on one end when its target passes the middle of the title
    if (p) {
      const onScreen = p[0] > 20 && p[0] < 1900 && p[1] > 20 && p[1] < 1060, ex = left ? x - 26 : x + W + 18, ey = y + 34, kx = ex + (left ? -44 : 44);
      if (onScreen) {
        const ux = kx - p[0], uy = ey - p[1], d = Math.hypot(ux, uy) || 1, gap = Math.min((p[2] ?? 0) + 20, d * 0.8), sx = p[0] + ux / d * gap, sy = p[1] + uy / d * gap, k = grow;
        this.line([[sx, sy], [sx + (kx - sx) * k, sy + (ey - sy) * k]], ORANGE, 0.75 * a); if (k > 0.95) this.line([[kx, ey], [ex, ey]], ORANGE, 0.75 * a);
        if (!p[2]) this.reticle(p[0], p[1], 0.9 * a, grow); else { const g = this.g; g.fillStyle = ORANGE; g.globalAlpha = 0.9 * a; g.beginPath(); g.arc(sx, sy, 4, 0, 7); g.fill(); }
      }
    }
    const up = (1 - grow) * 10; this.text(c.en, x, y + 54 + up, 66, { alpha: a, weight: 700, space: 3, bold: 2.6 }); this.text(c.zh, x + 2, y + 118 + up, 50, { alpha: a, weight: 700, font: ZH, color: BLUE, space: 5 });
    if (c.line) this.text(c.line, x + 3, y + 164 + up, 29, { alpha: 0.94 * a, weight: 600, space: 0.6 });
  }
  measure(str, weight, px, font, space = 0) { const g = this.g; g.font = `${weight} ${px}px ${font}, ${ZH}`; g.letterSpacing = `${space}px`; return g.measureText(str).width; }
  titleCard(t) {
    const c = TITLE_CARD, x = 122, y = 330, f = d => fade(t, c.t0 + d, c.t1, 0.5, 0.45); if (t > c.t1) return;
    this.group(f(0), () => {
      const g = this.g, gr = g.createLinearGradient(0, 0, 1240, 0); gr.addColorStop(0, 'rgba(4,7,14,0.62)'); gr.addColorStop(0.55, 'rgba(4,7,14,0.34)'); gr.addColorStop(1, 'rgba(4,7,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1240, 1080);
      g.fillStyle = ORANGE; g.globalAlpha = 0.9; g.beginPath(); g.roundRect(x - 34, y - 78, 7, 214, 3.5); g.fill();
      this.text(c.en, x, y, 98, { weight: 700, space: 4, bold: 3.6 }); this.text(c.zh, x + 4, y + 102, 80, { weight: 700, font: ZH, color: BLUE, space: 8 });
    });
    this.group(f(0.25), () => this.text(c.place, x + 4, y + 182, 40, { weight: 700, space: 1 })); this.group(0.95 * f(0.4), () => this.text(c.line, x + 4, y + 236, 32, { weight: 600 })); this.group(f(1.0), () => this.text(c.ask, x + 4, y + 330, 44, { weight: 700, color: ORANGE, space: 0.5 }));
  }
  credits() {
    const g = this.g, n = CREDITS.lines.length, y = 1038 - (n - 1) * 36, gr = g.createLinearGradient(0, y - 110, 0, y - 10); gr.addColorStop(0, 'rgba(4,7,14,0)'); gr.addColorStop(1, 'rgba(4,7,14,0.72)'); g.fillStyle = gr; g.fillRect(0, y - 110, 1920, 1080 - y + 110);
    CREDITS.lines.forEach((l, i) => this.text(l, 1808, y + i * 36, 26, { weight: 700, align: 'right', space: 0.2 }));
  }
  /** labels: name -> [x, y, radius] in 1920x1080 pixels. */
  draw(s, labels) {
    const g = this.g, t = s.t; g.reset(); g.setTransform(this.s, 0, 0, this.s, 0, 0);
    if (t >= CREDITS.t0) this.group(fade(t, CREDITS.t0, CREDITS.t1, 0.3, 0.25), () => this.credits());   // under the counter, so its shade never dims the numbers
    if (t < TITLE_CARD.t1) this.titleCard(t); this.frame(1); this.counter(s, 1);
    for (const c of CALLOUTS) if (t >= c.t0 && t <= c.t1) this.callout(c, t, labels[c.to], c.also && labels[c.also.to]);
    g.globalAlpha = 1;
  }
}
