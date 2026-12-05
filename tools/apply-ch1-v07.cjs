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
  if (mi >= 0) { L.splice(mi + 1, L.length - mi - 1, ...C02); changed++; }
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

fs.writeFileSync(DP, JSON.stringify(D, null, 2) + '\n');
console.log('第1章 v07：' + changed + ' か所');
