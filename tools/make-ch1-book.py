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
# 2026-12-05 ルッツの立ち絵を年齢を直した v03 にしたので、場面の絵のルッツ（左、前の細い姿）の上に v03 を同じ大きさで重ねる（美術室の場面の絵が直るまでの仮。
#  帽子の上 y≈157・目 y≈237 を場面の絵から測り、v03 の目 y=193・顔の中心 x=512 を合わせて 0.54 倍。台の上 y=420 から下は台の後ろなので消す）
import numpy as np
V3 = os.path.join(os.path.dirname(SRC), '第1章ノベル_v03_ルッツ年齢', 'lutz_poseA_normal.png')
sc = Image.open(os.path.join(SRC, '場面.png')).convert('RGBA'); lz = Image.open(V3).convert('RGBA'); S = 0.54
lz = lz.resize((round(lz.width * S), round(lz.height * S)), Image.LANCZOS); ox, oy = round(217 - 512 * S), round(237 - 193 * S)
big = Image.new('RGBA', (sc.width + 400, sc.height + 400), (0, 0, 0, 0)); big.alpha_composite(lz, (ox + 200, oy + 200))
lay = np.array(big.crop((200, 200, 200 + sc.width, 200 + sc.height))); lay[420:, :, 3] = 0
sc.alpha_composite(Image.fromarray(lay)); sc.convert('RGB').save(os.path.join(DST, 'scene.webp'), 'WEBP', quality=86, method=6)
out.append({'file': 'scene.webp', 'overlay': 'lutz v03（' + os.path.basename(os.path.dirname(V3)) + '）', 'sha256_from': hashlib.sha256(open(V3, 'rb').read()).hexdigest()[:16]})
for i in range(1, 7): put(f'荷袋{i}.png', f'b{i}.webp', (256, 320), 90, 'RGBA')
# 盆の絵（tray.webp）は写さない（2026-12-02 手がかりを届け物の包みに替え、どこにも出なくなったため。元の 盆.png は美術室の所に残る）
# 路地の包み（2026-12-02 美術室 ART-CH1-PARCEL-20261202。生成りの布に赤茶の二本線、上で一つ結び。768×480 の原寸から、会話のまん中の絵の大きさへ）
put('包み.png', 'parcel.webp', (384, 240), 92, 'RGBA')
# 組み立て台の部品の絵（2026-12-02 美術室 部品/part_*.png。丸い木の地に、持ち手・白い布。小さくても形で分かる）
for n in ('handle_long', 'handle_short', 'cloth_none', 'cloth_one', 'cloth_both'): put(os.path.join('部品', f'part_{n}.png'), f'part_{n}.webp', (192, 192), 92, 'RGBA')
json.dump({'source': 'production/claude/pixel/元絵/本の謎_エルゼはどこへ_v01（美術室）', 'status': 'provisional', 'files': out}, open(os.path.join(DST, 'source.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(out), 'files', round(sum(os.path.getsize(os.path.join(DST, o['file'])) for o in out) / 1024), 'KB')
