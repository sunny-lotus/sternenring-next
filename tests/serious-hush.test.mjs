// シリアスな場面で曲と町の音を消す（行の music: 'hush'）・行の効果音（se）・屋台の効果音（2026-12-05 サニー「音について、もう少し大切に」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveTalk } from '../src/core/talk.js';

const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('会話の行の music と se を、そのまま渡す', () => {
  const L = resolveTalk([{ text: 'a', music: 'hush', se: 'sfx.door.open' }, { text: 'b', music: 'back' }, { text: 'c', music: 'loud' }]);
  assert.equal(L[0].music, 'hush'); assert.equal(L[0].se, 'sfx.door.open'); assert.equal(L[1].music, 'back'); assert.equal(L[2].music, undefined);
});

test('シリアスな4つの場面で曲を消す。会話が終われば戻す', () => {
  const d = JSON.parse(R('data/dialogue.json')).lines;
  const has = (k) => d[k].lines.some((x) => x && x.music === 'hush');
  for (const k of ['story.norn.4', 'story.norn.6a', 'story.erde.5', 'story.erde.7']) assert.ok(has(k), k);
  const main = R('src/main.js'), bgm = R('src/audio/bgm.js');
  assert.ok(main.includes("const h = /** @type {any} */ (l).music === 'hush'; if (h && bgmByScene.serious) seriousOn = true; else { seriousOn = false; bgm.hush(h); }"), '緊迫の曲が無い間は曲を消す');
  assert.ok(main.includes('if ((bgm.hushed || seriousOn) && ((!field.state.message && !sceneOn) || uiScene)) { bgm.hush(false); seriousOn = false; }'));
  assert.ok(bgm.includes('master.connect(hushG);') && bgm.includes('ambMaster.connect(hushG);'));
  const audio = JSON.parse(R('data/audio.json')).sounds.map((s) => s.id);
  for (const k of Object.keys(d)) for (const x of (d[k].lines || [])) if (x && x.se) for (const s of [x.se].flat()) assert.ok(audio.includes(s), k + ' の se ' + s + ' が台帳に無い');
});

test('屋台：焼き台ゲームの効果音を使う', () => {
  const ui = R('src/ui/yatai.js');
  for (const id of ['sfx.mini.take', 'sfx.mini.tare', 'sfx.mini.salt', 'sfx.mini.serve', 'sfx.mini.miss', 'sfx.mini.end']) assert.ok(ui.includes(`'${id}'`), id);
  assert.ok(ui.includes('play(grillPut())'), '焼けた串の音は強弱3種から（2026-12-05）');
});

test('星獣の場面は一大事に見せる（2026-12-05 サニー「さらっと流せるのでちゃんと見せたい」）：揺れ・暗い赤・少し止める', async () => {
  const { resolveTalk } = await import('../src/core/talk.js');
  const d = JSON.parse(R('data/dialogue.json')).lines;
  const l4 = resolveTalk(d['story.norn.4'], { party: [], key: 'story.norn.4' });
  assert.equal(l4[5].fx, 'quake'); assert.ok(l4[5].hold >= 1000);
  assert.equal(l4[6].fx, 'dread');
  const l5 = resolveTalk(d['story.norn.5'], { party: [], key: 'story.norn.5' }); assert.equal(l5[4].fx, 'quake');
  const main = R('src/main.js'), html = R('index.html');
  assert.ok(main.includes('performance.now() < lineHoldUntil'));
  assert.ok(html.includes('@keyframes sr-quake') && html.includes('body.fx-dread::after'));
});

test('ノベルの場面が終わったら sceneOn を戻す（緊迫の曲が、次の推理の本や町でも続いていた）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes('msgBox.hidden = true; closeNovel(); sceneOn = false;'));
});

test('推理の本・ミニゲームを開いたら、緊迫（曲を消す・緊迫の曲）を終えて、その場面の曲へ', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes('if ((bgm.hushed || seriousOn) && ((!field.state.message && !sceneOn) || uiScene)) { bgm.hush(false); seriousOn = false; }'));
  assert.ok(m.includes("const bgmScene = seriousOn ? 'serious' : uiScene;"));
});
