// @ts-check
// フィールドの場面：マス移動・衝突・追従・出入口の転送。描画にも DOM にも依存しない。
import { glancing } from './glance.js';
import { nextExit, exitTile } from './route.js';
import { DIR_VEC, mapQuery, guestTiles } from './map.js';
import { placeFollower, pushTrail, dirBetween } from './party.js';
import { pickPage, applyEffects } from './record.js';

/** こつん（通れない所へ歩こうとしたとき）：何ミリ秒で出てもどるか・何マス出るか・次のこつんまでのあいだ（2026-12-07 自動改善。押しつづけると、ゆっくりくり返す） */
const BUMP_MS = 180, BUMP_DIST = 0.12, BUMP_GAP = 380;

/**
 * @typedef {{ id:string, x:number, y:number, dir:string, from:{x:number,y:number}|null, t:number, animMs:number }} Actor
 */

/** 調べる物が、そのマスにかかっているか。大きい家具や、同じ部屋の同じ家具は also に残りのマスを書く（779-778）
 * @param {any} e @param {number} x @param {number} y */
const covers = (e, x, y) => (e.x === x && e.y === y) || !!e.also?.some((/** @type {number[]} */ c) => c[0] === x && c[1] === y);
/**
 * @param {{ maps: Record<string, any>, collision: any, world: any, party: {id:string}[], record?: import("./record.js").AdventureRecord, onRecordChange?: () => void, rng?: () => number }} data
 */
export function createField(data) {
  const baseStepMs = data.world.stepMs ?? 160;
  let stepMs = baseStepMs; // 1マス歩く時間。開発者の窓の「歩く速さ」で短くできる（setStepScale）
  const RUN = 0.55; let curStep = stepMs; // 走っている間（input.run）は 1マスの時間を 0.55倍に（2026-11-23 作者「SHIFTで早く動けるようにしてほしい」）
  const transitionMs = data.world.transitionMs ?? 240;
  /** @type {Record<string, {leaveMs:number, arriveMs:number}>} 出入口の演出の長さ（data/world.json の effects） */
  const effects = data.world.effects ?? {};
  const queries = Object.fromEntries(Object.entries(data.maps).map(([id, m]) => [id, mapQuery(m, data.collision)]));

  const state = {
    mapId: data.world.start.map,
    /** @type {Actor[]} */ actors: [],
    /** @type {{x:number,y:number}[]} */ trail: [],
    /** 転送直後の暗転の残り時間（この間は入力を受けない） */ transitionLeft: 0,
    steps: 0,
    transfers: 0,
    /** @type {{from:string,to:string,exit:string}[]} */ transferLog: [],
    /** @type {{exit:any, kind:string, left:number, total:number}|null} 演出のある出入口を踏んで、転送を待っているあいだ */ leaving: null,
    /** @type {string|null} 着いたときの演出の種類（演出なしの転送は null） */ arriveKind: null,
    transitionTotal: 0,
    /** @type {string|null} 転送したときに出た向き */ arriveDir: null,
    /** @type {{id:string, battle:string, mapId:string, random?:boolean, win?:Record<string,boolean>|null, after?:string|null, goto?:any}|null} いま戦闘中の敵（見えている敵か、ランダム。このあいだフィールドは止まる） */ battle: null,
    /** 街道の外を、前の戦闘から歩いた歩数（ランダムの戦闘に使う） */ wildSteps: 0,
    /** 開発者メニュー：ランダムの戦闘を起こさない */ devNoRandom: false,
    /** @type {string|null} 逃げた・負けたばかりの見えている敵（1歩動くまで戦わない） */ foeRest: null,
    /** @type {{ event:string, dialogue:string|null, notes:string[] }|null} 調べた出来事の言葉（出ているあいだフィールドは止まる） */ message: null,
    /** @type {string[]} 倒した見えている敵（"マップ:敵の id"） */ defeated: [],
    /** @type {Record<string, any>} 会話の演出で出した人や敵（会話が終わると消える） */ cast: {},
    /** @type {string[]} 会話の行の walk で、主人公（と仲間）が勝手に歩く向きの列（2026-12-06 サニー「自動イベント…勝手にちびキャラが進んでいく」） */ autoWalk: [],
    /** @type {Record<string, {type:string, t:number, dur:number}>} 頭の上の吹き出し（2026-11-26 美術・演出室 ART-NIGHT-EMOTE。会話の act の emote で出し、時間がたつか会話が終わると消える） */ emotes: {},
    /** 歩き回る町の人の時計（ミリ秒） */ clock: 0,
    /** @type {Record<string, {off:number, held:number}>} 主人公たちの前で立ち止まった人の時計のずれ（off）と、待っている時間（held）。どちらもミリ秒 */ walkHold: {},
    /** @type {string|null} 家に入ったときの一場面（地図の homeScenes。家族の会話。2026-11-29）：この家にいるあいだだけ、そろう人がいる。家を出ると null */ homeScene: null,
    /** @type {{id:string, mapId:string, outcome:string}[]} 戦闘の記録 */ battles: [],
    /** @type {Record<string, string>} 話しかけた町の人の向き（話すと主人公のほうを向く。マップが変わると元に戻る） */ npcFace: {},
  };
  // 町の人（2026-11-24 作者「イベントや会話、適当に沢山作っといて」）：マップの npcs。立っているマスは通れない。向かいあって調べると話す（pages は出来事と同じ形）
  /** @param {number} x @param {number} y */
  // hideWhen：その旗がそろうと、その町の人はいなくなる（2026-11-25 ノルン導入の試作：事件のあと店の手伝いがいない）
  // showWhen：その旗がそろっているあいだだけ、その人がいる（2026-12-06 第1章 v07 CH1-04E：奥の空き地の男とエルゼは、見つける前だけ立つ）
  // time：昼（day）・夜（night）も条件にできる（2026-12-31 改善案C1）
  const timeOk = (/** @type {any} */ c) => !c.time || c.time === (data.time?.() || 'night');
  const flagsShow = (/** @type {any} */ n, /** @type {any} */ f) => (!n.hideWhen || !timeOk(n.hideWhen) || !Object.entries(n.hideWhen.flags || {}).every(([k, v]) => !!f?.[k] === v)) && (!n.showWhen || timeOk(n.showWhen) && Object.entries(n.showWhen.flags || {}).every(([k, v]) => !!f?.[k] === v));
  const npcShown = (/** @type {any} */ n) => (!n.scene || n.scene === state.homeScene) && !(n.night && state.homeScene) && flagsShow(n, data.record?.flags);
  // 歩いている人・座っている人（2026-11-26 サニー「あるいている、座っている人にもぶつかり判定、話もできるように」）：
  // 話せる（pages のある）歩く人（walkers）はいまの位置のマス、部屋の客（stage.npcs。座る・立つ）はいるマス（guestTiles）を通れない。向かいあって調べると話す（話すあいだ歩く人は立ち止まり、こちらを向く）
  const walkerNear = (/** @type {number} */ x, /** @type {number} */ y) => walkersNow().find((w) => w.pages && Math.abs(w.x - x) < 0.75 && Math.abs(w.y - y) < 0.75) || null;
  const seatedAt = (/** @type {number} */ x, /** @type {number} */ y) => (data.maps[state.mapId].stage?.npcs || []).find((/** @type {any} */ n) => guestTiles(n).some(([a, b]) => a === x && b === y)) || null;
  const npcAt = (x, y) => (data.maps[state.mapId].npcs || []).find((/** @type {any} */ n) => n.x === x && n.y === y && npcShown(n)) || null;
  const OPP = /** @type {Record<string,string>} */ ({ up: 'down', down: 'up', left: 'right', right: 'left' });
  /**
   * 物語の一連（マップの storyLock。2026-11-25 サニー「ストーリーが始まったらほかのモブたちのセリフも変わり、一旦イベントの1連が終わるまでほかのイベントは起こらないように、ストーリーの流れを断ち切らないように」）：
   * active の旗がそろってから until の旗がそろうまでのあいだ、そのマップでは
   *  ・物語の出来事（id が idPrefix で始まる、または言葉が prefix で始まるページ）だけが動く
   *  ・ほかの町の人は、いまの段（phases：when の旗がそろう最初の段）の talk の言葉を順に話す。ほかの調べる出来事は examine の言葉だけ（旗・お金などは動かない）
   *  ・出入口（隣のマップ・家の扉）へは進めず exit の言葉が出る。見えている敵・ランダムの戦闘は起きない。物語でないしるし・きらきらは出ない。walkers: false の段では歩き回る町の人もいない
   */
  const flagsOk = (/** @type {any} */ f) => Object.entries(f?.flags || {}).every(([k, v]) => !!data.record?.flags?.[k] === v);
  function storyLockNow() {
    const L = data.maps[state.mapId].storyLock; if (!L || !data.record || !flagsOk(L.active) || flagsOk(L.until)) return null;
    return { L, ph: (L.phases || []).find((/** @type {any} */ p) => !p.when || flagsOk(p.when)) || {} };
  }
  /** 家族の会話のページ（scene）は、その一場面がこの家にあって、まだ読み終えていないときだけ @param {any} pg */
  const sceneOk = (pg) => !pg.scene || (pg.scene === state.homeScene && (pg.replay || !data.record?.flags?.['seen.' + pg.scene])); // replay：読み終えたあとも、家にいるあいだは来た人に話しかけるともう一度読める
  const isStory = (/** @type {any} */ L, /** @type {string} */ id, /** @type {any} */ page) => String(id).replace(/^npc:/, '').startsWith(L.idPrefix || 'story-') || (!!page && String(page.dialogue || '').startsWith(L.prefix || 'story.'));
  /** @type {Record<string, number>} 物語のあいだ、町の人ごとに次に話す言葉の番 */ const lockTalk = {};

  /** @param {string} mapId @param {{x:number,y:number,dir:string}} at */
  /** @param {string} mapId @param {any} at @param {{dx:number,dy:number}[]} [keep] 仲間の、主人公からの位置（そのまま並べたいとき） */
  let ready = false; // はじめの1回（しくみの用意の前）は、よせない
  function placeParty(mapId, at, keep) {
    state.mapId = mapId;
    const q = queries[mapId];
    const lead = { id: data.party[0].id, x: at.x, y: at.y, dir: at.dir, from: null, t: 0, animMs: 0 };
    // 仲間は1人ずつ、前の人のうしろ（だめなら横）の空いたマスに並ぶ（2026-11-24 5人になって、前は全員が主人公のうしろの同じマスに重なっていた）
    /** @type {{x:number,y:number}[]} */ const taken = [{ x: at.x, y: at.y }];
    const followers = data.party.slice(1).map((p, i) => {
      const k = keep?.[i], kx = k ? at.x + k.dx : 0, ky = k ? at.y + k.dy : 0;
      let pos = k && q.passable(kx, ky) && !taken.some((t) => t.x === kx && t.y === ky) ? { x: kx, y: ky } : null; // 同じ並び（立てない所なら、いつもの置き方）
      if (!pos) { for (let j = taken.length - 1; j >= 0 && !pos; j--) { const c = placeFollower(q, { ...taken[j], dir: at.dir }, taken); if (!taken.some((t) => t.x === c.x && t.y === c.y)) pos = c; } }
      if (!pos) pos = taken[taken.length - 1]; // どこも空いていなければ、すぐ前の人と重なる（前と同じ）
      taken.push(pos);
      return { id: p.id, x: pos.x, y: pos.y, dir: at.dir, from: null, t: 0, animMs: 0 };
    });
    state.actors = [lead, ...followers]; state.npcFace = {}; state.emotes = {}; // マップが変わると吹き出しも消す
    // 家に入ったときの一場面（家族の会話。プロデュース室 A）：まだ読んでいない話で、条件がそろい、物語の騒ぎのあいだでなければ、この家にいるあいだだけそろう人を出す
    const sc = data.record ? (data.maps[mapId].homeScenes || []).find((/** @type {any} */ h) => !data.record.flags['seen.' + h.id] && flagsOk(h.when) && !(h.notDuring || []).some(flagsOk) && (!h.party || h.party.every((/** @type {string} */ id) => state.actors.some((x) => x.id === id)))) : null; // party：ナハト・ヴォルトが話す回は、二人が隊列にいるときだけ
    state.homeScene = sc ? sc.id : null; state.sceneNote = 3500; // 入って1秒半ほどで最初の♪
    state.trail = followers.map((f) => ({ x: f.x, y: f.y })); if (ready && data.maps[mapId].stage?.painted?.only) settleFollowers(); /* 水の中や段の下に、仲間を置かない */
  }

  const startSpawn = data.maps[state.mapId].spawns[data.world.start.spawn ?? 'default'];
  placeParty(state.mapId, startSpawn);

  /**
   * 仕掛けの扉（マップの gates。2026-11-25 サニー「大きなイベントを作ってみて」「謎解き系にしていきたい」）：
   * open.flags の旗がみんなそろうまで、扉のマスは通れない（地図の collision は床のまま。扉の板は描画が消す）
   * @param {string} mapId
   */
  const gatesOf = (mapId) => (data.maps[mapId].gates || []).map((/** @type {any} */ g) => ({ ...g, isOpen: Object.entries(g.open?.flags || {}).every(([k, v]) => !!data.record?.flags?.[k] === v), prog: Object.entries(g.open?.flags || {}).filter(([k, v]) => !!data.record?.flags?.[k] === v).length / Math.max(1, Object.keys(g.open?.flags || {}).length) }));
  /** @param {number} x @param {number} y */
  const closedGateAt = (x, y) => gatesOf(state.mapId).some((g) => !g.isOpen && x >= g.x && x < g.x + (g.w || 1) && y >= g.y && y < g.y + (g.h || 1));
  /** まだ倒していない、見えている敵（そのマスにいれば） @param {number} x @param {number} y */
  function encounterAt(x, y) {
    const list = data.maps[state.mapId].encounters || [];
    return list.find((/** @type {any} */ e) => x >= e.x && x < e.x + (e.w || 1) && y >= e.y && y < e.y + (e.h || 1) && !foeGone(state.mapId, e) && state.foeRest !== `${state.mapId}:${e.id}`) || null;
  }
  /** 倒した見えている敵か。goneWhen の旗がそろっていても倒したことにする（物語の通せんぼの敵は、記録を読み直しても消えたまま。第1章 v07 4 探索、2026-12-06）。
   *  w・h：通路の幅いっぱいに立つ敵（そのどのマスに入ろうとしても戦い） @param {string} mapId @param {any} e */
  function foeGone(mapId, e) {
    return state.defeated.includes(`${mapId}:${e.id}`) || (!!e.goneWhen && Object.entries(e.goneWhen.flags || {}).every(([k, v]) => !!data.record?.flags?.[k] === v));
  }
  /**
   * 戦闘が終わったら呼ぶ。win なら、その敵を倒したことにする（そのマスは通れるようになり、板も消える）。lose・escape なら敵は残る
   * @param {'win'|'lose'|'escape'} outcome
   */
  function endBattle(outcome) {
    const b = state.battle; if (!b) return;
    if (outcome === 'win' && !b.random) state.defeated.push(`${b.mapId}:${b.id}`); // ランダムの戦闘は、倒しても何も残らない
    if (outcome === 'win' && data.record) { applyEffects(data.record, { flags: { ...(b.win || {}), ['fought.' + b.battle]: true } }); data.onRecordChange?.(); } /* fought.<敵の組>：勝ったことのある戦い（手記の「戦いの手記」で再戦できる。2026-12-05） */
    if ((outcome === 'win' || b.always) && b.after) state.message = { event: 'story-after', dialogue: b.after, notes: [], ...(b.goto ? { goto: b.goto } : {}) }; /* after：勝ったら、そのまま戦いのあとの場面の言葉（2026-12-01 第1章 v02「5 決戦」の 戦闘後） */ /* 物語の戦い（ページの fight）：勝ったら旗を立てる。負け・逃げなら旗はそのまま（もう一度踏むと、また戦える。2026-12-01 第1章 v02「4 探索」） */
    state.battles.push({ id: b.id, mapId: b.mapId, outcome });
    state.battle = null;
    // 戦闘のすぐあとに、また戦闘にならないように（2026-11-22 作者「シンボルエンカウントした後に、またバトルになるのはどうして？」）：
    // ランダムの戦闘の歩数は、どの戦闘のあとも0から数え直す。逃げた・負けた見えている敵は、1歩動くまでぶつかっても戦わない
    state.wildSteps = 0;
    state.foeRest = outcome !== 'win' && !b.random ? `${b.mapId}:${b.id}` : null;
  }

  // ランダムの戦闘（2026-11-22 作者「街道の上はシンボルエンカウントのみ、街道以外ではランダムで、シンボルもあるときがある」）：
  // マップの randomEncounters があるとき、街道（マップの roads）の外を歩いた歩数を数え、minSteps 歩をこえたら1歩ごとに rate の確率で戦闘。
  // 乱数は決まった種から（同じ歩き方なら同じ結果。テストのため）。data.rng を渡せば差しかえられる
  let seed = 0x5eed1234;
  const rng = data.rng || (() => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  /** 街道の上か @param {string} mapId @param {number} x @param {number} y */
  const onRoad = (mapId, x, y) => (data.maps[mapId].roads || []).some((/** @type {any} */ r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  function randomEncounter() {
    const m = data.maps[state.mapId], re = m.randomEncounters, p = player();
    if (!re || state.devNoRandom || onRoad(state.mapId, p.x, p.y) || storyLockNow()) return false;
    state.wildSteps++;
    if (state.wildSteps < (re.minSteps ?? 8) || rng() >= (re.rate ?? 0.08)) return false;
    const list = re.battles || [];
    state.battle = { id: 'random', battle: list[Math.floor(rng() * list.length)] || 'normal', mapId: state.mapId, random: true };
    state.wildSteps = 0;
    return true;
  }

  /**
   * 踏むと始まる出来事（trigger: 'step'。2026-12-01 第1章 v02「4 探索」：森の道で、歩いているうちに会話が始まる）：
   * 立ったマスが出来事のマス（rx・ry があれば、そのぶん左右・上下に広い）で、when が合うページに言葉があれば、調べたのと同じように旗を書いて言葉を出す。
   * 何度も起きないよう、ページの set で旗を立てて次のページ（言葉なし）へ。物語の一連（storyLock）のあいだは起きない
   */
  function stepEvent() {
    const p = player(), rec = data.record; if (!rec || storyLockNow()) return false;
    const ev = (data.maps[state.mapId].events || []).find((/** @type {any} */ e) => e.trigger === 'step' && e.pages && Math.abs(p.x - e.x) <= (e.rx || 0) && Math.abs(p.y - e.y) <= (e.ry || 0));
    const page = ev ? pickPage(rec, ev.pages) : null; if (!ev || !page?.dialogue) return false;
    const notes = applyEffects(rec, { ...(page.give || {}), flags: { ...(page.set?.flags || {}) } });
    state.message = { event: ev.id, dialogue: page.dialogue, notes, ...(page.fight ? { fight: page.fight } : {}) };
    data.onRecordChange?.();
    return true;
  }

  /**
   * 調べる（2026-11-22 作者「フィールドの出来事から記録を書きかえる：サブクエの完了で技を覚える、会話で親密度が上がる」）：
   * 向いている先のマス（無ければ立っているマス）の出来事（trigger: examine）を、冒険の記録の旗でページを選んで動かし、
   * ページの set（旗）・give（お金・経験値・技・親密度）を記録に書く。言葉とお知らせは state.message に出す
   */
  function examine() {
    const p = player(), [dx, dy] = DIR_VEC[p.dir] || [0, 0], rec = data.record;
    const list = (data.maps[state.mapId].events || []).filter((/** @type {any} */ e) => (e.trigger || 'examine') === 'examine');
    if (askEnter(p.x + dx, p.y + dy)) return true;
    const npc = npcAt(p.x + dx, p.y + dy) || overCounter(p, dx, dy), wk = npc ? null : walkerNear(p.x + dx, p.y + dy), st = npc || wk ? null : seatedAt(p.x + dx, p.y + dy);
    const ev = (npc && npc.pages ? { id: 'npc:' + npc.id, pages: npc.pages } : null) || (wk && wk.pages ? { id: wk.id, pages: wk.pages } : null) || (st && st.pages ? { id: 'seat:' + Math.floor(st.x) + ',' + Math.floor(st.y ?? st.z), pages: st.pages } : null) || list.find((/** @type {any} */ e) => covers(e, p.x + dx, p.y + dy)) || list.find((/** @type {any} */ e) => e.x === p.x && e.y === p.y);
    if (!ev || !rec) return false;
    // party のあるページ（立ち絵の会話など）は、その仲間がみんな隊列にいるときだけ
    const page = pickPage(rec, ev.pages.filter((/** @type {any} */ pg) => sceneOk(pg)).filter((/** @type {any} */ pg) => !pg.party || pg.party.every((/** @type {string} */ id) => state.actors.some((/** @type {any} */ a) => a.id === id))));
    const lock = storyLockNow();
    if (lock && !isStory(lock.L, ev.id, page)) { // 物語のあいだは、ほかの出来事は起きない。町の人は物語の段に合った言葉を話す
      const pool = npc ? lock.ph.talk || [] : [];
      let d = lock.ph.examine || null;
      if (npc && pool.length) { const k = lockTalk[npc.id] ?? [...npc.id].reduce((a, c) => a + c.charCodeAt(0), 0); lockTalk[npc.id] = k + 1; d = pool[k % pool.length]; d = lock.L.variants?.[npc.id]?.[d] || d; } // その人用の言葉があればそれを（2026-11-26 STORY-NPC-IDENTITY：名前と話し方）
      if (!d) return false;
      if (npc && npc.turn !== false) state.npcFace[npc.id] = OPP[p.dir];
      state.message = { event: ev.id, dialogue: d, notes: [] };
      return true;
    }
    if (!page) return false;
    if (npc && npc.pages && npc.turn !== false) state.npcFace[npc.id] = OPP[p.dir]; // 話すと、こちらを向く
    const fresh = Object.entries(page.set?.flags || {}).filter(([k, v]) => !!rec.flags[k] !== !!v).map(([k, v]) => [k, v]); // この調べで初めて変わる旗（お知らせに使う）
    const notes = applyEffects(rec, { ...(page.give || {}), flags: { ...(page.set?.flags || {}) } });
    if (page.quiet) { settleFollowers(); state.cue = (state.cue || 0) + 1; data.onQuiet?.(page); data.onRecordChange?.(); return true; } // quiet：言葉を出さず、音と絵の変わり方だけで見せる（水門のハンドル。2026-12-31 洞窟のダンジョン）
    for (const [k, v] of fresh) { const n = data.flagNote?.(k, v); if (n) notes.push(n); } // 旗にそえるお知らせ（推理の手帳に書きこんだ、など。2026-11-29）
    state.message = { event: ev.id, dialogue: page.dialogue || null, notes, ...(page.scene ? { scene: page.scene } : {}), ...(page.shop ? { shop: page.shop } : {}), ...(page.fight ? { fight: page.fight } : {}) }; /* shop：話し終えたら店を開く（2026-11-30 サニー「お店は作ってね」） */
    data.onRecordChange?.();
    return true;
  }
  /**
   * その場の町の人の話を、話しかけたのと同じに始める（となりに立っていなくても。2026-12-06 サニー「プロローグ直後はもうすぐにビジュアルノベル」：台本 v07 CH1-01B は、プロローグのあと自動で串焼きの場面）。
   * 話せない（会話中・戦い中・その人がいない・言葉のページが無い）ときは false
   * @param {string} id
   */
  function talkTo(id) {
    const rec = data.record; if (!rec || state.message || state.battle || state.leaving) return false;
    const npc = (data.maps[state.mapId].npcs || []).find((/** @type {any} */ n) => n.id === id && npcShown(n)); if (!npc?.pages) return false;
    const page = pickPage(rec, npc.pages.filter((/** @type {any} */ pg) => sceneOk(pg))); if (!page?.dialogue) return false;
    const notes = applyEffects(rec, { ...(page.give || {}), flags: { ...(page.set?.flags || {}) } });
    state.message = { event: 'npc:' + npc.id, dialogue: page.dialogue, notes, ...(page.fight ? { fight: page.fight } : {}) };
    data.onRecordChange?.();
    return true;
  }
  /** 調べると、まだ何か起きるか（もう何も起きない物には「？」を出さない） */
  function hasMore(/** @type {any} */ e) { const pg = data.record ? pickPage(data.record, e.pages) : e.pages[0]; return !!pg && Object.keys(pg).some((k) => k !== 'when' && k !== 'note'); }
  /** 向いている先に、話せる人（talk）か調べる物（look）があるか。無ければ null（画面の「調べる」ボタンの見た目に使う。2026-11-29） */
  function facing() {
    if (state.message || state.leaving || state.battle) return null;
    const p = player(), [dx, dy] = DIR_VEC[p.dir] || [0, 0], fx = p.x + dx, fy = p.y + dy;
    if (npcAt(fx, fy)?.pages || overCounter(p, dx, dy)?.pages || walkerNear(fx, fy)?.pages || seatedAt(fx, fy)?.pages) return 'talk';
    if (queries[state.mapId].exitAt(fx, fy)?.confirm) return 'look';
    const list = (data.maps[state.mapId].events || []).filter((/** @type {any} */ e) => (e.trigger || 'examine') === 'examine' && e.pages);
    return list.some((/** @type {any} */ e) => (covers(e, fx, fy) || (e.x === p.x && e.y === p.y)) && hasMore(e)) ? 'look' : null;
  }
  /** 話せる相手のいる所（頭の上に「！」の吹き出しを出す。2026-12-10 サニー「タップして話せる時だけビックリマークみたいな吹き出しがでる」）。話せなければ null */
  function talkAt() {
    if (facing() !== 'talk') return null;
    const p = player(), [dx, dy] = DIR_VEC[p.dir] || [0, 0], fx = p.x + dx, fy = p.y + dy;
    const w = /** @type {any} */ (npcAt(fx, fy)?.pages ? npcAt(fx, fy) : overCounter(p, dx, dy) || walkerNear(fx, fy) || seatedAt(fx, fy));
    /* key：その人と、いま出る話（話が進むと変わる）。一度聞いた話の「！」をうすくするのに使う（2026-12-11） */
    const pg = w?.pages && data.record ? pickPage(data.record, w.pages) : null, key = w?.id ? w.id + '/' + (pg?.dialogue || '') : '';
    return w && Number.isFinite(w.x) && Number.isFinite(w.y) ? { x: w.x, y: w.y, key } : { x: fx, y: fy, key };
  }
  /** カウンター・机ごしに話す（2026-11-30 サニー「カウンター越しに話せるように」）：目の前のマスが通れない（カウンターなど）で人がいなければ、その一つ先の人 */
  function overCounter(/** @type {any} */ p, /** @type {number} */ dx, /** @type {number} */ dy) {
    const fx = p.x + dx, fy = p.y + dy;
    if (queries[state.mapId].passable(fx, fy) || npcAt(fx, fy)) return null;
    const far = npcAt(fx + dx, fy + dy); return far?.pages ? far : null;
  }
  /**
   * たしかめてから入る出入口（exit.confirm。2026-12-31 サニー「確認ボタンとかを考えてほしい」）：ふれると言葉と「入る／やめておく」を出し、「入る」で enter を呼ぶ。
   * confirm は出来事の pages と同じ形（when の旗で選ぶ）。as：同じ本のもう一方の頁など、別の出入口として入る。やめたあとは、向きのキーを一度はなすまで聞き直さない
   * @param {number} x @param {number} y
   */
  function askEnter(x, y) {
    const e = queries[state.mapId].exitAt(x, y), pg = e?.confirm && data.record ? pickPage(data.record, e.confirm) : null; if (!pg || storyLockNow()) return false;
    state.message = { event: 'enter:' + (pg.as || e.id), dialogue: pg.dialogue, notes: [], enter: pg.as || e.id, ...(pg.book ? { book: pg.book, ways: pg.ways } : {}) }; /* book：言葉のかわりに、本をひらく（src/ui/dungeon-book.js） */ state.askHeld = true; return true;
  }
  /** 「入る」を選んだ @param {string} id */
  function enter(id) {
    const exit = (data.maps[state.mapId].exits || []).find((/** @type {any} */ e) => e.id === id), ef = exit && effects[exit.effect], p = player(); if (!exit || state.battle || state.leaving) return false;
    state.message = null; if (!ef) { transfer(exit, null); return true; }
    state.leaving = { exit, kind: exit.effect, left: ef.leaveMs, total: ef.leaveMs, lane: 0, at: { x: p.x, y: p.y } }; return true;
  }
  /** 閉じた仕掛け（水など）の中や、高さのちがう所に残った仲間を、主人公のそばの立てる所へよせる */
  function settleFollowers() {
    const q = queries[state.mapId], p = player(), ok = (/** @type {number} */ x, /** @type {number} */ y) => q.passable(x, y) && !closedGateAt(x, y) && !q.exitAt(x, y);
    if (state.actors.slice(1).every((f) => ok(f.x, f.y) && Math.abs(q.heightAt(f.x, f.y) - q.heightAt(p.x, p.y)) <= 1)) return;
    const seen = new Set([p.x + ',' + p.y]), list = [{ x: p.x, y: p.y }], spots = [];
    for (let i = 0; i < list.length && spots.length < state.actors.length - 1; i++) for (const [dx, dy] of Object.values(DIR_VEC)) { const c = list[i], x = c.x + dx, y = c.y + dy, k = x + ',' + y; if (seen.has(k) || !ok(x, y) || Math.abs(q.heightAt(x, y) - q.heightAt(c.x, c.y)) > 1) continue; seen.add(k); list.push({ x, y }); spots.push({ x, y }); }
    state.actors.slice(1).forEach((f, i) => { const s = spots[i] || p; f.x = s.x; f.y = s.y; f.from = null; f.t = 0; }); state.trail = state.actors.slice(1).map((f) => ({ x: f.x, y: f.y }));
  }
  /** 言葉を閉じる（画面の係が呼ぶ） */
  ready = true;
  function closeMessage() { const fight = /** @type {any} */ (state.message)?.fight, goto = /** @type {any} */ (state.message)?.goto; const done = state.message?.scene; if (done && data.record) { applyEffects(data.record, { flags: { ['seen.' + done]: true } }); data.onRecordChange?.(); } /* 家族の会話は、最後まで読んで閉じたときだけ既読（そろった人は家を出るまでそのまま） */ state.message = null; state.cast = {}; state.emotes = {}; if (fight && !state.battle) state.battle = { id: fight.id || 'story', battle: fight.battle || 'normal', mapId: state.mapId, win: fight.win || null, after: fight.after || null, goto: fight.goto || null, solo: !!fight.solo, always: !!fight.always }; /* fight：言葉を読み終えたら物語の戦い（今ある戦いを置くだけ。2026-12-01） */ if (goto && dev.warpTo(goto.map, goto.x, goto.y, goto.dir) && goto.dialogue) state.message = { event: 'story-goto', dialogue: goto.dialogue, notes: [] }; /* goto：読み終えたら場所を移して、着いた所の言葉（2026-12-01 第1章 v02「6 結末」：森からノルンへ戻る） */ } // 会話が終わったら、演出で出した人や敵も消す
  /**
   * 会話の演出（2026-11-25 サニー「イベントが会話だけで見た目が何も変わらない、モブキャラとか敵とかを出して動かして」）：
   * 会話の行の act を、その行を出すときに画面の係が渡す。{spawn: id, sprite|img, h, x, y, dir}／{move: id, to: [x, y], ms}／{face: id, dir}／{hide: id}。
   * 出した人や敵は飾り（ぶつからない・話しかけられない）。会話が終わると消える
   * @param {any[]} acts
   */
  function sceneAct(acts) {
    for (const a of acts || []) {
      if (a.look) { // {look: id}：仲間（先頭の主人公は除く）が、話している人のほうを向く（2026-11-26 夜の改善・学びノート題3「話し手のほうを向く」）
        const t = state.actors.find((x) => x.id === a.look) || (state.cast[a.look] ? { x: state.cast[a.look].tx, y: state.cast[a.look].ty } : null) || (data.maps[state.mapId].npcs || []).find((x) => x.id === a.look);
        if (t) for (const f of state.actors.slice(1)) { if (f.id === a.look || f.from) continue; const dx = t.x - f.x, dy = t.y - f.y; if (dx || dy) f.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
        continue;
      }
      if (a.walk) { for (const w of [].concat(a.walk)) { const [d, n] = String(w).split(':'); for (let k = 0; k < (Number(n) || 1); k++) state.autoWalk.push(d); } continue; } // {walk: ['down:2', 'left', '=up']}（'=up' は歩き終えてからみんな上を向く）：主人公が向きの順に歩き、仲間はいつものようについてくる。言葉が出ていても歩く
      if (a.turn) { for (const f of state.actors) f.dir = a.turn; continue; } // {turn: 'up'}：みんな同じ向きに（止まって奥を見る）
      if (a.emote) { state.emotes[a.who] = { type: a.emote, t: 0, dur: a.ms || 1800 }; continue; } // {emote: surprise|question|silence|idea|note, who: 仲間の id・演出の人の id・町の人の id, ms}
      if (a.spawn) state.cast[a.spawn] = { id: a.spawn, sprite: a.sprite, img: a.img, h: a.h, tone: a.tone, fx: a.x, fy: a.y, tx: a.x, ty: a.y, t: 1, dur: 0, dir: a.dir || 'down' };
      const c = state.cast[a.move || a.face || a.hide]; if (!c) continue;
      if (a.hide) { delete state.cast[a.hide]; continue; }
      if (a.face) c.dir = a.dir;
      if (a.move) { const k = Math.min(1, c.t); c.fx = c.fx + (c.tx - c.fx) * k; c.fy = c.fy + (c.ty - c.fy) * k; c.tx = a.to[0]; c.ty = a.to[1]; c.t = 0; c.dur = Math.max(1, a.ms || 1200); const dx = c.tx - c.fx, dy = c.ty - c.fy; c.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    }
  }

  const player = () => state.actors[0];
  const moving = () => player().from !== null;

  /** 1歩を始める（プレイヤーと仲間を同時に）。通れなければ向きだけ変える。 @param {string} dir @param {number} carry */
  function tryStep(dir, carry) {
    const p = player();
    p.dir = dir;
    const [dx, dy] = DIR_VEC[dir];
    const nx = p.x + dx, ny = p.y + dy;
    // 見えている敵（マップの encounters）：まだ倒していない敵のマスへ進もうとすると戦闘になる（2026-11-22 作者「森に敵が見えていて、ぶつかると戦闘」）
    const lock = storyLockNow();
    const foe = lock || state.autoWalk.length || autoOn ? null : encounterAt(nx, ny); // 物語のあいだは戦闘にならない
    if (foe) { state.battle = { id: foe.id, battle: foe.battle, mapId: state.mapId, ...(foe.win ? { win: foe.win } : {}), ...(foe.after ? { after: foe.after } : {}) }; return false; } /* win・after：勝ったら旗を立て、勝ったあとの言葉（物語の通せんぼの敵。2026-12-06） */
    if (npcAt(nx, ny)) return false; // 町の人のマスは通れない
    if (!autoOn && !state.askHeld && askEnter(nx, ny)) return false;
    if (queries[state.mapId].exitAt(nx, ny)?.confirm) return false; // たしかめてから入る出入口へは、歩いては入らない
    if (walkerNear(nx, ny) || seatedAt(nx, ny)) return false; // 歩いている人・座っている人にもぶつかる
    if (closedGateAt(nx, ny)) return false; // 閉じている仕掛けの扉
    if (!queries[state.mapId].passable(nx, ny)) return false;
    /* 物語のあいだでも、出口のマスに物語の出来事があれば、そこへ進むとそれが起きる（2026-11-30 サニー「脇の通りここじゃないの？」：路地の先へ進むと、足止めの文ではなく終わりの文が出る） */
    if (lock && queries[state.mapId].exitAt(nx, ny) && (data.maps[state.mapId].events || []).some((/** @type {any} */ e) => e.x === nx && e.y === ny && isStory(lock.L, e.id, null) && pickPage(data.record, e.pages || [])?.when) && examine()) return false;
    if (lock && queries[state.mapId].exitAt(nx, ny)) { if (lock.ph.exit) state.message = { event: 'story-lock', dialogue: lock.ph.exit, notes: [] }; return false; } // 物語のあいだは、ほかの場所へ行かない
    // 高さが1段より大きくちがうマスへは歩けない（2階の通路へは階段からだけ上がれる。2026-11-22）
    if (Math.abs(queries[state.mapId].heightAt(nx, ny) - queries[state.mapId].heightAt(p.x, p.y)) > 1) return false;
    state.foeRest = null; // 1歩動いたら、逃げた敵ともまた戦える
    const from = { x: p.x, y: p.y };
    p.from = from; p.x = nx; p.y = ny; p.t = carry;
    pushTrail(state.trail, from, state.actors.length - 1);
    state.actors.slice(1).forEach((f, i) => {
      const target = state.trail[i];
      if (!target || (target.x === f.x && target.y === f.y)) return;
      const d = dirBetween(f, target);
      if (d) f.dir = d;
      f.from = { x: f.x, y: f.y }; f.x = target.x; f.y = target.y; f.t = carry;
    });
    state.steps++;
    return true;
  }

  /** 歩き終えたマスが出入口なら転送する @returns {boolean} */
  function checkExit() {
    const p = player();
    const exit = queries[state.mapId].exitAt(p.x, p.y);
    if (!exit) return false;
    // 出入口の演出（2026-11-22 作者の決定）：page＝外どうしでページをめくる／nook-in・nook-out＝建物・ダンジョンに入る・出る。
    // 演出のある出入口は、まず「離れる」時間（入力を受けない）を置いてから転送し、着いたあとは「着く」時間（入力を受けない）を置く
    const ef = exit.effect ? effects[exit.effect] : null;
    // 広い出入口（span）では、出入口のどのマスから出たか（lane）を覚えて、着いた先でも同じ列に着く
    const lane = exit.dir === 'left' || exit.dir === 'right' ? p.y - exit.y : p.x - exit.x;
    if (ef) { state.leaving = { exit, kind: exit.effect, left: ef.leaveMs, total: ef.leaveMs, lane, at: { x: p.x, y: p.y } }; return true; }
    transfer(exit, null, lane);
    return true;
  }
  /** @param {any} exit @param {string|null} kind @param {number} [lane] 広い出入口のどの列から出たか */
  function transfer(exit, kind, lane = 0) {
    const fromMap = state.mapId;
    // 着く先の出入口も広ければ、同じ列に着く（通れなければ、いつもの着く位置）
    const back = (data.maps[exit.to.map].exits || []).find((/** @type {any} */ b) => b.id === exit.to.exit), a = exit.to.arrive;
    let at = a;
    if (lane > 0 && back && (back.span || 1) > lane) {
      const vert = back.dir === 'left' || back.dir === 'right', cand = vert ? { ...a, y: a.y + lane } : { ...a, x: a.x + lane };
      if (queries[exit.to.map].passable(cand.x, cand.y) && !queries[exit.to.map].exitAt(cand.x, cand.y)) at = cand;
    }
    // 建物に出入りするときは、外と同じ並び・同じ向きのまま（2026-11-23 作者「ほかのキャラが瞬間移動しています。同じ並び、同じ向きでそのまま」）
    // 向きが変わる扉（左の壁の扉など）では、並びも同じだけ回す（2026-11-23 作者「左の部屋から出てくるときは工夫が必要だね」：前は並びが変わって見えた）
    const prev = state.actors, D4 = ['up', 'right', 'down', 'left'], i0 = prev[0] ? D4.indexOf(prev[0].dir) : -1, i1 = D4.indexOf(at.dir);
    const turns = i0 >= 0 && i1 >= 0 ? (i1 - i0 + 4) % 4 : -1;
    const rot = (/** @type {number} */ dx, /** @type {number} */ dy) => { for (let n = 0; n < turns; n++) [dx, dy] = [-dy, dx]; return { dx, dy }; }; // 右回りに turns 回
    const keep = (kind === 'nook-in' || kind === 'nook-out') && turns >= 0 ? prev.slice(1).map((f) => rot(f.x - prev[0].x, f.y - prev[0].y)) : undefined;
    placeParty(exit.to.map, at, keep);
    if (kind === 'room' && data.maps[exit.to.map].stage?.painted) { const v = DIR_VEC[at.dir]; for (const f of state.actors.slice(1)) { f.x = at.x - v[0]; f.y = at.y - v[1]; } state.trail = state.actors.slice(1).map((f) => ({ x: f.x, y: f.y })); } // ダンジョンの部屋から部屋へ：仲間は、主人公のうしろ（通ってきた口）からついてくる
    state.transfers++;
    state.transferLog.push({ from: fromMap, to: exit.to.map, exit: exit.id });
    state.arriveKind = kind;
    state.arriveDir = exit.dir || null; // 出た向き（ページをめくる向きに使う：右へ出たら右から、左へ出たら左から。2026-11-22 作者）
    state.transitionLeft = kind ? effects[kind].arriveMs : transitionMs;
    state.transitionTotal = state.transitionLeft;
  }

  /**
   * 固定刻みの更新。
   * @param {number} dt ミリ秒
   * @param {import('./input.js').InputState} input
   */
  let autoOn = false;
  /* 立ち止まっている間、仲間がときどき横を向いてあたりを見る（2026-12-11 自動改善：止まると全員が同じ向きのまま固まっていた）。
     7秒止まると一人ずつ、1.6秒だけ横を向いて、元の向きにもどる。歩く・話す・出来事の歩きでは止める */
  let idleMs = 0, lookI = 0, /** @type {{f:any, dir:string, to:string, ms:number}|null} */ looking = null;
  /* 立っている町の人も、ときどき横を向く（2026-12-11 自動改善）。5秒ごとに一人、2秒だけ。話しかけた人（npcFace で主人公を向いている）はさわらない。
     向きは npcFace に入れ、もどす時は自分が入れた向きのままなら消す */
  let townMs = 0, /** @type {{id:string, to:string, ms:number}|null} */ townLooking = null;
  function townLook(/** @type {number} */ dt) {
    if (townLooking) { townLooking.ms -= dt; if (townLooking.ms <= 0 || state.message) { if (state.npcFace[townLooking.id] === townLooking.to) delete state.npcFace[townLooking.id]; townLooking = null; } return; }
    if (state.message || (townMs += dt) < 5000) return; townMs = 0;
    const ns = (data.maps[state.mapId]?.npcs || []).filter((/** @type {any} */ n) => npcShown(n) && !state.npcFace[n.id] && n.turn !== false && !n.seat && !n.sit && Math.abs(n.x - player().x) + Math.abs(n.y - player().y) > 1);
    if (!ns.length) return;
    const n = ns[Math.floor(Math.random() * ns.length)], d = n.dir || 'down', side = d === 'left' || d === 'right' ? ['up', 'down'] : ['left', 'right'], to = side[Math.random() < 0.5 ? 0 : 1];
    state.npcFace[n.id] = to; townLooking = { id: n.id, to, ms: 2000 };
  }
  function idleLook(/** @type {number} */ dt) {
    const fs = state.actors.slice(1), still = !moving() && !state.message && !state.autoWalk?.length && !autoOn && fs.length > 0;
    if (looking && (!still || !state.actors.includes(looking.f))) { if (looking.f.dir === looking.to) looking.f.dir = looking.dir; looking = null; } /* ほかの決まり（会話で向きを変えた等）で向きが変わっていたら、さわらない */
    if (!still) { idleMs = 0; return; }
    idleMs += dt;
    if (looking) { looking.ms -= dt; if (looking.ms <= 0) { if (looking.f.dir === looking.to) looking.f.dir = looking.dir; looking = null; idleMs = 0; } return; }
    if (idleMs < 7000) return;
    const f = fs[lookI++ % fs.length], side = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] }[/** @type {'up'} */ (f.dir)] || ['left', 'right'];
    const to = side[(lookI + Math.round(f.x + f.y)) % 2]; looking = { f, dir: f.dir, to, ms: 1600 }; f.dir = to;
  }
  /** 会話の walk の1歩ずつ（言葉が出ているあいだも進む）。出口・踏むと始まる出来事・敵は起こさない @param {number} dt */
  function autoTick(dt) {
    if (moving()) { for (const a of state.actors) if (a.from) { a.t += dt; a.animMs += dt; } if (player().t < stepMs) return; for (const a of state.actors) if (a.from) { a.from = null; a.t = 0; } }
    let d = state.autoWalk.shift(); while (d && d[0] === '=') { for (const x of state.actors) x.dir = d.slice(1); d = state.autoWalk.shift(); } /* '=up'：歩き終えたところで、みんなその向きに */ autoOn = !!d;
    if (!d || !tryStep(d, 0)) { if (!d) for (const a of state.actors) a.animMs = 0; if (d) state.autoWalk = []; autoOn = false; }
  }
  function update(dt, input) {
    for (const c of Object.values(state.cast)) if (c.t < 1) c.t = Math.min(1, c.t + dt / c.dur);
    idleLook(dt); townLook(dt);
    // 家族の会話がまだ読まれていない家では、そろった人が順に頭に♪を出す（にぎやかに話している気配。5秒ごとに一人。読み終えたら出さない。2026-11-29）
    if (state.homeScene && !data.record?.flags?.['seen.' + state.homeScene] && !state.message) {
      state.sceneNote = (state.sceneNote || 0) + dt;
      if (state.sceneNote >= 5000) { state.sceneNote = 0; const who = (data.maps[state.mapId].npcs || []).filter((/** @type {any} */ n) => n.scene === state.homeScene || (!n.scene && (n.pages || []).some((/** @type {any} */ pg) => pg.scene === state.homeScene))); if (who.length) { const n = who[(state.sceneNoteK = ((state.sceneNoteK ?? -1) + 1)) % who.length]; state.emotes[n.id] = { type: 'note', t: 0, dur: 2400 }; } }
    }
    if (state.bump) state.bump.ms += dt;
    for (const [k, e] of Object.entries(state.emotes)) { e.t += dt; if (e.t >= e.dur) delete state.emotes[k]; } // 吹き出しは時間で消える // 演出の人や敵は、会話の間も動く
    if (!state.message) { state.clock += dt; holdWalkers(dt); } // 歩き回る町の人（walkers）の時計。話しているあいだは止める（話し相手が歩き去らないように）
    if (state.battle) { input.clearQueue(); return; } // 戦闘中はフィールドを止める
    if (state.message) { if (state.autoWalk.length || (autoOn && moving())) autoTick(dt); input.clearQueue(); input.takeAction?.(); return; } // 言葉が出ているあいだも止める（閉じるのは画面の係：closeMessage）
    if (state.leaving) { // 出入口の演出の「離れる」あいだ
      state.leaving.left = Math.max(0, state.leaving.left - dt);
      input.clearQueue();
      if (state.leaving.left <= 0) { const l = state.leaving; state.leaving = null; transfer(l.exit, l.kind, l.lane); }
      return;
    }
    if (state.transitionLeft > 0) {
      state.transitionLeft = Math.max(0, state.transitionLeft - dt);
      input.clearQueue(); // 暗転中の連打で扉へ戻らないように捨てる
      if (state.transitionLeft <= 0 && stepEvent()) { for (const a of state.actors) a.animMs = 0; } /* 着いたマスの「踏むと始まる出来事」も（ブックヌックに入ったときの吹き出し。第1章 v07 CH1-04C、2026-12-06） */
      return;
    }
    let carry = 0;
    if (!moving()) curStep = input.run ? stepMs * RUN : stepMs; // 1歩の途中では変えない（位置が跳ねないように）
    if (moving()) {
      for (const a of state.actors) if (a.from) { a.t += dt; a.animMs += dt * stepMs / curStep; } // 走るときは足も速く
      const p = player();
      if (p.t < curStep) return;
      carry = Math.min(p.t - curStep, curStep);
      curStep = input.run ? stepMs * RUN : stepMs;
      for (const a of state.actors) if (a.from) { a.from = null; a.t = 0; }
      if (checkExit()) { input.clearQueue(); return; }
      if (stepEvent()) { for (const a of state.actors) a.animMs = 0; input.clearQueue(); return; }
      if (randomEncounter()) { for (const a of state.actors) a.animMs = 0; input.clearQueue(); return; }
    }
    if (input.takeAction?.()) { if (examine()) { input.clearQueue(); return; } data.onNothing?.(); } /* onNothing：前に何も無い所で決定（ヴォルトに聞く。2026-12-31） */
    const dir = input.next();
    if (!dir) state.askHeld = false;
    if (!dir) { for (const a of state.actors) a.animMs = 0; return; }
    if (!tryStep(dir, carry)) { for (const a of state.actors) a.animMs = 0; if (!state.battle && !state.message && !state.leaving && (!state.bump || state.bump.ms >= BUMP_MS + BUMP_GAP)) state.bump = { dir, ms: 0 }; } // 通れない所へ歩こうとすると、こつんと押しかえされる（2026-12-07 自動改善）
  }

  /**
   * イベントが始まる所（しるしを出す所）：調べる出来事・町の人のうち、いま選ばれるページに mark: true があるもの。
   * 見終わって旗が立つと、次のページ（mark なし）になって消える。party のあるページは、その仲間がそろっているときだけ
   */
  /**
   * 歩き回る町の人（マップの walkers。2026-11-25 サニー「祭り感あるうごき」）：path の点をたどって行き来する（端で折り返す）。飾り（ぶつからない・話しかけられない）。
   * 位置は時計だけで決まる（何度開いても同じ動き）。{ id, sprite, tone, path: [[x,y],...], speed（マス/秒）, wait（端で立ち止まるミリ秒）, faces（はじめの端・おわりの端で止まったときの向き）, carry: 'bucket'（水おけを持つ。止まると足もとに置く） }
   */
  /** 歩き回る町の人の前に主人公か仲間がいたら、手前で立ち止まる。2秒たってもどかなければ引き返す（2026-12-08。前は、立っている主人公を通りぬけて、顔が混ざって見えた） */
  function holdWalkers(/** @type {number} */ dt) {
    for (const w of walkersNow()) {
      const key = state.mapId + ':' + w.id, h = state.walkHold[key];
      if (!w.ahead || !w.going) { if (h) h.held = 0; continue; }
      const n = h || (state.walkHold[key] = { off: 0, held: 0 });
      if (n.held > 0) n.off -= dt; n.held += dt; // はじめの1コマは進めて、「すぐ前にいる」所で止める（手前へ戻すと、止まる・歩くを1コマごとにくり返した）
      if (n.held >= 2000) { n.off += w.turn; n.held = 0; }
    }
  }
  function walkersNow() {
    if (storyLockNow()?.ph.walkers === false) return []; // 騒ぎのあいだは、歩き回る町の人はいない
    const list = data.maps[state.mapId].walkers || []; const all = list.filter((/** @type {any} */ w) => !w.beside).map((/** @type {any} */ w, /** @type {number} */ i) => {
      const P = w.path, seg = P.slice(1).map((q, k) => Math.hypot(q[0] - P[k][0], q[1] - P[k][1])), L = seg.reduce((a, b) => a + b, 0) || 1;
      const sp = (w.speed || 1) / 1000, wait = w.wait ?? 1200, cyc = 2 * L / sp + 2 * wait; const id = 'walk:' + (w.id || i), off = state.walkHold[state.mapId + ':' + id]?.off || 0, t0 = (((state.clock + i * 2371 + off) % cyc) + cyc) % cyc; let t = t0;
      let back = false, still = false; if (t < wait) still = true; else { t -= wait; if (t > L / sp) { t -= L / sp; if (t < wait) { still = true; back = true; t = L / sp; } else { t -= wait; back = true; } } }
      let d = still ? (back ? L : 0) : back ? L - t * sp : t * sp, k = 0; while (k < seg.length - 1 && d > seg[k]) { d -= seg[k]; k++; }
      const a = P[k], b = P[k + 1] || a, u = seg[k] ? Math.min(1, d / seg[k]) : 0, dx = (b[0] - a[0]) * (back ? -1 : 1), dy = (b[1] - a[1]) * (back ? -1 : 1);
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const talking = state.message?.event === id, p0 = state.actors[0], wx = a[0] + (b[0] - a[0]) * u, wy = a[1] + (b[1] - a[1]) * u;
      const face = talking ? (Math.abs(p0.x - wx) >= Math.abs(p0.y - wy) ? (p0.x > wx ? 'right' : 'left') : (p0.y > wy ? 'down' : 'up')) : null; // 話しているあいだは、こちらを向いて立ち止まる
      const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const ahead = !still && state.actors.some((p) => { const rx = p.x - wx, ry = p.y - wy, along = rx * ux + ry * uy; return along > 0.05 && along < 1.1 && Math.abs(rx * uy - ry * ux) < 0.7; }); // 進む先のすぐ前に、主人公か仲間がいる
      return { id, sprite: w.sprite, tone: w.tone, x: wx, y: wy, dir: face || (still ? w.faces?.[back ? 1 : 0] || 'down' : dir), carry: w.carry, still, moving: !still && !talking && !ahead, going: !still, ahead, ux, uy, turn: cyc + wait - 2 * t0, pages: w.pages }; // turn：同じ所で向きだけ逆になる時刻までの差
    });
    // 町の人どうし（2026-12-08）：向かいあったら二人とも止まり、少しして引き返す（出会ってあいさつしたように見える）。追いついた・立っている人がいるときは後ろの人が、道が交わるときは一覧で後の人が待つ
    all.forEach((/** @type {any} */ w, /** @type {number} */ i) => {
      if (w.going && !w.ahead && all.some((/** @type {any} */ o, /** @type {number} */ k) => {
        if (o === w) return false;
        const rx = o.x - w.x, ry = o.y - w.y, along = rx * w.ux + ry * w.uy, side = Math.abs(rx * w.uy - ry * w.ux), cross = o.going && Math.abs(w.ux * o.ux + w.uy * o.uy) < 0.5;
        return cross && k < i ? along > 0.6 && along < 1.2 && side < 1.2 : along > 0.05 && along < 1.1 && side < (cross ? 0.6 : 0.7); // 先にもう道へ入っている人は、待たずに渡りきる（相手が待つ）
      })) { w.meet = true; }
    });
    for (const w of all) if (w.meet) { w.ahead = true; w.moving = false; }
    /* 二人づれ（2026-12-31 改善案A18）：beside＝いっしょに歩く人の id、gap＝[横, 奥行き] の離れ方。歩く時は同じ向き、立ち止まると向かいあう */
    for (const w of list) { const L = w.beside && all.find((/** @type {any} */ o) => o.id === 'walk:' + w.beside); if (!L) continue;
      const [gx, gy] = w.gap || [0.8, 0], chat = L.still && !state.message; if (chat && Math.abs(gx) >= 0.5) L.dir = gx > 0 ? 'right' : 'left';
      all.push({ id: 'walk:' + w.id, sprite: w.sprite, tone: w.tone, x: L.x + gx, y: L.y + gy, dir: chat && Math.abs(gx) >= 0.5 ? (gx > 0 ? 'left' : 'right') : L.dir, still: L.still, moving: L.moving, going: false, ahead: false }); }
    return all;
  }
  function eventMarks() {
    const rec = data.record, m = data.maps[state.mapId]; if (!rec) return [];
    const has = (/** @type {any} */ pg) => sceneOk(pg) && (!pg.party || pg.party.every((/** @type {string} */ id) => state.actors.some((a) => a.id === id)));
    const out = [], lock = storyLockNow();
    for (const e of [...(m.events || []), ...(m.npcs || []).filter(npcShown)]) { if (!e.pages) continue; const pg = pickPage(rec, e.pages.filter(has)); if (pg?.mark && (!lock || isStory(lock.L, e.id, pg))) out.push({ id: e.id, x: e.x, y: e.y, npc: !!e.sprite, main: String(pg.dialogue || '').startsWith('story.') }); /* main：物語（メインクエスト）のしるし＝金の羽根ペン、ほかはサブ＝白い羽根ペン（2026-11-30 サニー） */ } // 物語のあいだは、物語のしるしだけ
    if (!lock) for (const n of (m.npcs || []).filter(npcShown)) { const pg = n.pages && pickPage(rec, n.pages.filter(has)); if (pg?.shop && !out.some((o) => o.id === n.id)) out.push({ id: n.id + ':shop', x: n.x, y: n.y, npc: true, shop: pg.shop.sign || 'assets/ui/shop/shop_herbal_sign.webp' }); } /* 店の人の頭の上に、その店の看板（2026-12-01。クエストのしるしがある人には出さない。物語の一連のあいだは出さない） */
    if (!out.some((o) => o.main)) { /* 物語の目当てが別のマップなら、そこへ向かう最初の出入口に金の羽根ペン（2026-12-05。「西門の方を確かめよう」が字だけだった） */
      const goals = new Set(questMarks().filter((q) => q.main && q.map !== state.mapId).map((q) => q.map)), ex = nextExit(data.maps, state.mapId, goals);
      if (ex) { const t = exitTile(ex, m.collision); out.push({ id: 'route:' + ex.id, x: t.x, y: t.y, npc: false, main: true }); }
    }
    return out;
  }
  /** 町の地図用（2026-11-30）：どの地図に、いま始められる出来事のしるしがあるか（main＝物語、ほかはサブ）。家の中の一場面（homeScenes）は、まだ読んでいなくて条件がそろう家に一つ */
  function questMarks() {
    const rec = data.record; if (!rec) return [];
    const partyOk = (/** @type {any} */ x) => !x.party || x.party.every((/** @type {string} */ id) => state.actors.some((a) => a.id === id));
    const out = [], lock = storyLockNow();
    for (const [mapId, m] of Object.entries(data.maps)) {
      for (const e of [...(m.events || []), ...(m.npcs || []).filter((/** @type {any} */ n) => !n.scene && flagsShow(n, rec.flags))]) {
        if (!e.pages) continue; const pg = pickPage(rec, e.pages.filter((/** @type {any} */ g) => !g.scene && partyOk(g)));
        if (pg?.mark && (!lock || isStory(lock.L, e.id, pg))) out.push({ map: mapId, main: pg.main ?? String(pg.dialogue || '').startsWith('story.'), /* main：言葉の無いしるし（宿の入口など）もメインの金の羽根ペンに（2026-12-06） */ x: e.x, y: e.y, id: e.id }); /* id：その人（手記で、立ち絵のある相手なら顔を出す。2026-12-04） */ /* x・y：その人・物のマス（地図の大きい絵に、羽根ペンの場所を出す。2026-11-30） */
      }
      if (!lock && (m.homeScenes || []).some((/** @type {any} */ h) => !rec.flags['seen.' + h.id] && flagsOk(h.when) && !(h.notDuring || []).some(flagsOk) && partyOk(h))) out.push({ map: mapId, main: false });
    }
    return out;
  }
  /** 描画用の読み取り専用の見え方（補間した位置） */
  function view() {
    return {
      mapId: state.mapId,
      battle: state.battle ? { ...state.battle } : null,
      message: state.message ? { ...state.message, notes: [...state.message.notes] } : null,
      defeated: [...state.defeated, ...(data.maps[state.mapId].encounters || []).filter((/** @type {any} */ e) => e.goneWhen && foeGone(state.mapId, e)).map((/** @type {any} */ e) => `${state.mapId}:${e.id}`)],
      cue: state.cue || 0, // 言葉のない仕掛けを動かした回数（ハンドルが回る絵に使う）
      openGates: gatesOf(state.mapId).filter((g) => g.isOpen).map((g) => g.id), // 開いた仕掛けの扉
      gateProgress: Object.fromEntries(gatesOf(state.mapId).map((g) => [g.id, g.prog])), // 仕掛けの扉の旗がそろった割合（扉の紋の光り方。2026-11-25 シナリオ室「紋が、半分だけ光っている」）
      transition: state.arriveKind || !transitionMs ? 0 : state.transitionLeft / transitionMs,
      // 出入口の演出：kind（page / nook-in / nook-out）、phase（leave＝転送の前・arrive＝転送のあと）、p（0→1）、at（踏んだ出入口のマス）
      effect: state.leaving
        ? { kind: state.leaving.kind, phase: 'leave', p: 1 - state.leaving.left / (state.leaving.total || 1), at: state.leaving.at || { x: state.leaving.exit.x, y: state.leaving.exit.y }, exit: state.leaving.exit.id }
        : state.arriveKind && state.transitionLeft > 0 ? { kind: state.arriveKind, phase: 'arrive', p: 1 - state.transitionLeft / (state.transitionTotal || 1), at: null, dir: state.arriveDir, exit: state.transferLog.at(-1)?.exit ?? null } : null, // exit：通った出入口の id（扉の音に使う）
      // きらきら光る所（2026-11-24 作者「きらきら光るオーブがあるところはアイテムが隠されているとかも」）：出来事に sparkle があり、その旗がまだ立っていない所
      sparkles: (data.maps[state.mapId].events || []).filter((/** @type {any} */ e) => e.sparkle && !(data.record?.flags?.[e.sparkle.flag]) && (!storyLockNow() || isStory(storyLockNow()?.L, e.id, null)) && Object.entries(e.sparkle.when?.flags || {}).every(([k, v]) => !!data.record?.flags?.[k] === v)).map((/** @type {any} */ e) => ({ id: e.id, x: e.x, y: e.y })), // sparkle.when：その旗がそろってから光る（2026-11-25 包み布は目撃を聞いてから）
      // 吹き出し：だれの頭の上か（仲間・演出の人・町の人）を、いまの位置で返す。p は出てからの割合（0→1）
      emotes: Object.entries(state.emotes).map(([who, e]) => {
        const a = state.actors.find((x) => x.id === who), c = state.cast[who], n = (data.maps[state.mapId].npcs || []).find((x) => x.id === who);
        const at = a ? { x: a.from ? a.from.x + (a.x - a.from.x) * Math.min(1, a.t / curStep) : a.x, y: a.from ? a.from.y + (a.y - a.from.y) * Math.min(1, a.t / curStep) : a.y } : c ? { x: c.fx + (c.tx - c.fx) * c.t, y: c.fy + (c.ty - c.fy) * c.t, h: c.h } : n ? { x: n.x, y: n.y } : null;
        return at && e.t >= 0 ? { id: who, type: e.type, p: e.t / e.dur, ...at } : null; // t がマイナス＝まだ出さない（少し待ってから出す吹き出し）
      }).filter(Boolean),
      facing: facing(), talkAt: talkAt(), lookAt: facing() === 'look' ? (() => { const p = player(), [dx, dy] = DIR_VEC[p.dir] || [0, 0]; return { x: p.x + dx, y: p.y + dy }; })() : null, // 調べる物の所（「？」の吹き出し。2026-12-10） // 話せる相手のいる所（「！」の吹き出し） // 向いている先に話せる人・調べる物があるか（talk・look・null）
      curios: state.message ? [] : (data.maps[state.mapId].events || []).filter((/** @type {any} */ e) => (e.trigger || 'examine') === 'examine' && e.pages && hasMore(e) && (!storyLockNow() || isStory(storyLockNow()?.L, e.id, null))).map((/** @type {any} */ e) => ({ x: e.x, y: e.y })), // 調べられる物のある所。仲間がそちらを見る（2026-12-31 改善案A5）
      marks: eventMarks(), // イベントが始まる所のしるし（2026-11-25 サニー「イベントが始まるところにはしるしを」）
      npcs: [...(data.maps[state.mapId].npcs || []).filter(npcShown).map((/** @type {any} */ n) => ({ id: n.id, sprite: n.sprite, tone: n.tone, x: n.x, y: n.y, dir: state.npcFace[n.id] || n.dir || 'down', glance: glancing(n.glance, data.record?.flags, state.message) })),
        ...walkersNow(),
        ...Object.values(state.cast).map((c) => ({ id: 'cast:' + c.id, sprite: c.sprite, img: c.img, h: c.h, tone: c.tone, x: c.fx + (c.tx - c.fx) * c.t, y: c.fy + (c.ty - c.fy) * c.t, dir: c.dir, moving: c.t < 1 }))], // 演出の人や敵（会話のあいだだけ）
      actors: state.actors.map((a, i) => {
        const k = a.from ? Math.min(1, a.t / curStep) : 1;
        const fx = a.from ? a.from.x : a.x, fy = a.from ? a.from.y : a.y;
        // こつん（先頭の人だけ）：壁のほうへ少し出て、すぐもどる。マスは動かない。絵だけをずらす（bx・by）。x・y に入れるとカメラもいっしょに動いて、町ごとゆれて見えた
        const bk = i === 0 && !a.from && state.bump && state.bump.ms < BUMP_MS ? Math.sin(Math.PI * state.bump.ms / BUMP_MS) * BUMP_DIST : 0, [bx, by] = bk ? DIR_VEC[state.bump.dir] : [0, 0];
        return { id: a.id, x: fx + (a.x - fx) * k, y: fy + (a.y - fy) * k, ...(bk ? { bx: bx * bk, by: by * bk } : {}), tileX: a.x, tileY: a.y, dir: a.dir, motion: a.from ? 'walk' : 'idle', animMs: a.animMs };
      }),
    };
  }

  /**
   * 仲間の並び（隊列）を変える（2026-11-22 作者「仲間の隊列を組めるようにして、その通りの順番で並ぶ」）。先頭がいまの場所に立ち、後ろはその後ろに並びなおす
   * @param {{id:string}[]} list
   */
  function setParty(list) {
    if (!list.length || state.battle) return;
    const p = player();
    data.party = list;
    placeParty(state.mapId, { x: p.x, y: p.y, dir: p.dir });
  }

  // 開発者メニュー（2026-11-22 作者「開発者メニューを作ってほしい」）
  const dev = {
    /** マップの始まりの位置へ飛ぶ（演出なし） @param {string} mapId @param {string} [spawn] */
    /** 決まった位置へ（演出つき）。短編から元の場所へもどるとき（2026-11-29） @param {string} mapId @param {number} x @param {number} y @param {string} [dir] */
    warpTo(mapId, x, y, dir = 'down') {
      const m = data.maps[mapId]; if (!m || state.battle || state.leaving || !queries[mapId].passable(x, y)) return false;
      placeParty(mapId, { x, y, dir }); state.message = null; state.arriveKind = null; state.transitionLeft = transitionMs; state.transitionTotal = transitionMs; state.transfers++;
      state.transferLog.push({ from: '(story)', to: mapId, exit: '(story)' });
      return true;
    },
    warp(mapId, spawn = 'default') {
      const m = data.maps[mapId]; if (!m || state.battle || state.leaving) return false;
      const at = m.spawns?.[spawn] || Object.values(m.spawns || {})[0]; if (!at) return false;
      placeParty(mapId, at); state.message = null; state.arriveKind = null; state.transitionLeft = transitionMs; state.transitionTotal = transitionMs; state.transfers++;
      state.transferLog.push({ from: '(dev)', to: mapId, exit: '(dev)' });
      return true;
    },
    /** その場で戦闘を始める @param {string} battle */
    fight(battle, id) { if (state.battle) return false; state.battle = { id: id || 'dev', battle, mapId: state.mapId, random: true }; return true; }, /* id：物語の戦いの名で始めると、その戦いの案内が出る（確かめ用。2026-12-05） */
    /** 戦いの手記の再戦（物語の旗は立てない。ランダムの戦いと同じあつかい。2026-12-05） @param {string} battle */
    rematch(battle) { if (state.battle) return false; state.battle = { id: 'rematch', battle, mapId: state.mapId, random: true }; return true; },
    /** ランダムの戦闘を起こさない（true）／起こす @param {boolean} off */
    setNoRandom(off) { state.devNoRandom = !!off; state.wildSteps = 0; },
    /** 倒した見えている敵を、すべて元に戻す */
    reviveFoes() { state.defeated = []; },
  };

  return {
    state, update, view, enter, endBattle, setParty, closeMessage, sceneAct, dev, transitionMs, questMarks, talkTo,
    /** 地図からのワープ（2026-11-30 サニー「地図でワープできるように」）：いま行けるか。戦闘中・移動中・会話中・物語の一連のあいだ（storyLock）は行けない */
    canTravel() { return !state.battle && !state.leaving && !state.message && !storyLockNow(); },
    /**
     * 地図で選んだ外の区画の、着く場所（spawns.default）へ移る。行けなければ false。
     * ページをめくる演出（world.effects.page）があれば、出入口を出るときと同じに、いまのページが倒れてめくれてから着く（2026-11-30 サニー「地図でワープしたらめくる演出を」）
     * @param {string} mapId @param {string} [dir] めくる向き（行き先が地図で右にあれば right、左なら left）
     */
    travel(mapId, dir = 'right') {
      const m = data.maps[mapId]; if (!m || m.kind === 'interior' || mapId === state.mapId || !this.canTravel()) return false;
      const at = m.spawns?.default || Object.values(m.spawns || {})[0]; if (!at) return false;
      const ef = effects.page, p = player();
      if (ef) { /* 仮の出口を作って、ふつうの出入口と同じ流れ（離れる→移る→着く）に乗せる */
        const exit = { id: '(map)', dir, x: p.x, y: p.y, effect: 'page', to: { map: mapId, exit: '(map)', arrive: at } };
        state.leaving = { exit, kind: 'page', left: ef.leaveMs, total: ef.leaveMs, lane: 0, at: { x: p.x, y: p.y } };
        return true;
      }
      placeParty(mapId, at); state.arriveKind = null; state.transitionLeft = transitionMs; state.transitionTotal = transitionMs; state.transfers++;
      state.transferLog.push({ from: state.mapId, to: mapId, exit: '(map)' });
      return true;
    },
    get stepMs() { return stepMs; },
    /** 歩く速さの倍率（1＝ふつう。開発用。2026-11-23 作者「急ぎたいように」） @param {number} k */
    /** 確かめ用のワープ（?warp=マップ:x,y[,向き]。2026-11-23 作者「テストの時ワープとか使ったら？」）。行けないマスなら何もしない @param {string} mapId @param {number} x @param {number} y @param {string} [dir] */
    warp(mapId, x, y, dir = 'up') { if (!data.maps[mapId] || !queries[mapId].passable(x, y)) return false; state.leaving = null; state.transitionLeft = 0; state.arriveKind = null; placeParty(mapId, { x, y, dir }); return true; },
    setStepScale(k) { stepMs = baseStepMs / Math.max(0.5, Math.min(4, Number(k) || 1)); },
  };
}
