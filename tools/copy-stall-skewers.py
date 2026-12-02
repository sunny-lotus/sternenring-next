# 屋台の手伝い（物語用）の手元の串：美術室の紙巻き串焼き6枚（2026-12-02 ART-STALL-WRAPPED-SKEWERS-20261202 rev1。
# production/claude/pixel/元絵/串焼き_紙巻き_v01、256×512 RGBA）を WebP にして assets/mini/kushiyaki/ へ写す。元の PNG は変えない。
# 使い方：python -I tools/copy-stall-skewers.py <STERNENRING_RPG_NEXT のフォルダ>
import os, sys
from PIL import Image
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '串焼き_紙巻き_v01')
OUT = os.path.join(ROOT, 'assets', 'mini', 'kushiyaki')
for flav in ('plain', 'sauce', 'salt'):
    for paper in ('no_paper', 'paper'):
        name = f'skewer_{flav}_{paper}'
        im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
        im = im.resize((128, 256), Image.LANCZOS)  # 画面では横 30〜42px。2倍の細かさで足りる
        im.save(os.path.join(OUT, f'stall_{name}.webp'), 'WEBP', quality=88, method=6)
        print(name, os.path.getsize(os.path.join(OUT, f'stall_{name}.webp')))
