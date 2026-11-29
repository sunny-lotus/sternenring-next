# 町の人50人の「元の絵」の歩き・座り（キャラの絵柄のふつう＝元の絵。2026-11-26 夜 サニー「元の絵がデフォルトに」）。2026-11-29
# make-art-walk.py・make-art-sit.py と同じ並び・同じコマの形で作る。ただし50人分なので軽く：S=3倍・WebP（仲間と匿名のモブは S=5 の PNG）。
# 出力：assets/characters/<id>/art-walk.webp・art-idle.webp・art-sit.webp。台帳の各絵に art（そのパス）を書く（src/data.js が読む）。
# 前に tools/add-npc50-sprites.py を流しておく。使い方：<python> -I tools/make-art-npc50.py
import os, json
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/pixel/元絵')
S, Q = 3, 82
ROW = {'down': 0, 'left': 2, 'right': 3, 'up': 1}
COL = {'down': 0, 'up': 1, 'left': 2, 'right': 3}

def ok(px):
    r, g, b, a = px
    if a < 160: return False
    if r > 150 and g < 100 and b < 110 and r - g > 80: return False
    if r > 190 and g > 180 and b < 70: return False
    if r > 150 and b > 140 and g < 110 and r - g > 70 and b - g > 60: return False
    return True

def cleaned(path):
    src = Image.open(path).convert('RGBA'); a = src.getchannel('A').point(lambda v: 255 if v >= 160 else 0)
    px = src.load(); mp = a.load()
    for y in range(src.height):
        for x in range(src.width):
            if mp[x, y] and not ok(px[x, y]): mp[x, y] = 0
    out = Image.new('RGBA', src.size, (0, 0, 0, 0)); out.paste(src, (0, 0), a); return out, a

lp = os.path.join(ROOT, 'data', 'assets.json'); L = json.load(open(lp, encoding='utf-8'))
by = {a['id']: a for a in L['assets']}
for c in [c for c in L.get('cast', []) if c.get('npc50')]:
    cid, we, se = c['id'], by[c['walk']], by[c['sit']]
    out = os.path.join(ROOT, 'assets', 'characters', cid)
    # 歩き
    clean, mask = cleaned(os.path.join(SRC, we['sourceArt'])); CW, CH = clean.width // 3, clean.height // 4
    FW, FH = we['frame']; AY = we['anchor'][1]; H = FH - 2
    boxes, heads = [], []
    for k12 in range(12):
        ox, oy = (k12 % 3) * CW, (k12 // 3) * CH
        bb = mask.crop((ox, oy, ox + CW, oy + CH)).getbbox(); x0, y0, x1, y1 = bb[0] + ox, bb[1] + oy, bb[2] + ox, bb[3] + oy
        top = y0 + int((y1 - y0) * 0.35); head = mask.crop((x0, y0, x1, top)); hp = head.load(); sx = n = 0
        for yy in range(head.height):
            for xx in range(head.width):
                if hp[xx, yy]: sx += xx; n += 1
        heads.append(x0 + (sx / n if n else (x1 - x0) / 2)); boxes.append((x0, y0, x1, y1))
    k = H / max(b[3] - b[1] for b in boxes) * S
    frames = []
    for k12 in range(12):
        x0, y0, x1, y1 = boxes[k12]; piece = clean.crop((x0, y0, x1, y1)); w, h = max(1, round(piece.width * k)), max(1, round(piece.height * k))
        piece = piece.resize((w, h), Image.LANCZOS); fr = Image.new('RGBA', (FW * S, FH * S), (0, 0, 0, 0))
        fr.paste(piece, (round(FW * S / 2 - (heads[k12] - x0) * k), AY * S - h), piece); frames.append(fr)
    walk = Image.new('RGBA', (FW * S * 4, FH * S * 4), (0, 0, 0, 0)); idle = Image.new('RGBA', (FW * S, FH * S * 4), (0, 0, 0, 0))
    for r, d in enumerate(['down', 'left', 'right', 'up']):
        row = ROW[d] * 3
        for col, k12 in enumerate([row + 1, row, row + 2, row]): walk.paste(frames[k12], (col * FW * S, r * FH * S))
        idle.paste(frames[row], (0, r * FH * S))
    walk.save(os.path.join(out, 'art-walk.webp'), quality=Q, method=6); idle.save(os.path.join(out, 'art-idle.webp'), quality=Q, method=6)
    # 座り：ドット絵の体の範囲に、元絵の体を合わせる（make-art-sit.py と同じ）
    clean, mask = cleaned(os.path.join(SRC, se['sourceArt'])); CW = clean.width // 4
    dot = Image.open(os.path.join(ROOT, se['path'])).convert('RGBA'); SW, SH = se['frame']
    sit = Image.new('RGBA', (SW * S, SH * S * 4), (0, 0, 0, 0))
    for r, d in enumerate(se['directions']):
        fb = dot.crop((0, r * SH, SW, (r + 1) * SH)).getchannel('A').getbbox(); x0, y0, x1, y1 = fb[0] + 1, fb[1] + 1, fb[2] - 1, fb[3] - 1
        cc = COL[d]; cb = mask.crop((cc * CW, 0, (cc + 1) * CW, clean.height)).getbbox()
        body = clean.crop((cc * CW + cb[0], cb[1], cc * CW + cb[2], cb[3])).resize(((x1 - x0) * S, (y1 - y0) * S), Image.LANCZOS)
        sit.alpha_composite(body, (x0 * S, r * SH * S + y0 * S))
    sit.save(os.path.join(out, 'art-sit.webp'), quality=Q, method=6)
    for a, f in ((we, 'art-walk.webp'), (by[c['idle']], 'art-idle.webp'), (se, 'art-sit.webp')): a['art'] = 'assets/characters/%s/%s' % (cid, f)
    print(cid, sum(os.path.getsize(os.path.join(out, f)) for f in ('art-walk.webp', 'art-idle.webp', 'art-sit.webp')) // 1024, 'KB')
with open(lp, 'w', encoding='utf-8', newline='\n') as f: f.write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
