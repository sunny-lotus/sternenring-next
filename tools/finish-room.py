"""焼いた部屋（tools/bake-room.mjs）を、絵の具でぬったような1枚の絵にする。
使い方：python tools/finish-room.py <焼いた所> <出す.webp> [奥行き.png] [day] [cave]
奥行きの絵：赤×256＋緑＝遠さ（0〜65535 が 0〜32マス）。人が家具の後ろにかくれる計算に使う。青＝水のある所（光がゆらぐ）"""
import sys, json
import numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]; day = 'day' in sys.argv[3:]; cave = 'cave' in sys.argv[3:]; depth = next((a for a in sys.argv[3:] if a.endswith('.png')), None)
s = json.load(open(f'{src}/size.json')); W, H = s['W'], s['H']
L = lambda n, c: np.fromfile(f'{src}/{n}.f32', np.float32).reshape((H, W, c) if c > 1 else (H, W))
lit, alb, nor, dep = L('lit', 3), L('alb', 3), L('nor', 3), L('dep', 1); wat = L('wat', 1)
def shift(a, y, x): return np.roll(a, (y, x), (0, 1))
def smooth(c, n=5):  # 光のざらつきだけをならす（面の向き・遠さがちがう所はまたがない）
    k = [.375, .25, .0625]
    for i in range(n):
        st = 2 ** i; out = np.zeros_like(c); w = np.zeros((H, W, 1), np.float32); lum = c.mean(2, keepdims=True); sg = 1.6 / 2 ** i
        for y in range(-2, 3):
            for x in range(-2, 3):
                a, b = y * st, x * st; q = shift(c, a, b); g = np.clip((shift(nor, a, b) * nor).sum(2), 0, 1) ** 32 * np.exp(-np.abs(shift(dep, a, b) - dep) / (.05 * st + .02)) * np.exp(-np.abs(q.mean(2) - lum[..., 0]) / sg) * k[abs(y)] * k[abs(x)]
                out += q * g[..., None]; w += g[..., None]
        c = out / np.maximum(w, 1e-6)
    return c
def box(a, r):
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), 'edge').astype(np.float64).cumsum(0).cumsum(1); k = 2 * r + 1
    return ((p[k:, k:] - p[:-k, k:] - p[k:, :-k] + p[:-k, :-k]) / (k * k)).astype(np.float32)
def brush(img, q):  # まわり4つの面のうち、色のそろった面の色にする（筆の面になり、輪郭は残る）
    m = box(img, q); v = (box(img * img, q) - m * m).sum(2); best = np.full((H, W), 1e9, np.float32); out = img.copy()
    for y in (-q, q):
        for x in (-q, q):
            V = shift(v, y, x); k = V < best; best[k] = V[k]; out[k] = shift(m, y, x)[k]
    return out
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
c = smooth(lit) * alb * (1.12 if day else 1.5)
c = c * np.array([1.10, 1.0, .88] if day else [1.0, 1.0, 1.04], np.float32) * (1.25 if day else 1)
c = np.clip(c / (1 + .42 * c), 0, 1) ** (1 / 2.2); lum = c @ np.array([.3, .59, .11], np.float32); c = np.clip(lum[..., None] + (c - lum[..., None]) * 1.22, 0, 1)
c = brush(c, 2) * .72 + c * .28
e = np.clip(np.abs(dep - box(dep, 2)) / dep * 22, 0, 1) + np.clip((1 - (box(nor, 1) ** 2).sum(2)) * .55, 0, .5); e = np.clip(box(e, 1), 0, 1)[..., None]  # 形のふちを、こげ茶の線で少ししめる
c = c * (1 - e * .42) + np.array([.05, .06, .08] if cave else [.16, .085, .05], np.float32) * e * .30
hot = np.clip((c.max(2, keepdims=True) - .70) / .30, 0, 1) * c; c = 1 - (1 - c) * (1 - blur(hot, 12) * .28) * (1 - blur(hot, 60) * .42 * np.array([1, .82, .56], np.float32))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u, v = xx / W, yy / H
c *= (1 - (.26 if day else .36) * np.clip(((u - .5) / .60) ** 2 + ((v - .50) / .64) ** 2, 0, 1.4) ** 1.7)[..., None]
g = np.random.default_rng(9).normal(0, 1, (H // 2 + 1, W // 2 + 1)).astype(np.float32); g = np.asarray(Image.fromarray(((g * .12 + .5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255 - .5
c = c * (1 + g[..., None] * .09)  # 紙のざらつき
Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(dst, quality=88, method=6)
if depth:
    d = np.clip(dep / 32 * 65535, 0, 65535).astype(np.uint32); Image.fromarray(np.stack([d >> 8, d & 255, (wat * 255).astype(np.uint32)], 2).astype(np.uint8)).save(depth, optimize=True)
