// 第1章の通しを、ゲームの本体（src/core）でまるごと動かす確かめ（2026-12-01 サニー「通し確認したら、公開して」）。
// 新しい記録で始め、羽根ペンのしるし（questMarks）をたどって歩き（歩く決まりは本物と同じ field.update）、話す・調べる、会話は最後の行まで読んで閉じる。
// 推理の手帳は、手がかりがそろったら正しい答えを選ぶ（画面の手帳と同じ mystery.answer）。物語の戦いは勝ちにする（強さは相談中のため）。
// 使い方：node tools/sim-ch1.mjs（終われば 0、行き詰まれば 1。たどった会話を順に出す）
import { readFileSync } from 'node:fs';
import { createField } from '../src/core/field.js';
import { InputState } from '../src/core/input.js';
import { createRecord, applyEffects, pickPage } from '../src/core/record.js';
import { mapQuery } from '../src/core/map.js';
import { activeCases, caseState, answer } from '../src/core/mystery.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const world = J('data/world.json'), collision = J('data/collision.json'), ledger = J('data/assets.json');
const maps = Object.fromEntries(world.maps.map((id) => [id, J('data/maps/' + id + '.json')]));
const lines = J('data/dialogue.json').lines, cases = J('data/mysteries.json').cases, books = J('data/books.json').books;
const record = createRecord();
const field = createField({ maps, collision, world, party: ledger.party.filter((p) => p.id === 'nacht' || p.id === 'volt'), record });
const input = new InputState({ buffer: world.inputBuffer });
const Q = Object.fromEntries(Object.keys(maps).map((id) => [id, mapQuery(maps[id], collision)]));
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const run = (ms) => { for (let t = 0; t < ms; t += 1000 / 60) field.update(1000 / 60, input); };
const me = () => field.state.actors[0];
const log = []; let stuck = 0, lastKey = '', sawEnd = false;
const pickPageOf = (pages) => pickPage(record, pages.filter((g) => !g.scene));

function step(dir) {
  input.press(dir); input.release(dir); run(field.stepMs + 20);
  for (let k = 0; k < 20 && (field.state.leaving || field.state.transitionLeft > 0); k++) run(200);
}
function act() { input.action = true; run(50); }
/** 今の地図で、goal(x,y) が true になるマスへの道（向き）。人のマスは通らない */
function pathTo(goal) {
  const m = maps[field.state.mapId], q = Q[m.id], p = me();
  const block = new Set((m.npcs || []).filter((n) => Number.isInteger(n.x)).map((n) => n.x + ',' + n.y));
  const prev = new Map([[p.x + ',' + p.y, null]]), qu = [[p.x, p.y]];
  while (qu.length) {
    const [x, y] = qu.shift();
    if (goal(x, y)) { const out = []; let k = x + ',' + y; while (prev.get(k)) { const [pk, d] = prev.get(k); out.unshift(d); k = pk; } return out; }
    for (const [d, [dx, dy]] of Object.entries(DIRV)) {
      const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
      if (prev.has(nk) || !q.passable(nx, ny) || block.has(nk)) continue;
      if (Math.abs(q.heightAt(nx, ny) - q.heightAt(x, y)) > 1) continue;
      prev.set(nk, [x + ',' + y, d]);
      if (q.exitAt(nx, ny) && !goal(nx, ny)) continue; /* 出口は、ねらった出口のほかは通らない */
      qu.push([nx, ny]);
    }
  }
  return null;
}
/** 地図どうしの道：今の地図から target の地図へ行く最初の出口 */
function exitToward(target) {
  const prev = new Map([[field.state.mapId, null]]), qu = [field.state.mapId];
  while (qu.length) {
    const id = qu.shift();
    if (id === target) { let k = id, first = null; while (prev.get(k)) { first = prev.get(k); k = first[0]; } return first ? first[1] : null; }
    for (const e of maps[id].exits || []) { const to = e.to?.map; if (to && !prev.has(to)) { prev.set(to, [id, e]); qu.push(to); } }
  }
  return null;
}
function readMessage() {
  const m = field.state.message, key = m.dialogue || '';
  const raw = lines[key], ls = Array.isArray(raw) ? raw : Array.isArray(raw?.lines) ? raw.lines : raw ? [raw] : [];
  if (key === 'story.norn.8') sawEnd = true;
  log.push(`${field.state.mapId}｜${key}（${ls.length}行）${ls.some((l) => l.mini) ? '［' + ls.filter((l) => l.mini).map((l) => l.mini).join('・') + '］' : ''}`);
  for (const l of ls) if (l && typeof l === 'object' && l.give && !(l.once && record.flags[l.once])) { applyEffects(record, { ...l.give, flags: l.once ? { [l.once]: true } : {} }); log.push('　ごほうび ' + JSON.stringify(l.give)); } /* 行のごほうび（一度だけ。main.js と同じ） */
  for (const l of ls) if (l && typeof l === 'object' && l.set) for (const [k, v] of Object.entries(l.set)) { if (v) record.flags[k] = true; else delete record.flags[k]; } /* 行の set も、遊ぶ時（main.js）と同じに立てる（2026-12-02：本を開く前の会話 3-book で包みが見つかる） */
  /* 最後の行の go：町へもどらずに次の会話へ（main.js と同じ。ページの戦いはそのまま残る） */
  const go = ls.at(-1)?.go; if (typeof go === 'string' && lines[go]) { field.state.message = { ...field.state.message, dialogue: go }; return; }
  if (ls.at(-1)?.fight && field.state.message) field.state.message.fight = ls.at(-1).fight; /* 会話の行の物語の戦い（町の星獣。main.js と同じ） */
  field.closeMessage(); run(100);
  /* 会話の最後で推理本を開く（then: book:<本>）：地図の本（第1章 v07）は、話を全部聞き・包みを見せ・札を正しく置いて解いたことにして、after の会話へ（2026-12-06） */
  const th = ls.at(-1)?.then, b = typeof th === 'string' && th.startsWith('book:') ? books.find((x) => x.id === th.slice(5)) : null;
  if (b?.map && !record.flags['book.' + b.id + '.solved']) {
    const set = { ['book.' + b.id + '.shown']: true, ['book.' + b.id + '.solved']: true, ['book.' + b.id + '.afterRead']: true, ...(b.alsoSet?.shown || {}), ...(b.alsoSet?.solved || {}) };
    for (const w of b.witnesses) Object.assign(set, { ['book.' + b.id + '.heard.' + w.id]: true }, b.alsoSet?.['heard.' + w.id] || {});
    applyEffects(record, { flags: set }); log.push('推理本：' + b.id + ' を解いた（地図に札4枚）');
    if (b.after) field.state.message = { event: 'book-after', dialogue: b.after, notes: [] };
  }
}

for (let guard = 0; guard < 1500; guard++) {
  if (sawEnd) break;
  if (field.state.message) { readMessage(); stuck = 0; continue; }
  if (field.state.battle) { log.push(`${field.state.mapId}｜戦い ${field.state.battle.battle}（勝ちにする）`); field.endBattle('win'); run(100); continue; }
  /* 推理の手帳：手がかりがそろった物語の事件は、正しい答えを選ぶ */
  const ready = activeCases(cases, record.flags).find((c) => c.story && caseState(c, record.flags).found.length === caseState(c, record.flags).total);
  if (ready) {
    for (let i = 0; i < ready.questions.length; i++) {
      const s = caseState(ready, record.flags); if (s.step < 0) break;
      const r = answer(ready, record.flags, ready.questions[s.step].options.find((o) => o.ok).id);
      if (!r.ok) { log.push('手帳：答えられない ' + (r.wrong || '')); break; }
      applyEffects(record, { flags: r.set });
      if (r.done) { log.push(`手帳：${ready.id} を解いた`); field.state.message = { event: 'mystery:' + ready.id, dialogue: ready.ending, notes: [] }; }
    }
    continue;
  }
  let marks = field.questMarks().filter((k) => k.main && k.x != null);
  /* しるしが無いあいだ（推理の聞きこみ）は、まだ見つけていない手がかりをくれる人・物へ（手帳のヒントと同じ行き先） */
  if (!marks.length) {
    for (const [mid, m] of Object.entries(maps)) for (const e of [...(m.npcs || []), ...(m.events || [])]) {
      if (!e.pages || e.x == null) continue;
      const pg = pickPageOf(e.pages);
      if (!mid.startsWith('norn')) continue; /* 第1章の町（ノルン）の中だけ */
      const clue = pg && Object.entries(pg.set?.flags || {}).some(([k, v]) => /^mys\.norn-elze\.clue\./.test(k) && v && !record.flags[k]);
      const glint = pg && e.sparkle && /^story./.test(e.sparkle.flag) && !record.flags[e.sparkle.flag] && Object.entries(e.sparkle.when?.flags || {}).every(([k, v]) => !!record.flags[k] === v); /* 光っている所（調べると話が進む物） */
      if (clue || glint) marks.push({ map: mid, main: true, x: e.x, y: e.y, clue: true });
    }
    log.push('（手がかり：' + caseState(cases.find((c) => c.id === 'norn-elze'), record.flags).found.map((x) => x.id).join('・') + '）');
    if (marks.length) log.push('（しるし無し：手がかりの所へ ' + marks.map((k) => k.map + ':' + k.x + ',' + k.y).join(' ') + '）');
  }
  const here = marks.find((k) => k.map === field.state.mapId) || marks[0];
  if (!here) { log.push(`行き先のしるしが無い（${field.state.mapId} ${me().x},${me().y}）`); break; }
  const key = `${here.map}:${here.x},${here.y}`;
  stuck = key === lastKey ? stuck + 1 : 0; lastKey = key;
  if (stuck > 40) { log.push(`進めない：しるし ${key}（いま ${field.state.mapId} ${me().x},${me().y}）`); break; }
  if (here.map !== field.state.mapId) {
    const e = exitToward(here.map); if (!e) { log.push('地図の道が無い → ' + here.map); break; }
    const tiles = new Set([0, 1, 2].slice(0, e.span || 1).map((i) => (e.dir === 'left' || e.dir === 'right') ? e.x + ',' + (e.y + i) : (e.x + i) + ',' + e.y));
    const path = pathTo((x, y) => tiles.has(x + ',' + y));
    if (!path) { log.push(`出口 ${e.id} へ行けない（${field.state.mapId}）`); break; }
    for (const d of path) { step(d); if (field.state.message || field.state.mapId !== here.map && field.state.leaving) break; }
    if (!field.state.message && field.state.mapId !== maps[e.to.map]?.id) step(e.dir);
    if (/** @type {any} */ (field.state.message)?.book) { log.push(`${field.state.mapId}｜本をひらいて入る`); field.enter(e.id); run(2000); }
    continue;
  }
  /* しるしのある人・物：となりに立って向いて調べる（踏む出来事は上に乗る） */
  const ev = (maps[here.map].events || []).find((x) => x.x === here.x && x.y === here.y);
  if (ev && ev.trigger === 'step') { const path = pathTo((x, y) => Math.abs(x - ev.x) <= (ev.rx || 0) && Math.abs(y - ev.y) <= (ev.ry || 0)); if (path) path.forEach(step); else { log.push('踏む所へ行けない ' + ev.id); break; } continue; }
  const path = pathTo((x, y) => Object.values(DIRV).some(([dx, dy]) => x + dx === here.x && y + dy === here.y) || (x === here.x && y === here.y));
  if (!path) { log.push(`しるし ${key} のとなりへ行けない`); break; }
  for (const d of path) { step(d); if (field.state.message) break; }
  if (field.state.message) continue;
  const p = me(); const face = Object.entries(DIRV).find(([, [dx, dy]]) => p.x + dx === here.x && p.y + dy === here.y)?.[0];
  if (face) { p.dir = face; }
  act();
}
console.log(log.join('\n'));
console.log(record.flags['story.norn.ended'] ? '\n第1章：終わりまで通った' : '\n第1章：終わりまで行けなかった');
process.exit(record.flags['story.norn.ended'] ? 0 : 1);
