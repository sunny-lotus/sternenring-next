// 行の途中の // 注釈が命令を飲んでいないか（2026-11-30）：会話が終わらない（吹き出しが残る）・壁の灯りが点かない、の元になった書き間違いを見張る
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { scan, commentAt, CODE, WIDE, files, ROOT } = require('../tools/find-swallowed.cjs');
const bad = (t) => CODE.test(t) || WIDE.test(t);

test('見張りの目：これまでの4か所の形は見つけ、ふつうの注釈は見つけない', () => {
  for (const t of [
    ' 短編の店の出口（覚えていなければ始まりの通り） chatOn = false; bubbleEl.hidden = true; return true;',
    ' 届いた真鍮の絵（2026-11-24 美術・演出室 lamp_brass） for (const t of [bMap, bRM]) { t.anisotropy = 8; }',
    ' 届いた色ガラスの絵（lamp_glass） gT.anisotropy = 8; /* 笠 */',
    ' 蜂蜜色（2026-11-23 作者の内装の方針） root.add(L);',
  ]) assert.ok(bad(t), t);
  for (const t of [' 会話の記録（L キー。2026-11-30）', ' 押しっぱなしで くり返し（矢印だけ）', ' 例：a = b のときは止める', ' https://example.com/a?b=c']) assert.ok(!bad(t), t);
  assert.equal(commentAt("const u = 'http://x/y'; // 注釈"), 24);
  assert.equal(commentAt("const u = 'a//b';"), -1);
});

test('src と battle/js（three.js は除く）に、注釈に飲まれた命令が無い', () => {
  const list = [...files(path.join(ROOT, 'src')), ...files(path.join(ROOT, 'battle', 'js'))];
  assert.ok(list.length > 20);
  const hits = list.flatMap(scan);
  assert.deepEqual(hits.map((h) => `${h.file}:${h.line} ${h.text}`), []);
});
