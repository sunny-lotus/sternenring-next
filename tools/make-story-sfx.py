# 音楽室 MUSIC-SCENE-AND-DRAMATIC-SFX-20261205 の効果音の元（CC0 の実録）から、物語・屋台の効果音を作る。元のファイルは読むだけ。
# 2026-12-05 サニー「星獣の咆哮やつめの音など、もっと怖さや一大事な感じを」「じゅーって焼ける音…そういうSEも豊富に」。
# 星獣の咆哮：虎の咆哮（FS-263115）を 0.8 倍の速さ（低く、長く）にした。星獣は大きな獣なので、実録を低くした物（依頼書「実録を低くした物でよい」）。
# 塩：塩を振る実録（FS-235561）。前の塩（合成ぎみ）と置きかえる。
# MP3 の読み書きは tools/make-ambience.py と同じ（Audacity の DLL）。使い方: python -I tools/make-story-sfx.py（NEXT のフォルダーで）
import os, sys, json, hashlib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
amb = importlib.import_module('make-ambience')

SRC = r"C:\Users\takhy\OneDrive\ドキュメント\ChatGPT\物語\production\claude\audio\場面の曲と怖さの音_v01\originals\sfx"
# (出力, 元ID, 速さ（1＝そのまま。小さいほど低く長い）, 長さ秒, 終わりを消す秒, 山の大きさ dBFS, メモ)
JOBS = [
    ('assets/audio/story/sfx_story_beast_roar.mp3', 'FS-263115', 0.8, 3.2, 1.2, -4, 'Tiger Roar（lauramellis, CC0）を 0.8 倍の速さで低く：星獣の咆哮'),
    ('assets/audio/mini/salt_shake_v02.mp3', 'FS-235561', 1.0, 0.7, 0.25, -9, 'salt shaking（simosco, CC0）：塩を振る'),
    # 2026-12-05 依頼の残り。元ID が sfx/…mp3 の物は音楽室が切って納品した物：切らずに全部使い、山の大きさだけそろえる（納品は -24dB ほどで小さい）
    ('assets/audio/story/sfx_story_claw.mp3', 'sfx/claw_v01_A.mp3', 1, 0, 0.2, -6, '爪が刃と石を打つ（BSB-0331 刃と石の代用フォーリー）'),
    ('assets/audio/story/sfx_story_crash.mp3', 'sfx/crash_v01_A.mp3', 1, 0, 0.4, -6, '物が割れる（BSB-1646 皿が割れる）'),
    ('assets/audio/story/sfx_story_crowd_run.mp3', 'sfx/crowd-run_v01_A.mp3', 1, 0, 0.5, -8, '人がざわっと逃げる足音（AUTHOR-11 石の足音を3人分に重ねたフォーリー）'),
    ('assets/audio/story/sfx_story_wrapping_paper.mp3', 'sfx/wrapping-paper_v01_A.mp3', 1, 0, 0.2, -10, '包み紙（FS-445783 紙袋の実録）'),
    ('assets/audio/mini/grill_put_weak_v01.mp3', 'sfx/grill-put-weak_v01_A.mp3', 1, 0, 0.15, -14, '串を焼き台に置く じゅっ（弱）'),
    ('assets/audio/mini/grill_put_medium_v01.mp3', 'sfx/grill-put-medium_v01_A.mp3', 1, 0, 0.15, -11, '串を焼き台に置く じゅっ（中）'),
    ('assets/audio/mini/grill_put_strong_v01.mp3', 'sfx/grill-put-strong_v01_A.mp3', 1, 0, 0.15, -8, '串を焼き台に置く じゅっ（強）'),
    ('assets/audio/mini/charcoal_pop_v01.mp3', 'sfx/charcoal-pop_v01_A.mp3', 1, 0, 0.1, -14, '炭がはぜる ぱちっ（BSB-0987 薪火の代用）'),
]
DELIV = os.path.dirname(SRC.rstrip('\\').rsplit('\\', 1)[0])  # 場面の曲と怖さの音_v01


def main():
    meta = {}
    for out, sid, speed, L, F, peak_db, note in JOBS:
        whole = sid.endswith('.mp3'); src = os.path.join(DELIV, sid) if whole else os.path.join(SRC, sid + '.mp3')
        x, rate = amb.decode(src)
        if whole: L = len(x) / rate
        if speed != 1:  # 速さを変える（線形補間で読み直す。音の高さも一緒に下がる）
            n = int(len(x) / speed); t = np.arange(n) * speed
            x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(2)], axis=1).astype(np.float32)
        mono = np.abs(x).max(axis=1); blk = int(rate * 0.05); nb = len(mono) // blk
        e = np.array([mono[i * blk:(i + 1) * blk].max() for i in range(nb)])
        top = int(np.argmax(e)); th = 0.15 * e[top]; on = top
        while on > 0 and e[on - 1] > th: on -= 1  # いちばん大きい所の立ち上がりまで戻る
        s0 = 0 if whole else max(0, on * blk - int(0.04 * rate))
        clip = x[s0:s0 + int(L * rate)].copy(); n = len(clip); fi, fo = int(0.008 * rate), int(F * rate)
        g = np.ones(n, dtype=np.float32); g[:fi] = np.linspace(0, 1, fi); g[n - fo:] = np.linspace(1, 0, fo) ** 2
        clip *= g[:, None]; clip *= 10 ** (peak_db / 20) / (np.abs(clip).max() + 1e-9)
        amb.encode(clip, rate, out)
        meta[out] = dict(source=sid, sourceSha256=hashlib.sha256(open(src, 'rb').read()).hexdigest(), speed=speed, start=round(s0 / rate, 2),
                         seconds=round(n / rate, 2), rate=rate, peakDb=peak_db, sha256=hashlib.sha256(open(out, 'rb').read()).hexdigest(), note=note)
        print(out, meta[out]['start'], meta[out]['seconds'], os.path.getsize(out))
    json.dump(meta, open('assets/audio/story/story-sfx-cuts.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)


if __name__ == '__main__': main()
