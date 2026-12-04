// 会話の記録（2026-11-30）：空の行は足さない・同じ行の描き直しは足さない・古いものから消えて 60 行まで
import test from 'node:test';
import assert from 'node:assert/strict';
import { pushLine, BACKLOG_MAX } from '../src/ui/backlog.js';

test('会話の記録：空・描き直しは足さず、上限を超えたら古い方から消える', () => {
  const L = [];
  pushLine(L, { who: 'ナハト', text: 'こんばんは', key: '1:0' });
  pushLine(L, { who: 'ナハト', text: 'こんばんは', key: '1:0' });
  pushLine(L, { text: '   ', key: '1:1' });
  pushLine(L, { text: '灯りが一つ足りない。', key: '1:2' });
  assert.deepEqual(L.map((x) => x.text), ['こんばんは', '灯りが一つ足りない。']);
  for (let i = 0; i < BACKLOG_MAX + 5; i++) pushLine(L, { text: 't' + i, key: '2:' + i });
  assert.equal(L.length, BACKLOG_MAX); assert.equal(L[0].text, 't5'); assert.equal(L.at(-1).text, 't' + (BACKLOG_MAX + 4));
});

test('会話の記録：知らせ（note）は印を付けて残し、同じ知らせの描き直しは足さない', () => {
  const L = [];
  pushLine(L, { text: '持ち手に革を巻いてもらったのは覚えてる。', who: '仕立て仕事の女性', key: '3:1' });
  pushLine(L, { text: '手帳に書きこんだ：仕立て仕事の女性の話', key: '3:note0', note: true });
  pushLine(L, { text: '手帳に書きこんだ：仕立て仕事の女性の話', key: '3:note0', note: true });
  assert.equal(L.length, 2); assert.equal(L[1].note, true); assert.equal(L[0].note, undefined);
});

test('会話の記録：同じ人が続けて話した行は bl-cont（名前を出さない）。知らせをはさんだら名前をもう一度出す', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/ui/backlog.js', import.meta.url), 'utf8');
  assert.match(src, /lines\[i - 1\]\.who === l\.who \? ' class="bl-cont"'/);
  assert.match(src, /!lines\[i - 1\]\.note/);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#backlog \.bl-list li\.bl-cont > b \{ display: none; \}/);
});

test('会話の記録：仲間の言葉は party の印を持ち、名前を藍色にする', async () => {
  const L = [];
  pushLine(L, { who: 'ナハト', text: '仕事でね。', key: '5:0', party: true });
  pushLine(L, { who: 'ヴィクトル', text: 'そうか。', key: '5:1' });
  assert.equal(L[0].party, true); assert.equal(L[1].party, undefined);
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /party: !!l\?\.member[,} ]/);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#backlog \.bl-list b\.party \{ color: #3a5f8a; \}/);
});

test('会話の記録：仲間の名前の横に小さな顔（2026-12-04）', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/ui/backlog.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { PARTY_FACE } = await import('../src/ui/backlog.js');
  assert.equal(PARTY_FACE['ナハト'], 'nacht');
  assert.ok(src.includes('<img class="bl-face" src="battle/img/${PARTY_FACE[l.who]}_face.jpg?v=6" alt="">'));
  assert.match(html, /#backlog \.bl-list \.bl-face \{ width: 18px; height: 18px; border-radius: 50%;/);
});

test('会話の記録：立ち絵のある町の人は、顔のまわりを丸く切り出す（2026-12-04）', async () => {
  const { faceCrop, pushLine } = await import('../src/ui/backlog.js');
  const c = faceCrop({ body: 'b.png', size: [768, 1152], faces: { smile: { rect: [348, 176, 93, 86] } } });
  assert.equal(c.src, 'b.png');
  const side = 93 * 1.7, s = 18 / side;
  assert.ok(Math.abs(c.size[0] - 768 * s) < 0.1);
  assert.ok(Math.abs(c.pos[0] + (348 + 46.5 - side / 2) * s) < 0.1);
  assert.equal(faceCrop({ body: 'b.png', size: [1, 1] }), null);
  const list = []; pushLine(list, { who: 'エルゼ', text: 'こんにちは', key: 'k', face: c });
  assert.deepEqual(list[0].face, c);
});
