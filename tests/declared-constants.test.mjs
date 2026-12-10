// @ts-check
// 宣言のない定数を使っていないか（2026-12-10 779-426）
// 779-410 の書きかえで SNAIL_L の宣言が消え、昼の道しるべのある町（ノルン広場）で組み立てがとちゅうで止まった。
// three-stage.js は Node では動かせない（画面が要る）ので、使っている大文字の名前（定数）が、どこかで宣言されているかを調べる。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** コメント・文字列をのぞいた本文 @param {string} s */
function stripCode(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1 ')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/`(?:\\.|[^`\\])*`/g, '``');
}

/** 使っているのに宣言のない大文字の名前 @param {string} src */
export function undeclaredConstants(src) {
  const t = stripCode(src);
  const body = t.replace(/^\s*import[^;]*;/gm, ' '); // import の行（別名 X as Y の X）は数えない
  const used = new Set([...body.matchAll(/(?<![\w.$])([A-Z][A-Z0-9_]{2,})(?![\w$])/g)].map((m) => m[1]));
  const declared = new Set();
  for (const m of t.matchAll(/\b(?:const|let|var)\b([^;]*)/g)) for (const d of m[1].matchAll(/(?:^|[,{[\s])([A-Za-z_$][\w$]*)\s*(?==|,|\}|\])/g)) declared.add(d[1]);
  for (const m of t.matchAll(/\b(?:function|class)\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  for (const m of src.matchAll(/import\s*\{([^}]*)\}/g)) for (const d of m[1].matchAll(/([A-Za-z_$][\w$]*)/g)) declared.add(d[1]); // 読みこんだ名前（X as Y の両方）
  for (const m of src.matchAll(/import\s+(?:\*\s+as\s+)?(\w+)\s+from/g)) declared.add(m[1]);
  for (const m of t.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) for (const d of m[1].matchAll(/([A-Za-z_$][\w$]*)/g)) declared.add(d[1]);
  return [...used].filter((n) => !declared.has(n) && !(n in globalThis)).sort(); // JSON・URL などもともとある名前は外す
}

test('調べ方そのもの：宣言の消えた定数を見つける', () => {
  assert.deepEqual(undeclaredConstants('const A_B = 1;\nfoo(A_B, SNAIL_L);'), ['SNAIL_L']);
  assert.deepEqual(undeclaredConstants('const SNAIL_L = 0.4; foo(SNAIL_L); // NOTE_X はコメント\nbar("STR_Y");'), []);
});

for (const f of ['src/render/three-stage.js', 'src/render/flat2d.js', 'src/main.js']) {
  test(`${f}：使っている定数は、どれも宣言されている`, () => {
    assert.deepEqual(undeclaredConstants(readFileSync(new URL('../' + f, import.meta.url), 'utf8')), []);
  });
}
