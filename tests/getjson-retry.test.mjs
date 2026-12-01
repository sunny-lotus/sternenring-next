// データの読み直し（2026-12-01）：公開の入れかえの途中に 503 が1つ返って起動できなかった。5xx は少し待って読み直し、404 はすぐ止める。先読みがしくじっても読み直す
import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson } from '../src/data.js';

const res = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('503 のあと 200 なら読める', async () => {
  const seen = []; let n = 0;
  globalThis.fetch = async (p) => { seen.push(p); return n++ === 0 ? res(503) : res(200, { ok: 1 }); };
  assert.deepEqual(await getJson('data/x.json'), { ok: 1 });
  assert.equal(seen.length, 2);
});

test('404 は読み直さずにすぐ止める', async () => {
  let n = 0; globalThis.fetch = async () => { n++; return res(404); };
  await assert.rejects(getJson('data/none.json'), /404/);
  assert.equal(n, 1);
});

test('先読みがしくじったら、もう一度読む', async () => {
  globalThis.SR_PRE = { take: () => Promise.reject(Error('503')) };
  globalThis.fetch = async () => res(200, { again: true });
  assert.deepEqual(await getJson('data/y.json'), { again: true });
  delete globalThis.SR_PRE; delete globalThis.fetch;
});
