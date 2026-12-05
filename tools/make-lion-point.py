# 戦いの案内でさす向きのライオン（美術室 相棒_ライオン_案内_v01）。2026-12-06 サニー「ライオンのたてがみきれてる」「指差しの顔へん 新しいのあるよ」：
# ・2026-12-06 昼：3方向とも美術室 相棒_ライオン_案内_v03（短い前足・細い尾・額の眉を戻し、黒目の真上の余分な線だけ消した版。サニー「ライオンの額の眉毛は戻しました」）。v01・v02 は使わない
# ・絵のある所（不透明の外枠）で切り、まわりに 3% の余白をつけて、高さ 420 にちぢめる。たてがみ・尾・足を切らない（前の版は上と左右が切れていた）
# 使い方：<python> -I tools/make-lion-point.py
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'pixel', '元絵', '相棒_ライオン_案内_v03')
OUT = os.path.join(ROOT, 'assets', 'ui', 'guide')
for side, name in [('right', 'lion_point_right.png'), ('left', 'lion_point_left.png'), ('down', 'lion_point_down.png')]:
    im = Image.open(os.path.join(SRC, name)).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 8 else 0); box = a.getbbox(); im = im.crop(box); w, h = im.size
    pad = round(max(w, h) * 0.03); c = Image.new('RGBA', (w + pad * 2, h + pad * 2), (0, 0, 0, 0)); c.paste(im, (pad, pad))
    W, H = c.size; out = c.resize((round(420 * W / H), 420), Image.LANCZOS)
    out.save(os.path.join(OUT, 'lion_point_' + side + '.webp'), quality=90, method=6); print(side, name, out.size, out.getbbox())
