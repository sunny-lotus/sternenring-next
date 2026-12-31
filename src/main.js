// @ts-check
// 起動だけ。部品を組み立てて loop を回す。冒険の記録は src/core/record.js、保存は src/save.js（2026-11-22 作者「NEXTが冒険の記録を持つ」）。
// 描画は2つ：紙の舞台（paper・WebGL）と平面（flat2d・Canvas 2D の予備）。右上のボタンか ?render=flat2d で切りかえる。
import { arrowKey, keyHint } from './ui/keynav.js';
import { setStoryAt as storyAt, storyNow, STORY_LABELS } from './core/story-at.js';
import { loadGameData, getJson } from './data.js';
import { InputState } from './core/input.js';
import { createField } from './core/field.js';
import { edgePoint } from './core/route.js';
import { resolveTalk, isScene } from './core/talk.js';
import { startLoop } from './core/loop.js';
import { createFlat2d } from './render/flat2d.js';
import { createPaperStage } from './render/paper-stage.js';
import { createThreeStage, RIFFLE, toneSheet } from './render/three-stage.js';
import { bindKeyboard, bindTouchpad, bindTouchGestures, bindGamepad, rumble, padToast } from './ui/controls.js';
import { createCamPanel } from './ui/cam-panel.js';
import { createNotebook } from './ui/notebook.js';
import { activeCases, migrateNornElze } from './core/mystery.js';
import { createBookPuzzle } from './ui/book-puzzle.js';
import { createDungeonBook } from './ui/dungeon-book.js';
import { createSekai } from './ui/sekai.js';
import { bookState } from './core/book-puzzle.js';
import { questList, stepDone, stepGoal } from './core/quests.js';
import { townLayout, markVisited, hasVisited, outsideOf, spotIn } from './core/town-map.js';
import { createMinimap } from './ui/minimap.js';
import { createBacklog, faceCrop } from './ui/backlog.js';
import { notebookPages, metFlag } from './core/notebook.js';
import { townOf, shownTitle } from './ui/place-card.js';
import { markKeys } from './ui/keywords.js';
import { addRuby } from './ui/ruby.js';
import { REST_FLAGS, restDue } from './core/rest-mark.js';
import { createShelf } from './ui/shelf.js';
import { createYatai, YATAI_BEST } from './ui/yatai.js';
import { stallRank, stallTier } from './core/stall-serve.js';
import { createNiwake, rankOf as niwakeRank, tierOf as niwakeTier, BEST_KEY as NIWAKE_BEST } from './ui/niwake.js';
import { createChapterEnd } from './ui/chapter-end.js';
import { symbolSvg } from './ui/symbol.js';
import { createDefeat } from './ui/defeat.js';
import { createIntro, shouldPlayIntro, gateInput, startWhenReady, INTRO_TIMING } from './render/book-intro.js';
import { createSound, decideOpenCue, nextLevel, SOUND_LEVELS, OPEN_CUE_DELAY } from './audio/sound.js';
import { createBgm, decideBgm, ambienceOf } from './audio/bgm.js';
import { storeFor, formationOf, goldOf, fieldSkills, intimacyOf, linkOpenOf, applyEffects } from './core/record.js';
import { bubbleX, bubbleY } from './core/bubble-place.js';
import { createWalkBubble } from './ui/walk-bubble.js';
import { falters, gasps, nodDelay, nodder, autoWait, autoOk } from './core/talk-gesture.js';
import { battleTut } from './core/battle-tut.js';
import { loadRecord, createSaver, askPersist, checkImport, exportName, exportText, loadTips, saveTips } from './save.js';
/* いまコントローラーで遊んでいるか（body.pad-ui）：画面の札を Tab・Enter から Start・A に変える（779-804）。メニューの中のパッドは、メニューの側（battle/js/ui.js）が同じ印を付け外しする。本棚や推理の本がキーを止める前に見るよう、いちばん先に置く */
const padUi = (/** @type {boolean} */ on) => { document.body.classList.toggle('pad-ui', on); }; window.addEventListener('keydown', (e) => padUi(!!(/** @type {any} */ (e).srPad)), true); window.addEventListener('pointerdown', () => padUi(false), true);

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const params = new URLSearchParams(location.search);

async function boot() {
  // 音の台帳は、ゲームのデータと並べて読む。読めなくても無音で進む（音はゲームの進行に要らない）
  const audioLedger = getJson('data/audio.json').catch(() => ({ sounds: [] }));
  const booksP = getJson('data/books.json').catch(() => ({ books: [] })), dungeonBooksP = getJson('data/dungeon-books.json').catch(() => ({})), sekaiP = getJson('data/sekai.json').catch(() => ({ sections: [], cells: {}, walls: [] }));
  const questsP = getJson('data/quests.json').catch(() => ({})), walkTalkP = getJson('data/walk-talk.json').catch(() => ({})), notebookP = getJson('data/notebook.json').catch(() => ({}));
  const townTilesP = getJson('data/town-tiles.json').catch(() => ({ tiles: {} })); // 町の地図の絵（たたんで真上から撮ったもの。2026-11-30） // クエストの手記（2026-11-30） // 本の謎（2026-11-30 BOOK-PUZZLE-PRODUCTION）
  const mysteriesP = getJson('data/mysteries.json').catch(() => ({ cases: [] })); // 推理短編の事件（2026-11-29 POLICY-MYSTERY-SAME-SCREEN）
  const dialogueP = getJson('data/dialogue.json').catch(() => ({ lines: {} })); // 調べたときの言葉も、はじめに並べて読む
  let day = false, charaArt = true; try { const s0 = JSON.parse(loadRecord().store['sr-settings-v1'] || '{}') || {}; day = s0.time === 'day'; charaArt = s0.chara !== 'pixel'; } catch { day = false; } // 昼の設定なら昼の背景を先に読む // キャラの絵柄は、はじめは元の絵（2026-11-26 夜 サニー「元の絵がデフォルトにしたい、ドットではなく」）
  // キャラの絵柄（2026-11-25 サニー「つけなくても開発の設定でできるように」）：開発者の窓の「キャラの絵柄」が元の絵なら、?chara=art と同じ
  if (params.get('chara') === 'art') charaArt = true; else if (params.get('chara') === 'pixel') charaArt = false;
  /* まだ仲間でない人の絵は、あとから読む（下の joinedIds と同じ決め方。?party・?lead・?only で確かめるときは全員先に） */
  let later = ['flare', 'serena', 'licht'];
  try { const r0 = loadRecord(), s1 = JSON.parse(r0.store['sr-settings-v1'] || '{}') || {}; later = later.filter((id) => !r0.flags['join.' + id]); if (s1.party === 'all') later = []; } catch { later = []; }
  if (params.get('party') || params.get('lead') || params.get('only')) later = [];
  const d = await loadGameData({ day, charaArt, later });
  const boot = { data: performance.now(), stage: 0, map: 0, draw: 0 }; // 起動にかかった時間（?perf=1 で右上に出す。2026-11-23 作者「はじめの読み込みが遅い　クロームでやると」）
  if (d.errors.length) { $('status').textContent = `データに問題があるため起動しません：\n${d.errors.join('\n')}`; $('status').classList.add('error'); return; }
  const input = new InputState({ buffer: d.world.inputBuffer });
  // ?lead=volt など：その仲間を先頭にして動かす（作者が歩きの絵を確かめるため。2026-11-22 作者「ヴォルトだけ動かしたい」）
  const leadId = params.get('lead'), party = leadId && d.ledger.party.some((/** @type {any} */ p) => p.id === leadId)
    ? [...d.ledger.party.filter((/** @type {any} */ p) => p.id === leadId), ...d.ledger.party.filter((/** @type {any} */ p) => p.id !== leadId)] : [...d.ledger.party]; // 台帳の並びは変えない（写しを並べかえる）
  // ?only=volt など：その仲間ひとりだけで歩く（ほかの仲間は出さない。作者「ヴォルト単体を見たい」）
  // 仲間の並びに無い登場人物（台帳の cast。例：フレア）も、?only= で確かめられる
  const onlyId = params.get('only'), people = [...d.ledger.party, ...(d.ledger.cast || [])];
  if (onlyId && people.some((/** @type {any} */ p) => p.id === onlyId)) party.splice(0, party.length, ...people.filter((/** @type {any} */ p) => p.id === onlyId));
  // ?party=nacht,volt,flare,serena など：その順で並べて歩く（見た目の確かめ用。2026-11-22 作者「4人並べてみようか」）。台帳の party は変えない
  const partyIds = (params.get('party') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const picked = partyIds.map((id) => people.find((/** @type {any} */ p) => p.id === id)).filter(Boolean);
  if (picked.length) party.splice(0, party.length, ...picked);
  if (later.length) party.splice(0, party.length, ...party.filter((/** @type {any} */ p) => !later.includes(p.id))); /* 絵をまだ読んでいない人は、はじめの並びに入れない */
  // 冒険の記録（2026-11-22）：起動したときに読み、戦闘・メニュー（battle/）にはブラウザの保存の代わりにこれを渡す（window.SR_RECORD_STORE）。書きかえたら少しあとに保存
  const BATTLE_BACK = 'sr-battle-return';
  const record = loadRecord(), saver = createSaver(record, { onFail: () => padToast('しおりをはさめませんでした。記録が残っていません（ブラウザの保存がいっぱいか、プライベートモードかもしれません）', 6000) }); // 黙って失わないよう、一度だけ知らせる（2026-11-30）
  if (migrateNornElze(record.flags)) saver.schedule(); /* 第1章の推理：前の版の途中の記録を今の版へ（聞き直し・確かめ直し。解けた記録はそのまま。一度だけ。2026-12-01 シナリオ室 revision7） */
  /** @type {any} */ (window).SR_RECORD_STORE = storeFor(record, () => saver.schedule());
  if (params.get('mute') === '1') { /* ?mute=1 のときは、フィールドから開く戦い・メニュー（battle/）も鳴らさない（2026-12-01 サニー「夜は音消してくれ」：戦いの画面は ?mute=1 を読まず、フィールドと共通の設定 sr-settings-v1 の大きさで鳴る）。読むときだけ「なし」に見せる（記録の設定は書きかえない） */
    const st = /** @type {any} */ (window).SR_RECORD_STORE, get0 = st.getItem;
    st.getItem = (/** @type {string} */ k) => { if (k !== 'sr-settings-v1') return get0(k); let o = {}; try { o = JSON.parse(get0(k) || '{}') || {}; } catch { o = {}; } return JSON.stringify({ ...o, se: 'off', bgm: 'off' }); };
  }
  window.addEventListener('pagehide', () => saver.now());
  /** @type {any[]} */ let mysteryCases = []; // 推理短編の事件（下で読む）
  // 推理の手掛かりを見つけた・事件が始まったときのお知らせ（金の字。2026-11-29）
  /* メインクエストの段が進んだとき、手記の新しい目当てを短く知らせる（2026-11-30 自動改善：手記を開かないと次が分からなかった） */
  const questNote = (/** @type {string} */ k, /** @type {any} */ v) => {
    const steps = (typeof questData !== 'undefined' && questData?.main?.steps) || []; if (!v || !steps.some((/** @type {any} */ x) => x.flag === k || (x.all || []).includes(k))) return null;
    const flags = { ...record.flags, [k]: true }, next = steps.find((/** @type {any} */ x) => !stepDone(x, flags)); /* 旗を書いた直後に呼ばれるので、いま立つ旗も足して数える。どの順でもよい段（all）は「（2／3）」 */
    return next ? '手記：' + stepGoal(next, flags) : null;
  };
  const notQuest = (/** @type {any} */ n) => !/^手記：/.test(String(n));
  let questLogKey = '';
  /** 手記の目当てを、左上に小さな記録の一行で出す（数秒で消える。2026-12-06） @param {string} text */
  const questLog = (text, sub = false) => {
    let el = document.getElementById('quest-log'); if (!el) { el = document.createElement('div'); el.id = 'quest-log'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.innerHTML = `<img src="assets/ui/menu/quest_quill_${sub ? 'sub' : 'main'}.webp" alt=""><span></span>`; /** @type {HTMLElement} */ (el.querySelector('span')).textContent = text.replace(/^手記：/, '');
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(/** @type {any} */ (questLog).t); /** @type {any} */ (questLog).t = setTimeout(() => el?.classList.remove('on'), 4200);
  };
  /** いまの手記の目当て（会話の続きの終わりで出す） */ const questNow = (/** @type {Record<string, boolean>} */ more = {}) => { const flags = { ...record.flags, ...more }, steps = (typeof questData !== 'undefined' && questData?.main?.steps) || [], next = steps.find((/** @type {any} */ x) => !stepDone(x, flags)); return next ? '手記：' + stepGoal(next, flags) : null; };
  const flagNote = (/** @type {string} */ k, /** @type {any} */ v) => { const q = questNote(k, v); if (q) return q; const m = v && /^mys\.([^.]+)\.(open|clue\.(.+))$/.exec(k); const c = m && mysteryCases.find((x) => x.id === m[1]); if (!c) return null; if (m[2] === 'open') return '前提を手帳に書きこんだ'; const cl = c.clues.find((/** @type {any} */ x) => x.id === m[3]); return cl && cl.kind !== 'premise' ? '手帳に書きこんだ：' + cl.name : null; }; // 前提は「手帳がひらいた」にまとめる
  /** @type {() => void} 仲間が増えたか確かめる（隊列の仕組みができてから入る） */ let onJoinCheck = () => {};
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party, record, time: () => ((params.get('time') || readSettings().time) === 'day' ? 'day' : 'night'), onRecordChange: () => { saver.schedule(); onJoinCheck(); }, flagNote, onNothing: () => walkBub?.ask(), onQuiet: (/** @type {any} */ pg) => { for (const k of [pg.se || []].flat()) sound.play(k); if (pg.say) walkBub?.rest(pg.say, 1400); /* 絵が変わったのが見えてから、仲間の一言 */ } });
  mysteryCases = (await mysteriesP).cases || [];
  const notebook = createNotebook({ cases: mysteryCases, record, field, onChange: () => saver.schedule() }); // 推理の手帳（同じ画面に重ねて開く）
  const allBooks = (await booksP).books || [], bookList = allBooks.filter((b) => !b.story); /* 物語の本（第1章の推理）は本棚・手記の本の一覧に出さない */
  /* 本棚の1は、第1章の推理「エルゼはどこへ」をもう一度（2026-12-05 サニー「１はなしで、１を今回の第１章の謎解きにして何度もできるように」）。
     物語の旗にさわらない写し（別の id・alsoSet と after なし）。物語で解いた後だけ出し、開くたびにはじめから */
  const elzeBook = allBooks.find((b) => b.id === 'norn-elze'), AGAIN_ID = 'norn-elze-again';
  const againBook = elzeBook ? { ...elzeBook, id: AGAIN_ID, after: undefined, alsoSet: undefined, needAny: ['mys.norn-elze.solved', 'story.norn.chase'] } : null;
  const puzzleBooks = againBook ? [...allBooks, againBook] : allBooks, shelfBooks = againBook ? [againBook, ...bookList] : bookList;
  const questData = await questsP, noteData = await notebookP, walkTalk = await walkTalkP; /** @type {ReturnType<typeof createWalkBubble>|null} */ let walkBub = null;
  const townTiles = (await townTilesP).tiles || {};
  /* 町の地図（メニューの「地図」のページが読む。2026-11-30 サニー「地図を作成したい」）：区画の並び・いまいる区画・区画ごとのしるしの数（金＝メイン、白＝サブ） */
  /* 地方ごとの地図（2026-11-30 サニー「地図いい感じ他の場所もお願い」）：地方＝まん中の区画と、区画の id の頭。並びは出入口のつながりから作る（town-map.js）。
     地方の名前は、いまある地図の名前から取っただけ（正本の地名を決めるものではない）。地図のページは、ふだんはいまいる地方を出し、行ったことのある地方へ切りかえられる */
  /* 東門の外の王道は、町（壁の内）のマス目からはずし、別の地方として持つ。町の地図では東門からの出口（→）で出る（2026-11-30 サニー「マップ的に北東と南東の右がない」） */
  const REGIONS = [{ id: 'norn', name: 'ノルン', center: 'norn-square', prefix: 'norn-', exclude: ['norn-kingsroad'] }, { id: 'erde', name: 'エルデ森林', center: 'erde-forest-fork', prefix: 'erde-' }, { id: 'kingsroad', name: '王道', center: 'norn-kingsroad', prefix: 'norn-kingsroad' }, { id: 'meadow', name: 'ノルン南の草原', center: 'meadow-c', prefix: 'meadow-' }]; /* 草原（2026-12-06 キュー775-4） */
  const townCache = /** @type {Record<string, any>} */ ({});
  const regionLayout = (/** @type {any} */ r) => townCache[r.id] || (townCache[r.id] = townLayout(d.maps, { center: r.center, prefix: r.prefix, exclude: r.exclude }));
  /** その区画がある地方 @param {string|null} id */
  const regionOf = (id) => REGIONS.find((r) => regionLayout(r).cells.some((/** @type {any} */ c) => c.id === id)) || null;
  /** 持ち物の頁の、すわったナハト（右むき）。外の地図と同じ黒っぽい色にして、1コマだけ切り出す（779-799） */
  let sitArt = /** @type {Promise<string>|null} */ (null);
  /** @type {any} */ (window).SR_SIT_ART = () => (sitArt ||= new Promise((ok) => {
    const im = new Image(); im.onerror = () => ok(''); im.onload = () => { const w = im.naturalWidth, h = im.naturalHeight / 4, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')?.drawImage(toneSheet('nacht', im, h, w), 0, h * 2, w, h, 0, 0, w, h); ok(c.toDataURL('image/webp', 0.92)); };
    im.src = 'assets/characters/nacht/art-sit.webp';
  }));
  /** @param {string} [want] 見たい地方の id（無ければ、いまいる地方。どこでもなければノルン） */
  /** @type {any} */ (window).SR_TOWN_MAP = (want) => {
    const here = outsideOf(d.maps, field.state.mapId), marks = /** @type {Record<string, {main:number, sub:number}>} */ ({});
    const cur = regionOf(here), reg = REGIONS.find((r) => r.id === want) || cur || REGIONS[0], L = regionLayout(reg);
    /* pins：羽根ペンの場所（区画の中の割合）。建物の中の相手は、その建物の入口に出す（地図の大きい絵に置く。2026-11-30 自動改善） */
    const pins = /** @type {Record<string, {u:number, v:number, main:boolean, face?:any}[]>} */ ({});
    for (const q of field.questMarks()) { const o = outsideOf(d.maps, q.map); if (!o) continue; const k = marks[o] || (marks[o] = { main: 0, sub: 0 }); if (q.main) k.main++; else k.sub++;
      if (q.map !== o || typeof q.x === 'number') { const s = spotIn(d.maps, o, q.map, { x: q.x ?? 0, y: q.y ?? 0 }); if (s) { const fp = q.main && q.id ? d.ledger.assets.find((/** @type {any} */ a) => a.kind === 'portrait' && a.npc === q.id) : null; (pins[o] || (pins[o] = [])).push({ u: s.u, v: s.v, main: !!q.main, ...(fp ? { face: faceCrop(fp, 22) } : {}) }); } } } /* face：メインの相手に立ち絵があれば、地図の羽根ペンの横に顔（2026-12-04 自動改善） */
    /* shops：店の場所（区画の中の割合。店の建物の入口）と店の名前（2026-11-30 自動改善：町の店を作ったので、地図で見つけられるように） */
    const shops = /** @type {Record<string, {u:number, v:number, name:string}[]>} */ ({});
    for (const [mid, m] of Object.entries(d.maps)) for (const n of /** @type {any[]} */ (m.npcs || [])) for (const pg of n.pages || []) if (pg.shop) { const o = outsideOf(d.maps, mid), s = o ? spotIn(d.maps, o, mid, { x: n.x, y: n.y }) : null; if (s) (shops[o] || (shops[o] = [])).push({ u: s.u, v: s.v, name: pg.shop.name || '店' }); }
    const lead = field.state.actors[0], spot = here && lead ? spotIn(d.maps, here, field.state.mapId, lead) : null; // いま立っている所（区画の中の割合）
    if (markVisited(record.flags, d.maps, field.state.mapId)) saver.schedule(); /* 地図を開いたときにも、いまいる区画を「行った」にする */
    /* 地方の一覧：行ったことのある区画が1つでもある地方だけ（まだ知らない地方の名前は出さない） */
    const regions = REGIONS.filter((r) => r === cur || regionLayout(r).cells.some((/** @type {any} */ c) => hasVisited(record.flags, c.id))).map((r) => ({ id: r.id, name: r.name }));
    /* 門の先の地方（行ったことのある地方なら、地図の門の文字を押してその地方の地図へ。2026-11-30 自動改善） */
    const gates = L.gates.map((/** @type {any} */ g) => { const r2 = regionOf(g.to); return { ...g, region: r2 && regions.some((x) => x.id === r2.id) ? r2.id : null, regionName: r2 ? r2.name : null }; });
    /* メインクエストの相手がいる区画（手記の「地図で見る」で開く。2026-11-30 自動改善） */
    const mq = field.questMarks().find((/** @type {any} */ q) => q.main), mainAt = mq ? outsideOf(d.maps, mq.map) : null, mainReg = mainAt ? regionOf(mainAt) : null;
    const mainIds = [...new Set(field.questMarks().filter((/** @type {any} */ q) => q.main && q.id).map((/** @type {any} */ q) => q.id))]; /* 目当ての相手の顔（手記の目当ての横に。相手が何人もいる時は、立ち絵のある人をみな。2026-12-04 自動改善） */
    const mainFaces = mainIds.map((id) => d.ledger.assets.find((/** @type {any} */ a) => a.kind === 'portrait' && a.npc === id)).filter(Boolean).slice(0, 4).map((/** @type {any} */ p) => faceCrop(p, 26));
    return { ...L, gates, mainAt, mainFaces, mainRegion: mainReg ? mainReg.id : null, region: reg.id, regionName: reg.name, regions, tiles: townTiles, here, hereName: here ? (String(d.maps[here]?.title ?? '').replace(new RegExp('^' + (cur ? cur.name : '') + '・'), '') || null) : null, /* 「ノルン・西の通り」の地方名は前に付けるので取る */ hereRegionName: cur ? cur.name : null, insideName: here && field.state.mapId !== here ? (String(d.maps[field.state.mapId]?.title ?? '').replace(new RegExp('^' + (cur ? cur.name : '') + '・'), '').replace(/（仮）/g, '').split('・')[0] || null) /* 「ノルン・家の中（仮）」→「家の中」、「銀鹿亭・一階」→「銀鹿亭」 */ : null /* 建物の中なら、その建物の名前も */ /* ほかの地方の頁を見ているとき、いまいる所を言う（2026-12-03） */, spot, travel: field.canTravel(), visited: Object.fromEntries(L.cells.map((/** @type {any} */ c) => [c.id, hasVisited(record.flags, c.id)])), inTown: L.cells.some((/** @type {any} */ x) => x.id === here), marks, pins, shops };
  };
  /** @type {any} */ (window).SR_JOURNEY = () => (questData?.main?.steps || []).filter((/** @type {any} */ x) => stepDone(x, record.flags)).length; // 表紙の星（読むだけ）
  /** @type {any} */ (window).SR_QUESTS = () => questList(record.flags, questData, mysteryCases, bookList); // メニューの「手記」のページが読む（読むだけ）
  const bookPuzzle = createBookPuzzle({ books: puzzleBooks, record, field, onClose: (talk) => { if (bookFromShelf) { bookFromShelf = false; if (talk) backToMenu.shelf = false; /* 続きの会話へ進んだ時は、あとで本棚を閉じてもメニューへ飛ばない */ else setTimeout(() => shelf.open(), 300); return; } /* 本棚から開いた本を閉じたら、本棚へもどる（前は町へ出ていた。779-794） */ if (!bookFromJournal) return; bookFromJournal = false; if (talk) return; /* 続きの会話がある時は、そちらを先に */ journalAt = 'nazo'; setTimeout(() => openStatus('quest'), 300); } /* 手記から開いた本を閉じたら、謎解きの手記へもどる（ミニゲームと同じ。前は町へ出ていた。779-790） */, onAfter: (key) => { field.state.message = { event: 'book', dialogue: key, notes: [] }; }, onSolved: () => { sound.play('sfx.mystery.solved'); setTimeout(() => sound.play('sfx.mystery.stamp'), 120); } /* 当たったら小さなチャイム、すぐ判子（「推理成功」の印が押される動きに合わせる） */, onChange: () => { saver.schedule(); sound.play('sfx.page.turn02'); } }); // 話を手帳に書く・答えたとき、紙をめくる音 // 本の謎（ゲームの上に本を開く）
  // 短編へ入る（メニューの本棚から）：いまの場所を覚えて、短編の舞台へ（2026-11-29 MYSTERY-LANTERN「現在のゲーム内から入り、元のゲームへ自然に戻れる」）
  const enterStory = (/** @type {string} */ id) => {
    const c = mysteryCases.find((x) => x.id === id); if (!c || !d.maps[c.map]) return;
    const v = field.view(), a = v.actors[0]; if (v.mapId !== c.map) record.store['sr-story-return'] = JSON.stringify({ map: v.mapId, x: a.tileX ?? a.x, y: a.tileY ?? a.y, dir: a.dir });
    saver.schedule(); field.dev.warp(c.map);
  };
  /** 本棚のミニゲーム帳から始めた遊びは、終わったら本棚に戻る（続けて遊べるように。2026-12-03） */
  let miniFromShelf = false;
  /* 手記の目次（2026-12-05 サニー「目次みたいにしてほしい・本棚のボタンいらない」）：journalAt＝メニューを開き直した時に出す手記の章、fromJournal＝手記から遊びに行った章 */
  let journalAt = '', fromJournal = '', bookFromJournal = false, bookFromShelf = false, journalPick = ''; /* journalPick＝手記で開いた札。もどった時に、カーソルをそこへ */
  /** @type {() => any[]} */ let shelfMinis = () => [];
  const backToShelf = () => { if (!miniFromShelf) return; miniFromShelf = false; if (fromJournal) { journalAt = fromJournal; fromJournal = ''; setTimeout(() => openStatus('quest'), 300); return; } setTimeout(() => shelf.open(), 300); };
  const shelf = createShelf({ onBack: () => { if (backToMenu.shelf) { backToMenu.shelf = false; menuFocus = 'storyBtn'; setTimeout(() => openStatus(), 60); } }, cases: mysteryCases, books: shelfBooks, record, field, enterStory, openBook: (id) => { if (id === AGAIN_ID) { for (const k of Object.keys(record.flags)) if (k.startsWith('book.' + AGAIN_ID + '.')) delete record.flags[k]; } bookFromShelf = true; bookPuzzle.open(id); }, onChange: () => saver.schedule(), minis: shelfMinis = () => { return [/* 743-5（2026-12-05 サニー「ゲーム性は屋台の手伝いを採用だけど、見た目は串焼き屋の屋台のほうがいい」）：二つあった串焼きを一つに。名前は串焼き屋の屋台、遊び方は屋台の手伝い（6人のお客・点数なし） */ (() => { const yb = Number(record.store[YATAI_BEST] || 0) || 0; /* 点数（2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」） */ return { id: 'kushiyaki', title: '串焼き屋の屋台', best: yb, ready: !!record.flags['story.norn.meal'], open: () => { miniFromShelf = true; yatai.open({ quit: true }); }, thumb: 'assets/mini/kushiyaki/grill_bright.webp', rank: yb ? stallRank(yb) : '', tier: stallTier(yb) }; })(),
      (() => { const b2 = Math.max(...['', '-easy', '-hard'].map((k) => Number(record.store[NIWAKE_BEST + k] || 0) || 0)); /* むずかしさごとの記録の中で、いちばん高い点 */ return { id: 'niwake', title: '荷分け', best: b2, ready: !!record.flags['story.norn.meal'], open: () => { miniFromShelf = true; niwake.open(); }, thumb: 'assets/backdrops/novel/bg_cart_street.webp', rank: b2 ? niwakeRank(b2) : '', tier: niwakeTier(b2) }; })()]; } }); /* 荷分け（2026-12-01 サニー「もっと、ミニゲームやりたい」）：屋台と同じく、オットーの店を手伝ったあとから */ /* 2026-12-01：本棚にも屋台の絵と、いちばんの記録の格（結果の頁と同じはんこ） */ // 本棚（短編と本の謎の一覧。2026-11-30）
  /* 手記の目次がメニューから読む：ミニゲーム・謎解きの本・勝ったことのある戦い（2026-12-05） */
  /** @type {any} */ (window).SR_JOURNAL = () => {
    const F = record.flags, at = journalAt; journalAt = '';
    const fights = Object.keys(F).filter((k) => k.startsWith('fought.') && F[k]).map((k) => k.slice(7));
    if (F['story.erde.fought'] && !fights.includes('ch1first')) fights.push('ch1first'); /* この記録を始める前に勝った物語の戦い */
    if (F['story.erde.won'] && !fights.includes('ch1man')) fights.push('ch1man');
    if (params.get('seizu') === '1' && !fights.includes('seizuBoss')) fights.push('seizuBoss'); /* 星図の試し（?seizu=1 の時だけ。2026-12-05） */
    const nb = notebookPages(noteData, F);
    return { at, pick: at ? journalPick : '',
      people: nb.people.map((p) => ({ ...p, face: p.portrait ? faceCrop(d.ledger.assets.find((/** @type {any} */ a) => a.id === p.portrait), 64) : null })), beasts: nb.beasts, scraps: nb.scraps, /* 人物帳・図鑑・きれはし（2026-12-31 改善案B7・B9） */
      minis: shelfMinis().filter((m) => m.ready).map(({ open: _o, ...m }) => m),
      books: shelfBooks.filter((b) => !b.needAny || b.needAny.some((/** @type {string} */ k) => F[k])).map((b) => { const s = bookState(b, F); return { id: b.id, title: b.title, thumb: b.scene?.image || '', again: !!b.needAny, state: s.solved ? 'done' : s.heard.length ? 'doing' : 'todo' }; }),
      fights, tuts: { first: !!F['tut.first'], boss: !!F['tut.boss'] } }; /* 戦いの手記の「遊び方」：教わった案内だけ（2026-12-06） */
  };
  let backToMenu = { log: false, shelf: false }, menuFocus = ''; /* menuFocus：戻った時に選んでおくボタン（logBtn・storyBtn） */ /* メニューの「会話の記録」「本棚」から開いた時は、閉じるとメニューへ戻る（2026-12-04 自動改善：閉じると町に出てしまい、パッドで遊ぶと迷った） */
  const backlog = createBacklog({ onBack: () => { if (backToMenu.log) { backToMenu.log = false; menuFocus = 'logBtn'; setTimeout(() => openStatus(), 60); } }, blocked: () => document.body.classList.contains('intro') || !!document.querySelector('#notebook:not([hidden]), #bookpz:not([hidden]), #shelf:not([hidden]), #battle-overlay') }); // 会話の記録（L キー。2026-11-30）
  // 手帳・本の謎・本棚を開く／閉じるとき、メニューと同じ本の音（2026-11-30。音は今ある sfx.book.open・close）
  for (const id of ['notebook', 'bookpz', 'shelf']) { const el = $(id); let was = el.hidden; new MutationObserver(() => { if (el.hidden === was) return; was = el.hidden; sound.play(el.hidden ? 'sfx.book.close' : 'sfx.book.open'); }).observe(el, { attributes: true, attributeFilter: ['hidden'] }); }
  // 物語の時（確かめ用。2026-11-26 夜 サニー「違うタイミングでテストさせてよ」）：ノルン導入の旗を、その時までは立て、そのあとは下ろす。?story=alarm などでも
  /** @type {any} */ (window).SR_STORY_AT = () => storyNow(record.flags); // 開発者メニューの「物語の時」が、いまの所に印をつけるのに読む（読むだけ）
  const setStoryAt = (/** @type {string} */ at) => storyAt(record.flags, at); // その区切りより後の旗（謎を解いた等）も消す（2026-12-02。src/core/story-at.js）
  const dropStoryParam = () => { const u = new URL(location.href); if (u.searchParams.has('story')) { u.searchParams.delete('story'); history.replaceState(null, '', u); } }; // 一度だけ使う（読み直すたびに戻らないように。2026-11-26 夜 サニー「いつもこれ」）
  if (params.get('story') && setStoryAt(/** @type {string} */ (params.get('story')))) saver.schedule();
  dropStoryParam();
  { // 確かめ用：?warp=test-forest:58,4（,up）で、その場所から始める（開発のときだけ使う URL。カメラの ?cam=1 と同じあつかい）
    const w = (params.get('warp') || '').match(/^([\w-]+):(\d+),(\d+)(?:,(up|down|left|right))?$/);
    if (w) field.warp(w[1], Number(w[2]), Number(w[3]), w[4] || 'up');
    /* 戦いの途中でページが落ちた・閉じた時は、戦いの前にいた所から（2026-12-08 サニー「iPhoneでクラッシュして初めからになる」）。戦いを開く時に書き、終わると消す */
    const back = record.store[BATTLE_BACK];
    if (back) { delete record.store[BATTLE_BACK]; saver.schedule(); if (!w) { try { const b = JSON.parse(back); field.warp(b.map, b.x, b.y, b.dir); } catch { /* 読めなければ、いつもの始まりから */ } } }
  }
  // 調べたときの言葉（仮の文。data/dialogue.json）
  const dialogue = await dialogueP;
  const assets = { ledger: d.ledger, images: d.images, regions: d.regions, style: d.style, ensureCast: d.ensureCast };
  // カメラ角度の調整パネル（右上の「カメラ」ボタンで開け閉め。?cam=1 なら開いて始まる）。いまのマップの値から始まる
  const camUi = createCamPanel(params, () => d.maps[field.state.mapId]?.stage?.camera, () => syncCamBtn());
  const camBtn = $('cam-toggle');
  const syncCamBtn = () => { camBtn.textContent = camUi.isOpen() ? 'カメラ：閉じる' : 'カメラ'; camBtn.setAttribute('aria-pressed', String(camUi.isOpen())); };
  camBtn.addEventListener('click', () => { camUi.setOpen(!camUi.isOpen()); syncCamBtn(); camBtn.blur(); });
  syncCamBtn();

  // 描画の用意。紙の舞台が作れなければ（WebGL 無しなど）平面に落とす
  const flatCanvas = /** @type {HTMLCanvasElement} */ ($('stage')), paperCanvas = /** @type {HTMLCanvasElement} */ ($('paper'));
  /** @type {Record<string, any>} */
  const renderers = { flat2d: createFlat2d(flatCanvas, assets) };
  let paperError = '';
  // 紙の舞台は three.js 版（作者の決定 2026-11-22 14:35：見た目は試作に合わせる）。作れなければ、これまでの素の WebGL 版、それも無理なら平面
  // ?stage=webgl1 で、これまでの素の WebGL 版を見られる（見比べ用）
  try { renderers.paper = params.get('stage') === 'webgl1' ? createPaperStage(paperCanvas, assets) : createThreeStage(paperCanvas, assets); }
  catch (e) { paperError = /** @type {Error} */ (e).message; try { renderers.paper = createPaperStage(paperCanvas, assets); } catch (e2) { paperError += ` / ${/** @type {Error} */ (e2).message}`; } }
  boot.stage = performance.now();
  let mode = params.get('render') === 'flat2d' || !renderers.paper ? 'flat2d' : 'paper';
  let shown = '';
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    for (const [k, r] of Object.entries(renderers)) { const c = k === 'paper' ? paperCanvas : flatCanvas; r.resize(c.clientWidth || window.innerWidth, c.clientHeight || window.innerHeight, dpr); }
  };
  const showMode = () => {
    flatCanvas.hidden = mode !== 'flat2d'; paperCanvas.hidden = mode !== 'paper';
    $('render-toggle').textContent = mode === 'paper' ? '表示：紙の舞台' : '表示：平面';
    shown = ''; fit();
  };
  $('render-toggle').addEventListener('click', () => {
    if (!renderers.paper) { $('status').hidden = false; $('status').textContent = `紙の舞台は使えません：${paperError}`; return; }
    mode = mode === 'paper' ? 'flat2d' : 'paper'; showMode();
  });
  window.addEventListener('resize', fit);
  /* iPhone（2026-12-08 サニー「横に引き伸ばされてる感じになる フィールドのとき」）：向きを変えた時やアドレスの帯が出入りする時、resize の知らせが、画面の大きさが決まる前に来る（または来ない）。
     古い大きさで描いた絵が、新しい大きさに引き伸ばされていた。絵の枠そのものの大きさを見張って、変わるたびに合わせる */
  if (window.ResizeObserver) { let w0 = 0, h0 = 0; const ro = new ResizeObserver(() => { const c = mode === 'paper' ? paperCanvas : flatCanvas, w = c.clientWidth, h = c.clientHeight; if (w && h && (w !== w0 || h !== h0)) { w0 = w; h0 = h; fit(); } }); ro.observe(paperCanvas); ro.observe(flatCanvas); }
  // それでも知らせが来ない時のために、1秒に1回、枠の大きさと描いている大きさの形を見比べる（2026-12-08）
  setInterval(() => { const c = mode === 'paper' ? paperCanvas : flatCanvas, w = c.clientWidth, h = c.clientHeight; if (w && h && c.height && Math.abs(c.width / c.height / (w / h) - 1) > 0.02) fit(); }, 1000);
  showMode();
  // 内装の見え方の切りかえ（元絵のまま／ドット絵）。元絵の手ざわりがあるマップ（stage.textures）だけでボタンを出す。保存はしない
  const roomBtn = $('room-toggle');
  const syncRoomUi = () => { const r = renderers.paper; const has = !!d.maps[field.state.mapId]?.stage?.textures && mode === 'paper' && !!r?.setPixelRoom;
    roomBtn.hidden = !has; if (has) { roomBtn.textContent = r.pixelRoom() ? '内装：ドット' : '内装：絵'; roomBtn.setAttribute('aria-label', '内装の見え方（押すと元絵とドット絵が入れかわる）'); } };
  roomBtn.addEventListener('click', () => { const r = renderers.paper; if (!r?.setPixelRoom) return; r.setPixelRoom(!r.pixelRoom()); shown = ''; syncRoomUi(); });

  // 開始演出「飛び出す絵本」（DEV-BOOK-001）。起動したときの最初のマップだけ。紙の舞台のときだけ。
  // - 演出中はフィールドを止め、入力の先行分は捨てる（演出のあとに勝手に歩かない）
  // - 方向の入力・「とばす」・Esc/Enter/Space・画面を触る → すぐ終わる（とばした入力では歩かない。押しつづけていれば、そのまま歩きはじめる）
  // - タブを離れた・表示を切りかえた → 終わった状態にする（戻ったとき演出を待たせない）
  // - ?intro=0 で見せない、?intro=1 で必ず見せる。端末の「動きを抑える」設定のときは見せず、オーブも止める
  // rev4：演出を見せるときは、まず閉じた本の表紙に「タップしてはじめる」（PCはクリック・Enter・Space）を一つ出す。
  //   その一押しで音を有効にしてから本がひらく（ひらく音が絵に合う）。音が使えない・断られた・読めないときも、待ちの上限で無音のまま進む。
  //   一押しは一度だけ。歩行にも「とばす」にも使わない。演出を見せないとき（?intro=0・平面・動きを抑える設定）は表紙も出さない。
  const reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const intro = createIntro(shouldPlayIntro({ param: params.get('intro'), reducedMotion, mode }), INTRO_TIMING, { cover: true });
  const skipBtn = $('intro-skip'), coverBtn = $('intro-cover');
  { const m = questList(record.flags, questData).find((q) => q.kind === 'main'), on = !!m && /** @type {any} */ (window).SR_JOURNEY() > 0, tap = window.matchMedia?.('(pointer: coarse)').matches; $('cover-label').textContent = tap ? (on ? 'タップしてつづきから' : 'タップしてはじめる') : on ? 'クリックしてつづきから' : 'クリックしてはじめる'; if (on) { const k = $('cover-mark'); k.hidden = false; const b = k.querySelector('b'); if (b) b.textContent = m.goal; } }
  { const h = document.querySelector('#prologue .hint'); if (h) h.innerHTML = keyHint(window.matchMedia?.('(pointer: coarse)').matches ? 'タップで進む' : 'クリック・Enter で進む', '[A] で進む'); } /* プロローグの下の案内も、使っている画面に合わせて（前は「タップ・クリックで進む」。2026-12-03） */
  const syncIntroUi = () => {
    skipBtn.hidden = intro.phase !== 'playing'; coverBtn.hidden = intro.phase !== 'cover';
    document.body.classList.toggle('intro', intro.blocking);
    document.body.classList.toggle('cover', intro.blocking && intro.phase !== 'playing'); // 表紙・開始待ち：十字ボタンを出さない
  };
  // 効果音（DEV-BOOK-001 rev2）。最初の操作で音を有効にする。有効でないあいだの音は捨てる（あとから遅れて鳴らさない）
  // ?mute=1：曲・効果音を「なし」で始める（作者・確認用。あとから右上のボタンで上げられる）
  const startLevel = params.get('mute') === '1' ? 'off' : undefined;
  const muteQ = params.get('mute') === '1' ? '&mute=1' : ''; /* 戦い・メニュー（battle/）にも ?mute=1 をそのまま渡す（battle/js/sound.js が読む。共通設定のなし見せとの二重の守り。2026-12-01） */
  const ledger = await audioLedger;
  const sound = createSound(ledger, { level: startLevel });
  let openCue = '';
  // 曲（rev3）：効果音とは別の経路・別の音量。マップの割当（data/audio.json の bgmByMap）どおりに流し、開始演出のあいだは流さない
  /** @type {() => void} */ let firstDrawn = () => {};
  const afterFirstDraw = new Promise((res) => { firstDrawn = () => res(undefined); setTimeout(res, 4000); }); // 描けなくても4秒で読みはじめる
  /* 設定で曲を「なし」にしているときも、はじめから「なし」で作る（曲のファイルを読まない。上げたら読む） */
  const bgmStart = startLevel ?? (() => { try { return JSON.parse(record.store['sr-settings-v1'] || '{}')?.bgm === 'off' ? 'off' : undefined; } catch { return undefined; } })();
  const bgm = createBgm(ledger, { level: bgmStart, ambLevel: startLevel, after: afterFirstDraw });
  const bgmByMap = ledger.bgmByMap || {};
  const bgmByScene = /** @type {Record<string, string|null>} */ (/** @type {any} */ (ledger).bgmByScene || {}); let seriousOn = false, /** 助かってほっとした行（ease）から、暗い背景をほどく。会話が終わるまで */ eased = false; /* 場面の曲（推理・緊迫・ミニゲーム。2026-12-05 サニー）。緊迫の曲があれば、hush の行で曲を消す代わりにそれを流す */
  /* iPhone（2026-12-08 サニー「iPhoneだと音ならないらしい」）：Web Audio の音は、何も言わないとマナーモードで消える。音楽や動画と同じ「再生」の音だと伝える（iOS 16.4 から）。
     音を全部「なし」にしているときは伝えない（ほかのアプリで流している音楽を止めないため） */
  const syncPhoneAudio = () => { try { const a = /** @type {any} */ (navigator).audioSession, t = [sound.level, bgm.level, bgm.ambLevel].some((l) => l !== 'off') ? 'playback' : 'auto'; if (a && a.type !== t) a.type = t; } catch { /* 伝えられない端末は、そのまま */ } };
  for (const ev of ['pointerdown', 'keydown', 'touchend', 'click']) window.addEventListener(ev, () => { syncPhoneAudio(); sound.unlock(ev); bgm.unlock(ev); }, { capture: true, passive: true });
  const soundBtn = $('sound-toggle');
  const syncSoundUi = () => { const l = SOUND_LEVELS.find((x) => x.id === sound.level); soundBtn.textContent = `音：${l?.label}`; soundBtn.setAttribute('aria-label', `音の大きさ：${l?.label}（押すと変わる）`); };
  soundBtn.addEventListener('click', () => { sound.unlock('sound-button'); sound.setLevel(nextLevel(sound.level)); syncSoundUi(); });
  syncSoundUi();
  const bgmBtn = $('bgm-toggle');
  const syncBgmUi = () => { const l = SOUND_LEVELS.find((x) => x.id === bgm.level); bgmBtn.textContent = `曲：${l?.label}`; bgmBtn.setAttribute('aria-label', `曲の大きさ：${l?.label}（押すと変わる）`); };
  bgmBtn.addEventListener('click', () => { bgm.unlock('bgm-button'); bgm.setLevel(nextLevel(bgm.level)); syncBgmUi(); });
  syncBgmUi();
  // 設定の統一（2026-11-22 作者「設定を統一しよう」）：曲・効果音の大きさ、表示、内装は、メニューの「設定」（フィールドと戦闘で共通）で決め、
  // 冒険の記録の sr-settings-v1 に保存する。起動したとき・メニューで変えたとき（sr-settings）に、ここで当てる。右上はメニューだけにした
  const readSettings = () => { let s = {}; try { s = JSON.parse(record.store['sr-settings-v1'] || '{}') || {}; } catch { s = {}; } return { se: 'mid', bgm: 'mid', amb: 'mid', render: 'paper', pixelRoom: false, time: 'night', deep: 'riffle', nookin: 'blur', minimap: 'off', ...s }; };
  /* ミニマップ（設定「ミニマップ：あり」の人だけ。2026-11-30 サニー） */
  const minimap = createMinimap({ town: () => /** @type {any} */ (window).SR_TOWN_MAP(), enabled: () => readSettings().minimap === 'on', hidden: () => document.body.classList.contains('intro') || document.body.classList.contains('cover') || !!field.state.message || !!document.querySelector('#battle-overlay, #notebook:not([hidden]), #bookpz:not([hidden]), #shelf:not([hidden]), #backlog:not([hidden])') });
  /* 行ったことのある区画を覚える（2026-11-30 サニー「いったところだけ」：地図からワープできるのは、歩いて入った区画だけ）。歩いて区画が変わるたびに旗を立てる。記録の旗（visited.<id>）なので、保存の形は変わらない */
  /* はじめての地方で地方の名前をまん中に出す札は消した（2026-12-05 サニー「エルデ森林２かいでてくる」：町の名前の札 placeCard と二重に出ていた。名前は placeCard ひとつで出す） */
  setInterval(() => { try {
    if (markVisited(record.flags, d.maps, field.state.mapId)) saver.schedule();
    { const id = field.state.mapId; if (d.maps[id]?.stage?.painted?.only && !record.flags['visited.' + id]) { record.flags['visited.' + id] = true; saver.schedule(); } } /* ダンジョンの部屋も覚える（本の手記の見取り図に、歩いた部屋だけがかきこまれる） */
  } catch { /* まだ用意の途中 */ } }, 500);
  let rubyOn = false, autoTalk = false;
  const applySettings = () => {
    const s = readSettings(), lv = (/** @type {string} */ v) => (SOUND_LEVELS.some((l) => l.id === v) ? v : 'mid');
    if (params.get('mute') !== '1') { sound.setLevel(lv(s.se)); bgm.setLevel(lv(s.bgm)); bgm.setAmbLevel(lv(s.amb)); syncSoundUi(); syncBgmUi(); syncPhoneAudio(); } /* 環境音は曲と別の大きさ（2026-12-04 サニー） */
    if (!params.get('render') && renderers.paper) { const m = s.render === 'flat2d' ? 'flat2d' : 'paper'; if (m !== mode) { mode = m; showMode(); } }
    const r = renderers.paper; if (r?.setPixelRoom && r.pixelRoom() !== !!s.pixelRoom) { r.setPixelRoom(!!s.pixelRoom); shown = ''; }
    if (r?.setDeepStyle) r.setDeepStyle(s.deep);
    if (r?.setNookStyle) r.setNookStyle(s.nookin); // 建物に入るときの演出（開発者の窓で見くらべる。2026-11-23 作者「全部試したい」）
    field.setStepScale(Number(s.walk) || 1); // 歩く速さ（開発者の窓だけ。2026-11-23 作者「移動速度の調整も開発のみできるように」） // 奥へ・手前へ移る演出（開発者の窓で見くらべる。2026-11-23）
    document.body.classList.toggle('text-large', s.text === 'large'); // 会話の文字を大きく（設定「会話の文字」。2026-11-29）
    rubyOn = s.ruby === 'on'; // ふりがな（2026-12-31 改善案C2）
    autoTalk = s.advance === 'auto'; // 会話の送り（自分で／自動。2026-12-31）
    document.body.classList.toggle('calm', s.motion === 'calm'); // 設定「メニューの動き：少なく」を本の謎の判子などにも（2026-11-30）
    const tm = (params.get('time') || s.time) === 'day' ? 'day' : 'night'; /* ?time=day｜night：確認用。設定は書きかえない（2026-12-07） */ if (r?.setTime && r.time() !== tm) { r.setTime(tm); shown = ''; } // 時間（昼・夜）。変えたらマップを読み直す
    syncRoomUi();
    // キャラの絵柄を変えたら、いまの場所のまま読み直す（絵は起動のときに読むため）
    if (!params.get('chara') && (s.chara !== 'pixel') !== charaArt) { saver.now(); const v = field.view(), a = v.actors[0], q = new URLSearchParams(location.search); q.set('warp', `${v.mapId}:${a.tileX},${a.tileY},${a.dir}`); location.search = q.toString(); return; }
    if (partyMode !== s.party) { partyMode = s.party; onPartyMode?.(); } // 仲間（物語どおり・5人）を変えたとき（onPartyMode は隊列の仕組みができてから入る）
  };
  /* ひと休みのしるし（2026-12-31 改善案C7）：段が済んで、会話も戦いも終わった時に一度だけ */
  const restSeen = new Set(REST_FLAGS.filter((k) => record.flags[k])); /** @type {string|null} */ let restWait = null; let restAt = 0;
  const restCard = () => { const el = document.createElement('div'); el.id = 'rest-card'; el.setAttribute('role', 'status'); el.innerHTML = '<b>ここでひと休み</b><span>しおりをはさみました</span><small>ここで閉じても、つづきから遊べます</small>'; document.body.append(el); requestAnimationFrame(() => el.classList.add('on')); setTimeout(() => el.classList.remove('on'), 6500); setTimeout(() => el.remove(), 7300); };
  const restTick = (/** @type {boolean} */ busy) => { restWait = restDue(restSeen, record.flags) || restWait; if (!restWait || busy) { restAt = 0; return; } const t = performance.now(); if (!restAt) { restAt = t + 5000; return; } if (t < restAt) return; const key = restWait; restWait = null; restAt = 0; if (saver.now()) { restCard(); walkBub?.rest(key); } }; /* 左上の新しい目当てが消えてから。残せなかった時は出さない */
  let partyMode = readSettings().party, /** @type {null|(() => void)} */ onPartyMode = null;
  applySettings();
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.stopAll(); bgm.setHidden(document.hidden); });
  const skipIntro = (/** @type {string} */ why) => { if (!intro.blocking) return; if (intro.skip(why, performance.now())) { input.clearQueue(); sound.stop('sfx.book.open'); } syncIntroUi(); };
  // 表紙の開始の一押し（人の操作の中で音を有効にする）。用意を待つのは上限まで。そのあいだにタブ離脱・表示切替で終われば始めない
  // 全画面（2026-11-23 作者「全画面をスマホ用に」）：右上の「全画面」で切りかえ。スマホ（指で触る画面）では、表紙の「はじめる」でそのまま全画面に。
  // 全画面の仕組みが無いブラウザ（iPhone の Safari）と、ホーム画面から開いた（もう全画面の）ときは、ボタンを出さない
  const fsEl = /** @type {any} */ (document.documentElement), fsDoc = /** @type {any} */ (document), fsBtn = $('fs-toggle');
  const fsCan = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
  const fsOn = () => !!(fsDoc.fullscreenElement || fsDoc.webkitFullscreenElement);

  const fsApp = !!(window.matchMedia?.('(display-mode: fullscreen)').matches || window.matchMedia?.('(display-mode: standalone)').matches || /** @type {any} */ (navigator).standalone);
  { /* iPhone の Safari（全画面の仕組みが無い）だけ、表紙に小さく「ホーム画面に追加すると全画面」の案内（2026-12-02 サニー「スマホタッチして全画面機能は？」）。共有ボタンの形を絵で。× で閉じると、もう出さない */
    const ios = /iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !fsCan);
    const seen = record.store?.['sr-ios-home-hint'] === '1'; /* 覚えるのは冒険の記録（ブラウザの保存にさわるのは save.js だけの決まり） */
    if (((ios && !fsCan) || params.get('ioshint') === '1') && !fsApp && !seen) { /* ?ioshint=1 は、確かめる時だけ（PC でも出す） */
      const tip = document.createElement('div'); tip.id = 'ios-home'; tip.setAttribute('role', 'note');
      tip.innerHTML = '<span>全画面で遊ぶには</span><svg viewBox="0 0 24 24" width="20" height="20" aria-label="共有"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H5.5v10h13V10H16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>→「ホーム画面に追加」</span><button type="button" aria-label="閉じる">×</button>';
      tip.querySelector('button')?.addEventListener('click', (e) => { e.stopPropagation(); tip.remove(); if (record.store) { record.store['sr-ios-home-hint'] = '1'; saver.schedule(); } });
      document.body.append(tip);
    }
  }
  { /* 開発者メニューで物語の時を変えて読み直した後、上に「物語の時：〜にしました」と少し出す（2026-12-02。戻ったかどうかを、話しかけなくても分かるように） */
    const at = record.store['sr-dev-story-note'];
    if (at) {
      delete record.store['sr-dev-story-note']; saver.schedule();
      const note = document.createElement('div'); note.id = 'dev-story-note'; note.setAttribute('role', 'status');
      note.textContent = '物語の時：' + (/** @type {any} */ (STORY_LABELS)[at] || at) + ' にしました';
      const show = () => { if (intro.blocking) { setTimeout(show, 250); return; } document.body.append(note); setTimeout(() => note.classList.add('out'), 3200); setTimeout(() => note.remove(), 4000); }; show(); // 表紙を開いて、町が見えてから出す
    }
  }
  const fsEnter = () => { try { const p = (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* 断られたら、そのまま */ } };
  const fsExit = () => { try { const p = (fsDoc.exitFullscreen || fsDoc.webkitExitFullscreen).call(fsDoc); if (p && p.catch) p.catch(() => {}); } catch { /* そのまま */ } };
  // 全画面のあいだは横向きに（2026-11-23 作者「全画面にしたら横にしてほしい」）。向きを決められるのは全画面のときだけ（Android）。iPhone のブラウザは向きを決められない
  const fsTurn = (/** @type {boolean} */ on) => { try { const o = /** @type {any} */ (screen).orientation; if (!o) return; if (on) { const p = o.lock?.('landscape'); if (p && p.catch) p.catch(() => {}); } else o.unlock?.(); } catch { /* 向きを決められなければ、そのまま */ } };
  const fsSync = () => { fsBtn.hidden = !fsCan || fsApp; fsBtn.textContent = fsOn() ? '全画面をやめる' : '全画面'; fsTurn(fsOn()); };
  fsBtn.addEventListener('click', () => { /** @type {HTMLElement} */ (fsBtn).blur(); if (fsOn()) fsExit(); else fsEnter(); });
  document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync); fsSync();
  { // 縦に持っているときの「横にしてね」（2026-11-26 夜 サニー「タップすると勝手に横にするとかできない？」）：全画面にできる端末（Android）は、さわると全画面にして横に固定する。iPhone のブラウザは向きを変えられないので、持ちかえてもらう
    const rot = $('rotate'), tx = rot.querySelector('p');
    if (fsCan && !fsApp && tx) tx.textContent = 'さわると横になります';
    rot.addEventListener('click', () => { if (fsCan && !fsApp && !fsOn()) fsEnter(); else fsTurn(true); setTimeout(() => { if (tx && window.matchMedia?.('(orientation: portrait)').matches) tx.textContent = 'スマホを横にしてね'; }, 1000); }); // 押しても横にならない端末では、できないことを言い続けない（2026-12-03）
  }
  // プロローグ（2026-11-25 サニー「オープニングを作成してほしい」「演出のあるテキストプロローグ」）：はじめての冒険で、表紙を押したあと、本がひらく前に流す。
  // 文は data/prologue.json。一度見たら旗 prologue.seen で次から出ない（?prologue=1 でもう一度、?prologue=0 で出さない。?warp のときも出さない）
  let prologueOn = false, prologueDone = false;
  /* プロローグのあとは、そのまま串焼きの場面（台本 v07 CH1-01B「開始：プロローグ終了後、自動」。2026-12-06 サニー「プロローグ直後はもうすぐにビジュアルノベルだよ」）：
     本が開いて町が見えたら、少し置いてオットーの話を始める。もう食べた（story.norn.meal）なら始めない。openingWait：0＝しない、1＝本が開くのを待つ、それより大きい数＝始める時刻 */
  let openingWait = 0;
  const OPENING = { npc: 'story-otto', done: 'story.norn.meal', delayMs: 300 };
  const openingTick = () => {
    if (!openingWait || intro.blocking || field.state.message || field.state.battle || field.state.transitionLeft > 0) return;
    const now = performance.now(); if (openingWait === 1) { openingWait = now + OPENING.delayMs; return; } if (now < openingWait) return;
    openingWait = 0; if (!record.flags[OPENING.done]) field.talkTo(OPENING.npc);
  };
  const playPrologue = async () => {
    const pd = await getJson('data/prologue.json').catch(() => null); if (!pd || !pd.lines?.length) return;
    const box = $('prologue'), lines = /** @type {HTMLElement} */ (box.querySelector('.lines')), motes = /** @type {HTMLElement} */ (box.querySelector('.motes'));
    /** @type {HTMLElement} */ (box.querySelector('.bg')).style.backgroundImage = `url(${pd.backdrop || 'assets/backdrops/norn_day_v02.jpg'})`;
    motes.innerHTML = Array.from({ length: 26 }, (_, i) => `<i class="mote" style="left:${(i * 37) % 100}%;--dx:${((i * 53) % 60) - 30}px;animation-duration:${9 + (i * 7) % 9}s;animation-delay:-${(i * 13) % 11}s;width:${5 + (i % 4) * 3}px;height:${5 + (i % 4) * 3}px"></i>`).join('');
    lines.innerHTML = ''; box.hidden = false; prologueOn = true; requestAnimationFrame(() => box.classList.add('on'));
    let i = -1, done = false, last = 0;
    await new Promise((resolve) => {
      const finish = () => { if (done) return; done = true; window.removeEventListener('keydown', key, true); resolve(undefined); };
      const show = () => {
        if (done) return;
        if (i >= pd.lines.length - 1) return finish();
        i++; last = performance.now();
        // 文字送り（2026-11-25 サニー「文字の移り変わりもっと、なめらかに」）：行は消して詰めるのでなく、それぞれの行が上へすべり、古い行ほど薄く、4行目はにじんで消える
        if (i === pd.lines.length - 1) bgm.ambience('town', { intro: true }); /* 最後の行から町のざわめき（4秒かけて大きく）。それまでは静か（2026-12-02 相談記録・音楽室。2026-12-05 実録の市場に替えた） */
        const l = pd.lines[i], el = document.createElement('div'); box.classList.toggle('dark', l.mood === 'dark'); el.className = 'ln' + (l.style === 'title' ? ' title' : ''); el.textContent = l.text; if (l.style === 'title') el.insertAdjacentHTML('afterbegin', `<span class="ln-sym">${symbolSvg({ ring: true, size: 64 })}</span>`); /* 題の上に作品のシンボル（章の終わりの札とそろえる。2026-12-01） */ lines.appendChild(el);
        const live = [...lines.children].filter((x) => !x.classList.contains('gone')).reverse(); let top = 0; // 新しい行から順に、真ん中から上へ積む（いちばん新しい行は真ん中、その上へ前の行の下の端をつける。前は行の高さの半分ずつで計算していて、背の高い題（シンボル入り）が下の行に重なった。2026-12-05 サニー「プロローグ重なって見える」）
        live.forEach((x, k) => { const hh = /** @type {HTMLElement} */ (x).offsetHeight; /** @type {HTMLElement} */ (x).style.setProperty('--y', (top = k === 0 ? -hh / 2 : top - hh) + 'px'); x.classList.toggle('age1', k === 1 && !/、$/.test((x.textContent || '').trim())); /* 読点で終わる行は次の行と一続きの文なので、次が出ても薄くしない（2026-12-03「白と銀の旗が、風にはためき、／笛の音に〜」） */ x.classList.toggle('age2', k === 2); if (k >= 3) { x.classList.add('gone'); setTimeout(() => x.remove(), 2000); } });
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
      };
      const next = () => { if (performance.now() - last > 600) show(); };
      const key = (/** @type {KeyboardEvent} */ e) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') finish(); else if (!e.repeat) next(); };
      const fsTap = () => { if (fsCan && !fsApp && !fsOn() && window.matchMedia?.('(pointer: coarse)').matches) fsEnter(); };   // はじめるで全画面にならなかった時も、プロローグをさわれば全画面に
      box.onclick = () => { fsTap(); next(); }; /** @type {HTMLElement} */ (box.querySelector('.skip')).onclick = (e) => { e.stopPropagation(); fsTap(); finish(); };
      window.addEventListener('keydown', key, true);
      setTimeout(show, 900);
    });
    box.classList.remove('on'); await new Promise((r) => setTimeout(r, 1000)); box.hidden = true; prologueOn = false;
    record.flags['prologue.seen'] = true; saver.now();
  };
  const wantPrologue = () => params.get('prologue') === '1' || (params.get('prologue') !== '0' && !params.get('warp') && !record.flags['prologue.seen']);
  const startFromCover = (/** @type {string} */ why) => {
    if (!(/** @type {any} */ (window)).SR_PERSIST) askPersist().then((r) => { /** @type {any} */ (window).SR_PERSIST = r; }); // 遊び始めたら、記録を消さないでとブラウザに頼む（一度だけ。2026-11-30）
    if (prologueOn) return;
    // スマホは、はじめる一押しで全画面に（ブラウザは、押したその場でしか全画面を許さない）。プロローグより先に：プロローグのあとでは「押したその場」でなくなり、断られていた（2026-11-29 サニー Android「はじめ」で全画面にならない）
    if (why === 'cover-click' && fsCan && !fsApp && !fsOn() && window.matchMedia?.('(pointer: coarse)').matches) fsEnter();
    if (!prologueDone && wantPrologue()) { // まずプロローグ（音はここで有効にする：押した操作の中でないと鳴らせない）
      prologueDone = true; sound.unlock(why); bgm.unlock(why);
      playPrologue().then(() => { openingWait = 1; startFromCover(why); }); return;
    }
    prologueDone = true;
    if (!intro.press(why, performance.now())) return;
    input.clearQueue(); syncIntroUi();
    const sOk = sound.unlock(why); bgm.unlock(why);
    const ready = sound.level === 'off' ? sOk : sOk.then((ok) => (ok ? sound.ready : ok));
    startWhenReady(ready, INTRO_TIMING.startWaitMs, (w) => { intro.begin(performance.now(), w); syncIntroUi(); });
  };
  coverBtn.addEventListener('click', () => startFromCover('cover-click'));
  /* ゲーム盤（大きな地図）の中で動くとき：表紙の案内は出さず、盤から「開いて」と来たら、本がひらく（同じ場所のページからだけ受けとる） */
  if (params.get('book') && window.parent !== window) {
    $('cover-label').style.visibility = 'hidden';
    window.addEventListener('message', (e) => { if (e.origin === location.origin && e.source === window.parent && e.data === 'sr-open-book') startFromCover('board');
      if (e.origin === location.origin && e.source === window.parent && e.data === 'sr-open-page' && intro.press('board', performance.now())) { /* 盤のページがめくれて町になるとき：本はもうひらいているので、紙の板が立つ所から始める（2026-12-31 サニー「頁がめくれるタイプがいいかも 長いから」） */
        prologueDone = true; input.clearQueue(); sound.unlock('board'); bgm.unlock('board'); intro.begin(performance.now() - INTRO_TIMING.open * 1000, 'board-page'); syncIntroUi(); } });
  }
  /* 盤へ出るとき：いつものページめくりと同じく板が倒れてカメラが引き、倒れきった所で止まって待つ。つづきのめくりは盤がする（2026-12-31 サニー「みんなたおしてカメラが引いて、パラパラ」） */
  let pageOut = false;
  if (window.parent !== window) window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent || e.data !== 'sr-page-out' || pageOut) return;
    pageOut = true; const a = field.state.actors[0], ms = d.world.effects.page.leaveMs;
    if (!field.state.leaving) field.state.leaving = { exit: { id: '', x: a.x, y: a.y }, kind: 'page', left: ms, total: ms, lane: 0, at: { x: a.x, y: a.y } };
  });
  skipBtn.addEventListener('click', () => skipIntro('skip-button'));
  paperCanvas.addEventListener('pointerdown', () => skipIntro('skip-tap'));
  window.addEventListener('keydown', (e) => {
    if (prologueOn) return;
    if (!intro.blocking || !(e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) return;
    if (intro.phase === 'cover') { if (e.code !== 'Escape') { e.preventDefault(); startFromCover('cover-key'); } return; }
    e.preventDefault();
    if (!e.repeat) skipIntro('skip-key'); // 押しっぱなしの連打では省略しない
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) skipIntro('hidden'); });
  $('render-toggle').addEventListener('click', () => skipIntro('toggle'));
  syncIntroUi();

  bindKeyboard(input); bindGamepad(); // ゲームパッドはキーとして流す（2026-11-30）
  bindTouchpad($('pad'), input); if (params.get('pad') === '1') document.body.classList.add('show-pad'); // 十字ボタンは ?pad=1 のときだけ（ふだんは見えないスティック）
  const pageEl = $('pageturn'); // めくる紙
  // 紙の角めくり（2026-11-26 夜 サニー「右下の端から紙が角からめくれる感じがいい」）：右下の角 C を指 F まで持ち上げる。折り目は C と F のまん中を通り、CF に直角。
  // めくれた所（折り目より角がわ）は下のページ（メニューの色）が見え、めくれた紙の裏は折り目で折り返して F に角が来る
  const flapEl = /** @type {HTMLElement} */ (pageEl.querySelector('.flap')), underEl = /** @type {HTMLElement} */ (pageEl.querySelector('.under'));
  let curlAt = { x: 0, y: 0 }, curlAnim = 0, curlStartX = 0, curlBackP = 0, curlBox = /** @type {HTMLElement|null} */ (null); // curlBox：閉じる途中のメニューの箱
  const clipHalf = (/** @type {number[][]} */ poly, /** @type {(p:number[])=>number} */ f) => { // f(p) < 0 の側を残す（凸多角形）
    const out = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], fa = f(a), fb = f(b); if (fa < 0) out.push(a); if ((fa < 0) !== (fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out;
  };
  const curl = (/** @type {number} */ fx, /** @type {number} */ fy) => {
    const W = window.innerWidth, H = window.innerHeight; curlAt = { x: fx, y: fy };
    const dx = W - fx, dy = H - fy, L = (dx * dx + dy * dy) / 2; if (dx * dx + dy * dy < 4) { pageEl.hidden = true; return; }
    pageEl.hidden = false;
    // めくれた所：画面のうち、折り目より角がわ（下のページが見える）
    const under = clipHalf([[0, 0], [W, 0], [W, H], [0, H]], (p) => -((p[0] - fx) * dx + (p[1] - fy) * dy - L));
    const underClip = under.length ? 'polygon(' + under.map((p) => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')' : 'polygon(0 0)';
    underEl.style.clipPath = underClip; if (curlBox) { curlBox.style.clipPath = underClip; pageEl.classList.toggle('back', curlBox.classList.contains('ready')); } // メニューはめくれた所だけ。中身が読めるまでは、下のページの色を見せる（ちらつかないように）
    // めくれた紙の裏：角を F に、紙のふちは折り目で折り返した向き
    const ang = Math.atan2(dy, dx) + Math.PI / 2, c2 = Math.cos(2 * ang), s2 = Math.sin(2 * ang);
    const refl = (/** @type {number} */ vx, /** @type {number} */ vy) => [c2 * vx + s2 * vy, s2 * vx - c2 * vy];
    const a = refl(-1, 0), b = refl(0, -1); // 紙の「左へ」「上へ」が、折り返してどちらを向くか
    flapEl.style.width = W + 'px'; flapEl.style.height = H + 'px';
    flapEl.style.transform = `matrix(${a[0]},${a[1]},${b[0]},${b[1]},${fx},${fy})`;
    const flap = clipHalf([[0, 0], [W, 0], [W, H], [0, H]], (p) => p[0] * dx + p[1] * dy - L); // 紙のうち、折り目まで
    flapEl.style.clipPath = flap.length ? 'polygon(' + flap.map((p) => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')' : 'polygon(0 0)';
  };
  const curlBack = () => { // めくりきった紙を右下の角へもどす（メニューを閉じるとき）
    const W = window.innerWidth, H = window.innerHeight, from = { x: -W * 0.9, y: H * 0.85 }, t0 = performance.now(), dur = 380;
    cancelAnimationFrame(curlAnim);
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = k * k * (3 - 2 * k); curl(from.x + (W - from.x) * e, from.y + (H - from.y) * e); if (k < 1) curlAnim = requestAnimationFrame(step); else pageEl.hidden = true; };
    curlAnim = requestAnimationFrame(step);
  };
  const curlEnd = (/** @type {boolean} */ open) => { // 離したら、めくりきる（開く）か、角をもどす
    if (open) tipDone('page');
    const W = window.innerWidth, H = window.innerHeight, from = { ...curlAt }, to = open ? { x: -W * 0.9, y: H * 0.85 } : { x: W, y: H }, t0 = performance.now(), dur = open ? 320 : 220;
    cancelAnimationFrame(curlAnim);
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) * (1 - k); curl(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
      if (k < 1) { curlAnim = requestAnimationFrame(step); return; }
      const box = curlBox; curlBox = null; pageEl.classList.remove('back'); pageEl.hidden = true;
      if (box) { box.style.clipPath = ''; if (open) sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); else { const c = statusUi; if (c) { statusUi = null; c.remove(); setTimeout(makeSpare, 600); } } } /* めくりきったら紙の音。もどしたら音を出さずに消す */ /* curlopen は外さない：外すと本をひらく動きがもう一度流れた（2026-11-26 夜 サニー「めくったときに、前のモーションが残ってる」） */ else if (open && !field.state.message) openStatus(); }; // めくりきったらメニューのまま、もどしたらメニューをすぐ消す
    curlAnim = requestAnimationFrame(step);
  };
  const curlOpen = () => { // 右下の角から紙をめくってメニューを開く（指でめくるのと同じ見え方。コントローラーの Start 用）
    if (curlBox || statusUi || field.state.message || battleUi || intro.blocking) return;
    openStatus(undefined, true); if (!statusUi) return;
    curlBox = statusUi; curlBox.classList.add('curlopen'); pageEl.classList.add('back');
    const W = window.innerWidth, H = window.innerHeight, t0 = performance.now(), dur = 240, to = { x: W * 0.45, y: H * 0.72 };
    cancelAnimationFrame(curlAnim); curl(W - 3, H - 3);
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = k * k; curl(W + (to.x - W) * e, H + (to.y - H) * e); if (k < 1) curlAnim = requestAnimationFrame(step); else curlEnd(true); };
    curlAnim = requestAnimationFrame(step);
  };
  // タップした所に小さな光の輪（押せたことが分かるように。2026-11-29）
  const tapRing = (/** @type {number} */ x, /** @type {number} */ y) => { const r = document.createElement('i'); r.className = 'tap-ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 500); };
  const TOUCH_UI = !!window.matchMedia?.('(pointer: coarse)').matches && params.get('ui') !== '1'; // スマホはボタンを出さない（?ui=1 で出す）
  if (TOUCH_UI) document.body.classList.add('touch-ui');
  // はじめての人への、指の操作の案内（2026-12-10 サニー「初めてやった人が話しかける動作、メニューを開く動作がわからなかったね」）：スマホだけ。
  // 話せる人・調べる物の前に立つと、右側に「タップ」の輪。1回できたら、もう出さない。そのあと右下のすみに、めくれる紙の角（＝メニュー）。1回めくって開いたら、もう出さない。
  // 覚えたことはセーブとは別に、この端末に残す（はじめの情報は少なく：一度に1つだけ、要る場面でだけ出す）
  const TIP_PAGE_MS = 40000, tips = loadTips();
  const tipDone = (/** @type {string} */ k) => { if (tips[k]) return; tips[k] = 1; saveTips(tips); };
  const tapTip = $('tip-tap'), pageTip = $('tip-page'), walkTip = $('tip-walk'); let freeMs = 0, freeAt = 0, walkFrom = '';
  const placeTips = (/** @type {any} */ fv) => {
    if (!TOUCH_UI || !tapTip || !pageTip) return;
    const now = performance.now(), busy = !!field.state.message || intro.blocking || mode !== 'paper' || !!statusUi || !!battleUi || document.body.classList.contains('cover') || /^(nook|page|dive|emerge)/.test(fv.effect?.kind || '');
    if (!busy && freeAt) freeMs += Math.min(200, now - freeAt); freeAt = now; // 自由に歩けた時間（会話や演出の間は数えない）
    const talkOpen = !!field.state.message && !intro.blocking && mode === 'paper' && !statusUi && !battleUi && !document.body.classList.contains('cover'); // 会話の窓・吹き出しが出ている（はじめの1回は「タップでつづき」）
    const t = (!busy && !tips.tap && (fv.facing === 'talk' || fv.facing === 'look')) || (talkOpen && !tips.next);
    if (t) { const w = talkOpen ? 'つづき' : fv.facing === 'talk' ? '話す' : '調べる'; const b = tapTip.querySelector('span'); if (b && b.textContent !== w) b.textContent = w; }
    tapTip.hidden = !t;
    /* 歩き方（2026-12-10 自動改善）：はじめて自由に動ける時、左がわに、指でなぞる輪と点。1マスでも歩いたら、もう出さない */
    { const p = fv.actors?.[0], k = p ? `${fv.mapId || ''}:${Math.round(p.x)},${Math.round(p.y)}` : ''; if (!busy && k) { if (!walkFrom) walkFrom = k; else if (k !== walkFrom) tipDone('walk'); } }
    if (walkTip) walkTip.hidden = busy || t || !!tips.walk || freeMs < 1500;
    pageTip.hidden = busy || t; // 右下の紙の角は、スマホではいつも出す（2026-12-10 サニー「右下の角っ子にメニューをめくる部分があるといい」）
    pageTip.classList.toggle('quiet', !!tips.page || !(tips.tap || freeMs > TIP_PAGE_MS)); // 「めくってメニュー」の字と指の点は、はじめの1回だけ
  };
  /* 話せる時だけ、相手の頭の上に「！」の吹き出し（2026-12-10 サニー「タップして話せる時だけビックリマークみたいな吹き出しがでる」「それをタップするとはなせるし、右側をタップしても話せる」） */
  const talkMark = $('talk-mark');
  /* 一度調べた物の「？」・一度聞いた話の「！」はうすく（2026-12-11 自動改善：まだ見ていない物と見分ける。人は話が進むと濃くもどる）。開いている間だけ覚える（セーブには入れない） */
  const lookedAt = new Set(); let lookKey = ''; const lookTimes = /** @type {Record<string, number>} */ ({}); /* 何度も調べた物は、動きが変わる（2026-12-31 改善案A17） */
  const placeTalkMark = (/** @type {any} */ fv) => {
    if (!talkMark) return;
    if (field.state.message && lookKey) { lookedAt.add(lookKey); const [px, py] = lookKey.split(':')[1].split(',').map(Number); if (Number.isFinite(px) && Number.isFinite(py)) renderers.paper?.touch?.(px, py, lookTimes[lookKey] = (lookTimes[lookKey] || 0) + 1); lookKey = ''; }
    const at = fv.talkAt || fv.lookAt, look = !fv.talkAt; if (!field.state.message) lookKey = !at ? '' : look ? field.state.mapId + ':' + at.x + ',' + at.y : at.key ? field.state.mapId + ':' + at.key : ''; /* 調べる物の前では「？」（2026-12-10 自動改善：美術室の balloon_question。使われていなかった） */
    const busy = !at || !!field.state.message || intro.blocking || mode !== 'paper' || !!statusUi || !!battleUi || document.body.classList.contains('cover') || /^(nook|page|dive|emerge)/.test(fv.effect?.kind || '');
    const s = busy ? null : renderers.paper?.screenAt?.(at.x, at.y, look ? 1.9 : 3.1);
    /* 調べる物・話す人が主人公のうしろ（奥）にあると、「？」「！」が主人公の頭に重なった。重なる時は、主人公の頭の上へ逃がす（2026-12-11 自動改善） */
    const ld = fv.actors?.[0], hd = s && ld ? renderers.paper?.screenAt?.(ld.x, ld.y, 2.4) : null;
    if (s && hd && Math.abs(s.x - hd.x) < 36 && s.y > hd.y - 30) s.y = hd.y - 30;
    /* 一度聞いた話の人は「！」の代わりに「…」（2026-12-11 自動改善：美術室の balloon_silence。まだ使っていなかった。サニーに見てもらう） */
    const heard = !look && !!lookKey && lookedAt.has(lookKey), kind = look ? 'look' : heard ? 'heard' : 'talk';
    if (s && talkMark.dataset.k !== kind) { talkMark.dataset.k = kind; const im = talkMark.querySelector('img'); if (im) im.src = look ? 'assets/ui/balloon_question.webp' : heard ? 'assets/ui/balloon_silence.webp' : 'assets/ui/balloon_surprise.webp'; talkMark.setAttribute('aria-label', look ? '調べる' : '話す'); talkMark.hidden = true; }
    talkMark.classList.toggle('seen', !!lookKey && lookedAt.has(lookKey));
    const was = !talkMark.hidden; talkMark.hidden = !s; if (s) { talkMark.style.left = s.x + 'px'; talkMark.style.top = s.y + 'px'; }
    /* 出た時は、ぽんと飛び出す（2026-12-10 自動改善：すっと現れるだけで目に入りにくかった）。動きをおさえる設定では出さない */
    if (s && !was && !document.body.classList.contains('calm') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) talkMark.querySelector('img')?.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.18)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  };
  talkMark?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tipDone('tap'); input.pressAction(); });
  bindTouchGestures([paperCanvas, $('stage')], input, { pad: $('pad'), stick: $('stick'), inMessage: () => !!field.state.message, blocked: () => document.body.classList.contains('cover') || !!document.getElementById('battle-overlay'),
    onTap: (x, y) => { if (TOUCH_UI && !field.state.message && x > window.innerWidth - 72 && y > window.innerHeight - 72) { tipDone('page'); curlOpen(); return; } /* 右下の紙の角を押しても、めくってメニュー */ if (field.state.message) tipDone('next'); else if (actFacing === 'talk' || actFacing === 'look') tipDone('tap'); tapRing(x, y); if (!closeMsg()) input.pressAction(); }, onSwipeDown: () => { if (fsOn()) fsExit(); },
    // 右のはしから紙をめくる（2026-11-26 夜 サニー「右からスライドしたらその指に沿って紙をめくる感じ」）：めくった量だけ紙が左へ回る。開ききったらメニュー
    onPage: (x, y) => { // めくり始めたら、下にもうメニューを開いておき、めくれた所だけ見せる（2026-11-26 夜 サニー「めくったらもうメニューが見えるように」）
      if (!curlBox && !statusUi && !field.state.message) { openStatus(undefined, true); if (statusUi) { curlBox = statusUi; curlBox.classList.add('curlopen'); pageEl.classList.add('back'); } }
      curl(x, y); },
    onPageEnd: (open) => curlEnd(open) }); // 右側の1回タップ＝調べる・話す・決定（2026-11-29 左のタップでは調べない）、左半分のドラッグ＝歩く、左を2回目でドラッグ＝走る（2026-11-26 夜 サニー）
  // 言葉の窓（2026-11-22 作者「フィールドの出来事から記録を書きかえる」）：調べた出来事の言葉と、手に入れたもののお知らせ（金の字）。
  // 調べる（Enter・Space・Z・画面の「調べる」）か、窓を押すと閉じる。閉じた同じ押しで、また調べてしまわないようにする
  const msgBox = $('msg'); let msgShownAt = 0;
  /** 手に入れた持ち物のお知らせに、その品の絵（美術・演出室 ART-INVENTORY-ICONS-20261203。2026-12-03） */
  const ITEM_ICON = /** @type {Record<string, string>} */ ({ '薬草': 'assets/items/item_herb.webp', '霊水': 'assets/items/item_spirit_water.webp', '清め薬': 'assets/items/item_cleanse.webp', '気付け薬': 'assets/items/item_revive.webp', '野草': 'assets/items/material_wild_grass.webp', '澄んだ水': 'assets/items/material_clear_water.webp', '光る苔': 'assets/items/material_glowing_moss.webp', '白い塩': 'assets/items/material_white_salt.webp', '苦い根': 'assets/items/material_bitter_root.webp' }); /* 素材も（ART-MATERIAL-ICONS-20261203） */
  // 吹き出し（2026-11-26 夜 サニー「イベント以外は吹き出しでしゃべるように」）：町の人・座っている人・歩いている人に話しかけたふだんの会話。物語の場面（scene.・story.）と調べた物の言葉は下の箱のまま
  let actFacing = /** @type {string|null|undefined} */ (undefined); // 「調べる」ボタンの見た目（向いている先に人・物があるか）
  const bubbleEl = $('bubble'); let chatOn = false, chatSpk = /** @type {any} */ (null), storyBub = false, spokeKey = '';
  /* 第1章「4 探索」から先の物語は、絵の場面（ノベル）でなく、ちびキャラの頭の上の吹き出しで進める（2026-12-06 サニー「4探索以降はちびキャラの吹き出しで進めていきたい」）。
     その場にちびキャラがいる人（仲間・町の人）の言葉は吹き出し、いない人の言葉と地の文は、いつもの窓 */
  const BUBBLE_STORY = /^story\.(erde\.(1|2|4|4b|4e)|norn\.(gate|go-west))$/; /* 6 結末（norn.8）も絵の場面（778-10） */ /* v07（778-7）：西門へ向かうところから（横丁・西門・森の入口・小道）。5 決戦（erde.5・6b・7）は絵の場面（ノベル）に戻す（ED13、778-9） */
  const storyBubble = (/** @type {string} */ key) => BUBBLE_STORY.test(key) && !!renderers.paper?.screenAt && mode === 'paper';
  const storySpk = (/** @type {any} */ l) => { // 吹き出しを出す相手（いなければ null）
    const v = field.view(), a = l?.member || l?.actor;
    if (a && v.actors.some((/** @type {any} */ x) => x.id === a)) return { actor: a };
    if (l?.npc && v.npcs.some((/** @type {any} */ n) => n.id === l.npc)) return { npc: l.npc };
    const n = a && v.npcs.find((/** @type {any} */ x) => x.id === 'story-' + a); if (n) return { npc: n.id };
    // 名前（who）が台帳の登場人物の名前と同じで、その人がこの地図にいれば、その人の吹き出しに（例：オットー。キュー775-7、2026-12-06）
    const p = l?.who && people.find((/** @type {any} */ q) => q.name === l.who), m = p && v.npcs.find((/** @type {any} */ x) => x.id === p.id); return m ? { npc: m.id } : null;
  };
  const isChat = (/** @type {any} */ m, /** @type {string} */ key) => {
    const ev = m.event || '', who = ev.startsWith('npc:') || ev.startsWith('seat:') || field.view().npcs.some((/** @type {any} */ n) => n.id === ev);
    return who && !/^(scene\.|story\.(?!norn\.mob))/.test(key) && !!renderers.paper?.screenAt && mode === 'paper';
  };
  const chatTarget = (/** @type {any} */ l) => { // 話す人：仲間の合いの手はその仲間、ほかは話しかけた相手
    const ev = field.state.message?.event || '';
    if (l?.member) return { actor: l.member };
    if (l?.npc && field.view().npcs.some((/** @type {any} */ n) => n.id === l.npc)) return { npc: l.npc }; // 何人もいる会話（家族の会話）：その行を話す人から（2026-11-29）
    if (ev.startsWith('seat:')) { const [x, y] = ev.slice(5).split(',').map(Number); return { x, y, up: 2.2 }; }
    return { npc: ev.startsWith('npc:') ? ev.slice(4) : ev };
  };
  const placeBubble = () => {
    if (!chatOn || !chatSpk) return;
    const v = field.view(), t = chatSpk;
    const p = t.actor ? v.actors.find((/** @type {any} */ a) => a.id === t.actor) : t.npc ? v.npcs.find((/** @type {any} */ n) => n.id === t.npc) : t;
    const q = t.actor && renderers.paper?.seenAt?.(t.actor) || p, s = p && renderers.paper?.screenAt?.(q.x, q.y, t.up ?? 2.9);
    if (!s) { bubbleEl.style.opacity = '0'; return; }
    bubbleEl.style.opacity = '1'; { const bx = bubbleX(window.innerWidth, bubbleEl.offsetWidth, s.x); bubbleEl.style.left = bx.cx + 'px'; bubbleEl.style.setProperty('--tail-dx', bx.dx + 'px'); } /* 吹き出しは幅ぶん画面の中に収め、しっぽだけ話す人の方へずらす（2026-12-03：はしの人では半分が画面の外に出た） */ bubbleEl.style.top = bubbleY(bubbleEl.offsetHeight, s.y, $('hud').offsetHeight > 0) + 'px'; /* 奥の人の2行の吹き出しが、画面の上からはみ出して名前が切れていた（2026-11-29） */
  };
  bubbleEl.addEventListener('pointerdown', (e) => { e.preventDefault(); closeMsg(); });
  walkBub = createWalkBubble({ data: walkTalk, field, record, names: (id) => people.find((/** @type {any} */ p) => p.id === id)?.name || '', html: (t) => said({ text: t }), changed: () => saver.schedule(),
    step: () => ((questData?.main?.steps || []).find((/** @type {any} */ x) => !stepDone(x, record.flags))?.flag ?? null),
    place: (el, who) => { const a = field.view().actors.find((/** @type {any} */ x) => x.id === who), q = renderers.paper?.seenAt?.(who) || a, s = mode === 'paper' && a && renderers.paper?.screenAt?.(q.x, q.y, 2.9); if (!s) return false;
      const bx = bubbleX(window.innerWidth, el.offsetWidth, s.x); el.style.left = bx.cx + 'px'; el.style.setProperty('--tail-dx', bx.dx + 'px'); el.style.top = bubbleY(el.offsetHeight, s.y, $('hud').offsetHeight > 0) + 'px'; return true; } });
  /* 目当て（金の羽根ペン）が画面の外にある時、画面の縁に金の矢印（2026-12-05 自動改善）。西の通りの西門のように、印が画面の端や外だと見落とす。
     会話・本・ミニゲームなど「調べる」ボタンが隠れている間と、表紙・ブックヌックの出入りの間は出さない。0.15秒に1回だけ測る */
  const routeEl = $('route-edge'), actEl = $('act-btn'); let routeAt = 0;
  const placeRouteEdge = (/** @type {any} */ fv) => {
    const now = performance.now(); if (now - routeAt < 150) return; routeAt = now;
    const m = (fv.marks || []).find((/** @type {any} */ k) => k.main), busy = !m || !!field.state.message || intro.blocking || mode !== 'paper' || /^(nook|page|dive|emerge)/.test(fv.effect?.kind || '') /* 場所を移る演出の間（2026-12-08：ページをめくる間も、はしの矢印が動き回っていた） */ || !!document.getElementById('battle-overlay') /* メニュー・戦い */ || getComputedStyle(actEl).visibility === 'hidden';
    const s = busy ? null : renderers.paper?.screenAt?.(m.x, m.y, 1.6), e = s && edgePoint(s.x, s.y, window.innerWidth, window.innerHeight, { t: 112, r: 40, b: 84, l: 40, see: 40 });
    if (e && e.x > window.innerWidth - 100) { /* 右はしでは、右下の丸い「メニュー」「調べる」の上に置く（重なっていた。2026-12-05 自動改善） */
      const tops = [$('menu-btn'), actEl].map((b) => b?.getBoundingClientRect()).filter((r) => r && r.width > 0).map((r) => r.top);
      if (tops.length) e.y = Math.min(e.y, Math.min(...tops) - 30);
    }
    routeEl.classList.toggle('on', !!e);
    if (e) { routeEl.style.left = e.x + 'px'; routeEl.style.top = e.y + 'px'; routeEl.style.setProperty('--deg', e.deg + 'deg'); const r = e.deg * Math.PI / 180; routeEl.style.setProperty('--qx', Math.round(-Math.cos(r) * 40) + 'px'); routeEl.style.setProperty('--qy', Math.round(-Math.sin(r) * 40) + 'px'); } /* 羽根ペンは矢印の内側（画面のまん中より）に（2026-12-05） */
  };
  // 会話（2026-11-24 作者「イベントや会話、適当に沢山作っといて」）：dialogue.lines の値は1行の文か、行の並び（文字列か {who:話す人, text}）。
  // 押すたびに次の行へ。最後の行で、手に入れたもののお知らせ（金の字）も出す
  const msgActed = new Set(); // この会話で演出をすませた行
  /* 会話の途中のミニゲーム（2026-12-01 第1章 v02 の串焼き屋の手伝い）：行に mini があると開き、終わると次の行へ */
  const miniDone = () => { msgActed.add('minidone' + msgAt); if (!field.state.message) return; if (msgAt < msgLines.length - 1) { msgAt++; drawMsg(); } else closeMsg(); }; /* ミニゲーム・章の終わりの札が終わったら、会話の次の行へ（最後の行なら会話を閉じる） */
  const niwake = createNiwake({ sound, onDone: () => { saver.schedule(); backToShelf(); }, store: /** @type {any} */ (window).SR_RECORD_STORE });
  /** 章の終わりの幕が閉じてから出す目当て（前は幕の上に重なり、閉じた時には消えていた。2026-12-09） */ let logAfterEnd = ''; /** 戦いの前の行では目当てを出さず、戦いのあとの会話の終わりで出す（星獣と向き合っている間に「オットーの話を聞く」が出ていた。2026-12-09 自動改善） */ let questHeld = false;
  const chapEnd = createChapterEnd({ cue: (k) => sound.play('sfx.book.' + k), calm: () => reducedMotion || document.body.classList.contains('calm'), onDone: () => { miniDone(); const t = logAfterEnd; logAfterEnd = ''; if (t) setTimeout(() => questLog(t), 700); } });
  const yatai = createYatai({ sound, store: /** @type {any} */ (window).SR_RECORD_STORE, onDone: () => { if (yatai.state().served) backlog.add({ text: '屋台の手伝い：' + yatai.state().served + '人に渡した（' + yatai.state().score + '点）', key: msgSerial + ':yatai', note: true }); /* また今度（0人）は記録しない */ miniDone(); backToShelf(); } }); /* 終えたら、会話の記録に一行（2026-12-03） */ /* 屋台の手伝い（物語用。2026-12-02 DEV-CH1-OPENING-STALL-20261202）：本数と味をそろえて、紙を巻き、先頭の客へ */
  /** @type {{who?:string, text:string, member?:string}[]} */ let msgLines = []; let msgAt = 0; /** @type {string[]} */ let msgNotes = []; /** @type {Record<string, number>} */ const talkLast = {};
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c);
  // 立ち絵の会話（2026-11-24 作者「立ち絵がでてサウンドノベル的な会話形式のイベントがあってもいいな」・2026-11-25 美術・演出室の立ち絵_v01）：
  // 行に actor があれば、画面の左右に立ち絵を出す（隊列の順に左から）。話す人は明るく、聞く人は暗く。顔は行の face（絵が無ければ normal＝体の絵のまま）
  const novel = $('novel'), seats = /** @type {HTMLElement[]} */ ([...novel.querySelectorAll('.seat:not(.npc)')]), npcSeat = /** @type {HTMLElement} */ (novel.querySelector('.seat.npc')); /* npcSeat：町の人のまん中の席（ノベルの形のときだけ） */
  let npcOn = ''; /* いま まん中の席にいる町の人 */
  /* 町が変わった時だけ、地名を上のまん中に大きく出して、ふわっと消す（舞台の幕が上がる感じ。2026-12-04 自動改善） */
  let placeTown = '';
  let placeWait = 0;
  const stageBusy = () => document.body.classList.contains('intro') || document.body.classList.contains('cover') || !$('prologue').hidden || !!field.state.message; /* 幕開け・表紙・序章・会話のあいだは、その後ろで札が出て終わってしまうので待つ（2026-12-04 自動改善） */
  const placeCard = (/** @type {string} */ title) => { const town = townOf(title); if (!town || town === placeTown) return; placeTown = town; const el = $('place-card'); if (!el) return; clearInterval(placeWait);
    const play = () => { const sub = title.slice(town.length).replace(/^・/, ''); el.innerHTML = `<b>${esc(town)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`; /* 町の名前は大きく、場所は下に小さく（2026-12-04 自動改善） */ el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); document.body.classList.add('placing'); el.addEventListener('animationend', () => document.body.classList.remove('placing'), { once: true }); }; /* 札が出ているあいだは左上の地名を隠し、消えたら左上にもどす（同じ名前が二つ並ばない。2026-12-04 自動改善） */
    if (!stageBusy()) { play(); return; } placeWait = window.setInterval(() => { if (stageBusy()) return; clearInterval(placeWait); setTimeout(play, 400); }, 250); };
  const portraitOf = (/** @type {string} */ id) => d.ledger.assets.find((/** @type {any} */ a) => a.id === 'portrait.' + id && a.kind === 'portrait');
  /** @type {Record<string, HTMLElement>} */ let seatOf = {};
  /* ビジュアルノベルの形（行の bg。2026-12-01 サニー「123まではもっとビジュアルノベルに！」）：背景の絵を敷き、仲間の立ち絵は地の文のあいだも出したまま。
     町で人や星獣が動く行（act）も絵のまま（2026-12-01 サニー「3までは星獣の動きとかは別にいらない」。動きは裏の町で進むだけ） */
  const vnBg = /** @type {HTMLElement} */ (novel.querySelector('.vnbg')), vnFig = /** @type {HTMLImageElement} */ (novel.querySelector('.vnfig')), vnCg = /** @type {HTMLElement} */ (novel.querySelector('.vncg'));
  const setFig = (/** @type {string} */ src) => { clearTimeout(figLeaveT); vnFig.hidden = !src; if (src && vnFig.getAttribute('src') !== src) { vnFig.src = src; figHolder = ''; vnFig.classList.remove('fx-still', 'fx-lunge', 'fx-leave', 'fx-drop', 'fx-loom'); } }; /** まん中の絵（包みなど）を胸の前に持っている町の人 */ let figHolder = ''; /** 走り去る動きのあとで絵を消す時計 @type {any} */ let figLeaveT = 0; /* まん中の絵（行の fig。星獣など） */
  let vnOn = false, vnSpk = ''; /* vnSpk：いま話している人（話す人が変わったら、はずむ） */
  const setVnBg = (/** @type {string} */ bg) => { const f = bg === 'field'; novel.classList.toggle('vn-field', f); vnBg.style.backgroundImage = f ? '' : `url("${bg}")`; };
  /* 立ち絵の体と顔は、両方が届いてから一緒に切りかえる（2026-12-06 サニー「キャラのかおがよみこまなくて、表示されないことがある」：体だけ先に出て、顔の絵がまだ届かない間は顔が空だった）。
     届くまでは前の体と顔のまま。初めて出る席は、そろうまで隠す */
  const imgOk = new Set(), imgWait = new Map();
  const loadImg = (/** @type {string} */ u) => { if (!u || imgOk.has(u)) return Promise.resolve(); let w = imgWait.get(u); if (!w) { w = new Promise((res) => { const im = new Image(); im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { imgOk.add(u); imgWait.delete(u); res(undefined); }); }; im.onerror = () => { imgWait.delete(u); res(undefined); }; im.src = u; }); imgWait.set(u, w); } return w; };
  const preloadPortrait = (/** @type {any} */ p, /** @type {string[]} */ faces) => { if (!p) return; loadImg(p.body); for (const fc of faces) { const B = fc && p.poseB?.faces?.[fc] ? p.poseB : null; if (B) loadImg(B.body); const f = fc && (B || p).faces?.[fc]; if (f) loadImg(f.file); } };
  const setFace = (/** @type {HTMLElement} */ seat, /** @type {any} */ p, /** @type {string|undefined} */ face) => {
    // 2つ目のポーズ（poseB）：気持ちが大きく動く顔（serious・surprise）は、poseB の体と顔に切りかえる（2026-11-25 美術・演出室 poseB）
    const B = face && p.poseB?.faces?.[face] ? p.poseB : null, want = B ? B.body : p.body, f = face && (B || p).faces?.[face];
    const S = /** @type {any} */ (seat), tok = (S._faceTok = (S._faceTok || 0) + 1);
    const body = /** @type {HTMLImageElement} */ (seat.querySelector('img.body')), img = /** @type {HTMLImageElement} */ (seat.querySelector('img.face'));
    const apply = () => {
      if (S._faceTok !== tok) return; seat.style.visibility = '';
      if (body.getAttribute('src') !== want) body.src = want;
      if (!f) { img.hidden = true; return; }
      const [x, y, w, h] = f.rect, [W, H] = (B || p).size;
      Object.assign(img.style, { left: (x / W * 100) + '%', top: (y / H * 100) + '%', width: (w / W * 100) + '%', height: (h / H * 100) + '%' });
      if (img.getAttribute('src') !== f.file) img.src = f.file;
      img.hidden = false;
    };
    const need = [want, f?.file].filter((u) => u && !imgOk.has(u));
    if (!need.length) { apply(); return; }
    if (body.getAttribute('src') !== want && !imgOk.has(body.getAttribute('src') || '')) seat.style.visibility = 'hidden'; /* 前の絵も無い（初めて出る）なら、そろうまで隠す */
    Promise.all(need.map(loadImg)).then(apply);
  };
  let novelSettleT = 0;
  const openNovel = () => {
    if (novel.hidden) { novel.classList.remove('settled'); clearTimeout(novelSettleT); novelSettleT = setTimeout(() => novel.classList.add('settled'), 320); } /* 出てくる動き（novel-in）は一度だけ。ゆれる演出のあとにやり直して一瞬消えていた（2026-12-06 サニー「星獣が登場する辺りから一瞬ビジュアルノベルの画面が消える」） */
    const order = field.state.actors.map((/** @type {any} */ a) => a.id);
    setFig('');
    { const used = /** @type {Record<string, Set<string>>} */ ({}); for (const l of msgLines) { const ll = /** @type {any} */ (l); if (ll.actor) (used[ll.actor] ||= new Set(['normal'])).add(ll.face || 'normal'); for (const [k, v] of Object.entries(ll.faces || {})) (used[k] ||= new Set(['normal'])).add(String(v)); } for (const [k, s] of Object.entries(used)) preloadPortrait(portraitOf(k), [...s]); } /* この会話で使う体と顔を先に読む */
    const bg0 = msgLines.find((l) => l.bg)?.bg; vnOn = !!bg0; novel.classList.toggle('vn', vnOn); if (bg0) setVnBg(bg0);
    const ids = [...new Set([...msgLines.filter((l) => l.actor).map((l) => /** @type {string} */ (l.actor)), ...(vnOn ? order : [])])].filter((id) => order.includes(id) && portraitOf(id)) /* ノベルの形では、話さない仲間もその場にいる。町の人（隊列にいない人）は左右の席に入れない */
      .sort((a, b) => order.indexOf(a) - order.indexOf(b)).slice(0, seats.length);
    seatOf = {};
    seats.forEach((seat, i) => {
      const id = ids[i], p = id && portraitOf(id); seat.classList.toggle('empty', !p); seat.classList.add('dim');
      if (!p) return;
      seatOf[id] = seat;
      setFace(seat, p, 'normal');
    });
    if (vnOn) for (const seat of seats) { seat.classList.remove('enter', 'hop', 'jump'); void seat.offsetWidth; if (!seat.classList.contains('empty')) seat.classList.add('enter'); } /* 左右から入る */
    vnSpk = ''; npcOn = ''; npcSeat.classList.add('empty'); npcSeat.classList.remove('enter', 'hop', 'jump'); novel.classList.remove('trio');
    novel.hidden = false; msgBox.classList.add('novel');
  };
  const closeNovel = () => { novel.classList.remove('settled'); npcOn = ''; npcSeat.classList.add('empty'); novel.classList.remove('trio'); setFig(''); novel.hidden = true; msgBox.classList.remove('novel'); vnOn = false; vnCg.classList.remove('on'); novel.classList.remove('vn', 'vn-field'); };
  const drawNovel = (/** @type {{actor?:string, face?:string, who?:string, act?:any[], bg?:string, fig?:string}|undefined} */ l) => {
    if (vnOn && l?.bg) setVnBg(l.bg);
    { const c = vnOn ? /** @type {any} */ (l)?.cg || '' : ''; if (c) { vnCg.style.backgroundImage = `url("${c}")`; } vnCg.classList.toggle('on', !!c); } /* 一枚絵（行の cg。2026-12-31 改善案B10）：その行のあいだだけ、立ち絵の上に大きく見せる */
    const leaving = /** @type {any} */ (l)?.fig === '' && /** @type {any} */ (l)?.figFx === 'leave' && !vnFig.hidden; /* 絵を消す行に leave があれば、走り去る動きを見せてから消す */
    if (vnOn && typeof l?.fig === 'string' && !leaving) setFig(l.fig);
    if (vnOn) { const fx = /** @type {any} */ (l)?.figFx; if (fx || (/** @type {any} */ (l)?.fig === '' && !leaving)) vnFig.classList.remove('fx-still', 'fx-lunge', 'fx-leave', 'fx-drop', 'fx-loom'); if (fx) { void vnFig.offsetWidth; vnFig.classList.add('fx-' + fx); } if (leaving) { clearTimeout(figLeaveT); figLeaveT = setTimeout(() => { vnFig.hidden = true; vnFig.classList.remove('fx-leave'); }, 1100); } } /* 動きは、次の動きの行か絵を消す行まで続く（止まった星獣は、ナハトの「……なんだ？」のあいだも光ったまま） */ /* まん中の絵の動き（figFx：still＝ぴたりと止まる／lunge＝飛びかかる／leave＝走り去る。2026-12-02 救助の場面を、字だけでなく絵の動きでも） */
    const prevSpk = vnSpk; if (vnOn) vnSpk = l?.actor || ''; /* 地の文やほかの人の行をはさんだら、また話す時にはずむ */
    if (vnOn) { /* 町の人：話す行でまん中の席に出て明るく、ほかの行では暗く残る。別の町の人が話したら入れかわる */
      const a = l?.actor, p = a && !seatOf[a] ? portraitOf(a) : null;
      if (p && a) {
        setFace(npcSeat, p, l?.face); npcSeat.classList.remove('empty', 'dim');
        if (npcOn !== a) { npcSeat.classList.remove('enter', 'hop', 'jump'); void npcSeat.offsetWidth; npcSeat.classList.add('enter'); }
        else if (prevSpk !== a || l?.face === 'surprise') { npcSeat.classList.remove('enter', 'hop', 'jump'); void npcSeat.offsetWidth; npcSeat.classList.add(l?.face === 'surprise' ? 'jump' : 'hop'); }
        npcOn = a; novel.classList.add('trio');
        if (!vnFig.hidden) { if (!figHolder) figHolder = a; else if (figHolder !== a) vnFig.hidden = true; } /* 包みは最初に持った人の物。別の町の人がまん中に来たら持たせない（2026-12-05 エルゼの包みがオットーの胸に残っていた） */
      } else if (npcOn) { npcSeat.classList.add('dim'); const fc = /** @type {any} */ (l)?.faces?.[npcOn]; if (fc) setFace(npcSeat, portraitOf(npcOn), fc); }
    }
    novel.classList.toggle('away', !vnOn && !l?.actor && (!!l?.act || !l?.who)); // 地の文や演出の行では立ち絵を下げて、町の様子を見せる（2026-11-25）
    for (const [id, seat] of Object.entries(seatOf)) {
      const speak = l?.actor === id; seat.classList.toggle('dim', !speak);
      if (vnOn && speak && (prevSpk !== id || l?.face === 'surprise')) { seat.classList.remove('enter', 'hop', 'jump'); void seat.offsetWidth; seat.classList.add(l?.face === 'surprise' ? 'jump' : 'hop'); } /* 話しはじめに小さくはずむ。驚いた顔は大きく */
      if (speak) setFace(seat, portraitOf(id), l?.face);
      const fc = /** @type {any} */ (l)?.faces?.[id]; if (vnOn && fc && !speak) setFace(seat, portraitOf(id), fc); /* 話していない人の顔も変える（場の空気が変わった時） */
      const sfx = /** @type {any} */ (l)?.seatFx?.[id]; if (vnOn && sfx) { seat.classList.remove('enter', 'hop', 'jump', 'fx-parry'); void seat.offsetWidth; seat.classList.add('fx-' + sfx); } /* 立ち絵の動き（seatFx：{ nacht: 'parry' }＝刀で受け流す。話さない行でも動く。2026-12-02） */
    }
  };
  let sceneOn = false;
  let msgSerial = 0; // 会話を開くたびに一つ進める（会話の記録で、同じ行の描き直しを見分ける）
  // 立ち絵は起動のあと少し待ってから先に読んでおく（会話を開いた瞬間に白く抜けないように）
  /* 立ち絵の先読み（画素そのままの WebP で約6MB。2026-12-11。tools/portraits-webp.py）：前は起動4秒後に全部を一度にたのみ、町の絵やメニューの読み込みと取り合っていた（2026-11-30 サニー「読み込みがいろいろ遅い」）。
     いまは8秒後から1枚ずつ（前の1枚が届いてから次）。会話で使う絵は、その時に先に読まれる */
  setTimeout(() => {
    const urls = []; for (const a of d.ledger.assets) if (a.kind === 'portrait' && !later.includes(a.id.replace('portrait.', ''))) /* まだ仲間でない人は、会話に出る時だけ読む */ for (const q of [a, a.poseB].filter(Boolean)) { urls.push(q.body); for (const f of Object.values(q.faces || {})) urls.push(/** @type {any} */ (f).file); }
    const next = () => { const u = urls.shift(); if (!u) return; loadImg(u).then(() => setTimeout(next, 30)); }; /* 読めた絵は imgOk に入り、会話ですぐ使える */
    next(); next(); /* 2本ずつ */
  }, 8000);
  const msgKeys = () => activeCases(mysteryCases, record.flags).filter((/** @type {any} */ c) => c.map === field.state.mapId).flatMap((/** @type {any} */ c) => c.keywords || []); // 謎を追っている間だけ、手掛かりの言葉を朱書きに（2026-11-30 サニー。2026-12-09：始まる前の「包み紙」まで赤かった）
  const CHOOSE_WAIT = 600; /* 選択肢が出てから、選べるまで（779-765）。会話を決定の連打で送ると、読まないうちに1番目が選ばれ、宿では 0.14 秒で泊まっていた。index.html の chooseIn と同じ長さ */
  const chooseReady = () => performance.now() - msgShownAt >= CHOOSE_WAIT;
  /* 大事な一言（行の slow）は、一字ずつゆっくり出す。はじめの一押しで全部出る。会話の記録には、いつもの文で残る（2026-12-31 改善案A3） */
  const SLOW_MS = 95; let slowUntil = 0, slowKey = '';
  const said = (/** @type {any} */ l) => { const h0 = markKeys(esc(l?.text || ''), msgKeys()), h = rubyOn ? addRuby(h0) : h0; if (!l?.slow || performance.now() > slowUntil) return h; let i = 0; return h.replace(/(<[^>]*>|&[a-z]+;)|([^<&])/g, (/** @type {string} */ m, /** @type {string} */ tag) => tag?.startsWith('<') ? tag : `<span class="sl" style="animation-delay:${(i++ * SLOW_MS)}ms">${m}</span>`); };
  const slowDone = () => { slowUntil = 0; for (const e of document.querySelectorAll('.sl')) e.classList.remove('sl'); };
  /* 前に読んだ長い会話は、右上の「とばす」で先へ（2026-12-31 改善案A4）。人が動く行・遊び・えらぶ行・最後の行では止まる。緊迫の場面（曲を消す行のある会話）には出さない */
  const SEEN = 'sr-seen-talk-v1', SKIP_LEN = 8; let msgKey = '', skipping = false;
  const seenTalks = () => { try { return /** @type {string[]} */ (JSON.parse(record.store[SEEN] || '[]')); } catch { return []; } };
  const isStop = (/** @type {any} */ l) => !!(l?.act || l?.mini || l?.choose || l?.fight || l?.then || l?.music || l?.rest);
  const syncSkip = () => {
    const n = msgLines.length; if (msgKey && n >= SKIP_LEN && msgAt >= n - 1) { const s = seenTalks(); if (!s.includes(msgKey)) { record.store[SEEN] = JSON.stringify([...s, msgKey].slice(-200)); saver.schedule(); } }
    $('skip-talk').hidden = !(field.state.message && n >= SKIP_LEN && msgAt < n - 1 && !isStop(msgLines[msgAt + 1]) && !msgLines.some((l) => /** @type {any} */ (l).music === 'hush') && seenTalks().includes(msgKey));
  };
  $('skip-talk').addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); if (field.state.autoWalk?.length || yatai.isOpen() || chapEnd.isOpen()) return;
    skipping = true; while (msgAt < msgLines.length - 1 && !isStop(msgLines[msgAt + 1])) { msgAt++; drawMsg(); } skipping = false; lineHoldUntil = 0; slowDone(); sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); input.takeAction();
  });
  /* 手に取って見る物（行の thing＝品物の絵、paper＝紙の絵。2026-12-31 改善案B6・B7）。紙の時は、文を紙の上に書いて、下の箱は出さない */
  const lookEl = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'look-at', hidden: true }));
  const drawLook = (/** @type {any} */ l) => {
    const src = l?.paper || l?.thing || ''; msgBox.classList.toggle('on-paper', !!l?.paper); lookEl.hidden = !src; if (!src) return;
    lookEl.className = l.paper ? 'paper' : 'thing'; lookEl.innerHTML = l.paper ? `<div style="background-image:url('${src}')"><p>${esc(l.text)}</p></div>` : `<img src="${src}" alt="">`;
  };
  const drawMsg = () => {
    { const k = msgSerial + ':' + msgAt, l0 = /** @type {any} */ (msgLines[msgAt]); if (slowKey !== k) { slowKey = k; slowUntil = l0?.slow && !skipping && !reducedMotion && !document.body.classList.contains('calm') ? performance.now() + [...String(l0.text)].length * SLOW_MS + 250 : 0; } }
    const l = msgLines[msgAt], last = msgAt >= msgLines.length - 1 && !(/** @type {any} */ (l)?.go); /* go のある最後の行は、まだ会話が続く。お知らせは続きの終わりで出す（2026-12-02 シナリオ室「自動で進む区間では、次の目当ての通知を本文の途中に挟まない」） */
    if (l?.act && !msgActed.has(msgAt)) { msgActed.add(msgAt); field.sceneAct(l.act); }
    if (/** @type {any} */ (l)?.ease) eased = true; else if (/** @type {any} */ (l)?.music === 'hush') eased = false;
    if (/** @type {any} */ (l)?.music && !msgActed.has('music' + msgAt)) { msgActed.add('music' + msgAt); const mu = /** @type {any} */ (l).music, h = mu === 'hush' || mu === 'rest'; /* rest＝宿で休む：緊迫の曲にはせず、曲と町の音を止めるだけ（休む曲を聞かせる。2026-12-05 サニー） */ if (mu === 'hush' && bgmByScene.serious) seriousOn = true; else { seriousOn = false; bgm.hush(h); } } /* シリアスな場面で曲を消す・戻す（2026-12-05 サニー） */
    if (/** @type {any} */ (l)?.rest && !msgActed.has('rest' + msgAt)) { msgActed.add('rest' + msgAt); /** @type {any} */ (window).SR_RECORD_STORE.removeItem('sr-battle-party-v1'); saver.schedule(); } /* 宿で休む：戦いの HP・MP の引きつぎを消す（消すと次の戦いは全回復。戦いの「休む」と同じ。2026-12-05 サニー） */
    /* その行のごほうび（give）。once の旗があれば一度だけ（第1章 v07 CH1-06A 救出の礼。読み直しても二重にもらわない。2026-12-06） */
    if (/** @type {any} */ (l)?.give && !msgActed.has('give' + msgAt)) { msgActed.add('give' + msgAt); const g = /** @type {any} */ (l), once = g.once || ''; lineNotes[msgAt] = once && record.flags[once] ? [] : applyEffects(record, { ...g.give, flags: once ? { [once]: true } : {} }); saver.schedule(); }
    if (/** @type {any} */ (l)?.log && !msgActed.has('log' + msgAt)) { msgActed.add('log' + msgAt); questLog(String(/** @type {any} */ (l).log), true); } /* 頼みごとを引き受けた（白い羽根ペン） */
    if (/** @type {any} */ (l)?.se && !msgActed.has('se' + msgAt)) { msgActed.add('se' + msgAt); if (!skipping) for (const k of [/** @type {any} */ (l).se].flat()) sound.play(k); } /* その行の効果音（2026-12-05 サニー） */
    if (/** @type {any} */ (l)?.fx && !msgActed.has('fx' + msgAt)) { msgActed.add('fx' + msgAt); const c = 'fx-' + /** @type {any} */ (l).fx; document.body.classList.remove('fx-quake', 'fx-dread'); void document.body.offsetWidth; document.body.classList.add(c); setTimeout(() => document.body.classList.remove(c), 1600); } /* 一大事の揺れ・暗い赤（2026-12-05 サニー「もっと怖さや一大事な感じを」） */
    if (/** @type {any} */ (l)?.hold && !msgActed.has('hold' + msgAt)) { msgActed.add('hold' + msgAt); lineHoldUntil = performance.now() + /** @type {any} */ (l).hold; } /* さらっと流せないよう、少しだけ止める */
    if (l?.mini === 'chapter-end' && !msgActed.has('mini' + msgAt)) { msgActed.add('mini' + msgAt); const c = /** @type {any} */ (l); setTimeout(() => chapEnd.open({ chapter: c.chapter, title: c.title }), 400); } /* 章の終わりの札（2026-12-01） */
    if (l?.mini === 'yatai' && !msgActed.has('mini' + msgAt)) { msgActed.add('mini' + msgAt); miniFromShelf = false; setTimeout(() => yatai.open(), 250); }
    if (String(l?.mini || '').startsWith('kushiyaki') && !msgActed.has('mini' + msgAt)) { msgActed.add('mini' + msgAt); miniFromShelf = false; const ask = l?.mini === 'kushiyaki-again'; setTimeout(() => yatai.open({ ask }), 250); } /* 743-6：オットーの再プレイも屋台の手伝い（串焼きを一つに） */ /* kushiyaki-again：章のあとの再プレイ。はじめに「手伝う／また今度」を選べる（参加は任意） */
    { const ev = field.state.message?.event || '', spk = l?.member || l?.actor || l?.npc || (l?.who && ev.startsWith('npc:') ? ev.slice(4) : null); if (spk) field.sceneAct([{ look: spk }]);
      // 何人もいる会話（家族の会話）：ほかの町の人も、いま話している人のほうを向く（2026-11-29）
      if (l?.npc) { const v = field.view(), sp = v.npcs.find((/** @type {any} */ n) => n.id === l.npc), who = new Set(msgLines.map((x) => x.npc).filter(Boolean)); if (sp) for (const n of v.npcs) if (n.id !== sp.id && who.has(n.id)) { const dx = sp.x - n.x, dy = sp.y - n.y; field.state.npcFace[n.id] = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); } } } // 仲間が話し手のほうを向く（話しかけた町の人の言葉なら、その町の人のほうへ） // 会話の演出（人や敵を出して動かす）。同じ行では一度だけ
    if (sceneOn) drawNovel(l);
    drawLook(/** @type {any} */ (l));
    if (chatOn && storyBub) { const t = storySpk(l); msgBox.classList.toggle('chat', !!t); if (!t) { bubbleEl.hidden = true; chatSpk = null; } else { /** @type {HTMLElement} */ (bubbleEl.querySelector('.who')).textContent = l?.who || ''; /** @type {HTMLElement} */ (bubbleEl.querySelector('.tx')).innerHTML = said(l); chatSpk = t; bubbleEl.hidden = false; placeBubble(); } }
    else if (chatOn) { /** @type {HTMLElement} */ (bubbleEl.querySelector('.who')).textContent = l?.who && !l?.member ? l.who : ''; /** @type {HTMLElement} */ (bubbleEl.querySelector('.tx')).innerHTML = said(l); chatSpk = chatTarget(l); bubbleEl.hidden = false; placeBubble(); }
    { const sk = msgSerial + ':' + msgAt, t = chatOn ? chatSpk : null; if (t && spokeKey !== sk && !reducedMotion && !document.body.classList.contains('calm')) { const id = t.actor || t.npc || '', wait = nodDelay(l?.text || ''), v = field.view(), sp = [...v.actors, ...v.npcs].find((/** @type {any} */ x) => x.id === id), near = sp ? [...v.actors, ...v.npcs.filter((/** @type {any} */ n) => chatTarget({}).npc === n.id || msgLines.some((x) => x.npc === n.id))].filter((/** @type {any} */ x) => Math.hypot(x.x - sp.x, x.y - sp.y) < 4).map((/** @type {any} */ x) => x.id) : []; renderers.paper?.speak?.(id, { droop: falters(l?.text || ''), gasp: gasps(l?.text || '', l?.face), nod: wait < 0 ? '' : nodder(near, id, msgAt), wait }); } spokeKey = sk; } /* 話す人が、言葉の始めに小さく背のびする（2026-12-09 自動改善） */
    msgBox.innerHTML = (l?.who ? `<p class="who${l.member ? ' party' : ''}">${esc(l.who)}</p>` : '') + (l?.text ? `<p>${said(l)}</p>` : '') + (lineNotes[msgAt] || []).filter(notQuest).map((n) => `<p class="note">${n}</p>`).join('') + (last ? msgNotes.filter(notQuest).map((n) => /^手記：/.test(String(n)) && /** @type {any} */ (l)?.set ? questNow(/** @type {any} */ (l).set) || n : n).map((n) => /^手記：/.test(String(n)) ? `<p class="note quest"><img src="assets/ui/menu/quest_quill_main.webp" alt="">${n}</p>` : ITEM_ICON[String(n).split('を')[0]] ? `<p class="note quest item"><img src="${ITEM_ICON[String(n).split('を')[0]]}" alt="">${n}</p>` : `<p class="note">${n}</p>`).join('') : '') /* 手記の知らせには金の羽根ペン（メインクエストのしるしと同じ。2026-11-30） */;
    { const q = [...(lineNotes[msgAt] || []), ...(last ? msgNotes : [])].find((n) => !notQuest(n)); if (q && questLogKey !== msgSerial + ':' + msgAt) { questLogKey = msgSerial + ':' + msgAt; const t = last && /** @type {any} */ (l)?.set ? questNow(/** @type {any} */ (l).set) || String(q) : String(q); if (l?.mini === 'chapter-end') logAfterEnd = t; else if (last && /** @type {any} */ (l)?.fight) questHeld = true; else questLog(t); } } /* 手記の目当ては会話の箱に入れず、画面の左上に小さく（2026-12-06 サニー「手記の表記はいらない入れるなら小さく別のログ的にみせるくらい」）。会話の記録（L）にも残る */
    bubbleEl.classList.toggle('gasp', gasps(l?.text || '', l?.face)); syncSkip();
    msgBox.classList.toggle('choosing', !!l?.choose && chooseOf(l).length > 0);
    if (l?.choose) { const cs = chooseOf(l); msgBox.innerHTML += `<div class="choose">${cs.map((c, i) => `<button type="button" data-go="${esc(c.go)}"><span class="n">${i + 1}</span>${esc(c.label)}</button>`).join('')}</div>`; }
    msgShownAt = performance.now();
    if (l?.choose) { const ser = msgSerial, at = msgAt; setTimeout(() => { if (msgSerial !== ser || msgAt !== at || msgBox.hidden || document.body.classList.contains('touch-ui') || msgBox.contains(document.activeElement)) return; /** @type {HTMLElement|null} */ (msgBox.querySelector('[data-go]'))?.focus(); }, CHOOSE_WAIT); } /* 選べるようになったら、決定で何が選ばれるかを光らせる */
    const bpf = !l?.member && l?.actor ? portraitOf(l.actor) : null; /* 立ち絵のある町の人は、会話の記録の名前の横に顔の丸（2026-12-04 自動改善） */
    backlog.add({ who: l?.who || '', text: l?.text || '', key: msgSerial + ':' + msgAt, party: !!l?.member, ...(bpf ? { face: faceCrop(bpf) } : {}) }); // 読んだ言葉を記録へ（同じ行の描き直しは足さない）
    if (last) msgNotes.forEach((n, i) => (/** @type {any} */ (l)?.fight && !notQuest(n)) || backlog.add({ text: String(n).replace(/<[^>]*>/g, ''), key: msgSerial + ':note' + i, note: true })); // 「手帳に書きこんだ」などの知らせも
  };
  /* 一続きのノベル（2026-12-01 サニー「123まではもっとビジュアルノベルに！」・送ってくれた記事のポートピアの形）：
     行の go＝読み終えたら次の会話へ（町へもどらない）、choose＝行き先を選ぶ、set＝旗、then: 'notebook'＝閉じたら推理の手帳 */
  const flagsOk = (/** @type {Record<string, boolean>|undefined} */ need) => !need || Object.entries(need).every(([k, v]) => !!record.flags[k] === !!v);
  const chooseOf = (/** @type {any} */ l) => (l.choose || []).filter((/** @type {any} */ c) => flagsOk(c.need));
  const goTalk = (/** @type {string} */ key) => {
    msgKey = key; msgActed.clear(); lineNotes = {}; msgLines = resolveTalk(dialogue.lines?.[key] ?? key, { party: field.state.actors.map((/** @type {any} */ a) => a.id), key, last: talkLast }); if (!msgLines.length) msgLines = [{ text: '' }];
    const hadQuest = msgNotes.some((n) => /^手記：/.test(String(n))); msgNotes = msgNotes.filter((n) => !/^手記：/.test(String(n))); if (hadQuest) { const q = questNow(); if (q) msgNotes.push(q); } /* お知らせは続きの終わりへ持ちこす。手記の案内は、いまの段で作り直す */
    msgAt = 0; msgSerial++; storyBub = storyBubble(key); const sc = isScene(msgLines) && !storyBub; if (sc) openNovel(); else if (sceneOn) closeNovel(); sceneOn = sc; if (storyBub || (chatOn && msgLines.every((x) => x.who || x.member))) chatOn = true; /* えらんだあとの返事も吹き出しで */ else if (chatOn) { chatOn = false; bubbleEl.hidden = true; msgBox.classList.remove('chat'); } drawMsg();
  };
  const pickGo = (/** @type {string} */ key) => {
    sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); if (key !== '!enter' && key !== '!close') { goTalk(key); return; }
    const id = /** @type {any} */ (field.state.message)?.enter; field.closeMessage(); input.takeAction(); if (key === '!enter' && id) field.enter(id); /* たしかめてから入る出入口（exit.confirm）：選んだら、言葉をはさまずすぐ入る・やめる */
  };
  /* ダンジョンの本（2026-12-31 サニー「本を開いてみると左側が手記、右側入る画面」）：頁の上の本にふれると開く。「入る」で右の絵へよっていき、そのまま部屋になる */
  const dungeonBook = createDungeonBook({ books: await dungeonBooksP, flags: () => record.flags, calm: () => reducedMotion || document.body.classList.contains('calm'), cue: (k) => sound.play(k),
    onEnter: (id) => { const from = field.state.mapId; field.closeMessage(); input.takeAction(); field.enter(id); return () => { const v = field.view(); return shown === v.mapId && v.mapId !== from && !loadingMap && (!v.effect || v.effect.p > 0.2); }; }, onClose: () => { field.closeMessage(); input.takeAction(); } });
  /* 世界の地図（2026-12-31 サニー「ワールドマップを採用していきたい」）：節をまたぐ出口では、板が倒れきった所で止めて地図をひらく。えらんだ行き先に出口をつけかえて、つづきはいつもの頁の移り方で着く */
  const sekai = createSekai({ data: await sekaiP, maps: d.maps, flags: () => record.flags, calm: () => reducedMotion || document.body.classList.contains('calm'), turn: () => { sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); } });
  setInterval(() => { if (!intro.blocking && !field.state.battle && !statusUi && window.parent === window) sekai.near(field.state.mapId); }, 500);
  /** 地図のあいだ、本編の時間を止めておくか @param {number} dt */
  const sekaiHold = (dt) => {
    const lv = /** @type {any} */ (field.state.leaving); if (sekai.busy() && !lv) { input.clearQueue(); return false; }
    if (!lv || lv.gone || window.parent !== window || !sekai.crossing(field.state.mapId, lv.exit)) return false;
    if (lv.kind !== 'page') { lv.kind = 'page'; lv.left = lv.total = d.world.effects.page.leaveMs; } input.clearQueue();
    if (lv.left - dt > lv.total * 0.02) return false; lv.left = lv.total * 0.02; if (sekai.busy()) return true;
    if (!(lv.held = (lv.held || 0) + 1) || lv.held < 6) return true; /* 倒れきった頁が描かれて、写しがとれるまで */
    const from = field.state.mapId; sekai.open({ mapId: from, exit: lv.exit, photo: () => /** @type {any} */ (renderers[mode]).pagePhoto?.() ?? null,
      onGo: (exit) => { const n = field.state.transfers; lv.exit = exit; lv.gone = true; return () => { const v = field.view(); return field.state.transfers > n && shown === v.mapId && !loadingMap && (!v.effect || v.effect.p > 0.5); }; } });
    return true;
  };
  const syncMsg = () => {
    const m = field.state.message; if (/** @type {any} */ (m)?.book) { if (!dungeonBook.isOpen()) dungeonBook.open(/** @type {any} */ (m).book, /** @type {any} */ (m).ways || [{ id: /** @type {any} */ (m).enter, label: '入る' }]); return; }
    if (m && msgBox.hidden) {
      const raw = m.dialogue ? (dialogue.lines?.[m.dialogue] ?? m.dialogue) : '';
      // 話しかけるたびに会話が変わる（pick）・仲間の合いの手は隊列にいる仲間だけ（2026-11-24 作者「会話をもっと弾ませてほしい」）
      { const k = metFlag(noteData, m.event); if (k && !record.flags[k]) { record.flags[k] = true; saver.schedule(); } } /* 話した人を人物帳へ */
      msgKey = m.dialogue || ''; msgActed.clear(); lineNotes = {}; msgLines = resolveTalk(raw, { party: field.state.actors.map((/** @type {any} */ a) => a.id), key: m.dialogue || '', last: talkLast }); if (!msgLines.length) msgLines = [{ text: '' }];
      msgAt = 0; msgSerial++; msgNotes = m.notes; if (questHeld) { questHeld = false; const q = m.event === 'story-after' && questNow(); if (q) msgNotes = [...m.notes, q]; } storyBub = storyBubble(m.dialogue || ''); sceneOn = isScene(msgLines) && !storyBub; if (sceneOn) openNovel(); else closeNovel();
      chatOn = storyBub || (!sceneOn && !m.notes.length && isChat(m, m.dialogue || '')); msgBox.classList.toggle('chat', chatOn); if (!chatOn) bubbleEl.hidden = true;
      drawMsg(); msgBox.hidden = false;
      if (m.notes.length) sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]);
    } else if (!m && !msgBox.hidden) { msgBox.hidden = true; drawLook(null); $('skip-talk').hidden = true; closeNovel(); sceneOn = false; /* 場面が終わった（前は true のまま残り、緊迫の曲・消した曲が推理の本や町でも続いていた。2026-12-05） */ chatOn = false; bubbleEl.hidden = true; msgBox.classList.remove('chat'); }
  };
  /** 会話の終わりに本や手帳を開く時、開くまでのあいだ（約0.35秒）は「話す」を受けない時刻（2026-12-02：早く何度も押すと、本が開く前にオットーへもう一度話しかけ、同じ会話がくり返された） */ let thenHold = 0;
  let lineHoldUntil = 0;
  /** @type {Record<number, string[]>} その行で手に入れた物のお知らせ（行の give） */ let lineNotes = {};
  const closeMsg = () => {
    if (performance.now() < thenHold || performance.now() < lineHoldUntil || dungeonBook.isOpen()) { input.takeAction(); return true; }
    if (!field.state.message || performance.now() - msgShownAt < 200) return false;
    if (performance.now() < slowUntil) { slowDone(); input.takeAction(); return true; } /* ゆっくり出している言葉は、まず全部出す */
    if (yatai.isOpen() || niwake.isOpen() || chapEnd.isOpen() || (msgLines[msgAt]?.mini && !msgActed.has('minidone' + msgAt))) { input.takeAction(); return true; } /* ミニゲームの行では、ミニゲームが終わるまで会話を進めない */
    if (field.state.autoWalk?.length || (field.state.actors[0].from && !vnOn)) { input.takeAction(); return true; } /* 勝手に歩いているあいだは、会話を先へ進めない（歩き終えてから次の行） */
    if (!vnOn && Object.values(field.state.cast).some((c) => c.t < 1)) { input.takeAction(); return true; } // 演出の人や敵が動いているあいだは、会話を先へ進めない（2026-11-25 サニー「動いてる時も会話を進められると動きが見えないかも」）。ノベルの形では動きは見えないので待たない（2026-12-01：客が並ぶ行で、絵のまま数秒進めなかった）
    if (msgLines[msgAt]?.choose && chooseOf(msgLines[msgAt]).length) { input.takeAction(); return true; } // 行き先を選ぶまで進めない
    if (msgAt < msgLines.length - 1) { msgAt++; drawMsg(); input.takeAction(); return true; } // 次の行へ
    { const e = msgLines[msgAt]; if (e?.set) { for (const [k, v] of Object.entries(e.set)) { if (v) record.flags[k] = true; else delete record.flags[k]; } saver.schedule(); }
      if (/** @type {any} */ (e)?.fight && field.state.message) /** @type {any} */ (field.state.message).fight = /** @type {any} */ (e).fight; /* 会話の行の物語の戦い（2026-12-06） */
      if (e?.go) { goTalk(e.go); input.takeAction(); return true; } /* 一続きのノベル：町へもどらずに次の会話へ */
      if (e?.then === 'notebook' || String(e?.then || '').startsWith('book:')) thenHold = performance.now() + 700;
      if (e?.then === 'notebook') setTimeout(() => notebook.open(), 350);
      if (String(e?.then || '').startsWith('book:')) { const id = String(e?.then).slice(5); setTimeout(() => bookPuzzle.open(id), 350); } } /* 物語の本（第1章の推理）を開く */
    const closedEv = field.state.message?.event || '', closedShop = /** @type {any} */ (field.state.message)?.shop || null;
    field.closeMessage(); input.takeAction(); msgBox.hidden = true; drawLook(null); $('skip-talk').hidden = true;
    if (field.state.battle && vnOn) { const ser = msgSerial; setTimeout(() => { if (msgSerial === ser && msgBox.hidden) closeNovel(); }, 1400); } else closeNovel(); /* 会話から物語の戦いへ：ノベルの絵は、エンカウントの演出が画面をおおうまで残す（前は一瞬町の画面がのぞいた。2026-12-06 サニー「星獣が登場する辺りから一瞬ビジュアルノベルの画面が消える」） */
    if (closedShop) { thenHold = performance.now() + 700; setTimeout(() => openShop(closedShop), 120); } /* 店が開くまでは決定を受けない（すばやく2回押すと、店の裏でまた話しかけていて、店を出ると同じ言葉が出た。2026-12-09） */ /* 店の人と話し終えたら、店（持ち物のページで買う・作る）を開く */
    if (closedEv === 'mys-exit') { let r = null; try { r = JSON.parse(record.store['sr-story-return'] || 'null'); } catch { r = null; } delete record.store['sr-story-return']; saver.schedule(); if (!(r && field.dev.warpTo(r.map, r.x, r.y, r.dir))) field.dev.warp(d.world.start.map); } /* 短編の店の出口：入る前の場所へもどる（覚えていなければ始まりの通り） */
    chatOn = false; bubbleEl.hidden = true; msgBox.classList.remove('chat'); return true; // 吹き出しを消して「閉じた」と返す（2026-11-30 直し：上の行の // が、この二つを注釈にしていた。吹き出しが残り、スマホの「話す」で閉じると同じ押しでまた話しかけていた）
  };
  /* 会話の自動送り（設定「会話の送り：自動」。2026-12-31、学びノート 214）：声に出して読むくらい待って、次の行へ。ボタンで早く進めてもよい。えらぶ行・遊びの行・最後の行では止まる。会話の記録などを開いている間は、時間を数えない */
  let autoLeft = 0, autoKey = '', autoAt = 0;
  const autoStep = () => {
    const now = performance.now(), dt = Math.min(100, now - autoAt), l = msgLines[msgAt]; autoAt = now;
    const on = autoTalk && !!field.state.message && !msgBox.hidden && autoOk(l, msgAt >= msgLines.length - 1);
    document.body.classList.toggle('auto-talk', on); if (!on) { autoKey = ''; return; }
    const k = msgSerial + ':' + msgAt; if (autoKey !== k) { autoKey = k; autoLeft = autoWait(l.text); }
    if (document.hidden || document.querySelector('#backlog:not([hidden]), #notebook:not([hidden]), #shelf:not([hidden]), #battle-overlay')) return;
    if ((autoLeft -= dt) <= 0) closeMsg();
  };
  window.addEventListener('keydown', (e) => { if (['Enter', 'Space', 'KeyZ'].includes(e.code) && !e.repeat) closeMsg(); });
  msgBox.addEventListener('pointerdown', (e) => { e.preventDefault(); const b = /** @type {HTMLElement} */ (e.target).closest('[data-go]'); if (b && !chooseReady()) { e.stopPropagation(); input.takeAction(); return; } if (b) { e.stopPropagation(); pickGo(String(b.getAttribute('data-go'))); input.takeAction(); return; } closeMsg(); });
  window.addEventListener('keydown', (e) => { /* 行き先の選択：数字キー・矢印（パッドの十字）で選んで Enter */
    if (msgBox.hidden || !msgLines[msgAt]?.choose) return; const bs = /** @type {HTMLElement[]} */ ([...msgBox.querySelectorAll('[data-go]')]); if (!bs.length) return;
    const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1; if (n >= 0 && bs[n]) { e.preventDefault(); e.stopImmediatePropagation(); if (chooseReady()) pickGo(String(bs[n].getAttribute('data-go'))); return; }
    const i = bs.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    const ak = arrowKey(e);
    const fwd = ak === 'ArrowDown' || ak === 'ArrowRight'; /* 選択肢は横に並ぶので ←→ でも（779-765） */ if (fwd || ak === 'ArrowUp' || ak === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); bs[(i + (fwd ? 1 : bs.length - 1) + (i < 0 ? 1 : 0)) % bs.length].focus(); }
    else if (e.key === 'Escape') { const c = chooseOf(msgLines[msgAt]).find((/** @type {any} */ x) => x.back); if (c) { e.preventDefault(); e.stopImmediatePropagation(); if (chooseReady() && !e.repeat) pickGo(c.go); } } /* Esc（B）は、ことわる方（back の印のある選択肢。宿の「やめておく」。779-773） */
    else if (e.key === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') { e.preventDefault(); e.stopImmediatePropagation(); if (chooseReady() && !e.repeat) pickGo(String((bs[i] || bs[0]).getAttribute('data-go'))); }
  }, true);
  $('act-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!closeMsg()) input.pressAction(); });

  // 重さの計測（?perf=1 のときだけ表示）
  const perfEl = $('perf'); perfEl.hidden = params.get('perf') !== '1';
  const perf = { frames: 0, since: performance.now(), fps: 0, worstMs: 0, last: performance.now(), drawMs: 0 };

  let uiPhase = intro.phase;
  const PAGE_TURNS = ['sfx.page.turn01', 'sfx.page.turn02', 'sfx.page.turn03'];
  let pageCueAt = -1, pageCueN = 0;
  let doorCue = '', stepCueAt = 0, lastStep = '', riffleCue = -1;
  const STEP_WOOD = ['sfx.step.wood01', 'sfx.step.wood02', 'sfx.step.wood03', 'sfx.step.wood04'], STEP_SOFT = ['sfx.step.soft01', 'sfx.step.soft02', 'sfx.step.soft03', 'sfx.step.soft04'];
  const STEP_STONE = ['sfx.step.stone01', 'sfx.step.stone02', 'sfx.step.stone03', 'sfx.step.stone04'];
  /** 足もとの足音の種類：木の床のマップは木、町の石畳（stage.paved）の上は石、ほかは布（2026-11-23 作者「石の上の足音使ってみて」） */
  const stepSet = (/** @type {any} */ m, /** @type {number} */ x, /** @type {number} */ y) => m?.footsteps === 'wood' ? STEP_WOOD
    : (m?.stage?.paved || []).some((/** @type {any} */ p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) ? STEP_STONE : STEP_SOFT;
  let loadingMap = false, prefetched = '', audioMap = ''; /* 曲と町の音は、絵が出たマップに合わせる（2026-12-06 サニー「エリア移動時読み込みが長い時、音と見た目が一致しない 音だけがはやい」：前は読み込み中から行き先の曲になっていた） */
  const draw = async () => {
    const r = renderers[mode];
    if (field.state.mapId !== shown) {
      shown = field.state.mapId; const m = d.maps[shown];
      loadingMap = true; // 読んでいる間は、出入口の演出を進めない（読み終えてから続きを見せる。2026-11-23 作者「飛び出す様子をかくかくしたくない」）
      try { await r.load(m, d.collision); } finally { loadingMap = false; audioMap = shown; }
      if (!boot.map) boot.map = performance.now();
      $('map-title').textContent = shownTitle(m.title); if (m.kind === 'exterior') placeCard(shownTitle(m.title)); /* 建物の出入りでは出さない */ $('map-badge').hidden = m.status !== 'provisional' || params.get('badge') !== '1'; /* 「仮配置」は作り手の印。遊ぶ人には出さず、確かめる時だけ ?badge=1 で出す（2026-12-04 自動改善） */ document.body.classList.add('map-ready'); /* 「頁をひらいています…」を消す */
      syncRoomUi();
      camUi?.sync();
      if (mode === 'paper') { intro.shown(performance.now()); syncIntroUi(); }
    }
    { // 去る演出が始まったら、行き先のマップの絵を先に読む（演出のあいだに読み終え、着いたときの待ちを短く）
      const ef = field.view().effect;
      if (ef?.phase === 'leave' && ef.exit) { const to = d.maps[shown]?.exits?.find((/** @type {any} */ e) => e.id === ef.exit)?.to?.map || field.state.leaving?.exit?.to?.map /* 地図からのワープ（仮の出口）も、離れているあいだに行き先を読んでおく */; if (to && to !== prefetched) { prefetched = to; r.prefetch?.(d.maps[to]); } }
      else if (!ef) prefetched = '';
    }
    const t0 = performance.now();
    const pose = intro.pose(t0);
    if (!openCue) { // 本がひらく音：演出の始まりに間に合ったときだけ鳴らす（一度決めたら決め直さない）
      const c = decideOpenCue({ introPhase: intro.phase, introT: pose ? pose.t - OPEN_CUE_DELAY : 0, ctxState: sound.state, loaded: sound.loaded, level: sound.level, already: openCue });
      if (c.decided) openCue = c.play && !sound.play('sfx.book.open', c.offset) ? 'play-failed' : c.reason;
    }
    // ページをめくる音（2026-11-22 作者「ページめくりの音を入れてほしい」）：外どうしの出入口でページがめくれはじめるとき（着いた直後）に、
    // 作者の本の録音3つを順に鳴らす（同じ音が続かないように）。1回の転送で1回だけ
    const ev = field.view().effect;
    if (ev && ev.kind === 'page' && ev.phase === 'arrive' && pageCueAt !== field.state.transfers) {
      pageCueAt = field.state.transfers;
      sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]);
    }
    // 奥へ何枚もめくるとき：1枚めくれはじめるごとに、本のページをめくる音（作者の本の録音3つを順に）
    // （2026-11-23 何枚もめくる録音の音も試したが、作者が「もっとめくる」のときの形に戻した）
    if (ev && (ev.kind === 'dive' || ev.kind === 'emerge') && ev.phase === 'arrive' && renderers.paper?.deepStyle?.() === 'riffle') {
      const k = Math.min(RIFFLE.n - 1, Math.floor(ev.p / RIFFLE.gap)), key = field.state.transfers * 100 + k;
      if (ev.p < (RIFFLE.n - 1) * RIFFLE.gap + 0.02 && riffleCue !== key) { riffleCue = key; sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); }
    }
    // 扉と足音（2026-11-23 作者「足音とドアの音など録音したから入れてほしい」）：
    // 扉（id に door がある出入口）を通るとき、離れはじめに開く音、着いた側で閉まる音。1回の転送で1回ずつ
    if (ev && /door|^house-/.test(ev.exit || '')) { // house-NN＝町の家の扉（2026-11-24 作者「入る時の音も入れてね」）
      const key = `${field.state.transfers}:${ev.phase}`;
      if (doorCue !== key) {
        doorCue = key; sound.play(ev.phase === 'leave' ? 'sfx.door.open' : 'sfx.door.close');
        // 玄関の鈴（2026-11-23 作者「ちりんちりんていう音を玄関はいったらいれたい」）：出入口に bell: true がある扉に入るとき、扉が開く音に少し遅れて
        if (ev.phase === 'leave' && d.maps[shown]?.exits?.find((/** @type {any} */ e) => e.id === ev.exit)?.bell) setTimeout(() => sound.play('sfx.door.bell'), 250);
      }
    }
    restTick(!!ev || !!field.state.battle || !!field.state.message || !!document.getElementById('battle-overlay') && !(/** @type {HTMLElement} */ (document.getElementById('battle-overlay')).hidden) || intro.blocking);
    // 足音：2マスに1回（2026-11-23 作者「足音間隔が狭すぎる」：前は1マスごと）。木の床のマップ（footsteps: wood）は木の足音4つ、ほかは布の足音2つを順に
    if (field.state.steps !== stepCueAt) {
      const n = field.state.steps - stepCueAt; stepCueAt = field.state.steps;
      if (n > 0 && field.state.steps % 2 === 0 && !ev && !field.state.battle) { const me = field.state.actors[0], set = stepSet(d.maps[field.state.mapId], me.x, me.y);
        // ランダムに選ぶ（同じ音は続けない）。高さ ±6%・大きさ ±15% も毎回少し変える（2026-11-23 作者「足音ランダムにしてほしい」）
        let k = Math.floor(Math.random() * set.length); if (set[k] === lastStep && set.length > 1) k = (k + 1 + Math.floor(Math.random() * (set.length - 1))) % set.length;
        lastStep = set[k]; sound.play(set[k], 0, { rate: 0.94 + Math.random() * 0.12, vol: 0.85 + Math.random() * 0.3 }); }
    }
    if (intro.phase !== uiPhase) { uiPhase = intro.phase; syncIntroUi(); } // 最後まで再生して終わったときなど
    if (!field.state.message) eased = false; novel.classList.toggle('tense', (bgm.hushed || seriousOn) && !eased); /* 緊迫の間は、ノベルの背景を暗く・色を落とす（おだやかな屋台のままに見えないように。2026-12-05） */
    const uiScene = document.querySelector('#bookpz:not([hidden])') ? 'mystery' : document.querySelector('#yatai:not([hidden]), #niwake:not([hidden])') ? 'mini' : sekai.singing() ? 'sekai' : '';
    if (bgm.hushed && !field.state.message) sound.stop('jingle.rest', 1.5); /* 休む曲（10.6秒）の途中で先へ進んだら、町の曲と重ならないように小さくして止める（2026-12-31） */
    if ((bgm.hushed || seriousOn) && ((!field.state.message && !sceneOn) || uiScene)) { bgm.hush(false); seriousOn = false; } /* シリアスな場面が終わったら、曲と町の音を戻す。推理の本・ミニゲームを開いたら、そちらの曲へ（会話の最後の行が出たまま本が開くので、会話の終わりを待たない。2026-12-05） */
    const bgmScene = seriousOn ? 'serious' : uiScene;
    const sndMap = audioMap || field.state.mapId; const b = decideBgm({ mapId: sndMap, byMap: bgmByMap, current: bgm.wanted, introBlocking: intro.blocking, scene: bgmScene, byScene: bgmByScene });
    if (b.action !== 'keep' && b.action !== 'none') bgm.want(b.want);
    { const m = /** @type {any} */ (d.maps[sndMap]); bgm.ambience(intro.blocking ? (prologueDone ? bgm.ambienceKind : '') : sekai.singing() ? '' : seriousOn ? '' /* 緊迫の曲の間は町の音を消す（市場のにぎわいと合わない） */ : ambienceOf(sndMap, m?.kind, /** @type {any} */ (ledger).ambienceByMap)); } /* 環境音：ノルンの外は市場、エルデは森。家の中・戦いの間は消す（2026-12-02。2026-12-05 実録にして森を足した） */
    const covered = sekai.covers() || !!battleUi && battleUi.box.classList.contains('ready') && !battleUi.box.dataset.wait; /* 戦いの画面がおおっている間は、裏のフィールドを描かない（2026-12-08 iPhone の負担を減らす。戦いを閉じ始めたらまた描く） */
    const fv = field.view(); { const out = mode === 'paper' && !covered && !intro.blocking && d.maps[field.state.mapId]?.kind === 'exterior' && !fv.effect?.kind; if (out !== document.body.classList.contains('outdoor')) document.body.classList.toggle('outdoor', out); } fv.curios = fv.curios.filter((/** @type {any} */ c) => !lookedAt.has(fv.mapId + ':' + c.x + ',' + c.y)); /* もう調べた物は、仲間も見ない */ if (!covered) r.draw(fv, { intro: pose, seconds: reducedMotion ? 0 : t0 / 1000, festive: !(record.flags['story.norn.alarm'] && !record.flags['story.norn.ended']) }); /* festive：祭りの花びら。星獣が出てから第1章が終わるまでは舞わない（2026-12-06 自動改善） */
    notebook.sync();
    { const want = field.state.message ? 'next' : fv.facing || (walkBub?.canAsk ? 'ask' : null); /* 会話の途中は押すと次へ進むので「次へ」と濃く（薄い「調べる」のままだった。2026-12-05 自動改善） */ if (want !== actFacing) { actFacing = want; const ab = /** @type {HTMLElement} */ ($('act-btn')); ab.textContent = actFacing === 'talk' ? '話す' : actFacing === 'next' ? '次へ' : actFacing === 'ask' ? '聞く' : '調べる'; ab.classList.toggle('ready', !!actFacing); } } // 向いている先に人・物があるときは、ボタンを少し光らせる（人なら「話す」）。2026-11-29
    walkBub?.tick(!!ev || !!field.state.battle || !!field.state.message || intro.blocking || !!document.getElementById('battle-overlay') || getComputedStyle(actEl).visibility === 'hidden');
    placeBubble(); // 吹き出しは話す人の頭の上についていく
    autoStep();
    placeRouteEdge(fv);
    placeTips(fv); placeTalkMark(fv);
    if (boot.map && !boot.draw) { boot.draw = performance.now(); firstDrawn(); console.info(`[perf] 起動 ${(boot.draw / 1000).toFixed(2)}秒：データ ${(boot.data / 1000).toFixed(2)} / 舞台 ${((boot.stage - boot.data) / 1000).toFixed(2)} / 町 ${((boot.map - boot.stage) / 1000).toFixed(2)} / 最初の描画 ${((boot.draw - boot.map) / 1000).toFixed(2)}`); }
    const now = performance.now();
    perf.drawMs = now - t0; perf.frames++; perf.worstMs = Math.max(perf.worstMs, now - perf.last); perf.last = now;
    if (now - perf.since >= 1000) {
      perf.fps = Math.round(perf.frames * 1000 / (now - perf.since));
      { const bad = /** @type {{name:string,text:string,total:number}[]} */ (/** @type {any} */ (r).faults?.() ?? []), el = /** @type {HTMLElement} */ ($('dev-toggle')), k = String(bad.length || ''); /* 飾りの動きでまちがいが起きたら、開発ボタンに数を出す（何が起きたかは、ボタンの上に指すと読める。779-556） */
        if ((el.dataset.bad ?? '') !== k) { el.dataset.bad = k; el.textContent = k ? `開発・まちがい${k}` : '開発'; el.title = k ? bad.map((b) => `${b.name}：${b.text}`).join(' ／ ') : '開発者メニュー（F2）'; } }
      if (!perfEl.hidden) {
        const dbg = r.debug();
        perfEl.textContent = `${boot.draw ? `起動${(boot.draw / 1000).toFixed(1)}秒（データ${(boot.data / 1000).toFixed(1)} 舞台${((boot.stage - boot.data) / 1000).toFixed(1)} 町${((boot.map - boot.stage) / 1000).toFixed(1)} 描画${((boot.draw - boot.map) / 1000).toFixed(1)}）
` : ''}${mode}  ${perf.fps}fps  最長${Math.round(perf.worstMs)}ms  描画${perf.drawMs.toFixed(1)}ms${dbg.drawCalls != null ? `  draw${dbg.drawCalls}  板${dbg.boards}` : ''}  内部${(dbg.inner || [dbg.W, dbg.H]).join('×')}${dbg.loadText ? `\n${dbg.loadText}` : ''}${document.hidden || perf.fps <= 2 ? '\n※画面がうしろにあって1秒に1コマしか描いていない：fps・最長・読む時間は大きく出る（描画msとdrawは使える）' : ''}`; // 779-738：隠れたタブでは読みこみの合間の1コマ待ちが1秒ずつになり、町・床・板・印が約1000msずつに見えた
      }
      perf.frames = 0; perf.since = now; perf.worstMs = 0;
    }
  };
  // 戦闘（2026-11-22 作者「バトルも入れてみよう」「1で森に敵が見えていて、ぶつかると戦闘」）：見えている敵にぶつかったら、
  // バトル試作（/battle/、試作そのもの）をフィールドの上に重ねて開く。勝ち負けは試作から知らせが来る。上のボタンでフィールドへ戻る
  // （結果が出る前に押すと「逃げる」＝敵は残る。試しのためのボタン）。戦闘中はフィールドの曲を止める
  /** @type {{ box: HTMLElement, outcome: string|null } | null} */
  let battleUi = null;
  let battleClosing = false;
  /** @type {any} */ let lastLost = null;
  /* 負けたあとの札（2026-12-01 試し）：もう一度＝同じ戦いをすぐ／準備する＝メニュー／いったん離れる */
  const defeatUi = createDefeat({
    onRetry: () => { const b = lastLost; lastLost = null; if (b && !field.state.battle) field.state.battle = b; },
    onPrepare: () => { lastLost = null; openStatus('menu'); },
    onLeave: () => { lastLost = null; },
  });
  const closeBattle = () => {
    if (!battleUi) return;
    const outcome = battleUi.outcome === 'win' ? 'win' : battleUi.outcome === 'lose' ? 'lose' : 'escape';
    // 戻る演出（2026-11-22 作者「戦闘結果後はボタンを押すと終了するのも演出を加えて」）：戦闘の画面が明るく光って消え、フィールドが現れる
    // 戦闘はすぐ終わらせる（前は戻る演出の0.7秒のあとに終えていたので、そのあいだに「まだ戦闘中」と見て、同じ戦闘をもう一度開いていた。
    // 2026-11-22 作者「シンボルエンカウントした後に、またバトルになるのはどうして？」）。演出のあいだは歩かない（battleClosing）
    const lost = outcome === 'lose' && field.state.battle ? { ...field.state.battle } : null; /* 負けた戦い（もう一度、のため。2026-12-01） */
    const box = battleUi.box; battleUi = null;
    try { /** @type {any} */ (box.querySelector('iframe'))?.contentWindow?.SR?.sound?.fadeJingle?.(600); } catch { /* 読みこみ中に閉じた時は、鳴っていない */ } /* 勝ち負けの曲を小さくして消してから、フィールドの曲へ（2026-12-31） */
    box.classList.add('closing'); field.endBattle(outcome); battleClosing = true; delete record.store[BATTLE_BACK]; saver.schedule();
    setTimeout(() => { box.remove(); battleClosing = false; input.releaseAll?.(); input.clearQueue(); bgm.setHidden(false); window.focus(); setTimeout(makeSpare, 1200); if (lost) { lastLost = lost; defeatUi.open(); } }, 700);
  };
  // エンカウントの演出（2026-11-22 作者「エンカウントの演出もっとかっこよく」）：白い光と画面のゆれ → フィールドがぐっと寄って色があせる
  // → 金の魔法陣が回りながら広がる → 真ん中から金のひびが走る → 黒い破片が四方から飛びこんで画面をおおう → 戦闘へ（約1.4秒）
  const encounterFx = () => {
    rumble({ duration: 220, strong: 0.6, weak: 0.8 }); // パッドで遊んでいれば、出会った瞬間に短くふるえる（2026-11-30）
    const fx = document.createElement('div'); fx.id = 'enc-fx';
    const ticks = Array.from({ length: 24 }, (_, i) => { const a = i * 15 * Math.PI / 180, r1 = i % 3 ? 78 : 72; return `<line x1="${(Math.cos(a) * r1).toFixed(1)}" y1="${(Math.sin(a) * r1).toFixed(1)}" x2="${(Math.cos(a) * 86).toFixed(1)}" y2="${(Math.sin(a) * 86).toFixed(1)}"/>`; }).join('');
    const cracks = ['50,50 38,30 30,12 22,0', '50,50 66,36 80,30 100,18', '50,50 72,58 88,74 100,82', '50,50 54,72 46,88 50,100', '50,50 30,62 14,60 0,72', '50,50 26,44 10,36 0,30', '50,50 58,24 64,8 70,0', '50,50 40,78 28,92 22,100']
      .map((p) => `<polyline points="${p}"/>`).join('');
    // 破片：真ん中を囲む8つの三角（四方から飛びこむ）
    const P = [[0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [50, 100], [0, 100], [0, 50]];
    const shards = P.map((p, i) => { const q = P[(i + 1) % 8]; return `<b style="clip-path:polygon(50% 50%,${p[0]}% ${p[1]}%,${q[0]}% ${q[1]}%);--dx:${(p[0] + q[0] - 100) * 0.9}%;--dy:${(p[1] + q[1] - 100) * 0.9}%;--r:${(i % 2 ? 1 : -1) * (14 + i * 3)}deg;animation-delay:${(0.78 + i * 0.03).toFixed(2)}s"></b>`; }).join('');
    fx.innerHTML = `<div class="ef-flash"></div><svg class="ef-ring" viewBox="-100 -100 200 200"><circle r="92"/><circle r="70" class="thin"/><g>${ticks}</g><path d="M0,-60 L52,30 L-52,30 Z M0,60 L-52,-30 L52,-30 Z" class="thin"/></svg><svg class="ef-crack" viewBox="0 0 100 100" preserveAspectRatio="none">${cracks}</svg><div class="ef-shards">${shards}</div>`;
    document.body.appendChild(fx); document.body.classList.add('encountering');
    setTimeout(() => document.body.classList.remove('encountering'), 1300);
    setTimeout(() => fx.remove(), 1700);
  };
  // 戦闘へ、フィールドの今の様子を渡す（2026-11-25 サニー「戦闘とフィールドの設定がちぐはぐ」）：場所（森・ダンジョン・町）・昼か夜か・仲間に入っている人
  /* 戦いの場所（背景）：森の区画（erde-a3 など）と南の草原は、名前に forest が無く「町」の背景（家・街灯・樽）で戦っていた。森の背景に（草原の絵が届くまで）。
     森ではじめての戦いの案内（v07 CH1-04D）も同じ決め方で見る（前は名前だけで見ていて、新しい森の区画では案内が出なかった。2026-12-06 自動改善） */
  const battlePlaceOf = (/** @type {any} */ m) => m.battlePlace || (m.stage?.look === 'dungeon' ? 'dungeon' : /forest|^erde-|^meadow-/.test(m.id || '') ? 'forest' : m.kind === 'interior' ? 'dungeon' : 'town');
  const battleContext = (solo = false) => { /* solo：ナハトひとりの物語の戦い（町の星獣。2026-12-06） */
    const place = battlePlaceOf(d.maps[field.state.mapId] || {});
    const L = { nacht: 'N', volt: 'V', flare: 'F', serena: 'S', licht: 'L' };
    return `place=${place}&time=${readSettings().time === 'day' ? 'day' : 'night'}&members=${(solo ? ['nacht'] : joinedIds()).map((id) => L[id]).join('')}${charaArt ? '&chara=art' : ''}`;
  };
  const openBattle = (/** @type {{battle:string, id?:string}} */ b) => {
    if (statusUi) { const sb = statusUi; statusUi = null; sb.remove(); } // 開発者の窓・メニューから戦闘を始めたら、窓は閉じる（開いたままだと、戦闘のあと歩けなかった。2026-11-23 作者「逃げたら歩けなくなった」）
    // エンカウントの演出（2026-11-22 作者「エンカウント時の演出も追加」）：白く光ったあと、金のふちの斬撃が3本走って暗転。そのあいだに戦闘を読み込む
    encounterFx();
    { const a = field.state.actors[0]; record.store[BATTLE_BACK] = JSON.stringify({ map: field.state.mapId, x: a.x, y: a.y, dir: a.dir }); saver.now(); }
    if (spareMenu && window.matchMedia?.('(pointer: coarse)').matches) { spareMenu.remove(); spareMenu = null; } /* スマホは、読んでおいたメニューを戦いの間だけ片づける（メモリを空ける。戦いのあと、また読んでおく。2026-12-08） */
    const bm = d.maps[field.state.mapId] || {}, tut = battleTut(/** @type {any} */ (b), record.flags, battlePlaceOf(bm) === 'forest'); if (tut) saver.schedule(); /* 戦いの案内は森ではじめての戦いで一度だけ（v07 CH1-04D） */
    const box = document.createElement('div'); box.id = 'battle-overlay';
    box.innerHTML = `<iframe title="戦闘" src="battle/index.html?field=1&enc=${encodeURIComponent(b.battle)}&${battleContext(!!(/** @type {any} */ (b).solo))}${muteQ}${tut ? '&tut=' + tut : ''}" allow="autoplay; fullscreen"></iframe><button type="button" id="battle-back">逃げる</button>`; /* tut：戦いの案内（2026-12-05 サニー「戦闘チュートリアル」。物語の戦いだけ。手記からの再戦では出さない） */
    box.dataset.wait = '1'; setTimeout(() => { delete box.dataset.wait; }, 1350); // エンカウントの演出が終わるまで、戦闘の画面は見せない（読み込みは先に進める）
    document.body.appendChild(box); battleUi = { box, outcome: null };
    bgm.setHidden(true);
    /** @type {HTMLButtonElement} */ (box.querySelector('#battle-back')).addEventListener('click', closeBattle);
    const fr = /** @type {HTMLIFrameElement} */ (box.querySelector('iframe')); fr.addEventListener('load', () => { box.classList.add('ready'); fr.contentWindow?.focus(); });
  };
  // メニュー（2026-11-22 作者「ステータスメニューを追加」→「ステータスだけじゃなくて、メニューをつけて」「技の書とか」）：右上の「メニュー」ボタン（キーボードは M）で、
  // バトル試作のメニューのページ（?field=1&page=menu：ステータス・アイテム・技の書・設定・遊び方）をフィールドの上に開く。戦闘で育った分は同じ画面の保存から読むので、戦闘とつながる。開いているあいだフィールドは止まる
  // 隊列（2026-11-22 作者「仲間の隊列を組めるようにして、その通りの順番で並ぶ」）：メニューの「隊列」で決めた順に、仲間（台帳の party と cast）が並んで歩く。
  // 並びは冒険の記録にある（メニューの「隊列」が書きかえ、sr-formation で知らせてくる）。起動したときは記録から読む。?only・?party で決めたときは使わない
  // 開発者メニュー（2026-11-22 作者「開発者メニューを作ってほしい」）：メニューの「開発者」からの知らせを、フィールドで行う
  const posEl = $('dev-pos');
  let showPos = false;
  /** @param {any} m */
  const devAction = (m) => {
    if (m.action === 'warp') { if (!statusUi?.classList.contains('devwin')) closeStatus(); field.dev.warp(m.value); }
    else if (m.action === 'fight') { closeStatus(); setTimeout(() => field.dev.fight(m.value, m.id), 550); }
    else if (m.action === 'random') field.dev.setNoRandom(m.off);
    else if (m.action === 'revive') field.dev.reviveFoes();
    else if (m.action === 'retry') { for (const k of ['tryHerbs', 'tryCamp', 'tryStone']) delete record.flags[k]; saver.schedule(); }
    else if (m.action === 'pos') { showPos = !!m.on; posEl.hidden = !showPos; }
    else if (m.action === 'story') { if (setStoryAt(m.value)) record.store['sr-dev-story-note'] = String(m.value); saver.now(); dropStoryParam(); location.reload(); } // 物語の時（開発者メニュー）
    else if (m.action === 'reset') { for (const k of Object.keys(record.store)) delete record.store[k]; for (const k of Object.keys(record.flags)) delete record.flags[k]; record.store['sr-dev-fresh'] = '1'; saver.now(); location.reload(); }
  };
  // 仲間に入っている人（2026-11-25 サニー「戦闘とフィールドの設定がちぐはぐ」：物語の序盤はナハトとヴォルトの2人。フレア・セレナ・リヒトは旗 join.<id> が立つと仲間に入る）。
  // ?party=all で5人（確かめ用）。フィールドの隊列と戦闘に出る人の両方に使う
  const joinedIds = () => params.get('party') === 'all' || readSettings().party === 'all' ? ['nacht', 'volt', 'flare', 'serena', 'licht'] : ['nacht', 'volt', ...['flare', 'serena', 'licht'].filter((id) => record.flags['join.' + id])];
  const menuMembers = () => joinedIds().map((id) => (/** @type {Record<string,string>} */ ({ nacht: 'N', volt: 'V', flare: 'F', serena: 'S', licht: 'L' }))[id]).join(''); /* メニューにも仲間に入っている人だけを渡す（2026-12-01） */
  const applyFormation = (/** @type {unknown} */ order) => {
    if (onlyId || (params.get('party') && params.get('party') !== 'all') || !Array.isArray(order)) return;
    const joined = joinedIds(), list = [...order.filter((id) => joined.includes(/** @type {string} */ (id))), ...joined.filter((id) => !order.includes(id))].map((id) => people.find((/** @type {any} */ p) => p.id === id)).filter(Boolean);
    if (!list.length) return;
    const wait = d.ensurePeople(list.map((/** @type {any} */ p) => p.id)); /* あとから仲間に入った人は、絵を読んでから並べる（2026-12-01） */
    if (wait) wait.then(() => field.setParty(list)); else field.setParty(list);
  };
  // 隊列をまだ並べかえていないときも、メニューの「隊列」と同じ5人の並びで歩く（2026-11-24 作者「隊列5人いるじゃん、その並びにならないの？」：
  // 前は保存した並びが無いと台帳の2人だけだった。仲間に入る時期を作るときに、仲間になった人だけに変える）
  applyFormation(formationOf(record) ?? ['nacht', 'volt', 'flare', 'serena', 'licht']);
  onPartyMode = () => applyFormation(formationOf(record) ?? ['nacht', 'volt', 'flare', 'serena', 'licht']);
  /* 話の途中で仲間に入ったら（旗 join.<id>）、その場で隊列に加える。絵はあとから読む人なので、読み終えてから並ぶ（2026-12-01） */
  let joinedSig = joinedIds().join();
  onJoinCheck = () => { const s = joinedIds().join(); if (s === joinedSig) return; joinedSig = s; onPartyMode?.(); };
  /** @type {HTMLElement | null} */
  let statusUi = null;
  // 本のページをめくるように開く・閉じる（2026-11-22 作者「本をめくるみたいな演出を入れてほしい、メニューでも」）
  // 音（2026-11-22 作者「メニューも開く音、めくる音3種類、閉じる音使ってよ」）：開く＝本がひらく音、ページを移る＝めくる音3つを順に、閉じる＝本を閉じる音
  // 革の表紙（2026-11-28 案3・provisional）：ボタン・Tab・M で開くときは表紙が開き、閉じるときは表紙が戻ってくる。めくって開いたとき・動きを減らす設定の端末では出さない
  // 表紙を出さない：端末の「視差効果を減らす」か、メニューの設定「メニューの動き：少なく」（2026-11-29 ChatGPT キュー案6）
  const calmMenu = () => reducedMotion || readSettings().motion === 'calm';
  const putCover = (/** @type {HTMLElement} */ box, shut = false) => {
    box.querySelector('.bcover')?.remove();
    const c = document.createElement('div'); c.className = shut ? 'bcover shut' : 'bcover'; c.innerHTML = '<i class="face"></i><i class="inside"></i>';
    if (!shut) c.addEventListener('animationend', () => c.remove());
    box.classList.add('covered'); box.appendChild(c);
  };
  const closeStatus = (/** @type {boolean} */ instant = false) => { if (!statusUi) return; const box = statusUi; statusUi = null; sound.play('sfx.book.close'); setTimeout(makeSpare, 1200); if (!instant && box.classList.contains('covered') && !calmMenu()) putCover(box, true); if (instant) { box.remove(); input.releaseAll?.(); input.clearQueue(); window.focus(); return; } box.classList.add('closing'); setTimeout(() => { box.remove(); input.releaseAll?.(); input.clearQueue(); window.focus(); }, 520); }; // instant：紙をめくりもどして閉じたとき（左へ流れる閉じ方はしない。2026-11-26 夜 サニー「左側に閉じるモーションは消さないと」）
  /** @param {string} [startPage] 開いてすぐ出すページ（'fdev'＝開発者） */
  // 先に読んでおくメニュー（2026-11-26 夜 サニー「めくりはじめ…メニューがあとからでる」）：見えない所に1つ読んでおき、開くときはそれをすぐ出す。閉じたら、また次の1つを読んでおく
  let spareMenu = /** @type {HTMLElement|null} */ (null);
  const makeSpare = () => {
    if (spareMenu || statusUi || battleUi || field.state.battle) return;
    const box = document.createElement('div'); box.id = 'menu-spare'; box.className = 'status'; box.style.cssText = 'position:fixed;inset:0;opacity:0.004;pointer-events:none;z-index:1'; /* 見えないくらい薄く。visibility:hidden だとスマホのブラウザが描くのを後回しにし、めくったときに遅れて出た（2026-11-26 夜 サニー「ゆっくりめくってみるとわかるけど、まだあとから出る」） */
    box.innerHTML = '<iframe title="メニュー" src="battle/index.html?field=1&page=menu&members=' + menuMembers() + muteQ + '"></iframe><button type="button" id="battle-back" class="done">閉じる</button>';
    document.body.appendChild(box); spareMenu = box;
    const fr = /** @type {HTMLIFrameElement} */ (box.querySelector('iframe')); fr.addEventListener('load', () => { box.dataset.loaded = '1'; });
  };
  setTimeout(makeSpare, 2500); // 起動して少ししたら（表紙のあいだに読んでおく）
  /* メニューの仲間の下に貼る、今いる所の絵はがき（779-802）。開いた時の画面のまん中を1枚だけ小さく写す。ゲームの絵がかかれた直後（同じコマの中）でないと、からの絵になる */
  const shootHere = () => { /** @type {any} */ (window).SR_HERE_SHOT = new Promise((ok) => requestAnimationFrame(() => {
    try {
      const w = paperCanvas.width, h = paperCanvas.height, sw = Math.min(w, h * 16 / 9) * 0.82, sh = sw * 9 / 16, c = document.createElement('canvas'); c.width = 640; c.height = 360;
      const g = c.getContext('2d'); if (!g || !w || paperCanvas.hidden) { ok(''); return; }
      g.drawImage(paperCanvas, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, 640, 360);
      ok(g.getImageData(320, 180, 1, 1).data[3] ? c.toDataURL('image/jpeg', 0.86) : ''); /* 写らなかった時は貼らない */
    } catch { ok(''); }
  })); };
  const openStatus = (startPage, silent = false) => {
    if (statusUi && startPage) { if (!statusUi.classList.contains('devwin')) goMenuPage(startPage); return; } // もう開いていれば、そのページへ
    if (statusUi || battleUi || field.state.battle || intro.blocking) return;
    sound.unlock('menu'); if (!silent) sound.play('sfx.book.open'); if (startPage !== 'fdev') shootHere();
    if (!startPage && spareMenu?.dataset.loaded) { // 読んでおいたメニューを出す
      const box = spareMenu; spareMenu = null; box.id = 'battle-overlay'; box.style.cssText = ''; box.classList.add('ready'); statusUi = box; if (!silent && !calmMenu()) putCover(box); /* 置き場所は動かさない：iframe を動かすと読みなおしになり、めくった所が一瞬からっぽ→あとからメニューが出た（2026-11-26 夜 録画で確認） */
      /** @type {HTMLButtonElement} */ (box.querySelector('#battle-back')).addEventListener('click', () => closeStatus());
      try { const w = /** @type {HTMLIFrameElement} */ (box.querySelector('iframe')).contentWindow; w?.focus(); w?.postMessage({ type: 'sr-menu-show', ...(menuFocus ? { focus: menuFocus } : {}) }, location.origin); menuFocus = ''; } catch { /* そのまま */ }
      return;
    }
    const box = document.createElement('div'); box.id = 'battle-overlay'; box.className = 'status';
    const win = startPage === 'fdev'; // 開発者は、うしろの画面が見える半透明の窓
    if (win) box.classList.add('devwin');
    box.innerHTML = `<iframe title="メニュー" src="battle/index.html?field=1&page=${win ? 'fdev' : 'menu'}&members=${menuMembers()}${muteQ}${menuFocus && !win ? '&focus=' + menuFocus : ''}"></iframe><button type="button" id="battle-back" class="done">閉じる</button>`; menuFocus = ''; /* 読んでおいたメニューが無い時は、src の focus で戻ったボタンを選ぶ */
    if (startPage && !win) box.dataset.start = startPage;
    document.body.appendChild(box); statusUi = box; if (!silent && !win && !calmMenu()) putCover(box);
    /** @type {HTMLButtonElement} */ (box.querySelector('#battle-back')).addEventListener('click', () => closeStatus());
    const fr = /** @type {HTMLIFrameElement} */ (box.querySelector('iframe')); fr.addEventListener('load', () => { box.classList.add('ready'); fr.contentWindow?.focus(); });
  };
  /* メニューは、どの開き方でも紙をめくって開く（2026-11-30 サニー「タブで開くと表紙が出てくるけれどなくして、めくる感じに他のと同じように」）。表紙（putCover）は出さない */
  const menuOpen = () => { if (!statusUi && !battleUi && !field.state.message) curlOpen(); };
  $('status-toggle').addEventListener('click', () => { /** @type {HTMLElement} */ ($('status-toggle')).blur(); menuOpen(); });
  $('menu-btn').addEventListener('click', () => { /** @type {HTMLElement} */ ($('menu-btn')).blur(); menuOpen(); }); // 親指の届く所のメニュー（スマホ）
  // パソコンは Tab でもメニューを開く・閉じる（2026-11-27 サニー「PCはタブでメニューとかでもいいんだよ」）。M でも開く。メニューの中で押した Tab・M は、メニューの側から閉じる合図が来る
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Tab') { e.preventDefault(); if (statusUi) closeStatus(); else menuOpen(); return; } // コントローラーの Start は、指でめくるのと同じ紙めくりで開く（2026-11-30 サニー「コントローラーでメニューを開くと見え方が違う、めくるようにして欲しい」）
    if (e.key === 'm' || e.key === 'M') menuOpen();
    /* V（コントローラーの Select）：地図を開く（2026-11-30 サニー「セレクトボタンでマップにしよう」）。メニューが開いていれば地図のページへ */
    if ((e.key === 'v' || e.key === 'V') && !battleUi && !field.state.message) { if (statusUi) goMenuPage('map'); else { curlOpen(); const box = statusUi; if (box) { if (box.classList.contains('ready')) setTimeout(() => goMenuPage('map'), 0); else box.dataset.start = 'map'; } } }
  });
  // 開発者メニューは、いつでも開ける（2026-11-22 作者「開発者メニューはいつでも開けるようにしておきたい。ショートカットキーでもボタンでも」）：F2・右上の「開発」
  /** メニューの中のページへ移る（メニューのボタンを押したのと同じ） @param {string} page */
  /** 店を開く（2026-11-30 サニー「お店は作ってね」）：メニューを開き、中へ sr-shop を送って持ち物のページを店にする @param {any} shop */
  let byKey = false; window.addEventListener('keydown', () => { byKey = true; }, true); window.addEventListener('pointerdown', () => { byKey = false; }, true); /* いまキー（コントローラー）で遊んでいるか */
  const openShop = (shop) => {
    openStatus(undefined, true); const box = statusUi; if (!box) return;
    const send = () => { try { /** @type {HTMLIFrameElement} */ (box.querySelector('iframe')).contentWindow?.postMessage({ type: 'sr-shop', kbd: byKey, name: shop.name || '店', buy: shop.buy || null, craft: shop.craft || null, sign: shop.sign || null, who: shop.who || '', id: shop.id || '', lines: shop.lines || {} }, location.origin); /* 品ぞろえ・看板・店の人の言葉も（2026-11-30 シナリオ室 STORY-TOWN-SHOPS） */ } catch { /* まだ読みこみ中 */ } };
    if (box.dataset.loaded || box.classList.contains('ready')) setTimeout(send, 30); else box.dataset.shop = JSON.stringify(shop);
  };
  const goMenuPage = (page) => { try { const d = /** @type {HTMLIFrameElement} */ (statusUi?.querySelector('iframe')).contentDocument; if (byKey) d?.body.classList.add('kbd'); /* 開き直したメニューでも、キーのカーソルを見せる（779-790） */ /** @type {HTMLElement|null} */ (d?.querySelector(`#pg-menu [data-page="${page}"]`))?.click(); } catch { /* まだ読みこみ中 */ } };
  window.addEventListener('keydown', (e) => { if (e.key === 'F2' && !e.repeat) { e.preventDefault(); openStatus('fdev'); } });
  $('dev-toggle').addEventListener('click', () => { /** @type {HTMLElement} */ ($('dev-toggle')).blur(); openStatus('fdev'); });
  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin) return;
    if (ev.data?.type === 'sr-map-travel') { /* 地図からのワープ（2026-11-30 サニー）：地図に出ている区画だけ。メニューを閉じて、その区画へ */
      const id = String(ev.data.id || ''), toReg = regionOf(id), ok = !!toReg && hasVisited(record.flags, id) && field.canTravel(); /* 行ったことのある区画だけ（サニー「いったところだけ」） */
      if (ok) { const cs = regionLayout(toReg).cells, a = cs.find((/** @type {any} */ c) => c.id === outsideOf(d.maps, field.state.mapId)), b = cs.find((/** @type {any} */ c) => c.id === id), dir = a && b && b.x < a.x ? 'left' : 'right'; /* めくる向き：行き先が地図で左にあれば左へ、それ以外は右へ */ closeStatus(); if (field.travel(id, dir)) { sound.play('sfx.page.turn02'); saver.schedule(); } }
      return;
    }
    if (ev.data?.type === 'sr-menu-curl') { // メニューを右へなでて閉じる：めくった紙が指についてもどってくる（下のゲームがだんだん見える）
      if (!statusUi) return; cancelAnimationFrame(curlAnim);
      if (!curlBox) { curlBox = statusUi; pageEl.classList.add('back'); curlStartX = ev.data.x; }
      // 角は指の位置でなくてよい（2026-11-26 夜 サニー「戻る時は指と同じ位置が角でなくてもいい」）：右へなでた長さの分だけ、めくった紙が左から少しずつもどる
      const W = window.innerWidth, H = window.innerHeight; curlBackP = Math.max(0, Math.min(1, (ev.data.x - curlStartX) / (W * 0.7)));
      curl(-W * 0.9 + (W * 1.9) * curlBackP, H * 0.85 + H * 0.15 * curlBackP); return;
    }
    if (ev.data?.type === 'sr-menu-curl-end') { // 半分くらいまでもどしたら閉じる（左へ流れる閉じ方はしない）。足りなければ、めくった所へもどす
      if (!curlBox) return; const W = window.innerWidth, H = window.innerHeight, close = !ev.data.cancel && curlBackP > 0.25; // 4分の1までもどさずに離したら、めくった所へもどる（2026-11-26 夜 サニー「4分の1くらいでめくれないにしようかな」）
      const from = { ...curlAt }, to = close ? { x: W, y: H } : { x: -W * 0.9, y: H * 0.85 }, t0 = performance.now(), dur = 240;
      const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) * (1 - k); curl(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
        if (k < 1) { curlAnim = requestAnimationFrame(step); return; }
        const box = curlBox; curlBox = null; pageEl.classList.remove('back'); pageEl.hidden = true;
        if (box) box.style.clipPath = ''; if (close) closeStatus(true); };
      curlAnim = requestAnimationFrame(step); return;
    }
    if (ev.data?.type === 'sr-battle-flee') { if (battleUi && ev.source === /** @type {HTMLIFrameElement|null} */ (battleUi.box.querySelector('iframe'))?.contentWindow) battleUi.box.querySelector('#battle-back')?.classList.toggle('sel', !!ev.data.on); return; } /* 戦いの中のカーソルが「逃げる」に来た（779-767） */
    if (ev.data?.type === 'sr-battle-close') { const fromBattle = !!battleUi && ev.source === /** @type {HTMLIFrameElement|null} */ (battleUi.box.querySelector('iframe'))?.contentWindow; if (fromBattle) closeBattle(); else if (statusUi) closeStatus(); else if (battleUi) closeBattle(); return; } // 送ってきた画面を閉じる（2026-11-23 作者「バトルで逃げたら歩けなくなった」：開発者の窓が開いたままだと、戦闘ではなく窓のほうを閉じていた） // メニューを閉じる／戦闘の結果の「フィールドへ戻る」
    if (ev.data?.type === 'sr-settings') { applySettings(); minimap.sync(); return; } // メニューの「設定」で変えた
    if (ev.data?.type === 'sr-dev') { devAction(ev.data); return; } // 開発者メニュー
    if (ev.data?.type === 'sr-journal') { const kind = String(ev.data.kind || ''), id = String(ev.data.id || ''); journalPick = id; closeStatus(); /* 手記の目次から：ミニゲーム・謎解きの本・再戦（2026-12-05） */
      if (kind === 'mini') { const m = shelfMinis().find((x) => x.id === id); fromJournal = 'mini'; setTimeout(() => m?.open(), 400); }
      else if (kind === 'book') { if (id === AGAIN_ID) { for (const k of Object.keys(record.flags)) if (k.startsWith('book.' + AGAIN_ID + '.')) delete record.flags[k]; } bookFromJournal = true; setTimeout(() => bookPuzzle.open(id), 400); }
      else if (kind === 'fight') setTimeout(() => field.dev.rematch(id), 550);
      return; }
    if (ev.data?.type === 'sr-book') { closeStatus(); setTimeout(() => bookPuzzle.open(ev.data.id), 400); return; } // メニューの「本の謎」：メニューを閉じて、ゲームの上に本を開く
    if (ev.data?.type === 'sr-story') { closeStatus(); enterStory(ev.data.id); return; }
    // 記録の写し（2026-11-30）：メニューの設定から。保存＝いまの記録をファイルに。戻す＝確かめてから記録を入れかえ、読み直す
    if (ev.data?.type === 'sr-save-export') { saver.now(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportText(record)], { type: 'application/json' })); a.download = exportName(); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); padToast('冒険の記録の写しを保存しました'); return; }
    if (ev.data?.type === 'sr-save-import') { const r = checkImport(String(ev.data.text || '')); if (!r.ok) { padToast(r.why, 5000); return; } for (const k of Object.keys(record.store)) delete record.store[k]; for (const k of Object.keys(record.flags)) delete record.flags[k]; Object.assign(record.store, r.rec.store); Object.assign(record.flags, r.rec.flags); saver.now(); location.reload(); return; }
    if (ev.data?.type === 'sr-backlog') { closeStatus(); backToMenu.log = true; setTimeout(() => backlog.open(), 400); return; } // メニューの「会話の記録」（2026-11-30）
    if (ev.data?.type === 'sr-shelf') { closeStatus(); backToMenu.shelf = true; setTimeout(() => shelf.open(), 400); return; } // メニューの「本棚」
    if (ev.data?.type === 'sr-dev-open') { openStatus('fdev'); return; } // メニューの中で F2
    if (ev.data?.type === 'sr-open-camera') { if (!statusUi?.classList.contains('devwin')) closeStatus(); camUi.setOpen(true); syncCamBtn(); if (!document.body.classList.contains('touch-ui')) setTimeout(() => { if (camUi.isOpen()) camUi.setOpen(true, true); }, 500); /* メニューが閉じてから、つまみへカーソル（779-767） */ return; } // 設定の「カメラの角度を調整する」
    if (ev.data?.type === 'sr-fullscreen') { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => {}); return; }
    if (ev.data?.type === 'sr-formation') { applyFormation(ev.data.order); return; } // 隊列（メニューで変えたとき・起動したとき）
    if (ev.data?.type === 'sr-field-page') { if (statusUi) sound.play(PAGE_TURNS[pageCueN++ % PAGE_TURNS.length]); return; } // メニューの中でページを移った
    if (ev.data?.type === 'sr-field-ready') { for (const b of document.querySelectorAll('#battle-overlay')) b.classList.add('ready'); if (statusUi?.dataset.shop) { const sh = JSON.parse(statusUi.dataset.shop); delete statusUi.dataset.shop; setTimeout(() => openShop(sh), 0); return; } if (statusUi?.dataset.start) { const p = statusUi.dataset.start; delete statusUi.dataset.start; setTimeout(() => goMenuPage(p), 0); } return; } // 試作が切りかえ終わったら見せる（タイトルを一瞬見せない）
    if (!battleUi || ev.data?.type !== 'sr-battle-result') return;
    battleUi.outcome = ev.data.outcome;
    const btn = /** @type {HTMLButtonElement} */ (battleUi.box.querySelector('#battle-back')); btn.textContent = 'フィールドへ戻る'; btn.classList.add('done', 'gone'); // 結果の画面の中にも同じボタンがあるので、左上のは隠す（2つ並んでいた。2026-12-04 自動改善）
  });
  // 演出中は歩かない。方向の入力が来たら演出を終える（その入力では歩かない）。ステータスを開いているあいだも歩かない
  startLoop((dt) => { openingTick(); syncMsg(); if (showPos) { const a = field.state.actors[0]; posEl.textContent = `${field.state.mapId}  (${a.x}, ${a.y})  ${a.dir}`; } if (field.state.battle && !battleUi && !battleClosing) openBattle(field.state.battle); if (statusUi || battleClosing) { input.clearQueue(); return; } if (loadingMap || sekaiHold(dt)) return; const lv = pageOut && field.state.leaving; if (lv && lv.left - dt <= lv.total * 0.02) { lv.left = lv.total * 0.02; return; } if (gateInput(intro, input, skipIntro, dt)) field.update(dt, input); }, () => { draw(); });
  $('status').hidden = true;
  // 確認用の読み取り口（状態を書きかえない）。検証役・自動確認がマップと位置を読むために使う。
  window.STERNENRING_NEXT = Object.freeze({
    view: () => structuredClone(field.view()),
    stats: () => ({ steps: field.state.steps, transfers: field.state.transfers, log: structuredClone(field.state.transferLog) }),
    renderer: () => ({ mode, paperError, fps: perf.fps, ...renderers[mode].debug() }),
    input: () => ({ held: input.held(), pending: input.pending() }),
    pagePhoto: () => /** @type {any} */ (renderers[mode]).pagePhoto?.() ?? null, // 倒れきったページを真上から撮った絵（盤のめくりに使う）
    intro: () => ({ ...intro.snapshot(), blocking: intro.blocking, reducedMotion }),
    sound: () => ({ ...sound.snapshot(), openCue }),
    record: () => ({ gold: goldOf(record), flags: { ...record.flags }, intimacy: intimacyOf(record), linkOpen: linkOpenOf(record), skills: fieldSkills(record), formation: formationOf(record), keys: Object.keys(record.store), save: saver.info }),
    bgm: () => bgm.snapshot(), sekai: () => sekai.debug(), walk: () => walkBub?.debug(), walkHurry: () => walkBub?.hurry(),
  });
}

boot().catch((e) => { $('status').textContent = `起動できません：${e.message}`; $('status').classList.add('error'); });
