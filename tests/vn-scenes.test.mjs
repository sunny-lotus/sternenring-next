// 第1章の1〜3をビジュアルノベルの形に（2026-12-01 サニー「123まではもっとビジュアルノベルに！」・v02「1〜3は背景と立ち絵を見せるビジュアルノベル形式」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolveTalk, isScene } from '../src/core/talk.js';

const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
const VN = ['story.norn.1-3', 'story.norn.4', 'story.norn.5', 'story.norn.5b', 'story.norn.6a', 'story.norn.6b', 'story.norn.6m', 'story.norn.6c-cloth', 'story.norn.6c-tray', 'story.norn.6c-7'];

test('2 交流・3 事件と推理の場面は、はじめの行に背景（絵か field）があり、ノベルの画面で開く', () => {
  for (const k of VN) {
    const lines = resolveTalk(D.lines[k], { party: ['nacht', 'volt'] });
    assert.ok(lines[0].bg, k + ' のはじめの行に bg');
    assert.ok(lines[0].bg === 'field' || existsSync(new URL('../' + lines[0].bg, import.meta.url)), k + ' の背景の絵がある');
    assert.ok(isScene(lines), k + ' はノベルの画面');
  }
});

test('4 探索（森）は歩く形のまま（背景を敷かない）。5 決戦（追いつく・戦闘後）は絵の場面（v07 ED13、2026-12-06）', () => {
  const VN = new Set(['story.erde.5', 'story.erde.6b', 'story.erde.7']);
  for (const k of Object.keys(D.lines).filter((k) => k.startsWith('story.erde.'))) {
    const v = D.lines[k], ls = Array.isArray(v) ? v : v.lines || [];
    assert.equal(ls.some((l) => l && l.bg), VN.has(k), k);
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

test('1〜3 は一続き（v07）：串焼きから戻ってこない人まで町へもどらず、推理本「エルゼはどこへ」（地図に出来事を置く）が開く。解いて閉じると、連れて帰る約束（2026-12-06）', async () => {
  const { bookState, mapAnswer, mapCards, mapHint } = await import('../src/core/book-puzzle.js');
  const books = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books, b = books.find((x) => x.id === 'norn-elze');
  assert.ok(b && b.story && !b.skill && b.map, '物語の本・技なし・地図の本');
  const flags = { 'story.norn.meal': true }, seen = []; let key = 'story.norn.1-3', opened = null;
  for (let g = 0; g < 20 && key; g++) { seen.push(key); const ls = resolveTalk(D.lines[key], { party: ['nacht', 'volt'] }), e = ls[ls.length - 1]; for (const [k, v] of Object.entries(e.set || {})) flags[k] = v; if (e.then) opened = e.then; key = e.go || e.fight?.after || null; }
  assert.deepEqual(seen, ['story.norn.1-3', 'story.norn.4', 'story.norn.5', 'story.norn.5b', 'story.norn.6a']);
  assert.equal(opened, 'book:norn-elze');
  const right = Object.fromEntries(b.map.cards.map((c) => [c.id, c.at]));
  assert.equal(mapCards(b, flags).length, 0, '話を聞く前は札が無い');
  assert.equal(mapHint(b, flags), '少し離れたところにも、人はいないかな', '見つけていない門番');
  for (const w of b.witnesses) Object.assign(flags, { ['book.norn-elze.heard.' + w.id]: true }, b.alsoSet['heard.' + w.id]);
  assert.equal(mapCards(b, flags).length, 4);
  assert.equal(mapHint(b, flags), 'この包みに心当たりがないか、聞いてみよう');
  assert.equal(mapAnswer(b, flags, right).why, 'more', '包みをオットーに見せるまで正解にしない');
  Object.assign(flags, { 'book.norn-elze.shown': true }, b.alsoSet.shown);
  assert.equal(mapAnswer(b, flags, { ...right, c3: 's4', c4: 's3' }).say, '誰が、どこで見た出来事だったか、もう一度確かめよう', '西門前の通りと西門を取りちがえた');
  const r = mapAnswer(b, flags, right); assert.ok(r.ok); Object.assign(flags, r.set, b.alsoSet.solved);
  assert.ok(flags['mys.norn-elze.solved'] && flags['story.norn.merchant'] && flags['story.norn.witness'] && flags['mys.norn-elze.clue.tray'] && flags['story.norn.cloth'], '物語の旗もそろう（手記・オットー・路地の包みは出さない）');
  assert.ok(bookState(b, flags).solved);
  assert.equal(b.after, 'mystery.norn-elze.ending');
  const en = resolveTalk(D.lines[b.after], { party: ['nacht', 'volt'] }); assert.ok(en.at(-1).set['story.norn.chase'] && (!en.at(-1).go || en.at(-1).go === 'story.norn.go-west') && !en.at(-1).goto, '約束のあと、店前で操作に戻る（西門へ自動で移さない。続くのはヴォルトの吹き出しだけ：CH1-04A）');
  assert.ok(!D.lines['story.norn.3-hub'], '行き先を選ぶ形は使わない');
});
test('行き先の選択・次の会話へ続ける仕組み（main.js）', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('#msg.choosing::after { content: none; }'), '選ぶ時は ▼ を出さない');
  assert.ok(main.includes('if (!vnOn && Object.values(field.state.cast).some((c) => c.t < 1))'), 'ノベルの形では、見えない動きを待たない');
  for (const s of ["msgBox.classList.toggle('choosing', !!l?.choose && chooseOf(l).length > 0);", 'const goTalk = (', "if (e?.go) { goTalk(e.go);", "if (e?.then === 'notebook') setTimeout(() => notebook.open(), 350);", "if (msgLines[msgAt]?.choose && chooseOf(msgLines[msgAt]).length) { input.takeAction(); return true; }"]) assert.ok(main.includes(s), s);
});

test('背景は美術室の第1章ノベルの背景4（店先・路地・荷車のそば・星獣の通り）。旗は会話のあと（asked＝6a の終わり、chase＝託したあと。シナリオ室 STORY-CH1-NOVEL-QUEST）', () => {
  const bg = (k) => resolveTalk(D.lines[k], { party: ['nacht', 'volt'] })[0].bg;
  const NB = 'assets/backdrops/novel/';
  for (const [k, f] of [['story.norn.1-3', 'bg_otto_stall'], ['story.norn.5', 'bg_beast_street'], ['story.norn.6m', 'bg_cart_street'], ['story.norn.3-alley', 'bg_back_alley'], ['story.norn.3-book', 'bg_back_alley'], ['story.norn.6c-7', 'bg_otto_stall']]) assert.equal(bg(k), NB + f + '.webp', k);
  const end = (k) => { const ls = resolveTalk(D.lines[k], { party: ['nacht', 'volt'] }); return ls[ls.length - 1]; };
  assert.ok(!end('story.norn.5').set?.['story.norn.asked'] && end('story.norn.6a').set?.['story.norn.asked']);
  assert.ok(end('mystery.norn-elze.ending').set?.['story.norn.chase'], 'v07：連れて帰る約束（本のあと）で追跡が始まる');
  const Q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const goals = JSON.stringify(Q); assert.ok(goals.includes('"オットーの話を聞く"') && goals.includes('"近くの人に話を聞き、包みをオットーに見せる"'));
});

test('星獣の場面：まん中に星獣の絵（仮・戦いの絵をなめらかに大きく。サニー「仮で、ドットではなく」）。姿を消す行で消える', () => {
  const ls = [...resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] }), ...resolveTalk(D.lines['story.norn.5b'], { party: ['nacht', 'volt'] })];
  const on = ls.findIndex((l) => l.fig), off = ls.findIndex((l) => l.fig === '');
  assert.ok(on >= 0 && off > on && ls[off].text.includes('走り去った'), 'シナリオ室の救助の文（2026-12-02）：はじめの行から星獣、最後の退避の行で消える');
  assert.ok(existsSync(new URL('../' + ls[on].fig, import.meta.url)));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<img class="vnfig" alt="" hidden>') && /#novel \.vnfig \{[^}]*image-rendering: auto;/.test(html), 'なめらかに拡大（ドットにしない）');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("if (vnOn && typeof l?.fig === 'string' && !leaving) setFig(l.fig);") && main.includes("novel.classList.remove('trio'); setFig('');"));
});

test('ノベルの形：キャラをアップに・動き（左右から入る・話しはじめにはずむ・驚くと大きく・息）。動き：少なくでは止める（サニー「もう少しキャラをアップにするのと、動きをつけて欲しい」）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const r of ['#novel.vn .seat { height: 170vh; bottom: -78vh; }', '@keyframes vn-hop', '@keyframes vn-jump', '@keyframes vn-in-l', '@keyframes vn-breathe',
    '@media (prefers-reduced-motion: reduce) { #novel.vn .seat, #novel.vn .seat.enter, #novel.vn .seat.hop, #novel.vn .seat.jump { animation: none; } }',
    'body.calm #novel.vn .seat, body.calm #novel.vn .seat.enter, body.calm #novel.vn .seat.hop, body.calm #novel.vn .seat.jump { animation: none; }']) assert.ok(html.includes(r), r);
  assert.ok(!/@keyframes vn-[a-z-]+ \{[^}]*transform/.test(html), '動きは translate・scale で（暗くする transform とぶつけない）');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("seat.classList.add(l?.face === 'surprise' ? 'jump' : 'hop')") && main.includes("seat.classList.add('enter')"));
});

test('町の人の立ち絵（美術室のエルゼ・ヘルガ）：ノベルの場面の行に actor と顔があり、絵が台帳にある。まん中の席に出る。オットーは絵柄を直した v02、ルッツは年齢を直した v03', () => {
  const A = JSON.parse(readFileSync(new URL('../data/assets.json', import.meta.url), 'utf8')).assets;
  for (const id of ['elze', 'helga']) { const p = A.find((a) => a.id === 'portrait.' + id); assert.ok(p && existsSync(new URL('../' + p.body, import.meta.url)), id); for (const f of Object.values(p.faces)) assert.ok(existsSync(new URL('../' + f.file, import.meta.url)), f.file); }
  for (const [id, v] of [['otto', 'v02_絵柄調整'], ['lutz', 'v03_ルッツ年齢']]) { const p = A.find((a) => a.id === 'portrait.' + id); assert.ok(p && existsSync(new URL('../' + p.body, import.meta.url)) && p.sourceArt.includes(v), id + '：' + v + ' を使う'); } /* 2026-12-05 ルッツは丸顔・中年の v03（サニー「修正版は完成」） */
  const ls = resolveTalk(D.lines['story.norn.1-3'], { party: ['nacht', 'volt'] });
  const el = ls.filter((l) => l.who === 'エルゼ'); assert.ok(el.length >= 5 && el.every((l) => l.actor === 'elze'));
  assert.ok(el.filter((l) => l.face === 'smile').length <= 2, '笑いっぱなしにしない');
  assert.ok(resolveTalk(D.lines['story.norn.3-alley'], { party: ['nacht', 'volt'] }).filter((l) => l.who === 'ヘルガ').every((l) => l.actor === 'helga' && l.face === 'troubled'));
  const ot = ls.filter((l) => l.who === 'オットー'); assert.ok(ot.length >= 5 && ot.every((l) => l.actor === 'otto')); assert.ok(ot.filter((l) => l.face === 'smile').length <= 2);
  assert.equal(resolveTalk(D.lines['story.norn.6c-7'], { party: ['nacht', 'volt'] }).find((l) => l.text === '俺も行く').face, 'serious');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("filter((id) => order.includes(id) && portraitOf(id))") && main.includes("npcOn = a; novel.classList.add('trio');"));
  assert.ok(html.includes('<div class="seat npc empty" data-side="center">') && html.includes('#novel.vn .seat.npc { display: block;'));
});

test('推理本「エルゼはどこへ」（v07）：場面の絵と包みの絵がある。門番は名札なしで奥に小さく（さわって見つける）。札4枚は4つの場所に1枚ずつ、門は枠と印で門の前の通りと見分ける', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  for (const f of [b.scene.image, b.map.item.img]) assert.ok(f && existsSync(new URL('../' + f, import.meta.url)), String(f));
  assert.deepEqual(b.witnesses.map((w) => w.who), ['ルッツ', 'ヘルガ', '門番']); assert.ok(b.witnesses[2].hidden && b.scene.people.w3);
  assert.deepEqual(b.map.cards.map((c) => c.at).sort(), b.map.spots.map((p) => p.id).sort(), '場所ごとに札が1枚');
  for (const c of b.map.cards) assert.ok(b.witnesses.some((w) => w.id === c.from), c.id);
  assert.equal(b.map.spots.filter((p) => p.gate).length, 1);
  assert.ok(b.witnesses[2].text.endsWith('らしい。'), '門番の話は「らしい」のまま（直接見たことにしない）');
});
test('ミステリーページ「エルゼはどこへ」：証言は、さわった人から出る吹き出しで一人ずつ（サニー 2026-12-02「タップすると吹き出しでセリフが出て、他の人をタップすると前の人は消えて…」）。右の頁に証言をならべない', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  assert.equal(b.talkBubbles, true);
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const s of ['function talkBubble()', "if (!cur?.scene || !spoke) return '';", 'spoke = who; draw(); }', "+ (cur.talkBubbles ? `<p class=\"bp-rest\">", '<div class="bp-scenewrap">${scene()}${talkBubble()}</div>']) assert.ok(ui.includes(s), s);
  for (const r of ['#bookpz .bp-talk {', '#bookpz .bp-talk::before {', 'body.calm #bookpz .bp-talk { animation: none; }']) assert.ok(html.includes(r), r);
});

test('ミステリーページ：物の特徴の「はい／いいえ」は、色と形の札', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<em class="bp-yn y">はい</em>') && ui.includes('<em class="bp-yn n">いいえ</em>'));
  for (const k of ['#bookpz .bp-yn.y {', '#bookpz .bp-yn.n {']) assert.ok(html.includes(k), k);
});

test('盆は届け物の包みに（2026-12-02 サニー「盆じゃないものがいいなあ」→「届け物の包み」）。屋台のふだんの盆だけ残る', () => {
  const all = ['data/dialogue.json', 'data/mysteries.json', 'data/quests.json', 'data/books.json'].map((f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  const left = all.split('\n').filter((l) => l.includes('盆'));
  assert.ok(left.length <= 2, left.join(' / ')); assert.ok(left.every((l) => l.includes('空の盆を置く') || l.includes('使い終えた盆を彼へ渡した')));
  for (const k of ['エルゼが、届け物の包みを持って出たきり。まだ戻ってこない。', '近くにいた、包みを抱えた人をつかんで。', 'この二本線、うちの布だ。エルゼに持たせた包みだ', 'エルゼは赤茶の二本線が入った布の包みを抱え、通りへ出ていった。', 'じゃあ、頼まれてた届け物、行ってくるね']) assert.ok(all.includes(k), k);
});

test('救助場面（シナリオ室 2026-12-02）：alarm は「星獣だ！」、saved は 5 の最後の退避の行で立つ。食事の終わりは4行、手記の文も', () => {
  const L13 = D.lines['story.norn.1-3'].lines, L4 = D.lines['story.norn.4'].lines, L5 = [...D.lines['story.norn.5'].lines, ...D.lines['story.norn.5b'].lines];
  const t = (l) => (typeof l === 'string' ? l : l.text);
  assert.equal(L13.at(-1).go, 'story.norn.4'); /* v07：食事のあと、エルゼが届け物に出ていく行で 3 へ */ assert.ok(!JSON.stringify(L13).includes('story.norn.alarm'));
  assert.equal(L4.find((l) => t(l).startsWith('星獣だ！')).set['story.norn.alarm'], true);
  assert.ok(!JSON.stringify(L4).includes('story.norn.saved') && L4.some((l) => t(l) === 'ナハト、あの人、荷車に足を挟まれてる！') && L4.at(-1).go === 'story.norn.5');
  assert.equal(D.lines['story.norn.5'].title, '星獣の前へ'); assert.equal(L5.at(-1).set['story.norn.saved'], true); assert.equal(L5.at(-1).go, 'story.norn.6a');
  const Q = JSON.stringify(JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8')));
  for (const k of ['オットーたちと食事をする', '手伝いのお礼に、四人で串焼きを食べた。', '星獣から、荷車のそばに取り残された人を助けた。']) assert.ok(Q.includes(k), k);
});

test('路地の包みの絵（美術室）：拾う行で会話のまん中に出し、オットーが確かめたあとで消す', () => {
  const PF = 'assets/books/norn-elze/parcel.webp'; assert.ok(existsSync(new URL('../' + PF, import.meta.url)));
  const L = D.lines['story.norn.3-book'].lines;
  assert.equal(L[0].fig, PF); assert.equal(L[1].fig, PF);
  assert.equal(L.find((l) => l.text === '店の裏の路地に落ちてた').fig, '');
  assert.equal(D.lines['story.norn.6c-cloth'].lines[0].fig, PF);
});

test('救助の場面：星獣の絵が、ぴたりと止まる行で白く光って止まり、爪を振る行で前へ飛びかかる（figFx）', () => {
  const L5 = [...D.lines['story.norn.5'].lines, ...D.lines['story.norn.5b'].lines];
  assert.equal(L5.find((l) => String(l.text).includes('どうした')).figFx, 'still');
  assert.equal(L5.find((l) => String(l.text).includes('振り下ろされた爪')).figFx, 'lunge');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(m.includes("vnFig.classList.add('fx-' + fx);") && html.includes('@keyframes fx-still') && html.includes('@keyframes fx-lunge'));
});

test('会話を読みこむ時、figFx（まん中の絵の動き）も行に渡す', () => {
  const ls = [...resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] }), ...resolveTalk(D.lines['story.norn.5b'], { party: ['nacht', 'volt'] })];
  assert.ok(ls.some((l) => l.figFx === 'still') && ls.some((l) => l.figFx === 'lunge'));
});

test('救助の場面：星獣が走り去る行（絵を消す行）で、右へ走り去る動きを見せてから消す', () => {
  const L5 = [...D.lines['story.norn.5'].lines, ...D.lines['story.norn.5b'].lines], last = L5.find((l) => l.fig === ''); /* v07：去ったあとに救助の後（03C）が続く */
  assert.ok(last.text.includes('走り去った')); assert.equal(last.fig, ''); assert.equal(last.figFx, 'leave');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("const leaving = /** @type {any} */ (l)?.fig === '' && /** @type {any} */ (l)?.figFx === 'leave' && !vnFig.hidden;") && m.includes('figLeaveT = setTimeout('));
});

test('救助の場面：星獣が飛びかかる行で、ナハトの立ち絵が受け流す動き（seatFx）', () => {
  const ls = [...resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] }), ...resolveTalk(D.lines['story.norn.5b'], { party: ['nacht', 'volt'] })];
  const hit = ls.find((l) => String(l.text).includes('振り下ろされた爪'));
  assert.deepEqual(hit.seatFx, { nacht: 'parry' }); assert.equal(hit.figFx, 'lunge');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(m.includes("seat.classList.add('fx-' + sfx);") && html.includes('@keyframes fx-parry'));
});

test('包みを拾う行：包みの絵が、少し上から落ちてころんと止まる（figFx: drop）', () => {
  for (const k of ['story.norn.3-book', 'story.norn.3-alley', 'story.norn.6c-cloth']) assert.equal(D.lines[k].lines.find((l) => String(l.text).includes('布の包みが落ちている')).figFx, 'drop', k);
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('@keyframes fx-drop'));
});

test('エルゼが出ていく所でも同じ包みの絵：手に取る行で出て、エルゼが話すあいだは胸の前、通りへ出ていく行で右へ去る', () => {
  const L = D.lines['story.norn.1-3'].lines, t = (l) => (typeof l === 'string' ? l : l.text); /* v07：エルゼの出発は 2 の終わり（台本に「手に取る」行は無いので、届け物の言葉で包みが出る） */
  const take = L.find((l) => t(l) === 'じゃあ、頼まれてた届け物、行ってくるね'), go = L.find((l) => t(l) === 'エルゼは赤茶の二本線が入った布の包みを抱え、通りへ出ていった。');
  assert.equal(take.fig, 'assets/books/norn-elze/parcel.webp'); assert.equal(go.fig, ''); assert.equal(go.figFx, 'leave');
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('#novel.vn.trio .vnfig { z-index: 3; height: min(24vh, 21vw); bottom: 31%; }'), '町の人がまん中の時は、胸の前に小さく');
});

test('推理の手帳「エルゼはどこへ」：調べたもの（包み）の見出しの下に、包みの絵', () => {
  const c = JSON.parse(readFileSync(new URL('../data/mysteries.json', import.meta.url), 'utf8')).cases.find((x) => x.id === 'norn-elze');
  assert.equal(c.images.look, 'assets/books/norn-elze/parcel.webp'); assert.equal(c.clues.find((x) => x.id === 'tray').kind, 'look');
});

test('使わなくなった盆の絵（tray.webp）は、写さない・残さない', () => {
  assert.ok(!existsSync(new URL('../assets/books/norn-elze/tray.webp', import.meta.url)));
  assert.ok(!readFileSync(new URL('../assets/books/norn-elze/source.json', import.meta.url), 'utf8').includes('tray.webp'));
});

test('ミステリーページ「エルゼはどこへ」は推理の言葉で（2026-12-05 サニー「組み立てるじゃなくて…推理ゲーム感を出そう」）', () => {
  const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));
  const b = (B.books || B).find((x) => x.id === 'norn-elze');
  assert.equal(b.ruleLabel, '推理'); assert.equal(b.heardWord, '手がかり');
  const words = JSON.stringify(b); assert.ok(!/組み立て|部品/.test(words), '画面に出る字に「組み立て」「部品」を残さない');
});
test('推理の本は、解けたら「推理成功」の判子と「推理のふりかえり」（2026-12-05）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("cur.ruleLabel === '推理' ? '推理<br>成功' : '解けた'"));
  assert.ok(ui.includes("cur.ruleLabel === '推理' ? '推理のふりかえり' : 'ふりかえり'"));
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('#bookpz .bp-seal.deduce i {'));
});

test('星獣の場面を絵でも一大事に：「物が割れ」でオットー・ナハト・ヴォルトが真顔、緊迫の間は背景を暗く（オットーが笑顔のままだった）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const t = readFileSync(new URL('../src/core/talk.js', import.meta.url), 'utf8');
  const l = D.lines['story.norn.4'].lines.find((x) => x.text === '通りの向こうで何かが割れ、悲鳴が上がった。');
  assert.deepEqual(l.faces, { otto: 'serious', nacht: 'serious', volt: 'serious' }); assert.equal(l.music, 'hush');
  assert.ok(t.includes('(line).faces = x.faces'));
  assert.ok(m.includes("const fc = /** @type {any} */ (l)?.faces?.[npcOn]; if (fc) setFace(npcSeat, portraitOf(npcOn), fc);"));
  assert.ok(m.includes("novel.classList.toggle('tense', bgm.hushed || seriousOn);"));
  assert.match(h, /#novel\.tense \.vnbg \{ filter: brightness\(\.55\)/);
});

test('星獣が現れる行：黒い影がせり出して姿が見える（figFx loom）・揺れ・少し止め', () => {
  const l = [...D.lines['story.norn.5'].lines, ...D.lines['story.norn.5b'].lines].find((x) => x.fig === 'battle/img/enemies/sr-beast.png');
  assert.equal(l.figFx, 'loom'); assert.equal(l.fx, 'quake'); assert.ok(l.hold >= 1000);
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(h, /#novel \.vnfig\.fx-loom \{ animation: fx-loom/); assert.equal((m.match(/'fx-drop', 'fx-loom'/g) || []).length, 2, '次の動きの前に消す');
});

test('推理の本「エルゼはどこへ」の場面の絵のルッツも、年齢を直した v03（立ち絵と同じ人に見える）', () => {
  const s = JSON.parse(readFileSync(new URL('../assets/books/norn-elze/source.json', import.meta.url), 'utf8'));
  assert.ok(s.files.some((f) => f.file === 'scene.webp' && /本の謎_エルゼはどこへ_v03/.test(f.from || '') && !f.overlay), '美術室の場面の絵（v03：ルッツの年齢を直した v02 に、奥の門番を描きこんだ版）をそのまま'); /* 2026-12-06 v03 */
  { const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((b) => b.id === 'norn-elze'); assert.ok(!B.map.guard && existsSync(new URL('../' + B.map.board, import.meta.url)), '門番は絵の中。地図台の絵がある'); }
  { const tool = readFileSync(new URL('../tools/make-ch1-book.py', import.meta.url), 'utf8'); assert.ok(tool.includes("'本の謎_エルゼはどこへ_v02_ルッツ年齢'") && !tool.includes('alpha_composite'), 'Claude の仮の重ねは消した'); }
});

