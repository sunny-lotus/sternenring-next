// ゲームパッド（2026-11-30）：ボタン・十字・左スティックをキーとして流す。押した瞬間・離した瞬間・矢印のくり返し
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.requestAnimationFrame = () => 1;
globalThis.window = globalThis.window ?? { addEventListener() {} };
const { padPressed, bindGamepad } = await import('../src/ui/controls.js');

const pad = (pressed = [], axes = [0, 0]) => ({ connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) });

test('ボタンと左スティック：斜めは強い方だけ、小さな傾きは無視', () => {
  assert.deepEqual([...padPressed(pad([0, 12]))].sort(), [0, 12]);
  assert.deepEqual([...padPressed(pad([], [0.9, 0.3]))], [15]);
  assert.deepEqual([...padPressed(pad([], [-0.2, -0.95]))], [12]);
  assert.equal(padPressed(pad([], [0.3, 0.3])).size, 0);
  assert.equal(padPressed(pad([5, 6])).size, 0, '割り当てのないボタンは流さない');
});

test('押した瞬間に keydown 一回、押しっぱなしの A はくり返さない、矢印は 400ms 後から 120ms ごと、離すと keyup', () => {
  let cur = pad(); const log = [];
  const g = bindGamepad({ getPads: () => [cur], send: (type, k, rep) => log.push(`${type}:${k.key}${rep ? '*' : ''}`) });
  log.length = 0;
  cur = pad([0, 13]); g.step(0); assert.deepEqual(log.sort(), ['keydown:ArrowDown', 'keydown:Enter']); log.length = 0;
  g.step(300); assert.deepEqual(log, []);
  g.step(450); assert.deepEqual(log, ['keydown:ArrowDown*']); log.length = 0;
  g.step(500); assert.deepEqual(log, []);
  g.step(600); assert.deepEqual(log, ['keydown:ArrowDown*']); log.length = 0;
  cur = pad([1]); g.step(700); assert.deepEqual(log.sort(), ['keydown:Escape', 'keyup:ArrowDown', 'keyup:Enter']);
});

test('メニューや戦闘（別ページ）が開いている間は何も流さず、押しっぱなしの矢印は離したことにする', () => {
  let cur = pad(), inner = false; const log = [];
  const g = bindGamepad({ getPads: () => [cur], inner: () => inner, send: (type, k) => log.push(`${type}:${k.key}`) });
  cur = pad([14]); g.step(0); assert.deepEqual(log, ['keydown:ArrowLeft']); log.length = 0;
  inner = true; cur = pad([14, 0, 9]); g.step(16); assert.deepEqual(log.sort(), ['keyup:ArrowLeft']);
});

test('ふるわせる：ふるえる仕組みのあるパッドだけ、一度ずつ。無い・空きの所は飛ばす', async () => {
  const { rumble } = await import('../src/ui/controls.js');
  const calls = []; const act = { playEffect: (type, o) => { calls.push([type, o.duration]); return Promise.resolve('complete'); } };
  assert.equal(rumble({ duration: 200 }, () => [null, { vibrationActuator: act }, { buttons: [] }]), 1);
  assert.deepEqual(calls, [['dual-rumble', 200]]);
  assert.equal(rumble({}, () => []), 0);
});
