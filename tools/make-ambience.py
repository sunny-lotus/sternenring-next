# 実録の環境音（音楽室 実録素材庫_v01、CC0）から、ゲーム用のループを作る。元のファイルは読むだけ。
# 2026-12-05 サニー「野外市場などの音がとどいてますよ」「素材はできれば実録を」。
# MP3 の読み書きは Audacity 同梱の mpg123.dll / libmp3lame.dll（ffmpeg が無いため ctypes で呼ぶ）。
# やること：音の大きさが急に変わらない所（車・叫び声などの山が少ない所）を選んで切り出し、
#           終わりの数秒を頭に重ねて（クロスフェード）継ぎ目の無いループにし、平均の大きさをそろえる。
# 大きさ：前の合成の町（v01）は -45dBFS で小さすぎたので、-38 にした（実行時の gain 0.5 をかけて約 -44）
# 使い方: python -I tools/make-ambience.py   （NEXT のフォルダーで）
import ctypes, os, sys, json, hashlib
import numpy as np

AUD = r"C:\Program Files\Audacity"
LIB = r"C:\Users\takhy\OneDrive\ドキュメント\ChatGPT\物語\production\claude\audio\実録素材庫_v01"
OUT = 'assets/audio/ambience'
SR = 44100
# (出力名, 元ID, ループの長さ秒, 重ねる秒, 平均の大きさ dBFS, メモ)
JOBS = [
    ('amb_town_market_v02', 'BSB-2728', 48, 4, -38, 'Outdoor Market #1（Joseph SARDIN, CC0）：町の外'),
    ('amb_forest_v01', 'BSB-2684', 40, 4, -38, 'Forest, France #3（Joseph SARDIN, CC0）：エルデの森'),
    # 2026-12-05 サニー「市場・森・川・雨・暖炉・鐘・布・荷車など使い分けて入れて」
    ('amb_stream_v01', 'BSB-2713', 40, 4, -38, 'Forest and Stream #1（Pierre SIBANARCO, CC0）：森の奥（せせらぎ）'),
    ('amb_rain_v01', 'BSB-1019', 40, 4, -38, 'Summer Rain on Terrace（Joseph SARDIN, CC0）：雨'),
    ('amb_hearth_v01', 'BSB-0987', 30, 4, -41, 'Big Branching Fire #1（Joseph SARDIN, CC0）：暖炉のある家の中（うすく）'),
]
# 効果音（1回鳴らす）：(出力名, 元ID, 長さ秒, 終わりを消す秒, 山の大きさ dBFS, メモ)。いちばん大きい所の立ち上がりから切る
SFX = [
    ('sfx_story_cloth', 'BSB-0013', 1.0, 0.5, -6, 'Cloth（Joseph SARDIN, CC0）：布の包みを手に取る・拾う'),
    ('sfx_story_cart', 'BSB-2519', 1.6, 0.6, -6, 'Squeaky wheelbarrow #4（Joseph SARDIN, CC0）：荷車のきしみ'),
    ('sfx_story_bell', 'BSB-0135', 6.0, 3.0, -8, 'Church Bell（Joseph SARDIN, CC0）：遠くの鐘（ほっとする所）'),
]
SFX_OUT = 'assets/audio/story'

os.add_dll_directory(AUD)
mpg = ctypes.CDLL(os.path.join(AUD, 'mpg123.dll'))
lame = ctypes.CDLL(os.path.join(AUD, 'libmp3lame.dll'))


def decode(path):
    """MP3 → (float32 [n, 2], rate)。モノラルは2つに広げる"""
    mpg.mpg123_init()
    err = ctypes.c_int()
    mpg.mpg123_new.restype = ctypes.c_void_p
    h = ctypes.c_void_p(mpg.mpg123_new(None, ctypes.byref(err)))
    assert mpg.mpg123_open_feed(h) == 0
    data = open(path, 'rb').read()
    assert mpg.mpg123_feed(h, data, ctypes.c_size_t(len(data))) == 0
    buf = ctypes.create_string_buffer(1 << 16)
    done = ctypes.c_size_t()
    out = bytearray()
    rate, ch, enc = ctypes.c_long(), ctypes.c_int(), ctypes.c_int()
    while True:
        r = mpg.mpg123_read(h, buf, ctypes.c_size_t(len(buf)), ctypes.byref(done))
        if done.value: out += buf.raw[:done.value]
        if r == -11:  # NEW_FORMAT
            mpg.mpg123_getformat(h, ctypes.byref(rate), ctypes.byref(ch), ctypes.byref(enc))
            assert enc.value == 0xd0, hex(enc.value)  # signed 16
            continue
        if r in (-10, -12): break  # NEED_MORE（全部入れた）・DONE
        assert r == 0, r
    mpg.mpg123_delete(h)
    x = np.frombuffer(bytes(out), dtype='<i2').astype(np.float32) / 32768
    x = x.reshape(-1, ch.value)
    if ch.value == 1: x = np.repeat(x, 2, axis=1)
    return x[:, :2], rate.value


def encode(x, rate, path):
    """float [n,2] → MP3（VBR 4、ステレオ）"""
    lame.lame_init.restype = ctypes.c_void_p
    g = ctypes.c_void_p(lame.lame_init())
    lame.lame_set_in_samplerate(g, rate); lame.lame_set_out_samplerate(g, rate)
    lame.lame_set_num_channels(g, 2); lame.lame_set_VBR(g, 4); lame.lame_set_VBR_q(g, 4)
    lame.lame_set_bWriteVbrTag(g, 1)
    assert lame.lame_init_params(g) >= 0
    pcm = np.clip(np.round(x * 32767), -32767, 32767).astype('<i2')
    n = len(pcm)
    cap = int(1.25 * n + 7200)
    mp3 = ctypes.create_string_buffer(cap)
    k = lame.lame_encode_buffer_interleaved(g, pcm.ctypes.data_as(ctypes.c_void_p), n, mp3, cap)
    assert k >= 0, k
    body = mp3.raw[:k]
    k2 = lame.lame_encode_flush(g, mp3, cap); body += mp3.raw[:k2]
    # 頭に VBR/LAME タグ（ブラウザが前後のすき間を切れるように）を書き戻す
    tag = ctypes.create_string_buffer(4096)
    tl = lame.lame_get_lametag_frame(g, tag, 4096)
    if tl > 0 and body[:tl] != tag.raw[:tl]: body = tag.raw[:tl] + body[tl:]
    lame.lame_close(g)
    open(path, 'wb').write(body)


def rms_db(a): return 20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-9)


def main():
    meta = {}
    for name, sid, L, X, target, note in JOBS:
        src = os.path.join(LIB, 'originals', sid + '.mp3')
        x, rate = decode(src)
        SR = rate  # 元の録音の速さのまま（48kHz の物もある）
        # 0.5秒ごとの大きさ。窓（L+X 秒）の中で「いちばん大きい所 − 平均」が小さい所を選ぶ（急な山が少ない）
        blk = SR // 2
        nb = len(x) // blk
        e = np.array([rms_db(x[i * blk:(i + 1) * blk]) for i in range(nb)])
        W = int((L + X) * 2)
        best, bi = 1e9, 0
        for i in range(2, nb - W - 2):  # 頭と終わり1秒は使わない（フェードが入っていることがある）
            w = e[i:i + W]
            score = (w.max() - np.median(w)) + 0.5 * np.std(w)
            if score < best: best, bi = score, i
        s = bi * blk
        seg = x[s:s + (L + X) * SR].copy()
        n, xn = L * SR, X * SR
        # 等パワーのクロスフェード：ループの頭 X 秒に、切り出しの終わり X 秒を重ねる
        t = np.linspace(0, 1, xn, dtype=np.float32)[:, None]
        loop = seg[:n].copy()
        loop[:xn] = seg[:xn] * np.sin(t * np.pi / 2) + seg[n:n + xn] * np.cos(t * np.pi / 2)
        gain = 10 ** ((target - rms_db(loop)) / 20)
        loop *= gain
        pk = np.abs(loop).max()
        if pk > 0.7: loop *= 0.7 / pk
        path = os.path.join(OUT, name + '.mp3')
        encode(loop, rate, path)
        meta[name] = dict(source=sid, sourceSha256=hashlib.sha256(open(src, 'rb').read()).hexdigest(), start=round(s / SR, 2),
                          loopSeconds=L, crossfadeSeconds=X, rate=rate, rmsDb=round(float(rms_db(loop)), 1), peak=round(float(np.abs(loop).max()), 3),
                          spikeScore=round(float(best), 2), bytes=os.path.getsize(path), note=note)
        print(name, meta[name])
    os.makedirs(SFX_OUT, exist_ok=True)
    for name, sid, L, F, peak_db, note in SFX:
        src = os.path.join(LIB, 'originals', sid + '.mp3')
        x, rate = decode(src)
        mono = np.abs(x).max(axis=1)
        blk = int(rate * 0.05)
        nb = len(mono) // blk
        e = np.array([mono[i * blk:(i + 1) * blk].max() for i in range(nb)])
        top = int(np.argmax(e)); th = 0.25 * e[top]
        on = top
        while on > 0 and e[on - 1] > th: on -= 1  # 山の立ち上がりまで戻る
        s0 = max(0, on * blk - int(0.03 * rate))
        clip = x[s0:s0 + int(L * rate)].copy()
        n = len(clip); fi, fo = int(0.006 * rate), int(F * rate)
        g = np.ones(n, dtype=np.float32); g[:fi] = np.linspace(0, 1, fi); g[n - fo:] = np.linspace(1, 0, fo) ** 2
        clip *= g[:, None]
        clip *= 10 ** (peak_db / 20) / (np.abs(clip).max() + 1e-9)
        path = os.path.join(SFX_OUT, name + '.mp3')
        encode(clip, rate, path)
        meta[name] = dict(source=sid, sourceSha256=hashlib.sha256(open(src, 'rb').read()).hexdigest(), start=round(s0 / rate, 2), seconds=L,
                          rate=rate, peakDb=peak_db, bytes=os.path.getsize(path), note=note)
        print(name, meta[name]['start'], meta[name]['bytes'])
    json.dump(meta, open(os.path.join(OUT, 'ambience-cuts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__': main()  # 他の道具（make-story-sfx.py）が decode・encode だけ使えるように
