// 串焼き屋の屋台（2026-12-01 作り直し）：肉を選んで焼く → ちょうどで取る → たれか塩 → 注文どおりに渡す。描画に依存しない部分の決まり
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEATS, FLAVORS, cookZone, makeOrder, serveCheck, scoreFor, endSay, COOK_PER_SEC } from '../src/ui/kushiyaki.js';
import { resolveTalk } from '../src/core/talk.js';

test('焼け具合：生焼け → ちょうど → よく焼け → 焦げ。ちょうどまで3秒ほど', () => {
  assert.deepEqual([0.5, 0.8, 1.2, 1.7].map(cookZone), ['raw', 'just', 'done', 'burnt']);
  const sec = 0.7 / COOK_PER_SEC; assert.ok(sec >= 2 && sec <= 4, String(sec));
});

test('注文：肉は鶏・豚・牛、味はたれ・塩。練習は1本ずつ、ふだんは1〜2本', () => {
  let x = 0; const rng = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 50; i++) {
    const s = makeOrder(rng, true), p = makeOrder(rng, false);
    assert.ok(MEATS.includes(s.meat) && FLAVORS.includes(s.flavor)); assert.equal(s.n, 1);
    assert.ok(p.n === 1 || p.n === 2);
  }
});

test('渡す：肉・味・焼け具合が合えば渡せる。合わないときは、何が足りないかを言う', () => {
  const o = { meat: '鶏', flavor: 'たれ', n: 1 };
  assert.deepEqual(serveCheck(o, [{ meat: '鶏', cook: 0.9, flavor: 'たれ' }]), { ok: true, use: [0], why: '' });
  assert.match(serveCheck(o, [{ meat: '豚', cook: 0.9, flavor: 'たれ' }]).why, /鶏がまだ/);
  assert.match(serveCheck(o, [{ meat: '鶏', cook: 0.9, flavor: null }]).why, /たれがまだ/);
  assert.match(serveCheck(o, [{ meat: '鶏', cook: 0.9, flavor: '塩' }]).why, /たれで/);
  assert.match(serveCheck(o, [{ meat: '鶏', cook: 0.5, flavor: 'たれ' }]).why, /生焼け/);
  assert.equal(serveCheck({ ...o, n: 2 }, [{ meat: '鶏', cook: 0.9, flavor: 'たれ' }]).ok, false);
  assert.deepEqual(serveCheck({ ...o, n: 2 }, [{ meat: '鶏', cook: 0.9, flavor: 'たれ' }, { meat: '牛', cook: 1, flavor: '塩' }, { meat: '鶏', cook: 1.2, flavor: 'たれ' }]).use, [0, 2]);
});

test('点数：1本100、ちょうど+50、待たせないほど+最大50、続けて渡すと増える', () => {
  assert.equal(scoreFor(1, 0, 0, 1), 100);
  assert.equal(scoreFor(1, 1, 1, 1), 200);
  assert.equal(scoreFor(2, 2, 0, 1), 300);
  assert.equal(scoreFor(1, 0, 0, 3), 120);
  assert.equal(scoreFor(1, 0, 0, 99), 150, '続けての上乗せは5割まで');
});

test('練習の終わりは「まだ続く」言葉（すぐあとの台本の「助かった」と重ならない）。章のあとは「助かった」', () => {
  assert.doesNotMatch(endSay(false), /助かった/);
  assert.match(endSay(true), /助かった/);
});

test('第1章の交流の会話に、練習の行がある（会話の途中で開く）。オットーの章のあとの会話には「手伝っていくか？」の行', () => {
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  const lines = resolveTalk(D.lines['story.norn.1-3']);
  const i = lines.findIndex((l) => l.mini === 'yatai'); /* 2026-12-02：物語の手伝いは新しい屋台（src/ui/yatai.js）。焼き台ゲームは本棚・オットーの再プレイで */
  assert.ok(i > 0 && i < lines.length - 1);
  assert.ok(resolveTalk(D.lines['story.norn.help-again']).some((l) => l.mini === 'kushiyaki-again'));
});

test('第1章の結末の最後の行は、章の終わりの札（mini: chapter-end）', () => {
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  const lines = resolveTalk(D.lines['story.norn.8']);
  const last = lines[lines.length - 1];
  assert.equal(last.mini, 'chapter-end'); assert.equal(last.chapter, '第1章');
});

test('屋台の音（音楽室の候補 A・仮）：遊びの中で鳴らす音は、みな音の台帳にあり、ファイルもある', async () => {
  const { existsSync } = await import('node:fs');
  const A = JSON.parse(readFileSync(new URL('../data/audio.json', import.meta.url), 'utf8'));
  const ids = new Set(A.sounds.filter((s) => s.id.startsWith('sfx.mini.')).map((s) => s.id));
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  const used = [...src.matchAll(/sfx\('([a-z.]+)'\)/g)].map((m) => 'sfx.mini.' + m[1]).concat(['sfx.mini.grill.loop'], [...src.matchAll(/sfx\(G\.newBest \? '(\w+)' : '(\w+)'\)/g)].flatMap((m) => ['sfx.mini.' + m[1], 'sfx.mini.' + m[2]]), [...src.matchAll(/'(tare|salt|combo|serve)'/g)].map((m) => 'sfx.mini.' + m[1]));
  for (const id of new Set(used)) assert.ok(ids.has(id), id);
  for (const s of A.sounds.filter((x) => x.id.startsWith('sfx.mini.'))) assert.ok(existsSync(new URL('../' + s.path, import.meta.url)), s.path);
  /* 2026-12-05 音楽室の追加（置く音の強弱3種・炭）は聞き比べの B が無い */ const solo = new Set(['sfx.mini.grill.put-weak', 'sfx.mini.grill.put-medium', 'sfx.mini.grill.put-strong', 'sfx.mini.charcoal-pop']); for (const x of solo) { assert.ok(ids.has(x), x); ids.delete(x); }
  assert.equal([...ids].filter((x) => !x.endsWith('.b')).length, 13); assert.equal([...ids].filter((x) => x.endsWith('.b')).length, 13, '聞き比べ用の B もそろっている'); for (const x of ids) if (!x.endsWith('.b')) assert.ok(ids.has(x + '.b'), x + '.b');
});

test('結果のオットーのひとこと：ふつう（約3000点）で「いい手際だ」、上手（約6000点）で「店をまかせたい」（90秒にした分、目安も1.5倍）（tools/sim-kushiyaki.mjs の目安）', async () => {
  const { ottoSay } = await import('../src/ui/kushiyaki.js');
  assert.match(ottoSay(1600), /助かった/);
  assert.match(ottoSay(3000), /いい手際/);
  assert.match(ottoSay(6000), /店をまかせたい/);
});

test('焼く音：まだ読みかけで鳴らせなくても、串があるあいだ次のコマでまた試し、読めたら鳴る。閉じたあとは鳴りださない（2026-12-01 音楽室 revision4）', async () => {
  const { makeSizzle } = await import('../src/ui/kushiyaki.js');
  let ready = false; const plays = []; const stops = [];
  const sound = { play: (id) => { if (!ready) return false; plays.push(id); return true; }, stop: (id) => stops.push(id) };
  const sizzle = makeSizzle(sound, () => 'sfx.mini.grill.loop');
  sizzle(true); sizzle(true);
  assert.equal(plays.length, 0, '読みかけのあいだは鳴らない');
  ready = true; sizzle(true);
  assert.deepEqual(plays, ['sfx.mini.grill.loop'], '読めたら、次のコマで鳴りはじめる');
  sizzle(true); assert.equal(plays.length, 1, '鳴っているあいだは重ねない');
  sizzle(false); assert.ok(stops.includes('sfx.mini.grill.loop'));
  ready = false; const s2 = makeSizzle(sound, () => 'sfx.mini.grill.loop');
  s2(true); s2(false); ready = true;
  assert.equal(plays.length, 1, '先に閉じたら、読めたあとも鳴りださない（試すのはコマが進むときだけ）');
});

test('コントローラー・矢印キーでも遊べる：矢印で印を動かし、Enter（A）で押し、Escape（B）でやめる（練習ではやめない）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.match(src, /arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down'/);
  assert.match(src, /else if \(key === 'enter' \|\| key === ' '\) \{ const b = playBtns\(\)\.find\(\(x\) => idOf\(x\) === cur\); if \(b\) act\(b\);/);
  assert.match(src, /else if \(key === 'escape'\) \{ if \(tut\) \{ leaveTut\(\); return; \} if \(inStory && story\) \{[^}]*\} if \(!story\) \{ close\(\); return; \} \}/);
  assert.match(src, /function act\(b\)/, '指・マウスと同じ働きを使う');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#kushi \.kb-cur \{ outline: 3px solid #c9a34a;/);
});

test('屋台のはじめの頁に、コントローラー・キーの案内（指の画面では出さない）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes("<p class=\"kb-keys\">${firstTime() ? '' : '←→ でむずかしさ・'}A（Enter）で${firstTime() ? 'ライオンと練習' : 'はじめる'}・B（Esc）で閉じる</p>"), 'はじめては「ライオンと練習」、2回目からは「はじめる」（2026-12-05）');
  assert.ok(src.includes(`else if (scene === 'title' && firstTime()) { tut = true;`), 'はじめては Enter でも練習');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.touch-ui #kushi \.kb-keys \{ display: none; \}/);
});

test('屋台の音の聞き比べボタン（音：A/B）は、公開ページ（github.io）では出さない', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /if \(\/\\.github\\.io\$\/\.test\(location\.hostname\)\) document\.documentElement\.classList\.add\('on-public'\);/);
  assert.match(html, /\.on-public #kushi \.kb-ab \{ display: none; \}/);
});

test('ライオンと練習（2026-12-01 サニー「らいおんの説明かチュートリアル簡単なのあるといいかな」）：はじめの頁にボタン、案内はライオン、終えたらはじめの頁へ', async () => {
  const { COACH, TUT_KEY } = await import('../src/ui/kushiyaki.js');
  assert.equal(TUT_KEY, 'sr-mini-kushiyaki-tut');
  for (const k of ['start', 'grill', 'took', 'season', 'next']) { assert.ok(COACH.lion[k], k); }
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.match(src, /data-k="tut">ライオンと練習<\/button>/);
  const fin = src.slice(src.indexOf('function finish()'), src.indexOf("scene = 'end';", src.indexOf('function finish()')));
  assert.ok(fin.includes('if (tut) { tut = false; story = false; tutDone = true;') && fin.includes("store?.setItem(TUT_KEY, '1')") && fin.includes("scene = 'title'; draw(); return;"), '練習を終えたら、覚えて、はじめの頁へ');
  assert.match(src, /assets\/ui\/guide\/lion_face\.webp/);
  assert.ok(!COACH.else, '物語の中の練習もライオンが教える（2026-12-01 サニー「ライオンは串焼きのミニゲームでチュートリアルとして出てくるように」）');
});

test('特別なお客さん（2026-12-01 サニー「もう少し楽しみたい」）：本番だけ、8秒たってから、急ぎ約15%・大口約10%', async () => {
  const { specialOf, SPECIAL } = await import('../src/ui/kushiyaki.js');
  assert.equal(specialOf(() => 0, 20000, true), null, '練習には来ない');
  assert.equal(specialOf(() => 0, 5000, false), null, 'はじまってすぐは来ない');
  assert.equal(specialOf(() => 0.1, 20000, false), 'rush');
  assert.equal(specialOf(() => 0.2, 20000, false), 'big');
  assert.equal(specialOf(() => 0.5, 20000, false), null);
  let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const c = { rush: 0, big: 0, none: 0 }; for (let i = 0; i < 4000; i++) c[specialOf(rng, 20000, false) || 'none']++;
  assert.ok(c.rush > 450 && c.rush < 750 && c.big > 250 && c.big < 550, JSON.stringify(c));
  assert.equal(SPECIAL.rush.mul, 1.5); assert.equal(SPECIAL.big.n, 3);
});

test('ライオンの練習のあとのひとことで、特別なお客さん（急ぎ・大口）を知らせる', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes('ときどき「急ぎ」や「大口」のお客さんも来るよ'));
});

test('結果に、渡した急ぎ・大口のお客さんの数も出す（いたときだけ）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes("if (c.sp === 'rush') G.rushN = (G.rushN || 0) + 1; else if (c.sp === 'big') G.bigN = (G.bigN || 0) + 1;"));
  assert.ok(src.includes("G.rushN ? '急ぎ ' + G.rushN + '組' : ''"));
});

test('屋台の絵（美術室 2026-12-01）：串（肉3×焼け具合4）・味の重ね・肉の印・お客さん5人・焼き台2つ・板・背景が assets/mini/kushiyaki にある', async () => {
  const { existsSync } = await import('node:fs');
  const { ZONE_ART } = await import('../src/ui/kushiyaki.js');
  const A = (f) => existsSync(new URL('../assets/mini/kushiyaki/' + f, import.meta.url));
  const miss = [];
  for (const m of ['chicken', 'pork', 'beef']) { for (const z of Object.values(ZONE_ART)) if (!A(`skewer_${m}_${z}.webp`)) miss.push(`skewer_${m}_${z}`); if (!A(`meat_${m}.webp`)) miss.push('meat_' + m); }
  for (const f of ['flavor_sauce', 'flavor_salt', 'customer_regular_01', 'customer_regular_02', 'customer_regular_03', 'customer_hurry', 'customer_bulk', 'grill_normal', 'grill_bright', 'serving_board', 'festival_background']) if (!A(f + '.webp')) miss.push(f);
  assert.deepEqual(miss, []);
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('skewerSvg'), 'コードで描いていた仮の串は消した');
});

test('屋台を開いたら、絵を全部（26枚）先に読む。その名前はみなファイルがある', async () => {
  const { existsSync } = await import('node:fs');
  const { ART_FILES } = await import('../src/ui/kushiyaki.js');
  assert.equal(ART_FILES.length, 26);
  assert.deepEqual(ART_FILES.filter((f) => !existsSync(new URL('../assets/mini/kushiyaki/' + f, import.meta.url))), []);
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes('preloadArt(); /* 絵も、開いたときに読む */'));
});

test('はじめの頁：串の絵のならび（背の低い画面では出さない）、聞き比べの札は右上（キーの案内に重ならない）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!src.includes('kb-deco') && !html.includes('kb-deco'), '串のかざりは、絵つきの手順に替えた（2026-12-02）');
  assert.match(html, /#kushi \.kb-ab \{ position: absolute; right: 12px; top: 10px;/);
});

test('結果の格（オットーのひとことと同じ目安）と、渡した串のならび（8本まで。12本だとスマホ横で折り返した 2026-12-01）', async () => {
  const { rankOf, ottoSay, SOLD_SHOW } = await import('../src/ui/kushiyaki.js');
  assert.equal(rankOf(0), '見習い'); assert.equal(rankOf(2700), '一人前'); assert.equal(rankOf(5200), '屋台の名人');
  for (const sc of [0, 2699, 2700, 5199, 5200, 9000]) assert.equal(rankOf(sc) === '屋台の名人', ottoSay(sc) === '店をまかせたいくらいだ');
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes('G.sold.slice(0, SOLD_SHOW).map(')); assert.equal(SOLD_SHOW, 8);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#kushi .kb-sold { display: flex; flex-wrap: nowrap;/); /* 折り返さない（片寄らない） */
});

test('結果の数（渡したお客さん・ちょうど・焦がした）は項目ごとに折り返す。言葉のまん中で切れない（2026-12-01 PC で「焦がした／串1本」と切れていた）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes('<p class="kb-rest kb-stats"><span>渡したお客さん'));
  assert.ok(src.includes('<span>ちょうど焼けた串 ${G.just}本</span>'));
  assert.ok(src.includes('<span>焦がした串 ${G.burnt}本</span>'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#kushi .kb-stats span { display: inline-block; white-space: nowrap;'));
});

test('物語の中の流れ：ライオンの説明の頁 → ライオンと練習 → 本番（はじめ！・そこまで！の合図、エルゼが吹き出しで声かけ）。マリオパーティの説明の画面を参考（サニー 2026-12-01）', async () => {
  const { BRIEF, ELZE } = await import('../src/ui/kushiyaki.js');
  assert.equal(BRIEF.steps.length, 4); assert.ok(BRIEF.rule && BRIEF.tip && BRIEF.hello && BRIEF.ready);
  for (const k of ['start', 'serve', 'combo', 'just', 'burnt', 'rush', 'big', 'left', 'last']) assert.ok(ELZE[k], k);
  assert.ok(!ELZE.miss, 'まちがえた時はお客さんの言葉を見せる（エルゼの吹き出しと同じ所なので）');
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  for (const s of ["scene = inStory ? 'brief' : again ? 'ask' : 'title'", "if (inStory && story) { story = false; pracDone = true;", "if (G && !story && !tut) { G.elze = ELZE[k];", "G.over = 900; G.banner = 'そこまで！'", "banner: story ? '' : 'はじめ！'", 'data-k="sprac"', 'data-k="sreal"']) assert.ok(src.includes(s), s);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const r of ['#kushi .kb-steps {', '#kushi .kb-banner {', '#kushi .kb-elze {', 'body.calm #kushi .kb-banner, body.calm #kushi .kb-elze { animation: none; }']) assert.ok(html.includes(r), r);
});

test('むずかしさ：物語は やさしい だけ。あとからは3つから選べる。どのレベルも、はじめはゆっくりで、だんだん忙しくなる（サニー 2026-12-01）', async () => {
  const { levelAt, LEVEL_NAME, specialOf } = await import('../src/ui/kushiyaki.js');
  assert.deepEqual(Object.keys(LEVEL_NAME), ['easy', 'normal', 'hard']);
  const e0 = levelAt('easy', 0), e1 = levelAt('easy', 40000), n0 = levelAt('normal', 0), n1 = levelAt('normal', 20000), n2 = levelAt('normal', 50000), h = levelAt('hard', 30000);
  assert.equal(e0.slots, 1); assert.equal(e1.slots, 2); assert.equal(e1.two, 0); assert.equal(e1.rush + e1.big, 0); assert.ok(e1.cook < n0.cook && e1.wait > n2.wait, 'やさしい：ゆっくり焼けて、長く待ってくれる');
  assert.ok(n0.slots < n1.slots && n0.two < n1.two && n1.two <= n2.two && n0.wait >= n1.wait && n1.wait >= n2.wait, 'ふつう：だんだん忙しく');
  assert.equal(n0.rush + n0.big, 0, 'はじめは特別なお客さんが来ない');
  assert.ok(h.cook > n2.cook && h.wait < n2.wait && h.two > n2.two);
  assert.equal(specialOf(() => 0, 20000, false, e1), null); assert.equal(specialOf(() => 0.05, 20000, false, n1), 'rush');
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  for (const s of ["const level = () => (inStory || story ? 'easy' : pickLevel());", "if (!story && i >= L.slots) { G.spawn[i] = 1000; return; }", 'data-lv="${k}"']) assert.ok(src.includes(s), s);
});

test('見て分かる案内（サニー 2026-12-01「吹き出しがあると分かりやすい。テキストだけでは情報はキャッチできない」）：ライオンの言葉は顔からの吹き出し、練習では次に押す所が光る。動き：少なくでは点滅しない', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8'), nw = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('<span class="kb-bub">${esc(G.say)}</span>') && src.includes("const CUE = /** @type {Record<string, string>} */ ({ start: 'meat', grill: 'grill', took: 'flav', season: 'cust', next: 'meat' });") && src.includes("el.classList.add('cue')"));
  assert.ok(!src.includes("'ライオン「' +"), '名前とかぎかっこの文にしない');
  assert.ok(nw.includes('<span class="nw-bub">') && nw.includes("G.q[0]?.mark === m ? ' cue' : ''"));
  for (const r of ['#kushi .kb-bub, #niwake .nw-bub {', '#kushi .cue, #niwake .cue {', 'body.calm #kushi .cue, body.calm #niwake .cue { animation: none; }']) assert.ok(html.includes(r), r);
});

test('合図と吹き出しは、毎コマ描き直しても見える：入る動きに「始まってからの時間」を渡す（渡さないとずっと透明だった。2026-12-01）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('<div class="kb-banner" style="animation-delay:-${') && src.includes('<div class="kb-elze" style="animation-delay:-${') && src.includes("el.style.animationDelay = '-' + Math.round(G.t % 1800) + 'ms'"));
  assert.ok(html.includes('animation: kb-banner-in .25s ease-out both;') && html.includes('animation: kb-elze-in .2s ease-out both;'));
});

test('屋台は90秒・3つの波（サニー 2026-12-02「ミニゲーム短いのかな……ちょっと物足りない」）：はじめはならし、まん中、後半（合図のあと）がいちばん忙しい。やさしいでも後半は3人', async () => {
  const { PLAY_MS, RUSH_AT, levelAt, ELZE, BRIEF } = await import('../src/ui/kushiyaki.js');
  assert.equal(PLAY_MS, 90000); assert.equal(RUSH_AT, 45000); assert.ok(BRIEF.rule.includes('90秒') && ELZE.busy);
  for (const lv of ['easy', 'normal', 'hard']) { const a = levelAt(lv, 5000), b = levelAt(lv, 30000), c = levelAt(lv, 80000); assert.ok(a.slots <= b.slots && b.slots <= c.slots && a.two <= b.two && b.two <= c.two && a.wait >= b.wait && b.wait >= c.wait, lv + '：だんだん忙しく'); }
  assert.deepEqual([levelAt('easy', 5000).slots, levelAt('easy', 30000).slots, levelAt('easy', 60000).slots], [1, 2, 3]);
  assert.equal(levelAt('easy', 80000).rush + levelAt('easy', 80000).big, 0, 'やさしいに特別なお客さんは来ない');
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes("G.banner = 'ここから大いそがし！'") && !src.includes('60秒'));
});

test('エルゼの吹き出しと、お客さんの一言は重ならない：吹き出しが出ているあいだ一言は出さず、まちがえた時は吹き出しを消してお客さんの言葉を見せる', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.ok(src.includes(": G.elze ? '' : esc(G.say || '')}</p></div>`") && src.includes("G.combo = 0; if (G) G.elze = ''; sfx('miss'); return; }"));
});

test('物語の結果の頁は絵で：格のはしご（3段）・渡した串・エルゼの顔つきの吹き出し（2026-12-02）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('${rankLadder(G.score)}${soldRow()}<div class="kb-says"><span class="face"'));
  assert.ok(!src.includes('<p><b>エルゼ</b>「${endSay(false)}」</p>'));
  for (const k of ['#kushi .kb-ladder {', '#kushi .kb-says {']) assert.ok(html.includes(k), k);
});

test('本棚の屋台の結果も格のはしご。古い札（kb-rank・nw-rank）の決まりは残さない', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('<h2>${G.score} 点</h2>${rankLadder(G.score)}${soldRow()}'));
  for (const k of ['kb-rank', 'nw-rank']) assert.ok(!html.includes(k) && !src.includes(k), k);
});

test('本棚の屋台の結果：オットーの言葉も顔つきの吹き出し', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('<div class="kb-says otto"><span class="face"') && !src.includes('<p><b>オットー</b>「'));
  assert.ok(html.includes('#kushi .kb-says.otto .face {'));
});

test('本棚の屋台のはじめの頁も、文ではなく絵つきの手順（物語の説明の頁と同じ物）', () => {
  const src = readFileSync(new URL('../src/ui/kushiyaki.js', import.meta.url), 'utf8');
  assert.equal(src.split('${stepsHtml()}').length - 1, 2);
  assert.ok(src.includes("if (scene === 'title') { box.innerHTML = briefCard(`") && !src.includes('金の印が出たら取って、たれか塩。注文どおりに'));
});

test('屋台：スマホ横では、注文の札の下にエルゼの吹き出しの場所をあける', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@media (max-height: 460px) { #kushi .kb-custs { padding-bottom: 26px; } }'));
});

test('屋台の結果の頁（スマホ横）：上の小さい見出しを消して、画面に収める', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@media (max-height: 460px) { #kushi .kb-card:has(.kb-ladder) .kb-chap { display: none; }'));
});
