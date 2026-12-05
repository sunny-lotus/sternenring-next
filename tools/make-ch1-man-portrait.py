# 第1章の男（荷を盗みエルゼを人質にした男・名前なし）のノベル立ち絵の「仮」（2026-12-06 サニー「男の立ち絵がない」）。
# 決戦用の立ち絵は美術室へ依頼中（依頼_空き地の背景と男・騎士の立ち絵_美術室.md）。届くまで、戦闘の絵の元の水彩（pixel/元絵/第1章_男の戦闘絵_v01/ch1_man_battle_source.png）
# の全身を、ほかの立ち絵と同じ 768×1152 の台に置く。顔の差分はなし（体の絵だけ）。描き足さない・左右反転しない。何度流しても同じ。
# 使い方：<python> -I tools/make-ch1-man-portrait.py
import os, json, hashlib
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'pixel', '元絵', '第1章_男の戦闘絵_v01', 'ch1_man_battle_source.png')
im = Image.open(SRC).convert('RGBA')
up = im.crop(im.getbbox())                          # 全身（ほかの立ち絵も全身）
k = 1100 / up.height; up = up.resize((round(up.width * k), round(up.height * k)), Image.LANCZOS)
W, H = 768, 1152; c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); c.paste(up, ((W - up.width) // 2, H - 20 - up.height), up)
d = os.path.join(ROOT, 'assets', 'portraits', 'thief'); os.makedirs(d, exist_ok=True); p = os.path.join(d, 'body.png'); c.save(p, optimize=True)
lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
e = {'id': 'portrait.thief', 'kind': 'portrait', 'path': None, 'body': 'assets/portraits/thief/body.png', 'size': [W, H], 'faces': {}, 'noFlip': True, 'status': 'provisional', 'name': '男',
     'note': '仮：戦闘の絵の元の水彩の全身。決戦用の立ち絵（ふだん・怒り）が届いたら差し替える', 'source': '道具 tools/make-ch1-man-portrait.py', 'sourceArt': 'pixel/元絵/第1章_男の戦闘絵_v01/ch1_man_battle_source.png',
     'sha256': hashlib.sha256(open(p, 'rb').read()).hexdigest()}
L['assets'] = [a for a in L['assets'] if a['id'] != e['id']] + [e]
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n'); print('ok', up.size)
