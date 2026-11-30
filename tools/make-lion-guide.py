# メニューの案内役のライオン（2026-11-30 DEV-LION-MENU-GUIDE：サニー「このライオンがチュートリアルしてくれる」）。
# 元絵：production/claude/pixel/元絵/相棒_ライオン_v01/lion_normal_front_v02.png（美術室の清掃済み v02。描き直さない）。
# 出すもの：assets/ui/guide/lion_full.webp（全身、高さ 420）と lion_face.webp（顔のまわり、160 四方）。何度流しても同じ結果。
# 使い方：<python> -I tools/make-lion-guide.py
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '相棒_ライオン_v01', 'lion_normal_front_v02.png')
OUT = os.path.join(ROOT, 'assets', 'ui', 'guide'); os.makedirs(OUT, exist_ok=True)
im = Image.open(SRC).convert('RGBA'); box = im.getbbox(); im = im.crop(box); w, h = im.size
full = im.resize((round(420 * w / h), 420), Image.LANCZOS); full.save(os.path.join(OUT, 'lion_full.webp'), quality=90, method=6)
side = min(w, round(h * 0.66)); x0 = (w - side) // 2; face = im.crop((x0, 0, x0 + side, side)).resize((160, 160), Image.LANCZOS); face.save(os.path.join(OUT, 'lion_face.webp'), quality=90, method=6)
print('full', full.size, 'face', face.size, 'src', (w, h))
