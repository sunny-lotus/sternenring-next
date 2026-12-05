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
