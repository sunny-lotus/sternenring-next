// @ts-check
import { arrowKey, keyHint } from './keynav.js';
/** 手に入れた持ち物の行に、その品の絵（index.html の .bl-note.item.<種類>。美術・演出室 ART-INVENTORY-ICONS-20261203。2026-12-03） */
const ITEM_KIND = /** @type {Record<string, string>} */ ({ '薬草': 'herb', '霊水': 'spirit', '清め薬': 'cleanse', '気付け薬': 'revive', '野草': 'grass', '澄んだ水': 'water', '光る苔': 'moss', '白い塩': 'salt', '苦い根': 'root' });
// 会話の記録（2026-11-30 自動改善）：いままでに読んだ言葉を、新しい方から 60 行まで覚えておき、L キー（パッドは LB）で読み返す。
// 推理の短編で「さっき誰が何と言ったか」を確かめたいとき用。会話の途中でも開ける（開いているあいだ、キーと指はゲームに渡さない）。
// 覚えるのはこの遊びのあいだだけ（セーブには書かない）。

export const BACKLOG_MAX = 60;
/** 立ち絵（体の絵と顔の位置）から、顔のまわりを丸く切り出す背景の数（会話の記録の 18px の丸。2026-12-04 自動改善） @param {{body:string,size:number[],faces?:Record<string,{rect:number[]}>}} p @param {number} [px] */
export function faceCrop(p, px = 18) {
  const f = p.faces && Object.values(p.faces)[0]; if (!f || !p.body || !p.size) return null;
  const [x, y, w, h] = f.rect, side = Math.max(w, h) * 1.7, s = px / side, r = (/** @type {number} */ n) => Math.round(n * 10) / 10;
  return { src: p.body, size: [r(p.size[0] * s), r(p.size[1] * s)], pos: [r(-(x + w / 2 - side / 2) * s), r(-(y + h / 2 - side / 2) * s)] };
}
/** 仲間の名前の横に出す小さな顔（battle/img の顔の絵。字を読む前に、誰の言葉か分かる。2026-12-04 自動改善） */
export const PARTY_FACE = /** @type {Record<string, string>} */ ({ 'ナハト': 'nacht', 'ヴォルト': 'volt', 'フレア': 'flare', 'セレナ': 'serena', 'リヒト': 'licht' });

/** 一行足す。同じ会話の同じ行を二度描いたとき（画面の大きさが変わった等）は足さない @param {{who:string,text:string,key:string,note?:boolean,party?:boolean,face?:any}[]} list @param {{who?:string,text?:string,key:string,note?:boolean,party?:boolean,face?:any}} e */
export function pushLine(list, e) {
  const text = (e.text || '').trim(); if (!text) return list;
  if (list.length && list[list.length - 1].key === e.key) return list;
  list.push({ who: e.who || '', text, key: e.key, ...(e.note ? { note: true } : {}), ...(e.party ? { party: true } : {}), ...(e.face ? { face: e.face } : {}) }); // party：仲間の言葉（名前の色を変える。2026-12-04） // note：「手帳に書きこんだ」などの知らせ（2026-11-30）
  if (list.length > BACKLOG_MAX) list.splice(0, list.length - BACKLOG_MAX);
  return list;
}

/** @param {{ blocked: () => boolean, onBack?: () => void }} o onBack：読む人が閉じた時（メニューから開いた時は、メニューへ戻す。2026-12-04 自動改善） */
export function createBacklog({ blocked, onBack = () => {} }) {
  /** @type {{who:string,text:string,key:string,note?:boolean,party?:boolean,face?:any}[]} */ const lines = [];
  const box = document.createElement('div'); box.id = 'backlog'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '会話の記録');
  document.body.append(box);
  const esc = (/** @type {any} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  const page = () => /** @type {HTMLElement|null} */ (box.querySelector('.bl-page'));
  function open() {
    box.innerHTML = `<div class="bl-page"><div class="bl-head"><h2>会話の記録</h2><button type="button" data-bl="close">閉じる</button></div>` +
      (lines.length ? `<ol class="bl-list">${lines.map((l, i) => l.note ? `<li class="bl-note${/^手記：/.test(l.text) ? ' quest' : ''}${ITEM_KIND[String(l.text).split('を')[0]] ? ' item ' + ITEM_KIND[String(l.text).split('を')[0]] : ''}">${esc(l.text)}</li>` : `<li${l.who && i > 0 && !lines[i - 1].note && lines[i - 1].who === l.who ? ' class="bl-cont"' : '' /* 同じ人が続けて話した行は、名前をくり返さない（2026-12-04 自動改善） */}>${l.who ? `<b${l.party ? ' class="party"' : ''}>${l.party && PARTY_FACE[l.who] ? `<img class="bl-face" src="battle/img/${PARTY_FACE[l.who]}_face.jpg?v=6" alt="">` : l.face ? `<i class="bl-face" style="background-image:url(&quot;${esc(l.face.src)}&quot;);background-size:${l.face.size[0]}px ${l.face.size[1]}px;background-position:${l.face.pos[0]}px ${l.face.pos[1]}px"></i>` : ''}${esc(l.who)}</b>` : ''}<span>${esc(l.text)}</span></li>`).join('')}</ol>` : '<div class="bl-empty"><img src="assets/ui/menu/quest_quill_main.webp" alt=""><p class="bl-rest">本をひらいてから、まだだれとも話していない。</p><p class="bl-hint">町の人に話しかけると、その言葉がここに書きとめられる。</p></div>' /* 空の時も、羽根ペンの絵と「ここに何が残るか」（2026-12-04 自動改善）。記録はこの遊びのあいだだけなので、読みなおした後に「まだ、だれとも話していない」は物語とくいちがう→「本をひらいてから」（2026-12-04） */) +
      (lines.length ? `<p class="bl-keys">${keyHint(`キー：上下で読む・L か Esc 閉じる（いまの遊びのあいだの ${BACKLOG_MAX} 行まで）`, '上下で読む　[B] 閉じる')}</p></div>` : `<p class="bl-keys">${keyHint('キー：L か Esc 閉じる', '[B] 閉じる')}</p></div>` /* 空の時は読む物が無いので「上下で読む」を出さない（2026-12-05 自動改善） */);
    box.hidden = false; const p = page(); if (p) p.scrollTop = p.scrollHeight; // 新しい言葉（下）から
  }
  function close() { box.hidden = true; }
  const back = () => { close(); onBack(); };
  box.addEventListener('click', (e) => { const t = /** @type {Element} */ (e.target); if (t === box || t.closest('[data-bl="close"]')) back(); });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    const isL = (e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.altKey && !e.metaKey;
    if (box.hidden) { if (isL && !e.repeat && !blocked()) { e.preventDefault(); e.stopPropagation(); open(); } return; }
    e.stopPropagation();
    if ((isL && !e.repeat) || e.key === 'Escape') { e.preventDefault(); back(); return; }
    const p = page(); if (!p) return;
    const ak = arrowKey(e), d = ak === 'ArrowUp' ? -60 : ak === 'ArrowDown' ? 60 : e.key === 'PageUp' ? -p.clientHeight * 0.8 : e.key === 'PageDown' ? p.clientHeight * 0.8 : 0;
    if (d) { e.preventDefault(); p.scrollBy({ top: d }); }
  }, true);
  return { open, close, add: (/** @type {{who?:string,text?:string,key:string,note?:boolean,party?:boolean,face?:any}} */ e) => pushLine(lines, e), lines };
}
