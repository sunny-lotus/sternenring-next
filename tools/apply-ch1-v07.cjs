// 第1章を台本 v07（完成版）に合わせる（2026-12-06 夜 サニー「台本が出来上がったので寝ている間に作っておいてね」）。
// 元：制作共有/production/claude/scenario/第1章_全6パート_制作台本_完成版_v07.md（世界観・シナリオ室）。
// 今の第1章は v02（tools/apply-ch1-v02.py）で作ってある。演出（背景・立ち絵・表情・動き）は生かし、文と流れだけを v07 にそろえる。
// 作業キュー 778-1〜 を上から。何度流しても同じ結果。使い方：<node> tools/apply-ch1-v07.cjs
const fs = require('fs'), path = require('path');
const DP = path.join(__dirname, '..', 'data', 'dialogue.json');
const D = JSON.parse(fs.readFileSync(DP, 'utf8'));
const SRC = 'production/claude/scenario/第1章_全6パート_制作台本_完成版_v07.md';
const txt = (l) => (typeof l === 'string' ? l : l?.text || '');
const say = (who, actor, face) => (text, extra = {}) => ({ who, actor, face, text, ...extra });
const N = say('ナハト', 'nacht', 'normal'), Ns = say('ナハト', 'nacht', 'smile');
const V = say('ヴォルト', 'volt', 'normal'), Vs = say('ヴォルト', 'volt', 'smile');
const O = say('オットー', 'otto', 'normal'), Os = say('オットー', 'otto', 'smile');
const E = say('エルゼ', 'elze', 'normal'), Es = say('エルゼ', 'elze', 'smile');
let changed = 0;
const replaceText = (L, from, to) => { const i = L.findIndex((l) => txt(l) === from); if (i < 0) return; L[i] = typeof L[i] === 'string' ? to : { ...L[i], text: to }; changed++; };

// ---- 778-1　1 導入・2 交流（CH1-01B・02A・02C） ----
{
  const S = D.lines['story.norn.1-3'], L = S.lines;
  // 02A：紙を巻く描写は 12/5 の屋台の変更でなくなった（ED01）。追加の串は箱運びの前に受け取る（ED02）
  replaceText(L, 'エルゼは串焼きに紙を巻き、持ち手を客へ向けて差し出した。', 'エルゼは焼き上がった串を受け取り、待っていた客へ渡した。');
  replaceText(L, '客と入れ替わるように、木箱を抱えた男が店先へやってきた。', '店主が二人に追加の串を渡すと、客と入れ替わるように、木箱を抱えた男が店先へやってきた。');
  replaceText(L, 'エルゼは注文に返事をしながら、焼き上がった串に次々と紙を巻いていく。', 'エルゼは注文に返事をしながら、客へ串を渡していく。');
  // 02C：ミニゲームのあと（手間賃・食事・名前・銀鹿亭の案内・二人の関係・エルゼの出発）
  const mi = L.findIndex((l) => l && typeof l === 'object' && l.mini);
  const after = L[mi + 1], act = after && typeof after === 'object' ? after.act : undefined;
  // エルゼ・オットーは落ち着いた顔で（笑顔は場面全体で2回まで：サニー「笑いっぱなしにしない」 tests/vn-scenes.test.mjs）
  const C02 = [
    { text: '最後の客を見送り、エルゼがほっと息をついた。', ...(act ? { act } : {}) },
    E('ふう……二人がいてくれて助かったよ'),
    V('見てるより、ずっと忙しいな'),
    E('今日は特にね。いつもは、もう少し落ち着いてるんだけど'),
    O('二人とも、ありがとな。ほら、約束の手間賃だ'),
    Ns('ありがとう。宿代の足しになる'),
    O('それと、串も食ってけ。働いた後の方が、うまいぞ'),
    E('二人とも、こっちに座って。一緒に食べよう'),
    'エルゼが腰掛けの端へ寄り、二人の座る場所を空けた。',
    'オットーは焼き上がった串を皿に盛り、三人の前へ置いた。',
    E('いただきます！'),
    'エルゼは串を一本取り、熱い肉をふうふうと冷ました。',
    'オットーも串を一本取り、焼き台のそばに腰を下ろした。',
    O('そういや、兄さんたち、名前を聞いてなかったな'),
    Vs('俺はヴォルト。こっちはナハト'),
    O('二人とも、祭りを見に来たのか？'),
    V('宿を探してたんですが、ここの匂いにつられまして'),
    O('宿か。銀鹿亭には、もう行ってみたか？'),
    V('いえ、まだ。どの辺ですか？'),
    O('この通りを行った先だ。銀色の鹿の看板が目印だ'),
    Vs('ありがとう。食べたら行ってみます'),
    Ns('ほら、腹ごしらえして正解だったろ'),
    V('その分、しっかり働いたけどな'),
    E('二人って、付き合い長いの？'),
    Ns('まあな。こいつの小言にも慣れたよ'),
    V('慣れるより、聞いてくれよ'),
    'エルゼはくすっと笑い、食べ終えた串を皿に置いた。',
    E('じゃあ、頼まれてた届け物、行ってくるね', { fig: 'assets/books/norn-elze/parcel.webp', figFx: 'drop', se: 'sfx.story.cloth' }),
    O('ああ、頼む。気をつけてな'),
    { text: 'エルゼは赤茶の二本線が入った布の包みを抱え、通りへ出ていった。', fig: '', figFx: 'leave', go: 'story.norn.4' },
  ];
  if (mi >= 0 && S.v07 !== '778-1') { L.splice(mi + 1, L.length - mi - 1, ...C02); changed++; }
  S.source = SRC + '（1 導入・2 交流）'; S.v07 = '778-1';
  // 3 の頭にあった「エルゼの出発」は 2 の終わりへ移した（v07 の順）。4 から外す
  const L4 = D.lines['story.norn.4'].lines;
  const drop = ['四人の食事が終わる。エルゼが、赤茶の二本線の入った布の包みを手に取った。', 'エルゼは包みを抱えて、通りへ出ていった。'];
  const a = L4.findIndex((l) => txt(l) === drop[0]), b = L4.findIndex((l) => txt(l) === drop[1]);
  if (a >= 0 && b >= a) { L4.splice(a, b - a + 1); changed++; }
}


// ---- 778-3　3 事件（CH1-03A 祭りの空気が変わる・03B 町の星獣戦・03C 救助の後） ----
// 町の星獣戦は、今は会話の中の攻防で見せる（物語の戦いにするのは戦闘室と決めてから：作業キュー 778-3b）
{
  const S4 = D.lines['story.norn.4'], L4 = S4.lines;
  const at = (t) => L4.find((l) => txt(l) === t);
  const crash = L4.find((l) => l && l.fx === 'quake'), alarm = L4.find((l) => l && l.set && l.set['story.norn.alarm']);
  const run = L4.find((l) => l && Array.isArray(l.se)), vMove = L4.find((l) => l && l.who === 'ヴォルト' && l.act);
  if (crash && alarm && !S4.v07) {
    const head = L4.slice(0, L4.indexOf(crash));
    S4.lines = [...head,
      { ...crash, text: '通りの向こうで何かが割れ、悲鳴が上がった。' },
      { ...alarm, text: '星獣だ！　なんで町の中に……逃げろ！' },
      { who: 'オットー', actor: 'otto', face: 'serious', text: '門の内側まで来たってのか……？' },
      { text: '通りの奥から、人々が押し寄せるように逃げてきた。', ...(run ? { se: run.se, hold: run.hold } : {}) },
      '逃げる人々の向こうで、大きな獣が低く唸った。',
      'ナハトは立ち上がり、刀の柄に手をかけた。',
      { ...V('ナハト、あの人、荷車に足を挟まれてる！'), face: 'serious' },
      { ...N('あの人を頼む。星獣は俺が引きつける'), face: 'serious', ...(vMove ? { act: vMove.act } : {}), go: 'story.norn.5' },
    ];
    S4.v07 = '778-3'; changed++;
  }
  const S5 = D.lines['story.norn.5'], L5 = S5.lines;
  if (!S5.v07) {
    const first = L5[0], clash = L5.find((l) => l && l.figFx === 'lunge'), still = L5.find((l) => l && l.figFx === 'still'), leave = L5.at(-1);
    S5.lines = [
      { ...first, text: 'ヴォルトが荷車へ駆け寄る。その前へ飛び出し、ナハトが刀を抜いた。' },
      { ...clash, text: '星獣がナハトへ飛びかかる。ナハトが振り下ろされた爪を刀で受け流すと、獣の爪が石畳をかすめた。' },
      V('今、持ち上げる。合図したら足を抜いてくれ！'),
      { ...N('……どうした？'), figFx: still ? still.figFx : 'still' },
      { text: '星獣は牙を収めると、身をひるがえして走り去った。', act: leave.act, fig: '', figFx: 'leave' },
      V('ナハト、助け出したぞ！'),
      N('ああ。星獣は逃げた'),
      'ナハトは獣が去った方へ目を向け、刀を収めた。',
      N('腹ごなしにしては、激しかったな'),
      Vs('もう一本くらい食えそうか？'),
      { ...N('食えるけど、今度こそ宿が先だな'), go: leave.go, set: leave.set },
    ];
    S5.source = SRC + '（3 事件 03A〜C）'; S5.v07 = '778-3'; changed++;
  }
}


// ---- 778-3b　町の星獣を物語の戦いに（CH1-03B。2026-12-06 サニー：GPT との相談の決まりは解除） ----
// 5：抜刀→衝突を見せて戦いへ（ナハトひとり・ヴォルトの救助の声は戦いの中）。5b：戦いのあと「……どうした？」→星獣が去る→救助の後
{
  const S5 = D.lines['story.norn.5'];
  if (S5.v07 === '778-3') {
    const L = S5.lines, first = L[0], clash = L[1], rest = L.slice(3);
    S5.lines = [first, { ...clash, fight: { id: 'norn-beast', battle: 'ch1beast', solo: true, always: true, after: 'story.norn.5b' } }];
    D.lines['story.norn.5b'] = { title: '星獣が去る', source: S5.source, v07: '778-3b',
      lines: [{ ...rest[0], bg: first.bg, fig: first.fig, figFx: 'still' }, ...rest.slice(1)] };
    S5.v07 = '778-3b'; changed++;
  }
}


// ---- 778-4　エルゼの不在とルッツ（CH1-03D） ----
// 推理本の前の「包みを拾う」（3-book）は 778-5 で v07 の本に合わせる。それまでは今の本へ続ける
{
  const S = D.lines['story.norn.6a'];
  if (!S.v07) {
    const L = S.lines, head = L[0], end = L.at(-1);
    const Lu = say('ルッツ', 'lutz', 'troubled');
    S.lines = [head,
      '店先へ戻ると、オットーが通りの向こうを何度も見ていた。',
      { ...O('エルゼを見なかったか？'), face: 'serious' },
      { ...V('まだ戻ってないんですか？'), face: 'serious' },
      { ...O('ああ。届け物に出たきりだ。あの騒ぎに巻き込まれてなきゃいいが……'), face: 'serious' },
      '息を切らした男が、店先へ駆け寄ってきた。',
      { who: '男', actor: 'lutz', face: 'troubled', text: 'オットー、店は無事か？' },
      { ...O('ルッツか。店は大丈夫だ。そっちは？'), face: 'serious' },
      Lu('俺は荷を盗まれた。騒ぎに紛れて、袋ごと持ってかれちまった'),
      { ...O('エルゼが戻らねえんだ。来る途中で見なかったか？'), face: 'serious' },
      Lu('いや、見てねえな。盗人を追って広場まで行ったが、そこで見失っちまって……'),
      { ...V('まず、近くにいる人に話を聞いてみよう'), face: 'serious', go: end.go, set: end.set },
    ];
    S.source = SRC + '（3 CH1-03D）'; S.v07 = '778-4'; changed++;
  }
}


// ---- 778-5　推理本を v07 の形に（CH1-03E 地図と出来事の推理本）・778-6 連れて帰る約束（CH1-03F） ----
// 聞き込み（ルッツ・ヘルガ・背景の門番）→ 包みをオットーに見せる → 出来事の札4枚を地図に置いて答える → 逃げた道が自動で描かれる
{
  const BP = path.join(__dirname, '..', 'data', 'books.json'), BJ = JSON.parse(fs.readFileSync(BP, 'utf8'));
  const b = BJ.books.find((x) => x.id === 'norn-elze');
  if (b && !b.map) {
    for (const k of ['draw', 'build', 'traits', 'answer', 'shelf', 'wrong', 'needMore', 'needMoreWho', 'hints', 'objWord', 'rule', 'keywords']) delete b[k];
    b.objects = [];
    b.type = '地図に出来事を置く推理'; b.source = SRC + '（CH1-03E）'; b.v07 = '778-5';
    b.talkRest = '絵の中の人にさわって、話を聞こう。';
    b.witnesses = [
      { id: 'w1', who: 'ルッツ', text: '荷を盗まれたのは、南門前の通りだ。\n男を追って広場まで行ったが、人波に紛れて見失っちまった。', clue: 'lutz' },
      { id: 'w2', who: 'ヘルガ', text: '西門前の通りで、この包みを拾ったの。', clue: 'helga' },
      { id: 'w3', who: '門番', text: '女を人質にした盗人が、西門を出ていったらしい。', clue: 'gate', hidden: true },
    ];
    b.scene.people.w3 = [1104, 268, 84, 140];
    b.map = {
      top: 425, guard: [1118, 296, 56, 104],
      rule: '近くの人に話を聞き、分かった出来事を地図に置こう',
      empty: '話を聞くと、出来事の札がここに出る。',
      cards: [
        { id: 'c1', text: '荷を盗まれた', from: 'w1', at: 's1' },
        { id: 'c2', text: '男を見失った', from: 'w1', at: 's2' },
        { id: 'c3', text: '包みが落ちていた', from: 'w2', at: 's3' },
        { id: 'c4', text: '人質を連れた男が、西門を出たらしい', from: 'w3', at: 's4' },
      ],
      spots: [
        { id: 's1', label: '南門前の通り', x: 900, y: 722, w: 240, h: 140 },
        { id: 's2', label: '広場', x: 610, y: 548, w: 240, h: 140 },
        { id: 's3', label: '西門前の通り', x: 320, y: 722, w: 240, h: 140 },
        { id: 's4', label: '西門', x: 40, y: 548, w: 240, h: 140, gate: true },
      ],
      item: { from: 'w2', img: 'assets/books/norn-elze/parcel.webp', rect: [1040, 452, 120], label: '拾った包み', known: 'エルゼの包み', say: 'この二本線……エルゼに持たせた包みだ' },
      cardSay: '札を置く場所を、地図でさわろう。',
      holdSay: '包みを持っている。オットーにさわって見せよう。',
      needMore: 'まだ聞いていない話や、確かめていない物があるみたいだ',
      wrong: '誰が、どこで見た出来事だったか、もう一度確かめよう',
      solvedSay: '逃げた道がつながった',
      hints: { hidden: '少し離れたところにも、人はいないかな', item: 'この包みに心当たりがないか、聞いてみよう', talk: '近くの人に話を聞き、分かった出来事を地図に置こう', place: '誰が、どこで見た出来事だったか、もう一度確かめよう' },
    };
    b.alsoSet = {
      'heard.w1': { 'story.norn.merchant': true, 'mys.norn-elze.clue.merchant': true, 'mys.norn-elze.r2.merchant': true },
      'heard.w2': { 'story.norn.witness': true, 'mys.norn-elze.clue.witness': true, 'mys.norn-elze.r2.witness': true },
      'heard.w3': { 'mys.norn-elze.clue.gate': true },
      shown: { 'story.norn.cloth': true, 'mys.norn-elze.clue.tray': true, 'mys.norn-elze.r2.tray': true },
      solved: { 'mys.norn-elze.solved': true, 'mys.norn-elze.q.where': true },
    };
    fs.writeFileSync(BP, JSON.stringify(BJ, null, 2) + '\n'); changed++;
  }
  // 戻ってこない人の最後（ヴォルト「まず、近くにいる人に話を聞いてみよう」）から、そのまま本を開く（路地で包みを拾う場面は v07 に無い：包みはヘルガが拾った）
  const L6 = D.lines['story.norn.6a'].lines, last = L6.at(-1);
  if (last.go === 'story.norn.3-book') { delete last.go; last.then = 'book:norn-elze'; changed++; }
  // 778-6：本を閉じたら「連れて帰る約束」（ナハトの推測・オットーは店で待つ）。店前で操作に戻す
  const E = D.lines['mystery.norn-elze.ending'];
  if (!E.v07) {
    const bg = E.lines[0].bg;
    E.title = '連れて帰る約束'; E.source = SRC + '（CH1-03F）'; E.v07 = '778-6';
    E.lines = [
      { ...N('エルゼが、その男に連れていかれたのかもしれない。西門を確かめよう'), face: 'serious', bg },
      { ...O('エルゼが……。俺も行く。店は後でいい'), face: 'serious' },
      { ...N('エルゼが戻ってきた時、誰もいないと困るだろ。ここで待っててくれ'), face: 'serious' },
      'オットーは言い返しかけたが、通りへ踏み出すのをためらった。',
      { ...O('……分かった。頼む、エルゼを連れて帰ってくれ'), face: 'serious' },
      { ...N('ああ。連れて帰る'), face: 'serious' },
      { text: '二人は店を離れ、西門へ急いだ。', set: { 'story.norn.chase': true } },
    ];
    changed++;
  }
}


// ---- 778-5 の続き：町の人の聞き込み（v02）を止め、オットーに話しかけると推理本を開きなおす ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'norn-inn-street.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  let mc = 0;
  for (const e of [...(M.events || []), ...(M.npcs || [])]) { /* オットーは npcs、町の人は events */
    const before = (e.pages || []).length;
    for (const p of e.pages || []) {
      if (p.dialogue === 'story.norn.3-book') { p.dialogue = 'story.norn.3-again'; mc++; } /* 本を閉じたあと、オットーに話しかけると本を開きなおす */
      if (p.dialogue === 'story.norn.6c-7' && p.when?.flags?.['mys.norn-elze.solved']) { p.dialogue = 'mystery.norn-elze.ending'; mc++; } /* 解いたあと、約束の前に閉じていたら約束から */
    }
    if (e.pages && e.pages.length !== before) mc++;
  }
  if (mc) { fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
  /* 町で本を閉じて歩いた時のルッツ（6m）・ヘルガ（6b）の話も、推理本と同じ v07 の言葉に（聞いた旗は本と同じ） */
  { const L = D.lines['story.norn.6m'].lines; if (!D.lines['story.norn.6m'].v07) { const end = L.at(-1), lu = (t) => ({ who: 'ルッツ', actor: 'lutz', face: 'troubled', text: t }); D.lines['story.norn.6m'].lines = [L[0], lu('荷を盗まれたのは、南門前の通りだ'), { ...lu('男を追って広場まで行ったが、人波に紛れて見失っちまった'), set: end.set }]; D.lines['story.norn.6m'].v07 = '778-5'; changed++; } }
  { const S = D.lines['story.norn.6b'], L = S.lines; if (!S.v07) { const end = L.at(-1); S.lines = [{ ...L[0], text: '西門前の通りで、この包みを拾ったの' , ...(end.set ? { set: end.set } : {}) }]; S.v07 = '778-5'; changed++; } }
  if (!D.lines['story.norn.3-again']) {
    D.lines['story.norn.3-again'] = { title: 'エルゼの行方を考える', source: SRC + '（CH1-03D の最後の行）', v07: '778-5',
      lines: [{ ...V('まず、近くにいる人に話を聞いてみよう'), face: 'serious', bg: D.lines['story.norn.6a'].lines[0].bg, then: 'book:norn-elze' }] };
    changed++;
  }
}


// ---- 778-7・778-8　4 探索（CH1-04A〜D）：横丁→西門の門番→森の入口→C3 側の小道→ブックヌックの入口→通せんぼの魔獣。みな吹き出し（ED13） ----
{
  const sv = (o) => ({ ...o, face: 'serious' });
  const GK = (t) => ({ who: '門番', npc: 'story-gatekeeper', text: t });
  const put = (k, title, part, lines) => { const S = D.lines[k] || (D.lines[k] = { scene: k }); if (S.v07 === '778-7') return; Object.assign(S, { title, source: SRC + '（' + part + '）', v07: '778-7', lines }); delete S.status; changed++; };
  put('story.norn.go-west', '横丁から西門へ', 'CH1-04A', [V('西門なら、この横丁を抜けた方が近いな')]);
  put('story.norn.gate', '西門の門番', 'CH1-04A', [sv(V('すみません。人質を連れた男を追ってきたんですが')), GK('ああ。騎士が二人、後を追っている'), sv(N('男は、どっちへ逃げた？')), GK('村へ続く森の道だ。騎士たちも、そっちへ向かった'), sv(V('ありがとうございます。行こう、ナハト'))]);
  put('story.erde.1', '森の入口', 'CH1-04A', [sv(N('荷を持って、人まで連れてるんだ。まだ追いつける')), V('足跡が残ってないか、見ながら行こう')]);
  put('story.erde.2', '小道を確かめる', 'CH1-04B', [V('ナハト、ちょっと待って。こっちにも道がある'), N('そっちへ入った跡があるのか？'), sv(V('足跡がある。小道の奥へ続いてるな')), N('少し確かめよう。見落として先へ行くのも困る')]);
  put('story.erde.4', '深い森の入口', 'CH1-04C', [V('……木が深いな。向こうの道が、もう見えない'), N('帰り道まで見失うなよ。宿がまた遠くなる'), sv(V('分かってる。まずはエルゼだ'))]);
  put('story.erde.4b', '道が空いた', 'CH1-04D', [V('よし、道が空いた。先へ進もう')]);
  /* 結末の約束のあと、店の前で操作が始まるときにヴォルトの一言（CH1-04A の最初） */
  { const L = D.lines['mystery.norn-elze.ending'].lines, last = L.at(-1); if (typeof last === 'object' && !last.go) { last.go = 'story.norn.go-west'; changed++; } }

  const mp = (id) => path.join(__dirname, '..', 'data', 'maps', id + '.json');
  const edit = (id, fn) => { const M = JSON.parse(fs.readFileSync(mp(id), 'utf8')); if (fn(M)) { fs.writeFileSync(mp(id), JSON.stringify(M, null, 2) + '\n'); changed++; } };
  const note = '第1章 v07「4 探索」（tools/apply-ch1-v07.cjs 778-7。gen-erde-grid.cjs で地図を作り直したら、このスクリプトを流しなおす）';
  /* 西門の門番（固有のちび絵が無いので、名前のない町の人の絵で仮。美術室へ依頼） */
  edit('norn-west-street', (M) => { if (M.npcs.some((n) => n.id === 'story-gatekeeper')) return false; M.npcs.push({ id: 'story-gatekeeper', sprite: 'mob03', tone: '#5a5a6a', x: 4, y: 5, dir: 'down', status: 'provisional', turn: false, note: '西門の門番（' + note + '）。絵は仮' }); return true; });
  /* 森の入口：西門から入ってすぐ（今のまま story-erde-road） */
  /* 小道（CH1-04B）：森の道から南の C3 へ下りる口の手前。前の分かれ道の南（旧 B3 へ）の戦いと、B3 の「奥の森」はやめる */
  edit('erde-forest-east', (M) => { if (M.events.some((e) => e.id === 'story-erde-trace')) return false; M.events.push({ id: 'story-erde-trace', x: 24, y: 16, rx: 3, ry: 1, trigger: 'step', note, pages: [{ when: { flags: { 'story.erde.road': true, 'story.erde.trace': false } }, dialogue: 'story.erde.2', set: { flags: { 'story.erde.trace': true } }, mark: true }, {}] }); return true; });
  edit('erde-forest-fork', (M) => { const n = M.events.length; M.events = M.events.filter((e) => e.id !== 'story-erde-trace'); return M.events.length !== n; });
  edit('erde-b3', (M) => { const n = M.events.length; M.events = M.events.filter((e) => e.id !== 'story-erde-deep'); return M.events.length !== n; });
  /* ブックヌック：入ったところで吹き出し（CH1-04C）。入口の口（南のはしの5マス）の上に、通せんぼの魔獣（CH1-04D）。勝つと消え、記録を読み直しても消えたまま */
  edit('erde-bn1', (M) => {
    let ch = false;
    if (!M.events.some((e) => e.id === 'story-erde-deep')) { M.events.push({ id: 'story-erde-deep', x: 18, y: 28, rx: 2, ry: 0, trigger: 'step', note, pages: [{ when: { flags: { 'story.norn.chase': true, 'story.erde.deep': false } }, dialogue: 'story.erde.4', set: { flags: { 'story.erde.trace': true, 'story.erde.deep': true } }, mark: true }, {}] }); ch = true; }
    M.encounters = M.encounters || [];
    { const old = M.encounters.find((e) => e.id === 'erde-tutorial'); if (old && (old.x !== 21 || old.y !== 23 || old.w !== 3)) { Object.assign(old, { x: 21, y: 23, w: 3 }); ch = true; } } /* 入口の部屋の奥、右上の細い通路を抜けた所（2026-12-06 サニー「いのししは入った瞬間いるのはなんか変」。前は x16 y27 の入口の口） */
    if (!M.encounters.some((e) => e.id === 'erde-tutorial')) { M.encounters.push({ id: 'erde-tutorial', x: 21, y: 23, w: 3, h: 1, battle: 'ch1first', win: { 'story.erde.fought': true }, after: 'story.erde.4b', goneWhen: { flags: { 'story.erde.fought': true } }, symbol: ['battle/img/enemies/sr-norma.png'], note: '通せんぼの魔獣（CH1-04D）。入口の口を通らないと奥へ行けない。森ではじめての戦いなら戦いの案内（id erde-tutorial）。' + note }); ch = true; }
    const mid = M.stage.layers.find((l) => l.band === 'mid');
    { const oi = mid.items.find((i) => i.encounter === 'erde-tutorial'); if (oi && (oi.x !== 20.5 || oi.y !== 22)) { Object.assign(oi, { x: 20.5, y: 22 }); ch = true; } }
    if (!mid.items.some((i) => i.encounter === 'erde-tutorial')) { mid.items.push({ asset: 'placeholder:monster', x: 20.5, y: 22, w: 4, h: 1, standH: 3.0, zOffset: 0.05, encounter: 'erde-tutorial' }); ch = true; }
    return ch;
  });
}


// ---- 778-9　奥の空き地の発見（CH1-04E 吹き出し）→ 5 決戦（CH1-05A〜C ノベル）。背景はエルデの夜を仮に（美術室へ依頼） ----
{
  const BG = 'assets/backdrops/erde_night_v01.jpg'; /* 男の絵は、戦闘の小さな絵を出すとエルゼの立ち絵に重なったので出さない（名前だけ。美術室へ依頼） */
  const sv = (o) => ({ ...o, face: 'serious' });
  const M_ = (t, extra = {}) => ({ who: '男', text: t, ...extra });
  const K = (t) => ({ who: '騎士', text: t });
  const El = (t, face = 'troubled') => ({ who: 'エルゼ', actor: 'elze', face, text: t });
  const put = (k, title, part, lines) => { const S = D.lines[k] || (D.lines[k] = { scene: k }); if (S.v07 === '778-9') return; Object.assign(S, { title, source: SRC + '（' + part + '）', v07: '778-9', lines }); delete S.status; changed++; };
  put('story.erde.4e', '奥の空き地', 'CH1-04E', [sv(N('……ヴォルト、止まって')), { ...sv(V('……エルゼだ')), go: 'story.erde.5' }]);
  put('story.erde.5', '縛って逃げようとする男', 'CH1-05A', [
    { text: '男は木の幹の前で、エルゼの腕をつかんでいた。', bg: BG, music: 'hush' },
    'もう片方の手には縄がある。',
    '奪った荷袋は、足元に置いてある。',
    M_('じっとしてろ。追っ手が来たら、ほどいてもらえ'),
    'ナハトが木々の陰から、空き地へ踏み出す。',
    sv(N('その子から手を離せ')),
    '男は縄を握ったまま振り向いた。',
    M_('止まれ。それ以上、近づくな'),
    El('ナハト……！　ヴォルトも……', 'surprise'),
    'ナハトは足を止めた。',
    'ヴォルトはエルゼと目を合わせ、小さくうなずいた。',
    '男はナハトたちをにらみながら、エルゼの腕に縄を回そうとした。',
    El('放して……！'),
    'エルゼが腕を引く。男の視線が、一瞬そちらへそれた。',
    'ナハトが踏み込み、男の腕をつかんだ。',
    sv(N('ヴォルト、今だ！')),
    'ヴォルトがエルゼの手を取り、男から引き離した。',
    sv(V('こっちへ！')),
    '男は縄を放り出し、空いた手で武器を抜いた。',
    M_('どけっ！'),
    '男が武器を振り上げる。ナハトはつかんでいた腕を放し、一歩引いて刀を抜いた。',
    sv(V('エルゼ、木の陰に隠れててくれ')),
    'エルゼが離れたのを確かめ、ヴォルトはナハトの隣へ並んだ。',
  ]);
  put('story.erde.6b', '男との決戦（もう一度）', 'CH1-05B', [{ text: '男は、まだ武器を構えている。', bg: BG, music: 'hush' }, sv(V('エルゼ、木の陰に隠れててくれ'))]);
  put('story.erde.7', 'エルゼと荷を取り戻す', 'CH1-05C', [
    { text: 'ヴォルトは、男の足元に置かれていた荷袋を拾い上げた。', bg: BG, music: 'hush' },
    V('これも持って帰ろう。ルッツさんが待ってる'),
    'ナハトは刀を収め、木の陰へ声をかけた。',
    N('エルゼ、歩けるか？'),
    'エルゼは小さくうなずき、木の陰から出てきた。',
    El('うん……。来てくれて、ありがとう'),
    V('帰ろう。オットーさんに、無事な顔を見せないとな'),
    El('……うん。オットーさん、心配してるよね'),
    'エルゼは目元をぬぐい、二人のそばへ歩み寄った。',
    N('ああ。店で待ってる。帰って、安心させてやろう'),
    '木々の間から、男を追っていた騎士二人が姿を現した。',
    K('戦いの音を聞いて来た。その娘は、無事か？'),
    V('ああ。この子は、俺たちが町まで送っていく。男の方は頼めるか？'),
    K('ああ、こちらで引き受ける。助かった'),
    '騎士の一人が男のそばへ向かい、もう一人が三人に道を空けた。',
  ]);
  /* 追いつく所のはじめのページは 04E の吹き出しから（続きの 5 で戦いへ。ページの fight はそのまま） */
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-bn1.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  const pg = M.events.find((e) => e.id === 'story-erde-catch')?.pages?.[0];
  if (pg && pg.dialogue === 'story.erde.5') { pg.dialogue = 'story.erde.4e'; fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
}


// ---- 778-10　6 結末（CH1-06A）：森から場面転換で店先へ（話しかけなくても始まる）→ルッツへ荷を返す→救出の礼（手間賃とは別・一度だけ）→再訪の誘い→銀鹿亭へ ----
{
  const S = D.lines['story.norn.8'];
  if (S && S.v07 !== '778-10') {
    const end = S.lines.find((l) => l && l.mini === 'chapter-end');
    const Ot = (t, face = 'smile') => ({ who: 'オットー', actor: 'otto', face, text: t });
    const El = (t, face = 'smile') => ({ who: 'エルゼ', actor: 'elze', face, text: t });
    const Lu = (t) => ({ who: 'ルッツ', actor: 'lutz', face: 'troubled', text: t });
    S.title = 'オットーのもとへ'; S.source = SRC + '（CH1-06A）'; S.v07 = '778-10';
    S.lines = [
      { text: '店先で待っていたオットーが、三人に気づいて駆け寄ってきた。', bg: 'assets/backdrops/novel/bg_otto_stall.webp', music: 'back', se: 'sfx.story.bell' },
      Ot('エルゼ！', 'troubled'),
      El('ただいま……。心配かけて、ごめんなさい', 'troubled'),
      Ot('謝ることがあるか。無事なら、それでいい', 'serious'),
      'オットーは二人へ向き直り、深く頭を下げた。',
      Ot('二人とも、本当にありがとう。よく連れて帰ってくれた'),
      N('約束したからな'),
      'オットーが顔を上げると、ナハトは少しだけ笑った。',
      'ヴォルトが、持ち帰った荷袋を持ち上げた。',
      V('それと、ルッツさんの荷も取り戻したよ。まだ近くにいるかな？'),
      Ot('おい、ルッツ！　荷も戻ってきたぞ！'),
      '近くにいたルッツが、声を聞いて駆け寄ってきた。',
      Lu('俺の荷が……！　取り返してくれたのか？'),
      V('ああ。これで合ってるか？'),
      'ヴォルトが荷袋を渡すと、ルッツは口を開け、中を確かめた。',
      Lu('ああ、全部ある……。助かった。これを失くしたままじゃ、商売どころじゃなかったよ'),
      'ルッツは袋の口を閉じ、二人へ頭を下げた。',
      Vs('役に立ててよかったよ'),
      'ルッツは荷袋を抱え直し、エルゼへ目を向けた。',
      Lu('エルゼも、無事でよかった'),
      El('うん。二人が、助けに来てくれたの'),
      'エルゼが二人を見ると、オットーも改めてうなずいた。',
      'オットーは財布から金を取り出し、二人へ差し出した。',
      Ot('これは、エルゼを助けてくれた礼だ。受け取ってくれ', 'serious'),
      /* 救出の礼：屋台の手間賃とは別。額は仮（30銅貨。台本は額を固定しない。プロデュース室と決める）。once で一度だけ */
      { ...Ns('ありがとう。ありがたく受け取るよ'), give: { gold: 30 }, once: 'story.norn.reward' },
      Ot('またいつでも手伝ってくれていいぞ。二人なら大歓迎だ'),
      N('次は、宿を見つけてからな'),
      Ot('さっき話した銀鹿亭、この通りを行った先だ。気をつけてな'),
      Vs('ありがとう。行ってみるよ'),
      V('今度こそ、まっすぐ宿へ行くぞ'),
      Ns('分かってるって'),
      El('二人とも、また来てね'),
      '二人は手を振り、店を後にした。',
      'オットーたちは、その背中を店先から見送った。',
      { ...(end || { text: '――第1章・終――', mini: 'chapter-end', chapter: '第1章' }), set: { 'story.norn.ended': true } },
    ];
    changed++;
  }
  /* 森の戦いのあと、町へ場面転換してそのまま結末（前は「ノルンへ戻る」の2行のあと、オットーに話しかけて始まった） */
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-bn1.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  let mc = 0;
  for (const p of M.events.find((e) => e.id === 'story-erde-catch')?.pages || []) if (p.fight?.goto?.dialogue === 'story.norn.back') { p.fight.goto.dialogue = 'story.norn.8'; mc++; }
  if (mc) { fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
}


// ---- 779-2　森の道から南（C3）へ下りる小道に足跡（CH1-04B「足跡がある。小道の奥へ続いてるな」）。地面に寝かせた足跡の絵（draw: 'steps'） ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-forest-east.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  M.stage.groundDecals = M.stage.groundDecals || [];
  if (!M.stage.groundDecals.some((g) => g.draw === 'steps')) {
    for (let z = 11.2, i = 0; z < 18.6; z += 1.3, i++) M.stage.groundDecals.push({ draw: 'steps', x: 24.5 + (i % 2 ? 0.15 : -0.15), z, w: 0.7, d: 1.4, rot: 0, note: '小道の足跡（第1章 v07 CH1-04B。tools/apply-ch1-v07.cjs）' });
    fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++;
  }
}


// ---- 779-3　結末のあと、銀鹿亭の入口に金の羽根ペン（CH1-06A「さっき話した銀鹿亭、この通りを行った先だ」）。宿で夕飯の場面（scene.day01）を見たら消える ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'norn-inn-street.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  if (!M.events.some((e) => e.id === 'story-inn-door')) {
    M.events.push({ id: 'story-inn-door', x: 20, y: 4, trigger: 'step', note: '銀鹿亭の入口のしるし（言葉なし。第1章 v07 CH1-06A。tools/apply-ch1-v07.cjs 779-3）', pages: [{ when: { flags: { 'story.norn.ended': true, 'scene.day01': false } }, mark: true, main: true }, {}] });
    fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++;
  }
  const QP = path.join(__dirname, '..', 'data', 'quests.json'), Q = JSON.parse(fs.readFileSync(QP, 'utf8'));
  if (!Q.main.steps.some((s) => s.flag === 'scene.day01')) {
    Q.main.steps.push({ flag: 'scene.day01', goal: 'この通りの先の、銀鹿亭へ', done: '銀鹿亭に着き、夕飯を頼んだ。', status: 'provisional', goalNote: '2026-12-06 台本 v07 CH1-06A の銀鹿亭の案内に合わせて Claude が足した（仮）' });
    fs.writeFileSync(QP, JSON.stringify(Q, null, 2) + '\n'); changed++;
  }
}


// ---- 779-5　奥の空き地（CH1-04E）：深い森に入ってから男を退けるまで、エルゼと男が空き地の口から見える所に立つ（吹き出しのあいだも見えるように won まで） ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-bn1.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8')), before = JSON.stringify(M.npcs), SW = { flags: { 'story.erde.deep': true, 'story.erde.won': false } };
  const el = M.npcs.find((n) => n.id === 'story-helper');
  if (el) Object.assign(el, { x: 19, y: 4, dir: 'right', showWhen: SW });
  if (!M.npcs.some((n) => n.id === 'story-man')) M.npcs.push({ id: 'story-man', sprite: 'mob03', tone: '#3e3430', x: 20, y: 4, dir: 'left', status: 'provisional', turn: false, showWhen: SW, note: 'エルゼの腕をつかむ男（強盗。名前なし。第1章 v07 CH1-04E・05A。絵は仮）' });
  Object.assign(M.npcs.find((n) => n.id === 'story-man'), { x: 20, y: 4, dir: 'left', showWhen: SW });
  if (JSON.stringify(M.npcs) !== before) { fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
}

// ---- 779-7　オットーの屋台を通りのまん中へ、はじまりは屋台の前（2026-12-06 サニー「オットーの位置もう少しエリア中央に」「銀鹿亭の前が始まりじゃなくて、オットーの屋台」） ----
// 屋台の絵（6,11）と花屋（21,11）を入れかえる（どちらも3×2で、通れないマスの形は同じ）。オットーは屋台の右（24,11）、手伝いのエルゼは左（20,12）。
// はじまりの場所は spawns.stall（屋台の前 22,13 上向き）。前に (22,13) にいた町の人と、カメラの前に来る子どもはずらす。森から戻る所（goto）もオットーの横へ
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'norn-inn-street.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8')), before = JSON.stringify(M);
  for (const l of M.stage.layers) for (const it of l.items) { if (it.asset === 'placeholder:stall' && it.x === 6 && it.y === 11) it.x = 21; else if (it.asset === 'placeholder:flower-stall' && it.x === 21 && it.y === 11) it.x = 6; }
  const at = (id, x, y, dir) => { const n = M.npcs.find((q) => q.id === id); if (n) Object.assign(n, { x, y, dir }); };
  at('story-otto', 24, 11, 'left'); at('story-helper', 20, 12, 'right'); at('life-st-woman', 28, 13, 'up'); at('life-st-child', 16, 13, 'up');
  const o = M.npcs.find((q) => q.id === 'story-otto'); if (o && o.note) o.note = o.note.replace('屋台（6,11）', '屋台（21,11。2026-12-06 通りのまん中へ）');
  M.spawns.stall = { x: 22, y: 13, dir: 'up' };
  if (JSON.stringify(M) !== before) { fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
  const WP = path.join(__dirname, '..', 'data', 'world.json'), W = JSON.parse(fs.readFileSync(WP, 'utf8'));
  if (W.start.spawn !== 'stall') { W.start.spawn = 'stall'; fs.writeFileSync(WP, JSON.stringify(W, null, 2) + '\n'); changed++; }
  const BP = path.join(__dirname, '..', 'data', 'maps', 'erde-bn1.json'), B = fs.readFileSync(BP, 'utf8');
  const B2 = B.replace(/("goto": \{\s*"map": "norn-inn-street",\s*"x": )10(,\s*"y": )11/, '$125$211');
  if (B2 !== B) { fs.writeFileSync(BP, B2); changed++; }
}


// ---- 779-10　話の途中の見出し（「――戻ってこない人――」など）を消す（2026-12-06 サニー「戻ってこない人もいらない」）。章の終わりの「――第1章・終――」は残す。見出しの行の背景・曲は次の行へ移す ----
{
  for (const [key, sc] of Object.entries(D.lines)) {
    const L = sc && sc.lines; if (!Array.isArray(L) || !L.length) continue;
    const first = L[0], t = typeof first === 'string' ? first : first && first.text;
    if (!t || !/^――.+――$/.test(t) || /終/.test(t) || L.length < 2) continue;
    const next = typeof L[1] === 'string' ? { text: L[1] } : { ...L[1] };
    for (const k of ['bg', 'music']) if (first[k] && next[k] === undefined) next[k] = first[k];
    L.splice(0, 2, next); changed++;
  }
}

// ---- 779-14　5 決戦：男にも立ち絵（2026-12-06 サニー「男の立ち絵がない」）。portrait.thief（はじめ仮の絵、779-23 で美術室の立ち絵に。tools/add-ch1-clearing-vn.py）。台詞は変えない ----
{
  const L = D.lines['story.erde.5']?.lines;
  if (L) L.forEach((l, i) => { if (l && typeof l === 'object' && l.who === '男' && l.actor !== 'thief') { L[i] = { ...l, actor: 'thief' }; changed++; } });
}

// ---- 779-15　足跡の下の道は細い小道（2026-12-06 サニー「足跡があるところの下に伸びる道は細く小さく小道なかんじ、に後ここでイベントが開始」）。
//      小道の絵を幅 1.1 に（前は 2.4 の広い道）、足跡は南（C3）へ向かう向き。足跡の話（story.erde.2）は、小道の入口（足跡のはじまり）で始まる ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-forest-east.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8')); let ch = false;
  const rd = (M.stage.roads || []).find((r) => JSON.stringify(r.src) === '[[23,7],[24,12],[24,18]]');
  if (rd && rd.w !== 1.1) { rd.pts = [[24.5, 9.6], [24.5, 18.5]]; rd.w = 1.1; ch = true; }
  for (const g of M.stage.groundDecals || []) if (g.draw === 'steps' && g.rot !== Math.PI) { g.rot = Math.PI; g.w = 0.6; g.d = 1.2; ch = true; }
  const ev = (M.events || []).find((e) => e.id === 'story-erde-trace');
  if (ev && (ev.y !== 11 || ev.rx !== 2 || ev.ry !== 0)) { Object.assign(ev, { x: 24, y: 11, rx: 2, ry: 0 }); ch = true; }
  if (ch) { fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++; }
}

// ---- 779-16　足跡の小道の両わきを茂みで閉じる（通れるのは出口の3マスの幅だけ。広い土の上に細い道の絵だけでは小道に見えなかった） ----
{
  const MP = path.join(__dirname, '..', 'data', 'maps', 'erde-forest-east.json'), M = JSON.parse(fs.readFileSync(MP, 'utf8'));
  const close = [];
  for (let y = 16; y <= 18; y++) for (let x = 26; x <= 31; x++) close.push([x, y]);
  for (let x = 19; x <= 22; x++) close.push([x, 18]);
  const row = (y) => M.collision[y].split('');
  if (close.some(([x, y]) => M.collision[y][x] === '.')) {
    for (const [x, y] of close) { const r = row(y); if (r[x] === '.') { r[x] = '#'; M.collision[y] = r.join(''); } }
    fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++;
  }
  /* わきの茂みは2マス幅の板で（1マップの板は150枚まで） */
  const mid = M.stage.layers.find((l) => l.band === 'mid'), NOTE = '足跡の小道のわき（779-16）';
  if (!mid.items.some((it) => it.note === NOTE && it.w === 2)) {
    mid.items = mid.items.filter((it) => it.note !== NOTE);
    for (const y of [16, 17, 18]) for (const x of [26, 28, 30]) mid.items.push({ asset: (x + y) % 4 === 2 ? 'placeholder:rock' : 'placeholder:bush', x, y, w: 2, h: 1, standH: 1.2, zOffset: 0.02, showH: 1.2, note: NOTE });
    for (const x of [19, 21]) mid.items.push({ asset: 'placeholder:bush', x, y: 18, w: 2, h: 1, standH: 1.2, zOffset: 0.02, showH: 1.2, note: NOTE });
    fs.writeFileSync(MP, JSON.stringify(M, null, 2) + '\n'); changed++;
  }
}

// ---- 779-17　自動イベントで、ちびキャラが勝手に進む（2026-12-06 サニー「自動イベントを作成して欲しい、プレイヤー操作ではなく、勝手にちびキャラが進んでいく 台本にもあります」）。
//      台本 v07 の「フィールドの自動会話」で、行の act に walk（歩く向きの列）を足す。台詞は変えない ----
{
  const addAct = (key, i, act) => { const L = D.lines[key]?.lines; if (!L || !L[i] || typeof L[i] !== 'object') return; const cur = L[i].act || []; if (cur.some((x) => JSON.stringify(x) === JSON.stringify(act))) return; L[i] = { ...L[i], act: [...cur, act] }; changed++; };
  addAct('story.norn.gate', 0, { walk: ['up', '=right'] });          // 04A 西門前：門番の前まで進んで向き合う
  addAct('story.erde.2', 0, { walk: ['down:2'] });                   // 04B 「こっちにも道がある」：足跡の小道へ2歩入る
  addAct('story.erde.4', 0, { walk: ['up:2', '=up'] });             // 04C 深い森の入口：2歩奥へ進んで見上げる
  addAct('story.erde.4e', 0, { walk: ['=up'] });                     // 04E 「止まって」：止まって奥（空き地）を向く
}

// ---- 779-23　5 決戦のノベルに美術室の絵（第1章_決戦VN_v01、tools/add-ch1-clearing-vn.py）：背景を空き地の夜に、騎士の言葉に立ち絵、男の強い言葉は怒りの顔。台詞は変えない ----
{
  const OLD = 'assets/backdrops/erde_night_v01.jpg', NEW = 'assets/backdrops/novel/bg_erde_clearing.webp';
  for (const k of ['story.erde.5', 'story.erde.6b', 'story.erde.7']) (D.lines[k]?.lines || []).forEach((l, i, L) => { if (l && typeof l === 'object' && l.bg === OLD) { L[i] = { ...l, bg: NEW }; changed++; } });
  (D.lines['story.erde.7']?.lines || []).forEach((l, i, L) => { if (l && typeof l === 'object' && l.who === '騎士' && l.actor !== 'knight') { L[i] = { ...l, actor: 'knight' }; changed++; } });
  (D.lines['story.erde.5']?.lines || []).forEach((l, i, L) => { if (l && typeof l === 'object' && l.actor === 'thief' && /^(止まれ|どけっ)/.test(l.text) && l.face !== 'angry') { L[i] = { ...l, face: 'angry' }; changed++; } });
}

// ---- 779-29　推理本の地図台と門番は美術室の絵（本の謎_エルゼはどこへ_v03、tools/add-elze-book-v03.py）：場面の絵に門番が描いてあるので、コードの仮の門番（map.guard）は外す。地図の板は map.board の絵 ----
{
  const BP = path.join(__dirname, '..', 'data', 'books.json'), BJ = JSON.parse(fs.readFileSync(BP, 'utf8'));
  const b = BJ.books.find((x) => x.id === 'norn-elze');
  if (b?.map && (b.map.guard || b.map.board !== 'assets/books/norn-elze/map_board.webp')) {
    delete b.map.guard; b.map.board = 'assets/books/norn-elze/map_board.webp';
    b.scene.source = 'pixel/元絵/本の謎_エルゼはどこへ_v03（場面.png・地図台.png。位置表は v03 の位置表.json と同じ）';
    fs.writeFileSync(BP, JSON.stringify(BJ, null, 2) + '\n'); changed++;
  }
}

fs.writeFileSync(DP, JSON.stringify(D, null, 2) + '\n');
console.log('第1章 v07：' + changed + ' か所');
