# 第1章の男の敵絵をドット絵にする（2026-12-01。美術室 ART-CH1-MAN-BATTLE-20261201 の元絵 → battle/img/enemies/sr-ch1man.png）。
# ほかの sr-*.png と同じ作り：高さ＝戦場の高さ×80 マス（男は仮に 2.2 → 176）、色は 96 まで、ふちの半透明はなくす（0 か 255）。左右反転はしない（短刀は右手のまま）。
# 元絵：production/claude/pixel/元絵/第1章_男の戦闘絵_v01/ch1_man_battle_source.png（768×1024）。何度流しても同じ結果。
import os, sys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '第1章_男の戦闘絵_v01', 'ch1_man_battle_source.png')
H = 176  # 2.2 × 80
im = Image.open(SRC).convert('RGBA')
im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
w = round(im.width * H / im.height)
small = im.resize((w, H), Image.LANCZOS)
a = small.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
rgb = Image.new('RGB', small.size, (0, 0, 0)); rgb.paste(small.convert('RGB'), mask=a)
q = rgb.quantize(colors=96, method=Image.Quantize.MEDIANCUT).convert('RGB')
out = Image.new('RGBA', small.size, (0, 0, 0, 0)); out.paste(q, mask=a)
dst = os.path.join(ROOT, 'battle', 'img', 'enemies', 'sr-ch1man.png')
out.save(dst, optimize=True)
print(dst, out.size, len(out.getcolors(1 << 20)))
