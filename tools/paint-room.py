"""1枚絵の部屋のつなぎの絵を作る道具（美術室の絵が届くまで。2026-12-19）。
撮った部屋（tools/capture-room.html）を、筆でまとめたような面にして、灯りをにじませ、すみを青く沈める。新しい形は描き足さない。
使い方：python paint-room.py <撮った.png> <出す.webp> [day]"""
import sys
import numpy as np
from PIL import Image, ImageFilter

def box(a, r):  # 四角の平均（足し合わせ表で速く）
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), mode='edge').cumsum(0, dtype=np.float64).cumsum(1)
    n = 2 * r + 1
    return ((p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / (n * n)).astype(np.float32)

def brush(a, r):  # まわり4つの面のうち、色のそろった面の色にする（筆の面になり、輪郭は残る）
    h = r // 2 or 1; L = a @ np.array([.3, .59, .11], np.float32)
    m, v = box(a, h), box(L * L, h) - box(L, h) ** 2
    out = np.zeros_like(a); w = np.zeros(L.shape, np.float32)
    for dy in (-h, h):
        for dx in (-h, h):
            vv = np.roll(v, (dy, dx), (0, 1)); k = 1 / (1e-5 + np.maximum(vv, 0)) ** 2
            out += np.roll(m, (dy, dx), (0, 1)) * k[..., None]; w += k
    return out / w[..., None]

def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255

src, dst, day = sys.argv[1], sys.argv[2], 'day' in sys.argv[3:]
im = Image.open(src).convert('RGB').resize((2560, 1440), Image.LANCZOS); a = np.asarray(im, np.float32) / 255
H, W = a.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u, v = xx / W, yy / H
p = brush(brush(a, 6), 3); p = p * .60 + a * .40  # 細かい所（びん・本）は少し残す
L = (p @ np.array([.3, .59, .11], np.float32))[..., None]
p = L + (p - L) * .86  # 赤が強いので少し落ちつかせる
cool = np.array([.20, .22, .42], np.float32); sh = np.clip(1 - L / .34, 0, 1) ** 1.5
p = p * (1 - sh * .16) + cool * L * 1.5 * sh * .30 + cool * sh * .035  # 暗がりは青むらさきに
hot = np.clip((p.max(-1, keepdims=True) - .62) / .38, 0, 1) * p
p = 1 - (1 - np.clip(p, 0, 1)) * (1 - blur(hot, 14) * .30) * (1 - blur(hot, 70) * .62 * np.array([1, .80, .52], np.float32))  # 灯りのにじみ
if day:  # 昼：右の窓から光がななめに落ちる。全体も少し明るく
    d = (u - .895) * .62 + (v - .33) * .80; n = (u - .895) * .80 + (v - .33) * .62
    beam = np.clip(1 - np.abs(n - .02) / (.035 + np.clip(d, 0, 1) * .10), 0, 1) ** 1.2 * np.clip((.40 - v) * 0 + 1 - np.clip((v - .33) / .42, 0, 1), 0, 1) * (v > .25) * (u < .93)
    p = np.clip(p, 0, 1) ** .88; p = 1 - (1 - p) * (1 - beam[..., None] * .22 * np.array([1, .95, .80], np.float32))
vg = 1 - (.20 if day else .34) * np.clip(((u - .5) / .62) ** 2 + ((v - .52) / .66) ** 2, 0, 1.3) ** 1.6
p = np.clip(p, 0, 1) ** .93 * vg[..., None]
rng = np.random.default_rng(9); g = rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32); g = np.asarray(Image.fromarray(((g * .12 + .5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255 - .5
p = p * (1 + g[..., None] * .10)  # 紙のざらつき
Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8)).save(dst, quality=86, method=6)
