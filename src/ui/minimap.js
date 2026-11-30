// @ts-check
// ミニマップ（2026-11-30 サニー「ミニマップは欲しい人だけみれる設定に」）：設定「ミニマップ：あり」にした人だけ、町を歩いているあいだ画面の右上に小さな町の地図を出す。
// 中身はメニューの「地図」と同じ並び（src/core/town-map.js）。いまいる区画は金、始められる出来事のある区画に小さな点（金＝メイン、白＝サブ）。さわれない（下のゲームに指とクリックを渡す）。

/** 小さな地図の絵（SVG の文字列）。描画に依存しないのでテストできる @param {{ cells: {id:string,x:number,y:number}[], links: [string,string][], here: string|null, marks: Record<string,{main:number,sub:number}>, visited?: Record<string, boolean>, gates?: {from:string, side:string}[], shops?: Record<string, any[]>, spot?: {u:number, v:number}|null }} T */
export function minimapSvg(T) {
  const CW = 26, CH = 16, GX = 6, GY = 6, P = (T.gates || []).length ? 12 : 4; /* 門があるときは、外へのびる点線のぶん余白を広く */
  const xs = T.cells.map((c) => c.x), ys = T.cells.map((c) => c.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const W = (Math.max(...xs) - x0 + 1) * (CW + GX) - GX + P * 2, H = (Math.max(...ys) - y0 + 1) * (CH + GY) - GY + P * 2;
  /** @type {Record<string, {x:number,y:number}>} */ const at = {};
  for (const c of T.cells) at[c.id] = { x: P + (c.x - x0) * (CW + GX), y: P + (c.y - y0) * (CH + GY) };
  const roads = T.links.map(([a, b]) => (at[a] && at[b] ? `<line x1="${at[a].x + CW / 2}" y1="${at[a].y + CH / 2}" x2="${at[b].x + CW / 2}" y2="${at[b].y + CH / 2}" stroke="#d8c8a0" stroke-width="3" stroke-linecap="round"/>` : '')).join('');
  const cells = T.cells.map((c) => {
    const p = at[c.id], here = T.here === c.id, m = T.marks[c.id] || { main: 0, sub: 0 }, yet = !here && !!T.visited && !T.visited[c.id]; /* yet：まだ行っていない区画は、うすく点線（メニューの地図と同じ。2026-11-30） */
    return `<rect class="${yet ? 'mm-yet' : 'mm-cell'}" x="${p.x}" y="${p.y}" width="${CW}" height="${CH}" rx="3" fill="${here ? '#f2c860' : yet ? 'rgba(246,236,212,.35)' : '#f6ecd4'}" stroke="${here ? '#8a5e0c' : '#8a6a3e'}" stroke-width="${here ? 1.8 : 0.8}"${yet ? ' stroke-dasharray="2 2"' : ''}/>` +
      (m.main ? `<circle class="mm-main" cx="${p.x + CW - 5}" cy="${p.y + 5}" r="3" fill="#e0a52e" stroke="#5a3a10" stroke-width="0.8"/>` : '') +
      (m.sub ? `<circle class="mm-sub" cx="${p.x + (m.main ? CW - 13 : CW - 5)}" cy="${p.y + 5}" r="2.6" fill="#ffffff" stroke="#4a5670" stroke-width="0.8"/>` : '') +
      ((T.shops || {})[c.id]?.length ? `<rect class="mm-shop" x="${p.x + CW - 8.5}" y="${p.y + CH - 8.5}" width="6" height="6" rx="1.2" fill="#7a4a22" stroke="#e8c27a" stroke-width="0.9"/>` : '') + /* 店のある区画：右下に小さな茶色の札（地図の「店」と同じ色。左上だと立っている所の点と重なった。2026-11-30） */
      (here && T.spot ? `<circle class="mm-me" cx="${(p.x + Math.min(0.92, Math.max(0.08, T.spot.u)) * CW).toFixed(1)}" cy="${(p.y + Math.min(0.88, Math.max(0.12, T.spot.v)) * CH).toFixed(1)}" r="2.3" fill="#c8402a" stroke="#fff6e0" stroke-width="0.9"/>` : ''); /* いま立っている所（区画の中の位置。いちばん上に描く。2026-11-30） */
  }).join('');
  /* 地方の外へ出る門：区画のはしから外へ、短い点線（どちらへ出られるか。2026-11-30） */
  const D = /** @type {Record<string, number[]>} */ ({ W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] });
  const gates = (T.gates || []).map((g) => { const a = at[g.from], d = D[g.side]; if (!a || !d) return ''; const cx = a.x + CW / 2, cy = a.y + CH / 2, x1 = cx + d[0] * (CW / 2), y1 = cy + d[1] * (CH / 2);
    return `<line class="mm-gate" x1="${x1}" y1="${y1}" x2="${x1 + d[0] * (P - 1)}" y2="${y1 + d[1] * (P - 1)}" stroke="#f2d48a" stroke-width="2.4" stroke-dasharray="2.5 2" stroke-linecap="round"/><path d="M${x1 + d[0] * (P - 1)} ${y1 + d[1] * (P - 1)} l${-d[0] * 3 - d[1] * 3} ${-d[1] * 3 - d[0] * 3} M${x1 + d[0] * (P - 1)} ${y1 + d[1] * (P - 1)} l${-d[0] * 3 + d[1] * 3} ${-d[1] * 3 + d[0] * 3}" stroke="#f2d48a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${roads}${gates}${cells}</svg>`;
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
    const k = T.here + '|' + JSON.stringify(T.marks) + '|' + JSON.stringify(T.visited || {}) + '|' + Object.keys(T.shops || {}).join(',') + '|' + (T.spot ? Math.round(T.spot.u * 12) + ',' + Math.round(T.spot.v * 8) : ''); /* 歩いて区画の中の位置が変わったら描きなおす */
    if (k !== key) { key = k; box.innerHTML = minimapSvg(T); }
  }
  setInterval(sync, 700);
  return { sync };
}
