"""スマホ用の人物の絵を作る：台帳（data/assets.json）の art-*.webp を縦横6割にした写しを、同じ場所に phone-*.webp で置く。
元の絵は変えない。art-*.webp を足したり描きなおしたりしたら、プロジェクトの一番上で  python tools/make-phone-cast.py  をもう一度。"""
import json
from PIL import Image
n = 0
for a in json.load(open('data/assets.json', encoding='utf-8'))['assets']:
    p = a.get('art') or ''
    if '/art-' not in p or not p.endswith('.webp') or '/nacht/' in p: continue  # ナハトは使わない（src/data.js）
    im = Image.open(p).convert('RGBA'); w, h = im.size
    H = round(h / 4 * .6) * 4  # 4段（向き）で割り切れる高さ
    im.convert('RGBa').resize((round(w * H / h), H), Image.LANCZOS).convert('RGBA').save(p.replace('/art-', '/phone-'), quality=88, method=6); n += 1
print(n, '枚')
