# 物語の人（名前なし）の固有のちび絵を、台帳とキャラの絵のフォルダーに入れる（2026-12-06。前は男だけの add-ch1-man-chibi.py）。
# 元絵は美術室の静止のちび（向きごと1枚）。4段×3列（段：正面・背中・左・右）にならべ、walk12.ps1 -H 90 -Colors 48 -Line 60 -Chroma 1.2 -Gamma 1.1 -AlphaMin 190（町の人50人と同じ設定）でドット絵に。
# 歩きのコマは無いので立ち姿のくり返し。反転はしない（向きの絵が無いときは正面で代用）。元の絵（水彩）の版も作る（ふつうの設定は元の絵）。
# cast の ownArt：地図の人の id と同じ cast があれば、借りた絵（mob03 など）の代わりにそれを使う（src/data.js。npc50 と同じしくみ）。何度流しても同じ。
# 使い方：<python> -I tools/add-story-chibi.py <id> <名前> <借りていた絵> <元絵のフォルダー名> <walk12 の出力フォルダー> <ならべた元絵 grid.png>
#   男　：story-man 男 mob03 第1章_男と騎士_ちび_v01（ch1_man_front・back・side。右は正面で代用）
#   門番：story-gatekeeper 門番 mob03 第1章_門番_ちび_v01（gatekeeper_down・up・left・right）
import os, sys, json, shutil, hashlib, struct
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ID, NAME, FALLBACK, ART, SRC = sys.argv[1:6]
def size(p):
    with open(p, 'rb') as f: f.read(16); return struct.unpack('>II', f.read(8))
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
dst = os.path.join(ROOT, 'assets/characters', ID); os.makedirs(dst, exist_ok=True)
for a, b in (('walk.png', 'chibi-walk.png'), ('idle.png', 'chibi-idle.png')): shutil.copyfile(os.path.join(SRC, a), os.path.join(dst, b))
ww, wh = size(os.path.join(dst, 'chibi-walk.png')); fw, fh = ww // 4, wh // 4
lp = os.path.join(ROOT, 'data/assets.json'); L = json.load(open(lp, encoding='utf-8'))
L['assets'] = [a for a in L['assets'] if not a['id'].startswith('chara.%s.' % ID)]
L['cast'] = [c for c in L.get('cast', []) if c['id'] != ID]
src = 'Claude のドット化（2026-12-06 自動改善。walk12.ps1 -H 90 -Colors 48 -Line 60 -Chroma 1.2 -Gamma 1.1 -AlphaMin 190）。元絵 美術室 ' + ART + '。歩きのコマは無いので立ち姿のくり返し'
common = {'kind': 'sheet', 'directions': ['down', 'left', 'right', 'up'], 'noFlip': True, 'status': 'provisional', 'style': 'chibi', 'lazy': True, 'source': src, 'sourceArt': 'pixel/元絵/' + ART}
L['assets'].append(dict(id='chara.%s.chibi.walk' % ID, path='assets/characters/%s/chibi-walk.png' % ID, frame=[fw, fh], anchor=[fw // 2, fh - 2], frames=4, frameMs=160, sha256=sha(os.path.join(dst, 'chibi-walk.png')), **common))
L['assets'].append(dict(id='chara.%s.chibi.idle' % ID, path='assets/characters/%s/chibi-idle.png' % ID, frame=[fw, fh], anchor=[fw // 2, fh - 2], frames=1, frameMs=400, sha256=sha(os.path.join(dst, 'chibi-idle.png')), **common))
L['cast'].append({'id': ID, 'name': NAME, 'walk': 'chara.%s.chibi.walk' % ID, 'idle': 'chara.%s.chibi.idle' % ID, 'mob': True, 'ownArt': True, 'fallback': FALLBACK, 'note': '物語の人（' + NAME + '。名前なし）の固有のちび絵 provisional。元絵 ' + ART})
open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
print('ok', fw, fh)

# 元の絵（水彩）の歩き・立ち（ふつうの設定は元の絵。make-art-npc50.py と同じ作り方・S=3・WebP）。6番目の引数：ならべた元絵（段：正面・背中・左・右）
if len(sys.argv) > 6:
    from PIL import Image
    S, Q = 3, 82; ROW = {'down': 0, 'left': 2, 'right': 3, 'up': 1}
    src = Image.open(sys.argv[6]).convert('RGBA'); mask = src.getchannel('A').point(lambda v: 255 if v >= 160 else 0)
    clean = Image.new('RGBA', src.size, (0, 0, 0, 0)); clean.paste(src, (0, 0), mask); CW, CH = clean.width // 3, clean.height // 4
    FW, FH = fw, fh; AY = fh - 2; H = FH - 2; boxes, heads = [], []
    for k12 in range(12):
        ox, oy = (k12 % 3) * CW, (k12 // 3) * CH
        bb = mask.crop((ox, oy, ox + CW, oy + CH)).getbbox(); x0, y0, x1, y1 = bb[0] + ox, bb[1] + oy, bb[2] + ox, bb[3] + oy
        top = y0 + int((y1 - y0) * 0.35); hb = mask.crop((x0, y0, x1, top)).getbbox() or (0, 0, x1 - x0, 1)
        head = mask.crop((x0, y0, x1, top)); hp = head.load(); sx = n = 0
        for yy in range(0, head.height, 2):
            for xx in range(0, head.width, 2):
                if hp[xx, yy]: sx += xx; n += 1
        heads.append(x0 + (sx / n if n else (x1 - x0) / 2)); boxes.append((x0, y0, x1, y1))
    k = H / max(b[3] - b[1] for b in boxes) * S; frames = []
    for k12 in range(12):
        x0, y0, x1, y1 = boxes[k12]; piece = clean.crop((x0, y0, x1, y1)); w, h = max(1, round(piece.width * k)), max(1, round(piece.height * k))
        piece = piece.resize((w, h), Image.LANCZOS); fr = Image.new('RGBA', (FW * S, FH * S), (0, 0, 0, 0))
        fr.paste(piece, (round(FW * S / 2 - (heads[k12] - x0) * k), AY * S - h), piece); frames.append(fr)
    walk = Image.new('RGBA', (FW * S * 4, FH * S * 4), (0, 0, 0, 0)); idle = Image.new('RGBA', (FW * S, FH * S * 4), (0, 0, 0, 0))
    for r, d in enumerate(['down', 'left', 'right', 'up']):
        row = ROW[d] * 3
        for col, k12 in enumerate([row + 1, row, row + 2, row]): walk.paste(frames[k12], (col * FW * S, r * FH * S))
        idle.paste(frames[row], (0, r * FH * S))
    walk.save(os.path.join(dst, 'art-walk.webp'), quality=Q, method=6); idle.save(os.path.join(dst, 'art-idle.webp'), quality=Q, method=6)
    L = json.load(open(lp, encoding='utf-8'))
    for a in L['assets']:
        if a['id'] == 'chara.%s.chibi.walk' % ID: a['art'] = 'assets/characters/%s/art-walk.webp' % ID
        if a['id'] == 'chara.%s.chibi.idle' % ID: a['art'] = 'assets/characters/%s/art-idle.webp' % ID
    open(lp, 'w', encoding='utf-8', newline='\n').write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
    print('art ok')
