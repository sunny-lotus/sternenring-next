// 推理の事件は解ける形になっている（2026-12-01）：どの手がかりも地図のどこかで手に入る、事件を開く所がある、問いごとに正しい答えがちょうど1つ、
// 決め手（requiredClues）・足りないときの言葉（missing の lack・have）はみな本当の手がかりを指す。シナリオ室の直しを入れたときに、解けない事件にならないよう見張る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const cases = J('data/mysteries.json').cases;
const setters = new Set();
const walk = (o) => {
  if (Array.isArray(o)) { o.forEach(walk); return; }
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) { if (k === 'flags' && v && typeof v === 'object' && !Array.isArray(v)) for (const [f, val] of Object.entries(v)) if (val === true) setters.add(f); walk(v); }
};
for (const f of readdirSync(new URL('../data/maps/', import.meta.url))) walk(J('data/maps/' + f));

test('推理の事件は、開けて、手がかりがみな手に入り、問いごとに正しい答えが1つ', () => {
  assert.ok(cases.length >= 2);
  const bad = [];
  for (const c of cases) {
    const ids = new Set(c.clues.map((x) => x.id));
    if (!setters.has(`mys.${c.id}.open`)) bad.push(`${c.id}：開く所が無い`);
    for (const x of c.clues) if (!setters.has(`mys.${c.id}.clue.${x.id}`)) bad.push(`${c.id}：手がかり ${x.id} が手に入らない`);
    c.questions.forEach((q, i) => { const n = q.options.filter((o) => o.ok).length; if (n !== 1) bad.push(`${c.id}：問い${i + 1}の正しい答えが ${n} 個`); });
    for (const r of c.requiredClues || []) if (!ids.has(r)) bad.push(`${c.id}：決め手 ${r} が手がかりに無い`);
    for (const m of c.missing || []) for (const r of [...(m.lack || []), ...(m.have || [])]) if (!ids.has(r)) bad.push(`${c.id}：missing の ${r} が手がかりに無い`);
  }
  assert.deepEqual(bad, []);
});
