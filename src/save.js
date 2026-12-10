// @ts-check
// 冒険の記録の保存（2026-11-22 作者「NEXTが冒険の記録を持つ」）。NEXT で、ブラウザの保存にさわってよいのはこのファイルだけ（tests/guards.test.mjs）。
// - 保存の名前は sternenring-next-save-v1:slot1（AGENTS.md で決めてあった新しいキー。まずスロット1）。旧版のキーは読まない・書かない
// - 書きかえは、まとめて少しあとに保存する（戦闘が細かく書きかえても、保存は1回にまとめる）
// - 保存できない（プライベートモードなど）ときは、記録はその画面のあいだだけ残る（ゲームは止めない）
import { parseRecord, serializeRecord } from './core/record.js';

export const SAVE_KEY = 'sternenring-next-save-v1:slot1';

/** @returns {Storage|null} */
function storage() { try { return globalThis.localStorage ?? null; } catch { return null; } }

/**
 * 保存してある記録を読む（無ければ新しい記録）。
 * 記録がまだ無いときだけ、今まで戦闘が同じアドレスに自分で保存していた項目（sr- で始まる名前：育ち・レベル・お金・アイテム・隊列など）を1回だけ写して引きつぐ
 */
/** はじめての人への指の案内で、もう覚えた操作（tap・page）。冒険の記録とは別に、この端末に残す（2026-12-10） */
export const TIPS_KEY = 'sternenring-next-tips-v1';
/** @returns {Record<string, number>} */
export function loadTips() { try { return JSON.parse(storage()?.getItem(TIPS_KEY) || '{}') || {}; } catch { return {}; } }
/** @param {Record<string, number>} tips */
export function saveTips(tips) { try { storage()?.setItem(TIPS_KEY, JSON.stringify(tips)); } catch { /* 残せなくても遊べる */ } }

export function loadRecord() {
  const s = storage(); let text = null;
  try { text = s ? s.getItem(SAVE_KEY) : null; } catch { text = null; }
  const rec = parseRecord(text);
  if (!text && s) {
    try { for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith('sr-')) { const v = s.getItem(k); if (v !== null) rec.store[k] = v; } } } catch { /* 読めなければ引きつがない */ }
  }
  return rec;
}

/**
 * 記録を保存する係を作る。schedule() で少しあとに1回だけ保存する
 * @param {import('./core/record.js').AdventureRecord} rec
 * @param {{ onFail?: (why: string) => void }} [o] 保存に失敗したとき（続けて失敗しても一度だけ。成功したら、また知らせる。2026-11-30）
 */
export function createSaver(rec, o = {}) {
  let timer = 0, lastError = '', saves = 0, told = false;
  const fail = (/** @type {string} */ why) => { lastError = why; if (!told) { told = true; o.onFail?.(why); } return false; };
  const now = () => {
    timer = 0;
    const s = storage(); if (!s) return fail('保存できない端末');
    try { s.setItem(SAVE_KEY, serializeRecord(rec)); saves++; lastError = ''; told = false; return true; } catch (e) { return fail(/** @type {Error} */ (e).message); }
  };
  return {
    schedule() { if (!timer) timer = /** @type {any} */ (setTimeout(now, 300)); },
    now,
    get info() { return { saves, lastError, pending: !!timer }; },
  };
}

/**
 * ブラウザに「この記録は消さないで」と頼む（2026-11-30 自動改善。navigator.storage.persist）。
 * ふつう、ブラウザは場所が足りなくなると、しばらく来ていないサイトの保存から消すことがある。頼んでおくと消されにくくなる。
 * Chrome・Edge は画面に何も出さずに決める。Firefox は「許可しますか」の窓を出すので、子どもが迷わないよう頼まない。
 * @param {any} [nav] @returns {Promise<'already'|'granted'|'denied'|'skip'>}
 */
export async function askPersist(nav = globalThis.navigator) {
  try {
    const st = nav?.storage; if (!st?.persist || !st?.persisted) return 'skip';
    if (/Firefox\//.test(nav.userAgent || '')) return 'skip';
    if (await st.persisted()) return 'already';
    return (await st.persist()) ? 'granted' : 'denied';
  } catch { return 'skip'; }
}

/**
 * 記録の写し（ファイル）を読めるか確かめる（2026-11-30 自動改善：写しを保存・写しから戻す）。
 * 形がちがう・壊れている・この遊びの記録でないときは ok:false と、遊ぶ人に見せる理由。
 * @param {string} text @returns {{ ok: true, rec: import('./core/record.js').AdventureRecord } | { ok: false, why: string }}
 */
export function checkImport(text) {
  let o; try { o = JSON.parse(text); } catch { return { ok: false, why: '写しのファイルが読めませんでした（壊れているか、別のファイルです）' }; }
  const rec = parseRecord(text);
  if (!o || rec.format !== o.format || rec.version !== o.version) return { ok: false, why: 'この遊びの記録の写しではありません' };
  return { ok: true, rec };
}

/** 写しのファイルの名前（日時入り） @param {Date} [d] */
export function exportName(d = new Date()) {
  const p = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `sternenring-kiroku-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/** 写しの中身（記録＋いつの写しか。exportedAt は戻すときの確かめに見せるだけで、記録には入らない） @param {import('./core/record.js').AdventureRecord} rec @param {Date} [d] */
export function exportText(rec, d = new Date()) {
  return JSON.stringify({ ...JSON.parse(serializeRecord(rec)), exportedAt: d.toISOString() });
}
