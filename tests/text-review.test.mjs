// シナリオ室の「ゲームの文の確認」（2026-12-01 サニー「会話などのテキストを1回起こして、chatgptに変なところがないか確認してもらってシナリオ室に」）：
// 直しの表（tools/text-review-v01.json）の文が、ゲームのデータに入ったままになっている（生成し直しても戻らない）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const RV = J('tools/text-review-v01.json').patches;
const SKIP = new Set(['TXT-009']); /* 盆を本から外したあとの文に合わせて、言い方だけ取り入れた（tools/apply-ch1-v02.py） */

test('文の直し：表の新しい文が、データの同じ場所に入っている', () => {
  const docs = {}; let n = 0;
  for (const p of RV) {
    if (!p.jsonPointer || SKIP.has(p.id)) continue;
    const doc = docs[p.file] || (docs[p.file] = J(p.file));
    if (p.file === 'data/dialogue.json' && doc.lines?.[p.jsonPointer.split('/')[2]]?.v07) continue; /* 台本 v07 で入れかえた会話（2026-12-06） */
    if (p.file === 'data/quests.json' && /v07/.test(p.jsonPointer.split('/').filter(Boolean).slice(0, -1).reduce((o, k) => (Array.isArray(o) ? o[Number(k)] : o[k]), doc)?.goalNote || '')) continue; /* 台本 v07 で書きかえた手記（2026-12-06） */
    if (p.file === 'data/books.json' && doc.books?.[Number(p.jsonPointer.split('/')[2])]?.map) continue; /* 台本 v07 で地図の本に書きかえた（2026-12-06） */
    const v = p.jsonPointer.replace(/^\//, '').split('/').reduce((o, k) => (Array.isArray(o) ? o[Number(k)] : o[k]), doc);
    assert.equal(v, p.new.replace('盆を持った人', '包みを抱えた人'), p.id); n++; /* 盆は届け物の包みに替えた（2026-12-02 サニー。直しの考え方はそのまま） */
  }
  assert.ok(n >= 15, String(n)); /* 22 から、v07 で書きかえた推理本・町のヘルガの話・4 探索の会話・手記を外した（2026-12-06） */
});

test('文の直し：屋台の説明の文（TXT-010）と、情報が足りない時の文（TXT-009 の考え方）', async () => {
  const b = J('data/books.json').books.find((x) => x.id === 'norn-elze');
  assert.ok(!b.map.needMore.includes('ちがう'), '足りない時に「ちがう」と決めつけない');
  for (const w of b.witnesses) assert.ok(!w.text.startsWith('「'), '証言は外のかぎを付けない');
});
