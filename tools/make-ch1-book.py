# 第1章の推理を「本の謎」の形に（2026-12-01 サニー「推理ゲームはあの本の中みたいにして欲しい」「これのこと、これでやるんじゃなかったの」＋郵便係の仕分け帳の画面写真）。
# 左の頁の場面の絵（仮）を組む：美術室の第1章ノベルの背景「串焼き屋の店先」＋町の人の水彩（art-idle の正面のコマ：ルッツ・オットー・ヘルガ）＋落ちた盆（屋台の絵の木の板）＋答えの札3枚（紙だけ。字は画面で重ねる）。
# 位置は data/books.json の scene（tools/apply-ch1-v02.py が書く）と同じ。元の絵は変えない。何度流しても同じ結果。使い方：python -I tools/make-ch1-book.py
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, *p)
DST = A('assets', 'books', 'norn-elze'); os.makedirs(DST, exist_ok=True)
W, H = 1200, 900
bg = Image.open(A('assets', 'backdrops', 'novel', 'bg_otto_stall.webp')).convert('RGB')  # 1600×900
bg = bg.crop((200, 0, 1400, 900)).convert('RGBA')
# 下の札の段を、少し暗い木の台に
shelf = Image.new('RGBA', (W, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(shelf)
d.rounded_rectangle((20, 10, W - 20, 290), 18, fill=(150, 110, 70, 235), outline=(90, 62, 36, 255), width=4)
bg.alpha_composite(shelf, (0, 600))

def person(name, cx, foot, h):
    sheet = Image.open(A('assets', 'characters', name, 'art-idle.webp')).convert('RGBA')
    fh = sheet.height // 4; f = sheet.crop((0, 0, sheet.width, fh))  # 正面（down）のコマ。左右反転しない
    f = f.crop(f.getbbox()); s = h / f.height; f = f.resize((round(f.width * s), h), Image.LANCZOS)
    sh = Image.new('RGBA', (f.width + 40, 40), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((0, 0, f.width + 40, 40), fill=(30, 20, 10, 90)); sh = sh.filter(ImageFilter.GaussianBlur(6))
    bg.alpha_composite(sh, (cx - sh.width // 2, foot - 22)); bg.alpha_composite(f, (cx - f.width // 2, foot - h))
    return [cx - f.width // 2, foot - h, f.width, h]

R = {'w1': person('life-st-merchant', 200, 590, 470), 'keeper': person('story-otto', 600, 560, 440), 'w2': person('life-st-woman', 1000, 590, 470)}
board = Image.open(A('assets', 'mini', 'kushiyaki', 'serving_board.webp')).convert('RGBA'); board = board.resize((230, 77), Image.LANCZOS)
bg.alpha_composite(board, (360, 505)); R['w3'] = [360, 495, 230, 95]
# 答えの札（紙）。字は画面の名札で重ねる
for i in range(3):
    x = 50 + i * 375; card = Image.new('RGBA', (350, 250), (0, 0, 0, 0)); c = ImageDraw.Draw(card)
    c.rounded_rectangle((6, 8, 344, 246), 10, fill=(40, 26, 12, 70)); c.rounded_rectangle((0, 0, 338, 238), 10, fill=(251, 246, 232, 255), outline=(122, 90, 54, 255), width=3)
    for k in range(4): c.line((30, 60 + k * 36, 308, 60 + k * 36), fill=(214, 198, 168, 255), width=2)
    c.polygon([(298, 0), (338, 0), (338, 40)], fill=(217, 199, 164, 255))
    bg.alpha_composite(card, (x, 625))
bg.convert('RGB').save(os.path.join(DST, 'scene.webp'), 'WEBP', quality=86, method=6)
# 盆の拡大（右の頁）
big = Image.open(A('assets', 'mini', 'kushiyaki', 'serving_board.webp')).convert('RGBA'); big.save(os.path.join(DST, 'tray.webp'), 'WEBP', quality=90, method=6)
print('rects', R)
