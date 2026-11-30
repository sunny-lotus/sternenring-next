# 手記の札と羽根ペン（美術・演出室 pixel/元絵/メニュー_手記の札_v01、ART-QUEST-TABS-20261130、provisional）をゲームの絵に。2026-11-30
# 札 2枚はそのまま webp に。羽根ペンは、届いた絵（朱＝メイン・藍＝サブ）の形と筆づかいを生かして、色だけ作者の決定に合わせる：
#   サニー「金の羽根ペンがメインクエスト、白がサブクエスト」（2026-11-30。美術室の制作のあとに決まった）→ メイン＝金、サブ＝白。元の絵は変えない（別ファイルに出す）。
# 何度流しても同じ結果。使い方：<python> -I tools/make-quest-art.py
import os, colorsys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', 'メニュー_手記の札_v01')
OUT = os.path.join(ROOT, 'assets', 'ui', 'menu')
for n in ('tab_quest_normal', 'tab_quest_selected'):
    Image.open(os.path.join(SRC, n + '.png')).convert('RGBA').save(os.path.join(OUT, n + '.webp'), quality=92, method=6, exact=True)

def recolor(name, out, fn):
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA'); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0: continue
            px[x, y] = (*fn(r, g, b), a)
    im.save(os.path.join(OUT, out + '.webp'), quality=92, method=6, exact=True)

def to_gold(r, g, b):  # 朱の羽 → 金の羽（明るさと筆のむらは残す）。金のペン先（黄）はそのまま
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s > 0.18 and (h < 0.07 or h > 0.93):  # 赤〜朱の所だけ
        r2, g2, b2 = colorsys.hls_to_rgb(0.118, min(1, l * 1.12 + 0.04), min(1, s * 0.95 + 0.1))
        return round(r2 * 255), round(g2 * 255), round(b2 * 255)
    return r, g, b

def to_white(r, g, b):  # 藍の羽 → 白い羽（かげは青みのある灰色で残す）。銀のペン先・ひもはそのまま
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s > 0.12 and 0.55 < h < 0.75:  # 青〜藍の所だけ
        l2 = 0.62 + l * 0.42
        r2, g2, b2 = colorsys.hls_to_rgb(0.61, min(0.985, l2), 0.22)
        return round(r2 * 255), round(g2 * 255), round(b2 * 255)
    return r, g, b

# 金・白で描き直した版（メニュー_手記の札_v02、ART-QUEST-QUILL-GOLDWHITE-20261130、provisional）が届いたら、それをそのまま使う（色変えは、届くまでのつなぎ）
V2 = os.path.join(os.path.dirname(SRC), 'メニュー_手記の札_v02')
if os.path.exists(os.path.join(V2, 'quest_quill_main.png')):
    for n in ('quest_quill_main', 'quest_quill_sub'): Image.open(os.path.join(V2, n + '.png')).convert('RGBA').save(os.path.join(OUT, n + '.webp'), quality=92, method=6, exact=True)
else:
    recolor('quest_quill_main', 'quest_quill_main', to_gold)
    recolor('quest_quill_sub', 'quest_quill_sub', to_white)
# 地図のメニュー部品（メニュー_地図_v01、ART-MAP-MENU-20261130、provisional）：札 2枚・地図の印・紙の下地
MAPSRC = os.path.join(os.path.dirname(SRC), 'メニュー_地図_v01')
if os.path.exists(MAPSRC):
    for n in ('tab_map_normal', 'tab_map_selected', 'menu_icon_map'): Image.open(os.path.join(MAPSRC, n + '.png')).convert('RGBA').save(os.path.join(OUT, n + '.webp'), quality=92, method=6, exact=True)
    Image.open(os.path.join(MAPSRC, 'map_paper_bg.png')).convert('RGB').save(os.path.join(OUT, 'map_paper_bg.webp'), quality=82, method=6)
# 見比べ用（金・白を、明るい紙と夜の色の上に）
sheet = Image.new('RGBA', (560, 150), (240, 230, 208, 255)); sheet.paste((26, 26, 60, 255), (280, 0, 560, 150))
for i, n in enumerate(('quest_quill_main', 'quest_quill_sub')):
    q = Image.open(os.path.join(OUT, n + '.webp')).convert('RGBA').resize((120, 120), Image.LANCZOS)
    for ox in (10 + i * 130, 290 + i * 130): sheet.paste(q, (ox, 15), q)
sheet.save(os.path.join(os.environ.get('TEMP', '.'), 'quill_check.png'))  # 見比べ用（ゲームには入れない）
print('ok')
