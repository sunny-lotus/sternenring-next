// 机・カウンターの上に置いた物（liftY のある食器・ビン）は、机の幅の中に収まる（2026-12-01：雑貨屋のカウンターの2つ幅のビンが、はしから1マス空中にはみ出していた）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const SURF = /table|counter|kneading|cutting|sort_table|desk|workbench/;

test('机の上の物は、同じ列の机の幅の中にある', () => {
  const bad = []; let n = 0;
  for (const id of J('data/world.json').maps) {
    const m = J('data/maps/' + id + '.json');
    const items = (m.stage?.layers || []).flatMap((l) => l.items || []);
    const surfs = items.filter((t) => SURF.test(String(t.asset || '')) && !t.liftY);
    for (const it of items.filter((x) => x.liftY && /furn-shared_(pottery|bottles)$/.test(String(x.asset || '')))) {
      n++;
      const w = it.w || 1;
      if (!surfs.some((t) => t.y === it.y && it.x >= t.x && it.x + w <= t.x + (t.w || 1))) bad.push(`${id}：${it.asset}（${it.x},${it.y} 幅${w}）`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n >= 10, '拾えている（' + n + '）');
});
