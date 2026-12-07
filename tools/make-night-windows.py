# 銀鹿亭の窓の、夜の絵を作る（2026-12-07 自動改善）。元絵は変えず、ガラスの所だけを夜の青にした別ファイルを書く。枠・カーテン・石はそのまま。
# 使い方（この作業場所で）：python -I tools/make-night-windows.py
from collections import deque
from PIL import Image, ImageFilter
D = 'assets/interiors/silver-deer/'

def fill(im, seeds, ok):
    """種の点から、ok の色がつづく所だけをぬり広げる（＝ガラス1枚ずつ）"""
    px, (w, h) = im.load(), im.size
    m = Image.new('L', im.size, 0); mp = m.load()
    for s in seeds:
        q = deque([s])
        while q:
            x, y = q.popleft()
            if not (0 <= x < w and 0 <= y < h) or mp[x, y] or not ok(px[x, y]): continue
            mp[x, y] = 255; q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)) # 小さな穴をうめる

def night(src, out, seeds, ok):
    a = Image.open(D + src).convert('RGBA'); m = fill(a, seeds, ok); px, mp = a.load(), m.load(); h = a.height
    for y in range(h):
        for x in range(a.width):
            k = mp[x, y] / 255
            if not k: continue
            r, g, b, al = px[x, y]; v = (r + g + b) / 765; t = y / h # 水彩のむらは明るさで残し、上は濃い紺、下は少し明るい青
            n = [v * c for c in (34 + 30 * t, 46 + 36 * t, 100 + 36 * t)]
            px[x, y] = (*[round(c * (1 - k) + d * k) for c, d in zip((r, g, b), n)], al)
    a.save(D + out, quality=88, method=6); print(out, a.size)

night('window.webp', 'window_night.webp', [(218, 285), (548, 285), (218, 727), (548, 727)], lambda c: c[2] > 105 and c[0] > 215)
S = 768 / 525
pts = [(230, 230), (298, 230), (195, 250), (332, 250), (170, 345), (228, 345), (298, 345), (355, 345), (155, 450), (228, 450), (298, 450), (370, 450), (160, 555), (228, 555), (298, 555), (360, 555), (183, 262), (345, 262), (238, 141), (282, 141)]
night('window_arch.webp', 'window_arch_night.webp', [(round(x * S), round(y * S)) for x, y in pts], lambda c: c[2] > 184 and c[0] > 234)
