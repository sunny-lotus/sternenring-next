// @ts-check
// 本棚（2026-11-30）：メニューの「本棚」から開く、短編と本の謎の一覧。いまどこまで読んだか（まだ・途中・読み終えた）と、本の謎で覚えた心得を見せる。
// 押すと、その短編へ入る／その本を開く。ゲームの画面の上に重ねて開く（別のページへ移らない）。開いているあいだはキーと指をゲームに渡さない
import { caseState } from '../core/mystery.js';
import { bookState } from '../core/book-puzzle.js';
import { applyEffects } from '../core/record.js';
import { arrowNav, keyHint } from './keynav.js';

/**
 * @param {{ cases: any[], books: any[], record: any, field: any, enterStory: (id: string) => void, openBook: (id: string) => void, onChange: () => void, minis?: () => { id: string, title: string, best: number, note?: string, open: () => void, ready: boolean, thumb?: string, rank?: string, tier?: number }[] }} o
 */
/** 開いた時に選んだ本を見せる。少し（44px まで）はみ出すだけなら送らず、上の題を切らない。大きく外れている時だけ、まん中まで送る */
export function pickScroll(itemTop, itemBottom, viewTop, viewBottom) {
  if (itemTop >= viewTop && itemBottom - viewBottom <= 44) return 'none';
  return 'center';
}
function showPick(el) {
  const pg = el.closest('.sh-page'); if (!pg) return;
  const r = el.getBoundingClientRect(), v = pg.getBoundingClientRect();
  if (pickScroll(r.top, r.bottom, v.top, v.bottom) === 'center') el.scrollIntoView?.({ block: 'center' });
}

/** もどってきた時、開いていた本の所に留まるか。解き終えた本なら、つぎに読む本へ進む（つぎが無ければ留まる）。ミニゲームは続けて遊べるように、いつも留まる（779-794） @param {any} was @param {any} next */
export const stayOn = (was, next) => !!was && !(next && was.querySelector('.sh-st.done'));

export function createShelf({ cases: allCases, books: allBooks, record, field, enterStory, openBook, onChange, minis = () => [], onBack = () => {} }) { /* onBack：読む人が閉じた時だけ（本・短編・ミニゲームへ進んだ時は呼ばない。2026-12-04 自動改善） */
  const box = document.createElement('div'); box.id = 'shelf'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '本棚');
  document.body.append(box);
  const esc = (/** @type {any} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /* 進み具合の札（まだ＝うすい点線／途中＝金／終わり＝緑にしるし）。字を読まなくても色で分かる（2026-12-02） */
  const stChip = (/** @type {string} */ t, /** @type {string} */ k) => `<em class="sh-st ${k}">${esc(t)}</em>`;
  function draw() {
    const F = record.flags; let no = 0; // 段の番号（キーの 1〜9）
    const books = allBooks.filter((b) => !b.needAny || b.needAny.some((/** @type {string} */ k) => F[k])); /* needAny：どれかの旗が立つまで出さない本（第1章の推理のもう一度。2026-12-05） */
    const cases = allCases.filter((c) => c.shelf !== false); /* shelf: false の短編は本棚に出さない（返し忘れた灯り。2026-12-05 サニー「１はなしで」） */
    const story = cases.filter((c) => !c.story).map((c) => { /* 物語の中の推理（story: true）は本棚に出さない（2026-12-01） */ const s = caseState(c, F); const st = s.closed ? '読み終えた' : s.solved ? '結びの前' : s.open ? `調べている途中（手掛かり ${s.found.length}／${s.total}）` : 'まだ'; const img = c.thumb || Object.values(c.images || {})[0] || ''; /* 短編の行にも小さい絵（その話の絵の1枚目。ほかの行とそろえる。2026-12-02） */ const th = img ? `<img class="sh-thumb${s.closed ? ' done' : ''}" src="${esc(img)}" alt="" loading="lazy">` : ''; return `<li class="sh-row"><button type="button" data-story="${esc(c.id)}"${th ? ' class="sh-has"' : ''}>${th}<span class="sh-txt"><b><i class="sh-no">${++no}</i>${esc(c.title)}</b><small>短編${stChip(st, s.closed ? 'done' : s.solved || s.open ? 'mid' : 'new')}</small></span></button>${s.solved ? `<button type="button" class="sh-again" data-again="${esc(c.id)}">はじめから</button>` : ''}</li>`; }).join('');
    const bks = books.map((b) => { const s = bookState(b, F); const st = s.solved ? '解けた' : s.heard.length ? `途中（話 ${s.heard.length}／${b.witnesses.length}）` : 'まだ'; const th = b.scene?.image ? `<img class="sh-thumb${s.solved ? ' done' : ''}" src="${esc(b.scene.image)}" alt="" loading="lazy">` : ''; /* 本の場面の絵を小さく（2026-11-30 自動改善：4冊とも美術室の絵になった） */
      return `<li><button type="button" data-book="${esc(b.id)}"${th ? ' class="sh-has"' : ''}>${th}<span class="sh-txt"><b><i class="sh-no">${++no}</i>${esc(b.title)}</b><small>ミステリーページ${stChip(st, s.solved ? 'done' : s.heard.length ? 'mid' : 'new')}</small></span></button></li>`; }).join('');
    /* ミニゲーム帳（2026-12-01 サニー「ミニゲーム帳でもできるように」）：遊んだことのあるミニゲームを、いつでも。いちばんの記録つき */
    const mg = minis().filter((m) => m.ready);
    const mini = mg.length ? `<ul class="sh-list sh-mini">${mg.map((m) => `<li><button type="button" data-mini="${esc(m.id)}"${m.thumb ? ' class="sh-has"' : ''}>${m.thumb ? `<img class="sh-thumb" src="${esc(m.thumb)}" alt="">` : ''}<span class="sh-txt"><b>${esc(m.title)}</b><small>${m.note && !m.best ? esc(m.note) : m.best ? `いちばんの記録 ${m.best} 点${m.rank ? `<em class="sh-rank r${m.tier || 1}">${esc(m.rank)}</em><i class="sh-pips" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= (m.tier || 1) ? 'on' : ''}"></i>`).join('')}</i>` : ''}` : 'まだ記録なし'}</small></span></button></li>`).join('')}</ul>` : '';
    const skills = books.filter((b) => bookState(b, F).learned).map((b) => `<li>${b.scene?.image ? `<img class="sh-skthumb" src="${esc(b.scene.image)}" alt="" loading="lazy">` : '' /* どの本で覚えた心得か、本の場面の絵で分かる（2026-12-05 自動改善） */}<b>${esc(String(b.skill.name).replace(/（仮）$/, ''))}</b><small>${esc(b.skill.learning)}</small></li>`).join('');
    const shown = cases.filter((c) => !c.story), totalN = shown.length + books.length; /* 謎解きの本の進み（読み終えた短編＋解けた本）。0 冊の間は出さない（はじめは情報を少なく。2026-12-04） */
    const solvedN = shown.filter((c) => caseState(c, F).closed).length + books.filter((b) => bookState(b, F).solved).length;
    box.innerHTML = `<div class="sh-page"><div class="sh-head"><h2>本棚</h2><button type="button" data-sh="close">閉じる</button></div>` +
      `${mini ? '<h3>ミニゲーム帳</h3>' + mini : ''}<h3>謎解きの本${solvedN ? `<small class="sh-prog">${solvedN}／${totalN} 冊 読み終えた</small>` : ""}</h3><ul class="sh-list">${story}${bks}</ul><h3>覚えた心得</h3>${skills ? `<ul class="sh-skills">${skills}</ul>` : '<p class="sh-rest">ミステリーページを解くと、ここに書きこまれる。</p>' /* 心得の名前の「（仮）」と「試作」の断り書きは画面に出さない（データは残す。2026-12-04 自動改善） */ + ''}<p class="sh-keys">${keyHint(`キー：矢印で選んで Enter・1〜${no} 開く・B か Esc 閉じる（ゲームの画面で B を押すと本棚）`, '十字で選ぶ　[A] 開く　[B] 閉じる')}</p></div>`;
  }
  let last = ''; /* 本棚から開いた本・ミニゲーム。もどった時に、そこを選んでおく（一度だけ。779-794） */
  function open() {
    if (field.state.message) return; box.hidden = false; draw();
    /* 矢印を押したとき、最初に「つぎに読む」の本（まだ・途中のいちばん上）を選ぶ。前は右上の「閉じる」から始まった（2026-12-04 自動改善） */
    const nx = box.querySelector('.sh-list:not(.sh-mini) .sh-st.new, .sh-list:not(.sh-mini) .sh-st.mid')?.closest('button');
    const was = last ? box.querySelector(last) : null; last = ''; const keep = stayOn(was, nx) ? was : null;
    (keep || nx)?.setAttribute('data-navstart', '');
    if (!document.body.classList.contains('touch-ui')) { const st = /** @type {HTMLElement|null} */ (keep || nx || box.querySelector('.sh-list button')); st?.focus({ preventScroll: true }); if (st) showPick(st); } else if (keep) showPick(keep); /* 開いた時から、その本を選んでおく（キー・パッドの人は、何も選ばれていない所から1回押す手間がいらない。マウスの時は枠は出ない＝:focus-visible。2026-12-04 自動改善） */ /* 少しだけはみ出す時は送らない（スマホ横で 17px 送られ、題の「本棚」が上で切れていた。2026-12-05） */
  }
  function close() { box.hidden = true; }
  const back = () => { close(); onBack(); };
  box.addEventListener('click', (e) => {
    if (e.target === box) { back(); return; }
    const t = /** @type {Element} */ (e.target).closest('button'); if (!t) return;
    if (t.getAttribute('data-sh') === 'close') back();
    else if (t.hasAttribute('data-story')) { close(); enterStory(/** @type {string} */ (t.getAttribute('data-story'))); }
    else if (t.hasAttribute('data-again')) { // 短編をはじめから：その短編の旗（mys.<事件>.〜）をみな消して、入る（2026-11-30）
      const id = /** @type {string} */ (t.getAttribute('data-again')), pre = 'mys.' + id + '.';
      applyEffects(record, { flags: Object.fromEntries(Object.keys(record.flags).filter((k) => k.startsWith(pre)).map((k) => [k, false])) }); onChange(); close(); enterStory(id);
    }
    else if (t.hasAttribute('data-book')) { last = `[data-book="${t.getAttribute('data-book')}"]`; close(); openBook(/** @type {string} */ (t.getAttribute('data-book'))); }
    else if (t.hasAttribute('data-mini')) { last = `[data-mini="${t.getAttribute('data-mini')}"]`; const m = minis().find((x) => x.id === t.getAttribute('data-mini')); close(); m?.open(); }
  });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  // キーボードでも（2026-11-30）：1〜9 でその段を開く・Esc か B で閉じる。ゲームの画面では B で本棚を開く
  window.addEventListener('keydown', (e) => {
    if (box.hidden) { if ((e.key === 'b' || e.key === 'B') && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !field.state.message && !document.body.classList.contains('intro') && !document.querySelector('#notebook:not([hidden]), #bookpz:not([hidden]), #battle-overlay')) { e.preventDefault(); e.stopPropagation(); open(); } return; }
    e.stopImmediatePropagation(); /* 開いた先（荷分け・屋台・本）に、同じ1回の Enter を渡さない。荷分けの説明がとばされ、いきなり練習が始まっていた（779-794） */ if (arrowNav(box, e)) return; if (e.repeat) return; // 矢印で選んで Enter（パッドの十字と A も）
    if (e.key === 'Escape' || e.key === 'b' || e.key === 'B') { e.preventDefault(); back(); }
    else if (/^[1-9]$/.test(e.key)) { const b = /** @type {HTMLElement|null} */ (box.querySelectorAll('.sh-list:not(.sh-mini) li > button:first-child')[Number(e.key) - 1]); if (b) { e.preventDefault(); b.click(); } }
  }, true);
  return { open, close };
}
