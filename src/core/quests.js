// @ts-check
// クエストの手記（2026-11-30 サニー「メインクエストと、サブクエストがわかるクエストの手記のらんをメニューに追加」）。
// 記録の旗から、メイン（物語の流れ）と サブ（推理の短編・本の謎）の「いまの目当て」と「すんだこと」を作る。描画にも保存にも依存しない。
import { caseState } from './mystery.js';
import { bookState } from './book-puzzle.js';

/**
 * @typedef {{ kind: 'main'|'sub', id: string, title: string, state: 'todo'|'doing'|'done', goal: string, done: string[], where?: string }} QuestEntry
 */

/**
 * メインの一段が済んだか（2026-12-01：all のある段は、どの順で集めてもよい。全部そろって済み。聞きこみのように順が決まっていない段のため）
 * @param {{ flag: string, all?: string[] }} s @param {Record<string, any>} flags
 */
/** 手記の札の絵は、小さく縮めた *.thumb.webp（tools/make-thumbs.py で作る）。元の大きな絵（約250KB）を 76px の札に読むと、開いてしばらく白い四角のままだった（2026-12-05 自動改善） @param {string} p */
export const smallThumb = (p) => p.replace(/\.webp$/, '.thumb.webp');
export const stepDone = (s, flags) => (s.all ? s.all.every((k) => !!flags[k]) : !!flags[s.flag]);
/** 一段の目当ての文（all のある段は「（2／3）」のように、そろった数を添える。after の旗が立ったら、after の文（謎が解けた後など。2026-12-02）） @param {{ flag: string, goal: string, all?: string[], after?: { flag: string, goal: string } }} s @param {Record<string, any>} flags */
export const stepGoal = (s, flags) => (s.after && flags[s.after.flag] ? s.after.goal : s.all ? `${s.goal}（${s.all.filter((k) => !!flags[k]).length}／${s.all.length}）` : s.goal);

/**
 * @param {Record<string, any>} flags
 * @param {{ main?: { id: string, title: string, end?: string, steps: { flag: string, goal: string, done: string, all?: string[], after?: { flag: string, goal: string } }[] }, subs?: { id: string, title: string, show: string, end: string, steps: { flag: string, goal: string }[] }[] }} data data/quests.json
 * @param {any[]} cases data/mysteries.json の cases
 * @param {any[]} books data/books.json の books
 * @returns {QuestEntry[]}
 */
export function questList(flags, data, cases = [], books = []) {
  /** @type {QuestEntry[]} */ const out = [];
  const m = data.main;
  if (m) {
    const steps = m.steps || [];
    /* まだ済んでいない最初の段＝いまの目当て。あとの段が済んでいれば、その前の段も済み（推理を先に解くと、ルッツ・ヘルガの話を聞く段が残ったままだった。2026-12-05 サニー「ルッツとヘルガにじかに話を聞きに行くクエストが残っている？」） */
    const k = steps.findIndex((s, i) => !stepDone(s, flags) && !steps.slice(i + 1).some((t) => stepDone(t, flags) || !!(t.after && flags[t.after.flag]))); /* 次の段の after（謎が解けた）が立っても、その前は済み */
    const doneSteps = (k < 0 ? steps : steps.slice(0, k)).map((s) => s.done);
    out.push({ kind: 'main', id: m.id, title: m.title, state: k < 0 ? 'done' : k === 0 ? 'todo' : 'doing', goal: k < 0 ? (m.end || 'この章は、ここまで') : stepGoal(steps[k], flags), done: doneSteps });
  }
  for (const s of data.subs || []) { /* 町の頼みごと（2026-12-31 C9）：引き受けてから出す */
    if (!flags[s.show]) continue;
    const next = s.steps.find((t) => !flags[t.flag]);
    out.push({ kind: 'sub', id: s.id, title: s.title, state: next ? 'doing' : 'done', goal: next ? next.goal : s.end, done: [] });
  }
  for (const c of cases.filter((x) => !x.story && x.shelf !== false)) { /* shelf: false（本棚から外した短編）は手記にも出さない（2026-12-05） */ /* 物語の中の推理（story: true）は短編のサブクエストにしない（2026-12-01） */
    const s = caseState(c, flags);
    const state = s.closed ? 'done' : s.open ? 'doing' : 'todo';
    const goal = s.closed ? '読み終えた' : s.solved ? '結末のあとの、結びを選ぶ（手帳）' : s.open ? (s.found.length < s.total ? `店の中を調べ、話を聞く（手掛かり ${s.found.length}／${s.total}）` : '手帳の「答える」で、問いに答える') : 'メニューの本棚から短編に入る';
    out.push({ kind: 'sub', id: 'case:' + c.id, title: '短編「' + c.title + '」', state, goal, done: [], where: '本棚', ...((c.thumb || Object.values(c.images || {})[0]) ? { thumb: smallThumb(c.thumb || Object.values(c.images || {})[0]) } : {}) }); /* 短編の札にも、本棚と同じ絵（2026-12-03） */
  }
  for (const b of books) {
    const s = bookState(b, flags);
    const state = s.solved ? 'done' : s.heard.length ? 'doing' : 'todo';
    const goal = s.solved ? '解けた' : s.heard.length < b.witnesses.length ? `絵の中の人から話を聞く（${s.heard.length}／${b.witnesses.length}）` : '話に合うものを一つ選ぶ';
    out.push({ kind: 'sub', id: 'book:' + b.id, title: 'ミステリーページ「' + b.title + '」', state, goal, done: s.heard.map((w) => w.who + 'の話を聞いた'), where: '本棚', ...(b.scene?.image ? { thumb: smallThumb(b.scene.image) } : {}) }); /* thumb：場面の絵（手記に小さく。2026-11-30） */
  }
  return out;
}
