# 洞窟のダンジョンの絵をぜんぶ焼く（1枚1〜3分）。使い方：NODE=<node> PY=<python> bash tools/bake-cave.sh <とちゅうの物を置く所> [部屋-水 …]
T=$1; shift; mkdir -p "$T" assets/rooms
for k in ${@:-r1-wet r2-wet r2-dry r1-dry r3-wet r3-dry front-day front-night r4-x r5-x}; do
  m=night; [ "$k" = front-day ] && m=day; o=assets/rooms/cave_$(echo $k | sed 's/-x$//; s/-/_/')
  "$NODE" tools/bake-room.mjs "cave?$k" "$T/$k" $m ${SPP:-10} ${HH:-900} && "$PY" -X utf8 tools/finish-room.py "$T/$k" $o.webp ${o}_depth.png $m cave && rm -r "$T/$k"
done
