# 推理短編「返し忘れた灯り」の店の三人（年配の男性・仕立て仕事の女性・旅支度の若者）を、美術・演出室の正面全身の元絵で（2026-11-30。pixel/元絵/推理_返し忘れた灯り_v01、provisional）。
# 元絵は正面1枚ずつ（歩き・座り・ドット化は対象外と美術室）なので、四つの向きとも同じ正面の絵にした「元の絵」の立ち・歩きを作る（ドット絵は作らない：ドット絵化はサニーとの相談の場だけの決まり）。
# 台帳の cast に artOnly: true で足す：元の絵で遊ぶとき（ふつう）だけ固有の絵、ドット絵で遊ぶときは今までどおり借りた町の人の絵（src/data.js）。
# 何度流しても同じ結果。使い方：<python> -I tools/make-art-mystery3.py
import os, json, hashlib
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '推理_返し忘れた灯り_v01')
PEOPLE = [('mys-lantern-old', '年配の男性', 'mob04'), ('mys-lantern-woman', '仕立て仕事の女性', 'mob02'), ('mys-lantern-young', '旅支度の若者', 'mob01')]
FW, FH, AY, S, Q = 62, 92, 90, 3, 84  # 町の人のちび絵と同じコマの形（元の絵は S 倍。src/data.js の useArt が倍率を読む）
lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
L['assets'] = [a for a in L['assets'] if not a.get('mysteryArt')]; L['cast'] = [c for c in L.get('cast', []) if not c.get('mysteryArt')]
for cid, name, fb in PEOPLE:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA'); im = im.crop(im.getchannel('A').getbbox())
    h = (FH - 2) * S; w = round(im.width * h / im.height); fig = im.resize((w, h), Image.LANCZOS)
    frame = Image.new('RGBA', (FW * S, FH * S), (0, 0, 0, 0)); frame.paste(fig, (round(FW * S / 2 - w / 2), AY * S - h), fig)
    walk = Image.new('RGBA', (FW * S * 4, FH * S * 4), (0, 0, 0, 0)); idle = Image.new('RGBA', (FW * S, FH * S * 4), (0, 0, 0, 0))
    for r in range(4):
        idle.paste(frame, (0, r * FH * S))
        for c in range(4): walk.paste(frame, (c * FW * S, r * FH * S))
    out = os.path.join(ROOT, 'assets', 'characters', cid); os.makedirs(out, exist_ok=True)
    for nm, img in (('art-walk.webp', walk), ('art-idle.webp', idle)): img.save(os.path.join(out, nm), quality=Q, method=6)
    for kind, nm, frames in (('walk', 'art-walk.webp', 4), ('idle', 'art-idle.webp', 1)):
        p = 'assets/characters/%s/%s' % (cid, nm)
        L['assets'].append({'id': 'chara.%s.art.%s' % (cid, kind), 'path': p, 'art': p, 'frame': [FW, FH], 'anchor': [FW // 2, AY], 'frames': frames, 'frameMs': 160 if kind == 'walk' else 400,
                            'kind': 'sheet', 'directions': ['down', 'left', 'right', 'up'], 'noFlip': True, 'status': 'provisional', 'style': 'chibi', 'lazy': True, 'mysteryArt': True,
                            'sourceArt': '推理_返し忘れた灯り_v01/%s.png' % name, 'sha256': hashlib.sha256(open(os.path.join(ROOT, p), 'rb').read()).hexdigest(),
                            'source': '美術・演出室の正面全身の元絵（四つの向きとも正面）。tools/make-art-mystery3.py'})
    L['cast'].append({'id': cid, 'name': name, 'walk': 'chara.%s.art.walk' % cid, 'idle': 'chara.%s.art.idle' % cid, 'mob': True, 'npc50': True, 'artOnly': True, 'mysteryArt': True, 'fallback': fb,
                      'note': '推理短編の店の人（正本の名簿の人ではない）。元の絵のときだけ固有の絵'})
    print(cid, w, 'x', h)
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
