// 2階の部屋の窓の外を、屋根と空の見える絵に（2026-11-29 美術・演出室 内装_追加_v03 window_town_upper_day/night、ART-UPSTAIRS-WINDOW-20261129-DAY/NIGHT-v01、provisional）。
// 前は1階と同じ通りの家なみで、目の高さが同じに見えていた。名前に「（2階）」がある部屋で、町の窓（window_town_*）を使っているものだけを入れかえる（村・森・1階はそのまま）。
// 何度流しても同じ結果。tools/add-family-rooms.cjs を流し直したら、そのあとにもう一度流す。使い方：node tools/set-upper-windows.cjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const out = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const file = path.join(dir, f), m = JSON.parse(fs.readFileSync(file, 'utf8')), t = m.stage?.textures;
  if (!t || !/（2階）/.test(m.title || '')) continue;
  if (!/window_town_(upper_)?day/.test(t.winDay || '')) continue;
  t.winDay = 'district/window_town_upper_day.webp'; t.winNight = 'district/window_town_upper_night.webp';
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n'); out.push(m.id);
}
console.log(out.length + ' 室：' + out.join(' '));
