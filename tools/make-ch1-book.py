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
# 場面の絵は、美術室がルッツ（左）だけ年齢を直した v02（2026-12-05 ART-LUTZ-PORTRAIT-AGE-20261205 revision3：v03 の立ち絵を同じ範囲に合成。
#  ルッツの四角 [80,140,300,280] の外は v01 と1画素も変わらない）。前に Claude が v03 を重ねていた仮は、これで要らなくなったので消した
V2 = os.path.join(os.path.dirname(SRC), '本の謎_エルゼはどこへ_v02_ルッツ年齢')
p = os.path.join(V2, '場面.png'); Image.open(p).convert('RGB').save(os.path.join(DST, 'scene.webp'), 'WEBP', quality=86, method=6)
out.append({'file': 'scene.webp', 'from': '../本の謎_エルゼはどこへ_v02_ルッツ年齢/場面.png', 'sha256_from': hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]})
for i in range(1, 7): put(f'荷袋{i}.png', f'b{i}.webp', (256, 320), 90, 'RGBA')
# 盆の絵（tray.webp）は写さない（2026-12-02 手がかりを届け物の包みに替え、どこにも出なくなったため。元の 盆.png は美術室の所に残る）
# 路地の包み（2026-12-02 美術室 ART-CH1-PARCEL-20261202。生成りの布に赤茶の二本線、上で一つ結び。768×480 の原寸から、会話のまん中の絵の大きさへ）
put('包み.png', 'parcel.webp', (384, 240), 92, 'RGBA')
# 組み立て台の部品の絵（2026-12-02 美術室 部品/part_*.png。丸い木の地に、持ち手・白い布。小さくても形で分かる）
for n in ('handle_long', 'handle_short', 'cloth_none', 'cloth_one', 'cloth_both'): put(os.path.join('部品', f'part_{n}.png'), f'part_{n}.webp', (192, 192), 92, 'RGBA')
json.dump({'source': 'production/claude/pixel/元絵/本の謎_エルゼはどこへ_v01（美術室）', 'status': 'provisional', 'files': out}, open(os.path.join(DST, 'source.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(out), 'files', round(sum(os.path.getsize(os.path.join(DST, o['file'])) for o in out) / 1024), 'KB')
