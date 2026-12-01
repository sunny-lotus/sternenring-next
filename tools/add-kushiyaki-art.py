# 屋台のミニゲームの絵（美術室 ART-KUSHI-STALL-20261201、production/claude/pixel/元絵/串焼き屋の屋台_v01/）を、ゲームで使う大きさの WebP にして assets/mini/kushiyaki/ へ写す。
# 元の PNG は変えない。何度流しても同じ結果。使い方：python -I tools/add-kushiyaki-art.py
import os, json, hashlib
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '串焼き屋の屋台_v01')
DST = os.path.join(ROOT, 'assets', 'mini', 'kushiyaki')
os.makedirs(DST, exist_ok=True)

# (元のファイル, 書き出す名前, 幅, 高さ, 画質)。串・印・人は画面で小さく出すので2倍くらいの大きさに。背景は画質を少し落としても水彩なので見分けがつかない
JOBS = []
for meat in ('chicken', 'pork', 'beef'):
    for z in ('under', 'just', 'well', 'burnt'):
        JOBS.append((f'skewer_{meat}_{z}.png', f'skewer_{meat}_{z}.webp', 80, 180, 92))
    JOBS.append((f'meat_icon_{meat}.png', f'meat_{meat}.webp', 96, 96, 92))
for f in ('sauce', 'salt'):
    JOBS.append((f'flavor_{f}.png', f'flavor_{f}.webp', 80, 180, 92))
for c in ('regular_01', 'regular_02', 'regular_03', 'hurry', 'bulk'):
    JOBS.append((f'customer_{c}.png', f'customer_{c}.webp', 120, 120, 90))
JOBS += [('grill_normal.png', 'grill_normal.webp', 900, 270, 88), ('grill_bright.png', 'grill_bright.webp', 900, 270, 88),
         ('serving_board.png', 'serving_board.webp', 360, 120, 88), ('festival_background.png', 'festival_background.webp', 1600, 900, 82)]

out = []
for src, name, w, h, q in JOBS:
    p = os.path.join(SRC, src)
    im = Image.open(p).convert('RGBA').resize((w, h), Image.LANCZOS)
    d = os.path.join(DST, name)
    im.save(d, 'WEBP', quality=q, method=6)
    out.append({'file': name, 'from': src, 'sha256_from': hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16], 'size': [w, h]})
json.dump({'source': 'production/claude/pixel/元絵/串焼き屋の屋台_v01（美術室 ART-KUSHI-STALL-20261201）', 'status': 'provisional', 'note': 'ゲームの大きさに縮めた WebP。元の PNG は美術室の物のまま', 'files': out},
          open(os.path.join(DST, 'source.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
tot = sum(os.path.getsize(os.path.join(DST, j[1])) for j in JOBS)
print(len(JOBS), 'files', round(tot / 1024), 'KB')
