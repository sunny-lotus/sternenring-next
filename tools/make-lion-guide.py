# メニューの案内役のライオン（2026-11-30 DEV-LION-MENU-GUIDE：サニー「このライオンがチュートリアルしてくれる」）。
# 元絵：production/claude/pixel/元絵/相棒_ライオン_v01/lion_normal_front_v02.png（美術室の清掃済み v02。描き直さない）。
# 出すもの：assets/ui/guide/lion_full.webp（全身、高さ 420）と lion_face.webp（顔のまわり、160 四方）。何度流しても同じ結果。
# 使い方：<python> -I tools/make-lion-guide.py
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'pixel', '元絵', '相棒_ライオン_v01', 'lion_normal_front_v02.png')
OUT = os.path.join(ROOT, 'assets', 'ui', 'guide'); os.makedirs(OUT, exist_ok=True)
im = Image.open(SRC).convert('RGBA'); box = im.getbbox(); im = im.crop(box); w, h = im.size
full = im.resize((round(420 * w / h), 420), Image.LANCZOS); full.save(os.path.join(OUT, 'lion_full.webp'), quality=90, method=6)
# 顔：たてがみが左右も下も切れないように、頭（上から 0.72）を幅いっぱいで切り、正方形のまん中に置く（2026-12-06 サニー「ライオンのたてがみきれてる」。前は幅を 0.66 にせばめて左右が切れていた）
hh = round(h * 0.72); head = im.crop((0, 0, w, hh)); side = max(w, hh); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(head, ((side - w) // 2, (side - hh) // 2)); face = sq.resize((160, 160), Image.LANCZOS); face.save(os.path.join(OUT, 'lion_face.webp'), quality=90, method=6)
print('full', full.size, 'face', face.size, 'src', (w, h))
