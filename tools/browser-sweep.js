// ひと通りさわってエラーを集める確かめ（2026-12-01）。試しのポート（8135 など）で ?mute=1 を付けて開き、ブラウザの開発者ツールのコンソールに貼って動かす。
// 表紙を進める → メニューの8ページを開いて各ページのボタンを4つまで押す → ふつうの戦いを自動で戦ってフィールドへ戻る → 本棚から屋台を開いてキーで少し遊んで閉じる。
// 最後に、そのあいだに起きたエラーと、読めなかったファイル（400番台）を返す。8131・8132・サニーのセーブでは動かさない（設定のボタンも押すので）。
(async () => {
  if (/^(8131|8132)$/.test(location.port)) return '8131・8132 では動かさない';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
  const watch = (w, tag) => { w.addEventListener('error', (e) => errs.push(tag + ': ' + e.message)); w.addEventListener('unhandledrejection', (e) => errs.push(tag + ' rej: ' + (e.reason?.message || e.reason))); };
  watch(window, 'field');
  const key = (k, target = document) => { target.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true })); target.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k, bubbles: true })); };
  for (let i = 0; i < 8 && document.body.classList.contains('intro'); i++) { key('Enter'); await wait(1500); document.getElementById('intro-skip')?.click(); await wait(1200); }
  /* メニュー */
  document.getElementById('menu-btn')?.click(); await wait(3500);
  let fr = document.querySelector('#battle-overlay iframe');
  if (fr) {
    const w = fr.contentWindow, d = w.document; watch(w, 'menu');
    for (const t of ['ステータス', '隊列', '持ち物', '技の書', '手記', '地図', '設定', '遊び方']) {
      [...d.querySelectorAll('#pg-menu [data-page],#pg-menu [data-go]')].find((e) => e.textContent.trim().startsWith(t))?.click(); await wait(1200);
      const P = d.getElementById('pg-' + d.getElementById('title').getAttribute('data-page'));
      for (const b of [...P.querySelectorAll('button')].filter((b) => b.offsetParent && !b.hasAttribute('data-back') && !/リセット|消す|はじめから|初期化/.test(b.textContent)).slice(0, 4)) { b.click(); await wait(300); }
      P.querySelector('[data-back]')?.click(); await wait(800);
    }
    document.querySelector('#battle-overlay #battle-back')?.click(); await wait(2500);
  }
  /* 戦い */
  window.postMessage({ type: 'sr-dev', action: 'fight', value: 'normal' }, '*'); await wait(7000);
  fr = document.querySelector('#battle-overlay iframe');
  if (fr) {
    const w = fr.contentWindow; watch(w, 'battle');
    [...w.document.querySelectorAll('button')].find((b) => b.textContent.trim() === '自動')?.click();
    for (let t = 0; t < 120 && !w.document.querySelector('[data-act="field"]'); t++) await wait(1000);
    w.document.querySelector('[data-act="field"]')?.click(); await wait(5000);
    const df = document.getElementById('defeat'); if (df && !df.hidden) { [...df.querySelectorAll('button')].find((b) => /いったん/.test(b.textContent))?.click(); await wait(1500); }
  }
  /* 本棚 → 屋台 */
  for (let t = 0; t < 10 && document.querySelector('#battle-overlay'); t++) await wait(500); /* 戦いの重ねが閉じきるまで（閉じかけだと B が届かない） */
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', code: 'KeyB', bubbles: true })); await wait(1500);
  if (document.getElementById('shelf')?.hidden !== false) { /* 開かなければ、メニューの「本棚」から */
    document.getElementById('menu-btn')?.click(); await wait(3500);
    const md = document.querySelector('#battle-overlay iframe')?.contentWindow?.document;
    [...(md?.querySelectorAll('#pg-menu button,#pg-menu [data-nav]') || [])].find((e) => e.textContent.trim().startsWith('本棚'))?.click(); await wait(3000);
  }
  const mini = document.querySelector('#shelf:not([hidden]) [data-mini]');
  if (mini && !mini.disabled) { mini.click(); await wait(1500); for (const k of ['Enter', 'ArrowRight', 'Enter', '1', 'Escape']) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await wait(300); } }
  document.querySelector('#shelf:not([hidden]) [data-sh="close"]')?.click();
  const bad = [window, ...[...document.querySelectorAll('iframe')].map((f) => f.contentWindow)].flatMap((w) => { try { return w.performance.getEntriesByType('resource').filter((r) => r.responseStatus >= 400).map((r) => r.responseStatus + ' ' + r.name.replace(location.origin, '')); } catch { return []; } });
  return { errors: errs, failedLoads: bad };
})();
