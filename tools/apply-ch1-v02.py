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

# 4 探索（2026-12-01 キュー196）：西門 → 村への道（エルデ森林・東）→ 南へ外れた痕跡とチュートリアル戦（分かれ道の南の出口）→ 奥の森 → 追いつく。
# 踏むと始まる出来事（trigger: 'step'。src/core/field.js）で、歩いているうちに会話が始まる。戦いは今ある「通常戦」（normal）を置くだけ（仕組み・数値は変えない）。
# 置き場所・痕跡を「分かれ道の南の出口」にしたこと・戦いの種類は Claude の仮（provisional）。教える操作・説明文は v02 で未決なので入れない。
D = json.load(open(dp, encoding='utf-8'))
L_ = D['lines']
def put4(k, title, lines): L_[k] = {'scene': k, 'title': title, 'status': 'provisional', 'source': SRC + '（4 探索。置き場所は Claude の仮）', 'lines': lines}
NS4 = lambda t: {'who': 'ナハト', 'actor': 'nacht', 'face': 'serious', 'text': t}
VS4 = lambda t: {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': t}
put4('story.norn.go-west', '西門へ', ['（エルゼは西門の方へ。西の通りから、門を出よう。）'])
put4('story.erde.1', '村へ続く道', [
  '木漏れ日の明るい、踏み固められた道。騎士たちが追った先をたどる。',
  V('この道は、隣の村まで続いてる'),
  N('騎士たちも、そっちへ追ったんだな'),
  '道には、いくつもの足跡が先へ続いている。',
])
put4('story.erde.2', '南へ道を外れた痕跡', [
  '茂みの枝が、不自然に折れている。その下では、落ち葉が踏み荒らされていた。',
  NS4('ヴォルト。こっち'),
  'ヴォルトが足元を調べる。',
  VS4('道から入ってる。二人分か……？'),
  NS4('荷を持って、こんなところを通ったのか'),
  VS4('道を追われてるなら、隠れたくもなるだろ'),
  '騎士の跡は村への道へ。男とエルゼの跡は、南の森へ。',
  '茂みが揺れた。行く手に、敵が現れる。',
  VS4('来るぞ、ナハト'),
  NS4('ここで足止めは困るな'),
])
put4('story.erde.2b', '行く手の敵', [
  '茂みの先に、まだ敵がいる。',
  VS4('来るぞ、ナハト'),
])
put4('story.erde.4', '奥の森', [
  '木々が重なり、太い根や苔むした岩が道を狭める。途切れ途切れの跡が、奥へ続いている。',
  N('ずいぶん歩きにくい方へ来たな'),
  V('追う方も同じだと思ってるんだろ'),
  N('そこは当たってる'),
])
put4('story.erde.5', '追いつく', [
  '人の声が聞こえる。二人は木々の間から先を見る。',
  {'who': '男', 'text': '静かにしてろ。追手が行けば、放してやる'},
  {'who': 'エルゼ', 'text': '……本当に？'},
  '男は答えず、道の方をうかがう。傍らには奪った荷。エルゼはまだ、その手の届く場所にいる。',
  '二人が木陰へ身を寄せる。',
  VS4('追いついたな'),
  NS4('ああ。エルゼから離したい'),
])
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')

# 銀鹿亭前：託したあとは物語の一連を終えて、町を出られるように（until を chase に）。託したあとオットーに話すと「西門へ」の案内（章の終わりの旗 story.norn.ended は 6 結末で立てる）
I = json.load(open(ip, encoding='utf-8'))
I['storyLock']['until'] = {'flags': {'story.norn.chase': True}}
for e in I.get('events') or []:
    if e['id'] == 'story-end':
        e['pages'] = [{'dialogue': 'story.norn.alley'}]  # 一連が終わると路地の北は出口として通れるので、案内はオットーに
for n in I.get('npcs') or []:
    if n['id'] == 'story-otto':
        for pg in n['pages']:
            if pg.get('when') == {'flags': {'story.norn.chase': True}}: pg['dialogue'] = 'story.norn.go-west'
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')

def put_event(mapname, ev):
    mp4 = os.path.join(ROOT, 'data', 'maps', mapname + '.json'); M4 = json.load(open(mp4, encoding='utf-8'))
    M4['events'] = [e for e in (M4.get('events') or []) if e.get('id') != ev['id']] + [ev]
    open(mp4, 'w', encoding='utf-8', newline='\n').write(json.dumps(M4, ensure_ascii=False, indent=2) + '\n')
NOTE = '第1章 v02「4 探索」（Claude の仮の置き場所。tools/apply-ch1-v02.py）'
# ① 村へ続く道：西門から入ってすぐの道（3マスの幅）
put_event('erde-forest-east', {'id': 'story-erde-road', 'x': 45, 'y': 10, 'ry': 1, 'trigger': 'step', 'note': NOTE, 'pages': [
  {'when': {'flags': {'story.norn.chase': True, 'story.erde.road': False}}, 'dialogue': 'story.erde.1', 'set': {'flags': {'story.erde.road': True}}, 'mark': True},
  {}]})
# ② 痕跡と ③ チュートリアル戦：分かれ道の南の出口の手前（奥の森へ入るには必ず通る）。勝つまで先へ進めない
put_event('erde-forest-fork', {'id': 'story-erde-trace', 'x': 16, 'y': 24, 'rx': 1, 'trigger': 'step', 'note': NOTE, 'pages': [
  {'when': {'flags': {'story.erde.road': True, 'story.erde.trace': False}}, 'dialogue': 'story.erde.2', 'set': {'flags': {'story.erde.trace': True}}, 'fight': {'id': 'erde-tutorial', 'battle': 'normal', 'win': {'story.erde.fought': True}}, 'mark': True},
  {'when': {'flags': {'story.erde.trace': True, 'story.erde.fought': False}}, 'dialogue': 'story.erde.2b', 'fight': {'id': 'erde-tutorial', 'battle': 'normal', 'win': {'story.erde.fought': True}}, 'mark': True},
  {}]})
# ④ 奥の森：入ってすぐ。⑤ 追いつく：南の奥
put_event('erde-deep', {'id': 'story-erde-deep', 'x': 16, 'y': 3, 'rx': 1, 'trigger': 'step', 'note': NOTE, 'pages': [
  {'when': {'flags': {'story.erde.fought': True, 'story.erde.deep': False}}, 'dialogue': 'story.erde.4', 'set': {'flags': {'story.erde.deep': True}}, 'mark': True},
  {}]})
print('explore ok')

# 5 決戦（2026-12-01 キュー197）：⑤ 追いつく のあと、そのまま決戦の会話 → ボス戦（今ある「加入期ボス」boss を仮に置く。仕組み・数値は変えない）→ 勝ったら戦闘後の場面（騎士への引き渡し）。
# ボス戦の操作・敵の仕様・エルゼをかばう演出は v02 で未決（GPT との戦いの相談が続いている）。負け・逃げなら、もう一度その場所を踏むと戦い直せる。
D = json.load(open(dp, encoding='utf-8'))
L_ = D['lines']
def put5(k, title, lines): L_[k] = {'scene': k, 'title': title, 'status': 'provisional', 'source': SRC + '（5 決戦。戦いの種類は Claude の仮）', 'lines': lines}
NS5 = lambda t: {'who': 'ナハト', 'actor': 'nacht', 'face': 'serious', 'text': t}
VS5 = lambda t: {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': t}
MAN = lambda t: {'who': '男', 'text': t}
ELZE = lambda t: {'who': 'エルゼ', 'text': t}
KN = lambda t: {'who': '騎士', 'text': t}
put5('story.erde.6', '決戦', [
  VS5('ナハトが目を引いてくれ。俺がエルゼを'),
  NS5('頼む'),
  'ヴォルトが木々の陰を回る。ナハトは、男から見える場所へ出る。',
  N('探したよ'),
  '男が振り向き、エルゼの腕をつかむ。',
  MAN('止まれ！'),
  'ナハトは足を止める。',
  N('その子を迎えに来た'),
  MAN('騎士の仲間か？'),
  N('串焼き屋の客'),
  MAN('ふざけるな！'),
  N('さっきまで、一緒に食べてたんだよ'),
  'エルゼがナハトを見る。声を出しかけ、口を閉じる。',
  MAN('近づけば、こいつがどうなるか――'),
  NS5('分かった。ここにいる'),
  'ナハトは、刀へ伸ばしかけていた手を離す。',
  N('でも、その荷物まで抱えて逃げるのは無理だろ'),
  '男の視線が足元の荷へ落ちる。その隙に、ヴォルトがエルゼへ手を伸ばす。',
  VS5('エルゼ、こっち！'),
  'エルゼが身を引く。男がつかみ直そうとした瞬間、ナハトが踏み込み、短刀を持つ腕を弾いて二人の間へ入る。ヴォルトはエルゼと後ろへ下がった。',
  MAN('この……！'),
  '男が武器を構え直す。ナハトは刀を抜く。',
  NS5('ヴォルト、頼んだ'),
  VS5('分かってる！'),
])
put5('story.erde.6b', '決戦（もう一度）', [
  '男は、まだ武器を構えている。',
  NS5('ヴォルト、頼んだ'),
  VS5('分かってる！'),
])
put5('story.erde.7', '戦闘後', [
  '男の武器が地面へ落ちる。拾おうとした手の先へ、ナハトが刃を向ける。',
  NS5('もうやめよう'),
  '男は手を引っ込める。ナハトが男を見張る間に、ヴォルトがエルゼへ向き直る。',
  V('怪我は？'),
  ELZE('……大丈夫。腕が、少し痛いだけ'),
  'ヴォルトが手を差し出す。エルゼは手を借りて立つが、膝が揺れる。',
  V('急がなくていい'),
  'エルゼはうなずき、息を吐く。',
  ELZE('オットーさんは？'),
  N('店で待ってる'),
  ELZE('怒ってるかな'),
  N('まずは顔を見せよう。話は、それから'),
  '遠くで人を呼ぶ声がする。道を引き返してきた騎士たちの声。',
  V('こっちだ！'),
  '騎士二人が現れ、男と取り戻された荷を見て足を止める。',
  KN('無事だったか'),
  'エルゼが小さくうなずく。一人が男を引き受け、もう一人が周囲を確かめる。',
  KN('助かった。ここからは我々が'),
  'ナハトがエルゼたちの方へ戻る。',
  Ns('帰ろうか'),
])
# ⑤ 追いつく の言葉のあと、続けて決戦の言葉（二つの会話を一つにつなぐ：追いつく→決戦が途切れない）
L_['story.erde.5']['lines'] = [x for x in L_['story.erde.5']['lines']] + [x for x in L_['story.erde.6']['lines']]
L_['story.erde.5']['title'] = '追いつく・決戦'
del L_['story.erde.6']
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')

print('showdown ok')
# 森の奥の戦いの背景：地図の名前（erde-deep）に forest が入っていないので、町の背景になっていた。森の背景を指定（2026-12-01 キュー197 の確認で）
for mapname in ('erde-deep',):
    mp6 = os.path.join(ROOT, 'data', 'maps', mapname + '.json'); M6 = json.load(open(mp6, encoding='utf-8'))
    M6['battlePlace'] = 'forest'
    open(mp6, 'w', encoding='utf-8', newline='\n').write(json.dumps(M6, ensure_ascii=False, indent=2) + '\n')

# 6 結末（2026-12-01 キュー198）：戦闘後の場面を読み終えたら銀鹿亭前（オットーの前）へ戻る → オットーに話すと結末（再会・もう一度の食事・「また、いつでも手伝ってくれていいぞ！」・章の最後のヴォルトとの会話・第1章・終）→ story.norn.ended。
# 章のあとは、オットーに話すと串焼き屋の手伝いをもう一度できる（はじめに「手伝う／また今度」。参加は任意・報酬なし：v02 で報酬は未決）。
D = json.load(open(dp, encoding='utf-8'))
L_ = D['lines']
def put6(k, title, lines): L_[k] = {'scene': k, 'title': title, 'status': 'provisional', 'source': SRC + '（6 結末）', 'lines': lines}
NS6 = lambda t: {'who': 'ナハト', 'actor': 'nacht', 'face': 'serious', 'text': t}
put6('story.norn.back', 'ノルンへ戻る', [
  'ノルンへ戻る。倒れた露店を起こす人、散らばった品を拾う人。通りには騒ぎの跡が残る。',
  '串焼き屋の前で、オットーが立っている。',
])
put6('story.norn.8', '結末', [
  E('オットーさん'),
  'オットーが振り向く。近づいてきたエルゼの顔を確かめる。',
  O('……怪我は？'),
  E('大丈夫'),
  'オットーの手が彼女の腕へ伸びる。エルゼがわずかに顔をしかめると、すぐに力を緩めた。',
  O('座ってな。今日はもう、片づけなくていい'),
  E('でも、お店が'),
  O('明日もある'),
  'エルゼは腰掛けへ座る。膝の上に置いた手が震えている。オットーは二人へ向き直る。',
  O('……ありがとな。連れて帰ってくれて'),
  N('エルゼが、また片づけに行く前に止めてよ'),
  O('もう行かせねえよ'),
  Vs('今日は十分働いたな'),
  Ns('予定より、ずっとね'),
  'オットーが息を吐く。その顔が少し緩む。',
  '火を落としかけていた焼き台へ、オットーが串を並べ直す。',
  N('まだ焼くの？'),
  O('腹、減っただろ'),
  N('まあ'),
  Vs('そこは遠慮しねえんだな'),
  O('しなくていい。座れ'),
  '二人もエルゼの隣へ腰を下ろす。',
  E('……帰ってきたら、匂いがした'),
  O('何の？'),
  E('串焼き'),
  O('そりゃ、ここは串焼き屋だからな'),
  'エルゼが笑う。肩の力が少し抜けていた。',
  '食事を終え、二人が立ち上がる。',
  O('また、いつでも手伝ってくれていいぞ！'),
  Ns('報酬と串焼き付き？'),
  O('働いた分は、ちゃんと出す'),
  Vs('よかったな、次の仕事も決まったぞ'),
  N('まだ宿も決まってないのに'),
  'エルゼが笑う。',
  E('また一緒にやろうね'),
  O('宿なら銀鹿亭がある。すぐそこだ'),
  Ns('じゃあ、今日は近くて助かる'),
  '宿へ向かう途中、ヴォルトが声を落とす。',
  {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': 'そういえば、星獣の時。何か見たのか？'},
  'ナハトの足が少し緩む。',
  NS6('俺を見て、止まった気がした'),
  {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': '……星獣が？'},
  NS6('気のせいかもしれない'),
  'ナハト自身にも、説明はつかなかった。',
  '振り返ると、店先でオットーがエルゼへ何か話している。エルゼがうなずき、使い終えた盆を彼へ渡した。',
  'ナハトは向き直り、ヴォルトと宿へ歩いていく。',
  {'text': '――第1章・終――', 'mini': 'chapter-end', 'chapter': '第1章'},  # 章の終わりの札（src/ui/chapter-end.js。章の題は v02 で決まっていないので付けない）
])
put6('story.norn.help-again', '串焼き屋の手伝い（もう一度）', [
  O('おう、来たか'),
  {'text': '（串焼き屋の手伝い）', 'mini': 'kushiyaki-again'},
  O('いつでも来いよ'),
])
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')

# 決戦の戦いに「勝ったら戦闘後 → 読み終えたら銀鹿亭前のオットーの前へ」を足す
BOSS6 = {'id': 'erde-boss', 'battle': 'ch1man', 'win': {'story.erde.won': True}, 'after': 'story.erde.7', 'goto': {'map': 'norn-inn-street', 'x': 10, 'y': 11, 'dir': 'left', 'dialogue': 'story.norn.back'}}
put_event('erde-deep', {'id': 'story-erde-catch', 'x': 12, 'y': 12, 'rx': 6, 'ry': 1, 'trigger': 'step', 'note': NOTE + '。決戦は今ある「加入期ボス」（boss）を仮に', 'pages': [
  {'when': {'flags': {'story.erde.deep': True, 'story.erde.caught': False}}, 'dialogue': 'story.erde.5', 'set': {'flags': {'story.erde.caught': True}}, 'fight': BOSS6, 'mark': True},
  {'when': {'flags': {'story.erde.caught': True, 'story.erde.won': False}}, 'dialogue': 'story.erde.6b', 'fight': BOSS6, 'mark': True},
  {}]})

# オットー：章のあとは手伝いの再プレイ、勝って戻ったら結末
I = json.load(open(ip, encoding='utf-8'))
for n in I['npcs']:
    if n['id'] == 'story-otto':
        n['pages'] = [p for p in n['pages'] if p.get('dialogue') not in ('story.norn.8', 'story.norn.help-again')]
        n['pages'][0:0] = [
            {'when': {'flags': {'story.norn.ended': True}}, 'dialogue': 'story.norn.help-again'},
            {'when': {'flags': {'story.erde.won': True}}, 'dialogue': 'story.norn.8', 'set': {'flags': {'story.norn.ended': True}}, 'mark': True},
        ]
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')

# 手記のメイン：最後の段（章の終わり）
qp = os.path.join(ROOT, 'data', 'quests.json'); Q = json.load(open(qp, encoding='utf-8'))
Q['main']['steps'] = [s for s in Q['main']['steps'] if s['flag'] != 'story.norn.ended'] + [{'flag': 'story.norn.ended', 'goal': 'エルゼを連れて、オットーの店へ帰る', 'done': 'エルゼを連れて帰り、もう一度みんなで串焼きを食べた。', 'status': 'provisional'}]
open(qp, 'w', encoding='utf-8', newline='\n').write(json.dumps(Q, ensure_ascii=False, indent=2) + '\n')
print('ending ok')
# 店の手伝い（エルゼの役）：騒ぎのあとは見えなくなり、森から連れて帰ったら（story.erde.won）店先へ戻る（結末でエルゼが話すのに、いないのは変。2026-12-01 キュー198 の確認で）
I = json.load(open(ip, encoding='utf-8'))
for n in I['npcs']:
    if n['id'] == 'story-helper': n['hideWhen'] = {'flags': {'story.norn.alarm': True, 'story.erde.won': False}}
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
# 西門の手前のしるし（2026-12-01 キュー205 の通しで）：託したあと、町の地図・ミニマップで行き先（西の通り）に金の点が出るように。門の手前を踏むと短い言葉（Claude の仮）
D = json.load(open(dp, encoding='utf-8'))
D['lines']['story.norn.gate'] = {'scene': 'story.norn.gate', 'title': '西門', 'status': 'provisional', 'source': SRC + '（4 探索の入口。Claude の仮の一文）', 'lines': [
  '西門。騎士たちが追っていった道が、森へ続いている。',
  {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': '行こう。まだ遠くへは行ってないはずだ'},
]}
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
put_event('norn-west-street', {'id': 'story-west-gate', 'x': 2, 'y': 7, 'ry': 1, 'trigger': 'step', 'note': NOTE, 'pages': [
  {'when': {'flags': {'story.norn.chase': True, 'story.norn.gate': False, 'story.erde.road': False}}, 'dialogue': 'story.norn.gate', 'set': {'flags': {'story.norn.gate': True}}, 'mark': True},
  {}]})
# オットーの 6a：一度聞いたら（story.norn.asked）もう出さない。前は「目撃（story.norn.witness）を聞くまで」で、6a のあともオットーに羽根ペンが残り、話すと同じ話をくり返した（2026-12-01 キュー209 の通しで）
I = json.load(open(ip, encoding='utf-8'))
for n in I['npcs']:
    if n['id'] == 'story-otto':
        for pg in n['pages']:
            if pg.get('dialogue') == 'story.norn.6a': pg['when'] = {'flags': {'story.norn.saved': True, 'story.norn.asked': False}}
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
# 手記のメインの文を v02 に合わせる（旗と順番は変えない。2026-12-01 キュー211 の通しで「包み布についてオットーに聞く」が出ていた。v02 では盆と推理の手帳）。文は Claude の仮
Q = json.load(open(qp, encoding='utf-8'))
TXT = {
  'story.norn.asked': ('オットーの話を聞く', # 2026-12-01 シナリオ室 STORY-CH1-NOVEL-QUEST（選んで進む形と歩く形のどちらにも合う文。前は「オットーの店へ戻る」）
   'エルゼが、盆を置きに行ったきり戻っていないと聞いた。'),
  'story.norn.chase': ('推理の手帳で考えて、オットーに知らせる', 'エルゼは人質に。オットーに追跡を託された。'),
}
for s in Q['main']['steps']:
    if s['flag'] in TXT: s['goal'], s['done'] = TXT[s['flag']]; s['status'] = 'provisional'
open(qp, 'w', encoding='utf-8', newline='\n').write(json.dumps(Q, ensure_ascii=False, indent=2) + '\n')
print('journal ok')
# ⑤ 追いつく・決戦の場所（2026-12-01 自動の回）：前は森の奥の南（17,27）で、後ろに魔女の家（フレアの家に見える）が映っていた。v02「フレアの家への訪問はこの救出に入れない」に合わせ、家が映らない北の木立（13,9 の横帯）へ移した（上の3か所の put_event の座標）
# シナリオ室の確認（scenario/第1章_推理と追跡決意_統合確認_20261201.json）への対応（2026-12-01 自動の回）：
#  CH1-REASON-01 先出し：手掛かりが全部そろうまで「答える」を押せない（answerWhenReady）。まだ聞いていない話が、まちがいの言葉で先に出ない
#  CH1-REASON-04 まちがいを打ち消す理由：詰所・知らせなど作者稿にない前提を使わず、聞いた話（ヘルガ・盆）だけで考え直す言葉に（Claude の仮）
#  イベントの note に残っていた前の版の「包み布」の説明を盆に
#  CH1-REASON-02（情報の配分）・03（盆の同定と西門の確定の時機）は、問いの作りの相談が要るので作業キューに残す
M = json.load(open(mp, encoding='utf-8'))
for c in M['cases']:
    if c['id'] == 'norn-elze': c['answerWhenReady'] = True
open(mp, 'w', encoding='utf-8', newline='\n').write(json.dumps(M, ensure_ascii=False, indent=2) + '\n')
D = json.load(open(dp, encoding='utf-8'))
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
I = json.load(open(ip, encoding='utf-8'))
for e in I.get('events') or []:
    if e['id'] == 'story-cloth': e['note'] = '路地の盆（第1章 v02。前の版の包み布の所を、エルゼが持っていった盆に置きかえた。id は前のまま story-cloth）。調べると推理の手帳の手掛かり tray'
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('review ok')

# 推理の根拠の組直し（2026-12-01 自動の回。scenario/第1章_推理_根拠の組直し_v01.md：シナリオ室 CH1-REASON-02・03 への差分案、担当内部採用 provisional）：
#  ルッツ＝荷の特徴（白い布）と西門の方への逃走（merchant＋gate）／ヘルガ＝荷を持つ男が盆の人を盾にした（witness だけ）／路地の盆＝拾うだけ（story.norn.cloth）→オットーが「うちの盆だ」と確かめて tray。
#  問いは一つ（既存の where・正答 west を使う）。結論は「まず西門の方を確かめる」まで（森や南の分かれ道はまだ言わない）。answerWhenReady はそのまま。
D = json.load(open(dp, encoding='utf-8'))
L_ = D['lines']
SRCR = 'production/claude/scenario/第1章_推理_根拠の組直し_v01.md（シナリオ室 CH1-REASON-02・03）'
def putr(k, title, lines): L_[k] = {'scene': k, 'title': title, 'status': 'provisional', 'source': SRCR, 'lines': lines}
LU = lambda t: {'who': 'ルッツ', 'text': t}
HE = lambda t: {'who': 'ヘルガ', 'text': t}
putr('story.norn.6m', '荷を取られた人', [
  '荷車のそばで、男の人がしゃがみこんでいる。',
  LU('騒ぎの中で、荷袋を取られたんだ。高い品が入ってた'),
  NS2('どんな荷？'),
  LU('片方の持ち手に、白い布を巻いてある。叫んだが、男は西門の方へ走っていった'),
])
putr('story.norn.6b', '路地で見ていた人', [
  HE('荷袋を肩に掛けた男が、騎士二人に行く手をふさがれたの'),
  HE('近くにいた、盆を持った人をつかんで。「近づくな」って、その人を前に立たせたのよ'),
  VS2('男は、どんな荷を？'),
  HE('持ち手の片方に白い布。荷袋は肩に掛けたまま、その人を連れていった'),
])
putr('story.norn.6c-cloth', '路地の盆', [
  {'text': '路地に木の盆が落ちている。ナハトが拾い上げる。', 'act': [{'emote': 'idea', 'who': 'nacht', 'ms': 2000}]},
  VS2('オットーに確かめよう'),
])
putr('story.norn.6c-tray', '盆を確かめる', [
  'ナハトが拾った盆を見せる。',
  O('……うちの盆だ。エルゼが持っていったやつだ'),
  VS2('店の裏の路地に落ちてた'),
])
c7 = L_['story.norn.6c-7']['lines']
L_['story.norn.6c-7']['lines'] = c7[c7.index(next(x for x in c7 if isinstance(x, dict) and x.get('text') == '俺も行く')):]  # 盆の同定は解く前（6c-tray）へ移した。「俺も行く」から
putr('mystery.norn-elze.wrong-plaza', '推理：別の出来事？', [NS2('ヘルガさんが見た荷と、ルッツの荷。特徴を比べてみよう')])
putr('mystery.norn-elze.wrong-inn', '推理：騎士が保護した？', [VS2('騎士に会ったあと、男は盆の人をどうした？')])
putr('mystery.norn-elze.generic', '推理：足りない', [N('まだ確かめることがある')])
putr('mystery.norn-elze.ending', '推理：分かったこと', [NS2('あの盆を持っていたのはエルゼ。荷の特徴も、盗まれた物と合う'), VS2('男はエルゼを盾に逃げたんだな。まず西門の方を確かめよう'), N('オットーに伝えよう')])
for k in ('mystery.norn-elze.wrong-hide', 'mystery.norn-elze.wrong-knight', 'mystery.norn-elze.wrong-where', 'mystery.norn-elze.missing-tray', 'mystery.norn-elze.missing-merchant'): L_.pop(k, None)
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')

M = json.load(open(mp, encoding='utf-8'))
for c in M['cases']:
    if c['id'] != 'norn-elze': continue
    c['source'] = SRCR
    c['question'] = '話と盆を合わせると、エルゼはどうなった？'
    c['clues'] = [
      {'id': 'p1', 'name': '前提', 'text': 'エルゼは盆を持って店の裏へ片づけに行ったきり、戻ってこない。', 'kind': 'premise'},
      {'id': 'merchant', 'name': 'ルッツの話', 'text': '「騒ぎの中で、荷袋を取られたんだ。高い品が入ってた」\n「片方の持ち手に、白い布を巻いてある」', 'kind': 'talk'},
      {'id': 'gate', 'name': 'ルッツの話（行き先）', 'text': '「叫んだが、男は西門の方へ走っていった」', 'kind': 'talk'},
      {'id': 'witness', 'name': 'ヘルガの話', 'text': '「荷袋を肩に掛けた男が、騎士二人に行く手をふさがれたの」\n「近くにいた、盆を持った人をつかんで。『近づくな』って、その人を前に立たせたのよ」\n「持ち手の片方に白い布。荷袋は肩に掛けたまま、その人を連れていった」', 'kind': 'talk'},
      {'id': 'tray', 'name': '路地の盆', 'text': '路地に落ちていた木の盆。オットーが「うちの盆だ。エルゼが持っていったやつだ」と確かめた。', 'kind': 'look'},
    ]
    c['questions'] = [{'id': 'where', 'prompt': '話と盆を合わせると、エルゼはどうなった？', 'options': [
      {'id': 'plaza', 'label': '荷の盗難とは別の出来事で、エルゼは近くに隠れている', 'wrong': 'mystery.norn-elze.wrong-plaza'},
      {'id': 'west', 'label': '荷を奪った男に人質にされ、西門の方へ連れていかれた', 'ok': True},
      {'id': 'inn', 'label': '騎士がエルゼを保護して、西門の方へ連れていった', 'wrong': 'mystery.norn-elze.wrong-inn'}]}]
    c['missing'] = []
    c['hints'] = ['話を聞き、見つけた物の持ち主も確かめよう。']
    c['keywords'] = ['盆', '白い布', '西門の方', '前に立たせた']
open(mp, 'w', encoding='utf-8', newline='\n').write(json.dumps(M, ensure_ascii=False, indent=2) + '\n')

I = json.load(open(ip, encoding='utf-8'))
byid = {n['id']: n for n in (I.get('npcs') or []) + (I.get('events') or [])}
for pg in byid['life-st-merchant']['pages']:
    if pg.get('dialogue') == 'story.norn.6m': pg['set']['flags'] = {'story.norn.merchant': True, 'mys.norn-elze.clue.merchant': True, 'mys.norn-elze.clue.gate': True}
for pg in byid['life-st-woman']['pages']:
    if pg.get('dialogue') == 'story.norn.6b': pg['set']['flags'] = {'story.norn.witness': True, 'mys.norn-elze.clue.witness': True}
cl = byid['story-cloth']
cl['sparkle']['when'] = {'flags': {'story.norn.asked': True}}
for pg in cl['pages']:
    if pg.get('dialogue') == 'story.norn.6c-cloth': pg['when'] = {'flags': {'story.norn.asked': True}}; pg['set'] = {'flags': {'story.norn.cloth': True}}
ot = byid['story-otto']
ot['pages'] = [p for p in ot['pages'] if p.get('dialogue') != 'story.norn.6c-tray']
k6a = next(i for i, p in enumerate(ot['pages']) if p.get('dialogue') == 'story.norn.6a')
ot['pages'].insert(k6a, {'when': {'flags': {'story.norn.asked': True, 'story.norn.cloth': True, 'mys.norn-elze.clue.tray': False, 'mys.norn-elze.solved': False, 'story.norn.chase': False}}, 'dialogue': 'story.norn.6c-tray', 'set': {'flags': {'mys.norn-elze.clue.tray': True}}, 'mark': True})
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')

print('rework ok')
# 決戦の相手は ch1man（美術室の男の絵 sr-ch1man。数値は加入期ボスと同じ。2026-12-01 ART-CH1-MAN-BATTLE-20261201 の組みこみ）
# シナリオ室 STORY-CH1-STRUCTURE-NOTE revision7（2026-12-01）：
#  正答の文を「荷を奪った男に人質にされた。まず西門の方を確かめる」に（ルッツの方向は人質の前の逃走かもしれないので、人質のあとの進路を見たとは言わない）
#  今の版の話を聞いた・確かめた印（mys.norn-elze.r2.*）を付ける。前の版の途中の記録の移しかえ（src/core/mystery.js migrateNornElze）が、この印で見分ける
M = json.load(open(mp, encoding='utf-8'))
for c in M['cases']:
    if c['id'] == 'norn-elze':
        for o in c['questions'][0]['options']:
            if o['id'] == 'west': o['label'] = '荷を奪った男に人質にされた。まず西門の方を確かめる'
open(mp, 'w', encoding='utf-8', newline='\n').write(json.dumps(M, ensure_ascii=False, indent=2) + '\n')
I = json.load(open(ip, encoding='utf-8'))
byid = {n['id']: n for n in (I.get('npcs') or []) + (I.get('events') or [])}
for nid, dlg, mark in (('life-st-merchant', 'story.norn.6m', 'merchant'), ('life-st-woman', 'story.norn.6b', 'witness'), ('story-otto', 'story.norn.6c-tray', 'tray')):
    for pg in byid[nid]['pages']:
        if pg.get('dialogue') == dlg: pg['set']['flags']['mys.norn-elze.r2.' + mark] = True
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('rev7 ok')
# 手記のメイン：聞きこみ（ルッツ・ヘルガ・盆の確かめ）は、どの順でもよいので一つの段にまとめる（all。そろった数を「（2／3）」で見せる）。前は「町の人に聞く→路地を調べる」の順の段で、先に盆を拾うと手記が合わなかった（2026-12-01 自動の回）。
# 旗 flag は盆の確かめ（mys.norn-elze.clue.tray）を代表に（地図のページで立つ旗）。章を終えたら「第1章は、ここまで」
Q = json.load(open(qp, encoding='utf-8'))
st = [s for s in Q['main']['steps'] if s['flag'] not in ('story.norn.witness', 'story.norn.cloth', 'mys.norn-elze.clue.tray')]
k = next(i for i, s in enumerate(st) if s['flag'] == 'story.norn.asked') + 1
st.insert(k, {'flag': 'mys.norn-elze.clue.tray', 'all': ['story.norn.merchant', 'story.norn.witness', 'mys.norn-elze.clue.tray'], 'goal': '話を聞き、盆の持ち主を確かめる', 'done': 'ルッツとヘルガの話を聞き、盆はエルゼの物と分かった。', 'status': 'provisional'})
for s in st:
    if s['flag'] == 'story.norn.chase': s['goal'] = '推理の手帳で考えて、オットーに知らせる'
Q['main']['steps'] = st
Q['main']['end'] = '第1章は、ここまで'
open(qp, 'w', encoding='utf-8', newline='\n').write(json.dumps(Q, ensure_ascii=False, indent=2) + '\n')
print('journal2 ok')
# 西門の手前の言葉（Claude の仮）を、推理の組直しのあとの話に合わせる（2026-12-01 自動の回）：組直しでヘルガは「騎士も西門へ追った」と言わなくなったので、「騎士たちが追っていった道」とは言わない。ルッツの「男は西門の方へ走っていった」だけを使う
D = json.load(open(dp, encoding='utf-8'))
D['lines']['story.norn.gate']['lines'] = ['西門。この先は、森へ続く道だ。', {'who': 'ヴォルト', 'actor': 'volt', 'face': 'serious', 'text': 'ルッツさんの話だと、男はこっちへ走っていった'}]
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
# ⑤ の場所をもう少し南（12,12 を中心に左右6・上下1）へ（2026-12-01 自動の回）：④奥の森（16,3）から数歩で始まり、「途切れ途切れの跡を追う」間がなかった。8歩ほど歩くように。後ろは木立だけ（画面で確かめた）
# 4 探索 ① の差替え（2026-12-01 scenario/第1章_森入口_接続文差替え_v01：シナリオ室、作業キュー229 への返事。担当内部採用 provisional）：
#  騎士が村への道を追ったことは、主人公が聞いた話ではないので言わない。足跡は見えるものだけ
D = json.load(open(dp, encoding='utf-8'))
D['lines']['story.erde.1']['lines'] = ['木漏れ日の明るい、踏み固められた道。', V('この道は、隣の村まで続いてる'), N('見落とさないように行こう'), '道には、いくつもの足跡が残っている。']
D['lines']['story.erde.1']['source'] = 'production/claude/scenario/第1章_森入口_接続文差替え_v01.md'
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('forest-entry ok')
# 使われなくなった前の版の物を消す（2026-12-01 自動の回・サニー「古い決まりは消していく」）：
#  story.norn.end「（ノルン導入の試作は、ここまでです…）」＝どこからも呼ばれない
#  銀鹿亭前の物語の一連の「追跡の段」（chase）＝一連は託したところ（chase）で終わるので、その段にはもう入らない。段と町の人の言葉（mob.chase-*・busy-chase・stay-chase）を消す
#  （元は tools/gen-norn-story.cjs が作る。この道具はそのあとに流すので、ここで消せば足りる）
D = json.load(open(dp, encoding='utf-8'))
dead = [k for k in D['lines'] if k == 'story.norn.end' or k.startswith('story.norn.mob.chase-') or k in ('story.norn.busy-chase', 'story.norn.stay-chase')]
for k in dead: del D['lines'][k]
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
I = json.load(open(ip, encoding='utf-8'))
L = I['storyLock']
L['phases'] = [ph for ph in L['phases'] if ph.get('when') != {'flags': {'story.norn.chase': True}}]
for who, m in (L.get('variants') or {}).items():
    for k in [k for k in m if k.startswith('story.norn.mob.chase-')]: del m[k]
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('cleanup ok', len(dead))
# 1〜3 をビジュアルノベルの形に（2026-12-01 サニー「123まではもっとビジュアルノベルに！」・v02「1〜3は背景と立ち絵を見せるビジュアルノベル形式」）：
#  場面のはじめの行に bg（背景の絵）。立ち絵は地の文のあいだも出したまま。町で人や星獣が動く行（act）も絵のまま（サニー「3までは星獣の動きとかは別にいらない」。src/main.js）。
#  背景は美術室の第1章ノベルの背景4（串焼き屋の店先・店の裏の路地・荷車のそばの通り・星獣が出た通り）。'field'（町を暗くする）は絵の無い場面のため残してある仕組み
#  ノベル用の背景と、オットー・エルゼ・ヘルガ・ルッツの立ち絵は美術室へ依頼（依頼_第1章ノベルの背景と立ち絵_美術室.md）
D = json.load(open(dp, encoding='utf-8'))
# 背景（2026-12-01 美術室 ART-CH1-NOVEL-20261201 の背景4。tools/add-novel-bg.py で assets/backdrops/novel/ へ。前は屋台のミニゲームの背景と、町を暗くした仮）
NB = 'assets/backdrops/novel/'
FEST, ALLEY, CART, BEAST = NB + 'bg_otto_stall.webp', NB + 'bg_back_alley.webp', NB + 'bg_cart_street.webp', NB + 'bg_beast_street.webp'
VN_BG = {'story.norn.1-3': FEST, 'story.norn.4': FEST, 'story.norn.5': BEAST, 'story.norn.6a': FEST, 'story.norn.6b': ALLEY, 'story.norn.6m': CART,
         'story.norn.6c-cloth': ALLEY, 'story.norn.6c-tray': FEST, 'story.norn.6c-7': FEST}
for k, bg in VN_BG.items():
    ls = D['lines'][k]['lines']
    ls[0] = {'text': ls[0], 'bg': bg} if isinstance(ls[0], str) else {**ls[0], 'bg': bg}
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('vn ok', len(VN_BG))
# 1〜3 を一続きのノベルに（2026-12-01 サニー「123まではもっとビジュアルノベルに！」と送ってくれた記事 GameBusiness 2019-07-24：
#  ポートピアのように、行き先を選ぶとその場所の会話へ。途中の道は歩かない）。
#  串焼き(1-3) → 祭りの音が変わる(4) → 刀と一瞬の静止(5) → 戻ってこない人(6a) → 「どこから当たる？」(3-hub) で場所を選ぶ
#  → 荷車のそば(6m)・店の裏の路地(3-alley＝ヘルガの話＋盆) → 手掛かりがそろったら「オットーの店へ戻る」(6c-tray) → 推理の手帳 → 分かったこと → 追跡を託す(6c-7)。
#  そのあとは町（銀鹿亭前）にいて、西門から 4 探索を歩く。旗は地図の物と同じ（途中で閉じても、オットーに話すと続きから）
D = json.load(open(dp, encoding='utf-8'))
LN = D['lines']
def last_set(k, go=None, st=None, then=None):
    ls = LN[k]['lines']; e = ls[-1]; e = {'text': e} if isinstance(e, str) else dict(e)
    for kk in ('go', 'set', 'then'): e.pop(kk, None)
    if go: e['go'] = go
    if st: e['set'] = st
    if then: e['then'] = then
    ls[-1] = e
last_set('story.norn.1-3', 'story.norn.4', {'story.norn.alarm': True})
last_set('story.norn.4', 'story.norn.5', {'story.norn.saved': True})
last_set('story.norn.5', 'story.norn.6a')
# 旗の時（2026-12-01 シナリオ室 STORY-CH1-NOVEL-QUEST-20261201）：asked（と事件の始まり）は 6a でエルゼの不在を聞いたあとに立てる（前は 5 の終わりで、聞く前に手記が進んでいた）
last_set('story.norn.6a', 'story.norn.3-hub', {'story.norn.asked': True, 'mys.norn-elze.open': True, 'mys.norn-elze.clue.p1': True})
HUB_NEED_DONE = {'story.norn.merchant': True, 'story.norn.witness': True, 'story.norn.cloth': True}
LN['story.norn.3-hub'] = {'scene': 'NORN-3-HUB', 'title': 'どこから当たる？', 'status': 'provisional', 'source': SRC + '（3 推理。行き先を選ぶ形は Claude の仮。サニー「123まではもっとビジュアルノベルに！」）', 'lines': [
    {'text': 'どこから当たる？', 'bg': FEST, 'choose': [
        {'label': '荷車のそば（騒ぎで荷が倒れていた）', 'go': 'story.norn.6m', 'need': {'story.norn.merchant': False}},
        {'label': '店の裏の路地（エルゼが盆を置きに行った）', 'go': 'story.norn.3-alley', 'need': {'story.norn.witness': False}},
        {'label': 'オットーの店へ戻る（分かったことを確かめる）', 'go': 'story.norn.6c-tray', 'need': HUB_NEED_DONE}]}]}
last_set('story.norn.6m', 'story.norn.3-hub', {'story.norn.merchant': True, 'mys.norn-elze.clue.merchant': True, 'mys.norn-elze.clue.gate': True, 'mys.norn-elze.r2.merchant': True})
# 路地：ヘルガの話（6b）と、落ちていた盆（6c-cloth）を一つの場所に
b6 = [l for l in LN['story.norn.6b']['lines']]; c6 = [l for l in LN['story.norn.6c-cloth']['lines']]
strip = lambda l: {k: v for k, v in l.items() if k not in ('bg', 'go', 'set', 'then')} if isinstance(l, dict) else l
LN['story.norn.3-alley'] = {'scene': 'NORN-3-ALLEY', 'title': '店の裏の路地', 'status': 'provisional', 'source': SRC + '（3 推理。6b と 6c-cloth を路地の一場面に。つなぎの地の文は Claude の仮）', 'lines':
    [{'text': '店の裏の路地。入り口に、ヘルガが立ちすくんでいる。', 'bg': ALLEY}] + [strip(l) for l in b6] + [strip(l) for l in c6]}
last_set('story.norn.3-alley', 'story.norn.3-hub', {'story.norn.witness': True, 'mys.norn-elze.clue.witness': True, 'mys.norn-elze.r2.witness': True, 'story.norn.cloth': True})
last_set('story.norn.6c-tray', None, {'mys.norn-elze.clue.tray': True, 'mys.norn-elze.r2.tray': True}, 'notebook')
en = LN['mystery.norn-elze.ending']['lines']; en[0] = {**en[0], 'bg': FEST} if isinstance(en[0], dict) else {'text': en[0], 'bg': FEST}
last_set('mystery.norn-elze.ending', 'story.norn.6c-7')
last_set('story.norn.6c-7', None, {'story.norn.chase': True}) # chase は託したあと（前は「分かったこと」の終わりで、託す前に立っていた。シナリオ室の指摘）
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
# 途中で閉じて読み直したとき：オットーに話すと「どこから当たる？」から。盆を拾ったあとは今までどおり盆の確かめ（6c-tray の段が先）
I = json.load(open(ip, encoding='utf-8'))
byid = {n['id']: n for n in (I.get('npcs') or []) + (I.get('events') or [])}
ot = byid['story-otto']
ot['pages'] = [p for p in ot['pages'] if p.get('dialogue') not in ('story.norn.3-hub', 'story.norn.3-book')]
k6a = next(i for i, p in enumerate(ot['pages']) if p.get('dialogue') == 'story.norn.6a')
ot['pages'].insert(k6a, {'when': {'flags': {'story.norn.asked': True, 'mys.norn-elze.solved': False, 'story.norn.chase': False}}, 'dialogue': 'story.norn.3-hub'}) # 解くまでは何度でも（話をぜんぶ聞いて閉じても、また本が開く） # しるしは付けない（町を歩いて調べる人には、手掛かりの所にしるしがある）
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('vn chain ok')
# 星獣の場面（刀と一瞬の静止）に、まん中の絵として星獣（2026-12-01 サニー「星獣の立ち絵は？」→「仮で、ドットではなく」）：
#  ノベル用の星獣の絵はまだ無いので、戦いの絵（battle/img/enemies/sr-beast.png）をなめらかに大きくして仮に出す。ナハトが前へ出る行から、姿を消す行まで
D = json.load(open(dp, encoding='utf-8'))
ls = D['lines']['story.norn.5']['lines']
BEAST_FIG = 'battle/img/enemies/sr-beast.png'
i_in = next(i for i, l in enumerate(ls) if '星獣の前へ出る' in (l['text'] if isinstance(l, dict) else l))
i_out = next(i for i, l in enumerate(ls) if '姿を消した' in (l['text'] if isinstance(l, dict) else l))
ls[i_in] = {**(ls[i_in] if isinstance(ls[i_in], dict) else {'text': ls[i_in]}), 'fig': BEAST_FIG}
ls[i_out] = {**(ls[i_out] if isinstance(ls[i_out], dict) else {'text': ls[i_out]}), 'fig': ''}
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('beast fig ok', i_in, i_out)
# 3 推理を「本の謎」の形に（2026-12-01 サニー「推理ゲームはあの本の中みたいにして欲しい」「これのこと、これでやるんじゃなかったの」＋郵便係の仕分け帳の画面写真）：
#  戻ってこない人(6a) → 「エルゼの行方を考える」→ 本が開く（左の頁＝店先の絵。ルッツ・ヘルガ・落ちた盆に触れて話を聞く。右の頁＝話・答えの札・ふりかえり）
#  → 正しい札を選んで本を閉じると「分かったこと」→ 追跡を託す。前の「どこから当たる？」（行き先を選ぶ）と推理の手帳は使わない。
#  本の中の言葉は、推理の事件 norn-elze（シナリオ室 CH1-REASON-02・03）の文をそのまま使う。絵は仮（tools/make-ch1-book.py）。町を歩いて聞く道（ルッツ・ヘルガ・盆）も残し、聞いたら本にも「済」が付く
bp = os.path.join(ROOT, 'data', 'books.json'); B = json.load(open(bp, encoding='utf-8'))
M = json.load(open(mp, encoding='utf-8')); C = next(c for c in M['cases'] if c['id'] == 'norn-elze'); CL = {c['id']: c['text'] for c in C['clues']}
OPT = {o['id']: o['label'] for o in C['questions'][0]['options']}
book = {'id': 'norn-elze', 'story': True, 'status': 'provisional', 'author': 'Claude（第1章 3 推理を本の謎の形に。文はシナリオ室の推理の事件 norn-elze から）', 'title': 'エルゼはどこへ', 'type': '物語の推理',
  'objWord': '札', 'talkRest': '絵の中の人や盆にさわると、話が聞ける。', 'after': 'mystery.norn-elze.ending',
  'opening': {'who': 'オットー', 'text': CL['p1'].replace('エルゼは', 'エルゼが、').replace('、戻ってこない。', '。まだ戻ってこない。')},
  'witnesses': [
    {'id': 'w1', 'who': 'ルッツ', 'text': CL['merchant'].replace('\n', '') + CL['gate'], 'clue': 'thief'},
    {'id': 'w2', 'who': 'ヘルガ', 'text': CL['witness'].replace('\n', ''), 'clue': 'hostage'},
    {'id': 'w3', 'who': '路地の盆', 'tag': '盆', 'kind': 'thing', 'text': CL['tray'], 'clue': 'tray'}],
  'traits': {'thief': {'field': 'thief', 'value': True, 'label': '荷を奪った男の出来事とつながる'},
             'hostage': {'field': 'taken', 'value': 'man', 'label': '盆を持った人は、男に連れていかれた'},
             'tray': {'field': 'else', 'value': True, 'label': '盆を持っていたのはエルゼ'}},
  'objects': [{'id': 'plaza', 'label': '札1', 'text': OPT['plaza'], 'thief': False, 'taken': 'none', 'else': True},
              {'id': 'west', 'label': '札2', 'text': OPT['west'], 'thief': True, 'taken': 'man', 'else': True},
              {'id': 'inn', 'label': '札3', 'text': OPT['inn'], 'thief': True, 'taken': 'knight', 'else': True}],
  'answer': {'target': 'west', 'requiredClues': ['thief', 'hostage', 'tray']},
  'wrong': 'その札だと、聞いた話のどれかと合わない。ルッツ・ヘルガ・盆を、一つずつ当ててみよう。',
  'needMore': 'まだ聞いていない話がある。ルッツ、ヘルガ、盆をぜんぶ見てから選ぼう。',
  'hints': ['話を聞き、見つけた物の持ち主も確かめよう。', 'ヘルガが見た「盆を持った人」は、だれだろう。', '盆はエルゼの物。エルゼは、荷を奪った男に連れていかれた。'],
  'ending': {'who': 'ナハト', 'text': '……つながった'}, # 仮（Claude）。本を閉じたあとの「分かったこと」の1行目と同じ文にしない
  'keywords': C.get('keywords', []),
  # 本の旗と、物語の旗（手記・オットー・地図の会話が読む）をそろえる
  'alsoSet': {'heard.w1': {'story.norn.merchant': True, 'mys.norn-elze.clue.merchant': True, 'mys.norn-elze.clue.gate': True, 'mys.norn-elze.r2.merchant': True},
              'heard.w2': {'story.norn.witness': True, 'mys.norn-elze.clue.witness': True, 'mys.norn-elze.r2.witness': True},
              'heard.w3': {'story.norn.cloth': True, 'mys.norn-elze.clue.tray': True, 'mys.norn-elze.r2.tray': True},
              'solved': {'mys.norn-elze.solved': True, 'mys.norn-elze.q.where': True}},
  'scene': {'image': 'assets/books/norn-elze/scene.webp', 'w': 1200, 'h': 900, 'source': 'tools/make-ch1-book.py（仮：美術室の店先の背景＋町の人の水彩＋屋台の木の板）',
            'people': {'w1': [87, 120, 226, 470], 'keeper': [495, 120, 210, 440], 'w2': [878, 120, 245, 470], 'w3': [360, 495, 230, 95]},
            'objects': {'plaza': {'rect': [50, 625, 338, 238]}, 'west': {'rect': [425, 625, 338, 238]}, 'inn': {'rect': [800, 625, 338, 238]}},
            'things': {'w3': 'assets/books/norn-elze/tray.webp'}}}
# 作りを「見習い鍵番の観察帳」と同じに（2026-12-01 サニー「写真みたいに推理部分をしてほしいんだけれど作り方同じにして」）：上に人（オットー・ルッツ・ヘルガ）と盆、下の板に荷袋6つ。
#  話を聞いて、エルゼを連れていった男の荷袋を一つ選ぶ（特徴はシナリオ室の文にある物だけ：片方の持ち手に白い布・肩に掛けた）。盆は、聞くことだけが要る手掛かり（荷袋の見分けには使わない）。
#  解けて本を閉じると「分かったこと」（ナハト「あの盆を持っていたのはエルゼ。荷の特徴も、盗まれた物と合う」）へ。前の「答えの文の札3枚」は使わない。荷袋の絵は仮（コードの絵）
book.update({'type': '探し絵＋人物の証言', 'draw': 'bags', 'objWord': '荷袋', 'shelf': '見つかった荷袋（さわると拡大）',
  'rule': '話を聞いて、エルゼを連れていった男の荷袋を一つ選ぶ。',
  'traits': {'cloth': {'field': 'cloth', 'value': 'one', 'label': '片方の持ち手に白い布'}, 'shoulder': {'field': 'carry', 'value': 'shoulder', 'label': '肩に掛けられる長い持ち手'}},
  'objects': [{'id': 'b1', 'label': '荷袋1', 'carry': 'shoulder', 'cloth': 'none'}, {'id': 'b2', 'label': '荷袋2', 'carry': 'hand', 'cloth': 'one'}, {'id': 'b3', 'label': '荷袋3', 'carry': 'shoulder', 'cloth': 'both'},
              {'id': 'b4', 'label': '荷袋4', 'carry': 'shoulder', 'cloth': 'one'}, {'id': 'b5', 'label': '荷袋5', 'carry': 'hand', 'cloth': 'both'}, {'id': 'b6', 'label': '荷袋6', 'carry': 'hand', 'cloth': 'none'}],
  'answer': {'target': 'b4', 'requiredClues': ['cloth', 'shoulder', 'tray']},
  'wrong': 'その荷袋だと、聞いた話のどれかと合わない。持ち手と白い布を、一つずつ当ててみよう。',
  'needMore': 'まだ聞いていない話がある。ルッツ、ヘルガ、盆をぜんぶ見てから選ぼう。',
  'hints': ['ルッツとヘルガの話に、荷袋の特徴が出てくる。', '白い布は、持ち手の「片方」だけに巻いてある。', '肩に掛けられる長い持ち手で、白い布は片方だけ。']})
book['witnesses'][0]['clue'] = 'cloth'; book['witnesses'][1]['clue'] = 'shoulder'
# 絵は美術室の本物（2026-12-01 pixel/元絵/本の謎_エルゼはどこへ_v01。tools/make-ch1-book.py で assets/books/norn-elze/ へ）。位置表が届くまでは、絵から Claude が測った範囲
book['scene'].update({'source': 'pixel/元絵/本の謎_エルゼはどこへ_v01（美術室。位置は Claude が絵から測った仮）',
  'people': {'w1': [93, 128, 270, 292], 'keeper': [447, 135, 285, 285], 'w2': [860, 128, 231, 292], 'w3': [700, 445, 156, 110]},
  'objects': {('b%d' % (i + 1)): {'rect': [x - 8, 560, 172, 285], 'detail': 'assets/books/norn-elze/b%d.webp' % (i + 1)} for i, x in enumerate([42, 232, 424, 616, 808, 1000])}})
# 盆は「話を聞く」ではなく「見る」物（2026-12-01 サニー「盆に話を聞くのは変では？」。美術室の絵でも、盆は板の上の物）。右の頁では「見つけた物」として、人の話と分けて出す（src/ui/book-puzzle.js）
book['talkRest'] = '絵の中の人にさわると、話が聞ける。盆にさわると、よく見られる。'
# 盆は、絵の中にかくれた手がかり（名札なし・光なし。さわって見つける）。盆で「盆を持っていた人＝エルゼ」が分かる、を なぞの一つにする（2026-12-01 サニー「盆は名札とか無しであってタップして、手がかりを見つける」「盆を見る必要性は今感じられない」）
book['witnesses'][2].update({'hidden': True, 'found': '盆を見つけた！'})
book['rule'] = '話を聞き、絵の中の手がかりもさがして、二つのなぞを解く。'
book['asks'] = [{'q': '盆を持っていた人は、だれ？', 'need': 'w3', 'a': 'エルゼ（オットーの店の盆）'}, {'q': 'その人を連れていった男の荷袋は、どれ？', 'need': 'solved', 'a': '荷袋4'}]
book['talkRest'] = '絵の中の人にさわると、話が聞ける。絵の中には、手がかりの物もかくれている。'
book['needMore'] = 'ちがうみたい。話を聞いたり、絵の中をさがしたりすると、分かることがある。' # 正しい荷袋なら、話がそろう前でも通る（サニー「当てずっぽうでできるのに、システム的にできないの違和感」）。この文は、まちがえて話も足りない時
# 組み立てる形の試作（2026-12-01 サニー「できあがってるものを選ぶんじゃなくてパズルみたいに組み合わせるとかは？」）：
#  下の板を組み立て台にして、持ち手（長い／短い）と白い布（なし／片方／両方）を選ぶと、荷袋の絵ができあがる。できあがった荷袋で答える。絵の中の6つの荷袋は台でかくす
CLOTH_CROP = '30 84 132 132'  # 白い布の部品は、結び目のあたりだけを大きく出す（192×192 の絵の中の範囲。スマホ横で結び目が小さかった）
PARTS = 'assets/books/norn-elze/part_'  # 部品の絵（美術室 2026-12-02。前はコードの線の絵）
book['build'] = {'made': '組み立てた荷袋', 'empty': '部品を選ぼう', 'top': 505, 'parts': [
    {'id': 'carry', 'label': '持ち手', 'preview': 'hand', 'options': [{'v': 'shoulder', 'label': '長い', 'img': PARTS + 'handle_long.webp'}, {'v': 'hand', 'label': '短い', 'img': PARTS + 'handle_short.webp'}]},
    {'id': 'cloth', 'label': '白い布', 'preview': 'none', 'options': [{'v': 'none', 'label': 'なし', 'img': PARTS + 'cloth_none.webp', 'crop': CLOTH_CROP}, {'v': 'one', 'label': '片方', 'img': PARTS + 'cloth_one.webp', 'crop': CLOTH_CROP}, {'v': 'both', 'label': '両方', 'img': PARTS + 'cloth_both.webp', 'crop': CLOTH_CROP}]}]}
book['rule'] = '話を聞き、絵の中の手がかりもさがして、男の荷袋を組み立てる。'
book['asks'][1] = {'q': 'その人を連れていった男の荷袋は、どんな荷袋？', 'need': 'solved', 'a': '長い持ち手・白い布は片方'}
book['objWord'] = '部品'
book['wrong'] = 'その荷袋だと、聞いた話のどれかと合わない。持ち手と白い布を、もう一度組み立ててみよう。'
book['hints'] = ['ヘルガの言う「盆を持った人」は、だれだろう。盆は、絵のどこかにある。', 'ルッツとヘルガの話に、荷袋の特徴が出てくる。白い布は、持ち手の「片方」だけ。', '肩に掛けられる長い持ち手で、白い布は片方だけ。']
# 盆は本から外す（2026-12-01 サニー「お盆見つける必要なくないこれ」）：荷袋を組み立てる謎に、盆は関わらない。盆を見つけるのは、本を開く前の会話（story.norn.3-book）で見せる。
#  本は「ルッツとヘルガの話を聞いて、男の荷袋を組み立てる」だけにする。絵の中の盆は、板の上の飾りとして残る（さわれない）
book['witnesses'] = [w for w in book['witnesses'] if w['id'] != 'w3']
book['talkBubbles'] = True  # 証言は、絵の中の人から出る吹き出しで（2026-12-02 サニー「それぞれをタップすると吹き出しでセリフが出て、他の人をタップすると前の人は消えて…」。右の頁には証言をならべない）
book['answer']['requiredClues'] = ['cloth', 'shoulder']
book['alsoSet'].pop('heard.w3', None)
book['scene']['people'].pop('w3', None); book['scene'].pop('things', None)
book.pop('asks', None)
book['rule'] = '二人の話を聞いて、エルゼを連れていった男の荷袋を組み立てる。'
book['talkRest'] = '絵の中の人にさわると、話が聞ける。'
book['needMoreWho'] = 'まだ確かめていない手がかりがある。{who}の話を聞いてみよう。'  # まだ聞いていない人の名前だけを入れる（2026-12-02。文の形は下の needMore と同じ）
book['needMore'] = 'まだ確かめていない手がかりがある。ルッツとヘルガの話を聞いてみよう。' # シナリオ室 TXT-009（情報が足りない時に「ちがう」と決めつけず、調べる方へもどす）。盆を本から外したので「絵の中を探す」は入れない
book['hints'] = ['ルッツとヘルガの話に、荷袋の特徴が出てくる。', '白い布は、持ち手の「片方」だけ。', '肩に掛けられる長い持ち手で、白い布は片方だけ。']
B['books'] = [b for b in B['books'] if b['id'] != 'norn-elze'] + [book]
open(bp, 'w', encoding='utf-8', newline='\n').write(json.dumps(B, ensure_ascii=False, indent=2) + '\n')
D = json.load(open(dp, encoding='utf-8')); LN = D['lines']
LN['story.norn.3-book'] = {'scene': 'NORN-3-BOOK', 'title': 'エルゼの行方を考える', 'status': 'provisional', 'source': SRC + '（3 推理。本の謎の形。サニー「推理ゲームはあの本の中みたいにして欲しい」）',
  'lines': [{'text': strip(c6[0])['text'] if isinstance(c6[0], dict) else c6[0], 'bg': ALLEY},  # 路地に木の盆が落ちている。ナハトが拾い上げる。（6c-cloth の文。動きの印 act は外す）
            {'text': '店へ戻り、ナハトが拾った盆を見せる。', 'bg': FEST},  # つなぎ（Claude の仮。6c-tray「ナハトが拾った盆を見せる。」から）
            *[strip(l) for l in LN['story.norn.6c-tray']['lines'][1:]],  # オットー「……うちの盆だ。エルゼが持っていったやつだ」／ヴォルト「店の裏の路地に落ちてた」
            {'text': '近くにいた人たちに、話を聞こう。'}]}  # つなぎ（Claude の仮）
LN['story.norn.3-book']['lines'] = [{k: v for k, v in l.items() if k != 'act'} if isinstance(l, dict) else l for l in LN['story.norn.3-book']['lines']]
last_set('story.norn.3-book', None, {'story.norn.cloth': True, 'mys.norn-elze.clue.tray': True, 'mys.norn-elze.r2.tray': True}, 'book:norn-elze')  # 盆は本の前の会話で見つかる
for k in ('story.norn.3-hub',): LN.pop(k, None)  # 行き先を選ぶ形は使わない（本の謎へ）
last_set('story.norn.6a', 'story.norn.3-book', {'story.norn.asked': True, 'mys.norn-elze.open': True, 'mys.norn-elze.clue.p1': True})
for k in ('story.norn.6m', 'story.norn.3-alley'): last_set(k, None, LN[k]['lines'][-1].get('set'))  # 町を歩いて聞いた時は、会話を閉じて町へもどる
last_set('story.norn.6c-tray', None, LN['story.norn.6c-tray']['lines'][-1].get('set'), 'book:norn-elze')  # 町を歩いて盆を確かめた時も、推理の手帳ではなく本を開く
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
I = json.load(open(ip, encoding='utf-8')); byid = {n['id']: n for n in (I.get('npcs') or []) + (I.get('events') or [])}
for pg in byid['story-otto']['pages']:
    if pg.get('dialogue') == 'story.norn.3-hub': pg['dialogue'] = 'story.norn.3-book'
for nid, dlg, w in (('life-st-merchant', 'story.norn.6m', 'w1'), ('life-st-woman', 'story.norn.6b', 'w2'), ('story-cloth', 'story.norn.6c-cloth', 'w3')):
    for pg in byid[nid]['pages']:
        if pg.get('dialogue') == dlg: pg.setdefault('set', {}).setdefault('flags', {})['book.norn-elze.heard.' + w] = True
open(ip, 'w', encoding='utf-8', newline='\n').write(json.dumps(I, ensure_ascii=False, indent=2) + '\n')
print('ch1 book ok')
# 町の人の立ち絵（2026-12-01 美術室 ART-CH1-NOVEL-20261201 のエルゼ4表情・ヘルガ2表情。tools/add-ch1-npc-portraits.py）：ノベルの場面（bg のある場面）のエルゼ・ヘルガの行に actor と顔。
#  顔は落ち着いた顔をふつうに（笑いっぱなしにしない）
D = json.load(open(dp, encoding='utf-8'))
ELZE_FACE = {'座って食べる？': 'smile', '助かった。今日は': 'smile', 'あつっ': 'surprise'}
OTTO_FACE = {'ほらな。': 'smile', '二人とも、ありがとな': 'smile', 'エルゼを見なかったか': 'troubled', '盆を置きに行ったきり': 'troubled', '……うちの盆だ': 'troubled', '俺も行く': 'serious', '……分かった。': 'troubled', '頼む。エルゼを': 'serious'}
for k, v in D['lines'].items():
    ls = v.get('lines') if isinstance(v, dict) else None
    if not ls or not any(isinstance(l, dict) and l.get('bg') for l in ls): continue
    for l in ls:
        if not isinstance(l, dict): continue
        if l.get('who') == 'エルゼ': l['actor'] = 'elze'; l['face'] = next((f for t, f in ELZE_FACE.items() if l['text'].startswith(t)), 'normal')
        if l.get('who') == 'ヘルガ': l['actor'] = 'helga'; l['face'] = 'troubled'
        # オットー・ルッツ（2026-12-01 美術室の v02 絵柄調整が届いた）。オットーは ふつうが基本。エルゼをさがす所は心配、託す所は真剣、はじめの軽口とお礼で笑う
        if l.get('who') == 'オットー': l['actor'] = 'otto'; l['face'] = next((f for t, f in OTTO_FACE.items() if l['text'].startswith(t)), 'normal')
        if l.get('who') == 'ルッツ': l['actor'] = 'lutz'; l['face'] = 'troubled'
open(dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
print('npc portraits ok')
# シナリオ室の「ゲームの文の確認」（2026-12-01 サニー「会話などのテキストを1回起こして、chatgptに変なところがないか確認してもらってシナリオ室に」→ scenario/ゲームの文の確認_v01）：
#  直しの表（tools/text-review-v01.json）を、旧い文が合う時だけ入れる。もう新しい文なら何もしない。合わない時は飛ばして知らせる（版がちがう）。
#  いちばん最後に流す（上の段がデータを作り直しても、ここで直しが入る）。src のファイルの直し（symbol）は、ここでは扱わない（そのファイルを直接直す）
RV = json.load(open(os.path.join(ROOT, 'tools', 'text-review-v01.json'), encoding='utf-8'))['patches']
docs = {}; done = skip = 0
for pt in RV:
    if not pt.get('jsonPointer'): continue
    fp = os.path.join(ROOT, *pt['file'].split('/'))
    if fp not in docs: docs[fp] = json.load(open(fp, encoding='utf-8'))
    node = docs[fp]; keys = pt['jsonPointer'].strip('/').split('/')
    try:
        for k in keys[:-1]: node = node[int(k)] if isinstance(node, list) else node[k]
        last = int(keys[-1]) if isinstance(node, list) else keys[-1]; cur = node[last]
    except (KeyError, IndexError, ValueError): print('  文の直し：場所が無い', pt['id']); skip += 1; continue
    if cur == pt['new']: done += 1
    elif cur == pt['expectedOld']: node[last] = pt['new']; done += 1
    else: print('  文の直し：旧い文が合わない', pt['id']); skip += 1
for fp, doc in docs.items(): open(fp, 'w', encoding='utf-8', newline='\n').write(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
print('text review ok', done, 'skip', skip)


# ---- 盆 → 届け物の包み（2026-12-02 サニー「盆を片付けにいくとか、盆で判断したり、なんか盆が手がかりになってるのが違和感。盆じゃないものがいいなあ」→ えらんだのは「届け物の包み」） ----
# エルゼは、店の裏へ盆を片づけに行くのではなく、届け物の包みを持って通りへ出る。路地に落ちているのも、その包み。
# 文は Claude の仮（シナリオ室へ依頼：依頼_盆を届け物の包みへ_シナリオ室.md）。屋台で使う盆そのもの（空の盆を置く・使い終えた盆を渡す）は、手がかりではないので残す。
# いちばん最後に、出来上がった data の文を置きかえる（上の節は盆のまま作るので、何度流しても同じ結果になる）。
TSUTSUMI = [
  ('エルゼが、盆を持って店の裏へ片づけに行ったきり。まだ戻ってこない。', 'エルゼが、届け物の包みを持って出たきり。まだ戻ってこない。'),
  ('エルゼは盆を持って店の裏へ片づけに行ったきり、戻ってこない。', 'エルゼは届け物の包みを持って出たきり、戻ってこない。'),
  ('四人の食事が終わり、エルゼが盆を持って店の裏へ向かう。', '四人の食事が終わり、エルゼが届け物の包みを抱えて、通りへ出ていく。'),
  ('盆を置きに行ったきり', '届け物に出たきり'),
  ('盆を持った人', '包みを抱えた人'),
  ('路地に木の盆が落ちている。', '路地に、布の包みが落ちている。'),
  ('路地に落ちていた木の盆。', '路地に落ちていた布の包み。'),
  ('エルゼが持っていったやつだ', 'エルゼに持たせたやつだ'),
  ('盆の人', '包みの人'),
]
TSUTSUMI_KEEP = ('空の盆を置く', '使い終えた盆を彼へ渡した')  # 屋台のふだんの道具としての盆
def _tsutsumi(v):
    if isinstance(v, str):
        if '盆' not in v or any(k in v for k in TSUTSUMI_KEEP): return v
        for a, b in TSUTSUMI: v = v.replace(a, b)
        return v.replace('盆', '包み')
    if isinstance(v, list): return [_tsutsumi(x) for x in v]
    if isinstance(v, dict): return {k: _tsutsumi(x) for k, x in v.items()}
    return v
_n = 0
for _rel in ('data/dialogue.json', 'data/mysteries.json', 'data/quests.json', 'data/books.json', 'data/maps/norn-inn-street.json'):
    _fp = os.path.join(ROOT, *_rel.split('/')); _doc = json.load(open(_fp, encoding='utf-8')); _new = _tsutsumi(_doc)
    if _new != _doc: _n += 1; open(_fp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_new, ensure_ascii=False, indent=2) + '\n')
print('tsutsumi files changed', _n)


# ---- シナリオ室の包みの文（2026-12-02 scenario/第1章_届け物の包み_文差分_v01。tools/parcel-text-v01.json に写した） ----
# 上の TSUTSUMI で作った仮の文を、シナリオ室の文に置きかえる。旧い文（expected）が今の文と同じ時だけ置きかえる（ちがえば上書きしない）。
# 見た目の決まり：生成りの布の一辺に赤茶の平行二本線、布の端を上で結んだ小さな四角い包み（美術室もこれで描く）。
_P = json.load(open(os.path.join(ROOT, 'tools', 'parcel-text-v01.json'), encoding='utf-8'))
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D = json.load(open(_dp, encoding='utf-8'))
_qp = os.path.join(ROOT, 'data', 'quests.json'); _Q = json.load(open(_qp, encoding='utf-8'))
_mp = os.path.join(ROOT, 'data', 'mysteries.json'); _M = json.load(open(_mp, encoding='utf-8'))
_ok = _skip = 0
for pt in _P['patches']:
    f, key, exp, new = pt['file'], pt['key'], pt['expected'], pt['replacement']
    if f == 'data/dialogue.json':
        L = _D['lines'][key]['lines']; i = pt['index']; cur = L[i]
        val = cur if isinstance(cur, str) else cur.get('text')
        if val == new: _ok += 1; continue
        if val != exp: print('  包みの文：旧い文が合わない', key, i); _skip += 1; continue
        if isinstance(cur, str): L[i] = new
        else: cur['text'] = new
        _ok += 1
    elif f == 'data/quests.json':
        field = key.rsplit('.', 1)[1]; step = next(x for x in _Q['main']['steps'] if x.get('flag') == 'mys.norn-elze.clue.tray')
        if step.get(field) == new: _ok += 1
        elif step.get(field) == exp: step[field] = new; _ok += 1
        else: print('  包みの文：旧い文が合わない', key); _skip += 1
    elif f == 'data/mysteries.json':
        c = next(x for x in _M['cases'] if x['id'] == 'norn-elze'); cl = next(x for x in c['clues'] if x['id'] == 'tray')
        if cl.get('text') == new: _ok += 1
        elif cl.get('text') == exp: cl['text'] = new; _ok += 1
        else: print('  包みの文：旧い文が合わない', key); _skip += 1
# オットー「ああ、頼む」のすぐあとに、地の文を1行足す（悲鳴より前）
_L4 = _D['lines']['story.norn.4']['lines']; _go = 'エルゼは包みを抱えて、通りへ出ていった。'
if not any((l if isinstance(l, str) else l.get('text')) == _go for l in _L4):
    _i = next(i for i, l in enumerate(_L4) if isinstance(l, dict) and l.get('who') == 'オットー' and l.get('text') == 'ああ、頼む')
    _L4.insert(_i + 1, _go)
for _fp, _doc in ((_dp, _D), (_qp, _Q), (_mp, _M)): open(_fp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_doc, ensure_ascii=False, indent=2) + '\n')
print('parcel text ok', _ok, 'skip', _skip)


# ---- シナリオ室の救助場面と手記（2026-12-02 scenario/第1章_救助場面と手記_文差分_v01。サニーが画像3枚で指摘して「そうしてほしい」。tools/rescue-text-v01.json に写した） ----
# 行の番号ではなく、旧い文（expected）で場所を探す（包みの文で行が1つ増えているため）。旧い文が見つからなければ上書きしない。
# 旗：alarm は食事の終わりから「星獣だ！」へ、saved は救助の前から 5 の最後の退避の行へ移す（事件の前に事件を、救助の前に救助を記録しない）。
_R = json.load(open(os.path.join(ROOT, 'tools', 'rescue-text-v01.json'), encoding='utf-8'))
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D = json.load(open(_dp, encoding='utf-8'))
_qp = os.path.join(ROOT, 'data', 'quests.json'); _Q = json.load(open(_qp, encoding='utf-8'))
_txt = lambda l: l if isinstance(l, str) else l.get('text')
_ok = _skip = 0
_pt = {p['target']: p for p in _R['patches']}
# 1) 食事の終わり：1行を4行に（go は新しい最後の行へ。alarm はここから外す）
_L = _D['lines']['story.norn.1-3']['lines']; _p = _pt['data/dialogue.json lines[story.norn.1-3].lines[42]']; _new = _p['replacement']
if any(_txt(l) == _txt(_new[1]) for l in _L): _ok += 1
else:
    _i = next((i for i, l in enumerate(_L) if isinstance(l, dict) and _txt(l) == _p['expected']['text'] and l.get('go') == 'story.norn.4'), None)
    if _i is None: print('  救助の文：食事の終わりが見つからない'); _skip += 1
    else: _L[_i:_i + 1] = [dict(x) if isinstance(x, dict) else x for x in _new]; _ok += 1
# 2) 4 のヴォルトとナハトの一言（saved はここから外す）
_L4 = _D['lines']['story.norn.4']['lines']
for _key in ('data/dialogue.json lines[story.norn.4].lines[7].text', 'data/dialogue.json lines[story.norn.4].lines[8].text'):
    _p = _pt[_key]; _hit = [l for l in _L4 if isinstance(l, dict) and l.get('text') in (_p['expected'], _p['replacement'])]
    if not _hit: print('  救助の文：見つからない', _p['expected']); _skip += 1; continue
    _hit[0]['text'] = _p['replacement']; _hit[0].get('set', {}).pop('story.norn.saved', None)
    if 'set' in _hit[0] and not _hit[0]['set']: del _hit[0]['set']
    _ok += 1
# alarm は「星獣だ！」を見た時に立てる
_cry = next((l for l in _L4 if isinstance(l, dict) and l.get('text') == '星獣だ！'), None)
if _cry is not None: _cry.setdefault('set', {})['story.norn.alarm'] = True
# 3) 5 の場面を差しかえる（題も）。saved は最後の退避の行で立てる
_p = _pt['data/dialogue.json lines[story.norn.5]']; _S5 = _D['lines']['story.norn.5']
if _S5.get('title') == _p['replacementTitle']: _ok += 1
elif _S5.get('title') == _p['expected']['title']:
    _S5['title'] = _p['replacementTitle']; _S5['lines'] = [dict(x) for x in _p['replacementLines']]; _S5['source'] = 'production/claude/scenario/第1章_救助場面と手記_文差分_v01（シナリオ室 2026-12-02）'; _ok += 1
else: print('  救助の文：5 の題が合わない'); _skip += 1
_last = _S5['lines'][-1]; _last.setdefault('set', {})['story.norn.saved'] = True
# 4) 手記の3つ
for _j in _R['journal']:
    _flag = _j['target'].split('flag=')[1].split(' ')[0]; _field = _j['target'].rsplit(' ', 1)[1]
    _st = next((x for x in _Q['main']['steps'] if x.get('flag') == _flag), None)
    if _st is None: print('  手記：段が無い', _flag); _skip += 1; continue
    if _st.get(_field) == _j['replacement']: _ok += 1
    elif _st.get(_field) == _j['expected']: _st[_field] = _j['replacement']; _ok += 1
    else: print('  手記：旧い文が合わない', _flag, _field); _skip += 1
for _fp, _doc in ((_dp, _D), (_qp, _Q)): open(_fp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_doc, ensure_ascii=False, indent=2) + '\n')
print('rescue text ok', _ok, 'skip', _skip)


# ---- 路地の包みの絵（美術室 2026-12-02。tools/make-ch1-book.py が assets/books/norn-elze/parcel.webp に写す） ----
# 拾う行で、会話のまん中に包みの絵を出し、オットーが確かめ終えた次の行（または「オットーに確かめよう」）で消す。
_PF = 'assets/books/norn-elze/parcel.webp'
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D = json.load(open(_dp, encoding='utf-8'))
_pick = '路地に、赤茶の二本線が入った布の包みが落ちている。ナハトが拾い上げる。'
def _set_fig(key, on_texts, off_text):
    L = _D['lines'][key]['lines']
    for i, l in enumerate(L):
        t = l if isinstance(l, str) else l.get('text')
        if t in on_texts:
            if isinstance(l, str): L[i] = l = {'text': l}
            l['fig'] = _PF
        elif t == off_text:
            if isinstance(l, str): L[i] = l = {'text': l}
            l['fig'] = ''
_set_fig('story.norn.3-book', (_pick, '店へ戻り、ナハトが拾った包みを見せる。'), '店の裏の路地に落ちてた')
_set_fig('story.norn.3-alley', (_pick,), 'オットーに確かめよう')
_set_fig('story.norn.6c-cloth', (_pick,), 'オットーに確かめよう')
_set_fig('story.norn.6c-tray', ('ナハトが拾った包みを見せる。',), '店の裏の路地に落ちてた')
# エルゼが出ていく所でも、同じ包みを見せる（シナリオ室「出発と同じ柄を繰り返し、プレイヤーにも確認の根拠が分かるように」。2026-12-02）
_L4 = _D['lines']['story.norn.4']['lines']
for _i, _l in enumerate(_L4):
    _t = _l if isinstance(_l, str) else _l.get('text')
    if _t == '四人の食事が終わる。エルゼが、赤茶の二本線の入った布の包みを手に取った。':
        if isinstance(_l, str): _L4[_i] = _l = {'text': _l}
        _l['fig'] = _PF; _l['figFx'] = 'drop'
    elif _t == '頼まれてた届け物、行ってくるね' and isinstance(_l, dict): _l.pop('fig', None)  # エルゼが話すあいだは、胸の前に持った形で見える（#novel.vn.trio .vnfig）
    elif _t == 'エルゼは包みを抱えて、通りへ出ていった。':
        if isinstance(_l, str): _L4[_i] = _l = {'text': _l}
        _l['fig'] = ''; _l['figFx'] = 'leave'
for _k in ('story.norn.3-book', 'story.norn.3-alley', 'story.norn.6c-cloth'):  # 拾う行では、包みが落ちている動き（2026-12-02）
    for _l in _D['lines'][_k]['lines']:
        if isinstance(_l, dict) and _l.get('text') == _pick: _l['figFx'] = 'drop'
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D, ensure_ascii=False, indent=2) + '\n')
print('parcel fig ok')


# ---- 星獣の絵の動き（2026-12-02 Claude。字の動きに合わせる。新しい絵は足さない） ----
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D = json.load(open(_dp, encoding='utf-8'))
_FX = {'ナハトは星獣から距離を取り、ヴォルトと通りを離れる。星獣は人のいない方へ走り去った。': 'leave', '星獣がナハトを見た。飛びかかろうとした姿勢のまま、ぴたりと止まる。': 'still', '次の瞬間、星獣が爪を振り下ろした。ナハトは刀で受け流し、荷車から遠ざかる。星獣がその後を追う。': 'lunge'}
_L5 = _D['lines']['story.norn.5']['lines']
for _l in _L5:
    if isinstance(_l, dict) and _l.get('text') in _FX: _l['figFx'] = _FX[_l['text']]
    if isinstance(_l, dict) and str(_l.get('text', '')).startswith('次の瞬間、星獣が爪を振り下ろした。'): _l['seatFx'] = {'nacht': 'parry'}  # 星獣が飛びかかる行で、ナハトが受け流す
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D, ensure_ascii=False, indent=2) + '\n')
print('fig fx ok')


# ---- 推理の手帳：「調べたもの」に包みの絵（2026-12-02。手帳の見出しの下に絵が出るしくみ images.look を使う。新しい絵は足さない） ----
_mp = os.path.join(ROOT, 'data', 'mysteries.json'); _M2 = json.load(open(_mp, encoding='utf-8'))
_MC = next(c for c in _M2['cases'] if c['id'] == 'norn-elze'); _MC['images'] = {'look': 'assets/books/norn-elze/parcel.webp'}
open(_mp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_M2, ensure_ascii=False, indent=2) + '\n')
print('notebook image ok')

# ---- 手記のメイン：謎が解けた後の目当て（2026-12-02）。「推理の手帳で考えて、オットーに知らせる」の段で、解けた後も「考えて」と出ていた。
# 解けたら同じ文の後半「オットーに知らせる」だけにする（新しい言葉は足さない。after：その旗が立ったら goal の代わりに出す） ----
_qp = os.path.join(ROOT, 'data', 'quests.json'); _Q3 = json.load(open(_qp, encoding='utf-8'))
for _s in _Q3['main']['steps']:
    if _s['flag'] == 'story.norn.chase' and _s['goal'] == '推理の手帳で考えて、オットーに知らせる': _s['after'] = {'flag': 'mys.norn-elze.solved', 'goal': 'オットーに知らせる'}
open(_qp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_Q3, ensure_ascii=False, indent=2) + '\n')
print('quest after ok')

# ---- 聞き込みが済んだら、本をもう一度開くオットーに羽根ペン（2026-12-02）。目撃（ヘルガ）と商人（ルッツ）の話を聞き終えると、物語の印が町のどこにも無く、
# 手記が「推理の手帳で考えて、オットーに知らせる」と言うのに行き先が分からなかった。6a の直後は前のとおり印を出さない（印は聞き込みの二人へ）。
# 同じ 3-book の頁を、聞き込みが済んだ時だけの条件で前に足す（mark つき） ----
_ip = os.path.join(ROOT, 'data', 'maps', 'norn-inn-street.json'); _I3 = json.load(open(_ip, encoding='utf-8'))
for _e in _I3['npcs'] + _I3.get('events', []):
    if _e['id'] != 'story-otto': continue
    _P = _e['pages']
    if not any(p.get('dialogue') == 'story.norn.3-book' and p.get('mark') for p in _P):
        _i = next(i for i, p in enumerate(_P) if p.get('dialogue') == 'story.norn.3-book')
        _new = json.loads(json.dumps(_P[_i])); _new['when']['flags'].update({'story.norn.witness': True, 'story.norn.merchant': True}); _new['mark'] = True
        _P.insert(_i, _new)
open(_ip, 'w', encoding='utf-8', newline='
').write(json.dumps(_I3, ensure_ascii=False, indent=2) + '
')
print('3-book mark ok')

# ---- プロローグ（2026-12-02 orders/DEV-CH1-OPENING-STALL-20261202。scenario/第1章_導入と屋台ミニゲーム_相談記録_20261202.md の 1）：
# 歴史と出典・章題・町と祭りの情景まで。ナハトが足を止める所から本編なので、前の最後の行「旅の途中の〜足を止めていた。」は外す ----
_pp = os.path.join(ROOT, 'data', 'prologue.json'); _PR = json.load(open(_pp, encoding='utf-8'))
_PR['lines'] = [{"text": "人々は、災いから世界を守るため、空に星環を築いた。", "mood": "dark"}, {"text": "——『アストラル正史』第１章「星環の誕生」", "mood": "dark"}, {"text": "ノルンの星環祭", "style": "title", "mood": "bright"}, {"text": "大きな城壁に囲まれた町。", "mood": "bright"}, {"text": "石畳の通りを、旅人と荷車が行き交う。", "mood": "bright"}, {"text": "城壁の町、ノルン。", "mood": "bright"}, {"text": "今日はその通りを、祭りを楽しむ人々が埋めている。", "mood": "bright"}, {"text": "白と銀の旗が、風にはためき、", "mood": "bright"}, {"text": "笛の音に、屋台の呼び声が重なる。", "mood": "bright"}]
_PR['source'] = "production/claude/scenario/第1章_導入と屋台ミニゲーム_相談記録_20261202.md（1 プロローグ。orders/DEV-CH1-OPENING-STALL-20261202）"
_PR['note'] = "2026-12-02 DEV-CH1-OPENING-STALL-20261202：歴史の一文と出典・章題・町と祭りの情景まで（作者と一文ずつ確認した相談稿）。ナハトが足を止める所から本編（プロローグには入れない）。「白と銀の旗が〜／笛の音に〜」は一続きの二行を二つの行に分けて流す。tools/apply-ch1-v02.py の最後の節が書く。mood：dark＝歴史の語り、bright＝町と祭り"
open(_pp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_PR, ensure_ascii=False, indent=2) + '\n')
print('prologue 20261202 ok')

# ---- 本編導入（2026-12-02 orders/DEV-CH1-OPENING-STALL-20261202。相談稿の「本編開始」〜「接客見本」）：story.norn.1-3 のミニゲームより前だけを置きかえる。
# 名前は「店主」「娘」で始め、会話で呼ばれた後から「オットー」「エルゼ」。見出しだけの行は入れない。客が並ぶ動き（act）は前の行のものを使う。
# 最後の一行（味付けの担当）は Claude の仮（provisional）。ミニゲームの後〜食事は前のまま ----
_NEW = [{"text": "石畳を歩いていたナハトが、ふと足を止めた。", "bg": "assets/backdrops/novel/bg_otto_stall.webp"}, "少し先の屋台から、肉の焼ける匂いが漂ってくる。", {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "ナハト？　どうした？"}, {"who": "ナハト", "actor": "nacht", "face": "normal", "text": "一本、食っていかないか？"}, {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "先に宿を探すんじゃなかったか？"}, {"who": "ナハト", "actor": "nacht", "face": "smile", "text": "腹ごしらえしてからでも、遅くないだろ"}, {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "……じゃあ、俺も一本"}, {"who": "店主", "actor": "otto", "face": "smile", "text": "二本だな。ちょうど焼けたところだ"}, "ナハトは代金を払い、受け取った串を一本、ヴォルトへ渡した。", "肉にかぶりつくと、香ばしい脂と塩気が口に広がった。", {"who": "ナハト", "actor": "nacht", "face": "smile", "text": "うまいな、これ"}, {"who": "店主", "actor": "otto", "face": "smile", "text": "だろう？　焼き加減には、うるさいんだ"}, "店主は笑い、焼き台に並んだ串を手早く返した。", {"who": "ヴォルト", "actor": "volt", "face": "smile", "text": "……これなら、もう一本いけるな"}, {"who": "ナハト", "actor": "nacht", "face": "smile", "text": "先に宿を探すんじゃなかったか？"}, {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "一本くらい食う時間はあるだろ"}, "ナハトは笑い、店主に指を二本立ててみせた。", {"who": "店主", "actor": "otto", "face": "normal", "text": "はいよ。もう少し待ってな"}, "焼き台の横で包み紙を広げていた娘が、二人のやり取りにくすっと笑った。", {"who": "娘", "actor": "elze", "face": "smile", "text": "私も、そろそろ一本食べたいな"}, {"who": "店主", "actor": "otto", "face": "normal", "text": "エルゼの分も焼いてるよ。もうちょい待ちな"}, {"who": "エルゼ", "actor": "elze", "face": "smile", "text": "ありがとう、オットーさん"}, "エルゼは串焼きに紙を巻き、持ち手を客へ向けて差し出した。", "客と入れ替わるように、木箱を抱えた男が店先へやってきた。", {"who": "配達の男", "text": "オットーさん、頼まれてた荷物だ。ここに置くよ"}, "男が店先に下ろした木箱を、通りを歩く人がよけていく。", {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "これ、どこか寄せようか？"}, {"who": "オットー", "actor": "otto", "face": "normal", "text": "台の横へ頼む。悪いな、手が離せなくて"}, "ナハトは食べ終えた串を置き、ヴォルトと木箱の両端を持った。", {"text": "二人が木箱を台の横へ運ぶ間に、店先には新たな客が並び始めていた。", "act": "CROWD"}, {"who": "オットー", "actor": "otto", "face": "smile", "text": "助かった。これで客も通れるよ"}, {"who": "客", "text": "こっちにも三本、頼む！"}, "エルゼは注文に返事をしながら、焼き上がった串に次々と紙を巻いていく。", {"who": "オットー", "actor": "otto", "face": "normal", "text": "兄さんたち、客に串を渡すのを手伝ってくれないか？　手間賃は出す"}, {"who": "ナハト", "actor": "nacht", "face": "normal", "text": "少しなら。宿を探す途中なんだ"}, {"who": "オットー", "actor": "otto", "face": "normal", "text": "今並んでる客の分だけでいい。頼めるか？"}, {"who": "ヴォルト", "actor": "volt", "face": "normal", "text": "それなら、俺も手伝うよ"}, {"who": "エルゼ", "actor": "elze", "face": "normal", "text": "じゃあ、こっちへ来て。渡す分は私が教えるね"}, "エルゼは紙を巻いた串を三本そろえ、ナハトへ差し出した。", {"who": "エルゼ", "actor": "elze", "face": "normal", "text": "この三本は、そちらのお客さんにお願い"}, {"who": "ナハト", "actor": "nacht", "face": "normal", "text": "はい、お待たせ。熱いから気をつけて"}, {"who": "客", "text": "ありがと。待ってる間に、腹ぺこになっちまったよ"}, {"who": "エルゼ", "actor": "elze", "face": "normal", "text": "そんな感じ。次のお客さんもお願いね"}, {"who": "エルゼ", "actor": "elze", "face": "normal", "text": "次からは、注文を聞いてタレか塩を付けてね。紙は私が巻くから", "provisional": "Claude の仮：味付けの担当（2026-12-02。シナリオ室の文が来たら置きかえる）"}]
_SRC = "production/claude/scenario/第1章_導入と屋台ミニゲーム_相談記録_20261202.md（本編開始〜接客見本。orders/DEV-CH1-OPENING-STALL-20261202）＋ 第1章_構成と台本_相談稿_v02_20261201.md（ミニゲームの後〜食事）"
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D5 = json.load(open(_dp, encoding='utf-8'))
_L = _D5['lines']['story.norn.1-3']['lines']; _mi = next(i for i, l in enumerate(_L) if isinstance(l, dict) and l.get('mini'))
if not any(isinstance(l, dict) and l.get('text') == '石畳を歩いていたナハトが、ふと足を止めた。' for l in _L[:_mi]):
    _act = next(l['act'] for l in _L[:_mi] if isinstance(l, dict) and l.get('act'))
    _D5['lines']['story.norn.1-3']['lines'] = [dict(l, act=_act) if isinstance(l, dict) and l.get('act') == 'CROWD' else l for l in _NEW] + _L[_mi:]
    _D5['lines']['story.norn.1-3']['source'] = _SRC; _D5['lines']['story.norn.1-3']['title'] = '串焼きの前で／屋台の手伝い／働いた分の食事'
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D5, ensure_ascii=False, indent=2) + '\n')
print('opening 20261202 ok')

# ---- 物語の手伝いは、新しい屋台（mini: yatai。2026-12-02 DEV-CH1-OPENING-STALL-20261202）。本棚・オットーの再プレイ（kushiyaki-again）は焼き台ゲームのまま ----
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D6 = json.load(open(_dp, encoding='utf-8'))
for _l in _D6['lines']['story.norn.1-3']['lines']:
    if isinstance(_l, dict) and _l.get('mini') == 'kushiyaki': _l['mini'] = 'yatai'; _l['text'] = '（屋台の手伝い）'
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D6, ensure_ascii=False, indent=2) + '\n')
print('yatai mini ok')

# ---- シナリオ室の屋台の差分（2026-12-02 STORY-STALL-SEASONING-20261202 rev2。scenario/屋台の味付けと終了接続_文差分_v01 → tools/stall-seasoning-v01.json）：
# 作者の直接指示「つつむのがナハトわたすのはエルゼ」「仕上げ方を教えるねのあとにミニゲーム」。本編の配膳見本と仮の一文を外し、ミニゲーム後の旧3行も外す。
# expected（旧の文）と合う時だけ置きかえ・外す（index だけでは消さない） ----
_SP = json.load(open(os.path.join(ROOT, 'tools', 'stall-seasoning-v01.json'), encoding='utf-8'))
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D7 = json.load(open(_dp, encoding='utf-8'))
_T = lambda l: l if isinstance(l, str) else l.get('text')
for _pt in _SP['patches']:
    _L = _D7['lines'][_pt['key']]['lines']; _op = _pt.get('operation')
    if 'replacementText' in _pt:
        _hit = [l for l in _L if isinstance(l, dict) and l.get('text') == _pt['expected']['text']]
        if _hit: _hit[0]['text'] = _pt['replacementText']
        elif not any(isinstance(l, dict) and l.get('text') == _pt['replacementText'] for l in _L): print('  屋台の差分：旧い文が合わない', _pt['expected']['text'])
    elif _op in ('remove', 'propose-remove'):
        _want = [_T(x) for x in _pt['expected']]
        for _i in range(len(_L) - len(_want) + 1):
            if [_T(l) for l in _L[_i:_i + len(_want)]] == _want: del _L[_i:_i + len(_want)]; break
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D7, ensure_ascii=False, indent=2) + '\n')
print('stall seasoning ok')

# ---- 見出しだけの行を外す（2026-12-02）：相談記録の確認事項「見出しで急にイベントを始めない」・本室の優先「途中見出しだけの送りを挟まない」に合わせ、
# 屋台の後の「――働いた分の食事――」を外す（会話の文は変えない） ----
_dp = os.path.join(ROOT, 'data', 'dialogue.json'); _D8 = json.load(open(_dp, encoding='utf-8'))
_L = _D8['lines']['story.norn.1-3']['lines']
_D8['lines']['story.norn.1-3']['lines'] = [l for l in _L if (l if isinstance(l, str) else l.get('text')) != '――働いた分の食事――']
open(_dp, 'w', encoding='utf-8', newline='\n').write(json.dumps(_D8, ensure_ascii=False, indent=2) + '\n')
print('no heading ok')

# ---- 手記の最初の目当て（2026-12-02 相談記録「最初は人物名を知らない」）：名前を知る前なので「オットー」でなく「店主」 ----
_qp = os.path.join(ROOT, 'data', 'quests.json'); _Q4 = json.load(open(_qp, encoding='utf-8'))
for _s in _Q4['main']['steps']:
    if _s['goal'] == '串焼き屋のオットーに話しかける': _s['goal'] = '串焼きの屋台の店主に話しかける'
open(_qp, 'w', encoding='utf-8', newline='
').write(json.dumps(_Q4, ensure_ascii=False, indent=2) + '
')
print('quest name ok')
