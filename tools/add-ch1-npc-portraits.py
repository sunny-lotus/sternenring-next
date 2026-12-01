# 第1章ノベルの町の人の立ち絵（美術室 ART-CH1-NOVEL-20261201、production/claude/pixel/元絵/第1章ノベル_v01/）を、会話の立ち絵（体＋顔の差分）にして素材台帳に載せる。
# いまはエルゼ（4表情）とヘルガ（2表情）。オットー・ルッツは絵柄の直し（v02）待ちなので入れない（注文の latestAuthorStyleCorrection）。
# 体＝ふつうの顔の絵を 0.75 倍（768×1152。ナハトたちと同じ大きさ）。顔＝manifest の faceRect を同じ縮尺で切り出す。左右反転しない。元の PNG は変えない。何度流しても同じ。
# 使い方：python -I tools/add-ch1-npc-portraits.py
import os, json, hashlib
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '第1章ノベル_v01')
MAN = json.load(open(os.path.join(SRC, 'manifest_v01.json'), encoding='utf-8-sig'))
WHO = {'elze': ('エルゼ', 'story-helper'), 'helga': ('ヘルガ', 'life-st-woman')}
S = 0.75
lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
for key, (name, npc) in WHO.items():
    rows = [m for m in MAN if m.get('key') == key]; base = next(m for m in rows if m['expression'] == 'normal')
    d = os.path.join(ROOT, 'assets', 'portraits', key); os.makedirs(d, exist_ok=True)
    W, H = base['size']; size = (round(W * S), round(H * S))
    Image.open(os.path.join(SRC, base['file'])).convert('RGBA').resize(size, Image.LANCZOS).save(os.path.join(d, 'body.png'), optimize=True)
    faces = {}
    for m in rows:
        if m['expression'] == 'normal': continue
        fid = m['suggestedDialogueExpressionId']; x, y, w, h = m['faceRect']
        rect = [round(x * S), round(y * S), round(w * S), round(h * S)]
        im = Image.open(os.path.join(SRC, m['file'])).convert('RGBA').resize(size, Image.LANCZOS).crop((rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]))
        fp = os.path.join(d, 'face_' + fid + '.png'); im.save(fp, optimize=True)
        faces[fid] = {'file': f'assets/portraits/{key}/face_{fid}.png', 'rect': rect, 'sha256': sha(fp), 'from': m['file']}
    entry = {'id': 'portrait.' + key, 'kind': 'portrait', 'path': None, 'body': f'assets/portraits/{key}/body.png', 'size': list(size), 'faces': faces, 'noFlip': True, 'status': 'provisional', 'npc': npc, 'name': name,
             'note': '第1章ノベルの町の人の立ち絵。normal は体の絵そのまま。ほかの表情は faces の絵を rect に重ねる。ノベルの形（行の bg）のとき、まん中の席に出す',
             'source': '道具 tools/add-ch1-npc-portraits.py（0.75倍、manifest の faceRect を切り出し）', 'sourceArt': f'pixel/元絵/第1章ノベル_v01/{key}_poseA_*.png（美術室 ART-CH1-NOVEL-20261201）',
             'sha256': sha(os.path.join(d, 'body.png'))}
    L['assets'] = [a for a in L['assets'] if a['id'] != entry['id']] + [entry]
    print(key, size, list(faces))
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
