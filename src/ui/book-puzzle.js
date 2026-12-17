// @ts-check
// 本の謎（2026-11-30 BOOK-PUZZLE-PRODUCTION「本を開くとページに場面の絵、人物・物に触れて謎を解く」）：
// ゲームの画面の上に、見開きの本を開く（別のページへ移らない）。左のページ＝場面の絵（いまは仮：コードで描いた SVG。美術・演出室の絵が届いたら差しかえ）、
// 右のページ＝話・拡大・答え。人物に触れると話を聞いて手帳に書き、鍵に触れると拡大と特徴（字でも出す。色だけに頼らない）、「これにする」で答える。
// 閉じても聞いた話は残る（冒険の記録の旗）。解けたら振り返りと、試作の技の習得（一度だけ）。開いているあいだはキーと指をゲームに渡さない
import { arrowKey, keyHint, nearest } from './keynav.js';
import { bookState, choose, fits, mysteryScore, mapCards, mapAnswer, mapHint } from '../core/book-puzzle.js';
import { applyEffects } from '../core/record.js';
import { markKeys } from './keywords.js';

// 物語の本（story: true。2026-12-01 第1章の推理。サニー「推理ゲームはあの本の中みたいにして欲しい」）：本棚には出さない・技は覚えない・はじめから読むは出さない。
//   答えの札（objects の text）は、札の上に字で書く。alsoSet：聞いた・解けた時に、物語の旗（手記・地図の会話が読む）もそろえる。解けて本を閉じたら after の会話へ（onAfter）
/**
 * @param {{ books: import('../core/book-puzzle.js').Book[], record: any, field: any, onChange: () => void, onAfter?: (key: string) => void }} o
 */

/** 名札を2行に折る所：「・済」は名前と分けて下の行へ、名前は「の」の後で（言葉の途中で折らない）。無ければ折らない（2026-12-04） @param {string} t @returns {string[]} */
export function splitTag(t) {
  const m = t.match(/^(.+)・(済|見つけた)$/);
  if (m) { if (m[1].length <= 5) return [m[1], m[2]]; const b = splitTag(m[1]); return b.length === 2 ? [b[0], b[1], m[2]] : [m[1], m[2]]; } /* 名前はまとめて残し、「済」は下の行へ（配達の子／済）。長い名前だけ名前の中で折り、「済」はそれでも自分の行に（持ち主の／女の子／済。2026-12-05：「見習い・済」だけ形がちがった） */
  let best = 0, bestLen = Infinity;
  for (let i = 3; i <= t.length - 3; i++) { if (t[i - 1] !== 'の') continue; const n = Math.max(i, t.length - i); if (n < bestLen) { bestLen = n; best = i; } } /* 2字以下の行は作らない */
  return best ? [t.slice(0, best), t.slice(best)] : [t]; /* 折る所が無ければ1行のまま（字を少し小さくして収める） */
}
export function createBookPuzzle({ books, record, field, onChange, onAfter, onSolved, onClose }) {
  const box = document.createElement('div'); box.id = 'bookpz'; box.hidden = true; box.setAttribute('role', 'dialog');
  document.body.append(box);
  /* 選んだ物の枠：木の台の上で茶色の線は見えにくかったので、明るいクリーム色の太い線に（2026-12-03） */
  /** @type {any} */ let cur = null; /** @type {string|null} */ let sel = null; let say = '', hint = -1, misses = 0; /** @type {any} */ let result = null; /* 推理の点：この本を開いてからのヒント・まちがいの数と、解けた時の点（2026-12-05） */ /** @type {string|null} */ let seen = null; /** @type {any} */ let ideaFor = null; /* ひらめきの吹き出しを、もう飛び出させた本（2026-12-11） */ /* seen：いま見ている物の手がかり（かばんなど。拡大の絵を出す） */
  const esc = (/** @type {any} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  const F = () => record.flags;
  /** 鍵の絵（持ち手の形・歯の数・白い布を、形で描き分ける） @param {any} k @param {number} x @param {number} y @param {number} s */
  function keySvg(k, x, y, s) {
    const g = [], ink = '#3a2c1e', metal = '#b9a27a';
    if (k.handle === 'round') g.push(`<circle cx="0" cy="0" r="11" fill="none" stroke="${ink}" stroke-width="4.5"/><circle cx="0" cy="0" r="11" fill="none" stroke="${metal}" stroke-width="2.5"/>`);
    else g.push(`<rect x="-11" y="-11" width="22" height="22" rx="2" fill="none" stroke="${ink}" stroke-width="4.5"/><rect x="-11" y="-11" width="22" height="22" rx="2" fill="none" stroke="${metal}" stroke-width="2.5"/>`);
    g.push(`<rect x="-2.5" y="11" width="5" height="46" fill="${metal}" stroke="${ink}" stroke-width="1.2"/>`);
    for (let i = 0; i < k.teeth; i++) g.push(`<rect x="2.5" y="${44 - i * 10}" width="9" height="6" fill="${metal}" stroke="${ink}" stroke-width="1.2"/>`);
    if (k.cloth) g.push(`<path d="M-4,-12 L-16,-24 L-9,-26 L-2,-15 L5,-27 L12,-24 L3,-12 Z" fill="#fbfaf4" stroke="${ink}" stroke-width="1.2"/>`);
    return `<g transform="translate(${x},${y}) scale(${s})">${g.join('')}</g>`;
  }
  /** 手紙の絵（封の形・折れた角・十字のひもを、形で描き分ける。二冊目「郵便係の仕分け帳」） @param {any} l @param {number} x @param {number} y @param {number} s */
  function letterSvg(l, x, y, s) {
    const g = [], ink = '#3a2c1e';
    g.push(l.fold ? '<path d="M-20,-28 L12,-28 L20,-20 L20,28 L-20,28 Z" fill="#fbf6e8" stroke="' + ink + '" stroke-width="1.4"/><path d="M12,-28 L12,-20 L20,-20 Z" fill="#d9c7a4" stroke="' + ink + '" stroke-width="1.2"/>' : '<rect x="-20" y="-28" width="40" height="56" fill="#fbf6e8" stroke="' + ink + '" stroke-width="1.4"/>');
    if (l.tie) g.push('<line x1="0" y1="-28" x2="0" y2="28" stroke="#8a6a3a" stroke-width="2.4"/><line x1="-20" y1="0" x2="20" y2="0" stroke="#8a6a3a" stroke-width="2.4"/>');
    if (l.seal === 'star') g.push('<path d="M0,-9 L2.6,-3 L9,-2.8 L4,1.4 L5.6,8 L0,4.4 L-5.6,8 L-4,1.4 L-9,-2.8 L-2.6,-3 Z" fill="#9a3a2a" stroke="' + ink + '" stroke-width="1"/>');
    else g.push('<circle cx="0" cy="0" r="7.5" fill="#9a3a2a" stroke="' + ink + '" stroke-width="1"/>');
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' + g.join('') + '</g>';
  }
  /** 帽子の絵（つばの広さ・羽根・リボンの刺しゅう＝花／星／なし を、形で描き分ける。三冊目「忘れ物係の帽子帳」） @param {any} h @param {number} x @param {number} y @param {number} s */
  function hatSvg(h, x, y, s) {
    const g = [], ink = '#3a2c1e', felt = '#9a8a70', bw = h.brim === 'wide' ? 24 : 15;
    g.push(`<ellipse cx="0" cy="8" rx="${bw}" ry="5" fill="${felt}" stroke="${ink}" stroke-width="1.4"/>`);
    g.push(`<path d="M-11,7 L-10,-12 Q0,-18 10,-12 L11,7 Z" fill="${felt}" stroke="${ink}" stroke-width="1.4"/>`);
    g.push(`<rect x="-11" y="-1" width="22" height="7" fill="#efe6d2" stroke="${ink}" stroke-width="1"/>`);
    if (h.mark === 'flower') g.push('<g transform="translate(0,2.5)">' + [0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 2.4).toFixed(2)}" cy="${(Math.sin(a * Math.PI / 180) * 2.4).toFixed(2)}" r="1.7" fill="#b05a6a" stroke="${ink}" stroke-width=".4"/>`).join('') + '<circle r="1" fill="#f2d27a"/></g>');
    else if (h.mark === 'star') g.push('<path d="M0,-1.6 L1,1 L3.6,1.1 L1.6,2.7 L2.3,5.4 L0,3.9 L-2.3,5.4 L-1.6,2.7 L-3.6,1.1 L-1,1 Z" fill="#c9a24a" stroke="' + ink + '" stroke-width=".5"/>');
    if (h.feather) g.push(`<path d="M8,0 Q20,-22 12,-34 Q8,-20 6,-1 Z" fill="#fbfaf4" stroke="${ink}" stroke-width="1.1"/><path d="M7,-1 Q12,-18 12,-33" fill="none" stroke="${ink}" stroke-width=".7"/>`);
    return `<g transform="translate(${x},${y}) scale(${s})">${g.join('')}</g>`;
  }
  /** 物の仮の絵（かばん。手がかりが人ではなく持ち物から分かる本で使う）：花の刺しゅうは、ふりかえりの字で確かめる @param {string} id @param {string} name @param {number} x @param {number} y @param {boolean} done */
  const thing = (id, name, x, y, done, tw = ((name.length + (done ? 2 : 0)) * 11.2 + 10)) => `<g class="hit" data-who="${esc(id)}" transform="translate(${x},${y})"><rect x="-26" y="-20" width="52" height="78" fill="transparent"/>` +
    `<path d="M-9,4 Q0,-14 9,4" fill="none" stroke="#5a3a22" stroke-width="2.5"/><rect x="-16" y="4" width="32" height="26" rx="4" fill="#a8744a" stroke="#3a2c1e" stroke-width="1.5"/>` +
    [0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 3.2).toFixed(2)}" cy="${(17 + Math.sin(a * Math.PI / 180) * 3.2).toFixed(2)}" r="2.2" fill="#f4e8d0" stroke="#3a2c1e" stroke-width=".5"/>`).join('') + `<circle cx="0" cy="17" r="1.4" fill="#f2d27a"/>` +
    `<rect x="${-tw / 2}" y="36" width="${tw}" height="17" rx="3" fill="#fffaf0" stroke="#7a5a36" stroke-width="1"/><text x="0" y="48" font-size="11" text-anchor="middle" fill="#3a2c1e">${esc(name)}${done ? '・済' : ''}</text></g>`;
  /** 猫の絵（しっぽの長さ・片耳が折れているか・鈴の首輪・模様＝ぶち／しま を形で描き分ける。毛の色はどの猫も同じ。四冊目「窓辺の猫の見張り帳」）。
      crumbs（ひげのパンくず）は拡大のときだけ見える小ささ @param {any} c @param {number} x @param {number} y @param {number} s */
  function catSvg(c, x, y, s) {
    const g = [], ink = '#3a2c1e', fur = '#d9c3a0', mark = '#6a5440';
    g.push(c.tail === 'long' ? `<path d="M12,24 Q30,20 26,-2 Q24,-12 30,-16" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M12,24 Q30,20 26,-2 Q24,-12 30,-16" fill="none" stroke="${fur}" stroke-width="3.5" stroke-linecap="round"/>` : `<path d="M12,24 Q19,23 20,17" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M12,24 Q19,23 20,17" fill="none" stroke="${fur}" stroke-width="3.5" stroke-linecap="round"/>`);
    g.push(`<ellipse cx="0" cy="12" rx="14" ry="16" fill="${fur}" stroke="${ink}" stroke-width="1.4"/>`);
    if (c.pattern === 'buchi') g.push(`<circle cx="-6" cy="8" r="4.5" fill="${mark}"/><circle cx="6" cy="17" r="5" fill="${mark}"/><circle cx="-4" cy="21" r="3" fill="${mark}"/>`);
    else g.push([4, 10, 16, 22].map((yy) => `<path d="M-12,${yy} Q0,${yy - 3} 12,${yy}" fill="none" stroke="${mark}" stroke-width="1.8"/>`).join(''));
    g.push(`<path d="M-10,-24 L-8,-36 L-2,-27 Z" fill="${fur}" stroke="${ink}" stroke-width="1.2"/>`);
    g.push(c.ear === 'fold' ? `<path d="M3,-27 L11,-28 L9,-21 Z" fill="${fur}" stroke="${ink}" stroke-width="1.2"/>` : `<path d="M10,-24 L8,-36 L2,-27 Z" fill="${fur}" stroke="${ink}" stroke-width="1.2"/>`);
    g.push(`<circle cx="0" cy="-18" r="11" fill="${fur}" stroke="${ink}" stroke-width="1.4"/><circle cx="-4" cy="-19" r="1.3" fill="${ink}"/><circle cx="4" cy="-19" r="1.3" fill="${ink}"/><path d="M-1.5,-15 L0,-13.5 L1.5,-15" fill="none" stroke="${ink}" stroke-width=".9"/>`);
    g.push(`<path d="M-3,-14 L-13,-16 M-3,-13 L-13,-12 M3,-14 L13,-16 M3,-13 L13,-12" stroke="${ink}" stroke-width=".5"/>`);
    if (c.bell) g.push(`<path d="M-8,-7 Q0,-3 8,-7" fill="none" stroke="#8a3a2a" stroke-width="2.4"/><circle cx="0" cy="-3" r="2.8" fill="#e0b84a" stroke="${ink}" stroke-width=".8"/><line x1="0" y1="-2" x2="0" y2="-0.4" stroke="${ink}" stroke-width=".6"/>`);
    if (c.crumbs && s >= 1 && cur && bookState(cur, F()).solved) g.push(`<circle cx="-11" cy="-13" r=".9" fill="#c99a52"/><circle cx="-9" cy="-11.5" r=".7" fill="#c99a52"/><circle cx="11.5" cy="-12.5" r=".8" fill="#c99a52"/>`);
    return `<g transform="translate(${x},${y}) scale(${s})">${g.join('')}</g>`;
  }
  /** 窓の外の人（くもったガラス越しで、ぼんやり見える。猫の見張り帳の配達人） @param {string} id @param {string} name @param {number} x @param {number} y @param {boolean} done */
  const far = (id, name, x, y, done, tw = ((name.length + (done ? 2 : 0)) * 11.2 + 10)) => `<g class="hit" data-who="${esc(id)}" transform="translate(${x},${y})"><rect x="-30" y="-50" width="60" height="112" fill="transparent"/>` +
    `<rect x="-28" y="-48" width="56" height="84" fill="#c9d4d8" stroke="#5a3a22" stroke-width="3"/><circle cx="0" cy="-18" r="10" fill="#e9d6bd" opacity=".55"/><path d="M-14,36 L-10,-4 Q0,-9 10,-4 L14,36 Z" fill="#6a6a7a" opacity=".5"/>` +
    `<rect x="-28" y="-48" width="56" height="84" fill="#eef2f2" opacity=".55"/><line x1="0" y1="-48" x2="0" y2="36" stroke="#5a3a22" stroke-width="2"/><line x1="-28" y1="-6" x2="28" y2="-6" stroke="#5a3a22" stroke-width="2"/>` +
    `<rect x="${-tw / 2}" y="44" width="${tw}" height="17" rx="3" fill="#fffaf0" stroke="#7a5a36" stroke-width="1"/><text x="0" y="56" font-size="11" text-anchor="middle" fill="#3a2c1e">${esc(name)}${done ? '・済' : ''}</text></g>`;
  const objSvg = (/** @type {any} */ o, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ sc) => (cur.draw === 'bags' ? bagSvg(o, x, y - 2, sc) : cur.draw === 'letters' ? letterSvg(o, x, y + 18, sc) : cur.draw === 'hats' ? hatSvg(o, x, y + 22, sc) : cur.draw === 'cats' ? catSvg(o, x, y + 14, sc) : keySvg(o, x, y, sc));
  /** 人の仮の絵（頭と体と名札） @param {string} id @param {string} name @param {number} x @param {number} y @param {string} col @param {boolean} done */
  const person = (id, name, x, y, col, done, tw = ((name.length + (done ? 2 : 0)) * 11.2 + 10)) => `<g class="hit" data-who="${esc(id)}" transform="translate(${x},${y})"><rect x="-26" y="-34" width="52" height="92" fill="transparent"/>` +
    `<circle cx="0" cy="-18" r="12" fill="#e9d6bd" stroke="#3a2c1e" stroke-width="1.5"/><path d="M-17,40 L-12,-4 Q0,-9 12,-4 L17,40 Z" fill="${col}" stroke="#3a2c1e" stroke-width="1.5"/>` +
    `<rect x="${-tw / 2}" y="44" width="${tw}" height="17" rx="3" fill="#fffaf0" stroke="#7a5a36" stroke-width="1"/><text x="0" y="56" font-size="11" text-anchor="middle" fill="#3a2c1e">${esc(name)}${done ? '・済' : ''}</text></g>`;
  /** 荷袋の絵（持ち手の長さ＝肩に掛けられるか・白い布が片方か両方かを、形で描き分ける。第1章の推理「エルゼはどこへ」。2026-12-01 サニー「写真みたいに推理部分をしてほしい、作り方同じにして」） @param {any} b @param {number} x @param {number} y @param {number} s */
  function bagSvg(b, x, y, s) {
    const g = [], ink = '#3a2c1e', cloth = '#a9865c', long = b.carry === 'shoulder', top = long ? -34 : -8;
    for (const hx of [-9, 9]) g.push(`<path d="M${hx - 5},14 C${hx - 9},${top} ${hx + 9},${top} ${hx + 5},14" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M${hx - 5},14 C${hx - 9},${top} ${hx + 9},${top} ${hx + 5},14" fill="none" stroke="#7a5a36" stroke-width="3" stroke-linecap="round"/>`);
    g.push(`<path d="M-21,14 Q-25,36 -22,54 Q0,62 22,54 Q25,36 21,14 Q0,9 -21,14 Z" fill="${cloth}" stroke="${ink}" stroke-width="1.6"/><path d="M-21,14 Q0,20 21,14" fill="none" stroke="${ink}" stroke-width="1.2"/><path d="M-14,26 Q-12,42 -14,52 M13,24 Q15,40 12,53" fill="none" stroke="#8a6a44" stroke-width="1"/>`);
    const knot = (/** @type {number} */ hx) => { const ky = long ? -22 : -1; return `<path d="M${hx - 3},${ky - 3} L${hx - 12},${ky - 9} L${hx - 9},${ky + 1} Z M${hx + 3},${ky - 3} L${hx + 12},${ky - 9} L${hx + 9},${ky + 1} Z" fill="#fbfaf4" stroke="${ink}" stroke-width="1"/><rect x="${hx - 4}" y="${ky - 5}" width="8" height="7" rx="2" fill="#fbfaf4" stroke="${ink}" stroke-width="1"/>`; };
    if (b.cloth === 'one' || b.cloth === 'both') g.push(knot(-9)); if (b.cloth === 'both') g.push(knot(9));
    return `<g transform="translate(${x},${y}) scale(${s})">${g.join('')}</g>`;
  }
  /** 答えの札の字（紙の札の上に、行を分けて書く。字は絵に焼きこまない） @param {string} t @param {number} x @param {number} y @param {number} w */
  const cardText = (t, x, y, w) => { const n = Math.max(6, Math.floor((w - 40) / 31)), ls = []; for (let i = 0; i < t.length; i += n) ls.push(t.slice(i, i + n)); return `<text x="${x + 22}" y="${y + 52}" font-size="29" fill="#3a2c1e">${ls.map((l, i) => `<tspan x="${x + 22}" dy="${i ? 36 : 0}">${esc(l)}</tspan>`).join('')}</text>`; };
  /* 組み立てる形（cur.build。2026-12-01 サニー「できあがってるものを選ぶんじゃなくてパズルみたいに組み合わせるとかは？」の試作）：
     下の板を「組み立て台」にして、部品（持ち手・白い布）を一つずつ選ぶと、左に荷袋の絵ができあがる。できた荷袋が sel になり、右の頁の「これにする」で答える。
     部品の絵はコードの絵（bagSvg）、できあがりは美術室の荷袋の絵（scene.objects の detail） */
  /** @type {Record<string, any>} */ let built = {};
  /* 地図の本（cur.map。第1章 v07 CH1-03E 2026-12-06）：placed＝札→場所、card＝選んでいる札、holding＝包みを持っている（オットーにさわると見せる）、keeperSay＝オットーの返事 */
  /** @type {Record<string, string>} */ let placed = {}; /** @type {string|null} */ let card = null; let holding = false; /** @type {string|null} */ let keeperSay = null;
  /* 新しく手に入った札（2026-12-06 自動改善）：札が手元に来た時刻。来てから 1.8 秒は、上から落ちてきて光る（描きなおしても動きが途中から続くよう、経った分だけ animation-delay を負に） */ /** @type {Record<string, number>} */ let gotAt = {};
  /** 「？」の印を消す時計 @type {any} */ let askT = 0;
  /** まだ話を聞いていない人がいたら、その人の頭の上に「？」を3秒ほど出す */
  /** @type {any} */ let askItemT = 0;
  /** まだ持ち主に見せていない包みに「？」と金のふち（3.2 秒） */
  function askItem() { if (!cur?.map?.item || F()['book.' + cur.id + '.shown'] || !F()['book.' + cur.id + '.heard.' + cur.map.item.from]) return; box.classList.add('bp-askitem'); clearTimeout(askItemT); askItemT = setTimeout(() => box.classList.remove('bp-askitem'), 3200); }
  /** @type {any} */ let askCardT = 0;
  /** まだ置いていない札をはずませて光らせる。手元に札がなければ、まだ聞いていない人・確かめていない物を光らせる */
  function askCard() { if (cur?.map && mapCards(cur, F()).some((/** @type {any} */ c) => !placed[c.id])) { box.classList.add('bp-askcard'); clearTimeout(askCardT); askCardT = setTimeout(() => box.classList.remove('bp-askcard'), 1900); } else { askWho(); askItem(); } }
  function askWho() { if (!cur || bookState(cur, F()).heard.length >= cur.witnesses.length) return; box.classList.add('bp-askwho'); clearTimeout(askT); askT = setTimeout(() => box.classList.remove('bp-askwho'), 3200); }
  /** いま吹き出しを出している人（talkBubbles の本。ほかの人をさわると入れかわる） @type {string|null} */ let spoke = null;
  const builtObj = () => (cur?.build && cur.build.parts.every((/** @type {any} */ p) => built[p.id] !== undefined) ? cur.objects.find((/** @type {any} */ o) => cur.build.parts.every((/** @type {any} */ p) => o[p.id] === built[p.id])) : null);
  /** @param {boolean} solved */
  function buildPanel(solved) {
    const S = cur.scene, B = cur.build, top = B.top || 505, ink = '#3a2c1e';
    const ans = solved ? cur.objects.find((/** @type {any} */ o) => o.id === cur.answer.target) : builtObj();
    const pick = /** @type {Record<string, any>} */ (solved ? Object.fromEntries(B.parts.map((/** @type {any} */ p) => [p.id, ans[p.id]])) : built);
    const g = [`<rect x="0" y="${top}" width="${S.w}" height="${S.h - top}" fill="#c78d52"/><rect x="14" y="${top + 12}" width="${S.w - 28}" height="${S.h - top - 26}" rx="10" fill="#d9a468" stroke="#7a4c28" stroke-width="4"/>`];
    /* できあがりの絵（左） */
    g.push(`<rect x="40" y="${top + 34}" width="290" height="${S.h - top - 70}" rx="10" fill="#f6efdf" stroke="${solved ? '#f2b33d' : '#7a5a36'}" stroke-width="${solved ? 10 : 3}"/>`);
    if (ans && S.objects[ans.id]?.detail) g.push(`<image href="${esc(S.objects[ans.id].detail)}" x="72" y="${top + 44}" width="226" height="282"/>`);
    else g.push(`<text x="185" y="${top + 215}" font-size="110" text-anchor="middle" fill="#c9b48e">？</text><text x="185" y="${top + 290}" font-size="34" text-anchor="middle" fill="#9a8468">${esc(B.empty || '部品を選ぼう')}</text>`);
    /* 部品の段（右）：段ごとに、選べる部品をならべる。選んだ部品は金のふち */
    B.parts.forEach((/** @type {any} */ p, /** @type {number} */ r) => {
      const y = top + 34 + r * 172, n = p.options.length, w = Math.floor((S.w - 400 - (n - 1) * 14) / n);
      g.push(`<text x="372" y="${y + 30}" font-size="38" fill="${ink}" font-weight="700">${esc(p.label)}</text>`);
      p.options.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
        const x = 372 + i * (w + 14), on = pick[p.id] === o.v;
        g.push(`<g class="${solved ? '' : 'hit'}${on ? ' sel' : ''}" ${solved ? '' : `data-part="${esc(p.id)}" data-v="${esc(String(o.v))}"`}><rect x="${x}" y="${y + 38}" width="${w}" height="118" rx="12" fill="${on ? '#fbe7b4' : '#fffaf0'}" stroke="${on ? '#e8a92a' : '#7a5a36'}" stroke-width="${on ? 7 : 2.5}"/>` +
          (o.img ? (o.crop ? `<svg x="${x + 6}" y="${y + 41}" width="112" height="112" viewBox="${esc(o.crop)}"><image href="${esc(o.img)}" width="192" height="192"/></svg><rect x="${x + 6}" y="${y + 41}" width="112" height="112" rx="14" fill="none" stroke="#7a4c28" stroke-width="3"/>` /* crop：見分ける所（結び目）だけを大きく */ : `<image href="${esc(o.img)}" x="${x + 6}" y="${y + 41}" width="112" height="112"/>`) /* 部品の絵（美術室）。無ければコードの線の絵 */ : bagSvg({ carry: 'hand', cloth: 'none', ...Object.fromEntries(B.parts.map((/** @type {any} */ q) => [q.id, q.id === p.id ? o.v : q.preview])) }, x + 58, y + 70, 1.55)) +
          `<text x="${x + (o.img ? 128 : 112)}" y="${y + 112}" font-size="42" fill="${ink}">${esc(o.label)}</text></g>`);
      });
    });
    return g.join('');
  }
  const smallScreen = () => typeof innerHeight === 'number' && (innerHeight <= 480 || innerWidth < 760);
  /** 札の言葉を、切れ目（、・が・を のあと）で2行に @param {string} t @returns {string[]} */
  const twoLines = (t) => { const s = String(t); if (s.length < 5) return [s]; const c = s.indexOf('、') + 1 || s.search(/[がを]/) + 1 || Math.ceil(s.length / 2); return c < s.length ? [s.slice(0, c), s.slice(c)] : [s]; };
  /** 地図の板（下の台）：上に手に入った札、下に町の地図と4つの場所。解けたら逃げた道を描く @param {boolean} solved */
  function mapPanel(solved) {
    const ph = smallScreen(); /* スマホ横では台が 340px ほどに縮み、札の字が 8px だった。札は2行にして字を約 10.5px に、場所の名前も大きく（2026-12-09 自動改善） */
    const S = cur.scene, M = cur.map, top = M.top || 425, ink = '#3a2c1e', got = mapCards(cur, F()), spots = /** @type {any[]} */ (M.spots), at = (/** @type {string} */ id) => spots.find((p) => p.id === id);
    const shown = !!F()['book.' + cur.id + '.shown'], hasItem = M.item && F()['book.' + cur.id + '.heard.' + M.item.from];
    const MB = M.board; /* 地図台の絵（美術室 v03。羊皮紙・枠・道・西門の印が描いてある）があれば、それを貼る。無い本はコードで描く */
    const g = MB ? [`<image href="${esc(MB)}" x="0" y="${top}" width="${S.w}" height="${S.h - top}"/>`] : [`<rect x="0" y="${top}" width="${S.w}" height="${S.h - top}" fill="#c78d52"/><rect x="14" y="${top + 10}" width="${S.w - 28}" height="${S.h - top - 22}" rx="10" fill="#d9a468" stroke="#7a4c28" stroke-width="4"/>`];
    /* 地図（羊皮紙）：道は細い線、場所は札を置く枠 */
    const my = top + 112; if (!MB) g.push(`<rect x="34" y="${my}" width="${S.w - 68}" height="${S.h - my - 26}" rx="12" fill="#f3e6c8" stroke="#8a6a44" stroke-width="3"/>`);
    const c = (/** @type {any} */ p) => [p.x + p.w / 2, p.y + p.h / 2];
    if (!MB) g.push(`<polyline points="${spots.map((p) => c(p).join(',')).join(' ')}" fill="none" stroke="#c9b48e" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`);
    const pl = solved ? Object.fromEntries(M.cards.map((/** @type {any} */ x) => [x.id, x.at])) : placed; /* 解けたあと（開きなおした時も）は、正しい場所に札を出す */
    for (const p of spots) { const here = Object.keys(pl).find((k) => pl[k] === p.id), cd = here && M.cards.find((/** @type {any} */ x) => x.id === here);
      g.push(`<g class="${solved ? '' : 'hit'}${card && !solved ? ' bp-drop' : ''}" ${solved ? '' : `data-spot="${esc(p.id)}"`}><rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="12" fill="${cd ? '#fffaf0' : MB ? 'transparent' : 'rgba(255,250,240,.55)'}" stroke="${MB && !cd ? (card && !solved ? '#e8a92a' : 'none') : p.gate ? '#5a4632' : '#8a6a44'}" stroke-width="${p.gate ? 6 : 3}" stroke-dasharray="${cd ? '' : '10 8'}"/>` +
        (p.gate && !MB ? `<path d="M${p.x + 14},${p.y + p.h - 8} L${p.x + 14},${p.y + 30} Q${p.x + 40},${p.y + 4} ${p.x + 66},${p.y + 30} L${p.x + 66},${p.y + p.h - 8}" fill="none" stroke="#5a4632" stroke-width="7"/>` : '') /* 門は、門の形の印と太い枠（門の前の通りと見分ける） */ +
        `<text x="${p.x + p.w / 2 + (p.gate ? 30 : 0)}" y="${p.y + (ph ? (cd ? 34 : 42) : 30)}" font-size="${ph ? 34 : 26}" font-weight="700" text-anchor="middle" fill="${ink}">${esc(p.label)}</text>` +
        (cd ? `<g ${solved ? '' : `data-card="${esc(cd.id)}"`}>${cardSvg(cd, p.x + 8, p.y + (ph && String(cd.text).length <= 10 ? 42 : 38), p.w - 16, 0, ph ? (String(cd.text).length <= 10 ? 33 : 30) : 25, ph && String(cd.text).length <= 10)}</g>` : `<text x="${p.x + p.w / 2 + (p.gate ? 30 : 0)}" y="${p.y + (ph ? 92 : 72)}" font-size="${ph ? 30 : 22}" text-anchor="middle" fill="#9a8468">${card && !solved ? 'ここに置く' : ph ? 'あいている' : '（あいている）'}</text>`) + '</g>'); }
    /* 逃げた道（自動で描く。線を引かせない）：札の順（南門前→広場→西門前→西門）に、枠と枠のあいだを赤い矢印で。枠の上には重ねない */
    if (solved) { const order = M.cards.map((/** @type {any} */ x) => at(x.at)), edge = (/** @type {any} */ p, /** @type {number} */ dx, /** @type {number} */ dy) => Math.min(Math.abs(dx) ? (p.w / 2 + 6) / Math.abs(dx) : 9, Math.abs(dy) ? (p.h / 2 + 6) / Math.abs(dy) : 9);
      g.push('<defs><marker id="bp-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#b0392a"/></marker></defs>');
      for (let i = 0; i + 1 < order.length; i++) { const A = order[i], B = order[i + 1]; if (!A || !B) continue; const [ax, ay] = c(A), [bx, by] = c(B), dx = bx - ax, dy = by - ay, t0 = edge(A, dx, dy), t1 = 1 - edge(B, dx, dy); if (t1 <= t0) continue;
        g.push(`<line class="bp-route" x1="${ax + dx * t0}" y1="${ay + dy * t0}" x2="${ax + dx * t1}" y2="${ay + dy * t1}" stroke="#b0392a" stroke-width="10" stroke-linecap="round" marker-end="url(#bp-arrow)"/>`); }
      /* 逃げた順の番号（2026-12-06 自動改善）：枠と枠のあいだが近く、矢印が短くて順が読みにくい。枠の右上に赤い丸の 1〜4 */
      order.forEach((/** @type {any} */ p, /** @type {number} */ k) => { if (p) g.push(`<g class="bp-order" aria-hidden="true"><circle cx="${p.x + p.w + (ph ? 12 : -6)}" cy="${p.y + (ph ? -4 : 6)}" r="24" fill="#b0392a" stroke="#fffaf0" stroke-width="4"/><text x="${p.x + p.w + (ph ? 12 : -6)}" y="${p.y + (ph ? 6 : 16)}" font-size="28" font-weight="700" text-anchor="middle" fill="#fffaf0">${k + 1}</text></g>`); }); }
    /* 手元の札（まだ置いていない札）と、拾った包み */
    const hand = got.filter((/** @type {any} */ x) => !pl[x.id]);
    /* 手元の札：包みの左までに札の数だけ並べ、どの札も2行に入る字の大きさに（2026-12-06：長い札「人質を連れた男が、西門を出たらしい」が3行になって包みと地図にかかっていた） */
    const right = (M.item?.rect?.[0] ?? S.w - 34) - 12, area = right - 34 - Math.max(0, hand.length - 1) * 10;
    /* 札ごとに幅を変える：短い札は1行、長い札は2行。みんな同じ字の大きさで、包みの左に入るいちばん大きな字にする */
    let fs = ph ? 38 : 31, ws = /** @type {number[]} */ ([]);
    for (; fs >= 18; fs--) { const u = fs + 1.5; ws = hand.map((/** @type {any} */ x) => { const n = String(x.text).length, one = n * u + 24; if (ph) return Math.ceil(Math.max(...twoLines(x.text).map((l) => l.length)) * u + 24); return Math.ceil(one <= 300 ? one : Math.ceil(n / 2) * u + 24); }); if (ws.reduce((a, b) => a + b, 0) <= area) break; }
    let hx = 34; const now = performance.now(); hand.forEach((/** @type {any} */ x, /** @type {number} */ k) => { if (!(x.id in gotAt)) gotAt[x.id] = now; const age = now - gotAt[x.id], fresh = age < 1800;
      g.push(`<g class="hit${card === x.id ? ' sel' : ''}${fresh ? ' bp-fresh' : ''}"${fresh ? ` style="animation-delay:${-Math.round(age)}ms"` : ''} data-card="${esc(x.id)}">${cardSvg(x, hx, top + (ph ? 8 : 14), ws[k], card === x.id ? 1 : 0, fs, ph)}</g>`); hx += ws[k] + 10; });
    if (!got.length) g.push(`<text x="60" y="${top + 74}" font-size="${ph ? 42 : 26}" fill="#5a3a22">${esc(M.empty)}</text>`);
    /* 包みは札と同じ紙の枠に入れない（2026-12-10 サニー「包みが札に見えて紛らわしい」）：絵をそのまま置いて足もとに影。持っている間は金の丸い光 */
    if (hasItem) { const [ix, iy, iw] = M.item.rect; g.push(`<g class="bp-item ${shown || solved ? '' : 'hit'}${holding ? ' sel' : ''}" ${shown || solved ? '' : 'data-item="1"'}><rect class="bp-hitbox" x="${ix}" y="${iy}" width="${iw}" height="${iw + 34}" fill="transparent"/><ellipse class="bp-glow" cx="${ix + iw / 2}" cy="${iy + iw * 0.52}" rx="${iw * 0.52}" ry="${iw * 0.46}" fill="${holding ? 'rgba(251,231,180,.75)' : 'none'}" stroke="${holding ? '#e8a92a' : 'none'}" stroke-width="6"/><ellipse cx="${ix + iw / 2}" cy="${iy + iw * 0.86}" rx="${iw * 0.36}" ry="${iw * 0.08}" fill="rgba(60,40,20,.28)"/><image href="${esc(M.item.img)}" x="${ix + 2}" y="${iy}" width="${iw - 4}" height="${iw - 4}"/><text x="${ix + iw / 2}" y="${iy + iw + 22}" font-size="${ph ? 36 : 20}" text-anchor="middle" fill="${ink}">${esc(ph ? M.item.short || M.item.label : shown ? M.item.known : M.item.label)}</text>${shown || solved ? '' : `<g class="bp-q bp-qi" aria-hidden="true"><circle cx="${ix + iw - 4}" cy="${iy + 4}" r="24" fill="#fffaf0" stroke="#a5462c" stroke-width="5"/><text x="${ix + iw - 4}" y="${iy + 19}" font-size="36" font-weight="700" text-anchor="middle" fill="#a5462c">？</text></g>`}</g>`); }
    return g.join('');
  }
  /** 出来事の札（紙の札に字） @param {any} x @param {number} px @param {number} py @param {number} w @param {number} on @param {number} fs @param {boolean} two 言葉の切れ目で2行に */
  function cardSvg(x, px, py, w, on, fs = 23, two = false) { const n = Math.max(5, Math.floor((w - 24) / (fs + 1.5))), t = String(x.text), ls = two ? twoLines(t) : []; if (!two) for (let i = 0; i < t.length; i += n) ls.push(t.slice(i, i + n));
    return `<rect x="${px}" y="${py}" width="${w}" height="${two ? 14 + ls.length * (fs + 5) : Math.max(fs * 3, 22 + ls.length * (fs + 5))}" rx="8" fill="${on ? '#fbe7b4' : '#fffdf6'}" stroke="${on ? '#e8a92a' : '#7a5a36'}" stroke-width="${on ? 6 : 2}"/><text x="${px + 12}" y="${py + fs + (two ? 4 : 11)}" font-size="${fs}" fill="#3a2c1e">${ls.map((l, i) => `<tspan x="${px + 12}" dy="${i ? fs + 5 : 0}">${esc(l)}</tspan>`).join('')}</text>`; }
  /** 本物の場面の絵（美術・演出室の絵と位置表）：絵をページに貼り、位置表の触れる範囲を重ねる。名札・番号は字で重ねる（絵には焼きこまない） */
  function artScene() {
    const S = cur.scene, s = bookState(cur, F()), heard = new Set(s.heard.map((w) => w.id));
    const names = /** @type {Record<string, string>} */ ({ keeper: cur.opening.who, ...Object.fromEntries(cur.witnesses.map((/** @type {any} */ w) => [w.id, w.tag || w.who])) }); /* 名札は短い呼び名があればそれ（となりと重ならないように） */
    const tagK = smallScreen() ? 1.45 : 1; /* スマホ横では絵が 340px ほどに縮み、名札の字が 8px になっていた。字を大きく（1.45 倍で約 11.5px）。2026-12-04 */
    const tag = (/** @type {number} */ cx, /** @type {number} */ y, /** @type {string} */ t, maxW = 0) => { let fs = 28 * tagK, ls = [t]; const fit = (/** @type {string[]} */ a) => (maxW ? Math.min(fs, (maxW - 26) / Math.max(...a.map((l) => l.length)) / 1.07) : fs);
      if (fit(ls) < fs * 0.85 || /・(済|見つけた)$/.test(t)) ls = splitTag(t); /* 「済」の札は、幅に入っても下の行へ（2026-12-05 自動改善：幅しだいで「窓口の人・済」と「配達の子／済」が並んで、そろっていなかった） */ /* 置ける幅に入らない長い名札（持ち主の女の子など）は、字を小さくするより2行に折る（2026-12-04） */
      fs = Math.max(26, fit(ls)); const w = Math.max(...ls.map((l) => l.length)) * fs * 1.07 + 26, lh = Math.round(fs * 1.2), th = Math.round(fs * 0.3 + lh * ls.length), ty = y + 40 - th; /* 下のはしは前と同じ所 */
      cx = Math.max(w / 2 + 4, Math.min(S.w - w / 2 - 4, cx)); /* 絵のはしで名札が切れないように（2026-12-06 自動改善：右はしの門番の「門番・見つけた」が絵の外へはみ出して切れていた） */
      return `<rect x="${cx - w / 2}" y="${ty}" width="${w}" height="${th}" rx="8" fill="rgba(255,250,240,.92)" stroke="#7a5a36" stroke-width="2"/><text x="${cx}" y="${ty + Math.round(fs * 1.0)}" font-size="${Math.round(fs)}" text-anchor="middle" fill="#3a2c1e">${ls.map((l, k) => `<tspan x="${cx}" dy="${k ? lh : 0}">${esc(l)}</tspan>`).join('')}</text>`; };
    const ppl = Object.entries(S.people).map(([id, r]) => { const [x, y, w, h] = /** @type {number[]} */ (r); const done = heard.has(id), hid = !!cur.witnesses.find((/** @type {any} */ w) => w.id === id)?.hidden; /* 見つけたかくれた人の名札は、頭の上に（2026-12-06 自動改善：遠くに小さく描かれた門番の体を、名札がかくしていた） */ /* hidden：かくれた手がかり（名札も光もなし。絵の中をさわって見つける。2026-12-01 サニー「盆は名札とか無しであってタップして、手がかりを見つける」） */
      if (hid && !done) return `<g class="bp-hidden" data-who="${esc(id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="transparent"/></g>`;
      return `<g class="hit${!done && id !== 'keeper' && !s.solved ? ' bp-new' : ''}" data-who="${esc(id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="transparent"/>${tag(x + w / 2, hid ? y - (tagK > 1 && !(cur.map && s.solved) ? 100 : 46) : y + h - 48, names[id] + (done && !(cur.map && s.solved) /* 解けたあとは名前だけ（「済」で顔や体をかくさない。2026-12-09 自動改善） */ ? (hid ? '・見つけた' : '・済') : ''), hid && tagK > 1 ? Math.max(w + 20, 180) : w + 20)}${!done && id !== 'keeper' && !s.solved ? `<g class="bp-q" aria-hidden="true"><circle cx="${x + w / 2}" cy="${y + 34}" r="30" fill="#fffaf0" stroke="#a5462c" stroke-width="5"/><text x="${x + w / 2}" y="${y + 50}" font-size="44" font-weight="700" text-anchor="middle" fill="#a5462c">？</text></g>` : ''}</g>`; }).join(''); /* bp-q：足りない返事の時、まだ聞いていない人の頭の上に「？」が出る（2026-12-02 だれに聞けばよいかを絵で） */
    const drawn = (/** @type {any} */ o, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => S.objects[o.id]?.svg ? objSvg(o, x + w / 2, y + h * 0.36, w / 70) : ''; /* 絵に物が描かれていない本：コードの絵を重ねる */
    if (cur.map) return `<svg viewBox="0 0 ${S.w} ${S.h}" class="bp-scene" aria-label="場面の絵"><image href="${esc(S.image)}" x="0" y="0" width="${S.w}" height="${S.h}"/>${ppl}${mapPanel(s.solved)}</svg>`;
    if (cur.build) return `<svg viewBox="0 0 ${S.w} ${S.h}" class="bp-scene" aria-label="場面の絵"><image href="${esc(S.image)}" x="0" y="0" width="${S.w}" height="${S.h}"/>${ppl}${buildPanel(s.solved)}</svg>`;
    const objs = cur.objects.map((/** @type {any} */ o) => { const r = S.objects[o.id]?.rect; if (!r) return ''; const [x, y, w, h] = r; const on = sel === o.id && !s.solved;
      if (s.solved) return o.id === cur.answer.target ? `<g class="bp-win"><rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="16" fill="none" stroke="#f2b33d" stroke-width="12" filter="url(#bp-glow)"/>${drawn(o, x, y, w, h)}${o.text ? cardText(o.text, x, y, w) : tag(x + w / 2, y + h - 34, o.label, w + 20)}</g>` : `${drawn(o, x, y, w, h)}<rect class="bp-dim" x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="rgba(246,239,223,.55)"/>`; // 解けたら：正解に金のふち、ほかは薄く（2026-11-30）
      return `<g class="hit${on ? ' sel' : ''}" data-key="${esc(o.id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on ? 'rgba(255,240,200,.30)' : 'transparent'}" stroke="${on ? '#fff2c4' : 'none'}" stroke-width="9"/>${drawn(o, x, y, w, h)}${o.text ? cardText(o.text, x, y, w) : tag(x + w / 2, y + h - 34, o.label, w + 20)}</g>`; }).join('');
    return `<svg viewBox="0 0 ${S.w} ${S.h}" class="bp-scene" aria-label="場面の絵">${s.solved ? '<defs><filter id="bp-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' : ''}<image href="${esc(S.image)}" x="0" y="0" width="${S.w}" height="${S.h}"/>${ppl}${objs}</svg>`;
  }
  /* 吹き出し（cur.talkBubbles。2026-12-02 サニー「それぞれをタップすると吹き出しでセリフが出て、他の人をタップすると前の人は消えてその人のセリフが見えるみたいにして欲しい」）：
     さわった人の言葉を、絵の中のその人から出る吹き出しで見せる。一度に一人だけ。右の頁には証言をならべない（開いた時に、前に聞いた話がはじめから出ない） */
  function talkBubble() {
    if (!cur?.scene || !spoke) return ''; /* 2026-12-02：本棚の本でも、さわった人から吹き出しが出る（聞いた話の表は右の頁に残る。talkBubbles の本は表を出さない） */
    const S = cur.scene, r = S.people[spoke]; if (!r) return '';
    const w = spoke === 'keeper' ? { who: cur.opening.who, text: keeperSay || cur.opening.text } : cur.witnesses.find((/** @type {any} */ x) => x.id === spoke); if (!w) return '';
    const cx = (r[0] + r[2] / 2) / S.w * 100, top = (r[1] + r[3] * 0.7) / S.h * 100; /* その人の胸のあたりから下へ。顔はかくさない（2026-12-02 絵の下はしに合わせて上へのばす形も試したが、顔がかくれて、だれの言葉か分からなくなったのでやめた） */
    return `<div class="bp-talk${String(w.text).length > 50 ? ' long' : ''}${cx > 55 ? ' right' : ''}" data-head="${((r[1] + r[3] * 0.45) / S.h * 100).toFixed(1)}" style="top:${top.toFixed(1)}%;--tail:${cx.toFixed(1)}%"><b>${esc(w.who)}</b>${markKeys(esc(w.text), cur.keywords)}</div>`;
  }
  function scene() {
    if (cur.scene) return artScene();
    const s = bookState(cur, F()), heard = new Set(s.heard.map((w) => w.id));
    const keys = cur.objects.map((k, i) => { const x = 62 + i * 55, y = 200; if (s.solved) return `<g class="${k.id === cur.answer.target ? 'bp-win' : 'bp-dim'}">${k.id === cur.answer.target ? `<rect x="${x - 26}" y="${y - 36}" width="52" height="100" rx="5" fill="rgba(255,214,120,.25)" stroke="#d9a441" stroke-width="3"/>` : ''}${objSvg(k, x, y, 0.9)}<text x="${x}" y="${y + 64}" font-size="11.5" text-anchor="middle" fill="#3a2c1e">${esc(k.label)}</text></g>`; return `<g class="hit${sel === k.id ? ' sel' : ''}" data-key="${esc(k.id)}"><rect x="${x - 24}" y="${y - 34}" width="48" height="96" rx="4" fill="${sel === k.id ? 'rgba(201,162,94,.35)' : 'transparent'}"/>${objSvg(k, x, y, 0.9)}<text x="${x}" y="${y + 64}" font-size="11.5" text-anchor="middle" fill="#3a2c1e">${esc(k.label)}</text></g>`; }).join('');
    const four = cur.witnesses.length >= 4, PX = four ? [48, 128, 288, 365] : [60, 290, 350], PY = four ? [74, 98, 64, 98] : [74, 64, 98]; /* 証言が四人の本（猫の見張り帳）は並びを詰める。名札が重ならない位置（2026-11-30） */
    const ppl = [person('keeper', cur.opening.who, 205, 70, '#6a7a8a', false), ...cur.witnesses.map((/** @type {any} */ w, i) => w.kind === 'thing' ? thing(w.id, w.tag || w.who, 150, 96, heard.has(w.id)) /* 持ち物は持ち主（左はし）のそばに */ : w.kind === 'far' ? far(w.id, w.tag || w.who, PX[i], PY[i], heard.has(w.id)) : person(w.id, w.tag || w.who, PX[i], PY[i], ['#8a6a4a', '#5a6a4a', '#7a5a6a', '#6a6a7a'][i], heard.has(w.id)))].join('');
    return `<svg viewBox="0 0 400 300" class="bp-scene" aria-label="場面の絵（仮）"><rect width="400" height="300" fill="#efe3c8"/>` +
      `<rect x="20" y="150" width="360" height="120" rx="6" fill="#c9a77a" stroke="#7a5a36" stroke-width="2"/><rect x="28" y="158" width="344" height="104" rx="4" fill="#b8956a" opacity=".5"/>` +
      `<text x="${four ? 258 : 200}" y="146" font-size="10" text-anchor="middle" fill="#7a5a36">${esc(cur.shelf || '')}</text>${ppl}${keys}</svg>`;
  }
  /** せりふにかぎかっこを付ける（文がもう「」で始まっていれば重ねない。物語の本の証言は、文の中に「」がある） @param {string} t */
  /* 聞いた話の表：話した人の顔を、場面の絵から小さく切り出して行の頭に出す（2026-12-02。だれの言葉かを絵で。新しい絵は足さない） */
  const faceOf = (/** @type {string} */ id) => { const S = cur?.scene, q = S?.people?.[id]; if (!S?.image || !q) return ''; const D = 30, fw = q[2] * 0.62, k = D / fw, x = (q[0] + q[2] / 2 - fw / 2) * k, y = (q[1] + q[3] * 0.04) * k; return `<i class="bp-face" aria-hidden="true" style="background-image:url(${esc(S.image)});background-size:${(S.w * k).toFixed(1)}px auto;background-position:-${x.toFixed(1)}px -${y.toFixed(1)}px"></i>`; };
  /** 話を聞く人の顔をならべる。まだの人はうすい（だれが残っているかを絵で。2026-12-02） @param {any} s @param {any[]} ppl */
  const whoRow = (s, ppl) => `<span class="bp-who" aria-hidden="true">${ppl.map((w) => faceOf(w.id).replace('class="bp-face"', `class="bp-face${s.heard.some((/** @type {any} */ h) => h.id === w.id) ? '' : ' off'}"`)).join('')}</span>`;
  const quote = (t) => (t.startsWith('「') ? t : '「' + t + '」');
  const BEST = (/** @type {string} */ id) => 'sr-book-best-' + id, store = /** @type {any} */ (window).SR_RECORD_STORE || null;
  /** 解けた時の点を出し、いちばんの記録を残す @param {boolean} guessed */
  function scoreIt(guessed) {
    result = mysteryScore({ hints: hint + 1, misses, guessed }); const old = Number(store?.getItem(BEST(cur.id)) || 0);
    result.best = Math.max(old, result.score); result.newBest = result.score > old; result.hints = hint + 1; result.misses = misses;
    onSolved?.(result); /* 推理成功の音（2026-12-06 サニー「推理成功の音が欲しい」） */
    if (result.newBest) try { store?.setItem(BEST(cur.id), String(result.score)); } catch (e) { /* 記録できなくても遊べる */ }
  }
  const scoreLine = () => { const best = Number(store?.getItem(BEST(cur.id)) || 0); if (!result && !best) return '';
    return result ? `<p class="bp-score"><span>推理の点</span><b>${result.score}</b><small>点</small><i class="bp-rank t${result.tier}">${result.rank}</i><em>ヒント ${result.hints}・まちがい ${result.misses}　${result.newBest ? 'いちばんの記録！' : 'いちばん ' + result.best + '点'}</em></p>`
      : `<p class="bp-score"><span>いちばんの記録</span><b>${best}</b><small>点</small></p>`; };
  /** 地図の本の右の頁 */
  function mapSide() {
    const s = bookState(cur, F()), M = cur.map, ppl = cur.witnesses, pHeard = s.heard.length, n = Object.keys(placed).length;
    if (s.solved) return `<p class="bp-say bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub">${esc(M.solvedSay)}</span></p>` + scoreLine() + `<div class="bp-foot"><span class="bp-seal deduce" aria-hidden="true"><i>推理<br>成功</i></span><button type="button" class="go" data-bp="close">${cur.after && !F()['book.' + cur.id + '.afterRead'] ? 'つづきへ' : '本を閉じる'}</button></div>`;
    const step = holding ? M.holdSay : card ? M.cardSay : '';
    return `<p class="bp-rule">${esc(M.rule)}</p><p class="bp-rest">${pHeard >= ppl.length ? '' : esc(cur.talkRest) + '　' /* 全員に聞いたあとは「話を聞こう」を出さない（779-760） */}<small class="bp-count${pHeard >= ppl.length ? ' all' : ''}">${esc(cur.heardWord || '聞いた話')} ${pHeard}／${ppl.length}</small>${whoRow(s, ppl.filter((/** @type {any} */ w) => !w.hidden || s.heard.some((/** @type {any} */ h) => h.id === w.id)))}</p>` +
      (step ? `<p class="bp-line">${esc(step)}</p>` : '') + `<p class="bp-rest">札 ${n}／${M.cards.length} を置いた</p>` +
      (say ? `<p class="bp-say bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub">${esc(say)}</span></p>` : '') +
      `<div class="bp-foot"><button type="button" data-bp="hint">ヒント</button><button type="button" data-bp="close">閉じる</button><button type="button" class="go" data-bp="answer"${n < M.cards.length ? ' aria-disabled="true"' : ''}>答える</button></div><p class="bp-keys">${keyHint('キー：矢印でえらぶ・Enter 決める・H ヒント・Esc 閉じる', '十字でえらぶ　[A] 決める　[B] 閉じる')}</p>`;
  }
  function side() {
    if (cur.map) return mapSide();
    const s = bookState(cur, F());
    if (s.solved) {
      const k = cur.objects.find((/** @type {any} */ o) => o.id === cur.answer.target);
      const why = cur.answer.requiredClues.map((/** @type {string} */ c) => { const w = cur.witnesses.find((/** @type {any} */ x) => x.clue === c); const late = !s.heard.some((/** @type {any} */ x) => x.clue === c) ? '<em class="bp-late">あとで分かった</em>' : ''; if (!cur.traits[c]) return `<li class="bp-heard">${w ? faceOf(w.id) : ''}<span>${late}<small>${esc(w?.tag || w?.who)}　${markKeys(esc(w?.text), cur.keywords)}</small></span></li>`; const ok = fits(cur, k, c), T = cur.traits[c], part = cur.build?.parts.find((/** @type {any} */ p) => p.id === T.field)?.options.find((/** @type {any} */ o) => o.v === T.value); return `<li class="bp-heard${ok ? '' : ' bp-miss'}">${w ? faceOf(w.id) : ''}<span>${late}${part?.img ? `<img class="bp-trait" src="${esc(part.img)}" alt="">` : ''}${esc(T.label)}${ok ? '<em class="bp-yn y">合う</em>' : '<em class="bp-yn n">思いちがい</em>'}<br><small>（${esc(w?.who)}${quote(markKeys(esc(T.point || w?.text), cur.keywords))}）</small></span></li>`; /* 特徴の部品の絵と、決め手になった一文だけ（point。話の全文は長くて読まれない。2026-12-05） */ /* ふりかえりの行にも、話した人の顔（2026-12-02） */ }).join('');
      return `<p class="bp-line"><b>${esc(cur.ending.who)}</b>「${esc(cur.ending.text)}」</p><h3>${cur.ruleLabel === '推理' ? '推理のふりかえり' : 'ふりかえり'}：${esc(cur.build ? cur.build.parts.map((/** @type {any} */ p) => p.options.find((/** @type {any} */ o) => o.v === k?.[p.id])?.label || '').join('・') : k?.text || k?.label)}</h3><ul class="bp-list">${why}</ul>` + scoreLine() +
        (cur.skill ? `<div class="bp-skill"><b>${esc(String(cur.skill.name).replace(/（仮）$/, ''))}</b>を覚えた<br><small>${esc(cur.skill.learning)}</small></div>` : '') + `<div class="bp-foot"><span class="bp-seal${F()['book.' + cur.id + '.guessed'] ? ' guess' : ''}${cur.ruleLabel === '推理' && !F()['book.' + cur.id + '.guessed'] ? ' deduce' : ''}" aria-hidden="true"><i>${F()['book.' + cur.id + '.guessed'] ? '当たり' : cur.ruleLabel === '推理' ? '推理<br>成功' : '解けた'}</i></span>${cur.story ? '' : '<button type="button" data-bp="again">はじめから読む</button>'}<button type="button" class="go" data-bp="close">${cur.after && !F()['book.' + cur.id + '.afterRead'] ? 'つづきへ' : '本を閉じる'}</button></div>`;
    }
    const ppl = cur.witnesses.filter((/** @type {any} */ w) => w.kind !== 'thing'), pHeard = s.heard.filter((/** @type {any} */ w) => w.kind !== 'thing').length;
    /* なぞの表（asks）：この本で解くことを、できた順に印を付けて見せる（2026-12-01 サニー「盆を見る必要性は今感じられない」→ 盆で分かることを、なぞの一つにする） */
    const asks = cur.asks ? `<ul class="bp-asks">${cur.asks.map((/** @type {any} */ a) => { const ok = s.solved || s.heard.some((/** @type {any} */ w) => w.id === a.need); return `<li class="${ok ? 'ok' : ''}"><i>${ok ? '解けた' : 'なぞ'}</i><span>${esc(a.q)}${ok && a.a ? `<b>　→ ${esc(a.a)}</b>` : ''}</span></li>`; }).join('')}</ul>` : '';
    const talk = `<p class="bp-line"><b>${esc(cur.opening.who)}</b>「${esc(cur.opening.text)}」</p>` + (cur.rule ? `<p class="bp-rule">${esc(cur.ruleLabel || '決まり')}：${esc(cur.rule)}</p>` : '') /* 物語の謎は「推理：」（2026-12-05 サニー「組み立てるじゃなくて…推理ゲーム感を出そう」） */ + asks + (cur.talkBubbles ? `<p class="bp-rest">${esc(cur.talkRest || '絵の中の人にさわると、話が聞ける。')}　<small class="bp-count${pHeard >= ppl.length ? ' all' : ''}">${esc(cur.heardWord || '聞いた話')} ${pHeard}／${ppl.length}</small>${whoRow(s, ppl)}</p>` /* 話を聞く人の顔をならべる。まだの人はうすい（だれが残っているかを絵で。2026-12-02） */ : s.heard.length ? `<h3>聞いた話 <small class="bp-count${pHeard >= ppl.length ? ' all' : ''}">${pHeard}／${ppl.length}${pHeard >= ppl.length ? '　そろった' : ''}</small>${pHeard < ppl.length ? whoRow(s, ppl) : ''}</h3><ul class="bp-list">${s.heard.filter((w) => w.kind !== 'thing').map((w) => `<li class="bp-heard">${faceOf(w.id)}<span><b>${esc(w.who)}</b>${quote(markKeys(esc(w.text), cur.keywords))}</span></li>`).join('')}</ul>${s.heard.some((w) => w.kind === 'thing') ? `<h3>見つけた物</h3><ul class="bp-list">${s.heard.filter((w) => w.kind === 'thing').map((w) => `<li><b>${esc(w.tag || w.who)}</b>　${markKeys(esc(w.text), cur.keywords)}</li>`).join('')}</ul>` : ''}` : `<p class="bp-rest">${esc(cur.talkRest || '絵の中の人にさわると、話が聞ける。')}</p>`);
    const k = sel && cur.objects.find((/** @type {any} */ o) => o.id === sel);
    const th = !k && seen && cur.scene?.things?.[seen] ? cur.witnesses.find((/** @type {any} */ w) => w.id === seen) : null; /* 物の手がかりを大きく（帽子帳のかばん） */
    const thing = th ? `<h3>${esc(th.tag || th.who)}</h3><div class="bp-zoom"><img class="bp-detail" src="${esc(cur.scene.things[seen])}" alt=""><p class="bp-line">${markKeys(esc(th.text), cur.keywords)}</p></div>` : '';
    const zoom = k && cur.build ? `<h3>${esc(cur.build.made || '推理した物')}</h3><div class="bp-zoom">${cur.scene?.objects?.[k.id]?.detail ? `<img class="bp-detail" src="${esc(cur.scene.objects[k.id].detail)}" alt="">` : ''}<p class="bp-line">${cur.build.parts.map((/** @type {any} */ p) => esc(p.label) + '：' + esc(p.options.find((/** @type {any} */ o) => o.v === k[p.id])?.label || '')).join('／')}</p></div><div class="bp-foot"><button type="button" class="go" data-bp="choose">これにする</button></div>` : k && k.text ? `<h3>${esc(k.label)}</h3><p class="bp-line">${esc(k.text)}</p><div class="bp-foot"><button type="button" class="go" data-bp="choose">これにする</button></div>` : k ? `<h3>${esc(k.label)}</h3><div class="bp-zoom">${cur.scene?.objects?.[k.id]?.detail ? `<img class="bp-detail" src="${esc(cur.scene.objects[k.id].detail)}" alt="">` : `<svg viewBox="-40 -40 80 120">${objSvg(k, 0, 0, 1)}</svg>`}<ul class="bp-list">` +
      (cur.story ? '' : Object.keys(cur.traits).map((c) => !s.heard.some((/** @type {any} */ h) => h.clue === c) ? '<li class="bp-rest">？</li>' /* まだ聞いていない手がかりは先に見せない（779-761） */ : `<li><span>${esc(cur.traits[c].label)}</span>${fits(cur, k, c) ? '<em class="bp-yn y">はい</em>' : '<em class="bp-yn n">いいえ</em>'}</li>` /* はい＝緑の丸つきの札、いいえ＝灰色のばつつきの札（色と形で分かる。2026-12-02 前は字だけ） */).join('')) /* 物語の本では出さない：自分の目で見くらべる（サニー「謎解き感がない」） */ + `</ul></div><div class="bp-foot"><button type="button" class="go" data-bp="choose">これにする</button></div>` : `<p class="bp-rest">${cur.build ? esc(cur.build.rest || '下の台で、話に合う特徴を選んで推理しよう。') : bookState(cur, F()).heard.length >= cur.witnesses.length ? '手がかりがそろった。' + esc(cur.objWord || (cur.draw === 'letters' ? '手紙' : '鍵')) + 'にさわって、話に合うものを選ぼう。' : esc(cur.objWord || (cur.draw === 'letters' ? '手紙' : '鍵')) + 'にさわると、大きく見られる。'}</p>`;
    return talk + thing + zoom + (say ? `<p class="bp-say bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub">${esc(say)}</span></p>` /* 返事（ちがう・まだ足りない）も、ライオンの顔つきの吹き出しで（2026-12-02。どれも「〜してみよう」と案内する言葉。出た時に小さくゆれて目に入る） */ : '') + (hint >= 0 ? `<p class="bp-hint"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="bp-hintbub"><small>ヒント ${hint % cur.hints.length + 1}／${cur.hints.length}</small>${esc(cur.hints[hint % cur.hints.length])}</span></p>` /* ヒントはライオンが吹き出しで言う（2026-12-02。前は字の行。ミニゲームの説明と同じ顔） */ : '') /* 何番目のヒントか（2026-11-30。最後まで見たら、また1から） */ +
      '<div class="bp-foot"><button type="button" data-bp="hint">' + (hint >= 0 ? 'つぎのヒント' : 'ヒント') + '</button><button type="button" data-bp="close">閉じる</button></div><p class="bp-keys">' + keyHint('キー：矢印でえらぶ・Enter 決める・H ヒント・Esc 閉じる', '十字でえらぶ　[A] 決める　[B] 閉じる') + '</p>';
  }
  /* 矢印とパッド（十字＋A）のカーソル（779-801）。前は、話を聞くのは数字キー、地図の本の札は指かマウスだけで、コントローラーでは第1章の推理が解けず、話が止まっていた。
     絵の中の人・物・札・地図の場所と、右の頁のボタンを、見たままの向きに動く。描き直すたびに作り直されるので、名前で覚える。かくれた人にも乗れる（乗らないと見つけられない） */
  let at = '';
  const curBox = document.createElement('div'); curBox.className = 'bp-cur'; curBox.setAttribute('aria-hidden', 'true');
  const KINDS = ['who', 'key', 'part', 'card', 'spot', 'item', 'bp'];
  const nameOf = (/** @type {Element} */ el) => { const k = KINDS.find((x) => el.hasAttribute('data-' + x)) || ''; return k + ':' + el.getAttribute('data-' + k) + (k === 'part' ? ':' + el.getAttribute('data-v') : ''); };
  const targets = () => [...box.querySelectorAll(bookState(cur, F()).solved ? 'button[data-bp]' : KINDS.map((k) => (k === 'bp' ? 'button[data-bp]' : `svg.bp-scene [data-${k}]`)).join(','))].filter((el) => !el.parentElement?.closest('[data-spot]') && el.getBoundingClientRect().width > 0); /* 地図に置いた札は、その場所として */
  const area = (/** @type {Element} */ el) => ((el.matches('[data-spot],[data-who],[data-key],[data-item]') && el.querySelector('rect')) || el).getBoundingClientRect();
  function showCur(scroll = false) {
    if (!at || !cur || box.hidden) { curBox.remove(); return; }
    const ts = targets(), el = ts.find((x) => nameOf(x) === at) || ts.find((x) => x.matches('.go')) || ts[0]; if (!el) { curBox.remove(); return; } /* 地図に置いて手元から無くなった札など：次に押す所へ */
    at = nameOf(el); if (scroll && el.closest('.bp-right')) el.scrollIntoView({ block: 'nearest' });
    const r = area(el), b = box.getBoundingClientRect(); curBox.style.cssText = `left:${r.left - b.left - 4}px;top:${r.top - b.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`; box.append(curBox);
  }
  /** @param {string} ak */
  function moveCur(ak) {
    const ts = targets(); if (!ts.length) return;
    if (!at) { at = nameOf(ts.find((x) => x.classList.contains('bp-new')) || ts.find((x) => x.matches('.go')) || ts[0]); showCur(true); return; } /* はじめは、まだ話を聞いていない人から */
    const n = nearest(ts.map((x) => { const r = area(x); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), ts.findIndex((x) => nameOf(x) === at), ak); if (n < 0) return;
    at = nameOf(ts[n]); const key = ts[n].getAttribute('data-key');
    if (key) { sel = key; say = ''; seen = null; spoke = null; draw(); } else showCur(true); /* 鍵などは、合わせただけで右の頁に大きく見せる */
  }
  function pressCur() {
    if (!at) { moveCur(''); return; } /* 会話の続きで押した最初の1回は、カーソルを出すだけ */
    const el = targets().find((x) => nameOf(x) === at); if (!el) return;
    if (el.hasAttribute('data-key') && sel === el.getAttribute('data-key')) { at = 'bp:choose'; showCur(true); return; } /* 選んである物で決定：「これにする」へ（うっかり答えない） */
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
  box.addEventListener('pointerdown', () => { at = ''; showCur(); }, true); /* 指やマウスで押したら、カーソルは消す */
  box.addEventListener('scroll', () => showCur(), true); window.addEventListener('resize', () => showCur());
  function draw() { paint(); showCur(); }
  function paint() { if (!cur) return; box.classList.toggle('bp-map', !!cur.map); const st0 = bookState(cur, F()); box.classList.toggle('bp-ready', !st0.solved && st0.heard.length >= cur.witnesses.length); /* 手がかりがそろったら、品をそっと光らせる（2026-11-30） */ const idea = !st0.solved && st0.heard.length >= cur.witnesses.length, pop = idea && ideaFor !== cur; if (pop) ideaFor = cur; /* 手がかりがそろったら、右のページの「手がかりがそろった」の横に、美術室のひらめきの吹き出し（balloon_idea。2026-12-11 自動改善。絵の上だと証人がひらめいたように見えた。飛び出すのは最初の1回だけ） */ box.innerHTML = `<div class="bp-book"><div class="bp-page bp-left"><h2>${esc(cur.title)}</h2><div class="bp-scenewrap">${scene()}${talkBubble()}</div></div><div class="bp-page bp-right">${side()}</div></div>`; { const rest = idea ? box.querySelector('.bp-rest') : null; if (rest) rest.insertAdjacentHTML('afterbegin', `<img class="bp-idea${pop ? ' pop' : ''}" src="assets/ui/balloon_idea.webp" alt="">`); }
    /* 返事（まちがい・まだ足りない）やヒントが出た時は、それが見える所まで右の頁を送る（2026-12-02 スマホ横で、押しても返事が頁の下にかくれていた） */
    if (say || hint >= 0) { const m = box.querySelector('.bp-hint') || box.querySelector('.bp-say'), pg = /** @type {HTMLElement|null} */ (box.querySelector('.bp-right')); if (m && pg) pg.scrollTop = pg.scrollHeight; }
    /* 物を選んだ時は、「これにする」のボタンが見える所まで右の頁を送る（2026-12-02 スマホ横：聞いた話が4つあると、選んだ物の表とボタンが頁の下にかくれた）。上は選んだ物の見出しまで */
    else if (sel) { const pg = /** @type {HTMLElement|null} */ (box.querySelector('.bp-right')), b = /** @type {HTMLElement|null} */ (box.querySelector('[data-bp="choose"]')); if (pg && b) { const need = b.getBoundingClientRect().bottom - pg.getBoundingClientRect().bottom + 10; if (need > 0) pg.scrollTop += need; } }
    /* 吹き出しが下の組み立て台（部品のボタン）にかかるなら、上へずらす。ただし話す人の頭より上へは出さない（2026-12-02 ヘルガの長い話が「持ち手」の段をかくしていた） */
    { const t = /** @type {HTMLElement|null} */ (box.querySelector('.bp-talk')), wrap = /** @type {HTMLElement|null} */ (box.querySelector('.bp-scenewrap')), parts = [...box.querySelectorAll('[data-part], svg.bp-scene > g[data-card], [data-item]')]; /* 地図の本の手元の札・包みにもかけない（2026-12-06 サニー「札が見えないしサワレナイ」：オットーの吹き出しが札の列をかくしていた） */
      if (t && wrap && parts.length) { /* 部品のボタンだけでなく、段の名前（持ち手・白い布）にもかけない。段の名前はボタンより約 46（絵の大きさ）上（2026-12-05 ヘルガの話が「持ち手」の字にかかっていた） */
        const svg = /** @type {SVGSVGElement|null} */ (parts[0].closest('svg.bp-scene')), unit = svg ? svg.getBoundingClientRect().height / (svg.viewBox?.baseVal?.height || 900) : 0;
        const fit = () => { const top = Math.min(...parts.map((e) => e.getBoundingClientRect().top)) - 50 * unit, over = t.getBoundingClientRect().bottom - (top - 4);
          if (over > 0) { const wr = wrap.getBoundingClientRect(), head = Number(t.dataset.head || 0) / 100 * wr.height, now = t.getBoundingClientRect().top - wr.top; t.style.top = Math.max(head, now - over) + 'px'; }
          return t.getBoundingClientRect().bottom - (top - 4); };
        if (fit() > 0) { t.classList.add('tight'); fit(); } } } /* 頭より上へ出せず、まだかかる時は、字を小さくする */
  }
  /** @param {string} id */
  function open(id) { const b = books.find((x) => x.id === id); if (!b || field.state.message) return; cur = b; built = {}; placed = {}; card = null; holding = false; keeperSay = null; gotAt = Object.fromEntries(b.map ? mapCards(b, F()).map((/** @type {any} */ x) => [x.id, -1e9]) : []); at = ''; spoke = null; sel = null; seen = null; say = ''; hint = -1; misses = 0; result = null; box.hidden = false; draw(); }
  function close() { box.hidden = true; const b = cur; if (b?.after && bookState(b, F()).solved && !F()['book.' + b.id + '.afterRead']) { applyEffects(record, { flags: { ['book.' + b.id + '.afterRead']: true } }); onChange(); setTimeout(() => onAfter?.(b.after), 300); onClose?.(true); } else onClose?.(false); } /* 物語の本：解けて閉じたら、続きの会話へ（一度だけ） */
  let downOut = false; box.addEventListener('pointerdown', (e) => { downOut = e.target === box; }, true); // 押しはじめも本の外だったか
  box.addEventListener('click', (e) => {
    if (e.target === box) { if (downOut) close(); return; } /* 外で押して外で離した時だけ閉じる（中からひっぱって外で離しても閉じない） */
    const t = /** @type {Element} */ (e.target); if (!cur) return;
    const who = t.closest('[data-who]')?.getAttribute('data-who'), key = t.closest('[data-key]')?.getAttribute('data-key'), bp = t.closest('[data-bp]')?.getAttribute('data-bp');
    if (cur.map && !bookState(cur, F()).solved && mapClick(t, who, bp)) { draw(); return; }
    if (who && who !== 'keeper') { applyEffects(record, { flags: { ['book.' + cur.id + '.heard.' + who]: true, ...(cur.alsoSet?.['heard.' + who] || {}) } }); onChange(); const w0 = cur.witnesses.find((/** @type {any} */ w) => w.id === who); say = w0?.hidden && w0.found ? w0.found : ''; seen = cur.scene?.things?.[who] ? who : null; if (seen) sel = null; spoke = who; draw(); }
    else if (who === 'keeper') { spoke = 'keeper'; say = ''; draw(); } /* 係の人も、どの本でも吹き出しで（2026-12-02。前は本棚の本だけ右の頁の字に出していた。はじめの言葉は右の頁の上にいつも出ている） */
    else if (key) { sel = key; say = ''; seen = null; spoke = null; draw(); }
    else if (t.closest('[data-part]')) { const g = /** @type {Element} */ (t.closest('[data-part]')), pid = String(g.getAttribute('data-part')), raw = String(g.getAttribute('data-v')), opt = cur.build.parts.find((/** @type {any} */ p) => p.id === pid)?.options.find((/** @type {any} */ o) => String(o.v) === raw); if (opt) { built[pid] = opt.v; sel = builtObj()?.id || null; say = ''; seen = null; spoke = null; draw(); } } /* 部品を選ぶ：そろったら、できた荷袋が答えの候補（sel）になる */
    else if (bp === 'hint') { hint++; say = ''; /* ライオンは一度に1つだけ話す（返事とヒントを重ねない） */ askWho(); /* ヒントを見た時も、まだ聞いていない人に「？」（2026-12-02） */ draw(); }
    else if (bp === 'close') close();
    else if (bp === 'again') { built = {}; applyEffects(record, { flags: { ['book.' + cur.id + '.solved']: false, ...Object.fromEntries(cur.witnesses.map((/** @type {any} */ w) => ['book.' + cur.id + '.heard.' + w.id, false])) } }); onChange(); sel = null; say = ''; hint = -1; misses = 0; result = null; draw(); } // はじめから読む：聞いた話と解けた印を消す。覚えた技はそのまま（もう一度解いても二度は覚えない）
    else if (bp === 'choose' && sel) { const r = choose(cur, F(), sel); if (r.ok && r.set) { applyEffects(record, { flags: { ...r.set, ...(cur.alsoSet?.solved || {}), ...(r.guessed ? Object.assign({}, ...Object.entries(cur.alsoSet || {}).filter(([k]) => k.startsWith('heard.')).map(([, v]) => v)) : {}) } }); onChange(); say = ''; scoreIt(!!r.guessed); } /* 当たり（話がそろう前に正解）でも、物語は先へ進めるよう旗をそろえる */ else { say = r.say || ''; misses++; box.classList.add('bp-miss'); setTimeout(() => box.classList.remove('bp-miss'), 600); askWho(); /* ちがう時：選んだ物（絵の中の物・組み立てた物）が小さく横にゆれる。字を読む前に「ちがった」が分かる（2026-12-02） */ } draw(); }
  });
  /** 地図の本のさわり方。扱ったら true @param {Element} t @param {string|null|undefined} who @param {string|null|undefined} bp */
  function mapClick(t, who, bp) {
    const M = cur.map, cd = t.closest('[data-card]')?.getAttribute('data-card'), sp = t.closest('[data-spot]')?.getAttribute('data-spot');
    if (t.closest('[data-item]')) { holding = !holding; card = null; say = ''; spoke = null; return true; } /* 包みを持つ → オットーにさわって見せる */
    if (who === 'keeper' && holding) { holding = false; applyEffects(record, { flags: { ['book.' + cur.id + '.shown']: true, ...(cur.alsoSet?.shown || {}) } }); onChange(); keeperSay = M.item.say; spoke = 'keeper'; say = ''; return true; }
    if (who === 'keeper') { keeperSay = F()['book.' + cur.id + '.shown'] ? M.item.say : null; spoke = 'keeper'; say = ''; return true; }
    if (cd && !sp) { card = card === cd ? null : cd; holding = false; say = ''; spoke = null; return true; } /* 手元の札を選ぶ（もう一度さわるとやめる） */
    if (sp) { spoke = null; if (cd && !card) { card = cd; delete placed[cd]; say = ''; return true; } /* 置いた札をさわると、手に取りなおす */
      if (card) { for (const k of Object.keys(placed)) if (placed[k] === sp) delete placed[k]; placed[card] = sp; card = null; say = ''; return true; } return false; }
    if (bp === 'answer' && Object.keys(placed).length < M.cards.length) { askCard(); return true; } /* 札を全部置くまでは答えない（まちがいに数えない）。前は押しても何も起きなかったので、残っている札・まだの人や物を光らせる（779-760） */
    if (bp === 'answer') { const r = mapAnswer(cur, F(), placed); if (r.ok && r.set) { applyEffects(record, { flags: { ...r.set, ...(cur.alsoSet?.solved || {}) } }); onChange(); say = ''; card = null; spoke = null; scoreIt(false); } else { say = r.say || ''; misses++; box.classList.add('bp-miss'); setTimeout(() => box.classList.remove('bp-miss'), 600);
      /* 足りない時は、足りない物を絵で示す（2026-12-06 自動改善。サニー「文だけでは情報をつかめない」）：まだ聞いていない人の頭に「？」、まだ持ち主に見せていない包みにも「？」と光るふち */
      if (r.why === 'more') { askWho(); askItem(); } } return true; }
    if (bp === 'hint') { hint++; say = mapHint(cur, F()); const H = cur.map.hints; if (say === H.item) askItem(); else if (say === H.talk) askWho(); return true; } /* ヒントが包み・話のことなら、その物・人にも「？」（2026-12-06 自動改善。かくれた人のヒントでは場所を教えない） */
    return false;
  }
  /* ひっぱって置く・渡す（2026-12-06 サニー「包みをドラックしてオットーに渡したい」）：地図の本で、手元の札は地図の場所へ、包みはオットーへ指（マウス）でひっぱって離す。
     さわって選ぶ→さわって置く、の形もそのまま使える。少し動かしたらひっぱり（8px）、離した所の下にある物で決める */
  /** @type {{kind:'card'|'item', id:string, x:number, y:number, on:boolean, ghost:HTMLElement|null}|null} */ let drag = null; let dragEndAt = -1e9;
  box.addEventListener('pointerdown', (e) => {
    if (!cur?.map || bookState(cur, F()).solved) return;
    const t = /** @type {Element} */ (e.target), cd = t.closest('svg.bp-scene g[data-card]')?.getAttribute('data-card') /* 地図に置いた札もひっぱれる（779-760） */, it = t.closest('[data-item]');
    if (!cd && !it) return;
    drag = { kind: it ? 'item' : 'card', id: cd || 'item', x: e.clientX, y: e.clientY, on: false, ghost: null };
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    if (!drag.on) { drag.on = true; try { /** @type {Element} */ (box).setPointerCapture?.(e.pointerId); } catch { /* 何もしない */ } /* つかまえるのは動かしはじめてから。押した時につかまえると、ただ押しただけの click も本の外をさわったことになり、本が閉じた（2026-12-16 サニー「札を押すと画面が閉じる」） */ const src = /** @type {Element|null} */ (drag.kind === 'item' ? box.querySelector('[data-item]') : box.querySelector(`svg.bp-scene g[data-card="${drag.id}"]`)); const r = src?.getBoundingClientRect();
      const gh = document.createElement('div'); gh.className = 'bp-ghost'; if (drag.kind === 'item') { const im = /** @type {any} */ (src?.querySelector('image')); gh.innerHTML = `<img src="${esc(String(im?.getAttribute('href') || ''))}" alt="">`; } else gh.textContent = String(cur.map.cards.find((/** @type {any} */ x) => x.id === drag?.id)?.text || '');
      if (r) { gh.style.width = Math.min(r.width, 220) + 'px'; } document.body.append(gh); drag.ghost = gh; src?.classList.add('bp-dragging'); spoke = null; box.querySelector('.bp-talk')?.remove(); }
    if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
    const under = document.elementFromPoint(e.clientX, e.clientY); box.querySelectorAll('.bp-over').forEach((g) => g.classList.remove('bp-over'));
    const tgt = drag.kind === 'item' ? under?.closest('[data-who="keeper"]') : under?.closest('[data-spot]'); tgt?.classList.add('bp-over');
  });
  const endDrag = (/** @type {PointerEvent} */ e, /** @type {boolean} */ drop) => {
    const d0 = drag; drag = null; if (!d0) return; d0.ghost?.remove(); box.querySelectorAll('.bp-over, .bp-dragging').forEach((g) => g.classList.remove('bp-over', 'bp-dragging'));
    if (!d0.on) return; dragEndAt = performance.now(); /* ひっぱったあとの click は、さわったことにしない */
    if (!drop || !cur?.map) { draw(); return; }
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (d0.kind === 'item') { const k = under?.closest('[data-who="keeper"]'); if (k) { holding = true; card = null; mapClick(k, 'keeper', null); } }
    else { const sp = under?.closest('[data-spot]'); if (sp) { const from = placed[d0.id], to = String(sp.getAttribute('data-spot')), other = Object.keys(placed).find((k) => k !== d0.id && placed[k] === to); card = d0.id; holding = false; delete placed[d0.id]; mapClick(sp, null, null); if (from && other) placed[other] = from; } } /* 置いた札を、ほかの札の上へひっぱったら入れかえる */
    draw();
  };
  box.addEventListener('pointerup', (e) => endDrag(e, true));
  box.addEventListener('pointercancel', (e) => endDrag(e, false));
  box.addEventListener('click', (e) => { if (performance.now() - dragEndAt < 80) { e.stopImmediatePropagation(); e.preventDefault(); } dragEndAt = -1e9; }, true); /* 離した時にすぐ来る click 1回だけ。350 では、ひっぱった直後に人や札をさわっても効かなかった（779-760） */
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation()); // 本をさわっても、下のゲームは歩かない
  // キーボードでも（2026-11-30、779-801）：矢印でえらぶ／Enter 決める／1〜3 話を聞く／H ヒント／Esc 閉じる
  const press = (/** @type {string} */ bp) => box.querySelector(`[data-bp="${bp}"]`)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopPropagation(); if (!cur || e.repeat) return;
    const ak = arrowKey(e), solved = bookState(cur, F()).solved;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (ak.startsWith('Arrow')) { e.preventDefault(); moveCur(ak); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pressCur(); }
    else if ((e.key === 'h' || e.key === 'H') && !solved) { e.preventDefault(); press('hint'); }
    else if (/^[1-9]$/.test(e.key) && !solved) { const w = cur.witnesses.filter((/** @type {any} */ x) => !x.hidden)[Number(e.key) - 1]; if (w) { e.preventDefault(); box.querySelector(`[data-who="${w.id}"] rect`)?.dispatchEvent(new MouseEvent('click', { bubbles: true })); } }
  }, true);
  return { open, close, isOpen: () => !box.hidden };
}
