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

test('1〜3 は一続き：串焼きから戻ってこない人まで町へもどらず、本の謎「エルゼはどこへ」（荷袋を一つ選ぶ）が開く。解いて閉じると、分かったこと → 追跡を託す（サニー「推理ゲームはあの本の中みたいにして欲しい」）', async () => {
  const { bookState, choose, uniqueAnswer } = await import('../src/core/book-puzzle.js');
  const books = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books, b = books.find((x) => x.id === 'norn-elze');
  assert.ok(b && b.story && !b.skill && uniqueAnswer(b), '物語の本・技なし・正解は一つ');
  const flags = { 'story.norn.meal': true }, seen = []; let key = 'story.norn.1-3', opened = null;
  for (let g = 0; g < 20 && key; g++) { seen.push(key); const ls = resolveTalk(D.lines[key], { party: ['nacht', 'volt'] }), e = ls[ls.length - 1]; for (const [k, v] of Object.entries(e.set || {})) flags[k] = v; if (e.then) opened = e.then; key = e.go || null; }
  assert.deepEqual(seen, ['story.norn.1-3', 'story.norn.4', 'story.norn.5', 'story.norn.6a', 'story.norn.3-book']);
  assert.equal(opened, 'book:norn-elze');
  { const g = choose(b, flags, 'b4'); assert.ok(g.ok && g.guessed && g.set['book.norn-elze.guessed'], '正しい荷袋なら、話を聞く前でも通る（当たり）。サニー「当てずっぽうでできるのに、システム的にできないの違和感」'); assert.equal(choose(b, flags, 'b1').say, b.needMore, 'まちがいで話も足りない時は、話を聞くよう すすめる'); }
  assert.equal(b.draw, 'bags'); assert.equal(b.objects.length, 6); assert.deepEqual(b.answer.requiredClues, ['cloth', 'shoulder']); assert.deepEqual(b.witnesses.map((w) => w.who), ['ルッツ', 'ヘルガ'], '盆は本に入れない（サニー「お盆見つける必要なくないこれ」）。本の前の会話で見つかる');
  for (const w of b.witnesses) Object.assign(flags, { ['book.norn-elze.heard.' + w.id]: true }, b.alsoSet['heard.' + w.id]);
  assert.equal(choose(b, flags, 'b2').ok, false, '片方に白い布でも、肩に掛けられない荷袋はちがう');
  const r = choose(b, flags, 'b4'); assert.ok(r.ok && !r.guessed, '話がそろってからなら「解けた」'); Object.assign(flags, r.set, b.alsoSet.solved);
  assert.ok(flags['mys.norn-elze.solved'] && flags['story.norn.merchant'] && flags['story.norn.witness'] && flags['mys.norn-elze.clue.tray'], '物語の旗もそろう（手記・オットー）');
  assert.ok(bookState(b, flags).solved);
  assert.equal(b.after, 'mystery.norn-elze.ending');
  const en = resolveTalk(D.lines[b.after], { party: ['nacht', 'volt'] }); assert.equal(en[en.length - 1].go, 'story.norn.6c-7');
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
  assert.ok(!end('mystery.norn-elze.ending').set?.['story.norn.chase'] && end('story.norn.6c-7').set?.['story.norn.chase']);
  const Q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
  const goals = JSON.stringify(Q); assert.ok(goals.includes('"オットーの話を聞く"') && goals.includes('"話を聞き、拾った包みを確かめる"'));
});

test('星獣の場面：まん中に星獣の絵（仮・戦いの絵をなめらかに大きく。サニー「仮で、ドットではなく」）。姿を消す行で消える', () => {
  const ls = resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] });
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

test('物語の本は本棚・手記の本の一覧に出さない。作りは鍵番の観察帳と同じ（上に人、下の板に荷袋6つ。荷袋はコードの絵を重ねる）', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(main.includes('bookList = allBooks.filter((b) => !b.story)') && main.includes("if (String(e?.then || '').startsWith('book:'))"));
  assert.ok(ui.includes('function bagSvg(') && ui.includes("S.objects[o.id]?.svg ? objSvg(") && ui.includes("cur.alsoSet?.['heard.' + who]"));
});

test('町の人の立ち絵（美術室のエルゼ・ヘルガ）：ノベルの場面の行に actor と顔があり、絵が台帳にある。まん中の席に出る。オットーは絵柄を直した v02、ルッツは年齢を直した v03', () => {
  const A = JSON.parse(readFileSync(new URL('../data/assets.json', import.meta.url), 'utf8')).assets;
  for (const id of ['elze', 'helga']) { const p = A.find((a) => a.id === 'portrait.' + id); assert.ok(p && existsSync(new URL('../' + p.body, import.meta.url)), id); for (const f of Object.values(p.faces)) assert.ok(existsSync(new URL('../' + f.file, import.meta.url)), f.file); }
  for (const [id, v] of [['otto', 'v02_絵柄調整'], ['lutz', 'v03_ルッツ年齢']]) { const p = A.find((a) => a.id === 'portrait.' + id); assert.ok(p && existsSync(new URL('../' + p.body, import.meta.url)) && p.sourceArt.includes(v), id + '：' + v + ' を使う'); } /* 2026-12-05 ルッツは丸顔・中年の v03（サニー「修正版は完成」） */
  const ls = resolveTalk(D.lines['story.norn.1-3'], { party: ['nacht', 'volt'] });
  const el = ls.filter((l) => l.who === 'エルゼ'); assert.ok(el.length >= 5 && el.every((l) => l.actor === 'elze'));
  assert.equal(el.find((l) => l.text === 'あつっ').face, 'surprise'); assert.ok(el.filter((l) => l.face === 'smile').length <= 2, '笑いっぱなしにしない');
  assert.ok(resolveTalk(D.lines['story.norn.3-alley'], { party: ['nacht', 'volt'] }).filter((l) => l.who === 'ヘルガ').every((l) => l.actor === 'helga' && l.face === 'troubled'));
  const ot = ls.filter((l) => l.who === 'オットー'); assert.ok(ot.length >= 5 && ot.every((l) => l.actor === 'otto')); assert.ok(ot.filter((l) => l.face === 'smile').length <= 2);
  assert.equal(resolveTalk(D.lines['story.norn.6c-7'], { party: ['nacht', 'volt'] }).find((l) => l.text === '俺も行く').face, 'serious');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("filter((id) => order.includes(id) && portraitOf(id))") && main.includes("npcOn = a; novel.classList.add('trio');"));
  assert.ok(html.includes('<div class="seat npc empty" data-side="center">') && html.includes('#novel.vn .seat.npc { display: block;'));
});

test('ミステリーページ「エルゼはどこへ」：絵は美術室の本物（場面・荷袋6つ）。盆は本に入れず、本の前の会話で見つかる。まだ話を聞いていない人は光る', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  for (const f of [b.scene.image, ...Object.values(b.scene.objects).map((o) => o.detail)]) assert.ok(f && existsSync(new URL('../' + f, import.meta.url)), String(f));
  assert.ok(!Object.values(b.scene.objects).some((o) => o.svg), 'コードの絵は使わない');
  /* 盆は本から外した（サニー 2026-12-01「お盆見つける必要なくないこれ」）：荷袋を組み立てる謎に関わらないので、本を開く前の会話（story.norn.3-book）でナハトが拾い、オットーが確かめる */
  assert.ok(!b.witnesses.some((w) => w.kind === 'thing') && !b.asks && !b.scene.things && !b.scene.people.w3);
  { const pre = resolveTalk(D.lines['story.norn.3-book'], { party: ['nacht', 'volt'] }); assert.ok(pre[0].text.includes('赤茶の二本線が入った布の包みが落ちている') && pre.some((l) => l.who === 'オットー' && l.text.includes('この二本線、うちの布だ'))); const e = pre[pre.length - 1]; assert.equal(e.then, 'book:norn-elze'); assert.ok(e.set['mys.norn-elze.clue.tray'] && e.set['story.norn.cloth']); }
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<h3>見つけた物</h3>') && ui.includes("' bp-new' : ''") && ui.includes("const quote = (t) => (t.startsWith('「') ? t : '「' + t + '」');"));
  assert.ok(html.includes('#bookpz .hit.bp-new rect:first-child {') && html.includes('body.calm #bookpz .hit.bp-new rect:first-child { animation: none; }'));
});

test('ミステリーページ：かくれた手がかりは名札も光も出さない。物語の本では、拡大に はい・いいえ の表を出さない（自分の目で見くらべる）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('if (hid && !done) return `<g class="bp-hidden" data-who="${esc(id)}">') && ui.includes("(cur.story ? '' : Object.keys(cur.traits).map(") && ui.includes('<ul class="bp-asks">') && ui.includes("cur.witnesses.filter((/** @type {any} */ x) => !x.hidden)[Number(e.key) - 1]"));
  assert.ok(html.includes('#bookpz .bp-hidden { cursor: default; }') && html.includes('#bookpz .bp-asks li.ok i {'));
});

test('ミステリーページ「エルゼはどこへ」：できあがった物から選ぶのでなく、部品を選んで荷袋を組み立てる（試作。サニー「パズルみたいに組み合わせるとかは？」）。どの組み合わせにも荷袋の絵があり、正解は一つ', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  const [carry, cloth] = b.build.parts; assert.equal(carry.id, 'carry'); assert.equal(cloth.id, 'cloth');
  let n = 0, hit = 0;
  for (const c of carry.options) for (const k of cloth.options) { const o = b.objects.filter((x) => x.carry === c.v && x.cloth === k.v); assert.equal(o.length, 1, c.v + '+' + k.v); assert.ok(b.scene.objects[o[0].id].detail); n++; if (o[0].id === b.answer.target) hit++; }
  assert.equal(n, 6); assert.equal(hit, 1);
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  for (const s of ['function buildPanel(solved)', "if (cur.build) return `<svg viewBox", "built[pid] = opt.v; sel = builtObj()?.id || null;", "cur = b; built = {}; bRow = -1; spoke = null; sel = null;"]) assert.ok(ui.includes(s), s);
});

test('ミステリーページ「エルゼはどこへ」：証言は、さわった人から出る吹き出しで一人ずつ（サニー 2026-12-02「タップすると吹き出しでセリフが出て、他の人をタップすると前の人は消えて…」）。右の頁に証言をならべない', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  assert.equal(b.talkBubbles, true);
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const s of ['function talkBubble()', "if (!cur?.scene || !spoke) return '';", 'spoke = who; draw(); }', "+ (cur.talkBubbles ? `<p class=\"bp-rest\">", '<div class="bp-scenewrap">${scene()}${talkBubble()}</div>']) assert.ok(ui.includes(s), s);
  for (const r of ['#bookpz .bp-talk {', '#bookpz .bp-talk::before {', 'body.calm #bookpz .bp-talk { animation: none; }']) assert.ok(html.includes(r), r);
});

test('組み立て台は矢印キー・コントローラーの十字でも：↑↓ で段、←→ で部品。印はキーを使ってから出す', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  for (const k of ["else if (cur.build && !solved && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key))", "let bRow = -1;", "(cur.build ? '↑↓ 段・←→ 部品' : '←→ 選ぶ')"]) assert.ok(ui.includes(k), k);
});

test('PC の大きさで見て直した所（2026-12-02）：三人ならぶ時、左右の人は画面の比にかかわらず中に入る。ミステリーページの字は画面の幅に合わせて大きく', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#novel.vn.trio .seat[data-side="left"] { margin-right: max(0px, calc(34vw - 56.67vh)); }') && html.includes('#novel.vn.trio .seat[data-side="right"] { margin-left: max(0px, calc(34vw - 56.67vh)); }'));
  assert.ok(html.includes("font: clamp(14px, 1.45vw, 22px)/1.65 'Klee One'") && /#bookpz \.bp-list small \{[^}]*font-size: \.89em/.test(html));
});

test('物語のミステリーページ：解けたあとのボタンは「つづきへ」（押すと物語の続きへ。読んだあとに開き直した時は「本を閉じる」）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("cur.after && !F()['book.' + cur.id + '.afterRead'] ? 'つづきへ' : '本を閉じる'"));
});

test('組み立て台の部品の絵は美術室の絵（持ち手 長い／短い、白い布 なし／片方／両方）', () => {
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  const imgs = b.build.parts.flatMap((p) => p.options.map((o) => o.img)); assert.equal(imgs.length, 5);
  for (const f of imgs) assert.ok(f && existsSync(new URL('../' + f, import.meta.url)), String(f));
  assert.ok(readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8').includes('(o.img ? (o.crop ? `<svg'));
  for (const o of b.build.parts.find((p) => p.id === 'cloth').options) assert.equal(o.crop, '30 84 132 132', '白い布は結び目のあたりだけを大きく');
});

test('ミステリーページの吹き出し：名前はふちに乗せた札（1行ぶん低い）、顔をかくさないよう胸から下へのびる', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(html.includes('#bookpz .bp-talk b { position: absolute; left: 10px; top: -.95em;'));
  assert.ok(ui.includes('top = (r[1] + r[3] * 0.7) / S.h * 100;') && !ui.includes('style="bottom:'));
});

test('本棚のミステリーページでも、さわった人から吹き出しが出る（表は残る）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("if (!cur?.scene || !spoke) return '';") && !ui.includes("if (!cur?.talkBubbles || !cur.scene || !spoke)"));
});

test('係の人にさわった時も、どの本でも吹き出し', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("else if (who === 'keeper') { spoke = 'keeper'; say = ''; draw(); }"));
});

test('ミステリーページのヒントは、ライオンの顔つきの吹き出し', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<p class="bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub">'));
  assert.ok(html.includes('#bookpz .bp-hintbub {') && existsSync(new URL('../assets/ui/guide/lion_face.webp', import.meta.url)));
});

test('ミステリーページ：返事やヒントが出たら、右の頁をそこまで送る。スマホ横では組み立てた物の絵を小さく', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("if (say || hint >= 0) {") && ui.includes('pg.scrollTop = pg.scrollHeight;'));
  assert.ok(html.includes('@media (max-height: 460px) { #bookpz .bp-zoom .bp-detail { width: 56px; height: 84px; }'));
});

test('エルゼの本：足りない時の返事は、まだ聞いていない人の名前だけを言う', async () => {
  const { choose } = await import('../src/core/book-puzzle.js');
  const b = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((x) => x.id === 'norn-elze');
  const wrong = b.objects.find((o) => o.id !== b.answer.target).id;
  assert.equal(choose(b, {}, wrong).say, 'まだ確かめていない手がかりがある。ルッツとヘルガの話を聞いてみよう。');
  assert.equal(choose(b, { 'book.norn-elze.heard.w2': true }, wrong).say, 'まだ確かめていない手がかりがある。ルッツの話を聞いてみよう。');
  assert.equal(choose(b, { 'book.norn-elze.heard.w1': true }, wrong).say, 'まだ確かめていない手がかりがある。ヘルガの話を聞いてみよう。');
});

test('ミステリーページの返事（ちがう・まだ足りない）も、ライオンの顔つきの吹き出し', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<p class="bp-say bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub">${esc(say)}</span></p>'));
  assert.ok(html.includes('@keyframes bp-say-in') && !html.includes('#bookpz .bp-say { margin: 8px 0 0; padding: 6px 10px;'));
});

test('ミステリーページ：ちがう時は、選んだ物が小さくゆれる（動きをおさえる設定では止まる）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("box.classList.add('bp-miss'); setTimeout(() => box.classList.remove('bp-miss'), 600);"));
  assert.ok(html.includes('@keyframes bp-miss {') && html.includes('body.calm #bookpz.bp-miss * { animation: none !important; }'));
});

test('ミステリーページ：物の特徴の「はい／いいえ」は、色と形の札', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<em class="bp-yn y">はい</em>') && ui.includes('<em class="bp-yn n">いいえ</em>'));
  for (const k of ['#bookpz .bp-yn.y {', '#bookpz .bp-yn.n {']) assert.ok(html.includes(k), k);
});

test('ミステリーページ：聞いた話の表の行に、話した人の顔（場面の絵から切り出す）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('const faceOf = (') && ui.includes('<li class="bp-heard">${faceOf(w.id)}'));
  assert.ok(html.includes('#bookpz .bp-face {'));
});

test('ミステリーページ：解けたあとの「ふりかえり」の行にも、話した人の顔', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("return `<li class=\"bp-heard${ok ? '' : ' bp-miss'}\">${w ? faceOf(w.id) : ''}<span>"));
});

test('ミステリーページ：ふりかえりの印は札（合う／思いちがい）。物語の本のふりかえりにも顔', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('<em class="bp-yn y">合う</em>') && ui.includes('<em class="bp-yn n">思いちがい</em>') && !ui.includes("'✗ 思いちがい'"));
  assert.ok(ui.includes("if (!cur.traits[c]) return `<li class=\"bp-heard\">${w ? faceOf(w.id) : ''}<span>"));
});

test('盆は届け物の包みに（2026-12-02 サニー「盆じゃないものがいいなあ」→「届け物の包み」）。屋台のふだんの盆だけ残る', () => {
  const all = ['data/dialogue.json', 'data/mysteries.json', 'data/quests.json', 'data/books.json'].map((f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  const left = all.split('\n').filter((l) => l.includes('盆'));
  assert.equal(left.length, 2, left.join(' / ')); assert.ok(left.every((l) => l.includes('空の盆を置く') || l.includes('使い終えた盆を彼へ渡した')));
  for (const k of ['エルゼが、届け物の包みを持って出たきり。まだ戻ってこない。', '近くにいた、包みを抱えた人をつかんで。', 'この二本線、うちの布だ。エルゼに持たせた包みだ', '拾った包みを確かめる', 'エルゼは包みを抱えて、通りへ出ていった。', '頼まれてた届け物、行ってくるね']) assert.ok(all.includes(k), k);
});

test('会話のあとに本・手帳を開く時、開くまでのあいだは「話す」を受けない（早押しで同じ会話がくり返さない）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes('if (performance.now() < thenHold || performance.now() < lineHoldUntil) { input.takeAction(); return true; }'));
  assert.ok(m.includes("if (e?.then === 'notebook' || String(e?.then || '').startsWith('book:')) thenHold = performance.now() + 700;"));
});

test('ミステリーページ：足りない返事の時、まだ聞いていない人の頭の上に「？」が出る', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<g class="bp-q" aria-hidden="true">') && ui.includes("box.classList.add('bp-askwho');") && ui.includes('function askWho()') && ui.includes("askWho(); /* ヒントを見た時も"));
  assert.ok(html.includes('#bookpz.bp-askwho .bp-q {') && html.includes('#bookpz .bp-q { opacity: 0;'));
});

test('ミステリーページ：物を選んだ時、「これにする」が見える所まで右の頁を送る', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("else if (sel) { const pg = /** @type {HTMLElement|null} */ (box.querySelector('.bp-right')), b = /** @type {HTMLElement|null} */ (box.querySelector('[data-bp=\"choose\"]'));"));
  assert.ok(ui.includes('if (need > 0) pg.scrollTop += need;'));
});

test('物語のミステリーページ：聞いた話の数のとなりに、話を聞く人の顔（まだの人はうすい）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('const whoRow = (s, ppl) => `<span class="bp-who" aria-hidden="true">${ppl.map(') && ui.includes("${pHeard < ppl.length ? whoRow(s, ppl) : ''}</h3>"), '本棚の本も、そろうまでは顔をならべる');
  assert.ok(html.includes('#bookpz .bp-who .bp-face.off { filter: grayscale(1); opacity: .45; }'));
});

test('救助場面（シナリオ室 2026-12-02）：alarm は「星獣だ！」、saved は 5 の最後の退避の行で立つ。食事の終わりは4行、手記の文も', () => {
  const L13 = D.lines['story.norn.1-3'].lines, L4 = D.lines['story.norn.4'].lines, L5 = D.lines['story.norn.5'].lines;
  const t = (l) => (typeof l === 'string' ? l : l.text);
  const end = L13.findIndex((l) => t(l) === '食べ終えた串を置き、ヴォルトがひと息ついた。'); assert.ok(end > 0);
  assert.equal(L13[end + 2].go, 'story.norn.4'); assert.ok(!JSON.stringify(L13).includes('story.norn.alarm'));
  assert.equal(L4.find((l) => t(l) === '星獣だ！').set['story.norn.alarm'], true);
  assert.ok(!JSON.stringify(L4).includes('story.norn.saved') && L4.some((l) => t(l) === 'ナハト、星獣を頼む！') && L4.some((l) => t(l) === '任せろ'));
  assert.equal(D.lines['story.norn.5'].title, '星獣の前へ'); assert.equal(L5.at(-1).set['story.norn.saved'], true); assert.equal(L5.at(-1).go, 'story.norn.6a');
  const Q = JSON.stringify(JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8')));
  for (const k of ['オットーたちと食事をする', '手伝いのお礼に、四人で串焼きを食べた。', '星獣から、荷車のそばに取り残された人を助けた。']) assert.ok(Q.includes(k), k);
});

test('自動で進む会話（go でつながる）の途中には、手記の通知を出さない。続きの終わりで、いまの段の案内を出す', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes('last = msgAt >= msgLines.length - 1 && !(/** @type {any} */ (l)?.go);'));
  assert.ok(m.includes("const hadQuest = msgNotes.some((n) => /^手記：/.test(String(n)));") && m.includes('const questNow = ('));
});

test('路地の包みの絵（美術室）：拾う行で会話のまん中に出し、オットーが確かめたあとで消す', () => {
  const PF = 'assets/books/norn-elze/parcel.webp'; assert.ok(existsSync(new URL('../' + PF, import.meta.url)));
  const L = D.lines['story.norn.3-book'].lines;
  assert.equal(L[0].fig, PF); assert.equal(L[1].fig, PF);
  assert.equal(L.find((l) => l.text === '店の裏の路地に落ちてた').fig, '');
  assert.equal(D.lines['story.norn.6c-cloth'].lines[0].fig, PF);
});

test('ミステリーページ：長い話の吹き出しは字を少し小さく、組み立て台にかかるなら頭の高さまで上へずらす', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("String(w.text).length > 50 ? ' long' : ''") && ui.includes("t.style.top = Math.max(head, now - over) + 'px';"));
  assert.ok(html.includes('#bookpz .bp-talk.long { font-size: .8em; line-height: 1.38; }'));
});

test('救助の場面：星獣の絵が、ぴたりと止まる行で白く光って止まり、爪を振る行で前へ飛びかかる（figFx）', () => {
  const L5 = D.lines['story.norn.5'].lines;
  assert.equal(L5.find((l) => String(l.text).includes('ぴたりと止まる')).figFx, 'still');
  assert.equal(L5.find((l) => String(l.text).includes('爪を振り下ろした')).figFx, 'lunge');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(m.includes("vnFig.classList.add('fx-' + fx);") && html.includes('@keyframes fx-still') && html.includes('@keyframes fx-lunge'));
});

test('会話を読みこむ時、figFx（まん中の絵の動き）も行に渡す', () => {
  const ls = resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] });
  assert.ok(ls.some((l) => l.figFx === 'still') && ls.some((l) => l.figFx === 'lunge'));
});

test('救助の場面：星獣が走り去る行（絵を消す行）で、右へ走り去る動きを見せてから消す', () => {
  const L5 = D.lines['story.norn.5'].lines, last = L5.at(-1);
  assert.equal(last.fig, ''); assert.equal(last.figFx, 'leave');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("const leaving = /** @type {any} */ (l)?.fig === '' && /** @type {any} */ (l)?.figFx === 'leave' && !vnFig.hidden;") && m.includes('figLeaveT = setTimeout('));
});

test('救助の場面：星獣が飛びかかる行で、ナハトの立ち絵が受け流す動き（seatFx）', () => {
  const ls = resolveTalk(D.lines['story.norn.5'], { party: ['nacht', 'volt'] });
  const hit = ls.find((l) => String(l.text).includes('爪を振り下ろした'));
  assert.deepEqual(hit.seatFx, { nacht: 'parry' }); assert.equal(hit.figFx, 'lunge');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(m.includes("seat.classList.add('fx-' + sfx);") && html.includes('@keyframes fx-parry'));
});

test('包みを拾う行：包みの絵が、少し上から落ちてころんと止まる（figFx: drop）', () => {
  for (const k of ['story.norn.3-book', 'story.norn.3-alley', 'story.norn.6c-cloth']) assert.equal(D.lines[k].lines.find((l) => String(l.text).includes('布の包みが落ちている')).figFx, 'drop', k);
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('@keyframes fx-drop'));
});

test('エルゼが出ていく所でも同じ包みの絵：手に取る行で出て、エルゼが話すあいだは胸の前、通りへ出ていく行で右へ去る', () => {
  const L4 = D.lines['story.norn.4'].lines, t = (l) => (typeof l === 'string' ? l : l.text);
  const take = L4.find((l) => t(l).includes('布の包みを手に取った')), go = L4.find((l) => t(l) === 'エルゼは包みを抱えて、通りへ出ていった。');
  assert.equal(take.fig, 'assets/books/norn-elze/parcel.webp'); assert.equal(L4.find((l) => t(l) === '頼まれてた届け物、行ってくるね').fig, undefined); assert.equal(go.fig, ''); assert.equal(go.figFx, 'leave');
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

test('最後の行に旗（set）がある時、手記の知らせは、その旗も数えた目当てで出す（「（0／3）」と古い数で出ない）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("const questNow = (/** @type {Record<string, boolean>} */ more = {}) => { const flags = { ...record.flags, ...more }"));
  assert.ok(m.includes("/^手記：/.test(String(n)) && /** @type {any} */ (l)?.set ? questNow(/** @type {any} */ (l).set) || n : n"));
});

test('iPhone の Safari だけ、表紙に「全画面で遊ぶには 共有 →「ホーム画面に追加」」の案内（全画面にできる端末・ホーム画面から開いた時は出さない。× で二度と出さない）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(m.includes("if (((ios && !fsCan) || params.get('ioshint') === '1') && !fsApp && !seen)") && m.includes("record.store['sr-ios-home-hint'] = '1'; saver.schedule();"));
  assert.ok(html.includes('body:not(.cover) #ios-home { display: none; }'));
});

test('iPhone を横にした時、左右の切り欠きに本・ミニゲーム・本棚・手帳・会話の箱が入らない（safe-area-inset-left/right）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#bookpz, #kushi, #niwake, #shelf, #notebook, #backlog { padding-left: max(10px, env(safe-area-inset-left)); padding-right: max(10px, env(safe-area-inset-right));'));
  assert.ok(html.includes('#msg { width: min(720px, calc(100% - 32px - env(safe-area-inset-left) - env(safe-area-inset-right))); }'));
});

test('メニュー・戦いのページの枠も、左右の切り欠きをよける', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#battle-overlay { padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); box-sizing: border-box; }'));
  assert.ok(html.indexOf('#battle-overlay { padding-left: env(safe-area-inset-left)') > html.indexOf('#battle-overlay { position: fixed; inset: 0;'), '前の決まりより後ろ');
});

test('スマホ横（背の低い横長）：本棚は2列・ミステリーページは画面いっぱい（2026-12-03）。広い画面の決まりは前のまま', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@media (max-height: 480px) and (min-width: 700px), (min-width: 900px) {') && html.includes('#shelf ul.sh-list { display: grid; grid-template-columns: 1fr 1fr;'));
  assert.ok(html.includes('@media (max-height: 430px) and (min-width: 700px) { #bookpz .bp-book { width: min(1500px, 100%, 215vh); } }'));
  assert.ok(html.includes('#bookpz .bp-book { display: flex; width: min(1500px, 100%, 185vh);'), '広い画面は 185vh のまま');
});

test('ミステリーページ「エルゼはどこへ」は推理の言葉で（2026-12-05 サニー「組み立てるじゃなくて…推理ゲーム感を出そう」）', () => {
  const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));
  const b = (B.books || B).find((x) => x.id === 'norn-elze');
  assert.equal(b.ruleLabel, '推理'); assert.match(b.rule, /推理しよう/); assert.equal(b.heardWord, '手がかり');
  const words = JSON.stringify(b); assert.ok(!/組み立て|部品/.test(words), '画面に出る字に「組み立て」「部品」を残さない');
});

test('推理の本は、解けたら「推理成功」の判子と「推理のふりかえり」（2026-12-05）', () => {
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("cur.ruleLabel === '推理' ? '推理<br>成功' : '解けた'"));
  assert.ok(ui.includes("cur.ruleLabel === '推理' ? '推理のふりかえり' : 'ふりかえり'"));
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('#bookpz .bp-seal.deduce i {'));
});

test('まん中の絵（包みなど）は、最初に持った町の人の物。別の人がまん中に来たら消す（エルゼの包みがオットーの胸に残らない）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("if (!vnFig.hidden) { if (!figHolder) figHolder = a; else if (figHolder !== a) vnFig.hidden = true; }"));
  assert.ok(m.includes("vnFig.src = src; figHolder = '';"), '新しい絵になったら、持ち主を決め直す');
});

test('星獣の場面を絵でも一大事に：「物が割れ」でオットー・ナハト・ヴォルトが真顔、緊迫の間は背景を暗く（オットーが笑顔のままだった）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const t = readFileSync(new URL('../src/core/talk.js', import.meta.url), 'utf8');
  const l = D.lines['story.norn.4'].lines.find((x) => x.text === '通りの向こうで物が割れ、悲鳴が上がる。');
  assert.deepEqual(l.faces, { otto: 'serious', nacht: 'serious', volt: 'serious' }); assert.equal(l.music, 'hush');
  assert.ok(t.includes('(line).faces = x.faces'));
  assert.ok(m.includes("const fc = /** @type {any} */ (l)?.faces?.[npcOn]; if (fc) setFace(npcSeat, portraitOf(npcOn), fc);"));
  assert.ok(m.includes("novel.classList.toggle('tense', bgm.hushed || seriousOn);"));
  assert.match(h, /#novel\.tense \.vnbg \{ filter: brightness\(\.55\)/);
});

test('星獣が現れる行：黒い影がせり出して姿が見える（figFx loom）・揺れ・少し止め', () => {
  const l = D.lines['story.norn.5'].lines.find((x) => x.fig === 'battle/img/enemies/sr-beast.png');
  assert.equal(l.figFx, 'loom'); assert.equal(l.fx, 'quake'); assert.ok(l.hold >= 1000);
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(h, /#novel \.vnfig\.fx-loom \{ animation: fx-loom/); assert.equal((m.match(/'fx-drop', 'fx-loom'/g) || []).length, 2, '次の動きの前に消す');
});

test('推理の本「エルゼはどこへ」の場面の絵のルッツも、年齢を直した v03（立ち絵と同じ人に見える）', () => {
  const s = JSON.parse(readFileSync(new URL('../assets/books/norn-elze/source.json', import.meta.url), 'utf8'));
  assert.ok(s.files.some((f) => f.file === 'scene.webp' && /本の謎_エルゼはどこへ_v02_ルッツ年齢/.test(f.from || '') && !f.overlay), '美術室の直した場面の絵（v02）をそのまま');
  { const tool = readFileSync(new URL('../tools/make-ch1-book.py', import.meta.url), 'utf8'); assert.ok(tool.includes("'本の謎_エルゼはどこへ_v02_ルッツ年齢'") && !tool.includes('alpha_composite'), 'Claude の仮の重ねは消した'); }
});

test('推理の本の吹き出し：段の名前（持ち手）にもかけない・入らなければ字を小さく・話す人が右なら名前の札も右', () => {
  const b = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8'), h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(b.includes('- 50 * unit') && b.includes("t.classList.add('tight')") && b.includes("${cx > 55 ? ' right' : ''}"));
  assert.match(h, /#bookpz \.bp-talk\.tight \{ font-size: \.72em/); assert.match(h, /#bookpz \.bp-talk\.right b \{ left: auto; right: 10px; \}/);
});

test('推理のふりかえり：特徴の横に部品の絵、話は決め手の一文（point）だけ。point は話の中の文そのまま', () => {
  const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8')).books.find((b) => b.id === 'norn-elze');
  for (const [c, t] of Object.entries(B.traits)) { const w = B.witnesses.find((x) => x.clue === c); assert.ok(t.point && w.text.includes(t.point), c); }
  const ui = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('class="bp-trait"') && ui.includes('T.point || w?.text'));
});
