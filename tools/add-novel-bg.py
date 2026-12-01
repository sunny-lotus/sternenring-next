# 第1章のノベルの背景（美術室 ART-CH1-NOVEL-20261201、production/claude/pixel/元絵/第1章ノベル_v01/）を、ゲームで使う大きさの WebP にして assets/backdrops/novel/ へ写す。
# 元の PNG は変えない。何度流しても同じ結果。使い方：python -I tools/add-novel-bg.py
import os, json, hashlib
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '第1章ノベル_v01')
DST = os.path.join(ROOT, 'assets', 'backdrops', 'novel')
os.makedirs(DST, exist_ok=True)
# 画面いっぱいに敷くので 1600×900（スマホ横・PC どちらも足りる）。水彩なので画質 82 で見分けがつかない
NAMES = ['bg_otto_stall', 'bg_back_alley', 'bg_cart_street', 'bg_beast_street']
out = []
for n in NAMES:
    p = os.path.join(SRC, n + '.png')
    Image.open(p).convert('RGB').resize((1600, 900), Image.LANCZOS).save(os.path.join(DST, n + '.webp'), 'WEBP', quality=82, method=6)
    out.append({'file': n + '.webp', 'from': n + '.png', 'sha256_from': hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16], 'size': [1600, 900]})
json.dump({'source': 'production/claude/pixel/元絵/第1章ノベル_v01（美術室 ART-CH1-NOVEL-20261201、背景4の部分返し）', 'status': 'provisional', 'note': 'ゲームの大きさに縮めた WebP。元の PNG は美術室の物のまま', 'files': out},
          open(os.path.join(DST, 'source.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(NAMES), 'files', round(sum(os.path.getsize(os.path.join(DST, n + '.webp')) for n in NAMES) / 1024), 'KB')
