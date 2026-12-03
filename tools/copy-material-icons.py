# 美術・演出室の素材の絵（ART-MATERIAL-ICONS-20261203、pixel/元絵/素材_v01）を、ゲーム用に 128×128 の webp へ写す（元の絵は変えない）。2026-12-03
import os
from PIL import Image
SRC = os.path.expanduser(r'~/OneDrive/ドキュメント/ChatGPT/物語/production/claude/pixel/元絵/素材_v01')
for name in ['material_wild_grass', 'material_clear_water', 'material_glowing_moss', 'material_white_salt', 'material_bitter_root']:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA').resize((128, 128), Image.LANCZOS)
    im.save('assets/items/' + name + '.webp', 'WEBP', quality=90)
    print(name, os.path.getsize('assets/items/' + name + '.webp'))
