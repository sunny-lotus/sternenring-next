# 手記・本棚の小さな札の絵（*.thumb.webp）を、本の場面の絵・短編の絵から縮めて作る（2026-12-05 自動改善）。
# 札は 76×57px（済んだ札は 44×33）なので、2倍の細かさ（幅 160px）で十分。元の絵は変えない。
# 使い方：python -I tools/make-thumbs.py （NEXT のフォルダで）
import json, os, sys
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def j(p): return json.load(open(os.path.join(root, p), encoding='utf-8'))
paths = set()
books = j('data/books.json'); books = books.get('books', books) if isinstance(books, dict) else books
for b in books:
    img = (b.get('scene') or {}).get('image')
    if img: paths.add(img)
cases = j('data/mysteries.json'); cases = cases.get('cases', cases) if isinstance(cases, dict) else cases
for c in cases:
    if c.get('story'): continue
    t = c.get('thumb') or next(iter((c.get('images') or {}).values()), None)
    if t: paths.add(t)
for p in sorted(paths):
    src = os.path.join(root, p); dst = src[:-5] + '.thumb.webp'
    im = Image.open(src); w = 160; h = round(im.height * w / im.width)
    im.convert('RGB').resize((w, h), Image.LANCZOS).save(dst, 'WEBP', quality=82)
    print(p, '->', os.path.getsize(dst), 'bytes')
