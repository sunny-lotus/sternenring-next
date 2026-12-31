// 曲（DEV-BOOK-001 rev3）：台帳とハッシュ・WAVの中身（周波数・フレーム数）・マップの割当・曲の切りかえ判断・照合
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { decideBgm, checkBuffer, createBgm, syncOffset, DEFAULT_BGM_LEVEL } from '../src/audio/bgm.js';
import { readJson, root, srcFiles } from './helpers.mjs';

const audio = readJson('data/audio.json');
const world = readJson('data/world.json');
// production/claude/assets/BGM-TOWN-CELTIC-V30.json の値
const SPEC = { sha256: '5b71fcac158d97e8e8929fc74904ce30792fd8b423193038b2ab948bff9d6d08', sampleRateHz: 44100, channels: 2, sampleWidthBytes: 2, frames: 3024000 };
const ID = 'bgm.town.celtic.v30';

/** RIFF/WAVE を読んで fmt と data の大きさを返す */
function parseWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF'); assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  let p = 12, fmt = null, dataBytes = -1;
  while (p + 8 <= buf.length) {
    const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(p + 8), channels: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
    if (id === 'data') dataBytes = size;
    p += 8 + size + (size & 1);
  }
  return { fmt, dataBytes };
}

test('曲の台帳：作者指定の v30、ファイルのハッシュ・周波数・フレーム数が指定と同じ', () => {
  const t = audio.bgm.find((b) => b.id === ID);
  assert.equal(t.id, ID); assert.equal(t.version, 30); assert.equal(t.status, 'adopted');
  assert.equal(t.sha256, SPEC.sha256);
  assert.deepEqual([t.sampleRateHz, t.channels, t.sampleWidthBytes, t.frames], [SPEC.sampleRateHz, SPEC.channels, SPEC.sampleWidthBytes, SPEC.frames]);
  assert.deepEqual(t.loop, { mode: 'whole_asset_loop', startFrame: 0, endFrameExclusive: SPEC.frames, introRepeats: true });
  const file = join(root, t.sourcePath || t.path); // 採用の WAV（ゲームが鳴らすのは軽い MP3＝path）
  assert.ok(existsSync(file), t.path);
  const buf = readFileSync(file);
  assert.equal(createHash('sha256').update(buf).digest('hex'), SPEC.sha256);
  const w = parseWav(buf);
  assert.deepEqual(w.fmt, { format: 1, channels: 2, rate: 44100, bits: 16 });
  assert.equal(w.dataBytes / (SPEC.channels * SPEC.sampleWidthBytes), SPEC.frames);
  assert.ok(Math.abs(SPEC.frames / SPEC.sampleRateHz - 68.571428571) < 1e-6);
});

test('曲の割当：町は同じ曲、銀鹿亭の一階・台所・客室A〜Dは銀鹿亭の曲（客室の出入りで頭に戻さない。2026-11-22 作者「客室も曲変わらないように」）', () => {
  const town = ['norn-inn-street', 'norn-plaza', 'silver-deer-1f', 'silver-deer-kitchen', 'silver-deer-room-a', 'silver-deer-room-b', 'silver-deer-room-c', 'silver-deer-room-d', ...world.maps.filter((/** @type {string} */ m) => m.startsWith('norn-house-') || (m.startsWith('norn-room-') && !m.startsWith('norn-room-tower-meadow-'))), 'norn-square', 'norn-east-street', 'norn-kingsroad', 'norn-north-gate', 'norn-west-street', 'norn-south-street', 'erde-village', 'norn-ne', 'norn-nw', 'norn-se', 'norn-kingsroad-wall-b', 'norn-kingsroad-wall-c', 'norn-kingsroad-wall-d', ...['a1', 'b1', 'b2', 'a3', 'b3', 'a4', 'b4', 'a5', 'b5'].map((k) => 'norn-kingsroad-' + k)]; /* 王道 2列×5段も、今の王道と同じ町の曲（2026-12-06 キュー775-5） */ // 2026-11-25 STORY-NORN-MAP の町・村・四地区も町の曲（森は光のアルペジオ） // 町の家の中も同じ曲（2026-11-24 作者「家の中も同じ曲で」）
  assert.deepEqual(Object.keys(audio.bgmByMap).sort(), [...town, 'test-dungeon', 'test-forest', 'erde-forest-east', 'erde-forest-fork', 'erde-deep', 'erde-witch-house', ...world.maps.filter((/** @type {string} */ m) => m.startsWith('test-cave')), 'erde-a3', 'erde-a4', 'erde-a5', 'erde-a1', 'erde-b1', 'erde-c1', 'erde-b3', 'erde-b5', 'erde-c5', 'erde-c4', 'erde-c3', 'erde-mori-1', 'erde-mori-2', 'erde-mori-3', 'erde-mori-4', 'erde-mori-n1', 'erde-mori-n2', 'meadow-w', 'meadow-c', 'meadow-e', 'meadow-sw', 'meadow-s', 'meadow-se', 'norn-room-tower-meadow-w', 'norn-room-tower-meadow-e' /* 草原の側の塔は草原の曲のまま */].sort());
  for (const [m, id] of Object.entries(audio.bgmByMap)) { assert.ok(world.maps.includes(m), m); assert.equal(id, /^erde-village$|^norn-room-vi-/.test(m) ? 'bgm.town.village-quiet' : m.startsWith('silver-deer-') ? 'bgm.inn.silver-deer' : /^meadow-|^norn-room-tower-meadow-/.test(m) ? 'bgm.field.meadow' : /^norn-house-|^norn-room-(?!tower-)/.test(m) ? 'bgm.town.house' : town.includes(m) ? ID : m.startsWith('erde-') ? 'bgm.field.erde-forest' : 'bgm.field.hikari-no-arpeggio', m); } // 森の先の村は、家の中まで静かな村の曲（2026-12-31 サニー） // 町以外は光のアルペジオ（2026-11-22 作者）
});

test('曲の判断：同じ曲なら続ける、無い所では止める、演出中は流さない', () => {
  const byMap = audio.bgmByMap;
  assert.deepEqual(decideBgm({ mapId: 'norn-plaza', byMap, current: null, introBlocking: false }), { want: ID, action: 'start' });
  assert.deepEqual(decideBgm({ mapId: 'silver-deer-room-a', byMap, current: 'bgm.inn.silver-deer', introBlocking: false }), { want: 'bgm.inn.silver-deer', action: 'keep' });
  assert.deepEqual(decideBgm({ mapId: 'norn-plaza', byMap, current: ID, introBlocking: false }), { want: ID, action: 'keep' });
  assert.deepEqual(decideBgm({ mapId: 'norn-plaza', byMap, current: null, introBlocking: true }), { want: null, action: 'none' });
  assert.deepEqual(decideBgm({ mapId: 'other', byMap, current: ID, introBlocking: false }), { want: null, action: 'stop' });
  assert.deepEqual(decideBgm({ mapId: 'x', byMap: { x: 'b' }, current: ID, introBlocking: false }), { want: 'b', action: 'switch' });
});

test('曲の照合：周波数が変わった（再標本化）・フレーム数が違うものは exact にしない', () => {
  assert.deepEqual(checkBuffer({ sampleRate: 44100, length: 3024000, numberOfChannels: 2 }, SPEC), { exact: true, reason: 'ok' });
  assert.equal(checkBuffer({ sampleRate: 48000, length: 3291429, numberOfChannels: 2 }, SPEC).exact, false);
  assert.equal(checkBuffer({ sampleRate: 44100, length: 3023999, numberOfChannels: 2 }, SPEC).exact, false);
  assert.equal(checkBuffer({ sampleRate: 44100, length: 3024000, numberOfChannels: 1 }, SPEC).exact, false);
  assert.equal(DEFAULT_BGM_LEVEL, 'mid');
});

test('曲のコード：速度を変えない、保存しない。くり返す間を決めるのは、台帳が section_loop の曲だけ', () => {
  const text = readFileSync(join(root, 'src/audio/bgm.js'), 'utf8');
  assert.ok(text.includes('src.loop = true'));
  assert.ok(!/playbackRate|detune/.test(text), '速度を書きかえない');
  assert.deepEqual(audio.bgm.filter((b) => b.loop.mode === 'section_loop').map((b) => b.id), ['bgm.town.village-quiet', 'bgm.inn.silver-deer', 'bgm.field.erde-forest', 'bgm.field.meadow', 'bgm.town.house', 'bgm.world.map']);
  for (const b of audio.bgm) if (b.loop.mode === 'section_loop') { const L = b.loop; assert.ok(L.startSeconds >= 0 && L.startSeconds < L.endSeconds && L.endSeconds < b.seconds, b.id); }
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(text));
  // 曲は効果音の stopAll と別経路（sound.js から bgm を触らない）
  assert.ok(!readFileSync(join(root, 'src/audio/sound.js'), 'utf8').includes('bgm'));
  assert.ok(srcFiles().some((p) => readFileSync(p, 'utf8').includes("bgm.setHidden(document.hidden)")));
});

test('光のアルペジオ：町以外の曲。ファイルのハッシュ・フレーム数が台帳と同じ、約24.646秒ごとに重ねるループ', () => {
  const t = audio.bgm.find((b) => b.id === 'bgm.field.hikari-no-arpeggio');
  assert.ok(t);
  const buf = readFileSync(join(root, t.sourcePath || t.path));
  assert.equal(createHash('sha256').update(buf).digest('hex'), t.sha256);
  const w = parseWav(buf);
  assert.deepEqual(w.fmt, { format: 1, channels: 1, rate: 44100, bits: 16 });
  assert.equal(w.dataBytes / 2, t.frames);
  assert.equal(t.loop.mode, 'overlap_period');
  assert.ok(Math.abs(t.loop.periodSeconds - 24.646153846) < 1e-6);
  assert.ok(t.loop.periodSeconds < t.seconds, '音源の終わりより前に次の周を始める（余韻を重ねる）');
});

test('環境音（2026-12-05 実録に替えた）：町は野外市場・森は森の録音。ファイルがあり CC0 の出典を書く。合成の町 v01 は消した', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { ambienceOf } = await import('../src/audio/bgm.js');
  const A = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8')).ambience;
  for (const k of ['town', 'forest', 'stream', 'rain', 'hearth']) {
    assert.ok(existsSync(new URL('../' + A[k].loop, import.meta.url)), k);
    assert.equal(A[k].recording, 'field'); assert.match(A[k].source, /CC0/);
  }
  assert.ok(!existsSync(new URL('../assets/audio/ambience/town_festival_ambience_loop_v01.mp3', import.meta.url)), '前の合成の町は使わない');
  assert.equal(ambienceOf('norn-plaza', 'exterior'), 'town'); assert.equal(ambienceOf('norn-room-ea-04', 'interior'), '');
  assert.equal(ambienceOf('meadow-c', 'exterior'), 'forest'); assert.equal(ambienceOf('norn-kingsroad-a4', 'exterior'), 'forest'); assert.equal(ambienceOf('norn-kingsroad', 'exterior'), 'town'); // 町の外の草原・王道は外の音、東門すぐ外の祭りの王道は町の音（2026-12-06）
  assert.equal(ambienceOf('erde-forest-east', 'exterior'), 'forest'); assert.equal(ambienceOf('silver-deer', 'exterior'), '');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("if (i === pd.lines.length - 1) bgm.ambience('town', { intro: true });"));
  const by = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8')).ambienceByMap;
  assert.equal(ambienceOf('erde-deep', 'exterior', by), 'stream', '森の奥はせせらぎ');
  assert.equal(ambienceOf('silver-deer-1f', 'interior', by), 'hearth', '暖炉のある部屋');
  assert.equal(ambienceOf('norn-room-ea-04', 'interior', by), '', '暖炉の無い店は静か');
  for (const v of Object.values(by)) assert.ok(A[v], v);
  assert.equal(ambienceOf('silver-deer-room-a', 'interior', by), '', '客室は静か。雨は雨の場面ができるまで使わない（2026-12-05 サニー「無理して使わなくてもいいんだよ」）');
  assert.ok(!Object.values(by).includes('rain'));
});

test('物語の効果音（2026-12-05 実録）：布・荷車・鐘を台帳に入れ、場面の行につなぐ', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const A = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8')).lines;
  for (const id of ['sfx.story.cloth', 'sfx.story.cart', 'sfx.story.bell']) {
    const s = A.sounds.find((x) => x.id === id); assert.ok(s && existsSync(new URL('../' + s.path, import.meta.url)), id); assert.equal(s.license, 'CC0-1.0');
  }
  assert.equal(D['story.norn.1-3'].lines.find((l) => l.text === 'じゃあ、頼まれてた届け物、行ってくるね').se, 'sfx.story.cloth'); /* v07：エルゼの出発は 2 の終わり */ assert.ok(D['story.norn.4'].lines.some((l) => JSON.stringify(l.se) === JSON.stringify(['sfx.story.crowd-run', 'sfx.story.cart'])));
  assert.equal(D['story.norn.8'].lines[0].se, 'sfx.story.bell');
  const ids = new Set(A.sounds.map((x) => x.id));
  const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { for (const k of (o.se ? [o.se].flat() : [])) assert.ok(ids.has(k), k); Object.values(o).forEach(walk); } };
  walk(D);
});

test('場面の曲（2026-12-05 サニー）：推理・緊迫・ミニゲームの曲が台帳にあればマップの曲より先、無ければマップの曲のまま', () => {
  const byMap = { 'norn-plaza': 'town' };
  assert.equal(decideBgm({ mapId: 'norn-plaza', byMap, current: 'town', introBlocking: false, scene: 'mystery', byScene: { mystery: null } }).want, 'town');
  assert.deepEqual(decideBgm({ mapId: 'norn-plaza', byMap, current: 'town', introBlocking: false, scene: 'mystery', byScene: { mystery: 'nazo' } }), { want: 'nazo', action: 'switch' });
  assert.equal(decideBgm({ mapId: 'norn-plaza', byMap, current: 'nazo', introBlocking: false, scene: '', byScene: { mystery: 'nazo' } }).want, 'town', '閉じたら町の曲へ');
  const L = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(L.bgmByScene).sort(), ['mini', 'mystery', 'sekai', 'serious']);
  for (const v of Object.values(L.bgmByScene)) if (v) assert.ok(L.bgm.some((b) => b.id === v), v);
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("scene: bgmScene, byScene: bgmByScene"));
});

test('場面の曲（音楽室 2026-12-05）：推理・緊迫・ミニゲームの3曲が台帳にあり、はじめて流す時に読む（始めの読み込みを重くしない）。大きさは町の曲にそろえる', async () => {
  const { createHash } = await import('node:crypto');
  const L = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  for (const k of ['mystery', 'serious', 'mini']) {
    const t = L.bgm.find((b) => b.id === L.bgmByScene[k]);
    assert.ok(t && t.lazy === true && t.gain > 0 && t.gain < 1, k);
    const f = new URL('../' + t.path, import.meta.url); assert.ok(existsSync(f), t.path);
    assert.equal(createHash('sha256').update(readFileSync(f)).digest('hex'), t.sha256, t.path);
  }
  const b = readFileSync(new URL('../src/audio/bgm.js', import.meta.url), 'utf8');
  assert.ok(b.includes('tracks.filter((t) => !t.lazy).map(loadTrack)'), '始めは lazy でない曲だけ読む');
  assert.ok(b.includes('ready.then(() => loadGate).then(() => loadTrack(t))'), '曲が「なし」の間は読まない');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("seriousOn ? '' /* 緊迫の曲の間は町の音を消す"), '緊迫の曲の間は町のざわめきを消す');
  assert.ok(L.bgm[0].id === 'bgm.town.celtic.v30', '最初の曲（AudioContext の周波数を決める）は町の曲のまま');
});

test('怖さの音（音楽室 2026-12-05）：「星獣だ！」で星獣の咆哮（実録を低くした物）。塩は実録の塩を振る音', () => {
  const L = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  const roar = L.sounds.find((s) => s.id === 'sfx.story.beast-roar');
  assert.ok(roar && existsSync(new URL('../' + roar.path, import.meta.url)) && roar.license === 'CC0-1.0');
  const find = (o) => (o && typeof o === 'object' ? (o.set?.['story.norn.alarm'] ? o : Object.values(o).map(find).find(Boolean)) : null); const hit = find(D);
  assert.ok(hit && hit.se === 'sfx.story.beast-roar', '「星獣だ！」で咆哮');
  const salt = L.sounds.find((s) => s.id === 'sfx.mini.salt');
  assert.equal(salt.path, 'assets/audio/mini/salt_shake_v02.mp3'); assert.ok(existsSync(new URL('../' + salt.path, import.meta.url)));
  assert.ok(!existsSync(new URL('../assets/audio/mini/kushiyaki_salt.mp3', import.meta.url)), '前の合成ぎみの塩は使わない');
});

test('依頼の残り（音楽室 2026-12-05）：爪・割れる・逃げる足音・包み紙を物語の行に、焼く音の強弱3種と炭を屋台に', async () => {
  const L = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  for (const id of ['sfx.story.claw', 'sfx.story.crash', 'sfx.story.crowd-run', 'sfx.story.wrapping-paper', 'sfx.mini.grill.put-weak', 'sfx.mini.grill.put-medium', 'sfx.mini.grill.put-strong', 'sfx.mini.charcoal-pop']) {
    const s = L.sounds.find((x) => x.id === id); assert.ok(s && s.license === 'CC0-1.0' && s.sha256 && existsSync(new URL('../' + s.path, import.meta.url)), id);
  }
  const all = []; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.text && o.se) all.push(o); Object.values(o).forEach(walk); } }; walk(D);
  const se = (t) => all.find((o) => o.text.startsWith(t))?.se;
  assert.equal(se('星獣がナハトへ飛びかかる'), 'sfx.story.claw');
  assert.deepEqual(se('通りの奥から、人々が押し寄せる'), ['sfx.story.crowd-run', 'sfx.story.cart'], '足音と荷車を同時に');
  assert.equal(se('まだ熱いから、包みの下を持ってね'), 'sfx.story.wrapping-paper'); // 前の「こっちの包みね」（働いた分の串焼き）は第1章と同じ話なので外した（2026-12-06 サニー）
  const L4 = D.lines['story.norn.4'].lines, i = L4.findIndex((l) => l.set?.['story.norn.alarm']); assert.equal(L4[i - 1].se, 'sfx.story.crash', '「星獣だ！」の前の行で物が割れる');
  const talk = readFileSync(new URL('../src/core/talk.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(talk.includes('Array.isArray(x.se)') && main.includes('[/** @type {any} */ (l).se].flat()'), '1行に2つ以上の効果音');
  const { grillPut, GRILL_PUTS } = await import('../src/ui/grill-sound.js');
  assert.deepEqual([0, 0.5, 0.99, 1].map((r) => grillPut(() => r)), [GRILL_PUTS[0], GRILL_PUTS[1], GRILL_PUTS[2], GRILL_PUTS[2]]);
  const y = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(y.includes('play(grillPut())') && y.includes("play('sfx.mini.charcoal-pop')"), '屋台：置く音は3種から、炭はときどき');
});

test('町の曲の休み（2026-12-31 改善案A28）：3周目の終わりだけ小さくなる。環境音が鳴っていない時・休みの決まりが無い曲では休まない', async () => {
  const { breathNow } = await import('../src/audio/bgm.js'); const breath = { laps: 3, fade: 6, rest: 40 }, at = (elapsed, amb = true, from = 0) => breathNow({ elapsed, from, end: from + 60, breath, amb });
  assert.ok(!at(57) && !at(117) && !at(170), 'まだ休まない'); assert.equal(at(176), 4); assert.equal(at(176, false), 0); assert.equal(at(177, true, 1), 4);
  assert.equal(breathNow({ elapsed: 176, end: 60, amb: true }), 0);
});

test('曲のつながり（2026-12-31 サニー「曲の切り替えをシームレスに」）：町↔家・銀鹿亭は同じ拍の所から重ね、もどっても二重に鳴らさない。ほかの曲へは頭から', async () => {
  const P = 68.57142857142857, sync = { group: 'norn', periodSeconds: P };
  assert.equal(syncOffset({ from: sync, to: sync, elapsed: P + 10 }).toFixed(6), '10.000000');
  assert.equal(syncOffset({ from: sync, elapsed: 10 }), null);
  const L = audio.bgm, a = L.find((t) => t.id === ID), mates = ['bgm.town.house', 'bgm.inn.silver-deer'].map((id) => L.find((t) => t.id === id));
  for (const h of mates) { assert.deepEqual(a.sync, h.sync); assert.ok(Math.abs(h.loop.endSeconds - h.loop.startSeconds - P) < 1e-3, '仲間の曲は同じ長さ'); }
  for (const id of ['bgm.town.house', 'bgm.inn.silver-deer', 'bgm.field.meadow']) { const t = L.find((x) => x.id === id); assert.equal(createHash('sha256').update(readFileSync(join(root, t.path))).digest('hex'), t.sha256, id); }

  const old = { AC: globalThis.AudioContext, fetch: globalThis.fetch, st: globalThis.setTimeout, ct: globalThis.clearTimeout, si: globalThis.setInterval, ci: globalThis.clearInterval };
  /** @type {any[]} */ const srcs = []; /** @type {any} */ let ctx; const timers = new Map(); let tid = 0;
  const param = () => ({ value: 1, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  globalThis.AudioContext = /** @type {any} */ (class { constructor() { ctx = this; this.state = 'running'; this.destination = {}; this.currentTime = 0; this.sampleRate = 44100; }
    createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
    createBufferSource() { const s = { on: false, off: 0, connect() {}, disconnect() {}, start(_, off) { s.on = true; s.off = off; }, stop() { s.on = false; } }; srcs.push(s); return s; }
    decodeAudioData() { return Promise.resolve({ sampleRate: 44100, length: 1, numberOfChannels: 2, duration: P }); } });
  globalThis.fetch = /** @type {any} */ (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }));
  globalThis.setTimeout = /** @type {any} */ ((f) => { timers.set(++tid, f); return tid; }); globalThis.clearTimeout = /** @type {any} */ ((i) => timers.delete(i));
  globalThis.setInterval = /** @type {any} */ (() => 0); globalThis.clearInterval = () => {};
  const tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); }, fire = () => { for (const [i, f] of [...timers]) { timers.delete(i); f(); } }, playing = () => srcs.filter((s) => s.on).length;
  try {
    const bgm = createBgm({ bgm: [{ id: 't', path: 't', sync }, { id: 'h', path: 'h', sync, lazy: true, loop: { mode: 'section_loop', startSeconds: 1, endSeconds: 1 + P } }, { id: 'm', path: 'm', lazy: true }].map((t) => ({ sampleRateHz: 44100, frames: 1, channels: 2, ...t })) });
    await bgm.ready; await tick(); bgm.want('t'); await tick();
    assert.equal(bgm.snapshot().playing, 't'); assert.ok(bgm.snapshot().loaded.h, '町にいる間に、家の曲を読んでおく');
    ctx.currentTime = P + 20; bgm.want('h');
    assert.equal(bgm.snapshot().playing, 'h'); assert.ok(Math.abs(srcs.at(-1).off - 20) < 1e-6, '同じ拍の所から'); assert.deepEqual(bgm.snapshot().leaving, ['t']); assert.equal(playing(), 2);
    ctx.currentTime += 0.4; bgm.want('t');
    assert.equal(srcs.length, 2, '消えかけの町の曲を使い、新しく足さない'); assert.equal(bgm.snapshot().playing, 't');
    fire(); assert.equal(playing(), 1, '前の曲は消えてから止まる');
    bgm.want('m'); await tick(); assert.equal(bgm.snapshot().playing, 'm'); assert.equal(srcs.at(-1).off, 0, '仲間でない曲は頭から'); fire(); assert.equal(playing(), 1);
    assert.ok(!bgm.snapshot().loaded.h, '町を離れたら、家の曲は手放す');
    bgm.want(null); fire(); assert.equal(playing(), 0);
  } finally { globalThis.AudioContext = old.AC; globalThis.fetch = old.fetch; globalThis.setTimeout = old.st; globalThis.clearTimeout = old.ct; globalThis.setInterval = old.si; globalThis.clearInterval = old.ci; }
});
