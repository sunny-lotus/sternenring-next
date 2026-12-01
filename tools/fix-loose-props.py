# 床に直に置かれた食器・ビン（loose-props：shared_pottery・shared_bottles）を、同じ部屋の机・カウンターの上へ移す（2026-11-30 サニー「ビンや食器が直置きはないかな」）。
# 一つ目は机の右はし、二つ目は左はし。机が一つしか無い部屋で三つ目があれば、置き場が無いので外す（その旨を note に書かない＝消す）。
# 高さ：liftY＝机の standH の 0.72 倍（卓の上面のあたり）、nudgeZ 0.3（同じマスの机より手前）。何度流しても同じ結果。使い方：<python> -I tools/fix-loose-props.py
import json, glob, re, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SURF = re.compile(r'table|counter|kneading|cutting|sort_table|desk|workbench')
LOOSE = re.compile(r'furn-shared_(pottery|bottles)$')
changed = []
for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'maps', '*.json'))):
    s = open(f, encoding='utf-8').read(); d = json.loads(s)
    layers = d.get('stage', {}).get('layers', [])
    items = [it for l in layers for it in l.get('items', [])]
    loose = [it for it in items if LOOSE.search(str(it.get('asset', '')))]
    surfs = [it for it in items if SURF.search(str(it.get('asset', ''))) and not it.get('liftY')]
    if not loose or not surfs: continue
    t = surfs[0]; tw = t.get('w') or 1
    drop = []
    for i, it in enumerate(loose):
        if i >= 2: drop.append(it); continue
        iw = it.get('w') or 1  # 物の幅も見る（2つ幅のビンが机のはしからはみ出していた。2026-12-01）
        it['x'] = max(t['x'], t['x'] + tw - iw) if i == 0 else t['x']; it['y'] = t['y']; it['liftY'] = round((t.get('standH') or 1.2) * 0.72, 2); it['nudgeZ'] = 0.3
        it['note'] = '机・カウンターの上（2026-11-30 サニー「ビンや食器が直置きはないかな」。tools/fix-loose-props.py）'
    for l in layers: l['items'] = [it for it in l.get('items', []) if not any(it is x for x in drop)]
    out = json.dumps(d, ensure_ascii=False, indent=2) + '\n'
    if out != s: open(f, 'w', encoding='utf-8', newline='\n').write(out); changed.append(os.path.basename(f) + (' (外した %d)' % len(drop) if drop else ''))
print(len(changed)); print('\n'.join(changed))
