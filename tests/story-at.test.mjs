import test from 'node:test';
import assert from 'node:assert/strict';
import { setStoryAt, storyNow, STORY_STEPS, STORY_LABELS, FLAG_STEP, ERDE_POINTS } from '../src/core/story-at.js';
import { readFileSync, readdirSync } from 'node:fs';

const done = () => ({ 'story.norn.meal': true, 'story.norn.alarm': true, 'story.norn.saved': true, 'story.norn.asked': true, 'story.norn.witness': true, 'story.norn.cloth': true, 'story.norn.chase': true, 'story.norn.merchant': true, 'story.norn.gate': true,
  'mys.norn-elze.open': true, 'mys.norn-elze.clue.p1': true, 'mys.norn-elze.q.who': true, 'mys.norn-elze.solved': true, 'mys.norn-elze.migrated2': true, 'book.norn-elze.heard.w1': true, 'story.erde.road': true, 'story.erde.won': true, 'prologue.seen': true });

test('物語の初めに戻すと、謎を解いた旗も消える（オットーが「俺が行く」と言わない。2026-12-02 サニー）', () => {
  const f = done(); assert.equal(setStoryAt(f, 'before'), true);
  assert.deepEqual(Object.keys(f).sort(), ['mys.norn-elze.migrated2', 'prologue.seen']);
});

test('「布を見つけた」に戻すと、それまでの手掛かりは残し、解けた・答えた問い・門・西の道は消える', () => {
  const f = done(); setStoryAt(f, 'cloth');
  assert.ok(f['mys.norn-elze.clue.p1'] && f['book.norn-elze.heard.w1'] && f['story.norn.cloth']);
  assert.ok(!f['mys.norn-elze.solved'] && !f['mys.norn-elze.q.who'] && !f['story.norn.gate'] && !f['story.norn.chase'] && !f['story.erde.road']);
});

test('「追跡」に戻すと、謎は解けたまま、門（追いかけた後）とエルデの旗は消える', () => {
  const f = done(); setStoryAt(f, 'chase');
  assert.ok(f['mys.norn-elze.solved'] && f['story.norn.chase'] && !f['story.norn.gate'] && !f['story.norn.ended']);
  assert.ok(!f['story.erde.road'] && !f['story.erde.won']);
});

test('知らない区切りは何もしない', () => {
  const f = done(); assert.equal(setStoryAt(f, 'nope'), false); assert.deepEqual(f, done());
});

test('いまの物語の時（開発者メニューで印をつける所）', () => {
  assert.equal(storyNow({}), 'before');
  const f = done(); assert.equal(storyNow(f), 'road'); // done() は森の道まで
  setStoryAt(f, 'saved'); assert.equal(storyNow(f), 'saved');
});

test('物語の時を変えて読み直した後、「物語の時：〜にしました」と知らせる（呼び名は開発者メニューの札と同じ）', () => {
  for (const k of ['before', ...STORY_STEPS, 'solved', ...Object.keys(ERDE_POINTS)]) assert.ok(STORY_LABELS[k], k);
  const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8'), m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const [k, v] of Object.entries(STORY_LABELS)) assert.ok(ui.includes("['" + k + "', '" + v + "']"), k);
  assert.ok(m.includes("record.store['sr-dev-story-note'] = String(m.value)") && m.includes("delete record.store['sr-dev-story-note']"));
});

test('「話を聞く」に戻すと、謎は始まったまま、聞き込みの手掛かり（目撃・商人・門・包み）は消える', () => {
  const f = { ...done(), 'mys.norn-elze.clue.witness': true, 'mys.norn-elze.clue.tray': true, 'mys.norn-elze.clue.gate': true };
  setStoryAt(f, 'asked');
  assert.ok(f['mys.norn-elze.open'] && f['mys.norn-elze.clue.p1'] && f['story.norn.asked']);
  for (const k of ['mys.norn-elze.clue.witness', 'mys.norn-elze.clue.tray', 'mys.norn-elze.clue.gate', 'story.norn.merchant', 'book.norn-elze.heard.w1', 'story.norn.witness']) assert.ok(!f[k], k);
});

test('どの旗がどの区切りで立つか（FLAG_STEP）が、data の set と食い違わない', () => {
  const S = STORY_STEPS, own = {};
  const files = ['dialogue.json', ...readdirSync(new URL('../data/maps/', import.meta.url)).filter((n) => n.endsWith('.json')).map((n) => 'maps/' + n)];
  const step = (k) => k.startsWith('story.norn.') && S.includes(k.slice(11)) ? k.slice(11) : null;
  const walk = (o) => {
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (!o || typeof o !== 'object') return;
    const w = (o.when && o.when.flags) || {}, set = o.set && (o.set.flags || o.set);
    if (set && typeof set === 'object') {
      const steps = Object.keys(set).filter((k) => set[k] && step(k)).map(step), gates = Object.keys(w).filter((k) => w[k] && step(k)).map(step);
      for (const [k, v] of Object.entries(set)) {
        if (!v || step(k) || !/^(story\.norn\.|mys\.norn-elze\.|book\.norn-elze\.)/.test(k)) continue;
        const o2 = steps.length ? steps.sort((a, b) => S.indexOf(b) - S.indexOf(a))[0] : gates.length ? S[Math.min(S.indexOf(gates.sort((a, b) => S.indexOf(b) - S.indexOf(a))[0]) + 1, S.length - 1)] : null;
        if (o2 && (!own[k] || S.indexOf(o2) < S.indexOf(own[k]))) own[k] = o2;
      }
    }
    Object.values(o).forEach(walk);
  };
  for (const f of files) walk(JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')));
  assert.deepEqual(own, FLAG_STEP);
});

test('「謎を解いた」（布の後・追跡の前）：手掛かりがそろい、謎が解けている。オットーに話すと追跡が始まる所', () => {
  const f = {}; assert.equal(setStoryAt(f, 'solved'), true);
  assert.ok(f['story.norn.cloth'] && !f['story.norn.chase'] && f['mys.norn-elze.solved'] && f['mys.norn-elze.clue.tray'] && f['story.norn.merchant'] && !f['story.norn.gate']);
  assert.equal(storyNow(f), 'solved');
  setStoryAt(f, 'cloth'); assert.ok(!f['mys.norn-elze.solved'] && f['mys.norn-elze.clue.tray']); assert.equal(storyNow(f), 'cloth');
  const g = done(); setStoryAt(g, 'solved'); assert.ok(!g['story.erde.road'] && !g['story.norn.chase']);
});

test('謎が解けた後の手記の目当ては「オットーに知らせる」（「推理の手帳で考えて」は出さない）', async () => {
  const { questList } = await import('../src/core/quests.js');
  const q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const goal = (f) => questList(f, q, [], []).find((e) => e.kind === 'main').goal;
  const f = {}; setStoryAt(f, 'cloth'); assert.equal(goal(f), '地図に出来事を置いて、エルゼの行方を考える');
  setStoryAt(f, 'solved'); assert.equal(goal(f), 'オットーに知らせる');
  setStoryAt(f, 'chase'); assert.notEqual(goal(f), 'オットーに知らせる');
});

test('先へ飛んだ時は、その時までの手掛かりがそろう（手記が「1／3」のままにならない）', () => {
  const f = {}; setStoryAt(f, 'cloth');
  assert.ok(f['mys.norn-elze.open'] && f['mys.norn-elze.clue.witness'] && f['story.norn.merchant'] && f['mys.norn-elze.clue.tray'] && !f['mys.norn-elze.solved'] && !f['story.norn.gate']);
});

test('どの物語の時でも、手記の目当てがその時に合う（「終わったあと」で「西門を出て」と出ない）', async () => {
  const { questList } = await import('../src/core/quests.js');
  const q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const main = (at) => { const f = {}; setStoryAt(f, at); return questList(f, q, [], []).find((e) => e.kind === 'main'); };
  assert.match(main('ended').goal, /銀鹿亭/, '章の終わりのあとは、銀鹿亭へ（v07 CH1-06A。2026-12-06）');
  { const f = {}; setStoryAt(f, 'ended'); f['scene.day01'] = true; assert.equal(questList(f, q, [], []).find((e) => e.kind === 'main').state, 'done', '宿で夕飯の場面を見たら、手記の第1章は終わり'); }
  assert.equal(main('chase').goal, '横丁を抜けて西門へ。門の外の森の道を追う');
  let last = -1; for (const at of ['before', ...STORY_STEPS.slice(0, 6), 'solved', 'chase', ...Object.keys(ERDE_POINTS), 'ended']) { const n = main(at).done.length; assert.ok(n >= last, at); last = n; }
});

test('西の森の途中（森の道・跡・敵を退けた・追いついた）へ飛べ、いまの所の印もそこにつく。手記の目当ても進む', async () => {
  const { questList } = await import('../src/core/quests.js');
  const q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const goals = [];
  for (const at of Object.keys(ERDE_POINTS)) { const f = done(); setStoryAt(f, at); assert.equal(storyNow(f), at); assert.ok(f['story.norn.chase'] && !f['story.norn.ended'] && !f['story.erde.won']); goals.push(questList(f, q, [], []).find((e) => e.kind === 'main').goal); }
  assert.notEqual(goals[0], goals[goals.length - 1], goals.join(' / ')); // 敵を退けた は手記の段ではないので、跡を見つけた と同じ目当てでよい
  const g = {}; setStoryAt(g, 'caught'); setStoryAt(g, 'road'); assert.ok(g['story.erde.road'] && !g['story.erde.trace']); // もどる時は先の旗を消す
});

test('どの物語の時でも（終わったあと以外）、物語の羽根ペンの印がどこかに一つはある（次に行く所が分かる）', async () => {
  const { pickPage } = await import('../src/core/record.js');
  const maps = readdirSync(new URL('../data/maps/', import.meta.url)).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL('../data/maps/' + n, import.meta.url), 'utf8')));
  for (const at of ['before', ...STORY_STEPS.slice(0, 6), 'solved', 'chase', ...Object.keys(ERDE_POINTS)]) {
    const f = {}; setStoryAt(f, at); const marks = [];
    for (const m of maps) for (const e of [...(m.events || []), ...(m.npcs || [])]) { if (!e.pages) continue; const p = pickPage({ flags: f }, e.pages); if (p?.mark && /^(story|mystery)./.test(String(p.dialogue || ''))) marks.push(e.id); /* 解いたあとの約束は mystery.norn-elze.ending（v07） */ }
    assert.ok(marks.length > 0, at + ' に物語の印が無い');
  }
});

test('プロローグは歴史・出典・章題・町と祭りの情景まで（2026-12-02 相談稿。ナハトが足を止める所は本編）', () => {
  const p = JSON.parse(readFileSync(new URL('../data/prologue.json', import.meta.url), 'utf8'));
  const t = p.lines.map((l) => l.text);
  assert.equal(t[0], '人々は、災いから世界を守るため、空に星環を築いた。');
  assert.equal(t[2], 'ノルンの星環祭'); assert.equal(p.lines[2].style, 'title');
  assert.equal(t[t.length - 1], '笛の音に、屋台の呼び声が重なる。');
  assert.ok(!t.some((x) => /ナハト|ヴォルト|足を止め/.test(x)));
});

test('本編導入（2026-12-02 相談稿）：ナハトが足を止める所から。名前は呼ばれた後から。箱を寄せる→客が並ぶ→手伝いの依頼→見本→ミニゲーム。見出しだけの行は無い', () => {
  const L = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8')).lines['story.norn.1-3'].lines;
  const mi = L.findIndex((l) => l && l.mini); const pre = L.slice(0, mi); const T = (l) => (typeof l === 'string' ? l : l.text);
  assert.equal(T(pre[0]), '石畳を歩いていたナハトが、ふと足を止めた。');
  assert.ok(!pre.some((l) => /^――/.test(T(l))), '見出しだけの行');
  const who = (t) => pre.find((l) => typeof l === 'object' && l.text === t)?.who;
  assert.equal(who('二本だな。ちょうど焼けたところだ'), '店主'); assert.equal(who('エルゼの分も焼いてるよ。もうちょい待ちな'), '店主');
  assert.equal(who('私も、そろそろ一本食べたいな'), '娘'); assert.equal(who('ありがとう、オットーさん'), 'エルゼ');
  assert.equal(who('台の横へ頼む。悪いな、手が離せなくて'), 'オットー');
  const at = (t) => pre.findIndex((l) => T(l) === t);
  assert.ok(at('男が店先に下ろした木箱を、通りを歩く人がよけていく。') < at('二人が木箱を台の横へ運ぶ間に、店先には新たな客が並び始めていた。'));
  assert.ok(at('二人が木箱を台の横へ運ぶ間に、店先には新たな客が並び始めていた。') < at('兄さんたち、仕上げを手伝ってくれないか？　手間賃は出す'));
  assert.ok(pre.find((l) => T(l) === '二人が木箱を台の横へ運ぶ間に、店先には新たな客が並び始めていた。').act?.length, '客が並ぶ動き');
  assert.ok(L.slice(mi).some((l) => T(l) === 'この通りを行った先だ。銀色の鹿の看板が目印だ'), 'ミニゲームの後：v07 の食事で銀鹿亭を案内'); assert.equal(L.at(-1).go, 'story.norn.4'); assert.equal(T(L.at(-1)), 'エルゼは赤茶の二本線が入った布の包みを抱え、通りへ出ていった。');
  assert.equal(T(pre[pre.length - 1]), 'じゃあ、こっちへ来て。仕上げ方を教えるね', '作者「仕上げ方を教えるねのあとにミニゲーム」（2026-12-02 シナリオ室の差分）');
  assert.ok(!L.some((l) => ['次は三本だ', '人気店だな', 'この三本は、そちらのお客さんにお願い'].includes(T(l))), '本編の配膳見本とミニゲーム後の旧3行は外した');
});

test('第1章の導入〜食事に、見出しだけの行（――〜――）が無い（2026-12-02 相談記録の確認事項）', () => {
  const L = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8')).lines['story.norn.1-3'].lines;
  assert.ok(!L.some((l) => /^――.*――$/.test(typeof l === 'string' ? l : l.text || '')));
});

test('名前を知る前の手記の目当てに「オットー」「エルゼ」を出さない（2026-12-02 相談記録）', async () => {
  const { questList } = await import('../src/core/quests.js');
  const q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const f = {}; setStoryAt(f, 'before');
  const m = questList(f, q, [], []).find((e) => e.kind === 'main');
  assert.ok(!/オットー|エルゼ/.test(m.goal), m.goal); assert.equal(m.goal, '串焼きの屋台の店主に話しかける');
});

test('プロローグ：読点で終わる行は、次の行と一続き（次が出ても薄くしない）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("x.classList.toggle('age1', k === 1 && !/、$/.test((x.textContent || '').trim()));"));
  const p = JSON.parse(readFileSync(new URL('../data/prologue.json', import.meta.url), 'utf8')).lines.map((l) => l.text);
  assert.ok(p.some((t) => t.endsWith('、')), '読点で終わる行がある（白と銀の旗が、風にはためき、）');
});
