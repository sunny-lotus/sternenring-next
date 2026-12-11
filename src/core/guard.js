// @ts-check
// 飾りの動き（虫・鳥・けむりなど）のどれか1つでまちがいが起きても、画面を止めない（2026-12-11 779-556）。
// その飾りだけ、その回は飛ばす。3回つづけてまちがえたら、次に地図を開くまで休ませる。何が起きたかは list() で読める
/** @param {{limit?:number, warn?:(name:string, e:any)=>void}} [o] */
export function createGuard({ limit = 3, warn } = {}) {
  /** @type {Map<string, {row:number, total:number, text:string}>} */ const bad = new Map();
  return {
    /** @param {string} name @param {() => void} fn @returns {boolean} 動いたか */
    run(name, fn) {
      const b = bad.get(name); if (b && b.row >= limit) return false;
      try { fn(); if (b) b.row = 0; return true; } catch (e) {
        const q = b ?? { row: 0, total: 0, text: '' }; if (!b) bad.set(name, q);
        q.row++; q.total++; q.text = String(/** @type {any} */ (e)?.message ?? e); if (q.total === 1) warn?.(name, e); return false;
      }
    },
    /** 地図を開き直した：休ませていた飾りも、もう一度ためす（記録は残す） */
    retry() { for (const q of bad.values()) q.row = 0; },
    list: () => [...bad].map(([name, q]) => ({ name, text: q.text, total: q.total, resting: q.row >= limit })),
  };
}
