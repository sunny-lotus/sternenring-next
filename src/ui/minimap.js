// @ts-check
// ミニマップ（2026-11-30 サニー「ミニマップは欲しい人だけみれる設定に」）：設定「ミニマップ：あり」にした人だけ、町を歩いているあいだ画面の右上に小さな町の地図を出す。
// 中身はメニューの「地図」と同じ並び（src/core/town-map.js）。いまいる区画は金、始められる出来事のある区画に小さな点（金＝メイン、白＝サブ）。さわれない（下のゲームに指とクリックを渡す）。

/** 小さな地図の絵（SVG の文字列）。描画に依存しないのでテストできる @param {{ cells: {id:string,x:number,y:number}[], links: [string,string][], here: string|null, marks: Record<string,{main:number,sub:number}> }} T */
export function minimapSvg(T) {
  const CW = 26, CH = 16, GX = 6, GY = 6, P = 4;
  const xs = T.cells.map((c) => c.x), ys = T.cells.map((c) => c.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const W = (Math.max(...xs) - x0 + 1) * (CW + GX) - GX + P * 2, H = (Math.max(...ys) - y0 + 1) * (CH + GY) - GY + P * 2;
  /** @type {Record<string, {x:number,y:number}>} */ const at = {};
  for (const c of T.cells) at[c.id] = { x: P + (c.x - x0) * (CW + GX), y: P + (c.y - y0) * (CH + GY) };
  const roads = T.links.map(([a, b]) => (at[a] && at[b] ? `<line x1="${at[a].x + CW / 2}" y1="${at[a].y + CH / 2}" x2="${at[b].x + CW / 2}" y2="${at[b].y + CH / 2}" stroke="#d8c8a0" stroke-width="3" stroke-linecap="round"/>` : '')).join('');
  const cells = T.cells.map((c) => {
    const p = at[c.id], here = T.here === c.id, m = T.marks[c.id] || { main: 0, sub: 0 };
    return `<rect x="${p.x}" y="${p.y}" width="${CW}" height="${CH}" rx="3" fill="${here ? '#f2c860' : '#f6ecd4'}" stroke="${here ? '#8a5e0c' : '#8a6a3e'}" stroke-width="${here ? 1.8 : 0.8}"/>` +
      (m.main ? `<circle class="mm-main" cx="${p.x + CW - 5}" cy="${p.y + 5}" r="3" fill="#e0a52e" stroke="#5a3a10" stroke-width="0.8"/>` : '') +
      (m.sub ? `<circle class="mm-sub" cx="${p.x + (m.main ? CW - 13 : CW - 5)}" cy="${p.y + 5}" r="2.6" fill="#ffffff" stroke="#4a5670" stroke-width="0.8"/>` : '');
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${roads}${cells}</svg>`;
}

/** @param {{ town: () => any, enabled: () => boolean, hidden: () => boolean }} o */
export function createMinimap({ town, enabled, hidden }) {
  const box = document.createElement('div'); box.id = 'minimap'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  let key = '';
  function sync() {
    const show = enabled() && !hidden(); let T = null;
    if (show) { try { T = town(); } catch { T = null; } }
    const ok = !!T && T.inTown && T.cells?.length > 0;
    if (box.hidden === ok) box.hidden = !ok;
    if (!ok) return;
    const k = T.here + '|' + JSON.stringify(T.marks);
    if (k !== key) { key = k; box.innerHTML = minimapSvg(T); }
  }
  setInterval(sync, 700);
  return { sync };
}
