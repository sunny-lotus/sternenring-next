// @ts-check
// 会話のしぐさと自動送りの決まり（2026-12-31 サニー「学習したことをもとに改善を」。学びノート 214・224）。
// 描画にも DOM にも依存しない（Node のテストで動く）。言葉は足さず、もとの文の形だけで決める。

/** 言いよどみ：「……」で始まる言葉か（かぎかっこの中でも） @param {string} text */
export const falters = (text) => /^[「『（\s]*(…|‥|・・・)/.test(text || '');

/** おどろきの言葉か（「えっ」「なっ」や「！？」）。話す人が小さくとびあがる（2026-12-31 改善案A1） @param {string} text @param {string} [face] */
export const gasps = (text, face) => face === 'surprise' || /^[「『（\s]*(えっ|えええ|わっ|うわ|なっ|なに[っ！]|きゃ|ひゃ|あっ|おおっ)/.test(text || '') || /[！!][？?]|[？?][！!]/.test(text || '');

/** とびあがりの高さ（0〜1） @param {number} u 話し始めからの秒 */
export const gaspAt = (u) => u > 0 && u < 0.32 ? Math.sin(Math.PI * u / 0.32) : u >= 0.32 && u < 0.5 ? 0.25 * Math.sin(Math.PI * (u - 0.32) / 0.18) : 0;

/** 聞き手がうなずくまで（話し始めからの秒）。短い言葉・問いかけ・言いよどみ・言いかけには、うなずかない（-1）
 * @param {string} text */
export function nodDelay(text) {
  const t = (text || '').trim(), n = t.length;
  if (n < 12 || falters(t) || /[？?…‥―]+[」』）]*$/.test(t)) return -1;
  return Math.min(2.6, 0.7 + n * 0.045);
}

/** うなずく人を1人えらぶ：話していない人の中から、行ごとに順番に（みんな一度にはうなずかない）
 * @param {string[]} ids @param {string} speaker @param {number} turn */
export function nodder(ids, speaker, turn) { const l = ids.filter((i) => i && i !== speaker); return l.length ? l[((turn % l.length) + l.length) % l.length] : ''; }

/** うなずきの深さ（0〜1）。小さく二度 @param {number} u うなずき始めてからの秒 */
export const nodAt = (u) => u > 0 && u < 0.42 ? Math.sin(Math.PI * u / 0.42) : u >= 0.42 && u < 0.76 ? 0.55 * Math.sin(Math.PI * (u - 0.42) / 0.34) : 0;

/** うつむきの深さ（0〜1）。ゆっくり下げて、しばらくそのまま、ゆっくりもどる @param {number} u 話し始めからの秒 */
export const droopAt = (u) => { if (u <= 0 || u >= 2.8) return 0; const q = Math.min(1, u / 0.7, (2.8 - u) / 0.9); return q * q * (3 - 2 * q); };

/** 自動送りで、次の行へ進むまで（ミリ秒）。声に出して読むくらいの速さ＋ひと息。言いよどみは、間をとって少し長く @param {string} text */
export const autoWait = (text) => Math.min(9000, 1500 + [...(text || '')].length * 130 + (falters(text) ? 1000 : 0));

/** 自動で送ってよい行か。えらぶ行・遊びの行・会話の最後の行は、いつも自分で押す
 * @param {any} line @param {boolean} last */
export const autoOk = (line, last) => !!line && !line.mini && !line.choose && !line.fight && !line.then && (!last || !!line.go);
