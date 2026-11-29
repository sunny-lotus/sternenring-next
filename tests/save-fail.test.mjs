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

test('記録を消さないで（persist）：すでに・許された・断られた・Firefox は頼まない・仕組みが無い', async () => {
  const { askPersist } = await import('../src/save.js');
  const nav = (persisted, ok, ua = 'Chrome/120') => ({ userAgent: ua, storage: { persisted: async () => persisted, persist: async () => ok } });
  assert.equal(await askPersist(nav(true, false)), 'already');
  assert.equal(await askPersist(nav(false, true)), 'granted');
  assert.equal(await askPersist(nav(false, false)), 'denied');
  assert.equal(await askPersist(nav(false, true, 'Mozilla/5.0 Firefox/130.0')), 'skip');
  assert.equal(await askPersist({ userAgent: 'x' }), 'skip');
});

test('記録の写し：この遊びの記録だけ戻せる。壊れた・別のファイルは理由つきで断る。名前は日時入り', async () => {
  const { checkImport, exportName } = await import('../src/save.js');
  const { createRecord, serializeRecord } = await import('../src/core/record.js');
  const r = createRecord(); r.flags['mys.lantern.open'] = true; r.store['sr-gold'] = '120';
  const ok = checkImport(serializeRecord(r)); assert.ok(ok.ok); assert.equal(ok.rec.flags['mys.lantern.open'], true); assert.equal(ok.rec.store['sr-gold'], '120');
  assert.equal(checkImport('{').ok, false);
  assert.equal(checkImport('{"hello":1}').ok, false);
  assert.match(exportName(new Date(2026, 10, 30, 7, 5)), /^sternenring-kiroku-20261130-0705\.json$/);
});

test('写しの中身：いつの写しかが入り、戻すと記録にはその印が入らない', async () => {
  const { exportText, checkImport } = await import('../src/save.js');
  const { createRecord } = await import('../src/core/record.js');
  const r = createRecord(); r.flags.a = true;
  const t = exportText(r, new Date('2026-11-30T06:51:00Z'));
  assert.equal(JSON.parse(t).exportedAt, '2026-11-30T06:51:00.000Z');
  const back = checkImport(t); assert.ok(back.ok); assert.equal(back.rec.flags.a, true); assert.equal('exportedAt' in back.rec, false);
});
