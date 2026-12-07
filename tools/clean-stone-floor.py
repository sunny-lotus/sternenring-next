"""室内の石の床から落ち葉を消す（元の mat_floor_stone.webp は残し、mat_floor_stone_in.webp を作る）。
葉のところへ、同じ絵の近くの石と目地を、ふちをぼかして写すだけ。絵は描き足さない。"""
from PIL import Image, ImageDraw, ImageFilter
D = 'assets/interiors/district/'
src = Image.open(D + 'mat_floor_stone.webp').convert('RGB')
out = src.copy()
# 消すところ (左, 上, 右, 下) と、写すもとのずれ (dx, dy)
for x0, y0, x1, y1, dx, dy in [
    (758, 72, 818, 136, -58, 0),
    (62, 146, 132, 244, 72, 0),
    (384, 342, 414, 372, 0, 34),
    (678, 400, 744, 460, -357, 222),
    (56, 638, 98, 676, 278, -6),
    (293, 646, 323, 676, 31, 0),
    (92, 850, 154, 904, 62, 0),
    (906, 692, 996, 776, -98, 0),
]:
    w, h, p = x1 - x0, y1 - y0, 6
    patch = src.crop((x0 + dx - p, y0 + dy - p, x1 + dx + p, y1 + dy + p))
    m = Image.new('L', patch.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((p - 1, p - 1, p + w, p + h), 10, fill=255)
    out.paste(patch, (x0 - p, y0 - p), m.filter(ImageFilter.GaussianBlur(3)))
out.save(D + 'mat_floor_stone_in.webp', quality=90, method=6)
