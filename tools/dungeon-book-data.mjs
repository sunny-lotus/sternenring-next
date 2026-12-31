// ダンジョンの本の中身（data/dungeon-books.json）に、1冊を書きこむ。見取り図の形は、間取りの rows のまま。見取り図の場所 at は 320×210 の紙の上
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
export function saveBook(id, { title, picture, lines = [], at }, ROOMS) {
  const u = new URL('../data/dungeon-books.json', import.meta.url), all = existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : {}, links = new Map();
  for (const [k, r] of Object.entries(ROOMS)) for (const d of Object.values(r.doors)) if (at[k] && at[d.to?.[0]]) links.set([k, d.to[0]].sort().join(), [r.id, ROOMS[d.to[0]].id]);
  all[id] = { title, status: 'provisional', picture, lines, rooms: Object.keys(at).map((k) => ({ id: ROOMS[k].id, at: at[k], rows: ROOMS[k].rows })), links: [...links.values()] };
  writeFileSync(u, JSON.stringify(all, null, 1) + '\n');
}
