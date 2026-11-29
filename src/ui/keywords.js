// @ts-check
// 朱書き（2026-11-30 サニー「キーワードは朱書きで書いてあったりすると推理ゲーム分かりやすいかな」）：
// エスケープ済みの文の中の、手掛かりの言葉を <em class="kw"> で包む。長い言葉から先に当てる（「黒い革巻き」が「革巻き」より先）。文そのものは変えない
/** @param {string} html エスケープ済みの文 @param {string[]} [keys] */
export function markKeys(html, keys) {
  if (!keys || !keys.length || !html) return html;
  const esc = (/** @type {string} */ t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  const list = [...new Set(keys)].filter(Boolean).map(esc).sort((a, b) => b.length - a.length);
  const re = new RegExp(list.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  // タグの中（< … >）は飛ばす
  return html.split(/(<[^>]*>)/).map((part) => (part.startsWith('<') ? part : part.replace(re, (m) => `<em class="kw">${m}</em>`))).join('');
}
