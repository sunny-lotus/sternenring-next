// 音のあとから読み（2026-12-01）：lazy の音（屋台の音）は起動では読まず、preload したときに読む（起動を軽く）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSound } from '../src/audio/sound.js';

test('起動では lazy でない音だけ読み、preload で名前のはじめが合う lazy の音を読む', async () => {
  const fetched = [];
  globalThis.fetch = async (p) => { fetched.push(p); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  globalThis.AudioContext = class { constructor() { this.state = 'suspended'; this.destination = {}; this.currentTime = 0; } createGain() { return { gain: { value: 1, setValueAtTime() {} }, connect() {} }; } decodeAudioData() { return Promise.resolve({ duration: 1 }); } resume() { this.state = 'running'; return Promise.resolve(); } };
  const ledger = { sounds: [{ id: 'sfx.book.open', path: 'a.mp3' }, { id: 'sfx.mini.take', path: 'b.mp3', lazy: true }, { id: 'sfx.other', path: 'c.mp3', lazy: true }] };
  const s = createSound(ledger, { level: 'off' });
  await s.ready;
  assert.deepEqual(fetched, ['a.mp3']);
  await s.preload('sfx.mini.');
  assert.deepEqual(fetched, ['a.mp3', 'b.mp3']);
  await s.preload('sfx.mini.'); assert.equal(fetched.length, 2, '二度は読まない');
  delete globalThis.AudioContext; delete globalThis.fetch;
});

test('屋台の音（sfx.mini.*）は、みな lazy（起動では読まない）', () => {
  const A = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const mini = A.sounds.filter((s) => s.id.startsWith('sfx.mini.'));
  assert.ok(mini.length >= 13 && mini.every((s) => s.lazy === true));
  assert.ok(A.sounds.filter((s) => !s.id.startsWith('sfx.mini.')).every((s) => !s.lazy), 'ほかの音は起動で読む');
});

test('曲が「なし」のあいだは曲のファイルを読まず、大きさを上げたら読む（2026-12-01 起動を軽く）', async () => {
  const { createBgm } = await import('../src/audio/bgm.js');
  const fetched = [];
  globalThis.fetch = async (p) => { fetched.push(p); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  globalThis.AudioContext = class { constructor() { this.state = 'suspended'; this.destination = {}; this.currentTime = 0; this.sampleRate = 44100; } createGain() { return { gain: { value: 1, setValueAtTime() {} }, connect() {} }; } decodeAudioData() { return Promise.resolve({ duration: 1, sampleRate: 44100, length: 44100, numberOfChannels: 2 }); } resume() { this.state = 'running'; return Promise.resolve(); } };
  const ledger = { bgm: [{ id: 'bgm.town', path: 'town.mp3' }] };
  const off = createBgm(ledger, { level: 'off' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(fetched, [], '「なし」では読まない');
  off.setLevel('mid'); await off.ready;
  assert.deepEqual(fetched, ['town.mp3'], '上げたら読む');
  const on = createBgm(ledger, { level: 'mid' }); await on.ready;
  assert.equal(fetched.length, 2, 'ふつうの大きさなら、はじめから読む');
  delete globalThis.AudioContext; delete globalThis.fetch;
});
