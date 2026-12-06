# 町の地図の絵（2026-11-30 サニーの案「その場所のページを建物などを畳んだ状態で真上から撮影して、それを地図の1枚1枚の絵にする」「街の人は入れないで撮影」）。
# 枠はどの区画も同じ：本の見開きの縦横比（1.6：1。サニー「ほんのサイズ比って同じにしなかったっけ？」）。絵は見開き全体（紙の余白ごと）。
# 撮り方：8135 を 800×500 の画面で開き、その区画へ行き、window.SR_SHOT = {fold:0, noPeople:true, book:true, margin:0.2} にして撮る（noPeople のとき、光の輪も消える。サニー「カメラのスポットライト」）（three-stage.js の作るための上書き）。
# 撮った絵は production/claude/reports/町の地図_20261130/撮影_本の見開き/<区画の id>.jpg。
# 画面が隠れていても撮れる撮り方（2026-12-06）：毎フレームの描画の直後に canvas.toDataURL で取り出し、手元の小さな受け取り口へ送って保存（暗い絵＝切りかえ途中は撮り直す）。ここでは、1.6：1 にそろえて小さくし、assets/maps/town/<id>.webp に出す。
# 何度流しても同じ結果。使い方：<python> -I tools/make-town-tiles.py
import os, json
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', '創作活動', 'シュテルネンリング', '制作共有', 'production', 'claude', 'reports', '町の地図_20261130', '撮影_本の見開き')  # 制作の正本（2026-12-05 から。前の写真もここへ写した）
OUT = os.path.join(ROOT, 'assets', 'maps', 'town'); os.makedirs(OUT, exist_ok=True)
index = {}
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.jpg'): continue
    mid = f[:-4]; m = json.load(open(os.path.join(ROOT, 'data', 'maps', mid + '.json'), encoding='utf-8'))
    im = Image.open(os.path.join(SRC, f)).convert('RGB'); w, h = im.size; A = 1.6; M = 0.2
    if w / h > A: cw = round(h * A); im = im.crop(((w - cw) // 2, 0, (w - cw) // 2 + cw, h))
    elif w / h < A: ch = round(w / A); im = im.crop((0, (h - ch) // 2, w, (h - ch) // 2 + ch))
    tw, th = 420, 262
    im = im.resize((tw, th), Image.LANCZOS); im.save(os.path.join(OUT, mid + '.webp'), quality=84, method=6)
    W, H = m['width'], m['height']; BW, BH = max(W, H * A), max(H, W / A)
    vw = max(BW + M * 2, (BH + M * 2) * A); vh = vw / A  # 絵に写っている広さ（マスの数）
    # mw・mh：区画のマスの数。vw・vh：絵に写っている広さ（赤い点を、絵の上の位置に直すため。区画は絵のまん中）
    index[mid] = {'image': 'assets/maps/town/%s.webp?v=5' % mid, 'w': tw, 'h': th, 'mw': W, 'mh': H, 'vw': round(vw, 2), 'vh': round(vh, 2)}
    print(mid, tw, 'x', th)
json.dump({'format': 'sternenring-next-town-tiles', 'version': 1, 'status': 'provisional', 'note': '町の地図の絵（区画の本の見開き全体を、建物をたたんで真上から撮ったもの。どれも 1.6：1。町の人は入れない）。tools/make-town-tiles.py。地図を作りかえたら撮り直す', 'tiles': index},
          open(os.path.join(ROOT, 'data', 'town-tiles.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)
