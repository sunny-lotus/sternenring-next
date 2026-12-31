# ダンジョンの本の置物と洞窟の口を焼いて切りぬく。使い方：NODE=<node> PY=<python> bash tools/bake-book.sh <とちゅうの物を置く所>
T=$1; mkdir -p "$T"
for q in mori:book_mori cave:book_cave mouth:cave_mouth; do k=${q%%:*}; o=${q##*:}
  "$NODE" tools/bake-room.mjs "book?$k" "$T/$k" night ${SPP:-24} ${HH:-620} && "$PY" -X utf8 tools/finish-room.py "$T/$k" "$T/$k.png.webp" cave && "$PY" -X utf8 tools/cut-book.py "$T/$k" "$T/$k.png.webp" assets/forest/$o.webp $([ $k = mouth ] && echo .856 || echo .884)
done
