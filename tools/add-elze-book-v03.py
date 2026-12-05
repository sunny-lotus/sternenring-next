# 推理本『エルゼはどこへ』の絵を美術室 v03 に（2026-12-06 納品：本の謎_エルゼはどこへ_v03）。
# 場面.png（1200×900。奥に門番を描きこみ、荷袋を消した版）→ scene.webp と手記の小さな札 scene.thumb.webp。
# 地図台.png（1200×475。場面の y425 から下に貼る。羊皮紙・4つの枠・道・西門の短い印が描いてある。字・札・矢印は無し）→ map_board.webp。
# 元の PNG は変えない。何度流しても同じ。使い方：<python> -I tools/add-elze-book-v03.py
import os, json, hashlib
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'pixel', '元絵', '本の謎_エルゼはどこへ_v03')
OUT = os.path.join(ROOT, 'assets', 'books', 'norn-elze')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]
sc = Image.open(os.path.join(SRC, '場面.png')).convert('RGB'); assert sc.size == (1200, 900)
sc.save(os.path.join(OUT, 'scene.webp'), quality=86, method=6)
sc.resize((160, 120), Image.LANCZOS).save(os.path.join(OUT, 'scene.thumb.webp'), quality=80, method=6)
mb = Image.open(os.path.join(SRC, '地図台.png')).convert('RGB'); assert mb.size == (1200, 475)
mb.save(os.path.join(OUT, 'map_board.webp'), quality=86, method=6)
sp = os.path.join(OUT, 'source.json'); J = json.load(open(sp, encoding='utf-8'))
J['files'] = [f for f in J['files'] if f['file'] not in ('scene.webp', 'map_board.webp')] + [
    {'file': 'scene.webp', 'from': '../本の謎_エルゼはどこへ_v03/場面.png', 'sha256_from': sha(os.path.join(SRC, '場面.png'))},
    {'file': 'map_board.webp', 'from': '../本の謎_エルゼはどこへ_v03/地図台.png', 'sha256_from': sha(os.path.join(SRC, '地図台.png'))}]
open(sp, 'w', encoding='utf-8', newline='\n').write(json.dumps(J, ensure_ascii=False, indent=2) + '\n'); print('ok')
