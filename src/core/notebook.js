// @ts-check
// 手記の「人物帳」「図鑑」「本のきれはし」（2026-12-31 改善案B7・B9）。記録の旗から、いま載せるものだけを作る。描画にも保存にも依存しない。

/** @typedef {{ flags?: Record<string, any> }} When */
/** @param {Record<string, any>} flags @param {Record<string, any>|undefined} need */
const all = (flags, need) => Object.entries(need || {}).every(([k, v]) => !!flags[k] === !!v);
/** @param {any} e @param {Record<string, any>} flags */
const shown = (e, flags) => all(flags, e.when) && (!e.any || e.any.some((/** @type {string} */ k) => !!flags[k]));

/**
 * @param {any} data data/notebook.json @param {Record<string, any>} flags
 * @returns {{ people: any[], beasts: any[], scraps: any[] }}
 */
export function notebookPages(data, flags) {
  const people = (data?.people || []).filter((/** @type {any} */ p) => shown(p, flags)).map((/** @type {any} */ p) => ({ ...p, lines: [...p.lines, ...(p.after && all(flags, p.after.flags) ? [p.after.text] : [])] }));
  return { people, beasts: (data?.beasts || []).filter((/** @type {any} */ b) => shown(b, flags)), scraps: (data?.scraps || []).filter((/** @type {any} */ s) => !!flags[s.flag]) };
}
/** その町の人と話したら立てる旗。人物帳に載る人だけ @param {any} data @param {string|undefined} event */
export const metFlag = (data, event) => { const id = String(event || '').startsWith('npc:') ? String(event).slice(4) : ''; return id && (data?.people || []).some((/** @type {any} */ p) => (p.any || []).includes('met.' + id)) ? 'met.' + id : null; };
