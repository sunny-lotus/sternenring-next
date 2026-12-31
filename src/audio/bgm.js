// @ts-check
// 曲（BGM）（DEV-BOOK-001 rev3）。作者指定の完成版ケルト街BGM v30（data/audio.json の bgm）を Web Audio で流す。
// - 効果音（sound.js）とは別の経路（別の AudioContext と音量）。効果音の音量・停止は曲に効かない。
// - 曲の音源はそのまま流す：再合成・切詰め・速度変更をしない。ループは音源の先頭 0 から終わりまで全体（導入2小節も毎周）。
//   AudioBufferSourceNode の loop（loopStart=loopEnd=0＝バッファ全体）で、境界に無音も重ねも入れない。
//   可能なら AudioContext を音源と同じ 44,100Hz で作り、読込後のフレーム数が台帳（3,024,000）と同じかを確かめる。
// - ブラウザは人の操作まで音を出させない。最初の操作で有効にし、そのとき流すべき曲があれば頭から流す。
// - マップが変わっても同じ曲なら続ける（頭に戻さない・重ねない）。曲の無いマップへ行けば止める。
// - タブを離れたら一時停止し（同じ位置で止める）、戻ったら続きから。開始演出のあいだは流さない（歩きはじめから）。
// - 音量は効果音と同じ段階（なし／小／中／大）。「なし」は音量0で流しつづける（位置は進む）。保存しない。
// 曲を選ぶ判断（decideBgm）と音源の照合（checkBuffer）は DOM に依存しない（Node のテストで確かめる）。
import { SOUND_LEVELS } from './sound.js';

export const DEFAULT_BGM_LEVEL = 'mid';

/**
 * いま流すべき曲と、そのための操作。
 * 場面の曲（scene：'mystery' 推理・'serious' 緊迫・'mini' ミニゲーム）は、台帳 bgmByScene に曲があればマップの曲より先に流す。無ければマップの曲のまま（2026-12-05 サニー「推理の時には推理の音楽…」。曲は音楽室に依頼中）
 * @param {{ mapId: string, byMap: Record<string, string|null|undefined>, current: string|null, introBlocking: boolean, scene?: string, byScene?: Record<string, string|null|undefined> }} o
 * @returns {{ want: string|null, action: 'keep'|'start'|'switch'|'stop'|'none' }}
 *   keep：同じ曲を続ける（頭に戻さない）。start：流しはじめる。switch：別の曲へ。stop：止める。none：何もしない
 */
export function decideBgm(o) {
  const want = o.introBlocking ? null : ((o.scene && o.byScene?.[o.scene]) || (o.byMap[o.mapId] ?? null));
  if (want === o.current) return { want, action: want ? 'keep' : 'none' };
  if (!want) return { want, action: 'stop' };
  return { want, action: o.current ? 'switch' : 'start' };
}

/**
 * 読み込んだ音源が、台帳の音源とフレーム単位で同じか（再標本化されていないか）。
 * @param {{ sampleRate: number, length: number, numberOfChannels: number }} buf
 * @param {{ sampleRateHz: number, frames: number, channels: number }} spec
 * @returns {{ exact: boolean, reason: string }}
 */
export function checkBuffer(buf, spec) {
  if (buf.numberOfChannels !== spec.channels) return { exact: false, reason: `channels ${buf.numberOfChannels}≠${spec.channels}` };
  if (buf.sampleRate !== spec.sampleRateHz) return { exact: false, reason: `resampled ${spec.sampleRateHz}→${buf.sampleRate}Hz（${buf.length}フレーム）` };
  if (buf.length !== spec.frames) return { exact: false, reason: `frames ${buf.length}≠${spec.frames}` };
  return { exact: true, reason: 'ok' };
}

/** その場所の環境音の名前（'' なら無し）。台帳の ambienceByMap（森の奥＝せせらぎ、暖炉のある部屋＝暖炉）が先。
 * ほかは、家の中は無し・ノルンの外は町（市場）・エルデの森と村、森のテストは森（2026-12-05）
 * @param {string} mapId @param {string} [kind] マップの kind（'interior' なら家の中） @param {Record<string, string>} [byMap] data/audio.json ambienceByMap */
export function ambienceOf(mapId, kind, byMap = {}) {
  if (byMap[mapId] != null) return byMap[mapId];
  if (kind === 'interior') return '';
  /* 町の壁の外の王道（A1〜B5）と南の草原は、町の市場のざわめき・無音ではなく、外の音（鳥と風の森の実録）。東門すぐ外の王道 norn-kingsroad は祭りの人が歩くので町のまま（2026-12-06 自動改善） */
  if (/^norn-kingsroad-|^meadow-/.test(mapId)) return 'forest';
  if (/^norn-/.test(mapId)) return 'town';
  if (/^erde-|^test-forest/.test(mapId)) return 'forest';
  return '';
}

/**
 * 町の曲の休み（2026-12-31 改善案A28）：何周か流れたら、終わりで小さくして、しばらく町のざわめき・鳥の声だけにする。環境音が鳴っていない所（家の中など）では休まない
 * @param {{ elapsed: number, from?: number, end: number, breath?: { laps: number, fade: number, rest: number }, amb: boolean }} o elapsed：流しはじめてからの秒、from〜end：くり返す間（秒）
 * @returns {number} いま小さくしはじめるなら、消えるまでの秒。そうでなければ 0
 */
export function breathNow({ elapsed, from = 0, end, breath, amb }) {
  if (!breath || !amb) return 0;
  const lap = Math.floor((elapsed - from) / (end - from)) + 1, left = from + lap * (end - from) - elapsed;
  return elapsed > from && lap % breath.laps === 0 && left <= breath.fade && left > 0.5 ? left : 0;
}

/**
 * ブラウザで曲を流す部品。音が使えない端末・読込失敗でも、ゲームは無音で進む。
 * @param {{ bgm?: { id:string, path:string, sampleRateHz:number, frames:number, channels:number, lazy?: boolean, gain?: number }[], ambience?: Record<string, { loop: string, gain?: number, fadeIn?: number }> }} ledger data/audio.json
 * @param {{ level?: string, ambLevel?: string, after?: Promise<any> }} [opts] 始めの曲の音量（?mute=1 のとき 'off'）・ambLevel：始めの環境音の音量・after：これが済んでから曲を読む
 */
export function createBgm(ledger, opts = {}) {
  const tracks = ledger.bgm || [];
  const AC = /** @type {typeof AudioContext | undefined} */ (globalThis.AudioContext || /** @type {any} */ (globalThis).webkitAudioContext);
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let master = null;
  /** @type {GainNode | null} シリアスな場面で曲と環境音をまとめて消す */ let hushG = null; let hushed = false;
  /** @type {GainNode | null} 環境音の音量（曲の音量 master とは別に、出口へつなぐ） */
  let ambMaster = null;
  let level = SOUND_LEVELS.some((l) => l.id === opts.level) ? /** @type {string} */ (opts.level) : DEFAULT_BGM_LEVEL;
  /* 環境音（町のざわめき）は曲と別の音量（2026-12-04 サニー「環境音のオンオフや大きさを変えたい」）。設定「環境音の大きさ」で決める */
  let ambLevel = SOUND_LEVELS.some((l) => l.id === opts.ambLevel) ? /** @type {string} */ (opts.ambLevel) : DEFAULT_BGM_LEVEL;
  let error = '', unlockedBy = '', hiddenPaused = false;
  /** @type {Record<string, AudioBuffer>} */
  const buffers = {};
  /** @type {Record<string, { exact: boolean, reason: string }>} */
  const checks = {};
  /** @type {string|null} 流すべき曲 */
  let current = null;
  /** @type {{ id: string, src: AudioBufferSourceNode, startedAt: number, more?: AudioBufferSourceNode[] } | null} いま流れている音（1曲だけ。周期で重ねる曲は、2周目からを more に持つ） */
  let live = null;
  let starts = 0; // 頭から流しはじめた回数（確認口用。同じ曲の移動で増えないこと）
  const gainOf = (/** @type {string} */ id) => SOUND_LEVELS.find((l) => l.id === id)?.gain ?? 0;

  try {
    if (!AC) throw Error('Web Audio が使えません');
    const rate = tracks[0]?.sampleRateHz;
    try { ctx = rate ? new AC({ sampleRate: rate }) : new AC(); } catch { ctx = new AC(); } // 指定できない端末は既定の周波数（再標本化される。確認口に出す）
    /* 曲と環境音は hushG を通して出す。シリアスな場面で、音量の設定はそのままに、ゆっくり消して・ゆっくり戻す（2026-12-05 サニー「シリアスな時は曲が止まって、シリアスに」） */
    hushG = ctx.createGain(); hushG.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = gainOf(level);
    master.connect(hushG);
    ambMaster = ctx.createGain(); ambMaster.gain.value = SOUND_LEVELS.find((l) => l.id === ambLevel)?.gain ?? 0; ambMaster.connect(hushG);
  } catch (e) { error = /** @type {Error} */ (e).message; ctx = null; }

  /** 周期で重ねる曲（loop.mode が overlap_period）の、次の周を予約する見張り */
  let periodTimer = 0; /** 曲の休み：この曲は、この時刻まで流さない @type {{ id: string, until: number } | null} */ let resting = null; let breathTimer = 0;
  const halt = () => {
    if (periodTimer) { clearInterval(periodTimer); periodTimer = 0; }
    if (breathTimer) { clearInterval(breathTimer); breathTimer = 0; }
    if (!live) return;
    const all = [live.src, ...(live.more || [])]; live = null;
    for (const s of all) { try { s.stop(); } catch { /* もう止まっている */ } s.disconnect(); }
  };
  /** 流すべき曲があり、音が有効で、読み終えていれば、頭から流す（すでに流れていれば何もしない） */
  const tryStart = () => {
    if (!ctx || !master || !current || ctx.state !== 'running' || hiddenPaused) return;
    if (live && live.id === current) return;
    if (resting) { if (resting.id === current && ctx.currentTime < resting.until) return; resting = null; }
    halt();
    const buf = buffers[current];
    if (!buf) return;
    const spec = tracks.find((t) => t.id === current);
    if (spec?.loop?.mode === 'overlap_period') { // 周期で重ねる曲（光のアルペジオ。2026-11-22 作者「町以外は光のアルペジオを流そう」）
      // 音源の終わりを待たず、periodSeconds ごとに次の周を頭から始める（前の周の余韻は鳴らしたまま重ねる）。速度・音源は変えない
      const period = spec.loop.periodSeconds, c = ctx, m = master;
      const play1 = (/** @type {number} */ at) => { const s = c.createBufferSource(); s.buffer = buf; s.connect(m); s.start(at, 0); return s; };
      const t0 = c.currentTime + 0.02, first = play1(t0);
      /** @type {AudioBufferSourceNode[]} */ const more = [];
      live = { id: current, src: first, startedAt: t0, more };
      let nextAt = t0 + period;
      periodTimer = /** @type {any} */ (setInterval(() => {
        if (!live || c.state !== 'running') return;
        while (c.currentTime > nextAt - 1.5) { more.push(play1(nextAt)); nextAt += period; }
        while (more.length > 3) { const old = more.shift(); old?.disconnect(); } // 終わった周を手放す（鳴っている周は最大2つ）
      }, 250));
      starts++;
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true; // loopStart=loopEnd=0：バッファ全体 [0, length) をくり返す
    if (spec?.loop?.mode === 'section_loop') { src.loopStart = spec.loop.startSeconds; src.loopEnd = spec.loop.endSeconds; } /* 頭を後ろにつないである曲（静かな村の曲。2026-12-31 音楽室）：頭から流し、その後はこの間をくり返す */
    const breath = spec?.breath, own = breath || (typeof spec?.gain === 'number' && spec.gain !== 1) ? ctx.createGain() : null;
    if (own) { own.gain.value = spec?.gain ?? 1; src.connect(own); own.connect(master); } /* 曲ごとの大きさ（台帳の gain。場面の曲を町の曲の大きさにそろえる） */
    else src.connect(master);
    src.start(0, 0);
    live = { id: current, src, startedAt: ctx.currentTime };
    starts++;
    if (breath && own) { const c = ctx, me = live, id = current;
      breathTimer = /** @type {any} */ (setInterval(() => {
        if (live !== me || c.state !== 'running' || hushed) return;
        const left = breathNow({ elapsed: c.currentTime - me.startedAt, from: src.loopStart, end: src.loopEnd || buf.duration, breath, amb: !!ambLive && ambLevel !== 'off' }); if (!left) return;
        clearInterval(breathTimer); breathTimer = 0; own.gain.setValueAtTime(own.gain.value, c.currentTime); own.gain.linearRampToValueAtTime(0, c.currentTime + left);
        const until = c.currentTime + left + breath.rest; breathTimer = /** @type {any} */ (setInterval(() => { if (live === me && c.currentTime > until - breath.rest) { resting = { id, until }; live = null; try { src.stop(); } catch { /* もう止まっている */ } src.disconnect(); own.disconnect(); } if (!live && (c.currentTime >= until || !ambLive)) { clearInterval(breathTimer); breathTimer = 0; resting = null; tryStart(); } }, 500));
      }, 500));
    }
  };

  /* 環境音（曲とは別の大きさ ambMaster の下）。2026-12-05 サニー「野外市場などの音がとどいてますよ」：音楽室の実録素材庫（CC0）から作ったループに替え、
     場所ごとに分けた（town：ノルンの外＝野外市場、forest：エルデの森）。台帳 ambience は { 名前: { loop, gain, fadeIn } }。
     前の合成の町（入り4秒＋ループ、2026-12-02 v01）は使わなくなった。入りの代わりに、プロローグの最後の行では 4秒かけて大きくする。
     切り替える時は、前の音を 1.5秒で消しながら次の音を大きくする。何度同じ名前を言っても二重に鳴らさない */
  const AMBS = /** @type {Record<string, { loop: string, gain?: number, fadeIn?: number }>} */ (ledger.ambience || {});
  /** @type {Record<string, AudioBuffer>} */ const ambBuf = {};
  /** @type {{ key: string, g: GainNode, srcs: AudioBufferSourceNode[] } | null} */ let ambLive = null;
  let ambWant = '', ambIntro = false;
  /** @type {Record<string, Promise<void>>} */ const ambLoading = {};
  /** 残しておく環境音（今のと、ひとつ前の）。広げた音は1つ20MBほどあるので、ほかは手放す（2026-12-08 iPhone のメモリ） @type {string[]} */ let ambKeep = [];
  const ambLoad = (/** @type {string} */ k) => ambLoading[k] || (ambLoading[k] = (async () => {
    if (!ctx || !AMBS[k]) return;
    try { const res = await fetch(AMBS[k].loop, { cache: 'no-cache' }); if (res.ok) ambBuf[k] = await ctx.decodeAudioData(await res.arrayBuffer()); } catch { /* 環境音が無くても進む */ }
    if (!ambKeep.includes(k)) { delete ambBuf[k]; delete ambLoading[k]; } /* 読んでいる間に、遠くへ移っていた */
  })());
  const keepAmb = (/** @type {string} */ k) => {
    ambKeep = [k, ...ambKeep.filter((x) => x !== k)].slice(0, 2);
    for (const x of Object.keys(ambBuf)) if (!ambKeep.includes(x)) { delete ambBuf[x]; delete ambLoading[x]; }
  };
  const ambStart = () => {
    const A = AMBS[ambWant];
    if (!ctx || !ambMaster || !A || ambLive || ctx.state !== 'running' || hiddenPaused || ambLevel === 'off' || !ambBuf[ambWant]) return;
    const g = ctx.createGain(), t0 = ctx.currentTime + 0.03, fade = ambIntro ? 4 : (A.fadeIn ?? 1.5);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(A.gain ?? 0.5, t0 + fade); g.connect(ambMaster);
    const l = ctx.createBufferSource(); l.buffer = ambBuf[ambWant]; l.loop = true; l.connect(g); l.start(t0, 0);
    ambLive = { key: ambWant, g, srcs: [l] };
  };
  const ambStop = () => {
    if (!ambLive || !ctx) { ambLive = null; return; }
    const { g, srcs } = ambLive, now = ctx.currentTime; ambLive = null;
    g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 1.5);
    for (const s of srcs) { try { s.stop(now + 1.6); } catch { /* もう止まっている */ } }
    setTimeout(() => g.disconnect(), 1800);
  };

  /* 曲が「なし」のあいだは、曲（町の曲は約1.4MB）を読まない。大きさを上げたときに読みはじめる（2026-12-01 サニー「読み込みがいろいろ遅い」「夜は音消してくれ」：音を消して遊ぶときに通信を使わない） */
  /** @type {(() => void) | null} */ let wakeLoad = null;
  const loadGate = level === 'off' ? new Promise((r) => { wakeLoad = () => r(undefined); }) : null;
  /** 曲を1つ読む（読み終えたら buffers に入る） @param {{ id: string, path: string }} t */
  const loadTrack = async (/** @type {any} */ t) => {
    if (!ctx) return;
    const r = await fetch(t.path, { cache: 'no-cache' });
    if (!r.ok) throw Error(`${t.path} を読めません (${r.status})`);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer());
    buffers[t.id] = buf;
    checks[t.id] = checkBuffer(buf, t);
  };
  /** @type {Record<string, Promise<void>>} 場面の曲（lazy）を読んでいるところ */ const lazyLoads = {};
  /** 別の曲に替わったら、場面の曲（lazy）は手放す。広げた曲は1つ20〜30MBある（2026-12-08 iPhone のメモリ）。次に流す時にまた読む */
  const dropScenes = () => { for (const t of /** @type {any[]} */ (tracks)) if (t.lazy && t.id !== current && buffers[t.id]) { delete buffers[t.id]; delete lazyLoads[t.id]; } };
  const ready = (async () => {
    if (!ctx) return;
    try {
      if (opts.after) await opts.after;
      if (loadGate) await loadGate; // 曲（大きいファイル）は、最初の絵が出てから読む（2026-11-23 作者「公開サイトの読み込みを早くする方法」）
      await Promise.all(tracks.filter((t) => !t.lazy).map(loadTrack)); /* lazy（場面の曲）は、はじめて流す時に読む */
      tryStart();
    } catch (e) { error = /** @type {Error} */ (e).message; }
  })();

  return {
    ready,
    get state() { return ctx ? ctx.state : 'unavailable'; },
    get level() { return level; },
    /** 流すべき曲（want で決めたもの） */
    get wanted() { return current; },
    /** 人の操作の中で呼ぶ（音を有効にする）。何度呼んでもよい @param {string} why */
    unlock(why) {
      if (!ctx || ctx.state === 'closed' || hiddenPaused) return Promise.resolve(false);
      if (ctx.state === 'running') { tryStart(); ambStart(); return Promise.resolve(true); }
      const c = ctx;
      return c.resume().then(() => { if (!unlockedBy) unlockedBy = why; tryStart(); ambStart(); return c.state === 'running'; }, () => false);
    },
    /** 流すべき曲を決める（同じなら何もしない） @param {string|null} id */
    want(id) {
      if (id === current) return;
      current = id; resting = null;
      if (!id || (live && live.id !== id)) halt();
      if (id) dropScenes();
      const t = id ? /** @type {any} */ (tracks.find((x) => x.id === id)) : null;
      if (t?.lazy && !buffers[id] && !lazyLoads[id]) { /* 場面の曲は、はじめて流す時に読む（2026-12-05。始めの読み込みを重くしない）。曲が「なし」の間は、上げるまで待つ */
        lazyLoads[id] = ready.then(() => loadGate).then(() => loadTrack(t)).then(() => { if (current && current !== id) dropScenes(); tryStart(); }).then(undefined, (e) => { error = /** @type {Error} */ (e).message; });
      }
      tryStart();
    },
    /** 環境音：名前（'town'・'forest'。true は 'town'）で流す、'' か false で 1.5秒かけて消す。intro：4秒かけて大きくする（プロローグの最後の行）。同じなら何もしない
     * @param {string|boolean} kind @param {{ intro?: boolean }} [o] */
    ambience(kind, o = {}) {
      const k = kind === true ? 'town' : kind || '';
      if (k === ambWant) return;
      ambWant = k; ambIntro = !!o.intro;
      ambStop();
      if (!k) return;
      if (ambLevel === 'off') return; /* 環境音が「なし」（?mute=1 も）のあいだは読まない・鳴らさない */
      keepAmb(k); ambLoad(k).then(ambStart);
    },
    get ambienceOn() { return !!ambLive; },
    /** 流すと決めたか（読込中・音量なしでも true） */
    get ambienceWanted() { return !!ambWant; },
    /** 流すと決めた環境音の名前（'' なら無し） */
    get ambienceKind() { return ambWant; },
    /** タブを離れた（true）・戻った（false）。離れたら同じ位置で一時停止、戻ったら続きから @param {boolean} hidden */
    setHidden(hidden) {
      if (!ctx || ctx.state === 'closed') return;
      if (hidden) {
        if (ctx.state === 'running') { hiddenPaused = true; ctx.suspend().catch(() => {}); }
      } else if (hiddenPaused) {
        hiddenPaused = false;
        ctx.resume().then(tryStart, () => {}); // 許されなければ止まったまま。次の操作（unlock）で続きから
      }
    },
    /** 音量を変える（流れている曲にもすぐ効く） @param {string} id */
    setLevel(id) {
      if (!SOUND_LEVELS.some((l) => l.id === id)) return;
      level = id;
      if (ctx && master) master.gain.setValueAtTime(gainOf(id), ctx.currentTime);
      if (id !== 'off' && wakeLoad) { const w = wakeLoad; wakeLoad = null; w(); } /* 曲を読みはじめる（読めたら tryStart で流れる） */
    },
    /** シリアスな場面：on で曲と環境音を 1.8秒で消す、off で 2.5秒かけて戻す（曲は止めずに流れたまま。戻すと続きから聞こえる） @param {boolean} on */
    hush(on) {
      if (on === hushed) return; hushed = on;
      if (!ctx || !hushG) return;
      const now = ctx.currentTime, g = hushG.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(on ? 0 : 1, now + (on ? 1.8 : 2.5));
    },
    get hushed() { return hushed; },
    get ambLevel() { return ambLevel; },
    /** 環境音の音量を変える（曲とは別。「なし」で消し、上げたら流すべきなら流す） @param {string} id */
    setAmbLevel(id) {
      if (!SOUND_LEVELS.some((l) => l.id === id)) return;
      ambLevel = id;
      if (ctx && ambMaster) ambMaster.gain.setValueAtTime(SOUND_LEVELS.find((l) => l.id === id)?.gain ?? 0, ctx.currentTime);
      if (id === 'off') ambStop(); else if (ambWant && !ambLive) { keepAmb(ambWant); ambLoad(ambWant).then(ambStart); }
    },
    /** 確認口用（読むだけ） */
    snapshot() {
      const buf = live ? buffers[live.id] : null;
      const elapsed = live && ctx ? ctx.currentTime - live.startedAt : 0;
      const from = live?.src.loopStart || 0, span = (live?.src.loopEnd || buf?.duration || 1) - from, past = Math.max(0, elapsed - from); /* くり返す間 */
      return {
        state: ctx ? ctx.state : 'unavailable', contextRate: ctx ? ctx.sampleRate : 0, level, gain: master ? master.gain.value : 0, error, unlockedBy, hiddenPaused,
        want: current, playing: live ? live.id : null, resting: !!resting, starts,
        ambience: { wanted: ambWant, playing: ambLive ? ambLive.key : '', intro: ambIntro, level: ambLevel, loaded: Object.keys(ambBuf) },
        loop: live ? { loop: live.src.loop, loopStart: live.src.loopStart, loopEnd: live.src.loopEnd } : null,
        position: buf ? Math.round((elapsed < from ? elapsed : from + past % span) * 1000) / 1000 : 0,
        laps: buf ? Math.floor(past / span) : 0,
        loaded: Object.fromEntries(Object.entries(buffers).map(([k, b]) => [k, { sampleRate: b.sampleRate, length: b.length, channels: b.numberOfChannels, duration: b.duration, ...checks[k] }])),
      };
    },
  };
}
