// 保存の失敗を知らせる（2026-11-30）：続けて失敗しても一度だけ。成功したら、また知らせられる
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaver } from '../src/save.js';
import { createRecord } from '../src/core/record.js';

test('保存に失敗したら一度だけ知らせ、成功のあとの失敗はまた知らせる', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let full = true; const store = {};
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem(k, v) { if (full) throw new Error('QuotaExceededError'); store[k] = v; }, getItem: (k) => store[k] ?? null } });
  try {
    const told = []; const s = createSaver(createRecord(), { onFail: (w) => told.push(w) });
    assert.equal(s.now(), false); assert.equal(s.now(), false); assert.equal(told.length, 1, '続けての失敗は一度だけ');
    full = false; assert.equal(s.now(), true); assert.equal(s.info.lastError, '');
    full = true; s.now(); assert.equal(told.length, 2, '成功のあとの失敗は、また知らせる');
  } finally { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; }
});
