// 本棚：開いた時から「つぎに読む」本を選んでおく（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';

test('本棚で選んでおく本：はじめは「つぎに読む」、もどった時は開いていた所（779-794）', async () => {
  const { stayOn } = await import('../src/ui/shelf.js');
  const row = (done) => ({ querySelector: () => (done ? {} : null) }), next = row(false);
  assert.equal(stayOn(null, next), false, 'はじめて開いた時は、つぎに読む本');
  assert.equal(stayOn(row(false), next), true, '途中で閉じた本・ミニゲームからもどったら、そこに留まる');
  assert.equal(stayOn(row(true), next), false, '解き終えたら、つぎに読む本へ');
  assert.equal(stayOn(row(true), null), true, '全部解けていれば、そこに留まる');
});

test('選んだ本が少しはみ出すだけなら送らず、題を切らない（2026-12-05）', async () => {
  const { pickScroll } = await import('../src/ui/shelf.js');
  assert.equal(pickScroll(285, 372, 13, 362), 'none', 'スマホ横で 10px ほどはみ出す時は送らない');
  assert.equal(pickScroll(400, 470, 13, 362), 'center', '大きく外れていれば、まん中まで送る');
  assert.equal(pickScroll(-20, 40, 13, 362), 'center', '上に外れていれば送る');
  assert.equal(pickScroll(100, 160, 13, 362), 'none');
});
