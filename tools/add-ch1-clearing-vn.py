# 第1章 5 決戦（奥の空き地）のノベルの絵（美術室 第1章_決戦VN_v01、2026-12-06 納品）を、会話の立ち絵と背景にして素材台帳に載せる。
# 男（portrait.thief：ふつう＋怒りの顔）・騎士（portrait.knight：一人分）・空き地の夜の背景（assets/backdrops/novel/bg_erde_clearing.webp）。
# 体＝1024×1536 を 0.75 倍（768×1152。ナハトたちと同じ大きさ）。顔＝ふつうの顔とちがう所を同じ縮尺で切り出す（add-ch1-npc-portraits.py と同じ作り方）。
# 前の仮の男の立ち絵（戦闘の絵から。make-ch1-man-portrait.py）はこれで置きかえた。左右反転しない。元の PNG は変えない。何度流しても同じ。
# 使い方：python -I tools/add-ch1-clearing-vn.py
import os, json, hashlib
from PIL import Image, ImageChops
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'pixel', '元絵', '第1章_決戦VN_v01')
S = 0.75
lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
for key, name, base, exprs in (('thief', '男', 'ch1_man_normal.png', {'angry': 'ch1_man_angry.png'}), ('knight', '騎士', 'ch1_knight_normal.png', {})):
    d = os.path.join(ROOT, 'assets', 'portraits', key); os.makedirs(d, exist_ok=True)
    im = Image.open(os.path.join(SRC, base)).convert('RGBA'); size = (round(im.width * S), round(im.height * S))
    small = im.resize(size, Image.LANCZOS); small.save(os.path.join(d, 'body.png'), optimize=True)
    faces = {}
    for fid, fn in exprs.items():
        e = Image.open(os.path.join(SRC, fn)).convert('RGBA').resize(size, Image.LANCZOS)
        flat = lambda x: Image.alpha_composite(Image.new('RGBA', x.size, (0, 0, 0, 255)), x).convert('RGB')  # 透明な所に入っている色は比べない
        bb = ImageChops.difference(flat(small), flat(e)).point(lambda v: 255 if v > 14 else 0).getbbox()
        assert bb and bb[3] < size[1] * 0.4, (key, bb, '顔のまわりだけのはず')
        x0, y0, x1, y1 = max(0, bb[0] - 6), max(0, bb[1] - 6), min(size[0], bb[2] + 6), min(size[1], bb[3] + 6)
        fp = os.path.join(d, 'face_' + fid + '.png'); e.crop((x0, y0, x1, y1)).save(fp, optimize=True)
        faces[fid] = {'file': f'assets/portraits/{key}/face_{fid}.png', 'rect': [x0, y0, x1 - x0, y1 - y0], 'sha256': sha(fp), 'from': fn}
    entry = {'id': 'portrait.' + key, 'kind': 'portrait', 'path': None, 'body': f'assets/portraits/{key}/body.png', 'size': list(size), 'faces': faces, 'noFlip': True, 'status': 'provisional', 'name': name,
             'note': '第1章 5 決戦のノベルの立ち絵（名前なし）。normal は体の絵そのまま。ほかの表情は faces の絵を rect に重ねる',
             'source': '道具 tools/add-ch1-clearing-vn.py（0.75倍、ふつうの顔とちがう所を切り出し）', 'sourceArt': f'pixel/元絵/第1章_決戦VN_v01/{base}（美術室 2026-12-06）', 'sha256': sha(os.path.join(d, 'body.png'))}
    L['assets'] = [a for a in L['assets'] if a['id'] != entry['id']] + [entry]
    print(key, size, list(faces))
for f in os.listdir(os.path.join(ROOT, 'assets', 'portraits', 'thief')):
    if f.startswith('face_') and f[5:-4] not in ('angry',): os.remove(os.path.join(ROOT, 'assets', 'portraits', 'thief', f))
bg = Image.open(os.path.join(SRC, 'bg_erde_clearing.png')).convert('RGB').resize((1600, 900), Image.LANCZOS)
bp = os.path.join(ROOT, 'assets', 'backdrops', 'novel', 'bg_erde_clearing.webp'); bg.save(bp, quality=86, method=6)
sp = os.path.join(ROOT, 'assets', 'backdrops', 'novel', 'source.json'); SJ = json.load(open(sp, encoding='utf-8'))
SJ['files'] = [x for x in SJ['files'] if x['file'] != 'bg_erde_clearing.webp'] + [{'file': 'bg_erde_clearing.webp', 'from': '第1章_決戦VN_v01/bg_erde_clearing.png（美術室 2026-12-06）', 'sha256_from': sha(os.path.join(SRC, 'bg_erde_clearing.png'))[:16], 'size': [1600, 900]}]
open(sp, 'w', encoding='utf-8', newline='\n').write(json.dumps(SJ, ensure_ascii=False, indent=2) + '\n')
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
print('bg ok')
