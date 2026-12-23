// Draws frames one by one in Chrome and saves them. Frame N is always N/60 seconds.
//   node tools/render.mjs --t 2,9.5,47        stills at these seconds
//   node tools/render.mjs --frames 0-5819     a run of frames (add :6 to take every 6th)
// Options: --h 540 (height), --sub 8 (moments blended per frame), --out dir, --fmt png|jpg, --zones city,climb,
//          --nohud, --resume (skip frames already saved), --sheet 3 (also make a contact sheet, 3 wide), --mp4 file.mp4 --fps 30
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(import.meta.dirname, '..'), arg = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) { const v = process.argv[i + 1]; arg[a.slice(2)] = v && !v.startsWith('--') ? (i++, v) : true; } }
const H = +(arg.h ?? 1080), W = Math.round(H * 16 / 9), sub = +(arg.sub ?? 8), fmt = arg.fmt ?? 'png', out = path.resolve(ROOT, arg.out ?? 'out/stills');
let list = []; if (arg.t) list = String(arg.t).split(',').map(t => Math.round(+t * 60)); else if (arg.frames) for (const p of String(arg.frames).split(',')) { const [r, s] = p.split(':'), [a, b] = r.split('-').map(Number); for (let n = a; n <= (b ?? a); n += +(s ?? 1)) list.push(n); } else throw Error('give --t or --frames');
const file = n => `f${String(n).padStart(5, '0')}.${fmt}`; fs.mkdirSync(out, { recursive: true }); const all = list.slice(); if (arg.resume) list = list.filter(n => !(fs.existsSync(path.join(out, file(n))) && fs.statSync(path.join(out, file(n))).size > 1000));
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf', glb: 'model/gltf-binary', wasm: 'application/wasm' };
const server = http.createServer((q, s) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST' && /^\/save\/f\d{5}\.(png|jpg)$/.test(p)) { const c = []; q.on('data', d => c.push(d)).on('end', () => { const f = path.join(out, path.basename(p)); fs.writeFileSync(f + '.part', Buffer.concat(c)); fs.renameSync(f + '.part', f); s.end('ok'); }); return; }
  const f = path.join(ROOT, p); if (q.method !== 'GET' || !/^\/(src|assets|node_modules)\//.test(p) || !f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(p === '/favicon.ico' ? 204 : 404).end(); return; }
  s.writeHead(200, { 'content-type': MIME[f.split('.').pop().toLowerCase()] ?? 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
// Only one render uses the graphics card at a time; others wait their turn.
const LOCK = path.join(os.tmpdir(), 'starward-gpu.lock'), alive = p => { try { process.kill(p, 0); return true; } catch { return false; } }; let told = false;
for (;;) { try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch { let p = 0; try { p = +fs.readFileSync(LOCK, 'utf8'); } catch { } if (p && !alive(p)) { fs.rmSync(LOCK, { force: true }); continue; } if (!told) { console.log('waiting for the graphics card'); told = true; } await new Promise(r => setTimeout(r, 400)); } }
const unlock = () => { try { if (+fs.readFileSync(LOCK, 'utf8') === process.pid) fs.rmSync(LOCK); } catch { } }; process.on('exit', unlock); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => p && fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--no-first-run', '--js-flags=--max-old-space-size=8192'] });
let bad = 0; try {
  const page = await browser.newPage(); page.on('console', m => { const t = m.text(); if (['error', 'warn'].includes(m.type()) || t.startsWith('[')) console.log(`${m.type()}: ${t.slice(0, 1500)}`); }); page.on('pageerror', e => console.log('page error: ' + e.message));
  await page.goto(base + '/src/index.html'); await page.waitForFunction('window.starward', { timeout: 30000 });
  const gpu = await page.evaluate(o => starward.init(o), { width: W, height: H, only: typeof arg.zones === 'string' ? arg.zones.split(',') : null }); console.log('graphics:', gpu); if (!/NVIDIA/.test(gpu)) throw Error('not running on the NVIDIA card');
  const t0 = Date.now(); let i = 0; for (const n of list) { const r = await page.evaluate((n, o) => starward.frame(n, o), n, { name: file(n), type: fmt === 'png' ? 'image/png' : 'image/jpeg', sub, hud: !arg.nohud }); i++; if (list.length <= 40 || i % 60 === 0) console.log(`${(n / 60).toFixed(2)}s  ${r.ms} ms  ${r.au.toPrecision(5)} AU  [${i}/${list.length}, ${((Date.now() - t0) / i / 1000).toFixed(2)} s each]`); }
} catch (e) { bad = 1; console.log('FAILED:', e.message); } finally { await browser.close(); server.close(); unlock(); }
if (!bad && (arg.sheet || arg.mp4)) {
  const txt = path.join(out, 'list.txt'); fs.writeFileSync(txt, all.map(n => `file '${file(n)}'\nduration 1`).join('\n'));
  if (arg.sheet) { const c = +arg.sheet || 3; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', txt, '-vf', `scale=${Math.floor(1920 / c)}:-2,tile=${c}x${Math.ceil(all.length / c)}:padding=4`, '-frames:v', '1', '-q:v', '3', path.join(out, 'sheet.jpg')]); console.log('sheet:', path.join(out, 'sheet.jpg')); }
  if (arg.mp4) { const fps = +(arg.fps ?? 60); fs.writeFileSync(txt, all.map(n => `file '${file(n)}'\nduration ${1 / fps}`).join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', txt, '-r', String(fps), '-frames:v', String(all.length), '-c:v', 'libx264', '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(ROOT, arg.mp4)]); console.log('video:', arg.mp4); }
}
process.exit(bad);
