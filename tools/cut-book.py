"""焼いた置物の絵から、形のある所だけを切りぬく（まわりは透明）。使い方：python tools/cut-book.py <焼いた所> <絵.webp> <出す.webp> <地面の高さ 0-1>"""
import sys, json
import numpy as np
from PIL import Image, ImageFilter
src, pic, dst = sys.argv[1:4]; s = json.load(open(f'{src}/size.json')); d = np.fromfile(f'{src}/dep.f32', np.float32).reshape(s['H'], s['W'])
a = Image.fromarray(((d < 59) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8)); im = Image.open(pic).convert('RGBA'); im.putalpha(a); x0, y0, x1, y1 = a.getbbox(); im = im.crop((x0, y0, x1, min(y1, int(s['H'] * float(sys.argv[4]))))); im.save(dst, quality=90, method=6); print(dst, im.size)  # 地面の高さより下は切る
