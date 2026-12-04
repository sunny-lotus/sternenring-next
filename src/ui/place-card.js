// @ts-check
/** 地図の題「ノルン・銀鹿亭前」の、町の名前（「・」の前）。町が変わった時だけ地名の札を出すのに使う（2026-12-04 自動改善） @param {string} title */
export function townOf(title) { return String(title || '').split('・')[0].trim(); }
/** 画面に出す地名：作り手の「（仮）」は外す（データの題はそのまま） @param {string} title */
export function shownTitle(title) { return String(title || '').replace(/（仮）/g, '').trim(); }
