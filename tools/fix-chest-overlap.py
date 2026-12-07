# 1マスに置いた長持ち（shared_chest、w=1）が、幅 2.6 マスで隣のベッド・洋服かけ・おもちゃ箱・編み物かごに重なっていたのを直す（2026-12-07 自動改善）。
# 長持ちを高さ 0.5（幅 1.8 マス）にして少し手前へ。同じ列のすぐ隣の小物は、さらに手前へ出して見えるように。森の奥の家は手で置いたので、さわらない。何度流しても同じ結果。
# 使い方：<python> -I tools/fix-chest-overlap.py のあと node tools/build-maps-all.mjs
import json, glob, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SMALL = ('furn-toys_chest', 'furn-knitting_basket', 'furn-stool')
n = 0
for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'maps', 'norn-*.json'))):
    s = open(f, encoding='utf-8').read(); d = json.loads(s)
    if d.get('kind') != 'interior': continue
    items = [it for l in d.get('stage', {}).get('layers', []) for it in l.get('items', [])]
    for c in [it for it in items if it['asset'].endswith('furn-shared_chest') and it['w'] == 1]:
        c['standH'] = 0.5; c['nudgeZ'] = 0.15
        if any(it['asset'].endswith('furn-toys_chest') and it['y'] == c['y'] and it['x'] == c['x'] - 1 for it in items): c['nudgeX'] = 0.4  # 木馬が長持ちの前に重ならないように右へ
        for it in items:
            if it['asset'].endswith(SMALL) and it['y'] == c['y'] and abs(it['x'] - c['x']) == 1: it['nudgeZ'] = 0.35
    for it in items:
        if it['asset'].endswith('furn-toys_chest'): it['standH'] = 0.75  # 木馬がころがるのが見える大きさ（前は 0.6）
    out = json.dumps(d, ensure_ascii=False, indent=2) + '\n'
    if out != s: open(f, 'w', encoding='utf-8', newline='\n').write(out); n += 1
print(n)
