# 第1章の推理（ミステリーページ「エルゼはどこへ」）の絵を、美術室の絵からゲームへ写す（2026-12-01 美術室 pixel/元絵/本の謎_エルゼはどこへ_v01：場面・荷袋6つ・盆）。
# 前は Claude の仮（店先の背景＋町の人のちび水彩＋木の板、荷袋はコードの絵）だった。元の PNG は変えない。何度流しても同じ結果。使い方：python -I tools/make-ch1-book.py
# 位置（人・盆・荷袋のさわる範囲）は data/books.json の scene（tools/apply-ch1-v02.py が書く）。位置表はまだ届いていないので、絵から Claude が測った
import os, json, hashlib
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '本の謎_エルゼはどこへ_v01')
DST = os.path.join(ROOT, 'assets', 'books', 'norn-elze'); os.makedirs(DST, exist_ok=True)
out = []
def put(src, name, size, q, mode):
    p = os.path.join(SRC, src); im = Image.open(p).convert(mode)
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(DST, name), 'WEBP', quality=q, method=6)
    out.append({'file': name, 'from': src, 'sha256_from': hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]})
put('場面.png', 'scene.webp', None, 86, 'RGB')
for i in range(1, 7): put(f'荷袋{i}.png', f'b{i}.webp', (256, 320), 90, 'RGBA')
put('盆.png', 'tray.webp', (384, 240), 90, 'RGBA')
json.dump({'source': 'production/claude/pixel/元絵/本の謎_エルゼはどこへ_v01（美術室）', 'status': 'provisional', 'files': out}, open(os.path.join(DST, 'source.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(out), 'files', round(sum(os.path.getsize(os.path.join(DST, o['file'])) for o in out) / 1024), 'KB')
