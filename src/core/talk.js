// @ts-check
// 会話の組み立て（2026-11-24 作者「会話をもっと弾ませてほしい、受け答えや仲間の発言をしっかり出して欲しい」「めっちゃパターンを用意して」）。
// 描画にも DOM にも依存しない（Node のテストで動く）。
//
// dialogue.lines の値：
// - 1行の文（文字列）／行の並び（文字列か {who, text}）
// - { pick: [言葉, 言葉, …] }：話しかけるたびに、どれか1つ（前と同じものは続けない）
//   候補を { need: ['serena'], say: [行…] } にすると、その仲間が隊列にいるときだけ選ばれる（呼びかけられる人がいないと会話にならないもの。2026-11-25 シナリオ室の監査）
// - { scene: 'EVT-DAY-01', lines: [行…] }：立ち絵の出る会話（サウンドノベルの形。2026-11-24 作者「立ち絵がでてサウンドノベル的な会話形式のイベントがあってもいいな」）
// 行の {member: 'volt', text}：仲間の言葉。その仲間が隊列にいるときだけ出る（名前は自動で付く）
// 行の {who, text, npc: 町の人の id}：その行を話す町の人（吹き出しをその人から出す）
// 行の {actor: 'nacht', face: 'troubled'}：立ち絵の人と表情（会話の画面が使う。顔の絵が無ければ normal）
// 行の {bg: '絵のパス' | 'field'}：ビジュアルノベルの形（2026-12-01 サニー「123まではもっとビジュアルノベルに！」・第1章 v02「1〜3は背景と立ち絵を見せるビジュアルノベル形式」）。
// 行の {go: '次の会話', set: {旗: true}}：その行（会話の終わりの行）を読み終えたら旗を立て、町へもどらずに次の会話へ続ける（1〜3 を一続きのノベルに。2026-12-01）
// 行の {fig: '絵のパス' | ''}：ノベルのまん中に出す絵（星獣など。'' で消す。2026-12-01 サニー「仮で、ドットではなく」＝なめらかに大きくする）
// 行の {then: 'notebook'}：読み終えて会話を閉じたら、推理の手帳を開く
// 行の {choose: [{label, go, need: {旗: true/false}}]}：行き先を選ぶ（ポートピアのように、選ぶとその場所の会話へ。途中の道は歩かない。サニーが送った記事 GameBusiness 2019-07-24）。need に合う物だけ出す
//   その行から背景の絵を画面いっぱいに敷き、仲間の立ち絵を地の文のあいだも出したままにする。'field' は絵の代わりに町を暗くする（背景の絵がまだ無い場所）

export const MEMBER_NAME = Object.freeze({ nacht: 'ナハト', volt: 'ヴォルト', flare: 'フレア', serena: 'セレナ', licht: 'リヒト' });

/** @typedef {{ who?: string, text: string, member?: string, npc?: string, actor?: string, face?: string, act?: any[], mini?: string, chapter?: string, title?: string, bg?: string, fig?: string, go?: string, set?: Record<string, boolean>, then?: string, choose?: { label: string, go: string, need?: Record<string, boolean>, back?: boolean }[] }} TalkLine */

/**
 * @param {any} raw dialogue.lines の値
 * @param {{ party?: string[], key?: string, last?: Record<string, number>, rand?: () => number }} [o]
 *   party＝いま隊列にいる仲間の名前、key と last＝前にどれを選んだか（同じものを続けない）、rand＝0〜1 の乱数
 * @returns {TalkLine[]}
 */
export function resolveTalk(raw, o = {}) {
  const rand = o.rand || Math.random, party = new Set(o.party || []);
  let v = raw;
  if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.pick) && v.pick.length) {
    // 選べる候補（need の仲間がそろっているもの）だけから選ぶ。番号は pick の中の番号で覚える
    const ok = v.pick.map((/** @type {any} */ p, /** @type {number} */ i) => ({ p, i })).filter(({ p }) => !(p && !Array.isArray(p) && typeof p === 'object' && Array.isArray(p.need)) || p.need.every((/** @type {string} */ m) => party.has(m)));
    const pool = ok.length ? ok : [{ p: v.pick[0], i: 0 }];
    const n = pool.length, prev = o.key && o.last ? o.last[o.key] : undefined;
    let j = Math.floor(rand() * n) % n;
    if (n > 1 && pool[j].i === prev) j = (j + 1 + Math.floor(rand() * (n - 1))) % n;
    if (o.key && o.last) o.last[o.key] = pool[j].i;
    v = pool[j].p;
    if (v && !Array.isArray(v) && typeof v === 'object' && Array.isArray(v.need)) v = v.say;
  }
  if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.lines)) v = v.lines; // 立ち絵の会話
  const list = Array.isArray(v) ? v : v ? [v] : [];
  /** @type {TalkLine[]} */ const out = [];
  for (const x of list) {
    if (typeof x === 'string') { out.push({ text: x }); continue; }
    if (!x || typeof x.text !== 'string') continue;
    /** @type {TalkLine} */ let line;
    if (x.member) { if (!party.has(x.member)) continue; line = { who: x.who || MEMBER_NAME[/** @type {keyof typeof MEMBER_NAME} */ (x.member)] || x.member, text: x.text, member: x.member }; }
    else line = x.who ? { who: x.who, text: x.text } : { text: x.text };
    if (x.npc && !x.member) line.npc = x.npc; // 行の npc：その行を話す町の人（何人もいる会話で、吹き出しをその人から出す。2026-11-29 家族の会話）
    if (x.actor) line.actor = x.actor;
    if (x.face) line.face = x.face;
    if (typeof x.bg === 'string') line.bg = x.bg;
    if (typeof x.fig === 'string') line.fig = x.fig;
    for (const k of ['cg', 'thing', 'paper']) if (typeof x[k] === 'string') /** @type {any} */ (line)[k] = x[k]; if (x.log) /** @type {any} */ (line).log = x.log; // 一枚絵・手に取る物・紙・頼みごとの知らせ（2026-12-31）
    if (typeof x.figFx === 'string') /** @type {any} */ (line).figFx = x.figFx;
    if (x.fx === 'quake' || x.fx === 'dread') /** @type {any} */ (line).fx = x.fx; // 画面の演出：quake＝揺れ、dread＝揺れて縁が暗い赤に（星獣などの一大事。2026-12-05 サニー「もっと怖さや一大事な感じを…さらっと流せるのでちゃんと見せたい」）
    if (x.slow) /** @type {any} */ (line).slow = true; // 大事な一言：一字ずつゆっくり出す（2026-12-31 改善案A3）
    if (typeof x.hold === 'number' && x.hold > 0) /** @type {any} */ (line).hold = Math.min(3000, x.hold); // この行を、少しのあいだ先へ送れない（ミリ秒。最大3秒）
    if (x.faces && typeof x.faces === 'object') /** @type {any} */ (line).faces = x.faces; // 話していない人の顔（{ otto: 'serious', nacht: 'serious' }。地の文で、場の空気が変わった時。2026-12-05 星獣の場面でオットーが笑顔のままだった）
    if (x.seatFx && typeof x.seatFx === 'object') /** @type {any} */ (line).seatFx = x.seatFx; // 立ち絵の動き（{ nacht: 'parry' }。2026-12-02） // まん中の絵の動き（still・lunge・leave。2026-12-02）
    if (typeof x.go === 'string') line.go = x.go;
    if (x.fight && typeof x.fight === 'object' && typeof x.fight.battle === 'string') /** @type {any} */ (line).fight = x.fight; // 物語の戦い：この行（会話の最後）を閉じたら戦い。after の会話へ続く（2026-12-06 第1章 v07 町の星獣）
    if (x.set && typeof x.set === 'object') line.set = x.set;
    if (typeof x.then === 'string') line.then = x.then;
    if (x.rest === true) /** @type {any} */ (line).rest = true; // 休む：この行を出すとき、戦いの HP・MP の引きつぎを消して全回復（2026-12-05 サニー「銀鹿亭で休むとHP・MPが戻るように」）
    if (Array.isArray(x.choose)) line.choose = x.choose.filter((/** @type {any} */ c) => c && typeof c.label === 'string' && typeof c.go === 'string');
    if (typeof x.mini === 'string') line.mini = x.mini;
    if (typeof x.chapter === 'string') line.chapter = x.chapter; if (typeof x.title === 'string') line.title = x.title; /* 章の終わりの札の文字（2026-12-01） */ // ミニゲーム：この行で開き、終わると次の行へ（2026-12-01 串焼き屋の手伝い）
    if (x.ease) /** @type {any} */ (line).ease = true; // この行から、緊迫の暗い背景をほどく（曲はそのまま。2026-12-09 自動改善）
    if (x.music === 'hush' || x.music === 'back' || x.music === 'rest') /** @type {any} */ (line).music = x.music; // 曲：hush＝この行から曲と町の音を消す（シリアス）・back＝戻す。会話が終われば自動で戻る（2026-12-05 サニー）
    if (typeof x.se === 'string' || (Array.isArray(x.se) && x.se.every((v) => typeof v === 'string'))) /** @type {any} */ (line).se = x.se; // 効果音：この行を出す時に一度鳴らす（data/audio.json の id。2026-12-05 サニー「効果音などもたくさん使ってほしい」。2つ以上は配列で、同時に鳴らす）
    if (x.give && typeof x.give === 'object') { /** @type {any} */ (line).give = x.give; if (typeof x.once === 'string') /** @type {any} */ (line).once = x.once; } // ごほうび：この行を出すときに手に入れる（once の旗があれば一度だけ。第1章 v07 救出の礼、2026-12-06）
    if (Array.isArray(x.act)) line.act = x.act; // 演出：この行を出すときに、人や敵を出して動かす（field.sceneAct）
    out.push(line);
  }
  for (const l of out) l.text = l.text.replace(/^（仮）/, ''); // 文の頭の「（仮）」は作り手の印（データの文はそのまま）。遊ぶ人には出さない（2026-12-04 自動改善：広場の灯り・空で「（仮）露店の灯り…」と出ていた）
  return out;
}

/** 立ち絵の会話か（どれかの行に actor がある） */
export const isScene = (/** @type {TalkLine[]} */ lines) => lines.some((l) => !!l.actor || !!l.bg);
