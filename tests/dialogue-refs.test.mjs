// 会話の名前の行き先（2026-12-01）：地図・推理の事件・物語の戦いが呼ぶ会話の名前が、みな data/dialogue.json にある（消したり名前を変えたりしたときに、呼ぶ側が取り残されていない）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const D = J('../data/dialogue.json').lines;

/** 地図の中の、会話の名前を呼ぶ所を全部あつめる @param {any} m */
function refsOfMap(m) {
  const out = [];
  const walk = (o, path) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach((x, i) => walk(x, path + '[' + i + ']')); return; }
    for (const [k, v] of Object.entries(o)) {
      const inLock = path.includes('.storyLock');
      if ((k === 'dialogue' || k === 'after' || (inLock && (k === 'examine' || k === 'exit'))) && typeof v === 'string') out.push([path + '.' + k, v]);
      else if (inLock && k === 'talk' && Array.isArray(v)) v.forEach((x) => typeof x === 'string' && out.push([path + '.talk', x]));
      else walk(v, path + '.' + k);
    }
  };
  walk(m, m.id || '');
  return out;
}

test('地図が呼ぶ会話（ページの dialogue・物語の戦いの after と goto・物語の一連の talk／examine／exit・人ごとの言い方）は、みな会話の台帳にある', () => {
  const missing = []; let count = 0, sawGoto = false;
  for (const f of readdirSync(new URL('../data/maps/', import.meta.url))) {
    const m = J('../data/maps/' + f);
    const refs = refsOfMap(m); count += refs.length; if (f === 'erde-deep.json') sawGoto = refs.some(([w, k]) => w.includes('goto') && k === 'story.norn.back');
    for (const [where, key] of refsOfMap(m)) if (!(key in D)) missing.push(`${f} ${where} → ${key}`);
    for (const [who, vs] of Object.entries(m.storyLock?.variants || {})) for (const [, key] of Object.entries(vs)) if (!(key in D)) missing.push(`${f} variants.${who} → ${key}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(count > 300, '呼ぶ所をちゃんと拾えている（' + count + '）'); assert.ok(sawGoto, '物語の戦いの goto の会話も見ている');
});

test('推理の事件が呼ぶ会話（まちがい・足りない・汎用・結末）は、みな会話の台帳にある', () => {
  const missing = [];
  for (const c of J('../data/mysteries.json').cases) {
    const keys = [c.generic, c.ending, ...(c.missing || []).map((x) => x.say), ...c.questions.flatMap((q) => q.options.map((o) => o.wrong))].filter(Boolean);
    for (const k of keys) if (!(k in D)) missing.push(`${c.id} → ${k}`);
  }
  assert.deepEqual(missing, []);
});
