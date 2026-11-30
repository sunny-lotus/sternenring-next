# 推理短編「返し忘れた灯り」（orders/MYSTERY-LANTERN-20261129。作者がプロデュース室で試作と謎の内容を依頼、本文はその order のまま）を、試し部屋 test-mystery に組みこむ。
# 舞台は一軒の貸道具店（内部試作。ノルンの正本の店・人物・真相には足さない）。字はすべて order から写す（Claude は台詞を作らない）。
# 何度流しても同じ結果。使い方：<python> -I tools/add-mystery-lantern.py
import os, re, json
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'orders', 'MYSTERY-LANTERN-20261129.json')
O = json.load(open(SRC, encoding='utf-8'))
J = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))
def W(p, o): open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n').write(json.dumps(o, ensure_ascii=False, indent=2) + '\n')
SRCNOTE = {'status': 'provisional', 'source': 'production/claude/orders/MYSTERY-LANTERN-20261129.json（返し忘れた灯り）'}
ROLE = {'仕立て仕事の女性': 'woman', '旅支度の若者': 'young', '年配の男性': 'old'}

# 手帳の項目（前提・灯りの特徴・貸出帳・三人の話）
premises = [{'id': 'p%d' % (i + 1), 'name': '前提', 'text': t, 'kind': 'premise'} for i, t in enumerate(O['premises'])]
OBS_NAME = {'handle': '持ち手', 'latch': '留め金', 'bottom': '底板'}
obs = [{'id': o['id'], 'name': '灯りの' + OBS_NAME.get(o['id'], o['id']), 'text': o['text'], 'kind': 'look'} for o in O['observations']]
def row(r):
    rep = '・'.join(r['repairs'])
    return '%s番　%s　修理：%s%s' % (r['number'], r['borrower'], rep, '（%s）' % r['absent'] if r.get('absent') else '')
ledger = {'id': 'ledger', 'name': '貸出帳（灯り）', 'text': '\n'.join(row(r) for r in O['ledger']), 'kind': 'ledger'}
talks = [{'id': 't-' + ROLE[t['who']], 'name': t['who'] + 'の話', 'text': '\n'.join('「%s」' % l for l in t['lines']), 'kind': 'talk'} for t in O['testimony']]
clues = premises + obs + [ledger] + talks

# 問いとまちがえたときの言葉（interaction の『』の中から写す）
msgs = re.findall('『([^』]+)』', O['interaction'][3])  # 革巻きだけ・輪だけ・人物誤答
wrong_leather, wrong_ring, wrong_person = msgs[0], msgs[1], msgs[2]
q1 = re.findall('『([^』]+)』', O['interaction'][1])[0]
q2 = re.findall('『([^』]+)』', O['interaction'][2])[0]
questions = [
  {'id': 'who', 'prompt': q1, 'options': [{'id': 'woman', 'label': '仕立て仕事の女性', 'wrong': 'mystery.lantern.wrong-person'}, {'id': 'young', 'label': '旅支度の若者', 'wrong': 'mystery.lantern.wrong-person'}, {'id': 'old', 'label': '年配の男性', 'ok': True}]},
  {'id': 'why', 'prompt': q2, 'options': [{'id': 'leather', 'label': '持ち手の革巻きだけ', 'wrong': 'mystery.lantern.wrong-leather'}, {'id': 'ring', 'label': '留め金の銅の輪だけ', 'wrong': 'mystery.lantern.wrong-ring'}, {'id': 'both', 'label': '両方の修理記録が合う', 'ok': True}]}]
case = {'id': 'lantern', 'title': O['title'], 'status': 'provisional', 'map': 'test-mystery', 'source': SRCNOTE['source'],
  'question': '返却台の灯りは、店に残る三人の誰が借りた品か。', 'clues': clues, 'questions': questions, 'hints': O['hints'],
  'images': {'look': 'assets/interiors/mystery/lantern_hand_zoom.webp'},
  # 決め手（MYSTERY-LANTERN rev4 requiredFix）：持ち手・留め金・貸出帳（18番の記録）。足りないときの言葉はシナリオ室の受渡し資料 v01 の missingRecord・generic
  'requiredClues': ['handle', 'latch', 'ledger'], 'missing': [{'lack': ['ledger'], 'have': ['handle', 'latch'], 'say': 'mystery.lantern.missing-record'}], 'generic': 'mystery.lantern.generic',  # 手帳の「灯りを見て」に出す拡大の絵（美術・演出室 手提げ灯_拡大.png）
  'ending': 'mystery.lantern.ending', 'last': {'prompt': O['lastChoice']['prompt'], 'options': O['lastChoice']['options'], 'closing': 'mystery.lantern.closing'}}
# 朱書きの言葉（2026-11-30 サニー「キーワードは朱書きで書いてあったりすると推理ゲーム分かりやすい」）：文はそのまま、手掛かりになる言葉だけ朱色の太字で見せる。言葉は Claude が文の中から選んだ（文は変えない）
case['keywords'] = ['黒い革巻き', '革巻き', '革を巻', '銅の輪', '留め金', '底板の番号', '修理記録', '輪が小さく鳴る', '小さな輪']  # 小さな輪：短い版の若者の言葉（2026-11-30）
W('data/mysteries.json', {'format': 'sternenring-next-mysteries', 'version': 2, 'note': '推理短編（2026-11-29 POLICY-MYSTERY-SAME-SCREEN）。src/core/mystery.js の旗で進む。tools/add-mystery-lantern.py が orders/MYSTERY-LANTERN-20261129 から作る', 'cases': [case]})

# 言葉
d = J('data/dialogue.json'); L = d['lines']
for k in [k for k in L if k.startswith('mystery.')]: del L[k]
def put(k, lines): L['mystery.lantern.' + k] = {'lines': lines, **SRCNOTE}
sentences = [x for x in re.findall('[^。『]*(?:『[^』]*』[^。『]*)*。', O['opening']) if x.strip() and '犯人捜し' not in x]  # 『』の中の。では切らない  # 「犯人捜しではない」は作り方の注意なので出さない
put('opening', [{'text': s} for s in sentences])  # 前提の3行は話さず、手帳に書きこむだけ（2026-11-30 サニー「テキストが多くて面倒くさい」。前は始まりで5行読ませていた）
put('look', [{'text': o['text']} for o in O['observations']])
put('ledger', [{'text': '貸出帳（灯り）'}] + [{'text': row(r)} for r in O['ledger']])
for t in O['testimony']: put('talk-' + ROLE[t['who']], [{'who': t['who'], 'text': l, 'npc': 'mys-lantern-' + ROLE[t['who']]} for l in t['lines']])
put('wrong-person', [{'text': wrong_person}]); put('wrong-leather', [{'text': wrong_leather}]); put('wrong-ring', [{'text': wrong_ring}])
put('ending', [({'text': t} if who == '主人公' else {'who': who if who != '男性' else '年配の男性', 'text': t, 'npc': 'mys-lantern-old'}) for who, t in O['endingDialogue'] if who != '演出'])
put('closing', [{'text': s} for s in O['closing'].split('\n') if s.strip()])
SC = json.load(open(os.path.join(os.path.dirname(SRC), '..', 'scenario', '推理短編_返し忘れた灯り_v01.json'), encoding='utf-8'))
def deep(o, k):
    if isinstance(o, dict):
        if k in o and isinstance(o[k], str): return o[k]
        for v in o.values():
            r = deep(v, k)
            if r: return r
    if isinstance(o, list):
        for v in o:
            r = deep(v, k)
            if r: return r
    return None
put('missing-record', [{'text': deep(SC, 'missingRecord')}]); put('generic', [{'text': deep(SC, 'generic')}])  # シナリオ室 推理短編_返し忘れた灯り_v01.json
L['mystery.exit'] = {'lines': [{'text': '店を出た。'}], 'status': 'provisional', 'source': 'Claude（短編から元の場所へもどる案内。物語の文ではない）'}
# 短い版（2026-11-30 世界観・シナリオ室 scenario/推理短編_返し忘れた灯り_短縮_v02.json、MYSTERY-LANTERN-SHORT-20261130・provisional。サニー「テキストが多くて面倒」）：
# 5つの会話の lines だけを差しかえる（手帳の手掛かりの文・判定・旗は変えない）。ファイルが無ければ元の文のまま
SHORT = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'scenario', '推理短編_返し忘れた灯り_短縮_v02.json')
if os.path.exists(SHORT):
    for k, v in json.load(open(SHORT, encoding='utf-8'))['dialoguePatches'].items():
        L[k]['lines'] = v['lines']; L[k]['short'] = 'scenario/推理短編_返し忘れた灯り_短縮_v02.json'
W('data/dialogue.json', d)

# 部屋：貸道具店（試し部屋 test-mystery の間取りのまま）。返却台＝食卓（3,3）、貸出帳＝戸棚（4,1）、三人
m = J('data/maps/test-mystery.json')
m['title'] = '貸道具店（推理の試作・仮）'
m['provenance'] = '2026-11-29 推理短編「返し忘れた灯り」（orders/MYSTERY-LANTERN-20261129）の試作の店。間取りは norn-house-plaza-01 の写し。ノルンの正本の施設ではない。開発者の窓のワープからだけ来る'
m['npcs'] = [
  {'id': 'mys-lantern-woman', 'sprite': 'mob02', 'tone': '#7a5a6a', 'x': 1, 'y': 2, 'dir': 'right', 'status': 'provisional', 'pages': [{'dialogue': 'mystery.lantern.talk-woman', 'set': {'flags': {'mys.lantern.clue.t-woman': True}}}]},
  {'id': 'mys-lantern-young', 'sprite': 'mob01', 'tone': '#5a6a7a', 'x': 5, 'y': 2, 'dir': 'left', 'status': 'provisional', 'pages': [{'dialogue': 'mystery.lantern.talk-young', 'set': {'flags': {'mys.lantern.clue.t-young': True}}}]},
  {'id': 'mys-lantern-old', 'sprite': 'mob04', 'tone': '#6a6a5a', 'x': 1, 'y': 4, 'dir': 'right', 'status': 'provisional', 'pages': [{'dialogue': 'mystery.lantern.talk-old', 'set': {'flags': {'mys.lantern.clue.t-old': True}}}]}]
open_flags = {'mys.lantern.open': True, **{'mys.lantern.clue.' + p['id']: True for p in premises}}
m['events'] = [
  {'id': 'mys-lantern-lamp', 'x': 3, 'y': 3, 'trigger': 'examine', 'note': '返却台の手提げ灯', 'pages': [
    {'when': {'flags': {'mys.lantern.open': False}}, 'dialogue': 'mystery.lantern.opening', 'set': {'flags': open_flags}},
    {'dialogue': 'mystery.lantern.look', 'set': {'flags': {'mys.lantern.clue.' + o['id']: True for o in O['observations']}}}]},
  {'id': 'mys-lantern-ledger', 'x': 4, 'y': 1, 'trigger': 'examine', 'note': '貸出帳', 'pages': [{'dialogue': 'mystery.lantern.ledger', 'set': {'flags': {'mys.lantern.clue.ledger': True}}}]},
  {'id': 'mys-exit', 'x': 3, 'y': 6, 'trigger': 'examine', 'note': '店の出口。調べると、短編に入る前の場所へもどる（src/main.js）', 'pages': [{'dialogue': 'mystery.exit'}]}]
# 貸道具店らしく（2026-11-30）：今ある家具で。壁の干し草→道具掛け、樽→ロープの束、洗い桶→材料箱（返却台の食卓・貸出帳の戸棚・敷物はそのまま）。家具の絵と切り抜きの範囲も部屋の一覧に足す
SWAP = {'placeholder:home-herbs': {'asset': 'placeholder:furn-tool_rack', 'w': 2, 'h': 1, 'standH': 1.32, 'hangY': 2.6},
        'placeholder:barrels': {'asset': 'placeholder:furn-rope_bundle', 'w': 1, 'h': 1, 'standH': 0.432},
        'placeholder:home-washtub': {'asset': 'placeholder:furn-materials_box', 'w': 1, 'h': 1, 'standH': 0.6}}
for Ly in m['stage']['layers']:
    for it in Ly['items']:
        if it.get('asset') in SWAP: it.update(SWAP[it['asset']]); it.pop('region', None)
CUTS = {'tool_rack': ['district/tool_rack.webp', [[0, 0, 511, 185], 512, 186]], 'rope_bundle': ['district/rope_bundle.webp', [[0, 0, 511, 285], 512, 286]], 'materials_box': ['district/materials_box.webp', [[0, 0, 511, 377], 512, 378]]}
tx = m['stage']['textures']
# 返却台の手提げ灯（2026-11-30 美術・演出室 推理_返し忘れた灯り_v01 手提げ灯.png 384×512、ART-MYSTERY-LANTERN、provisional）：卓の上（liftY）に立てる
CUTS['lantern_hand'] = ['mystery/lantern_hand.webp', [[25, 27, 357, 485], 384, 512]]
for Ly in m['stage']['layers']: Ly['items'] = [it for it in Ly['items'] if it.get('asset') != 'placeholder:furn-lantern_hand']
next(Ly for Ly in m['stage']['layers'] if Ly['band'] == 'mid')['items'].append({'asset': 'placeholder:furn-lantern_hand', 'x': 3, 'y': 3, 'w': 1, 'h': 1, 'standH': 0.65, 'liftY': 1.0, 'nudgeZ': 0.35, 'status': 'provisional', 'note': '返却台の手提げ灯（ART-MYSTERY-LANTERN-20261130）'})
for k, (f, c) in CUTS.items(): tx[k] = f; tx.setdefault('cuts', {})[k] = c
m['provenance'] = m['provenance'].replace('開発者の窓のワープからだけ来る', 'メニューの「短編：返し忘れた灯り」（と開発者の窓のワープ）から来る。手前の扉を調べると、入る前の場所へもどる')
W('data/maps/test-mystery.json', m)
print('clues', len(clues), 'questions', len(questions), 'ending lines', len(L['mystery.lantern.ending']['lines']))
