// 環境音（町のざわめき）は曲と別の大きさ（2026-12-04 サニー「環境音のオンオフや大きさを変えたい」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBgm } from '../src/audio/bgm.js';

test('環境音の大きさは曲と別：曲を「なし」にしても環境音は鳴らせ、環境音「なし」なら読まない', async () => {
  const fetched = [], gains = [];
  globalThis.fetch = async (p) => { fetched.push(p); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  globalThis.AudioContext = class { constructor() { this.state = 'running'; this.destination = {}; this.currentTime = 0; this.sampleRate = 44100; }
    createGain() { const g = { gain: { value: 1, setValueAtTime(v) { g.gain.value = v; }, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} }; gains.push(g); return g; }
    createBufferSource() { return { connect() {}, start() {}, stop() {}, disconnect() {} }; }
    decodeAudioData() { return Promise.resolve({ duration: 1, sampleRate: 44100, length: 44100, numberOfChannels: 2 }); } resume() { return Promise.resolve(); } };
  const ledger = { bgm: [], ambience: { town: { loop: 'amb-town.mp3', gain: 0.5 }, forest: { loop: 'amb-forest.mp3', gain: 0.5 } } };
  const b = createBgm(ledger, { level: 'off', ambLevel: 'off' });
  b.ambience('town');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fetched.length, 0, '環境音「なし」では読まない');
  b.setAmbLevel('low');
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(fetched, ['amb-town.mp3'], '環境音を上げたら、曲が「なし」のままでも読む（流すものだけ）');
  assert.equal(b.level, 'off'); assert.equal(b.ambLevel, 'low');
  assert.equal(b.snapshot().ambience.playing, 'town', '曲が「なし」でも環境音は鳴る');
  b.ambience('forest'); await new Promise((r) => setTimeout(r, 20));
  assert.equal(b.snapshot().ambience.playing, 'forest', '森へ行くと森の音に替わる'); assert.ok(fetched.includes('amb-forest.mp3'));
  b.ambience('forest'); assert.equal(fetched.filter((f) => f === 'amb-forest.mp3').length, 1, '同じ名前なら二重に読まない');
  b.setLevel('high'); assert.equal(b.ambLevel, 'low', '曲の大きさを変えても環境音の大きさは変わらない');
  b.setAmbLevel('off'); assert.equal(b.snapshot().ambience.playing, '', '環境音「なし」で消す');
  delete globalThis.AudioContext; delete globalThis.fetch;
});

test('設定「環境音の大きさ」：メニューに出し、フィールドが当てる（?mute=1 のときは当てない）', () => {
  const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("'<span>環境音の大きさ</span>' + seg('amb', LV)"));
  assert.ok(/if \(params\.get\('mute'\) !== '1'\) \{[^}]*bgm\.setAmbLevel\(lv\(s\.amb\)\)/.test(main));
  assert.ok(main.includes('ambLevel: startLevel'), '?mute=1 なら環境音も「なし」で始める');
});
