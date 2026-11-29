// 地面に寝かせて敷く絵（2026-11-29）。魔女の家の扉から庭のアーチへ、飛び石（美術室 魔女の家_v01 garden_stepping_stones。届いていたのに置いていなかった）。
// 地図の stage.groundDecals に書く（src/render/three-stage.js の buildExitMarks が描く）。地図のほかの物にはさわらない（何度流しても同じ結果）。
// 使い方：node tools/add-ground-decals.cjs（gen-norn-town.cjs で森の奥を作り直したら、そのあとにもう一度流す）
const fs = require('fs'), path = require('path');
const DECALS = {
  'erde-deep': { boards: { 'garden_stepping_stones': 'garden_stepping_stones.webp' }, list: [{ board: 'garden_stepping_stones', x: 17.5, z: 21.2, w: 2.6, d: 4.6, rot: 0 }] },
};
for (const [id, D] of Object.entries(DECALS)) {
  const p = path.join(__dirname, '..', 'data', 'maps', id + '.json'), m = JSON.parse(fs.readFileSync(p, 'utf8'));
  Object.assign(m.stage.townArt.boards, D.boards); m.stage.groundDecals = D.list;
  fs.writeFileSync(p, JSON.stringify(m, null, 2) + '\n'); console.log(id, '敷く絵', D.list.length);
}
