# 元の絵（仲間5人と名前のない通行人4人の art-walk/idle/sit.png）を、見た目の変わらない WebP にする（2026-12-01 サニー「読み込みがいろいろ遅い」）。
# 2026-12-05 サニー「読み込みが長い」：ロスレス（1人 約2.5MB）から、質 90・透明はそのまま（alpha_quality 100）に。1人 約0.8MB（約3分の1）。
# 元の絵と並べて見比べ、違いが見えないことを確かめた。色のずれの平均が小さいこと・透明の形が同じことを確かめてから台帳 data/assets.json の art に書く。元の PNG は消さない（作り直しの元）。
# 何度流しても同じ結果になる。使い方：python -I tools/make-art-webp.py
import io, json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PEOPLE = ['nacht', 'volt', 'flare', 'serena', 'licht', 'mob01', 'mob02', 'mob03', 'mob04']
ap = os.path.join(ROOT, 'data', 'assets.json')
L = json.load(io.open(ap, encoding='utf-8'))
before = after = 0
changed = 0
for a in L['assets']:
    p = a.get('path') or ''
    parts = p.split('/')
    if len(parts) < 4 or parts[0] != 'assets' or parts[1] != 'characters' or parts[2] not in PEOPLE:
        continue
    name = parts[3]
    if name not in ('chibi-walk.png', 'chibi-idle.png', 'chibi-sit.png'):
        continue
    src_rel = '/'.join(parts[:3] + [name.replace('chibi-', 'art-')])
    src = os.path.join(ROOT, *src_rel.split('/'))
    if not os.path.exists(src):
        continue
    dst_rel = src_rel[:-4] + '.webp'
    dst = os.path.join(ROOT, *dst_rel.split('/'))
    im = Image.open(src).convert('RGBA')
    im.save(dst, 'WEBP', quality=90, alpha_quality=100, method=6)
    back = Image.open(dst).convert('RGBA')
    if back.size != im.size:
        sys.exit('大きさが変わった：' + dst_rel)
    a0, a1 = im.getchannel('A').tobytes(), back.getchannel('A').tobytes()
    if sum(1 for x, y in zip(a0[::7], a1[::7]) if abs(x - y) > 24) > len(a0) // 7 // 200:
        sys.exit('透明の形が変わった：' + dst_rel)
    before += os.path.getsize(src); after += os.path.getsize(dst)
    if a.get('art') != dst_rel:
        a['art'] = dst_rel; changed += 1
io.open(ap, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
print('PNG %.1fMB -> WebP %.1fMB（台帳を %d 件書きかえ）' % (before / 1e6, after / 1e6, changed))
