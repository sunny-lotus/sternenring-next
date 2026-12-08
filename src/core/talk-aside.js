// @ts-check
/**
 * 奥の人と話すあいだ、主人公が横へよける量（2026-12-09 自動改善）。
 * カメラは主人公の後ろにあるので、まっすぐ奥の人（店のカウンターの向こうの店主など）は、主人公の背中に隠れて見えない。
 * 見た目の位置だけの話で、マスの上の位置（core）は変えない。描画に依存しないのでテストできる。
 * @param {{ x: number, y: number, dir: string }} lead 主人公
 * @param {{ x: number, y: number } | null | undefined} spk 話す相手
 * @param {{ x: number, z: number }} cam カメラの位置（マス。x はマスのまん中を 0 とした値）
 * @param {(x: number) => boolean} free 主人公と同じ段の x に立てるか
 * @param {{ x: number, y: number }[]} others 仲間の見た目の位置
 * @returns {number} 右へ何マスよけるか（0＝よけない）
 */
export function talkAside(lead, spk, cam, free, others) {
  if (!spk || lead.dir !== 'up') return 0;
  const dy = lead.y - spk.y; if (dy < 0.5 || dy > 3) return 0;
  const ap = spk.x + (cam.x - spk.x) * dy / Math.max(1, cam.z - spk.y); // 相手とカメラを結ぶ線が、主人公の段で通る所
  if (Math.abs(ap - lead.x) >= 0.85) return 0; // もう見えている
  let best = 0, cost = Infinity;
  for (const s of [1, -1]) {
    const x = ap + s * 0.9, d = x - lead.x; if (Math.abs(d) > 1.4 || !free(x)) continue;
    const c = Math.abs(d) + (others.some((o) => Math.abs(o.x - x) < 0.6 && Math.abs(o.y - lead.y) < 1.5) ? 1 : 0);
    if (c < cost - 0.01) { cost = c; best = d; }
  }
  if (cost === Infinity) for (const s of [1, -1]) if (free(lead.x + s * 0.45) && Math.abs(lead.x + s * 0.45 - ap) > Math.abs(lead.x + best - ap)) best = s * 0.45; // 両どなりがふさがっていれば、自分のマスの中で
  return best;
}
