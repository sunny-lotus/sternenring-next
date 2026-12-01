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

test('会話の行の立ち絵（actor・face）、話す町の人（npc）、仲間（member）は、みな行き先がある', () => {
  const A = J('../data/assets.json'), faces = Object.fromEntries(A.assets.filter((a) => a.kind === 'portrait').map((a) => [a.id.split('.')[1], new Set(['normal', ...(Array.isArray(a.faces) ? a.faces : Object.keys(a.faces || {}))])]));
  const ids = new Set();
  for (const f of readdirSync(new URL('../data/maps/', import.meta.url))) { const m = J('../data/maps/' + f); for (const n of [...(m.npcs || []), ...(m.walkers || []), ...(m.stage?.npcs || [])]) if (n.id) ids.add(n.id); }
  const party = new Set(['nacht', 'volt', 'flare', 'serena', 'licht']);
  const bad = []; let n = 0;
  for (const [k, v] of Object.entries(D)) {
    const ls = Array.isArray(v) ? v : Array.isArray(v?.lines) ? v.lines : [];
    for (const l of ls) {
      if (!l || typeof l !== 'object') continue;
      if (l.actor) { n++; if (!faces[l.actor]) bad.push(`${k}：立ち絵 ${l.actor} が無い`); else if (l.face && !faces[l.actor].has(l.face)) bad.push(`${k}：${l.actor} の顔 ${l.face} が無い`); }
      if (l.npc) { n++; if (!ids.has(l.npc)) bad.push(`${k}：町の人 ${l.npc} がどの地図にもいない`); }
      if (l.member) { n++; if (!party.has(l.member)) bad.push(`${k}：仲間 ${l.member} がいない`); }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n > 250, '拾えている（' + n + '）');
});

test('会話の行は、どの形（ならび・lines・pick・need/say）でも、字が空でなく、作りかけの印（undefined・TODO など）が無い', () => {
  const party = new Set(['nacht', 'volt', 'flare', 'serena', 'licht']);
  const groups = (v) => {
    if (Array.isArray(v)) return [v];
    if (v && typeof v === 'object') {
      if (Array.isArray(v.pick)) return v.pick.map((g) => (Array.isArray(g) ? g : g && Array.isArray(g.say) ? g.say : [g]));
      if (Array.isArray(v.lines)) return [v.lines];
    }
    return [[v]];
  };
  const bad = []; let n = 0;
  for (const [k, v] of Object.entries(D)) {
    for (const g of (v && Array.isArray(v.pick) ? v.pick : [])) if (g && !Array.isArray(g) && g.need) for (const id of g.need) if (!party.has(id)) bad.push(`${k}：need の ${id} は仲間にいない`);
    for (const g of groups(v)) {
      if (!g.length) bad.push(`${k}：行の無い組`);
      for (const l of g) {
        n++;
        const t = typeof l === 'string' ? l : l?.text;
        if (l && typeof l === 'object' && l.mini) continue;
        if (typeof t !== 'string' || !t.trim()) bad.push(`${k}：字の無い行`);
        else if (/undefined|null|TODO|\?\?|\{[a-z]+\}/.test(t)) bad.push(`${k}：あやしい字「${t.slice(0, 20)}」`);
      }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n > 1500, '拾えている（' + n + '）');
});
