# 地図の絵（町の地図の区画の写真）を撮るときの、手元の受け取り口（2026-12-06）。8135 のページから POST された jpg（data URL）を、区画の id の名前で保存する。
# 使い方：<python> -I tools/shot-receiver.py <保存先フォルダ>（ふつうは 制作共有/production/claude/reports/町の地図_20261130/撮影_本の見開き）。127.0.0.1:8199 だけで待つ。撮り方は tools/make-town-tiles.py の先頭。
import http.server, base64, os, re, sys
OUT = sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', 'http://127.0.0.1:8135'); self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS'); self.send_header('Access-Control-Allow-Headers', 'Content-Type')
    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()
    def do_POST(self):
        name = self.path.strip('/').split('?')[0]
        if not re.fullmatch(r'[a-z0-9-]+', name): self.send_response(400); self.cors(); self.end_headers(); return
        data = self.rfile.read(int(self.headers['Content-Length'])).decode()
        b = base64.b64decode(data.split(',', 1)[1])
        open(os.path.join(OUT, name + '.jpg'), 'wb').write(b)
        self.send_response(200); self.cors(); self.end_headers(); self.wfile.write(b'ok')
http.server.HTTPServer(('127.0.0.1', 8199), H).serve_forever()
