// 家の扉の横に、鉄枠の壁灯（2026-11-29）。美術・演出室 祭り_旗_v01 の lantern_iron_wall（ART-FESTIVAL-FLAGS-RETURN-20261126、provisional）。
// 届いていたのに置いていなかった（4室の点検「壁灯は未使用」）。祭りの花輪（add-town-props.cjs の garlands）を飾る家とは別の家（1軒おきの残り）の扉の右に、祭りでなくても置く。
// 扉の位置は家の絵の townArt.doors（花輪と同じ計算）。地図のほかの物にはさわらず、前に置いた壁灯（wallLamp: true）だけを入れかえる（何度流しても同じ結果）。
// 使い方：node tools/add-wall-lamps.cjs（add-town-props.cjs・gen-norn-town.cjs を流し直したら、そのあとにもう一度流す。gen-norn-town.cjs は町の板の一覧をほかの地図にも写すので、壁灯の板の名前もそちらに出る）
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const IMG = { 'house_home_2f.webp': [512, 511], 'house_a_narrow.webp': [271, 512], 'house_b_sideroof.webp': [512, 452], 'house_c_stepgable.webp': [358, 512], 'house_d_workshop.webp': [512, 487], 'house_e_archway.webp': [512, 463], 'house_f_corner.webp': [464, 512], 'inn_silver_deer.webp': [511, 512] }; // add-town-props.cjs と同じ
const LAMP = [371, 384], LW = 0.5, LH = LW * LAMP[1] / LAMP[0];
for (const id of ['norn-inn-street', 'norn-plaza']) {
  const file = path.join(dir, `${id}.json`), m = JSON.parse(fs.readFileSync(file, 'utf8')), t = m.stage.townArt;
  t.boards['lantern-iron-wall'] = 'lantern_iron_wall.webp';
  for (const l of m.stage.layers) l.items = l.items.filter((x) => !x.wallLamp);
  let k = 0, n = 0; const add = [];
  for (const l of m.stage.layers) for (const it of l.items) {
    if (!it.doorExit || !it.art || !IMG[it.art]) continue; const d = t.doors?.[it.art]; if (!d?.h || !d.cut?.x0) continue;
    if (!(k++ % 2)) continue; // 花輪の家（0・2・4…番目）は飛ばす
    const H = t.doorH / d.h, W = H * IMG[it.art][0] / IMG[it.art][1], left = it.x + it.w / 2 - W / 2, right = left + W * d.cut.x1, top = H * (1 - d.cut.y0);
    add.push({ band: l.band, item: { asset: 'placeholder:lantern-iron-wall', x: +(right + 0.06).toFixed(3), y: it.y, w: LW, h: it.h, standH: +(top * 0.92).toFixed(3), zOffset: 0.3, prop: true, solid: false, wallLamp: true } });
    n++;
  }
  for (const { band, item } of add) m.stage.layers.find((l) => l.band === band).items.push(item);
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
  console.log(id, '壁灯', n);
}
