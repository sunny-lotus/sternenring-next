# 会話の立ち絵（PNG）を、画素を1つも変えずに WebP（ロスレス）へ作り直す（2026-12-11 重さの点検）。14.4MB → 8.5MB。
# 見える画素と透明度が元と同じかを1枚ずつ確かめ、ちがえば止まる。元の PNG は消す（git の履歴と、制作共有の美術室の納品に残る）。
# 使い方: python -X utf8 tools/portraits-webp.py   そのあと data/assets.json と index.html の名前も .webp に書きかえる（このツールがする）
import glob, io, os, re
import numpy as np
from PIL import Image
before = after = 0
for f in sorted(glob.glob('assets/portraits/*/*.png')):
    im = Image.open(f).convert('RGBA'); b = io.BytesIO()
    im.save(b, 'WEBP', lossless=True, quality=100, method=6)
    p, q = np.asarray(im), np.asarray(Image.open(b).convert('RGBA')); see = p[..., 3] > 0
    assert (p[..., 3] == q[..., 3]).all() and (p[see] == q[see]).all(), f + ' の画素が変わった'
    before += os.path.getsize(f); after += b.tell()
    with open(f[:-4] + '.webp', 'wb') as w: w.write(b.getvalue())
    os.remove(f)
for f in ('data/assets.json', 'index.html', 'tests/niwake.test.mjs'):
    with open(f, encoding='utf8', newline='') as r: s = r.read()
    t = re.sub(r'(assets/portraits/[a-z0-9_/-]+)\.png', r'\1.webp', s)
    if t != s:
        with open(f, 'w', encoding='utf8', newline='') as w: w.write(t)
print(f'{before//1024}KB → {after//1024}KB')
