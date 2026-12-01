# 第1章の推理を「本の謎」と同じ作りに（2026-12-01 サニー「写真みたいに推理部分をしてほしいんだけれど作り方同じにして」＝見習い鍵番の観察帳の作り：上に人、下の板に物、話を聞いて一つ選ぶ）。
# 左の頁の場面の絵（仮）を組む：上＝串焼き屋の店先（美術室の第1章ノベルの背景）の前にルッツ・オットー・ヘルガ（町の人の水彩 art-idle の正面のコマ。胸から上が板の上に出る）と落ちた盆（屋台の絵の木の板）、
# 下＝木の板（荷袋6つは画面でコードの絵を重ねる。src/ui/book-puzzle.js bagSvg）。本物の絵は美術室へ依頼（依頼_第1章の推理の本の絵_美術室.md）。
# 位置は data/books.json の scene（tools/apply-ch1-v02.py が書く）と同じ。元の絵は変えない。何度流しても同じ結果。使い方：python -I tools/make-ch1-book.py
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, *p)
DST = A('assets', 'books', 'norn-elze'); os.makedirs(DST, exist_ok=True)
W, H = 1200, 900
bg = Image.open(A('assets', 'backdrops', 'novel', 'bg_otto_stall.webp')).convert('RGB').crop((200, 0, 1400, 900)).convert('RGBA')
bg = Image.alpha_composite(bg, Image.new('RGBA', (W, H), (255, 244, 220, 40)))  # 本の頁になじむよう、少し明るく

def person(name, cx, top, h):
    sheet = Image.open(A('assets', 'characters', name, 'art-idle.webp')).convert('RGBA')
    f = sheet.crop((0, 0, sheet.width, sheet.height // 4)); f = f.crop(f.getbbox())  # 正面（down）のコマ。左右反転しない
    s = h / f.height; f = f.resize((round(f.width * s), h), Image.LANCZOS)
    bg.alpha_composite(f, (cx - f.width // 2, top))
    return [cx - f.width // 2, top, f.width, 520 - top]  # さわれる範囲は板の上まで

R = {'w1': person('life-st-merchant', 210, 70, 700), 'keeper': person('story-otto', 600, 90, 680), 'w2': person('life-st-woman', 990, 70, 700)}
# 下の板（鍵番の観察帳と同じ：明るい木の板に物をならべる）
board = Image.new('RGBA', (W, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(board)
d.rounded_rectangle((14, 14, W - 10, 392), 10, fill=(60, 36, 16, 110)); board = board.filter(ImageFilter.GaussianBlur(5)); d = ImageDraw.Draw(board)
d.rounded_rectangle((10, 6, W - 14, 380), 8, fill=(206, 146, 84, 255), outline=(120, 76, 40, 255), width=4)
for i in range(9): d.line((24, 40 + i * 40, W - 28, 44 + i * 40), fill=(190, 130, 72, 255), width=2)
bg.alpha_composite(board, (0, 505))
tray = Image.open(A('assets', 'mini', 'kushiyaki', 'serving_board.webp')).convert('RGBA').resize((250, 83), Image.LANCZOS)
bg.alpha_composite(tray, (350, 425)); R['w3'] = [340, 400, 270, 115]
bg.convert('RGB').save(os.path.join(DST, 'scene.webp'), 'WEBP', quality=86, method=6)
Image.open(A('assets', 'mini', 'kushiyaki', 'serving_board.webp')).convert('RGBA').save(os.path.join(DST, 'tray.webp'), 'WEBP', quality=90, method=6)
print('rects', R)
