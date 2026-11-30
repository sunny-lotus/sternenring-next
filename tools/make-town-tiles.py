# 町の地図の絵（2026-11-30 サニーの案「その場所のページを建物などを畳んだ状態で真上から撮影して、それを地図の1枚1枚の絵にする」「街の人は入れないで撮影」）。
# 撮り方：8135 でその区画へ行き、window.SR_SHOT = {fold:0, noPeople:true, margin:0.3} にして、画面を区画の縦横比に合わせて撮る（three-stage.js の作るための上書き）。
# 撮った絵は production/claude/reports/町の地図_20261130/撮影_たたんで真上から/<区画の id>.jpg。ここでは、区画の縦横比に切りそろえ、小さくして assets/maps/town/<id>.webp に出す。
# 何度流しても同じ結果。使い方：<python> -I tools/make-town-tiles.py
import os, json
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'reports', '町の地図_20261130', '撮影_たたんで真上から')
OUT = os.path.join(ROOT, 'assets', 'maps', 'town'); os.makedirs(OUT, exist_ok=True)
index = {}
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.jpg'): continue
    mid = f[:-4]; m = json.load(open(os.path.join(ROOT, 'data', 'maps', mid + '.json'), encoding='utf-8'))
    im = Image.open(os.path.join(SRC, f)).convert('RGB'); w, h = im.size; asp = m['width'] / m['height']
    # 画面が区画より横長・縦長だったときは、まん中を区画の縦横比で切り出す
    if w / h > asp * 1.02: cw = round(h * asp); im = im.crop(((w - cw) // 2, 0, (w - cw) // 2 + cw, h))
    elif w / h < asp / 1.02: ch = round(w / asp); im = im.crop((0, (h - ch) // 2, w, (h - ch) // 2 + ch))
    tw = 420; th = round(tw * im.height / im.width)
    if th > 420: th = 420; tw = round(th * im.width / im.height)
    im = im.resize((tw, th), Image.LANCZOS); im.save(os.path.join(OUT, mid + '.webp'), quality=84, method=6)
    index[mid] = {'image': 'assets/maps/town/%s.webp' % mid, 'w': tw, 'h': th, 'mw': m['width'], 'mh': m['height']}  # mw・mh：区画のマスの数（地図の枠を、ページと同じ縦横比にするため）
    print(mid, tw, 'x', th)
json.dump({'format': 'sternenring-next-town-tiles', 'version': 1, 'status': 'provisional', 'note': '町の地図の絵（区画のページを、建物をたたんで真上から撮ったもの。町の人は入れない）。tools/make-town-tiles.py。地図を作りかえたら撮り直す', 'tiles': index},
          open(os.path.join(ROOT, 'data', 'town-tiles.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)
