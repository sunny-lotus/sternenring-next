/* メニューの案内役のライオン（2026-11-30 DEV-LION-MENU-GUIDE：サニー「このライオンがチュートリアルしてくれる。メニューの分からないところを教える」）。
   ・呼び出す方式：メニューの右上の顔を押すと、いま開いているページの短い説明が出る。とじると元の所へ戻る。毎回の強制説明はしない。
   ・保存データは使わない。説明の文は Claude の試作（provisional）。案内として話すだけで、物語の中で話すかどうかは決めていない。
   ・フィールドのメニュー（body.field-page）だけ。絵は assets/ui/guide/（tools/make-lion-guide.py。美術室の v02 を切り出しただけ） */
(function () {
  if (!document.body.classList.contains('field-page')) return;
  var title = document.getElementById('title'); if (!title) return;
  var TEXT = {
    menu: ['ここがメニューだよ。', '右の札を押すと、道具や技の書がひらくよ。左の仲間を押すと、その人のくわしい様子が見られるよ。'],
    status: ['仲間のくわしい様子だよ。', 'HPは体力、MPは技に使う力。隊列も、ここから変えられるよ。'],
    formation: ['隊列だよ。', '戦いに出る人と、控えの人を決める所だよ。'],
    items: ['持ち物だよ。', '持っている道具が、ここに並ぶよ。'],
    book: ['技の書だよ。', '星をたどると、新しい技をおぼえられるよ。いまは、見えている星だけで大丈夫。'],
    quest: ['手記だよ。', '金の羽根ペンは物語の本すじ、白い羽根ペンは寄り道。次にすることが書いてあるよ。'],
    map: ['町の地図だよ。', '金の枠が、いまいる所。絵を押すと大きく見えるよ。行ったことのある所なら、「ここへ行く」で行けるよ。'],
    settings: ['設定だよ。', '音や画面の見え方を変えられるよ。遊び方も、この中にあるよ。'],
    help: ['遊び方だよ。', '動かし方を忘れたら、ここを見てね。']
  };
  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'lionBtn'; btn.setAttribute('aria-label', 'ライオンに教えてもらう');
  btn.innerHTML = '<img src="../assets/ui/guide/lion_face.webp" alt=""><span>おしえて</span>';
  document.body.appendChild(btn);
  var ov = null, back = null;
  function page() { return title.getAttribute('data-page') || ''; }
  function sync() { btn.hidden = !TEXT[page()]; if (btn.hidden && ov) close(); }
  function close() { if (!ov) return; ov.remove(); ov = null; if (back && back.focus && document.contains(back)) back.focus(); else btn.focus(); back = null; }
  function open() {
    var t = TEXT[page()]; if (!t || ov) return;
    back = document.activeElement && document.activeElement !== document.body ? document.activeElement : btn;
    ov = document.createElement('div'); ov.id = 'lionGuide'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'ライオンの案内');
    ov.innerHTML = '<div class="lg-in"><img class="lg-lion" src="../assets/ui/guide/lion_full.webp" alt=""><div class="lg-bubble"><b></b><p></p><button type="button" class="lg-close">とじる</button></div></div>';
    ov.querySelector('b').textContent = t[0]; ov.querySelector('p').textContent = t[1];
    ov.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    document.body.appendChild(ov); ov.querySelector('.lg-close').focus();
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); if (ov) close(); else open(); });
  /* 開いているあいだは、どのキーもメニューへ渡さない（Esc・Enter・Space・Tab・M でとじる） */
  document.addEventListener('keydown', function (e) {
    if (!ov) return;
    e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault();
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Tab' || e.key === 'm' || e.key === 'M' || e.key === 'Backspace') close();
  }, true);
  new MutationObserver(sync).observe(title, { attributes: true, attributeFilter: ['data-page'] });
  sync();
})();
