import test from 'node:test';
import assert from 'node:assert/strict';
import { talkAside } from '../src/core/talk-aside.js';

const lead = { x: 3, y: 5, dir: 'up' }, cam = { x: 3, z: 11.5 }, any = () => true;
test('話す相手が真うしろ（奥）にいれば、仲間のいない側へよける', () => {
  assert.ok(talkAside(lead, { x: 3, y: 3 }, cam, any, [{ x: 2.2, y: 5.9 }]) > 0.8);
  assert.ok(talkAside(lead, { x: 3, y: 3 }, cam, any, [{ x: 3.8, y: 5.9 }]) < -0.8);
});
test('となりがふさがっていれば反対へ、両方ふさがっていれば自分のマスの中で', () => {
  assert.ok(talkAside(lead, { x: 3, y: 3 }, cam, (x) => Math.round(x) !== 4, []) < -0.8);
  const d = talkAside(lead, { x: 3, y: 3 }, cam, (x) => Math.round(x) === 3, []);
  assert.ok(d !== 0 && Math.round(3 + d) === 3);
});
test('横や手前の人・相手のいない言葉では動かない', () => {
  assert.equal(talkAside({ ...lead, dir: 'left' }, { x: 2, y: 5 }, cam, any, []), 0);
  assert.equal(talkAside(lead, null, cam, any, []), 0);
  assert.equal(talkAside({ ...lead, dir: 'down' }, { x: 3, y: 6 }, cam, any, []), 0);
});
