# 1章の森のダンジョンの絵をぜんぶ焼く（1枚1分ほど）。使い方：NODE=<node> PY=<python> bash tools/bake-mori.sh <とちゅうの物を置く所> [部屋-明るさ …]
T=$1; shift; mkdir -p "$T" assets/rooms
for k in ${@:-m1-dark m1-lit m2-dark m2-lit m3-dark m3-lit s-x k-x m4-x}; do
  o=assets/rooms/mori_$(echo $k | sed 's/-x$//; s/-/_/')
  "$NODE" tools/bake-room.mjs "mori?$k" "$T/$k" night ${SPP:-10} ${HH:-900} && "$PY" -X utf8 tools/finish-room.py "$T/$k" $o.webp ${o}_depth.png night cave && rm -r "$T/$k"
done
