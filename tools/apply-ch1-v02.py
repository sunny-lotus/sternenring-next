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
  E('二本の包みを、そっちのお客さんにお願い'),
  N('はい、お待たせ'),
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
