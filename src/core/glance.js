// 落ち着かずに、あたりを見回す人（2026-12-09 自動改善：地の文は「オットーが、行き交う人を何度も見ている」なのに、絵は止まっていた）
// 地図の npcs に glance: { flags, dialogue } と書く。flags がそろうあいだ見回す。話しているあいだは相手を向くが、dialogue の言葉のときは見回しつづける

/** 見る向きと秒。左右で長さを変えて、機械のように見えないように @type {[string, number][]} */
const TURNS = [['left', 1.5], ['down', 0.5], ['right', 1.9], ['left', 0.9], ['right', 1.2], ['down', 1.1]];
const ALL = TURNS.reduce((s, t) => s + t[1], 0);

/** その時に見ている向き @param {number} sec */
export function glanceDir(sec) {
  let t = ((sec % ALL) + ALL) % ALL;
  for (const [d, s] of TURNS) { if (t < s) return d; t -= s; }
  return 'down';
}

/** いま見回すか @param {any} g @param {any} flags @param {{dialogue?: string|null}|null} message */
export function glancing(g, flags, message) {
  return !!g && Object.entries(g.flags || {}).every(([k, v]) => !!flags?.[k] === v) && (!message || message.dialogue === g.dialogue);
}
