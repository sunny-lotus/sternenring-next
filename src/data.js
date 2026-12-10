// @ts-check
// データと素材の読込。読む前にすべて検証し、1つでも問題があれば起動しない（壊れたマップで歩かせない）。
import { validateMap, validateLinks, validateLedger } from './core/map.js';
import { readStyle } from './render/paper-math.js';

/** @param {string} path */
async function getJson(path) {
  const pre = /** @type {any} */ (globalThis).SR_PRE?.take(path); // index.html が先に読みはじめていれば、それを使う
  if (pre) { try { return await pre; } catch { /* 先読みがしくじったら、下でもう一度読む */ } }
  // no-cache：毎回あたらしいかを確かめるが、変わっていなければ届いている物を使う（no-store だと毎回ぜんぶ取り直していた。2026-11-22 作者「まだ時間かかるなあ」）
  /* サーバーの一時的なしくじり（5xx・つながらない）は、少し待って2回まで読み直す（2026-12-01：公開の入れかえの途中に 503 が1つ返り、起動できなかった）。404 などはすぐ止める */
  for (let i = 0; ; i++) {
    let r = null;
    try { r = await fetch(path, { cache: 'no-cache' }); } catch (e) { if (i >= 2) throw Error(`${path} を読めません（つながらない）`); }
    if (r && r.ok) return r.json();
    if (r && (r.status < 500 || i >= 2)) throw Error(`${path} を読めません (${r.status})`);
    await new Promise((res) => setTimeout(res, 500 * (i + 1)));
  }
}

/** @param {string} path */
function loadImage(path) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(Error(`${path} を読めません`));
    im.src = path;
  });
}

/** @type {HTMLImageElement[]} */ const prefetched = [];
/**
 * マップの大きな絵（町の絵・奥の背景・内装の手ざわり）を、描画の準備より先に読みはじめる（待たない）。
 * 描画の側が同じアドレスで読むと、ブラウザに届いている物がすぐ使われる
 * @param {any} m
 */
function prefetchMapArt(m, day = false) {
  if (!m || typeof Image === 'undefined') return;
  const urls = new Set();
  const t = m.stage?.townArt; if (t) for (const f of [...Object.values(t.ground || {}), ...Object.values(t.boards || {}).flat()]) urls.add((t.base || '') + f);
  const tx = m.stage?.textures; if (tx) for (const [k, f] of Object.entries(tx)) if (k !== 'base' && typeof f === 'string' && /.(png|webp|jpg)$/.test(f)) urls.add((tx.base || '') + f);
  for (const l of m.stage?.layers || []) for (const it of l.items || []) for (const u of [day && it.imageDay ? it.imageDay : it.image]) if (u) urls.add(u);
  for (const u of urls) { const im = new Image(); im.src = /** @type {string} */ (u); prefetched.push(im); }
}

/** @param {{day?: boolean}} [opt] day：昼の設定なら昼の背景を先に読む */
export { getJson };
export async function loadGameData(opt = {}) {
  const [world, collision, ledger, styleRaw] = await Promise.all(['data/world.json', 'data/collision.json', 'data/assets.json', 'data/stage-style.json'].map(getJson));
  const { style, errors: styleErrors } = readStyle(styleRaw);
  const maps = Object.fromEntries(await Promise.all(world.maps.map(async (/** @type {string} */ id) => [id, await getJson(`data/maps/${id}.json`)])));
  // 名前のある町の人は、その人の固有の絵で（2026-11-29 50人のちび絵。tools/add-npc50-sprites.py）：台帳の cast に町の人の id と同じ id があれば、地図の借りた絵（mob01〜04）の代わりにそれを使う
  const artFirst = !!(opt.charaArt || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('chara') === 'art')); // 下の artMode と同じ（own を決めるために先に）
  const own = new Set((ledger.cast || []).filter((/** @type {any} */ c) => (c.npc50 || c.ownArt) && (!c.artOnly || artFirst)).map((/** @type {any} */ c) => c.id)); // artOnly：元の絵しか無い人（推理短編の店の三人）は、元の絵で遊ぶときだけ。ownArt：50人のほかに固有の絵がある人（第1章の男・西門の門番。tools/add-story-chibi.py）
  for (const m of Object.values(maps)) for (const n of [...(m.npcs || []), ...(m.walkers || []), ...(m.stage?.npcs || [])]) if (n && own.has(n.id) && n.sprite !== n.id) { n.borrowed = n.sprite; n.sprite = n.id; n.ownSprite = true; if (n.tone) { n.borrowedTone = n.tone; delete n.tone; } } // 借りた絵の色かえ（tone）は、固有の絵には使わない
  /** @type {Record<string, Record<string, number[]>>} */
  const regions = {};
  await Promise.all(ledger.assets.filter((/** @type {any} */ a) => a.regionsPath).map(async (/** @type {any} */ a) => { regions[a.id] = (await getJson(a.regionsPath)).layout; })); // 1つずつ待たずに並べて読む
  prefetchMapArt(maps[world.start?.map], !!opt.day); // 始まりのマップの絵は、ここで先に読みはじめる（キャラの絵と並べて）
  const errors = [
    ...validateLedger(ledger),
    ...Object.values(maps).flatMap((m) => validateMap(m, { collision, ledger, regions })),
    ...validateLinks(maps, collision),
    ...styleErrors,
  ];
  if (!maps[world.start.map]) errors.push(`開始マップ ${world.start.map} が無い`);
  if (errors.length) return { errors };
  /** @type {Record<string, HTMLImageElement>} */
  const images = {};
  // lazy の絵（50人のちび絵）は、始まりの地図にいる人の分だけ先に読み、ほかはあとから少しずつ（スマホの起動を重くしない）。読めるまでは借りた絵で描く（three-stage の actorMesh）
  const sm = maps[world.start?.map], startIds = new Set(sm ? [...(sm.npcs || []), ...(sm.walkers || []), ...(sm.stage?.npcs || [])].map((/** @type {any} */ n) => n.sprite) : []);
  const castOf = (/** @type {string} */ aid) => (ledger.cast || []).find((/** @type {any} */ c) => c.walk === aid || c.idle === aid || c.sit === aid);
  /* まだ仲間でない人（opt.later。第1章のフレア・セレナ・リヒト）の歩き・立ち・座りの絵も、あとから読む（2026-12-01 サニー「読み込みがいろいろ遅い」：元の絵は1人あたり約3MB。始まりの地図にいれば先に読む） */
  const laterPeople = new Set((opt.later || []).filter((/** @type {string} */ id) => !startIds.has(id)));
  const people = [...(ledger.party || []), ...(ledger.cast || [])]; /* フレアたちは台帳の cast にいる（仲間に入るまで） */
  const laterAssets = new Set(people.filter((/** @type {any} */ p) => laterPeople.has(p.id)).flatMap((/** @type {any} */ p) => [p.walk, p.idle, p.sit]).filter(Boolean));
  const isLater = (/** @type {any} */ a) => laterAssets.has(a.id) || (a.lazy && !startIds.has(castOf(a.id)?.id));
  const artMode = !!(opt.charaArt || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('chara') === 'art'));
  // ?chara=art（ふつうの設定も元の絵）：キャラを元の絵（水彩の歩きの元絵を、ドット絵と同じ並びにしたもの。tools/make-art-walk.py・make-art-npc50.py）で（2026-11-25 サニー「元の絵だったらどうなるか試したい」）。
  // 絵は大きさが artScale 倍なので、コマの大きさと足の位置も同じ倍にする（画面での背の高さは変わらない）。台帳に art があればそのパス（50人は軽い WebP）
  // スマホ（画面の短い辺が600より小さい）は、縦横6割の写し（phone-*.webp。tools/make-phone-cast.py）。元の大きさだと1枚12MB、1人で3枚あり、町に人が多いとメモリが足りなくなる（2026-12-08）。ナハトは元の絵のまま（黒くする処理 tonePixels が元の大きさに合わせてあるので、縮めてまだらになるのを避ける）
  const phone = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 600;
  const useArt = async (/** @type {any} */ a) => {
    const full = a.art || a.path.replace('/chibi-', '/art-');
    const im = ((phone || /\/mob0\d\//.test(full)) && !full.includes('/nacht/') && /\/art-\w+\.webp$/.test(full) && await loadImage(full.replace('/art-', '/phone-')).catch(() => null)) || await loadImage(full).catch(() => null); if (!im) return false;
    const k = im.height / (a.frame[1] * 4); a.artScale = k; a.frame = a.frame.map((/** @type {number} */ v) => v * k); a.anchor = a.anchor.map((/** @type {number} */ v) => v * k); if (a.seat) a.seat = a.seat.map((/** @type {number} */ v) => v * k); // 座り姿の座面も同じ倍（2026-11-25 座りも元の絵）
    /* 名前のない通行人 mob01〜04 は、パソコンでも6割の絵（名前のある町の人と同じ大きさ。元の絵は1枚400KB台で、はじめの読みこみが約1.5MB重かった。2026-12-10 重さ測り） */
    images[a.id] = im; return true;   // 絵は最後に入れる（入ったら、その大きさで描かれる）
  };
  const artable = (/** @type {any} */ a) => a.style === 'chibi' && /\/chibi-(walk|idle|sit)\.png$/.test(a.path || '');
  await Promise.all(ledger.assets.filter((/** @type {any} */ a) => a.path && /\.png$/.test(a.path) && !isLater(a)).map(async (/** @type {any} */ a) => { if (artMode && artable(a) && a.art && await useArt(a)) return; images[a.id] = await loadImage(a.path); }));
  if (artMode) await Promise.all(ledger.assets.filter((/** @type {any} */ a) => artable(a) && !a.art && !isLater(a)).map(useArt));
  // あとから読む分（50人のちび絵）：ひとりずつ、歩き・立ち・座りをそろえてから入れる。地図に入るときは、その地図の人を先に（ensureCast）
  /** @type {Record<string, Promise<void>>} */
  const castLoads = {};
  /** @type {Record<string, number>} 読めなかった回数（2026-11-29 ChatGPT キュー案5：一度通信がつまっただけで、ずっと借りた絵のままにならないように） */
  const castFails = {};
  const loadCast = (/** @type {string} */ cid) => castLoads[cid] || (castLoads[cid] = (async () => {
    const c = people.find((/** @type {any} */ x) => x.id === cid); if (!c) return;
    const as = [c.walk, c.idle, c.sit].map((/** @type {string} */ id) => ledger.assets.find((/** @type {any} */ a) => a.id === id)).filter((/** @type {any} */ a) => a && !images[a.id]);
    try { for (const a of as) { if (artMode && (a.art || artable(a)) && await useArt(a)) continue; images[a.id] = await loadImage(a.path); } }
    catch { // 読めなければ借りた絵のまま。少し待ってから、次にその人のいる地図（かとなり）に入ったとき読み直す。3回までで、毎コマ頼みなおしはしない（読めた分の絵はそのまま。元の絵／ドット絵の選びも変えない）
      const n = castFails[cid] = (castFails[cid] || 0) + 1;
      if (n < 3) setTimeout(() => { delete castLoads[cid]; }, 3000 * n);
    }
  })());
  /** その地図の人の絵を読み終えるまで待つ（遅くても waitMs まで） @param {any} m @param {number} [waitMs] */
  const castIn = (/** @type {any} */ m) => [...new Set([...(m?.npcs || []), ...(m?.walkers || []), ...(m?.stage?.npcs || [])].filter((/** @type {any} */ n) => n?.ownSprite || laterPeople.has(n?.sprite)).map((/** @type {any} */ n) => n.sprite))];
  // となりの地図（出入口の行き先）の人の絵を、あとから少しずつ読んでおく（2026-11-29：前は50人ぶん全部＝12MBほどを読んでいた。スマホの通信を少なく）
  const prefetchNear = (/** @type {any} */ m) => setTimeout(async () => { for (const ex of m?.exits || []) for (const id of castIn(maps[ex.to?.map])) await loadCast(id); }, 1200);
  const ensureCast = (/** @type {any} */ m, waitMs = 1500) => {
    prefetchNear(m);
    const ids = castIn(m);
    if (!ids.length) return Promise.resolve();
    /* まだ仲間でない人には借りる絵が無いので、読み終えるまで待つ（50人は waitMs まで） */
    const must = ids.filter((id) => laterPeople.has(id));
    return Promise.all([Promise.all(must.map(loadCast)), Promise.race([Promise.all(ids.map(loadCast)), new Promise((r) => setTimeout(r, waitMs))])]);
  };
  /** 仲間に入った人の絵を読み終えるまで待つ（隊列に並べる前に） @param {string[]} ids */
  const ensurePeople = (ids) => {
    const ready = (/** @type {string} */ id) => { const p = people.find((/** @type {any} */ x) => x.id === id); return !p || !!(images[p.walk] && images[p.idle]); };
    const need = ids.filter((id) => laterPeople.has(id) && !ready(id));
    return need.length ? Promise.all(need.map(loadCast)) : null;
  };
  return { errors, world, collision, ledger, maps, regions, images, style, ensureCast, ensurePeople };
}
