// @ts-check
// 物語の目当てが、いまいるマップの外にある時、どの出入口から出ればよいかを探す（2026-12-05 自動改善）。
// 「西門の方を確かめよう」と字で言われても、どこへ向かうか目で分からなかった（サニー「字だけでは分からない。絵で見せて」）。
// 出入口（exits の to.map）をたどる幅優先。いちばん少ない出入りで着く道の、最初の出入口を返す。描画しない。

/** @typedef {{ id: string, x: number, y: number, span?: number, dir?: string, to?: { map?: string } }} Exit */

/**
 * @param {Record<string, { exits?: Exit[] }>} maps @param {string} from いまのマップ @param {Set<string>} goals 目当てのあるマップ
 * @returns {Exit | null}
 */
export function nextExit(maps, from, goals) {
  if (!goals.size || goals.has(from)) return null;
  /** @type {Map<string, Exit>} どのマップへ、最初にどの出入口から出たか */ const first = new Map([[from, /** @type {any} */ (null)]]);
  const q = [from];
  while (q.length) {
    const id = /** @type {string} */ (q.shift());
    for (const e of maps[id]?.exits || []) {
      const to = e.to?.map; if (!to || first.has(to) || !maps[to]) continue;
      const head = id === from ? e : /** @type {Exit} */ (first.get(id)); first.set(to, head);
      if (goals.has(to)) return head;
      q.push(to);
    }
  }
  return null;
}

/** 出入口のしるしを置くマス：幅のある出入口はまん中。路地や扉なら、通りへ開いた口まで内側へたどる
 *（マップの端や路地の奥は、建物の板にかくれて見えない。2026-12-05 北の路地 y=0 のしるしが見えなかった）
 * @param {Exit} e @param {string[]} [collision] マップの collision（'.' が歩ける床） */
export function exitTile(e, collision) {
  const h = Math.floor(((e.span || 1) - 1) / 2), across = e.dir === 'left' || e.dir === 'right';
  const ix = e.dir === 'left' ? 1 : e.dir === 'right' ? -1 : 0, iy = e.dir === 'up' ? 1 : e.dir === 'down' ? -1 : 0;
  let x = e.x + (across ? 0 : h), y = e.y + (across ? h : 0);
  if (!collision) return { x: x + ix, y: y + iy };
  const floor = (/** @type {number} */ a, /** @type {number} */ b) => collision[b]?.[a] === '.';
  const sidesShut = (/** @type {number} */ a, /** @type {number} */ b) => (across ? !floor(a, b - 1) && !floor(a, b + 1) : !floor(a - 1, b) && !floor(a + 1, b));
  for (let k = 0; k < 8 && sidesShut(x, y) && floor(x + ix, y + iy); k++) { x += ix; y += iy; } /* 両わきが壁のあいだ（路地・扉）は進む。開いた所で止まる */
  if (x === e.x + (across ? 0 : h) && y === e.y + (across ? h : 0) && floor(x + ix, y + iy)) { x += ix; y += iy; } /* 端そのものには置かない */
  return { x, y };
}
