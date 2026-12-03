# 古い民家（norn-house-*）の右の窓を、新しい部屋（norn-room-*）と同じ「外の町が見える窓」にそろえる（2026-12-03）。
# サニー 2026-11-26 夜「右の窓に統一して」「右の窓枠がくっきり見えすぎる」の決定を、古い民家49軒にも。何度流しても同じ（すでにあれば何もしない）
import io, json, glob, sys
changed = 0
for p in sorted(glob.glob('data/maps/norn-house-*.json')):
    s = io.open(p, encoding='utf-8').read()
    d = json.loads(s)
    if json.dumps(d, ensure_ascii=False, indent=2) + '\n' != s and json.dumps(d, ensure_ascii=False, indent=2) != s:
        print('format differs, skip', p); continue
    st = d.get('stage', {})
    if 'windowView' in st or st.get('look') != 'home': continue
    tx = st.setdefault('textures', {})
    tx.setdefault('winDay', 'district/window_town_day.webp'); tx.setdefault('winNight', 'district/window_town_night.webp'); tx.setdefault('winWood', 'district/mat_wood_window_frame.webp')
    st['windowView'] = {}
    out = json.dumps(d, ensure_ascii=False, indent=2) + ('\n' if s.endswith('\n') else '')
    if '--dry' not in sys.argv: io.open(p, 'w', encoding='utf-8', newline='\n').write(out)
    changed += 1
print('changed', changed)
