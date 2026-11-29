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
