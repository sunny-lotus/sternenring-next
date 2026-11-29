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
out = {'format': 'sternenring-next-books', 'version': 1, 'note': '本の謎（内部試作。正本の世界設定ではない）。src/core/book-puzzle.js・src/ui/book-puzzle.js。旗：book.<本>.heard.<証言>・book.<本>.solved・skill.<技>（試作の本の中だけの習得表示）', 'books': [book]}
open(os.path.join(ROOT, 'data', 'books.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
print('books', len(out['books']), 'objects', len(book['objects']))
