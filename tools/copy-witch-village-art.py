# 魔女の家（おとぎ話の外観）と庭9点（pixel/元絵/魔女の家_v01）、村の家3種・低い柵・土の道（pixel/元絵/村_v01）を、ゲーム用に写す。元絵は変えない。
# 美術・演出室 ART-DAY-EXPANSION-FINAL-RETURN-20261126（provisional）。透明でない所を切り出し、長い辺 1024（家）／512（小物）。村の家は扉の位置（生成一覧の door_rect_initial）を切り出し後の割合で出す。
# 使い方：<python> -I tools/copy-witch-village-art.py
import os, json
from PIL import Image
ROOT = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵')
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
def cut(src, dst, longest, door=None):
    im = Image.open(src).convert('RGBA'); b = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox(); im = im.crop(b)
    s = min(1, longest / max(im.size)); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=88, method=4)
    out = {'size': [im.width, im.height]}
    if door:
        x, y, w, h = door; cw, ch = b[2] - b[0], b[3] - b[1]
        out.update(h=round(h / ch, 3), x=round((x + w / 2 - b[0]) / cw, 3))
    print(os.path.basename(dst), out); return out
W = os.path.join(ROOT, '魔女の家_v01')
cut(os.path.join(W, 'witch_house_fairytale.png'), os.path.join(HERE, 'forest', 'witch_house_fairytale.webp'), 1024)
for f in ('herb_pots', 'vegetable_patch', 'arch_fence', 'stepping_stones', 'birdhouse', 'flowerbed', 'well', 'bench', 'lantern'):
    cut(os.path.join(W, 'garden_' + f + '.png'), os.path.join(HERE, 'forest', 'garden_' + f + '.webp'), 512)
V = os.path.join(ROOT, '村_v01'); gen = {e['file']: e for e in json.load(open(os.path.join(V, '生成一覧_v01.json'), encoding='utf-8'))}
for f in ('a', 'b', 'c'):
    n = 'village_house_' + f + '.png'; cut(os.path.join(V, n), os.path.join(HERE, 'town', 'norn', n[:-4] + '.webp'), 512, gen[n]['door_rect_initial'])
cut(os.path.join(V, 'village_fence_low.png'), os.path.join(HERE, 'town', 'norn', 'village_fence_low.webp'), 512)
Image.open(os.path.join(V, 'tex_dirt_path.png')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(HERE, 'town', 'norn', 'tex_dirt_path.webp'), 'WEBP', quality=88, method=4); print('tex_dirt_path.webp')
# 魔女の家_v02（2026-11-27 夜に入れた。美術・演出室 ART-WITCH-FLOWERS-INTERIOR-20261126、provisional）：庭の花7点・家具8点・材質3点。大きさは data/witch-art.json に書く
W2 = os.path.join(ROOT, '魔女の家_v02'); WA = {}
for f in ('flower_bush_rose', 'flower_tall', 'flower_lavender', 'flower_pots_color', 'flower_border', 'climbing_flowers', 'wildflowers_patch'):
    WA['garden_' + f] = cut(os.path.join(W2, 'garden_' + f + '.png'), os.path.join(HERE, 'forest', 'garden_' + f + '.webp'), 512)
os.makedirs(os.path.join(HERE, 'interiors', 'witch'), exist_ok=True)
for f in ('cauldron_hearth', 'potion_shelf', 'jars_table', 'books_candles', 'broom_corner', 'dried_flowers_window', 'herb_bundles_ceiling', 'rug_round'):
    WA['witch_' + f] = cut(os.path.join(W2, 'witch_' + f + '.png'), os.path.join(HERE, 'interiors', 'witch', 'witch_' + f + '.webp'), 512)
for f in ('floor', 'wall', 'ceiling'):
    Image.open(os.path.join(W2, 'mat_' + f + '_witch.png')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(HERE, 'interiors', 'witch', 'mat_' + f + '_witch.webp'), 'WEBP', quality=88, method=4); print('mat_' + f)
json.dump(WA, open(os.path.join(HERE, '..', 'data', 'witch-art.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
