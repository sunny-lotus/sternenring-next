// 紙の舞台（three.js 版）。2026-11-22 作者の決定「NEXTの見た目は、試作に合わせる」（reports/作者との決定事項.md 14:35）。
// 見た目の基準：STERNENRING_Codex/試作_飛び出す絵本（町・フィールド）、試作_ブックヌック（建物の中）。
// - 外（kind が interior 以外）：床は本の見開き（羊皮紙のページ・革の表紙・ページの束）。建物・家具は、ページから起き上がる紙の板
// - 中（kind: interior）：ブックヌック。手前が開いた箱の内側（床板・壁・天井）に、家具の板と灯り。手前に木の額縁
// - 灯りと影（板の影がページに落ちる）、ゆっくりただよう六角形の光の玉（オーブ）
// - 開始演出 fx.intro（book-intro.js）：本がひらく → 板が時間差で起き上がる（少し行きすぎて戻る） → 主人公へ寄る
// 描画の共通の口は paper-stage.js と同じ（load / draw / resize / dispose / debug）。core の view を読むだけで状態を書きかえない。
// 板の絵はコードで描いた仮のもの（placeholder）。正式な絵（美術・演出室の元絵 → ドット絵）が届いたら差しかえる。
// キャラは左右反転しない（負の拡大・UV の反転を使わない）。「本の世界」は見た目だけで、物語・設定には関係させない。
import { glanceDir } from '../core/glance.js';
import { tablePairs, tableTalk } from '../core/table-talk.js';
import { FLOCK_MIN, flockAt, flockStart, flockStep } from '../core/flock.js';
import { beeAt } from '../core/beeline.js';
import { HIVE_MOUTH, hiveArt } from './hive-art.js';
import { swingStep } from '../core/pendulum.js';
import { EASEL_PIN, EASEL_TOP, easelArt, sketchArt } from './easel-art.js';
import { sheepAt } from '../core/sheep.js';
import { SHEEP_GROUND, SHEEP_H, SHEEP_W, drawSheep } from './sheep-art.js';
import { HAY_TOP, hayArt } from './hay-art.js';
import { dragonArt, ladyArt, peckerArt, softCritter, wingWash } from './small-life-art.js';
import { pinwheelArt } from './pinwheel-art.js';
import { BOAT_H, BOAT_LINE, BOAT_W, boatArt, glitterArt, ripplesArt } from './river-art.js';
import { LOG_PERCH, STUMP_PERCH, logArt } from './log-art.js';
import { swingArt } from './swing-art.js';
import { SCARECROW_PERCH, scarecrowArt } from './scarecrow-art.js';
import { ruinFallen, ruinPillar } from './ruin-art.js';
import { pondArt } from './pond-art.js';
import { createGuard } from '../core/guard.js';
import { flattenBoxes } from './flatten-box.js';
import { mergeStill } from './merge-still.js';
import { createPaintedRoom } from './painted-room.js';
import { HOME_ART_SIZE, homeWallArt } from './wall-art.js';
import { paveAge } from './pave-art.js';
import { ivyPlaces, rampartAge, towerIvyPlaces } from './rampart-art.js';
import { ENTRY_SIZE, entryArt } from './entry-art.js';
import { homeCatArt } from './cat-art.js';
import { DEER_AT, deerStart, deerStep } from '../core/deer.js';
import { DEER_W, DEER_H, GROUND as DEER_GROUND, drawDeer } from './deer-art.js';
import * as THREE from '../vendor/three/three.module.js';
import { DEFAULT_STYLE, placeBoard } from './paper-math.js';
import { riseDelayFn, riseK, orbPositions, INTRO_TIMING } from './book-intro.js';
/** 書斎の奥の本物らしい背景の絵（assets/book/study_backdrop.webp）。美術・演出室から届いたら true にする（無いうちは読みに行かない） */
const STUDY_BACKDROP = true;
/** 奥の背景の絵をぼかすか（2026-11-24 作者「ぼかしなしで一回作ってみて」→ いまは false） */
const EXPOSURE = 1.2; /* ふだんの明るさ（門の前後だけ少し変わる） */
const STUDY_BLUR = false; // 2026-11-24 作者「ぼかさないほうがいい」でくっきりに戻した（その前：作者「空気との境界線がくっきりしすぎている」→奥がくっきりだとランプが切り抜きに見えるので、少しだけぼかす（前の1/6より弱い1/3）
const RS = INTRO_TIMING.riseStart; // 板が起き上がりはじめる時刻（開始演出の時間割を、ページめくりなどでも借りる）
import { sheetFrame } from './sprites.js';
import { mapQuery } from '../core/map.js';
import { talkAside } from '../core/talk-aside.js';
import { nodAt, droopAt, gaspAt } from '../core/talk-gesture.js';
import { CURIO_AFTER, nearestSpot, pointsGoal, fidget, LOOK_AHEAD, glide, openness } from '../core/idle-life.js';

/** キャラの見た目（仮）：戦闘試作のドット絵（服がなびく8コマ、横一列）。デフォルメの歩きのドット絵が届くまで */
const FLUTTER = { nacht: 'assets/characters/nacht/flutter.png', volt: 'assets/characters/volt/flutter.png' };
const FLUTTER_FRAMES = 8, FLUTTER_FPS = 7, ACTOR_SIZE = 2.5; // キャラの板の大きさ（マス）
const PAINT_ZOOM = 0.58; // 1枚絵の部屋：絵の高さのどれだけを画面に映すか
const CHIBI_H = 2.4; // デフォルメの歩きのドット絵の高さ（マス）
const DOT = CHIBI_H / 98; // キャラの1ドットの大きさ（マス）。位置をこの刻みにそろえる
const snapDot = (v) => Math.round(v / DOT) * DOT;

function rnd(seed) { let x = seed >>> 0 || 1; const f = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; f.st = () => x; f.set = (/** @type {number} */ v) => { x = v; }; return f; } // st・set：noise() が乱数の計算をじかに回すため（重さの点検11・2026-12-09）
function noise(g, w, h, R, a) { const im = g.getImageData(0, 0, w, h), d = im.data; if (R.st) { let x = R.st(); for (let i = 0; i < d.length; i += 4) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const v = (x / 4294967296 - 0.5) * a; d[i] += v; d[i + 1] += v; d[i + 2] += v; } R.set(x); } else for (let i = 0; i < d.length; i += 4) { const v = (R() - 0.5) * a; d[i] += v; d[i + 1] += v; d[i + 2] += v; } g.putImageData(im, 0, 0); } // rnd() の乱数なら、呼び出しをやめて同じ計算をじかに回す（同じ絵のまま約半分の時間。重さの点検11）
/**
 * 大きい紙のざらつき（2026-12-10 重さの点検13）：noise() は絵の全部の画素を読み出して書きもどすので、見開きのページ1枚で約32msかかっていた。
 * 同じ大きさの明るさのゆらぎを 512 四方のタイル2枚（足す分・引く分）に一度だけ作り、敷きつめて重ねる（lighter＝足す、difference＝明るい紙からは引くのと同じ）。
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {number} a
 */
const NOISE_TILES = new Map();
function noiseTiled(g, w, h, a) {
  let t = NOISE_TILES.get(a);
  if (!t) {
    const N = 512, R = rnd(29), up = new ImageData(N, N), dn = new ImageData(N, N);
    for (let i = 0; i < up.data.length; i += 4) { const v = (R() - 0.5) * a, q = v > 0 ? up.data : dn.data, m = Math.round(Math.abs(v)); q[i] = q[i + 1] = q[i + 2] = m; up.data[i + 3] = dn.data[i + 3] = 255; }
    const mk = (/** @type {ImageData} */ im) => canvas(N, N, (k) => k.putImageData(im, 0, 0));
    t = { up: mk(up), dn: mk(dn) }; NOISE_TILES.set(a, t);
  }
  g.save();
  for (const [c, op] of /** @type {const} */ ([[t.up, 'lighter'], [t.dn, 'difference']])) { g.globalCompositeOperation = op; g.fillStyle = /** @type {CanvasPattern} */ (g.createPattern(c, 'repeat')); g.fillRect(0, 0, w, h); }
  g.restore();
}
function canvas(w, h, draw, opts = undefined) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); draw(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d', opts)), c.width, c.height); return c; }
/**
 * ぼかした絵を描く。iPhone の Safari はキャンバスの filter が使えず、石畳と芝生の境目や森の小道のふちが、くっきりした線になっていた（2026-12-08）。
 * 使えない端末では、半分ずつ小さくしてから半分ずつ戻す（px：ぼかしの強さ。filter の blur と同じくらいに見える） @param {number} px @param {(g:any,w:number,h:number)=>void} draw
 */
function softCanvas(w, h, px, draw) {
  if ('filter' in CanvasRenderingContext2D.prototype) return canvas(w, h, (g, W, H) => { const src = canvas(W, H, draw);
    if (px >= 4 && W * H > 200000) { const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2), half = canvas(hw, hh, (q) => { q.filter = `blur(${px / 2}px)`; q.drawImage(src, 0, 0, hw, hh); }); g.drawImage(half, 0, 0, W, H); half.width = half.height = 0; } // 大きくて強いぼかしは、半分の大きさでぼかしてから広げる（同じ見た目で、ぼかす画素が1/4。779-408 重さの回）
    else { g.filter = `blur(${px}px)`; g.drawImage(src, 0, 0); } src.width = src.height = 0; });
  const steps = []; let c = canvas(w, h, draw); const W = c.width, H = c.height;
  for (let k = 2; k <= Math.max(2, px * 1.5); k *= 2) { const b = c; steps.push([b.width, b.height]); c = canvas(Math.ceil(W / k), Math.ceil(H / k), (g, cw, ch) => g.drawImage(b, 0, 0, cw, ch)); b.width = b.height = 0; }
  for (const [cw, ch] of steps.reverse()) { const b = c; c = canvas(cw, ch, (g) => g.drawImage(b, 0, 0, cw, ch)); b.width = b.height = 0; }
  return c;
}
/**
 * 角の丸い箱（2026-11-23 作者「立体を描くときかくかくしすぎる」「いつも角は丸く表現するようなことできるの？」→「角を丸くする」）。
 * BoxGeometry と同じ面の順（+x,-x,+y,-y,+z,-z）と絵の張り方のまま、角と辺だけを半径 r で丸める。
 * 各軸の点を「はしの r の帯に K 本・まんなかに1本」に並べ、内側の箱（半分の大きさ − r）からはみ出した分を、その向きに長さ r の丸みへ置きなおす。
 * r は一番短い辺の 0.45 倍まで（うすい板でも形がこわれない）。同じ大きさの箱は形を使い回す
 */
const ROUND_R = 0.06, ROUND_K = 2, WOBBLE = 0.018; // WOBBLE：手描きのうねりの大きさ（マス）
/** 建物の中の木にかける色（掛け算）。赤みをおさえ、くすんだ自然な茶色に（2026-11-23 作者の内装の方針「赤みと艶を抑えた自然な茶色」） */
const WOOD_TINT = 0xcdbfb0, WOOD_ROUGH = 0.95;
const roundCache = new Map();
function roundBox(w, h, d, r = ROUND_R) {
  r = Math.min(r, Math.min(w, h, d) * 0.45);
  const key = [w, h, d, r].map((v) => v.toFixed(4)).join(',');
  const hit = roundCache.get(key); if (hit) return hit;
  if (r < 1e-3) { const b = new THREE.BoxGeometry(w, h, d); roundCache.set(key, b); return b; }
  const K = ROUND_K, half = [w / 2, h / 2, d / 2];
  // まんなかの分け方は長さに合わせる（手描きのうねりを長い辺にも出すため。0.4マスに1本、最大24）
  const flat = Math.max(w, h, d) > 3; /* うねらせない長い箱（下の amp と同じ決まり） */ const Mid = half.map((hh) => flat ? 1 : Math.max(1, Math.min(24, Math.round((hh * 2 - 2 * r) / 0.4)))), Sn = Mid.map((m) => 2 * K + m); // うねらない箱は、まんなかを分けても形が変わらない。本の表紙とページの山（外の地図で4つ）が1つ約4,300三角だった（2026-12-11 重さの点検20回め：28×5×28 → 5×5×5）
  const g = new THREE.BoxGeometry(2, 2, 2, Sn[0], Sn[1], Sn[2]);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const remap = (c, a) => { // c は -1〜1（Sn[a] 等分の格子）→ はしの帯に寄せた座標
    const hh = half[a], S = Sn[a], j = Math.round((c + 1) / 2 * S);
    if (j <= K) return -hh + r * (j / K);
    if (j >= S - K) return hh - r + r * ((j - (S - K)) / K);
    return -hh + r + (hh * 2 - 2 * r) * ((j - K) / (S - 2 * K));
  };
  // 手描きのうねり（2026-11-23 作者「丸みと直線だけでなく、ほんの少しだけ、手書きのようにうねうね」）：面の向きに、ゆっくり変わる小さなずれ。
  // 同じ点はどの面から見ても同じずれ（位置だけで決める）なので、角で割れない。大きさは短い辺に合わせて小さく
  // 長い箱（額縁・棚板・壁ぎわの板など、ほかの面とぴったり接する物）はうねらせない：うねりで床や壁とくいちがい、くり返す黒い形が出た（2026-11-23 作者「これはなんだ」）
  const amp = flat ? 0 : Math.min(WOBBLE, Math.min(w, h, d) * 0.06), ph = (w * 3.1 + h * 1.7 + d * 2.3) % 6.283;
  const wob = (x, y, z) => amp * (Math.sin(x * 2.1 + z * 1.3 + ph) * 0.6 + Math.sin(y * 2.7 - x * 1.1 + ph * 2) * 0.4);
  const v = new THREE.Vector3(), inner = new THREE.Vector3(), dv = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const old = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    { // 絵の張り方：点を寄せたぶん、面の上の位置の割合で uv を置きなおす（そのままだと面のまんなかの絵が引き伸ばされる）
      const f0 = old.map((c) => (c + 1) / 2), f1 = old.map((c, a2) => (remap(c, a2) + half[a2]) / (2 * half[a2]));
      const ax = Math.abs(nor.getX(i)) > 0.5 ? [2, 1] : Math.abs(nor.getY(i)) > 0.5 ? [0, 2] : [0, 1]; // 面の上の2つの軸
      const u0 = uv.getX(i), v0 = uv.getY(i), fit = (val, a2) => (Math.abs(val - f0[a2]) < 1e-4 ? f1[a2] : 1 - f1[a2]);
      uv.setXY(i, fit(u0, ax[0]), fit(v0, ax[1]));
    }
    v.set(remap(old[0], 0), remap(old[1], 1), remap(old[2], 2));
    // 下の面（床に接する所）は丸めない：脚や台の足もとが丸いと、床から浮いて見えた（2026-11-23 作者「机やいすの床に接する部分も丸くなってしまっている」）
    inner.set(Math.max(-half[0] + r, Math.min(half[0] - r, v.x)), Math.max(-half[1], Math.min(half[1] - r, v.y)), Math.max(-half[2] + r, Math.min(half[2] - r, v.z)));
    dv.subVectors(v, inner);
    if (dv.lengthSq() > 1e-12) { dv.normalize(); const k = r + wob(v.x, v.y, v.z); v.copy(inner).addScaledVector(dv, k); nor.setXYZ(i, dv.x, dv.y, dv.z); }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true; nor.needsUpdate = true; uv.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  roundCache.set(key, g); return g;
}
function texOf(c, nearest = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } else t.anisotropy = 8; return t; }
/** たき火の石の輪：森の岩の絵を小さくならべる。front＝手前の列だけ、そうでなければ奥の列と灰 @param {any} g @param {number} W @param {number} H @param {boolean} front */
function campStones(g, W, H, front) {
  const im = TOWN_IMG?.['rock.webp'], r = W * 0.5, cy = H * 0.68, ry = H * 0.24, n = 13;
  if (!front) { const a = g.createRadialGradient(0, 0, 0, 0, 0, 1); a.addColorStop(0, 'rgba(38,30,30,.95)'); a.addColorStop(0.7, 'rgba(62,52,48,.8)'); a.addColorStop(1, 'rgba(70,60,50,0)'); g.save(); g.translate(r, cy); g.scale(r * 0.92, ry * 1.1); g.fillStyle = a; g.fillRect(-1, -1, 2, 2); g.restore(); }
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2 + 0.2; if (Math.sin(t) > 0 !== front) continue;
    const sw = W * (0.17 + 0.045 * Math.sin(i * 5.1)), sh = sw * 0.62, x = r + Math.cos(t) * r * 0.86 - sw / 2, y = cy + Math.sin(t) * ry + (front ? sh * 0.25 : 0) - sh / 2;
    if (im) g.drawImage(im, x, Math.min(y, H - sh), sw, sh); else { g.fillStyle = '#7a7c80'; g.beginPath(); g.ellipse(x + sw / 2, y + sh / 2, sw / 2, sh / 2, 0, 0, 7); g.fill(); } }
}
const PX = 48; // 板の絵の細かさ（1マスあたりのピクセル）
// 内装をドット絵の手ざわりにする（2026-11-22 作者「試しに、銀鹿亭の内装を全部ドットにしてからテクスチャを張れる？」）。?pixelroom=1 のときだけ（見比べ用）
// キャラ（96ドットで2.4マス）と同じ細かさ＝1マスに約40ドットへ縮め、色の段を減らしてから、補間なしで張る
const PIX_DOT = 40, PIX_LEVELS = 9;
// マスの高さ（map.heights）。1段＝HU マス。吹き抜けの2階の通路と階段（2026-11-22）
const HU = 0.7;
const heightOf = (map, x, y) => { const row = map?.heights?.[y]; const c = row ? [...row][x] : undefined; return c === undefined ? 0 : Number(c) || 0; };
/** 歩いている途中の高さ（となりのマスとの間をなめらかに） */
function heightLerp(map, x, y) { if (!map?.heights) return 0; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const own = heightOf(map, Math.round(x), Math.round(y)), h = (/** @type {number} */ a, /** @type {number} */ b) => { const v = heightOf(map, a, b); return Math.abs(v - own) > 1 ? own : v; }; /* 歩いて行けない段差（がけ・壁）とはまぜない。ふちに寄って立つ仲間が、床にしずんでいた */ return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy; }
let PIXROOM = false;
/**
 * 奥へ・手前へ移る演出の見せ方（2026-11-23 作者「ほかにないかな」→「1・3・4どれか」：見くらべるため、開発者の窓で切りかえる）
 * riffle＝ページを何枚も続けてめくる（奥へは右から左へ、戻りは左から右へ。2026-11-23 作者「奥の場合は何枚かめくるのは？」「もっとめくる」）／curtain＝書き割りの幕が上がる・下りる／map＝見開きの地図を上から見て、光の点が奥（手前）のページへ渡る／layers＝紙の層がすべって入れかわる／light＝白い光（はじめの試し）
 */
let DEEP = 'riffle';
/** 建物に入るときの見せ方（2026-11-23 作者「銀鹿亭に入るときの演出を、いまは絵につっこんでいるかんじがするだけ」→ 4つの案を「全部試したい」。開発者の窓で切りかえる）
 *  zoom＝いまの（扉へ寄って暗く）／doll＝人形の家のように正面が開いて光の中へ／fold＝飛び出す絵本の家がたたまれ、戸口の光へ／light＝扉の向こうの光が広がる／shelf＝本から書斎の本棚へ寄る */
let NOOKIN = 'blur';
/** ぼかして入るとき、主人公たちが戸口の奥へ歩くマス数（中に着いたときの立ち位置が、入口から1マス奥＝外では戸口から2マス奥にそろう） */
const WALK_IN = 3;
/** ぼかして出るとき：中では手前へ歩くマス数、外では戸口の奥から出てくるマス数（2026-11-23 作者「出るところも演出を」） */
const WALK_OUT = 2, EMERGE = 1.6;
/** ぼかして入るとき、仲間が横へよける幅（マス） */
const ASIDE = 0.8;
const FURN_HIDE_H = 1.6; // 部屋の中で、これより背の高い家具が主人公の手前に来たら薄くする（マス）
const LAMP_HEAT = 0.9; // 2階の人が吊りランプと壁の灯りから受けてよい光の量（これより強い分は、おさえる）
/** 入る瞬間に広げる画角（度） */
const FOV_BURST = 120;
/** 切りかわりの前後に重ねる、中の色の濃さ（0〜1） */
const VEIL = 0.7; // blur＝キャラはそのまま、まわりがぼけて中へ（2026-11-23 作者の案）。 // walk＝入口をくぐる（2026-11-23 作者「家をくぐったら、中、キャラはそのまま」）
export const RIFFLE = Object.freeze({ n: 6, gap: 0.07, dur: 0.3 }); // 6枚。12枚・何枚もめくる録音の音も試したが、2026-11-23 作者が「もっとめくる」のときの形（6枚・1枚ごとにページをめくる音）に戻した // めくる枚数、1枚ごとの始まりのずれと、1枚がめくれる長さ（着く演出の割合）
function pixCanvas(c, tilesW, tilesH, shade = false) {
  const w = Math.max(4, Math.round(tilesW * PIX_DOT)), h = Math.max(4, Math.round(tilesH * PIX_DOT));
  return canvas(w, h, (g) => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), d = im.data, q = 255 / (PIX_LEVELS - 1);
    if (shade) { // コントラストと影（2026-11-22 作者「ドットはもっとコントラストや影をつけて」）：明るさだけを変えて色味は残す
      const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; let sum = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = (x + dx + w) % w, yy = (y + dy + h) % h; sum += L[yy * w + xx]; n++; }
        const l = L[i], avg = sum / n;
        let nl = 255 * Math.pow(l / 255, 1.35);            // 中間の明るさを下げる（影を深く）
        nl = (nl - 118) * 1.3 + 118;                         // コントラスト
        if (avg - l > 10) nl -= (avg - l) * 1.2;             // まわりより暗い所（すき間・目地・木目の線）をもう一段暗く
        const k = l > 1 ? Math.max(0, nl) / l : 0;
        for (let c2 = 0; c2 < 3; c2++) d[i * 4 + c2] = Math.max(0, Math.min(255, d[i * 4 + c2] * k));
      }
    }
    for (let i = 0; i < d.length; i += 4) { for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] / q) * q; d[i + 3] = d[i + 3] < 128 ? 0 : 255; }
    g.putImageData(im, 0, 0); });
}
/** ドット絵の手ざわり（近くはドットがくっきり、遠くはなめらかに縮める） */
function pixTex(c, tilesW, tilesH = tilesW) { const t = texOf(pixCanvas(c, tilesW, tilesH)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }

// ---- 板の絵（仮）。試作と同じ描き方：単色の形＋紙のざらつき ----
function houseArt(w, h, wall, roof, seed, opts = {}) {
  return canvas(w * PX, h * PX, (g, W, H) => {
    const R = rnd(seed), roofH = H * 0.36;
    g.fillStyle = roof; g.beginPath(); g.moveTo(W * 0.03, roofH); g.lineTo(W / 2, H * 0.04); g.lineTo(W * 0.97, roofH); g.fill();
    g.fillStyle = wall; g.fillRect(W * 0.08, roofH - 4, W * 0.84, H - roofH + 4);
    const cols = Math.max(2, Math.round(w / 1.6)), rows = Math.max(1, Math.round((h - 2) / 1.4));
    const ww = W * 0.84 / cols * 0.42, wh = (H - roofH) / (rows + 1) * 0.5;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = W * 0.08 + (c + 0.5) * W * 0.84 / cols - ww / 2, y = roofH + (r + 0.4) * (H - roofH) / (rows + 1);
      if (opts.door && r === rows - 1 && c === Math.floor(cols / 2)) continue;
      g.fillStyle = '#ffd77a'; g.fillRect(x, y, ww, wh); g.fillStyle = '#3a2412'; g.fillRect(x + ww / 2 - 2, y, 4, wh); g.fillRect(x, y + wh / 2 - 2, ww, 4);
    }
    g.fillStyle = '#3a2412'; const dw = Math.min(W * 0.18, 70); g.fillRect(W / 2 - dw / 2, H - H * 0.24, dw, H * 0.24);
    if (opts.sign) { // 吊り看板（模様だけ。文字は入れない）
      g.fillStyle = '#2a1a10'; g.fillRect(W * 0.62, roofH + 8, W * 0.2, 5);
      g.fillStyle = '#1f4a46'; g.fillRect(W * 0.66, roofH + 14, W * 0.14, H * 0.1); g.strokeStyle = '#d9b25e'; g.lineWidth = 3; g.strokeRect(W * 0.66 + 4, roofH + 18, W * 0.14 - 8, H * 0.1 - 8);
    }
    noise(g, W, H, R, 20);
    g.strokeStyle = 'rgba(40,24,10,.6)'; g.lineWidth = 3; g.strokeRect(W * 0.08, roofH - 4, W * 0.84, H - roofH + 4);
  });
}
/** 町家（景観案）：石の一階・漆喰と木組みの上の階・鎧戸の窓・出窓の花鉢・三角屋根。floors＝階の数。inn＝宿（一階の食堂の大きな窓と入口の段） */
function townHouseArt(w, h, wall, roof, seed, floors, inn = false) {
  return canvas(w * PX, h * PX, (g, W, H) => {
    const R = rnd(seed), roofH = H * (0.26 + R() * 0.06), peak = H * (0.02 + R() * 0.05), fH = (H - roofH) / floors;
    g.fillStyle = roof; g.beginPath(); g.moveTo(0, roofH); g.lineTo(W / 2, peak); g.lineTo(W, roofH); g.fill();
    g.fillStyle = 'rgba(255,220,180,.18)'; for (let k = 0; k < 4; k++) g.fillRect(W * (0.2 + R() * 0.5), roofH * (0.4 + R() * 0.5), W * 0.08, 6); // 直した瓦（色が新しい）
    g.fillStyle = '#3a2a22'; g.fillRect(W * (0.68 + R() * 0.12), peak + roofH * 0.15, W * 0.07, roofH * 0.5); // 煙突
    for (let f = 0; f < floors; f++) { // 上の階：漆喰と木組み、一階：石
      const y0 = roofH + f * fH, ground = f === floors - 1;
      g.fillStyle = ground ? '#8e8a82' : wall; g.fillRect(W * 0.04, y0, W * 0.92, fH);
      if (ground) { g.strokeStyle = 'rgba(40,36,30,.35)'; g.lineWidth = 2; for (let y = y0; y < y0 + fH; y += 14) { g.beginPath(); g.moveTo(W * 0.04, y); g.lineTo(W * 0.96, y); g.stroke(); } g.fillStyle = 'rgba(60,44,30,.28)'; g.fillRect(W * 0.04, H - fH * 0.25, W * 0.92, fH * 0.25); }
      else { g.fillStyle = '#4a2e1e'; g.fillRect(W * 0.04, y0, W * 0.92, 6); for (let x = 0; x <= 4; x++) g.fillRect(W * 0.04 + x * W * 0.92 / 4 - 3, y0, 6, fH); g.lineWidth = 5; g.strokeStyle = '#4a2e1e'; g.beginPath(); g.moveTo(W * 0.04, y0 + fH); g.lineTo(W * 0.27, y0); g.moveTo(W * 0.96, y0 + fH); g.lineTo(W * 0.73, y0); g.stroke(); }
      const n = Math.max(2, Math.round(w / 2)), ww = W * 0.92 / n * 0.36, wh = fH * 0.5;
      for (let c = 0; c < n; c++) {
        const x = W * 0.04 + (c + 0.5) * W * 0.92 / n - ww / 2, y = y0 + fH * 0.22;
        if (ground && c === Math.floor(n / 2)) continue; // 入口
        if (ground && inn) { g.fillStyle = '#ffc870'; g.fillRect(x - ww * 0.3, y, ww * 1.6, wh * 1.1); g.fillStyle = '#3a2412'; g.fillRect(x + ww * 0.5 - 2, y, 4, wh * 1.1); continue; } // 食堂の大きな窓
        g.fillStyle = '#ffd77a'; g.fillRect(x, y, ww, wh); g.fillStyle = '#3a2412'; g.fillRect(x + ww / 2 - 2, y, 4, wh); g.fillRect(x, y + wh / 2 - 2, ww, 4);
        g.fillStyle = '#5a3a22'; g.fillRect(x - ww * 0.42, y, ww * 0.38, wh); g.fillRect(x + ww * 1.04, y, ww * 0.38, wh); // 鎧戸
        if (!ground && R() < 0.5) { g.fillStyle = '#7a5636'; g.fillRect(x - 4, y + wh, ww + 8, 8); g.fillStyle = R() < 0.5 ? '#d27a8a' : '#e8c860'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + ww * (0.1 + k * 0.27), y + wh - 2, 5, 0, 7); g.fill(); } } // 花鉢
      }
      if (ground) { const dw = Math.min(W * 0.2, 80); g.fillStyle = '#3a2412'; g.fillRect(W / 2 - dw / 2, H - fH * 0.78, dw, fH * 0.78); g.fillStyle = '#6a4a2a'; g.fillRect(W / 2 - dw / 2 + 5, H - fH * 0.74, dw - 10, fH * 0.74);
        if (inn) { g.fillStyle = '#9a948a'; g.fillRect(W / 2 - dw * 0.75, H - 10, dw * 1.5, 10); } } // 入口の段
    }
    noise(g, W, H, R, 18);
    g.strokeStyle = 'rgba(40,24,10,.6)'; g.lineWidth = 3; g.strokeRect(W * 0.04, roofH, W * 0.92, H - roofH);
  });
}
/** 店の布の庇：上に張り出す布（ふちは波形）と細い支柱。下は透明（下をくぐって歩ける） */
function awningArt(w, h, c1, c2) {
  return canvas(w * PX, h * PX, (g, W, H) => {
    g.fillStyle = '#4a3020'; g.fillRect(W * 0.04, H * 0.2, 6, H * 0.8); g.fillRect(W * 0.96 - 6, H * 0.2, 6, H * 0.8);
    const n = Math.max(4, Math.round(w * 2)), sw = W / n;
    for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? c2 : c1; g.beginPath(); g.moveTo(k * sw, 0); g.lineTo((k + 1) * sw, 0); g.lineTo((k + 1) * sw, H * 0.24); g.quadraticCurveTo((k + 0.5) * sw, H * 0.34, k * sw, H * 0.24); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, 6); noise(g, W, H, rnd(w * 7 + c1.length), 14);
  });
}
/** 吊り看板：壁から張り出す鉄の腕木に吊るした木の板。文字は入れず、絵（鹿・パン・靴・杯）だけ。板の上のほうにだけ描き、下は透明 */
function signArt(w, h, kind, big = false) {
  return canvas(w * PX, h * PX, (g, W, H) => {
    const bw = W * (big ? 0.9 : 0.78), bh = Math.min(H * 0.24, bw * 0.75), x0 = (W - bw) / 2, y0 = H * 0.06 + 12;
    g.fillStyle = '#1c1c22'; g.fillRect(0, H * 0.04, W, 7); g.fillRect(x0 + bw * 0.2, H * 0.04, 3, y0 - H * 0.04); g.fillRect(x0 + bw * 0.8 - 3, H * 0.04, 3, y0 - H * 0.04);
    g.fillStyle = big ? '#2a3a4a' : '#7a5636'; g.fillRect(x0, y0, bw, bh); g.strokeStyle = big ? '#c8ccd4' : '#3a2412'; g.lineWidth = 4; g.strokeRect(x0 + 3, y0 + 3, bw - 6, bh - 6);
    const cx = W / 2, cy = y0 + bh / 2, s = bh * 0.36;
    g.fillStyle = big ? '#dfe4ec' : '#f0e2c0'; g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(3, s * 0.12); g.lineCap = 'round';
    if (kind === 'deer') { // 銀色の鹿（横向きのかげ絵）
      g.beginPath(); g.ellipse(cx, cy + s * 0.25, s * 0.7, s * 0.32, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(cx + s * 0.45, cy + s * 0.05); g.lineTo(cx + s * 0.72, cy - s * 0.55); g.lineTo(cx + s * 0.92, cy - s * 0.5); g.lineTo(cx + s * 0.7, cy + s * 0.1); g.fill();
      for (const lx of [-0.5, -0.25, 0.3, 0.5]) g.fillRect(cx + s * lx, cy + s * 0.4, s * 0.1, s * 0.55);
      g.beginPath(); g.moveTo(cx + s * 0.75, cy - s * 0.55); g.lineTo(cx + s * 0.6, cy - s * 1.0); g.moveTo(cx + s * 0.66, cy - s * 0.8); g.lineTo(cx + s * 0.45, cy - s * 0.95); g.moveTo(cx + s * 0.8, cy - s * 0.58); g.lineTo(cx + s * 1.0, cy - s * 1.0); g.stroke();
    } else if (kind === 'bread') { g.beginPath(); g.ellipse(cx, cy, s * 0.9, s * 0.5, 0, 0, 7); g.fill(); g.strokeStyle = '#7a5636'; for (const k of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(cx + s * (k - 0.15), cy - s * 0.25); g.lineTo(cx + s * (k + 0.15), cy + s * 0.2); g.stroke(); } }
    else if (kind === 'shoe') { g.beginPath(); g.moveTo(cx - s * 0.5, cy - s * 0.7); g.lineTo(cx - s * 0.1, cy - s * 0.7); g.lineTo(cx, cy); g.lineTo(cx + s * 0.8, cy + s * 0.2); g.lineTo(cx + s * 0.8, cy + s * 0.5); g.lineTo(cx - s * 0.6, cy + s * 0.5); g.fill(); }
    else if (kind === 'cup') { g.beginPath(); g.moveTo(cx - s * 0.6, cy - s * 0.7); g.lineTo(cx + s * 0.6, cy - s * 0.7); g.lineTo(cx + s * 0.15, cy); g.lineTo(cx - s * 0.15, cy); g.fill(); g.fillRect(cx - s * 0.08, cy, s * 0.16, s * 0.5); g.fillRect(cx - s * 0.4, cy + s * 0.5, s * 0.8, s * 0.14); }
    noise(g, W, H, rnd(41), 12);
  });
}
/**
 * いろいろな町家（2026-11-22 作者「家の種類を増やしたい。同じものが並びすぎている」）。板の位置から決まる seed で、
 * 壁・屋根・鎧戸の色、屋根の形（正面が三角／横向きの屋根に屋根裏窓／段のある破風）、木組みの模様（筋かい・X・縦）、
 * 一階（店の間口／扉と窓／アーチの門）、上の階の張り出し、煙突、花鉢を変える。階の数は板の高さから。景観案の色の範囲の中で選ぶ
 */
function variedHouseArt(w, h, seed) {
  return canvas(w * PX, h * PX, (g, W, H) => {
    const R = rnd(Math.imul(seed + 7, 2654435761) >>> 0), pick = (a) => a[Math.floor(R() * a.length)];
    const wall = pick(['#e6dcc4', '#cfcabe', '#d9c08a', '#e8d8b8', '#c9c2b0', '#dcc9a0', '#e2d2b0']);
    const roof = pick(['#8a3e2a', '#6a2e22', '#4e3426', '#7a4a2e', '#5a3a30', '#93482e']);
    const shut = pick(['#5a3a22', '#3e5a3a', '#4a5a6a', '#6a2e22', '#6a5030']);
    const wood = pick(['#4a2e1e', '#3a2418', '#5a3a26']);
    const floors = Math.max(1, Math.min(3, Math.round((h - 1.4) / 1.7)));
    const roofKind = pick(['gable', 'gable', 'eaves', 'stepped']), timber = pick(['diag', 'x', 'vert']), ground = pick(['shop', 'door', 'door', 'arch']);
    const jetty = floors > 1 && R() < 0.5 ? W * 0.025 : 0;
    const roofH = H * (roofKind === 'eaves' ? 0.2 + R() * 0.05 : 0.24 + R() * 0.08), fH = (H - roofH) / floors;
    // 屋根
    g.fillStyle = roof;
    if (roofKind === 'gable') { g.beginPath(); g.moveTo(0, roofH); g.lineTo(W / 2, H * (0.01 + R() * 0.04)); g.lineTo(W, roofH); g.fill(); }
    else if (roofKind === 'stepped') { const n = 3, sw = W / (2 * n); g.beginPath(); g.moveTo(0, roofH); for (let k = 0; k < n; k++) { const y = roofH - (k + 1) * roofH / (n + 0.4); g.lineTo(k * sw, y); g.lineTo((k + 1) * sw, y); } for (let k = n - 1; k >= 0; k--) { const y = roofH - (k + 1) * roofH / (n + 0.4); g.lineTo(W - (k + 1) * sw, y); g.lineTo(W - k * sw, y); } g.lineTo(W, roofH); g.fill(); }
    else { g.beginPath(); g.moveTo(0, roofH); g.lineTo(W * 0.08, roofH * 0.15); g.lineTo(W * 0.92, roofH * 0.15); g.lineTo(W, roofH); g.fill(); // 横向きの屋根＋屋根裏窓
      const dx = W * (0.3 + R() * 0.4); g.fillStyle = wall; g.fillRect(dx - W * 0.08, roofH * 0.35, W * 0.16, roofH * 0.55); g.fillStyle = roof; g.beginPath(); g.moveTo(dx - W * 0.11, roofH * 0.4); g.lineTo(dx, roofH * 0.12); g.lineTo(dx + W * 0.11, roofH * 0.4); g.fill(); g.fillStyle = '#ffd77a'; g.fillRect(dx - W * 0.04, roofH * 0.5, W * 0.08, roofH * 0.32); }
    g.fillStyle = 'rgba(255,220,180,.16)'; for (let k = 0; k < 3; k++) g.fillRect(W * (0.15 + R() * 0.6), roofH * (0.45 + R() * 0.45), W * 0.07, 5); // 直した瓦
    if (R() < 0.8) { g.fillStyle = '#3a2a22'; const cx = W * (R() < 0.5 ? 0.18 + R() * 0.12 : 0.68 + R() * 0.12); g.fillRect(cx, roofH * 0.1, W * 0.06, roofH * 0.55); } // 煙突
    // 階
    for (let f = 0; f < floors; f++) {
      const ground1 = f === floors - 1, inset = ground1 ? W * 0.04 + jetty : W * 0.04, y0 = roofH + f * fH, ww0 = W - inset * 2;
      g.fillStyle = ground1 ? pick(['#8e8a82', '#9a9284', '#868078']) : wall; g.fillRect(inset, y0, ww0, fH);
      if (ground1) { g.strokeStyle = 'rgba(40,36,30,.33)'; g.lineWidth = 2; for (let y = y0 + 12; y < y0 + fH; y += 13) { g.beginPath(); g.moveTo(inset, y); g.lineTo(W - inset, y); g.stroke(); } g.fillStyle = 'rgba(60,44,30,.28)'; g.fillRect(inset, H - fH * 0.22, ww0, fH * 0.22); }
      else { g.fillStyle = wood; g.fillRect(inset, y0, ww0, 6); g.fillRect(inset, y0 + fH - 6, ww0, 6); const cols = Math.max(3, Math.round(w)); for (let x = 0; x <= cols; x++) g.fillRect(inset + x * ww0 / cols - 3, y0, 6, fH);
        g.strokeStyle = wood; g.lineWidth = 5; g.beginPath();
        for (let x = 0; x < cols; x += 2) { const x0 = inset + x * ww0 / cols, x1 = inset + (x + 1) * ww0 / cols; if (timber === 'diag') { g.moveTo(x0, y0 + fH); g.lineTo(x1, y0); } else if (timber === 'x') { g.moveTo(x0, y0); g.lineTo(x1, y0 + fH); g.moveTo(x0, y0 + fH); g.lineTo(x1, y0); } }
        g.stroke(); }
      // 窓
      const n = Math.max(1, Math.round(w / (1.6 + R() * 0.8))), ww = ww0 / n * 0.36, wh = fH * (0.42 + R() * 0.12);
      for (let c = 0; c < n; c++) {
        const x = inset + (c + 0.5) * ww0 / n - ww / 2, y = y0 + fH * 0.2;
        if (ground1 && (ground !== 'shop' ? c === Math.floor(n / 2) : true)) continue;
        g.fillStyle = '#ffd77a'; g.fillRect(x, y, ww, wh); g.fillStyle = '#3a2412'; g.fillRect(x + ww / 2 - 2, y, 4, wh); g.fillRect(x, y + wh / 2 - 2, ww, 4);
        if (R() < 0.75) { g.fillStyle = shut; g.fillRect(x - ww * 0.42, y, ww * 0.38, wh); g.fillRect(x + ww * 1.04, y, ww * 0.38, wh); }
        if (!ground1 && R() < 0.4) { g.fillStyle = '#7a5636'; g.fillRect(x - 4, y + wh, ww + 8, 8); g.fillStyle = pick(['#d27a8a', '#e8c860', '#c86a5a', '#e0e0f0']); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + ww * (0.1 + k * 0.27), y + wh - 2, 5, 0, 7); g.fill(); } }
      }
      if (ground1) { // 一階の顔
        if (ground === 'shop') { const sx = inset + ww0 * 0.1, sw = ww0 * 0.8, sy = y0 + fH * 0.25; g.fillStyle = '#3a2412'; g.fillRect(sx, sy, sw, fH * 0.75); g.fillStyle = '#ffc870'; g.fillRect(sx + 6, sy + 6, sw - 12, fH * 0.38); g.fillStyle = '#7a5636'; g.fillRect(sx, sy + fH * 0.5, sw, 8); for (let k = 0; k < 5; k++) { g.fillStyle = pick(['#c9a25e', '#a8443a', '#6a8a4a', '#d8c090']); g.beginPath(); g.arc(sx + sw * (0.12 + k * 0.19), sy + fH * 0.48, fH * 0.06, 0, 7); g.fill(); } }
        else if (ground === 'arch') { const aw = Math.min(ww0 * 0.32, 110), ax = W / 2 - aw / 2, ay = y0 + fH * 0.2; g.fillStyle = '#2e1e14'; g.beginPath(); g.moveTo(ax, H); g.lineTo(ax, ay + aw / 2); g.arc(W / 2, ay + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw, H); g.fill(); g.strokeStyle = '#6a6458'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, ay + aw / 2, aw / 2 + 3, Math.PI, 0); g.stroke(); }
        else { const dw = Math.min(ww0 * 0.2, 80); g.fillStyle = '#3a2412'; g.fillRect(W / 2 - dw / 2, H - fH * 0.78, dw, fH * 0.78); g.fillStyle = pick(['#6a4a2a', '#4a5a3a', '#5a3a2a', '#3e4a5a']); g.fillRect(W / 2 - dw / 2 + 5, H - fH * 0.74, dw - 10, fH * 0.74); }
      }
      if (jetty && f === floors - 2) { g.fillStyle = 'rgba(30,20,12,.35)'; g.fillRect(W * 0.04, y0 + fH, W * 0.92, 7); } // 張り出した上の階の下の影
    }
    noise(g, W, H, R, 18);
    g.strokeStyle = 'rgba(40,24,10,.55)'; g.lineWidth = 3; g.strokeRect(W * 0.04, roofH, W * 0.92, H - roofH);
  });
}
/** 石積みの壁（町の壁・城壁の仮の絵）。crenel：上の狭間の高さ（割合）、top：絵の上から壁が始まる所（px） */
function stoneWall(g, W, H, col, crenel, top = 0) {
  const R = rnd(Math.round(W + H)), cr = H * crenel, y0 = top + cr, bh = Math.max(10, PX * 0.38), bw = bh * 1.8;
  g.fillStyle = col; g.fillRect(0, y0, W, H - y0);
  if (cr > 0) for (let x = 0; x < W; x += bw) g.fillRect(x, top, bw * 0.55, cr + 1);
  g.strokeStyle = 'rgba(40,32,24,.45)'; g.lineWidth = Math.max(1.5, bh * 0.08);
  for (let y = y0, r = 0; y < H; y += bh, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (r % 2) * bw / 2; x < W; x += bw) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + bh); g.stroke(); } }
  for (let k = 0; k < W * H / 4000; k++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)'; g.fillRect(R() * W, y0 + R() * (H - y0), bw * 0.9, bh * 0.85); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, H - bh * 0.6, W, bh * 0.6);
}
const ART = {
  'inn-front': (w, h) => houseArt(w, h, '#9a5a3a', '#4a2a2a', 1, { sign: true, door: true }),
  // 町の家は、どれも板ごとにちがう形・色になる（2026-11-22 作者「同じものが並びすぎている」）。種類の名前は、元の大きさの目安として残す
  'house-front': (w, h, s) => variedHouseArt(w, h, s),
  'house-small': (w, h, s) => variedHouseArt(w, h, s),
  // 星環祭の飾り（2026-11-25 サニー「祭り感あるうごきやかざりつけ」。コードで描いた仮。本物の絵は美術・演出室に依頼）。板の上のほうに吊るす（下は透明）
  bunting: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 三角の小旗の連なり（たるんだ紐）
    const y0 = H * .06, sag = H * .07, n = Math.max(4, Math.round(W / (PX * .45))), cols = ['#c0453a', '#e8b84a', '#3f7a5a', '#f2ead4', '#4a6aa8'];
    const yAt = (x) => y0 + sag * Math.sin(Math.PI * x / W);
    g.strokeStyle = '#5a4030'; g.lineWidth = Math.max(2, PX * .03); g.beginPath(); for (let x = 0; x <= W; x += 4) x ? g.lineTo(x, yAt(x)) : g.moveTo(x, yAt(x)); g.stroke();
    for (let i = 0; i < n; i++) { const x = (i + .5) * W / n, y = yAt(x), fw = W / n * .7, fh = H * .1; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(x - fw / 2, y); g.lineTo(x + fw / 2, y); g.lineTo(x, y + fh); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + fw / 2, y); g.lineTo(x, y + fh); g.closePath(); g.fill(); }
  }),
  'lantern-string': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 通りに渡した提灯の列
    const y0 = H * .05, sag = H * .1, n = Math.max(3, Math.round(W / (PX * 1.3))), yAt = (x) => y0 + sag * Math.sin(Math.PI * x / W);
    g.strokeStyle = '#3a2a20'; g.lineWidth = Math.max(2, PX * .03); g.beginPath(); for (let x = 0; x <= W; x += 4) x ? g.lineTo(x, yAt(x)) : g.moveTo(x, yAt(x)); g.stroke();
    for (let i = 0; i < n; i++) { const x = (i + .5) * W / n, y = yAt(x) + PX * .12, r = PX * .2; const gl = g.createRadialGradient(x, y + r, 2, x, y + r, r * 2.4); gl.addColorStop(0, 'rgba(255,210,120,.55)'); gl.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gl; g.fillRect(x - r * 2.4, y - r * 1.4, r * 4.8, r * 4.8);
      const lg = g.createLinearGradient(x - r, 0, x + r, 0); lg.addColorStop(0, '#c8582c'); lg.addColorStop(.5, '#ffb45a'); lg.addColorStop(1, '#c8582c'); g.fillStyle = lg; g.beginPath(); g.ellipse(x, y + r, r * .8, r, 0, 0, 7); g.fill(); g.fillStyle = '#3a2a20'; g.fillRect(x - r * .45, y - r * .05, r * .9, r * .18); g.fillRect(x - r * .45, y + r * 1.9, r * .9, r * .16); }
  }),
  'festival-banner': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 星環の紋の垂れ幕（竿から下げた布）
    const bw = W * .55, x0 = (W - bw) / 2, top = H * .05, bh = H * .62; g.fillStyle = '#4a3020'; g.fillRect(x0 - W * .08, top, bw + W * .16, H * .025);
    const gr = g.createLinearGradient(0, top, 0, top + bh); gr.addColorStop(0, '#2c3a6a'); gr.addColorStop(1, '#1e2850'); g.fillStyle = gr; g.beginPath(); g.moveTo(x0, top); g.lineTo(x0 + bw, top); g.lineTo(x0 + bw, top + bh); g.lineTo(x0 + bw / 2, top + bh * .9); g.lineTo(x0, top + bh); g.closePath(); g.fill();
    const cx = W / 2, cy = top + bh * .42, rr = bw * .3; g.strokeStyle = '#e8c372'; g.lineWidth = Math.max(2, bw * .04); g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke();
    g.fillStyle = '#f3d48b'; g.beginPath(); for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? rr * .22 : rr * .62; g.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad); } g.closePath(); g.fill();
  }),
  // 町の壁・門・時計台・森の奥の家（2026-11-25 STORY-NORN-MAP の地図の試作。コードで描いた仮。本物の絵は美術・演出室に依頼）
  'town-wall': (w, h) => canvas(w * PX, h * PX, (g, W, H) => stoneWall(g, W, H, '#8a8272', 0.1)), // ノルンの壁（石積み、上に狭間）
  'third-wall': (w, h) => canvas(w * PX, h * PX, (g, W, H) => stoneWall(g, W, H, '#77736a', 0.06)), // カルディアの第三城壁（高く、色を少し暗く）
  'gate-tower': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 門の脇の塔（とんがり屋根）
    const rt = H * 0.22; stoneWall(g, W, H, '#8a8272', 0, rt);
    g.fillStyle = '#6a3a2a'; g.beginPath(); g.moveTo(-W * 0.04, rt); g.lineTo(W / 2, 0); g.lineTo(W * 1.04, rt); g.closePath(); g.fill();
    g.fillStyle = '#2a2018'; g.fillRect(W * 0.42, H * 0.38, W * 0.16, H * 0.1);
  }),
  'kardia-gate': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // カルディアへの門（閉じた木の扉。アーチ）
    stoneWall(g, W, H, '#77736a', 0.06); const aw = W * 0.46, ax = (W - aw) / 2, ay = H * 0.32;
    g.fillStyle = '#4a3020'; g.beginPath(); g.moveTo(ax, H); g.lineTo(ax, ay + aw / 2); g.arc(W / 2, ay + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw, H); g.closePath(); g.fill();
    g.strokeStyle = '#2a1a10'; g.lineWidth = Math.max(2, W * 0.01); for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(ax + aw * k / 6, ay + aw * 0.2); g.lineTo(ax + aw * k / 6, H); g.stroke(); }
    g.fillStyle = '#3a3a3a'; for (const yy of [0.55, 0.8]) g.fillRect(ax, H * yy, aw, H * 0.03);
  }),
  'clock-tower': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 時計台（案。形・用途は未定）
    const rt = H * 0.16, tw = W * 0.7, tx = (W - tw) / 2; g.fillStyle = '#c8b898'; g.fillRect(tx, rt, tw, H - rt);
    g.fillStyle = '#6a3a2a'; g.beginPath(); g.moveTo(tx - W * 0.06, rt); g.lineTo(W / 2, 0); g.lineTo(tx + tw + W * 0.06, rt); g.closePath(); g.fill();
    const cx = W / 2, cy = rt + H * 0.12, r = tw * 0.32; g.fillStyle = '#f2ead4'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = '#3a2a20'; g.lineWidth = Math.max(2, r * 0.12); g.stroke();
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - r * 0.7); g.moveTo(cx, cy); g.lineTo(cx + r * 0.5, cy); g.stroke();
    g.fillStyle = '#3a2412'; g.fillRect(W / 2 - tw * 0.18, H - H * 0.14, tw * 0.36, H * 0.14);
    for (let k = 0; k < 3; k++) { g.fillStyle = '#4a5a6a'; g.fillRect(W / 2 - tw * 0.1, rt + H * (0.3 + k * 0.17), tw * 0.2, H * 0.08); }
    noise(g, W, H, rnd(31), 14);
  }),
  'witch-house': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 森の奥の家（仮の外観）：低い石と木の家、苔の屋根、煙突
    const wy = H * 0.45; g.fillStyle = '#7a6a52'; g.fillRect(W * 0.08, wy, W * 0.84, H - wy);
    g.fillStyle = '#4a5a3a'; g.beginPath(); g.moveTo(0, wy + H * 0.04); g.lineTo(W * 0.5, H * 0.08); g.lineTo(W, wy + H * 0.04); g.closePath(); g.fill();
    g.fillStyle = '#5a4a3a'; g.fillRect(W * 0.7, H * 0.12, W * 0.08, H * 0.2);
    g.fillStyle = '#3a2412'; g.fillRect(W * 0.43, H * 0.66, W * 0.14, H * 0.34); g.fillStyle = '#ffd77a'; g.fillRect(W * 0.18, H * 0.6, W * 0.12, H * 0.12); g.fillRect(W * 0.7, H * 0.6, W * 0.12, H * 0.12);
    noise(g, W, H, rnd(77), 16);
  }),
  stall: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 露店：しまの日よけ・台・小さな灯り
    g.fillStyle = '#5a3a22'; g.fillRect(W * 0.08, H * 0.25, 8, H * 0.75); g.fillRect(W * 0.92 - 8, H * 0.25, 8, H * 0.75);
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#e8dcc0' : '#8a2a22'; g.beginPath(); const x0 = W * 0.04 + k * W * 0.115; g.moveTo(x0, H * 0.06); g.lineTo(x0 + W * 0.115, H * 0.06); g.lineTo(x0 + W * 0.115, H * 0.3); g.quadraticCurveTo(x0 + W * 0.0575, H * 0.38, x0, H * 0.3); g.fill(); }
    g.fillStyle = '#7a5636'; g.fillRect(W * 0.06, H * 0.62, W * 0.88, H * 0.38); g.fillStyle = '#c9a25e'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(W * (0.18 + k * 0.16), H * 0.58, H * 0.06, 0, 7); g.fill(); }
    g.fillStyle = '#ffd77a'; g.fillRect(W * 0.46, H * 0.32, W * 0.08, H * 0.12); noise(g, W, H, rnd(4), 18);
  }),
  planter: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 植えこみ：木の箱としげみ・花
    for (const [x, y, r, c] of [[0.3, 0.45, 0.3, '#2f5a3a'], [0.55, 0.35, 0.34, '#3a6a44'], [0.78, 0.5, 0.26, '#2a4f34']]) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * y, Math.min(W, H) * r, 0, 7); g.fill(); }
    const R = rnd(6); for (let k = 0; k < 14; k++) { g.fillStyle = k % 3 ? '#e0a0b8' : '#f2e08a'; g.beginPath(); g.arc(W * (0.12 + R() * 0.76), H * (0.15 + R() * 0.45), 5, 0, 7); g.fill(); }
    g.fillStyle = '#6a4a2a'; g.fillRect(W * 0.04, H * 0.66, W * 0.92, H * 0.34); g.strokeStyle = '#3a2412'; g.lineWidth = 3; g.strokeRect(W * 0.04, H * 0.66, W * 0.92, H * 0.34); noise(g, W, H, R, 16);
  }),
  'foreground-branch': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 手前の枝（暗いしげみ）
    g.fillStyle = '#2a1c14'; g.fillRect(0, H * 0.55, W * 0.7, 10);
    for (const [x, y, r] of [[0.15, 0.4, 0.3], [0.4, 0.35, 0.28], [0.62, 0.5, 0.22], [0.25, 0.7, 0.26]]) { g.fillStyle = '#1e3a28'; g.beginPath(); g.arc(W * x, H * y, Math.min(W, H) * r, 0, 7); g.fill(); }
    noise(g, W, H, rnd(9), 14);
  }),
  'night-sky-ring': (w, h) => canvas(w * PX / 2, h * PX / 2, (g, W, H) => { // 奥の夜空と遠い屋根（仮）
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b0d22'); gr.addColorStop(1, '#1d2244'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const R = rnd(11); for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,248,220,${0.3 + R() * 0.6})`; g.fillRect(R() * W, R() * H * 0.7, 2, 2); }
    g.strokeStyle = 'rgba(220,210,255,.28)'; g.lineWidth = 3; g.beginPath(); g.ellipse(W * 0.5, H * 0.2, W * 0.32, H * 0.08, -0.12, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#141628'; g.beginPath(); g.moveTo(0, H); let x = 0; while (x < W) { const bw = 20 + R() * 50, bh = H * (0.12 + R() * 0.2); g.lineTo(x, H - bh); g.lineTo(x + bw / 2, H - bh - 14); g.lineTo(x + bw, H - bh); x += bw; } g.lineTo(W, H); g.fill();
  }),
  'inn-back-wall': (w, h) => canvas(w * PX / 2, h * PX / 2, (g, W, H) => { // 宿の奥の壁：しっくいと梁・棚・窓
    g.fillStyle = '#c9b48e'; g.fillRect(0, 0, W, H); g.fillStyle = '#5a3a22'; for (let x = 0; x < W; x += W / 8) g.fillRect(x, 0, 8, H); g.fillRect(0, H * 0.15, W, 8);
    g.fillStyle = '#2a3048'; g.fillRect(W * 0.45, H * 0.3, W * 0.1, H * 0.35); g.fillStyle = '#ffd77a'; g.fillRect(W * 0.47, H * 0.33, W * 0.06, H * 0.29);
    g.fillStyle = '#6a4a2a'; g.fillRect(W * 0.1, H * 0.45, W * 0.2, 6); g.fillRect(W * 0.7, H * 0.45, W * 0.2, 6); noise(g, W, H, rnd(13), 18);
  }),
  // 銀鹿亭前の通り（2026-11-22 作者が貼った景観案「銀鹿亭の入口と屋台がある通りを一つの見開きに」）の仮の板。
  // 石の一階＋漆喰と木組みの上の階、赤茶・焦げ茶の屋根。GPT の手ざわりが届いたら入れかえる
  'house-tall': (w, h, s) => variedHouseArt(w, h, s),
  'house-mid': (w, h, s) => variedHouseArt(w, h, s),
  'house-ochre': (w, h, s) => variedHouseArt(w, h, s),
  'inn-tall': (w, h) => townHouseArt(w, h, '#efe4ca', '#6a2e22', 24, 3, true),
  'awning-green': (w, h) => awningArt(w, h, '#3e5a3a', '#e8dcc0'),
  'awning-red': (w, h) => awningArt(w, h, '#8a3a30', '#e8dcc0'),
  'awning-wheat': (w, h) => awningArt(w, h, '#c9a860', '#f2ead4'),
  'sign-deer': (w, h) => signArt(w, h, 'deer', true),
  'sign-bread': (w, h) => signArt(w, h, 'bread'),
  'sign-shoe': (w, h) => signArt(w, h, 'shoe'),
  'sign-cup': (w, h) => signArt(w, h, 'cup'),
  lamp: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 導機灯：黒い鉄の支柱と透明な覆い、中の淡い光
    g.fillStyle = '#1c1c22'; g.fillRect(W * 0.44, H * 0.2, W * 0.12, H * 0.8); g.fillRect(W * 0.3, H - 10, W * 0.4, 10); g.fillRect(W * 0.3, H * 0.2, W * 0.4, 6);
    g.fillStyle = 'rgba(210,230,255,.35)'; g.fillRect(W * 0.32, H * 0.06, W * 0.36, H * 0.14); g.fillStyle = '#eef6ff'; g.beginPath(); g.arc(W / 2, H * 0.13, W * 0.1, 0, 7); g.fill();
    g.strokeStyle = '#1c1c22'; g.lineWidth = 4; g.strokeRect(W * 0.32, H * 0.06, W * 0.36, H * 0.14); g.fillStyle = '#1c1c22'; g.beginPath(); g.moveTo(W * 0.28, H * 0.06); g.lineTo(W / 2, H * 0.01); g.lineTo(W * 0.72, H * 0.06); g.fill();
  }),
  crates: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 荷箱と麻袋（旅人の荷物・店の積み荷）
    const box = (x, y, bw, bh, c) => { g.fillStyle = c; g.fillRect(x, y, bw, bh); g.strokeStyle = '#3a2412'; g.lineWidth = 3; g.strokeRect(x, y, bw, bh); g.beginPath(); g.moveTo(x, y); g.lineTo(x + bw, y + bh); g.stroke(); };
    box(W * 0.05, H * 0.45, W * 0.4, H * 0.55, '#9a6a3a'); box(W * 0.12, H * 0.05, W * 0.3, H * 0.4, '#a87a46');
    g.fillStyle = '#c9b48a'; g.beginPath(); g.ellipse(W * 0.7, H * 0.68, W * 0.22, H * 0.32, 0, 0, 7); g.fill(); g.fillStyle = '#8a7650'; g.fillRect(W * 0.64, H * 0.34, W * 0.12, 6); noise(g, W, H, rnd(31), 16);
  }),
  cart: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 荷車：木の車輪と幌のかかった積み荷（馬は描かない）
    g.fillStyle = '#d8ccb0'; g.beginPath(); g.moveTo(W * 0.1, H * 0.62); g.quadraticCurveTo(W * 0.45, H * 0.02, W * 0.82, H * 0.62); g.fill(); g.strokeStyle = '#8a7a5a'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(W * (0.1 + k * 0.18), H * 0.62); g.lineTo(W * (0.12 + k * 0.17), H * 0.22); g.stroke(); }
    g.fillStyle = '#6a4a2a'; g.fillRect(W * 0.06, H * 0.6, W * 0.8, H * 0.12); g.fillRect(W * 0.84, H * 0.64, W * 0.15, 6);
    for (const x of [0.24, 0.66]) { g.fillStyle = '#4a3020'; g.beginPath(); g.arc(W * x, H * 0.8, H * 0.18, 0, 7); g.fill(); g.fillStyle = '#7a5636'; g.beginPath(); g.arc(W * x, H * 0.8, H * 0.06, 0, 7); g.fill(); }
    noise(g, W, H, rnd(32), 16);
  }),
  tree: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 通りの木（石の囲いつき）
    g.fillStyle = '#5a3a22'; g.fillRect(W * 0.45, H * 0.45, W * 0.1, H * 0.45);
    for (const [x, y, r, c] of [[0.35, 0.32, 0.26, '#2f5a3a'], [0.6, 0.26, 0.28, '#3a6a44'], [0.5, 0.14, 0.22, '#467a4e'], [0.7, 0.42, 0.2, '#2a4f34'], [0.28, 0.48, 0.18, '#2a4f34']]) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * y, W * r, 0, 7); g.fill(); }
    g.fillStyle = '#8a8478'; g.fillRect(W * 0.25, H * 0.88, W * 0.5, H * 0.12); noise(g, W, H, rnd(33), 16);
  }),
  // 見えている敵（仮）：森のかげにひそむ獣のかげ絵と光る目、まわりのもや（2026-11-22 作者「森に敵が見えていて、ぶつかると戦闘」）。敵の正式な絵は4室へ
  monster: (w, h) => canvas(w * PX, h * PX, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H * 0.72, 4, W / 2, H * 0.72, W * 0.6); gr.addColorStop(0, 'rgba(160,100,220,.7)'); gr.addColorStop(1, 'rgba(160,100,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); // もや（見つけやすいよう強め）
    g.fillStyle = '#1a1420'; g.beginPath(); // 低くかまえた獣
    g.moveTo(W * 0.12, H * 0.98); g.quadraticCurveTo(W * 0.1, H * 0.7, W * 0.3, H * 0.62); g.quadraticCurveTo(W * 0.5, H * 0.52, W * 0.66, H * 0.58);
    g.lineTo(W * 0.74, H * 0.5); g.lineTo(W * 0.78, H * 0.56); g.lineTo(W * 0.84, H * 0.49); g.lineTo(W * 0.86, H * 0.6); // 耳
    g.quadraticCurveTo(W * 0.96, H * 0.68, W * 0.92, H * 0.78); g.lineTo(W * 0.8, H * 0.8); g.lineTo(W * 0.78, H * 0.98); g.lineTo(W * 0.66, H * 0.98); g.lineTo(W * 0.64, H * 0.82);
    g.lineTo(W * 0.36, H * 0.84); g.lineTo(W * 0.34, H * 0.98); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(206,170,255,.75)'; g.lineWidth = 4; g.stroke(); // 暗い土の上でも見えるよう、うす紫のふち
    g.strokeStyle = '#1a1420'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.14, H * 0.7); g.quadraticCurveTo(W * 0.02, H * 0.6, W * 0.06, H * 0.48); g.stroke(); // しっぽ
    for (const [x, y] of [[0.8, 0.64], [0.87, 0.65]]) { g.fillStyle = 'rgba(255,214,90,.35)'; g.beginPath(); g.arc(W * x, H * y, 7, 0, 7); g.fill(); g.fillStyle = '#ffd65a'; g.beginPath(); g.arc(W * x, H * y, 3, 0, 7); g.fill(); } // 光る目
    noise(g, W, H, rnd(51), 12);
  }),
  // 試験区画（森・ダンジョン）の仮の板。試作の描き方と同じ
  pine: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { g.fillStyle = '#4a3020'; g.fillRect(W / 2 - W * 0.05, H * 0.78, W * 0.1, H * 0.22); g.fillStyle = '#244a34';
    for (let k = 0; k < 4; k++) { const y = H * (0.12 + k * 0.17), r = W * (0.2 + k * 0.09); g.beginPath(); g.moveTo(W / 2, y - H * 0.09); g.lineTo(W / 2 + r, y + H * 0.15); g.lineTo(W / 2 - r, y + H * 0.15); g.fill(); } noise(g, W, H, rnd(12), 16); }),
  'straw-hives': (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => hiveArt(g, W, H)), // わらのみつばちの巣（2026-12-11 779-564）
  easel: (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => easelArt(g, W, H, TOWN_IMG?.['../../forest/easel_view.webp'], true)), // 丘の画架（2026-12-11 779-565）。夜は布をかけた絵
  'easel-night': (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => easelArt(g, W, H, null, false)),
  'mossy-log': (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => logArt(g, W, H, false)), 'mossy-stump': (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => logArt(g, W, H, true)), // 森の苔むした倒木と切り株（2026-12-11 779-581）
  haystack: (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => hayArt(g, W, H, w > 3)), // 干し草の山（2026-12-11 779-567）。大きい山にはフォークを立てかける
  scarecrow: (w, h) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => scarecrowArt(g, W, H)), // 畑のかかし（2026-12-11 779-563）
  'ruin-pillar': (w, h, seed) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => ruinPillar(g, W, H, seed, TOWN_IMG?.['stone_pillar.webp'])), // 古い石の柱のあと（2026-12-11 779-560）
  'ruin-fallen': (w, h, seed) => canvas(w * PX * 4, h * PX * 4, (g, W, H) => ruinFallen(g, W, H, seed, TOWN_IMG?.['stone_pillar.webp'])),
  campfire: (w, h) => canvas(w * PX * 2, h * PX * 2, (g, W, H) => campStones(g, W, H, false)), // たき火（2026-12-11 779-553）：奥の石と灰。まき・炎・手前の石は buildBoards で重ねる
  rock: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { g.fillStyle = '#6a6c70'; g.beginPath(); g.moveTo(W * 0.05, H); g.quadraticCurveTo(W * 0.1, H * 0.2, W * 0.45, H * 0.14); g.quadraticCurveTo(W * 0.92, H * 0.14, W * 0.96, H); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(W * 0.4, H * 0.36, W * 0.2, H * 0.1, -0.3, 0, 7); g.fill(); noise(g, W, H, rnd(7), 24); }),
  bush: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { for (const [x, y, r, c] of [[0.27, 0.64, 0.36, '#2f5a3a'], [0.55, 0.54, 0.43, '#3a6a44'], [0.77, 0.68, 0.32, '#2a4f34']]) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * y, H * r, 0, 7); g.fill(); } noise(g, W, H, rnd(8), 16); }),
  'dungeon-gate': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { // 岩肌に開いた石のアーチ・奥の暗がり・小さな灯り（試作の入口と同じ形）
    g.fillStyle = '#4a4a50'; g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.04, H * 0.3); g.quadraticCurveTo(W * 0.5, -H * 0.05, W * 0.96, H * 0.3); g.lineTo(W, H); g.fill();
    g.fillStyle = '#5a5a60'; g.beginPath(); g.moveTo(W * 0.18, H); g.lineTo(W * 0.18, H * 0.48); g.quadraticCurveTo(W / 2, H * 0.1, W * 0.82, H * 0.48); g.lineTo(W * 0.82, H); g.fill();
    g.fillStyle = '#0a0810'; g.beginPath(); g.moveTo(W * 0.3, H); g.lineTo(W * 0.3, H * 0.56); g.quadraticCurveTo(W / 2, H * 0.28, W * 0.7, H * 0.56); g.lineTo(W * 0.7, H); g.fill();
    g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(W / 2, H * 0.66, W * 0.025, 0, 7); g.fill(); noise(g, W, H, rnd(31), 22); }),
  'stone-pillar': (w, h) => canvas(w * PX, h * PX, (g, W, H) => { g.fillStyle = '#5c5a60'; g.fillRect(W * 0.18, 0, W * 0.64, H); g.fillStyle = '#4a484e'; for (let y = 0; y < H; y += H / 7) g.fillRect(W * 0.18, y, W * 0.64, 4);
    g.fillStyle = '#6c6a70'; g.fillRect(W * 0.1, 0, W * 0.8, H * 0.06); g.fillRect(W * 0.1, H * 0.94, W * 0.8, H * 0.06); noise(g, W, H, rnd(15), 22); }),
  'dungeon-back-wall': (w, h) => canvas(w * PX / 2, h * PX / 2, (g, W, H) => { g.fillStyle = '#3e3c44'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.35)';
    for (let y = 0; y < H; y += 18) for (let x = (y / 18) % 2 ? 0 : 20; x < W; x += 40) g.fillRect(x, y, 2, 18); for (let y = 0; y < H; y += 18) g.fillRect(0, y, W, 2);
    g.fillStyle = '#0a0810'; g.beginPath(); g.moveTo(W * 0.42, H); g.lineTo(W * 0.42, H * 0.5); g.quadraticCurveTo(W / 2, H * 0.32, W * 0.58, H * 0.5); g.lineTo(W * 0.58, H); g.fill(); noise(g, W, H, rnd(16), 20); }),
  pillar: (w, h) => canvas(w * PX, h * PX, (g, W, H) => { g.fillStyle = '#5a3a22'; g.fillRect(W * 0.2, 0, W * 0.6, H); g.fillStyle = '#7a5636'; g.fillRect(W * 0.3, 0, W * 0.15, H); noise(g, W, H, rnd(14), 16); }),
};
/**
 * 仮の客（モブ）の絵（2026-11-23 作者「酒場でこれからモブを入れるのに、どうやって座らせるのか」→「まずは2と3」）。
 * 本当の見た目は美術・演出室に頼むまでの仮。うすい影のような人の形（頭・肩・外套）。back＝後ろ姿（顔を描かない）。tone＝外套の色
 */
function mobCanvas(tone, back) {
  return canvas(96, 192, (g, W, H) => {
    g.fillStyle = tone; g.beginPath(); g.moveTo(W * 0.22, H * 0.98); g.quadraticCurveTo(W * 0.18, H * 0.5, W * 0.3, H * 0.36); g.lineTo(W * 0.7, H * 0.36); g.quadraticCurveTo(W * 0.82, H * 0.5, W * 0.78, H * 0.98); g.closePath(); g.fill(); // 外套
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(W * 0.48, H * 0.4, W * 0.04, H * 0.55); // 合わせ目
    g.fillStyle = back ? '#4a3a2e' : '#d8b896'; g.beginPath(); g.ellipse(W * 0.5, H * 0.25, W * 0.17, H * 0.1, 0, 0, 7); g.fill(); // 頭（後ろ姿は髪）
    g.fillStyle = '#4a3a2e'; g.beginPath(); g.ellipse(W * 0.5, H * 0.19, W * 0.18, H * 0.065, 0, Math.PI, 0); g.fill(); // 髪の上
    g.strokeStyle = 'rgba(40,30,24,.55)'; g.lineWidth = 2; g.stroke();
  });
}
const genericArt = (w, h, seed) => houseArt(w, h, '#7a6a5a', '#3a2a22', seed);

// ---- 本・部屋の手ざわり ----
// ---- 仮の床（2026-11-22 作者「床を仮に作ってほしい。石畳や森の土」）。マップの stage.floor：cobble＝石畳、soil＝森の土。無ければ羊皮紙のまま ----
// GPT の手ざわり（依頼_ノルンの町テクスチャ_プロンプト.md の石畳）が届いたら入れかえる
const isWallAt = (map, x, y) => x < 0 || y < 0 || x >= map.width || y >= map.height || map.legend[[...map.collision[y]][x]] === 'wall';
function roundRectPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
function cobbleFloor(g, map, T, W, H) { // 石畳：角の丸い四角い石が、少しずつずれながら横の列に並ぶ。目地は暗く、ところどころ草・こけ、欠けた石・直した石
  const R = rnd(71);
  const pat = townPattern(g, 'paved', T, 4); // 町の絵があれば、絵の石畳（1枚＝4マス）
  if (pat) { // 町の絵の石畳（家の下も暗くしない：枠に見えるので）
    // 石畳の絵には、車輪ですり減った明るい帯（わだち）が縦に通っている。横に長い道（東西の通り）では絵を90度まわして、わだちが道に沿うように
    // （2026-11-26 サニー「この白い線は通りに沿ってほしい」「石畳の車輪の後」：東西の通りを横切っていた）。縦に長い道・広場の縦の部分はそのまま
    const im = TOWN_IMG?.[TOWN_CFG?.ground?.paved], S = (4 * T) / (im?.naturalWidth || 1024), paved = map.stage?.paved || [{ x: 0, y: 0, w: map.width, h: map.height }];
    g.fillStyle = pat; g.fillRect(0, 0, W, H);
    // わだちの位置は道ごとに合わせる（絵のわだちは1枚＝4マスのまん中）。幅7マス以上の道は、まん中から左右に2マスずつの2本（行きと帰りの車の跡）、細い道はまん中に1本
    // （2026-12-06 サニー「車輪が通った跡の位置を考えて欲しい」：絵を左上から並べるだけだと、跡が道のはしや半端な所に出ていた）
    const rut = (x0, n) => (x0 + n / 2 + (n >= 7 ? 2 : 0) - 2) * T;
    for (const p of paved) if (p.w > p.h && !p.plaza) { pat.setTransform(new DOMMatrix().translate(0, rut(p.y, p.h)).rotate(90).scale(S, S)); g.fillStyle = pat; g.fillRect(p.x * T, p.y * T, p.w * T, p.h * T); }
    for (const p of paved) if (p.w <= p.h && !p.plaza) { pat.setTransform(new DOMMatrix().translate(rut(p.x, p.w), 0).scale(S, S)); g.fillStyle = pat; g.fillRect(p.x * T, p.y * T, p.w * T, p.h * T); } // 縦の道を上に重ねる（交わる所は縦の向き）
    // 広場（paved の plaza: true）は、わだちの無い扇形の石畳（2026-11-26 サニー「広場とかはいらないかなこの線」）
    const sq = townPattern(g, 'square', T, 4); if (sq) for (const p of paved) if (p.plaza) { g.fillStyle = sq; g.fillRect(p.x * T, p.y * T, p.w * T, p.h * T); }
    paveAge(g, T, paved, 17 + map.width); // 色のむら・目地の草（779-598）
    return;
  }
  g.fillStyle = '#6e665a'; g.fillRect(0, 0, W, H); // 目地
  const rowH = T * 0.42;
  for (let y = 0, row = 0; y < H; y += rowH, row++) {
    let x = -R() * T * 0.5;
    while (x < W) {
      const w = T * (0.42 + R() * 0.32), tone = R();
      const base = tone < 0.35 ? [176, 168, 154] : tone < 0.7 ? [190, 180, 160] : tone < 0.9 ? [164, 160, 152] : [200, 186, 158];
      const v = (R() - 0.5) * 18, c = base.map((k) => Math.max(0, Math.min(255, Math.round(k + v))));
      roundRectPath(g, x + 1.5, y + 1.5, w - 3, rowH - 3, 4); g.fillStyle = `rgb(${c})`; g.fill();
      g.fillStyle = 'rgba(255,250,235,.18)'; g.fillRect(x + 4, y + 2.5, w - 9, 2); // 上のふちの明るさ（すり減り）
      g.fillStyle = 'rgba(40,32,24,.18)'; g.fillRect(x + 3, y + rowH - 5, w - 7, 2); // 下のふちの影
      if (R() < 0.06) { g.fillStyle = 'rgba(60,50,40,.35)'; g.beginPath(); g.arc(x + w * (0.3 + R() * 0.4), y + rowH * 0.5, 2 + R() * 2, 0, 7); g.fill(); } // 欠け
      if (R() < 0.05) { g.fillStyle = 'rgba(220,210,190,.35)'; roundRectPath(g, x + w * 0.2, y + 3, w * 0.5, rowH - 6, 3); g.fill(); } // 直した石
      x += w;
    }
  }
  for (let k = 0; k < (W * H) / 900; k++) { g.fillStyle = R() < 0.5 ? 'rgba(90,120,60,.45)' : 'rgba(110,140,70,.35)'; g.fillRect(R() * W, R() * H, 2 + R() * 3, 1.5); } // 目地の草・こけ
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (isWallAt(map, x, y)) { g.fillStyle = 'rgba(50,40,30,.28)'; g.fillRect(x * T, y * T, T, T); continue; } // 家の下（見えない所）は少し暗く
    if (isWallAt(map, x, y - 1) || isWallAt(map, x, y + 1) || isWallAt(map, x - 1, y) || isWallAt(map, x + 1, y)) { // 壁ぎわは泥はねで少し濃く
      const gx = x * T, gy = y * T; g.fillStyle = 'rgba(90,70,50,.10)'; g.fillRect(gx, gy, T, T);
    }
  }
  noise(g, W, H, R, 14);
}
/** 町の石畳でない所：家ぎわ（となりに壁があるマス＝路地・裏道）は踏み固めた土、開けた所は芝生 */
/** 芝生と石畳の境目に、草のふさを石のほうへ少しはみ出させる（2026-12-10 見回り：東の通りの右下の芝生が、石畳の上に四角いまま置かれて、ふちに草がまったく無かった）。
 * 石畳の四角のふちを少しずつ進み、外側が石畳でない（地図の中の）所だけ、芝生の絵で小さな丸いふさを重ね、細い葉を数本立てる */
function grassFringe(g, map, T, paved) {
  const gp = townPattern(g, 'grass', T, 4); if (!gp) return;
  const R = rnd(53), inPaved = (/** @type {number} */ x, /** @type {number} */ y) => paved.some((/** @type {any} */ q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
  const grassAt = (/** @type {number} */ x, /** @type {number} */ y) => x >= 0 && y >= 0 && x < map.width && y < map.height && !inPaved(x, y); // 通れない芝生（壁のマス）のふちにも出す。家の下のふさは家の板にかくれる
  const tufts = /** @type {[number, number, number, number][]} */ ([]); // [x, y, 内向きの x, 内向きの y]
  for (const p of paved) for (const [ax, ay, bx, by, nx, ny] of [[p.x, p.y, p.x + p.w, p.y, 0, 1], [p.x, p.y + p.h, p.x + p.w, p.y + p.h, 0, -1], [p.x, p.y, p.x, p.y + p.h, 1, 0], [p.x + p.w, p.y, p.x + p.w, p.y + p.h, -1, 0]]) {
    const len = Math.hypot(bx - ax, by - ay);
    for (let t = R() * 0.3; t < len; t += 0.22 + R() * 0.3) {
      const x = ax + (bx - ax) * t / len, y = ay + (by - ay) * t / len;
      if (grassAt(x - nx * 0.5, y - ny * 0.5) && inPaved(x + nx * 0.05, y + ny * 0.05)) tufts.push([x * T, y * T, nx, ny]);
    }
  }
  if (!tufts.length) return;
  g.save(); g.beginPath();
  for (const [x, y, nx, ny] of tufts) { const big = R() < 0.2 /* ところどころ大きなかたまりが石だたみへはみ出し、境がまっすぐな線に見えないように（779-604） */, d = T * (big ? 0.32 + R() * 0.26 : 0.08 + R() * 0.22), r = T * (big ? 0.42 + R() * 0.3 : 0.1 + R() * 0.12); g.moveTo(x + nx * d + r, y + ny * d); g.ellipse(x + nx * d, y + ny * d, r, r * (0.7 + R() * 0.3), R() * 3, 0, Math.PI * 2); }
  g.fillStyle = gp; g.fill(); g.restore();
  g.lineCap = 'round'; g.lineWidth = Math.max(1, T * 0.025);
  for (const [x, y, nx, ny] of tufts) for (let k = 0; k < 3; k++) { // 細い葉：ふさから石のほうへ、少し曲がって
    const sx = x + (R() - 0.5) * T * 0.25 * (ny ? 1 : 0.4), sy = y + (R() - 0.5) * T * 0.25 * (nx ? 1 : 0.4), l = T * (0.12 + R() * 0.2);
    g.strokeStyle = R() < 0.5 ? 'rgba(86,112,52,.8)' : 'rgba(118,140,70,.8)'; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + nx * l * 0.6 + (R() - 0.5) * l, sy + ny * l * 0.6 + (R() - 0.5) * l, sx + nx * l + (R() - 0.5) * l * 0.6, sy + ny * l + (R() - 0.5) * l * 0.6); g.stroke();
  }
}
function townYardFloor(g, map, T, W, H, paved) {
  const R = rnd(97);
  // 町の絵の芝生があれば、石畳でない所は芝生を基本にする（2026-11-22 作者「芝生のテクスチャ張っている？」・緑の町）。
  // 物のすぐそば（上下左右のとなりに家・植えこみ・荷箱など）だけ、踏まれて土がのぞく。境目はぼかす
  const gp = townPattern(g, 'grass', T, 4);
  if (gp) {
    g.fillStyle = gp; g.fillRect(0, 0, W, H);
    // 土のしみは別のキャンバスに描いてから、ぼかしは1回だけかける（1つずつぼかすと、町を開くのに1秒かかっていた。2026-11-22 作者「町が出るまで時間がかかる」）
    const dirt = softCanvas(W, H, 6, (d) => {
      for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
        if (isWallAt(map, x, y)) continue;
        const near = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => isWallAt(map, x + dx, y + dy)).length;
        if (!near) continue;
        d.fillStyle = `rgba(122,96,64,${0.35 + near * 0.12})`; d.beginPath(); d.ellipse(x * T + T / 2, y * T + T / 2, T * 0.62, T * 0.5, R() * 3, 0, 7); d.fill();
      }
    });
    g.drawImage(dirt, 0, 0);
    // 村の土の道（2026-11-26 美術・演出室 村_v01 tex_dirt_path）：マップの stage.dirtRoads の四角に、ふちをぼかして重ねる
    const roads = map.stage?.dirtRoads;
    if (roads?.length && TOWN_CFG?.ground?.dirt) {
      const dc = canvas(W, H, (d) => {
        d.drawImage(softCanvas(W, H, 10, (q0) => { q0.fillStyle = '#fff'; for (const q of roads) q0.fillRect(q.x * T, q.y * T, q.w * T, q.h * T); }), 0, 0);
        const pd = townPattern(d, 'dirt', T, 4); if (pd) { d.globalCompositeOperation = 'source-in'; d.fillStyle = pd; d.fillRect(0, 0, W, H); }
      });
      g.drawImage(dc, 0, 0);
    }
    for (let k = 0; k < (W * H) / 1400; k++) { g.fillStyle = 'rgba(140,130,118,.7)'; g.beginPath(); g.ellipse(R() * W, R() * H, 1.5 + R() * 1.5, 1 + R(), R() * 3, 0, 7); g.fill(); } // 小石
    return;
  }
  g.fillStyle = '#8a6e4c'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < (W * H) / 300; k++) { const r = 4 + R() * 12; g.fillStyle = R() < 0.5 ? 'rgba(70,52,34,.16)' : 'rgba(170,140,100,.14)'; g.beginPath(); g.ellipse(R() * W, R() * H, r, r * 0.6, R() * 3, 0, 7); g.fill(); }
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (isWallAt(map, x, y)) continue;
    const nearWall = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([dx, dy]) => isWallAt(map, x + dx, y + dy));
    if (nearWall) continue; // 家ぎわは土のまま
    const gx = x * T, gy = y * T; // 芝生：丸いしげみを重ねて、マスの形が見えないように（町の絵があれば絵の芝生で）
    const gp = townPattern(g, 'grass', T, 4);
    for (let k = 0; k < 3; k++) { g.fillStyle = gp || (R() < 0.5 ? 'rgba(86,122,62,.55)' : 'rgba(104,140,72,.5)'); g.beginPath(); g.ellipse(gx + T * (0.2 + R() * 0.6), gy + T * (0.2 + R() * 0.6), T * (0.5 + R() * 0.3), T * (0.42 + R() * 0.3), R() * 3, 0, 7); g.fill(); }
    for (let k = 0; k < 5; k++) { g.strokeStyle = 'rgba(130,170,90,.8)'; g.lineWidth = 1.5; const px = gx + R() * T, py = gy + R() * T; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 3, py - 3 - R() * 3); g.stroke(); }
  }
  for (let k = 0; k < (W * H) / 900; k++) { g.fillStyle = 'rgba(140,130,118,.75)'; g.beginPath(); g.ellipse(R() * W, R() * H, 1.5 + R() * 1.5, 1 + R(), R() * 3, 0, 7); g.fill(); } // 小石
}
function soilFloor(g, map, T, W, H) { // 森の土：茶色の土に濃淡のしみ、小石、落ち葉。歩ける所は踏み固めた明るい土、歩けない所（木・岩の下）は草とこけ
  const R = rnd(83);
  const sp = townPattern(g, 'soil', T, 4); // 森の元絵 v01（2026-11-23）：土の絵を全体に、地図の stage.paths（道の折れ線）にそって小道の絵を、ふちをぼかして重ねる
  if (sp) {
    g.fillStyle = sp; g.fillRect(0, 0, W, H);
    const pp = townPattern(g, 'path', T, 4);
    if (pp && map.stage?.paths?.length) {
      const road = canvas(W, H, (d) => { d.fillStyle = pp; d.fillRect(0, 0, W, H); });
      const soft = softCanvas(W, H, Math.round(T * 0.35), (d) => { d.strokeStyle = '#fff'; d.lineCap = d.lineJoin = 'round'; for (const pl of map.stage.paths) { d.lineWidth = (pl.w ?? 2.6) * T; d.beginPath(); pl.pts.forEach(([x, y], i) => (i ? d.lineTo(x * T, y * T) : d.moveTo(x * T, y * T))); d.stroke(); } });
      const rg = road.getContext('2d'); rg.globalCompositeOperation = 'destination-in'; rg.drawImage(soft, 0, 0);
      g.drawImage(road, 0, 0);
    }
    return;
  }
  g.fillStyle = '#7a5e40'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < (W * H) / 260; k++) { const r = 4 + R() * 14; g.fillStyle = R() < 0.5 ? 'rgba(60,42,26,.16)' : 'rgba(150,118,80,.14)'; g.beginPath(); g.ellipse(R() * W, R() * H, r, r * (0.5 + R() * 0.5), R() * 3, 0, 7); g.fill(); } // 濃淡のしみ
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const gx = x * T, gy = y * T;
    if (isWallAt(map, x, y)) { // 草とこけ
      for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(52,82,44,.42)'; g.beginPath(); g.ellipse(gx + T * (0.2 + R() * 0.6), gy + T * (0.2 + R() * 0.6), T * (0.55 + R() * 0.3), T * (0.45 + R() * 0.3), R() * 3, 0, 7); g.fill(); } // 四角に見えないよう、丸いしげみを重ねる
      for (let k = 0; k < 7; k++) { g.strokeStyle = R() < 0.5 ? 'rgba(96,140,70,.8)' : 'rgba(70,110,56,.8)'; g.lineWidth = 1.5; const px = gx + R() * T, py = gy + R() * T; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 4, py - 4 - R() * 4); g.stroke(); }
    } else { // 踏み固めた道：まん中ほど明るい
      const near = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => isWallAt(map, x + dx, y + dy)).length;
      g.fillStyle = `rgba(176,140,96,${0.28 - near * 0.06})`; g.fillRect(gx, gy, T, T);
      if (near) for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(80,120,60,.7)'; g.lineWidth = 1.5; const px = gx + R() * T, py = gy + R() * T; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 3, py - 3 - R() * 3); g.stroke(); } // 道のはしの草
    }
  }
  // 街道（マップの roads。2026-11-22 作者「森は街道を作って」）：踏み固めた明るい土に、細かい砂利と2本のわだち。ふちは草が少しかぶる
  for (const r of map.roads || []) {
    const x0 = r.x * T, y0 = r.y * T, w = r.w * T, h = r.h * T, along = r.w >= r.h;
    g.fillStyle = '#b39a72'; g.fillRect(x0, y0, w, h);
    for (let k = 0; k < (w * h) / 60; k++) { g.fillStyle = R() < 0.5 ? 'rgba(120,104,84,.55)' : 'rgba(210,196,170,.5)'; g.fillRect(x0 + R() * w, y0 + R() * h, 1.5 + R() * 2, 1.5 + R() * 1.5); } // 砂利
    g.strokeStyle = 'rgba(96,76,52,.35)'; g.lineWidth = T * 0.18; // わだち
    for (const f of [0.33, 0.67]) { g.beginPath(); if (along) { g.moveTo(x0, y0 + h * f); for (let x = x0; x <= x0 + w; x += T) g.lineTo(x, y0 + h * f + (R() - 0.5) * 3); } else { g.moveTo(x0 + w * f, y0); for (let y = y0; y <= y0 + h; y += T) g.lineTo(x0 + w * f + (R() - 0.5) * 3, y); } g.stroke(); }
    for (let k = 0; k < (along ? w : h) / 6; k++) { g.strokeStyle = 'rgba(86,128,62,.75)'; g.lineWidth = 1.5; const e = R() < 0.5, px = along ? x0 + R() * w : (e ? x0 : x0 + w) + (R() - 0.5) * 6, py = along ? (e ? y0 : y0 + h) + (R() - 0.5) * 6 : y0 + R() * h; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 3, py - 3 - R() * 3); g.stroke(); } // ふちの草
  }
  for (let k = 0; k < (W * H) / 700; k++) { g.fillStyle = R() < 0.6 ? 'rgba(150,140,128,.8)' : 'rgba(110,100,90,.8)'; g.beginPath(); g.ellipse(R() * W, R() * H, 1.5 + R() * 2, 1 + R() * 1.5, R() * 3, 0, 7); g.fill(); } // 小石
  for (let k = 0; k < (W * H) / 1100; k++) { g.fillStyle = ['rgba(170,110,50,.7)', 'rgba(140,80,40,.7)', 'rgba(190,150,70,.7)'][Math.floor(R() * 3)]; g.beginPath(); g.ellipse(R() * W, R() * H, 3 + R() * 2, 1.5 + R(), R() * 3, 0, 7); g.fill(); } // 落ち葉
  noise(g, W, H, R, 16);
}
// ---- 町の絵（stage.townArt）：板の絵と地面の模様（2026-11-22） ----
/** @type {any} */ let TOWN_CFG = null;
/** @type {Record<string, HTMLImageElement>|null} */ let TOWN_IMG = null;
// 夜の窓の明かり（2026-11-22 作者「家、夜の時明かりがついてほしい」）：町の家の絵ごとの窓の位置（絵の画素、[左, 上, 右, 下]）。
// 夜は、この中の明るい所（カーテン・ガラス）ほど暖かく光らせる（窓枠の濃い木はあまり光らない）。窓の一部は消えたまま
const TOWN_WINDOWS = {
  'house_a_narrow.webp': [[112, 140, 162, 190], [112, 270, 160, 318], [172, 404, 196, 448]],
  'house_b_sideroof.webp': [[243, 95, 273, 125], [110, 180, 150, 228], [240, 180, 278, 228], [370, 180, 410, 228], [296, 310, 414, 388]],
  'house_c_stepgable.webp': [[120, 120, 145, 148], [215, 120, 240, 148], [62, 243, 88, 278], [167, 243, 193, 278], [270, 243, 296, 278], [62, 390, 88, 422], [272, 390, 298, 422]],
  'house_d_workshop.webp': [[145, 170, 225, 218], [285, 170, 365, 218]],
  'house_e_archway.webp': [[105, 148, 150, 200], [205, 135, 325, 195], [377, 148, 418, 200], [98, 305, 162, 370], [238, 320, 266, 345]],
  'house_f_corner.webp': [[92, 202, 146, 252], [248, 202, 302, 252], [372, 203, 424, 262], [248, 350, 336, 405]],
  'house_home_2f.webp': [[100, 182, 162, 240], [285, 182, 345, 240], [250, 358, 330, 420]],
  'house_merchant_3f.webp': [[170, 98, 210, 140], [150, 222, 232, 270], [66, 218, 104, 280], [280, 218, 318, 280], [130, 380, 250, 480]],
  // 村の家・店の上の階・宿（2026-12-07 自動改善。ここだけ夜も窓が暗かった）。品物のならぶ店の窓は、閉店後なので灯さない
  'village_house_a.webp': [[112, 184, 149, 226], [366, 184, 405, 226]],
  'village_house_b.webp': [[98, 190, 129, 232], [203, 186, 257, 230], [289, 103, 311, 128]],
  'village_house_c.webp': [[78, 212, 104, 251], [316, 209, 393, 258]],
  'shop_bakery.webp': [[104, 154, 165, 214], [268, 154, 330, 214], [210, 76, 235, 102]],
  'shop_cloth.webp': [[133, 156, 184, 210], [262, 156, 312, 210]],
  'shop_eatery.webp': [[90, 152, 150, 212], [278, 154, 339, 217]],
  'shop_general.webp': [[177, 129, 255, 196]],
  'shop_herbal.webp': [[165, 156, 211, 218], [223, 156, 270, 218]],
  'shop_repair.webp': [[153, 164, 226, 229]],
  'shop_transport.webp': [[124, 138, 178, 200], [279, 138, 333, 200]],
  'shop_travel.webp': [[101, 154, 135, 202], [270, 149, 329, 212]],
  'inn_silver_deer.webp': [[92, 130, 138, 188], [213, 126, 299, 186], [372, 130, 419, 188], [92, 236, 138, 292], [213, 231, 299, 290], [372, 236, 419, 292]],
};
// 夜もあいている所の1階（2026-12-11 779-578）：宿の左右の窓と開いた入口、食堂の店の窓。光が前の道にこぼれる。4つ目まで絵の画素 [左, 上, 右, 下]、5つ目 1＝桟のない入口、2＝品物の見える店の窓（絵も灯す。宿の1階は、くりぬきの奥がもとから明るい）
const OPEN_FRONTS = { 'inn_silver_deer.webp': [[62, 362, 138, 440], [215, 350, 300, 480, 1], [372, 362, 448, 440]], 'shop_eatery.webp': [[203, 349, 362, 402, 2]] };
// 家と店の絵の、戸口の小さなランタン（絵の画素 [x, y]。2026-12-07 自動改善）。3つ目が 1 は鍛冶屋の炉の火（大きく、赤い）。夜だけ灯る
const TOWN_LAMPS = {
  'house_home_2f.webp': [[66, 367]], 'house_b_sideroof.webp': [[247, 326]], 'house_f_corner.webp': [[84, 365]], 'inn_silver_deer.webp': [[165, 372], [345, 372]],
  'shop_bakery.webp': [[256, 337]], 'shop_eatery.webp': [[57, 338]], 'shop_general.webp': [[95, 315]], 'shop_herbal.webp': [[245, 345]], 'shop_transport.webp': [[279, 369]], 'shop_travel.webp': [[53, 336]],
  'shop_repair.webp': [[279, 347], [123, 407, 1]],
};
// 時計塔の文字盤（2026-12-07 自動改善）：絵（clock_tower.webp、265×768）の文字盤の中心と、ふちの内側の半径（画素）
const CLOCK = { x: 133, y: 253, r: 45, start: 608 }; // start：絵の針と同じ 10時8分（昼は朝の10時、夜は夜の10時として合う）
/** 針を消した文字盤の絵：針の暗い画素を、中心のまわりに回した所の明るい画素でうめる @param {HTMLImageElement} im */
function clockFaceCanvas(im) {
  const R = CLOCK.r, n = R * 2;
  return canvas(n, n, (g) => {
    g.drawImage(im, CLOCK.x - R, CLOCK.y - R, n, n, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n), s = new Uint8ClampedArray(d.data), lum = (/** @type {number} */ x, /** @type {number} */ y) => { const k = (y * n + x) * 4; return s[k] + s[k + 1] + s[k + 2]; };
    const dark = (/** @type {number} */ x, /** @type {number} */ y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (x + i >= 0 && y + j >= 0 && x + i < n && y + j < n && Math.hypot(x + i - R, y + j - R) < R - 1 && lum(x + i, y + j) < 540) return true; return false; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = (y * n + x) * 4, dx = x - R, dy = y - R, q = Math.hypot(dx, dy); if (q >= R) { d.data[k + 3] = 0; continue; }
      if (!dark(x, y)) continue;
      const q2 = Math.max(q, 12); // まん中の軸は、少し外の色でうめる
      for (let a = 1; a < 12; a++) { const t = Math.atan2(dy, dx) + a * 0.5236, u = Math.round(R + Math.cos(t) * q2), v = Math.round(R + Math.sin(t) * q2); if (u < 0 || v < 0 || u >= n || v >= n || dark(u, v)) continue; const m = (v * n + u) * 4; d.data[k] = s[m]; d.data[k + 1] = s[m + 1]; d.data[k + 2] = s[m + 2]; break; }
    }
    g.putImageData(d, 0, 0);
  });
}
/** 時計塔の部屋の振り子（bob＝丸いしんちゅうのおもり）と、綱で下がる石のおもり。上のはしが支点 @param {boolean} bob */
const clockWeightCanvas = (bob) => canvas(128, 640, (g, W, H) => {
  const cx = W / 2; g.lineJoin = 'round'; g.strokeStyle = '#4a3020';
  if (bob) {
    const rod = g.createLinearGradient(cx - 6, 0, cx + 6, 0); rod.addColorStop(0, '#7a5432'); rod.addColorStop(0.4, '#b98a58'); rod.addColorStop(1, '#6a4628'); g.fillStyle = rod; g.fillRect(cx - 5, 0, 10, H - 96); g.lineWidth = 2; g.strokeRect(cx - 5, -4, 10, H - 92);
    const y = H - 60, d = g.createRadialGradient(cx - 18, y - 20, 4, cx, y, 56); d.addColorStop(0, '#f6dfa0'); d.addColorStop(0.45, '#d0a050'); d.addColorStop(1, '#8a5a28');
    g.fillStyle = d; g.beginPath(); g.arc(cx, y, 54, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); g.globalAlpha = 0.5; g.lineWidth = 2; g.beginPath(); g.arc(cx, y, 43, 0, 7); g.stroke(); g.globalAlpha = 1;
  } else {
    g.fillStyle = '#b09468'; g.fillRect(cx - 4, 0, 8, H - 130); g.lineWidth = 1.5; for (let y = 0; y < H - 130; y += 9) { g.beginPath(); g.moveTo(cx - 4, y + 7); g.lineTo(cx + 4, y); g.stroke(); } // より合わせた綱
    const st = g.createLinearGradient(cx - 34, 0, cx + 34, 0); st.addColorStop(0, '#a89c8e'); st.addColorStop(0.35, '#c8bcac'); st.addColorStop(1, '#74685c');
    g.fillStyle = st; g.beginPath(); g.roundRect(cx - 34, H - 122, 68, 116, 10); g.fill(); g.lineWidth = 3; g.stroke(); g.fillStyle = '#5c4a3c'; for (const y of [H - 102, H - 34]) g.fillRect(cx - 35, y, 70, 9);
    g.lineWidth = 5; g.beginPath(); g.arc(cx, H - 130, 9, 0, 7); g.stroke();
  }
});
/** 寝室の壁かけの絵（2026-12-11 自動改善。美術室の絵が届くまでのつなぎ）。cloth＝織りの布、drawings＝子どもが描いた絵3まい @param {'cloth' | 'drawings'} kind @param {number} n 色と模様の番号 */
const WALL_ART_SIZE = { cloth: [1.5, 1.2], drawings: [2.1, 0.95] };
const wallArtCanvas = (kind, n) => canvas(WALL_ART_SIZE[kind][0] * 256, WALL_ART_SIZE[kind][1] * 256, (g, W, H) => {
  g.lineJoin = g.lineCap = 'round'; const ink = '#6b5140';
  if (kind === 'cloth') {
    const [c1, c2, c3] = [['#7f9468', '#c08a4a', '#a8604a'], ['#6f7fa6', '#c9a35a', '#8f6f8f'], ['#a8604a', '#7f9468', '#c9a35a'], ['#8a7496', '#6f8f94', '#c08a4a']][n % 4], x0 = W * 0.1, x1 = W * 0.9, y0 = H * 0.2, y1 = H * 0.86, cw = x1 - x0, ch = y1 - y0;
    g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.14, H * 0.18); g.lineTo(W / 2, H * 0.03); g.lineTo(W * 0.86, H * 0.18); g.stroke(); // つりひも
    g.fillStyle = '#efe2c6'; g.fillRect(x0, y0, cw, ch);
    for (const [t, h, c] of [[0.05, 0.07, c1], [0.15, 0.03, c2], [0.82, 0.03, c2], [0.88, 0.07, c1]]) { g.fillStyle = c; g.fillRect(x0, y0 + ch * t, cw, ch * h); }
    for (let i = 0; i < 5; i++) { // まん中の模様：ひし形・花・木
      const cx = x0 + cw * (i + 0.5) / 5, cy = y0 + ch * 0.5, r = cw * 0.075, m = Math.floor(n / 4 + n) % 3; g.fillStyle = i % 2 ? c2 : c3;
      if (m === 0) { for (const [k, c] of /** @type {[number, string][]} */ ([[1.5, i % 2 ? c1 : c3], [0.95, '#efe2c6'], [0.5, c2]])) { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r * k * 1.5); g.lineTo(cx + r * k * 0.85, cy); g.lineTo(cx, cy + r * k * 1.5); g.lineTo(cx - r * k * 0.85, cy); g.fill(); } }
      else if (m === 1) { for (let q = 0; q < 6; q++) { g.beginPath(); g.ellipse(cx + Math.cos(q * 1.047) * r * 0.7, cy - r * 0.4 + Math.sin(q * 1.047) * r * 0.7, r * 0.42, r * 0.42, 0, 0, 7); g.fill(); } g.fillStyle = '#efe2c6'; g.beginPath(); g.arc(cx, cy - r * 0.4, r * 0.32, 0, 7); g.fill(); g.strokeStyle = c1; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy + r * 0.8); g.lineTo(cx, cy + r * 2); g.stroke(); }
      else { g.fillStyle = i % 2 ? c1 : c3; for (const k of [0, 0.8, 1.6]) { g.beginPath(); g.moveTo(cx, cy + r * (k - 2)); g.lineTo(cx + r * (0.5 + k * 0.28), cy + r * (k - 0.7)); g.lineTo(cx - r * (0.5 + k * 0.28), cy + r * (k - 0.7)); g.fill(); } g.fillStyle = ink; g.fillRect(cx - 4, cy + r * 0.9, 8, r * 0.8); }
    }
    g.globalAlpha = 0.16; g.strokeStyle = '#5a4636'; g.lineWidth = 1; for (let y = y0; y < y1; y += 5) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } for (let x = x0; x < x1; x += 7) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } g.globalAlpha = 0.3; g.fillStyle = '#b9ab98'; g.fillRect(x0, y0, cw, ch); g.globalAlpha = 1; // 織り目と、家具の水彩になじむ色あせ
    g.strokeStyle = '#d8c6a2'; g.lineWidth = 3; for (let x = x0 + 4; x < x1; x += 11) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + ((x * 7) % 5) - 2, y1 + H * 0.085); g.stroke(); } // ふさ
    g.strokeStyle = ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, cw, ch); g.fillStyle = '#8a6a4e'; g.beginPath(); g.roundRect(W * 0.04, H * 0.165, W * 0.92, H * 0.05, 6); g.fill(); g.stroke();
    return;
  }
  const line = (/** @type {string} */ c, /** @type {number[]} */ pts, w = 5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
  const ring = (/** @type {string} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, w = 5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0.3, 6.7); g.stroke(); };
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(W * (0.18 + i * 0.32), H * [0.5, 0.56, 0.48][i]); g.rotate([-0.07, 0.04, 0.08][(i + n) % 3]);
    const w = W * 0.135, h = H * 0.4; g.fillStyle = ['#f8eed8', '#f4ead2', '#faf2e0'][i]; g.fillRect(-w, -h, w * 2, h * 2); g.strokeStyle = '#a58c70'; g.lineWidth = 2.5; g.strokeRect(-w, -h, w * 2, h * 2);
    const k = (i + n) % 4;
    if (k === 0) { line('#b0583e', [-36, 44, -36, 4, 0, -30, 36, 4, 36, 44, -36, 44]); line('#6f7fa6', [-8, 44, -8, 18, 10, 18, 10, 44]); ring('#d8982e', 38, -54, 12); for (let q = 0; q < 6; q++) line('#d8982e', [38 + Math.cos(q) * 18, -54 + Math.sin(q) * 18, 38 + Math.cos(q) * 26, -54 + Math.sin(q) * 26], 4); } // 家とおひさま
    else if (k === 1) { ring('#5c4a3c', 0, -18, 26); line('#5c4a3c', [-22, -32, -24, -56, -6, -43]); line('#5c4a3c', [22, -32, 24, -56, 6, -43]); ring('#5c4a3c', 0, 36, 30); line('#5c4a3c', [28, 48, 48, 34, 46, 12]); for (const d of [-9, 9]) ring('#5c4a3c', d, -22, 2, 4); line('#b0583e', [-7, -8, 0, -4, 7, -8], 4); } // ねこ
    else if (k === 2) { line('#6f8f5a', [0, 72, 2, 10]); line('#6f8f5a', [2, 46, 24, 32]); line('#6f8f5a', [2, 54, -22, 42]); for (let q = 0; q < 6; q++) ring('#c0607a', Math.cos(q * 1.047) * 22, -18 + Math.sin(q * 1.047) * 22, 11); ring('#d8982e', 0, -18, 8, 7); } // 花
    else { for (const [x, y, r] of [[-20, -38, 20], [26, -8, 14], [-12, 34, 16]]) line('#d8982e', Array.from({ length: 11 }, (_, q) => [x + Math.cos(q * 2.513 - 1.57) * r, y + Math.sin(q * 2.513 - 1.57) * r]).flat(), 4); line('#6f7fa6', [-48, 72, -20, 64, 8, 72, 44, 62]); } // 星
    g.fillStyle = '#8a5a48'; g.beginPath(); g.arc(0, -h + 10, 6, 0, 7); g.fill(); g.restore(); // 木のびょう
  }
});
/** 時計塔の歯車。歯の大きさ（GEAR_M）がそろっているので、大きさのちがう歯車どうしがかみ合う @param {number} n 歯の数 */
const GEAR_M = 0.06, gearSize = (/** @type {number} */ n) => (n / 2 + 1) * GEAR_M * 2 * 1.04; // 絵の一辺（歯の先まで＋少しのふち）
const clockGearCanvas = (/** @type {number} */ n) => canvas(384, 384, (g, W) => {
  const u = W / gearSize(n) * GEAR_M, R = n / 2 * u, c = W / 2; g.translate(c, c); g.lineJoin = 'round';
  g.beginPath(); for (let i = 0; i < n; i++) for (const [a, d] of [[-0.3, -1], [-0.17, 0.9], [0.17, 0.9], [0.3, -1]]) { const t = (i + a) / n * Math.PI * 2; g.lineTo(Math.cos(t) * (R + d * u), Math.sin(t) * (R + d * u)); } g.closePath();
  const hub = Math.max(u * 1.5, R * 0.2), rim = R - u * 2.4, sp = n > 14 ? 6 : 4; // 輪のあいだを、うでを残してくりぬく
  for (let i = 0; i < sp; i++) { const a0 = (i + 0.14) / sp * Math.PI * 2, a1 = (i + 0.86) / sp * Math.PI * 2; g.moveTo(Math.cos(a0) * rim, Math.sin(a0) * rim); g.arc(0, 0, rim, a0, a1); g.arc(0, 0, hub * 1.35, a1 - 0.1, a0 + 0.1, true); g.closePath(); }
  const b = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.15); b.addColorStop(0, '#dcc594'); b.addColorStop(0.55, '#b3905c'); b.addColorStop(1, '#8a6844'); g.fillStyle = b; g.fill('evenodd'); g.lineWidth = 3; g.strokeStyle = '#4a3020'; g.stroke();
  g.globalAlpha = 0.45; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R - u * 1.5, 0, 7); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = '#6a4628'; g.beginPath(); g.arc(0, 0, hub * 0.5, 0, 7); g.fill(); g.stroke();
});
/** 針（下が軸、上が先） @param {number} w @param {number} h */
const clockHandCanvas = (w, h) => canvas(w, h, (g) => { g.fillStyle = '#4a3328'; g.beginPath(); g.moveTo(w * 0.36, h); g.lineTo(w * 0.36, h * 0.35); g.lineTo(w * 0.14, h * 0.26); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.86, h * 0.26); g.lineTo(w * 0.64, h * 0.35); g.lineTo(w * 0.64, h); g.closePath(); g.fill(); });
/** 夜、この窓は灯っているか。町の家は5つに1つくらい消えている。窓の少ない村の家は、消えると空き家に見えたので全部灯す（2026-12-08） @param {string} file @param {number} seed @param {number} i */
const winLit = (file, seed, i) => file.startsWith('village_') || ((seed * 7 + i * 13) % 5) !== 0;
/** 窓の明かりの絵（emissiveMap）。窓の外は黒 @param {HTMLCanvasElement} c 家の絵を描いた板のキャンバス @param {string} file @param {number} seed */
const glowMemo = new Map();
function windowGlow(c, file, seed) {
  const rects = TOWN_WINDOWS[file]; if (!rects) return null;
  const im = TOWN_IMG?.[file]; if (!im) return null;
  /* 灯る窓の組み合わせは seed を5で割った余りで決まる（winLit）。同じ家の絵・同じ大きさ・同じ余りなら、同じ窓あかりを使い回す（広場では同じ家の絵が何軒もあり、毎回読み直していた。2026-12-09 重さの点検10） */
  const gk = `${file}|${c.width}x${c.height}|${file.startsWith('village_') ? 'all' : (seed * 7) % 5}`;
  if (glowMemo.has(gk)) return glowMemo.get(gk);
  const made = windowGlowMake(c, file, seed, rects, im); glowMemo.set(gk, made); return made;
}
/** @param {HTMLCanvasElement} c @param {string} file @param {number} seed @param {number[][]} rects @param {HTMLImageElement} im */
function windowGlowMake(c, file, seed, rects, im) {
  const sx = c.width / im.naturalWidth, sy = c.height / im.naturalHeight;
  /* 灯す窓のまわりだけを読み書きする（前は家の絵の全体を2回読み出していた。広場に初めて入るとき合わせて約100ms。2026-12-09 重さの点検） */
  const box = rects.map((r, i) => winLit(file, seed, i) ? [Math.max(0, Math.floor(r[0] * sx)), Math.max(0, Math.floor(r[1] * sy)), Math.min(c.width, Math.ceil(r[2] * sx)), Math.min(c.height, Math.ceil(r[3] * sy))] : null).filter((q) => q && q[2] > q[0] && q[3] > q[1]);
  const bx = box.length ? Math.min(...box.map((q) => q[0])) : 0, by = box.length ? Math.min(...box.map((q) => q[1])) : 0, bw = box.length ? Math.max(...box.map((q) => q[2])) - bx : 0, bh = box.length ? Math.max(...box.map((q) => q[3])) - by : 0;
  const src = bw && bh ? c.getContext('2d').getImageData(bx, by, bw, bh).data : new Uint8ClampedArray(0);
  return canvas(c.width, c.height, (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); if (!bw || !bh) return;
    const out = g.createImageData(bw, bh), d = out.data; for (let k = 3; k < d.length; k += 4) d[k] = 255;
    // 作者「まどわくだけあかるいだけで変」（2026-11-22）：明るさで選ぶと、窓まわりの白い壁や枠が光っていた。
    // 窓の内側だけ（四方を少し内へ）を、色の薄い所（ガラス・カーテン）は同じ暖かい色でむらなく灯し、色の濃い木（枠・桟・鎧戸）は暗いままにする。ふちはやわらかく
    rects.forEach((r, i) => {
      if (!winLit(file, seed, i)) return;
      const iw = (r[2] - r[0]) * 0.1, ih = (r[3] - r[1]) * 0.1;
      const x0 = Math.floor((r[0] + iw) * sx), y0 = Math.floor((r[1] + ih) * sy), x1 = Math.ceil((r[2] - iw) * sx), y1 = Math.ceil((r[3] - ih) * sy);
      const fx = Math.max(1, (x1 - x0) * 0.18), fy = Math.max(1, (y1 - y0) * 0.18);
      for (let y = Math.max(by, y0); y < Math.min(by + bh, y1); y++) for (let x = Math.max(bx, x0); x < Math.min(bx + bw, x1); x++) {
        const k = ((y - by) * bw + (x - bx)) * 4; if (src[k + 3] < 90) continue;
        const R = src[k], G = src[k + 1], B = src[k + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B);
        const sat = mx ? (mx - mn) / mx : 0, lum = (R + G + B) / 765;
        const glass = Math.min(1, Math.max(0, (0.42 - sat) / 0.22)) * Math.min(1, Math.max(0, (lum - 0.12) / 0.15)); // 色が薄い（濃い木でない）・真っ黒でない
        const edge = Math.min(1, (x - x0 + 1) / fx, (x1 - x) / fx, (y - y0 + 1) / fy, (y1 - y) / fy);
        const v = glass * (0.55 + 0.45 * edge);
        d[k] = 255 * v; d[k + 1] = 150 * v; d[k + 2] = 55 * v; // 白いカーテンに重ねても白く飛ばないよう、濃いめの橙
      }
    });
    g.putImageData(out, bx, by);
    for (const r of OPEN_FRONTS[file] ?? []) if (r[4] === 2) { // あいている店の窓：棚も品物も、ランプに照らされた色でそのまま見せる（ふちはやわらかく）
      const x0 = Math.round(r[0] * sx), y0 = Math.round(r[1] * sy), w = Math.round((r[2] - r[0]) * sx), h = Math.round((r[3] - r[1]) * sy); if (w < 4 || h < 4) continue;
      const s2 = c.getContext('2d').getImageData(x0, y0, w, h), e = s2.data; for (let k = 0; k < e.length; k += 4) { const x = (k / 4) % w, y = Math.floor(k / 4 / w), v = Math.min(1, (x + 1) / (w * 0.06), (w - x) / (w * 0.06), (h - y) / (h * 0.12)) * (0.75 - 0.25 * y / h); e[k] = e[k] * 0.9 * v + 40 * v; e[k + 1] = e[k + 1] * 0.72 * v + 20 * v; e[k + 2] = e[k + 2] * 0.42 * v; e[k + 3] = 255; }
      g.putImageData(s2, x0, y0); }
  });
}
/**
 * 板の名前に合う町の絵があれば、板の大きさのキャンバスに描いて返す。
 * 家（house-*・inn-*）は横いっぱいにして、高さは絵の形から（家ごとに屋根の高さが変わる）。
 * 吊るすもの（sign-*・awning-*・herbs）は板の上のほうに、それ以外は地面に立てて、形を変えずに入れる
 */
const SHOW_H = { tree: 6, 'tree-small': 2.8, stall: 3.2, 'flower-stall': 3.2, pine: 6, 'dungeon-gate': 5.2 }; // pine・dungeon-gate：森の元絵 v01（2026-11-23。木は約6マス、門の口がキャラより高い）
/** @type {Map<string, {c: HTMLCanvasElement, tex: any}>} */ const BOARD_ART = new Map();
/** 板の絵とテクスチャを、key（絵のファイルと形）ごとに1枚だけ作って使い回す。描きかえる板（扉を切り抜く家）には使わない @param {string} key @param {() => HTMLCanvasElement} draw */
function boardArt(key, draw) { let a = BOARD_ART.get(key); if (!a) { const c = draw(); a = { c, tex: texOf(c) }; BOARD_ART.set(key, a); } return { c: a.c, tex: a.tex }; }
/** 絵の下の透明な余白の割合（足もとを地面につけるため。絵ごとに一度だけ数える） @param {HTMLImageElement} im */
const padMemo = new WeakMap();
function bottomPad(im) {
  if (padMemo.has(im)) return padMemo.get(im);
  let pad = 0;
  try { // 下の 1/4 だけ読み、見つからなければ 1/2・全部と広げる（絵の全体を読むより速い。2026-12-10 重さの点検：40枚 197→32ms・同じ値）
    const w = im.naturalWidth, h = im.naturalHeight; pad = (h - 1) / h;
    find: for (let hh = Math.max(1, Math.ceil(h / 4)); ; hh = Math.min(h, hh * 2)) { const y0 = h - hh, d = canvas(w, hh, (g) => g.drawImage(im, 0, y0, w, hh, 0, 0, w, hh)).getContext('2d').getImageData(0, 0, w, hh).data;
      for (let y = hh - 1; y >= 0; y--) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 100) { if (y0 + y > 0) pad = (h - 1 - (y0 + y)) / h; break find; }
      if (hh >= h) break; }
  } catch { pad = 0; }
  padMemo.set(im, pad); return pad;
}
/* 家の絵は、夜の窓あかりを作るときに窓のまわりを読み出す（windowGlowMake）。ふつうのキャンバスは絵がGPUにあり、読み出すたびに待たされる（ノルン広場の夜で17回・約35ms）。読み出す前提のキャンバスにしておくと、すぐ読める（2026-12-10 779-428 重さの点検16回め。扉の切り抜きは約7ms重くなるが、合わせて約30ms軽い） */
const GLOW_READ = { willReadFrequently: true };
const ivySize = (/** @type {string} */ name) => (name === 'third-wall' ? 0.55 : 1);
const ivySeed = (/** @type {any} */ it) => 41 + Math.round(it.x * 7) + Math.round((it.standH >= 7 ? it.ivy?.[0] ?? 0 : 0) * 3); // 高い城壁は、どの地図でも同じ x に立つので、房の場所でも変える
function townBoardCanvas(name, b, it, read = true) { // read：あとで窓あかりのために絵を読み出すか（夜だけ。昼はGPUのふつうのキャンバスの方が、扉の切り抜きが軽い。779-438）
  const cfg = TOWN_CFG, imgs = TOWN_IMG; if (!cfg || !imgs) return null;
  let file = it.art || cfg.boards?.[name]; // it.art：地図で家の絵を決めているとき
  if (!file && /^house-/.test(name)) file = cfg.boards?.['house-*'];
  if (Array.isArray(file)) file = file[Math.abs((it.x * 131 + it.y * 37 + 7) | 0) % file.length]; // 家は位置で選ぶ（開き直しても同じ）
  const im = file && imgs[file]; if (!im) return null;
  const ar = im.naturalHeight / im.naturalWidth;
  if (/^(house-|inn-)/.test(name)) {
    // ドアの高さをキャラにそろえる（2026-11-23 作者「家のドアとキャラの大きさを同じくらいに」）：townArt.doors[絵].h＝ドアの高さ（絵の高さに対する割合）、doorH＝そろえる高さ（マス）。
    // 絵の幅は足もとの幅と少し違ってよい（足もとの真ん中にそろえる）
    const df = cfg.doors?.[file]?.h, doorH = cfg.doorH;
    const h = df && doorH ? doorH / df : b.w * ar, w = h / ar; return { w, h, file, c: canvas(w * PX, h * PX, (g, W, H) => g.drawImage(im, 0, 0, W, H), read ? GLOW_READ : undefined) };
  }
  // 見せる高さ（マス）が決まっている物は、絵の形のまま、足もとより大きく描く（木の枝や屋台の屋根は、足もと＝ぶつかる所より広がる）。
  // キャラの背は約2.5マス（2026-11-23 作者「植木などのサイズを確認してほしい」：街路樹が2.6マス＝キャラとほぼ同じ、小さな木は0.9マスだった）
  // 元の絵の細かさを生かして描く（2026-12-08 自動改善：1マス48ドットだと、手前の荷車の布がカクカクに荒れて見えた）。
  // 同じ絵・同じ形の板は、描いた絵とテクスチャを1枚で使い回す（boardArt）。前は木1本ごとに別の絵を作っていて、森では140枚あった
  const fine = (/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ artW) => (w * h > 14 || window.matchMedia?.('(pointer: coarse)').matches ? PX : Math.max(PX, Math.min(PX * 2.5, im.naturalWidth / artW)));
  const showH = it.showH ?? SHOW_H[name];
  if (showH) { const h = showH, w = h / ar, pb = bottomPad(im), k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)); return { w, h, ...boardArt(im.src, () => canvas(im.naturalWidth * k, im.naturalHeight * k, (g, W, H) => g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * (1 - pb), 0, H * pb, W, H * (1 - pb)))) }; } // 絵の下の透明な余白を詰めて、足もとを地面につける（2026-11-25 サニー「ちょっと浮いている」）
  if (/^(town-wall|third-wall)$/.test(name)) { // 壁（2026-11-26 美術・演出室の骨格の絵）：横につながる絵を、板の高さに合わせて横にくり返して張る（引き伸ばさない）
    return { h: b.h, artH: b.h, c: canvas(b.w * PX, b.h * PX, (g, W, H) => { const tw = H / ar; for (let x = 0; x < W; x += tw) g.drawImage(im, Math.round(x), 0, Math.ceil(tw), H); if (it.ivy) rampartAge(g, W, H, imgs[cfg.boards?.['wall-ivy']], ivySeed(it), it.ivy.map((/** @type {number} */ c) => c / b.w), ivySize(name)); /* 年月のあととつた（779-594） */ }) };
  }
  const hang = /^(sign-|awning-|herbs$|laundry|bunting|lantern-string|flag-string|lantern-iron|festival-banner|flower-garland|nw_herbs_rack|se_laundry|nw_tool_sign_landmark|se_bread_sign_landmark|sw_boot_sign_landmark|sw_inn_cup_sign)/.test(name); // laundry：路地に渡した洗濯ひも（2026-11-25）。祭りの飾り（小旗・提灯・垂れ幕・花輪）も板の上のはしから吊るす
  const artH = hang ? b.h : Math.min(b.h, b.w * ar); // 絵が見えている高さ（マス）。板が高くても、絵は下に低く描かれることがある（花壇など）
  const px = fine(b.w, b.h, Math.min(b.w, b.h / ar));
  return { h: b.h, artH, ...boardArt(`${im.src}|${name}|${b.w}|${b.h}`, () => canvas(b.w * px, b.h * px, (g, W, H) => {
    let w = W, h = W * ar; if (h > H) { h = H; w = H / ar; }
    if (hang && /^awning-/.test(name)) { w = W; h = Math.min(H * 0.45, W * ar); } // 庇は横いっぱい
    const pb = hang ? 0 : bottomPad(im); g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * (1 - pb), (W - w) / 2, hang ? 0 : H - h * (1 - pb), w, h * (1 - pb)); // 立てる物は、絵の下の透明な余白を詰めて足もとを地面に
  })) };
}
/**
 * 入れる家の扉を切り抜く（2026-11-23 作者「ドアを切り取って開くようにできるかい？」）。
 * 家の絵の扉の所を暗い入口（奥にほのかな灯り）に塗りかえ、扉だけの絵（まわりは透明）を返す。cut は townArt.doors[絵].cut（割合）
 * @returns {{c: HTMLCanvasElement, x0:number, x1:number, y0:number, y1:number, hinge:string}|null}
 */
function cutDoor(townC, im, cut) {
  if (!townC || !im || !cut) return null;
  const W = townC.c.width, H = townC.c.height;
  const x0 = cut.x0 * W, x1 = cut.x1 * W, y0 = cut.y0 * H, y1 = cut.y1 * H, ar = cut.arch * H, dw = x1 - x0, dh = y1 - y0;
  const shape = (/** @type {CanvasRenderingContext2D} */ g, ox, oy) => { g.beginPath(); g.moveTo(x0 - ox, y1 - oy); g.lineTo(x0 - ox, y0 + ar - oy); g.ellipse((x0 + x1) / 2 - ox, y0 + ar - oy, dw / 2, ar, 0, Math.PI, 0); g.lineTo(x1 - ox, y1 - oy); g.closePath(); };
  // 扉の絵（元の絵から、扉の形で切り出す）
  const door = canvas(Math.ceil(dw), Math.ceil(dh), (g) => { shape(g, x0, y0); g.clip(); g.drawImage(townC.c, -x0, -y0); });
  if (cut.hole) { // 入口（と窓のガラス）をくりぬく。くりぬいた所を白で描いた mask（家の絵と同じ大きさ）も返す
    const g2 = townC.c.getContext('2d'), mask = canvas(W, H, (mg) => { mg.fillStyle = '#fff'; shape(mg, 0, 0); mg.fill(); });
    g2.save(); g2.globalCompositeOperation = 'destination-out'; shape(g2, 0, 0); g2.fill(); g2.restore();
    const mg = mask.getContext('2d');
    for (const wd of cut.windows || []) { // 窓：ガラスの所をくりぬき、木の格子を描きなおす（2026-11-23 作者「この窓の部分もくりぬいて」。元の格子を残すと、切れぎれの黒い点になった）
      const wx0 = wd.x0 * W, wx1 = wd.x1 * W, wy0 = wd.y0 * H, wy1 = wd.y1 * H, war = (wd.arch || 0) * H, ww = wx1 - wx0, wh = wy1 - wy0;
      const wshape = (/** @type {CanvasRenderingContext2D} */ c) => { c.beginPath(); c.moveTo(wx0, wy1); c.lineTo(wx0, wy0 + war); c.ellipse((wx0 + wx1) / 2, wy0 + war, ww / 2, Math.max(1, war), 0, Math.PI, 0); c.lineTo(wx1, wy1); c.closePath(); };
      g2.save(); g2.globalCompositeOperation = 'destination-out'; wshape(g2); g2.fill(); g2.restore();
      mg.save(); mg.fillStyle = '#fff'; wshape(mg); mg.fill(); mg.restore();
      g2.save(); wshape(g2); g2.clip(); g2.fillStyle = wd.bar || '#4e321e'; const bw = Math.max(2, ww * 0.035); // 格子：縦3本・横2本と、まわりの枠
      for (const f of [0.25, 0.5, 0.75]) g2.fillRect(wx0 + ww * f - bw / 2, wy0, bw, wh);
      for (const f of [0.36, 0.68]) g2.fillRect(wx0, wy0 + wh * f - bw / 2, ww, bw);
      g2.lineWidth = bw * 1.4; g2.strokeStyle = wd.bar || '#4e321e'; wshape(g2); g2.stroke(); g2.restore();
    }
    return { c: door, x0: cut.x0, x1: cut.x1, y0: cut.y0, y1: cut.y1, hinge: 'none', hole: true, mask };
  }
  // 暗い入口（奥の床にほのかな暖かい灯り）：扉が開くあいだだけ、家の絵の前に出す。家の絵には、もとの扉を残す
  // （2026-12-07：家の絵に暗い入口を描きこんでいたので、手前の家が透けると、入口だけが黒く残って見えた）
  const dark = canvas(Math.ceil(dw), Math.ceil(dh), (g) => { g.translate(-x0, -y0); shape(g, 0, 0); g.clip();
  const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#120a06'); gr.addColorStop(0.7, '#2a1a0e'); gr.addColorStop(1, '#5a3a1c');
  g.fillStyle = gr; g.fillRect(x0, y0, dw, dh);
  const gl = g.createRadialGradient((x0 + x1) / 2, y1, 1, (x0 + x1) / 2, y1, dw * 0.9); gl.addColorStop(0, 'rgba(255,190,110,.45)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = gl; g.fillRect(x0, y0, dw, dh);
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = Math.max(1, dw * 0.05); shape(g, 0, 0); g.stroke(); // 戸口のふちの影
  });
  return { c: door, dark, x0: cut.x0, x1: cut.x1, y0: cut.y0, y1: cut.y1, hinge: cut.double ? 'both' : cut.hinge || 'right' }; // both＝両開き（2026-11-24 作者「家はいる時でる時扉を開くように」）
}
/** 地面の模様（町の絵）。size＝絵1枚が覆うマス数 @returns {CanvasPattern|null} */
function townPattern(g, key, T, size) {
  const file = TOWN_CFG?.ground?.[key], im = file && TOWN_IMG?.[file]; if (!im) return null;
  const p = g.createPattern(im, 'repeat'); if (!p) return null;
  p.setTransform(new DOMMatrix().scale((size * T) / im.naturalWidth, (size * T) / im.naturalHeight)); return p;
}
/**
 * 本の見開きの大きさ（マス）。どのエリアでも縦横の比率を同じにする（2026-11-23 作者「エリアごとに広さが違うから、本の形が一瞬で変わるのもなんとかしたい、広さは別だけれど、縦横の比率を同じに」）。
 * 地図は見開きの真ん中に置き、まわりはページの余白（何も描いていない紙）
 */
const BOOK_ASPECT = 1.6;
function bookSize(map) { const W = map.width, H = map.height; return { BW: Math.max(W, H * BOOK_ASPECT), BH: Math.max(H, W / BOOK_ASPECT) }; }
// 描いた絵の取りおき（2026-11-25：宿から通りへ出るたびに、同じページ・同じ家の絵を描きなおして0.3秒ほど止まっていた）。中身はマップと届いた絵だけで決まるので使い回せる
const PAGE_CACHE = new Map(), BOARD_CACHE = new Map(), blurMemo = new WeakMap();
function pageCanvas(map) {
  const key = `${map.id}|${!!BOOK_IMG.paper_page}|${!!TOWN_IMG}`;
  let c = PAGE_CACHE.get(key); if (!c) { c = pageCanvasNew(map); PAGE_CACHE.set(key, c); } return c;
}
function pageCanvasNew(map) { // 羊皮紙のページ（見開きの大きさ）。真ん中に地図（うすいインクで石畳と入口のしるし。ページに描かれた町の地図のように）
  const T = 32, { BW, BH } = bookSize(map), PW = Math.round(BW * T), PH = Math.round(BH * T);
  const mc = mapCanvas(map, T), ox = Math.round((PW - mc.width) / 2), oy = Math.round((PH - mc.height) / 2);
  return canvas(PW, PH, (g) => {
    const R = rnd(3); g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, PW, PH); if (BOOK_IMG.paper_page) fillTiled(g, BOOK_IMG.paper_page, PW, PH, 0.75); // 届いた紙の絵（2026-11-24 美術・演出室）
    if (map.kind === 'exterior' && map.stage?.townArt && oy >= T) g.drawImage(groundWash(map, mc, T, oy), ox, oy + mc.height - T); // 手前の余白へ、地面の絵を水彩のにじみのように溶かす
    if (map.kind === 'exterior' && map.stage?.townArt && ox >= T) { const sw = sideWash(g, map, T, ox, oy, PW, PH, mc); if (sw) { g.drawImage(sw, 0, 0); sw.width = sw.height = 0; } }
    g.drawImage(mc, ox, oy);
    if (map.kind === 'exterior' && map.stage?.floor === 'soil') { // 森の奥のふち：木の根もとから奥へ、地面をだんだん暗く（奥の光が木の影の届かない帯を明るく照らし、木が浮いて見えた。2026-12-05 サニー「浮いているように見える」）
      g.fillStyle = backDark(g, oy, T); g.fillRect(ox, oy, mc.width, 4 * T);
    }
    const W = PW, H = PH;
    for (const side of [0, 1]) { // ページごとの、ふちの焼けと飾り線
      const x0 = side * W / 2, gr = g.createRadialGradient(x0 + W / 4, H / 2, 40, x0 + W / 4, H / 2, W * 0.4); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,20,.26)');
      g.fillStyle = gr; g.fillRect(x0, 0, W / 2, H); if (!map.stage?.townArt) { g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 2; g.strokeRect(x0 + 14, 14, W / 2 - 28, H - 28); } // 町の絵のマップでは飾り線を引かない（地面に枠が見えるので）
    }
    const gut = g.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0); gut.addColorStop(0, 'rgba(60,40,20,0)'); gut.addColorStop(0.5, 'rgba(60,40,20,.3)'); gut.addColorStop(1, 'rgba(60,40,20,0)');
    g.fillStyle = gut; g.fillRect(W / 2 - 40, 0, 80, H); noiseTiled(g, W, H, 16); void R; // ざらつきはタイルで（重さの点検13）
  });
}
/**
 * 手前の余白へにじむ地面（2026-12-08 自動改善）：町の地図の南のはしでは、画面の下半分がまっすぐ切れたベージュの面に見えた。
 * 地面の一番下の行の色を手前へのばし、ふちを不ぞろいの丸いにじみと小さなしずくで紙に溶かす（絵本の挿絵のふちのように。線や枠は描かない） @param {any} map @param {HTMLCanvasElement} mc @param {number} T @param {number} room 余白の高さ（px）
 */
function groundWash(map, mc, T, room) {
  const W = mc.width, reach = Math.min(room * 0.72, T * 3.4), h = Math.ceil(T + reach + T), R = rnd(17);
  return canvas(W, h, (g) => {
    const blot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ q, /** @type {number} */ a) => { const gr = g.createRadialGradient(x, y, q * 0.55, x, y, q); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); };
    g.fillStyle = '#000'; g.fillRect(0, 0, W, T * 1.2);
    for (let x = -T; x < W + T; x += T * 0.45) {
      const wave = 0.55 + 0.25 * Math.sin(x / T * 0.55) + 0.2 * Math.sin(x / T * 1.37 + 2), end = T + reach * Math.max(0.15, wave * (0.75 + R() * 0.35));
      for (let y = T; y < end; y += T * 0.5) blot(x + (R() - 0.5) * T * 0.5, y, T * (0.6 + R() * 0.4), 0.9 - 0.5 * (y - T) / reach);
      if (R() < 0.3) blot(x + R() * T, end + T * (0.2 + R() * 0.5), T * (0.07 + R() * 0.12), 0.45); // はねたしずく
    }
    g.globalCompositeOperation = 'source-in';
    const cut = [...(map.stage?.paved ?? []), ...(map.stage?.dirtRoads ?? [])].some((/** @type {any} */ q) => [q.y, q.y + q.h].some((e) => e > map.height - 3 && e < map.height - 1)), n = cut ? T : 2 * T, f = T * 0.4; // ふつうは下の2行。石畳がその中で終わる地図（銀鹿亭前）は、石と草がくり返さないように一番下の1行だけ
    const row = canvas(W, n, (k) => { k.drawImage(mc, 0, mc.height - T - n, W, n, 0, 0, W, n); k.globalCompositeOperation = 'destination-out'; const v = k.createLinearGradient(0, 0, 0, f); v.addColorStop(0, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = v; k.fillRect(0, 0, W, f); });
    const c = canvas(W, h, (k) => { k.drawImage(mc, 0, mc.height - T - n, W, n, 0, T - n, W, n); for (let y = T - f; y < h; y += n - f) k.drawImage(row, 0, y); }); // 行の上をぼかして重ね、継ぎ目を見せない。伸ばすと石畳が板のように見えた。横にはずらさない（南へ出る道が、そのまま手前へ続く）
    g.drawImage(c, 0, 0);
  });
}
/** 左右の余白へにじむ地面（2026-12-09 自動改善。森は土の絵、町は地図のはしの芝生と石畳をくり返す）：はしの木のすき間から、紙の余白が明るい帯になってのぞいていた。地面の絵をふちの不ぞろいなにじみで広げる。奥は地図の中と同じように暗く @returns {HTMLCanvasElement|null} */
function sideWash(g, map, T, ox, oy, PW, PH, mc) {
  const town = map.stage.floor !== 'soil', pat = town ? null : townPattern(g, 'soil', T, 4); if (!town && !pat) return null;
  const R = rnd(29), reach = Math.min(ox * 0.8, T * 6), top = Math.max(0, oy - T * 2);
  const c = softCanvas(PW, PH, Math.round(T * 0.4), (d) => {
    d.fillStyle = '#000';
    for (const left of [true, false]) for (let y = top; y < oy + mc.height - T * 0.5; y += T * 0.5) {
      const w = T * 1.5 + (reach - T * 1.5) * (0.62 + 0.2 * Math.sin(y / T * 0.6 + (left ? 0 : 2)) + 0.18 * R());
      d.fillRect(left ? ox - w : ox + mc.width - T * 1.5, y, w + T * 1.5, T * 0.8);
    }
  });
  const k = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); k.filter = 'none'; k.globalCompositeOperation = 'source-in';
  if (town) {
    const H = mc.height, f = T * 0.4, tex = canvas(PW, PH, (t) => {
      for (const left of [true, false]) {
        const cut = (map.stage.paved ?? []).some((/** @type {any} */ q) => [q.x, q.x + q.w].some((e) => (left ? e > 1 && e < 3 : e > map.width - 3 && e < map.width - 1))), n = cut ? T : 2 * T; // 石畳がはしの2列の中で終わる所は、石と草がくり返さないように1列だけ
        const sx = left ? T : mc.width - T - n, col = canvas(n, H, (q) => { q.drawImage(mc, sx, 0, n, H, 0, 0, n, H); q.globalCompositeOperation = 'destination-out'; const v = left ? q.createLinearGradient(n, 0, n - f, 0) : q.createLinearGradient(0, 0, f, 0); v.addColorStop(0, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = v; q.fillRect(left ? n - f : 0, 0, f, H); });
        t.drawImage(mc, sx, 0, n, H, ox + sx, oy, n, H);
        for (let i = 1; i * (n - f) < reach + 3 * T; i++) t.drawImage(col, ox + sx + (left ? -1 : 1) * i * (n - f), oy);
      }
    });
    k.drawImage(tex, 0, 0); tex.width = tex.height = 0; return c;
  }
  k.save(); k.translate(ox, oy); k.fillStyle = pat; k.fillRect(-ox, -oy, PW, PH); k.restore();
  const ends = (map.stage.paths ?? []).flatMap((/** @type {any} */ pl) => [pl.pts[0], pl.pts[pl.pts.length - 1]].filter(([x]) => x <= 1 || x >= map.width - 1).map(([x, y]) => ({ x, y, w: pl.w ?? 2.6 }))), pp = ends.length ? townPattern(g, 'path', T, 4) : null;
  if (pp) { // 東西の出口の道は、余白でも続ける（先は細くなって土に消える）
    const road = softCanvas(PW, PH, Math.round(T * 0.35), (d) => { d.fillStyle = '#fff'; for (const e of ends) { const s = e.x <= 1 ? -1 : 1, x = ox + e.x * T, y = oy + e.y * T, h = e.w * T / 2; d.beginPath(); d.moveTo(x - s * 2 * T, y - h); d.lineTo(x + s * T, y - h); d.lineTo(x + s * reach * 0.8, y - h * 0.5); d.lineTo(x + s * reach * 0.8, y + h * 0.5); d.lineTo(x + s * T, y + h); d.lineTo(x - s * 2 * T, y + h); d.fill(); } });
    const q = /** @type {CanvasRenderingContext2D} */ (road.getContext('2d')); q.filter = 'none'; q.globalCompositeOperation = 'source-in'; q.translate(ox, oy); q.fillStyle = pp; q.fillRect(-ox, -oy, PW, PH);
    k.globalCompositeOperation = 'source-atop'; k.drawImage(road, 0, 0); road.width = road.height = 0;
  }
  k.globalCompositeOperation = 'source-atop'; k.fillStyle = backDark(k, oy, T); k.fillRect(0, 0, PW, oy + 4 * T);
  return c;
}
/** 森の奥のふちの暗がり（地図の中と左右の余白で同じ濃さに） */
function backDark(g, oy, T) { const dk = g.createLinearGradient(0, oy, 0, oy + 4 * T); dk.addColorStop(0, 'rgba(58,46,36,.55)'); dk.addColorStop(0.3, 'rgba(44,36,27,.4)'); dk.addColorStop(0.6, 'rgba(34,27,20,.17)'); dk.addColorStop(1, 'rgba(30,24,18,0)'); return dk; } /* 前は奥のはしが真っ黒で、森の絵の茶色い地面とぶつかって黒い線に見えた。絵の地面に近いこげ茶の影に（779-791） */
/** 地図の部分（地図の広さ）。ふちは紙になじむよう、外側の1マスで薄くする */
function mapCanvas(map, T, soft = true) { // soft：本のページになじむよう、ふちを透明に消す（森の箱の床では消さない。消した所が赤や黄の線になって見えた。2026-12-08）
  const W = map.width * T, H = map.height * T;
  return canvas(W, H, (g) => {
    g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, W, H);
    const floor = map.stage?.floor, paved = map.stage?.paved;
    if (floor === 'cobble' && Array.isArray(paved)) { // 町：道と広場（stage.paved）だけ石畳、ほかは土か芝生（2026-11-22 作者「道や広場は石畳、ほかは土か芝生」）
      townYardFloor(g, map, T, W, H, paved);
      g.save(); g.beginPath(); for (const p of paved) g.rect(p.x * T, p.y * T, p.w * T, p.h * T); g.clip(); cobbleFloor(g, map, T, W, H); g.restore();
      // 石畳と土の境目は線を引かず、ぼかしてなじませる（2026-11-22 作者「地面の変な枠もどうにかしたい」）
      g.drawImage(softCanvas(W, H, 5, (d) => { d.strokeStyle = 'rgba(120,100,72,.55)'; d.lineWidth = 7; d.beginPath(); for (const p of paved) d.rect(p.x * T, p.y * T, p.w * T, p.h * T); d.stroke(); }), 0, 0); /* 1回の線で（ぼかしも1回） */
      grassFringe(g, map, T, paved);
    }
    else if (floor === 'cobble') cobbleFloor(g, map, T, W, H);
    else if (floor === 'soil') soilFloor(g, map, T, W, H);
    else for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
      const kind = map.legend[[...map.collision[y]][x]];
      if (kind === 'wall') { g.fillStyle = 'rgba(120,90,50,.07)'; g.fillRect(x * T, y * T, T, T); continue; }
      g.strokeStyle = 'rgba(120,90,50,.14)'; g.lineWidth = 1.5; const o = (y % 2) * T / 2;
      g.strokeRect(x * T + 3 + (o ? 0 : 0), y * T + 3, T / 2 - 4, T - 6); g.strokeRect(x * T + T / 2 + 1, y * T + 3, T / 2 - 4, T - 6);
      // 扉のマスの床に描いていた入口の印（アーチ形）は、2026-11-22 作者「前にあった入り口の目印はもう消していいよ」で消した（入口は buildExitMarks の明るい丸と影で示す）
    }
    if (!soft) return;
    const e = T; g.globalCompositeOperation = 'destination-out';
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, e, 0, 0, 0, e, H], [W, 0, W - e, 0, W - e, 0, e, H], ...(map.kind === 'exterior' && map.stage?.floor === 'soil' ? [] : [[0, 0, 0, e, 0, 0, W, e]]) /* 森と草原の奥は、森の絵が立つので紙に溶かさない（779-791） */, [0, H, 0, H - e, 0, H - e, W, e]]) {
      const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
    }
    g.globalCompositeOperation = 'source-over';
  });
}
/** 書斎の奥の本棚（仮の絵。2026-11-23 作者「周り本棚にするか」→「書斎の机の上」。元絵 study_backdrop.png を美術・演出室に依頼中） */
const studyShelfCanvas = () => memo('shelf', () => canvas(1024, 512, (g, w, h) => {
  const R = rnd(31); g.fillStyle = '#1a110b'; g.fillRect(0, 0, w, h);
  const cols = ['#5a2a22', '#2a3a5a', '#3a4a2a', '#6a4a1a', '#4a2a4a', '#3a2a22', '#7a5a3a', '#55402a', '#2f4440'];
  const rows = 5, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const y1 = (r + 1) * rh - 10; let x = 6;
    while (x < w - 6) {
      const bw = 7 + R() * 14, bh = rh * (0.55 + R() * 0.32);
      if (R() < 0.06) { x += 10 + R() * 30; continue; } // ところどころすき間
      g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(x, y1 - bh, bw, bh);
      g.fillStyle = 'rgba(201,160,80,.55)'; g.fillRect(x, y1 - bh * (0.8 + R() * 0.1), bw, 2); g.fillRect(x, y1 - bh * 0.2, bw, 1.5); // 背表紙の金の帯
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + bw - 1.5, y1 - bh, 1.5, bh);
      x += bw + 1;
    }
    g.fillStyle = '#3a2414'; g.fillRect(0, y1, w, 10); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y1 + 10, w, 3); // 棚板
  }
  for (const x of [0, w / 2 - 6, w - 12]) { g.fillStyle = '#2e1d10'; g.fillRect(x, 0, 12, h); } // 縦の仕切り
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.65)'); v.addColorStop(0.5, 'rgba(0,0,0,.1)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  noise(g, w, h, R, 14);
}));
// 本の革（仮の絵。2026-11-23 作者「最初の本開くところチープな感じ」「本はテクスチャで質感を出す」。元絵 leather_cover.png を美術・演出室に依頼中）
/** 革の手ざわり：細かいしぼ（粒）と、しわの線、むら */
function leatherGrain(g, w, h, R) {
  if (BOOK_IMG.leather_cover) { fillTiled(g, BOOK_IMG.leather_cover, w, h, w / 1024 * 0.75); return; } // 届いた革の絵（2026-11-24 美術・演出室）
  g.fillStyle = '#3b2214'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, r = 20 + R() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); const c = R() < 0.5 ? '70,40,22' : '30,16,9'; gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } // むら
  { const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = R(); const v = l < 0.04 ? -38 - l * 600 : l < 0.065 ? 18 : 0; if (v) { d[i] += v; d[i + 1] += v * 0.8; d[i + 2] += v * 0.6; } } g.putImageData(im, 0, 0); } // しぼ（点を1つずつ描くと表紙で5万回になり、起動が遅くなった。2026-11-23 作者「はじめの読み込みが遅い」で、画素を直接さわるようにした）
  g.lineWidth = 0.8; for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(15,8,4,.35)'; let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } // しわ
}
/** 届いた質感の元絵（革・紙・小口・机の木目）の画像。無ければコードで描いた仮の絵のまま @type {Record<string, any>} */
const BOOK_IMG = {};
/** 画像をくり返して塗る（scale：画像1枚をキャンバスの何ピクセルに描くかの比） */
function fillTiled(g, img, w, h, scale) { const tw = Math.max(8, Math.round(img.width * scale)), th = Math.max(8, Math.round(img.height * scale)); for (let y = 0; y < h; y += th) for (let x = 0; x < w; x += tw) g.drawImage(img, x, y, tw, th); }
/** 作った絵を覚えておく（マップを読みなおすたびに作りなおさない。起動を速く） @type {Map<string, HTMLCanvasElement>} */
const canvasMemo = new Map();
const memo = (/** @type {string} */ k, /** @type {() => HTMLCanvasElement} */ f) => { let c = canvasMemo.get(k); if (!c) { c = f(); canvasMemo.set(k, c); } return c; };
const leatherCanvas = () => memo('leather', () => canvas(512, 512, (g, w, h) => leatherGrain(g, w, h, rnd(9))));
/** 表紙（表紙の大きさの絵）：革に、型押しの二重の枠と四隅の飾り、ふちのすれ（明るい）と、うすれた金の線 */
/** 旅がどこまで進んだか（手記の、済んだ段の数）。表紙の輪の下の星がふえる（2026-12-31 改善案A26） */ const journey = () => /** @type {any} */ (window).SR_JOURNEY?.() || 0;
/** 本ごとの表紙の名前（?book=NORN。大きな地図のゲーム盤から、町の本を開くとき。2026-12-31 サニー「ノルンの街の本が開く演出は入れたい」）。無ければ、いつもの題名 */ const BOOK_NAME = (() => { const b = new URLSearchParams(globalThis.location?.search || '').get('book') || ''; return /^[A-Z]{1,10}$/.test(b) ? b : ''; })();
const coverCanvas = (aspect) => memo('cover:' + aspect.toFixed(2) + ':' + journey(), () => canvas(768, Math.round(768 * aspect), (g, w, h) => {
  const R = rnd(19); leatherGrain(g, w, h, R);
  const tool = (x, y, ww, hh, lw) => { g.lineWidth = lw; g.strokeStyle = 'rgba(12,6,3,.75)'; g.strokeRect(x, y, ww, hh); g.strokeStyle = 'rgba(140,96,60,.35)'; g.strokeRect(x + lw * 0.8, y + lw * 0.8, ww, hh); }; // 押し込んだ溝（影と、ふちの明るさ）
  const m = w * 0.07; tool(m, m, w - 2 * m, h - 2 * m, 5); tool(m + 16, m + 16, w - 2 * m - 32, h - 2 * m - 32, 2.5);
  g.strokeStyle = 'rgba(201,160,80,.35)'; g.lineWidth = 1.5; g.strokeRect(m + 8, m + 8, w - 2 * m - 16, h - 2 * m - 16); // うすれた金の線
  for (const [cx, cy, sx, sy] of [[m + 16, m + 16, 1, 1], [w - m - 16, m + 16, -1, 1], [m + 16, h - m - 16, 1, -1], [w - m - 16, h - m - 16, -1, -1]]) { // 四隅の葉の飾り（型押し）
    g.save(); g.translate(cx, cy); g.scale(sx, sy); g.fillStyle = 'rgba(12,6,3,.6)';
    for (const a of [0.25, 0.75, 1.25]) { g.save(); g.rotate(a); g.beginPath(); g.ellipse(26, 0, 22, 7, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.restore();
  }
  g.save(); g.translate(w, h); g.rotate(Math.PI); coverTitle(g, w, h); g.restore(); // 表紙の面（本の下の面）に張ると上下左右が返るので、180度回して描く
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(160,110,70,.28)'); g.fillStyle = v; g.fillRect(0, 0, w, h); // ふちのすれ
}));
/**
 * 表紙の題名（2026-11-23 作者「本のタイトル STERNEN RING をおしゃれに」）：革に押しこんだ金の箔押し。
 * 題名を2行（STERNEN／RING）で字間を広く、上下に細い金の罫と小さな星。真ん中に星の輪の飾り（題名にちなんだ仮の飾り。紋章ではない）
 * 文字は、どの端末にもある明朝・セリフの書体から選ぶ（ネットの書体は読まない）
 */
function coverTitle(g, w, h) {
  const FR = rnd(57); // 箔の粒・はげの並び（毎回同じ）
  const FONT = '"Cinzel", "Trajan Pro", "Palatino Linotype", "Book Antiqua", Palatino, "Noto Serif", Georgia, "Times New Roman", serif';
  const gold = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#f6e3a6'); gr.addColorStop(0.45, '#c9a050'); gr.addColorStop(0.55, '#a87a30'); gr.addColorStop(1, '#e8cc82'); return gr; };
  /** 箔押し：押しこんだ影（左上の暗さ・右下の明るさ）の上に金 */
  const foil = (draw, y0, y1) => {
    g.save(); g.translate(-1.5, -1.5); g.fillStyle = 'rgba(8,4,2,.75)'; g.strokeStyle = 'rgba(8,4,2,.75)'; draw(); g.restore();
    g.save(); g.translate(1.5, 1.5); g.fillStyle = 'rgba(160,110,70,.35)'; g.strokeStyle = 'rgba(160,110,70,.35)'; draw(); g.restore();
    // 金箔の質感（2026-11-24 作者「文字もテクスチャにしようかな」）：別の紙に金を描いて、細かい粒・よこの細いすじをのせ、ところどころ箔がはげて革がのぞくようにしてから重ねる
    const main = g, bt = Math.max(0, Math.floor(y0 - 40)), fc = canvas(w, Math.min(h, Math.ceil(y1 + 40)) - bt, (f) => { // 箔のある帯だけの紙（2026-12-10 重さ：表紙全体の大きさの紙を5枚作っていた。時間はほぼ同じだが、紙が小さくなる）
      f.translate(0, -bt); g = f; f.fillStyle = gold(y0, y1); f.strokeStyle = gold(y0, y1); draw();
      f.globalCompositeOperation = 'source-atop';
      /** @type {Map<string, Path2D>} */ const bk = new Map(), at = (/** @type {string} */ c, /** @type {number} */ a) => { const k = c + (Math.round(a * 20) / 20) + ')'; let pa = bk.get(k); if (!pa) bk.set(k, (pa = new Path2D())); return pa; }; // 同じ色・同じ濃さ（0.05 きざみ）の粒は、まとめて1回で塗る（2026-12-10 重さ：1粒ずつ色を変えて5200回塗っていた）
      for (let i = 0; i < 5200; i++) { const x = FR() * w, y = y0 + FR() * (y1 - y0 + 40) - 20, l = FR(), pa = l < 0.5 ? at('rgba(255,244,200,', 0.25 + FR() * 0.35) : at('rgba(90,58,18,', 0.2 + FR() * 0.3); pa.rect(x, y, 1 + FR() * 1.4, 1 + FR() * 1.4); } // 箔の細かい粒
      for (const [k, pa] of bk) { f.fillStyle = k; f.fill(pa); } bk.clear();
      for (let i = 0; i < 160; i++) { const y = y0 - 20 + FR() * (y1 - y0 + 40); f.fillStyle = FR() < 0.5 ? 'rgba(255,240,190,0.12)' : 'rgba(80,50,15,0.12)'; f.fillRect(0, y, w, 0.8); } // よこの細いすじ
      f.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 520; i++) { const x = FR() * w, y = y0 - 20 + FR() * (y1 - y0 + 40), r = 0.5 + FR() * (FR() < 0.12 ? 3.2 : 1.3), pa = at('rgba(0,0,0,', 0.45 + FR() * 0.5), rx = r * (1 + FR()), ro = FR() * 3; pa.moveTo(x + rx * Math.cos(ro), y + rx * Math.sin(ro)); pa.ellipse(x, y, rx, r, ro, 0, Math.PI * 2); } // 箔のはげ（革がのぞく）
      for (const [k, pa] of bk) { f.fillStyle = k; f.fill(pa); }
      f.globalCompositeOperation = 'source-over';
    });
    g = main; g.save(); g.shadowColor = 'rgba(255,220,140,.22)'; g.shadowBlur = 3; g.drawImage(fc, 0, bt); g.restore();
  };
  const spaced = (text, y, size, track) => { // 字間を広げて真ん中にそろえる
    g.font = `600 ${size}px ${FONT}`; g.textBaseline = 'alphabetic';
    const ws = [...text].map((c) => g.measureText(c).width), total = ws.reduce((a, b) => a + b, 0) + track * (text.length - 1);
    let x = (w - total) / 2; [...text].forEach((c, i) => { g.fillText(c, x, y); x += ws[i] + track; });
  };
  const star = (cx, cy, r, n = 4) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * 0.32 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  const rule = (y) => { const L = w * 0.26; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 - L, y); g.lineTo(w / 2 - 18, y); g.moveTo(w / 2 + 18, y); g.lineTo(w / 2 + L, y); g.stroke(); star(w / 2, y, 10); for (const sx of [-1, 1]) { g.beginPath(); g.arc(w / 2 + sx * (L + 6), y, 3, 0, Math.PI * 2); g.fill(); } };
  const top = h * 0.2, big = Math.round(w * 0.118), small = Math.round(w * 0.118);
  foil(() => rule(top), top - 12, top + 12);
  if (BOOK_NAME) { const s = Math.round(w * 0.17); foil(() => spaced(BOOK_NAME, top + big * 2.05, s, s * 0.24), top + 20, top + big * 2.2); }
  else {
    foil(() => spaced('STERNEN', top + big * 1.35, big, big * 0.22), top + 20, top + big * 1.4);
    foil(() => spaced('RING', top + big * 1.35 + small * 1.25, small, small * 0.42), top + big * 1.4, top + big * 1.4 + small * 1.3);
  }
  const ry = top + big * 1.35 + small * 1.25 + 34; foil(() => rule(ry), ry - 12, ry + 12);
  // 星の輪：細い二重の輪に、小さな星を12（題名にちなむ）
  const cy = h * 0.62, R = w * 0.17;
  foil(() => {
    g.lineWidth = 2.2; g.beginPath(); g.arc(w / 2, cy, R, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.2; g.beginPath(); g.arc(w / 2, cy, R * 0.86, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; star(w / 2 + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93, i % 3 ? 7 : 12); }
    star(w / 2, cy, R * 0.38, 4); star(w / 2, cy, R * 0.2, 4);
  }, cy - R, cy + R);
  const done = Math.min(15, journey()); if (done) foil(() => { for (let i = 0; i < done; i++) { const a = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.17; star(w / 2 + Math.cos(a) * R * 1.3, cy + Math.sin(a) * R * 1.3, i ? 10 : 14); } }, cy, cy + R * 1.4); /* 下のまん中から、左右へ一つずつ */
}
/** 書斎の奥の本棚（v02 book_spines の背表紙を3段に並べ、段の間に棚板） @param {HTMLImageElement} img */
const spineShelfCanvas = (img) => memo('spines', () => canvas(1024, 512, (g, w, h) => {
  const rowH = 150, plank = 20; g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 3; r++) {
    const y = 6 + r * (rowH + plank);
    g.drawImage(img, (r * 341) % 1024, 0, 1024 - (r * 341) % 1024, 512, 0, y, w - (r * 341) % 1024, rowH); // 段ごとに少しずらして同じ並びに見せない
    if ((r * 341) % 1024) g.drawImage(img, 0, 0, (r * 341) % 1024, 512, w - (r * 341) % 1024, y, (r * 341) % 1024, rowH);
    const gr = g.createLinearGradient(0, y + rowH, 0, y + rowH + plank); gr.addColorStop(0, '#6a4428'); gr.addColorStop(1, '#3a2414'); g.fillStyle = gr; g.fillRect(0, y + rowH, w, plank); // 棚板
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, w, 10); // 上の棚板の影
  }
}));
/** 暖炉の口の中：上がアーチの形。すすけた暗いレンガの奥の壁に、下の火から暖かい光が当たる（まわりは透明＝暖炉の石が見える） */
const fireboxCanvas = () => memo('firebox', () => canvas(256, 214, (g, w, h) => {
  const ar = h * 0.3; g.beginPath(); g.moveTo(0, h); g.lineTo(0, ar); g.ellipse(w / 2, ar, w / 2, ar, 0, Math.PI, 0); g.lineTo(w, h); g.closePath(); g.clip();
  g.fillStyle = '#1c110b'; g.fillRect(0, 0, w, h);
  const R = rnd(83); g.strokeStyle = 'rgba(70,40,26,.55)'; g.lineWidth = 2; // 奥の壁のレンガの目地（うすく）
  for (let y = 18, row = 0; y < h; y += 22, row++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (row % 2) * 26 + R() * 6; x < w; x += 52) { g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x, y); g.stroke(); } }
  const glow = g.createRadialGradient(w / 2, h * 1.02, 4, w / 2, h * 0.95, h * 0.95); glow.addColorStop(0, 'rgba(255,170,80,.85)'); glow.addColorStop(0.35, 'rgba(220,110,40,.45)'); glow.addColorStop(1, 'rgba(120,50,20,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h); // 火の照り返し
  const soot = g.createLinearGradient(0, 0, 0, h * 0.6); soot.addColorStop(0, 'rgba(8,4,2,.85)'); soot.addColorStop(1, 'rgba(8,4,2,0)'); g.fillStyle = soot; g.fillRect(0, 0, w, h); // 上はすすで暗く
  const side = g.createLinearGradient(0, 0, w, 0); side.addColorStop(0, 'rgba(0,0,0,.55)'); side.addColorStop(0.18, 'rgba(0,0,0,0)'); side.addColorStop(0.82, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = side; g.fillRect(0, 0, w, h); // 左右の奥行き
}));
/** 人形の家の中（入る演出 doll）：2階建ての部屋の断面。漆喰の壁と梁、木の床、まんなかに暖かい灯り（コードの仮の絵） */
const roomCardCanvas = () => memo('roomcard', () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#ecd8b2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#6a4428'; for (const y of [0, h * 0.46, h * 0.5]) g.fillRect(0, y, w, y ? h * 0.04 : h * 0.05); for (const x of [0, w * 0.32, w * 0.66, w - 16]) g.fillRect(x, 0, 16, h); // 梁と柱
  g.fillStyle = '#8a5a34'; g.fillRect(0, h * 0.9, w, h * 0.1); g.fillRect(0, h * 0.46, w, h * 0.04); // 床
  for (const [x, y] of [[w * 0.18, h * 0.3], [w * 0.5, h * 0.25], [w * 0.82, h * 0.3], [w * 0.3, h * 0.72], [w * 0.7, h * 0.72]]) { const gr = g.createRadialGradient(x, y, 2, x, y, w * 0.28); gr.addColorStop(0, 'rgba(255,210,130,.9)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff2c8'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); } // 灯り
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,30,10,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}));
/** 宿の床の敷物（深い赤に、縁どりと菱形の模様。使いこまれて少し色あせ） */
const rugCanvas = () => canvas(512, 448, (g, w, h) => {
  const R = rnd(57); g.fillStyle = '#6a2a22'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a060'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); g.strokeStyle = '#2a3a4a'; g.lineWidth = 14; g.strokeRect(44, 44, w - 88, h - 88);
  const dia = (k, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(w / 2, 90 + k); g.lineTo(w - 110 - k, h / 2); g.lineTo(w / 2, h - 90 - k); g.lineTo(110 + k, h / 2); g.closePath(); g.fill(); };
  dia(0, '#2a3a4a'); dia(50, '#c9a060'); dia(85, '#6a2a22');
  for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h, r = 20 + R() * 60, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(230,200,160,.12)'); gr.addColorStop(1, 'rgba(230,200,160,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // 色あせ
  noise(g, w, h, R, 22);
  g.fillStyle = '#d8c8a0'; for (let x = 6; x < w; x += 8) { g.fillRect(x, 0, 3, 10); g.fillRect(x, h - 10, 3, 10); } // 房
});
/** ページの断面（小口）：うすい紙が重なった横じま */
const pageEdgeCanvas = () => canvas(256, 64, (g, w, h) => { const R = rnd(23); g.fillStyle = '#d9c9a2'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1.5) { g.fillStyle = `rgba(120,95,60,${0.08 + R() * 0.22})`; g.fillRect(0, y, w, 0.7); } const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,40,20,.25)'); g.fillStyle = v; g.fillRect(0, 0, w, h); });
const planksCanvas = () => canvas(256, 256, (g, w, h) => { const R = rnd(21); for (let y = 0; y < h; y += 32) { g.fillStyle = `hsl(28,${35 + R() * 10}%,${24 + R() * 8}%)`; g.fillRect(0, y, w, 31); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 31, w, 1); g.fillRect(Math.floor(R() * w), y, 2, 31); } noise(g, w, h, R, 18); });
const stoneFloorCanvas = () => canvas(256, 256, (g, w, h) => { const R = rnd(23); g.fillStyle = '#3a3836'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -24 : 0; x < w; x += 48) { g.fillStyle = `hsl(30,6%,${26 + R() * 10}%)`; g.fillRect(x + 2, y + 2, 44, 28); } noise(g, w, h, R, 22); });
const stoneWallCanvas = () => canvas(256, 256, (g, w, h) => { const R = rnd(24); g.fillStyle = '#2c2a30'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 28) for (let x = (y / 28) % 2 ? -30 : 0; x < w; x += 60) { g.fillStyle = `hsl(250,6%,${24 + R() * 10}%)`; g.fillRect(x + 2, y + 2, 56, 24); } noise(g, w, h, R, 24); });
// ブックヌックの手ざわり（試作_ブックヌックと同じ描き方）
const brickCanvas = (seed, base) => canvas(512, 512, (g, w, h) => { // 石積み：大きさのそろわない石と、暗い目地
  const R = rnd(seed); g.fillStyle = '#1c1d1a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 30) { let x = -R() * 40; while (x < w) { const bw = 38 + R() * 34, l = 52 + R() * 34;
    g.fillStyle = `rgb(${base[0] * l / 70 | 0},${base[1] * l / 70 | 0},${base[2] * l / 70 | 0})`; g.beginPath(); g.roundRect(x + 2, y + 2, bw - 4, 26, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 4, y + 3, bw - 10, 4); x += bw; } }
  noise(g, w, h, R, 26); });
const cobbleCanvas = () => canvas(512, 512, (g, w, h) => { // 石畳：丸い石をすき間なく
  const R = rnd(7); g.fillStyle = '#151613'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) for (let x = (y / 26 % 2) * 13; x < w; x += 26) {
    const rx = 10 + R() * 3, ry = 9 + R() * 3, cx = x + R() * 4, cy = y + R() * 4, l = 70 + R() * 40;
    const gr = g.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, rx); gr.addColorStop(0, `rgb(${l + 30},${l + 30},${l + 22})`); gr.addColorStop(1, `rgb(${l * 0.6},${l * 0.62},${l * 0.55})`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx, ry, R(), 0, Math.PI * 2); g.fill(); }
  noise(g, w, h, R, 18); });
const beamsCanvas = () => canvas(256, 256, (g, w, h) => { const R = rnd(3); g.fillStyle = '#0c0a08'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = '#16110c'; g.fillRect(x, 0, 26, h); } noise(g, w, h, R, 14); });
/** 古い真鍮の質感（仮の絵。2026-11-24 作者「テクスチャ張るとかできないか」）：ろくろの向き（横）に細い筋、くすみ（緑がかった茶）のむら、小さな傷。[色, つや] */
const brassCanvases = () => memo('brass', () => {
  const R = rnd(31), W = 512, H = 512, blots = Array.from({ length: 46 }, () => [R() * W, R() * H, 10 + R() * 60, R()]);
  const col = canvas(W, H, (g, w, h) => {
    g.fillStyle = '#c8a058'; g.fillRect(0, 0, w, h);
    for (const [x, y, r, k] of blots) { for (const dx of [-w, 0, w]) { const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, k < 0.6 ? 'rgba(70,52,24,0.38)' : 'rgba(90,96,60,0.28)'); gr.addColorStop(1, 'rgba(70,52,24,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y - r, r * 2, r * 2); } } // くすみ・緑青のむら
    for (let i = 0; i < 900; i++) { const y = R() * h, a = 0.04 + R() * 0.1; g.fillStyle = R() < 0.5 ? `rgba(255,236,190,${a})` : `rgba(60,40,15,${a})`; g.fillRect(0, y, w, 0.6 + R() * 1.2); } // ろくろの細い筋
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(40,28,12,${0.15 + R() * 0.25})`; g.lineWidth = 0.6; const x = R() * w, y = R() * h, l = 4 + R() * 18, an = R() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); } // 小さな傷
  });
  const rough = canvas(W, H, (g, w, h) => {
    g.fillStyle = 'rgb(120,120,120)'; g.fillRect(0, 0, w, h);
    for (const [x, y, r] of blots) { for (const dx of [-w, 0, w]) { const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, 'rgba(210,210,210,0.55)'); gr.addColorStop(1, 'rgba(210,210,210,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y - r, r * 2, r * 2); } } // くすんだ所はつやが鈍い
    for (let i = 0; i < 600; i++) { const v = 90 + R() * 70; g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(0, R() * h, w, 0.6 + R()); }
  });
  return [col, rough];
});
/** 笠の色ガラスの質感（仮の絵。2026-11-24 作者「おねがい」＝笠にも質感を）：だいだいの濃淡が流れるむら（古い色ガラス）、たての細いすじ、小さな気泡。左右はつながる（ろくろで一周する） */
const glassCanvas = () => memo('lampGlass', () => canvas(512, 256, (g, w, h) => {
  const R = rnd(47); g.fillStyle = '#e8a060'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { // 濃淡が流れるむら（たてに少し長い）
    const x = R() * w, y = R() * h, rx = 14 + R() * 50, ry = rx * (1.2 + R() * 1.6), dark = R() < 0.55;
    for (const dx of [-w, 0, w]) { g.save(); g.translate(x + dx, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, dark ? 'rgba(150,60,18,0.35)' : 'rgba(255,214,150,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }
  }
  for (let i = 0; i < 260; i++) { const x = R() * w, a = 0.03 + R() * 0.07; g.fillStyle = R() < 0.5 ? `rgba(255,230,180,${a})` : `rgba(120,50,15,${a})`; g.fillRect(x, 0, 0.6 + R() * 1.6, h); } // たての細いすじ
  for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 0.6 + R() * 1.8; g.fillStyle = 'rgba(255,240,210,0.55)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(110,45,12,0.35)'; g.lineWidth = 0.5; g.stroke(); } // 小さな気泡
}));
const woodCanvas = () => memo('wood', () => canvas(256, 256, (g, w, h) => { const R = rnd(11); g.fillStyle = '#3a2414'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${20 + R() * 30},${10 + R() * 14},4,.35)`; g.lineWidth = 1 + R() * 2; const y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + R() * 8 - 4, w * 0.7, y + R() * 8 - 4, w, y); g.stroke(); } noise(g, w, h, R, 12); }));
const windowCanvas = (cols, rows, frame) => canvas(128, 192, (g, w, h) => { // 光る窓：あたたかい灯りと窓わく
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.6, '#ffc861'); gr.addColorStop(1, '#ff9a3a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = frame; const t = 7; g.fillRect(0, 0, w, t); g.fillRect(0, h - t, w, t); g.fillRect(0, 0, t, h); g.fillRect(w - t, 0, t, h);
  for (let i = 1; i < cols; i++) g.fillRect(w * i / cols - 2, 0, 4, h); for (let j = 1; j < rows; j++) g.fillRect(0, h * j / rows - 2, w, 4); });
const alcoveCanvas = () => canvas(128, 192, (g, w, h) => { // 壁の暗いくぼみ（石のアーチ）
  g.fillStyle = '#5a5a60'; g.beginPath(); g.moveTo(4, h); g.lineTo(4, 60); g.quadraticCurveTo(w / 2, -10, w - 4, 60); g.lineTo(w - 4, h); g.fill();
  g.fillStyle = '#08070c'; g.beginPath(); g.moveTo(22, h); g.lineTo(22, 70); g.quadraticCurveTo(w / 2, 18, w - 22, 70); g.lineTo(w - 22, h); g.fill(); noise(g, w, h, rnd(19), 20); });
const glowCanvas = () => canvas(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(0.35, 'rgba(255,170,70,.45)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
// 暖炉の炎（2026-11-22 作者「暖炉に火の演出を」）：しずく形の炎を重ねた6コマ。外側は赤、内側は橙、芯は白っぽい黄
const FIRE_FRAMES = 6;
const flameCanvas = () => canvas(96 * FIRE_FRAMES, 128, (g, W, H) => {
  const R = rnd(91);
  for (let f = 0; f < FIRE_FRAMES; f++) {
    const ox = f * 96;
    for (const [col, sc] of [['rgba(200,50,20,.85)', 1], ['rgba(255,140,40,.9)', 0.72], ['rgba(255,220,120,.95)', 0.42]]) {
      for (let k = 0; k < 5; k++) {
        const cx = ox + 20 + k * 14 + (R() - 0.5) * 8, hgt = (50 + R() * 60) * sc, wid = (14 + R() * 8) * sc, base = H - 8;
        g.fillStyle = col; g.beginPath(); g.moveTo(cx - wid, base); g.quadraticCurveTo(cx - wid, base - hgt * 0.55, cx + (R() - 0.5) * 10, base - hgt);
        g.quadraticCurveTo(cx + wid, base - hgt * 0.55, cx + wid, base); g.closePath(); g.fill();
      }
    }
    g.fillStyle = 'rgba(60,30,20,1)'; g.fillRect(ox + 14, H - 10, 68, 6); g.fillRect(ox + 22, H - 14, 52, 5); // 薪
  }
});
const plasterCanvas = () => canvas(256, 256, (g, w, h) => { g.fillStyle = '#b8a27c'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a2e1a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 12, h); noise(g, w, h, rnd(22), 26); });
// 光の玉：2026-11-22 作者の選択で六角形（ふちの線つき）から、線のない、ふちのぼやけた丸い光の粒にした
// （明るい石畳の上では、六角形の輪郭だけが浮いて「何かの印」に見えた）
// 2026-11-24 作者「やっぱり前の六角形の方が良かったかな〜」で、試作_飛び出す絵本と同じ六角形（ふちの線つき）にもどした
const hexCanvas = () => canvas(128, 128, (g) => {
  g.translate(64, 64); g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); } g.closePath();
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 60); gr.addColorStop(0, 'rgba(220,225,255,.34)'); gr.addColorStop(0.8, 'rgba(190,200,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,.4)');
  g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(235,240,255,.35)'; g.lineWidth = 3; g.stroke(); });

/** 切り抜きの板（両面に同じ絵）。影も絵の形で落ちる */
/** レフ板（2026-11-22 作者「カメラからキャラにスポットライトかレフ板を置いて明るく」）：キャラの絵を少しだけ自分で光らせる */
const CHAR_FILL = 0.22;
/**
 * キャラの色の調子（フィールドの絵だけ。元のドット絵のファイルは変えない）。2026-11-23 作者「ナハトの色が紫すぎるなあもっと黒っぽく特に髪を」：
 * 紫の色（青が緑より強い色）だけを、彩度を落として暗くする。肌・金具など暖かい色はそのまま。髪（1コマの上から hair の割合まで）はもっと暗く
 */
const CHAR_TONE = { nacht: { sat: 0.6, dark: 0.8, hair: 0.4, hairSat: 0.2, hairDark: 0.5 } }; // 服は紫を少し残す（2026-11-23 作者「服はもう少し紫でもいい」）
/**
 * 元の絵（fw＝1コマの幅 があるとき）は、髪のつやがピンクがかっていて、肌と同じ「紫でない色」なので黒くならず、黒髪にピンクのまだらが出ていた（2026-12-07 自動改善）。
 * 頭のてっぺんから測って、おでこより上（HAIR_ONLY）はぜんぶ髪。その下は、つながったかたまりが目の高さ（EYE_LINE）まで届かなければ髪。届けば顔の肌なので、そのまま。
 * 服の明るい所も同じ（まだら）。かたまりごとの平均の色が少しでも青み寄り（CLOTH_BLUE より上）なら服、黄み寄りなら帯・手・刀の柄。LEG より下には肌も帯も無いので、ぜんぶ服
 */
const HAIR_ONLY = 0.19, EYE_LINE = 0.24, CLOTH_BLUE = 1.35, CLOTH_BLUE_BACK = 0.2, LEG = 0.74, LEG_SIT = 0.62, FACE_END = 0.385; // CLOTH_BLUE：刀の柄（1.3）が、コマによって黒くならない境め。後ろ向きは柄が見えないので低く
export function tonePixels(/** @type {any} */ px, /** @type {number} */ W, /** @type {number} */ H, /** @type {any} */ t, /** @type {number} */ fh, fw = 0) {
  const purple = (/** @type {number} */ i) => px[i + 2] > px[i + 1] + 4; // 紫・青みの色だけ
  const cw = fw || W;
  for (let y0 = 0; y0 + fh <= H + 0.5; y0 += fh) for (let x0 = 0; x0 + cw <= W; x0 += cw) {
    const Y0 = Math.round(y0), at = (/** @type {number} */ x, /** @type {number} */ y) => ((Y0 + y) * W + x0 + x) * 4;
    let top = 0, f0 = 0, f1 = 0; /* 顔のまわり（おでこ〜あご）の行。ここは髪か肌かを 0/1 で切らず、色でなだらかに分ける（2026-12-16 サニー「ナハトの顔が変」：さかい目に桃色のギザギザが出て、目もまだらだった） */
    const hair = new Uint8Array(fw ? cw * fh : 0), hairAt = (/** @type {number} */ i) => { const n = i / 4 - Y0 * W; return Math.floor(n / W) * cw + n % W - x0; };
    if (fw) {
      find: for (; top < fh; top++) for (let x = 0; x < cw; x++) if (px[at(x, top) + 3] > 128) break find;
      const back = Math.round(y0 / fh) % 4 === 3, sit = top > fh * 0.1, /* 座り姿：頭が低い。柄は帯とひとかたまりで、まぎれない */ eye = top + fh * (back ? 0.35 : EYE_LINE), end = fh, only = back ? eye : top + fh * HAIR_ONLY, /* 4段目＝後ろ向き：顔がないので、頭はぜんぶ髪 */ seen = new Uint8Array(cw * end); if (!back) { f0 = Math.round(only); f1 = Math.round(top + fh * FACE_END); }
      for (let y = top; y < end; y++) for (let x = 0; x < cw; x++) {
        const i = at(x, y); if (seen[y * cw + x] || px[i + 3] === 0 || purple(i)) continue;
        if (y < only) { hair[y * cw + x] = 1; continue; }
        const st = [[x, y]], part = []; let low = y, blue = 0; seen[y * cw + x] = 1;
        while (st.length) { const [a, b] = /** @type {number[]} */ (st.pop()); const q = at(a, b); part.push(q); blue += px[q + 2] - px[q + 1]; if (b > low) low = b;
          for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (u >= 0 && u < cw && v >= only && v < end && !seen[v * cw + u] && px[at(u, v) + 3] > 0 && !purple(at(u, v))) { seen[v * cw + u] = 1; st.push([u, v]); } }
        if (low < eye || y > top + fh * (sit ? LEG_SIT : LEG) || blue / part.length > (back || sit ? CLOTH_BLUE_BACK : CLOTH_BLUE)) for (const q of part) hair[hairAt(q)] = 1;
      }
    }
    for (let y = 0; y < fh; y++) {
      // 髪と服のさかいめは、なだらかに（くっきり分けると、フードの上だけ黒い帯になった。2026-11-23 作者の画像）
      const f = (y - top) / fh, k = Math.max(0, Math.min(1, (t.hair + 0.05 - f) / 0.1)), sat = t.sat + (t.hairSat - t.sat) * k, dark = t.dark + (t.hairDark - t.dark) * k;
      for (let x = 0; x < cw; x++) {
        const i = at(x, y), R = px[i], G = px[i + 1], B = px[i + 2], L = 0.3 * R + 0.59 * G + 0.11 * B;
        if (px[i + 3] > 0 && y >= f0 && y < f1) { // 青み寄り、または暗い色ほど髪。明るくて黄み寄りは肌。まん中の色は、まん中の濃さ
          const lit = Math.min(1, Math.max(0, (225 - L) / 25)) /* 明るい頬の、色のざらつきを髪と取りちがえない */, w = Math.max(Math.min(1, Math.max(0, (B - G + 3) / 8)) * lit, Math.min(1, Math.max(0, (185 - L) / 65)), 1 - (y - f0) / 18 /* 前髪のつやは、おでこの上までは髪 */);
          for (let c = 0; c < 3; c++) { const v = px[i + c]; px[i + c] = v + ((L + (v - L) * sat) * dark - v) * w; } continue;
        }
        if (px[i + 3] === 0 || !(purple(i) || hair[y * cw + x])) continue;
        px[i] = (L + (R - L) * sat) * dark; px[i + 1] = (L + (G - L) * sat) * dark; px[i + 2] = (L + (B - L) * sat) * dark;
      }
    }
  }
}
/** 黒くした絵の覚え（元の絵ごとに一度だけ計算する。マップが変わるたびに計算し直さない） */ const TONED = new WeakMap();
export function toneSheet(id, img, fh, fw = 0) {
  fw = Math.round(fw); if (TONED.has(img)) return TONED.get(img);
  const t = CHAR_TONE[id]; if (!t || !img || typeof document === 'undefined') return img;
  const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d'); if (!g) return img; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  tonePixels(px, c.width, c.height, t, fh, fw);
  g.putImageData(d, 0, 0); TONED.set(img, c); return c;
}
/** 同じ材質の形をいくつも、1つの形にまとめる（かく回数を減らす。2026-12-10 779-455）。どれも index つきで position・normal・uv をもつ形（Box・Cylinder など）。もとの形は捨てる
 * @param {THREE.BufferGeometry[]} list */
function mergeGeos(list) {
  const names = ['position', 'normal', 'uv'], arr = Object.fromEntries(names.map((n) => [n, /** @type {number[]} */ ([])])), idx = /** @type {number[]} */ ([]);
  let base = 0;
  for (const g of list) {
    for (const n of names) { const a = g.getAttribute(n); for (let i = 0; i < a.array.length; i++) arr[n].push(a.array[i]); }
    const ix = g.getIndex(), cnt = g.getAttribute('position').count; if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base); else for (let i = 0; i < cnt; i++) idx.push(i + base);
    base += cnt; g.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(arr.position, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(arr.normal, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(arr.uv, 2)); out.setIndex(idx);
  out.computeBoundingSphere(); return out;
}
/** 夜、窓や入口の光の中に立つ人を、足もとほどあたたかい色に（2026-12-11 779-579）：地面だけ明るく、人は灰色のままで、光の上に切り絵を置いたように見えた。絵の色にかけるので、黒い髪や服は黒いまま。lo・hi：この板が体の高さのどこか（0＝足、1＝頭）。強さは m.userData.warm.value @param {any} m @param {number} lo @param {number} hi */
function warmMaterial(m, lo = 0, hi = 1) {
  const u = { value: 0 }; m.userData.warm = u;
  m.onBeforeCompile = (/** @type {any} */ sh) => {
    sh.uniforms.uWarm = u; sh.uniforms.uWarmR = { value: new THREE.Vector2(lo, hi) };
    sh.vertexShader = 'uniform vec2 uWarmR; varying float vWarmV;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWarmV = mix(uWarmR.x, uWarmR.y, uv.y);');
    sh.fragmentShader = 'uniform float uWarm; varying float vWarmV;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.54, 0.16) * uWarm * mix(1.0, 0.16, smoothstep(0.0, 0.7, vWarmV));');
  };
  m.customProgramCacheKey = () => 'warm'; return m;
}
function fillMaterial(m, tex) { m.emissive = new THREE.Color(0xfff4e6); m.emissiveMap = tex; m.emissiveIntensity = CHAR_FILL; return m; }
/** のぞき穴（2026-11-22 作者「スポットライトが当たるところだけすけるとかできる？」）：主人公より手前の板は、画面で主人公のまわりの丸だけを透かす。
 * uHole＝画面の位置（描画バッファのピクセル）と半径。板ごとの uHoleOn が 1 のときだけ穴をあける */
// 2026-11-22 作者「スポットライトのところだけ見えるのいいけど、これは隠し通路の時だけにしたい。ほかは普通に見えるようにスポットを広くする」：
//   ふだんは広くやわらかい丸（WIDE）、マップの stage.hiddenPaths の中にいるときだけ小さな丸（SMALL）。uHole.w＝丸のうち、まったく薄い内側の割合
const HOLE = { uHole: { value: new THREE.Vector4(0, 0, 0, 0.7) } };
const HOLE_ALPHA = 0.1; // のぞき穴のいちばん薄い所の濃さ。0.22 では、森で手前の木の板が4〜5枚重なると 1-(0.78)^4＝6割の白いもやになり、主人公が幽霊のように見えた（2026-12-10 見回り・erde-b3 30,6 夜）。0.1 なら4枚で約3割
/* 雲の影が板にかかる（2026-12-10 779-430）：地面を流れる雲の影（updateCloudShades）の位置を、外の板の色にも渡す。影の下に立つ木・家・花が少しかげる。(x, z, 濃さ 0〜1, 横の半径) */
const CLOUD_ON_BOARDS = { uCs0: { value: new THREE.Vector4(0, 0, 0, 5) }, uCs1: { value: new THREE.Vector4(0, 0, 0, 6.5) } }, CLOUD_BOARD_DARK = 0.28;
/** 人の板にかける雲の影（779-431）：板のシェーダと同じ式で、足もと (x, z) の明るさの倍率（1＝影なし） @param {number} x @param {number} z */
function cloudLightAt(x, z) { let s = 0; for (const u of [CLOUD_ON_BOARDS.uCs0.value, CLOUD_ON_BOARDS.uCs1.value]) { if (u.z <= 0) continue; const dx = (x - u.x) / u.w, dz = (z - u.y) / (u.w * 0.7); s += u.z * Math.exp(-2.5 * (dx * dx + dz * dz)); } return 1 - CLOUD_BOARD_DARK * Math.min(1, s); }
const HIDE_H = CHIBI_H * 0.73; // 外で、これより高い物は、うしろの主人公をほとんどかくす（首まで）ので、のぞき穴で透かす
const RIVER_GLINTS = /** @type {[number, number, number][]} */ ([[0.79, 0.752, 0.5], [0.83, 0.77, 0.42], [0.86, 0.79, 0.55], [0.9, 0.805, 0.45], [0.94, 0.8, 0.5], [0.97, 0.815, 0.4]]); /* 0.64・0.705 は水車小屋の左上の家の上だった（王道 b5 で見た）ので外した */ // 王道の昼の遠景の絵で、川の水がある所（左から・上からの割合）と光の大きさ
const GOODS_OP = 0.85, GOODS_SIDE = 0.45, GOODS_KEEP = 0.8, GOODS_RE = /stall|cart|barrels|crates|sacks|firewood|awning|shelf|rack|cargo|well|haystack|herbs|laundry|scarecrow|travel_gear|balance_scale|grocery|notice-board|easel|ruin-pillar|flower_tall|bush|town-wall/, POST_RE = /^lamp$|lantern$|^signpost$|birdhouse$/, TREE_RE = /^(tree|pine)/, TRUNK_U = 0.12; // 主人公の手前に来ても、足もとより下を残す物（屋台・荷車・積んだ荷物）と、その濃さ
const NEAR_FAR = 5, NEAR_NEAR = 2, NEAR_MIN = 0.12, NEAR_SIDE = 2; // カメラに近すぎる板を透かす距離（マス）と、いちばん薄いときの濃さ
const HOLE_SMALL = { r: 0.85, inner: 0.7 }, HOLE_WIDE = { r: 2.6, inner: 0.45 }; // 半径は主人公の背の高さ（画面）の何倍か
// 草木のそよぎ（2026-12-06 自動改善）：外の花・しげみ・木の板の上のほうだけを、風でゆっくり左右にゆらす（根もとは動かない）。
// 止まった書き割りに「風」を足す（2D-HD の野外でよくある、草木が少しゆれる演出）。強さは草花 > しげみ > 木。
const SWAY_T = { value: 0 };
const SWAY_AMP = { 'placeholder:wildflowers': 0.07, 'placeholder:garden_flower_lavender': 0.07, 'placeholder:flowerbed': 0.04, 'placeholder:bush': 0.05, 'placeholder:tree': 0.09, 'placeholder:tree-broad': 0.09, 'placeholder:tree-small': 0.07, 'placeholder:pine': 0.07,
  // 森の奥の庭の草花（2026-12-07 自動改善）：止まっていた背の高い花・野の花・バラのしげみ・花のふちどり・花壇・畑の葉も、風でそよぐ（根もとは止める）
  'placeholder:scarecrow': 0.02, 'placeholder:garden_flower_tall': 0.08, 'placeholder:garden_wildflowers_patch': 0.07, 'placeholder:garden_flower_bush_rose': 0.04, 'placeholder:garden_flower_border': 0.04, 'placeholder:garden_flowerbed': 0.035, 'placeholder:garden_vegetable_patch': 0.03 };
// 人が通ると草花・しげみがよける（2026-12-07 自動改善）：push はゆらしの上に足す横のかたむき（マス。updateRockers が、そばの人と反対へ動かす）。押されない物は 0 のまま
// 風のひと吹き（2026-12-07 自動改善）：ときどき、風の波が西から東へ地図をわたり、通る所の草花・木がそろって東へなびく（2D-HD の野外でよくある、草原をわたる風）。
// uGust.x＝いま風の波がある所（世界の x）、uGust.y＝強さ（0〜1）。updateGust が動かす
/** 風のおだやかな街（2026-12-16 サニー「ノルンの街はそこまで風が強くない。ほかの街でやろう」「飛ぶの多すぎ」）：風のひと吹きを弱くし、葉・紙・たこ・つむじ風をとばさず、鳥と花びらもひかえめにする。風の強い演出は、ほかの街で使う */
const CALM_TOWN = /^norn-/, CALM_GUST = 0.4;
const GUST = { value: new THREE.Vector2(-999, 0) }, GUST_LEAN = 2.5, GUST_GAP = [20, 25], GUST_SPEED = 7;
const GRASS_WAVE_MAPS = /^meadow-|^norn-kingsroad/, GRASS_WAVE_W = 3.2, GRASS_WAVE_COLOR = 0xf2ffd0, GRASS_WAVE_OP = 0.3; // 草原をわたる風のつや：出す地図・帯のはば（マス）・色・こさ
const SWAY_NOPUSH = { value: 0 }, PUSH_ASSETS = /^placeholder:(wildflowers|garden_flower_lavender|bush|garden_flower_tall|garden_wildflowers_patch|garden_flower_bush_rose)$/, PUSH_LEAN = 0.3;
function swayMaterial(m, amp, ph, h, push = SWAY_NOPUSH) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uSwayA = { value: amp }; sh.uniforms.uSwayP = { value: ph }; sh.uniforms.uSwayH = { value: h }; sh.uniforms.uSwayU = push; sh.uniforms.uGust = GUST;
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uSwayA;\nuniform float uSwayP;\nuniform float uSwayH;\nuniform float uSwayU;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float sk = clamp((position.y + uSwayH * 0.5) / uSwayH, 0.0, 1.0); sk *= sk; transformed.x += uSwayA * sk * (sin(uSwayT * 1.1 + uSwayP) + 0.35 * sin(uSwayT * 2.7 + uSwayP * 1.7)) + uSwayU * sk; vec4 gw = modelMatrix * vec4(position, 1.0); float gq = (gw.x - uGust.x) / 3.5; transformed.x += uSwayA * sk * uGust.y * exp(-gq * gq) * (' + GUST_LEAN.toFixed(1) + ' + 1.2 * sin(uSwayT * 5.0 + uSwayP)); }');
  };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + '-sway';
  return m;
}
// 炉のかげろう（779-733）：火の上の空気がゆらいで、うしろのれんがが、ゆらゆら波うって見える。絵の読む所を、帯の中だけ少しずつずらす。帯［左, 右, 上, 下］（絵の左上からの割合）
/** @type {Record<string, number[]>} */
const HEAT_HAZE = { 'furn-forge_hearth': [0.28, 0.72, 0.6, 0.84], 'furn-baking_oven': [0.3, 0.7, 0.4, 0.54] /* パンがまの口（779-734） */, 'furn-witch_cauldron_hearth': [0.37, 0.63, 0.76, 0.89] /* 森の奥の家の大釜の下の火（779-734） */ };
const HAZE_AMP = 0.012; /* 0.006 では町の部屋のカメラで火のちらつきと見分けられなかった */ // ずらす大きさ（絵の幅の割合）
/** @param {any} m @param {number[]} b */
function heatHaze(m, [x0, x1, y0, y1]) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m), f = (/** @type {number} */ v) => v.toFixed(3);
  m.onBeforeCompile = (/** @type {any} */ sh, /** @type {any} */ r) => { prev?.call(m, sh, r); sh.uniforms.uSwayT = SWAY_T;
    sh.fragmentShader = 'uniform float uSwayT;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec2 hzUv = vMapUv; { float fy = 1.0 - vMapUv.y; float k = smoothstep(${f(x0)}, ${f(x0 + 0.06)}, vMapUv.x) * (1.0 - smoothstep(${f(x1 - 0.06)}, ${f(x1)}, vMapUv.x)) * smoothstep(${f(y0)}, ${f(y0 + 0.07)}, fy) * (1.0 - smoothstep(${f(y1 - 0.05)}, ${f(y1)}, fy)) * (0.6 + 0.4 * sin(uSwayT * 1.3));
  hzUv += vec2(sin(fy * 95.0 - uSwayT * 7.0) * ${f(HAZE_AMP)}, sin(vMapUv.x * 70.0 + uSwayT * 5.0) * ${f(HAZE_AMP * 0.5)}) * k; }
` + THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, hzUv )')); };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '-haze'; m.needsUpdate = true;
}
const SORT_BFLY_H = 0.5, SORT_BFLY_AT = [-0.01, 0.42]; // 薬草の仕分け台のちょう（779-740）：飛ぶ高さのもと、とまる所（台の絵のまん中から、絵のはば・高さに対して。かごの葉の上＝herb_sort_table.webp の上から 8%）
const TUB_RING_AT = [0.336, 0.8], TUB_RING_S = [0.5, 0.2], TUB_NEAR = 6.5 /* 2.6・4.5 では、たらいが人にかくれずに見える部屋の右がわを歩いても届かなかった（2階の木の床は部屋じゅうでひびく） */, TUB_GAP = 0.8, TUB_T = 1.8; // 客室のたらいの水の輪（779-746）：水面の中心（絵のはばの割合・下からの高さの割合）・いちばん広がった輪の大きさ（絵のはば・高さの割合）・近さ（マス）・足音ごとの間（秒）・1つの輪の秒
const DESK_LADY_K = 1.1, DESK_LADY_Y = 0.79; // 帳面の机のてんとう虫（779-739）：大きさ（りんごのかごの虫を1として。0.45 では画面で 4 画素の点で見えなかった）、歩く高さ（机の絵の下から。天板の手前のふち＝ledger_desk.webp の上から 97 画素）
const SILL_BIRD_H = 0.36, SILL_BIRD_AT = -0.12; // 窓の台のすずめ（779-742）：大きさ、とまる所（窓のまん中から手前へ、窓のはばに対して。0.28 では画面の右はしで切れかけた）
const CRATE_BIRD_H = 0.42, CRATE_BIRD_AT = [0.05, 0.5]; // 倉庫の木箱のすずめ（779-736）：大きさ、とまる所（木箱の絵のまん中からの横・上下。0.5 で絵の上のはし）
/** 吊った物（洗濯ひも・旗の飾り）の風のゆれ（2026-12-06 自動改善）。ひもの両はし（板の左右のはし）は動かさず、まん中で、ひもから下にいくほど大きく横へゆれ、少し前後にもなびく */
const HANG_SWAY = { 'placeholder:laundry': [0.14, 0.6], 'placeholder:se_laundry': [0.14, 0.6], 'placeholder:bunting': [0.1, 0.12], 'placeholder:flag-string': [0.1, 0.12], 'placeholder:festival-banner': [0.1, 0.9, 0], 'placeholder:awning-green': [0.05, 0.22], 'placeholder:awning-red': [0.05, 0.22], 'placeholder:awning-wheat': [0.05, 0.22], 'placeholder:nw_herbs_rack': [0.07, 0.24], 'placeholder:herbs': [0.09, 0.55] }; // 薬草の干し棚（2026-12-06）：棒から下げた束が、ひと束ずつ少しずれて小さくゆれる（左右の柱は止める） // 庇（2026-12-06）：上の棒と左右の木の支えは止めたまま、布のすそ（波の形）だけが小さくはためく。すそは板の高さの約 2 割下 // [ゆれの大きさ, ひもから何割下で一番ゆれるか]（旗はひものすぐ下で小さいので、すぐ大きくゆらす）
/** 人がそばを通った時のゆれ（2026-12-11 779-575）：uA の大きさで、壁の飾りは上の釘から下ほど大きく、つぼのほうきと杖は口から上ほど大きく（1本ずつ少しずれて）ゆれる
 * @param {any} m 材料 @param {number} h 板の高さ @param {'hang' | 'jar'} how @param {{value:number}} uA */
function passSwayMaterial(m, h, how, uA) {
  const k = how === 'jar' ? 'clamp((position.y / H + 0.5 - 0.4) / 0.6, 0.0, 1.0)' : 'clamp(0.47 - position.y / H, 0.0, 1.0)', ph = how === 'jar' ? 'step(0.0, position.x) * 1.5' : 'position.y * 0.35';
  m.onBeforeCompile = (/** @type {any} */ sh) => { sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uPsA = uA; sh.vertexShader = 'uniform float uSwayT;\nuniform float uPsA;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  { float k = ${k}; float s = uPsA * sin(uSwayT * ${how === 'jar' ? '4.6' : '3.0'} + ${ph}); transformed.x += s * k; transformed.y += abs(s) * k * 0.12; }`.replaceAll('H', h.toFixed(3))); };
  m.customProgramCacheKey = () => `-pass-${how}-${h.toFixed(3)}`; return m;
}
const HANG_GUST = 1.5; // 風のひと吹きのとき、吊った物がふだんのゆれの何倍はためくか
function hangSwayMaterial(m, amp, ph, w, h, dep = 0.6, pin = 1) { // pin：1＝ひもの両はしを止める（洗濯ひも・旗）、0＝はしも自由（上の棒から下がる垂れ幕。2026-12-06）
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uHangA = { value: amp }; sh.uniforms.uHangP = { value: ph }; sh.uniforms.uHangW = { value: w }; sh.uniforms.uHangH = { value: h }; sh.uniforms.uHangD = { value: dep }; sh.uniforms.uHangE = { value: pin }; sh.uniforms.uGust = GUST; // 風のひと吹きが通ると、速く大きくはためく（2026-12-07）
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uHangA;\nuniform float uHangP;\nuniform float uHangW;\nuniform float uHangH;\nuniform float uHangD;\nuniform float uHangE;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float xn = position.x / (uHangW * 0.5); float ex = mix(1.0, clamp(1.0 - xn * xn, 0.0, 1.0), uHangE); float dy = clamp((uHangH * 0.5 - position.y) / (uHangH * uHangD), 0.0, 1.0); float k = ex * dy;\n    transformed.x += uHangA * k * (sin(uSwayT * 1.3 + uHangP + position.x * 0.7) + 0.3 * sin(uSwayT * 3.1 + uHangP * 1.3));\n    transformed.z += uHangA * 0.8 * k * sin(uSwayT * 2.0 + uHangP + position.x * 1.4);\n    vec4 gw = modelMatrix * vec4(position, 1.0); float gq = (gw.x - uGust.x) / 3.5; float gg = uHangA * k * uGust.y * exp(-gq * gq) * ' + HANG_GUST.toFixed(1) + ';\n    transformed.x += gg * (1.0 + sin(uSwayT * 7.0 + uHangP + position.x * 2.0)); transformed.z += gg * 0.8 * sin(uSwayT * 9.0 + uHangP + position.x * 3.0); }');
  };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + '-hang';
  return m;
}
// 吊り看板のゆれ（2026-12-06 自動改善）：壁の金具と柱は動かさず、鎖から下の看板だけが、鎖の付け根を支点に小さく左右へふれる（ひとかたまりで、曲がらない）
// 看板の絵（signs-*・*_sign_landmark・sw_inn_cup_sign）は、上 3 割が金具、左のはし 1 割が壁の柱。絵はほぼ正方形で、板の上のはしから吊ってある
const SIGN_SWING = /^placeholder:(sign-|nw_tool_sign_landmark|se_bread_sign_landmark|sw_boot_sign_landmark|sw_inn_cup_sign)/;
// 風のひと吹き（GUST）が通ると、看板は東へ大きくふれ、屋台の日よけは速く波打ち、植えこみ・花壇・鉢植えの草花も草木と同じようになびく（2026-12-07）
function signSwingMaterial(m, ph, w, h) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey, art = Math.min(h, w * 1.03);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uSgP = { value: ph }; sh.uniforms.uSgY = { value: h * 0.5 - art * 0.3 }; sh.uniforms.uSgX = { value: -w * 0.5 + w * 0.1 }; sh.uniforms.uGust = GUST;
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uSgP;\nuniform float uSgY;\nuniform float uSgX;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float d = max(0.0, uSgY - position.y); float mk = smoothstep(uSgX, uSgX + 0.08, position.x); float a = 0.07 * (sin(uSwayT * 1.5 + uSgP) + 0.25 * sin(uSwayT * 3.4 + uSgP * 1.7));\n    float gq = ((modelMatrix * vec4(position, 1.0)).x - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);\n    a += 0.1 * gg * (1.0 + 0.6 * sin(uSwayT * 5.0 + uSgP));\n    transformed.x += a * d * mk; transformed.z += 0.5 * a * d * mk * sin(uSwayT * 0.9 + uSgP); }');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-sign';
  return m;
}
// 店の絵にかいてある吊り看板のゆれ（2026-12-07 自動改善）：絵の画素で［看板の左, 右, 鎖の上, 看板の下, 絵の幅, 絵の高さ］。看板の線にそって板を分け、看板の下の2つの角だけを左右に動かす
const SHOP_SIGNS = {
  'shop_bakery.webp': [385, 435, 275, 336, 436, 512], 'shop_cloth.webp': [150, 192, 307, 370, 440, 512], 'shop_eatery.webp': [381, 437, 298, 362, 437, 512], 'shop_general.webp': [2, 48, 265, 337, 435, 512],
  'shop_herbal.webp': [379, 425, 298, 362, 430, 512], 'shop_repair.webp': [387, 447, 243, 301, 462, 512], 'shop_transport.webp': [268, 313, 285, 340, 450, 512], 'shop_travel.webp': [384, 436, 286, 347, 440, 512],
};
// 店の絵にかいてある布の日よけ（2026-12-07 自動改善）：［左, 右, 上の棒, すそ］（画素）。すそだけが波打ち、棒と左右のはしは止まったまま
const SHOP_AWNINGS = { 'shop_bakery.webp': [33, 241, 280, 330], 'shop_cloth.webp': [195, 408, 300, 337], 'shop_eatery.webp': [195, 370, 301, 347], 'shop_travel.webp': [178, 371, 296, 335] };
/** @param {any} mesh @param {number[]} sg @param {number[]|undefined} aw @param {number} ph @param {number} w @param {number} h */
function shopSignSwing(mesh, sg, aw, ph, w, h) {
  const [x0, x1, top, y1, W, H] = sg, mg = 18, m = mesh.material; // mg：看板のまわりの、のびちぢみする壁の幅
  const line = (/** @type {number[]} */ v, /** @type {number} */ max) => [...new Set([0, max, ...v.map((x) => Math.min(max, Math.max(0, x)))])].sort((p, q) => p - q);
  const xs = line([x0 - mg, x0, x1, x1 + mg, ...(aw ? Array.from({ length: 13 }, (_, i) => aw[0] + (aw[1] - aw[0]) * i / 12) : [])], W), ys = line([top, y1, y1 + mg, ...(aw ? [aw[2], aw[3], aw[3] + 14] : [])], H);
  const up = (/** @type {number} */ v, /** @type {number} */ p, /** @type {number} */ q) => Math.min(1, Math.max(0, (v - p) / (q - p))); // p で 0、q で 1
  const left = x0 < mg ? 1 : 0, right = x1 + mg > W ? 1 : 0; // 看板が絵のはしにあるときは、はしの線もいっしょに動かす（看板が切れない）
  const g = new THREE.PlaneGeometry(w, h, xs.length - 1, ys.length - 1), k = new Float32Array(xs.length * ys.length * 2);
  ys.forEach((y, j) => xs.forEach((x, i) => {
    const n = j * xs.length + i; g.attributes.position.setXY(n, (x / W - 0.5) * w, (0.5 - y / H) * h); g.attributes.uv.setXY(n, x / W, 1 - y / H);
    k[n * 2] = Math.max(left && x < x0 ? 1 : 0, right && x > x1 ? 1 : 0, Math.min(up(x, x0 - mg, x0), up(x, x1 + mg, x1))) * Math.min(up(y, top, y1), up(y, y1 + mg, y1)) * (y1 - top) / H * h;
    if (aw) k[n * 2 + 1] = Math.min(up(x, aw[0], aw[0] + 20), up(x, aw[1], aw[1] - 20)) * Math.min(up(y, aw[2], aw[3]), up(y, aw[3] + 14, aw[3]));
  }));
  g.setAttribute('aSign', new THREE.BufferAttribute(k, 2)); mesh.geometry.dispose(); mesh.geometry = g; // x：看板、y：日よけのすそ
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uGust = GUST; sh.uniforms.uSsP = { value: ph };
    sh.vertexShader = 'attribute vec2 aSign;\nuniform float uSwayT;\nuniform vec2 uGust;\nuniform float uSsP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  if (aSign.x + aSign.y > 0.0) { float gq = ((modelMatrix * vec4(position, 1.0)).x - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);
    transformed.x += aSign.x * (0.08 * (sin(uSwayT * 1.5 + uSsP) + 0.25 * sin(uSwayT * 3.4 + uSsP * 1.7)) + 0.07 * gg * (1.0 + 0.6 * sin(uSwayT * 5.0 + uSsP)));
    transformed.y += aSign.y * (0.045 * sin(uSwayT * 2.2 - position.x * 3.2 + uSsP) + 0.05 * gg * sin(uSwayT * 7.0 - position.x * 4.0 + uSsP)); transformed.x += aSign.y * 0.02 * sin(uSwayT * 1.3 + uSsP); }`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-shopsign';
}
// 家と店の絵にかいてある、窓辺と戸口の花のそよぎ（2026-12-07 自動改善）：花の帯［左, 上, 右, 下］（画素）の中だけ、絵の読む所を横へ少しずらす（花箱・窓・壁は止まったまま）。風のひと吹きが通ると、そろってなびく
const HOUSE_FLOWERS = {
  'house_a_narrow.webp': [[100, 185, 180, 218], [98, 320, 178, 350]],
  'house_b_sideroof.webp': [[103, 220, 158, 250], [228, 220, 290, 250], [355, 222, 415, 250], [308, 346, 350, 378], [350, 362, 405, 388], [82, 386, 130, 422], [228, 403, 262, 432]],
  'house_c_stepgable.webp': [[112, 146, 150, 164], [205, 146, 247, 164], [50, 272, 98, 300], [156, 272, 204, 300], [260, 272, 308, 300], [50, 415, 102, 445], [257, 412, 310, 445]],
  'house_d_workshop.webp': [[133, 215, 235, 250], [272, 215, 377, 250], [72, 405, 130, 452], [380, 410, 450, 445]],
  'house_e_archway.webp': [[190, 180, 325, 220], [98, 365, 166, 397], [45, 395, 88, 433], [165, 398, 210, 435]],
  'house_f_corner.webp': [[88, 250, 152, 283], [245, 250, 310, 283], [373, 250, 460, 278], [250, 405, 338, 443], [30, 420, 92, 470], [365, 415, 415, 470]],
  'house_home_2f.webp': [[96, 240, 178, 275], [276, 240, 352, 275], [283, 408, 340, 440], [376, 425, 415, 455], [28, 452, 90, 500]],
  'house_merchant_3f.webp': [[160, 138, 222, 165], [60, 265, 110, 292], [153, 258, 232, 285], [272, 265, 325, 292], [315, 435, 365, 470], [20, 435, 70, 475]],
  'inn_silver_deer.webp': [[88, 178, 142, 202], [212, 170, 308, 198], [368, 178, 420, 202], [88, 283, 142, 302], [205, 276, 308, 300], [365, 283, 420, 302]], // 1階の窓は、くりぬきがあるので動かさない
  'shop_bakery.webp': [[88, 210, 180, 240], [245, 210, 342, 240]], 'shop_cloth.webp': [[120, 210, 187, 240], [255, 210, 320, 240]], 'shop_eatery.webp': [[58, 208, 145, 243], [272, 212, 350, 250]],
  'shop_general.webp': [[165, 192, 272, 220], [50, 465, 100, 500], [350, 452, 398, 495]], 'shop_herbal.webp': [[163, 215, 278, 248], [50, 468, 92, 505]], 'shop_repair.webp': [[145, 228, 232, 255]],
  'shop_transport.webp': [[108, 200, 190, 226], [268, 200, 348, 226]], 'shop_travel.webp': [[262, 205, 332, 240], [327, 433, 390, 473]],
  'village_house_b.webp': [[200, 224, 262, 250]], 'village_house_c.webp': [[315, 253, 392, 280]],
};
// 軒先に下がった物（2026-12-07 自動改善）：雑貨屋の鍋とかご、工房のおの・縄・花かご［左, 下げた所, 右, 底］（画素）。下へいくほど大きく、ひとかたまりで左右にふれる
const HOUSE_HANGS = { 'shop_general.webp': [[234, 262, 270, 311], [272, 262, 295, 307], [319, 262, 352, 310], [354, 262, 388, 310]], 'house_d_workshop.webp': [[379, 302, 404, 353], [406, 300, 422, 367], [423, 302, 473, 370]] };
const HANG_SWING = [3.5, 3.0]; // ふだんのふれ・風のひと吹きで足すふれ（画素）
// 壁と屋根のツタ（2026-12-07 自動改善）：ツタのある所［左, 上, 右, 下］（画素）の、緑の葉だけがさざめく（柱・石・壁は止まったまま）。風のひと吹きが通ると、葉の波がわたる
const HOUSE_IVY = {
  'house_a_narrow.webp': [[5, 145, 80, 505], [205, 180, 250, 365], [150, 440, 250, 510]], 'house_b_sideroof.webp': [[35, 280, 135, 400], [262, 285, 345, 350]], 'house_c_stepgable.webp': [[262, 50, 350, 270], [10, 315, 125, 510]],
  'house_d_workshop.webp': [[385, 145, 480, 285]], 'house_e_archway.webp': [[5, 140, 75, 460], [470, 160, 512, 330], [345, 300, 440, 440]], 'house_f_corner.webp': [[10, 220, 58, 420], [58, 285, 130, 420], [285, 125, 345, 180]],
  'house_home_2f.webp': [[5, 145, 80, 300], [375, 275, 455, 450]], 'house_merchant_3f.webp': [[5, 150, 75, 350], [345, 180, 383, 380]], 'inn_silver_deer.webp': [[15, 140, 80, 480], [460, 160, 505, 450]],
  'shop_bakery.webp': [[0, 220, 50, 500], [285, 80, 385, 265]], 'shop_cloth.webp': [[20, 170, 110, 380], [360, 250, 405, 300]], 'shop_eatery.webp': [[20, 150, 65, 290], [370, 170, 400, 300]], 'shop_general.webp': [[225, 35, 320, 165], [88, 190, 120, 265], [385, 290, 412, 400]],
  'shop_herbal.webp': [[15, 290, 55, 400]] /* 柱も緑の木なので、石の壁の所だけ */, 'shop_repair.webp': [[35, 125, 115, 390]], 'shop_transport.webp': [[15, 100, 120, 270], [355, 205, 440, 330]], 'shop_travel.webp': [[325, 70, 405, 260], [20, 230, 65, 400]],
  'village_house_a.webp': [[35, 155, 145, 300]], 'village_house_b.webp': [[15, 165, 100, 300]], 'village_house_c.webp': [[430, 235, 470, 350], [45, 290, 80, 350]],
};
const IVY_SWAY = [1.5, 5.0]; // ふだんのさざめき・風のひと吹きで足す分（画素）
const FLOWER_SWAY = [5.0, 5.0]; // ふだんのゆれ・風のひと吹きで足すゆれ（画素）
/** @param {any} m @param {string} file @param {number} ph @param {number} W 絵の幅 @param {number} H 絵の高さ */
const HF_MAX = [Object.values(HOUSE_FLOWERS), Object.values(HOUSE_HANGS), Object.values(HOUSE_IVY)].map((vs) => Math.max(1, ...vs.map((b) => b.length))); // 1枚の絵の花・下げ物・ツタの場所の数の上限
function houseFlowerMaterial(m, file, ph, W, H) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey, f = (/** @type {number} */ v) => v.toFixed(1);
  // 家の絵ごとの花・下げ物・ツタの場所は、シェーダーに書きこまず値（uniform）で渡す。前は絵ごとに別のシェーダーになり、町の家の絵の数だけ作っていた（2026-12-11 重さの点検19回め）
  const v4 = (/** @type {number[][]} */ bs, /** @type {number} */ n) => Array.from({ length: n }, (_, k) => new THREE.Vector4(...(bs[k] ?? [0, 0, 1, 1])));
  const U = { uHfF: { value: v4(HOUSE_FLOWERS[file] ?? [], HF_MAX[0]) }, uHfH: { value: v4(HOUSE_HANGS[file] ?? [], HF_MAX[1]) }, uHfI: { value: v4(HOUSE_IVY[file] ?? [], HF_MAX[2]) },
    uHfN: { value: new THREE.Vector3((HOUSE_FLOWERS[file] ?? []).length, (HOUSE_HANGS[file] ?? []).length, (HOUSE_IVY[file] ?? []).length) }, uHfWH: { value: new THREE.Vector2(W, H) } };
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uGust = GUST; sh.uniforms.uHfP = { value: ph }; Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying float vHfX;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vHfX = (modelMatrix * vec4(position, 1.0)).x;');
    sh.fragmentShader = `uniform float uSwayT;\nuniform vec2 uGust;\nuniform float uHfP;\nvarying float vHfX;\nuniform vec4 uHfF[${HF_MAX[0]}];\nuniform vec4 uHfH[${HF_MAX[1]}];\nuniform vec4 uHfI[${HF_MAX[2]}];\nuniform vec3 uHfN;\nuniform vec2 uHfWH;
float hfBand(vec2 q, vec4 b) { vec2 t = (q - b.xy) / (b.zw - b.xy); if (t.x <= 0.0 || t.x >= 1.0 || t.y <= 0.0 || t.y >= 1.0) return 0.0; return smoothstep(0.0, 0.12, t.x) * smoothstep(0.0, 0.12, 1.0 - t.x) * smoothstep(0.0, 0.3, t.y) * smoothstep(0.0, 0.6, 1.0 - t.y); }
float hfIvy(vec2 q, vec4 b) { return smoothstep(b.x, b.x + 6.0, q.x) * (1.0 - smoothstep(b.z - 6.0, b.z, q.x)) * smoothstep(b.y, b.y + 8.0, q.y) * (1.0 - smoothstep(b.w - 8.0, b.w, q.y)); }
float hfLeaf(vec4 c) { return smoothstep(1.35, 1.7, c.g / max(c.b, 0.004)) * smoothstep(0.72, 0.85, c.g / max(c.r, 0.004)) * step(0.35, c.a); } // 緑の葉か（明るさに直した色で）
float hfHang(vec2 q, vec4 b) { return smoothstep(b.x - 7.0, b.x, q.x) * (1.0 - smoothstep(b.z, b.z + 7.0, q.x)) * (1.0 - smoothstep(b.w, b.w + 7.0, q.y)) * clamp((q.y - b.y) / (b.w - b.y), 0.0, 1.0); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  vec2 hq = vec2(vMapUv.x * uHfWH.x, (1.0 - vMapUv.y) * uHfWH.y); float hk = 0.0;
  for (int k = 0; k < ${HF_MAX[0]}; k++) { if (float(k) >= uHfN.x) break; hk = max(hk, hfBand(hq, uHfF[k])); }
  float hh = 0.0; for (int k = 0; k < ${HF_MAX[1]}; k++) { if (float(k) >= uHfN.y) break; hh = max(hh, hfHang(hq, uHfH[k])); }
  float gq = (vHfX - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);
  if (hk > 0.0) {
    hk *= ${f(FLOWER_SWAY[0])} * (0.7 * sin(uSwayT * 1.5 - hq.x * 0.06 + uHfP) + 0.3 * sin(uSwayT * 3.3 - hq.x * 0.17 + hq.y * 0.1 + uHfP)) + ${f(FLOWER_SWAY[1])} * gg * (0.7 + 0.3 * sin(uSwayT * 6.0 - hq.x * 0.1)); }
  hk += hh * (${f(HANG_SWING[0])} * (0.8 * sin(uSwayT * 1.7 + uHfP) + 0.2 * sin(uSwayT * 3.7 + uHfP)) + ${f(HANG_SWING[1])} * gg * (0.6 + 0.4 * sin(uSwayT * 5.0)));
  vec2 hdx = dFdx(vMapUv), hdy = dFdy(vMapUv); vec4 hc = textureGrad(map, vMapUv - vec2(hk / uHfWH.x, 0.0), hdx, hdy);
  float hi = 0.0; for (int k = 0; k < ${HF_MAX[2]}; k++) { if (float(k) >= uHfN.z) break; hi = max(hi, hfIvy(hq, uHfI[k])); }
  if (hi > 0.0 && hk == 0.0) { hi *= ${f(IVY_SWAY[0])} * sin(uSwayT * 2.1 - hq.x * 0.13 + hq.y * 0.09 + uHfP) + ${f(IVY_SWAY[1])} * gg * (0.4 + 0.6 * sin(uSwayT * 8.0 - hq.x * 0.12 + hq.y * 0.07));
    vec4 hl = textureGrad(map, vMapUv - vec2(hi / uHfWH.x, 0.3 * hi / uHfWH.y), hdx, hdy); hc = mix(hc, hl, max(hfLeaf(hc), hfLeaf(hl))); }
  diffuseColor *= hc;
#endif`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-flowers'; // 家の絵が変わっても同じシェーダー
}
// 屋台の日よけのはためき（2026-12-06 自動改善）：しまの日よけの、波形のすその所だけが、風で波打つ（波が横へ流れる）。柱と台は動かさない
// 屋台の絵（stall.webp）は板いっぱいに描いてある。日よけは上から 0.08〜0.33（すそ）、柱は左右のはし
const STALL_BAND = { 'placeholder:stall': [0.08, 0.33, 0.4], 'placeholder:flower-stall': [0.05, 0.24, 0.28] }; // 日よけの帯（絵の上からの割合）：［ゆれ始め・すそ・ここから下は止める］。花屋はすそのすぐ下に花があるので、早めに止める
function stallAwningMaterial(m, ph, w, h, band) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uStP = { value: ph }; sh.uniforms.uStW = { value: w }; sh.uniforms.uStH = { value: h }; sh.uniforms.uStB = { value: new THREE.Vector3(...band) }; sh.uniforms.uGust = GUST;
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uStP;\nuniform float uStW;\nuniform float uStH;\nuniform vec3 uStB;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float xn = position.x / (uStW * 0.5); float fy = (uStH * 0.5 - position.y) / uStH; float k = smoothstep(uStB.x, uStB.y, fy) * (1.0 - smoothstep(uStB.y, uStB.z, fy)) * smoothstep(0.0, 0.2, 1.0 - abs(xn));\n    transformed.y += 0.035 * k * sin(uSwayT * 2.2 - xn * 5.0 + uStP); transformed.x += 0.02 * k * sin(uSwayT * 1.3 + uStP); transformed.z += 0.04 * k * sin(uSwayT * 1.7 - xn * 3.0 + uStP);\n    float gq = ((modelMatrix * vec4(position, 1.0)).x - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);\n    transformed.y += 0.05 * k * gg * sin(uSwayT * 7.0 - xn * 6.0 + uStP); transformed.z += 0.06 * k * gg * sin(uSwayT * 8.0 - xn * 4.0 + uStP); }');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-stall';
  return m;
}
// 旅の荷物の掛け台のマント（2026-12-09 自動改善）：掛けた2枚のマントのすそが、風でゆっくりゆれる。柱・かばん・毛布は動かさない
// 絵（sw_travel_gear.webp、435×512）：マントは横 50〜328、肩が上から 118、すそが 320。柱にさわる左右のはしほど動かさない
function gearCloakMaterial(m, ph) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uGust = GUST; sh.uniforms.uGcP = { value: ph };
    sh.vertexShader = 'varying float vGcX;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGcX = (modelMatrix * vec4(position, 1.0)).x;');
    sh.fragmentShader = 'uniform float uSwayT;\nuniform vec2 uGust;\nuniform float uGcP;\nvarying float vGcX;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  vec2 cq = vec2(vMapUv.x * 435.0, (1.0 - vMapUv.y) * 512.0); float cg = (vGcX - uGust.x) / 3.5; cg = uGust.y * exp(-cg * cg);
  float ck = clamp((cq.y - 118.0) / 198.0, 0.0, 1.0) * (1.0 - smoothstep(314.0, 324.0, cq.y)) * smoothstep(52.0, 95.0, cq.x) * (1.0 - smoothstep(285.0, 328.0, cq.x));
  ck *= 9.0 * sin(uSwayT * 1.5 - cq.x * 0.012 + cq.y * 0.008 + uGcP) + cg * (7.0 + 5.0 * sin(uSwayT * 6.0 - cq.x * 0.03));
  diffuseColor *= textureGrad(map, vMapUv - vec2(ck / 435.0, 0.0), dFdx(vMapUv), dFdy(vMapUv));
#endif`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-cloak';
}
// 荷馬車の幌（2026-12-07 自動改善）：まくり上げた布のすそが波打ち、前と後ろで結んだ布のはしが左右にゆれる。風のひと吹きが通ると大きく。骨・荷物・車輪は動かさない
// 絵（cart.webp・ne_covered_cart.webp、512×303）：すそは上から 0.2〜0.27、幌の骨は横 0.455 と 0.733、結んだ布のはしは左 0.18〜0.26・右 0.9〜1 の、上から 0.4〜0.62
const CART_ASSETS = /^placeholder:(cart|ne_covered_cart)$/;
function cartClothMaterial(m, ph, w, h, artH) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uGust = GUST; sh.uniforms.uCaP = { value: new THREE.Vector4(ph, w, h, artH) };
    sh.vertexShader = 'uniform float uSwayT;\nuniform vec2 uGust;\nuniform vec4 uCaP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float fx = position.x / uCaP.y + 0.5; float fy = 1.0 - (position.y + uCaP.z * 0.5) / uCaP.w; float gq = ((modelMatrix * vec4(position, 1.0)).x - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);
    float hem = smoothstep(0.08, 0.22, fy) * (1.0 - smoothstep(0.26, 0.32, fy)) * smoothstep(0.02, 0.07, abs(fx - 0.455)) * smoothstep(0.02, 0.07, abs(fx - 0.733)) * smoothstep(0.28, 0.34, fx) * (1.0 - smoothstep(0.85, 0.91, fx));
    float tail = smoothstep(0.4, 0.6, fy) * (1.0 - smoothstep(0.61, 0.64, fy)) * (1.0 - smoothstep(0.23, 0.27, fx) + smoothstep(0.91, 0.95, fx));
    transformed.y += uCaP.w * hem * (0.012 * sin(uSwayT * 1.9 - fx * 14.0 + uCaP.x) + 0.02 * gg * sin(uSwayT * 7.0 - fx * 16.0 + uCaP.x));
    transformed.x += uCaP.w * tail * (0.022 * sin(uSwayT * 1.6 + fx * 2.0 + uCaP.x) + gg * (0.03 + 0.025 * sin(uSwayT * 8.0 + fx * 3.0))); }`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-cart';
  return m;
}
// 石の植えこみの草花のそよぎ（2026-12-06 自動改善）：石の箱の上にのびた草と白い花だけが、風で左右にそよぐ（波が横へ流れる）。石の箱は動かさない
// 植えこみの絵（planter.webp、512×137）：草花は上から 0〜0.3、その下が石のふち。絵は板の下につめて描かれる（板より低い）ので、高さは絵の上のはし（artH）から数える
// 花壇（flowerbed.webp、512×94）：花と葉は上から 0〜0.55、その下が石。前は板の根もとからゆらしていて、花先が 0.015 マスしか動かず、石も少し動いていた（2026-12-06 こちらへ移した）
// 戸口の鉢植え（door_pots.webp・se_door_pots.webp、512×257、3つの鉢）：花と葉は上から 0〜0.42（まん中の大きい鉢のふちまで）。両わきの小さい鉢はもっと下にふちがあるので、ふちの近くの葉は止まったまま。se は showH で絵が板いっぱい（artH なし）なので、板の高さで数える（2026-12-06）
// 部屋の壁に下がっている物のゆれ（2026-12-07 自動改善）。top：ゆれ始める高さ（上から。ひも・板・かぎは動かさない）、cuts：となりの物との境め（横）、amp：人が通ったときのすそのゆれ（マス）、idle：ふだんのゆれ、sp：速さ、fix：動かさない横の範囲、rot：1枚の板ごと、上の輪を中心に回す
/** @type {Record<string, {top:number, cuts:[number, number], amp:number, idle:number, sp:number, fix?:[number, number], rot?:boolean, only?:[number, number, number], up?:boolean}>} */ /* up：下を支点に、上ほど大きく（立てた物） */ /* only：［左, 右, 下（上から）］の中だけゆらす。立っている台の上の1つだけをゆらす所 */
const FURN_HANG = {
  'furn-tool_rack': { top: 0.32, cuts: [0.19, 0.7], amp: 0.1, idle: 0, sp: 3.4, fix: [0.19, 0.55] }, // 木づち・やっとこ・のみ。かんなの棚は止まったまま
  'furn-shared_key_rack': { top: 0.06, cuts: [2, 2], amp: 0.05, idle: 0, sp: 4.2, rot: true }, // 宿の鍵の板
  'furn-witch_herb_bundles_ceiling': { top: 0.05, cuts: [0.315, 0.665], amp: 0.13, idle: 0.012, sp: 3.0 },
  'furn-shared_herbs': { top: 0.05, cuts: [0.315, 0.665], amp: 0.13, idle: 0.012, sp: 3.0 },
  'home-herbs': { top: 0.05, cuts: [0.315, 0.665], amp: 0.13, idle: 0.012, sp: 3.0 },
  'furn-shared_hearth_pot': { top: 0.03, cuts: [2, 2], amp: 0.11, idle: 0.006, sp: 2.7, rot: true }, // くさりで吊った鍋（2026-12-08）：上のかぎを中心に、くさりごとゆれる
  'furn-pots_basket_rack': { top: 0.22, cuts: [0.31, 0.607], amp: 0.1, idle: 0, sp: 3.8 },
  'furn-fabric_shelf': { top: 0.08, cuts: [0.215, 0.32], amp: 0.05, idle: 0, sp: 4.4, only: [0.1, 0.45, 0.335], up: true }, // 服と布の店の棚（779-735）：上の段に立てた布の巻き3本だけ、だれかが歩くと床の振動で、根もとを支点に1本ずつずれて小さくゆれる
  'furn-witch_dried_flowers_window': { top: 0.0, cuts: [0.22, 0.4], amp: 0.07, idle: 0.006, sp: 3.8, only: [0, 0.76, 0.5], up: true }, // 森の奥の家の窓辺の干した花（779-745）：びんにさした3つの花束の上だけ、だれかが通るとそよぐ（びんの口を支点に、束ごとに少しずれて）。ふだんも窓からの風でかすかに
  'furn-shared_bed': { top: 0.47, cuts: [0.45, 0.72], amp: 0.05, idle: 0.004, sp: 2.4, only: [0.2, 0.975, 0.74] }, // 宿や家のベッドのキルトのすそ（779-748）：ベッドのわきに垂れたつぎはぎのキルトのすそだけが、ふだんは窓からの風でかすかに、だれかが通るとふわっとゆれる（ふちの折り目から下。わくと足は動かさない）
  'furn-carrot_basket': { top: 0.02, cuts: [0.4, 0.62], amp: 0.06, idle: 0.004, sp: 5.2, only: [0.08, 0.92, 0.47], up: true }, // 台所のにんじんのかご（779-737）：かごの上に出た葉だけ、だれかが通るとさわさわゆれる（根もとを支点に、3つの束が少しずつずれて）
  'furn-farm_tool_rack': { top: 0.36, cuts: [2, 2], amp: 0.07, idle: 0, sp: 3.6, only: [0.62, 0.82, 0.575] }, // 村の家の農具かけ（779-732）：かぎにつるした小さなシャベルだけがゆれる。くわ・熊手は金具でとめてあり、下のかごも動かさない
};
// 食卓の器・お茶の卓の湯気（2026-12-07 自動改善）。湯気の出る所［横, 高さ］＝絵の左上からの割合
/** @type {Record<string, number[][]>} */
const FURN_SPIDER = { 'furn-witch_potion_shelf': [-0.07, 0.04], 'furn-closed_bookcase': [-0.07, 0.04] /* 閉じた本だなの左のはしの外（右は作業台や道具かけの前で暗い）（779-683：時計塔・塔の詰所・家の書斎） */ }; // 棚のすみのくも（2026-12-10 自動改善・779-390 で樽をはずした：低い樽の横では、天井のない宙から樽ほど大きなくもが下りてきて変だった）：棚の左のはしのすぐ外（明るい壁の前。棚や本の前だと暗くて見えなかった）で、糸をのばして、すうっと下りてきて、少しゆれてから、また上へもどる（絵の中の位置：横・上からの割合）
const FURN_FLOUR = { 'furn-kneading_table': [0.27, 0.12] }; // こね台の小麦粉（2026-12-09 自動改善）：生地の板（絵の左上）から、ときどき白い粉がふわっと舞い上がって消える（絵の中の位置：横・上からの割合）。昼だけ（夜はパンをこねていない。779-383）
const FURN_STEAM = { 'furn-shared_table_chairs': [[0.5, 0.1]], tableHome: [[0.5, 0.1]], 'furn-shared_pottery': [[0.4, 0.05]], 'furn-tea_table': [[0.41, 0.05], [0.385, 0.14], [0.62, 0.14]], 'furn-bread_shelf': [[0.3, 0.2, 1], [0.68, 0.46, 1], [0.3, 0.7, 1]], 'furn-shared_breadbasket': [[0.3, 0.2, 1], [0.68, 0.15, 1]] /* パン屋の棚とかご：焼きたてのパンの湯気。3つ目の 1＝白い湯気（茶色い棚の前では灰色が見えない） */ };
// 棚・机・台のガラスのビンと、たらいの水（2026-12-07 自動改善）。光る所［横, 高さ］＝絵の左上からの割合（ビンの肩のあたり。陶器のつぼは光らない）
/** @type {Record<string, number[][]>} */
const FURN_GLASS = {
  'furn-witch_potion_shelf': [[0.185, 0.165], [0.29, 0.185], [0.41, 0.16], [0.63, 0.175], [0.18, 0.31], [0.38, 0.32], [0.6, 0.3], [0.83, 0.335], [0.43, 0.47], [0.55, 0.475], [0.64, 0.485], [0.17, 0.6], [0.37, 0.61], [0.57, 0.61], [0.78, 0.63]],
  'furn-herb_bottle_shelf': [[0.56, 0.215], [0.73, 0.25], [0.33, 0.505], [0.72, 0.485], [0.42, 0.735]],
  'furn-witch_jars_table': [[0.14, 0.12], [0.29, 0.08], [0.76, 0.09], [0.85, 0.17]],
  'furn-shared_wash_tub': [[0.17, 0.25], [0.28, 0.22], [0.39, 0.25], [0.5, 0.23]], washTub: [[0.17, 0.25], [0.28, 0.22], [0.39, 0.25], [0.5, 0.23]],
  'furn-shared_bottles': [[0.04, 0.45], [0.15, 0.6], [0.275, 0.45], [0.39, 0.65], [0.53, 0.45], [0.65, 0.6], [0.79, 0.6]],
  'furn-shared_household_shelf': [[0.665, 0.665], [0.58, 0.705], [0.77, 0.71]], // 家の棚（2026-12-09 自動改善）：下の段の金物のなべの、ふたのつまみとふち
  cupboard: [[0.3, 0.12], [0.6, 0.135], [0.76, 0.175], [0.62, 0.355], [0.4, 0.445], [0.465, 0.665], [0.535, 0.665]], // 家の食器棚（2026-12-09 自動改善・25軒）：皿のふち・水差しの肩・扉の取っ手の金物
  chest: [[0.5, 0.26], [0.5, 0.4], [0.08, 0.08], [0.92, 0.08], [0.08, 0.45], [0.92, 0.45]], // 家の衣装箱（2026-12-09 自動改善・8軒）：真ん中の留め金と、両はしの鉄の帯のびょう
  'furn-shared_barrels': [[0.5, 0.26], [0.3, 0.265], [0.62, 0.45], [0.22, 0.74], [0.74, 0.74], [0.4, 0.93]], barrels: [[0.5, 0.26], [0.3, 0.265], [0.62, 0.45], [0.22, 0.74], [0.74, 0.74], [0.4, 0.93]], // 3つ積みの樽（2026-12-09 自動改善・87か所）：鉄の輪（たが）の上
  'furn-shared_key_rack': [[0.5, 0.045], [0.105, 0.62], [0.29, 0.62], [0.475, 0.62], [0.665, 0.62], [0.85, 0.62]], keyRack: [[0.5, 0.045], [0.105, 0.62], [0.29, 0.62], [0.475, 0.62], [0.665, 0.62], [0.85, 0.62]], // 宿の鍵かけ（2026-12-09 自動改善・5か所）：つり輪と、5本の鍵の持ち手の輪
  bottles: [[0.04, 0.45], [0.15, 0.6], [0.275, 0.45], [0.39, 0.65], [0.53, 0.45], [0.65, 0.6], [0.79, 0.6]], bottlesF: [[0.96, 0.45], [0.85, 0.6], [0.725, 0.45], [0.61, 0.65], [0.47, 0.45], [0.35, 0.6], [0.21, 0.6]], // 銀鹿亭の帳場の酒の棚（2026-12-09 自動改善）：びんの肩。F＝左右反転して並べた絵
  'furn-shared_scale': [[0.5, 0.05], [0.5, 0.15], [0.24, 0.66], [0.68, 0.66]], // 天秤の真鍮（2026-12-09 自動改善）：柱の先・柱の玉・おもりの肩。そばを通るとかたむく腕と皿には置かない（光が離れるので）
};
// 人がそばを通るとゆれる服（k＝ゆれる所の重み、lamp＝腕木から下がるランタンの重み。fx・fy は絵の左上からの割合）
// 食卓の椅子の背にかけた布（2026-12-08 自動改善。table_home と shared_table_chairs は同じ絵）：左右のはしから 0.09 まで、下は 0.41 まで。横にだけ動かすので、背の横木はゆがまない。布の下に見える柱（はしから 0.031 まで）は動かさない
const CHAIR_CLOTH = { k: 'smoothstep(0.05, 0.4, fy) * (1.0 - smoothstep(0.415, 0.435, fy)) * smoothstep(0.0, 0.012, min(fx, 1.0 - fx) - 0.031 * smoothstep(0.27, 0.33, fy)) * (1.0 - smoothstep(0.095, 0.135, min(fx, 1.0 - fx)))', fine: true, cols: 160, r: 2.6, amp: 0.085 };
/** @type {Record<string, {k:string, lamp?:string, fine?:boolean, cols?:number, r?:number, amp?:number}>} */
const RAIL_SWAY = {
  // パン屋の棚の布2枚（2026-12-08 自動改善）：棚板のふち（上から 0.285 と 0.76）から下がる。パン・棚・腕木は動かさない
  'furn-bread_shelf': { k: '(clamp((fy - 0.285) / 0.11, 0.0, 1.0) * (1.0 - smoothstep(0.4, 0.42, fy)) * smoothstep(0.595, 0.64, fx) * (1.0 - smoothstep(0.83, 0.875, fx)) + clamp((fy - 0.76) / 0.085, 0.0, 1.0) * (1.0 - smoothstep(0.845, 0.87, fy)) * smoothstep(0.63, 0.675, fx) * (1.0 - smoothstep(0.825, 0.86, fx)))', fine: true, r: 2.6, amp: 0.05 },
  // 食器棚の布2枚（2026-12-08 自動改善）：棚板のふち（上から 0.255 と 0.48）から下がる。食器・棚・とびらは動かさない
  'furn-shared_cupboard': { k: '(clamp((fy - 0.255) / 0.095, 0.0, 1.0) * (1.0 - smoothstep(0.35, 0.365, fy)) * smoothstep(0.58, 0.63, fx) * (1.0 - smoothstep(0.84, 0.87, fx)) + clamp((fy - 0.475) / 0.06, 0.0, 1.0) * (1.0 - smoothstep(0.537, 0.55, fy)) * smoothstep(0.63, 0.69, fx) * (1.0 - smoothstep(0.84, 0.875, fx)))', fine: true, r: 2.6, amp: 0.05 },
  // 布屋の裁ち台の布（2026-12-08 自動改善）：台の手前のふち（上から 0.28）から下がる右がわだけ。はさみ・台・脚は動かさない
  'furn-cutting_table': { k: 'clamp((fy - 0.28) / 0.18, 0.0, 1.0) * (1.0 - smoothstep(0.465, 0.49, fy)) * smoothstep(0.6, 0.68, fx) * (1.0 - smoothstep(0.885, 0.918, fx))', fine: true, r: 3, amp: 0.06 },
  'furn-shared_table_chairs': CHAIR_CLOTH, tableHome: CHAIR_CLOTH,
  // 粉をこねる台の布巾（2026-12-07 自動改善）：台のはし（上から 0.12）から下がり、すそは 0.43 まで。台・脚・粉袋は動かさない
  'furn-kneading_table': { k: 'clamp((fy - 0.12) / 0.3, 0.0, 1.0) * (1.0 - smoothstep(0.43, 0.46, fy)) * (1.0 - smoothstep(0.145, 0.185, fx))', fine: true, r: 3, amp: 0.07 },
  'furn-clothes_rail': { k: 'clamp((fy - 0.13) / 0.69, 0.0, 1.0) * (1.0 - smoothstep(0.82, 0.85, fy)) * smoothstep(0.1, 0.14, fx) * (1.0 - smoothstep(0.86, 0.9, fx))' },
  // 旅の道具かけ（2026-12-07 自動改善）：外套2枚とランタンだけ。下のかばん・柱・台は動かさない
  'furn-shared_travel_gear': { k: 'clamp((fy - 0.2) / 0.43, 0.0, 1.0) * (1.0 - smoothstep(0.64, 0.68, fy)) * smoothstep(0.1, 0.16, fx) * (1.0 - smoothstep(0.68, 0.74, fx))', lamp: 'clamp((fy - 0.05) / 0.18, 0.0, 1.0) * (1.0 - step(0.26, fy)) * smoothstep(0.84, 0.88, fx) * 0.7' },
};
// 家具の絵の中の火（2026-12-07 自動改善）。fires：［横（まん中から）, 高さ（下から）, 火あかりの幅, 火の粉の数, 火の粉の上がる高さ（マス）］、steam：湯気の出る所［横, 高さ］。どれも（上がる高さのほかは）絵の高さを 1 とした割合
/** @type {Record<string, {fires:number[][], steam?:number[]}>} */
/** 鍛冶屋の焼き入れの水おけ（779-682）：炉のそばの水おけから、焼いた鉄を入れたばかりのように、うすい湯気が上がる（鍛冶屋の部屋の水おけだけ。家の水おけには出さない）。［横＝水面のまん中, 高さ＝水面］ */
const QUENCH_STEAM = { fires: [], steam: [-0.5, 0.75] }; // 湯気は右へ流れるので、出る所は水面の左より
const FURN_FIRES = {
  'furn-chamberstick': { fires: [[-0.05, 0.82, 1.5, 0, 0]] }, // 寝室の長持の上の手燭（2026-12-08 自動改善）：夜だけ火がともる。昼は火のない絵（chamberstick_out）
  'furn-shared_travel_gear': { fires: [[0.345, 0.845, 0.22, 0, 0]] }, // 腕木のランタン
  'furn-forge_hearth': { fires: [[0, 0.176, 0.32, 5, 0.6]] },
  'furn-anvil': { fires: [[0.06, 0.95, 0.3, 3, 0.25]] }, // 金床の上の、打ちかけの赤い鉄（2026-12-10 779-444）：鉄が赤くほてり、火の粉が少しだけ上がる（鍛冶屋さんがちょっと席を外したところ）
  'furn-witch_cauldron_hearth': { fires: [[-0.016, 0.137, 0.24, 3, 0.35]], steam: [-0.016, 0.33] },
  'furn-witch_books_candles': { fires: [[-0.113, 0.962, 0.2, 0, 0], [0.054, 0.89, 0.2, 0, 0]] },
};
// 掲示板の紙（2026-12-07 自動改善）：画びょうでとめた紙のすそが、風で小さくめくれる。風のひと吹きが通ると大きくはためく。板・柱・屋根は動かさない
// 絵（notice_board.webp 402×512）の紙：［左, 画びょうの高さ, 右, 紙の下のはし（どれも画素）, めくれる大きさ］。絵の読む所をずらすだけなので、形は変えない
const NOTICE_PAPERS = [[75, 146, 151, 222, 1], [156, 168, 267, 278, 0.6], [273, 148, 325, 194, 1], [269, 215, 331, 306, 0.9], [76, 277, 117, 324, 1]];
const NOTICE_IDLE = 0.25, NOTICE_GUST = 0.9; // ふだんのめくれ・風のひと吹きのめくれ（1＝紙の長さの 2 割ちぢんで見える）
function noticePaperMaterial(m, ph, h, artH) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uGust = GUST; sh.uniforms.uNbR = { value: h / artH };
    sh.vertexShader = 'varying float vNbX;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vNbX = (modelMatrix * vec4(position, 1.0)).x;');
    const f = (/** @type {number} */ v) => v.toFixed(4);
    const papers = NOTICE_PAPERS.map(([x0, y0, x1, y1, a], i) => `nbPaper(q, vec4(${f(x0 / 402)}, ${f(y0 / 512)}, ${f(x1 / 402)}, ${f(y1 / 512)}), ${f(a)}, ${f(ph + i * 1.9)}, gg, shade);`).join('\n    ');
    sh.fragmentShader = `uniform float uSwayT;\nuniform vec2 uGust;\nuniform float uNbR;\nvarying float vNbX;
void nbPaper(inout vec2 q, vec4 b, float a, float ph, float gg, inout float shade) {
  if (q.x < b.x - 0.02 || q.x > b.z + 0.02 || q.y < b.y || q.y > b.w + 0.015) return;
  float lift = a * (${f(NOTICE_IDLE)} * max(0.0, sin(uSwayT * 1.3 + ph) + 0.4 * sin(uSwayT * 3.1 + ph * 1.7)) + ${f(NOTICE_GUST)} * gg * (0.75 + 0.25 * sin(uSwayT * 11.0 + ph)));
  float t = clamp((q.y - b.y) / (b.w - b.y), 0.0, 1.0); t *= t;
  float mk = smoothstep(b.x - 0.02, b.x, q.x) * (1.0 - smoothstep(b.z, b.z + 0.02, q.x)) * (1.0 - smoothstep(b.w, b.w + 0.015, q.y));
  q -= mk * lift * t * vec2(0.035, -0.2 * (b.w - b.y)); shade *= 1.0 - 0.28 * mk * t * min(1.0, lift);
}
` + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  float shade = 1.0; vec2 q = vec2(vMapUv.x, 1.0 - vMapUv.y * uNbR); vec2 q0 = q; float gq = (vNbX - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);
    ${papers}
  vec4 sampledDiffuseColor = texture2D(map, vMapUv + vec2(q.x - q0.x, (q0.y - q.y) / uNbR)); diffuseColor *= sampledDiffuseColor; diffuseColor.rgb *= shade;
#endif`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-notice' + ph.toFixed(2);
  return m;
}
const PLANT_TOP = { 'placeholder:planter': [0.3, 0.06], 'placeholder:flowerbed': [0.55, 0.06], 'placeholder:door-pots': [0.42, 0.05], 'placeholder:se_door_pots': [0.42, 0.05], 'placeholder:garden_flower_pots_color': [0.53, 0.06], 'placeholder:garden_herb_pots': [0.48, 0.05] /* 森の奥の庭の鉢植え（2026-12-07 自動改善）：いちばん高い鉢のふちより上だけ */, 'placeholder:carrot-basket': [0.42, 0.035] /* にんじんの葉 */ }; // ［ゆらす帯（絵の上からの割合）, いちばん上の葉先のゆれ（マス）］
function planterSwayMaterial(m, ph, w, h, artH, band, amp) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uPlP = { value: ph }; sh.uniforms.uPlW = { value: w }; sh.uniforms.uPlH = { value: h }; sh.uniforms.uPlA = { value: amp }; sh.uniforms.uPlR = { value: artH }; sh.uniforms.uPlB = { value: band }; sh.uniforms.uGust = GUST;
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uPlP;\nuniform float uPlW;\nuniform float uPlH;\nuniform float uPlA;\nuniform float uPlR;\nuniform float uPlB;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float xn = position.x / (uPlW * 0.5); float fy = (uPlR - (position.y + uPlH * 0.5)) / uPlR; float k = 1.0 - smoothstep(0.02, uPlB, fy);\n    transformed.x += uPlA * k * (sin(uSwayT * 1.2 - xn * 3.0 + uPlP) + 0.35 * sin(uSwayT * 2.9 - xn * 5.0 + uPlP * 1.7));\n    float gq = ((modelMatrix * vec4(position, 1.0)).x - uGust.x) / 3.5; float gg = uGust.y * exp(-gq * gq);\n    transformed.x += uPlA * k * gg * (' + GUST_LEAN.toFixed(1) + ' + 1.2 * sin(uSwayT * 5.0 + uPlP)); }');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-planter';
  return m;
}
// 井戸のつるべのふれ（2026-12-06 自動改善）：滑車から下がったおけが、ゆっくり左右にふれる（屋根・柱・石の井戸は動かさない）。風のひと吹きが通ると、大きくふれる。森の奥の庭と草原の井戸（garden_well.webp、同じ絵）も（2026-12-08）
// 井戸の絵（well.webp、幅:高さ＝442:512、下に余白なし）：おけと縄は横 0.425〜0.588、滑車の下 0.46 から、おけの底 0.684（手前の石は 0.713 から）。はじめは底を 0.635 としていて、底だけ止まって形がゆがんでいた（2026-12-08）
const WELL_SWING = 0.13; // おけのふれ（マス）。0.5 で位置を確かめてから、小さくした
function wellBucketMaterial(m, ph, w, h, artH) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey, aw = Math.min(w, artH * (442 / 512));
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uWbP = { value: ph }; sh.uniforms.uWbTop = { value: -h * 0.5 + artH }; sh.uniforms.uWbH = { value: artH }; sh.uniforms.uWbW = { value: aw }; sh.uniforms.uWbA = { value: WELL_SWING }; sh.uniforms.uGust = GUST;
    sh.vertexShader = 'uniform float uSwayT;\nuniform float uWbP;\nuniform float uWbTop;\nuniform float uWbH;\nuniform float uWbW;\nuniform float uWbA;\nuniform vec2 uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  { float fx = position.x / uWbW + 0.5; float fy = (uWbTop - position.y) / uWbH; float k = smoothstep(0.46, 0.56, fy) * (1.0 - smoothstep(0.688, 0.71, fy)) * smoothstep(0.375, 0.415, fx) * (1.0 - smoothstep(0.6, 0.64, fx));\n    transformed.x += uWbA * k * (sin(uSwayT * 1.6 + uWbP) + 0.3 * sin(uSwayT * 3.1 + uWbP * 1.3)); float gq = ((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).x - uGust.x) / 3.5; transformed.x += uWbA * k * uGust.y * exp(-gq * gq) * (0.6 + 0.3 * sin(uSwayT * 5.0 + uWbP)); }');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-well';
  return m;
}
const SHADE_FLOOR = [0.16, 0.175, 0.21]; // 外の板の明るさの下限（2026-12-08 自動改善）：夜、木や家の影に入った道しるべ・花が真っ黒になっていた。月明かりの色でうっすら形と色を残す。下限なので、明るい所は変わらない
function holeMaterial(m) {
  const on = { value: 0 }; m.userData.holeOn = on; const keep = { value: 0.12 }; m.userData.holeKeep = keep;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHole = HOLE.uHole; sh.uniforms.uHoleOn = on; sh.uniforms.uHoleKeep = keep; sh.uniforms.uCs0 = CLOUD_ON_BOARDS.uCs0; sh.uniforms.uCs1 = CLOUD_ON_BOARDS.uCs1;
    sh.vertexShader = 'varying vec2 vCsW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vCsW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform vec4 uHole;\nuniform float uHoleOn;\nuniform float uHoleKeep;\nuniform vec4 uCs0;\nuniform vec4 uCs1;\nvarying vec2 vCsW;\nfloat csAt(vec4 c) { vec2 d = (vCsW - c.xy) / vec2(c.w, c.w * 0.7); return c.z * exp(-2.5 * dot(d, d)); }\n' + sh.fragmentShader.replace('#include <alphatest_fragment>',
      `#include <alphatest_fragment>\n  if (uHoleOn > 0.5) { float hh = uHole.z / ${HOLE_WIDE.r.toFixed(2)}, fy = uHole.y - 0.5 * hh, hk = uHoleOn > 2.0 ? uHoleOn - 2.0 : uHoleOn - 1.0, hc = mix(${HOLE_ALPHA.toFixed(2)}, 1.0, smoothstep(uHole.z * uHole.w, uHole.z, distance(gl_FragCoord.xy, uHole.xy))); /* 1＝丸い穴（家・壁）、1〜2＝屋台・街灯（足もとより上を消す強さ）、2〜3＝木（幹の根もとのほかを消す強さ） */\n    float hf = 1.0 - smoothstep(fy - 0.45 * hh, fy - 0.05 * hh, gl_FragCoord.y);\n#ifdef USE_MAP\n    hf = max(hf, 1.0 - smoothstep(uHoleKeep * 0.75, uHoleKeep, vMapUv.y)); /* すぐ1マス手前の物も、根もとはいつも残す（荷車は車輪の高さまで。2026-12-17） */\n    if (uHoleOn > 2.0) hf *= (1.0 - smoothstep(${TRUNK_U}, ${TRUNK_U + 0.06}, abs(vMapUv.x - 0.5))) * (1.0 - smoothstep(0.14, 0.3, vMapUv.y)); /* 木は幹の根もとだけ（下の枝は広がって画面をふさぐ） */\n#endif\n    diffuseColor.a *= uHoleOn > 1.0 ? mix(1.0, hf, hk) : hc; }`)
      .replace('#include <opaque_fragment>', `outgoingLight = max(outgoingLight, diffuseColor.rgb * vec3(${SHADE_FLOOR.map((v) => v.toFixed(3)).join(', ')}));\n  outgoingLight *= 1.0 - ${CLOUD_BOARD_DARK.toFixed(2)} * min(1.0, csAt(uCs0) + csAt(uCs1));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hole';
  return m;
}
/** 窓の灯りが消えて、またともる（2026-12-08 自動改善）：窓の明かりの絵のうち、1つの窓（rect：絵の割合 [左, 下, 右, 上]）だけ明るさを変える @param {any} m @param {number[]} rect @param {{value:number}} on */
function windowLampMaterial(m, rect, on) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (/** @type {any} */ sh, /** @type {any} */ r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uWinR = { value: new THREE.Vector4(...rect) }; sh.uniforms.uWinOn = on;
    sh.fragmentShader = 'uniform vec4 uWinR; uniform float uWinOn;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  #ifdef USE_EMISSIVEMAP
  if (vEmissiveMapUv.x > uWinR.x && vEmissiveMapUv.x < uWinR.z && vEmissiveMapUv.y > uWinR.y && vEmissiveMapUv.y < uWinR.w) totalEmissiveRadiance *= uWinOn;
  #endif`);
  };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + '-winlamp';
}
/** 夜の遠い町の窓の灯（2026-12-08 自動改善）：奥の夜の絵に描かれた暖かい色の所だけ、あちこちで別々に、ゆっくり明るくなったり暗くなったりする。空・屋根・木の色は変えない。絵の色で見分けるので、灯の場所を書いておかなくてよい @param {any} m */
function farLightsMaterial(m) {
  m.onBeforeCompile = (/** @type {any} */ sh) => {
    sh.uniforms.uFarT = SWAY_T;
    sh.fragmentShader = `uniform float uFarT;
float farWave(vec2 c) { float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5); return sin(uFarT * (0.5 + h * 1.1) + h * 47.0); }
` + sh.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
  { float warm = smoothstep(0.04, 0.16, diffuseColor.r - diffuseColor.b); vec2 q = vMapUv * vec2(120.0, 64.0), c = floor(q), u = smoothstep(0.0, 1.0, q - c);
    float v = mix(mix(farWave(c), farWave(c + vec2(1.0, 0.0)), u.x), mix(farWave(c + vec2(0.0, 1.0)), farWave(c + vec2(1.0, 1.0)), u.x), u.y);
    diffuseColor.rgb *= 1.0 + warm * (${FAR_LIGHT[0]} + ${FAR_LIGHT[1]} * v); }`);
  };
  m.customProgramCacheKey = () => 'far-lights';
}
const FAR_LIGHT = ['2.0', '2.1']; // 灯のふだんの明るさの足し分・ゆれ幅
const GUEST_HIDE = 3.2; // 町の人・宿や家の客は、主人公より手前で、カメラからこれより近いと消す（透かすだけだと、大きな顔がうっすら残ってこわい）
/** カメラから主人公へ向かう線の上（主人公より手前・横に 1.3 以内）に立つ人は 0.4（ほとんど見えない 0.25 では人がいるのも分からなかった。透かす間は alphaTest も下げる）、ほかは 1。カメラのすぐ前の人（GUEST_HIDE）は 0。主人公の真横の人は消さない（2026-12-07：となりに立つと、客が消えて椅子だけになった） @param {number} px @param {number} pz @param {number} vx @param {number} vz @param {number} vl */
export function npcFadeWant(px, pz, vx, vz, vl) {
  const along = (px * vx + pz * vz) / vl, side = Math.abs(px * vz - pz * vx) / vl;
  if (along >= vl - 0.6 || pz - vz < (side < 1.3 ? 0.6 : 1.1)) return 1; // 奥行き（z）でも比べる：カメラがななめだと、真横の人も手前に数えられた
  // 透かすのは、画面の上で主人公にかぶる人だけ。カメラに近い人ほど、横にずれただけで主人公から画面の上ではなれる（2026-12-11：広場 30,9 の夜、横に1マス・3マス手前の子どもが、主人公にかぶらないのに幽霊のように透けていた）
  return Math.hypot(px, pz) < GUEST_HIDE ? 0 : along > 0 && side < Math.min(1.3, 0.55 + 0.5 * along / vl) ? 0.4 : 1;
}
function boardMesh(tex, w, h) {
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 1, side: THREE.DoubleSide, forceSinglePass: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.y = h / 2; m.castShadow = true; m.receiveShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.35 });
  return m;
}

/**
 * @param {HTMLCanvasElement} canvasEl
 * @param {{ ledger:any, images: Record<string, HTMLImageElement>, regions: Record<string, Record<string, number[]>>, style?: any }} assets
 */
export function createThreeStage(canvasEl, assets) {
  const style = assets.style ?? DEFAULT_STYLE;
  PIXROOM = new URLSearchParams(location.search).get('pixelroom') === '1';
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, stencil: true, powerPreference: 'low-power' }); // stencil：くりぬいた戸口の奥を、穴からだけ見せる
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = window.matchMedia?.('(pointer: coarse)').matches ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; /* スマホは軽い影 */ renderer.autoClear = false;
  canvasEl.style.imageRendering = 'auto';
  const scene = new THREE.Scene(); const NIGHT = 0x0b0d22; scene.background = new THREE.Color(NIGHT);
  /** 見えない物を描かない（2026-12-10 重さの点検18回め・779-447）：昼の街灯の光・まだ飛んでいない鳥など、すき通る物で濃さが 0 の物も、three.js は1回ずつ描いていた（広場の昼で 250 回のうち 15〜19 回）。
   *  描く直前に、見えている物のうち、すき通っていて濃さが 0.003 未満で影も落とさない物を一時的に隠し、描いたあとにもどす（見た目は変わらない。数えるのは 0.03ms ほど） */
  /** @type {any[]} */ const skipped = [];
  function skipClear(/** @type {boolean} */ on) {
    if (on) { scene.traverseVisible((/** @type {any} */ o) => { const m = o.material; if ((o.isMesh || o.isSprite) && m && !Array.isArray(m) && m.transparent && m.opacity < 0.003 && !o.castShadow) skipped.push(o); }); for (const o of skipped) o.visible = false; }
    else { for (const o of skipped) o.visible = true; skipped.length = 0; }
  }
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  // 暗転（マップを移るとき）：画面全体に重ねる板
  const painted = createPaintedRoom(new THREE.TextureLoader()); let peopleOff = false; /* 1枚絵の部屋（src/render/painted-room.js）。peopleOff：撮影の道具だけ、人とゆらめく光を出さない */
  /** @type {Set<any>|null} */ let roomBase = null;
  const flameMeshes = () => { const tx = new Set(fires.map((f) => f.tex)), out = /** @type {any[]} */ ([]); root.traverse((/** @type {any} */ o) => { if (o.isMesh && tx.has(o.material?.map)) out.push(o); }); return out; };
  /** 撮影の道具（tools/capture-room.html）：人・猫・光の粒・炎を出さず、部屋だけにする */
  const bareRoom = () => {
    charSpot.visible = false; for (const a of Object.values(actors)) a.hinge.visible = false; for (const h of npcHinges) { h.visible = false; if (h.userData.chair) h.userData.chair.visible = false; }
    for (const f of flameMeshes()) f.visible = false; for (const q of exitLit) q.m.visible = false; scene.traverse((/** @type {any} */ o) => { for (const m of [o.material].flat()) if (m?.roughness < 1) { m.roughness = 1; m.metalness = 0; } /* つやの照り返しは、床の白い丸になって絵に残る */ if (o.isSprite || o.isPoints || (roomBase && o !== scene && !roomBase.has(o))) o.visible = false; });
  };
  const fadeScene = new THREE.Scene(), fadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // キャラ以外をぼかす（2026-11-23 作者「はいると、キャラはそのまま動かさないで、ほかはぼかされて、ぼかし最大になったら中にきりかわり、ぼかしから始まり、ぼかしをとっていく」）
  // キャラは layer 1 だけ、ほかは layer 0。灯りは両方。ふだんのカメラは両方を写す。ぼかすときは、layer 0 を絵にしてぼかし、その上に layer 1（キャラ）をくっきり描く
  camera.layers.enable(1);
  const blurRT = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: true }));
  const blurMat = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv) * 0.227027; c += texture2D(tDiffuse, vUv + dir * 1.3846153846) * 0.3162162162; c += texture2D(tDiffuse, vUv - dir * 1.3846153846) * 0.3162162162; c += texture2D(tDiffuse, vUv + dir * 3.2307692308) * 0.0702702703; c += texture2D(tDiffuse, vUv - dir * 3.2307692308) * 0.0702702703; gl_FragColor = c; }' });
  const blurScene = new THREE.Scene(); blurScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat));
  const blurOutMat = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false }); const blurOutScene = new THREE.Scene(); blurOutScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurOutMat));
  let blurAmt = 0; // 0〜1
  // 切りかわりの前後に、中の部屋のだいたいの色を背景にうっすら重ねる（2026-11-23 作者「切り替わる前後をもっと自然な感じに。ぼかしと同時に、色味をなんとなく重ねて」）。キャラには重ねない
  const veilMat = new THREE.MeshBasicMaterial({ color: 0xd9a066, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }); const veilScene = new THREE.Scene(); veilScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veilMat));
  let veilAmt = 0;
  // 中を組み立てているあいだ（0.2秒ほど）も画面を止めないように、切りかわる直前の画面を絵として取っておき、そのあいだ毎コマ描く（少しずつ寄る）
  /** @type {any} */ let holdTex = null; /** @type {any} */ let holdBg = null; let holdOk = false, holdT0 = 0;
  /* 取っておいた画面は、色の変換をせずそのまま描く（画面と同じ色の形式で取るため。sRGB の形式で取ろうとすると写しが失敗して真っ黒になった。2026-11-23 作者「一瞬黒くなる」） */
  const holdMat = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, op: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float op; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, op); }' }); const holdMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), holdMat); const holdScene = new THREE.Scene(); holdScene.add(holdMesh);
  const grabHold = () => { // いま描いた画面を取っておく
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!holdTex || holdTex.image.width !== sz.x || holdTex.image.height !== sz.y) { holdTex?.dispose(); holdTex = new THREE.FramebufferTexture(sz.x, sz.y); }
    renderer.copyFramebufferToTexture(new THREE.Vector2(0, 0), holdTex); holdOk = true;
  };
  /** 色の平均（RGBA の並びから） @param {Uint8Array} a */
  const meanCol = (a) => { const c = [0, 0, 0], n = a.length / 4; for (let i = 0; i < a.length; i += 4) { c[0] += a[i]; c[1] += a[i + 1]; c[2] += a[i + 2]; } return n ? c.map((x) => x / n) : null; };
  /** @type {{ buf: WebGLBuffer, sync: WebGLSync, n: number }|null} 頼んである読みとり */ let colAsk = null; /** @type {number[]|null} */ let colLast = null;
  /** 頼んだ色を受けとる。まだなら null（force：待ってでも） @param {boolean} [force] */
  const takeCol = (force = false) => {
    if (!colAsk) return null; const gl = /** @type {WebGL2RenderingContext} */ (renderer.getContext()); if (!force && gl.getSyncParameter(colAsk.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return null;
    const a = new Uint8Array(colAsk.n * 64); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, colAsk.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(colAsk.buf); gl.deleteSync(colAsk.sync); colAsk = null; colLast = meanCol(a); return colLast;
  };
  /** 画面の色を頼んで、前に頼んだ分の答えを返す（無ければ、その前の答え） @param {number[][]} ps 4×4ピクセルずつの場所 */
  const askCol = (ps) => {
    const gl = /** @type {WebGL2RenderingContext} */ (renderer.getContext()); takeCol(); if (colAsk || !ps.length) return colLast;
    const buf = gl.createBuffer(); if (!buf) return colLast; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, ps.length * 64, gl.STREAM_READ);
    ps.forEach(([x, y], i) => gl.readPixels(x, y, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, i * 64)); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!sync) { gl.deleteBuffer(buf); return colLast; } colAsk = { buf, sync, n: ps.length }; return colLast;
  };
  // 背景だけ（キャラを描く前）の写し。着いた直後に重ねるのはこちら：キャラまで重ねると、前後でキャラの位置が少しずれて残像になった（2026-11-23 作者「何かキャラの残像があるときがある」）
  const grabBg = () => {
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!holdBg || holdBg.image.width !== sz.x || holdBg.image.height !== sz.y) { holdBg?.dispose(); holdBg = new THREE.FramebufferTexture(sz.x, sz.y); }
    renderer.copyFramebufferToTexture(new THREE.Vector2(0, 0), holdBg);
  };
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0x0a0a10, transparent: true, opacity: 0, depthTest: false }); fadeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat));

  // 灯り（試作と同じ組み合わせ）
  const hemi = new THREE.HemisphereLight(0x8090c8, 0x2a1a10, 0.9); scene.add(hemi);
  // 昼と夜（2026-11-22 作者「昼背景を作ってみたら、いいのでそれも入れてみて」）：外のマップだけ。昼は空・もやを明るく、日の光を強く、灯りはほのかに。奥の背景は昼の絵（stage の背景の板の imageDay）
  let DAY = false; const WIN_FRONT = 3.3; const WALL_NIGHT = 0x7a7f94; // 夜、奥に立つ町の城壁の色（白＝絵のまま）
  const ROOM_NIGHT = 0x150e09, ROOM_DAY = 0x6e5c48; // 書斎の部屋の色（本のまわり。夜は暗く、昼は窓の光が入ったような明るい茶）
  // カメラから主人公へのスポットライト（やわらかいふち。主人公とまわりの床を少し明るく）
  const charSpot = new THREE.SpotLight(0xfff1dc, 2.2, 0, 0.2, 0.75, 0); scene.add(charSpot, charSpot.target);
  const TOUCH = !!window.matchMedia?.('(pointer: coarse)').matches; // スマホ・タブレット：影の絵と描く細かさを軽く
  const key = new THREE.DirectionalLight(0xfff0d8, 1.6); key.castShadow = true; key.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048); key.shadow.bias = -0.0005; scene.add(key, key.target);

  // オーブ
  const hexTex = texOf(hexCanvas()); const orbGroup = new THREE.Group(); scene.add(orbGroup);
  // 光の玉は場所ごとに変える（2026-11-22 作者「オーブは場所によって変えるようにしたい」）：マップの stage.orbs（数・明るさ・色・大きさ）が
  // stage-style.json の orbs を上書きする。玉は ORB_MAX 個まで先に作っておき、マップを読むたびに数と色を合わせる
  const ORB_MAX = 80, ORB_MORE = 0.5, NEAR_ORBS = 2; // 2026-12-06 サニー「六角のオーブへらすか」：マップの数の半分、カメラの前に2個（道しるべの粒の数はそのまま）。 2026-11-23 作者「オーブの量を増やして」「カメラ付近にも出るように」のあと「オーブ多すぎるかな」：マップの数の1.3倍、カメラの前に8個。2026-11-24 作者「オーブが多いかも」：マップの数のまま、カメラの前に5個
  const orbSprites = [];
  /** カメラに近いオーブの大きさの上限（カメラからの距離 × この数）。2026-12-10 見回り：カメラのすぐ前の玉が画面の約1/4の白い六角形になり、主人公や景色にかぶさった（森・部屋）。形はサニーの選択なのでそのまま、近い玉だけ小さく */
  const ORB_NEAR_K = 0.22;
  for (let i = 0; i < ORB_MAX; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hexTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: i * 1.7, toneMapped: false, fog: false }) /* 明るい部屋でも消えないように、明るさをおさえる処理（トーンマッピング）ともやを受けない */); s.visible = false; orbGroup.add(s); orbSprites.push(s); }
  let orbCfg = { count: 0, alpha: 0.7, size: 1 }, orbTrail = null; // orbTrail：道しるべの光の粒がたどる折れ線（stage.orbs.trail。1章ブックヌックの正しい道。2026-12-06）
  const nearOrbs = []; for (let i = 0; i < NEAR_ORBS; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hexTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, rotation: i * 2.3, toneMapped: false, fog: false })); s.visible = false; orbGroup.add(s); nearOrbs.push(s); }
  const applyOrbs = (m) => {
    const o = { ...(style.orbs || {}), ...(m.stage?.orbs || {}) };
    orbCfg = { count: Math.max(0, Math.min(ORB_MAX, Math.max(Array.isArray(o.trail) && o.trail.length > 1 ? Math.min(o.trailCount ?? 10, o.count ?? 0) : 0, Math.round((o.count ?? 0) * ORB_MORE)))), alpha: o.alpha ?? 0.7, size: o.size ?? 1 };
    orbTrail = null; if (Array.isArray(o.trail) && o.trail.length > 1) { let L = 0; const seg = o.trail.map((p, i) => { const q = o.trail[i - 1]; if (q) L += Math.hypot(p[0] - q[0], p[1] - q[1]); return L; }); orbTrail = { pts: o.trail, seg, L, n: Math.min(o.trailCount ?? 10, orbCfg.count) }; }
    const c = new THREE.Color(...(o.color || [1, 1, 1]));
    orbSprites.forEach((s, i) => { s.material.color.copy(c); if (i >= orbCfg.count) s.visible = false; });
    nearOrbs.forEach((s) => { s.material.color.copy(c); s.visible = false; });
  };

  // キャラ（なびくドット絵）。読み終わるまで load が待つ
  const loader = new THREE.TextureLoader();
  /* はじめに開く時の「頁をひらいています…」の下の細い帯（2026-12-10 サニー「ほかの人に勧めた時めっちゃ重い」）：絵を何枚中何枚読んだか。読む数はあとから増えるので、帯はもどらないようにする */
  { let shown = 0; const bar = document.querySelector('#map-loading i'); THREE.DefaultLoadingManager.onProgress = (_u, a, b) => { if (!bar || document.body.classList.contains('map-ready')) return; shown = Math.max(shown, b ? a / b : 0); bar.style.width = Math.round(shown * 85) + '%'; /* 絵を読んだあとも、舞台の準備が少しある。満タンで止まって見えないよう 85％まで */ }; }
  const flutter = {};
  // 書斎の元絵（美術・演出室 v02：本と書斎 desk_lamp・book_spines・desk_edge）。読めなければコードの仮の絵
  /** @type {Record<string, any>} */ const bookArt = {};
  /** 机・本棚・ランプ・紙の絵は、どの地図でも同じ。前は地図を移るたびに捨てて送り直し、そのたびに 0.1〜0.2秒止まっていた。一度送ったら持っておく（userData.keep は disposeTree が捨てない。2026-12-09） @type {Record<string, any>} */ const bookClones = {};
  const bookTex = (/** @type {string} */ n) => { let t = bookClones[n]; if (!t) { t = bookClones[n] = bookArt[n].clone(); t.userData = { keep: true }; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } return t; };
  const bookReady = Promise.all([...['desk_lamp', 'book_spines', 'desk_edge', 'leather_cover', 'paper_page', 'page_edge', 'desk_wood', 'lamp_brass', 'lamp_glass', ...(STUDY_BACKDROP ? ['study_backdrop'] : [])].map((n) => ['assets/book/' + n + '.webp', n]), ...['wall', 'wainscot', 'wood_side'].map((n) => ['assets/interiors/silver-deer/' + n + '.webp', 'st_' + n]), ['assets/backdrops/norn_day_v02.jpg', 'st_paint']]
    .map(([url, n]) => loader.loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { keep: true }; bookArt[n] = t; BOOK_IMG[n] = t.image; }, () => {}))); // leather_cover・paper_page・page_edge・desk_wood：美術・演出室 2026-11-24 の本と机の質感。st_＊：書斎の壁・腰板・窓・木（2026-11-23 作者「簡単な書斎」）
  const flutterReady = Promise.all(Object.entries(FLUTTER).map(([id, path]) => loader.loadAsync(path).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; flutter[id] = t; }, () => {})));

  // マップの手ざわり（stage.textures）：美術・演出室の元絵をそのまま張る（2026-11-22 作者「試しにドット化しないでそのまま張ったらどうなる？」）。?innart=0 で前のコードの絵
  const artCache = {}; let ART2 = null;
  // 内装の手ざわりと切り抜き（v01：床〜扉、v02：木・腰板・麻布・敷物と、切り抜きの灯り・瓶・ジョッキ・樽。2026-11-23 作者「銀鹿亭のテクスチャできたよ」）
  /** 内装の絵の名前：決まった名前のほか、地区・店の家具（2026-11-26 内装_地区_v01）も、textures にある名前はみな読む */
  const artKeys = (/** @type {any} */ t) => [...new Set([...INN_KEYS, ...Object.keys(t).filter((k) => typeof t[k] === "string" && k !== "base" && k !== "note")])];
  const HOME_LAMP_H = 0.75; // 家の左の壁の灯りの高さ（マス）
  const INN_KEYS = ['bedHome', 'tableHome', 'cupboard', 'herbs', 'pot', 'chest', 'washTub', 'pillar', 'windowArch', 'flowerBox', 'pottery', 'bread', 'guestBook', 'keyRack', 'logBasket', 'floor', 'wall', 'ceiling', 'brick', 'window', 'tabletop', 'counter', 'blanket', 'door', 'wood', 'wainscot', 'linen', 'rug', 'barrels', 'bottles', 'mugs', 'candle', 'lampHanging', 'lampWall', 'flame', 'logs'];
  // 元絵1枚が覆うマス数（横, 縦）。ドット絵にするときの細かさを決める
  const ART_TILES = { floor: [4, 4], wall: [4, 4], ceiling: [4, 4], brick: [1.5, 1.9], window: [1.3, 1.8], tabletop: [3, 1.8], counter: [7, 1.1], blanket: [2, 1.2], door: [1, 2.1] };
  // 町の絵（2026-11-22 作者「テクスチャができました、ノルンの」）：マップの stage.townArt の絵を読んでおく（地面の模様と板の絵に使う）
  /** @type {Record<string, HTMLImageElement>|null} */ let TOWN = null;
  const townCache = {};
  // 見えている敵の姿（2026-11-22 作者「ゆるい猫ではなく戦う敵のシンボルにしてほしい」）：マップの encounters の symbol（戦闘の敵のドット絵）を読む
  /** @type {Record<string, HTMLImageElement|null>} */ const symCache = {};
  /** @type {Record<string, HTMLImageElement[]>} */ let SYM = {};
  async function loadSymbols(m) {
    SYM = {};
    await Promise.all((m.encounters || []).map(async (/** @type {any} */ e) => {
      const ims = await Promise.all((e.symbol || []).map((/** @type {string} */ url) => url in symCache ? symCache[url] : new Promise((ok) => { const im = new Image(); im.onload = () => ok(symCache[url] = im); im.onerror = () => ok(symCache[url] = null); im.src = url; })));
      const ok = /** @type {HTMLImageElement[]} */ (ims.filter(Boolean)); if (ok.length) SYM[e.id] = ok;
    }));
  }
  /** 敵の群れの絵：板に、敵のドット絵を足もとをそろえて少しずつ重ねて並べる（真ん中がいちばん手前） @param {HTMLImageElement[]} ims */
  const symbolCanvas = (ims, w, h) => canvas(w * PX * 2, h * PX * 2, (g, W, H) => {
    g.imageSmoothingEnabled = false;
    const n = ims.length, slot = W / (n * 0.72 + 0.28), order = ims.map((_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of order) { const im = ims[i], s = Math.min(slot / im.naturalWidth, H / im.naturalHeight) * (i === Math.floor((n - 1) / 2) ? 1 : 0.9); const dw = im.naturalWidth * s, dh = im.naturalHeight * s; g.drawImage(im, Math.round(i * slot * 0.72 + (slot - dw) / 2), Math.round(H - dh), Math.round(dw), Math.round(dh)); }
  });
  async function loadTown(m) {
    TOWN = null; const t = m.stage?.townArt; if (!t) return;
    const files = new Set([...Object.values(t.ground || {}), ...Object.values(t.boards || {}).flat()]);
    const out = {};
    await Promise.all([...files].map(async (f) => {
      const url = (t.base || '') + f;
      if (!(url in townCache)) townCache[url] = await new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; });
      if (townCache[url]) out[f] = townCache[url];
    }));
    TOWN = out; TOWN_CFG = t; TOWN_IMG = out;
  }
  async function loadArt(m) {
    TOWN_CFG = null; TOWN_IMG = null; ART2 = null; CUT_OVR = m.stage?.textures?.cuts || {}; const t = m.stage?.textures; if (!t || new URLSearchParams(location.search).get('innart') === '0') return;
    const out = {};
    // 先にまとめて読む（2026-12-03：1枚ずつ待っていたので、絵の多い銀鹿亭では組み立てが遅れた）。同じ置き場に入れるので、下の順番どおりの処理は変えない
    await Promise.all(artKeys(t).filter((k) => t[k]).map((k) => { const url = (t.base || '') + t[k]; if (url in artCache) return null; return (artCache[url] = loader.loadAsync(url).then((x) => { x.colorSpace = THREE.SRGBColorSpace; return (artCache[url] = x); }, () => (artCache[url] = null))); }));
    for (const k of artKeys(t)) {
      if (!t[k]) continue; const url = (t.base || '') + t[k];
      if (artCache[url] instanceof Promise) await artCache[url]; // ほかの読みこみが途中のとき
      if (!(url in artCache)) artCache[url] = await loader.loadAsync(url).then((x) => { x.colorSpace = THREE.SRGBColorSpace; return x; }, () => null);
      if (!artCache[url]) continue;
      // ?pixelroom=1：元絵をドット絵にしてから張る（2026-11-22 作者「ドットでも試す」）。絵1枚が覆うマス数に合わせて、1マス約40ドットに
      if (PIXROOM) { const key = url + '#dot2'; if (!(key in artCache)) { const [tw, th] = ART_TILES[k] || [2, 2]; const t = texOf(pixCanvas(artCache[url].image, tw, th, true)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; artCache[key] = t; } out[k] = artCache[key]; }
      else out[k] = artCache[url];
    }
    ART2 = out;
  }
  /**
   * 次のマップの絵を先に読んでおく（2026-11-23 作者「ロードをする間を稼ぐために演出があると違和感なくなったりするのかな？」→「そうする」）。
   * 出入口の「去る」演出のあいだに、町の絵・内装の手ざわり・敵の姿を読み、ほどき（decode）、手ざわりは GPU にも送っておく。
   * load と同じ置き場（townCache・artCache・symCache）に入れるので、着いたときの load はそれを使う。いまの舞台には触らない
   * @param {any} m
   */
  async function prefetchMap(m) {
    if (!m) return;
    const img = (/** @type {string} */ url) => new Promise((ok) => { const im = new Image(); im.onload = () => im.decode().catch(() => {}).then(() => ok(im)); im.onerror = () => ok(null); im.src = url; });
    const jobs = [];
    const t = m.stage?.townArt;
    if (t) for (const f of new Set([...Object.values(t.ground || {}), ...Object.values(t.boards || {}).flat()])) { const url = (t.base || '') + f; if (!(url in townCache)) jobs.push(img(url).then((im) => { if (!(url in townCache)) townCache[url] = im; })); }
    for (const e of m.encounters || []) for (const url of e.symbol || []) if (!(url in symCache)) jobs.push(img(url).then((im) => { if (!(url in symCache)) symCache[url] = im; }));
    const tx = m.stage?.textures;
    if (tx && new URLSearchParams(location.search).get('innart') !== '0') for (const k of artKeys(tx)) {
      if (!tx[k]) continue; const url = (tx.base || '') + tx[k]; if (url in artCache) continue;
      jobs.push(loader.loadAsync(url).then(async (x) => { try { await x.image?.decode?.(); } catch { /* ほどけなくても張るときにほどく */ } x.colorSpace = THREE.SRGBColorSpace; if (!(url in artCache)) { artCache[url] = x; /* 画面側へは warmUp が張る形で送る。前はここでも送っていたが、張り方（くり返し・なめらかさ）がちがって使われず、残ったままだった（2026-12-09 重さの点検） */ } }, () => {}));
    }
    await Promise.all(jobs);
  }
  /** 同じ絵をいっしょに使う写し。clone() と needsUpdate は「絵を送り直す」印がつくので、版だけ上げる（shareCast と同じ。2026-12-09） @param {any} b */
  const shareArt = (b) => { const t = new THREE.Texture(); t.source = b.source; for (const k of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'format', 'type', 'generateMipmaps', 'flipY', 'premultiplyAlpha', 'unpackAlignment', 'colorSpace']) t[k] = b[k]; t.repeat.copy(b.repeat); t.offset.copy(b.offset); t.version++; return t; };
  /** 奥の背景の絵（いまの地図の分だけ） @type {Record<string, any>} */ let farTex = {};
  /** 次の地図でも使う内装と背景の絵。舞台を替えるあいだ持っておく（前は、宿の1階と客室、民家どうし、町の通りどうしで、同じ床・壁・天井・夜空を毎回送り直していた。2026-12-09 重さの点検） @type {any[]} */ let artHold = [];
  function holdArt(/** @type {any} */ next) {
    const want = new Set(), tx = next.stage?.textures, far = /** @type {Record<string, any>} */ ({}), now = /** @type {Map<string, any>} */ (new Map());
    if (tx) for (const k of artKeys(tx)) { const c = tx[k] && artCache[(tx.base || '') + tx[k]]; if (c?.source) want.add(c.source); }
    for (const l of next.stage?.layers || []) for (const it of l.items || []) for (const u of [it.image, it.imageDay]) if (u && farTex[u]) { far[u] = farTex[u]; want.add(farTex[u].source); }
    root.traverse((/** @type {any} */ o) => { for (const m of [].concat(o.material || [])) for (const t of [m?.map, m?.emissiveMap]) if (t && want.has(t.source) && renderer.properties.get(t).__webglTexture) now.set([t.source.uuid, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy].join(), t); });
    const old = artHold; artHold = [...now.values()].map((t) => { const h = shareArt(t); renderer.initTexture(h); return h; }); for (const h of old) h.dispose(); farTex = far;
  }
  /** 元絵の手ざわり（写しを作って繰り返し数を決める。写しはマップを替えるときに片づく）。無ければ null */
  /** 切り抜きの元絵の、絵のある範囲（px。美術・演出室の 追加元絵_生成一覧_v01.json の content_bounds_alpha128）と絵の大きさ */
  const CUT = { rug: [[42, 32, 980, 863], 1024, 896], barrels: [[83, 28, 686, 739], 768, 768], bottles: [[37, 40, 987, 370], 1024, 384], candle: [[38, 19, 218, 493], 256, 512], lampHanging: [[150, 27, 360, 740], 512, 768], lampWall: [[19, 75, 492, 492], 512, 512],
    // 美術・演出室 v03（2026-11-23 作者「アーチ窓小物組める？」）：絵のある範囲 px と、元の絵の大きさ
    windowArch: [[27, 52, 741, 988], 768, 1024], windowArchNight: [[27, 52, 741, 988], 768, 1024], flowerBox: [[98, 11, 926, 309], 1024, 320], bread: [[18, 88, 494, 371], 512, 384], guestBook: [[18, 121, 494, 371], 512, 384],
    keyRack: [[18, 18, 494, 443], 512, 512], logBasket: [[60, 18, 452, 494], 512, 512] };
  /** @type {Record<string, any>} マップの stage.textures.cuts（切り抜きの範囲の上書き） */ let CUT_OVR = {};
  const POT_CUPS = [[31, 106, 224, 246], [543, 106, 735, 246]]; // v03 pottery の生成りの杯2つ（皿2枚は正面から見た丸い絵なので、卓には寝かせられず使わない）
  const MUGS = [[37, 113, 158, 243], [242, 114, 361, 243], [446, 113, 568, 243]]; // mugs.png の木のジョッキ2つ・錫のジョッキ1つ（あとの2つは木の皿）
  /** 元絵の一部（b＝[x0,y0,x1,y1] px）だけを使う手ざわり。flip：左右を返す（壁の右側の灯りなど、物の向きだけ。キャラには使わない） */
  const cutT = (k, b, W, H, flip = false) => { const base = ART2?.[k]; if (!base) return null; const t = shareArt(base); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const rx = (b[2] - b[0] + 1) / W, ry = (b[3] - b[1] + 1) / H; t.repeat.set(flip ? -rx : rx, ry); t.offset.set(flip ? (b[0] / W + rx) : b[0] / W, 1 - (b[3] + 1) / H); t.anisotropy = 8; return t; };
  /** 切り抜きの紙の板（高さ h、幅は絵の縦横比）。まんなかが原点。無ければ null（前のコードの形にもどす） */
  const cutPlane = (k, h, { b = (CUT_OVR[k] ?? CUT[k])?.[0], W = (CUT_OVR[k] ?? CUT[k])?.[1], H = (CUT_OVR[k] ?? CUT[k])?.[2], flip = false, emissive = 0 } = {}) => {
    if (!b) return null; const t = cutT(k, b, W, H, flip); if (!t) return null;
    const w = h * (b[2] - b[0] + 1) / (b[3] - b[1] + 1);
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, roughness: 0.8, side: THREE.DoubleSide, ...(emissive ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive } : {}) });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.castShadow = true;
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.35 }); m.userData.w = w; return m;
  };
  /** 濃い赤茶・橙の木の絵を、淡い部屋に合わせて落ち着いた木の色で描く（絵のファイルは変えない）。keep＝もとの色を残す割合 @param {any} m @param {number} keep @param {string} [wood] @param {number} [lift] */
  const paleWood = (m, keep, wood = '1.35, 1.12, 0.9', lift = 0.015) => { m.onBeforeCompile = (/** @type {any} */ sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(l) * vec3(${wood}), diffuseColor.rgb, ${keep.toFixed(2)}) + ${lift.toFixed(3)}; }`); }; m.customProgramCacheKey = () => 'pale' + keep + wood + lift; };
  /** 食堂・小さな宿・台所の赤茶の床と天井（2026-12-07 自動改善）：白い壁と淡い家具の中で、赤だけ強くて床が前に出て見えた。あたたかさは残して、蜜色の木に */
  const honeyWood = (/** @type {any} */ m, /** @type {string} */ k) => { if (map.stage?.look === 'home' && /warm/.test(map.stage.textures?.[k] || '')) k === 'ceiling' ? paleWood(m, 0.1, '4.2, 3.3, 2.45', 0.04) : paleWood(m, 0.2, '1.5, 1.17, 0.86', 0.02); }; // 天井は元の絵がとくに暗いので、強めに明るく
  /** 服と布の店の壁（2026-12-07 自動改善）：柱の濃い橙と黄色い壁が、淡い家具から浮いていた。柱は茶色、壁は生成りに */
  const warmWall = (/** @type {any} */ m) => { if (map.stage?.look === 'home' && /wall_warm/.test(map.stage.textures?.wall || '')) paleWood(m, 0.22, '1.14, 1.0, 0.8'); return m; };
  /** 樽と木箱（2026-12-07 自動改善）：淡い部屋で橙色だけ浮いて見えたので、色を落ち着かせる */
  const paleGoods = (/** @type {any} */ p) => { if (p && map.stage?.look === 'home') paleWood(p.material, 0.3, '1.24, 1.0, 0.84'); };
  const artT = (k, rx = 1, ry = 1) => { const b = ART2?.[k]; if (!b) return null; const t = shareArt(b); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  /** @type {any[]} 中の扉（ちょうつがいで回る） */ let innerDoors = [];
  /** @type {any[]} 仮の客の絵（カメラのほうを向ける） */ let npcHinges = [];
  /** @type {any} 書斎の奥の本棚（入る演出 shelf で寄る） */ let studyShelf = null;
  /** @type {any} くりぬいた戸口の奥（カメラが家の正面より奥へ入ったら、穴の外にも描く） */ let holeRecess = null;
  /** @type {any} ぼかして入るとき、外の最後のカメラ（主人公からのずれ）。中はここから始めて、キャラが画面の同じ所・同じ大きさに映るように（2026-11-23 作者「キャラが瞬間移動してしまう」） */ let carry = null;
  let peekEntry = false; /** @type {any} 行き先のマップ（去る演出のあいだに main が知らせる） */ let nextMap = null;
  /** @type {{p:number[], q:number[], fov:number}|null} 撮影の道具だけが使う、決めたカメラ */ let capturePose = null; // 中の眺めの写しへ寄って入った（着くときに暗くしない）
  /** 影の節約（2026-12-08 サニー「ときどき重くなっていないかの改善も加えてほしい」）：外で、めくり・ぼかし・本がひらく動きが終わって落ち着いている間だけ。見た目は変えない
   * ・机のランプの影：ランプも板も動かないので、主人公がランプに近い時は2コマに1回、遠い時は30コマに1回だけ描き直す
   * ・月や日の影：板もその影も画面の外なら、影の絵に描かない（描いたあとすぐ元に戻す）。主人公が立ち止まって 0.5 秒たったら、2コマに1回だけ描き直す（歩きだしたら毎コマ） */
  let deskSpot = /** @type {THREE.SpotLight|null} */ (null), calmT0 = performance.now(), calmN = 0, stillT0 = 0, stillX = 0, stillZ = 0;
  const thriftFr = new THREE.Frustum(), thriftM = new THREE.Matrix4(), thriftS = new THREE.Sphere(), thriftOff = /** @type {any[]} */ ([]);
  const thriftShadows = (/** @type {boolean} */ calm, /** @type {number} */ leadX, /** @type {number} */ leadZ) => {
    const t = performance.now(); if (!calm) calmT0 = t;
    const on = calm && t - calmT0 > 2500, sh = deskSpot?.shadow; calmN++;
    if (sh) sh.autoUpdate = !on;
    if (!on) return;
    if (Math.hypot(leadX - stillX, leadZ - stillZ) > 0.002) { stillX = leadX; stillZ = leadZ; stillT0 = t; }
    if (t - stillT0 > 500 && calmN % 2) { key.shadow.autoUpdate = false; return; } // 描いたあと、すぐ元に戻す
    const lampNow = !!sh && calmN % (Math.hypot(leadX - deskSpot.position.x, leadZ - deskSpot.position.z) < 18 ? 2 : 30) === 0;
    if (lampNow) { sh.needsUpdate = true; return; } // ランプの影を描くコマは、画面の外の板も入れる（ランプのそばの板の影が、画面に届くことがある）
    camera.updateMatrixWorld(); thriftFr.setFromProjectionMatrix(thriftM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const dx = key.target.position.x - key.position.x, dy = key.position.y - key.target.position.y, dz = key.target.position.z - key.position.z;
    for (const b of boards) {
      const m = b.mesh; if (!m?.isMesh || !m.castShadow || b.x0 == null) continue;
      const h = b.h || 1, kx = dx / dy * h / 2, kz = dz / dy * h / 2; // 板と、地面に落ちる影の両方を包む玉
      thriftS.center.setFromMatrixPosition(m.matrixWorld); thriftS.center.x += kx; thriftS.center.z += kz;
      thriftS.radius = (b.x1 - b.x0) / 2 + Math.hypot(kx, kz, h / 2) + 1.5;
      if (!thriftFr.intersectsSphere(thriftS)) { m.castShadow = false; thriftOff.push(m); }
    }
  };
  let map = null, root = null, pages = null, actors = {}, boards = [], lights = [], fires = [], delayOf = riseDelayFn([]);
  const glowTex = texOf(glowCanvas());
  const sparkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); for (const [o, k] of /** @type {[number,string][]} */ ([[0, '#fff6d0'], [0.22, '#ffd870'], [0.42, 'rgba(255,130,30,0.95)'], [0.6, 'rgba(255,100,20,0.3)'], [1, 'rgba(255,100,20,0)']])) g.addColorStop(o, k); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return texOf(c); })(); // 芯のある火の粉（明るい床や壁の前でも見える）
  const leafShadeTex = texOf(canvas(128, 128, (g) => { // 木もれ日：ふちのぼけた、葉のすきまの光のかたまりを、つぎ目なくならべる（くり返してもつながるよう、はしをまたぐ葉は反対がわにも描く）
    g.filter = 'blur(3px)'; let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const x = R() * 128, y = R() * 128, rx = 7 + R() * 9, ry = rx * (0.45 + R() * 0.25), a = R() * Math.PI; g.fillStyle = `rgba(255,255,255,${0.55 + R() * 0.35})`; /* 足し算の光なので白で描く（黒では何も足されなかった） */
      for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, Math.PI * 2); g.fill(); } }
  }));
  // 月あかりの枝のかげ（779-759）：白い月の光の地から、細い枝と葉の形を抜いた絵（抜いた所が、かげに見える）。横につなぎ目なくくり返す
  const branchLightTex = texOf(canvas(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(2px)'; g.lineCap = 'round'; let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const twig = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ len, /** @type {number} */ w, /** @type {number} */ dep) => {
      const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
      for (const dx of [-256, 0, 256]) { g.lineWidth = w; g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x1 + dx, y1); g.stroke(); if (dep < 2) { g.beginPath(); g.ellipse(x1 + dx, y1, 9, 4.5, a + 0.6, 0, Math.PI * 2); g.ellipse(x + (x1 - x) * 0.5 + dx, y + (y1 - y) * 0.5 - 6, 8, 4, a - 0.9, 0, Math.PI * 2); g.fill(); } }
      if (dep > 0) { twig(x1, y1, a + 0.15 + R() * 0.45, len * 0.78, w * 0.68, dep - 1); twig(x1, y1, a - 0.25 - R() * 0.5, len * 0.7, w * 0.6, dep - 1); }
    };
    twig(10, 256, -1.1, 78, 11, 4); twig(150, 256, -1.75, 66, 9, 4);
  }));
  // 月あかりの窓の形：桟で4つに分かれた四角。ふちはぼかす（alphaMap なので、明るさがそのまま濃さ）
  const moonPaneTex = canvas(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(3px)'; g.fillStyle = '#fff'; for (const x of [14, 67]) for (const y of [14, 67]) g.fillRect(x, y, 47, 47); });
  const boxDropTex = texOf(canvas(16, 24, (g) => { // 水のしずく：下が丸く上がとがった、うすい水色に白い光
    g.fillStyle = '#6aa8de' /* うすい水色はクリーム色の壁にとけた */; g.beginPath(); g.moveTo(8, 1); g.quadraticCurveTo(14, 14, 13, 17); g.arc(8, 17, 5, 0, Math.PI); g.quadraticCurveTo(2, 14, 8, 1); g.fill();
    g.strokeStyle = '#2c5c8c'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(6.5, 15.5, 1.6, 0, Math.PI * 2); g.fill();
  }));
  const splashTex = texOf(canvas(32, 16, (g) => { // はねた水：横長の輪と、とびちる小さな粒
    g.strokeStyle = '#8cc0ea'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(16, 11, 11, 3.5, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#a8d2f2'; for (const [x, y] of [[6, 4], [12, 2], [20, 2], [26, 5]]) { g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill(); }
  }));
  const shakeClothTex = texOf(canvas(32, 48, (g) => { // はたく布：生成りに赤い2本線、下にふさ（上のはしが窓台にかかる）
    g.fillStyle = '#efe4cc'; g.fillRect(3, 0, 26, 40); g.fillStyle = '#b8483a'; g.fillRect(3, 8, 26, 3); g.fillRect(3, 30, 26, 3);
    g.strokeStyle = '#8a7a60'; g.lineWidth = 1.5; g.strokeRect(3.5, 0.5, 25, 39); g.strokeStyle = '#d8ccb0'; g.lineWidth = 1.2; for (let x = 5; x < 29; x += 3) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 0.5, 46); g.stroke(); }
  }));
  const strawTex = texOf(canvas(48, 12, (g) => { // 屋根のわら（779-705）：ほそく少し曲がった、明るいわら色の1本と、もう少し短い1本
    g.lineCap = 'round'; g.strokeStyle = '#f2d27a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(3, 7); g.quadraticCurveTo(24, 2, 45, 6); g.stroke();
    g.strokeStyle = '#c99a42'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(10, 9); g.quadraticCurveTo(24, 6, 36, 9); g.stroke();
  }));
  const grassWaveTex = texOf(canvas(64, 4, (g, w, h) => { // 草原をわたる風のつや（779-706）：横はやわらかいふち、たては同じ明るさ（行ごとの板がすきまなくつながる。丸い光では行ごとにぽつぽつ切れて、うすかった）
    const im = g.createImageData(w, h); for (let x = 0; x < w; x++) { const a = Math.pow(Math.sin(Math.PI * (x + 0.5) / w), 2) * 255; for (let y = 0; y < h; y++) { const k = (y * w + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = a; } } g.putImageData(im, 0, 0);
  }));
  const shaftTex = texOf(canvas(64, 128, (g, w, h) => { // 窓の光の帯：窓の側（上）が明るく、床へ（下）向かって消える。左右のふちはやわらかく
    const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1), v = y / (h - 1), e = Math.min(1, Math.min(u, 1 - u) * 5), a = e * Math.pow(1 - v, 1.4) * (0.6 + 0.4 * Math.min(1, v * 6)); const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(a * 255); } g.putImageData(im, 0, 0); }));
  const poolTex = texOf(canvas(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); // 床の光だまり
  const curtainTex = texOf(canvas(48, 128, (g, w, h) => { // カーテン：生成りの布に、たてのひだのかげ。すそは少し波うつ
    for (let x = 0; x < w; x++) { const f = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 5); g.fillStyle = `rgb(${Math.round(214 + 26 * f)},${Math.round(202 + 24 * f)},${Math.round(178 + 22 * f)})`; g.fillRect(x, 0, 1, h - 6 + 4 * Math.sin(x / w * Math.PI * 5)); }
    g.fillStyle = 'rgba(150,120,90,.55)'; g.fillRect(0, 0, w, 5); // 上のたるみ（カーテンレールにかかる所）
  }));
  // 入る演出の戸口の光（人形の家・たたむ・光）
  const doorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc878, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 }));
  doorGlow.visible = false; doorGlow.renderOrder = 5; scene.add(doorGlow);
  /** @type {{HT:number, F:number}|null} ブックヌックの箱の大きさ（中のマップのとき） */ let nook = null;
  /** 仲間の見え方（2026-11-24 作者「２，４」）：広い所ではかたまって歩き、止まると主人公のまわりに集まる。core の並び（一列の足あと）は変えず、絵の位置だけずらす */
  const grp = { /** @type {Record<string,any>} 仲間ごとの「横へずれる量 lat・よける量 dx・集まる度合い g」 */ vis: {}, idleT: 0, lastT: 0, /** 話す相手を見せるために主人公が横へよける量 */ aside: 0, asideTo: 0, asideEv: '', /** @type {string|null} */ mapId: null };
  /* 動的解像度（2026-12-10 サニー「ほかの人に勧めた時めっちゃ重い」「どっちも」）：コマが遅い時が続いたら描く細かさを2割ずつ下げる（いちばん下は6割）。速い時が続いたら少しもどす。画面の大きさ・字・ボタンは変わらない */
  let qScale = 1, lastDpr = 1, frameAvg = 16, lastFrameT = 0, qNext = 0;
  let interior = false, cssW = 1, cssH = 1, lastEye = [0, 0, 0], lastIntro = null, orbsShown = 0, lastEffect = '';

  // めくれるページ（ページめくりの演出）。背を軸に、右ページから左ページへ。先のほうが遅れてしなる（試作と同じ形）
  // 2026-11-22 作者「めくっているページのテクスチャが紙」「右はじに行ったら右からめくる、左へ行ったら左からめくる」：
  //   めくれる紙の表（はじめ上を向いている面）は前のマップのページ、裏（めくり終わって上を向く面）は新しいマップのページにする。
  //   右へ出たら右ページが左へめくれ、左へ出たら左ページが右へめくれる。位置は2つの面で共有し、絵の切り出し（uv）だけ面ごとに変える
  // 2026-11-23 作者「本をめくる感じももっと紙の質感に近づけてほしい」：紙は手前の角から持ち上がり（角が先に、奥は遅れて）、先のほうが遅れてしなり、少し波打つ。
  //   紙の表面に繊維の細かい凹凸（bumpMap）を付け、うすく光を通すように裏の面を少し明るくする
  const TN = 24, TM = 8; // 横（背から先へ）・縦（奥から手前へ）の分け方
  const fiberTex = texOf(canvas(256, 256, (g, w, h) => { const R = rnd(41); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 100 + R() * 70 | 0; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = 0.6 + R(); const x = R() * w, y = R() * h, l = 4 + R() * 14, an = R() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); } noise(g, w, h, R, 30); }));
  fiberTex.wrapS = fiberTex.wrapT = THREE.RepeatWrapping; fiberTex.repeat.set(6, 6);
  const turnTex = texOf(canvas(512, 384, (g, w, h) => { g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,20,.28)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); noise(g, w, h, rnd(3), 16); }));
  const turnMat = (glow = 0.25) => new THREE.MeshStandardMaterial({ map: turnTex, roughness: 0.95, bumpMap: fiberTex, bumpScale: 0.6, emissive: 0xffffff, emissiveMap: turnTex, emissiveIntensity: glow }); // めくれる紙が暗くなりすぎないよう、少し自分で光らせる
  /** めくれる紙1枚（表 A・裏 B の2つの面。位置は共有し、絵の切り出し uv だけ面ごと） */
  function makeSheet() {
    const nv = (TN + 1) * (TM + 1), pos = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), idx = [];
    for (let i = 0; i < TN; i++) for (let j = 0; j < TM; j++) { const v = i * (TM + 1) + j, r = v + TM + 1; idx.push(v, r, v + 1, v + 1, r, r + 1); }
    const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2)); g.setIndex(idx); return g; };
    const gA = geo(), gB = geo(), A = new THREE.Mesh(gA, turnMat()), B = new THREE.Mesh(gB, turnMat(0.35)); // 裏は光が透けて少し明るい
    A.castShadow = true; const group = new THREE.Group(); group.add(A, B); group.visible = false; scene.add(group);
    return { pos, gA, gB, A, B, group, sign: 0 };
  }
  const sheet = makeSheet(), turnMesh = sheet.group, turnA = sheet.A, turnB = sheet.B;
  const flyleaves = [makeSheet(), makeSheet()];
  const riffleSheets = Array.from({ length: RIFFLE.n }, () => makeSheet()); // 奥へ何枚もめくる紙 // 本がひらくとき、表紙を追って白い見返しの紙が2枚めくれる（2026-11-23 作者「最初の本開くところチープな感じ」）
  /** 外のマップのページの絵（めくる紙に使う）。いまのと、ひとつ前の */
  let curPageTex = null, prevPageTex = null;
  // めくる紙の表と裏：板とキャラが倒れて平らになったページを、真上から撮った絵（2026-11-23 作者「突然消えたり出てきたりする感をなくしたい」）。
  // 前のページ（去る最後）と新しいページ（着いた最初）。撮れていないときは、地面だけのページの絵
  const snapRT = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(16, 16); t.texture.colorSpace = THREE.SRGBColorSpace; return t; });
  let snapPrevOk = false, snapCurOk = false;
  // めくるあいだ、紙が寝る側（右からめくれば左）には、前のページの写しを残しておく（紙がかぶさるまで。2026-11-23 作者「右のページは前にいたところを残すことができないかな」）
  const oldHalf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: snapRT[0].texture, toneMapped: false })); oldHalf.rotation.x = -Math.PI / 2; oldHalf.visible = false; scene.add(oldHalf);
  let oldHalfSide = 0;
  const setOldHalf = (/** @type {number} */ side, /** @type {number} */ BW, /** @type {number} */ BH) => { // side -1＝左半分 / +1＝右半分
    if (oldHalfSide !== side) { oldHalfSide = side; const uv = oldHalf.geometry.attributes.uv; const u0 = side < 0 ? 0 : 0.5; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (i % 2) * 0.5); uv.needsUpdate = true; }
    oldHalf.scale.set(BW / 2, BH, 1);
  };
  const snapCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  const snapPage = (/** @type {any} */ rt) => {
    const { BW, BH } = bookSize(map), w = 2048, h = Math.round(2048 * BH / BW);
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    Object.assign(snapCam, { left: -BW / 2, right: BW / 2, top: BH / 2, bottom: -BH / 2 }); snapCam.updateProjectionMatrix();
    snapCam.position.set(map.width / 2, 120, map.height / 2); snapCam.up.set(0, 0, -1); snapCam.lookAt(map.width / 2, 0, map.height / 2);
    snapCam.layers.enable(1);
    const hid = [turnMesh, ...riffleSheets.map((f) => f.group), ...flyleaves.map((f) => f.group), ...orbSprites, ...trailDots, doorGlow, oldHalf].filter((o) => o.visible); // 前のページの写し（oldHalf）を写しこまない
    hid.forEach((o) => { o.visible = false; });
    /* 真上から写すので、もやはかけない。scene.fog を消すと、もや無しの描き方（シェーダー）を26個も組み立て直し、地図を移るたびに最初のコマが 0.5〜0.9秒止まっていた → 消さずに、うんと遠くへどける（779-803） */
    const fog = /** @type {any} */ (scene.fog), keep = fog && (fog.isFog ? [fog.near, fog.far] : [fog.density]); if (fog) { if (fog.isFog) { fog.near = 1e6; fog.far = 2e6; } else fog.density = 0; }
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, snapCam); renderer.setRenderTarget(null);
    if (fog) { if (fog.isFog) [fog.near, fog.far] = keep; else fog.density = keep[0]; } hid.forEach((o) => { o.visible = true; });
  };
  const setTurnTex = (/** @type {any} */ m, /** @type {any} */ t) => { m.material.map = t || turnTex; m.material.emissiveMap = t || turnTex; m.material.needsUpdate = true; };
  /**
   * @param {any} sh 紙 @param {number} p 0＝めくる前のページに寝ている／1＝反対のページに寝ている @param {number} PW 片ページの横 @param {number} PH 縦
   * @param {number} sign +1＝右ページから左へ（右へ出たとき）／-1＝左ページから右へ（左へ出たとき）
   */
  function bendSheet(sh, p, PW, PH, sign) {
    if (sign !== sh.sign) { // 向きが変わったら、面ごとの絵の切り出しと、どちらの面を見せるかを決め直す
      sh.sign = sign;
      const ua = sh.gA.attributes.uv.array, ub = sh.gB.attributes.uv.array;
      for (let i = 0; i <= TN; i++) for (let j = 0; j <= TM; j++) { const k = (i * (TM + 1) + j) * 2, fa = 0.5 + sign * 0.5 * i / TN, fb = 0.5 - sign * 0.5 * i / TN, v = 1 - j / TM; ua[k] = fa; ua[k + 1] = v; ub[k] = fb; ub[k + 1] = v; }
      sh.gA.attributes.uv.needsUpdate = true; sh.gB.attributes.uv.needsUpdate = true;
      // 三角形の向きは sign で裏返る
      sh.A.material.side = sign > 0 ? THREE.BackSide : THREE.FrontSide; sh.B.material.side = sign > 0 ? THREE.FrontSide : THREE.BackSide;
      sh.A.material.needsUpdate = true; sh.B.material.needsUpdate = true;
    }
    const pos = sh.pos.array, dx = PW / TN, LAG = 0.22;
    for (let j = 0; j <= TM; j++) {
      const zf = j / TM, z = -PH / 2 + PH * zf; // zf＝1 が手前（めくる指のある角）
      const pj = Math.max(0, Math.min(1, (p - (1 - zf) * LAG) / (1 - LAG))); // 手前の角が先、奥は遅れる
      let x = 0, y = 0;
      for (let i = 0; i <= TN; i++) {
        const k = (i * (TM + 1) + j) * 3; pos[k] = sign * x; pos[k + 1] = y; pos[k + 2] = z;
        const u = i / TN, lift = Math.sin(pj * Math.PI);
        const th = pj * Math.PI - 0.95 * lift * Math.pow(u, 1.25) + 0.06 * lift * Math.sin(u * 7 - pj * 9) * u; // 先が遅れてしなる＋うすい波
        x += Math.cos(th) * dx; y += Math.sin(th) * dx;
      }
    }
    sh.pos.needsUpdate = true; sh.gA.computeVertexNormals(); sh.gB.computeVertexNormals(); sh.gA.computeBoundingSphere(); sh.gB.computeBoundingSphere();
  }
  const cam = { x: 0, z: 0, init: false, ax: 0, az: 0, back: 0, open: 0, ox: -1, oy: -1 };
  /** 地図の演出の光の点（先頭）と足あと */
  const trailDots = Array.from({ length: 7 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; scene.add(s); return s; });

  /**
   * 横長のスマホだけ、広角のゆがみを弱める（2026-12-08 サニー「まだ横に引き伸ばされてる」）。画角は縦で決まるので、横長の画面では横の視野が120度にもなり、端の人や家が2倍に伸びていた。
   * 画角をせまくした分だけカメラを引くので、主人公の大きさは同じ。PC の作者の決定（画角75度・距離6.5）はそのまま。返す値＝画角の広さの倍率
   */
  /** スマホで広角を弱めるために、カメラを引いた分（マス） */ let lensBack = 0;
  const WIDE_OUT = 1.1, WIDE_IN = 1.5; // 部屋は引きすぎると、箱の手前の黒い所がのぞく
  const calmLens = (/** @type {number} */ deg) => (TOUCH && camera.aspect > 1 ? Math.min(1, (interior ? WIDE_IN : WIDE_OUT) / (Math.tan(deg * Math.PI / 360) * camera.aspect)) : 1);
  /** 最近いたマップ（新しい順） @type {any[]} */ let recent = [];
  /**
   * 通りすぎた場所の絵を手放す（2026-12-08 サニー「こういうこと他にはないかな？？」：前にいた場所の絵を全部持ち続けていて、歩くほどメモリが増えていた）。
   * 最近いた場所（スマホ3つ、ほかは12）の絵は残すので、行き来は速いまま。キャンバスは大きさを0にすると、iPhone でもすぐメモリが戻る
   */
  function forgetFar() {
    recent = [map, ...recent.filter((m) => m.id !== map.id)].slice(0, TOUCH ? 3 : 12);
    const ids = new Set(recent.map((m) => m.id)), near = (/** @type {string} */ k) => ids.has(k.slice(0, k.indexOf('|')));
    const urls = new Set(), live = new Set([curPageTex?.image, prevPageTex?.image]);
    for (const m of recent) {
      const t = m.stage?.townArt, x = m.stage?.textures;
      if (t) for (const f of [...Object.values(t.ground || {}), ...Object.values(t.boards || {}).flat()]) urls.add((t.base || '') + f);
      if (x) for (const k of artKeys(x)) if (x[k]) urls.add((x.base || '') + x[k]);
    }
    for (const [k, v] of BOARD_CACHE) if (near(k)) live.add(v.townC.c);
    const drop = (/** @type {any} */ c) => { if (c instanceof HTMLCanvasElement && !live.has(c)) c.width = c.height = 0; };
    for (const [k, c] of PAGE_CACHE) if (!near(k) && !live.has(c)) { PAGE_CACHE.delete(k); drop(c); }
    for (const [k, v] of BOARD_CACHE) if (!near(k)) { BOARD_CACHE.delete(k); drop(v.townC.c); drop(v.glow); }
    for (const [k, a] of BOARD_ART) if (!live.has(a.c)) { BOARD_ART.delete(k); a.tex.dispose(); drop(a.c); }
    for (const u of Object.keys(townCache)) if (!urls.has(u)) delete townCache[u];
    for (const u of Object.keys(artCache)) if (!urls.has(u.replace(/#.*$/, '')) && !(artCache[u] instanceof Promise)) { artCache[u]?.dispose(); delete artCache[u]; }
  }
  function disposeTree(o) { o.traverse((m) => { if (m.isLight) m.dispose(); /* 机のランプの影の絵（8MB）。外へ出るたびに残っていた */ if (m.geometry) m.geometry.dispose(); const ms = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; for (const mt of ms) { if (mt.map && !mt.map.userData?.keep && !Object.values(flutter).includes(mt.map) && mt.map !== hexTex) mt.map.dispose(); for (const k of ['emissiveMap', 'roughnessMap', 'bumpMap']) if (mt[k] && mt[k] !== mt.map && !mt[k].userData?.keep) mt[k].dispose(); /* 窓の明かりの絵も片づける */ mt.dispose(); } if (m.customDepthMaterial) m.customDepthMaterial.dispose(); }); }

  /** 画像のある板（タイル画像の領域を切り出す。にじませない） */
  function regionCanvas(it) {
    const r = assets.regions[it.asset]?.[it.region], img = assets.images[it.asset]; if (!r || !img) return null;
    const T = map.tileSize || 32, w = it.repeat === 'x' ? it.w * T : r[2];
    return canvas(w, r[3], (g) => { g.imageSmoothingEnabled = false; for (let x = 0; x < w; x += r[2]) g.drawImage(img, r[0], r[1], Math.min(r[2], w - x), r[3], x, 0, Math.min(r[2], w - x), r[3]); });
  }

  function buildExterior() {
    const W = map.width, H = map.height, bk = style.book || DEFAULT_STYLE.book, M = Math.max(0.6, bk.margin ?? 0.6);
    const { BW, BH } = bookSize(map); // 見開きの大きさ（縦横の比率はどのエリアも同じ。地図は真ん中）
    const pageCv = pageCanvas(map), leather = texOf(leatherCanvas()), coverT = texOf(coverCanvas(Math.round((BH + 2 * M) / (BW / 2 + M) * 10) / 10)); /* 表紙の縦横の比は 0.1 きざみ（外の地図45枚で 1.26 と 1.27 の2つだけだった。同じ表紙を使い回し、2つ目を描く約30msをなくす。革の絵なので数%のちがいは見えない。2026-12-09 重さの点検） */
    leather.wrapS = leather.wrapT = THREE.RepeatWrapping; leather.repeat.set(2, 2);
    const edgeT = bookArt.page_edge ? bookTex('page_edge') : texOf(pageEdgeCanvas()); edgeT.wrapS = edgeT.wrapT = THREE.RepeatWrapping; edgeT.repeat.set(bookArt.page_edge ? 2 : 6, 1); // 届いた小口の絵（2026-11-24）
    const leatherM = new THREE.MeshPhysicalMaterial({ map: leather, roughness: 0.62, bumpMap: leather, bumpScale: 1.2, clearcoat: 0.35, clearcoatRoughness: 0.45, envMap: getStudyEnv(), envMapIntensity: 0.55 }); // 革：うすいつやと書斎の映りこみ（2026-11-23 作者「本と机とランプはリアルに」）
    const coverM = new THREE.MeshPhysicalMaterial({ map: coverT, roughness: 0.6, bumpMap: coverT, bumpScale: 1.5, clearcoat: 0.4, clearcoatRoughness: 0.4, envMap: getStudyEnv(), envMapIntensity: 0.6 });
    const edgeM = new THREE.MeshStandardMaterial({ map: edgeT, roughness: 1 }), stackTopM = new THREE.MeshStandardMaterial({ map: bookArt.paper_page || null, color: bookArt.paper_page ? 0xffffff : 0xd8c8a2, roughness: 1 });
    const make = (side) => { // side -1 左ページ / +1 右ページ。背（x=W/2）を軸に回る
      const pivot = new THREE.Group(); pivot.position.set(W / 2, 0, H / 2); root.add(pivot);
      // 面の順 +x,-x,+y,-y,+z,-z。閉じた本では左半分の下の面（-y）が上を向く＝表紙の絵（横書きの本：背が左、表紙は右から左へひらく。2026-11-23 作者「最初の本の開き方逆かな、だって横書きだから」）
      const cover = new THREE.Mesh(roundBox(BW / 2 + M, 0.3, BH + 2 * M), [leatherM, leatherM, leatherM, side < 0 ? coverM : leatherM, leatherM, leatherM]);
      cover.position.set(side * (BW / 4 + M / 2), -0.36, 0); cover.receiveShadow = true; pivot.add(cover);
      const stack = new THREE.Mesh(roundBox(BW / 2, 0.2, BH), [edgeM, edgeM, stackTopM, stackTopM, edgeM, edgeM]); /* まわりは紙の重なり（小口） */ stack.position.set(side * BW / 4, -0.11, 0); stack.castShadow = true; stack.receiveShadow = true; pivot.add(stack); // 2026-11-24：前は行末のコメントの中に入りこんで、本に置かれていなかった
      const t = texOf(pageCv); t.repeat.set(0.5, 1); t.offset.set(side < 0 ? 0 : 0.5, 0);
      const page = new THREE.Mesh(new THREE.PlaneGeometry(BW / 2, BH), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, bumpMap: fiberTex, bumpScale: 0.5 })); page.rotation.x = -Math.PI / 2; page.position.set(side * BW / 4, 0, 0); page.receiveShadow = true; pivot.add(page);
      return pivot;
    };
    pages = { left: make(-1), right: make(1) };
    { const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, BH + 2 * M, 20), leatherM); spine.rotation.x = Math.PI / 2; spine.position.set(0, -0.42, 0); pages.right.add(spine); } // 背の丸み：本の背にそって奥から手前へのびる筒。ページより下に収める（2026-11-23 作者「これなに」：前は向きをまちがえて横向きになり、ページの上に黒い棒が出ていた）
    // めくる紙のための、このマップのページの絵（root の外に持つので、マップを読みかえても次のめくりまで残る）
    if (prevPageTex && prevPageTex !== curPageTex) prevPageTex.dispose();
    prevPageTex = curPageTex; curPageTex = texOf(pageCv);
    buildStudy(W, H, BW, BH);
    const sky = DAY ? ROOM_DAY : ROOM_NIGHT; scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 34, 80);
  }
  /**
   * 本のまわり：書斎の机の上（2026-11-23 作者が「書斎の机の上」を選んだ）。木の机の天板に本を置き、奥に本棚、左に机のランプ。
   * 机・本棚の絵はコードで描いた仮（元絵は美術・演出室に依頼中：desk_wood.png・study_backdrop.png）
   */
  /**
   * 書斎だけの映りこみ（2026-11-23 作者「ランプと本と机だけはリアルにして、中身は絵本の世界みたいにしたい」）：
   * 暗い木の部屋・左上のランプの暖かい光・奥の本棚の色・右上のうすい窓の光を、小さな場面に置き、ぼかした映りこみの絵（PMREM）にする。
   * 机・本の革・ランプの真鍮とガラスにだけ張る（scene.environment にはしない＝本の中の板やキャラには映りこまない）
   */
  let studyEnv = null;
  const getStudyEnv = () => {
    if (studyEnv) return studyEnv;
    const es = new THREE.Scene(), bm = (/** @type {number[]} */ c) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), bm([0.06, 0.035, 0.02])); es.add(room); // 暗い木の部屋
    const panel = (/** @type {number[]} */ c, /** @type {number[]} */ pos, /** @type {number[]} */ size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(pos[0], pos[1], pos[2]); m.lookAt(0, 0, 0); es.add(m); };
    panel([3.2, 1.9, 0.8], [-9, 7, -3], [3, 3]);     // 左上のランプ（暖かい。強すぎると机のつやに大きな光の玉が出た）
    panel([0.35, 0.16, 0.09], [0, 3, -19], [36, 10]); // 奥の本棚（赤茶）
    panel([0.9, 1.0, 1.25], [14, 9, 6], [6, 8]);      // 右上の窓（うすく青白い）
    panel([0.25, 0.14, 0.07], [0, -9.5, 0], [40, 40]); // 机の面の照り返し
    const pm = new THREE.PMREMGenerator(renderer); studyEnv = pm.fromScene(es, 0.03).texture; pm.dispose();
    return studyEnv;
  };
  function buildStudy(W, H, BW, BH) {
    const cx = W / 2, cz = H / 2, DW = BW * 3, DD = BH + 22, back = cz - BH / 2 - 10;
    const deskT = bookArt.desk_wood ? bookTex('desk_wood') : texOf(woodCanvas()); deskT.wrapS = deskT.wrapT = THREE.RepeatWrapping; deskT.repeat.set(bookArt.desk_wood ? DW / 26 : DW / 6, bookArt.desk_wood ? DD / 26 : DD / 6); deskT.anisotropy = 8; // 届いた机の木目（2026-11-24 美術・演出室）
    const env = getStudyEnv();
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(DW, DD), new THREE.MeshPhysicalMaterial({ map: deskT, color: bookArt.desk_wood ? 0x9a8070 : 0xc89a70, roughness: 0.5, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.4 })); // ニスを塗った机（ランプの光がつやに映る）
    desk.rotation.x = -Math.PI / 2; desk.position.set(cx, -0.52, back + DD / 2); desk.receiveShadow = true; root.add(desk);
    const edgeSide = new THREE.MeshPhysicalMaterial({ map: deskT, color: 0x9a7050, roughness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.6 });
    const edgeFront = bookArt.desk_edge ? (() => { const t = bookTex('desk_edge'); t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(DW / 9.6, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); })() : edgeSide; // v02 desk_edge（1024×128＝高さ1.2で幅9.6）
    const edge = new THREE.Mesh(roundBox(DW, 1.2, 0.6), [edgeSide, edgeSide, edgeSide, edgeSide, edgeFront, edgeSide]); edge.position.set(cx, -1.12, back + DD); root.add(edge); // 机の手前のふち
    // 書斎の奥（2026-11-23 作者「簡単な書斎、こんなに本だけが並んでるの変だから」）：壁（下は腰板・上はしっくい）・右に本棚を1つ・左に窓。
    // どれもピントの外なので、絵を少しぼかして張る（作者「後ろの本棚もピンとぼけ」「ぼかしはもう少し少なめに」）。くり返す絵は、まわりに並べてからぼかして真ん中を切り出す（つなぎ目が暗くならない）
    const blurOf = (/** @type {any} */ src, /** @type {boolean} */ tile) => { void tile; // ぼかしは、絵を小さく縮めてから引きのばす形に（キャンバスのぼかしは、開くまで数秒かかった）
      let c = blurMemo.get(src); if (c) return c; // 同じ絵は取りおき（2026-11-25）
      c = canvas(Math.max(2, Math.round(src.width / 9)), Math.max(2, Math.round(src.height / 9)), (g, w, h) => g.drawImage(src, 0, 0, w, h)); /* 2026-11-23 作者「もう少しぼかしを」：1/5→1/9 */
      blurMemo.set(src, c); return c;
    };
    const tex = (/** @type {any} */ c, rx = 1, ry = 1) => { const t = texOf(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
    // 本物らしい背景の絵（美術・演出室に依頼中：assets/book/study_backdrop.webp）があれば、立体の壁・本棚・額の代わりに、机の奥へぼかして置く（2026-11-23 作者「やっぱり向こう側はリアルな背景をぼかして入れよう」）
    if (bookArt.study_backdrop) {
      const im = bookArt.study_backdrop.image, bw = DW * 1.25, bh = bw * im.height / im.width;
      const REP = 5, bt = STUDY_BLUR ? texOf(canvas(Math.max(2, Math.round(im.width / 3)), Math.max(2, Math.round(im.height / 3)), (g, w, h) => g.drawImage(im, 0, 0, w, h))) /* 縮めてから引きのばして、やわらかくぼかす */ : bookArt.study_backdrop; if (bt.wrapS !== THREE.RepeatWrapping) { bt.wrapS = THREE.RepeatWrapping; bt.needsUpdate = true; } bt.repeat.set(REP, 1); bt.offset.set((1 - REP) / 2 % 1, 0); /* 2026-11-24 作者「同じ絵でいいから横につなげて」：左右にくり返す */
      const bdG = new THREE.PlaneGeometry(bw * REP, bh, REP * 24, 1), bp = bdG.attributes.position, bc = [];
      for (let i = 0; i < bp.count; i++) { // 明るさ：まん中の1枚はそのまま、右どなりからはぐっと暗く（2026-11-24 作者「右側もっと暗く」：くり返した絵の左はしの明るい柱が目立った）、左は少しずつ暗く
        const u = bp.getX(i) / bw, k = u > 0.36 ? Math.max(0.2, 1 - (u - 0.36) / 0.15 * 0.8) : u < -0.5 ? Math.max(0.4, 1 - (-0.5 - u) * 0.5) : 1;
        bc.push(k, k, k);
      }
      bdG.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      const bd = new THREE.Mesh(bdG, new THREE.MeshBasicMaterial({ vertexColors: true, map: bt, color: DAY ? 0xd8d0c4 : 0xb0a498, toneMapped: true, fog: false }));
      bd.position.set(cx, -6 - DW * 0.02 + bh * 0.22, back - 34); /* 2026-11-24 作者「もう少し背景上に高くして」 */ /* 2026-11-24 作者「壁が近すぎる、もっと遠くへ」：12→34 */ root.add(bd); /* 本棚と額が見える高さに下げる。 2026-11-23 作者「その背景は少し遠くてもいいかも」：5→12、幅も1.9→2.4倍 */ studyShelf = bd;
      { const fc = canvas(8, 128, (fg, w, h) => { const gr = fg.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(12,7,4,0.85)"); gr.addColorStop(0.45, "rgba(12,7,4,0.35)"); gr.addColorStop(1, "rgba(12,7,4,0)"); fg.fillStyle = gr; fg.fillRect(0, 0, w, h); });
        const fd = new THREE.Mesh(new THREE.PlaneGeometry(DW, 9), new THREE.MeshBasicMaterial({ map: texOf(fc), transparent: true, depthWrite: false, toneMapped: false })); fd.rotation.x = -Math.PI / 2; fd.position.set(cx, -0.5, back + 4.5); root.add(fd); } // 机の奥のはしを暗くかすませる（背景とのさかいが一本の線に見えた）
      { const dk = new THREE.Mesh(new THREE.PlaneGeometry(bw * 4, bh * 4), new THREE.MeshBasicMaterial({ color: 0x140c07, fog: false })); dk.position.set(cx, bd.position.y, back - 34.5); root.add(dk); } // 横長の画面で絵のはしの外が見えても、暗い壁に見えるように
    } else {
    const BZ = back - 5, WW = DW * 1.7, /* 2026-11-23 作者「もっと壁に近くていい」：10→5 */ /* 2026-11-23 作者「部屋広すぎ、もう少し壁近くていいよ」：26→10 */ WH = 70, floorY = -6, tint = DAY ? 0xffffff : 0xa89888;
    const wallImg = bookArt.st_wall?.image, wainImg = bookArt.st_wainscot?.image, woodImg = bookArt.st_wood?.image;
    const panelImg = wainImg || wallImg; // 壁は全体を木の板張りに（しっくいの絵は柱の格子が障子のように見えた）
    const wallM = new THREE.MeshStandardMaterial({ map: panelImg ? tex(blurOf(panelImg, true), WW / 9, WH / 9) : null, color: panelImg ? (DAY ? 0x7a6048 : 0x52402e) : 0x3a2c22, roughness: 0.85 }); // 2026-11-23 作者「もう少し暗くてもいい」
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), wallM); wall.position.set(cx, floorY + WH / 2, BZ); root.add(wall);
    { // 床：机と壁のあいだ（無いと背景の色が帯になって見えた）
      const ft = texOf(woodCanvas()); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(WW / 8, 6); const fd = back + DD - BZ + 4;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(WW, fd), new THREE.MeshStandardMaterial({ map: ft, color: 0x2e2018, roughness: 0.75 })); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, floorY, BZ + fd / 2); fl.receiveShadow = true; root.add(fl);
    }
    void tint;
    // 本棚（木の枠と棚板、中に背表紙の絵）を3つ：額の絵の左右と、右の奥（2026-11-23 作者「もう少し本棚あってもいい」）
    const woodM = new THREE.MeshStandardMaterial({ map: woodImg ? tex(blurOf(woodImg, true), 1, 2) : null, color: woodImg ? (DAY ? 0x8a7058 : 0x6a523e) : 0x3a2616, roughness: 0.7 });
    const spines = bookArt.book_spines ? spineShelfCanvas(bookArt.book_spines.image) : studyShelfCanvas(), spineT = tex(blurOf(spines, true), 1, 5 / 3);
    const spineM = new THREE.MeshStandardMaterial({ map: spineT, color: DAY ? 0x9a9088 : 0x7a7068, roughness: 0.9 });
    const bookcase = (/** @type {number} */ x, /** @type {number} */ bsW, /** @type {number} */ bsH) => {
      const bsD = 3.2, bs = new THREE.Group(); bs.position.set(x, floorY, BZ + bsD / 2 + 0.1); root.add(bs);
      const bbox = (w, h, d, bx, by, bz) => { const m = new THREE.Mesh(roundBox(w, h, d), woodM); m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; bs.add(m); };
      bbox(0.7, bsH, bsD, -bsW / 2 + 0.35, bsH / 2, 0); bbox(0.7, bsH, bsD, bsW / 2 - 0.35, bsH / 2, 0); bbox(bsW, 0.8, bsD + 0.3, 0, bsH - 0.4, 0); bbox(bsW, 1.2, bsD, 0, 0.6, 0); // 両側・天板・台
      const shelves = 5, inH = bsH - 2; for (let k = 1; k < shelves; k++) bbox(bsW - 1.4, 0.4, bsD - 0.2, 0, 1.2 + inH * k / shelves, 0); // 棚板
      const t = spineT.clone(); t.needsUpdate = true; t.repeat.set((bsW - 1.4) / 13, shelves / 3); t.offset.set((x * 0.137) % 1, 0); // 本棚ごとに並びをずらす
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(bsW - 1.4, inH), new THREE.MeshStandardMaterial({ map: t, color: spineM.color, roughness: 0.9 })); bk.position.set(0, 1.2 + inH / 2, -bsD / 2 + 0.6); bs.add(bk);
      return bs;
    };
    const paintW = 15, gap = 2.5, sideW = 12;
    studyShelf = bookcase(cx + paintW / 2 + gap + sideW / 2, sideW, 24);
    bookcase(cx - paintW / 2 - gap - sideW / 2, sideW, 24);
    bookcase(cx + paintW / 2 + gap + sideW + 1 + 9 / 2, 9, 20);
    // 額の絵（窓はやめた。作者「窓も奥にはなくていいかな」「壁と絵と、本棚」）：絵は新しく作らず、ノルンの背景の絵を額に入れる
    if (bookArt.st_paint) {
      const pi = bookArt.st_paint.image, ph = paintW * pi.height / pi.width * 0.62, py = floorY + 11 + ph / 2;
      const pt = texOf(blurOf(pi, false)); pt.repeat.set(1, 0.62); pt.offset.set(0, 0.04); // 町と、その上の空を切り出す（空ばかりだと窓に見えた）
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(paintW, ph), new THREE.MeshStandardMaterial({ map: pt, color: 0x9a9088, roughness: 0.8 })); pm.position.set(cx, py, BZ + 0.25); root.add(pm);
      const frameM = new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: 0.5, metalness: 0.3 }), fw = 0.8, fd = 0.4;
      for (const [w, h, x, y] of [[paintW + fw * 2, fw, cx, py + ph / 2 + fw / 2], [paintW + fw * 2, fw, cx, py - ph / 2 - fw / 2], [fw, ph, cx - paintW / 2 - fw / 2, py], [fw, ph, cx + paintW / 2 + fw / 2, py]]) { const f = new THREE.Mesh(roundBox(w, h, fd), frameM); f.position.set(x, y, BZ + 0.2); f.castShadow = true; root.add(f); }
    }
    }
    // 机のランプ（左の奥）：真鍮の台と、だいだい色のガラスの笠。机と本の左側を暖かく照らす
    const lx = cx - BW / 2 - 9, lz = cz - BH * 0.42 - 5; /* 2026-11-24 作者「もう少し後ろでもいいな」：5だけ奥へ。 2026-11-24 一度本の左うしろへ動かしたが、作者「そしたらランプの位置戻していいよ」で本の左横に戻した */ // 2026-11-23 作者「ランプはもう少し左奥に」
    const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a30, roughness: 0.35, metalness: 0.7 });
    let shadeY = 5.6; // 笠の高さ（光の玉と灯りをここに）
    { // 立体の机のランプ（2026-11-23 作者「置いてある机のランプはリアルにしたい、3Dで」）：元絵 v02 desk_lamp と同じ形を、ろくろで回した形（LatheGeometry）で作る。
      // 丸い台・細い柱と節・波打つふちのだいだい色のガラスの笠（真鍮の骨とふち）・鋲のついた笠の頭・てっぺんの飾り。高さは前の絵と同じ約14
      const g = new THREE.Group(); g.position.set(lx, -0.52, lz); root.add(g);
      const [bCol, bRough] = brassCanvases(), bMap = bookArt.lamp_brass ? bookTex('lamp_brass') : texOf(bCol), bRM = texOf(bRough); /* 届いた真鍮の絵（2026-11-24 美術・演出室 lamp_brass） */ for (const t of [bMap, bRM]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); t.anisotropy = 8; } bRM.colorSpace = THREE.NoColorSpace;
      const brassM = new THREE.MeshStandardMaterial({ map: bMap, roughnessMap: bRM, color: bookArt.lamp_brass ? 0xffe6c0 : 0xc4a070, roughness: 0.9, metalness: 0.85, envMap: getStudyEnv(), envMapIntensity: 0.8, side: THREE.DoubleSide }); /* 質感の絵を貼る（2026-11-24 作者「テクスチャ張るとかできないか」） */ /* 2026-11-24 作者「ランプだけやっぱり浮いている」：つるつるの金色→少し古びた、落ち着いたつやに */ // 真鍮：書斎を映す（裏からも見えるように：柱のてっぺんが穴に見えた）
      const softEdge = (/** @type {any} */ m, /** @type {number} */ w) => { m.transparent = true; m.onBeforeCompile = (/** @type {any} */ sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n{ float ef = abs(dot(normalize(normal), normalize(vViewPosition))); gl_FragColor.a *= smoothstep(0.0, ' + w.toFixed(2) + ', ef); }'); }; m.customProgramCacheKey = () => 'softEdge' + w; return m; };
      softEdge(brassM, 0.22); // 輪郭のところだけ少し透けて、まわりになじむ（2026-11-24 作者「輪郭柔らかく見えるような気がするんだよね、現実だったらもっと」）
      const lathe = (/** @type {number[][]} */ pts, /** @type {any} */ mat, seg = 40) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
      // 台と柱（足もと→上へ）
      lathe([[0, 0], [2.15, 0], [2.18, 0.18], [2.0, 0.42], [1.55, 0.6], [1.25, 0.85], [0.75, 1.05], [0.42, 1.3], [0.3, 1.7], [0.3, 2.05], [0.48, 2.15], [0.5, 2.4], [0.3, 2.55], [0.21, 2.7], [0.21, 8.3], [0.36, 8.45], [0.4, 8.8], [0.3, 9.0], [0.24, 9.3], [0, 9.32]], brassM);
      // 笠：だいだい色のガラス（内側にも見える）。ふちは少し波打つ
      const shadeH = 2.65, shadePts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, y = 9.42 + shadeH * t, r = 1.05 + (3.12 - 1.05) * Math.cos(t * Math.PI / 2) ** 0.75; shadePts.push(new THREE.Vector2(r, y)); }
      const shadeG = new THREE.LatheGeometry(shadePts, 64), sp = shadeG.attributes.position;
      for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), y = sp.getY(i), ang = Math.atan2(z, x), low = Math.max(0, 1 - (y - 9.42) / 0.5); sp.setY(i, y - low * 0.16 * (1 - Math.abs(Math.cos(ang * 6)))); } // 10か所でふちが少し下がる（波）
      shadeG.computeVertexNormals();
      const gT = bookArt.lamp_glass ? bookTex('lamp_glass') : texOf(glassCanvas()); gT.wrapS = THREE.RepeatWrapping; gT.wrapT = THREE.ClampToEdgeWrapping; gT.repeat.set(bookArt.lamp_glass ? 1 : 2, 1); /* 届いた色ガラスの絵（2026-11-24 美術・演出室 lamp_glass） */ gT.anisotropy = 8; /* 笠に色ガラスの質感（作者「おねがい」） */
      const glassM = new THREE.MeshPhysicalMaterial({ map: gT, emissiveMap: gT, color: bookArt.lamp_glass ? 0xffc890 : 0xe08038, emissive: bookArt.lamp_glass ? 0xffb070 : 0xf08a38, emissiveIntensity: 0.5, roughness: 0.45, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2, envMap: getStudyEnv(), envMapIntensity: 0.5, transparent: true, opacity: 0.95, side: THREE.DoubleSide }); // ガラスの表のつや // 光りすぎると白っぽくなるので、だいだい色を濃く、自分の光はひかえめに
      softEdge(glassM, 0.3); const shade = new THREE.Mesh(shadeG, glassM); shade.castShadow = true; g.add(shade);
      // 笠の骨（真鍮の細い線）とふち。骨・ふち・鋲は影を落とさない同じ真鍮なので、1つの形にまとめて描く（重さ 2026-12-11 779-572：すける両面の材料は1個を毎コマ2回描くため、ランプだけで40回をこえていた）
      const trim = /** @type {THREE.BufferGeometry[]} */ ([]);
      for (let k = 0; k < 12; k++) { const ang = k / 12 * Math.PI * 2, path = new THREE.CatmullRomCurve3(shadePts.map((v) => new THREE.Vector3(Math.cos(ang) * (v.x + 0.02), v.y, Math.sin(ang) * (v.x + 0.02)))); trim.push(new THREE.TubeGeometry(path, 16, 0.05, 5, false)); }
      trim.push(new THREE.TorusGeometry(3.12, 0.07, 6, 64).rotateX(Math.PI / 2).translate(0, 9.36, 0));
      // 笠の頭（鋲つき）とてっぺんの飾り
      lathe([[1.08, 11.98], [1.16, 12.1], [1.16, 12.42], [0.95, 12.6], [0.55, 12.78], [0.3, 12.9], [0.3, 13.0], [0.16, 13.05], [0.27, 13.3], [0.3, 13.5], [0.18, 13.75], [0.06, 13.95], [0, 14.0]], brassM);
      for (let k = 0; k < 9; k++) { const ang = k / 9 * Math.PI * 2; trim.push(new THREE.SphereGeometry(0.08, 8, 6).translate(Math.cos(ang) * 1.18, 12.27, Math.sin(ang) * 1.18)); }
      g.add(new THREE.Mesh(mergeGeos(trim), brassM));
      // 笠の中の灯り（電球のかわりの、明るい玉）
      lathe([[0.3, 9.2], [0.34, 9.35], [0.3, 9.55], [0.3, 9.95], [0.26, 10.05], [0, 10.07]], brassM, 24); // 電球をはめる口金（柱のてっぺんから電球まで。2026-11-23 作者「電球浮いている」）
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })); bulb.position.y = 10.38; g.add(bulb);
      shadeY = -0.52 + 10.6;
      { const sc = canvas(128, 128, (cg, w, h) => { const gr = cg.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, w, h); });
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2), new THREE.MeshBasicMaterial({ map: texOf(sc), transparent: true, depthWrite: false, toneMapped: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh); } // 足もとの影：机に置いてあるように見せる（作者「ランプだけ浮いている」）
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); glow.scale.set(5.6, 1.6, 1); glow.position.set(lx, shadeY - 1.15, lz); glow.material.color.set(0xb07040); root.add(glow); /* 2026-11-24 作者「笠回りの光が丸すぎる」：笠をつつむ丸い光の玉をやめ、笠の下の口から少しこぼれる横長のうすい光に */
    const L = new THREE.PointLight(0xffb066, DAY ? 60 : 220, BW * 1.6, 1.4); L.position.set(lx, shadeY - 0.2, lz); root.add(L);
    lights.push({ L, base: L.intensity, ph: 0.5, z: lz, glow, lamp: true });
    { // 笠の下から机へ落ちる光の輪（2026-11-24 作者「いいね。あとは光だ」）：電球から真下へ向けたスポットライト。ふちはやわらかく、台・柱・本の影を机に落とす
      const sp = new THREE.SpotLight(0xffc27a, DAY ? 120 : 420, BW * 1.3, 1.0, 0.75, 1.4);
      sp.position.set(lx, shadeY - 0.25, lz); sp.target.position.set(lx + 1.2, -0.52, lz + 2.5); root.add(sp, sp.target);
      sp.castShadow = true; deskSpot = sp; sp.shadow.mapSize.set(1024, 1024); sp.shadow.camera.near = 0.3; sp.shadow.bias = -0.0008; sp.shadow.radius = 4;
      lights.push({ L: sp, base: sp.intensity, ph: 0.5, z: lz, lamp: true });
      L.intensity *= 0.7; lights[lights.length - 2].base = L.intensity; // 部屋全体へのまわりの光は少しひかえめに（光の輪が目立つように）
    }
  }

  function buildInterior() { // ブックヌック：本棚にはまった、手前が開いた箱の内側（試作_ブックヌックと同じ作り）
    const W = map.width, H = map.height, dungeon = map.stage?.look === 'dungeon', home = map.stage?.look === 'home', forest = map.stage?.look === 'forest'; /* forest：森の箱（1章ブックヌック。2026-12-06 サニー「ヌックな感じ」）。窓・吊りランプ・腰板なし、木の色をかけない、光は森の青緑 */ // home：町の民家（2026-11-25 サニー「家の家具など、銀鹿亭とは変えたい雰囲気を」）。宿の吊りランプ・壁の灯り・腰板を使わず、窓の昼の光で明るく
    // 天井の高さ：ダンジョンは背の高い箱。建物の中は低い天井で、こぢんまりした部屋に（2026-11-22 作者「天井低くしたら？」）。マップの stage.ceiling で上書きできる
    const HT = map.stage?.ceiling ?? (dungeon ? Math.max(8, Math.min(12, W * 1.25)) : 5.5), F = 0.7, S = HT / 4.6; // 箱の高さ（横より高い）・額縁の太さ・試作からの縮尺
    nook = { HT, F };
    const R = rnd(dungeon ? 77 : 78);
    // tiles：絵1枚が覆うマス数（ドット絵にするときの細かさを決める）
    const rep = (c, rx, ry, tiles = 2) => { const t = PIXROOM ? pixTex(c, tiles) : texOf(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
    const mat = (map, rough = 0.95) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0 });
    const plane = (w, h, m, pos, rot) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(...pos); p.rotation.set(...rot); p.receiveShadow = true; root.add(p); return p; };
    // 箱の内側：床・左右の壁・奥の壁・天井
    const FR = 4, HF = H + FR; // 床・左右の壁・天井は、部屋の手前へ4マスのばす（2026-12-08：スマホでカメラを引いたら、両端と下に箱の外の黒がのぞいた）。絵の継ぎ目の位置は前と同じ
    { const fm = forest && map.stage?.floor === 'soil' ? mat(texOf(mapCanvas(map, 32, false))) /* 森の箱：外の森と同じ土の床に、正しい道の小道の絵（道が見えなかった。2026-12-06 サニー「ブックヌック見づらい」） */ : mat(artT('floor', W / 4, H / 4) ?? rep(dungeon ? cobbleCanvas() : planksCanvas(), W / 4, H / 4, 4)); if (!dungeon && !forest) fm.color.set(WOOD_TINT); honeyWood(fm, 'floor');
      const ext = FR; if (forest && map.stage?.floor === 'soil' && fm.map) { fm.map.wrapT = THREE.MirroredRepeatWrapping; fm.map.repeat.y = (H + ext) / H; fm.map.offset.y = -ext / H; } /* 森の土は、手前の数マスを折り返してつなぐ */ else /* 建物の中は、床を部屋の手前へのばす（2026-12-07 自動改善：手前の列に立つと、画面の下に床の切れ目と黒い帯が見えた） */ if (fm.map) { fm.map.repeat.y *= (H + ext) / H; fm.map.offset.y -= ext / 4; /* 床板の継ぎ目の位置は前と同じ */ }
      plane(W, H + ext, fm, [W / 2, 0, (H + ext) / 2], [-Math.PI / 2, 0, 0]); }
    const wallC = dungeon ? brickCanvas(21, [128, 132, 118]) : plasterCanvas();
    // 森の箱の壁：森の絵を、壁の高さいっぱいに1段で張る（2026-12-08：4マスごとにくり返して、絵が上下に2段重なり、横の継ぎ目が見えていた）。横は鏡うつしにつないで、継ぎ目を消す
    const wallT = (/** @type {number} */ len) => { const t = artT('wall', home ? len / HT : len / 4, home ? 1 : HT / 4), im = /** @type {any} */ (t)?.image; if (forest && t && im) { t.repeat.set(len / (HT * im.width / im.height), 1); t.wrapS = THREE.MirroredRepeatWrapping; } return t; };
    { const t = wallT(HF) ?? rep(wallC, HF / 6, HT / 6, 6); t.offset.x -= t.repeat.x * FR / HF; plane(HF, HT, warmWall(mat(t)), [0, HT / 2, HF / 2], [0, Math.PI / 2, 0]); }
    const rightWall = plane(HF, HT, warmWall(mat(wallT(HF) ?? rep(dungeon ? brickCanvas(33, [120, 124, 116]) : wallC, HF / 6, HT / 6, 6))), [W, HT / 2, HF / 2], [0, -Math.PI / 2, 0]);
    plane(W, HT, warmWall(mat(wallT(W) ?? rep(dungeon ? brickCanvas(45, [110, 112, 120]) : wallC, W / 6, HT / 6, 6))), [W / 2, HT / 2, 0], [0, 0, 0]);
    { const cm = mat(artT('ceiling', W / 4, HF / 4) ?? rep(beamsCanvas(), W / 4, HF / 4, 4)); if (!dungeon && !forest) cm.color.set(WOOD_TINT); honeyWood(cm, 'ceiling'); plane(W, HF, cm, [W / 2, HT, HF / 2], [Math.PI / 2, 0, 0]); }
    // 壁の飾りと灯り：手前から奥へ、左右の壁に交互。建物の中は灯りのともる窓、ダンジョンは壁の灯り（たいまつ）と暗いくぼみ
    // 窓の外の景色（2026-11-26 美術・演出室 内装_追加_v01 window_<町・森・村>_<昼・夜>）：民家（stage.windowView）は、右の壁のいつもの木の窓のガラスに外の景色を（夜 サニー「右の窓に統一して」）。
    // 景色はまん中を寄せる（ぼかしは、夜 サニー「ぼかしなし」でやめた）。昼と夜で絵を変える
    const viewIm = home && map.stage.windowView ? ((DAY ? ART2?.winDay : ART2?.winNight) ?? ART2?.winDay)?.image : null;
    const viewT = viewIm ? texOf(canvas(220, 300, (g, cw, ch) => { const iw = viewIm.width, ih = viewIm.height, sh = ih * 0.8, sw = sh * cw / ch, sx = (iw - sw) / 2, sy = ih * 0.1; g.drawImage(viewIm, sx - 6, sy - 6, sw + 12, sh + 12, -3, -3, cw + 6, ch + 6); if (!DAY) { g.fillStyle = 'rgba(20,24,48,.25)'; g.fillRect(0, 0, cw, ch); } })) : null;
    const winM = new THREE.MeshBasicMaterial({ map: viewT ?? (DAY ? null : artT('windowNight')) /* 夜はガラスが夜の青（2026-12-07 自動改善：夜も夕焼けの色のままだった） */ ?? artT('window') ?? (PIXROOM ? pixTex(windowCanvas(3, 4, dungeon ? '#16221a' : '#4a2416'), 1.1 * S, 1.5 * S) : texOf(windowCanvas(3, 4, dungeon ? '#16221a' : '#4a2416'))) }); if (!DAY && !viewT && ART2?.windowNight) winM.color.set(0xb4a89c); // 青を少し落ち着かせる
    const alcoveM = new THREE.MeshStandardMaterial({ map: PIXROOM ? pixTex(alcoveCanvas(), 1.1 * S, 1.6 * S) : texOf(alcoveCanvas()), transparent: true, alphaTest: 0.3, roughness: 1 });
    // 窓から差しこむ光（2026-12-06 自動改善）：窓から床へ、ななめの光の帯と、床にうすい光だまり。昼はあたたかい色、夜は青白い月の光。
    // HD-2D の RPG でよく見る「窓の光」の演出で、部屋に舞台のような明暗をつける。光の帯は窓のそばが明るく、床に近づくほど消える
    const addShaft = (/** @type {number} */ wx, /** @type {number} */ sd, /** @type {number} */ z, /** @type {number} */ wy, /** @type {number} */ ww, /** @type {number} */ wh) => {
      const dir = -sd, k = 0.75; // 光は窓から部屋の内側へ、1 下がるごとに 0.75 進む
      const top = wy + wh * 0.35, bot = wy - wh * 0.4, ax = wx + dir * 0.04;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([ax, top, z, ax, bot, z, ax + dir * k * bot, 0.03, z, ax + dir * k * top, 0.03, z], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); // 窓の側＝絵の上（v=1）
      const col = DAY ? 0xffecc0 : 0x9fb8ff;
      const sh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: shaftTex, color: col, transparent: true, opacity: DAY ? 0.55 : 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); root.add(sh);
      const x0 = ax + dir * k * bot, x1 = ax + dir * k * top, pw = Math.abs(x1 - x0) + 0.6;
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(pw, ww * 1.3), new THREE.MeshBasicMaterial({ map: poolTex, color: col, transparent: true, opacity: DAY ? 0.5 : 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set((x0 + x1) / 2, 0.025, z); root.add(pool); for (const m of [sh.material, pool.material]) sunbeams.push({ root, m, base: m.opacity, dim: 0.8 });
      if (DAY && /^erde-/.test(map.id || '')) { // 光だまりの木もれ日（779-697）：森の中の家では、窓の外の木の葉のすきまからもれた光の粒が、床の光だまりの中で風にゆれる
        const lm = new THREE.MeshBasicMaterial({ map: leafShadeTex, color: new THREE.Color(0xffd99a).multiplyScalar(LEAF_LIGHT_GAIN), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }); /* 暗い板の床では、暗いかげは見えなかった。葉のすきまからもれる光の粒にした */ lm.map = lm.map.clone(); lm.map.wrapS = lm.map.wrapT = THREE.RepeatWrapping; lm.map.needsUpdate = true;
        const lf = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.9, ww * 1.15), lm); lf.rotation.x = -Math.PI / 2; lf.position.set((x0 + x1) / 2, 0.028, z); lf.renderOrder = 1; root.add(lf); leafShades.push({ root, m: lm, ph: z * 1.7 });
      }
      if (!DAY && /^erde-/.test(map.id || '')) { // 月あかりと枝のかげ（779-759）：森の中の家の夜。床に、窓の形の青い月の光が落ち、外の枝のかげがその中でゆっくりゆれる（昼の木もれ日 779-697 の夜の版）
        const mm = new THREE.MeshBasicMaterial({ map: branchLightTex.clone(), alphaMap: new THREE.CanvasTexture(moonPaneTex), color: new THREE.Color(0x8fb0ff).multiplyScalar(MOON_FLOOR_GAIN), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false });
        mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.needsUpdate = true;
        const mf = new THREE.Mesh(new THREE.PlaneGeometry(pw * 1.1, ww * 1.6), mm); mf.rotation.x = -Math.PI / 2; mf.position.set((x0 + x1) / 2, 0.028, z); mf.renderOrder = 1; root.add(mf); leafShades.push({ root, m: mm, ph: z * 1.7 });
      }
      // 帯の中を舞うほこり（2026-12-11 自動改善：外の光の帯の粒を家の中にも）。窓のある高さから、光の向きにそって床へゆっくり下りる
      const ms = Array.from({ length: 4 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: DAY ? 0xfff2d0 : 0xdfe8ff, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.set(0.09, 0.09, 1); /* 0.05 は明るい部屋の壁の前でほとんど見えなかった */ root.add(sp); return { sp, ph: i / 4 + wx * 0.13, h: bot + (top - bot) * ((i * 0.37 + 0.2) % 1) }; });
      shaftMotes.push({ root, ms, ax, dir, k, z, day: DAY });
    };
    // 窓のわきのカーテン（779-699・コードの絵のつなぎ）：民家の窓の左右に、生成りの布のカーテン。少しあけた窓から入る風で、すそが部屋の内側へゆっくりふくらんでは戻る（ゆれる布の演出）。上を軸にして、すそだけ動く
    const addCurtains = (/** @type {(dx:number)=>number} */ out, /** @type {number} */ sd, /** @type {number} */ z, /** @type {number} */ wy, /** @type {number} */ ww, /** @type {number} */ wh) => {
      const cw = ww * CURTAIN_W, ch = wh * 1.12, top = wy + wh * 0.58;
      [-1, 1].forEach((k, i) => {
        const g = new THREE.Group(); g.position.set(out(0.16), top, z + k * (ww / 2 + cw * 0.12));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshStandardMaterial({ map: curtainTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 1 }));
        m.rotation.y = Math.PI / 2; m.position.y = -ch / 2; g.add(m); root.add(g); curtains.push({ root, g, sd, ph: z * 1.3 + i * 0.9 });
      });
    };
    let side = 1;
    for (let z = H - WIN_FRONT; z > 1.5 && !forest; z -= 4.5, side = -side) { // WIN_FRONT：いちばん手前の窓の、手前の壁からの距離（2026-12-11 部屋の見回り#11：2.5 では右の窓がカメラに近すぎ、画面の上のはしで右上のボタンにかかった）
      const x = side < 0 ? 0.03 : W - 0.03, ry = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!dungeon && (map.exits || []).some((e) => e.x === (side < 0 ? 0 : W - 1) && Math.abs(e.y + 0.5 - z) < 1.7)) continue; // その壁の近くに扉がある所には窓を付けない（2026-11-29 家族の部屋・台所の扉に窓が重なった）
      // 壁の飾りも立体：くぼみ・窓のまわりに、張り出した石や木の枠（横から見ても厚みがある）
      const out = (dx) => (side < 0 ? dx : W - dx); // 壁から部屋の内側へ dx マス
      const solid = (bw, bh, bd, y, dz, m) => { const bx = new THREE.Mesh(roundBox(bd, bh, bw), m); bx.position.set(out(bd / 2), y, z + dz); bx.castShadow = true; bx.receiveShadow = true; root.add(bx); };
      if (dungeon) {
        const aw = 2.2 * S / 2, ah = 3.2 * S / 2;
        plane(aw, ah, alcoveM, [x, ah / 2, z], [0, ry, 0]);
        const stoneM = new THREE.MeshStandardMaterial({ map: rep(brickCanvas(52, [104, 106, 112]), 0.6, 1.2, 1), roughness: 0.95 });
        for (const dz of [-aw / 2 - 0.2, aw / 2 + 0.2]) solid(0.4, ah + 0.3, 0.45, (ah + 0.3) / 2, dz, stoneM); // 左右の柱
        solid(aw + 0.8, 0.4, 0.55, ah + 0.35, 0, stoneM);                                                   // 上の張り出し
      } else if (!(side < 0 && heightOf(map, 1, Math.floor(z)) > 0)) { // 左の壁に2階の回廊があるところには窓を付けない（2026-11-22 作者「左壁面の窓いらないかな」）
        const ww = 1.1 * S, wh = 1.5 * S, wy = HT * 0.5;
        if (!(viewT && side < 0)) addShaft(side < 0 ? 0 : W, side, z, wy, ww, wh); // 窓から差しこむ光（左の窓が無い部屋は出さない）
        if (home) addCurtains(out, side, z, wy, ww, wh); // 窓のわきのカーテン（779-699）
        const arch = (DAY ? null : cutPlane('windowArchNight', 1.9 * S, { emissive: 0.3 })) ?? cutPlane('windowArch', 1.9 * S, { emissive: 0.55 }); // v03 アーチの窓（石のアーチ・木枠・生成りのカーテン）。ガラスの昼の光は少し自分で光らせる
        if (arch) {
          arch.position.set(out(0.03), wy, z); arch.rotation.y = ry; arch.castShadow = false; root.add(arch);
          // 立体の石のアーチと窓台（2026-11-23 作者「アーチ窓感を出したい、出っ張りがないから」）：絵の窓のまわりに、壁と同じ石で厚みのあるアーチの枠を張り出し、
          // 窓（絵）はその奥に。下に張り出した石の窓台、その前に花箱
          const aw = arch.userData.w, ah = 1.9 * S, t = aw * 0.13, D = 0.28, top = ah / 2 - aw / 2;
          const ring = new THREE.Shape(); ring.moveTo(-aw / 2, -ah / 2); ring.lineTo(aw / 2, -ah / 2); ring.lineTo(aw / 2, top); ring.absarc(0, top, aw / 2, 0, Math.PI, false); ring.lineTo(-aw / 2, -ah / 2);
          const hole = new THREE.Path(); hole.moveTo(-aw / 2 + t, -ah / 2 + t * 0.4); hole.lineTo(-aw / 2 + t, top); hole.absarc(0, top, aw / 2 - t, Math.PI, 0, true); hole.lineTo(aw / 2 - t, -ah / 2 + t * 0.4); hole.lineTo(-aw / 2 + t, -ah / 2 + t * 0.4); ring.holes.push(hole);
          const stoneT = artT('wall', 0.25, 0.25) ?? rep(plasterCanvas(), 0.25, 0.25, 1);
          const rg = new THREE.ExtrudeGeometry(ring, { depth: D, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 24 });
          const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.95 })); rm.castShadow = true; rm.receiveShadow = true;
          const holder = new THREE.Group(); holder.position.set(out(0), wy, z); holder.rotation.y = ry; holder.add(rm); root.add(holder);
          const sill = new THREE.Mesh(roundBox(aw + 0.35, 0.14, 0.42), new THREE.MeshStandardMaterial({ map: artT('wall', (aw + 0.35) / 4, 0.1) ?? null, roughness: 0.95 })); sill.position.set(0, -ah / 2 - 0.02, 0.21); sill.castShadow = true; sill.receiveShadow = true; holder.add(sill);
          const fb = cutPlane('flowerBox', 0.55); if (fb) { fb.position.set(0, -ah / 2 - 0.36, 0.38); holder.add(fb); } // 窓台の前に花箱
        } else {
        if (viewT && side < 0) { /* 外の景色の部屋は、左の壁には窓を付けない（2026-11-26 夜 サニー「右の窓に統一して」） */ } else {
        if (viewT && side > 0) { // 窓の奥に景色（2026-11-26 夜 サニー「銀鹿亭の窓から内装が見えるように、奥に背景を置く」）：
          // 窓の形を stencil に書き、右の壁はその形の所だけ描かない（＝壁に穴）。景色の板は壁の外 1.8 マス奥に大きく立て、穴からだけ見える（動くと奥行きが見える）
          const mk = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
          mk.position.set(W - 0.005, wy, z); mk.rotation.y = ry; mk.renderOrder = -10; root.add(mk);
          Object.assign(rightWall.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
          const far = 1.8, vw = ww * 3.2, vh = vw * 300 / 220 * 0.75;
          const vp = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh), new THREE.MeshBasicMaterial({ map: viewT, fog: false })); vp.position.set(W + far, wy + 0.2, z - ww * 0.5 /* カメラはいつも奥を向くので、奥へ寄せる（小さい部屋で、板の奥のはしの外の黒が見えていた。2026-12-07） */); vp.rotation.y = ry; root.add(vp);
          if (DAY) { // 窓の外を通る小鳥（2026-12-10 779-443）：昼、窓の外の景色の前を、ときどき小鳥が2羽、羽ばたきながら横切る（15 秒に 1 回、2.5 秒で通りぬける）。景色の板のすぐ前を飛ぶので、壁の穴（窓）からだけ見える
            const sp = [0, 1].map(() => { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: birdTex, color: 0x3a3430, transparent: true, depthWrite: false, fog: false })); b.visible = false; root.add(b); return b; });
            // 床の光だまりをよぎる鳥のかげ（779-704）：鳥が窓の前を通るとき、そのかげが床の光の上を同じ向きにすっと横切る（光は窓から 1 下がるごとに 0.75 内へ進むので、光だまりのまん中の床へ）
            const shade = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(WIN_BIRD_SHADE, WIN_BIRD_SHADE * 0.5), new THREE.MeshBasicMaterial({ map: birdTex, color: 0x3a2e24, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; root.add(m); return m; });
            winBirds.push({ root, sp, shade, sx: W - 0.04 - 0.75 * (wy - wh * 0.02), x: W + far - 0.25, z0: z + ww * 0.9, z1: z - ww * 1.9, y: wy + wh * 0.18, ph: (z * 3.7) % 15 });
          }
          const jam = new THREE.MeshStandardMaterial({ map: artT('wall', 0.2, 0.2) ?? null, roughness: 0.95 }); // 穴のまわりの壁の厚み（外へ 0.35）
          for (const [bw, bh, dy, dz] of [[0.02, wh, 0, -ww / 2], [0.02, wh, 0, ww / 2], [ww, 0.02, wh / 2, 0], [ww, 0.02, -wh / 2, 0]]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.35, bh || 0.02, bw || 0.02), jam); j.position.set(W + 0.175, wy + dy, z + dz); if (bw === ww) { j.scale.set(1, 1, 1); j.geometry = new THREE.BoxGeometry(0.35, 0.02, ww); } root.add(j); }
        } else { plane(ww, wh, winM, [out(0.18), wy, z], [0, ry, 0]);
          if (!DAY && !dungeon && !quietMotion()) { // 窓の流れ星（779-652）：夜、部屋の窓のガラスの夜空に、ときどき（23 秒に 1 回）細い光の筋がすっと流れて消える。ガラスの面にそって流す（外の草原の流れ星と同じ絵）
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shootTex, color: 0xf4f0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
            m.visible = false; root.add(m); winShoots.push({ root, m, x: out(0.19), y: wy, z, ww, wh, ry, ph: (z * 5.3) % 23 });
          } }
        const winWood = viewT ? artT('winWood', 0.25, 0.6) : null; // 民家の窓枠の木の絵（美術・演出室 内装_追加_v02。灰みのある明るい茶、木目は縦）
        const frM = new THREE.MeshStandardMaterial({ map: winWood ?? artT('wood', 0.4, 0.4) ?? rep(woodCanvas(), 1, 1, 1), roughness: WOOD_ROUGH, color: winWood ? 0xa89480 : WOOD_TINT }); /* 部屋の明かりで白く飛ぶので少し沈める */
        // 外の景色の窓（民家）は、枠を細く・薄く・くすんだ色に（2026-11-26 夜 サニー「右の窓枠がくっきり見えすぎる感じ」：太く張り出した明るい赤茶の枠が目立った）
        const fw = viewT ? 0.1 : 0.2, fd = viewT ? 0.14 : 0.35; if (viewT && !winWood) frM.color.set(0x8a7a68);
        for (const dz of [-ww / 2 - fw / 2, ww / 2 + fw / 2]) solid(fw, wh + fw * 2, fd, wy, dz, frM);
        for (const dy of [-wh / 2 - fw / 2, wh / 2 + fw / 2]) solid(ww + fw * 2, fw, fd, wy + dy, 0, frM);
        solid(ww + (viewT ? 0.3 : 0.7), viewT ? 0.08 : 0.16, viewT ? 0.26 : 0.6, wy - wh / 2 - (viewT ? 0.12 : 0.25), 0, frM); // 窓の下の台
        if (viewT && side > 0 && DAY && !quietMotion() && !root.userData.sillBird) { // 窓の台のすずめ（779-742）：昼、景色の見える窓の下の台に、外からすずめが1羽来てとまり、ときどき羽をつくろい、向きを変える（屋根・倉庫の木箱のすずめと同じ動き）。部屋の最初の窓だけ
          root.userData.sillBird = true; const bh = SILL_BIRD_H, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x8a5a34, transparent: true, depthWrite: false, alphaTest: 0.1 }));
          bm.position.set(out(0.12), wy - wh / 2 - 0.12 + 0.04 + bh * 0.38, z + ww * SILL_BIRD_AT); bm.renderOrder = 2; root.add(bm); roofBirds.push({ m: bm, root, ph: 8, dir: 1 });
        }
        if (viewT) { solid(0.06, wh, 0.1, wy, 0, frM); solid(ww, 0.06, 0.1, wy + wh * 0.12, 0, frM); } // 外の景色のときは十字の桟（ガラスの絵に桟が無いので）
        }
        }
      }
      if (home) { const D = DAY ? new THREE.PointLight(0xe8eeff, 16, 7, 1.4) : new THREE.PointLight(0x8f9fd8, 6, 6, 1.4); /* 夜は弱い月明かり（2026-12-03：夜も昼の光が入り、窓の外だけ夜だった） */ D.position.set(out(0.8), HT * 0.5, z); root.add(D); if (viewT && side < 0) { /* 左の壁に窓が無い部屋：窓も無いのに壁が青白く光って見えたので、部屋の灯りの色で弱く（2026-12-07） */
        D.color.set(0xffd9a8); D.intensity *= 0.6;
        const wl = cutPlane('lampWall', HOME_LAMP_H); // 灯りも無いのに壁が明るかったので、そこに壁の灯りを付ける（銀鹿亭と同じ絵。2026-12-07 自動改善）
        if (wl) {
          const lw = wl.userData.w, fx = out(0.81 * lw), fy = HT * 0.5; wl.position.set(out(lw / 2), fy - 0.1 * HOME_LAMP_H, z); root.add(wl);
          const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); gl.scale.set(HOME_LAMP_H * 0.75, HOME_LAMP_H * 0.75, 1); gl.position.set(fx, fy, z + 0.05); root.add(gl);
          lights.push({ L: D, base: D.intensity, ph: z * 3, z, glow: gl, fl: addFlame(wl, HOME_LAMP_H, 0.337 * wl.userData.w, 0.055 * HOME_LAMP_H, root) });
        }
      } else sunbeams.push({ root, L: D, base: D.intensity, dim: 0.35 }); continue; } // 民家：壁の灯りの代わりに、窓から入る昼の光
      const lx = side < 0 ? 0.7 : W - 0.7, ly = dungeon ? HT * 0.4 : Math.min(HT - 0.6, HT * 0.5 + 0.75 * S + 0.6); // 建物の中は窓の上
      let fx = lx, fy = ly; // 火の位置
      const wl = cutPlane('lampWall', 0.95, { flip: side > 0 }); // 壁の灯りの切り抜き（美術・演出室 v02 lamp_wall）：腕木は壁の側、油皿は部屋の側。右の壁は左右を返す
      if (wl) {
        const ww = wl.userData.w; wl.position.set(out(ww / 2), ly - 0.1 * 0.95, z); root.add(wl);
        fx = out(0.81 * ww); fy = ly; // 油皿の火（絵の横 0.81・上から 0.40）
      } else { // 灯りの金具（壁から突き出た腕と、灯りの皿）
        const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.6, metalness: 0.5 });
        const arm = new THREE.Mesh(roundBox(0.75, 0.1, 0.1), iron); arm.position.set(out(0.37), ly - 0.35, z); root.add(arm);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.22, 8), iron); cup.position.set(lx, ly - 0.25, z); root.add(cup);
      }
      const L = new THREE.PointLight(dungeon ? 0xffb45a : 0xffc46e, dungeon ? 26 : 30, 9 * S / 2, 1.6); L.position.set(fx, fy + 0.1, z + 0.1); /* 蜂蜜色（2026-11-23 作者の内装の方針） */ root.add(L);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
      g.scale.set(wl ? 0.7 : 1.5 * S / 1.6, wl ? 0.7 : 1.5 * S / 1.6, 1); g.position.set(fx, fy, z + 0.05); root.add(g);
      lights.push({ L, hang: !dungeon, base: L.intensity, ph: z * 3 + side, z, glow: g });
    }
    const hasBackdrop = (map.stage.layers || []).some((l) => l.band === 'backdrop' && l.items.length);
    if (!dungeon && !forest && !hasBackdrop && map.stage.backWindows !== false) { plane(1.0 * S, 1.4 * S, winM, [W * 0.35, HT * 0.45, 0.04], [0, 0, 0]); plane(1.0 * S, 1.4 * S, winM, [W * 0.68, HT * 0.6, 0.04], [0, 0, 0]); }
    // 天井の吊りランプ（2026-11-22 作者「天井のランプが一個もない」）：建物の中は、部屋全体に等間隔で鎖とランタンを下げる。ダンジョンは奥へ並ぶ鎖の灯り（間をあけて）
    {
      const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.6, metalness: 0.5 });
      const lampGlass = new THREE.MeshBasicMaterial({ color: 0xffd27a });
      const stepX = dungeon ? W : 6, stepZ = dungeon ? 9 : 5;
      const hl = map.stage.hangLamp; /* [x, z]：塔の小部屋のように、家の作りでも吊りランプを1つだけ下げる所 */ const nx = hl ? 1 : Math.max(1, Math.round(W / stepX)), nz = hl ? 1 : Math.max(1, Math.round((H - 1) / stepZ));
      for (let i = 0; i < ((home && !hl) || forest ? 0 : nx); i++) for (let j = 0; j < nz; j++) { // 民家には吊りランプを下げない
        const x = hl ? hl[0] : W * (i + 0.5) / nx, chain = dungeon ? 1.6 : Math.min(1.4, HT * 0.25), y = HT - chain - 0.35;
        let z = hl ? hl[1] : (H - 1) * (j + 0.5) / nz + 0.5;
        const nearUp = (/** @type {number} */ zz) => { for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (heightOf(map, tx, ty) > 0 && Math.hypot(Math.max(tx - x, 0, x - tx - 1), Math.max(ty - zz, 0, zz - ty - 1)) < 1.2) return true; return false; };
        while (!dungeon && nearUp(z) && z < H - 1.5) z += 0.5; // 2階の通路から離れる所まで手前へ（2026-11-23 作者「天井を低くして」）
        const lh = cutPlane('lampHanging', (HT - y) / 0.776); // 吊りランプの切り抜き（v02 lamp_hanging）：鎖の上のはしを天井に、ガラスの火（絵の上から 0.776）を y に
        // 吊りランプのゆれ（2026-12-07 自動改善）：天井の鎖の付け根を支点に、ランプとにじみの光がいっしょに、ゆっくり小さくふり子のようにゆれる（ランプごとに向き・はやさ・時刻をずらす）
        const piv = new THREE.Group(); piv.position.set(x, HT, z); root.add(piv); lampSwings.push({ piv, root, ph: x * 1.7 + z * 2.3, sp2: 0.9 + ((i * 3 + j * 5) % 4) * 0.08, ax: (i + j) % 2 ? 1 : 0.6, cx: x, cz: z, kick: 0, near: false });
        if (lh) { lh.position.set(0, -lh.geometry.parameters.height / 2, 0); piv.add(lh); }
        else {
          const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, chain, 5), iron); c.position.set(x, HT - chain / 2, z); root.add(c);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 6), iron); cap.position.set(x, y + 0.3, z); root.add(cap);
          const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.4, 6), lampGlass); lantern.position.set(x, y, z); root.add(lantern);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.1, 6), iron); base.position.set(x, y - 0.24, z); root.add(base);
        }
        if (lh && !DAY && !dungeon && i === 0 && j === 0 && !quietMotion()) { // 吊りランプの蛾（779-730。779-731：前は if (lh) と else の間に入れてしまい、蛾のいないランプに古い鉄のランプが重なっていた）：夜の部屋で、いちばん左奥のランプのガラスのまわりを、蛾が1匹ふらふら輪をかいて飛び、ときどきガラスにこつんと寄ってはなれる
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: LAMP_MOTH_COLOR, depthWrite: false, transparent: true, fog: false })); sp.scale.set(LAMP_MOTH_W, LAMP_MOTH_W, 1); sp.renderOrder = 3; piv.add(sp); lampSwings[lampSwings.length - 1].moth = { sp, y: y - HT };
        }
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); gl.scale.set(lh ? 1.1 : 1.6, lh ? 1.1 : 1.6, 1); if (lh) { gl.position.set(0, y - HT, 0.05); piv.add(gl); } else { gl.position.set(x, y, z + 0.05); root.add(gl); }
        // 光源の数が多いとスマホで重くなるので、実際に部屋を照らす光は建物の中の1つおきだけ（ほかは、にじみの光だけ）
        const every = nx * nz > 9 || TOUCH ? 3 : 2; // 広い部屋（広げた銀鹿亭）とスマホは、照らす光を3つに1つに（光の数が多いほど1コマが重い）
        const L = !dungeon && !hl && (i + j) % every === 0 ? new THREE.PointLight(0xffc878, every === 3 ? 34 : 26, 9, 1.6) : null;
        if (L) { L.position.set(x, y - 0.1, z); root.add(L); lights.push({ L, base: L.intensity, ph: x * 1.3 + z, z, glow: gl, hang: true }); }
        else lights.push({ L: { intensity: 0 }, base: 0, ph: x * 1.3 + z, z, glow: gl });
      }
    }
    for (const q of map.stage.wallArt || []) { // 寝室の奥の壁（2026-12-11 自動改善）：大人の部屋は織りの壁かけ（すそが小さくゆれる）、子どもの部屋は子どもが描いた絵
      const own = HOME_ART_SIZE[q.kind], [w, h] = own ?? WALL_ART_SIZE[q.kind]; /* own：広場の家の壁の飾り（2026-12-11 779-573）。額の絵は textures の wallView */
      const m = new THREE.MeshStandardMaterial({ map: texOf(own ? canvas(w * 256, h * 256, (g, W, H) => homeWallArt(g, W, H, q.kind, q.n, ART2?.wallView?.image)) : wallArtCanvas(q.kind, q.n)), transparent: true, alphaTest: own ? 0.02 : 0.2, roughness: 1 });
      const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 8), (q.kind === 'cloth' || q.kind === 'quilt') && !quietMotion() ? hangSwayMaterial(m, 0.02, q.n * 1.7, w, h, 0.8, 0) : m); art.position.set(q.x, q.y, 0.07); art.receiveShadow = true; root.add(art);
      if ((q.kind === 'wreath' || q.kind === 'braid') && !quietMotion()) { const uA = { value: 0 }; passSwayMaterial(m, h, 'hang', uA); clothes.push({ uA, root, cx: q.x, cy: 1.6, t0: -99, near: false, amp: 0.18, idle: 0.01, r: 2.4 }); } // リースとつり飾り：奥のほうへ人が来ると、釘からゆれて止まる
    }
    if (map.stage.homeCat) { // 暖炉のそばで丸くなって眠る家のねこ（2026-12-11 779-576）：寝息と z。近づくと目をあける（宿のねこと同じしくみ）。そのマスは通れない
      const q = map.stage.homeCat, hg = new THREE.Group(); hg.position.set(q.x, 0, q.z); root.add(hg); const tex = [false, true].map((up) => texOf(canvas(480, 280, (g, W, H) => homeCatArt(g, W, H, q.n, up))));
      const body = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[0], color: DAY ? 0xf4ece4 : 0xe0c2a4, depthWrite: false, transparent: true, alphaTest: 0.02 })); body.center.set(0.5, 0.06); body.position.y = 0.03; body.renderOrder = 1; /* 敷物のあとに描く（敷物がねこの上に重なって、背中しか見えなかった） */ hg.add(body);
      const zs = [0, 1, 2].map(() => { const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: napZTex, fog: false, depthWrite: false, transparent: true, opacity: 0 })); z.renderOrder = 1; hg.add(z); return z; });
      napCats.push({ g: hg, body, zs, root, lx: 0, ly: 0, lz: 0, awake: 0, tex, w: 1.08, wake: 1.4 }); // wake：入ってすぐは眠っていて、そばへ行くと起きる
    }
    if (map.stage.entry) { // 扉の内がわ（2026-12-11 779-574）：靴ふきマットと、そばの長靴・つぼ。歩くマスより手前（扉の列）に置くので、通り道はふさがない
      const q = map.stage.entry, tex = (/** @type {string} */ k) => texOf(canvas(ENTRY_SIZE[k][0] * 256, ENTRY_SIZE[k][1] * 256, (g, W, H) => entryArt(g, W, H, k, q.n)));
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(...ENTRY_SIZE.mat), new THREE.MeshStandardMaterial({ map: tex('mat'), transparent: true, depthWrite: false, roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(q.x + 0.5, 0.02, map.height - 0.45); mat.receiveShadow = true; root.add(mat);
      for (const [k, dx, dz] of q.things) { const b = boardMesh(tex(k), ...ENTRY_SIZE[k]); b.position.set(q.x + 0.5 + dx, ENTRY_SIZE[k][1] / 2, map.height + dz); root.add(b);
        if (k === 'jar' && !quietMotion()) { const uA = { value: 0 }, h = ENTRY_SIZE[k][1]; b.geometry.dispose(); b.geometry = new THREE.PlaneGeometry(ENTRY_SIZE[k][0], h, 8, 12); passSwayMaterial(b.material, h, 'jar', uA); clothes.push({ uA, root, cx: q.x + 0.5 + dx, cy: map.height + dz, t0: -99, near: false, amp: 0.12, r: 1.7 }); } // ほうきと杖：そばを通ると、つぼの口でかたかたゆれる
      }
    }
    if (map.stage.ladder) { // [x, z]：塔の部屋の、上の見張り台へ上がるはしごと、天井のあげぶた（2026-12-11 自動改善）。左の壁に立てかける。かざりで、まだ登れない
      const [lx, lz] = map.stage.ladder, rise = HT + 0.1, lean = 0.42, len = Math.hypot(rise, lean), ang = Math.atan2(lean, rise), wood = new THREE.MeshStandardMaterial({ color: 0x86766a, roughness: WOOD_ROUGH }) /* 木の絵（wood）を張ると赤くなりすぎた。家具に近い灰色がかった茶 */, geos = /** @type {any[]} */ ([]);
      const part = (/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
      for (const sz of [-0.36, 0.36]) geos.push(part(0.09, len, 0.1, 0, len / 2, sz)); for (let y = 0.4; y < len - 0.2; y += 0.42) geos.push(part(0.06, 0.06, 0.74, 0, y, 0));
      const lad = new THREE.Mesh(mergeGeos(geos), wood); lad.position.set(lx + lean / 2, 0, lz); lad.rotation.z = ang; lad.castShadow = true; lad.receiveShadow = true; root.add(lad);
      const hx = lx - lean / 2 + 0.28, hw = 1.15, hy = HT - 0.05, rim = mergeGeos([part(hw + 0.2, 0.12, 0.1, hx, hy, lz - hw / 2), part(hw + 0.2, 0.12, 0.1, hx, hy, lz + hw / 2), part(0.1, 0.12, hw, hx - hw / 2, hy, lz), part(0.1, 0.12, hw, hx + hw / 2, hy, lz)]);
      const fr = new THREE.Mesh(rim, wood); root.add(fr); // あげぶたの木のわく
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(hw, hw), new THREE.MeshBasicMaterial({ color: DAY ? 0x5a4a3c : 0x141624, fog: false })); hole.rotation.x = Math.PI / 2; hole.position.set(hx, HT - 0.012, lz); root.add(hole); // 上の階のうす暗がり
    }
    if (map.stage.pendulum) { // [x, z]：時計塔の部屋の奥に、天井から下がる振り子（2026-12-08 自動改善）。左右に、時計を動かす石のおもり2つ
      const [px, pz] = map.stage.pendulum;
      for (const [dx, len, bob] of /** @type {[number, number, boolean][]} */ ([[-0.62, 2.5, false], [0.62, 2.95, false], [0, 3.3, true]])) {
        const piv = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.2, len), new THREE.MeshStandardMaterial({ map: texOf(clockWeightCanvas(bob)), transparent: true, alphaTest: 0.3, roughness: 0.9 }));
        m.position.y = -len / 2; m.castShadow = true; piv.add(m); piv.position.set(px + dx, HT, pz + (bob ? 0.08 : 0)); root.add(piv); if (bob) pendulum = { piv, root, gears: [] };
      }
      // 振り子の上の歯車3つ（仮の絵。2026-12-11 自動改善）：まんなかの大きい歯車に、左右の歯車がかみ合う。振り子が1回ふれるごとに、半歯ずつ進む
      const gy = HT - 1.05, gz = pz - 0.14, beam = new THREE.Mesh(roundBox(3.5, 0.15, 0.06), new THREE.MeshStandardMaterial({ color: 0xa8886a, roughness: WOOD_ROUGH })); beam.position.set(px, gy, gz - 0.07); root.add(beam);
      for (const [n, phi] of [[24, NaN], [12, Math.PI + 0.12], [16, -0.1]]) {
        const d = Number.isNaN(phi) ? 0 : (24 + n) / 2 * GEAR_M, sz = gearSize(n), m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshStandardMaterial({ map: texOf(clockGearCanvas(n)), transparent: true, alphaTest: 0.4, roughness: 0.6 }));
        m.position.set(px + (d && Math.cos(phi) * d), gy + (d && Math.sin(phi) * d), gz + (d ? 0.012 : 0)); m.castShadow = true; root.add(m); /** @type {any} */ (pendulum).gears.push({ m, n, phi });
      }
    }
    const backI = dungeon ? 24 : 14 * (home && !DAY ? 0.6 : 1); // 建物の中は奥の壁を照らしすぎない（梁の下や隅に影を残す。2026-11-23 作者の内装の方針）
    const back = new THREE.PointLight(forest ? 0x8fc8a8 : 0xffc06a, forest ? 9 : backI, 10 * S / 2, 1.6); back.position.set(W / 2, HT * 0.45, 1.2); root.add(back); lights.push({ L: back, base: backI, ph: 1, z: 1.2 });
    if (!dungeon && !home && !forest) { // 壁の下の板張り（腰板）と、上の見切りの横木（2026-11-23 作者「銀鹿亭なんだかまだチープ」：白い壁だけでは平らに見えた）
      const panel = (t, rx) => { t.repeat.set(rx, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, color: 0xb08868 }); };
      const ph = 1.3;
      const wsc = artT('wainscot', 1, 1); // 腰板の元絵（v02 wainscot）：上のはしに見切りの横木まで描いてあるので、横木の箱は足さない。左右だけくり返す
      const strip = (len, x, z, ry) => {
        if (wsc) { const t = shareArt(wsc); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(len / ph, 1); const p = new THREE.Mesh(roundBox(len, ph, 0.08), new THREE.MeshStandardMaterial({ map: t, roughness: WOOD_ROUGH, color: WOOD_TINT })); p.position.set(x, ph / 2, z); p.rotation.y = ry; p.receiveShadow = true; root.add(p); return; }
        const p = new THREE.Mesh(roundBox(len, ph, 0.08), panel(rep(planksCanvas(), 1, 1, 2), len / 3)); p.position.set(x, ph / 2, z); p.rotation.y = ry; p.receiveShadow = true; root.add(p);
        const r = new THREE.Mesh(roundBox(len, 0.1, 0.16), panel(rep(woodCanvas(), 1, 1, 1), len / 3)); r.position.set(x, ph + 0.05, z); r.rotation.y = ry; root.add(r);
      };
      strip(W, W / 2, 0.05, 0); strip(HF, 0.05, HF / 2, Math.PI / 2); strip(HF, W - 0.05, HF / 2, Math.PI / 2);
    }
    // 手前の木の額縁（本棚の箱のふち）
    const woodT = artT('wood', 1, 1) ?? (PIXROOM ? pixTex(woodCanvas(), 1) : texOf(woodCanvas())), frameM = mat(woodT, WOOD_ROUGH); frameM.color.set(WOOD_TINT);
    // 手前の木の額縁は外した（2026-11-23 作者「ブックヌックの手前の木の棚みたいなやつもなくしていいよ」）
    // 手前の本棚（額縁のまわりの奥の板・左右の本・上下の棚板）は外した（2026-11-23 作者「ブックヌックスタイルやつの手前の本棚消していいよ」：カメラを近づけたので、画面の左右に大きく出ていた）
    // 本棚の前を照らす部屋のやわらかい灯り（入る・出るとき、遠くから本棚が見える）と、箱の中のうすい月明かり
    const NIGHT_HOME = home && !DAY ? 0.4 : home ? 0.62 : 1; // 民家の昼は6割（2026-12-11 779-571：壁と家具が白くとんで、水彩の色が見えなかった）。夜は前からの光を4割に（2026-12-03：窓の外は夜なのに昼と同じ明るさだった。消さずに弱める）
    const room = new THREE.SpotLight(0xffd9a8, 60 * S * S * NIGHT_HOME, 40 * S, 0.55, 0.7, 1.6); room.position.set(W / 2 - 2 * S, 9 * S, H + 10 * S); room.target.position.set(W / 2, HT / 2, H); root.add(room, room.target);
    root.add(dungeon ? new THREE.AmbientLight(0x4a5478, 0.5) : forest ? new THREE.AmbientLight(0x7aa894, 0.8) /* 森の箱：青緑の明るさ（暖かい色だと木がセピアに見えた。2026-12-06） */ : home ? new THREE.AmbientLight(0xfff2e2, DAY ? 0.4 : 0.3) : new THREE.AmbientLight(0x5a4030, 0.3)); // 建物の中は暖かく暗めに
    { const shelfL = new THREE.PointLight(0xffc890, 30 * S * NIGHT_HOME, 14 * S, 1.4); shelfL.position.set(W / 2, HT * 0.55, H + 3 * S); root.add(shelfL); } // 額縁と本棚を前から照らす（2026-11-22 作者「客室もブックヌックぽく」：本棚が暗くて見えなかった）
    if (map.heights || map.stage?.look === 'home') buildLevels(W, H); // 2026-11-29 家・店の部屋も（高さが無くても、左・右・奥の壁の扉を描く）
    // 仮の客（地図の stage.npcs）：sit＝卓の奥の椅子に座る（下半身は卓の天板にかくれるよう、座面の高さまで沈める）、stand＝立つ。
    // 絵はいつもカメラのほうを向く（キャラと同じ）。ふさぐマスは core/map.js の guestTiles
    for (const n of map.stage?.npcs || []) {
      if (n.sprite) { // キャラの絵で置く（2026-11-23 作者「ナハトたちで置いてみる？」）：立ち姿の1コマ目（正面は顔の層も）。座る客は、腰が座面に来るまで沈め、座面より下は切る
        const am = actorMesh(n.sprite); if (!am || !am.sheet) continue;
        const dir = n.facing === 'back' ? 'up' : n.facing === 'left' || n.facing === 'right' ? n.facing : 'down', sh = am.sheet.idle, f = sheetFrame(sh.e, dir, 0), img = sh.t.image, m = am.mesh.material;
        m.map = sh.t; m.emissiveMap = sh.t; m.needsUpdate = true; sh.t.repeat.set(f.sw / img.width, f.sh / img.height); sh.t.offset.set(f.sx / img.width, 1 - (f.sy + f.sh) / img.height);
        if (am.face) {
          const F = am.face, e = F.e, list = e.anchors.idle[dir], an = list && list[Math.round(f.sx / f.sw)], row = e.dirs.indexOf(dir), col = Math.max(0, e.expressions.indexOf('normal'));
          F.mesh.visible = !!an && row >= 0;
          if (F.mesh.visible) { const [cw, ch] = e.cell, fi = F.t.image; F.mesh.position.set(((an[0] + cw / 2) / F.fw - 0.5) * F.w, am.mesh.position.y + (0.5 - (an[1] + ch / 2) / F.fh) * F.h, 0.004); F.t.repeat.set(cw / fi.width, ch / fi.height); F.t.offset.set(col * cw / fi.width, 1 - (row + 1) * ch / fi.height); }
        }
        am.hinge.position.set(n.x, 0, n.z);
        if (n.pose === 'sit' && am.sheet.sit) {
          // 座り姿の絵があれば、それを椅子の上に置く（2026-11-24 作者「先に座り姿を組み込む」）：立ち絵を切ったりちぢめたりせず、座面の高さ（台帳の seat＝足の裏から何ドット上か）を椅子の座面に合わせる
          const S = am.sheet.sit, e = S.e, sf = sheetFrame(e, dir, 0), simg = S.t.image, [sfw, sfh] = e.frame, fwd = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, SEAT = 0.62;
          const ch = solidMesh('chair', null, null, { w: 0.6, h: 1.4 }, { h: 0.6, x: 0, y: 0 }); if (!n.noChair) { root.add(ch); am.hinge.userData.chair = ch; } // noChair：民家の食卓の絵の椅子に座る（2026-11-25 椅子が二重に見えた）
          if (fwd) { ch.position.set(n.x + fwd * 0.16, 0, n.z - 0.24); ch.rotation.y = -fwd * Math.PI / 2; } // 横向き：背板は進む向きの逆。椅子を少し前へ（2026-12-07：画面のはしで、人が椅子から前へずれて浮いて見えた）
          else if (dir === 'down') { ch.position.set(n.x, 0, n.z - 0.3); ch.rotation.y = Math.PI; } // 正面：絵は座面の前のふちに（脚が椅子の前にたれる）
          else ch.position.set(n.x, 0, n.z + 0.02); // 後ろ向き：背板が体の手前（背もたれごしに背中）
          am.mesh.visible = false; if (am.face) am.face.mesh.visible = false;
          const SD = DOT / (e.artScale || 1); // 元の絵（?chara=art）は大きさが artScale 倍なので、1ドットの大きさで割り戻す
          const sh2 = sfh * SD, sw2 = sh2 * sfw / sfh, seat = e.seat?.[e.directions.indexOf(dir)] ?? 12;
          const sm = boardMesh(S.t, sw2, sh2); fillMaterial(sm.material, S.t); sm.castShadow = true;
          S.t.repeat.set(sf.sw / simg.width, sf.sh / simg.height); S.t.offset.set(sf.sx / simg.width, 1 - (sf.sy + sf.sh) / simg.height);
          sm.position.set(0, SEAT - seat * SD + sh2 / 2 - (sfh - e.anchor[1]) * SD, 0); am.hinge.add(sm);
          am.hinge.userData.sit = { am, sm, y0: sm.position.y, seat: SEAT, id: `${map.id}:${n.x},${n.z}`, x: n.x, z: n.z, dir }; // 座っている人の息（updateSitters）
          if (n.noChair && fwd) { // 家の食卓のひとりの人の前に、湯気の立つ杯（2026-12-11 779-547）：何もない机へかがんで見えていた
            const cup = cutPlane('pottery', HOME_CUP[2], { b: POT_CUPS[n.sprite === 'mob02' ? 1 : 0], W: 1024, H: 256 }) ?? cutPlane('mugs', HOME_CUP[2] * 1.15, { b: MUGS[n.sprite === 'mob02' ? 1 : 0], W: 1024, H: 256 }); /* 民家では陶器の絵を読まないので、炉棚と同じ木のジョッキ */
            if (cup) { paleGoods(cup); const cx = n.x + fwd * HOME_CUP[0], cz = n.z + 0.06; cup.position.set(cx, HOME_CUP[1] + cup.geometry.parameters.height / 2, cz); root.add(cup);
              for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: CUP_STEAM_COLOR, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.renderOrder = 1; root.add(sp); steams.push({ sp, root, p0: new THREE.Vector3(cx, HOME_CUP[1] + cup.geometry.parameters.height, cz + 0.02), ph: i / 3 + n.x * 0.13, s: CUP_STEAM }); } }
          }
          npcHinges.push(am.hinge); continue;
        }
        if (n.pose === 'sit') {
          // 椅子に座る（2026-11-24 作者「座るの、椅子の上にしないとわからないよ、あと横向きいすをおいてやってみて」、のち「椅子に座るのをもう少し見やすく」で正面・後ろ向きも椅子に）：
          // 椅子を置き、腰（足もとから背の3割強）を座面に。腰から下は座面から床までちぢめる（横向きは前へずらして、ひざから下が椅子の前に下りて見える）
          // 椅子の前は -z（背板は +z）。横向き＝背は進む向きの逆、正面＝背は体のうしろ、後ろ向き＝背板が体の手前（カメラ側）に来る
          const fwd = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, SEAT = 0.62, HIP = 0.33;
          const ch = solidMesh('chair', null, null, { w: 0.6, h: 1.4 }, { h: 0.6, x: 0, y: 0 }); root.add(ch); am.hinge.userData.chair = ch;
          if (fwd) { ch.position.set(n.x, 0, n.z - 0.26); ch.rotation.y = -fwd * Math.PI / 2; } // 絵の板より少し奥に置く（背板が体の前に出ないように）
          else if (dir === 'down') { ch.position.set(n.x, 0, n.z); ch.rotation.y = Math.PI; } // 正面：体は座面の真ん中。脚は座面の前のふちから下へたらす（足が床に届かず、下に椅子の脚が見える）
          else { ch.position.set(n.x, 0, n.z + 0.02); } // 後ろ向き：背板が体の手前に来て、背もたれごしに背中が見える
          const bh = am.mesh.geometry.parameters.height, bw = am.mesh.geometry.parameters.width, footY = am.mesh.position.y - bh / 2; // 絵の下のはし（足の裏より少し下）
          am.hinge.position.y = SEAT - (bh * HIP + footY); // 腰を座面に
          const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEAT)];
          for (const mt of [m, am.face?.mesh.material]) if (mt) { mt.clippingPlanes = clip; mt.needsUpdate = true; }
          renderer.localClippingEnabled = true;
          // 脚の絵は腰より少し上（LAP）まで取って、座面より上にも重ねる（2026-11-24 作者「座った時に、椅子の部分が腰に見えないように」：上半身と脚のあいだに座面のふちが帯のように見えた）
          const LAP = 0.08, EXT = bh * LAP; // EXT：座面より上に重ねる高さ（絵の LAP 分）
          const lt = shareCast(sh.t, sh.t.generateMipmaps); lt.repeat.set(f.sw / img.width, f.sh * (HIP + LAP) / img.height); lt.offset.set(f.sx / img.width, 1 - (f.sy + f.sh) / img.height); // 絵の下の3割と少し（脚と腰）
          const front = dir === 'down', LH = front ? EXT + 0.36 : SEAT + EXT; // 正面は、ひざから下だけ（もも は手前に向くので見えない）が座面からたれる
          const legs = new THREE.Mesh(new THREE.PlaneGeometry(bw, LH), fillMaterial(new THREE.MeshStandardMaterial({ map: lt, transparent: true, alphaTest: 0.35, roughness: 1, side: THREE.DoubleSide }), lt));
          legs.position.set(fwd * 0.2, SEAT + EXT - LH / 2 - am.hinge.position.y, front ? 0.3 : 0.006); legs.castShadow = true; // 正面の脚は座面の前のふちより手前
          if (dir !== 'up') am.hinge.add(legs); else { legs.geometry.dispose(); lt.dispose(); } // 後ろ向きの脚は、座面の向こう（前）へ出るので見えない
        }
        npcHinges.push(am.hinge); continue;
      }
      // 座る客は、絵の上の半分（腰から上）だけを座面の高さ（0.6）に置く：卓の下は空いているので、足まで描くと卓の下から見えた
      const hgt = 2.4, sit = n.pose === 'sit', part = sit ? 0.56 : 1, t = texOf(mobCanvas(n.tone || '#6a5a4a', n.facing === 'back'));
      if (sit) { t.repeat.set(1, part); t.offset.set(0, 1 - part); }
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(hgt / 2, hgt * part), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 1 }));
      mesh.position.y = (sit ? 0.6 : 0) + hgt * part / 2; mesh.castShadow = true;
      const hinge = new THREE.Group(); hinge.position.set(n.x, 0, n.z); hinge.add(mesh); root.add(hinge); npcHinges.push(hinge);
    }
    pages = null; scene.background = new THREE.Color(0x07060c); scene.fog = new THREE.FogExp2(0x0b0912, 0.028 / S);
  }

  /**
   * ブックヌックの中の立体（箱）。足もとの広さは、マップの板の範囲（x..x+w × y..y+h マス）と同じ＝通れないマスと一致する。
   * 面の順は +x, -x, +y（上）, -y, +z（手前）, -z（奥）。石の柱は全面に石積み＋上下の飾りの石、タイル画像の家具は手前に絵・ほかは木、木の柱は全面に木。
   */
  function solidMesh(name, art, rc, b, it) {
    const w = b.w, d = Math.max(0.6, it.h), h = rc ? b.h : (it.standH ?? b.h);
    const tile = (c, rx, ry) => { const t = PIXROOM ? pixTex(c, 2) : texOf(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(0.3, rx), Math.max(0.3, ry)); return t; };
    const M = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.92, ...extra });
    const g = new THREE.Group();
    const box = (mats, bw, bh, bd, y, z = -d / 2) => { const m = new THREE.Mesh(roundBox(bw, bh, bd), mats); m.position.set(0, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const artFx = (/** @type {any} */ cp, /** @type {string} */ key, /** @type {number} */ sh, /** @type {number} */ y0 = 0, z0 = -d / 2, x0 = 0) => { // 立てた絵の上の、湯気ときらめき
      const pw = cp.geometry.parameters.width, at = (/** @type {number[]} */ [x, y]) => [(x - 0.5) * pw + x0, (1 - y) * sh + y0, z0 + 0.03];
      const mk = (/** @type {any} */ o) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, transparent: true, opacity: 0, ...o })); sp.renderOrder = 1; g.add(sp); return sp; };
      FURN_STEAM[key]?.forEach((q, n) => { const p0 = new THREE.Vector3(...at(q)); for (let i = 0; i < 3; i++) steams.push({ sp: mk({ map: dustTex, color: q[2] ? 0xffffff : CUP_STEAM_COLOR }), root, p0, ph: i / 3 + n * 0.37 + b.x * 0.13, s: q[2] ? 0.6 : CUP_STEAM, op: q[2] ? 1.5 : undefined }); });
      if (FURN_SPIDER[key]) { const sp = mk({ map: spiderTex, color: 0x3a3036, opacity: 1 }), th = mk({ map: threadTex, color: 0xf0ecf6, opacity: 0.7 }); sp.scale.set(0.6, 0.6, 1); /* 部屋のカメラは遠いので、0.3 では点にしか見えなかった */ const wb = mk({ map: webTex, color: 0xf4f0f8, opacity: 0.4 }); const w0 = at(FURN_SPIDER[key]); wb.position.set(w0[0] + 0.05, w0[1] + 0.12, w0[2] + 0.14); wb.scale.set(0.75, 0.75, 1); /* 糸のもとの、うすいくもの巣（779-390） */ spiders.push({ sp, th, wb, root, p0: new THREE.Vector3(...at(FURN_SPIDER[key])), ph: (b.x * 1.9 + it.y) % 16 }); }
      if (FURN_FLOUR[key] && DAY) flours.push({ sps: Array.from({ length: 6 }, () => mk({ map: dustTex, color: 0xf8f2e6 })), root, p0: new THREE.Vector3(...at(FURN_FLOUR[key])), ph: (b.x * 2.3 + it.y * 1.1) % 11 });
      // ガラスのビン・たらいの水：ときどき、どこか1か所に小さな光が「きらっ」と走る
      if (FURN_GLASS[key]) glasses.push({ sp: mk({ map: starTex, color: 0xfff4dc, blending: THREE.AdditiveBlending }), root, at: FURN_GLASS[key].map(at), ph: (b.x * 1.7 + it.y * 0.6) % 7 });
    };
    const hangSway = (/** @type {any} */ cp) => { // 薬草の束・鍋とかご（2026-12-07 自動改善）：だれかがそばを通ると、1つずつ少しずれて左右にゆれ、だんだん止まる
      const hs = FURN_HANG[name]; if (!hs) return;
      const uA = { value: hs.idle }, mat = cp.material, pw = cp.geometry.parameters.width, ph = cp.geometry.parameters.height, f = (/** @type {number} */ v) => v.toFixed(4);
      cp.geometry.dispose(); cp.geometry = new THREE.PlaneGeometry(pw, ph, 64, 12);
      mat.onBeforeCompile = (/** @type {any} */ sh) => { sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uHgA = uA;
        sh.vertexShader = 'uniform float uSwayT;\nuniform float uHgA;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\n  { float fx = position.x / ${f(pw)} + 0.5; float n = step(${f(hs.cuts[0])}, fx) + step(${f(hs.cuts[1])}, fx); float k = clamp(${hs.up ? `(${f(hs.only?.[2] ?? 1)} - (0.5 - position.y / ${f(ph)}))` : `(0.5 - position.y / ${f(ph)} - ${f(hs.top)})`} / ${f((hs.only ? hs.only[2] : 1) - hs.top)}, 0.0, 1.0)${hs.up ? ` * step(${f(hs.top)}, 0.5 - position.y / ${f(ph)})` : ''}${hs.only ? ` * step(${f(hs.only[0])}, fx) * step(fx, ${f(hs.only[1])}) * step(0.5 - position.y / ${f(ph)}, ${f(hs.only[2])})` : ''}${hs.fix ? ` * (1.0 - step(${f(hs.fix[0])}, fx) * step(fx, ${f(hs.fix[1])}))` : ''};\n    float s = uHgA * sin(uSwayT * (${f(hs.sp)} + n * 0.25) + n * 1.3); transformed.x += k * s;${hs.rot ? ` transformed.y += s * position.x / ${f(ph * (1 - hs.top))};` : ''} }`); };
      mat.customProgramCacheKey = () => `-hang-${name}-${f(pw)}`;
      clothes.push({ uA, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, t0: -99, near: false, amp: hs.amp, idle: hs.idle, r: 2.3 }); // 奥の壁なので、1段手前の通り道からでも届くように
    };
    const railSway = (/** @type {any} */ cp, /** @type {string} */ key) => {
      const rail = RAIL_SWAY[key]; if (!rail) return;
      // 洋服かけ（2026-12-06 自動改善）：だれかがそばを通ると、かけた服のすそが、さわったように左右にゆれて、だんだん止まる。棒・柱・台は動かさない
      // 絵（clothes_rail.webp）：服はハンガー（上から 0.13）から下がり、すそは 0.82 まで。柱は左右のはし 0.11、下の横木は 0.85 から
      const uA = { value: 0 }, mat = cp.material, pw = cp.geometry.parameters.width, ph = cp.geometry.parameters.height;
      cp.geometry.dispose(); cp.geometry = new THREE.PlaneGeometry(pw, ph, rail.cols ?? (rail.fine ? 60 : rail.lamp ? 40 : 12), rail.lamp || rail.fine ? 40 : 20);
      mat.onBeforeCompile = (sh) => { sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uClA = uA; sh.uniforms.uClW = { value: pw }; sh.uniforms.uClH = { value: ph };
        sh.vertexShader = 'uniform float uSwayT;\nuniform float uClA;\nuniform float uClW;\nuniform float uClH;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\n  { float fx = position.x / uClW + 0.5; float fy = (uClH * 0.5 - position.y) / uClH; float k = ${rail.k};\n    transformed.x += uClA * k * sin(uSwayT * 3.4 + fx * 4.0);${rail.lamp ? ` transformed.x += uClA * ${rail.lamp} * sin(uSwayT * 2.6);` : ''} }`); };
      mat.customProgramCacheKey = () => '-clothes-' + key;
      clothes.push({ uA, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, t0: -99, near: false, ...(rail.r ? { r: rail.r, amp: rail.amp } : {}) });
    };
    // 民家（look: home）の家具は、美術・演出室の内装_民家_v01 の切り抜きを立てる（2026-11-25）。絵が無ければ下のいつもの形
    if (name.startsWith('furn-')) { // 銀鹿亭の客室（home でない部屋）にも置ける（2026-12-07）。 地区・店の家具（2026-11-26 美術・演出室 内装_地区_v01）：切り抜きを立てる。hang＝壁に掛ける物（hangY の高さ）
      const cp = cutPlane(name === 'furn-chamberstick' && DAY ? 'chamberstick_out' : name.slice(5), it.standH ?? 1, name === 'furn-shared_pottery' ? { b: [0, 45, 103, 118], W: 512, H: 119 } : {}); // 食器は左の杯だけ使う（丸い皿は真上から見た絵で、卓に立てると浮いて見えた。2026-12-07）
      if (/^furn-shared_(crates|barrels)$/.test(name)) paleGoods(cp);
      if (cp && name === 'furn-cabbage_basket') { // キャベツのあおむし（779-727）
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: catpTex[0][0], depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.center.set(0.5, 0.2); sp.scale.set(CAT_W, CAT_W / 2, 1); g.add(sp);
        caterpillars.push({ sp, root, w: cp.geometry.parameters.width, sh: cp.geometry.parameters.height, z: -d / 2 + (it.nudgeZ || 0) + 0.08, ph: (b.x * 2.1) % CAT_GAP });
      }
      if (cp && name === 'furn-baking_oven' && !it.hangY) { // パンがまの火（2026-12-06 自動改善）：かまの口の火あかりがゆらぎ、口の上から小さな火の粉が舞い上がる
        const sh = it.standH ?? 1, z0 = -d / 2 + (it.nudgeZ || 0) + 0.06, my = sh * 0.52 + (it.liftY || 0), mw = sh * (429 / 512) * 0.42;
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xff7a2a, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); glow.position.set(0, my, z0); glow.scale.set(mw * 1.5, mw * 1.0, 1); g.add(glow);
        const sparks = []; for (let i = 0; i < 4; i++) { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xffb050, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); e.scale.set(0.06, 0.06, 1); g.add(e); sparks.push(e); }
        /* 火あかりに寄る蛾（779-646）：夜、かまの口の前を、外の街灯と同じうすい色の蛾が1匹、ふらふら輪をかいて飛ぶ（ときどき火に近づいて、はっとはなれる）。動きをへらす設定では出さない */
        const moth = !DAY && !quietMotion() ? new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: 0x7a6248 /* 外の街灯の蛾の色（0xd8c49a）では、明るいしっくいの壁にとけて見えなかった */, fog: false, depthWrite: false, transparent: true, opacity: 0.95 })) : null; if (moth) { moth.visible = false; g.add(moth); }
        ovens.push({ glow, sparks, moth, my, root, x0: 0, y0: my + sh * 0.12, z0, mw, ph: (b.x * 1.7 + it.y) % 6.28 });
      }
      const fireAt = cp && !it.hangY && !(DAY && name === 'furn-chamberstick') ? FURN_FIRES[name] ?? (name === 'furn-shared_wash_tub' && /forge/.test(map?.id || '') ? QUENCH_STEAM : null) : null;
      if (fireAt) { // 鍛冶屋の炉・魔女の家の大釜・机のろうそく（2026-12-07 自動改善）：描いてある火のところに、ゆらぐ火あかりを重ねる。炉と大釜は火の粉、大釜は湯気も
        const sh = it.standH ?? 1, z0 = -d / 2 + (it.nudgeZ || 0) + 0.06, mkS = (/** @type {number} */ c) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); e.renderOrder = 1; /* 火は絵のまん中より低く、見下ろすカメラからは奥に並べられる。絵の後に描かないと塗りつぶされる */ g.add(e); return e; };
        let uF = null;
        if (name === 'furn-chamberstick') { // 手燭の火（2026-12-08 自動改善）：ふだんは小さくゆらぐ。だれかがそばを通ると、歩いた風で向こうへなびいて小さくなり、火あかりも弱まって、すぐもどる。絵の上から 0.27 までが火。ろうと皿は動かさない
          uF = { value: 0 }; const mat = cp.material, pw = cp.geometry.parameters.width, u = uF; cp.geometry.dispose(); cp.geometry = new THREE.PlaneGeometry(pw, sh, 8, 44);
          mat.onBeforeCompile = (/** @type {any} */ s) => { s.uniforms.uSwayT = SWAY_T; s.uniforms.uF = u;
            s.vertexShader = 'uniform float uSwayT;\nuniform float uF;\n' + s.vertexShader.replace('#include <begin_vertex>',
              `#include <begin_vertex>\n  { float k = clamp((0.27 - 0.5 + position.y / ${sh.toFixed(4)}) / 0.27, 0.0, 1.0);\n    transformed.x += k * (uF * 0.085 * sqrt(k) + 0.007 * sin(uSwayT * 5.1) + 0.005 * sin(uSwayT * 8.7)); transformed.y -= k * ${(sh * 0.27).toFixed(4)} * (0.4 * abs(uF) + 0.05 * sin(uSwayT * 6.3)); }`); };
          mat.customProgramCacheKey = () => `-flame-${sh.toFixed(2)}`;
          clothes.push({ uA: uF, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, t0: -99, near: false, r: 2.2, flame: 1 });
        }
        fireAt.fires.forEach(([fx, fy, fw, n, rise], i) => {
          const x0 = fx * sh + (it.nudgeX || 0), y0 = fy * sh + (it.liftY || 0), mw = fw * sh, glow = mkS(0xff7a2a); glow.position.set(x0, y0, z0); glow.scale.set(mw * 1.5, mw, 1);
          const sparks = Array.from({ length: n }, () => { const e = mkS(0xffb050); e.scale.set(0.06, 0.06, 1); return e; });
          const bar = name === 'furn-anvil' ? new THREE.Sprite(new THREE.SpriteMaterial({ map: hotBarTex, fog: false, depthWrite: false, transparent: true })) : null; // 金床の上の打ちかけの鉄（779-444）：火あかりだけでは昼の部屋で見えなかったので、赤い鉄の棒を描く
          if (bar) { bar.position.set(x0, y0 + 0.02, z0 + 0.01); bar.scale.set(sh * 0.42, sh * 0.08, 1); g.add(bar); }
          ovens.push({ glow, sparks, root, x0, y0, z0, mw: mw * 0.6, ph: (b.x * 1.7 + it.y + i * 2.1) % 6.28, rise, uF, bar });
        });
        if (fireAt.steam) { const top = new THREE.Vector3(fireAt.steam[0] * sh + (it.nudgeX || 0), fireAt.steam[1] * sh + (it.liftY || 0), z0 + 0.02 + (fireAt === QUENCH_STEAM ? d * 0.9 : 0) /* 水おけは絵の前に箱の面があるので、その手前に */); for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: fireAt === QUENCH_STEAM ? 0xffffff /* 明るい石の壁の前では、灰色の湯気は消え、白だけが見えた */ : CUP_STEAM_COLOR, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); sp.renderOrder = 1; g.add(sp); steams.push({ sp, root, p0: top.clone(), ph: i / 4, s: fireAt === QUENCH_STEAM ? 1.6 : 0.55, ...(fireAt === QUENCH_STEAM ? { op: 1.6 } : {}) }); } }
      }
      if (fireAt?.steam && name === 'furn-witch_cauldron_hearth') { // 大釜のあわ（2026-12-10 自動改善）：煮えた水面に、あわが3か所でぷくっとふくらんで、ぱちんとはじける（それぞれ別の間合いで）
        const sh = it.standH ?? 1, top = [fireAt.steam[0] * sh + (it.nudgeX || 0), fireAt.steam[1] * sh + (it.liftY || 0) - 0.02, -d / 2 + (it.nudgeZ || 0) + 0.1];
        for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, color: 0xc8ff98 /* 魔女の薬のうすい緑 */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.renderOrder = 2; g.add(sp); const drops = Array.from({ length: 4 }, () => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xc8ff98, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); e.renderOrder = 2; g.add(e); return e; }); /* はじけたときのしぶき（779-392） */ bubbles.push({ sp, drops, root, x: top[0] + (i / 2 - 0.5) * 0.18 * sh, y: top[1] + (i % 2) * 0.03, z: top[2], ph: i * 0.77 + (b.x % 3) }); }
      }
      if (cp && name === 'furn-shared_hearth_pot' && it.hangY) { // 吊った鍋から湯気（2026-12-06 自動改善）：ふたのすきまから白い湯気がゆらゆら上がって消える（家の中のあたたかさ）
        const top = new THREE.Vector3(0, it.hangY - (it.standH ?? 1) / 2 + (it.standH ?? 1) * 0.34, -d + 0.2);
        for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0x8c8680 /* 青みをなくした灰色（2026-12-07：クリーム色の壁の前で、湯気が青く見えた。白や明るい灰色だと壁にとけて消える） */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); g.add(sp); steams.push({ sp, root, p0: top.clone(), ph: i / 6 }); }
      }
      if (cp && !it.hangY) railSway(cp, name);
      if (cp && name === 'furn-shared_scale' && !it.hangY) { // 天びん（2026-12-07 自動改善）：だれかがそばを通ると、下がっていた左の皿がすうっと上がり、右が下がる。何度かゆれて、もとのかたむきにもどる
        // 絵（shared_scale.webp 459×512）：柱は横 0.5、腕は左右 0.33 まで、左の皿は下から 0.38（すぐ下に分銅があるので、左はもとの位置より下げない）。分銅・柱・台は動かさない
        const uA = { value: 0 }, mat = cp.material, pw = cp.geometry.parameters.width, ph = cp.geometry.parameters.height, f = (/** @type {number} */ v) => v.toFixed(4);
        cp.geometry.dispose(); cp.geometry = new THREE.PlaneGeometry(pw, ph, 40, 50);
        mat.onBeforeCompile = (/** @type {any} */ sh) => { sh.uniforms.uScA = uA;
          sh.vertexShader = 'uniform float uScA;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            `#include <begin_vertex>\n  { float dx = position.x / ${f(pw)}; float fy = 0.5 - position.y / ${f(ph)}; float ax = abs(dx); float lo = dx < 0.0 ? 0.24 : 0.17; float k = mix(clamp((ax - 0.05) / 0.28, 0.0, 1.0), step(0.1, ax), smoothstep(lo, lo + 0.04, fy)) * (1.0 - step(0.63, fy));\n    transformed.y -= sign(dx) * uScA * k; }`); };
        mat.customProgramCacheKey = () => `-scale-${f(ph)}`;
        clothes.push({ uA, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, t0: -99, near: false, amp: ph * 0.075, r: 2.6 /* 人のかげにかくれる前に動きだす */, tip: true });
      }
      if (cp && name === 'furn-counter_plain' && !it.hangY && map?.id === 'norn-room-se-01') { // 仕立て屋の店のねこ（2026-12-10 779-446）：服と布の店の帳場の台の上、毛糸玉とかごのあいだに、店のねこが1匹すわっている。
        // 14 秒に1回、前足で顔を洗い、しっぽをゆっくりふる（ベンチのねこと同じ絵と動き。人が来ても逃げない）
        const sh = it.standH ?? 1, ch = 0.72, cm = new THREE.Mesh(new THREE.PlaneGeometry(ch, ch), new THREE.MeshBasicMaterial({ map: catTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        cm.position.set(-0.1, sh * 0.97 + (it.liftY || 0) + ch * ROOF_CAT_FOOT, -d / 2 + (it.nudgeZ || 0) + 0.2); cm.renderOrder = 2; g.add(cm);
        const tl = new THREE.Group(), tm = new THREE.Mesh(new THREE.PlaneGeometry(ch * 0.39, ch * 0.58), new THREE.MeshBasicMaterial({ map: catTailTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); tm.position.y = ch * 0.29; tm.renderOrder = 2; tl.add(tm);
        tl.position.set(cm.position.x + ch * 0.22, cm.position.y - ch * 0.5 + 0.03, cm.position.z - 0.005); g.add(tl); roofCats.push({ m: cm, ey: null, tl, root, ph: 3.3 });
      }
      if (cp && it.hangY && (name === 'furn-shared_herbs' || (name === 'furn-witch_herb_bundles_ceiling' && b.x === 5) /* 森の奥の家（779-731）：天井の3束のうち、右の束だけ（3枚いっしょに落ちるとうるさい。まん中の束は入口から見ると主人公の頭にかくれた） */)) { // 干した薬草の落ち葉（2026-12-10 779-445）：梁につるした薬草の束から、ときどき乾いた葉が1枚、ひらひらゆれながら床へ落ちて、しばらくして消える
        const sh = it.standH ?? 1, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: treeLeafTex, color: 0x6e6a2c /* 乾いた薬草のくすんだ緑（明るい壁・床の前で見えるよう濃いめ） */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.renderOrder = 2; g.add(sp);
        herbLeaves.push({ sp, root, x0: (((b.x * 37 + it.y * 11) % 5) / 5 - 0.4) * (b.w || 1) * 0.6, y0: it.hangY - sh * 0.55, z0: -d + 0.3, ph: (b.x * 3.1 + it.y * 1.7) % 13 });
      }
      if (cp && it.hangY) hangSway(cp);
      if (cp && DAY && name === 'furn-shared_crates' && /^norn-room-ne-0[13]$/.test(map?.id || '') && b.x >= 8 && !g.userData.crateBird) { // 倉庫の木箱のすずめ（779-736）：昼、開いた戸から入ってきたすずめが1羽、右の木箱の山のてっぺんにとまり、ときどき羽をつくろい、向きを変える（屋根のすずめと同じ動き）
        g.userData.crateBird = true; const bh = CRATE_BIRD_H, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x8a5a34, transparent: true, depthWrite: false, alphaTest: 0.1 }));
        bm.position.set(cp.position.x + cp.userData.w * CRATE_BIRD_AT[0], cp.position.y + cp.geometry.parameters.height * CRATE_BIRD_AT[1] + bh * 0.38, cp.position.z + 0.05); bm.renderOrder = 2; g.add(bm); roofBirds.push({ m: bm, root, ph: 5, dir: -1 });
      }
      if (cp && !it.hangY) artFx(cp, name, it.standH ?? 1, it.liftY || 0, -d / 2 + (it.nudgeZ || 0), it.nudgeX || 0);
      if (cp && HEAT_HAZE[name] && !quietMotion()) heatHaze(cp.material, HEAT_HAZE[name]);
      if (cp && DAY && name === 'furn-herb_sort_table' && b.x >= 5) { // 薬草の仕分け台のちょう（779-740）：昼、開いた戸から入ってきた黄色いちょうが1匹、右の仕分け台の上をひらひら飛び、ときどき干した葉のかごにとまって羽を開け閉めする（花壇のキチョウと同じ動き）
        const H = cp.geometry.parameters.height, W = cp.userData.w, lg = new THREE.Group(); lg.position.set(W * SORT_BFLY_AT[0] - 0.08, H * SORT_BFLY_AT[1] - SORT_BFLY_H * 0.85, -0.2); cp.add(lg); /* 台の絵の子に（絵はあとで床の上へ持ち上げられる。779-739）。z：飛ぶ所の +0.25 を打ち消して、台の絵のすぐ前に */
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: butterflyTex, color: 0xf0b02c /* 花壇の 0xf6d860 では白い壁の前でうすく、見えにくかった */, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 2; lg.add(sp);
        cabbageWhites.push({ sp, root, h: SORT_BFLY_H, ph: 2, s: 0.5 });
      }
      if (cp && DAY && name === 'furn-ledger_desk' && !g.userData.deskLady) { // 帳面の机のてんとう虫（779-739）：昼、開けた窓から入ったてんとう虫が1匹、机の天板の手前のふちを、帳面と荷札の前をゆっくり歩いて行き来し、ときどき止まる（りんごのかごのてんとう虫と同じ動き）
        g.userData.deskLady = true; const H = cp.geometry.parameters.height, lg = new THREE.Group(), lh = 0.05; lg.position.set(0, -H / 2 + H * DESK_LADY_Y - lh * 0.8, 0.03); cp.add(lg); /* 机の絵の子に（絵の高さは、あとで床の上へ持ち上げられる） */
        const lm = new THREE.Mesh(new THREE.PlaneGeometry(LADY_S * DESK_LADY_K, LADY_S * DESK_LADY_K), new THREE.MeshBasicMaterial({ map: ladyTex, transparent: true, depthWrite: false, alphaTest: 0.1 })); lm.renderOrder = 2; lg.add(lm);
        ladybugs.push({ m: lm, root, w: cp.userData.w, h: lh, ph: 3 });
      }
      if (cp && name === 'furn-shared_wash_tub' && !/forge/.test(map?.id || '') && !quietMotion() && !it.hangY) { // 客室のたらいの水の輪（779-746）：だれかが部屋を歩くと、床がひびいて、たらいの水面に輪がひとつずつ広がって消える（止まると出ない）
        const H = cp.geometry.parameters.height, W = cp.userData.w, ms = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * TUB_RING_S[0], H * TUB_RING_S[1]), new THREE.MeshBasicMaterial({ map: tubRingTex, color: DAY ? 0xffffff : 0xb8c8e8, transparent: true, depthWrite: false, opacity: 0 })); m.position.set(W * (TUB_RING_AT[0] - 0.5), -H / 2 + H * TUB_RING_AT[1], 0.01); m.renderOrder = 2; m.visible = false; cp.add(m); return { m, t0: -99 }; });
        tubRings.push({ ms, root, cx: b.x + b.w / 2, cy: it.y + 0.5, last: -99, lx: NaN, lz: NaN, k: 0 });
      }
      if (cp && (name === 'furn-shared_bed' || name === 'furn-farm_tool_rack' || name === 'furn-fabric_shelf' || name === 'furn-carrot_basket')) hangSway(cp); // 床に立つ台（779-732）。artFx のあとに（先だと、絵の効果の作り直しにゆれが消された）
      else if (cp && name === 'furn-shared_key_rack') { const sh = it.standH ?? 1; artFx(cp, name, sh, it.hangY - sh / 2, -d + 0.08); } /* 位置は下（2423行あたり）で決まるので、同じ値を直接使う（779-374） */ // 壁の鍵かけ（2026-12-09 自動改善）：掛けた絵の上に、鍵のきらめき
      if (cp && name === 'furn-toys_chest' && !it.hangY) { // おもちゃ箱の車つきの木馬（2026-12-07 自動改善）：だれかがそばを通ると、箱から離れるほうへころがって、もどって、だんだん止まる
        // 絵（toys_chest.webp 512×330）は 343 の列がすき間。箱と木馬を別の板に分ける
        const sh = it.standH ?? 1, k = sh / 330, z = -d / 2 + (it.nudgeZ || 0), y = sh / 2 + (it.liftY || 0), x0 = it.nudgeX || 0, box2 = cutPlane('toys_chest', sh, { b: [0, 0, 343, 329], W: 512, H: 330 }), horse = cutPlane('toys_chest', sh, { b: [344, 0, 511, 329], W: 512, H: 330 });
        if (box2 && horse) { box2.position.set(x0 - 84 * k, y, z); horse.position.set(x0 + 172 * k, y, z + 0.01); box2.receiveShadow = horse.receiveShadow = true; g.add(box2, horse); rollers.push({ m: horse, root, x0: horse.position.x, cx: b.x + b.w / 2, cy: it.y + it.h / 2, t0: -99, near: false }); return g; }
      }
      if (cp && name === 'furn-knitting_basket' && !it.hangY && !it.liftY) { // 毛糸玉（2026-12-08 自動改善）：かごから糸を引いて床に1つ。だれかがそばを通ると、ころころ転がって、そこで止まる。次に通ると、かごのそばへ転がってもどる
        const free = (/** @type {number} */ x, /** @type {number} */ y) => map.collision?.[y]?.[x] === '.', side = (/** @type {number} */ y) => (free(b.x - 1, y) ? -1 : free(b.x + 1, y) ? 1 : 0);
        const s0 = side(it.y), s = s0 || (free(b.x, it.y + 1) ? side(it.y + 1) : 0), z = s0 ? -d / 2 + 0.22 : 0.15; // 横がふさがったかご（奥の壁ぎわ）は、1段手前の床に
        if (s) {
          const r = 0.12, ball = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({ map: shopMarkTex('assets/interiors/district/yarn_ball.webp'), alphaTest: 0.35, transparent: true, roughness: 0.9 })); ball.castShadow = true; ball.receiveShadow = true;
          const thread = new THREE.Mesh(threadGeo, new THREE.MeshStandardMaterial({ color: 0x9c5f66, roughness: 1, side: THREE.DoubleSide }));
          const from = [s * 0.2, -d / 2 + (it.nudgeZ || 0) + 0.03]; g.add(ball, thread);
          yarns.push({ ball, thread, root, r, from, z, a: s * 0.46, b: s * 1.05, at: 0, go: 0, t0: -99, cx: b.x + b.w / 2, cy: it.y + it.h + z, near: false });
        }
      }
      if (cp && name === 'furn-rocking_chair' && !it.hangY) { // ゆり椅子（2026-12-06 自動改善）：だれかがそばを通ると、前後にゆらゆらゆれて、だんだん止まる。足の下を支点に、手前・奥へかたむく
        const piv = new THREE.Group(); piv.position.set(0, it.liftY || 0, -d / 2 + (it.nudgeZ || 0)); cp.position.set(0, (it.standH ?? 1) / 2, 0); cp.receiveShadow = true; piv.add(cp); g.add(piv);
        rockers.push({ piv, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, amp: 0.05, t0: 0, near: false }); return g;
      }
      if (cp) { if (it.hangY) cp.position.set(0, it.hangY, -d + 0.08); else cp.position.set(it.nudgeX || 0, (it.standH ?? 1) / 2 + (it.liftY || 0), -d / 2 + (it.nudgeZ || 0)); /* liftY：卓の上に置く小物（2026-11-30 返し忘れた灯り）。nudgeZ：同じマスの家具より手前へ */ cp.receiveShadow = true; g.add(cp); return g; }
    }
    if (map.stage?.look === 'home') {
      const HK = { bed: ['bedHome', 1.15], 'home-cupboard': ['cupboard', 2.4], 'home-herbs': ['herbs', 0.75], 'home-chest': ['chest', 0.6], 'home-washtub': ['washTub', 0.8], 'home-pot': ['pot', 1.6] }[name] ?? (it.region === 'table' ? ['tableHome', 1.3] : null);
      const cp = HK && cutPlane(HK[0], HK[1]);
      if (cp) {
        if (name === 'home-herbs') { hangSway(cp); cp.position.set(0, 2.55, -d + 0.08); } // 奥の壁に、目の高さより上に吊るす
        else { cp.position.set(0, HK[1] / 2, -d / 2); artFx(cp, HK[0], HK[1]); railSway(cp, HK[0]); }
        if (name === 'home-chest' && !DAY) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mouseTex, color: 0xb0a49a, depthWrite: false, transparent: true, alphaTest: 0.2 })); sp.center.set(0.5, 0); sp.visible = false; g.add(sp); mice.push({ sp, root, xr: cp.geometry.parameters.width / 2 + 0.05, z0: -d / 2, ph: (it.x * 3.7 + it.y * 1.3) % 14 }); } // 夜、箱のかげから出てくるねずみ（2026-12-09 自動改善）
        cp.receiveShadow = true; g.add(cp); return g;
      }
    }
    if (name === 'stone-wall') { // 迷宮の石の壁（2026-11-25 作者「ダンジョンも迷宮っぽく入り組んだ形に」）：ダンジョンの壁の絵（無ければ石積み）を四方と上に。上の面は少し暗く
      const wa = (/** @type {number} */ rx, /** @type {number} */ ry) => artT('wall', Math.max(0.3, rx), Math.max(0.3, ry)) ?? tile(brickCanvas(64, [110, 112, 118]), rx, ry);
      const sx = M(wa(w / 2, h / 2)), sz = M(wa(d / 2, h / 2)), top = M(wa(w / 2, d / 2), { color: 0x8a8a8a });
      box([sz, sz, top, top, sx, sx], w, h, d, h / 2);
      return g;
    }
    if (name === 'stone-gate') { // 仕掛けの石の扉（2026-11-25 サニー「大きなイベントを作ってみて」。仮・コードの絵）：石の板に鉄の帯と、まんなかの丸い紋。開くと消える（view.openGates）
      const sa = (/** @type {number} */ rx, /** @type {number} */ ry) => artT('wall', Math.max(0.3, rx), Math.max(0.3, ry)) ?? tile(brickCanvas(81, [96, 98, 108]), rx, ry);
      const face = M(sa(w / 2, h / 2), { color: 0x9a96a4 }), iron = new THREE.MeshStandardMaterial({ color: 0x2c2c34, roughness: 0.5, metalness: 0.6 });
      box(face, w, h, d * 0.6, h / 2);
      for (const y of [0.35, h * 0.5, h - 0.35]) box(iron, w * 1.02, 0.14, d * 0.62, y);
      const seal = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, h) * 0.17, 0.05, 8, 24), new THREE.MeshStandardMaterial({ color: 0x6a5a3a, metalness: 0.7, roughness: 0.4, emissive: 0x2a1c08 }));
      seal.position.set(0, h * 0.62, -d / 2 + d * 0.31 + 0.02); g.add(seal); g.userData.seal = seal; // 紋：レバーを倒すごとに光る（view.gateProgress）
      return g;
    }
    if (name === 'lever') { // 壁ぎわの石の台と、古い木のレバー（仮・コードの絵）
      const st = M(tile(brickCanvas(83, [110, 112, 118]), 0.6, 0.6)), wood = M(tile(woodCanvas(), 0.3, 1), { color: WOOD_TINT });
      box(st, w * 0.6, 0.7, d * 0.5, 0.35);
      const handle = new THREE.Mesh(roundBox(0.1, 0.9, 0.1), wood); handle.position.set(0, 0.95, -d / 2); handle.rotation.z = -0.5; handle.castShadow = true; g.add(handle);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a3a44, metalness: 0.6, roughness: 0.4 })); knob.position.set(0.22, 1.36, -d / 2); g.add(knob);
      return g;
    }
    if (name === 'stone-pillar') {
      const pa = artT('pillar'); // 森の元絵 v01 dungeon_pillar（上下の飾りの石まで描いた柱）。四方に絵を張る
      if (pa) { // 絵の、柱の胴・上の飾り石・下の台を切り出して、それぞれ立体に張る（2026-11-23 作者「柱が変」：絵をそのまま箱の四方に張ったので、絵のまわりの透明な所が黒く、横から黒い板に見えた）
        const crop = (/** @type {number} */ u0, /** @type {number} */ u1, /** @type {number} */ v0, /** @type {number} */ v1) => { const t = artT('pillar'); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(u1 - u0, v1 - v0); t.offset.set(u0, v0); return M(t); };
        const shaft = crop(0.24, 0.755, 0.116, 0.858), capM = crop(0.1, 0.893, 0.858, 0.986), baseM = crop(0.135, 0.86, 0.015, 0.116);
        const sw = Math.min(w, d) * 0.5, ch = h * 0.13, bh = h * 0.105;
        box(shaft, sw, h - ch - bh, sw, bh + (h - ch - bh) / 2);
        box(capM, sw * 1.53, ch, sw * 1.53, h - ch / 2);
        box(baseM, sw * 1.4, bh, sw * 1.4, bh / 2);
        return g;
      }
      const side = (s) => M(tile(brickCanvas(60 + s, [118, 120, 126]), s === 0 ? d / 2.2 : w / 2.2, h / 2.2)), cap = M(tile(brickCanvas(70, [96, 98, 104]), 1, 1));
      box([side(0), side(0), cap, cap, side(1), side(1)], w * 0.82, h, d * 0.82, h / 2);
      for (const y of [0.18, h - 0.18]) box(cap, w, 0.36, d, y); // 柱の下と上の、張り出した飾りの石
      return g;
    }
    const wt = (rx, ry) => artT('wood', Math.max(0.3, rx), Math.max(0.3, ry)) ?? tile(woodCanvas(), rx, ry); // 家具の木（v02 wood_side）。1枚で約2マス
    const WT = { color: WOOD_TINT, roughness: WOOD_ROUGH };
    const woodM = M(wt(w / 2, h / 2), WT), woodD = M(wt(d / 2, h / 2), WT), woodTop = M(wt(w / 2, d / 2), WT);
    if (name === 'rug') { // 敷物（床に敷くだけ。通れる）
      const rugArt = cutT('rug', ...CUT.rug); // v02 rug（房のまわりは透明）
      const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial(rugArt ? { map: rugArt, roughness: 1, transparent: true, alphaTest: 0.3 } : { map: PIXROOM ? pixTex(rugCanvas(), 2) : texOf(rugCanvas()), roughness: 1 })); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.02, -d / 2); r.receiveShadow = true; g.add(r); return g;
    }
    if (name === 'barrels') { // 樽：たが（鉄の輪）の付いた木の樽を並べ、2つ以上なら上にもう1つ
      const bp = cutPlane('barrels', w >= 2 ? 2.1 : 1.4); paleGoods(bp); // v02 barrels（下に2つ・上に1つ）の切り抜き
      if (bp) { bp.position.set(0, bp.geometry.parameters.height / 2, -d / 2); bp.receiveShadow = true; g.add(bp); artFx(bp, 'barrels', bp.geometry.parameters.height); return g; }
      const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5, metalness: 0.6 }), bw = M(tile(woodCanvas(), 1, 1));
      const n = Math.max(1, Math.round(w)), r = Math.min(0.45, w / n / 2 - 0.02), bh = 1.05;
      const barrel = (x, y, z) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, bh, 14), bw); b.position.set(x, y + bh / 2, z); b.castShadow = true; b.receiveShadow = true; g.add(b);
        const mid = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bh * 0.5, 14), bw); mid.position.copy(b.position); g.add(mid);
        for (const dy of [-0.38, 0.38]) { const h2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.06, 14), iron); h2.position.set(x, y + bh / 2 + dy * bh, z); g.add(h2); }
      };
      for (let i = 0; i < n; i++) barrel(-w / 2 + (i + 0.5) * (w / n), 0, -d / 2);
      if (n >= 2) barrel(0, bh, -d / 2);
      return g;
    }
    if (name === 'pillar') { box([woodD, woodD, woodTop, woodTop, woodM, woodM], w * 0.7, h, d * 0.7, h / 2); return g; }
    // 家具は形で作る（2026-11-22 作者：「テーブルやばい」＝絵を貼った箱では木箱に見えた）。高さはキャラ（2.5マス）に合わせる
    const leg = (x, z, lh, s = 0.16) => box(woodD, s, lh, s, lh / 2, z).position.setX(x);
    /**
     * 曲線のある木の椅子（2026-11-23 作者「椅子は曲線を入れてほしい」）：角の丸い座面、少し外へ開いた丸い脚、上が弓なりの背板、
     * 背の柱の上に丸い玉、背板と下の横木のあいだに細い丸棒3本。sz：卓のどちら側か（背は卓から遠い側）
     */
    const chairParts = (/** @type {THREE.Group} */ ch, /** @type {number} */ sz) => {
      const add = (/** @type {THREE.BufferGeometry} */ geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; o.receiveShadow = true; ch.add(o); return o; };
      const seatS = new THREE.Shape(), sw = 0.25, sd = 0.23, cr = 0.09; // 座面：角の丸い四角
      seatS.moveTo(-sw + cr, -sd); seatS.lineTo(sw - cr, -sd); seatS.quadraticCurveTo(sw, -sd, sw, -sd + cr); seatS.lineTo(sw, sd - cr); seatS.quadraticCurveTo(sw, sd, sw - cr, sd);
      seatS.lineTo(-sw + cr, sd); seatS.quadraticCurveTo(-sw, sd, -sw, sd - cr); seatS.lineTo(-sw, -sd + cr); seatS.quadraticCurveTo(-sw, -sd, -sw + cr, -sd);
      const seat = new THREE.ExtrudeGeometry(seatS, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 8 });
      add(seat, woodTop, 0, 0.58, 0, -Math.PI / 2);
      const sticks = []; // 脚4本と背の柱2本は同じ色の木なので、1つの形にまとめて1回でかく（2026-12-10 重さ：銀鹿亭1階は椅子だけで約200回かいていた）
      for (const lx of [-0.19, 0.19]) for (const lz of [-0.17, 0.17]) sticks.push(new THREE.CylinderGeometry(0.035, 0.035, 0.58, 8).translate(lx, 0.29, lz)); // 脚（まっすぐ。2026-11-23 作者「いすってむずかしいな」→形を減らす）
      const bz = sz * 0.19;
      for (const lx of [-0.2, 0.2]) sticks.push(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8).translate(lx, 0.9, bz)); // 背の柱（玉はやめた）
      add(mergeGeos(sticks), woodD, 0, 0, 0);
      const backS = new THREE.Shape(); backS.moveTo(-0.22, 0); backS.lineTo(0.22, 0); backS.lineTo(0.22, 0.34); backS.quadraticCurveTo(0, 0.46, -0.22, 0.34); backS.lineTo(-0.22, 0); // 上が弓なりの、1枚の大きな背板（丸棒と横木はやめた）
      const back = new THREE.ExtrudeGeometry(backS, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 });
      add(back, woodM, 0, 0.86, bz - 0.0175);
    };
    if (name === 'chair') { chairParts(g, 1); mergeStill(g); return g; } // 1つだけの椅子（横向きに座る客の椅子。2026-11-24 作者「横向きいすをおいてやってみて」）
    if (it.region === 'table') { // 天板＋4本の脚＋まわりの丸椅子
      const th = 1.05, inset = 0.22;
      const topArt = artT('tabletop'); box([woodD, woodD, topArt ? M(topArt) : woodTop, woodTop, woodM, woodM], w, 0.14, d * 0.9, th);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(sx * (w / 2 - inset), -d / 2 + sz * (d * 0.45 - inset), th - 0.07);
      for (const [sx, sz] of [[-0.62, 1], [0, 1], [0.62, 1], [-0.62, -1], [0.62, -1]].slice(0, Math.max(2, Math.round(w)) + 1)) { // 背もたれのある木の椅子（2026-11-23 作者の内装の方針「背もたれのある木の椅子と卓」）。背は卓の反対側
        const ch = new THREE.Group(); ch.position.set(sx * w / 2, 0, -d / 2 + sz * (d * 0.45 + 0.38)); g.add(ch);
        chairParts(ch, sz);
      }
      mergeStill(g); // いすと卓の脚を、木の種類ごとに1回で描く（重さ 779-562）
      { // 卓の上：ろうそく（小さな灯り）と、ジョッキ・木の皿（2026-11-23 作者「銀鹿亭なんだかまだチープ」）
        const R = rnd(it.x * 7 + it.y * 13 + 1), y0 = th + 0.07;
        const cd = cutPlane('candle', 0.55); // v02 candle（真鍮の燭台とろうそく。火も描いてある）
        let fy = y0 + 0.38;
        if (cd) { cd.position.set(0, y0 + 0.275, -d / 2); g.add(cd); fy = y0 + 0.55 * 0.92; }
        else {
          const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xf0e4c8, emissive: 0x402a10, roughness: 0.8 })); wax.position.set(0, y0 + 0.15, -d / 2); g.add(wax);
          const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.5, roughness: 0.4 })); dish.position.set(0, y0 + 0.02, -d / 2); g.add(dish);
        }
        const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); flame.scale.set(cd ? 0.35 : 0.55, cd ? 0.45 : 0.7, 1); flame.position.set(0, fy, -d / 2 + 0.03); g.add(flame);
        { const bb = (it.x + it.y) % 2 === 0 ? cutPlane('bread', 0.34) : null; if (bb) { bb.position.set(-w / 2 + 0.5, y0 + 0.17, -d / 2 + 0.12); g.add(bb); } } // v03 パン籠（卓1つおき）
        if (!DAY && map.id === 'silver-deer-1f' && (it.x + it.y) % 2) { // 卓のサイコロ（779-662）：夜の銀鹿亭の食堂、パン籠のない卓に、サイコロ2つ。ときどき客が振って、ころころ転がって止まる
          diceTex ||= [1, 2, 3, 4, 5, 6].map((n) => texOf(canvas(64, 64, (c) => {
            c.fillStyle = '#f4ecd8'; c.strokeStyle = '#6a5440'; c.lineWidth = 4; c.beginPath(); c.roundRect(4, 4, 56, 56, 12); c.fill(); c.stroke();
            const P = { 1: [[32, 32]], 2: [[20, 20], [44, 44]], 3: [[18, 18], [32, 32], [46, 46]], 4: [[20, 20], [44, 20], [20, 44], [44, 44]], 5: [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]], 6: [[20, 17], [44, 17], [20, 32], [44, 32], [20, 47], [44, 47]] }[n] || [];
            c.fillStyle = n === 1 ? '#a8282a' : '#2a2026'; for (const [x, y] of P) { c.beginPath(); c.arc(x, y, n === 1 ? 8 : 5.5, 0, Math.PI * 2); c.fill(); }
          })));
          const list = [0, 1].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: diceTex[(it.x + i * 3) % 6], fog: false, depthWrite: false, transparent: true })); sp.scale.set(0.2, 0.2, 1); g.add(sp); return { sp, x0: w / 2 - 0.55 - i * 0.26, z0: -d / 2 + 0.18 + i * 0.1 }; });
          for (const q of list) q.sp.position.set(q.x0, y0 + 0.1, q.z0);
          diceSets.push({ root, list, y0, ph: (it.x * 3.7 + it.y * 1.3) % 9, n: it.x });
        }
        const L = new THREE.PointLight(0xffbc66, 8, 3.4, 1.6); L.position.set(0, y0 + 0.5, -d / 2); g.add(L); lights.push({ L, base: 7, ph: it.x + it.y, z: it.y + it.h, glow: flame, fire: true, fl: cd ? addFlame(cd, 0.45, 0.005 * cd.userData.w, 0.36 * 0.55, root, true) : null });
        const mugM = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 }), plateM = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.85 });
        const n = Math.max(2, Math.round(w));
        for (let k = 0; k < n; k++) {
          const x = (k / Math.max(1, n - 1) - 0.5) * (w - 0.7), z = -d / 2 + (k % 2 ? 0.25 : -0.25) * d;
          if (R() < 0.6) { const pot = R() < 0.5, mc = pot ? cutPlane('pottery', 0.22, { b: POT_CUPS[(R() * 2) | 0], W: 1024, H: 256 }) : cutPlane('mugs', 0.3, { b: MUGS[(R() * MUGS.length) | 0], W: 1024, H: 256 }); /* ジョッキと、v03 の陶器の杯を交ぜる */ if (mc) { mc.position.set(x, y0 + (pot ? 0.11 : 0.15), z); g.add(mc); if (pot) { const p0 = new THREE.Vector3(x, y0 + 0.21, z + 0.02); for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: CUP_STEAM_COLOR, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.renderOrder = 1; g.add(sp); steams.push({ sp, root, p0, ph: i / 3 + k * 0.37 + it.x * 0.13, s: CUP_STEAM }); } } /* 陶器の杯（お茶）から湯気（2026-12-09 自動改善）。ジョッキからは出さない */ }
            if (!mc) { const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.22, 8), mugM); mug.position.set(x, y0 + 0.11, z); mug.castShadow = true; g.add(mug); }
            else if (pot) { const top = new THREE.Vector3(x, y0 + 0.2, z + 0.02); for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: CUP_STEAM_COLOR, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); g.add(sp); steams.push({ sp, root, p0: top.clone(), ph: i / 3 + x * 0.37, s: CUP_STEAM }); } } /* 陶器の杯からお茶の湯気（2026-12-07 自動改善）：小さく細く上がって消える */ }
          else { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.04, 12), plateM); pl.position.set(x, y0 + 0.02, z); g.add(pl); }
        }
      }
      return g;
    }
    if (name === 'stairs-up') { // 上り階段：手前から奥へ段が上がり、奥の壁の上へ消える
      const N = 7, sw = w * 1.15;
      for (let i = 0; i < N; i++) box([woodD, woodD, woodTop, woodTop, woodM, woodM], sw, (i + 1) * h / N, d / N, (i + 1) * h / N / 2, -d * (i + 0.5) / N);
      for (const sx of [-1, 1]) { const r = box(woodD, 0.08, 0.08, Math.hypot(d, h), h / 2 + 0.9, -d / 2); r.position.x = sx * sw / 2; r.rotation.x = Math.atan2(h, d); } // 手すり
      return g;
    }
    if (name === 'stairs-down') { // 下り階段：床に開いた暗い口と、まわりの手すり
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.1, d), new THREE.MeshBasicMaterial({ color: 0x0a0806 })); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.012, -d / 2); g.add(hole);
      for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(roundBox(w * 1.05, 0.05, d / 4), woodTop); s.position.set(0, -0.15 - i * 0.25, -d * (0.2 + i * 0.25)); g.add(s); } // 口の中に見える段
      for (const sx of [-1, 1]) box(woodD, 0.1, 0.9, d, 0.45).position.setX(sx * w * 0.58);
      return g;
    }
    if (name === 'bed') { // 寝台：木の枠・敷き布団・掛け布・枕・頭の板
      const cloth = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
      box([woodD, woodD, woodTop, woodTop, woodM, woodM], w, 0.45, d, 0.225);
      const lin = (rx, ry) => { const t = artT('linen', rx, ry); return t ? M(t) : null; }; // v02 linen（生成りの麻布）
      box(lin((w - 0.12) / 2, (d - 0.12) / 2) ?? cloth(0xe8dcc0), w - 0.12, 0.2, d - 0.12, 0.55);
      const blanketArt = artT('blanket'); box(blanketArt ? M(blanketArt) : cloth(0x5a3a6a), w - 0.06, 0.22, d * 0.62, 0.58, -d * 0.31 - 0.02);
      box(lin(w * 0.3, 0.25) ?? cloth(0xf2ead6), w * 0.6, 0.16, 0.45, 0.72, -d + 0.4);
      box([woodD, woodD, woodTop, woodTop, woodM, woodM], w, 1.1, 0.12, 0.55, -d + 0.06);
      return g;
    }
    if (it.region === 'counter') { // 受付の台：腰の高さの台と、少し張り出した天板
      const ch = 1.25;
      const frontArt = artT('counter'); box([woodD, woodD, woodTop, woodTop, frontArt ? M(frontArt) : woodM, woodM], w, ch - 0.12, d * 0.8, (ch - 0.12) / 2);
      box([woodD, woodD, woodTop, woodTop, woodM, woodM], w + 0.2, 0.12, d * 0.8 + 0.25, ch - 0.06);
      { // 台の奥の酒の棚：棚板に色ちがいの瓶。台の上にジョッキ（2026-11-23 作者「銀鹿亭なんだかまだチープ」）
        const R = rnd(91), zb = -d - 0.05, sh = 2.4, bottleC = [0x2a5a3a, 0x5a2a1a, 0x3a3a6a, 0x7a6a2a, 0x1a3a2a];
        box([woodD, woodD, woodTop, woodTop, woodM, woodM], w, sh, 0.12, sh / 2, zb);
        for (const y of [1.45, 1.95]) {
          box(woodTop, w, 0.06, 0.4, y, zb + 0.22);
          const bpw = cutPlane('bottles', 0.42)?.userData.w; // v02 bottles（瓶7本と壺）の切り抜きを、棚の幅に並べる
          if (bpw) { for (let x = -w / 2 + 0.1 + bpw / 2, k = 0; x + bpw / 2 < w / 2 + 0.05; x += bpw + 0.08, k++) { const bp = /** @type {any} */ (cutPlane('bottles', 0.42, { flip: (k + (y > 1.6 ? 1 : 0)) % 2 === 1 })); bp.position.set(x, y + 0.03 + 0.21, zb + 0.22); g.add(bp); artFx(bp, (k + (y > 1.6 ? 1 : 0)) % 2 === 1 ? 'bottlesF' : 'bottles', 0.42, y + 0.03, zb + 0.22, x); } continue; }
          for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.2 + R() * 0.25) {
            if (R() < 0.15) continue;
            const bm = new THREE.MeshStandardMaterial({ color: bottleC[(R() * bottleC.length) | 0], roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
            const bh = 0.28 + R() * 0.12, b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, bh, 8), bm); b.position.set(x, y + 0.03 + bh / 2, zb + 0.22); g.add(b);
            const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.12, 6), bm); nk.position.set(x, y + 0.03 + bh + 0.06, zb + 0.22); g.add(nk);
          }
        }
        if (NAP_MAPS.test(map.id || '') && !napCats.some((q) => q.root === root)) { // 受付の台の左はしで丸くなって眠る宿の猫（2026-12-07 自動改善）。はじめは暖炉の前に置いたが、卓・仲間・2階の床のかげで見えず、台の右はしは店の人のかげだった
          const mk = (/** @type {any} */ t) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: NAP_TINT, depthWrite: false, transparent: true, alphaTest: 0.1 })); sp.center.set(0.5, 0); return sp; };
          const lx = -w / 2 + 0.5, ly = ch, lz = -d / 2 + 0.05, body = mk(napCatTex[0]);
          body.position.set(lx, ly, lz); body.scale.set(NAP_W, NAP_W * 28 / 48, 1); g.add(body);
          const zs = [0, 1, 2].map(() => { const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: napZTex, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0 })); g.add(z); return z; });
          napCats.push({ g, body, zs, root, lx, ly, lz, awake: 0 });
        }
        { const gb = cutPlane('guestBook', 0.36); if (gb) { gb.position.set(w * 0.08, ch + 0.18, -d / 2 + 0.2); g.add(gb); } } // v03 宿帳（受付の台の上）
        { const kr = cutPlane('keyRack', 0.62); if (kr) { kr.position.set(w / 2 - 0.7, sh + 0.42, zb + 0.08); g.add(kr); artFx(kr, 'keyRack', 0.62, sh + 0.42 - 0.31, zb + 0.08, w / 2 - 0.7); /* 鍵のきらめき（779-374） */ } } // v03 鍵掛け（受付の奥の壁、酒の棚の上）
        const mugM = new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.6, metalness: 0.2 });
        [-w * 0.3, -w * 0.1, w * 0.25].forEach((x, k) => { const mc = cutPlane('mugs', 0.3, { b: MUGS[k], W: 1024, H: 256 }); if (mc) { mc.position.set(x, ch + 0.15, -d / 2 + 0.1); g.add(mc); return; } const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.22, 8), mugM); mug.position.set(x, ch + 0.11, -d / 2 + 0.1); g.add(mug); });
      }
      return g;
    }
    if (it.region === 'hearth') { // 暖炉：石の囲いと、暗い口の中の火
      // 石の大きさは、どの面でも同じに（面ごとに、面の大きさに合わせてくり返す。2026-11-23 作者「レンガ引き延ばされてる縮んでるのもある？」：1つの絵を大きさのちがう面に同じくり返しで貼っていた）。石は壁と同じ 4マスで絵1枚
      const sf = (rx, ry) => { const m = M(artT('brick', rx / 1.5, ry / 1.9) ?? tile(brickCanvas(80, [140, 120, 104]), rx / 2, ry / 2)); if (map.stage?.look === 'home') m.color.set(DAY ? 0x8cc8ee : 0xa8e6ff); return m; }; /* 家は部屋全体の光が宿より強く、赤いレンガだけ蛍光のように浮いたので、赤みをおさえて町の屋根のような落ち着いた赤に（2026-12-11 自動改善。ただ暗くすると、かえって赤がきつくなる） */ /* レンガの絵1枚＝横1.5・縦1.9マス（2026-11-23 作者「暖炉の壁は赤でよかった」） */
      const sms = (bw, bh, bd) => [sf(bd, bh), sf(bd, bh), sf(bw, bd), sf(bw, bd), sf(bw, bh), sf(bw, bh)], hh = 2.6;
      box(sms(w, hh, d * 0.7), w, hh, d * 0.7, hh / 2);
      box(sms(w + 0.3, 0.2, d * 0.7 + 0.25), w + 0.3, 0.2, d * 0.7 + 0.25, hh * 0.62);                 // 炉棚
      { const top = nook ? nook.HT : 5.5, y0 = hh * 0.62 + 0.1; const fw = map.stage?.flue ?? w * 0.62, fx = map.stage?.flue ? (w * 0.72 - fw) / 2 * (it.x + w / 2 < map.width / 2 ? -1 : 1) : 0; /* flue：煙突を細くして外側へ寄せる（銀鹿亭：客室の扉が煙突の後ろにかくれていた） */ if (top > y0 + 0.2) box(sms(fw, top - y0, d * 0.55), fw, top - y0, d * 0.55, y0 + (top - y0) / 2, -d * 0.35).position.x = fx; } // 煙突：炉棚から天井まで（2026-11-22 作者「暖炉は天井まで伸ばして」）
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, hh * 0.46), new THREE.MeshBasicMaterial({ map: texOf(fireboxCanvas()), transparent: true, alphaTest: 0.3 })); mouth.position.set(0, hh * 0.23, 0.01); g.add(mouth); // 炉の中（2026-11-23 作者「暖炉黒い部分はどうしようか違和感がある」：まっ黒の四角をやめ、上がアーチの、すすけたレンガの奥が火で照らされる絵に）
      const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 })); fire.scale.set(1.4, 1.1, 1); fire.position.set(0, 0.35, 0.15); g.add(fire);
      { const mt = hh * 0.62 + 0.1, ex = w * 0.34, mz = -d / 2 + d * 0.35 + 0.07; const cup = cutPlane('pottery', 0.32, { b: POT_CUPS[0], W: 1024, H: 256 }) ?? cutPlane('mugs', 0.38, { b: MUGS[0], W: 1024, H: 256 }); if (cup) { cup.position.set(-ex, mt + cup.geometry.parameters.height / 2, mz); g.add(cup); } const cd = cutPlane('candle', 0.62); if (cd) { cd.position.set(ex, mt + 0.31, mz); g.add(cd); if (!DAY) { const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); cg.scale.set(0.45, 0.45, 1); cg.position.set(ex, mt + 0.62 * 0.92, mz + 0.03); g.add(cg); } } } /* 779-379：ふつうの画角で小さすぎたので大きく、夜はろうそくの火ににじみの光 */ // 炉棚の上の小物（2026-12-09 自動改善）：レンガの前に少し出た縁の上の左右に、杯（民家は木のジョッキ）とろうそく
      { const lb = cutPlane('logBasket', 0.85); if (lb) { lb.position.set(-w / 2 - 0.45, 0.425, -0.3); g.add(lb); /* まきかごのねずみ（779-641）：外のまきの山と同じく、ときどきかごの右はしから顔を出して、においをかぎ、引っこむ。人が近いと出ない */ const mh = 0.34, ex = -w / 2 - 0.45 + (lb.userData.w ?? 0.8) / 2, mm = new THREE.Mesh(new THREE.PlaneGeometry(mh * 64 / 36, mh), new THREE.MeshBasicMaterial({ map: mouseTexR, color: 0xe0d0c0, transparent: true, depthWrite: false, alphaTest: 0.1 })); mm.visible = false; g.add(mm); pileMice.push({ m: mm, root, x0: ex - mh * 0.45, x1: ex + mh * 0.35, y: mh * 0.5 + 0.01, ph: (it.x * 2.3) % 18 }); } } // v03 薪籠（暖炉の左脇）
      if (map.stage?.look === 'home') { const pt = cutPlane('pot', 1.1); if (pt) { pt.position.set(0, 0.85, 0.06); g.add(pt); const top = new THREE.Vector3(0.12, 0.62, 0.12); for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xffffff /* 暗い暖炉の口の前なので白（灰色はうすくて見えにくかった。779-370） */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); g.add(sp); steams.push({ sp, root, p0: top.clone(), ph: i / 4 + w * 0.21 }); } /* 鍋のふたのすきま（絵の右、上から73%）から湯気（2026-12-09 自動改善：店の吊り鍋は湯気が出るのに、民家の暖炉の鍋は出ていなかった） */ } } // 民家の暖炉には、鎖で吊った鍋（内装_民家_v01 hearth_pot）
      // 揺れる炎（6コマを順に）と、舞い上がる火の粉
      // 炎（2026-11-23 美術・演出室 v02 hearth_flame：水彩の8コマ。1コマ 256×320、根もと (128,312)）と薪と熾火（hearth_logs、足もと (256,184)）。無ければコードの6コマ
      const flameArt = ART2?.flame, logsArt = ART2?.logs, nF = flameArt ? 8 : FIRE_FRAMES;
      let ft, flame;
      if (flameArt) {
        ft = shareArt(flameArt); ft.wrapS = ft.wrapT = THREE.ClampToEdgeWrapping; ft.repeat.set(1 / 8, 1);
        const fhH = hh * 0.42, fwW = fhH * 256 / 320, rootY = 0.17; // 根もと（絵の下から 8/320）を薪の上に
        flame = new THREE.Mesh(new THREE.PlaneGeometry(fwW, fhH), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        flame.position.set(0, rootY - fhH * 8 / 320 + fhH / 2, 0.03); g.add(flame);
      } else {
        ft = texOf(flameCanvas()); ft.repeat.set(1 / FIRE_FRAMES, 1);
        flame = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.5, hh * 0.36), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        flame.position.set(0, hh * 0.18, 0.03); g.add(flame);
      }
      if (logsArt) { // 薪と熾火：炎の手前に。足もとを炉の床に
        const lt = shareArt(logsArt); const lw = w * 0.5, lh = lw * 192 / 512;
        const logs = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshStandardMaterial({ map: lt, transparent: true, alphaTest: 0.3, roughness: 0.9, emissive: 0xff7a30, emissiveMap: lt, emissiveIntensity: 0.5 }));
        logs.position.set(0, lh / 2 - lh * (192 - 184) / 192 + 0.01, 0.05); g.add(logs);
      }
      const embers = []; for (let k = 0; k < 10; k++) { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); e.scale.set(0.09, 0.09, 1); g.add(e); embers.push({ s: e, ph: k / 10, dx: (k % 5 - 2) * 0.12 }); }
      const pops = Array.from({ length: 8 }, () => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, depthWrite: false, transparent: true, opacity: 0 })); e.visible = false; e.renderOrder = 1; g.add(e); return { s: e, vx: 0, vy: 0, vz: 0 }; }); // 薪がはぜる火の粉（updateHearths）
      fires.push({ tex: ft, frames: nF, embers, y0: hh * 0.12, y1: hh * 0.62, w: w * 0.4, pops, fire, cx: it.x + it.w / 2, cy: it.y + it.h, popT: -99, near: false });
      const L = new THREE.PointLight(0xff8a3a, 20, 7, 1.6); L.position.set(0, 0.6, 0.6); g.add(L); lights.push({ L, base: 20, ph: 5, z: it.y + it.h, glow: fire, fire: true });
      return g;
    }
    if (rc) { // タイル画像の家具：手前の面に絵（にじませない）、上・横・奥は木。絵の透明な部分は木で埋める
      const front = M(art, { transparent: true, alphaTest: 0.35 });
      box([woodD, woodD, woodTop, woodTop, front, woodM], w, h, d, h / 2);
      return g;
    }
    // そのほか（仮の板の絵）：手前と奥に絵、横と上は紙のふちの色
    const edge = new THREE.MeshStandardMaterial({ color: 0xd8c8a2, roughness: 1 }), face = M(art, { transparent: true, alphaTest: 0.35 });
    box([edge, edge, edge, edge, face, face], w, h, Math.min(d, 0.6), h / 2, -Math.min(d, 0.6) / 2);
    return g;
  }

  /**
   * 高さのある床（2026-11-22 作者「階段をしっかり階段に。上は吹き抜けにして、2階の壁にドアがあって部屋に入れるように」）
   * - いちばん高いマス：2階の通路（床板の厚い板）。下の段とのさかいに手すり、ところどころに1階の床までの柱
   * - それより低いマス：階段。1マスを前後2段に分け、奥が高い。低い側に手すり
   * - 奥の壁（y=0）の出入口：通路の高さに扉
   */
  function buildLevels(W, H) {
    let top = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) top = Math.max(top, heightOf(map, x, y));
    const woodTop = texOf(planksCanvas()); woodTop.wrapS = woodTop.wrapT = THREE.RepeatWrapping;
    const woodSide = artT('wood', 1, 1) ?? texOf(woodCanvas()); woodSide.wrapS = woodSide.wrapT = THREE.RepeatWrapping;
    const plank = new THREE.MeshStandardMaterial({ map: woodTop, roughness: WOOD_ROUGH, color: WOOD_TINT }), side = new THREE.MeshStandardMaterial({ map: woodSide, roughness: WOOD_ROUGH, color: WOOD_TINT });
    if (map.stage?.look === 'home') for (const m of [plank, side]) paleWood(m, 0.35, '2.15, 1.45, 1.0', 0.03); // 小さな宿の階段と手すり（2026-12-07）：赤黒い木を、床に合う茶色に
    const mats = [side, side, plank, side, side, side];
    // 2階の通路の床は、1階と同じ元絵の床（v01 floor。1枚で4マス）を、マスの位置に合わせて切り出して張る（2026-11-23 作者「2階のこの辺何とかしたい」：コードの暗い板だった）
    /** @type {Map<string, any>} */ const floorMats = new Map();
    const floorAt = (/** @type {number} */ x, /** @type {number} */ y) => {
      const k = ((x % 4) + 4) % 4 + ',' + (((y % 4) + 4) % 4); let m = floorMats.get(k);
      if (!m) { const t = artT('floor', 0.25, 0.25); if (!t) return mats; t.offset.set((((x % 4) + 4) % 4) / 4, 1 - ((((y % 4) + 4) % 4) + 1) / 4); m = [side, side, new THREE.MeshStandardMaterial({ map: t, roughness: WOOD_ROUGH, color: WOOD_TINT }), side, side, side]; honeyWood(m[2], 'floor'); floorMats.set(k, m); }
      return m;
    };
    // 2階の床・段は1マスずつの箱を並べてつなぐので、角を丸くしない（丸くするとつなぎ目にすき間が見えた。2026-11-23 作者「つなぐところは丸くしないように」）
    const box = (w, h, d, x, y, z, m = mats) => { const b = new THREE.Mesh(roundBox(w, h, d, 0), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; root.add(b); return b; };
    const q = mapQuery(map, { kinds: { floor: { passable: true }, door: { passable: true }, wall: {}, counter: {}, water: {}, bridge: { passable: true } } });
    const walk = (x, y) => q.passable(x, y);
    /** 手すり・階段の手すり・1階までの柱（どれも side の木で動かない）は、1つの形にまとめて1回でかく（2026-12-10 重さ：銀鹿亭1階で、この箱だけで百回以上かいていた） @type {THREE.BufferGeometry[]} */ const sideGeos = [];
    const sbox = (/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, rx = 0, ry = 0) => { sideGeos.push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z)); };
    const rail = (x0, z0, x1, z1, y) => { // 手すり：柱2本と上の横木
      for (const [x, z] of [[x0, z0], [x1, z1]]) sbox(0.1, 0.95, 0.1, x, y + 0.475, z);
      const len = Math.hypot(x1 - x0, z1 - z0); sbox(len + 0.1, 0.08, 0.08, (x0 + x1) / 2, y + 0.95, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0));
    };
    const slope = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ Y) => { // 階段の手すり：段ごとに切れず、ななめに1本でつながる（2026-12-07 自動改善）
      for (const [dz, top] of [[0.25, Y], [0.75, Y - HU / 2]]) sbox(0.07, 0.95, 0.07, x, top + 0.475, y + dz);
      sbox(0.09, 0.08, Math.hypot(1, HU) + 0.04, x, Y - HU / 4 + 0.95, y + 0.5, Math.atan(HU));
    };
    /* 2階の通路の床板（2026-12-11 重さの点検20回め）：1マスずつの箱（床の絵の切り出しが16通り）だと、銀鹿亭1階で70個・影もふくめて140回かいていた。
       横の面は手すりと同じ side の木にまとめ、上の面は床の絵の1枚の中の、そのマスの場所を UV で指す薄い板にして、全部で1つにまとめる（見た目は前と同じ） */
    const floorTex = artT('floor', 1, 1), topGeos = /** @type {THREE.BufferGeometry[]} */ ([]);
    const walkTile = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ Y) => {
      if (!floorTex) { box(1, 0.28, 1, x + 0.5, Y - 0.14, y + 0.5, floorAt(x, y)); return; }
      sbox(1, 0.28, 1, x + 0.5, Y - 0.14, y + 0.5);
      const tg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(x + 0.5, Y + 0.002, y + 0.5), uv = tg.getAttribute('uv'), ox = (((x % 4) + 4) % 4) / 4, oy = 1 - ((((y % 4) + 4) % 4) + 1) / 4;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ox + uv.getX(i) / 4, oy + uv.getY(i) / 4);
      topGeos.push(tg);
    };
    /* 階段の段（2026-12-11 重さ）：面ごとの材料の箱は1個で6回かかれる。横の面は side の木へ、上の面は板目の薄い板（plank）へ入れて、それぞれ1つにまとめる */
    const plankGeos = /** @type {THREE.BufferGeometry[]} */ ([]);
    const stepBox = (/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => { sbox(w, h, d, x, y, z); plankGeos.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y + h / 2 + 0.002, z)); };
    /** @type {Set<string>} */ const edgeFill = new Set();
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
      const h = heightOf(map, x, y); if (h <= 0 || !walk(x, y)) continue;
      const Y = h * HU, cx = x + 0.5, cz = y + 0.5;
      if (h === top) { // 2階の通路
        walkTile(x, y, Y);
        // 外まわりの壁のマス（奥・左・右のはし、角も）まで床をのばす（扉の下にすき間を作らない。作者「扉が地面から少し離れている」）。
        // 前は奥と左だけで、左奥の角と右の壁ぞいに穴があいていた（2026-11-23 作者「2階の隅っこ穴アイテル」）
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (dx && dy && !(ny === 0 && (nx === 0 || nx === W - 1))) continue; // ななめは部屋の角だけ（2026-12-07：廊下のはしの先に、床板が1枚はみ出して浮いて見えた）
          if ((dx || dy) && (nx === 0 || nx === W - 1 || ny === 0) && nx >= 0 && nx < W && ny >= 0 && !(ny >= 1 && heightOf(map, nx, ny) > 0 && walk(nx, ny)) && !edgeFill.has(k)) { edgeFill.add(k); walkTile(nx, ny, Y); }
        }
        // 部屋側（低い床がある側）に手すりと、ところどころ1階までの柱。回廊が曲がっても四方を見る（2026-11-22 左の壁ぞいにものばした）
        const open = (dx, dy) => { const nx = x + dx, ny = y + dy; return heightOf(map, nx, ny) < h - 1 && (q.kindAt(nx, ny) !== 'wall' || (map.stage?.look === 'home' && nx > 0 && nx < W - 1 && ny > 0 && ny < H - 1)) && q.kindAt(nx, ny) !== null; }; // 小さな宿：廊下の下は入れないマス（wall）なので、部屋の内側なら手すりを付ける（2026-12-07：手すりが右のはしにしか無かった）
        if (open(0, 1)) { rail(x, y + 1, x + 1, y + 1, Y); if (x % 3 === 1) sbox(0.22, Y, 0.22, cx, Y / 2, y + 0.9); }
        if (open(1, 0)) { rail(x + 1, y, x + 1, y + 1, Y); if (y % 3 === 0) sbox(0.22, Y, 0.22, x + 0.9, Y / 2, cz); }
        if (open(-1, 0)) { rail(x, y, x, y + 1, Y); if (y % 3 === 0) sbox(0.22, Y, 0.22, x + 0.1, Y / 2, cz); }
      } else { // 階段：奥（yが小さい側）が高い。1マスを2段に
        stepBox(1, Y, 0.5, cx, Y / 2, y + 0.25); stepBox(1, Math.max(0.05, Y - HU / 2), 0.5, cx, Math.max(0.05, Y - HU / 2) / 2, y + 0.75);
        if (x === 1) slope(x + 1, y, Y); // 左の壁ぞいの階段（小さな宿）：手すりは部屋の側（右）に（2026-12-07：壁の側に付いていた）
        else if (heightOf(map, x - 1, y) < h - 1 || !walk(x - 1, y)) slope(x, y, Y); // 低い側（左）の手すり
      }
    }
    if (sideGeos.length) { const b = new THREE.Mesh(mergeGeos(sideGeos), side); b.castShadow = true; b.receiveShadow = true; root.add(b); }
    if (plankGeos.length) { const b = new THREE.Mesh(mergeGeos(plankGeos), plank); b.receiveShadow = true; root.add(b); } // 段の上の面
    if (topGeos.length && floorTex) { const fm = new THREE.MeshStandardMaterial({ map: floorTex, roughness: WOOD_ROUGH, color: WOOD_TINT }); honeyWood(fm, 'floor'); const b = new THREE.Mesh(mergeGeos(topGeos), fm); b.receiveShadow = true; root.add(b); } // 床板の上の面（影は横の面の箱が落とす）
    // 奥の壁の出入口に扉（通路の高さ）
    const doorArt = artT('door'), doorM = doorArt ? new THREE.MeshStandardMaterial({ map: doorArt, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.8 }), frameM2 = new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.8 }), knob = new THREE.MeshStandardMaterial({ color: 0x9a8a5a, roughness: 0.4, metalness: 0.6 });
    const darkM = new THREE.MeshBasicMaterial({ color: 0x0c0705 });
    // 扉の裏（2026-11-23 作者「開いた向こうの扉は左右反対にしないとね」）：裏から見ると、ちょうつがいと取っ手は表と左右が逆になる。裏の面には左右を返した絵を張る
    const doorBackArt = doorArt ? (() => { const t = shareArt(doorArt); t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; })() : null;
    const doorBackM = doorBackArt ? new THREE.MeshStandardMaterial({ map: doorBackArt, roughness: 0.8 }) : doorM, edgeM = frameM2;
    if (map.stage?.look === 'home') { // 家と店の扉（2026-12-07 自動改善）：銀鹿亭の濃い赤茶の扉と黒い枠が、淡い部屋で浮いて見えた。扉の絵の色を淡く落ち着かせ、枠は窓枠と同じ木に。絵のファイルは変えない
      for (const m of new Set([doorM, doorBackM])) paleWood(m, 0.22);
      const t = artT('winWood', 0.25, 0.6); if (t) frameM2.map = t; frameM2.color.set(t ? 0x8a7c6c : 0x6a6054);
    }
    const backWallDoor = [edgeM, edgeM, edgeM, edgeM, doorM, doorBackM], leftWallDoor = [doorM, doorBackM, edgeM, edgeM, edgeM, edgeM]; // 面の順：+x, -x, +y, -y, +z, -z
    // 扉の上の小さな札（2026-11-29：2階の部屋の扉。exit.sign の字を、木の札に墨で）。札は部屋の側を向けて、枠の上に
    const plaque = (/** @type {string} */ text, x, y, z, ry) => {
      const t = texOf(canvas(160, 64, (g, w, h) => { g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a26e'; g.fillRect(5, 5, w - 10, h - 10); g.strokeStyle = 'rgba(60,36,16,.6)'; g.lineWidth = 2; g.strokeRect(9, 9, w - 18, h - 18);
        g.fillStyle = '#2a1a0c'; g.font = '700 34px "Shippori Mincho B1", "Yu Mincho", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }));
      t.magFilter = THREE.LinearFilter; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
      m.position.set(x, y, z); m.rotation.y = ry; root.add(m);
    };
    // 店の戸の鈴（779-750）：店（名前に「店」「屋」「食堂」）の壁の戸の上に、金具から下げた小さな真鍮の鈴。だれかが戸に近づくと、鈴がちりんと左右にゆれて、だんだん止まる（音は足さない）。動きをへらす設定ではゆれない
    const shopBell = /店|屋|食堂/.test(map.title || '') && !quietMotion() ? (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ ry, /** @type {any} */ e) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.6, metalness: 0.4 })); arm.position.set(0, 0, 0.13); g.add(arm); // 壁から出た黒い金具
      const sw = new THREE.Group(); sw.position.set(0, -0.01, 0.26); g.add(sw); const bl = new THREE.Mesh(new THREE.PlaneGeometry(BELL_S, BELL_S * 1.25), new THREE.MeshStandardMaterial({ map: bellTex, transparent: true, alphaTest: 0.1, roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide })); bl.position.set(0, -BELL_S * 0.62, 0); sw.add(bl);
      shopBells.push({ sw, root, x: e.x + 0.5, z: e.y + 0.5, t0: -99, near: false });
    } : null;
    for (const e of map.exits || []) {
      if (e.sign) { const Y = heightOf(map, e.x, e.y) * HU + 2.42; if (e.y === 0) plaque(e.sign, e.x + 0.5, Y, 0.2, 0); else if (e.x === 0) plaque(e.sign, 0.2, Y, e.y + 0.5, Math.PI / 2); else if (e.x === map.width - 1) plaque(e.sign, map.width - 0.2, Y, e.y + 0.5, -Math.PI / 2); }
      if (e.y === 0) { // 奥の壁の扉
        const Y = heightOf(map, e.x, 0) * HU, cx = e.x + 0.5;
        // 扉は左のちょうつがいで、部屋の側（手前）へ開く（2026-11-23 作者「銀鹿亭の中の扉も」）。戸口の奥は暗く
        box(1.0, 2.1, 0.02, cx, Y + 1.05, 0.015, darkM);
        const pv = new THREE.Group(); pv.position.set(cx - 0.5, Y, 0.08); root.add(pv);
        const dm = box(1.0, 2.1, 0.12, 0.5, 1.05, 0, backWallDoor); pv.add(dm); const kn = box(0.09, 0.09, 0.08, 0.82, 1.0, 0.1, knob); pv.add(kn);
        innerDoors.push({ pivot: pv, exit: e.id, x: e.x, y: e.y, sign: -1 });
        box(1.2, 0.14, 0.18, cx, Y + 2.15, 0.1, frameM2); for (const dx of [-0.55, 0.55]) box(0.12, 2.2, 0.18, cx + dx, Y + 1.1, 0.1, frameM2);
        shopBell?.(cx + 0.3, Y + BELL_Y, 0, 0, e);
      } else if (e.x === 0 && e.y < map.height - 1) { // 左の壁の扉（回廊の高さ。2026-11-22 作者「左壁沿いにも部屋を」。2026-11-29 1階の左の壁の扉も：店の作業室・家族の部屋）
        const Y = heightOf(map, 0, e.y) * HU, cz = e.y + 0.5;
        box(0.02, 2.1, 1.0, 0.015, Y + 1.05, cz, darkM);
        const pv = new THREE.Group(); pv.position.set(0.08, Y, cz + 0.5); root.add(pv); // ちょうつがいは手前の側
        const dm = box(0.12, 2.1, 1.0, 0, 1.05, -0.5, leftWallDoor); pv.add(dm); const kn = box(0.08, 0.09, 0.09, 0.1, 1.0, -0.82, knob); pv.add(kn);
        innerDoors.push({ pivot: pv, exit: e.id, x: e.x, y: e.y, sign: -1 });
        box(0.18, 0.14, 1.2, 0.1, Y + 2.15, cz, frameM2); for (const dz of [-0.55, 0.55]) box(0.18, 2.2, 0.12, 0.1, Y + 1.1, cz + dz, frameM2);
        shopBell?.(0, Y + BELL_Y, cz - 0.3, Math.PI / 2, e);
        if (Y > 0) box(1, 0.28, 1, 0.5, Y - 0.14, cz); // 扉の下の床（回廊の高さのとき）
      } else if (e.x === map.width - 1 && e.y > 0 && e.y < map.height - 1) { // 右の壁の扉（2026-11-29：店の作業室・銀鹿亭の台所・家族の部屋）。左の壁の扉を左右に移した形（ちょうつがいは手前、部屋の側へ開く）
        const Y = heightOf(map, e.x, e.y) * HU, cz = e.y + 0.5, WX = map.width;
        box(0.02, 2.1, 1.0, WX - 0.015, Y + 1.05, cz, darkM);
        const pv = new THREE.Group(); pv.position.set(WX - 0.08, Y, cz + 0.5); root.add(pv);
        const dm = box(0.12, 2.1, 1.0, 0, 1.05, -0.5, [doorBackM, doorM, edgeM, edgeM, edgeM, edgeM]); pv.add(dm); const kn = box(0.08, 0.09, 0.09, -0.1, 1.0, -0.82, knob); pv.add(kn);
        innerDoors.push({ pivot: pv, exit: e.id, x: e.x, y: e.y, sign: 1 });
        box(0.18, 0.14, 1.2, WX - 0.1, Y + 2.15, cz, frameM2); for (const dz of [-0.55, 0.55]) box(0.18, 2.2, 0.12, WX - 0.1, Y + 1.1, cz + dz, frameM2);
        shopBell?.(WX, Y + BELL_Y, cz - 0.3, -Math.PI / 2, e);
      }
    }
    if (DAY && map.id === 'norn-room-ea-05' && !lizards.some((q) => q.root === root)) { // 店の石の壁のトカゲ（779-751）：昼、運送の店の奥の石の壁（積んだ箱とたるの上）に、町の壁と同じトカゲが1匹。ときどき首をくいくい上下し、すっと走って場所を変える
      const wg = new THREE.Group(); wg.position.z = 0.06; root.add(wg); const Y = heightOf(map, 9, 2) * HU;
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4) /* 町の壁と同じ 0.6×0.96 では、遠い奥の壁で近さの縮み（LIZARD_NEAR_K）もかかり、12 画素ほどで見えなかった */, new THREE.MeshBasicMaterial({ map: lizardTex, color: 0x7a8a52 /* 町の壁のうすめる色 0xd8dccc・色なしでは、明るい石の色にとけた（779-753：緑がかった茶に濃く） */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); lm.renderOrder = 2; wg.add(lm);
      lizards.push({ m: lm, root, pts: [[9.2, Y + 1.9], [10.4, Y + 2.3], [11.2, Y + 1.8], [9.9, Y + 2.0]], ph: 2 });
    }
  }

  function buildBoards() {
    boards = [];
    for (const layer of map.stage.layers) for (const it of layer.items) {
      if (it.side && !interior) { // 横向きの壁（2026-11-26 夜 サニー「例外的に壁の絵を縦に並べるのは？」）：壁の絵を横にくり返した1枚を、道のほう（右）へ向けて、奥へ続くように立てる。起き上がる動きはしない
        const file = TOWN_CFG?.boards?.[it.asset.replace('placeholder:', '')], im = typeof file === 'string' ? TOWN_IMG?.[file] : null;
        if (im) {
          const len = it.h, H = it.standH ?? 4.6, ar = im.naturalHeight / im.naturalWidth;
          const c = canvas(Math.round(len * PX), Math.round(H * PX), (g, W, Hh) => { const tw = Hh / ar; for (let x = 0; x < W; x += tw) g.drawImage(im, Math.round(x), 0, Math.ceil(tw), Hh); });
          const mesh = boardMesh(texOf(c), len, H), grp = new THREE.Group(); grp.add(mesh); const faceL = it.side === 'left'; grp.rotation.y = faceL ? -Math.PI / 2 : Math.PI / 2; // side: 'left'＝地図の右はしに立てて左（町の中）へ向ける（2026-12-06 ノルン北東・南東の東の城壁）
          const fx = faceL ? it.x : it.x + it.w, fz = it.y + it.h / 2, parent = pages ? (fx < map.width / 2 ? pages.left : pages.right) : root, hinge = new THREE.Group(); hinge.add(grp);
          if (pages) hinge.position.set(fx - map.width / 2, 0.01, fz - map.height / 2); else hinge.position.set(fx, 0.01, fz);
          parent.add(hinge);
          // たたむ・ひらく（2026-11-26 夜 サニー「いいけれどたたむひらく演出を」）：ほかの板と同じ時に、道と反対がわ（外）へ倒れて寝て、起き上がる
          boards.push({ hinge, mesh, z: it.y + it.h, h: H, band: layer.band, side: faceL ? -1 : 1, x0: fx, x1: fx, it });
        }
        continue;
      }
      const rc = it.region ? regionCanvas(it) : null;
      const T = map.tileSize || 32, b = placeBoard(it, layer.band, T, rc ? [rc.width, rc.height] : null);
      const name = it.asset.replace('placeholder:', '');
      // 町の絵の板は、扉を切り抜いたあとの絵・扉・窓の明かりまで取りおいて使い回す（BOARD_CACHE）
      const bk = `${map.id}|${it.x},${it.y},${it.w},${it.h}|${it.asset}|${it.art || ''}${name === 'table-candle' && DAY ? '|day' : ''}`, hit = rc ? null : BOARD_CACHE.get(bk);
      const townC = hit ? hit.townC : rc ? null : townBoardCanvas(name === 'table-candle' && !DAY ? 'table-candle-lit' : name, b, it, !DAY && !interior);
      const artC = rc || townC ? null : ((!DAY && ART[name + '-night']) || ART[name] || ((w, h) => genericArt(w, h, boards.length + 5)))(b.w, b.h, it.x * 131 + it.y * 37 + 1); // 3つめ＝板ごとの seed（位置から決まるので、開き直しても同じ家）。町の絵があれば描かない
      let art = rc ? texOf(rc, true) : townC ? null : PIXROOM && interior ? pixTex(artC, b.w, b.h) : texOf(artC);
      const doorCut = hit ? hit.doorCut : townC && it.doorExit ? cutDoor(townC, TOWN_IMG?.[townC.file] || it.cut, TOWN_CFG?.doors?.[townC.file]?.cut || it.cut /* 森の奥の家のように、高さで置いた家は地図の it.cut（2026-12-08 サニー「全ての建物の扉を開くように」） */) : it.doorExit && it.cut && artC && !townC ? cutDoor({ c: artC }, true, it.cut) : null; // 入れる家の扉は切り抜く（絵を張る前に）。町の絵でない板（ダンジョンの門など）は、地図の it.cut で（2026-11-23 作者「ダンジョンに入るときも同様にしたい」）
      const cache = townC ? (hit || (BOARD_CACHE.set(bk, { townC, doorCut, glow: undefined }), BOARD_CACHE.get(bk))) : null;
      if (doorCut && !townC) art.needsUpdate = true;
      if (townC) { if (townC.w && townC.w !== b.w) { b.x += (b.w - townC.w) / 2; b.w = townC.w; } b.h = townC.h; art = PIXROOM ? pixTex(townC.c, b.w, b.h) : townC.tex ?? texOf(townC.c); }
      if (it.encounter && SYM[it.encounter]) art = texOf(symbolCanvas(SYM[it.encounter], b.w, b.h), true); // 見えている敵は、戦う敵の姿 // 内装（絵柄）を「ドット」にすると町の絵もドットに
      const img = DAY && !interior && it.imageDay ? it.imageDay : it.image; // 昼は昼の背景
      if (img) { // 絵のファイルを張る（奥の背景。下をそろえ、板の形に合わせて上を切る＝引き伸ばさない）
        const bw = b.w, bh = b.h, fit = (/** @type {any} */ t) => { const iw = t.image.width, ih = t.image.height, f = Math.min(1, (iw / ih) / (bw / bh)); t.repeat.set(1, f); t.offset.set(0, 0); };
        if (farTex[img]) { art = shareArt(farTex[img]); fit(art); } else { art = loader.load(img, (t) => { fit(t); t.needsUpdate = true; farTex[img] = t; }); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8; }
      }
      // ブックヌック（中）の物は立体：板ではなく厚みのある箱にし、側面と上にも手ざわりを張る（2026-11-22 作者：「ブックヌックは、シャドーボックスと違って立体もある。横も描けるテクスチャで」）
      // 奥の壁の絵（backdrop）だけは、壁に貼った平らな絵のまま
      if (interior && layer.band !== 'backdrop' && !it.encounter && !it.flat) { /* flat：箱にしない立った板（1章ブックヌックの森の木。箱にすると側面のうす茶の板が柱のように見えた。2026-12-06） */ // 見えている敵は、建物・ダンジョンの中でも立った板（敵の絵。倒すと消える。2026-11-25 ダンジョンの番人）
        const solid = solidMesh(name, art, rc, b, it);
        const hinge = new THREE.Group(); hinge.position.set(b.x + b.w / 2, 0, it.y + it.h); hinge.add(solid); root.add(hinge);
        solid.traverse((o) => { if (o.material) for (const mt of [].concat(o.material)) mt.transparent = true; }); // はじめから透かせる作りに（あとで透かすとき、作り直しで1秒ほど止まっていた。2026-11-26 夜 サニー「暖炉の後ろ通るとおもい」）
        boards.push({ hinge, mesh: solid, z: b.z, h: b.h, fade: it.fadeNearPlayer ? it : null, name: it.region ? `${it.asset}#${it.region}` : it.asset, solid: true, it });
        continue;
      }
      const mesh = boardMesh(art, b.w, b.h);
      if (townC?.file && !DAY && !interior) { const gl = cache && cache.glow !== undefined ? cache.glow : windowGlow(townC.c, townC.file, Math.abs(it.x * 31 + it.y * 17) | 0); if (cache) cache.glow = gl; if (gl) { mesh.material.emissiveMap = PIXROOM ? pixTex(gl, b.w, b.h) : texOf(gl); mesh.material.emissive = new THREE.Color(0xffffff); mesh.material.emissiveIntensity = 1.5; } } // 夜は家の窓に明かり
      if (layer.band === 'backdrop' && !interior && (img === 'assets/backdrops/kingsroad_day_v01.jpg' || img === 'assets/backdrops/kingsroad_night_v01.jpg')) for (const ph of [22, 22 + 94 + 45]) { // 川の舟（779-550）
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, BOAT_LINE / BOAT_H - 0.5, 0) /* 原点は水面の線 */, new THREE.MeshBasicMaterial({ map: boatTex[0], toneMapped: !DAY, color: DAY ? 0xffffff : 0x5c6078, depthWrite: false, transparent: true, fog: false })); /* 景色の板と平行に。Sprite はカメラのほうへ傾き、帆が景色の板のうしろに入って消えた */ m.renderOrder = 3; mesh.add(m);
        const l = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffa23c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); l.scale.setScalar(0.62); l.renderOrder = 3; l.visible = false; mesh.add(l); riverBoats.push({ m, l, mesh, root, w: b.w, h: b.h, ph });
      }
      if (layer.band === 'backdrop' && !interior && (img === 'assets/backdrops/kingsroad_day_v01.jpg' || img === 'assets/backdrops/kingsroad_night_v01.jpg')) for (const [u, v, sz] of RIVER_GLINTS) for (const j of [0, 1]) { /* j：同じ所に、ちらばり方のちがう光を2まい。かわるがわる光る（779-588） */ /* 夜の絵も川の場所は同じ。夜は、川に映った窓の灯りが、あたたかい色でゆれる */ /* 王道の奥の川のきらめき（2026-12-11 自動改善）：昼、遠景の絵の右の川の上で、小さな光がちらちらまたたく（水おけ・井戸のきらめきと同じ考え。絵の中の水だけが止まっていた） */ const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glitterTex[j], color: DAY ? 0xfffbea : 0xffc878, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); gs.scale.set(sz * 3.6, sz * 1.35, 1); gs.renderOrder = 2; /* 奥へ続く道の板（renderOrder 1）より後に塗る。先だと道の板にかくれて見えなかった */ mesh.add(gs); riverGlints.push({ m: gs, mesh, root, u, v, w: b.w, h: b.h, ph: (u * 37 + v * 11 + j * 2.2) % 6.28, k: DAY ? 1 : 0.8 }); } 
      if (layer.band === 'backdrop') { mesh.castShadow = false; mesh.material.fog = false; if (name === 'town-wall' && !DAY && !interior) mesh.material.color?.setHex(WALL_NIGHT); /* 夜の草原の奥の城壁（2026-12-11 自動改善）：夜空の下で、昼のような白っぽい灰色に浮いていた。月明かりの青みにしずめる */ if (name === 'night-sky-ring' && !interior) { mesh.receiveShadow = false; if (!DAY) farLightsMaterial(mesh.material); } /* 遠い空の絵に、塔や家の影を落とさない（2026-12-07 自動改善） */ if (it.sink) mesh.position.y -= it.sink; } // sink：背景の下を本のページより下に沈める（絵の下のはしで切れた家の壁を見せない。2026-11-22 作者「屋根はあるけど家のドアや窓の部分がなくて変」）
      else if (interior && it.maze && SWAY_AMP[it.asset]) swayMaterial(mesh.material, SWAY_AMP[it.asset], (it.x * 1.7 + it.y * 0.9) % 6.28, b.h); // 1章ブックヌックの森の木も、外の森と同じようにそよぐ（2026-12-08 自動改善：中の木だけ止まっていた）
      else if (!interior) { holeMaterial(mesh.material); const ha = HANG_SWAY[it.asset]; if (ha) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, Math.max(4, Math.round(b.w * 3)), 8); hangSwayMaterial(mesh.material, ha[0], (it.x * 1.3 + it.y * 0.7) % 6.28, b.w, b.h, ha[1], ha[2] ?? 1); } /* 吊った物は板を細かく分けて、まん中だけゆらす */ else if ((name === 'well' || name === 'garden_well') && townC) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, 48, 80); wellBucketMaterial(mesh.material, (it.x * 1.1 + it.y * 0.8) % 6.28, b.w, b.h, townC.artH ?? b.h /* 高さを決めて置いた井戸は、絵が板いっぱい */); } else if (PLANT_TOP[it.asset] && townC) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, Math.max(8, Math.round(b.w * 6)), 12); planterSwayMaterial(mesh.material, (it.x * 1.3 + it.y * 1.1) % 6.28, b.w, b.h, townC.artH ?? b.h, ...PLANT_TOP[it.asset]); } else if (it.asset === 'placeholder:notice-board' && townC) noticePaperMaterial(mesh.material, (it.x * 1.3 + it.y * 0.7) % 6.28, b.h, townC.artH ?? b.h); else if (CART_ASSETS.test(it.asset) && townC) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, 48, 36); cartClothMaterial(mesh.material, (it.x * 1.3 + it.y * 0.9) % 6.28, b.w, b.h, townC.artH ?? b.h); } else if (STALL_BAND[it.asset]) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, 16, 24); stallAwningMaterial(mesh.material, (it.x * 1.9 + it.y * 0.6) % 6.28, b.w, b.h, STALL_BAND[it.asset]); } else if (name === 'sw_travel_gear' && townC) gearCloakMaterial(mesh.material, (it.x * 1.3 + it.y * 0.7) % 6.28); else if (SIGN_SWING.test(it.asset)) { mesh.geometry.dispose(); mesh.geometry = new THREE.PlaneGeometry(b.w, b.h, 8, 16); signSwingMaterial(mesh.material, (it.x * 2.1 + it.y * 0.5) % 6.28, b.w, b.h); } else if (townC && SHOP_SIGNS[townC.file]) shopSignSwing(mesh, SHOP_SIGNS[townC.file], SHOP_AWNINGS[townC.file], (it.x * 1.7 + it.y * 0.5) % 6.28, b.w, b.h); const fi = townC && (HOUSE_FLOWERS[townC.file] || HOUSE_IVY[townC.file]) && TOWN_IMG?.[townC.file]; if (fi) houseFlowerMaterial(mesh.material, townC.file, (it.x * 0.9 + it.y * 0.4) % 6.28, fi.naturalWidth, fi.naturalHeight); const sa = SWAY_AMP[it.asset]; if (sa && !it.encounter && !(PLANT_TOP[it.asset] && townC)) { const pu = PUSH_ASSETS.test(it.asset) ? { value: 0 } : SWAY_NOPUSH; if (pu !== SWAY_NOPUSH) pushers.push({ u: pu, root, cx: b.x + b.w / 2, cy: it.y + it.h / 2, hw: b.w / 2 }); swayMaterial(mesh.material, sa, (it.x * 1.7 + it.y * 0.9) % 6.28, b.h, pu); } }
      const cx = b.x + b.w / 2, hinge = new THREE.Group();
      // 外：板はページの上に立ち、本がひらくときはページといっしょに動く（左右どちらのページか）
      const parent = pages ? (cx < map.width / 2 ? pages.left : pages.right) : root;
      // ブックヌックの奥の壁の絵は、箱の奥の壁と同じ位置だと重なってちらつく（2026-11-22 作者「この部分ちかちかする」）ので、少し手前に出す
      // 外の木・しげみ・岩・花は絵がとなりまではみ出す。同じ列だと奥行きがぴったり同じで、重なった葉に横じまが出ていたので、横の位置ごとに少しずつずらす（いちばん大きくて 0.015 マス。2026-12-08 自動改善）
      const zb = interior ? (layer.band === 'backdrop' ? Math.max(b.z, 0) + 0.12 : b.z) : b.z + (/^placeholder:(pine|tree|bush|rock|wildflowers|garden_flower|garden_wildflowers)/.test(it.asset) ? (Math.abs(Math.floor(it.x)) % 7) * 0.0025 : 0) - (it.asset === 'placeholder:bush' ? (Math.abs(Math.floor(it.x * 5 + it.y * 3)) % 7) * 0.06 : 0); // しげみは奥へ最大 0.36 マスばらす（となり合う列が一直線の生け垣に見えていた。手前には出さない＝うさぎが隠れない。2026-12-08 自動改善）
      if (pages) hinge.position.set(cx - map.width / 2, 0.01, zb - map.height / 2); else hinge.position.set(cx, 0.01 + (it.encounter ? heightOf(map, Math.floor(cx), it.y) * HU : 0) /* 台の上の敵は、台の高さに */, zb);
      hinge.add(mesh); parent.add(hinge);
      let door = null;
      if (doorCut?.hole) { // くりぬいた入口と窓（2026-11-23 作者：入口を扉の付け根まで・奥を深く・ブックヌックのような箱に、窓もくりぬいて、奥に中の眺めの写し）
        const cut = (townC ? TOWN_CFG?.doors?.[townC.file]?.cut : it.cut) || {}, D = 2.8; // 奥行き（写しの板が、後ろの町の景色の板より手前に来るように）
        const dw = (doorCut.x1 - doorCut.x0) * b.w, dh = (doorCut.y1 - doorCut.y0) * b.h, cx0 = ((doorCut.x0 + doorCut.x1) / 2 - 0.5) * b.w, y0 = (1 - doorCut.y1) * b.h;
        const holeTex = texOf(doorCut.c), uvPart = (/** @type {number} */ u0, /** @type {number} */ u1) => { const t = holeTex.clone(); t.needsUpdate = true; t.repeat.set(u1 - u0, 1); t.offset.set(u0, 0); return t; };
        const fx = (/** @type {number} */ x) => (x - doorCut.x0) / (doorCut.x1 - doorCut.x0);
        // くりぬいた所（入口と窓）の形を stencil に書く。奥の物は、この形の中だけに描く（家の後ろに箱が出っぱって見えない）
        const mask = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshBasicMaterial({ map: texOf(doorCut.mask), alphaTest: 0.5, colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
        mask.position.set(0, b.h / 2, 0.005); mask.renderOrder = -2; hinge.add(mask);
        const portal = (/** @type {any} */ m) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; return m; };
        const recess = [];
        // 開いた扉の板（左右）
        // 扉の板の上のはし（leafTop）より上は透明に：アーチの内側の木の所もくりぬく（2026-11-23 作者「ここをくりぬいてほしい」）
        const lt = cut.leafTop, Wp = doorCut.c.width, Hp = doorCut.c.height, px = (/** @type {number} */ f) => (f - cut.x0) / (cut.x1 - cut.x0) * Wp, py = (/** @type {number} */ f) => (f - cut.y0) / (cut.y1 - cut.y0) * Hp;
        const leafCanvas = !lt ? null : canvas(Wp, Hp, (g) => {
          g.drawImage(doorCut.c, 0, 0);
          g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Wp, 0); g.lineTo(Wp, py(lt.outer)); g.lineTo(px(lt.ro), py(lt.outer));
          for (let i = 1; i <= 16; i++) { const t = i / 16; g.lineTo(px(lt.ro + (lt.ri - lt.ro) * t), py(lt.outer + (lt.inner - lt.outer) * (1 - Math.sqrt(1 - t * t)))); } // 右の扉の上のはし（外→内）
          g.lineTo(px(lt.li), py(lt.inner));
          for (let i = 15; i >= 0; i--) { const t = i / 16; g.lineTo(px(lt.lo + (lt.li - lt.lo) * t), py(lt.outer + (lt.inner - lt.outer) * (1 - Math.sqrt(1 - t * t)))); } // 左の扉の上のはし（内→外）
          g.lineTo(0, py(lt.outer)); g.closePath(); g.fill();
        });
        const leafTex = leafCanvas ? texOf(leafCanvas) : holeTex, leafPart = (/** @type {number} */ u0, /** @type {number} */ u1) => { const t = leafTex.clone(); t.needsUpdate = true; t.repeat.set(u1 - u0, 1); t.offset.set(u0, 0); return t; };
        if (cut.mx0 && cut.mx1) for (const [u0, u1] of [[0, fx(cut.mx0)], [fx(cut.mx1), 1]]) {
          const lw = (u1 - u0) * dw, leaf = new THREE.Mesh(new THREE.PlaneGeometry(lw, dh), new THREE.MeshStandardMaterial({ map: leafPart(u0, u1), transparent: true, alphaTest: 0.3, roughness: 0.9 }));
          leaf.position.set(cx0 - dw / 2 + (u0 + u1) / 2 * dw, y0 + dh / 2, 0.02); hinge.add(leaf);
        }
        // 入口の奥の箱：床・左右の壁・天井に、中と同じ絵（ブックヌックのように）。中の床の模様と同じ位置合わせ（1枚4マス）
        const box = it.peekBox, base = box?.base || '', tx = (/** @type {string} */ f, rx, ry, ox = 0, oy = 0) => { const t = loader.load(base + f); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.offset.set(ox, oy); t.anisotropy = 8; return t; };
        const bh = dh * 1.04, lit = (/** @type {any} */ t) => portal(new THREE.MeshBasicMaterial({ map: t, color: box?.tint ?? 0xe8cfae, side: THREE.DoubleSide, fog: false }));
        if (box) {
          const FW = dw * 3, fxw = (box.frontX ?? 10.5) - FW / 2; // 床は横に広く（2026-11-23 作者「ゆかは横に広げよう」）。中の入口のまんなか（x）から、床の左のはし
          const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, D), lit(tx(box.floor, FW / 4, D / 4, fxw / 4, 0))); floor.rotation.x = -Math.PI / 2; floor.position.set(cx0, y0 + 0.005, -D / 2); hinge.add(floor); recess.push(floor);
          // 左右の壁は作らない（2026-11-23 作者「これいらないかな側面」：壁の板が浮いて見えた。横は奥の写しが見える）
          const ch = box.ceilH ?? bh; // 天井は中と同じ高さ（2026-11-23 作者「天井が低すぎる」）
          const top = new THREE.Mesh(new THREE.PlaneGeometry(dw * 3, D), lit(tx(box.ceiling, dw * 3 / 4, D / 4))); top.rotation.x = Math.PI / 2; top.position.set(cx0, y0 + ch, -D / 2); hinge.add(top); recess.push(top);
        }
        // 奥の写し：撮ったときのカメラ（peekPose：外の戸口から見たカメラの位置・向き・画角）に向けて、箱の奥より向こうに置く。写しの床と箱の床がつながる
        let peekT = null, veil = 0xd9a066; if (it.peek) { peekT = loader.load(it.peek, (t) => { // 写しの平均の色（切りかわりに重ねる色）
          try { const c = document.createElement('canvas'); c.width = c.height = 8; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.drawImage(t.image, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, bb = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; } const n = d.length / 4; if (holeRecess) holeRecess.veil = (Math.round(r / n) << 16) | (Math.round(gg / n) << 8) | Math.round(bb / n); } catch { /* 色が取れなければ、いつもの暖かい色 */ }
        }); peekT.colorSpace = THREE.SRGBColorSpace; }
        const pose = it.peekPose, ex = (map.exits || []).find((/** @type {any} */ e) => e.id === it.doorExit);
        if (peekT && pose && ex) {
          const cam = new THREE.Vector3(ex.x + 0.5 - (b.x + b.w / 2) + pose.rel[0], pose.rel[1], pose.rel[2]), qt = new THREE.Quaternion().fromArray(pose.q), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(qt);
          const L = (pose.rel[2] + D + 0.1) / Math.max(0.2, -fwd.z), h = 2 * L * Math.tan(pose.fov * Math.PI / 360), w = h * (pose.aspect || 1.6);
          const inside = new THREE.Mesh(new THREE.PlaneGeometry(w, h), portal(new THREE.MeshBasicMaterial({ map: peekT, fog: false, toneMapped: false })));
          inside.position.copy(cam).addScaledVector(fwd, L); inside.quaternion.copy(qt); hinge.add(inside); recess.unshift(inside);
        } else if (peekT) {
          const ph = dh * 1.7, pw = ph * (it.peekAspect || 1.6);
          const inside = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), portal(new THREE.MeshBasicMaterial({ map: peekT, fog: false, toneMapped: false })));
          inside.position.set(cx0, y0 - 0.2 + ph / 2, -D); hinge.add(inside); recess.unshift(inside);
        } else {
          const m0 = cut.mx0 ? fx(cut.mx0) : 0, m1 = cut.mx1 ? fx(cut.mx1) : 1;
          const inside = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh * 1.35), portal(new THREE.MeshBasicMaterial({ map: uvPart(m0, m1), fog: false })));
          inside.position.set(cx0, y0 + dh * 1.35 / 2, -D); hinge.add(inside); recess.unshift(inside);
        }
        for (const m of recess) m.renderOrder = -1;
        if (peekT && !interior) { // 戸口の奥を横切る人影（779-638）：開いた入口の奥（宿の中の明かり）を、ときどき人の影がすっと横切る（中でだれかが動いている気配）。夜は濃く、昼はうすく
          const sm = new THREE.Mesh(new THREE.PlaneGeometry(dw * 0.3, dh * 0.8), portal(new THREE.MeshBasicMaterial({ map: figShadeTex, color: 0x1a0e08, transparent: true, depthWrite: false, opacity: 0, fog: false })));
          sm.position.set(cx0, y0 + dh * 0.4, -D * 0.7); sm.renderOrder = -1; sm.visible = false; hinge.add(sm); doorShades.push({ m: sm, root, x0: cx0, dw, ph: (b.x * 5.3) % 17 });
        }
        holeRecess = { recess, hinge, inside: recess[0], peek: !!peekT, h: dh * 1.35, sill: y0, veil };
      }
      if (doorCut && !doorCut.hole) { // 切り抜いた扉の板：ちょうつがいの側を軸に、家の中（奥）へ開く
        const dw = (doorCut.x1 - doorCut.x0) * b.w, dh = (doorCut.y1 - doorCut.y0) * b.h, tex = PIXROOM ? pixTex(doorCut.c, dw, dh) : texOf(doorCut.c);
        // 扉の板（片開きは1枚、両開きは左右2枚。2026-11-24 作者「家はいる時でる時扉を開くように」）
        const leaves = doorCut.hinge === 'both' ? [[0, 0.5, false], [0.5, 1, true]] : [[0, 1, doorCut.hinge !== 'left']];
        const pivots = leaves.map(([u0, u1, right]) => {
          const t = leaves.length > 1 ? tex.clone() : tex; if (leaves.length > 1) { t.needsUpdate = true; t.repeat.set(u1 - u0, 1); t.offset.set(u0, 0); }
          const lw = (u1 - u0) * dw, dm = boardMesh(t, lw, dh); dm.position.set(right ? -lw / 2 : lw / 2, dh / 2, 0);
          if (!interior) holeMaterial(dm.material);
          const pivot = new THREE.Group(); pivot.position.set((doorCut.x0 + (right ? u1 : u0) * (doorCut.x1 - doorCut.x0) - 0.5) * b.w, (1 - doorCut.y1) * b.h, 0.015); pivot.add(dm); hinge.add(pivot);
          return { pivot, sign: right ? 1 : -1 };
        });
        const dark = boardMesh(PIXROOM ? pixTex(doorCut.dark, dw, dh) : texOf(doorCut.dark), dw, dh); dark.castShadow = false; if (!interior) holeMaterial(dark.material);
        dark.position.set(((doorCut.x0 + doorCut.x1) / 2 - 0.5) * b.w, (1 - doorCut.y1) * b.h + dh / 2, 0.008); dark.visible = false; hinge.add(dark);
        door = { pivot: pivots[0].pivot, pivots, dark, fades: [...pivots.flatMap((p) => p.pivot.children), dark], exit: it.doorExit, sign: pivots[0].sign };
      }
      let roomCard = null;
      if (it.doorExit && !interior) { // 人形の家の演出で、正面が開いたときに見える中の部屋（灯りのともった漆喰と梁と床。開くときだけ見せる）
        roomCard = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.96, b.h * 0.96), new THREE.MeshBasicMaterial({ map: texOf(roomCardCanvas()), fog: false }));
        roomCard.position.set(0, b.h * 0.48, -0.06); roomCard.visible = false; hinge.add(roomCard);
      }
      boards.push({ hinge, mesh, door, doorExit: it.doorExit, roomCard, mw: b.w, artH: townC?.artH, z: b.z, x0: b.x, x1: b.x + b.w, h: b.h, band: layer.band, fade: it.fadeNearPlayer ? it : null, name: it.region ? `${it.asset}#${it.region}` : it.asset, enc: it.encounter ? `${map.id}:${it.encounter}` : null, maze: !!it.maze, lamp: POST_RE.test(name), tree: TREE_RE.test(name), goods: GOODS_RE.test(name) });
      // 板の灯りは板（hinge）の中に入れない：板は倒れている間 visible=false で、そのたびに灯りの数が変わり、光の計算を全部組み直して止まっていた
      // （2026-11-23 作者「飛び出す様子をかくかくしたくない」）。灯りはいつも見えるところに置き、板が倒れている間は明るさを0にする
      const lightAt = (/** @type {number} */ color, /** @type {number} */ base, /** @type {number} */ dist, /** @type {number} */ y, /** @type {number} */ z) => { const L = /** @type {any} */ (new THREE.Object3D()); L.intensity = 0; L.position.copy(hinge.position).add(new THREE.Vector3(0, y, z)); parent.add(L); const e = { L, base, ph: cx, z: b.z, hinge, far: { color, dist, slot: null } }; lights.push(e); return e; }; // 本物の光源は lampPool を使い回す
      if ((name === 'laundry' || name === 'herbs') && it.posts) { // 洗濯ひもの柱（2026-12-07 自動改善）：家と家のあいだに渡していないひもは、両はしに木の柱を立てる（宙に浮いて見えた）。森の奥の家の薬草のひもも同じ（2026-12-08）
        const pm = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 1, transparent: true }); holeMaterial(pm); boards[boards.length - 1].postM = pm;
        for (const sx of [-1, 1]) { const ph = b.h * 0.99, post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, ph, 7), pm); post.position.set(sx * (b.w / 2 - 0.03), ph / 2, -0.03); post.castShadow = true; hinge.add(post); }
        if (name === 'laundry' && DAY && !interior && /^erde-village/.test(map?.id || '')) { // 柱のすずめ（2026-12-10 自動改善）：昼、村の洗濯ひもの左の柱のてっぺんに、茶色の小鳥が1羽。ときどき首を下げ、向きを変える（屋根の鳩と同じ動き・同じ絵を小さく茶色に）
          const bh = 0.58 /* 0.42・うすい茶色では、森の背景にとけて見えなかった */, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x8a5a34, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
          bm.position.set(-(b.w / 2 - 0.03), b.h * 0.99 + bh * 0.4, 0.1); hinge.add(bm); roofBirds.push({ m: bm, root, ph: (b.x * 3.1) % 17, dir: 1 });
        }
      }
      if (name === 'tree-small' && TOWN_IMG?.['tree_small.webp'] && !interior) { // りんごの木（2026-12-07 自動改善）：そばを歩くと、りんごが1つ落ちて、ころがって止まる。りんごは木の絵から切り抜く
        const im = TOWN_IMG['tree_small.webp'], iw = im.naturalWidth, ih = im.naturalHeight, aw = Math.min(b.w, b.h * iw / ih), left = (it.x * 7 + it.y * 5) % 2 === 1, [u, v, ur] = left ? [0.128, 0.636, 0.0285] : [0.782, 0.648, 0.0305], rp = ur * iw;
        const ac = canvas(32, 32, (g) => { g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.clip(); g.drawImage(im, u * iw - rp, v * ih - rp, rp * 2, rp * 2, 0, 0, 32, 32); });
        const R = ur * aw * 1.15, m = boardMesh(texOf(ac), R * 2, R * 2); m.material.alphaTest = 0.05; m.visible = false; hinge.add(m);
        apples.push({ m, root, cx: b.x + b.w / 2, cy: it.y + 0.5, t0: -99, near: false, x0: (u - 0.5) * aw, y0: (1 - v) * aw * ih / iw, R, side: left ? -1 : 1 });
      }
      if (name === 'lamp') { // 街灯：暖かい色（2026-11-23 作者「色を暖かな感じに」）。本が開いて板が立ったあと、手前から奥へ順に灯る（作者「A 本と一緒に灯る」）
        const e = lightAt(0xffc27a, 12, 6.5, b.h * 0.85, 0.4);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        glow.position.copy(e.L.position).add(new THREE.Vector3(0, 0, -0.35)); glow.scale.set(1.1, 1.1, 1); parent.add(glow); // ガラスの中の明るさ
        const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        ring.rotation.x = -Math.PI / 2; ring.position.copy(hinge.position).add(new THREE.Vector3(0, 0.03, 0.6)); parent.add(ring); // 足もとに広がる光の輪
        // 灯りに寄る小さな蛾（2026-12-06 自動改善）：夜、灯った街灯のまわりを、うすい色の蛾が2〜3匹、くるくる回って飛ぶ（夜の町でよく見る小さな動き）。昼は出さない
        const moths = DAY ? [] : Array.from({ length: 2 + (Math.round(b.x * 7 + b.z * 3) & 1) }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: 0xc8b48e, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.set(0.22, 0.22, 1); parent.add(sp); return { sp, ph: i * 2.1 + b.x * 0.7, r: 0.45 + i * 0.15, sp2: 2.2 + i * 0.7 }; });
        e.street = { glow, ring, litAt: /** @type {number|null} */ (null), delay: 0, moths, fadeM: mesh.material, col: mesh.material.color.clone() };
      }
      if (name === 'lantern-iron-wall' && !DAY) { // 壁の鉄のランタン（2026-12-06 自動改善）：夜はガラスの中のろうそくが灯り、ゆらゆらゆれる。絵は板の上のはしから吊るしてあるので、上からの割合で位置を出す
        const hi = Math.min(b.h, b.w * (384 / 371)), p0 = new THREE.Vector3((0.765 - 0.5) * b.w, b.h - 0.63 * hi, 0.03), ph = b.x * 3.7 + b.z;
        for (const [c, sz] of /** @type {[number, number][]} */ ([[0xc8803a, hi * 0.16], [0x6a3812, hi * 0.5]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); winGlows.push({ sp, root, p0, sz, lamp: true, ph, fadeM: mesh.material }); } // 芯の明るさと、まわりにひろがるうすい光。板（hinge）の子にする：手前の列の家は倒して隠すので、灯りもいっしょに隠れる（はじめは宙に灯りだけ浮いた）
      }
      if (name === 'garden_lantern' && DAY && !interior && /^meadow-/.test(map?.id || '') && (it.x + it.y) % 3 === 2 /* 木のかげにならない街灯をえらぶ（南の草原：手前左の街灯は木にかくれた） */) { // 街灯のすずめ（779-618）：昼、草原の街灯のてっぺんに、茶色の小鳥が1羽。村の柱のすずめと同じ動き
        const hi = Math.min(b.h, b.w * (512 / 96)), bh = 0.5, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x8a5a34, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set(0, hi - 0.4 + bh * 0.38 /* 絵の上に余白があり、hi では浮いて見えた */, 0.1); hinge.add(bm); roofBirds.push({ m: bm, root, ph: (b.x * 3.1) % 17, dir: 1, lamp: true, fadeM: mesh.material });
      }
      if (name === 'lamp' && DAY && !interior && map?.id === 'norn-west-street' && it.x === 28) { // 街灯のすずめ（779-689）：昼、ノルン西の通りの、物干しのそばの街灯のてっぺんにも小鳥が1羽（草原の街灯のすずめと同じ動き）
        const bh = 0.5, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x8a5a34, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set(0, b.h + bh * 0.38 - 0.3 /* 板のてっぺんでは、頭の飾りの上に浮いた */, 0.1); hinge.add(bm); roofBirds.push({ m: bm, root, ph: (b.x * 3.1) % 17, dir: 1, lamp: true, fadeM: mesh.material });
      }
      if (name === 'garden_lantern' && !DAY) { // 森の奥の庭の街灯（2026-12-07 自動改善）：夜はガラスの中の玉に灯りがともり、ゆらゆらゆれる（壁のランタンと同じしくみ）。絵（96×512）の玉は、上から 0.232・まん中
        const hi = Math.min(b.h, b.w * (512 / 96)), p0 = new THREE.Vector3(0, b.h - 0.232 * hi, 0.03), ph = b.x * 2.9 + b.z;
        for (const [c, sz] of /** @type {[number, number][]} */ ([[0xd09040, hi * 0.07], [0x6a3812, hi * 0.26]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); winGlows.push({ sp, root, p0, sz, lamp: true, ph, fadeM: mesh.material }); }
        // 足もとの明かりと、灯りに寄る蛾（2026-12-08 自動改善）：町の街灯と同じように、地面にやわらかい光がこぼれ、蛾が2匹まわる
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffa850, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
        pool.rotation.x = -Math.PI / 2; pool.scale.set(3.4, 2.6, 1); pool.position.copy(hinge.position).add(new THREE.Vector3(0, 0.03, 0.5)); parent.add(pool);
        const moths = [0, 1].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: 0xc8b48e, depthWrite: false, transparent: true, opacity: 0 })); sp.renderOrder = 1; hinge.add(sp); return { sp, ph: i * 2.1 + b.x * 0.7, r: 0.4 + i * 0.15, sp2: 2.2 + i * 0.7, at: p0 }; });
        winGlows.push({ sp: pool, root, up: hinge, p0: null, sz: 0, lamp: true, ph, fadeM: mesh.material, moths });
      }
      if (name === 'sw_travel_gear' && !DAY) { // 旅の荷物の掛け台のランタン（2026-12-09 自動改善）：夜は灯りがともる。絵（435×512）のガラスは、左から 403・上から 88
        const px = b.h / 512, p0 = new THREE.Vector3((403 - 217.5) * px, b.h - 88 * px, 0.03), ph = b.x * 2.7 + b.z;
        for (const [c, sz] of /** @type {[number, number][]} */ ([[0xd09040, 0.24], [0x6a3812, 1.1]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); winGlows.push({ sp, root, p0, sz, lamp: true, ph, fadeM: mesh.material }); }
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffa850, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
        pool.rotation.x = -Math.PI / 2; pool.scale.set(3.4, 2.6, 1); pool.position.copy(hinge.position).add(new THREE.Vector3(p0.x, 0.03, 0.6)); parent.add(pool);
        winGlows.push({ sp: pool, root, up: hinge, p0: null, sz: 0, lamp: true, ph, fadeM: mesh.material });
      }
      if (name === 'table-candle' && !DAY) { // 広場の食卓の手燭（2026-12-08 自動改善）：夜は火がともり、風でゆらぐ。絵（512×239）の火は、左から 353・上から 38。昼は火のない絵
        const px = b.h / 239, p0 = new THREE.Vector3((353 - 256) * px, b.h - 38 * px, 0.03), ph = b.x * 2.3 + b.z;
        for (const [c, sz] of /** @type {[number, number][]} */ ([[0xc8803a, 0.16], [0x6a3812, 0.8]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); sp.renderOrder = 1; hinge.add(sp); winGlows.push({ sp, root, p0, sz, pull: 0.1, lamp: true, ph, fadeM: mesh.material }); }
      }
      if (name === 'garden_birdhouse' && DAY && !interior) { // 巣箱の小鳥（2026-12-08 自動改善）：絵（193×512）の穴は上から 104、とまり木は上から 130
        const hi = Math.min(b.h, b.w * (512 / 193)), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nestBirdTex[0], color: 0xd2c8be, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; sp.renderOrder = 1; hinge.add(sp);
        nestBirds.push({ sp, root, hole: b.h - 0.203 * hi, perch: b.h - 0.252 * hi, x: it.x + it.w / 2, y: it.y + 0.5, ph: (it.x * 0.37 + it.y * 0.21) % 1, out: 0, scare: -99, t: 0, fadeM: mesh.material });
      }
      if (name === 'tree-broad' && it.swing && !interior) { // 木のブランコ（779-566）：右の枝（絵の左から 0.74・上から 0.56）に、ひも2本と木の板をつるす。ゆれは src/core/pendulum.js
        const ah = townC?.artH ?? b.h, aw = Math.min(b.w, ah * 0.75), top = ah * 0.44, len = top - 0.62, sw = 0.95, pw = sw + 0.3, ph = len + 0.2, piv = new THREE.Group(); piv.position.set(aw * (0.74 - 0.5), top, 0.16); hinge.add(piv);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph).translate(0, -ph / 2 + 0.05, 0), new THREE.MeshStandardMaterial({ map: texOf(canvas(pw * 160, ph * 160, (g, W, H) => swingArt(g, W, H))), transparent: true, alphaTest: 0.3, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = true; piv.add(m);
        swings.push({ piv, root, x: b.x + b.w / 2 + aw * 0.24, y: it.y + 0.8, len, s: { a: 0.05, v: 0 }, was: {} });
      }
      if ((name === 'tree-broad' && /^meadow-/.test(map?.id || '') || name === 'tree' && /^norn-(east|inn)-street$/.test(map?.id || '') /* 商店通りの東門のそばの木にも（779-691）。銀鹿亭前の城壁ぎわの木にも（779-693） */) && DAY && !interior) squirrelTrees.push({ hinge, w: b.w, h: b.h, root, k: Math.abs(it.x * 7 + it.y * 13), x: it.x, y: it.y }); // リスの木の候補（779-440）
      if (name === 'pine' && DAY && !interior && /^erde-/.test(map?.id || '')) peckTrees.push({ hinge, w: b.w, h: b.h, root, k: Math.abs(it.x * 7 + it.y * 13), x: it.x, y: it.y }); // キツツキの木の候補（779-439）
      if ((name === 'pine' || name === 'tree' && /^norn-(kingsroad|north-gate$|square$)/.test(map?.id || '') /* 王道の夜の木にも（779-648）。北門前の木にも（779-692）。広場の木にも（779-694） */ || name === 'ne_cargo_landmark' && map?.id === 'norn-ne' /* 荷の通りの荷あげ台のてっぺんにも（779-688） */) && !DAY && !interior) owlPerches.push({ hinge, w: b.w, h: b.h, root, k: Math.abs(it.x * 7 + it.y * 13), x: it.x, y: it.y }); // フクロウのとまり木の候補（森の木の枝）
      if (name === 'night-sky-ring' && !DAY && !interior) { skyBoard = { hinge, w: b.w, h: b.h, root }; // 町の夜空のまたたき（2026-12-07 自動改善）：町の奥の夜空の絵（上の 6 割が空）に、小さな星を重ねて、ゆっくりまたたかせる（草原の夜空と同じ。描いた星は止まっているので）
        let sd = Math.abs(it.x * 13 + it.y * 7 + 5) | 0; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        if (!/erde_/.test(it.image || '')) { // 森の絵には空がないので、星を置かない
          const list = Array.from({ length: TOWN_STAR_N }, () => ({ base: 0.25 + rnd() * 0.35, x: (rnd() - 0.5) * b.w, y: b.h * (rnd() * 0.17 - 0.08), ph: rnd() * 6.28, sp2: 0.6 + rnd() * 1.4 }));
          const f = starField(list); f.m.position.set(0, b.h / 2, 0.03); hinge.add(f.m); townStars.push({ f, root, fadeM: mesh.material });
        }
      }
      if (name === 'clock-tower' && TOWN_IMG?.['clock_tower.webp'] && !interior) { // 時計塔の針（2026-12-07 自動改善）：1分ごとに、長い針がこつんと進む。夜は文字盤がほのかに灯る
        const im = TOWN_IMG['clock_tower.webp'], ih = Math.min(b.h, b.w * im.naturalHeight / im.naturalWidth), px = ih / im.naturalHeight, grp = new THREE.Group(), rr = CLOCK.r * px;
        grp.position.set((CLOCK.x - im.naturalWidth / 2) * px, ih * (1 - bottomPad(im)) - CLOCK.y * px, 0.012); hinge.add(grp);
        if (DAY && !quietMotion()) { // 時計塔の鳩（779-663）：昼、文字盤の上のでっぱりに鳩が3羽。ときどき3羽そろって右の空へ飛びたち、しばらくすると左の空から舞いもどる
          const bh = 1 /* 0.5 では遠くて点だった */, y0 = grp.position.y + rr * 1.25 + 0.6 /* 文字盤のすぐ上では、文字盤にかかって顔のまゆ毛のように見えた */, list = [-1, 0, 1].map((k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: PIGEON_DAY, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); m.position.set(grp.position.x + k * 0.62, y0, 0.05 + k * 0.002); hinge.add(m); return { m, x0: m.position.x, k }; });
          towerFlocks.push({ root, list, y0, ph: (b.x * 2.3) % 30 });
        }
        const lit = (/** @type {HTMLCanvasElement} */ c) => new THREE.MeshStandardMaterial({ map: texOf(c), transparent: true, alphaTest: 0.1, roughness: 1 });
        const face = new THREE.Mesh(new THREE.PlaneGeometry(rr * 2, rr * 2), lit(clockFaceCanvas(im))); face.receiveShadow = true; grp.add(face);
        const hand = (/** @type {number} */ len, /** @type {number} */ wd, /** @type {number} */ z) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(rr * wd, rr * len), lit(clockHandCanvas(24, Math.round(24 * len / wd)))); m.position.y = rr * len * 0.42; g.position.z = z; g.add(m); grp.add(g); return g; };
        clock = { root, h: hand(0.62, 0.2, 0.006), m: hand(0.92, 0.16, 0.012) };
        if (!DAY) { const p0 = grp.position.clone(); p0.z = 0.04; for (const [c, sz] of /** @type {[number, number][]} */ ([[0x8a5a26, rr * 1.3], [0x3a2410, rr * 2.6]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); sp.renderOrder = 1; hinge.add(sp); winGlows.push({ sp, root, p0, sz, lamp: false, ph: 1.3, fadeM: mesh.material }); } }
      }
      if (name === 'gate-tower' && !interior) { // 塔のてっぺんの小旗（779-617）：とがった屋根の先に細い竿を立て、三角の小旗が風になびく（コードで描いた仮の旗）。絵 gate_tower.webp の先は 横 106.5・上から 1
        const px = Math.min(b.h, b.w * 640 / 214) / 640, top = new THREE.Vector3(-0.5 * px, 639 * px, 0.01), pole = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.5), new THREE.MeshBasicMaterial({ color: DAY ? 0x4a3a2c : 0x1e1a22, fog: false }));
        pole.position.copy(top).add(new THREE.Vector3(0, 0.25, 0)); hinge.add(pole);
        const geo = new THREE.PlaneGeometry(0.5, 0.2, 6, 1); geo.translate(0.25, 0, 0); { const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, pa.getY(i) * (1 - pa.getX(i) / 0.55)); } /* 竿の側が広く、先がとがった三角 */
        const flag = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: DAY ? 0x9c3a30 : 0x3a1e26, side: THREE.DoubleSide, fog: false })); flag.position.copy(top).add(new THREE.Vector3(0.017, 0.4, 0)); hinge.add(flag);
        pennants.push({ m: flag, root, base: geo.attributes.position.array.slice(), ph: b.x * 1.7 });
      }
      if (name === 'gate-tower' && !DAY && !interior) { // 門の塔の細い窓（2026-12-07 自動改善）：夜は、見張りの明かりが灯る（絵 gate_tower.webp 214×640 の窓2つの中心）
        const px = Math.min(b.h, b.w * 640 / 214) / 640;
        for (const [wx, wy] of [[78.5, 267.5], [134.5, 370.5]]) {
          const p0 = new THREE.Vector3((wx - 107) * px, (640 - wy) * px, 0.03), ph = b.x * 2.3 + wy;
          for (const [map2, c, sz, asp] of /** @type {[any, number, number, number][]} */ ([[slitTex, 0xffffff, 41 * px / 1.6, 9 / 41], [moteTex, 0x7a4418, 60 * px, 0.8]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: map2, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); sp.renderOrder = 1; hinge.add(sp); winGlows.push({ sp, root, p0, sz, asp, pull: 0.12 /* 前に出しすぎると、塔の前の城壁をつきぬけて見えた */, lamp: true, ph, fadeM: mesh.material }); }
        }
      }
      if (townC?.file && TOWN_LAMPS[townC.file] && TOWN_IMG?.[townC.file] && !DAY && !interior) { // 戸口のランタンと鍛冶屋の炉（2026-12-07 自動改善）：夜は絵の中の灯りがともり、ゆらゆらゆれる（壁の鉄のランタンと同じしくみ）
        const im = TOWN_IMG[townC.file];
        for (const [px, py, forge] of TOWN_LAMPS[townC.file]) {
          const p0 = new THREE.Vector3((px / im.naturalWidth - 0.5) * b.w, (1 - py / im.naturalHeight) * b.h, 0.03), ph = b.x * 3.1 + px;
          for (const [c, sz] of /** @type {[number, number][]} */ (forge ? [[0xc8581c, b.h * 0.1], [0x6a2a0c, b.h * 0.26]] : [[0xc8803a, b.h * 0.05], [0x6a3812, b.h * 0.17]])) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); sp.renderOrder = 1; hinge.add(sp); winGlows.push({ sp, root, p0, sz, lamp: true, ph, fadeM: mesh.material }); }
        }
      }
      if (townC?.file && TOWN_WINDOWS[townC.file] && TOWN_IMG?.[townC.file] && !DAY && !interior) { // 窓の人かげ（2026-12-07 自動改善）：町の家ごとに、灯った窓の1つの奥を、ときどき人のかげがゆっくり横切る（家の中で人が暮らしているしるし）
        const im = TOWN_IMG[townC.file], seed = Math.abs(it.x * 31 + it.y * 17) | 0, lit = TOWN_WINDOWS[townC.file].filter((_, i) => winLit(townC.file, seed, i)), winOn = new Map(); // winOn：ときどき消える窓
        if (lit.length) {
          const r = lit[seed % lit.length], u0 = r[0] / im.naturalWidth, u1 = r[2] / im.naturalWidth, v0 = r[1] / im.naturalHeight, v1 = r[3] / im.naturalHeight;
          const ww = (u1 - u0) * b.w, wh = (v1 - v0) * b.h, sh = wh * 0.8, sw = Math.min(ww * 0.6, sh * 0.62);
          const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadeTex, color: 0x1c120a, transparent: true, opacity: 0, depthWrite: false }));
          m.scale.set(sw, sh, 1); hinge.add(m);
          if (lit.length > 1) { // 人かげの通らない窓の1つは、ときどき灯りが消え、しばらくしてまたともる
            const q = lit[(seed + 1 + (seed >> 3) % (lit.length - 1)) % lit.length], on = { value: 1 };
            winOn.set(q, on); windowLampMaterial(mesh.material, [q[0] / im.naturalWidth, 1 - q[3] / im.naturalHeight, q[2] / im.naturalWidth, 1 - q[1] / im.naturalHeight], on);
            winLamps.push({ on, root, per: 40 + (seed % 5) * 7, ph: (seed * 7.3) % 60 });
          }
          if (!quietMotion()) { // 窓の灯りに寄る蛾（779-717）：人かげの窓とはべつの灯った窓の前を、蛾が1匹ふらふら回り、ときどき窓ガラスにこつんと当たってはね返る
            const r2 = lit[(seed + 2) % lit.length], a0 = r2[0] / im.naturalWidth, a1 = r2[2] / im.naturalWidth, b0 = r2[1] / im.naturalHeight, b1 = r2[3] / im.naturalHeight;
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: 0xd8c49a, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.visible = false; hinge.add(sp);
            winMoths.push({ sp, root, up: hinge, cx: ((a0 + a1) / 2 - 0.5) * b.w, cy: (1 - (b0 + b1) / 2) * b.h, rw: (a1 - a0) * b.w * 0.5, rh: (b1 - b0) * b.h * 0.5, ph: (seed * 1.7) % 9, fadeM: mesh.material });
          }
          winShades.push({ m, root, xl: (u0 - 0.5) * b.w + sw * 0.5 + ww * 0.08, xr: (u1 - 0.5) * b.w - sw * 0.5 - ww * 0.08, y: (1 - v1) * b.h + wh * 0.1 + sh * 0.5, per: 14 + (seed % 7) * 3, ph: (seed * 0.37) % 10, fadeM: mesh.material });
          if (!townC.file.startsWith('village_')) for (const q of [...lit.filter((r) => r[1] > im.naturalHeight * 0.6), ...(OPEN_FRONTS[townC.file] ?? [])]) { // 町の家も（2026-12-11 779-577）：石だたみに、桟の影のある窓の形の光が、手前へ広がってのびる。宿と食堂の、夜もあいている1階も（779-578）
            const qw = (q[2] - q[0]) / im.naturalWidth * b.w, pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: winPoolTex[q[4] ? 1 : 0], color: 0xf09a48, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
            pool.rotation.x = -Math.PI / 2; pool.scale.set(qw * (q[4] === 2 ? 2 : 2.5), 3.6, 1); pool.renderOrder = 1; pool.position.copy(hinge.position).add(new THREE.Vector3(((q[0] + q[2]) / 2 / im.naturalWidth - 0.5) * b.w, 0.05, 1.85)); parent.add(pool);
            winGlows.push({ sp: pool, root, up: hinge, p0: null, sz: 0, lamp: false, win: true, ph: q[0], fadeM: mesh.material, on: winOn.get(q) });
          }
          if (townC.file.startsWith('village_')) for (const q of lit) if (q[1] > im.naturalHeight / 2) { // 村の家：1階の窓の明かりが、家の前の草にこぼれる（2026-12-08 自動改善。魔女の家と同じ）。窓が消えると、いっしょに消える
            const qw = (q[2] - q[0]) / im.naturalWidth * b.w, pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffa850, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
            pool.rotation.x = -Math.PI / 2; pool.scale.set(1.6 + qw * 1.6, 2.6, 1); pool.position.copy(hinge.position).add(new THREE.Vector3(((q[0] + q[2]) / 2 / im.naturalWidth - 0.5) * b.w, 0.03, 1.2)); parent.add(pool);
            winGlows.push({ sp: pool, root, up: hinge, p0: null, sz: 0, lamp: false, win: true, ph: q[0], fadeM: mesh.material, on: winOn.get(q) });
          }
        }
      }
      if (townC?.file && TOWN_IMG?.[townC.file] && !interior && DAY && it.y <= VANE_ROW && Math.abs(Math.round(it.x * 5 + it.y * 11)) % 2 === 1 && !roofBirds.some((q) => q.root === root)) { // 昼の屋根の鳩（2026-12-10 自動改善）：夜に猫がすわる屋根に、昼は鳩が2羽。屋根のてっぺんの左右にとまり、ときどき向きを変えたり、羽をつくろったりする
        const pk = roofPeak(townC.file), tops = ROOF_TOPS[townC.file]; if (pk && tops) for (const [k, du] of [[0, -0.07], [1, 0.08]]) { const u = pk[0] + du, v = tops[Math.max(0, Math.min(95, Math.round(u * 96)))], bh = 0.42, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: PIGEON_DAY, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
          bm.position.set((u - 0.5) * b.w, (1 - v) * b.h + bh * 0.42, 0.015 + k * 0.002); hinge.add(bm); roofBirds.push({ m: bm, root, ph: (it.x * 1.7 + k * 5.3) % 17, dir: k ? -1 : 1 }); }
      }
      if (townC?.file && TOWN_IMG?.[townC.file] && !interior && !DAY && it.y <= VANE_ROW && Math.abs(Math.round(it.x * 5 + it.y * 11)) % 2 === 1 && !roofCats.some((q) => q.root === root)) { // 夜の屋根の猫（2026-12-09 自動改善）：風見鶏のない奥の家の1軒（地図に1匹）、屋根のいちばん高い所に、黒猫が空を背にすわる。ときどき顔を洗う（月夜の影絵）
        const pk = roofPeak(townC.file); if (pk) { const ch = 0.9, /* 0.62 では遠くの屋根で小さすぎた（779-386） */ cm = new THREE.Mesh(new THREE.PlaneGeometry(ch, ch), new THREE.MeshBasicMaterial({ map: catTex, color: 0x5c5a74 /* 月明かりで、夜空より少しだけ明るい青灰 */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); cm.position.set((pk[0] - 0.5) * b.w, (1 - pk[1]) * b.h + ch * ROOF_CAT_FOOT, 0.015); hinge.add(cm);
          const ey = new THREE.Mesh(new THREE.PlaneGeometry(ch * 0.5, ch * 0.24), new THREE.MeshBasicMaterial({ map: catEyeTex, color: 0xf4f070, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); ey.position.set(cm.position.x, cm.position.y + ch * (0.625 - 0.5), 0.02); hinge.add(ey); // 目が小さく光る（町の猫と同じ）。影絵だけでは夜空にとけて見えなかった
          roofCats.push({ m: cm, ey, root, ph: (it.x * 2.1) % 14 }); }
      }
      if (townC?.file && TOWN_IMG?.[townC.file] && !interior && it.y <= VANE_ROW && Math.abs(Math.round(it.x * 5 + it.y * 11)) % 2 === 0) { // 屋根の風見鶏（2026-12-09 自動改善）：いちばん奥の列（地図の上のはし）の家の2軒に1軒（779-384：手前の列の家では、屋根が画面の上に切れたり、さらに手前の家がすけて重なったりして見えなかった）、屋根のいちばん高い所（煙突はよける）に鉄の風見鶏。ゆっくり向きを変え、風のひと吹きでくるっと西を向く
        const pk = roofPeak(townC.file); if (pk) { const vh = 0.85, vw = vh * 4 / 3, g2 = new THREE.Group(); g2.position.set((pk[0] - 0.5) * b.w, (1 - pk[1]) * b.h - 0.02, 0.01); hinge.add(g2);
          const mat = (/** @type {any} */ t) => new THREE.MeshBasicMaterial({ map: t, color: DAY ? 0xffffff : 0x9aa0b4, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false });
          const pole = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh * 0.75), mat(vaneTex[2])); pole.position.y = vh * 0.375; g2.add(pole);
          const cock = new THREE.Mesh(new THREE.PlaneGeometry(vw, vw * 0.75), mat(vaneTex[0])); cock.position.y = vh * 0.75 + vw * 0.3; g2.add(cock);
          // 夜は月明かりのふち（2026-12-11 779-386）：同じ切り絵を少し大きく、うすい青白で光らせてうしろに重ねる。暗い屋根と夜空にとけて見えなかった
          const rims = DAY ? [] : [pole, cock].map((o) => { const rm = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ map: vaneRimTex[vaneTex.indexOf(o.material.map)], color: 0x56628c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85, fog: false })); rm.scale.set(1.12, 1.1, 1); rm.position.z = -0.003; o.add(rm); return rm; });
          vanes.push({ cock, root, ph: (it.x * 1.3 + it.y * 0.7) % 6.28, fadeM: mesh.material, wx: undefined, rims }); }
      }
      if (townC?.file && TOWN_CHIMNEY[townC.file] && !interior && (FIRE_ALWAYS.test(townC.file) || Math.abs(Math.round(it.x * 7 + it.y * 3)) % 3 !== 1)) { // 町の家の煙突のけむり（2026-12-06 自動改善）：3軒に2軒くらいの煙突から、うすいけむりが上がる（町に人が暮らしているしるし）。
        // 板（hinge）の子にする：手前の列の家は倒して隠すので、けむりもいっしょに隠れる。家が透けたら、けむりも薄く
        const [cx, top] = TOWN_CHIMNEY[townC.file], p0 = new THREE.Vector3((cx - 0.5) * b.w, (1 - top) * b.h + 0.05, 0.02);
        for (let i = 0; i < SMOKE_N; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: DAY ? (townC.file.startsWith('village') ? 0xfaf8f2 : 0x8c8682) /* 村のうしろは灰色の森。灰色のけむりは溶けるので、昼も白く */ : 0x8e94a6 /* 夜：0xd2d6e2 では夜空の中で白く光って見えた（2026-12-10 見回り）。月明かりの青灰色に */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); smokes.push({ sp, root, up: hinge, p0: p0.clone(), ph: (i + (it.x * 0.37) % 1) / SMOKE_N, fadeM: mesh.material, town: !(DAY && townC.file.startsWith('village')) }); }
        if (!DAY) for (let i = 0; i < EMBER_N; i++) { // 夜の煙突の火の粉（2026-12-07 自動改善）：ときどき、オレンジの小さな火の粉がふっと上がって消える（暖炉に火が入っているしるし）
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: i % 2 ? 0xffb060 : 0xff8a3a, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp);
          embers.push({ sp, root, p0: p0.clone(), per: EMBER_PER + ((Math.abs(it.x * 13 + it.y * 5) + i * 3) % 5), ph: (Math.abs(it.x * 0.71 + it.y * 0.29) + i * 0.5) % 7, fadeM: mesh.material });
        }
      }
      if (DAY && townC?.file && DRIP_BOXES[townC.file] && !interior) for (const [u, v] of DRIP_BOXES[townC.file]) { // 花箱からしたたる水（779-711）：昼、2階の窓の花箱に水をやったあと、箱の底から水のしずくがぽたぽた落ちて、石だたみではねる
        const mk = (/** @type {any} */ tex, /** @type {number} */ c) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.visible = false; hinge.add(sp); return sp; };
        drips.push({ root, up: hinge, x: (u - 0.5) * b.w, y0: (1 - v) * b.h, drops: [0, 1, 2].map(() => mk(boxDropTex, 0xffffff)), splash: [0, 1, 2].map(() => mk(splashTex, 0xffffff)), ph: (u * 7 + it.x * 1.3) % DRIP_GAP, fadeM: mesh.material });
      }
      if (DAY && townC?.file && SHAKE_WIN[townC.file] && !interior && !quietMotion()) { // 窓から布をはたく（779-720）：昼の村の家で、ときどき窓から布（ふきん）が出てきて、ぱたぱたと4回はたかれ、ほこりがふわっと舞って、また引っこむ（家の中でそうじをしているしるし）。布はコードの絵のつなぎ
        const [u, v] = SHAKE_WIN[townC.file], mk = (/** @type {any} */ tex, /** @type {number} */ c) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.visible = false; hinge.add(sp); return sp; };
        const cloth = mk(shakeClothTex, 0xffffff); cloth.center.set(0.5, 1);
        shakes.push({ root, up: hinge, x: (u - 0.5) * b.w, y0: (1 - v) * b.h, cloth, dust: [0, 1, 2, 3].map(() => mk(dustTex, 0xe8dcc4)), ph: (it.x * 3.1 + it.y * 1.7) % SHAKE_GAP, fadeM: mesh.material });
      }
      const cwPair = !DAY && townC?.file && TOWN_IMG?.[townC.file] && !interior && !quietMotion() ? (townC.file.startsWith('village_house') ? [0, 1] : CANDLE_PAIR[townC.file]?.every((i) => winLit(townC.file, Math.abs(it.x * 31 + it.y * 17) | 0, i)) ? CANDLE_PAIR[townC.file] : null) : null; // 町の家は、窓が2つ横にならび、どちらも灯っている家だけ（779-722）
      if (cwPair && TOWN_WINDOWS[townC.file]?.length > 1) { // 窓から窓へ移る明かり（779-721）：夜の村の家で、ときどき家の中をだれかが手燭を持って歩き、その明かりが1つの窓から、壁のうしろをぬけて、となりの窓へ移っていく
        const im = TOWN_IMG[townC.file], [w1, w2] = cwPair.map((i) => TOWN_WINDOWS[townC.file][i]), cx = (/** @type {number[]} */ r) => ((r[0] + r[2]) / 2 / im.naturalWidth - 0.5) * b.w, cy = (/** @type {number[]} */ r) => (1 - (r[1] + r[3]) / 2 / im.naturalHeight) * b.h;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc878, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.visible = false; hinge.add(sp);
        candleWalks.push({ sp, root, up: hinge, wins: [w1, w2].map((r) => ({ x: cx(r), y: cy(r), hw: (r[2] - r[0]) / im.naturalWidth * b.w / 2, h: (r[3] - r[1]) / im.naturalHeight * b.h })), ph: (it.x * 2.3 + it.y * 5.1) % CANDLE_GAP, fadeM: mesh.material });
      }
      if (townC?.file && STRAW_ROOF[townC.file] && !interior) { // 茅ぶき屋根から飛ぶわら（779-705）：村のわら屋根から、ときどき風にわらが1本ずつはがれて、くるくる回りながら東へ飛んで落ちる。風のひと吹きが来ると遠くまで
        const [fx0, fx1, fy0, fy1] = STRAW_ROOF[townC.file];
        for (let i = 0; i < STRAW_N; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: strawTex, color: DAY ? 0xffffff : 0xc8bea8 /* 夜は月明かりの色に */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.set(STRAW_LEN, STRAW_LEN / 4, 1); hinge.add(sp);
          const f = (i + 0.5) / STRAW_N; straws.push({ sp, root, up: hinge, p0: new THREE.Vector3((fx0 + (fx1 - fx0) * ((f * 1.7) % 1) - 0.5) * b.w, (1 - (fy0 + (fy1 - fy0) * f)) * b.h, 0.15), ph: (i * STRAW_PER / STRAW_N + it.x * 0.7) % STRAW_PER, fadeM: mesh.material }); }
      }
      if (name === 'stall' || name === 'inn-front' || name === 'inn-tall') lightAt(0xffb45a, name === 'stall' ? 7 : 18, 9, b.h * 0.45, 0.8); // 屋台は弱く：18だと台の品物が白くとぶ
      if (townC?.file === 'shop_eatery.webp' && !interior && TOWN_IMG?.[townC.file]) { // 食堂の窓の湯気（2026-12-10 779-434）：食堂の日よけの下（1階の店の窓の前）から、料理の湯気がうすくゆらゆら上がって消える（昼も夜も。店があいている町のにおい）
        const im = TOWN_IMG[townC.file], p0 = new THREE.Vector3((282 / im.naturalWidth - 0.5) * b.w, (1 - 352 / im.naturalHeight) * b.h, 0.15); // 日よけ（SHOP_AWNINGS [195,370,301,347]）のすそのまん中の、すぐ下。2階の窓 [278,154,…] からでは料理の湯気に見えない
        for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: DAY ? 0xa8a29a : 0xc8c0b4 /* クリーム色の壁で白い湯気はとける。昼は灰色、夜は窓あかりの前で明るめ */, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); steams.push({ sp, root, p0, ph: i / 3 + 0.21, s: 0.85, op: 1.4, up: hinge, fadeM: mesh.material }); }
      }
      if (it.art === 'stall_skewer.webp') [0.2, 0.34, 0.48].forEach((u, n) => { // 串焼きの網の湯気（2026-12-09 自動改善）：焼いている串から、うすく上がって日よけの前で消える
        const p0 = new THREE.Vector3((u - 0.5) * b.w, 0.53 * b.h, 0.15);
        for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); steams.push({ sp, root, p0, ph: i / 3 + n * 0.37, s: 0.9, op: 1.7, up: hinge, fadeM: mesh.material }); }
      });
      if (name === 'wall-roses' && townC && !interior) for (let k = 0; k < 3; k++) { // つるバラの花びら（2026-12-10 自動改善）：城壁のつるバラから、ときどき花びらが1枚ずつ、ひらひらと足もとへ落ちる
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex('petal1'), color: DAY ? 0xffffff : PETAL_NIGHT, toneMapped: !DAY /* 補正で3色の花びらがみな白く飛んでいた（779-591） */, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.setScalar(0.42); /* 0.24 では城壁の前で3ピクセルの点だった */ sp.visible = false; hinge.add(sp);
        rosePetals.push({ sp, root, w: b.w, h: townC.artH ?? b.h, ph: k * 3.1 + (b.x * 1.7) % 9 });
      }
      if (name === 'tree' && !interior && /^erde-village/.test(map?.id || '')) for (let k = 0; k < 2; k++) { // 村の木の葉（2026-12-10 自動改善）：木から、ときどき葉が1枚ずつ、ひらひらと足もとへ落ちる（つるバラの花びらと同じ動き）
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: treeLeafTex, color: DAY ? [0x8fae4a, 0xc8a040][k] : 0x5a6450, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.setScalar(0.5); sp.visible = false; hinge.add(sp);
        rosePetals.push({ sp, root, w: b.w * 0.6, h: (townC?.artH ?? b.h) * 0.8, ph: k * 4.7 + (b.x * 2.9) % 9 });
      }
      if (name === 'village-fence' && DAY && !interior && /^erde-village/.test(map?.id || '') && b.x % 16 < 8) { // 村のめんどり（2026-12-10 自動改善）：昼、エルデの村の柵の前を、めんどりが1羽ゆっくり行き来し、ときどき地面をつつく（コードの絵のつなぎ）
        const hh = 0.72 /* 0.5 では村のカメラで小さすぎた */, hm = new THREE.Mesh(new THREE.PlaneGeometry(hh * 1.25, hh), new THREE.MeshBasicMaterial({ map: henTex[0], transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); hinge.add(hm);
        hens.push({ m: hm, root, y: hh * 0.45, w: b.w, ph: (b.x * 2.7) % 24 });
        for (const [k, lag] of [[0, 0.7], [1, 1.3]]) { const cm = new THREE.Mesh(new THREE.PlaneGeometry(0.3 * 1.1, 0.3), new THREE.MeshBasicMaterial({ map: chickTex[0], transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); hinge.add(cm); hens.push({ m: cm, root, y: 0.3 * 0.45, w: b.w, ph: (b.x * 2.7) % 24 - lag, chick: k + 1 }); } // ひよこ2羽：めんどりの少しうしろを、同じ道で追いかける（779-415）
      }
      if (name === 'crates' && townC && !interior) { // 木箱のくも（2026-12-10 自動改善）：町の外の木箱の上のふちから、くもが糸でするする下りてぶらさがり、また上る（部屋の棚のくもと同じ動き）
        const aH = townC.artH ?? b.h, sm = (o) => { const x = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true, fog: false, ...o })); x.renderOrder = 1; hinge.add(x); return x; };
        const sp = sm({ map: spiderTex, color: DAY ? 0x3a3036 : 0x241e26 }), th = sm({ map: threadTex, color: 0xf0ecf6, opacity: DAY ? 0.7 : 0.35 }), wb = sm({ map: webTex, color: 0xf4f0f8, opacity: DAY ? 0.45 : 0.2 }); sp.scale.set(0.42, 0.42, 1);
        const p0 = new THREE.Vector3(b.w * 0.3, aH * 0.93, 0.2); wb.position.set(p0.x + 0.05, p0.y + 0.08, p0.z - 0.02); wb.scale.set(0.55, 0.55, 1); spiders.push({ sp, th, wb, root, p0, ph: (b.x * 1.7) % 16 });
      }
      const tower = name === 'gate-tower', artH = townC?.artH ?? b.h, ivyIm = townC && !interior && (tower || (/^(town|third)-wall$/.test(name) && it.ivy?.length)) && TOWN_IMG?.[TOWN_CFG?.boards?.['wall-ivy']];
      if (ivyIm) { // 壁のつたの葉（779-596）：風のひと吹きが通ると、房がざわめく。房ごとに1枚の板で、細かい網の点を動かす。ときどき葉が1枚落ちる
        if (!ivyTex || ivyTex.image !== ivyIm) { ivyTex = new THREE.Texture(ivyIm); ivyTex.colorSpace = THREE.SRGBColorSpace; ivyTex.anisotropy = 4; ivyTex.needsUpdate = true; }
        const mat = new THREE.MeshStandardMaterial({ map: ivyTex, color: mesh.material.color, transparent: true, depthWrite: false, alphaTest: 0.04, roughness: 1, side: THREE.DoubleSide, fog: mesh.material.fog });
        /* 塔は、絵の左はしと上はしからの場所（絵は板の下にそろえてある） */ const aH = tower ? artH : b.h, left = tower ? -aH * 214 / 640 / 2 : -b.w / 2, topY = tower ? aH - b.h / 2 : b.h / 2;
        (tower ? towerIvyPlaces() : ivyPlaces(ivySeed(it), it.ivy.map((/** @type {number} */ c) => c / b.w), b.w / b.h, ivySize(name))).forEach((p, n) => { const w = p.w * aH, h = p.h * aH, geo = new THREE.PlaneGeometry(w, h, Math.max(2, Math.round(w / 0.2)), Math.max(2, Math.round(h / 0.2))), uv = geo.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.u0 + (p.u1 - p.u0) * uv.getX(i)) / ivyIm.naturalWidth, 1 - (p.v1 + (p.v0 - p.v1) * uv.getY(i)) / ivyIm.naturalHeight);
          const m = new THREE.Mesh(geo, mat), x = (p.x + p.w / 2) * aH + left, y = topY - (p.y + p.h / 2) * aH; m.position.set(x, y, 0.03); m.renderOrder = 1; m.receiveShadow = true; mesh.add(m); ivies.push({ m, root, wall: mesh, p0: Float32Array.from(geo.attributes.position.array), ph: n * 2.3 + b.x, still: false });
          if (n % 2 === 0 && !tower) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(n % 4 ? 'leaf_green2' : 'leaf_green1'), color: DAY ? 0xffffff : PETAL_NIGHT, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.setScalar(0.34); sp.visible = false; hinge.add(sp); rosePetals.push({ sp, root, w, h: b.h, ph: n * 5.3 + (b.x * 1.3) % 9, at: [x, y + b.h / 2] }); }
        });
      }
      if (name === 'town-wall' && townC && DAY && !interior && b.w >= 5 && !lizards.some((q) => q.root === root)) { // 壁のトカゲ（2026-12-10 779-436）：昼、町の広い石の壁に、トカゲが1匹はりついて日なたぼっこ。ときどき首をくいくい上下し、すっと走って場所を変える
        const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.96) /* 0.26×0.42・0.4×0.64 は遠くの壁で数ドットになり、石の灰色にとけた */, new THREE.MeshBasicMaterial({ map: lizardTex, color: 0xd8dccc /* 色がこくて目立ちすぎた（2026-12-10 見回り）。少しだけ石になじませる */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); lm.position.z = 0.08; hinge.add(lm);
        lizards.push({ m: lm, root, pts: [[0.2, 0.52], [0.33, 0.68], [0.4, 0.46], [0.27, 0.58]] /* 壁の右よりの上半分だけ。左半分は前の門の塔の絵に、下は人の頭にかくれた */.map(([u, v]) => [u * b.w, v * b.h]), ph: (b.x * 2.3) % 9 });
      }
      if (!DAY && !interior && it.asset === 'placeholder:ne_covered_cart') { // 幌馬車の中の灯り（779-612）：夜、幌の中に小さなランプがともり、布ごしに火のようにゆらめく
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.8 })); sp.scale.setScalar(b.w * 0.55); sp.position.set(b.w * 0.05, b.h * 0.6, 0.3); sp.renderOrder = 3; hinge.add(sp); cartGlows.push({ sp, root, ph: it.x * 1.3 });
      }
      if (!DAY && !interior && /^placeholder:(bush|wildflowers|garden_wildflowers_patch|garden_flower_tall|garden_flower_bush_rose|garden_flowerbed)$/.test(it.asset) /* 庭の花だんにも（779-613：魔女の家の花だんのそばが、夜しずかすぎた） */ && !fireflies.some((q) => q.root === root && q.cell === `${Math.floor(it.x / FF_CELL)},${Math.floor(it.y / FF_CELL)}`)) { // 夜の草むらのホタル（779-606）：4マス四方のます目ごとに、いちばんはじめの草むら・野の花から2ひき（草原で 66 ひき、1こま 3.6 ミリ秒で軽い。779-607：数の上限だと、作る順で奥の列だけに使い切り、手前の草原にいなかった）。ふわふわ飛びながら、ゆっくり光ったり消えたりする
        for (let i = 0; i < 2; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xd8f070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); sp.scale.setScalar(0.3); sp.renderOrder = 3; hinge.add(sp); fireflies.push({ sp, root, cell: `${Math.floor(it.x / FF_CELL)},${Math.floor(it.y / FF_CELL)}`, ph: (it.x * 1.7 + it.y * 2.3 + i * 7.1) % 20, r: 0.5 + i * 0.35 }); }
      }
      if (name === 'third-wall' && DAY && !interior) { // 城壁の上の鳩（2026-12-10 779-435）：昼、北門前の高い城壁のてっぺんを、鳩が1羽、ちょこちょこ歩いては止まってつつき、はしまで行くと折り返す
        const bh = 0.62, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: PIGEON_DAY, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set(0, b.h * 0.99 + bh * 0.28 /* 0.4 だと狭間の上で浮いて見えた */, 0.12); hinge.add(bm); wallBirds.push({ m: bm, root, x0: -b.w * 0.42, x1: -b.w * 0.08 /* 門より左の壁の上だけ（門の上は高さがちがう） */, ph: (b.x * 1.7) % 7 });
      }
      if (it.art === 'village_house_a.webp' && DAY && !interior) { // 村の犬（2026-12-10 779-441）：昼、村のわら屋根の家の、戸口の右の窓の下に、茶色い犬が1匹ふせている。ふだんはあごを前足にのせて眠り（ゆっくり息）、
        // ときどき頭を上げて、しっぽをふり、また眠る（村の家の番犬）
        const D = 2.0 /* 1.1 は家の前で小さかった */, g0 = new THREE.Group(), mk = (/** @type {any} */ t, /** @type {number} */ w, /** @type {number} */ h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); m.renderOrder = 2; return m; };
        const body = mk(dogTex[0], D, D * 44 / 72), tail = mk(dogTailTex, D * 0.3, D * 0.15); tail.geometry.translate(D * 0.15, 0, 0); tail.position.set(D * 0.3, -D * 0.02, -0.01); g0.add(body, tail);
        g0.position.set(b.w * 0.2 /* 戸口の右の窓の下（左は主人公たちの頭にかさなりやすい） */, D * 44 / 72 / 2 + 0.06, 0.45); g0.rotation.x = -0.6; /* 上から見るカメラで、立てたままだと平たくつぶれて見えた。うしろへ少しねかせてカメラに向ける */ hinge.add(g0); dogs.push({ body, tail, root, ph: (b.x * 1.3) % 20 });
      }
      if (name === 'bench' && townC && !DAY && !interior && map?.id === 'norn-square' && !dogs.some((q) => q.root === root)) { // 広場の夜の犬（779-677）：夜の中央広場で、手前のベンチのわきに、犬が1匹ふせて眠っている。
        // ときどき頭を上げてしっぽをふり、また眠る（村の犬の絵と動きを使い回し。夜の色にしずめる）。1つの地図に1匹
        const D = 1.05 /* 1.5 は手前のベンチより大きく見えた */, g0 = new THREE.Group(), mk = (/** @type {any} */ t, /** @type {number} */ w, /** @type {number} */ h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: 0x9a9088, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); m.renderOrder = 2; return m; };
        const body = mk(dogTex[0], D, D * 44 / 72), tail = mk(dogTailTex, D * 0.3, D * 0.15); tail.geometry.translate(D * 0.15, 0, 0); tail.position.set(D * 0.3, -D * 0.02, -0.01); g0.add(body, tail);
        g0.position.set(b.w * 0.5 + D * 0.45, D * 44 / 72 / 2 + 0.04, 0.3); g0.rotation.x = -0.6; hinge.add(g0); dogs.push({ body, tail, root, ph: 3 });
      }
      if (name === 'sacks' && townC && DAY && !interior && !sackBirds.some((q) => q.root === root)) { // 麦の袋のすずめ（2026-12-10 779-433）：昼、商店通りの麦の袋の前で、すずめが1羽、袋の山のてっぺんで麦をせわしなくついばみ、ときどきちょんと横へはねて向きを変える
        const bh = 0.4, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x9a6a40 /* すずめの茶色 */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set(-b.w * 0.36, (townC.artH ?? b.h) * 0.9 + bh * 0.35, 0.05); /* 袋の山のてっぺん（まん中の高い袋の上）。袋の手前の地面（z 0.35）は画面の下の外だった */ hinge.add(bm); sackBirds.push({ m: bm, root, x0: bm.position.x, y0: bm.position.y, ph: (b.x * 2.7) % 13 });
      }
      if (name === 'barrels' && townC && !DAY && !interior && b.w >= 2) { // たるのかげの猫の目（2026-12-10 自動改善）：夜、町のたるのすき間の暗がりに、ときどき光る目が2つ。まばたきして、横を見て、消える（人が近いと出ない）
        const g = new THREE.Group(); g.position.set(b.w * 0.16, (townC.artH ?? b.h) * 0.22, 0.3); /* まん中と右のたるのすき間の下（0.02 ではたるの前に見えた） */ hinge.add(g); g.visible = false;
        for (const dx of [-0.055, 0.055]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xd8f070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.scale.set(0.13, 0.085, 1); sp.position.x = dx; g.add(sp); }
        g.userData.x0 = g.position.x; catEyes.push({ g, root, ph: (b.x * 1.9) % 15 });
      }
      if (name === 'carrot-basket' && DAY && !interior && /^erde-village/.test(map?.id || '')) { // にんじんのかごのうさぎ（2026-12-10 自動改善）：昼、村のにんじんのかごの右に、うさぎが1匹。ときどき耳をぴくっと動かし、たまに小さくはねる（かえると同じ動き。野原のうさぎの絵を使う）
        const rm = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.6), new THREE.MeshBasicMaterial({ map: rabbitTex[0], transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); rm.position.set(b.w * 0.5 + 0.3, 0.3, 0.4); hinge.add(rm); frogs.push({ m: rm, root, x0: rm.position.x, y0: 0.3, z: 0.4, ph: (b.x * 1.3) % 9, tex: [rabbitTex[0], rabbitTex[3]] });
      }
      if (name === 'planter' && townC && !interior) PINWHEELS.forEach(([px, up, sz, art], k) => { // 花壇のかざぐるま（2026-12-11 779-543 自動改善）：祭りの町の花壇に2本。ふだんはゆっくり、風のひと吹きが来ると勢いよく回り、過ぎるとだんだん止まる。人がそばを通っても少し回る（コードの絵のつなぎ）
        const h = townC.artH ?? b.h, mat = (/** @type {any} */ map) => new THREE.MeshBasicMaterial({ map, color: DAY ? 0xffffff : 0xb0a8a8, toneMapped: !DAY, transparent: true, depthWrite: false, alphaTest: 0.05, fog: false }), g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.PlaneGeometry(0.05, up + 0.1), mat(poleTex)), wheel = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat(pinwheelTex[art])); pole.position.y = (up - 0.1) / 2; wheel.position.set(0, up, 0.01); pole.renderOrder = wheel.renderOrder = 1;
        g.add(pole, wheel); g.position.set(px * b.w, h * 0.62, 0.04); g.rotation.z = k ? -0.1 : 0.08; hinge.add(g); pinwheels.push({ wheel, pole, root, fadeM: mesh.material, v: 0.5, t: 0, dir: k ? -1 : 1 });
      });
      if ((name === 'planter' || name === 'garden_flower_tall' || name === 'garden_flower_bush_rose' || name === 'garden_vegetable_patch' /* 野菜畑（キャベツ）にはモンシロチョウ（779-615） */ /* 庭の高い花・バラにも（779-614：森の奥の魔女の庭は、昼の花だんにちょうがいなかった） */) && townC && DAY && !interior) { // 花壇のキチョウ（2026-12-10 自動改善）：昼、町の花壇のまわりを黄色いちょうが1匹ひらひら飛び、ときどき花にとまって羽を開け閉めする（キャベツのモンシロチョウと同じ動き）
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: butterflyTex, color: name === 'garden_vegetable_patch' ? 0xfffaf0 : 0xf6d860, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 1; hinge.add(sp);
        cabbageWhites.push({ sp, root, h: townC.artH ?? b.h, ph: (b.x * 3.1 + 5) % 12, s: name === 'planter' ? 0.42 : 0.66 /* 庭の花は町よりカメラが遠く、0.42 では見えなかった */ });
      }
      if (name === 'cabbage-basket' && townC && DAY && !interior) { // キャベツのモンシロチョウ（2026-12-10 自動改善）：昼、キャベツのかごのまわりを白いちょうが1匹ひらひら飛び、ときどきキャベツにとまって羽をとじたり開いたりする
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: butterflyTex, color: 0xfffaf0, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 1; hinge.add(sp);
        cabbageWhites.push({ sp, root, h: townC.artH ?? b.h, ph: (b.x * 2.3) % 12 });
      }
      if (name === 'apple-basket' && townC && DAY && !interior) { // りんごのてんとう虫（2026-12-10 自動改善）：昼、かごのりんごの上を、てんとう虫が1匹ゆっくり歩いて行き来し、ときどき止まる
        const aH = townC.artH ?? b.h, lm = new THREE.Mesh(new THREE.PlaneGeometry(LADY_S, LADY_S), new THREE.MeshBasicMaterial({ map: ladyTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); lm.renderOrder = 1; hinge.add(lm);
        ladybugs.push({ m: lm, root, w: b.w, h: aH, ph: (b.x * 3.7) % 20 }); /* b.y は無い（NaN になる）。779-410 で直した */ // りんごの山の上のふち（apple_basket.webp 199×118：りんごの頭は下から 0.72〜0.9）
      }
      if (!DAY && !interior && DEW_PLANTS.test(name) && /^norn-|^erde-village$/.test(map?.id || '') /* 森の村の草花にも（779-708） */) for (let i = 0; i < DEW_N; i++) { // 草花の夜露（779-707）：夜の町の花壇・草花の葉の先で、露が月明かりをうけて、ときどき1つずつ青白くきらっと光る
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xdce8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); const f = (i + 0.5) / DEW_N;
        sp.position.set((((f * 1.618 + it.x * 0.37) % 1) - 0.5) * b.w * 0.8, b.h * (0.3 + 0.45 * ((f * 2.3 + it.y * 0.29) % 1)), 0.1); sp.visible = false; hinge.add(sp); dews.push({ sp, root, up: hinge, per: DEW_PER + ((it.x * 3 + i * 5) % 4), ph: (it.x * 1.3 + it.y * 0.7 + i * 2.1) % 9 });
      }
      if (name === 'fence' && townC && !interior) { // 柵のすきまのくもの巣（2026-12-10 自動改善）：右から2つ目のすきまの右上のすみに、くもの巣が1つ。昼はときどき露がきらっと光る（家の中のくもの巣の絵を使い回し）
        const S = 0.5, aH = townC.artH ?? b.h, hx = (316 / 512 - 0.5) * b.w, hy = aH * (1 - 62 / 188); // 柵の絵（fence.webp 512×188）：すきまの右上のすみ＝横木の下・柱の左
        const wm = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ map: webTex, color: 0xf4f0f8, transparent: true, depthWrite: false, opacity: DAY ? 0.85 : 0.35 /* 0.5 ではすきまの向こうの明るい地面にとけた */, fog: false })); wm.position.set(hx - 0.125 * S, hy - 0.1875 * S, 0.03); hinge.add(wm); // 巣の中心（絵の右上の点）をすみに合わせる
        if (DAY) { const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfff8ec, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); gs.visible = false; hinge.add(gs); glasses.push({ sp: gs, root, at: [[-0.08, -0.1], [-0.15, -0.04], [-0.05, -0.17], [-0.12, -0.13]].map(([dx, dy]) => [hx + dx * S / 0.5, hy + dy * S / 0.5, 0.04]), ph: (b.x * 1.3) % 7 }); } // 露：ビンの光りと同じしくみ
      }
      if (name === 'campfire' && !interior) { // 旅人のたき火（2026-12-11 779-553）：夜は炎がゆれてあたりを照らし、そばを歩くとぱちっとはぜる（暖炉と同じ）。昼は燃えのこりから細いけむり
        const tex = (/** @type {string} */ f) => { const im = TOWN_IMG?.[f]; if (!im) return null; const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }, lt = tex('../interiors/silver-deer/hearth_logs.webp'), ft = DAY ? null : tex('../interiors/silver-deer/hearth_flame.webp');
        if (lt) { const lw = b.w * 0.62, m = new THREE.Mesh(new THREE.PlaneGeometry(lw, lw * 192 / 512), new THREE.MeshStandardMaterial({ map: lt, transparent: true, alphaTest: 0.3, roughness: 0.9, emissive: 0xff7a30, emissiveMap: lt, emissiveIntensity: DAY ? 0.08 : 0.5 })); m.position.set(0, b.h * 0.34 + lw * 192 / 1024, 0.04); hinge.add(m); }
        const fr = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({ map: texOf(canvas(b.w * PX * 2, b.h * PX * 2, (g, W, Hh) => campStones(g, W, Hh, true))), transparent: true, alphaTest: 0.3, roughness: 0.95 })); fr.position.set(0, b.h / 2, 0.1); hinge.add(fr);
        if (ft) { ft.wrapS = ft.wrapT = THREE.ClampToEdgeWrapping; ft.repeat.set(1 / 8, 1); const fh = CAMP_FLAME;
          const flame = new THREE.Mesh(new THREE.PlaneGeometry(fh * 256 / 320, fh), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, fog: false })); flame.position.set(0, b.h * 0.42 + fh / 2, 0.06); hinge.add(flame);
          const ball = (/** @type {any} */ map, /** @type {number} */ color, /** @type {number} */ size) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); e.scale.setScalar(size); hinge.add(e); return e; };
          const glow = ball(glowTex, 0xffa040, 1.4); glow.position.set(0, b.h * 0.42 + fh * 0.35, 0.15);
          const embers = Array.from({ length: 8 }, (_, k) => ({ s: ball(glowTex, 0xffa040, 0.09), ph: k / 8, dx: (k % 5 - 2) * 0.1 })), pops = Array.from({ length: 8 }, () => { const e = ball(sparkTex, 0xffffff, 0.1); e.visible = false; return { s: e, vx: 0, vy: 0, vz: 0 }; });
          // 火あかりと蛾（779-555）：地面の明るい輪が炎といっしょにゆれ、蛾が火のまわりを回る。火がはぜると、蛾はぱっと外へ逃げて、また寄ってくる
          const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xff9a48, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 })); pool.rotation.x = -Math.PI / 2; pool.scale.set(6.4, 4.6, 1); pool.position.copy(hinge.position).add(new THREE.Vector3(0, 0.025, 0.5)); parent.add(pool);
          const moths = [0, 1, 2].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mothTex, color: 0xd8c49c, depthWrite: false, transparent: true, fog: false })); sp.renderOrder = 1; hinge.add(sp); return { sp, ph: i * 2.1, r: 0.62 + i * 0.2, w: 1.5 + i * 0.45, y: b.h * 0.42 + fh * (0.75 + i * 0.22) }; });
          fires.push({ camp: { pool, moths, hinge }, tex: ft, frames: 8, embers, y0: b.h * 0.5, y1: fh * 1.7, w: b.w * 0.4, pops, fire: glow, cx: it.x + it.w / 2, cy: it.y + it.h, popT: -99, near: false });
          Object.assign(lightAt(0xff9a4a, 16, 7, 0.9, 0.7), { fire: true, glow });
        }
        const top = new THREE.Vector3(0, b.h * 0.42 + (DAY ? 0.15 : CAMP_FLAME * 0.95), 0.02).add(hinge.position);
        for (let i = 0; i < SMOKE_N; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: DAY ? 0xd8d4d0 : 0x8e94a6, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); parent.add(sp); smokes.push({ sp, root, up: hinge, p0: top.clone(), ph: i / SMOKE_N, sz: 0.45 }); }
      }
      if (((name === 'firewood' && townC) || (name === 'ne_sacks' && townC && !DAY) || name === 'haystack' || name === 'mossy-log') && !interior) { /* 干し草の山にも（779-567）。夜の交易通りの麦袋にも（779-656：袋の右はしから顔を出して、こぼれた麦のにおいをかぐ） */ // まきの山のねずみ（2026-12-10 自動改善）：ときどき、まきの山の右はしのすきまから、ねずみが顔を出してにおいをかぎ、また引っこむ。人が近いと出てこない
        const mh = 0.42 /* 0.3 では町のカメラで灰色の点だった */, mm = new THREE.Mesh(new THREE.PlaneGeometry(mh * 64 / 36, mh), new THREE.MeshBasicMaterial({ map: mouseTexR, color: DAY ? 0xffffff : name === 'ne_sacks' ? 0xd8d0e0 /* 麦袋のねずみは、0x8a8498 では黒いかたまりに見えた（779-657）。街灯の明かりの下なので明るめ */ : 0x8a8498, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); mm.visible = false; hinge.add(mm);
        if (name === 'mossy-log') { mm.renderOrder = 1; mm.scale.set(0.385, 0.7, 1); const uv = mm.geometry.attributes.uv; for (let i = 0; i < 4; i++) if (uv.getX(i) < 0.5) uv.setX(i, 0.45); pileMice.push({ m: mm, root, x0: b.w * 0.375, x1: b.w * 0.394, y: b.h * 0.275, ph: (b.x * 2.3) % 18 }); } /* 倒木（779-581）：穴は絵の中にあるので、絵のあとに、頭と前足だけを穴の中に描く */ else pileMice.push({ m: mm, root, x0: b.w * (townC ? 0.5 : 0.47) - mh * 0.3, x1: b.w * (townC ? 0.5 : 0.47) + mh * 0.25, y: (townC ? (townC.artH ?? b.h) * 0.08 : 0.04) + mh * 0.5, ph: (b.x * 2.3) % 18 }); // x0：右はしの丸太のかげ、x1：頭が出た所
      }
      if (name === 'signpost' && townC && DAY && !interior) { // 道しるべのかたつむり（2026-12-10 自動改善）：昼、つたのからまった柱を、かたつむりが1匹ゆっくりのぼる（50秒で下の板の下まで → 休む → 消えて、また下から）
        const sn = new THREE.Mesh(new THREE.PlaneGeometry(SNAIL_L, SNAIL_L * 0.62), new THREE.MeshBasicMaterial({ map: snailTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false, opacity: 0 })); sn.rotation.z = Math.PI / 2; /* 頭を上へ */ sn.renderOrder = 1; hinge.add(sn);
        snails.push({ m: sn, root, x: b.w * 0.02, y0: (townC.artH ?? b.h) * 0.1, y1: (townC.artH ?? b.h) * 0.36, ph: (b.x * 3.1) % 50 });
      }
      if (it.art === 'stall_bread.webp' && DAY) [0.23, 0.46, 0.73].forEach((u, n) => { // 焼きたてパンの湯気（2026-12-10 自動改善）：昼、パン屋の屋台の3つのかごから、うすい湯気がゆらゆら上がる（串焼きの湯気と同じしくみ。夜は出さない）
        const p0 = new THREE.Vector3((u - 0.5) * b.w, 0.47 * b.h, 0.15);
        for (let i = 0; i < 2; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(p0); hinge.add(sp); steams.push({ sp, root, p0, ph: i / 2 + n * 0.29, s: 0.75, op: 1.4, up: hinge, fadeM: mesh.material }); }
      });
      if (name === 'bench' && townC && DAY && !interior && /^norn-/.test(map?.id || '') && !roofCats.some((q) => q.root === root && q.bench) /* 1つの地図に1匹（2026-12-10 見回り：北門前・王道で、同じねこが同じポーズで3つのベンチにいて、コピーに見えた） */) { // ベンチのねこ（2026-12-10 自動改善）：昼、町のベンチの右はしの座る板の上に、ねこが1匹すわってひなたぼっこ。14秒に1回、前足で顔を洗う（屋根のねこと同じ動き）
        const ch = 0.7, cm = new THREE.Mesh(new THREE.PlaneGeometry(ch, ch), new THREE.MeshBasicMaterial({ map: catTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        cm.position.set(b.w * 0.28, (townC.artH ?? b.h) * BENCH_SEAT + ch * ROOF_CAT_FOOT, 0.05); hinge.add(cm);
        const tl = new THREE.Group(), tm = new THREE.Mesh(new THREE.PlaneGeometry(ch * 0.39, ch * 0.58), new THREE.MeshBasicMaterial({ map: catTailTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); tm.position.y = ch * 0.29; tl.add(tm); // しっぽ（779-401）：体のうしろ、右下の根もとを軸にゆっくり左右にふる（町を歩くねこと同じ絵）
        tl.position.set(cm.position.x + ch * 0.22, cm.position.y - ch * 0.5 + 0.03, 0.045); hinge.add(tl);
        roofCats.push({ m: cm, ey: null, tl, root, ph: (b.x * 1.9) % 14, bench: { x0: cm.position.x, y0: cm.position.y, tx: tl.position.x, ty: tl.position.y, away: false, t: -99, far: 0 } });
      }
      if (name === 'witch-house') { // 煙突のけむり（2026-12-06 自動改善）：森の奥の家の煙突から、うすいけむりがゆらゆら上がって消える（人が住んでいる家のしるし）
        const top = new THREE.Vector3(b.w * SMOKE_X, b.h * SMOKE_Y, -0.05).add(hinge.position);
        if (DAY) { const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfffaf0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); gs.visible = false; hinge.add(gs); // 昼の窓ガラスのきらめき（2026-12-10 自動改善）：日の光が窓ガラスに当たって、ときどきどこかの窓の右上が「きらっ」と光る（ビンの光りと同じしくみ）
          glasses.push({ sp: gs, root, at: WITCH_LIGHTS.filter((w) => !w[3]).map(([px, py, sz]) => [(px - 0.5 + sz * 0.25) * b.w, (1 - py + sz * 0.3) * b.h, 0.3]), ph: (b.x * 1.1) % 7, big: 2.2 }); }
        if (!DAY) for (const [px, py, sz, lamp] of WITCH_LIGHTS) { // 夜は窓とランプにあたたかい明かり（2026-12-06 自動改善）：家の絵の窓・ランプの位置（絵の幅・高さの割合）に、やわらかい光をのせる
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: lamp ? 0xffc46a : 0xffa850, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
          const p0 = new THREE.Vector3((px - 0.5) * b.w, (1 - py) * b.h, 0.02).add(hinge.position); sp.position.copy(p0); parent.add(sp); winGlows.push({ sp, root, p0, sz: sz * b.w, lamp, ph: px * 7 + py * 3 });
          if (py > 0.5) { // 下の窓とランプは、家の前の地面にも明かりがこぼれる（2026-12-06 自動改善）
            const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffa850, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
            pool.rotation.x = -Math.PI / 2; pool.scale.set(sz * b.w * 2.8, sz * b.w * 2.4, 1); pool.position.set(p0.x, 0.03, hinge.position.z + 2.4); /* 家の前の鉢植えと石の土台のうしろにかくれないよう、道まで出す */ parent.add(pool); winGlows.push({ sp: pool, root, up: hinge, p0: null, sz: 0, lamp, ph: px * 7 + py * 3 });
          }
        }
        for (let i = 0; i < SMOKE_N; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: DAY ? 0x5e5854 : 0xb4bac8, /* 昼の森の背景は白っぽく、白いけむりは溶けて見えなかった。昼は灰色 */ fog: false, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(top); parent.add(sp); smokes.push({ sp, root, up: hinge, p0: top.clone(), ph: i / SMOKE_N }); }
      }
      if (name === 'well' && !interior) { // 井戸のわきの水たまり（2026-12-10 自動改善）：くみ上げた水がこぼれた小さな水たまり。空（夜は暗い空）がうつり、ときどき、つるべのしずくが落ちて波の輪が広がる
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), new THREE.MeshBasicMaterial({ map: puddleTex, color: DAY ? 0x9cb4cc : 0x2a2c38 /* 夜：0x4a5a78 はあざやかな青に見えた。暗い水面に */, transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        pm.rotation.x = -Math.PI / 2; pm.position.set(b.w * 0.3, 0.025, 0.32); /* 0.42・0.55 では井戸からはなれて見えた */ pm.renderOrder = -1; hinge.add(pm);
        const rg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: rippleTex, color: DAY ? 0xffffff : 0xb8c8e8, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); rg.rotation.x = -Math.PI / 2; rg.position.set(b.w * 0.3 - 0.1, 0.03, 0.3); rg.renderOrder = 0; /* 水たまり（-1）の後にぬる。同じ順だと水たまりにかくれた */ hinge.add(rg);
        let gl = null; if (!DAY) { gl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.75), new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffb860, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); gl.rotation.x = -Math.PI / 2; gl.position.set(b.w * 0.3 + 0.18, 0.03, 0.3); gl.renderOrder = 0; hinge.add(gl); } // 夜：街灯や窓のあかりが水面にうつる、たてに長いだいだいの光（779-396）。ゆらゆら
        const dr = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2) /* 0.11 では広場のカメラで3ピクセルほど */, new THREE.MeshBasicMaterial({ map: dropTex, color: DAY ? 0xe4f2ff : 0x9aaccc, transparent: true, depthWrite: false, fog: false })); dr.position.set(b.w * 0.3 - 0.1, (townC?.artH ?? b.h) * 0.27, 0.34); dr.visible = false; dr.renderOrder = 1; hinge.add(dr); /* 石のふちのしずく（2026-12-10 779-427）：ぬれた井戸の石のふちに、しずくがふくらんで、ぽとんと水たまりに落ちる。落ちたときに波の輪が広がる */
        puddles.push({ pm, rg, gl, dr, y0: (townC?.artH ?? b.h) * 0.27, root, ph: (b.x * 1.3) % 5 });
        if (!DAY) { const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.61) /* 0.42 では村のカメラで5ピクセルほどしかなかった */, new THREE.MeshBasicMaterial({ map: frogTex[0], color: 0x9aa49a /* 0xc4ccc4 では夜の広場で明るい緑がうき上がった（2026-12-10） */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); fm.position.set(b.w * 0.3 - 0.35, 0.27, 0.36); hinge.add(fm); frogs.push({ m: fm, root, x0: fm.position.x, ph: (b.x * 1.7) % 9 }); } // 夜の水たまりのかえる（2026-12-10 自動改善）：水たまりの左のふちに、かえるが1匹。のどをふくらませて鳴き、ときどきその場で小さくはねる（コードの絵のつなぎ）
      }
      if (name === 'garden_flower_lavender' && DAY && !interior && Math.round(it.x + it.y) % 2 === 0 /* 2本に1匹（779-620：東の草原のアーチの前の列で、8匹もいてにぎやかすぎた） */) { // ラベンダーのみつばち（779-616）：昼、ラベンダーのまわりを、みつばちが1匹ぶんぶん飛び、ときどき花穂にとまる（花屋のみつばちと同じ動き）
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: beeTex[0], fog: false, depthWrite: false, transparent: true })); sp.scale.set(0.44, 0.33, 1); sp.renderOrder = 1; hinge.add(sp);
        bees.push({ sp, root, cx: 0, cy: b.h * 0.6, rx: Math.max(0.3, b.w * 0.4), ph: (it.x * 2.3 + it.y * 1.1) % 9 });
      }
      if (name === 'flower-stall' && DAY && !interior) for (let k = 0; k < 2; k++) { // 花屋のみつばち（2026-12-10 自動改善）：昼、花屋の花のまわりを、みつばちが2匹ぶんぶん飛びまわり、ときどき花にとまる
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: beeTex[0], fog: false, depthWrite: false, transparent: true })); sp.scale.set(0.44, 0.33, 1); /* 0.3 ではふつうのカメラで見えなかった */ sp.renderOrder = 1; hinge.add(sp);
        bees.push({ sp, root, cx: (k ? 0.18 : -0.2) * b.w, cy: b.h * 0.3, rx: b.w * 0.22, ph: k * 4.1 + (b.x % 7) });
      }
      if ((name === 'kardia-great-gate' || name === 'gastel-great-gate') && townC && DAY && !interior) for (const [k, u, v] of GATE_PIGEONS) { // 大門の鳩（2026-12-10 自動改善）：昼、王道の大門の塔のでっぱりに鳩が3羽。ときどき首を下げ、向きを変える（屋根の鳩と同じ動き）
        const aH = townC.artH ?? b.h, bh = 0.62, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: PIGEON_DAY, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set((u - 0.5) * b.w, aH * (1 - v) + bh * 0.42, 0.35); /* 0.06 では下の2羽が門の絵（深さを書く）のうしろにかくれた */ hinge.add(bm); roofBirds.push({ m: bm, root, ph: (b.x * 2.9 + k * 5.3) % 17, dir: k === 1 ? -1 : 1 });
      }
      if (name === 'notice-board' && !interior) { // めくれるはり紙（2026-12-10 自動改善）：掲示板の右下に、上だけピンでとめたはり紙が1枚。ときどき風が吹くと、下のはしがめくれ上がって、ぱたぱたして、もどる
        const aH = townC?.artH ?? b.h, pv = new THREE.Group(), pm = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshBasicMaterial({ map: paperTex, color: DAY ? 0xffffff : 0x8a8478, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        pm.position.y = -0.21; pv.add(pm); pv.position.set(b.w * 0.2, aH * 0.62, 0.12); hinge.add(pv); papers.push({ pv, pm, root, ph: (b.x * 1.9) % 7, c: DAY ? 0.84 : 0.54 }); /* 1 では掲示板の絵より明るく浮いた */
      }
      if (name === 'trough' && DAY && !interior) { // 水おけのトンボ（2026-12-10 自動改善）：昼、水おけの上に、トンボが1匹。空中に止まるように浮かび、ときどき、すっと別の場所へ動く
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dragonflyTex, depthWrite: false, transparent: true, alphaTest: 0.05, fog: false })); sp.scale.set(0.75, 0.75, 1); /* 0.6 では細い線に見えた */ hinge.add(sp);
        dragonflies.push({ sp, root, w: b.w, y: b.h + 0.3, ph: (b.x * 2.3) % 8 });
      }
      if (name === 'trough' && DAY && !interior && /^norn-/.test(map?.id || '')) { // 水おけの鳩（2026-12-10 自動改善）：昼の町の水おけのふちの左はしに、鳩が1羽。ときどき首を下げて水をのみ、向きを変える（屋根の鳩と同じ動き）
        const bh = 0.6 /* 0.42 では灰色の石の上でとけた */, bm = new THREE.Mesh(new THREE.PlaneGeometry(bh * 4 / 3, bh), new THREE.MeshBasicMaterial({ map: pigeonTex, color: PIGEON_DAY, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        bm.position.set(-b.w * 0.3, b.h * TROUGH_RIM + bh * 0.42, 0.12); hinge.add(bm); roofBirds.push({ m: bm, root, ph: (b.x * 2.9) % 17, dir: 1 });
      }
      if (name === 'trough' || name === 'well' || name === 'garden_well') { // 水面のきらめき（2026-12-06 自動改善）：水おけ・井戸の水の上で、小さな光がちらちら光っては消える
        const n = name === 'trough' ? 4 : 3, wy = b.h * (name === 'trough' ? GLINT_TROUGH : GLINT_WELL), ww = b.w * (name === 'trough' ? 0.52 : 0.2), gw = name === 'trough' ? b.w * 0.26 : b.w * 0.24, gh = name === 'trough' ? b.h * 0.15 : b.h * 0.06; /* 水面の見える広さに合わせた、ひらたい光（十字の星は記号のように見えた。779-589） */
        for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: rippleGlowTex[i % 2], color: DAY ? 0xffffff : 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); sp.position.copy(hinge.position).add(new THREE.Vector3((i / Math.max(1, n - 1) - 0.5) * ww, wy, 0.12)); parent.add(sp); glints.push({ sp, w: gw * (name === 'trough' ? 1 : 0.7 + 0.3 * i), h: gh, op: name === 'trough' ? 1 : [0.5, 0.28, 0.4][i], /* 井戸は暗い水なので、そろった強い光は白い石に見えた */ root, up: hinge, ph: i * 1.7 + b.x, p0: sp.position.clone(), fadeM: mesh.material }); }
      }
    }
    delayOf = riseDelayFn(boards.map((b) => b.z));
    { const n = lights.filter((l) => l.far).length; lampPool = Array.from({ length: n > 4 ? 8 : n ? 4 : 0 }, () => { const P = new THREE.PointLight(0xffffff, 0, 6.5, 1.6); root.add(P); return { P, l: /** @type {any} */ (null), w: 0 }; }); }
    lights.filter((l) => l.street).sort((a, c) => c.z - a.z).forEach((l, i) => { l.street.delay = 0.25 + i * 0.28; }); // 手前（z が大きい）から順に
  }

  // 50人のちび絵は、あとから読む（src/data.js）。まだ読めていなければ借りていた絵で作り、読めたら作り直す（waitOwn）
  const ownReady = (/** @type {string} */ id) => { const c = (assets.ledger.cast || []).find((p) => p.id === id); return !c?.fallback || !!(assets.images[c.walk] && assets.images[c.idle] && (!c.sit || assets.images[c.sit])); };
  function actorMesh(id) {
    if (ownReady(id)) return actorMesh0(id);
    const am = actorMesh0((assets.ledger.cast || []).find((p) => p.id === id).fallback); if (am) am.waitOwn = id; return am;
  }
  /** いまの舞台の人の絵（歩き・立ち・座り）。張っていない姿の絵も、舞台を替える時に片づける @type {any[]} */ let castTex = [];
  /** 人の絵の元（1枚の絵につき1つ）。みんなはその写しを使い、画面側の絵はいっしょに使う。前は同じ絵の町の人でも1人ずつ、地図を移るたびに全部送り直していた（1枚20〜30ms・約12MB。2026-12-09 重さの点検） @type {Map<any, any>} */ const castHold = new Map();
  const castLook = (/** @type {any} */ t, /** @type {boolean} */ smooth) => { t.colorSpace = THREE.SRGBColorSpace; if (smooth) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; } else { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } return t; };
  const holdCast = (/** @type {any} */ img, smooth = false) => {
    let t = castHold.get(img); if (t) return t;
    t = castLook(new THREE.Texture(img), smooth); t.needsUpdate = true; castHold.set(img, t); return t;
  };
  /** 元の絵をいっしょに使う写し。clone() と needsUpdate は「絵を送り直す」印がつくので使わず、版だけ上げる @param {any} h */
  const shareCast = (h, smooth = false) => { const t = new THREE.Texture(); t.source = h.source; castLook(t, smooth); t.version++; castTex.push(t); return t; };
  /** この地図ですぐ使う人の絵（隊と歩く人は歩き・立ち、立っている人は立ち） @param {string[]} party @param {any} m */
  function castOf(party, m) {
    const out = new Map(), all = [...(assets.ledger.party || []), ...(assets.ledger.cast || [])];
    const add = (/** @type {string} */ id, /** @type {string[]} */ keys) => {
      if (!ownReady(id)) id = all.find((p) => p.id === id).fallback;
      const pe = all.find((p) => p.id === id), byId = (/** @type {string} */ x) => assets.ledger.assets.find((/** @type {any} */ a) => a.id === x), we = pe && byId(pe.walk); if (we?.style !== 'chibi') return;
      for (const k of keys) { const e = byId(pe[k]), im = e && assets.images[e.id], f = e?.frame || we.frame; if (im) out.set(toneSheet(id, im, f[1], we.artScale ? f[0] : 0), !!we.artScale); }
    };
    for (const id of party) add(id, ['walk', 'idle']);
    for (const w of m.walkers || []) if (w.sprite) add(w.sprite, ['walk', 'idle']);
    for (const n of [...(m.npcs || []), ...(m.stage?.npcs || [])]) if (n.sprite && !n.showWhen && !n.scene) add(n.sprite, ['idle']);
    return out;
  }
  /** いまの隊（次の地図でも使う） @type {string[]} */ let castParty = [];
  function actorMesh0(id) {
    // デフォルメの歩きのドット絵（台帳の style: chibi）があれば、4方向×4コマのシートで歩かせる（2026-11-22 ナハトから）
    const pe = [...(assets.ledger.party || []), ...(assets.ledger.cast || [])].find((p) => p.id === id), byId = (x) => assets.ledger.assets.find((a) => a.id === x);
    const we = pe && byId(pe.walk), ie = pe && byId(pe.idle);
    if (we?.style === 'chibi' && assets.images[we.id] && assets.images[ie?.id]) {
      const art = we.artScale || 0; // ?chara=art：元の絵（なめらかに拡大縮小する）
      const mk = (img, smooth = false) => shareCast(holdCast(img, smooth), smooth);
      const walkT = mk(toneSheet(id, assets.images[we.id], we.frame[1], art ? we.frame[0] : 0), !!art), idleT = mk(toneSheet(id, assets.images[ie.id], (ie.frame || we.frame)[1], art ? (ie.frame || we.frame)[0] : 0), !!art);
      const [fw, fh] = we.frame, h = fh * DOT / (art || 1), w = h * fw / fh; // ドットの大きさはみんな同じ（DOT）。絵の高さで背の高さが決まる（フレアは小柄）
      const mesh = boardMesh(walkT, w, h); fillMaterial(mesh.material, walkT); if (!DAY && !interior) warmMaterial(mesh.material); mesh.position.y = h / 2 - (fh - we.anchor[1]) / fh * h; // 足の裏（anchor）を地面に
      const hinge = new THREE.Group(); hinge.add(mesh); root.add(hinge);
      // 顔の層（2026-11-22 作者の案「顔の部分だけ別のレイヤに。表情も変えられる」）：体の上に、顔のマスを重ねて描く。背中では出さない
      const fe = pe.faces && byId(pe.faces);
      let face = null;
      if (fe && assets.images[fe.id] && !art) { // 元の絵には顔が描いてあるので、顔の層は重ねない
        const ft = mk(toneSheet(id, assets.images[fe.id], 1)), [cw, ch] = fe.cell; // 顔のレイヤーの前髪も髪と同じ色に（fh=1：ぜんぶ髪あつかい。肌はもともと変えない）（2026-11-23 作者「顔のレイヤーも黒にしないと」）
        const fm = new THREE.Mesh(new THREE.PlaneGeometry(w * cw / fw, h * ch / fh), fillMaterial(new THREE.MeshStandardMaterial({ map: ft, transparent: true, alphaTest: 0.35, roughness: 1, side: THREE.DoubleSide }), ft));
        if (!DAY && !interior) warmMaterial(fm.material, 0.5, 0.7); hinge.add(fm); face = { e: fe, t: ft, mesh: fm, w, h, fw, fh };
      }
      // 座り姿（2026-11-24 美術・演出室の座り姿をドット絵化）：あれば sheet.sit
      const se = pe.sit && byId(pe.sit), sit = se && assets.images[se.id] ? { e: se, t: mk(toneSheet(id, assets.images[se.id], se.frame[1], se.artScale ? se.frame[0] : 0), !!se.artScale) } : null; // ?chara=art の座り姿はなめらかに
      return { hinge, mesh, face, sheet: { walk: { e: we, t: walkT }, idle: { e: ie, t: idleT }, sit } };
    }
    const base = flutter[id]; if (!base) return null;
    const t = base.clone(); t.needsUpdate = true; t.repeat.set(1 / FLUTTER_FRAMES, 1);
    const mesh = boardMesh(t, ACTOR_SIZE, ACTOR_SIZE); fillMaterial(mesh.material, t); const hinge = new THREE.Group(); hinge.add(mesh); root.add(hinge);
    return { hinge, mesh, tex: t, off: Object.keys(actors).length * 3 };
  }

  /** 出入口のしるし（2026-11-22 作者「入口の前の地面を少し明るくするとわかる／入るところも壁に沿って影が少しだけあるとわかるかな」）：
   * 入口の手前のマスの地面にやわらかい明るい丸、入口のマスには壁ぎわから手前へ薄れる影の帯 */
  function buildExitMarks() {
    const V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const glowT = texOf(canvas(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,214,140,.5)'); gr.addColorStop(0.55, 'rgba(255,200,120,.24)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); /* 石畳が淡いので、白ではなく暖かい色で（白は見えなかった） */ g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const edgeT = texOf(canvas(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,224,150,.9)'); gr.addColorStop(0.35, 'rgba(255,206,120,.4)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const sx = g.createLinearGradient(0, 0, w, 0); sx.addColorStop(0, 'rgba(0,0,0,1)'); sx.addColorStop(0.15, 'rgba(0,0,0,0)'); sx.addColorStop(0.85, 'rgba(0,0,0,0)'); sx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = sx; g.fillRect(0, 0, w, h); })); // はしに沿う光：上（はしの側）が明るく、両はしは薄れる
    const shadeT = texOf(canvas(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(10,6,4,.6)'); gr.addColorStop(1, 'rgba(10,6,4,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const shadeInT = texOf(canvas(64, 64, (g, w, h) => { g.drawImage(shadeT.image, 0, 0); const sx = g.createLinearGradient(0, 0, w, 0); sx.addColorStop(0, 'rgba(0,0,0,1)'); sx.addColorStop(0.25, 'rgba(0,0,0,0)'); sx.addColorStop(0.75, 'rgba(0,0,0,0)'); sx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = sx; g.fillRect(0, 0, w, h); }));
    // 明るい丸は「足す」まぜ方（ふつうのまぜ方だと、白っぽい石畳の上では暖かい色がかえって暗く見えた）
    const decal = (tex, w, d, x, z, rotY, add = false, lift = 0.12, op = 1) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = rotY; m.renderOrder = 1;
      const y = heightOf(map, Math.floor(x), Math.floor(z)) * HU + lift;
      if (pages) { const parent = x < map.width / 2 ? pages.left : pages.right; m.position.set(x - map.width / 2, y + 0.01, z - map.height / 2); parent.add(m); }
      else { m.position.set(x, y, z); root.add(m); }
      return m;
    };
    // 地面に寝かせて敷く絵（2026-11-29 魔女の庭の飛び石。地図の stage.groundDecals：{board, x, z, w, d, rot}。絵は townArt.boards の名前で読む）。
    // 前は地面の絵に描きこむ形で試して、出たり出なかったりした。ここでは出口の光と同じく、地面の少し上に薄い板を寝かせる
    /* 足跡（draw: 'steps'。第1章 v07 CH1-04B「足跡がある。小道の奥へ続いてるな」。2026-12-06）：靴の跡を左右ちがいに2つ */
    /* 美術室の足跡の絵（pixel/元絵/第1章_森の足跡_v01/forest_steps.png を 256×512 の webp に。2026-12-06。絵の上＝進む向き） */
    const stepsT = new THREE.TextureLoader().load('assets/forest/forest_steps.webp'); stepsT.colorSpace = THREE.SRGBColorSpace;
    for (const g of map.stage?.groundDecals || []) {
      if (g.draw === 'steps') { decal(stepsT, g.w || 0.7, g.d || 1.4, g.x, g.z, g.rot || 0); continue; }
      const im = TOWN_IMG?.[map.stage.townArt?.boards?.[g.board]]; if (!im) continue;
      const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      const st = decal(t, g.w, g.d, g.x, g.z, g.rot || 0); st.material.color.set(DAY ? 0xd8d0c4 : 0x7c726a); // 光を受けない板なので、地面の明るさに合わせる（2026-12-08：夜の飛び石が真っ白だった）
    }
    for (const g of map.stage?.ponds || []) ponds.push(makePond(g)); // 小さな池（779-559）：{x, z（まん中）, w, d}
    exitLit = []; const exitGlow = (/** @type {[any, number, number, number, number, number, boolean, number, number]} */ ...a) => { exitLit.push({ m: decal(...a), op: a[8], z: a[4] }); };
    for (const e of map.exits || []) {
      const v = V[e.dir]; if (!v) continue;
      // 広い出入口（span）：明るい丸は入口の幅いっぱいにのばす（2026-11-22 作者「ひろくしたら光もひろく」）
      const n = e.span || 1, vert = e.dir === 'left' || e.dir === 'right', mid = (n - 1) / 2;
      const ex = e.x + (vert ? 0 : mid), ey = e.y + (vert ? mid : 0); // 入口の真ん中
      const fx = ex - v[0], fy = ey - v[1]; // 入口の手前の列の真ん中
      const along = n + 1.2, rot = { up: 0, down: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[e.dir];
      const onEdge = e.effect !== 'nook-in' /* 建物の扉（草原の門の塔）は、はしにあっても道ではない */ && (e.x === 0 || e.y === 0 || e.x === map.width - 1 || e.y === map.height - 1);
      exitGlow(glowT, vert ? 2.2 : along, vert ? along : 2.2, fx + 0.5 - v[0] * 0.1, fy + 0.5 - v[1] * 0.1, 0, true, 0.12, DAY && onEdge ? 0.6 : 1);
      if (onEdge && !interior) { // ページのはしの出入口：はしに沿って光る帯（はしがいちばん明るく、内へ薄れる。作者「はしのほうに沿って光があるように」）
        const eo = DAY ? 0.26 : 0.85; // 昼は地面が明るいので弱く（2026-12-07：白く飛んで、石畳が見えなかった。12-08：土や草の出口はまだ白く飛んだので、もう半分に）
        exitGlow(edgeT, n + 0.6, 2.2, ex + 0.5 - v[0] * 0.6, ey + 0.5 - v[1] * 0.6, rot, true, 0.12, eo);
        const sd = Math.max(0.35, Math.min(1.8, (bookSize(map).BH - map.height) / 2)); if (e.dir === 'down') exitGlow(edgeT, n + 0.6, sd, ex + 0.5, ey + 1 + sd / 2, 0, true, 0.12, eo); /* sd：余白のない広場などは、紙のふちの細い帯だけ（長いと机の上に光が浮く） */ // 手前のはし：光がページの外の地面へも薄れながら続く（2026-12-07：はしでまっすぐ切れて見えた）
        const sw = Math.min(1.8, (bookSize(map).BW - map.width) / 2); if (vert && sw >= 1 && map.stage?.townArt) exitGlow(edgeT, n + 0.6, sw, ex + 0.5 + v[0] * (0.5 + sw / 2), ey + 0.5, -rot, true, 0.12, eo); // 地面が左右の余白へ続く地図（sideWash）：横の出口の光も、外の地面へ薄れながら続く（2026-12-09）
        // 奥へ続く道（2026-11-26 夜 サニー「続く感じにしたいんだよね」：森の道が奥の背景の前で行き止まりに見えた）：
        // 奥のはしの出入口に、小道の絵で「遠くへ細くなっていく道」を描いた板を、背景のすぐ手前に立てる（低いカメラから見ると地面の続きに見える）
        const pathIm = e.dir === 'up' && TOWN_IMG?.[TOWN_CFG?.ground?.path];
        if (pathIm) {
          const vw = n + 4, vh = 3.4, CW = 384, CH = Math.round(CW * vh / vw);
          const vc = canvas(CW, CH, (g, W, H) => {
            const road = canvas(W, H, (d) => { const p = d.createPattern(pathIm, 'repeat'); if (p) { p.setTransform(new DOMMatrix().scale(W / vw * 4 / pathIm.naturalWidth)); d.fillStyle = p; d.fillRect(0, 0, W, H); } });
            const mask = softCanvas(W, H, Math.round(W * 0.025), (d) => { // 下は出入口の幅いっぱい、上へいくほど細く、少し曲がって遠くへ
              const b0 = W * (2 / vw), b1 = W * (1 - 2 / vw), topY = H * 0.12, cx = W * 0.5 + W * 0.04;
              d.fillStyle = '#fff'; d.beginPath(); d.moveTo(b0 - W * 0.06, H); d.bezierCurveTo(b0 + W * 0.05, H * 0.55, cx - W * 0.05, H * 0.3, cx - W * 0.015, topY);
              d.lineTo(cx + W * 0.015, topY); d.bezierCurveTo(cx + W * 0.06, H * 0.3, b1 - W * 0.05, H * 0.55, b1 + W * 0.06, H); d.closePath(); d.fill();
            });
            const fadeUp = canvas(W, H, (d) => { const gr = d.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(0, 0, W, H); });
            g.drawImage(road, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.drawImage(fadeUp, 0, 0);
            g.globalCompositeOperation = 'source-atop'; const haze = g.createLinearGradient(0, H, 0, 0); haze.addColorStop(0, 'rgba(0,0,0,0)'); haze.addColorStop(1, DAY ? 'rgba(200,210,200,.45)' : 'rgba(14,18,32,.8)'); g.fillStyle = haze; g.fillRect(0, 0, W, H); // 遠くはかすむ
          });
          const vm = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh), new THREE.MeshBasicMaterial({ map: texOf(vc), transparent: true, depthWrite: false, fog: false, color: DAY ? 0xffffff : 0x4e4448 })); // 夜は地面の道と同じ暗さに（2026-12-08：昼の明るさのままで、森の前に白い三角が立って見えた。2026-12-11 森の見回り#6：0x8e7c74 でも、暗い森の絵の前でオレンジの三角に浮いたので、もっと暗く）
          vm.renderOrder = 1; vistas.push({ m: vm, root }); const vx = ex + 0.5, vz = 1.04, vy = vh / 2 - 0.02;
          if (pages) { (vx < map.width / 2 ? pages.left : pages.right).add(vm); vm.position.set(vx - map.width / 2, vy, vz - map.height / 2); } else { vm.position.set(vx, vy, vz); root.add(vm); }
        }
        continue;
      }
      if (interior && e.dir === 'down') continue; // ブックヌックの手前（開いた側）には壁が無い
      // 影の帯：入口のマスの、壁のある側（進む向きの先）から手前へ。幅は入口の左右1マスずつまで
      if (interior) decal(shadeInT, n + 0.6, 0.6, ex + 0.5 + v[0] * 0.2, ey + 0.5 + v[1] * 0.2, rot, false, 0.02); /* 中の戸口の影は床のすぐ上に、戸の幅だけ・両はしをぼかして（2026-12-07 自動改善：高さ 0.12 に3マスの帯が浮いて、戸のわきの壁の下に灰色のすき間のように見えた） */
      else { const sh = decal(shadeInT, n + 2, 0.6, ex + 0.5 + v[0] * 0.2, ey + 0.5 + v[1] * 0.2, rot), b = boards.find((/** @type {any} */ q) => q.door?.exit === e.id); if (b) b.door.shade = sh; else exitLit.push({ m: sh, op: 1, z: ey }); } // 外も両はしをぼかす。家の戸口の影は、家が透けたらいっしょに薄く（2026-12-07：地面に黒い帯だけ残っていた）
    }
  }

  /**
   * これから送る絵を、画面の外で先にほどく（2026-12-09 重さの点検）：img のまま送ると、送るたびにその場でほどき直して1枚10〜30ms止まる。ほどいた絵なら約2ms。
   * Chrome の仲間だけ（PC・Chromebook・Android）。iPhone は、ほどいた絵の上下の向きのあつかいを実機で確かめていないので、今までどおり。読めない絵・おそい絵も今までどおり送る
   * @param {any[]} seen @returns {Promise<{ ready: Map<any, any>, later: Set<any> }>} later＝次の回に回す絵
   */
  async function unpackArt(seen) {
    const out = new Map(), later = new Set(); if (!/Chrome\//.test(navigator.userAgent) || typeof createImageBitmap !== 'function') return { ready: out, later };
    const sent = (/** @type {any} */ t) => !!renderer.properties.get(t).__webglTexture, done = new Set([...castHold.values(), ...artHold].filter(sent).map((t) => t.source)), todo = new Set();
    for (const t of seen) { const im = t.source?.data; if (im instanceof HTMLImageElement && im.complete && im.naturalWidth * im.naturalHeight > 60000 && t.flipY && !t.premultiplyAlpha && !done.has(t.source) && !sent(t)) todo.add(t.source); }
    const list = /** @type {any[]} */ ([]); let late = false, px = 0; for (const src of todo) { if (px > 16e6) later.add(src); else { list.push(src); px += src.data.naturalWidth * src.data.naturalHeight; } }
    const one = async () => {
      for (let src = list.pop(); src && !late; src = list.pop()) try {
        const im = src.data, b = await createImageBitmap(await (await fetch(im.src, { cache: 'force-cache' })).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        if (late || b.width !== im.naturalWidth || b.height !== im.naturalHeight) b.close(); else out.set(src, b);
      } catch { /* 今までどおり送る */ }
    };
    await Promise.race([Promise.all([one(), one(), one(), one()]), new Promise((res) => setTimeout(res, 1200))]); late = true;
    return { ready: out, later };
  }
  /**
   * 先に準備（2026-11-23 作者「飛び出す様子をかくかくしたくない」）：板が起き上がる瞬間に、絵のほどき・GPUへの送りこみ・光の計算の組み立てが
   * 一度に来て 90〜120ms 止まっていた。マップを開くとき（表紙を待つ間・めくりの裏）に、見えていない板の分もまとめてすませる
   */
  async function warmUp() {
    scene.traverse((/** @type {any} */ o) => { if (o.isLight) o.layers.enable(1); }); // 灯りはキャラ（layer 1）も照らす
    /* あとから出る小さな絵（土ぼこり・鳥・光の粒など）の描き方も、ここで組み立てておく（もやのかかる・かからない × ふちを切る・切らない の4つ） */
    const early = [0, 1, 2, 3].map((k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, fog: k < 2, alphaTest: k % 2 ? 0.1 : 0 })); m.visible = false; scene.add(m); return m; });
    const t0 = performance.now(), seen = new Set(); for (const [im, smooth] of castOf(castParty, map)) seen.add(holdCast(im, smooth)); // 人の絵も先に（前は、舞台が出る最初のコマに集まって 0.15秒ほど止まっていた）
    scene.traverse((/** @type {any} */ o) => {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m) continue;
        for (const k of ['map', 'emissiveMap', 'bumpMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap']) {
          const t = m[k]; if (t?.isTexture && !seen.has(t)) seen.add(t);
        }
      }
    });
    // 絵を画面の側へ送るのは、1コマに少しずつ（123枚を一度に送ると0.2秒止まっていた。2026-11-23 作者「今もいったん止まって見えてしまう」）。合間に、取っておいた画面を描く
    let tb = performance.now(), sentPx = 0;
    for (let rest = [...seen]; rest.length;) { // ほどいた絵は重いので、約64MBずつ ほどく→送る→捨てる
    const { ready, later } = await unpackArt(rest), now = rest.filter((t) => !later.has(t.source)); rest = rest.filter((t) => later.has(t.source)); tb = performance.now();
    for (const t of now) { const b = ready.get(t.source), im = t.source?.data, fresh = !renderer.properties.get(t).__webglTexture; if (b) t.source.data = b; try { renderer.initTexture(t); } finally { if (b) t.source.data = im; } if (fresh && im) sentPx += (im.naturalWidth || im.width || 0) * (im.naturalHeight || im.height || 0); if (performance.now() - tb > 8 || sentPx > 1.5e6) { /* 送る時間だけでなく量でも区切る（779-806）：頼むのは一瞬でも、画面の側がまとめて受けて 0.1秒ほど止まっていた */ sentPx = 0; await new Promise((res) => requestAnimationFrame(() => res(undefined))); tb = performance.now(); } }
    for (const b of ready.values()) b.close();
    }
    await renderer.compileAsync(scene, camera); // 光の計算の組み立ては、待てるところで（並べて）すませる
    // ぼかすとき（いったん絵に描く）の描き方も先に準備：はじめてぼかすコマで、全部の描き方を組み直して引っかかっていた（2026-11-23 作者「今もいったん止まって見えてしまう」）
    renderer.setRenderTarget(blurRT[0]); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
    renderer.compile(blurScene, fadeCam); renderer.compile(blurOutScene, fadeCam); renderer.compile(veilScene, fadeCam); renderer.compile(holdScene, fadeCam);
    await gpuDone(); keepPrograms(); for (const m of early) { scene.remove(m); m.material.dispose(); }
    return { textures: seen.size, ms: Math.round(performance.now() - t0) };
  }
  /** 送った絵や描き方を画面の側（GPU）がさばき終わるまで、止めずに待つ（長くて1.5秒）。待たずに最初のコマを描くと、その中で 0.2〜0.3秒止まる（2026-12-09 重さの点検） */
  async function gpuDone() {
    const gl = /** @type {WebGL2RenderingContext} */ (renderer.getContext()), f = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return;
    gl.flush(); const t = performance.now();
    while (performance.now() - t < 1500 && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((res) => setTimeout(res, 8));
    gl.deleteSync(f);
  }
  /**
   * 描き方（シェーダー）を、地図を移っても取っておく（2026-12-09 重さの点検）：前の地図を片づけると描き方も捨てられ、移るたびに約30個を組み立て直していた。
   * 使う数に1つ足しておくと、three.js は捨てない。PROGRAMS_MAX をこえたら、いま使っていない古いものから捨てる。ShaderMaterial は作るたびに別の名前になり、取っておいても使えないので入れない
   */
  const heldPrograms = new Map(), PROGRAMS_MAX = TOUCH ? 100 : 260; let heldTurn = 0;
  function keepPrograms() {
    const all = /** @type {any[]} */ (renderer.info.programs || []); heldTurn++;
    for (const p of all) { if (!heldPrograms.has(p)) { if (p.type === 'ShaderMaterial' || p.type === 'RawShaderMaterial') continue; p.usedTimes++; heldPrograms.set(p, heldTurn); } else if (p.usedTimes > 1) heldPrograms.set(p, heldTurn); }
    for (const [p] of [...heldPrograms].sort((a, b) => a[1] - b[1])) {
      if (heldPrograms.size <= PROGRAMS_MAX) break;
      if (p.usedTimes > 1) continue;
      heldPrograms.delete(p); p.usedTimes = 0; const i = all.indexOf(p); if (i >= 0) { all[i] = all[all.length - 1]; all.pop(); } p.destroy();
    }
  }
  let lastWarm = { textures: 0, ms: 0 }, loading = false, /** @type {any} */ lastLoad = null;
  /**
   * きらきら光る所（2026-11-24 作者「きらきら光るオーブがあるところはアイテムが隠されているとかも」）：
   * 足もとの近くに、六角のオーブが3つ、ゆっくり回りながらまたたく。下にうすい光のたまり。調べて拾うと、すっと消える
   * @type {Map<string, {g:any, parts:any[], glow:any, fade:number, seed:number}>}
   */
  let sparkleObjs = new Map(), sparkleRoot = null;
  // きらっと光る星（2026-11-24 作者「オーブじゃなくて、きらきらひかるものにしてみようか目立たないから」）：細い十字の光と、まんなかの白い点
  const starTex = texOf(canvas(128, 128, (g, w, h) => {
    const c = w / 2; g.globalCompositeOperation = 'lighter';
    const core = g.createRadialGradient(c, c, 0, c, c, 22); core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(0.35, 'rgba(255,240,190,.8)'); core.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = core; g.fillRect(0, 0, w, h);
    for (const [len, wid, rot] of [[62, 5, 0], [62, 5, Math.PI / 2], [30, 3, Math.PI / 4], [30, 3, -Math.PI / 4]]) {
      g.save(); g.translate(c, c); g.rotate(rot); const gr = g.createLinearGradient(-len, 0, len, 0); gr.addColorStop(0, 'rgba(255,230,160,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(0, -wid, len, 0); g.quadraticCurveTo(0, wid, -len, 0); g.fill(); g.restore();
    }
  }));
  // イベントが始まる所のしるし（2026-11-25 サニー「イベントが始まるところにはしるしを」）：金色の菱形（中に白い小さな菱形）を、町の人なら頭の上、物なら少し上に浮かべ、ゆっくり上下させる
  // しるしは羽根ペン（2026-11-30 サニー「クエストのフィールドアイコンも同じ羽根ペンに。金の羽根ペンがメインクエスト、白がサブクエスト」。前は金色の菱形）。ペン先が下の相手を指す
  // 絵は美術・演出室の羽根ペン（メニュー_手記の札_v01・provisional。色は tools/make-quest-art.py で金・白に）。うしろに淡い光を敷いて、夜の町でも見えるように。絵が読めるまでは光だけ
  const quillTex = (/** @type {string} */ src, /** @type {string} */ glowC) => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')); /* 779-585 で羽のすじを濃くしたが、前の明るい羽ペンに戻した（2026-12-16 サニー「羽ペンは前のほうがよかった」） */
    const glow = g.createRadialGradient(64, 64, 6, 64, 64, 62); glow.addColorStop(0, glowC); glow.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const im = new Image(); im.onload = () => { /* 濃い影の縁どり：明るい宿の前・屋台の灯りの前でも羽根ペンの形が分かるように（2026-12-02。前は淡くて背景にとけ、オットーの印が見えなかった） */ g.save(); g.shadowColor = 'rgba(20,10,0,.9)'; g.shadowBlur = 6; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { g.shadowOffsetX = dx; g.shadowOffsetY = dy; g.drawImage(im, 10, 10, 108, 108); } g.restore(); g.drawImage(im, 10, 10, 108, 108); t.needsUpdate = true; }; im.src = src;
    return t;
  };
  const markTexMain = quillTex('assets/ui/menu/quest_quill_main.webp', 'rgba(255,214,120,.6)'); // 金：メインクエスト
  const markTexSub = quillTex('assets/ui/menu/quest_quill_sub.webp', 'rgba(230,238,255,.55)'); // 白：サブクエスト
  /* 店の人のしるし：その店の看板の絵（2026-12-01。羽根ペンより小さく、淡い光なし） */
  const SHOP_TEX = {}; const shopMarkTex = (/** @type {string} */ src) => SHOP_TEX[src] || (SHOP_TEX[src] = (() => { const x = loader.load(src); x.colorSpace = THREE.SRGBColorSpace; return x; })());
  let markObjs = new Map(), markRoot = null;
  // 頭の上の吹き出し（2026-11-26 美術・演出室 ART-NIGHT-EMOTE、assets/ui/balloon_*.webp。256角、尻尾の先 (115,227) を頭の上に合わせる）。
  // 大きさは約0.9マス（画面で48px前後の目安）。出るときに少しはずみ、終わりに薄くなって消える。会話が終わる・マップが変わると field が消す
  const EMOTE_TEX = {}; const emoteTex = (/** @type {string} */ t) => EMOTE_TEX[t] || (EMOTE_TEX[t] = (() => { const x = loader.load(`assets/ui/balloon_${t}.webp`); x.colorSpace = THREE.SRGBColorSpace; return x; })());
  let emoteObjs = new Map(), emoteRoot = null; const EMO = 0.9;
  function updateEmotes(/** @type {{id:string,type:string,p:number,x:number,y:number,h?:number}[]} */ list, show = true) {
    if (emoteRoot !== root) { emoteObjs = new Map(); emoteRoot = root; }
    if (!root || !map) return;
    const want = new Set(list.map((e) => e.id + ':' + e.type));
    for (const [k, o] of emoteObjs) if (!want.has(k)) { root.remove(o); o.material.dispose(); emoteObjs.delete(k); }
    for (const e of list) {
      const k = e.id + ':' + e.type; let sp = emoteObjs.get(k);
      if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex(e.type), transparent: true, depthWrite: false, depthTest: false })); sp.renderOrder = 20; root.add(sp); emoteObjs.set(k, sp); }
      const pop = e.p < 0.08 ? 0.6 + 0.4 * Math.sin(e.p / 0.08 * Math.PI / 2) * 1.12 : 1, fade = e.p > 0.85 ? (1 - e.p) / 0.15 : 1, sc = EMO * pop;
      const head = heightOf(map, Math.round(e.x), Math.round(e.y)) * HU + (e.h ?? CHIBI_H) + 0.05;
      sp.scale.set(sc, sc, 1); sp.position.set(e.x + 0.5 + (128 - 115) / 256 * sc, head + (227 - 128) / 256 * sc, e.y + 0.6); // 尻尾の先が頭の上に来るように
      sp.material.opacity = fade; sp.visible = show;
    }
  }
  const markV = new THREE.Vector3(), markB = new THREE.Vector3(), markC = new THREE.Vector3();
  function updateMarks(/** @type {{id:string,x:number,y:number,npc:boolean,main?:boolean,shop?:string}[]} */ list, /** @type {number} */ now, show = true, /** @type {{x:number,y:number}[]} */ actors = [], talk = false) {
    if (markRoot !== root) { markObjs = new Map(); markRoot = root; }
    if (!root || !map) return;
    const want = new Set(list.map((m) => m.id));
    for (const m of list) {
      if (markObjs.has(m.id)) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.shop ? shopMarkTex(m.shop) : m.main ? markTexMain : markTexSub, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.set(m.shop ? .62 : 1, m.shop ? .62 : 1, 1); /* 羽根ペン .8→1（2026-12-02） */ sp.renderOrder = 2; /* 地面に寝かせた絵（足跡・出口の光。renderOrder 1）より後に描く。前は足跡が羽根ペンの上に出た（2026-12-06 サニー「羽根ペンより足跡の方がうえになってる？」） */
      const baseY = heightOf(map, m.x, m.y) * HU + (m.npc ? CHIBI_H + .55 : 1.6);
      sp.position.set(m.x + .5, baseY, m.y + .55); root.add(sp); markObjs.set(m.id, { sp, baseY, fade: 0, ph: (m.x * 1.7 + m.y) % 6.28, x: m.x, y: m.y, npc: m.npc, lift: 0, size: m.shop ? .62 : 1, dim: 1 });
    }
    // 手前のしるしが大きく映って、主人公を隠していた（2026-12-07 自動改善）。bodies＝主人公・仲間の、画面の上での場所（頭・足もと）
    camera.getWorldPosition(markC);
    const bodies = actors.map((a) => { const y = heightOf(map, Math.round(a.x), Math.round(a.y)) * HU, at = (/** @type {number} */ h) => root.localToWorld(markB.set(a.x + .5, y + h, a.y + .5)); const dist = at(CHIBI_H / 2).distanceTo(markC), t = at(CHIBI_H).project(camera).clone(), b = at(0).project(camera).clone(); return { dist, x: (t.x + b.x) / 2, top: t.y, bottom: b.y }; });
    for (const [id, o] of markObjs) {
      const on = want.has(id); o.fade = Math.max(0, Math.min(1, o.fade + (on ? .05 : -.08)));
      if (!on && o.fade <= 0) { root.remove(o.sp); o.sp.material.dispose(); markObjs.delete(id); continue; }
      /* 主人公・仲間がしるしのマスか、その1マス奥に立つと、羽根ペンが顔に重なった（2026-12-05 自動改善：森の帰り道の印がヴォルトの顔の上に）。頭の上までふわっと上げる */
      const on2 = !o.npc && actors.some((a) => Math.abs(a.x - o.x) < .8 && a.y - o.y > -1.3 && a.y - o.y < .8); /* 同じマスか、1マス奥（手前の羽根ペンが顔にかかる） */ o.lift += ((on2 ? CHIBI_H + .55 - 1.6 : 0) - o.lift) * .12;
      o.sp.position.y = o.baseY + o.lift + Math.sin(now * 2.2 + o.ph) * .12;
      // 主人公より手前にあっても、主人公の所にあるときより大きくは映さない。後ろの人に重なるあいだは、ほとんど消す（.35 では顔に汚れのように残った）。離れるとまた出る
      const dist = o.sp.getWorldPosition(markV).distanceTo(markC), k = bodies.length ? Math.max(.4, Math.min(1, dist / bodies[0].dist)) : 1; o.sp.scale.set(o.size * k, o.size * k, 1);
      const halfY = o.size * k / 2 * camera.projectionMatrix.elements[5] / Math.max(dist, .1), halfX = halfY / camera.aspect; markV.project(camera);
      const over = bodies.some((b) => b.dist > dist + .2 && Math.abs(b.x - markV.x) < halfX + (b.top - b.bottom) * .22 / camera.aspect && markV.y - halfY * .7 < b.top && markV.y + halfY * .7 > b.bottom);
      o.dim += ((talk ? 0 : over ? .08 : 1) - o.dim) * (talk ? .25 : .12); /* talk：会話のあいだは、しるしと店の看板を消す（ふきだしに重なり、息をひそめる場面でも大きく浮いていた。2026-12-09 自動改善） */ o.sp.visible = show; o.sp.material.opacity = o.fade * o.dim;
    }
  }
  const FAR_GLOW = 0.4; /* 遠いきらめきはひかえめに、2〜6マスで明るくなる（2026-12-31 改善案A11） */
  function updateSparkles(/** @type {{id:string,x:number,y:number}[]} */ list, /** @type {number} */ now, show = true) {
    if (sparkleRoot !== root) { sparkleObjs = new Map(); sparkleRoot = root; } // マップが変わると root ごと片づく
    if (!root || !map) return;
    const want = new Set(list.map((s) => s.id));
    for (const s of list) {
      if (sparkleObjs.has(s.id)) continue;
      const g = new THREE.Group(), seed = (s.x * 7.31 + s.y * 3.17) % 6.28, parts = [];
      for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.setScalar(0.22); g.add(sp); parts.push(sp); }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe0a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(1.1, 0.55, 1); g.add(glow);
      g.position.set(s.x + 0.5, heightOf(map, s.x, s.y) * HU, s.y + 0.55); root.add(g); // キャラの組（layer 1）には入れない（2026-11-25 サニー：タイトルの机の上や、家に入るときのぼかしの上に、きらきらだけがくっきり出ていた）
      sparkleObjs.set(s.id, { g, parts, glow, fade: 0, seed, near: FAR_GLOW });
    }
    for (const [id, o] of sparkleObjs) {
      o.g.visible = show; const on = want.has(id); o.fade = Math.max(0, Math.min(1, o.fade + (on ? 0.03 : -0.06)));
      if (!on && o.fade <= 0) { root.remove(o.g); o.g.traverse((/** @type {any} */ c) => c.material?.dispose?.()); sparkleObjs.delete(id); continue; }
      { const d = Math.hypot(leadAt.x - o.g.position.x, leadAt.z - o.g.position.z), to = Math.max(FAR_GLOW, Math.min(1, 1 - (d - 2) / 4 * (1 - FAR_GLOW))); o.near += (to - o.near) * 0.06; } const lit = o.fade * o.near;
      // 星はひとつずつ、ちがう時に「きらっ」と光って消える（光るたびに少し場所が変わる）
      o.parts.forEach((sp, i) => {
        // 2026-11-25 サニー「きらきらの点滅早すぎるもう少しゆっくりぽわぽわ」：1回 1.1秒→2.8秒。急に光らず、ふわっと明るくなって、ふわっと消える
        const T = 2.8, ph = (now / T + o.seed * 0.37 + i * 0.21) % 1, cyc = Math.floor(now / T + o.seed * 0.37 + i * 0.21), r = Math.sin(cyc * 12.9898 + i * 78.233 + o.seed) * 43758.5453, rr = r - Math.floor(r);
        const flash = ph < 0.8 ? Math.pow(Math.sin(ph / 0.8 * Math.PI), 2) : 0;
        sp.position.set((rr - 0.5) * 0.8, 0.15 + ((rr * 7.3) % 1) * 0.8, ((rr * 3.1) % 1 - 0.5) * 0.3 + 0.2);
        sp.material.opacity = lit * Math.min(1, flash * 1.1); sp.scale.setScalar(0.35 + 0.5 * flash * (0.65 + 0.35 * ((rr * 5.7) % 1)));
        sp.material.rotation = ph * 0.25;
      });
      o.glow.position.set(0, 0.12, 0); o.glow.material.opacity = lit * (0.45 + 0.12 * Math.sin(now * 0.9 + o.seed));
    }
  }

  // 外の野の小さな生きもの（2026-12-06 自動改善）：夜はほたる、昼はちょうちょが、草原・森・王道をふわふわ飛ぶ。
  // 町の外が「通り抜けるだけの場所」に見えないように（RPG の野外の環境演出でよく使う、動く小さな命）。マップと昼夜ごとに作り直す。
  let critters = null, critterRoot = null; const critLook = { x: 0, z: 0 }, leadAt = { x: -99, z: -99 }; /* leadAt：主人公の足もと（マスの中心）。カメラの見る所（critLook）は主人公からずれることがある */
  // 蝶と蛾の羽（2026-12-08 描き直し）：丸をならべた羽をやめ、前羽は先がとがり、後羽は丸い、左右でそろった形に。色はスプライトの color
  const wingPair = (/** @type {any} */ g, /** @type {number[][]} */ P, /** @type {string[]} */ [inner, outer, edge], vein = 0.28) => { // P＝[つけ根へのふくらみ1 x,y, 2 x,y, 先 x,y, もどり1 x,y, 2 x,y]。まん中から右の座標で、左右両方を描く
    for (const p of P) for (const sx of [-1, 1]) {
      const q = g.createRadialGradient(0, 0, 2, 0, 0, 28); q.addColorStop(0, inner); q.addColorStop(0.75, outer); q.addColorStop(1, edge); g.fillStyle = q;
      g.beginPath(); g.moveTo(sx, p[10]); g.bezierCurveTo(sx * p[0], p[1], sx * p[2], p[3], sx * p[4], p[5]); g.bezierCurveTo(sx * p[6], p[7], sx * p[8], p[9], sx, p[10] + 2); g.fill();
      g.strokeStyle = edge; g.lineWidth = 1.3; g.stroke(); g.strokeStyle = `rgba(70,50,35,${vein})`; g.lineWidth = 0.7;
      for (const t of [0.3, 0.55, 0.8]) { const ex = (p[2] * (1 - t) + p[6] * t) * 0.42 + p[4] * 0.4, ey = (p[3] * (1 - t) + p[7] * t) * 0.42 + p[5] * 0.4; g.beginPath(); g.moveTo(sx, p[10] + 1); g.quadraticCurveTo(sx * ex * 0.5, (p[10] + ey) * 0.45, sx * ex, ey); g.stroke(); } // 羽すじ
    }
  };
  const vaneDraw = (/** @type {number} */ r) => (/** @type {any} */ g) => { // 風見鶏（2026-12-09 自動改善・コードの絵のつなぎ）：黒い鉄の切り絵。r=0 左（西）向き・r=1 右向き（反転は使わず、x を 64-x で描く）
    const X = (/** @type {number} */ x) => r ? 64 - x : x; g.fillStyle = '#2a2420'; g.strokeStyle = '#2a2420'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(X(14), 10); g.lineTo(X(20), 4); g.lineTo(X(22), 9); g.lineTo(X(25), 5); g.lineTo(X(26), 11); g.lineTo(X(30), 16); g.lineTo(X(38), 20); g.quadraticCurveTo(X(44), 6, X(54), 6); g.quadraticCurveTo(X(50), 14, X(56), 16); g.quadraticCurveTo(X(52), 24, X(54), 28); g.quadraticCurveTo(X(46), 30, X(40), 34); g.lineTo(X(26), 34); g.quadraticCurveTo(X(18), 28, X(18), 20); g.lineTo(X(10), 18); g.lineTo(X(15), 15); g.closePath(); g.fill(); // とさか・くちばし・胸・尾羽
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(30), 34); g.lineTo(X(30), 40); g.moveTo(X(36), 34); g.lineTo(X(36), 40); g.moveTo(X(2), 42); g.lineTo(X(62), 42); g.stroke(); // 足と、矢の軸
    g.beginPath(); g.moveTo(X(1), 42); g.lineTo(X(8), 37); g.lineTo(X(8), 47); g.closePath(); g.fill(); g.beginPath(); g.moveTo(X(55), 42); g.lineTo(X(63), 36); g.lineTo(X(63), 48); g.lineTo(X(59), 42); g.lineTo(X(63), 48); g.closePath(); g.fill(); // 矢じりと矢羽
  };
  const vaneTex = [texOf(canvas(64, 48, vaneDraw(0))), texOf(canvas(64, 48, vaneDraw(1))), texOf(canvas(64, 48, (g) => { g.fillStyle = '#2a2420'; g.fillRect(30.5, 0, 3, 48); g.beginPath(); g.arc(32, 2, 3, 0, 7); g.fill(); for (const y of [14, 30]) g.fillRect(18, y, 28, 2); }))]; // [左向き, 右向き, 柱と方角の十字]
  const vaneRimTex = vaneTex.map((t) => texOf(canvas(64, 48, (g) => { g.drawImage(t.image, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 48); }))); // 夜の月明かりのふち用：同じ形の白い影絵（黒い鉄に光を足しても見えないので）
  /** @type {Record<string, Float32Array>} */ const ROOF_TOPS = {}; // 家の絵の列ごとの、屋根のいちばん上（上からの割合。横 96 列）
  /** @type {Record<string, number[]|null>} */ const ROOF_PEAK = {}; const VANE_ROW = 2; // 風見鶏をのせる家：地図の上から何マス目までの家か
  /** 家の絵で、いちばん高い屋根の所（煙突の左右 0.07 はよける）。[横, 上から] の割合 @param {string} file */
  function roofPeak(file) {
    if (file in ROOF_PEAK) return ROOF_PEAK[file];
    const im = TOWN_IMG?.[file]; let best = null;
    if (im && im.naturalWidth) { const W = 96, H = Math.round(96 * im.naturalHeight / im.naturalWidth), c = canvas(W, H, (g) => g.drawImage(im, 0, 0, W, H)), d = c.getContext('2d').getImageData(0, 0, W, H).data, ch = TOWN_CHIMNEY[file]?.[0] ?? -1, tops = new Float32Array(W);
      for (let x = 0; x < W; x++) { let y = 0; while (y < H && d[(y * W + x) * 4 + 3] < 140) y++; tops[x] = y / H; }
      for (let x = Math.round(W * 0.15); x < W * 0.85; x++) { if (Math.abs(x / W - ch) < 0.07) continue; if (tops[x] < 1 && (!best || tops[x] < best[1] - 0.5 / H)) best = [x / W, tops[x]]; }
      ROOF_TOPS[file] = tops; }
    return (ROOF_PEAK[file] = best);
  }
  const mouseDraw = (/** @type {number} */ r) => (/** @type {any} */ g) => { // 夜の家のねずみ（2026-12-09 自動改善・コードの絵のつなぎ）：灰茶の丸い体、大きな耳、黒い目、細いしっぽ。r=0 左向き・r=1 右向き（反転は使わず、x を 64-x で描く）
    const X = (/** @type {number} */ x) => r ? 64 - x : x, A = (/** @type {number} */ a) => r ? -a : a;
    g.strokeStyle = '#6a5a4e'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(44), 26); g.quadraticCurveTo(X(56), 30, X(62), 20); g.stroke();
    g.fillStyle = '#7d6d60'; g.beginPath(); g.ellipse(X(30), 24, 16, 10, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(X(14), 24, 9, 7, A(-0.2), 0, 7); g.fill();
    g.fillStyle = '#9a887a'; g.beginPath(); g.arc(X(19), 15, 6, 0, 7); g.fill(); g.fillStyle = '#c9a8a0'; g.beginPath(); g.arc(X(19), 15, 3.5, 0, 7); g.fill();
    g.fillStyle = '#1a1412'; g.beginPath(); g.arc(X(10), 22, 1.8, 0, 7); g.fill(); g.fillStyle = '#d8a0a0'; g.beginPath(); g.arc(X(5), 25, 1.6, 0, 7); g.fill();
  };
  const mouseTex = texOf(canvas(64, 36, mouseDraw(0))), mouseTexR = texOf(canvas(64, 36, mouseDraw(1)));
  const mothTex = texOf(canvas(64, 64, (g) => { g.translate(32, 30); // 蛾：三角にひろがる前羽、茶色い帯、ふさふさの胴
    wingPair(g, [[6, 4, 18, 18, 15, 19, 4, 22, 2, 10, 2], [10, -14, 24, -12, 28, 4, 24, 10, 8, 8, -4]], ['rgba(255,255,255,.96)', 'rgba(225,216,204,.96)', 'rgba(130,108,88,.9)']);
    g.strokeStyle = 'rgba(110,86,66,.5)'; g.lineWidth = 1.6; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 15, -8); g.quadraticCurveTo(sx * 19, 0, sx * 16, 7); g.stroke(); }
    g.fillStyle = 'rgba(120,98,78,.95)'; g.beginPath(); g.ellipse(0, 3, 3.4, 11, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(200,184,164,.9)'; g.beginPath(); g.ellipse(0, -5, 3.6, 4.4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(110,88,70,.9)'; g.lineWidth = 1.1; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx, -9); g.quadraticCurveTo(sx * 4, -13, sx * 8, -14); g.stroke(); }
  }));
  const BFLY_NEAR_K = 0.09, BFLY_W = new THREE.Vector3(); // ちょうの大きさの上限（カメラからの距離 × これ）。みつばち・トカゲ・かえると同じ考え
  const butterflyTex = texOf(canvas(128, 128, (g) => { g.translate(64, 66); g.scale(2, 2); // 蝶：前羽の先が黒っぽく、点が1つ。しょっ角の先は丸い
    wingPair(g, [[14, 0, 24, 8, 18, 19, 13, 26, 4, 20, 1], [4, -16, 16, -27, 26, -22, 29, -10, 16, 2, -3]], ['rgba(255,255,255,.97)', 'rgba(238,234,228,.97)', 'rgba(150,130,112,.85)']);
    for (const sx of [-1, 1]) { const q = g.createRadialGradient(sx * 27, -24, 1, sx * 27, -24, 11); q.addColorStop(0, 'rgba(70,52,42,.8)'); q.addColorStop(0.55, 'rgba(70,52,42,.5)'); q.addColorStop(1, 'rgba(70,52,42,0)'); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(sx * 27 - 12, -36, 24, 24); g.restore(); g.fillStyle = 'rgba(70,52,42,.6)'; g.beginPath(); g.arc(sx * 17, -9, 1.7, 0, Math.PI * 2); g.arc(sx * 12, 12, 1.2, 0, Math.PI * 2); g.fill(); }
    wingWash(g); // 付け根のかげ・すじ・むら（small-life-art.js。779-593）
    g.fillStyle = 'rgba(66,48,38,.95)'; g.beginPath(); g.ellipse(0, 2, 1.5, 10.5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(0, -9, 1.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(66,48,38,.9)'; g.lineWidth = 0.7; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 0.6, -10); g.quadraticCurveTo(sx * 2, -16, sx * 6, -20); g.stroke(); g.beginPath(); g.arc(sx * 6, -20, 1, 0, Math.PI * 2); g.fill(); }
  }));
  // 立っている人の息（2026-12-07 自動改善）：止まっている仲間・町の人の絵が、2.8 秒ほどの間で、ドット1つぶんだけ縦にのび、もどる（ドット絵の待機中によくある、息をしている動き）。
  // 足もと（板の根もと）は動かさない。のびる量はドット1つ（絵の高さ分の1）なので、ドットがにじまない。人ごとに息の時刻をずらす。歩いている間・演出の間はしない
  const BREATH_SEC = 2.8, SPEAK_SEC = 0.42, SPEAK_UP = 0.05, spoke = { id: '', t: 0, droop: false, nod: '', wait: 0, gasp: false };
  const breathe = (/** @type {any} */ am, /** @type {boolean} */ still, /** @type {number} */ now, /** @type {string} */ id) => {
    if (!still) return 1;
    const fh = am.sheet?.idle?.e?.frame?.[1] || 64, ph = am.breathPh ?? (am.breathPh = ([...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 1000) / 1000);
    if (spoke.id === id) { // 話し始め（2026-12-09 自動改善）：吹き出しの言葉が変わると、話す人が一度、背のび してもどる（だれの言葉かが、動きでも分かる）。足もとは動かさず、のびる量はドットの刻み
      if (spoke.t < 0) spoke.t = now + Math.abs(grp.asideTo - grp.aside) / 2.6; /* 主人公がよけ終わって、姿が見えてから */ const u = (now - spoke.t) / SPEAK_SEC;
      if (u >= 0 && u < 1 && !spoke.droop) return 1 + Math.round(SPEAK_UP * fh * (u < 0.7 ? Math.sin(Math.PI * u / 0.7) : -0.35 * Math.sin(Math.PI * (u - 0.7) / 0.3))) / fh; // のびて、少し沈んで、もどる
    }
    return ((now / BREATH_SEC + ph) % 1) < 0.5 ? 1 + 1 / fh : 1;
  };
  const PARTY_GLANCE = 4; // 立ち止まってから、仲間がよそ見を始めるまで（秒）
  const quietMotion = () => document.body.classList.contains('calm') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // 動きを減らす設定
  /** 紙の人形のおじぎ：足もとを軸に、向いているほうへ傾ける @param {any} am @param {string} dir @param {number} k 0〜1 */
  const bow = (am, dir, k) => { if (dir === 'left' || dir === 'right') am.hinge.rotation.z = (dir === 'left' ? 1 : -1) * NOD_SIDE * k; else am.hinge.rotation.x += (dir === 'up' ? -1 : 1) * NOD_FRONT * k; };
  /** 会話のしぐさ（2026-12-31、学びノート 224）：聞き手の1人が小さくうなずき、「……」で始まる言葉では話す人がうつむく。町の人にも仲間にも @param {any} am @param {string} id @param {string} dir @param {number} now */
  const gesture = (am, id, dir, now) => { if (spoke.t < 0 || (spoke.id !== id && spoke.nod !== id)) return; const u = now - spoke.t, k = spoke.nod === id ? 0.62 * nodAt(u - spoke.wait) : spoke.droop ? 0.32 * droopAt(u) : 0; if (k && !quietMotion()) bow(am, dir, k); };
  /** おどろいた人が小さくとびあがる高さ（2026-12-31） @param {string} id @param {number} now */
  const gaspUp = (id, now) => spoke.gasp && spoke.id === id && spoke.t >= 0 && !quietMotion() ? 0.26 * gaspAt(now - spoke.t) : 0;
  /** 長く止まっている時の、人ごとの小さなしぐさ（2026-12-31 改善案A7） @param {any} am @param {string} id @param {string} dir @param {number} idle */
  const fidgetNow = (am, id, dir, idle) => { const f = fidget(id, idle); if (!f || quietMotion()) return; if (f.kind === 'stretch') am.hinge.scale.y *= 1 + 0.05 * f.k; else if (f.kind === 'hop') am.hinge.position.y += 0.1 * f.k; else if (f.kind === 'tilt') am.hinge.rotation.z += 0.06 * f.k; else bow(am, dir, (f.kind === 'nod' ? 0.45 : 0.3) * f.k); };
  const bowed = { t: -99, x: 0, y: 0 }; // さいごにおじぎをした町の人（仲間が、少しおくれて会釈を返す。2026-12-11 779-545）
  /** 仲間の返事の会釈が、いまどこか（始まってからの秒。マイナス＝その人のほうを向いて待つ。undefined＝しない） @param {number} i 隊列の番号（1〜） @param {{x:number,y:number,walk?:boolean}} pl @param {number} now */
  const replyAt = (i, pl, now) => { const u = now - bowed.t - 0.55 - 0.22 * (i - 1); return i > 0 && !pl.walk && u > -0.25 && u < NOD_SEC + 0.3 && Math.hypot(bowed.x - pl.x, bowed.y - pl.y) < 4 ? u : undefined; };
  const bucketTex = texOf(canvas(72, 88, (g) => { // 水おけ（コードの絵のつなぎ。2026-12-11 779-548）：木の板と鉄の輪、細い持ち手。上のふちに水
    g.lineJoin = 'round'; g.strokeStyle = '#5a5048'; g.lineWidth = 3; g.beginPath(); g.arc(36, 36, 25, Math.PI, 0); g.stroke(); // 持ち手
    g.beginPath(); g.moveTo(9, 38); g.lineTo(63, 38); g.lineTo(55, 83); g.lineTo(17, 83); g.closePath(); g.fillStyle = '#a98560'; g.fill(); g.strokeStyle = '#5c4230'; g.lineWidth = 2.5; g.stroke();
    g.strokeStyle = 'rgba(92,66,48,.55)'; g.lineWidth = 1.6; for (const [a, b] of [[20, 25], [31, 32.5], [42, 40.5], [53, 48]]) { g.beginPath(); g.moveTo(a, 40); g.lineTo(b, 82); g.stroke(); }
    g.strokeStyle = '#6a6460'; g.lineWidth = 4; g.beginPath(); g.moveTo(11.5, 52); g.lineTo(60.5, 52); g.moveTo(15, 72); g.lineTo(57, 72); g.stroke();
    g.fillStyle = '#8fb2c4'; g.beginPath(); g.ellipse(36, 38, 26, 5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#5c4230'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(28, 37, 8, 1.6, 0, 0, Math.PI * 2); g.fill();
  }));
  /** 水おけを持って歩く人：歩く間は手にさげて小さくゆれ、止まると足もとに置く @param {any} am @param {any} n @param {string} dir @param {number} now */
  const carryBucket = (am, n, dir, now) => {
    if (!am.bucket) { am.bucket = new THREE.Mesh(new THREE.PlaneGeometry(BUCKET_H * 72 / 88, BUCKET_H), new THREE.MeshBasicMaterial({ map: bucketTex, color: DAY ? 0xf4ece0 : 0x8a8088, transparent: true, alphaTest: 0.1 })); am.bucket.geometry.translate(0, -BUCKET_H / 2, 0); am.hinge.add(am.bucket); }
    const side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, down = n.still || !n.moving, k = am.bucketK = (am.bucketK ?? (down ? 1 : 0)) + ((down ? 1 : 0) - (am.bucketK ?? (down ? 1 : 0))) * 0.2; // k：0＝手、1＝地面
    am.bucket.position.set(side ? side * (0.1 + 0.4 * k) : 0.42 + 0.1 * k, BUCKET_H + (CHIBI_H * 0.13) * (1 - k), dir === 'up' && !k ? -0.02 : 0.03); am.bucket.rotation.z = (1 - k) * 0.1 * Math.sin(now * 5.5); am.bucket.material.opacity = am.fadeK ?? 1;
  };
  const BUCKET_H = 0.62; // 水おけの高さ（マス。持ち手もふくむ）
  const KIDS = new Set(['life-st-child', 'life-house10-resident', 'life-pl-child1', 'night-town-village-02', 'life-pl-child2']); // 子ども（data/npc-roster.json の age が「子ども」の人）
  /** 町の人のあいさつ（2026-12-11 779-544 自動改善）：気づいてふり向いたあと、大人は紙の人形のように一度ぺこりと前へ傾き、子どもはうれしくて二度はねる。子どもは、ふだんも時々はねる。同じ人は、はなれて20秒たつまでくり返さない
   * @param {any} am @param {any} n @param {string} dir @param {number} now @param {boolean} on */
  const greet = (am, n, dir, now, on) => {
    am.hinge.rotation.z = 0; if (!on || n.moving || n.glance || n.img || String(n.id).startsWith('cast:')) { am.greetT = undefined; return; }
    const kid = KIDS.has(n.id);
    if (am.lookAt !== undefined) { if (now >= am.lookAt + 0.25 && !am.near && now - (am.greetSeen ?? -99) > 20) { am.greetT = now; if (!kid) Object.assign(bowed, { t: now, x: n.x, y: n.y }); } if (now >= am.lookAt + 0.25) { am.near = true; am.greetSeen = now; } } else am.near = false;
    const u = am.greetT === undefined ? 9 : now - am.greetT;
    if (!kid) { if (u < NOD_SEC) { const k = Math.sin(Math.PI * u / NOD_SEC) ** 1.5; bow(am, dir, k); } return; }
    const ph = am.breathPh ?? 0, w = u < 0.8 ? u : (now + ph * 9) % 9; // ふだんは9秒に1回、二度はねる
    if (w < 0.8) am.hinge.position.y += HOP_H * Math.abs(Math.sin(Math.PI * w / 0.4)) * (w < 0.4 ? 1 : 0.7);
  };
  const NOD_SEC = 0.9, NOD_FRONT = 0.34, NOD_SIDE = 0.2, HOP_H = 0.2; // おじぎの長さ（秒）・前への傾き・横への傾き（ラジアン）・はねる高さ（マス）
  const NPC_LOOK = 1.8, NPC_LOOK_IN = 0.3, NPC_LOOK_OUT = 1.5; // 町の人がふり向く近さ（マス）・ふり向くまで・もどるまで（秒）
  const CRIT_KICK = 1.1, GUST_DRIFT = 0.9; // ほたる・ちょうちょが人から逃げる近さ（マス）
  // 夜の草原・森・王道では、ほたるも花にとまり、その間は消えずに、ゆっくり息をするように光る。
  // ちょうちょが花にとまる（2026-12-08 自動改善）：昼のちょうちょは、ときどき近くの花におりて、羽をゆっくり開け閉めして休む。人がそばに来ると飛びたつ。ノルンの町では、花のそばにだけ数匹
  const PERCH = /^placeholder:(wildflowers|garden_flower_lavender|garden_wildflowers_patch|garden_flower_tall|garden_flower_bush_rose|flowerbed)$/, PERCH_NEAR = 5, ease = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
  // 草原のとんぼ（2026-12-11 自動改善）：昼の草原に2匹。ちょうちょの「ふわふわ」とちがい、すっと飛んで、ぴたっと止まる（とんぼらしい動き）。人が近づくと、すっと離れる。
  // 横から見た形を、右向き・左向きで別に描く（反転しない）。羽は、すき通った細長い形を上に4枚
  const dragonTex = [1, -1].map((dir) => texOf(canvas(256, 128, (g) => dragonArt(g, dir)))); // 絵は small-life-art.js
  /** @type {{g:any, list:{sp:any, hx:number, hy:number, x:number, y:number, fx:number, fy:number, tx:number, ty:number, t0:number, until:number, dir:number, h:number, ph:number, s:number}[]}|null} */ let dragons = null; const DRAGON_SIT = 12, DRAGON_GUST = 1.2; // DRAGON_GUST：風のひと吹きで流される幅（マス） // 立ち止まって、とんぼが仲間の頭にとまりに来るまで（秒）
  const HEAD_SIT = 7; // 主人公が立ち止まって、ちょうちょが頭にとまりに来るまで（秒）
  function updateCritters(/** @type {number} */ now, show = true, /** @type {Record<string,{x:number,y:number}>} */ place = {}, /** @type {string|undefined} */ leadId = undefined, /** @type {string|undefined} */ followId = undefined) {
    if (critterRoot !== root) {
      critterRoot = root; critters = null;
      const wild = /^meadow-|^erde-|forest|^norn-kingsroad-/.test(map?.id || '');
      const beds = root && map && !interior && (DAY || wild) ? boards.filter((/** @type {any} */ b) => PERCH.test(b.name || '')).map((/** @type {any} */ b) => ({ x: (b.x0 + b.x1) / 2, y: b.z + 0.06, up: (b.artH ?? b.h) * 0.8 + heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU, taken: false })) : [];
      if (root && map && !interior && (wild || (beds.length && /^norn-/.test(map.id || '')))) {
        const g = new THREE.Group(), list = [];
        let s = [...map.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
        const n = wild ? Math.min(DAY ? 16 : 26, Math.round((map.width * map.height) / (DAY ? 50 : 28))) : Math.min(2, beds.length);
        for (let i = 0; i < n; i++) {
          let x = 1 + rnd() * (map.width - 2), y = 1 + rnd() * (map.height - 2);
          const free = beds.filter((b) => !b.taken).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], bed = free && (!wild || Math.hypot(free.x - x, free.y - y) < PERCH_NEAR) ? free : null;
          if (bed) { bed.taken = true; if (!wild) { x = bed.x; y = bed.y; } }
          const mat = DAY ? new THREE.SpriteMaterial({ map: butterflyTex, color: [0xfff8ea, 0xf8da6c, 0xd2dcfa][i % 3], toneMapped: false, depthWrite: false, transparent: true })
            : new THREE.SpriteMaterial({ map: glowTex, color: 0xd6ff8c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
          const sp = new THREE.Sprite(mat); sp.scale.setScalar(DAY ? 0.38 : 0.32); g.add(sp);
          list.push({ sp, x, y, h: heightOf(map, Math.floor(x), Math.floor(y)) * HU, ph: rnd() * 6.28, sp2: 0.5 + rnd() * 0.5, kt: -99, k0: 0, kx: 0, ky: 0, bed, cyc: 24 + rnd() * 10 });
        }
        root.add(g); critters = { g, list, day: DAY };
      }
    }
    if (dragons?.root !== root) { dragons = null; if (root && map && !interior && DAY && /^meadow-|^norn-kingsroad/.test(map.id || '') /* 王道も（川ぞいの道。2026-12-11 自動改善） */) { const g = new THREE.Group(), list = []; let s = [...map.id].reduce((q, c) => (q * 17 + c.charCodeAt(0)) >>> 0, 3); const road = /^norn-kingsroad/.test(map.id || ''), fl = boards.filter((/** @type {any} */ b) => PERCH.test(b.name || '') && b.x0 > 2 && b.x1 < map.width - 2 && (!road || Math.abs(b.z - map.height / 2) < map.height * 0.2)) /* 王道は横に長い道。花が道から遠い（手前のカメラの近く・奥の画面の外）と見えないので、まん中の帯の花だけ */.sort((/** @type {any} */ a, /** @type {any} */ b) => a.x0 - b.x0); /* すみかは野の花のそば（でたらめな場所だと、木のうしろや地図のはしで見えなかった） */ for (let i = 0; i < 2; i++) { s = (s * 1664525 + 1013904223) >>> 0; const f = fl.length ? fl[Math.floor((i + 0.5) / 2 * fl.length)] : null, hx = f ? (f.x0 + f.x1) / 2 : 3 + (s / 4294967296) * (map.width - 6); s = (s * 1664525 + 1013904223) >>> 0; const hy = f ? f.z - 0.5 : 3 + (s / 4294967296) * (map.height - 6); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dragonTex[0], depthWrite: false, transparent: true })); sp.scale.set(0.8, 0.4, 1); /* 0.56 では細い体が1点より細くなって見えなかった */ g.add(sp); list.push({ sp, hx, hy, x: hx, y: hy, fx: hx, fy: hy, tx: hx, ty: hy, t0: -99, until: 0, dir: 1, h: heightOf(map, Math.floor(hx), Math.floor(hy)) * HU, ph: i * 2.7, s: s || 1 }); } root.add(g); dragons = { g, list, root }; } }
    if (dragons) { dragons.g.visible = show; const quiet = document.body.classList.contains('calm') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, DART = quiet ? 1.6 : 0.32, ddx = critLook.x - camera.position.x, ddz = critLook.z - camera.position.z, dl2 = Math.hypot(ddx, ddz) || 1; /* 動きを減らす設定では、すっと飛ばずにゆっくり移る */
      for (const d of dragons.list) { const rnd = () => (d.s = (d.s * 1664525 + 1013904223) >>> 0) / 4294967296; let scare = null; for (const q of Object.values(place)) if (Math.hypot(q.x + 0.5 - d.tx, q.y + 0.5 - d.ty) < 1.4) { scare = q; break; }
        if (now >= d.until || (scare && now - d.t0 > DART)) { d.fx = d.x; d.fy = d.y; let a = rnd() * 6.28, r = 0.8 + rnd() * 2; if (scare) { a = Math.atan2(d.ty - scare.y - 0.5, d.tx - scare.x - 0.5) + (rnd() - 0.5); r = 2.2; } d.tx = Math.max(1.5, Math.min(map.width - 1.5, (scare ? d.x : d.hx) + Math.cos(a) * r)); d.ty = Math.max(1.5, Math.min(map.height - 1.5, (scare ? d.y : d.hy) + Math.sin(a) * r * 0.7)); if (scare) { d.hx = d.tx; d.hy = d.ty; } d.t0 = now; d.until = now + DART + 1.2 + rnd() * 1.8; if (Math.abs(d.tx - d.fx) > 0.05) d.dir = d.tx > d.fx ? 1 : -1; }
        const k = Math.min(1, (now - d.t0) / DART), e = k * k * (3 - 2 * k), hov = k >= 1 ? 1 : 0; d.x = d.fx + (d.tx - d.fx) * e + hov * 0.04 * Math.sin(now * 3.1 + d.ph); d.y = d.fy + (d.ty - d.fy) * e;
        const tex = dragonTex[d.dir > 0 ? 0 : 1]; if (d.sp.material.map !== tex) { d.sp.material.map = tex; d.sp.material.needsUpdate = true; } const gw = gustAt(root.localToWorld(gustW.set(d.x, 0, d.y)).x); /* 風のひと吹きで、東へ流されて少し浮く（2026-12-11 自動改善） */ d.sp.position.set(d.x + DRAGON_GUST * gw, d.h + 0.3 * gw + 0.85 + 0.06 * Math.sin(now * 2.3 + d.ph) + 0.25 * Math.sin(Math.PI * k) * (1 - hov), d.y);
        d.sp.material.opacity = Math.max(0, Math.min(1, ((d.x - camera.position.x) * ddx / dl2 + (d.y - camera.position.z) * ddz / dl2 - dl2 * 0.5) / (dl2 * 0.2))); /* ちょうちょと同じく、カメラのすぐ前では消す */ }
      /* 仲間の頭にとまるとんぼ（2026-12-11 自動改善）：立ち止まって12秒ほどすると、とんぼが1匹すっと飛んできて、2人めの仲間（ヴォルト）の頭のてっぺんにとまる。歩きだすと飛びたつ（主人公の頭のちょうちょと、とまる人を分ける） */
      const Ld = leadId ? place[leadId] : null, F = followId ? place[followId] : null, D = /** @type {any} */ (dragons);
      if (Ld && (Ld.walk || D.lx !== Ld.x || D.ly !== Ld.y || D.still == null || (F && D.sk > 0.5 && gustAt(root.localToWorld(gustW.set(F.x + 0.5, 0, F.y + 0.5)).x) > 0.6))) { D.still = now; D.lx = Ld.x; D.ly = Ld.y; } /* 強い風が来ると、頭のとんぼも飛ばされる（また12秒でもどる） */
      const on = !!(F && !F.walk && Ld && now - D.still > DRAGON_SIT), dt2 = Math.min(0.25, now - (D.skT ?? now)); D.skT = now; D.sk = Math.max(0, Math.min(1, (D.sk || 0) + (on ? (quiet ? 0.5 : 1.2) : -3) * dt2));
      if (D.sk > 0 && F) { const d = dragons.list[0], k = D.sk * D.sk * (3 - 2 * D.sk), p = d.sp.position, hy = heightOf(map, Math.round(F.x), Math.round(F.y)) * HU + CHIBI_H * 0.99 + 0.02; p.set(p.x + (F.x + 0.5 - p.x) * k, p.y + (hy - p.y) * k, p.z + (F.y + 0.9 - p.z) * k); d.sp.material.opacity = Math.max(d.sp.material.opacity, k); d.until = Math.max(d.until, now + 0.5); }
    }
    if (!critters) return;
    critters.g.visible = show;
    const dx = critLook.x - camera.position.x, dz = critLook.z - camera.position.z, dl = Math.hypot(dx, dz) || 1, fx = dx / dl, fz = dz / dl, lookD = dl; // カメラから見た奥行き
    for (const c of critters.list) {
      const t = now * c.sp2 + c.ph, cy = (now / c.cyc + c.ph / 6.28) % 1, calm = Math.max(ease(9, 15, now - c.kt), c.k0 * (1 - ease(0, 1.5, now - c.kt))), rest = c.bed ? ease(0.35, 0.5, cy) * (1 - ease(0.88, 0.97, cy)) * calm : 0; // rest：1＝花にとまっている
      const fx0 = c.x + Math.sin(t * 0.37) * 1.4 + Math.sin(t * 0.9) * 0.3, fy0 = c.y + Math.cos(t * 0.29) * 1.2, x0 = c.bed ? fx0 + (c.bed.x - fx0) * rest : fx0, y0 = c.bed ? fy0 + (c.bed.y - fy0) * rest : fy0;
      // 人が通ると、草から飛びたつ（2026-12-07 自動改善）：そばを人が通ると、その人と反対へふわっと逃げて上がり、ほたるはぱっと明るく光る。8 秒ほどでもとの飛び方にもどる
      const u = now - c.kt, kick = u < 0 ? 0 : (1 - Math.exp(-3 * u)) * Math.exp(-0.3 * u);
      if (u > 4) for (const q of Object.values(place)) { const ax = x0 - (q.x + 0.5), ay = y0 - (q.y + 0.5), d = Math.hypot(ax, ay); if (d < CRIT_KICK) { c.kt = now; c.k0 = calm; /* 花から急に飛び移らないように */ c.kx = ax / (d || 1); c.ky = ay / (d || 1); break; } }
      const gw = gustAt(root.localToWorld(gustW.set(x0, 0, y0)).x); // 風のひと吹きが来ると、東へ流され、少し浮く（2026-12-07 自動改善）
      const x = Math.max(1.2, Math.min(map.width - 1.2, x0 + c.kx * 1.5 * kick + GUST_DRIFT * gw)), y = Math.max(1.2, Math.min(map.height - 1.2, y0 + c.ky * 0.8 * kick)) /* 地図のはしから外（机・本棚の床）へ出ない（2026-12-10 見回り：erde-a1・b1 で蝶が机の上を飛んでいた） */, lift = 0.9 * kick + 0.25 * gw, flash = u < 0 ? 0 : Math.exp(-1.2 * u);
      // カメラと主人公のあいだの、カメラに近い半分に来たら、ふっと消える（近いと大きく写って目ざわり 2026-12-06）
      const near = Math.max(0, Math.min(1, ((x - camera.position.x) * fx + (y - camera.position.z) * fz - lookD * 0.5) / (lookD * 0.2)));
      if (critters.day) { c.sp.material.opacity = Math.max(near, rest * rest * (1 - Math.min(1, lift * 3))); /* 花にとまっている間は、手前の花でも消さない */ const fly = 0.55 + Math.sin(t * 1.7) * 0.22 + Math.abs(Math.sin(t * 5)) * 0.06, sit = rest > 0.985; c.sp.position.set(x, c.h + lift + (c.bed ? fly + (c.bed.up - c.h - fly) * rest + 0.35 * Math.sin(rest * Math.PI) : fly), y); { const nk = Math.min(1, c.sp.getWorldPosition(BFLY_W).distanceTo(camera.position) * BFLY_NEAR_K); c.sp.scale.set(0.38 * nk * (0.3 + 0.7 * (sit ? 0.5 + 0.5 * Math.sin(now * 1.6 + c.ph) : Math.abs(Math.cos(t * 8)))), 0.3 * nk, 1); } /* カメラの前を通ると画面の下に大きく写った（2026-12-10 見回り・中央広場）。距離×係数を上限に */ } // 羽ばたき（とまっている間は、ゆっくり開け閉め）
      else { const fly = 0.45 + Math.sin(t * 0.8) * 0.3, lit = 0.1 + 0.8 * Math.pow(Math.max(0, Math.sin(t * 1.3)), 3); c.sp.position.set(x, c.h + lift + (c.bed ? fly + (c.bed.up - c.h - fly) * rest : fly), y); c.sp.material.opacity = Math.max(near, rest * rest * (1 - Math.min(1, lift * 3))) * Math.max(lit + (0.5 + 0.3 * Math.sin(now * 1.5 + c.ph) - lit) * rest, 0.95 * flash); c.sp.scale.setScalar(0.32 * (1 + 0.8 * flash)); } // ゆっくり光って消える
    }
    /* ちょうちょが頭にとまる（2026-12-11 自動改善）：昼の草原などで、主人公がしばらく立ち止まっていると、近くのちょうちょが1匹、頭の上にとまりに来て、羽をゆっくり開け閉めする。歩きだすと飛びたつ（立ち止まって景色を見る人への、小さなごほうび） */
    const L = leadId ? place[leadId] : null;
    if (L) { const cs = /** @type {any} */ (critters); /* 夜は、ほたるが頭にとまって、ゆっくり息をするように光る（2026-12-11 自動改善） */ if (L.walk || cs.lx !== L.x || cs.ly !== L.y || cs.still == null || (cs.sit != null && cs.sk > 0.5 && gustAt(root.localToWorld(gustW.set(L.x + 0.5, 0, L.y + 0.5)).x) > 0.6)) { cs.still = now; cs.lx = L.x; cs.ly = L.y; } /* 強い風のひと吹きが来ると、頭のちょうちょ・ほたるも飛ばされる（2026-12-11 自動改善。とんぼと同じ） */ const idle = now - cs.still; /* 時計で数える（1こまの時間で数えると、こまが少ない時に進まない） */
      if (cs.sit == null && idle > HEAD_SIT) { let best = -1, bd = 9; critters.list.forEach((c, i) => { const d = Math.hypot(c.sp.position.x - L.x - 0.5, c.sp.position.z - L.y - 0.5); if (d < bd && c.sp.material.opacity > 0.5) { bd = d; best = i; } }); if (best >= 0) { cs.sit = best; cs.sk = 0; } }
      if (cs.sit != null) { const c = critters.list[cs.sit], on = idle > HEAD_SIT; const dt = Math.min(0.25, now - (cs.skT ?? now)); cs.skT = now; cs.sk = Math.max(0, Math.min(1, cs.sk + (on ? 0.4 : -2) * dt)); /* 2.5秒かけて頭へ、歩きだしたら0.5秒で飛びたつ */ if (cs.sk <= 0 && !on) cs.sit = null; else { const k = cs.sk * cs.sk * (3 - 2 * cs.sk), hy = heightOf(map, Math.round(L.x), Math.round(L.y)) * HU + CHIBI_H * 0.97 + 0.04 * Math.sin(now * 1.3), p = c.sp.position; p.set(p.x + (L.x + 0.5 - p.x) * k, p.y + (hy + 0.35 * Math.sin(Math.PI * k) - p.y) * k, p.z + (L.y + 0.9 - p.z) * k); /* 頭の板と同じ奥行き（+0.55）だと、髪のうしろにかくれた。少し手前に */ if (critters.day) { c.sp.material.opacity = Math.max(c.sp.material.opacity, k); if (k > 0.98) c.sp.scale.x = c.sp.scale.y * (0.55 + 0.45 * Math.abs(Math.cos(now * 1.1))); } else { const glow = 0.45 + 0.4 * Math.sin(now * 1.4) ** 2; c.sp.material.opacity = c.sp.material.opacity * (1 - k) + glow * k; c.sp.scale.setScalar(0.32 * (1 - k) + 0.42 * k); } /* とまったら、羽をゆっくり開け閉め（幅だけ細くする。反転はしない） */ } }
    }
  }

  // 夜空のまたたき（2026-12-06 自動改善）：夜の草原・王道で、奥の夜空の絵の上に、小さな星がゆっくりまたたく。
  // 止まった背景の絵の空に、命を足す（舞台の書き割りの前に、星の明かりを吊るすイメージ）。昼・町・森には出さない。
  /** 奥の絵が森の地図（南の草原3枚）か。空が見えないので、月・星・雲・流れ星は出さない（2026-12-08：森の木の前に月がうかんでいた） */
  const forestBack = () => (map?.stage?.layers || []).some((/** @type {any} */ l) => l.band === 'backdrop' && l.items.some((/** @type {any} */ i) => /erde_/.test(i.image || '')));
  /** またたく星の集まり（2026-12-08 重さの点検）：前は星1つを1回ずつ描いていた（30回）。四角を1つの形にまとめて、1回で描く。明るさは頂点の透明度、大きさは頂点の位置で変える
   * @param {{x:number, y:number, base:number, ph:number, sp2:number}[]} list */
  function starField(list) {
    const n = list.length, pos = new Float32Array(n * 12), col = new Float32Array(n * 16), uv = new Float32Array(n * 8), idx = [], c = [new THREE.Color(0xcfe0ff), new THREE.Color(0xfff6dc)];
    const X = [-0.5, 0.5, 0.5, -0.5], Y = [-0.5, -0.5, 0.5, 0.5];
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { c[i % 4 ? 1 : 0].toArray(col, (i * 4 + k) * 4); uv.set([X[k] + 0.5, Y[k] + 0.5], (i * 4 + k) * 2); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: starTex, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); m.frustumCulled = false;
    return { m, twinkle(/** @type {number} */ now, /** @type {number} */ op) {
      for (let i = 0; i < n; i++) { const q = list[i], tw = Math.pow(0.5 + 0.5 * Math.sin(now * q.sp2 + q.ph), 3), a = (0.15 + 0.85 * tw) * op, sz = q.base * (0.7 + 0.5 * tw);
        for (let k = 0; k < 4; k++) { const v = i * 4 + k; pos[v * 3] = q.x + X[k] * sz; pos[v * 3 + 1] = q.y + Y[k] * sz; col[v * 4 + 3] = a; } }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    } };
  }
  /** @type {ReturnType<typeof starField>|null} */ let stars = null; let starsRoot = null;
  function updateStars(/** @type {number} */ now, show = true) {
    if (starsRoot !== root) {
      starsRoot = root; stars = null;
      if (root && map && !interior && !DAY && /^meadow-/.test(map.id || '') && !forestBack()) {
        let sd = [...map.id].reduce((a, c) => (a * 47 + c.charCodeAt(0)) >>> 0, 13); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const list = Array.from({ length: 34 }, () => ({ base: 0.25 + rnd() * 0.35, x: (rnd() - 0.5) * map.width, y: (rnd() - 0.5) * STAR_H, ph: rnd() * 6.28, sp2: 0.4 + rnd() * 0.9 }));
        stars = starField(list); stars.m.position.set(map.width / 2, STAR_Y0 + STAR_H / 2, STAR_Z); root.add(stars.m);
      }
    }
    if (!stars) return;
    stars.m.visible = show; stars.twinkle(now, 1);
  }
  // 夜の草原の月（2026-12-07 自動改善）：星と雲はあるのに月がなかった。夜の草原の空の右上に、青白いかさをまとった月を出す（夜の野外の舞台の照明のしるし）。
  // 星の少し手前、流れる雲のうしろに置くので、雲が月の前を通ると、月がかすむ。かさはゆっくり息をするように明るさが変わる。絵はコードの仮の絵（美術室の絵が来たら差しかえ）
  let moon = null, moonRoot = null; const MOON_SIZE = 3.2, MOON_X = 0.72, MOON_Y = 0.62;
  const moonTex = texOf(canvas(128, 128, (g, w, h) => { // 外側：青白いかさ（ふちはすきとおる）、内側：クリーム色の円盤と、うすい海（くぼみ）のまだら、左下に少し影
    const c = w / 2, halo = g.createRadialGradient(c, c, 14, c, c, 62); halo.addColorStop(0, 'rgba(220,230,255,.55)'); halo.addColorStop(0.45, 'rgba(180,200,245,.18)'); halo.addColorStop(1, 'rgba(160,180,240,0)'); g.fillStyle = halo; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.arc(c, c, 22, 0, Math.PI * 2); g.clip();
    const disc = g.createRadialGradient(c - 6, c - 6, 2, c, c, 24); disc.addColorStop(0, '#fffaea'); disc.addColorStop(0.7, '#f1e9cf'); disc.addColorStop(1, '#d8cfb4'); g.fillStyle = disc; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,150,140,.28)'; for (const [x, y, r] of [[c - 7, c - 4, 6], [c + 5, c + 6, 5], [c + 8, c - 7, 3.5], [c - 3, c + 10, 3]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    const sh = g.createLinearGradient(c - 22, c + 22, c + 10, c - 10); sh.addColorStop(0, 'rgba(90,100,140,.35)'); sh.addColorStop(1, 'rgba(90,100,140,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.restore();
  }));
  function updateMoon(/** @type {number} */ now, show = true) {
    if (moonRoot !== root) {
      moonRoot = root; moon = null;
      if (root && map && !interior && !DAY && /^meadow-/.test(map.id || '') && !forestBack()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
        sp.scale.setScalar(MOON_SIZE); sp.position.set(map.width * MOON_X, STAR_Y0 + STAR_H * MOON_Y, STAR_Z + 0.01); root.add(sp); moon = { sp };
      }
    }
    if (!moon) return;
    moon.sp.visible = show; moon.sp.material.opacity = 0.92 + 0.08 * Math.sin(now * 0.4); // かさの、ゆっくりした息
  }
  // 夜空を流れるうす雲（2026-12-07 自動改善）：夜の草原で、奥の夜空の絵の前を、うすい雲が4つ、ゆっくり東へ流れる（月あかりの夜空の、ゆっくりした動き）。星の前を通るので、星が雲にかくれたり出たりする。
  // 夜空の絵の雲は止まっているので、少しだけ動く雲を重ねて、空が生きて見えるように。昼・町・森には出さない
  let nightClouds = null, nightCloudsRoot = null;
  const nightCloudTex = texOf(canvas(256, 64, (g, w, h) => { // ふちのやわらかい横長の雲：丸いぼかしを横にいくつか重ねる
    for (const [x, y, r, a] of [[60, 36, 30, 0.5], [100, 30, 36, 0.6], [148, 34, 34, 0.55], [190, 38, 28, 0.45], [125, 42, 44, 0.35]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, h); for (const [p, a] of [[0, 0], [0.12, 0.3], [0.35, 1], [0.6, 1], [0.86, 0.3], [1, 0]]) v.addColorStop(p, `rgba(0,0,0,${a})`); g.fillStyle = v; g.fillRect(0, 0, w, h); // 上下のはしも消す（丸いぼかしが絵の下からはみ出て、まっすぐ切れていた。2026-12-08）
  }));
  const NIGHT_CLOUD_N = 4, NIGHT_CLOUD_SPEED = 0.12;
  function updateNightClouds(/** @type {number} */ now, show = true) {
    if (nightCloudsRoot !== root) {
      nightCloudsRoot = root; nightClouds = null;
      if (root && map && !interior && !DAY && /^meadow-/.test(map.id || '') && !forestBack()) {
        const g = new THREE.Group(), list = [], W = map.width + 8;
        for (let i = 0; i < NIGHT_CLOUD_N; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nightCloudTex, color: 0x8a96b8, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
          const sw = 4 + (i % 3) * 1.5; sp.scale.set(sw, sw * 0.25, 1); sp.renderOrder = 1; g.add(sp);
          list.push({ sp, x0: (i / NIGHT_CLOUD_N) * W + (i * 37 % 5) * 0.4, y: STAR_Y0 + STAR_H * (0.25 + ((i * 3) % 4) * 0.18), sp2: NIGHT_CLOUD_SPEED * (0.8 + (i % 3) * 0.2), op: 0.22 + (i % 2) * 0.1, ph: i * 1.7 });
        }
        root.add(g); nightClouds = { g, list, W };
      }
    }
    if (!nightClouds) return;
    nightClouds.g.visible = show;
    for (const c of nightClouds.list) { // 東へゆっくり。地図のはしで消えて、西のはしからまた出る
      const x = -4 + ((c.x0 + now * c.sp2) % nightClouds.W), edge = Math.min(1, (x + 4) / 3, (nightClouds.W - 4 - x) / 3);
      c.sp.position.set(x, c.y + Math.sin(now * 0.05 + c.ph) * 0.1, STAR_Z + 0.02); c.sp.material.opacity = c.op * Math.max(0, edge);
    }
  }
  // 雲の影（2026-12-10 779-429）：昼の町と草原で、地面を大きな雲の影がゆっくり通りすぎる（晴れた日の広場で、日がかげってまた明るくなる、ゆっくりした光の動き）。
  // 影は地面にねかせた、ふちのやわらかい黒い板。地図より広い道のりを東へ流れるので、影のない時間のほうが長い。森（空が見えない）・中・夜には出さない
  let cloudShades = null, cloudShadesRoot = null;
  const cloudShadeTex = texOf(canvas(256, 192, (g, w, h) => { // 丸いぼかしをいくつか重ねた、雲の形のかげ
    for (const [x, y, r, a] of [[80, 100, 62, 0.55], [130, 84, 72, 0.7], [182, 104, 58, 0.55], [128, 122, 60, 0.5], [104, 70, 40, 0.35]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  }));
  const CLOUD_SHADE_SPEED = 0.45, CLOUD_SHADE_OP = 0.5, CLOUD_SHADE_Y = 0.25; // 1秒に0.45マス：人が歩くよりずっとおそい。濃さ 0.5（雲の形の絵はふちがうすく、低いカメラでは横に長くつぶれて見えるので、0.16・0.3 では見分けられなかった。0.5 で石だたみの色が残るかげ）。高さ 0.25：地面の絵は本のページの厚みの上にあり、0.04 では地面の下にかくれた
  function updateCloudShades(/** @type {number} */ now, show = true) {
    if (cloudShadesRoot !== root) {
      cloudShadesRoot = root; cloudShades = null;
      if (root && map && !interior && DAY && !forestBack() && (/^meadow-/.test(map.id || '') || TOWN_CFG)) {
        const W = map.width + 24, list = [0, 1].map((i) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(10 + i * 3, 7 + i * 2), new THREE.MeshBasicMaterial({ map: cloudShadeTex, color: 0x101828, transparent: true, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
          m.rotation.x = -Math.PI / 2; m.renderOrder = -1; root.add(m);
          return { m, x0: i * W * 0.55, z: map.height * (0.35 + i * 0.3) };
        });
        cloudShades = { list, W };
      }
    }
    if (!cloudShades) { CLOUD_ON_BOARDS.uCs0.value.z = 0; CLOUD_ON_BOARDS.uCs1.value.z = 0; return; }
    for (const c of cloudShades.list) { // 東へ。地図の西の外から出て、東の外へ消える
      const x = -12 + ((c.x0 + now * CLOUD_SHADE_SPEED) % cloudShades.W), edge = Math.min(1, (x + 12) / 6, (cloudShades.W - 12 - x) / 6);
      c.m.visible = show; c.m.position.set(x, CLOUD_SHADE_Y, c.z + Math.sin(now * 0.03 + c.x0) * 1.5); c.m.material.opacity = CLOUD_SHADE_OP * Math.max(0, edge);
      const u = cloudShades.list.indexOf(c) ? CLOUD_ON_BOARDS.uCs1 : CLOUD_ON_BOARDS.uCs0; u.value.set(c.m.position.x, c.m.position.z, show ? Math.max(0, edge) : 0, c.m.geometry.parameters.width / 2); // 板にも同じ所の影を
    }
  }
  // 夜の草原の地面の霧（2026-12-07 自動改善）：夜の草原で、地面すれすれを、うすい霧の帯がいくつか、ゆっくり東へ流れる（夜の野でよく見る、低くたなびく霧）。
  // 地面の板はカメラが低くて見えないので、立てた横長の帯（スプライト）にする。人より手前の帯は人の足もとをうっすらかくす。風のひと吹きでは速く流れる
  // 森の月の光の帯（2026-12-07 自動改善）：夜のエルデ森林で、木のあいだから青白い光の帯が斜めに地面へ差しこみ、足もとにうすい光だまり。帯の中を小さな粒がただよう。濃さはゆっくり息をする（舞台の明かりのような森）
  let beams = null, beamsRoot = null; const BEAM_FX = [0.2, 0.52, 0.83], BEAM_W = 1.5, BEAM_H = 7, BEAM_TILT = 0.22, BEAM_OP = 0.45, BEAM_POOL_OP = 0.38, BEAM_COLOR = 0x9fb8e6, BEAM_MOTES = 4;
  const beamTex = texOf(canvas(64, 256, (g, w, h) => { // 光の帯：左右のふちはやわらかく、下（地面）に近いほど明るく、上へうすれる
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 1 - y / (h - 1), side = Math.sin(Math.PI * x / (w - 1)) ** 1.6; // v：下 0 → 上 1
      const a = side * Math.min(1, v / 0.06) * (1 - v) ** 0.7 * (1 - 0.15 * Math.sin(y * 0.21 + x * 0.05));
      const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(255 * Math.max(0, a));
    }
    g.putImageData(img, 0, 0);
  }));
  /** 光の板（足もと x, z・たおれ方 tilt・はば w）の後ろに人がいるか（779-586）。光を足す絵なので、人の手前にあると、ナハトの黒い髪や服まで青白くなった。k＝かかりぐあい 0〜1、z＝いちばん奥の人 */
  const lightCover = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ w, /** @type {number} */ tilt) => {
    let k = 0, zMin = z;
    for (const id of Object.keys(actors)) { const h = actors[id]?.hinge; if (!h || !h.visible || h.parent !== root) continue; const P = h.position, gap = z - P.z; if (gap < -0.2 || gap > 4) continue;
      const q = Math.max(0, Math.min(1, (w / 2 + 0.75 - Math.abs(P.x - (x + Math.sin(tilt) * 0.9))) / 0.5)); if (q > 0) { k = Math.max(k, q); zMin = Math.min(zMin, P.z); } }
    return { k, z: zMin };
  };
  function updateBeams(/** @type {number} */ now, show = true) {
    if (beamsRoot !== root) {
      beamsRoot = root; beams = null;
      const spots = map?.stage?.beams; // 地図が場所を決めた帯 [[x, y]…]（1章ブックヌックの森。中なので昼も夜も同じ。2026-12-08）
      if (root && map && map.collision && (spots || (!interior && !DAY && /^erde-/.test(map.id || '')))) {
        const g = new THREE.Group(), list = [], H = map.height, mid = Math.floor(H / 2);
        for (const [n, f] of (spots || BEAM_FX).entries()) { // 地図の左・まん中・右で、歩ける地面のマスをさがす（まん中の行から上下へ）
          const x0 = spots ? f[0] : Math.round((map.width - 1) * f); let ty = spots ? f[1] : -1;
          for (let d = 0; d < H && ty < 0; d++) for (const y of [mid - d, mid + d]) if (ty < 0 && y > 0 && y < H - 1 && !isWallAt(map, x0, y)) ty = y;
          if (ty < 0) continue;
          const ground = heightOf(map, x0, ty) * HU, bx = x0 + 0.5, bz = ty + 0.3;
          const add = { color: BEAM_COLOR, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 };
          const beam = new THREE.Mesh(new THREE.PlaneGeometry(BEAM_W, BEAM_H), new THREE.MeshBasicMaterial({ map: beamTex, ...add }));
          beam.position.set(bx + Math.sin(BEAM_TILT) * BEAM_H / 2, ground + Math.cos(BEAM_TILT) * BEAM_H / 2, bz); beam.rotation.z = -BEAM_TILT; g.add(beam); // 上が右（月の方）へかたむく。根もとは地面のマスに
          const back = new THREE.Mesh(beam.geometry, beam.material.clone()); back.position.copy(beam.position); back.rotation.copy(beam.rotation); back.visible = false; g.add(back); // 人が帯に入ったとき、人の後ろに回す帯（逆光。779-586）
          const pool = new THREE.Mesh(new THREE.PlaneGeometry(BEAM_W * 1.5, BEAM_W * 1.5), new THREE.MeshBasicMaterial({ map: glowTex, ...add }));
          pool.rotation.x = -Math.PI / 2; pool.position.set(bx, ground + 0.03, bz + 0.2); pool.scale.y = 0.7; g.add(pool);
          const motes = Array.from({ length: BEAM_MOTES }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, ...add, color: 0xdfe8ff })); sp.scale.set(0.07, 0.07, 1); g.add(sp); return { sp, ph: i / BEAM_MOTES + n * 0.37 }; });
          /* 光に寄ってくる蛾（2026-12-11 自動改善）：夜の森の月の光の帯のまわりを、白っぽい小さな蛾が2匹、ひらひら不規則に回る（ちょうの絵を小さく、白っぽく。美術室の蛾の絵が届くまでのつなぎ）。地図が決めた帯（本の中の部屋）には出さない */
          const moths = spots ? [] : [0, 1].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: butterflyTex, color: 0xd8dae4, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); g.add(sp); return { sp, ph: i * 2.9 + n * 1.3, h: 1.4 + i * 0.9 }; });
          list.push({ beam, back, cover: 0, pool, motes, moths, bx, bz, ground, ph: n * 2.3 });
        }
        root.add(g); beams = { g, list };
      }
    }
    if (!beams) return;
    beams.g.visible = show;
    for (const b of beams.list) {
      const br = 0.75 + 0.25 * Math.sin(now * 0.35 + b.ph) * Math.sin(now * 0.13 + b.ph * 1.7); // ゆっくり息をする（雲が月を横切るように）
      const c = lightCover(b.bx, b.bz, BEAM_W, BEAM_TILT); b.cover += (c.k - b.cover) * 0.08; if (c.k > 0) b.back.position.z = c.z - 0.35; b.back.visible = b.cover > 0.01; b.back.material.opacity = BEAM_OP * br * b.cover;
      b.beam.material.opacity = BEAM_OP * br * (1 - 0.92 * b.cover); b.pool.material.opacity = BEAM_POOL_OP * br;
      for (const m of b.motes) { // 帯の中を、ゆっくり下りながら左右にゆれる粒（帯のかたむきにそって）
        const u = (now / 11 + m.ph) % 1, hgt = (1 - u) * BEAM_H * 0.7, along = Math.sin(BEAM_TILT) * hgt;
        m.sp.position.set(b.bx + along + Math.sin(now * 0.7 + m.ph * 9) * 0.25, b.ground + hgt + 0.2, b.bz + 0.05);
        m.sp.material.opacity = br * Math.min(1, u / 0.1, (1 - u) / 0.2) * (0.6 + 0.4 * Math.sin(now * 2.3 + m.ph * 13));
      }
      for (const m of b.moths) { // 帯のかたむきにそって、高さ h のあたりを、ゆがんだ輪をえがいて回る。羽は速く開け閉め（幅だけ細くする。反転はしない）
        const t = now * 1.1 + m.ph, hgt = m.h + 0.35 * Math.sin(t * 1.7) + 0.15 * Math.sin(t * 4.3), along = Math.sin(BEAM_TILT) * hgt;
        m.sp.position.set(b.bx + along + 0.5 * Math.cos(t) + 0.12 * Math.sin(t * 5.1), b.ground + hgt, b.bz + 0.3 * Math.sin(t) + 0.1);
        m.sp.scale.set(0.26 * (0.35 + 0.65 * Math.abs(Math.sin(now * 13 + m.ph))), 0.24, 1); m.sp.material.opacity = 0.55 + 0.35 * br;
      }
    }
  }
  let mist = null, mistRoot = null; const MIST_N = 10, MIST_SPEED = 0.18, MIST_COLOR = 0xc4cee6, MIST_GUST = 0.8, MIST_OP = 0.5;
  function updateMist(/** @type {number} */ now, show = true) {
    if (mistRoot !== root) {
      mistRoot = root; mist = null;
      if (root && map && !interior && !DAY && (/^meadow-/.test(map.id || '') || /^erde-(forest|a|b|c|deep)/.test(map.id || '') /* 森の道の夜にも（779-696）：木の根もとを低い霧がゆっくり流れる */)) {
        const g = new THREE.Group(), list = [], W = map.width + 8;
        for (let i = 0; i < MIST_N; i++) {
          const wood = /^erde-/.test(map.id || ''), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nightCloudTex, color: MIST_COLOR, depthWrite: false, transparent: true, opacity: 0, fog: !wood /* 森は霧（fog）が濃く、霧の帯がその色にとけて見えなかった */ }));
          const sw = 5 + (i % 3) * 1.5; sp.scale.set(sw, sw * 0.17 * (wood ? 1.4 : 1), 1); g.add(sp);
          const row = 2 + ((i * 5) % Math.max(1, map.height - 4)); // 奥から手前まで、行をばらす
          list.push({ sp, x0: (i / MIST_N) * W + ((i * 13) % 7) * 0.5, row, sp2: MIST_SPEED * (0.7 + (i % 4) * 0.15), op: (MIST_OP + (i % 3) * 0.06) * (wood ? 1.6 : 1), ph: i * 2.1, sw });
        }
        root.add(g); mist = { g, list, W };
      }
    }
    if (!mist) return;
    mist.g.visible = show;
    for (const m of mist.list) { // 地図のはしでうすく消えて、西のはしからまた出る。濃さは、ゆっくりふくらんだり、うすくなったり
      const x = -4 + ((m.x0 + now * m.sp2) % mist.W), edge = Math.max(0, Math.min(1, (x + 4) / 3, (mist.W - 4 - x) / 3));
      const tx = Math.max(0, Math.min(map.width - 1, Math.round(x))), ground = heightOf(map, tx, m.row) * HU;
      const gx = x + MIST_GUST * gustAt(root.localToWorld(gustW.set(x, 0, m.row)).x);
      m.sp.position.set(gx, ground + m.sw * 0.085 * 0.85 + Math.sin(now * 0.3 + m.ph) * 0.04, m.row + 0.5); // 霧の下のはしが地面にもぐって、まっすぐ切れて見えないように、地面の上に置く（2026-12-08）
      m.sp.scale.x = m.sw * (1 + 0.15 * Math.sin(now * 0.2 + m.ph));
      m.sp.material.opacity = m.op * edge * (0.75 + 0.25 * Math.sin(now * 0.25 + m.ph * 1.3));
    }
  }
  // 昼の空をわたる鳥の群れ（2026-12-06 自動改善）：昼の草原の空を、小さな鳥が5羽、くの字に並んで羽ばたきながら横切る。しばらく間をあけて、また来る。
  // ひらけた野の広さを、空の動きで見せる（野外のフィールドでよく見る演出）。夜は星、昼は鳥。空の高さは星と同じ、画面に見える帯
  let birds = null, birdsRoot = null;
  const hotBarTex = texOf(canvas(64, 12, (g) => { // 赤くほてった鉄の棒（779-444）：まん中ほど明るい黄みのだいだい、はしは暗い赤
    const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#7a1c0c'); gr.addColorStop(0.25, '#e0481a'); gr.addColorStop(0.5, '#ffb040'); gr.addColorStop(0.75, '#e0481a'); gr.addColorStop(1, '#7a1c0c');
    g.fillStyle = gr; g.beginPath(); g.roundRect(2, 3, 60, 6, 3); g.fill();
  }));
  const birdTex = texOf(canvas(64, 32, (g) => { // 鳥：やわらかく曲がった、くの字の翼（色はスプライトの color）
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, 12); g.quadraticCurveTo(20, 4, 32, 18); g.quadraticCurveTo(44, 4, 58, 12); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(32, 19, 3.5, 2.5, 0, 0, Math.PI * 2); g.fill();
  }));
  // つばめ（779-639）：昼の町で、ときどき1羽のつばめが、主人公たちの少し手前を、屋根の下の高さで横切る。
  // まん中で地面近くまですっと下がり、また上がる（つばめは低く速く、すべるように飛ぶ。空の高い群れの鳥とはちがう動き）
  let swallow = null, swallowRoot = null;
  function updateSwallow(/** @type {number} */ now, show = true) {
    if (swallowRoot !== root) {
      swallowRoot = root; swallow = null;
      if (root && map && !interior && DAY && (/^norn-/.test(map.id || '') && !/^norn-kingsroad/.test(map.id || '') || /^meadow-/.test(map.id || '') /* 草原の上も（779-640：つばめは草の上を低く飛んで虫をとる） */) && !quietMotion()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: birdTex, color: 0x262a36, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); swallow = { sp };
      }
    }
    if (!swallow) return;
    const T = CALM_TOWN.test(map.id || '') ? 50 : 13, run = 2.2, t = now % T, k = t / run, pass = Math.floor(now / T), dir = pass % 2 ? -1 : 1, sp = swallow.sp; // 13 秒（ノルンは 50 秒）に一度、2.2 秒で横切る
    if (k >= 1 || !show) { sp.visible = false; return; }
    const u = dir > 0 ? k : 1 - k, dip = Math.sin(Math.PI * k), x = critLook.x - 8 + u * 16, z = critLook.z + 2.2 + (pass % 3) * 0.4; /* うしろ（-1.6）では遠く小さく、2人の頭にかくれた。手前を横切る */
    sp.position.set(x, 3.2 - 2.0 * dip + Math.sin(now * 9) * 0.05, z); sp.material.opacity = Math.min(1, k * 8, (1 - k) * 8);
    const flap = (k > 0.3 && k < 0.7) ? 0.75 : 0.45 + 0.55 * Math.abs(Math.sin(now * 16)); // 下がりきる所は羽をひろげてすべる
    sp.scale.set(0.9, 0.45 * flap, 1); sp.material.rotation = -dir * Math.cos(Math.PI * k) * 0.5; sp.visible = true; // 下がるときは前へかたむき、上がるときは上を向く
  }
  // 鳥のかげ（779-645）：昼の草原で、ときどき空の高い所を飛ぶ大きな鳥（とび）のかげだけが、草の上を大きくすべっていく。
  // 鳥のすがたは見えない（森の絵で空がかくれている）。かげがゆるく曲がりながら通り、とちゅうで一度だけ羽ばたく（かげの幅がちぢむ）
  let hawkShade = null, hawkShadeRoot = null;
  const hawkShadeTex = texOf(canvas(128, 64, (g) => { g.filter = 'blur(2px)'; g.fillStyle = '#fff'; g.translate(64, 30); // 上から見た鳥：左右に長い羽、まるい頭、扇の尾（右向き＝頭が右）
    g.beginPath(); g.ellipse(4, 0, 15, 5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(20, 0, 5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-14, -3); g.lineTo(-28, -10); g.lineTo(-28, 10); g.lineTo(-14, 3); g.fill(); // 尾
    for (const sgn of [-1, 1]) { g.beginPath(); g.moveTo(10, 0); g.quadraticCurveTo(4, sgn * 18, -6, sgn * 30); g.lineTo(-12, sgn * 29); g.quadraticCurveTo(-8, sgn * 14, -6, 0); g.fill(); } // 羽（先が少し後ろへ）
  }));
  function updateHawkShade(/** @type {number} */ now, show = true) {
    if (hawkShadeRoot !== root) {
      hawkShadeRoot = root; hawkShade = null;
      if (root && map && !interior && DAY && /^meadow-/.test(map.id || '')) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: hawkShadeTex, color: 0x0c1408, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
        m.rotation.x = -Math.PI / 2; m.visible = false; root.add(m); hawkShade = { m };
      }
    }
    if (!hawkShade) return;
    const T = 29, run = quietMotion() ? 9 : 5.5, t = (now + 11) % T, k = t / run, m = hawkShade.m; // 29 秒に一度、5.5 秒で横切る（動きをへらす設定ではゆっくり）
    if (k >= 1 || !show) { m.visible = false; return; }
    const pass = Math.floor((now + 11) / T), dir = pass % 2 ? -1 : 1, u = dir > 0 ? k : 1 - k;
    const x = critLook.x - 10 + u * 20, z = critLook.z + 1.5 + Math.sin(k * Math.PI) * 2.2 * (pass % 3 - 1 || 0.6); // ゆるく曲がる道
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
    const flap = k > 0.45 && k < 0.6 ? 0.7 + 0.3 * Math.cos((k - 0.45) / 0.15 * Math.PI * 4) : 1; // とちゅうで一度羽ばたく
    m.position.set(x, gy + 0.04, z); m.rotation.z = (dir > 0 ? 0 : Math.PI) + Math.cos(k * Math.PI) * 0.25 * (pass % 3 - 1 || 0.6) * dir; m.scale.set(1, flap, 1);
    m.material.opacity = 0.3 * Math.min(1, k * 6, (1 - k) * 6); m.visible = true;
  }
  // 落ちるまつぼっくり（779-647）：昼のエルデの森で、ときどき上の枝からまつぼっくりが1つ落ち、地面で2回はねて、少しころがって止まる。
  // しばらくそこにあって、すっと消える（主人公たちの横、少しはなれた所）。動きをへらす設定では出さない
  let pineCone = null, pineConeRoot = null;
  const pineConeTex = texOf(canvas(40, 48, (g) => { g.translate(20, 25); // 茶色のたまご形に、うろこを重ねる
    g.fillStyle = '#6a4424'; g.beginPath(); g.ellipse(0, 0, 13, 19, 0, 0, Math.PI * 2); g.fill();
    for (let r = -14; r <= 14; r += 5) for (let c = -10; c <= 10; c += 6) { const w = Math.sqrt(Math.max(0, 1 - (r / 19) ** 2)) * 13; if (Math.abs(c + (r % 2 ? 3 : 0)) > w - 2) continue; g.fillStyle = (r + c) % 3 ? '#9a6a3c' : '#b07c48'; g.beginPath(); g.ellipse(c + (r % 2 ? 3 : 0), r, 3.6, 2.4, 0, 0, Math.PI); g.fill(); }
    g.strokeStyle = '#4a3018'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -19); g.lineTo(1, -23); g.stroke(); })); // じく
  function updatePineCone(/** @type {number} */ now, show = true) {
    if (pineConeRoot !== root) {
      pineConeRoot = root; pineCone = null;
      if (root && map && !interior && DAY && /^erde-(?!village)/.test(map.id || '') && !quietMotion()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pineConeTex, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.set(0.32, 0.38, 1) /* 0.2 では地面の小石ほどで目に入らなかった */; sp.visible = false; root.add(sp); pineCone = { sp, pass: -1, x: 0, z: 0 };
      }
    }
    if (!pineCone) return;
    const P = pineCone, T = 19, t = (now + 5) % T, pass = Math.floor((now + 5) / T), sp = P.sp;
    if (pass !== P.pass) { P.pass = pass; const side = pass % 2 ? -1 : 1; P.x = critLook.x + side * (2.2 + (pass * 0.37) % 1.4); P.z = critLook.z + 0.4 + (pass * 0.61) % 1.2; P.dir = -side; } // 落ちる所は毎回少しちがう
    if (t > 10 || !show) { sp.visible = false; return; }
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(P.x))), Math.max(0, Math.min(map.height - 1, Math.floor(P.z)))) * HU + 0.18;
    let y = gy, dx = 0, rot = 0;
    if (t < 0.9) { const k = t / 0.9; y = gy + 4.5 * (1 - k * k); rot = t * 6; } // 0.9 秒で落ちる（だんだん速く）
    else if (t < 1.45) { const k = (t - 0.9) / 0.55; y = gy + 0.45 * Math.sin(k * Math.PI); dx = k * 0.25; rot = 5.4 + k * 3; } // 1回め：大きくはねる
    else if (t < 1.75) { const k = (t - 1.45) / 0.3; y = gy + 0.12 * Math.sin(k * Math.PI); dx = 0.25 + k * 0.12; rot = 8.4 + k * 1.5; } // 2回め：小さく
    else { const k = Math.min(1, (t - 1.75) / 0.8), e = 1 - (1 - k) * (1 - k); dx = 0.37 + e * 0.18; rot = 9.9 + e * 1.4; } // ころがって止まる
    sp.position.set(P.x + dx * P.dir, y, P.z); sp.material.rotation = -rot * P.dir; sp.material.opacity = Math.min(1, t * 8, (10 - t) / 1.2); sp.visible = true; // 9〜10 秒でうすれて消える
  }
  // 夜のきつね（779-649）：夜の草原で、ときどき奥（主人公たちより向こう）をきつねが1匹、とことこ横切る。まん中で立ち止まって
  // こちらを見て（1.6 秒・主人公たちの横で）、また歩いていく。人が近いと出ない。動きをへらす設定では出さない。絵はコードの仮の絵
  let nightFox = null, nightFoxRoot = null;
  const foxTex = [1, -1].map((s) => [0, 1].map((f) => texOf(canvas(112, 72, (g) => { // s：1＝右向き、-1＝左向き（反転せず座標で描く）。f：足の運び（2コマ）
    const X = (/** @type {number} */ x) => 56 + s * x;
    g.strokeStyle = '#3a2418'; g.lineCap = 'round'; g.lineWidth = 3.4; const leg = (/** @type {number} */ x, /** @type {number} */ d) => { g.beginPath(); g.moveTo(X(x), 44); g.lineTo(X(x + d), 64); g.stroke(); };
    if (f) { leg(-16, 5); leg(-10, -5); leg(14, 5); leg(20, -4); } else { leg(-16, -4); leg(-10, 4); leg(14, -4); leg(20, 4); }
    g.fillStyle = '#c0682c'; g.beginPath(); g.moveTo(X(-22), 38); g.quadraticCurveTo(X(-44), 30, X(-52), 44); g.quadraticCurveTo(X(-40), 52, X(-22), 46); g.fill(); // しっぽ
    g.fillStyle = '#f2e6d4'; g.beginPath(); g.ellipse(X(-50), 44, 5, 4, 0, 0, Math.PI * 2); g.fill(); // しっぽの先の白
    g.fillStyle = '#c8722e'; g.beginPath(); g.ellipse(X(0), 40, 24, 9.5, 0, 0, Math.PI * 2); g.fill(); // からだ
    g.beginPath(); g.moveTo(X(18), 36); g.lineTo(X(30), 24); g.lineTo(X(44), 30); g.lineTo(X(34), 38); g.lineTo(X(20), 44); g.fill(); // 首と頭
    g.fillStyle = '#f2e6d4'; g.beginPath(); g.moveTo(X(26), 34); g.lineTo(X(44), 30); g.lineTo(X(34), 39); g.lineTo(X(20), 44); g.fill(); // ほおとむねの白
    g.fillStyle = '#a85a26'; for (const e of [[28, 14], [34, 16]]) { g.beginPath(); g.moveTo(X(e[0] - 3), 26); g.lineTo(X(e[0]), e[1]); g.lineTo(X(e[0] + 3), 26); g.fill(); } // 耳
    g.fillStyle = '#1a120c'; g.beginPath(); g.arc(X(44), 30, 1.8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(X(34), 27, 1.4, 0, Math.PI * 2); g.fill(); // 鼻と目
  }))));
  function updateNightFox(/** @type {number} */ now, show = true) {
    if (nightFoxRoot !== root) {
      nightFoxRoot = root; nightFox = null;
      if (root && map && !interior && !DAY && /^meadow-/.test(map.id || '') && !quietMotion()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: foxTex[0][0], color: 0x6e6c78 /* 夜の色（月あかり）。0x9c948c ではオレンジが夜にしては明るすぎた（779-650） */, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); nightFox = { sp, pass: -1, z: 0, near: false };
      }
    }
    if (!nightFox) return;
    const F = nightFox, T = 31, run = 9, t = (now + 13) % T, pass = Math.floor((now + 13) / T), sp = F.sp;
    if (pass !== F.pass) { F.pass = pass; F.z = Math.max(1.5, critLook.z - 4.6 - (pass % 3) * 0.6); /* 3.2 では主人公の頭のすぐうしろで、からだにかくれた */ F.near = Math.abs(F.z - leadAt.z) < 1.5; }
    if (t >= run || !show || F.near) { sp.visible = false; return; }
    const dir = pass % 2 ? -1 : 1, stop = t > 2.3 && t < 3.9, w = t < 2.3 ? t : t < 3.9 ? 2.3 : t - 1.6, /* 主人公のうしろでなく、横で立ち止まる */ u = w / (run - 1.6), x = critLook.x + dir * (-8 + 16 * u);
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(F.z)))) * HU;
    const tex = foxTex[dir > 0 ? 0 : 1][stop ? 0 : Math.floor(now * 7) % 2]; if (sp.material.map !== tex) { sp.material.map = tex; sp.material.needsUpdate = true; }
    sp.position.set(x, gy + 0.45 + (stop ? 0 : Math.abs(Math.sin(now * 11)) * 0.03), F.z); sp.scale.set(1.4, 0.9, 1); sp.material.opacity = Math.min(1, t * 2, (run - t) * 2); sp.visible = true;
  }
  // きのこの胞子（779-661）：昼のエルデの森で、主人公たちが根もとのきのこのそばを通ると、かさから金色の胞子がふわっと舞い上がり、
  // ゆらゆらただよって消える（同じきのこは 12 秒に 1 回まで）。夜は、光るきのこと同じ青緑の、光る胞子がふわっと上がる（779-723）。動きをへらす設定では出さない
  let spores = null, sporesRoot = null;
  function updateSpores(/** @type {number} */ now, show = true) {
    if (sporesRoot !== root) {
      sporesRoot = root; spores = null;
      if (root && map && !interior && /^erde-/.test(map.id || '') && map.id !== 'erde-village' && !quietMotion()) {
        const sp = Array.from({ length: DAY ? 7 : 9 }, () => { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: DAY ? 0xf0d890 : 0x70f0e0 /* 夜：光るきのこの青緑 */, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); b.visible = false; root.add(b); return b; });
        spores = { sp, q: null, t0: -99 };
      }
    }
    if (!spores) return;
    const S = spores, list = shrooms?.list ?? [];
    if (now - S.t0 > 2.8) { // 次の胞子：主人公がそばに来たきのこ
      const q = list.find((c) => Math.hypot(c.x - leadAt.x, c.y - leadAt.z) < 2.4 /* 1.5 では主人公たちのうしろで舞ってかくれた */ && now - (c.sporeAt ?? -99) > 12);
      if (q) { q.sporeAt = now; S.q = q; S.t0 = now; }
    }
    const t = now - S.t0, q = S.q, on = show && q && t < 2.8;
    S.sp.forEach((b, i) => {
      b.visible = !!on; if (!on) return;
      const h = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(q.x))), Math.max(0, Math.min(map.height - 1, Math.floor(q.y)))) * HU, a = i * 0.9, u = Math.min(1, t / 2.8);
      b.position.set(q.x + Math.sin(a) * 0.12 + (0.45 + 0.25 * Math.sin(a * 3)) * Math.sin(a + t * 1.6) * u, h + q.w * 0.62 + (0.9 + 0.35 * (i % 3)) * (1 - (1 - u) * (1 - u)), q.y + 0.05 + Math.cos(a) * 0.08); // かさの上から、ひろがりながらふわっと上がる
      const r = (0.13 + 0.05 * (i % 2)) * (DAY ? 1 : 1.25) /* 0.07 では点だった。夜は光の粒なので少し大きく */; b.scale.set(r, r, 1); b.material.opacity = Math.min(1, t * 4) * (1 - u) * 0.95; // すぐに出て、ゆっくりうすれる
    });
  }
  // 時計塔の鳩（779-663）：30 秒でひとめぐり。0〜14 秒はとまってときどきつつく、14〜17 秒で右上へ飛びたって遠ざかり、25〜28 秒で左上から舞いおりる
  /** @type {{root:any, list:{m:any, x0:number, k:number}[], y0:number, ph:number}[]} */ let towerFlocks = [];
  function updateTowerFlock(/** @type {number} */ now, show = true) {
    if (towerFlocks.length && towerFlocks[0].root !== root) towerFlocks = towerFlocks.filter((q) => q.root === root);
    for (const F of towerFlocks) for (const q of F.list) {
      const t = (now + F.ph + q.k * 0.25) % 30, flap = pigeonFlyTex[Math.floor(now * 10 + q.k) % 3], M = q.m.material;
      let x = q.x0, y = F.y0, s = 1, op = 1, tex = (Math.floor((now + q.k * 1.7) / 1.3) % 5 === 0) ? pigeonPeckTex : pigeonTex;
      if (t >= 14 && t < 17) { const u = (t - 14) / 3; x += u * (5 + q.k); y += u * u * 3.5 + u * 0.8; s = 1 - u * 0.45; op = u < 0.7 ? 1 : (1 - u) / 0.3; tex = flap; } // 飛びたち：右上へ、遠ざかって小さく
      else if (t >= 17 && t < 25) op = 0;
      else if (t >= 25 && t < 28) { const u = (t - 25) / 3, v = 1 - u; x -= v * (5 - q.k); y += v * v * 3.5 + v * 0.8; s = 1 - v * 0.45; op = u < 0.3 ? u / 0.3 : 1; tex = u < 0.92 ? flap : pigeonTex; } // 舞いもどり：左上から、近づいて大きく
      q.m.visible = show && op > 0.01; q.m.position.x = x; q.m.position.y = y; q.m.scale.set(s, s, 1); M.opacity = op; if (M.map !== tex) { M.map = tex; M.needsUpdate = true; }
    }
  }
  // 卓のサイコロ（779-662）：10〜12 秒ごとに、2つのサイコロが卓の上ではずみながら転がり（目が次々にかわる）、止まる。動きをへらす設定では止まったまま
  /** @type {any[]|null} */ let diceTex = null; /** @type {{root:any, list:{sp:any, x0:number, z0:number}[], y0:number, ph:number, n:number}[]} */ let diceSets = [];
  function updateDice(/** @type {number} */ now, show = true) {
    if (diceSets.length && diceSets[0].root !== root) diceSets = diceSets.filter((q) => q.root === root);
    if (!diceSets.length || quietMotion()) return;
    for (const D of diceSets) {
      const T = 10 + (D.n % 3), k = Math.floor((now + D.ph) / T), t = (now + D.ph) % T, R = 0.9;
      D.list.forEach((q, i) => {
        q.sp.visible = show; if (!show) return;
        const u = Math.min(1, Math.max(0, (t - i * 0.08) / R)), hop = u < 1 ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.22 * (1 - u) : 0; // 3回はずんで止まる
        q.sp.position.set(q.x0 - 0.5 * (1 - u) * (1 - u) * (u > 0 ? 1 : 0), D.y0 + 0.1 + hop, q.z0);
        q.sp.material.rotation = u < 1 && u > 0 ? (1 - u) * 9 * (i ? -1 : 1) : 0;
        const f = u < 1 && u > 0 ? Math.floor(now * 14 + i * 3) % 6 : (k * 7 + i * 4 + D.n) % 6; q.sp.material.map = diceTex?.[f] ?? q.sp.material.map; // 転がるあいだは目がかわり、止まると決まった目
      });
    }
  }
  // 街灯の下の水たまり（779-659）：夜、ノルンの通りの街灯 2 本に 1 本、足もとの石畳に小さな水たまりがあり、街灯の明かりが縦に長くうつって、
  // 水面のさざ波でゆらゆらゆれる（夜の町の、ぬれた石畳）。動きをへらす設定では、うつりこみはゆれない
  /** @type {{root:any, refl:any[], ph:number, x:number, z:number, y:number}[]} */ let lampPuddles = [], lampPuddleRoot = null;
  function updateLampPuddle(/** @type {number} */ now, show = true) {
    if (lampPuddleRoot !== root) {
      lampPuddleRoot = root; lampPuddles = [];
      const lamps = root && map && !interior && !DAY && /^norn-(south-street|west-street|east-street|se|sw|ne|nw|plaza|square)/.test(map.id || '') ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:lamp') : [];
      lamps.forEach((lp, n) => {
        if (n % 2) return; // 2 本に 1 本
        const x = lp.x + 0.5 + (lp.x < map.width / 2 ? 1 : -1) * 0.95 /* 通りのまん中の側（石畳）。外側は草の上で見えなかった */, z = lp.y + 1.15, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85), new THREE.MeshBasicMaterial({ map: puddleTex, color: 0x2a2c38, transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        pm.rotation.x = -Math.PI / 2; pm.position.set(x, gy + 0.025, z); pm.renderOrder = -1; root.add(pm);
        const refl = [[0xffb050, 0.85, 0.82, 1], [0xfff0c0, 0.36, 0.7, 1]] /* 0.5・0.22 のはばでは小さな点で、明かりのうつりこみに見えにくかった（779-660） */ /* 地面はななめに見えるので、たて（奥行き）は水たまりいっぱいに（はじめは小さな点に見えた） */.map(([c, w, d, o]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: o, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.03, z - 0.05); m.scale.set(w, d, 1); m.renderOrder = 0; m.userData.base = [w, d, o]; root.add(m); return m; }); // 街灯の明かりのうつりこみ：縦に長い光（外はオレンジ、まん中は白っぽく）
        lampPuddles.push({ root, refl, ph: n * 1.9, x, z, y: gy });
      });
    }
    if (!lampPuddles.length || quietMotion()) return;
    for (const q of lampPuddles) q.refl.forEach((m, i) => { const [w, d, o] = m.userData.base, t = now * 2.4 + q.ph + i; m.visible = show; m.scale.set(w * (1 + 0.22 * Math.sin(t * 1.3) + 0.1 * Math.sin(t * 3.7)), d * (1 + 0.08 * Math.sin(t * 0.9)), 1); m.material.opacity = o * (0.75 + 0.25 * Math.sin(t * 2.1 + 1)); }); // さざ波で横にゆれ、明るさもちらちら
  }
  // 門の前のつむじ風（779-658）：昼、ノルンの門の塔の前で、ときどき（21 秒に 1 回）小さなつむじ風がおき、落ち葉が 5 枚くるくる輪をかいて舞い上がり、
  // 土ぼこりがふわっと立って、通りのほうへ少し流れて消える（門をぬける風）。主人公たちに近い門の塔の前。動きをへらす設定では出さない
  let whirl = null, whirlRoot = null;
  // ちょうのダンス（779-716）：昼の草原で、ときどき主人公たちの横の草むらから、ちょうちょが2匹、たがいのまわりをくるくる回りながら、
  // らせんをえがいて空へ上がっていき、高い所で見えなくなる（春の野でよく見る、2匹の追いかけっこ）。動きをへらす設定では出さない
  let dance = null, danceRoot = null;
  function updateDance(/** @type {number} */ now, show = true) {
    if (danceRoot !== root) {
      danceRoot = root; dance = null;
      if (root && map && !interior && DAY && /^meadow-/.test(map.id || '') && !quietMotion()) {
        const bs = [0xf2a860 /* 白は城壁と草の前でとけた */, 0xf8da6c].map((c) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: butterflyTex, color: c, toneMapped: false, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); return sp; });
        dance = { bs, pass: -1, x: 0, z: 0, gy: 0 };
      }
    }
    if (!dance) return;
    const Q = dance, t = (now + 15) % DANCE_GAP, pass = Math.floor((now + 15) / DANCE_GAP);
    if (pass !== Q.pass) { Q.pass = pass; const side = pass % 2 ? -1 : 1; // 主人公たちの横、左右かわりばんこ
      Q.x = Math.max(1, Math.min(map.width - 2, critLook.x + side * 2.4)); Q.z = Math.max(2, Math.min(map.height - 2, critLook.z + 0.3));
      Q.gy = heightOf(map, Math.floor(Q.x), Math.floor(Q.z)) * HU; }
    const on = show && t < DANCE_DUR, k = t / DANCE_DUR, fade = Math.min(1, t * 2, (DANCE_DUR - t) * 1.2);
    Q.bs.forEach((sp, i) => { sp.visible = on; if (!on) return;
      const a = t * 4.6 + i * Math.PI, r = DANCE_R * (1 + 0.35 * Math.sin(t * 1.7 + i)), drift = Math.sin(t * 0.8) * 0.5; // 2匹が向かいあって回る。ときどき近づき、はなれる
      sp.position.set(Q.x + drift + Math.cos(a) * r, Q.gy + 0.3 + DANCE_TOP * k * k + Math.sin(a * 0.5 + i) * 0.12, Q.z + Math.sin(a) * r * 0.6);
      sp.scale.set(DANCE_W * (0.25 + 0.75 * Math.abs(Math.sin(t * 17 + i * 1.3))), DANCE_W, 1); sp.material.opacity = fade; }); // 羽をぱたぱた
  }
  function updateWhirl(/** @type {number} */ now, show = true) {
    if (whirlRoot !== root) {
      whirlRoot = root; whirl = null;
      const towers = root && map && !interior && DAY && map.id === 'meadow-c' /* 草原の南門の前（779-714）。ノルンの中では巻かない */ && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:gate-tower') : [];
      if (towers.length) {
        const leaves = [0xc89a3a, 0x9a6a30, 0x7a8a3a, 0xd8b050, 0xa8783a].map((c) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: treeLeafTex, color: c, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); return sp; });
        const dust = [0, 1].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xd8ccb4, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); return sp; });
        whirl = { leaves, dust, towers, pass: -1, at: null, dir: 1 };
      }
    }
    if (!whirl) return;
    const W = whirl, T = 21, t = (now + 6) % T, pass = Math.floor((now + 6) / T), D = 4.5;
    if (pass !== W.pass) { W.pass = pass; const tw = (W.towers.filter((q) => q.y < critLook.z).length ? W.towers.filter((q) => q.y < critLook.z) : W.towers).slice().sort((p, q) => Math.hypot(p.x - critLook.x, p.y - critLook.z) - Math.hypot(q.x - critLook.x, q.y - critLook.z))[0]; W.dir = tw.x < map.width / 2 ? 1 : -1; W.at = [tw.x + tw.w / 2 + W.dir * (tw.w / 2 + 1.2), Math.max(leadAt.z + 0.2, tw.y + tw.h + 1.5) /* 通りの奥（家の前）では家の絵（深さを書く）にかくれたので、主人公たちと同じ列に */]; if (Math.abs(W.at[0] - leadAt.x) < 2.2) W.at[0] = leadAt.x + W.dir * 2.6; /* 主人公たちのうしろにかくれるときは、通りの側へずらす */ } // 奥の塔の、通りの側の前（手前の塔の前ではカメラに近すぎ、葉が画面いっぱいに大きく見えた）
    const on = show && W.at && t < D, k = t / D, fade = Math.min(1, t * 2.5, (D - t) / 1);
    const [x0, z0] = W.at ?? [0, 0], cx = x0 + W.dir * 1.6 * k, gy = on ? heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(cx))), Math.max(0, Math.min(map.height - 1, Math.floor(z0)))) * HU : 0; // 通りのほうへ少し流れる
    W.leaves.forEach((sp, i) => {
      sp.visible = on; if (!on) return;
      const h = Math.min(1, Math.max(0, k * 1.4 - i * 0.07)), a = i * 1.26 + t * (6 - h * 2), r = 0.22 + 0.45 * h; // 下は速く小さく回り、上ほど大きくゆっくり
      sp.position.set(cx + Math.cos(a) * r, gy + 0.1 + 1.9 * h, z0 + Math.sin(a) * r * 0.6);
      sp.material.rotation = a * 1.7; sp.scale.set(0.55, 0.55 * (0.4 + 0.6 * Math.abs(Math.cos(a * 2))), 1); sp.material.opacity = fade; // くるくる裏返る
    });
    W.dust.forEach((sp, i) => {
      sp.visible = on; if (!on) return;
      const g = Math.min(1, t / 1.5); sp.position.set(cx + (i ? 0.3 : -0.25), gy + 0.25 + 0.3 * g + i * 0.2, z0 + 0.1);
      sp.scale.set(0.8 + 0.9 * g, 0.6 + 0.6 * g, 1); sp.material.opacity = 0.35 * fade; // うすい土ぼこり
    });
  }
  // 洗濯物のそばのシャボン玉（779-655）：昼、町の洗濯ひもの下から、シャボン玉が 3 つ、ときどき（11 秒に 1 回）ふわふわ上がり、
  // 風に横へ流されながら、虹色にうつろって、ぱちんと消える（洗濯の日の石けんの泡）。主人公たちに近い洗濯ひもから。動きをへらす設定では出さない
  let soap = null, soapRoot = null;
  function updateSoap(/** @type {number} */ now, show = true) {
    if (soapRoot !== root) {
      soapRoot = root; soap = null;
      const lines = root && map && !interior && DAY && /^norn-/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => /^placeholder:(se_)?laundry$/.test(i.asset)) : [];
      if (lines.length) {
        const sp = [0, 1, 2].map(() => { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, depthWrite: false, transparent: true, fog: false })); b.visible = false; root.add(b); return b; });
        soap = { sp, lines, pass: -1, L: null };
      }
    }
    if (!soap) return;
    const Q = soap, T = 11, t = (now + 5) % T, pass = Math.floor((now + 5) / T);
    if (pass !== Q.pass) { Q.pass = pass; Q.L = Q.lines.slice().sort((p, q) => Math.abs(p.x + p.w / 2 - critLook.x) - Math.abs(q.x + q.w / 2 - critLook.x))[0]; }
    const L = Q.L, gy = L ? heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(L.x + L.w / 2))), Math.max(0, Math.min(map.height - 1, Math.floor(L.y)))) * HU : 0;
    Q.sp.forEach((b, i) => {
      const u = t - i * 0.7, life = 5.5 - i * 0.6; // 1 つずつ少しおくれて出る。上のほうまで行くものと、早く消えるもの
      if (!show || !L || u < 0 || u > life + 0.15) { b.visible = false; return; }
      const k = Math.min(1, u / life), pop = u > life ? (u - life) / 0.15 : 0, x0 = L.x + L.w * (0.3 + 0.2 * i + 0.1 * ((pass * 0.618) % 1));
      b.position.set(x0 + 0.9 * k + 0.18 * Math.sin(u * 1.7 + i * 2), gy + 1.1 + 2.4 * k + 0.12 * Math.sin(u * 2.3 + i), L.y + L.h + 3 /* + 0.4 では家の絵（深さを書く）のうしろにかくれた */); // 風で右へ流れながら、ゆらゆら上がる
      const r = (0.5 - i * 0.08) /* 0.2 では小さく、白い壁にまぎれて見えなかった */ * (1 + 0.06 * Math.sin(u * 7 + i)) * (1 + pop * 0.8); b.scale.set(r, r, 1); // ゆらゆらゆがむ。消えるときは少し広がる
      b.material.color.setHSL((u * 0.12 + i * 0.3) % 1, 0.85, 0.62); b.material.opacity = Math.min(0.9, u * 3) * (1 - pop); b.visible = true; // 虹色にうつろう
    });
  }
  // 作業台のかんなくず（779-654）：昼、ノルンの職人通りで、作業台の上のかんなくず（くるっと巻いたうすい木）が、ときどき（13 秒に 1 回）風にあおられて台のはしからこぼれ、
  // くるくる回って地面に落ち、少しころがって消える。主人公たちに近い作業台から。動きをへらす設定では出さない
  const shavingTex = texOf(canvas(48, 40, (g) => { // かんなくず（コードで描いた仮の絵）：うすい木の帯がくるっと巻いた形
    g.lineCap = 'round';
    for (const [c, w] of [['#a87c48', 7], ['#f0d49c', 4.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(4, 30); g.bezierCurveTo(14, 36, 30, 34, 36, 24); g.arc(28, 20, 8, 0.45, 0.45 + Math.PI * 1.7, false); g.stroke(); }
    g.strokeStyle = '#fff2cc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, 29); g.bezierCurveTo(16, 33, 28, 31, 33, 24); g.stroke(); // つや
  }));
  const KICK_NEAR = 1.3, KICK_T = 2.4, KICK_DX = 0.9, KICK_DZ = 1, KICK_Z = 0.85; // けられたかんなくず（779-741）：近さ（マス）・ころがる秒・ころがるはば（横・手前）・箱の前の床（箱のマスの上のはしから）。手前へもころがす（横だけでは箱の前に立つ人の足にかくれた）
  let shaving = null, shavingRoot = null; const BENCH_TOP = 0.73; // 作業台の天板の高さ（絵の高さ × これ。8135 で天板の上の線に合わせた）
  function updateShaving(/** @type {number} */ now, show = true) {
    if (shavingRoot !== root) {
      shavingRoot = root; shaving = null;
      const benches = root && map && !interior && DAY && /^norn-/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:nw_workbench') : [];
      const boxes = root && map && interior && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:furn-materials_box') : []; // 小工房の材料箱（779-741）
      if (benches.length || boxes.length) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shavingTex, depthWrite: false, transparent: true, alphaTest: 0.1 })); sp.visible = false; root.add(sp);
        shaving = { sp, benches, boxes, pass: -1, b: null, side: 1, t0: -99 };
      }
    }
    if (!shaving) return;
    if (shaving.boxes.length) { // けられたかんなくず（779-741）：小工房で、だれかが材料箱の前を通ると、箱の前の床に落ちていたかんなくずが1つ、足にけられて、くるくるころがって止まり、消える（昼も夜も。同じ人がいるあいだは1回だけ）
      const S = shaving, sp = S.sp, near = S.boxes.find((b) => Math.hypot(leadAt.x - (b.x + (b.w || 1) / 2), leadAt.z - (b.y + 0.5)) < KICK_NEAR);
      if (near && now - S.t0 > KICK_T + 1 && S.b !== near) { S.t0 = now; S.b = near; S.side = leadAt.x <= near.x + (near.w || 1) / 2 ? 1 : -1; } // 人のいない側へころがる
      if (!near && now - S.t0 > KICK_T) S.b = null; // はなれたら、また次に来たとき
      const t = now - S.t0, b = S.b; if (!show || !b || t > KICK_T) { sp.visible = false; return; }
      const u = t / KICK_T, e = u * (2 - u), x0 = b.x + (b.w || 1) * 0.75 /* 絵の右下のかんなくずの山（materials_box.webp の 0.62〜0.84） */, z = b.y + KICK_Z;
      const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x0))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
      sp.position.set(x0 + S.side * KICK_DX * e, gy + 0.06 + 0.1 * Math.max(0, Math.sin(Math.min(1, u * 3) * Math.PI)), z + KICK_DZ * e); sp.material.rotation = -S.side * e * 9; sp.scale.set(0.3, 0.25, 1); sp.material.opacity = Math.min(1, t * 6, (KICK_T - t) / 0.6); sp.visible = true;
      return;
    }
    const S = shaving, T = 13, t = (now + 2) % T, pass = Math.floor((now + 2) / T), sp = S.sp;
    if (pass !== S.pass) { S.pass = pass; S.b = S.benches.slice().sort((p, q) => Math.abs(p.x + p.w / 2 - critLook.x) - Math.abs(q.x + q.w / 2 - critLook.x))[0]; S.side = pass % 2 ? -1 : 1; } // いちばん近い作業台。左右のはしを交代で
    if (!show || !S.b || t > 6) { sp.visible = false; return; }
    const b = S.b, x0 = b.x + b.w / 2 + S.side * b.w * 0.3 /* 0.36 では台の絵の外だった */, z = b.y + 0.55, top = (b.standH ?? 1.5) * BENCH_TOP;
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x0))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
    let x = x0, y = gy + top, rot = 0;
    if (t < 0.7) { x = x0 + S.side * 0.12 * (t / 0.7); rot = 0.3 * Math.sin(t * 9); } // 台の上で風にゆれて、はしへすべる
    else if (t < 1.6) { const u = (t - 0.7) / 0.9; x = x0 + S.side * (0.12 + 0.35 * u); y = gy + top * (1 - u * u) + 0.06; rot = S.side * u * 7; } // くるくる回って落ちる
    else { const u = Math.min(1, (t - 1.6) / 1.2); x = x0 + S.side * (0.47 + 0.3 * (u * (2 - u))); y = gy + 0.06; rot = S.side * (7 + 3 * u * (2 - u)); } // 地面で少しころがって止まる
    sp.position.set(x, y + 0.08, z); sp.material.rotation = -rot; sp.scale.set(0.4, 0.33, 1); /* 0.3 では小さかった */ sp.material.opacity = Math.min(1, t * 5, (6 - t) / 1.2); sp.visible = true;
  }
  // ベッドの下の綿ぼこり（779-744）：子どもの部屋で、だれかがベッドのそばを通ると、ベッドの下から灰色の綿ぼこりが1つ、歩いた風でふわっと
  // 転がり出て、少しふるえて止まり、またベッドの下へすべってもどる（同じ人がいるあいだは1回だけ）。動きをへらす設定では出さない
  const dustBunTex = texOf(canvas(48, 40, (g) => { // 綿ぼこり（コードで描いた仮の絵）：灰色のふわふわした丸に、細い毛がはみ出す
    const r = (() => { let v = 7; return () => (v = (v * 1664525 + 1013904223) >>> 0) / 4294967296; })();
    const gr = g.createRadialGradient(24, 24, 2, 24, 24, 15); gr.addColorStop(0, 'rgba(150,140,132,.95)'); gr.addColorStop(0.7, 'rgba(120,110,104,.75)'); gr.addColorStop(1, 'rgba(110,100,96,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(24, 24, 16, 12, 0, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, l0 = 6 + r() * 6, l1 = l0 + 3 + r() * 6; g.strokeStyle = r() < 0.4 ? 'rgba(210,204,196,.8)' : 'rgba(96,88,84,.7)'; g.lineWidth = 0.8 + r() * 0.6; g.beginPath(); g.moveTo(24 + Math.cos(a) * l0 * 1.3, 24 + Math.sin(a) * l0); g.lineTo(24 + Math.cos(a + (r() - 0.5) * 0.6) * l1 * 1.3, 24 + Math.sin(a) * l1); g.stroke(); }
  }));
  const BUN_NEAR = 1.4, BUN_T = 4, BUN_DX = 0.7, BUN_DZ = 0.55, BUN_Z = 0.7, BUN_S = 0.36; /* 0.3・0.45 では、通った人の足もとで小さく、くつにかさなった */ // 近さ（マス）・全部の秒・出るはば（横・手前）・ベッドの下（ベッドのマスの上のはしから）・大きさ
  /** @type {{sp:any, beds:any[], b:any, t0:number, side:number}|null} */ let dustBun = null; /** @type {any} */ let dustBunRoot = null;
  function updateDustBunny(/** @type {number} */ now, show = true) {
    if (dustBunRoot !== root) {
      dustBunRoot = root; dustBun = null;
      const beds = root && map && interior && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:furn-child_bed') : [];
      if (beds.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustBunTex, color: DAY ? 0xffffff : 0xb0a8a4, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp); dustBun = { sp, beds, b: null, t0: -99, side: 1 }; }
    }
    if (!dustBun) return;
    const S = dustBun, sp = S.sp, near = S.beds.find((b) => Math.hypot(leadAt.x - (b.x + (b.w || 1) / 2), leadAt.z - (b.y + 0.5)) < BUN_NEAR);
    if (near && now - S.t0 > BUN_T + 1 && S.b !== near) { S.t0 = now; S.b = near; S.side = leadAt.x <= near.x + (near.w || 1) / 2 ? 1 : -1; } // 人のいない側へ
    if (!near && now - S.t0 > BUN_T) S.b = null;
    const t = now - S.t0, b = S.b; if (!show || !b || t > BUN_T) { sp.visible = false; return; }
    const out = t < 1.3 ? 1 - (1 - t / 1.3) ** 2 : t < 2.8 ? 1 : 1 - ((t - 2.8) / 1.2) ** 2; // 出る → ふるえて止まる → もどる
    const x0 = b.x + (b.w || 1) * (S.side > 0 ? 0.7 : 0.3), z0 = b.y + BUN_Z, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x0))), Math.max(0, Math.min(map.height - 1, Math.floor(z0)))) * HU;
    const jit = t > 1.3 && t < 2.8 ? Math.sin(t * 23) * 0.012 : 0;
    sp.position.set(x0 + S.side * BUN_DX * out + jit, gy + BUN_S * 0.35 + 0.02 * Math.abs(Math.sin(t * 9)) * (t < 1.3 ? 1 : 0), z0 + BUN_DZ * out); sp.material.rotation = -S.side * out * 2.4;
    sp.scale.set(BUN_S * (1 + jit * 4), BUN_S * 0.8, 1); sp.material.opacity = Math.min(1, out * 2.5); sp.visible = true;
  }
  // 畑のもぐら（779-653）：昼、エルデ村の野菜畑のはしの土が、ときどき（17 秒に 1 回）もこっと盛りあがり、もぐらが顔を出して、
  // 鼻をひくひく・左右をきょろきょろしてから、また土にもぐる。土の山はしばらく残って消える。主人公たちのいちばん近い畑のはし（近すぎる所はよける）。動きをへらす設定では出さない
  const moleTex = texOf(canvas(64, 52, (g) => { // もぐらの頭（コードで描いた仮の絵）：まるい灰茶の頭、うすい鼻先、ピンクの鼻、小さな黒い目、前に出した白っぽい手
    g.fillStyle = '#4a3e38'; g.beginPath(); g.ellipse(32, 30, 22, 20, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5e5048'; g.beginPath(); g.ellipse(28, 24, 12, 9, -0.3, 0, Math.PI * 2); g.fill(); // 毛のつや
    g.fillStyle = '#7a685c'; g.beginPath(); g.ellipse(32, 16, 7, 8, 0, 0, Math.PI * 2); g.fill(); // 鼻先
    g.fillStyle = '#e89aa0'; g.beginPath(); g.ellipse(32, 10, 5, 4, 0, 0, Math.PI * 2); g.fill(); // ピンクの鼻
    g.fillStyle = '#141010'; for (const x of [24, 40]) { g.beginPath(); g.arc(x, 23, 1.8, 0, Math.PI * 2); g.fill(); } // 小さな目
    g.fillStyle = '#e8cfc0'; for (const x of [16, 48]) { g.beginPath(); g.ellipse(x, 44, 7, 5, 0, 0, Math.PI * 2); g.fill(); } // 手
    g.strokeStyle = '#a08070'; g.lineWidth = 1; for (const x of [16, 48]) for (const d of [-4, 0, 4]) { g.beginPath(); g.moveTo(x + d, 42); g.lineTo(x + d * 1.3, 48); g.stroke(); } // 手の爪
  }));
  const moundTex = texOf(canvas(96, 40, (g) => { // 盛りあがった土の山
    g.fillStyle = '#5a3e28'; g.beginPath(); g.ellipse(48, 40, 46, 30, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = '#7a5838'; g.beginPath(); g.ellipse(44, 40, 34, 22, 0, Math.PI, Math.PI * 2); g.fill();
    for (let i = 0; i < 26; i++) { const x = 12 + (i * 37) % 72, y = 18 + (i * 13) % 20; g.fillStyle = i % 3 ? '#8e6a44' : '#4a321e'; g.fillRect(x, y, 3, 2); } // 土のつぶ
  }));
  let mole = null, moleRoot = null;
  function updateMole(/** @type {number} */ now, show = true) {
    if (moleRoot !== root) {
      moleRoot = root; mole = null;
      const beds = root && map && !interior && DAY && (map.id === 'erde-village' || /^meadow-/.test(map.id || '')) && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === (map.id === 'erde-village' ? 'placeholder:garden_vegetable_patch' : 'placeholder:wildflowers' /* 草原では野の花のそばの草に（779-715） */)) : [];
      if (beds.length) {
        const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: moleTex, depthWrite: false, transparent: true, alphaTest: 0.1 })), hill = new THREE.Sprite(new THREE.SpriteMaterial({ map: moundTex, depthWrite: false, transparent: true, opacity: 0 }));
        head.visible = hill.visible = false; head.renderOrder = 1; hill.renderOrder = 2; /* 土の山を前に描いて、頭の下をかくす */ root.add(head, hill);
        const things = (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => /basket|well|trough|bench|firewood|fence|lantern|pots|rock|bush|tree|signpost/.test(i.asset)); // かご・井戸などのそばはよける（はじめ、かごのうしろに出てかくれた）
        const free = ([x, z]) => !things.some((o) => x > o.x - 0.6 && x < o.x + (o.w ?? 1) + 0.6 && z > o.y - 1 && z < o.y + (o.h ?? 1) + 0.9);
        mole = { head, hill, spots: beds.flatMap((b) => [[b.x - 0.45, b.y + 0.55], [b.x + b.w + 0.45, b.y + 0.55]]).filter(free), pass: -1, at: [0, 0] };
      }
    }
    if (!mole) return;
    const M = mole, T = 17, t = (now + 4) % T, pass = Math.floor((now + 4) / T);
    if (pass !== M.pass) { M.pass = pass; const far = M.spots.filter(([x, z]) => Math.hypot(x - leadAt.x, z - leadAt.z) > 2.2 && (map.id === 'erde-village' || (z < leadAt.z + 1 && Math.abs(x - leadAt.x) > 1.8)) /* 草原：主人公たちの真うしろ（奥）はかくれ、手前はカメラに近すぎて画面のはしで切れる（779-715） */ && Math.abs(x - critLook.x) < 5.5 && Math.abs(z - critLook.z) < 5 /* 画面の外や、ずっと奥（主人公のうしろ）はよける */).sort((p, q) => Math.hypot(p[0] - critLook.x, p[1] - critLook.z) - Math.hypot(q[0] - critLook.x, q[1] - critLook.z)); M.at = far[pass % Math.min(2, far.length)] ?? null; } // いちばん近い 2 か所を交代で
    if (!show || !M.at || t > 11) { M.head.visible = M.hill.visible = false; return; }
    const [x, z] = M.at, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
    const grow = Math.min(1, t / 0.6); M.hill.visible = true; M.hill.position.set(x, gy + 0.16 * grow, z + 0.02); M.hill.scale.set(0.85, 0.36 * grow, 1); M.hill.material.opacity = Math.min(1, t * 3, (11 - t) / 1.5); // 0.6 秒でもこっと盛りあがる
    const up = t < 1.2 ? 0 : t < 1.6 ? (t - 1.2) / 0.4 : t < 5.2 ? 1 : t < 5.5 ? 1 - (t - 5.2) / 0.3 : 0; // 1.2 秒で顔を出し、5.2 秒でもぐる
    M.head.visible = up > 0; M.head.position.set(x + (t > 2.4 && t < 4.6 ? 0.04 * Math.sign(Math.sin((t - 2.4) * 2.2)) : 0), gy + 0.03 + 0.38 * up + (t > 1.6 && t < 5.2 ? 0.012 * Math.sin(t * 19) : 0) /* 鼻をひくひく */, z);
    M.head.scale.set(0.58, 0.47, 1); /* 0.4 では小さくて何かわからなかった */ M.head.material.rotation = t > 2.4 && t < 4.6 ? 0.22 * Math.sign(Math.sin((t - 2.4) * 2.2)) : 0; // 左右をきょろきょろ
  }
  // 畑のはりねずみ（779-664・コードの絵のつなぎ）：夜のエルデ村で、画面に入る野菜畑の手前のふちを、はりねずみが1匹、右へちょこちょこ歩く（王道では、りんごかごの前。779-725）。
  // ときどき止まって鼻を下げ、地面をくんくんかぐ。20 秒ごとに1回。動きをへらす設定では出さない。右向きの絵だけ使う（左右反転しない）
  const hogTex = [0, 1].map((f) => texOf(canvas(112, 72, (g) => {
    g.fillStyle = 'rgba(20,16,14,.45)'; g.beginPath(); g.ellipse(54, 66, 40, 4, 0, 0, Math.PI * 2); g.fill(); // 地面の影
    g.fillStyle = '#5a4434'; for (const [x, d] of [[34, f ? 3 : -2], [44, f ? -2 : 3], [66, f ? 3 : -2], [76, f ? -2 : 3]]) { g.fillRect(x + d, 54, 6, 10); } // 足（2コマで歩く）
    const fur = g.createLinearGradient(0, 16, 0, 60); fur.addColorStop(0, '#b8a48c'); fur.addColorStop(1, '#8a7258'); g.fillStyle = fur; g.beginPath(); g.ellipse(52, 44, 38, 20, 0, Math.PI, 0); g.lineTo(90, 52); g.quadraticCurveTo(52, 62, 14, 52); g.closePath(); g.fill(); // 体
    for (let i = 0; i < 46; i++) { const a = Math.PI + (i % 23) / 22 * Math.PI, r = i < 23 ? 1 : 0.72, x = 52 + Math.cos(a) * 38 * r, y = 46 + Math.sin(a) * 22 * r; g.strokeStyle = i % 3 ? '#6a5442' : '#d8c8b0'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 0.5) * 9, y + Math.sin(a - 0.5) * 9); g.stroke(); } // 背中のはり（先は外へ、少し後ろ向き）
    g.fillStyle = '#d6c2a4'; g.beginPath(); g.moveTo(82, 36); g.quadraticCurveTo(100, 44, 106, 52); g.quadraticCurveTo(94, 58, 80, 56); g.closePath(); g.fill(); // とがった顔
    g.fillStyle = '#3a2a28'; g.beginPath(); g.arc(106, 52, 3, 0, Math.PI * 2); g.fill(); // 鼻
    g.fillStyle = '#201818'; g.beginPath(); g.arc(91, 45, 2.4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.fillRect(91, 43.6, 1, 1); // 目
    g.fillStyle = '#c0a68a'; g.beginPath(); g.ellipse(84, 36, 4, 3.4, 0, 0, Math.PI * 2); g.fill(); // 耳
  })));
  let hog = null, hogRoot = null;
  function updateHog(/** @type {number} */ now, show = true) {
    if (hogRoot !== root) {
      hogRoot = root; hog = null;
      const beds = root && map && !interior && !DAY && (map.id === 'erde-village' || map.id === 'norn-se' /* ノルン南東の住まいの通りの菜園にも（779-684） */ || /^norn-kingsroad-/.test(map.id || '') /* 王道のりんごかごの前にも（779-725）。落ちたりんごをかぎに来る */) && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:garden_vegetable_patch' || i.asset === 'placeholder:apple-basket').map((i) => i.asset === 'placeholder:apple-basket' ? { x: i.x - 2.2, y: i.y, w: 2.6, h: 1 } /* かごは1マス。左から来て、かごの前で止まる（右へ歩きすぎると主人公たちのうしろに入った） */ : i) : [];
      if (beds.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hogTex[0], color: 0xd8ccc0 /* 0xfff4e8 では夜の草の上で白く浮いた */, depthWrite: false, transparent: true, alphaTest: 0.05, fog: false })); sp.center.set(0.5, 0.08); sp.visible = false; root.add(sp); hog = { sp, beds, pass: -1, bed: null }; }
    }
    if (!hog) return;
    const H = hog, T = 20, t = (now + 14) % T, pass = Math.floor((now + 14) / T); /* 入ってから6秒で1回目（はじめの0秒では、主人公の位置がまだ決まっていない） */
    if (pass !== H.pass || (!H.bed && t < 0.5) /* 地図に入った直後は主人公の位置がまだ決まっていない */) { H.pass = pass; H.bed = H.beds.filter((b) => { const z = b.y + b.h + 0.35; return z > leadAt.z - 2.5 && z < leadAt.z + 4.5 && Math.abs(b.x + b.w / 2 - critLook.x) < 6; }).sort((a, b) => Math.abs(a.x + a.w / 2 - critLook.x) - Math.abs(b.x + b.w / 2 - critLook.x))[0] ?? null; } // 画面に入る畑だけ（主人公のずっとうしろはよける）
    const W = 9; if (!show || !H.bed || t > W) { H.sp.visible = false; return; }
    const b = H.bed, sniff = (t > 3 && t < 4.4) || (t > 6.2 && t < 7.2), walk = sniff ? 0 : 1; // 2回止まって、くんくん
    const u = (Math.min(t, 3) + Math.max(0, Math.min(t, 6.2) - 4.4) + Math.max(0, t - 7.2)) / (3 + 1.8 + 1.8), x = b.x - 0.6 + u * (b.w + 1.2), z = b.y + b.h + (map.id === 'norn-se' ? -0.1 : 0.35); /* ノルンの菜園は2列ならびで、0.35 だと手前の列のキャベツにかくれた */
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
    H.sp.visible = true; H.sp.position.set(x, gy + (walk ? Math.abs(Math.sin(t * 14)) * 0.015 : 0), z); const hk = /^norn-kingsroad-/.test(map.id || '') ? 1.35 : 1 /* 王道は広く、見下ろす所が遠いので少し大きく */; H.sp.scale.set(0.62 * hk, 0.4 * hk, 1);
    H.sp.material.map = hogTex[walk ? Math.floor(t * 7) % 2 : 0]; H.sp.material.rotation = sniff ? -0.12 + 0.04 * Math.sin(t * 18) : 0; // かぐときは鼻を下げてひくひく
    H.sp.material.opacity = Math.min(1, t * 2, (W - t) * 2);
  }
  // 麦袋のすずめ（779-665）：昼、ノルンの荷の通りの麦袋のうしろに、こぼれた麦つぶがあり、すずめが2羽、ちょんちょんはねてついばむ。
  // 主人公たちが近づくと右上へ飛びたち、はなれて少したつと左上から舞いもどる（いつも右向き）。動きをへらす設定では出さない
  const grainTex = texOf(canvas(96, 32, (g) => { for (let i = 0; i < 40; i++) { const x = 48 + Math.sin(i * 2.4) * (8 + (i * 7) % 36), y = 16 + Math.cos(i * 1.7) * (3 + (i * 5) % 10); g.fillStyle = ['#e0c070', '#c8a050', '#f0d890'][i % 3]; g.beginPath(); g.ellipse(x, y, 2.2, 1.3, i, 0, Math.PI * 2); g.fill(); } }));
  let sparrows = null, sparrowsRoot = null;
  function updateSparrows(/** @type {number} */ now, /** @type {number} */ dt, show = true) {
    if (sparrowsRoot !== root) {
      sparrowsRoot = root; sparrows = null;
      const sacks = root && map && !interior && DAY && /^norn-/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:ne_sacks') : [];
      if (sacks.length) sparrows = sacks.map((k) => {
        const z = k.y + 0.5, gy = heightOf(map, k.x, k.y) * HU, cx = k.x - 0.5; /* 麦袋の左どなり（木箱とのあいだ）。袋のうしろでは袋の絵にかくれた */
        const gr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.4), new THREE.MeshBasicMaterial({ map: grainTex, transparent: true, depthWrite: false, fog: false })); gr.rotation.x = -Math.PI / 2; gr.position.set(cx, gy + 0.02, z); root.add(gr);
        const birds = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.47), new THREE.MeshBasicMaterial({ map: pigeonTex, color: 0x9a6a40, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); m.renderOrder = 1; root.add(m); return { m, x0: cx - 0.3 + i * 0.55, ph: i * 0.7 }; });
        return { gr, birds, cx, z, gy, away: 0, gone: 0 };
      });
    }
    if (!sparrows) return;
    for (const S of sparrows) {
      S.gr.visible = show;
      const near = Math.hypot(leadAt.x - S.cx, leadAt.z - S.z) < 1.8; /* 2.4 では、袋が画面に入るころにはもう飛びさっていた */
      if (near) { S.away = Math.min(1, S.away + dt / 1.4); S.gone = 0; } else if (S.away > 0) { S.gone += dt; if (S.gone > 5) S.away = Math.max(0, S.away - dt / 1.6); } // 近づくと 1.4 秒で飛びさり、はなれて 5 秒たつと 1.6 秒で舞いもどる
      for (const q of S.birds) {
        const M = q.m.material, a = S.away, flying = a > 0.02, back = !near && S.gone > 5;
        const hopN = Math.floor((now + q.ph) / 1.3), hp = ((now + q.ph) % 1.3) / 1.3, hx = Math.sin(hopN * 2.1) * 0.18, hop = hp < 0.18 ? Math.sin(hp / 0.18 * Math.PI) * 0.12 : 0; // 1.3 秒ごとに ちょんとはねる
        const x = q.x0 + hx + (back ? -a : a) * 3.5, y = S.gy + 0.2 + hop + a * a * 2.6;
        q.m.visible = show && a < 0.98; q.m.position.set(x, y, S.z + 0.05); M.opacity = flying ? Math.min(1, (1 - a) * 3) : 1;
        const tex = flying ? pigeonFlyTex[Math.floor(now * 12 + q.ph * 5) % 3] : hp > 0.35 && hp < 0.7 ? pigeonPeckTex : pigeonTex; if (M.map !== tex) { M.map = tex; M.needsUpdate = true; }
      }
    }
  }
  // 夜ひらく花（779-666・コードの絵のつなぎ）：夜、森の奥の庭のラベンダーの手前に、月見草のような白い花が3本。ふだんはつぼみ（少しだけひらく）で、
  // 主人公たちが近づくと、花びらがゆっくりひらいて、ほのかに光る。はなれると、もっとゆっくりとじる。動きをへらす設定では、ひらいたまま
  const moonFlowerTex = [0, 1, 2, 3, 4].map((f) => texOf(canvas(64, 96, (g) => {
    g.strokeStyle = '#4e6a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 96); g.quadraticCurveTo(30, 70, 32, 40); g.stroke(); // くき
    g.fillStyle = '#5a7a44'; for (const [x, y, a] of [[26, 74, -0.7], [38, 62, 0.7]]) { g.beginPath(); g.ellipse(x, y, 9, 3.5, a, 0, Math.PI * 2); g.fill(); } // 葉
    const o = f / 4, cy = 32;
    if (o < 0.15) { g.fillStyle = '#e8e2b8'; g.beginPath(); g.moveTo(32, cy - 14); g.quadraticCurveTo(40, cy, 32, cy + 8); g.quadraticCurveTo(24, cy, 32, cy - 14); g.fill(); g.strokeStyle = '#b8b088'; g.lineWidth = 1; g.beginPath(); g.moveTo(32, cy - 12); g.quadraticCurveTo(36, cy - 2, 31, cy + 6); g.stroke(); return; } // ねじれたつぼみ
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5, r = 4 + 12 * o, w = 5 + 7 * o; g.save(); g.translate(32 + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.6); g.rotate(a + Math.PI / 2); const q = g.createRadialGradient(0, 0, 1, 0, 0, w * 1.2); q.addColorStop(0, '#fffbe0'); q.addColorStop(1, '#ece2a0'); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, w, w * (0.7 + 0.3 * (1 - o)), 0, 0, Math.PI * 2); g.fill(); g.restore(); } // 花びら（ひらくほど外へ大きく）
    g.fillStyle = '#d8b840'; g.beginPath(); g.arc(32, cy, 2.5 + 1.5 * o, 0, Math.PI * 2); g.fill(); // まん中
  })));
  let moonFl = null, moonFlRoot = null;
  function updateMoonFlowers(/** @type {number} */ dt, show = true) {
    if (moonFlRoot !== root) {
      moonFlRoot = root; moonFl = null;
      const lav = root && map && !interior && !DAY && map.id === 'erde-deep' ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:garden_flower_lavender' && i.y > 20) : [];
      if (lav.length) moonFl = lav.flatMap((L) => [[0.15, 1.05, 1], [0.6, 1.2, 0.85], [1.0, 1.0, 0.95]].map(([dx, dz, k]) => {
        const x = L.x + dx, z = L.y + dz, gy = heightOf(map, L.x, L.y) * HU;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonFlowerTex[1], color: 0xe8e4d8, depthWrite: false, transparent: true, alphaTest: 0.05, fog: false })); sp.center.set(0.5, 0); sp.scale.set(0.36 * k, 0.54 * k, 1); sp.position.set(x, gy, z); root.add(sp);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xfff0b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); gl.scale.set(0.7 * k, 0.7 * k, 1); gl.position.set(x, gy + 0.36 * k, z + 0.02); root.add(gl);
        return { sp, gl, x, z, o: quietMotion() ? 1 : 0.25, k };
      }));
    }
    if (!moonFl) return;
    for (const q of moonFl) {
      q.sp.visible = q.gl.visible = show; if (!show) continue;
      if (!quietMotion()) { const want = Math.hypot(leadAt.x - q.x, leadAt.z - q.z) < 3.2 ? 1 : 0.25; q.o += (want - q.o) * Math.min(1, dt * (want > q.o ? 0.7 : 0.25)); } // ひらくのはゆっくり、とじるのはもっとゆっくり
      const f = Math.round(q.o * 4), M = q.sp.material; if (M.map !== moonFlowerTex[f]) { M.map = moonFlowerTex[f]; M.needsUpdate = true; }
      q.gl.material.opacity = Math.max(0, q.o - 0.3) * 0.5;
    }
  }
  // 屋台からころげるりんご（779-667・コードの絵のつなぎ）：昼、銀鹿亭前の屋台のそばを主人公たちが通ると、台のはしからりんごが1つころげ落ち、
  // 2回はねて手前へ転がり、止まって、しばらくしてうすれて消える（同じ屋台は 15 秒に1回まで）。動きをへらす設定では出さない
  const stallAppleTex = texOf(canvas(48, 48, (g) => {
    const q = g.createRadialGradient(18, 18, 2, 24, 26, 20); q.addColorStop(0, '#ff8a70'); q.addColorStop(0.5, '#d0302a'); q.addColorStop(1, '#801818'); g.fillStyle = q; g.beginPath(); g.ellipse(24, 27, 17, 16, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5a3a20'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(24, 13); g.lineTo(26, 5); g.stroke(); g.fillStyle = '#5a8a3a'; g.beginPath(); g.ellipse(31, 8, 6, 3, -0.4, 0, Math.PI * 2); g.fill(); // じくと葉
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(17, 20, 4, 2.6, -0.6, 0, Math.PI * 2); g.fill(); // つや
  }));
  let stallApples = null, stallApplesRoot = null;
  function updateStallApples(/** @type {number} */ now, show = true) {
    if (stallApplesRoot !== root) {
      stallApplesRoot = root; stallApples = null;
      const st = root && map && !interior && DAY && map.id === 'norn-inn-street' && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:stall') : [];
      if (st.length) stallApples = st.map((k, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stallAppleTex, depthWrite: false, transparent: true, alphaTest: 0.05, fog: false })); sp.visible = false; sp.renderOrder = 1; root.add(sp); return { sp, x0: k.x + (k.w ?? 3) * 0.78, z0: k.y + (k.h ?? 2) - 0.15, side: i % 2 ? -1 : 1, t0: -99 }; });
    }
    if (!stallApples) return;
    for (const a of stallApples) {
      if (now - a.t0 > 15 && Math.hypot(leadAt.x - a.x0, leadAt.z - a.z0) < 2.6) a.t0 = now; // 近くを通ったら、1つころげる
      const t = now - a.t0, L = 11; a.sp.visible = show && t < L; if (!a.sp.visible) continue;
      const R = 0.11, y0 = 0.95, G = 9, T = Math.sqrt(2 * (y0 - R) / G), hop = (/** @type {number} */ q, /** @type {number} */ d, /** @type {number} */ h) => q > 0 && q < d ? 4 * h * (q / d) * (1 - q / d) : 0;
      const k = 1 - Math.exp(-1.6 * Math.max(0, t - T)), y = t < T ? y0 - G / 2 * t * t : R + hop(t - T, 0.34, 0.16) + hop(t - T - 0.34, 0.2, 0.05); // 落ちて、2回はねて、ころがって止まる
      const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(a.x0))), Math.max(0, Math.min(map.height - 1, Math.floor(a.z0 + 0.8)))) * HU;
      a.sp.position.set(a.x0 + a.side * 0.6 * k, gy + y, a.z0 + 0.25 + 1.1 * k); a.sp.scale.set(R * 3.4, R * 3.4, 1); /* 2.4 倍では赤い点だった */ a.sp.material.rotation = -a.side * 0.6 * k / R; a.sp.material.opacity = Math.min(1, (L - t) / 2);
    }
  }
  // アリの行列（779-668・コードの絵のつなぎ）：昼のエルデの森の道で、主人公たちの少し手前を、アリが列になって、ゆるく曲がりながら横切っていく。
  // 4匹に1匹は、緑の葉のかけらをかついでいる。行列の場所は、地図に入って主人公の位置が決まってから1回だけ決める。動きをへらす設定では出さない
  const antTex = texOf(canvas(32, 20, (g) => { g.fillStyle = '#2a1c14'; for (const [x, r] of [[7, 4], [15, 3], [23, 4.6]]) { g.beginPath(); g.ellipse(x, 11, r, r * 0.8, 0, 0, Math.PI * 2); g.fill(); } g.strokeStyle = '#2a1c14'; g.lineWidth = 1.2; for (const d of [-1, 1]) for (const x of [12, 15, 18]) { g.beginPath(); g.moveTo(x, 11); g.lineTo(x + d * 3, 11 + 6); g.stroke(); } }));
  const antLeafTex = texOf(canvas(32, 32, (g) => { g.fillStyle = '#7aa848'; g.beginPath(); g.moveTo(16, 4); g.quadraticCurveTo(30, 14, 16, 28); g.quadraticCurveTo(2, 14, 16, 4); g.fill(); g.strokeStyle = '#4e7a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(16, 6); g.lineTo(16, 26); g.stroke(); }));
  let ants = null, antsRoot = null;
  function updateAnts(/** @type {number} */ now, show = true) {
    if (antsRoot !== root) {
      antsRoot = root; ants = null;
      if (root && map && !interior && DAY && /^erde-/.test(map.id || '') && map.id !== 'erde-village' && map.id !== 'erde-deep' && !quietMotion()) {
        const list = Array.from({ length: 18 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: antTex, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); sp.scale.set(0.15, 0.095, 1); sp.visible = false; root.add(sp); const lf = i % 4 === 1 ? new THREE.Sprite(new THREE.SpriteMaterial({ map: antLeafTex, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })) : null; if (lf) { lf.scale.set(0.15, 0.15, 1); lf.visible = false; root.add(lf); } return { sp, lf, i }; });
        ants = { list, at: null, t0: now };
      }
    }
    if (!ants) return;
    const A = ants;
    if (!A.at && now - A.t0 > 1) { // 主人公の位置が決まってから、主人公の 1.8 マス手前に、横 7 マスの行列を置く
      const x = leadAt.x, z = leadAt.z + 1.8, fl = (/** @type {number} */ xx, /** @type {number} */ zz) => map.legend?.[map.collision?.[Math.floor(zz)]?.[Math.floor(xx)]] === 'floor';
      A.at = fl(x, z) ? { x, z } : { x, z: leadAt.z + 1 };
    }
    for (const q of A.list) {
      const on = show && !!A.at; q.sp.visible = on; if (q.lf) q.lf.visible = on; if (!on) continue;
      const u = ((now * 0.09 + (q.i + 0.42 * Math.sin(q.i * 2.7)) / A.list.length) % 1), x = A.at.x - 3.5 + u * 7, z = A.at.z + 0.35 * Math.sin(u * Math.PI * 2 + 0.6) + 0.06 * Math.sin(q.i * 1.9) + 0.04 * Math.sin(now * 6 + q.i); /* 間と列の横ずれをばらつかせる（同じ間では整いすぎて見えた 779-670） */ // 左から右へ、ゆるく波うって
      const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
      const fade = Math.min(1, u * 8, (1 - u) * 8); q.sp.material.opacity = fade; q.sp.position.set(x, gy + 0.04, z); q.sp.material.rotation = -0.5 * Math.cos(u * Math.PI * 2 + 0.6) * 0.35;
      if (q.lf) { q.lf.material.opacity = fade; q.lf.position.set(x + 0.02, gy + 0.13 + 0.01 * Math.sin(now * 9 + q.i), z); q.lf.material.rotation = 0.4 * Math.sin(now * 3 + q.i); }
    }
  }
  // アヒルの親子（779-672・コードの絵のつなぎ）：昼のエルデ村で、45 秒に1回、親のアヒルのうしろに、ひよこが3羽ついて、主人公のすこし手前の草地を、
  // よちよち左から右へ横切る。ひよこはときどき遅れて、小走りで追いつく。動きをへらす設定では出さない
  let ducks = null, ducksRoot = null;
  function updateDucks(/** @type {number} */ now, show = true) {
    if (ducksRoot !== root) {
      ducksRoot = root; ducks = null;
      if (root && map && !interior && DAY && map.id === 'erde-village' && !quietMotion()) {
        const art = (/** @type {boolean} */ big) => texOf(canvas(64, 48, (g) => { // 右向き。big＝親（白）、ちがえばひよこ（黄）
          g.lineJoin = 'round'; g.fillStyle = big ? '#f6f2e8' : '#f2d456'; g.strokeStyle = big ? 'rgba(90,80,70,0.6)' : 'rgba(120,90,30,0.6)'; g.lineWidth = 2;
          g.beginPath(); g.ellipse(28, 32, 20, 11, -0.08, 0, Math.PI * 2); g.fill(); g.stroke(); // 体
          g.beginPath(); g.moveTo(9, 28); g.lineTo(3, 22); g.lineTo(12, 25); g.fill(); // しっぽ
          g.beginPath(); g.ellipse(46, 16, 8, 8, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillRect(41, 18, 8, 10); // 頭と首
          g.fillStyle = '#e8902c'; g.beginPath(); g.moveTo(52, 14); g.lineTo(62, 17); g.lineTo(52, 20); g.fill(); // くちばし
          g.fillStyle = '#2a2420'; g.beginPath(); g.arc(48, 14, 1.6, 0, Math.PI * 2); g.fill(); // 目
          g.strokeStyle = big ? 'rgba(150,140,120,0.7)' : 'rgba(190,150,40,0.8)'; g.beginPath(); g.moveTo(20, 30); g.quadraticCurveTo(30, 26, 38, 31); g.stroke(); // 羽のすじ
          g.fillStyle = '#e8902c'; g.fillRect(24, 42, 3, 5); g.fillRect(32, 42, 3, 5); // 足
        }));
        const pt = art(true), ct = art(false);
        const list = [0, 1, 2, 3].map((k) => { const sz = k ? 0.36 : 0.62, m = new THREE.Mesh(new THREE.PlaneGeometry(sz * 4 / 3, sz), new THREE.MeshBasicMaterial({ map: k ? ct : pt, transparent: true, alphaTest: 0.1, depthWrite: false, fog: false })); m.visible = false; root.add(m); return { m, k, sz }; });
        ducks = { list, x0: 0, z: 0 };
      }
    }
    if (!ducks) return;
    const D = ducks, T = 45, L = 16, t = (now + 36) % T; // 入って 9 秒ほどで最初に通る
    if ((t < 0.1 || !D.x0) && leadAt.x > -50) { D.x0 = leadAt.x - 8; D.z = leadAt.z + 3.3; } /* 畑の箱の手前。+1.6 では、ひよこが箱のうしろにかくれた */
    for (const q of D.list) {
      const lag = q.k ? 0.45 + q.k * 0.42 + 0.18 * Math.sin(now * 0.7 + q.k * 2) : 0, /* 0.9+0.75 では親とはなれすぎて親子に見えなかった */ tt = t - lag; // ひよこは親のうしろ。遅れたり追いついたり
      const on = show && !!D.x0 && tt > 0 && tt < L; q.m.visible = on; if (!on) continue;
      const fast = q.k ? 1 + 0.25 * Math.cos(now * 0.7 + q.k * 2) : 1, wr = q.k ? 9 : 6, x = D.x0 + tt / L * 16, z = D.z + 0.12 * Math.sin(tt * 0.5 + q.k), gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
      q.m.position.set(x, gy + q.sz * 0.5 + Math.abs(Math.sin(now * wr * fast)) * q.sz * 0.08, z + q.k * 0.01); // よちよち上下
      q.m.rotation.z = 0.09 * Math.sin(now * wr * fast); q.m.material.opacity = Math.min(1, tt / 0.8, (L - tt) / 0.8);
    }
  }
  // 鳥の影（779-673）：昼のノルンの通りで、28 秒に1回、空の上を飛ぶ2羽の鳥の影だけが、石だたみの上をすっと横切る（鳥そのものは画面の上で見えない）。
  // 影は羽ばたきに合わせて、はばが少しのびちぢみする。動きをへらす設定では出さない
  let birdShade = null, birdShadeRoot = null;
  function updateBirdShade(/** @type {number} */ now, show = true) {
    if (birdShadeRoot !== root) {
      birdShadeRoot = root; birdShade = null;
      if (root && map && !interior && DAY && (/^norn-/.test(map.id || '') && !/^norn-(room|house)/.test(map.id || '') || map.id === 'erde-village' || /^meadow-/.test(map.id || '')) /* 村と草原にも（779-679） */ && !quietMotion()) {
        const tex = texOf(canvas(64, 64, (g) => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(32, 34, 4, 13, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(32, 28); g.quadraticCurveTo(14, 18, 2, 30); g.quadraticCurveTo(16, 28, 32, 38); g.quadraticCurveTo(48, 28, 62, 30); g.quadraticCurveTo(50, 18, 32, 28); g.fill(); g.beginPath(); g.moveTo(29, 46); g.lineTo(32, 54); g.lineTo(35, 46); g.fill(); })); // 上から見た鳥（頭が上）
        const list = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6) /* 0.9・こさ0.22 では石だたみにとけて見えなかった */, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, fog: false })); m.rotation.order = 'YXZ'; m.visible = false; m.renderOrder = 1; root.add(m); return m; });
        birdShade = { list, x0: 0, z0: 0 };
      }
    }
    if (!birdShade) return;
    const B = birdShade, T = 28, D = 4.4 /* 3.2 秒では速すぎて見落とした */, t = (now + 20) % T; // 入って 8 秒ほどで最初に通る
    if ((t < 0.1 || !B.x0) && leadAt.x > -50) { B.x0 = leadAt.x - 9; B.z0 = leadAt.z + 4.5; }
    B.list.forEach((m, k) => {
      const tt = t - k * 0.35, on = show && !!B.x0 && tt > 0 && tt < D; m.visible = on; if (!on) return;
      const u = tt / D, x = B.x0 + u * 18 + k * 0.7, z = B.z0 - u * 8 - k * 0.5, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
      m.position.set(x, gy + 0.06, z); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(18, 8)); // 進む向きに頭を向ける
      const flap = 0.75 + 0.25 * Math.abs(Math.sin(now * 9 + k)); m.scale.set(flap, 1, 1); m.material.opacity = 0.4 * Math.min(1, tt / 0.4, (D - tt) / 0.4);
    });
  }
  // 落ちる松ぼっくり（779-674・コードの絵のつなぎ）：エルデの森で、24 秒に1回、主人公の近くのうしろの松の木から、松ぼっくりが1つぽとりと落ち、
  // 地面で2回はねて、手前へ少しころがって止まり、しばらくしてうすく消える。動きをへらす設定では出さない
  let cone = null, coneRoot = null;
  function updateCone(/** @type {number} */ now, show = true) {
    if (coneRoot !== root) {
      coneRoot = root; cone = null;
      const pines = root && map && !interior && /^erde-forest/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:pine') : [];
      if (pines.length) {
        const tex = texOf(canvas(32, 40, (g) => { // 上から下へ細くなる、うろこの重なった実
          g.fillStyle = '#6a4428'; g.beginPath(); g.ellipse(16, 22, 10, 15, 0, 0, Math.PI * 2); g.fill();
          for (let r = 0; r < 5; r++) for (let c = 0; c < 3 - (r === 0 || r === 4 ? 1 : 0); c++) { const x = (r === 0 || r === 4 ? 12.5 : 9) + c * 7 - (r % 2) * 0.5, y = 11 + r * 5.5; g.fillStyle = '#8a5c36'; g.beginPath(); g.ellipse(x, y, 3.4, 2.4, 0, 0, Math.PI); g.fill(); g.fillStyle = '#3e2818'; g.beginPath(); g.ellipse(x, y + 1.6, 3, 0.9, 0, 0, Math.PI); g.fill(); } // うろこ：明るい丸みの下に、暗いかげ（線だけでは、あみ目に見えた）
          g.fillStyle = '#4a3020'; g.fillRect(14, 4, 4, 5); // じく
        }));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.53) /* 0.3 では足もとの小石に見えた */, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, depthWrite: false, fog: false, color: DAY ? 0xffffff : 0x8c8478 /* 夜は暗く（明るいままでは光って見えた） */ })); m.visible = false; root.add(m);
        cone = { m, pines, p: null, n: -1 };
      }
    }
    if (!cone) return;
    const K = cone, T = 24, t = (now + 17) % T, n = Math.floor((now + 17) / T); // 入って 7 秒ほどで最初の1つ
    if (n !== K.n && leadAt.x > -50) { K.n = n; let best = null, bd = 99; for (const q of K.pines) { const dx = q.x + 0.5 - leadAt.x, dz = leadAt.z - q.y; const d = Math.abs(dx) + Math.abs(dz - 2.5) * 0.6; if (dz > 0.8 && dz < 6 && Math.abs(dx) < 5 && d < bd) { bd = d; best = q; } } K.p = best; }
    const P = K.p, on = show && !!P && t < 14; K.m.visible = on; if (!on || !P) return;
    const x0 = P.x + 0.5 - 0.9, z0 = P.y + 1.9 /* 木の左わき。幹のすぐ前では、主人公の足のうしろにかくれた */, top = (P.standH || 5) * 0.55, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x0))), Math.max(0, Math.min(map.height - 1, Math.floor(z0)))) * HU + 0.24;
    const fall = Math.sqrt(2 * top / 9.8); let y = gy, z = z0, x = x0, rot = 0;
    if (t < fall) { y = gy + top - 4.9 * t * t; rot = t * 3; }
    else { const b = t - fall, h1 = 0.5, h2 = 0.95; // はねて（0.5 秒・0.45 秒）、ころがって止まる
      if (b < h1) { y = gy + Math.sin(b / h1 * Math.PI) * 0.35; } else if (b < h2) { y = gy + Math.sin((b - h1) / (h2 - h1) * Math.PI) * 0.12; }
      const r = Math.min(1, b / 2.2), ease = 1 - (1 - r) * (1 - r); z = z0 + ease * 1.1; x = x0 - ease * 0.3; rot = fall * 3 + ease * 5; }
    K.m.position.set(x, y, z); K.m.rotation.z = -rot; K.m.material.opacity = Math.min(1, (14 - t) / 1.5);
  }
  // 糸でおりてくるクモ（779-710・コードの絵のつなぎ）：昼のエルデの森で、SPIDER_GAP 秒に1回、主人公の近くの松の枝から、小さなクモが光る糸でするするとおりてきて、
  // しばらく風にゆれてから、また上へのぼって消える。糸は日の光をうけて、ときどききらっと光る。動きをへらす設定では出さない
  let spider = null, spiderRoot = null;
  function updateSpider(/** @type {number} */ now, show = true) {
    if (spiderRoot !== root) {
      spiderRoot = root; spider = null;
      const pines = root && map && !interior && DAY && /^erde-forest/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:pine') : [];
      if (pines.length) {
        const tex = texOf(canvas(48, 40, (g) => { // 上から見たクモ：丸いおなか・小さな頭・左右4本ずつの曲がった脚
          g.strokeStyle = '#5a4028'; g.lineWidth = 2.4; g.lineCap = 'round'; /* こげ茶では、うしろの松の暗い緑にとけた。明るい茶色のクモに */
          for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const a = (-0.9 + k * 0.6), x1 = 24 + sd * 9, y1 = 18 + k * 3; g.beginPath(); g.moveTo(24, 20); g.quadraticCurveTo(x1 + sd * 4, y1 - 8 + k * 2, 24 + sd * (16 + 4 * Math.cos(a)), 14 + k * 6); g.stroke(); }
          g.fillStyle = '#b8803c'; g.beginPath(); g.ellipse(24, 24, 7, 9, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6a4a2c'; g.beginPath(); g.arc(24, 13, 4.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#f0cf86'; g.beginPath(); g.ellipse(24, 25, 3, 4, 0, 0, Math.PI * 2); g.fill(); // せなかのもよう
        }));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(SPIDER_W, SPIDER_W * 40 / 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, depthWrite: false, fog: false }));
        const th = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 1).translate(0, -0.5, 0) /* 上のはしが原点：たての長さは scale.y で */, new THREE.MeshBasicMaterial({ color: 0xfaf6ea, transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfffbe8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); gl.scale.setScalar(0.22);
        const g = new THREE.Group(); g.add(th, m, gl); g.visible = false; root.add(g); spider = { g, m, th, gl, pines, p: null, n: -1 };
      }
    }
    if (!spider) return;
    const K = spider, T = SPIDER_GAP, t = (now + 22) % T, n = Math.floor((now + 22) / T); // 入って 8 秒ほどで最初の1ぴき
    if (n !== K.n && leadAt.x > -50) { K.n = n; let best = null, bd = 99; for (const q of K.pines) { const dx = q.x + 0.5 - leadAt.x, dz = leadAt.z - q.y; const d = Math.abs(dx - 1.5) + Math.abs(dz - 4) * 0.6; if (dz > 0.8 && dz < 9 /* 森の道は、松が奥の列（7〜8 マスうしろ）に多い */ && Math.abs(dx) < 5 && d < bd) { bd = d; best = q; } } K.p = best; }
    const P = K.p, on = show && !!P && t < 11; K.g.visible = on; if (!on || !P) return;
    const x = P.x + 0.5 + 0.8, z = P.y + 1.7 /* 木の右わきの、枝の下 */, top = (P.standH || 5) * 0.62, gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(z)))) * HU;
    const low = gy + 1.5, down = Math.min(1, t / 3), up = t > 7.5 ? Math.min(1, (t - 7.5) / 3) : 0, e = (down * down * (3 - 2 * down)) * (1 - up * up * (3 - 2 * up)); // 3 秒でおりて、4.5 秒ぶら下がり、3 秒でのぼる
    const y = gy + top - (gy + top - low) * e, sw = 0.12 * Math.sin(now * 1.3) * e; // 下にいるほど風でふれる
    K.g.position.set(x, 0, z); K.m.position.set(sw, y, 0.01); K.th.position.set(0, gy + top, 0); K.th.scale.y = Math.max(0.01, gy + top - y); K.th.rotation.z = Math.atan2(sw, gy + top - y);
    const gu = (now * 0.45) % 1; K.gl.position.set(sw * (1 - gu), gy + top - (gy + top - y) * (1 - gu), 0.02); K.gl.material.opacity = 0.9 * Math.sin(Math.PI * gu) * e; // 光の粒が糸をつたっておりる
    const fade = Math.min(1, t / 0.4, (11 - t) / 0.6); K.m.material.opacity = fade; K.th.material.opacity = 0.7 * fade;
  }
  // たらいの石けんの泡（779-675・コードの絵のつなぎ）：家の中のたらいのふちに、白い泡のかたまりがのっていて、ゆっくりふくらんだりしぼんだりする。
  // ときどき小さな泡が1つ、ふわっと浮いて、ぷちんと消える。動きをへらす設定では、泡のかたまりだけで動かない
  let tubFoam = null, tubFoamRoot = null;
  function updateTubFoam(/** @type {number} */ now, show = true) {
    if (tubFoamRoot !== root) {
      tubFoamRoot = root; tubFoam = null;
      const tubs = root && map && interior ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:home-washtub') : [];
      if (tubs.length) {
        const foamTex = texOf(canvas(48, 32, (g) => { const bs = [[10, 22, 8], [22, 18, 10], [35, 21, 8], [16, 13, 6], [29, 11, 6], [40, 14, 5]]; for (const [x, y, r] of bs) { const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef2f6'); gr.addColorStop(1, '#c8d2dc'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } }));
        const bubTex = texOf(canvas(32, 32, (g) => { g.strokeStyle = 'rgba(220,235,250,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(16, 16, 12, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(230,240,255,0.25)'; g.fill(); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(11, 11, 3, 0, Math.PI * 2); g.fill(); }));
        tubFoam = tubs.map((i, n) => {
          const x = i.x + i.w / 2 - 0.65, z = i.y + i.h, y = heightOf(map, i.x, i.y) * HU + (i.standH ?? 0.8) * 1.22; /* 絵のたらいの口の上（8135で合わせた）。まん中・高さ0.62では、たらいの絵のうしろにかくれた */
          const foam = new THREE.Sprite(new THREE.SpriteMaterial({ map: foamTex, transparent: true, depthWrite: false, fog: false })); foam.position.set(x, y, z); foam.scale.set(0.5, 0.33, 1); root.add(foam);
          const bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubTex, transparent: true, depthWrite: false, fog: false })); bub.visible = false; root.add(bub);
          return { foam, bub, x, y, z, ph: n * 3.1 };
        });
      }
    }
    if (!tubFoam) return;
    for (const F of tubFoam) {
      F.foam.visible = show; if (!show) { F.bub.visible = false; continue; }
      if (quietMotion()) { F.bub.visible = false; continue; }
      const br = 1 + 0.05 * Math.sin(now * 1.3 + F.ph); F.foam.scale.set(0.5 * br, 0.33 * (2 - br), 1); // ゆっくりふくらんだりしぼんだり
      const T = 7, t = (now + F.ph) % T, D = 2.6, k = Math.floor((now + F.ph) / T); // 7 秒に1回、小さな泡が浮く
      const on = t < D; F.bub.visible = on; if (!on) continue;
      const u = t / D, pop = u > 0.92; F.bub.position.set(F.x - 0.15 + 0.3 * ((k * 0.37) % 1) + 0.08 * Math.sin(t * 3), F.y + 0.12 + u * 0.9, F.z + 0.02);
      const r = 0.1 + 0.04 * ((k * 0.61) % 1); F.bub.scale.setScalar(pop ? r * 1.4 : r); F.bub.material.opacity = pop ? (1 - u) / 0.08 * 0.6 : Math.min(1, t / 0.3); // 最後に少し広がって、ぷちんと消える
    }
  }
  // 木もれ日（779-676）：昼のエルデの森の地面に、木の葉のすきまからもれる日の光のまだらが、あちこちに落ちていて、
  // 葉がゆれるのに合わせて、ゆっくり明るさと形がゆらぐ。歩ける土の上だけ。動きをへらす設定では、ゆらがずに落ちているだけ
  // 昼の王道では、道ばたの木（りんごの木など）の下のかげの中にだけ、1本に5つずつ落とす（779-726）。かげは日の光の反対（右奥）へのびる
  const DAP_TREE_N = 5, DAP_SHADE = [0.75, -0.85]; // 王道の木1本の木もれ日の数・かげの中心（木の根もとから右奥へ、マス）
  let dapple = null, dappleRoot = null, /** @type {any} */ dappleIM = null; const dapM = new THREE.Matrix4(), dapQ = new THREE.Quaternion(), dapE = new THREE.Euler(), dapP = new THREE.Vector3(), dapS = new THREE.Vector3(), dapC = new THREE.Color();
  function updateDapple(/** @type {number} */ now) {
    if (dappleRoot !== root) {
      dappleRoot = root; dapple = null; dappleIM = null;
      if (root && map && !interior && DAY && /^erde-forest|^norn-kingsroad-/.test(map.id || '') && map.collision) {
        const tex = texOf(canvas(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,240,190,0.9)'); gr.addColorStop(0.5, 'rgba(255,230,170,0.45)'); gr.addColorStop(1, 'rgba(255,225,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
        let sd = [...map.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const fl = (/** @type {number} */ x, /** @type {number} */ y) => map.legend?.[map.collision[y]?.[x]] === 'floor';
        const list = [];
        const road = /^norn-kingsroad-/.test(map.id || ''), trees = road ? (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items || []).filter((/** @type {any} */ i) => i.asset === 'placeholder:tree' || i.asset === 'placeholder:tree-small' /* 手前のりんごの木。tree は奥の列ばかりで見えにくかった */) : [];
        for (const t of trees) for (let n = 0; n < 12 && list.filter((d) => d.t === t).length < DAP_TREE_N; n++) { // 木のかげの中（日の光は左手前の上から。かげの中心は木の根もとから右奥へ）
          const k = t.asset === 'placeholder:tree-small' ? 0.7 : 1, a = rnd() * Math.PI * 2, r = (0.35 + 0.65 * Math.sqrt(rnd())) * 1.2 * k /* 0.8 では5つが重なって1つのかたまりに見えた */, x = t.x + 0.5 + DAP_SHADE[0] * k + Math.cos(a) * r * 1.3, z = t.y + 0.9 + DAP_SHADE[1] * k + Math.sin(a) * r * 0.6; if (!fl(Math.floor(x), Math.floor(z))) continue;
          list.push({ t, w: 0.24 + rnd() * 0.22 /* 森より小さく：木1本のかげに入るように */, x, z, y: heightOf(map, Math.floor(x), Math.floor(z)) * HU + 0.03, r: rnd() * Math.PI, ph: rnd() * 10, sp: 0.6 + rnd() * 0.6 });
        }
        for (let n = 0; n < 2000 && list.length < 110 && !road; n++) {
          const x = rnd() * map.width, z = rnd() * map.height; if (!fl(Math.floor(x), Math.floor(z))) continue;
          list.push({ w: 0.9 + rnd() * 1.0, x, z, y: heightOf(map, Math.floor(x), Math.floor(z)) * HU + 0.03, r: rnd() * Math.PI, ph: rnd() * 10, sp: 0.5 + rnd() * 0.6 });
        }
        if (list.length) { // まとめて1回で描く（1つずつでは描く回数が160ふえる）。明るさは色で変える（足し算の光なので、色が暗いほどうすい）
          const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), list.length);
          im.renderOrder = 1; im.frustumCulled = false; root.add(im); dappleIM = im;
          list.forEach((d, k) => { im.setColorAt(k, new THREE.Color(0.2, 0.2, 0.2)); });
        }
        dapple = list.length ? Object.assign(list, { done: false }) : null;
      }
    }
    if (!dapple || !dappleIM || (quietMotion() && dapple.done)) return;
    const q = quietMotion(); dapple.done = !dapple[0]?.t; /* 王道は主人公の位置で消すので、動きをへらす設定でも毎回見る */
    dapple.forEach((d, k) => { // 葉のゆれ：明るさがゆっくり強まったり弱まったり、形が少しのびちぢみ、少し横にずれる
      const a = q ? 0 : Math.sin(now * d.sp + d.ph), b = q ? 0 : Math.sin(now * d.sp * 1.7 + d.ph * 2);
      dapP.set(d.x + (q ? 0 : 0.08 * Math.sin(now * 0.4 + d.ph)), d.y, d.z); dapE.set(-Math.PI / 2, 0, d.r); dapQ.setFromEuler(dapE); dapS.set(d.w * (1.5 + 0.15 * b), d.w * (1 - 0.1 * b), 1);
      dappleIM.setMatrixAt(k, dapM.compose(dapP, dapQ, dapS)); const c = d.t ? (d.t.y > leadAt.z + 0.2 ? 0 /* 主人公より手前の木は透けて、かげも見えない */ : 0.17 + 0.08 * a) /* 王道の明るい草の上では、大きいまだらの 0.2 で白くとんだ。小さくした今は 0.1 では見えない */ : 0.2 + 0.09 * a; /* 0.42 では地面が白くとんだ（光は弱めに） */ dappleIM.setColorAt(k, dapC.setRGB(c, c, c));
    });
    dappleIM.instanceMatrix.needsUpdate = true; if (dappleIM.instanceColor) dappleIM.instanceColor.needsUpdate = true;
  }
  // 草の上をわたる風の光（779-678）：昼の草原で、風のひと吹き（GUST）が西から東へわたるとき、その通り道の草地が、
  // 草がなびいて葉の裏を見せたように、うすく明るい帯になって一緒に流れる（草花のなびきに、地面の草も合わせる）
  let grassSheen = null, grassSheenRoot = null;
  function updateGrassSheen() {
    if (grassSheenRoot !== root) {
      grassSheenRoot = root; grassSheen = null;
      if (root && map && !interior && DAY && /^meadow-/.test(map.id || '')) {
        const tex = texOf(canvas(64, 256, (g) => { // 横はやわらかいふち、たてにすじ（草の葉なみ）
          for (let x = 0; x < 64; x++) { const e = Math.sin(Math.PI * x / 63) ** 2; for (let y = 0; y < 256; y += 4) { const k = 0.55 + 0.45 * Math.sin(y * 0.11 + Math.sin(y * 0.031) * 3 + x * 0.05); g.fillStyle = `rgba(240,250,200,${(e * k).toFixed(3)})`; g.fillRect(x, y, 1, 4); } }
        }));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(4, map.height + 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
        m.rotation.x = -Math.PI / 2; m.position.set(0, heightOf(map, Math.floor(map.width / 2), Math.floor(map.height / 2)) * HU + 0.03, map.height / 2); m.renderOrder = 1; m.visible = false; root.add(m);
        grassSheen = { m };
      }
    }
    if (!grassSheen) return;
    const G = GUST.value, on = G.y > 0.02; grassSheen.m.visible = on; if (!on) return;
    grassSheen.m.position.x = G.x - 0.6; grassSheen.m.material.opacity = 0.4 * G.y; // 風の強さに合わせて明るく（0.16 では明るい草にとけて見えなかった）
  }
  // 柵の上を歩く猫（779-680）：夜のエルデの村で、ときどき（30秒に1回）、手前の木の柵のいちばん上の横木の上を、黒猫が
  // ゆっくり歩いてわたる（はしで現れ、反対のはしで消える）。歩く猫の絵（catWalkTex）を使う。動きをへらす設定では出さない
  // 回廊の手すりの猫（779-729）：銀鹿亭の1階で、ときどき（40秒に1回）、奥の2階の回廊の手すりのいちばん上を、宿の黒猫が
  // 端から端までゆっくり歩いてわたる（行きと帰りで向きをかえる。柵の上の猫と同じ絵 catWalkTex）。動きをへらす設定では出さない
  const INN_CAT_GAP = 40, INN_CAT_DUR = 16; let innCat = null, innCatRoot = null;
  function updateInnCat(/** @type {number} */ now, show = true) {
    if (innCatRoot !== root) { innCatRoot = root; innCat = null;
      if (root && map && interior && map.id === 'silver-deer-1f' && map.heights) { // 手すり：回廊のいちばん奥の列（y＝1）の手前のふち。高さは回廊の床＋横木（0.95）
        const y = 1, h = heightOf(map, 2, y), xs = []; for (let x = 1; x < map.width - 1; x++) if (heightOf(map, x, y) === h && heightOf(map, x, y + 1) < h - 1) xs.push(x);
        if (h > 0 && xs.length > 4) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: catWalkTex[0], color: 0x9a8a80 /* 宿のあたたかい明かりの中で、外の夜の猫の色では黒くつぶれた */, transparent: true, depthWrite: false })); sp.center.set(0.5, 0.05); sp.scale.set(0.9, 0.54, 1); sp.visible = false; root.add(sp); innCat = { sp, x0: xs[0] + 0.3, x1: xs[xs.length - 1] + 0.7, y: h * HU + 0.99, z: y + 1 }; } } }
    if (!innCat) return;
    const C = innCat, t = (now + 8) % INN_CAT_GAP, dir = Math.floor((now + 8) / INN_CAT_GAP) % 2 ? -1 : 1, on = show && !quietMotion() && t < INN_CAT_DUR; C.sp.visible = on; if (!on) return;
    const u = t / INN_CAT_DUR; C.sp.material.map = facing(catWalkTex[Math.floor(now * 7) % 6], dir);
    C.sp.position.set(dir > 0 ? C.x0 + (C.x1 - C.x0) * u : C.x1 - (C.x1 - C.x0) * u, C.y, C.z); C.sp.material.opacity = Math.min(1, t / 0.6, (INN_CAT_DUR - t) / 0.6);
  }
  let fenceCat = null, fenceCatRoot = null;
  function updateFenceCat(/** @type {number} */ now, show = true) {
    if (fenceCatRoot !== root) { fenceCatRoot = root; fenceCat = null;
      if (root && map && !interior && !DAY && /^erde-village/.test(map.id || '')) {
        const fences = []; for (const l of map.stage?.layers ?? []) for (const i of l.items ?? []) if (i.asset === 'placeholder:village-fence') fences.push(i);
        if (fences.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: catWalkTex[0], transparent: true, depthWrite: false })); sp.scale.set(0.9, 0.54, 1); sp.visible = false; root.add(sp); fenceCat = { sp, fences, t0: -99, f: null, dir: 1 }; } } }
    if (!fenceCat) return;
    const C = fenceCat, D = 7;
    if (!show || quietMotion()) { C.sp.visible = false; return; }
    if (now - C.t0 > 30 && leadAt.x > -50) { // 主人公にいちばん近い柵で
      C.t0 = now; C.f = C.fences.reduce((a, i) => Math.abs(i.x + i.w / 2 - leadAt.x) < Math.abs(a.x + a.w / 2 - leadAt.x) ? i : a); C.dir = Math.floor(now / 30) % 2 ? 1 : -1;
    }
    const t = now - C.t0, on = !!C.f && t < D; C.sp.visible = on; if (!on) return;
    const i = C.f, u = t / D, x0 = C.dir > 0 ? i.x + 0.2 : i.x + i.w - 0.2;
    C.sp.material.map = facing(catWalkTex[Math.floor(now * 9) % 6], C.dir);
    C.sp.position.set(x0 + C.dir * (i.w - 0.4) * u, heightOf(map, i.x, i.y) * HU + (i.standH ?? 1.4) * 0.98 + 0.25 /* 足がいちばん上の横木にのる */, i.y + i.h + 0.05);
    C.sp.material.opacity = Math.min(1, t / 0.5, (D - t) / 0.5);
  }
  // 店の麦袋のねずみ（779-681）：ノルンの店や家の中（部屋の地図）で、床に積んだ麦袋の右はしから、ときどき（20秒に1回）ねずみが
  // 顔を出して、においをかいで、また引っこむ（外のまきの山・麦袋のねずみと同じ絵 mouseTexR）。主人公がそばにいると出てこない
  let shopMouse = null, shopMouseRoot = null;
  function updateShopMouse(/** @type {number} */ now, show = true) {
    if (shopMouseRoot !== root) { shopMouseRoot = root; shopMouse = null;
      if (root && map && interior && /^norn-room/.test(map.id || '')) {
        let sk = null; for (const l of map.stage?.layers ?? []) for (const i of l.items ?? []) if (!sk && i.asset === 'placeholder:furn-shared_sacks') sk = i;
        if (sk) { const mh = 0.36, m = new THREE.Mesh(new THREE.PlaneGeometry(mh * 64 / 36, mh), new THREE.MeshBasicMaterial({ map: mouseTexR, color: DAY ? 0xffffff : 0xb8b0c0, transparent: true, depthWrite: false, alphaTest: 0.1 })); m.visible = false; m.renderOrder = 1; root.add(m);
          shopMouse = { m, sk, mh, y: heightOf(map, sk.x, sk.y) * HU + mh * 0.5 + 0.01 }; } } }
    if (!shopMouse) return;
    const M = shopMouse, t = now % 20, i = M.sk;
    if (!show || quietMotion() || Math.hypot(leadAt.x - (i.x + i.w), leadAt.z - (i.y + i.h)) < 2.2 || t > 4) { M.m.visible = false; return; }
    const out = Math.min(1, t / 0.5, (4 - t) / 0.4); M.m.visible = out > 0;
    M.m.position.set(i.x + i.w - 1.05 + out * 0.45, /* 袋の絵の右はしは、置き場の右はしより 0.6 内がわ */ M.y + (t > 0.5 && t < 3.6 ? 0.015 * Math.sin(now * 20) : 0) /* においをかぐ */, i.y + i.h - 0.25);
  }
  // 台所を走るねずみ（779-747）：だれもいない銀鹿亭の台所で、26 秒に1回、麦袋のかげからねずみが1ぴき出て、こね台の手前の床をちょこちょこ走り、
  // とちゅうで1回止まってにおいをかぎ、まき籠のほうへ消える。次は籠から袋へもどる（向きは別の絵。左右反転はしない）。主人公が通り道の近くにいると出てこない
  const RUN_MOUSE_H = 0.36, RUN_MOUSE_T = 26, RUN_MOUSE_D = 4.2; // 大きさ（店の麦袋のねずみと同じ）・くり返しの秒・1回の走る秒
  let runMouse = null, runMouseRoot = null;
  function updateRunMouse(/** @type {number} */ now, show = true) {
    if (runMouseRoot !== root) { runMouseRoot = root; runMouse = null;
      if (root && map && interior && map.id === 'silver-deer-kitchen') {
        let sk = null, lb = null; for (const l of map.stage?.layers ?? []) for (const i of l.items ?? []) { if (!sk && i.asset === 'placeholder:furn-shared_sacks') sk = i; if (!lb && i.asset === 'placeholder:furn-shared_logbasket') lb = i; } /* 袋と籠のまん中（z 4.9）ではカメラのすぐ下で見えず、奥の壁ぞいではこね台のうしろにかくれた */
        if (sk && lb) { const mk = (/** @type {any} */ tex) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(RUN_MOUSE_H * 64 / 36, RUN_MOUSE_H), new THREE.MeshBasicMaterial({ map: tex, color: DAY ? 0xffffff : 0xb8b0c0, transparent: true, depthWrite: false, alphaTest: 0.1 })); m.visible = false; m.renderOrder = 2; root.add(m); return m; };
          runMouse = { L: mk(mouseTex), R: mk(mouseTexR), x0: sk.x - 0.1, x1: lb.x + 0.6, z: sk.y + 0.3, y: heightOf(map, sk.x - 1, sk.y) * HU + RUN_MOUSE_H * 0.5 + 0.01 }; } } }
    if (!runMouse) return;
    const M = runMouse, k = Math.floor(now / RUN_MOUSE_T), t = now % RUN_MOUSE_T, left = k % 2 === 0, m = left ? M.L : M.R, o = left ? M.R : M.L; o.visible = false;
    if (!show || quietMotion() || t > RUN_MOUSE_D || Math.abs(leadAt.z - M.z) < 0.9 && leadAt.x > Math.min(M.x0, M.x1) - 1 && leadAt.x < Math.max(M.x0, M.x1) + 1) { m.visible = false; return; }
    const u = t < 1.6 ? (t / 1.6) * 0.5 : t < 2.4 ? 0.5 : 0.5 + ((t - 2.4) / 1.8) * 0.5, f = left ? u : 1 - u; /* 走る → 止まってにおいをかぐ → また走る */
    const run = t < 1.6 || t > 2.4; m.visible = true; m.material.opacity = Math.min(1, t / 0.2, (RUN_MOUSE_D - t) / 0.25);
    m.position.set(M.x0 + (M.x1 - M.x0) * f, M.y + (run ? 0.025 * Math.abs(Math.sin(now * 26)) : 0.012 * Math.sin(now * 20)), M.z);
  }
  // 板にささったのこぎり（779-755）：北西の小工房の、左手前の木箱の上に、切りかけの板が1枚。のこぎりが板にささったまま立っていて、
  // だれかがそばを歩くと（床がゆれて）、刃がびよんと小さく速くふるえて止まる。動きをへらす設定ではふるえない（コードの絵のつなぎ）
  const sawPlankTex = texOf(canvas(96, 24, (g) => { // 切りかけの板：明るい木の色に木目、上のまん中に切れ目
    g.fillStyle = '#6e4a2a'; g.fillRect(0, 4, 96, 20); g.fillStyle = '#c89a62'; g.fillRect(2, 6, 92, 16); g.strokeStyle = '#a87a48'; g.lineWidth = 1.2;
    for (const y of [10, 15, 19]) { g.beginPath(); g.moveTo(4, y); g.bezierCurveTo(30, y - 2, 60, y + 2, 92, y - 1); g.stroke(); } g.fillStyle = '#3a2818'; g.fillRect(46, 4, 3, 9);
  }));
  const sawTex = texOf(canvas(56, 96, (g) => { // のこぎり（下が刃先）：はばの広い台形の灰色の刃、左のふちに大きな歯、上に穴のあいた木の持ち手（779-757：細い刃はナイフに見えた）
    const bl = (/** @type {number} */ y) => 10 + (y - 28) * 0.12, br = (/** @type {number} */ y) => 46 - (y - 28) * 0.13;
    g.fillStyle = '#4e4c48'; g.beginPath(); g.moveTo(bl(28), 28); g.lineTo(br(28), 28); g.lineTo(br(96), 96); g.lineTo(bl(96), 96); g.closePath(); g.fill();
    g.fillStyle = '#d0d0cc'; g.beginPath(); g.moveTo(bl(30) + 2, 30); g.lineTo(br(30) - 2, 30); g.lineTo(br(94) - 2, 94); g.lineTo(bl(94) + 2, 94); g.closePath(); g.fill();
    g.fillStyle = '#f4f4f0'; g.fillRect(br(40) - 9, 36, 3, 50); g.fillStyle = '#4e4c48'; for (let y = 32; y < 94; y += 6) { const x = bl(y); g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x - 5, y + 3); g.lineTo(x + 1, y + 6); g.fill(); }
    g.fillStyle = '#4a2e18'; g.beginPath(); g.moveTo(6, 32); g.lineTo(6, 10); g.quadraticCurveTo(6, 2, 18, 2); g.lineTo(40, 2); g.quadraticCurveTo(50, 2, 50, 14); g.lineTo(50, 32); g.closePath(); g.fill();
    g.fillStyle = '#a86a38'; g.beginPath(); g.moveTo(9, 30); g.lineTo(9, 11); g.quadraticCurveTo(9, 5, 18, 5); g.lineTo(40, 5); g.quadraticCurveTo(47, 5, 47, 14); g.lineTo(47, 30); g.closePath(); g.fill();
    g.fillStyle = '#4a2e18'; g.beginPath(); g.ellipse(28, 17, 11, 6, 0, 0, Math.PI * 2); g.fill(); g.clearRect(19, 14, 18, 6); g.fillStyle = '#c9a06a'; g.fillRect(14, 26, 4, 3); g.fillRect(38, 26, 4, 3);
  }));
  const SAW_H = 0.75, SAW_NEAR = 2, SAW_T = 1.2; // のこぎりの高さ・近さ・ふるえる秒
  let sawW = null, sawRoot = null;
  function updateSawWobble(/** @type {number} */ now, show = true) {
    if (sawRoot !== root) { sawRoot = root; sawW = null;
      const cr = root && map && interior && map.id === 'norn-room-nw-03' ? (map.stage?.layers || []).flatMap((l) => l.items || []).find((i) => i.asset === 'placeholder:furn-shared_crates') : null;
      if (cr) { const col = DAY ? 0xffffff : 0x9a90a0, mk = (/** @type {any} */ t, /** @type {number} */ w, /** @type {number} */ h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, depthWrite: false, alphaTest: 0.1 }));
        const x = cr.x + (cr.w || 1) * 0.5, z = cr.y + 0.75, y = heightOf(map, cr.x, cr.y) * HU + (cr.standH ?? 1) * SAW_TOP;
        const pl = mk(sawPlankTex, 0.9, 0.225), pv = new THREE.Group(), sw = mk(sawTex, SAW_H * 56 / 96, SAW_H);
        pl.position.set(x, y + 0.11, z); pv.position.set(x - 0.005, y + 0.18, z + 0.01); sw.position.y = SAW_H / 2 - 0.08; sw.rotation.z = 0.25; pv.add(sw); pl.renderOrder = pv.renderOrder = 1; root.add(pl, pv);
        sawW = { pl, pv, x, z, t0: -99, near: false }; } }
    if (!sawW) return;
    const W = sawW, near = Math.hypot(leadAt.x - W.x, leadAt.z - W.z) < SAW_NEAR;
    if (near && !W.near && !quietMotion()) W.t0 = now; W.near = near;
    const t = now - W.t0; W.pv.rotation.z = t < SAW_T ? 0.2 /* 0.12 では、遠目にほとんどわからなかった */ * Math.exp(-t * 3.5) * Math.sin(t * 38) : 0; W.pl.visible = W.pv.visible = show;
  }
  const SAW_TOP = 0.78; // 木箱の絵の上のふち（絵の高さの割合）
  // 作業台の砥石車（779-754）：修理の店の作業台の左わきの床に、木の台にのせた丸い砥石が1つ。だれかが近づくと、くるくる回ってだんだん止まる
  // （店主が刃物を研いでいた手を止めたところ）。動きをへらす設定では回らない（コードの絵のつなぎ）
  const gsWheelTex = texOf(canvas(64, 64, (g) => { // 砂色の石の輪：ふちは暗く、石のつぶと白い欠けで回るのが見える。まん中に木の軸（はじめの灰色と4本のすじは、的に見えた）
    g.fillStyle = '#5a4c3c'; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill(); g.fillStyle = '#a8977c'; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 40; i++) { const a = i * 2.39, r = 9 + (i * 37 % 16); g.fillStyle = i % 2 ? '#8a7a62' : '#bcae94'; g.fillRect(32 + Math.cos(a) * r - 1, 32 + Math.sin(a) * r - 1, 2.5, 2.5); }
    g.fillStyle = '#efe8da'; g.beginPath(); g.arc(32 + 20, 32, 3.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6a4a2e'; g.beginPath(); g.arc(32, 32, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3a2818'; g.beginPath(); g.arc(32, 32, 3, 0, Math.PI * 2); g.fill();
  }));
  const gsFrameTex = texOf(canvas(64, 64, (g) => { // 木の台（下ひろがりの2本足）
    g.strokeStyle = '#5a3c22'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 30); g.lineTo(12, 62); g.moveTo(32, 30); g.lineTo(52, 62); g.stroke();
  }));
  const GS_R = 0.62, GS_NEAR = 2.2, GS_T = 5; // 砥石の大きさ・近さ・回る秒
  let grind = null, grindRoot = null;
  function updateGrindstone(/** @type {number} */ now, show = true) {
    if (grindRoot !== root) { grindRoot = root; grind = null;
      const wb = root && map && interior && map.id === 'norn-room-nw-01' ? (map.stage?.layers || []).flatMap((l) => l.items || []).find((i) => i.asset === 'placeholder:furn-shared_workbench') : null;
      if (wb) { const col = DAY ? 0xffffff : 0x9a90a0, mk = (/** @type {any} */ t, /** @type {number} */ w) => new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, depthWrite: false, alphaTest: 0.1 }));
        const gg = new THREE.Group(), fr = mk(gsFrameTex, GS_R * 1.1), wh = mk(gsWheelTex, GS_R); fr.position.set(0, -GS_R * 0.3, 0); wh.position.z = 0.01; gg.add(fr, wh);
        const x = wb.x - 0.1 /* 右のはしでは、主人公のうしろにかくれた */, z = wb.y + 0.75; gg.position.set(x, heightOf(map, Math.floor(x), wb.y) * HU + GS_R * 0.85, z); root.add(gg);
        grind = { wh, gg, x, z, t0: -99, near: false, a: 0, last: now }; } }
    if (!grind) return;
    const G = grind, near = Math.hypot(leadAt.x - G.x, leadAt.z - G.z) < GS_NEAR, dt = Math.min(0.1, now - G.last); G.last = now;
    if (near && !G.near && !quietMotion()) G.t0 = now; G.near = near;
    const t = now - G.t0; G.a -= (t < GS_T ? 9 * Math.exp(-t * 0.7) : 0) * dt; G.wh.rotation.z = G.a; G.gg.visible = show;
  }
  // 戸のすきま風のリボン（779-752）：服と布の店の床に落ちた赤いリボンが1本。だれかが右の戸に近づくと（戸の鈴がゆれるとき）、戸のすきまから
  // 入った風で、ひらひら波打ちながら部屋のほうへすべって止まる。次に近づくと、戸のほうへもどる。動きをへらす設定では動かない（コードの絵のつなぎ）
  const ribbonTex = [0, 1, 2].map((f) => texOf(canvas(96, 32, (g) => { // 床のリボン（少し上から見た形）：波の形を3コマ
    g.lineCap = 'round'; const wv = (/** @type {number} */ x) => 16 + Math.sin(x / 14 + f * 2.1) * (4 + f * 1.5);
    for (const [c, w] of [['#7a1c1c', 7], ['#c8343a', 5], ['#f07a70', 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let x = 6; x <= 90; x += 3) (x === 6 ? g.moveTo : g.lineTo).call(g, x, wv(x) + (c === '#f07a70' ? -1.2 : 0)); g.stroke(); }
  })));
  const RIB_W = 0.9, RIB_DX = 1.3, RIB_T = 1.8, RIB_NEAR = 2.3; // 大きさ・すべるはば（マス）・すべる秒・近さ
  let draftRib = null, draftRibRoot = null;
  function updateDraftRibbon(/** @type {number} */ now, show = true) {
    if (draftRibRoot !== root) { draftRibRoot = root; draftRib = null;
      const door = root && map && interior && map.id === 'norn-room-se-01' ? (map.exits || []).find((e) => e.x === map.width - 1 && e.y > 0) : null;
      if (door) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ribbonTex[0], color: DAY ? 0xffffff : 0xb8a8b0, transparent: true, depthWrite: false, alphaTest: 0.1 })); sp.scale.set(RIB_W, RIB_W / 3, 1); root.add(sp);
        draftRib = { sp, dx: door.x + 0.5, dz: door.y + 0.5, x0: door.x - 0.6, z: door.y + 0.75 /* 1.3 では手前の長持のうしろにかくれた */, y: heightOf(map, door.x - 1, door.y + 1) * HU + RIB_W / 6 * 0.6, out: 0, from: 0, t0: -99, near: false }; } }
    if (!draftRib) return;
    const R = draftRib, near = Math.hypot(leadAt.x - R.dx, leadAt.z - R.dz) < RIB_NEAR;
    if (near && !R.near && !quietMotion() && now - R.t0 > RIB_T) { R.t0 = now; R.from = R.out; R.out = R.out ? 0 : 1; } R.near = near;
    const t = (now - R.t0) / RIB_T, k = Math.min(1, Math.max(0, t)), e = 1 - (1 - k) ** 3, p = R.from + (R.out - R.from) * e, moving = t >= 0 && t < 1;
    R.sp.visible = show; R.sp.material.map = ribbonTex[moving ? Math.floor(now * 9) % 3 : 0];
    R.sp.position.set(R.x0 - RIB_DX * p, R.y + (moving ? 0.05 * Math.sin(k * Math.PI) : 0), R.z + 0.15 * Math.sin(p * Math.PI)); R.sp.material.rotation = moving ? 0.12 * Math.sin(now * 7) : 0;
  }
  // 落ちるオレンジ（779-685・コードの絵のつなぎ）：昼の王道（東門の外）で、22秒に1回、主人公の近くの実のなる小さな木から、
  // オレンジが1つぽとりと落ちて、2回はねて、少しころがって止まり、しばらくして消える。動きをへらす設定では出さない
  const orangeTex = texOf(canvas(32, 32, (g) => { const gr = g.createRadialGradient(13, 13, 2, 16, 17, 13); gr.addColorStop(0, '#ffc060'); gr.addColorStop(0.6, '#f08a20'); gr.addColorStop(1, '#b85a10'); g.fillStyle = gr; g.beginPath(); g.arc(16, 18, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a7a2a'; g.beginPath(); g.ellipse(20, 6, 6, 2.6, -0.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(15, 5, 2, 4); }));
  let fallFruit = null, fallFruitRoot = null;
  function updateFallFruit(/** @type {number} */ now, show = true) {
    if (fallFruitRoot !== root) { fallFruitRoot = root; fallFruit = null;
      if (root && map && !interior && DAY && map.id === 'norn-kingsroad') {
        const trees = []; for (const l of map.stage?.layers ?? []) for (const i of l.items ?? []) if (i.asset === 'placeholder:tree-small') trees.push(i);
        if (trees.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: orangeTex, transparent: true, depthWrite: false, alphaTest: 0.05 })); sp.scale.set(0.4, 0.4, 1); /* 0.3 では草の上の黄色い点だった */ sp.visible = false; root.add(sp); fallFruit = { sp, trees, t0: -99, P: null }; } } }
    if (!fallFruit) return;
    const F = fallFruit;
    if (!show || quietMotion()) { F.sp.visible = false; return; }
    if (now - F.t0 > 22 && leadAt.x > -50) { // 主人公から 2〜7 マス奥の木で、いちばん近いもの
      const c = F.trees.filter((i) => i.y + 1 < leadAt.z - 1 && i.y + 1 > leadAt.z - 7 && Math.abs(i.x + 0.5 - leadAt.x) < 6).sort((a, b) => Math.hypot(a.x - leadAt.x, a.y - leadAt.z) - Math.hypot(b.x - leadAt.x, b.y - leadAt.z));
      F.t0 = now; F.P = c[0] ?? null; F.side = F.P && F.P.x + 0.5 < leadAt.x ? -1 : 1; /* 主人公から離れる向きへ（うしろにかくれない） */
    }
    const t = now - F.t0, P = F.P; if (!P || t > 9) { F.sp.visible = false; return; }
    const x0 = P.x + 0.5 + F.side * 0.55, z = P.y + 1.25, gy = heightOf(map, P.x, P.y) * HU + 0.19, y0 = gy + (P.standH ?? 3) * 0.5;
    let x = x0, y = gy, rot = 0;
    if (t < 0.55) y = y0 - (y0 - gy) * (t / 0.55) ** 2; // 落ちる
    else if (t < 0.95) { const u = (t - 0.55) / 0.4; y = gy + 0.28 * 4 * u * (1 - u); x = x0 + F.side * 0.2 * u; } // 1回目のはね
    else if (t < 1.2) { const u = (t - 0.95) / 0.25; y = gy + 0.09 * 4 * u * (1 - u); x = x0 + F.side * (0.2 + 0.12 * u); } // 2回目
    else { const u = Math.min(1, (t - 1.2) / 1.2); x = x0 + F.side * (0.32 + 0.3 * (1 - (1 - u) ** 2)); rot = -F.side * u * 3; } // ころがって止まる
    F.sp.visible = true; F.sp.position.set(x, y, z); F.sp.material.rotation = rot; F.sp.material.opacity = Math.min(1, t / 0.15, (9 - t) / 0.6);
  }
  // 広場のまり（779-686・コードの絵のつなぎ）：昼のノルンの広場で、25秒に1回、子どもがけった革のまりが、左から石だたみを
  // はねながらころがってきて、だんだんゆっくりになって止まり、しばらくして消える。動きをへらす設定では出さない
  const ballTex = texOf(canvas(48, 48, (g) => { const gr = g.createRadialGradient(18, 17, 3, 24, 24, 20); gr.addColorStop(0, '#d88a58'); gr.addColorStop(0.7, '#a8502a'); gr.addColorStop(1, '#6a2c16'); g.fillStyle = gr; g.beginPath(); g.arc(24, 24, 20, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f0dcc0'; g.lineWidth = 2; g.setLineDash([3, 3]); for (const a of [0, Math.PI / 3, -Math.PI / 3]) { g.beginPath(); g.ellipse(24, 24, 20, 7, a, 0, Math.PI * 2); g.stroke(); } })); // 革の縫い目
  let plazaBall = null, plazaBallRoot = null;
  function updatePlazaBall(/** @type {number} */ now, show = true) {
    if (plazaBallRoot !== root) { plazaBallRoot = root; plazaBall = null;
      if (root && map && !interior && DAY && map.id === 'norn-plaza') { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ballTex, transparent: true, depthWrite: false, alphaTest: 0.05 })); sp.scale.set(0.42, 0.42, 1); sp.visible = false; root.add(sp); plazaBall = { sp, t0: -99, x0: 0, z: 0 }; } }
    if (!plazaBall) return;
    const B = plazaBall, D = 10;
    if (!show || quietMotion()) { B.sp.visible = false; return; }
    if (now - B.t0 > 25 && leadAt.x > -50) { B.t0 = now; B.x0 = leadAt.x - 7; B.z = leadAt.z + 2.2; }
    const t = now - B.t0; if (t > D) { B.sp.visible = false; return; }
    const L = 7.5, T = 4.5, u = Math.min(1, t / T), d = L * (1 - (1 - u) ** 2); // だんだんゆっくり
    const hop = 0.22 * Math.abs(Math.sin(d * 1.3)) * (1 - u); // はねる（とまるころには小さく）
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(B.x0 + d))), Math.max(0, Math.min(map.height - 1, Math.floor(B.z)))) * HU;
    B.sp.visible = true; B.sp.position.set(B.x0 + d, gy + 0.21 + hop, B.z); B.sp.material.rotation = -d / 0.21; B.sp.material.opacity = Math.min(1, t / 0.3, (D - t) / 0.6);
  }
  // 日なたで眠る猫（779-687）：昼のノルン北西（職人の通り）で、手前の草地の日なたに、茶トラが丸くなって眠っている（宿の猫と同じ絵としくみ：
  // 寝息で体がふくらみ、z が上がる。そばへ行くと頭を上げて目を開け、はなれるとまた眠る）
  let sunCatRoot = null;
  function addSunCat() {
    if (sunCatRoot === root) return; sunCatRoot = root;
    if (!root || !map || interior || !DAY || map.id !== 'norn-nw') return;
    const x = 20.3, z = 11.4 /* 19.5 では左の目じるしの矢じるしと重なった */, g = new THREE.Group(); g.position.set(x, heightOf(map, Math.floor(x), Math.floor(z)) * HU + 0.02, z); root.add(g);
    const body = new THREE.Sprite(new THREE.SpriteMaterial({ map: napCatTex[0], depthWrite: false, transparent: true, alphaTest: 0.1 })); body.center.set(0.5, 0); body.scale.set(0.9, 0.9 * 28 / 48, 1); g.add(body);
    const zs = [0, 1, 2].map(() => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: napZTex, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0 })); g.add(q); return q; });
    napCats.push({ g, body, zs, root, lx: 0, ly: 0, lz: 0, awake: 0, w: 0.9, wake: 2.3 }); /* 近さは猫の 0.6 手前で測るので、少し広め */
  }
  // 通りをよこぎる黒猫（779-690）：夜のノルン南の通りで、ときどき（25秒に1回）、主人公の少し手前の石だたみを、黒猫が
  // 家の軒下から向かいの軒下へ、とことこ歩いてわたる（柵の上の猫と同じ絵 catWalkTex。向きは歩くほうへ）。動きをへらす設定では出さない
  let streetCat = null, streetCatRoot = null;
  function updateStreetCat(/** @type {number} */ now, show = true) {
    if (streetCatRoot !== root) { streetCatRoot = root; streetCat = null;
      if (root && map && !interior && !DAY && map.id === 'norn-south-street') {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: catWalkTex[0], transparent: true, depthWrite: false })); sp.center.set(0.5, 0.05); sp.scale.set(0.9, 0.54, 1); sp.visible = false; root.add(sp); streetCat = { sp, t0: -99, z: 0, dir: 1 }; } }
    if (!streetCat) return;
    const C = streetCat, D = 6, X0 = 7.6, X1 = 15.4;
    if (!show || quietMotion()) { C.sp.visible = false; return; }
    if (now - C.t0 > 25 && leadAt.x > -50) { C.t0 = now; C.z = Math.min(map.height - 4, leadAt.z + 2.2); C.dir = Math.floor(now / 25) % 2 ? 1 : -1; }
    const t = now - C.t0, on = t < D && C.z > 0; C.sp.visible = on; if (!on) return;
    const u = t / D, x = C.dir > 0 ? X0 + (X1 - X0) * u : X1 - (X1 - X0) * u;
    C.sp.material.map = facing(catWalkTex[Math.floor(now * 9) % 6], C.dir);
    C.sp.position.set(x, heightOf(map, Math.floor(x), Math.floor(C.z)) * HU + 0.02, C.z);
    C.sp.material.opacity = Math.min(1, t / 0.5, (D - t) / 0.5);
  }
  // 日の光の筋（779-695）：昼のノルン広場で、家の屋根のあいだから、ななめに光の筋がさしこみ、ゆっくり明るくなったりうすれたりする
  // （舞台の照明のような光。森の木もれ日とはちがい、空中の光の帯。絵は家の中の窓の光の帯 shaftTex を使う）。動きをへらす設定では明るさを変えない
  let shafts = null, shaftsRoot = null;
  function updateShafts(/** @type {number} */ now, show = true) {
    if (shaftsRoot !== root) { shaftsRoot = root; shafts = null;
      if (root && map && !interior && DAY && /^norn-plaza$/.test(map.id || '')) {
        shafts = []; for (let x = 4, i = 0; x < map.width - 2; x += 5, i++) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(SHAFT_W, SHAFT_H), new THREE.MeshBasicMaterial({ map: shaftTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false }));
          m.rotation.z = -SHAFT_TILT; m.position.set(x, SHAFT_Y, SHAFT_Z); m.renderOrder = 4; root.add(m); shafts.push({ m, ph: i * 2.3 });
        } } }
    if (!shafts) return;
    for (const q of shafts) { q.m.visible = show; q.m.material.opacity = SHAFT_OP * (quietMotion() ? 0.8 : 0.65 + 0.35 * Math.sin(now * 0.35 + q.ph)); }
  }
  // 戸口からこぼれる灯り（779-700）：夜のノルンの通りで、ときどき家の戸が1つあいて、中のあたたかい灯りが戸口と前の石だたみにこぼれ、しばらくしてまた閉まる（だれかが帰ってきた・出ていった気配）。戸は家への出入り口（room- の出口）の所
  let doorSpill = null, doorSpillRoot = null; const spillW = new THREE.Vector3();
  const spillTex = texOf(canvas(64, 128, (g, w, h) => { // 床の光：戸口（上）から手前（下）へ広がりながらうすれる台形
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr;
    g.filter = 'blur(3px)'; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.98, h); g.lineTo(w * 0.02, h); g.closePath(); g.fill();
  }));
  function updateDoorSpill(/** @type {number} */ now, show = true) {
    if (doorSpillRoot !== root) {
      doorSpillRoot = root; doorSpill = null;
      const doors = root && map && !interior && !DAY && /^norn-/.test(map.id || '') ? (map.exits || []).filter((/** @type {any} */ e) => /^room-/.test(e.id || '')) : [];
      if (doors.length) {
        const mk = (/** @type {any} */ geo, /** @type {any} */ tex) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: DOOR_SPILL_COLOR, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        const floor = mk(new THREE.PlaneGeometry(1.4, DOOR_SPILL_LEN), spillTex); floor.rotation.x = -Math.PI / 2; floor.renderOrder = 2;
        const door = mk(new THREE.PlaneGeometry(0.85, 1.8), glowTex); door.renderOrder = 2;
        root.add(floor, door); doorSpill = { floor, door, doors };
      }
    }
    if (!doorSpill) return;
    const T = DOOR_SPILL_GAP, n = Math.floor(now / T), u = now - n * T, e = doorSpill.doors[(n * 7) % doorSpill.doors.length];
    const k = u < 0.5 ? u / 0.5 : u < DOOR_SPILL_OPEN ? 1 : Math.max(0, 1 - (u - DOOR_SPILL_OPEN) / 0.35); // さっとあいて、しばらくあいたまま、ぱたんと閉まる
    const on = show && k > 0; doorSpill.floor.visible = doorSpill.door.visible = on; if (!on) return;
    const gy = heightOf(map, e.x, Math.min(map.height - 1, e.y + 1)) * HU, z = e.y + 1;
    const dk = boards.find((/** @type {any} */ b) => b.doorExit === e.id && b.door?.dark)?.door.dark; // 家の絵から切りぬいた戸の位置（779-701：家ごとに、絵の戸は出口のマスからずれている。商店通りの家は 0.4 マス左、宿の通りの家は 1 マス左だった）
    const at = dk ? root.worldToLocal(dk.getWorldPosition(spillW)) : null, dx = at ? at.x : e.x + DOOR_SPILL_DX, dy = at ? at.y : gy + 1.05;
    doorSpill.floor.position.set(dx, gy + 0.03, z + DOOR_SPILL_LEN / 2); doorSpill.door.position.set(dx, dy, z + 0.02);
    const fl = quietMotion() ? 1 : 0.92 + 0.08 * Math.sin(now * 9) * Math.sin(now * 5.3); // 中の灯りがかすかにゆらぐ
    doorSpill.floor.material.opacity = DOOR_SPILL_OP * k * fl; doorSpill.door.material.opacity = 0.9 * k * fl;
  }
  // 工房の戸のすきまの灯り（779-702）：夜、ノルンの職人の工房（戸が2枚の仕事場・修理屋）では、まだだれかが仕事をしていて、両開きの戸のあわせ目と、戸の下のすきまから、火のあかりが細くもれる。
  // 火なのでちらちらゆらぎ、ときどき中を人が横切って、すきまの光が一瞬かげる。戸の位置は、家の絵から切りぬいた戸（boards の door.dark）
  let leaks = null, leaksRoot = null; const leakW = new THREE.Vector3();
  function updateDoorLeak(/** @type {number} */ now, show = true) {
    if (leaksRoot !== root && (!root || boards.some((/** @type {any} */ b) => b.door?.dark))) { // 家の板ができてから（できる前に見ると、戸が見つからない）
      leaksRoot = root; leaks = null;
      if (root && map && !interior && !DAY && /^norn-/.test(map.id || '')) {
        const ids = (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items || []).filter((/** @type {any} */ i) => i.doorExit && LEAK_ART.test(i.art || '')).map((/** @type {any} */ i) => i.doorExit);
        const list = [];
        for (const [k, id] of ids.entries()) {
          const dk = boards.find((/** @type {any} */ b) => b.doorExit === id && b.door?.dark)?.door.dark; if (!dk) continue;
          const dw = dk.geometry.parameters.width, dh = dk.geometry.parameters.height;
          const mk = (/** @type {number} */ w, /** @type {number} */ h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(LEAK_COLOR).multiplyScalar(LEAK_GAIN), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.renderOrder = 2; root.add(m); return m; };
          const ex = (map.exits || []).find((/** @type {any} */ e) => e.id === id), fz = ex ? ex.y + 1 : 0; // 家の正面の絵は出口のマスの手前のふち（戸の切りぬきは、それより奥にある）
          const pool = mk(dw * 1.1, LEAK_POOL_LEN); pool.material.map = spillTex; pool.rotation.x = -Math.PI / 2; // 戸の前の石だたみに、すきまからもれた光がうすく広がる（779-703：すきまだけでは細くて気づきにくかった）
          list.push({ ph: k * 2.3, dk, dh, fz, gy: heightOf(map, ex ? ex.x : 0, ex ? Math.min(map.height - 1, ex.y + 1) : 0) * HU, parts: [mk(0.18, dh * 0.95), mk(dw * 1.05, 0.18), pool] }); // あわせ目（たて）と、戸の下（よこ）と、前の床
        }
        if (list.length) leaks = list;
      }
    }
    if (!leaks) return;
    const quiet = quietMotion();
    for (const q of leaks) {
      const t = now + q.ph, fire = quiet ? 0.85 : 0.75 + 0.15 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + 0.1 * Math.sin(t * 13.7), u = (t % LEAK_PASS) / LEAK_PASS;
      const pass = quiet ? 1 : 1 - 0.75 * Math.max(0, 1 - Math.abs(u - 0.5) / 0.04); // 中を人が横切ると、光が一瞬かげる
      const at = root.worldToLocal(q.dk.getWorldPosition(leakW)); // 家は起き上がってくるので、毎こま戸の位置を読む
      const z = Math.max(at.z, q.fz) + 0.03; q.parts[0].position.set(at.x, at.y, z); q.parts[1].position.set(at.x, at.y - q.dh * 0.5 + 0.04, z); q.parts[2].position.set(at.x, q.gy + 0.03, z + LEAK_POOL_LEN / 2);
      q.parts.forEach((m, i) => { m.visible = show; m.material.opacity = (i === 2 ? LEAK_POOL_OP : LEAK_OP) * fire * pass; });
    }
  }
  // 城壁の見張りのランタン（779-669）：夜のノルンの通りで、奥の高い城壁の上を、見張りが持つランタンの明かりが、ゆっくり行ったり来たりする。
  // 体は胸壁（でこぼこの石）のうしろで見えず、明かりも凸のうしろでかくれては、すきまでまた見える。動きをへらす設定では出さない
  let farLamp = null, farLampRoot = null;
  function updateFarLamp(/** @type {number} */ now, show = true) {
    if (farLampRoot !== root) {
      farLampRoot = root; farLamp = null;
      const w = root && map && !interior && !DAY && /^norn-|^meadow-/.test(map.id || '') && !/^norn-(room|house)/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).filter((l) => l.band === 'back' || (l.band === 'backdrop' && /^meadow-/.test(map.id || '')) /* 草原から見える南門の城壁にも（779-713） */).flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:town-wall' && (i.standH ?? 0) >= 4 && (i.w ?? 1) >= 4) : [];
      if (w.length) {
        const mk = (/** @type {number} */ c, /** @type {number} */ op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, fog: false })); sp.visible = false; root.add(sp); return sp; };
        farLamp = w.map((i, n) => ({ x0: i.x + 0.7, x1: i.x + i.w - 0.7, z: i.y + i.h - 0.2, y: i.standH * 0.935 /* 胸壁の凸のすこし下：すきまから見える高さ */, ph: n * 11, glow: mk(0xff9a40, 0.9), core: mk(0xfff0c0, 1) }));
      }
    }
    if (!farLamp) return;
    for (const F of farLamp) {
      F.glow.visible = F.core.visible = show; if (!show) continue;
      const T = 30, t = (now + F.ph) % T, u = t < 10 ? t / 10 : t < 15 ? 1 : t < 25 ? 1 - (t - 15) / 10 : 0, walk = (t < 10 || (t > 15 && t < 25)) ? 1 : 0; // 10 秒で歩き、5 秒立ちどまる
      const e = u * u * (3 - 2 * u), step = Math.sin(t * Math.PI * 1.6) * walk, x = F.x0 + (F.x1 - F.x0) * e + 0.05 * step, y = F.y + Math.abs(step) * 0.04;
      F.glow.position.set(x, y, F.z); F.core.position.set(x, y, F.z + 0.01);
      F.glow.scale.setScalar(1.5 * (0.92 + 0.08 * Math.sin(now * 11))); F.core.scale.setScalar(0.3);
    }
  }
  // 城壁のつたの葉（779-651）：昼、王道の大門の前で、城壁をおおうつたから、ときどき葉が1枚はがれて、くるくる回りながらひらひら落ち、
  // 壁の下の地面にのって、しばらくして消える（主人公たちの見ている壁の、少し横）。動きをへらす設定では出さない
  let ivyLeaf = null, ivyLeafRoot = null;
  function updateIvyLeaf(/** @type {number} */ now, show = true) {
    if (ivyLeafRoot !== root) {
      ivyLeafRoot = root; ivyLeaf = null;
      const wall = root && map && !interior && DAY && /^norn-kingsroad-[ab]1/.test(map.id || '') && !quietMotion() ? (map.stage?.layers || []).flatMap((l) => l.items || []).find((i) => i.asset === 'placeholder:third-wall') : null;
      if (wall) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: treeLeafTex, color: 0xa8d060 /* 0x5e8a3a では壁のつたにまぎれた */, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; root.add(sp);
        const gate = (map.stage?.layers || []).flatMap((l) => l.items || []).find((i) => /great-gate/.test(i.asset)); // 門の上にはつたがないので、門のはばはよける
        ivyLeaf = { sp, z: wall.y + wall.h + 0.25, top: (wall.standH ?? 6) * 0.55, x0: Math.max(wall.x + 0.5, gate && gate.x < map.width / 2 ? gate.x + gate.w + 1 : 0), x1: Math.min(wall.x + wall.w - 0.5, gate && gate.x >= map.width / 2 ? gate.x - 1 : 99), pass: -1, x: 0 };
      }
    }
    if (!ivyLeaf) return;
    const L = ivyLeaf, T = 12, t = (now + 3) % T, pass = Math.floor((now + 3) / T), sp = L.sp;
    if (pass !== L.pass) { L.pass = pass; const lo = Math.max(L.x0, critLook.x - 7), hi = Math.min(L.x1, critLook.x + 7); L.x = lo < hi ? lo + ((pass * 0.618) % 1) * (hi - lo) : L.x0; } // 画面に入る、つたのある壁のどこかから（毎回ちがう所）
    if (t > 8 || !show) { sp.visible = false; return; }
    const fall = Math.min(1, t / 4.2), e = fall * (2 - fall) * 0.35 + fall * 0.65, sw = Math.sin(t * 2.6) * 0.45 * (1 - fall * 0.6); // 4.2 秒で落ちる。左右にゆれながら
    const gy = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(L.x))), Math.max(0, Math.min(map.height - 1, Math.floor(L.z)))) * HU + 0.06;
    sp.position.set(L.x + sw, L.top + (gy - L.top) * e, L.z + fall * 0.5); sp.material.rotation = fall < 1 ? Math.sin(t * 2.6) * 1.1 + t * 0.4 : 1.7 + 0.4 * 4.2;
    sp.scale.set(0.7 /* 葉の絵は細いので、0.26・0.4 ではほとんど見えなかった */, 0.7 * (fall < 1 ? 0.45 + 0.55 * Math.abs(Math.cos(t * 3.1)) : 0.55), 1); sp.material.opacity = Math.min(1, t * 4, (8 - t) / 1.2); sp.visible = true; // 地面では横にねる（たてにつぶれる）
  }
  function updateBirds(/** @type {number} */ now, show = true) {
    if (birdsRoot !== root) {
      birdsRoot = root; birds = null;
      if (root && map && !interior && DAY && (/^meadow-/.test(map.id || '') || /^norn-/.test(map.id || ''))) { // 町（ノルン）でも、家のすきまの空に（2026-12-06）。王道も、奥の町の絵の上の空に（779-634：前は「奥が町の絵で空がない」と外していたが、いまの絵は上に空がある）
        const g = new THREE.Group(), list = [];
        for (let i = 0; i < 5; i++) { // くの字：先頭がまん中、うしろへ左右に開く
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: birdTex, color: 0x4a4038, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
          sp.scale.set(0.42, 0.21, 1); g.add(sp); const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
          list.push({ sp, dx: -row * 0.55, dy: (i ? side : 0) * row * 0.28, ph: i * 1.3 });
        }
        root.add(g); birds = { g, list, W: map.width, lift: /^meadow-/.test(map.id || '') ? 0 : /^norn-kingsroad/.test(map.id || '') ? 4.4 /* 王道は手前に木が多く、奥の町の絵も高い。木の上の、遠い町の上を飛ぶ */ : 1.3 }; // lift：町は奥の町並みの絵が空の下のほうをかくすので、少し高く飛ぶ
      }
    }
    if (!birds) return;
    birds.g.visible = show;
    const T = CALM_TOWN.test(map.id || '') ? 75 : 26, run = 15, t = now % T, k = t / run, pass = Math.floor(now / T); // 26 秒（ノルンは 75 秒）に一度、15 秒かけて横切る
    const y0 = STAR_Y0 + birds.lift + 0.15 + ((pass * 7) % 5) * 0.2, x0 = -2 + k * (birds.W + 4);
    for (const b of birds.list) {
      const on = k < 1 ? Math.min(1, k * 10, (1 - k) * 10) : 0;
      b.sp.position.set(x0 + b.dx, y0 + b.dy + Math.sin(now * 1.3 + b.ph) * 0.06, STAR_Z);
      b.sp.scale.y = 0.21 * (0.45 + 0.55 * Math.abs(Math.sin(now * 7 + b.ph))); // 羽ばたき
      b.sp.material.opacity = 0.85 * on; b.sp.visible = on > 0; /* 横切っていない間は描かない（779-631。こうもりと同じ） */
    }
  }
  // 揚げひばり（2026-12-10 779-437）：昼の草原で、ときどき、ひばりが1羽、奥の草むらからまっすぐ空へ舞い上がり、高い所で羽ばたきながらとどまって（さえずっている）、
  // 最後は羽をたたんで、すとんと草へ落ちる（春の野でよく見る動き）。30 秒に一度。出る場所は回ごとに横へずれる。夜・町には出さない
  let lark = null, larkRoot = null; const LARK_T = 30, LARK_UP = 5, LARK_STAY = 15, LARK_DROP = 16.4;
  function updateLark(/** @type {number} */ now, show = true) {
    if (larkRoot !== root) {
      larkRoot = root; lark = null;
      if (root && map && !interior && DAY && /^meadow-/.test(map.id || '') && !forestBack()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: birdTex, color: 0x5a4632, depthWrite: false, transparent: true, fog: false, opacity: 0 })); root.add(sp); lark = { sp, W: map.width };
      }
    }
    if (!lark) return;
    const t = (now + 7) % LARK_T, pass = Math.floor((now + 7) / LARK_T), x = lark.W * (0.25 + 0.5 * ((pass * 0.618) % 1)), y0 = STAR_Y0 - 1.2, top = STAR_Y0 + 2.2;
    let y = y0, flap = 1, op = 0;
    if (t < LARK_UP) { const k = t / LARK_UP; y = y0 + (top - y0) * (1 - (1 - k) * (1 - k)); op = Math.min(1, k * 4); } // 上がる：はじめ速く、上でゆっくり
    else if (t < LARK_STAY) { y = top + 0.12 * Math.sin((t - LARK_UP) * 2.1); op = 1; } // とどまる：小さく上下
    else if (t < LARK_DROP) { const k = (t - LARK_STAY) / (LARK_DROP - LARK_STAY); y = top - (top - y0) * k * k; flap = 0; op = Math.min(1, (1 - k) * 4); } // 羽をたたんで落ちる
    lark.sp.visible = show && op > 0; lark.sp.material.opacity = 0.9 * op;
    lark.sp.position.set(x + (t < LARK_STAY ? 0.15 * Math.sin(t * 0.9) : 0), y, STAR_Z);
    lark.sp.scale.set(flap ? 0.7 : 0.28, flap ? 0.35 * (0.35 + 0.65 * Math.abs(Math.sin(now * 16))) : 0.22, 1); /* 0.5 では遠い空で点になった */ // とどまる間は速い羽ばたき、落ちるときは細く
  }
  // 夜のコウモリ（2026-12-07 自動改善）：鳥は昼だけなので、夜の空は星と雲しか動かなかった。夜の町と草原の空を、ときどきコウモリが2匹、
  // ひらひらと不規則に上下しながら、速い羽ばたきで横切る（夜の野外でよく見る生きもの）。黒い影だと夜空にとけるので、町の灯りを受けた暗い茶色
  let bats = null, batsRoot = null; const BAT_T = 34, BAT_RUN = 9, BAT_COLOR = 0x050308, BAT_W = 1.6; // 空は遠い（星と同じ奥）ので、鳥より大きくしないと点にしか見えない
  const batTex = texOf(canvas(64, 32, (g) => { // コウモリ：まん中に小さな体と耳、左右にぎざぎざのすその翼（色はスプライトの color）
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(32, 12);
    g.quadraticCurveTo(18, 4, 2, 8); g.lineTo(8, 14); g.lineTo(12, 12); g.lineTo(16, 17); g.lineTo(21, 14); g.lineTo(26, 20); g.lineTo(32, 18);
    g.lineTo(38, 20); g.lineTo(43, 14); g.lineTo(48, 17); g.lineTo(52, 12); g.lineTo(56, 14); g.lineTo(62, 8); g.quadraticCurveTo(46, 4, 32, 12); g.fill();
    g.beginPath(); g.ellipse(32, 15, 3.5, 5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(29.5, 11); g.lineTo(30, 7); g.lineTo(31.5, 10); g.lineTo(32.5, 10); g.lineTo(34, 7); g.lineTo(34.5, 11); g.fill();
  }));
  function updateBats(/** @type {number} */ now, show = true) {
    if (batsRoot !== root) {
      batsRoot = root; bats = null;
      if (root && map && !interior && !DAY && (/^meadow-/.test(map.id || '') || /^norn-/.test(map.id || ''))) { /* 王道も（779-635：昼の鳥と同じく、奥の町の絵の上の空を、木より高く飛ぶ） */
        const g = new THREE.Group(), list = [];
        for (let i = 0; i < 2; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: batTex, color: BAT_COLOR, depthWrite: false, transparent: true, fog: false, opacity: 0 })); sp.scale.set(BAT_W, BAT_W / 2, 1); g.add(sp); list.push({ sp, ph: i * 2.3, lag: i * 0.9 }); }
        const sky = skyBoard && skyBoard.root === root && !/^norn-kingsroad/.test(map.id || '') /* 王道の夜空の板は、奥の町の絵のうしろ */ ? skyBoard : null; // 町は奥に夜空の絵の板があり、星の奥（STAR_Z）を飛ぶと板のうしろにかくれた。町では板にのせて、板の見える空の帯（高さの 45〜58%）を飛ぶ
        (sky ? sky.hinge : root).add(g); bats = sky ? { g, list, x0: -sky.w / 2 - 1, W: sky.w + 2, y0: sky.h * 0.47, z: 0.05 } : { g, list, x0: -2, W: map.width + 4, y0: STAR_Y0 + 0.4 + (/^norn-kingsroad/.test(map.id || '') ? 3.4 /* 鳥より上下に大きくゆれるので、少し低め。4.4 では画面の上のはしに出た */ : 0), z: STAR_Z };
      }
    }
    if (!bats) return;
    bats.g.visible = show;
    for (const b of bats.list) { // 34 秒に一度、9 秒で横切る。行きと帰りで向きを変える。上下はふたつの速さのゆれを重ねて、ひらひらと
      const tt = now - b.lag, t = ((tt % BAT_T) + BAT_T) % BAT_T, k = t / BAT_RUN, pass = Math.floor(tt / BAT_T), dir = pass % 2 ? -1 : 1;
      const on = k < 1 ? Math.min(1, k * 8, (1 - k) * 8) : 0, x = bats.x0 + (dir > 0 ? k : 1 - k) * bats.W;
      const y = bats.y0 + ((pass * 3) % 4) * 0.25 + Math.sin(now * 2.7 + b.ph) * 0.5 + Math.sin(now * 6.1 + b.ph * 2) * 0.18;
      b.sp.position.set(x, y, bats.z); b.sp.scale.y = BAT_W / 2 * (0.3 + 0.7 * Math.abs(Math.sin(now * 13 + b.ph))); // 鳥より速い羽ばたき
      b.sp.material.opacity = 0.95 * on; b.sp.visible = on > 0; /* 見えない間（34 秒のうち 25 秒）は描かない（779-630） */
    }
  }
  // 町の鳩（2026-12-07 自動改善）：町（ノルン）の、ひらけた石だたみに鳩が6羽いて、地面をつつきながらちょこちょこ向きを変える。
  // 主人公たちが近づくと、いっせいに羽ばたいて空へ逃げ、しばらくして人がはなれると、また降りてくる（町の広場でよくある、さわれる生きもの）
  // 小さな動物（コードで描いた鳩・猫・ウサギだけ。キャラの絵には使わない）の左向きの絵。スプライトは横の大きさを負にしても向きが変わらず、うしろ向きに走って見えた（2026-12-08）。たての1列ずつ、左右の順を入れかえて写す
  const leftTex = new Map(); const facing = (/** @type {any} */ t, /** @type {number} */ dir) => {
    if (dir > 0) return t;
    let l = leftTex.get(t); if (!l) { const im = t.image; l = texOf(canvas(im.width, im.height, (g, w, h) => { for (let x = 0; x < w; x++) g.drawImage(im, x, 0, 1, h, w - 1 - x, 0, 1, h); })); leftTex.set(t, l); }
    return l;
  };
  const FROG_NEAR_K = 0.06; // 水べのかえる・草原のウサギの大きさの上限（カメラからの距離 × これ）
  const LIZARD_NEAR_K = 0.06; // 壁のトカゲの大きさの上限（カメラからの距離 × これ）
  const BEE_NEAR_K = 0.09; // みつばちの大きさ：カメラからの距離 × これ を上限の倍率に（遠い所の 0.44 はそのまま）
  let pigeons = null, pigeonsRoot = null;
  const furPart = (/** @type {any} */ g, /** @type {number[]} */ [cx, cy, rx, ry, rot], /** @type {string} */ top, /** @type {string} */ low, /** @type {string[]} */ cols, /** @type {number} */ n, lie = 2.9) => {
    let sd = 31 + n; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
    const q = g.createLinearGradient(0, cy - ry, 0, cy + ry); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; g.lineWidth = 0.28; const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < n; i++) { // 毛は頭からしっぽのほうへ流れる。下のほうは暗い色
      const t = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), u = Math.cos(t) * r * rx, v = Math.sin(t) * r * ry, x = cx + u * c - v * s, y = cy + u * s + v * c, d = lie + (rnd() - 0.5) * 0.7, l = 0.8 + rnd() * 0.9;
      g.strokeStyle = cols[Math.min(cols.length - 1, Math.floor((v / ry * 0.35 + 0.5 + (rnd() - 0.5) * 0.6) * cols.length)) | 0] || cols[0]; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(d) * l, y + Math.sin(d) * l); g.stroke();
    }
    g.globalAlpha = 1;
  };
  // 鳩の絵（2026-12-08 描き直し）：頭・首・胸・羽・尾に分け、羽根をかさねて描く。灰色の羽に黒い帯2本、首は緑と紫に光る。右向き
  const PG = ['#8e909a', '#787a86', '#62646e', '#4c4e58'];
  const pigeonTail = (/** @type {any} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, l = 8) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, 0, -l, 0); q.addColorStop(0, '#80828e'); q.addColorStop(0.65, '#70727e'); q.addColorStop(0.8, '#34363e'); q.addColorStop(1, '#4a4c56'); g.fillStyle = q; g.beginPath(); g.moveTo(1, -1.7); g.lineTo(-l + 0.4, -1.5); g.quadraticCurveTo(-l - 0.5, 0, -l + 0.6, 1.5); g.lineTo(1, 2.2); g.fill(); g.strokeStyle = 'rgba(40,42,50,.5)'; g.lineWidth = 0.25; for (const v of [-0.5, 0.5]) { g.beginPath(); g.moveTo(0, v); g.lineTo(-l + 0.2, v); g.stroke(); } g.restore(); };
  const pigeonWing = (/** @type {any} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, k = 1) => { // たたんだ羽：肩が丸く、先は尾のほうへとがる
    g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); const q = g.createLinearGradient(0, -4, 0, 4); q.addColorStop(0, '#888a94'); q.addColorStop(1, '#565862'); g.fillStyle = q;
    g.beginPath(); g.moveTo(6, -0.5); g.bezierCurveTo(5.5, -4.4, -1, -4.2, -11, 0.6); g.bezierCurveTo(-4, 3.6, 5.5, 4.8, 6, -0.5); g.fill(); g.save(); g.clip();
    g.lineWidth = 0.28; for (let c = 0; c < 7; c++) for (let r = 0; r < 6; r++) { g.strokeStyle = (c + r) % 2 ? 'rgba(58,60,70,.7)' : 'rgba(176,178,186,.5)'; g.beginPath(); g.arc(4.6 - c * 1.6, -3 + r * 1.3 + (c % 2) * 0.6, 0.95, Math.PI * 0.55, Math.PI * 1.45); g.stroke(); } // うろこのようにかさなる羽根
    g.strokeStyle = '#24262e'; g.lineWidth = 1; g.beginPath(); g.moveTo(-1.2, -4); g.quadraticCurveTo(-2.4, 0, -0.6, 4.4); g.moveTo(-4.2, -4); g.quadraticCurveTo(-5.2, 0, -3.8, 4.4); g.stroke(); // 黒い帯2本
    g.fillStyle = '#2c2e36'; g.beginPath(); g.moveTo(-7, -2); g.lineTo(-12, 0.6); g.lineTo(-7, 3); g.fill(); g.restore(); g.restore();
  };
  const pigeonNeck = (/** @type {any} */ g, /** @type {number[]} */ o) => { furPart(g, o, '#4c7466', '#645270', ['#6ca088', '#4a7c68', '#6e547c', '#846c90'], 70, 1.9); };
  const pigeonHead = (/** @type {any} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, nap = false) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#4e4648'; g.beginPath(); g.moveTo(2.3, -0.5); g.quadraticCurveTo(4.6, -0.3, 5.4, 1.1); g.quadraticCurveTo(3.8, 1.3, 2.2, 1); g.fill(); // くちばし
    furPart(g, [0, 0, 2.9, 2.6, 0.1], '#62646e', '#464852', ['#747680', '#5a5c66', '#44464e'], 50, 3); g.fillStyle = '#e4dcd4'; g.beginPath(); g.ellipse(2.8, -0.4, 0.75, 0.5, 0.4, 0, Math.PI * 2); g.fill(); // 鼻の白いこぶ
    if (nap) { g.strokeStyle = '#22242a'; g.lineWidth = 0.5; g.beginPath(); g.arc(1, -0.7, 0.8, 0.2, Math.PI - 0.2); g.stroke(); }
    else { g.fillStyle = '#d08648'; g.beginPath(); g.arc(1, -0.5, 0.8, 0, Math.PI * 2); g.fill(); g.fillStyle = '#16181c'; g.beginPath(); g.arc(1.05, -0.5, 0.48, 0, Math.PI * 2); g.fill(); }
    g.restore();
  };
  const pigeonStand = (/** @type {boolean} */ peck) => texOf(canvas(160, 120, (g) => { g.scale(5, 5); // 立つ・地面をつつく（体はそのまま、首だけ下げる）
    g.strokeStyle = '#b86e62'; g.lineWidth = 0.6; g.lineCap = 'round'; for (const [x, y] of [[17.6, 22.6], [14, 23.2]]) { g.beginPath(); g.moveTo(x, 18.5); g.lineTo(x + 0.2, y); g.lineTo(x + 1.6, y + 0.3); g.moveTo(x + 0.2, y); g.lineTo(x - 0.7, y + 0.2); g.stroke(); }
    pigeonTail(g, 7.5, peck ? 14.6 : 17, peck ? 0.1 : -0.3, 6.5);
    furPart(g, [15, 15.4, 8.8, 5.2, peck ? 0.05 : -0.28], PG[0], PG[3], PG, 130);
    if (peck) { pigeonNeck(g, [23.6, 17, 2.6, 3.4, -0.7]); furPart(g, [20.6, 16.4, 4, 4, 0], '#a08c98', '#b8b2b0', ['#b09ea8', '#c4bebc', '#a09a9c'], 70); pigeonHead(g, 25.4, 19.6, 0.75); }
    else { pigeonNeck(g, [22, 10.4, 2.7, 4.6, 0.25]); furPart(g, [20.6, 14.6, 4, 4.6, 0.2], '#a08c98', '#b8b2b0', ['#b09ea8', '#c4bebc', '#a09a9c'], 80, 1.9); pigeonHead(g, 23.6, 6.2, 0); }
    pigeonWing(g, 14.6, peck ? 14.4 : 14.6, peck ? 0.1 : -0.25, 0.95);
  }));
  const pigeonTex = pigeonStand(false), pigeonPeckTex = pigeonStand(true);
  const pigeonNapTex = texOf(canvas(160, 130, (g) => { g.scale(5, 5); // 眠る鳩：羽をふくらませて丸くなり、首をちぢめて、くちばしを胸の羽にうずめる
    g.fillStyle = 'rgba(20,14,18,.7)'; g.beginPath(); g.ellipse(15.5, 23.5, 12.5, 2.2, 0, 0, Math.PI * 2); g.fill(); // 地面の影
    pigeonTail(g, 7, 18, -0.35, 6.5); furPart(g, [16, 15.6, 10.6, 8, -0.08], PG[0], PG[3], PG, 190);
    pigeonNeck(g, [21, 11.6, 4.8, 3.6, 0.3]); pigeonHead(g, 22, 8.8, 0.75, true); furPart(g, [21.6, 17, 5.2, 5.8, 0], '#b09ea6', '#c0bab8', ['#c0b0b4', '#d0cac6', '#b0aaaa'], 120, 1.9); pigeonWing(g, 14.6, 16.4, -0.12, 1.12);
  }));
  const pigeonFlyTex = [0, 1, 2].map((f) => texOf(canvas(144, 128, (g) => { g.scale(4, 4); // 飛ぶ鳩：0 羽を上げる　1 ひろげる　2 ふりおろす
    const wing = (/** @type {number} */ x, /** @type {boolean} */ far) => { // ひろげた羽：つけ根は明るく、黒い帯があり、先は1枚ずつ分かれて暗い
      const a = [-1.75, -2.75, 2.1][f] + (far ? [0.6, 0.75, -0.6][f] : 0), L = f === 1 ? 14 : 15, up = f === 2 ? -1 : 1; g.save(); g.translate(x, 17); g.rotate(a); const q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, far ? '#80828c' : '#b0b2ba'); q.addColorStop(0.6, far ? '#70727c' : '#9698a2'); q.addColorStop(1, '#4a4c56'); g.fillStyle = q;
      for (let i = 0; i < 6; i++) { g.save(); g.rotate(-up * i * 0.13); g.beginPath(); g.ellipse(L * 0.5 - i * 0.55, 0, L * 0.5 - i * 0.55, 1.5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(60,62,72,.45)'; g.lineWidth = 0.22; g.beginPath(); g.moveTo(2, up); g.lineTo(L - i * 1.1 - 1, up * 0.6); g.stroke(); g.restore(); }
      g.beginPath(); g.ellipse(3.2, -up * 1.2, 4.4, 2.8, 0, 0, Math.PI * 2); g.fill(); g.restore();
    };
    wing(20.5, true); pigeonTail(g, 10.5, 18.6, -0.08, 7.5); furPart(g, [17, 18.4, 8.6, 4, -0.1], PG[0], PG[3], PG, 110); pigeonNeck(g, [25, 16.2, 3.4, 2.5, -0.5]); furPart(g, [22.2, 18.2, 4, 3.2, -0.2], '#a08c98', '#b8b2b0', ['#b09ea8', '#c4bebc', '#a09a9c'], 60); pigeonHead(g, 27.6, 14.2, 0.1); wing(18.5, false);
  })));
  const featherTex = texOf(canvas(24, 40, (g) => { g.fillStyle = '#d8d4d0'; g.beginPath(); g.moveTo(12, 2); g.quadraticCurveTo(24, 16, 13, 34); g.quadraticCurveTo(0, 18, 12, 2); g.fill(); g.strokeStyle = '#8a8c94'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(12, 5); g.quadraticCurveTo(14, 22, 11, 39); g.stroke(); }));
  const PIGEON_LAND = 1.8; // 舞いおりる秒
  const FEATHER_N = 3, FEATHER_T = 4.5; // 飛びたったあとに落ちる羽根の数と、消えるまでの秒
  const PIGEON_N = 6, PIGEON_SCARE = 1.8, PIGEON_WAKE = 4.2, PIGEON_BACK = 5, PIGEON_DAY = 0xfffaf6, PIGEON_NIGHT = 0xc8b4a4, CRITTER_UP = 0.04; // 夜の鳩の色（明かりを受けないスプライトなので暗く。青くすると石だたみの上で青い点に見えるので、街灯に合わせて茶色がかった灰色）。CRITTER_UP：小さな動物を地面からほんの少し上げる高さ（0.12 では宙にうき、0 に近いと地面の明かりが足にかぶる。見比べて決めた）
  const PIGEON_COURT_T = 22, PIGEON_COURT_D = 7; // 鳩の求愛：くり返す間かく・続く秒
  function updatePigeons(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (pigeonsRoot !== root) {
      pigeonsRoot = root; pigeons = null;
      if (root && map && !interior && /^norn-/.test(map.id || '') && !/^norn-kingsroad/.test(map.id || '') && map.collision) { // 昼も夜も（いまの遊びは夜だけなので）。夜は身をよせあって眠る。人が近づくと顔を上げ、もっと近づくと飛びたつ
        let sd = [...map.id].reduce((a, c) => (a * 53 + c.charCodeAt(0)) >>> 0, 17); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const open = (/** @type {number} */ x, /** @type {number} */ y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = map.collision[y + j]?.[x + i]; if (c === undefined || map.legend?.[c] !== 'floor') return false; } return true; };
        let cx = -1, cy = -1, quiet = (/** @type {number} */ _x, /** @type {number} */ _y) => true;
        if (!DAY) { // 夜の寝床：うしろが壁で、扉・出入口・立っている人・歩く人の道からはなれた所。無ければ、ひらけた所（これも人の道からはなす）
          const fl = (/** @type {number} */ x, /** @type {number} */ y) => map.legend?.[map.collision[y]?.[x]] === 'floor', P = [];
          /** @type {{x:number,y:number,r:number}[]} */ const keep = [...(map.npcs || []).map((/** @type {any} */ q) => ({ x: q.x, y: q.y, r: 2.5 }))];
          map.collision.forEach((/** @type {string} */ row, /** @type {number} */ y) => [...row].forEach((c, x) => { if (map.legend?.[c] === 'door') keep.push({ x, y, r: 3 }); }));
          for (const w of map.walkers || []) for (let i = 1; i < (w.path || []).length; i++) { const [a, b] = [w.path[i - 1], w.path[i]].map((q) => Array.isArray(q) ? q : [q.x, q.y]), L = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1; for (let k = 0; k <= L; k++) keep.push({ x: a[0] + (b[0] - a[0]) * k / L, y: a[1] + (b[1] - a[1]) * k / L, r: 2 }); }
          quiet = (x, y) => keep.every((q) => Math.hypot(q.x - x, q.y - y) > q.r);
          for (let y = 2; y < map.height - 2; y++) for (let x = 3; x < map.width - 3; x++) if ([-2, -1, 0, 1, 2].every((d) => [0, 1, 2, 3].every((e) => fl(x + d, y + e)) /* 屋台などの裏に隠れない */ && !fl(x + d, y - 1)) && quiet(x, y)) P.push([x, y]);
          if (P.length) [cx, cy] = P[Math.floor(rnd() * P.length)];
        }
        for (let n = 0; n < 200 && cx < 0; n++) { const x = 2 + Math.floor(rnd() * (map.width - 4)), y = 2 + Math.floor(rnd() * (map.height - 4)); if (open(x, y) && quiet(x, y)) { cx = x; cy = y; } }
        if (cx >= 0) {
          const g = new THREE.Group(), list = [];
          for (let i = 0; i < PIGEON_N; i++) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pigeonTex, color: new THREE.Color(DAY ? PIGEON_DAY : PIGEON_NIGHT).multiplyScalar(DAY ? 1.2 : 1), depthWrite: false, transparent: true, alphaTest: 0.1 }));
            sp.center.set(0.5, 0); g.add(sp);
            const jx = rnd() - 0.5, jy = rnd() - 0.5; // 昼は重ならないようにちらばる。夜は横にならんで、肩をよせあう
            const x = cx + 0.5 + (DAY ? [-1.25, -0.75, -0.1, 0.3, 0.85, 1.3][i] + jx * 0.3 : [-1, -0.64, -0.1, 0.24, 0.6, 1.15][i] + jx * 0.1), y = cy + 0.5 + (DAY ? [0.3, -0.75, 0.7, -0.3, 0.45, -0.8][i] + jy * 0.3 : [0, 0.22, -0.12, 0.2, -0.1, 0.12][i] + jy * 0.1);
            list.push({ sp, x, y, h: heightOf(map, Math.floor(x), Math.floor(y)) * HU, ph: rnd() * 6.28, face: rnd() < 0.5 ? 1 : -1, flip: now + rnd() * 3, vx: 0, vy: 0, t1: 0, ox: 0, oh: 0 });
          }
          const fe = Array.from({ length: FEATHER_N }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: featherTex, color: DAY ? PIGEON_DAY : PIGEON_NIGHT, depthWrite: false, transparent: true, alphaTest: 0.05 })); sp.scale.set(0.15, 0.25, 1); sp.visible = false; g.add(sp); return { sp, x: cx + 0.5 + (i - 1) * 0.7 + (rnd() - 0.5) * 0.4, y: cy + 0.7 + rnd() * 0.4, top: 0.9 + rnd() * 0.5, ph: rnd() * 6.28 }; });
          root.add(g); pigeons = { g, list, fe, cx: cx + 0.5, cy: cy + 0.5, t0: -99, away: false };
        }
      }
    }
    if (!pigeons) return;
    const P = pigeons; P.g.visible = show;
    P.g.scale.y = critterUp(P.cy);
    let near = 99; for (const q of Object.values(place)) near = Math.min(near, Math.hypot(q.x + 0.5 - P.cx, q.y + 0.5 - P.cy));
    if (!P.away && near < PIGEON_SCARE) { // 飛びたつ：近づいた人と左右の反対へ、少しずつばらばらに
      const P_back = now - P.t0; P.away = true; P.t0 = now; let ax = 0; for (const q of Object.values(place)) { const d = Math.hypot(q.x + 0.5 - P.cx, q.y + 0.5 - P.cy); if (d < PIGEON_SCARE + 1) ax += P.cx - (q.x + 0.5); }
      const side = ax < 0 ? -1 : 1; for (const b of P.list) { const air = P_back - b.t1 < PIGEON_LAND; b.ox = air ? b.sp.position.x - b.x : 0; b.oh = air ? b.sp.position.y - b.h - 0.3 : 0; /* 舞いおりる途中なら、いまいる空中から */ b.vx = side * (1.6 + Math.random() * 1.4); b.vy = 0.2 + Math.random() * 0.5; /* 奥へ逃げると家の絵のうしろに隠れるので、家の前を横へ飛ぶ */ b.sp.center.set(0.5, 0.5); b.t1 = Math.random() * 0.25; }
    }
    if (P.away && now - P.t0 > 12 && near > PIGEON_BACK) { P.away = false; P.t0 = now; P.list.forEach((b, i) => { b.t1 = i * 0.22 + Math.random() * 0.15; }); } // 人がはなれたら、1羽ずつ空からもどる
    P.fe.forEach((q, i) => { // 羽根：飛びたった所に、ゆらゆら落ちて、地面で少し休んで消える
      const t = now - P.t0 - 0.25 - i * 0.2; q.sp.visible = P.away && t > 0 && t < FEATHER_T; if (!q.sp.visible) return;
      const k = Math.min(1, t / 2.8), w = 1 - k * k; q.sp.position.set(q.x + Math.sin(t * 2.6 + q.ph) * 0.22 * w, P.list[0].h + 0.1 + q.top * (1 - k), q.y); q.sp.material.rotation = 1.2 + q.ph * 0.1 + Math.cos(t * 2.6 + q.ph) * 0.7 * w; q.sp.material.opacity = Math.min(1, t * 5, (FEATHER_T - t) / 0.8);
    });
    for (const b of P.list) {
      if (P.away) { // 羽ばたいて、上へ・遠くへ。2.5 秒ほどで見えなくなる
        const t = Math.max(0, now - P.t0 - b.t1), f = Math.max(0, Math.min(1, (2.5 - t) / 0.7));
        b.sp.position.set(b.x + b.ox + b.vx * t, b.h + 0.3 + b.oh + t * 1.6 + t * t * 0.4, b.y + b.vy * t * 0.6); b.sp.material.map = facing(pigeonFlyTex[[0, 1, 2, 1][Math.floor(now * 22 + b.ph * 3) & 3]], b.vx < 0 ? -1 : 1); b.sp.scale.set(0.76, 0.68, 1); b.sp.material.opacity = f; b.sp.material.rotation = 0;
      } else if (now - P.t0 - b.t1 < PIGEON_LAND) { // もどる：逃げたほうの空から、羽ばたきながら弧をえがいて舞いおり、地面の近くでゆっくりになる
        const k = Math.max(0, (now - P.t0 - b.t1) / PIGEON_LAND), q = (1 - k) * (1 - k), dir = b.vx < 0 ? -1 : 1; b.face = -dir;
        b.sp.center.set(0.5, 0.35); b.sp.material.map = facing(pigeonFlyTex[[0, 1, 2, 1][Math.floor(now * (14 + 8 * k) + b.ph * 3) & 3]], -dir); b.sp.scale.set(0.76, 0.68, 1); b.sp.material.rotation = -dir * 0.35 * k * (1 - k) * 4 * 0.5;
        b.sp.position.set(b.x + dir * 4 * q, b.h + 0.12 + 3.6 * q, b.y + 0.4 * q); b.sp.material.opacity = Math.min(1, k * 4);
      } else if (!DAY) { // 夜：丸くなって眠り、ゆっくり息をする。人が近づくと1羽ずつ顔を上げる。たまに1羽だけ目をさます。舞いおりてすぐは、しばらく起きている
        const up = now - P.t0 < PIGEON_LAND + 3 + b.ph || near < PIGEON_WAKE - b.ph * 0.2 || Math.sin(now * 0.23 + b.ph) > 0.985, tex = facing(up ? pigeonTex : pigeonNapTex, b.face);
        if (b.sp.material.map !== tex) b.sp.material.map = tex;
        const br = 0.5 + 0.5 * Math.sin(now * 1.7 + b.ph);
        b.sp.center.set(0.5, 0); b.sp.position.set(b.x, b.h + CRITTER_UP - 0.02, b.y); b.sp.scale.set(up ? 0.5 : 0.5 + 0.01 * br, up ? 0.4 : 0.4 + 0.025 * br, 1); b.sp.material.rotation = 0; b.sp.material.opacity = 1;
      } else if (P.list.length > 1 && (b === P.list[0] || b === P.list[1]) && !quietMotion() && (now + 5) % PIGEON_COURT_T < PIGEON_COURT_D) { // 鳩の求愛（779-718）：22 秒に1回、1羽が胸をふくらませ、首を上下にふり、その場でくるっと回りながら、となりの1羽を追いかける。追われた1羽は、そっぽを向いて少しずつ歩いてはなれる
        const ct = (now + 5) % PIGEON_COURT_T, A = P.list[0], B = P.list[1], amt = Math.min(1, ct / 1.5, (PIGEON_COURT_D - ct) / 1.2), side = B.x >= A.x ? 1 : -1;
        if (b === B) { b.face = side; b.sp.center.set(0.5, 0); b.sp.position.set(b.x + side * 0.45 * amt + Math.sin(ct * 0.9) * 0.05, b.h + CRITTER_UP + Math.abs(Math.sin(ct * 6)) * 0.015 * amt, b.y); b.sp.material.map = facing(pigeonTex, b.face); b.sp.scale.set(0.5, 0.375, 1); b.sp.material.rotation = 0; b.sp.material.opacity = 1; }
        else { const spin = ct % 2.2 > 1.7, near2 = B.x + side * 0.45 * amt - side * 0.42; // 回るとき（0.5 秒）は向きを2回かえる
          b.face = spin ? (Math.floor(ct * 8) % 2 ? -side : side) : side; const puff = 1 + 0.18 * amt, bob = Math.abs(Math.sin(ct * 7)) * 0.05 * amt;
          b.sp.center.set(0.5, 0); b.sp.position.set(b.x + (near2 - b.x) * amt * 0.85, b.h + CRITTER_UP + bob, b.y + (B.y - b.y) * amt * 0.7); b.sp.material.map = facing(pigeonTex, b.face); b.sp.scale.set(0.5 * puff, 0.375 * puff * 1.06, 1); b.sp.material.rotation = -0.12 * amt * Math.sin(ct * 7) * b.face; b.sp.material.opacity = 1; }
      } else { // 地面：ときどき向きを変え、ちょこちょこつつく
        if (now > b.flip) { b.face = -b.face; b.flip = now + 1.5 + Math.random() * 4; }
        const peck = Math.max(0, Math.sin(now * 3.2 + b.ph)) ** 6;
        b.sp.center.set(0.5, 0); b.sp.position.set(b.x + Math.sin(now * 0.4 + b.ph) * 0.12, b.h + CRITTER_UP, b.y); b.sp.material.map = facing(peck > 0.25 ? pigeonPeckTex : pigeonTex, b.face); b.sp.scale.set(0.5, 0.375, 1); b.sp.material.rotation = -0.08 * peck * b.face; b.sp.material.opacity = 1;
      }
    }
  }
  // 町の猫（2026-12-07 自動改善）：ノルンの町の、壁や物の前の地面に、黒っぽい猫が1匹すわっている。しっぽをゆっくりふり、夜は目が小さく光る。
  // 人が 1.5 マスまで近づくと、その人と反対のほうへ走って逃げ（1.4 秒で見えなくなる）、15 秒たって人が 5 マス以上はなれていれば、もとの所へもどる（町の広場の、さわれる生き物）
  let cat = null, catRoot = null;
  const CATF = ['#6c6876', '#53505c', '#403e48', '#2e2c35'];
  const catArt = (/** @type {number} */ f) => texOf(canvas(160, 160, (g) => { g.scale(2, 2); // 正面を向いてすわった黒猫：胸・口もと・足先は白。f＝0：すわる　1・2：前足をなめて顔を洗う（頭がかたむき、目をとじる）
    const C = '#3c3a44', W = '#d8d0c8', el = (/** @type {string} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); g.fill(); };
    const fur = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry, r = 0, n = 60, w = false, lie = 1.57) => { g.save(); g.scale(2, 2); furPart(g, [x / 2, y / 2, rx / 2, ry / 2, r], w ? '#ded6cc' : '#4c4954', w ? '#b8aea4' : '#2e2c35', w ? ['#f0eae2', '#cfc6bc', '#aca298'] : CATF, n, lie); g.restore(); }; // 毛並み（2026-12-08 描き直し）
    el('rgba(20,14,18,.5)', 40, 76, 25, 4); // 地面の影
    fur(40, 59, 19, 18, 0, 170); fur(27, 66, 8, 10.5, 0.2, 60); fur(53, 66, 8, 10.5, -0.2, 60); // 体と、後ろ足のもも
    fur(40, 53, 7.5, 11.5, 0, 70, true); // 白い胸
    fur(34, 68, 4.5, 10, 0, 34); el(W, 34, 76.5, 4.8, 3); // 左の前足
    if (!f) { fur(46, 68, 4.5, 10, 0, 34); el(W, 46, 76.5, 4.8, 3); }
    g.save(); g.translate(40, 31); if (f) g.rotate(f === 1 ? 0.2 : 0.3);
    g.fillStyle = C; g.beginPath(); g.moveTo(-16, -6); g.lineTo(-15, -26); g.lineTo(-3, -14); g.fill(); g.beginPath(); g.moveTo(16, -6); g.lineTo(15, -26); g.lineTo(3, -14); g.fill(); // 耳
    g.fillStyle = '#8a7078'; g.beginPath(); g.moveTo(-13, -11); g.lineTo(-12.5, -21); g.lineTo(-6, -14); g.fill(); g.beginPath(); g.moveTo(13, -11); g.lineTo(12.5, -21); g.lineTo(6, -14); g.fill();
    fur(0, 0, 16.5, 14, 0, 130, false, -1.57); for (const x of [-3, 3]) fur(x, 7.5, 4.4, 3.8, 0, 12, true); el('#b07878', 0, 4, 2, 1.4); // 顔・口もと・鼻
    if (f) { g.strokeStyle = '#c8c0b8'; g.lineWidth = 2; for (const x of [-8, 8]) { g.beginPath(); g.arc(x, -2, 3.6, 0.2, Math.PI - 0.2); g.stroke(); } }
    else for (const x of [-8, 8]) { el('#c8d070', x, -1, 4, 4); el('#1c1a20', x, -1, 1.4, 3.4); }
    g.restore();
    if (f) { const y = f === 1 ? 41 : 33; g.strokeStyle = C; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, 60); g.quadraticCurveTo(62, 52, 52, y + 3); g.stroke(); el(W, 51, y, 5, 4.5); } // 上げた前足
  }));
  /* 美術室の生きもの（2026-12-10 ART-CRITTERS 21点。assets/critters）：読めたら、コードの仮の絵と同じ置き場（足もと・しっぽの根もと）に重ねて描きかえる。読めなければ仮の絵のまま */
  const critterArt = (/** @type {any} */ t, /** @type {string} */ f, /** @type {number[]} */ [x, y, w, h]) => { const im = new Image(); im.onload = () => { const c = t.image, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(im, x, y, w, h); t.needsUpdate = true; }; im.src = 'assets/critters/' + f + '.png'; return t; };
  const catTex = critterArt(catArt(0), 'cat_sit', [-1.6, 0, 163.2, 163.2]), catWashTex = [critterArt(catArt(1), 'cat_wash1', [-1.6, 0, 163.2, 163.2]), critterArt(catArt(2), 'cat_wash2', [-1.6, 0, 163.2, 163.2])]; // 足もと 32,60 を元の 80,153 に
  const catTailTex = critterArt(texOf(canvas(64, 96, (g) => { g.scale(4, 4); g.lineCap = 'round'; // しっぽ（根もとが下のまん中）：先が少し細い
    for (let i = 0; i <= 40; i++) { const u = i / 40, x = 8 + 12 * u * (1 - u) * 0.95 + u * u, y = 22 - 19 * u; g.fillStyle = u > 0.5 ? '#403e48' : '#36343d'; g.beginPath(); g.arc(x, y, 1.9 - 0.5 * u * u, 0, Math.PI * 2); g.fill(); if (i % 2) { g.strokeStyle = '#5c5966'; g.lineWidth = 0.28; g.beginPath(); g.moveTo(x - 1, y); g.lineTo(x - 0.7, y - 1.3); g.stroke(); } }
  })), 'cat_tail', [11.7, 9.3, 40.6, 81.2]);
  // 走る猫・歩く猫（右向き。2026-12-08 描き直し）。feet＝[手前の前足, 奥の前足, 手前の後ろ足, 奥の後ろ足] の足先
  const catSide = (/** @type {number[][]} */ feet, /** @type {boolean} */ run, /** @type {number} */ bend) => texOf(canvas(160, 96, (g) => { g.scale(4, 4); g.lineCap = g.lineJoin = 'round';
    const leg = (/** @type {number} */ i) => { const hind = i > 1, far = i & 1, [x, y] = feet[i], x0 = hind ? 12 : 25.5, kx = (x0 + x) / 2 + (hind ? 1.6 : -0.6), ky = 17.6; g.strokeStyle = far ? '#2a2830' : '#423f4a'; g.lineWidth = hind ? 3.6 : 2.8; g.beginPath(); g.moveTo(x0, 14); g.lineTo(kx, ky); g.stroke(); g.lineWidth = 1.9; g.beginPath(); g.moveTo(kx, ky); if (hind) g.lineTo(x - 1.2, y - 2.2); g.lineTo(x, y); g.stroke(); g.fillStyle = far ? '#b0a69c' : '#dcd4ca'; g.beginPath(); g.ellipse(x + 0.5, y, 1.5, 1, 0, 0, Math.PI * 2); g.fill(); };
    g.strokeStyle = '#3a3842'; g.lineWidth = 2.3; g.beginPath(); g.moveTo(9, 11); if (run) g.bezierCurveTo(5, 9, 4, 8, 1.6, 8.5 - bend); else g.bezierCurveTo(4, 10, 5, 4, 2.6, 2.6); g.stroke(); // しっぽ：走るときは水平、歩くときは立てる
    leg(1); leg(3); furPart(g, [18.5, 12.2 - bend * 0.5, 10, 4.2 + bend * 0.3, 0], '#4e4b57', '#2c2a33', CATF, 130); furPart(g, [12.2, 13, 4.4, 4.2, 0.2], '#4e4b57', '#302e37', CATF, 60); furPart(g, [25.6, 12.4, 3.8, 4, 0], '#4a4753', '#302e37', CATF, 50); leg(2); leg(0);
    furPart(g, [28.4, 13.2, 1.9, 2.4, 0.3], '#ded6cc', '#b8aea4', ['#f0eae2', '#c4bab0'], 18, 1.9); // 白い胸
    for (const [x, c] of [[32.6, '#2c2a33'], [29.6, '#403e48']]) { g.fillStyle = /** @type {string} */ (c); g.beginPath(); g.moveTo(+x - 2, 7.4); g.lineTo(+x - 0.7, 1.4); g.lineTo(+x + 2, 6.6); g.fill(); } g.fillStyle = '#8a7078'; g.beginPath(); g.moveTo(28.7, 5.2); g.lineTo(29, 2.9); g.lineTo(30.5, 4.8); g.fill(); // 耳
    furPart(g, [31.4, 8.4, 4.4, 4, 0.1], '#504d59', '#34323b', CATF, 70); g.fillStyle = '#dcd4ca'; g.beginPath(); g.ellipse(34.6, 10.3, 1.9, 1.5, 0.2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#b07878'; g.beginPath(); g.ellipse(36, 9.4, 0.6, 0.45, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c8d070'; g.beginPath(); g.ellipse(33.4, 7.8, 0.95, 0.95, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1c1a20'; g.beginPath(); g.ellipse(33.6, 7.8, 0.35, 0.8, 0, 0, Math.PI * 2); g.fill();
  }));
  const catRunTex = [[[[35, 18.5], [32, 19.5], [4, 18.5], [7, 19.5]], 0], [[[28, 22.6], [31, 22.2], [9, 20], [12, 20.6]], 0.6], [[[20, 21.4], [22.6, 20.8], [18, 22.4], [21, 22.6]], 1.6], [[[30, 18], [32, 18.6], [8, 22.6], [10.6, 22.6]], 0.6]].map(([f, b]) => catSide(/** @type {number[][]} */ (f), true, /** @type {number} */ (b))).map((t, i) => critterArt(t, 'cat_run' + (i + 1), [0, 0, 160, 96])); // のびる→前足でつく→ちぢむ→後ろ足でける（美術室の40×24は元と同じ並び・足 20,22）
  const catWalkTex = [0, 1, 2, 3, 4, 5].map((i) => catSide([0, 0.5, 0.75, 0.25].map((o, k) => { const u = (i / 6 + o) % 1, st = u < 0.5; return [(k > 1 ? 12 : 26) + (st ? 4.5 - 18 * u : 18 * u - 13.5), st ? 22.6 : 22.6 - Math.sin((u - 0.5) * 2 * Math.PI) * 1.8]; }), false, 0));
  const napCatTex = [0, 1].map((up) => texOf(canvas(192, 112, (g) => { g.scale(4, 4); g.lineCap = 'round'; // 丸くなった茶トラ（左に頭。2026-12-08 毛並みを描き直し）。up=1 は頭を上げて目を開けた絵
    const F = ['#d89a5c', '#bc7a3e', '#a0622c', '#844c20'], hy = up ? 11.5 : 17, stripe = (/** @type {number[]} */ [x, y, a, b, c, d], w = 1.5) => { g.strokeStyle = 'rgba(110,60,22,.75)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(a, b, c, d); g.stroke(); };
    furPart(g, [27, 18.2, 18, 8.8, 0], '#c88a4c', '#8e5424', F, 320, 0.3); for (const x of [19, 23.5, 28]) stripe([x, 10.6, x + 2.4, 14, x + 1, 18]);
    furPart(g, [36, 18.6, 9, 7.6, 0], '#cc8e50', '#94582a', F, 170, 0.5); stripe([33, 12.6, 37, 13.6, 38, 17.6]); stripe([38, 12.6, 41.6, 14, 42, 18]); stripe([31, 16, 34, 17, 34.6, 20.4], 1.2); // 後ろ足のもも
    for (let i = 0; i <= 50; i++) { const u = i / 50, x = 43 - 31 * u, y = 21.5 + 8 * u * (1 - u) * 1.3 + 2.6 * u; g.fillStyle = i % 10 < 3 || u > 0.92 ? '#86501f' : '#c08246'; g.beginPath(); g.arc(x, Math.min(25.4, y), 2.3 - 0.5 * u, 0, Math.PI * 2); g.fill(); } // 前に回した、しまのしっぽ
    for (const k of [-1, 1]) { g.fillStyle = '#a86a32'; g.beginPath(); g.moveTo(11 + k * 6.4, hy - 2); g.lineTo(11 + k * 6, hy - 9.8); g.lineTo(11 + k * 1.2, hy - 5.4); g.fill(); g.fillStyle = '#d09a84'; g.beginPath(); g.moveTo(11 + k * 5.2, hy - 4); g.lineTo(11 + k * 5.1, hy - 7.8); g.lineTo(11 + k * 2.6, hy - 5.4); g.fill(); } // 耳
    furPart(g, [11, hy, 7.2, 6.4, 0], '#cc8e50', '#a86a34', F, 130, -1.57); for (const k of [-1, 0, 1]) stripe([11 + k * 1.9, hy - 5.6, 11 + k * 1.7, hy - 4, 11 + k * 1.4, hy - 3], 0.8); for (const k of [-1, 1]) stripe([11 + k * 6.6, hy + 0.6, 11 + k * 5.4, hy + 0.8, 11 + k * 4.6, hy + 1.6], 0.7); // 頭と、ひたい・ほおのしま
    g.fillStyle = '#f0dcbc'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(11 + k * 1.5, hy + 3.2, 2.1, 1.7, 0, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#b86a5c'; g.beginPath(); g.ellipse(11, hy + 1.9, 0.9, 0.6, 0, 0, Math.PI * 2); g.fill(); // 口もとと鼻
    for (const x of [7.8, 14.2]) if (up) { g.fillStyle = '#c8c658'; g.beginPath(); g.ellipse(x, hy - 0.6, 1.5, 1.4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1c1408'; g.beginPath(); g.ellipse(x, hy - 0.6, 0.5, 1.2, 0, 0, Math.PI * 2); g.fill(); } else { g.strokeStyle = '#4a2a10'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, hy - 1, 1.6, 0.35, Math.PI - 0.35); g.stroke(); } // 開けた目・閉じた目
  }))).map((t, up) => critterArt(t, up ? 'inn_cat_awake' : 'inn_cat_sleep', [0, 0, 192, 112]));
  const napZTex = texOf(canvas(32, 32, (g) => { g.font = 'bold 24px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#4a2c14'; g.strokeText('z', 16, 15); g.fillStyle = '#fff4dc'; g.fillText('z', 16, 15); })); // 寝息の z（文字）。白だけでは宿のクリーム色の壁に溶けて見えなかったので、こげ茶のふちどり
  function updateNapCats(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, /** @type {number} */ dt, show = true) {
    if (napCats.length && napCats.some((q) => q.root !== root)) napCats = napCats.filter((q) => q.root === root);
    for (const c of napCats) {
      c.g.updateMatrixWorld(); const wp = c.g.localToWorld(napW.set(c.lx, 0, 0.6)); /* 近さは、台の前の床で測る */ root.worldToLocal(wp);
      let near = 99; for (const q of Object.values(place)) near = Math.min(near, Math.hypot(q.x + 0.5 - wp.x, q.y + 0.5 - wp.z));
      c.awake = Math.max(0, Math.min(1, c.awake + (near < (c.wake ?? NAP_WAKE) ? 1 : -0.35) * dt * 2)); // 近づくとすぐ起き、はなれるとゆっくり眠る
      const up = c.awake > 0.5; c.body.material.map = (c.tex ?? napCatTex)[up ? 1 : 0]; const cw = c.w ?? NAP_W;
      const br = up ? 0 : Math.sin(now * 1.7); // 寝息で体がふくらむ
      c.body.scale.set(cw * (1 + 0.015 * br), cw * 28 / 48 * (1 + 0.04 * br), 1); c.body.visible = show;
      c.zs.forEach((z, i) => { // z が頭の上から、ゆれながら斜めに上がって消える（3つを順に）
        const u = (now / 3.6 + i / 3) % 1; z.visible = show;
        z.position.set(c.lx - cw * 0.32 + u * 0.35 + Math.sin(now * 2 + i) * 0.03, c.ly + cw * 0.37 + u * 0.5, c.lz + 0.02);
        const sz = 0.26 + u * 0.12; z.scale.set(sz, sz, 1); z.material.opacity = (1 - c.awake) * 0.85 * Math.min(1, u / 0.15) * (1 - u);
      });
    }
  }
  const catEyeTex = texOf(canvas(32, 16, (g) => { for (const x of [10, 22]) { const gr = g.createRadialGradient(x, 8, 0, x, 8, 6); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 6, 2, 12, 12); } })); // 夜に光る2つの目
  // 城壁の見はりのランタン（779-644）：夜の東門で、城壁の上を見はりの人のランタンがゆっくり行き来する（人の形は見えず、
  // 胸壁のかげで小さな火だけがゆれて進み、はしで少し止まってまた引き返す）。動きをへらす設定でも、ゆっくりなので出す
  let watchLamp = null, watchLampRoot = null;
  function updateWatchLamp(/** @type {number} */ now, show = true) {
    if (watchLampRoot !== root) {
      watchLampRoot = root; watchLamp = null;
      const wall = root && map && !interior && !DAY && /^norn-east-street/.test(map.id || '') ? (map.stage?.layers || []).flatMap((l) => l.items || []).find((i) => i.asset === 'placeholder:town-wall' && i.y < 3) : null;
      if (wall) {
        const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        core.scale.set(0.3, 0.36, 1); halo.scale.set(1.4, 1.4, 1); /* 0.22 では遠くの星ほどで見落とした */ root.add(core, halo);
        watchLamp = { core, halo, x0: wall.x + 0.6, x1: wall.x + wall.w - 0.9, y: (wall.standH ?? 4) + 0.15, z: wall.y + wall.h - 1.2 /* 門の塔（手前）のうしろを通り、塔にかくれてまた出てくる */ };
      }
    }
    if (!watchLamp) return;
    const W = watchLamp, len = W.x1 - W.x0, walk = len / 0.45, T = 2 * (walk + 3), t = now % T; // 1秒に0.45マス。はしで3秒止まる
    const u = t < walk ? t / walk : t < walk + 3 ? 1 : t < 2 * walk + 3 ? 1 - (t - walk - 3) / walk : 0, moving = t < walk || (t > walk + 3 && t < 2 * walk + 3);
    const x = W.x0 + u * len, y = W.y + (moving ? Math.abs(Math.sin(now * 5.2)) * 0.05 : 0) + Math.sin(now * 2.3) * 0.02, f = 0.85 + 0.15 * Math.sin(now * 13) * Math.sin(now * 7.1); // 歩くと上下にゆれ、火はちらつく
    W.core.visible = W.halo.visible = show; if (!show) return;
    W.core.position.set(x, y, W.z); W.halo.position.set(x, y, W.z - 0.02); W.core.material.opacity = 0.95 * f; W.halo.material.opacity = 0.5 * f;
  }
  // 森のふちの光る目（779-642）：夜の村で、家の外の暗い森のふち（奥の地面）に、ときどき動物の目が2つ光り、まばたきして、すっと消える（森にいる何かが村をのぞいている気配）。
  // 主人公たちが近いときは出ない。動きをへらす設定でも、光るだけで動かないので出す
  let woodEyes = null, woodEyesRoot = null;
  function updateWoodEyes(/** @type {number} */ now, show = true) {
    if (woodEyesRoot !== root) {
      woodEyesRoot = root; woodEyes = null;
      if (root && map && !interior && !DAY && /^erde-village/.test(map.id || '')) {
        woodEyes = [/* 17.5 は井戸のうしろにかくれたので1組だけ */ [36, 2.2, 9] /* 野菜の箱と木のあいだの、暗い森の前（34.6・1.1 は箱のうしろ、32.6 は主人公の頭のうしろだった） */].map(([x, z, ph]) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: catEyeTex, color: 0xf0f878, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); sp.scale.set(0.52, 0.26, 1); sp.position.set(x, heightOf(map, Math.floor(x), Math.floor(z)) * HU + 1.0 /* 0.55 では垣根・花だんにかくれた */, z); sp.visible = false; root.add(sp); return { sp, x, z, ph, near: false }; });
      }
    }
    if (!woodEyes) return;
    for (const q of woodEyes) { // 19 秒に1回：1 秒で光り、5 秒見て（1回まばたき・少し横を向く）、1 秒で消える
      const t = (now + q.ph) % 19; if (t < 0.05) q.near = Math.hypot(q.x - leadAt.x, q.z - leadAt.z) < 4;
      const k = t < 1 ? t : t < 6 ? 1 : t < 7 ? 7 - t : 0, blink = t > 3.2 && t < 3.35 ? 0.1 : 1;
      q.sp.visible = show && k > 0 && !q.near; if (!q.sp.visible) continue;
      q.sp.material.opacity = k; q.sp.scale.set(0.52, 0.26 * blink, 1); /* 0.34 ではうすく小さく、見落とした */ q.sp.position.x = q.x + (t > 4.2 && t < 5.4 ? 0.05 : 0);
    }
  }
  const CAT_SCARE = 1.5, CAT_BACK = 5, CAT_BACK_T = 2.6 /* 歩いてもどる秒 */, CAT_NIGHT = 0xb4a8a0;
  function updateCat(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (catRoot !== root) {
      catRoot = root; cat = null;
      if (root && map && !interior && /^norn-/.test(map.id || '') && !/^norn-kingsroad/.test(map.id || '') && map.collision) {
        let sd = [...map.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 99); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const fl = (/** @type {number} */ x, /** @type {number} */ y) => { const c = map.collision[y]?.[x]; return c !== undefined && map.legend?.[c] === 'floor'; };
        const pg = pigeons; let cx = -1, cy = -1; // 上（奥）が壁や物で、左右と手前が地面の所。鳩の群れからははなす
        for (let n = 0; n < 400 && cx < 0; n++) { const x = 2 + Math.floor(rnd() * (map.width - 4)), y = 2 + Math.floor(rnd() * (map.height - 4)); if (fl(x, y) && !fl(x, y - 1) && fl(x - 1, y) && fl(x + 1, y) && fl(x, y + 1) && (!pg || Math.hypot(x + 0.5 - pg.cx, y + 0.5 - pg.cy) > 4)) { cx = x; cy = y; } }
        if (cx >= 0) {
          const mk = (/** @type {any} */ t) => new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: DAY ? 0xffffff : CAT_NIGHT, depthWrite: false, transparent: true, alphaTest: 0.1 }));
          const body = mk(catTex), tail = mk(catTailTex), run = mk(catRunTex[0]); body.center.set(0.5, 0); tail.center.set(0.5, 0); run.center.set(0.5, 0); run.visible = false;
          const eyes = new THREE.Sprite(new THREE.SpriteMaterial({ map: catEyeTex, color: 0x8c9a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
          const g = new THREE.Group(); g.add(tail, body, run, eyes); root.add(g);
          const x = cx + 0.5, y = cy + 0.25; cat = { g, body, tail, run, eyes, ox: 0, x, y, h: heightOf(map, cx, cy) * HU, t0: -99, away: false, dir: 1, ph: rnd() * 6.28 };
        }
      }
    }
    if (!cat) return;
    const C = cat; C.g.visible = show; C.g.scale.y = critterUp(C.y);
    let near = 99, qx = C.x; for (const q of Object.values(place)) { const d = Math.hypot(q.x + 0.5 - C.x, q.y + 0.5 - C.y); if (d < near) { near = d; qx = q.x + 0.5; } }
    if (!C.away && near < CAT_SCARE) { C.away = true; C.ox = now - C.t0 < CAT_BACK_T ? C.run.position.x - C.x : 0; /* もどる途中なら、いまいる所から */ C.t0 = now; C.dir = qx > C.x ? -1 : 1; }
    if (C.away && now - C.t0 > 15 && near > CAT_BACK) { C.away = false; C.t0 = now; }
    const W = 0.72, H = 0.72;
    if (C.away) { // 走って逃げる：はじめの 0.15 秒は身がまえて、あとは 4 マス/秒。1.4 秒で見えなくなる
      const t = now - C.t0, u = Math.max(0, t - 0.15), f = Math.max(0, 1 - Math.max(0, t - 0.9) / 0.5);
      C.body.visible = C.tail.visible = false; C.run.visible = f > 0; C.run.material.map = facing(catRunTex[Math.floor(now * 14) & 3], C.dir);
      C.run.position.set(C.x + C.ox + C.dir * u * 4, C.h + CRITTER_UP + Math.abs(Math.sin(now * 14 * Math.PI / 4)) * 0.06, C.y); C.run.scale.set(0.9, 0.54, 1); C.run.material.opacity = f; C.eyes.material.opacity = 0;
    } else if (now - C.t0 < CAT_BACK_T) { // もどる：逃げたほうから、とことこ歩いてきて、もとの所にすわる
      const k = (now - C.t0) / CAT_BACK_T;
      C.body.visible = C.tail.visible = false; C.run.visible = true; C.run.material.map = facing(catWalkTex[Math.floor(now * 15) % 6], -C.dir); C.eyes.material.opacity = 0;
      C.run.position.set(C.x + C.dir * 3 * (1 - k), C.h + CRITTER_UP, C.y); C.run.scale.set(0.9, 0.54, 1); C.run.material.opacity = Math.min(1, k * 5);
    } else { // すわって、しっぽをゆっくりふる。ときどき大きくふる
      const a = 1, big = Math.max(0, Math.sin(now * 0.35 + C.ph)) ** 8;
      const w = (now + C.ph * 3) % 15, wash = w < 3.6 && near > 3.5; // 15 秒に1度、前足で顔を洗う。人が近くにいるときは、じっと見ている
      C.body.material.map = wash ? catWashTex[Math.floor(w / 0.3) & 1] : catTex;
      C.run.visible = false; C.body.visible = C.tail.visible = true;
      C.body.position.set(C.x, C.h + CRITTER_UP, C.y); C.body.scale.set(W, H, 1); C.body.material.opacity = a;
      C.tail.position.set(C.x + W * 0.22, C.h + CRITTER_UP + 0.02, C.y - 0.01); C.tail.scale.set(0.28, 0.42, 1); C.tail.material.rotation = -0.5 + 0.25 * Math.sin(now * 1.3 + C.ph) + 0.5 * big * Math.sin(now * 6); C.tail.material.opacity = a;
      const blink = (now * 0.23 + C.ph) % 1 < 0.03 ? 0 : 1; // 夜は目が小さく光る。ときどきまばたき
      C.eyes.position.set(C.x, C.h + CRITTER_UP + H * 0.625, C.y + 0.01); C.eyes.scale.set(0.38, 0.17, 1); C.eyes.material.opacity = DAY || wash ? 0 : 0.9 * a * blink;
    }
  }
  // 草原のウサギ（2026-12-07 自動改善）：夜の草原の、しげみのそばに野ウサギが1匹すわっていて、ときどき耳をうごかし、草を食べるように頭を下げる。
  // 主人公たちが近づくと、白いしっぽを見せて、ぴょん、ぴょん、ぴょんと3回はねて遠ざかり、消える。しばらくして人がはなれると、また出てくる（町の鳩・猫と同じ、さわれる生きもの）。絵はコードの仮の絵
  let rabbit = null, rabbitRoot = null; const RABBIT_SCARE = 2.2, RABBIT_BACK = 5, RABBIT_HOP = 0.34, RABBIT_NIGHT = 0xc4b4a4, RABBIT_W = 0.75;
  // 2026-12-08 描き直し：べた塗りの丸と四角の足をやめ、上が明るく下が暗い体に短い毛をかさねる（フクロウと同じ描き方）。大きさ・置き場は前と同じ40×32の枠で、細かさだけ4倍
  const rabbitTex = [0, 1, 2, 3].map((f) => texOf(canvas(160, 128, (g) => { // 右向き。0：すわる 1：耳をうしろへ・頭を下げる（草を食べる） 2：はねる（体がのびる） 3：すわったまま、手前の耳だけうしろへ向ける
    g.scale(4, 4); const hop = f === 2, eat = f === 1, hx = hop ? 31 : 28, hy = hop ? 13 : eat ? 20 : 15, FUR = ['#c0a686', '#a88e70', '#8c7258', '#6c5642'], T = '#a89070', L = '#6e5844';
    const ear = (/** @type {number} */ x, /** @type {number} */ a, /** @type {boolean} */ far) => { // 耳：根もとが細く、まん中がふくらみ、先はとがって黒っぽい
      g.save(); g.translate(x, hy - 2.6); g.rotate(a); const q = g.createLinearGradient(0, 0, 0, -12); q.addColorStop(0, far ? '#7c6650' : '#a08668'); q.addColorStop(0.75, far ? '#6e5a48' : '#8e765c'); q.addColorStop(1, '#3c3028');
      g.fillStyle = q; g.beginPath(); g.moveTo(-1, 0.8); g.bezierCurveTo(-2.6, -4, -2, -9.5, 0.2, -12); g.bezierCurveTo(2, -9, 2.2, -4, 1.1, 0.8); g.fill();
      if (!far) { g.fillStyle = '#b48c7a'; g.beginPath(); g.moveTo(0.1, -0.6); g.bezierCurveTo(-0.9, -4, -0.6, -8, 0.4, -9.8); g.bezierCurveTo(1.3, -8, 1.3, -4, 0.6, -0.6); g.fill(); }
      g.restore();
    };
    const leg = (/** @type {number[]} */ o, /** @type {boolean} */ far) => furPart(g, o, far ? '#765f4a' : '#a08870', far ? '#54432f' : '#75604a', far ? ['#80694f', '#5e4b38'] : FUR, 34, o[4] > 1 ? 1.5 : 3);
    g.fillStyle = '#d8d0c0'; g.beginPath(); g.ellipse(hop ? 6.4 : 7.4, hop ? 15.4 : 22, 2.7, 2.4, -0.5, 0, Math.PI * 2); g.fill(); furPart(g, [hop ? 6 : 7, hop ? 14.8 : 21.4, 2.3, 2, -0.5], '#f4eee2', '#cfc4b2', ['#fffaf0', '#e8dfd0', '#c4b8a4'], 40, 3.6); // 白いしっぽ
    ear(hx - 0.6, eat ? -1.25 : hop ? -1.15 : 0.1, true);
    if (hop) { leg([8, 21, 5.4, 1.4, -0.35], true); leg([31, 20, 4.4, 1.1, 0.4], true); furPart(g, [17.5, 17, 11.5, 5.6, -0.12], T, L, FUR, 260); furPart(g, [19, 20.4, 8, 2, -0.12], '#c4b296', '#a08c72', ['#d8c8ac', '#b8a488'], 60); furPart(g, [26, 15.2, 4.6, 4, -0.35], T, '#86705a', FUR, 80); furPart(g, [12, 17.6, 5.4, 4.6, -0.3], '#b0987a', L, FUR, 110); leg([7, 22.4, 5.6, 1.4, -0.25], false); leg([30.5, 21, 4.6, 1.1, 0.25], false); }
    else { leg([24.6, 27, 3.8, 1.1, 1.5], true); furPart(g, [18, 21.4, 9.6, 7, eat ? 0.12 : -0.3], T, L, FUR, 260); furPart(g, eat ? [25, 22, 4.6, 4.2, 0.2] : [24.8, 19, 4.2, 5.4, 0.3], T, '#8a745c', FUR, 110); furPart(g, eat ? [25.4, 25, 2.6, 1.8, 0] : [26, 22, 2.2, 3.4, 0.2], '#c8b69a', '#a8947a', ['#dccdb2', '#b8a488'], 44, 1.8); leg([23.6, 27.2, 3.7, 1.2, 1.6], false); furPart(g, [14, 23.4, 6.6, 6, -0.15], '#b29a7c', L, FUR, 170); leg([15.4, 29.6, 5, 1.3, 0], false); leg([24.6, 30, 1.8, 0.9, 0], false); }
    ear(hx - 1.6, eat ? -1.5 : hop ? -1.35 : f === 3 ? -0.62 : -0.22, false);
    furPart(g, [hx, hy, 4.5, 3.9, 0.25], '#b49c7e', '#8c765e', FUR, 100); furPart(g, [hx + 3.2, hy + 1.3, 2.5, 2.2, 0.3], '#a89074', '#c0ae94', ['#b8a286', '#d0c0a6'], 34); // 頭と鼻づら
    g.strokeStyle = '#d4c4a8'; g.lineWidth = 0.5; g.beginPath(); g.arc(hx + 1.2, hy - 0.5, 1.5, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#20160f'; g.beginPath(); g.arc(hx + 1.2, hy - 0.5, 1.2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f0e8dc'; g.beginPath(); g.arc(hx + 1.6, hy - 0.95, 0.35, 0, Math.PI * 2); g.fill(); // 目
    g.fillStyle = '#7a5048'; g.beginPath(); g.ellipse(hx + 5.4, hy + 0.9, 0.55, 0.45, 0, 0, Math.PI * 2); g.fill(); // 鼻
  })));
  function updateRabbit(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (rabbitRoot !== root) {
      rabbitRoot = root; rabbit = null;
      if (root && map && !interior && (!DAY && /^meadow-/.test(map.id || '') || DAY && /^erde-(?!village)/.test(map.id || '') || /^norn-kingsroad-/.test(map.id || '') /* 王道の野原・りんご畑にも、昼も夜も（779-636） */) && map.collision) { /* 昼のエルデの森にも（779-632：森の昼に、地面を歩く生きものがいなかった。村はにんじんのかごのうさぎがいるので出さない） */
        let sd = [...map.id].reduce((a, c) => (a * 37 + c.charCodeAt(0)) >>> 0, 71); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const fl = (/** @type {number} */ x, /** @type {number} */ y) => { const c = map.collision[y]?.[x]; return c !== undefined && map.legend?.[c] === 'floor'; };
        let cx = -1, cy = -1; // 横か奥にしげみ（通れない所）があり、手前と反対がわは地面の所（しげみのかげにすむ）
        for (let n = 0; n < 600 && cx < 0; n++) { const x = 3 + Math.floor(rnd() * (map.width - 6)), y = 3 + Math.floor(rnd() * (map.height - 6)); if (fl(x, y) && fl(x, y + 1) && (!fl(x - 1, y) || !fl(x + 1, y) || !fl(x, y - 1)) && [-1, 0, 1].some((d) => fl(x + d * 2, y) && fl(x + d * 3, y))) { cx = x; cy = y; } }
        if (cx >= 0) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: rabbitTex[0], color: DAY ? 0xffffff : RABBIT_NIGHT, depthWrite: false, transparent: true, alphaTest: 0.1 })); sp.center.set(0.5, 0); const g = new THREE.Group(); g.add(sp); root.add(g);
          rabbit = { g, sp, k: DAY ? 1.2 : 1 /* 昼の森は木・きのこの絵が大きく、同じ大きさでは見落とした（779-633） */, ox: 0, x: cx + 0.5, y: cy + 1 /* しげみの絵は横に広く、同じ列だとうしろに隠れるので、少し手前 */, h: heightOf(map, cx, cy) * HU, t0: -99, away: false, dir: rnd() < 0.5 ? 1 : -1, face: rnd() < 0.5 ? 1 : -1, ph: rnd() * 6.28 };
        }
      }
    }
    if (!rabbit) return;
    const R = rabbit; R.sp.visible = show; R.g.scale.y = critterUp(R.y);
    let near = 99, qx = R.x; for (const q of Object.values(place)) { const d = Math.hypot(q.x + 0.5 - R.x, q.y + 0.5 - R.y); if (d < near) { near = d; qx = q.x + 0.5; } }
    if (!R.away && near < RABBIT_SCARE) { R.away = true; R.ox = now - R.t0 < RABBIT_HOP * 6 ? R.sp.position.x - R.x : 0; R.t0 = now; R.dir = qx > R.x ? -1 : 1; }
    if (R.away && now - R.t0 > 14 && near > RABBIT_BACK) { R.away = false; R.t0 = now; R.face = -R.dir; } // もどると、来たほうを向いてすわっている
    if (R.away) { // ひと呼吸かたまってから、3回はねる（1回 0.34 秒・1 マス）。3回目で消える
      const t = now - R.t0 - 0.2, k = Math.max(0, t / RABBIT_HOP), n = Math.min(3, Math.floor(k)), u = k - Math.floor(k), air = t > 0 && n < 3;
      const dx = R.dir * (Math.min(3, k)), lift = air ? Math.sin(Math.PI * u) * 0.32 : 0, f = n >= 2 ? Math.max(0, 1 - (k - 2)) : 1;
      R.sp.material.map = facing(air && u > 0.08 && u < 0.92 ? rabbitTex[2] : rabbitTex[0], R.dir);
      R.sp.position.set(R.x + R.ox + dx, R.h + CRITTER_UP + lift, R.y); R.sp.scale.set(RABBIT_W * R.k, RABBIT_W * 0.8 * R.k, 1); R.sp.material.opacity = f; R.sp.visible = show && f > 0;
    } else if (now - R.t0 < RABBIT_HOP * 6) { // もどる：逃げたほうから、ひとはねごとに少し止まって、3回ではねてくる
      const k = (now - R.t0) / (RABBIT_HOP * 2), n = Math.floor(k), u = Math.min(1, (k - n) * 2), air = u > 0.08 && u < 0.92;
      R.sp.material.map = facing(air ? rabbitTex[2] : rabbitTex[0], -R.dir);
      R.sp.position.set(R.x + R.dir * (3 - n - u), R.h + CRITTER_UP + Math.sin(Math.PI * u) * 0.28, R.y); R.sp.scale.set(RABBIT_W * R.k, RABBIT_W * 0.8 * R.k, 1); R.sp.material.opacity = Math.min(1, k * 3);
    } else { // すわって、ときどき頭を下げて草を食べ、ときどき耳をぴくっとうごかす（体はほとんど動かない）
      const eat = Math.sin(now * 0.45 + R.ph) > 0.55, twitch = (now * 0.7 + R.ph) % 1 < 0.1;
      R.sp.material.map = facing(rabbitTex[eat ? 1 : twitch ? 3 : 0], R.face);
      R.sp.position.set(R.x, R.h + CRITTER_UP, R.y); R.sp.scale.set(RABBIT_W * R.k, RABBIT_W * 0.8 * R.k, 1); R.sp.material.opacity = 1;
    }
  }
  // 森のフクロウ（2026-12-07 自動改善）：夜のエルデ森林の、広葉樹の枝にフクロウが1羽とまっていて、主人公たちのいるほうへ首を回して目で追う。
  // ときどきゆっくりまばたきし、たまに羽をふくらませる。夜は目が金色に小さく光る（夜の森の「見られている」気配。逃げずに、見ているだけ）。絵はコードの仮の絵
  /** @type {{hinge:any, w:number, h:number, root:any, k:number, x:number, y:number}[]} */ let peckTrees = []; let pecker = null, pkRoot = null, pkT0 = 0;
  /** @type {{hinge:any, w:number, h:number, root:any, k:number, x:number, y:number}[]} */ let squirrelTrees = []; let squirrel = null, sqRoot = null, sqT0 = 0;
  /** @type {{hinge:any, w:number, h:number, root:any, k:number, x:number, y:number}[]} */ let owlPerches = []; let owl = null, owlRoot = null; const OWL_X = 0.36 /* 前の 0.2 は葉の外へはみ出し、宙にういて見える木があった（2026-12-08） */, OWL_Y = 0.56, OWL_W = 0.62, OWL_Z = 0.9, OWL_NIGHT = 0xa6aabb; /* 夜の森はとても暗いので、森の葉より少しだけ明るい色で */
  // フクロウの絵（2026-12-08 描き直し）：前の絵は、のっぺりした明るい色と輪郭で、森の絵から浮いていた。羽を短い筆の線で重ね、上から月の光・下は影。頭は大きく丸く、首のない形
  /** 羽の筆あと：だ円の中に、下へ流れる短い線を重ねる @param {any} g @param {number[]} e [中心x, 中心y, 半径x, 半径y] @param {string[]} cols @param {number} n @param {number} len */
  const owlFeathers = (g, [cx, cy, rx, ry], cols, n, len) => { let sd = 7 + n; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const t = rnd() * 6.283, q = Math.sqrt(rnd()) * 0.93, x = cx + Math.cos(t) * q * rx, y = cy + Math.sin(t) * q * ry; g.strokeStyle = cols[Math.floor(rnd() * cols.length)]; g.lineWidth = 0.5 + rnd() * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - cx) * 0.06, y + len * (0.6 + rnd() * 0.6)); g.stroke(); } };
  const owlOval = (/** @type {any} */ g, /** @type {number[]} */ [cx, cy, rx, ry], /** @type {string} */ top, /** @type {string} */ low) => { const q = g.createLinearGradient(0, cy - ry, 0, cy + ry); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const owlBodyTex = texOf(canvas(128, 144, (g) => { g.scale(4, 4); // 体：胸はうすい色に縦のまだら、左右にたたんだ羽、枝をつかむ足
    owlOval(g, [16, 18, 11.5, 15], '#a88a68', '#6a5240'); owlOval(g, [16, 19, 8, 13], '#cbb494', '#8a7058');
    owlFeathers(g, [16, 19, 7.5, 12], ['#e0ceb0', '#bfa582', '#a88c6c'], 90, 2.2); owlFeathers(g, [16, 20, 6.5, 10], ['#6e543e'], 26, 2.6);
    for (const x of [6.3, 25.7]) { owlOval(g, [x, 19, 4, 12], '#94765a', '#54402f'); owlFeathers(g, [x, 19, 3.6, 11], ['#b09270', '#7a5f48', '#5c4636'], 46, 3); }
    g.fillStyle = '#a08a5c'; for (const x of [11.5, 18]) for (const d of [0, 1.3]) { g.beginPath(); g.ellipse(x + d, 33.4, 0.6, 1.5, 0, 0, Math.PI * 2); g.fill(); }
  }));
  const owlHeadTex = [-1, 0, 1, 9].map((look) => texOf(canvas(128, 112, (g) => { g.scale(4, 4); // 頭：丸い頭に、ハートのような顔の輪（look：-1 左を見る・0 前・1 右・9 目を閉じる）
    const fx = look === 9 ? 0 : look * 2.2;
    owlOval(g, [16, 15, 12.5, 11.5], '#b0926e', '#7c624c'); owlFeathers(g, [16, 14, 12, 10.5], ['#c8ac88', '#8e7258', '#6a5240'], 120, 1.8);
    for (const x of [11, 21]) { owlOval(g, [x + fx, 15.5, 5.9, 7], '#644c3a', '#543e30'); owlOval(g, [x + fx, 15.5, 5.2, 6.3], '#dccbae', '#b09676'); } // 顔の輪
    for (const x of [11.6, 20.4]) {
      g.lineCap = 'round'; g.strokeStyle = '#a68a6a'; g.lineWidth = 0.35; for (let i = 0; i < 12; i++) { const t = i * 0.5236; g.beginPath(); g.moveTo(x + fx + Math.cos(t) * 3.1, 15.3 + Math.sin(t) * 3.1); g.lineTo(x + fx + Math.cos(t) * 4.4, 15.3 + Math.sin(t) * 5); g.stroke(); }
      if (look === 9) { g.strokeStyle = '#3a2c20'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - 2.6, 15.2); g.quadraticCurveTo(x, 17.4, x + 2.6, 15.2); g.stroke(); continue; }
      g.fillStyle = '#3a2a1e'; g.beginPath(); g.arc(x + fx, 15.3, 2.9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e0a83c'; g.beginPath(); g.arc(x + fx, 15.3, 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#17100b'; g.beginPath(); g.arc(x + fx + look * 0.5, 15.3, 1.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff4d8'; g.beginPath(); g.arc(x + fx + look * 0.5 - 0.6, 14.6, 0.45, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#8a7044'; g.beginPath(); g.moveTo(16 + fx - 1, 17); g.quadraticCurveTo(16 + fx, 16.2, 16 + fx + 1, 17); g.lineTo(16 + fx, 20.4); g.fill(); // くちばし
  })));
  const owlBranchTex = [false, true].map((flip) => texOf(canvas(256, 80, (g) => { g.scale(4, 4); // とまっている枝：両はしは葉のしげみに入って見えなくなる（宙にういた棒に見えないように。flip＝左右が逆の枝）
    const X = (/** @type {number} */ v) => (flip ? 64 - v : v);
    g.lineCap = 'round'; for (const [c, lw, dy] of /** @type {[string, number, number][]} */ ([['#4a3a30', 3.4, 0.5], ['#7c6654', 1.4, -0.4]])) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(X(6), 12 + dy); g.quadraticCurveTo(X(28), 8.5 + dy, X(56), 11 + dy); g.stroke(); }
    let sd = 41; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 120; i++) { const side = i % 2, cx = side ? 54 : 9, x = X(cx + (rnd() - 0.5) * 16), y = 10.5 + (rnd() - 0.5) * 11, t = 1.57 + (rnd() - 0.5) * 2.2, r = 1.8 + rnd() * 1.4; g.fillStyle = ['#706a48', '#857e58', '#9a926c', '#5a543a'] /* 夜の青い色をかけると、緑は青緑に見えるので、黄みの色で */[Math.floor(rnd() * 4)]; // 葉：先のとがった小さな葉を重ねる
      const ux = Math.cos(t) * r, uy = Math.sin(t) * r; g.beginPath(); g.moveTo(x - ux, y - uy); g.quadraticCurveTo(x - uy * 0.7, y + ux * 0.7, x + ux, y + uy); g.quadraticCurveTo(x + uy * 0.7, y - ux * 0.7, x - ux, y - uy); g.fill(); }
  })));
  // 見えている敵の息（2026-12-08 自動改善）：道に立つイノシシの魔獣などが、止まった絵のままだった。ゆっくり大きく息をして（足もとは動かない）、はくときに鼻から白い息を出す。
  // 主人公たちが近づくと、息が速く、荒くなる（通せんぼの「気づいている」気配）。白い息は、鼻の場所がわかる絵（BEAST_NOSE：絵の横・下からの割合）だけ
  const BEAST_NOSE = /** @type {Record<string, [number, number]>} */ ({ 'sr-norma.png': [0.95, 0.46] }), BEAST_NEAR = 5.5, BEAST_SLOW = 3.4, BEAST_FAST = 1.5, BEAST_AMP = 0.016;
  function updateBeasts(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, /** @type {number} */ dt, show = true) {
    for (const b of boards) {
      if (!b.enc || !b.hinge.visible) continue;
      let B = b.beast;
      if (!B) {
        const ims = SYM[b.it?.encounter || b.enc.split(':').pop()] || [], im = ims.length === 1 ? ims[0] : null, nose = im && BEAST_NOSE[im.src.split('/').pop() || ''];
        B = b.beast = { p: 0.3, near: 0, puffs: [], nx: 0, ny: 0 };
        if (im && nose) {
          const s = Math.min(b.mw / im.naturalWidth, b.h / im.naturalHeight); B.nx = (nose[0] - 0.5) * im.naturalWidth * s; B.ny = nose[1] * im.naturalHeight * s;
          for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xe4e6ee, depthWrite: false, transparent: true, fog: false, opacity: 0 })); sp.renderOrder = 1; b.hinge.add(sp); B.puffs.push(sp); }
        }
      }
      let d = 99; for (const q of Object.values(place)) d = Math.min(d, Math.hypot(q.x + 0.5 - (b.x0 + b.x1) / 2, q.y + 1 - b.z));
      B.near += ((d < BEAST_NEAR ? 1 : 0) - B.near) * Math.min(1, dt * 1.5);
      B.p = (B.p + dt / (BEAST_SLOW + (BEAST_FAST - BEAST_SLOW) * B.near)) % 1; // 0〜0.5 すう、0.5〜1 はく
      const k = 1 + BEAST_AMP * (1 + 0.7 * B.near) * (0.5 - 0.5 * Math.cos(B.p * Math.PI * 2));
      b.mesh.scale.y = k; b.mesh.position.y = b.h / 2 * k;
      B.puffs.forEach((/** @type {any} */ sp, /** @type {number} */ i) => {
        const t = (B.p - 0.52 - i * 0.05) / 0.36; sp.visible = show && t > 0 && t < 1; if (!sp.visible) return;
        const e = 1 - (1 - t) * (1 - t); sp.position.set(B.nx - 0.02 + e * (0.3 + 0.12 * i), B.ny * k + e * (0.02 + 0.12 * i), 0.06);
        const z = 0.22 + e * (0.5 + 0.2 * B.near); sp.scale.set(z, z * 0.8, 1); sp.material.opacity = (0.55 + 0.25 * B.near) * Math.min(1, t * 5) * (1 - t) * b.mesh.material.opacity;
      });
    }
  }
  /** 幹に生きもの（リス・キツツキ）をのせる木をえらぶ（779-442 でまとめた）。木の幹のまん中あたりを画面の座標にして（project）、まん中から左右に cx ほどはなれた、
   *  近めで、手前の木にかくれない木。主人公の横・手前の木は、主人公のまわりをすかす仕組みで薄く見えるのでえらばない */
  function pickTrunkTree(/** @type {any[]} */ list, /** @type {RegExp} */ treeRe, /** @type {{x:number,y:number}} */ c0, /** @type {number} */ cx) {
    const trees = (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items.filter((/** @type {any} */ i) => treeRe.test(i.asset || '')));
    const covered = (/** @type {any} */ q) => trees.filter((/** @type {any} */ t) => t.y > q.y && t.y <= q.y + 5 && t.y <= c0.y /* 主人公より手前の木はすけるので、かくさない */ && Math.abs(t.x - q.x) < 1.8).length; /* 幹のまわりだけ */
    const sv = new THREE.Vector3(), score = (/** @type {any} */ q) => { q.hinge.getWorldPosition(sv); sv.y += q.h * 0.25; const d = sv.distanceTo(camera.position); sv.project(camera); return covered(q) * 12 + Math.abs(Math.abs(sv.x) - cx) * 12 + d * 0.15 + (Math.abs(sv.x) > 0.85 || Math.abs(sv.y) > 0.8 || sv.z > 1 || q.y >= c0.y ? 60 : 0); };
    return list.reduce((a, q) => (score(q) < score(a) ? q : a));
  }
  function updateOwl(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (owlRoot !== root) { owlRoot = root; owl = null; }
    if (!squirrel && squirrelTrees.length) { // 草原のリス（2026-12-10 779-440）：昼の草原（ノルンの城壁の前など）で、主人公の少し前の木の幹に、リスが1匹。上でしっぽをふるわせて休み、頭から幹を駆けおりて、
      // 下で左右を見てから、また駆けのぼる（14 秒でひとめぐり）。木はキツツキと同じ考えで、手前の木にかくれない、主人公の少し奥・横の木
      squirrelTrees = squirrelTrees.filter((q) => q.root === root); if (sqRoot !== root) { sqRoot = root; sqT0 = now; } // カメラが主人公に追いつくまで（1.5 秒）待ってから、画面の上の位置で木をえらぶ
      if (squirrelTrees.length && map && now - sqT0 > 1.5) {
        const c0 = Object.values(place)[0] || { x: map.width / 2, y: map.height / 2 }, P = pickTrunkTree(squirrelTrees, /^placeholder:(tree|bush)/, c0, 0.4), side = P.x < c0.x ? -1 : 1, W = map.id === 'norn-east-street' ? 1.0 : 0.62 /* 町の木は奥の列にあり、0.62 では幹の下の点だった */;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 4 / 3), new THREE.MeshBasicMaterial({ map: side > 0 ? squirrelTex : facing(squirrelTex, -1), toneMapped: false, color: new THREE.Color(1.25, 1.2, 1.15), transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        m.renderOrder = 2; /* 木の板より後にかく */ P.hinge.add(m); squirrel = { m, root, bm: P.hinge.children[0], x: side * 0.12, lo: P.h * 0.1, hi: P.h * 0.32, ph: (P.k % 70) / 5, tex: side > 0 ? squirrelTex : facing(squirrelTex, -1), texL: side > 0 ? facing(squirrelTex, -1) : squirrelTex };
      }
    }
    if (squirrel && squirrel.root !== root) squirrel = null;
    if (squirrel) { // 0〜5 秒 上で休む（しっぽをふるわせる）→ 5〜6 秒 頭から駆けおりる → 6〜9 秒 下で、左右を見る → 9〜10 秒 駆けのぼる → 休む
      const q = squirrel, t = (now + q.ph) % 14, run = (a) => { const k = Math.min(1, Math.max(0, (t - a) / 1)); return k * k * (3 - 2 * k); };
      const down = t >= 5 && t < 6, up = t >= 9 && t < 10, f = t < 5 ? 0 : t < 9 ? run(5) : 1 - run(9), y = q.hi + (q.lo - q.hi) * f;
      q.m.position.set(q.x + (down || up ? Math.sin(t * 40) * 0.015 : 0), y + q.m.geometry.parameters.height * 0.4, 0.07); q.m.rotation.z = down ? Math.PI : 0; /* おりるときは頭が下 */
      const look = t >= 6.6 && t < 7.8; const tx = look ? q.texL : q.tex; if (q.m.material.map !== tx) { q.m.material.map = tx; q.m.material.needsUpdate = true; }
      q.m.scale.x = t < 5 && (t % 2.5) < 0.5 ? 1 + 0.06 * Math.sin(t * 50) : 1; q.m.material.opacity = q.bm?.userData.fadeA ?? 1; /* 木がすけたら、いっしょに */ q.m.visible = show; // しっぽのふるえ（体ごと小さく）
    }
    if (!pecker && peckTrees.length) { // 森のキツツキ（2026-12-10 779-439）：昼の森の道で、見える木の幹に、キツツキが1羽。ときどき「こここっ」と速く幹をつつき、ちょんと幹を上る。
      // 何回か上ると、ぱっと下の方へ飛びうつってまた上る。木は、手前の木にかくれず、そのときの主人公の少し前（奥）の、道の横のものをえらぶ
      peckTrees = peckTrees.filter((q) => q.root === root); if (pkRoot !== root) { pkRoot = root; pkT0 = now; } // リスと同じく、カメラが落ちついてから画面の上の位置でえらぶ（779-442）
      if (peckTrees.length && map && now - pkT0 > 1.5) {
        const c0 = Object.values(place)[0] || { x: map.width / 2, y: map.height / 2 }, P = pickTrunkTree(peckTrees, /^placeholder:pine/, c0, 0.45), side = P.x < c0.x ? -1 : 1 /* 道と反対がわの幹のはし（道がわは主人公の頭にかさなる） */, W = 0.7 /* 0.5 は幹の上で小さすぎた */;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 1.4), new THREE.MeshBasicMaterial({ map: side > 0 ? facing(peckerTex, -1) : peckerTex, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false }));
        m.renderOrder = 2; /* 木の板より後にかく（同じすき通る板どうしで、幹の絵が上にかかれて消えていた） */ P.hinge.add(m); pecker = { m, root, x0: side * 0.16 /* 幹のはし。くちばしを幹に向ける */, side, y0: P.h * 0.3, ph: (P.k % 50) / 7 };
      }
    }
    if (pecker && pecker.root !== root) pecker = null;
    if (pecker) { // 1 段 = 4 秒：0〜1 秒 つつく（くちばしを幹へ小さく速く）→ 2.4 秒 ちょんと上へ 0.12。4 段上ったら、下の方へ飛びうつる
      const T = (now + pecker.ph) % 16, step = Math.floor(T / 4), u = T % 4, drum = u < 1 && (u * 9) % 1 < 0.5, hop = Math.min(1, Math.max(0, (u - 2.4) / 0.2));
      pecker.m.position.set(pecker.x0 - pecker.side * (drum ? 0.035 : 0), pecker.y0 + (step + hop) * 0.12 + 0.5 * 0.28, 0.06); pecker.m.rotation.z = pecker.side * (drum ? 0.12 : 0); pecker.m.visible = show;
    }
    if (!owl && owlPerches.length) { // 木の板は絵が読めてから立つので、とまり木が見つかるまで毎回さがす
      owlPerches = owlPerches.filter((q) => q.root === root && !(map?.id === 'norn-square' && q.x > 36)); // 広場の右はしの木は、すぐ右の街灯に重なる（779-782）
      const road = /^norn-(kingsroad|north-gate$|square$)/.test(map?.id || ''); // 王道（779-648）：夜の道ばたの木の枝にも、フクロウが1羽。道は長いので、地図の入口ではなく、いま主人公のいる所から見える木をえらぶ
      const rack = map?.id === 'norn-ne'; // 荷の通り（779-688）：夜、荷あげ台のてっぺんの横木に、フクロウが1羽とまって、主人公たちを目で追う（木の枝の絵は出さない）
      if (owlPerches.length && map && (/^erde-/.test(map.id || '') || road || rack)) {
        const pines = (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items.filter((/** @type {any} */ i) => i.asset === (road ? 'placeholder:tree' : 'placeholder:pine')));
        const covered = (/** @type {any} */ q) => { const ox = q.x - q.w * (0.5 - OWL_X) * (q.k % 2 ? 1 : -1); return pines.filter((/** @type {any} */ t) => t.y > q.y && t.y <= (road ? sp0.y : q.y + 6) /* 王道は手前の木が遠くにもある */ && Math.abs(t.x - ox) < q.w * 0.5 + 0.4).length; }; // 手前の木に隠れる木は、えらばない（2026-12-08）
        const sp0 = (road && Object.values(place)[0]) || map.spawns?.default || { x: map.width / 2, y: map.height / 2 }, score = (/** @type {any} */ q) => covered(q) * 12 + (sp0.y < 12 ? Math.max(0, q.y - 5) * 4 : 0) /* 手前の木だと、大きく見えすぎる */ + Math.abs(q.x - sp0.x) + (q.y < sp0.y ? 0 : 8) + Math.abs(q.y - (sp0.y - 4)) * 0.5; // 森に入った所から見える、少し奥の木をえらぶ
        const P = owlPerches.reduce((a, q) => (score(q) < score(a) ? q : a));
        const mk = (/** @type {any} */ t) => new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: OWL_NIGHT, depthWrite: false, transparent: true, alphaTest: 0.1, fog: false })); /* 森のもやで茶色がとけて、顔だけ浮いて見えた */
        const body = mk(owlBodyTex), head = mk(owlHeadTex[1]), branch = mk(owlBranchTex[P.k % 2]); body.center.set(0.5, 0); head.center.set(0.5, 0); branch.center.set(0.5, 0.5); branch.scale.set(OWL_W * 2.6, OWL_W * 0.81, 1); branch.position.set(0, OWL_W * 0.02, -0.01); /* 枝の太いほうが幹のがわ */
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xffc850, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        const g = new THREE.Group(); g.add(branch, body, head, glow); g.position.set(P.w * (OWL_X - 0.5) * (P.k % 2 ? 1 : -1), P.h * OWL_Y, OWL_Z + (road ? 0.9 : 0) /* 王道の木は葉の板が手前にあり、0.9 では葉にかくれた */); /* 枝は木の左か右（木の位置で決める） */ if (sp0.y < 12 && P.y > 6) g.scale.setScalar(0.65); /* 手前の木しかない地図では、そばで見ても大きすぎないように */ P.hinge.add(g);
        if (rack) { branch.visible = false; g.position.set(P.w * 0.18, P.h * 0.865, 0.1); /* 巻いた布の山の上。0.93 では宙にういた。前へ 0.5 出すと、奥へ動かした棚（779-779）では浮いて見えた */ } if (map.id === 'norn-square') g.scale.setScalar(P.y < 15 ? 1.35 : 0.8); /* 広場の奥の木では家の茶色にとけ、手前の木では大きすぎて葉の上にはみ出した */ if (map.id === 'norn-north-gate') { g.position.x = -Math.abs(g.position.x); branch.material.map = facing(branch.material.map, -1); } /* 北門前の木は地図の右はしにあり、右の枝は舞台の外の暗い所へはみ出した */ if (road) g.traverse((/** @type {any} */ o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 1; } }); /* 王道の木では、葉の奥ゆきの板に何をしてもかくれたので、上にかく（木の上のほうで、人とは重ならない） */
        const far = road ? 1 : P.y <= 2 ? 0.5 : P.y <= 3 ? 0.7 : 1; /* 王道は森ほど暗くないので、奥の木でも暗くしない */ for (const q of [body, head, branch]) q.material.color.multiplyScalar(q === branch ? far * 0.85 : far); /* 森のいちばん奥の木はとても暗いので、フクロウと枝も合わせて暗く（枝だけ明るくて、宙に浮いて見えた。2026-12-08） */
        owl = { g, body, head, glow, look: 0, ph: (P.k % 100) / 16 };
      }
    }
    if (!owl) return;
    const O = owl; O.g.visible = show;
    const wp = root.worldToLocal(O.g.getWorldPosition(owlAt)); let near = 99, qx = 0; for (const q of Object.values(place)) { const dx = q.x + 0.5 - wp.x, d = Math.hypot(dx, q.y + 0.5 - wp.z); if (d < near) { near = d; qx = dx; } }
    const want = near > 9 ? 0 : qx < -0.8 ? -1 : qx > 0.8 ? 1 : 0; // 近くにいる人のほうへ首を回す（遠いと前を向く）。少しおくれて回る
    if (want !== O.look && (O.lookT === undefined || now - O.lookT > 0.35)) { O.look = want; O.lookT = now; }
    const blink = (now * 0.19 + O.ph) % 1 < 0.035, puff = Math.max(0, Math.sin(now * 0.31 + O.ph)) ** 12; // まばたき・ときどき羽をふくらませる
    O.head.material.map = owlHeadTex[blink ? 3 : O.look + 1];
    O.body.scale.set(OWL_W * (1 + 0.12 * puff), OWL_W * 1.12 * (1 + 0.05 * puff), 1); O.body.position.set(0, 0, 0);
    O.head.scale.set(OWL_W * 1.0, OWL_W * 0.875, 1); O.head.position.set(0, OWL_W * 1.12 * (1 + 0.05 * puff) - OWL_W * 0.42, 0.01);
    O.glow.position.set(O.look * OWL_W * 0.04, O.head.position.y + OWL_W * 0.43, 0.02); O.glow.scale.set(OWL_W * 0.7, OWL_W * 0.3, 1); O.glow.material.opacity = blink ? 0 : 0.22;
  }
  const owlAt = new THREE.Vector3();
  // ページをめくるとき（2026-12-08 自動改善）：倒れて平らになった町の上に、煙・きらめき・鳩・猫だけが残っていた。煙ときらめきは家や井戸が倒れると消え、小さな動物は人と同じ時間割で、足もとからたたむ
  const standOf = (/** @type {any} */ h) => Math.max(0, Math.min(1, 1 + h.rotation.x / (Math.PI / 2))) ** 2; // 板が立っていれば 1、寝ていれば 0
  // 空と空気のもの（2026-12-08 自動改善）：ページをめくるとき、空の絵が倒れたあとも、月・星・雲が本棚の前に浮いたまま、霧・ほたる・落ち葉も残っていた。空のものは空の絵と、霧などは地面の物といっしょに消えて、いっしょに出る。本が開いたあとは AIR_IN 秒かけて、ふわっと出る（前は急に出た）
  const AIR_IN = 1.2; let airIn = 1, introEnd = -99;
  /** @type {{m:any, root:any}[]} */ let vistas = []; // 奥へ続く道の板：空の絵（奥の背景の板）といっしょに倒れて消える（2026-12-10 サニー「道の先を描いてる背景が残っててへん」：ページをめくるとき、道の三角だけ本の奥に立っていた）
  function fadeAir(/** @type {number} */ now, /** @type {boolean} */ opening, /** @type {number} */ ground) {
    if (opening) introEnd = now;
    airIn = Math.min(1, (now - introEnd) / AIR_IN);
    const back = boards.find((/** @type {any} */ b) => b.band === 'backdrop'), sky = (back ? standOf(back.hinge) : ground) * airIn, low = ground * airIn;
    const dim = (/** @type {any} */ o, /** @type {number} */ k) => { if (o && k < 1) o.traverse((/** @type {any} */ q) => { if (q.material) q.material.opacity *= k; }); }; // どれも毎コマ濃さを決め直すので、そのあとで掛ける
    for (const o of [stars?.g, moon?.sp, nightClouds?.g, shoot?.sp, birds?.g, bats?.g]) dim(o, sky);
    if (vistas.length && vistas[0].root !== root) vistas = vistas.filter((q) => q.root === root);
    for (const q of vistas) { const k = back ? standOf(back.hinge) : ground; q.m.material.opacity = k; q.m.visible = k > 0.01; }
    for (const o of [mist?.g, beams?.g, rays?.g, leaves?.g, petals?.g, gust?.g, critters?.g]) dim(o, low);
    for (const q of smokes) dim(q.sp, airIn);
    for (const o of sparkleObjs.values()) dim(o.g, low); // 調べる所のきらめき
    for (const o of markObjs.values()) dim(o.sp, low); // 羽根ペン
  }
  let critterUp = (/** @type {number} */ _z) => 1;
  /** @type {{sp:any, w:number, h:number, op:number, root:any, up:any, ph:number, p0:any}[]} */ let glints = []; const GLINT_TROUGH = 0.735 /* 0.62 は手前の石のふちだった（779-589） */, GLINT_WELL = 0.3, TROUGH_RIM = 0.68; // TROUGH_RIM：水おけのふちの高さ（鳩がとまる） // 水おけ・井戸の板の高さのうち、水面の高さ
  const glintCam = new THREE.Vector3(), napW = new THREE.Vector3();
  const TOWN_CHIMNEY = { 'house_a_narrow.webp': [0.768, 0.0], 'house_b_sideroof.webp': [0.858, 0.002], 'house_c_stepgable.webp': [0.786, 0.018], 'house_d_workshop.webp': [0.789, 0.0], 'house_e_archway.webp': [0.172, 0.002], 'house_f_corner.webp': [0.19, 0.0], 'house_home_2f.webp': [0.73, 0.002], 'house_merchant_3f.webp': [0.796, 0.074],
    'village_house_a.webp': [0.169, 0.003], 'village_house_b.webp': [0.778, 0.0], 'village_house_c.webp': [0.595, 0.0], 'shop_bakery.webp': [0.213, 0.0], 'shop_eatery.webp': [0.83, 0.0], 'shop_repair.webp': [0.712, 0.0], 'shop_herbal.webp': [0.823, 0.0], 'shop_general.webp': [0.823, 0.01], 'shop_cloth.webp': [0.783, 0.034], 'shop_transport.webp': [0.83, 0.0], 'shop_travel.webp': [0.205, 0.045], 'inn_silver_deer.webp': [0.82, 0.0] }; /* 村の家・店・宿も（2026-12-07 自動改善） */ const FIRE_ALWAYS = /^(village_house|shop_(bakery|eatery|repair)|inn_)/; /* いつも火を使う家（村・パン屋・食堂・鍛冶・宿）は、かならずけむりが出る */ // 町の家の絵の煙突のてっぺん（絵の幅・高さの割合。絵の不透明な所から測った。2026-12-06）
  /** @type {{root:any, up:any, x:number, y0:number, drops:any[], splash:any[], ph:number, fadeM:any}[]} */ let drips = []; const DRIP_BOXES = /** @type {Record<string, number[][]>} */ ({ 'house_f_corner.webp': [[0.25, 0.56], [0.6, 0.56]], 'house_a_narrow.webp': [[0.5, 0.41], [0.5, 0.68]], 'house_home_2f.webp': [[0.26, 0.53], [0.61, 0.53]], 'house_c_stepgable.webp': [[0.2, 0.57], [0.79, 0.57]], 'house_b_sideroof.webp': [[0.25, 0.55], [0.75, 0.55]], 'house_e_archway.webp': [[0.5, 0.5]] }) /* 779-712：ほかの家の絵の2階の花箱にも */, DRIP_GAP = 13, DRIP_SIZE = 0.24 /* 0.13 は壁の前で点だった */; // 花箱からしたたる水：家の絵の花箱の底（横・上からの割合）・くり返す間かく（秒）・しずくの大きさ（マス）
  /** @type {{sp:any, root:any, up:any, per:number, ph:number}[]} */ let dews = []; const DEW_PLANTS = /^(wildflowers|garden_wildflowers_patch|garden_flower_lavender|flowerbed)$/, DEW_N = 2, DEW_PER = 5, DEW_FLASH = 0.6, DEW_SIZE = 0.26 /* 0.2 は花の中で小さかった */; // 草花の夜露：どの草花か・1つの草花の露の数・光る間かく（秒）・光る秒数・大きさ（マス）
  /** @type {{sp:any, root:any, up:any, p0:any, ph:number, fadeM:any, wx?:number}[]} */ let straws = []; // 茅ぶき屋根から飛ぶわら（779-705）
  /** @type {{root:any, up:any, x:number, y0:number, cloth:any, dust:any[], ph:number, fadeM:any}[]} */ let shakes = []; const SHAKE_GAP = 19, SHAKE_DUR = 3.2, SHAKE_W = 0.5, SHAKE_H = 0.72 /* 0.42×0.62 は窓の前で小さかった */; // 窓から布をはたく：くり返す間かく・続く秒・布のはば・長さ（マス）
  const SHAKE_WIN = /** @type {Record<string, number[]>} */ ({ 'village_house_a.webp': [130.5 / 512, 226 / 306], 'village_house_b.webp': [113.5 / 512, 232 / 316] /* まん中の窓は戸口の前に立つ主人公たちにかくれた */, 'village_house_c.webp': [91 / 512, 251 / 359] }); // 布を出す窓の、窓台のまん中（絵の横・上からの割合。TOWN_WINDOWS の窓）
  /** @type {{sp:any, root:any, up:any, wins:{x:number,y:number,hw:number,h:number}[], ph:number, fadeM:any}[]} */ let candleWalks = []; const CANDLE_GAP = 24, CANDLE_DUR = 7, CANDLE_PAIR = /** @type {Record<string, number[]>} */ ({ 'house_home_2f.webp': [0, 1], 'house_d_workshop.webp': [0, 1], 'house_f_corner.webp': [0, 1] }); // CANDLE_PAIR：町の家で明かりが行き来する2つの窓（TOWN_WINDOWS の番号） // 窓から窓へ移る明かり：くり返す間かく・歩く秒
  const STRAW_ROOF = /** @type {Record<string, number[]>} */ ({ 'village_house_a.webp': [0.25, 0.85, 0.2, 0.26] }), STRAW_N = 3, STRAW_PER = 9, STRAW_FLY = 3.2, STRAW_LEN = 0.45; // わら屋根の絵の、屋根のむねのあたり（左・右・上・下の割合。屋根の上では同じ色でとけたので、むねから森の前へ舞い上がらせる）・本数・1本が飛ぶ間かく（秒）・飛ぶ秒数・長さ（マス）
  /** @type {{sp:any, root:any, up:any, p0:any, ph:number, fadeM?:any, town?:boolean, sz?:number}[]} */ let smokes = []; const SMOKE_NIGHT_TOWN = 1.3, SMOKE_GUST = 1.6, SMOKE_N = 8, SMOKE_X = 0.31, SMOKE_Y = 0.97; // 家の絵の中の煙突の口（右上）の位置（板の幅・高さの割合）
  const smokeAt = new THREE.Vector3(), lampPos = new THREE.Vector3(), lampBuf = new THREE.Vector2();
  /** 板 m がどれだけ透けているか（カメラに近いぶんと、主人公のまわりの「のぞき穴」のぶん。穴の式は板のシェーダーと同じ）。o＝見る場所の物 @param {any} m @param {any} o */
  const fadeOf = (m, o) => {
    let fd = m.opacity; if (!m.userData.holeOn?.value) return fd;
    const bs = renderer.getDrawingBufferSize(lampBuf), q = o.getWorldPosition(lampPos).project(camera), u = HOLE.uHole.value;
    const on = m.userData.holeOn.value, S = THREE.MathUtils.smoothstep, qy = (q.y + 1) / 2 * bs.y, hh = u.z / HOLE_WIDE.r, fy = u.y - 0.5 * hh;
    const circle = HOLE_ALPHA + (1 - HOLE_ALPHA) * S(Math.hypot((q.x + 1) / 2 * bs.x - u.x, qy - u.y), u.z * u.w, u.z), cut = 1 - S(qy, fy - 0.45 * hh, fy - 0.05 * hh);
    return fd * (on > 1 ? 1 + (cut - 1) * (on > 2 ? on - 2 : on - 1) : circle);
  };
  /** 街灯 b の濃さ：根もと〜頭の線の、のぞき穴の中心にいちばん近い所で決める（0.05きざみ） @param {any} b */
  const lampHole = (b) => {
    const bs = renderer.getDrawingBufferSize(lampBuf), u = HOLE.uHole.value, hp = b.hinge.position;
    const px = (/** @type {number} */ y) => { b.hinge.parent.localToWorld(lampPos.set(hp.x, hp.y + y, hp.z)).project(camera); return [(lampPos.x + 1) / 2 * bs.x - u.x, (lampPos.y + 1) / 2 * bs.y - u.y]; };
    const [x0, y0] = px(0), [x1, y1] = px(b.h), dx = x1 - x0, dy = y1 - y0, t = THREE.MathUtils.clamp(-(x0 * dx + y0 * dy) / Math.max(1e-6, dx * dx + dy * dy), 0, 1);
    return Math.round((HOLE_ALPHA + (1 - HOLE_ALPHA) * THREE.MathUtils.smoothstep(Math.hypot(x0 + dx * t, y0 + dy * t), u.z * u.w, u.z)) * 20) / 20;
  };
  const slitTex = texOf(canvas(16, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#a86a30'); gr.addColorStop(1, '#ffd08a'); g.fillStyle = gr; g.fillRect(1, 1, 14, 62); }));
  /** 森の奥の家の絵（witch_house_fairytale）の窓とランプ：[横, 上から, 大きさ（板の幅の割合）, ランプか] */
  const WITCH_LIGHTS = [[0.30, 0.34, 0.16, false], [0.70, 0.39, 0.14, false], [0.64, 0.23, 0.08, false], [0.26, 0.72, 0.13, false], [0.75, 0.72, 0.14, false], [0.166, 0.63, 0.09, true]];
  /** @type {{sp:any, root:any, p0:any|null, sz:number, lamp:boolean, ph:number, win?:boolean, at?:any, fadeM?:any, asp?:number, pull?:number, moths?:any[], up?:any, on?:{value:number}, wx?:number}[]} */ let winGlows = [];
  /** @type {{f:any, root:any, fadeM:any}[]} */ let townStars = []; const TOWN_STAR_N = 30; /** @type {{hinge:any, w:number, h:number, root:any}|null} */ let skyBoard = null; /* 町の夜空の板（コウモリをのせる） */ /** @type {{sp:any, root:any, p0:any, per:number, ph:number, fadeM:any, wx?:number}[]} */ let embers = []; const EMBER_N = 3, EMBER_PER = 4, EMBER_LIFE = 1.8, EMBER_SIZE = 0.9, EMBER_GAIN = 3; // 町の夜空のまたたく星
  /** 足もとが、こぼれた窓の光のどれだけ中にあるか（0〜1）。窓が消えたり家が透けたりすると、光の板の濃さといっしょに下がる @param {number} x @param {number} z */
  const winWarmAt = (x, z) => { let w = 0; for (const q of winGlows) { if (q.p0 || !q.up || !q.sp.visible) continue; if (!q.at) { if (standOf(q.up) < 0.999) continue; q.at = root.worldToLocal(q.sp.getWorldPosition(new THREE.Vector3())); } /* 光の板はページの板の子なので、人と同じ舞台の座標に直す（立ち上がったら1回だけ） */ const P = q.at, S = q.sp.scale; if (q.sp.material.map === moteTex) { const d = Math.hypot((x - P.x) / S.x, (z - P.z) / S.y) * 2; if (d < 1.25) w = Math.max(w, Math.min(1, (1.25 - d) / 0.5) * q.sp.material.opacity * 2); continue; } /* まるい光（森と草原の道の灯り・旅の荷物のランタン・魔女の家・村の家の窓。779-580）：この灯りには本物の光源がなく、地面だけ明るかった。街灯・屋台・たき火は本物の光源が人も照らすので、ここには入れない */ const v = (z - P.z) / S.y + 0.5; if (v < -0.1 || v > 1) continue; const u = Math.abs(x - P.x) / (S.x * (0.2 + 0.24 * v)); if (u > 1.3) continue; w = Math.max(w, Math.min(1, (1.3 - u) / 0.6) * Math.min(1, (1 - v) / 0.5) * q.sp.material.opacity * 2); } return w; };
  /** @param {any} am */ const warmActor = (am) => { const u = am.mesh.material.userData.warm; if (!u) return; const P = am.hinge.position; u.value += (WIN_WARM * winWarmAt(P.x, P.z) - u.value) * 0.2; const f = am.face?.mesh.material.userData.warm; if (f) f.value = u.value; };
  const WIN_WARM = 1.1;
  /** @type {{on:{value:number}, root:any, per:number, ph:number}[]} */ let winLamps = []; const LAMP_OUT = 11; // 窓の灯りが消えている秒数
  /** @type {{sp:any, root:any, up:any, cx:number, cy:number, rw:number, rh:number, ph:number, fadeM:any}[]} */ let winMoths = []; const WIN_MOTH_W = 0.36 /* 0.3 は窓の前で小さかった */, WIN_MOTH_BUMP = 3.7; // 窓の蛾：大きさ（マス）・ガラスに当たる間かく（秒）
  /** @type {{m:any, root:any, xl:number, xr:number, y:number, per:number, ph:number, fadeM:any}[]} */ let winShades = []; const SHADE_PASS = 3.2; // 窓の人かげが窓を横切る秒数
  const shadeTex = texOf(softCanvas(32, 40, 1.2, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 11, 6.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(16, 34, 13, 13, 0, Math.PI, 0); g.fill(); g.fillRect(3, 33, 26, 7); })); // 人かげ：頭と肩
  /** @type {{g:any, body:any, zs:any[], root:any, lx:number, ly:number, lz:number, awake:number, tex?:any[], w?:number, wake?:number}[]} */ let napCats = []; const NAP_W = 0.75, NAP_TINT = 0xffe0c0, NAP_WAKE = 2, NAP_MAPS = /^silver-deer-1f$/; // 宿の猫：幅・灯りの色・起きるきょり・いる所
  /** @type {{sps:any[], root:any, p0:any, ph:number}[]} */ let flours = []; /** @type {{sp:any, th:any, wb:any, root:any, p0:any, ph:number}[]} */ let spiders = [];
  const spiderTex = texOf(canvas(48, 48, (g) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = 'round'; // くも：丸い腹と小さな頭、左右に4本ずつの足（ひざで折れる）。左右対称
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const a0 = -0.9 + i * 0.55; g.beginPath(); g.moveTo(24, 24); const kx = 24 + sx * 10 * Math.cos(a0 * 0.6), ky = 24 + 11 * Math.sin(a0) - 4; g.lineTo(kx, ky); g.lineTo(kx + sx * 7, ky + 9); g.stroke(); }
    g.beginPath(); g.ellipse(24, 28, 6.5, 7.5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(24, 19, 4, 0, Math.PI * 2); g.fill(); }));
  const threadTex = texOf(canvas(4, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(1, 0, 2, 64); }));
  /** @type {{sp:any, drops:any[], root:any, x:number, y:number, z:number, ph:number}[]} */ let bubbles = [];
  /** @type {{sp:any, root:any, cx:number, cy:number, rx:number, ph:number}[]} */ let bees = [];
  /** @type {{m:any, root:any, x0:number, ph:number, y0?:number, z?:number, tex?:any[]}[]} */ let frogs = [];
  const frogTex = [0, 1].map((puff) => texOf(softCritter(64, 52, (g) => { g.translate(32, 30); // かえる（右向き・すわった横の形。puff：のどの袋がふくらむ）
    g.fillStyle = '#4e8a3a'; g.beginPath(); g.ellipse(-4, 4, 17, 12, -0.25, 0, Math.PI * 2); g.fill(); // 体
    g.beginPath(); g.ellipse(-14, 12, 10, 5, 0.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(6, 10); g.lineTo(10, 18); g.lineTo(15, 18); g.lineTo(9, 9); g.fill(); // 後ろ足・前足
    g.beginPath(); g.ellipse(10, -5, 11, 8, 0.2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6aa84a'; g.beginPath(); g.arc(9, -12, 5, 0, Math.PI * 2); g.fill(); // 頭・目のでっぱり
    g.fillStyle = '#e8d070'; g.beginPath(); g.arc(10, -13, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1c1618'; g.beginPath(); g.ellipse(10.5, -13, 1.2, 2.2, 0, 0, Math.PI * 2); g.fill(); // 目
    g.fillStyle = 'rgba(30,50,20,.5)'; for (const [x, y] of [[-10, -2], [-3, 6], [-14, 6]]) { g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill(); } // せなかのもよう
    if (puff) { g.fillStyle = '#e8e0b0'; g.beginPath(); g.arc(15, 4, 6.5, 0, Math.PI * 2); g.fill(); } })));
  /** @type {{m:any, root:any, y:number, w:number, ph:number, chick?:number}[]} */ let hens = [];
  const chickTex = [1, -1].map((dir) => texOf(softCritter(48, 44, (g) => { g.translate(24, 24); g.scale(dir, 1); // ひよこ（横向き。黄色い丸い体と頭、だいだいのくちばし）
    g.strokeStyle = '#d0902a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, 9); g.lineTo(-3, 17); g.moveTo(3, 9); g.lineTo(4, 17); g.stroke();
    g.fillStyle = '#f6d64a'; g.beginPath(); g.ellipse(-2, 3, 11, 9, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(8, -6, 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(170,120,30,.6)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(-2, 3, 11, 9, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(8, -6, 7, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8862a'; g.beginPath(); g.moveTo(14, -7); g.lineTo(19, -5); g.lineTo(14, -3); g.closePath(); g.fill(); g.fillStyle = '#1c1618'; g.beginPath(); g.arc(10, -7, 1.2, 0, Math.PI * 2); g.fill(); })));
  const henTex = [false, true].map((peck) => [1, -1].map((dir) => texOf(softCritter(80, 64, (g) => { g.translate(40, 34); g.scale(dir, 1); // めんどり（茶色。白では草と土の上でとけた。横向き。dir：1＝右向き、-1＝左向き。peck：首を下げてつつく）
    g.strokeStyle = '#c89a3a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-3, 12); g.lineTo(-4, 26); g.moveTo(5, 12); g.lineTo(6, 26); g.stroke(); // 足
    g.fillStyle = '#4a2a1a'; g.beginPath(); g.moveTo(-22, -12); g.quadraticCurveTo(-30, -2, -18, 4); g.closePath(); g.fill(); // しっぽ
    g.fillStyle = '#a8603a'; g.beginPath(); g.ellipse(-2, 2, 19, 13, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(120,100,80,.55)'; g.lineWidth = 1.5; g.stroke(); // 体
    g.strokeStyle = 'rgba(150,130,110,.6)'; g.beginPath(); g.arc(-4, 1, 8, 0.3, 2.4); g.stroke(); // 羽のすじ
    const hx = peck ? 18 : 13, hy = peck ? 10 : -13; g.fillStyle = '#c07a48'; g.beginPath(); g.moveTo(9, -4); g.lineTo(hx - 2, hy + 4); g.lineTo(hx + 4, hy + 2); g.lineTo(14, 2); g.closePath(); g.fill(); // 首
    g.beginPath(); g.arc(hx, hy, 6.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(120,100,80,.55)'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#d43a2a'; g.beginPath(); g.arc(hx - 2, hy - 6, 2.6, 0, Math.PI * 2); g.arc(hx + 1.5, hy - 6.5, 2.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(hx + 3, hy + 6, 1.8, 2.6, 0, 0, Math.PI * 2); g.fill(); // とさか・肉ぜん
    g.fillStyle = '#e8a428'; g.beginPath(); g.moveTo(hx + 5, hy - 1.5); g.lineTo(hx + 11, hy + 1); g.lineTo(hx + 5, hy + 2.5); g.closePath(); g.fill(); g.fillStyle = '#1c1618'; g.beginPath(); g.arc(hx + 1.5, hy - 1, 1.3, 0, Math.PI * 2); g.fill(); }))));
  /** @type {{g:any, root:any, ph:number, near?:boolean}[]} */ let catEyes = []; const eyeV = new THREE.Vector3();
  /** @type {{sp:any, root:any, h:number, ph:number, s?:number}[]} */ let cabbageWhites = [];
  const treeLeafTex = texOf(canvas(32, 32, (g) => { g.translate(16, 16); g.rotate(-0.5); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(0, -9, 12, 0); g.quadraticCurveTo(0, 9, -12, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.stroke(); })); // 木の葉（白で描いて色をかける）
  /** @type {{pv:any, pm:any, root:any, ph:number, c:number}[]} */ let papers = [];
  const paperTex = texOf(canvas(68, 84, (g, w, h) => { g.fillStyle = '#efe4c8'; g.fillRect(2, 2, w - 4, h - 4); g.strokeStyle = 'rgba(120,90,50,.5)'; g.lineWidth = 1.5; g.strokeRect(2, 2, w - 4, h - 4); // はり紙（字の線と、上の赤いピン）
    g.fillStyle = 'rgba(70,50,30,.55)'; for (let i = 0; i < 6; i++) g.fillRect(10, 18 + i * 10, (i === 0 ? 30 : 48) - (i * 7) % 13, 2.4); g.fillStyle = '#b03a2a'; g.beginPath(); g.arc(w / 2, 7, 3.4, 0, Math.PI * 2); g.fill(); }));
  /** @type {{sp:any, root:any, w:number, y:number, ph:number}[]} */ let dragonflies = [];
  const dragonflyTex = texOf(softCritter(64, 64, (g) => { g.translate(32, 32); // トンボ（上から少しななめに見た形・右向き。細い体、すきとおった4枚の羽、大きな目）
    g.fillStyle = 'rgba(220,235,245,.55)'; g.strokeStyle = 'rgba(120,140,160,.6)'; g.lineWidth = 0.8;
    for (const [x, a] of [[4, -1.25], [4, 1.25], [-2, -1.6], [-2, 1.6]]) { g.save(); g.translate(x, 0); g.rotate(a); g.beginPath(); g.ellipse(0, -11, 3.6, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); } // 羽
    g.strokeStyle = '#2e5a8a'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-24, 1); g.stroke(); // 体（青）
    g.fillStyle = '#3a6ea0'; g.beginPath(); g.ellipse(6, 0, 5, 3.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e3248'; g.beginPath(); g.arc(12, -2, 2.6, 0, Math.PI * 2); g.arc(12, 2, 2.6, 0, Math.PI * 2); g.fill(); })); // 胸・目
  /** @type {{sp:any, root:any, w:number, h:number, ph:number, at?:number[]}[]} */ let rosePetals = [];
  /** @type {{m:any, root:any, wall:any, p0:Float32Array, ph:number, still:boolean}[]} */ let ivies = []; /** @type {any} */ let ivyTex = null;
  // 王道の奥の川の舟（2026-12-11 779-550・コードの絵のつなぎ）：遠景の絵の川の上を、帆の小舟が2そう、ゆっくり行き来する。遠い所ほど小さい。夜は舟のへさきに小さな灯り
  const RIVER_PATH = [[0.782, 0.752], [0.82, 0.767], [0.86, 0.783], [0.9, 0.802], [0.953, 0.806]]; // 絵の中の川の流れ（左から・上からの割合。水面の線）
  const boatTex = [1, -1].map((dir) => texOf(canvas(BOAT_W, BOAT_H, (g) => boatArt(g, dir)))), glitterTex = [5, 23].map((sd) => texOf(canvas(128, 48, (g) => glitterArt(g, sd)))), rippleGlowTex = [4, 9].map((sd) => texOf(canvas(128, 48, (g) => ripplesArt(g, sd)))); // 絵は river-art.js（779-588）
  const BOAT_RUN = 80, BOAT_GAP = 14; // 片道の秒数と、つぎに出るまでの間
  /** @type {{m:any, l:any, mesh:any, root:any, w:number, h:number, ph:number}[]} */ let riverBoats = [];
  /** @type {{m:any, root:any, x0:number, dw:number, ph:number}[]} */ let doorShades = [];
  const figShadeTex = texOf(canvas(48, 128, (g) => { // 人の影：ぼんやりした頭と肩と体（ふちはぼかす）
    g.filter = 'blur(2.5px)' /* 5px ではうすく、ぼやけて人に見えなかった */; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(24, 30, 9, 11, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(6, 128); g.bezierCurveTo(4, 70, 10, 48, 24, 46); g.bezierCurveTo(38, 48, 44, 70, 42, 128); g.fill();
  }));
  function updateDoorShades(/** @type {number} */ now) {
    if (doorShades.length && doorShades[0].root !== root) doorShades = doorShades.filter((q) => q.root === root);
    for (const q of doorShades) { // 17 秒に1回、3.5 秒で左から右（次は右から左）へ
      const T = 17, tt = now + q.ph, t = ((tt % T) + T) % T, k = t / 3.5, dir = Math.floor(tt / T) % 2 ? -1 : 1;
      const on = k < 1 ? Math.min(1, k * 5, (1 - k) * 5) : 0; q.m.visible = on > 0; if (!on) continue;
      q.m.position.x = q.x0 + dir * (k - 0.5) * q.dw * 0.8; /* 1.5 では戸口より広く、ほとんど壁のうしろを通った */ q.m.material.opacity = (DAY ? 0.6 : 0.9) * on; /* 0.42 では、ぼかした影がうすすぎて見えなかった */
    }
  }
  function updateRiverBoats(/** @type {number} */ now) {
    if (riverBoats.length && riverBoats[0].root !== root) riverBoats = riverBoats.filter((q) => q.root === root);
    for (const q of riverBoats) {
      const T = BOAT_RUN + BOAT_GAP, c = quietMotion() ? 0.3 * BOAT_RUN + q.ph * 0.4 : now + q.ph, n = Math.floor(c / T), k = (c % T) / BOAT_RUN; // 動きを減らす設定では、とまったまま
      q.m.visible = k < 1; q.l.visible = k < 1 && !DAY; if (k >= 1) continue;
      const left = n % 2 === 1, s = (left ? 1 - k : k) * (RIVER_PATH.length - 1), i = Math.min(RIVER_PATH.length - 2, Math.floor(s)), f = s - i, u = RIVER_PATH[i][0] + (RIVER_PATH[i + 1][0] - RIVER_PATH[i][0]) * f, v = RIVER_PATH[i][1] + (RIVER_PATH[i + 1][1] - RIVER_PATH[i][1]) * f;
      const rep = q.mesh.material.map?.repeat?.y || 1, yb = (1 - v) / rep, hh = 0.7 + 0.6 * (s / (RIVER_PATH.length - 1)); // きらめきと同じ：絵は下をそろえて上を切る
      q.m.material.map = boatTex[left ? 1 : 0]; q.m.scale.set(hh * 1.16 * BOAT_W / BOAT_H, hh * 1.16, 1); q.m.rotation.z = 0.02 * Math.sin(now * 1.1 + q.ph); q.m.material.opacity = Math.min(1, k * 14, (1 - k) * 14);
      q.m.position.set((u - 0.5) * q.w, (yb - 0.5) * q.h, 0.06); q.l.position.set(q.m.position.x + (left ? -1 : 1) * hh * 0.36, q.m.position.y + hh * 0.3, 0.07); q.l.material.opacity = q.m.material.opacity * (0.9 + 0.1 * Math.sin(now * 5 + q.ph));
    }
  }
  /** @type {{m:any, mesh:any, root:any, u:number, v:number, w:number, h:number, ph:number, k:number}[]} */ let riverGlints = []; /* k：明るさ（夜はひかえめ） */
  /** @type {{sw:any, root:any, x:number, z:number, t0:number, near:boolean}[]} */ let shopBells = []; // 店の戸の鈴（779-750）
  const BELL_S = 0.38, BELL_Y = 2.55, BELL_NEAR = 2.3, BELL_T = 3; /* 0.26・1.7 では、画面で 12 画素の点で、戸の前を通っても届かなかった */ // 鈴の大きさ・金具の高さ（戸の枠の上）・近さ（マス）・ゆれる秒
  const bellTex = texOf(canvas(64, 80, (g) => { // 真鍮の鈴（コードで描いた仮の絵）：上に輪、つり鐘の形、下に舌
    g.strokeStyle = '#6a4a18'; g.lineWidth = 4; g.beginPath(); g.arc(32, 10, 6, 0, Math.PI * 2); g.stroke();
    const gr = g.createLinearGradient(10, 0, 54, 0); gr.addColorStop(0, '#8a6420'); gr.addColorStop(0.35, '#f6d878'); gr.addColorStop(0.6, '#d8a83a'); gr.addColorStop(1, '#7a5418'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(32, 15); g.bezierCurveTo(16, 16, 16, 40, 12, 58); g.lineTo(6, 64); g.lineTo(58, 64); g.lineTo(52, 58); g.bezierCurveTo(48, 40, 48, 16, 32, 15); g.fill();
    g.strokeStyle = 'rgba(60,40,10,.8)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#5a4014'; g.beginPath(); g.arc(32, 70, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,250,220,.8)'; g.beginPath(); g.ellipse(24, 36, 3, 10, 0.15, 0, Math.PI * 2); g.fill();
  }));
  /** @type {{ms:{m:any, t0:number}[], root:any, cx:number, cy:number, last:number, lx:number, lz:number, k:number}[]} */ let tubRings = []; // 客室のたらいの水の輪（779-746）
  /** @type {{m:any, root:any, w:number, h:number, ph:number}[]} */ let ladybugs = []; const LADY_S = 0.21; /* 0.2 では王道のかごの上で点にもならなかった */
  const ladyTex = texOf(canvas(96, 96, ladyArt)); // てんとう虫（上から見た形・右向き）。絵は small-life-art.js
  /** @type {{m:any, root:any, x:number, y0:number, y1:number, ph:number}[]} */ let snails = []; const SNAIL_L = 0.4; /* 道しるべのかたつむり（779-403）。部屋より遠い町のカメラなので 0.4。779-410 の書きかえで消えて、昼の道しるべのある町（ノルン広場）の組み立てがとちゅうで止まっていた（2026-12-10 779-425 で直した） */ /** @type {{m:any, root:any, x0:number, x1:number, y:number, ph:number, near?:boolean}[]} */ let pileMice = []; const mouseV = new THREE.Vector3(); // まきの山のねずみ（779-404）。絵は家のねずみの右向き const SNAIL_L = 0.4; // 道しるべのかたつむり（779-403）。部屋より遠い町のカメラなので 0.4
  const snailTex = texOf(softCritter(64, 40, (g) => { // かたつむり（右が頭）：うすい灰茶の体、茶色のうずまきのから、2本の目のつの
    g.fillStyle = '#b8a890'; g.beginPath(); g.moveTo(4, 34); g.quadraticCurveTo(30, 30, 50, 30); g.quadraticCurveTo(60, 30, 60, 24); g.quadraticCurveTo(58, 34, 50, 36); g.lineTo(6, 37); g.closePath(); g.fill(); // 体
    g.strokeStyle = '#8a7a64'; g.lineWidth = 2; g.lineCap = 'round'; for (const [x, y] of [[57, 8], [61, 11]]) { g.beginPath(); g.moveTo(56, 25); g.lineTo(x, y); g.stroke(); g.fillStyle = '#5a4a38'; g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); } // つの
    g.fillStyle = '#a0683a'; g.beginPath(); g.arc(28, 20, 15, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#6a3e1e'; g.lineWidth = 2.4; g.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.42, r = 13 - k * 0.31; const x = 28 + Math.cos(a) * r, y = 20 + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); // から（うずまき）
    g.fillStyle = 'rgba(255,240,210,.55)'; g.beginPath(); g.ellipse(22, 12, 5, 3, -0.5, 0, Math.PI * 2); g.fill(); // からのつや
  }));
  /** @type {{pm:any, rg:any, gl:any, dr?:any, y0?:number, root:any, ph:number}[]} */ let puddles = [];
  const puddleTex = texOf(canvas(128, 64, (g) => { // 水たまり：ふちがやわらかい横長の形（いくつかの楕円をかさねる）。上のほうが明るい（空のうつりこみ）
    for (const [x, y, rx, ry] of [[60, 34, 46, 20], [86, 30, 30, 15], [40, 38, 26, 13]]) { const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rx, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, 10, 0, 54); sh.addColorStop(0, 'rgba(255,255,255,0.6)'); sh.addColorStop(1, 'rgba(90,100,120,0.5)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 64); }));
  const squirrelTex = texOf(softCritter(48, 64, (g) => { // リス（779-440）：幹に頭を上にしてはりついた横向き。上が頭（右向き）、左に大きくまいたふさふさのしっぽ
    g.fillStyle = '#a0562a'; g.beginPath(); g.moveTo(22, 46); g.bezierCurveTo(2, 50, 0, 20, 12, 12); g.bezierCurveTo(18, 8, 22, 18, 16, 22); g.bezierCurveTo(10, 28, 12, 40, 24, 40); g.fill(); // しっぽ
    g.fillStyle = '#c87038'; g.beginPath(); g.moveTo(20, 44); g.bezierCurveTo(6, 46, 5, 24, 13, 16); g.bezierCurveTo(9, 28, 12, 38, 22, 38); g.fill(); // しっぽの明るいふち
    g.fillStyle = '#b05e2c'; g.beginPath(); g.ellipse(28, 36, 7, 12, 0.1, 0, Math.PI * 2); g.fill(); // 体
    g.fillStyle = '#ead2b0'; g.beginPath(); g.ellipse(32, 36, 3, 8, 0.1, 0, Math.PI * 2); g.fill(); // おなか
    g.fillStyle = '#b05e2c'; g.beginPath(); g.ellipse(30, 20, 6.5, 6, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(27, 15); g.lineTo(28, 8); g.lineTo(31, 14); g.fill(); // 頭と耳
    g.beginPath(); g.ellipse(36, 22, 3.5, 2.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1a120c'; g.fillRect(31, 18, 2.2, 2.2); g.fillRect(38.5, 21.5, 1.6, 1.4); // 鼻先・目・鼻
    g.strokeStyle = '#7a4020'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(33, 30); g.lineTo(37, 32); g.moveTo(31, 46); g.lineTo(36, 50); g.stroke(); // 前足・うしろ足
  }));
  const peckerTex = texOf(canvas(120, 168, peckerArt)); // キツツキ（779-439）：幹に縦にとまった横向き。左がくちばし（幹の側）。絵は small-life-art.js
  const dogTex = [0, 1].map((up) => texOf(softCritter(72, 44, (g) => { // 村の犬（779-441）：横向きにふせた小さな茶色い犬。up：0＝あごを前足にのせて眠る、1＝頭を上げる（しっぽは別の絵）
    g.fillStyle = '#9a6a3c'; g.beginPath(); g.ellipse(40, 32, 22, 9, 0, 0, Math.PI * 2); g.fill(); // 体
    g.fillStyle = '#e8d6b4'; g.beginPath(); g.ellipse(36, 38, 14, 4, 0, 0, Math.PI * 2); g.fill(); // おなかと胸の白
    g.fillStyle = '#8a5c32'; g.beginPath(); g.ellipse(14, 40, 10, 3.2, 0, 0, Math.PI * 2); g.fill(); // 前足
    const hy = up ? 16 : 30, hx = up ? 16 : 12; if (up) { g.fillStyle = '#9a6a3c'; g.beginPath(); g.moveTo(12, 20); g.quadraticCurveTo(14, 30, 18, 38); g.lineTo(38, 32); g.quadraticCurveTo(27, 25, 24, 16); g.fill(); } /* 首（779-584：頭だけ浮いていた） */ g.fillStyle = '#9a6a3c'; g.beginPath(); g.ellipse(hx, hy, 9, 8, 0, 0, Math.PI * 2); g.fill(); // 頭
    g.beginPath(); g.ellipse(hx - 8, hy + 2.5, 5, 3.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e1610'; g.beginPath(); g.arc(hx - 12.5, hy + 1.5, 1.8, 0, Math.PI * 2); g.fill(); // 鼻先・鼻
    g.fillStyle = '#6a4424'; g.beginPath(); g.ellipse(hx + 4, hy - 1, 3.4, 7, 0.5, 0, Math.PI * 2); g.fill(); // たれ耳
    g.strokeStyle = '#1e1610'; g.lineWidth = 1.6; g.beginPath(); if (up) { g.arc(hx - 3, hy - 2, 1.5, 0, Math.PI * 2); g.fillStyle = '#1e1610'; g.fill(); } else { g.moveTo(hx - 5, hy - 2); g.quadraticCurveTo(hx - 3, hy, hx - 1, hy - 2); g.stroke(); } // 目（眠っているときは線）
  })));
  const dogTailTex = texOf(softCritter(24, 12, (g) => { g.strokeStyle = '#8a5c32'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, 8); g.quadraticCurveTo(12, 9, 21, 3); g.stroke(); })); // しっぽ：左はしがつけね
  const lizardTex = critterArt(texOf(canvas(40, 64, (g) => { // 壁のトカゲ（779-436）：壁にはりついた、上向きのトカゲ。頭・胴・4本の足・長いしっぽ
    g.strokeStyle = '#3e6a1e'; g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 40); g.bezierCurveTo(20, 50, 12, 54, 16, 62); g.stroke();
    g.lineWidth = 2.4; for (const [x0, y0, x1, y1, x2, y2] of [[17, 22, 9, 20, 7, 14], [23, 22, 31, 20, 33, 14], [17, 36, 9, 38, 8, 44], [23, 36, 31, 38, 32, 44]]) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); }
    g.fillStyle = '#4c8a22'; g.beginPath(); g.ellipse(20, 30, 5.2, 11, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(20, 13, 4.4, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#9ac850'; g.beginPath(); g.ellipse(20, 29, 2.2, 8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e1a14'; g.fillRect(16.5, 11, 1.6, 1.6); g.fillRect(21.9, 11, 1.6, 1.6);
  })), 'gecko_wall', [0, 0, 40, 64]);
  const dropTex = texOf(canvas(22, 32, (g) => { g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.moveTo(11, 2); g.bezierCurveTo(13, 10, 20, 16, 20, 22); g.arc(11, 22, 9, 0, Math.PI); g.bezierCurveTo(2, 16, 9, 10, 11, 2); g.fill(); g.fillStyle = 'rgba(255,255,255,1)'; g.beginPath(); g.ellipse(8, 21, 2, 3.4, 0, 0, Math.PI * 2); g.fill(); })); // 井戸の石のふちのしずく（779-427）。下が丸く上がとがった形、左に光
  const rippleTex = texOf(canvas(128, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.beginPath(); g.ellipse(64, 32, 56, 26, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 0.5; g.lineWidth = 2; g.beginPath(); g.ellipse(64, 32, 38, 17, 0, 0, Math.PI * 2); g.stroke(); })); // 波の輪（ふたえ）
  const tubRingTex = texOf(canvas(128, 64, (g) => { g.lineWidth = 12; g.strokeStyle = 'rgba(70,88,104,0.75)'; g.beginPath(); g.ellipse(64, 33, 54, 24, 0, 0, Math.PI * 2); g.stroke(); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(64, 30, 52, 22, 0, 0, Math.PI * 2); g.stroke(); })); // たらいの水の輪（779-746）：うすい水色の水の上では白い輪だけだと見えないので、濃い影の輪に白い光の輪をのせる
  const beeTex = [0, 1].map((f) => texOf(softCritter(40, 30, (g) => { // みつばち（コードの絵のつなぎ）：黄色い丸い体に黒いしま2本、白くすける羽（f で上下）。右向き
    g.fillStyle = 'rgba(235,245,255,0.85)'; g.beginPath(); g.ellipse(17, f ? 7 : 10, 6, 4, f ? -0.5 : -0.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(23, f ? 8 : 11, 5, 3.5, f ? 0.4 : 0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2b81c'; g.beginPath(); g.ellipse(20, 18, 10, 7, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a2018'; g.fillRect(15, 11.5, 3, 13); g.fillRect(21, 11.5, 3, 13); g.beginPath(); g.arc(30, 17, 4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(10, 18); g.lineTo(6, 19.5); g.lineTo(10, 21); g.fill(); })));
  const bubbleTex = texOf(canvas(32, 32, (g) => { g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2.4; g.beginPath(); g.arc(16, 18, 11, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(11, 12, 3, 2, -0.6, 0, Math.PI * 2); g.fill(); })); // あわ：白いふちと、左上の小さな光
  const webTex = texOf(canvas(96, 96, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 1.3; const cx = 60, cy = 30, sp = 8; // くもの巣：右上の点から放射状の糸8本と、たるんだ横糸の輪5つ（すみに張った形）
    const ang = Array.from({ length: sp }, (_, i) => -0.3 + i * (Math.PI * 1.25) / (sp - 1)); for (const a of ang) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a + 1.2) * 46, cy + Math.sin(a + 1.2) * 46); g.stroke(); }
    for (let r = 9; r <= 42; r += 8) { g.beginPath(); ang.forEach((a, i) => { const x = cx + Math.cos(a + 1.2) * r, y = cy + Math.sin(a + 1.2) * r; if (i) { const pa = ang[i - 1] + 1.2, mx = cx + Math.cos((a + pa) / 2 + 1.2 - 1.2) * r * 0.86, my = cy + Math.sin((a + pa) / 2) * r * 0.86; g.quadraticCurveTo(mx, my, x, y); } else g.moveTo(x, y); }); g.stroke(); } }));
  /** 花壇のかざぐるま：[横（花壇の幅の割合）, 棒の高さ（マス）, 羽根の大きさ, 絵] @type {[number, number, number, number][]} */ const PINWHEELS = [[-0.33, 0.78, 0.56, 0], [0.31, 0.62, 0.48, 1]];
  const pinwheelTex = /** @type {[string, string][]} */ ([['#b4766a', '#ddd2bc'], ['#7f98a4', '#cfc096']]).map((c, i) => texOf(canvas(256, 256, (g) => pinwheelArt(g, c, 7 + i * 12)))); // くすんだ祭りの色。絵は pinwheel-art.js
  const poleTex = texOf(canvas(8, 64, (g) => { g.fillStyle = '#8a6a4c'; g.fillRect(1, 0, 6, 64); g.fillStyle = 'rgba(60,40,30,0.5)'; g.fillRect(5, 0, 2, 64); }));
  /** @type {{wheel:any, pole:any, root:any, fadeM:any, v:number, t:number, dir:number, wx?:number}[]} */ let pinwheels = []; const pinV = new THREE.Vector3();
  /** @type {{cock:any, root:any, ph:number, fadeM:any, wx:number|undefined}[]} */ let vanes = [];
  /** @type {{m:any, ey:any, tl?:any, root:any, ph:number, bench?:any}[]} */ let roofCats = []; const benchV = new THREE.Vector3(), BENCH_SCARE = 1.4, BENCH_BACK = 3, BENCH_WAIT = 6, BENCH_JUMP = 0.6; // ベンチのねこ（779-402）：人が近づくと飛びおりて消え、はなれて6秒たつともどる
  /** @type {{body:any, tail:any, root:any, ph:number}[]} */ let dogs = [];
  /** @type {{m:any, root:any, x0:number, y0:number, ph:number}[]} */ let sackBirds = [];
  /** @type {{m:any, root:any, x0:number, x1:number, ph:number}[]} */ let wallBirds = [];
  /** @type {{m:any, root:any, base:Float32Array, ph:number, still?:boolean}[]} */ let pennants = []; // 塔の小旗（779-617）
  /** @type {{sp:any, root:any, ph:number}[]} */ let cartGlows = []; // 夜の幌馬車の中の灯り（779-612）
  /** @type {{sp:any, root:any, cell:string, ph:number, r:number}[]} */ let fireflies = []; const FF_CELL = 5; // 夜の草むらのホタル（779-606） FF_CELL：何マス四方のます目ごとに2ひきか（779-629：草むらを足して 96 ひき・南の草原の夜 5.6 ミリ秒になったので、4 から 5 へ）
  /** @type {{m:any, root:any, pts:number[][], ph:number}[]} */ let lizards = [];
  /** @type {{m:any, root:any, ph:number, dir:number, lamp?:boolean}[]} */ let roofBirds = []; const GATE_PIGEONS = [[0, 0.1, 342 / 768], [1, 0.9, 342 / 768], [2, 0.92, 190 / 768]]; /* 大門の絵（613×768）：左右の塔の中ほどのでっぱりと、右の塔の上のでっぱり（[番号, 横, 上からの高さ]）。てっぺんの胸壁はふつうのカメラでは画面の外、下のでっぱりは街灯のかげだった */ const ROOF_CAT_FOOT = 0.42, BENCH_SEAT = 0.54; /* ベンチの絵（bench.webp 512×250）の座る板の上は、下から 0.54 */ // 猫の絵の中心から足もとまで（絵の高さの割合）
  /** @type {{sp:any, root:any, p0:any, ph:number, s?:number, op?:number, up?:any, fadeM?:any}[]} */ let steams = []; const CUP_STEAM = 0.32, CUP_STEAM_OP = 0.7, CUP_STEAM_COLOR = 0x9c968f; /* 杯の湯気：大きさ（鍋の湯気を1として）・濃さ・色 */
  /** @type {{glow:any, sparks:any[], root:any, x0:number, y0:number, z0:number, mw:number, ph:number, rise?:number, uF?:any, bar?:any}[]} */ let ovens = [];
  // キャベツのあおむし（779-727・コードの絵のつなぎ）：台所のキャベツのかごで、まん中のキャベツの上を、あおむしが1匹、体をのびちぢみさせながら
  // ゆっくり右へはい、止まって頭をもたげ、もどってくる（16 秒で1往復）。左右は別に描く（反転しない）。動きをへらす設定では止まっている
  const CAT_GAP = 16, CAT_W = 0.3 /* 0.17 では、キャベツの緑にとけて見えなかった */, CAT_PATH = [0.36, 0.6, 0.29]; // 1往復の秒数・あおむしの長さ（マス）・かごの絵の中ではう所 [左はし, 右はし, 上からの高さ]（絵の幅・高さの割合）
  const catpTex = [1, -1].map((dir) => [0, 1, 2].map((f) => texOf(canvas(64, 32, (g) => { // f：0＝のびる 1＝せなかを丸める 2＝頭をもたげる
    const seg = 6, pts = Array.from({ length: seg }, (_, i) => { const u = i / (seg - 1), x = 8 + u * (f === 1 ? 40 : 48); let y = 24; if (f === 1) y -= Math.sin(u * Math.PI) * 9; if (f === 2 && i === seg - 1) y -= 9; if (f === 2 && i === seg - 2) y -= 4; return [dir > 0 ? x : 64 - x, y]; });
    pts.forEach(([x, y], i) => { const r = i === seg - 1 ? 5.4 : 4.6; g.fillStyle = i % 2 ? '#c8e050' : '#b4d63c' /* キャベツのうす緑より黄みを強く */; g.strokeStyle = '#2a4a14'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke(); });
    const [hx, hy] = pts[seg - 1]; g.fillStyle = '#20301a'; g.beginPath(); g.arc(hx + dir * 2, hy - 1.5, 1.2, 0, Math.PI * 2); g.fill(); // 目
  }))));
  /** @type {{sp:any, root:any, w:number, sh:number, z:number, ph:number}[]} */ let caterpillars = [];
  /** @type {{sp:any, root:any, x0:number, y0:number, z0:number, ph:number}[]} */ let herbLeaves = []; // 干した薬草の落ち葉（779-445）
  /** @type {{piv:any, root:any, cx:number, cy:number, amp:number, t0:number, near:boolean}[]} */ let rockers = [];
  /** @type {{m:any, root:any, cx:number, cy:number, t0:number, near:boolean, x0:number, y0:number, R:number, side:number}[]} */ let apples = [];
  function updateApples(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now) { // 落ちる→2回はねる→外へころがる→しばらくして消える
    if (apples.length && apples[0].root !== root) apples = apples.filter((q) => q.root === root);
    for (const a of apples) {
      let near = false; for (const p of Object.values(place)) if (p.walk && Math.hypot(p.x + 0.5 - a.cx, p.y + 0.5 - a.cy) < 2.2) { near = true; break; }
      if (near && !a.near && now - a.t0 > 16) a.t0 = now; a.near = near;
      const t = now - a.t0; a.m.visible = t < 13; if (t >= 13) continue;
      const G = 9, T = Math.sqrt(2 * (a.y0 - a.R) / G), hop = (/** @type {number} */ q, /** @type {number} */ d, /** @type {number} */ h) => q > 0 && q < d ? 4 * h * (q / d) * (1 - q / d) : 0;
      const y = t < T ? a.y0 - G / 2 * t * t : a.R + hop(t - T, 0.36, 0.15) + hop(t - T - 0.36, 0.2, 0.045), k = 1 - Math.exp(-1.7 * Math.max(0, t - T)), dx = 0.75 * k;
      a.m.position.set(a.x0 + a.side * dx, y, 0.03 + 0.45 * k); a.m.rotation.z = -a.side * dx / a.R; a.m.material.opacity = Math.min(1, (13 - t) / 2); // 木が透けていても、落ちたりんごは見せる
    }
  }
  /** @type {{ball:any, thread:any, root:any, r:number, from:number[], z:number, a:number, b:number, at:number, go:number, t0:number, cx:number, cy:number, near:boolean}[]} */ let yarns = [];
  const YARN_SEC = 1.5, YARN_NEAR = 2; // 人のかげにかくれる前に転がりだす
  const threadGeo = (() => { // 床の糸：長さ1の、ゆるく波うつ細い帯。毛糸玉までの長さに合わせてのばす
    const n = 24, v = [], ix = [], nm = [];
    for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(u * 9.4) * 0.05 * Math.sin(u * Math.PI); v.push(u, 0, w - 0.009, u, 0, w + 0.009); nm.push(0, 1, 0, 0, 1, 0); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); q.setIndex(ix); return q;
  })();
  /** @type {{m:any, root:any, x0:number, cx:number, cy:number, t0:number, near:boolean}[]} */ let rollers = [];
  /** @type {{uA:any, root:any, cx:number, cy:number, t0:number, near:boolean, amp?:number, idle?:number, r?:number, tip?:boolean, flame?:number}[]} */ let clothes = []; const CLOTH_SWING = 0.12; // 洋服かけの服のゆれ（マス）
  /** @type {{u:any, root:any, cx:number, cy:number, hw:number}[]} */ let pushers = []; let pushT = 0;
  /** @type {{root:any, n:number, motes:{sp:any, dx:number, dz:number, dl:number, s:number}[]}|null} */ let creak = null; const CREAK_MAPS = /^silver-deer-1f$/, CREAK_GAP = 17, CREAK_N = 12, CREAK_FALL = 2.6; // 2階の足音で天井から落ちるほこり：出す地図・間かく（秒）・粒の数・落ちる秒数
  const LAMP_MOTH_W = 0.26, LAMP_MOTH_R = 0.55 /* 0.42 ではランプのかさの絵にかくれた */, LAMP_MOTH_COLOR = 0x8a7458; // 吊りランプの蛾：大きさ・輪の半径（マス）・色（明るい色はランプの光ににじんで消える）
  /** @type {{piv:any, root:any, ph:number, sp2:number, ax:number, cx:number, cz:number, kick:number, near:boolean, moth?:any}[]} */ let lampSwings = []; /** @type {{piv:any, root:any, gears:{m:any, n:number, phi:number}[]}|null} */ let pendulum = null; const LAMP_SWING = 0.03, LAMP_KICK = 0.06;
  /** @type {{m:any, root:any, h:number, at:any, both:boolean, dir:number, ph:number, env:number, kick:number, near:boolean, v:number}[]} */ let flames = []; const FLAME_NEAR = 2.8;
  const flameTex = texOf(canvas(32, 64, (g) => { const drop = (/** @type {number} */ w, /** @type {number} */ top, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.moveTo(16, top); g.bezierCurveTo(16 + w * 0.5, top + (62 - top) * 0.4, 16 + w, 62 - w * 1.1, 16 + w * 0.55, 60); g.quadraticCurveTo(16, 64, 16 - w * 0.55, 60); g.bezierCurveTo(16 - w, 62 - w * 1.1, 16 - w * 0.5, top + (62 - top) * 0.4, 16, top); g.fill(); }; drop(15, 1, '#f08a2c'); drop(11, 14, '#ffc257'); drop(6, 30, '#fff3cf'); }));
  /** 家と店の壁の灯り（lamp_wall）と、卓のろうそく（candle）の炎（2026-12-07 自動改善）：絵の炎の上に重ねて、ゆらゆらさせる。絵と同じ面に置く（手前に浮かせると、斜めから見たとき絵の炎とずれて2つに見える）。
   * h＝炎の大きさのもと・x,y＝絵のまん中から炎の根もとまで・both＝通った人と反対の側へなびく（なければいつも右＝部屋の内側） @param {any} pic @param {number} h @param {number} x @param {number} y @param {any} rt @param {boolean} [both] */
  /** 飾りの動きの見はり（779-556）。1つでまちがいが起きても、ほかの絵は描きつづける */ const fxGuard = createGuard({ warn: (name, e) => console.error('[飾りのまちがい]', name, e) });
  const CAMP_FLAME = 1.05; // たき火の炎の高さ（マス。人の背は約2.5）
  const addFlame = (pic, h, x, y, rt, both = false) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flameTex, fog: false, depthWrite: false, transparent: true }));
    m.material.color.setRGB(2.2, 1.8, 1.3); m.renderOrder = 2; // にじみの光のあとに、光より明るく描く（暗いと炎が沈んで見える）
    m.position.set(x, y, 0.006); pic.add(m);
    const q = { m, root: rt, h, at: /** @type {any} */ (null), both, dir: 1, ph: flames.length * 2.3, env: 0, kick: 0, near: false, v: 1 }; flames.push(q); return q;
  };
  function updateFlames(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {number} */ now, /** @type {number} */ dt) { // ふだんは小さくゆらぐ。人がそばを歩くと、根もとはそのままで先がなびき、またまっすぐ立つ（座っている客では、なびかない）
    if (flames.length && flames[0].root !== root) flames = flames.filter((q) => q.root === root);
    for (const q of flames) {
      q.at ??= root.worldToLocal(q.m.getWorldPosition(new THREE.Vector3()));
      let near = false, dir = q.dir; for (const p of Object.values(place)) { const dx = p.x + 0.5 - q.at.x; if (p.walk && Math.hypot(dx, p.y + 0.5 - q.at.z) < FLAME_NEAR) { near = true; if (q.both) dir = dx > 0 ? -1 : 1; } }
      if (near && !q.near) { q.env = 1; if (q.kick < 0.2) q.dir = dir; } q.near = near; q.env *= Math.exp(-dt * 1.1); q.kick += (q.env - q.kick) * Math.min(1, dt * 9);
      const n = Math.sin(now * 5.3 + q.ph) * 0.6 + Math.sin(now * 8.9 + q.ph * 2.1) * 0.4, k = q.kick;
      const w = q.h * 0.06, top = q.h * 0.24 * (1 + n * 0.1 - k * 0.2), lean = q.h * (q.dir * k * (0.13 + 0.05 * Math.sin(now * 13)) + n * 0.016), P = q.m.geometry.attributes.position;
      P.setXY(0, lean - w, top); P.setXY(1, lean + w, top); P.setXY(2, -w, 0); P.setXY(3, w, 0); P.needsUpdate = true;
      q.v = 1 - k * (0.3 + 0.15 * Math.sin(now * 17)) + n * 0.03;
    }
  }
  const HOME_CUP = [0.85, 1.0, 0.26]; // 家の食卓の杯：座る人からの横の遠さ・天板の高さ・杯の大きさ（マス）
  const SIT_LEAN = 0.2; // 食卓のしぐさの、いちばん深い傾き（ラジアン）
  function updateSitters(/** @type {number} */ now) { // 座っている客・住人の息（2026-12-07 自動改善）：立っている人と同じ小さな息。座面の高さを動かさず、上の体だけがのびて見える
    const L = npcHinges.map((h) => h.userData.sit).filter(Boolean); if (!L.length) return;
    if (L[0].mate === undefined) tablePairs(L).forEach((m, i) => { L[i].mate = m; L[i].side = m < 0 ? -1 : L[i].dir === 'right' ? 0 : 1; L[i].ph = m < 0 ? L[i].x * 3.7 + L[i].z : Math.min(L[i].x, L[m].x) * 2.9 + L[i].z; }); // 同じ卓の二人は、同じ時間割で
    const quiet = quietMotion();
    for (const q of L) { // 息と、食卓のしぐさ（向かい合う二人は話す・うなずく・笑う。ひとりの客は皿のほうへかがむ。2026-12-11 779-546）。腰（座面）を軸に、向いているほうへ傾ける
      const g = quiet ? null : tableTalk(now + q.ph, q.side), b = breathe(q.am, true, now, q.id) + (g ? g.shake * 0.02 * Math.sin(now * 21 + q.side) : 0), r = (q.y0 - q.seat) * b, k = g ? g.lean * SIT_LEAN : 0, side = q.dir === 'right' ? -1 : q.dir === 'left' ? 1 : 0, rz = side * k, rx = side ? 0 : (q.dir === 'up' ? -1 : 1) * k;
      q.sm.scale.y = b; q.sm.rotation.set(rx, 0, rz); q.sm.position.set(-Math.sin(rz) * r, q.seat + Math.cos(rz) * Math.cos(rx) * r, Math.sin(rx) * r);
    }
  }
  function updateHearths(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {number} */ now) { // 暖炉（2026-12-07 自動改善）：だれかが前を歩くと、薪がぱちっとはぜて、火の粉が8つ飛びちり、火あかりがふっとふくらむ。6秒に1回まで
    for (const f of fires) {
      let near = false; for (const p of Object.values(place)) if (p.walk && Math.hypot(p.x + 0.5 - f.cx, p.y + 0.5 - f.cy) < 3.4) near = true;
      if (near && !f.near && now - f.popT > 6) { f.popT = now; for (const e of f.pops) { e.vx = (Math.random() - 0.5) * 1.5; e.vy = 1.5 + Math.random() * 1.3; e.vz = 0.25 + Math.random() * 0.6; e.s.scale.setScalar(0.11 + Math.random() * 0.06); } }
      f.near = near;
      const t = now - f.popT, k = t < 1.5 ? Math.exp(-t * 3) : 0; f.fire.scale.set(1.4 * (1 + k * 0.35), 1.1 * (1 + k * 0.35), 1);
      if (f.camp) { const c = f.camp, calm = quietMotion(), up = standOf(c.hinge), flee = calm || t > 4 ? 0 : t < 0.35 ? t / 0.35 : 0.5 + 0.5 * Math.cos((t - 0.35) / 3.65 * Math.PI), fl = calm ? 0 : Math.sin(now * 11.3) * Math.sin(now * 6.7) * 0.5 + Math.sin(now * 2.3) * 0.5;
        c.pool.material.opacity = up * (0.34 + 0.05 * fl + k * 0.2);
        for (const m of c.moths) { const q = calm ? m.ph : now * m.w + m.ph, r = m.r * (1 + flee * 1.5); m.sp.position.set(Math.cos(q) * r + Math.sin(q * 3.3) * 0.08, m.y + Math.sin(q * 1.7) * 0.16 + flee * 0.5, 0.16 + Math.sin(q) * r * 0.5); m.sp.scale.set(0.24 * (calm ? 0.8 : 0.35 + 0.65 * Math.abs(Math.sin(now * 24 + m.ph))), 0.24, 1); m.sp.material.opacity = 0.95 * up; }
      }
      for (const e of f.pops) { e.s.visible = t < 1.4; if (e.s.visible) { e.s.position.set(e.vx * t, Math.max(0.04, 0.4 + e.vy * t - 2.6 * t * t), 0.3 + e.vz * t); e.s.material.opacity = Math.min(1, (1.4 - t) * 2.5); } }
    }
  }
  function updateLampSwing(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, /** @type {number} */ dt) { // ふだんは小さく。人が真下を通ると、風でふわっと少し大きくゆれて、ゆっくりもとにもどる
    if (pendulum) { if (pendulum.root !== root) pendulum = null; else { pendulum.piv.rotation.z = Math.sin(now * Math.PI / 1.5) * 0.12;
      const t = now / 1.5 + 0.5, a = -(Math.floor(t) % 96 + Math.min(1, t % 1 * 1.5 / 0.18)) * Math.PI / 24; // 振れきったときに、こつんと半歯。となりは歯がかみ合うように逆へ回る
      for (const g of pendulum.gears) g.m.rotation.z = Number.isNaN(g.phi) ? a : g.phi + Math.PI + Math.PI / g.n - (a - g.phi) * 24 / g.n; } } // 振り子：片道1.5秒
    if (lampSwings.length && lampSwings[0].root !== root) lampSwings = lampSwings.filter((q) => q.root === root);
    for (const q of lampSwings) {
      let near = false; for (const p of Object.values(place)) if (Math.hypot(p.x + 0.5 - q.cx, p.y + 0.5 - q.cz) < 1.1) near = true;
      if (near && !q.near) q.kick = 1; q.near = near; q.kick *= Math.exp(-dt * 0.6);
      const a = (LAMP_SWING + LAMP_KICK * q.kick) * Math.sin(now * q.sp2 * 2 + q.ph);
      q.piv.rotation.z = a * q.ax; q.piv.rotation.x = a * (1 - q.ax) * 0.8;
      if (q.moth) { const M = q.moth, t = now * 2.1 + q.ph, bump = Math.max(0, Math.sin(now * 0.7 + q.ph)) ** 8, r = LAMP_MOTH_R * (1 - 0.65 * bump); // 輪をかく。bump のときガラスにこつんと寄る
        M.sp.position.set(Math.cos(t) * r, M.y + 0.08 + Math.sin(t * 1.7) * 0.12, Math.sin(t) * r * 0.4 + 0.3 /* いつもランプの板より手前 */); M.sp.material.rotation = Math.sin(now * 23) * 0.35; M.sp.scale.set(LAMP_MOTH_W * (0.7 + 0.3 * Math.abs(Math.sin(now * 26))), LAMP_MOTH_W, 1); } // 羽ばたき：横はばがせわしなくのびちぢみ
    }
    // 2階の足音（779-709）：銀鹿亭の1階で、CREAK_GAP 秒に1回、2階をだれかが歩いて、天井の板のすきまから細かいほこりがランプの灯りの中をぱらぱら落ち、そのランプが少しゆれる
    if (CREAK_MAPS.test(map?.id || '') && lampSwings.length && !quietMotion()) {
      if (!creak || creak.root !== root) { creak = { root, n: -1, motes: Array.from({ length: CREAK_N }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0xffe2b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.visible = false; root.add(sp); return { sp, dx: ((i * 0.618) % 1 - 0.5) * 1.4, dz: ((i * 0.382) % 1 - 0.5) * 0.8, dl: (i % 4) * 0.25, s: 0.11 + (i % 3) * 0.03 /* 0.07 は奥のランプのそばで小さすぎた */ }; }) }; }
      const k = Math.floor(now / CREAK_GAP), u = now - k * CREAK_GAP, q = lampSwings[(k * 3) % lampSwings.length];
      if (k !== creak.n && u < 0.5) { creak.n = k; q.kick = Math.max(q.kick, 0.7); } // 足音の真下のランプがゆれる
      for (const m of creak.motes) { const v = (u - m.dl) / CREAK_FALL, on = v > 0 && v < 1; m.sp.visible = on; if (!on) continue; // 天井から、ゆらゆらと 1.6 下へ
        m.sp.position.set(q.cx + m.dx + 0.12 * Math.sin(v * 9 + m.dx * 7), q.piv.position.y - 0.05 - v * 1.6, q.cz + m.dz); m.sp.scale.setScalar(m.s); m.sp.material.opacity = Math.min(1, v / 0.1) * (1 - v); }
    } else if (creak) for (const m of creak.motes) m.sp.visible = false;
  }
  function updateRockers(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now) { // ゆり椅子：人がそばへ来たときに一度押されたようにゆれ、4秒ほどで止まる
    // 下の3つは、歩いている人にだけ動く（2026-12-07：せまい部屋では仲間が最初からそばに立っていて、通っても「来た」にならず動かなかった）
    if (rockers.length && rockers[0].root !== root) rockers = rockers.filter((q) => q.root === root);
    for (const r of rockers) {
      let near = false; for (const p of Object.values(place)) { if (p.walk && Math.hypot(p.x + 0.5 - r.cx, p.y + 0.5 - r.cy) < 1.6) { near = true; break; } }
      if (near && !r.near && now - r.t0 > 3) { r.amp = 0.3; r.t0 = now; } r.near = near; // 正面から見る絵なので、前後のかたむきだけでは見えにくい。少しだけ左右にも傾ける
      const t = now - r.t0, a = r.amp * Math.exp(-0.55 * t), s = Math.sin(t * 3.9); r.piv.rotation.x = a * s; r.piv.rotation.z = a * 0.15 * s;
    }
    if (yarns.length && yarns[0].root !== root) yarns = yarns.filter((q) => q.root === root);
    for (const q of yarns) {
      const e = 1 - (1 - Math.min(1, Math.max(0, (now - q.t0) / YARN_SEC))) ** 3, k = q.at + (q.go - q.at) * e, x = q.a + (q.b - q.a) * k;
      const near = Object.values(place).some((p) => p.walk && Math.hypot(p.x + 0.5 - q.cx - x, p.y + 0.5 - q.cy) < YARN_NEAR);
      if (near && !q.near && e === 1) { q.at = q.go; q.go = 1 - q.go; q.t0 = now; }
      q.near = near; q.ball.position.set(x, q.r + 0.01, q.z); q.ball.rotation.z = -(x - q.a) / q.r;
      const dx = x - q.from[0], dz = q.z - q.from[1]; q.thread.position.set(q.from[0], 0.03, q.from[1]); q.thread.rotation.y = -Math.atan2(dz, dx); q.thread.scale.set(Math.hypot(dx, dz), 1, 1);
    }
    if (rollers.length && rollers[0].root !== root) rollers = rollers.filter((q) => q.root === root);
    for (const r of rollers) { // 木馬：人がそばへ来たときに一度ころがり、5秒ほどで止まる
      let near = false; for (const p of Object.values(place)) { if (p.walk && Math.hypot(p.x + 0.5 - r.cx, p.y + 0.5 - r.cy) < 1.8) { near = true; break; } }
      if (near && !r.near && now - r.t0 > 3) r.t0 = now; r.near = near;
      const t = now - r.t0, a = Math.exp(-0.7 * t); r.m.position.x = r.x0 + 0.09 * a * (1 - Math.cos(t * 2.8)); r.m.rotation.z = -0.07 * a * Math.sin(t * 2.8);
    }
    if (clothes.length && clothes[0].root !== root) clothes = clothes.filter((q) => q.root === root);
    for (const c of clothes) { // 洋服かけ・壁に下がった物：人がそばへ来たときに一度ゆれ、3秒ほどで止まる
      let near = false; for (const p of Object.values(place)) { if (p.walk && Math.hypot(p.x + 0.5 - c.cx, p.y + 0.5 - c.cy) < (c.r ?? 1.6)) { near = true; if (c.flame && !c.near && now - c.t0 > 2) c.flame = p.x + 0.5 < c.cx ? 1 : -1; break; } }
      if (near && !c.near && now - c.t0 > (c.tip ? 5 : 2)) c.t0 = now; c.near = near;
      if (c.tip) { const u = now - c.t0; c.uA.value = (c.amp ?? 0) * Math.exp(-0.5 * u) * (1 - Math.cos(2.4 * u)) * 0.95; continue; } // 天びん：もとの位置から片がわだけへ、なめらかに
      if (c.flame) { const u = now - c.t0; c.uA.value = c.flame * Math.min(1, u / 0.25) * Math.exp(-1.3 * Math.max(0, u - 0.25)) * (0.85 + 0.15 * Math.cos(u * 9)); continue; } // 手燭の火：来た人と反対のほうへ
      c.uA.value = (c.idle ?? 0) + (c.amp ?? CLOTH_SWING) * Math.exp(-0.8 * (now - c.t0));
    }
    // 草花・しげみ：そばを人が通ると、その人と反対のほうへかたむき、はなれるとゆっくりもどる（2D-HD の草むらでよくある、さわれる草）
    if (pushers.length && pushers[0].root !== root) pushers = pushers.filter((q) => q.root === root);
    const dt = Math.min(0.1, Math.max(0, now - pushT)); pushT = now;
    for (const q of pushers) {
      let tg = 0; for (const p of Object.values(place)) { const dx = q.cx - (p.x + 0.5), dy = q.cy - (p.y + 0.5), R = q.hw + 0.7; if (Math.abs(dy) < 0.9 && Math.abs(dx) < R) { const v = Math.sign(dx || 1) * PUSH_LEAN * Math.min(1, (R - Math.abs(dx)) / 0.6) * (1 - Math.abs(dy) / 0.9); if (Math.abs(v) > Math.abs(tg)) tg = v; } }
      q.u.value += (tg - q.u.value) * Math.min(1, dt * (Math.abs(tg) > Math.abs(q.u.value) ? 10 : 2.5)); // よけるのは速く、もどるのはゆっくり
    }
  }
  /** 窓の光と雲（2026-12-07 自動改善）：外を雲が通るあいだ、窓から差す光の帯・床の光だまりがゆっくり弱まって、またもどる。民家は窓ぎわの明るさも少し。夜は月に雲がかかる
   * @type {{root:any, m?:any, L?:any, base:number, dim:number}[]} */ let sunbeams = [];
  /** @type {{root:any, sp:any[], shade:any[], sx:number, x:number, z0:number, z1:number, y:number, ph:number}[]} */ let winBirds = [];
  /** @type {{root:any, m:any, ph:number}[]} */ let leafShades = []; // 光だまりの葉のかげ（779-697）
  /** @type {{root:any, g:any, sd:number, ph:number}[]} */ let curtains = []; // 窓のわきのカーテン（779-699）
  /** @type {{root:any, m:any, x:number, y:number, z:number, ww:number, wh:number, ry:number, ph:number}[]} */ let winShoots = []; // 窓の流れ星（779-652）
  /** @type {{root:any, ms:{sp:any, ph:number, h:number}[], ax:number, dir:number, k:number, z:number, day:boolean}[]} */ let shaftMotes = []; // 窓の光の帯のほこり（779-490） // 窓の外を通る小鳥（779-443）
  const cloudPass = (/** @type {number} */ t) => { const n = Math.floor(t / 26), u = t - n * 26 - 10, k = Math.min(1, Math.max(0, Math.min(u / 4, (12 - u) / 5))); return k * k * (3 - 2 * k) * (0.88 + 0.12 * Math.sin(n * 2.3)); }; // 0＝晴れ、1＝雲のまん中。26 秒に一度、4 秒で陰り、5 秒でもどる。濃さは雲ごとにちがう
  /** @type {{root:any, h:any, m:any}|null} */ let clock = null;
  function updateSmoke(/** @type {number} */ now, show = true) {
    if (clock && clock.root === root) { const t = CLOCK.start + now / 60, f = t % 1, mn = Math.floor(t) + Math.min(1, f * 60 / 0.25) - 1 + 1e-6; clock.m.rotation.z = -mn / 60 * Math.PI * 2; clock.h.rotation.z = -mn / 720 * Math.PI * 2; } // 分が変わった 0.25 秒で、長い針がひと目もり進む
    if (sunbeams.length && sunbeams[0].root !== root) sunbeams = sunbeams.filter((q) => q.root === root);
    if (winBirds.length && winBirds[0].root !== root) winBirds = winBirds.filter((q) => q.root === root);
    for (const q of winBirds) { const u = ((now + q.ph) % 15) / 2.5; // 0〜1 のあいだ飛んでいる。2 羽めは少しおくれて、少し下を
      q.shade.forEach((m, i) => { const v = u - i * 0.14, on = show && v > 0 && v < 1; m.visible = on; if (!on) return; // かげは窓の外の鳥より大きく、ぼんやり（光の近くの床に落ちる）。はばたきで少しゆれる
        m.position.set(q.sx - i * 0.25 + 0.06 * Math.sin(v * 9 + i), 0.032, q.z0 + (q.z1 - q.z0) * v); m.rotation.z = -Math.PI / 2 + 0.2 * Math.sin(now * 14 + i); m.material.opacity = WIN_BIRD_SHADE_OP * Math.sin(Math.PI * v); });
      q.sp.forEach((b, i) => { const v = u - i * 0.14, on = show && v > 0 && v < 1; b.visible = on; if (!on) return; const f = Math.sin(now * 22 + i * 2) > 0;
        b.position.set(q.x, q.y - i * 0.3 + 0.06 * Math.sin(v * 9 + i), q.z0 + (q.z1 - q.z0) * v); b.scale.set(0.6, f ? 0.3 : 0.16, 1); /* 0.3 は窓の中で点のようだった */ });
    }
    if (winShoots.length && winShoots[0].root !== root) winShoots = winShoots.filter((q) => q.root === root);
    for (const q of winShoots) { const T = 23, u = ((now + q.ph) % T) / 1.1, on = show && u < 1; q.m.visible = on; if (!on) continue; // 1.1 秒で流れる
      const dir = Math.floor((now + q.ph) / T) % 2 ? -1 : 1, e = 1 - (1 - u) * (1 - u), dx = dir * 0.45 * q.ww, dy = -0.25 * q.wh; // ガラスの上のほうから、ななめ下へ（左右は 1 回ごとに交代）
      const lx = -dir * 0.25 * q.ww + dx * e, ly = 0.3 * q.wh + dy * e; // 窓の面の中の位置（横・たて）
      q.m.position.set(q.x, q.y + ly, q.z - lx * Math.sin(q.ry)); q.m.rotation.set(0, q.ry, Math.atan2(dy, dx));
      q.m.scale.set(q.ww * 0.4 * (0.6 + 0.4 * Math.sin(Math.PI * u)), 0.07 /* 0.05 は細すぎた */, 1); q.m.material.opacity = Math.pow(Math.sin(Math.PI * u), 0.7);
    }
    if (shaftMotes.length && shaftMotes[0].root !== root) shaftMotes = shaftMotes.filter((q) => q.root === root);
    if (shaftMotes.length) { const quiet = document.body.classList.contains('calm') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, c = 1 - 0.8 * cloudPass(now);
      for (const q of shaftMotes) for (const m of q.ms) { m.sp.visible = show && !quiet; if (!m.sp.visible) continue; // 動きをへらす設定では出さない
        const u = (now / 14 + m.ph) % 1, y = m.h * (1 - u) + 0.05; // 窓の高さ h から床へ。光は 1 下がるごとに k だけ部屋の内側へ進む
        m.sp.position.set(q.ax + q.dir * q.k * (m.h - y) + Math.sin(now * 0.6 + m.ph * 9) * 0.06, y, q.z + Math.sin(now * 0.45 + m.ph * 7) * 0.12);
        const tw = 0.55 + 0.45 * Math.sin(now * 2.1 + m.ph * 13), sz = 0.07 + 0.04 * tw; m.sp.scale.set(sz, sz, 1); // 光を受けた時だけ、少し大きく光る
        m.sp.material.opacity = c * (q.day ? 0.95 : 0.7) * Math.min(1, u / 0.12, (1 - u) / 0.25) * tw; }
    }
    if (leafShades.length && leafShades[0].root !== root) leafShades = leafShades.filter((q) => q.root === root);
    if (leafShades.length) { const quiet = quietMotion(), c = 1 - 0.8 * cloudPass(now); // 雲がかかると、光といっしょに葉のかげもうすれる
      for (const q of leafShades) { const t = quiet ? 0 : now, sw = Math.sin(t * 0.9 + q.ph) + 0.5 * Math.sin(t * 2.3 + q.ph * 2); // 風で枝がゆれる（ゆっくりの大きなゆれと、小きざみなゆれ）
        q.m.map.offset.set(0.04 * sw, 0.025 * Math.sin(t * 0.7 + q.ph)); q.m.opacity = show ? LEAF_SHADE_OP * c : 0; }
    }
    if (curtains.length && curtains[0].root !== root) curtains = curtains.filter((q) => q.root === root);
    for (const q of curtains) { const t = quietMotion() ? 0 : now, puff = Math.max(0, Math.sin(t * 0.45 + q.ph)) ** 2 + 0.25 * Math.sin(t * 1.7 + q.ph * 2); // ときどき風がふくらませ、そのあいだも小さくゆれる
      q.g.rotation.z = -q.sd * CURTAIN_SWAY * (0.15 + puff); q.g.visible = show; }
    if (sunbeams.length) { const c = cloudPass(now); for (const q of sunbeams) { const v = q.base * (1 - q.dim * c); if (q.m) q.m.opacity = v; else q.L.intensity = v; } }
    if (smokes.length && smokes[0].root !== root) smokes = smokes.filter((q) => q.root === root);
    if (winGlows.length && winGlows[0].root !== root) winGlows = winGlows.filter((q) => q.root === root);
    if (steams.length && steams[0].root !== root) steams = steams.filter((q) => q.root === root);
    if (winShades.length && winShades[0].root !== root) winShades = winShades.filter((q) => q.root === root);
    if (townStars.length && townStars[0].root !== root) townStars = townStars.filter((q) => q.root === root);
    if (embers.length && embers[0].root !== root) embers = embers.filter((q) => q.root === root);
    for (const q of embers) { // 周期（4〜8 秒）のうち 1.8 秒だけ、煙突の口からジグザグに 1.3 上がって消える。風のひと吹きでは東へ流れる
      const t = (now + q.ph) % q.per, u = t / EMBER_LIFE, on = u < 1, n = Math.floor((now + q.ph) / q.per);
      q.sp.visible = show && on; if (!on) { q.sp.material.opacity = 0; continue; }
      if (q.wx === undefined) q.wx = q.sp.parent.localToWorld(q.p0.clone()).x;
      const r = Math.sin(n * 47.3 + q.ph * 11) * 0.15; smokeAt.copy(q.p0).add(new THREE.Vector3(r + Math.sin(u * 9 + n) * 0.1 * u + 0.3 * u + SMOKE_GUST * u * gustAt(q.wx), u * 1.3, 0));
      q.sp.parent.worldToLocal(camera.getWorldPosition(glintCam)); const d = glintCam.distanceTo(smokeAt), k = Math.min(0.8, d * 0.5) / Math.max(d, 1e-3);
      q.sp.position.copy(smokeAt).lerp(glintCam, k); q.sp.scale.setScalar(EMBER_SIZE * (1 - 0.5 * u) * (1 - k));
      q.sp.material.opacity = EMBER_GAIN * Math.min(1, u / 0.08) * (1 - u) * (0.7 + 0.3 * Math.sin(now * 23 + q.ph * 5)) * (q.fadeM ? q.fadeM.opacity : 1); // ちらちら。星の絵はふちがほとんど透明で、1 までだと夜空で見えなかった。足し算の光なので 1 をこえて濃くする
    }
    for (const q of townStars) { q.f.m.visible = show; q.f.twinkle(now, q.fadeM ? q.fadeM.opacity : 1); } // 草原の星と同じまたたき
    if (winLamps.length && winLamps[0].root !== root) winLamps = winLamps.filter((q) => q.root === root);
    for (const q of winLamps) { // 吹き消すと 0.5 秒で暗く。ともすときは、ろうそくの火が育つように 1.6 秒かけて、ゆらぎながら明るく
      const t = (now + q.ph) % q.per, u = Math.min(1, Math.max(0, (t - LAMP_OUT) / 1.6));
      q.on.value = t < LAMP_OUT ? Math.max(0, 1 - t / 0.5) : u * (1 - 0.35 * (1 - u) * (1 + Math.sin(now * 17)));
    }
    if (winMoths.length && winMoths[0].root !== root) winMoths = winMoths.filter((q) => q.root === root);
    for (const q of winMoths) { const sp = q.sp, t = now + q.ph, fo = (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up); sp.visible = show && fo > 0.05; if (!sp.visible) continue;
      const bu = (t % WIN_MOTH_BUMP) / 0.35, hit = bu < 1 ? Math.sin(bu * Math.PI) : 0; // 0.35 秒でガラスへこつん（まん中へよってはね返る）
      const x = q.cx + (Math.sin(t * 1.9) * 0.8 + Math.sin(t * 5.3) * 0.2) * q.rw * (1 - 0.6 * hit), y = q.cy + (Math.cos(t * 2.6) * 0.7 + Math.sin(t * 7.1) * 0.15) * q.rh * (1 - 0.6 * hit);
      sp.position.set(x, y, 0.06); q.up.worldToLocal(camera.getWorldPosition(glintCam)); { const d = glintCam.distanceTo(sp.position); sp.position.lerp(glintCam, Math.min(0.6, d * 0.5) / Math.max(d, 1e-3)); } // 家の絵の板より手前に（花箱のしずくと同じ）
      const w = WIN_MOTH_W * (1 - 0.25 * hit); sp.scale.set(w * (0.3 + 0.7 * Math.abs(Math.sin(t * 21))), w, 1); sp.material.opacity = 0.95 * fo; }
    for (const q of winShades) { // ときどき（14〜32 秒に1回）、窓の端から端へ。行きと帰りで向きを変える。窓の端ではうすく
      const t = (now + q.ph) % q.per, n = Math.floor((now + q.ph) / q.per), u = t / SHADE_PASS, on = u < 1;
      const k = n % 2 ? 1 - u : u; q.m.position.set(q.xl + (q.xr - q.xl) * k, q.y, 0.012); q.m.visible = show && on;
      q.m.material.opacity = on ? 0.6 * Math.sin(Math.PI * Math.min(1, u)) * (q.fadeM ? q.fadeM.opacity : 1) : 0;
    }
    if (ovens.length && ovens[0].root !== root) ovens = ovens.filter((q) => q.root === root);
    if (caterpillars.length && caterpillars[0].root !== root) caterpillars = caterpillars.filter((q) => q.root === root);
    for (const q of caterpillars) { // 0〜6 秒 右へ、6〜8 秒 止まって頭をもたげる、8〜14 秒 左へ、14〜16 秒 止まる
      const t = quietMotion() ? 7 : (now + q.ph) % CAT_GAP, back = t >= 8, mv = back ? t < 14 : t < 6, u0 = back ? 1 - Math.min(1, (t - 8) / 6) : Math.min(1, t / 6);
      const step = mv ? Math.floor(t / 0.45) % 2 : 0, u = mv ? Math.floor(u0 * 13.3) / 13.3 + (step ? 0 : 0.02) : u0; // のびたときだけ前へ進む（尺取り）
      const tex = catpTex[back ? 1 : 0][mv ? step : (t >= 6 && t < 8) || t >= 14 ? 2 : 0]; if (q.sp.material.map !== tex) { q.sp.material.map = tex; q.sp.material.needsUpdate = true; }
      const fx = CAT_PATH[0] + (CAT_PATH[1] - CAT_PATH[0]) * u, bump = Math.sin(fx * Math.PI * 4.2) * 0.04; // キャベツの丸みにそって少し上下
      q.sp.position.set((fx - 0.5) * q.w, q.sh * (1 - CAT_PATH[2] + bump), q.z);
    }
    for (const o of ovens) { // 火あかりは2つの速さのゆらぎを重ねる（火らしい不規則さ）。火の粉は 2.4 秒で口の上からふわっと上がって消える
      const fl = 0.75 + 0.15 * Math.sin(now * 6.1 + o.ph) + 0.1 * Math.sin(now * 13.7 + o.ph * 3);
      o.glow.visible = show; o.glow.material.opacity = 0.55 * fl * (o.uF ? 1 - 0.65 * Math.abs(o.uF.value) : 1); if (o.bar) { o.bar.visible = show; o.bar.material.opacity = 0.7 + 0.3 * fl; } // 赤い鉄も火あかりといっしょに、ほてりがゆらぐ
      o.sparks.forEach((e, i) => { const u = (now / 2.4 + i / o.sparks.length + o.ph) % 1, k = Math.floor(now / 2.4 + i / o.sparks.length + o.ph), r = Math.sin(k * 91.7 + i * 7.3) * 0.5;
        e.position.set(o.x0 + r * o.mw * 0.8 + Math.sin(now * 3 + i) * 0.05 * u, o.y0 + u * (o.rise ?? 0.9), o.z0 + 0.02); e.visible = show; e.material.opacity = Math.min(1, u / 0.1) * (1 - u) * 0.95; });
      if (o.moth) { // 2つの速さの輪を重ねてふらふら。8 秒に一度、火の前へすっと寄って（0.6 秒）はなれる
        const m = o.moth, c = (now + o.ph) % 8, dart = c < 0.6 ? Math.sin(c / 0.6 * Math.PI) : 0, wx = Math.sin(now * 1.3 + o.ph) * o.mw * 0.9 + Math.sin(now * 4.7) * 0.06, wy = Math.sin(now * 2.1 + o.ph * 2) * 0.22 + Math.sin(now * 6.3) * 0.04;
        m.position.set(o.x0 + wx * (1 - dart * 0.8), o.my + 0.28 + wy * (1 - dart) - dart * 0.15, o.z0 + 0.35 + Math.sin(now * 0.9) * 0.12 - dart * 0.2);
        m.scale.set(0.28, 0.28 * (0.45 + 0.55 * Math.abs(Math.sin(now * 19))), 1); m.material.rotation = Math.sin(now * 1.3 + o.ph) * 0.4; m.visible = show;
      }
    }
    if (shopBells.length && shopBells[0].root !== root) shopBells = shopBells.filter((q) => q.root === root);
    for (const q of shopBells) { // 戸に近づいたときに1回：はじめ大きく、速く左右にふれて、だんだん止まる
      const near = Math.hypot(leadAt.x - q.x, leadAt.z - q.z) < BELL_NEAR; if (near && !q.near) q.t0 = now; q.near = near;
      const t = now - q.t0; q.sw.rotation.z = t < BELL_T ? 0.55 * Math.exp(-t * 1.5) * Math.sin(t * 11) : 0;
    }
    if (tubRings.length && tubRings[0].root !== root) tubRings = tubRings.filter((q) => q.root === root);
    for (const q of tubRings) { // 歩いている人がたらいの近くにいるあいだ、足音ごとに輪を1つ：中から外へ広がりながら、うすれて消える
      const moved = Math.hypot(leadAt.x - q.lx, leadAt.z - q.lz) > 0.01; q.lx = leadAt.x; q.lz = leadAt.z;
      if (moved && Math.hypot(leadAt.x - q.cx, leadAt.z - q.cy) < TUB_NEAR && now - q.last > TUB_GAP) { q.last = now; q.ms[q.k].t0 = now; q.k = (q.k + 1) % q.ms.length; }
      for (const r of q.ms) { const t = (now - r.t0) / TUB_T; r.m.visible = t >= 0 && t < 1; if (!r.m.visible) continue; const e = 1 - (1 - t) ** 2; r.m.scale.set(0.12 + 0.88 * e, 0.12 + 0.88 * e, 1); r.m.material.opacity = Math.sqrt(1 - t) * Math.min(1, t * 8); } /* 0.85 × (1 - t) では、輪が広がったころにはうすくて見えなかった */
    }
    if (herbLeaves.length && herbLeaves[0].root !== root) herbLeaves = herbLeaves.filter((q) => q.root === root);
    for (const q of herbLeaves) { // 13 秒ごと：0〜4 秒 ひらひら落ちる → 4〜8 秒 床にのる → 8〜9 秒 うすれて消える
      const t = (now + q.ph) % 13, fall = Math.min(1, t / 4), e = fall * fall * (3 - 2 * fall), sw = Math.sin(t * 3.2) * 0.12 * (1 - fall * 0.7);
      q.sp.visible = show && t < 9; if (!q.sp.visible) continue;
      q.sp.position.set(q.x0 + sw + fall * 0.15, q.y0 + (0.03 - q.y0) * e, q.z0 + fall * 0.35); q.sp.material.rotation = t < 4 ? Math.sin(t * 3.2) * 0.9 : 0.3; q.sp.scale.set(0.5, t < 4 ? 0.5 * (0.6 + 0.4 * Math.abs(Math.cos(t * 3.2))) : 0.3, 1); /* 0.16・0.3 は奥の壁の前で細い点だった（葉の絵が細い） */
      q.sp.material.opacity = Math.min(1, t / 0.3) * (t > 8 ? 9 - t : 1);
    }
    if (puddles.length && puddles[0].root !== root) puddles = puddles.filter((q) => q.root === root);
    for (const q of puddles) { if (q.gl) { q.gl.visible = show; const w = (now + q.ph) % 5 < 1.6 ? 0.25 : 0.08; q.gl.material.opacity = 0.75 + 0.15 * Math.sin(now * 2.3 + q.ph) + w * Math.sin(now * 11); q.gl.scale.x = 1 + w * Math.sin(now * 13); } if (q.dr) { const t = (now + q.ph) % 5; q.dr.visible = show && t > 3.4; if (q.dr.visible) { const g = Math.min(1, (t - 3.4) / 1.1), f = Math.max(0, (t - 4.55) / 0.45); q.dr.scale.set(0.5 + 0.5 * g, (0.5 + 0.5 * g) * (1 + 0.5 * f), 1); q.dr.position.y = q.y0 - (q.y0 - 0.06) * f * f; } } /* しずく：3.4 秒からふちでふくらみ、4.55 秒からぽとんと落ちる（5 秒で着水＝波の輪のはじまり） */ const u = ((now + q.ph) % 5) / 1.6, on = u < 1; q.rg.visible = show && on; if (!on) continue; const r = 0.12 + 0.6 * Math.sqrt(u); q.rg.scale.set(r, r, 1); q.rg.material.opacity = 0.95 * (1 - u); } // 5 秒に1回、しずくの波の輪が 1.6 秒で広がって消える
    if (pileMice.length && pileMice[0].root !== root) pileMice = pileMice.filter((q) => q.root === root);
    if (frogs.length && frogs[0].root !== root) frogs = frogs.filter((q) => q.root === root);
    for (const q of frogs) { // 9 秒ごと：のどを3回ふくらませて鳴く（0〜2.4 秒） → 休む → 7 秒で小さくはねて少し横へ → もどる
      const u = (now + q.ph) % 9, puff = u < 2.4 && (u % 0.8) < 0.45, hop = u > 7 && u < 7.5 ? Math.sin((u - 7) / 0.5 * Math.PI) : 0, tex = (q.tex ?? frogTex)[puff ? 1 : 0];
      if (q.m.material.map !== tex) { q.m.material.map = tex; q.m.material.needsUpdate = true; } q.m.position.set(q.x0 + (u > 7.5 ? 0.12 : u > 7 ? 0.12 * (u - 7) / 0.5 : 0), (q.y0 ?? 0.27) + 0.2 * hop, q.z ?? 0.36); q.m.visible = show;
      { const k = Math.min(1, q.m.getWorldPosition(glintCam).distanceTo(camera.position) * FROG_NEAR_K); q.m.scale.set(k, k, 1); } /* 広場の井戸のかえるが、カメラの近くで大きく写った（2026-12-10）。遠い所はそのまま */
    }
    if (hens.length && hens[0].root !== root) hens = hens.filter((q) => q.root === root);
    for (const q of hens) { // 24 秒で1往復：右へ 9 秒歩く（とちゅう 3 秒つつく） → 左へ 9 秒 → 6 秒その場でつつく。歩くときは体が小さく上下
      const u = (now + q.ph) % 24, seg = u < 4 ? [u / 9, 1, false] : u < 7 ? [4 / 9, 1, true] : u < 12 ? [(u - 3) / 9, 1, false] : u < 21 ? [1 - (u - 12) / 9, -1, false] : [0, 1, true];
      const [k, dir, rest] = seg, peck = rest && Math.sin((now + q.ph) * 5) > 0.3, x = (-0.35 + 0.7 * k) * q.w, tex = q.chick ? chickTex[dir > 0 ? 0 : 1] : henTex[peck ? 1 : 0][dir > 0 ? 0 : 1];
      if (q.m.material.map !== tex) { q.m.material.map = tex; q.m.material.needsUpdate = true; } q.m.position.set(x, q.y + (rest ? (q.chick && Math.sin((now + q.ph) * 4) > 0.6 ? 0.03 : 0) : 0.02 * Math.abs(Math.sin(now * (q.chick ? 14 : 9) + q.ph))), 1 + (q.chick ? 0.12 * q.chick : 0)); /* 柵の1マス手前の道（0.45 では柵の前の花だんにかくれた） */ q.m.visible = show;
    }
    if (catEyes.length && catEyes[0].root !== root) catEyes = catEyes.filter((q) => q.root === root);
    for (const q of catEyes) { // 15 秒に1回：0.4 秒でぼうっと光る → 6 秒（2 秒と 4 秒でまばたき、3 秒すぎに少し横を見る） → 0.5 秒で消える
      const t = (now + q.ph) % 15; if (t > 7 || t < 0.1) { root && root.worldToLocal(q.g.getWorldPosition(eyeV)); q.near = !!root && Math.hypot(eyeV.x - leadAt.x, eyeV.z - leadAt.z) < 2.5; } // 出ていない間に、人が近いか見る
      const k = t < 0.4 ? t / 0.4 : t < 6.4 ? 1 : t < 6.9 ? 1 - (t - 6.4) / 0.5 : 0, blink = Math.abs(t - 2) < 0.07 || Math.abs(t - 4) < 0.07;
      q.g.visible = show && k > 0 && !q.near && !blink; q.g.position.x += ((t > 3.2 && t < 4.6 ? 0.04 : 0) + q.g.userData.x0 - q.g.position.x) * 0.2; for (const e of q.g.children) e.material.opacity = 0.9 * k;
    }
    if (cabbageWhites.length && cabbageWhites[0].root !== root) cabbageWhites = cabbageWhites.filter((q) => q.root === root);
    for (const q of cabbageWhites) { // 12 秒ごと：8 秒 かごの上を大きな8の字にひらひら → 0.6 秒でおりる → 3 秒キャベツにとまる（羽をゆっくり開け閉め） → 0.4 秒で飛び立つ
      const u = (now + q.ph) % 12, a = (now + q.ph) * 0.9, fx = 0.55 * Math.sin(a), fy = q.h + 0.45 + 0.25 * Math.sin(a * 2) + 0.06 * Math.sin(now * 7), lx = 0.08, ly = q.h * 0.85;
      const k = u < 8 ? 0 : u < 8.6 ? (u - 8) / 0.6 : u < 11.6 ? 1 : 1 - (u - 11.6) / 0.4, e = k * k * (3 - 2 * k);
      q.sp.position.set(fx + (lx - fx) * e, fy + (ly - fy) * e, 0.25); const flap = e >= 1 ? 0.25 + 0.75 * Math.abs(Math.sin(now * 1.6 + q.ph)) : Math.abs(Math.sin(now * 13 + q.ph)) * 0.8 + 0.2;
      { const nk = Math.min(1, q.sp.getWorldPosition(BFLY_W).distanceTo(camera.position) * BFLY_NEAR_K); q.sp.scale.set((q.s ?? 0.42) * flap * nk, (q.s ?? 0.42) * nk, 1); } q.sp.visible = show; // 羽ばたき：横はばを縮めて開け閉め。カメラに近いときは小さく
    }
    if (papers.length && papers[0].root !== root) papers = papers.filter((q) => q.root === root);
    for (const q of papers) { // 7 秒に1回、2 秒の風：下のはしが前へめくれ上がり（上のピンを軸に）、ぱたぱたしてもどる。めくれると、紙のうらの影で少し暗くなる
      const u = (now + q.ph) % 7, k = u < 2 ? Math.sin(u / 2 * Math.PI) : 0, a = k * (0.75 + 0.25 * Math.sin(now * 17 + q.ph));
      q.pv.rotation.x = -a; const d = q.c * (1 - 0.3 * a); q.pm.material.color.setRGB(d, d, d * 0.97); q.pv.visible = show;
    }
    if (dragonflies.length && dragonflies[0].root !== root) dragonflies = dragonflies.filter((q) => q.root === root);
    for (const q of dragonflies) { // 8 秒に4か所：1か所に 1.7 秒浮かび（ごく小さくゆれる）、0.3 秒ですっと次の場所へ。羽は小さくふるえる
      const t = (now + q.ph) / 2, c = Math.floor(t), u = (t - c) * 2, pt = (/** @type {number} */ i) => { const r = Math.sin(i * 91.7 + q.ph * 7.1) * 43758.5453, f = r - Math.floor(r); return [(f - 0.5) * 0.45 * q.w, q.y + ((f * 13.7) % 1) * 0.35]; }; /* 0.8・0.6 では、水おけのそばに立つ人の顔に重なった */
      const [x0, y0] = pt(c), [x1, y1] = pt(c + 1), k = u < 1.7 ? 0 : (u - 1.7) / 0.3, e = k * k * (3 - 2 * k);
      q.sp.position.set(x0 + (x1 - x0) * e + 0.02 * Math.sin(now * 5 + q.ph), y0 + (y1 - y0) * e + 0.025 * Math.sin(now * 3.3 + q.ph), 0.5); q.sp.scale.y = 0.75 * (0.94 + 0.06 * Math.sin(now * 60)); q.sp.visible = show;
    }
    if (rosePetals.length && rosePetals[0].root !== root) rosePetals = rosePetals.filter((q) => q.root === root);
    for (const q of rosePetals) { // 9.3 秒に1回：花の所（上半分のどこか）からはなれ、4.5 秒でひらひら（左右にゆれ、くるくる回り）足もとへ落ち、0.8 秒で消える
      const t = (now + q.ph) / 9.3, c = Math.floor(t), u = (t - c) * 9.3, r = Math.sin(c * 78.233 + q.ph * 12.9) * 43758.5453, f = r - Math.floor(r);
      if (u > 5.3 || (q.at && f > 0.25) /* つたの葉は、たまに */) { q.sp.visible = false; continue; } const k = Math.min(1, u / 4.5), x0 = (q.at ? q.at[0] : 0) + (f - (q.at ? 0.125 : 0.5)) * (q.at ? 2 : 0.8) * q.w, y0 = q.at ? q.at[1] : q.h * (0.5 + 0.4 * ((f * 7.3) % 1));
      q.sp.position.set(x0 + 0.25 * Math.sin(u * 2.2 + f * 6) + 0.3 * k, y0 + (0.06 - y0) * k, 0.7); /* 0.2 ではバラの絵（深さを書く）のうしろにかくれた */ q.sp.material.rotation = u * 2.6 + f * 6;
      q.sp.material.opacity = Math.min(1, u / 0.3) * (u > 4.5 ? 1 - (u - 4.5) / 0.8 : 1); q.sp.visible = show;
    }
    if (ivies.length && ivies[0].root !== root) ivies = ivies.filter((q) => q.root === root);
    if (ivies.length) { const quiet = quietMotion(); for (const q of ivies) { // つたのざわめき：ふだんは、ほんの少し。風が通る間は大きく
      q.m.material.opacity = q.wall.material.opacity; if (quiet && q.still) continue; q.still = quiet;
      const g = quiet ? 0 : gustAt(q.m.getWorldPosition(gustW).x), a = quiet ? 0 : 0.01 + 0.06 * g, P = q.m.geometry.attributes.position, s = 2.2 + q.ph % 1; /* 速さは変えない（変えると、風が来たとき葉がとぶ） */
      for (let i = 0; i < P.count; i++) { const x = q.p0[i * 3], y = q.p0[i * 3 + 1], w = now * s + q.ph + x * 5.1 + y * 3.7; P.setXY(i, x + a * (Math.sin(w) + 0.6 * Math.sin(now * 7.3 + x * 9 - y * 6)), y + a * 0.6 * Math.sin(w * 1.3 + y * 7)); } P.needsUpdate = true;
    } }
    updateRiverBoats(now); updateDoorShades(now);
    if (riverGlints.length && riverGlints[0].root !== root) riverGlints = riverGlints.filter((q) => q.root === root);
    if (riverGlints.length) { const quiet = document.body.classList.contains('calm') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; for (const q of riverGlints) { const f = q.mesh.material.map?.repeat?.y || 1, yb = (1 - q.v) / f; q.m.visible = yb < 1; q.m.position.set((q.u - 0.5) * q.w, (yb - 0.5) * q.h, 0.05); /* 絵は下をそろえて上を切るので、切った分だけ上へずらす */ const tw = Math.max(0, Math.sin(now * 2.3 + q.ph * 3) * Math.sin(now * 0.9 + q.ph)); q.m.material.opacity = q.k * (quiet ? 0.5 : Math.min(1, 1.4 * tw)); /* 動きを減らす設定では、またたかずに、うすく光るだけ */ } }
    if (ladybugs.length && ladybugs[0].root !== root) ladybugs = ladybugs.filter((q) => q.root === root);
    for (const q of ladybugs) { // 20 秒で1往復：左はし→右はしへ 8 秒歩き、2 秒止まって、もどる。りんごの丸みにそって上下する
      const u = (now + q.ph) % 20, go = u < 8 ? u / 8 : u < 10 ? 1 : u < 18 ? 1 - (u - 10) / 8 : 0, walk = (u < 8 || (u >= 10 && u < 18)), k = go * go * (3 - 2 * go);
      const x = (-0.3 + 0.6 * k) * q.w, y = q.h * (0.8 + 0.06 * Math.abs(Math.sin(k * Math.PI * 4))); q.m.position.set(x, y, 0.05);
      q.m.rotation.z = (u >= 10 ? Math.PI : 0) + (walk ? 0.12 * Math.sin(now * 14) : 0) + (u >= 10 ? -1 : 1) * 0.5 * Math.cos(k * Math.PI * 4) * Math.sign(Math.sin(k * Math.PI * 4)); q.m.visible = show; // 向き：行きは右、帰りは左。りんごの坂で少しかたむく
    }
    for (const q of pileMice) { // 18 秒に1回：0.5 秒で顔を出す → 3 秒においをかぐ（鼻先が小さく上下） → 0.4 秒で引っこむ
      const t = (now + q.ph) % 18; if (t < 0.02 && root) { root.worldToLocal(q.m.getWorldPosition(mouseV)); q.near = Math.hypot(mouseV.x - leadAt.x, mouseV.z - leadAt.z) < 2.2; } // 出る前に、人が近いか見る
      const k = t < 0.5 ? t / 0.5 : t < 3.5 ? 1 : t < 3.9 ? 1 - (t - 3.5) / 0.4 : 0; q.m.visible = show && k > 0 && !q.near;
      q.m.position.set(q.x0 + (q.x1 - q.x0) * k * k * (3 - 2 * k), q.y + (k === 1 ? 0.015 * Math.sin(now * 17) : 0), q.m.renderOrder ? 0.06 : 0.02); q.m.material.opacity = Math.min(1, k * 1.6); /* まきの絵のうしろに置くと、絵の透明な所にもかくれて見えなかった。手前で、横へ出ながら現れる */
    }
    if (snails.length && snails[0].root !== root) snails = snails.filter((q) => q.root === root);
    for (const q of snails) { // 50 秒：40 秒のぼる → 6 秒休む → 4 秒で消える（のぼり始めは1秒で出てくる）。のびちぢみしながら進む
      const t = (now + q.ph) % 50, k = Math.min(1, t / 40), y = q.y0 + (q.y1 - q.y0) * k + 0.01 * Math.sin(now * 2.2 + q.ph);
      q.m.position.set(q.x, y, 0.1); q.m.scale.x = 1 + (t < 40 ? 0.07 * Math.sin(now * 2.2 + q.ph) : 0); q.m.material.opacity = Math.min(1, t, Math.max(0, (50 - t) / 4)); q.m.visible = show;
    }
    if (bees.length && bees[0].root !== root) bees = bees.filter((q) => q.root === root);
    for (const q of bees) { // 9 秒ごと：6 秒 ふらふら8の字に飛ぶ → 3 秒 花にとまる（羽だけ動く）
      const t = now + q.ph, u = t % 9, rest = u >= 6, tt = rest ? Math.floor(t / 9) * 9 + 6 - q.ph : now;
      const a = (tt + q.ph) * 1.3, x = q.cx + q.rx * Math.sin(a) + (rest ? 0 : 0.06 * Math.sin(now * 9 + q.ph)), y = q.cy + 0.25 * Math.sin(a * 2) + (rest ? 0 : 0.05 * Math.sin(now * 11));
      q.sp.position.set(x, y, 0.1); const fr = beeTex[Math.floor(now * (rest ? 6 : 24)) % 2]; if (q.sp.material.map !== fr) { q.sp.material.map = fr; q.sp.material.needsUpdate = true; } q.sp.visible = show;
      { const k = Math.min(1, q.sp.getWorldPosition(glintCam).distanceTo(camera.position) * BEE_NEAR_K); q.sp.scale.set(0.44 * k, 0.33 * k, 1); } /* カメラに近いと、主人公の顔ほどに大きく写った（2026-12-10 見回り・宿の通り）。遠いときの大きさはそのまま */
    }
    if (bubbles.length && bubbles[0].root !== root) bubbles = bubbles.filter((q) => q.root === root);
    for (const q of bubbles) { // 3.1 秒ごと：0.9 秒でふくらむ → 0.12 秒でぱちんと広がって消える → あとは何もない
      const u = (now * 1.0 + q.ph * 1.3) % 3.1, on = u < 1.02, k = (u - 0.9) / 0.55; // しぶき：はじけてから 0.55 秒、4つの粒が上と左右へとび、ゆるく落ちて消える
      q.drops.forEach((e, i) => { const vis = show && k >= 0 && k < 1; e.visible = vis; if (!vis) return; const a = -0.9 + i * 0.6; e.position.set(q.x + Math.sin(a) * 0.22 * k, q.y + 0.1 + (0.3 + 0.08 * (i % 2)) * k - 0.32 * k * k, q.z + 0.01); e.scale.setScalar(0.07); e.material.opacity = 0.9 * (1 - k); });
      q.sp.visible = show && on; if (!on) continue;
      const grow = Math.min(1, u / 0.9), pop = u > 0.9 ? (u - 0.9) / 0.12 : 0, r = 0.1 + 0.26 * grow * grow + 0.16 * pop; /* 部屋のカメラは遠いので大きめ（0.15・0.24 では点だった） */
      q.sp.position.set(q.x, q.y + r * 0.35, q.z); q.sp.scale.set(r, r * (1 - 0.1 * grow), 1); q.sp.material.opacity = 0.95 * (1 - pop);
    }
    if (spiders.length && spiders[0].root !== root) spiders = spiders.filter((q) => q.root === root);
    for (const q of spiders) { // 16 秒ごと：3 秒で下りる → 5 秒ぶらさがって少しゆれる → 3 秒で上る → 5 秒は上（糸も見えない）
      const u = (now + q.ph) % 16, e = (/** @type {number} */ k) => k * k * (3 - 2 * k), dn = u < 3 ? e(u / 3) : u < 8 ? 1 : u < 11 ? 1 - e((u - 8) / 3) : 0, len = 0.04 + 0.8 * dn, sw = u >= 3 && u < 8 ? Math.sin((u - 3) * 2.4) * 0.03 * (1 - (u - 3) / 5) : 0;
      q.sp.position.set(q.p0.x + sw, q.p0.y - len, q.p0.z + 0.16); q.th.position.set(q.p0.x + sw / 2, q.p0.y - len / 2, q.p0.z + 0.15); /* 棚の箱より手前に（0.01 では箱にかくれた） */ q.th.scale.set(0.02, len, 1); q.th.material.rotation = -sw / Math.max(0.05, len);
      q.sp.visible = q.th.visible = show && u < 11.2; q.wb.visible = show;
    }
    if (flours.length && flours[0].root !== root) flours = flours.filter((q) => q.root === root);
    for (const q of flours) { // 11 秒に1回、生地をたたいたように、6つの粉のかたまりが左右に広がりながら 2.4 秒で上がって消える
      const u = ((now + q.ph) % 11) / 2.4;
      q.sps.forEach((sp, i) => { const on = u < 1, a = (i / 5 - 0.5) * 2, e = 1 - (1 - Math.min(1, u)) ** 2; sp.visible = show && on; if (!on) return;
        sp.position.set(q.p0.x + a * 0.5 * e, q.p0.y + 0.03 + (0.08 + 0.1 * ((i * 7) % 3) / 2) * e - 0.06 * u * u, q.p0.z + 0.04); sp.scale.setScalar(0.09 + 0.15 * e); sp.material.opacity = 0.9 * Math.min(1, u * 6) * (1 - u); }); // 光の玉に見えないよう、小さな粒を横に広く散らし、部屋になじむ生成り色に（779-381：大きな白い粒を重ねると、光る玉に見えた）
    }
    for (const q of steams) { // 湯気：3.5 秒で 0.9 上がりながら細く広がり、左右にゆれて消える
      const k = q.s ?? 1, u = (now / (3.5 * (k < 1 ? 0.8 : 1)) + q.ph) % 1, sw = Math.sin(now * 1.6 + q.ph * 11) * 0.12 * u * k;
      q.sp.position.set(q.p0.x + sw + 0.25 * u * k, q.p0.y + u * 0.9 * k, q.p0.z); /* 鎖と重ならないよう、少し横へ流れる */ q.sp.visible = show;
      q.sp.material.opacity = Math.min(1, (q.op ?? (k < 1 ? CUP_STEAM_OP : 0.9)) * Math.min(1, u / 0.15) * (1 - u)) * (q.sp.parent?.userData.fadeA ?? 1) ** 2 * (q.up ? standOf(q.up) * fadeOf(q.fadeM, q.sp) * airIn : 1); /* 薄くした家具・倒れた屋台の湯気は、いっしょに薄く */ /* 家の壁はクリーム色で、白い湯気は溶けて見えない。うすい青灰色に */ q.sp.scale.set((0.35 + 0.55 * u) * k, (0.4 + 0.6 * u) * k, 1); q.sp.material.rotation = q.ph * 5 + u;
    }
    for (const q of winGlows) { // 窓は火のゆらぎでほんの少しだけ明るさが変わる。ランプはもう少しゆれる
      const wind = q.lamp && !q.asp; if (wind && q.wx === undefined) q.wx = q.sp.parent.localToWorld((q.p0 ?? q.sp.position).clone()).x; // 塔の窓（asp）は建物の中の明かりなので、風を受けない
      const g = wind ? gustAt(q.wx) : 0, fl = (q.lamp ? 0.8 + 0.2 * Math.sin(now * 7.3 + q.ph) * Math.sin(now * 3.1 + q.ph * 2) : 0.9 + 0.1 * Math.sin(now * 1.7 + q.ph)) * gustFlame(g, now, q.ph);
      if (!q.p0) { q.sp.visible = show; const fd = (q.fadeM ? fadeOf(q.fadeM, q.sp) ** 2 : 1) * (q.up ? standOf(q.up) : 1) * (q.on ? q.on.value : 1) * airIn; q.sp.material.opacity = (q.lamp ? 0.6 : 0.5) * fl * fd; // 地面の明かり
        for (const m of q.moths ?? []) { const a = now * m.sp2 + m.ph; m.sp.visible = show; m.sp.position.set(m.at.x + Math.cos(a) * m.r + Math.sin(a * 3.3) * 0.06 + 0.5 * g /* 蛾は風に流される */, m.at.y + Math.sin(a * 1.7) * 0.18 + Math.sin(a * 5.1) * 0.04, 0.05 + Math.sin(a) * m.r * 0.6); m.sp.scale.set(0.22 * (0.35 + 0.65 * Math.abs(Math.sin(now * 24 + m.ph))), 0.22, 1); m.sp.material.opacity = 0.9 * fd; }
        continue; }
      q.sp.parent.worldToLocal(camera.getWorldPosition(glintCam)); const d = glintCam.distanceTo(q.p0), k = Math.min(q.pull ?? 0.6, d * 0.5) / Math.max(d, 1e-3);
      q.sp.position.copy(q.p0).lerp(glintCam, k); q.sp.scale.set(q.sz * 1.6 * (1 - k) * (q.asp ?? 1), q.sz * 1.6 * (1 - k), 1); q.sp.visible = show; q.sp.material.opacity = (q.lamp ? 0.9 : 0.55) * fl * (q.fadeM ? fadeOf(q.fadeM, q.sp) : 1) * airIn; /* 壁灯：カメラに近くて透けた板の灯りは、いっしょに薄く（灯りだけ宙に浮いて見えた） */
    }
    if (pinwheels.length && pinwheels[0].root !== root) pinwheels = pinwheels.filter((q) => q.root === root);
    if (pinwheels.length) { const quiet = quietMotion();
      for (const q of pinwheels) { // 回る速さ（ラジアン/秒）：風で速くなるのは早く、止まるのはゆっくり。動きを減らす設定では、ずっとゆっくり
        const dt = Math.min(0.1, Math.max(0, now - q.t)); q.t = now; q.wheel.getWorldPosition(pinV); const wx = pinV.x; root.worldToLocal(pinV);
        const near = Math.hypot(pinV.x - leadAt.x, pinV.z - leadAt.z) < 1.8, want = quiet ? 0.3 : 0.5 + 13 * gustAt(wx) + (near ? 2.5 : 0);
        q.v += (want - q.v) * (1 - Math.exp(-dt * (want > q.v ? 3 : 0.7))); q.wheel.rotation.z -= q.dir * q.v * dt;
        q.wheel.visible = q.pole.visible = show; q.wheel.material.opacity = q.pole.material.opacity = q.fadeM?.opacity ?? 1; // 花壇が透けたら、いっしょに
      } }
    if (vanes.length && vanes[0].root !== root) vanes = vanes.filter((q) => q.root === root);
    if (roofBirds.length && roofBirds[0].root !== root) roofBirds = roofBirds.filter((q) => q.root === root);
    if (lizards.length && lizards[0].root !== root) lizards = lizards.filter((q) => q.root === root);
    for (const q of lizards) { // 1 か所に 9 秒：はじめの 0.35 秒で前の場所から走ってくる（向きは進む方へ）→ じっとして、4 秒目に首を3回くいくい
      const T = (now + q.ph) / 9, n = Math.floor(T), u = (T - n) * 9, a = q.pts[(n + q.pts.length - 1) % q.pts.length], c = q.pts[n % q.pts.length], k = Math.min(1, u / 0.35), e = k * k * (3 - 2 * k);
      q.m.position.x = a[0] + (c[0] - a[0]) * e; q.m.position.y = a[1] + (c[1] - a[1]) * e + (u > 4 && u < 4.9 ? Math.abs(Math.sin((u - 4) * Math.PI * 3.3)) * 0.025 : 0);
      q.m.rotation.z = Math.atan2(-(c[0] - a[0]), c[1] - a[1]) * (k < 1 ? 1 : 0.6); q.m.visible = show;
      { const sc = Math.min(1, q.m.getWorldPosition(glintCam).distanceTo(camera.position) * LIZARD_NEAR_K); q.m.scale.set(sc, sc, 1); } /* 近い壁では頭ほどの大きさで目立ちすぎた（2026-12-10 見回り・南門）。遠い壁の大きさはそのまま */
    }
    if (wallBirds.length && wallBirds[0].root !== root) wallBirds = wallBirds.filter((q) => q.root === root);
    for (const q of wallBirds) { // 1 往復 = 2 × 14 秒。3.5 秒ごとに「1.5 秒歩く（小さく上下）→ 2 秒止まってつつく」を 4 回くり返して、はしからはしへ
      const T = (now + q.ph) % 28, back = T >= 14, u = T % 14, step = Math.floor(u / 3.5), v = u % 3.5, walk = v < 1.5, k = (step + (walk ? v / 1.5 : 1)) / 4;
      const f = back ? 1 - k : k, t = facing(!walk && (v * 3) % 1 < 0.4 ? pigeonPeckTex : pigeonTex, back ? -1 : 1); if (q.m.material.map !== t) { q.m.material.map = t; q.m.material.needsUpdate = true; }
      q.m.position.x = q.x0 + (q.x1 - q.x0) * f; q.m.rotation.z = walk ? Math.sin(v * 25) * 0.06 : 0; q.m.visible = show;
    }
    if (fireflies.length && fireflies[0].root !== root) fireflies = fireflies.filter((q) => q.root === root);
    for (const q of fireflies) { // ふわふわ飛ぶ（ゆっくりした sin の重ね）。光は 5 秒ほどでふくらんでうすれる。動きをへらす設定では、止まってうすく光るだけ
      const t = quietMotion() ? q.ph : now + q.ph, k = Math.max(0, Math.sin(t * 1.25 + q.ph)); q.sp.position.set(Math.sin(t * 0.37) * q.r + Math.sin(t * 0.91) * 0.2, 0.5 + 0.32 * Math.sin(t * 0.53) + 0.1 * Math.sin(t * 1.7), Math.cos(t * 0.29) * 0.35 + 0.1);
      q.sp.material.opacity = quietMotion() ? 0.5 : 0.2 + 0.8 * k * k; q.sp.visible = show;
      q.sp.scale.setScalar(Math.min(0.3, q.sp.getWorldPosition(glintCam).distanceTo(camera.position) * 0.022)); /* カメラのすぐ前では、大きな光の玉に見えた（779-610）。遠くは今の大きさ */
    }
    if (pennants.length && pennants[0].root !== root) pennants = pennants.filter((q) => q.root === root);
    for (const q of pennants) { // 旗：竿から先へいくほど大きく波うつ。動きをへらす設定では、まっすぐ止める
      const pa = q.m.geometry.attributes.position, t = now + q.ph; q.m.visible = show; if (quietMotion() && q.still) continue;
      for (let i = 0; i < pa.count; i++) { const x = q.base[i * 3], k = x / 0.5; pa.setY(i, q.base[i * 3 + 1] + (quietMotion() ? 0 : k * 0.07 * Math.sin(t * 5 - x * 9))); pa.setZ(i, quietMotion() ? 0 : k * 0.05 * Math.cos(t * 4.2 - x * 8)); }
      pa.needsUpdate = true; q.still = quietMotion();
    }
    if (cartGlows.length && cartGlows[0].root !== root) cartGlows = cartGlows.filter((q) => q.root === root);
    for (const q of cartGlows) { q.sp.visible = show; q.sp.material.opacity = quietMotion() ? 0.8 : 0.72 + 0.12 * Math.sin(now * 6.1 + q.ph) + 0.08 * Math.sin(now * 13.7 + q.ph * 2); }
    if (dogs.length && dogs[0].root !== root) dogs = dogs.filter((q) => q.root === root);
    for (const q of dogs) { // 20 秒ごと：0〜8 秒 眠る → 8〜14 秒 頭を上げる（9〜12 秒 しっぽをふる）→ 眠る。眠っている間は、体がゆっくりふくらむ（息）
      const t = (now + q.ph) % 20, up = t >= 8 && t < 14, tx = dogTex[up ? 1 : 0]; if (q.body.material.map !== tx) { q.body.material.map = tx; q.body.material.needsUpdate = true; }
      q.body.scale.y = up ? 1 : 1 + 0.03 * Math.sin(now * 1.6); q.tail.rotation.z = t >= 9 && t < 12 ? 0.5 * Math.sin(now * 14) + 0.3 : -0.25; q.body.visible = q.tail.visible = show;
    }
    if (sackBirds.length && sackBirds[0].root !== root) sackBirds = sackBirds.filter((q) => q.root === root);
    for (const q of sackBirds) { // 13 秒ごと：0〜5 秒 ついばむ（0.35 秒ごとに首を下げる）→ 5 秒 ちょんと右へ → 5.5〜9 秒 ついばむ → 9 秒 ちょんと左へもどる → 休む
      const u = (now + q.ph) % 13, hop = (a) => { const k = (u - a) / 0.3; return k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0; }, right = u >= 5.15 && u < 9.15, peck = (u < 5 || (u > 5.5 && u < 9)) && (u * 2.86) % 1 < 0.45;
      const t = facing(peck ? pigeonPeckTex : pigeonTex, right ? 1 : -1); if (q.m.material.map !== t) { q.m.material.map = t; q.m.material.needsUpdate = true; }
      q.m.position.x = q.x0 + (u < 5 ? 0 : u < 5.3 ? 0.35 * (u - 5) / 0.3 : u < 9 ? 0.35 : u < 9.3 ? 0.35 * (1 - (u - 9) / 0.3) : 0); q.m.position.y = q.y0 + 0.14 * (hop(5) + hop(9)); q.m.visible = show;
      /* 人が近づくと、ぱっと飛びたって右上へ消え、はなれて6秒たつと、もどってきて、またついばむ（2026-12-11 自動改善。ベンチのねこと同じ近さ・待ち時間） */
      if (root) { const F = /** @type {any} */ (q); root.worldToLocal(q.m.parent.localToWorld(benchV.set(q.x0, q.y0, 0.05))); const d = Math.hypot(benchV.x - leadAt.x, benchV.z - leadAt.z);
        if (!F.away && d < 2.2 /* 小鳥はねこより早く逃げる（袋の山は通りの1マス奥にあり、1.4 では通っても逃げなかった） */) { F.away = true; F.t = now; } else if (F.away) { if (d > BENCH_BACK) { F.far ||= now; if (now - F.far > BENCH_WAIT && now - F.t > 1.2) { F.away = false; F.t = now; F.far = 0; } } else F.far = 0; }
        const k0 = F.t == null ? 1 : Math.min(1, (now - F.t) / 1.2), k = F.away ? k0 : 1 - k0;
        if (k > 0) { const tf = facing((now * 9) % 1 < 0.5 ? pigeonPeckTex : pigeonTex, 1); if (q.m.material.map !== tf) { q.m.material.map = tf; q.m.material.needsUpdate = true; } q.m.position.x += 1.6 * k; q.m.position.y += 1.3 * k + 0.25 * Math.sin(Math.PI * k); q.m.rotation.z = 0.25 * k * Math.sin(now * 30); } else q.m.rotation.z = 0; /* 飛ぶ間は、首の上げ下げの絵を早く入れかえて羽ばたきに見せる */
        q.m.material.opacity = 1 - k * k; }
    }
    for (const q of roofBirds) { // 17 秒ごとに：0〜1.2 秒 羽をつくろう（首を下げる）、8 秒目に向きを変える。ふだんは止まっている
      if (q.fadeM) q.m.material.opacity = fadeOf(q.fadeM, q.m); // 街灯の頭が消えたら、鳥もいっしょに（鳥だけ空に浮いていた。2026-12-17）
      const n = Math.floor((now + q.ph) / 17), u = (now + q.ph) % 17, d = n % 2 ? -q.dir : q.dir, t = facing(u < 1.2 && Math.floor(u * 3) % 2 === 0 ? pigeonPeckTex : pigeonTex, u >= 8 ? -d : d);
      if (q.m.material.map !== t) { q.m.material.map = t; q.m.material.needsUpdate = true; } q.m.visible = show;
    }
    if (roofCats.length && roofCats[0].root !== root) roofCats = roofCats.filter((q) => q.root === root);
    for (const q of roofCats) { const u = (now + q.ph) % 14, t = u < 2.4 ? catWashTex[Math.floor(u * 2.5) % 2] : catTex; if (q.m.material.map !== t) { q.m.material.map = t; q.m.material.needsUpdate = true; } q.m.visible = show; if (q.bench && root) { const B = q.bench; root.worldToLocal(q.m.getWorldPosition(benchV)); const d = Math.hypot(benchV.x - leadAt.x, benchV.z - leadAt.z); // 人との近さ（主人公の足もと。前はカメラが追う所で、カメラが寄るまで主人公から数マスずれていた。2026-12-11）
        if (!B.away && d < BENCH_SCARE) { B.away = true; B.t = now; } else if (B.away) { if (d > BENCH_BACK) { B.far ||= now; if (now - B.far > BENCH_WAIT && now - B.t > BENCH_JUMP) { B.away = false; B.t = now; B.far = 0; } } else B.far = 0; }
        const k0 = Math.min(1, (now - B.t) / BENCH_JUMP), k = B.away ? k0 : 1 - k0, dx = 0.55 * k, dy = 0.3 * Math.sin(Math.PI * k) - 0.45 * k * k; // 右へぴょんと飛びおりる（もどるときは逆にのぼる）
        q.m.position.set(B.x0 + dx, B.y0 + dy, q.m.position.z); q.tl.position.set(B.tx + dx, B.ty + dy, q.tl.position.z); q.m.material.opacity = q.tl.children[0].material.opacity = 1 - k; }
      if (q.tl) { q.tl.visible = show; q.tl.rotation.z = -0.5 + 0.3 * Math.sin(now * 1.3 + q.ph) + (u < 2.4 ? 0 : 0.12 * Math.sin(now * 5.1 + q.ph) * Math.max(0, Math.sin(now * 0.4 + q.ph))); } if (q.ey) q.ey.visible = show && u >= 2.4 && (now * 0.23 + q.ph) % 1 > 0.03; } // 14 秒に1回、2.4 秒だけ前足で顔を洗う
    for (const q of vanes) { // 風見鶏：ふだんはゆっくり向きを変え（横向き＝絵いっぱい、こちら向き＝細く）、ときどき向こう側を向く。風のひと吹きが来ると、くるっと風上（西＝左）を向く
      if (q.wx === undefined) q.wx = q.cock.getWorldPosition(new THREE.Vector3()).x;
      const th = (1.4 * Math.sin(now * 0.11 + q.ph) + 0.5 * Math.sin(now * 0.37 + q.ph * 1.7)) * (1 - Math.min(1, gustAt(q.wx) * 1.6)), c = Math.cos(th), tex = vaneTex[c >= 0 ? 0 : 1];
      if (q.cock.material.map !== tex) { q.cock.material.map = tex; q.cock.material.needsUpdate = true; if (q.rims?.[1]) { q.rims[1].material.map = vaneRimTex[vaneTex.indexOf(tex)]; q.rims[1].material.needsUpdate = true; } }
      for (const rm of q.rims || []) rm.material.opacity = 0.85 * (q.fadeM?.opacity ?? 1); /* 家が透けたら、ふちもいっしょに */ q.cock.scale.x = Math.max(0.08, Math.abs(c)); q.cock.visible = show;
    }
    if (candleWalks.length && candleWalks[0].root !== root) candleWalks = candleWalks.filter((q) => q.root === root);
    for (const q of candleWalks) { const t = (now + q.ph) % CANDLE_GAP, sp = q.sp, fo = (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up); sp.visible = show && t < CANDLE_DUR && fo > 0.05; if (!sp.visible) continue;
      const back = Math.floor((now + q.ph) / CANDLE_GAP) % 2, [A, B] = back ? [q.wins[1], q.wins[0]] : q.wins, k = t / CANDLE_DUR, e = k * k * (3 - 2 * k), x = A.x + (B.x - A.x) * e; // 行きと帰りで向きをかえる。歩きはじめと終わりはゆっくり
      const inWin = Math.max(...q.wins.map((w) => Math.max(0, Math.min(1, (w.hw * 1.1 - Math.abs(x - w.x)) / (w.hw * 0.5))))); // 窓の前だけ明るく、壁のうしろでは見えない
      sp.position.set(x, A.y + (B.y - A.y) * e + Math.sin(t * 3.1) * 0.02, 0.05); q.up.worldToLocal(camera.getWorldPosition(glintCam)); { const d = glintCam.distanceTo(sp.position); sp.position.lerp(glintCam, Math.min(0.6, d * 0.5) / Math.max(d, 1e-3)); }
      const sz = A.h * 2.4 /* 1.5 では、もう灯っている窓の明るさにまぎれた */; sp.scale.set(sz, sz, 1); sp.material.opacity = inWin * 1.0 * fo * (0.9 + 0.1 * Math.sin(t * 13)); } // 火のゆらぎ
    if (shakes.length && shakes[0].root !== root) shakes = shakes.filter((q) => q.root === root);
    for (const q of shakes) { const t = (now + q.ph) % SHAKE_GAP, fo = (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up), on = show && t < SHAKE_DUR + 1.3; q.up.worldToLocal(camera.getWorldPosition(glintCam));
      const toCam = (/** @type {any} */ o) => { const d = glintCam.distanceTo(o.position); o.position.lerp(glintCam, Math.min(0.6, d * 0.5) / Math.max(d, 1e-3)); }; // 家の絵の板より手前に（花箱のしずくと同じ）
      const out = on && t < SHAKE_DUR ? Math.min(1, t / 0.3, (SHAKE_DUR - t) / 0.3) : 0, sn = (t - 0.4) / 0.6, k = Math.floor(sn), fl = k >= 0 && k < 4 && sn - k < 0.3 ? Math.sin((sn - k) / 0.3 * Math.PI) : 0; // 0.6 秒ごとに4回、ぱっとはねあげる
      q.cloth.visible = out > 0.01; if (q.cloth.visible) { q.cloth.position.set(q.x, q.y0 + 0.02, 0.06); toCam(q.cloth); q.cloth.scale.set(SHAKE_W * (1 + 0.15 * fl), SHAKE_H * out * (1 - 0.5 * fl), 1); q.cloth.material.rotation = 0.3 * fl * (k % 2 ? 1 : -1); q.cloth.material.opacity = fo; }
      q.dust.forEach((d, i) => { const a = t - 0.45 - i * 0.6, vis = on && a > 0 && a < 1.3; d.visible = vis; if (!vis) return; // はたくたびに、ほこりがふわっと出て、横へ流れて消える
        d.position.set(q.x + (i % 2 ? 0.12 : -0.12) + a * 0.35, q.y0 - SHAKE_H * 0.55 + a * 0.18, 0.08); toCam(d); const g2 = 0.25 + a * 0.4; d.scale.set(g2, g2 * 0.8, 1); d.material.opacity = 0.55 * (1 - a / 1.3) * fo; }); }
    if (drips.length && drips[0].root !== root) drips = drips.filter((q) => q.root === root);
    for (const q of drips) { const t = quietMotion() ? -1 : (now + q.ph) % DRIP_GAP, fo = (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up), fall = Math.sqrt(2 * q.y0 / 9.8); q.up.worldToLocal(camera.getWorldPosition(glintCam)); const toCam = (/** @type {any} */ o) => { const d = glintCam.distanceTo(o.position); o.position.lerp(glintCam, Math.min(0.6, d * 0.5) / Math.max(d, 1e-3)); }; // 3つのしずくが、少しずつおくれて落ちる。家の絵の板より手前に見えるよう、カメラへ少し出す（けむりと同じ）
      q.drops.forEach((d, i) => { const tt = t - i * 0.55, sp = q.splash[i], on = show && tt >= 0;
        const f = on && tt < fall; d.visible = f; if (f) { d.position.set(q.x + (i - 1) * 0.07, q.y0 - 4.9 * tt * tt, 0.06); toCam(d); d.scale.set(DRIP_SIZE * 0.6, DRIP_SIZE * (1 + tt), 1); d.material.opacity = 0.95 * fo; }
        const sv = on ? (tt - fall) / 0.35 : -1, so = sv >= 0 && sv < 1; sp.visible = so; if (so) { sp.position.set(q.x + (i - 1) * 0.07, 0.04, 0.08); toCam(sp); sp.scale.set(DRIP_SIZE * (1 + 3 * sv), DRIP_SIZE * (0.5 + 1.2 * sv), 1); sp.material.opacity = (1 - sv) * 0.9 * fo; } }); }
    if (dews.length && dews[0].root !== root) dews = dews.filter((q) => q.root === root);
    for (const q of dews) { const u = ((now + q.ph) % q.per) / DEW_FLASH, on = show && u < 1 && !quietMotion(); q.sp.visible = on; if (!on) continue; const k = Math.sin(Math.PI * u); q.sp.scale.setScalar(DEW_SIZE * (0.4 + 0.6 * k)); q.sp.material.opacity = k * standOf(q.up); q.sp.material.rotation = u * 0.6; } // ふっと光って消える
    if (straws.length && straws[0].root !== root) straws = straws.filter((q) => q.root === root);
    for (const q of straws) { // わらは屋根からはがれて、ゆれながら東へ流れて下へ落ちる。回りながら（細長いので、回ると長さが変わって見える）
      const u = quietMotion() ? -1 : ((now + q.ph) % STRAW_PER) / STRAW_FLY, on = show && u >= 0 && u <= 1; q.sp.visible = on; if (!on) continue;
      if (q.wx === undefined) q.wx = q.sp.parent.localToWorld(q.p0.clone()).x;
      const gs = gustAt(q.wx); q.sp.position.copy(q.p0).add(new THREE.Vector3(u * (1.4 + 2.2 * gs) + 0.2 * Math.sin(u * 7), 1.3 * Math.sin(u * Math.PI * 0.85) - u * u * 1.6, 0));
      q.sp.material.rotation = u * (5 + 4 * gs) + q.ph; q.sp.material.opacity = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.2) * (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up); }
    for (const q of smokes) { // ひとつのけむりは 6 秒で、上がりながら広がり、風で少し右へ流れて消える
      const u = (now / 6 + q.ph) % 1, sw = Math.sin(now * 0.9 + q.ph * 9) * 0.25 * u;
      if (q.wx === undefined) q.wx = q.sp.parent.localToWorld(q.p0.clone()).x;
      smokeAt.copy(q.p0).add(new THREE.Vector3(u * 1.1 + sw + SMOKE_GUST * u * gustAt(q.wx), u * 2.4 * (1 - 0.3 * gustAt(q.wx)), 0)); // 風のひと吹きが来ると、けむりは東へ大きくなびく（上ほど流れる）
      // 透ける物の塗る順：家の板より手前として塗らせる（水のきらめきと同じ。カメラへ向けて少し出す）
      q.sp.parent.worldToLocal(camera.getWorldPosition(glintCam)); const d = glintCam.distanceTo(smokeAt), k = Math.min(0.8, d * 0.5) / Math.max(d, 1e-3);
      q.sp.position.copy(smokeAt).lerp(glintCam, k);
      q.sp.visible = show; q.sp.material.opacity = (DAY ? 1 : 0.5) * (q.town ? (DAY ? 0.7 : SMOKE_NIGHT_TOWN) : 1) * Math.min(1, u / 0.12) * (1 - u) * (q.fadeM ? q.fadeM.opacity : 1) * standOf(q.up); /* 町の家は森の家より小さく見えるので、昼のけむりは少しうすく。夜の町は暗い空にとけて見えなかったので、少し濃く（2026-12-07） */
      q.sp.scale.setScalar((0.8 + 1.6 * u) * (q.sz ?? 1) * (1 - k)); q.sp.material.rotation = q.ph * 6 + u * 0.8;
    }
  }
  /** @type {{sp:any, root:any, at:number[][], ph:number, big?:number}[]} */ let glasses = [];
  /** @type {{sp:any, root:any, xr:number, z0:number, ph:number}[]} */ let mice = [];
  function updateGlints(/** @type {number} */ now, show = true) {
    if (glasses.length && glasses[0].root !== root) glasses = glasses.filter((q) => q.root === root);
    for (const q of glasses) { // 2.6 秒に1回、0.9 秒だけ光る。光るビンは毎回変わる
      const t = now / 2.6 + q.ph, c = Math.floor(t), u = (t - c) / 0.35, r = Math.sin(c * 12.9898 + q.ph) * 43758.5453, f = u < 1 ? Math.sin(u * Math.PI) : 0;
      const [x, y, z] = q.at[Math.floor((r - Math.floor(r)) * q.at.length)]; q.sp.position.set(x, y, z); q.sp.scale.setScalar((0.12 + 0.26 * f) * (q.big ?? 1)); /* 家の窓は大きいので光りも大きく（779-413） */ q.sp.visible = show && f > 0; q.sp.material.opacity = (q.sp.parent?.userData.fadeA ?? 1) ** 2 * (0.9 * f);
    }
    if (mice.length && mice[0].root !== root) mice = mice.filter((q) => q.root === root);
    for (const q of mice) { // 14 秒に1回：箱の右はしのかげから出て（0.6秒）、箱の前を真ん中まで走り（1.4秒）、止まって鼻をひくひく（1秒）、走ってもどり（1.2秒）、かげに入る（0.6秒）
      const u = (now + q.ph) % 14, S = 0.26, back = q.z0 - 0.2, front = q.z0 + 0.22; let x = q.xr, z = back, dir = -1, on = true;
      if (u < 0.6) z = back + (front - back) * (u / 0.6); else if (u < 2) { z = front; x = q.xr * (1 - (u - 0.6) / 1.4); } else if (u < 3) { z = front; x = 0; } else if (u < 4.2) { z = front; x = q.xr * ((u - 3) / 1.2); dir = 1; } else if (u < 4.8) { z = front + (back - front) * ((u - 4.2) / 0.6); dir = 1; } else on = false;
      const run = (u >= 0.6 && u < 2) || (u >= 3 && u < 4.2); q.sp.visible = show && on; q.sp.position.set(x, run ? Math.abs(Math.sin(u * 30)) * 0.015 : 0, z); const mt = dir < 0 ? mouseTex : mouseTexR; if (q.sp.material.map !== mt) { q.sp.material.map = mt; q.sp.material.needsUpdate = true; } q.sp.scale.set(S * 64 / 36 * (u >= 2 && u < 3 ? 1 + Math.sin(u * 40) * 0.03 : 1), S, 1);
    }
    if (glints.length && glints[0].root !== root) glints = glints.filter((q) => q.root === root);
    for (const q of glints) { // ひとつずつ、ちがう時に「きらっ」（光るたびに少し横へずれる）
      const T = 2.2, u = (now / T + q.ph * 0.31) % 1, c = Math.floor(now / T + q.ph * 0.31), r = Math.sin(c * 12.9898 + q.ph) * 43758.5453, rr = r - Math.floor(r);
      const f = u < 0.75 ? Math.sin(u / 0.75 * Math.PI) : 0;
      // 透ける物どうしは「物の位置」で奥から順に塗る。背の高い井戸では板のほうが手前あつかいになり、光が上から塗りつぶされた。
      // カメラへ向かって少し手前に出し（見える場所は同じ。近づくぶん小さく）、板より手前・前を通る人より奥として塗らせる
      q.sp.parent.worldToLocal(camera.getWorldPosition(glintCam)); const d = glintCam.distanceTo(q.p0), k = Math.min(0.7, d * 0.5) / Math.max(d, 1e-3);
      q.sp.position.copy(q.p0).lerp(glintCam, k);
      q.sp.visible = show; q.sp.material.opacity = q.op * (DAY ? 1 : 0.85) * f * (f > 0 ? fadeOf(q.fadeM, q.sp) ** 2 * standOf(q.up) : 1); /* 透けた井戸の上で、きらめきだけ強く残っていた。足し算の光は目立つので、板より早く薄く（2026-12-07） */ q.sp.scale.set(q.w * (1 - k), q.h * (1 - k), 1); q.sp.center.set(0.5 + (rr - 0.5) * 0.4, 0.5);
    }
  }
  const STAR_Y0 = 4.6, STAR_H = 2.4, STAR_Z = 1.4; // 奥の夜空の絵（手前の面は z≒1）のうち、画面に見える空の帯（城壁の上 4.2 から、画面の上のはしの高さ 6〜7 まで）

  let gust = null, gustRoot = null; const gustV = new THREE.Vector3();
  // 風にのる葉（2026-12-07 自動改善）：風のひと吹きといっしょに、葉が数枚、くるくる回りながら東へ飛んでいく（風そのものを目に見せる）。主人公のいる列のまわりだけ
  const GUST_LEAVES = 7;
  const gustAt = (/** @type {number} */ wx) => { const q = (wx - GUST.value.x) / 3.5; return GUST.value.y * Math.exp(-q * q); }; // 世界の横の位置での、風のひと吹きの強さ（0〜1）
  const gustFlame = (/** @type {number} */ g, /** @type {number} */ now, /** @type {number} */ ph) => 1 - g * (0.42 + 0.26 * Math.sin(now * 17 + ph) * Math.sin(now * 7.1 + ph * 2)); // 外の灯りの火（2026-12-08 自動改善）：風のひと吹きが通る間、火が小さくなって、ちらちらゆらぐ。過ぎると、もとにもどる
  const gustW = new THREE.Vector3(), gustM = new THREE.Matrix4();
  function updateGust(/** @type {number} */ now, show = true) { // 風のひと吹き：20〜45秒に1回、風の波が西のはしから東のはしへ 7 マス/秒でわたる。はじめと終わりは1秒かけて強まり・弱まる
    if (gustRoot !== root) {
      gustRoot = root; gust = null;
      if (root && map && (!interior || map.stage?.layers?.some((/** @type {any} */ l) => l.items?.some((/** @type {any} */ i) => i.maze)))) { // 1章ブックヌックの森の中にも風がわたる（2026-12-08）
        const g = new THREE.Group(), list = [];
        for (let i = 0; i < (CALM_TOWN.test(map.id || '') ? 0 : GUST_LEAVES); i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(['leaf_green1', 'leaf_green2', 'leaf_brown1'][i % 3]), color: DAY ? 0xffffff : LEAF_NIGHT, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1, opacity: 0 })); sp.scale.setScalar(0.26 + Math.random() * 0.1); g.add(sp); list.push({ sp, off: -3 + Math.random() * 3.5, dz: -3 + Math.random() * 5, h: 0.4 + Math.random() * 1.6, ph: Math.random() * 6.28, sp2: 5 + Math.random() * 4 }); }
        const wave = DAY && GRASS_WAVE_MAPS.test(map.id || '') ? new THREE.InstancedMesh(new THREE.PlaneGeometry(GRASS_WAVE_W, 1.02).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: grassWaveTex, color: GRASS_WAVE_COLOR, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }), map.height) : null; if (wave) { wave.frustumCulled = false; g.add(wave); } /* 行ごとに1枚ずつでは、風のあいだ描く回数が地図の行の数（20あまり）ふえた。濃さはどの行も同じなので、まとめて1回で描く（779-728） */ // 草原をわたる風のつや（779-706）：風の波の通る所で、草が東へなびいて葉の裏が光り、明るい帯が草原をすっとわたる
        g.visible = false; root.add(g); gust = { t0: now + 3 + Math.random() * 6, g, list, wave };
      }
    }
    if (!gust) { GUST.value.y = 0; return; }
    const dur = (map.width + 20) / GUST_SPEED, t = now - gust.t0;
    if (t > dur) { gust.t0 = now + GUST_GAP[0] + Math.random() * GUST_GAP[1]; GUST.value.y = 0; gust.g.visible = false; return; }
    if (t < 0) { GUST.value.y = 0; gust.g.visible = false; return; }
    const gx = -10 + GUST_SPEED * t, st = Math.min(1, t, dur - t) * (CALM_TOWN.test(map.id || '') ? CALM_GUST : 1);
    root.localToWorld(gustV.set(gx, 0, 0)); GUST.value.set(gustV.x, st);
    gust.g.visible = show;
    if (gust.wave) { const W = gust.wave, x = gx - 0.6, cx = Math.max(0, Math.min(map.width - 1, Math.floor(x))); for (let z = 0; z < W.count; z++) W.setMatrixAt(z, gustM.makeTranslation(x, heightOf(map, cx, z) * HU + 0.15 /* 0.03 は草の地面の下にかくれた */, z + 0.5)); W.instanceMatrix.needsUpdate = true; W.material.opacity = GRASS_WAVE_OP * st * Math.min(1, Math.max(0, (x + 1) / 2), Math.max(0, (map.width + 1 - x) / 2)); }
    for (const l of gust.list) { // 波より少しうしろを、波と同じ速さで。上下にうねり、くるくる回る
      const x = gx + l.off + Math.sin(t * 1.7 + l.ph) * 0.4, z = critLook.z + l.dz, cx = Math.max(0, Math.min(map.width - 1, Math.floor(x))), cz = Math.max(0, Math.min(map.height - 1, Math.floor(z)));
      l.sp.position.set(x, heightOf(map, cx, cz) * HU + l.h + Math.sin(t * 2.3 + l.ph) * 0.35, z); l.sp.material.rotation = t * l.sp2 + l.ph;
      l.sp.material.opacity = st * Math.min(1, Math.max(0, (x + 1) / 2), Math.max(0, (map.width + 1 - x) / 2)); // 地図のはしの外では見せない
    }
  }
  // 流れ星（2026-12-06 自動改善）：夜の草原の空を、ときどき（20〜40秒に1回）細い光の筋がすっと流れて消える。
  // 星の物語（シュテルネンリング）らしい夜の一瞬。またたく星と同じ奥の夜空の帯に出すので、家や木のうしろに隠れる。
  let shoot = null, shootRoot = null;
  const shootTex = texOf(canvas(256, 16, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.97, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; const v = g.createLinearGradient(0, 0, 0, h); g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, w, h); // 頭（右はし）が明るく、尾は細く消える
  }));
  const SHAFT_W = 2.2, SHAFT_H = 10.4, SHAFT_TILT = 0.38, SHAFT_Z = 9, SHAFT_Y = 4.2, SHAFT_OP = 0.8; // 光の筋：はば・長さ・かたむき・奥ゆき（家の前）・まん中の高さ・いちばん明るいときのこさ（昼の明るい町に足す光なので、0.35 ではほとんど見えなかった）
  const WIN_BIRD_SHADE = 0.85, WIN_BIRD_SHADE_OP = 0.55; // 床の光だまりをよぎる鳥のかげ：はば（マス）・こさ（0.5・0.45 では床の木目にまぎれる細い線だった）
  const MOON_FLOOR_GAIN = 1.1; // 月あかりの窓の形の明るさ（779-759）
  const LEAF_SHADE_OP = 0.9, LEAF_LIGHT_GAIN = 2.2; // 光だまりの木もれ日のこさ・明るさ（1 では暗い板の床にとけて見えなかった）
  const CURTAIN_W = 0.34, CURTAIN_SWAY = 0.16; // カーテン1枚のはば（窓のはばに対して）・風でふくらむ大きさ（すその角度）
  const DOOR_SPILL_GAP = 16, DOOR_SPILL_OPEN = 5, DOOR_SPILL_LEN = 2.6, DOOR_SPILL_OP = 0.9, DOOR_SPILL_COLOR = 0xffb868, DOOR_SPILL_DX = 0.12; // 戸口の灯り：何秒ごとに・あいている秒数・床の光の長さ（マス）・こさ・色・戸のまん中（家の絵から切りぬいた戸が無いときだけ使う。出口のマスの左はしから）
  const LEAK_ART = /workshop|repair/, LEAK_COLOR = 0xffa850, LEAK_GAIN = 1.8, LEAK_OP = 0.9, LEAK_PASS = 11, LEAK_POOL_LEN = 1.3, LEAK_POOL_OP = 0.55; // 工房の戸のすきまの灯り：どの家の絵か・色・明るさ（1 では細くてめだたなかった）・こさ・中を人が横切る間かく（秒）
  const SPIDER_GAP = 30, SPIDER_W = 0.48 /* 0.34 は奥の松の前で点だった */; // 糸でおりてくるクモ：間かく（秒）・大きさ（マス）
  const DANCE_GAP = 23, DANCE_DUR = 7, DANCE_TOP = 2.8, DANCE_R = 0.36, DANCE_W = 0.62 /* 0.4 は草の前でとけた */; // ちょうのダンス：くり返す間かく・続く秒・上がる高さ・回る半径（マス）・大きさ
  const SHOOT_GAP = [20, 20], SHOOT_DUR = 0.9; // 次の流れ星までの秒（最小, はば）と、1本が流れる秒
  function updateShooting(/** @type {number} */ now, show = true) {
    if (shootRoot !== root) {
      shootRoot = root; shoot = null;
      if (root && map && !interior && !DAY && /^meadow-/.test(map.id || '') && !forestBack()) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shootTex, color: 0xf4f0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
        sp.visible = false; root.add(sp); shoot = { sp, t0: now - SHOOT_DUR - 1, x: 0, y: 0, dx: 0, dy: 0 };
      }
    }
    if (!shoot) return;
    const s = shoot, u = (now - s.t0) / SHOOT_DUR;
    if (u > 1) { // 次の1本を決める：空の上のほうから、ななめ下へ（左右はランダム）
      s.t0 = now + SHOOT_GAP[0] + Math.random() * SHOOT_GAP[1]; const dir = Math.random() < 0.5 ? -1 : 1;
      s.x = map.width * (0.2 + Math.random() * 0.6); s.y = STAR_Y0 + STAR_H * (0.65 + Math.random() * 0.35); s.dx = dir * (3 + Math.random() * 1.5); s.dy = -(0.9 + Math.random() * 0.6);
      s.sp.material.rotation = Math.atan2(s.dy, s.dx); s.sp.visible = false; return;
    }
    if (u < 0) { s.sp.visible = false; return; }
    const e = 1 - (1 - u) * (1 - u); // はじめ速く、終わりはゆっくり
    s.sp.visible = show; s.sp.position.set(s.x + s.dx * e, s.y + s.dy * e, STAR_Z); s.sp.scale.set(1.2 + 1.2 * Math.sin(Math.PI * Math.min(1, u * 1.4)), 0.09, 1);
    s.sp.material.opacity = Math.pow(Math.sin(Math.PI * u), 0.7);
  }

  // 舞い落ちる葉（2026-12-06 自動改善）：エルデ森林で、木の葉がゆらゆら回りながらゆっくり落ちてくる。地面に着いたら、また上から。
  // 森の「時間が流れている」感じ（RPG の森でよくある環境演出）。夜は暗い色で少なめ。カメラの近くでは消す。
  let leaves = null, leavesRoot = null;
  /* 美術室の葉5・花びら3（2026-12-10 ART-CRITTERS。前は白い仮の絵に色をかけていた）。色は絵のまま、夜だけ暗くする */
  /** @type {Record<string, any>} */ const CRITTER_TEX = {}; const critterTex = (/** @type {string} */ f) => CRITTER_TEX[f] || (CRITTER_TEX[f] = (() => { if (/^leaf_|^petal/.test(f)) return mutedLeaf(f); const t = new THREE.TextureLoader().load('assets/critters/' + f + '.png'); t.colorSpace = THREE.SRGBColorSpace; t.userData = { keep: true }; return t; })());
  /** 葉の絵を、景色の水彩に合う色までくすませる（779-590：だいだいの葉が、緑の草原で花火のように目立った） @param {string} f */
  function mutedLeaf(f) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const t = new THREE.CanvasTexture(cv), im = new Image(); t.colorSpace = THREE.SRGBColorSpace; t.userData = { keep: true };
    im.onload = () => { const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')); g.drawImage(im, 0, 0, 64, 64); if (f.startsWith('petal')) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.3; g.drawImage(im, 0, 0, 64, 64); g.globalAlpha = 1; t.needsUpdate = true; return; } /* 花びら：うすい色なので、同じ絵を重ねて、すじと色を少し濃く */ g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.45; g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.5; g.fillStyle = '#b8a890'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(im, 0, 0, 64, 64); t.needsUpdate = true; };
    im.src = 'assets/critters/' + f + '.png'; return t; }
  // 昼の葉は、画面全体の色の補正（映画風）を外して、もとの絵の色のまま出す（779-584：補正で黄緑や黄色がまぶしくなっていた）
  const LEAF_NIGHT = 0x7c8290, PETAL_NIGHT = 0xa8a8b8;
  // 根もとのきのこ（2026-12-11 779-549・コードの絵のつなぎ）：エルデの森の木の根もとに、3本ひとかたまり。夜は青緑にほのかに光り、人が近づくと1本ずつ順に明るくなって、はなれるとゆっくりもどる
  const shroomDraw = (/** @type {boolean} */ lit) => texOf(canvas(112, 88, (g) => {
    for (const [x, top, r, lean] of [[29, 54, 17, -3], [85, 60, 14, 4], [57, 38, 24, 1]]) { // 左・右・まんなか（まんなかが手前）
      const st = g.createLinearGradient(x - 6, 0, x + 6, 0); st.addColorStop(0, lit ? '#a9c8bf' : '#ded2be'); st.addColorStop(1, lit ? '#5c8082' : '#a39277');
      g.fillStyle = st; g.strokeStyle = lit ? 'rgba(30,70,80,.6)' : 'rgba(92,70,52,.7)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x + lean - r * 0.24, top + 4); g.quadraticCurveTo(x - r * 0.2, 70, x - r * 0.36, 85); g.lineTo(x + r * 0.36, 85); g.quadraticCurveTo(x + r * 0.22, 70, x + lean + r * 0.24, top + 4); g.closePath(); g.fill(); g.stroke(); // 柄
      const cx = x + lean, cap = g.createRadialGradient(cx - r * 0.3, top - r * 0.5, 1, cx, top, r * 1.2); cap.addColorStop(0, lit ? '#e6f4ea' : '#cfa686'); cap.addColorStop(0.5, lit ? '#a2d2c8' : '#a27a5e'); cap.addColorStop(1, lit ? '#5f97a0' : '#75523f');
      g.fillStyle = cap; g.beginPath(); g.moveTo(cx - r, top + 4); g.bezierCurveTo(cx - r * 0.95, top - r * 1.05, cx + r * 0.95, top - r * 1.05, cx + r, top + 4); g.quadraticCurveTo(cx, top + r * 0.42, cx - r, top + 4); g.closePath(); g.fill(); g.stroke(); // かさ
      g.fillStyle = lit ? 'rgba(255,255,255,.85)' : 'rgba(250,238,216,.8)'; for (const [a, b, q] of [[-0.45, -0.25, 0.11], [0.05, -0.48, 0.13], [0.45, -0.16, 0.1]]) { g.beginPath(); g.ellipse(cx + a * r, top + b * r, q * r, q * r * 0.75, 0, 0, Math.PI * 2); g.fill(); } // かさの点
    }
    for (let i = 0; i < 26; i++) { const x = 12 + i * 3.5, y = 84 - Math.sin(i / 25 * Math.PI) * 4 + (i * 7) % 3; g.fillStyle = (lit ? ['#33443e', '#3f5448', '#2c3a38'] : ['#4a4c38', '#5a5a42', '#3e402f'])[i % 3]; g.beginPath(); g.ellipse(x, y, 4.2, 2.6 + (i * 5) % 3 * 0.6, 0, 0, Math.PI * 2); g.fill(); } // 根もとのこけ（地面から生えて見えるように）
  }));
  const SHROOM_N = 16, SHROOM_W = 0.95, SHROOM_NEAR = 3.4; /** @type {any[]|null} */ let shroomTex = null;
  /** @type {{g:any, list:any[]}|null} */ let shrooms = null; /** @type {any} */ let shroomsRoot = null;
  function updateShrooms(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, /** @type {number} */ dt, show = true) {
    if (shroomsRoot !== root) {
      shroomsRoot = root; shrooms = null;
      if (root && map && !interior && /^erde-/.test(map.id || '') && map.id !== 'erde-village' && map.collision) {
        shroomTex ||= [shroomDraw(false), shroomDraw(true)];
        const k = (/** @type {any} */ t) => (t.x * 37 + t.y * 91) % 101, fl = (/** @type {number} */ x, /** @type {number} */ y) => map.legend?.[map.collision[y]?.[x]] === 'floor', list = /** @type {any[]} */ ([]), g = new THREE.Group();
        const pines = (map.stage?.layers || []).flatMap((/** @type {any} */ l) => Array.isArray(l.items) ? l.items.filter((/** @type {any} */ i) => i.asset === 'placeholder:pine' && fl(i.x, i.y + 1)) : []).sort((/** @type {any} */ a, /** @type {any} */ b) => k(a) - k(b)); // すぐ手前があいている木だけ（やぶや岩にかくれない）
        for (const t of pines) {
          if (list.length >= SHROOM_N) break; if (list.some((q) => Math.hypot(q.x - t.x - 0.5, q.y - t.y - 1) < 3)) continue; // かたまらないように
          const side = fl(t.x + 1, t.y + 1) && (k(t) % 2 || !fl(t.x - 1, t.y + 1)) ? 1 : -1, x = t.x + 0.5 + side * 0.42, y = t.y + 1.12, h = heightOf(map, t.x, t.y + 1) * HU, w = SHROOM_W * (0.85 + (k(t) % 5) * 0.07);
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shroomTex[DAY ? 0 : 1], color: DAY ? 0xf0e8dc : 0x6a8a90, depthWrite: false, transparent: true, alphaTest: 0.1, fog: DAY })); sp.center.set(0.5, 0); sp.scale.set(w, w * 88 / 112, 1); sp.position.set(x, h, y); g.add(sp);
          const gl = DAY ? null : new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0x58d8cc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); if (gl) { gl.scale.set(w * 2.5, w * 1.5, 1); gl.position.set(x, h + w * 0.66, y + 0.02); g.add(gl); } /* 下のふちが地面で切れない高さ */
          const pool = DAY ? null : new THREE.Mesh(new THREE.PlaneGeometry(w * 2.8, w * 2), new THREE.MeshBasicMaterial({ map: moteTex, color: 0x58d8cc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); if (pool) { pool.rotation.x = -Math.PI / 2; pool.position.set(x, h + 0.03, y + 0.1); g.add(pool); } // 地面にうつる光
          list.push({ sp, gl, pool, x, y, w, ph: k(t) * 0.7, lit: 0 });
        }
        root.add(g); shrooms = { g, list };
      }
    }
    if (!shrooms) return;
    shrooms.g.visible = show; if (!show) return;
    const calm = quietMotion();
    for (const q of shrooms.list) {
      const up = critterUp(q.y); q.sp.scale.y = q.w * 88 / 112 * up; if (!q.gl) continue;
      let near = 99; for (const p of Object.values(place)) near = Math.min(near, Math.hypot(p.x + 0.5 - q.x, p.y + 0.5 - q.y));
      const want = near < SHROOM_NEAR ? 1 : 0; q.lit += (want - q.lit) * Math.min(1, dt * (want ? 2.6 : 0.7)); // 明るくなるのは早く、もどるのはゆっくり
      const br = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.9 + q.ph), L = 0.06 + 0.08 * br + 0.86 * q.lit;
      q.sp.material.color.setRGB(0.1 + 0.9 * L, 0.15 + 0.85 * L, 0.17 + 0.83 * L); q.gl.material.opacity = (0.04 + L * 0.4) * up; q.pool.material.opacity = (0.03 + L * 0.4) * up;
    }
  }

  // 森のはしの鹿（2026-12-11 779-551）：南の草原で、森の前の草を食べている。夜も出て、体は暗い青灰色、目だけが光を返してぼうっと光る（779-724）。ふるまいは core/deer.js、絵は deer-art.js（コードの絵のつなぎ）
  /** @type {Record<string, any>|null} */ let deerTex = null; /** @type {{g:any, m:any, sh:any, s:any}|null} */ let deer = null; /** @type {any} */ let deerRoot = null; const DEER_TALL = 2.2, DEER_EYE = 0.32; // 絵の高さ（マス。つのまで）・夜の目の光の大きさ
  const DEER_HEAD = /** @type {Record<string, number[]>} */ ({ graze: [172, 166, 0.95], leap: [166, 42, -0.1], stand: [156, 36, 0.12] }); // deer-art.js の頭の位置 [x, y, かたむき]（歩きは stand と同じ）
  function updateDeer(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ dt, show = true) {
    if (deerRoot !== root) {
      deerRoot = root; deer = null; const at = root && map && !interior ? DEER_AT[map.id] : null;
      if (at) {
        deerTex ||= Object.fromEntries([1, -1].flatMap((dir) => /** @type {const} */ (['stand', 'graze', 'walk1', 'walk2', 'leap']).map((q) => [q + dir, texOf(canvas(DEER_W * 2, DEER_H * 2, (c) => { c.scale(2, 2); drawDeer(c, q, dir); }))])));
        const g = new THREE.Group(), w = DEER_TALL * DEER_W / DEER_H, m = new THREE.Mesh(new THREE.PlaneGeometry(w, DEER_TALL).translate(0, DEER_TALL * (DEER_GROUND / DEER_H - 0.5), 0), new THREE.MeshBasicMaterial({ map: deerTex['graze-1'], color: DAY ? 0xdcdcdc : 0x56607a /* 夜：暗い青灰色。目の光が見えるように */, transparent: true, depthWrite: false, alphaTest: 0.05 }));
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.75, 0.7), new THREE.MeshBasicMaterial({ map: moteTex, color: 0x2a3018, transparent: true, depthWrite: false, opacity: 0.4 })); sh.rotation.x = -Math.PI / 2;
        const eye = DAY ? null : new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8f2a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); if (eye) { eye.scale.set(DEER_EYE, DEER_EYE, 1); g.add(eye); }
        g.add(sh, m); root.add(g); deer = { g, m, sh, eye, w, s: deerStart(at) };
      }
    }
    if (!deer) return;
    deer.g.visible = show; if (!show) return;
    const d = deerStep(deer.s, dt, Object.values(place).map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })), quietMotion()), up = critterUp(d.y), h = heightOf(map, Math.floor(d.x), Math.floor(d.y)) * HU;
    deer.m.material.map = /** @type {any} */ (deerTex)[d.pose + d.dir]; deer.m.material.opacity = d.alpha; deer.m.position.set(d.x, h + d.hop, d.y); deer.m.scale.y = up;
    deer.sh.position.set(d.x, h + 0.02, d.y + 0.02); deer.sh.material.opacity = 0.4 * d.alpha * up * (1 - d.hop * 0.6);
    if (deer.eye) { // 夜の目の光：絵の目の位置（頭の向き・ポーズごと）。草を食べて下を向くあいだはうすく、顔を上げるとはっきり
      const [hx, hy, hr] = DEER_HEAD[d.pose] ?? DEER_HEAD.stand, cx = DEER_W / 2 + d.dir * (hx + 4.5 * Math.cos(hr) + 2 * Math.sin(hr) - 100), cy = hy + 4.5 * Math.sin(hr) - 2 * Math.cos(hr);
      deer.eye.position.set(d.x + deer.w * (cx / DEER_W - 0.5), h + d.hop + DEER_TALL * (DEER_GROUND - cy) / DEER_H * up, d.y + 0.06); deer.eye.material.opacity = d.alpha * (d.pose === 'graze' ? 0.35 : 0.95);
    }
  }

  function updateLeaves(/** @type {number} */ now, show = true) {
    if (leavesRoot !== root) {
      leavesRoot = root; leaves = null;
      if (root && map && !interior && /^erde-|forest/.test(map.id || '') && map.id !== 'erde-village') {
        const g = new THREE.Group(), list = [];
        let sd = [...map.id].reduce((a, c) => (a * 43 + c.charCodeAt(0)) >>> 0, 3); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const n = DAY ? 22 : 12;
        for (let i = 0; i < n; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(['leaf_green1', 'leaf_green2', 'leaf_brown1'][i % 3]), color: DAY ? 0xffffff : LEAF_NIGHT, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.1 }));
          sp.scale.setScalar(0.32 + rnd() * 0.1); g.add(sp);
          list.push({ sp, x: 1 + rnd() * (map.width - 2), y: 1 + rnd() * (map.height - 2), ph: rnd() * 100, fall: 0.35 + rnd() * 0.25, top: 4 + rnd() * 2 });
        }
        root.add(g); leaves = { g, list };
      }
    }
    if (!leaves) return;
    leaves.g.visible = show;
    const dx = critLook.x - camera.position.x, dz = critLook.z - camera.position.z, dl = Math.hypot(dx, dz) || 1;
    for (const l of leaves.list) {
      const t = now + l.ph, cyc = l.top / l.fall, k = (t % cyc) / cyc, n0 = Math.floor(t / cyc); // k：落ちはじめ 0 → 地面 1
      const x = l.x + Math.sin(n0 * 3.1) * 2 + Math.sin(t * 1.3) * 0.5, y = l.y + Math.cos(n0 * 1.7) * 2;
      l.sp.position.set(x, heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(y)))) * HU + 0.05 + l.top * (1 - k), y);
      l.sp.material.rotation = Math.sin(t * 2.1) * 1.2;
      const near = Math.max(0, Math.min(1, ((x - camera.position.x) * dx / dl + (y - camera.position.z) * dz / dl - dl * 0.5) / (dl * 0.2)));
      l.sp.material.opacity = near * Math.min(1, k * 8, (1 - k) * 8); // 出るときと着くときは、ふっと
    }
  }

  // 足もとの落ち葉（2026-12-07 自動改善）：エルデ森林（と森のブックヌック）を歩くと、地面の落ち葉がかさっと小さくはねて、うしろに落ちて、少しして消える
  /** @type {{g:any, list:any[], last:Record<string,{t:number,x:number,y:number}>, i:number}|null} */ let kick = null; /** @type {any} */ let kickRoot = null;
  const KICK_AIR = 0.75, KICK_REST = 3;
  function updateKick(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) {
    if (kickRoot !== root) {
      kickRoot = root; kick = null;
      if (root && map && map.id !== 'erde-village' && (interior ? map.stage?.look === 'forest' : /^erde-|forest/.test(map.id || ''))) {
        const g = new THREE.Group();
        const list = Array.from({ length: 40 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(['leaf_brown1', 'leaf_brown2', 'leaf_brown2'][i % 3]), color: DAY ? 0xffffff : LEAF_NIGHT, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.05, opacity: 0 })); sp.visible = false; g.add(sp); return { sp, t0: -99, x: 0, y: 0, vx: 0, vy: 0, up: 0, ph: 0 }; });
        root.add(g); kick = { g, list, last: {}, i: 0 };
      }
    }
    if (!kick) return;
    kick.g.visible = show;
    for (const [id, p] of Object.entries(place)) {
      const L = kick.last[id];
      if (!L) { kick.last[id] = { t: now, x: p.x, y: p.y }; continue; }
      if (!p.walk || !show || now - L.t < 0.34) continue;
      const dx = p.x - L.x, dy = p.y - L.y, len = Math.hypot(dx, dy); L.t = now; L.x = p.x; L.y = p.y;
      if (len < 0.15 || len > 4) continue; // その場で向きを変えただけ・場所が飛んだとき
      for (let k = 0, n = Math.random() < 0.4 ? 2 : 1; k < n; k++) { const l = kick.list[kick.i++ % kick.list.length], a = Math.random() * 6.28; l.t0 = now + k * 0.06; l.x = p.x + 0.5 + Math.cos(a) * 0.2; l.y = p.y + 0.75 + Math.sin(a) * 0.1; l.vx = -dx / len * 0.35 + Math.cos(a) * 0.45; l.vy = -dy / len * 0.2 + Math.abs(Math.sin(a)) * 0.2; l.up = 0.22 + Math.random() * 0.22; l.ph = Math.random() * 6.28; l.sp.scale.setScalar(0.2 + Math.random() * 0.07); }
    }
    for (const l of kick.list) {
      const t = now - l.t0; l.sp.visible = t > 0 && t < KICK_AIR + KICK_REST; if (!l.sp.visible) continue;
      const q = Math.min(1, t / KICK_AIR), x = l.x + l.vx * q, y = l.y + l.vy * q;
      l.sp.position.set(x, heightLerp(map, x - 0.5, y - 0.5) * HU + 0.06 + l.up * 4 * q * (1 - q), y); l.sp.material.rotation = l.ph + q * 3; l.sp.material.opacity = Math.min(1, t * 12, (KICK_AIR + KICK_REST - t) / 1.2);
    }
  }

  // 街灯・屋台の光源の使い回し（2026-12-08 自動改善）：光源は1つごとに、画面の全部の点で計算がふえる。街灯をたくさん立てても重くならないよう、本物の光源は 4 か 8 個だけにして、カメラの前の近い灯りから順に使う。
  // ガラスの光・足もとの輪は絵なので、遠い街灯もちゃんと灯って見える。光源がべつの街灯へ移るときは、いちど暗くしてから移して、ふわっと明るくする。数を 4・8 にそろえたので、町のあいだを移っても光の計算を組み直さない
  /** @type {{m:any, op:number, z:number}[]} 出入口の足もとの光と、扉の板とつながっていない戸口の影（op＝ふだんの濃さ） */ let exitLit = [];
  /** @type {{P:any, l:any, w:number}[]} */ let lampPool = []; let lampPoolT = 0; const lampW = new THREE.Vector3();
  function updateLampPool(/** @type {number} */ now) {
    const dt = Math.min(0.1, Math.max(0, now - lampPoolT)); lampPoolT = now; if (!lampPool.length) return;
    const far = lights.filter((l) => l.far);
    for (const l of far) { const q = l.far; if (!q.at || q.slot || !l.L.intensity) q.at = (q.at || new THREE.Vector3()).copy(root.worldToLocal(l.L.getWorldPosition(lampW))); /* 本が開くあいだはページごと動く */ q.d = Math.hypot((q.at.x - cam.x) * 0.8, q.at.z - (cam.z - 3)) - q.dist * 0.4 - (q.slot ? 0.8 : 0) + (l.L.intensity > 0 ? 0 : 100); } // いま使っている灯りは少しひいき（境目で行ったり来たりしない）
    const want = new Set(far.sort((a, c) => a.far.d - c.far.d).slice(0, lampPool.length));
    for (const s of lampPool) {
      if (s.l && !want.has(s.l)) { s.w = Math.max(0, s.w - dt * 3); if (!s.w) { s.l.far.slot = null; s.l = null; } }
      if (!s.l) for (const l of want) if (!l.far.slot) { s.l = l; l.far.slot = s; s.w = 0; s.P.color.set(l.far.color); s.P.distance = l.far.dist; break; }
      if (s.l && want.has(s.l)) s.w = Math.min(1, s.w + dt * 3);
      s.P.intensity = s.l ? s.l.L.intensity * s.w : 0; if (s.l) s.P.position.copy(s.l.far.at);
    }
  }

  // 巣箱の小鳥（2026-12-08 自動改善）：昼、ときどき穴から小鳥が出てきて、とまり木できょろきょろする。だれかが近づくと、すぐ穴に引っこみ、しばらく出てこない。絵はコードの仮の絵
  /** @type {{sp:any, root:any, hole:number, perch:number, x:number, y:number, ph:number, out:number, scare:number, t:number, fadeM:any}[]} */ let nestBirds = [];
  const NEST_SIZE = 0.36, NEST_CYC = 22, NEST_SHY = 2.3, NEST_HIDE = 7;
  const nestBirdTex = [1, -1].map((s) => texOf(canvas(160, 160, (g) => { // コマドリ（2026-12-08 羽毛を描き直し）。s：1＝右向き、-1＝左向き（反転せず、座標で描き分ける）。32×32 の枠
    g.scale(5, 5); g.lineCap = 'round'; const X = (/** @type {number} */ x) => 16 + s * x, F = (/** @type {number[]} */ [x, y, rx, ry, a], /** @type {string} */ t, /** @type {string} */ l, /** @type {string[]} */ c, /** @type {number} */ n, d = 2.2) => furPart(g, [X(x), y, rx, ry, s * a], t, l, c, n, s > 0 ? d : Math.PI - d), B = ['#b0906c', '#94744e', '#7a5c3e', '#5e4630'], O = ['#f0a868', '#de8846', '#c06c30'];
    g.strokeStyle = '#6a5038'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(X(-5), 22); g.lineTo(X(-11), 28); g.stroke(); g.strokeStyle = '#4e3a28'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(X(-5.6), 23.4); g.lineTo(X(-11), 28.6); g.stroke(); // 尾
    g.strokeStyle = '#5a4030'; g.lineWidth = 0.8; for (const x of [0.5, 3.5]) { g.beginPath(); g.moveTo(X(x), 26); g.lineTo(X(x + 0.4), 30); g.stroke(); } // 足
    F([0, 19.2, 8.6, 8, 0.5], '#a08058', '#6c5238', B, 150); F([2.6, 24, 5.2, 3.4, 0], '#f2e8d4', '#d4c4a8', ['#fff8ea', '#e4d6bc', '#c4b294'], 60); F([4.4, 18.4, 5, 5.6, 0.1], '#e4924e', '#cc7a3c', O, 110, 1.9); // 体・白いおなか・だいだいの胸
    F([3, 10.4, 5.8, 5.4, 0], '#a48660', '#846848', B, 90, 2.6); F([5.4, 12.4, 3.6, 3.6, 0], '#e89a56', '#d4803e', O, 50, 1.9); // 頭と顔
    F([-3.4, 19, 3.6, 6.6, 0.7], '#8e7050', '#553f2c', B, 60, 2.2); g.strokeStyle = 'rgba(62,44,30,.8)'; g.lineWidth = 0.45; for (const k of [0, 1.5, 3]) { g.beginPath(); g.moveTo(X(-1 - k * 0.6), 17 + k); g.quadraticCurveTo(X(-4.6 - k * 0.4), 20 + k, X(-7.4), 23.4 + k * 0.5); g.stroke(); } // たたんだ羽
    g.fillStyle = '#4a3c30'; g.beginPath(); g.moveTo(X(8.2), 9.6); g.quadraticCurveTo(X(10.6), 9.8, X(12), 11.2); g.quadraticCurveTo(X(10), 12, X(8.2), 11.8); g.fill(); g.fillStyle = '#1a120c'; g.beginPath(); g.arc(X(5), 9.4, 1.25, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(5.4), 8.9, 0.42, 0, Math.PI * 2); g.fill(); // くちばしと目
  })));
  function updateNestBirds(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (nestBirds.length && nestBirds[0].root !== root) nestBirds = nestBirds.filter((q) => q.root === root);
    for (const q of nestBirds) {
      const dt = Math.min(0.1, Math.max(0, now - q.t)), c = (now / NEST_CYC + q.ph) % 1; q.t = now;
      if (Object.values(place).some((p) => Math.hypot(p.x + 0.5 - q.x, p.y + 0.5 - q.y) < NEST_SHY)) q.scare = now;
      const want = c > 0.2 && c < 0.85 && now - q.scare > NEST_HIDE ? 1 : 0;
      q.out += (want - q.out) * (1 - Math.exp(-(want ? 3 : 9) * dt));
      q.sp.visible = show && q.out > 0.04; if (!q.sp.visible) continue;
      const look = Math.sin(now * 0.9 + q.ph * 9) + 0.6 * Math.sin(now * 2.3) > 0 ? 0 : 1, hop = Math.max(0, Math.sin(now * 1.7) - 0.9) * 0.35, k = 0.3 + 0.7 * q.out;
      q.sp.material.map = nestBirdTex[look]; q.sp.scale.setScalar(NEST_SIZE * k);
      q.sp.position.set(0, q.hole + (q.perch + NEST_SIZE * 0.4 - q.hole) * q.out + hop * q.out, 0.06); q.sp.material.opacity = Math.min(1, q.out * 4) * fadeOf(q.fadeM, q.sp);
    }
  }

  // 花から舞う綿毛（2026-12-07 自動改善）：草原と王道（2026-12-08）の野の花のそばをだれかが歩くと、白い綿毛が数つぶ、ふわっと浮いて東の風に流れ、うすれて消える。同じ花は15秒に1回まで
  /** @type {{g:any, beds:{x:number,y:number,t0:number,near:boolean}[], list:any[], i:number}|null} */ let fluff = null; /** @type {any} */ let fluffRoot = null;
  const FLUFF_LIFE = 5.5;
  const fluffTex = texOf(canvas(48, 48, (g) => { // 綿毛1つ：上に開いた細い毛と、下にさがった小さな種
    g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 1.8;
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i / 8 * 0.84); g.beginPath(); g.moveTo(24, 24); g.lineTo(24 + Math.cos(a) * 19, 24 + Math.sin(a) * 17); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(24 + Math.cos(a) * 19, 24 + Math.sin(a) * 17, 2.2, 0, 6.3); g.fill(); }
    g.strokeStyle = '#e8dcc0'; g.beginPath(); g.moveTo(24, 24); g.lineTo(24, 40); g.stroke(); g.fillStyle = '#a08a5c'; g.beginPath(); g.ellipse(24, 42, 2.2, 4, 0, 0, 6.3); g.fill();
  }));
  /** @type {{root:any, g:any, beds:{x:number,y:number,up:number}[], list:any[], sps:any[]}|null} */ let flock = null;
  /** @type {any[]} */ let ponds = [];
  function makePond(/** @type {{x:number,z:number,w:number,d:number}} */ g) { // 水面・波の輪・きらめき・岸のかえる。夜は月がうつる
    const flat = (/** @type {any} */ map, /** @type {number} */ w, /** @type {number} */ d, /** @type {any} */ o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o })); m.rotation.x = -Math.PI / 2; root.add(m); return m; };
    const water = flat(texOf(canvas(1024, 512, (c, W, H) => pondArt(c, W, H, DAY))), g.w, g.d, { color: DAY ? 0xf2f2ee : 0xd8dcf0 }); water.position.set(g.x, 0.022, g.z); water.renderOrder = -2;
    const rings = [0, 1, 2].map(() => { const m = flat(rippleTex, 1, 0.5, { opacity: 0, color: DAY ? 0xffffff : 0xa8bce8 }); m.renderOrder = -1; return { m, t0: -99, x: 0, z: 0, s: 1 }; });
    const moon = DAY ? null : flat(moteTex, 0.9, 1.5, { color: 0xdfe8ff, blending: THREE.AdditiveBlending, opacity: 0.7 }); if (moon) { moon.position.set(g.x + g.w * 0.08, 0.03, g.z + g.d * 0.12); moon.renderOrder = -1; }
    const glints = Array.from({ length: 5 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glitterTex[i % 2], color: DAY ? 0xffffff : 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.position.set(g.x + g.w * (-0.22 + i * 0.11), 0.08, g.z + g.d * 0.2 * Math.sin(i * 2.3)); root.add(sp); return sp; });
    const frog = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.61), new THREE.MeshBasicMaterial({ map: frogTex[0], color: DAY ? 0xd2b4b0 : 0x86706c, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); root.add(frog);
    return { root, g, water, rings, moon, glints, frog, fx: g.x - g.w * 0.3, fz: g.z + g.d * 0.5, jump: -99, next: 2 };
  }
  function updatePonds(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) { // ときどき波の輪が広がる。人がそばを歩くと、岸のかえるが水へ飛びこみ、人がいなくなると岸へもどる
    if (ponds.length && ponds[0].root !== root) ponds = ponds.filter((q) => q.root === root);
    const calm = quietMotion();
    for (const q of ponds) { const g = q.g, ring = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ s) => { const r = q.rings.reduce((/** @type {any} */ a, /** @type {any} */ b) => b.t0 < a.t0 ? b : a); r.t0 = now; r.x = x; r.z = z; r.s = s; };
      if (now > q.next || q.next > now + 9) { ring(g.x + (Math.random() - 0.5) * g.w * 0.55, g.z + (Math.random() - 0.5) * g.d * 0.45, 0.8 + Math.random() * 0.5); q.next = now + 2.6 + Math.random() * 3; }
      for (const r of q.rings) { const u = (now - r.t0) / 2.2; r.m.visible = show && u >= 0 && u < 1; if (r.m.visible) { const s = r.s * (0.15 + 1.15 * Math.sqrt(u)); r.m.position.set(r.x, 0.032, r.z); r.m.scale.set(s, s, 1); r.m.material.opacity = 0.8 * (1 - u); } }
      if (q.moon) { q.moon.visible = show; q.moon.scale.x = 1 + (calm ? 0 : 0.12 * Math.sin(now * 2.1) + 0.06 * Math.sin(now * 5.3)); }
      q.glints.forEach((/** @type {any} */ sp, /** @type {number} */ i) => { const u = (now * 0.35 + i * 0.37) % 1, k = u < 0.6 ? Math.sin(u / 0.6 * Math.PI) : 0; sp.visible = show && k > 0; sp.material.opacity = k * (DAY ? 0.9 : 0.6); sp.scale.set(g.w * 0.3, g.d * 0.14, 1); }); /* ひらたくちらばる光（779-589） */
      const near = Object.values(place).some((p) => Math.hypot(p.x + 0.5 - q.fx, p.y + 0.5 - q.fz) < 2.6), t = now - q.jump;
      if (near && t > 8 && !q.in) { q.jump = now; q.in = true; q.splash = false; } else if (!near && q.in && t > 8) { q.in = false; q.jump = now - 99; }
      const k = Math.min(1, t / 0.55), air = q.in && k < 1, f = q.frog; f.visible = show && (!q.in || air); // 飛びこむ 0.55 秒
      if (q.in && k >= 1 && !q.splash) { q.splash = true; ring(q.fx + 1.1, q.fz - 0.8, 1.7); q.next = now + 3; }
      if (f.visible) { const puff = !air && now % 9 < 2.4 && (now % 0.8) < 0.45, tx = frogTex[puff ? 1 : 0]; if (f.material.map !== tx) { f.material.map = tx; f.material.needsUpdate = true; }
        f.position.set(q.fx + (air ? 1.1 * k : 0), 0.28 + (air ? (calm ? 0.2 : 0.75) * Math.sin(Math.PI * k) - 0.2 * k : 0), q.fz - (air ? 0.8 * k : 0)); const z = Math.min(1, f.position.distanceTo(root.worldToLocal(camera.getWorldPosition(glintCam))) * FROG_NEAR_K); f.scale.set(z, z, 1); }
    }
  }
  function updateFlock(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) { // 花畑の群れ（779-558）：ラベンダーの穂の蝶（夜は蛍）。動きの決まりは src/core/flock.js
    if (flock?.root !== root) {
      flock = null; const beds = root && map && !interior ? boards.filter((/** @type {any} */ b) => b.name === 'placeholder:garden_flower_lavender').map((/** @type {any} */ b) => ({ x: (b.x0 + b.x1) / 2, y: b.z + 0.08, up: (b.artH ?? b.h) * 0.92 + heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU })) : [];
      if (beds.length < FLOCK_MIN) { flock = { root, g: null, beds, list: [], sps: [] }; return; }
      const g = new THREE.Group(), list = flockStart(beds, DAY ? 9 : 14, Math.random);
      const sps = list.map((_, i) => { const sp = new THREE.Sprite(DAY ? new THREE.SpriteMaterial({ map: butterflyTex, color: [0xfffaf0, 0xf8dc78, 0xddd2fc][i % 3], toneMapped: false, depthWrite: false, transparent: true, fog: false }) : new THREE.SpriteMaterial({ map: glowTex, color: 0xd6ff8c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.renderOrder = 1; g.add(sp); return sp; });
      root.add(g); flock = { root, g, beds, list, sps };
    }
    const F = /** @type {NonNullable<typeof flock>} */ (flock); if (!F.g) return; F.g.visible = show; if (!show) return;
    const calm = quietMotion(), dx = critLook.x - camera.position.x, dz = critLook.z - camera.position.z, dl = Math.hypot(dx, dz) || 1;
    flockStep(F.list, F.beds, Object.values(place).filter((p) => p.walk).map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })), now, Math.random);
    F.list.forEach((l, i) => { const p = flockAt(l, F.beds, now, calm), sp = F.sps[i]; sp.position.set(p.x, p.h, p.y);
      const vis = Math.max(0, Math.min(1, ((p.x - camera.position.x) * dx / dl + (p.y - camera.position.z) * dz / dl - dl * 0.5) / (dl * 0.2))); /* カメラのすぐ前では消す */
      if (DAY) { const w = p.fly && !calm ? 0.3 + 0.7 * Math.abs(Math.sin(now * 15 + l.ph)) : 0.55 + 0.4 * Math.sin(now * (calm ? 0 : 1.6) + l.ph); sp.scale.set(0.36 * Math.max(0.2, w), 0.36, 1); sp.material.opacity = vis; }
      else { sp.scale.setScalar(p.fly ? 0.36 : 0.26); sp.material.opacity = vis * (p.fly ? 0.95 : 0.4 + 0.25 * Math.sin(now * (calm ? 0 : 1.1) + l.ph)); }
    });
  }
  /** @type {any} */ let flockS = null, sheepTex = null;
  function updateSheep(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) { // 放牧地のひつじ（779-569）：地図の stage.sheep（歩ける広さ・大人の数）。子ひつじは1匹、2匹めのそばをついて歩く。ふるまいは src/core/sheep.js
    if (flockS?.root !== root) { const pen = root && map && !interior ? map.stage?.sheep : null; flockS = { root, pen, list: [] }; if (!pen) return;
      sheepTex ||= Object.fromEntries([0, 1].flatMap((lamb) => [1, -1].flatMap((dir) => /** @type {const} */ (['stand', 'graze', 'walk1', 'walk2', 'sleep']).map((q) => [q + dir + lamb, texOf(canvas(SHEEP_W * 2, SHEEP_H * 2, (c) => { c.scale(2, 2); drawSheep(c, q, dir, !!lamb); }))]))));
      const g = new THREE.Group(); root.add(g); flockS.g = g;
      for (let i = 0; i <= pen.count; i++) { const lamb = i === pen.count, tall = lamb ? 0.95 : 1.55 + (i % 2) * 0.12, w = tall * SHEEP_W / SHEEP_H, m = new THREE.Mesh(new THREE.PlaneGeometry(w, tall).translate(0, tall * (SHEEP_GROUND / SHEEP_H - 0.5), 0), new THREE.MeshBasicMaterial({ map: sheepTex['graze10'], color: DAY ? 0xe6e2da : 0x7c7690, transparent: true, alphaTest: 0.3 }));
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.95, 0.6 * tall / 1.5), new THREE.MeshBasicMaterial({ map: moteTex, color: 0x2a3018, transparent: true, depthWrite: false, opacity: 0.42 })); sh.rotation.x = -Math.PI / 2; g.add(sh, m); flockS.list.push({ m, sh, lamb }); } }
    const V = flockS; if (!V.g) return; V.g.visible = show; if (!show) return; const calm = quietMotion(), people = Object.values(place).map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
    V.list.forEach((/** @type {any} */ q, /** @type {number} */ i) => { const mom = Math.min(1, V.pen.count - 1), d = sheepAt(q.lamb ? mom : i, V.pen.count, q.lamb ? now - 0.7 : now, V.pen, people, !DAY, calm), walk = d.pose.startsWith('walk');
      const x = d.x + (q.lamb ? 0.75 : 0), y = d.y + (q.lamb ? 0.35 : 0), h = heightOf(map, Math.floor(x), Math.floor(y)) * HU, hop = q.lamb && walk ? Math.abs(Math.sin(now * 9)) * 0.14 : 0, t = sheepTex[d.pose + d.dir + (q.lamb ? 1 : 0)];
      if (q.m.material.map !== t) q.m.material.map = t; q.m.position.set(x, h + hop, y); q.m.scale.y = critterUp(y) * (d.pose === 'sleep' && !calm ? 1 + 0.022 * Math.sin(now * 1.5 + i * 1.9) : 1); q.sh.position.set(x, h + 0.02, y + 0.03); });
  }
  /** @type {any} */ let hay = null;
  function updateHay(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, /** @type {number} */ dt, show = true) { // 干し草の山（779-567）：風のひと吹きが来ると、草のくずが飛んで落ちる。人がそばを歩いても、少しこぼれる
    if (hay?.root !== root) { hay = { root, g: null }; const bs = root && map && !interior ? boards.filter((/** @type {any} */ b) => b.name === 'placeholder:haystack') : []; if (!bs.length) return;
      const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.24, 0.03); root.add(g);
      hay = { root, g, next: 0, bs: bs.map((/** @type {any} */ b) => ({ b, c: (b.x0 + b.x1) / 2, w: b.x1 - b.x0, e: heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU })), bits: Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color([0xb0935a, 0x94783f, 0xc4aa70][i % 3]).multiplyScalar(DAY ? 1 : 0.5), side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.visible = false; g.add(m); return { m, t: 9, x: 0, y: 0, z: 0, vx: 0, e: 0, spin: 0 }; }) }; }
    const V = hay; if (!V.g) return; V.g.visible = show && !quietMotion(); if (!V.g.visible) return;
    for (const q of V.bs) { const gw = gustAt(root.localToWorld(gustW.set(q.c, 0, q.b.z)).x), near = Object.values(place).some((p) => p.walk && Math.hypot(Math.max(0, Math.abs(p.x + 0.5 - q.c) - q.w / 2), p.y + 0.5 - q.b.z) < 1.5), rate = gw > 0.35 ? 11 * gw : near ? 8 : 0;
      if (rate && Math.random() < rate * dt) { const f = V.bits[V.next++ % V.bits.length], u = Math.random() * 1.6 - 0.8; Object.assign(f, { t: 0, x: q.c + u * q.w * 0.45, y: q.e + q.b.h * (gw > 0.35 ? 0.82 * (1 - u * u * 0.8) : 0.3 + 0.25 * Math.random()), z: q.b.z + 0.1 + Math.random() * 0.3, vx: gw > 0.35 ? 1.1 + gw * 1.3 * Math.random() : (Math.random() - 0.5) * 0.4, e: q.e, spin: Math.random() * 6 }); } }
    for (const f of V.bits) { f.t += dt; f.m.visible = f.t < 4; if (!f.m.visible) continue; const air = f.y > f.e + 0.03; if (air) { f.x += (f.vx + 0.25 * Math.sin(f.t * 5 + f.spin)) * dt; f.y = Math.max(f.e + 0.025, f.y + (-0.75 + 0.5 * Math.cos(f.t * 4 + f.spin)) * dt); f.m.rotation.z = f.spin + Math.sin(f.t * 5 + f.spin) * 1.1; } else f.m.rotation.z *= 0.8; f.m.position.set(f.x, f.y, f.z); f.m.material.opacity = Math.min(1, (4 - f.t) * 1.2); }
  }
  /** @type {any[]} */ let swings = [];
  function updateSwings(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, /** @type {number} */ dt) {
    if (swings.length && swings[0].root !== root) swings = swings.filter((q) => q.root === root);
    for (const q of swings) { let push = 0; if (quietMotion()) { q.piv.rotation.z = 0; continue; }
      for (const [id, p] of Object.entries(place)) { const was = q.was[id], x = p.x + 0.5; q.was[id] = x; if (was == null || !dt || Math.abs(x - was) > 1.5) continue; const near = 1 - Math.hypot(x - q.x, p.y + 0.5 - q.y) / 1.9; if (near > 0) push += Math.max(-4, Math.min(4, (x - was) / dt)) * near * 0.5 + (p.walk && x === was ? near * 0.8 * Math.sin(now * 1.9) : 0); }
      push += gustAt(root.localToWorld(gustW.set(q.x, 0, q.y)).x) * 0.5 + 0.05 * Math.sin(now * 0.7); q.s = swingStep(q.s, Math.min(0.1, dt), push, q.len); q.piv.rotation.z = q.s.a; }
  }
  /** @type {any} */ let sketch = null;
  function updateSketch(/** @type {number} */ now, show = true) { // 画架にとめた小さな下絵（779-565）：いつもはかすかに、風のひと吹きが来ると大きくめくれて、ゆれもどる
    if (sketch?.root !== root) {
      sketch = { root, m: null }; const b = root && map && DAY && !interior ? boards.find((/** @type {any} */ q) => q.name === 'placeholder:easel') : null; if (!b) return;
      const w = b.x1 - b.x0, sw = w * 0.15, sh = sw * 1.25, geo = new THREE.PlaneGeometry(sw, sh).translate(0, -sh / 2, 0), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texOf(canvas(96, 120, (g, W, H) => sketchArt(g, W, H))), side: THREE.DoubleSide, color: 0xe4e0d6, transparent: true }));
      m.position.set(b.x0 + w * EASEL_PIN[0], b.h * (1 - EASEL_PIN[1]) + heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU, b.z + 0.07); root.add(m); sketch = { root, m, v: 0, fm: b.mesh.material };
    }
    const S = sketch; if (!S.m) return; S.m.visible = show; if (!show) return; S.m.material.opacity = fadeOf(S.fm, S.m); /* 画架が透けたら、紙も */ if (quietMotion()) { S.m.rotation.set(-0.05, 0, 0); return; }
    const gw = gustAt(root.localToWorld(gustW.copy(S.m.position)).x); S.v += (gw - S.v) * 0.12;
    S.m.rotation.set(-0.08 - 0.05 * Math.sin(now * 1.7) - S.v * (0.7 + 0.25 * Math.sin(now * 13)), 0, 0.05 * Math.sin(now * 1.3) + S.v * (0.4 + 0.16 * Math.sin(now * 10)));
  }
  /** @type {any} */ let hives = null;
  function updateHives(/** @type {number} */ now, show = true) { // みつばちの巣（779-564）：昼、9匹が巣の口と、まわりの花の間を行き来する（決まりは src/core/beeline.js）
    if (hives?.root !== root) {
      hives = { root, g: null }; const hs = root && map && DAY && !interior ? boards.filter((/** @type {any} */ b) => b.name === 'placeholder:straw-hives') : []; if (!hs.length) return;
      const at = (/** @type {any} */ b, /** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ z) => ({ x: b.x0 + (b.x1 - b.x0) * u, y: b.z + z, h: (b.artH ?? b.h) * (1 - v) + heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU });
      const mouths = hs.flatMap((/** @type {any} */ b) => HIVE_MOUTH.map(([u, v]) => at(b, u, v, 0.08))), c = mouths[0], blooms = boards.filter((/** @type {any} */ b) => /^placeholder:(wildflowers|garden_wildflowers_patch|garden_flower_tall|garden_flower_lavender)$/.test(b.name) && Math.hypot((b.x0 + b.x1) / 2 - c.x, b.z - c.y) < 6).flatMap((/** @type {any} */ b) => [at(b, 0.3, 0.22, 0.1), at(b, 0.7, 0.3, 0.1)]); if (!blooms.length) return;
      const g = new THREE.Group(); root.add(g); hives = { root, g, mouths, blooms, sps: Array.from({ length: 9 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: beeTex[0], fog: false, depthWrite: false, transparent: true })); sp.renderOrder = 1; g.add(sp); return sp; }) };
    }
    const V = hives; if (!V.g) return; V.g.visible = show; if (!show) return; const calm = quietMotion(); root.worldToLocal(camera.getWorldPosition(hiveCam));
    V.sps.forEach((/** @type {any} */ sp, /** @type {number} */ i) => { const p = beeAt(i, now, V.mouths, V.blooms, calm); sp.visible = !!p; if (!p) return;
      const t = facing(beeTex[calm ? 0 : Math.floor(now * (p.rest ? 6 : 24) + i) % 2], p.dir); if (sp.material.map !== t) { sp.material.map = t; sp.material.needsUpdate = true; }
      sp.position.set(p.x, p.h, p.y); const z = Math.min(1, sp.position.distanceTo(hiveCam) * BEE_NEAR_K); sp.scale.set(0.32 * z, 0.24 * z, 1); });
  }
  const hiveCam = new THREE.Vector3();
  /** @type {any} */ let ruins = null;
  function updateRuins(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) { // 古い石の柱のあと（779-561）：昼は柱の上に小鳥が3羽。人が近づくと飛び立ち、離れた柱へおりる（決まりは花畑の群れと同じ flock.js）。夜は高い柱のまわりを蛍がゆっくり回りながらのぼる
    if (ruins?.root !== root) {
      const bs = root && map && !interior ? boards.filter((/** @type {any} */ b) => /^placeholder:(ruin-|scarecrow$|easel$|haystack$|mossy-)/.test(b.name)) : []; if (bs.some((b) => b.name.endsWith('easel'))) bs.push(...boards.filter((/** @type {any} */ b) => /^placeholder:(apple-basket|garden_lantern)$/.test(b.name) && Math.abs(b.x0 - bs[0].x0) < 9)); /* 丘の画架（779-565）：画架のてっぺんと、近くのりんごのかご・庭の灯りにとまる（ベンチには猫がいる） */ if (bs.some((b) => b.name.endsWith('scarecrow'))) bs.push(...boards.filter((/** @type {any} */ b) => b.name === 'placeholder:garden_vegetable_patch')); /* かかしの畑（779-563）：かかしの腕と帽子、野菜の箱のふちにもとまる */ ruins = { root, g: null }; if (!bs.length) return;
      const g = new THREE.Group(), spot = (/** @type {any} */ b) => ({ fm: b.mesh.material, x: (b.x0 + b.x1) / 2, y: b.z + 0.06, up: b.h + heightOf(map, Math.floor((b.x0 + b.x1) / 2), Math.max(0, Math.ceil(b.z) - 1)) * HU }); root.add(g);
      if (DAY) {
        const beds = bs.flatMap((/** @type {any} */ b) => { const p = spot(b), w = b.x1 - b.x0, fallen = /fallen/.test(b.name); if (b.name.includes('mossy-')) return (b.name.endsWith('log') ? LOG_PERCH : STUMP_PERCH).map(([u, v]) => ({ ...p, x: b.x0 + w * u, up: p.up - b.h * v })); if (b.name.endsWith('haystack')) return HAY_TOP.map(([u, v]) => ({ ...p, x: b.x0 + w * u, up: p.up - b.h * v })); if (b.name.endsWith('scarecrow')) return SCARECROW_PERCH.map(([u, v]) => ({ ...p, x: b.x0 + w * u, up: p.up - b.h * v })); if (b.name.endsWith('easel')) return [{ ...p, x: b.x0 + w * EASEL_TOP[0], up: p.up - b.h * EASEL_TOP[1] }]; if (/basket|lantern/.test(b.name)) return [{ ...p, up: p.up - b.h + (b.artH ?? b.h) * (b.name.endsWith('basket') ? 0.8 : 0.97) }]; if (b.name.endsWith('_patch')) return [0.04, 0.96].map((u) => ({ ...p, x: b.x0 + w * u, up: p.up - b.h * 0.24 })); return { ...p, x: p.x - (fallen ? w * 0.2 : 0), up: p.up - (fallen ? 0.2 : b.h < w * 3 ? w * 0.2 : 0) }; }), list = flockStart(beds, 3, Math.random);
        ruins = { root, g, beds, list, sps: list.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.48), new THREE.MeshBasicMaterial({ map: pigeonTex, color: new THREE.Color(0xd8a878).multiplyScalar(1.9) /* 暗い茶色では森の背景にとけた */, transparent: true, depthWrite: false, alphaTest: 0.1, fog: false })); m.renderOrder = 1; g.add(m); return m; }) };
      } else {
        const tall = bs.filter((/** @type {any} */ b) => b.h > 1.8 && b.name.includes('ruin-')).map(spot);
        ruins = { root, g, tall, sps: tall.flatMap((/** @type {any} */ t, /** @type {number} */ k) => [0, 1, 2, 3].map((i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd6ff8c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.renderOrder = 1; sp.userData = { t, u: (i + k * 0.4) / 4 }; g.add(sp); return sp; })) };
      }
    }
    const R = ruins; if (!R.g) return; R.g.visible = show; if (!show) return; const calm = quietMotion();
    if (R.list) {
      flockStep(R.list, R.beds, Object.values(place).filter((p) => p.walk).map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })), now, Math.random, 2.4);
      R.list.forEach((/** @type {any} */ l, /** @type {number} */ i) => { const p = flockAt(l, R.beds, now, calm), m = R.sps[i], u = (now + l.ph * 3) % 11, dir = p.fly ? (R.beds[l.bed].x >= R.beds[l.from].x ? 1 : -1) : Math.floor((now + l.ph * 3) / 11) % 2 ? 1 : -1;
        const tx = p.fly ? facing(pigeonFlyTex[calm ? 1 : [0, 1, 2, 1][Math.floor(now * 18 + l.ph * 3) & 3]], -dir) : facing(u < 1.6 && (u * 2.6) % 1 < 0.45 ? pigeonPeckTex : pigeonTex, dir); if (m.material.map !== tx) { m.material.map = tx; m.material.needsUpdate = true; }
        m.position.set(p.x, p.h + 0.2, p.y); m.scale.y = p.fly ? 1.18 : 1; m.material.opacity = p.fly ? 1 : fadeOf(R.beds[l.bed].fm, m); /* とまっている物が透けたら、鳥もいっしょに（2026-12-17） */ });
    } else for (const sp of R.sps) { const t = sp.userData.t, k = calm ? sp.userData.u : (now * 0.055 + sp.userData.u) % 1, a = k * 13 + sp.userData.u * 20; // 1周のぼるのに約18秒。うしろへ回ると柱にかくれる
      sp.position.set(t.x + Math.cos(a) * 0.72, 0.25 + k * (t.up + 0.5), t.y + Math.sin(a) * 0.5); sp.scale.setScalar(0.3 + 0.08 * Math.sin(a * 1.7)); sp.material.opacity = 0.95 * Math.min(1, k * 6, (1 - k) * 5); }
  }
  const lavTex = texOf(canvas(32, 32, (g) => { for (const [x, y, a, c] of /** @type {[number, number, number, string][]} */ ([[11, 15, -0.5, '#8d74b8'], [20, 14, 0.6, '#a68fce'], [16, 21, 0, '#7a62a6']])) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 4.2, 7.5, a, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,54,104,.6)'; g.lineWidth = 1; g.stroke(); } })); // ラベンダーの小さな花びら（779-568）
  function updateFluff(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) {
    if (fluffRoot !== root) {
      fluffRoot = root; fluff = null;
      const beds = root && map && !interior && /^meadow-|^norn-kingsroad-|^erde-village$/.test(map.id || '') /* エルデ村の花畑にも（779-698） */ ? (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items || []).filter((/** @type {any} */ i) => i.asset === 'placeholder:wildflowers' || i.asset === 'placeholder:garden_wildflowers_patch' || i.asset === 'placeholder:garden_flower_lavender').map((/** @type {any} */ i) => ({ x: i.x + i.w / 2, y: i.y + i.h / 2, t0: -99, near: false, lav: i.asset.endsWith('lavender') /* ラベンダーからは、小さな紫の花びら（779-568） */ })) : [];
      if (beds.length) {
        const g = new THREE.Group();
        const list = Array.from({ length: 30 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fluffTex, color: DAY ? 0xffffff : 0xa8b4cc, depthWrite: false, transparent: true, opacity: 0 })); sp.visible = false; sp.renderOrder = 1; g.add(sp); return { sp, t0: -99, x: 0, y: 0, base: 0, vx: 0, vy: 0, up: 0, ph: 0 }; });
        root.add(g); fluff = { g, beds, list, i: 0 };
      }
    }
    if (!fluff) return;
    fluff.g.visible = show;
    const walkers = Object.values(place).filter((p) => p.walk);
    for (const b of fluff.beds) {
      const near = walkers.some((p) => Math.hypot(p.x + 0.5 - b.x, p.y + 0.5 - b.y) < 1.3);
      if (near && !b.near && now - b.t0 > 15) {
        b.t0 = now; const base = heightLerp(map, b.x - 0.5, b.y - 0.5) * HU;
        for (let k = 0; k < (b.lav ? 2 : 5); k++) { const l = fluff.list[fluff.i++ % fluff.list.length]; l.t0 = now + k * 0.12 + Math.random() * 0.15; l.x = b.x + (Math.random() - 0.5) * 1.1; l.y = b.y + 0.15 + Math.random() * 0.2; l.base = base + 0.35; l.vx = 0.35 + Math.random() * 0.45; l.vy = (Math.random() - 0.5) * 0.3; l.up = 1.1 + Math.random() * 1.1; l.ph = Math.random() * 6.28; l.sp.scale.setScalar(b.lav ? 0.15 + Math.random() * 0.06 : 0.3 + Math.random() * 0.1); const tx = b.lav ? lavTex : fluffTex; if (l.sp.material.map !== tx) { l.sp.material.map = tx; l.sp.material.needsUpdate = true; } }
      }
      b.near = near;
    }
    for (const l of fluff.list) {
      const t = now - l.t0; l.sp.visible = t > 0 && t < FLUFF_LIFE; if (!l.sp.visible) continue;
      const s = Math.sin(t * 1.7 + l.ph);
      l.sp.position.set(l.x + l.vx * t + s * 0.12, l.base + l.up * (1 - Math.exp(-t * 0.8)) + s * 0.06, l.y + l.vy * t); l.sp.material.rotation = s * 0.35 - 0.2; l.sp.material.opacity = (DAY ? 0.95 : 0.7) * Math.min(1, t * 4, (FLUFF_LIFE - t) / 2);
    }
  }

  // 木の下を歩くと落ちる葉（2026-12-07 自動改善）：だれかが木のそばを歩くと、枝から葉が4枚、ゆらゆら落ちてきて、少しのあいだ地面に残る。同じ木は20秒に1回まで
  /** @type {{g:any, trees:{x:number,y:number,h:number,t0:number,near:boolean}[], list:any[], i:number}|null} */ let shed = null; /** @type {any} */ let shedRoot = null;
  const SHED_REST = 5;
  function updateShed(/** @type {Record<string,{x:number,y:number,walk?:boolean}>} */ place, /** @type {number} */ now, show = true) {
    if (shedRoot !== root) {
      shedRoot = root; shed = null;
      const trees = root && map && !interior ? (map.stage?.layers || []).flatMap((/** @type {any} */ l) => l.items || []).filter((/** @type {any} */ i) => /^placeholder:tree(-broad)?$/.test(i.asset)).map((/** @type {any} */ i) => ({ x: i.x + i.w / 2, y: i.y + i.h, h: i.showH ?? Math.min(i.standH, 6), t0: -99, near: false })) : [];
      if (trees.length) {
        const g = new THREE.Group();
        const list = Array.from({ length: 16 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(['leaf_green2', 'leaf_herb', 'leaf_green1'][i % 3]), color: DAY ? 0xffffff : LEAF_NIGHT, toneMapped: !DAY, depthWrite: false, transparent: true, alphaTest: 0.05, opacity: 0 })); sp.visible = false; g.add(sp); return { sp, t0: -99, x: 0, y: 0, top: 0, base: 0, ph: i * 1.9, fall: 0.8 }; });
        root.add(g); shed = { g, trees, list, i: 0 };
      }
    }
    if (!shed) return;
    shed.g.visible = show;
    const walkers = Object.values(place).filter((p) => p.walk);
    for (const tr of shed.trees) {
      const near = walkers.some((p) => Math.hypot(p.x + 0.5 - tr.x, p.y + 0.5 - tr.y) < 2.5);
      if (near && !tr.near && now - tr.t0 > 20) {
        tr.t0 = now;
        for (let k = 0; k < 4; k++) { const l = shed.list[shed.i++ % shed.list.length]; l.t0 = now + k * 0.28 + Math.random() * 0.2; l.x = tr.x + (Math.random() - 0.5) * 2.4; l.y = tr.y + 0.2 + Math.random() * 0.7; l.top = tr.h * (0.42 + Math.random() * 0.14); l.fall = 0.75 + Math.random() * 0.3; l.sp.scale.setScalar(0.24 + Math.random() * 0.08); l.base = heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(l.x))), Math.max(0, Math.min(map.height - 1, Math.floor(l.y)))) * HU; }
      }
      tr.near = near;
    }
    for (const l of shed.list) {
      const t = now - l.t0, T = l.top / l.fall; l.sp.visible = t > 0 && t < T + SHED_REST; if (!l.sp.visible) continue;
      const q = Math.min(t, T), s = Math.sin(q * 2.6 + l.ph); // 地面に着いたら、そのままの向きで止まる
      l.sp.position.set(l.x + s * 0.28, l.base + 0.06 + l.top * (1 - q / T), l.y); l.sp.material.rotation = s * 1.1 + l.ph; l.sp.material.opacity = Math.min(1, t * 4, (T + SHED_REST - t) / 1.5);
    }
  }

  // 祭りの花びら（2026-12-06 自動改善）：星環祭のノルンの町で、うす桃・白・うす黄・うす青の花びらがひらひら舞い落ちる。
  // 祭りの町のにぎわいを、絵を足さずに空気で見せる（町の祭りの場面でよく使う演出）。王道・家の中には出さない。夜は少なく、色を落とす
  let petals = null, petalsRoot = null;
  function updatePetals(/** @type {number} */ now, show = true, festive = true) { // festive：祭りの最中か（星獣が出てから第1章が終わるまでは false。花びらはふっと消える）
    if (petalsRoot !== root) {
      petalsRoot = root; petals = null;
      if (root && map && !interior && /^norn-/.test(map.id || '') && !/^norn-kingsroad/.test(map.id || '')) {
        const g = new THREE.Group(), list = [];
        let sd = [...map.id].reduce((a, c) => (a * 53 + c.charCodeAt(0)) >>> 0, 5); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const n = DAY ? 5 : 3; /* 18・8 では「飛ぶの多すぎ」（2026-12-16 サニー） */
        for (let i = 0; i < n; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: critterTex(['petal1', 'petal2', 'petal3', 'petal2'][i % 4]), color: DAY ? 0xffffff : PETAL_NIGHT, toneMapped: !DAY /* 補正で3色の花びらがみな白く飛んでいた（779-591） */, depthWrite: false, transparent: true, alphaTest: 0.1 }));
          sp.scale.setScalar(0.2 + rnd() * 0.08); g.add(sp);
          list.push({ sp, x: rnd() * PET_BX, y: rnd() * PET_BZ, ph: rnd() * 100, fall: 0.3 + rnd() * 0.2, top: 3.5 + rnd() * 2 });
        }
        root.add(g); petals = { g, list, calm: /** @type {number|undefined} */ (undefined) };
      }
    }
    if (!petals) return;
    petals.calm = Math.max(0, Math.min(1, (petals.calm ?? (festive ? 1 : 0)) + (festive ? 0.02 : -0.02))); petals.g.visible = show && petals.calm > 0;
    // 広い町では、地図全体にまくと画面に入る数が少ない（広場で 26 枚中 1 枚だった）。主人公のまわり（横 PET_BX・奥 PET_BZ の箱）にだけ舞わせ、
    // 箱は世界に止めておき、カメラが動くと端で折り返して反対側から出る（端ではうすく）
    const cx = critLook.x, cz = critLook.z - PET_BZ * 0.35, wrap = (/** @type {number} */ v, /** @type {number} */ c, /** @type {number} */ B) => c - B / 2 + ((((v - c + B / 2) % B) + B) % B);
    for (const l of petals.list) {
      const t = now + l.ph, cyc = l.top / l.fall, k = (t % cyc) / cyc, n0 = Math.floor(t / cyc);
      const x = wrap(l.x + Math.sin(n0 * 2.7) * 2 + Math.sin(t * 0.9) * 0.8 + k * 1.2, cx, PET_BX), y = wrap(l.y + Math.cos(n0 * 1.9) * 2, cz, PET_BZ); // 風で少し東へ流れる
      l.sp.position.set(x, heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.max(0, Math.min(map.height - 1, Math.floor(y)))) * HU + 0.05 + l.top * (1 - k), y);
      l.sp.material.rotation = Math.sin(t * 1.7) * 1.6 + t * 0.6;
      const edge = Math.min(1, (PET_BX / 2 - Math.abs(x - cx)) * 1.5, (PET_BZ / 2 - Math.abs(y - cz)) * 1.5);
      l.sp.material.opacity = petals.calm * Math.max(0, edge) * Math.min(1, k * 8, (1 - k) * 8);
    }
  }
  const PET_BX = 12, PET_BZ = 8;

  // 雲の影（2026-12-06 自動改善）：昼の草原・王道で、大きなうすい影が地面の上をゆっくり流れていく。
  // ひらけた野外らしさ（空に雲が流れている）を、空を描かずに地面で見せる（2D-HD の野外でよく使う演出）。夜・町・森には出さない。
  let clouds = null, cloudsRoot = null;
  const cloudTex = texOf(canvas(128, 128, (g, w, h) => {
    for (const [x, y, r] of [[64, 64, 48], [36, 70, 30], [92, 66, 32], [58, 44, 28], [80, 84, 24]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(24,34,44,0.45)'); gr.addColorStop(0.6, 'rgba(24,34,44,0.28)'); gr.addColorStop(1, 'rgba(24,34,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } // 2026-12-07：真っ黒のしみに見えたので、青みのあるうすい影に
  }));
  function updateClouds(/** @type {number} */ now, show = true) {
    if (cloudsRoot !== root) {
      cloudsRoot = root; clouds = null;
      if (root && map && !interior && DAY && /^meadow-|^norn-kingsroad-/.test(map.id || '')) {
        const g = new THREE.Group(), list = [];
        let sd = [...map.id].reduce((a, c) => (a * 41 + c.charCodeAt(0)) >>> 0, 5); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < 4; i++) {
          const sz = 7 + rnd() * 5, m = new THREE.Mesh(new THREE.PlaneGeometry(sz * 1.4, sz), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
          m.rotation.x = -Math.PI / 2; m.renderOrder = -1; g.add(m); // 木や家の板より先に描く（2026-12-07：透けた木の形に、影がぎざぎざに切れていた）
          list.push({ m, x0: rnd() * (map.width + 16) - 8, y: 2 + rnd() * (map.height - 4), sp: 0.18 + rnd() * 0.12, sz });
        }
        root.add(g); clouds = { g, list };
      }
    }
    if (!clouds) return;
    clouds.g.visible = show;
    const span = map.width + 24;
    for (const c of clouds.list) { const x = ((c.x0 + now * c.sp) % span + span) % span - 12; c.m.position.set(x, 0.04 + heightOf(map, Math.max(0, Math.min(map.width - 1, Math.floor(x))), Math.floor(c.y)) * HU, c.y); } // 西から東へ流れ、はしを出たら反対から
  }

  // 森の木漏れ日（2026-12-06 自動改善）：エルデ森林に、上からななめに差す光の筋。昼は金色、夜は月の青白い光でうすく。
  // ゆっくり明るさが息をするように変わる（舞台の照明のような森。サニーは舞台のような光が好き）。カメラの近くでは消す。
  let rays = null, raysRoot = null;
  const rayTex = texOf(canvas(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); for (const [p, a] of [[0, 0], [0.1, 0.1], [0.25, 0.42], [0.4, 0.66], [0.5, 0.68], [0.7, 0.42], [1, 0]]) v.addColorStop(p, `rgba(255,255,255,${a})`); // 上のはしも、すっと消える（前は一番明るい所で四角く切れて見えた。2026-12-08）
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; const hz = g.createLinearGradient(0, 0, w, 0); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.5, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hz; g.fillRect(0, 0, w, h);
  }));
  function updateRays(/** @type {number} */ now, show = true) {
    if (raysRoot !== root) {
      raysRoot = root; rays = null;
      if (root && map && !interior && /^erde-|forest/.test(map.id || '') && map.id !== 'erde-village') {
        const g = new THREE.Group(), list = [];
        let sd = [...map.id].reduce((a, c) => (a * 37 + c.charCodeAt(0)) >>> 0, 11); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const n = Math.min(18, Math.round((map.width * map.height) / 45));
        for (let i = 0; i < n; i++) {
          const x = 1 + rnd() * (map.width - 2), y = 1 + rnd() * (map.height - 2), wdt = 0.8 + rnd() * 1.1, hgt = 7;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), new THREE.MeshBasicMaterial({ map: rayTex, color: DAY ? 0xffe2a0 : 0xa8c4ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
          m.rotation.z = -0.38; m.position.set(x + Math.sin(0.38) * hgt / 2, heightOf(map, Math.floor(x), Math.floor(y)) * HU + Math.cos(0.38) * hgt / 2 - 0.1, y); // 足もとが地面にとどく（上が右へかたむく）
          g.add(m); list.push({ m, x, y, w: wdt, cover: 0, ph: rnd() * 6.28, sp: 0.25 + rnd() * 0.2 });
        }
        root.add(g); rays = { g, list, peak: DAY ? 0.5 : 0.35 };
      }
    }
    if (!rays) return;
    rays.g.visible = show;
    const dx = critLook.x - camera.position.x, dz = critLook.z - camera.position.z, dl = Math.hypot(dx, dz) || 1;
    for (const r of rays.list) {
      const near = Math.max(0, Math.min(1, ((r.x - camera.position.x) * dx / dl + (r.y - camera.position.z) * dz / dl - dl * 0.5) / (dl * 0.25)));
      r.cover += ((DAY ? 0 : lightCover(r.x, r.y, r.w, 0.38).k) - r.cover) * 0.08; /* 夜、人の手前にかかる筋はうすく（779-586） */
      r.m.material.opacity = rays.peak * near * (1 - 0.8 * r.cover) * (0.55 + 0.45 * Math.sin(now * r.sp + r.ph)); r.m.visible = r.m.material.opacity > 0.004; /* 手前の、見えない筋は描かない（779-637） */
    }
  }

  // 家の中に漂うほこりの粒（2026-12-06 自動改善）：ランプの明かりの中を、小さな光の粒がゆっくり漂う。
  // 舞台のような部屋の空気を足す（光の中のほこりは、古い本の部屋らしさの定番の演出）。外には出さない。
  // 人がそばを歩くと、歩いた風でふわっと舞い上がって少し明るくなり、ゆっくりもとの所へもどる（2026-12-07 自動改善）
  let motes = null, motesRoot = null; const MOTE_SIZE = 0.18;
  const winPoolTex = [true, false].map((bars) => { const t = texOf(canvas(128, 128, (g, W, H) => { // 地面にこぼれる窓の光（779-577）：上（家の側）がせまく、手前へ広がる。たて1本・横2本の桟の影。ふちと手前はぼかす
    const d = g.createImageData(W, H), st = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = y / (H - 1), half = 0.2 + 0.24 * v, u = (x / (W - 1) - 0.5) / half, soft = 0.12 + 0.35 * v;
      const bar = (/** @type {number} */ q, /** @type {number} */ w) => !bars ? 1 : 1 - (0.5 - 0.3 * v) * (1 - st(w, w * 2.2, Math.abs(q)));
      const a = (1 - st(1 - soft, 1 + soft * 0.4, Math.abs(u))) * st(0, 0.08, v) * (1 - st(0.45, 1, v)) * bar(u, 0.05) * bar(v - 0.27, 0.018) * bar(v - 0.52, 0.026); const k = (y * W + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = 255 * Math.max(0, a); }
    g.putImageData(d, 0, 0); })); t.userData = { keep: true }; return t; }); // [桟の影あり, なし]
  const moteTex = texOf(canvas(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); // 小さな丸い光の粒（六角のオーブとは別）
  function updateMotes(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {number} */ now, /** @type {number} */ dt, show = true) {
    if (motesRoot !== root) {
      motesRoot = root; motes = null;
      if (root && map && interior && !map.stage?.painted?.only) { // 絵だけの部屋（洞窟）には、ほこりを出さない
        /* 粒は1つの Points にまとめて、1回で描く（2026-12-11 重さの点検：粒ごとの Sprite だと、広い部屋で64回描いていた）。明るさは色にかけて（足して光らせる描き方なので、黒は見えない） */
        const list = [];
        let sd = [...map.id].reduce((a, c) => (a * 41 + c.charCodeAt(0)) >>> 0, 17); const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
        const n = Math.min(64, Math.max(12, Math.round((map.width * map.height) / 4)));
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        const g = new THREE.Points(geo, new THREE.PointsMaterial({ map: moteTex, size: MOTE_SIZE, sizeAttenuation: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); g.frustumCulled = false;
        for (let i = 0; i < n; i++) {
          rnd(); /* 前は粒ごとの大きさ（0.13〜0.23）。いまは同じ大きさ。ほかの粒の場所が変わらないように、乱数は1つ読みとばす */
          list.push({ c: new THREE.Color(i % 3 ? 0xffe2a8 : 0xfff4dc), x: 0.5 + rnd() * (map.width - 1), y: 0.5 + rnd() * (map.height - 1), h: 0.6 + rnd() * 2.2, ph: rnd() * 6.28, sp2: 0.15 + rnd() * 0.2, ox: 0, oy: 0, oh: 0, vx: 0, vy: 0, vh: 0, k: 0 });
        }
        root.add(g); motes = { g, list };
      }
    }
    if (!motes) return;
    motes.g.visible = show;
    const walkers = Object.values(place).filter((p) => p.walk), drag = Math.exp(-1.5 * dt), back = Math.exp(-0.4 * dt);
    const dx = critLook.x - camera.position.x, dz = critLook.z - camera.position.z, dl = Math.hypot(dx, dz) || 1;
    const pos = motes.g.geometry.attributes.position, col = motes.g.geometry.attributes.color; motes.g.material.size = MOTE_SIZE / Math.tan(camera.fov * Math.PI / 360) / renderer.getPixelRatio(); /* Sprite の大きさ MOTE_SIZE と同じに見える点の大きさ（点の大きさにはピクセル比が2回かかるので、1回ぶん割る） */
    motes.list.forEach((m, i) => {
      const t = now * m.sp2 + m.ph;
      const near = Math.max(0, Math.min(1, ((m.x - camera.position.x) * dx / dl + (m.y - camera.position.z) * dz / dl - dl * 0.5) / (dl * 0.25))); // カメラの近くでは大きく見えすぎるので消す
      const bx = m.x + Math.sin(t) * 0.5, by = m.y + Math.cos(t * 0.8) * 0.3;
      for (const p of walkers) {
        const ex = bx + m.ox - (p.x + 0.5), ey = by + m.oy - (p.y + 0.5), d = Math.hypot(ex, ey); if (d > 1.5) continue;
        const f = (1 - d / 1.5) * 7 * dt, c = ex / (d || 1), q = ey / (d || 1); m.vx += (c - q * 0.8) * f; m.vy += (q + c * 0.8) * f * 0.6; m.vh += f * 0.7; m.k = Math.min(1, m.k + dt * 5); // 外へ押しながら、うずをまかせる
      }
      m.vx *= drag; m.vy *= drag; m.vh *= drag; m.ox = (m.ox + m.vx * dt) * back; m.oy = (m.oy + m.vy * dt) * back; m.oh = (m.oh + m.vh * dt) * back; m.k *= Math.exp(-0.7 * dt);
      pos.setXYZ(i, bx + m.ox, Math.min(3.4, m.h + Math.sin(t * 0.7 + 1.3) * 0.35 + m.oh), by + m.oy);
      const a = near * Math.max(m.k * 0.95, 0.3 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.9), 2)); col.setXYZ(i, m.c.r * a, m.c.g * a, m.c.b * a); // ふっと光って、ふっと消える
    });
    pos.needsUpdate = true; col.needsUpdate = true;
  }

  // 歩くと足もとに小さな土ぼこり（2026-12-06 自動改善）：草原・森の土の上を歩くと、ふわっと出て消える。
  // 動いている手ごたえを足す（2D-HD の RPG でよく見る足もとの演出）。町の石だたみ・家の中には出さない。
  let dust = null, dustRoot = null;
  // 足あと（2026-12-07 自動改善）：草原・森の土の上を歩くと、うしろに小さな足あとが左右交互について、数秒でうすれて消える（歩いた道すじが見える）
  const STEP_GAP = 0.3, STEP_LIFE = 4.5, STEP_MAX = 48, STEP_SIDE = 0.12, STEP_OP_DAY = 0.6, STEP_OP_NIGHT = 0.6, STEP_COLOR = 0x1e1208, STEP_W = 0.24, STEP_H = 0.42;
  const WET_STEPS = 8, WET_LIFE = 7, WET_COLOR = 0x20242c, wetV = new THREE.Vector3(); // ぬれた足あと：水たまりのあと8歩、少し長くのこる。水でぬれた石の、つめたい暗い色
  /** @type {any} */ let steps = null, stepsRoot = null;
  const stepTex = texOf(canvas(32, 48, (g, w, h) => { // 足あと1つ：つま先のまるい大きめの楕円と、かかとの小さな楕円（上がつま先）
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(w / 2, h * 0.33, w * 0.3, h * 0.24, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(w / 2, h * 0.78, w * 0.22, h * 0.15, 0, 0, Math.PI * 2); g.fill();
  }));
  function updateSteps(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {number} */ now, show = true) {
    if (stepsRoot !== root) { stepsRoot = root; steps = null; const wetAt = root && !interior ? puddles.filter((q) => q.root === root) : []; // 町：井戸の水たまり。ふんだあと数歩だけ、ぬれた足あとがのこる（779-397）
      if (root && map && !interior && (/^meadow-|^erde-|forest/.test(map.id || '') || wetAt.length)) { const g = new THREE.Group(); root.add(g); steps = { g, wetAt, town: !/^meadow-|^erde-|forest/.test(map.id || ''), list: /** @type {any[]} */ ([]), last: /** @type {Record<string,{t:number,x:number,y:number,n:number,wet?:number}>} */ ({}) }; } }
    if (!steps) return;
    steps.g.visible = show;
    for (const [id, p] of Object.entries(place)) {
      const L = steps.last[id];
      if (!L) { steps.last[id] = { t: now, x: p.x, y: p.y, n: 0 }; continue; }
      if (!p.walk || !show || now - L.t < STEP_GAP) continue;
      const dx = p.x - L.x, dy = p.y - L.y, len = Math.hypot(dx, dy);
      if (len < 0.15) continue; // 止まっている・その場で向きを変えただけ
      L.t = now; L.x = p.x; L.y = p.y; L.n++;
      if (steps.wetAt.some((/** @type {any} */ q) => { const v = root.worldToLocal(q.pm.getWorldPosition(wetV)); return Math.hypot(p.x + 0.5 - v.x, p.y + 0.55 - v.z) < 0.75; })) L.wet = WET_STEPS; // 水たまりをふんだ（板が立ち上がったあとの位置で見る）
      const wet = (L.wet ?? 0) > 0; if (wet) L.wet--; else if (steps.town) continue; // 町の石だたみには、ぬれた足あとだけ
      let st = steps.list.find((q) => q.t0 < 0);
      if (!st) {
        if (steps.list.length >= STEP_MAX) st = steps.list.reduce((a, b) => (a.t0 < b.t0 ? a : b)); // いちばん古いのを使い回す
        else { const m = new THREE.Mesh(new THREE.PlaneGeometry(STEP_W, STEP_H), new THREE.MeshBasicMaterial({ map: stepTex, color: STEP_COLOR, transparent: true, depthWrite: false, opacity: 0 })); m.rotation.order = 'YXZ'; m.renderOrder = 1; steps.g.add(m); st = { m, t0: -1 }; steps.list.push(st); }
      }
      const ux = dx / len, uy = dy / len, side = (L.n % 2 ? 1 : -1) * STEP_SIDE; // 進む向きに直角へ、左右交互にずらす
      const fx = p.x + 0.5 - ux * 0.15 - uy * side, fy = p.y + 0.55 - uy * 0.15 + ux * side;
      st.t0 = now; st.m.visible = true; st.wet = wet; st.m.material.color.setHex(wet ? WET_COLOR : STEP_COLOR); st.m.scale.setScalar(wet ? 1.6 : 1); /* 町のカメラは低く、ふつうの大きさでは細い線にしか見えなかった */ st.m.position.set(fx, 0.02 + heightLerp(map, fx - 0.5, fy - 0.5) * HU, fy);
      st.m.rotation.set(-Math.PI / 2, Math.atan2(-ux, -uy), 0);
    }
    const op = DAY ? STEP_OP_DAY : STEP_OP_NIGHT;
    for (const st of steps.list) {
      if (st.t0 < 0) continue;
      const k = (now - st.t0) / (st.wet ? WET_LIFE : STEP_LIFE); if (k >= 1 || k < 0) { st.t0 = -1; st.m.material.opacity = 0; st.m.visible = false; /* 消えた足あとは描かない（779-637） */ continue; }
      st.m.material.opacity = op * Math.min(1, k * 20) * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    }
  }
  const dustTex = texOf(canvas(64, 64, (g, w, h) => { // ふわっとした土けむり：いくつかの丸を重ねた、ふちのやわらかい雲
    for (const [x, y, r] of [[32, 36, 22], [20, 40, 14], [44, 40, 14], [32, 26, 13]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  }));
  /* 草むらのバッタ（2026-12-11 自動改善）：昼の草原・王道で、道ではない草の上を主人公が歩くと、ときどき足もとからバッタが1匹、弧をえがいて跳んで逃げ、少しとまってから消える。絵は美術室の絵が届くまでのコードの仮の絵（右向き・左向きを別に描く。反転はしない） */
  const hopTex = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([dir, jump]) => texOf(softCritter(64, 40, (g) => { const X = (/** @type {number} */ x) => dir > 0 ? x : 64 - x; g.lineCap = 'round';
    g.strokeStyle = '#4e6a22'; g.lineWidth = 3; g.beginPath(); if (jump) { g.moveTo(X(26), 24); g.lineTo(X(12), 20); g.lineTo(X(1), 30); } else { g.moveTo(X(30), 22); g.lineTo(X(20), 8); g.lineTo(X(12), 32); } g.stroke(); /* 大きな後ろ足（とまる：くの字／跳ぶ：うしろへのばす） */
    g.fillStyle = '#7da036'; g.strokeStyle = '#3e5a1a'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(X(32), 24, 19, 6.5, dir > 0 ? -0.12 : 0.12, 0, Math.PI * 2); g.fill(); g.stroke(); /* 体 */
    g.fillStyle = '#8fb442'; g.beginPath(); g.ellipse(X(50), 21, 6.5, 6, 0, 0, Math.PI * 2); g.fill(); g.stroke(); /* 頭 */
    g.fillStyle = '#2a2a14'; g.beginPath(); g.arc(X(52), 19, 1.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#4e6a22'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(54), 15); g.quadraticCurveTo(X(60), 4, X(46), 2); g.stroke(); g.beginPath(); g.moveTo(X(40), 29); g.lineTo(X(42), 36); g.moveTo(X(34), 29); g.lineTo(X(32), 36); g.stroke(); /* 触角と前足 */
  })));
  /** @type {{root:any, sp:any[], k:any[], lastTile:string}|null} */ let hops = null;
  function updateHoppers(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {string|undefined} */ leadId, /** @type {number} */ now, show = true) {
    if (!hops || hops.root !== root) { hops = null; if (root && map && DAY && !interior && /^meadow-|^norn-kingsroad/.test(map.id || '')) { const sp = [0, 1, 2].map(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: hopTex[0], transparent: true, depthWrite: false, alphaTest: 0.1, fog: false, opacity: 0 })); m.scale.set(0.44, 0.27, 1); /* 0.36 では草原のカメラで小さな棒に見えた */ m.visible = false; root.add(m); return m; }); hops = { root, sp, k: sp.map(() => null), lastTile: '' }; } }
    if (!hops) return;
    const L = leadId ? place[leadId] : null;
    if (L && L.walk && show) { const tx = Math.round(L.x), ty = Math.round(L.y), key = tx + ',' + ty;
      if (key !== hops.lastTile) { hops.lastTile = key; const road = (map.roads || []).some((/** @type {any} */ r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h), h = Math.abs(Math.sin(tx * 12.99 + ty * 78.23 + Math.floor(now)) * 43758.5) % 1, i = hops.k.findIndex((q) => !q);
        if (!road && h < 0.4 && i >= 0) { const dir = h < 0.2 ? 1 : -1, a = (h * 37) % 1; hops.k[i] = { t0: now, x0: L.x + 0.5 + dir * 0.15, z0: L.y + 0.75, dx: dir * (0.7 + 0.5 * a), dz: 0.5 + 0.4 * a, dir, two: (a * 7) % 1 < 0.5 }; /* 手前（カメラ側）へ跳ぶ。奥や横だと仲間や草のかげにかくれた */ hops.sp[i].material.map = hopTex[dir > 0 ? 0 : 1]; } }
    }
    const JUMP = 0.5, REST = 0.9;
    hops.k.forEach((q, i) => { const m = hops?.sp[i]; if (!m) return; if (!q || !show) { m.visible = false; if (q && !show) hops.k[i] = null; return; }
      let t = now - q.t0; if (q.two && t > JUMP + REST * 0.6) { q.x0 += q.dx; q.z0 += q.dz; q.dx *= 0.7; q.dz *= 0.5; q.two = false; q.t0 = now; t = 0; } /* 半分くらいは、もう1回「ぴょん」と跳ぶ（2026-12-11 自動改善） */
      const u = Math.min(1, t / JUMP); if (t > JUMP + REST) { hops.k[i] = null; m.visible = false; return; }
      m.material.map = hopTex[(q.dir > 0 ? 0 : 1) + (u < 1 ? 2 : 0)]; /* 跳んでいる間は、後ろ足をのばした絵 */
      const x = q.x0 + q.dx * u, z = q.z0 + q.dz * u, gy = heightLerp(map, x - 0.5, z - 0.75) * HU;
      m.position.set(x, gy + 0.13 + 0.42 * Math.sin(Math.PI * u), z); m.visible = true; m.material.opacity = t < JUMP + REST - 0.3 ? 1 : (JUMP + REST - t) / 0.3; });
  }
  // 町と光（2026-12-31 改善案A12・A13・A16・A17）
  /** 夜だけ、つぎに行く戸口・出口の足もとと戸のまわりを、ほんのり明るく（矢印を足さずに、目が向くように） */
  /** @type {{root:any, pool:any, halo:any, k:number}|null} */ let goalLamp = null;
  function updateGoalLamp(/** @type {any[]} */ marks, /** @type {number} */ now, show = true) {
    if (goalLamp?.root !== root) { goalLamp = null; if (!root || !map || interior || DAY) return;
      const o = { map: moteTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }, pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), new THREE.MeshBasicMaterial({ ...o, color: 0xe08a3a, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); pool.rotation.x = -Math.PI / 2;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...o, color: 0xc87830 })); halo.scale.set(2.2, 2.8, 1); root.add(pool); root.add(halo); goalLamp = { root, pool, halo, k: 0 }; }
    if (!goalLamp) return;
    const L = goalLamp, m = marks.find((q) => q.main && !q.npc); L.k += ((m && show ? 1 : 0) - L.k) * 0.05; L.pool.visible = L.halo.visible = show && L.k > 0.02; if (!L.pool.visible) return;
    if (m) { const y = heightOf(map, m.x, m.y) * HU; L.pool.position.set(m.x + 0.5, y + 0.035, m.y + 0.6); L.halo.position.set(m.x + 0.5, y + 1.1, m.y + 0.1); }
    const w = quietMotion() ? 1 : 1 + 0.06 * Math.sin(now * 1.7) + 0.04 * Math.sin(now * 4.1); L.pool.material.opacity = 0.62 * L.k * w; L.halo.material.opacity = 0.3 * L.k * w;
  }
  /** 夜の森と草原で、主人公のうしろにうすい月あかり：ナハトの黒い髪が、暗い木にとけて見えなかった（2026-12-31 改善案D4） */
  /** @type {{root:any, sp:any}|null} */ let backMoon = null;
  function updateBackMoon(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {string|undefined} */ leadId, show = true) {
    if (backMoon?.root !== root) { backMoon = null; if (!root || !map || DAY || !/^erde-(?!village)|forest|^meadow-/.test(map.id || '')) return;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: 0x7088b8, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.42, depthWrite: false, fog: false })); sp.scale.set(2.3, 2.6, 1); root.add(sp); backMoon = { root, sp }; }
    const L = leadId ? place[leadId] : null; if (!backMoon) return; backMoon.sp.visible = show && !!L; if (L) backMoon.sp.position.set(L.x + 0.5, heightLerp(map, L.x, L.y) * HU + 1.45, L.y + 0.2);
  }
  /** 門の手前は少し暗く、ぬけた先は明るい所から目がなれるように。gateMood.near は、カメラが少し寄るのにも使う */
  const gateMood = { root: null, at: /** @type {{x:number,z:number}[]} */ ([]), near: 0, glare: 0 };
  function updateGateMood(/** @type {number} */ dt) {
    if (gateMood.root !== root) { gateMood.root = root; if (gateMood.near > 0.35 && DAY && !interior) gateMood.glare = 1; gateMood.near = 0;
      gateMood.at = root && map && !interior ? (map.stage?.layers || []).flatMap((l) => l.items || []).filter((i) => /great-gate|dungeon-gate|gate-tower/.test(i.asset)).map((i) => ({ x: i.x + (i.w || 1) / 2, z: i.y + (i.h || 1) })) : []; }
    const d = Math.min(99, ...gateMood.at.map((g) => Math.hypot((leadAt.x - g.x) * 0.8, leadAt.z - g.z))), to = Math.max(0, Math.min(1, (6 - d) / 4));
    gateMood.near += (to - gateMood.near) * (1 - Math.exp(-dt * 2.5)); gateMood.glare = Math.max(0, gateMood.glare - dt / 1.6);
    renderer.toneMappingExposure = EXPOSURE * (1 - 0.2 * gateMood.near) * (1 + 0.45 * gateMood.glare ** 2);
  }
  /** 水面のうすい人かげ：池や水たまりのそば（奥がわ）に立つと、足もとの水に、ゆらゆらと暗い人の形がうつる */
  const shadeManTex = texOf(canvas(64, 112, (g) => { g.filter = 'blur(2px)'; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 84, 21, 20, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(22, 70); g.lineTo(42, 70); g.lineTo(48, 26); g.lineTo(16, 26); g.closePath(); g.fill(); g.fillRect(22, 6, 8, 24); g.fillRect(34, 6, 8, 24); })); // 上が足、下が頭（水にうつるので、さかさ）
  /** @type {{root:any, m:any[]}|null} */ let mirrors = null;
  function updateMirrors(/** @type {Record<string,{x:number,y:number}>} */ place, /** @type {number} */ now, show = true) {
    if (mirrors?.root !== root) mirrors = root && !interior ? { root, m: [] } : null;
    if (!mirrors) return; let n = 0; const M = mirrors, sway = quietMotion() ? 0 : 1;
    const waters = [...ponds.filter((q) => q.root === root).map((q) => ({ x: q.g.x, z: q.g.z, a: q.g.w * 0.4, b: q.g.d * 0.4, s: 1, y: 0 })), ...lampPuddles.map((q) => ({ x: q.x, z: q.z, a: 0.7, b: 0.32, s: 0.55, y: q.y }))];
    if (show) for (const w of waters) for (const p of Object.values(place)) { if (n >= 4) break;
      const dx = (p.x + 0.5 - w.x) / (w.a + 0.35), feet = p.y + 0.7, gap = w.z - w.b - feet; if (Math.abs(dx) >= 1 || gap > 1.3 || feet > w.z + w.b * 0.3) continue;
      let q = M.m[n]; if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadeManTex, color: DAY ? 0x1c2430 : 0x06080e, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); q.rotation.x = -Math.PI / 2; root.add(q); M.m.push(q); }
      const len = Math.min(1.5 * w.s, 2 * w.b); q.visible = true; q.scale.set(0.8 * w.s * (1 + sway * 0.07 * Math.sin(now * 2.3 + p.x)), len, 1); q.position.set(Math.max(w.x - w.a * 0.8, Math.min(w.x + w.a * 0.8, p.x + 0.5)) + sway * 0.025 * Math.sin(now * 1.7), w.y + 0.034, Math.max(w.z - w.b, feet) + len / 2);
      q.renderOrder = -1; q.material.opacity = 0.42 * (1 - Math.abs(dx) ** 3) * Math.max(0, Math.min(1, 1.3 - gap)); n++; }
    for (; n < M.m.length; n++) M.m[n].visible = false;
  }
  /** 同じ物を何度も調べると、動きが変わる：1回目は小さくゆれ、2回目はぴょんとはね、3回目からはぶるっとふるえて光がこぼれる */
  /** @type {{b:any, t0:number, n:number, root:any, sp:any[]}|null} */ let touched = null;
  function touchProp(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ n) {
    if (quietMotion() || !map) return; const near = boards.map((b) => { const r = b.it ? { x0: b.it.x, x1: b.it.x + (b.it.w || 1) } : { x0: b.x0, x1: b.x1 }; return { b, d: r.x0 === undefined ? 99 : Math.hypot(Math.max(r.x0 - x - 0.5, 0, x + 0.5 - r.x1), Math.max(0, Math.abs(b.z - y - 0.7) - 0.6)) }; })
      .filter((q) => q.d < 0.9 && q.b.band !== 'backdrop' && !q.b.enc && !q.b.door && !q.b.doorExit && !q.b.side && !q.b.lamp && (q.b.artH ?? q.b.h ?? 99) < 3.4).sort((p, q) => p.d - q.d)[0];
    if (!near) return; endTouch(); const sp = n >= 3 ? [0, 1, 2, 3, 4].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xffe2a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); root.add(s); return s; }) : [];
    touched = { b: near.b, t0: -1, n: Math.min(3, n), root, sp };
  }
  function endTouch() { if (!touched) return; const h = touched.b.hinge; h.rotation.z = 0; if (touched.b.y0 !== undefined) h.position.y = touched.b.y0; for (const s of touched.sp) { s.parent?.remove(s); s.material.dispose(); } touched = null; }
  function updateTouched(/** @type {number} */ now) {
    if (!touched) return; if (touched.root !== root) { touched = null; return; } if (touched.t0 < 0) touched.t0 = now;
    const T = touched, u = (now - T.t0) / (T.n === 2 ? 0.55 : 0.8), h = T.b.hinge; if (u >= 1.6) { endTouch(); return; }
    const v = Math.min(1, u), y0 = T.b.y0 ?? h.position.y; T.b.y0 ??= y0;
    h.rotation.z = T.n === 1 ? 0.05 * Math.sin(v * Math.PI * 4) * (1 - v) : T.n === 3 ? 0.035 * Math.sin(v * Math.PI * 12) * (1 - v) : 0; h.position.y = y0 + (T.n === 2 ? 0.2 * Math.sin(Math.PI * v) * (v < 1 ? 1 : 0) : 0);
    const cx = T.b.x0 !== undefined ? (T.b.x0 + T.b.x1) / 2 : T.b.it.x + (T.b.it.w || 1) / 2, top = Math.min(1.6, T.b.artH ?? T.b.h ?? 1); T.sp.forEach((s, i) => { const k = Math.max(0, Math.min(1, u / 1.5)); s.position.set(cx + (i - 2) * 0.28 * (0.5 + k), y0 + top * 0.6 + 0.9 * k - 0.6 * k * k * (i % 2 ? 1 : 0.6), T.b.z + 0.3); s.scale.setScalar(0.42 * (1 - 0.5 * k)); s.material.opacity = Math.sin(Math.PI * k); });
  }
  function updateDust(/** @type {Record<string,{x:number,y:number,walk:boolean}>} */ place, /** @type {string|undefined} */ leadId, /** @type {number} */ now, show = true) {
    if (dustRoot !== root) { dustRoot = root; dust = null; if (root && map && !interior) { const g = new THREE.Group(); root.add(g); dust = { g, dry: /^meadow-|^erde-|forest/.test(map.id || '') /* 土の道。石だたみの町では、止まった時だけ小さく */, moved: 0, puffs: /** @type {any[]} */ ([]), last: /** @type {Record<string,number>} */ ({}) }; } }
    if (!dust) return;
    dust.g.visible = show;
    /* 主人公がしばらく歩いて止まると、足の左右に小さく一つずつ（2026-12-31 改善案A10） */
    const L = leadId ? place[leadId] : null, stop = !!L && !L.walk && dust.moved > 3 && show && !quietMotion(); if (L?.walk) dust.moved++; else dust.moved = 0;
    for (const [id, p, side] of /** @type {[string, any, number][]} */ ([...Object.entries(place).map(([k, v]) => [k, v, 0]), ...(stop ? [['stop', L, -1], ['stop', L, 1]] : [])])) {
      if (!side) { if (!dust.dry || !p.walk || !show) continue;
        if (now - (dust.last[id] ?? -1) < 0.26) continue; dust.last[id] = now; }
      let pf = dust.puffs.find((q) => q.t0 < 0);
      if (!pf) { if (dust.puffs.length >= 36) continue; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xd9c8a4, depthWrite: false, transparent: true, opacity: 0 })); dust.g.add(sp); pf = { sp, t0: -1 }; dust.puffs.push(pf); }
      const j = side ? side * 0.24 : Math.sin(now * 91.7 + p.x * 13.1) * 0.12; pf.k = side ? (dust.dry ? 0.8 : 0.5) : 1; pf.dx = side * 0.22;
      pf.t0 = now; pf.sp.visible = true; pf.sp.position.set(p.x + 0.5 + j, 0.06 + heightLerp(map, p.x, p.y) * HU, p.y + 0.7); pf.y0 = pf.sp.position.y; pf.x0 = pf.sp.position.x;
    }
    const peak = DAY ? 0.7 : 0.5, life = 0.7;
    for (const pf of dust.puffs) {
      if (pf.t0 < 0) continue;
      const k = (now - pf.t0) / life; if (k >= 1 || k < 0) { pf.t0 = -1; pf.sp.material.opacity = 0; pf.sp.visible = false; /* 消えた土ぼこりは描かない（779-630：止まっていても、足もとで見えないまま描いていた） */ continue; }
      pf.sp.scale.set(0.5 + 0.5 * k, 0.32 + 0.3 * k, 1); pf.sp.position.y = pf.y0 + 0.1 + 0.12 * k; pf.sp.position.x = pf.x0 + pf.dx * (1 - (1 - k) ** 2); pf.sp.material.opacity = peak * pf.k * (1 - k) * Math.min(1, k * 6);
    }
  }

  return {
    name: 'paper',
    async load(mapData) {
      loading = true; holdT0 = performance.now() / 1000; if (holdOk) { holdMesh.scale.set(1, 1, 1); holdMat.uniforms.map.value = holdTex; holdMat.uniforms.op.value = 1; renderer.setRenderTarget(null); renderer.clear(); renderer.render(holdScene, fadeCam); } /* 読みはじめのコマから、取っておいた画面を出す */ // 組み立てている途中の舞台は描かない（半分の舞台を描くたびに光の計算を組み直して止まっていた）
      try { await this.loadInner(mapData); } finally { loading = false; }
    },
    /** @param {any} mapData */
    async loadInner(mapData) {
      await flutterReady; await bookReady;
      if (root) {
        castParty = Object.keys(actors).filter((k) => !k.startsWith('npc:')); const want = castOf(castParty, mapData); // 次の地図でも使う人の絵は残す。ほかは片づける
        for (const [im, h] of castHold) if (want.has(im)) renderer.initTexture(h); else { h.dispose(); castHold.delete(im); }
        keepPrograms(); /* 歩いている間に増えた描き方（土ぼこりなど）も、片づける前に取っておく。前は移るたびに捨てて組み立て直し、0.25秒ほど止まっていた（779-803） */ holdArt(mapData); scene.remove(root); disposeTree(root); for (const t of castTex) t.dispose(); castTex = [];
      }
      map = mapData; root = new THREE.Group(); scene.add(root); actors = {}; innerDoors = []; npcHinges = []; holeRecess = null; deskSpot = null; lights = []; fires = []; fxGuard.retry(); cam.init = false;
      interior = map.kind === 'interior'; nook = null;
      // ?perf=1：マップを開くときの各段の時間をコンソールに出す（2026-11-22 作者「町が出るまで時間がかかる理由」を調べるため）
      const PF = /[?&]perf=1/.test(location.search), pt = [performance.now()], mark = () => pt.push(performance.now());
      await Promise.all([loadArt(map), assets.ensureCast?.(map)]); mark(); await loadTown(map); mark(); await loadSymbols(map); mark(); // 町の人の固有の絵も、組み立てる前に（座っている人は、あとから作り直さないため）
      const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res(undefined))); // 組み立ての合間に1コマ描く
      await nextFrame();
      if (map.stage?.painted?.only) { nook = { HT: 9, F: 0.7 }; pages = null; scene.background = new THREE.Color(0x07060c); scene.fog = new THREE.FogExp2(0x0b0912, 0); } /* 前の頁の地図の「本」と夜の霧を片づける（残っていると、敵が前の本の上に置かれて見えなかった） */ /* 床も壁も絵だけの部屋（洞窟）：立体の部屋は組み立てない */ else if (interior) buildInterior(); else buildExterior(); mark();
      await nextFrame();
      buildBoards(); flattenBoxes(root); /* 面ごとに材料を持つ箱を、1〜2回で描く形に（重さ 779-552） */ mark(); await nextFrame();
      forgetFar(); buildExitMarks();
      applyOrbs(map); mark(); await nextFrame();
      if (PF) console.info('[perf] load', map.id, ['art', 'town', 'symbols', 'ground', 'boards', 'marks'].map((k, i) => k + ' ' + Math.round(pt[i + 1] - pt[i]) + 'ms').join(' / '));
      lastLoad = { id: map.id, parts: ['絵', '町', '敵', '床', '板', '印'].map((k, i) => k + Math.round(pt[i + 1] - pt[i])).join(' '), t0: pt[0] }; // ?perf=1 の画面の表示に（2026-11-24 作者「銀鹿亭の中の部屋に入るとき」重い：作者の画面で何にかかっているか見る）
      const W = map.width, H = map.height, ext = Math.max(W, H) * 0.75;
      Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 120 }); key.shadow.camera.updateProjectionMatrix();
      key.position.set(W / 2 - 14, 26, H / 2 + 16); key.target.position.set(W / 2, 0, H / 2);
      const tavern = interior && map.stage?.look !== 'dungeon' && map.stage?.look !== 'home' && map.stage?.look !== 'forest', /* 森の箱は宿のように暗くしない（灯りの暖かい色だけになり、木がセピアに見えた。2026-12-06） */ homeLook = interior && map.stage?.look === 'home'; // 建物の中は、部屋全体を照らす光を弱めて、灯りのまわりだけ暖かく（暗がりを作る。2026-11-23 作者「銀鹿亭なんだかまだチープ」）
      key.intensity = tavern ? 0.2 : interior && map.stage?.look === 'forest' ? 0.25 : interior ? 0.5 : DAY ? 2.6 : 1.6;
      key.castShadow = !(TOUCH && interior); // スマホの建物の中は、上からの弱い光の影を描かない（影のために絵をもう一度描くぶんが重かった。2026-11-26 夜 サニー「スマホで」重い）
      key.color.set(DAY && !interior ? 0xfff8ec : interior && map.stage?.look === 'forest' ? 0xbfe0d0 : 0xfff0d8); /* 森の箱は青緑の月明かり（2026-12-06） */
      hemi.intensity = DAY && !interior ? 1.7 : tavern ? 0.28 : interior && map.stage?.look === 'forest' ? 0.6 : homeLook ? (DAY ? 0.5 : 0.36) : 0.9; /* 民家の夜は少し暗く（2026-12-03：窓の外は夜なのに、部屋は昼と同じ明るさだった。灯りは消さず弱めるだけ） */ hemi.color.set(DAY && !interior ? 0xcfe2ff : tavern ? 0xa88c70 : homeLook ? 0xeae4d8 : 0x8090c8); hemi.groundColor.set(DAY && !interior ? 0x6a5a40 : 0x2a1a10);
      // 透ける両面の材料は、three.js が裏・表の2回に分けて描く。平らな板はどちらか片面しか見えないので、1回で同じ絵になる（2026-12-08 重さの点検）
      scene.traverse((/** @type {any} */ o) => { const m = o.material; if (o.isMesh && m && !Array.isArray(m) && m.transparent && m.side === THREE.DoubleSide && o.geometry?.type === 'PlaneGeometry') m.forceSinglePass = true; });
      await painted.open(map, root, DAY, [...npcHinges.flatMap((h) => [h, h.userData.chair]), ...boards.filter((b) => b.enc).map((b) => b.hinge)], [...flameMeshes(), ...(map.stage?.painted?.only ? [] : exitLit.map((q) => q.m))]); roomBase = null; if (peopleOff) { roomBase = new Set(); scene.traverse((/** @type {any} */ o) => { roomBase.add(o); }); }
      painted.wear(true); try { lastWarm = await warmUp(); } finally { painted.wear(false); } /* 1枚絵の部屋：見えない形の材料で準備する（元の家具の重い色ぬりは組み立てない） */; if (PF) console.info('[perf] warm', map.id, lastWarm.textures + '枚 ' + lastWarm.ms + 'ms');
      if (lastLoad) lastLoad.text = `${lastLoad.id} 読む${Math.round(performance.now() - lastLoad.t0)}ms（${lastLoad.parts} 準備${lastWarm.ms}・${lastWarm.textures}枚）`;
    },
    resize(w, h, dpr) {
      cssW = Math.max(1, w); cssH = Math.max(1, h); lastDpr = dpr || 1;
      // 描く大きさは 420万画素まで（2026-11-24 作者の画面は 3820×1816＝約700万画素で、扉の出入りのぼかしなどが重かった）。ドット絵なので見た目はほとんど変わらない
      const pr = Math.min(TOUCH ? 1.5 : 2, dpr || 1, Math.sqrt((TOUCH ? 2.2e6 : 4.2e6) / (cssW * cssH))); // スマホは描く細かさを少し落とす（2026-11-26 夜 サニー「今重い気がする」）
      renderer.setPixelRatio(Math.max(0.5, pr * qScale)); renderer.setSize(cssW, cssH, false); camera.aspect = cssW / cssH; camera.updateProjectionMatrix();
      // ぼかし用の絵の置き場は、大きさが変わったときに作っておく（前は扉に入った最初のコマで作って、その分止まっていた）
      const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), bw = Math.max(2, sz.x >> 1), bh = Math.max(2, sz.y >> 1);
      for (const t of blurRT) if (t.width !== bw || t.height !== bh) { t.setSize(bw, bh); renderer.setRenderTarget(t); renderer.clear(); }
      renderer.setRenderTarget(null);
    },
    /**
     * @param {any} view
     * @param {{ intro?: { t:number, open:number, coverRad:number, zoom:number } | null, seconds?: number, festive?: boolean }} [fx]
     */
    draw(view, fx = {}) {
      if (loading) { // 読んでいる間：切りかわる直前の画面があれば、それを少しずつ寄せながら描く（止まって見えないように）。無ければ前の絵のまま
        if (holdOk) { const t = Math.min(1, (performance.now() / 1000 - holdT0) / 0.5), k = 1 + 0.035 * t; holdMesh.scale.set(k, k, 1); holdMat.uniforms.map.value = holdTex; holdMat.uniforms.op.value = 1; renderer.setRenderTarget(null); renderer.clear(); renderer.render(holdScene, fadeCam); }
        return;
      }
      if (!map) return;
      { const now = performance.now(), dt = now - lastFrameT; lastFrameT = now; if (dt > 0 && dt < 120 && !document.hidden && !peopleOff) { frameAvg += (dt - frameAvg) * 0.05; if (now > qNext) { const q = frameAvg > 26 && qScale > 0.61 ? Math.max(0.6, qScale * 0.8) : frameAvg < 15 && qScale < 1 ? Math.min(1, qScale * 1.15) : qScale; if (q !== qScale) { qScale = q; this.resize(cssW, cssH, lastDpr); qNext = now + (q < 1 && frameAvg > 26 ? 3000 : 10000); if (/[?&]perf=1/.test(location.search)) console.info('[perf] 細かさ', q.toFixed(2), Math.round(frameAvg) + 'ms'); } } } }

      const intro = fx.intro ?? null, sec = fx.seconds ?? 0, now = performance.now() / 1000;
      lastIntro = intro;
      const W = map.width, H = map.height, { BW, BH } = bookSize(map);
      // 出入口の演出（2026-11-22 作者の決定）。view.effect：kind（page / nook-in / nook-out）・phase（leave / arrive）・p（0→1）
      const ef = view.effect || null, efk = ef ? `${ef.kind}:${ef.phase}` : '', ep = ef ? ef.p : 0;
      // ぼかして出る（2026-11-23 作者「出るところも演出を」）：入るときの逆。中では主人公たちが手前（カメラのほう）へ歩き、まわりがぼけて、外では戸口の奥から歩いて出てくる
      const exOf = (/** @type {any} */ id) => (map.exits || []).find((/** @type {any} */ e) => e.id === id);
      const outL = NOOKIN === 'blur' && efk === 'nook-out:leave' && exOf(ef.exit)?.dir === 'down', outA = NOOKIN === 'blur' && efk === 'nook-out:arrive' && !!carry?.out;
      // キャラの色：着いた直後は、前のマップの灯りで見えていた色から、少しずつ今の灯りの色へ（2026-11-23 作者「明かりの色も少しずつ移るように」）
      const arriving = (efk === 'nook-in:arrive' && NOOKIN === 'blur') || outA, tintK = arriving && carry?.ratio ? 1 - Math.min(1, Math.max(0, ep / 0.6)) : 0;
      const c01 = (/** @type {number} */ v) => Math.min(1, Math.max(0, v)), outDoor = outA ? exOf(carry.toExit) : null, emerge = outA && outDoor && (holeRecess || interior) ? -EMERGE * (1 - c01(ep / 0.6)) : 0,
        emDir = new THREE.Vector3(...(({ up: [0, 0, 1], down: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0] })[outDoor?.dir] ?? [0, 0, 1])), /* 出てくる向き（扉の向きの反対） */ outward = outL ? WALK_OUT * c01((ep - 0.15) / 0.65) : 0;
      const cl = (/** @type {number} */ x) => Math.max(0, Math.min(1, x)), ez = (/** @type {number} */ x) => 1 - Math.pow(1 - cl(x), 3);
      lastEffect = efk;
      // 部屋から部屋へ（ダンジョン。2026-12-31 サニー「エリア移動の挙動が変だったんで直しておいて」）：出る時は出口の向きへそのまま歩いて出て、着く時は入ってきた口から歩いて入る
      const roomDir = ef?.kind === 'room' ? (ef.phase === 'leave' ? exOf(ef.exit)?.dir : view.actors[0]?.dir) : null, roomV = /** @type {Record<string, number[]>} */ ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] })[roomDir ?? ''], roomGo = roomV ? (ef.phase === 'leave' ? 2.4 * ep : -2.2 * (1 - cl(ep / 0.9))) : 0;
      // 板の起き上がり：開始演出と同じ時間割（riseK）を借りる。riseT が null なら立ったまま
      let riseT = intro ? intro.t : null, fold = 1;
      if (efk === 'nook-in:leave' && NOOKIN === 'fold') fold = 1 - ez(cl((ep - 0.05) / 0.5)); // 飛び出す絵本の家や通りが、ページへ倒れてたたまれる
      /* 地図の絵を撮るとき（2026-11-30 サニー「その場所のページを建物などを畳んだ状態で真上から撮影して、地図の1枚1枚の絵に」）：window.SR_SHOT があれば、板をたたむ（fold）。カメラは下で真上へ。?cam=1 の SR_CAM と同じ、作るための上書き */
      const SHOT = /** @type {any} */ (window).SR_SHOT || null; if (SHOT) fold = SHOT.fold ?? 0;
      // 奥の板から手前の板、キャラの順に、波のように倒れる（2026-11-23 作者「めくるときの、たたむときだすときの突然消えたり出てきたりする感をなくしたい」→「両方を組み合わせる」）
      let wave = null; // [始まり, 奥から手前までの時間差, 1枚が倒れる長さ]（演出の割合）
      if (efk === 'page:leave') wave = [0, 0.4, 0.55];                              // いまのエリアの板とキャラが倒れる
      if (efk === 'page:arrive') riseT = ep < 0.52 ? 0 : RS + (ep - 0.52) / 0.48 * 1.25; // ページがめくれ終わってから、次のエリアの板が起き上がる
      if (efk === 'nook-out:arrive' && pages && !outA) riseT = RS + ep * 1.3;                  // 外に出ると、板が起き上がって迎える
      // 背景に入りこむ（2026-11-23 作者「背景に入り込む演出試しに作ってみて」。試し）：
      //   離れる＝カメラが奥の背景の絵へ寄っていき、手前の板とキャラは手前から順にページへ倒れ、背景の絵だけが残って白い光に包まれる
      //   着く＝白い光が晴れると、次のエリアの板が奥から順に起き上がり、カメラは高いところから主人公のうしろへ下りてくる
      const diveL = efk === 'dive:leave', diveA = efk === 'dive:arrive';
      if (diveL) wave = [0.1, 0.3, 0.5];
      if (diveA) riseT = ep < 0.2 ? 0 : RS + (ep - 0.2) / 0.8 * 1.3;
      // 背景から出てくる（dive の戻り。2026-11-23 作者「戻るときは？」）：
      //   離れる＝カメラがうしろの高い所へ引いていき、板とキャラは奥から順に倒れ、白い光に包まれる
      //   着く＝白い光が晴れると、カメラは奥の背景の絵のすぐ前にいて、絵から抜け出すように主人公のうしろへ下がってくる。板は奥から順に起き上がる
      const emL = efk === 'emerge:leave', emA = efk === 'emerge:arrive';
      if (emL) wave = [0.15, 0.3, 0.5];
      if (emA) riseT = ep < 0.15 ? 0 : RS + (ep - 0.15) / 0.85 * 1.3;
      const deep = diveL || diveA || emL || emA ? DEEP : null, deepIn = diveL || diveA, deepLeave = diveL || emL; // deepIn：奥へ（dive）か
      const riffle = deep === 'riffle', rEnd = (RIFFLE.n - 1) * RIFFLE.gap + RIFFLE.dur; // めくり終わる時刻（着く演出の割合）
      if (riffle && (diveA || emA)) riseT = ep < rEnd ? 0 : RS + (ep - rEnd) / (1 - rEnd) * 1.25; // めくり終わってから起き上がる
      if (deep === 'map' && (diveA || emA)) riseT = ep < 0.45 ? 0 : RS + (ep - 0.45) / 0.55 * 1.3; // 地図：光の点が着いてから起き上がる
      const zfOf = (/** @type {number} */ z, /** @type {boolean} */ isActor) => delayOf(z, isActor) / (INTRO_TIMING.riseSpread + INTRO_TIMING.actorsAfter); // 0＝いちばん奥 … 1＝キャラ
      const kOf = (/** @type {number} */ z, /** @type {boolean} */ isActor) => (riseT === null ? 1 : riseK(riseT, delayOf(z, isActor))) * fold * (wave ? 1 - ez(cl((ep - wave[0] - wave[1] * zfOf(z, isActor)) / wave[2])) : 1);
      // 倒れた板は消さずに、ページに描かれた絵のように平らに残す（外の本のページの上だけ）。板どうし・ページと重ならないよう、手前の板ほど少し上に。
      // 奥へ倒れてページからはみ出す長い板（家）は、倒れるにつれて縮めてページの中に収める
      const flatLay = (/** @type {any} */ hinge, /** @type {number} */ k, /** @type {number} */ z, /** @type {number} */ h, /** @type {boolean} */ isActor, x0 = 0) => {
        const f = 1 - Math.min(1, Math.max(0, k)); if (!pages) { hinge.visible = k > 0.01; return; }
        // 本がひらききるまでは、左半分（表紙といっしょに回るページの所）にかかる板は見せない。閉じた本のまわりに、寝た板や背景が見えていた（2026-11-23 作者「一番最初の本のところ、明かりや屋台が見えてしまっている」）
        // 本がひらく演出のあいだは、寝た板は見せず、起き上がりはじめたら見せる（2026-11-23 作者「開いてからオブジェクトがあったほうがいいかな」）。ページをめくるときは寝たまま残す
        hinge.visible = !(intro && f > 0.99); hinge.position.y += f * (0.03 + 0.05 * zfOf(z, isActor));
        const room = Math.max(0.5, z - (H / 2 - bookSize(map).BH / 2) - 0.3), fit = h > room ? room / h : 1; hinge.scale.y = 1 + (fit - 1) * f;
      };
      // 本がひらく
      // 閉じた本は、表紙を上にして置いてある（右半分が左半分の上に重なっている）。ひらくと、右半分が背を軸に表紙ごと右へめくれて開く
      // （2026-11-22 作者：「クリックする前は、表紙が上に置かれているのでは」）
      if (pages) { const open = intro ? intro.open : 1; pages.right.rotation.z = 0; pages.left.rotation.z = -Math.PI * 0.995 * (1 - open); } // 左半分（表紙）が右から左へひらく
      // 見返しの紙：表紙が開くのを少し遅れて追い、しなりながら右ページへ。表（はじめ上）は白い紙、裏は右ページの絵（着いたら右ページと同じ）
      flyleaves.forEach((f, k) => {
        // 紙は自分の時計で進む（表紙がひらき終わってもそのまま寝るまで動き、寝てから消す。2026-11-23 作者「ページがなくなるのが早い、消えている」：表紙がひらき終わった所で消していた）
        // 紙は自分のなめらかな動き（はじめと終わりがゆるやか）で、表紙よりずっとうしろを進み、表紙が寝てから少しして寝る。追いこさず、途中で急にゆっくりにならない
        // （2026-11-23 作者「まだ追い越しているね」「なんか空中で止まる」「急にゆっくりになるから変」：表紙の動きをなぞると、表紙がゆっくり寝る終わりに紙も急にゆっくりになった）
        const x = intro ? intro.t / INTRO_TIMING.open : 9, s0 = 0.56 + 0.04 * k, s1 = 1.11 + 0.04 * k; // 動きはじめと寝る時刻（本がひらく長さを1として）。表紙を越えない中でいちばん早く寝る値（2026-11-23 作者「開ききってから飛び出さないと変かな」→「ページを速く」：紙が寝てから板が起きる）
        const pf = (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, (x - s0) / (s1 - s0))))) / 2;
        f.group.visible = !!(intro && pages) && pf < 0.999;
        if (!f.group.visible) return;
        if (f.A.material.map !== turnTex) setTurnTex(f.A, turnTex);
        if (f.B.material.map !== (curPageTex || turnTex)) setTurnTex(f.B, curPageTex);
        f.group.position.set(W / 2, 0.12 + 0.012 * (flyleaves.length - k), H / 2); /* 寝た板（高さ0.08まで）より上に */
        bendSheet(f, pf, BW / 2, BH, 1); // 表紙を追って右から左へ。表紙を追いこさない（2026-11-23 作者「表紙よりも先にページがめくれている」：なめらかに速くなる動きで、途中で表紙を追いこしていた）
      });
      // めくれるページ（右から左へ。先のほうが遅れて、紙がしなる）
      const turning = efk === 'page:arrive' && !!pages && ep > 0.01 && ep < 0.56;
      turnMesh.visible = turning;
      { const sg = ef && ef.dir === 'left' ? -1 : 1, keep = efk === 'page:arrive' && !!pages && snapPrevOk && ep < 0.56; oldHalf.visible = keep; if (keep) { setOldHalf(-sg, BW, BH); oldHalf.position.set(W / 2 - sg * BW / 4, 0.11, H / 2); } }
      // 何枚もめくる：1枚目の表は前のページ、最後の1枚の裏は新しいページ、あいだは白い紙
      riffleSheets.forEach((f, k) => {
        const q = riffle && (diveA || emA) && pages ? cl((ep - k * RIFFLE.gap) / RIFFLE.dur) : 0;
        f.group.visible = q > 0 && q < 1; if (!f.group.visible) return;
        const last = k === RIFFLE.n - 1, ta = k === 0 ? (snapPrevOk ? snapRT[0].texture : prevPageTex) : null, tb = last ? (snapCurOk ? snapRT[1].texture : curPageTex) : null;
        if (f.A.material.map !== (ta || turnTex)) setTurnTex(f.A, ta);
        if (f.B.material.map !== (tb || turnTex)) setTurnTex(f.B, tb);
        f.group.position.set(W / 2, 0.05 + 0.006 * (q < 0.5 ? RIFFLE.n - k : k), H / 2); bendSheet(f, ez(q), BW / 2, BH, deepIn ? 1 : -1);
      });
      if (turning) {
        const ta = snapPrevOk ? snapRT[0].texture : prevPageTex, tb = snapCurOk ? snapRT[1].texture : curPageTex;
        if (turnA.material.map !== (ta || turnTex)) setTurnTex(turnA, ta); // 表＝前のページ（倒れた板ごと）
        if (turnB.material.map !== (tb || turnTex)) setTurnTex(turnB, tb); // 裏＝新しいページ（倒れた板ごと）
        turnMesh.position.set(W / 2, 0.14, H / 2); bendSheet(sheet, ez(ep / 0.54), BW / 2, BH, ef && ef.dir === 'left' ? -1 : 1); // 左へ出たら左からめくる。寝た板（高さ0.08まで）より上に
      }
      // 板：起き上がる（少し行きすぎて戻る）。手前の板は、主人公が近いと薄くなる
      const lead = view.actors[0];
      // 出入口の足もとの光は、家が起き上がるのといっしょに灯り、倒れるといっしょに消える（2026-12-08 自動改善：本が開く途中、まだ何もない紙の上に、光の点だけが先に出ていた）。地図の絵を撮るとき（SHOT）はそのまま
      if (pages) for (const q of exitLit) q.m.material.opacity = q.op * (SHOT || deep === 'layers' ? 1 : cl(kOf(q.z, false)) ** 2);
      for (const b of boards) {
        const keepBack = b.band === 'backdrop' && ((deep === 'light' && (diveL || emA)) || deep === 'curtain');
        const k = deep === 'layers' || keepBack ? 1 : kOf(b.z, false); // 背景に入りこむ・出てくるとき、背景の絵は倒さない（幕・紙の層は倒さない）
        b.hinge.rotation.x = -Math.PI / 2 * (1 - k);
        if (b.side) { b.hinge.rotation.x = 0; b.hinge.rotation.z = b.side * Math.PI / 2 * (1 - k); } // 横向きの壁は外へ倒れる
        { // 奥へ・手前への演出で板を動かす（もとの位置を覚えておき、毎回もどしてから足す）
          const hp = b.hinge.position; if (b.y0 === undefined) { b.y0 = hp.y; b.z0 = hp.z; }
          let dy = 0, dz = 0;
          if (deep === 'curtain' && b.band === 'backdrop') dy = (b.h || 20) * 1.1 * (deepLeave ? ez(ep / 0.8) : 1 - ez(ep / 0.7)); // 幕：上がる／（着いたら）下りてくる
          if (deep === 'layers') { // 紙の層：離れるときは手前の層から、着くときは奥の層から、順にすべる
            const zf = cl(b.z / H), st = 0.35 * (deepLeave ? (deepIn ? 1 - zf : zf) : (deepIn ? zf : 1 - zf)), q = ez(cl((ep - st) / 0.6));
            const dir = deepIn ? 1 : -1; dz = deepLeave ? dir * 16 * q : -dir * 16 * (1 - q);
          }
          hp.y = b.y0 + dy; hp.z = b.z0 + dz;
        }
        if (keepBack || deep === 'layers') { b.hinge.visible = true; b.hinge.scale.y = 1; } else flatLay(b.hinge, k, b.z, b.h || 1, false, b.x0 ?? b.x ?? 0);
        if (b.enc && (view.defeated || []).includes(b.enc)) { b.hinge.visible = false; continue; } // 倒した見えている敵は消す
        if (b.it?.gate && (view.openGates || []).includes(b.it.gate)) { b.hinge.visible = false; continue; } // 開いた仕掛けの扉は消す
        if (b.it?.gate && b.mesh.userData.seal) { const pr = view.gateProgress?.[b.it.gate] ?? 0, sm = b.mesh.userData.seal.material; sm.emissive.setHex(pr > 0 ? 0xffc860 : 0x2a1c08); sm.emissiveIntensity = pr > 0 ? 0.6 + 1.4 * pr * (0.85 + 0.15 * Math.sin(now * 2)) : 1; }
        let alpha = 1;
        // 外では、主人公より手前にあって主人公と重なる板（家・露店など）を透かす（2026-11-22 ノルンを広げたら、手前の家が主人公を隠した）
        // 主人公より手前の板は、主人公のまわりの丸（のぞき穴）だけ透かす。板のほかの所はそのまま
        // （前は「基本手前にあるやつは近づかなくても透けるように」で板ぜんぶを 0.35 にしていた。2026-11-22 作者「スポットライトが当たるところだけすけるとか」）
        const hole = b.mesh.material && b.mesh.material.userData && b.mesh.material.userData.holeOn;
        const low = (b.artH ?? b.h ?? 99) < HIDE_H; // キャラより低い物（荷箱・植木など）は透かさない（2026-11-23 作者「キャラよりひくいオブジェクトは別に透過しなくていい」）。首までかくす荷馬車などは透かす（2026-12-09）
        const sideOff = b.x1 !== undefined && Math.max(b.x0 - lead.x - 0.5, 0, lead.x + 0.5 - b.x1) > 1.2; // 主人公と横に重ならない板（左右のはしの木など）は、のぞき穴をあけない。広い丸のふちにかかって、主人公から遠い木まで透けていた（2026-12-11 見回り：草原 30,17）
        if (hole) hole.value = !low && !b.fade && !sideOff && b.z > lead.y + 0.7 ? 1 : 0;
        const post = !!hole?.value && b.lamp && !interior; if (post) { b.gk = (1 - lampHole(b)) / (1 - HOLE_ALPHA); hole.value = b.gk > 0 ? 1 + b.gk : 0; } /* 主人公に重なるぶんだけ、足もとより上を消して柱の根もとは残す（2026-12-17。まるごと消すと、見えないのに通れない所になった） */ // 街灯は細長いので、1本まるごと同じ濃さに（穴で柱だけ消えて、光る頭だけが家や塔の前に浮いていた。2026-12-07）
        const goods = !!hole && !interior && (b.goods || b.tree); if (goods) { if (b.goods && b.mesh.material.userData.holeKeep) b.mesh.material.userData.holeKeep.value = Math.max(0.12, Math.min(0.45, GOODS_KEEP / (b.artH ?? b.h ?? 99))); if (hole.value && b.goods && !view.actors.slice(0, 2).some((/** @type {any} */ p) => { const hx = p.x + 0.5, sx = hx + (camera.position.x - hx) * cl((b.z - p.y - 0.62) / Math.max(1, camera.position.z - p.y - 0.62)); return b.z > p.y + 0.7 && sx > b.x0 - GOODS_SIDE && sx < b.x1 + GOODS_SIDE; })) hole.value = 0; /* 横長の荷車などは、カメラから見て主人公たちに本当に重なる時だけ（端に立っただけで幌が消えた。2026-12-17） */ const t = hole.value ? 1 : 0; b.gk = b.gkT === undefined ? t : t + ((b.gk ?? t) - t) * Math.exp(-Math.min(0.1, now - b.gkT) * 9); b.gkT = now; if (Math.abs(b.gk - t) < 0.02) b.gk = t; hole.value = b.gk ? (b.tree ? 2 : 1) + b.gk : 0; } // 木は、葉を消して幹の根もとだけ残す（丸い穴では、穴の外の葉だけが空に浮いた）。屋台や荷車は、主人公の足もとより上だけを消して、下（台・車輪・荷物）は残す。すっかり消えると、見えないのに通れない所になっていた（2026-12-17）。すっと切りかわる
        if (interior && b.solid && b.it && heightLerp(map, lead.x, lead.y) > 0 && lead.y + 0.5 < b.it.y + b.it.h && lead.x + 0.5 > b.it.x - 1 && lead.x + 0.5 < b.it.x + b.it.w + 1) alpha = 0.08; /* 0.3 では、明るいレンガが画面いっぱいにかぶって見づらかった（2026-12-08） */ // 2階にいるとき、手前の物（暖炉の煙突）がキャラを隠すなら透かす（2026-11-23 2階の通路で煙突に隠れた）
        // 部屋の中で、カメラと主人公のあいだに人より背の高い家具（樽の山・棚）があると、主人公がすっかりかくれた。その家具だけ薄くする。低い家具はそのまま（2026-12-08 自動改善）
        if (interior && b.solid && b.it && !b.fade && !b.it.hangY && b.hinge.position.z > lead.y + 1.2 && b.hinge.position.z < camera.position.z + 0.5) {
          if (b.topH === undefined) { const bx = new THREE.Box3(); b.mesh.traverse((/** @type {any} */ o) => { if (o.isMesh) bx.expandByObject(o); }); b.topH = bx.max.y; b.bx0 = bx.min.x; b.bx1 = bx.max.x; }
          const hx = lead.x + 0.5, sx = hx + (camera.position.x - hx) * cl((b.hinge.position.z - lead.y - 0.62) / Math.max(1, camera.position.z - lead.y - 0.62));
          if (b.topH > FURN_HIDE_H && sx > b.bx0 - 0.4 && sx < b.bx1 + 0.4) alpha = Math.min(alpha, 0.25);
        }
        if (b.fade) { const it = b.fade; if (lead.x >= it.x - 1 && lead.x <= it.x + it.w && lead.y >= it.y - 2 && lead.y <= it.y + it.h) alpha = 0.4; if (interior && it.y + it.h > lead.y + 0.8 && it.y < lastEye[2] + 0.5) alpha = 0.25; } // 建物・ダンジョンの中は、カメラと主人公のあいだにある壁を、横の位置にかかわらず透かす（2026-11-25 サニー「ダンジョンが…見づらい」）
        // カメラに近すぎる板は透かす（2026-11-22 作者「カメラに近すぎる家とかは透明にしてほしい」）。カメラ（前の絵の位置）から板のいちばん近い所までの
        // 横の距離が NEAR_FAR マスより近いと薄くなりはじめ、NEAR_NEAR マスでいちばん薄く（NEAR_MIN）
        if (!low && (!interior || b.maze) && b.x1 !== undefined && b.band !== 'backdrop') { /* 迷路の木（1章ブックヌック）は中でも、カメラに近い木を透かす（2026-12-06 サニー「ダンジョン木で見えない」） */
          const dx = Math.max(b.x0 - lastEye[0], 0, lastEye[0] - b.x1), dz = lastEye[2] - lensBack - b.z;
          if (lensBack && dz <= -0.5) alpha = 0; /* スマホで引いた分（calmLens）：もとのカメラより手前の家や木は、もともと写らない物なので出さない */
          if (dz > -0.5) { const dd = Math.hypot(dx * NEAR_SIDE, Math.max(0, dz)); /* 横にずれた板は、画面のはしに写るだけで前をふさがないので、透けにくく（2026-12-11 見回り：草原 30,17 で、左はしの木が主人公にかからないのに透けていた） */ if (dd < NEAR_FAR) alpha = Math.min(alpha, Math.round((NEAR_MIN + (1 - NEAR_MIN) * cl((dd - NEAR_NEAR) / (NEAR_FAR - NEAR_NEAR))) * 20) / 20); }
          if (goods || post) alpha += (Math.max(alpha, GOODS_OP) - alpha) * (goods && b.goods && (b.artH ?? b.h ?? 99) < 3 ? 1 : b.gk); /* 荷車や屋台くらいの物は、重なっていなくても、カメラに近いだけで幽霊のように薄くしない（2026-12-17） */
          else if (hole?.value && alpha < 1) alpha = Math.round(alpha ** 5 * 20) / 20; /* 主人公のまわりに穴をあけたカメラ近くの木は、穴の上の葉だけが残って空に浮いて見えた（2026-12-11 見回り：夜の草原・西 12,17）。穴のある板は、近いほどぐっと薄く */
        }
        if (b.doorExit !== undefined && ((efk === 'nook-in:leave' && (NOOKIN === 'walk' || NOOKIN === 'blur')) || outA)) { alpha = 1; if (hole) hole.value = 0; } // くぐる家は透かさない（カメラが近づいても家の正面と戸口が見えるように）
        if (b.solid && painted.active()) alpha = 1; // 1枚絵の部屋：カメラが遠いので透かさない（家具は絵。上に乗ったねこや湯気だけ薄くなっていた）
        if (b.solid) { // 立体（ブックヌックの箱）：箱ぜんぶを薄くする
          { const c0 = b.alpha ?? 1, dt = Math.min(0.1, now - (b.alphaT ?? now)); b.alphaT = now; if (Math.abs(alpha - c0) > 0.02) alpha = c0 + (alpha - c0) * Math.min(1, dt * 9); } // ぱっと切りかえず、すっと薄くする（2026-12-08）
          if ((b.alpha ?? 1) !== alpha) { b.alpha = b.mesh.userData.fadeA = alpha; b.mesh.traverse((o) => { if (o.material) for (const mt of [].concat(o.material)) { const u = mt.userData; if (u.op0 === undefined) { u.op0 = mt.opacity; u.dw0 = mt.depthWrite; u.at0 = mt.alphaTest; } mt.opacity = u.op0 * alpha; mt.alphaTest = u.at0 * alpha; mt.depthWrite = u.dw0 && alpha >= 1; } }); } /* もとの濃さ・塗り方にもどす（前は、びんや炎まで 1 にしていた） */ // 影の有無は変えない（変えると影の作り直しで止まる）
          continue;
        }
        const m = b.mesh.material; if (m.opacity !== alpha) { const was = m.opacity >= 1; m.opacity = alpha; if (was !== (alpha >= 1)) { m.depthWrite = alpha >= 1; m.alphaTest = alpha >= 1 ? 0.35 : 0.05; m.needsUpdate = true; b.mesh.castShadow = alpha >= 1; } } // 作り直しは「不透明⇔薄い」が変わるときだけ
        if (b.postM) { b.postM.opacity = alpha; if (b.postM.userData.holeOn && hole) b.postM.userData.holeOn.value = hole.value; }
        if (b.door) for (const o of b.door.fades || b.door.pivot.children) { const dm = /** @type {any} */ (o).material; if (!dm) continue; if (dm.userData.holeOn && hole) dm.userData.holeOn.value = hole.value; if (dm.opacity !== alpha) { const was = dm.opacity >= 1; dm.opacity = alpha; if (was !== (alpha >= 1)) { dm.depthWrite = alpha >= 1; dm.alphaTest = alpha >= 1 ? 0.35 : 0.05; dm.needsUpdate = true; o.castShadow = alpha >= 1; } } } // 扉の板も家といっしょに透かす（2026-11-24 手前の家が透けても扉だけ浮いて残っていた）
      }
      // 仲間の並び（2026-11-24 作者「5人一列ってまあ昔のゲームでもあるもんな、もっと何かあるかな」→「２，４」）：
      // 2＝かたまって歩く：一列の足あと（core）をたどりながら、ひとりおきに左右へ半歩ずれ、前の人に少し寄る（横のマスが通れないときは一列のまま）。
      // 4＝止まると集まる：しばらく止まっていると、主人公の左右とすぐ後ろに集まり、少しすると左右の2人は主人公のほうを向く。歩きだすと並びにもどる。
      // 家に入るあいだは一列になって戸口を通る。マップが変わったときは、その場の並びに置く
      const gdt = grp.lastT ? Math.min(0.1, now - grp.lastT) : 0; grp.lastT = now;
      const DV = /** @type {Record<string,number[]>} */ ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] });
      const floorAt = (/** @type {number} */ x, /** @type {number} */ y) => { const r = map.collision?.[y]; const c = r?.[x]; return c !== undefined && map.legend?.[c] === 'floor' && !(view.npcs || []).some((/** @type {any} */ n) => n.x === x && n.y === y); };
      const lampHeat = (/** @type {any} */ a) => {
        const up = heightLerp(map, a.x, a.y) * HU; if (up < 0.3) return 1;
        let e = 0; for (const l of lights) if (/** @type {any} */ (l).hang) { const p = l.L.position, dz = p.z - a.y - 0.62, d = Math.hypot(p.x - a.x - 0.5, p.y - up - 0.9, dz); if (dz > 0 && d < 9) e += l.base * dz / d ** 2.6; }
        return Math.max(0.18, Math.min(1, LAMP_HEAT / Math.max(e, 0.01)));
      };
      const okAt = (/** @type {number} */ bx, /** @type {number} */ by, /** @type {number} */ tx, /** @type {number} */ ty) => { const cx = Math.round(tx), cy = Math.round(ty); return floorAt(cx, cy) && heightOf(map, cx, cy) === heightOf(map, Math.round(bx), Math.round(by)); };
      const still = !efk && view.actors.every((/** @type {any} */ a) => a.motion !== 'walk');
      grp.idleT = still ? grp.idleT + gdt : 0;
      const snapAll = grp.mapId !== map.id; grp.mapId = map.id; // 演出のあいだは一列の位置へなめらかに寄る（飛ばない）。マップが変わったらその場に置く
      const L0 = view.actors[0], fv = DV[L0?.dir] || [0, 1], rv = [-fv[1], fv[0]];
      // 主人公の速さ（1秒に何マス）：仲間がついていく速さの上限に使う。止まっていても、少しは歩ける（集まる・もどる）
      // 1コマごとの速さは、画面のコマと動きの刻みがずれて 0 と 2倍をくりかえすので、ならした速さを使う（2026-11-24：前は2倍の速さで追いついて「ひゅん」と見えた）
      if (gdt > 0 && grp.lx !== undefined && !snapAll) grp.ls = (grp.ls ?? 0) + (Math.hypot(L0.x - grp.lx, L0.y - grp.ly) / gdt - (grp.ls ?? 0)) * (1 - Math.exp(-gdt * 8));
      const leadSpeed = grp.ls ?? 6.5; grp.lx = L0.x; grp.ly = L0.y;
      const GATHER_ON = false;
      const GATHER = [[1.0, -0.2], [-1.0, -0.2], [1.9, -0.6], [-1.9, -0.6]]; // 主人公から見て [右へ, 前へ]。左右に広がる（すぐ後ろに立つと、奥を向いたとき主人公がカメラから隠れた）
      /** @type {Record<string,{x:number,y:number,dir:string,walk:boolean}>} */ const place = {};
      // 位置そのものを遅れて追わせない（2026-11-24 作者「仲間が残像が見える、横に動くと」：位置を後から追いかけていたので、主人公とちがう刻みで動いてドットがにじんだ）。
      // 位置はいつも、core の補間した並び（主人公と同じ速さで動く）から決め、なめらかに変えるのは「横へずれる量・よける量・集まる度合い」の数だけ
      const leaveIn = efk === 'nook-in:leave'; // 家に入るあいだは一列（戸口を通る。横にずれたまま奥へ歩くと、入口でない壁を通りぬけて見えた）
      // 出入りの演出のあいだ（入る・出る・着く）は一列のまま。マップが変わったら、一列（core の並びのまま）から始めて、演出が終わってからなめらかに組へ広がる
      // （2026-11-24 作者「建物に入ったりでたりした直後が仲間が瞬間移動する」：着いた瞬間に組の並びへ飛んでいた）
      const ease = (/** @type {number} */ cur, /** @type {number} */ to, /** @type {number} */ rate) => cur + (to - cur) * (1 - Math.exp(-gdt * rate));
      // マップが変わったら、仲間は「入る前（出る前）の主人公からの位置」をそのまま持ってきて（扉の向きで回す）、そこから歩いて並びなおす
      // （2026-11-24 作者「まだ瞬間移動するよ出入りで」：家の中は狭く、着いたときの立ち位置が入る前の並びとちがう所になって、そこへ飛んでいた）
      if (snapAll) {
        const D4 = ['up', 'right', 'down', 'left'], i0 = D4.indexOf(grp.ldir ?? ''), i1 = D4.indexOf(L0?.dir), turns = i0 >= 0 && i1 >= 0 ? (i1 - i0 + 4) % 4 : 0;
        for (const k of Object.keys(grp.vis)) { const st = grp.vis[k]; Object.assign(st, { lat: 0, dx: 0, dy: 0, g: 0, sp: 0.7, ox: 0, oy: 0, pv: null, snap: true });
          if (st.rx !== undefined && L0 && k !== L0.id && ef?.kind !== 'room') { let rx = st.rx, ry = st.ry; for (let n = 0; n < turns; n++) [rx, ry] = [-ry, rx]; st.px = L0.x + rx; st.py = L0.y + ry; st.snap = false; } }
      }
      grp.ldir = L0?.dir;
      const along0 = (/** @type {number} */ d) => { // 一列の並びの線の上で、主人公から d の所と、そこでの「主人公へ向かう向き」
        let px0 = view.actors[0].x, py0 = view.actors[0].y, ux = fv[0], uy = fv[1];
        for (let j = 1; j < view.actors.length; j++) { const b = view.actors[j], sx = b.x - px0, sy = b.y - py0, sl = Math.hypot(sx, sy); if (sl < 0.01) continue; ux = -sx / sl; uy = -sy / sl; if (d <= sl) return { x: px0 + sx / sl * d, y: py0 + sy / sl * d, ux, uy }; d -= sl; px0 = b.x; py0 = b.y; }
        return { x: px0 - ux * d, y: py0 - uy * d, ux, uy };
      };
      // 主人公が引き返すと、一列の足あと（core）は主人公の前へ折れ返る（仲間が主人公とすれちがう）。そのときは主人公のまうしろを並びの線にする
      // （前は、仲間が一度うしろへ下がってから、主人公を追いこして駆けもどっていた）
      const along = (/** @type {number} */ d) => { const c = along0(d); if (!efk && L0 && (c.x - L0.x) * fv[0] + (c.y - L0.y) * fv[1] > 0.2 * d) return { x: L0.x - fv[0] * d, y: L0.y - fv[1] * d, ux: fv[0], uy: fv[1] }; return c; };
      // 並びの「場所」（主人公のすぐ後ろ＝1番、…）と、そこに立つ人を分ける（2026-11-24 作者「反転も結構急になっている」）：
      // 主人公が引き返して仲間のあいだを通りぬけると、いちばん遠かった人がいちばん近くなる。前は決まった順の場所へ、みんなが主人公を追いこして駆けもどっていた。
      // いまは、近い人から近い場所につく（並び順は少しのあいだ入れかわる）。止まって集まるときに、もとの並び順にもどる
      const ids = view.actors.map((/** @type {any} */ a) => a.id), base = ids.join(',');
      if (grp.base !== base || snapAll) { grp.base = base; grp.who = ids.slice(); grp.slots = {}; }
      if (GATHER_ON && grp.idleT > 1.2 && !efk) grp.who = ids.slice(); // 入れかわった並び順は、集まるとき（いまは使わない）か、マップが変わったときにもどる
      /** @type {Record<number,{tx:number,ty:number,dir:string,moving:boolean}>} */ const slotT = {};
      view.actors.forEach((/** @type {any} */ a, i) => {
        if (i === 0) return;
        const st = grp.slots[i] || (grp.slots[i] = { lat: 0, dx: 0, g: 0, sp: efk ? 0.7 : 0.85 });
        let tx = a.x, ty = a.y, dir = a.dir, moving = false;
        {
          // 2人ずつ組になって、主人公から 0.95・1.9 マスうしろ（一列の線の上）に、左右へ半歩ずつ並ぶ。横が通れないとき・家に入るときは一列（少しつめる）
          st.sp = ease(st.sp ?? 0.85, efk ? 0.7 : 0.85, 6); // 一列のときの間（出入りのあいだはつめる）
          const pair = Math.ceil(i / 2), side = i % 2 ? -1 : 1, c = along(pair * 0.95), px = -c.uy, py = c.ux, s = along(i * st.sp);
          // 左右は、進む向きが逆になっても入れかえない（2026-11-24 作者「いまだに、しゅんかんいどうするよ」：家の中で向きを変えた瞬間、組の2人の左右が1コマで2マス入れかわっていた）
          let sd = side; if (st.pv && (px * sd * st.pv[0] + py * sd * st.pv[1]) < 0) sd = -sd; st.pv = [px * sd, py * sd];
          st.lat = ease(st.lat, !efk && okAt(c.x, c.y, c.x + px * sd, c.y + py * sd) ? 1 : 0, efk ? 10 : 5);
          // 一列の位置からのずれは、急に変わる所（曲がり角・ふり返り）でもなめらかに（まっすぐ歩くあいだはずれが変わらないので、主人公と同じ刻みで動く）
          const ox = (c.x + px * sd * 0.45 - s.x) * st.lat, oy = (c.y + py * sd * 0.45 - s.y) * st.lat;
          if (st.ox === undefined || snapAll) { st.ox = ox; st.oy = oy; } else { st.ox = ease(st.ox, ox, 9); st.oy = ease(st.oy, oy, 9); }
          tx = s.x + st.ox; ty = s.y + st.oy;
          // 主人公の手前（カメラとのあいだ）には立たず、左右へよける（家の中のように近いカメラで主人公がかくれた）
          // カメラが部屋や町のはしで止まると、主人公をななめから見る。かくす・かくさないは、カメラと主人公を結ぶ線（sx）からの近さで決める（2026-12-08 自動改善：銀鹿亭の階段の下で、よけた先がちょうど主人公の前だった）
          const sx = L0 ? L0.x + Math.max(-1, Math.min(1, (camera.position.x - L0.x - 0.5) * (ty - L0.y) / Math.max(1, camera.position.z - L0.y - 0.62))) : 0;
          let want = 0, wantY = 0; const front = L0 && ty > L0.y + 0.3 && ty < L0.y + 3 && Math.abs(tx - sx) < 0.75;
          if (!efk && front) { const sgn = Math.abs(tx - sx) < 0.01 ? side : Math.sign(tx - sx); if (okAt(a.x, a.y, sx + sgn * 0.8, ty)) want = sx + sgn * 0.8 - tx; else if (okAt(a.x, a.y, sx - sgn * 0.8, ty)) want = sx - sgn * 0.8 - tx; }
          // 主人公が手前を向いて話しているあいだは、主人公の後ろに隠れた仲間が、横へ出て姿を見せる（2026-12-09 自動改善：森の小道で、話しているヴォルトがナハトに隠れていた）
          if (!efk && view.message && L0 && ty < L0.y - 0.3 && ty > L0.y - 3 && Math.abs(tx - sx) < 0.9) { const s0 = Math.abs(tx - sx) < 0.01 ? side : Math.sign(tx - sx); for (const s2 of [s0, -s0]) if (okAt(a.x, a.y, sx + s2 * 0.95, ty)) { want = sx + s2 * 0.95 - tx; break; } }
          // 家に入った所など、うしろがすぐ壁で左右へよけられないときは、主人公の横に並んで立つ（2026-12-08 自動改善：着いたあと、仲間が真うしろに立ったままで、主人公が見えなかった）
          if (!want && front && L0.motion !== 'walk' && (!efk || efk === 'nook-in:arrive')) for (const s2 of [side, -side]) if (!okAt(L0.x, L0.y, L0.x + s2, ty) && okAt(L0.x, L0.y, L0.x + s2, L0.y)) { want = L0.x + s2 * 0.9 - tx; wantY = L0.y + 0.05 - ty; break; }
          // 部屋や家から出た所など、仲間がまだ戸口のマスにいて主人公の真うしろにかくれているときは、戸口から出て主人公の横に並ぶ（2026-12-11 自動改善 779-539）。歩きだすと一列にもどる
          if (!want && !efk && L0 && i <= 2 && L0.motion !== 'walk' && ty < L0.y - 0.3 && ty > L0.y - 1.5 && Math.abs(tx - sx) < 0.6) for (const s2 of [side, -side]) if (!okAt(L0.x, L0.y, L0.x + s2, ty) && okAt(L0.x, L0.y, L0.x + s2, L0.y) && !(view.npcs || []).some((/** @type {any} */ n) => Math.abs(n.x - L0.x - s2) < 0.6 && Math.abs(n.y - L0.y) < 0.6)) { want = L0.x + s2 * 0.9 - tx; wantY = L0.y - 0.05 - ty; break; }
          st.dy = ease(st.dy ?? 0, wantY, 6); ty += st.dy; if (Math.abs(st.dy - wantY) > 0.02) moving = true;
          st.dx = ease(st.dx, want, 6); tx += st.dx;
          // 止まると集まる：集まる所へ、度合い g（0→1）でなめらかに寄る
          const g = GATHER[(i - 1) % GATHER.length], gx = L0.x + rv[0] * g[0] + fv[0] * g[1], gy = L0.y + rv[1] * g[0] + fv[1] * g[1];
          // 止まっても集まらない（2026-11-24 作者「ゴレンジャーみたい…別にその場にいていいんじゃないの？」）。集まる仕組みは残して、いまは使わない
          const canG = GATHER_ON && grp.idleT > 1.2 && !efk && okAt(L0.x, L0.y, gx, gy) && okAt(L0.x, L0.y, (L0.x + gx) / 2, (L0.y + gy) / 2);
          const g0 = st.g; st.g = ease(st.g, canG ? 1 : 0, 3.5); if (Math.abs(st.g - g0) > 0.0015) moving = true;
          if (st.g > 0.001) { const k = st.g * st.g * (3 - 2 * st.g); tx += (gx - tx) * k; ty += (gy - ty) * k; }
          if (st.g > 0.98) dir = L0.dir; // 集まったら主人公と同じ向きのまま（2026-11-24 作者「最後まで同じ方向向いてていいよ」：前は少しすると左右の2人が主人公のほうを向いた）
          if (Math.abs(st.dx - want) > 0.02) moving = true;
        }
        slotT[i] = { tx, ty, dir, moving };
      });
      // 近い人から近い場所へ：2人の場所を入れかえると、歩く道のりの合計がはっきり短くなるなら入れかえる（出入りの演出のあいだ・止まって集まるときはしない）
      if (!efk && !snapAll && grp.idleT <= 1.2) {
        const pos = (/** @type {string} */ id) => { const s = grp.vis[id]; return s && s.px !== undefined ? s : null; };
        for (let pass = 0; pass < 3; pass++) for (let j = 1; j < ids.length; j++) for (let k = j + 1; k < ids.length; k++) {
          const A = pos(grp.who[j]), B = pos(grp.who[k]), Tj = slotT[j], Tk = slotT[k]; if (!A || !B || !Tj || !Tk) continue;
          const d = (/** @type {any} */ p, /** @type {any} */ t) => Math.hypot(p.px - t.tx, p.py - t.ty);
          if (d(A, Tj) + d(B, Tk) - (d(A, Tk) + d(B, Tj)) > 0.6) [grp.who[j], grp.who[k]] = [grp.who[k], grp.who[j]];
        }
      }
      view.actors.forEach((/** @type {any} */ a, i) => {
        const st = grp.vis[a.id] || (grp.vis[a.id] = { px: a.x, py: a.y, gdir: a.dir });
        const j = i === 0 ? 0 : Math.max(1, grp.who.indexOf(a.id)), T = slotT[j];
        let tx = T ? T.tx : a.x, ty = T ? T.ty : a.y, dir = T ? T.dir : a.dir, moving = T ? T.moving : false;
        const sg = grp.slots[j]?.g ?? 0;
        // 1コマで動ける距離に上限（走る速さより少し速いまで）。並びの線が折れ返る所（主人公が仲間のほうへ引き返す）でも、飛ばずに歩いて寄る。マップが変わったときはその場に置く
        // 主人公が引き返してきたら、その場で待つ（2026-11-24 作者「向きを反転したとき、急にひゅんてくる、まってればいいのでは」）：
        // いまの位置が、行きたい所より主人公に 0.3 マス以上近ければ動かない。主人公が離れはじめたら、主人公と同じくらいの速さで歩いてついていく
        if (i > 0 && !st.snap) {
          const dc = Math.hypot(st.px - L0.x, st.py - L0.y), dT = Math.hypot(tx - L0.x, ty - L0.y);
          const ahead = (st.px - L0.x) * fv[0] + (st.py - L0.y) * fv[1] > 0.1; // 主人公の前（進む向きの側）にいる＝引き返してきた主人公がまだ通りすぎていない
          const hides = L0.motion !== 'walk' && st.py > L0.y - 0.15 && Math.abs(st.px - L0.x) < 0.6 && Math.abs(tx - L0.x) > 0.6; // 止まっている主人公の真ん前に重なっていて、横によける所がある：待たずによける（2026-12-09 自動改善：町のページをめくって着いたあと、ナハトがヴォルトに隠れたままだった）
          if (!efk && sg < 0.3 && !hides && (dc < dT - 0.3 || (ahead && a.motion === 'walk'))) { tx = st.px; ty = st.py; }
          const dd = Math.hypot(tx - st.px, ty - st.py), lim = gdt * Math.max(3, leadSpeed * 1.15) + 0.005;
          if (dd > lim) { tx = st.px + (tx - st.px) * lim / dd; ty = st.py + (ty - st.py) * lim / dd; moving = true; }
        }
        if (i === 0) { // 奥の人と話すあいだは、半歩よけて相手を見せる（絵だけ。2026-12-09 自動改善：店のカウンターの向こうの人が、主人公の背中に隠れて見えなかった）
          const ev = !efk && !view.battle && a.motion !== 'walk' ? String(view.message?.event || '') : '', sid = ev.startsWith('npc:') ? ev.slice(4) : ev, spk = sid ? (view.npcs || []).find((/** @type {any} */ n) => n.id === sid) : null;
          if (!spk) grp.asideTo = 0; else if (grp.asideEv !== ev) grp.asideTo = talkAside(a, spk, { x: camera.position.x - 0.5, z: camera.position.z - 0.62 }, (x) => okAt(a.x, a.y, x, a.y), view.actors.slice(1).map((/** @type {any} */ o) => { const v = grp.vis[o.id]; return v && v.px !== undefined ? { x: v.px, y: v.py } : o; }));
          grp.asideEv = spk ? ev : '';
          const to = grp.asideTo, cur = snapAll ? 0 : grp.aside ?? 0, sp = gdt * 2.6; grp.aside = Math.abs(to - cur) <= sp ? to : cur + Math.sign(to - cur) * sp;
          if (grp.aside !== to) moving = true; tx += grp.aside;
        }
        st.snap = false;
        const mx = tx - st.px, my = ty - st.py; st.px = tx; st.py = ty; if (L0) { st.rx = tx - L0.x; st.ry = ty - L0.y; }
        if (moving && a.motion !== 'walk' && Math.hypot(mx, my) > 0.0005) { dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up'); st.gdir = dir; } // 集まる・もどるあいだは、歩く向きを向く
        else if (moving && a.motion !== 'walk') dir = st.gdir;
        place[a.id] = { x: tx, y: ty, dir, walk: a.motion === 'walk' || moving };
      });
      critterUp = (z) => Math.max(0.001, efk.startsWith('nook') ? 1 : cl(kOf(z, true)));
      fxGuard.run('Sparkles', () => updateSparkles(view.sparkles || [], now, !intro));
      fxGuard.run('Critters', () => updateCritters(now, !intro, place, view.actors[0]?.id, view.actors[1]?.id));
      fxGuard.run('GoalLamp', () => updateGoalLamp(view.marks || [], now, !intro && !view.effect?.kind)); fxGuard.run('BackMoon', () => updateBackMoon(place, view.actors[0]?.id, !intro && !view.effect?.kind)); fxGuard.run('GateMood', () => updateGateMood(gdt)); fxGuard.run('Mirrors', () => updateMirrors(place, now, !intro)); fxGuard.run('Touched', () => updateTouched(now));
      fxGuard.run('Dust', () => updateDust(place, view.actors[0]?.id, now, !intro)); fxGuard.run('Hoppers', () => updateHoppers(place, view.actors[0]?.id, now, !intro)); fxGuard.run('Steps', () => updateSteps(place, now, !intro)); fxGuard.run('Motes', () => updateMotes(place, now, gdt, !intro)); fxGuard.run('Rockers', () => updateRockers(place, now)); fxGuard.run('Apples', () => updateApples(place, now)); fxGuard.run('Shed', () => updateShed(place, now, !intro)); fxGuard.run('NestBirds', () => updateNestBirds(place, now, !intro)); fxGuard.run('Kick', () => updateKick(place, now, !intro)); fxGuard.run('Shrooms', () => updateShrooms(place, now, gdt, !intro)); fxGuard.run('Deer', () => updateDeer(place, gdt, !intro)); fxGuard.run('Ponds', () => updatePonds(place, now, !intro)); fxGuard.run('Sheep', () => updateSheep(place, now, !intro)); fxGuard.run('Hay', () => updateHay(place, now, gdt, !intro)); fxGuard.run('Swings', () => updateSwings(place, now, gdt)); fxGuard.run('Sketch', () => updateSketch(now, !intro)); fxGuard.run('Hives', () => updateHives(now, !intro)); fxGuard.run('Ruins', () => updateRuins(place, now, !intro)); fxGuard.run('Flock', () => updateFlock(place, now, !intro)); fxGuard.run('Fluff', () => updateFluff(place, now, !intro)); fxGuard.run('Flames', () => updateFlames(place, now, gdt)); fxGuard.run('Hearths', () => updateHearths(place, now)); fxGuard.run('Sitters', () => updateSitters(now)); fxGuard.run('LampSwing', () => updateLampSwing(place, now, gdt)); fxGuard.run('NapCats', () => updateNapCats(place, now, gdt, !intro)); fxGuard.run('Pigeons', () => updatePigeons(place, now, !intro)); fxGuard.run('Cat', () => updateCat(place, now, !intro)); fxGuard.run('Rabbit', () => updateRabbit(place, now, !intro)); fxGuard.run('Owl', () => updateOwl(place, now, !intro)); fxGuard.run('Beasts', () => updateBeasts(place, now, gdt, !intro));
      fxGuard.run('Rays', () => updateRays(now, !intro));
      fxGuard.run('Clouds', () => updateClouds(now, !intro));
      SWAY_T.value = now;
      fxGuard.run('Leaves', () => updateLeaves(now, !intro)); fxGuard.run('Petals', () => updatePetals(now, !intro, fx.festive ?? true));
      fxGuard.run('Stars', () => updateStars(now, !intro)); fxGuard.run('Moon', () => updateMoon(now, !intro)); fxGuard.run('NightClouds', () => updateNightClouds(now, !intro)); fxGuard.run('CloudShades', () => updateCloudShades(now, !intro)); fxGuard.run('Mist', () => updateMist(now, !intro)); fxGuard.run('Beams', () => updateBeams(now, !intro)); fxGuard.run('Shooting', () => updateShooting(now, !intro)); fxGuard.run('Gust', () => updateGust(now, !intro)); fxGuard.run('Birds', () => updateBirds(now, !intro)); fxGuard.run('Swallow', () => updateSwallow(now, !intro)); fxGuard.run('HawkShade', () => updateHawkShade(now, !intro)); fxGuard.run('PineCone', () => updatePineCone(now, !intro)); fxGuard.run('NightFox', () => updateNightFox(now, !intro)); fxGuard.run('IvyLeaf', () => updateIvyLeaf(now, !intro)); fxGuard.run('Mole', () => updateMole(now, !intro)); fxGuard.run('Shaving', () => updateShaving(now, !intro)); fxGuard.run('DustBunny', () => updateDustBunny(now, !intro)); fxGuard.run('Soap', () => updateSoap(now, !intro)); fxGuard.run('Whirl', () => updateWhirl(now, !intro)); fxGuard.run('Dance', () => updateDance(now, !intro)); fxGuard.run('LampPuddle', () => updateLampPuddle(now, !intro)); fxGuard.run('Spores', () => updateSpores(now, !intro)); fxGuard.run('Dice', () => updateDice(now, !intro)); fxGuard.run('TowerFlock', () => updateTowerFlock(now, !intro)); fxGuard.run('Hog', () => updateHog(now, !intro)); fxGuard.run('Sparrows', () => updateSparrows(now, gdt, !intro)); fxGuard.run('MoonFlowers', () => updateMoonFlowers(gdt, !intro)); fxGuard.run('StallApples', () => updateStallApples(now, !intro)); fxGuard.run('Ants', () => updateAnts(now, !intro)); fxGuard.run('FarLamp', () => updateFarLamp(now, !intro)); fxGuard.run('Ducks', () => updateDucks(now, !intro)); fxGuard.run('BirdShade', () => updateBirdShade(now, !intro)); fxGuard.run('Cone', () => updateCone(now, !intro)); fxGuard.run('Spider', () => updateSpider(now, !intro)); fxGuard.run('TubFoam', () => updateTubFoam(now, !intro)); fxGuard.run('Dapple', () => updateDapple(now)); fxGuard.run('GrassSheen', () => updateGrassSheen()); fxGuard.run('FenceCat', () => updateFenceCat(now, !intro)); fxGuard.run('InnCat', () => updateInnCat(now, !intro)); fxGuard.run('ShopMouse', () => updateShopMouse(now, !intro)); fxGuard.run('RunMouse', () => updateRunMouse(now, !intro)); fxGuard.run('DraftRibbon', () => updateDraftRibbon(now, !intro)); fxGuard.run('Grindstone', () => updateGrindstone(now, !intro)); fxGuard.run('SawWobble', () => updateSawWobble(now, !intro)); fxGuard.run('FallFruit', () => updateFallFruit(now, !intro)); fxGuard.run('PlazaBall', () => updatePlazaBall(now, !intro)); fxGuard.run('SunCat', () => addSunCat()); fxGuard.run('StreetCat', () => updateStreetCat(now, !intro)); fxGuard.run('Shafts', () => updateShafts(now, !intro)); fxGuard.run('DoorSpill', () => updateDoorSpill(now, !intro)); fxGuard.run('DoorLeak', () => updateDoorLeak(now, !intro)); fxGuard.run('Lark', () => updateLark(now, !intro)); fxGuard.run('Bats', () => updateBats(now, !intro)); fxGuard.run('WoodEyes', () => updateWoodEyes(now, !intro)); fxGuard.run('WatchLamp', () => updateWatchLamp(now, !intro)); fxGuard.run('Glints', () => updateGlints(now, !intro)); fxGuard.run('Smoke', () => updateSmoke(now, !intro));
      fxGuard.run('Emotes', () => updateEmotes(view.emotes || [], !intro));
      fxGuard.run('Marks', () => updateMarks(view.marks || [], now, !intro && !(view.effect?.kind || '').startsWith('nook'), view.actors || [], !!view.message)); // イベントのしるし（本がひらく前と、建物に出入りするあいだは出さない） // 本がひらく前（タイトルの机）は出さない（2026-11-25 サニー：机の上にきらきらが見えていた）
      fadeAir(now, !!intro, interior ? 1 : cl(kOf(H / 2, false)));
      // キャラ（左右反転しない。いまは1方向の絵のまま）
      const seen = new Set();
      // 仲間のよそ見（2026-12-07 自動改善）：しばらく立ち止まっていると、仲間（主人公はのぞく）が 3 秒ほどごとに、そばの町の人・主人公・もとの向きを、ばらばらに見たり、左右を見回したりする（RPG の待機中の、ちょっとした動き）。
      // 絵の向きだけ。話の文が出ている間・戦い・演出の人がいる間はしない
      const glanceOk = grp.idleT > PARTY_GLANCE && !efk && !view.message && !view.battle && !(view.npcs || []).some((/** @type {any} */ n) => String(n.id).startsWith('cast:'));
      const dirTo = (/** @type {number} */ dx, /** @type {number} */ dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      // 仲間が、そばの調べられる物を見る。長く止まっていると、すぐ後ろの仲間が行き先のほうを向く（2026-12-31 改善案A5・A6）
      const lead0 = view.actors[0], curio = grp.idleT > CURIO_AFTER && !efk && !view.message && !view.battle && lead0 ? nearestSpot(view.curios || [], lead0) : null, goal = pointsGoal(grp.idleT) ? (view.marks || []).find((/** @type {any} */ m) => m.main) : null;
      let curioBy = -1; if (curio) { let bd = 9; view.actors.forEach((/** @type {any} */ a, /** @type {number} */ i) => { const p = place[a.id]; if (i && p) { const d = Math.hypot(p.x - curio.x, p.y - curio.y); if (d < bd) { bd = d; curioBy = i; } } }); }
      const noticed = (/** @type {number} */ i, /** @type {any} */ pl) => { const t = i === curioBy ? curio : i === 1 && glanceOk ? goal : null; return t && !pl.walk && Math.hypot(t.x - pl.x, t.y - pl.y) > 0.5 ? dirTo(t.x - pl.x, t.y - pl.y) : ''; };
      const glance = (/** @type {number} */ i, /** @type {{x:number,y:number,dir:string}} */ pl) => {
        const L = place[view.actors[0].id], slot = Math.floor((grp.idleT - PARTY_GLANCE) / 3.2 + i * 0.45), h = Math.abs(Math.sin(slot * 12.9898 + i * 7.233) * 43758.5453) % 1;
        if (/** @type {any} */ (critters)?.sk > 0.98 && L && Math.hypot(L.x - pl.x, L.y - pl.y) > 0.5) return Math.abs(L.x - pl.x) > 0.3 ? (L.x > pl.x ? 'right' : 'left') : dirTo(L.x - pl.x, L.y - pl.y); /* 横にずれていれば横を向く（ななめうしろで「上」を向いても、見ているとわからない）。ちょうちょ・ほたるが主人公の頭にとまっているあいだは、仲間はそれを見ている（2026-12-11 自動改善） */
        let nb = null, nd = 3.5; for (const n of view.npcs || []) { const d = Math.hypot(n.x - pl.x, n.y - pl.y); if (d < nd && d > 0.5) { nd = d; nb = n; } }
        if (h < 0.35 && nb) return dirTo(nb.x - pl.x, nb.y - pl.y); // そばの町の人
        if (h < 0.55 && L && Math.hypot(L.x - pl.x, L.y - pl.y) > 0.5) return dirTo(L.x - pl.x, L.y - pl.y); // 主人公
        if (h < 0.85) return (h * 97) % 1 < 0.5 ? 'left' : 'right'; // まわりを見回す
        return pl.dir;
      };
      for (const [ai, a0] of view.actors.entries()) {
        const pl0 = place[a0.id], ru = pl0 && !efk && !view.message && !view.battle ? replyAt(ai, pl0, now) : undefined, pl = ru !== undefined ? { ...pl0, dir: dirTo(bowed.x - pl0.x, bowed.y - pl0.y) } : pl0 && ai > 0 && noticed(ai, pl0) ? { ...pl0, dir: noticed(ai, pl0) } : pl0 && ai > 0 && glanceOk && !pl0.walk ? { ...pl0, dir: glance(ai, pl0) } : pl0, a = pl ? { ...a0, x: pl.x, y: pl.y, dir: pl.dir, motion: pl.walk ? 'walk' : 'idle', animMs: pl.walk && a0.motion !== 'walk' ? now * 1000 : a0.animMs } : { ...a0 }; if (roomGo) { a.dir = roomDir; a.motion = 'walk'; a.animMs = now * 1000; }
        seen.add(a.id);
        if (!actors[a.id]) { const am = actorMesh(a.id); if (!am) continue; am.hinge.traverse((/** @type {any} */ o) => o.layers.set(1)); actors[a.id] = am; }
        const am = actors[a.id], k = efk.startsWith('nook') ? 1 : kOf(a.y + 0.5, true);
        // 2階の回廊では、吊りランプがすぐ前にあって人が白く飛び、ナハトの黒髪まで茶色に見えた。近いランプの光が強すぎる分だけ、人の受ける光をおさえる（2026-12-08 自動改善）
        const hot = lampHeat(a);
        warmActor(am); { const r = carry?.ratio, t = tintK, ck = interior ? 1 : cloudLightAt(am.hinge.position.x, am.hinge.position.z), hc = hot * ck; /* ck：雲の影の下では人も少しかげる（779-431。前のコマの足もとで見る） */ for (const mt of [am.mesh.material, am.face?.mesh.material]) { if (!mt) continue; if (t > 0 && r) { mt.color.setRGB(1 + (r[0] - 1) * t, 1 + (r[1] - 1) * t, 1 + (r[2] - 1) * t); mt.emissive.setHex(0xfff4e6).multiply(mt.color); } else if (mt.color.r !== hc || mt.color.g !== hc || mt.color.b !== hc) { mt.color.setRGB(hc, hc, hc); mt.emissive.setHex(0xfff4e6).multiplyScalar(ck); } } } // 建物の出入りのあいだ（読みこみ中も）キャラは立ったまま（2026-11-23 作者「キャラはロード中も存在」）
        am.hinge.rotation.x = -Math.PI / 2 * (1 - k);
        // 入るとき：キャラは入口の奥へ歩いて、入口の板の向こうに消える（カメラがキャラの絵に寄りすぎない）
        const inward = efk === 'nook-in:leave' && NOOKIN === 'blur' ? WALK_IN * cl((ep - 0.15) / 0.65) /* 主人公たちも戸口の奥へ歩く（作者「主人公も奥へ進む」）。2マス奥＝中に着いたときの立ち位置と同じ */ : efk === 'nook-in:leave' ? (NOOKIN === 'walk' && !(ef?.at && ef.at.x === 0 && ef.at.y > 0) ? ep * 3.2 : ez(ep / 0.45) * 1.8) : 0, sideDoor = ef?.at && ef.at.x === 0 && ef.at.y > 0; // 左の壁の扉では左へ歩いて消える
        am.hinge.position.set(snapDot(a.x + 0.5) - (sideDoor ? inward : 0), 0.02 + heightLerp(map, a.x, a.y) * HU, snapDot(a.y + 0.62) - (sideDoor ? 0 : inward) + outward + emDir.z * emerge); am.hinge.position.x += emDir.x * emerge; if (roomV) { am.hinge.position.x += roomV[0] * roomGo; am.hinge.position.z += roomV[1] * roomGo; } if (a0.bx || a0.by) { am.hinge.position.x += a0.bx || 0; am.hinge.position.z += a0.by || 0; } /* こつん（2026-12-07）：通れない所へ歩こうとしたとき、絵だけ少し出てもどる（カメラは動かさない） */
        if (a0 !== view.actors[0] && NOOKIN === 'blur' && (efk === 'nook-in:leave' || efk === 'nook-in:arrive')) { // 仲間は主人公の後ろから半歩よける（カメラが真後ろから主人公を見られるように）
          const st = efk === 'nook-in:leave' ? ASIDE * ez(cl(ep / 0.3)) : Math.max(0, ASIDE * (1 - ez(cl((ep - 0.25) / 0.45))) - Math.max(0, L0.x - a.x)); // 着いたあと：もう横に並んでいる分は、足さない
          if (efk === 'nook-in:leave' && sideDoor) am.hinge.position.z -= st; else am.hinge.position.x -= st; // 奥へ進む向きの左へ（左の壁の扉では、奥＝左なので手前の反対へ）
        }
        { // 戸口に近づいたら、戸口の幅の中へ寄せる（2026-11-24 作者「建物の入り口じゃないとこ通ってるように見える」）
          // 寄せる量は1コマで動ける分だけ（2026-11-24 作者の録画：集まって立っている所から扉へ入ると、戸口のすぐ横にいた仲間が1コマで真ん中へ飛んでいた）
          let want = 0;
          if (efk === 'nook-in:leave' && ef?.at && !sideDoor && a0 !== view.actors[0]) {
            const dz = am.hinge.position.z - (ef.at.y + 0.62);
            if (dz < 2) { const cx = ef.at.x + 0.5, lim = 0.2 + Math.max(0, dz) * 0.6, hx = am.hinge.position.x, w = cl((2 - dz) / 1.2); want = (Math.max(cx - lim, Math.min(cx + lim, hx)) - hx) * w; }
          }
          const cur = am.doorX ?? 0, step = gdt * 4 + 0.002, nx = efk === 'nook-in:leave' ? cur + Math.max(-step, Math.min(step, want - cur)) : 0;
          am.doorX = nx; am.hinge.position.x += nx;
        }
        if (emerge < 0 && outDoor && !interior && holeRecess?.sill) am.hinge.position.y += holeRecess.sill * cl((outDoor.y + 0.3 - am.hinge.position.z) / 0.5); // 戸口の中（敷居の高さ）から通りへ下りる
        flatLay(am.hinge, k, a.y + 0.5, CHIBI_H, true, a.x);
        am.hinge.scale.y = breathe(am, a.motion !== 'walk' && !efk, now, a.id);
        am.hinge.rotation.z = 0; if (ru !== undefined && ru > 0 && ru < NOD_SEC) bow(am, a.dir, 0.75 * Math.sin(Math.PI * ru / NOD_SEC) ** 1.5); /* 町の人のおじぎに、小さく返す */ if (a.motion !== 'walk' && !efk) { gesture(am, a.id, a.dir, now); am.hinge.position.y += gaspUp(a.id, now); if (glanceOk) fidgetNow(am, a.id, a.dir, grp.idleT); }
        if (inward > 0 && NOOKIN === 'blur' && ef?.at && holeRecess?.sill) am.hinge.position.y += holeRecess.sill * cl((ef.at.y + 0.3 - am.hinge.position.z) / 0.5); // 戸口をくぐったら敷居の高さへ // ドット1つ分の刻みにそろえる。高さのあるマス（階段・2階の通路）では持ち上げる
        if (am.sheet) { // 4方向のシート：向きの行・歩きのコマを選ぶ（左右は別の行。反転しない）
          const walkIn = (inward > 0 && inward < WALK_IN && NOOKIN === 'blur') || (outward > 0 && outward < WALK_OUT) || emerge < 0, fdir = inward > 0 ? (sideDoor ? 'left' : 'up') : outward > 0 ? 'down' : emerge < 0 ? (emDir.x > 0 ? 'right' : emDir.x < 0 ? 'left' : emDir.z < 0 ? 'up' : 'down') : a.dir /* 出入りで歩くあいだは、みんな歩く向きを向く */, s = a.motion === 'walk' || walkIn ? am.sheet.walk : am.sheet.idle, f = sheetFrame(s.e, fdir, walkIn ? now * 1000 : a.animMs), img = s.t.image;
          const m = am.mesh.material; if (m.map !== s.t) { m.map = s.t; m.emissiveMap = s.t; am.mesh.customDepthMaterial.map = s.t; m.needsUpdate = true; }
          s.t.repeat.set(f.sw / img.width, f.sh / img.height); s.t.offset.set(f.sx / img.width, 1 - (f.sy + f.sh) / img.height);
          if (am.face) { // 顔の層：このコマの顔の位置（コマごとに頭が少し動く）に、向き・表情のマスを置く
            const F = am.face, e = F.e, list = e.anchors[a.motion === 'walk' || walkIn ? 'walk' : 'idle'][fdir], an = list && list[Math.round(f.sx / f.sw)], row = e.dirs.indexOf(fdir);
            const expr = a.expression ?? window.SR_FACE?.[a.id] ?? 'normal', col = Math.max(0, e.expressions.indexOf(expr));
            F.mesh.visible = !!an && row >= 0;
            if (F.mesh.visible) {
              const [cw, ch] = e.cell, fi = F.t.image;
              F.mesh.position.set(((an[0] + cw / 2) / F.fw - 0.5) * F.w, am.mesh.position.y + (0.5 - (an[1] + ch / 2) / F.fh) * F.h, 0.004);
              F.t.repeat.set(cw / fi.width, ch / fi.height); F.t.offset.set(col * cw / fi.width, 1 - (row + 1) * ch / fi.height);
            }
          }
        } else am.tex.offset.x = (Math.floor(now * FLUTTER_FPS + am.off) % FLUTTER_FRAMES) / FLUTTER_FRAMES;
      }
      // 町の人（2026-11-24 作者「イベントや会話、適当に沢山作っといて」）：仲間と同じ形で描く。立ったまま、向きだけ変わる（話すとこちらを向く）
      const leadP = view.actors[0] ? place[view.actors[0].id] : null; if (leadP) { leadAt.x = leadP.x + 0.5; leadAt.z = leadP.y + 0.5; }
      for (const n of view.npcs || []) {
        const key = 'npc:' + n.id; seen.add(key);
        if (actors[key]?.waitOwn && ownReady(actors[key].waitOwn)) { root.remove(actors[key].hinge); delete actors[key]; } // 固有の絵が読めたので作り直す
        if (!actors[key]) {
          let am = n.img ? null : actorMesh(n.sprite);
          if (n.img) { // 演出の敵など（戦闘の敵のドット絵を1枚、立てた板で。2026-11-25 会話の演出）
            const hgt = n.h || 2.2, t = new THREE.TextureLoader().load(n.img, (tt) => { mesh.scale.set(tt.image.width / tt.image.height, 1, 1); }); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter;
            const mesh = boardMesh(t, hgt, hgt), hinge = new THREE.Group(); hinge.add(mesh); root.add(hinge); am = { hinge, mesh };
          } else if (!am) { // 絵（ドット絵）がまだ無い町の人は、コードで描いた仮の人影（モブのドット絵待ち）
            const hgt = CHIBI_H, mesh = boardMesh(texOf(mobCanvas(n.tone || '#6a5a4a', false)), hgt / 2, hgt), hinge = new THREE.Group(); hinge.add(mesh); root.add(hinge); am = { hinge, mesh };
          }
          am.hinge.traverse((/** @type {any} */ o) => o.layers.set(1)); actors[key] = am;
        }
        const am = actors[key], k = efk.startsWith('nook') ? 1 : kOf(n.y + 0.5, true);
        am.hinge.visible = true; am.hinge.rotation.x = -Math.PI / 2 * (1 - k);
        am.hinge.position.set(snapDot(n.x + 0.5), 0.02 + heightLerp(map, n.x, n.y) * HU, snapDot(n.y + 0.62));
        flatLay(am.hinge, k, n.y + 0.5, CHIBI_H, true, n.x); warmActor(am);
        am.hinge.scale.y = breathe(am, !n.moving && !n.img, now, n.id);
        if (efk.startsWith('nook')) am.hinge.visible = false; // 建物に出入りするあいだ（ぼける・中に着く）は、町の人を消す。flatLay のあとで（前は flatLay が見えるに戻していた。2026-11-25 サニー「はいるとき町の人たちが見えちゃう」）
        if (am.sheet) {
          // 町の人がふり向く（2026-12-07 自動改善）：主人公がそばへ来ると、少しおくれて主人公のほうを向き、はなれると少しして元の向きにもどる（RPG の町でよくある、人がこちらに気づく動き）。絵の向きだけで、ゲームの向きは変えない。演出の人（cast:）は、決めた向きのまま
          const ld = leadP && !n.moving && !String(n.id).startsWith('cast:') ? Math.hypot(leadP.x - n.x, leadP.y - n.y) : 99;
          if (ld < NPC_LOOK) { if (am.lookAt === undefined) am.lookAt = now + NPC_LOOK_IN; am.lookEnd = now + NPC_LOOK_OUT; } else if (am.lookAt !== undefined && now > (am.lookEnd ?? 0)) am.lookAt = undefined;
          const dir = n.glance && !n.moving ? glanceDir(now) : am.lookAt !== undefined && now >= am.lookAt && leadP ? (Math.abs(leadP.x - n.x) > Math.abs(leadP.y - n.y) ? (leadP.x > n.x ? 'right' : 'left') : (leadP.y > n.y ? 'down' : 'up')) : n.dir;
          if (n.carry === 'bucket') carryBucket(am, n, dir, now);
          greet(am, n, dir, now, k >= 1 && !efk && !view.message && !view.battle && (fx.festive ?? true) && !quietMotion()); if (view.message && !n.moving) { gesture(am, n.id, dir, now); am.hinge.position.y += gaspUp(n.id, now); }
          { // 話しはじめに、相手へ半歩近づく（絵だけ。2026-12-31 改善案A2）。すぐ前で話す人だけ。カウンターごし・歩いている人・演出の人は動かない
            const ev = String(view.message?.event || ''), on = !n.moving && !n.img && leadP && (ev === n.id || ev === 'npc:' + n.id) && Math.hypot(leadP.x - n.x, leadP.y - n.y) < 1.3 && !quietMotion();
            am.step = glide(am.step ?? 0, on ? 0.17 : 0, gdt, 6); if (am.step && leadP) { const L = Math.hypot(leadP.x - n.x, leadP.y - n.y) || 1; am.hinge.position.x += (leadP.x - n.x) / L * am.step; am.hinge.position.z += (leadP.y - n.y) / L * am.step; }
          }
          const s = n.moving && am.sheet.walk ? am.sheet.walk : am.sheet.idle, f = sheetFrame(s.e, dir, now * 1000), img = s.t.image, m = am.mesh.material; // 演出で歩いている人は歩く絵
          if (m.map !== s.t) { m.map = s.t; m.emissiveMap = s.t; am.mesh.customDepthMaterial.map = s.t; m.needsUpdate = true; }
          if (am.npcMap !== s.t || am.npcDir !== dir || am.npcCol !== f.sx) { am.npcMap = s.t; /* 立つ絵と歩く絵が替わった時も切り分ける（2026-12-11：向きと列が同じだと、動きの一覧が丸ごと一瞬映った） */ am.npcDir = dir; am.npcCol = f.sx; s.t.repeat.set(f.sw / img.width, f.sh / img.height); s.t.offset.set(f.sx / img.width, 1 - (f.sy + f.sh) / img.height); }
          if (am.face) {
            const F = am.face, e = F.e, list = e.anchors.idle[dir], an = list && list[Math.round(f.sx / f.sw)], row = e.dirs.indexOf(dir), col = Math.max(0, e.expressions.indexOf('normal'));
            F.mesh.visible = !!an && row >= 0;
            if (F.mesh.visible) { const [cw, ch] = e.cell, fi = F.t.image; F.mesh.position.set(((an[0] + cw / 2) / F.fw - 0.5) * F.w, am.mesh.position.y + (0.5 - (an[1] + ch / 2) / F.fh) * F.h, 0.004); F.t.repeat.set(cw / fi.width, ch / fi.height); F.t.offset.set(col * cw / fi.width, 1 - (row + 1) * ch / fi.height); }
          }
        }
      }
      { // カメラと主人公のあいだに立つ町の人は透かす（頭が画面の手前いっぱいに映って、前が見えなかった。2026-12-05 自動改善）
        const L = view.actors[0] && actors[view.actors[0].id]?.hinge.position;
        if (L) {
          const cx = camera.position.x, cz = camera.position.z, vx = L.x - cx, vz = L.z - cz, vl = Math.hypot(vx, vz) || 1;
          const talkEv = String(view.message?.event || ''), talkId = talkEv.startsWith('npc:') ? talkEv.slice(4) : talkEv; // 話している相手（779-628：主人公のすぐ手前の人に話しかけると、その人が透けて、吹き出しが主人公から出ているように見えた）
          for (const n of view.npcs || []) {
            const am = actors['npc:' + n.id]; if (!am || !am.hinge.visible) continue;
            const px = am.hinge.position.x - cx, pz = am.hinge.position.z - cz, want = (talkId && n.id === talkId) || painted.active() ? 1 : npcFadeWant(px, pz, vx, vz, vl); /* 話しているあいだは、相手を透かさない */ // カメラのすぐ前の人は消す（2026-12-07：大きな顔がうっすら画面をおおっていた）
            am.fadeK = (am.fadeK ?? 1) + (want - (am.fadeK ?? 1)) * 0.2;
            for (const mt of [am.mesh.material, am.face?.mesh.material]) if (mt) { mt.opacity = am.fadeK; if (mt.at0 === undefined) mt.at0 = mt.alphaTest; const at = am.fadeK < 0.95 ? 0.02 : mt.at0; if (mt.alphaTest !== at) { mt.alphaTest = at; mt.needsUpdate = true; } } // 透かす間は切り抜きのしきい値も下げる（下げないと opacity が alphaTest より下で丸ごと消える）
            am.mesh.castShadow = am.fadeK > 0.8; // 透けているあいだは影も落とさない（地面に濃い影だけ残って、前をふさいでいた）
          }
          for (const h of npcHinges) if (h.visible) { // 宿や家の客（2026-12-07：手前の席の客の頭が画面いっぱいに映って、主人公が見えなかった）
            const u = h.userData, px = h.position.x - cx, pz = h.position.z - cz, want = painted.active() ? 1 : npcFadeWant(px, pz, vx, vz, vl); u.fadeK ??= 1;
            if (Math.abs(want - u.fadeK) < 0.005) continue; u.fadeK += (want - u.fadeK) * 0.2;
            h.traverse((/** @type {any} */ o) => { const mt = o.material; if (!mt) return; mt.opacity = u.fadeK; mt.at0 ??= mt.alphaTest; const at = u.fadeK < 0.95 ? 0.02 : mt.at0; if (mt.alphaTest !== at) { mt.alphaTest = at; mt.needsUpdate = true; } o.castShadow = u.fadeK > 0.8; });
          }
        }
      }
      for (const id of Object.keys(actors)) if (!seen.has(id)) actors[id].hinge.visible = false;
      // 入れる家の扉（2026-11-23 作者「ドアを切り取って開くようにできるかい？」）：入るときは寄りながら開き、出てきたときは開いたまま着いて、閉まる
      for (const b of boards) {
        if (!b.door) continue;
        let open = 0;
        if (efk === 'nook-in:leave' && ef.exit === b.door.exit) open = ez(cl((ep - 0.05) / 0.4));
        if (efk === 'nook-out:arrive') { const ex = (map.exits || []).find((/** @type {any} */ e) => e.id === b.door.exit); if (ex && Math.abs(lead.x - ex.x) + Math.abs(lead.y - ex.y) <= 2) open = outA ? 1 - ez(cl((ep - 0.6) / 0.35)) : 1 - ez(cl((ep - 0.3) / 0.45)); }
        for (const pv of b.door.pivots || [b.door]) { pv.pivot.rotation.y = pv.sign * open * Math.PI * 0.55; if (b.door.dark) pv.pivot.visible = open > 0; } // 閉まっているあいだは、家の絵の扉が見える
        if (b.door.dark) b.door.dark.visible = open > 0;
        if (b.door.shade) b.door.shade.material.opacity = fadeOf(b.mesh.material, b.door.shade) ** 2 * (SHOT ? 1 : cl(kOf(b.z, false)) ** 2); // 家が寝ているあいだは、影もない
      }
      for (const dr of innerDoors) { // 中の扉：入るときに開き、部屋から出てきたら開いたまま着いて閉まる
        let open = 0;
        if (ef && ef.phase === 'leave' && ef.exit === dr.exit) open = ez(cl((ep - 0.05) / 0.4));
        if (ef && ef.phase === 'arrive' && Math.abs(lead.x - dr.x) + Math.abs(lead.y - dr.y) <= 1) open = 1 - ez(cl((ep - 0.3) / 0.45));
        dr.pivot.rotation.y = dr.sign * open * Math.PI * 0.55; // 約100度、手前（外）へ開く（家の中へ開くと、暗い戸口の板に隠れて見えない）
      }
      // 灯り：ブックヌックに入るときは、手前から奥へ順にともる（ちらつきながら）
      for (const l of lights) {
        let on = 1;
        if (efk === 'nook-in:arrive' && NOOKIN !== 'walk' && NOOKIN !== 'blur') { const t0 = 0.1 + 0.5 * (1 - cl((l.z ?? 0) / H)); on = cl((ep - t0) / 0.14); if (on > 0 && on < 1) on *= 0.6 + 0.4 * Math.abs(Math.sin(now * 40 + l.ph)); }
        const flick = l.fire ? 0.82 + 0.18 * Math.sin(now * 11.3 + l.ph) * Math.sin(now * 6.7) + 0.08 * Math.sin(now * 23) : 1 + Math.sin(now * 7 + l.ph) * 0.04; // 火はよくゆらめく
        if (l.hinge && (!l.hinge.visible || 1 + l.hinge.rotation.x / (Math.PI / 2) < 0.6)) on = 0; // 板が倒れている間は消す（灯りの数は変えない）。倒れた板はページに残して見せるので、向きで決める（2026-11-23 作者「一番最初の本のところ、明かりが見えてしまっている」）
        if (l.street) { // 街灯：板が立ちきってから、順番が来たら灯る。ぽっと明るくなって一度ちらつき、落ちつく。倒れたら消えて、次に立ったらまた灯る
          const lp = l.street;
          if (!l.hinge.visible || 1 + l.hinge.rotation.x / (Math.PI / 2) < 0.98) lp.litAt = null; // 板が立ちきっていない
          else if (lp.litAt === null) lp.litAt = now + lp.delay;
          const t = lp.litAt === null ? -1 : now - lp.litAt;
          const ig = t < 0 ? 0 : t < 0.07 ? 0.7 : t < 0.14 ? 0.15 : t < 0.5 ? 0.15 + 0.85 * ez((t - 0.14) / 0.36) : 1;
          const g = interior ? 0 : gustAt(lp.wx ??= l.hinge.getWorldPosition(gustW).x), gf = gustFlame(g, now, l.ph);
          on *= ig * gf;
          const dayOut = DAY && !interior ? 1 - ez(cl((t - 2.4) / 1.6)) : 1; on *= dayOut; // 昼：本が開くときは順に灯り、少しして消える（2026-12-11 779-550。前は昼もずっと灯り、光源の近い数本だけ頭がオレンジに見えた）
          const day = DAY && !interior ? 0.25 * dayOut : 1;
          const fd = fadeOf(lp.fadeM, lp.glow) ** 2; // 街灯がどれだけ透けているか（光は目立つので、板より早く薄く）
          lp.glow.material.opacity = 0.85 * ig * gf * day * fd; // 透けた街灯は、灯りもいっしょに薄く（灯りだけ宙に浮いて見えた。2026-12-07）
          if (!DAY) lp.fadeM.color.copy(lp.col).multiplyScalar(fd); // 街灯の頭は自分の灯りで白く飛ぶので、透けても光って残っていた。色もいっしょに落とす
          const rs = 1.2 + 2.6 * ez(cl(t / 0.9)); lp.ring.scale.set(rs, rs, 1); lp.ring.material.opacity = 0.32 * ig * gf * day;
          for (const m of lp.moths) { // 蛾：灯りのまわりを、ゆれながら輪をかいて飛ぶ。羽ばたき（横の幅を速く変える）
            const a = now * m.sp2 + m.ph, gp = lp.glow.position;
            m.sp.position.set(gp.x + Math.cos(a) * m.r + Math.sin(a * 3.3) * 0.06 + 0.5 * g, gp.y + Math.sin(a * 1.7) * 0.18 + Math.sin(a * 5.1) * 0.04, gp.z + Math.sin(a) * m.r * 0.6);
            m.sp.scale.x = 0.22 * (0.35 + 0.65 * Math.abs(Math.sin(now * 24 + m.ph))); m.sp.material.opacity = 0.9 * cl((t - 0.6) / 0.8) * fd;
          }
        }
        l.L.intensity = l.base * on * flick * (l.fl?.v ?? 1) * (DAY && !interior ? 0.12 : 1); // 昼は灯りをほのかに
        if (l.glow) l.glow.material.opacity = 0.9 * on * (l.fl ? l.fl.v * 0.8 : 1) * (1 + Math.sin(now * 7 + l.ph) * 0.05);
      }
      fxGuard.run('LampPool', () => updateLampPool(now));
      for (const f of fires) {
        f.tex.offset.x = (Math.floor(now * 9) % f.frames) / f.frames;
        for (const e of f.embers) { const t = (now * 0.45 + e.ph) % 1; e.s.position.set(e.dx + Math.sin(now * 3 + e.ph * 9) * 0.08, f.y0 + (f.y1 - f.y0) * t, 0.08); e.s.material.opacity = (1 - t) * 0.9; }
      }
      // カメラ：主人公を追う（作者の決定：見下ろし10度・画角60度。?cam=1 の値があればそちらを使う）
      const cfg = map.stage.camera || {}, ov = window.SR_CAM || {};
      const pitch = (ov.pitchDeg ?? cfg.pitchDeg ?? 10) * Math.PI / 180, fov0 = ov.fovDeg ?? cfg.fovDeg ?? 60, calmK = /^nook-(in|out):leave$/.test(efk) ? 1 - ez(cl(ep / 0.45)) : /^nook-(in|out):arrive$/.test(efk) ? ez(cl((ep - 0.5) / 0.5)) : 1 /* 扉の出入りの間は、PCと同じカメラへなめらかに寄せる（スマホだけ人が一度ふくらんで見えた。2026-12-08） */, calm = ov.fovDeg ? 1 : 1 - (1 - calmLens(fov0)) * calmK, fov = 2 * Math.atan(Math.tan(fov0 * Math.PI / 360) * calm) * 180 / Math.PI, dist = (ov.distance ?? cfg.distance ?? 9) / calm * (camera.aspect < 1 ? 1.35 : 1); lensBack = dist * (1 - calm); // スマホ縦は少し引く（試作も縦では画角を広げている）
      const tx = Math.max(Math.min(W / 2, 4), Math.min(W - Math.min(W / 2, 4), lead.x + 0.5)), tz = lead.y + 0.5;
      // カメラは主人公にぴったりついていく（遅れて追うと、歩くあいだキャラが画面の上で少しずつずれ、ドットがにじんで見えた。2026-11-22 作者「横に動くときブラーがかかるみたい」）
      // 位置はドット1つ分の刻みにそろえる（キャラとカメラのずれが、いつもドットのちょうど何個分かになる）
      // 歩く向きの少し先を見せる・ひらけた所では少し引く（2026-12-31 改善案A8・A9）。ゆっくり動かし、ずらす量もドットの刻みにそろえる（ドットをにじませない）。建物の中・出入り・話の間はもとの位置へ
      { const free = !interior && !efk && !view.message && !view.battle && !intro && !quietMotion() && !ov.distance, ah = free && lead.motion === 'walk' ? LOOK_AHEAD[lead.dir] : free ? [cam.ax ?? 0, cam.az ?? 0] : [0, 0], half = Math.min(W / 2, 4);
        cam.ax = snapAll ? 0 : glide(cam.ax ?? 0, ah[0], gdt, 0.9); cam.az = snapAll ? 0 : glide(cam.az ?? 0, ah[1], gdt, 0.9);
        cam.x = snapDot(Math.max(half, Math.min(W - half, tx + cam.ax))); cam.z = snapDot(tz) + snapDot(cam.az);
        if (free && (cam.ox !== Math.round(lead.x) || cam.oy !== Math.round(lead.y))) { cam.ox = Math.round(lead.x); cam.oy = Math.round(lead.y); cam.open = openness((x, y) => map.legend?.[map.collision?.[y]?.[x]] === 'floor', cam.ox, cam.oy); }
        cam.back = snapAll ? 0 : glide(cam.back ?? 0, free ? 0.12 * (cam.open ?? 0) : 0, gdt, 0.7); }
      cam.init = true;
      const elev = heightLerp(map, lead.x, lead.y) * HU; // 階段・2階の通路では、カメラも上がる
      const look = new THREE.Vector3(cam.x, 1.3 + elev, cam.z); critLook.x = cam.x; critLook.z = cam.z;
      let eye = new THREE.Vector3(cam.x, 1.3 + elev + Math.sin(pitch) * dist * (1 + cam.back - 0.07 * gateMood.near), cam.z + Math.cos(pitch) * dist * (1 + cam.back - 0.07 * gateMood.near));
      // ブックヌック（中）も、外と同じく「地面からの見下ろす角度・画角・距離」で主人公を追う（2026-11-22 作者「地面からまた画角と見下ろしを調整できるように」）。
      // 角度を上げてカメラが天井より上に出ると、天井は裏側になって見えない（上から見下ろす断面の見え方になる）。?cam=1 のパネルで試せる
      camera.fov = fov;
      // 「本全体を見る」度合い（1＝ふだん、0＝本全体）。開始演出・ページめくり・外に出たとき
      let zoom = intro ? intro.zoom : 1, wideD = 0;
      if (efk === 'page:leave') zoom = 1 - ez(ep);
      if (efk === 'page:arrive') zoom = ep < 0.55 ? 0 : ez((ep - 0.55) / 0.45);
      if (deep === 'riffle') zoom = deepLeave ? 1 - ez(ep) : ep < rEnd ? 0 : ez((ep - rEnd) / (1 - rEnd)); // 本全体を見て、めくって、寄る
      if (efk === 'nook-out:arrive' && pages && !outA) zoom = ez((ep - 0.1) / 0.85);
      if (zoom < 1 && pages) { // 本全体を見るカメラから、ふだんのカメラへ寄る
        const p0 = 38 * Math.PI / 180, th = Math.tan(fov * Math.PI / 360), M = camera.aspect < 1 ? 5 : 2.5; // スマホ縦は、手前の角が切れないよう余白を広く
        const half = BW / 2 - (intro && pages ? (BW / 4) * (1 - intro.open) : 0); // 閉じているあいだは、閉じた本（右半分）の大きさに合わせて寄る
        const D = Math.max((half + M) / (th * camera.aspect), (BH / 2 + M) / th) * 1.08;
        wideD = D; // 本全体を見せているあいだは、もやを遠ざける（スマホ縦で本がもやに隠れた。2026-11-22）
        const cxB = W / 2 + (intro ? (BW / 4) * (1 - intro.open) : 0); // 閉じているあいだは、閉じた本（右半分の位置）を真ん中に
        const wl = new THREE.Vector3(cxB, 0, H / 2), we = new THREE.Vector3(cxB, Math.sin(p0) * D, H / 2 + Math.cos(p0) * D);
        eye = we.lerp(eye, zoom); look.copy(wl.lerp(look, zoom));
      }
      if (SHOT && pages) { // 真上から、ページいっぱいに
        const sw = SHOT.book ? BW : W, sh = SHOT.book ? BH : H; // book：本の見開き全体（どの場所も同じ縦横比 1.6。紙の余白ごと）。なければ歩ける広さだけ
        const th = Math.tan(fov * Math.PI / 360), D = Math.max((sw / 2 + (SHOT.margin ?? 0.4)) / (th * camera.aspect), (sh / 2 + (SHOT.margin ?? 0.4)) / th);
        look.set(W / 2, 0, H / 2); eye = new THREE.Vector3(W / 2, D, H / 2 + 0.001); wideD = D;
      }
      // ブックヌックに入る：外では入口の暗がりへ寄って暗くなり、中では遠く（本棚の前）から額縁の中へ寄る
      let fade = view.transition || 0;
      doorGlow.visible = false; blurAmt = 0; veilAmt = 0;
      for (const b of boards) if (b.doorExit !== undefined && b.mesh) { // 人形の家：入口の家の正面が、左のはしを軸に手前へ開く
        const th = efk === 'nook-in:leave' && NOOKIN === 'doll' && ef.exit === b.doorExit ? ez(cl((ep - 0.05) / 0.5)) * 1.45 : 0, hw = (b.mw || 0) / 2;
        b.mesh.rotation.y = -th; b.mesh.position.x = -hw + hw * Math.cos(th); b.mesh.position.z = hw * Math.sin(th);
        if (b.roomCard) b.roomCard.visible = th > 0.01;
      }
      if (efk === 'nook-in:leave' && NOOKIN === 'blur') { // ぼかす：キャラはそのまま、まわりがぼけていく。カメラは主人公のすぐ後ろへ寄り、頭の上を越えて戸口をくぐり、家より奥まで進む
        // （2026-11-23 作者「もっと主人公に近づいて、そして、家よりも奥まで進む演出を。後ろのスクリーンショットがぼかして映ることで、入った時にそこまで色味が変わらない」）
        fade = 0; blurAmt = cl((ep - 0.15) / 0.85); // ぼけ方・色・画角は等速で（2026-11-23 作者「ぼかし方とかを等速にしたい」）
        const lw = new THREE.Vector3(lead.x + 0.5, heightLerp(map, lead.x, lead.y) * HU, lead.y + 0.62), head = lw.clone().add(new THREE.Vector3(0, 1.3, 0));
        // 主人公はいつも見えるように（2026-11-23 作者「主人公も奥へ進む」「主人公はいつも見えていてほしい」）：カメラは、いちばん後ろの仲間の少し横・頭の上・後ろについて、主人公の頭を見る。
        // 歩くにつれて後ろとの間をつめ、最後は家の正面より少し奥（中の始まりと同じ見え方）
        // 2階の扉なら2階の高さで、左の壁の扉なら扉のほうを向いて（2026-11-23 作者「銀鹿亭の2階のはいるときドアに向かってほしい、1階の目線になってる」）
        const walkNow = WALK_IN * cl((ep - 0.15) / 0.65), rearA = (() => { const r = view.actors[view.actors.length - 1], p = place[r.id]; return p ? { ...r, x: p.x, y: p.y } : r; })() /* 絵の位置（2人ずつの組）のいちばん後ろ */, sdIn = !!(ef.at && ef.at.x === 0 && ef.at.y > 0);
        const dv = sdIn ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1), pv = sdIn ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), gyL = heightLerp(map, lead.x, lead.y) * HU;
        const rear = new THREE.Vector3(rearA.x + 0.5, heightLerp(map, rearA.x, rearA.y) * HU, rearA.y + 0.62).addScaledVector(dv, walkNow), leadHead = new THREE.Vector3(lead.x + 0.5, gyL + 1.55, lead.y + 0.62).addScaledVector(dv, walkNow);
        if (ef.at && holeRecess?.sill) { const up = (/** @type {any} */ v) => { v.y += holeRecess.sill * cl((ef.at.y + 0.3 - v.z) / 0.5); }; up(rear); up(leadHead); } // 戸口をくぐったら敷居の高さ（カメラもいっしょに上がる）
        const near = cl((ep - 0.55) / 0.45), gap = 2.2 + (1.0 - 2.2) * near; // 画角を広げるのと同時に、ぐっと近づく（2026-11-23 作者「同時に距離も近づけて」）
        // 見下ろす角度は、外のいつもの角度（マップの pitchDeg）のまま変えない（2026-11-24 作者「ブックヌックに入るとき、一瞬見下ろし角度が下がってまた戻る？」：
        // カメラの高さを決めていたので、近づくほど・戸口の敷居で主人公の頭が上がるほど角度が下がり、見上げる向き（-4度）まで行っていた）
        const eTo = rear.clone().addScaledVector(dv, -gap) /* 真後ろ（2026-11-23 作者「真後ろ」「ヴォルトがよける」：仲間は横へよけるので、主人公が隠れない） */;
        eTo.y = leadHead.y + Math.tan(pitch) * Math.hypot(eTo.x - leadHead.x, eTo.z - leadHead.z);
        const z1 = ez(cl(ep / 0.35)); eye.lerp(eTo, z1); /* 近づくほど横へ：主人公が後ろの仲間に隠れないように。高さは頭の少し上＝見下ろす角度は低いまま（2026-11-23 作者「見下ろし角度はもっと低いまま」） */ look.lerp(leadHead, z1);
        if (ef.at) {
          const ax = ef.at.x + 0.5, az = ef.at.y;
          camera.fov += (FOV_BURST - camera.fov) * cl((ep - 0.55) / 0.45); // 入る瞬間に画角を目いっぱい広げる（2026-11-23 作者「入る瞬間に画角を目いっぱい広げて」）。中はこの画角から、ふつうの画角へ戻る（carry.fov）
          const ex = (map.exits || []).find((/** @type {any} */ e) => e.id === ef.exit), anchor = sdIn ? new THREE.Vector3(ef.at.x, gyL, ef.at.y + 0.5) : new THREE.Vector3(ax, gyL, az);
          const turn = (/** @type {any} */ v) => (sdIn ? v.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2) : v); // 左の壁の扉から入ったら、中（奥へ進む向き）に合わせて回しておく
          veilAmt = VEIL * cl((ep - 0.55) / 0.45); veilMat.color.setHex(holeRecess?.veil ?? 0xd9a066); // 最後に向けて、中の色をうっすら重ねる
          carry = { veil: holeRecess?.veil ?? 0xd9a066, door: true, eye: turn(eye.clone().sub(leadHead)), look: turn(look.clone().sub(leadHead)), fov: camera.fov, toExit: ex?.to?.exit, sill: holeRecess?.sill ?? 0 };
        } else carry = { eye: eye.clone().sub(lw), look: look.clone().sub(lw), fov: camera.fov };
        void head;
      }
      else if (efk === 'nook-in:leave' && ef.at && NOOKIN === 'walk' && !(ef.at.x === 0 && ef.at.y > 0)) { // 入口をくぐる：キャラの少し後ろ・目の高さから、いっしょに戸口を通りぬける
        const at = ef.at, dy = heightOf(map, at.x, at.y) * HU, cz = at.y + 0.62 - ep * 3.2, q = ez(cl(ep / 0.45)), push = ez(cl((ep - 0.45) / 0.55));
        eye.lerp(new THREE.Vector3(at.x + 0.5, 3.0 + dy, cz + 2.6 - 2.0 * push), q); look.lerp(new THREE.Vector3(at.x + 0.5, 1.3 + dy, cz - 4), q); // 仲間の頭の上を越えて（後ろの仲間の背中にぶつからないよう、目の高さより上から）
        if (holeRecess?.peek) { // 奥の絵（中の眺めの写し）が画面の縦いっぱいになる所へ寄って、そのまま中に着く（暗くしない）
          const wp = holeRecess.inside.getWorldPosition(new THREE.Vector3()), d = (holeRecess.h / 2) / Math.tan(camera.fov * Math.PI / 360), f = ez(cl((ep - 0.55) / 0.45));
          eye.lerp(new THREE.Vector3(wp.x, wp.y, wp.z + d), f); look.lerp(wp, f); fade = 0; peekEntry = true;
        } else { fade = cl((ep - 0.86) / 0.14); peekEntry = false; }
      } else if (efk === 'nook-in:leave' && ef.at && NOOKIN !== 'zoom') {
        const at = ef.at, dy = heightOf(map, at.x, at.y) * HU;
        if (NOOKIN === 'shelf' && studyShelf && pages) { // 本から目を上げて、書斎の奥の本棚へ寄る
          const q = ez(ep), sp = studyShelf.position;
          eye.lerp(new THREE.Vector3(sp.x, sp.y + 1, sp.z + 9), q); look.lerp(new THREE.Vector3(sp.x, sp.y, sp.z), q); fade = cl((ep - 0.6) / 0.4);
        } else {
          const late = NOOKIN === 'doll' ? 0.35 : NOOKIN === 'fold' ? 0.3 : 0.15, q = ez(cl((ep - late) / (1 - late)));
          eye.lerp(new THREE.Vector3(at.x + 0.5, 1.4 + dy, at.y + 2.4), q); look.lerp(new THREE.Vector3(at.x + 0.5, 1.0 + dy, at.y - 0.6), q);
          const g0 = NOOKIN === 'light' ? 0.05 : NOOKIN === 'doll' ? 0.25 : 0.2, gq = cl((ep - g0) / (1 - g0));
          doorGlow.visible = true; doorGlow.position.set(at.x + 0.5, 1.1 + dy, at.y + 0.2);
          const big = NOOKIN === 'fold' ? 2.5 : 14; const sc = 1 + (big - 1) * ez(gq); doorGlow.scale.set(sc, sc, 1); doorGlow.material.opacity = Math.min(1, gq * 1.6);
          fade = cl((ep - (NOOKIN === 'fold' ? 0.6 : 0.62)) / 0.38);
        }
      } else if (efk === 'nook-in:leave' && ef.at) {
        const q = ez(ep / 0.8), at = ef.at;
        const dy = heightOf(map, at.x, at.y) * HU; // 2階の通路の扉なら、その高さの扉へ寄る（2026-11-22 作者「ブックヌックの演出は扉に向かって」）
        if (at.x === 0 && at.y > 0) { eye.lerp(new THREE.Vector3(at.x + 2.6, 1.3 + dy, at.y + 0.5), q); look.lerp(new THREE.Vector3(at.x - 0.6, 1.0 + dy, at.y + 0.5), q); } // 左の壁の扉：横から寄る
        else { eye.lerp(new THREE.Vector3(at.x + 0.5, 1.3 + dy, at.y + 2.2), q); look.lerp(new THREE.Vector3(at.x + 0.5, 1.0 + dy, at.y - 0.6), q); }
        fade = cl((ep - 0.45) / 0.55);
      }
      // くぐって着いたら：はじめの一瞬は、戸口の奥に置いた絵（tools/capture-peek.html で撮った、この眺め）と同じ所から、いつもの眺めへ引く
      if (efk === 'nook-in:arrive' && NOOKIN === 'blur') { const q0 = cl(ep / 0.7), q = q0; /* 等速で、外の最後の見え方からいつもの眺めへ（ぼけ・画角・位置） */ /* はじめはゆっくり（外の最後と同じ見え方から） */ if (carry?.veil !== undefined) { veilAmt = VEIL * (1 - cl(ep / 0.55)); veilMat.color.setHex(carry.veil); } /* 同じ色を重ねた所から、ぼけと一緒に外す */ blurAmt = 1 - q; fade = 0; if (carry) { const inEx = carry.door ? (map.exits || []).find((/** @type {any} */ e) => e.id === carry.toExit) : null; /* 戸口から入った位置を、中の入口（手前のふち）に当てはめる。中の床は外の敷居の高さ */ const lw = inEx ? new THREE.Vector3(lead.x + 0.5, heightLerp(map, lead.x, lead.y) * HU + 1.55, lead.y + 0.62) /* 主人公の頭からのずれで受けわたす（どの部屋でも、主人公が画面の同じ所に。2026-11-23 2階の部屋で1マスずれた） */ : new THREE.Vector3(lead.x + 0.5, heightLerp(map, lead.x, lead.y) * HU, lead.y + 0.62); eye.copy(lw.clone().add(carry.eye).lerp(eye, q)); look.copy(lw.clone().add(carry.look).lerp(look, q)); camera.fov = carry.fov + (camera.fov - carry.fov) * q; } } // 外の最後の見え方から、いつもの眺めへ // 中は、ぼけた所から始まって、だんだんはっきり
      else if (efk === 'nook-in:arrive' && NOOKIN === 'walk') { const q = ez(cl((ep - 0.12) / 0.63)); eye.lerp(new THREE.Vector3(lead.x + 0.5, 3.0 + heightLerp(map, lead.x, lead.y) * HU, lead.y + 3.2), 1 - q); look.lerp(new THREE.Vector3(lead.x + 0.5, 1.3, lead.y - 4), 1 - q); /* くぐるときと同じ、仲間の頭の上・少し後ろから */ fade = peekEntry ? 0 : 1 - cl(ep / 0.12); }
      else if (efk === 'nook-in:arrive') { const z = ez((ep - 0.3) / 0.7), HT = nook ? nook.HT : 7; eye.lerp(new THREE.Vector3(W / 2, eye.y + HT * 0.2, eye.z + HT * 1.6), 1 - z); look.lerp(new THREE.Vector3(W / 2, HT * 0.45, H), 1 - z); fade = 1 - cl(ep / 0.18); } // 暗い本棚を遠くから見る → 灯りがともる → 額縁の中へ寄る
      if (outL) { // ぼかして出る（中）：カメラは主人公の前（手前）・頭の少し上から主人公を見て、主人公たちが歩いてくるのに合わせて下がる。最後に画角を広げ、外の色をうっすら重ねる
        fade = 0; blurAmt = cl((ep - 0.15) / 0.85);
        const head = new THREE.Vector3(lead.x + 0.5, 1.55 + heightLerp(map, lead.x, lead.y) * HU, lead.y + 0.62 + outward), near = cl((ep - 0.55) / 0.45), gap = 2.4 + (1.2 - 2.4) * near;
        const z1 = ez(cl(ep / 0.35)); eye.lerp(head.clone().add(new THREE.Vector3(0.6 + 0.4 * near, 0.4, gap)), z1); look.lerp(head, z1);
        camera.fov += (FOV_BURST - camera.fov) * near;
        const outVeil = nextMap?.kind === 'interior' ? 0xd9a066 : DAY ? 0xdfe4e6 : 0x3a3850; /* 行き先が建物の中（銀鹿亭の1階など）なら暖かい色 */ veilAmt = VEIL * near; veilMat.color.setHex(outVeil);
        carry = { out: true, veil: outVeil, eye: eye.clone().sub(head), look: look.clone().sub(head), fov: camera.fov, toExit: exOf(ef.exit)?.to?.exit };
      }
      else if (efk === 'nook-out:leave') { const q = ez(ep), HT = nook ? nook.HT : 7; eye.add(new THREE.Vector3(0, HT * 0.2 * q, HT * 1.6 * q)); fade = cl((ep - 0.4) / 0.6); } // 本棚まで引いて暗くなる
      if (outA) { // ぼかして出る（外）：中の最後と同じ見え方（主人公の前）から始まり、主人公たちが戸口から出てくるのについて、ぼけを取りながら、いつもの眺めへ
        const q = cl(ep / 0.7); blurAmt = 1 - q; fade = 0; veilAmt = VEIL * (1 - cl(ep / 0.55)); veilMat.color.setHex(carry.veil);
        const head = new THREE.Vector3(lead.x + 0.5 + emDir.x * emerge, 1.55 + heightLerp(map, lead.x, lead.y) * HU, lead.y + 0.62 + emDir.z * emerge);
        if (emerge < 0 && outDoor && !interior && holeRecess?.sill) head.y += holeRecess.sill * cl((outDoor.y + 0.3 - head.z) / 0.5);
        // 中の最後の見え方（主人公の正面）を、出てくる向きに回してから始め、主人公のまわりを回って、いつもの眺めへ（2026-11-23 作者「左の部屋から出てくるときは工夫が必要だね、カメラの回転方向とか」）
        const Yax = new THREE.Vector3(0, 1, 0), th = Math.atan2(emDir.x, emDir.z), o0 = carry.eye.clone().applyAxisAngle(Yax, th), l0 = carry.look.clone().applyAxisAngle(Yax, th), o1 = eye.clone().sub(head);
        const a0 = Math.atan2(o0.x, o0.z), a1 = Math.atan2(o1.x, o1.z); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        const ang = a0 + da * q, rr = Math.hypot(o0.x, o0.z) + (Math.hypot(o1.x, o1.z) - Math.hypot(o0.x, o0.z)) * q;
        eye.copy(head).add(new THREE.Vector3(Math.sin(ang) * rr, o0.y + (o1.y - o0.y) * q, Math.cos(ang) * rr)); look.copy(head.clone().add(l0).lerp(look, q)); camera.fov = carry.fov + (camera.fov - carry.fov) * q;
      }
      else if (efk === 'nook-out:arrive') fade = 1 - cl(ep / 0.15);
      else if (roomV) fade = ef.phase === 'leave' ? cl((ep - 0.4) / 0.5) : 1 - cl(ep / 0.5);
      let fadeCol = 0x0a0a10;
      if ((efk === 'nook-in:leave' || efk === 'nook-in:arrive') && (NOOKIN === 'light' || NOOKIN === 'doll')) fadeCol = 0xffe2b0;
      if ((efk === 'nook-in:leave' || efk === 'nook-in:arrive') && NOOKIN === 'walk') fadeCol = 0x1a1008; // くぐる：戸口の暗がりで、ほんの一瞬だけ // 光の中へ入り、光の中から出てくる
      if (deep && deep !== 'light' && deep !== 'riffle') { // 幕・地図・紙の層：切りかわる一瞬だけ、部屋の色にうすく暗くする（地面の絵が入れかわる所を見せない）
        fadeCol = DAY ? ROOM_DAY : ROOM_NIGHT; fade = deepLeave ? 0.8 * cl((ep - 0.8) / 0.2) : 0.8 * (1 - cl(ep / 0.2));
        if (deep === 'curtain') { const q = deepLeave ? ez(ep) : 1 - ez(ep); eye.z += (deepIn ? -5 : 5) * (deepLeave ? q : -q); eye.y += 1.2 * q; } // 前へ進む（戻りはうしろへ下がる）
        if (deep === 'map') { // 見開きを真上から
          const th = Math.tan(fov * Math.PI / 360), Mg = 3, D = Math.max((BW / 2 + Mg) / (th * camera.aspect), (BH / 2 + Mg) / th) * 1.05;
          const q = deepLeave ? ez(ep / 0.45) : 1 - ez((ep - 0.45) / 0.55);
          eye.lerp(new THREE.Vector3(W / 2, D, H / 2 + 0.01), q); look.lerp(new THREE.Vector3(W / 2, 0, H / 2), q);
        }
      }
      if (deep === 'light' && diveL) { // 奥の背景の絵へ寄る（背景の板は地図の奥のはし z=0 に立っている）
        const q = ez(ep), bh = (boards.find((b) => b.band === 'backdrop')?.h ?? 20);
        eye.lerp(new THREE.Vector3(cam.x, bh * 0.16, 2.2), q); look.lerp(new THREE.Vector3(cam.x, bh * 0.15, -1), q); // 背景の絵の町並み・地平線の高さへ
        fade = cl((ep - 0.55) / 0.45); fadeCol = 0xf4ead4;
      }
      if (deep === 'light' && diveA) { const q = ez((ep - 0.1) / 0.9); eye.add(new THREE.Vector3(0, 7 * (1 - q), -5 * (1 - q))); fade = 1 - cl(ep / 0.3); fadeCol = 0xf4ead4; }
      if (deep === 'light' && emL) { const q = ez(ep); eye.add(new THREE.Vector3(0, 6 * q, 9 * q)); look.add(new THREE.Vector3(0, 1.5 * q, 0)); fade = cl((ep - 0.5) / 0.5); fadeCol = 0xf4ead4; }
      if (deep === 'light' && emA) { // 背景の絵の前（dive で寄った所）から、ふだんのカメラへ
        const q = ez((ep - 0.05) / 0.95), bh = (boards.find((b) => b.band === 'backdrop')?.h ?? 20);
        eye.lerp(new THREE.Vector3(cam.x, bh * 0.16, 2.2), 1 - q); look.lerp(new THREE.Vector3(cam.x, bh * 0.15, -1), 1 - q);
        fade = 1 - cl(ep / 0.3); fadeCol = 0xf4ead4;
      }
      fadeMat.color.setHex(fadeCol);
      // 建物の中の階段（上下の階）：階段のほうへ少し寄りながら暗くなり、着いた階では明るくなりながら上から下りてくる
      if (efk === 'floor:leave' && ef.at) { const q = ez(ep); look.lerp(new THREE.Vector3(ef.at.x + 0.5, 2.5, ef.at.y), q * 0.5); eye.y += 1.5 * q; fade = cl((ep - 0.25) / 0.75); }
      if (efk === 'floor:arrive') { eye.y += 1.5 * (1 - ez(ep)); fade = 1 - cl(ep / 0.55); }
      if (pages && scene.fog && scene.fog.isFog) { const k = zoom < 1 ? 1 - zoom : 0, far = Math.max(80, wideD * 2.2) * k + 80 * (1 - k); scene.fog.near = 34 + (far - 80) * 0.6; scene.fog.far = far; camera.far = Math.max(400, far * 1.5); }
      if (deep === 'map' && scene.fog && scene.fog.isFog) { scene.fog.near = 400; scene.fog.far = 900; camera.far = 1200; } // 真上から見るあいだは、もやをなくす
      // 地図：光の点（と、うしろに続く足あと）がページの上を奥（手前）のはしへ／はしから主人公へ
      trailDots.forEach((s, i) => {
        s.visible = deep === 'map'; if (!s.visible) return;
        const t = cl(deepLeave ? (ep - 0.4) / 0.6 : ep / 0.45) - i * 0.035, edgeZ = deepIn ? (deepLeave ? -1.5 : H + 1.5) : (deepLeave ? H + 1.5 : -1.5);
        const fromZ = deepLeave ? lead.y + 0.5 : edgeZ, toZ = deepLeave ? edgeZ : lead.y + 0.5;
        s.visible = t > 0 && t < 1; if (!s.visible) return;
        s.position.set(lead.x + 0.5, 0.35, fromZ + (toZ - fromZ) * ez(t)); const sz = (i === 0 ? 2.4 : 1.4 - i * 0.12); s.scale.set(sz, sz, 1); s.material.opacity = i === 0 ? 1 : 0.7 - i * 0.08;
      });
      { // ページの写し：去る最後（板が倒れきったところ）と、着いた最初（新しいページの板がまだ寝ているところ）
        const leaveP = (efk === 'page:leave' || diveL || emL) && !!pages, arriveP = (efk === 'page:arrive' || diveA || emA) && !!pages;
        if (leaveP && ep > 0.96) { snapPage(snapRT[0]); snapPrevOk = true; snapCurOk = false; }
        else if (arriveP && !snapCurOk && (riseT === null || riseT <= RS)) { snapPage(snapRT[1]); snapCurOk = true; }
        else if (!ef) { snapPrevOk = false; snapCurOk = false; }

      }
      camera.position.copy(eye); camera.lookAt(look);
      if (capturePose) { camera.position.fromArray(capturePose.p); camera.quaternion.fromArray(capturePose.q); camera.fov = capturePose.fov; } // 撮影の道具（tools/capture-peek.html）が決めたカメラ
      if (painted.active()) { /* 1枚絵の部屋：カメラは動かさず、絵の中の窓だけが主人公を追う。出入りは暗くして切りかえる */
        painted.state(view.openGates || [], now, quietMotion(), view.cue || 0); const bk = ef?.phase === 'leave' && !quietMotion() ? (map.exits || []).find((/** @type {any} */ e) => e.id === ef.exit && e.confirm) : null, bz = bk ? ez(cl(ep / 0.8)) : 0; /* 本の中へ入る時は、頁へよっていく */
        painted.aim(camera, cssW / cssH, new THREE.Vector3(lead.x + 0.5, heightLerp(map, lead.x, lead.y) * HU + 1, lead.y + 0.5).lerp(new THREE.Vector3((bk?.x ?? 0) + 0.5, 0.3, (bk?.y ?? 0) + 0.5), bz), PAINT_ZOOM, renderer.domElement.width, bz);
        blurAmt = 0; veilAmt = 0; carry = null; holdOk = false; doorGlow.visible = false; eye.copy(camera.position); if (ef) { fade = ef.phase === 'leave' ? cl((ep - 0.4) / 0.5) : 1 - cl(ep / 0.5); fadeMat.color.setHex(0x0a0604); }
      } else painted.release(camera, cssW / cssH);
      camera.updateProjectionMatrix();
      charSpot.position.copy(eye).add(new THREE.Vector3(0, 0.6, 0)); charSpot.target.position.set(lead.x + 0.5, 1.1 + heightLerp(map, lead.x, lead.y) * HU, lead.y + 0.6);
      /* 2026-11-30 サニー「弱める」「劇場的な雰囲気も大切にしたい」：光は残して弱める（2.2→1.5）。本全体を見せるあいだは、丸が見えないようにもっと弱く（zoom の2乗） */
      charSpot.intensity = (zoom < 1 ? 1.5 * zoom * zoom : 1.5) * (DAY && !interior ? 0.4 : painted.active() ? 0.4 : 1) * (/** @type {any} */ (window).SR_SPOT ?? 1); /* 本全体を見せるあいだは弱める。昼は日の光があるので弱く。SR_SPOT：見くらべ用の上書き（2026-11-30 サニー「そもそもスポットライトはあった方がいいのかな？」。1＝いまのまま、0＝なし） */
      { // のぞき穴：主人公の足もと〜頭の上を画面に写し、その真ん中を中心、背の高さの0.85倍を半径にする（本全体を見せるあいだは閉じる）
        const gy = heightLerp(map, lead.x, lead.y) * HU, buf = renderer.getDrawingBufferSize(new THREE.Vector2());
        const toPx = (v) => { v.project(camera); return new THREE.Vector2((v.x + 1) / 2 * buf.x, (v.y + 1) / 2 * buf.y); };
        const feet = toPx(new THREE.Vector3(lead.x + 0.5, gy, lead.y + 0.5)), head = toPx(new THREE.Vector3(lead.x + 0.5, gy + CHIBI_H, lead.y + 0.5));
        const hid = (map.stage?.hiddenPaths || []).some((p) => lead.x + 0.5 >= p.x && lead.x + 0.5 < p.x + p.w && lead.y + 0.5 >= p.y && lead.y + 0.5 < p.y + p.h);
        const hs = hid ? HOLE_SMALL : HOLE_WIDE;
        const r = feet.distanceTo(head) * hs.r * (zoom < 1 ? zoom : 1);
        HOLE.uHole.value.set((feet.x + head.x) / 2, (feet.y + head.y) / 2, r, hs.inner);
      }
      lastEye = eye.toArray().map((v) => Math.round(v * 1000) / 1000);
      // オーブ（ブックヌックに入るときは、灯りがともったあとに浮かびはじめる）
      orbsShown = 0;
      const orbMul = efk === 'nook-in:arrive' ? cl((ep - 0.7) / 0.3) : 1;
      const ps = orbPositions(orbCfg.count, sec, { w: W, h: H });
      if (orbTrail && interior) { // 道しるべ：はじめの n 個は、正しい道の上をゆっくり奥へ流れる（迷路で、たどれば奥へ行ける。2026-12-06）
        const T = orbTrail; for (let i = 0; i < T.n; i++) { const u = ((i / T.n + sec * 0.01) % 1), d = u * T.L; let k = 1; while (k < T.seg.length - 1 && T.seg[k] < d) k++; const a = T.pts[k - 1], b = T.pts[k], f = (d - T.seg[k - 1]) / Math.max(1e-6, T.seg[k] - T.seg[k - 1]); ps[i] = { x: a[0] + (b[0] - a[0]) * f + Math.sin(sec * 0.9 + i) * 0.25, z: a[1] + (b[1] - a[1]) * f + Math.cos(sec * 0.7 + i * 1.3) * 0.25, y: 0.55 + Math.sin(sec * 1.3 + i * 2.1) * 0.15, size: 0.6, alpha: 1.6 * Math.min(1, u * 8, (1 - u) * 8) * (0.7 + 0.3 * Math.sin(sec * 2.4 + i * 3.7)) }; }
      }
      orbSprites.forEach((s, i) => { const p = ps[i]; if (!p) { s.visible = false; return; } s.visible = p.alpha * orbMul > 0.01; if (!s.visible) return; s.position.set(p.x, p.y * 1.4, p.z); const sz = Math.min(p.size * 2.0 * orbCfg.size, camera.position.distanceTo(s.position) * ORB_NEAR_K); s.scale.set(sz, sz, 1); s.material.opacity = Math.min(1, p.alpha * orbMul * orbCfg.alpha * 1.45); /* 2026-11-23 作者「オーブの量を増やして」：濃さも1.6倍 */ orbsShown++; }); // 2026-11-23 作者「オーブについてもう少し存在感あってもいい」：大きさ1.25倍・濃さ1.5倍
      { // カメラのそばのオーブ：カメラの前（横10・奥7マスの箱）にただよう。箱は世界に止まっていて、カメラが動くと、はしで折り返して反対側から出る（はしでは薄く）
        const fw = camera.getWorldDirection(new THREE.Vector3()); fw.y = 0; if (fw.lengthSq() < 1e-6) fw.set(0, 0, -1); fw.normalize();
        const c = camera.position.clone().addScaledVector(fw, 3.5), BX = 10, BZ = 7, gy = camera.position.y - 2.2;
        const show = orbCfg.count > 0 && (zoom >= 1 || !pages) ? orbMul * (intro ? cl((intro.zoom ?? 1) * 1.2 - 0.2) : 1) : 0;
        const np = orbPositions(NEAR_ORBS, sec * 0.9 + 37, { w: BX, h: BZ });
        if (orbCfg.count) nearOrbs.forEach((s, i) => {
          const p = np[i]; if (!p || show <= 0.01) { s.visible = false; return; }
          const wrap = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ L) => lo + ((((v - lo) % L) + L) % L);
          const x = wrap(p.x + i * 3.1, c.x - BX / 2, BX), z = wrap(p.z + i * 1.7, c.z - BZ / 2, BZ);
          const edge = Math.min(1, (x - (c.x - BX / 2)) / 1.2, (c.x + BX / 2 - x) / 1.2, (z - (c.z - BZ / 2)) / 1.2, (c.z + BZ / 2 - z) / 1.2);
          const a = (0.35 + p.alpha) * show * orbCfg.alpha * Math.max(0, edge); s.visible = a > 0.01; if (!s.visible) return; /* そばのオーブは見えるように、少し濃く大きく */
          s.position.set(x, gy + p.y * 1.3, z); const sz = Math.min(p.size * 2.4 * orbCfg.size, camera.position.distanceTo(s.position) * ORB_NEAR_K); s.scale.set(sz, sz, 1); s.material.opacity = Math.min(1, a);
        });
      }
      { // キャラの絵は、いつもカメラと平行に向ける（2026-11-23 作者「左の側面の部屋に入るとき、キャラクターがそのままだから、つねに、カメラと平行にしておいてほしい」）。回すだけで左右は返さない
        const f = camera.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(-f.x, -f.z);
        for (const id of Object.keys(actors)) { const h = actors[id].hinge; h.rotation.order = 'YXZ'; h.rotation.y = yaw; }
        for (const h of npcHinges) h.rotation.y = yaw; // YXZ：起き上がり（x）のあとで向きを回す
        // 座る客と椅子も、家具と同じ時刻に見せる（2026-12-03：本がひらく前の表紙の後ろで、卓・敷物は寝て見えないのに、客と椅子だけ先に立っていた）
        if (!pages) for (const h of npcHinges) { const on = kOf(h.position.z, false) > 0.01; h.visible = on; if (h.userData.chair) h.userData.chair.visible = on; }
      }
      if (holeRecess) { // くぐる途中、カメラが家の正面の面より奥に入ったら、戸口の奥を穴の外にも描く（穴を後ろから見ることになるため）
        const wp = holeRecess.hinge.getWorldPosition(new THREE.Vector3()), inside = camera.position.z < wp.z;
        for (const m of holeRecess.recess) if (m.material.stencilWrite === inside) { m.material.stencilWrite = !inside; }
      }
      const grabNow = ((efk === 'nook-in:leave' && NOOKIN === 'blur') || outL) && ep > 0.85, arriveNow = arriving;
      /* 画面の色は、待たずに読む（779-806）：前は去りぎわの毎コマで画面の側が描き終わるのを待ち、1コマ抜けていた。頼んでおいて、次のコマから受けとる */
      const heroSpots = () => {
        const am = actors[lead.id], out = /** @type {number[][]} */ ([]); if (!am) return out;
        const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
        for (const hy of [0.7, 1.2, 1.7, 2.1]) { // 足・胸・顔・髪のあたり（4×4ピクセルずつ）
          const v = am.hinge.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, hy, 0)).project(camera), px = Math.round((v.x + 1) / 2 * buf.x) - 2, py = Math.round((v.y + 1) / 2 * buf.y) - 2;
          if (px < 0 || py < 0 || px > buf.x - 4 || py > buf.y - 4) continue;
          out.push([px, py]);
        }
        return out;
      };
      const heroCol = () => { // 主人公の胸のあたり（4×4ピクセル）の、画面に出ている色。すぐ要る時（着いた最初の1回だけ）
        const gl = renderer.getContext(), ps = heroSpots(), a = new Uint8Array(64 * ps.length); ps.forEach(([x, y], i) => gl.readPixels(x, y, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, a.subarray(i * 64))); return meanCol(a);
      };
      if (blurAmt > 0.002) { thriftShadows(false, 0, 0); // キャラ以外をぼかして描き、その上にキャラをくっきり
        const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, sz.x >> 1), h = Math.max(2, sz.y >> 1);
        for (const t of blurRT) if (t.width !== w || t.height !== h) t.setSize(w, h);
        camera.layers.disable(1); renderer.setRenderTarget(blurRT[0]); renderer.clear(); skipClear(true); renderer.render(scene, camera); skipClear(false);
        const Rb = blurAmt * 5;
        for (let i = 0; i < 4; i++) { // 4回くり返して、ぼかしを強く
          blurMat.uniforms.tDiffuse.value = blurRT[0].texture; blurMat.uniforms.dir.value.set(Rb * (i + 1) / w, 0); renderer.setRenderTarget(blurRT[1]); renderer.render(blurScene, fadeCam);
          blurMat.uniforms.tDiffuse.value = blurRT[1].texture; blurMat.uniforms.dir.value.set(0, Rb * (i + 1) / h); renderer.setRenderTarget(blurRT[0]); renderer.render(blurScene, fadeCam);
        }
        renderer.setRenderTarget(null); renderer.clear(); blurOutMat.map = blurRT[0].texture; renderer.render(blurOutScene, fadeCam);
        if (veilAmt > 0.002) { veilMat.opacity = veilAmt; renderer.render(veilScene, fadeCam); }
        if (grabNow) grabBg(); // 去る最後のほう：背景だけを取っておく
        if (holdOk && holdBg && arriveNow) { const op = 1 - cl(ep / (outA ? 0.2 : 0.15)); if (op > 0.002) { holdMesh.scale.set(1, 1, 1); holdMat.uniforms.map.value = holdBg; holdMat.uniforms.op.value = op; renderer.render(holdScene, fadeCam); } } // 着いた直後：去る最後の背景を重ねて、すっと消す（キャラはその上にくっきり）
        const bg = scene.background; scene.background = null; camera.layers.set(1); renderer.clearDepth(); renderer.render(scene, camera); scene.background = bg; camera.layers.set(0); camera.layers.enable(1);
        if (grabNow && carry) { const c = askCol(heroSpots()); carry.heroCol = c; } // 去る最後：前の灯りでの主人公の色
        if (arriveNow && carry && colAsk) carry.heroCol = takeCol(true) || carry.heroCol; /* 頼んだままの最後の1回を受けとる */
        if (arriveNow && carry?.heroCol && !carry.ratio) { const d = heroCol(); if (d) carry.ratio = d.map((x, i) => Math.min(10, Math.max(0.1, Math.pow((carry.heroCol[i] + 4) / (x + 4), 2.2))) /* 画面の色の比を、光の強さの比へ（2.2乗） */); } // 着いた最初：今の灯りでの色との比
      } else {
        /* 地図の絵には光の輪を入れない（2026-11-30 サニー「カメラのスポットライト」）：主人公を照らす光・出入口や街灯の光の輪（足す合成の絵）を消す */
        if (SHOT && SHOT.noPeople) { charSpot.visible = false; scene.traverse((/** @type {any} */ o) => { if ((o.isSprite || o.isMesh) && o.material && o.material.blending === THREE.AdditiveBlending) o.visible = false; }); }
        if (SHOT && SHOT.noPeople) { for (const k of Object.keys(actors)) if (actors[k]?.hinge) actors[k].hinge.visible = false; updateMarks([], now, false); updateEmotes([], false); updateSparkles([], now, false); updateCritters(now, false); updateDust({}, now, false); updateSteps({}, now, false); updateRays(now, false); updateClouds(now, false); updateLeaves(now, false); updateShrooms({}, now, 0, false); updateDeer({}, 0, false); updatePetals(now, false); updateStars(now, false); updateMoon(now, false); updateNightClouds(now, false); updateMist(now, false); updateBeams(now, false); updateShooting(now, false); updateGust(now, false); updateBirds(now, false); updateSwallow(now, false); updateHawkShade(now, false); updatePineCone(now, false); updateNightFox(now, false); updateIvyLeaf(now, false); updateMole(now, false); updateShaving(now, false); updateSoap(now, false); updateWhirl(now, false); updateDance(now, false); updateLampPuddle(now, false); updateSpores(now, false); updateDice(now, false); updateTowerFlock(now, false); updateHog(now, false); updateSparrows(now, 0, false); updateMoonFlowers(0, false); updateStallApples(now, false); updateAnts(now, false); updateFarLamp(now, false); updateDucks(now, false); updateBirdShade(now, false); updateCone(now, false); updateSpider(now, false); updateTubFoam(now, false); updateFenceCat(now, false); updateInnCat(now, false); updateShopMouse(now, false); updateFallFruit(now, false); updatePlazaBall(now, false); updateStreetCat(now, false); updateShafts(now, false); updateDoorSpill(now, false); updateDoorLeak(now, false); updateBats(now, false); updateWoodEyes(now, false); updateWatchLamp(now, false); updatePigeons({}, now, false); updateCat({}, now, false); updateRabbit({}, now, false); updateOwl({}, now, false); updateGlints(now, false); updateSmoke(now, false); updateMotes(now, false); } /* 地図の絵には町の人・しるしを入れない（2026-11-30 サニー「街の人は入れないで撮影」） */
        thriftShadows(!interior && !!pages && !ef && zoom >= 1 && !SHOT && !capturePose, lead.x, lead.y);
        renderer.clear(); skipClear(true);
        if (painted.active()) painted.draw(renderer, scene, camera, fadeCam, [...Object.values(actors), ...npcHinges.map((h) => ({ hinge: h })), ...boards.filter((b) => b.enc)].map((/** @type {any} */ a) => ({ x: a.hinge.position.x, y: a.hinge.position.y, z: a.hinge.position.z, on: a.hinge.visible })));
        else { if (peopleOff) bareRoom(); renderer.render(scene, camera); }
        skipClear(false);
        for (const m of thriftOff) m.castShadow = true; thriftOff.length = 0; key.shadow.autoUpdate = true;
      }
      if (fade > 0) { fadeMat.opacity = fade; renderer.render(fadeScene, fadeCam); }
      if (grabNow) grabHold(); else if (!ef) holdOk = false; // 読みこみ中に見せる、キャラ込みの画面
      // 着いた直後に背景どうしを重ねる（上のぼかしの描画の中）：切りかわりの前後の色と形がそのままつながる（2026-11-23 作者「色の重ね方を合わせて」）
    },
    /** 次のマップの絵を先に読む（去る演出のあいだに。待たなくてよい） @param {any} m */
    prefetch(m) { nextMap = m; return prefetchMap(m); },
    /** 内装をドット絵にするか（右上の「内装」ボタン。2026-11-22 作者「元絵もドットもどっちもあり」）。変えたら、いまのマップを読み直す */
    /** いまのカメラ（位置・向き・画角）。撮影の道具（tools/capture-peek.html）が、入る直前の外のカメラを読むのに使う */
    cameraPose: () => ({ p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov, aspect: camera.aspect }),
    /** 撮影の道具だけ：カメラをこの位置・向き・画角に決める（null で戻す） @param {any} pose */
    setCapturePose(pose, bare = false) { capturePose = pose || null; peopleOff = bare; },
    /** 吹き出しで話し始めた人（仲間か町の人の id）。小さく背のびする @param {string} id */
    /** 調べた物が動く（n＝この物を調べた回数） */ touch(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ n) { touchProp(x, y, n); },
    speak(id, o = {}) { Object.assign(spoke, { id, t: -1, droop: !!o.droop, gasp: !!o.gasp, nod: o.nod || '', wait: o.wait || 0 }); },
    /** 仲間（主人公も）を、いま画面のどのマスに描いているか。計算の上の一列の位置とはちがう（左右に並ぶ・よける）ので、吹き出しはこちらに合わせる（2026-12-09：ヴォルトの言葉の吹き出しが、ナハトを指していた） @param {string} id */
    seenAt: (id) => { const v = grp.vis[id]; return v && v.px !== undefined ? { x: v.px, y: v.py } : null; },
    /** マス (x,y) の上 up の高さが、画面（ページ）のどこに見えるか（吹き出し用。2026-11-26 夜 サニー「イベント以外は吹き出しでしゃべるように」） */
    screenAt(x, y, up = 2.9) {
      if (!root || !map) return null;
      const v = new THREE.Vector3(x + 0.5, heightOf(map, Math.round(x), Math.round(y)) * HU + up, y + 0.6); root.localToWorld(v); v.project(camera);
      if (v.z > 1 || v.z < -1) return null;
      const b = renderer.domElement.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height };
    },
    setPixelRoom(on) { PIXROOM = !!on; },
    /** 奥へ・手前へ移る演出の見せ方（読み直し不要） @param {string} s */
    setDeepStyle(s) { DEEP = ['riffle', 'curtain', 'map', 'layers', 'light'].includes(s) ? s : 'riffle'; },
    deepStyle: () => DEEP,
    /** 建物に入るときの見せ方（読み直し不要） @param {string} s */
    /** 倒れきったページの写し（去る最後に撮ったもの）を、絵として返す。まだ撮れていなければ null */
    pagePhoto() {
      if (!snapPrevOk) return null; const rt = snapRT[0], w = rt.width, h = rt.height, px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      g.putImageData(im, 0, 0); return c;
    },
    setNookStyle(s) { NOOKIN = ['blur', 'walk', 'zoom', 'doll', 'fold', 'light', 'shelf'].includes(s) ? s : 'blur'; },
    nookStyle: () => NOOKIN,
    /** 昼・夜（変えたら、いまのマップを読み直す） @param {'day'|'night'} t */
    setTime(t) { DAY = t === 'day'; },
    time: () => (DAY ? 'day' : 'night'),
    pixelRoom: () => PIXROOM,
    dispose() { if (root) { scene.remove(root); disposeTree(root); } renderer.dispose(); map = null; },
    faults: () => fxGuard.list(),
    debug: () => ({ name: 'paper', engine: 'three', drawCalls: renderer.info.render.calls, programs: renderer.info.programs?.length ?? 0, tris: renderer.info.render.triangles, textures: renderer.info.memory.textures, boards: boards.length, foes: boards.filter((b) => b.enc).map((b) => ({ id: b.enc, on: b.hinge.visible, at: b.hinge.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)) })), inner: [Math.round(cssW * renderer.getPixelRatio()), Math.round(cssH * renderer.getPixelRatio())], eye: [...lastEye], pitch: +(Math.asin(-camera.getWorldDirection(new THREE.Vector3()).y) * 180 / Math.PI).toFixed(1), intro: lastIntro ? { ...lastIntro } : null, orbs: orbsShown, interior, hinges: Object.fromEntries(Object.entries(actors).map(([k, am]) => [k, [+am.hinge.position.x.toFixed(3), +am.hinge.position.z.toFixed(3)]])), actors: Object.keys(actors), effect: lastEffect, map: map?.id ?? null, warm: { ...lastWarm }, loadText: lastLoad?.text ?? '' }),
  };
}
