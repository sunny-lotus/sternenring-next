// 第1章の通し（2026-12-01）：tools/sim-ch1.mjs が、新しい記録から羽根ペン・手がかりをたどって、章の終わりの札（story.norn.8）まで行ける
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('第1章を、はじめから章の終わりの札まで通せる（行き詰まりがない）', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/sim-ch1.mjs', import.meta.url))], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stdout.split('\n').slice(-8).join('\n'));
  for (const k of ['story.norn.1-3', '推理本：norn-elze を解いた', /* v07：戻ってこない人の最後から推理本を開く（2026-12-06）。前は 包みは本を開く前の会話（3-book）で見つかる。前の道 6c-tray は通らない（2026-12-02 行の set も立てるようにした） */ 'mystery.norn-elze.ending', 'story.norn.gate', 'story.erde.4e', '戦い ch1man', 'story.erde.7', 'story.norn.back', 'story.norn.8']) assert.ok(r.stdout.includes(k), k + ' を通った');
  assert.match(r.stdout, /story\.norn\.8（\d+行）［chapter-end］/);
});
