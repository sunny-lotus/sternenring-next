// 第1章の1〜3をビジュアルノベルの形に（2026-12-01 サニー「123まではもっとビジュアルノベルに！」・v02「1〜3は背景と立ち絵を見せるビジュアルノベル形式」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolveTalk, isScene } from '../src/core/talk.js';

const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
const VN = ['story.norn.1-3', 'story.norn.4', 'story.norn.5', 'story.norn.6a', 'story.norn.6b', 'story.norn.6m', 'story.norn.6c-cloth', 'story.norn.6c-tray', 'story.norn.6c-7'];

test('2 交流・3 事件と推理の場面は、はじめの行に背景（絵か field）があり、ノベルの画面で開く', () => {
  for (const k of VN) {
    const lines = resolveTalk(D.lines[k], { party: ['nacht', 'volt'] });
    assert.ok(lines[0].bg, k + ' のはじめの行に bg');
    assert.ok(lines[0].bg === 'field' || existsSync(new URL('../' + lines[0].bg, import.meta.url)), k + ' の背景の絵がある');
    assert.ok(isScene(lines), k + ' はノベルの画面');
  }
});

test('4 探索（森）からは歩く形のまま（背景を敷かない）', () => {
  for (const k of Object.keys(D.lines).filter((k) => k.startsWith('story.erde.'))) {
    const v = D.lines[k], ls = Array.isArray(v) ? v : v.lines || [];
    assert.ok(!ls.some((l) => l && l.bg), k);
  }
});

test('ノベルの形：仲間は話さなくてもその場にいる・地の文でも町で動く行（act）でも立ち絵と絵を下げない（サニー「3までは星獣の動きとかは別にいらない」）', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("...(vnOn ? order : [])"));
  assert.ok(main.includes("novel.classList.toggle('away', !vnOn && "));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<div id="novel" hidden aria-hidden="true"><div class="vnbg"></div>'));
  for (const r of ['#novel.vn .vnbg { opacity: 1; }', '#novel.vn.vn-field .vnbg {']) assert.ok(html.includes(r), r);
  assert.ok(!html.includes('#novel.vn.away'), '絵を下げる決まりは消した');
});
