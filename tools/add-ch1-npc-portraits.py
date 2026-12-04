# 第1章ノベルの町の人の立ち絵（美術室 ART-CH1-NOVEL-20261201）を、会話の立ち絵（体＋顔の差分）にして素材台帳に載せる。
# エルゼ（4表情）・ヘルガ（2表情）＝ pixel/元絵/第1章ノベル_v01/。オットー（4表情）・ルッツ（2表情）＝ 絵柄を直した pixel/元絵/第1章ノベル_v02_絵柄調整/
#  （サニー「リアルすぎる」「オットーももう少しナハト寄りに」。v01 のオットー・ルッツは使わない）。
# 体＝ふつうの顔の絵を 0.75 倍（768×1152。ナハトたちと同じ大きさ）。顔＝ふつうの顔とちがう所（顔のまわり）を同じ縮尺で切り出す。左右反転しない。元の PNG は変えない。何度流しても同じ。
# 使い方：python -I tools/add-ch1-npc-portraits.py
import os, json, hashlib
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵')
V1, V2 = os.path.join(BASE, '第1章ノベル_v01'), os.path.join(BASE, '第1章ノベル_v02_絵柄調整')
# 2026-12-05 ルッツだけ年齢を直した v03（美術室 ART-LUTZ-PORTRAIT-AGE-20261205：丸い顔・ふっくら、ちびと同じ中年に）
V3 = os.path.join(BASE, '第1章ノベル_v03_ルッツ年齢')
ORDER = {V3: 'ART-LUTZ-PORTRAIT-AGE-20261205'}
# key: (名前, 町の人の id, 絵の場所, {表情の名前: 会話の顔の名前})
WHO = {'elze': ('エルゼ', 'story-helper', V1, {'smile': 'smile', 'surprise': 'surprise', 'afraid': 'troubled'}),
       'helga': ('ヘルガ', 'life-st-woman', V1, {'worried': 'troubled'}),
       'otto': ('オットー', 'story-otto', V2, {'smile': 'smile', 'worried': 'troubled', 'serious': 'serious'}),
       'lutz': ('ルッツ', 'life-st-merchant', V3, {'troubled': 'troubled'})}
S = 0.75
lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
for key, (name, npc, src, exprs) in WHO.items():
    d = os.path.join(ROOT, 'assets', 'portraits', key); os.makedirs(d, exist_ok=True)
    base = Image.open(os.path.join(src, f'{key}_poseA_normal.png')).convert('RGBA')
    size = (round(base.width * S), round(base.height * S))
    small = base.resize(size, Image.LANCZOS); small.save(os.path.join(d, 'body.png'), optimize=True)
    # 顔の範囲：ふつうの顔と、ほかの表情のちがう所をぜんぶ合わせた四角（少し広げる）。体は同じ絵なので、顔のまわりだけになる
    imgs = {e: Image.open(os.path.join(src, f'{key}_poseA_{e}.png')).convert('RGBA').resize(size, Image.LANCZOS) for e in exprs}
    box = None
    for im in imgs.values():
        bb = ImageChops.difference(small.convert('RGB'), im.convert('RGB')).point(lambda v: 255 if v > 14 else 0).getbbox()
        if bb: box = bb if box is None else (min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3]))
    assert box and box[3] < size[1] * 0.4, (key, box, '顔のまわりだけのはず')
    x0, y0, x1, y1 = max(0, box[0] - 6), max(0, box[1] - 6), min(size[0], box[2] + 6), min(size[1], box[3] + 6); rect = [x0, y0, x1 - x0, y1 - y0]
    faces = {}
    for e, fid in exprs.items():
        fp = os.path.join(d, 'face_' + fid + '.png'); imgs[e].crop((x0, y0, x1, y1)).save(fp, optimize=True)
        faces[fid] = {'file': f'assets/portraits/{key}/face_{fid}.png', 'rect': rect, 'sha256': sha(fp), 'from': f'{key}_poseA_{e}.png'}
    entry = {'id': 'portrait.' + key, 'kind': 'portrait', 'path': None, 'body': f'assets/portraits/{key}/body.png', 'size': list(size), 'faces': faces, 'noFlip': True, 'status': 'provisional', 'npc': npc, 'name': name,
             'note': '第1章ノベルの町の人の立ち絵。normal は体の絵そのまま。ほかの表情は faces の絵を rect に重ねる。ノベルの形（行の bg）のとき、まん中の席に出す',
             'source': '道具 tools/add-ch1-npc-portraits.py（0.75倍、ふつうの顔とちがう所を切り出し）', 'sourceArt': f'pixel/元絵/{os.path.basename(src)}/{key}_poseA_*.png（美術室 {ORDER.get(src, "ART-CH1-NOVEL-20261201")}）',
             'sha256': sha(os.path.join(d, 'body.png'))}
    L['assets'] = [a for a in L['assets'] if a['id'] != entry['id']] + [entry]
    print(key, size, rect, list(faces))
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
