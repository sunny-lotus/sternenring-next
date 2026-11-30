# 第1章を v02 に合わせる（2026-12-01 サニー「第1章の全体決めました！それで自動で進めて欲しい」）。
# 元：production/claude/scenario/第1章_構成と台本_相談稿_v02_20261201.md（世界観・シナリオ室）。何度流しても同じ結果。
# いま入れる所：1 導入（歴史の一文＋祭り）、2 交流（串焼き・荷・手伝い・食事）。3 以降は順に足す（作業キュー）。
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = 'production/claude/scenario/第1章_構成と台本_相談稿_v02_20261201.md'
def N(t): return {'who': 'ナハト', 'actor': 'nacht', 'face': 'normal', 'text': t}
def Ns(t): return {'who': 'ナハト', 'actor': 'nacht', 'face': 'smile', 'text': t}
def V(t): return {'who': 'ヴォルト', 'actor': 'volt', 'face': 'normal', 'text': t}
def Vs(t): return {'who': 'ヴォルト', 'actor': 'volt', 'face': 'smile', 'text': t}
def O(t): return {'who': 'オットー', 'text': t}
def E(t): return {'who': 'エルゼ', 'text': t}

# 1 導入：暗い画面に歴史の一文 → 祭りの音 → ノルンの星環祭
pp = os.path.join(ROOT, 'data', 'prologue.json'); P = json.load(open(pp, encoding='utf-8'))
P['lines'] = [
  {'text': '人々は、災いから世界を守るため、空に星環を築いた。', 'mood': 'dark'},
  {'text': '——『アストラル正史』第１章「星環の誕生」', 'mood': 'dark'},
  {'text': 'ノルンの星環祭', 'style': 'title', 'mood': 'bright'},
  {'text': '白と銀の飾りが、風に揺れる。', 'mood': 'bright'},
  {'text': '通りには音楽と、肉の焼けるいい匂い。', 'mood': 'bright'},
  {'text': '旅の途中のナハトとヴォルトは、串焼きの店で足を止めていた。', 'mood': 'bright'},
]
P['source'] = SRC
P['note'] = '2026-12-01 第1章 v02（サニー「第1章の全体決めました」）：歴史の一文（作者指定）と祭りの短い文。tools/apply-ch1-v02.py が書く。はじめての冒険で、表紙を押したあと本がひらく前に流し、最後の行のあと本がひらいてノルン導入の場面1（串焼きを一口食べる所から）につなぐ。mood：dark＝歴史の語り、bright＝祭りの昼'
open(pp, 'w', encoding='utf-8', newline='\n').write(json.dumps(P, ensure_ascii=False, indent=2) + '\n')

# 2 交流：串焼き → 荷 → 手伝い → 四人の食事（手伝いのミニゲームは別の回に。いまは会話の中で）
dp = os.path.join(ROOT, 'data', 'dialogue.json'); D = json.load(open(dp, encoding='utf-8'))
old = D['lines']['story.norn.1-3']['lines']
acts = [l for l in old if isinstance(l, dict) and l.get('act')]  # 客が並ぶ・帰る動き（前の版の演出を残す）
come = acts[0]['act'] if acts else None; go = acts[1]['act'] if len(acts) > 1 else None
L = [
  '――串焼きの前で――',
  'ナハトが串焼きをひと口食べる。',
  N('うまい。'),
  V('宿を探すんじゃなかったか？'),
  Ns('腹が減ってると、判断を間違えるからね'),
  V('店を見つけた時は、迷わなかったのにな'),
  Ns('いい判断だったろ？'),
  'ヴォルトもひと口食べる。',
  Vs('……まあな'),
  O('ほらな。まずいもん食わせるかよ'),
  E('座って食べる？　こっち、空いてるよ'),
  '二人が店先へ寄ろうとしたところへ、荷物が届く。',
  '――少しだけ働く――',
  '置かれた木箱が通りにはみ出している。',
  V('これ、どこか寄せようか？'),
  O('台の横に頼む。助かる！'),
  ({'text': 'ナハトも残りの箱を運ぶ。その間にも、客が並び始めた。', 'act': come} if come else 'ナハトも残りの箱を運ぶ。その間にも、客が並び始めた。'),
  O('もう少し手を貸さねえか。働いた分は払う'),
  Ns('串焼きも付く？'),
  O('付けてやる。まず、その手を拭きな'),
  N('よし。何から？'),
  E('こっちへ。最初は一緒にやろう'),
  'エルゼがナハトへ布を渡し、包みの置き場所を教える。',
  {'text': '（串焼き屋の手伝い）', 'mini': 'kushiyaki'},  # ミニゲーム（src/ui/kushiyaki.js）。エルゼ「二本の包みを…」とナハト「はい、お待たせ」はミニゲームの中で言う
  V('次は三本だ'),
  Ns('人気店だな'),
  O('感想はあとだ。ほら、焼けたぞ！'),
  '――働いた分の食事――',
  ({'text': '客足が落ち着き、エルゼが空の盆を置く。', 'act': go} if go else '客足が落ち着き、エルゼが空の盆を置く。'),
  E('助かった。今日は、包んでも包んでも追いつかなくて'),
  O('二人とも、ありがとな。約束の分だ'),
  'オットーが報酬を渡す。焼き台には、四人分の串が残してあった。',
  O('座ってな。こいつで最後だ'),
  N('エルゼは何本？'),
  E('一本……いや、二本'),
  Vs('腹減ってたんだな'),
  E('匂いだけ、ずっと嗅いでたから'),
  N('それはつらいな'),
  'オットーが焼き上がった串を配る。エルゼは受け取ると、すぐにかじった。',
  E('あつっ'),
  O('毎日見てるだろうが'),
  'ヴォルトが笑う。ナハトも串を口へ運ぶ。',
  '店先に腰掛け、四人で食べる。通りでは、祭りの音楽が続いていた。',
]
D['lines']['story.norn.1-3'] = {'scene': 'NORN-1-3', 'title': '串焼きの前で／少しだけ働く／働いた分の食事', 'lines': L, 'status': 'provisional', 'source': SRC + '（1 導入・2 交流）'}
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('prologue', len(P['lines']), 'scene1-3', len(L))

# 3 事件の前半（2026-12-01 キュー192）：片づけに行くエルゼ → 星獣 → 一瞬止まる → 救助 → エルゼを見なかったか
D = json.load(open(dp, encoding='utf-8'))
def acts_of(key):
    return [l['act'] for l in D['lines'][key]['lines'] if isinstance(l, dict) and l.get('act')]
a4 = acts_of('story.norn.4'); a5 = acts_of('story.norn.5')
def withact(text, act): return {'text': text, 'act': act} if act else text
NS = lambda t: {'who': 'ナハト', 'actor': 'nacht', 'face': 'serious', 'text': t}
VS = lambda t: {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': t}
D['lines']['story.norn.4'] = {'scene': 'NORN-4', 'title': '祭りの音が変わる', 'status': 'provisional', 'source': SRC + '（3 事件）', 'lines': [
  '――祭りの音が変わる――',
  '四人の食事が終わり、エルゼが盆を持って店の裏へ向かう。',
  E('片づけてくるね'),
  O('ああ、頼む'),
  withact('通りの向こうで物が割れ、悲鳴が上がる。', a4[0] if a4 else None),
  {'who': '町の人', 'text': '星獣だ！'},
  '逃げる人波。倒れた荷車のそばに、一人が取り残されている。',
  {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': 'ナハト、あそこ！', **({'act': a4[1]} if len(a4) > 1 else {})},
  NS('そっちを頼む'),
]}
D['lines']['story.norn.5'] = {'scene': 'NORN-5', 'title': '刀と 一瞬の静止', 'status': 'provisional', 'source': SRC + '（3 事件）', 'lines': [
  '――刀と 一瞬の静止――',
  withact('ヴォルトが救助へ向かい、ナハトが星獣の前へ出る。', a5[0] if a5 else None),
  withact('星獣がナハトを見て、一瞬だけ動きを止める。だが、すぐに爪を振り上げた。ナハトは刀で受け流し、人から引き離す。', a5[1] if len(a5) > 1 else None),
  VS('逃がした！　こっちへ！'),
  withact('二人は危険な場所を離れる。星獣は人波とは別の方へ姿を消した。', a5[2] if len(a5) > 2 else None),
]}
D['lines']['story.norn.6a'] = {'scene': 'NORN-6a', 'title': '戻ってこない人', 'status': 'provisional', 'source': SRC + '（3 事件）', 'lines': [
  '――戻ってこない人――',
  '店へ戻ると、オットーが通りを見回している。',
  O('エルゼを見なかったか？'),
  VS('戻ってないのか？'),
  O('盆を置きに行ったきりだ'),
  'ナハトが店の裏へ目を向ける。',
  NS('近くを見てくる'),
]}
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('scene4', len(D['lines']['story.norn.4']['lines']), 'scene5', len(D['lines']['story.norn.5']['lines']))

# 3 推理（2026-12-01 キュー193）：推理の手帳（短編と同じ仕組み）で「エルゼはどうなった？」。
# v02 の表（荷を奪われた商人・路地の目撃者・路地の盆・西門の目撃）をもとに、問い・選択肢・必要な手掛かりは Claude の仮（provisional）。
#   商人＝荷車のそばのルッツ（life-st-merchant。名前のある町の人をこの役に仮に当てる）、目撃者＝ヘルガ（前の版の 6b の人）、盆＝路地（前の版の包み布の所）。
#   西門の目撃はヘルガの話に入れた（人を新しく足さない）。包み布は盆に置きかえ。
D = json.load(open(dp, encoding='utf-8'))
L_ = D['lines']
def put(k, title, lines): L_[k] = {'scene': k, 'title': title, 'status': 'provisional', 'source': SRC + '（3 推理・Claude の仮の組み立て）', 'lines': lines}
NS2 = lambda t: {'who': 'ナハト', 'actor': 'nacht', 'face': 'serious', 'text': t}
VS2 = lambda t: {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': t}
put('story.norn.6m', '荷を取られた人', [
  '荷車のそばで、男の人がしゃがみこんでいる。',
  {'who': 'ルッツ', 'text': 'やられた……。騒ぎの中で、荷を取られたんだ'},
  NS2('荷？'),
  {'who': 'ルッツ', 'text': '高い品が入ってた。叫んだんだが、男は路地の方へ走っていった'},
  VS2('路地か'),
])
put('story.norn.6b', '路地で見ていた人', [
  {'who': 'ヘルガ', 'text': '路地の先で、男の前に騎士が二人出てきたの'},
  NS2('それで？'),
  {'who': 'ヘルガ', 'text': '男は、盆を持った人の腕をつかんで……そのまま連れていった'},
  VS2('どっちへ？'),
  {'who': 'ヘルガ', 'text': '西門の方。騎士も二人、追っていったよ'},
  N('ありがとう。助かった'),
])
put('story.norn.6c-cloth', '路地の盆', [
  {'text': '路地に、木の盆が落ちている。串焼き屋で使っていた盆と同じ形だ。', 'act': [{'emote': 'idea', 'who': 'nacht', 'ms': 2000}]},
])
put('mystery.norn-elze.wrong-hide', '推理：隠れている？', [NS2('隠れただけなら、盆を路地に落としたままにはしないと思う'), VS2('腕をつかまれていた、って話もある')])
put('mystery.norn-elze.wrong-knight', '推理：騎士が助けた？', [VS2('騎士は男を追っていった。エルゼを連れて戻ったなら、オットーに知らせが来てる')])
put('mystery.norn-elze.wrong-where', '推理：どこへ？', [N('ヘルガさんは、西門の方と言ってた')])
put('mystery.norn-elze.missing-tray', '推理：足りない（盆）', [N('まだ、路地を見ていない。エルゼの物が何か残ってないか')])
put('mystery.norn-elze.missing-merchant', '推理：足りない（荷）', [VS2('男が何者か、まだ分からない。荷車のあたりで、何か騒ぎがなかったか')])
put('mystery.norn-elze.generic', '推理：足りない', [N('まだ足りない。もう少し話を聞こう')])
put('mystery.norn-elze.ending', '推理：分かったこと', [NS2('エルゼは、荷を奪った男に人質にされた'), VS2('男は西門から森の道へ。騎士も二人、追っていった'), NS2('オットーに知らせよう')])
# 3 追跡を託す（キュー194）：盆の確認 → オットー「俺も行く」→ 託す
put('story.norn.6c-7', '追跡を託す', [
  'ナハトが盆を見せる。',
  O('……うちの盆だ。エルゼが持っていったやつだ'),
  O('俺も行く'),
  NS2('エルゼが戻ってきたら、誰もいないと困るだろ'),
  'オットーは何か言いかけ、二人を見た。握っていた拳を、ゆっくりほどく。',
  O('……分かった。ここで待ってる'),
  '二人へ向き直る。',
  O('頼む。エルゼを連れて帰ってくれ'),
  NS2('ああ'),
  VS2('見つけてくる'),
])
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')

# 推理の手帳の事件（物語の中の推理：story: true。本棚・サブクエストには出さない）
mp = os.path.join(ROOT, 'data', 'mysteries.json'); M = json.load(open(mp, encoding='utf-8'))
M['cases'] = [c for c in M['cases'] if c.get('id') != 'norn-elze'] + [{
  'id': 'norn-elze', 'story': True, 'title': 'エルゼはどこへ', 'status': 'provisional', 'map': 'norn-inn-street',
  'source': SRC + '（3 推理。問い・選択肢・必要な手掛かりは Claude の仮）',
  'question': 'エルゼはどうなった？',
  'clues': [
    {'id': 'p1', 'name': '前提', 'text': 'エルゼは盆を持って店の裏へ片づけに行ったきり、戻ってこない。', 'kind': 'premise'},
    {'id': 'merchant', 'name': 'ルッツの話', 'text': '「騒ぎの中で、荷を取られたんだ」\n「高い品が入ってた。叫んだんだが、男は路地の方へ走っていった」', 'kind': 'talk'},
    {'id': 'witness', 'name': 'ヘルガの話', 'text': '「路地の先で、男の前に騎士が二人出てきたの」\n「男は、盆を持った人の腕をつかんで……そのまま連れていった」', 'kind': 'talk'},
    {'id': 'gate', 'name': 'ヘルガの話（行き先）', 'text': '「西門の方。騎士も二人、追っていったよ」', 'kind': 'talk'},
    {'id': 'tray', 'name': '路地の盆', 'text': '路地に、木の盆が落ちていた。串焼き屋で使っていた盆と同じ形。', 'kind': 'look'},
  ],
  'questions': [
    {'id': 'what', 'prompt': 'エルゼはどうなった？', 'options': [
      {'id': 'hide', 'label': '星獣から逃げて、どこかに隠れている', 'wrong': 'mystery.norn-elze.wrong-hide'},
      {'id': 'taken', 'label': '荷を奪った男に、人質として連れていかれた', 'ok': True},
      {'id': 'knight', 'label': '騎士に助けられて、詰所にいる', 'wrong': 'mystery.norn-elze.wrong-knight'}]},
    {'id': 'where', 'prompt': '男は、どこへ向かった？', 'options': [
      {'id': 'plaza', 'label': '人の多い広場の方', 'wrong': 'mystery.norn-elze.wrong-where'},
      {'id': 'west', 'label': '西門から、森の道へ', 'ok': True},
      {'id': 'inn', 'label': '近くの宿に隠れた', 'wrong': 'mystery.norn-elze.wrong-where'}]},
  ],
  'requiredClues': ['merchant', 'witness', 'gate', 'tray'],
  'missing': [{'lack': ['tray'], 'have': ['merchant', 'witness', 'gate'], 'say': 'mystery.norn-elze.missing-tray'},
              {'lack': ['merchant'], 'have': ['witness', 'gate', 'tray'], 'say': 'mystery.norn-elze.missing-merchant'}],
  'generic': 'mystery.norn-elze.generic',
  'ending': 'mystery.norn-elze.ending',
  'hints': ['エルゼが最後に持っていた物は？', '荷を取られた人と、路地で見ていた人。二つの話はつながる？', '盆・荷を奪った男・騎士。三つをつなげると、何が起きた？'],
  'keywords': ['盆', '荷を取られた', '腕をつかんで', '西門'],
}]
open(mp, 'w', encoding='utf-8', newline='\n').write(json.dumps(M, ensure_ascii=False, indent=2) + '\n')

# 地図の出来事：手掛かりの旗（mys.norn-elze.clue.*）と、解けたら託す場面
ip = os.path.join(ROOT, 'data', 'maps', 'norn-inn-street.json'); I = json.load(open(ip, encoding='utf-8'))
byid = {n['id']: n for n in (I.get('npcs') or []) + (I.get('events') or [])}
for pg in byid['story-otto']['pages']:
    if pg.get('dialogue') == 'story.norn.6a': pg['set']['flags'].update({'mys.norn-elze.open': True, 'mys.norn-elze.clue.p1': True})
    if pg.get('dialogue') == 'story.norn.6c-7': pg['when'] = {'flags': {'mys.norn-elze.solved': True}}
for pg in byid['life-st-woman']['pages']:
    if pg.get('dialogue') == 'story.norn.6b': pg['set']['flags'].update({'mys.norn-elze.clue.witness': True, 'mys.norn-elze.clue.gate': True})
for pg in byid['story-cloth']['pages']:
    if pg.get('dialogue') == 'story.norn.6c-cloth': pg['set']['flags']['mys.norn-elze.clue.tray'] = True
mer = byid['life-st-merchant']
mer['pages'] = [p for p in mer['pages'] if p.get('dialogue') != 'story.norn.6m']
mer['pages'].insert(0, {'when': {'flags': {'story.norn.asked': True, 'story.norn.merchant': False}}, 'dialogue': 'story.norn.6m', 'set': {'flags': {'story.norn.merchant': True, 'mys.norn-elze.clue.merchant': True}}, 'mark': True})
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('mystery norn-elze ok')
