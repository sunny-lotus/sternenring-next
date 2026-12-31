// 家族の会話（2026-11-29 tools/add-household-scenes.cjs。置き方はプロデュース室 A「家に入ったときの一場面」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, run, tap } from './helpers.mjs';
import { InputState } from '../src/core/input.js';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

const d = loadAll();
const dialogue = JSON.parse((await import('node:fs')).readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));

test('家族の会話の家：そろう人は同じ家に重ならず、そろっても入口から扉・人のとなりへ歩いて行ける', () => {
  let n = 0;
  for (const m of Object.values(d.maps)) {
    for (const h of m.homeScenes || []) {
      n++;
      const people = (m.npcs || []).filter((p) => (!p.scene || p.scene === h.id) && !p.night);
      const ids = people.map((p) => p.id); assert.equal(new Set(ids).size, ids.length, `${m.id} ${h.id}：同じ人が二人いる`);
      assert.ok(dialogue.lines['household.' + h.id], `${h.id} の言葉が無い`);
      const block = new Set([...people, ...(m.events || [])].map((p) => p.x + ',' + p.y)), seen = new Set(), sp = m.spawns.default, q = [[sp.x, sp.y]];
      for (const p of people) assert.equal(m.collision[p.y][p.x], '.', `${m.id} ${p.id} が床に立っていない`);
      while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || m.collision[y]?.[x] !== '.' || (block.has(k) && !(x === sp.x && y === sp.y))) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      const near = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has((p.x + dx) + ',' + (p.y + dy)));
      for (const e of m.exits) assert.ok(near(e), `${m.id} ${h.id}：扉 ${e.id} に行けない`);
      for (const p of people) assert.ok(near(p), `${m.id} ${h.id}：${p.id} に話しかけられない`);
    }
  }
  assert.ok(n >= 2);
});

test('家族の会話：家にいるあいだだけそろい、話しかけると始まり、読み終えたら既読。騒ぎのあいだと、条件が無いときは出ない', () => {
  const record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  const input = new InputState({ buffer: d.world.inputBuffer });
  const ids = () => field.view().npcs.map((n) => n.id);
  // ニコの家（HH-F08）は、るすばんの話を聞くまで出ない
  field.warp('norn-house-plaza-07', 3, 5, 'up'); assert.equal(field.state.homeScene, null); assert.ok(!ids().includes('life-st-child'));
  // 騒ぎのあいだ（story.norn.meal があって ended がまだ）は出ない
  record.flags['story.norn.meal'] = true; field.warp('norn-house-plaza-01', 3, 5, 'up'); assert.equal(field.state.homeScene, null);
  record.flags['story.norn.meal'] = false;
  field.warp('norn-house-plaza-01', 3, 5, 'up'); assert.equal(field.state.homeScene, 'HH-F01');
  run(field, input, 1600); assert.equal(Object.values(field.state.emotes).filter((e) => e.type === 'note').length, 1, '読む前は、そろった人の頭に♪が順に出る');
  for (const id of ['life-house04-resident', 'life-keeper-matilda', 'life-st-child', 'life-keeper-edda']) assert.ok(ids().includes(id), id + ' がいない');
  const marks = () => field.view().marks.map((k) => k.id);
  assert.ok(marks().includes('life-house04-resident'), 'まだ読んでいない話のしるしが、家の人の上に出る');
  assert.equal(marks().filter((k) => /life-keeper-|life-st-child/.test(k)).length, 0, 'しるしは一つだけ');
  // 出入りするだけでは始まらない。家の人（フリッツ 1,4）に話しかけると始まる
  assert.equal(field.state.message, null);
  field.warp('norn-house-plaza-01', 2, 4, 'left'); tap(field, input, 'left'); input.pressAction(); run(field, input, 20);
  assert.equal(field.state.message?.dialogue, 'household.HH-F01');
  assert.ok(!record.flags['seen.HH-F01'], '読み終える前に既読にしない');
  field.closeMessage(); assert.equal(record.flags['seen.HH-F01'], true);
  assert.ok(!marks().includes('life-house04-resident'), '読み終えると、しるしは消える');
  assert.ok(ids().includes('life-keeper-matilda'), '読み終えても、家を出るまでそろったまま');
  input.pressAction(); run(field, input, 20); assert.equal(field.state.message?.dialogue, 'household.HH-F01'); field.closeMessage(); // 家にいるあいだは、家の人も同じ話（いつもの言葉は、入り直してから）
  tap(field, input, 'up'); tap(field, input, 'left'); input.pressAction(); /* 歩いて（ワープは入り直しになる） */ run(field, input, 20); assert.equal(field.state.message?.dialogue, 'household.HH-F01', '読み終えたあとも、来た人（マティルダ）に話しかけると、家にいるあいだはもう一度読める'); field.closeMessage();
  assert.ok(!field.view().marks.some((k) => k.id === 'life-keeper-matilda'), 'もう一度読めるときは、しるしは出さない');
  // 家を出ると、元の場所（店）の人にもどる。もう一度入っても、読んだ話は出ない
  field.warp('norn-room-ea-01', 5, 4, 'up'); assert.equal(field.state.homeScene, null); assert.ok(ids().includes('life-keeper-matilda'));
  field.warp('norn-house-plaza-01', 3, 5, 'up'); assert.equal(field.state.homeScene, null); assert.ok(!ids().includes('life-keeper-matilda'));
  // るすばんの話を聞いたあとなら、ニコの家にそろう
  record.flags['life.house10-resident'] = true; field.warp('norn-house-plaza-07', 3, 5, 'up'); assert.equal(field.state.homeScene, 'HH-F08');
  for (const id of ['life-house10-resident', 'night-town-south-01', 'night-town-east-02', 'life-st-child']) assert.ok(ids().includes(id), id + ' がいない');
  // F08 を読み終えたあと、母（イーダ）がいるあいだは、ニコに話しても「お母さんは買い物」などのいつもの言葉に戻らない（セレナがいても）。家を出て入り直すと、いつもの言葉
  field.setParty(['nacht', 'volt', 'serena'].map((id) => [...d.ledger.party, ...d.ledger.cast].find((p) => p.id === id)));
  field.warp('norn-house-plaza-07', 2, 4, 'left'); input.pressAction(); run(field, input, 20); assert.equal(field.state.message?.dialogue, 'household.HH-F08'); field.closeMessage(); assert.equal(record.flags['seen.HH-F08'], true);
  input.pressAction(); run(field, input, 20); assert.equal(field.state.message?.dialogue, 'household.HH-F08', '読み終えても、母がいるあいだのニコは同じ話'); field.closeMessage();
  field.warp('norn-house-plaza-07', 3, 5, 'up'); assert.equal(field.state.homeScene, null); field.warp('norn-house-plaza-07', 2, 4, 'left'); input.pressAction(); run(field, input, 20); assert.match(field.state.message?.dialogue || '', /^life.house10-resident/, '入り直すと、いつものニコ'); field.closeMessage();
  assert.ok(!ids().includes('night-town-south-01'), '入り直すと、イーダはいつもの通りへ');
});

test('家族の会話20話：話す人はみなその家にそろう（仲間の行は member）。エルゼの回は異変のあと、ナハト・ヴォルトの回は二人がいないと出ない', () => {
  const all = Object.values(d.maps).flatMap((m) => (m.homeScenes || []).map((h) => ({ m, h })));
  assert.equal(all.length, 20);
  for (const { m, h } of all) {
    const here = new Set((m.npcs || []).filter((p) => (!p.scene || p.scene === h.id) && !p.night).map((p) => p.id));
    for (const l of dialogue.lines['household.' + h.id].lines) if (!l.member) assert.ok(here.has(l.npc), `${h.id}：${l.who} がいない`);
    for (const l of dialogue.lines['household.' + h.id].lines) if (l.member) assert.ok((h.party || []).includes(l.member), `${h.id}：${l.member} が話すのに隊列の条件が無い`);
  }
  const record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  field.warp('norn-house-plaza-13', 4, 5, 'up'); assert.equal(field.state.homeScene, 'HH-F07');
  record.flags['story.norn.meal'] = true; record.flags['story.norn.alarm'] = true; record.flags['story.norn.ended'] = true;
  field.warp('norn-house-plaza-13', 4, 5, 'up'); assert.equal(field.state.homeScene, null, '異変のあと、エルゼはいない（ended を帰還とみなさない）');
  field.warp('norn-house-street-02', 5, 5, 'up'); assert.equal(field.state.homeScene, null, 'オットーの回は物語の前だけ');
  field.warp('norn-room-so-02', 6, 7, 'up'); assert.equal(field.state.homeScene, 'HH-S01');
  field.setParty([d.ledger.party.find((p) => p.id === 'nacht')]); field.warp('norn-room-so-02', 6, 7, 'up'); assert.equal(field.state.homeScene, null, 'ヴォルトがいないと出ない');
});
