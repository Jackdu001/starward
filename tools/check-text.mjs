// Every word on screen must be in docs/facts.md, in both languages, and stay short.
import fs from 'node:fs'; import { TITLE_CARD, CALLOUTS, COUNTER } from '../src/core/strings.js';
const facts = fs.readFileSync(new URL('../docs/facts.md', import.meta.url), 'utf8'), bad = [], need = (s, w) => { if (s && !facts.includes(s)) bad.push(w + ': "' + s + '" is not in docs/facts.md'); };
for (const k of ['en', 'zh', 'place', 'line', 'ask']) need(TITLE_CARD[k], 'title card');
for (const c of CALLOUTS) { need(c.en, c.id); need(c.zh, c.id); need(c.line, c.id); if (!/[\u4e00-\u9fff]/.test(c.zh)) bad.push(c.id + ' has no Chinese title'); if (c.line && c.line.split(' ').length > 6) bad.push(c.id + ' line is too long'); if (c.t1 - c.t0 < 1.7) bad.push(c.id + ' is on screen too briefly'); }
for (const k of ['label', 'au', 'ly']) need(COUNTER[k], 'counter');
console.log(bad.length ? 'FAILED:\n' + bad.join('\n') : CALLOUTS.length + ' callouts and the title card match docs/facts.md'); process.exitCode = bad.length ? 1 : 0;
