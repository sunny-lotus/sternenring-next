// @ts-check
/** 地図の題「ノルン・銀鹿亭前」の、町の名前（「・」の前）。町が変わった時だけ地名の札を出すのに使う（2026-12-04 自動改善） @param {string} title */
export function townOf(title) { return String(title || '').split('・')[0].trim(); }
/** 画面に出す地名：作り手の書き込み「（仮）」「（仮・無人）」「（試し）」「（東の壁 案B…）」は外す（データの題はそのまま）。「（2階）」「（交易と荷）」のような説明は残す（2026-12-04 自動改善：部屋に入ると「（仮・無人）」が左上に出ていた） @param {string} title */
export function shownTitle(title) { return String(title || '').replace(/（[^（）]*(?:仮|試し|試作|案[A-Z])[^（）]*）/g, '').trim(); }
