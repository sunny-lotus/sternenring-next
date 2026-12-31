import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolveTalk } from '../src/core/talk.js';

const d = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('銀鹿亭のカウンターの会話は、どれも終わりに「休む／やめておく」へ続く', () => {
  for (let i = 0; i < 20; i++) {
    const lines = resolveTalk(d.lines['inn.counter'], { party: ['nacht', 'volt', 'flare', 'serena', 'licht'], key: 'inn.counter', last: {}, rand: () => i / 20 });
    assert.equal(lines.at(-1).go, 'inn.rest.ask');
  }
  const ask = resolveTalk(d.lines['inn.rest.ask']);
  assert.deepEqual(ask[0].choose.map((c) => c.label), ['休む', 'やめておく']);
});

test('「休む」を選ぶと、休んだ行で戦いの HP・MP の引きつぎを消す', () => {
  const yes = resolveTalk(d.lines['inn.rest.yes']);
  assert.ok(yes.some((l) => l.rest === true));
  assert.ok(!resolveTalk(d.lines['inn.rest.no']).some((l) => l.rest));
  assert.ok(main.includes("SR_RECORD_STORE.removeItem('sr-battle-party-v1')"));
});

test('休んだ行で、曲と町の音を止めて休む曲を流す。曲のファイルがある', () => {
  const yes = resolveTalk(d.lines['inn.rest.yes']);
  const l = yes.find((x) => x.rest);
  assert.equal(l.music, 'rest');
  assert.equal(l.se, 'jingle.rest');
  const audio = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const s = audio.sounds.find((x) => x.id === 'jingle.rest');
  assert.ok(existsSync(new URL('../' + s.path, import.meta.url)));
  assert.ok(main.includes("h = mu === 'hush' || mu === 'rest'"));
});
