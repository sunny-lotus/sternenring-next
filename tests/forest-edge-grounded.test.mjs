// 2026-12-05 サニー「浮いているように見える」（森の奥の木の根もとに明るい帯）・「これいらないかも」（屋台の「エルゼに渡す」）・「左上の手帳のやつも古いやつだよね」
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('森の地面は奥のふちほど暗く（木の根もとが明るい帯の上に浮かない）', () => {
  const s = R('src/render/three-stage.js');
  assert.ok(s.includes("if (map.kind === 'exterior' && map.stage?.floor === 'soil') {"));
  assert.ok(s.includes("dk.addColorStop(0, 'rgba(12,9,7,1)');"));
});

test('屋台：お客さんの札に「エルゼに渡す」の字を出さない（札そのものを押す）', () => {
  assert.ok(!R('src/ui/yatai.js').includes('エルゼに渡す'));
  assert.ok(!R('index.html').includes('#yatai .yt-give'));
});

test('左上の「手帳」ボタンは出さない（推理はミステリーページ）', () => {
  const nb = R('src/ui/notebook.js');
  assert.ok(!nb.includes('btn.hidden = !show'));
  assert.ok(!nb.includes("(e.key === 'n' || e.key === 'N') && !e.repeat"));
  assert.ok(!R('src/main.js').includes('左上の「手帳」'));
});

// 2026-12-05 キュー768：推理の本（ミステリーページ）も屋台・荷分けと同じ本の見た目
test('推理の本：美術室の紙・革のふちに金の線。ふちが画面からはみ出さない余白', () => {
  const h = R('index.html');
  assert.ok(h.includes('background: url(assets/ui/book/paper.webp) center / 512px, #f6efdf; border-radius: 4px; box-shadow: 0 0 0 6px #5a2e1f, 0 0 0 7px rgba(214,170,96,.55), 0 0 0 10px #3a1c13,'));
  assert.ok(h.includes('padding: max(14px, env(safe-area-inset-top)) 14px; } #bookpz[hidden]'));
  assert.ok(h.includes('@media (max-height: 430px) { #bookpz { padding: 10px 12px; }'));
});
