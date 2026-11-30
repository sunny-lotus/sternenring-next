# 町の人50人の固有のちび絵（ドット絵）を、ゲームの台帳とキャラの絵のフォルダーに入れる（2026-11-29 サニー「勝手にやっといて」）。
# 元絵：美術・演出室 ART-NPC-50-ANIMATION-20261126（pixel/元絵/モブ_v02・v03_店主・v04_追加25、50人原画_納品一覧_v01.json）。provisional
# ドット絵：pixel/npc50/<id>-chibi（walk12.ps1 -H 90／子ども77 -Colors 48 -Line 60 -Chroma 1.2 -Gamma 1.1 -AlphaMin 190）と <id>-sit（sit4.ps1 同じ設定）
# すること：assets/characters/<id>/chibi-walk.png・chibi-idle.png・chibi-sit.png にコピーし、data/assets.json の assets と cast に足す（何度流しても同じ）。
#   cast の id は町の人の id（店主は life-keeper-<名前>）。地図の人の sprite は書きかえず、読み込むときに「その人の絵があればそれ」にする（src/data.js）。
#   絵は lazy：始まりの地図にいる人の分だけ先に読み、ほかはあとから読む（スマホの起動を重くしない）。読めるまでは fallback（元の借りた絵）
# 使い方：<python> -I tools/add-npc50-sprites.py
import os, json, glob, hashlib, shutil, struct
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PX = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/pixel')
MAN = json.load(open(os.path.join(PX, '元絵/モブ_50人_制作資料_v01/50人原画_納品一覧_v01.json'), encoding='utf-8'))
KEEP = {'SK01': 'matilda', 'SK02': 'edda', 'SK03': 'felix', 'SK04': 'klaus', 'SK05': 'anselm', 'SK06': 'grete', 'SK07': 'berta', 'SK08': 'hartmut', 'SK09': 'dorothea'}
DIRS = ['down', 'left', 'right', 'up']

def size(p):
    with open(p, 'rb') as f: f.read(16); w, h = struct.unpack('>II', f.read(8)); return w, h
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()

people = {}
for e in MAN:
    gid = e['npcId'] or ('life-keeper-' + KEEP[e['key']])
    p = people.setdefault(gid, {'id': gid, 'name': e['name'], 'child': bool(e['child']), 'art': e.get('artId')})
    p[e['kind']] = e['relative']

# ふだんの顔に直した元絵（2026-11-30 美術室 ART-NPC-NEUTRAL v02。サニー「ミニキャラが笑っているのずっと」）：直した人（decision modified）だけ、元絵を v02 に差しかえる
V2 = os.path.join(PX, '元絵/モブ_50人_制作資料_v02/50人通常顔_納品一覧_v02.json')
if os.path.exists(V2):
    for e in json.load(open(V2, encoding='utf-8')):
        if not str(e.get('decision', '')).startswith('modified'): continue
        gid = e['npcId'] or ('life-keeper-' + KEEP[e['key']])
        people[gid][e['kind']] = 'モブ_50人_制作資料_v02/' + e['relative']; people[gid]['v02'] = True

# 地図で今その人が借りている絵（fallback）
borrowed = {}
for mp in glob.glob(os.path.join(ROOT, 'data/maps/*.json')):
    m = json.load(open(mp, encoding='utf-8'))
    for n in (m.get('npcs') or []) + (m.get('walkers') or []) + ((m.get('stage') or {}).get('npcs') or []):
        if n.get('id') in people and n.get('sprite') and n['id'] not in borrowed: borrowed[n['id']] = n['sprite']

lp = os.path.join(ROOT, 'data/assets.json'); L = json.load(open(lp, encoding='utf-8'))
L['assets'] = [a for a in L['assets'] if not a.get('npc50')]
L['cast'] = [c for c in L.get('cast', []) if not c.get('npc50')]
added = 0
for gid, p in people.items():
    wd, sd = os.path.join(PX, 'npc50', gid + '-chibi'), os.path.join(PX, 'npc50', gid + '-sit')
    dst = os.path.join(ROOT, 'assets/characters', gid); os.makedirs(dst, exist_ok=True)
    for a, b in (('walk.png', 'chibi-walk.png'), ('idle.png', 'chibi-idle.png')): shutil.copyfile(os.path.join(wd, a), os.path.join(dst, b))
    shutil.copyfile(os.path.join(sd, 'sit.png'), os.path.join(dst, 'chibi-sit.png'))
    ww, wh = size(os.path.join(dst, 'chibi-walk.png')); fw, fh = ww // 4, wh // 4
    sw, shh = size(os.path.join(dst, 'chibi-sit.png')); sfw, sfh = sw, shh // 4
    seat = [float(v) for v in open(os.path.join(sd, 'seat.txt'), encoding='utf-8-sig').read().strip().split(',')]
    tool = '道具 walk12.ps1 -H %d -Colors 48 -Line 60 -Chroma 1.2 -Gamma 1.1 -AlphaMin 190' % (77 if p['child'] else 90)
    src = 'Claude の自動ドット化（2026-11-29 サニー「勝手にやっといて」、pixel/npc50/%s-chibi・-sit、%s）。元絵 美術・演出室 ART-NPC-50-ANIMATION-20261126' % (gid, tool)
    if p.get('v02'): src += '。顔はふだんの顔に直した元絵 ART-NPC-NEUTRAL-20261130 v02（2026-11-30 ドット化しなおし）'
    common = {'kind': 'sheet', 'directions': DIRS, 'noFlip': True, 'status': 'provisional', 'style': 'chibi', 'lazy': True, 'npc50': True, 'source': src}
    L['assets'].append(dict(id='chara.%s.chibi.walk' % gid, path='assets/characters/%s/chibi-walk.png' % gid, frame=[fw, fh], anchor=[fw // 2, fh - 2], frames=4, frameMs=160, sourceArt=p['walk12'], sha256=sha(os.path.join(dst, 'chibi-walk.png')), **common))
    L['assets'].append(dict(id='chara.%s.chibi.idle' % gid, path='assets/characters/%s/chibi-idle.png' % gid, frame=[fw, fh], anchor=[fw // 2, fh - 2], frames=1, frameMs=400, sourceArt=p['walk12'], sha256=sha(os.path.join(dst, 'chibi-idle.png')), **common))
    L['assets'].append(dict(id='chara.%s.chibi.sit' % gid, path='assets/characters/%s/chibi-sit.png' % gid, frame=[sfw, sfh], anchor=[sfw // 2, sfh - 2], frames=1, frameMs=400, seat=seat, seatNote='座面の高さ＝足の裏から何ドット上か（directions の順）。sit4.ps1 の初期の座面（元絵の y306）から', sourceArt=p['sit4'], sha256=sha(os.path.join(dst, 'chibi-sit.png')), **common))
    L['cast'].append({'id': gid, 'name': p['name'], 'walk': 'chara.%s.chibi.walk' % gid, 'idle': 'chara.%s.chibi.idle' % gid, 'sit': 'chara.%s.chibi.sit' % gid, 'mob': True, 'npc50': True, 'fallback': borrowed.get(gid, 'mob01'),
                      'note': '名前のある町の人（%s）。固有のちび絵 provisional。元絵 %s' % (p['name'], p['art'] or '')})
    added += 1
with open(lp, 'w', encoding='utf-8', newline='\n') as f: f.write(json.dumps(L, ensure_ascii=False, indent=2) + '\n')
print('added', added, 'people; on maps', len(borrowed))
missing = [g for g in people if g not in borrowed]
print('not on any map:', missing)
