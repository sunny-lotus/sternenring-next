# 本の謎（orders/BOOK-PUZZLE-PRODUCTION-20261130・作例 BOOK-PUZZLE-EXAMPLES-20261130）を data/books.json に。2026-11-30
# 本を開くとページに場面の絵、人物・物に触れて謎を解き、解けたら仮の技を一度だけ覚える。作例の文はそのまま写す。
# 見ていた三人の呼び名は作例に無いので Claude が付けた（作者が、本の中の練習問題と短い会話は Claude が作ってよいと許可：BOOK-PUZZLE-PRODUCTION authorAuthorization）。
# 何度流しても同じ結果。使い方：<python> -I tools/add-book-puzzles.py
import os, json
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'orders', 'BOOK-PUZZLE-EXAMPLES-20261130.json')
X = json.load(open(SRC, encoding='utf-8'))
ob = next(b for b in X['books'] if b['id'] == 'book_observe')
# 証言の手掛かりと、鍵の形の対応（判定はこの表で。絵のあいまいさに頼らない）
TRAITS = {'round': {'field': 'handle', 'value': 'round', 'label': '持ち手が丸い輪'},
          'three': {'field': 'teeth', 'value': 3, 'label': '歯が三つ'},
          'cloth': {'field': 'cloth', 'value': True, 'label': '持ち手に白い布'}}
WHO = {'w1': '掃除番の子', 'w2': '帳場の人', 'w3': 'となりの見習い'}  # Claude が付けた呼び名（仮）
book = {
  'id': 'observe', 'source': 'orders/BOOK-PUZZLE-EXAMPLES-20261130.json book_observe', 'status': 'provisional',
  'title': ob['title'], 'type': ob['type'],
  'opening': {'who': '鍵番', 'text': ob['opening'].split('『', 1)[1].rstrip('』')},
  'witnesses': [{'id': w['id'], 'who': WHO[w['id']], 'text': w['text'], 'clue': w['clue']} for w in ob['witnesses']],
  'traits': TRAITS,
  'objects': [{**o, 'label': '鍵' + o['id'][1:]} for o in ob['objects']],
  'answer': ob['answer'], 'wrong': ob['wrong'],
  'needMore': 'まだ聞いていない話がある。三人の話をそろえてから選ぼう。',  # 正しい鍵でも根拠がそろうまでは決めない（作例の共通の決まり）。Claude の文
  'hints': ob['hints'],
  'ending': {'who': '鍵番', 'text': ob['ending'].split('『', 1)[1].rstrip('』')},
  'skill': ob['skill'],
}
book['draw'] = 'keys'; book['shelf'] = '鍵棚（さわると拡大）'; book['author'] = '本室の作例（BOOK-PUZZLE-EXAMPLES book_observe）'
# 場面の本物の絵（2026-11-30 美術・演出室 本の謎_観察帳_v01、ART-BOOK-OBSERVE、provisional）：場面.png 1200×900 と 位置表.json の触れる範囲、鍵1〜6.png（拡大）
ART = os.path.join(os.environ.get('USERPROFILE', 'C:/Users/takhy'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'pixel', '元絵', '本の謎_観察帳_v01')
if os.path.exists(os.path.join(ART, '位置表.json')):
    from PIL import Image
    T = json.load(open(os.path.join(ART, '位置表.json'), encoding='utf-8'))
    out_dir = os.path.join(ROOT, 'assets', 'books', 'observe'); os.makedirs(out_dir, exist_ok=True)
    Image.open(os.path.join(ART, T['scene'])).convert('RGB').save(os.path.join(out_dir, 'scene.webp'), quality=86, method=6)
    keys = {}
    for k in T['keys']:
        assert k['feature']['handle'] == next(o for o in book['objects'] if o['id'] == k['id'])['handle'], '絵と問題の鍵がちがう ' + k['id']
        if k.get('detailFile') and os.path.exists(os.path.join(ART, k['detailFile'])):
            Image.open(os.path.join(ART, k['detailFile'])).convert('RGBA').save(os.path.join(out_dir, k['id'] + '.webp'), quality=88, method=6, exact=True)
        keys[k['id']] = {'rect': k['touchRect'], 'detail': 'assets/books/observe/%s.webp' % k['id']}
    book['scene'] = {'image': 'assets/books/observe/scene.webp', 'w': T['width'], 'h': T['height'], 'source': 'pixel/元絵/本の謎_観察帳_v01（位置表.json）',
                     'people': {p['id']: p['touchRect'] for p in T['persons']}, 'objects': keys}

# Claude が作った二冊目（2026-11-30。作例の「探し絵＋人物の証言」の型を手本に、別の内容で。本の中の練習問題で、正本の世界・人物・技にはつながない）
sorting = {
  'id': 'sorting', 'status': 'provisional', 'author': 'Claude（BOOK-PUZZLE-PRODUCTION の許可の範囲で自作）',
  'title': '郵便係の仕分け帳', 'type': '探し絵＋人物の証言', 'draw': 'letters', 'shelf': '仕分け台（さわると拡大）',
  'opening': {'who': '郵便係', 'text': '宛名がにじんで読めない手紙がある。見ていた三人の話から、一通だけ選んでほしい。'},
  'witnesses': [{'id': 'w1', 'who': '配達の子', 'text': '封に押してあったのは、星の形だったよ。', 'clue': 'star'},
                {'id': 'w2', 'who': '窓口の人', 'text': '角が一つ、折れていたね。', 'clue': 'fold'},
                {'id': 'w3', 'who': '待っていた客', 'text': 'ひもで十字に結んであったはずです。', 'clue': 'tie'}],
  'traits': {'star': {'field': 'seal', 'value': 'star', 'label': '封が星の形'},
             'fold': {'field': 'fold', 'value': True, 'label': '角が一つ折れている'},
             'tie': {'field': 'tie', 'value': True, 'label': 'ひもで十字に結んである'}},
  'objects': [{'id': 'l1', 'label': '手紙1', 'seal': 'star', 'fold': True, 'tie': False},
              {'id': 'l2', 'label': '手紙2', 'seal': 'circle', 'fold': True, 'tie': True},
              {'id': 'l3', 'label': '手紙3', 'seal': 'star', 'fold': False, 'tie': True},
              {'id': 'l4', 'label': '手紙4', 'seal': 'circle', 'fold': False, 'tie': False},
              {'id': 'l5', 'label': '手紙5', 'seal': 'star', 'fold': True, 'tie': True},
              {'id': 'l6', 'label': '手紙6', 'seal': 'circle', 'fold': True, 'tie': False}],
  'answer': {'target': 'l5', 'requiredClues': ['star', 'fold', 'tie']},
  'wrong': '話に合う所はあるけれど、ぜんぶではない。三人の話を一つずつ当てはめてみよう。',
  'needMore': 'まだ聞いていない話がある。三人の話をそろえてから選ぼう。',
  'hints': ['封、角、ひも。話と一つずつ比べよう。', '星の封の手紙は三通ある。角とひもも見よう。', '星の封・折れた角・十字のひも。三つとも合う一通を探そう。'],
  'ending': {'who': '郵便係', 'text': '合っている。宛名が消えても、手がかりは残っているものだね。'},
  'skill': {'id': 'preview_sorting', 'name': '仕分けの心得（仮）', 'learning': 'いくつかの手がかりを重ねて、一つにしぼる。'},
}
# 朱書きの言葉（2026-11-30 サニー）：証言とふりかえりの中で、手掛かりの言葉を朱色の太字に
book['keywords'] = ['丸い輪', '三つ', '白い布']
sorting['keywords'] = ['星の形', '折れて', '折れている', '十字']
# 追加3冊の新作1（2026-11-30 BOOK-PUZZLE-PRODUCTION revision4 expansion。仕様：reports/本の謎_仕様_忘れ物係の帽子帳_Claude自作.md）
# 鍵・手紙と同じ型にしないため：手がかりの一つは人ではなく物（かばんの刺しゅう。kind: thing）、「なかった」という話、三つの値の特徴（花／星／なし）
hats = {
  'id': 'hats', 'status': 'provisional', 'author': 'Claude（BOOK-PUZZLE-PRODUCTION revision4 の許可の範囲で自作）',
  'title': '忘れ物係の帽子帳', 'type': '探し絵＋証言と持ち物', 'draw': 'hats', 'objWord': '帽子', 'shelf': '忘れ物の棚（さわると拡大）',
  'talkRest': '絵の中の人や持ち物にさわると、手がかりが分かる。',
  'opening': {'who': '忘れ物係', 'text': '帽子の忘れ物が六つ。あの子のはどれだろう。話と、持ち物を見て、一つ選んでほしい。'},
  'witnesses': [{'id': 'w1', 'who': '持ち主の女の子', 'text': 'わたしの帽子、つばが広かったの。', 'clue': 'wide'},
                {'id': 'w2', 'who': '案内係', 'text': 'あの子がかぶっていた帽子に、羽根はついていなかったよ。', 'clue': 'nofeather'},
                {'id': 'w3', 'who': '女の子のかばん', 'tag': 'かばん', 'kind': 'thing', 'text': 'かばんに、小さな花の刺しゅう。帽子とおそろいだと言っていた。', 'clue': 'flower'}],
  'traits': {'wide': {'field': 'brim', 'value': 'wide', 'label': 'つばが広い'},
             'nofeather': {'field': 'feather', 'value': False, 'label': '羽根がついていない'},
             'flower': {'field': 'mark', 'value': 'flower', 'label': 'リボンに花の刺しゅう'}},
  'objects': [{'id': 'h1', 'label': '帽子1', 'brim': 'wide', 'feather': False, 'mark': 'flower'},
              {'id': 'h2', 'label': '帽子2', 'brim': 'wide', 'feather': True, 'mark': 'flower'},
              {'id': 'h3', 'label': '帽子3', 'brim': 'narrow', 'feather': False, 'mark': 'flower'},
              {'id': 'h4', 'label': '帽子4', 'brim': 'wide', 'feather': False, 'mark': 'star'},
              {'id': 'h5', 'label': '帽子5', 'brim': 'narrow', 'feather': True, 'mark': 'star'},
              {'id': 'h6', 'label': '帽子6', 'brim': 'wide', 'feather': True, 'mark': 'none'}],
  'answer': {'target': 'h1', 'requiredClues': ['wide', 'nofeather', 'flower']},
  'wrong': '合っている所もあるけれど、ぜんぶではない。三つの手がかりを一つずつ当ててみよう。',
  'needMore': 'まだ見ていない手がかりがある。話と持ち物を、ぜんぶ見てから選ぼう。',
  'hints': ['つば、羽根、刺しゅう。帽子を一つずつ比べよう。', '羽根が「ない」帽子だけを残してみよう。', 'つばが広くて、羽根がなくて、花の刺しゅう。三つとも合う帽子は一つだけ。'],
  'ending': {'who': '忘れ物係', 'text': '話と持ち物、両方を見たね。あの子もきっと喜ぶよ。'},
  'skill': {'id': 'preview_belongings', 'name': '持ち物の心得（仮）', 'learning': '人の話だけでなく、持ち物からも手がかりを拾う。'},
  'keywords': ['つばが広', '羽根は', 'ついていなかった', '花の刺しゅう'],
}
out = {'format': 'sternenring-next-books', 'version': 1, 'note': '本の謎（内部試作。正本の世界設定ではない）。src/core/book-puzzle.js・src/ui/book-puzzle.js。旗：book.<本>.heard.<証言>・book.<本>.solved・skill.<技>（試作の本の中だけの習得表示）', 'books': [book, sorting, hats]}
open(os.path.join(ROOT, 'data', 'books.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
print('books', len(out['books']), 'objects', len(book['objects']))
