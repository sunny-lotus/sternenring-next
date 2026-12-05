# 宿で休んだときの短い曲（2026-12-05 サニー「休む短い音楽も欲しい」「どこからかもってきて」）。
# 元：OpenGameArt「Nap Time」（Cleyton R. Xavier / CleytonKauffman、CC0。https://opengameart.org/content/nap-time）。
# 「眠って仲間を回復する時の曲」として作られた 7.3 秒の曲。元の WAV は読むだけ。山の大きさをそろえて MP3 にする。
# 使い方：python -I tools/make-rest-jingle.py（NEXT のフォルダーで）
import os, sys, json, wave, hashlib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
amb = importlib.import_module('make-ambience')

SRC = os.path.join(os.path.expanduser('~'), 'OneDrive', 'ドキュメント', 'ChatGPT', '物語', 'production', 'claude', 'audio', '休む曲_v01', 'originals', 'nap_time.wav')
OUT = 'assets/audio/story/jingle_rest_v01.mp3'
PEAK_DB = -3


def main():
    w = wave.open(SRC); rate, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
    assert w.getsampwidth() == 2
    x = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float32).reshape(-1, ch) / 32768
    if ch == 1: x = np.repeat(x, 2, axis=1)
    fo = int(0.3 * rate); x[-fo:] *= np.linspace(1, 0, fo)[:, None]  # 終わりの切れ目で「ぷつっ」と鳴らない
    x *= 10 ** (PEAK_DB / 20) / (np.abs(x).max() + 1e-9)
    amb.encode(x, rate, OUT)
    meta = dict(source='https://opengameart.org/content/nap-time', author='Cleyton R. Xavier (CleytonKauffman)', license='CC0-1.0',
                sourceSha256=hashlib.sha256(open(SRC, 'rb').read()).hexdigest(), seconds=round(len(x) / rate, 2), peakDb=PEAK_DB,
                sha256=hashlib.sha256(open(OUT, 'rb').read()).hexdigest())
    json.dump({OUT: meta}, open('assets/audio/story/rest-jingle-cut.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
    print(OUT, meta['seconds'], os.path.getsize(OUT), meta['sha256'])


if __name__ == '__main__': main()
