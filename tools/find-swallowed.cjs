// 行の途中の // 注釈が、そのうしろの命令まで飲んでいる所を探す（2026-11-30。会話が終わらない・灯りが点かない不具合の元）
// 注釈の中で、閉じかっこ（）や )）のあとに「命令の形」（代入・呼び出し・return・for/if・const/let）が ; で続いていたら怪しい。
// 使い方：node tools/find-swallowed.cjs [ファイル…]（無ければ src と battle/js の .js をみな）。見つけた行を出し、あれば終了コード 1
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
function files(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === 'vendor' ? [] : files(path.join(dir, e.name)) ) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []); } // vendor（three.js）は、わざと止めた行があるので見ない
/** 行の中の // 注釈の始まり（文字列の中の // は飛ばす。正規表現の中は大まかに） */
function commentAt(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && line[i + 1] === '/' && line[i - 1] !== ':' && line[i - 1] !== '\\') return i;
  }
  return -1;
}
const CODE = /[）)」]\s+(?:(?:return|break|continue)\b[^;]*;|(?:for|if|while)\s*\(.*[;{]|(?:const|let|var)\s+[\w$[{]|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[[^\]]*\])*\s*(?:[+\-*/]?=(?!=)|\.[A-Za-z_$][\w$]*\s*\(|\()[^;]*;)/;
// 広め：閉じかっこが無くても、注釈の中に「a.b(…);」や「x = …; 次の命令」が続く形
const WIDE = /(?:^|[\s。、）)」])(?:[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+\s*\([^)]*\)\s*;|[A-Za-z_$][\w$]*(?:\.[\w$]+)*\s*=\s*[^=;]+;\s*[A-Za-z_$})])/;
function scan(file) {
  const out = [];
  fs.readFileSync(file, 'utf8').split('\n').forEach((line, n) => {
    const at = commentAt(line); if (at < 0) return;
    const text = line.slice(at + 2);
    if (CODE.test(text) || WIDE.test(text)) out.push({ file: path.relative(ROOT, file).replace(/\\/g, '/'), line: n + 1, text: text.trim().slice(0, 160) });
  });
  return out;
}
module.exports = { scan, commentAt, CODE, WIDE, files, ROOT };
if (require.main === module) {
  const list = process.argv.slice(2).length ? process.argv.slice(2) : [...files(path.join(ROOT, 'src')), ...files(path.join(ROOT, 'battle', 'js'))];
  const hits = list.flatMap(scan);
  for (const h of hits) console.log(`${h.file}:${h.line}  ${h.text}`);
  console.log(hits.length ? `${hits.length} か所` : '見つからない');
  process.exitCode = hits.length ? 1 : 0;
}
