// 使われていない見た目の決まりを残さない（2026-12-03 サニー「前の決まりは消していく」）：
// 重ねて開く画面ごとに、index.html の「#画面 .名前」の名前が、その画面の JS か main.js に出てくるかを見る。
// JS が文字をつないで作る名前（例：串焼き屋の `z-${焼け具合}`）は、頭の文字（z-）で許す。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = R('index.html'), main = R('src/main.js');
const SCREENS = {
  yatai: { js: 'src/ui/yatai.js' },
  bookpz: { js: 'src/ui/book-puzzle.js' },
  shelf: { js: 'src/ui/shelf.js' },
  backlog: { js: 'src/ui/backlog.js' },
  niwake: { js: 'src/ui/niwake.js' },
  kushi: { js: 'src/ui/kushiyaki.js', dynamic: ['z-'] },
  notebook: { js: 'src/ui/notebook.js' },
};

for (const [id, o] of Object.entries(SCREENS)) {
  test(`#${id} の見た目の決まりは、どれも JS で使われている`, () => {
    const js = R(o.js) + main;
    const names = [...new Set([...html.matchAll(new RegExp(`#${id} \\.([A-Za-z0-9_-]+)`, 'g'))].map((m) => m[1]))];
    const unused = names.filter((n) => !js.includes(n) && !(o.dynamic || []).some((p) => n.startsWith(p)));
    assert.deepEqual(unused, [], `使われていない：${unused.join(', ')}`);
  });
}
