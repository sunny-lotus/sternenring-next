// @ts-check
// 節のきまり（2026-12-31 サニー「ノルンの城壁内9ページで一節」「王道も合わせて一節」「エルデ森林も一節」「草原も一節」）。
// 節をまたぐ出口を通ると、世界の地図が開く。中身は data/sekai.json。描画には依存しない。
/** @typedef {{ id: string, name: string, cell: string, maps: string[], enter: { map: string, x: number, y: number, dir: string } }} Section */

const BACK = /** @type {Record<string, [number, number, string]>} */ ({ up: [0, 1, 'down'], down: [0, -1, 'up'], left: [1, 0, 'right'], right: [-1, 0, 'left'] });

/** そのページが入っている節。建物の中など、どの節でもなければ null @param {{sections: Section[]}} data @param {string} mapId */
export const sectionOf = (data, mapId) => data.sections.find((s) => s.maps.includes(mapId)) || null;

/** この出口は、節をまたぐか。またぐなら [出る節, 行き先の節] @param {{sections: Section[]}} data @param {string} mapId @param {any} exit @returns {[Section, Section]|null} */
export function crossing(data, mapId, exit) {
  const a = sectionOf(data, mapId), b = exit?.to?.map ? sectionOf(data, exit.to.map) : null;
  return a && b && a !== b ? [a, b] : null;
}

/** 行ったことのある節（その節のどれか1ページを歩いた） @param {{sections: Section[]}} data @param {Record<string, any>} flags */
export const visitedSections = (data, flags) => data.sections.filter((s) => s.maps.some((m) => flags['visited.' + m]));

/**
 * 地図でえらんだ節へ着くように、出口の行き先を決める。
 * もとの行き先ならそのまま、出てきた節なら門の内がわへもどる、ほかの節ならその節の入り口。
 * @param {any} exit 通った出口 @param {string} mapId 出口のあるページ @param {Section} from @param {Section} to 出口の先の節 @param {Section} chosen
 */
export function landing(exit, mapId, from, to, chosen) {
  if (chosen.id === to.id) return exit;
  if (chosen.id === from.id) { const [dx, dy, dir] = BACK[exit.dir] || BACK.down; return { ...exit, to: { map: mapId, exit: exit.id, arrive: { x: exit.x + dx, y: exit.y + dy, dir } } }; }
  const { map, x, y, dir } = chosen.enter; return { ...exit, to: { map, exit: '', arrive: { x, y, dir } } };
}
