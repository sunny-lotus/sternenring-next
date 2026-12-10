# 絵の大きさ（たて・よこの画素）は変えずに、WebP を作り直して軽くする（2026-12-10 サニー「ほかの人に勧めた時めっちゃ重い」）。
# 画素の数が同じなので、切り出し・足の位置・コマの並びは変わらない。15％以上軽くなる時だけ置きかえる。
# 使い方: python -I -X utf8 tools/slim-webp.py assets/town assets/interiors ...（ファイルを直接わたしてもよい）
import sys, os, io, glob
from PIL import Image
Q = 80
def files(args):
    for a in args:
        if os.path.isdir(a): yield from glob.glob(os.path.join(a, '**', '*.webp'), recursive=True)
        elif a.endswith('.webp'): yield from glob.glob(a)
before = after = n = 0
for f in sorted(set(files(sys.argv[1:]))):
    s = os.path.getsize(f)
    if s < 40_000: continue
    im = Image.open(f); im.load()
    if getattr(im, 'n_frames', 1) > 1: continue
    b = io.BytesIO(); im.save(b, 'WEBP', quality=Q, method=6, alpha_quality=100, exact=False)
    if b.tell() <= s * 0.85:
        with open(f, 'wb') as w: w.write(b.getvalue())
        before += s; after += b.tell(); n += 1
print(f'{n} 枚 {before//1024}KB → {after//1024}KB（{(before-after)//1024}KB 軽く）')
